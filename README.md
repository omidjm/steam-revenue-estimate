# Revenue Estimate for Steam

A browser extension for Chrome, Firefox and Safari that shows a rough gross revenue estimate for games on Steam, worked out from each game's review count, rating, price and age. It needs no account or API key.

![Estimate panel on the Stardew Valley page](store/screenshot-1-game.png)

- **Game pages** get a panel with revenue, copies sold, review count and price. It also shows when the game was first public on Steam and when it was first playable, early access included.
- **Search results, wishlists, publisher and developer pages** get a short "Est. $1.8M" per game. Hover over it for the range and details.

## Install from source

Download or clone this repository first. The same folder works in all three browsers.

### Chrome, Edge and other Chromium browsers

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the folder.

### Firefox (140 or later)

Install it from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/revenue-estimate-for-steam/). It stays installed and updates itself, but can be a version behind this repository.

To try the code here instead:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json` in the folder. Firefox removes it when you quit.

### Safari on a Mac

Not tested in Safari yet. These steps are for Safari 17 or later.

1. In Safari's settings, open **Advanced** and tick **Show features for web developers**.
2. Open the **Developer** tab, tick **Allow unsigned extensions**, then click **Add Temporary Extension** and pick the folder.
3. Turn it on in the **Extensions** tab, and allow it on `store.steampowered.com` if Safari asks.

Safari removes it after 24 hours or when you quit. A permanent install, or one on iPhone or iPad, has to be packaged as an app with an Apple Developer account. On a Mac with Xcode, this makes the project:

```sh
xcrun safari-web-extension-packager /path/to/folder
```

## How the estimate works

```
copies sold   ≈ reviews from Steam purchases × copies per review
gross revenue ≈ copies sold × US base price × price share
```

**Copies per review** depends on how long the game has been out, how well it's rated, what it costs and how many reviews it has. Buyers take time to leave reviews, and well-loved games and small games get more reviews per sale. For a game with 200 reviews:

| Out for | 80% positive or less | 90% positive | 95% positive | 98% positive |
|---|---|---|---|---|
| 1 day | 134 | 82 | 64 | 55 |
| 7 days | 97 | 59 | 46 | 40 |
| 30 days | 67 | 41 | 32 | 28 |
| 60 days or more | 55 | 34 | 26 | 23 |

- **Size:** a game with 20 reviews uses 72% of these figures, one with 1,000 uses 126%, and one with 5,000 or more uses 159%.
- **Price:** games over $20 get fewer. After 60 days, a $30 game uses 71%, a $40 game 55% and a $60 game 39%. The figure never goes below 15.
- **Where they come from:** 110 games whose developers reported their own sales, compared with each game's review count that day. `tools/announced-sales.csv` has sales announced on Steam, mostly by successful games. `tools/small-game-sales.csv` has smaller games, mostly from postmortems and small milestones, with a link to each source. The formula is also checked against totals that include consoles, in `tools/all-platform-sales.csv`, which Steam sales alone shouldn't exceed.
- Games first released before 2020 use older figures instead: 80 for 2013 and earlier and 70 for 2014, then a straight line down to the 60-day figure above. Those come from [Video Game Insights' 2021 study](https://www.gamedeveloper.com/business/how-to-estimate-steam-video-game-sales-in-2021-).
- **Reviews** leave out players who activated a key bought elsewhere, because those sales earned no Steam revenue.
- **Price share** allows for sales, refunds and cheaper regional prices. It's 0.85 for the first month, falling to 0.7 by the end of the first year and 0.5 by the end of the fourth, as older games sell mostly on discount. These are assumptions, not measured figures.

**This is a rule of thumb, not sales data.** When each game was predicted without using its own figures, half were within about 1.5 times the reported number and 70% within 2 times. The low and high figures cover about 80% of them. The data still leans towards successful games, and few of the games in it are older than two years. Anything with fewer than 50 reviews is marked as very rough. Free and unreleased games get no estimate.

The numbers are constants at the top of `estimate.js`. To re-tune them, add rows to the CSV files and run `node tools/fit-formula.js`.

## First public date

Steam doesn't say when a store page went up. "Public since (or earlier)" is the date of the game's first Steam announcement, or its first release if that came sooner. The page may have been public for a while before that.

## Privacy

Nothing about you is collected. See [PRIVACY.md](PRIVACY.md).

## Files

- `estimate.js`: the formula, the request to Steam and a 24-hour cache.
- `content.js`: the panel on game pages.
- `lists.js`: the short estimates on pages that list games. It only looks up games on or near the screen.
- `tools/announced-sales.csv`, `tools/small-game-sales.csv`, `tools/all-platform-sales.csv` and `tools/fit-formula.js`: the sales figures behind the formula, and the script that fits it.
- `tools/make-icons.js`: draws the icons.
- `tools/package.ps1`: builds a zip for each browser.
- `tools/firefox.json`: manifest settings only Firefox needs.
- `store/`: Chrome Web Store text and images.

To build the Chrome, Firefox and Safari zips into `dist`, run this in PowerShell:

```powershell
tools\package.ps1
```

It needs Windows 10 or 11 and nothing else: it uses the Windows PowerShell 5.1 and `tar` that come with Windows. It copies the files as they are. The only generated file is the Firefox `manifest.json`, which is `manifest.json` plus `tools/firefox.json`. If Windows blocks the script, run `powershell -ExecutionPolicy Bypass -File tools\package.ps1`.

## Disclaimer

Not affiliated with or endorsed by Valve or Gamalytic. Steam is a trademark of Valve Corporation. The extension uses Steam store endpoints that Valve doesn't document, so a Steam update may break it.

## Licence

[MIT](LICENSE)
