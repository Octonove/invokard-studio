// The paper material: matte Lambert (no specular, so nothing ever shines like plastic) plus a grain the shader adds
// on top of the colour or the print. The grain is sampled in object space, scaled to world units and blended across
// the three axes, so it sticks to a piece when it moves and has the same size on every piece, with or without UVs.
import * as THREE from 'three';
import {GLSL_NOISE} from '../shared.js';
import {grainTile} from './textures.js';

// Defaults of the grain; `look.grain` in index.jsx documents them.
export const GRAIN = {scale: 1.6, amount: 0.2, mottle: 0.7, bump: 0.0012};

const VERT_HEAD = /* glsl */ `
varying vec3 vPaperPos;
varying vec3 vPaperNrm;
void main() {`;
const VERT_BODY = /* glsl */ `#include <begin_vertex>
vPaperPos = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
vPaperNrm = normal;`;
const FRAG_HEAD = /* glsl */ `
uniform sampler2D paperGrain;
uniform float paperGrainScale;
uniform float paperGrainAmount;
uniform float paperMottle;
uniform float paperBump;
varying vec3 vPaperPos;
varying vec3 vPaperNrm;
${GLSL_NOISE}
void main() {
  float paperH = 0.0;`;
const FRAG_BODY = /* glsl */ `#include <map_fragment>
{
  vec3 bw = pow(abs(normalize(vPaperNrm)), vec3(4.0));
  bw /= (bw.x + bw.y + bw.z + 1e-5);
  vec3 gp = vPaperPos / paperGrainScale;
  float g = texture2D(paperGrain, gp.yz).r * bw.x + texture2D(paperGrain, gp.xz + 0.37).r * bw.y + texture2D(paperGrain, gp.xy + 0.71).r * bw.z;
  float m = vnoise(vPaperPos * 2.1) * 0.6 + vnoise(vPaperPos * 6.3 + 11.0) * 0.4;
  diffuseColor.rgb *= 1.0 + paperGrainAmount * ((g - 0.5) * 2.0 + m * paperMottle);
  paperH = (g - 0.5) * paperBump;
}`;
// The paper tooth: the grain as a height, turned into a normal with screen-space derivatives (as three's bump map does).
const FRAG_NORMAL = /* glsl */ `#include <normal_fragment_maps>
if (paperBump > 0.0) {
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
  float det = dot(dpx, r1) * faceDirection;
  vec3 grad = sign(det) * (dFdx(paperH) * r1 + dFdy(paperH) * r2);
  normal = normalize(abs(det) * normal - grad);
}`;

const materials = new Map();

// A paper material, cached by its options (the same options give the same object, so thousands of cards share a few
// materials). color: CSS colour (multiplies the print). print: a texture from prints.*. shade: multiplies the colour
// (0.72 is a cut edge). emissive + glow: for flames and lit windows. side: THREE.FrontSide by default.
// grain: {scale, amount, mottle} overrides; transparent/opacity for fades.
export const paperMaterial = ({color = '#ffffff', print = null, shade = 1, emissive = null, glow = 0, side = THREE.FrontSide,
  grain = null, transparent = false, opacity = 1} = {}) => {
  const g = {...GRAIN, ...(grain || {})};
  const k = [color, print ? print.uuid : '-', shade, emissive, glow, side, g.scale, g.amount, g.mottle, g.bump, transparent, opacity].join('|');
  const cached = materials.get(k);
  if (cached) return cached;
  const m = new THREE.MeshLambertMaterial({
    color: new THREE.Color(color).multiplyScalar(shade), map: print, side, transparent, opacity,
    emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0), emissiveIntensity: glow,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.paperGrain = {value: grainTile()};
    shader.uniforms.paperGrainScale = {value: g.scale};
    shader.uniforms.paperGrainAmount = {value: g.amount};
    shader.uniforms.paperMottle = {value: g.mottle};
    shader.uniforms.paperBump = {value: g.bump};
    shader.vertexShader = shader.vertexShader.replace('void main() {', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAG_HEAD).replace('#include <map_fragment>', FRAG_BODY)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL);
  };
  m.customProgramCacheKey = () => 'invokard-paper-2';
  materials.set(k, m);
  return m;
};

// Face and cut edge of a card, as the material array an ExtrudeGeometry takes ([caps, sides]). With `back` (a colour,
// or {color, print}) a third material for the back face, for a geometry made with cardGeometry(..., {back: true}).
// A print on the back is seen from behind, so it reads mirrored: draw it mirrored or give it repeat [-1, 1].
export const cardMaterials = ({color = '#ffffff', print = null, edge = 0.72, edgeColor = null, glow = 0, emissive = null, grain = null, back = null} = {}) => {
  const list = [
    paperMaterial({color: print ? '#ffffff' : color, print, emissive, glow, grain}),
    paperMaterial({color: edgeColor || color, shade: edgeColor ? 1 : edge, emissive, glow: glow * 0.7, grain}),
  ];
  if (back) {
    const b = typeof back === 'string' ? {color: back} : back;
    list.push(paperMaterial({color: b.print ? '#ffffff' : b.color ?? color, print: b.print ?? null, emissive, glow, grain}));
  }
  return list;
};
