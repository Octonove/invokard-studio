// The pieces of the paper style: cards with thickness and a darker cut edge, the pop-up hinge, contact shadows, wires,
// trees, hills, mounds, clouds, flames, smoke, banners, bunting, scraps, houses, a page and a table. Every animated
// piece reads the frame with useCurrentFrame() and computes its pose from it alone.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {seeded} from '../shared.js';
import {cardMaterials, paperMaterial} from './material.js';
import {blobTexture, hatch, tiles, wood} from './textures.js';
import {blob, cardGeometry, cachedGeometry, cloud, flame, hill, rect} from './shapes.js';
import {flutter, popUp, POP} from './motion.js';
import {PALETTE} from './palette.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ the card

// A flat cut-out with thickness: `points` (an outline from shapes.*, y up) extruded by `thickness`, centred on z = 0.
// The faces carry `color` or `print`; the cut edge is the colour times `edge` (or `edgeColor`). `back` (a colour or
// {color, print}) gives the back face (-z) its own look: a drawbridge's underside, a figure's back.
export const PaperCard = ({points = rect(1, 1), thickness = 0.03, color = PALETTE.paper, print = null, edge = 0.72, edgeColor = null,
  rough = 0.008, seed = 1, holes = [], uvScale = 1, glow = 0, emissive = null, back = null, castShadow = true, receiveShadow = true, ...rest}) => {
  const geometry = cardGeometry(points, {thickness, rough, seed, holes, uvScale, back: !!back});
  const material = cardMaterials({color, print, edge, edgeColor, glow, emissive, back});
  return <mesh geometry={geometry} material={material} castShadow={castShadow} receiveShadow={receiveShadow} {...rest} />;
};

// A solid block of paper (folded box): a BoxGeometry with the paper material on every face.
export const PaperBox = ({size = [1, 1, 1], color = PALETTE.paper, print = null, castShadow = true, receiveShadow = true, ...rest}) => {
  const geometry = cachedGeometry('box|' + size.join(), () => new THREE.BoxGeometry(...size));
  return <mesh geometry={geometry} material={paperMaterial({color: print ? '#ffffff' : color, print})} castShadow={castShadow} receiveShadow={receiveShadow} {...rest} />;
};

// ------------------------------------------------------------------ contact shadow

// A soft shadow on the page right under a piece (on top of the shadow map, which is too sharp to ground small things).
export const ContactShadow = ({width = 1, depth = width, opacity = 0.5, color = PALETTE.umbra, y = 0.004, ...rest}) => {
  const material = useMemo(() => new THREE.MeshBasicMaterial({color, alphaMap: blobTexture(), transparent: true, depthWrite: false}), [color]);
  material.opacity = opacity;
  const geometry = cachedGeometry('plane1', () => new THREE.PlaneGeometry(1, 1));
  return <mesh geometry={geometry} material={material} visible={opacity > 0.005} rotation-x={-Math.PI / 2} scale={[width, depth, 1]} position-y={y} renderOrder={1} {...rest} />;
};

// ------------------------------------------------------------------ the pop-up hinge

// Stands its children up from flat on the page: they lie flat (toward -z, turned by `lie` radians around y) and rise
// on a hinge on the back edge of their footprint (`depth` deep), from frame `at`, with a short bounce; past upright
// they lean on the front edge, so nothing goes through the page. With `squash`, a piece with volume comes folded
// flat against its hinge and opens as it rises (a paper tube in a book). `foldAt` folds it back flat.
// `progress` (0–1) drives it directly instead of the frame. `shadow`: width or [width, depth] of a contact shadow
// that fades in with the piece.
export const PopUp = ({at = 0, foldAt = null, foldFrames = 16, progress = null, config = POP, lie = 0, depth = 0.1, squash = false,
  shadow = null, shadowOpacity = 0.5, children, ...rest}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = progress ?? popUp(frame, {at, foldAt, foldFrames, config, fps});
  const th = (-Math.PI / 2) * (1 - p);
  const pz = th > 0 ? depth / 2 : -depth / 2;
  const sq = squash ? 0.03 + 0.97 * clamp01(p) : 1;
  const [sw, sd] = shadow == null ? [0, 0] : Array.isArray(shadow) ? shadow : [shadow, shadow];
  return (
    <group {...rest}>
      <group rotation-y={lie}>
        <group position-z={pz} rotation-x={th} scale-z={sq}>
          <group position-z={-pz}>
            <group rotation-y={-lie}>{children}</group>
          </group>
        </group>
      </group>
      {shadow != null && <ContactShadow width={sw} depth={sd} opacity={shadowOpacity * smooth(p)} />}
    </group>
  );
};

// ------------------------------------------------------------------ wires and hanging things

// A thin wire between two points (dark, matte), for hanging clouds, birds and suns.
export const Wire = ({from = [0, 0, 0], to = [0, 1, 0], radius = 0.006, color = PALETTE.ink}) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a), L = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const geometry = cachedGeometry('wire', () => new THREE.CylinderGeometry(1, 1, 1, 5));
  return <mesh geometry={geometry} material={paperMaterial({color})} position={a.add(b).multiplyScalar(0.5)} quaternion={q} scale={[radius, L, radius]} castShadow />;
};

// Hangs its children on a wire `length` below this point, swinging like a light pendulum (sway in radians) and
// turning a little on the wire. The children hang from their own origin, so put their top at y = 0.
export const Hanging = ({length = 2, sway = 0.05, twist = 0.15, speed = 1, seed = 0, wire = true, children, ...rest}) => {
  const frame = useCurrentFrame();
  const rx = flutter(frame, {amp: sway, speed, seed}), rz = flutter(frame, {amp: sway, speed: speed * 0.8, seed: seed + 11});
  const ry = flutter(frame, {amp: twist, speed: speed * 0.6, seed: seed + 23});
  return (
    <group {...rest}>
      <group rotation={[rx, 0, rz]}>
        {wire && <Wire from={[0, 0, 0]} to={[0, -length, 0]} />}
        <group position-y={-length} rotation-y={ry}>{children}</group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ nature

// A tree of two crossed cards, each with a lighter layer glued on both sides. kind: 'round' or 'pine'.
// trunk: trunk height; radius: crown radius (round) or half-width (pine); the crown centre sits at trunk + radius.
export const PaperTree = ({kind = 'round', trunk = 1, radius = 0.9, color = PALETTE.leaf, light = PALETTE.leafLight, trunkColor = PALETTE.bark,
  seed = 1, crossed = true, thickness = 0.04, ...rest}) => {
  const cy = trunk + radius;
  const crown = kind === 'pine'
    ? [[-radius, trunk * 0.7], [-radius * 0.35, trunk * 0.7 + radius * 0.9], [-radius * 0.7, trunk * 0.7 + radius * 0.9], [-radius * 0.2, trunk * 0.7 + radius * 1.8],
      [-radius * 0.45, trunk * 0.7 + radius * 1.8], [0, trunk * 0.7 + radius * 2.7], [radius * 0.45, trunk * 0.7 + radius * 1.8], [radius * 0.2, trunk * 0.7 + radius * 1.8],
      [radius * 0.7, trunk * 0.7 + radius * 0.9], [radius * 0.35, trunk * 0.7 + radius * 0.9], [radius, trunk * 0.7]]
    : blob(radius, {seed, lobes: 5, amount: 0.09, y: cy});
  const hi = kind === 'pine'
    ? [[-radius * 0.5, trunk * 0.7 + radius * 1.0], [0, trunk * 0.7 + radius * 2.3], [-radius * 0.05, trunk * 0.7 + radius * 1.0]]
    : blob(radius * 0.62, {seed: seed + 3, lobes: 4, amount: 0.1, x: -radius * 0.18, y: cy + radius * 0.2});
  const print = hatch({base: color, ink: PALETTE.ink, spacing: 26, angle: 45, repeat: [1, 1]});
  const trunkPts = [[-0.07 * radius, 0], [0.07 * radius, 0], [0.045 * radius, trunk + radius * 0.3], [-0.045 * radius, trunk + radius * 0.3]];
  return (
    <group {...rest}>
      {(crossed ? [0, Math.PI / 2] : [0]).map((a, i) => (
        <group key={i} rotation-y={a}>
          <PaperCard points={trunkPts} thickness={thickness * 0.9} color={trunkColor} seed={seed + i} position-z={i ? 0.0 : 0} />
          <PaperCard points={crown} thickness={thickness} color={color} print={print} edgeColor={new THREE.Color(color).multiplyScalar(0.7).getStyle()} seed={seed + i * 5} uvScale={1.4} />
          {[1, -1].map((s) => (
            <PaperCard key={s} points={hi} thickness={thickness * 0.5} color={light} seed={seed + 9 + i} position-z={s * thickness * 0.75} rotation-y={s < 0 ? Math.PI : 0} castShadow={false} />
          ))}
        </group>
      ))}
    </group>
  );
};

// A hill card standing on y = 0, printed with ink shading. Layer several at different depths.
export const PaperHill = ({width = 8, height = 2, color = PALETTE.leaf, ink = PALETTE.leafDeep, seed = 1, thickness = 0.06, ...rest}) => (
  <PaperCard points={hill(width, height, {seed})} thickness={thickness} color={color} edgeColor={new THREE.Color(color).multiplyScalar(0.7).getStyle()}
    print={hatch({base: color, ink, spacing: 34, angle: 45})} uvScale={0.6} seed={seed} {...rest} />
);

// A low mound of stacked contour layers (like layered card topography): `layers` lumpy discs from `radius` down to
// `top` radius, `height` in total. The top layer's surface is at y = height.
export const PaperMound = ({radius = 5, top = 3, height = 0.2, layers = 4, colors = [PALETTE.leafLight, PALETTE.leaf], seed = 1, ...rest}) => {
  const t = height / layers;
  return (
    <group {...rest}>
      {Array.from({length: layers}, (_, i) => {
        const r = radius + ((top - radius) * i) / Math.max(1, layers - 1), c = colors[i % colors.length];
        return (
          <PaperCard key={i} points={blob(r, {seed: seed + i, lobes: 3 + (i % 3), amount: 0.05, n: 72})} thickness={t} color={c}
            print={hatch({base: c, ink: PALETTE.leafDeep, spacing: 40, angle: 45, dots: 60})} uvScale={0.45} seed={seed + i}
            rotation-x={-Math.PI / 2} position-y={t * (i + 0.5)} />
        );
      })}
    </group>
  );
};

// A rock of folded paper: a low faceted polyhedron, squashed and turned by `seed`. Origin on the ground.
export const PaperRock = ({size = 0.5, color = PALETTE.stone, seed = 1, ...rest}) => {
  const r = seeded('rock' + seed);
  const geometry = cachedGeometry('rock|' + (seed % 4), () => new THREE.IcosahedronGeometry(1, 0));
  const s = [size * (0.9 + r() * 0.3), size * (0.55 + r() * 0.2), size * (0.75 + r() * 0.3)];
  return (
    <group {...rest}>
      <mesh geometry={geometry} material={paperMaterial({color})} scale={s} position-y={s[1] * 0.55} rotation={[r() * 0.4, r() * 6.28, r() * 0.4]} castShadow receiveShadow />
    </group>
  );
};

// A cloud of two layered cards (a slightly darker one behind), its top at y = 0 so it hangs from a wire.
export const PaperCloud = ({width = 2, height = 0.9, color = PALETTE.cloud, seed = 1, ...rest}) => {
  const pts = cloud(width, height, {seed});
  const back = cloud(width * 0.9, height * 0.85, {seed: seed + 5});
  return (
    <group {...rest}>
      <group position-y={-height}>
        <PaperCard points={pts} thickness={0.04} color={color} seed={seed} />
        <PaperCard points={back} thickness={0.03} color={new THREE.Color(color).multiplyScalar(0.86).getStyle()} position={[width * 0.08, height * 0.12, -0.05]} seed={seed + 2} />
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ fire, smoke, scraps

// Flames: layered tongues of card (an orange outside, yellow on both faces) that flicker. From frame `at`.
export const PaperFlame = ({height = 0.8, width = 0.4, cards = 3, at = 0, seed = 1, color = PALETTE.fire, core = PALETTE.fireLight, ...rest}) => {
  const frame = useCurrentFrame();
  const list = useMemo(() => {
    const r = seeded('flame' + seed);
    return Array.from({length: cards}, (_, i) => ({a: (i / cards) * Math.PI + r() * 0.3, ph: r() * 6, w: width * (0.8 + r() * 0.3), h: height * (0.75 + r() * 0.35), x: (r() - 0.5) * width * 0.4}));
  }, [cards, seed, width, height]);
  const grow = smooth((frame - at) / 8);
  if (grow <= 0) return null;
  return (
    <group {...rest} scale={grow}>
      {list.map((c, i) => {
        const fl = 1 + 0.16 * Math.sin(frame * 0.9 + c.ph) + 0.08 * Math.sin(frame * 1.73 + c.ph * 2);
        return (
          <group key={i} position-x={c.x} rotation-y={c.a} rotation-z={0.1 * Math.sin(frame * 0.61 + c.ph)} scale={[1, fl, 1]}>
            <PaperCard points={flame(c.w, c.h, {seed: seed + i})} thickness={0.02} color={color} emissive={color} glow={0.5} seed={seed + i} castShadow={false} />
            {[1, -1].map((s) => (
              <PaperCard key={s} points={flame(c.w * 0.55, c.h * 0.62, {seed: seed + i + 9})} thickness={0.015} color={core} emissive={core} glow={0.6}
                position-z={s * 0.02} castShadow={false} />
            ))}
          </group>
        );
      })}
    </group>
  );
};

// Turns its children to face the camera (after the camera has been placed for this frame).
export const Billboard = ({children, ...rest}) => {
  const ref = useRef();
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || !g.parent) return;
    g.parent.updateWorldMatrix(true, false);
    const pq = new THREE.Quaternion();
    g.parent.getWorldQuaternion(pq);
    g.quaternion.copy(pq.invert().multiply(camera.quaternion));
  });
  return <group ref={ref} {...rest}>{children}</group>;
};

// Smoke: puffs of card that leave every `every` frames from `from` (to `until`), rise `rise` units a second, drift,
// grow, swirl and shrink away after `life` frames. They always face the camera.
export const PaperSmoke = ({from = 0, until = Infinity, every = 6, life = 80, rise = 0.9, drift = [0.3, -0.15], size = 0.28,
  color = PALETTE.smoke, dark = PALETTE.smokeDark, seed = 1, ...rest}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const puffs = [];
  for (let b = from + (seed % every); b <= Math.min(frame, until); b += every) {
    const a = frame - b, k = Math.round((b - from) / every);
    if (a < 0 || a > life) continue;
    const t = a / fps, r = seeded(`smoke${seed}:${k}`), ph = r() * 6, R = size * (0.75 + r() * 0.5);
    const grow = (0.15 + 0.95 * (1 - Math.exp(-a / 16))) * smooth((life - a) / 22);
    puffs.push(
      <group key={b} position={[drift[0] * t + 0.12 * Math.sin(t * 2.2 + ph), rise * Math.pow(t, 0.85), drift[1] * t]}>
        <Billboard>
          <group rotation-z={(k % 2 ? 1 : -1) * t * 0.7 + ph} scale={grow * R}>
            <PaperCard points={blob(1, {seed: 300 + (k % 5), lobes: 5, amount: 0.13})} thickness={0.08} color={k % 3 ? color : dark} rough={0.02} seed={k % 5} castShadow={false} />
          </group>
        </Billboard>
      </group>,
    );
  }
  return <group {...rest}>{puffs}</group>;
};

// A burst of paper scraps from `origin` at frame `at`: they fly out, tumble and land flat on y = ground.
export const Scraps = ({at = 0, origin = [0, 1, 0], count = 30, colors = [PALETTE.paper, PALETTE.red, PALETTE.ochre, PALETTE.leaf], speed = 3,
  up = 3.5, size = 0.12, spread = Math.PI * 2, direction = 0, ground = 0, seed = 1}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const bits = useMemo(() => {
    const r = seeded('scraps' + seed);
    return Array.from({length: count}, (_, i) => {
      const az = direction + (r() - 0.5) * spread, sp = speed * (0.5 + r() * 0.8);
      return {vx: Math.cos(az) * sp, vz: Math.sin(az) * sp, vy: up * (0.5 + r() * 0.8), sz: size * (0.6 + r() * 0.8), c: colors[i % colors.length],
        w1: (r() - 0.5) * 22, w2: (r() - 0.5) * 16, yaw: r() * 6.28, tri: r() < 0.5};
    });
  }, [count, seed, speed, up, size, spread, direction, colors]);
  if (frame < at) return null;
  const g = 9.8, t = (frame - at) / fps;
  return (
    <group>
      {bits.map((b, i) => {
        const y0 = origin[1] - ground, tl = (b.vy + Math.sqrt(b.vy * b.vy + 2 * g * Math.max(0, y0))) / g;
        const drag = 0.65;                                                 // paper is light: it slows down sideways
        const tt = Math.min(t, tl), env = 1 - smooth((tt - tl + 0.3) / 0.3);
        const p = [origin[0] + b.vx * tt * drag, Math.max(ground + 0.01, origin[1] + b.vy * tt - 0.5 * g * tt * tt), origin[2] + b.vz * tt * drag];
        const pts = b.tri ? [[-0.5, -0.4], [0.5, -0.3], [0, 0.5]] : [[-0.5, -0.4], [0.45, -0.5], [0.5, 0.4], [-0.4, 0.5]];
        return (
          <group key={i} position={p} rotation={[b.w1 * tt * env, b.yaw + b.w2 * tt, b.w2 * 0.6 * tt * env]}>
            <group rotation-x={-Math.PI / 2} scale={b.sz}>
              <PaperCard points={pts} thickness={0.12} color={b.c} rough={0} seed={i} />
            </group>
          </group>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ flags

// A banner on a pole that waves: the cloth is a chain of hinged card strips (a folded-paper flag), with a swallowtail.
// unfurl: 0 the cloth is folded like an accordion against the pole, 1 open (drive it with a spring to unfurl it).
export const PaperBanner = ({width = 0.8, height = 0.45, color = PALETTE.red, stripe = PALETTE.paper, pole = 1.4, segments = 6, amp = 0.35,
  speed = 1, seed = 0, unfurl = 1, ...rest}) => {
  const frame = useCurrentFrame();
  const sw = width / segments;
  const pleat = (1 - Math.min(1, Math.max(0, unfurl))) * Math.PI * 0.94;
  const chain = (i) => {
    if (i >= segments) return null;
    const fold = i === 0 ? pleat * 0.5 : (i % 2 ? -pleat : pleat);
    const a = (unfurl * (i === 0 ? 0.25 : 1)) * amp * Math.sin(frame * 0.16 * speed - i * 0.9 + seed)
      + unfurl * flutter(frame, {amp: amp * 0.3, speed, seed: seed + i}) + fold;
    const last = i === segments - 1;
    const pts = last ? [[0, 0], [sw, 0], [sw * 0.45, height / 2], [sw, height], [0, height]] : rect(sw + 0.002, height, {centered: false});
    return (
      <group rotation-y={a}>
        <PaperCard points={pts} thickness={0.012} color={color} rough={0.004} seed={seed + i} position-y={-height} />
        {stripe && <PaperCard points={rect(last ? sw * 0.4 : sw + 0.002, height * 0.18, {centered: false, y: height * 0.41})} thickness={0.004} color={stripe}
          rough={0} position={[0, -height, 0.009]} castShadow={false} />}
        {stripe && <PaperCard points={rect(last ? sw * 0.4 : sw + 0.002, height * 0.18, {centered: false, y: height * 0.41})} thickness={0.004} color={stripe}
          rough={0} position={[0, -height, -0.009]} castShadow={false} />}
        <group position-x={sw}>{chain(i + 1)}</group>
      </group>
    );
  };
  return (
    <group {...rest}>
      <PaperBox size={[0.03, pole, 0.03]} color={PALETTE.bark} position-y={pole / 2} />
      <mesh geometry={cachedGeometry('knob', () => new THREE.SphereGeometry(0.035, 10, 8))} material={paperMaterial({color: PALETTE.ochre})} position-y={pole + 0.02} castShadow />
      <group position={[0.015, pole - 0.03, 0]}>{chain(0)}</group>
    </group>
  );
};

// Bunting: a string of triangular pennants between two points, sagging, each pennant swinging on the string.
export const PaperBunting = ({from = [-1, 1, 0], to = [1, 1, 0], count = 9, colors = [PALETTE.red, PALETTE.paper, PALETTE.sea, PALETTE.ochre],
  sag = 0.18, size = 0.16, amp = 0.35, speed = 1, seed = 0}) => {
  const frame = useCurrentFrame();
  const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to);
  const at = (u) => A.clone().lerp(B, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0));
  const segs = 12, parts = [];
  for (let i = 0; i < segs; i++) parts.push(<Wire key={'w' + i} from={at(i / segs).toArray()} to={at((i + 1) / segs).toArray()} radius={0.004} />);
  const dir = B.clone().sub(A).setY(0).normalize(), yaw = Math.atan2(-dir.z, dir.x);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count, p = at(u), swing = amp * Math.sin(frame * 0.14 * speed + i * 0.8 + seed) * 0.6 + flutter(frame, {amp: amp * 0.5, speed, seed: seed + i});
    parts.push(
      <group key={'p' + i} position={p} rotation-y={yaw}>
        <group rotation-x={swing}>
          <PaperCard points={[[-size / 2, 0], [0, -size * 1.25], [size / 2, 0]]} thickness={0.01} color={colors[i % colors.length]} rough={0.003} seed={seed + i} />
        </group>
      </group>,
    );
  }
  return <group>{parts}</group>;
};

// ------------------------------------------------------------------ buildings

// A folded paper house: four wall cards (the gable ends on ±x, so the ridge runs along x), two roof cards with an
// overhang that shows their cut edge, a door and windows glued on the front (+z), and an optional chimney.
// Origin at the centre of the footprint, on the ground. chimney: [x, z] on the roof (or null).
export const PaperHouse = ({width = 2, depth = 2, height = 1.6, roof = 1, overhang = 0.14, wall = PALETTE.paper, wallPrint = null,
  roofColor = PALETTE.terracotta, roofPrint = undefined, door = PALETTE.bark, doorWidth = null, windows = null, windowColor = PALETTE.window,
  frameColor = PALETTE.paper, chimney = null, thickness = 0.04, seed = 1, ...rest}) => {
  const t = thickness, hd = depth / 2, ridge = height + roof;
  const alpha = Math.atan2(roof, hd), L = (hd + overhang) / Math.cos(alpha) + t * 0.5;
  const rp = roofPrint === undefined ? tiles({base: roofColor, repeat: [1, 1]}) : roofPrint;
  const gable = [[-(hd - t), 0], [hd - t, 0], [hd - t, height + (roof * t) / hd], [0, ridge], [-(hd - t), height + (roof * t) / hd]];
  const dw = doorWidth ?? Math.min(0.5, width * 0.26), dh = Math.min(height * 0.62, 0.95);
  const doorPts = [...rect(dw, dh - dw / 2).slice(0, 2), ...Array.from({length: 9}, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * dw / 2, dh - dw / 2 + Math.sin(a) * dw / 2]; })];
  const wins = windows ?? [[-width * 0.3, height * 0.58], [width * 0.3, height * 0.58]];
  const ws = Math.min(0.42, width * 0.2);
  const wallMats = {color: wall, print: wallPrint, edgeColor: new THREE.Color(wall).multiplyScalar(0.72).getStyle()};
  return (
    <group {...rest}>
      {[1, -1].map((s) => (
        <PaperCard key={'fb' + s} points={rect(width, height)} thickness={t} {...wallMats} uvScale={0.6} seed={seed + s} position-z={s * (hd - t / 2)} />
      ))}
      {[1, -1].map((s) => (
        <PaperCard key={'g' + s} points={gable} thickness={t} {...wallMats} uvScale={0.6} seed={seed + 3 + s} position-x={s * (width / 2 - t / 2)} rotation-y={-Math.PI / 2} />
      ))}
      {[1, -1].map((s) => (
        <group key={'r' + s} position={[0, ridge + Math.cos(alpha) * t * 0.5, s * Math.sin(alpha) * t * 0.5]} rotation-x={s * (Math.PI / 2 + alpha)}>
          <PaperCard points={rect(width + overhang * 2, L, {centered: true})} thickness={t * 1.2} color={roofColor} print={rp} edge={0.62} uvScale={0.45} seed={seed + 7 + s} />
        </group>
      ))}
      <PaperCard points={doorPts} thickness={0.02} color={door} seed={seed + 11} position-z={hd + 0.01} castShadow={false} />
      {wins.map(([x, y], i) => (
        <group key={'w' + i} position={[x, y, hd + 0.01]}>
          <PaperCard points={rect(ws, ws * 1.15, {y: -ws * 0.575})} thickness={0.02} color={frameColor} seed={seed + 20 + i} castShadow={false} />
          <PaperCard points={rect(ws * 0.72, ws * 0.86, {y: -ws * 0.43})} thickness={0.012} color={windowColor} rough={0.004} seed={seed + 30 + i} position-z={0.014} castShadow={false} />
          <PaperCard points={rect(ws * 0.08, ws * 0.86, {y: -ws * 0.43})} thickness={0.006} color={frameColor} rough={0} position-z={0.022} castShadow={false} />
          <PaperCard points={rect(ws * 0.72, ws * 0.08, {y: -ws * 0.04})} thickness={0.006} color={frameColor} rough={0} position-z={0.022} castShadow={false} />
        </group>
      ))}
      {chimney && (
        <PaperBox size={[0.22, roof * 0.9, 0.22]} color={PALETTE.brick}
          position={[chimney[0], height + roof * (1 - Math.abs(chimney[1]) / hd) + roof * 0.25, chimney[1]]} />
      )}
    </group>
  );
};

// The top of a house's chimney, for <PaperSmoke> (same arguments as PaperHouse).
export const chimneyTop = ({height = 1.6, roof = 1, depth = 2, chimney}) =>
  [chimney[0], height + roof * (1 - Math.abs(chimney[1]) / (depth / 2)) + roof * 0.7, chimney[1]];

// ------------------------------------------------------------------ page and table

// A loose printed page (a thin card) lying on y = 0: `print` from prints.map (or any texture), size width × depth.
export const PaperPage = ({width = 10, depth = 10, thickness = 0.02, color = PALETTE.page, print = null, ...rest}) => {
  const geometry = cachedGeometry(`page|${width}|${depth}|${thickness}`, () => new THREE.BoxGeometry(width, thickness, depth));
  const top = paperMaterial({color: print ? '#ffffff' : color, print});
  const side = paperMaterial({color, shade: 0.8});
  return <mesh geometry={geometry} material={[side, side, top, side, side, side]} position-y={thickness / 2} receiveShadow castShadow {...rest} />;
};

// The table everything stands on: a large wood-printed board just under y = 0.
export const PaperTable = ({size = 80, color = PALETTE.table, print = undefined, repeat = 10, ...rest}) => {
  const geometry = cachedGeometry('table|' + size, () => new THREE.PlaneGeometry(size, size));
  const tex = print === undefined ? wood({base: color, ink: '#4A2E1E', repeat: [repeat, repeat * 0.5]}) : print;
  return <mesh geometry={geometry} material={paperMaterial({color: tex ? '#ffffff' : color, print: tex, grain: {amount: 0.08}})}
    rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow {...rest} />;
};
