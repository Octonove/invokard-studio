// Pictures of the business — a logo, a product photo — taken from the project's public/ folder and made ready for a
// style: decoded (PNG, JPG, WebP or SVG), their plain background taken out when they have one, cleaned of specks,
// trimmed to what is drawn, and outlined for a die-cut. Shared by the four styles: paper prints them on card
// (paper/cutout.jsx), watercolor paints them (watercolor/picture.js), neon bends them in glass (neon/picture.jsx) and
// clay models them (clay/picture.jsx). The same file always gives the same pixels and the same outline.
//
//   const picture = usePicture('logo.png');      // inside a <ThreeCanvas>; null until it is ready (the frame waits)
//   picture.kind     'cutout'  it came with a transparent background: used as it is
//                    'removed' it had a plain background (white, or any even colour): taken out
//                    'photo'   a scene behind it: it keeps its rectangle (the styles frame it)
//   picture.canvas   the picture, trimmed (with a transparent background unless it is a photo)
//   picture.aspect   width / height;  picture.light   true when what is drawn is too pale to read on white
import {useLayoutEffect, useRef, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {cancelRender, continueRender, delayRender, staticFile} from 'invokard-studio';

// The thresholds, in one place (see references/styles/paper.md, «Pictures»).
export const PICTURE = {
  size: 1024,          // px of the long side a picture is worked at (bitmaps are never enlarged; SVGs are drawn at it)
  transparent: 0.005,  // a picture with at least this share of see-through pixels (alpha < 240) is a cut-out already
  ring: 0.015,         // width of the border ring that tells a plain background, as a share of the short side (≥ 2 px)
  plain: 0.9,          // share of that ring within `tolerance` of its median colour for the background to count as plain
  tolerance: 26,       // RGB distance (0–255) of a ring pixel to that colour
  flood: 44,           // RGB distance up to which the flood from the border takes a pixel as background
  speck: 0.00012,      // drawn islands smaller than this share of the picture are dust (JPEG noise) and are erased…
  markReach: 0.6,      // … unless they lie within this share of a letter's height of it (an accent, a tilde, a dot)
  markShare: 0.05,     // … and are at least this share of its area (JPEG specks beside a letter are smaller)
  outline: 220,        // px of the long side of the grid a die-cut outline is traced on
};

// Whether a value (a prop, a field of a data file) names a picture file, by its extension.
export const isPictureFile = (value) => typeof value === 'string' && /\.(png|jpe?g|webp|svg)\s*$/i.test(value);
// The URL of a file of public/: 'my logo.png', 'products/cake.webp' (a leading ./, / or public/ is forgiven).
export const pictureUrl = (name) => staticFile(String(name).trim().replace(/\\/g, '/').replace(/^(\.?\/)+/, '').replace(/^public\//i, ''));

// ------------------------------------------------------------------ loading

// An image decoded from `url`, ready to draw on a canvas.
export const decode = (url) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(img));
  img.onerror = () => reject(new Error('decode'));
  img.src = url;
});

// The response for a file of public/; a missing file stops with a message that says what to do.
export const fetchPicture = async (name) => {
  let res;
  try { res = await fetch(pictureUrl(name)); } catch (e) { res = null; }
  if (!res || !res.ok) {
    throw new Error(`The picture "${name}" is not in public/. Copy the file into the public folder of the project and write ` +
      'its name exactly as it is there (with its extension; spaces and accents are fine).');
  }
  return res;
};

// The <svg> element of an SVG file's text, sized `size` px on its long side: its width and height are set from the
// viewBox (or the other way). {svg, width, height}.
export const readSvg = (text, name, size = PICTURE.size) => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    throw new Error(`The SVG "${name}" could not be read: open it in a browser to check it, or export it as PNG.`);
  }
  const px = (v) => { const m = /^\s*([\d.]+)\s*(px)?\s*$/.exec(v || ''); return m ? parseFloat(m[1]) : NaN; };
  let w = px(svg.getAttribute('width')), h = px(svg.getAttribute('height'));
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { if (!(w > 0 && h > 0)) { w = vb[2]; h = vb[3]; } }
  else if (w > 0 && h > 0) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  else { w = 1; h = 1; }
  const k = size / Math.max(w, h);
  const width = Math.max(1, Math.round(w * k)), height = Math.max(1, Math.round(h * k));
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  return {svg, width, height};
};

const fetchImage = async (name) => {
  const res = await fetchPicture(name);
  const blob = /\.svg\s*$/i.test(name)
    ? new Blob([new XMLSerializer().serializeToString(readSvg(await res.text(), name).svg)], {type: 'image/svg+xml'})
    : await res.blob();
  const url = URL.createObjectURL(blob);
  try { return await decode(url); } catch (e) {
    throw new Error(`The picture "${name}" could not be read. Save it as PNG, JPG, WebP or SVG.`);
  } finally { URL.revokeObjectURL(url); }
};

// ------------------------------------------------------------------ analysis and background removal

const median = (values) => { const s = Float32Array.from(values).sort(); return s[s.length >> 1]; };
// 'cutout', or 'removed' with the colour of the plain background, or 'photo'
const classify = (data, w, h) => {
  let see = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 240) see++;
  if (see >= PICTURE.transparent * w * h) return {kind: 'cutout', background: null};
  const r = Math.max(2, Math.round(Math.min(w, h) * PICTURE.ring));
  const R = [], G = [], B = [];
  for (let y = 0; y < h; y++) {
    const edgeRow = y < r || y >= h - r;
    for (let x = 0; x < w; x++) {
      if (!edgeRow && x >= r && x < w - r) { x = w - r - 1; continue; }
      const i = (y * w + x) * 4;
      R.push(data[i]); G.push(data[i + 1]); B.push(data[i + 2]);
    }
  }
  const bg = [median(R), median(G), median(B)];
  let near = 0;
  for (let k = 0; k < R.length; k++) if (Math.hypot(R[k] - bg[0], G[k] - bg[1], B[k] - bg[2]) <= PICTURE.tolerance) near++;
  return near >= PICTURE.plain * R.length ? {kind: 'removed', background: bg} : {kind: 'photo', background: null};
};

// Floods the background in from the border, then gives the pixels of the drawing that touch it their share of
// coverage (a mix of the background and the drawing's own colour next to them) and takes the background out of them.
const removeBackground = (image, w, h, bg) => {
  const d = image.data, n = w * h;
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]);
  const back = new Uint8Array(n), stack = new Int32Array(n);
  let top = 0;
  const push = (i) => { if (!back[i] && dist[i] <= PICTURE.flood) { back[i] = 1; stack[top++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (top) {
    const i = stack[--top], x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < n - w) push(i + w);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    if (back[i]) { d[o] = bg[0]; d[o + 1] = bg[1]; d[o + 2] = bg[2]; d[o + 3] = 0; continue; }
    let touches = false, own = dist[i];
    for (let dy = -1; dy <= 1 && !touches; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && back[yy * w + xx]) { touches = true; break; }
    }
    if (!touches) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (!back[j] && dist[j] > own) own = dist[j];
    }
    let a = Math.min(1, dist[i] / Math.max(own, 1));
    if (a < 0.08) a = 0;
    for (let c = 0; c < 3; c++) d[o + c] = a > 0 ? Math.max(0, Math.min(255, Math.round(bg[c] + (d[o + c] - bg[c]) / a))) : bg[c];
    d[o + 3] = Math.round(d[o + 3] * a);
  }
};

// Erases islands of dust and returns the box of what is left (alpha > 0.5), or null when nothing is drawn. Two passes:
// first every island with its box, then the verdict. A small island close to a big one and not much smaller than it
// is a mark of that letter (the accent of an Í, the tilde of an Ñ, the dot of an i) and stays; dust is small and
// alone, or tiny next to a letter (the ringing of a JPEG).
const despeckle = (image, w, h) => {
  const d = image.data, n = w * h, label = new Int32Array(n).fill(-1), stack = new Int32Array(n);
  const solid = (i) => d[i * 4 + 3] > 127;
  const minArea = Math.max(6, Math.round(PICTURE.speck * n));
  const islands = [];
  for (let s = 0; s < n; s++) {
    if (label[s] !== -1 || !solid(s)) continue;
    let top = 0, bx0 = w, by0 = h, bx1 = -1, by1 = -1;
    label[s] = s; stack[top++] = s;
    const members = [];
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0;
      members.push(i);
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
      const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of next) if (j >= 0 && label[j] === -1 && solid(j)) { label[j] = s; stack[top++] = j; }
    }
    islands.push({members, area: members.length, box: [bx0, by0, bx1, by1]});
  }
  // a mark: its centre inside a big island's box grown by markReach of that island's height (half that to the
  // sides), and its area at least markShare of the big island's
  const big = islands.filter((g) => g.area >= minArea);
  const isMark = ({area, box}) => {
    const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    return area >= 6 && big.some((b) => {
      const [bx0, by0, bx1, by1] = b.box, reach = PICTURE.markReach * (by1 - by0 + 1);
      return area >= PICTURE.markShare * b.area && cx >= bx0 - reach / 2 && cx <= bx1 + reach / 2 &&
        cy >= by0 - reach && cy <= by1 + reach;
    });
  };
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const {members, area, box} of islands) {
    if (area < minArea && !isMark({area, box})) {
      // dust: clear it and the soft pixels around it
      for (const i of members) {
        const x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) d[(yy * w + xx) * 4 + 3] = 0;
        }
      }
      continue;
    }
    x0 = Math.min(x0, box[0]); y0 = Math.min(y0, box[1]); x1 = Math.max(x1, box[2]); y1 = Math.max(y1, box[3]);
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
};

const crop = (source, [x0, y0, x1, y1]) => {
  const c = document.createElement('canvas');
  c.width = x1 - x0; c.height = y1 - y0;
  c.getContext('2d').drawImage(source, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
  return c;
};

// How the drawn part reads on white: its mean luminance and the share of it that is darker than mid grey.
const tone = (data) => {
  let sum = 0, weight = 0, dark = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    if (a < 0.5) continue;
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    sum += l * a; weight += a;
    if (l < 0.62) dark += a;
  }
  return weight ? {luminance: sum / weight, dark: dark / weight} : {luminance: 1, dark: 0};
};

const prepare = (img, name) => {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!(iw > 0 && ih > 0)) throw new Error(`The picture "${name}" is empty.`);
  const k = Math.min(1, PICTURE.size / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  const {kind, background} = classify(image.data, w, h);
  let box = [0, 0, w, h];
  if (kind !== 'photo') {
    if (kind === 'removed') removeBackground(image, w, h, background);
    const found = despeckle(image, w, h);
    if (!found) throw new Error(`The picture "${name}" has nothing drawn on it once its background is taken out.`);
    const m = 2;
    box = [Math.max(0, found[0] - m), Math.max(0, found[1] - m), Math.min(w, found[2] + m), Math.min(h, found[3] + m)];
    ctx.putImageData(image, 0, 0);
  }
  const trimmed = box[0] || box[1] || box[2] !== w || box[3] !== h ? crop(canvas, box) : canvas;
  const t = tone(trimmed.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, trimmed.width, trimmed.height).data);
  return {
    name, kind, background, canvas: trimmed, width: trimmed.width, height: trimmed.height, aspect: trimmed.width / trimmed.height,
    luminance: t.luminance, light: kind !== 'photo' && t.dark < 0.08 && t.luminance > 0.7, id: `${name}|${kind}|${trimmed.width}x${trimmed.height}`,
  };
};

const pictures = new Map();
// The picture behind a file of public/, prepared once per render: {promise, value, error}.
export const loadPicture = (name) => {
  const key = String(name).trim();
  if (!pictures.has(key)) {
    const entry = {value: null, error: null};
    entry.promise = fetchImage(key).then((img) => { entry.value = prepare(img, key); return entry.value; })
      .catch((e) => { entry.error = e; throw e; });
    entry.promise.catch(() => {});
    pictures.set(key, entry);
  }
  return pictures.get(key);
};

// The picture behind `name` (a file of public/), or null while it loads: the frame is held (delayRender) until it is
// ready and the canvas is drawn again with it. A missing or unreadable file stops the render with a message that
// says what to do. Use it inside a <ThreeCanvas>; null or '' gives null at once.
export const usePicture = (name) => {
  const {advance} = useThree();
  const key = name ? String(name).trim() : '';
  const entry = key ? loadPicture(key) : null;      // asked for while rendering, so the first frame already waits
  const [ready, setReady] = useState(entry && entry.value ? key : null);
  const pending = useRef(null);
  useLayoutEffect(() => {
    if (!entry || entry.value) return undefined;
    const handle = delayRender(`picture ${key}`);
    pending.current = handle;
    let alive = true;
    entry.promise.then(() => { if (alive) setReady(key); }, (error) => {
      if (!alive) return;
      try { cancelRender(error); } catch (e) { /* the render stops with the message */ }
    });
    return () => { alive = false; if (pending.current === handle) { pending.current = null; continueRender(handle); } };
  }, [key, entry]);
  useLayoutEffect(() => {
    if (ready !== key || pending.current === null) return;
    const handle = pending.current;
    pending.current = null;
    advance(performance.now());
    requestAnimationFrame(() => continueRender(handle));
  }, [ready, key, advance]);
  return entry && entry.value ? entry.value : null;
};

// ------------------------------------------------------------------ distance field and outlines

// Exact Euclidean distance (Felzenszwalb–Huttenlocher) from every cell to the nearest cell where `on` is set.
export const distanceField = (on, w, h) => {
  const INF = 1e20, n = Math.max(w, h);
  const f = new Float64Array(n), dd = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = on[i] ? 0 : INF;
  const pass = (len, get, set) => {
    for (let q = 0; q < len; q++) f[q] = get(q);
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s;
      do { const p = v[k]; s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const p = v[k]; dd[q] = (q - p) * (q - p) + f[p]; }
    for (let q = 0; q < len; q++) set(q, dd[q]);
  };
  for (let x = 0; x < w; x++) pass(h, (y) => g[y * w + x], (y, val) => { g[y * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, (x) => g[y * w + x], (x, val) => { g[y * w + x] = val; });
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(g[i]);
  return out;
};

// Closed loops where `field` crosses 0 (inside > 0), by marching squares; points in cell units, y down.
export const contours = (field, w, h) => {
  const E = w * h * 2, nb = new Int32Array(E * 2).fill(-1), pt = new Float32Array(E * 2);
  const link = (a, b) => { nb[a * 2 + (nb[a * 2] === -1 ? 0 : 1)] = b; nb[b * 2 + (nb[b * 2] === -1 ? 0 : 1)] = a; };
  const at = (x, y) => field[y * w + x];
  const H = (x, y) => (y * w + x) * 2, V = (x, y) => (y * w + x) * 2 + 1;
  const point = (id) => {
    const cell = id >> 1, x = cell % w, y = (cell / w) | 0;
    if (id & 1) { const a = at(x, y), b = at(x, y + 1); pt[id * 2] = x; pt[id * 2 + 1] = y + a / (a - b); }
    else { const a = at(x, y), b = at(x + 1, y); pt[id * 2] = x + a / (a - b); pt[id * 2 + 1] = y; }
  };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const tl = at(x, y) > 0, tr = at(x + 1, y) > 0, br = at(x + 1, y + 1) > 0, bl = at(x, y + 1) > 0;
    const c = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
    if (c === 0 || c === 15) continue;
    const T = H(x, y), B = H(x, y + 1), L = V(x, y), R = V(x + 1, y);
    const centre = (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) > 0;
    const segs = {
      1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[T, R]], 6: [[T, B]], 7: [[L, T]], 8: [[L, T]], 9: [[T, B]], 11: [[T, R]],
      12: [[L, R]], 13: [[B, R]], 14: [[L, B]],
      5: centre ? [[L, T], [B, R]] : [[T, R], [L, B]], 10: centre ? [[T, R], [L, B]] : [[L, T], [B, R]],
    }[c];
    for (const [a, b] of segs) link(a, b);
  }
  const seen = new Uint8Array(E), loops = [];
  for (let s = 0; s < E; s++) {
    if (seen[s] || nb[s * 2] === -1) continue;
    const loop = [];
    let prev = -1, cur = s;
    while (cur !== -1 && !seen[cur]) {
      seen[cur] = 1;
      point(cur);
      loop.push([pt[cur * 2], pt[cur * 2 + 1]]);
      const a = nb[cur * 2], b = nb[cur * 2 + 1];
      const next = a !== prev && !seen[a] ? a : b !== prev && b !== -1 && !seen[b] ? b : -1;
      prev = cur; cur = next;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
};

export const polygonArea = (pts) => {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return s / 2;
};
const insidePolygon = ([x, y], pts) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const hull = (pts) => {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of p.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
};
// Ramer–Douglas–Peucker on a closed loop.
const simplify = (pts, eps) => {
  if (pts.length < 8) return pts;
  const keep = new Uint8Array(pts.length);
  const rdp = (a, b) => {
    const [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay) || 1;
    let far = -1, best = 0;
    for (let i = a + 1; i < b; i++) {
      const dd = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (dd > best) { best = dd; far = i; }
    }
    if (best > eps) { keep[far] = 1; rdp(a, far); rdp(far, b); }
  };
  const mid = pts.length >> 1;
  keep[0] = keep[mid] = 1;
  rdp(0, mid); rdp(mid, pts.length - 1);
  keep[pts.length - 1] = 1;
  return pts.filter((_, i) => keep[i]);
};
const smoothLoop = (pts, passes = 2) => {
  let p = pts;
  for (let k = 0; k < passes; k++) p = p.map((q, i) => {
    const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
    return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
  });
  return p;
};

// The die-cut outline of a picture: its drawn shape grown by `border` (a share of its long side) and closed over gaps
// narrower than `bridge` (same unit), so close letters and the parts of a product make one piece with a smooth cut.
// Parts that are still apart are joined by their hull. Returns {points (picture px, y down), bounds [x0, y0, x1, y1]}.
export const pictureOutline = (picture, {border = 0.045, bridge = 0.05} = {}) => {
  picture.outlines = picture.outlines || new Map();
  const key = `${border}|${bridge}`;
  if (picture.outlines.has(key)) return picture.outlines.get(key);
  const {canvas, width: pw, height: ph} = picture;
  const long = Math.max(pw, ph), s = PICTURE.outline / long;
  const r = border * long * s, R = Math.max(r, bridge * long * s);
  const pad = Math.ceil(R) + 3;
  const gw = Math.ceil(pw * s) + pad * 2, gh = Math.ceil(ph * s) + pad * 2;
  const c = document.createElement('canvas');
  c.width = gw; c.height = gh;
  const ctx = c.getContext('2d', {willReadFrequently: true});
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, pad, pad, pw * s, ph * s);
  const a = ctx.getImageData(0, 0, gw, gh).data;
  const drawn = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) drawn[i] = a[i * 4 + 3] > 90 ? 1 : 0;
  // grow by R, then shrink back by R − r: gaps under 2R close, and the cut runs r outside the drawing
  const d1 = distanceField(drawn, gw, gh), outside = new Uint8Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) outside[i] = d1[i] > R ? 1 : 0;
  const d2 = distanceField(outside, gw, gh), field = new Float32Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) field[i] = d2[i] - (R - r);
  for (let x = 0; x < gw; x++) { field[x] = -1; field[(gh - 1) * gw + x] = -1; }
  for (let y = 0; y < gh; y++) { field[y * gw] = -1; field[y * gw + gw - 1] = -1; }
  const loops = contours(field, gw, gh).map((p) => ({p, area: Math.abs(polygonArea(p))})).sort((x, y) => y.area - x.area);
  if (!loops.length) throw new Error(`The picture "${picture.name}" has no shape to cut out.`);
  const main = loops[0].p;
  const islands = loops.slice(1).filter((l) => !insidePolygon(l.p[0], main));
  let pts = islands.length ? hull([main, ...islands.map((l) => l.p)].flat()) : simplify(smoothLoop(main), 0.35);
  if (islands.length) {                                   // round the hull's corners a little
    const dense = [];
    pts.forEach((q, i) => {
      const b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - q[0], b[1] - q[1]) / 3));
      for (let k = 0; k < n; k++) dense.push([q[0] + ((b[0] - q[0]) * k) / n, q[1] + ((b[1] - q[1]) * k) / n]);
    });
    pts = simplify(smoothLoop(dense, 4), 0.35);
  }
  const points = pts.map(([x, y]) => [(x - pad) / s, (y - pad) / s]);
  const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]);
  const out = {points, bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]};
  picture.outlines.set(key, out);
  return out;
};
