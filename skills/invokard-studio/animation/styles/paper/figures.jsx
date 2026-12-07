// Paper figures: layered cards glued on top of each other, like the cut-out people of a pop-up book. A foot soldier,
// an archer (both facing +z, the reader) and a knight on a horse (in profile, facing +x). Size 1 is about one unit
// tall; the origin is on the ground under the feet. Every pose is a prop, so the scene drives it from the frame.
import React from 'react';
import * as THREE from 'three';
import {PaperBox, PaperCard, PaperBanner} from './pieces.jsx';
import {circle, rect} from './shapes.js';
import {stripes} from './textures.js';
import {PALETTE} from './palette.js';

const darker = (c, k = 0.78) => new THREE.Color(c).multiplyScalar(k).getStyle();
const lerp = (a, b, t) => a + (b - a) * t;
const ellipse = (rx, ry, {x = 0, y = 0, n = 32} = {}) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
});

export const TEAMS = {
  red: {color: PALETTE.red, trim: PALETTE.ochre, shield: PALETTE.paper, emblem: PALETTE.red},
  blue: {color: '#3D6697', trim: PALETTE.ochre, shield: '#3D6697', emblem: PALETTE.ochre},
};
const SKIN = '#E9BE92', STEEL = '#AEB4B6', LEGS = '#4D3D35';

// An arm: a strip from the shoulder (origin) hanging down `length`, turned by `angle` (radians, 0 = down).
const Arm = ({angle = 0, length = 0.3, color, hand = SKIN, z = 0, seed = 1, children}) => (
  <group rotation-z={angle} position-z={z}>
    <PaperCard points={[[-0.035, 0.02], [0.035, 0.02], [0.03, -length], [-0.03, -length]]} thickness={0.025} color={color} seed={seed} />
    <PaperCard points={circle(0.04, {y: -length - 0.01, n: 12})} thickness={0.022} color={hand} seed={seed + 1} position-z={0.004} castShadow={false} />
    <group position-y={-length - 0.01}>{children}</group>
  </group>
);

// A foot figure facing +z. weapon: 'spear' | 'sword' | 'bow' | 'banner' | null; shield: a colour or null;
// headgear: 'helmet' | 'hood' | 'crown' | null. pose (0–1) is the weapon's action: spear lowered, sword raised,
// bow drawn, banner waved. The back of the tunic is plain (back print), so a figure that turns over reads right.
export const PaperFigure = ({team = 'red', color, trim, shield, emblem, weapon = 'spear', headgear = 'helmet', pose = 0, size = 1,
  skin = SKIN, flag, seed = 1, ...rest}) => {
  const T = TEAMS[team] || TEAMS.red;
  const c = color ?? T.color, tr = trim ?? T.trim, sh = shield === undefined ? T.shield : shield, em = emblem ?? T.emblem;
  const tunic = [[-0.2, 0.25], [0.2, 0.25], [0.16, 0.6], [0.1, 0.66], [-0.1, 0.66], [-0.16, 0.6]];
  const rightAngle = weapon === 'sword' ? lerp(-0.25, -2.6, pose) : weapon === 'bow' ? lerp(0.85, 1.3, pose) : weapon === 'banner' ? lerp(-0.5, -0.9, pose) : -0.15;
  return (
    <group {...rest}>
      <group scale={size}>
        {/* legs and boots */}
        {[-1, 1].map((s) => (
          <group key={s} position-x={s * 0.065}>
            <PaperCard points={rect(0.085, 0.32)} thickness={0.025} color={LEGS} seed={seed + s} />
            <PaperCard points={rect(0.11, 0.07, {x: s * 0.01})} thickness={0.03} color={PALETTE.ink} seed={seed + s + 2} position-z={0.004} castShadow={false} />
          </group>
        ))}
        {/* tunic, hem, belt and emblem */}
        <PaperCard points={tunic} thickness={0.035} color={c} back={darker(c)} seed={seed + 4} position-z={0.01} />
        <PaperCard points={rect(0.4, 0.045, {y: 0.25})} thickness={0.01} color={tr} rough={0.003} seed={seed + 5} position-z={0.03} castShadow={false} />
        <PaperCard points={rect(0.31, 0.035, {y: 0.42})} thickness={0.01} color={'#5A3A26'} rough={0.003} seed={seed + 6} position-z={0.03} castShadow={false} />
        {!sh && <PaperCard points={circle(0.055, {y: 0.54, n: 16})} thickness={0.01} color={tr} rough={0.002} seed={seed + 7} position-z={0.03} castShadow={false} />}
        {/* head, eyes and headgear */}
        {headgear === 'hood' && <PaperCard points={[[0.16, 0.64], ...Array.from({length: 13}, (_, i) => {
          const a = (i / 12) * Math.PI, peak = Math.max(0, 1 - Math.abs(a - Math.PI * 0.6) / 0.5);
          return [Math.cos(a) * 0.14, 0.78 + Math.sin(a) * (0.13 + 0.07 * peak)];
        }), [-0.16, 0.64]]} thickness={0.03} color={darker(c, 0.85)} seed={seed + 8} position-z={-0.005} />}
        <PaperCard points={circle(0.1, {y: 0.77, n: 24})} thickness={0.03} color={skin} seed={seed + 9} position-z={0.012} />
        {[-1, 1].map((s) => (
          <PaperCard key={'e' + s} points={circle(0.016, {x: s * 0.037, y: 0.765, n: 8})} thickness={0.006} color={PALETTE.ink} rough={0} seed={seed} position-z={0.03} castShadow={false} />
        ))}
        <PaperCard points={rect(0.05, 0.012, {y: 0.715})} thickness={0.006} color={darker(skin, 0.7)} rough={0} position-z={0.03} castShadow={false} />
        {headgear === 'helmet' && (
          <group position-z={0.03}>
            <PaperCard points={ellipse(0.115, 0.1, {y: 0.8, n: 24}).slice(0, 13)} thickness={0.02} color={STEEL} seed={seed + 10} />
            <PaperCard points={rect(0.3, 0.035, {y: 0.79})} thickness={0.02} color={darker(STEEL, 0.85)} seed={seed + 11} position-z={0.004} />
            <PaperCard points={rect(0.022, 0.09, {y: 0.71})} thickness={0.01} color={STEEL} rough={0} seed={seed + 12} position-z={0.008} castShadow={false} />
          </group>
        )}
        {headgear === 'crown' && <PaperCard points={[[-0.1, 0.83], [0.1, 0.83], [0.11, 0.93], [0.06, 0.88], [0, 0.95], [-0.06, 0.88], [-0.11, 0.93]]}
          thickness={0.02} color={PALETTE.ochre} seed={seed + 10} position-z={0.03} />}
        {/* right arm (screen left) with the weapon */}
        <group position={[-0.17, 0.62, 0.02]}>
          <Arm angle={rightAngle} color={c} z={0.02} seed={seed + 13}>
            {weapon === 'spear' && (
              <group rotation-z={-rightAngle - lerp(0, 0.3, pose)} position-z={0.02}>
                <PaperBox size={[0.024, 1.15, 0.024]} color={PALETTE.bark} position-y={0.22} />
                <PaperCard points={[[-0.035, 0.78], [0.035, 0.78], [0, 0.92]]} thickness={0.012} color={STEEL} rough={0} seed={seed + 14} />
              </group>
            )}
            {weapon === 'sword' && (
              <group rotation-z={Math.PI} position-z={0.02}>
                <PaperCard points={[[-0.022, 0.03], [0.022, 0.03], [0.018, 0.42], [0, 0.47], [-0.018, 0.42]]} thickness={0.012} color={STEEL} rough={0} seed={seed + 14} />
                <PaperCard points={rect(0.13, 0.025, {y: 0.02})} thickness={0.014} color={PALETTE.ochre} rough={0} seed={seed + 15} position-z={0.006} />
              </group>
            )}
            {weapon === 'banner' && (
              <group rotation-z={-rightAngle} position-z={0.03}>
                <PaperBanner width={0.42} height={0.24} pole={1.3} segments={4} color={flag ?? c} stripe={tr} amp={0.25 + 0.3 * pose} seed={seed} position-y={-0.35} />
              </group>
            )}
          </Arm>
        </group>
        {/* left arm (screen right): shield or bow */}
        <group position={[0.17, 0.62, 0.02]}>
          <Arm angle={weapon === 'bow' ? lerp(2.05, 2.3, pose) : 0.2} color={c} z={0.02} seed={seed + 16}>
            {weapon === 'bow' && (
              <group rotation-z={-lerp(2.05, 2.3, pose) + 0.25} position-z={0.03}>
                <PaperCard points={[...Array.from({length: 13}, (_, i) => { const a = -1.1 + (2.2 * i) / 12; return [Math.cos(a) * 0.26 - 0.2, Math.sin(a) * 0.3]; }),
                  ...Array.from({length: 13}, (_, i) => { const a = 1.1 - (2.2 * i) / 12; return [Math.cos(a) * 0.23 - 0.2, Math.sin(a) * 0.27]; })]}
                  thickness={0.02} color={PALETTE.bark} rough={0} seed={seed + 17} />
                <PaperBox size={[0.006, 0.54, 0.006]} color={PALETTE.paper} position={[-0.11 - 0.12 * pose, 0, 0]} castShadow={false} />
              </group>
            )}
          </Arm>
        </group>
        {sh && weapon !== 'bow' && (
          <group position={[0.15, 0.43, 0.075]}>
            <PaperCard points={circle(0.15, {n: 28})} thickness={0.025} color={darker(sh, 0.7)} seed={seed + 18} />
            <PaperCard points={circle(0.125, {n: 28})} thickness={0.012} color={sh} seed={seed + 19} position-z={0.016} />
            <PaperCard points={[[-0.022, -0.1], [0.022, -0.1], [0.022, -0.022], [0.1, -0.022], [0.1, 0.022], [0.022, 0.022], [0.022, 0.1], [-0.022, 0.1],
              [-0.022, 0.022], [-0.1, 0.022], [-0.1, -0.022], [-0.022, -0.022]]} thickness={0.008} color={em} rough={0.002} seed={seed + 20} position-z={0.026} castShadow={false} />
          </group>
        )}
      </group>
    </group>
  );
};

export const PaperSoldier = (props) => <PaperFigure weapon="spear" {...props} />;
export const PaperArcher = (props) => <PaperFigure weapon="bow" headgear="hood" shield={null} {...props} />;

// ------------------------------------------------------------------ horse and knight

// A leg of a horse: upper and lower card from the hip, the lower one bending back (knee) by `bend`.
const HorseLeg = ({at, swing = 0, bend = 0, color, z, seed}) => (
  <group position={[at[0], at[1], z]} rotation-z={swing}>
    <PaperCard points={[[-0.05, 0.03], [0.05, 0.03], [0.035, -0.26], [-0.035, -0.26]]} thickness={0.025} color={color} seed={seed} />
    <group position-y={-0.24} rotation-z={bend}>
      <PaperCard points={[[-0.03, 0.02], [0.03, 0.02], [0.028, -0.24], [-0.028, -0.24]]} thickness={0.022} color={color} seed={seed + 1} />
      <PaperCard points={rect(0.075, 0.05, {y: -0.27})} thickness={0.026} color={PALETTE.ink} seed={seed + 2} castShadow={false} />
    </group>
  </group>
);

// A horse in profile facing +x, standing on y = 0. gallop: the phase of its stride (radians; advance it with the
// distance run), run: 0 standing still – 1 full gallop. cloth: the colour of its caparison (or null).
export const PaperHorse = ({color = '#F1E6D2', mane = PALETTE.umbra, cloth = TEAMS.blue.color, trim = PALETTE.ochre, gallop = 0, run = 0, size = 1, seed = 1, ...rest}) => {
  const s = (k) => Math.sin(gallop + k);
  const legs = [
    {at: [0.28, 0.62], k: 0, z: 0.05, c: color}, {at: [-0.26, 0.6], k: 2.4, z: 0.05, c: color},
    {at: [0.24, 0.62], k: 1.0, z: -0.05, c: darker(color, 0.82)}, {at: [-0.3, 0.6], k: 3.4, z: -0.05, c: darker(color, 0.82)},
  ];
  const lift = run * 0.045 * Math.abs(Math.sin(gallop));
  const neck = 0.08 * run * Math.sin(gallop + 0.6);
  return (
    <group {...rest}>
      <group scale={size}>
        <group position-y={lift}>
          {legs.filter((l) => l.z < 0).map((l, i) => <HorseLeg key={'f' + i} at={l.at} z={l.z} swing={run * 0.55 * s(l.k)} bend={run * Math.max(0, 0.9 * s(l.k + 1.2))} color={l.c} seed={seed + i * 3} />)}
          {/* tail */}
          <group position={[-0.4, 0.74, -0.02]} rotation-z={0.5 + run * (0.5 + 0.15 * s(0.5))}>
            <PaperCard points={[[0, 0.03], [0.02, -0.04], [-0.06, -0.38], [-0.12, -0.36], [-0.05, -0.02]]} thickness={0.025} color={mane} seed={seed + 20} />
          </group>
          {/* body, neck and head */}
          <PaperCard points={ellipse(0.4, 0.17, {y: 0.68, n: 36})} thickness={0.05} color={color} seed={seed + 21} />
          <group position={[0.3, 0.74, 0]} rotation-z={neck}>
            <PaperCard points={[[-0.08, -0.06], [0.06, -0.08], [0.24, 0.24], [0.13, 0.3]]} thickness={0.045} color={color} seed={seed + 22} />
            <PaperCard points={[[-0.1, 0.0], [0.13, 0.3], [0.08, 0.33], [-0.12, 0.06]]} thickness={0.05} color={mane} seed={seed + 23} position-z={-0.004} />
            <group position={[0.18, 0.28, 0]}>
              <PaperCard points={[[-0.06, 0.06], [0.0, 0.08], [0.24, -0.06], [0.24, -0.13], [0.14, -0.14], [-0.04, -0.06]]} thickness={0.045} color={color} seed={seed + 24} />
              <PaperCard points={[[-0.04, 0.06], [-0.01, 0.15], [0.03, 0.06]]} thickness={0.03} color={color} seed={seed + 25} />
              <PaperCard points={circle(0.017, {x: 0.04, y: 0.01, n: 8})} thickness={0.008} color={PALETTE.ink} rough={0} position-z={0.028} castShadow={false} />
              <PaperCard points={rect(0.03, 0.02, {x: 0.21, y: -0.1})} thickness={0.008} color={darker(color, 0.6)} rough={0} position-z={0.028} castShadow={false} />
            </group>
          </group>
          {/* caparison */}
          {cloth && (
            <group position-z={0.035}>
              <PaperCard points={[[-0.42, 0.8], [0.36, 0.8], [0.4, 0.5], ...Array.from({length: 9}, (_, i) => { const x = 0.36 - (0.78 * i) / 8; return [x, 0.46 + (i % 2) * 0.05]; }), [-0.44, 0.5]]}
                thickness={0.02} color={cloth} print={stripes({colors: [cloth, darker(cloth, 0.86)], count: 6})} uvScale={2} seed={seed + 26} />
              <PaperCard points={rect(0.8, 0.04, {x: -0.03, y: 0.53})} thickness={0.01} color={trim} rough={0.003} position-z={0.014} seed={seed + 27} castShadow={false} />
            </group>
          )}
          {legs.filter((l) => l.z > 0).map((l, i) => <HorseLeg key={'n' + i} at={l.at} z={l.z + 0.02} swing={run * 0.55 * s(l.k)} bend={run * Math.max(0, 0.9 * s(l.k + 1.2))} color={l.c} seed={seed + 10 + i * 3} />)}
        </group>
      </group>
    </group>
  );
};

// A knight on a horse, in profile facing +x: great helm, lance with a pennant, a shield on the near side. lance: 0
// upright – 1 lowered for the charge. The rider rides with the horse (same gallop and run).
export const PaperKnight = ({team = 'blue', color, trim, horse = '#F1E6D2', gallop = 0, run = 0, lance = 1, size = 1, seed = 1, ...rest}) => {
  const T = TEAMS[team] || TEAMS.blue;
  const c = color ?? T.color, tr = trim ?? T.trim;
  const lift = run * 0.045 * Math.abs(Math.sin(gallop));
  const la = lerp(1.2, 0.08, lance);
  return (
    <group {...rest}>
      <group scale={size}>
        <PaperHorse color={horse} cloth={c} trim={tr} gallop={gallop} run={run} seed={seed} />
        <group position={[-0.02, 0.84 + lift, 0]}>
          {/* torso, helm and visor */}
          <PaperCard points={[[-0.12, 0], [0.12, 0], [0.1, 0.3], [-0.1, 0.3]]} thickness={0.04} color={c} seed={seed + 30} position-z={0.01} />
          <PaperCard points={rect(0.26, 0.04, {y: 0.02})} thickness={0.01} color={tr} rough={0} seed={seed + 31} position-z={0.033} castShadow={false} />
          <PaperCard points={[[-0.08, 0.3], [0.09, 0.3], [0.1, 0.48], [0.0, 0.53], [-0.09, 0.48]]} thickness={0.04} color={STEEL} seed={seed + 32} position-z={0.01} />
          <PaperCard points={rect(0.13, 0.02, {x: 0.035, y: 0.41})} thickness={0.008} color={PALETTE.ink} rough={0} position-z={0.034} castShadow={false} />
          <PaperCard points={[[-0.02, 0.52], [0.02, 0.52], [0.05, 0.66], [-0.07, 0.6]]} thickness={0.02} color={tr} seed={seed + 33} position-z={0.01} />
          {/* leg along the horse */}
          <PaperCard points={[[-0.05, 0.02], [0.07, 0.02], [0.07, -0.3], [0.0, -0.3]]} thickness={0.02} color={STEEL} seed={seed + 34} position-z={0.075} />
          {/* lance arm and lance */}
          <group position={[0.05, 0.24, 0.07]} rotation-z={la}>
            <PaperBox size={[1.5, 0.028, 0.028]} color={PALETTE.paper} position-x={0.55} />
            <PaperCard points={[[1.3, -0.02], [1.38, 0.0], [1.3, 0.02]]} thickness={0.01} color={STEEL} rough={0} seed={seed + 35} />
            <PaperCard points={[[1.08, 0.014], [1.3, 0.014], [1.1, 0.12], [1.18, 0.07]]} thickness={0.008} color={tr} rough={0.002} seed={seed + 36} castShadow={false} />
            <PaperCard points={[[0.15, -0.05], [0.25, -0.05], [0.25, 0.05], [0.15, 0.05]]} thickness={0.02} color={c} seed={seed + 37} position-z={0.02} />
          </group>
          {/* shield on the near side */}
          <group position={[-0.02, 0.1, 0.1]}>
            <PaperCard points={[[-0.12, 0.13], [0.12, 0.13], [0.12, -0.02], [0.0, -0.17], [-0.12, -0.02]]} thickness={0.025} color={darker(c, 0.7)} seed={seed + 38} />
            <PaperCard points={[[-0.1, 0.11], [0.1, 0.11], [0.1, -0.015], [0.0, -0.145], [-0.1, -0.015]]} thickness={0.012} color={c} seed={seed + 39} position-z={0.015} />
            <PaperCard points={[[-0.02, 0.11], [0.02, 0.11], [0.02, -0.12], [-0.02, -0.12]]} thickness={0.008} color={tr} rough={0} position-z={0.024} castShadow={false} />
          </group>
        </group>
      </group>
    </group>
  );
};
