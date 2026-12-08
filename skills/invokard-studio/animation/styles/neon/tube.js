// Geometry and materials of a neon tube: the bent glass, the blacked-out ends that turn back into the wall, the
// supports that hold it off the wall, the electrode boots and the wires. Built once per shape and kept.
//
// Every vertex carries aArc = (u, u0, u1): u is how far along its tube it sits (0..1 of the whole glass, bends
// included) and [u0, u1] is the part of the glass that glows. The shader turns `reveal` into a cut along u, so a tube
// can draw itself, and paints the bends outside [u0, u1] black, the way real signs block out the return legs.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Z = new THREE.Vector3(0, 0, 1);
export const vec3 = (p) => (p && p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2] || 0));

// A smooth path through the points (centripetal Catmull-Rom: no loops or overshoot at uneven spacing).
export const neonPath = (points, closed = false) => {
  const curve = new THREE.CatmullRomCurve3(points.map(vec3), closed, 'centripetal');
  curve.arcLengthDivisions = Math.max(200, points.length * 8);
  return curve;
};

// A polyline with its corners bent like glass (radius r): each corner becomes a short fillet and long straight runs
// get extra points so the spline through them stays straight.
export const filleted = (points, r, closed = false) => {
  const P = points.map(vec3), n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const B = P[i];
    if (!closed && (i === 0 || i === n - 1)) { out.push(B); continue; }
    const a = P[(i - 1 + n) % n].clone().sub(B), c = P[(i + 1) % n].clone().sub(B);
    const ra = Math.min(r, a.length() * 0.45), rc = Math.min(r, c.length() * 0.45);
    a.normalize(); c.normalize();
    out.push(B.clone().addScaledVector(a, ra), B.clone().addScaledVector(a, ra * 0.3).addScaledVector(c, rc * 0.3),
      B.clone().addScaledVector(c, rc));
  }
  const dense = [];
  for (let i = 0; i < out.length; i++) {
    dense.push(out[i]);
    const next = out[i + 1] || (closed ? out[0] : null);
    if (!next) continue;
    const steps = Math.floor(out[i].distanceTo(next) / 0.2);
    for (let k = 1; k < steps; k++) dense.push(out[i].clone().lerp(next, k / steps));
  }
  return dense;
};

// Points spaced evenly along a curve (open: both ends included; closed: the first point is not repeated).
const evenPoints = (curve, spacing, closed) => {
  const n = Math.max(closed ? 8 : 2, Math.ceil(curve.getLength() / spacing));
  const pts = curve.getSpacedPoints(n);
  if (closed) pts.pop();
  return pts;
};

const withArc = (geometry, u, u0, u1) => {
  const g = geometry;
  const n = g.attributes.position.count;
  const arc = new Float32Array(n * 3);
  const uv = g.attributes.uv;
  for (let i = 0; i < n; i++) {
    arc[i * 3] = u === null ? uv.getX(i) : u;
    arc[i * 3 + 1] = u0;
    arc[i * 3 + 2] = u1;
  }
  g.setAttribute('aArc', new THREE.BufferAttribute(arc, 3));
  return g;
};

const along = (geometry, from, to) => {                // a +Y geometry of height 1 stretched from `from` to `to`
  const d = new THREE.Vector3().subVectors(to, from);
  geometry.scale(1, d.length(), 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  geometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  return geometry;
};

// A round bar between two points (brackets, braces).
export const rod = (from, to, radius = 0.02) => along(new THREE.CylinderGeometry(radius, radius, 1, 10), vec3(from), vec3(to));

// Build a tube. points: [[x, y, z?], ...] in the plane z = 0 of the mount (the wall or the sign board is z = 0 and
// the tube runs `standoff` in front of it), or any 3D path when mount is false.
export function buildTube({points, curve, closed = false, radius = 0.02, mount = true, standoff = 0.07,
  supportEvery = 0.45, corners = 0}) {
  const main = curve || neonPath(corners > 0 ? filleted(points, corners, closed) : points, closed);
  const mainLength = main.getLength();
  const step = radius * 0.8;
  let pts = evenPoints(main, step, closed).map((p) => (mount ? new THREE.Vector3(p.x, p.y, standoff) : p));
  let isClosed = closed;
  const bend = Math.min(radius * 2.6, standoff * 0.6);
  if (mount && closed) {
    // Open the loop at its lowest point: the two ends turn back into the wall there.
    let low = 0;
    for (let i = 1; i < pts.length; i++) if (pts[i].y < pts[low].y - 1e-9 || (Math.abs(pts[i].y - pts[low].y) < 1e-9 && pts[i].x < pts[low].x)) low = i;
    const n = pts.length;
    const skip = Math.min(Math.ceil((bend * 2 + radius * 3) / 2 / step), Math.floor(n / 4));   // small loops keep 1/2
    const keep = [];
    for (let k = skip + 1; k < n - skip; k++) keep.push(pts[(low + k) % n]);
    pts = keep;
    isClosed = false;
  }
  let u0 = 0, u1 = 1;
  let full;
  const ends = [];
  if (mount && pts.length >= 2) {
    const legs = (P, T) => {                            // quarter bend back into the wall, then straight in
      const out = [];
      for (const a of [Math.PI / 6, Math.PI / 3, Math.PI / 2]) {
        out.push(P.clone().addScaledVector(T, bend * Math.sin(a)).addScaledVector(Z, -bend * (1 - Math.cos(a))));
      }
      const base = P.clone().addScaledVector(T, bend);
      out.push(new THREE.Vector3(base.x, base.y, (P.z - bend) * 0.45));
      out.push(new THREE.Vector3(base.x, base.y, -0.01));
      ends.push(new THREE.Vector3(base.x, base.y, 0));
      return out;
    };
    const first = pts[0], last = pts[pts.length - 1];
    const startLegs = legs(first, first.clone().sub(pts[1]).normalize()).reverse();
    const endLegs = legs(last, last.clone().sub(pts[pts.length - 2]).normalize());
    const all = [...startLegs, ...pts, ...endLegs];
    full = new THREE.CatmullRomCurve3(all, false, 'centripetal');
    full.arcLengthDivisions = (all.length - 1) * 6;
    const lengths = full.getLengths();
    const total = lengths[lengths.length - 1];
    u0 = lengths[startLegs.length * 6] / total;
    u1 = lengths[(startLegs.length + pts.length - 1) * 6] / total;
  } else {
    full = new THREE.CatmullRomCurve3(pts, isClosed, 'centripetal');
    full.arcLengthDivisions = Math.max(200, pts.length * 6);
  }
  const fullLength = full.getLength();
  const segments = Math.min(6000, Math.max(8, Math.ceil(fullLength / (radius * 0.7))));
  const parts = [withArc(new THREE.TubeGeometry(full, segments, radius, 12, isClosed), null, u0, u1)];
  if (!mount && !isClosed) {                           // round glass ends
    for (const u of [0, 1]) {
      const cap = new THREE.SphereGeometry(radius, 12, 8);
      const p = full.getPointAt(u);
      cap.translate(p.x, p.y, p.z);
      parts.push(withArc(cap, u, u0, u1));
    }
  }
  const tube = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));

  // Hardware: supports with a clip around the glass, electrode boots at both ends.
  let hardware = null;
  const supports = [];
  if (mount) {
    const hw = [];
    const count = Math.max(2, Math.round(mainLength / supportEvery));
    for (let k = 0; k < count; k++) {
      const u = u0 + (u1 - u0) * (k + 0.5) / count;
      const P = full.getPointAt(u), T = full.getTangentAt(u);
      supports.push(P);
      const post = along(new THREE.CylinderGeometry(radius * 0.32, radius * 0.4, 1, 8), new THREE.Vector3(P.x, P.y, 0), P);
      // a cradle clip that wraps the back of the glass (from the front only its tips show)
      const clip = new THREE.TorusGeometry(radius * 1.12, radius * 0.16, 6, 14, Math.PI);
      const back = new THREE.Vector3(0, 0, -1).addScaledVector(T, T.z).normalize();
      clip.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(back, T), back, T));
      clip.translate(P.x, P.y, P.z);
      const foot = new THREE.CylinderGeometry(radius * 0.9, radius * 1.05, 0.006, 14).rotateX(Math.PI / 2).translate(P.x, P.y, 0.003);
      for (const g of [post, clip, foot]) hw.push(withArc(g, u, u0, u1));
    }
    ends.forEach((E, i) => {
      const h = standoff * 0.62;
      const boot = new THREE.CylinderGeometry(radius * 1.55, radius * 1.9, h, 14).rotateX(Math.PI / 2).translate(E.x, E.y, h / 2);
      const collar = new THREE.TorusGeometry(radius * 1.6, radius * 0.25, 6, 18).translate(E.x, E.y, h);
      for (const g of [boot, collar]) hw.push(withArc(g, i === 0 ? 0 : 1, u0, u1));
    });
    hardware = mergeGeometries(hw.map((g) => g.toNonIndexed()));
  }
  return {tube, hardware, curve: full, u0, u1, length: mainLength, ends, supports};
}

const built = new Map();
// buildTube, kept per shape: the same points give the same object (NeonTube and tubeHead share it).
export const tubeFor = (spec) => {
  const key = JSON.stringify({...spec, curve: spec.curve ? spec.curve.uuid : undefined});
  if (!built.has(key)) built.set(key, buildTube(spec));
  return built.get(key);
};

// A wire between two points on the mount plane, sagging a little.
export function buildWire(a, b, {radius = 0.006, sag = 0.12, u = 0, z = 0.008} = {}) {
  const A = vec3(a), B = vec3(b);
  const d = A.distanceTo(B);
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = A.clone().lerp(B, t);
    p.y -= (sag * d + 0.02) * 4 * t * (1 - t);
    p.z = z + radius;
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return withArc(new THREE.TubeGeometry(curve, 48, radius, 6, false), u, 0, 1).toNonIndexed();
}

// ---------------------------------------------------------------- materials

const ARC_VERT = (src) => src
  .replace('#include <common>', '#include <common>\nattribute vec3 aArc;\nvarying vec3 vArc;\nvarying vec3 vNeonLocal;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvArc = aArc;\nvNeonLocal = position;');

const CUT = /* glsl */ `
  float neonCut = uReveal <= 0.0 ? -1.0 : (uReveal >= 1.0 ? 2.0 : mix(vArc.y, vArc.z, uReveal));
  if (vArc.x > neonCut && uGlass < 0.5) discard;
  if (uReveal <= 0.0 && uGlass < 0.5) discard;
`;

// Two optional masks on top of the cut, both used by the tube shader only:
// tail: only the last uTail of the arc behind the cut glows (a light trail); without glass the rest is not drawn.
// wave: uWave = (origin x, radius, width, enabled) in the tube's own coordinates. Only what lies within `radius` of
// the origin along x glows, and the band near the front takes uWaveColor (a wave of light running across a sign).
const MASKS = /* glsl */ `
  float neonTail = uTail > 0.0 ? smoothstep(neonCut - uTail, neonCut, vArc.x) : 1.0;
  if (uTail > 0.0 && uGlass < 0.5 && neonTail <= 0.0) discard;
  float neonWave = 1.0, neonBand = 0.0;
  if (uWave.w > 0.5) {
    float d = abs(vNeonLocal.x - uWave.x);
    neonWave = smoothstep(uWave.y, uWave.y - uWave.z, d);
    neonBand = neonWave * smoothstep(uWave.y - 4.0 * uWave.z, uWave.y - uWave.z, d);
  }
`;

// The glass: frosted and clear-coated when off; when on, an emission that is white-hot where the tube faces you and
// saturated towards its edges (that is what the bloom spreads into the halo). Dark gases (red, blue, violet) whiten
// less: a white core turns red into pink and blue into lilac.
export function tubeMaterial() {
  const uniforms = {
    uReveal: {value: 1}, uGlass: {value: 1}, uOn: {value: 1}, uIntensity: {value: 5},
    uColor: {value: new THREE.Color('#ff2d78')}, uCore: {value: 0.5}, uTip: {value: 0}, uTipHeat: {value: 0},
    uPaint: {value: new THREE.Color('#050505')}, uTail: {value: 0}, uWave: {value: new THREE.Vector4()},
    uWaveColor: {value: new THREE.Color('#ffffff')},
  };
  const m = new THREE.MeshPhysicalMaterial({color: '#55565e', roughness: 0.22, metalness: 0, clearcoat: 1,
    clearcoatRoughness: 0.06, side: THREE.DoubleSide});
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = ARC_VERT(shader.vertexShader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vArc;
varying vec3 vNeonLocal;
uniform float uReveal, uGlass, uOn, uIntensity, uCore, uTip, uTipHeat, uTail;
uniform vec4 uWave;
uniform vec3 uColor, uPaint, uWaveColor;`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT + MASKS)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float neonMain = step(vArc.y, vArc.x) * step(vArc.x, vArc.z);
  diffuseColor.rgb = mix(uPaint, mix(diffuseColor.rgb, diffuseColor.rgb * 0.6 + uColor * 0.25, 0.5), neonMain);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float facing = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    float lit = neonMain * step(vArc.x, neonCut) * uOn * neonTail * neonWave;
    vec3 gas = mix(uColor, uWaveColor, neonBand);
    vec3 sat = gas * (0.35 + 0.65 * facing);
    float neonLum = dot(gas, vec3(0.2126, 0.7152, 0.0722));
    vec3 core = mix(gas, vec3(1.0), 0.8 * smoothstep(0.05, 0.45, neonLum)) * pow(facing, 7.0) * uCore;
    totalEmissiveRadiance += (sat + core) * uIntensity * lit * (1.0 + 0.8 * neonBand);
    float tip = uTip > 0.0 ? smoothstep(neonCut - uTip, neonCut, vArc.x) * step(vArc.x, neonCut) : 0.0;
    totalEmissiveRadiance += vec3(1.0, 0.82, 0.62) * tip * uTipHeat * neonMain;
  }`);
  };
  m.customProgramCacheKey = () => 'invokard-neon-tube';
  m.userData.uniforms = uniforms;
  return m;
}

// Supports, boots and wires: plain lit materials that follow the same cut as their tube.
export function hardwareMaterial({color = '#1b1b1f', metalness = 0.4, roughness = 0.5} = {}) {
  const uniforms = {uReveal: {value: 1}, uGlass: {value: 1}};
  const m = new THREE.MeshStandardMaterial({color, metalness, roughness});
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = ARC_VERT(shader.vertexShader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vArc;\nuniform float uReveal, uGlass;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT);
  };
  m.customProgramCacheKey = () => 'invokard-neon-hardware';
  m.userData.uniforms = uniforms;
  return m;
}
