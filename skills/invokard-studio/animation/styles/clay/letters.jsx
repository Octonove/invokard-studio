// Letters of plasticine: any text in a bundled font, each glyph cut out of clay with soft round edges and the clay
// relief. The glyph is drawn with the real font, traced (marching squares) and extruded, so every character the font
// has works: accents, ñ, ü, ¡ ¿, digits, · : , … The separate bits of a glyph (an accent, the dots of ü, the tilde
// of ñ, the dot of i) are pieces of their own: they drop onto the letter after it lands.
import React, {useEffect, useMemo, useState} from 'react';
import {continueRender, delayRender, useCurrentFrame} from 'invokard-studio';
import {useThree} from '@react-three/fiber';
import {loadGoogleFont} from 'invokard-studio/google-fonts';
import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {noise3, seeded} from '../shared.js';
import {clayMaterial, look} from './material.js';
import {ClayBlob} from './pieces.jsx';
import {dropIn, easeOut, held} from './motion.js';
import {shapes} from './shapes.js';

const PX = 200;                                       // font size of the tracing canvas, in pixels

// ------------------------------------------------------------------ fonts

const fonts = new Map();                              // "weight family" -> {ready, promise}
const fontFor = (family, weight) => {
  const key = `${weight} ${family}`;
  if (!fonts.has(key)) {
    const entry = {ready: false};
    entry.promise = loadGoogleFont(family, 'normal', {weights: [String(weight)]}).waitUntilDone()
      .then(() => document.fonts.load(`${weight} ${PX}px "${family}"`, 'HÁÑÜáñü¡¿'))
      .then(() => { entry.ready = true; });
    fonts.set(key, entry);
  }
  return fonts.get(key);
};

// Waits for the font: renders nothing until it is loaded, and holds the frame meanwhile. The scene is drawn once per
// frame, so when the letters arrive it is drawn again before the frame is let go.
const useFont = (family, weight) => {
  const entry = fontFor(family, weight);
  const advance = useThree((state) => state.advance);
  const [ready, setReady] = useState(entry.ready);
  const [handle] = useState(() => (entry.ready ? null : delayRender(`clay letters: ${weight} ${family}`)));
  useEffect(() => { if (!ready) entry.promise.then(() => setReady(true)); }, [ready, entry]);
  useEffect(() => { if (ready && handle !== null) { advance(performance.now()); continueRender(handle); } }, [ready, handle, advance]);
  return ready;
};

let measureCtx = null;
const context = (family, weight) => {
  measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${PX}px "${family}"`;
  return measureCtx;
};
const capOf = (ctx) => ctx.measureText('H').actualBoundingBoxAscent || PX * 0.7;

// Width of a line of text in cap heights (kerning included).
export const measureClayText = (text, {font = 'Poppins', weight = 800} = {}) => {
  const ctx = context(font, weight);
  return ctx.measureText(text).width / capOf(ctx);
};

// ------------------------------------------------------------------ tracing

// Marching squares on the alpha of a canvas: closed loops of [x, y] in pixels.
function traceLoops(alpha, w, h) {
  const inside = (x, y) => alpha[(y * w + x) * 4 + 3];
  const T = 127.5;
  const point = new Map();                            // edge id -> [x, y]
  const links = new Map();                            // edge id -> [edge id, edge id]
  const edge = (x, y, vertical) => {
    const id = (y * w + x) * 2 + (vertical ? 1 : 0);
    if (!point.has(id)) {
      const a = inside(x, y), b = vertical ? inside(x, y + 1) : inside(x + 1, y);
      const t = (T - a) / (b - a);
      point.set(id, vertical ? [x + 0.5, y + 0.5 + t] : [x + 0.5 + t, y + 0.5]);
    }
    return id;
  };
  const link = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const tl = inside(x, y) > T, tr = inside(x + 1, y) > T, br = inside(x + 1, y + 1) > T, bl = inside(x, y + 1) > T;
      const c = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const top = () => edge(x, y, false), bottom = () => edge(x, y + 1, false);
      const left = () => edge(x, y, true), right = () => edge(x + 1, y, true);
      switch (c) {
        case 1: case 14: link(left(), bottom()); break;
        case 2: case 13: link(bottom(), right()); break;
        case 3: case 12: link(left(), right()); break;
        case 4: case 11: link(top(), right()); break;
        case 6: case 9: link(top(), bottom()); break;
        case 7: case 8: link(left(), top()); break;
        case 5: case 10: {                            // saddle: decide by the centre
          const centre = (inside(x, y) + inside(x + 1, y) + inside(x + 1, y + 1) + inside(x, y + 1)) / 4 > T;
          if ((c === 5) === centre) { link(left(), top()); link(bottom(), right()); }
          else { link(left(), bottom()); link(top(), right()); }
          break;
        }
        default: break;
      }
    }
  }
  const loops = [], seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let prev = -1, cur = start;
    while (!seen.has(cur)) {
      seen.add(cur);
      loop.push(point.get(cur));
      const next = links.get(cur).find((n) => n !== prev && !seen.has(n));
      if (next === undefined) break;
      prev = cur; cur = next;
    }
    if (loop.length > 4) loops.push(loop);
  }
  return loops;
}

// Fewer points, same outline (Ramer-Douglas-Peucker on a closed loop).
function simplify(loop, eps) {
  const rdp = (pts) => {
    if (pts.length < 3) return pts;
    const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
    const len = Math.hypot(bx - ax, by - ay) || 1e-9;
    let best = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > best) { best = d; at = i; }
    }
    return best > eps ? [...rdp(pts.slice(0, at + 1)).slice(0, -1), ...rdp(pts.slice(at))] : [pts[0], pts[pts.length - 1]];
  };
  const half = loop.length >> 1;
  return [...rdp(loop.slice(0, half + 1)).slice(0, -1), ...rdp([...loop.slice(half), loop[0]]).slice(0, -1)];
}

const area = (loop) => {
  let a = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) a += (loop[j][0] - loop[i][0]) * (loop[j][1] + loop[i][1]);
  return a / 2;
};
const contains = (loop, [x, y]) => {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i], [xj, yj] = loop[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// One character traced: its advance and its pieces, each a list of loops (outer first, then holes) in cap heights,
// baseline at y = 0. Pieces are sorted by size: the first is the letter, the rest are the bits that drop on it.
const glyphs = new Map();
function traceGlyph(ch, family, weight) {
  const key = `${weight} ${family} ${ch}`;
  if (glyphs.has(key)) return glyphs.get(key);
  const ctx = context(family, weight);
  const cap = capOf(ctx);
  const m = ctx.measureText(ch);
  const pad = 6;
  const left = Math.ceil(m.actualBoundingBoxLeft), right = Math.ceil(m.actualBoundingBoxRight);
  const up = Math.ceil(m.actualBoundingBoxAscent), down = Math.ceil(m.actualBoundingBoxDescent);
  const w = left + right + pad * 2, h = up + down + pad * 2;
  const pieces = [];
  if (/\S/.test(ch) && w > pad * 2 && h > pad * 2) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    g.font = ctx.font;
    g.fillStyle = '#000';
    g.fillText(ch, pad + left, pad + up);
    const loops = traceLoops(g.getImageData(0, 0, w, h).data, w, h)
      .map((l) => simplify(l, 0.45))
      .filter((l) => l.length > 2 && Math.abs(area(l)) > 4)
      .map((l) => l.map(([x, y]) => [(x - pad - left) / cap, (pad + up - y) / cap]));
    const depth = loops.map((l) => loops.filter((o) => o !== l && contains(o, l[0])).length);
    loops.forEach((outer, i) => {
      if (depth[i] % 2) return;
      const holes = loops.filter((l, j) => depth[j] === depth[i] + 1 && contains(outer, l[0]));
      pieces.push({loops: [outer, ...holes], size: Math.abs(area(outer))});
    });
    pieces.sort((a, b) => b.size - a.size);
  }
  const glyph = {advance: m.width / cap, pieces};
  glyphs.set(key, glyph);
  return glyph;
}

// A piece extruded at world size: front face toward +z, centred in depth, soft bevelled edges, a few lumps.
// Origin at the bottom centre of the piece (squash pivots there).
const pieceGeometries = new Map();
function pieceGeometry(key, loops, size, seed) {
  const id = `${key} ${size.toFixed(4)}`;
  if (pieceGeometries.has(id)) return pieceGeometries.get(id);
  const toPath = (loop, P) => new P(loop.map(([x, y]) => new THREE.Vector2(x * size, y * size)));
  const shape = toPath(loops[0], THREE.Shape);
  shape.holes = loops.slice(1).map((l) => toPath(l, THREE.Path));
  const depth = 0.12 * size, bevel = 0.08 * size;
  let g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.05 * size,
    bevelSegments: 4, curveSegments: 1});
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5 * size);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2, by = bb.min.y;
  const P = g.attributes.position.array;
  const k = 0.012 * size, f = 2.2 / size;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    P[i] = x - cx + k * noise3(x * f, y * f, z * f, seed * 13 + 1);
    P[i + 1] = y - by + k * noise3(x * f, y * f, z * f, seed * 13 + 2);
    P[i + 2] = z - depth / 2 + k * noise3(x * f, y * f, z * f, seed * 13 + 3);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const out = {geometry: g, at: [cx, by]};
  pieceGeometries.set(id, out);
  return out;
}

// ------------------------------------------------------------------ layout

const DESCENT = 0.3;                                  // the clay strip under a line: as tall as a descender (cap heights)
const LINE = 1.55;                                    // from one baseline to the next (cap heights)
const BLOCK = [DESCENT + 1.3, DESCENT + LINE + 1.3];  // height of a block of one and two lines, accents included

// Lays text out in one line or two (split at a space), at the largest cap height that fits `width` (world units),
// stays under `size` and keeps the whole block under `height` (strip and accents included). Two lines only when they
// make the letters clearly bigger, or when one line would be smaller than `minSize`. Returns {size, lines: [{text, width}]}.
export function layoutClayText(text, {font = 'Poppins', weight = 800, width = 6, size = 0.5, height = Infinity, minSize = 0,
  maxLines = 2} = {}) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const pad = 0.12;                                   // the bevel grows each glyph a little
  const wOf = (t) => measureClayText(t, {font, weight}) + pad;
  const one = {size: Math.min(size, width / wOf(clean), height / BLOCK[0]), lines: [clean]};
  let best = one;
  if (maxLines > 1) {
    clean.split('').forEach((c, i) => {
      if (c !== ' ') return;
      const a = clean.slice(0, i), b = clean.slice(i + 1);
      const s = Math.min(size, width / Math.max(wOf(a), wOf(b)), height / BLOCK[1]);
      if ((s > one.size * 1.2 || one.size < minSize) && s > best.size) best = {size: s, lines: [a, b]};
    });
  }
  return {size: best.size, lines: best.lines.map((t) => ({text: t, width: wOf(t) * best.size}))};
}

// ------------------------------------------------------------------ the letters

const jitter = (n, k) => {
  const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

// Text in letters of plasticine standing on the table (y = 0), facing +z, centred on x = 0.
// text, font (a bundled family), weight. Fitting: width and height (world units) of the space it may fill and size
// (largest cap height): one line, or two when that makes the letters clearly bigger or one line would fall under
// minSize; it shrinks to fit and never overflows. The line on top stands
// behind the other, on a taller block.
// strip: colour of the clay strip each line stands on (it hides the descenders' feet; false = none).
// Motion: from `start` (frames) the strips roll out, then the letters drop in one by one every `every` frames; the
// accents and dots drop `bits` frames after their letter. Clay motion on twos (`step`). Without start: all in place.
// boil: the animator's touch between photographs (0 = none).
export function ClayLetters({text, font = 'Poppins', weight = 800, width = 6, size = 0.5, height = Infinity, minSize = 0, maxLines = 2, color = look.palette.red,
  strip = look.palette.cream, start, every = 4, bits = 5, step = look.step, boil = 1, seed = 0, frame, ...props}) {
  const ready = useFont(font, weight);
  const current = useCurrentFrame();
  const f = held(frame ?? current, step);
  const layout = useMemo(() => (ready ? layoutClayText(text, {font, weight, width, size, height, minSize, maxLines}) : null),
    [ready, text, font, weight, width, size, height, minSize, maxLines]);
  const material = useMemo(() => clayMaterial({color, seed, dents: 0.25, gloss: 0.08, pits: 0.35, marks: 0.6}), [color, seed]);
  const stripMaterial = useMemo(() => (strip ? clayMaterial({color: strip, seed: seed + 1, markScale: 1.5}) : null), [strip, seed]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => stripMaterial && stripMaterial.dispose(), [stripMaterial]);
  const built = useMemo(() => {
    if (!layout) return null;
    const s = layout.size, n = layout.lines.length;
    const base = strip ? DESCENT * s : 0;
    let count = 0;
    return layout.lines.map((line, li) => {
      const fromTop = n - 1 - li;                     // 0 for the front (lowest) line
      const y = base + fromTop * LINE * s;
      const z = -fromTop * 0.55 * s;
      const ctx = context(font, weight);
      const cap = capOf(ctx);
      const x0 = -line.width / 2 + 0.06 * s;
      const glyphsOfLine = [];
      [...line.text].forEach((ch, ci) => {
        const g = traceGlyph(ch, font, weight);
        if (!g.pieces.length) return;
        const x = x0 + ctx.measureText(line.text.slice(0, ci)).width / cap * s;
        const order = count++;
        glyphsOfLine.push(g.pieces.map((p, pi) => {
          const geo = pieceGeometry(`${weight} ${font} ${ch} ${pi}`, p.loops, s, seed + order * 7 + pi);
          return {geo, x: x + geo.at[0], y: y + geo.at[1], order, bit: pi > 0, seed: order * 7 + pi};
        }));
      });
      return {y, z, width: line.width + 0.3 * s, glyphs: glyphsOfLine.flat()};
    });
  }, [layout, font, weight, strip, seed]);
  if (!built) return null;
  const s = layout.size;
  const key = Math.floor((frame ?? current) / Math.max(1, step));
  const animate = start !== undefined;
  const stripShape = (len, h) => shapes.box({size: [len, h, 0.5 * s], round: 0.3, lump: 0.02, seed: seed + 5});
  return (
    <group {...props}>
      {built.map((line, li) => {
        const roll = animate ? easeOut(Math.max(0, Math.min(1, (f - start - li * 3) / 8))) : 1;
        return (
          <group key={li}>
            {strip && roll > 0.001 && (
              <group position={[0, 0, line.z - 0.2 * s]} scale={[roll, 1, 1]}>
                <ClayBlob shape={stripShape(line.width, line.y)} material={stripMaterial} detail={20} seed={seed + li} frame={frame} />
              </group>
            )}
            {line.glyphs.map((p) => {
              const land = (animate ? start + 10 : 0) + p.order * every + (p.bit ? bits : 0);
              if (animate && f < land - (p.bit ? 5 : 6)) return null;
              const drop = animate ? dropIn(f, {start: land - (p.bit ? 5 : 6), frames: p.bit ? 5 : 6, height: (p.bit ? 1.1 : 2) * s,
                amount: p.bit ? 0.3 : 0.22, settle: 10}) : {lift: 0, squash: [1, 1, 1]};
              const falling = drop.lift / ((p.bit ? 1.1 : 2) * s);
              const b = boil * 0.008;
              const rnd = seeded(`clay-letter:${seed}:${p.seed}:${key}`);
              return (
                <group key={p.seed} position={[p.x + (rnd() - 0.5) * b * s, p.y + drop.lift, line.z]}
                  rotation={[0, (rnd() - 0.5) * b * 4, jitter(p.seed, 3) * 0.5 * falling + (rnd() - 0.5) * b * 2]} scale={drop.squash}>
                  <mesh geometry={p.geo.geometry} material={material} castShadow receiveShadow />
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}
