// The scene shared by every style (hill, house, tree, waving character, moon), here as neon figures at night:
// dark solids outlined in glass tubes, standing on a wet floor that mirrors them.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {look, NeonScene, NeonTube} from 'invokard-studio/styles/neon';

const C = look.colors;
const CAMERA = {position: [6, 5, 9], target: [0, 1, 0], fov: 30};
const HILL_R = 5, HILL_H = 0.25;
const hill = (r) => (r >= HILL_R ? 0 : HILL_H * (1 - (r / HILL_R) ** 2) ** 2);
const ground = (x, z) => hill(Math.hypot(x, z));
const facing = (x, z) => Math.atan2(CAMERA.position[0] - x, CAMERA.position[2] - z);   // flat figures turn to us
const ring = (radius, n, f = () => 0) => Array.from({length: n}, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  const r = radius + f(a);
  return [r * Math.cos(a), r * Math.sin(a)];
});
const glass = {mount: false, radius: 0.022, spill: 0.3};

function Hill() {
  const geometry = useMemo(() => {
    const g = new THREE.RingGeometry(0.001, HILL_R + 0.4, 160, 48).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, hill(Math.hypot(p.getX(i), p.getZ(i))) - 0.004);
    g.computeVertexNormals();
    return g;
  }, []);
  const contour = (r) => ring(r, 72).map(([x, z]) => [x, hill(r) + 0.03, z]);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#0b120f" roughness={0.38} envMapIntensity={0.4} />
      </mesh>
      <NeonTube points={contour(4.35)} closed color={C.green} {...glass} radius={0.018} intensity={1.5} spill={0.08} />
      <NeonTube points={contour(3.35)} closed color={C.green} {...glass} radius={0.018} intensity={1.7} spill={0.08} />
    </group>
  );
}

function House() {
  const y = ground(0, 0);
  const roof = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-1, 1.6), new THREE.Vector2(1, 1.6), new THREE.Vector2(0, 2.6)]);
    return new THREE.ExtrudeGeometry(s, {depth: 2, bevelEnabled: false}).translate(0, 0, -1);
  }, []);
  const window = (x) => [[x - 0.18, 0.8, 1.03], [x + 0.18, 0.8, 1.03], [x + 0.18, 1.22, 1.03], [x - 0.18, 1.22, 1.03]];
  const edge = {...glass, color: C.pink, corners: 0.05};
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[2, 1.6, 2]} />
        <meshStandardMaterial color="#17141d" roughness={0.75} />
      </mesh>
      <mesh geometry={roof}>
        <meshStandardMaterial color="#120f17" roughness={0.7} />
      </mesh>
      <NeonTube points={[[-1, 0, 1.01], [-1, 1.6, 1.01], [0, 2.6, 1.01], [1, 1.6, 1.01], [1, 0, 1.01]]} {...edge} />
      <NeonTube points={[[1.01, 0, -1], [1.01, 1.6, -1], [0, 2.61, -1]]} {...edge} />
      <NeonTube points={[[0, 2.62, 1], [0, 2.62, -1]]} {...edge} lights={false} />
      <NeonTube points={[[1.01, 1.61, 1], [1.01, 1.61, -1]]} {...edge} lights={false} />
      <NeonTube points={[[-0.24, 0, 1.03], [-0.24, 0.95, 1.03], [0.24, 0.95, 1.03], [0.24, 0, 1.03]]} {...glass}
        corners={0.05} color={C.amber} spill={0.2} />
      {[-0.62, 0.62].map((x) => (
        <group key={x}>
          <NeonTube points={window(x)} closed {...glass} corners={0.04} radius={0.02} color={C.yellow} spill={0.15} />
          <mesh position={[x, 1.01, 1.012]}>
            <planeGeometry args={[0.36, 0.42]} />
            <meshBasicMaterial color={new THREE.Color(0.55, 0.32, 0.09)} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Tree() {
  const [x, z] = [-2.25, 0.6];
  const crown = ring(0.84, 120, (a) => 0.07 * Math.cos(a * 7)).map(([px, py]) => [px, 1.9 + py, 0]);
  return (
    <group position={[x, ground(x, z), z]} rotation-y={facing(x, z)}>
      <NeonTube points={[[0, 0, 0], [0, 1.08, 0]]} {...glass} color={C.amber} spill={0.2} />
      <NeonTube points={[[0, 0.62, 0], [0.2, 0.9, 0], [0.26, 1.16, 0]]} {...glass} radius={0.02} color={C.amber} lights={false} />
      <NeonTube points={crown} closed {...glass} color={C.green} />
    </group>
  );
}

function Character() {
  const [x, z] = [1.5, 1.2];
  const bean = [[0, 0.03], [0.19, 0.05], [0.28, 0.2], [0.28, 0.44], [0.2, 0.62], [0, 0.69], [-0.2, 0.63], [-0.24, 0.48],
    [-0.19, 0.34], [-0.25, 0.18], [-0.18, 0.05]];
  const head = ring(0.16, 40).map(([px, py]) => [px, 0.86 + py, 0]);
  const smile = [[-0.06, 0.81, 0], [0, 0.785, 0], [0.06, 0.81, 0]];
  const eyes = new THREE.Color(1, 1, 1).multiplyScalar(6);
  return (
    <group position={[x, ground(x, z), z]} rotation-y={facing(x, z)}>
      <NeonTube points={bean} closed {...glass} radius={0.022} color={C.cyan} />
      <NeonTube points={head} closed {...glass} radius={0.02} color={C.cyan} lights={false} />
      <NeonTube points={[[0.25, 0.5, 0], [0.4, 0.68, 0], [0.47, 0.9, 0]]} {...glass} radius={0.02} color={C.cyan} lights={false} />
      <NeonTube points={ring(0.05, 16).map(([px, py]) => [0.48 + px, 0.98 + py, 0])} closed {...glass} radius={0.016}
        color={C.cyan} lights={false} />
      <NeonTube points={[[-0.25, 0.46, 0], [-0.36, 0.3, 0], [-0.38, 0.18, 0]]} {...glass} radius={0.02} color={C.cyan} lights={false} />
      <NeonTube points={smile} {...glass} radius={0.012} color={C.white} lights={false} />
      {[-0.06, 0.06].map((ex) => (
        <mesh key={ex} position={[ex, 0.895, 0.01]}>
          <sphereGeometry args={[0.024, 16, 12]} />
          <meshBasicMaterial color={eyes} />
        </mesh>
      ))}
    </group>
  );
}

function Moon() {
  const at = [-0.3, 2.75, -3.7];
  const outer = Array.from({length: 40}, (_, i) => {
    const a = -1.95 + (i / 39) * 3.9;
    return [0.55 * Math.cos(a), 0.55 * Math.sin(a)];
  });
  const inner = Array.from({length: 30}, (_, i) => {
    const a = 1.62 - (i / 29) * 3.24;
    return [0.3 + 0.48 * Math.cos(a) * 0.9, 0.48 * Math.sin(a) * 1.02];
  }).map(([px, py]) => [px - 0.38, py]);
  return (
    <group position={at} rotation-y={facing(at[0], at[2])}>
      <NeonTube points={[...outer, ...inner].map(([px, py]) => [px, py, 0])} closed {...glass} radius={0.03}
        color="#ffe7a3" spill={0.6} />
    </group>
  );
}

export const Reference = () => (
  <NeonScene camera={CAMERA} wall={null} bloom={{haze: 0.25}} street={{intensity: 0}} ambient={{intensity: 0.3}} fog={{...look.fog, density: 0.03}}>
    <Hill />
    <House />
    <Tree />
    <Character />
    <Moon />
  </NeonScene>
);
