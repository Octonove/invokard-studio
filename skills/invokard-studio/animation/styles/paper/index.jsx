// Paper style — cut card, pop-up book. import {...} from 'invokard-studio/styles/paper'
//
// A scene looks like coloured card stock photographed in a room lit by a warm lamp: matte paper with grain and fibres,
// visible thickness with a darker cut edge, prints whose fill ink is out of register, coloured soft shadows, contact
// shadows under every piece and a tilt-shift depth of field. Pieces rise on pop-up hinges and fold back flat.
// Reference: skills/invokard-studio/references/styles/paper.md
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {useVideoConfig} from 'invokard-studio';
import {ThreeCanvas} from 'invokard-studio/three';
import {usePostProcessing} from '../shared.js';
import {PALETTE} from './palette.js';
import {GRAIN} from './material.js';
import {POP} from './motion.js';
import {addTiltShift} from './tiltshift.js';

export {paperMaterial, cardMaterials} from './material.js';
export {prints, stripes, dots, hatch, stone, wood, water, tiles, cloth, pageEdges, map} from './textures.js';
export {shapes, cardGeometry, rect, circle, blob, hill, cloud, flame, bean, star} from './shapes.js';
export {popUp, depthStagger, flutter, settle, bob, bookOpen, orbitCamera, foldSchedule, cameraPath, POP} from './motion.js';
export {PaperCard, PaperBox, ContactShadow, PopUp, Wire, Hanging, Billboard, PaperTree, PaperHill, PaperMound, PaperRock, PaperCloud, PaperFlame, PaperSmoke,
  Scraps, PaperBanner, PaperBunting, PaperHouse, chimneyTop, PaperPage, PaperTable} from './pieces.jsx';
export {PaperBook, bookPageHeight} from './book.jsx';
export {PaperFigure, PaperSoldier, PaperArcher, PaperHorse, PaperKnight, TEAMS} from './figures.jsx';
export {PaperDragon, PaperBreath, FlyingShadow, flapAngle, DRAGON, DRAGON_FEET} from './dragon.jsx';
export {arc, aim, Flight, PaperArrow, Volley} from './flight.jsx';
export {contrastInk, fitText, usePrintFont, textPrint, PaperSign, PaperStandard, PaperShopfront, SHOPFRONT_SILL, PaperStreetLamp, SHOP_ITEMS,
  PaperShopItem, PaperBird, ShopCard, ellipse, capsule, trapezoid, turned} from './shop.jsx';
export {PICTURE, isPictureFile, pictureUrl, loadPicture, usePicture, pictureOutline, distanceField, contours} from '../image.js';
export {PaperCutout, cutoutCard, cutoutAspect, CARD_WHITE, CARD_DARK} from './cutout.jsx';
export {held} from '../shared.js';

// The look: palette and defaults. Every value here is what PaperScene and the pieces use when a prop is left out.
export const look = {
  palette: PALETTE,
  light: {
    key: '#FFD9A0',        // warm main light (a lamp, late sun)…
    keyIntensity: 1.05,    // …× π (physically correct lights, no tone mapping)
    azimuth: -50,          // degrees around y from +z (toward the default camera); negative = from the left
    elevation: 34,         // degrees above the page: low enough for long soft shadows
    fill: '#BFD2EE',       // cool fill from the camera side, so shadows turn blue-violet instead of grey
    fillIntensity: 0.3,
    sky: '#EBC8B4',        // hemisphere: warm pink from above…
    bounce: '#94664E',     // …warm brown from below (light bounced off the table)
    hemiIntensity: 0.55,
    shadowRadius: 5,       // shadow-map texels of penumbra
    shadowMapSize: 4096,
  },
  card: {thickness: 0.03, edge: 0.72, rough: 0.008},   // card thickness (world units), cut-edge shade, cut wobble
  grain: GRAIN,                                        // {scale: world units per grain tile, amount, mottle}
  pop: POP,                                            // spring of the pop-up hinge
  tiltShift: {center: 0.5, band: 0.16, ramp: 0.22, radius: 14},   // fractions of the frame height; radius in output px
  vignette: 0.35,
  warmth: 0.5,
  background: PALETTE.room,
  dpr: 2,                // internal pixels per output pixel (supersampling)
};

const D2R = Math.PI / 180;

const Lights = ({light, target, shadowArea}) => {
  const L = {...look.light, ...light};
  const key = useMemo(() => {
    const l = new THREE.DirectionalLight();
    l.castShadow = true;
    return l;
  }, []);
  const fill = useMemo(() => new THREE.DirectionalLight(), []);
  const az = L.azimuth * D2R, el = L.elevation * D2R, R = shadowArea * 4;
  key.color.set(L.key); key.intensity = L.keyIntensity * Math.PI;
  key.position.set(target[0] + Math.sin(az) * Math.cos(el) * R, target[1] + Math.sin(el) * R, target[2] + Math.cos(az) * Math.cos(el) * R);
  key.target.position.set(...target);
  key.shadow.mapSize.set(L.shadowMapSize, L.shadowMapSize);
  const sc = key.shadow.camera;
  sc.left = -shadowArea; sc.right = shadowArea; sc.top = shadowArea; sc.bottom = -shadowArea; sc.near = R * 0.2; sc.far = R * 2.2;
  sc.updateProjectionMatrix();
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = L.shadowRadius;
  fill.color.set(L.fill); fill.intensity = L.fillIntensity * Math.PI;
  fill.position.set(target[0], target[1] + 40, target[2] + 50);
  fill.target.position.set(...target);
  return (
    <>
      <primitive object={key} />
      <primitive object={key.target} />
      <primitive object={fill} />
      <primitive object={fill.target} />
      <hemisphereLight args={[L.sky, L.bounce, L.hemiIntensity * Math.PI]} />
    </>
  );
};

const CameraRig = ({position, target, fov, near, far}) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.fov = fov; camera.near = near; camera.far = far;
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  return null;
};

const Post = ({tiltShift, vignette, warmth}) => {
  const {size, gl} = useThree();
  const state = useMemo(() => ({update: null, opts: null}), []);
  state.opts = {tiltShift, vignette, warmth};
  usePostProcessing((composer) => {
    state.update = addTiltShift(composer);
    return ({size: s}) => state.update(state.opts.tiltShift, state.opts, s.width, s.height, gl.getPixelRatio());
  });
  return null;
};

// The stage: a full-frame <ThreeCanvas> with the paper light (warm key with soft coloured shadows, cool fill,
// hemisphere), the room behind, and the post-processing (tilt-shift, vignette, warmth). Put pieces inside.
// camera: {position, target, fov = 30, near = 0.1, far = 400} — recompute it every frame to move it (orbitCamera).
// light: overrides of look.light. shadowArea: half-size of the square the key light's shadow covers (world units),
// centred on shadowTarget (the camera target by default). tiltShift: false, true or {center, band, ramp, radius}.
export function PaperScene({width, height, camera = {}, background = look.background, light = {}, shadowArea = 12, shadowTarget = null,
  tiltShift = false, vignette = look.vignette, warmth = look.warmth, dpr = look.dpr, children}) {
  const config = useVideoConfig();
  const w = width ?? config.width, h = height ?? config.height;
  const cam = {position: [0, 8, 12], target: [0, 0, 0], fov: 30, near: 0.1, far: 400, ...camera};
  const ts = tiltShift === true ? look.tiltShift : tiltShift ? {...look.tiltShift, ...tiltShift} : {...look.tiltShift, enabled: false};
  return (
    <ThreeCanvas width={w} height={h} dpr={dpr} flat shadows={{enabled: true, type: THREE.PCFShadowMap}}
      camera={{fov: cam.fov, near: cam.near, far: cam.far, position: cam.position}}>
      <color attach="background" args={[background]} />
      <CameraRig {...cam} />
      <Lights light={light} target={shadowTarget || cam.target} shadowArea={shadowArea} />
      {children}
      <Post tiltShift={ts} vignette={vignette} warmth={warmth} />
    </ThreeCanvas>
  );
}
