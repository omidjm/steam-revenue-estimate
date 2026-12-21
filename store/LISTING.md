# Chrome Web Store listing

Text and answers to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole).

## Store listing

**Name:** Revenue Estimate for Steam (comes from the manifest)

**Category:** Games, or Tools

**Description:**

> See a rough gross revenue estimate for games while you browse Steam.
>
> • Game pages: a panel with estimated revenue, copies sold, review count and price
> • Unreleased games: the number of followers and a rough wishlist estimate
> • Search results, wishlists, publisher and developer pages: a short estimate next to each game
> • Hover over any estimate for its low–high range
>
> No account or API key needed, and nothing about you is collected.
>
> HOW IT WORKS
> Copies sold are estimated from a game's Steam-purchase reviews, rating and age, then multiplied by its US price with an allowance for sales and regional pricing. This is a rule of thumb, not sales data, and can be well off for individual games. Free and unreleased games get no revenue estimate.
>
> Not affiliated with or endorsed by Valve. Steam is a trademark of Valve Corporation.

**Images:** `screenshot-1-game.png`, `screenshot-2-search.png`, `screenshot-3-publisher.png` (1280×800), `promo-440x280.png` (small promo tile). The store icon is `../icons/128.png`.

## Privacy tab

**Single purpose:** Shows an estimated gross revenue figure for games on Steam store pages.

**Why `storage`:** Keeps looked-up game data (price, release dates, review count and rating) for 24 hours so pages load faster and Steam gets fewer requests.

**Why it runs on store.steampowered.com:** It reads the ids of the games shown on the page and adds the estimates next to them. It runs only on game, search, wishlist, publisher and developer pages.

**Remote code:** No.

**Data usage:** Read the dashboard's definitions before ticking these boxes. The extension sends the ids of games on the page to Valve's Steam service, and the developer receives nothing.

**Privacy policy URL:** the public link to `PRIVACY.md` on GitHub.
