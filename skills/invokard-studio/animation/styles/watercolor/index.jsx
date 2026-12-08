// Watercolor: a 3D scene painted on cold-press paper.   import {...} from 'invokard-studio/styles/watercolor';
//
//   <WatercolorScene width={1080} height={1350} camera={{position: [6, 5, 9], target: [0, 1, 0], fov: 30}}>
//     <Wash reveal={reveal(frame, 0, 40)} />
//     <House reveal={reveal(frame, 30, 50)} />
//   </WatercolorScene>
//
// The scene is drawn with a soft two-tone shading (a wash, and the same wash under a shadow glaze), then one pass turns
// it into watercolor: wobbly hand-made borders, pigment pooled at the drying edges, wet-in-wet bleeding, pigment
// mottling and granulation in the paper valleys, a faint pencil underdrawing and the paper itself. Everything is a pure
// function of the frame number. See references/styles/watercolor.md.
import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {Pass} from 'three/examples/jsm/postprocessing/Pass.js';
import {continueRender, delayRender, useCurrentFrame} from 'invokard-studio';
import {loadGoogleFont} from 'invokard-studio/google-fonts';
import {ThreeCanvas} from 'invokard-studio/three';
import {held, usePostProcessing} from '../shared.js';
import {usePicture} from '../image.js';
import {paintable, paintedAspect} from './picture.js';
import {
  BIRDS, MARGIN_COVER, NORMAL_DEPTH, PAINTED_IMAGE, PAINTED_TEXT, PAINT_FRAGMENT_BODY, PAINT_FRAGMENT_HEAD, PAINT_VERTEX_HEAD, PAINT_VERTEX_WORLD, SMOKE,
  TABLE_PASS, WASH, WATERCOLOR_PASS,
} from './shaders.js';

// ------------------------------------------------------------------ the look

// Colours are pigments at the strength they are laid on white paper (sRGB hex). Darker = more pigment.
export const look = {
  paperColor: '#fbf7ee',          // warm white: also the colour of every highlight
  pencilColor: '#6a6c78',         // graphite
  shadow: '#8e8fc4',              // the glaze laid over a wash for its shadow side (ultramarine + a touch of rose)
  sky: ['#8cb2dc', '#c9def0', '#fbf0d8'],   // top to bottom
  light: [4, 7, 5],               // direction the sun comes from (world)
  pigments: {
    ultramarine: '#7f9bd6', cerulean: '#9dcae2', sapGreen: '#a9c97a', hookersGreen: '#73a27a',
    oliveGreen: '#b8c47e', yellowOchre: '#ebcb8d', lemon: '#f6e99a', burntSienna: '#d29873',
    rawUmber: '#ad977a', terracotta: '#dc8f70', rose: '#e8a9b3', paynesGrey: '#5b6475',
  },
  // Pass defaults. edgeDarkening, granulation, wobble, bleed, boil, paper and mottle are multipliers (0 = off, 1 = the
  // tuned look, 2 = twice as strong); pencil is the opacity of the underdrawing.
  pass: {paper: 1, edgeDarkening: 1, granulation: 1, wobble: 1, bleed: 1, boil: 1, boilEvery: 2, mottle: 1, pencil: 0.45},
  // The pixel sizes behind wobble = 1 and boil = 1, for a frame 1080 px on its short side (they scale with the frame).
  px: {wobble: 4.5, boil: 1.1},
};

const lin = (hex) => new THREE.Color(hex);                       // sRGB hex -> linear (colour management is on)
const density = (hex) => {
  const c = lin(hex);
  return new THREE.Vector3(-Math.log(Math.max(c.r, 0.002)), -Math.log(Math.max(c.g, 0.002)), -Math.log(Math.max(c.b, 0.002)));
};

// ------------------------------------------------------------------ motion (pure functions of the frame)

const clamp01 = (x) => Math.min(1, Math.max(0, x));
// Progress 0..1 of a wash laid from `start` over `duration` frames. It spreads fast while wet and slows as the paper
// drinks it (ease-out). Pass it as `reveal` to Wash, Paint or any piece.
export const reveal = (frame, start, duration = 36) => {
  const t = clamp01((frame - start) / duration);
  return 1 - Math.pow(1 - t, 2.2);
};
// A stretch of a 0..1 progress: sub(p, 0.3, 0.8) is 0 until p = 0.3 and 1 from p = 0.8 (to stagger parts of a piece).
export const sub = (p, a, b) => clamp01((p - a) / (b - a));
// A gentle back-and-forth (boats, branches), held on twos like the boil so it matches the hand-drawn rhythm.
export const sway = (frame, {period = 90, amplitude = 1, phase = 0, every = 2} = {}) =>
  amplitude * Math.sin((held(frame, every) / period) * Math.PI * 2 + phase);

// The world point seen at [u, v] of the frame (0..1, y up) at `distance` along the view, for a camera given as plain
// values (the `camera` prop of WatercolorScene). Use it to hang a SunDisc in a corner of the sky.
export const screenPoint = ({position = [6, 5, 9], target = [0, 1, 0], fov = 30}, aspect, [u, v], distance = 40) => {
  const eye = new THREE.Vector3(...position);
  const f = new THREE.Vector3(...target).sub(eye).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(r, f);
  const t = Math.tan((fov * Math.PI) / 360);
  const dir = f.addScaledVector(r, (u * 2 - 1) * t * aspect).addScaledVector(up, (v * 2 - 1) * t);
  return eye.addScaledVector(dir, distance).toArray();
};

// ------------------------------------------------------------------ the paint material

// A MeshLambertMaterial patched into a two-tone wash: `color` where the sun reaches, `color` under a `shadow` glaze where
// it does not (cast shadows included), the paper where it is fully lit (highlight). The wash spreads from `from`
// (world point) as `reveal` goes 0 -> 1; until it arrives the paper stays reserved (white, pencil showing).
//   glints  0..1: short dashes of paper left unpainted along x (water)
//   snow    0..1: pigment lifted from the faces that look up, in growing patches (snow settling)
//   glow    0..1: the piece turns into lamplight (the scene's `lamp` colour, untouched by glazes; see WatercolorScene)
export function watercolorMaterial({
  color = look.pigments.sapGreen, shadow = look.shadow, glaze = 0.65, highlight = 0.5, granulation = 0.45,
  modelling = 0.35, reveal: progress = 1, from = [0, 0, 0], spread = 3, seed = 0, glints = 0, snow = 0, glow = 0,
  flatShading = false, side = THREE.FrontSide,
} = {}) {
  const uniforms = {
    uPaint: {value: lin(color)}, uShadowTint: {value: lin(shadow)}, uGlaze: {value: glaze}, uHighlight: {value: highlight},
    uGranulation: {value: granulation}, uModel: {value: modelling}, uReveal: {value: progress},
    uFrom: {value: new THREE.Vector3(...from)}, uSpread: {value: spread}, uSeed: {value: seed},
    uGlints: {value: glints}, uSnow: {value: snow}, uGlow: {value: glow}, uReserve: {value: 1},
  };
  const material = new THREE.MeshLambertMaterial({color: 0xffffff, flatShading, side});
  material.userData.watercolor = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = PAINT_VERTEX_HEAD + shader.vertexShader.replace('#include <worldpos_vertex>', PAINT_VERTEX_WORLD);
    shader.fragmentShader = PAINT_FRAGMENT_HEAD + shader.fragmentShader.replace('#include <opaque_fragment>', PAINT_FRAGMENT_BODY);
  };
  material.customProgramCacheKey = () => 'invokard-watercolor-paint';
  return material;
}

// Updates a watercolorMaterial in place (colours, reveal, seed point…): cheap, call it every frame.
export function setPaint(material, {
  color, shadow, glaze, highlight, granulation, modelling, reveal: progress, from, spread, seed, glints, snow, glow,
}) {
  const u = material.userData.watercolor;
  if (color !== undefined) u.uPaint.value.set(color);
  if (shadow !== undefined) u.uShadowTint.value.set(shadow);
  if (glaze !== undefined) u.uGlaze.value = glaze;
  if (highlight !== undefined) u.uHighlight.value = highlight;
  if (granulation !== undefined) u.uGranulation.value = granulation;
  if (modelling !== undefined) u.uModel.value = modelling;
  if (progress !== undefined) u.uReveal.value = progress;
  if (from !== undefined) u.uFrom.value.set(...from);
  if (spread !== undefined) u.uSpread.value = spread;
  if (seed !== undefined) u.uSeed.value = seed;
  if (glints !== undefined) u.uGlints.value = glints;
  if (snow !== undefined) u.uSnow.value = snow;
  if (glow !== undefined) u.uGlow.value = glow;
}

// The material as JSX, inside a <mesh>:  <mesh><sphereGeometry /><Paint color="#e39aa6" reveal={p} from={[0, 1, 0]} /></mesh>
export function Paint({flatShading = false, side = THREE.FrontSide, ...props}) {
  const material = useMemo(() => watercolorMaterial({flatShading, side}), [flatShading, side]);
  setPaint(material, {color: look.pigments.sapGreen, shadow: look.shadow, glaze: 0.65, highlight: 0.5, granulation: 0.45,
    modelling: 0.35, reveal: 1, from: [0, 0, 0], spread: 3, seed: 0, glints: 0, snow: 0, glow: 0, ...props});
  useLayoutEffect(() => () => material.dispose(), [material]);
  return <primitive object={material} attach="material" />;
}

// ------------------------------------------------------------------ 2D washes

// A flat wash laid over an area of the frame (uv, y up), behind the 3D scene: a sky, a background, a colour field.
// colors: 1-4 pigments from the top of the area to its bottom. It blooms from `from` (uv) as `reveal` goes 0 -> 1.
// Several washes glaze over each other (their transmittances multiply); `layer` orders them.
//   bloom       {colors, from: [u, v], reveal, soft}: a second charge dropped into the wet wash (a sunset blooming into
//               the blue); it spreads from its own point with a front `soft` wide (fraction of the area)
//   cloudColor  clouds tinted with this pigment instead of lifted back to the paper
//   cloudBleed  0..1: the clouds feather into the wet sky (wet-in-wet)
//   splatter    0..: a few satellite drops around `from` from the first moment (the drop that started it)
//   over        true: a glaze laid over the finished scene (evening light) instead of behind it
const flat = (n) => [0, 1, 2, 3].slice(0, n).map(() => new THREE.Color());
const fullFrame = (props) => (
  <mesh frustumCulled={false} {...props} userData={{watercolorNoPencil: true, watercolorNoShadow: true}}>
    <planeGeometry args={[2, 2]} />
  </mesh>
);
const multiplyBlend = {
  depthTest: false, depthWrite: false,
  // glaze: the destination is multiplied by the transmittance, and its alpha (1 - granulation) likewise
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
  blendSrcAlpha: THREE.DstAlphaFactor, blendDstAlpha: THREE.ZeroFactor,
};
// paper over what is there by the source alpha (colour and alpha alike): the margin cover, a picture's reserve
const paperBlend = {
  depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
const useFrameSize = (u) => {
  const {size, gl} = useThree();
  const pr = gl.getPixelRatio();
  u.uRes.value.set(size.width * pr, size.height * pr);
  u.uUnit.value = (Math.min(size.width, size.height) * pr) / 1080;
};
const setColors = (target, colors) => {
  const list = (Array.isArray(colors) ? colors : [colors]).slice(0, 4);
  list.forEach((c, i) => target[i].set(c));
  return list.length;
};

export function Wash({
  colors = look.sky, reveal: progress = 1, from = [0.3, 0.85], area = [0, 0, 1, 1], edge = 1, clouds = 0.5,
  granulation = 0.8, variation = 1, seed = 0, layer = 0, bloom = null, cloudColor = null, cloudBleed = 0, splatter = 0,
  over = false,
}) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uCols: {value: flat(4)}, uCount: {value: 1}, uArea: {value: new THREE.Vector4()},
      uFrom: {value: new THREE.Vector2()}, uRes: {value: new THREE.Vector2()}, uUnit: {value: 1}, uReveal: {value: 1},
      uEdge: {value: 1}, uClouds: {value: 0.5}, uGranulation: {value: 0.8}, uVariation: {value: 1}, uSeed: {value: 0},
      uCols2: {value: flat(4)}, uCount2: {value: 1}, uFrom2: {value: new THREE.Vector2()}, uReveal2: {value: 0},
      uSoft2: {value: 0.3}, uCloudColor: {value: new THREE.Color(-1, 0, 0)}, uCloudBleed: {value: 0}, uSplatter: {value: 0},
      uOver: {value: 0},
    },
    vertexShader: WASH.vertexShader, fragmentShader: WASH.fragmentShader, ...multiplyBlend,
  }), []);
  const u = material.uniforms;
  u.uCount.value = setColors(u.uCols.value, colors);
  u.uArea.value.set(...area);
  u.uFrom.value.set(...from);
  useFrameSize(u);
  u.uReveal.value = progress; u.uEdge.value = edge; u.uClouds.value = clouds;
  u.uGranulation.value = granulation; u.uVariation.value = variation; u.uSeed.value = seed;
  u.uReveal2.value = bloom ? (bloom.reveal ?? 1) : 0;
  if (bloom) {
    u.uCount2.value = setColors(u.uCols2.value, bloom.colors);
    u.uFrom2.value.set(...(bloom.from || from));
    u.uSoft2.value = bloom.soft ?? 0.3;
  }
  if (cloudColor) u.uCloudColor.value.set(cloudColor); else u.uCloudColor.value.setRGB(-1, 0, 0);   // r < 0: lift
  u.uCloudBleed.value = cloudBleed; u.uSplatter.value = splatter; u.uOver.value = over ? 1 : 0;
  useLayoutEffect(() => () => material.dispose(), [material]);
  return fullFrame({renderOrder: (over ? 1000 : -1000) + layer, material});
}

// One-stroke birds over the scene: a "v" each, its wings beating. birds: [[u, v, span, beat], ...] with the position
// in uv of the frame (y up), the span in reference pixels and the beat in -1 (wings down) .. 1 (up). Up to 8.
// A beat that follows the frame:  Math.sin(frame / 4 + i)  (pure function of the frame; hold it on twos if you like).
export function Birds({birds = [], color = look.pigments.paynesGrey, strength = 1, layer = 0}) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uBirds: {value: Array.from({length: 8}, () => new THREE.Vector4())}, uCount: {value: 0},
      uInk: {value: new THREE.Vector3()}, uRes: {value: new THREE.Vector2()}, uUnit: {value: 1},
    },
    vertexShader: BIRDS.vertexShader, fragmentShader: BIRDS.fragmentShader, ...multiplyBlend,
  }), []);
  const u = material.uniforms;
  const list = birds.slice(0, 8);
  list.forEach((b, i) => u.uBirds.value[i].set(...b));
  u.uCount.value = list.length;
  u.uInk.value.copy(density(color)).multiplyScalar(strength);
  useFrameSize(u);
  useLayoutEffect(() => () => material.dispose(), [material]);
  return fullFrame({renderOrder: 900 + layer, material});
}

// A soft grey plume rising from `position` (world), on a quad that faces the camera. size: [width, height] (world).
// time: seconds (it drifts and curls with it); amount: 0..1 how far up the plume has risen; drift: lean to the side.
export function Smoke({
  position = [0, 0, 0], size = [0.8, 2.4], time = 0, amount = 1, drift = 0.15, seed = 0, color = '#b9b9c4', strength = 1,
}) {
  const camera = useThree((s) => s.camera);
  const facing = useRef(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {uTime: {value: 0}, uAmount: {value: 1}, uSeed: {value: 0}, uDrift: {value: 0}, uInk: {value: new THREE.Vector3()}},
    vertexShader: SMOKE.vertexShader, fragmentShader: SMOKE.fragmentShader, ...multiplyBlend, depthTest: true,
    transparent: true,
  }), []);
  const u = material.uniforms;
  u.uTime.value = time; u.uAmount.value = amount; u.uSeed.value = seed; u.uDrift.value = drift;
  u.uInk.value.copy(density(color)).multiplyScalar(strength);
  useLayoutEffect(() => { facing.current.quaternion.copy(camera.quaternion); });   // after the CameraRig has placed it
  useLayoutEffect(() => () => material.dispose(), [material]);
  return (
    <group position={position}>
      <group ref={facing}>
        <mesh position={[0, size[1] / 2, 0]} material={material} renderOrder={500}
          userData={{watercolorNoPencil: true, watercolorNoShadow: true}}>
          <planeGeometry args={size} />
        </mesh>
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ text written with a brush

// Fits a text into w × h (px): the largest size from `size` down to `minSize` on one line, then on two lines (split at
// the space that balances them best), and only then smaller than `minSize`. It never leaves the box and is never cut.
const PAD = 48;                                         // room around the box for swashes, accents and descenders
export const fitText = (ctx, text, w, h, {font, weight = 700, size = 160, minSize = 90, maxLines = 2, lineHeight = 1}) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  const ink = (line, px) => {
    ctx.font = `${weight} ${px}px "${font}"`;
    const m = ctx.measureText(line);
    return {width: Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), ascent: m.actualBoundingBoxAscent,
      descent: m.actualBoundingBoxDescent};
  };
  const block = (lines, px) => {
    const ms = lines.map((l) => ink(l, px));
    const height = (lines.length - 1) * px * lineHeight + ms[0].ascent + ms[ms.length - 1].descent;
    return {width: Math.max(...ms.map((m) => m.width)), height, ascent: ms[0].ascent};
  };
  const fits = (lines, px) => { const b = block(lines, px); return b.width <= w && b.height <= h; };
  const one = [clean];
  const two = words.length > 1 && maxLines > 1
    ? words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
      .sort((a, b) => block(a, 100).width - block(b, 100).width)[0]
    : null;
  for (let px = size; px >= minSize; px--) if (fits(one, px)) return {px, lines: one, ...block(one, px)};
  if (two) for (let px = size; px >= minSize; px--) if (fits(two, px)) return {px, lines: two, ...block(two, px)};
  const lines = two && block(two, 100).width < block(one, 100).width ? two : one;
  let px = minSize;
  while (px > 8 && !fits(lines, px)) px--;
  return {px, lines, ...block(lines, px)};
};

// One load per family and weight, through invokard-studio/google-fonts (bundled families never touch the network).
const fontLoads = new Map();
const fontLoad = (family, weight) => {
  const key = `${family}|${weight}`;
  if (!fontLoads.has(key)) fontLoads.set(key, loadGoogleFont(family, 'normal', {weights: [String(weight)]}).waitUntilDone());
  return fontLoads.get(key);
};

// Text written with a brush over the painting, line after line, left to right, then wobbled, edged and granulated by
// the pass like any wash. box: [x, y, width, height] in px of the frame (top-left origin): the text is centred in it and
// fitted with fitText (size → minSize, then two lines, then smaller). font: a family name of invokard-studio/google-fonts
// (one of the fifteen bundled ones keeps the render offline); the component loads it and waits for it before drawing.
// color: the pigment. crisp: no wet-in-wet bleeding in or out of it (small lines stay clean; it still wobbles and pools).
export function PaintedText({
  text = '', font = 'Caveat', weight = 700, box = [60, 300, 960, 200], size = 160, minSize = 90, maxLines = 2,
  lineHeight = 1, align = 'center', color = '#33405e', strength = 1, reveal: progress = 1, seed = 0, layer = 0, crisp = false,
}) {
  const {size: frame, gl, advance} = useThree();
  const spec = `${weight} 40px "${font}"`;
  const key = `${spec}|${text}`;
  const [ready, setReady] = useState(null);
  const pending = useRef(null);
  // asked for while rendering (not in an effect), so the frame waits for the font from the very first frame
  const loading = fontLoad(font, weight);
  useLayoutEffect(() => {
    const handle = delayRender(`watercolor text font ${font}`);
    pending.current = handle;
    let alive = true;
    loading.then(() => document.fonts.load(spec, text || 'A')).catch(() => {})
      .then(() => { if (alive) setReady(key); });
    return () => { alive = false; if (pending.current === handle) { pending.current = null; continueRender(handle); } };
  }, [key, loading, spec, text]);
  useLayoutEffect(() => {
    // the text is now drawn with the loaded font: draw the 3D frame again (the canvas only redraws when the frame
    // number changes) and release the frame on the next paint
    if (ready !== key || pending.current === null) return;
    const handle = pending.current;
    pending.current = null;
    advance(performance.now());
    requestAnimationFrame(() => continueRender(handle));
  }, [ready, key, advance]);
  const [bx, by, bw, bh] = box;
  const unit = (Math.min(frame.width, frame.height) * gl.getPixelRatio()) / 1080;
  const drawn = useMemo(() => {
    const canvas = document.createElement('canvas');
    const W = bw + PAD * 2, H = bh + PAD * 2;
    canvas.width = Math.ceil(W * unit); canvas.height = Math.ceil(H * unit);
    const ctx = canvas.getContext('2d');
    const fit = fitText(ctx, text, bw, bh, {font, weight, size, minSize, maxLines, lineHeight});
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    ctx.font = `${weight} ${fit.px}px "${font}"`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    const top = PAD + (bh - fit.height) / 2;
    const lines = fit.lines.map((line, i) => {
      const m = ctx.measureText(line);
      const wInk = Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
      const x = align === 'left' ? PAD + m.actualBoundingBoxLeft : PAD + (bw - wInk) / 2 + m.actualBoundingBoxLeft;
      const base = top + fit.ascent + i * fit.px * lineHeight;
      ctx.fillText(line, x, base);
      const x0 = x - m.actualBoundingBoxLeft, x1 = x0 + wInk;
      return [x0 / W, x1 / W, 1 - (base + m.actualBoundingBoxDescent) / H, 1 - (base - m.actualBoundingBoxAscent) / H];
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    return {texture, lines, px: fit.px};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, font, weight, bx, by, bw, bh, size, minSize, maxLines, lineHeight, align, unit, ready]);
  useLayoutEffect(() => () => drawn.texture.dispose(), [drawn]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      tText: {value: null}, uBox: {value: new THREE.Vector4()}, uLines: {value: [0, 1, 2].map(() => new THREE.Vector4())},
      uCount: {value: 0}, uInk: {value: new THREE.Vector3()}, uSize: {value: new THREE.Vector2()}, uReveal: {value: 1},
      uSeed: {value: 0}, uCrisp: {value: 0},
    },
    vertexShader: PAINTED_TEXT.vertexShader, fragmentShader: PAINTED_TEXT.fragmentShader, ...multiplyBlend,
    transparent: true,             // drawn after every other wash, and after the paper cover of marginUnderText
  }), []);
  const u = material.uniforms;
  u.tText.value = drawn.texture;
  u.uBox.value.set((bx - PAD) / frame.width, 1 - (by + bh + PAD) / frame.height, (bx + bw + PAD) / frame.width,
    1 - (by - PAD) / frame.height);
  drawn.lines.slice(0, 3).forEach((l, i) => u.uLines.value[i].set(...l));
  u.uCount.value = Math.min(drawn.lines.length, 3);
  u.uInk.value.copy(density(color)).multiplyScalar(strength);
  u.uSize.value.set(bw + PAD * 2, bh + PAD * 2);
  u.uReveal.value = progress; u.uSeed.value = seed; u.uCrisp.value = crisp ? 1 : 0;
  useLayoutEffect(() => () => material.dispose(), [material]);
  return fullFrame({renderOrder: 1100 + layer, material});
}

// ------------------------------------------------------------------ a picture painted (a logo, a product photo)

// A picture of public/ (a logo, a product photo) painted on the sheet: the paint under it is lifted back to the paper
// (its shape and a thin rim, as masking fluid leaves, and `lift` of the paint in an area `halo` px round it), then the
// picture is laid in as washes, with pigment pooled at its edges, that the pass wobbles, edges and granulates like the
// rest. A photo with a scene behind it is painted as a vignette: it fades out inside a strip of paper kept round it, under
// a light glaze of `ground` that ties it to the palette. A pale picture (a white logo) is left as paper inside a patch of
// `ground` (at least 14 px round it), painted round it.
//   src        a file of public/ ('logo.png', 'ejemplos/tarta.webp'); or picture: one already loaded with usePicture
//   box        [x, y, width, height] px of the frame (top-left origin): the picture is fitted in it keeping its painted
//              aspect (paintedAspect) and placed by align ([0..1, 0..1], 0 = left / top)
//   reveal     0..1: the paint arrives. sweep: left to right with a wet front, like a written line (a logo); otherwise it
//              blooms from `from` (uv of the picture, y up): a light first wash, then the details
//   simplify   0..1: flattens a photo into patches of colour (0 keeps a logo exact). whites: a photo's whites are left as
//              paper and its blacks softened (a product)
//   shadow     0..1: the scene's light on it (a glaze over its left side) and its shadow at its foot (a product standing;
//              a vignette keeps the light of its photo)
//   pencil, sketch   strength of a pencil sketch of its outline and its progress 0..1 (draw it before the paint); a
//              picture with a sketch also hides the pencil underdrawing of what it covers, and is outlined in it (but
//              a vignette)
//   halo, lift the lifted area round it (px; 0 = only the rim) and how much of the paint it lifts (0..1)
//   crisp      no wet-in-wet bleeding in or out of it (it still wobbles and pools); layer: order of several pictures
// Drawn after the margin cover and before the texts, so a picture may stand over the ragged border of the painting.
// Returns nothing while the picture loads: the frame waits for it (usePicture).
export function PaintedImage({
  src = null, picture: given = null, box = [60, 300, 960, 300], align = [0.5, 0.5], halo = 0, lift = 0.85,
  ground = look.pigments.paynesGrey,
  simplify = 0, whites = false, strength = 1, granulation = 0.35, crisp = false, reveal: progress = 1, sweep = false,
  from = [0.5, 0.3], shadow = 0, pencil = 0, sketch = 1, seed = 0, layer = 0,
}) {
  const {size: frame, gl} = useThree();
  const loaded = usePicture(given ? null : src);
  const picture = given || loaded;
  const unit = (Math.min(frame.width, frame.height) * gl.getPixelRatio()) / 1080;
  const [bx, by, bw, bh] = box;
  const [ax, ay] = align;
  const standing = shadow > 0;
  const area = picture && picture.light ? Math.max(halo, 14) : halo;
  const drawn = useMemo(() => {
    if (!picture) return null;
    const aspect = paintedAspect(picture);
    const w = Math.min(bw, bh * aspect), h = w / aspect;
    const pad = Math.ceil(Math.max(area * 2 + 8, standing ? w * 0.16 : 0, picture.kind === 'photo' ? 48 : 0));
    const canvases = paintable(picture, {rw: w, rh: h, pad, texel: unit, simplify, halo: area});
    const color = new THREE.CanvasTexture(canvases.color);
    color.colorSpace = THREE.SRGBColorSpace;
    const mask = new THREE.CanvasTexture(canvases.mask);
    mask.colorSpace = THREE.NoColorSpace;
    mask.generateMipmaps = false;
    mask.minFilter = THREE.LinearFilter;
    return {color, mask, x: bx + (bw - w) * ax, y: by + (bh - h) * ay, w, h, pad, tw: canvases.width, th: canvases.height,
      reach: canvases.reach};
  }, [picture, bx, by, bw, bh, ax, ay, area, standing, simplify, unit]);
  useLayoutEffect(() => () => { if (drawn) { drawn.color.dispose(); drawn.mask.dispose(); } }, [drawn]);
  const [paint, cover, eraser] = useMemo(() => {
    const u = {
      tColor: {value: null}, tMask: {value: null}, uBox: {value: new THREE.Vector4()}, uSize: {value: new THREE.Vector2()},
      uTexel: {value: new THREE.Vector2()}, uRect: {value: new THREE.Vector4()}, uFrom: {value: new THREE.Vector2()},
      uReach: {value: 8}, uHalo: {value: 0}, uLift: {value: 0.85}, uReveal: {value: 1}, uSketch: {value: 1}, uSweep: {value: 0}, uSeed: {value: 0}, uStrength: {value: 1},
      uGran: {value: 0.35}, uCrisp: {value: 0}, uVignette: {value: 0}, uWhites: {value: 0}, uLight: {value: 0},
      uShadow: {value: 0}, uPencil: {value: 0},
      uGround: {value: new THREE.Vector3()}, uShade: {value: new THREE.Vector3()}, uGraphite: {value: new THREE.Vector3()},
    };
    // the two draws share every uniform but uReserve
    const shader = {vertexShader: PAINTED_IMAGE.vertexShader, fragmentShader: PAINTED_IMAGE.fragmentShader, transparent: true};
    return [
      new THREE.ShaderMaterial({uniforms: {...u, uReserve: {value: 0}}, ...shader, ...multiplyBlend}),
      new THREE.ShaderMaterial({uniforms: {...u, uReserve: {value: 1}}, ...shader, ...paperBlend}),
      // drawn into the normals of the pencil pass only (see NormalDepthPass)
      new THREE.ShaderMaterial({uniforms: {tMask: u.tMask, uBox: u.uBox, uSize: u.uSize, uRect: u.uRect,
        uVignette: u.uVignette, uSeed: u.uSeed}, vertexShader: PAINTED_IMAGE.vertexShader,
      fragmentShader: PAINTED_IMAGE.eraser, blending: THREE.NoBlending, depthTest: false, depthWrite: false}),
    ];
  }, []);
  useLayoutEffect(() => () => { paint.dispose(); cover.dispose(); eraser.dispose(); }, [paint, cover, eraser]);
  if (!drawn) return null;
  const u = paint.uniforms;
  const {x, y, w, h, pad} = drawn;
  const W = w + pad * 2, H = h + pad * 2;
  u.tColor.value = drawn.color; u.tMask.value = drawn.mask;
  u.uBox.value.set((x - pad) / frame.width, 1 - (y + h + pad) / frame.height, (x + w + pad) / frame.width,
    1 - (y - pad) / frame.height);
  u.uSize.value.set(W, H);
  u.uTexel.value.set(1 / drawn.tw, 1 / drawn.th);
  u.uRect.value.set(pad / W, pad / H, (pad + w) / W, (pad + h) / H);
  u.uFrom.value.set(...from);
  u.uReach.value = drawn.reach; u.uHalo.value = area; u.uLift.value = lift;
  u.uReveal.value = progress; u.uSketch.value = sketch; u.uSweep.value = sweep ? 1 : 0; u.uSeed.value = seed;
  u.uStrength.value = strength; u.uGran.value = granulation; u.uCrisp.value = crisp ? 1 : 0;
  u.uVignette.value = picture.kind === 'photo' ? 1 : 0; u.uWhites.value = whites ? 1 : 0; u.uLight.value = picture.light ? 1 : 0;
  u.uShadow.value = shadow; u.uPencil.value = pencil;
  u.uGround.value.copy(density(ground)); u.uShade.value.copy(density(look.shadow)); u.uGraphite.value.copy(density(look.pencilColor));
  return (
    <>
      {fullFrame({renderOrder: 1060 + layer * 2, material: cover})}
      {fullFrame({renderOrder: 1061 + layer * 2, material: paint})}
      {pencil > 0 ? (
        <mesh frustumCulled={false} visible={false} material={eraser}
          userData={{watercolorPencilEraser: true, watercolorNoShadow: true}}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      ) : null}
    </>
  );
}

// ------------------------------------------------------------------ the scene and its pass

// Renders the view normals and depth of the visible scene (reveals ignored) for the pencil underdrawing.
class NormalDepthPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene; this.camera = camera; this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType});
    this.material = new THREE.ShaderMaterial(NORMAL_DEPTH);
    this.clear = new THREE.Color();
  }
  setSize(w, h) { this.target.setSize(w, h); }
  render(renderer) {
    const hidden = [], erasers = [];
    this.scene.traverse((o) => {
      if (o.visible && o.userData.watercolorNoPencil) { o.visible = false; hidden.push(o); }
      if (o.userData.watercolorPencilEraser) erasers.push(o);
    });
    const {scene} = this;
    const override = scene.overrideMaterial, background = scene.background, autoShadow = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(this.clear);
    const alpha = renderer.getClearAlpha();
    scene.overrideMaterial = this.material; scene.background = null; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear();
    renderer.render(scene, this.camera);
    // a picture painted over the scene (PaintedImage) hides the pencil of what it covers, and gets its own outline
    if (erasers.length) {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      for (const o of erasers) { o.visible = true; renderer.render(o, this.camera); o.visible = false; }
      renderer.autoClear = autoClear;
    }
    scene.overrideMaterial = override; scene.background = background; renderer.shadowMap.autoUpdate = autoShadow;
    renderer.setClearColor(this.clear, alpha);
    for (const o of hidden) o.visible = true;
  }
  dispose() { this.target.dispose(); this.material.dispose(); }
}

// The sheet on a table (see WatercolorScene `table`). Table units are reference pixels of the sheet, origin at its centre,
// y up; zoom 1 shows the sheet filling the frame, 0.45 shows it lying on the table with room around it.
const TABLE = {
  zoom: 1, center: [0, 0], jar: null, brush: null, drop: null,
  wood: '#e6cba8', wood2: '#dcbc96', shadow: '#9a92b8', water: '#c4d6dc', handle: '#c0675a', bristle: '#8a6a52',
};
const setTable = (pass, table, {buffer, unit, boil, seed, paperColor}) => {
  const t = {...TABLE, ...table};
  const drop = t.drop && t.drop.fall >= 0 && t.drop.fall < 1 ? t.drop : null;
  pass.enabled = !!table && (t.zoom < 0.9999 || !!drop);
  if (!pass.enabled) return;
  const u = pass.uniforms;
  u.uRes.value.copy(buffer); u.uUnit.value = unit; u.uSheet.value.set(buffer.x / unit, buffer.y / unit);
  u.uZoom.value = t.zoom; u.uCenter.value.set(...t.center); u.uBoil.value = boil; u.uSeed.value = seed;
  u.uPaperColor.value.set(paperColor); u.uTableOn.value = 1;
  u.uWood.value.copy(density(t.wood)); u.uWood2.value.copy(density(t.wood2)); u.uShadowD.value.copy(density(t.shadow));
  u.uWater.value.copy(density(t.water)); u.uHandle.value.copy(density(t.handle)); u.uBristle.value.copy(density(t.bristle));
  if (t.jar) u.uJar.value.set(...t.jar); else u.uJar.value.set(1e5, 1e5, 1);
  if (t.brush) u.uBrush.value.set(...t.brush); else u.uBrush.value.set(1e5, 1e5, 1e5 + 1, 1e5 + 1);
  if (drop) {
    u.uDrop.value.set(...drop.at, drop.fall, drop.size ?? 28);
    u.uDropWater.value = drop.water === false ? 0 : 1;
    u.uDropD.value.copy(density(drop.color || (drop.water === false ? look.pigments.ultramarine : '#b5cad6')));
  } else u.uDrop.value.set(0, 0, -1, 0);
};

const Painter = ({options, frame}) => {
  const live = useRef(null);
  live.current = {options, frame};
  usePostProcessing((composer, {scene, camera}) => {
    // empty paper: white, no pigment (alpha holds 1 - granulation; clearing to alpha 0 would also blacken the colour,
    // because the renderer premultiplies the clear colour)
    composer.passes[0].clearColor = new THREE.Color(1, 1, 1);
    composer.passes[0].clearAlpha = 1;
    const normals = new NormalDepthPass(scene, camera);
    composer.addPass(normals);
    const pass = new ShaderPass(WATERCOLOR_PASS);
    pass.uniforms.tNormal.value = normals.target.texture;
    pass.uniforms.uRes.value = new THREE.Vector2();
    pass.uniforms.uPaperColor.value = new THREE.Color();
    pass.uniforms.uPencilColor.value = new THREE.Vector3();
    pass.uniforms.uMargin.value = new THREE.Vector4();
    pass.uniforms.uLamp.value = new THREE.Vector3();
    pass.uniforms.uWashOut.value = new THREE.Vector3();
    composer.addPass(pass);
    const table = new ShaderPass(TABLE_PASS);
    const tu = table.uniforms;
    tu.uRes.value = new THREE.Vector2(); tu.uCenter.value = new THREE.Vector2(); tu.uSheet.value = new THREE.Vector2();
    tu.uPaperColor.value = new THREE.Color(); tu.uJar.value = new THREE.Vector3(); tu.uBrush.value = new THREE.Vector4();
    tu.uDrop.value = new THREE.Vector4(0, 0, -1, 0);
    for (const k of ['uWood', 'uWood2', 'uShadowD', 'uWater', 'uHandle', 'uBristle', 'uDropD']) tu[k].value = new THREE.Vector3();
    table.enabled = false;
    composer.addPass(table);
    const buffer = new THREE.Vector2();
    return ({gl}) => {
      const {options: o, frame: f} = live.current;
      const u = pass.uniforms;
      gl.getDrawingBufferSize(buffer);
      u.uRes.value.copy(buffer);
      u.uUnit.value = Math.min(buffer.x, buffer.y) / 1080;
      // the boil repeats every boilCycle frames (a loop that ends where it began boils the same drawing at both ends)
      const fb = o.boilCycle ? ((f % o.boilCycle) + o.boilCycle) % o.boilCycle : f;
      const boil = o.boil > 0 ? held(fb, o.boilEvery) / o.boilEvery : 0;
      u.uBoil.value = boil;
      u.uLamp.value.copy(density(o.lamp));
      u.uHalo.value = o.halo; u.uSnow.value = o.snow; u.uSnowTime.value = o.snowTime;
      if (o.washOut) u.uWashOut.value.set(...o.washOut.from, o.washOut.progress); else u.uWashOut.value.set(0, 0, 0);
      setTable(table, o.table, {buffer, unit: u.uUnit.value, boil, seed: o.seed, paperColor: o.paperColor});
      u.uPaperColor.value.set(o.paperColor);
      u.uPencilColor.value.copy(density(o.pencilColor));
      u.uPaper.value = o.paper; u.uEdge.value = o.edgeDarkening; u.uGran.value = o.granulation;
      u.uWobble.value = look.px.wobble * o.wobble; u.uBoilAmt.value = look.px.boil * o.boil;
      u.uBleed.value = o.bleed; u.uMottle.value = o.mottle; u.uPencil.value = o.pencil; u.uSeed.value = o.seed;
      u.uMarginOn.value = o.margin ? (o.marginUnderText ? 2 : 1) : 0;
      if (o.margin) u.uMargin.value.set(...(typeof o.margin === 'number' ? [o.margin, o.margin, o.margin, o.margin] : o.margin));
      if (o.shadows) scene.traverse((m) => { if (m.isMesh) { const s = !m.userData.watercolorNoShadow; m.castShadow = s; m.receiveShadow = s; } });
      if (!o.reserve) {
        // unpainted parts let what is behind show (and cast no shadow until their wash starts)
        scene.traverse((m) => {
          const w = m.isMesh && m.material && m.material.userData.watercolor;
          if (!w) return;
          w.uReserve.value = 0;
          if (w.uReveal.value <= 0) m.castShadow = false;
        });
      }
    };
  });
  return null;
};

// Clean paper over the scene outside the margin (WatercolorScene marginUnderText), drawn before the texts.
const MarginCover = ({margin, seed}) => {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {uRes: {value: new THREE.Vector2()}, uUnit: {value: 1}, uSeed: {value: 0}, uMargin: {value: new THREE.Vector4()}},
    vertexShader: MARGIN_COVER.vertexShader, fragmentShader: MARGIN_COVER.fragmentShader, ...paperBlend, transparent: true,
  }), []);
  useLayoutEffect(() => () => material.dispose(), [material]);
  const u = material.uniforms;
  useFrameSize(u);
  u.uSeed.value = seed;
  u.uMargin.value.set(...(typeof margin === 'number' ? [margin, margin, margin, margin] : margin));
  return fullFrame({renderOrder: 1050, material});
};

// Camera from plain values ({position, target, fov, near, far}), so it can be animated frame by frame.
const CameraRig = ({position = [6, 5, 9], target = [0, 1, 0], fov = 30, near = 0.1, far = 200}) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(...position);
    camera.fov = fov; camera.near = near; camera.far = far;
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  });
  return null;
};

// The sun: a directional light whose Lambert result the paint material reads as "lit" (intensity PI = 1 at N·L = 1).
const Sun = ({direction, target, bounds}) => {
  const light = useRef(null);
  useLayoutEffect(() => {
    const l = light.current;
    const d = new THREE.Vector3(...direction).normalize();
    l.position.set(target[0] + d.x * 25, target[1] + d.y * 25, target[2] + d.z * 25);
    l.target.position.set(...target);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -bounds; c.right = bounds; c.top = bounds; c.bottom = -bounds; c.near = 1; c.far = 60;
    c.updateProjectionMatrix();
  });
  return (
    <directionalLight ref={light} intensity={Math.PI} castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={3} />
  );
};

// A full-frame <ThreeCanvas> whose children come out painted in watercolor on paper.
//   camera       {position, target, fov, near, far}
//   light        direction of the sun (world); shadows: cast shadows on/off; shadowBounds: half-size of the area they cover
//   paperColor, pencilColor          the palette of the sheet (see look)
//   paper, edgeDarkening, granulation, wobble, bleed, boil, mottle   multipliers of the tuned look (0 turns one off)
//   boilEvery    frames each "drawing" of the boil is held (2 = on twos)
//   pencil       opacity of the pencil underdrawing (0 = none)
//   margin       leave paper around the painting: a fraction, or [left, top, right, bottom] (ragged border)
//   marginUnderText  true: the margin cuts the painting but not the PaintedText laid over it (texts on the paper around)
//   seed         another sheet of paper and another hand
//   boilCycle    the boil repeats every N frames (for a loop of 2N frames, N makes the last frame boil like the first)
//   lamp, halo   colour of the lamplight of pieces with `glow` (lit windows) and how much it lightens around them (0..1)
//   snow, snowTime   falling flakes lifted out of the paint (0..1 how many) and the seconds they have been falling
//   washOut      {from: [u, v], progress}: water from a point lifts the whole painting back to white paper (0 -> 1)
//   reserve      true: unpainted pieces stay white paper until their wash arrives (they hide what is behind them);
//                false: they let what is behind show, and their wash is laid over it (no white holes)
//   table        {zoom, center, jar: [x, y, r], brush: [ax, ay, bx, by], drop: {at, fall, size, water, color}, wood,
//                wood2, shadow, water, handle, bristle}: the painting becomes a sheet lying on a painted table. Units are
//                reference pixels of the sheet (origin at its centre, y up); zoom 1 = the sheet fills the frame and the
//                pass is skipped. drop.fall 0 -> 1 is a drop falling onto `at` (gone at 1; water: false for a pigment drop).
export function WatercolorScene({
  width, height, camera = {}, children, light = look.light, shadows = true, shadowBounds = 9, dpr = 1, style,
  paperColor = look.paperColor, pencilColor = look.pencilColor, margin = null, seed = 0, boilCycle = 0,
  lamp = '#f5cf6a', halo = 0, snow = 0, snowTime = 0, washOut = null, table = null, reserve = true, marginUnderText = false,
  ...passOptions
}) {
  const frame = useCurrentFrame();
  const options = {
    ...look.pass, ...passOptions, paperColor, pencilColor, margin, seed, shadows, boilCycle, lamp, halo, snow, snowTime,
    washOut, table, reserve, marginUnderText,
  };
  return (
    <ThreeCanvas width={width} height={height} dpr={dpr} flat shadows={shadows ? 'percentage' : false}
      style={{position: 'absolute', inset: 0, background: paperColor, ...style}} gl={{alpha: false}}>
      <CameraRig {...camera} />
      <Sun direction={light} target={camera.target || [0, 1, 0]} bounds={shadowBounds} />
      {children}
      {margin && marginUnderText ? <MarginCover margin={margin} seed={seed} /> : null}
      <Painter options={options} frame={frame} />
    </ThreeCanvas>
  );
}

export {
  Hill, House, Tree, Figure, Boat, River, SunDisc, hillHeight, Sea, Mountain, Pine, Forest, OliveTree, PalmTree, Lighthouse, Building,
} from './pieces.jsx';
export {LANDSCAPES, Landscape, landscape} from './landscapes.jsx';
export {paintedAspect} from './picture.js';
export {PICTURE, isPictureFile, usePicture} from '../image.js';
