// The minimal example from references/styles/neon.md, as it is printed there.
import React from 'react';
import {useCurrentFrame} from 'invokard-studio';
import {NeonScene, NeonSign, NeonText, NeonTube, drawOn, hum, letterOn, look} from 'invokard-studio/styles/neon';

const HEART = [[0, -0.42], [-0.38, -0.05], [-0.42, 0.2], [-0.24, 0.36], [0, 0.22], [0.24, 0.36], [0.42, 0.2],
  [0.38, -0.05]];

export const Minimal = () => {
  const frame = useCurrentFrame();
  return (
    <NeonScene camera={{position: [0.8, 1.7, 7], target: [0, 1.9, 0], fov: 38}}>
      <NeonTube points={HEART} closed position={[0, 2.75, 0]} color={look.colors.red}
        reveal={drawOn(frame, 0, 40)} glass={false} on={hum(frame, 'heart')} />
      <NeonSign width={3.2} height={0.9} position={[0, 1.45, 0]}>
        <NeonText text="¡Sí, mañana!" font="Caveat" weight={700} size={0.42} position={[0, -0.16, 0]}
          color={look.colors.cyan} on={(i) => letterOn(frame, i, {start: 30, stagger: 4})} />
      </NeonSign>
    </NeonScene>
  );
};
