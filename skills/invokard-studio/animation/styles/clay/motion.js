// Motion helpers of the clay style. Every one is a pure function of the frame: pass held(frame, 2) for stop motion
// on twos, or the plain frame for smooth motion (the camera, usually).
import {held, seeded} from '../shared.js';

export {held};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
// 0 -> 1 with a little overshoot at the end: a piece popping into place.
export const easeBack = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2));

// Scale [sx, sy, sz] that keeps the volume: sy < 1 squashes, sy > 1 stretches.
export const stretch = (sy) => {
  const k = 1 / Math.sqrt(Math.max(sy, 0.05));
  return [k, sy, k];
};

// Squash after an impact at frame `at`: amount 0.3 = 30 % shorter on the hit, then a decaying wobble over `frames`.
export function squash(frame, {at = 0, amount = 0.3, frames = 14, wobbles = 1.5} = {}) {
  const t = frame - at;
  if (t < 0 || t > frames) return [1, 1, 1];
  const u = t / frames;
  return stretch(1 - amount * Math.cos(u * Math.PI * 2 * wobbles) * (1 - u) * (1 - u));
}

// A jump that takes off at `start`: crouch (anticipation) before, stretch in the air, squash on landing.
// Returns {lift, squash}: lift is the height above the ground, squash the [sx, sy, sz] scale (pivot at the feet).
export function hop(frame, {start = 0, height = 0.6, air = 14, crouch = 6, land = 14, amount = 0.28} = {}) {
  const t = frame - start;
  let lift = 0, sy = 1;
  if (t >= -crouch && t < 0) {
    sy = 1 - amount * 0.85 * easeOut((t + crouch) / crouch);
  } else if (t >= 0 && t <= air) {
    const u = t / air;
    lift = height * 4 * u * (1 - u);
    const v = Math.abs(1 - 2 * u);
    sy = 1 + amount * 0.7 * v * v;
  } else if (t > air) {
    return {lift: 0, squash: squash(t, {at: air, amount, frames: land})};
  }
  return {lift, squash: stretch(sy)};
}

// A piece that comes in hopping, as if an animator moved it a little between photographs. Before `start` it waits at
// `from` (put it off screen); it lands on `to` after `hops` jumps over `frames`. Spacing is a little uneven on purpose.
// Returns {position, lift, squash, turn}: position on the ground, lift above it, squash scale, turn (radians about y).
export function hopIn(frame, {start = 0, from = [-3, 0, 0], to = [0, 0, 0], hops = 3, frames = 24, height = 0.35,
  amount = 0.22, settle = 10, seed = 0} = {}) {
  const t = frame - start;
  if (t <= 0) return {position: from, lift: 0, squash: [1, 1, 1], turn: 0};
  if (t >= frames) {
    return {position: to, lift: 0, squash: squash(t, {at: frames, amount, frames: settle}), turn: 0};
  }
  const rnd = seeded(`hopIn:${seed}`);
  const weights = Array.from({length: hops}, () => 0.75 + rnd() * 0.5);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0, k = 0;
  while (k < hops - 1 && t >= (acc + weights[k]) / total * frames) { acc += weights[k]; k += 1; }
  const t0 = acc / total * frames, t1 = (acc + weights[k]) / total * frames;
  const u = clamp01((t - t0) / (t1 - t0));
  const a = acc / total, b = (acc + weights[k]) / total;
  const s = lerp(a, b, easeInOut(u));
  const position = from.map((v, i) => lerp(v, to[i], s));
  const lift = height * (0.7 + 0.3 * weights[k]) * 4 * u * (1 - u);
  const sy = u < 0.15 ? 1 - amount * 0.6 : 1 + amount * 0.5 * (1 - Math.abs(1 - 2 * u));
  return {position, lift, squash: stretch(sy), turn: (rnd() - 0.5) * 0.3 * (1 - s)};
}

// A piece put down from above: it falls from `height` and lands at `start + frames` with a squash.
export function dropIn(frame, {start = 0, height = 3, frames = 8, amount = 0.25, settle = 12} = {}) {
  const t = frame - start;
  if (t <= 0) return {lift: height, squash: [1, 1, 1]};
  if (t < frames) return {lift: height * (1 - easeIn(t / frames)), squash: stretch(1 + amount * 0.6 * (t / frames))};
  return {lift: 0, squash: squash(t, {at: frames, amount, frames: settle})};
}

// A ball of clay turning into something (ClayProduct, or any morph) from `at`, over `frames`: pressed flat, pulled
// up, moulded in `steps` uneven pushes with holds between them (stop motion), the details added one by one, and a
// little bounce at the end. Returns {form, parts, lift, squash}: form 0 ball … 1 shape, parts 0 … 1 for the details,
// lift and squash ([sx, sy, sz], pivot at the base).
export function becomes(frame, {at = 0, frames = 75, steps = 5, seed = 0} = {}) {
  const t = frame - at, u = t / frames;
  if (t <= 0) return {form: 0, parts: 0, lift: 0, squash: [1, 1, 1]};
  let sy = 1;
  if (u < 0.12) sy = 1 - 0.38 * easeOut(u / 0.12);                          // pressed down
  else if (u < 0.24) sy = lerp(0.62, 1.3, easeInOut((u - 0.12) / 0.12));      // pulled up
  else if (u < 0.4) sy = lerp(1.3, 1, easeInOut((u - 0.24) / 0.16));
  const rnd = seeded(`becomes:${seed}`);
  const w = Array.from({length: steps}, () => 0.6 + rnd() * 0.8);
  const total = w.reduce((a, b) => a + b, 0);
  let form = 0, acc = 0;
  for (const x of w) {                                // each push is quick (a sixth of its slot), then it holds
    const a = 0.24 + 0.46 * acc / total, b = 0.24 + 0.46 * (acc + x) / total;
    form += x / total * easeInOut(clamp01((u - a) / ((b - a) / 6)));
    acc += x;
  }
  const parts = clamp01((u - 0.62) / 0.26);
  const end = hop(t, {start: Math.round(frames * 0.88), height: 0.18, air: 6, crouch: 3, land: 10, amount: 0.16});
  return {form, parts, lift: end.lift, squash: stretch(sy * end.squash[1])};
}

// Flattened like a pancake by something heavy at `at`: in `frames` it is pressed down to `thickness` and spreads to
// `spread` times its width. From `recover` it rebuilds itself over `rise` frames in uneven, trembling steps and
// overshoots a little before it settles. Returns {squash, tremble}: squash [sx, sy, sz] (pivot at the base) and
// tremble, a small angle (radians) to add to a rotation while it rebuilds.
export function flatten(frame, {at = 0, frames = 4, thickness = 0.07, spread = 1.4, recover = Infinity, rise = 24,
  seed = 0} = {}) {
  const t = frame - at;
  if (t < 0) return {squash: [1, 1, 1], tremble: 0};
  const press = easeIn(clamp01(t / frames));
  let sy = lerp(1, thickness, press), sxz = lerp(1, spread, press), tremble = 0;
  const r = frame - recover;
  if (r >= 0) {
    const rnd = seeded(`flatten:${seed}`);
    const steps = Array.from({length: 5}, () => 0.5 + rnd());
    const total = steps.reduce((a, b) => a + b, 0);
    let acc = 0, u = 0;
    for (const w of steps) {                    // effort in jerks: each step holds, then pushes up
      const a = acc / total * rise, b = (acc + w) / total * rise;
      u += w / total * easeInOut(clamp01((r - a) / (b - a)));
      acc += w;
    }
    const over = r > rise ? squash(r, {at: rise, amount: -0.12, frames: 12})[1] : 1;
    sy = lerp(thickness, 1, u) * over;
    sxz = lerp(spread, 1, u) / Math.sqrt(over);
    tremble = r < rise ? 0.05 * Math.sin(r * 2.9 + seed) * (1 - u * 0.6) : 0;
  }
  return {squash: [sxz, sy, sxz], tremble};
}

// Shaking itself like a wet dog from `at`: the body twists back and forth `turns` times about its long axis, hard at
// first and dying out over `frames`; head and tail follow a moment late. Returns {twist, lag, squash}: twist for the
// body, lag for the head and the tail (radians), squash [sx, sy, sz]. Shakes are fast: draw them on ones.
export function shake(frame, {at = 0, frames = 18, turns = 3.5, amount = 0.3} = {}) {
  const t = frame - at;
  if (t < 0 || t > frames) return {twist: 0, lag: 0, squash: [1, 1, 1]};
  const u = t / frames;
  const env = Math.min(1, u * 6) * Math.pow(1 - u, 1.3);
  const phase = Math.PI * 2 * turns * u;
  return {
    twist: amount * env * Math.sin(phase),
    lag: amount * 1.4 * env * Math.sin(phase - 1.1),
    squash: stretch(1 - 0.08 * env * Math.abs(Math.sin(phase))),
  };
}

// Eyes closing and opening: 0 open … 1 closed, for blinks starting at each frame of `at`.
export function blink(frame, at = [], frames = 6) {
  let v = 0;
  for (const a of at) {
    const t = frame - a;
    if (t >= 0 && t < frames) v = Math.max(v, Math.sin(Math.PI * (t + 1) / (frames + 1)));
  }
  return v;
}

// Values between keys [[frame, value], …], eased in and out, held before the first key and after the last.
// A value is a number, an array of numbers, or an object of those (a camera: {position, target, fov}).
const mixValue = (a, b, t) => {
  if (typeof a === 'number') return lerp(a, b, t);
  if (Array.isArray(a)) return a.map((v, i) => mixValue(v, b[i], t));
  return Object.fromEntries(Object.keys(a).map((k) => [k, mixValue(a[k], b[k], t)]));
};
export function keyframes(frame, keys, ease = easeInOut) {
  if (frame <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f1, v1] = keys[i];
    if (frame < f1) {
      const [f0, v0] = keys[i - 1];
      return mixValue(v0, v1, ease((frame - f0) / (f1 - f0)));
    }
  }
  return keys[keys.length - 1][1];
}
