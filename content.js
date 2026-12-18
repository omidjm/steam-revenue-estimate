// Adds a gross revenue estimate panel to a Steam store game page.
// The formula and data fetching live in estimate.js.
(() => {
  const appId = /^\/app\/(\d+)/.exec(location.pathname)?.[1];
  if (!appId) return;
  const { usd, num, full, getGames, getFirstPost, estimate } = Gmx;

  const body = el("div", "gmx-body");
  body.append(el("div", "gmx-muted", "Loading…"));
  const link = el("a", "gmx-link", "Gamalytic ↗");
  link.href = "https://gamalytic.com/game/" + appId;
  link.target = "_blank";
  link.rel = "noopener";
  link.title = "Compare with Gamalytic's estimate";
  const head = el("div", "gmx-head");
  head.append(el("span", "gmx-title", "Revenue estimate"), link);
  const dates = el("dl", "gmx-rows");
  const panel = el("div", "gmx-panel");
  panel.append(head, body);
  mount();

  const loaded = getGames([appId]).then((games) => {
    render(games[appId]);
    return games[appId];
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

  function render(game) {
    const e = estimate(game);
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
      ["US base price", "$" + e.base.toFixed(2)]
    ]) rows.append(el("dt", null, k), el("dd", null, v));

    body.replaceChildren(big, rows, dates);
    if (!e.reliable) body.append(el("div", "gmx-warn", "Few reviews, so this estimate is very rough."));
    body.append(el("div", "gmx-foot", e.formula));
  }

  function renderDates(game, post) {
    const playable = game?.soon ? null : game?.playable;
    const known = [post, playable].filter(Boolean);
    if (known.length) addDate("Public since (or earlier)", Math.min(...known),
      "The game's first Steam announcement, or its first release if that came sooner. " +
      "Steam doesn't say when the store page went up, so it may have been public before this.");
    // Only worth a row when it isn't the release date Steam already shows.
    if (playable && playable < game.released) addDate("First playable", playable,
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
