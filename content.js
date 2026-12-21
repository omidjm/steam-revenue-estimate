// Adds an estimate panel to a Steam store game page: gross revenue, or
// followers and wishlists if the game isn't released yet.
// The formula and data fetching live in estimate.js.
(() => {
  const appId = /^\/app\/(\d+)/.exec(location.pathname)?.[1];
  if (!appId) return;
  const { usd, num, rough, full, getGames, getFirstPost, getDetails, getFollowers, estimate, estimateWishlists } = Gmx;

  const body = el("div", "gmx-body");
  body.append(el("div", "gmx-muted", "Loading…"));
  const link = el("a", "gmx-link", "Gamalytic ↗");
  link.href = "https://gamalytic.com/game/" + appId;
  link.target = "_blank";
  link.rel = "noopener";
  link.title = "Compare with Gamalytic's estimate";
  const head = el("div", "gmx-head");
  const title = el("span", "gmx-title", "Revenue estimate");
  head.append(title, link);
  const dates = el("dl", "gmx-rows");
  const panel = el("div", "gmx-panel");
  panel.append(head, body);
  mount();

  const loaded = getGames([appId]).then((games) => {
    const game = games[appId];
    if (game?.soon) {
      title.textContent = "Wishlist estimate";
      getFollowers(appId).then(renderUnreleased, () =>
        body.replaceChildren(el("div", "gmx-muted", "Not released yet. Couldn't load its followers. Reload to try again."), dates));
      return game;
    }
    // The estimate goes by reviews alone until the page's extra details are in, which
    // can take several seconds.
    render(game, null, "Checking hours played…");
    const failed = "Couldn't load the hours played, so this goes by reviews alone. Reload to try again.";
    getDetails(appId, game).then(
      (details) => render(game, details, details?.failed ? failed : null),
      () => render(game, null, failed)
    );
    return game;
  });
  loaded.catch((e) => body.replaceChildren(el("div", "gmx-muted", `Couldn't load Steam data (${e.message}).`)));
  // The dates are an extra, so the panel just leaves them out if they fail.
  Promise.all([loaded, getFirstPost(appId).catch(() => null)]).then(
    ([game, post]) => renderDates(game, post),
    () => {}
  );

  function mount() {
    // Page header, under the reviews / release date / developer rows.
    const header = document.querySelector(".glance_ctn_responsive_left");
    if (header) { panel.classList.add("gmx-in-header"); header.append(panel); return; }
    const side = document.querySelector(".rightcol.game_meta_data");
    if (side) side.prepend(panel);
    // Neither exists on age-check pages, where there's nothing to add to.
  }

  function render(game, details, note) {
    const e = estimate(game, details);
    if (e.none) {
      body.replaceChildren(el("div", "gmx-muted", e.none), dates);
      return;
    }
    const big = el("div", "gmx-revenue");
    big.append(
      el("span", "gmx-label", "Est. gross revenue"),
      el("span", "gmx-value", usd(e.revenue.mid)),
      el("span", "gmx-range", `${usd(e.revenue.low)} – ${usd(e.revenue.high)}`)
    );
    const rows = el("dl", "gmx-rows");
    const whole = (n) => num(Math.round(n));
    for (const [k, v] of [
      ["Est. copies sold", `${whole(e.copies.mid)} (${whole(e.copies.low)}–${whole(e.copies.high)})`],
      ["Reviews (Steam purchases)", full(game.reviews)],
      ...(e.played ? [["Hours played by everyone", whole(e.played.total)], ["Typical reviewer's hours", e.played.typical.toFixed(1)]] : []),
      ["US base price", "$" + e.base.toFixed(2)]
    ]) rows.append(el("dt", null, k), el("dd", null, v));

    body.replaceChildren(big, rows, dates);
    if (!e.reliable) body.append(el("div", "gmx-warn", "Few reviews, so this estimate is very rough."));
    if (note) body.append(el("div", "gmx-foot", note));
    body.append(el("div", "gmx-foot", e.formula));
    if (e.played) {
      const source = el("a", "gmx-link", "Steam Charts");
      source.href = "https://steamcharts.com/app/" + appId;
      source.target = "_blank";
      source.rel = "noopener";
      const note = el("div", "gmx-foot", "Past player counts from ");
      note.append(source, ".");
      body.append(note);
    }
  }

  function renderUnreleased(followers) {
    if (followers == null) {
      body.replaceChildren(el("div", "gmx-muted", "Not released yet, and Steam has no follower count for it."), dates);
      return;
    }
    const w = estimateWishlists(followers);
    const big = el("div", "gmx-revenue");
    big.append(
      el("span", "gmx-label", "Est. wishlists"),
      el("span", "gmx-value", rough(w.mid)),
      el("span", "gmx-range", `${rough(w.low)} – ${rough(w.high)}`)
    );
    const rows = el("dl", "gmx-rows");
    rows.append(el("dt", null, "Followers"), el("dd", null, full(followers)));
    body.replaceChildren(big, rows, dates);
    if (!w.reliable) body.append(el("div", "gmx-warn", "Few followers, so this estimate is very rough."));
    body.append(el("div", "gmx-foot", w.formula));
  }

  function renderDates(game, post) {
    const playable = game?.soon ? null : game?.playable;
    const known = [post, playable].filter(Boolean);
    if (known.length) addDate("Public since (or earlier)", Math.min(...known),
      "The game's first Steam announcement, or its first release if that came sooner. " +
      "Steam doesn't say when the store page went up, so it may have been public before this.");
    if (playable) addDate("First playable", playable,
      "The first release on Steam, including early access.");
  }

  function addDate(label, time, title) {
    const text = new Date(time * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    const value = el("dd", null, text);
    const name = el("dt", null, label);
    name.title = value.title = title;
    dates.append(name, value);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
})();
