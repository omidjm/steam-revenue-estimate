# Backlog

## Player counts for launch week

Game pages now use past player counts from Steam Charts, but it has nothing for games only a few days old. Steam's own live count (`https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=<id>`) barely helped when tested as a single reading. Recording it regularly for new releases might.

## More data for older games

Few games in `tools/announced-sales.csv` were announced more than two years after release, so estimates for those are the least certain.

## Tested and dropped: top-seller rank

Steam's weekly charts (`IStoreTopSellersService/GetWeeklyTopSellers/v1`, back to 2020 at least) stop at the top 100. Only 34 of 106 games with reported sales ever charted, and for those the rank didn't make estimates reliably better. Steam's live top-seller list goes about 9,000 games deep but has no history, so it would have to be recorded every day.
