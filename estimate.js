// Shared by every page script: the estimate formula, the request to Steam and
// a small cache so revisits don't refetch.
globalThis.Gmx = (() => {
  // --- Tuning --------------------------------------------------------------
  // Copies sold per review for games first released in 2020 or later. Buyers
  // take time to leave reviews, and well-loved games get more reviews per
  // sale, so each of their reviews stands for fewer copies. So do the reviews
  // of dearer games, an effect that builds up over the first AGE_MAX_DAYS:
  //   BASE × (days since release + 2) ^ AGE_POWER × e ^ (LOVED × points above LOVED_FROM)
  //     × (price ÷ PRICEY_FROM) ^ PRICEY
  // Fitted to sales that developers announced in their own Steam posts. See
  // tools/announced-sales.csv, and run tools/fit-formula.js after adding to it.
  const BASE = 180;
  const AGE_POWER = -0.219;
  const AGE_MAX_DAYS = 60;
  const LOVED = -0.121;
  const LOVED_FROM = 90; // percent positive
  const PRICEY = -0.929;
  const PRICEY_FROM = 20; // US dollars
  const PRICEY_TO = 60;
  const LEAST = 20; // never fewer than this, the low end of the 2021 study
  // Developers mostly announce successes, so that fit says little about small
  // games. They use the 2021 study's typical figure (linked below) up to the
  // first review count, and blend into the fit by the second.
  const SMALL = { copies: 30, from: 50, to: 200 };
  // About 80% of the announced figures fall between these multiples.
  const RANGE = { low: 0.53, high: 2.43 };
  // Older games, as [release year, copies per review], with straight lines
  // between them and on to the 2020 figure above. From Video Game Insights'
  // 2021 study: https://www.gamedeveloper.com/business/how-to-estimate-steam-video-game-sales-in-2021-
  const OLDER = [[2013, 80], [2014, 70]];
  // Share of the US base price the average copy earned, after sales, refunds
  // and cheaper regional prices, as [days since release, share] points with
  // straight lines between them. Older games sell mostly on discount. These
  // are assumptions, not measurements.
  const PRICE_SHARE = [[30, 0.85], [365, 0.7], [4 * 365, 0.5]];
  // Below this many reviews the estimate is flagged as unreliable.
  const MIN_RELIABLE_REVIEWS = 50;
  // How long fetched game data is reused.
  const CACHE_HOURS = 24;
  // -------------------------------------------------------------------------

  const API = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1";
  const NEWS_API = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/";
  const BATCH = 50;
  const CACHE_PREFIX = "game4:"; // change when the cached fields change

  const usd = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1
    }).format(n);
  const num = (n) =>
    new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  const full = (n) => new Intl.NumberFormat("en-US").format(n);

  const isFresh = (entry) => entry && Date.now() - entry.at < CACHE_HOURS * 3600e3;

  // The cache is optional: storage errors just mean another request.
  async function cacheGet(ids) {
    const out = {};
    try {
      const got = await chrome.storage.local.get(ids.map((id) => CACHE_PREFIX + id));
      for (const id of ids) {
        const entry = got[CACHE_PREFIX + id];
        if (isFresh(entry)) out[id] = entry.value;
      }
    } catch {}
    return out;
  }
  async function cacheSet(games) {
    const at = Date.now();
    const items = {};
    for (const [id, value] of Object.entries(games)) items[CACHE_PREFIX + id] = { at, value };
    try { await chrome.storage.local.set(items); } catch {}
  }
  async function pruneCache() {
    try {
      const all = await chrome.storage.local.get(null);
      const old = Object.keys(all).filter((k) => !isFresh(all[k]));
      if (old.length) await chrome.storage.local.remove(old);
    } catch {}
  }
  pruneCache();

  // Looks up games by app id. Returns { id: { reviews, score, price, released,
  // playable, free, soon } }, with price in US cents (before any sale), and
  // released and playable (the first release, early access included) in unix
  // seconds. Ids Steam doesn't know are missing from the result.
  async function getGames(ids) {
    const out = await cacheGet(ids);
    const missing = ids.filter((id) => !out[id]);
    for (let i = 0; i < missing.length; i += BATCH) {
      const fresh = await fetchGames(missing.slice(i, i + BATCH));
      Object.assign(out, fresh);
      await cacheSet(fresh);
    }
    return out;
  }

  async function fetchGames(ids) {
    const input = {
      ids: ids.map((id) => ({ appid: +id })),
      context: { language: "english", country_code: "US", steam_realm: 1 },
      data_request: { include_release: true, include_reviews: true, include_all_purchase_options: true }
    };
    const res = await fetch(`${API}?input_json=${encodeURIComponent(JSON.stringify(input))}`, {
      credentials: "omit"
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const items = (await res.json())?.response?.store_items;
    if (!Array.isArray(items)) throw new Error("unexpected reply from Steam");

    const out = {};
    for (const item of items) {
      if (!item.appid) continue;
      // The game's own package comes first among the non-bundle options.
      // Steam's "best" option can be a bundle with other games.
      const buy = item.purchase_options?.find((o) => o.packageid && !o.recurrence_info);
      out[item.appid] = {
        // For paid games this counts only reviews from Steam purchases, in
        // all languages. Players who activated a key bought elsewhere are
        // left out, since those sales earned no Steam revenue.
        reviews: item.reviews?.summary_filtered?.review_count ?? 0,
        score: item.reviews?.summary_filtered?.percent_positive ?? null,
        price: Number(buy?.original_price_in_cents ?? buy?.final_price_in_cents ?? 0),
        released: item.release?.steam_release_date ?? null,
        playable: item.release?.original_steam_release_date || item.release?.steam_release_date || null,
        free: !!item.is_free,
        soon: !!item.release?.is_coming_soon
      };
    }
    return out;
  }

  // Unix time of a game's first Steam announcement, or null if it has none.
  // Steam doesn't say when a store page went up, but a game with an
  // announcement was public by then.
  async function getFirstPost(id) {
    const key = "post:" + id;
    try {
      const entry = (await chrome.storage.local.get(key))[key];
      if (isFresh(entry)) return entry.value;
    } catch {}
    const query = new URLSearchParams({
      appid: id, count: 5000, maxlength: 1, feeds: "steam_community_announcements"
    });
    const res = await fetch(`${NEWS_API}?${query}`, { credentials: "omit" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const posts = (await res.json())?.appnews?.newsitems ?? [];
    const value = posts.length ? Math.min(...posts.map((p) => p.date)) : null;
    try { await chrome.storage.local.set({ [key]: { at: Date.now(), value } }); } catch {}
    return value;
  }

  function copiesPerReview(game, days) {
    const recent = (days) => {
      const fitted = Math.max(LEAST, BASE * (Math.min(days, AGE_MAX_DAYS) + 2) ** AGE_POWER *
        Math.exp(LOVED * Math.max(0, (game.score ?? 0) - LOVED_FROM)) *
        Math.max(1, Math.min(game.price / 100, PRICEY_TO) / PRICEY_FROM) ** (PRICEY * Math.min(1, days / AGE_MAX_DAYS)));
      const k = Math.log(game.reviews / SMALL.from) / Math.log(SMALL.to / SMALL.from);
      return SMALL.copies * (fitted / SMALL.copies) ** Math.min(1, Math.max(0, k));
    };
    const year = new Date(game.playable * 1000).getUTCFullYear();
    if (year >= 2020) return recent(days);
    const t = [...OLDER, [2020, recent(AGE_MAX_DAYS)]];
    if (year <= t[0][0]) return t[0][1];
    const i = t.findIndex(([y]) => year <= y);
    const k = (year - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[i - 1][1] + k * (t[i][1] - t[i - 1][1]);
  }

  function priceShare(days) {
    const t = PRICE_SHARE;
    if (days <= t[0][0]) return t[0][1];
    const i = t.findIndex(([d]) => days <= d);
    if (i < 0) return t[t.length - 1][1];
    const k = (days - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[i - 1][1] + k * (t[i][1] - t[i - 1][1]);
  }

  // Returns the estimate, or { none: reason } when there can't be one.
  function estimate(game) {
    if (!game) return { none: "Steam has no data for this item." };
    if (game.free) return { none: "Free to play. In-game purchases can't be estimated from reviews." };
    if (game.soon) return { none: "Not released yet." };
    if (!game.price) return { none: "No US price on Steam." };
    if (!game.released) return { none: "No release date on Steam." };
    if (!game.reviews) return { none: "No reviews from Steam purchases yet." };

    const base = game.price / 100;
    const days = Math.max(0, (Date.now() / 1000 - game.playable) / 86400);
    const per = copiesPerReview(game, days);
    const share = priceShare(days);
    const scale = (mid) => ({ low: mid * RANGE.low, mid, high: mid * RANGE.high });
    return {
      base,
      copies: scale(game.reviews * per),
      revenue: scale(game.reviews * per * base * share),
      reliable: game.reviews >= MIN_RELIABLE_REVIEWS,
      formula: `Reviews × ${Math.round(per)} (for its size, age, rating and price) × price × ${share.toFixed(2)}. A rule of thumb, not sales data.`
    };
  }

  return { usd, num, full, getGames, getFirstPost, estimate };
})();
