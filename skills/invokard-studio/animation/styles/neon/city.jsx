// A neon city: a skyline drawn as one tube, windows that light up in sequence, and the shapes and characters that
// live in it (a pharmacy cross, a moon, a cat, a car with light trails). Units are metres on the sign; y = 0 is the
// street (the base of the skyline) and x = 0 its centre.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'invokard-studio';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seeded} from '../shared.js';
import {look} from './look.js';
import {NeonTube} from './parts.jsx';

const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ---------------------------------------------------------------- skyline
// The outline of a row of buildings as a single path from the street on the left to the street on the right.
// Roofs: 'flat', 'gable' (two slopes), 'stepped' (a set-back storey) and 'tower' (a set-back storey and an antenna).
// heights / widths / roofs fix those values per building; what is not given comes from the seed.
export function cityProfile({seed = 'city', count = 6, width = 2.4, height = [0.5, 1.5], heights, widths, roofs,
  kinds = ['flat', 'flat', 'gable', 'stepped', 'tower']} = {}) {
  const rnd = seeded(`${seed}:city`);
  const n = (heights || widths || roofs || {length: count}).length;
  const raw = widths || Array.from({length: n}, () => 0.7 + rnd() * 0.8);
  const sum = raw.reduce((a, b) => a + b, 0);
  const hs = heights || Array.from({length: n}, () => height[0] + rnd() * (height[1] - height[0]));
  const rs = roofs || Array.from({length: n}, () => kinds[Math.floor(rnd() * kinds.length)]);
  const points = [[-width / 2, 0]];
  const buildings = [];
  let x = -width / 2;
  for (let i = 0; i < n; i++) {
    const w = (raw[i] / sum) * width, a = x, b = x + w, h = hs[i], m = (a + b) / 2;
    let peak = h;
    points.push([a, h]);
    if (rs[i] === 'gable') { peak = h + w * 0.32; points.push([m, peak]); }
    if (rs[i] === 'stepped') {
      const s = w * 0.22, t = Math.min(0.12, w * 0.3);
      peak = h + t;
      points.push([a + s, h], [a + s, peak], [b - s, peak], [b - s, h]);
    }
    if (rs[i] === 'tower') {
      const s = w * 0.28, t = Math.min(0.16, w * 0.4);
      peak = h + t + Math.max(0.2, w * 0.7);
      points.push([a + s, h], [a + s, h + t], [m - 0.012, h + t], [m, peak], [m + 0.012, h + t], [b - s, h + t], [b - s, h]);
    }
    points.push([b, h]);
    buildings.push({x0: a, x1: b, height: h, roof: rs[i], peak});
    x = b;
  }
  points.push([width / 2, 0]);
  const clean = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6);
  // the height of the flat part of the roof at x (for walking on it)
  const roofAt = (px) => (buildings.find((b) => px >= b.x0 && px <= b.x1) || {height: 0}).height;
  return {points: clean, buildings, roofAt};
}

// A grid of windows on each facade. exclude: [[x0, y0, x1, y1], ...] areas kept free (for signs).
// lit: share of windows that exist at all (the rest stay dark). order: when each one lights, 0..1, shuffled.
export function cityWindows(buildings, {seed = 'city', size = [0.05, 0.065], gap = [0.04, 0.055], margin = 0.06,
  base = 0.14, top = 0.08, lit = 0.8, exclude = []} = {}) {
  const rnd = seeded(`${seed}:windows`);
  const out = [];
  for (const b of buildings) {
    const w = b.x1 - b.x0;
    const cols = Math.floor((w - 2 * margin + gap[0]) / (size[0] + gap[0]));
    const rows = Math.floor((b.height - base - top + gap[1]) / (size[1] + gap[1]));
    if (cols < 1 || rows < 1) continue;
    const left = (b.x0 + b.x1) / 2 - (cols * size[0] + (cols - 1) * gap[0]) / 2 + size[0] / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = left + c * (size[0] + gap[0]), y = base + size[1] / 2 + r * (size[1] + gap[1]);
        const keep = rnd() < lit, order = rnd(), tint = rnd();
        const hit = exclude.some(([x0, y0, x1, y1]) => x + size[0] / 2 > x0 && x - size[0] / 2 < x1 && y + size[1] / 2 > y0 && y - size[1] / 2 < y1);
        if (keep && !hit) out.push({x, y, w: size[0], h: size[1], order, tint});
      }
    }
  }
  return out;
}

const WINDOWS = {
  vertexShader: /* glsl */ `
    attribute vec3 aWin;
    varying vec3 vWin;
    varying vec2 vUv;
    void main() {
      vWin = aWin; vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uProgress, uOn, uIntensity, uFrame, uWarm;
    uniform vec4 uWave;
    uniform vec3 uColor, uTint;
    varying vec3 vWin;
    varying vec2 vUv;
    float h1(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
    void main() {
      float seq = clamp((uProgress - vWin.x * 0.96) / 0.04, 0.0, 1.0);
      float stutter = seq > 0.0 && seq < 1.0 ? step(0.4, h1(vWin.x * 733.0 + uFrame)) : 1.0;
      float lit = step(0.001, seq) * stutter * uOn;
      if (uWave.w > 0.5) lit *= smoothstep(uWave.y, uWave.y - uWave.z, abs(vWin.z - uWave.x));
      vec2 q = abs(vUv - 0.5) * 2.0;
      float pane = 1.0 - smoothstep(0.7, 1.0, max(q.x, q.y));
      float bars = mix(0.45, 1.0, smoothstep(0.03, 0.1, abs(vUv.x - 0.5)));
      vec3 c = mix(uColor, uTint, step(uWarm, h1(vWin.y * 311.0)));
      gl_FragColor = vec4(c * uIntensity * lit * pane * bars * (0.8 + 0.4 * (1.0 - vUv.y)), 1.0);
    }`,
};

// The windows of cityWindows as glowing panes on the sign. progress 0..1 runs the lighting sequence (each window
// stutters on in its turn); on dims them all (blackout); wave lights them by position like a NeonTube wave.
// warm: share of windows in `color`, the rest in `tint`.
export function CityWindows({windows, progress = 1, on = 1, wave = null, color = '#ffc56b', tint = '#cfe9ff', warm = 0.8,
  intensity = 1.7, z = 0.012}) {
  const frame = useCurrentFrame();
  const {geometry, material} = useMemo(() => {
    const parts = windows.map((w) => {
      const g = new THREE.PlaneGeometry(w.w, w.h).toNonIndexed();
      g.translate(w.x, w.y, z);
      const n = g.attributes.position.count;
      g.setAttribute('aWin', new THREE.BufferAttribute(new Float32Array(Array.from({length: n}, () => [w.order, w.tint, w.x]).flat()), 3));
      return g;
    });
    const m = new THREE.ShaderMaterial({...WINDOWS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {uProgress: {value: 0}, uOn: {value: 1}, uIntensity: {value: 1}, uFrame: {value: 0}, uWarm: {value: 0.8},
        uWave: {value: new THREE.Vector4()}, uColor: {value: new THREE.Color()}, uTint: {value: new THREE.Color()}}});
    return {geometry: parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry(), material: m};
  }, [windows, z]);
  const u = material.uniforms;
  u.uProgress.value = progress; u.uOn.value = on; u.uIntensity.value = intensity; u.uFrame.value = frame;
  u.uWarm.value = warm; u.uColor.value.set(color); u.uTint.value.set(tint);
  if (wave) u.uWave.value.set(wave.origin, wave.radius, wave.width || 0.08, 1); else u.uWave.value.set(0, 0, 0, 0);
  return <mesh geometry={geometry} material={material} />;
}

// ---------------------------------------------------------------- shapes
// A pharmacy cross of total size `size`, arms `arm` of it wide. Use with <NeonTube closed corners={...}>.
export const crossPoints = (size = 0.2, arm = 0.34) => {
  const s = size / 2, a = (size * arm) / 2;
  return [[-a, s], [a, s], [a, a], [s, a], [s, -a], [a, -a], [a, -s], [-a, -s], [-a, -a], [-s, -a], [-s, a], [-a, a]];
};

// A crescent moon: the part of a circle of `radius` left uncovered by a second circle shifted towards the upper left.
// phase 0..1: how much of the disc is lit (small = thin crescent). Closed outline; horns slightly rounded.
export const moonPoints = (radius = 0.4, phase = 0.4, steps = 36) => {
  const off = radius * (0.25 + 0.9 * (1 - phase));
  const c2 = [-off * 0.94, off * 0.34], r2 = radius * 0.96;
  const outer = [], inner = [];
  for (let i = 0; i < 720; i++) {
    const t = (i / 720) * Math.PI * 2;
    const p = [radius * Math.cos(t), radius * Math.sin(t)];
    outer.push(Math.hypot(p[0] - c2[0], p[1] - c2[1]) > r2 ? p : null);
    const q = [c2[0] + r2 * Math.cos(t), c2[1] + r2 * Math.sin(t)];
    inner.push(Math.hypot(q[0], q[1]) < radius ? q : null);
  }
  const arc = (list) => {                              // the run of kept points, in order, across the wrap
    const start = list.findIndex((p, i) => p && !list[(i + list.length - 1) % list.length]);
    const run = [];
    for (let k = 0; k < list.length; k++) { const p = list[(start + k) % list.length]; if (!p) break; run.push(p); }
    return run;
  };
  const pick = (run, n) => Array.from({length: n}, (_, k) => run[Math.round(2 + ((run.length - 5) * k) / (n - 1))]);
  const o = pick(arc(outer), steps);
  let inn = pick(arc(inner), Math.round(steps * 0.8));
  const last = o[o.length - 1];
  if (Math.hypot(inn[0][0] - last[0], inn[0][1] - last[1]) > Math.hypot(inn[inn.length - 1][0] - last[0], inn[inn.length - 1][1] - last[1])) inn = inn.reverse();
  return [...o, ...inn];
};

// ---------------------------------------------------------------- the cat
// Side view, facing +x, feet at y = 0, body 1 long before scaling by `size` (metres).
const CAT = {
  body: [[-0.42, 0.3], [0.3, 0.3], [0.42, 0.42], [0.5, 0.56], [0.62, 0.58], [0.68, 0.68], [0.67, 0.8], [0.66, 0.96],
    [0.58, 0.86], [0.47, 0.86], [0.39, 0.96], [0.37, 0.8], [0.35, 0.66], [0.24, 0.6], [-0.3, 0.6], [-0.48, 0.52], [-0.5, 0.38]],
  tail: [[0, 0], [-0.13, 0.05], [-0.22, 0.18], [-0.21, 0.33], [-0.13, 0.4]],
  tailAt: [-0.48, 0.5],
  leg: [[0, 0], [0.01, -0.15], [0.035, -0.3]],
  hips: [[0.3, 0.32, 0], [0.2, 0.32, Math.PI], [-0.3, 0.32, Math.PI], [-0.4, 0.32, 0]],   // x, y, gait phase
  eyes: [[0.44, 0.71], [0.6, 0.71]],
};
const scaled = (pts, s) => pts.map(([x, y]) => [x * s, y * s]);

// A cat in tubes. walk: gait phase in cycles (animate it while the cat moves); stride: leg swing 0..1; jump 0..1:
// legs stretched fore and aft; tail: sway phase in cycles. eyes 0..1 light the eyes on their own (they stay on when
// `on` is 0, which is the point); blink 0..1 closes them. facing -1 mirrors it. reveal 0 hides the glass.
export function NeonCat({position = [0, 0, 0], size = 0.42, facing = 1, walk = 0, stride = 1, jump = 0, tail = 0, tilt = 0,
  color = look.colors.violet, on = 1, reveal = 1, glass = true, eyes = 1, eyeColor = '#c8ff4a', blink = 0, radius = 0.011,
  z = 0.1, intensity, lights = true}) {
  const common = {radius, color, on, reveal, glass, mount: false, intensity, spark: false};
  const body = useMemo(() => scaled(CAT.body, size), [size]);
  const tailPts = useMemo(() => scaled(CAT.tail, size), [size]);
  const leg = useMemo(() => scaled(CAT.leg, size), [size]);
  const swing = 0.42 * stride;
  const eye = new THREE.Color(eyeColor).multiplyScalar(5 * eyes);
  return (
    <group position={[position[0], position[1], (position[2] || 0) + z]} scale={[facing, 1, 1]} rotation={[0, 0, tilt * facing]}>
      <NeonTube points={body} closed corners={0.012} {...common} lights={lights} spill={0.7} />
      <group position={[CAT.tailAt[0] * size, CAT.tailAt[1] * size, 0]} rotation={[0, 0, 0.18 * Math.sin(tail * 2 * Math.PI)]}>
        <NeonTube points={tailPts} {...common} lights={false} />
      </group>
      {CAT.hips.map(([x, y, phase], k) => {
        const front = x > 0;
        const a = swing * Math.sin(walk * 2 * Math.PI + phase) * (1 - jump) + (front ? 0.9 : -0.9) * jump;
        return (
          <group key={k} position={[x * size, y * size, k % 2 ? -0.004 : 0]} rotation={[0, 0, a]}>
            <NeonTube points={leg} {...common} lights={false} />
          </group>
        );
      })}
      {CAT.eyes.map(([x, y], k) => (
        <mesh key={k} visible={eyes > 0} position={[x * size, y * size, 0.012]} scale={[0.03 * size, 0.02 * size * Math.max(0.08, 1 - blink), 0.01]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshBasicMaterial color={eye} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- the car
// Side view, 1 long before scaling, wheels on y = 0.
const CAR = {
  body: [[-0.5, 0.13], [-0.5, 0.27], [-0.3, 0.31], [-0.17, 0.47], [0.13, 0.47], [0.27, 0.31], [0.48, 0.28], [0.5, 0.13]],
  glass: [[-0.13, 0.33], [-0.1, 0.42], [0.1, 0.42], [0.19, 0.33]],
  wheel: Array.from({length: 16}, (_, i) => [0.1 * Math.cos((i / 16) * Math.PI * 2), 0.1 + 0.1 * Math.sin((i / 16) * Math.PI * 2)]),
};

// A car driving along `road` [x from, x to] at height y (its wheels) and depth z, `at` 0..1 of the way.
// Its head and tail lights leave trails `trail` metres long behind it (long-exposure streaks). Unmounted: it is
// meant to stand on a ledge or a street in front of the sign.
export function NeonCar({road = [-2, 2], at = 0, y = 0, z = 0.6, size = 0.5, color = look.colors.cyan, on = 1,
  headColor = '#fff1c9', tailColor = '#ff2a3a', trail = 0.8, trailOn = 1, radius = 0.009}) {
  const dir = Math.sign(road[1] - road[0]) || 1;
  const length = Math.abs(road[1] - road[0]);
  const x = road[0] + (road[1] - road[0]) * clamp01(at);
  const parts = useMemo(() => ({body: scaled(CAR.body, size), glass: scaled(CAR.glass, size), wheel: scaled(CAR.wheel, size)}), [size]);
  const common = {radius, color, on, mount: false, spark: false};
  const streak = (ax, h, c, dz) => {
    const reveal = clamp01(Math.abs(ax - road[0]) / length);
    return (
      <NeonTube points={[[road[0], y + h * size, z + dz], [road[1], y + h * size, z + dz]]} radius={radius * 0.8}
        color={c} reveal={reveal > 0 && reveal < 1 && on * trailOn > 0 ? reveal : 0} tail={trail / length} glass={false} on={on * trailOn}
        mount={false} lights={false} spark={false} />
    );
  };
  const lamp = (c) => new THREE.Color(c).multiplyScalar(6 * on);
  return (
    <group>
      <group position={[x, y, z]} scale={[dir, 1, 1]}>
        <NeonTube points={parts.body} {...common} spill={0.8} />
        <NeonTube points={parts.glass} {...common} lights={false} />
        {[-0.3, 0.3].map((wx) => (
          <NeonTube key={wx} points={parts.wheel} closed position={[wx * size, 0, 0]} {...common} lights={false} />
        ))}
        <mesh position={[0.5 * size, 0.21 * size, 0.01]}><sphereGeometry args={[radius * 1.8, 12, 8]} /><meshBasicMaterial color={lamp(headColor)} /></mesh>
        <mesh position={[-0.5 * size, 0.24 * size, 0.01]}><sphereGeometry args={[radius * 1.6, 12, 8]} /><meshBasicMaterial color={lamp(tailColor)} /></mesh>
      </group>
      {streak(x + dir * 0.5 * size, 0.21, headColor, 0.012)}
      {streak(x - dir * 0.5 * size, 0.24, tailColor, -0.012)}
    </group>
  );
}
