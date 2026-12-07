// Demo of the clay style (invokard-studio/styles/clay): plasticine stop motion on a tabletop set.
//   Showcase   1080×1920, 7 s: a lump of clay is pressed, turns into a creature that looks around, props hop in, it jumps.
//   Reference  1080×1350, one frame: the scene shared by all the styles (hill, house, tree, character, sun).
import React from 'react';
import {Composition, Still, registerRoot, spring, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {
  ClayCharacter, ClayHill, ClayHouse, ClayRock, ClayScene, ClaySun, ClayTree, blink, dropIn, held, hillHeight, hop,
  hopIn, keyframes, look, morph, shapes, squash, stretch,
} from 'invokard-studio/styles/clay';

// ------------------------------------------------------------------ Showcase

const GROUND = {radius: 3.2, height: 0.28};
const onGround = ([x, , z]) => [x, hillHeight(x, z, GROUND) - 0.02, z];
const BLOB = shapes.blob({radius: 0.5, seed: 3});
const BEAN = shapes.bean({height: 1, seed: 11});

const Showcase = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const f = held(frame, 2);                       // the clay moves on twos; the camera moves on every frame

  // pressed by an invisible thumb, then it rises into a body (overshoots and settles)
  const press = keyframes(f, [[6, 1], [24, 0.76], [28, 0.76]]);
  const grow = spring({frame: f - 28, fps, config: {damping: 9, stiffness: 80}});
  const body = morph(BLOB, BEAN, grow);
  const features = spring({frame: f - 52, fps, config: {damping: 10}});
  const jump = hop(f, {start: 160, height: 0.75, air: 14, crouch: 6, land: 16});
  const sy = (f < 30 ? press : 1) * jump.squash[1] * squash(f, {at: 30, amount: -0.1, frames: 16})[1];

  const gaze = keyframes(f, [[56, [0, 0]], [62, [-0.8, 0.1]], [74, [-0.8, 0.1]], [80, [0.85, 0.15]], [92, [0.85, 0.15]],
    [98, [-0.8, 0.3]], [120, [-0.8, 0.3]], [124, [0.8, -0.3]], [138, [0.8, -0.3]], [142, [0.4, 0.9]], [154, [0.1, 0.1]],
    [182, [0, 0]]]);
  const wave = f >= 184 && f < 202 ? Math.sin((f - 184) * 0.8) : 0;
  const armUp = keyframes(f, [[154, 0.35], [160, 2.2], [172, 2.2], [178, 0.4]]);
  const armRight = f < 182 ? armUp : keyframes(f, [[182, 0.4], [186, 2.5], [200, 2.5], [206, 0.4]]) + 0.35 * wave;

  const tree = hopIn(f, {start: 100, from: [-3.6, 0, -2.2], to: [-0.8, 0, -2.2], hops: 3, frames: 22, seed: 1});
  const rock = hopIn(f, {start: 120, from: [3.0, 0, 0.85], to: [0.62, 0, 0.85], hops: 3, frames: 18, height: 0.3, seed: 2});
  const house = dropIn(f, {start: 138, height: 7, frames: 8, amount: 0.18});

  const camera = keyframes(frame, [
    [0, {position: [0.3, 1.0, 3.7], target: [0, 0.45, 0], fov: 32}],
    [40, {position: [0.25, 1.0, 3.4], target: [0, 0.5, 0], fov: 32}],
    [100, {position: [0.4, 1.5, 5.0], target: [0, 0.7, -0.8], fov: 32}],
    [152, {position: [0.55, 1.8, 6.2], target: [0.05, 0.78, -1.2], fov: 32}],
    [209, {position: [0.5, 1.75, 5.9], target: [0.05, 0.76, -1.1], fov: 32}],
  ]);

  return (
    <ClayScene width={width} height={height} camera={camera} focus={[0, 0.7, 0]} aperture={1.1}>
      <ClayHill radius={GROUND.radius} height={GROUND.height} />
      {/* far hills, out of focus */}
      <ClayHill position={[-4.5, 0, -9]} radius={3.2} height={1.6} color={look.palette.olive} seed={5} />
      <ClayHill position={[3.8, 0, -10.5]} radius={3.6} height={2.1} color={look.palette.teal} seed={6} />
      <ClayHill position={[0.2, 0, -13]} radius={4} height={2.6} color={look.palette.green} seed={7} />
      {/* pebbles in the foreground: depth for the first frame */}
      <ClayRock position={onGround([-0.42, 0, 1.75])} size={0.12} color={look.palette.pink} seed={8} contact={0.12} />
      <ClayRock position={onGround([0.38, 0, 2.15])} size={0.09} color={look.palette.blue} seed={9} contact={0.1} />
      <ClaySun position={[0.8, 2.9, -8]} radius={0.75} rotation={[0.25, -0.1, 0]} />

      <ClayTree position={onGround(tree.position)} lift={tree.lift} squash={tree.squash} rotation={[0, tree.turn, 0]} />
      <ClayRock position={onGround(rock.position)} lift={rock.lift} squash={rock.squash} size={0.32} rotation={[0, 0.6 + rock.turn, 0]} />
      <ClayHouse position={[0.45, 0, -3.6]} rotation={[0, -0.35, 0]} lift={house.lift} squash={house.squash} scale={0.8} />

      <ClayCharacter position={onGround([0, 0, 0])} rotation={[0, gaze[0] * 0.25, 0]} lift={jump.lift} squash={stretch(sy)}
        bodyShape={grow < 0.999 || grow > 1.001 ? body : undefined} features={features} gaze={gaze}
        blink={blink(f, [70, 112, 168, 196])} armLeft={armUp} armRight={armRight} />
    </ClayScene>
  );
};

// ------------------------------------------------------------------ Reference (the scene shared by every style)

const HILL = {radius: 5, height: 0.3};
const FLOOR = -0.3;                               // the table sits below, so the top of the hill is at y = 0
const atHill = (x, z) => [x, FLOOR + hillHeight(x, z, HILL) - 0.02, z];

const Reference = () => {
  const {width, height} = useVideoConfig();
  return (
    <ClayScene width={width} height={height} floor={FLOOR} aperture={0.55}
      camera={{position: [6, 5, 9], target: [0, 1, 0], fov: 30}}>
      <ClayHill position={[0, FLOOR, 0]} radius={HILL.radius} height={HILL.height} />
      <ClayHouse position={atHill(0, 0)} />
      <ClayTree position={atHill(-2.4, 0.6)} />
      <ClayCharacter position={atHill(1.5, 1.2)} rotation={[0, 0.52, 0]} armLeft={2.5} armRight={0.3} gaze={[0, 0.1]} />
      <ClaySun position={[-1.3, 2.3, -5.4]} radius={0.8} rotation={[-0.17, 0.47, 0, 'YXZ']} />
    </ClayScene>
  );
};

registerRoot(() => (
  <>
    <Composition id="Showcase" component={Showcase} width={1080} height={1920} fps={30} durationInFrames={210} />
    <Still id="Reference" component={Reference} width={1080} height={1350} />
  </>
));
