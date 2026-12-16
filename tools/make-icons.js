// Draws the extension icons (rising bars on a blue tile) as PNG files.
// Run from the project root: node tools/make-icons.js
const fs = require("fs");
const zlib = require("zlib");

const inRound = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r)), dy = Math.max(y0 + r - y, 0, y - (y1 - r));
  return dx * dx + dy * dy <= r * r;
};
// Colour at a point of the 128-unit design, or null for transparent.
function colour(x, y) {
  if (!inRound(x, y, 8, 8, 120, 120, 22)) return null;
  if (inRound(x, y, 28, 70, 46, 98, 4)) return [102, 192, 244];
  if (inRound(x, y, 55, 50, 73, 98, 4)) return [160, 217, 250];
  if (inRound(x, y, 82, 28, 100, 98, 4)) return [255, 255, 255];
  return [23, 64, 104];
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(zlib.crc32(body));
  return Buffer.concat([len, body, crc]);
}
for (const size of [16, 32, 48, 128]) {
  const S = 8, raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let n = 0, sum = [0, 0, 0];
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      const c = colour((px + (i + 0.5) / S) * 128 / size, (py + (j + 0.5) / S) * 128 / size);
      if (c) { n++; c.forEach((v, k) => (sum[k] += v)); }
    }
    const at = py * (size * 4 + 1) + 1 + px * 4;
    if (n) sum.forEach((v, k) => (raw[at + k] = Math.round(v / n)));
    raw[at + 3] = Math.round(255 * n / (S * S));
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  fs.writeFileSync(`icons/${size}.png`, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))
  ]));
}
