// Shared by every page script: the estimate formula, the request to Steam and
// a small cache so revisits don't refetch.
globalThis.Gmx = (() => {
  // --- Tuning --------------------------------------------------------------
  // Copies sold per review for games first released in 2020 or later. Buyers
  // take time to leave reviews, and well-loved games get more reviews per
  // sale, so each of their reviews stands for fewer copies. The same goes for
  // small games, whose few buyers are often fans, and for dearer games, an
  // effect that builds up over the first AGE_MAX_DAYS:
  //   BASE × (days since release + 2) ^ AGE_POWER × e ^ (LOVED × points above LOVED_FROM)
  //     × (price ÷ PRICEY_FROM) ^ PRICEY × (reviews ÷ SIZE_AT) ^ SIZE
  // Fitted to sales that developers reported themselves. See the CSV files in
  // tools, and run tools/fit-formula.js after adding to them.
  const BASE = 184;
  const AGE_POWER = -0.292;
  const AGE_MAX_DAYS = 60;
  const LOVED = -0.049;
  const LOVED_FROM = 80; // percent positive
  const PRICEY = -0.857;
  const PRICEY_FROM = 20; // US dollars
  const PRICEY_TO = 60;
  const SIZE = 0.144;
  const SIZE_FROM = 10; // reviews
  const SIZE_AT = 200;
  const SIZE_TO = 5000;
  const LEAST = 15; // never fewer copies per review than this
  // The same, for when it's known how long the game has been played in total.
  // That gives a second opinion on how many people own it, as it doesn't
  // depend on how many of them leave reviews:
  //   … × (hours played by everyone ÷ typical player's hours ÷ reviews ÷ PLAYED_AT) ^ PLAYED
  const WITH_HOURS = {
    BASE: 162, AGE_POWER: -0.318, LOVED: -0.032, PRICEY: -0.477, SIZE: 0.112, LEAST: 8,
    PLAYED: 0.401, PLAYED_AT: 54.6, PLAYED_FROM: 7, PLAYED_TO: 400,
    RANGE: { low: 0.51, high: 1.8 }
  };
  // Big hits get replayed for years, which made their estimates too high, and
  // few of them have reported sales. So the hours count less and less from the
  // first number of reviews here to the second, and not at all above that.
  const HOURS_FADE = [20000, 200000];
  // With only a few players at a time, hours are mostly noise and tend to make
  // estimates too high. So they can only raise one in full from the second
  // number of average players here, and not at all below the first.
  const RAISE_FROM = [10, 40];
  // Hours count only if player counts cover this much of the time since release.
  const MIN_COVERAGE = 0.8;
  const MIN_RECENT = 10; // recent reviews needed to go by their hours and languages
  const DETAILS_WAIT = 20000; // milliseconds before giving up on hours and languages
  // About 80% of the reported figures fall between these multiples.
  const RANGE = { low: 0.41, high: 2.16 };
  // Older games, as [release year, copies per review], with straight lines
  // between them and on to the 2020 figure above. From Video Game Insights'
  // 2021 study: https://www.gamedeveloper.com/business/how-to-estimate-steam-video-game-sales-in-2021-
  const OLDER = [[2013, 80], [2014, 70]];
  // Share of the US base price the average copy earned, after sales, refunds
  // and cheaper regional prices, as [days since release, share] points with
  // straight lines between them. The first is the middle figure from developers
  // who reported both copies and gross revenue, in tools/revenue-reports.csv.
  // The last is an assumption: older games sell mostly on discount.
  const PRICE_SHARE = [[365, 0.79], [4 * 365, 0.5]];
  // Games cost less in some countries, so copies sold there earn less. Reviews
  // in those countries' languages show roughly how many that is. When they're
  // known, the first-year share is this instead, and later ones change to match:
  //   SHARE × e ^ (CHEAP × share of recent reviews in CHEAP_LANGUAGES)
  const SHARE = 0.87;
  const CHEAP = -0.62;
  const CHEAP_LANGUAGES = new Set(["schinese", "russian", "turkish", "brazilian", "ukrainian",
    "latam", "vietnamese", "thai", "indonesian", "polish"]);
  // Below this many reviews the estimate is flagged as unreliable.
  const MIN_RELIABLE_REVIEWS = 50;
  // Wishlists per follower for unreleased games: the middle figure, and the
  // range most games fell in, from GameDiscoverCo's June 2023 survey of the
  // developers of 125+ games:
  // https://newsletter.gamediscover.co/p/why-your-steam-follower-to-wishlist
  const WISHLISTS = { low: 7, mid: 12, high: 20 };
  // Below this many followers the wishlist estimate is flagged as unreliable.
  const MIN_RELIABLE_FOLLOWERS = 100;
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
  // Two digits at most, for figures too rough to deserve more.
  const rough = (n) =>
    new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 2 }).format(n);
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

  // How many people follow a game on Steam, or null if Steam has no community
  // group for it. Followers are the members of that group.
  async function getFollowers(id) {
    const key = "followers:" + id;
    try {
      const entry = (await chrome.storage.local.get(key))[key];
      if (isFresh(entry)) return entry.value;
    } catch {}
    const res = await fetch(`https://steamcommunity.com/ogg/${id}/ajaxgetvanityandclanid/`, {
      credentials: "omit", signal: AbortSignal.timeout(DETAILS_WAIT)
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("HTTP " + res.status);
    const value = (await res.json())?.member_count ?? null;
    try { await chrome.storage.local.set({ [key]: { at: Date.now(), value } }); } catch {}
    return value;
  }

  function estimateWishlists(followers) {
    return {
      low: followers * WISHLISTS.low,
      mid: followers * WISHLISTS.mid,
      high: followers * WISHLISTS.high,
      reliable: followers >= MIN_RELIABLE_FOLLOWERS,
      formula: `Followers × ${WISHLISTS.mid}, the middle figure in a 2023 survey of developers. Most games were between ${WISHLISTS.low} and ${WISHLISTS.high}. Steam doesn't publish wishlist numbers.`
    };
  }

  const isOlder = (game) => new Date(game.playable * 1000).getUTCFullYear() < 2020;

  // What a game's own page adds to the estimate, or null if it wouldn't be used:
  //   played: hours played by everyone since release, and by the typical
  //     reviewer, as { total, typical }, or null if not known
  //   cheap: share of recent reviews in CHEAP_LANGUAGES, or null if too few
  //   failed: true if the player counts couldn't be loaded
  // Throws if the reviews couldn't be loaded.
  async function getDetails(id, game) {
    if (!game?.reviews || !game.price || !game.playable || game.free || game.soon || isOlder(game) || game.reviews >= HOURS_FADE[1]) return null;
    const key = "details:" + id;
    try {
      const entry = (await chrome.storage.local.get(key))[key];
      if (isFresh(entry)) return entry.value;
    } catch {}
    const signal = AbortSignal.timeout(DETAILS_WAIT);
    const late = new Promise((resolve, reject) => { signal.onabort = () => reject(signal.reason); });
    const query = new URLSearchParams({
      json: 1, filter: "recent", language: "all", num_per_page: 100, purchase_type: "steam"
    });
    const [counts, reviews] = await Promise.all([
      Promise.race([chrome.runtime.sendMessage({ playersOf: id }), late]).catch(() => null),
      fetch(`/ajaxappreviews/${id}?${query}`, { credentials: "omit", signal }).then((res) => res.json())
    ]);
    const recent = reviews?.reviews;
    if (!Array.isArray(recent)) throw new Error("no recent reviews");
    const failed = !Array.isArray(counts);
    const total = failed ? null : totalHours(counts, game.playable * 1000, Date.now());
    const hours = recent.map((r) => r.author.playtime_forever / 60).sort((a, b) => a - b);
    const enough = recent.length >= MIN_RECENT;
    const value = {
      played: total && enough ? { total, typical: Math.max(0.2, hours[hours.length >> 1]) } : null,
      cheap: enough ? recent.filter((r) => CHEAP_LANGUAGES.has(r.language)).length / recent.length : null,
      failed
    };
    if (!failed) try { await chrome.storage.local.set({ [key]: { at: Date.now(), value } }); } catch {}
    return value;
  }

  // Adds up [time, average players] points. Each lasts until the next one or
  // the end of its month: older points are one per month, newer ones closer.
  function totalHours(counts, from, to) {
    let hours = 0, covered = 0;
    counts.forEach(([time, players], i) => {
      const day = new Date(time);
      const monthEnd = Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1);
      const start = Math.max(time, from);
      const end = Math.min(counts[i + 1]?.[0] ?? Infinity, monthEnd, to);
      if (end <= start) return;
      hours += players * (end - start) / 3600e3;
      covered += end - start;
    });
    return covered >= MIN_COVERAGE * (to - from) ? hours : null;
  }

  function copiesPerReview(game, days, played) {
    const byReviews = copiesPerReviewWith(game, days);
    if (!played) return { per: byReviews, usedHours: false };
    const byHours = copiesPerReviewWith(game, days, played);
    let weight = 1 - position(game.reviews, HOURS_FADE);
    if (byHours > byReviews) weight *= position(played.total / 24 / Math.max(days, 0.5), RAISE_FROM);
    return { per: byHours ** weight * byReviews ** (1 - weight), usedHours: weight > 0 };
  }

  // How far n is from the first number to the second, on a log scale, as 0 to 1.
  function position(n, [from, to]) {
    return Math.min(1, Math.max(0, Math.log(n / from) / Math.log(to / from)));
  }

  function copiesPerReviewWith(game, days, played) {
    const set = played ? WITH_HOURS : { BASE, AGE_POWER, LOVED, PRICEY, SIZE, LEAST };
    const owners = played && played.total / played.typical / game.reviews;
    const recent = (days) => Math.max(set.LEAST, set.BASE * (Math.min(days, AGE_MAX_DAYS) + 2) ** set.AGE_POWER *
      Math.exp(set.LOVED * Math.max(0, (game.score ?? 0) - LOVED_FROM)) *
      Math.max(1, Math.min(game.price / 100, PRICEY_TO) / PRICEY_FROM) ** (set.PRICEY * Math.min(1, days / AGE_MAX_DAYS)) *
      (Math.min(Math.max(game.reviews, SIZE_FROM), SIZE_TO) / SIZE_AT) ** set.SIZE *
      (played ? (Math.min(Math.max(owners, set.PLAYED_FROM), set.PLAYED_TO) / set.PLAYED_AT) ** set.PLAYED : 1));
    if (!isOlder(game)) return recent(days);
    const year = new Date(game.playable * 1000).getUTCFullYear();
    const t = [...OLDER, [2020, recent(AGE_MAX_DAYS)]];
    if (year <= t[0][0]) return t[0][1];
    const i = t.findIndex(([y]) => year <= y);
    const k = (year - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[i - 1][1] + k * (t[i][1] - t[i - 1][1]);
  }

  function priceShare(days, cheap) {
    const share = priceShareByAge(days);
    return cheap == null ? share : share * SHARE * Math.exp(CHEAP * cheap) / PRICE_SHARE[0][1];
  }

  function priceShareByAge(days) {
    const t = PRICE_SHARE;
    if (days <= t[0][0]) return t[0][1];
    const i = t.findIndex(([d]) => days <= d);
    if (i < 0) return t[t.length - 1][1];
    const k = (days - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[i - 1][1] + k * (t[i][1] - t[i - 1][1]);
  }

  // Returns the estimate, or { none: reason } when there can't be one. details
  // is what getDetails found, if anything.
  function estimate(game, details) {
    const { played, cheap } = details ?? {};
    if (!game) return { none: "Steam has no data for this item." };
    if (game.free) return { none: "Free to play. In-game purchases can't be estimated from reviews." };
    if (game.soon) return { none: "Not released yet." };
    if (!game.price) return { none: "No US price on Steam." };
    if (!game.released) return { none: "No release date on Steam." };
    if (!game.reviews) return { none: "No reviews from Steam purchases yet." };

    const base = game.price / 100;
    const days = Math.max(0, (Date.now() / 1000 - game.playable) / 86400);
    const { per, usedHours } = copiesPerReview(game, days, played);
    const range = usedHours ? WITH_HOURS.RANGE : RANGE;
    const share = priceShare(days, cheap);
    const scale = (mid) => ({ low: mid * range.low, mid, high: mid * range.high });
    return {
      base,
      copies: scale(game.reviews * per),
      revenue: scale(game.reviews * per * base * share),
      played: usedHours ? played : null,
      reliable: game.reviews >= MIN_RELIABLE_REVIEWS,
      formula: `Reviews × ${Math.round(per)} (for its size, age, rating${usedHours ? ", price and hours played" : " and price"}) × price × ${share.toFixed(2)}. A rule of thumb, not sales data.`
    };
  }

  return { usd, num, rough, full, getGames, getFirstPost, getDetails, getFollowers, estimate, estimateWishlists };
})();
