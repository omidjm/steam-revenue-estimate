# Backlog

## Use player counts

The formula now allows for a game's age and rating, which fixed most of the shortfall on new releases. Players online could narrow it further, since sales per review still vary a lot in launch week.

- Player counts are free and need no key: `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=<id>`. Steam doesn't let web pages read this address, so it needs a background script and host permission for `api.steampowered.com`. Existing users may be asked to approve that, and Firefox needs a new submission to Mozilla.
- Only current counts are available, so test it by recording players and reviews whenever a developer announces sales.
- Players per review also depends on how long people play: Football Manager 27 scored 11.6 against a typical 1.4 for new games.

## More data for older games

Few games in `tools/announced-sales.csv` were announced more than two years after release, so estimates for those are the least certain.

## After Mozilla approves the Firefox version

- Point the README and the v1.0.1 release notes to the Mozilla page instead of the temporary install.
