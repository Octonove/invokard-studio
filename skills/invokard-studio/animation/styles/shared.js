// Helpers the visual styles share (paper, clay, neon, watercolor…). Not a style: the styles are the folders next to
// this file, each imported as 'invokard-studio/styles/<folder>'. Everything here is a pure function of its arguments,
// so a frame comes out the same in any tab, in any order and on any machine.
import {useLayoutEffect, useMemo} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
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
