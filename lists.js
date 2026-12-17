// Adds a short revenue estimate to each game on Steam pages that list games:
// search results, wishlists, and publisher and developer pages.
// The formula and data fetching live in estimate.js.
(() => {
  const { usd, num, full, getGames, estimate } = Gmx;
  let pending = new Set(); // chips on screen waiting for the next request
  let flushTimer = 0;
  let scanTimer = 0;

  // Only look up games that are on screen or about to be.
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      visible.unobserve(entry.target);
      pending.add(entry.target);
    }
    if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 150);
  }, { rootMargin: "300px" });

  // These pages add, replace and reuse rows while scrolling and filtering.
  new MutationObserver(() => {
    if (!scanTimer) scanTimer = setTimeout(scan, 200);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
  scan();

  function scan() {
    scanTimer = 0;
    if (location.pathname.startsWith("/search")) scanSearch(); else scanCards();
  }

  function scanSearch() {
    for (const row of document.querySelectorAll("#search_resultsRows > a.search_result_row[data-ds-appid]")) {
      // Packages list several app ids, so they have no review count of their own.
      const id = row.dataset.dsAppid;
      const spot = row.querySelector(".search_platforms");
      if (!spot || !/^\d+$/.test(id)) continue;
      place(id, spot.querySelector(".gmx-chip"), (chip) => spot.append(chip));
    }
  }

  // Class names on these pages are machine-generated and change with Steam
  // updates, so this looks for what they have in common: a link to a game
  // with text in it, either its title or a cover with the price below. Cover
  // links without text are skipped, as the title link next to them counts.
  function scanCards() {
    for (const link of document.querySelectorAll('a[href*="/app/"]')) {
      const id = appId(link);
      if (!id || !hasLabel(link)) continue;
      if (link.closest("header, footer, nav, #global_header, #store_header")) continue;
      // Skip links in running text, such as a publisher's description.
      const inText = [...link.parentNode.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());
      if (inText) continue;
      const next = link.nextElementSibling;
      const chip = next?.classList.contains("gmx-chip") ? next : null;
      // One estimate per game card: wishlist rows also link the price.
      if (firstInCard(link, id) !== link) {
        chip?.remove();
        continue;
      }
      place(id, chip, (chip) => {
        // On its own line, unless the page lays the title out in a row.
        const box = getComputedStyle(link.parentNode);
        const inRow = box.display.includes("flex") && box.flexDirection.startsWith("row");
        if (!inRow) chip.classList.add("gmx-under");
        link.after(chip);
      });
    }
  }

  function appId(link) {
    return /^https:\/\/store\.steampowered\.com\/app\/(\d+)/.exec(link.href)?.[1];
  }

  function hasLabel(link) {
    return !link.hash && !!link.textContent.trim();
  }

  // The first labelled link in the card around this one. A card is the
  // largest surrounding element that links to no other game.
  function firstInCard(link, id) {
    let first = link;
    for (let box = link.parentElement; box && box !== document.body; box = box.parentElement) {
      const links = [...box.querySelectorAll('a[href*="/app/"]')];
      if (links.some((l) => appId(l) !== id)) break;
      first = links.find(hasLabel) ?? first;
    }
    return first;
  }

  function place(id, chip, insert) {
    if (chip?.dataset.gmxId === id) return;
    if (!chip) {
      chip = document.createElement("span");
      chip.className = "gmx-chip";
      insert(chip);
    }
    // New chip, or the page reused this row for another game.
    chip.dataset.gmxId = id;
    chip.textContent = "";
    chip.title = "";
    visible.unobserve(chip);
    visible.observe(chip);
  }

  async function flush() {
    flushTimer = 0;
    const chips = [...pending].filter((c) => c.isConnected);
    pending = new Set();
    if (!chips.length) return;
    const wanted = chips.map((chip) => [chip, chip.dataset.gmxId]);
    let games, error;
    try {
      games = await getGames([...new Set(wanted.map(([, id]) => id))]);
    } catch (e) {
      error = e;
    }
    for (const [chip, id] of wanted) {
      if (chip.dataset.gmxId !== id) continue; // reused while loading
      if (error) show(chip, "Estimate unavailable", error.message, true);
      else fill(chip, games[id]);
    }
  }

  function fill(chip, game) {
    const e = estimate(game);
    if (e.none) return show(chip, "No estimate", e.none, true);
    show(chip, "Est. " + usd(e.revenue.mid) + (e.reliable ? "" : " (few reviews)"),
      `Est. gross revenue ${usd(e.revenue.low)} – ${usd(e.revenue.high)}\n` +
      `Est. copies sold ${num(Math.round(e.copies.mid))}\n` +
      `${full(game.reviews)} reviews from Steam purchases, US base price $${e.base.toFixed(2)}`,
      !e.reliable);
  }

  function show(chip, text, title, dim) {
    chip.textContent = text;
    chip.title = title;
    chip.classList.toggle("gmx-dim", dim);
  }
})();
