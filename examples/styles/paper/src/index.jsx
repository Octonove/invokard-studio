// Demo of the paper style: a pop-up seaside village that unfolds from a printed book page (Showcase) and the scene
// every style draws, for side-by-side comparison (Reference).
import React from 'react';
import * as THREE from 'three';
import {Composition, registerRoot, spring, Still, useCurrentFrame} from 'invokard-studio';
import {
  ContactShadow, Hanging, PaperBanner, PaperBook, PaperBox, PaperBunting, PaperCard, PaperCloud, PaperHill, PaperHouse, PaperMound, PaperPage,
  PaperRock, PaperScene, PaperSmoke, PaperTable, PaperTree, PopUp, bean, bob, chimneyTop, circle, depthStagger, hatch, look, map, orbitCamera,
  paperMaterial, star, stripes,
} from 'invokard-studio/styles/paper';

const P = look.palette;

// ---------------------------------------------------------------- a bean character waving (cards glued in layers)
const SMILE = [...Array.from({length: 9}, (_, i) => { const a = Math.PI * (1.15 + (0.7 * i) / 8); return [Math.cos(a) * 0.085, 0.63 + Math.sin(a) * 0.085]; }),
  ...Array.from({length: 9}, (_, i) => { const a = Math.PI * (1.85 - (0.7 * i) / 8); return [Math.cos(a) * 0.075, 0.645 + Math.sin(a) * 0.055]; })];
const Bean = ({wave = 0.55, color = P.ochre}) => (
  <group>
    <PaperCard points={bean(0.62, 0.98)} thickness={0.05} color={color} seed={4} />
    <PaperCard points={bean(0.4, 0.5, {lean: 0})} thickness={0.01} color={P.sand} position={[0.02, 0.1, 0.03]} seed={5} castShadow={false} />
    {[-0.11, 0.11].map((x, i) => (
      <group key={x} position={[x, 0.74, 0.03]}>
        <PaperCard points={circle(0.075)} thickness={0.01} color={P.cloud} seed={6 + i} castShadow={false} />
        <PaperCard points={circle(0.036, {x: 0.012, y: -0.008})} thickness={0.01} color={P.ink} rough={0.002} position-z={0.008} seed={8 + i} castShadow={false} />
      </group>
    ))}
    <PaperCard points={SMILE} thickness={0.01} color={P.red} rough={0} position-z={0.03} castShadow={false} />
    <group position={[0.22, 0.52, -0.035]} rotation-z={-wave}>
      <PaperCard points={[[-0.05, 0], [0.05, 0], [0.06, 0.36], [0.0, 0.42], [-0.06, 0.36]]} thickness={0.04} color={color} seed={11} />
    </group>
    <PaperCard points={[[-0.05, 0], [0.05, 0], [0.06, -0.3], [-0.04, -0.28]]} thickness={0.04} color={color} seed={12} position={[-0.25, 0.5, -0.035]} rotation-z={-0.35} />
  </group>
);

// ---------------------------------------------------------------- Reference: the scene shared by every style
const Sun = () => (
  <group>
    <PaperCard points={star(0.95, 0.68, {points: 14})} thickness={0.03} color={P.ochre} position-y={-0.95} seed={21} />
    <PaperCard points={circle(0.62)} thickness={0.03} color={P.sun} position={[0, -0.95, 0.03]} seed={22} />
  </group>
);

const Reference = () => (
  <PaperScene camera={{position: [6, 5, 9], target: [0, 1, 0], fov: 30}} light={{azimuth: -20, elevation: 38}} shadowArea={9}
    tiltShift={{center: 0.5, band: 0.2, ramp: 0.3, radius: 10}}>
    <group position-y={-0.3}>
      <PaperTable />
      <PaperPage width={34} depth={30} position-z={4} color={P.page} />
      <PaperMound radius={5} top={3.1} height={0.3} layers={5} />
    </group>
    {/* the backdrop: a sky card with printed lines, distant hill cards and hanging clouds and sun */}
    <PaperCard points={[[-16, 0], [16, 0], [16, 9], [-16, 9]]} thickness={0.06} color={P.sky} print={hatch({base: P.sky, ink: '#8DB5C0', angle: 0, spacing: 46, dots: 0})}
      uvScale={0.35} position={[0, -0.3, -9]} castShadow={false} />
    <PaperHill width={22} height={2.2} color={P.leafLight} seed={3} position={[-3, -0.3, -7.6]} />
    <PaperHill width={18} height={1.5} color={P.leaf} seed={5} position={[4, -0.3, -6.6]} />
    <Hanging length={1.2} position={[-1.2, 4.6, -5.6]} seed={2}><Sun /></Hanging>
    <Hanging length={0.9} position={[-5.2, 4.3, -5.2]} seed={5}><PaperCloud width={2.2} height={0.9} seed={3} /></Hanging>
    <Hanging length={1.3} position={[-8.5, 5.4, -4.2]} seed={7}><PaperCloud width={1.6} height={0.7} seed={8} /></Hanging>
    {/* house, tree and character */}
    <PaperHouse width={2} depth={2} height={1.6} roof={1} chimney={[0.55, -0.5]} />
    <ContactShadow width={3.2} depth={3.2} opacity={0.45} />
    <group position={[-2.4, 0, 0.6]}>
      <PaperTree trunk={1} radius={0.9} seed={7} rotation-y={0.35} />
      <ContactShadow width={1.6} opacity={0.5} />
    </group>
    <group position={[1.5, 0, 1.2]} rotation-y={0.52}>
      <Bean />
      <ContactShadow width={0.8} depth={0.6} opacity={0.55} />
    </group>
  </PaperScene>
);

// ---------------------------------------------------------------- Showcase: a seaside village pops up from a book
// Book coordinates: the gutter runs along x at z = 0, the far page (land) is z < 0, the near page (sea) is z > 0.
const BOOK = {width: 7, depth: 6.5};
const farZ = (pts) => pts.map(([x, z]) => [x, z + BOOK.depth / 2]);      // book → far-page print coordinates
const nearZ = (pts) => pts.map(([x, z]) => [x, z - BOOK.depth / 2]);     // book → near-page print coordinates
const W2 = BOOK.width / 2, D = BOOK.depth;

const farPrint = () => map({size: [BOOK.width, D], base: P.page, seed: 11, gutter: true, regions: [
  {points: farZ([[-W2, -D], [W2, -D], [W2, -0.8], [-W2, -0.8]]), fill: P.leafLight, ink: P.leafDeep, pattern: 'grass'},
  {points: farZ([[-3.2, -6.1], [-0.6, -6.2], [-0.4, -4.7], [-3.3, -4.5]]), fill: P.leaf, ink: P.leafDeep, pattern: 'hatch', angle: 30},
  {points: farZ([[0.4, -6.0], [3.2, -5.9], [3.3, -4.6], [0.2, -4.8]]), fill: '#CDBF73', ink: '#8A7F3D', pattern: 'hatch', angle: -30},
  {points: farZ([[-3.1, -3.9], [1.6, -4.0], [1.9, -0.9], [-3.2, -0.95]]), fill: P.sand, ink: '#A8835A', pattern: 'dots'},
  {points: farZ([[-W2, -0.85], [W2, -0.75], [W2, 0], [-W2, 0]]), fill: '#EED6AA', ink: '#C09A68', pattern: 'dots'},
], paths: [{points: farZ([[-0.5, -1.0], [-0.2, -2.4], [0.5, -3.6], [0.9, -4.8], [1.6, -6.2]]), width: 0.06, color: 'rgba(122,82,52,0.55)', dash: [0.12, 0.1]}]});

const nearPrint = () => map({size: [BOOK.width, D], base: P.page, seed: 12, gutter: true, regions: [
  {points: nearZ([[-W2, 0], [W2, 0], [W2, 0.7], [-W2, 0.8]]), fill: '#EED6AA', ink: '#C09A68', pattern: 'dots'},
  {points: nearZ([[-W2, 0.75], [W2, 0.65], [W2, D], [-W2, D]]), fill: P.sea, ink: P.foam, pattern: 'waves'},
  {points: nearZ([[-W2, 3.9], [W2, 3.6], [W2, D], [-W2, D]]), fill: P.seaDeep, ink: P.foam, pattern: 'waves'},
]});

const at = (z) => depthStagger(-z, {near: -5.6, far: 6.2, start: 9, end: 62});   // near (sea) first, far (hills) last

// A row of paper waves (a darker strip behind a lighter one) that slides from side to side like a theatre wave.
const waveStrip = (w, h, n) => {
  const pts = [[-w / 2, 0], [w / 2, 0]];
  for (let k = 0; k <= n * 8; k++) { const x = w / 2 - (w * k) / (n * 8); pts.push([x, h * (0.55 + 0.45 * Math.cos((k / 8) * Math.PI * 2))]); }
  return pts;
};
const Waves = ({z, i}) => {
  const frame = useCurrentFrame();
  const slide = 0.12 * Math.sin(frame * 0.07 + i * 1.9);
  return (
    <PopUp at={at(z)} depth={0.2} position-z={z}>
      <PaperCard points={waveStrip(6.8, 0.26, 14)} thickness={0.025} color={P.seaDeep} position={[slide * 0.6, 0, -0.08]} seed={40 + i} />
      <PaperCard points={waveStrip(6.8, 0.17, 17)} thickness={0.025} color={i % 2 ? P.sea : '#7DB3BC'} position={[-slide, 0, 0.04]} seed={50 + i} />
    </PopUp>
  );
};

const Boat = () => {
  const frame = useCurrentFrame();
  const b = bob(frame, {amp: 0.05, roll: 0.07, period: 64});
  const hull = [[-0.75, 0.32], [0.85, 0.32], [0.62, 0.02], [-0.55, 0.0]];
  return (
    <group position-y={b.y} rotation={[b.pitch, 0, b.roll]}>
      {[1, -1].map((s) => (
        <group key={s} position-z={s * 0.2}>
          <PaperCard points={hull} thickness={0.03} color={P.red} seed={60 + s} />
          <PaperCard points={[[-0.72, 0.22], [0.8, 0.22], [0.76, 0.27], [-0.73, 0.27]]} thickness={0.01} color={P.paper} rough={0.002} position-z={s * 0.02} castShadow={false} />
        </group>
      ))}
      <PaperBox size={[1.3, 0.03, 0.38]} print={stripes({colors: ['#C99B6B', '#B98A5E'], count: 10})} position-y={0.27} />
      <PaperBox size={[0.035, 1.35, 0.035]} color={P.bark} position={[0.05, 0.9, 0]} />
      <PaperCard points={[[0.1, 0.38], [0.1, 1.5], [0.82, 0.4]]} thickness={0.015} color={P.paper} print={stripes({colors: [P.paper, '#E9DCC4'], count: 6})} edgeColor="#C9B89A" seed={63} />
      <PaperCard points={[[0.0, 0.42], [0.0, 1.3], [-0.55, 0.42]]} thickness={0.015} color={P.ochre} seed={64} />
      <group position={[0.05, 1.56, 0]}><PaperBanner width={0.3} height={0.14} pole={0.02} segments={3} amp={0.4} color={P.sea} stripe={null} seed={3} /></group>
    </group>
  );
};

// A buoy and a fish that leaps out of the paper sea (it rises from behind a row of waves and dives back in).
const Buoy = () => {
  const frame = useCurrentFrame();
  const b = bob(frame, {amp: 0.04, roll: 0.12, period: 46, phase: 17});
  return (
    <group position-y={b.y - 0.05} rotation={[b.pitch, 0, b.roll]}>
      <mesh geometry={BUOY} material={paperMaterial({print: stripes({colors: [P.red, P.paper], count: 4, vertical: false})})} position-y={0.22} castShadow receiveShadow />
      <PaperBox size={[0.025, 0.35, 0.025]} color={P.ink} position-y={0.55} />
    </group>
  );
};
const BUOY = new THREE.ConeGeometry(0.2, 0.44, 12, 1);
const FISH = [[-0.28, 0], [-0.12, 0.1], [0.12, 0.09], [0.24, 0.03], [0.4, 0.13], [0.36, 0], [0.4, -0.13], [0.24, -0.03], [0.12, -0.09], [-0.12, -0.1]];
const Fish = ({from, x0 = 0, len = 1.3, height = 0.75}) => {
  const frame = useCurrentFrame();
  const u = (frame - from) / 30;
  if (u <= 0 || u >= 1) return null;
  const y = height * 4 * u * (1 - u) - 0.12, slope = (height * 4 * (1 - 2 * u)) / len;
  return (
    <group position={[x0 + len * u, y, 0]} rotation-z={Math.atan(slope) + Math.PI}>
      <PaperCard points={FISH} thickness={0.04} color={P.ochre} seed={91} />
      <PaperCard points={circle(0.025, {x: -0.16, y: 0.02})} thickness={0.01} color={P.ink} rough={0} position-z={0.025} castShadow={false} />
    </group>
  );
};

const Pier = () => (
  <group>
    <PaperBox size={[0.55, 0.04, 2.3]} print={stripes({colors: ['#B98A5E', '#A27449'], count: 9, vertical: false})} position={[0, 0.3, 1.15]} />
    {[0.2, 1.0, 1.8, 2.25].flatMap((z) => [-0.24, 0.24].map((x) => <PaperBox key={x + '|' + z} size={[0.07, 0.32, 0.07]} color={P.bark} position={[x, 0.15, z]} />))}
  </group>
);

const LIGHT_TUBE = new THREE.CylinderGeometry(0.24, 0.34, 2.0, 16, 1, true);
const LIGHT_ROOF = new THREE.ConeGeometry(0.32, 0.36, 12);
const Lighthouse = () => (
  <group>
    <mesh geometry={LIGHT_TUBE} material={paperMaterial({print: stripes({colors: [P.red, P.paper], count: 6, vertical: false})})} position-y={1.0} castShadow receiveShadow />
    <PaperCard points={circle(0.4)} thickness={0.04} color={P.paper} rotation-x={-Math.PI / 2} position-y={2.0} seed={71} />
    <PaperBox size={[0.34, 0.32, 0.34]} color={P.fireLight} position-y={2.18} />
    <mesh geometry={LIGHT_ROOF} material={paperMaterial({color: P.red})} position-y={2.52} castShadow />
  </group>
);

// A gull seen from above: body along z, swept wings along ±x that beat.
const Gull = ({seed = 0}) => {
  const frame = useCurrentFrame();
  const flap = 0.5 * Math.sin(frame * 0.3 + seed);
  return (
    <group position-y={-0.06} rotation-y={0.4 * seed}>
      <group rotation-x={-Math.PI / 2}>
        <PaperCard points={[[0, -0.2], [0.05, -0.05], [0.035, 0.12], [0, 0.17], [-0.035, 0.12], [-0.05, -0.05]]} thickness={0.05} color={P.cloud} seed={80 + seed} />
      </group>
      {[1, -1].map((s) => (
        <group key={s} rotation-z={s * (0.25 + flap)} scale-x={s}>
          <group rotation-x={-Math.PI / 2}>
            <PaperCard points={[[0.02, 0.06], [0.2, 0.08], [0.42, -0.04], [0.2, -0.02], [0.02, -0.06]]} thickness={0.012} color={s > 0 ? '#E4DED4' : P.cloud} seed={82 + seed + s} />
          </group>
        </group>
      ))}
    </group>
  );
};

// Things on wires come down from above the frame and bounce on their wire.
const Drop = ({at: from, length, children, ...rest}) => {
  const frame = useCurrentFrame();
  const d = spring({frame: frame - from, fps: 30, config: {damping: 9, stiffness: 90}});
  return <Hanging length={0.5 + (length - 0.5) * d} {...rest}>{children}</Hanging>;
};

const HOUSES = [
  {x: -2.5, z: -1.7, w: 1.1, d: 0.9, h: 0.85, r: 0.55, wall: P.paper, roof: P.terracotta, ch: [0.25, -0.2]},
  {x: -1.2, z: -2.0, w: 1.0, d: 0.9, h: 1.05, r: 0.5, wall: '#F1D08A', roof: '#4F6D7A', ch: null},
  {x: 0.1, z: -1.5, w: 1.15, d: 0.95, h: 0.8, r: 0.55, wall: '#E9B2A1', roof: P.terracotta, ch: [-0.3, -0.22]},
  {x: -2.0, z: -3.2, w: 1.0, d: 0.9, h: 0.95, r: 0.5, wall: '#D7E4E6', roof: P.red, ch: null},
  {x: -0.5, z: -3.4, w: 1.2, d: 1.0, h: 1.1, r: 0.6, wall: P.paper, roof: '#4F6D7A', ch: [0.3, -0.25]},
  {x: 1.1, z: -2.9, w: 0.95, d: 0.85, h: 0.85, r: 0.5, wall: '#CFE0C3', roof: P.terracotta, ch: null},
];
const TREES = [[-3.0, -4.1, 'pine', 0.55], [-1.4, -4.4, 'round', 0.42], [0.4, -4.5, 'pine', 0.6], [2.1, -4.0, 'round', 0.46], [2.9, -3.1, 'pine', 0.5],
  [-3.1, -2.6, 'round', 0.36], [3.0, -1.1, 'pine', 0.42], [1.4, -4.9, 'round', 0.5], [-2.6, -5.0, 'pine', 0.65]];

const Village = () => (
  <group>
    {[[-5.9, 2.0, P.leafLight, 1], [-5.4, 1.5, P.leaf, 2], [-4.9, 1.0, '#93B062', 3]].map(([z, h, c, sd]) => (
      <PopUp key={sd} at={at(z)} depth={0.1} position-z={z}><PaperHill width={6.8} height={h} color={c} seed={sd} /></PopUp>
    ))}
    {TREES.map(([x, z, kind, s], i) => (
      <PopUp key={'t' + i} at={at(z)} depth={0.1} squash position={[x, 0, z]} lie={(i % 3 - 1) * 0.5} shadow={s * 1.6}>
        <PaperTree kind={kind} trunk={s * 0.9} radius={s * 0.62} color={kind === 'pine' ? P.pine : P.leaf} light={kind === 'pine' ? '#5E8A5E' : P.leafLight} seed={i + 3} />
      </PopUp>
    ))}
    {HOUSES.map((h, i) => (
      <PopUp key={'h' + i} at={at(h.z)} depth={h.d} squash position={[h.x + 0.15, 0, h.z]} shadow={[h.w + 0.7, h.d + 0.7]}>
        <PaperHouse width={h.w} depth={h.d} height={h.h} roof={h.r} wall={h.wall} roofColor={h.roof} chimney={h.ch} seed={i * 13} thickness={0.03} />
      </PopUp>
    ))}
    {HOUSES.filter((h) => h.ch).map((h, i) => (
      <group key={'s' + i} position={[h.x + 0.15, 0, h.z]}>
        <group position={chimneyTop({height: h.h, roof: h.r, depth: h.d, chimney: h.ch})}>
          <PaperSmoke from={84 + i * 9} every={9} life={84} rise={0.55} drift={[0.22, -0.1]} size={0.13} seed={i + 1} />
        </group>
      </group>
    ))}
    <PopUp at={at(-1.6)} depth={0.7} squash position={[2.25, 0, -2.0]} shadow={1.3}><Lighthouse /></PopUp>
    <group position={[2.25, 0, -2.0]}>
      <PopUp at={at(-1.6) + 10} depth={0.05} position-y={2.73}><PaperBanner width={0.45} height={0.22} pole={0.5} segments={5} color={P.sea} stripe={P.paper} seed={1} /></PopUp>
    </group>
    <PopUp at={at(-0.6)} depth={0.1} position-z={-0.6}>
      <PaperBox size={[0.05, 1.0, 0.05]} color={P.bark} position={[-2.95, 0.5, 0]} />
      <PaperBox size={[0.05, 1.0, 0.05]} color={P.bark} position={[0.9, 0.5, 0]} />
      <PaperBunting from={[-2.95, 0.98, 0]} to={[0.9, 0.98, 0]} count={13} sag={0.22} size={0.13} seed={2} />
    </PopUp>
  </group>
);

const Sea = () => (
  <group>
    {[1.3, 2.7, 4.0, 5.3].map((z, i) => <Waves key={z} z={z} i={i} />)}
    <PopUp at={at(2.0)} depth={0.4} squash position={[-0.9, 0, 2.0]} shadow={[1.9, 0.7]}><Boat /></PopUp>
    <PopUp at={at(1.2)} depth={2.3} squash position={[1.9, 0, 0.05]}><Pier /></PopUp>
    <group position={[1.9, 0.32, 2.3]}>
      <PopUp at={at(1.2) + 8} depth={0.05}><PaperBanner width={0.4} height={0.2} pole={0.75} segments={5} color={P.red} stripe={P.paper} seed={5} /></PopUp>
    </group>
    <PopUp at={at(3.4)} depth={0.4} squash position={[-2.4, 0, 3.4]} shadow={0.6}><Buoy /></PopUp>
    <group position={[0.6, 0, 3.35]}><Fish from={104} /><Fish from={168} x0={0.9} len={1.1} height={0.6} /></group>
    {[[-2.9, 0.45, 0.42, 1], [-2.4, 0.75, 0.26, 2], [3.0, 0.55, 0.36, 3], [2.8, 1.0, 0.22, 4]].map(([x, z, s, sd]) => (
      <PopUp key={sd} at={at(z)} depth={s} squash position={[x, 0, z]} shadow={s * 2}><PaperRock size={s} seed={sd} /></PopUp>
    ))}
  </group>
);

const Showcase = () => {
  const frame = useCurrentFrame();
  const camera = orbitCamera(frame, {target: [0, 0.6, -0.9], yaw: [-8, 0], pitch: [44, 38], distance: [25, 23], fov: 30, from: 0, to: 205});
  return (
    <PaperScene camera={camera} shadowArea={9} shadowTarget={[0, 0, -0.5]} light={{azimuth: -55, elevation: 36}}
      tiltShift={{center: 0.47, band: 0.13, ramp: 0.24, radius: 14}}>
      <PaperTable />
      <PaperBook t={1} width={BOOK.width} depth={BOOK.depth} farPrint={farPrint()} nearPrint={nearPrint()} near={<Sea />}>
        <Village />
        <Drop at={40} length={10.6} position={[-1.3, 14, -3.6]} seed={3}><PaperCloud width={1.8} height={0.75} seed={4} /></Drop>
        <Drop at={50} length={11} position={[1.45, 14, -4.4]} seed={6}><PaperCloud width={1.4} height={0.6} seed={9} /></Drop>
        <Drop at={60} length={11.2} position={[-1.7, 14, 2.4]} seed={8} sway={0.03}><Gull seed={1} /></Drop>
        <Drop at={70} length={11.5} position={[0.8, 14, 1.0]} seed={10} sway={0.03}><Gull seed={2} /></Drop>
      </PaperBook>
    </PaperScene>
  );
};

registerRoot(() => (
  <>
    <Composition id="Showcase" component={Showcase} width={1080} height={1920} fps={30} durationInFrames={210} />
    <Still id="Reference" component={Reference} width={1080} height={1350} />
  </>
));
