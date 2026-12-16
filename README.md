# Revenue Estimate for Steam

A Chrome extension that shows a rough gross revenue estimate for games on Steam, worked out from each game's review count, price and release year. It needs no account or API key.

![Estimate panel on a game page](store/screenshot-1-game.png)

- **Game pages** get a panel with revenue, copies sold, review count and price.
- **Search results, wishlists, publisher and developer pages** get a short "Est. $1.8M" per game. Hover over it for the range and details.

## Install from source

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.

It also works in Edge and other Chromium browsers.

## How the estimate works

```
copies sold   ≈ reviews from Steam purchases × copies per review
gross revenue ≈ copies sold × US base price × 0.7
```

| Release year | Low | Typical | High |
|---|---|---|---|
| 2013 and earlier | 40 | 80 | 100 |
| 2014 | 40 | 70 | 100 |
| 2020 and later | 20 | 30 | 55 |

Copies per review for the years in between follow a straight line.

- **Copies per review** comes from [Video Game Insights' 2021 study](https://www.gamedeveloper.com/business/how-to-estimate-steam-video-game-sales-in-2021-) of over 10,000 games.
- **Reviews** leave out players who activated a key bought elsewhere, because those sales earned no Steam revenue.
- **0.7** allows for sales, refunds and cheaper regional prices. It's an assumption, not a measured figure.

**This is a rule of thumb, not sales data.** Expect it to be off by a factor of two or more for some games. The study is from 2021, so newer games are the least certain, and anything with fewer than 50 reviews is marked as very rough. Free and unreleased games get no estimate.

The numbers are constants at the top of `estimate.js`.

## Privacy

Nothing about you is collected. See [PRIVACY.md](PRIVACY.md).

## Files

- `estimate.js`: the formula, the request to Steam and a 24-hour cache.
- `content.js`: the panel on game pages.
- `lists.js`: the short estimates on pages that list games. It only looks up games on or near the screen.
- `tools/make-icons.js`: draws the icons.
- `store/`: Chrome Web Store text and images.

To build the zip for the Chrome Web Store, run this in PowerShell:

```powershell
tools\package.ps1
```

## Disclaimer

Not affiliated with or endorsed by Valve or Gamalytic. Steam is a trademark of Valve Corporation. The extension uses Steam store endpoints that Valve doesn't document, so a Steam update may break it.

## Licence

[MIT](LICENSE)
