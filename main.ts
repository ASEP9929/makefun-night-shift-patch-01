// Night Shift Operator - retro-futuristic mission patch.
// Draws one 1024x1024 PNG emblem with no external libraries:
// shapes are rasterised into a supersampled buffer, downsampled,
// and encoded as PNG with Node's built-in zlib.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const SIZE = 1024;
const SS = 2; // supersampling factor for smooth edges
const W = SIZE * SS;
const buf = new Uint8Array(W * W * 3);

const CREAM = [250, 237, 205];
const PAPER = [242, 227, 198];
const TAN = [222, 199, 160];
const NAVY = [20, 33, 61];
const INK = [13, 22, 43];
const FIELD = [23, 42, 78];
const ORANGE = [231, 111, 81];
const MUSTARD = [244, 162, 97];
const RED = [214, 40, 40];
const TEAL = [42, 157, 143];
const SKY = [120, 200, 210];

function fillAll(c) {
  for (let i = 0; i < W * W; i++) {
    buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2];
  }
}

// Fill every design-space pixel whose centre satisfies test(x, y),
// scanning only the given bounding box.
function scan(x0, y0, x1, y1, test, c) {
  const ax = Math.max(0, Math.floor(x0 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS));
  const bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const by = Math.min(W - 1, Math.ceil(y1 * SS));
  for (let yi = ay; yi <= by; yi++) {
    const y = (yi + 0.5) / SS;
    for (let xi = ax; xi <= bx; xi++) {
      const x = (xi + 0.5) / SS;
      if (test(x, y)) {
        const i = (yi * W + xi) * 3;
        buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
      }
    }
  }
}

const dist = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);

function disc(cx, cy, r, c) {
  scan(cx - r, cy - r, cx + r, cy + r, (x, y) => dist(x, y, cx, cy) <= r, c);
}

function ring(cx, cy, rOuter, rInner, c) {
  scan(cx - rOuter, cy - rOuter, cx + rOuter, cy + rOuter,
    (x, y) => { const d = dist(x, y, cx, cy); return d <= rOuter && d >= rInner; }, c);
}

function rect(x0, y0, x1, y1, c) {
  scan(x0, y0, x1, y1, () => true, c);
}

function roundRect(x0, y0, x1, y1, r, c) {
  scan(x0, y0, x1, y1, (x, y) => {
    const qx = Math.max(x0 + r - x, 0, x - (x1 - r));
    const qy = Math.max(y0 + r - y, 0, y - (y1 - r));
    return qx * qx + qy * qy <= r * r;
  }, c);
}

function polygon(points, c) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  scan(x0, y0, x1, y1, (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if ((yi > y) !== (yj > y) &&
          x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, c);
}

// Four-point sparkle star, the classic screen-print star.
function sparkle(cx, cy, r, c) {
  const w = r * 0.22;
  polygon([
    [cx, cy - r], [cx + w, cy - w], [cx + r, cy], [cx + w, cy + w],
    [cx, cy + r], [cx - w, cy + w], [cx - r, cy], [cx - w, cy - w],
  ], c);
}

// ---- tiny 5x7 bitmap font, drawn by hand for this patch ----
const FONT = {
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

// Draw one glyph centred at (cx, cy), rotated by angle (radians),
// cell = size of one font pixel in design units.
function glyph(ch, cx, cy, cell, angle, c) {
  const rows = FONT[ch];
  if (!rows) return;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const reach = 5.2 * cell;
  scan(cx - reach, cy - reach, cx + reach, cy + reach, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    const col = Math.floor(lx / cell + 2.5);
    const row = Math.floor(ly / cell + 3.5);
    if (col < 0 || col > 4 || row < 0 || row > 6) return false;
    return rows[row][col] === "1";
  }, c);
}

function straightText(text, cx, cy, cell, c) {
  const step = 6.4 * cell;
  const startX = cx - ((text.length - 1) * step) / 2;
  for (let i = 0; i < text.length; i++) {
    glyph(text[i], startX + i * step, cy, cell, 0, c);
  }
}

// Text following the patch ring. flip=true keeps bottom text readable.
// Letters are sized to sit inside the navy band with clear margins.
function arcText(text, cx, cy, radius, cell, centreAngle, flip, c) {
  const step = (6.1 * cell) / radius;
  const dir = flip ? -1 : 1;
  for (let i = 0; i < text.length; i++) {
    const a = centreAngle + dir * (i - (text.length - 1) / 2) * step;
    const x = cx + radius * Math.cos(a);
    const y = cy + radius * Math.sin(a);
    glyph(text[i], x, y, cell, a + (flip ? -Math.PI / 2 : Math.PI / 2), c);
  }
}

// ---- composition ----
const CX = 512, CY = 512;

fillAll(PAPER);

// halftone dots in the corners, screen-print flavour
for (let gy = 0; gy < 32; gy++) {
  for (let gx = 0; gx < 32; gx++) {
    const x = 48 + gx * 30, y = 48 + gy * 30;
    if (dist(x, y, CX, CY) > 486) disc(x, y, 3.2, TAN);
  }
}

// double frame with rivet corners
rect(24, 24, 1000, 32, NAVY); rect(24, 992, 1000, 1000, NAVY);
rect(24, 24, 32, 1000, NAVY); rect(992, 24, 1000, 1000, NAVY);
rect(42, 42, 982, 46, NAVY); rect(42, 978, 982, 982, NAVY);
rect(42, 42, 46, 982, NAVY); rect(978, 42, 982, 982, NAVY);
for (const [x, y] of [[28, 28], [996, 28], [28, 996], [996, 996]]) {
  disc(x, y, 14, ORANGE);
  disc(x, y, 6.5, CREAM);
}

// patch body: mustard rim, navy lettering band, orange pinstripe, field
disc(CX, CY, 456, NAVY);
ring(CX, CY, 456, 440, MUSTARD);
ring(CX, CY, 440, 434, INK);
disc(CX, CY, 374, FIELD);
ring(CX, CY, 374, 364, ORANGE);

// scattered field stars (deterministic pseudo-random)
let seed = 20261217;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
for (let i = 0; i < 90; i++) {
  const a = rnd() * Math.PI * 2;
  const r = 60 + rnd() * 292;
  const x = CX + r * Math.cos(a), y = CY + r * Math.sin(a);
  if (dist(x, y, CX, 452) < 222) continue; // keep the moon clear
  disc(x, y, 2 + rnd() * 2.6, rnd() > 0.4 ? CREAM : SKY);
}

// orbit ring behind the moon, tilted like a vintage space emblem
function orbitPoint(a) {
  const ex = 308 * Math.cos(a), ey = 108 * Math.sin(a);
  const tilt = -0.32;
  return [
    CX + ex * Math.cos(tilt) - ey * Math.sin(tilt),
    462 + ex * Math.sin(tilt) + ey * Math.cos(tilt),
  ];
}
function orbitArc(a0, a1, c, width) {
  const steps = 420;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const [x, y] = orbitPoint(a);
    if (dist(x, y, CX, CY) < 360) disc(x, y, width / 2, c);
  }
}
orbitArc(0, Math.PI * 2, MUSTARD, 13);

// the moon: big cream disc the operator is silhouetted against
disc(CX, 452, 208, CREAM);
disc(CX - 122, 378, 20, TAN);
disc(CX + 138, 528, 14, TAN);
disc(CX + 104, 336, 10, TAN);
ring(CX, 452, 208, 198, MUSTARD);

// retro horizon stripes clipped to the inner field
const stripeCols = [MUSTARD, ORANGE, RED, TEAL];
stripeCols.forEach((c, i) => {
  const y0 = 656 + i * 46;
  scan(CX - 364, y0, CX + 364, y0 + 27,
    (x, y) => dist(x, y, CX, CY) < 364, c);
});

// ---- the operator ----
const head = { x0: 402, y0: 372, x1: 622, y1: 574 };
// antenna
rect(505, 306, 519, 380, NAVY);
disc(CX, 288, 30, CREAM);
disc(CX, 288, 21, RED);
disc(CX - 7, 281, 6, CREAM);
// ear caps
roundRect(368, 448, 408, 518, 14, ORANGE);
roundRect(616, 448, 656, 518, 14, ORANGE);
disc(388, 483, 10, NAVY);
disc(636, 483, 10, NAVY);
// broad shoulders with cream keyline, so the suit reads at patch size
polygon([[356, 716], [668, 716], [600, 590], [424, 590]], CREAM);
polygon([[370, 704], [654, 704], [590, 600], [434, 600]], NAVY);
// collar V and neck
rect(480, 562, 544, 612, NAVY);
polygon([[452, 600], [572, 600], [512, 648]], CREAM);
polygon([[466, 600], [558, 600], [512, 636]], TEAL);
// head shell with cream keyline
roundRect(head.x0 - 11, head.y0 - 11, head.x1 + 11, head.y1 + 11, 56, CREAM);
roundRect(head.x0, head.y0, head.x1, head.y1, 48, NAVY);
// forehead lamp strip
roundRect(462, 398, 562, 416, 9, TEAL);
disc(482, 407, 5, CREAM); disc(CX, 407, 5, CREAM); disc(542, 407, 5, CREAM);
// visor
roundRect(428, 432, 596, 502, 32, ORANGE);
roundRect(440, 442, 584, 492, 26, INK);
disc(474, 467, 19, MUSTARD);
disc(550, 467, 19, MUSTARD);
disc(474, 467, 9, CREAM);
disc(550, 467, 9, CREAM);
// mouth grille
for (let i = 0; i < 5; i++) {
  roundRect(468 + i * 20, 522, 480 + i * 20, 550, 6, CREAM);
}
// chest badge and suit stripes
disc(CX, 668, 26, ORANGE);
sparkle(CX, 668, 16, CREAM);
roundRect(404, 656, 452, 670, 7, TEAL);
roundRect(572, 656, 620, 670, 7, TEAL);

// front sweep of the orbit, crossing in front of the suit
orbitArc(Math.PI * 0.12, Math.PI * 0.88, MUSTARD, 13);

// little satellite riding the orbit, upper right, clear of the stars
const [satX, satY] = orbitPoint(-0.98);
polygon([[satX - 50, satY - 10], [satX - 15, satY - 17], [satX - 15, satY + 7], [satX - 50, satY + 14]], TEAL);
polygon([[satX + 15, satY - 17], [satX + 50, satY - 24], [satX + 50, satY], [satX + 15, satY + 7]], TEAL);
roundRect(satX - 16, satY - 16, satX + 16, satY + 16, 8, CREAM);
disc(satX, satY, 7.5, RED);

// sparkle stars in the field
sparkle(298, 322, 34, CREAM);
sparkle(262, 512, 24, SKY);
sparkle(762, 528, 30, CREAM);
sparkle(356, 232, 20, MUSTARD);
sparkle(668, 222, 18, CREAM);
sparkle(756, 402, 18, MUSTARD);

// lettering on the band, sized to clear both rims
arcText("NIGHT SHIFT", CX, CY, 407, 7.6, -Math.PI / 2, false, CREAM);
arcText("OPERATOR", CX, CY, 407, 8.2, Math.PI / 2, true, CREAM);
sparkle(CX - 407, CY, 25, ORANGE);
sparkle(CX + 407, CY, 25, ORANGE);

// date pill over the stripes, text fitted inside it
roundRect(384, 788, 640, 842, 27, CREAM);
roundRect(392, 796, 632, 834, 19, NAVY);
straightText("EST. 2026", CX, 816, 4.4, MUSTARD);

// ---- downsample + PNG encode ----
const out = new Uint8Array(SIZE * SIZE * 3);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          sum += buf[((y * SS + dy) * W + (x * SS + dx)) * 3 + ch];
        }
      }
      out[(y * SIZE + x) * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // colour type: truecolour RGB
const raw = Buffer.alloc(SIZE * (SIZE * 3 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 3 + 1)] = 0; // filter: none
  Buffer.from(out.buffer, y * SIZE * 3, SIZE * 3)
    .copy(raw, y * (SIZE * 3 + 1) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const target = process.env.ENTRY_OUT || process.argv[2] || "/output/entry.png";
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, png);
console.log(`wrote ${target} ${png.length} bytes`);
