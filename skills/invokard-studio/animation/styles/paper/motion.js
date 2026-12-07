// Motion of the paper style. Every helper is a pure function of the frame number (and its options): call it with
// useCurrentFrame() and the same frame always gives the same pose.
import {Easing, spring} from 'invokard-studio';
import {noise2} from '../shared.js';

export const POP = {damping: 13, stiffness: 170, mass: 1};                  // a short bounce (~12 %), still in ~0.6 s

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const inOut = Easing.inOut(Easing.cubic);

// Hinge of a pop-up piece: 0 lying flat on the page, 1 standing. A spring from `at` (with a small overshoot past 1,
// which PopUp shows as a lean forward on the front edge) and, from `foldAt`, an eased fold back to flat over
// `foldFrames`. Paper pieces fold flat at the end of a book; nothing ever scales in.
export const popUp = (frame, {at = 0, foldAt = null, foldFrames = 16, config = POP, fps = 30} = {}) => {
  const up = frame < at ? 0 : spring({frame: frame - at, fps, config});
  if (foldAt == null || frame < foldAt) return up;
  return up * (1 - inOut(clamp01((frame - foldAt) / foldFrames)));
};

// The frame a piece should start rising, from how far it is: near pieces first. `value` is any depth measure
// (distance to camera, or z on the page); near → start, far → end.
export const depthStagger = (value, {near = 0, far = 10, start = 10, end = 70} = {}) =>
  start + (end - start) * clamp01((value - near) / (far - near));

// A smooth wandering value in about [-amp, amp] (noise, not a sine): flags, hanging cards, paper settling.
export const flutter = (frame, {amp = 1, speed = 1, seed = 0} = {}) =>
  amp * (noise2(frame * 0.045 * speed, 0.3, seed) * 1.1 + noise2(frame * 0.13 * speed, 4.7, seed) * 0.45);

// A damped wobble after `at` (a card that has just landed, a piece that was hit). 0 before `at`.
export const settle = (frame, at, {amp = 0.12, freq = 0.55, decay = 7} = {}) =>
  frame < at ? 0 : amp * Math.exp(-(frame - at) / decay) * Math.sin((frame - at) * freq);

// A boat on paper waves: {y, roll, pitch}.
export const bob = (frame, {amp = 0.05, roll = 0.08, period = 60, phase = 0} = {}) => {
  const a = ((frame + phase) / period) * Math.PI * 2;
  return {y: amp * Math.sin(a), roll: roll * Math.sin(a + 0.9), pitch: roll * 0.5 * Math.sin(a * 0.7 + 2.1)};
};

// A book: 0 closed, 1 open flat. Opens from `openAt` over `openFrames`; closes from `closeAt` over `closeFrames`.
export const bookOpen = (frame, {openAt = 0, openFrames = 30, closeAt = null, closeFrames = 30} = {}) => {
  let t = inOut(clamp01((frame - openAt) / openFrames));
  if (closeAt != null && frame >= closeAt) t *= 1 - inOut(clamp01((frame - closeAt) / closeFrames));
  return t;
};

// Folds everything flat before a book closes, by groups: `values` (one number per piece: its z on the page, its
// distance to the gutter…) are sorted and split into as many equal groups as `times`, the first group (smallest
// values, or largest with descending) folding at times[0]. Returns the foldAt of each piece, in the order given.
export const foldSchedule = (values, times, {descending = false} = {}) => {
  const order = values.map((v, i) => [v, i]).sort((a, b) => (descending ? b[0] - a[0] : a[0] - b[0]) || a[1] - b[1]);
  const out = new Array(values.length);
  order.forEach(([, i], k) => { out[i] = times[Math.min(times.length - 1, Math.floor((k * times.length) / Math.max(1, values.length)))]; });
  return out;
};

// A camera through keyframes [{frame, position, target, fov}] (sorted by frame): a Catmull-Rom curve through the
// positions and targets, so it never stops at a key unless two keys repeat the same pose. Before the first key and
// after the last it holds. Returns {position, target, fov} for <PaperScene camera>.
export const cameraPath = (frame, keys) => {
  const n = keys.length, last = keys[n - 1];
  if (frame <= keys[0].frame) return {position: keys[0].position, target: keys[0].target, fov: keys[0].fov ?? 30};
  if (frame >= last.frame) return {position: last.position, target: last.target, fov: last.fov ?? 30};
  let i = 0;
  while (keys[i + 1].frame <= frame) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = (frame - k1.frame) / (k2.frame - k1.frame);
  // Hermite with tangents scaled to each segment's duration, so uneven key spacing does not overshoot
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  const d = k2.frame - k1.frame;
  const tan = (a, b, fa, fb) => (fb > fa ? ((b - a) / (fb - fa)) * d : 0);
  const mix = (name, j) => {
    const p1 = k1[name][j], p2 = k2[name][j];
    const m1 = k0 === k1 ? 0 : tan(k0[name][j], p2, k0.frame, k2.frame), m2 = k3 === k2 ? 0 : tan(p1, k3[name][j], k1.frame, k3.frame);
    return h00 * p1 + h10 * m1 + h01 * p2 + h11 * m2;
  };
  const fov = (k1.fov ?? 30) + ((k2.fov ?? 30) - (k1.fov ?? 30)) * (u * u * (3 - 2 * u));
  return {position: [0, 1, 2].map((j) => mix('position', j)), target: [0, 1, 2].map((j) => mix('target', j)), fov};
};

// A slow camera move for <PaperScene camera>: orbit around `target` from yaw[0] to yaw[1] (degrees, 0 = looking along
// -z), pitch (degrees down) from pitch[0] to pitch[1], distance from distance[0] to distance[1], eased in and out
// between frames `from` and `to`, at rest before and after.
export const orbitCamera = (frame, {target = [0, 0, 0], yaw = [0, 0], pitch = [45, 45], distance = [20, 20], fov = 30,
  from = 0, to = 210} = {}) => {
  const u = Easing.inOut(Easing.sin)(clamp01((frame - from) / Math.max(1, to - from)));
  const lerp = ([a, b]) => a + (b - a) * u;
  const ya = (lerp(yaw) * Math.PI) / 180, pa = (lerp(pitch) * Math.PI) / 180, d = lerp(distance);
  return {
    position: [target[0] + Math.sin(ya) * Math.cos(pa) * d, target[1] + Math.sin(pa) * d, target[2] + Math.cos(ya) * Math.cos(pa) * d],
    target, fov,
  };
};
