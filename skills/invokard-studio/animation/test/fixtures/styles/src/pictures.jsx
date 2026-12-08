// The picture fields of the four styles left empty: each <Style>Empty scene is its <Style>Plain scene plus the picture
// components and hooks given no file, and must come out the same pixel for pixel. *Missing name a file that is not in
// public/: the render must stop with a message that says so.
import React from 'react';
import {Composition, registerRoot} from 'invokard-studio';
import {PaperCard, PaperCutout, PaperScene, PaperSign, PaperTable, circle, look as paperLook} from 'invokard-studio/styles/paper';
import {ClayCharacter, ClayScene, clayPicture, useAsset} from 'invokard-studio/styles/clay';
import {NeonIcon, NeonScene, neonPicture} from 'invokard-studio/styles/neon';
import {Hill, House, PaintedImage, Wash, WatercolorScene} from 'invokard-studio/styles/watercolor';

const W = 360, H = 450;

const PaperPlain = ({children, shift}) => (
  <PaperScene camera={{position: [0, 2.5, 7], target: [0, 0.8, 0], fov: 30}}>
    <PaperTable />
    <PaperCard points={circle(0.6)} thickness={0.05} color={paperLook.palette.sun} position={[-1, 0.6, 0]} />
    <PaperSign text="Hola" width={2} height={0.8} position={[0.8, 0, 0]} {...(shift ? {shift} : {})} />
    {children}
  </PaperScene>
);
const PaperEmpty = () => <PaperPlain shift={[0, 0]}><PaperCutout src={null} /><PaperCutout src="" /></PaperPlain>;
const PaperMissing = () => <PaperPlain><PaperCutout src="nope.png" /></PaperPlain>;

const ClayPlain = () => (
  <ClayScene width={W} height={H} camera={{position: [0, 1.6, 5], target: [0, 0.5, 0], fov: 30}}>
    <ClayCharacter height={0.8} />
  </ClayScene>
);
const ClayEmpty = () => {
  const a = useAsset(null, () => clayPicture('nope.png'));
  const b = useAsset('', () => clayPicture('nope.png'));
  return a || b ? null : <ClayPlain />;
};

const NeonPlain = () => (
  <NeonScene camera={{position: [0, 1.8, 6], target: [0, 1.8, 0], fov: 38}}>
    <NeonIcon icon="heart" size={1} position={[0, 2, 0]} color="#ff2d78" glass={false} />
  </NeonScene>
);
const NeonEmpty = () => {
  const a = useAsset(null, () => neonPicture('nope.svg'));
  const b = useAsset('', () => neonPicture('nope.svg'));
  return a || b ? null : <NeonPlain />;
};
const NeonMissing = () => (useAsset('neon:nope.svg', () => neonPicture('nope.svg')) ? <NeonPlain /> : null);

const WatercolorPlain = ({children}) => (
  <WatercolorScene width={W} height={H} margin={0.05} camera={{position: [6, 4, 9], target: [0, 0.8, 0], fov: 32}}>
    <Wash colors={['#8fb3dc', '#f1e0bd']} />
    <Hill radius={6} height={1.5} />
    <House roof="#7d93c4" />
    {children}
  </WatercolorScene>
);
const WatercolorEmpty = () => <WatercolorPlain><PaintedImage src={null} /><PaintedImage src="" /></WatercolorPlain>;

const SCENES = {PaperPlain, PaperEmpty, PaperMissing, ClayPlain, ClayEmpty, NeonPlain, NeonEmpty, NeonMissing, WatercolorPlain,
  WatercolorEmpty};

registerRoot(() => (
  <>
    {Object.entries(SCENES).map(([id, component]) => (
      <Composition key={id} id={id} component={component} width={W} height={H} fps={30} durationInFrames={1} />
    ))}
  </>
));
