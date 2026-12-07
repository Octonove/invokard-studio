// Products of plasticine for adverts: a catalogue of things a shop sells, each made of clay parts, and ClayProduct,
// which shows one and can grow it from a ball. A product is a function of two colours, the brand colour (`color`, its
// main part) and an `accent`, that returns
//   {size: [width, height], pose: {position, rotation}, body: part, parts: [part, …]}
// size: its bounding width and height in units, for framing; pose: turns and lifts the whole product (optional).
// body: the main part, the one a ball of clay becomes. parts: the details, in the order they are added.
// part: {shape, color, position, rotation, scale, detail, free, …ClayBlob props (gloss, glow, marks, fingerprints,
// dents, roughness, castShadow)}. Positions in product units, base on y = 0, facing +z. free: true places the part
// outside the pose (a stand on the table under a tilted product).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {look} from './material.js';
import {easeBack} from './motion.js';
import {ClayBlob, Grounded} from './pieces.jsx';
import {morph, shapes} from './shapes.js';

const P = look.palette;
// Colours of things that are always the same (a cherry is red): the catalogue's own palette.
export const foods = {
  cherry: '#b3172b', chocolate: '#5b3322', coffee: '#3b2216', crust: '#d9a25e', wafer: '#d6a15a', cheese: '#f3c34a',
  tomato: '#c8392b', soil: '#4b3022', stem: '#4a7d2c', leaf: '#5c9a3a', meat: '#6e3b24', white: P.white, dark: '#2a2220',
};

const {lathe, tube, ball, box, disc, capsule, roof} = shapes;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const around = (n, r, y, z = 0, phase = 0) => Array.from({length: n}, (_, i) => {
  const a = phase + (i / n) * Math.PI * 2;
  return [Math.cos(a) * r, y + Math.sin(a) * r, z, a];
});

export const products = {
  // A cupcake: frosting swirl in the brand colour, a pleated paper cup in the accent, a cherry on top.
  cupcake: ({color, accent}) => ({
    size: [1.0, 1.5],
    body: {color, detail: 32, shape: lathe({
      profile: [[0, 0.02], [0.34, 0.02], [0.4, 0.1], [0.45, 0.5], [0.52, 0.57], [0.52, 0.67], [0.44, 0.77], [0.41, 0.85],
        [0.31, 0.95], [0.27, 1.03], [0.16, 1.12], [0.09, 1.18], [0.03, 1.22], [0, 1.23]],
      ripple: (a, t) => 1 + 0.07 * smooth(0.4, 0.5, t) * Math.cos(a + t * 42), seed: 21})},
    parts: [
      {color: accent, detail: 28, shape: lathe({profile: [[0, 0], [0.37, 0], [0.39, 0.03], [0.475, 0.5], [0.49, 0.53],
        [0.46, 0.53], [0.44, 0.45], [0, 0.4]], ripple: (a) => 1 + 0.035 * (Math.abs(Math.cos(a * 9)) - 0.5), seed: 22})},
      {color: foods.cherry, gloss: 0.5, fingerprints: 0.4, position: [0.02, 1.27, 0.03], shape: ball({radius: 0.12, seed: 23})},
      {color: foods.stem, detail: 10, position: [0.02, 1.36, 0.03], shape: tube({points: [[0, 0, 0], [0.03, 0.09, 0], [0.1, 0.15, 0]], radius: 0.016, seed: 24})},
    ],
  }),

  // A round cake in the brand colour with dripping icing in the accent, berries and a candle.
  cake: ({color, accent}) => ({
    size: [1.45, 1.2],
    body: {color, detail: 32, shape: lathe({profile: [[0, 0], [0.6, 0], [0.66, 0.04], [0.68, 0.3], [0.66, 0.6], [0.6, 0.64], [0, 0.64]], seed: 31})},
    parts: [
      {color: accent, detail: 36, shape: (d) => {      // icing: a cap whose rim drips down unevenly
        const a = Math.atan2(d.z, d.x), t = Math.acos(Math.max(-1, Math.min(1, -d.y))) / Math.PI;
        const drip = 0.05 + 0.2 * Math.pow(Math.max(0, Math.cos(a * 7 + 0.8 * Math.sin(a * 3))), 3);
        const key = [[0, 0, 0.6], [0.3, 0.63, 0.6], [0.42, 0.665, 0.6 - drip], [0.5, 0.71, 0.58 - drip], [0.62, 0.715, 0.66],
          [0.8, 0.66, 0.74], [1, 0, 0.75]];
        let i = 0;
        while (i < key.length - 2 && t > key[i + 1][0]) i++;
        const u = (t - key[i][0]) / (key[i + 1][0] - key[i][0]);
        const r = key[i][1] + (key[i + 1][1] - key[i][1]) * u, y = key[i][2] + (key[i + 1][2] - key[i][2]) * u;
        const rho = Math.hypot(d.x, d.z) || 1e-7;
        return [d.x / rho * r, y, d.z / rho * r];
      }},
      ...[[-0.3, 0.16], [0.08, 0.34], [0.34, 0.02], [-0.06, -0.3]].map(([x, z], i) => (
        {color: foods.cherry, gloss: 0.5, position: [x, 0.82, z], shape: ball({radius: 0.1, seed: 33 + i})})),
      {color: P.white, detail: 12, position: [0.0, 0.73, -0.05], shape: capsule({radius: 0.045, length: 0.28, base: true, seed: 37})},
      {color: P.yellow, glow: 0.9, detail: 10, castShadow: false, position: [0.0, 1.16, -0.05], shape: ball({radius: 0.045, squash: [1, 1.7, 1], seed: 38})},
    ],
  }),

  // A croissant lying on the table, its horns toward the camera.
  croissant: ({color, accent}) => {
    const R = [0.06, 0.12, 0.1, 0.18, 0.15, 0.24, 0.2, 0.29, 0.24, 0.29, 0.2, 0.24, 0.15, 0.18, 0.1, 0.12, 0.06];
    return {
      size: [1.7, 0.6],
      body: {color, gloss: 0.2, detail: 36, shape: tube({points: [[-0.75, 0.07, 0.28], [-0.56, 0.15, -0.04], [-0.3, 0.22, -0.2],
        [0, 0.25, -0.25], [0.3, 0.22, -0.2], [0.56, 0.15, -0.04], [0.75, 0.07, 0.28]], radius: R, width: R.map((r) => r * 0.85), seed: 41})},
      parts: [[-0.18, 0.47, -0.08], [0.06, 0.5, -0.12], [0.26, 0.45, -0.06]].map((p, i) => (
        {color: accent, detail: 8, position: p, rotation: [0.3, i, 0.2], shape: ball({radius: 0.05, squash: [1.6, 0.35, 0.9], seed: 42 + i})})),
    };
  },

  // A cup of coffee on a saucer: cup and handle in the brand colour, saucer in the accent, a wisp of steam.
  coffee: ({color, accent}) => ({
    size: [1.5, 1.35],
    pose: {rotation: [0, -0.5, 0]},
    body: {color, detail: 36, shape: lathe({profile: [[0, 0.07], [0.32, 0.07], [0.4, 0.12], [0.47, 0.4], [0.52, 0.74], [0.5, 0.79],
      [0.46, 0.77], [0.43, 0.5], [0.3, 0.46], [0, 0.45]], seed: 51})},
    parts: [
      {color: accent, detail: 32, shape: lathe({profile: [[0, 0], [0.5, 0], [0.7, 0.04], [0.75, 0.085], [0.71, 0.095], [0.5, 0.07], [0, 0.07]], seed: 52})},
      {color, detail: 20, shape: tube({points: [[0.46, 0.64, 0], [0.64, 0.66, 0], [0.74, 0.5, 0], [0.67, 0.31, 0], [0.45, 0.27, 0]], radius: 0.055, seed: 53})},
      {color: foods.coffee, gloss: 0.6, fingerprints: 0.2, marks: 0, position: [0, 0.69, 0], rotation: [-Math.PI / 2, 0, 0], shape: disc({radius: 0.445, thickness: 0.04, seed: 54})},
      {color: P.white, detail: 14, fingerprints: 0.4, position: [0, 0.86, 0], shape: tube({points: [[0.02, 0, 0], [-0.08, 0.13, 0], [0.06, 0.27, 0], [-0.02, 0.4, 0]],
        radius: [0.045, 0.04, 0.03, 0.022], seed: 55})},
    ],
  }),

  // A pizza tilted toward the camera on a little stand: crust in the brand colour, pepperoni in the accent.
  pizza: ({color, accent}) => ({
    size: [1.55, 1.3],
    pose: {position: [0, 0.66, 0], rotation: [1.0, 0, 0]},
    body: {color, detail: 36, shape: lathe({profile: [[0, 0], [0.68, 0], [0.75, 0.04], [0.77, 0.09], [0.72, 0.13], [0.65, 0.1], [0.6, 0.07], [0, 0.07]], seed: 61})},
    parts: [
      {color: foods.tomato, detail: 28, marks: 0.5, shape: lathe({profile: [[0, 0.06], [0.6, 0.06], [0.63, 0.085], [0, 0.095]], seed: 62})},
      ...[[0.1, 0.2], [-0.32, 0.05], [0.33, -0.2], [-0.1, -0.33], [0.4, 0.25], [-0.25, 0.38], [0.05, -0.05]].map(([x, z], i) => (
        {color: foods.cheese, detail: 12, position: [x, 0.1, z], shape: ball({radius: 0.13, squash: [1.1, 0.22, 0.9], seed: 63 + i})})),
      ...[[-0.3, -0.25], [0.28, 0.02], [-0.05, 0.4], [0.2, -0.42], [-0.45, 0.25], [0.48, 0.38], [-0.12, 0.08]].map(([x, z], i) => (
        {color: accent, detail: 12, position: [x, 0.115, z], shape: ball({radius: 0.11, squash: [1, 0.2, 1], seed: 71 + i})})),
      ...[[0.1, -0.22, 0.5], [-0.38, -0.05, -0.8], [0.32, 0.45, 1.6]].map(([x, z, r], i) => (
        {color: foods.leaf, detail: 8, position: [x, 0.13, z], rotation: [0, r, 0], shape: ball({radius: 0.07, squash: [1.5, 0.25, 0.75], seed: 81 + i})})),
      {free: true, color: P.brown, detail: 12, position: [0, 0, -0.62], rotation: [-0.5, 0, 0], shape: capsule({radius: 0.07, length: 0.9, base: true, seed: 85})},
    ],
  }),

  // A burger: buns in the brand colour, patty, cheese, lettuce, tomato and sesame.
  burger: ({color, accent}) => ({
    size: [1.35, 1.1],
    body: {color, detail: 32, shape: lathe({profile: [[0, 0], [0.5, 0], [0.57, 0.06], [0.58, 0.16], [0.55, 0.22], [0, 0.22]], seed: 91})},
    parts: [
      {color: foods.meat, detail: 32, dents: 0.6, shape: lathe({profile: [[0, 0.2], [0.58, 0.2], [0.63, 0.27], [0.62, 0.36], [0.56, 0.4], [0, 0.4]],
        ripple: (a) => 1 + 0.03 * Math.cos(a * 7), lump: 0.05, seed: 92})},
      {color: foods.cheese, detail: 24, position: [0, 0.4, 0], rotation: [0, 0.6, 0], shape: (() => {
        const slab = box({size: [1.08, 0.04, 1.08], round: 0.3, seed: 93});
        return (d) => { const p = slab(d); return [p[0], p[1] - 0.16 * smooth(0.45, 0.78, Math.hypot(p[0], p[2])), p[2]]; };
      })()},
      {color: foods.leaf, detail: 28, position: [0, 0.47, 0], rotation: [-Math.PI / 2, 0, 0.3], shape: disc({radius: 0.64, thickness: 0.05, rays: 11, ray: 0.14, seed: 94})},
      {color: foods.tomato, detail: 24, shape: lathe({profile: [[0, 0.48], [0.5, 0.48], [0.53, 0.51], [0.5, 0.54], [0, 0.54]], seed: 95})},
      {color, detail: 32, shape: lathe({profile: [[0, 0.53], [0.55, 0.53], [0.6, 0.6], [0.57, 0.78], [0.42, 0.92], [0.2, 0.99], [0, 1.01]], seed: 96})},
      ...[[0, 1.0, 0.08], [0.2, 0.97, 0.12], [-0.22, 0.96, 0.1], [0.06, 0.94, 0.32], [-0.17, 0.91, 0.36], [0.33, 0.89, 0.27], [-0.38, 0.86, 0.2]].map((p, i) => (
        {color: accent, detail: 6, marks: 0, position: p, rotation: [0.4, i * 0.9, 0], shape: ball({radius: 0.032, squash: [1.6, 0.6, 1], seed: 97 + i})})),
    ],
  }),

  // An ice cream: a scoop in the brand colour on a waffle cone, standing in a holder in the accent, with a cherry.
  icecream: ({color, accent}) => ({
    size: [0.95, 1.6],
    body: {color, detail: 32, shape: lathe({profile: [[0, 0.86], [0.3, 0.86], [0.4, 0.9], [0.43, 0.98], [0.44, 1.1], [0.4, 1.24], [0.28, 1.36], [0, 1.41]],
      ripple: (a, t) => 1 + 0.07 * Math.pow(Math.max(0, Math.cos(a * 5 + 0.7 * Math.sin(a * 2))), 2) * (1 - smooth(0.15, 0.35, t)), seed: 101})},
    parts: [
      {color: accent, detail: 24, shape: lathe({profile: [[0, 0], [0.28, 0], [0.3, 0.12], [0.27, 0.2], [0.2, 0.2], [0, 0.15]], seed: 102})},
      {color: foods.wafer, detail: 32, shape: lathe({profile: [[0, 0.05], [0.04, 0.08], [0.33, 0.9], [0.37, 0.95], [0.31, 0.97], [0, 0.96]],
        ripple: (a, t) => 1 + 0.03 * Math.cos(a * 8 + t * 28) * Math.cos(a * 8 - t * 28), seed: 103})},
      {color: foods.cherry, gloss: 0.5, position: [0.02, 1.48, 0.02], shape: ball({radius: 0.1, seed: 104})},
      {color: foods.stem, detail: 10, position: [0.02, 1.56, 0.02], shape: tube({points: [[0, 0, 0], [-0.03, 0.08, 0], [-0.09, 0.13, 0]], radius: 0.014, seed: 105})},
    ],
  }),

  // A flower pot: pot in the brand colour, a flower with petals in the accent.
  plant: ({color, accent}) => ({
    size: [0.95, 1.6],
    body: {color, detail: 32, shape: lathe({profile: [[0, 0], [0.3, 0], [0.33, 0.04], [0.4, 0.5], [0.46, 0.52], [0.47, 0.62], [0.44, 0.64],
      [0.38, 0.6], [0, 0.58]], seed: 111})},
    parts: [
      {color: foods.soil, detail: 20, dents: 1, shape: lathe({profile: [[0, 0.56], [0.39, 0.56], [0.4, 0.6], [0, 0.63]], lump: 0.06, seed: 112})},
      {color: foods.stem, detail: 14, shape: tube({points: [[0, 0.6, 0], [0.04, 0.85, 0], [-0.02, 1.1, 0], [0, 1.32, 0]], radius: 0.04, seed: 113})},
      {color: foods.leaf, detail: 14, position: [0.19, 0.92, 0.02], rotation: [0, 0, 0.5], shape: ball({radius: 0.2, squash: [1, 0.28, 0.5], seed: 114})},
      {color: foods.leaf, detail: 14, position: [-0.17, 1.03, 0.02], rotation: [0, 0, -0.6], shape: ball({radius: 0.18, squash: [1, 0.28, 0.5], seed: 115})},
      ...around(6, 0.19, 1.38, 0.0, 0.3).map(([x, y, z, a], i) => (
        {color: accent, detail: 12, position: [x, y, z], rotation: [0, 0, a], shape: ball({radius: 0.13, squash: [1.25, 0.75, 0.38], seed: 116 + i})})),
      {color: P.yellow, detail: 12, position: [0, 1.38, 0.05], shape: ball({radius: 0.11, squash: [1, 1, 0.6], seed: 123})},
    ],
  }),

  // A trainer seen from the side: upper in the brand colour, white sole and laces, a stripe and heel tab in the accent.
  sneaker: ({color, accent}) => ({
    size: [1.5, 0.72],
    pose: {rotation: [0, 0.32, 0]},
    body: {color, detail: 36, shape: tube({points: [[-0.56, 0.4, 0], [-0.38, 0.4, 0], [-0.1, 0.33, 0], [0.2, 0.26, 0], [0.45, 0.21, 0], [0.6, 0.19, 0]],
      radius: [0.27, 0.26, 0.21, 0.16, 0.13, 0.1], width: [0.22, 0.23, 0.23, 0.22, 0.2, 0.17], seed: 131})},
    parts: [
      {color: P.white, detail: 28, shape: box({size: [1.5, 0.14, 0.52], round: 0.45, seed: 132}), position: [-0.06, 0, 0]},
      {color: P.white, detail: 16, position: [0.56, 0.16, 0], shape: ball({radius: 0.14, squash: [1.25, 0.7, 1.3], seed: 133})},
      {color: foods.dark, detail: 14, marks: 0, position: [-0.43, 0.65, 0], shape: ball({radius: 0.17, squash: [1.1, 0.25, 0.8], seed: 134})},
      ...[[-0.16, 0.55, 0.35], [0.02, 0.5, 0.4], [0.2, 0.44, 0.45]].map(([x, y, r], i) => (
        {color: P.white, detail: 10, marks: 0, position: [x, y, 0], rotation: [Math.PI / 2, 0, r], shape: capsule({radius: 0.025, length: 0.3, seed: 135 + i})})),
      {color: accent, detail: 14, shape: tube({points: [[-0.38, 0.26, 0.235], [-0.12, 0.36, 0.24], [0.16, 0.28, 0.22]], radius: 0.045, width: 0.016, seed: 138})},
      {color: accent, detail: 12, position: [-0.8, 0.42, 0], rotation: [0, 0, 0.25], shape: box({size: [0.07, 0.24, 0.17], round: 0.4, seed: 139})},
    ],
  }),

  // A present: box and lid in the brand colour, ribbon and bow in the accent.
  gift: ({color, accent}) => {
    const loop = (s) => tube({points: [[0, 0, 0], [s * 0.16, 0.13, 0.03], [s * 0.32, 0.12, 0], [s * 0.2, 0.02, -0.03], [s * 0.03, 0.0, 0]],
      radius: 0.055, width: 0.035, seed: 146 + s});
    return {
      size: [1.25, 1.25],
      pose: {rotation: [0, 0.45, 0]},
      body: {color, detail: 32, shape: box({size: [0.9, 0.72, 0.9], round: 0.12, seed: 141})},
      parts: [
        {color, detail: 28, position: [0, 0.68, 0], shape: box({size: [0.98, 0.2, 0.98], round: 0.16, seed: 142})},
        {color: accent, detail: 20, shape: box({size: [0.17, 0.9, 1.0], round: 0.2, sag: 0, seed: 143})},
        {color: accent, detail: 20, shape: box({size: [1.0, 0.9, 0.17], round: 0.2, sag: 0, seed: 144})},
        {color: accent, detail: 18, position: [0.03, 0.9, 0], shape: loop(1)},
        {color: accent, detail: 18, position: [-0.03, 0.9, 0], shape: loop(-1)},
        {color: accent, detail: 12, position: [0, 0.93, 0], shape: ball({radius: 0.075, seed: 149})},
      ],
    };
  },

  // A little house: walls in the brand colour, roof and chimney in the accent.
  house: ({color, accent}) => ({
    size: [1.35, 1.45],
    pose: {rotation: [0, -0.35, 0]},
    body: {color, detail: 32, shape: box({size: [1.0, 0.8, 0.9], round: 0.1, seed: 151})},
    parts: [
      {color: accent, detail: 28, position: [0, 0.78, 0], rotation: [0, Math.PI / 2, 0], shape: roof({size: [1.14, 0.6, 1.2], seed: 152})},
      {color: accent, detail: 12, position: [0.28, 0.98, -0.15], shape: box({size: [0.15, 0.32, 0.15], round: 0.2, seed: 153})},
      {color: P.brown, detail: 14, position: [0, 0.01, 0.46], shape: box({size: [0.26, 0.44, 0.07], round: 0.25, seed: 154})},
      ...[-0.3, 0.3].flatMap((x, i) => [
        {color: P.white, detail: 12, position: [x, 0.36, 0.46], shape: box({size: [0.25, 0.25, 0.05], round: 0.2, seed: 155 + i})},
        {color: P.sky, gloss: 0.5, detail: 10, marks: 0, position: [x, 0.39, 0.475], shape: box({size: [0.18, 0.18, 0.05], round: 0.22, seed: 157 + i})},
      ]),
    ],
  }),
};

// The default lump: what a product grows from.
export const clayBall = shapes.blob({radius: 0.5, seed: 3});

const matrixOf = (position = [0, 0, 0], rotation = [0, 0, 0], scale = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(scale, scale, scale));
// A shape moved by a matrix (to morph a ball straight into a part that sits somewhere else).
const placed = (shape, m) => {
  const e = m.elements;
  return (d) => {
    const [x, y, z] = shape(d);
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
  };
};
const Part = ({part, seed, boil, frame, markScale, k = 1}) => {
  const {shape, color, position, rotation, scale = 1, detail = 16, free, ...rest} = part;
  return (
    <group position={position} rotation={rotation} scale={scale * k}>
      <ClayBlob shape={shape} color={color} detail={detail} seed={seed} boil={boil} frame={frame} markScale={markScale} {...rest} />
    </group>
  );
};

// A product of the catalogue (a name of `products`) or your own product function, in `color` and `accent`.
// form 0 … 1: a ball of clay (`ball`) becomes the body; parts 0 … 1: the details pop on one by one (see becomes()).
// Placement props as every piece (position, rotation, scale, lift, squash, contact); a number `scale` keeps the clay
// relief at its usual size. boil, frame: as ClayBlob.
export function ClayProduct({product = 'cupcake', color = P.pink, accent = P.cream, form = 1, parts = 1, ball = clayBall,
  boil = 1, frame, seed = 0, ...placement}) {
  const make = typeof product === 'function' ? product : products[product];
  if (!make) throw new Error(`Unknown clay product "${product}". The catalogue has: ${Object.keys(products).join(', ')}.`);
  const def = useMemo(() => make({color, accent}), [make, color, accent]);
  const pose = def.pose || {};
  const body = useMemo(() => placed(def.body.shape,
    matrixOf(pose.position, pose.rotation).multiply(matrixOf(def.body.position, def.body.rotation, def.body.scale))), [def]);
  const n = def.parts.length;
  const pop = (i) => easeBack(Math.max(0, Math.min(1, parts * n - i)));
  const {shape: _s, position: _p, rotation: _r, scale: _k, detail = 28, dents = 0.5, ...bodyLook} = def.body;
  const markScale = typeof placement.scale === 'number' ? 1 / placement.scale : undefined;
  const list = def.parts.map((part, i) => ({part, i, k: pop(i)})).filter((x) => x.k > 0.001);
  return (
    <Grounded contact={def.size[0] * 0.55} {...placement}>
      <ClayBlob shape={form >= 1 ? body : morph(ball, body, Math.max(0, form))} detail={detail} seed={seed} boil={boil}
        frame={frame} dents={dents} markScale={markScale} {...bodyLook} />
      {list.filter((x) => x.part.free).map(({part, i, k}) => <Part key={i} part={part} k={k} seed={seed + i * 7 + 1} boil={boil} frame={frame} markScale={markScale} />)}
      <group position={pose.position} rotation={pose.rotation}>
        {list.filter((x) => !x.part.free).map(({part, i, k}) => <Part key={i} part={part} k={k} seed={seed + i * 7 + 1} boil={boil} frame={frame} markScale={markScale} />)}
      </group>
    </Grounded>
  );
}
