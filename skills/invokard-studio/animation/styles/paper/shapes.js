// 2D outlines for cards (arrays of [x, y] points, y up, base usually at y = 0) and the extruded card geometry, with
// a slightly imperfect cut. Everything is cached: the same outline and options give the same geometry object.
import * as THREE from 'three';
import {noise2, seeded} from '../shared.js';

const TAU = Math.PI * 2;
const geometries = new Map();

// Splits long edges so the cut can wobble along them, then pushes each point along its normal by a smooth noise.
const roughen = (pts, amount, seed, step = 0.04) => {
  if (!amount) return pts;
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < n; k++) dense.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  let along = 0;
  return dense.map(([x, y], i) => {
    const [xp, yp] = dense[(i - 1 + dense.length) % dense.length], [xn, yn] = dense[(i + 1) % dense.length];
    along += Math.hypot(x - xp, y - yp);
    const tx = xn - xp, ty = yn - yp, L = Math.hypot(tx, ty) || 1;
    const d = amount * (noise2(along * 6, 0.5, seed) + 0.5 * noise2(along * 23, 3.5, seed));
    return [x + (ty / L) * d, y - (tx / L) * d];
  });
};

const toShape = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};

// A card: the outline extruded by `thickness`, centred on z = 0 (faces at ±thickness/2). UVs of the faces are the
// outline coordinates in world units times uvScale. holes: outlines cut out of it. rough: how far the cut may wander
// (world units). Returns a cached THREE.ExtrudeGeometry with groups [faces, cut edge], or with back = true
// [front face (+z), cut edge, back face (-z)], so the back can carry its own print (cardMaterials({back})).
export const cardGeometry = (points, {thickness = 0.03, rough = 0.008, seed = 1, holes = [], uvScale = 1, back = false} = {}) => {
  const k = JSON.stringify([points.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]), thickness, rough, seed, holes, uvScale, back]);
  const cached = geometries.get(k);
  if (cached) return cached;
  const shape = toShape(roughen(points, rough, seed));
  for (const h of holes) shape.holes.push(toShape(roughen(h, rough * 0.6, seed + 7).reverse()));
  const g = new THREE.ExtrudeGeometry(shape, {depth: thickness, bevelEnabled: false, curveSegments: 6});
  g.translate(0, 0, -thickness / 2);
  if (uvScale !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale); }
  if (back) {                                     // the lid group holds the bottom (-z) triangles first, then the top ones
    const lid = g.groups[0], half = lid.count / 2;
    g.groups.splice(0, 1, {start: lid.start, count: half, materialIndex: 2}, {start: lid.start + half, count: half, materialIndex: 0});
  }
  g.computeVertexNormals();
  geometries.set(k, g);
  return g;
};

// A cached geometry made once by `make` (for boxes, cylinders and the like).
export const cachedGeometry = (k, make) => {
  if (!geometries.has(k)) geometries.set(k, make());
  return geometries.get(k);
};

// ------------------------------------------------------------------ outlines

export const rect = (w, h, {x = 0, y = 0, centered = true} = {}) => {
  const x0 = centered ? x - w / 2 : x;
  return [[x0, y], [x0 + w, y], [x0 + w, y + h], [x0, y + h]];
};

export const circle = (r, {x = 0, y = 0, n = 40} = {}) =>
  Array.from({length: n}, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

// A soft lumpy round shape (tree crowns, bushes, puffs).
export const blob = (r, {seed = 1, lobes = 5, amount = 0.14, x = 0, y = 0, n = 48} = {}) => {
  const rr = seeded('blob' + seed), p1 = rr() * TAU, p2 = rr() * TAU;
  return Array.from({length: n}, (_, i) => {
    const a = (i / n) * TAU, k = 1 + amount * Math.sin(lobes * a + p1) + amount * 0.4 * Math.sin((lobes + 2) * a + p2);
    return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k];
  });
};

// A hill silhouette standing on y = 0.
export const hill = (w, h, {seed = 1, n = 48} = {}) => {
  const rr = seeded('hill' + seed), p1 = rr() * TAU, p2 = rr() * TAU;
  const pts = [[-w / 2, 0]];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = -w / 2 + w * t, env = Math.sin(Math.PI * t) ** 0.6;
    pts.push([x, h * env * (0.78 + 0.14 * Math.sin(t * 7 + p1) + 0.08 * Math.sin(t * 17 + p2))]);
  }
  pts.push([w / 2, 0]);
  return pts;
};

// A cloud: flat bottom, three to five bumps on top.
export const cloud = (w, h, {seed = 1, bumps = 4} = {}) => {
  const rr = seeded('cloud' + seed), pts = [[w / 2, 0], [-w / 2, 0]];
  for (let b = 0; b < bumps; b++) {
    const cx = -w / 2 + (w * (b + 0.5)) / bumps, r = (w / bumps) * (0.55 + rr() * 0.25), top = h * (0.45 + 0.55 * Math.sin(Math.PI * (b + 0.5) / bumps));
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI - (i / 10) * Math.PI;
      pts.push([cx + Math.cos(a) * r, Math.max(0, top - r + Math.sin(a) * r)]);
    }
  }
  return pts;
};

// A flame tongue standing on y = 0.
export const flame = (w, h, {seed = 1, n = 16} = {}) => {
  const rr = seeded('flame' + seed), ph = rr() * TAU, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([-w / 2 * Math.sin(Math.PI * (1 - t) ** 1.3) * (1 - 0.15 * Math.sin(t * 9 + ph)), t * h]); }
  for (let i = n - 1; i > 0; i--) { const t = i / n; pts.push([w / 2 * Math.sin(Math.PI * (1 - t) ** 1.3) * (1 - 0.18 * Math.sin(t * 11 + ph + 1)), t * h * (0.92 + 0.08 * Math.sin(t * 5))]); }
  return pts;
};

// A bean (an egg leaning a little to one side, for simple characters), standing on y = 0.
export const bean = (w, h, {lean = 0.1, n = 56} = {}) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * TAU - Math.PI / 2, y = h / 2 + (Math.sin(a) * h) / 2, t = y / h;
  return [Math.cos(a) * (w / 2) * (1 - 0.14 * Math.sin(a)) + lean * w * (t - 0.5) * 2 * Math.abs(t - 0.5), y];
});

// A star or sun with `points` rays.
export const star = (outer, inner, {points = 12, n = 2} = {}) =>
  Array.from({length: points * n}, (_, i) => {
    const a = (i / (points * n)) * TAU + Math.PI / 2, r = i % n === 0 ? outer : inner;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

export const shapes = {rect, circle, blob, hill, cloud, flame, bean, star};
