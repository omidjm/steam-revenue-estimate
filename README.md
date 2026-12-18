# Revenue Estimate for Steam

A browser extension for Chrome, Firefox and Safari that shows a rough gross revenue estimate for games on Steam, worked out from each game's review count, price and release year. It needs no account or API key.

![Estimate panel on the Stardew Valley page](store/screenshot-1-game.png)

- **Game pages** get a panel with revenue, copies sold, review count and price. It also shows when the game was first public on Steam, and when it was first playable if it had early access.
- **Search results, wishlists, publisher and developer pages** get a short "Est. $1.8M" per game. Hover over it for the range and details.

## Install from source

Download or clone this repository first. The same folder works in all three browsers.

### Chrome, Edge and other Chromium browsers

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the folder.

### Firefox (140 or later)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json` in the folder.

Tested in Firefox 162 on Windows. Firefox removes it when you quit. A permanent install needs a copy signed by Mozilla, which there isn't yet.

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

## First public date

Steam doesn't say when a store page went up. "Public since (or earlier)" is the date of the game's first Steam announcement, or its first release if that came sooner. The page may have been public for a while before that.

## Privacy

Nothing about you is collected. See [PRIVACY.md](PRIVACY.md).

## Files

- `estimate.js`: the formula, the request to Steam and a 24-hour cache.
- `content.js`: the panel on game pages.
- `lists.js`: the short estimates on pages that list games. It only looks up games on or near the screen.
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
