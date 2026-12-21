// Fits the copies-per-review constants in estimate.js to announced-sales.csv
// and small-game-sales.csv, and tests them on games left out of the fit. Run: node tools/fit-formula.js
const fs = require("fs");
const path = require("path");
const AGE_MAX_DAYS = 60, LOVED_FROM = 80, PRICEY_FROM = 20, PRICEY_TO = 60, LEAST = 15;
const SIZE_FROM = 10, SIZE_AT = 200, SIZE_TO = 5000;
const RIDGE = 0.3; // keeps effects modest where there's little data

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8").trim().split(/\r?\n/).slice(1).map((line) => {
  const [id, , , days, copies, reviews, score, price] = line.match(/("([^"]|"")*"|[^,]*)(?=,|$)/g).filter((x) => x !== "");
  return {
    id, y: Math.log(copies / reviews),
    x: [
      1, Math.log(Math.min(+days, AGE_MAX_DAYS) + 2), Math.max(0, score - LOVED_FROM),
      Math.min(1, days / AGE_MAX_DAYS) * Math.max(0, Math.log(Math.min(price, PRICEY_TO) / PRICEY_FROM)),
      Math.log(Math.min(Math.max(reviews, SIZE_FROM), SIZE_TO) / SIZE_AT)
    ]
  };
});
const rows = [...read("announced-sales.csv"), ...read("small-game-sales.csv")];
// Each game counts once, however many times it announced.
for (const r of rows) r.w = 1 / rows.filter((o) => o.id === r.id).length;

// Weighted least squares, by Gauss-Jordan elimination.
function fit(set) {
  const n = set[0].x.map((_, i) => i);
  const m = n.map((i) => n.map((j) => set.reduce((s, r) => s + r.w * r.x[i] * r.x[j], i === j && i ? RIDGE : 0))
    .concat(set.reduce((s, r) => s + r.w * r.x[i] * r.y, 0)));
  for (const i of n) for (const j of n) if (j !== i) {
    const k = m[j][i] / m[i][i];
    m[j] = m[j].map((v, c) => v - k * m[i][c]);
  }
  return m.map((r, i) => r[n.length] / r[i]);
}
const predict = (c, r) => Math.max(Math.log(LEAST), r.x.reduce((s, x, i) => s + x * c[i], 0));
function quantile(errors, p) {
  const sorted = [...errors].sort((a, b) => a[0] - b[0]);
  const total = sorted.reduce((s, e) => s + e[1], 0);
  let sum = 0;
  for (const [v, w] of sorted) if ((sum += w) >= p * total) return Math.exp(v);
}

// Real ÷ predicted, for each game predicted without it.
const errors = rows.map((r) => [r.y - predict(fit(rows.filter((o) => o.id !== r.id)), r), r.w]);
const middle = quantile(errors, 0.5);
const c = fit(rows);
console.log(rows.length, "announcements,", new Set(rows.map((r) => r.id)).size, "games");
console.log("BASE", (Math.exp(c[0]) * middle).toFixed(0), " AGE_POWER", c[1].toFixed(3), " LOVED", c[2].toFixed(3), " PRICEY", c[3].toFixed(3), " SIZE", c[4].toFixed(3));
console.log("RANGE low", (quantile(errors, 0.1) / middle).toFixed(2), " high", (quantile(errors, 0.9) / middle).toFixed(2));
const centred = errors.map(([e, w]) => [e - Math.log(middle), w]);
const within = centred.filter(([e]) => Math.abs(e) <= Math.log(2)).reduce((s, e) => s + e[1], 0) / centred.reduce((s, e) => s + e[1], 0);
console.log("typical miss", quantile(centred.map(([e, w]) => [Math.abs(e), w]), 0.5).toFixed(2) + "x,", Math.round(within * 100) + "% within 2x");

// Totals that include consoles are a ceiling: Steam alone can't have sold more.
const totals = read("all-platform-sales.csv");
const over = totals.filter((r) => predict(c, r) + Math.log(middle) > r.y);
console.log(over.length, "of", totals.length, "all-platform totals exceeded");
