// A catalogue of whole painted places, for a <WatercolorScene> in portrait (9:16): sky first, then the place from the back
// to the front, then a little life (birds, boats rocking, smoke). Each place leaves the upper part of the frame to the sky
// (room for a title) and keeps its silhouettes below y ≈ 600 of 1920.
//
//   const place = landscape('costa');      // costa · montaña · campo · ciudad · playa · lago
//   <WatercolorScene camera={place.camera} light={place.light} shadowBounds={place.shadowBounds} reserve={false} …>
//     <Landscape kind="costa" frame={frame} paint={[20, 150]} life={[180, 270]} sky="#7fa7d6" accent="#f0a35e" />
//   </WatercolorScene>
import React from 'react';
import * as THREE from 'three';
import {Birds, Wash, look, reveal, screenPoint, sub, sway} from './index.jsx';
import {
  Boat, Building, Forest, Hill, House, Lighthouse, Mountain, OliveTree, PalmTree, Sea, SunDisc, Tree, hillHeight,
} from './pieces.jsx';

const CAMERA = {position: [0, 4, 36], target: [0, 0.6, 0], fov: 24};
const LIGHT = [5, 7, 7];                  // from the right and the front: walls lit, shadows fall back and left
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const on = (hill) => (x, z) => [x, hillHeight([x, z], hill), z];

// ------------------------------------------------------------------ the places
// Each Scene gets: at(k, duration) — the reveal of a piece laid at k (0 = first, 1 = last) of the painting time —, the
// frame, the accent colour, the sea colour and life — {t: 0..1 through the life window, seconds, rock(phase)}.

const Costa = ({at, accent, sea, life}) => {
  const hill = {position: [-3.2, 0.7, -8], radius: 5.2, height: 1.5, seed: 21};
  const cape = {position: [3.9, 0.35, -6], radius: 2.6, height: 0.8, seed: 22};
  const village = [
    [-4.4, -8.6, 0.34, 1.6, 2.6, 0.3], [-3.2, -10.2, 0.36, 1.7, 2.7, -0.2], [-2.0, -8.8, 0.34, 1.6, 2.6, 0.15],
    [-4.0, -6.4, 0.33, 1.5, 2.5, -0.3], [-2.7, -6.6, 0.32, 1.6, 2.6, 0.4], [-1.3, -7.2, 0.32, 1.5, 2.5, -0.1],
    [-3.4, -11.6, 0.42, 2.6, 3.4, 0.05],
  ];
  const at3 = on(hill);
  return (
    <>
      <Hill position={[-17, 0.9, -36]} radius={15} height={2.8} color="#b9bacb" reveal={at(0)} seed={23} />
      <Sea position={[3, 0, -10]} size={[80, 64]} color={sea} reveal={at(0.05, 40)} from={[10, 0, -30]} />
      <Hill {...hill} color="#cdc590" reveal={at(0.2)} />
      <Hill {...cape} color="#c9b98c" reveal={at(0.3)} />
      {village.map(([x, z, scale, wallHeight, ridge, rotation], i) => (
        <House key={i} position={at3(x, z)} scale={scale} wallHeight={wallHeight} ridge={ridge} rotation={rotation}
          wall="#f5f1e8" roof={i % 3 ? look.pigments.terracotta : '#d97a5e'} door="#6f8fb8" window="#6f8fb8" seed={40 + i * 3}
          reveal={at(0.38 + i * 0.05, 24)} />
      ))}
      <Lighthouse position={on(cape)(3.5, -6)} height={1.9} radius={0.3} stripe={accent} reveal={at(0.8, 26)} />
      {[[0.4, -1, 0.25, accent, true], [2.6, 2.6, -0.5, look.pigments.yellowOchre, false], [-1.6, 4.4, 0.9, look.pigments.burntSienna, false]]
        .map(([x, z, r, hull, sail], i) => (
        <Boat key={i} position={[x, 0, z]} rotation={r} roll={life.rock(i * 1.9)} scale={sail ? 0.7 : 0.85} sail={sail} hull={hull}
          seed={60 + i} reveal={at(0.86 + i * 0.05, 18)} />
      ))}
    </>
  );
};

const Montana = ({at, life}) => (
  <>
    <Mountain position={[6.5, 0, -36]} radius={7} height={3.6} color="#b2b7cb" snow={0.35} reveal={at(0)} seed={31} />
    <Mountain position={[-7, 0, -32]} radius={6.5} height={3.3} color="#a3aac3" snow={0.3} reveal={at(0.06)} seed={32} />
    <Mountain position={[0.5, 0, -24]} radius={5.5} height={2.3} color="#8f9ab6" snow={0.18} reveal={at(0.14)} seed={33} />
    <Hill position={[0, 0, 0]} radius={40} height={0.3} color="#b9cf8a" reveal={at(0.24, 40)} from={[-8, 0, -14]} seed={34} />
    <Forest position={[-1, 0, -11]} size={[17, 6]} count={18} reveal={at(0.36, 50)} seed={35} />
    <House position={[2.3, 0, -1.5]} scale={0.62} wall="#c9a27a" roof="#7d6a73" door={look.pigments.rawUmber} chimney seed={36}
      reveal={at(0.7, 26)} smoke={{time: life.seconds, amount: life.t, size: [1, 2.6], drift: 0.3, strength: 0.5}} />
    <Forest position={[-4.2, 0, 2.5]} size={[3, 2.5]} count={4} height={[1.6, 2.2]} reveal={at(0.8, 24)} seed={37} />
  </>
);

const Campo = ({at, life}) => {
  const rows = [[-12, 0.4], [-8.5, 0.42], [-5, 0.44], [-1.5, 0.47], [2, 0.5]];     // [z, size], back to front
  return (
    <>
      <Hill position={[-11, 0.6, -36]} radius={15} height={2} color="#b7bfd0" reveal={at(0)} seed={41} />
      <Hill position={[11, 0.4, -32]} radius={13} height={1.6} color="#c5c9d4" reveal={at(0.05)} seed={42} />
      <Hill position={[0, 0, 0]} radius={40} height={0.3} color="#dccf97" reveal={at(0.12, 40)} from={[-8, 0, -14]} seed={43} />
      <Hill position={[2.5, 0.9, -13]} radius={9} height={1.2} color="#cbc68c" reveal={at(0.2)} seed={44} />
      <House position={[-2.6, 0, -15]} scale={0.55} rotation={0.55} wall="#f4efe5" roof={look.pigments.terracotta} chimney seed={45}
        reveal={at(0.32, 26)}
        smoke={{time: life.seconds, amount: life.t, size: [1, 2.6], drift: 0.3, strength: 0.5}} />
      {rows.map(([z, size], r) => [-5, -3, -1, 1, 3, 5].map((x, c) => {
        const k = 0.42 + (r * 6 + c) * 0.017;
        return (
          <OliveTree key={`${r}-${c}`} position={[x + (r % 2) - 0.5, 0, z]} size={size} seed={50 + r * 6 + c} reveal={at(k, 20)} />
        );
      }))}
    </>
  );
};

const Ciudad = ({at, sea, life}) => {
  const far = [[-8, 2.2, 2.6, '#c3c6d3'], [-5.6, 1.8, 3.1, '#cfc7c9'], [-3.4, 2.2, 2.4, '#c6cbd6'], [-1.2, 2, 3.2, '#d1c9c4'],
    [1, 2.4, 2.7, '#c2c8d4'], [3.3, 1.9, 3.0, '#cec6c8'], [5.5, 2.2, 2.5, '#c6cad5'], [7.8, 2, 2.9, '#d0c8c3']];
  const near = [[-5.4, 1.7, 2.2, '#e7c9a0'], [-3.5, 1.6, 2.6, '#e3a98f'], [-1.6, 1.7, 2.0, '#eed9b5'], [0.3, 1.6, 2.5, '#dca7a4'],
    [2.2, 1.7, 2.2, '#e9c48d'], [4.1, 1.6, 2.7, '#d7b9a0'], [6, 1.7, 2.1, '#e6cfa8']];
  return (
    <>
      <Hill position={[0, 0, 0]} radius={40} height={0.3} color="#d8cfbb" reveal={at(0, 40)} from={[-8, 0, -14]} seed={61} />
      {far.map(([x, w, h, c], i) => (
        <Building key={`f${i}`} position={[x, 0, -16]} width={w} depth={1.6} height={h} color={c} cornice="#a9a3b2"
          window="#9aa6bf" seed={62 + i} reveal={at(0.08 + i * 0.03, 26)} />
      ))}
      {near.map(([x, w, h, c], i) => (
        <Building key={`n${i}`} position={[x, 0, -7]} width={w} depth={1.6} height={h} color={c} seed={80 + i}
          reveal={at(0.4 + i * 0.04, 26)} />
      ))}
      <Sea position={[0, 0.03, 4.5]} size={[40, 5]} color={sea} reveal={at(0.62, 30)} from={[-10, 0, 4]} seed={90} />
      {[-4.2, -1.4, 1.4, 4.2].map((x, i) => (
        <Tree key={i} position={[x, 0, 0.8]} trunk={0.5} crown={0.55} color={i % 2 ? look.pigments.sapGreen : look.pigments.hookersGreen} seed={91 + i}
          reveal={at(0.74 + i * 0.04, 20)} />
      ))}
      <Boat position={[1.8, 0.03, 4.6]} rotation={-0.15} roll={life.rock(0)} scale={0.8} sail={false} hull={look.pigments.burntSienna}
        seed={95} reveal={at(0.92, 18)} />
    </>
  );
};

const Playa = ({at, sea, life}) => {
  const sand = {position: [0, 0.25, 9], radius: 14, height: 0.6, seed: 71};
  const ground = on(sand);
  return (
    <>
      <Sea position={[0, 0, -20]} size={[90, 56]} color={sea} reveal={at(0, 44)} from={[-14, 0, -40]} />
      <Hill position={[10, 0.3, -36]} radius={6} height={1.4} color="#aebbcc" reveal={at(0.12)} seed={72} />
      <Hill {...sand} color="#efdcab" reveal={at(0.24, 40)} from={[-8, 0.25, 4]} granulation={0.8} />
      <Boat position={[2.4, 0, -9]} rotation={0.3} roll={life.rock(0)} scale={1.3} seed={73} reveal={at(0.5, 22)} />
      {[[-3.0, 4.2, 3.2, 0.7], [-1.6, 6.4, 2.6, -0.4], [3.2, 5.2, 3, -0.65]].map(([x, z, h, lean], i) => (
        <PalmTree key={i} position={ground(x, z)} height={h} lean={lean} seed={74 + i} reveal={at(0.62 + i * 0.1, 24)} />
      ))}
    </>
  );
};

const Lago = ({at, sea, life}) => (
  <>
    <Mountain position={[-6, 0, -34]} radius={7} height={3.4} color="#a8afc6" snow={0.28} reveal={at(0)} seed={81} />
    <Mountain position={[5.5, 0, -31]} radius={7.5} height={3} color="#b3b8cc" snow={0.2} reveal={at(0.06)} seed={82} />
    <Hill position={[0, 0, 0]} radius={40} height={0.3} color="#a9c784" reveal={at(0.16, 40)} from={[-8, 0, -14]} seed={83} />
    <Sea position={[0, 0.02, -2.5]} size={[12, 12]} round color={sea} reveal={at(0.28, 34)} from={[-5, 0, -6]} seed={84} />
    <Forest position={[-1, 0, -13]} size={[19, 4]} count={18} reveal={at(0.4, 44)} seed={85} />
    <Forest position={[-5.6, 0, 5.5]} size={[2.6, 3]} count={4} reveal={at(0.62, 30)} seed={86} />
    <Forest position={[5.6, 0, 6]} size={[2.6, 3]} count={4} reveal={at(0.7, 30)} seed={87} />
    <Boat position={[1, 0.02, -1.5]} rotation={-0.4} roll={life.rock(0)} scale={1} sail={false} hull={look.pigments.burntSienna} seed={88}
      reveal={at(0.9, 18)} />
  </>
);

// Every place: the camera and light it was composed for, and the uv point its sky blooms from (a first drop lands there).
export const LANDSCAPES = {
  costa: {Scene: Costa, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
  'montaña': {Scene: Montana, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
  campo: {Scene: Campo, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
  ciudad: {Scene: Ciudad, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
  playa: {Scene: Playa, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
  lago: {Scene: Lago, camera: CAMERA, light: LIGHT, shadowBounds: 16, drop: [0.3, 0.62]},
};
const ALIASES = {montana: 'montaña', 'campo con olivos': 'campo', olivos: 'campo', 'lago con bosque': 'lago', bosque: 'lago'};

// The catalogue entry for a name, forgiving capitals, spaces and missing accents ('Montana', ' lago con bosque').
export const landscape = (name) => {
  const plain = String(name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const bare = plain.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const key = LANDSCAPES[plain] ? plain : ALIASES[bare] || Object.keys(LANDSCAPES).find((k) =>
    k.normalize('NFD').replace(/[̀-ͯ]/g, '') === bare);
  if (!key) throw new Error(`Unknown landscape "${name}". Choose one of: ${Object.keys(LANDSCAPES).join(', ')}.`);
  return {name: key, ...LANDSCAPES[key]};
};

// The whole place: sky (with a bloom of the accent colour), sun, the place, and life.
//   paint [start, end]: frames over which it paints itself (the sky takes the first 60); life [start, end]: birds cross,
//   smoke rises (boats rock all along, gently). sky, accent: pigments (#RRGGBB). aspect: width / height of the frame.
export function Landscape({kind, frame, paint = [20, 150], life = [180, 270], sky = '#7fa7d6', accent = '#f0a35e',
  aspect = 9 / 16, seed = 0}) {
  const place = landscape(kind);
  const [a, b] = paint;
  const at = (k, duration = 30) => reveal(frame, a + 30 + k * (b - a - 30 - duration), duration);
  const t = clamp01((frame - life[0]) / (life[1] - life[0]));
  const lifeState = {t, seconds: frame / 30, rock: (phase) => sway(frame, {period: 84, amplitude: 0.035, phase})};
  const sea = mixHex(sky, '#6f9cc4', 0.45);
  const birds = t > 0 && t < 1 ? [0, 1, 2].map((i) => [1.08 - t * 1.3 + i * 0.07, 0.6 + i * 0.018 + 0.008 * Math.sin(t * 8 + i),
    40 - i * 5, Math.sin(frame / 3.4 + i * 1.9)]) : [];
  return (
    <>
      <Wash colors={[sky, mixHex(sky, look.paperColor, 0.5), mixHex(look.paperColor, '#fbecd2', 0.6)]} reveal={reveal(frame, a, 60)}
        from={place.drop} area={[0.02, 0.38, 0.98, 0.94]} clouds={0.45} splatter={1} seed={seed}
        cloudBleed={sub(frame, a + 10, a + 70)}
        bloom={{colors: [sky, mixHex(accent, look.paperColor, 0.45), accent], from: [0.74, 0.5], soft: 0.45,
          reveal: reveal(frame, a + 14, 56)}} />
      <SunDisc position={screenPoint(place.camera, aspect, [0.76, 0.6], 80)} radius={2.3} color={mixHex(accent, '#f6cf6a', 0.5)}
        reveal={reveal(frame, a + 30, 24)} />
      <place.Scene at={at} frame={frame} accent={accent} sea={sea} life={lifeState} />
      <Birds birds={birds} />
    </>
  );
}
