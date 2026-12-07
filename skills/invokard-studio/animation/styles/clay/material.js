// The clay surface: a soft matte physical material with a little waxy sheen, plus a procedural relief (fingerprints,
// tool strokes, fine pitting), colour mottling and dark specks, all computed in the shader from the object-space
// position of the sculpted shape. No UVs are needed, so it works on any geometry.
import * as THREE from 'three';
import {GLSL_NOISE} from '../shared.js';

// The palette and defaults of the style. Colours are sRGB hex (three converts them to linear).
export const look = {
  palette: {
    orange: '#e2703a',   // the hero clay
    red: '#c8432f',
    terracotta: '#bf5a37',
    yellow: '#efb43a',
    green: '#62893a',
    leaf: '#4f8a36',
    olive: '#8b9a4a',
    teal: '#3f8f86',
    blue: '#4f7fb8',
    sky: '#9cc4dc',
    cream: '#ecd4a8',
    brown: '#8a5a38',
    stone: '#8e8579',
    pink: '#e58a9a',
    white: '#f4efe4',
    black: '#1e1a1a',
  },
  table: '#a8865f',          // wooden table top
  woods: {light: '#e2c49a', honey: '#a8865f', walnut: '#6e4a30'},  // table tops (pass one as `table`)
  backdrop: ['#a9cde3', '#f1e3c6'], // painted sky: top, horizon
  shadow: '#3a2418',         // colour of the contact shadows
  step: 2,                   // stop motion "on twos": 12 drawings a second at 30 fps
  aperture: 1,               // depth of field strength (0 = everything sharp)
  material: {roughness: 0.6, sheen: 0.35, clearcoat: 0.1, fingerprints: 1, marks: 1, dents: 0},
};

const PARS = /* glsl */ `
varying vec3 vClayRef;
uniform float uClayPrints;
uniform float uClayMarks;
uniform float uClayPits;
uniform float uClayMottle;
uniform float uClaySpecks;
uniform float uClayScale;
uniform float uClaySeed;
uniform float uClayDents;
${GLSL_NOISE}
vec3 clayHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
// Fingerprints: at most one per cell, its ridges are thin shells around a centre near the middle of the cell (so a print
// never crosses into a neighbour). Where a shell meets the surface it draws a ring; the warp makes the rings a whorl.
float clayPrints(vec3 p) {
  const float CELL = 0.42;
  vec3 q = p / CELL;
  vec3 cell = floor(q);
  vec3 r = clayHash3(cell + uClaySeed * 7.13);
  if (r.x > 0.6) return 0.0;
  vec3 c = 0.5 + (clayHash3(cell + 17.0 + uClaySeed) - 0.5) * 0.25;
  vec3 d = (q - cell - c) * CELL;
  vec3 ax = normalize(clayHash3(cell + 41.0) - 0.5);
  d += ax * dot(d, ax) * 0.8;                       // oval, like a pad pressed at an angle
  float dist = length(d);
  float size = 0.1 + 0.05 * r.y;
  float mask = smoothstep(size, size * 0.4, dist);
  vec3 side = normalize(cross(ax, vec3(0.31, 0.83, 0.47)));
  float warp = vnoise(p * 6.0 + r * 13.0) * 1.6 + dot(d, side) * 40.0;   // the rings drift into loops
  return sin((dist / 0.0105 + warp) * 6.2831853) * mask - 2.5 * mask * mask;  // ridges in a shallow dent
}
// Tool strokes: a short shallow groove dragged across the surface, with fine parallel scratches inside it.
float clayTool(vec3 p) {
  const float CELL = 0.55;
  vec3 q = p / CELL;
  vec3 cell = floor(q);
  vec3 r = clayHash3(cell + 91.0 + uClaySeed * 3.1);
  if (r.x > 0.6) return 0.0;
  vec3 c = 0.5 + (clayHash3(cell + 23.0) - 0.5) * 0.3;
  vec3 dir = normalize(clayHash3(cell + 57.0) - 0.5);
  vec3 d = (q - cell - c) * CELL;
  float t = dot(d, dir);
  float len = 0.07 + 0.08 * r.y;
  float rad = length(d - dir * t);
  float along = smoothstep(len, len * 0.5, abs(t));
  float groove = smoothstep(0.024, 0.0, rad);
  float scratches = 0.75 + 0.25 * sin(rad * 1400.0);
  return -along * groove * scratches;
}
// Thumb presses: wide shallow bowls with a soft lip, big enough to read from across the set. One per cell at most,
// small enough never to cross into the next cell.
float clayDents(vec3 p) {
  const float CELL = 0.36;
  vec3 q = p / CELL;
  vec3 cell = floor(q);
  vec3 r = clayHash3(cell + 131.0 + uClaySeed * 5.3);
  if (r.x > 0.55) return 0.0;
  vec3 c = 0.5 + (clayHash3(cell + 71.0 + uClaySeed) - 0.5) * 0.2;
  vec3 d = (q - cell - c) * CELL;
  vec3 ax = normalize(clayHash3(cell + 19.0) - 0.5);
  d += ax * dot(d, ax) * 0.6;                       // oval, like the pad of a thumb
  float x = length(d) / (0.075 + 0.035 * r.y);
  float bowl = x < 1.0 ? (1.0 - x * x) * (1.0 - x * x) : 0.0;
  return -bowl + 0.12 * exp(-(x - 1.0) * (x - 1.0) * 25.0);
}
float clayHeight(vec3 p, float fw) {
  float prints = clayPrints(p) * (1.0 - smoothstep(0.003, 0.007, fw));
  float tool = clayTool(p) * (1.0 - smoothstep(0.012, 0.03, fw));
  float pits = vnoise(p * 23.0) * 0.6 + vnoise(p * 67.0) * 0.4 * (1.0 - smoothstep(0.004, 0.01, fw));
  float dents = uClayDents > 0.0 ? clayDents(p) : 0.0;
  return 0.0007 * uClayPrints * prints + 0.005 * uClayMarks * tool + 0.0016 * uClayPits * pits + 0.016 * uClayDents * dents;
}
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
  // Bump from a height field: the gradient of the height across the pixel, projected on the surface.
  vec3 cp = vClayRef * uClayScale;
  float fw = length(fwidth(cp));
  float h = clayHeight(cp, fw);
  vec3 sp = -vViewPosition;
  vec3 dpx = dFdx(sp), dpy = dFdy(sp);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
  float det = dot(dpx, r1) * faceDirection;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  normal = normalize(abs(det) * normal - grad);
}
`;

const COLOR = /* glsl */ `
#include <color_fragment>
{
  vec3 cp = vClayRef * uClayScale;
  float m = vnoise(cp * 2.6) * 0.6 + vnoise(cp * 8.0) * 0.4;
  diffuseColor.rgb *= 1.0 + uClayMottle * m;
  float speck = smoothstep(0.66, 0.76, vnoise(cp * 42.0 + 31.0)) * step(0.8, vnoise(cp * 4.0 + 7.0) * 0.5 + 0.5);
  diffuseColor.rgb *= 1.0 - 0.35 * uClaySpecks * speck;
}
`;

const ROUGH = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + 0.1 * vnoise(vClayRef * uClayScale * 5.0), 0.05, 1.0);
`;

// A clay material. color: any CSS colour. fingerprints / marks / pits: strength of each relief (0 = none).
// sheen: the soft waxy glow at grazing angles. gloss: a thin clear coat (0.06 = plasticine, 0.5 = varnished eyes).
// glow: a little self-light in the clay colour (a sun, a lamp). markScale: size of the relief (1 = a figure ~1 unit tall).
// dents: wide thumb presses that still read from a distance (0 = none, 1 = well marked).
export function clayMaterial({color = look.palette.orange, fingerprints = look.material.fingerprints, marks = look.material.marks,
  pits = 1, mottle = 0.07, specks = 1, sheen = look.material.sheen, roughness = look.material.roughness,
  gloss = look.material.clearcoat, glossRoughness = 0.35, glow = 0, markScale = 1, dents = look.material.dents, seed = 0} = {}) {
  const base = new THREE.Color(color);
  const hsl = base.getHSL({});
  const mat = new THREE.MeshPhysicalMaterial({
    color: base, roughness, metalness: 0,
    sheen, sheenRoughness: 0.55, sheenColor: new THREE.Color().setHSL(hsl.h, hsl.s * 0.6, Math.min(0.9, hsl.l + 0.25)),
    clearcoat: gloss, clearcoatRoughness: glossRoughness, envMapIntensity: 1 + gloss * 5,
    emissive: base.clone().multiplyScalar(glow),
  });
  const uniforms = {
    uClayPrints: {value: fingerprints}, uClayMarks: {value: marks}, uClayPits: {value: pits},
    uClayMottle: {value: mottle}, uClaySpecks: {value: specks}, uClayScale: {value: 1 / markScale},
    uClaySeed: {value: seed % 97}, uClayDents: {value: dents},
  };
  mat.userData.clay = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 clayRef;\nvarying vec3 vClayRef;')
      // Geometry without a clayRef attribute (any three geometry) uses its own position.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClayRef = dot(clayRef, clayRef) > 0.0 ? clayRef : position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', ROUGH);
  };
  mat.customProgramCacheKey = () => 'invokard-clay-2';
  return mat;
}

// ------------------------------------------------------------------ wood

const WOOD = /* glsl */ `
#include <color_fragment>
{
  // Planks along x, uPlank wide, with staggered end joints; grain lines warped by noise, darker late wood, pores.
  // Coordinates come from the object: (x, y) of a flat piece, or (along y, around) of a turned one (uTurned = 1).
  vec2 p = uTurned > 0.5 ? vec2(vWoodPos.y, (atan(vWoodPos.z, vWoodPos.x) + PI) * uTurnRadius) : vWoodPos.xy;
  float row = floor(p.y / uPlank);
  float v = p.y / uPlank - row;
  float r1 = fract(sin(row * 12.9898 + 4.1) * 43758.5453);
  float len = uPlank * 6.0;
  float x = p.x + r1 * len;
  float seg = floor(x / len);
  float r2 = fract(sin((row * 7.0 + seg) * 78.233 + 1.7) * 43758.5453);
  float warp = vnoise(vec3(x * 0.6, v * 1.2, r2 * 17.0)) * 4.0 + vnoise(vec3(x * 2.2, v * 4.0, r2 * 5.0)) * 0.6
    + 6.0 * (v - 0.5) * (v - 0.5) * vnoise(vec3(x * 0.3, r2 * 7.0, 1.0));      // rings that arch across the board
  float lines = v * uPlank / 0.11 + warp;
  float fl = fwidth(lines);
  float ring = fract(lines);
  float strength = 0.25 + 0.75 * (vnoise(vec3(floor(lines) * 1.7, r2 * 9.0, 3.0)) * 0.5 + 0.5);
  float late = smoothstep(0.5, 0.86, ring) * (1.0 - smoothstep(0.9, 1.0, ring)) * strength * (1.0 - smoothstep(0.4, 0.9, fl));
  float broad = vnoise(vec3(x * 0.25, lines * 0.15, r2 * 3.0)) * 0.5 + 0.5;
  float pores = vnoise(vec3(x * 3.0, v * uPlank * 90.0, r2)) * (1.0 - smoothstep(0.2, 0.6, fwidth(v * uPlank * 90.0)));
  vec3 wood = uWoodLight * (0.9 + 0.2 * r2) * (1.0 - 0.14 * broad);
  wood = mix(wood, uWoodDark, 0.55 * late + 0.1 * pores);
  float edge = min(v, 1.0 - v) * uPlank;
  float joint = min(fract(x / len), 1.0 - fract(x / len)) * len;
  float seam = uSeams * max(1.0 - smoothstep(0.003, 0.012, edge), 1.0 - smoothstep(0.003, 0.01, joint));
  diffuseColor.rgb *= wood * (1.0 - 0.55 * seam);
  woodLate = late;
}
`;

// A wood surface painted in the shader (sharp at any distance). color: the light tone of the wood; the grain is
// drawn darker. plank: width of a plank in world units (seams: false for one solid piece). turned: for a piece turned
// on a lathe around y (a rolling pin) of radius `turnedRadius`: one piece whose grain runs along it.
export function woodMaterial({color = look.table, plank = 1.6, seams = true, turned = false, turnedRadius = 1,
  roughness = 0.62} = {}) {
  const light = new THREE.Color(color);
  const hsl = light.getHSL({});
  const dark = new THREE.Color().setHSL(hsl.h * 0.95, Math.min(1, hsl.s * 1.15), hsl.l * 0.62);
  const mat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness, metalness: 0});
  const uniforms = {
    uWoodLight: {value: light}, uWoodDark: {value: dark}, uSeams: {value: seams ? 1 : 0},
    uPlank: {value: turned ? Math.PI * 2 * turnedRadius + 1e-3 : plank},
    uTurned: {value: turned ? 1 : 0}, uTurnRadius: {value: turnedRadius},
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWoodPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoodPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWoodPos; float woodLate;
uniform vec3 uWoodLight; uniform vec3 uWoodDark; uniform float uPlank, uSeams, uTurned, uTurnRadius;
${GLSL_NOISE}`)
      .replace('#include <color_fragment>', WOOD)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.12 * woodLate, 0.0, 1.0);');
  };
  mat.customProgramCacheKey = () => 'invokard-clay-wood-1';
  return mat;
}
