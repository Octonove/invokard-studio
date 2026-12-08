// Pictures modelled in plasticine: a photo of a product (a PNG, JPG, WebP or SVG of public/) made into a clay piece the
// way a model maker would make it, and a logo pressed in relief on a clay plaque.
// A product: its silhouette cut out of a slab of clay and rounded at the edge (a thin part becomes a sausage as round as
// it is wide), the middle a little swollen, and on its front flat patches of clay in the photo's main colours (the
// photo reduced to a few colours by posterize() of ../shared.js), each pressed on with a round edge. It grows from a
// ball like the pieces of the catalogue: <ClayPicture form parts>.
// A photo with a scene behind (nothing to cut out): a clay painting, its colours as patches on a board whose border
// frames them. A logo: its colours in relief on a plaque of clay, round or with round corners.
// Every piece is a surface over a grid (marching squares on a smoothed signed distance), closed behind by its mirror;
// its boil moves each patch with the clay under it, so they never part.
// The picture is loaded and its background taken out by ../image.js (shared with the paper, neon and watercolor
// styles).
import React, {useLayoutEffect, useMemo} from 'react';
import {useCurrentFrame} from 'invokard-studio';
import * as THREE from 'three';
import {clearedCanvas, noise3, pixelsOf, posterize, seeded} from '../shared.js';
import {distanceField, loadPicture, PICTURE} from '../image.js';
import {clayMaterial, look} from './material.js';
import {easeBack} from './motion.js';
import {ClayBlob, Grounded} from './pieces.jsx';
import {clayBall} from './products.jsx';
import {morph} from './shapes.js';

// The thresholds, in one place. Shares are of the long side of the piece (a plaque: of its short side).
export const CLAY_PICTURE = {
  grid: 200,          // cells on the long side a product or a scene photo is modelled on
  logoGrid: 280,      // … a logo (its strokes need more)
  colors: 8,          // flat colours looked for in a product photo
  sceneColors: 8,     // … in a photo with a scene
  logoColors: 5,      // … in a logo
  patch: 0.03,        // patches of colour narrower than this take the colour round them
  pieces: 24,         // the most patches a product gets (its biggest; the rest stay in its main colour)
  gap: 0.012,         // gaps in a silhouette narrower than this are filled (the parts of a product make one piece)
  speck: 0.01,        // separate bits smaller than this share of the biggest are left out
  edge: 0.07,         // radius of the round edge of a product (thinner parts are round sausages)
  dome: 0.05,         // how much the middle of a wide product swells above its edge
  layer: 0.014,       // thickness of a patch of colour on a product or a board
  border: 0.1,        // border of a board round its photo, and margin of a plaque round its logo (of the short side)
  logoLayer: 0.035,   // height of the relief of a logo (of the plaque's short side)
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const hex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

// ---------------------------------------------------------------- fields on a grid

const blur3 = (f, w, h) => {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      s += f[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))];
    }
    out[y * w + x] = s / 9;
  }
  return out;
};

// Signed distance (cells) to the edge of a mask of w x h, > 0 inside, smoothed so that its zero line runs smooth.
const signedField = (mask, w, h) => {
  const n = w * h, outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) outside[i] = mask[i] ? 0 : 1;
  const din = distanceField(outside, w, h), dout = distanceField(mask, w, h), f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = mask[i] ? din[i] - 0.5 : 0.5 - dout[i];
  return blur3(f, w, h);
};

// The largest value of f within r cells of each cell (a square window).
const largestNear = (f, w, h, r) => {
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = -Infinity;
    for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, f[y * w + k]);
    a[y * w + x] = m;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = -Infinity;
    for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, a[k * w + x]);
    b[y * w + x] = m;
  }
  return b;
};

// The mask grown over gaps narrower than 2r and shrunk back (a closing).
const closeGaps = (mask, w, h, r) => {
  if (r < 1) return mask;
  const near = distanceField(mask, w, h), grown = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) grown[i] = near[i] <= r ? 0 : 1;          // 1 = still outside
  const far = distanceField(grown, w, h), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = mask[i] || far[i] > r ? 1 : 0;
  return out;
};

// The 8-connected parts of a mask, biggest first: [{cells, area}].
const partsOf = (mask, w, h) => {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), list = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || seen[s]) continue;
    const cells = [];
    let top = 0;
    seen[s] = 1; stack[top++] = s;
    while (top) {
      const i = stack[--top], x = i % w, y = (i - x) / w;
      cells.push(i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, j = yy * w + xx;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && mask[j] && !seen[j]) { seen[j] = 1; stack[top++] = j; }
      }
    }
    list.push({cells, area: cells.length});
  }
  return list.sort((a, b) => b.area - a.area);
};

const sample = (f, w, h, x, y) => {
  const x0 = Math.max(0, Math.min(w - 2, Math.floor(x))), y0 = Math.max(0, Math.min(h - 2, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0));
  const a = f[y0 * w + x0], b = f[y0 * w + x0 + 1], c = f[(y0 + 1) * w + x0], d = f[(y0 + 1) * w + x0 + 1];
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
};

// ---------------------------------------------------------------- the clay over a field

// Height of the clay at distance d inside its edge, where the piece round it is t thick (half): a round edge of radius
// min(edge, t) — a sausage where it is thin — and beyond it a dome rising `dome` more over `reach`.
const profile = (d, t, edge, dome, reach) => {
  if (d <= 0) return 0;
  const r = Math.max(0.75, Math.min(edge, t)), u = Math.min(1, d / r);
  return r * Math.sqrt(1 - (1 - u) * (1 - u)) + (d > r && dome > 0 ? dome * (1 - Math.exp(-(d - r) / reach)) : 0);
};

// The front of a piece over `field` (> 0 inside): z(x, y) anywhere on the grid, and its normal.
const surfaceOf = (field, w, h, {edge, dome = 0, reach = 1}) => {
  const thick = largestNear(field, w, h, Math.ceil(edge));
  const z = (x, y) => profile(sample(field, w, h, x, y), sample(thick, w, h, x, y), edge, dome, reach);
  const normal = (x, y) => {
    const e = 0.5, zx = (z(x + e, y) - z(x - e, y)) / (2 * e), zy = (z(x, y + e) - z(x, y - e)) / (2 * e);
    const l = Math.hypot(zx, zy, 1);
    return [-zx / l, -zy / l, 1 / l];
  };
  return {field, w, h, z, normal};
};

// A surface over the inside of `field` by marching squares: a vertex at every grid point inside and one where the
// field crosses 0 on a cell side (edge = 1). Triangles in the order of the walk round each cell (clockwise as seen).
const gridSurface = (field, w, h) => {
  const ids = new Int32Array(w * h).fill(-1), sides = new Map(), xy = [], edge = [], tris = [];
  const corner = (i, j) => {
    const g = j * w + i;
    if (ids[g] < 0) { ids[g] = edge.length; xy.push(i, j); edge.push(0); }
    return ids[g];
  };
  const side = (i, j, down) => {
    const key = (j * w + i) * 2 + (down ? 1 : 0);
    let v = sides.get(key);
    if (v === undefined) {
      const a = field[j * w + i], b = down ? field[(j + 1) * w + i] : field[j * w + i + 1], t = a / (a - b);
      v = edge.length;
      xy.push(down ? i : i + t, down ? j + t : j);
      edge.push(1);
      sides.set(key, v);
    }
    return v;
  };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const v = [field[j * w + i], field[j * w + i + 1], field[(j + 1) * w + i + 1], field[(j + 1) * w + i]];
    const inside = v.map((x) => x > 0), count = inside.filter(Boolean).length;
    if (!count) continue;
    const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const sideOf = (k) => (k === 0 ? side(i, j, false) : k === 1 ? side(i + 1, j, true) : k === 2 ? side(i, j + 1, false) : side(i, j, true));
    if (count === 2 && inside[0] === inside[2] && v[0] + v[1] + v[2] + v[3] <= 0) {   // two corners apart
      for (let k = 0; k < 4; k++) if (inside[k]) tris.push([sideOf((k + 3) % 4), corner(...at[k]), sideOf(k)]);
      continue;
    }
    const poly = [];
    for (let k = 0; k < 4; k++) {
      if (inside[k]) poly.push(corner(...at[k]));
      if (inside[k] !== inside[(k + 1) % 4]) poly.push(sideOf(k));
    }
    for (let k = 1; k < poly.length - 1; k++) tris.push([poly[0], poly[k], poly[k + 1]]);
  }
  return {xy, edge, tris};
};

// The whole piece: its front over the inside of the surface's field, the same behind, joined along the outline.
// place(x, y, z) turns grid cells into the units of the piece. Returns {position, dir, at, index}: dir, the normal
// the boil moves each vertex along; at, where the boil is sampled (the vertex itself).
const pieceMesh = (surface, place) => {
  const {field, w, h} = surface;
  const {xy, edge, tris} = gridSurface(field, w, h);
  const n = edge.length, back = new Int32Array(n);
  let count = n;
  for (let v = 0; v < n; v++) back[v] = edge[v] ? v : count++;
  const position = new Float32Array(count * 3);
  for (let v = 0; v < n; v++) {
    const x = xy[v * 2], y = xy[v * 2 + 1], z = edge[v] ? 0 : surface.z(x, y);
    position.set(place(x, y, z), v * 3);
    if (!edge[v]) position.set(place(x, y, -z), back[v] * 3);
  }
  const index = new Uint32Array(tris.length * 6);
  tris.forEach(([a, b, c], k) => index.set([a, c, b, back[a], back[b], back[c]], k * 6));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  const dir = g.attributes.normal.array.slice();
  g.dispose();
  return {position, dir, at: position, index};
};

// A patch of clay pressed on a piece: the surface over the inside of `field` (its own outline), raised from the
// piece's front along its normal by a layer `layer` thick with a round edge, its rim sunk a little into the piece.
// It boils with the clay under it (at = the point of the piece below).
const patchMesh = (field, surface, place, layer) => {
  const {w, h} = surface;
  const {xy, edge, tris} = gridSurface(field, w, h);
  const n = edge.length, position = new Float32Array(n * 3), dir = new Float32Array(n * 3), at = new Float32Array(n * 3);
  const sink = Math.min(0.6, layer * 0.3), round = layer * 1.2;
  for (let v = 0; v < n; v++) {
    const x = xy[v * 2], y = xy[v * 2 + 1], zb = surface.z(x, y), nb = surface.normal(x, y);
    const d = edge[v] ? 0 : field[Math.round(y) * w + Math.round(x)], u = Math.min(1, d / round);
    const lift = layer * Math.sqrt(1 - (1 - u) * (1 - u)) - sink;
    const p = place(x, y, zb), q = place(x + nb[0], y + nb[1], zb + nb[2]);
    const dv = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...dv) || 1;
    const k = place(x + nb[0] * lift, y + nb[1] * lift, zb + nb[2] * lift);
    position.set(k, v * 3);
    dir.set([dv[0] / l, dv[1] / l, dv[2] / l], v * 3);
    at.set(p, v * 3);
  }
  const index = new Uint32Array(tris.length * 3);
  tris.forEach(([a, b, c], i) => index.set([a, c, b], i * 3));
  let sx = 0, sy = 0, sz = 0;
  for (let i = 0; i < n * 3; i += 3) { sx += at[i]; sy += at[i + 1]; sz += at[i + 2]; }
  return {position, dir, at, index, anchor: [sx / n, sy / n, sz / n]};
};

// The piece as a function on the sphere of ClayBlob (see shapes.js), to grow it from a ball with morph(): from its
// centre every direction reaches as far as the outline does (where the outline turns back, between two leaves or
// round a hole, the gap is filled: the finished piece takes over at form 1). Same front, edge and depth as the piece.
const hullShape = (surface, place, opts) => {
  const {field, w, h} = surface;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (field[y * w + x] > 0) { sx += x; sy += y; n++; }
  const cx = sx / n, cy = sy / n, N = 360;
  let reach = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2, dx = Math.cos(a), dy = -Math.sin(a);
    let far = 0;
    for (let t = 0; ; t += 0.5) {
      const x = cx + dx * t, y = cy + dy * t;
      if (x < 0 || y < 0 || x > w - 1 || y > h - 1) break;
      if (sample(field, w, h, x, y) > 0) far = t;
    }
    reach[k] = far;
  }
  // the reach smoothed over some 10 degrees (a leaf's tip is a bump, not a fin), and much more for the middle of the
  // front, so that its vertices spread evenly
  const smoothed = (r, half, passes) => {
    for (let pass = 0; pass < passes; pass++) {
      const prev = r;
      r = prev.map((_, k) => {
        let s = 0;
        for (let j = -half; j <= half; j++) s += prev[(k + j + N) % N];
        return s / (2 * half + 1);
      });
    }
    return r;
  };
  reach = smoothed(reach, 5, 3);
  const calm = smoothed(reach, 30, 3);
  const at = (r, a) => {
    const u = (((a / (Math.PI * 2)) % 1 + 1) % 1) * N, k = Math.floor(u) % N, t = u - Math.floor(u);
    return r[k] * (1 - t) + r[(k + 1) % N] * t;
  };
  const reachAt = (a) => at(reach, a);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    mask[y * w + x] = Math.hypot(x - cx, y - cy) <= reachAt(Math.atan2(cy - y, x - cx)) ? 1 : 0;
  }
  const hull = surfaceOf(signedField(mask, w, h), w, h, opts);
  return (d) => {
    const a = Math.atan2(d.y, d.x), rho = Math.min(1, Math.hypot(d.x, d.y)), outer = rho ** 6;
    const r = rho * (at(calm, a) * (1 - outer) + reachAt(a) * outer);
    const x = cx + Math.cos(a) * r, y = cy - Math.sin(a) * r;
    return place(x, y, Math.sign(d.z) * hull.z(x, y));
  };
};

// From grid cells (y down) to the units of a piece: `scale` cells a unit, x centred on cx, the bottom (y = bottom) on 0.
const placer = (cx, bottom, scale) => (x, y, z) => [(x - cx) / scale, (bottom - y) / scale, z / scale];

// Where the outline of a field reaches: [left, top, right, bottom] in cells.
const extent = (field, w, h) => {
  const {xy, edge} = gridSurface(field, w, h);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let v = 0; v < edge.length; v++) {
    if (!edge[v]) continue;
    const x = xy[v * 2], y = xy[v * 2 + 1];
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
  }
  return box;
};

// A colour of the picture as clay: nothing quite black (the clay would read as a hole).
const clayColour = (rgb) => {
  const l = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return hex(l < 28 ? rgb.map((v) => v + (28 - l) * 0.8) : rgb);
};

// ---------------------------------------------------------------- the three kinds

// A product with its background out: its silhouette, rounded, with patches of its main colours.
function productModel(picture) {
  const P = CLAY_PICTURE, G = P.grid;
  const s = G / Math.max(picture.width, picture.height), pad = Math.ceil((P.edge + P.gap) * G) + 4;
  const {data, alpha, W, H} = pixelsOf(clearedCanvas(picture, PICTURE.flood), [0, 0, picture.width, picture.height], s, pad);
  let mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = alpha[i] > 127 ? 1 : 0;
  mask = closeGaps(mask, W, H, P.gap * G);
  const bits = partsOf(mask, W, H);
  if (!bits.length) throw new Error(`The picture "${picture.name}" has nothing to model.`);
  mask = new Uint8Array(W * H);
  for (const b of bits) if (b.area >= bits[0].area * P.speck) for (const i of b.cells) mask[i] = 1;
  const field = signedField(mask, W, H);
  const opts = {edge: P.edge * G, dome: P.dome * G, reach: 0.15 * G};
  const surface = surfaceOf(field, W, H, opts);
  const [x0, y0, x1, y1] = extent(field, W, H);
  const place = placer((x0 + x1) / 2, y1, G);
  // the colours: the most used one inside is the clay of the piece; the others are patches
  const flat = posterize(data, W, H, {colors: P.colors, minArea: Math.round((P.patch * G) ** 2)});
  const used = new Float64Array(flat.colors.length);
  for (let i = 0; i < W * H; i++) if (mask[i] && flat.labels[i] >= 0) used[flat.labels[i]]++;
  const main = used.indexOf(Math.max(...used));
  const regions = [];
  flat.colors.forEach((rgb, c) => {
    if (c === main) return;
    const own = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) own[i] = mask[i] && flat.labels[i] === c ? 1 : 0;
    for (const part of partsOf(own, W, H)) if (part.area >= (P.patch * G) ** 2) regions.push({c, part});
  });
  regions.sort((a, b) => b.part.area - a.part.area);
  const pieces = regions.slice(0, P.pieces).map(({c, part}) => {
    const own = new Uint8Array(W * H);
    for (const i of part.cells) own[i] = 1;
    return {...patchMesh(signedField(own, W, H), surface, place, P.layer * G), color: clayColour(flat.colors[c])};
  });
  return {
    kind: 'product', size: [(x1 - x0) / G, (y1 - y0) / G], color: clayColour(flat.colors[main]),
    shape: hullShape(surface, place, opts), base: pieceMesh(surface, place), pieces,
  };
}

// A rounded box (or a disc, round = 1) of half sides hw x hh centred on cx, cy: its signed distance on a w x h grid.
const boxField = (w, h, cx, cy, hw, hh, corner) => {
  const f = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const qx = Math.abs(x - cx) - (hw - corner), qy = Math.abs(y - cy) - (hh - corner);
    f[y * w + x] = corner - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  }
  return f;
};

// A photo with a scene: a board in `frame` colour, the photo on it as patches of its colours, one layer per colour.
function boardModel(picture, frame) {
  const P = CLAY_PICTURE, G = P.grid;
  const s = G / Math.max(picture.width, picture.height);
  const pw = Math.round(picture.width * s), ph = Math.round(picture.height * s);
  const m = Math.round(P.border * Math.min(pw, ph)), pad = 3;
  const {data, W, H} = pixelsOf(picture.canvas, [0, 0, picture.width, picture.height], s, pad + m);
  const cx = W / 2 - 0.5, cy = H / 2 - 0.5, hw = pw / 2 + m, hh = ph / 2 + m;
  const field = boxField(W, H, cx, cy, hw, hh, m * 1.2);
  const edge = m * 0.55, opts = {edge, dome: 0.01 * G, reach: 0.2 * G};
  const surface = surfaceOf(field, W, H, opts);
  const place = placer(cx, cy + hh, G);
  const inner = boxField(W, H, cx, cy, pw / 2, ph / 2, m * 0.3);
  const flat = posterize(data, W, H, {colors: P.sceneColors, minArea: Math.round((P.patch * G) ** 2)});
  const pieces = flat.colors.map((rgb, c) => {
    const own = new Uint8Array(W * H);
    let any = 0;
    for (let i = 0; i < W * H; i++) if (inner[i] > 0.5 && flat.labels[i] === c) { own[i] = 1; any++; }
    return any ? {...patchMesh(signedField(own, W, H), surface, place, P.layer * G), color: clayColour(rgb)} : null;
  }).filter(Boolean);
  return {
    kind: 'board', size: [2 * hw / G, 2 * hh / G], color: frame,
    shape: hullShape(surface, place, opts), base: pieceMesh(surface, place), pieces,
  };
}

// A logo: its colours in relief on a plaque, as big as fits width x height (world units), modelled on G cells on its
// long side.
function logoModel(picture, width, height, G) {
  const P = CLAY_PICTURE;
  const s = G / Math.max(picture.width, picture.height);
  const {data, alpha, W, H} = pixelsOf(clearedCanvas(picture, PICTURE.flood), [0, 0, picture.width, picture.height], s, 0);
  // a disc when the logo is about as wide as tall and its drawing keeps off the corners of its box (an emblem),
  // else a box with round corners
  let far = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (alpha[y * W + x] > 127) far = Math.max(far, Math.hypot(x + 0.5 - W / 2, y + 0.5 - H / 2));
  }
  const m = Math.max(P.border * Math.min(W, H), 0.06 * Math.max(W, H));
  const disc = W / H > 0.8 && W / H < 1.25 && far <= 0.62 * Math.max(W, H);
  const hw = disc ? far + m : W / 2 + m, hh = disc ? far + m : H / 2 + m;
  const pad = 3, ox = Math.ceil(hw - W / 2) + pad, oy = Math.ceil(hh - H / 2) + pad;
  // the logo's pixels in the middle of the plaque's grid
  const GW = W + ox * 2, GH = H + oy * 2, rgba = new Uint8ClampedArray(GW * GH * 4);
  for (let y = 0; y < H; y++) rgba.set(data.subarray(y * W * 4, (y + 1) * W * 4), ((y + oy) * GW + ox) * 4);
  const cx = ox + W / 2 - 0.5, cy = oy + H / 2 - 0.5;
  const short = Math.min(hw, hh) * 2;
  const field = boxField(GW, GH, cx, cy, hw, hh, disc ? hw : Math.min(hw, hh) * 0.45);
  const opts = {edge: Math.min(0.09 * short, m * 0.8), dome: 0.012 * short, reach: 0.25 * short};
  const surface = surfaceOf(field, GW, GH, opts);
  const scale = Math.max((2 * hw) / width, (2 * hh) / height);    // cells a world unit
  const place = placer(cx, cy + hh, scale);
  const flat = posterize(rgba, GW, GH, {colors: P.logoColors, minArea: 3});
  const layer = P.logoLayer * short;
  const pieces = flat.colors.map((rgb, c) => {
    const own = new Uint8Array(GW * GH);
    let any = 0;
    for (let i = 0; i < GW * GH; i++) if (flat.labels[i] === c && field[i] > 1) { own[i] = 1; any++; }
    return any ? {...patchMesh(signedField(own, GW, GH), surface, place, layer), color: clayColour(rgb)} : null;
  }).filter(Boolean);
  const color = picture.kind === 'removed' ? clayColour(picture.background) : picture.light ? '#2e2724' : look.palette.white;
  return {kind: 'plaque', size: [2 * hw / scale, 2 * hh / scale], color, shape: null, base: pieceMesh(surface, place),
    pieces, contact: Math.min(hw, hh) * 0.5 / scale};
}

// ---------------------------------------------------------------- the entry points

const made = new Map();
const once = (key, make) => {
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
};

// A picture of public/ (its file name) modelled in clay, made once per file: call it through useAsset (../shared.js) to
// hold the frame meanwhile. Resolves to a model for <ClayPicture>: {kind, size: [width, height], color, …}.
// kind 'product': the picture had a transparent or a plain background (taken out); size in units where its long side
// is 1 (scale it like a product of the catalogue). kind 'board': a photo with a scene, on a board whose border is in
// `frame`. color: the clay it grows from (the photo's main colour; the board's border).
export function clayPicture(name, {frame = look.palette.cream} = {}) {
  return once(`picture|${name}|${frame}`, async () => {
    const picture = await loadPicture(name).promise;
    return picture.kind === 'photo' ? boardModel(picture, frame) : productModel(picture);
  });
}

// A logo of public/ (its file name) in relief on a plaque of clay as big as fits width x height (world units), made
// once per file and size: call it through useAsset (../shared.js). Its colours as they are; the plaque in the colour
// the logo had behind it (a logo on white: white), cream if it came cut out (dark if its drawing is pale). grid: the
// cells on the logo's long side; a big plaque needs more for the small print of its logo to stay sharp.
export function clayLogo(name, {width = 0.5, height = 0.5, grid = CLAY_PICTURE.logoGrid} = {}) {
  return once(`logo|${name}|${width}|${height}|${grid}`,
    async () => logoModel(await loadPicture(name).promise, width, height, grid));
}

// ---------------------------------------------------------------- drawing it

// Moves every vertex of a piece along `dir` by the boil of step `key` (the noise of ClayBlob's boil, sampled at `at`).
const boilPart = (geometry, part, {key, boil, seed}) => {
  const P = geometry.attributes.position.array, R = geometry.attributes.clayRef.array;
  const {position: ref, dir, at} = part;
  const rnd = seeded(`clay-boil:${seed}:${key}`);
  const ox = rnd() * 50, oy = rnd() * 50, oz = rnd() * 50, amp = 0.004 * boil;
  const sx = (rnd() - 0.5) * 0.002 * boil, sy = (rnd() - 0.5) * 0.002 * boil, sz = (rnd() - 0.5) * 0.002 * boil;
  for (let i = 0; i < ref.length; i += 3) {
    const x = at[i] * 4.4, y = at[i + 1] * 4.4, z = at[i + 2] * 4.4;
    const b = amp === 0 ? 0 : amp * (noise3(x + ox, y + oy, z + oz, 911) + 0.5 * noise3(x * 2.5 + oy, y * 2.5 + oz, z * 2.5 + ox, 912));
    P[i] = ref[i] + dir[i] * b; P[i + 1] = ref[i + 1] + dir[i + 1] * b; P[i + 2] = ref[i + 2] + dir[i + 2] * b;
    R[i] = ref[i] + sx; R[i + 1] = ref[i + 1] + sy; R[i + 2] = ref[i + 2] + sz;
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.clayRef.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
};

const Part = ({part, material, boilKey, boil, seed}) => {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.position.slice(), 3));
    g.setAttribute('clayRef', new THREE.BufferAttribute(part.position.slice(), 3));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    return g;
  }, [part]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => { boilPart(geometry, part, {key: boilKey, boil, seed}); }, [geometry, part, boilKey, boil, seed]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
};

// A picture modelled in clay (a model of clayPicture or clayLogo) standing on the table, facing +z. Like ClayProduct:
// form 0 … 1 grows it from `ball` (a plaque is always whole); parts 0 … 1 presses its patches of colour on one by one,
// once it is whole (form 1), biggest first. Placement as every piece (position, rotation, scale, lift, squash, contact);
// a number `scale` keeps the clay relief at its usual size. boil, step, frame, seed: as ClayBlob.
export function ClayPicture({picture, form = 1, parts = 1, ball = clayBall, boil = 1, step = look.step, frame, seed = 0,
  contact, ...placement}) {
  const current = useCurrentFrame();
  const f = frame ?? current;
  const boilKey = step > 0 ? Math.floor(f / step) : f;
  const markScale = typeof placement.scale === 'number' ? 1 / placement.scale : 1;
  const materials = useMemo(() => {
    const list = new Map();
    for (const c of [picture.color, ...picture.pieces.map((p) => p.color)]) {
      if (!list.has(c)) list.set(c, clayMaterial({color: c, seed: seed + list.size, dents: 0.35, gloss: 0.08, markScale}));
    }
    return list;
  }, [picture, seed, markScale]);
  useLayoutEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  const whole = !picture.shape || form >= 1;
  const n = picture.pieces.length;
  return (
    <Grounded contact={contact ?? picture.contact ?? picture.size[0] * 0.5} {...placement}>
      {whole ? (
        <>
          <Part part={picture.base} material={materials.get(picture.color)} boilKey={boilKey} boil={boil} seed={seed} />
          {picture.pieces.map((piece, i) => {
            const k = easeBack(clamp01(parts * n - i));
            if (k < 0.001) return null;
            const [ax, ay, az] = piece.anchor;
            return (
              <group key={i} position={piece.anchor} scale={k}>
                <group position={[-ax, -ay, -az]}>
                  <Part part={piece} material={materials.get(piece.color)} boilKey={boilKey} boil={boil} seed={seed} />
                </group>
              </group>
            );
          })}
        </>
      ) : (
        <ClayBlob shape={morph(ball, picture.shape, Math.max(0, form))} color={picture.color} detail={32} seed={seed}
          boil={boil} frame={frame} dents={0.35} markScale={markScale} />
      )}
    </Grounded>
  );
}
