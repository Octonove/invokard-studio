// The picture fields of the four styles left empty: each <Style>Empty scene is its <Style>Plain scene plus the picture
// components and hooks given no file, and must come out the same pixel for pixel. *Missing name a file that is not in
// public/: the render must stop with a message that says so. Checks* draw the whole frame white when what they check
// holds and black when it does not (an accent kept, a star outlined, a clay logo made once per grid); NeonOn* draw the
// same tubes with `on` as a value and as a function.
import React from 'react';
import {AbsoluteFill, Composition, registerRoot} from 'invokard-studio';
import {PaperCard, PaperCutout, PaperScene, PaperSign, PaperTable, circle, loadPicture, look as paperLook} from 'invokard-studio/styles/paper';
import {ClayCharacter, ClayScene, clayLogo, clayPicture, useAsset} from 'invokard-studio/styles/clay';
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

const verdict = (holds) => <AbsoluteFill style={{background: holds ? '#ffffff' : '#000000'}} />;

// public/accent.png, 1024 px on white: a letter 20 x 100 px at (500, 500), its accent 10 x 10 px 20 px above it, a
// speck as big as the accent far from any letter and a 3 x 3 px speck beside the letter. The specks are dust; the
// accent stays, so the picture is trimmed to the letter and its accent (plus a 2 px margin): 24 x 134 px.
const ChecksAccent = () => {
  const pic = useAsset('accent.png', () => loadPicture('accent.png').promise);
  return pic ? verdict(pic.kind === 'removed' && pic.width === 24 && pic.height === 134) : null;
};

// public/star-logo.svg: a cup, steam, a name and a four-pointed star at the top right. The star is one closed tube
// round its edge (traced along its middle it would be a cross: two open tubes).
const ChecksStar = () => {
  const sign = useAsset('neon:star-logo.svg', () => neonPicture('star-logo.svg', {width: 2.4, height: 1.25, radius: 0.016}));
  if (!sign) return null;
  const all = sign.icon.strokes.flatMap((s) => s.points);
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  const corner = sign.icon.strokes.filter((s) => s.points.every(([x, y]) => (x - x0) / (x1 - x0) > 0.7 &&
    (y1 - y) / (y1 - y0) < 0.3));
  return verdict(sign.kind === 'icon' && corner.length === 1 && corner[0].closed);
};

// clayLogo is made once per file, size and grid.
const ChecksClayGrid = () => {
  const made = useAsset('clay-grid', async () => {
    const a = clayLogo('accent.png', {grid: 120}), b = clayLogo('accent.png', {grid: 160});
    await Promise.all([a, b]);
    return {holds: a !== b && a === clayLogo('accent.png', {grid: 120})};
  });
  return made ? verdict(made.holds) : null;
};

const NeonOn = ({on}) => (
  <NeonScene camera={{position: [0, 1.8, 6], target: [0, 1.8, 0], fov: 38}}>
    <NeonIcon icon="star" size={1} position={[0, 2, 0]} color="#ff2d78" glass={false} on={on} />
  </NeonScene>
);
const NeonOnValue = () => <NeonOn on={0.4} />;
const NeonOnFunction = () => <NeonOn on={() => 0.4} />;

const SCENES = {PaperPlain, PaperEmpty, PaperMissing, ClayPlain, ClayEmpty, NeonPlain, NeonEmpty, NeonMissing, WatercolorPlain,
  WatercolorEmpty, ChecksAccent, ChecksStar, ChecksClayGrid, NeonOnValue, NeonOnFunction};

registerRoot(() => (
  <>
    {Object.entries(SCENES).map(([id, component]) => (
      <Composition key={id} id={id} component={component} width={W} height={H} fps={30} durationInFrames={1} />
    ))}
  </>
));
