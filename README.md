# Revenue Estimate for Steam

A browser extension for Chrome, Firefox and Safari that shows a rough gross revenue estimate for games on Steam, worked out from each game's review count, rating, price, age and past player counts. It needs no account or API key.

![Estimate panel on the Stardew Valley page](store/screenshot-1-game.png)

- **Game pages** get a panel with revenue, copies sold, review count and price. It also shows when the game was first public on Steam and when it was first playable, early access included.
- **Pages of unreleased games** show the number of followers and a rough wishlist estimate instead.
- **Search results, wishlists, publisher and developer pages** get a short "Est. $1.8M" per game. Hover over it for the range and details.

## Install from source

Download or clone this repository first. The folder works as it is in Chrome and Safari. Firefox needs its own build, as below.

### Chrome, Edge and other Chromium browsers

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the folder.

### Firefox (140 or later)

Install it from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/revenue-estimate-for-steam/). It stays installed and updates itself, but can be a version behind this repository.

To try the code here instead:

1. Open `about:debugging#/runtime/this-firefox`.
2. Get the Firefox build: run `tools\package.ps1` as described under [Files](#files), or unpack the Firefox zip from the [releases](https://github.com/omidjm/steam-revenue-estimate/releases).
3. Click **Load Temporary Add-on** and pick `manifest.json` in `dist\firefox` or the unpacked folder. Firefox removes it when you quit.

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
- **Price share** allows for sales, refunds and cheaper regional prices. It's 0.79 for the first year, the middle figure from 14 games whose developers reported both copies and gross revenue (`tools/revenue-reports.csv`). Games cost less in some countries, so on game pages the share also depends on how many of up to 100 recent reviews are in Chinese, Russian, Turkish, Brazilian Portuguese and similar languages: 0.87 with none, 0.72 at 30% and 0.59 at 60%. On the same 14 games, each predicted without its own figures, that cut the average miss from 13% to 8%. After the first year the share falls towards 0.5 by the end of the fourth, as older games sell mostly on discount. That part is an assumption, as few developers report that late.

### Hours played

Some games get far more reviews per sale than others, and nothing about the reviews shows which. So on game pages there's a second check: how long everyone has played the game in total, divided by how long a typical reviewer has. Few hours for the number of reviews means fewer copies per review.

- **Total hours** are average player counts from [Steam Charts](https://steamcharts.com/about), added up since release. **A typical reviewer's hours** are the middle figure of up to 100 recent reviews on Steam.
- On 87 games with this data, each predicted without its own figures, it put 82% within 2 times the reported number, up from 77% with reviews alone. `tools/hours-played.csv` has the data.
- It counts less from 20,000 reviews and not at all from 200,000, as big hits get replayed for years and came out too high.
- With few people playing at a time, hours are mostly noise. Below 10 average players they can lower an estimate but not raise it, and they count in full from 40.
- Very new games, games from before 2020 and games Steam Charts didn't follow from the start go by reviews alone, with a wider range. So do the short estimates on search results and other lists, which can differ from the game's own page for that reason.

### How accurate it is

**This is a rule of thumb, not sales data.** With reviews alone, when each game was predicted without using its own figures, half were within about 1.5 times the reported number and 70% within 2 times. The low and high figures cover about 80% of them. The data still leans towards successful games, and few of the games in it are older than two years. Anything with fewer than 50 reviews is marked as very rough. Free and unreleased games get no revenue estimate.

The numbers are constants at the top of `estimate.js`. To re-tune them, add rows to the CSV files and run `node tools/fit-formula.js`.

## Wishlists for unreleased games

Steam doesn't publish wishlist numbers, but it does show how many people follow a game. The estimate is followers × 12, with a range of 7 to 20 times. Those are the middle figure and the range most games fell in, from [GameDiscoverCo's June 2023 survey](https://newsletter.gamediscover.co/p/why-your-steam-follower-to-wishlist) of the developers of more than 125 games. It's rougher than the revenue estimate: the ratio varies by genre, showcases and Steam festivals can push it up, and it may have changed since. Below 100 followers it's marked as very rough.

## First public date

Steam doesn't say when a store page went up. "Public since (or earlier)" is the date of the game's first Steam announcement, or its first release if that came sooner. The page may have been public for a while before that.

## Privacy

Nothing about you is collected. See [PRIVACY.md](PRIVACY.md).

## Files

- `estimate.js`: the formula, the request to Steam and a 24-hour cache.
- `background.js`: gets past player counts from Steam Charts, for game pages.
- `content.js`: the panel on game pages, released or not.
- `lists.js`: the short estimates on pages that list games. It only looks up games on or near the screen.
- `tools/announced-sales.csv`, `tools/small-game-sales.csv`, `tools/all-platform-sales.csv`, `tools/hours-played.csv`, `tools/revenue-reports.csv` and `tools/fit-formula.js`: the sales figures behind the formula, and the script that fits it.
- `tools/make-icons.js`: draws the icons.
- `tools/package.ps1`: builds a zip for each browser.
- `tools/firefox.json`: manifest settings only Firefox needs.
- `store/`: Chrome Web Store text and images.

To build the Chrome, Firefox and Safari zips into `dist`, run this in PowerShell:

```powershell
tools\package.ps1
```

It needs Windows 10 or 11 and nothing else: it uses the Windows PowerShell 5.1 and `tar` that come with Windows. It copies the files as they are. The only generated file is the Firefox `manifest.json`, which is `manifest.json` with the settings in `tools/firefox.json` added or replaced. If Windows blocks the script, run `powershell -ExecutionPolicy Bypass -File tools\package.ps1`.

## Disclaimer

Not affiliated with or endorsed by Valve, Gamalytic or Steam Charts. Steam is a trademark of Valve Corporation. The extension uses Steam store endpoints that Valve doesn't document, so a Steam update may break it.

## Licence

[MIT](LICENSE)
