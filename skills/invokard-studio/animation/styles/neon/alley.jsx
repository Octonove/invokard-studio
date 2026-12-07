// The street around a sign: a sign box mounted on the wall (a night-sky backdrop over a black gloss ledge that mirrors
// like a wet street), rain, a wall lamp and a backlit light box.
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {continueRender, delayRender, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {canvasTexture, seeded} from '../shared.js';
import {WetMirror} from './scene.jsx';
import {buildWire, rod} from './tube.js';
import {fontState} from './text.js';

// ---------------------------------------------------------------- the sign box
const skyTexture = (bottom, top) => canvasTexture(`neon-sky:${bottom}:${top}`, 4, 512, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0, bottom);
  g.addColorStop(0.3, bottom);
  g.addColorStop(0.75, top);
  g.addColorStop(1, top);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

// A deep sign box hung on the wall: a backlit night-sky panel (back, sides and ceiling, so from inside it reads as
// sky), a black acrylic ledge that mirrors the tubes like a wet street, a steel frame, two braces under it, and a
// transformer with its cable. Seen close up through the opening it is a street at night; from the alley, a sign.
// Children sit on the back panel: x centred, y = 0 on the ledge, z = 0 on the panel (tubes stand off it).
// position: the centre of the box's bottom edge against the wall. glow 0..1 switches the backlight; led the
// transformer's pilot light. rain 0..1 adds ripples on the ledge; gloss 0..1 from streaky wet asphalt to a clean mirror. light / lightColor: how the backlight lights the street.
export function SignBox({width = 3, height = 2.6, depth = 1.8, position = [0, 0.9, 0.04], glow = 1,
  sky = ['#1d3566', '#090d19'], shell = '#202227', wetness = 1, rain = 0, braces = true, cable = true, floorY = 0,
  led = 1, light = 2.5, lightColor = '#5b84ff', gloss = 0.35, children}) {
  const tex = useMemo(() => skyTexture(sky[0], sky[1]), [sky[0], sky[1]]);
  const wallZ = -position[2];
  const f = 0.07;                                        // frame bar
  const panel = (
    <meshStandardMaterial color="#0b1222" roughness={0.85} metalness={0} emissive="#ffffff" emissiveMap={tex}
      emissiveIntensity={glow} envMapIntensity={0.2} />
  );
  // sides and ceiling are unlit: a street lamp outside must not show up inside the "sky"
  const skyWall = <meshBasicMaterial map={tex} color={new THREE.Color(glow, glow, glow)} />;
  const metal = <meshStandardMaterial color={shell} metalness={0.6} roughness={0.42} />;
  const hardware = useMemo(() => {
    const out = [];
    if (braces) {
      for (const sx of [-1, 1]) out.push(rod([sx * width * 0.32, -0.75, wallZ], [sx * width * 0.32, -0.06, depth * 0.72], 0.022));
    }
    return out;
  }, [braces, width, depth, wallZ]);
  const tx = width / 2 + f + 0.42;
  const wires = useMemo(() => (cable ? [
    buildWire([width / 2 + f, 0.35, 0], [tx - 0.12, 0.1, 0], {radius: 0.008, sag: 0.15, z: wallZ + 0.005}),
    buildWire([tx + 0.06, -0.1, 0], [tx + 0.14, floorY - position[1], 0], {radius: 0.008, sag: 0.03, z: wallZ + 0.005}),
  ] : []), [cable, width, tx, wallZ, floorY, position[1]]);
  return (
    <group position={position}>
      {/* inside: sky on the back, the sides and the ceiling */}
      <mesh position={[0, height / 2, 0]}><planeGeometry args={[width, height]} />{panel}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * width) / 2, height / 2, depth / 2]} rotation={[0, -s * Math.PI / 2, 0]}>
          <planeGeometry args={[depth, height]} />{skyWall}
        </mesh>
      ))}
      <mesh position={[0, height, depth / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color={new THREE.Color(sky[1]).multiplyScalar(glow)} />
      </mesh>
      {/* the ledge: black acrylic, mirrored */}
      <mesh position={[0, 0, depth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#040405" roughness={0.8} metalness={0} envMapIntensity={0.2} />
      </mesh>
      {/* the gloss is all in the mirror: a shiny base would add a hot spot for every spill light */}
      <WetMirror size={[width, depth]} position={[0, 0, depth / 2]} wetness={wetness} gloss={gloss} rain={rain} />
      {/* the backlit panel lights the street in front of the box */}
      {light > 0 && <pointLight position={[0, height * 0.45, depth + 0.5]} color={lightColor} intensity={light * glow}
        distance={9} decay={2} />}
      {/* the shell and the frame round the opening */}
      <mesh position={[0, -0.045, depth / 2]}><boxGeometry args={[width + 2 * f, 0.08, depth]} />{metal}</mesh>
      <mesh position={[0, height + 0.02, depth / 2]}><boxGeometry args={[width + 2 * f, 0.03, depth]} />{metal}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + 0.02), height / 2, depth / 2]}><boxGeometry args={[0.03, height, depth]} />{metal}</mesh>
      ))}
      <mesh position={[0, height / 2, -0.02]}><boxGeometry args={[width + 2 * f, height + 2 * f, 0.03]} />{metal}</mesh>
      <mesh position={[0, height + f / 2, depth + 0.045]}><boxGeometry args={[width + 2 * f, f, 0.09]} />{metal}</mesh>
      <mesh position={[0, -f / 2, depth + 0.045]}><boxGeometry args={[width + 2 * f, f, 0.09]} />{metal}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + f / 2), height / 2, depth + 0.045]}><boxGeometry args={[f, height, 0.09]} />{metal}</mesh>
      ))}
      {hardware.map((g, k) => <mesh key={k} geometry={g}>{metal}</mesh>)}
      {cable && (
        <group position={[tx, 0, wallZ + 0.06]}>
          <mesh><boxGeometry args={[0.36, 0.22, 0.1]} /><meshStandardMaterial color="#3b3e44" metalness={0.7} roughness={0.45} /></mesh>
          <mesh position={[0.13, 0.06, 0.051]}>
            <circleGeometry args={[0.008, 12]} />
            <meshBasicMaterial color={new THREE.Color(4, 0.3, 0.2).multiplyScalar(led)} />
          </mesh>
        </group>
      )}
      {wires.map((g, k) => <mesh key={k} geometry={g}><meshStandardMaterial color="#0c0c0c" roughness={0.5} /></mesh>)}
      <group>{children}</group>
    </group>
  );
}

// ---------------------------------------------------------------- rain
// Fine rain as short streaks (the distance a drop falls in one frame's exposure). area: [x0, x1, y0, y1, z0, z1].
// Every drop falls a whole number of times through the area over `loop` frames (default: the composition), so a
// looping video has no jump in the rain.
export function Rain({count = 1800, area = [-4, 4, 0, 7, 0.3, 12], speed = 7, length = 0.16, wind = 0.12,
  color = '#a9bedf', intensity = 0.55, seed = 'rain', loop}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const [x0, x1, y0, y1, z0, z1] = area;
  const H = y1 - y0;
  const period = loop || durationInFrames;
  const cycles = Math.max(1, Math.round((speed * period) / fps / H));
  const {geometry, drops} = useMemo(() => {
    const rnd = seeded(`${seed}:drops`);
    const list = Array.from({length: count}, () => ({x: x0 + rnd() * (x1 - x0), z: z0 + rnd() * (z1 - z0), phase: rnd(),
      b: 0.35 + 0.65 * rnd()}));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    const c = new THREE.Color(color).multiplyScalar(intensity);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(list.flatMap((d) => [
      c.r * d.b * 0.15, c.g * d.b * 0.15, c.b * d.b * 0.15, c.r * d.b, c.g * d.b, c.b * d.b])), 3));
    return {geometry: g, drops: list};
  }, [count, x0, x1, y0, y1, z0, z1, seed, color, intensity]);
  const pos = geometry.attributes.position.array;
  const t = (((frame % period) + period) % period) / period;
  drops.forEach((d, i) => {
    const fall = (d.phase + t * cycles) % 1;
    const y = y1 - fall * H;
    const x = d.x + wind * fall * H;
    pos.set([x - wind * length, y + length, d.z, x, y, d.z], i * 6);
  });
  geometry.attributes.position.needsUpdate = true;
  geometry.computeBoundingSphere();
  return (
    <lineSegments geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </lineSegments>
  );
}

// ---------------------------------------------------------------- wall lamp
// A gooseneck lamp over a shop sign: wall plate, arm, an enamelled shade with a warm bulb, and a spot that washes the
// wall and the wet floor below it, so the street has light (and a reflection) before any tube is lit.
// position: where the plate sits on the wall (z = the wall); reach: how far the shade hangs out; on 0..1.
export function WallLamp({position = [0, 3, 0], reach = 0.55, color = '#ffb866', intensity = 40, angle = 0.75,
  shade = '#1f2a24', on = 1, target}) {
  const [x, y, z] = position;
  const head = [x, y - 0.06, z + reach];
  const arm = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.14, reach * 0.45), new THREE.Vector3(0, 0.1, reach * 0.9),
    new THREE.Vector3(0, -0.02, reach)]), 24, 0.016, 8), [reach]);
  const spot = useRef();
  const aim = target || [x, 0, z + 0.25];
  useLayoutEffect(() => {
    spot.current.target.position.set(...aim);
    spot.current.target.updateMatrixWorld();
  });
  const metal = <meshStandardMaterial color={shade} metalness={0.5} roughness={0.4} />;
  return (
    <group>
      <mesh position={[x, y, z + 0.015]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.03, 20]} />{metal}</mesh>
      <mesh geometry={arm} position={[x, y, z]}>{metal}</mesh>
      <group position={head}>
        <mesh position={[0, -0.05, 0]}><coneGeometry args={[0.17, 0.13, 28, 1, true]} />{metal}</mesh>
        <mesh position={[0, -0.05, 0]}>
          <coneGeometry args={[0.165, 0.125, 28, 1, true]} />
          <meshBasicMaterial side={THREE.BackSide} color={new THREE.Color(color).multiplyScalar(1.6 * on)} />
        </mesh>
        <mesh position={[0, -0.1, 0]}><sphereGeometry args={[0.045, 16, 12]} />
          <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(8 * on)} /></mesh>
      </group>
      <spotLight ref={spot} position={[head[0], head[1] - 0.1, head[2]]} color={color} intensity={intensity * on}
        angle={angle} penumbra={0.65} decay={2} distance={0} />
    </group>
  );
}

// ---------------------------------------------------------------- light box
// A backlit panel with printed text (an address, opening hours): small type stays sharp where a tube would blur.
// The text is fitted to the panel: it shrinks until it fits, it is never cut. color: the panel; ink: the letters;
// on 0..1 switches the backlight. The font must be one of the bundled families (it is loaded before drawing).
export function LightBox({text, font = 'Barlow Condensed', weight = 600, width = 2, height = 0.3, position, color = '#f4efe4',
  ink = '#17141c', on = 1, intensity = 0.8, light = 0.6}) {
  const state = fontState(font, weight, text);
  const [ready, setReady] = useState(state.ready);
  const wait = useRef(null);
  if (!ready && wait.current === null) wait.current = delayRender(`light box "${text}"`);
  useEffect(() => { if (!ready) state.promise.then(() => setReady(true)); }, [ready, state]);
  const advance = useThree((s) => s.advance);
  useLayoutEffect(() => {                              // the font arrived after the scene was drawn: draw it again
    if (ready && wait.current !== null && wait.current >= 0) {
      advance(performance.now());
      continueRender(wait.current);
      wait.current = -1;
    }
  });
  const PPM = 420;                                     // texture pixels a metre
  const W = Math.round(width * PPM), H = Math.round(height * PPM);
  const map = useMemo(() => (ready ? canvasTexture(`neon-lightbox:${text}:${font}:${weight}:${W}x${H}:${color}:${ink}`, W, H,
    (ctx) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, W, H);
      let em = H * 0.7;
      ctx.font = `${weight} ${em}px "${font}"`;
      const room = W - H * 0.5;
      const w = ctx.measureText(text).width;
      if (w > room) { em *= room / w; ctx.font = `${weight} ${em}px "${font}"`; }
      const m = ctx.measureText(text);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(text, W / 2, H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }) : null), [ready, text, font, weight, W, H, color, ink]);
  const glow = new THREE.Color(1, 1, 1).multiplyScalar(0.1 + intensity * on);
  const hsl = (c) => new THREE.Color(c).getHSL({}).l;
  const lamp = hsl(color) >= hsl(ink) ? color : ink;  // a dark panel with light letters casts the letters' colour
  return (
    <group position={position}>
      <mesh position={[0, 0, 0.03]}><boxGeometry args={[width + 0.06, height + 0.06, 0.06]} />
        <meshStandardMaterial color="#1b1c20" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 0, 0.0605]}>
        <planeGeometry args={[width, height]} />
        {/* keyed: the map arrives once the font is in, and a material compiled without a map would ignore it */}
        <meshBasicMaterial key={map ? map.uuid : 'blank'} map={map} color={glow} />
      </mesh>
      {light > 0 && <pointLight position={[0, 0, 0.4]} color={lamp} intensity={light * on} distance={2.5} decay={1.6} />}
    </group>
  );
}
