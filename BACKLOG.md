# Backlog

## Better estimates for new releases (planned as 1.1.0)

**Problem:** estimates for games that just came out are probably too low. Reviews lag behind sales, and the 0.7 price share allows for discounts that haven't happened yet. Example: Defilade, two days after release on 17 December 2026, had 2,559 reviews at $19 and showed $1M while 13,143 people were playing.

**Plan, for games released in the last 30 days:**

- Use a price share of 0.85 instead of 0.7 (an assumption).
- On game pages, get the current player count and work out players per review. Use it to pick copies per review within the study's 20–55 range:
  - about 1.4 or lower (typical for a new game): 30
  - 3.5 times typical or more: 55
  - in between: rise gradually
- Say why in the panel, for example "Just released, 13,143 playing now: using the high end".
- In lists, keep 30 and mark the game "(new)", because player counts come one game at a time.

Defilade would show about $2.3M.

**Notes:**

- Player counts are free and need no key: `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=<id>`. Steam doesn't let web pages read this address, so it needs a background script and host permission for `api.steampowered.com`. Existing users may be asked to approve that, and Firefox needs a new submission to Mozilla.
- 1.4 is the median of 22 paid games under two weeks old with 100+ reviews, measured once on 17 December 2026. Measure again before building.
- Keep the cap. Players per review also depends on how long people play: Football Manager 27 scored 11.6.
- The cut-offs are judgement calls that need real sales figures to check. Don't tune them to another estimate site's numbers.
- Update the README's formula section and `PRIVACY.md` with the change.

## After Mozilla approves the Firefox version

- Point the README and the v1.0.1 release notes to the Mozilla page instead of the temporary install.
