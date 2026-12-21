// Fetches past player counts from Steam Charts for the game page panel, as
// pages on Steam's own site aren't allowed to.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!/^\d+$/.test(message?.playersOf)) return;
  fetch(`https://steamcharts.com/app/${message.playersOf}/chart-data.json`, { credentials: "omit" })
    .then((res) => (res.ok ? res.json() : null))
    .then(reply, () => reply(null));
  return true; // the reply comes later
});
