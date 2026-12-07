// Surfaces painted once per render on a canvas: the brick wall (colour + normal map) and the asphalt.
// Pure functions of their size: the same pixels in every tab.
import {canvasTexture, fbm2, noise2} from '../shared.js';

const hash = (x, y, s) => {                            // integer hash -> [0, 1)
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Coarse noise sampled bilinearly: smooth noise for millions of pixels at the cost of a few thousand calls.
const coarseField = (W, H, cell, fn) => {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) g[y * gw + x] = fn(x * cell, y * cell);
  return (px, py) => {
    const fx = px / cell, fy = py / cell, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
    const i = y0 * gw + x0;
    return (g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + gw] * (1 - tx) + g[i + gw + 1] * tx) * ty;
  };
};

const BRICKS = [[104, 46, 34], [92, 42, 31], [118, 56, 40], [84, 38, 30], [99, 52, 41], [70, 34, 28], [110, 62, 48]];
const bricks = new Map();
// Brick wall of w x h metres at `ppm` pixels a metre: running bond, recessed mortar, chipped edges, soot and damp.
const paintBrick = (w, h, ppm) => {
  const key = `${w}x${h}@${ppm}`;
  if (bricks.has(key)) return bricks.get(key);
  const W = Math.round(w * ppm), H = Math.round(h * ppm);
  const bw = 0.215, bh = 0.065, mortar = 0.011, cw = bw + mortar, ch = bh + mortar;
  const chip = coarseField(W, H, 3, (x, y) => noise2(x / ppm * 90, y / ppm * 90, 11));
  const stain = coarseField(W, H, 24, (x, y) => fbm2(x / ppm * 0.7, y / ppm * 0.18, {seed: 23, octaves: 4}));
  const blot = coarseField(W, H, 8, (x, y) => fbm2(x / ppm * 3.2, y / ppm * 3.2, {seed: 5, octaves: 3}));
  const color = new Uint8ClampedArray(W * H * 4);
  const height = new Float32Array(W * H);
  for (let py = 0; py < H; py++) {
    const yM = py / ppm;
    const row = Math.floor(yM / ch);
    const ly = yM - row * ch - mortar / 2;
    const off = (row & 1) * cw * 0.5 + hash(row, 7, 3) * 0.03;
    const damp = 0.55 + 0.45 * smooth(0, 1.1, h - yM);  // darker and wetter near the ground
    for (let px = 0; px < W; px++) {
      const xM = px / ppm + off;
      const col = Math.floor(xM / cw);
      const lx = xM - col * cw - mortar / 2;
      const edge = Math.min(lx, bw - lx, ly, bh - ly);
      const d = edge + chip(px, py) * 0.004 - 0.0006;
      const inside = Math.min(1, Math.max(0, d / 0.0022 + 0.5));
      const g = hash(px, py, 1) + hash(px >> 1, py >> 1, 2) - 1;    // fine grain, -1..1
      const pillow = 0.6 + 0.4 * smooth(0, 0.007, d);
      const i = py * W + px;
      height[i] = inside * (pillow + g * 0.06 + blot(px, py) * 0.08) + (1 - inside) * (0.1 + g * 0.12);
      const pick = BRICKS[Math.floor(hash(row, col, 9) * BRICKS.length)];
      const burnt = hash(row, col, 4) < 0.12 ? 0.62 : 1;
      const s = (1 - 0.38 * smooth(-0.1, 0.5, stain(px, py))) * damp;
      const b = (1 + g * 0.18 + blot(px, py) * 0.25) * burnt * s;
      const m = (1 + g * 0.3) * s * 0.9;
      color[i * 4] = inside * pick[0] * b + (1 - inside) * 86 * m;
      color[i * 4 + 1] = inside * pick[1] * b + (1 - inside) * 82 * m;
      color[i * 4 + 2] = inside * pick[2] * b + (1 - inside) * 77 * m;
      color[i * 4 + 3] = 255;
    }
  }
  const normal = new Uint8ClampedArray(W * H * 4);
  const k = 3.2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const nx = (height[y * W + Math.max(0, x - 1)] - height[y * W + Math.min(W - 1, x + 1)]) * k;
      const ny = (height[Math.min(H - 1, y + 1) * W + x] - height[Math.max(0, y - 1) * W + x]) * k;
      const len = Math.hypot(nx, ny, 1);
      normal[i * 4] = (nx / len * 0.5 + 0.5) * 255;
      normal[i * 4 + 1] = (ny / len * 0.5 + 0.5) * 255;
      normal[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255;
      normal[i * 4 + 3] = 255;
    }
  }
  const out = {W, H, color, normal};
  bricks.set(key, out);
  return out;
};

const put = (pixels) => (ctx, W, H) => { const img = ctx.createImageData(W, H); img.data.set(pixels); ctx.putImageData(img, 0, 0); };

export const brickTextures = (w, h) => {
  const ppm = Math.min(220, Math.floor(4096 / Math.max(w, h)));
  const p = paintBrick(w, h, ppm);
  return {
    map: canvasTexture(`neon-brick-color-${w}x${h}`, p.W, p.H, put(p.color)),
    normalMap: canvasTexture(`neon-brick-normal-${w}x${h}`, p.W, p.H, put(p.normal), {color: false}),
  };
};

// Asphalt: dark aggregate, tiles seamlessly (only per-pixel hashes, no smooth noise).
export const asphaltTexture = (repeat) => canvasTexture('neon-asphalt', 512, 512, (ctx, W, H) => {
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const stone = hash(x >> 2, y >> 2, 31), fine = hash(x, y, 32);
    const v = 30 + fine * 14 + (stone > 0.86 ? 22 * (stone - 0.86) / 0.14 : 0) - (stone < 0.08 ? 10 : 0);
    const i = (y * W + x) * 4;
    img.data[i] = v * 0.95; img.data[i + 1] = v * 0.97; img.data[i + 2] = v * 1.05; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}, {repeat: [repeat, repeat]});
