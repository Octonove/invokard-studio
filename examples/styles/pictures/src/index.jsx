// Demo of a business's own logo and product photos in the four visual styles. The files are in ../public (fictitious
// businesses); pass your own with --props, e.g. --props '{"logo": "my-logo.png", "product": "my-cake.webp"}'.
// An empty name ('') leaves that picture out, and the scene is drawn as if the field did not exist.
import React from 'react';
import {Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {
  ContactShadow, PaperCard, PaperCutout, PaperPage, PaperScene, PaperSign, PaperTable, PopUp, cutoutAspect, look as paperLook, rect,
  usePicture,
} from 'invokard-studio/styles/paper';
import {ClayPicture, ClayScene, becomes, clayLogo, clayPicture, dropIn, held, useAsset} from 'invokard-studio/styles/clay';
import {
  NeonIcon, NeonPhoto, NeonScene, drawOn, flicker, frameSize, hum, neonPicture, photoFrame,
} from 'invokard-studio/styles/neon';
import {Hill, House, PaintedImage, Tree, Wash, WatercolorScene, reveal} from 'invokard-studio/styles/watercolor';

const P = paperLook.palette;

// ---------------------------------------------------------------- paper: a logo glued on a sign, products in front
// A picture is loaded inside the scene with usePicture (the frame waits for it); its aspect lays the sign out.
const PaperLogoSign = ({logo}) => {
  const mark = usePicture(logo);
  if (!mark) return null;
  const aspect = cutoutAspect(mark, {border: 0.04, frame: 'card'});
  const h = Math.min(1.1, 3.2 / aspect), w = h * aspect + 0.4;
  return (
    <group>
      {[-1, 1].map((side) => (
        <PaperCard key={side} points={rect(0.1, 1.1)} thickness={0.05} color={P.umbra} position={[side * (w / 2 - 0.3), 0, -0.04]}
          seed={14 + side} />
      ))}
      <group position-y={1}>
        <PaperSign text="" width={w} height={h + 0.3} color={P.ochre} thickness={0.06} seed={12} />
        <PaperCutout picture={mark} height={h} width={h * aspect} border={0.04} frame="card" thickness={0.022} seed={13}
          position={[0, 0.15, 0.06]} />
      </group>
    </group>
  );
};

const Paper = ({logo = 'cafeteria-la-guera-logo.jpg', products = ['tarta-de-queso.webp', 'terraza-la-guera.webp']}) => (
  <PaperScene camera={{position: [0, 4.2, 10.5], target: [0, 1.2, 0], fov: 30}} light={{azimuth: -25, elevation: 40}} shadowArea={7}
    tiltShift={{center: 0.5, band: 0.3, ramp: 0.3, radius: 8}}>
    <PaperTable />
    <PaperPage width={12} depth={8} position-z={1} color={P.page} />
    {logo ? <PopUp at={6} depth={0.1} position={[0, 0, -1.2]}><PaperLogoSign logo={logo} /></PopUp> : null}
    {products.filter(Boolean).slice(0, 2).map((src, i) => (
      <PopUp key={src} at={24 + i * 8} depth={0.2} squash position={[i ? 1.3 : -1.3, 0, 1.2]}>
        <group rotation-y={i ? -0.18 : 0.18}>
          <PaperCutout src={src} height={1.2} width={1.7} seed={30 + i} />
          <ContactShadow width={1.6} depth={0.5} opacity={0.4} />
        </group>
      </PopUp>
    ))}
  </PaperScene>
);

// ---------------------------------------------------------------- clay: a product grown from a ball, a logo on a plaque
// clayPicture / clayLogo are slow (pixels and distance fields): made once through useAsset, before the scene mounts.
const Clay = ({product = 'hamburguesa-brasa-y-pan.webp', logo = 'brasa-y-pan-sello.png'}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const f = held(frame, 2);
  const pic = useAsset(product ? `clay:${product}` : null, () => clayPicture(product));
  const plaque = useAsset(logo ? `clay-logo:${logo}` : null, () => clayLogo(logo, {width: 0.62, height: 0.62}));
  if ((product && !pic) || (logo && !plaque)) return null;          // the frame waits for them
  const grow = becomes(f, {at: 6, frames: 60});
  const fall = dropIn(f, {start: 72, frames: 7, height: 0.9, amount: 0.2, settle: 12});
  return (
    <ClayScene width={width} height={height} camera={{position: [0, 1.1, 4.9], target: [0.12, 0.36, 0], fov: 30}} aperture={0.6}>
      {pic ? (
        <ClayPicture picture={pic} form={grow.form} parts={grow.parts} lift={grow.lift} squash={grow.squash}
          position={[-0.35, 0, 0]} scale={0.85 / Math.max(pic.size[0], pic.size[1])} seed={20} />
      ) : null}
      {plaque && f >= 72 ? (
        <ClayPicture picture={plaque} parts={Math.min(1, Math.max(0, (f - 81) / 10))} position={[0.72, 0, -0.25]}
          rotation={[0, -0.25, 0]} lift={fall.lift} squash={fall.squash} seed={40} />
      ) : null}
    </ClayScene>
  );
};

// ---------------------------------------------------------------- neon: a logo bent in glass, a photo in a light box
// neonPicture is made once through useAsset too. A photo with a scene behind cannot be bent: it is backlit in a box
// framed by a tube.
const Neon = ({logo = 'peluqueria-nandu-logo.svg', photo = 'terraza-la-guera.webp'}) => {
  const frame = useCurrentFrame();
  const sign = useAsset(logo ? `neon:${logo}` : null, () => neonPicture(logo, {width: 2.4, height: 1.25, radius: 0.016}));
  const shot = useAsset(photo ? `neon:${photo}` : null, () => neonPicture(photo, {width: 1.2, height: 1.2}));
  if ((logo && !sign) || (photo && !shot)) return null;
  const draw = drawOn(frame, 8, 48);
  // a picture that is a photo itself is shown in its box; one that bends is a tube
  const tube = sign && sign.kind === 'icon' ? sign : null;
  const opts = tube ? {size: tube.size, mount: true, bare: 10} : null;
  const box = shot && shot.kind === 'photo' ? [1.05 * Math.min(1, shot.aspect), 1.05 * Math.min(1, shot.aspect) / shot.aspect] : null;
  return (
    <NeonScene camera={{position: [0.6, 1.8, 7.2], target: [0, 2.05, 0], fov: 38}}>
      {tube ? (
        <group position={[0, 3.0, 0]}>
          <NeonIcon icon={tube.icon} {...opts} color="#ff2d78" radius={0.016} reveal={draw} glass={false} on={hum(frame, 'logo')}
            spark={false} />
        </group>
      ) : null}
      {box ? (
        <group position={[0, 1.25, 0]}>
          <NeonIcon icon={photoFrame(box[0], box[1])} size={frameSize(box[0], box[1])} mount bare={0} color="#33e1ff" radius={0.014}
            reveal={drawOn(frame, 40, 30)} glass={false} on={hum(frame, 'frame')} spark={false} />
          <NeonPhoto image={shot.image} width={box[0]} height={box[1]} color={shot.color} on={flicker(frame, 'photo', 66, 14)} />
        </group>
      ) : null}
    </NeonScene>
  );
};

// ---------------------------------------------------------------- watercolour: a logo and a product, painted
const Watercolor = ({logo = 'dulce-cuchara-logo.jpg', product = 'tarta-de-queso.webp'}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <WatercolorScene width={width} height={height} margin={0.05} camera={{position: [6, 4, 9], target: [0, 0.8, 0], fov: 32}}>
      <Wash colors={['#8fb3dc', '#f1e0bd']} reveal={reveal(frame, 0, 30)} />
      <Hill radius={6} height={1.5} reveal={reveal(frame, 10, 30)} />
      <House roof="#7d93c4" position={[1.6, 0, -1.5]} reveal={reveal(frame, 20, 30)} />
      <Tree position={[-3.4, 0, -1.6]} reveal={reveal(frame, 30, 30)} />
      {/* the product stands on the lower edge of the painting, sketched in pencil first */}
      {product ? (
        <PaintedImage src={product} box={[300, 820, 480, 400]} align={[0.5, 1]} ground="#8fb3dc" simplify={0.7} whites
          shadow={1} pencil={0.35} sketch={reveal(frame, 30, 20)} reveal={reveal(frame, 44, 50)} seed={4} />
      ) : null}
      {/* the logo over the sky, on paper lifted out of the wash, written left to right */}
      {logo ? (
        <PaintedImage src={logo} box={[250, 100, 580, 280]} halo={18} ground="#5b3a29" crisp sweep
          reveal={reveal(frame, 70, 30)} seed={6} layer={1} />
      ) : null}
    </WatercolorScene>
  );
};

registerRoot(() => (
  <>
    <Composition id="Paper" component={Paper} width={1080} height={1350} fps={30} durationInFrames={60} />
    <Composition id="Clay" component={Clay} width={1080} height={1350} fps={30} durationInFrames={100} />
    <Composition id="Neon" component={Neon} width={1080} height={1350} fps={30} durationInFrames={90} />
    <Composition id="Watercolor" component={Watercolor} width={1080} height={1350} fps={30} durationInFrames={110} />
  </>
));
