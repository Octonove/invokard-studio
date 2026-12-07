// Demo of the watercolor style: a landscape that paints itself (Showcase) and the scene shared by every style (Reference).
//
//   INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs render examples/styles/watercolor/src/index.jsx Showcase out.mp4
import React from 'react';
import {Composition, Still, registerRoot, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {Boat, Figure, Hill, House, River, SunDisc, Tree, Wash, WatercolorScene, look, reveal, screenPoint, sway} from 'invokard-studio/styles/watercolor';

const P = look.pigments;

// ------------------------------------------------------------------ Showcase (1080×1920, 7 s)
// 0 s: the pencil drawing and the first bloom of the sky · the sky floods · the far hills, the meadow, the hill, the river,
// the cottage, the trees and the boat are laid one after another · from ~6 s it rests, with the boil keeping it alive.
const SHOW_CAMERA = {position: [8, 2.2, 25], target: [-1, -0.2, -2], fov: 36};
const Showcase = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <WatercolorScene width={width} height={height} margin={[0.055, 0.15, 0.055, 0.25]} pencil={0.45}
      camera={SHOW_CAMERA} light={[5, 9, -2]} shadowBounds={14}>
      <Wash reveal={reveal(frame, -5, 56)} from={[0.24, 0.78]} area={[0.04, 0.42, 0.96, 0.87]} clouds={0.6} />
      <SunDisc position={screenPoint(SHOW_CAMERA, width / height, [0.74, 0.76], 60)} radius={2.4} reveal={reveal(frame, 20, 30)} />
      <Hill position={[-10, 1.1, -22]} radius={11} height={2.8} color="#a5b5c9" reveal={reveal(frame, 32, 40)} seed={11} />
      <Hill position={[8, 0.4, -19]} radius={9} height={2.2} color="#aec1a9" reveal={reveal(frame, 40, 40)} seed={12} />
      <Hill position={[0, -1.6, 0]} radius={30} height={0.6} color={P.oliveGreen} reveal={reveal(frame, 50, 46)} seed={13}
        from={[-6, -1.6, -10]} />
      <River points={[[-3, -26], [-7, -14], [-8, -5], [-6.6, 3], [-2.5, 7], [3, 8.6], [10, 10]]} y={-1.56} width={0.9}
        widen={2.6} reveal={reveal(frame, 70, 50)} />
      <Hill position={[0, 0, 0]} reveal={reveal(frame, 62, 46)} />
      <House reveal={reveal(frame, 92, 56)} />
      <Tree position={[-2.4, 0, 0.6]} reveal={reveal(frame, 108, 44)} />
      <Tree position={[2.3, -0.05, -1.7]} trunk={0.8} crown={0.75} color={P.sapGreen} reveal={reveal(frame, 118, 44)} seed={21} />
      <Tree position={[-3.6, -0.35, -2.4]} trunk={1.1} crown={0.8} reveal={reveal(frame, 126, 44)} seed={22} />
      <Tree position={[3.9, -1.6, 8.4]} trunk={0.95} crown={0.75} color={P.sapGreen} reveal={reveal(frame, 132, 44)} seed={23} />
      <Boat position={[1.2, -1.56, 8.1]} rotation={-0.28} roll={sway(frame, {period: 70, amplitude: 0.05})}
        reveal={reveal(frame, 140, 40)} />
    </WatercolorScene>
  );
};

// ------------------------------------------------------------------ Reference (1080×1350, one frame)
// The scene every style draws, for side-by-side comparison.
const REF_CAMERA = {position: [6, 5, 9], target: [0, 1, 0], fov: 30};
const Reference = () => {
  const {width, height} = useVideoConfig();
  return (
    <WatercolorScene width={width} height={height} margin={0.04} camera={REF_CAMERA} light={[5, 7, 3]}>
      <Wash area={[0, 0.3, 1, 1]} from={[0.2, 0.9]} />
      <SunDisc position={screenPoint(REF_CAMERA, width / height, [0.8, 0.84], 40)} radius={1.5} />
      <Hill position={[0, 0, 0]} radius={5} height={1.6} />
      <House />
      <Tree position={[-2.4, 0, 0.6]} />
      <Figure position={[1.5, 0, 1.2]} facing={0.5} />
    </WatercolorScene>
  );
};

registerRoot(() => (
  <>
    <Composition id="Showcase" component={Showcase} width={1080} height={1920} fps={30} durationInFrames={210} />
    <Still id="Reference" component={Reference} width={1080} height={1350} />
  </>
));
