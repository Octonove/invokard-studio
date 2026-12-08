// A high street in card: a shopfront with a striped awning and a display window, a street lamp, a printed sign, a
// ribbon banner with printed words, and the goods of a shop window (SHOP_ITEMS). Text is printed on the card itself,
// fitted to the space (one line, else two balanced lines, smaller and smaller: it never spills and is never cut), with
// a font of invokard-studio/google-fonts that is loaded before the first frame is drawn.
import React, {useLayoutEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {continueRender, delayRender} from 'invokard-studio';
import {loadGoogleFont} from 'invokard-studio/google-fonts';
import {canvasTexture} from '../shared.js';
import {paperMaterial} from './material.js';
import {stripes} from './textures.js';
import {cachedGeometry, circle, rect, star} from './shapes.js';
import {PaperBox, PaperCard, Wire} from './pieces.jsx';
import {PALETTE} from './palette.js';

const TAU = Math.PI * 2;
const ROOF_4 = () => cachedGeometry('paper:cone4', () => new THREE.ConeGeometry(0.17, 0.12, 4, 1));

// ------------------------------------------------------------------ printed text

// The ink that reads best on `background`: `light` or `dark`, whichever has more contrast (WCAG luminance).
export const contrastInk = (background, light = PALETTE.paper, dark = PALETTE.ink) => {
  const lum = (c) => { const k = new THREE.Color(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; };   // linear rgb
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  return ratio(background, light) >= ratio(background, dark) ? light : dark;
};

// Fits `text` in a width × height box (any unit) at the largest size up to `size`: on one line, or split in the two
// most balanced lines when that prints it at least `prefer` times bigger. A separator word (· | • – —) at the break
// is left out, as a line never starts or ends with one. Below minSize it still shrinks rather than spill (it is never
// cut). measure(line) gives the width, ascent and descent of a line per unit of font size. Lines sit as close as their
// accents and descenders allow, never closer than lineHeight. Returns {lines, size, width, height, baselines (from
// the top)}, or lines [] for empty text.
const SEPARATOR = /^[·|•–—]$/;
export const fitText = (text, {width, height, size, minSize = size * 0.5, maxLines = 2, lineHeight = 1.04, prefer = 1.12, measure}) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean || width <= 0 || height <= 0) return {lines: [], size: 0, width: 0, height: 0, baselines: []};
  const words = clean.split(' ');
  const layout = (lines) => {
    const m = lines.map(measure);
    const baselines = [m[0].ascent];
    for (let i = 1; i < m.length; i++) baselines.push(baselines[i - 1] + Math.max(lineHeight, m[i - 1].descent + m[i].ascent + 0.06));
    const w = Math.max(...m.map((x) => x.width)), h = baselines[baselines.length - 1] + m[m.length - 1].descent;
    return {lines, w, h, baselines, s: Math.min(size, width / w, height / h)};
  };
  let best = layout([clean]);
  if (maxLines >= 2 && words.length > 1) {
    let pair = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i), b = words.slice(i);
      if (a.length > 1 && SEPARATOR.test(a[a.length - 1])) a.pop();
      if (b.length > 1 && SEPARATOR.test(b[0])) b.shift();
      const lines = [a.join(' '), b.join(' ')], w = Math.max(...lines.map((l) => measure(l).width));
      if (!pair || w < pair.w) pair = {w, lines};
    }
    const two = layout(pair.lines);
    if (two.s > best.s * prefer) best = two;
  }
  const s = best.s;   // may be under minSize: a text that does not fit shrinks, it is never cut
  return {lines: best.lines, size: s, width: best.w * s, height: best.h * s, baselines: best.baselines.map((b) => b * s), small: s < minSize};
};

// One load per family and weight (bundled families never touch the network).
const fontLoads = new Map();
const fontLoad = (family, weight) => {
  const key = `${family}|${weight}`;
  if (!fontLoads.has(key)) fontLoads.set(key, loadGoogleFont(family, 'normal', {weights: [String(weight)]}).waitUntilDone());
  return fontLoads.get(key);
};

// true once `font` at `weight` is loaded for `text`. The frame is held (delayRender) until then, and the canvas is
// drawn again with the printed text before the frame is released. Use it inside <PaperScene>.
export const usePrintFont = (font, weight, text) => {
  const {advance} = useThree();
  const spec = `${weight} 40px "${font}"`;
  const key = `${spec}|${text}`;
  const [ready, setReady] = useState(null);
  const pending = useRef(null);
  const loading = fontLoad(font, weight);         // asked for while rendering, so the first frame already waits
  useLayoutEffect(() => {
    const handle = delayRender(`paper print font ${font} ${weight}`);
    pending.current = handle;
    let alive = true;
    loading.then(() => document.fonts.load(spec, text || 'A')).catch(() => {}).then(() => { if (alive) setReady(key); });
    return () => { alive = false; if (pending.current === handle) { pending.current = null; continueRender(handle); } };
  }, [key, loading, spec, text]);
  useLayoutEffect(() => {
    if (ready !== key || pending.current === null) return;
    const handle = pending.current;
    pending.current = null;
    advance(performance.now());
    requestAnimationFrame(() => continueRender(handle));
  }, [ready, key, advance]);
  return ready === key;
};

let measureCtx = null;
const measurer = (font, weight) => {
  measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
  return (line) => {
    measureCtx.font = `${weight} 100px "${font}"`;
    const m = measureCtx.measureText(line);
    return {width: Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100,
      ascent: m.actualBoundingBoxAscent / 100, descent: m.actualBoundingBoxDescent / 100};
  };
};

// A print with words on it, for a card of width × height (world units) made with rect(width, height) — or any outline
// inside that rectangle: the texture maps x ∈ [−width/2, width/2], y ∈ [0, height]. The text is fitted inside the
// rectangle minus `pad` ([x, y]) and centred; `border` draws an inset frame line. Sizes are world units. Returns
// {texture, fit}: fit.size is the font size in world units (multiply by pixels per unit on screen to check it).
export const textPrint = ({text = '', font = 'Fraunces', weight = 800, width = 3, height = 1, color = PALETTE.paper, ink = null,
  border = null, size = height * 0.6, minSize = size * 0.5, maxLines = 2, lineHeight = 1.04, pad = [0.12, 0.1], shift = [0, 0]}) => {
  const [px0, py0] = Array.isArray(pad) ? pad : [pad, pad];
  // the frame line sits in the padding; the words keep clear of its inner line
  const inset = Math.min(px0, py0) * 0.3, lw = Math.max(0.004, Math.min(width, height) * 0.025), clear = border ? inset + lw * 2.5 + 0.01 : 0;
  const px = Math.max(px0, clear), py = Math.max(py0, clear);
  const fit = fitText(text, {width: width - px * 2, height: height - py * 2, size, minSize, maxLines, lineHeight, measure: measurer(font, weight)});
  const inkColor = ink || contrastInk(color);
  const ppu = Math.min(560, 4096 / Math.max(width, height));
  const key = `paper:text:${JSON.stringify([text, font, weight, width, height, color, inkColor, border, size, minSize, maxLines, lineHeight, px, py, shift])}`;
  const texture = canvasTexture(key, Math.ceil(width * ppu), Math.ceil(height * ppu), (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    if (border) {
      const i = inset * ppu, l = Math.max(2, lw * ppu);
      ctx.strokeStyle = border; ctx.lineWidth = l; ctx.strokeRect(i, i, w - i * 2, h - i * 2);
      ctx.lineWidth = l * 0.5; ctx.strokeRect(i + l * 2, i + l * 2, w - (i + l * 2) * 2, h - (i + l * 2) * 2);
    }
    if (!fit.lines.length) return;
    ctx.font = `${weight} ${fit.size * ppu}px "${font}"`;
    ctx.textBaseline = 'alphabetic';
    const top = (h - fit.height * ppu) / 2 - shift[1] * ppu;
    fit.lines.forEach((line, i) => {
      const m = ctx.measureText(line);
      const x = (w - (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) / 2 + m.actualBoundingBoxLeft + shift[0] * ppu;
      const y = top + fit.baselines[i] * ppu;
      ctx.fillStyle = 'rgba(40,25,20,0.22)';                         // the second ink pass, out of register
      ctx.fillText(line, x + 0.012 * ppu, y + 0.01 * ppu);
      ctx.fillStyle = inkColor;
      ctx.fillText(line, x, y);
    });
  });
  texture.offset.set(0.5, 0);
  texture.repeat.set(1 / width, 1 / height);
  if (fit.small) console.warn(`paper text: «${text}» is printed below minSize to fit its card; shorten it`);
  return {texture, fit};
};

// A card with words printed on it (a shop sign, a label, a price tag), origin at the middle of its bottom edge, facing
// +z. Until the font is loaded it is a plain card. size / minSize: the largest and the smallest font size (world
// units); a long text shrinks below minSize rather than spill. The back is plain `color` (or `back`). shift ([x, y],
// world units) moves the words off centre: with `pad` it fits them beside or under something glued on the card.
export const PaperSign = ({text = '', font = 'Fraunces', weight = 800, width = 3, height = 1, color = PALETTE.paper, ink = null, border = null,
  size = null, minSize = null, maxLines = 2, lineHeight = 1.04, pad = [0.12, 0.1], shift = [0, 0], thickness = 0.05, points = null, back = null,
  seed = 1, ...rest}) => {
  const ready = usePrintFont(font, weight, text);
  const s = size ?? height * 0.6;
  const print = ready ? textPrint({text, font, weight, width, height, color, ink, border, size: s, minSize: minSize ?? s * 0.5, maxLines, lineHeight, pad,
    shift}).texture : null;
  return <PaperCard points={points || rect(width, height)} thickness={thickness} color={color} print={print} back={back || color} seed={seed} {...rest} />;
};

// ------------------------------------------------------------------ the ribbon banner

// A ribbon banner with words printed across it and forked tails, hung by its top edge (origin at the middle of the top
// edge, facing +z). It folds like an accordion into its middle: unfurl 0 is a narrow pleated stack, 1 is flat. The text
// is one print across every panel, so it reads whole once the ribbon is open.
export const PaperStandard = ({text = '', font = 'Fraunces', weight = 700, width = 3.6, height = 0.7, color = PALETTE.red, ink = null,
  size = null, minSize = null, maxLines = 2, lineHeight = 1.04, panels = 6, unfurl = 1, tail = null, thickness = 0.02, seed = 1, ...rest}) => {
  const ready = usePrintFont(font, weight, text);
  const n = Math.max(2, panels - (panels % 2)), pw = width / n, notch = tail ?? height * 0.32;
  const s = size ?? height * 0.55;
  const print = ready ? textPrint({text, font, weight, width, height, color, ink, size: s, minSize: minSize ?? s * 0.5, maxLines, lineHeight,
    pad: [notch + 0.1, height * 0.1]}).texture : null;
  const xs = Array.from({length: n + 1}, (_, i) => -width / 2 + i * pw);
  const outline = (i) => {
    const a = xs[i], b = xs[i + 1];
    if (i === 0) return [[a, 0], [b, 0], [b, height], [a, height], [a + notch, height / 2]];
    if (i === n - 1) return [[a, 0], [b, 0], [b - notch, height / 2], [b, height], [a, height]];
    return rect(pw, height, {x: a, centered: false});
  };
  const fold = (1 - Math.min(1, Math.max(0, unfurl))) * (Math.PI / 2) * 0.94;
  // each half hangs from the middle: panel j of a half turns on the edge it shares with panel j − 1, the first one by
  // `fold` and the next ones by ∓2·fold, so the half zig-zags back into a pleated stack
  const half = (dir) => {
    const order = dir > 0 ? Array.from({length: n / 2}, (_, j) => n / 2 + j) : Array.from({length: n / 2}, (_, j) => n / 2 - 1 - j);
    const build = (j) => {
      if (j >= order.length) return null;
      const k = order[j], hinge = dir > 0 ? xs[k] : xs[k + 1];
      const turn = dir * (j === 0 ? fold : 2 * fold * (j % 2 ? -1 : 1));
      return (
        <group key={k} position-x={j === 0 ? 0 : dir * pw} rotation-y={turn}>
          <PaperCard points={outline(k)} thickness={thickness} color={color} print={print} back={color} rough={0.004} seed={seed + k} position-x={-hinge} />
          {build(j + 1)}
        </group>
      );
    };
    return build(0);
  };
  return <group {...rest}><group position-y={-height}>{half(1)}{half(-1)}</group></group>;
};

// ------------------------------------------------------------------ the shopfront

// A shop: a front with a large display window, side walls, a flat roof with a cornice, an interior and a shelf behind
// the glass, and a striped awning over the window (awning 0 folded up flat against the wall … 1 open). Origin at the
// bottom middle of the front face; the body goes back to z = −depth. display: nodes put on the shelf, evenly spaced
// (each one stands on y = 0, facing +z). The band under the window (0 … sill) is left free for a printed plate.
export const SHOPFRONT_SILL = 0.55;
export const PaperShopfront = ({width = 3, height = 2, depth = 1, wall = PALETTE.paper, trim = PALETTE.umbra, awningColors = [PALETTE.red, PALETTE.paper],
  awning = 1, interior = '#5B4636', sill = SHOPFRONT_SILL, display = [], seed = 1, ...rest}) => {
  const t = 0.05, ww = width - 0.6, top = height - 0.42, wh = top - sill;
  const edge = new THREE.Color(wall).multiplyScalar(0.72).getStyle();
  const stripe = stripes({colors: awningColors, count: 2, vertical: true, offset: 3, repeat: [2.4, 1]});
  const aL = 0.62, a = (Math.PI / 2 + 0.36) * Math.min(1, Math.max(0, awning));
  const scallops = 9, sw = (width * 0.96) / scallops, vh = 0.14;
  const valance = [[-width * 0.48, 0], [width * 0.48, 0], ...Array.from({length: scallops * 6 + 1}, (_, i) => {
    const k = Math.floor(i / 6), u = (i % 6) / 6, x = width * 0.48 - (k + u) * sw;
    return [x, -vh + 0.06 - Math.sin(u * Math.PI) * 0.06];
  })];
  const step = Math.min(0.8, ww / Math.max(1, display.length));
  return (
    <group {...rest}>
      <PaperCard points={rect(width, height)} holes={[rect(ww, wh, {y: sill})]} thickness={t} color={wall} edgeColor={edge} uvScale={0.6} seed={seed} />
      {[-1, 1].map((s) => <PaperCard key={s} points={rect(depth, height)} thickness={t} color={wall} edgeColor={edge} seed={seed + 2 + s}
        position={[s * (width / 2 - t / 2), 0, -depth / 2]} rotation-y={Math.PI / 2} />)}
      <PaperBox size={[width + 0.08, 0.08, depth + 0.04]} color={trim} position={[0, height + 0.04, -depth / 2]} />
      <PaperCard points={rect(width + 0.14, 0.16, {y: height - 0.1})} thickness={0.03} color={trim} seed={seed + 5} position-z={0.03} />
      {/* window frame and sill */}
      <PaperCard points={rect(ww + 0.12, 0.07, {y: top})} thickness={0.02} color={trim} seed={seed + 6} position-z={0.04} castShadow={false} />
      {[-1, 1].map((s) => <PaperCard key={'j' + s} points={rect(0.06, wh, {x: s * (ww / 2 + 0.03), y: sill})} thickness={0.02} color={trim} seed={seed + 7 + s}
        position-z={0.04} castShadow={false} />)}
      <PaperBox size={[ww + 0.22, 0.06, 0.18]} color={trim} position={[0, sill - 0.03, 0.05]} />
      {/* inside: back wall, side shade, shelf, the goods */}
      <PaperCard points={rect(width - 0.1, height)} thickness={0.02} color={interior} seed={seed + 9} position-z={-depth * 0.72} castShadow={false} />
      <PaperBox size={[ww, 0.05, 0.42]} color={'#ffffff'} position={[0, sill + 0.03, -0.26]} />
      <PaperCard points={rect(ww, wh * 0.55, {y: sill + 0.05})} thickness={0.01} color={new THREE.Color(interior).multiplyScalar(1.35).getStyle()} seed={seed + 10}
        position-z={-0.46} castShadow={false} />
      {display.map((node, i) => <group key={i} position={[(i - (display.length - 1) / 2) * step, sill + 0.055, -0.24]}>{node}</group>)}
      {/* awning, hinged on the wall above the window, and its scalloped valance */}
      <group position={[0, top + 0.26, 0.05]} rotation-x={a}>
        <PaperCard points={rect(width * 0.96, aL)} thickness={0.025} color={awningColors[0]} print={stripe} seed={seed + 11} />
        <group position-y={aL} rotation-x={-a}>
          <PaperCard points={valance} thickness={0.025} color={awningColors[0]} print={stripe} seed={seed + 12} />
        </group>
      </group>
    </group>
  );
};

// A street lamp: post on a base, a glowing four-pane lantern with a pyramid roof. Origin at the foot.
export const PaperStreetLamp = ({height = 2.2, color = '#38423F', glass = PALETTE.fireLight, glow = 0.55, ...rest}) => (
  <group {...rest}>
    <PaperBox size={[0.2, 0.14, 0.2]} color={color} position-y={0.07} />
    <PaperBox size={[0.07, height - 0.1, 0.07]} color={color} position-y={height / 2} />
    <PaperBox size={[0.22, 0.03, 0.22]} color={color} position-y={height - 0.02} />
    <mesh geometry={cachedGeometry('box|0.16,0.22,0.16', () => new THREE.BoxGeometry(0.16, 0.22, 0.16))}
      material={paperMaterial({color: glass, emissive: glass, glow})} position-y={height + 0.11} />
    {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => <PaperBox key={x + ',' + z} size={[0.025, 0.24, 0.025]} color={color} position={[x * 0.085, height + 0.11, z * 0.085]} />)}
    <mesh geometry={ROOF_4()} material={paperMaterial({color})} position-y={height + 0.28} rotation-y={Math.PI / 4} castShadow />
    <PaperBox size={[0.03, 0.08, 0.03]} color={color} position-y={height + 0.37} />
  </group>
);

// A small paper bird in profile (head toward +x), origin at its feet, the body card facing +z. Its two wings are
// cards hinged along the back: flap is their angle above level (radians; about −0.2 resting, swing it to fly).
export const PaperBird = ({color = PALETTE.sea, wing = PALETTE.paper, beak = PALETTE.ochre, flap = -0.15, seed = 1, ...rest}) => (
  <group {...rest}>
    <C p={ellipse(0.14, 0.075, {y: 0.1, n: 28})} c={color} s={seed} />
    <C p={circle(0.058, {x: 0.12, y: 0.17, n: 20})} c={color} z={0.004} s={seed + 1} />
    <C p={[[-0.1, 0.1], [-0.27, 0.17], [-0.25, 0.08]]} c={color} z={-0.004} s={seed + 2} />
    <C p={[[0.17, 0.185], [0.235, 0.165], [0.17, 0.15]]} c={beak} s={seed + 3} />
    <C p={circle(0.012, {x: 0.135, y: 0.18, n: 10})} c={PALETTE.ink} z={0.014} t={0.004} s={seed + 4} castShadow={false} />
    {[-0.02, 0.02].map((x, i) => <Wire key={i} from={[x, 0, 0]} to={[x, 0.04, 0]} radius={0.004} />)}
    {[1, -1].map((side) => (
      <group key={side} position={[-0.01, 0.15, 0]} rotation-x={side * (Math.PI / 2 - flap)}>
        <C p={[[-0.12, 0], [0.08, 0], [0.03, 0.18], [-0.13, 0.22]]} c={wing} t={0.012} s={seed + (side > 0 ? 5 : 6)} />
      </group>
    ))}
  </group>
);

// ------------------------------------------------------------------ shop window goods
// Each item stands on y = 0, faces +z and is about 0.5 tall and 0.5 wide (scale it with `size`). `color` is its main
// colour (the cake, the vase, the shirt…). To add one: a function ({color, seed}) => cards, in SHOP_ITEMS, or passed
// itself as `kind` by an animation that draws its own (with ShopCard and the outlines below, as the catalogue does).

const C =({p, c, z = 0, t = 0.02, s = 1, ...r}) => <PaperCard points={p} color={c} thickness={t} rough={0.003} seed={s} position-z={z} {...r} />;
const ellipse = (rx, ry, {x = 0, y = 0, n = 32, from = 0, to = TAU} = {}) =>
  Array.from({length: n + (to - from < TAU ? 1 : 0)}, (_, i) => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
const capsule = (w, h, {x = 0, y = 0} = {}) => [...ellipse(w / 2, w / 2, {x, y: y + h - w / 2, n: 12, from: 0, to: Math.PI}), ...ellipse(w / 2, w / 2, {x, y: y + w / 2, n: 12, from: Math.PI, to: TAU})];
const trapezoid = (bottom, top, h, {y = 0} = {}) => [[-bottom / 2, y], [bottom / 2, y], [top / 2, y + h], [-top / 2, y + h]];
const turned = (pts, a, [ox, oy] = [0, 0]) => pts.map(([x, y]) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)]);
export {C as ShopCard, ellipse, capsule, trapezoid, turned};

export const SHOP_ITEMS = {
  bread: ({color = '#D39A55', seed = 1}) => (
    <group>
      {[-0.08, 0.09].map((x, i) => (
        <group key={i}>
          <C p={turned(capsule(0.11, 0.52), i ? -0.2 : 0.18, [x, 0.02])} c={color} s={seed + i} />
          {[0.22, 0.32, 0.42].map((y, k) => <C key={k} p={turned(rect(0.05, 0.016, {y: 0}), 0.6, [x + (i ? -0.2 : 0.18) * -y * 0.9, y])} c={'#F2D9A6'} z={0.02} t={0.006} s={seed + 5 + k} castShadow={false} />)}
        </group>
      ))}
      <C p={trapezoid(0.3, 0.34, 0.26)} c={'#C9A27A'} z={0.06} s={seed + 3} />
      <C p={rect(0.34, 0.035, {y: 0.225})} c={'#B08A63'} z={0.085} t={0.006} s={seed + 4} castShadow={false} />
    </group>
  ),
  loaf: ({color = '#B9773D', seed = 1}) => (
    <group>
      <C p={ellipse(0.27, 0.24, {y: 0, n: 32, from: 0, to: Math.PI})} c={color} s={seed} />
      <C p={ellipse(0.2, 0.16, {y: 0.02, n: 24, from: 0.15, to: Math.PI - 0.15})} c={'#CF9354'} z={0.02} t={0.008} s={seed + 1} castShadow={false} />
      {[0.5, -0.5].map((a, i) => <C key={i} p={turned(rect(0.2, 0.02, {y: -0.01}), a, [0, 0.13])} c={'#F0DDB4'} z={0.03} t={0.006} s={seed + 2 + i} castShadow={false} />)}
      <C p={rect(0.62, 0.03)} c={'#E9D8B8'} z={0.04} t={0.01} s={seed + 4} />
    </group>
  ),
  cake: ({color = '#E7A2AE', seed = 1}) => (
    <group>
      <C p={rect(0.5, 0.025)} c={'#FFFFFF'} s={seed} />
      <C p={rect(0.42, 0.17, {y: 0.025})} c={color} s={seed + 1} />
      <C p={[[-0.21, 0.195], [0.21, 0.195], ...Array.from({length: 13}, (_, i) => [0.21 - i * 0.035, 0.155 - (i % 2 ? 0.035 : 0) - (i % 4 === 1 ? 0.02 : 0)])]}
        c={PALETTE.paper} z={0.02} t={0.008} s={seed + 2} castShadow={false} />
      <C p={rect(0.28, 0.13, {y: 0.195})} c={color} s={seed + 3} z={-0.01} />
      <C p={[[-0.14, 0.325], [0.14, 0.325], ...Array.from({length: 9}, (_, i) => [0.14 - i * 0.035, 0.29 - (i % 2 ? 0.03 : 0)])]} c={PALETTE.paper} z={0.01} t={0.008} s={seed + 4} castShadow={false} />
      <C p={circle(0.045, {y: 0.37})} c={PALETTE.red} z={0.01} s={seed + 5} />
      <C p={turned(rect(0.012, 0.07), -0.4, [0.01, 0.4])} c={PALETTE.leafDeep} z={0.005} t={0.006} s={seed + 6} castShadow={false} />
    </group>
  ),
  croissant: ({color = '#D89A4C', seed = 1}) => (
    <group>
      {[-2, -1, 0, 1, 2].map((k, i) => {
        const a = Math.PI / 2 + k * 0.42, r = 0.2, w = 0.11 - Math.abs(k) * 0.018;
        return <C key={i} p={turned(ellipse(w, w * 0.8, {n: 20}), a, [Math.cos(a) * r, 0.05 + w * 0.8 + Math.sin(a) * r - r * 0.55])}
          c={i % 2 ? '#E8B86A' : color} z={(2 - Math.abs(k)) * 0.012} s={seed + i} />;
      })}
    </group>
  ),
  flowers: ({color = PALETTE.red, seed = 1}) => (
    <group>
      {[[-0.12, 0.42, 0.3], [0.02, 0.5, 0], [0.13, 0.4, -0.3]].map(([x, h, lean], i) => (
        <group key={i}>
          <C p={turned(rect(0.014, h - 0.1, {y: 0.1}), lean * 0.4, [0, 0])} c={PALETTE.leafDeep} z={-0.01} t={0.006} s={seed + i} castShadow={false} />
          <group position={[x, h, 0.01 * i]}>
            <C p={star(0.08, 0.045, {points: 6})} c={[color, PALETTE.ochre, PALETTE.paper][i]} s={seed + 4 + i} />
            <C p={circle(0.025)} c={i === 1 ? color : PALETTE.ochre} z={0.02} t={0.008} s={seed + 8 + i} castShadow={false} />
          </group>
        </group>
      ))}
      <C p={turned(ellipse(0.06, 0.022), 0.6, [0.08, 0.2])} c={PALETTE.leaf} z={0.005} t={0.008} s={seed + 12} castShadow={false} />
      <C p={trapezoid(0.14, 0.2, 0.2)} c={'#7FA7B5'} z={0.03} s={seed + 13} />
      <C p={rect(0.17, 0.03, {y: 0.12})} c={color} z={0.05} t={0.006} s={seed + 14} castShadow={false} />
    </group>
  ),
  pot: ({color = PALETTE.terracotta, seed = 1}) => (
    <group>
      {[-0.9, -0.45, 0, 0.45, 0.9].map((a, i) => (
        <C key={i} p={turned([[0, 0], [0.05, 0.12], [0, 0.3 - Math.abs(a) * 0.08], [-0.05, 0.12]], a * 0.7, [0, 0.2])}
          c={i % 2 ? PALETTE.leafLight : PALETTE.leaf} z={-0.01 + (i % 2) * 0.006} s={seed + i} />
      ))}
      <C p={trapezoid(0.18, 0.24, 0.2)} c={color} z={0.02} s={seed + 6} />
      <C p={rect(0.28, 0.05, {y: 0.18})} c={new THREE.Color(color).multiplyScalar(0.85).getStyle()} z={0.04} s={seed + 7} />
    </group>
  ),
  books: ({color = PALETTE.sea, seed = 1}) => (
    <group>
      {[[0.46, 0.08, color], [0.42, 0.07, PALETTE.ochre], [0.44, 0.09, PALETTE.red]].map(([w, h, c], i, all) => {
        const y = all.slice(0, i).reduce((s, b) => s + b[1], 0), dx = [0, 0.02, -0.015][i];
        return (
          <group key={i}>
            <C p={rect(w, h, {x: dx, y})} c={c} s={seed + i} />
            <C p={rect(0.018, h * 0.7, {x: dx + w / 2 - 0.05, y: y + h * 0.15})} c={PALETTE.paper} z={0.02} t={0.005} s={seed + 4 + i} castShadow={false} />
          </group>
        );
      })}
      <C p={turned(rect(0.1, 0.32), -0.22, [0.1, 0.24])} c={PALETTE.leafDeep} z={-0.03} s={seed + 8} />
      <C p={turned(rect(0.1, 0.3), 0.15, [-0.05, 0.24])} c={color} z={-0.05} s={seed + 9} />
    </group>
  ),
  clothes: ({color = PALETTE.sea, seed = 1}) => {
    const shirt = [[-0.13, 0], [0.13, 0], [0.13, 0.26], [0.22, 0.2], [0.27, 0.27], [0.15, 0.37], [0.05, 0.37], [0, 0.33], [-0.05, 0.37], [-0.15, 0.37], [-0.27, 0.27], [-0.22, 0.2], [-0.13, 0.26]];
    return (
      <group>
        <Wire from={[-0.15, 0.39, 0]} to={[0, 0.47, 0]} radius={0.007} />
        <Wire from={[0.15, 0.39, 0]} to={[0, 0.47, 0]} radius={0.007} />
        <Wire from={[0, 0.47, 0]} to={[0, 0.53, 0]} radius={0.007} />
        <C p={shirt.map(([x, y]) => [x, y + 0.04])} c={color} z={0.01} s={seed} />
        <C p={rect(0.07, 0.07, {x: 0.06, y: 0.24})} c={new THREE.Color(color).multiplyScalar(0.8).getStyle()} z={0.03} t={0.006} s={seed + 1} castShadow={false} />
      </group>
    );
  },
  shoes: ({color = PALETTE.red, seed = 1}) => {
    const shoe = [[-0.22, 0], [0.22, 0], [0.23, 0.05], [0.19, 0.1], [0.06, 0.13], [-0.04, 0.2], [-0.2, 0.21], [-0.23, 0.12]];
    return (
      <group>
        {[[0.05, -0.04], [-0.04, 0.03]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <C p={shoe} c={i ? new THREE.Color(color).multiplyScalar(0.82).getStyle() : color} s={seed + i} />
            <C p={rect(0.47, 0.035, {y: 0})} c={PALETTE.paper} z={0.02} t={0.008} s={seed + 2 + i} castShadow={false} />
            {[-0.06, -0.01, 0.04].map((lx, k) => <C key={k} p={circle(0.011, {x: lx, y: 0.13 - k * 0.012, n: 10})} c={PALETTE.paper} z={0.022} t={0.004} s={seed + 4 + k} castShadow={false} />)}
          </group>
        ))}
      </group>
    );
  },
  glasses: ({color = PALETTE.ink, seed = 1}) => (
    <group>
      <C p={trapezoid(0.32, 0.26, 0.16)} c={PALETTE.paper} s={seed} />
      {[-0.1, 0.1].map((x, i) => (
        <group key={i} position={[x, 0.3, 0.02]}>
          <C p={circle(0.085, {n: 36})} holes={[circle(0.066, {n: 36}).reverse()]} c={color} t={0.02} s={seed + 1 + i} />
          <C p={circle(0.067, {n: 36})} c={'#A9CBD3'} z={-0.008} t={0.004} s={seed + 3 + i} castShadow={false} />
        </group>
      ))}
      <C p={ellipse(0.035, 0.02, {y: 0.3, n: 10, from: 0, to: Math.PI})} c={color} z={0.02} t={0.02} s={seed + 5} />
      {[-1, 1].map((s) => <PaperBox key={s} size={[0.014, 0.014, 0.22]} color={color} position={[s * 0.185, 0.32, -0.09]} />)}
    </group>
  ),
  coffee: ({color = PALETTE.paper, seed = 1}) => (
    <group>
      <C p={[...ellipse(0.19, 0.03, {y: 0.03, n: 20, from: Math.PI, to: TAU})]} c={PALETTE.paper} s={seed} />
      <C p={trapezoid(0.17, 0.22, 0.17, {y: 0.03})} c={color} z={0.01} s={seed + 1} />
      <C p={circle(0.06, {x: 0.12, y: 0.13})} holes={[circle(0.035, {x: 0.12, y: 0.13}).reverse()]} c={color} z={0.005} s={seed + 2} />
      <C p={rect(0.2, 0.035, {y: 0.1})} c={PALETTE.red} z={0.03} t={0.006} s={seed + 3} castShadow={false} />
      {[-0.04, 0.04].map((x, i) => <C key={i} p={Array.from({length: 9}, (_, k) => [x + 0.02 * Math.sin(k * 0.9 + i), 0.24 + k * 0.025]).concat(
        Array.from({length: 9}, (_, k) => [x + 0.012 + 0.02 * Math.sin((8 - k) * 0.9 + i), 0.24 + (8 - k) * 0.025]))} c={'#FFFFFF'} z={0.01} t={0.004} s={seed + 4 + i} castShadow={false} />)}
    </group>
  ),
  wine: ({color = PALETTE.red, seed = 1}) => (
    <group>
      <group position-x={-0.09}>
        <C p={[[-0.06, 0], [0.06, 0], [0.06, 0.28], [0.025, 0.36], [0.025, 0.5], [-0.025, 0.5], [-0.025, 0.36], [-0.06, 0.28]]} c={'#2F4A3A'} s={seed} />
        <C p={rect(0.1, 0.11, {y: 0.08})} c={PALETTE.paper} z={0.02} t={0.006} s={seed + 1} castShadow={false} />
        <C p={rect(0.1, 0.025, {y: 0.13})} c={color} z={0.025} t={0.004} s={seed + 2} castShadow={false} />
        <C p={rect(0.05, 0.05, {y: 0.47})} c={color} z={0.005} t={0.006} s={seed + 3} castShadow={false} />
      </group>
      <group position={[0.11, 0, 0.04]}>
        <C p={rect(0.11, 0.015)} c={'#DCE8EA'} s={seed + 4} />
        <C p={rect(0.014, 0.13)} c={'#DCE8EA'} s={seed + 5} />
        <C p={[...ellipse(0.065, 0.09, {y: 0.21, n: 16, from: Math.PI, to: TAU}), [0.065, 0.27], [-0.065, 0.27]]} c={'#DCE8EA'} s={seed + 6} />
        <C p={ellipse(0.055, 0.07, {y: 0.21, n: 16, from: Math.PI, to: TAU})} c={color} z={0.01} t={0.006} s={seed + 7} castShadow={false} />
      </group>
    </group>
  ),
  gift: ({color = PALETTE.red, seed = 1}) => (
    <group>
      <C p={rect(0.34, 0.25)} c={color} s={seed} />
      <C p={rect(0.38, 0.07, {y: 0.24})} c={new THREE.Color(color).multiplyScalar(0.85).getStyle()} z={0.02} s={seed + 1} />
      <C p={rect(0.06, 0.31)} c={PALETTE.ochre} z={0.035} t={0.006} s={seed + 2} castShadow={false} />
      {[-1, 1].map((s) => <C key={s} p={turned(ellipse(0.075, 0.045, {n: 20}), s * 0.5, [s * 0.065, 0.36])} holes={[turned(ellipse(0.04, 0.018, {n: 16}), s * 0.5, [s * 0.065, 0.36]).reverse()]}
        c={PALETTE.ochre} z={0.03} s={seed + 3 + (s > 0)} />)}
      <C p={circle(0.03, {y: 0.33, n: 14})} c={PALETTE.ochre} z={0.045} s={seed + 6} />
    </group>
  ),
};

// One shop window item by name (a key of SHOP_ITEMS) or by its own function. size scales it (1 ≈ 0.5 units tall).
export const PaperShopItem = ({kind = 'gift', size = 1, color, seed = 1, ...rest}) => {
  const make = typeof kind === 'function' ? kind : SHOP_ITEMS[kind] || SHOP_ITEMS.gift;
  return <group scale={size} {...rest}>{make({...(color ? {color} : {}), seed})}</group>;
};
