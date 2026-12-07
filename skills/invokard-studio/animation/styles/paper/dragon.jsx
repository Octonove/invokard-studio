// A paper dragon in profile (facing +x, origin at the middle of its body): a body card with a gold belly glued on
// both sides, a neck of three hinged cards, a head with a jaw that opens, a tail of hinged cards, legs that tuck in for
// flight, and two wings folded into facets (pleated like folded paper: red on top, gold underneath). Every pose is a
// prop, so the scene drives it from the frame. Also: its fire breath (cards of flame) and a soft winged shadow.
import React from 'react';
import * as THREE from 'three';
import {useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {canvasTexture, seeded} from '../shared.js';
import {Billboard, PaperCard, Wire} from './pieces.jsx';
import {paperMaterial} from './material.js';
import {cachedGeometry, circle, flame, rect} from './shapes.js';
import {stripes} from './textures.js';
import {PALETTE} from './palette.js';

export const DRAGON = {color: '#B8312A', dark: '#82221D', gold: '#E2A93B', belly: '#EEC86C', under: '#D99A36', underDark: '#B67A26'};
// Height of the body origin above the feet when standing (legs = 1), in units of `size`.
export const DRAGON_FEET = 0.62;

const lerp = (a, b, t) => a + (b - a) * t;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// A smooth closed outline through control points (Catmull-Rom).
const smoothClosed = (pts, steps = 4) => {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  return out;
};

const TORSO = smoothClosed([[0.5, 0.04], [0.42, 0.2], [0.15, 0.27], [-0.2, 0.24], [-0.5, 0.12], [-0.6, 0.0], [-0.42, -0.16], [0, -0.23], [0.36, -0.17]]);
const BELLY = [[0.45, -0.02], [0.36, -0.13], [0, -0.19], [-0.38, -0.12], [-0.48, -0.02], [-0.3, -0.06], [0.0, -0.09], [0.3, -0.05]];
const SPINES = [[0.25, 0.24, 0.1], [0.08, 0.26, 0.12], [-0.1, 0.25, 0.11], [-0.28, 0.2, 0.09], [-0.44, 0.13, 0.07]];
const SKULL = [[-0.06, -0.07], [-0.04, 0.07], [0.08, 0.11], [0.2, 0.08], [0.36, 0.05], [0.43, 0.02], [0.43, -0.02], [0.3, -0.035], [0.12, -0.05]];

// ------------------------------------------------------------------ wings

// Wing outline in its own plane: s outward (span, local +z), c forward (chord, local +x). Open and folded poses.
const OPEN = {E: [0.55, 0.22], W: [1.05, 0.12], T: [[1.78, -0.15], [1.62, -0.62], [1.26, -0.92], [0.78, -1.0]], B: [0.04, -0.56]};
const SHUT = {E: [0.22, 0.12], W: [0.3, -0.18], T: [[0.36, -1.05], [0.3, -1.0], [0.24, -0.95], [0.17, -0.88]], B: [0.03, -0.5]};

const wingShape = (open) => {
  const E = lerp2(SHUT.E, OPEN.E, open), W = lerp2(SHUT.W, OPEN.W, open), B = lerp2(SHUT.B, OPEN.B, open);
  const T = OPEN.T.map((t, i) => lerp2(SHUT.T[i], t, open));
  const p = 0.05 + 0.1 * (1 - open);                                       // deeper pleats as it folds
  const v = (pt, h = 0) => [pt[1], h, pt[0]];
  const tips = T.map((t, i) => v(t, i % 2 ? -p : p));
  const edge = [...T, B];
  const mids = edge.slice(0, -1).map((t, i) => v(lerp2(lerp2(t, edge[i + 1], 0.5), W, 0.2), 0));
  const Bv = v(B, p * 0.4), Wv = v(W), Sv = [0, 0, 0], Ev = v(E);
  const facets = [];
  for (let i = 0; i < 4; i++) {
    const next = i < 3 ? tips[i + 1] : Bv;
    facets.push([Wv, tips[i], mids[i]], [Wv, mids[i], next]);
  }
  facets.push([Wv, Bv, Sv], [Sv, Ev, Wv]);
  return {facets, ribs: [[Sv, Ev], [Ev, Wv], ...tips.map((t) => [Wv, t])]};
};

const wingGeometry = (open) => cachedGeometry('dragonwing|' + open, () => {
  const {facets} = wingShape(open);
  const lists = [[], [], [], []];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  facets.forEach(([p, q, r], i) => {
    a.set(...p); b.set(...q); c.set(...r);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const top = n.y >= 0 ? [p, q, r] : [p, r, q];
    lists[i % 2].push(...top.flat());
    lists[2 + (i % 2)].push(...[top[0], top[2], top[1]].flat());
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lists.flat(), 3));
  let start = 0;
  lists.forEach((l, m) => { g.addGroup(start, l.length / 3, m); start += l.length / 3; });
  g.computeVertexNormals();
  return g;
});

const Wing = ({open, colors}) => {
  const q = Math.round(clamp01(open) * 40) / 40;
  const {ribs} = wingShape(q);
  const mats = [paperMaterial({color: colors.color}), paperMaterial({color: colors.dark}), paperMaterial({color: colors.under}), paperMaterial({color: colors.underDark})];
  return (
    <group>
      <mesh geometry={wingGeometry(q)} material={mats} castShadow receiveShadow />
      {ribs.map(([f, t], i) => <Wire key={i} from={f} to={t} radius={i < 2 ? 0.03 : 0.018} color={colors.gold} />)}
    </group>
  );
};

// ------------------------------------------------------------------ the dragon

const Segment = ({length, width, color, gold, spine = 0, seed}) => (
  <group>
    <PaperCard points={[[-0.05, -width / 2], [length, -width * 0.42], [length, width * 0.42], [-0.05, width / 2]]} thickness={0.07} color={color} seed={seed} />
    {[1, -1].map((s) => (
      <PaperCard key={s} points={[[-0.04, -width / 2 + 0.01], [length, -width * 0.42 + 0.01], [length, -width * 0.12], [-0.04, -width * 0.12]]} thickness={0.008} color={gold}
        rough={0.003} seed={seed + 2} position-z={s * 0.04} castShadow={false} />
    ))}
    {spine > 0 && <PaperCard points={[[length * 0.15, width * 0.4], [length * 0.75, width * 0.4], [length * 0.3, width * 0.4 + spine]]} thickness={0.03} color={gold} seed={seed + 3} />}
  </group>
);

const Leg = ({at, pose, z, color, lengths, legs, gold, seed}) => (
  <group position={[at[0], at[1], z]} rotation-z={pose[0]}>
    <PaperCard points={[[-0.08, 0.05], [0.08, 0.05], [0.05, -lengths[0]], [-0.04, -lengths[0]]]} thickness={0.05} color={color} seed={seed + 40} />
    <group position-y={-lengths[0] + 0.02} rotation-z={pose[1]}>
      <PaperCard points={[[-0.04, 0.02], [0.045, 0.02], [0.035, -lengths[1]], [-0.03, -lengths[1]]]} thickness={0.045} color={color} seed={seed + 41} />
      <group position-y={-lengths[1]} rotation-z={-(pose[0] + pose[1]) * clamp01(legs)}>
        <PaperCard points={[[-0.04, 0.01], [0.13, -0.005], [0.15, -0.045], [0.1, -0.035], [0.08, -0.05], [0.04, -0.04], [-0.05, -0.04]]} thickness={0.04} color={gold} seed={seed + 42} />
      </group>
    </group>
  </group>
);

// wing: wing angle about the body (radians, 0 = level, up is positive); open: 0 folded – 1 spread; neck / head: raise
// of the neck and the head (radians); jaw: 0 shut – 1 open; tail: phase of the tail's sway, tailAmp its size;
// legs: 0 tucked (flying) – 1 standing (feet DRAGON_FEET × size below the origin). mouth: something to put in the
// mouth, pointing +x (a <PaperBreath>).
export const PaperDragon = ({wing = 0, open = 1, neck = 0, head = 0, jaw = 0, tail = 0, tailAmp = 0.12, legs = 0, size = 1,
  colors = DRAGON, mouth = null, seed = 1, ...rest}) => {
  const C = {...DRAGON, ...colors};
  const neckA = [0.9, 0.25, -0.15].map((a) => a + neck / 3);
  const ja = -clamp01(jaw) * 0.75;
  const hinge = [0.04, -0.05], tip = [hinge[0] + Math.cos(ja) * 0.34 + Math.sin(ja) * 0.01, hinge[1] + Math.sin(ja) * 0.34 - Math.cos(ja) * 0.01];
  const mouthPts = [hinge, [0.42, -0.025], [+tip[0].toFixed(2), +tip[1].toFixed(2)]];
  const legPose = (tucked, standing) => tucked.map((t, i) => lerp(t, standing[i], clamp01(legs)));
  const hind = legPose([-1.25, 1.7], [0.35, -0.7]), fore = legPose([0.95, -1.7], [-0.2, 0.2]);
  return (
    <group {...rest}>
      <group scale={size}>
        {/* far side: wing and legs */}
        <group position={[0.12, 0.2, -0.06]} rotation-x={wing} scale-z={-1}><Wing open={open} colors={C} /></group>
        <Leg at={[-0.32, -0.08]} pose={hind} z={-0.07} color={C.dark} lengths={[0.28, 0.26]} legs={legs} gold={C.gold} seed={seed} />
        <Leg at={[0.3, -0.15]} pose={fore} z={-0.07} color={C.dark} lengths={[0.22, 0.22]} legs={legs} gold={C.gold} seed={seed} />
        {/* tail */}
        <group position={[-0.54, 0.04, 0]} rotation-z={Math.PI + 0.3}>
          {(() => {
            const chain = (i) => {
              if (i >= 7) return <PaperCard points={[[-0.02, 0], [0.1, 0.1], [0.24, 0], [0.1, -0.1]]} thickness={0.04} color={C.gold} seed={seed + 30} />;
              const w = lerp(0.17, 0.05, i / 6), a = (i < 3 ? 0.1 : -0.16) + tailAmp * Math.sin(tail - i * 0.75);
              return (
                <group rotation-z={a}>
                  <Segment length={0.19} width={w} color={C.color} gold={C.gold} spine={i < 5 ? 0.06 : 0} seed={seed + 20 + i} />
                  <group position-x={0.18}>{chain(i + 1)}</group>
                </group>
              );
            };
            return chain(0);
          })()}
        </group>
        {/* body, belly and spines */}
        <PaperCard points={TORSO} thickness={0.1} color={C.color} seed={seed + 1} />
        {[1, -1].map((s) => (
          <PaperCard key={s} points={BELLY} thickness={0.01} color={C.belly} print={stripes({colors: [C.belly, C.under], count: 9})} uvScale={1.2}
            rough={0.004} seed={seed + 2} position-z={s * 0.055} castShadow={false} />
        ))}
        {SPINES.map(([x, y, h], i) => (
          <PaperCard key={i} points={[[x - 0.07, y - 0.03], [x + 0.06, y - 0.03], [x - 0.02, y + h]]} thickness={0.03} color={C.gold} seed={seed + 3 + i} />
        ))}
        {/* neck and head */}
        <group position={[0.36, 0.12, 0]}>
          <group rotation-z={neckA[0]}>
            <Segment length={0.21} width={0.19} color={C.color} gold={C.gold} spine={0.07} seed={seed + 10} />
            <group position-x={0.2} rotation-z={neckA[1]}>
              <Segment length={0.2} width={0.17} color={C.color} gold={C.gold} spine={0.07} seed={seed + 11} />
              <group position-x={0.19} rotation-z={neckA[2]}>
                <Segment length={0.18} width={0.15} color={C.color} gold={C.gold} spine={0.06} seed={seed + 12} />
                <group position-x={0.17} rotation-z={-0.55 + head} scale={1.25}>
                  <PaperCard points={mouthPts} thickness={0.03} color={'#4A1512'} rough={0} seed={seed + 13} />
                  <PaperCard points={SKULL} thickness={0.07} color={C.color} seed={seed + 14} />
                  <group position={[hinge[0], hinge[1], 0]} rotation-z={ja}>
                    <PaperCard points={[[0, 0.01], [0.36, 0.02], [0.36, -0.02], [0.3, -0.05], [0.05, -0.065], [-0.04, -0.03]]} thickness={0.06} color={C.color} seed={seed + 15} />
                    {[0.14, 0.22, 0.3].map((x) => <PaperCard key={x} points={[[x - 0.018, 0.012], [x + 0.018, 0.014], [x, 0.05]]} thickness={0.02} color={PALETTE.paper} rough={0} seed={seed} />)}
                    {[1, -1].map((s) => <PaperCard key={s} points={[[0.04, -0.04], [0.34, -0.02], [0.3, -0.045], [0.06, -0.058]]} thickness={0.006} color={C.gold} rough={0} position-z={s * 0.032} castShadow={false} />)}
                  </group>
                  {[0.18, 0.26, 0.34].map((x) => <PaperCard key={x} points={[[x - 0.018, -0.03], [x + 0.018, -0.032], [x, -0.07]]} thickness={0.02} color={PALETTE.paper} rough={0} seed={seed} />)}
                  {[[0.02, 0.07, 0.3, 0.16], [-0.04, 0.03, 0.22, 0.1]].map(([x, y, L, H], i) => (
                    <PaperCard key={i} points={[[x - 0.02, y], [x + 0.08, y + 0.03], [x - L, y + H + 0.05], [x - L * 0.6, y + H * 0.5]]} thickness={0.035} color={C.gold} seed={seed + 16 + i}
                      position-z={i ? -0.03 : 0.01} />
                  ))}
                  {[1, -1].map((s) => (
                    <group key={s} position-z={s * 0.04} scale-z={s}>
                      <PaperCard points={circle(0.038, {x: 0.16, y: 0.045, n: 16})} thickness={0.01} color={'#F6D55C'} rough={0} seed={seed + 18} castShadow={false} />
                      <PaperCard points={rect(0.014, 0.058, {x: 0.163, y: 0.016})} thickness={0.008} color={PALETTE.ink} rough={0} position-z={0.008} castShadow={false} />
                      <PaperCard points={[[0.1, 0.085], [0.24, 0.07], [0.12, 0.11]]} thickness={0.008} color={C.dark} rough={0} position-z={0.008} castShadow={false} />
                      <PaperCard points={circle(0.012, {x: 0.39, y: 0.03, n: 8})} thickness={0.006} color={PALETTE.ink} rough={0} position-z={0.006} castShadow={false} />
                    </group>
                  ))}
                  <group position={[0.42, -0.03, 0]}>{mouth}</group>
                </group>
              </group>
            </group>
          </group>
        </group>
        {/* near side: legs and wing */}
        <Leg at={[-0.32, -0.08]} pose={hind} z={0.08} color={C.color} lengths={[0.28, 0.26]} legs={legs} gold={C.gold} seed={seed} />
        <Leg at={[0.3, -0.15]} pose={fore} z={0.08} color={C.color} lengths={[0.22, 0.22]} legs={legs} gold={C.gold} seed={seed} />
        <group position={[0.12, 0.2, 0.06]} rotation-x={-wing}><Wing open={open} colors={C} /></group>
      </group>
    </group>
  );
};

// The wing angle of a flapping flyer: `rate` beats a second, the wings at their lowest at frame `down` (and every beat
// from it), swinging `amp` radians around `base`.
export const flapAngle = (frame, {down = 0, rate = 1.7, amp = 0.65, base = 0.15, fps = 30} = {}) =>
  base - amp * Math.cos((2 * Math.PI * rate * (frame - down)) / fps);

// ------------------------------------------------------------------ fire breath

// Fire breath: cards of flame leaving the origin along +x every `every` frames from `from` to `until`, spreading,
// sagging (`droop`), growing and burning out after `life` frames. Put it in the dragon's mouth (mouth prop).
export const PaperBreath = ({from = 0, until = 20, every = 1, life = 14, speed = 5, spread = 0.2, droop = 1.5, size = 0.22, seed = 1}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cards = [];
  for (let b = from; b <= Math.min(frame, until); b += every) {
    const a = frame - b;
    if (a > life) continue;
    const k = Math.round((b - from) / every), r = seeded(`breath${seed}:${k}`), t = a / fps, u = a / life;
    const yaw = (r() - 0.5) * 2 * spread, pitch = (r() - 0.5) * 2 * spread, sp = speed * (0.8 + r() * 0.4);
    const pos = [sp * t * Math.cos(yaw) * Math.cos(pitch), sp * t * Math.sin(pitch) - droop * t * t, sp * t * Math.sin(yaw)];
    const grow = size * (0.35 + 2.2 * u) * (1 - smooth((u - 0.55) / 0.45));
    const color = [PALETTE.fire, PALETTE.fireLight, '#E2552B'][k % 3];
    cards.push(
      <group key={b} position={pos}>
        <Billboard>
          <group rotation-z={r() * 6.28 + a * 0.2} scale={grow}>
            <PaperCard points={flame(0.8, 1.3, {seed: k % 5})} thickness={0.05} color={color} emissive={color} glow={0.7} rough={0.01} seed={k % 5} castShadow={false} position-y={-0.6} />
          </group>
        </Billboard>
      </group>,
    );
  }
  return <group>{cards}</group>;
};

// ------------------------------------------------------------------ the shadow of something flying over

const shadowTexture = () => canvasTexture('paper:flyershadow', 256, 256, (ctx, w, h) => {
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath(); ctx.ellipse(128, 128, 62, 16, 0, 0, Math.PI * 2); ctx.fill();               // body, head to +x
  for (const s of [1, -1]) {
    ctx.beginPath(); ctx.moveTo(150, 128); ctx.lineTo(120, 128 + s * 108); ctx.lineTo(96, 128 + s * 84); ctx.lineTo(80, 128 + s * 96); ctx.lineTo(62, 128 + s * 64);
    ctx.lineTo(44, 128 + s * 66); ctx.lineTo(70, 128); ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(70, 124); ctx.lineTo(8, 128); ctx.lineTo(70, 132); ctx.fill();   // tail
}, {color: false});

// A soft winged shadow lying on the page (y = 0 of its parent), head toward +x: the shadow of a dragon passing over.
export const FlyingShadow = ({width = 4, opacity = 0.45, color = PALETTE.umbra, ...rest}) => {
  const material = cachedMaterial(color);
  material.opacity = opacity;
  return (
    <mesh geometry={cachedGeometry('plane1', () => new THREE.PlaneGeometry(1, 1))} material={material} visible={opacity > 0.005}
      rotation-x={-Math.PI / 2} scale={[width, width, 1]} renderOrder={2} {...rest} />
  );
};
const shadowMaterials = new Map();
const cachedMaterial = (color) => {
  if (!shadowMaterials.has(color)) shadowMaterials.set(color, new THREE.MeshBasicMaterial({color, alphaMap: shadowTexture(), transparent: true, depthWrite: false}));
  return shadowMaterials.get(color);
};
