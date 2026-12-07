// Ready-made pieces for a painted landscape. Each takes `reveal` (0..1, e.g. from reveal(frame, start, duration)) and
// paints its parts in a sensible order from one seed point. Positions are world coordinates; put pieces straight in the
// scene (not inside moved groups), because the seed points of the washes are world points too.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {fbm2, noise3, seeded} from '../shared.js';
import {Paint, Smoke, look, sub} from './index.jsx';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NO_SHADOW = {watercolorNoShadow: true};

// ------------------------------------------------------------------ Hill

// A soft hill with a broad, nearly flat top at `position` (its highest point), falling `height` over `radius`.
const hillY = (x, z, radius, height, seed) => {              // local height at local (x, z)
  const u = Math.hypot(x, z) / radius;
  const fall = u <= 1 ? smooth(0.3, 1, u) : 1 + (u - 1) * 0.9;
  return -height * fall + height * 0.1 * fbm2(x / 3.5, z / 3.5, {octaves: 3, seed}) * smooth(0.35, 0.8, u);
};
// The height of a Hill's surface at world [x, z] (to stand houses and trees on it). Same props as the Hill.
export const hillHeight = ([x, z], {position = [0, 0, 0], radius = 5, height = 1.6, seed = 1} = {}) =>
  position[1] + hillY(x - position[0], z - position[2], radius, height, seed);

const hillGeometry = (radius, height, seed) => {
  const rings = 72, segs = 168, outer = 1.3;
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const u = (i / rings) * outer;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * u * radius, z = Math.sin(a) * u * radius;
      pos.push(x, hillY(x, z, radius, height, seed), z);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// snow 0..1: snow settles on it (pigment lifted from the faces that look up).
export function Hill({position = [0, 0, 0], radius = 5, height = 1.6, color = look.pigments.sapGreen, reveal = 1,
  from, seed = 1, granulation = 0.5, snow = 0}) {
  const geometry = useMemo(() => hillGeometry(radius, height, seed), [radius, height, seed]);
  return (
    <mesh geometry={geometry} position={position}>
      <Paint color={color} reveal={reveal} from={from || add(position, [-radius * 0.4, 0, -radius * 0.3])}
        spread={radius * 1.3} seed={seed} granulation={granulation} snow={snow} />
    </mesh>
  );
}

// ------------------------------------------------------------------ House

// A cottage: a 2×2 plan, walls `wall` high, a gable roof whose ridge runs along x, a door facing +z and two windows.
// reveal paints the walls first, then the roof, then the door and windows.
const prism = (half, base, top, width) => {      // triangle in the zy plane extruded along x
  const s = new THREE.Shape();
  s.moveTo(-width, base); s.lineTo(width, base); s.lineTo(0, top); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: half * 2, bevelEnabled: false});
  g.rotateY(Math.PI / 2);
  g.translate(-half, 0, 0);
  return g;
};
// A gable roof in one piece: a chevron (its top surface reaching `ridge`) extruded along x, overhanging by `over`.
const roofGeometry = (wallHeight, ridge, over = 0.18, thick = 0.09) => {
  const k = (ridge - wallHeight) / 1, w = 1 + over, top = ridge, low = ridge - k * w;
  const s = new THREE.Shape();
  s.moveTo(-w, low - thick); s.lineTo(0, top - thick); s.lineTo(w, low - thick);
  s.lineTo(w, low); s.lineTo(0, top); s.lineTo(-w, low); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: w * 2, bevelEnabled: false});
  g.rotateY(Math.PI / 2);
  g.translate(-w, 0, 0);
  return g;
};

// Options for a village:
//   scale     the whole house (1 = a 2×2 plan)
//   chimney   a chimney on the back slope; smoke: Smoke props ({time, amount, …}) for a plume rising from it
//   lit       0..1 lights the windows one by one (they turn into the scene's lamplight; see WatercolorScene `lamp`)
//   snow      0..1 snow settles on the roof and the chimney (the red is lifted back to the paper)
// A house with wallHeight >= 2.1 gets an upper window too.
export function House({position = [0, 0, 0], rotation = 0, scale = 1, wallHeight = 1.6, ridge = 2.6,
  wall = look.pigments.yellowOchre, roof = look.pigments.terracotta, door = look.pigments.burntSienna,
  window: glass = look.pigments.cerulean, reveal = 1, seed = 2, chimney = false, smoke = null, lit = 0, snow = 0}) {
  const parts = useMemo(() => ({
    gable: prism(1, wallHeight - 0.01, ridge - 0.1, 0.92),
    roof: roofGeometry(wallHeight, ridge),
  }), [wallHeight, ridge]);
  const p = reveal;
  const at = (v) => {                                    // a point of the house in world coordinates
    const c = Math.cos(rotation), s = Math.sin(rotation);
    return [position[0] + (v[0] * c + v[2] * s) * scale, position[1] + v[1] * scale, position[2] + (-v[0] * s + v[2] * c) * scale];
  };
  const k = ridge - wallHeight;                          // roof rise per unit of half-width
  const stack = {x: 0.5, z: -0.5, top: ridge + 0.38};
  const stackBase = ridge - k * 0.64 - 0.1;
  const walls = {color: wall, reveal: sub(p, 0, 0.55), from: at([-1, 1.4, 1]), spread: 2.6 * scale, seed};
  const roofP = {color: roof, reveal: sub(p, 0.3, 0.85), from: at([-1.1, ridge, 0]), spread: 2.6 * scale, seed: seed + 1,
    granulation: 0.6, snow};
  const detail = (k) => ({reveal: sub(p, 0.6 + k * 0.08, 1), spread: 0.7 * scale, seed: seed + 2 + k, highlight: 0.2});
  const windows = [[-0.5, 0.95, 1.01, 0.42, 0.42, 0.04], [1.01, 0.95, 0, 0.04, 0.42, 0.5]];
  if (wallHeight >= 2.1) windows.push([0.35, wallHeight - 0.45, 1.01, 0.36, 0.36, 0.04]);
  return (
    <>
      <group position={position} rotation={[0, rotation, 0]} scale={scale}>
        <mesh position={[0, (wallHeight - 0.3) / 2, 0]}>
          <boxGeometry args={[2, wallHeight + 0.3, 2]} />
          <Paint {...walls} />
        </mesh>
        <mesh geometry={parts.gable}><Paint {...walls} /></mesh>
        <mesh geometry={parts.roof}><Paint {...roofP} /></mesh>
        {chimney && (
          <mesh position={[stack.x, (stack.top + stackBase) / 2, stack.z]}>
            <boxGeometry args={[0.3, stack.top - stackBase, 0.3]} />
            <Paint color={look.pigments.burntSienna} reveal={sub(p, 0.5, 0.95)} from={at([stack.x, stack.top, stack.z])}
              spread={0.9 * scale} seed={seed + 9} snow={snow} />
          </mesh>
        )}
        <mesh position={[0.35, 0.4, 1.01]}>
          <boxGeometry args={[0.46, 0.8, 0.04]} />
          <Paint color={door} from={at([0.35, 0.8, 1])} {...detail(0)} />
        </mesh>
        {windows.map(([x, y, z, w, h, d], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[w, h, d]} />
            <Paint color={glass} from={at([x, y + 0.2, z])} {...detail(1 + i)}
              glow={sub(lit, i / windows.length, (i + 0.6) / windows.length)} />
          </mesh>
        ))}
      </group>
      {chimney && smoke && <Smoke position={at([stack.x, stack.top, stack.z])} seed={seed} {...smoke} />}
    </>
  );
}

// ------------------------------------------------------------------ Tree

const blobGeometry = (radius, seed) => {
  let g = new THREE.IcosahedronGeometry(radius, 5);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.13 * noise3(v.x * 1.6, v.y * 1.6, v.z * 1.6, seed) + 0.05 * noise3(v.x * 4, v.y * 4, v.z * 4, seed + 7);
    v.multiplyScalar(k);
    if (v.y < -radius * 0.55) v.y = -radius * 0.55 + (v.y + radius * 0.55) * 0.5;    // a flatter underside
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};

// A round tree: trunk `trunk` high, crown of radius `crown` resting on it. reveal paints the crown, then the trunk.
// snow 0..1: snow settles on the top of the crown.
export function Tree({position = [0, 0, 0], trunk = 1, crown = 0.9, color = look.pigments.hookersGreen,
  bark = look.pigments.rawUmber, reveal = 1, seed = 3, lean = 0, snow = 0}) {
  const geometry = useMemo(() => blobGeometry(crown, seed), [crown, seed]);
  const cy = trunk + crown;
  return (
    <group position={position} rotation={[0, 0, lean]}>
      <mesh position={[0, (trunk + crown * 0.5 - 0.25) / 2, 0]}>
        <cylinderGeometry args={[0.09, 0.14, trunk + crown * 0.5 + 0.25, 12]} />{/* runs up into the flattened crown */}
        <Paint color={bark} reveal={sub(reveal, 0.4, 1)} from={add(position, [0, trunk, 0])} spread={trunk * 1.2} seed={seed}
          highlight={0.12} />
      </mesh>
      <mesh geometry={geometry} position={[0, cy, 0]}>
        <Paint color={color} reveal={sub(reveal, 0, 0.75)} from={add(position, [-crown * 0.3, cy + crown * 0.6, 0])}
          spread={crown * 2.2} seed={seed + 1} granulation={0.6} snow={snow} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------ Figure

// A bean-shaped character about 1 high, with a head, two eyes and one arm raised to wave (`wave` swings it, radians).
export function Figure({position = [0, 0, 0], facing = 0.5, color = '#eda24a', eyes = '#2c3140', wave = 0, reveal = 1, seed = 4}) {
  const from = add(position, [0, 1, 0]);
  const body = {reveal: sub(reveal, 0, 0.7), from, spread: 1.2, seed};
  return (
    <group position={position} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.5, 0]}>
        <capsuleGeometry args={[0.27, 0.46, 8, 24]} />
        <Paint color={color} {...body} />
      </mesh>
      <group position={[0.22, 0.58, 0]} rotation={[0, 0, -0.55 + wave]}>
        <mesh position={[0, 0.2, 0]}>
          <capsuleGeometry args={[0.06, 0.3, 4, 12]} />
          <Paint color={color} {...body} />
        </mesh>
      </group>
      <mesh position={[-0.26, 0.38, 0.02]} rotation={[0, 0, 0.35]}>
        <capsuleGeometry args={[0.06, 0.22, 4, 12]} />
        <Paint color={color} {...body} />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} position={[x, 0.76, 0.25]} userData={NO_SHADOW}>
          <sphereGeometry args={[0.04, 12, 8]} />
          <Paint color={eyes} reveal={sub(reveal, 0.65, 1)} from={from} spread={1} seed={seed + 1} glaze={0} highlight={0} modelling={0} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Boat

const hullGeometry = () => {
  const s = new THREE.Shape();
  s.moveTo(-0.7, 0);
  s.quadraticCurveTo(0, 0.5, 0.7, 0);
  s.quadraticCurveTo(0, -0.5, -0.7, 0);
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.22, bevelEnabled: false, curveSegments: 24});
  g.rotateX(-Math.PI / 2);
  return g;
};
const sailGeometry = () => {
  const s = new THREE.Shape();
  s.moveTo(0.06, 0.32); s.lineTo(0.06, 1.1); s.lineTo(0.62, 0.32); s.closePath();
  return new THREE.ShapeGeometry(s);
};
// The rowing boat: the lower half of a long ellipsoid, open on top, its rim above the water, so the low camera of a
// landscape sees a curved hull and a little of the inside. The sailing hull is a flat slab the sail hides; without
// the sail that slab read as a plank floating on the sea.
const rowHullGeometry = () => {
  const g = new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  g.scale(0.7, 0.3, 0.26);
  g.translate(0, 0.16, 0);
  return g;
};

// A small sailing boat; `roll` tilts it (radians), e.g. sway(frame, {amplitude: 0.05}).
// sail: false makes it a rowing boat (no mast, no sail). scale: the whole boat (1 = 1.4 long).
// pencil: false leaves it out of the underdrawing (a boat that sails would drag its pencil lines along).
export function Boat({position = [0, 0, 0], rotation = 0, roll = 0, scale = 1, hull = look.pigments.burntSienna,
  sail = '#f4efe4', reveal = 1, seed = 5, pencil = true}) {
  const parts = useMemo(() => ({hull: hullGeometry(), row: rowHullGeometry(), sail: sailGeometry()}), []);
  const from = add(position, [0, 0.6 * scale, 0]);
  return (
    <group position={position} rotation={[roll, rotation, 0]} scale={scale} userData={{watercolorNoPencil: !pencil}}>
      <mesh geometry={sail ? parts.hull : parts.row}>
        <Paint color={hull} side={sail ? THREE.FrontSide : THREE.DoubleSide} reveal={sail ? sub(reveal, 0, 0.6) : reveal}
          from={from} spread={1.2 * scale} seed={seed} />
      </mesh>
      {sail && (
        <>
          <mesh position={[0.06, 0.65, 0]}>
            <cylinderGeometry args={[0.02, 0.025, 0.95, 8]} />
            <Paint color={look.pigments.rawUmber} reveal={sub(reveal, 0.3, 0.8)} from={from} spread={1.2 * scale} seed={seed} />
          </mesh>
          <mesh geometry={parts.sail}>
            <Paint color={sail} side={THREE.DoubleSide} reveal={sub(reveal, 0.4, 1)} from={from} spread={1.4 * scale}
              seed={seed + 1} highlight={0.9} glaze={0.35} />
          </mesh>
        </>
      )}
    </group>
  );
}

// ------------------------------------------------------------------ River

// A ribbon of water along `points` ([x, z] pairs) at height y, `width` wide (wider towards the last point).
// glints 0..1: short dashes of paper left unpainted across it (light on the water).
export function River({points = [[-8, -10], [-2, -3], [1, 1], [-1, 6]], y = 0, width = 1.2, widen = 1.8,
  color = look.pigments.cerulean, reveal = 1, from, seed = 6, glints = 0}) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)));
    const n = 160, pos = [], idx = [], up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      side.crossVectors(up, t).normalize();
      const w = (width * (1 + (widen - 1) * u) / 2) * (1 + 0.18 * noise3(u * 9, 0.5, 0.5, seed));
      pos.push(p.x + side.x * w, y, p.z + side.z * w, p.x - side.x * w, y, p.z - side.z * w);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), y, width, widen, seed]);
  const start = [points[0][0], y, points[0][1]];
  const span = points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  return (
    <mesh geometry={geometry}>
      <Paint color={color} side={THREE.DoubleSide} reveal={reveal} from={from || start} spread={span * 0.75} seed={seed}
        highlight={0.25} modelling={0} granulation={0.9} glaze={0.12} glints={glints} />
    </mesh>
  );
}

// ------------------------------------------------------------------ SunDisc

// The sun as a flat round wash (no shading, casts no shadow). Put it far away in the direction of the light.
// pencil: false leaves it out of the underdrawing (a setting sun).
export function SunDisc({position = [8, 9, -12], radius = 0.9, color = '#f6cf6a', reveal = 1, seed = 7, pencil = true}) {
  return (
    <mesh position={position} userData={{...NO_SHADOW, watercolorNoPencil: !pencil}}>
      <sphereGeometry args={[radius, 32, 16]} />
      <Paint color={color} reveal={reveal} from={add(position, [-radius * 0.5, radius * 0.5, 0])} spread={radius * 1.4}
        seed={seed} glaze={0} highlight={0} modelling={0} granulation={0.3} />
    </mesh>
  );
}

// ------------------------------------------------------------------ Sea (and lakes)

// Flat water at `position` (its centre), `size` [width along x, depth along z]; round: an oval lake instead of a sheet.
// glints 0..1 leave dashes of paper on it (light on the water).
export function Sea({position = [0, 0, 0], size = [60, 40], round = false, color = '#8fb4d6', glints = 0.6, reveal = 1, from,
  seed = 8}) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} scale={round ? [size[0] / 2, size[1] / 2, 1] : [1, 1, 1]}>
      {round ? <circleGeometry args={[1, 96]} /> : <planeGeometry args={size} />}
      <Paint color={color} reveal={reveal} from={from || add(position, [-size[0] * 0.3, 0, -size[1] * 0.3])}
        spread={Math.max(size[0], size[1]) * 0.8} seed={seed} highlight={0.25} modelling={0} granulation={0.9} glaze={0.12}
        glints={glints} />
    </mesh>
  );
}

// ------------------------------------------------------------------ Mountain

// A rocky peak whose foot is at `position`, `height` tall over `radius`; snow 0..1 is the share of the height under a
// cap of snow (0 = none). Painted from the peak down, faceted (flat shading reads as rock planes).
const peakGeometry = (radius, height, seed, capOf = null) => {
  const rings = capOf ? 14 : 40, segs = 96, pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const edge = capOf ? capOf * (1 + 0.35 * noise3(Math.cos(a) * 2, Math.sin(a) * 2, 0.5, seed + 5)) : 1.15;
      const u = (i / rings) * edge;
      const x = Math.cos(a) * u * radius, z = Math.sin(a) * u * radius;
      const profile = u <= 1 ? Math.pow(1 - u, 1.5) : -(u - 1) * 0.6;
      const rock = 0.16 * fbm2(x / (radius * 0.3), z / (radius * 0.3), {octaves: 3, seed}) * smooth(0, 0.25, u);
      pos.push(x, height * (profile + rock) + (capOf ? 0.04 : 0), z);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

export function Mountain({position = [0, 0, 0], radius = 8, height = 5, color = '#9aa4c0', snow = 0, reveal = 1, seed = 9}) {
  const parts = useMemo(() => ({
    rock: peakGeometry(radius, height, seed),
    cap: snow > 0 ? peakGeometry(radius, height, seed, 1 - Math.pow(1 - snow, 1 / 1.5)) : null,
  }), [radius, height, seed, snow]);
  const from = add(position, [0, height, 0]);
  return (
    <group position={position}>
      <mesh geometry={parts.rock}>
        <Paint color={color} flatShading reveal={sub(reveal, 0, 0.8)} from={from} spread={radius * 1.3} seed={seed}
          granulation={0.7} modelling={0.5} />
      </mesh>
      {parts.cap && (
        <mesh geometry={parts.cap}>
          <Paint color="#f2f1f3" flatShading reveal={sub(reveal, 0.3, 1)} from={from} spread={radius * 0.8} seed={seed + 1}
            highlight={0.9} glaze={0.5} />
        </mesh>
      )}
    </group>
  );
}

// ------------------------------------------------------------------ Pine and Forest

// A conifer: three stacked cones on a short trunk, `height` tall. Painted from the top down.
export function Pine({position = [0, 0, 0], height = 2, radius = 0.6, color = '#5f8f72', bark = look.pigments.rawUmber,
  reveal = 1, seed = 10}) {
  const from = add(position, [0, height, 0]);
  const tiers = [[0.3, 1, 0.5], [0.52, 0.8, 0.42], [0.72, 0.58, 0.32]];   // base height, radius, cone height (× height)
  return (
    <group position={position}>
      <mesh position={[0, height * 0.16, 0]}>
        <cylinderGeometry args={[radius * 0.1, radius * 0.14, height * 0.32, 8]} />
        <Paint color={bark} reveal={sub(reveal, 0.5, 1)} from={from} spread={height * 1.1} seed={seed} highlight={0.1} />
      </mesh>
      {tiers.map(([y, r, h], i) => (
        <mesh key={i} position={[0, height * (y + h / 2), 0]}>
          <coneGeometry args={[radius * r, height * h, 14]} />
          <Paint color={color} reveal={sub(reveal, 0, 0.8)} from={from} spread={height * 1.2} seed={seed + i} granulation={0.6} />
        </mesh>
      ))}
    </group>
  );
}

// Pines scattered over `size` [x, z] around `position`, `count` of them, `height` [min, max]. ground: a function
// ([x, z]) => y to stand them on a Hill (e.g. (p) => hillHeight(p, hill)). They are painted from the back to the front.
export function Forest({position = [0, 0, 0], size = [10, 5], count = 14, height = [1.4, 2.4], ground = null,
  color = '#5f8f72', reveal = 1, seed = 11}) {
  const trees = useMemo(() => {
    const rnd = seeded(`forest-${seed}`);
    return Array.from({length: count}, () => {
      const x = position[0] + (rnd() - 0.5) * size[0], z = position[2] + (rnd() - 0.5) * size[1];
      return {x, z, h: height[0] + rnd() * (height[1] - height[0]), shade: rnd()};
    }).sort((a, b) => a.z - b.z);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position[0], position[2], size[0], size[1], count, height[0], height[1], seed]);
  return trees.map((t, i) => {
    const k = (i / Math.max(count - 1, 1)) * 0.6;
    const c = '#' + new THREE.Color(color).lerp(new THREE.Color('#3f6b5a'), t.shade * 0.5).getHexString();
    return (
      <Pine key={i} position={[t.x, ground ? ground([t.x, t.z]) : position[1], t.z]} height={t.h} radius={t.h * 0.3}
        color={c} reveal={sub(reveal, k, k + 0.4)} seed={seed + i * 3} />
    );
  });
}

// ------------------------------------------------------------------ OliveTree

// A gnarled trunk under three silvery clumps, about 1.6 × `size` tall. Crown first, then the trunk.
export function OliveTree({position = [0, 0, 0], size = 1, color = '#a7b07e', bark = '#8d7a63', reveal = 1, seed = 12}) {
  const blob = useMemo(() => blobGeometry(0.5, seed), [seed]);
  const clumps = [[-0.32, 1.25, 0.05, 0.85], [0.3, 1.3, -0.1, 0.9], [0, 1.6, 0.08, 0.8]];
  const from = add(position, [-0.3 * size, 1.9 * size, 0]);
  return (
    <group position={position} scale={size}>
      <mesh position={[0.05, 0.45, 0]} rotation={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.09, 0.16, 0.95, 9]} />
        <Paint color={bark} reveal={sub(reveal, 0.45, 1)} from={from} spread={2 * size} seed={seed} highlight={0.1} />
      </mesh>
      <mesh position={[-0.12, 0.95, 0]} rotation={[0, 0, 0.5]}>
        <cylinderGeometry args={[0.05, 0.08, 0.55, 8]} />
        <Paint color={bark} reveal={sub(reveal, 0.45, 1)} from={from} spread={2 * size} seed={seed} highlight={0.1} />
      </mesh>
      {clumps.map(([x, y, z, s], i) => (
        <mesh key={i} geometry={blob} position={[x, y, z]} scale={[s * 1.15, s * 0.75, s]}>
          <Paint color={color} reveal={sub(reveal, i * 0.1, 0.6 + i * 0.1)} from={from} spread={1.6 * size} seed={seed + i}
            granulation={0.65} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ PalmTree

// A curved trunk `height` tall leaning by `lean` (along x), with drooping fronds. Fronds first, then the trunk.
const frondGeometry = (length) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(length * 0.5, length * 0.16, length, 0);
  s.quadraticCurveTo(length * 0.5, -length * 0.16, 0, 0);
  const g = new THREE.ShapeGeometry(s, 12);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, -0.45 * (x * x) / length); }  // the frond droops
  g.computeVertexNormals();
  return g;
};
export function PalmTree({position = [0, 0, 0], height = 3.2, lean = 0.5, color = '#7fa66a', bark = '#b59a74', reveal = 1,
  seed = 13}) {
  const parts = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.2, height * 0.55, 0),
      new THREE.Vector3(lean, height, 0));
    return {trunk: new THREE.TubeGeometry(curve, 24, 0.1, 8, false), frond: frondGeometry(1.5)};
  }, [height, lean]);
  const top = [lean, height, 0];
  const from = add(position, [lean, height + 0.2, 0]);
  return (
    <group position={position}>
      <mesh geometry={parts.trunk}>
        <Paint color={bark} reveal={sub(reveal, 0.4, 1)} from={from} spread={height * 1.1} seed={seed} highlight={0.15} />
      </mesh>
      {Array.from({length: 7}, (_, i) => (
        <mesh key={i} geometry={parts.frond} position={top} rotation={[0, (i / 7) * Math.PI * 2 + seed, 0.15 * Math.sin(i * 2.3)]}>
          <Paint color={color} side={THREE.DoubleSide} reveal={sub(reveal, 0, 0.7)} from={from} spread={1.8} seed={seed + i}
            granulation={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ Lighthouse

// A tapered white tower `height` tall with `stripes` bands of `stripe`, a gallery, a lantern (glow 0..1 lights it) and a
// red cap. Painted from the bottom up.
export function Lighthouse({position = [0, 0, 0], height = 3, radius = 0.42, color = '#f4efe6', stripe = '#c8564a',
  stripes = 2, cap = '#b0574a', glow = 0, reveal = 1, seed = 14}) {
  const n = stripes * 2 + 1, seg = (height * 0.8) / n;
  const from = add(position, [0, 0, radius]);
  const p = (a, b) => sub(reveal, a, b);
  return (
    <group position={position}>
      {Array.from({length: n}, (_, i) => {
        const r0 = radius * (1 - 0.3 * (i / n)), r1 = radius * (1 - 0.3 * ((i + 1) / n));
        return (
          <mesh key={i} position={[0, seg * (i + 0.5), 0]}>
            <cylinderGeometry args={[r1, r0, seg + 0.005, 20]} />
            <Paint color={i % 2 ? stripe : color} reveal={p(0, 0.7)} from={from} spread={height * 1.1} seed={seed + (i % 2)} />
          </mesh>
        );
      })}
      <mesh position={[0, height * 0.8 + 0.03, 0]}>
        <cylinderGeometry args={[radius * 0.95, radius * 0.95, 0.07, 20]} />
        <Paint color={look.pigments.paynesGrey} reveal={p(0.5, 0.85)} from={from} spread={height * 1.2} seed={seed + 2} />
      </mesh>
      <mesh position={[0, height * 0.8 + 0.22, 0]}>
        <cylinderGeometry args={[radius * 0.5, radius * 0.5, 0.32, 16]} />
        <Paint color="#f3dc8a" reveal={p(0.6, 0.9)} from={from} spread={height * 1.2} seed={seed + 3} highlight={0.6} glow={glow} />
      </mesh>
      <mesh position={[0, height * 0.8 + 0.5, 0]}>
        <coneGeometry args={[radius * 0.62, 0.26, 16]} />
        <Paint color={cap} reveal={p(0.7, 1)} from={from} spread={height * 1.2} seed={seed + 4} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------ Building

// A town building: `width` × `depth` plan, `height` tall, rows of windows on the front (+z) and the side (+x), a cornice.
// lit 0..1 lights its windows in a scattered order. Painted wall first, then cornice and windows.
export function Building({position = [0, 0, 0], rotation = 0, width = 1.6, depth = 1.6, height = 3, color = '#e7c9a0',
  cornice = '#b98d6e', window: glass = '#7f93b4', lit = 0, reveal = 1, seed = 15}) {
  const windows = useMemo(() => {
    const rows = Math.max(1, Math.floor((height - 0.5) / 0.62)), out = [];
    const rnd = seeded(`building-${seed}`);
    for (const [face, span] of [['front', width], ['side', depth]]) {
      const cols = Math.max(1, Math.floor(span / 0.5));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const t = (c + 0.5) / cols - 0.5, y = 0.45 + r * 0.62 + 0.2;
        out.push({face, pos: face === 'front' ? [t * span, y, depth / 2 + 0.01] : [width / 2 + 0.01, y, t * span], order: rnd()});
      }
    }
    return out;
  }, [width, depth, height, seed]);
  const c = Math.cos(rotation), s = Math.sin(rotation);
  const at = (v) => [position[0] + v[0] * c + v[2] * s, position[1] + v[1], position[2] - v[0] * s + v[2] * c];
  const from = at([-width / 2, height, depth / 2]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, height / 2 - 0.15, 0]}>
        <boxGeometry args={[width, height + 0.3, depth]} />
        <Paint color={color} reveal={sub(reveal, 0, 0.65)} from={from} spread={Math.max(height, width) * 1.3} seed={seed} />
      </mesh>
      <mesh position={[0, height + 0.05, 0]}>
        <boxGeometry args={[width + 0.12, 0.12, depth + 0.12]} />
        <Paint color={cornice} reveal={sub(reveal, 0.45, 0.85)} from={from} spread={width * 1.5} seed={seed + 1} />
      </mesh>
      {windows.map((w, i) => (
        <mesh key={i} position={w.pos}>
          <boxGeometry args={w.face === 'front' ? [0.24, 0.32, 0.03] : [0.03, 0.32, 0.24]} />
          <Paint color={glass} reveal={sub(reveal, 0.6 + w.order * 0.3, 0.75 + w.order * 0.25)} from={at(w.pos)} spread={0.4}
            seed={seed + 2 + (i % 5)} highlight={0.2} glow={sub(lit, w.order * 0.8, w.order * 0.8 + 0.2)} />
        </mesh>
      ))}
    </group>
  );
}
