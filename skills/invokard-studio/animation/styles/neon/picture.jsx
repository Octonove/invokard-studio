// Pictures bent in glass: a logo or the silhouette of a product (a PNG, JPG, WebP or SVG of public/) made into an icon
// for <NeonIcon>, the way a glass bender would make it. What is as thin as a couple of tubes (a line drawing, most
// letters, a stem, a handle) becomes one tube along its middle; a body (a cup, a bun, a shoe) is outlined just inside its
// edge, holes included (the inside of an O), and inside it a tube follows each edge where one flat colour meets another
// (the layers of a burger, a heart on a spoon). In an SVG, what is only stroked is read from the file itself: each stroke
// is the middle of a tube. A photo with a scene behind (nothing to cut out) cannot be bent: it goes in a backlit box
// (<NeonPhoto>) framed by a tube (photoFrame()).
// The picture is loaded and its background taken out by ../image.js (shared with the other styles).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {clearedCanvas, pixelsOf, posterize} from '../shared.js';
import {contours, decode, distanceField, fetchPicture, loadPicture, PICTURE, readSvg} from '../image.js';
import {components, resampleLoop, skeletonPaths, smoothLoop, thin} from './text.js';

// The thresholds, in one place. Sizes are in tube diameters.
export const NEON_PICTURE = {
  work: 400,          // px of the long side the drawing is traced at, at least (more when a tube would be under 8 px)
  thin: 2.6,          // narrower than this, one tube along the middle; wider, a body outlined round its edge
  speck: 0.35,        // parts smaller than this squared are dust
  print: 3,           // a row of 3 or more letters, none taller than this, cannot be bent legibly: left out
  hole: 1.5,          // loops (outlines, holes) narrower than this cannot be bent: dropped
  colors: 5,          // flat colours looked for inside a body (posterize() of ../shared.js)
  margin: 1.5,        // lines inside a body keep this far in from its outline
  photo: 14,          // mean RGB distance of a picture to its flat colours over which it is a photo (not a flat logo)
  photoLines: 10,     // the most lines between colours a photo gets (its longest)
  strokes: 40,        // a busier drawing keeps only its longest tubes
  point: 1.2,         // a pointed shape (a star) this many tubes wide or more at its middle is outlined (see pointed())
  taper: 2,           // … when its middle line is this many times shallower than its deepest point, or more
};

const length = (p, closed) => {
  let s = 0;
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return s;
};

// Rows of print too small to bend (a tagline under a name): three or more parts side by side, none of them taller or
// wider than NEON_PICTURE.print tubes, are left out, with the accents and dots over them, as a sign maker would.
function dropSmallPrint(parts, W, D) {
  const box = (c) => {
    let x0 = W, x1 = 0;
    for (const p of c.pixels) { const x = p % W; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    return [x0, c.y0, x1 + 1, c.y1 + 1];
  };
  const boxes = parts.map(box);
  const small = boxes.map((b) => Math.max(b[2] - b[0], b[3] - b[1]) < NEON_PICTURE.print * D);
  const order = parts.map((_, k) => k).filter((k) => small[k]).sort((a, b) => boxes[a][0] - boxes[b][0]);
  const used = new Set(), drop = new Set(), rows = [];
  for (const k of order) {
    if (used.has(k)) continue;
    const row = [k];
    let last = boxes[k];
    used.add(k);
    for (const j of order) {
      const b = boxes[j];
      if (used.has(j) || b[0] < last[0]) continue;
      const tall = Math.max(last[3] - last[1], b[3] - b[1]);
      const overlap = Math.min(last[3], b[3]) - Math.max(last[1], b[1]);
      if (b[0] - last[2] < 1.5 * tall + D && overlap > 0.3 * Math.min(last[3] - last[1], b[3] - b[1])) { row.push(j); used.add(j); last = b; }
    }
    if (row.length < 3) continue;
    row.forEach((j) => drop.add(j));
    const R = row.reduce((a, j) => [Math.min(a[0], boxes[j][0]), Math.min(a[1], boxes[j][1]), Math.max(a[2], boxes[j][2]),
      Math.max(a[3], boxes[j][3])], [Infinity, Infinity, -Infinity, -Infinity]);
    rows.push(R);
  }
  // what goes with a row that went: its small accents and dots (their centre near the row), and any part that fits
  // whole in the row's band (a letter whose accent joined it, too tall to count as small print)
  parts.forEach((c, k) => {
    if (drop.has(k)) return;
    const b = boxes[k], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const near = (R) => {
      const h = R[3] - R[1];
      return small[k] ? cx > R[0] - 0.5 * h && cx < R[2] + 0.5 * h && cy > R[1] - h && cy < R[3] + h
        : b[0] > R[0] - 0.5 * h && b[2] < R[2] + 0.5 * h && b[1] > R[1] - h && b[3] < R[3] + h;
    };
    if (rows.some(near)) drop.add(k);
  });
  return parts.filter((_, k) => !drop.has(k));
}

// Box of the pixels with alpha over half, or null.
const opaqueBox = (alpha, W, H) => {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (alpha[y * W + x] < 128) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
};

// The middle lines of the pixels set in `img` (changed: thinned in place), as {points, closed} in pixels.
const middles = (img, W, H, spur) => { thin(img, W, H); return skeletonPaths(img, W, H, spur); };

// Lines inside the bodies where one flat colour meets another: the layers of a burger, the heart on a spoon. A colour
// patch as thin as a couple of tubes (a stripe, a lace, a letter) gets one tube along its middle instead; the ground
// colour of each body (the one that covers most of it) gets none. They keep NEON_PICTURE.margin tubes in from the
// outline. `labels`: the flat colours (posterize()). A photo gets only its longest, plainest lines. Returns
// {points, closed} in pixels.
function colourLines(labels, body, part, insideBody, W, H, D, photo) {
  const n = W * H, minArea = Math.round((photo ? 4 : 2) * D * D);
  const L = new Int16Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (body[i]) L[i] = labels[i];
  const near4 = (i) => {
    const x = i % W;
    return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < n - W ? i + W : -1];
  };
  const region = new Int32Array(n).fill(-1), regions = [];
  for (let s = 0; s < n; s++) {
    if (L[s] < 0 || region[s] >= 0) continue;
    const pixels = [s];
    region[s] = regions.length;
    for (let k = 0; k < pixels.length; k++) {
      for (const j of near4(pixels[k])) if (j >= 0 && region[j] < 0 && L[j] === L[s]) { region[j] = regions.length; pixels.push(j); }
    }
    regions.push({pixels, colour: L[s], part: part[s]});
  }
  const cover = new Map();
  for (const g of regions) cover.set(`${g.part}:${g.colour}`, (cover.get(`${g.part}:${g.colour}`) || 0) + g.pixels.length);
  const ground = new Map();
  for (const [key, area] of cover) {
    const [p, c] = key.split(':').map(Number);
    if (!ground.has(p) || area > cover.get(`${p}:${ground.get(p)}`)) ground.set(p, c);
  }
  const edge = new Uint8Array(n);                      // pixels on the edge of their colour patch
  for (let i = 0; i < n; i++) edge[i] = L[i] < 0 || near4(i).some((j) => j >= 0 && L[j] !== L[i]) ? 1 : 0;
  const depth = distanceField(edge, W, H);
  const margin = NEON_PICTURE.margin * D;
  const stripe = new Uint8Array(n), rim = new Uint8Array(n);
  for (const g of regions) {
    if (g.colour === ground.get(g.part) || g.pixels.length < minArea) continue;
    let sum = 0;
    for (const p of g.pixels) sum += depth[p] + 1;
    const narrow = 4 * sum / g.pixels.length - 2 < NEON_PICTURE.thin * D;
    for (const p of g.pixels) {
      if (insideBody[p] < margin) continue;
      if (narrow) stripe[p] = 1; else if (depth[p] === 0 && near4(p).some((j) => j >= 0 && L[j] >= 0 && L[j] !== L[p])) rim[p] = 1;
    }
  }
  const lines = middles(stripe, W, H, 1.5 * D);
  // an edge next to a stripe would run beside its tube: the stripe's tube is enough there
  const stripeAt = distanceField(stripe, W, H);
  const wide = new Uint8Array(n);                      // the edges, a pixel fatter so that the two sides of one meet
  for (let i = 0; i < n; i++) {
    if (!rim[i] || stripeAt[i] < 1.2 * D) continue;
    const x = i % W, y = (i - x) / W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) wide[yy * W + xx] = 1;
    }
  }
  lines.push(...middles(wide, W, H, 1.5 * D));
  // a photo keeps only long lines: no rings round a highlight
  const kept = lines.filter(({points, closed}) => length(points, closed) >= (photo ? (closed ? 10 : 6) : 2.5) * D);
  return photo ? kept.sort((a, b) => length(b.points, b.closed) - length(a.points, a.closed)).slice(0, NEON_PICTURE.photoLines) : kept;
}

// A mask with its gaps and notches narrower than 2 x `rho` pixels filled (a morphological closing).
function closing(mask, W, H, rho) {
  const n = W * H, near = distanceField(mask, W, H), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = near[i] <= rho ? 0 : 1;
  const back = distanceField(out, W, H);
  for (let i = 0; i < n; i++) out[i] = back[i] > rho ? 1 : 0;
  return out;
}

// A mask with the pieces closer than 2 x `rho` pixels joined, its holes and notches left as they are.
function bridge(mask, W, H, rho) {
  const n = W * H, piece = new Int32Array(n).fill(-1), out = mask.slice(), R = Math.ceil(rho);
  components(mask, W, H).forEach((c, k) => { for (const p of c.pixels) piece[p] = k; });
  const near = distanceField(mask, W, H);
  for (let i = 0; i < n; i++) {
    if (mask[i] || near[i] > rho) continue;
    const x = i % W, y = (i - x) / W;
    let first = -1;
    for (let dy = -R; dy <= R && out[i] === 0; dy++) for (let dx = -R; dx <= R; dx++) {
      const xx = x + dx, yy = y + dy;
      if (dx * dx + dy * dy > rho * rho || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const k = piece[yy * W + xx];
      if (k < 0) continue;
      if (first < 0) first = k; else if (k !== first) { out[i] = 1; break; }
    }
  }
  return out;
}

// A small filled shape that tapers to points (a star, a sparkle) is thin almost everywhere, yet one tube along its
// middle would draw a cross: it is outlined like a body instead, so its silhouette stays. It qualifies when it has no
// hole, its deepest point lies near its middle and is NEON_PICTURE.point tubes wide or more, and the median depth along
// its middle line is NEON_PICTURE.taper times shallower than that point or more (a stroke of even width is about as
// deep all along). `inside`: how deep each pixel lies in the drawing; D: the tube diameter in pixels.
function pointed(part, inside, W, H, D) {
  let deepest = part.pixels[0], x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const p of part.pixels) {
    const x = p % W, y = (p - x) / W;
    if (inside[p] > inside[deepest]) deepest = p;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const top = inside[deepest], dx = deepest % W - part.cx, dy = Math.floor(deepest / W) - part.cy;
  if (top < NEON_PICTURE.point * D / 2 || Math.hypot(dx, dy) > 0.15 * Math.max(x1 - x0, y1 - y0)) return false;
  // no hole: every empty pixel of its box, grown by one, is reached from the box's edge
  const bw = x1 - x0 + 3, bh = y1 - y0 + 3, box = new Uint8Array(bw * bh), seen = new Uint8Array(bw * bh);
  for (const p of part.pixels) box[(Math.floor(p / W) - y0 + 1) * bw + (p % W) - x0 + 1] = 1;
  const queue = [0];
  seen[0] = 1;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k], x = i % bw;
    for (const j of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw]) {
      if (j >= 0 && j < bw * bh && !box[j] && !seen[j]) { seen[j] = 1; queue.push(j); }
    }
  }
  if (queue.length + part.area < bw * bh) return false;
  // the taper: the deepest point against the median depth of its middle line
  const img = new Uint8Array(W * H);
  for (const p of part.pixels) img[p] = 1;
  thin(img, W, H);
  const line = part.pixels.filter((p) => img[p]).map((p) => inside[p]).sort((a, b) => a - b);
  return line.length > 0 && top >= NEON_PICTURE.taper * line[Math.floor(line.length / 2)];
}

// Tubes for the drawn pixels (alpha > 127) of a W x H picture; r is the tube radius in pixels, data the RGBA (for the
// lines between colours; without it, none). Returns [{points, closed, group}] in pixels (y down); the strokes of one
// part share a group.
function maskStrokes(alpha, W, H, r, data = null) {
  const D = 2 * r, n = W * H;
  let mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = alpha[i] > 127 ? 1 : 0;
  // A photo of a product (its colours far from flat): the bender follows its silhouette, so gaps and frills under a
  // tube and a half wide are closed (the slits of a leaf, the frill of a lettuce) and the colours lent to them.
  const flat = data ? posterize(data, W, H, {colors: NEON_PICTURE.colors, minArea: Math.round(2 * D * D)}) : null;
  let photo = false;
  if (flat) {
    let sum = 0, count = 0;
    for (let i = 0; i < n; i++) {
      const c = flat.labels[i];
      if (c < 0) continue;
      sum += Math.hypot(data[i * 4] - flat.colors[c][0], data[i * 4 + 1] - flat.colors[c][1], data[i * 4 + 2] - flat.colors[c][2]);
      count++;
    }
    photo = count > 0 && sum / count > NEON_PICTURE.photo;
  }
  // In a flat picture only the cracks between pieces (under half a tube) are bridged: a stroke drawn in pieces is one
  // stroke, and the notches and holes of the letters stay as they are.
  mask = photo ? closing(mask, W, H, 0.75 * D) : bridge(mask, W, H, 0.25 * D);
  if (flat) {
    const queue = [];
    for (let i = 0; i < n; i++) if (mask[i] && flat.labels[i] >= 0) queue.push(i);
    for (let k = 0; k < queue.length; k++) {           // each filled pixel takes the colour of the nearest drawn one
      const i = queue[k], x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < n - W ? i + W : -1]) {
        if (j >= 0 && mask[j] && flat.labels[j] < 0) { flat.labels[j] = flat.labels[i]; queue.push(j); }
      }
    }
  }
  const outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) outside[i] = 1 - mask[i];
  const inside = distanceField(outside, W, H);         // how deep in the drawing each pixel is
  const parts = dropSmallPrint(components(mask, W, H).filter((c) => c.area >= NEON_PICTURE.speck * D * D), W, D);
  const label = new Int32Array(n).fill(-1);
  parts.forEach((c, k) => { for (const p of c.pixels) label[p] = k; });

  // The body of a part is what a disc NEON_PICTURE.thin tubes wide fits in (an opening); the rest of it is thin. A part
  // whose body is under a fifth of it is thin all through: a letter is never half outlined, half traced.
  const half = NEON_PICTURE.thin * D / 2, deep = new Uint8Array(n);
  for (let i = 0; i < n; i++) deep[i] = label[i] >= 0 && inside[i] >= half ? 1 : 0;
  const toDeep = distanceField(deep, W, H);
  const body = new Uint8Array(n), bodyArea = new Float64Array(parts.length);
  for (let i = 0; i < n; i++) if (label[i] >= 0 && toDeep[i] <= half + 0.5) { body[i] = 1; bodyArea[label[i]]++; }
  parts.forEach((c, k) => { c.solid = bodyArea[k] >= 0.2 * c.area; });
  for (const c of parts) {                             // a star: a body all through
    if (c.solid || !pointed(c, inside, W, H, D)) continue;
    c.solid = c.pointed = true;
    for (const p of c.pixels) body[p] = 1;
  }
  for (let i = 0; i < n; i++) if (body[i] && !parts[label[i]].solid) body[i] = 0;

  const bend = 1.2 * D;                                // the tightest bend the glass takes
  const passes = Math.max(2, Math.round((bend / 1.5) ** 2 / 2));
  const strokes = [];
  const owner = (x, y) => {                            // the part a point lies in (or next to)
    const cx = Math.round(x), cy = Math.round(y);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const X = cx + dx, Y = cy + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H && label[Y * W + X] >= 0) return label[Y * W + X];
    }
    return -1;
  };
  const line = (p, closed) => smoothLoop(resampleLoop(p, 1.5, closed), Math.round(passes / 2), closed);

  // what is thin: one tube along its middle. A dot or a short mark of a thin part is a short bar of glass; a scrap
  // left over round a body (a corner the opening cut off) is nothing.
  const img = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (label[i] >= 0 && !body[i]) img[i] = 1;
  for (const path of middles(img, W, H, D)) {
    let p = path.points;
    // a path that comes back to where it started (an o joined to the next letter) is a ring: an open one would put its
    // two electrodes in the gap
    const closed = path.closed || (length(p, false) > 4 * D &&
      Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1.2 * D);
    const group = owner(p[0][0], p[0][1]);
    if (!closed && length(p, false) < 1.5 * D) {
      if (group >= 0 && parts[group].solid) continue;
      const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
      const a = p[0], b = p[p.length - 1];
      let d = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(d[0], d[1]);
      d = l > 0.5 ? [d[0] / l, d[1] / l] : [0.6, -0.8];
      p = [[c[0] - d[0] * 0.75 * D, c[1] - d[1] * 0.75 * D], [c[0] + d[0] * 0.75 * D, c[1] + d[1] * 0.75 * D]];
    } else if (group >= 0 && parts[group].solid && length(p, closed) < 2 * D) continue;
    strokes.push({points: line(p, closed), closed, group});
  }

  // the bodies: a loop just inside every edge, the holes' too, and the lines between their colours
  const notBody = new Uint8Array(n);
  for (let i = 0; i < n; i++) notBody[i] = 1 - body[i];
  const insideBody = distanceField(notBody, W, H);
  // (a pointed shape is outlined on its very edge: an inset loop would cut its points short)
  const inset = 0.8 * r, field = new Float32Array(n);
  for (let i = 0; i < n; i++) field[i] = body[i] ? insideBody[i] - (parts[label[i]].pointed ? 0 : inset) : -1;
  for (const loop of contours(field, W, H)) {
    if (length(loop, true) < Math.PI * NEON_PICTURE.hole * D) continue;
    strokes.push({points: smoothLoop(resampleLoop(loop, 1.5), photo ? 2 * passes : passes), closed: true,
      group: owner(loop[0][0], loop[0][1])});
  }
  if (data && parts.some((c) => c.solid)) {
    for (const {points, closed} of colourLines(flat.labels, body, label, insideBody, W, H, D, photo)) {
      const p = photo ? smoothLoop(resampleLoop(points, 1.5, closed), 2 * passes, closed) : line(points, closed);
      strokes.push({points: p, closed, group: owner(points[0][0], points[0][1])});
    }
  }
  return strokes;
}

// The order the spark draws them in: row by row from the top, left to right, each part whole (its outline first).
// A drawing with more than NEON_PICTURE.strokes tubes keeps its longest ones.
function arrange(strokes) {
  let list = strokes.map((s) => {
    const xs = s.points.map((q) => q[0]), ys = s.points.map((q) => q[1]);
    return {...s, length: length(s.points, s.closed), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]};
  });
  if (list.length > NEON_PICTURE.strokes) list = list.sort((a, b) => b.length - a.length).slice(0, NEON_PICTURE.strokes);
  const groups = new Map();
  for (const s of list) {
    const g = groups.get(s.group) || {box: [...s.box], strokes: []};
    g.box = [Math.min(g.box[0], s.box[0]), Math.min(g.box[1], s.box[1]), Math.max(g.box[2], s.box[2]), Math.max(g.box[3], s.box[3])];
    g.strokes.push(s);
    groups.set(s.group, g);
  }
  const rows = [];
  for (const g of [...groups.values()].sort((a, b) => (a.box[1] + a.box[3]) - (b.box[1] + b.box[3]))) {
    const row = rows.find((R) => Math.min(R.y1, g.box[3]) - Math.max(R.y0, g.box[1]) > 0.5 * Math.min(R.y1 - R.y0, g.box[3] - g.box[1]));
    if (row) { row.groups.push(g); row.y0 = Math.min(row.y0, g.box[1]); row.y1 = Math.max(row.y1, g.box[3]); }
    else rows.push({y0: g.box[1], y1: g.box[3], groups: [g]});
  }
  rows.sort((a, b) => a.y0 - b.y0);
  return rows.flatMap((R) => R.groups.sort((a, b) => a.box[0] - b.box[0]).flatMap((g) => g.strokes
    .sort((a, b) => (b.closed - a.closed) || (a.closed ? b.length - a.length : a.box[0] - b.box[0]))));
}

// The strokes as an icon for <NeonIcon> (y up, a point about every 0.8 r pixels; r: the tube radius). An open stroke
// that ends within two tubes of another one (or of its own other end) is bent bare: the black return bend of its
// electrode would cut into the other.
const toIcon = (strokes, r) => {
  const list = arrange(strokes), reach = 4 * r;
  const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < reach;
  const crowded = (q, own) => list.some((o, k) => k !== own && o.points.some((p) => close(p, q)));
  return {strokes: list.map((s, k) => {
    const a = s.points[0], b = s.points[s.points.length - 1];
    const bare = !s.closed && (close(a, b) || crowded(a, k) || crowded(b, k));
    return {closed: s.closed, corners: 0, ...(bare ? {bare: true} : {}),
      points: resampleLoop(s.points, Math.max(2, 0.8 * r), s.closed).map(([x, y]) => [x, -y])};
  })};
};

// ---------------------------------------------------------------- SVG: what is only stroked, read from the file

// The SVG's stroked lines ({points, closed} in px of a drawing `size` px on its long side) and the image of the rest
// (fills, text, pictures in it) with those lines taken out.
async function svgParts(name, size = 1024) {
  const {svg, width: W, height: H} = readSvg(await (await fetchPicture(name)).text(), name, size);
  const host = document.createElement('div');           // the SVG has to be in the page to measure its paths
  host.style.cssText = 'position:absolute;left:-40000px;top:0;visibility:hidden;pointer-events:none;';
  document.body.appendChild(host);
  const live = document.importNode(svg, true);
  host.appendChild(live);
  try {
    const lines = [];
    for (const el of live.querySelectorAll('path, line, polyline, polygon, rect, circle, ellipse')) {
      if (el.closest('defs, clipPath, mask, symbol, marker, pattern')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility !== 'visible' || !(parseFloat(cs.opacity) > 0)) continue;
      const m = el.getCTM();
      if (!m) continue;
      const fill = el.localName !== 'line' && cs.fill !== 'none' && parseFloat(cs.fillOpacity) > 0;
      if (fill) {
        // a filled rectangle as big as the whole drawing is its background, not part of it
        if (el.localName === 'rect') {
          const b = el.getBBox();
          const xs = [b.x, b.x + b.width].flatMap((x) => [m.a * x + m.c * b.y + m.e, m.a * x + m.c * (b.y + b.height) + m.e]);
          const ys = [b.y, b.y + b.height].flatMap((y) => [m.b * b.x + m.d * y + m.f, m.b * (b.x + b.width) + m.d * y + m.f]);
          if (Math.max(...xs) - Math.min(...xs) >= 0.95 * W && Math.max(...ys) - Math.min(...ys) >= 0.95 * H) el.style.display = 'none';
        }
        continue;
      }
      const stroke = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0 && parseFloat(cs.strokeOpacity) > 0;
      if (!stroke) continue;
      const total = el.getTotalLength();
      if (!(total > 0)) continue;
      const k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;   // px a user unit
      const count = Math.min(8000, Math.max(8, Math.ceil(total * k / 1.5)));
      const step = total * k / count;
      let run = [];
      const flush = () => {
        if (run.length < 2) return;
        const closed = run.length > 3 && Math.hypot(run[0][0] - run[run.length - 1][0], run[0][1] - run[run.length - 1][1]) < 2 * step;
        lines.push({points: closed ? run.slice(0, -1) : run, closed, width: parseFloat(cs.strokeWidth) * k});
      };
      for (let i = 0; i <= count; i++) {
        const p = el.getPointAtLength((total * i) / count);
        const q = [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f];
        const last = run[run.length - 1];
        if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) > 3 * step + 1) { flush(); run = []; }   // a new sub-path
        run.push(q);
      }
      flush();
      el.style.display = 'none';
    }
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(live)], {type: 'image/svg+xml'}));
    let rest;
    try { rest = await decode(url); } catch (e) {
      throw new Error(`The SVG "${name}" could not be drawn: open it in a browser to check it, or export it as PNG.`);
    } finally { URL.revokeObjectURL(url); }
    return {lines, rest, width: W, height: H};
  } finally {
    host.remove();
  }
}

// How a drawing of `aspect` (width / height) fits in a room of width x height metres bent in tubes of `radius`: its
// size (long side, metres), width and height, and the px its long side is traced at with the tube radius there.
const fitting = (aspect, {width, height, radius}) => {
  const w = Math.min(width, height * aspect), h = w / aspect, size = Math.max(w, h);
  const work = Math.min(800, Math.max(NEON_PICTURE.work, Math.ceil(8 * size / (2 * radius))));
  return {size, width: w, height: h, work, r: radius / size * work};
};

async function svgIcon(name, room) {
  const {lines, rest, width, height} = await svgParts(name);
  const full = pixelsOf(rest, [0, 0, width, height], 1, 0);
  const filled = opaqueBox(full.alpha, full.W, full.H);
  const boxes = lines.map(({points, width: lw}) => {
    const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]);
    return [Math.min(...xs) - lw / 2, Math.min(...ys) - lw / 2, Math.max(...xs) + lw / 2, Math.max(...ys) + lw / 2];
  });
  if (filled) boxes.push(filled);
  if (!boxes.length) throw new Error(`The SVG "${name}" has nothing drawn on it.`);
  const U = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3]))];
  const fit = fitting((U[2] - U[0]) / (U[3] - U[1]), room), {r} = fit;
  const s = fit.work / Math.max(U[2] - U[0], U[3] - U[1]), pad = Math.ceil(3 * r + 4);
  const strokes = [];
  if (filled) {
    const {data, alpha, W, H} = pixelsOf(rest, U, s, pad);
    strokes.push(...maskStrokes(alpha, W, H, r, data));
  }
  const passes = Math.max(2, Math.round((2.4 * r / 1.5) ** 2 / 2));
  lines.forEach(({points, closed}, k) => {
    const p = points.map(([x, y]) => [(x - U[0]) * s + pad, (y - U[1]) * s + pad]);
    if (length(p, closed) < r) return;
    strokes.push({points: smoothLoop(resampleLoop(p, 1.5, closed), Math.round(passes / 2), closed), closed, group: `line${k}`});
  });
  if (!strokes.length) throw new Error(`The SVG "${name}" has nothing big enough to bend in glass.`);
  return {kind: 'icon', icon: toIcon(strokes, r), size: fit.size, width: fit.width, height: fit.height};
}

// ---------------------------------------------------------------- the entry point

// The average colour of a canvas (for the light a backlit photo casts).
const average = (canvas) => {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 8;
  const ctx = c.getContext('2d', {willReadFrequently: true});
  ctx.drawImage(canvas, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < 64; i++) for (let k = 0; k < 3; k++) sum[k] += d[i * 4 + k] / 64;
  return `#${sum.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
};

// A picture of public/ (its file name) for a neon sign, as big as it fits in a room of `width` x `height` metres, bent
// in tubes of `radius` metres. Resolves to {kind: 'icon', icon, size, width, height}: the icon for <NeonIcon> /
// iconHead with its size (pass it as their `size`) and the metres it takes; or, for a photo with a scene behind,
// {kind: 'photo', image, aspect, color}: the picture (a canvas) for <NeonPhoto>, its width / height and its average
// colour. Made once per name and room: call it through useAsset (../shared.js) to hold the frame meanwhile.
const made = new Map();
export function neonPicture(name, {width = 1, height = 1, radius = 0.016} = {}) {
  const key = `${name}|${width}|${height}|${radius}`;
  if (!made.has(key)) made.set(key, (async () => {
    const room = {width, height, radius};
    if (/\.svg\s*$/i.test(name)) return svgIcon(name, room);
    const picture = await loadPicture(name).promise;
    if (picture.kind === 'photo') return {kind: 'photo', image: picture.canvas, aspect: picture.aspect, color: average(picture.canvas)};
    const source = clearedCanvas(picture, PICTURE.flood);   // the background also shows inside an O
    const fit = fitting(picture.aspect, room), {r} = fit;
    const s = fit.work / Math.max(picture.width, picture.height), pad = Math.ceil(3 * r + 4);
    const {data, alpha, W, H} = pixelsOf(source, [0, 0, picture.width, picture.height], s, pad);
    const strokes = maskStrokes(alpha, W, H, r, data);
    if (!strokes.length) throw new Error(`The picture "${name}" has nothing big enough to bend in glass.`);
    return {kind: 'icon', icon: toIcon(strokes, r), size: fit.size, width: fit.width, height: fit.height};
  })());
  return made.get(key);
}

// ---------------------------------------------------------------- a photo that cannot be cut out

// The tube round a photo of width x height metres: a rectangle with round corners `gap` metres out from it. An icon
// for <NeonIcon> (pass size = its larger side, frameSize()) so the spark draws it like any other.
export const photoFrame = (width, height, {gap = 0.09, corner = 0.08} = {}) => {
  const w = width / 2 + gap, h = height / 2 + gap;
  return {strokes: [{points: [[-w, -h], [w, -h], [w, h], [-w, h]], closed: true, corners: corner}]};
};
export const frameSize = (width, height, {gap = 0.09} = {}) => Math.max(width, height) + 2 * gap;

// A photo backlit in a steel box, like a menu board: width x height metres (keep the photo's aspect), centred on
// `position`, its face 6 cm off the wall. on 0..1 lights it (use flicker); `color` tints the light it casts.
export function NeonPhoto({image, width, height, position, on = 1, intensity = 0.78, light = 0.5, color = '#ffffff'}) {
  const map = useMemo(() => {
    const t = new THREE.CanvasTexture(image);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [image]);
  const glow = new THREE.Color(1, 1, 1).multiplyScalar(0.08 + intensity * on);   // under the bloom threshold (1)
  return (
    <group position={position}>
      <mesh position={[0, 0, 0.03]}><boxGeometry args={[width + 0.06, height + 0.06, 0.06]} />
        <meshStandardMaterial color="#1b1c20" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 0, 0.0605]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={map} color={glow} />
      </mesh>
      {light > 0 && <pointLight position={[0, 0, 0.45]} color={color} intensity={light * on} distance={2.6} decay={1.6} />}
    </group>
  );
}
