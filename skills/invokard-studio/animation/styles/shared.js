// Helpers the visual styles share (paper, clay, neon, watercolor…). Not a style: the styles are the folders next to
// this file, each imported as 'invokard-studio/styles/<folder>'. Everything here is a pure function of its arguments,
// so a frame comes out the same in any tab, in any order and on any machine.
import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {cancelRender, continueRender, delayRender} from 'invokard-studio';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';

// ------------------------------------------------------------------ seeded numbers

const hashSeed = (seed) => {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};

// A generator of numbers in [0, 1): the same sequence for the same seed. For building textures and layouts once;
// inside a frame, derive the seed from the frame (or use `random(seed)` from 'invokard-studio').
export const seeded = (seed) => {
  let a = hashSeed(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ------------------------------------------------------------------ smooth noise (value noise, quintic fade)

const lattice = (x, y, z, s) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440670441) + Math.imul(s, 1103515245)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483647.5 - 1;
};
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

// Smooth noise in [-1, 1] (about ±0.7 in practice). `seed` picks an independent field.
export const noise3 = (x, y, z, seed = 0) => {
  const s = hashSeed(seed);
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const c = (dx, dy, dz) => lattice(xi + dx, yi + dy, zi + dz, s);
  return mix(
    mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v),
    mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
};
export const noise2 = (x, y, seed = 0) => noise3(x, y, 0.5, seed);

// Fractal sum of octaves of noise3, normalised back to about [-1, 1].
export const fbm3 = (x, y, z, {octaves = 4, lacunarity = 2, gain = 0.5, seed = 0} = {}) => {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * f, y * f, z * f, `${seed}:${o}`);
    norm += amp; amp *= gain; f *= lacunarity;
  }
  return sum / norm;
};
export const fbm2 = (x, y, options) => fbm3(x, y, 0.5, options);

// The same kind of noise for shaders: vnoise(vec3) in [-1, 1] and fbm(vec3, octaves) — paste with ${GLSL_NOISE}.
export const GLSL_NOISE = /* glsl */ `
float ik_hash(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z) * 2.0 - 1.0;
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(ik_hash(i), ik_hash(i + vec3(1, 0, 0)), u.x), mix(ik_hash(i + vec3(0, 1, 0)), ik_hash(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(ik_hash(i + vec3(0, 0, 1)), ik_hash(i + vec3(1, 0, 1)), u.x), mix(ik_hash(i + vec3(0, 1, 1)), ik_hash(i + vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
float fbm(vec3 p, int octaves) {
  float sum = 0.0, amp = 1.0, norm = 0.0;
  for (int o = 0; o < 8; o++) {
    if (o >= octaves) break;
    sum += amp * vnoise(p); norm += amp; amp *= 0.5; p = p * 2.03 + 17.0;
  }
  return sum / norm;
}
`;

// ------------------------------------------------------------------ time

// Stop motion: the frame held for `every` frames (every = 2 is "on twos", 12 drawings a second at 30 fps).
export const held = (frame, every = 2) => Math.floor(frame / every) * every;

// ------------------------------------------------------------------ textures

const textures = new Map();
// A texture painted once on a canvas and kept for the whole render (one per key). draw(ctx, width, height).
// color: true for colour maps (sRGB); false for data (bump, roughness, alpha, normal). repeat: [u, v] tiles it.
export const canvasTexture = (key, width, height, draw, {color = true, repeat = null, anisotropy = 8} = {}) => {
  const cached = textures.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat[0], repeat[1]); }
  textures.set(key, tex);
  return tex;
};

// ------------------------------------------------------------------ post-processing inside <ThreeCanvas>

// Renders the frame through an EffectComposer instead of straight to the screen. Call it from a component placed
// inside <ThreeCanvas>. build(composer, {gl, scene, camera, size}) adds the passes that go after the scene pass; the
// output pass (tone mapping and sRGB) is appended last. Return a function from build to update uniforms each frame:
// it receives the same object and runs just before the composer draws. Render targets are half float with 4× MSAA,
// so glows do not band and thin lines do not stair-step.
export function usePostProcessing(build, deps = []) {
  const {gl, scene, camera, size} = useThree();
  const state = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4});
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const update = build(composer, {gl, scene, camera, size});
    composer.addPass(new OutputPass());
    return {composer, update};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, ...deps]);
  useLayoutEffect(() => {
    state.composer.setPixelRatio(gl.getPixelRatio());
    state.composer.setSize(size.width, size.height);
  }, [state, gl, size.width, size.height]);
  useLayoutEffect(() => () => state.composer.dispose(), [state]);
  // Priority 1: R3F hands the drawing to this callback, which the engine triggers once per video frame.
  useFrame(() => {
    if (typeof state.update === 'function') state.update({gl, scene, camera, size});
    state.composer.render();
  }, 1);
}

// ------------------------------------------------------------------ pictures

// Clears the patches of a picture's plain background that its drawing encloses (the inside of an O, the gap in a ring),
// for a logo whose background was taken out from the border only. data: RGBA of w x h, changed in place; background:
// [r, g, b]. A patch is a 4-connected run of opaque pixels within `tolerance` (RGB distance) of the background, bigger
// than a speck; the drawing's pixels round it keep only their share of coverage.
export function clearHoles(data, w, h, background, tolerance = 44) {
  const n = w * h, dist = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    dist[i] = Math.hypot(data[i * 4] - background[0], data[i * 4 + 1] - background[1], data[i * 4 + 2] - background[2]);
  }
  const near = (i) => data[i * 4 + 3] > 127 && dist[i] <= tolerance;
  const seen = new Uint8Array(n), hole = new Uint8Array(n), stack = new Int32Array(n);
  const speck = Math.max(6, Math.round(n * 0.00005));
  for (let s = 0; s < n; s++) {
    if (seen[s] || !near(s)) continue;
    const members = [];
    let top = 0;
    seen[s] = 1; stack[top++] = s;
    while (top) {
      const i = stack[--top], x = i % w;
      members.push(i);
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < n - w ? i + w : -1]) {
        if (j >= 0 && !seen[j] && near(j)) { seen[j] = 1; stack[top++] = j; }
      }
    }
    if (members.length >= speck) for (const i of members) hole[i] = 1;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (hole[i] || data[i * 4 + 3] === 0) continue;
    let touches = false, own = dist[i];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (hole[j]) { if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) touches = true; } else if (dist[j] > own) own = dist[j];
    }
    if (touches) data[i * 4 + 3] = Math.round(data[i * 4 + 3] * Math.min(1, dist[i] / Math.max(own, 1)));
  }
  for (let i = 0; i < n; i++) if (hole[i]) data[i * 4 + 3] = 0;
}

// The canvas of a picture of image.js ready to trace: when its plain background was taken out from the border
// ('removed'), a copy with the patches of that background its drawing encloses also cleared (clearHoles); otherwise
// its own canvas.
export function clearedCanvas(picture, tolerance = 44) {
  if (picture.kind !== 'removed') return picture.canvas;
  const c = document.createElement('canvas');
  c.width = picture.width; c.height = picture.height;
  const ctx = c.getContext('2d', {willReadFrequently: true});
  ctx.drawImage(picture.canvas, 0, 0);
  const image = ctx.getImageData(0, 0, c.width, c.height);
  clearHoles(image.data, c.width, c.height, picture.background, tolerance);
  ctx.putImageData(image, 0, 0);
  return c;
}

// The pixels (RGBA) and alpha of `source` (a canvas or an image) inside box [x0, y0, x1, y1], drawn `scale` times
// bigger with `pad` empty pixels round it: {data, alpha, W, H}.
export function pixelsOf(source, [x0, y0, x1, y1], scale, pad) {
  const W = Math.ceil((x1 - x0) * scale) + pad * 2, H = Math.ceil((y1 - y0) * scale) + pad * 2;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', {willReadFrequently: true});
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, x0, y0, x1 - x0, y1 - y0, pad, pad, (x1 - x0) * scale, (y1 - y0) * scale);
  const data = ctx.getImageData(0, 0, W, H).data;
  const alpha = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) alpha[i] = data[i * 4 + 3];
  return {data, alpha, W, H};
}

// A picture in a few flat colours, the way a hand simplifies it. The drawn pixels (alpha > 127) of an RGBA w x h are
// grouped by k-means in Lab with lightness counting half (a shadow or a highlight does not split a colour), colours
// closer than `merge` are joined, a 3 x 3 majority smooths the edges and patches under `minArea` pixels take the colour
// round them. No randomness: the same picture always gives the same colours. Returns {labels: Int16Array (-1 where
// nothing is drawn), colors: [[r, g, b]], areas: [pixels]}, the colours from the most to the least used.
export function posterize(data, w, h, {colors = 6, merge = 18, minArea = 0} = {}) {
  const n = w * h, lab = new Float32Array(n * 3), drawn = [];
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] < 128) continue;
    const r = lin(data[i * 4]), g = lin(data[i * 4 + 1]), b = lin(data[i * 4 + 2]);
    const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    lab[i * 3] = 0.5 * (116 * Y - 16); lab[i * 3 + 1] = 500 * (X - Y); lab[i * 3 + 2] = 200 * (Y - Z);
    drawn.push(i);
  }
  let labels = new Int16Array(n).fill(-1);
  if (!drawn.length) return {labels, colors: [], areas: []};
  const d2 = (i, c) => (lab[i * 3] - c[0]) ** 2 + (lab[i * 3 + 1] - c[1]) ** 2 + (lab[i * 3 + 2] - c[2]) ** 2;
  const sep = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const step = Math.max(1, Math.floor(drawn.length / 20000)), sample = drawn.filter((_, k) => k % step === 0);
  // start from the fullest cells of a coarse grid of colours, no two of them alike
  const cells = new Map();
  for (const i of sample) {
    const key = `${Math.floor(lab[i * 3] / 8)},${Math.floor(lab[i * 3 + 1] / 10)},${Math.floor(lab[i * 3 + 2] / 10)}`;
    const c = cells.get(key) || [0, 0, 0, 0];
    c[0] += lab[i * 3]; c[1] += lab[i * 3 + 1]; c[2] += lab[i * 3 + 2]; c[3]++;
    cells.set(key, c);
  }
  let centres = [];
  for (const c of [...cells.values()].sort((a, b) => b[3] - a[3])) {
    const m = [c[0] / c[3], c[1] / c[3], c[2] / c[3]];
    if (centres.every((q) => sep(q, m) >= merge)) centres.push(m);
    if (centres.length >= colors) break;
  }
  const nearest = (i) => {
    let best = 0, bd = Infinity;
    centres.forEach((c, k) => { const d = d2(i, c); if (d < bd) { bd = d; best = k; } });
    return best;
  };
  const refit = (list) => {
    const sum = centres.map(() => [0, 0, 0, 0]);
    for (const i of list) { const s = sum[nearest(i)]; s[0] += lab[i * 3]; s[1] += lab[i * 3 + 1]; s[2] += lab[i * 3 + 2]; s[3]++; }
    return sum;
  };
  for (let it = 0; it < 10; it++) centres = refit(sample).filter((s) => s[3] > 0).map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
  // join the colours that came out alike
  for (let joined = true; joined && centres.length > 1;) {
    joined = false;
    const count = refit(sample).map((s) => s[3]);
    for (let a = 0; a < centres.length && !joined; a++) for (let b = a + 1; b < centres.length && !joined; b++) {
      if (sep(centres[a], centres[b]) >= merge) continue;
      const wa = count[a] || 1, wb = count[b] || 1;
      centres[a] = centres[a].map((v, k) => (v * wa + centres[b][k] * wb) / (wa + wb));
      centres.splice(b, 1);
      joined = true;
    }
  }
  for (const i of drawn) labels[i] = nearest(i);
  // a 3 x 3 majority, twice: no ragged edges, no lone pixels
  const k = centres.length, votes = new Int32Array(k);
  for (let pass = 0; pass < 2; pass++) {
    const next = labels.slice();
    for (const i of drawn) {
      const x = i % w, y = (i - x) / w;
      votes.fill(0);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && labels[yy * w + xx] >= 0) votes[labels[yy * w + xx]]++;
      }
      let best = labels[i];
      for (let c = 0; c < k; c++) if (votes[c] > votes[best]) best = c;
      next[i] = best;
    }
    labels = next;
  }
  // patches too small to keep take the colour that surrounds them most
  const stack = new Int32Array(n);
  for (let round = 0; round < 3 && minArea > 0; round++) {
    const seen = new Uint8Array(n);
    let changed = false;
    for (const s of drawn) {
      if (seen[s]) continue;
      const own = labels[s], members = [];
      const around = new Int32Array(k);
      let top = 0;
      seen[s] = 1; stack[top++] = s;
      while (top) {
        const i = stack[--top], x = i % w;
        members.push(i);
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < n - w ? i + w : -1]) {
          if (j < 0 || labels[j] < 0) continue;
          if (labels[j] !== own) around[labels[j]]++;
          else if (!seen[j]) { seen[j] = 1; stack[top++] = j; }
        }
      }
      if (members.length >= minArea) continue;
      let best = -1;
      for (let c = 0; c < k; c++) if (around[c] > 0 && (best < 0 || around[c] > around[best])) best = c;
      if (best >= 0) { for (const i of members) labels[i] = best; changed = true; }
    }
    if (!changed) break;
  }
  // the colours as they are in the picture (mean RGB), most used first
  const sum = Array.from({length: k}, () => [0, 0, 0, 0]);
  for (const i of drawn) { const s = sum[labels[i]]; s[0] += data[i * 4]; s[1] += data[i * 4 + 1]; s[2] += data[i * 4 + 2]; s[3]++; }
  const order = sum.map((s, c) => c).filter((c) => sum[c][3] > 0).sort((a, b) => sum[b][3] - sum[a][3]);
  const rank = new Int16Array(k).fill(-1);
  order.forEach((c, r) => { rank[c] = r; });
  for (const i of drawn) labels[i] = rank[labels[i]];
  return {labels, colors: order.map((c) => sum[c].slice(0, 3).map((v) => Math.round(v / sum[c][3]))), areas: order.map((c) => sum[c][3])};
}

// ------------------------------------------------------------------ something slow, made once per render

const assets = new Map();                             // key -> {promise, done, value, error}
// Holds the frame (delayRender) until load() — a value or a promise — is done, and returns the value (null meanwhile;
// a null or empty key gives null at once, so `useAsset(file && key, …)` skips a field left empty). Each key is made
// once per tab and kept, so later frames get it straight away. For work that needs a picture loaded first (a logo bent
// in glass, a photo modelled in clay). Call it outside the <ThreeCanvas> and mount the scene only once it returns a
// value: the canvas then draws it on its first frame.
// If load() fails, the render stops with fail(error) when given, or with the error's own message.
export function useAsset(key, load, {label = key, fail} = {}) {
  let entry = key == null || key === '' || key === false ? null : assets.get(key);
  if (entry === undefined) {
    entry = {done: false, value: null, error: null};
    entry.promise = Promise.resolve().then(load).then((v) => { entry.value = v; }, (e) => { entry.error = e; })
      .then(() => { entry.done = true; });
    assets.set(key, entry);
  }
  const [, redraw] = useState(0);
  const hold = useRef(null);
  if (entry && !entry.done && hold.current === null) hold.current = delayRender(`waiting for ${label}`);
  useEffect(() => {
    if (!entry || entry.done) return undefined;
    let live = true;
    entry.promise.then(() => { if (live) redraw((n) => n + 1); });
    return () => { live = false; };
  }, [entry]);
  useEffect(() => {
    if (hold.current !== null && entry && entry.done && !entry.error) { continueRender(hold.current); hold.current = null; }
  });
  if (entry && entry.error) cancelRender(fail ? fail(entry.error) : entry.error);
  return entry && entry.done ? entry.value : null;
}
