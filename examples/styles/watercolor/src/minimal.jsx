// The minimal example of references/styles/watercolor.md, exactly as it is printed there.
import React from 'react';
import {Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {Hill, House, Paint, Tree, Wash, WatercolorScene, reveal} from 'invokard-studio/styles/watercolor';

const Painting = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <WatercolorScene width={width} height={height} margin={0.05}
      camera={{position: [6, 4, 9], target: [0, 0.8, 0], fov: 32}}>
      <Wash colors={['#8fb3dc', '#f1e0bd']} reveal={reveal(frame, 0, 40)} />
      <Hill radius={6} height={1.5} reveal={reveal(frame, 20, 40)} />
      <House roof="#7d93c4" reveal={reveal(frame, 40, 50)} />
      <Tree position={[-2.2, 0, 1]} reveal={reveal(frame, 60, 40)} />
      <mesh position={[2, 0.45, 1.3]}>
        <sphereGeometry args={[0.45, 48, 24]} />
        <Paint color="#e39aa6" reveal={reveal(frame, 70, 30)} from={[2, 0.9, 1.3]} spread={1} />
      </mesh>
    </WatercolorScene>
  );
};

registerRoot(() => (
  <Composition id="Minimal" component={Painting} width={1080} height={1350} fps={30} durationInFrames={120} />
));
