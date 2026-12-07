// Motion for neon: every helper is a pure function of the frame number, so a frame comes out the same in any tab.
import * as THREE from 'three';
import {random} from 'invokard-studio';
import {noise2} from '../shared.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

// How far a tube has drawn itself: 0 before `start`, 1 after start + duration, eased in between.
export const drawOn = (frame, start, duration, ease = easeInOut) => ease(clamp01((frame - start) / duration));

// Striking a tube: 0 before `start`, a few uneven flashes for `duration` frames, then 1 for good.
// The first frame is always a full flash (the arc strikes); the gaps get rarer as the gas warms up.
export const flicker = (frame, seed = 'neon', start = 0, duration = 18) => {
  const f = Math.floor(frame - start);
  if (f < 0) return 0;
  if (f >= duration) return 1;
  if (f === 0) return 1;
  const t = f / duration;
  const r = random(`${seed}:flicker:${f}`);
  const lit = r < 0.25 + 0.75 * t * t;                    // more and more frames lit
  if (!lit) return 0.04 * random(`${seed}:ember:${f}`);   // a faint ember between flashes
  return 0.55 + 0.45 * random(`${seed}:level:${f}`);
};

// A failing supply: 1 before `start`, then flashes that get rarer and weaker, and 0 from start + duration on.
export const blackout = (frame, seed = 'neon', start = 0, duration = 20) => {
  const f = Math.floor(frame - start);
  if (f < 0) return 1;
  if (f >= duration) return 0;
  const t = f / duration;
  if (random(`${seed}:out:${f}`) < 0.9 * (1 - t) ** 1.4) return 0.45 + 0.55 * random(`${seed}:outlevel:${f}`) * (1 - 0.5 * t);
  return 0.03 * random(`${seed}:outember:${f}`);
};

// A wave of light running out from x = origin at `speed` metres per frame, starting at `start`.
// waveAt gives the {origin, radius, width, color} that NeonTube and CityWindows take as `wave`;
// waveOn gives the strike (0..1) of a single element at x, so signs and letters catch the same wave.
export const waveAt = (frame, {start = 0, origin = 0, speed = 0.08, width = 0.08, color = '#ffffff'} = {}) =>
  ({origin, radius: Math.max(0, (frame - start) * speed), width, color});
export const waveOn = (frame, x, {start = 0, origin = 0, speed = 0.08, duration = 8, seed = 'wave'} = {}) =>
  flicker(frame, `${seed}:${Math.round(x * 1000)}`, start + Math.abs(x - origin) / speed, duration);

// The buzz of a running tube: about 1 ± amount, a slow wander plus a fine per-frame jitter.
export const hum = (frame, seed = 'neon', amount = 0.035) =>
  1 + amount * (noise2(frame * 0.09, 1.7, `${seed}:hum`) + 0.3 * (2 * random(`${seed}:hum:${frame}`) - 1));

// Letters striking one after another: letter i starts `stagger` frames after letter i - 1.
export const letterOn = (frame, index, {start = 0, stagger = 8, duration = 14, seed = 'letters'} = {}) =>
  flicker(frame, `${seed}:${index}`, start + index * stagger, duration);

// A colour that moves through `colors`, holding each for `hold` frames and blending for `blend` frames.
// Before `start` it is the first colour. Returns '#rrggbb' (blended in linear light, like real gas mixing).
const ca = new THREE.Color(), cb = new THREE.Color();
export const colorShift = (frame, colors, {start = 0, hold = 30, blend = 20, loop = true} = {}) => {
  if (colors.length === 1 || frame <= start) return '#' + new THREE.Color(colors[0]).getHexString();
  const step = hold + blend;
  const f = frame - start;
  let i = Math.floor(f / step);
  const local = f - i * step;
  if (!loop && i >= colors.length - 1) return '#' + new THREE.Color(colors[colors.length - 1]).getHexString();
  const a = colors[i % colors.length], b = colors[(i + 1) % colors.length];
  const t = local < hold ? 0 : easeInOut((local - hold) / blend);
  ca.set(a); cb.set(b);
  return '#' + ca.lerp(cb, t).getHexString();
};
