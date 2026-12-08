// Draw the PNG app icons from the same shapes as public/favicon.svg.
//
//   node scripts/make-icons.mjs
//
// Phones and installed-app launchers want PNG icons, and they apply their own corner mask, so
// these fill the whole square where the favicon has rounded corners. The mark is drawn from
// distance functions and encoded with node:zlib, so the script needs no extra packages.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Geometry in the favicon's 64-unit box.
const BOX = 64;
const HALF_STROKE = 1.5;
const RING = { cx: 32, cy: 32, r: 18 };
const ARROWS = [
  [20, 26, 40, 26], [40, 26, 34, 20], [40, 26, 34, 32],
  [44, 38, 24, 38], [24, 38, 30, 32], [24, 38, 30, 44],
];
const BACKGROUND = [0x0d, 0x0d, 0x0f];
const RING_COLOR = [0xf1, 0xef, 0xe8];
const ARROW_COLOR = [0x38, 0x60, 0xf4];

function segmentDistance(x, y, [ax, ay, bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** How much of a pixel a stroke covers, from its distance to the stroke's centre line. */
const coverage = (distance, pixel) => Math.max(0, Math.min(1, 0.5 + (HALF_STROKE - distance) / pixel));
const mix = (under, over, a) => under.map((v, i) => v + (over[i] - v) * a);

function draw(size) {
  const pixel = BOX / size;
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    const row = py * (size * 3 + 1);
    rows[row] = 0; // PNG filter type: none
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) * pixel, y = (py + 0.5) * pixel;
      const ring = coverage(Math.abs(Math.hypot(x - RING.cx, y - RING.cy) - RING.r), pixel);
      const arrows = coverage(Math.min(...ARROWS.map((s) => segmentDistance(x, y, s))), pixel);
      const color = mix(mix(BACKGROUND, RING_COLOR, ring), ARROW_COLOR, arrows);
      for (let c = 0; c < 3; c++) rows[row + 1 + px * 3 + c] = Math.round(color[c]);
    }
  }
  return rows;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
  return out;
}

function png(size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits per channel, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(draw(size), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const dir = path.join(root, "public", "icons");
await mkdir(dir, { recursive: true });
for (const [file, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
  const data = png(size);
  await writeFile(path.join(dir, file), data);
  console.log(`wrote public/icons/${file} (${size} px, ${data.length} bytes)`);
}
