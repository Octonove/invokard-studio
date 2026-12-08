// A picture of the business (loaded and cleaned by ../image.js) made ready to be painted: fitted to its place,
// simplified into washes when it is a product (an edge-preserving filter flattens texture into patches of colour, as a
// painter lays them), laid over white (white is no pigment) and given a reserve: the paper kept round it, stored as a
// ramp the shader cuts with a ragged edge. Canvas work, done once per picture, size and options.
import {distanceField} from '../image.js';

// The aspect a picture is painted with: its own, or for a photo with a scene (painted as a vignette) cropped round its
// centre to between 3:4 and 7:5.
export const paintedAspect = (picture) =>
  (picture.kind === 'photo' ? Math.min(1.4, Math.max(0.75, picture.aspect)) : picture.aspect);

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// Summed-area tables of the first n of: coverage a, a·r, a·g, a·b, a·L, a·L² (sums weighted by what is drawn, so the
// transparent background never leaks into the colours), and the sum of table k over the box [x0, x1) × [y0, y1).
const tables = (d, w, h, n) => {
  const W = w + 1, t = Array.from({length: n}, () => new Float64Array(W * (h + 1))), row = new Float64Array(6);
  for (let y = 0; y < h; y++) {
    row.fill(0);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, a = d[o + 3] / 255, L = lum(d[o], d[o + 1], d[o + 2]);
      row[0] += a; row[1] += a * d[o]; row[2] += a * d[o + 1]; row[3] += a * d[o + 2]; row[4] += a * L; row[5] += a * L * L;
      const i = (y + 1) * W + x + 1;
      for (let k = 0; k < n; k++) t[k][i] = t[k][i - W] + row[k];
    }
  }
  return (k, x0, y0, x1, y1) => t[k][y1 * W + x1] - t[k][y0 * W + x1] - t[k][y1 * W + x0] + t[k][y0 * W + x0];
};

// Kuwahara filter: each pixel takes the mean colour of the least varied of the four squares (r + 1 a side) it is a
// corner of — flat patches with crisp borders between them, as a painter lays them.
const kuwahara = (d, w, h, r) => {
  const sum = tables(d, w, h, 6), out = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (d[o + 3] === 0) continue;
    let best = Infinity;
    for (let q = 0; q < 4; q++) {
      const x0 = Math.max(0, q & 1 ? x : x - r), x1 = Math.min(w, (q & 1 ? x + r : x) + 1);
      const y0 = Math.max(0, q & 2 ? y : y - r), y1 = Math.min(h, (q & 2 ? y + r : y) + 1);
      const n = sum(0, x0, y0, x1, y1);
      if (n < 0.5) continue;
      const m = sum(4, x0, y0, x1, y1) / n, v = sum(5, x0, y0, x1, y1) / n - m * m;
      if (v < best) {
        best = v;
        out[o] = sum(1, x0, y0, x1, y1) / n; out[o + 1] = sum(2, x0, y0, x1, y1) / n; out[o + 2] = sum(3, x0, y0, x1, y1) / n;
      }
    }
  }
  d.set(out);
};

// A box blur of the colours (2r + 1 a side): it rounds off the corners the square windows leave.
const soften = (d, w, h, r) => {
  const sum = tables(d, w, h, 4), out = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (d[o + 3] === 0) continue;
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const n = sum(0, x0, y0, x1, y1);
    if (n < 0.5) continue;
    out[o] = sum(1, x0, y0, x1, y1) / n; out[o + 1] = sum(2, x0, y0, x1, y1) / n; out[o + 2] = sum(3, x0, y0, x1, y1) / n;
  }
  d.set(out);
};

const cache = new Map();
// {color, mask, width, height, reach}: two opaque canvases of the picture's rect (rw × rh px of the frame) with `pad` px
// of room round it, at `texel` texels per px (at most 1400 texels a side). color: the picture laid over white,
// simplified when simplify > 0 (0..1: from untouched to soft patches of about 6 px). mask: red = how much of each texel
// the picture covers; green = 1 on the picture, falling to 0 at `reach` px from it (2 × halo + 8: the shader reads the
// distance to the picture from it); blue = how deep inside the picture, 0 at its edge to 1 from 10 px in (where the
// pigment pools). Both opaque: a transparent texel would lose its colour and darken the filtered edges.
export const paintable = (picture, {rw, rh, pad = 0, texel = 1, simplify = 0, halo = 0}) => {
  const k = Math.min(texel, 1400 / Math.max(rw + pad * 2, rh + pad * 2));
  const key = `${picture.id}|${rw.toFixed(1)}|${rh.toFixed(1)}|${pad}|${k.toFixed(3)}|${simplify}|${halo}`;
  if (cache.has(key)) return cache.get(key);
  const W = Math.max(2, Math.round((rw + pad * 2) * k)), H = Math.max(2, Math.round((rh + pad * 2) * k));
  // a photo is cropped to its painted aspect round its centre; a cutout is drawn whole
  const aspect = paintedAspect(picture);
  const [sw, sh] = picture.aspect > aspect ? [picture.height * aspect, picture.height] : [picture.width, picture.width / aspect];
  const color = document.createElement('canvas');
  color.width = W; color.height = H;
  const ctx = color.getContext('2d', {willReadFrequently: true});
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture.canvas, (picture.width - sw) / 2, (picture.height - sh) / 2, sw, sh, pad * k, pad * k, rw * k, rh * k);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  if (simplify > 0) {
    const r = Math.max(1, Math.round((1 + 5 * simplify) * k));
    kuwahara(d, W, H, r);
    kuwahara(d, W, H, Math.max(1, Math.round(r / 2)));
    soften(d, W, H, Math.max(1, Math.round(r / 3)));
  }
  const on = new Uint8Array(W * H), off = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { on[i] = d[i * 4 + 3] > 90 ? 1 : 0; off[i] = 1 - on[i]; }
  const reach = halo * 2 + 8, dist = distanceField(on, W, H), depth = distanceField(off, W, H);
  const mask = document.createElement('canvas');
  mask.width = W; mask.height = H;
  const mctx = mask.getContext('2d');
  const mimg = mctx.createImageData(W, H), md = mimg.data;
  for (let i = 0; i < W * H; i++) {
    const o = i * 4, a = d[o + 3] / 255;
    md[o] = d[o + 3];
    md[o + 1] = Math.round(255 * Math.max(a, Math.min(1, Math.max(0, 1 - dist[i] / (reach * k)))));
    md[o + 2] = Math.round(255 * Math.min(1, depth[i] / (10 * k)));
    md[o + 3] = 255;
    for (let c = 0; c < 3; c++) d[o + c] = Math.round(d[o + c] * a + 255 * (1 - a));
    d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  mctx.putImageData(mimg, 0, 0);
  const out = {color, mask, width: W, height: H, reach};
  cache.set(key, out);
  return out;
};
