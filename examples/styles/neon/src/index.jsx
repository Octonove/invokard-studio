// Demo of the neon style: a coffee cup that draws itself in glass, then ABIERTO striking letter by letter.
import React from 'react';
import {Composition, Easing, interpolate, registerRoot, Still, useCurrentFrame} from 'invokard-studio';
import {colorShift, drawOn, hum, letterOn, look, NeonScene, NeonSign, NeonText, NeonTube, Sparks, tubeHead}
  from 'invokard-studio/styles/neon';
import {Reference} from './Reference.jsx';
import {Minimal} from './Minimal.jsx';

// ---------------------------------------------------------------- the cup, in metres around its centre
const wave = (x, phase) => Array.from({length: 6}, (_, i) => [x + 0.07 * Math.sin(i * 1.3 + phase), 0.6 + i * 0.11]);
const CUP = {
  body: [[-0.5, 0.42], [-0.47, 0.1], [-0.4, -0.2], [-0.24, -0.39], [0, -0.45], [0.24, -0.39], [0.4, -0.2], [0.47, 0.1],
    [0.5, 0.42], [0.17, 0.44], [-0.17, 0.44]],
  handle: [[0.47, 0.25], [0.7, 0.25], [0.79, 0.08], [0.7, -0.1], [0.42, -0.17]],
  saucer: [[-0.78, -0.55], [-0.42, -0.63], [0, -0.66], [0.42, -0.63], [0.78, -0.55]],
  steam: [wave(-0.2, 0), wave(0.02, 1.7), wave(0.24, 3.1)],
};
const CUP_AT = [0.05, 2.45, 0];
const timing = {
  body: [-18, 66], handle: [44, 22], saucer: [58, 26],
  steam: [[78, 30], [86, 30], [94, 30]],
};
const LETTERS = {start: 112, stagger: 8, duration: 16, seed: 'abierto'};

const Showcase = () => {
  const frame = useCurrentFrame();
  const amber = look.colors.amber;
  const steam = colorShift(frame, ['#e8f6ff', look.colors.cyan, look.colors.violet], {start: 140, hold: 8, blend: 20, loop: false});
  const buzz = hum(frame, 'cup');
  const draw = (k) => drawOn(frame, ...timing[k]);
  const head = (f) => tubeHead(CUP.body, drawOn(f, ...timing.body), {closed: true}) ||
    tubeHead(CUP.handle, drawOn(f, ...timing.handle)) || tubeHead(CUP.saucer, drawOn(f, ...timing.saucer)) ||
    CUP.steam.map((s, i) => tubeHead(s, drawOn(f, ...timing.steam[i]), {radius: 0.012})).find(Boolean) || null;
  const push = interpolate(frame, [0, 209], [0, 1], {easing: Easing.out(Easing.cubic)});
  const camera = {position: [1.1 - 0.35 * push, 3.0, 9.6 - 0.7 * push], target: [0.05, 1.7, 0], fov: 36};
  return (
    <NeonScene camera={camera}>
      <group position={CUP_AT}>
        <NeonTube points={CUP.body} closed color={amber} reveal={draw('body')} glass={false} on={buzz} />
        <NeonTube points={CUP.handle} color={amber} reveal={draw('handle')} glass={false} on={buzz} />
        <NeonTube points={CUP.saucer} color={amber} reveal={draw('saucer')} glass={false} on={buzz} />
        {CUP.steam.map((s, i) => (
          <NeonTube key={i} points={s} radius={0.012} color={steam} reveal={drawOn(frame, ...timing.steam[i])} glass={false}
            on={hum(frame, `steam${i}`, 0.05)} spill={0.6} />
        ))}
        <Sparks at={head} seed="cup" />
      </group>
      <NeonSign width={3.05} height={0.86} position={[0, 0.98, 0]}>
        <NeonText text="ABIERTO" font="Barlow Condensed" weight={700} size={0.46} position={[0, -0.23, 0]}
          color={look.colors.pink} on={(i) => letterOn(frame, i, LETTERS) * hum(frame, `l${i}`)} />
      </NeonSign>
    </NeonScene>
  );
};

registerRoot(() => (
  <>
    <Composition id="Showcase" component={Showcase} width={1080} height={1920} fps={30} durationInFrames={210} />
    <Still id="Reference" component={Reference} width={1080} height={1350} />
    <Composition id="Minimal" component={Minimal} width={1080} height={1350} fps={30} durationInFrames={90} />
  </>
));
