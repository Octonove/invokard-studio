// The pieces of a neon sign: tubes, text made of tubes, the board they hang on, and sparks.
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seeded} from '../shared.js';
import {look} from './look.js';
import {buildTube, buildWire, hardwareMaterial, tubeFor, tubeMaterial, vec3} from './tube.js';
import {fontState, textStrokes} from './text.js';
import {neonIcon} from './icons.js';

const T = look.tube;
const HOT = new THREE.Color(1, 0.8, 0.55).multiplyScalar(9);
const SPARK_LIGHT = '#ffc37a';
const pick = (v, i, ch) => (typeof v === 'function' ? v(i, ch) : Array.isArray(v) ? v[i % v.length] : v);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Sets the uniforms of a tube material for this frame. wave: {origin, radius, width = 0.08, color = '#ffffff'} or null.
const drive = (mat, hw, {reveal, glass, on, intensity, color, core, tip, tail = 0, wave = null}) => {
  const u = mat.userData.uniforms;
  u.uReveal.value = reveal; u.uGlass.value = glass ? 1 : 0; u.uOn.value = on; u.uIntensity.value = intensity;
  u.uColor.value.set(color); u.uCore.value = core; u.uTip.value = tip; u.uTipHeat.value = T.tipHeat; u.uTail.value = tail;
  if (wave) {
    u.uWave.value.set(wave.origin, wave.radius, wave.width || 0.08, 1);
    u.uWaveColor.value.set(wave.color || '#ffffff');
  } else u.uWave.value.set(0, 0, 0, 0);
  if (hw) { hw.userData.uniforms.uReveal.value = reveal; hw.userData.uniforms.uGlass.value = glass ? 1 : 0; }
};

// How much of a wave has reached local x (0..1), for the lights that go with a tube.
export const waveCover = (wave, x) => (wave ? clamp01((wave.radius - Math.abs(x - wave.origin)) / (wave.width || 0.08)) : 1);

// Where a light sits for a point on a tube: in front of it when mounted (so it washes the wall), on it otherwise.
const lightAt = (p, mount) => [p.x, p.y, p.z + (mount ? 0.3 : 0)];

// ---------------------------------------------------------------- NeonTube
// One bent glass tube along `points` (or a THREE.Curve). reveal 0..1: how far the light has run along it;
// on 0..1: brightness (use flicker/hum). glass: show the unlit glass ahead of the light (false: the tube draws itself
// out of nothing). mount: supports, black-painted return bends and electrode boots into the wall at z = 0.
// corners > 0 reads points as a polyline whose corners are bent with that radius (for angular shapes).
// tail > 0: only that fraction of the tube behind the light glows (a light trail; with glass off, nothing else shows).
// wave: {origin, radius, width, color}: only the part within `radius` of x = origin glows, its front in `color`.
export function NeonTube({points, curve, closed = false, corners = 0, radius = T.radius, color = look.colors.pink, on = 1,
  reveal = 1, glass = true, intensity = T.intensity, core = T.core, mount = true, standoff = T.standoff,
  supportEvery = T.supportEvery, lights = true, spill = 1, spark = true, tail = 0, wave = null, position, rotation, scale}) {
  const built = tubeFor({points, curve, closed, radius, mount, standoff, supportEvery, corners});
  const mat = useMemo(tubeMaterial, []);
  const hw = useMemo(() => hardwareMaterial(), []);
  const fullLength = built.curve.getLength();
  const drawing = reveal > 0 && reveal < 1;
  const span = built.u1 - built.u0;
  const cut = reveal <= 0 ? -1 : reveal >= 1 ? 2 : built.u0 + span * reveal;
  drive(mat, hw, {reveal, glass, on, intensity, color, core, tip: spark && drawing ? 0.09 / fullLength : 0,
    tail: tail * span, wave});

  const count = lights ? Math.max(1, Math.min(4, Math.round(built.length / 1.1))) : 0;
  const lamps = [];
  for (let k = 0; k < count; k++) {
    const u = built.u0 + span * (k + 0.5) / count;
    const p = built.curve.getPointAt(u);
    const lit = clamp01((cut - u) / (0.15 * span) + 0.35) * (tail > 0 ? clamp01(1 - (cut - u) / (tail * span)) : 1);
    lamps.push({p: lightAt(p, mount), i: look.spill.intensity * spill * on * lit * waveCover(wave, p.x) * intensity / T.intensity});
  }
  const head = drawing ? built.curve.getPointAt(Math.min(1, Math.max(0, cut))) : new THREE.Vector3();
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={built.tube} material={mat} />
      {built.hardware && <mesh geometry={built.hardware} material={hw} />}
      {lamps.map((l, k) => (
        <pointLight key={k} position={l.p} color={color} intensity={l.i} distance={look.spill.distance} decay={look.spill.decay} />
      ))}
      {spark && (
        <>
          <mesh position={head} visible={drawing}>
            <sphereGeometry args={[radius * 1.15, 14, 10]} />
            <meshBasicMaterial color={HOT} />
          </mesh>
          <pointLight position={lightAt(head, mount)} color={SPARK_LIGHT} intensity={drawing ? 0.9 * spill : 0}
            distance={2.5} decay={1.6} />
        </>
      )}
    </group>
  );
}

// Where the light of a tube is while it draws itself (null when reveal is 0 or 1): the emitter for <Sparks>.
// Pass the same shape options as the NeonTube it follows.
export function tubeHead(points, reveal, {curve, closed = false, corners = 0, radius = T.radius, mount = true,
  standoff = T.standoff, supportEvery = T.supportEvery} = {}) {
  if (!(reveal > 0 && reveal < 1)) return null;
  const b = tubeFor({points, curve, closed, radius, mount, standoff, supportEvery, corners});
  const p = b.curve.getPointAt(b.u0 + (b.u1 - b.u0) * reveal);
  return [p.x, p.y, p.z];
}

// ---------------------------------------------------------------- NeonIcon
// An icon of NEON_ICONS (by name) or any {strokes: [{points, closed, corners}]}, `size` metres on its larger side,
// centred on `position`. reveal 0..1 draws its strokes one after another, each for a share of the time that matches
// its length. A small closed loop (under `bare` metres round: a pepperoni, a key hole) is bent without electrodes,
// whose return bends would turn it into a hook; so is a stroke marked {bare: true} (one that ends against another).
// `on` is a value or a function (stroke index) => value, so the strokes can strike one by one like letters.
const perimeter = (pts, closed) => pts.reduce((a, p, k) => (k < pts.length - 1 || closed
  ? a + Math.hypot(pts[(k + 1) % pts.length][0] - p[0], pts[(k + 1) % pts.length][1] - p[1]) : a), 0);
const iconPlan = (icon, size, bare) => {
  const {strokes} = neonIcon(icon);
  const parts = strokes.map((s) => {
    const points = s.points.map(([x, y]) => [x * size, y * size]);
    const length = perimeter(points, s.closed);
    return {points, closed: s.closed, corners: s.corners * size, length, small: !!s.bare || (s.closed && length < bare)};
  });
  const total = parts.reduce((a, p) => a + p.length, 0);
  let at = 0;
  for (const p of parts) { p.from = at / total; at += p.length; p.to = at / total; }
  return parts;
};
const share = (p, reveal) => clamp01((reveal - p.from) / (p.to - p.from));

export function NeonIcon({icon, size = 1, position, rotation, color = look.colors.pink, on = 1, reveal = 1, glass = true,
  radius = T.radius, intensity = T.intensity, core = T.core, mount = true, bare = 0.5, lights = true, spill = 1, spark = true,
  wave = null}) {
  const plan = useMemo(() => iconPlan(icon, size, bare), [icon, size, bare]);
  return (
    <group position={position} rotation={rotation}>
      {plan.map((p, k) => (
        <NeonTube key={k} points={p.points} closed={p.closed} corners={p.corners} radius={radius} color={color}
          on={typeof on === 'function' ? on(k) : on}
          reveal={share(p, reveal)} glass={glass} intensity={intensity} core={core} mount={mount && !p.small}
          lights={lights && k < 4} spill={spill} spark={spark} wave={wave} />
      ))}
    </group>
  );
}

// Where the drawing light of a NeonIcon is (null when it is not drawing): the emitter for <Sparks>. Same options as
// the icon; the result is in the icon's own coordinates (put the Sparks in the same group).
export function iconHead(icon, reveal, {size = 1, radius = T.radius, mount = true, bare = 0.5} = {}) {
  for (const p of iconPlan(icon, size, bare)) {
    const r = share(p, reveal);
    if (r > 0 && r < 1) return tubeHead(p.points, r, {closed: p.closed, corners: p.corners, radius, mount: mount && !p.small});
  }
  return null;
}

// ---------------------------------------------------------------- NeonText
// Text bent in glass: each letter traced from the font and outlined by tubes. size is the height of a capital in
// metres. on, reveal and color take a value or a function (index, char) => value, so letters can strike one by one.
export function NeonText({text, font = 'Inter', weight = 700, size = 0.5, color = look.colors.pink, on = 1, reveal = 1,
  glass = true, radius, intensity = T.intensity, core = T.core, align = 'center', letterSpacing = 0.08,
  lineHeight = 1.5, outline = 0.025, stroke = 'auto', mount = true, standoff = T.standoff, supportEvery = T.supportEvery, lights = true,
  spill = 1, wires = false, maxWidth = 0, maxHeight = 0, position, rotation, scale}) {
  const state = fontState(font, weight, text);
  const [ready, setReady] = useState(state.ready);
  const wait = useRef(null);
  if (!ready && wait.current === null) wait.current = delayRender(`neon text "${text}"`);
  useEffect(() => { if (!ready) state.promise.then(() => setReady(true)); }, [ready, state]);
  const advance = useThree((s) => s.advance);
  useLayoutEffect(() => {                              // the font arrived after the scene was drawn: draw it again
    if (ready && wait.current !== null && wait.current >= 0) {
      advance(performance.now());
      continueRender(wait.current);
      wait.current = -1;
    }
  });

  const letters = useMemo(() => {
    if (!ready) return [];
    const glyphsAt = (s) => {
      const rr = radius || Math.max(0.006, s * 0.045);
      return textStrokes({text, family: font, weight, letterSpacing, lineHeight, align, outline, bend: (rr * 2.4) / s,
        mode: stroke, radius: rr / s}).letters;
    };
    // fit: the cap height shrinks from `size` until the whole text is within maxWidth x maxHeight metres
    let s = size;
    if (maxWidth || maxHeight) {
      const pts = glyphsAt(size).flatMap((g) => g.strokes.flatMap((t) => t.points));
      const span = (k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])) || 1;
      s = Math.min(size, maxWidth ? maxWidth / span(0) : Infinity, maxHeight ? maxHeight / span(1) : Infinity);
    }
    const r = radius || Math.max(0.006, s * 0.045);
    const glyphs = glyphsAt(s);
    let previous = null;
    return glyphs.map((g) => {
      // a small closed loop (a dot, a little counter) is bent without electrodes: their return bends would make it a hook
      const tubes = g.strokes.map(({points, closed}) => buildTube({points: points.map(([x, y]) => [x * s, y * s, 0]),
        closed, radius: r, mount: mount && !(closed && perimeter(points, true) < 1), standoff, supportEvery}));
      const hwParts = tubes.map((t) => t.hardware).filter(Boolean);
      if (mount && wires) {                            // wire the electrodes in series, letter to letter
        for (const t of tubes) {
          if (previous) hwParts.push(buildWire(previous, t.ends[0], {radius: r * 0.3}));
          previous = t.ends[1];
        }
      }
      const box = new THREE.Box3();
      tubes.forEach((t) => { t.tube.computeBoundingBox(); box.union(t.tube.boundingBox); });
      const centre = box.getCenter(new THREE.Vector3());
      return {
        char: g.char, index: g.index, centre, width: (box.max.x - box.min.x) / s,   // in cap heights
        tube: mergeGeometries(tubes.map((t) => t.tube)),
        hardware: hwParts.length ? mergeGeometries(hwParts) : null,
        tubeMat: tubeMaterial(), hwMat: hardwareMaterial(),
      };
    });
  }, [ready, text, font, weight, size, radius, maxWidth, maxHeight, letterSpacing, lineHeight, align, outline, stroke, mount, standoff,
    supportEvery, wires]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {letters.map((L) => {
        const i = L.index;
        const o = pick(on, i, L.char), c = pick(color, i, L.char), rv = pick(reveal, i, L.char);
        drive(L.tubeMat, L.hwMat, {reveal: rv, glass, on: o, intensity, color: c, core, tip: 0});
        return (
          <group key={i}>
            <mesh geometry={L.tube} material={L.tubeMat} />
            {L.hardware && <mesh geometry={L.hardware} material={L.hwMat} />}
            {lights && (
              <pointLight position={lightAt(L.centre, mount)} color={c} distance={look.spill.distance} decay={look.spill.decay}
                intensity={look.spill.intensity * spill * o * (rv > 0 ? 1 : 0) * (0.3 + L.width * 0.3) * intensity / T.intensity} />
            )}
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------- NeonSign
// A sign board on the wall: smoked acrylic on four stand-off bolts, a transformer box and its power cable running down
// the wall to the floor. Children are placed on the board's face (z = 0 there), so tubes stand off the acrylic.
function roundedBoard(w, h, r, depth) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6});
}

export function NeonSign({width = 3, height = 1, position = [0, 1.5, 0], rotation, board = true, boardColor = '#0c0c10',
  gap = 0.05, transformer = true, cable = true, floorY = 0, children}) {
  const thick = 0.018;
  const geo = useMemo(() => roundedBoard(width, height, Math.min(width, height) * 0.08, thick), [width, height]);
  const face = board ? gap + thick + 0.004 : 0;
  const tx = width / 2 - 0.32, ty = -height / 2 - 0.16;
  const down = useMemo(() => {
    if (!cable || !transformer) return null;
    const bottom = floorY - vec3(position).y;
    return buildWire([tx + 0.08, ty - 0.06, 0], [tx + 0.2, bottom - 0.02, 0], {radius: 0.007, sag: 0.04});
  }, [cable, transformer, tx, ty, floorY, position && position[1]]);
  const leads = useMemo(() => (transformer && board
    ? mergeGeometries([buildWire([tx - 0.06, ty + 0.05, 0], [tx - 0.2, -height / 2 + 0.05, 0], {radius: 0.006, sag: 0.1}),
      buildWire([tx + 0.02, ty + 0.05, 0], [tx + 0.12, -height / 2 + 0.06, 0], {radius: 0.006, sag: 0.1})])
    : null), [transformer, board, tx, ty, height]);
  const bolts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => [sx * (width / 2 - 0.07), sy * (height / 2 - 0.07)]);
  return (
    <group position={position} rotation={rotation}>
      {board && (
        <>
          <mesh geometry={geo} position-z={gap}>
            {/* a satin coat: a glossier one mirrors each letter's spill light as a hot dot, which by a comma reads as «;» */}
            <meshPhysicalMaterial color={boardColor} roughness={0.45} metalness={0} clearcoat={0.6} clearcoatRoughness={0.4} />
          </mesh>
          {bolts.map(([x, y], k) => (
            <group key={k} position={[x, y, 0]}>
              <mesh rotation-x={Math.PI / 2} position-z={face / 2}>
                <cylinderGeometry args={[0.011, 0.011, face, 12]} />
                <meshStandardMaterial color="#9a9ca3" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh rotation-x={Math.PI / 2} position-z={face + 0.004}>
                <cylinderGeometry args={[0.02, 0.02, 0.008, 16]} />
                <meshStandardMaterial color="#b9bcc4" metalness={0.95} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </>
      )}
      {transformer && (
        <group position={[tx, ty, 0.05]}>
          <mesh>
            <boxGeometry args={[0.34, 0.13, 0.09]} />
            <meshStandardMaterial color="#3b3e44" metalness={0.7} roughness={0.45} />
          </mesh>
          <mesh position={[0.13, 0.03, 0.046]}>
            <circleGeometry args={[0.006, 12]} />
            <meshBasicMaterial color={new THREE.Color(4, 0.3, 0.2)} />
          </mesh>
        </group>
      )}
      {down && <mesh geometry={down}><meshStandardMaterial color="#0c0c0c" roughness={0.5} /></mesh>}
      {leads && <mesh geometry={leads}><meshStandardMaterial color="#0c0c0c" roughness={0.5} /></mesh>}
      <group position-z={face}>{children}</group>
    </group>
  );
}

// ---------------------------------------------------------------- Sparks
// Hot sparks thrown from a moving point. at(frame) gives the emitter position ([x, y, z] or null when idle) for any
// frame; each spark is re-launched from its birth frame, so a frame is the same however it is reached.
const SPARK_SHADER = {
  vertexShader: /* glsl */ `
    attribute float aHeat;
    varying float vHeat;
    uniform float uSize, uScale;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = max(1.5, uSize * uScale / -mv.z);
      vHeat = aHeat;
    }`,
  fragmentShader: /* glsl */ `
    varying float vHeat;
    uniform vec3 uColor;
    uniform float uIntensity;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.05, d);
      vec3 c = mix(uColor * vec3(1.0, 0.45, 0.2), uColor + 0.6, vHeat) * uIntensity * vHeat;
      gl_FragColor = vec4(c * a, 1.0);
    }`,
};

export function Sparks({at, count = 3, life = 16, speed = 1.8, gravity = -6, size = 0.016, color = '#ffc070',
  intensity = 4, floorY = 0, seed = 'sparks', head = 0}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {size: view, camera} = useThree();
  const max = count * life * 3;
  const {geometry, material} = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(max), 1));
    const m = new THREE.ShaderMaterial({...SPARK_SHADER, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {uSize: {value: size}, uScale: {value: 1}, uColor: {value: new THREE.Color(color)}, uIntensity: {value: intensity}}});
    return {geometry: g, material: m};
  }, [max]);
  material.uniforms.uSize.value = size;
  material.uniforms.uColor.value.set(color);
  material.uniforms.uIntensity.value = intensity;
  material.uniforms.uScale.value = view.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov || 40) / 2);
  const pos = geometry.attributes.position.array, heat = geometry.attributes.aHeat.array;
  let n = 0;
  for (let age = 0; age < life; age++) {
    const born = frame - age;
    const p0 = at(born);
    if (!p0) continue;
    const o = vec3(p0);
    for (let k = 0; k < count; k++) {
      const rnd = seeded(`${seed}:${born}:${k}`);
      const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.6 - 0.3, rnd() * 1.2 + 0.2).normalize()
        .multiplyScalar(speed * (0.35 + 0.65 * rnd()));
      const glow = 0.6 + 0.4 * rnd();
      for (let trail = 0; trail < 3; trail++) {
        const t = Math.max(0, age / fps - trail * 0.012);
        let y = o.y + v.y * t + 0.5 * gravity * t * t;
        if (y < floorY) y = floorY + (floorY - y) * 0.25;
        pos[n * 3] = o.x + v.x * t; pos[n * 3 + 1] = y; pos[n * 3 + 2] = o.z + v.z * t;
        heat[n] = Math.pow(1 - age / life, 1.5) * glow * (1 - trail * 0.3);
        n++;
      }
    }
  }
  geometry.setDrawRange(0, n);
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aHeat.needsUpdate = true;
  geometry.computeBoundingSphere();
  const now = head > 0 ? at(frame) : null;            // head: a hot point of that radius where the emitter is now
  return (
    <>
      <points geometry={geometry} material={material} frustumCulled={false} />
      {head > 0 && (
        <mesh position={now || [0, 0, 0]} visible={Boolean(now)}>
          <sphereGeometry args={[head, 14, 10]} />
          <meshBasicMaterial color={HOT} />
        </mesh>
      )}
    </>
  );
}
