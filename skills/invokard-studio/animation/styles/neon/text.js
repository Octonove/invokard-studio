// Text to neon outlines. Each letter is painted on its own canvas (fill plus a round stroke that fattens it, so thin
// and script faces become one rounded loop instead of two lines too close together), its edge is traced with
// marching squares at the 50 % alpha level, and the loops are evened out and smoothed so the corners have the bend
// radius of real glass. Output is in "cap units": the height of a capital H is 1, the baseline is y = 0, y goes up.
import {continueRender, delayRender} from 'invokard-studio';
import {loadGoogleFont} from 'invokard-studio/google-fonts';

const PX = 240;                                        // font size on the tracing canvas

// ---------------------------------------------------------------- fonts
// The face must be loaded before a letter is painted. If the composition already called loadFont for it, that face is
// used; otherwise it is loaded here through invokard-studio/google-fonts (bundled families never touch the network).
const sheet = (family, weight) =>
  loadGoogleFont(family, 'normal', {weights: [String(weight)], subsets: ['latin', 'latin-ext']}).waitUntilDone();
const fonts = new Map();                               // "family|weight|text" -> {ready, promise}
export const fontState = (family, weight, text = '') => {
  const key = `${family}|${weight}|${text}`;
  let f = fonts.get(key);
  if (!f) {
    f = {ready: false};
    const handle = delayRender(`neon text font ${family} ${weight}`);
    const spec = `${weight} ${PX}px "${family}"`;
    const sample = `H${text}`;
    f.promise = document.fonts.load(spec, sample)
      .then((faces) => (faces.length ? faces : sheet(family, weight).then(() => document.fonts.load(spec, sample))))
      .then((faces) => {
        if (!faces.length) throw new Error(`NeonText: there is no font "${family}" ${weight}`);
        f.ready = true;
        continueRender(handle);
      });
    fonts.set(key, f);
  }
  return f;
};

// ---------------------------------------------------------------- marching squares
// Loops of the iso line alpha = 128 on a padded grid (the border is empty, so every loop closes).
// Each cell edge point is shared by exactly two cells, so loops are linked by walking neighbours.
const EDGES = {                                        // case -> pairs of edges; t top, r right, b bottom, l left
  1: [['l', 'b']], 2: [['b', 'r']], 3: [['l', 'r']], 4: [['t', 'r']], 6: [['t', 'b']], 7: [['t', 'l']],
  8: [['l', 't']], 9: [['t', 'b']], 11: [['t', 'r']], 12: [['l', 'r']], 13: [['r', 'b']], 14: [['l', 'b']],
};
function trace(alpha, W, H) {
  const iso = 128;
  const at = (x, y) => alpha[y * W + x];
  const key = (x, y, e) => (e === 't' ? (y * W + x) * 2 : e === 'b' ? ((y + 1) * W + x) * 2
    : e === 'l' ? (y * W + x) * 2 + 1 : (y * W + x + 1) * 2 + 1);
  const point = new Map();
  const links = new Map();
  const pos = (x, y, e) => {
    const k = key(x, y, e);
    if (!point.has(k)) {
      let ax, ay, bx, by;
      if (e === 't') { ax = x; ay = y; bx = x + 1; by = y; }
      else if (e === 'b') { ax = x; ay = y + 1; bx = x + 1; by = y + 1; }
      else if (e === 'l') { ax = x; ay = y; bx = x; by = y + 1; }
      else { ax = x + 1; ay = y; bx = x + 1; by = y + 1; }
      const va = at(ax, ay), vb = at(bx, by);
      const t = va === vb ? 0.5 : (iso - va) / (vb - va);
      point.set(k, [ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
    return k;
  };
  const link = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b); links.get(b).push(a);
  };
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const c = (at(x, y) > iso ? 8 : 0) | (at(x + 1, y) > iso ? 4 : 0) | (at(x + 1, y + 1) > iso ? 2 : 0) | (at(x, y + 1) > iso ? 1 : 0);
      if (c === 0 || c === 15) continue;
      let pairs = EDGES[c];
      if (c === 5 || c === 10) {                       // saddle: the cell centre decides which corners connect
        const centre = (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4 > iso;
        pairs = (c === 5) === centre ? [['l', 't'], ['b', 'r']] : [['l', 'b'], ['t', 'r']];
      }
      for (const [e1, e2] of pairs) link(pos(x, y, e1), pos(x, y, e2));
    }
  }
  const loops = [];
  const seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let prev = -1, cur = start;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      loop.push(point.get(cur));
      const next = links.get(cur).find((n) => n !== prev && !seen.has(n));
      prev = cur; cur = next;
    }
    if (loop.length > 6) loops.push(loop);
  }
  return loops;
}

// ---------------------------------------------------------------- glyph parts (accents, dots, tildes)
// The 8-connected parts of a mask: {pixels, area, cx, cy, y0, y1}.
export function components(mask, W, H) {
  const label = new Int32Array(W * H).fill(-1);
  const out = [];
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || label[s] >= 0) continue;
    const pixels = [s];
    label[s] = out.length;
    let cx = 0, cy = 0, y0 = H, y1 = 0;
    for (let k = 0; k < pixels.length; k++) {
      const i = pixels[k], x = i % W, y = (i - x) / W;
      cx += x; cy += y; y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * W + nx;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && mask[j] && label[j] < 0) { label[j] = out.length; pixels.push(j); }
      }
    }
    out.push({pixels, area: pixels.length, cx: cx / pixels.length, cy: cy / pixels.length, y0, y1});
  }
  return out;
}
// Euclidean distance from every pixel to the nearest pixel of `pixels` (two raster passes carrying the nearest seed).
function distanceField(pixels, W, H) {
  const sx = new Int32Array(W * H).fill(-1), sy = new Int32Array(W * H);
  for (const i of pixels) { sx[i] = i % W; sy[i] = (i - sx[i]) / W; }
  const take = (i, j, x, y) => {
    if (sx[j] < 0) return;
    const d = (sx[j] - x) ** 2 + (sy[j] - y) ** 2;
    if (sx[i] < 0 || d < (sx[i] - x) ** 2 + (sy[i] - y) ** 2) { sx[i] = sx[j]; sy[i] = sy[j]; }
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x > 0) take(i, i - 1, x, y);
      if (y > 0) { take(i, i - W, x, y); if (x > 0) take(i, i - W - 1, x, y); if (x < W - 1) take(i, i - W + 1, x, y); }
    }
    for (let x = W - 2; x >= 0; x--) take(y * W + x, y * W + x + 1, x, y);
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (x < W - 1) take(i, i + 1, x, y);
      if (y < H - 1) { take(i, i + W, x, y); if (x < W - 1) take(i, i + W + 1, x, y); if (x > 0) take(i, i + W - 1, x, y); }
    }
    for (let x = 1; x < W; x++) take(y * W + x, y * W + x - 1, x, y);
  }
  const d = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = sx[i] < 0 ? 1e6 : Math.hypot(sx[i] - (i % W), sy[i] - Math.floor(i / W));
  return d;
}
// The strokes of a letter whose small parts (accents, dots, the tilde of ñ) would touch the body, or each other, once
// bent in glass. Each part is handled on its own: the body is outlined as usual; an elongated mark (acute, tilde) becomes
// one tube along its centre line, the way a bender makes it (`line(mask)` returns those strokes); a round mark (a dot)
// becomes a small ring. A mark still too close moves away (up or down from the body, sideways from another mark) until
// the tubes keep `clear` pixels between their centre lines. Returns null when the letter has no small parts (the caller
// keeps the plain outline); otherwise [{points, closed, raw}] in canvas pixels, raw loops still to be smoothed.
function separatedOutline(alpha, W, H, grow, clear, line) {
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = alpha[i] > 128 ? 1 : 0;
  const parts = components(mask, W, H).filter((c) => c.area >= 4);
  if (parts.length < 2) return null;
  const big = parts.reduce((a, c) => (c.area > a.area ? c : a));
  // a mark is small, or sits wholly above or below the biggest part (the accent over a thin dotless i)
  parts.forEach((c) => { c.mark = c !== big && (c.area < big.area * 0.3 || c.y1 < big.y0 || c.y0 > big.y1); c.grow = grow; c.dx = 0; c.dy = 0; });
  const marks = parts.filter((c) => c.mark), body = parts.filter((c) => !c.mark);
  if (!marks.length) return null;
  const only = (c) => { const m = new Uint8Array(W * H); for (const i of c.pixels) m[i] = 1; return m; };
  for (const m of marks) {                             // elongated: its skeleton is long for its area
    const skel = only(m);
    thin(skel, W, H);
    m.line = skel.reduce((a, v) => a + v, 0) > 1.2 * Math.sqrt(m.area);
  }
  parts.forEach((c) => { c.field = distanceField(c.pixels, W, H); });
  const gap = (a, b) => { let m = 1e6; for (const i of a.pixels) m = Math.min(m, b.field[i]); return m; };
  const by = body.reduce((s, c) => s + c.cy * c.area, 0) / body.reduce((s, c) => s + c.area, 0);
  for (const m of marks) {
    const d = Math.min(...body.map((b) => gap(m, b)));
    m.grow = m.line ? 0 : Math.max(grow * 0.3, Math.min(grow, d - grow - clear));
    m.dy = Math.max(0, clear + grow + m.grow - d) * Math.sign(m.cy - by || -1);
  }
  for (let a = 0; a < marks.length; a++) for (let b = a + 1; b < marks.length; b++) {
    const A = marks[a], B = marks[b];
    if (Math.abs(A.cy - B.cy) > Math.abs(A.cx - B.cx)) continue;      // stacked marks: the vertical move already parts them
    const push = (clear + A.grow + B.grow - gap(A, B)) / 2;
    if (push > 0) { const s = Math.sign(B.cx - A.cx) || 1; A.dx -= s * push; B.dx += s * push; }
  }
  const out = [];
  const move = (c) => (p) => p.map(([x, y]) => [x + c.dx, y + c.dy]);
  for (const c of parts) {
    if (c.line) {
      for (const s of line(only(c))) out.push({points: move(c)(s.points), closed: s.closed});
      continue;
    }
    const a = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) a[i] = Math.max(0, Math.min(255, 128 + 64 * (c.grow - c.field[i])));
    for (const l of trace(a, W, H)) out.push({points: move(c)(l), closed: true, raw: true});
  }
  return out;
}

// ---------------------------------------------------------------- centre lines (for thin and script faces)
// Zhang-Suen thinning of the glyph mask, then the skeleton is read as a graph: paths run between end points and
// junctions; at each junction the two branches that continue each other best are joined, so a letter becomes a few
// long strokes, the way a glass bender would make it.
export function thin(img, W, H) {
  const del = [];
  for (let changed = true; changed;) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (!img[i]) continue;
          const p = [img[i - W], img[i - W + 1], img[i + 1], img[i + W + 1], img[i + W], img[i + W - 1], img[i - 1], img[i - W - 1]];
          const b = p.reduce((a, v) => a + v, 0);
          if (b < 2 || b > 6) continue;
          let a = 0;
          for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) a++;
          if (a !== 1) continue;
          if (pass === 0 ? (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6]) : (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6])) continue;
          del.push(i);
        }
      }
      for (const i of del) img[i] = 0;
      if (del.length) changed = true;
    }
  }
}
export function skeletonPaths(img, W, H, spur) {
  const nb = (i) => {                                  // 4-neighbours, and diagonals not already bridged by them
    const out = [];
    for (const d of [-W, W, -1, 1]) if (img[i + d]) out.push(i + d);
    for (const [dy, dx] of [[-W, -1], [-W, 1], [W, -1], [W, 1]]) {
      if (img[i + dy + dx] && !img[i + dy] && !img[i + dx]) out.push(i + dy + dx);
    }
    return out;
  };
  const pts = [];
  for (let i = 0; i < W * H; i++) if (img[i]) pts.push(i);
  const deg = new Map(pts.map((i) => [i, nb(i).length]));
  const seen = new Set();
  const edge = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  let paths = [];
  const walk = (from, next) => {
    const path = [from];
    let prev = from, cur = next;
    seen.add(edge(from, next));
    for (;;) {
      path.push(cur);
      if (deg.get(cur) !== 2) break;
      const n = nb(cur).find((q) => q !== prev && !seen.has(edge(cur, q)));
      if (n === undefined) break;
      seen.add(edge(cur, n));
      prev = cur; cur = n;
    }
    return path;
  };
  for (const i of pts) if (deg.get(i) !== 2) for (const n of nb(i)) if (!seen.has(edge(i, n))) paths.push({p: walk(i, n), closed: false});
  for (const i of pts) {                               // rings with no junction (o, 0, the bowl of a script a...)
    const n = nb(i).find((q) => !seen.has(edge(i, q)));
    if (deg.get(i) === 2 && n !== undefined) {
      const p = walk(i, n);
      if (p[p.length - 1] === i) p.pop();
      paths.push({p, closed: true});
    }
  }
  for (const i of pts) if (deg.get(i) === 0) paths.push({p: [i], closed: false});   // a dot thinned to one pixel
  const xy = (i) => [i % W, Math.floor(i / W)];
  const len = (p) => p.reduce((a, q, k) => (k ? a + Math.hypot(...xy(q).map((v, j) => v - xy(p[k - 1])[j])) : 0), 0);
  // drop short spurs that hang off a junction (thinning noise at corners)
  paths = paths.filter((P) => P.closed || !(len(P.p) < spur && (deg.get(P.p[0]) === 1) !== (deg.get(P.p[P.p.length - 1]) === 1)));
  // join through junctions: the pair of branches that leave in the most opposite directions
  const away = (P, atStart) => {
    const p = atStart ? P.p : [...P.p].reverse();
    const a = xy(p[0]), b = xy(p[Math.min(p.length - 1, 6)]);
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1;
    return [d[0] / l, d[1] / l];
  };
  const byNode = new Map();
  paths.forEach((P, k) => {
    if (P.closed) return;
    [[P.p[0], 0], [P.p[P.p.length - 1], 1]].forEach(([node, side]) => {
      if (deg.get(node) > 2) { if (!byNode.has(node)) byNode.set(node, []); byNode.get(node).push({k, side}); }
    });
  });
  const link = new Map();                              // "k:side" -> {k, side}
  for (const list of byNode.values()) {
    const free = list.slice();
    while (free.length >= 2) {
      let best = null;
      for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) {
        if (free[a].k === free[b].k) continue;
        const da = away(paths[free[a].k], free[a].side === 0), db = away(paths[free[b].k], free[b].side === 0);
        const dot = da[0] * db[0] + da[1] * db[1];
        if (!best || dot < best.dot) best = {a, b, dot};
      }
      if (!best || best.dot > -0.2) break;
      const A = free[best.a], B = free[best.b];
      link.set(`${A.k}:${A.side}`, B); link.set(`${B.k}:${B.side}`, A);
      free.splice(best.b, 1); free.splice(best.a, 1);
    }
  }
  const used = new Set();
  const chains = [];
  const follow = (k, enter) => {
    const out = [];
    let closed = false;
    while (k !== undefined && !used.has(k)) {
      used.add(k);
      const p = enter === 0 ? paths[k].p : [...paths[k].p].reverse();
      out.push(...(out.length ? p.slice(1) : p));
      const next = link.get(`${k}:${1 - enter}`);
      if (!next) break;
      if (used.has(next.k)) { closed = true; break; }
      k = next.k; enter = next.side;
    }
    return {p: out, closed};
  };
  paths.forEach((P, k) => { if (P.closed) { used.add(k); chains.push(P); } });
  paths.forEach((P, k) => { if (!used.has(k) && !link.has(`${k}:0`)) chains.push(follow(k, 0)); });
  paths.forEach((P, k) => { if (!used.has(k)) chains.push(follow(k, 0)); });
  return chains.map((c) => ({points: c.p.map(xy), closed: c.closed}));
}

// ---------------------------------------------------------------- smoothing
const perimeter = (loop, closed = true) => {
  let s = 0;
  for (let i = 0; i < loop.length - (closed ? 0 : 1); i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return s;
};
export const resampleLoop = (loop, spacing, closed = true) => {
  if (loop.length < 2) return loop.slice();
  const total = perimeter(loop, closed);
  const n = Math.max(closed ? 8 : 2, Math.round(total / spacing));
  const out = [];
  let i = 0, acc = 0;
  const last = closed ? n : n + 1;
  for (let k = 0; k < last; k++) {
    const target = Math.min(total, (k * total) / n);
    for (;;) {
      const a = loop[i % loop.length], b = loop[(i + 1) % loop.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + len >= target - 1e-9 || i >= loop.length - (closed ? 0 : 2)) {
        const t = len > 0 ? Math.min(1, (target - acc) / len) : 0;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        break;
      }
      acc += len; i++;
    }
  }
  return out;
};
// Taubin smoothing (a shrink step and an inflate step) rounds corners without shrinking the shape. Open paths keep
// their end points.
export const smoothLoop = (loop, passes, closed = true) => {
  let p = loop;
  const n = p.length;
  for (let k = 0; k < passes * 2; k++) {
    const f = k % 2 === 0 ? 0.5 : -0.53;
    p = p.map((q, i) => {
      if (!closed && (i === 0 || i === n - 1)) return q;
      const a = p[(i - 1 + n) % n], b = p[(i + 1) % n];
      return [q[0] + f * ((a[0] + b[0]) / 2 - q[0]), q[1] + f * ((a[1] + b[1]) / 2 - q[1])];
    });
  }
  return p;
};

// ---------------------------------------------------------------- layout
const strokesCache = new Map();
// Letters of `text` as strokes in cap units: {points, closed}. mode 'outline' bends the tube round the letter (fattened
// by `outline`, a fraction of the cap height); 'center' runs one tube along each stroke (script and thin faces);
// 'auto' picks centre lines when the stems are not much wider than the glass (`radius`, cap units).
// bend: the smallest corner radius (cap units). Lines split on "\n"; spaces take room but have no strokes.
export function textStrokes({text, family, weight, letterSpacing = 0.06, lineHeight = 1.5, align = 'center',
  outline = 0.06, bend = 0.08, mode = 'auto', radius = 0.045}) {
  const key = JSON.stringify([text, family, weight, letterSpacing, lineHeight, align, outline, bend, mode, radius]);
  if (strokesCache.has(key)) return strokesCache.get(key);
  const font = `${weight} ${PX}px "${family}"`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  ctx.font = font;
  const cap = ctx.measureText('H').actualBoundingBoxAscent;
  const paint = (ch, grow, fat = true) => {            // the letter's alpha on its own padded canvas (fat: grown by `grow`)
    const m = ctx.measureText(ch);
    const pad = Math.ceil(grow + 6);
    const left = Math.ceil(m.actualBoundingBoxLeft), up = Math.ceil(m.actualBoundingBoxAscent);
    const W = left + Math.ceil(m.actualBoundingBoxRight) + pad * 2, H = up + Math.ceil(m.actualBoundingBoxDescent) + pad * 2;
    canvas.width = W; canvas.height = H;
    ctx.font = font;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
    ctx.lineJoin = 'round'; ctx.lineWidth = grow * 2;
    ctx.fillText(ch, pad + left, pad + up);
    if (grow > 0 && fat) ctx.strokeText(ch, pad + left, pad + up);
    const data = ctx.getImageData(0, 0, W, H).data;
    const alpha = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) alpha[i] = data[i * 4 + 3];
    ctx.font = font;
    return {alpha, W, H, ox: pad + left, oy: pad + up};
  };
  let center = mode === 'center';
  if (mode === 'auto') {                               // stem width of a lower-case l (or I): area / height
    const probe = paint('l', 0);
    let area = 0, rows = 0;
    for (let y = 0; y < probe.H; y++) {
      let r = 0;
      for (let x = 0; x < probe.W; x++) r += probe.alpha[y * probe.W + x] / 255;
      if (r > 0.5) { area += r; rows++; }
    }
    center = area / Math.max(1, rows) / cap < radius * 4;
  }
  const lines = String(text).split('\n');
  const letters = [];
  lines.forEach((line, li) => {
    const chars = [...line];
    const spacing = letterSpacing * cap;
    const lineWidth = ctx.measureText(line).width + spacing * Math.max(0, chars.length - 1);
    const x0 = align === 'left' ? 0 : align === 'right' ? -lineWidth : -lineWidth / 2;
    const baseline = -li * lineHeight * cap;
    let prefix = '';
    let kern = 0, over = null;                         // extra advance so far; the last letter's raised mark {x, y}
    const lineStart = letters.length;
    chars.forEach((ch, ci) => {
      const pen = x0 + ctx.measureText(prefix).width + spacing * ci + kern;
      prefix += ch;
      if (!ch.trim()) { over = null; return; }
      const g = paint(ch, center ? 0 : outline * cap);
      const passes = Math.max(2, Math.round(((bend * cap) / 1.5) ** 2 / 2));
      // one tube along each stroke of a 0/1 mask (thinned in place)
      const centreLines = (img) => {
        thin(img, g.W, g.H);
        const minLen = radius * cap * 3;
        return skeletonPaths(img, g.W, g.H, cap * 0.07).map(({points, closed}) => {
          let p = points;
          if (!closed && perimeter(p, false) < minLen) {      // dots and short marks: a short bar of glass
            const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
            const a = p[0], b = p[p.length - 1];
            let d = [b[0] - a[0], b[1] - a[1]];
            const l = Math.hypot(...d);
            d = l > 0.5 ? [d[0] / l, d[1] / l] : [0.6, -0.8];
            p = [[c[0] - d[0] * minLen / 2, c[1] - d[1] * minLen / 2], [c[0] + d[0] * minLen / 2, c[1] + d[1] * minLen / 2]];
          }
          return {points: smoothLoop(resampleLoop(p, 1.5, closed), Math.round(passes / 2), closed), closed};
        });
      };
      let strokes;
      if (center) {
        const img = new Uint8Array(g.W * g.H);
        for (let i = 0; i < img.length; i++) img[i] = g.alpha[i] > 110 ? 1 : 0;
        strokes = centreLines(img);
      } else {
        const loop = (l) => smoothLoop(resampleLoop(l, 1.5), passes);
        const parted = separatedOutline(paint(ch, outline * cap, false).alpha, g.W, g.H, outline * cap, radius * cap * 3.2,
          centreLines);
        strokes = parted ? parted.map((s) => (s.raw ? {points: loop(s.points), closed: true} : s))
          .filter((s) => !s.closed || perimeter(s.points) > cap * 0.12)
          : trace(g.alpha, g.W, g.H).map(loop).filter((l) => perimeter(l) > cap * 0.12).map((points) => ({points, closed: true}));
      }
      strokes = strokes.map(({points, closed}) => ({closed,
        points: points.map(([x, y]) => [(pen + x - g.ox) / cap, (baseline + (g.oy - y)) / cap])}));
      if (!strokes.length) return;
      // A raised mark of the previous letter (the accent of a script í) must not float over this lower letter: it
      // would read as a new sign (í + , = ;). Push this letter, and the rest of the line, clear of it.
      const box = (s) => s.points.reduce((b, [x, y]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)],
        [Infinity, -Infinity, Infinity, -Infinity]);
      const boxes = strokes.map(box);
      const left = Math.min(...boxes.map((b) => b[0])), top = Math.max(...boxes.map((b) => b[3]));
      if (over && top < over.y && left < over.x + 0.12) {
        const push = (over.x + 0.12 - left) * cap;
        kern += push;
        strokes = strokes.map(({points, closed}) => ({closed, points: points.map(([x, y]) => [x + push / cap, y])}));
        boxes.forEach((b) => { b[0] += push / cap; b[1] += push / cap; });
      }
      // this letter's raised marks: strokes lying wholly above all of its other strokes
      over = null;
      boxes.forEach((b, k) => {
        const rest = boxes.filter((_, j) => j !== k);
        if (rest.length && b[2] > Math.max(...rest.map((r) => r[3])) - 0.02) {
          over = {x: Math.max(over ? over.x : -Infinity, b[1]), y: Math.min(over ? over.y : Infinity, b[2])};
        }
      });
      letters.push({char: ch, line: li, index: letters.length, strokes});
    });
    if (kern && align !== 'left') {                    // re-centre (or re-align right) the widened line
      const shift = (align === 'right' ? kern : kern / 2) / cap;
      for (let k = lineStart; k < letters.length; k++) {
        letters[k].strokes = letters[k].strokes.map(({points, closed}) => ({closed, points: points.map(([x, y]) => [x - shift, y])}));
      }
    }
  });
  const result = {letters, center};
  strokesCache.set(key, result);
  return result;
}
