// Things that fly: a parabolic arc as a pure function of the frame, a component that carries its children along it,
// a paper arrow and a volley of arrows that stick in the page and sink back through it.
import React from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'invokard-studio';
import {PaperBox, PaperCard} from './pieces.jsx';
import {PALETTE} from './palette.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const X = new THREE.Vector3(1, 0, 0);

// A throw from `from` to `to` (world points), leaving at frame `at` and landing `frames` later, rising `height`
// above the straight line at the middle. Returns null before `at`, otherwise {position, direction (unit tangent),
// u (0–1 along the flight), landed}. Horizontal speed is constant, as in a real throw without air.
export const arc = (frame, {at = 0, frames = 30, from = [0, 0, 0], to = [1, 0, 0], height = 1} = {}) => {
  if (frame < at) return null;
  const u = clamp01((frame - at) / frames);
  const position = [0, 1, 2].map((j) => from[j] + (to[j] - from[j]) * u + (j === 1 ? 4 * height * u * (1 - u) : 0));
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1] + 4 * height * (1 - 2 * u), to[2] - from[2]).normalize();
  return {position, direction: d.toArray(), u, landed: frame - at >= frames};
};

// The rotation that points local +x along `direction` (for arrows, bolts, a dragon's flight).
export const aim = (direction) => new THREE.Quaternion().setFromUnitVectors(X, new THREE.Vector3(...direction).normalize());

// Carries its children along arc(): hidden before `at`; pointed along the flight when `aimed` (local +x forward);
// `spin` adds a tumble ([x, y, z] radians per frame). After landing: hidden, or held where it landed with `hold`.
export const Flight = ({at = 0, frames = 30, from, to, height = 1, aimed = false, spin = null, hold = false, children}) => {
  const frame = useCurrentFrame();
  const a = arc(frame, {at, frames, from, to, height});
  if (!a || (a.landed && !hold)) return null;
  const t = Math.min(frame - at, frames);
  return (
    <group position={a.position} quaternion={aimed ? aim(a.direction) : undefined}>
      <group rotation={spin ? spin.map((s) => s * t) : [0, 0, 0]}>{children}</group>
    </group>
  );
};

// A paper arrow along +x, its tip at the origin: a thin shaft, a cut-card head and two crossed fletchings.
export const PaperArrow = ({length = 0.6, color = PALETTE.bark, head = '#8E959A', fletch = PALETTE.paper, seed = 1}) => (
  <group>
    <PaperBox size={[length, 0.018, 0.018]} color={color} position-x={-length / 2} castShadow={false} />
    {[0, Math.PI / 2].map((r, i) => (
      <group key={i} rotation-x={r}>
        <PaperCard points={[[0.06, 0], [-0.05, 0.045], [-0.03, 0], [-0.05, -0.045]]} thickness={0.008} color={head} rough={0} seed={seed + i} castShadow={false} />
        <PaperCard points={[[-length + 0.14, 0], [-length + 0.02, 0.05], [-length - 0.02, 0.05], [-length + 0.02, 0], [-length - 0.02, -0.05], [-length + 0.02, -0.05]]}
          thickness={0.006} color={fletch} rough={0} seed={seed + 5 + i} castShadow={false} />
      </group>
    ))}
  </group>
);

// A volley: each shot {from, to, delay = 0, frames = 18, height = 0.8, vanish = false} leaves at `at + delay` and flies
// an arc. Shots that hit something (vanish) disappear on landing; the rest stick in the page at their landing angle,
// stay `linger` frames and sink back through it over `sink` frames.
export const Volley = ({at = 0, shots = [], linger = 24, sink = 10, length = 0.6, color, fletch, seed = 1}) => {
  const frame = useCurrentFrame();
  return (
    <group>
      {shots.map((s, i) => {
        const start = at + (s.delay ?? 0), frames = s.frames ?? 18;
        const a = arc(frame, {at: start, frames, from: s.from, to: s.to, height: s.height ?? 0.8});
        if (!a) return null;
        const after = frame - start - frames;
        if (a.landed && (s.vanish || after > linger + sink)) return null;
        const down = a.landed ? clamp01((after - linger) / sink) * length * 0.9 : 0;
        const dir = new THREE.Vector3(...a.direction);
        const p = new THREE.Vector3(...a.position).addScaledVector(dir, down + (a.landed ? 0.08 : 0));
        return (
          <group key={i} position={p.toArray()} quaternion={aim(a.direction)}>
            <PaperArrow length={length} color={color} fletch={fletch} seed={seed + i} />
          </group>
        );
      })}
    </group>
  );
};
