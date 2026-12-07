// The pieces of the clay style: a sculpted blob, a character and a set of props, all made from ClayBlob.
// Every piece takes the same placement props: position (on the ground), rotation, scale, lift (height above the
// ground: the piece rises, its contact shadow stays), squash ([sx, sy, sz], pivot at the base) and contact (radius
// of the soft contact shadow; 0 = none).
import React, {useLayoutEffect, useMemo} from 'react';
import {useCurrentFrame} from 'invokard-studio';
import * as THREE from 'three';
import {canvasTexture} from '../shared.js';
import {clayMaterial, look, woodMaterial} from './material.js';
import {clayGeometry, sculpt, shapes, surfacePoint} from './shapes.js';
import {easeBack} from './motion.js';

const DEFAULT_BLOB = shapes.blob();

// A lump of clay: the sphere moulded by `shape` (see shapes), with the boil redrawn every `step` frames.
// Material: pass `material`, or let it make one from color, fingerprints, marks, dents, sheen, gloss, glow, roughness,
// markScale. frame: the frame that keys the boil (default the current one; pass a fixed one to repeat a drawing).
export function ClayBlob({shape = DEFAULT_BLOB, color = look.palette.orange, material, detail = 24, step = look.step,
  boil = 1, seed = 0, frame, fingerprints, marks, dents, sheen, gloss, glow, roughness, markScale, castShadow = true,
  receiveShadow = true, children, ...props}) {
  const current = useCurrentFrame();
  const f = frame ?? current;
  const geometry = useMemo(() => clayGeometry(detail), [detail]);
  const own = useMemo(() => (material ? null : clayMaterial(Object.fromEntries(Object.entries(
    {color, seed, fingerprints, marks, dents, sheen, gloss, glow, roughness, markScale}).filter(([, v]) => v !== undefined)))),
  [material, color, seed, fingerprints, marks, dents, sheen, gloss, glow, roughness, markScale]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => () => own && own.dispose(), [own]);
  const key = step > 0 ? Math.floor(f / step) : f;
  useLayoutEffect(() => { sculpt(geometry, shape, {key, boil, seed}); });
  return (
    <mesh geometry={geometry} material={material || own} castShadow={castShadow} receiveShadow={receiveShadow} {...props}>
      {children}
    </mesh>
  );
}

// A soft dark patch under a piece, where the light cannot reach. It spreads and fades as the piece lifts.
// It floats a few hundredths above the base so that lumpy ground does not poke through it.
export function ContactShadow({radius = 0.5, opacity = 0.6, lift = 0, color = look.shadow, y = 0.045}) {
  const map = canvasTexture('clay-contact-shadow', 128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const s = radius * 2.6 * (1 + lift * 0.5);
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[s, s, 1]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color={color} map={map} transparent opacity={opacity / (1 + lift * 1.6)} depthWrite={false} />
    </mesh>
  );
}

// Placement shared by the pieces.
export function Grounded({position = [0, 0, 0], rotation, scale = 1, lift = 0, squash = [1, 1, 1], contact = 0.5, children}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {contact ? <ContactShadow radius={contact} lift={lift} /> : null}
      <group position={[0, lift, 0]} scale={squash}>{children}</group>
    </group>
  );
}

// ------------------------------------------------------------------ the character

const LID_OPEN = -1.05, LID_SHUT = 1.6;
const Z = new THREE.Vector3(0, 0, 1);

const Eye = ({position, radius, gaze, blink, color, seed}) => {
  const dir = new THREE.Vector3(gaze[0] * 0.55, gaze[1] * 0.45, 1).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(Z, dir);
  return (
    <group position={position}>
      <ClayBlob shape={shapes.ball({radius, lump: 0.02, seed})} color={look.palette.white} detail={12} gloss={0.6}
        fingerprints={0.4} marks={0} seed={seed} />
      <group quaternion={q}>
        <ClayBlob shape={shapes.ball({radius: radius * 0.5, squash: [1, 1, 0.45], seed: seed + 1})}
          position={[0, 0, radius * 0.9]} color={look.palette.black} detail={8} gloss={0.8} fingerprints={0} marks={0} seed={seed + 1} />
        {/* a dot of white clay for the catch light */}
        <ClayBlob shape={shapes.ball({radius: radius * 0.13, squash: [1, 1, 0.5], seed: seed + 3})}
          position={[-radius * 0.17, radius * 0.17, radius * 1.1]} color={look.palette.white} detail={4} gloss={0.5} marks={0} fingerprints={0} seed={seed + 3} castShadow={false} />
      </group>
      <ClayBlob shape={shapes.lid({radius: radius * 1.08})} rotation={[LID_OPEN + (LID_SHUT - LID_OPEN) * blink, 0, 0]}
        color={color} detail={12} marks={0} seed={seed + 2} />
    </group>
  );
};

const Arm = ({side, shoulder, angle, length, radius, color, seed}) => (
  <group position={shoulder} rotation={[0, 0, Math.PI + side * angle]}>
    <ClayBlob shape={shapes.capsule({radius, length, taper: -0.25, base: true, seed})} color={color} detail={12} seed={seed} />
  </group>
);

// A little clay creature: a jellybean body facing +z, two ball eyes with pupils and lids, sausage arms, two feet, a smile.
// gaze [x, y] in -1…1 moves the pupils; blink 0…1 closes the lids; armLeft / armRight in radians (0 = hanging,
// π/2 = straight out, 2.6 = up; left is the character's own left, +x); features 0…1 grows eyes, arms and mouth
// (for a figure that is still being modelled); bodyShape replaces the body (to morph into it, see morph()); reach scales
// the arm length (1 = the stubby default; 1.5 reads as a wave from a wide shot).
export function ClayCharacter({color = look.palette.orange, height = 1, gaze = [0, 0], blink = 0, armLeft = 0.45,
  armRight = 0.45, smile = 1, features = 1, bodyShape, reach = 1, seed = 11, ...placement}) {
  const body = useMemo(() => shapes.bean({height, seed}), [height, seed]);
  const parts = useMemo(() => {
    const eyeR = 0.1 * height;
    const eye = (sx) => {
      const p = surfacePoint(body, [sx * 0.5, 0.55, 1]);
      return [p[0], p[1], p[2] - eyeR * 0.45];
    };
    const shoulder = (sx) => {
      const p = surfacePoint(body, [sx, 0.1, 0.08]);
      return [p[0] - sx * 0.025 * height, p[1], p[2]];
    };
    const m = surfacePoint(body, [0, 0.08, 1]);
    return {eyeR, left: eye(1), right: eye(-1), shoulderL: shoulder(1), shoulderR: shoulder(-1), mouth: [m[0], m[1], m[2] - 0.012 * height]};
  }, [body, height]);
  const feet = useMemo(() => shapes.blob({radius: 0.1 * height, squat: 0.55, lump: 0.08, seed: seed + 60}), [height, seed]);
  const k = Math.max(0, features);
  return (
    <Grounded contact={0.42 * height} {...placement}>
      <ClayBlob shape={bodyShape || body} color={color} detail={28} seed={seed} />
      {k > 0.001 && (
        <>
          <group position={parts.left} scale={k}>
            <Eye position={[0, 0, 0]} radius={parts.eyeR} gaze={gaze} blink={blink} color={color} seed={seed + 10} />
          </group>
          <group position={parts.right} scale={k}>
            <Eye position={[0, 0, 0]} radius={parts.eyeR} gaze={gaze} blink={blink} color={color} seed={seed + 20} />
          </group>
          <group scale={k}>
            <Arm side={1} shoulder={parts.shoulderL} angle={armLeft} length={0.2 * height * reach} radius={0.05 * height} color={color} seed={seed + 30} />
            {[1, -1].map((sx) => (
              <ClayBlob key={sx} shape={feet} position={[sx * 0.14 * height, 0, 0.13 * height]} rotation={[0, sx * 0.3, 0]}
                color={color} detail={12} seed={seed + 60 + sx} />
            ))}
            <Arm side={-1} shoulder={parts.shoulderR} angle={armRight} length={0.2 * height * reach} radius={0.05 * height} color={color} seed={seed + 40} />
          </group>
          {smile > 0 && (
            <group position={parts.mouth} rotation={[0.25, 0, Math.PI / 2]} scale={k}>
              <ClayBlob shape={shapes.capsule({radius: 0.018 * height, length: 0.1 * height, bend: 0.025 * height * smile, seed: seed + 50})}
                color={look.palette.black} detail={8} marks={0} fingerprints={0} seed={seed + 50} castShadow={false} />
            </group>
          )}
        </>
      )}
    </Grounded>
  );
}

// ------------------------------------------------------------------ the dinosaur

const DINO_LEGS = [[0.33, 0.19], [0.33, -0.19], [-0.33, 0.19], [-0.33, -0.19]];     // [x, z]: front +z, front -z, back +z, back -z
const DINO_PLATES = [[-0.5, 0.11], [-0.33, 0.15], [-0.14, 0.19], [0.05, 0.2], [0.23, 0.16], [0.38, 0.12]];  // [s, height]
const LEG_TOP = 0.42, BODY_AXIS = 0.62;
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const UP = new THREE.Vector3(0, 1, 0);

// An eye on a surface: placed at `point`, its pupil facing `facing` (a direction), lids level with the world.
const SurfaceEye = ({point, facing, radius, gaze, blink, color, seed}) => {
  const f = facing.clone().normalize();
  const x = new THREE.Vector3().crossVectors(UP, f).normalize();
  const y = new THREE.Vector3().crossVectors(f, x);
  return (
    <group position={point.clone().addScaledVector(f, -radius * 0.4)} quaternion={basis(x, y, f)}>
      <Eye position={[0, 0, 0]} radius={radius} gaze={gaze} blink={blink} color={color} seed={seed} />
    </group>
  );
};

// A friendly clay dinosaur, head along +x: shapes.dino for the body, four stubby legs with toes, plates on the back,
// eyes with lids, a smile, and an open mouth for roaring. 2.6 long, 1.55 tall.
// gaze, blink: as ClayCharacter. turn / lift / wag: head and tail (see shapes.dino). roar 0-1: opens the mouth.
// features 0-1 grows eyes and mouth; legs 0-1 pulls the legs out of the body; plates 0-1 pops the plates in one by one.
// twist: rolls the body about its long axis (legs stay put); pitch: rears up on the hind legs (+) or tips forward.
// steps [[forward, up, out] × 4]: moves a foot (order front +z, front -z, back +z, back -z; out: away from the body). form, bodyShape: see
// shapes.dino and morph() to make it from a lump. dents, fingerprints: relief of the body.
export function ClayDino({color = look.palette.green, plateColor = look.palette.orange, toeColor = look.palette.cream,
  gaze = [0, 0], blink = 0, features = 1, legs = 1, plates = 1, turn = 0, lift = 0, wag = 0, roar = 0, twist = 0,
  pitch = 0, steps, form = 1, bodyShape, dents = 0.8, fingerprints, frame, seed = 12, ...placement}) {
  const body = shapes.dino({form, turn, lift, wag, jaw: roar, seed});
  const parts = useMemo(() => ({
    leg: shapes.capsule({radius: 0.125, length: LEG_TOP - 0.25, taper: 0.1, base: true, lump: 0.05, seed: seed + 1}),
    toe: shapes.ball({radius: 0.042, squash: [1.1, 0.75, 1], seed: seed + 2}),
    plates: DINO_PLATES.map(([, h], i) => shapes.plate({width: h * 0.95, height: h, thickness: 0.055, seed: seed + 10 + i})),
    smile: shapes.capsule({radius: 0.014, length: 0.07, bend: 0.018, seed: seed + 3}),
    throat: shapes.ball({radius: 0.12, squash: [0.5, 0.95, 1.2], lump: 0.05, seed: seed + 4}),
    tongue: shapes.ball({radius: 0.06, squash: [0.7, 0.45, 1], seed: seed + 5}),
    tooth: shapes.plate({width: 0.035, height: 0.045, thickness: 0.025, seed: seed + 6}),
  }), [seed]);
  const k = Math.max(0, features);
  const eyeR = 0.075;
  const eyes = [1, -1].map((side) => {
    const s = 0.885, fr = body.frame(s);
    const point = body.at(s, side * 0.9);
    const facing = point.clone().sub(fr.p).normalize().addScaledVector(fr.t, 1.0);
    return {side, point, facing};
  });
  const nose = body.frame(1);
  const mouthAt = nose.p.clone().addScaledVector(nose.n, -0.065).addScaledVector(nose.t, -0.025);
  const nb = new THREE.Vector3().crossVectors(nose.t, nose.n);
  const open = Math.max(0, Math.min(1, roar));
  const f = frame;
  return (
    <Grounded contact={1.0} {...placement}>
      <group position={[-0.33, 0, 0]} rotation={[0, 0, pitch]}>
        <group position={[0.33, 0, 0]}>
          {DINO_LEGS.map(([x, z], i) => {
            const [fw = 0, up = 0, out = 0] = steps ? steps[i] : [];
            const g = Math.max(0, Math.min(1, legs));
            return g > 0.001 && (
              <group key={i} position={[x + fw, LEG_TOP + up, z + Math.sign(z) * out]} scale={[0.6 + 0.4 * g, g, 0.6 + 0.4 * g]}>
                <group position={[0, -LEG_TOP, 0]}>
                  <ClayBlob shape={parts.leg} color={color} detail={14} frame={f} seed={seed + 20 + i} />
                  {[-0.6, 0, 0.6].map((a, j) => (
                    <ClayBlob key={j} shape={parts.toe} position={[0.11 * Math.cos(a), 0.035, 0.11 * Math.sin(a)]} color={toeColor} detail={6}
                      frame={f} marks={0} seed={seed + 30 + i * 3 + j} castShadow={false} />
                  ))}
                </group>
              </group>
            );
          })}
          <group position={[0, BODY_AXIS, 0]} rotation={[twist, 0, 0]}>
            <group position={[0, -BODY_AXIS, 0]}>
              <ClayBlob shape={bodyShape || body} color={color} detail={40} dents={dents} fingerprints={fingerprints} frame={f} seed={seed} />
              {DINO_PLATES.map(([s], i) => {
                const g = easeBack(Math.max(0, Math.min(1, plates * DINO_PLATES.length - i)));
                if (g <= 0.001) return null;
                const fr = body.frame(s);
                const b = new THREE.Vector3().crossVectors(fr.t, fr.n);
                return (
                  <group key={i} position={body.at(s, 0).addScaledVector(fr.n, -0.045)} quaternion={basis(fr.t, fr.n, b)} scale={g}>
                    <ClayBlob shape={parts.plates[i]} color={plateColor} detail={12} frame={f} seed={seed + 40 + i} />
                  </group>
                );
              })}
              {k > 0.001 && eyes.map(({side, point, facing}) => (
                <group key={side} position={point} scale={k}>
                  <SurfaceEye point={new THREE.Vector3()} facing={facing} radius={eyeR} gaze={gaze} blink={blink}
                    color={color} seed={seed + 50 + side} />
                </group>
              ))}
              {k > 0.001 && open < 0.15 && (
                <group position={mouthAt} quaternion={basis(nose.n, nb, nose.t)} scale={k}>
                  <ClayBlob shape={parts.smile} color={look.palette.black} detail={8} frame={f} marks={0} fingerprints={0}
                    seed={seed + 60} castShadow={false} />
                </group>
              )}
              {open >= 0.15 && (
                <group position={mouthAt.clone().addScaledVector(nose.n, -0.03).addScaledVector(nose.t, 0.015)}
                  quaternion={basis(nose.t, nose.n, nb)} scale={[1.3, 1.35 * (0.4 + 0.6 * open), 1.3 * (0.6 + 0.4 * open)]}>
                  <ClayBlob shape={parts.throat} color="#4a1a1d" detail={14} frame={f} fingerprints={0.3} seed={seed + 61} />
                  <ClayBlob shape={parts.tongue} position={[0.03, -0.055, 0]} color={look.palette.pink} detail={10} frame={f}
                    seed={seed + 62} />
                  {[-0.05, 0.05].map((z, j) => (
                    <ClayBlob key={z} shape={parts.tooth} position={[0.035, 0.085, z]} rotation={[Math.PI, 0, 0]}
                      color={look.palette.white} detail={6} frame={f} marks={0} seed={seed + 63 + j} castShadow={false} />
                  ))}
                </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </Grounded>
  );
}

// ------------------------------------------------------------------ props

export function ClayRock({size = 0.5, color = look.palette.stone, seed = 21, ...placement}) {
  const shape = useMemo(() => shapes.rock({size, seed}), [size, seed]);
  return <Grounded contact={size * 0.9} {...placement}><ClayBlob shape={shape} color={color} detail={20} seed={seed} /></Grounded>;
}

// A round tree: trunk 1.0 tall, crown of radius 0.9 centred at 1.9.
export function ClayTree({trunk = look.palette.brown, leaves = look.palette.leaf, seed = 31, ...placement}) {
  const s = useMemo(() => ({
    trunk: shapes.capsule({radius: 0.15, length: 0.95, taper: 0.35, base: true, lump: 0.06, seed}),
    crown: shapes.crown({radius: 0.9, seed: seed + 1}),
  }), [seed]);
  return (
    <Grounded contact={0.7} {...placement}>
      <ClayBlob shape={s.trunk} color={trunk} detail={16} seed={seed} />
      <ClayBlob shape={s.crown} position={[0, 1.9, 0]} color={leaves} detail={28} seed={seed + 1} />
    </Grounded>
  );
}

// A soft mound of clay ground. Stand pieces on it with hillHeight(x, z, {radius, height}).
// Its relief is drawn 2.5 times larger than on a figure (thumb dabs that still read from a distance) and it has no
// clear coat and little sheen: a wide ground seen at grazing angles catches the sky and looks hazy.
export function ClayHill({radius = 5, height = 0.5, color = look.palette.green, markScale = 2.5, seed = 41, ...placement}) {
  const shape = useMemo(() => shapes.hill({radius, height, seed}), [radius, height, seed]);
  return (
    <Grounded contact={0} {...placement}>
      <ClayBlob shape={shape} color={color} detail={48} markScale={markScale} gloss={0} sheen={0.08} roughness={0.75} seed={seed} />
    </Grounded>
  );
}

// A cottage: walls 2 × 1.6 × 2, gable roof with the ridge at 2.6 along x, a door and two windows facing +z.
// roofOffset [x, y, z] and roofTilt [rx, ry, rz] move the roof (with its chimney) off the walls: blown off, put back crooked.
export function ClayHouse({walls = look.palette.cream, roof = look.palette.terracotta, door = look.palette.brown,
  glass = look.palette.sky, roofOffset = [0, 0, 0], roofTilt = [0, 0, 0], seed = 51, ...placement}) {
  const s = useMemo(() => ({
    walls: shapes.box({size: [2, 1.6, 2], round: 0.1, seed}),
    roof: shapes.roof({size: [2.45, 1.0, 2.45], seed: seed + 1}),
    door: shapes.box({size: [0.52, 0.86, 0.14], round: 0.25, seed: seed + 2}),
    pane: shapes.box({size: [0.4, 0.4, 0.1], round: 0.22, seed: seed + 3}),
    frame: shapes.box({size: [0.52, 0.52, 0.08], round: 0.2, seed: seed + 4}),
    knob: shapes.ball({radius: 0.035, seed: seed + 5}),
    chimney: shapes.box({size: [0.3, 0.6, 0.3], round: 0.18, seed: seed + 6}),
  }), [seed]);
  const front = 1.02;
  return (
    <Grounded contact={1.45} {...placement}>
      <ClayBlob shape={s.walls} color={walls} detail={24} seed={seed} />
      <group position={[roofOffset[0], 1.56 + roofOffset[1], roofOffset[2]]} rotation={roofTilt}>
        <ClayBlob shape={s.roof} color={roof} detail={24} seed={seed + 1} />
        <ClayBlob shape={s.chimney} position={[0.55, 0.44, -0.35]} color={roof} detail={12} seed={seed + 6} />
      </group>
      <ClayBlob shape={s.door} position={[0, 0.02, front]} color={door} detail={14} seed={seed + 2} />
      <ClayBlob shape={s.knob} position={[0.15, 0.45, front + 0.07]} color={look.palette.yellow} detail={6} seed={seed + 5} />
      {[-0.62, 0.62].map((x, i) => (
        <group key={x} position={[x, 0.66, front]}>
          <ClayBlob shape={s.frame} color={look.palette.white} detail={12} seed={seed + 7 + i} />
          <ClayBlob shape={s.pane} position={[0, 0.06, 0.03]} color={glass} detail={12} gloss={0.5} seed={seed + 9 + i} />
        </group>
      ))}
    </Grounded>
  );
}

// A sun of clay: a disc with soft rays, facing +z (turn it to the camera with rotation). Not grounded.
export function ClaySun({color = look.palette.yellow, radius = 0.6, seed = 61, ...props}) {
  const shape = useMemo(() => shapes.disc({radius, thickness: radius * 0.35, rays: 10, ray: 0.3, seed}), [radius, seed]);
  return <ClayBlob shape={shape} color={color} detail={28} glow={0.25} castShadow={false} seed={seed} {...props} />;
}

// A little car facing +x: 1.5 long, 0.88 tall, 0.8 wide, wheels of radius 0.19. roll: turns the wheels (radians;
// distance / 0.19 to roll along the road).
export function ClayCar({color = look.palette.red, cabin, glass = look.palette.sky, tyres = look.palette.black, roll = 0,
  seed = 71, ...placement}) {
  const s = useMemo(() => ({
    body: shapes.box({size: [1.5, 0.42, 0.8], round: 0.35, seed}),
    cabin: shapes.box({size: [0.8, 0.42, 0.7], round: 0.32, seed: seed + 1}),
    wheel: shapes.disc({radius: 0.19, thickness: 0.14, seed: seed + 2}),
    hub: shapes.ball({radius: 0.065, squash: [1, 1, 0.5], seed: seed + 3}),
    side: shapes.box({size: [0.3, 0.22, 0.05], round: 0.3, seed: seed + 4}),
    front: shapes.box({size: [0.05, 0.24, 0.54], round: 0.3, seed: seed + 5}),
    lamp: shapes.ball({radius: 0.06, seed: seed + 6}),
  }), [seed]);
  return (
    <Grounded contact={0.75} {...placement}>
      <ClayBlob shape={s.body} position={[0, 0.12, 0]} color={color} detail={24} seed={seed} />
      <ClayBlob shape={s.cabin} position={[-0.12, 0.46, 0]} color={cabin || color} detail={20} seed={seed + 1} />
      {[-0.32, 0.06].flatMap((x, i) => [1, -1].map((z) => (
        <ClayBlob key={`${x}${z}`} shape={s.side} position={[x, 0.56, z * 0.355]} color={glass} gloss={0.5} detail={10}
          marks={0} seed={seed + 10 + i} />
      )))}
      <ClayBlob shape={s.front} position={[0.27, 0.54, 0]} color={glass} gloss={0.5} detail={10} marks={0} seed={seed + 12} />
      {[0.48, -0.48].flatMap((x) => [1, -1].map((z) => (
        <group key={`${x}${z}`} position={[x, 0.19, z * 0.4]} rotation={[0, 0, -roll]}>
          <ClayBlob shape={s.wheel} color={tyres} detail={14} seed={seed + 20} />
          <ClayBlob shape={s.hub} position={[0, 0.03, z * 0.075]} color={look.palette.white} detail={6} marks={0} seed={seed + 21} />
        </group>
      )))}
      {[0.24, -0.24].map((z) => (
        <ClayBlob key={z} shape={s.lamp} position={[0.74, 0.32, z]} color={look.palette.yellow} glow={0.3} detail={6}
          marks={0} seed={seed + 30} castShadow={false} />
      ))}
    </Grounded>
  );
}

// A wooden rolling pin (real wood, not clay), lying along x and centred on the origin: put it at y = radius to rest on
// the table. length: the barrel; handle: the length of each handle. roll: turns it about its axis (radians; to roll
// it along the table without slipping use -distance / radius).
export function ClayRollingPin({length = 3, radius = 0.4, handle = 0.7, roll = 0, color = '#dcb98c', castShadow = true,
  ...props}) {
  const geometry = useMemo(() => {
    const e = length / 2, end = e + handle, hr = radius * 0.3;
    const profile = [[0.001, -end], [hr * 0.9, -end], [hr * 1.2, -end + handle * 0.12], [hr * 1.25, -end + handle * 0.2],
      [hr * 0.95, -end + handle * 0.4], [hr, -e - radius * 0.08], [radius * 0.9, -e], [radius * 0.98, -e + radius * 0.06],
      [radius, -e + radius * 0.16]];
    const pts = [...profile, ...profile.slice().reverse().map(([r, y]) => [r, -y])].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 64);
  }, [length, radius, handle]);
  const material = useMemo(() => woodMaterial({color, turned: true, turnedRadius: radius, roughness: 0.5}), [color, radius]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => () => material.dispose(), [material]);
  return (
    <group {...props}>
      <group rotation={[0, 0, -Math.PI / 2]}>
        <mesh geometry={geometry} material={material} rotation={[0, roll, 0]} castShadow={castShadow} receiveShadow />
      </group>
    </group>
  );
}
