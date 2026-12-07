// Printed inks for the paper style. Every print is a canvas texture painted once and cached (canvasTexture from
// shared.js), with the fill ink a few pixels out of register against the outline ink, the way a cheap two-pass print
// comes out. The paper grain is not painted here: the material adds it in the shader (material.js), so every print
// and every plain card get the same grain at the same scale.
import {canvasTexture, seeded} from '../shared.js';

const key = (name, o) => `paper:${name}:${JSON.stringify(o)}`;
const TAU = Math.PI * 2;

// Uneven ink: a few soft blotches of lighter and darker ink over a whole print.
const inkUnevenness = (ctx, w, h, r, n = 40, a = 0.05) => {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, R = (0.05 + r() * 0.18) * Math.max(w, h);
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    const c = r() < 0.5 ? '255,250,240' : '60,40,30';
    g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
};

// The grain tile the material samples (tileable, grey 128 = no change): speckle plus fine fibres, drawn with
// wrap-around so the tile repeats without a seam. Data, not colour.
export const grainTile = () => canvasTexture('paper:grain', 512, 512, (ctx, w, h) => {
  const r = seeded('paper-grain');
  ctx.fillStyle = 'rgb(128,128,128)'; ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() + r() - 1) * 34; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  const fibre = (x, y, len, a, bend, col, lw) => {
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x + ox, y + oy);
      ctx.quadraticCurveTo(x + ox + Math.cos(a + bend) * len * 0.5, y + oy + Math.sin(a + bend) * len * 0.5,
        x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
      ctx.stroke();
    }
  };
  for (let i = 0; i < 520; i++) {
    const light = r() < 0.62;
    fibre(r() * w, r() * h, 8 + r() * 30, r() * TAU, (r() - 0.5) * 1.2,
      light ? `rgba(255,255,255,${0.25 + r() * 0.3})` : `rgba(0,0,0,${0.1 + r() * 0.14})`, 0.6 + r() * 1.1);
  }
}, {color: false, repeat: [1, 1]});

// ------------------------------------------------------------------ prints
// Every print takes `repeat: [u, v]` (tiles per UV unit). On cards (PaperCard and everything built from it) the UVs
// are in world units, so repeat [2, 2] means two tiles per unit.

// Stripes: `colors` cycle across `count` bands; the darker ink is out of register by `offset` px.
export const stripes = ({colors = ['#C8443A', '#F4EBDD'], count = 8, vertical = true, offset = 3, repeat = [1, 1]} = {}) =>
  canvasTexture(key('stripes', {colors, count, vertical, offset, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('stripes' + colors.join());
    const L = vertical ? w : h;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const a = (i * L) / count, b = L / count + 1;
      if (vertical) ctx.fillRect(a, 0, b, h); else ctx.fillRect(0, a, w, b);
    }
    ctx.fillStyle = 'rgba(70,30,25,0.22)';                                  // the ink edge, out of register
    for (let i = 0; i < count; i++) {
      const a = (i * L) / count + offset;
      if (vertical) ctx.fillRect(a, 0, 3, h); else ctx.fillRect(0, a, w, 3);
    }
    inkUnevenness(ctx, w, h, r, 24, 0.05);
  }, {repeat});

// Halftone-ish dots over a base colour.
export const dots = ({base = '#E8C99A', ink = '#B8895A', size = 5, spacing = 22, offset = [3, 2], repeat = [1, 1]} = {}) =>
  canvasTexture(key('dots', {base, ink, size, spacing, offset, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('dots' + base + ink);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    const n = Math.round(w / spacing), s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      ctx.globalAlpha = 0.55 + r() * 0.35;
      ctx.beginPath(); ctx.arc((i + (j % 2) * 0.5) * s + offset[0], (j + 0.5) * s + offset[1], size * (0.8 + r() * 0.4), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    inkUnevenness(ctx, w, h, r);
  }, {repeat});

// Ink shading: diagonal hatching plus a scatter of dots, the second ink out of register.
export const hatch = ({base = '#8DAA5B', ink = '#5F7F3E', spacing = 30, angle = 45, dots: nDots = 180, offset = [3, 2], repeat = [1, 1]} = {}) =>
  canvasTexture(key('hatch', {base, ink, spacing, angle, nDots, offset, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('hatch' + base + ink);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    // Lines that tile: angle 45 or -45 (diagonal), 0 (horizontal) or 90 (vertical); the spacing is rounded so a whole
    // number of lines fits the tile.
    ctx.save(); ctx.translate(offset[0], offset[1]);
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.34; ctx.lineWidth = 3;
    const diag = Math.abs(angle) === 45, n = Math.max(1, Math.round(w / (spacing * (diag ? Math.SQRT2 : 1)))), s = w / n;
    for (let i = -n; i <= 2 * n; i++) {
      ctx.beginPath();
      if (angle === 45) { ctx.moveTo(i * s, 0); ctx.lineTo(i * s + h, h); }
      else if (angle === -45) { ctx.moveTo(i * s, 0); ctx.lineTo(i * s - h, h); }
      else if (angle === 0) { ctx.moveTo(-w, i * s); ctx.lineTo(2 * w, i * s); }
      else { ctx.moveTo(i * s, -h); ctx.lineTo(i * s, 2 * h); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = ink; ctx.globalAlpha = 0.5;
    for (let i = 0; i < nDots; i++) { ctx.beginPath(); ctx.arc(r() * w, r() * h, 2 + r() * 3.5, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    inkUnevenness(ctx, w, h, r);
  }, {repeat});

// Dressed stone: courses of blocks, a joint shadow (second ink) and a thin outline.
export const stone = ({base = '#D9CDB4', ink = '#8C7B64', rows = 8, repeat = [1, 1]} = {}) =>
  canvasTexture(key('stone', {base, ink, rows, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('stone' + base);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 60;
      while (x < w) {
        const bw = 70 + r() * 70, y = j * rh;
        if (r() < 0.38) { ctx.fillStyle = 'rgba(140,123,100,0.28)'; ctx.fillRect(x + 5, y + 5, bw - 7, rh - 7); }
        ctx.fillStyle = 'rgba(110,90,70,0.45)';
        ctx.fillRect(x + 4, y + rh - 6, bw - 4, 5); ctx.fillRect(x + bw - 5, y + 4, 5, rh - 5);
        ctx.strokeStyle = 'rgba(90,64,56,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, bw - 2, rh - 2);
        x += bw;
      }
    }
    inkUnevenness(ctx, w, h, r);
  }, {repeat});

// Wood grain: wavy lines in two inks.
export const wood = ({base = '#B98A5E', ink = '#7A5234', lines = 30, repeat = [1, 1]} = {}) =>
  canvasTexture(key('wood', {base, ink, lines, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('wood' + base);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < lines; i++) {
      const y = r() * h, ph = r() * TAU, amp = 2 + r() * 5;
      ctx.strokeStyle = r() < 0.55 ? ink : 'rgba(255,235,200,0.5)'; ctx.globalAlpha = 0.25 + r() * 0.3; ctx.lineWidth = 1 + r() * 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin((x / w) * TAU * 2 + ph) * amp; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    inkUnevenness(ctx, w, h, r, 30, 0.06);
  }, {repeat});

// Water: rows of wavy lines, a dark ink and a light ink out of register.
export const water = ({base = '#5E9AA6', ink = '#3F7480', light = '#CFE3E2', rows = 14, repeat = [1, 1]} = {}) =>
  canvasTexture(key('water', {base, ink, light, rows, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('water' + base);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const rh = h / rows;
    for (let j = 0; j < rows; j++) for (const [col, dy, dx, a] of [[ink, 5, 4, 0.5], [light, 0, 0, 0.6]]) {
      ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.beginPath();
      const ph = j * 1.7;
      for (let x = 0; x <= w; x += 4) {
        const y = j * rh + rh * 0.4 + dy + Math.sin(((x + dx) / w) * TAU * 4 + ph) * rh * 0.16;
        if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    inkUnevenness(ctx, w, h, r);
  }, {repeat});

// Roof tiles: rows of scallops, outline ink plus a lighter highlight out of register.
export const tiles = ({base = '#C8643B', ink = '#7E3820', light = '#E79A6E', size = 32, repeat = [1, 1]} = {}) =>
  canvasTexture(key('tiles', {base, ink, light, size, repeat}), 512, 512, (ctx, w, h) => {
    const r = seeded('tiles' + base);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const n = Math.round(w / size), s = w / n;
    for (let j = 0; j <= n; j++) for (let i = -1; i <= n; i++) {
      const x = i * s + (j % 2) * s / 2, y = j * s;
      ctx.beginPath(); ctx.arc(x + s / 2, y, s / 2 - 1, 0, Math.PI); ctx.strokeStyle = ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(x + s / 2 + 2, y - 4, s / 2 - 6, 0.35, Math.PI - 0.35); ctx.strokeStyle = light; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    inkUnevenness(ctx, w, h, r);
  }, {repeat});

// Book cloth: a fine woven texture.
export const cloth = ({base = '#2F5E6E', repeat = [1, 1]} = {}) =>
  canvasTexture(key('cloth', {base, repeat}), 256, 256, (ctx, w, h) => {
    const r = seeded('cloth' + base);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { ctx.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; ctx.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { ctx.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`; ctx.fillRect(x, 0, 1, h); }
    inkUnevenness(ctx, w, h, r, 20, 0.04);
  }, {repeat});

// The edges of a block of pages: thin horizontal lines.
export const pageEdges = ({base = '#F1E7D2', line = '#B9A98C', count = 90, repeat = [1, 1]} = {}) =>
  canvasTexture(key('pageEdges', {base, line, count, repeat}), 256, 256, (ctx, w, h) => {
    const r = seeded('edges');
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) { ctx.fillStyle = line; ctx.globalAlpha = 0.25 + r() * 0.35; ctx.fillRect(0, (i / count) * h, w, 1); }
    ctx.globalAlpha = 1;
  }, {repeat});

// ------------------------------------------------------------------ printed maps (a page with regions)

const strokePath = (ctx, pts, close) => {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (close) ctx.closePath();
};

// A printed page in world units: size [width, depth], x across, z toward the viewer (+z at the bottom of the canvas).
// regions: [{points: [[x, z]…], fill, ink?, pattern?: 'plain'|'hatch'|'dots'|'waves'|'grass', angle?}] painted in
// order, the fill out of register against the ink outline. paths: [{points, width, color, dash?}] for roads and
// shorelines. A soft shadow along z = 0 (the gutter of a book) with gutter: true.
export const map = ({size = [10, 10], px = 2048, base = '#F2E8D5', regions = [], paths = [], gutter = false, seed = 1, misregister = [5, 4]} = {}) =>
  canvasTexture(key('map', {size, px, base, regions, paths, gutter, seed, misregister}), px, Math.round((px * size[1]) / size[0]), (ctx, w, h) => {
    const r = seeded('map' + seed);
    const k = w / size[0], X = (x) => (x + size[0] / 2) * k, Z = (z) => (z + size[1] / 2) * k;
    const P = (pts) => pts.map(([x, z]) => [X(x), Z(z)]);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (const g of regions) {
      const pts = P(g.points);
      ctx.save(); ctx.translate(misregister[0], misregister[1]);                 // the fill ink, out of register
      strokePath(ctx, pts, true); ctx.fillStyle = g.fill; ctx.fill(); ctx.clip();
      const ink = g.ink || 'rgba(60,40,30,0.5)';
      const [x0, y0, x1, y1] = pts.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [1e9, 1e9, -1e9, -1e9]);
      const pat = g.pattern || 'plain';
      ctx.strokeStyle = ink; ctx.fillStyle = ink;
      if (pat === 'hatch') {
        const a = ((g.angle ?? 45) * Math.PI) / 180, R = Math.hypot(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        ctx.globalAlpha = 0.35; ctx.lineWidth = 0.04 * k;
        for (let t = -R; t < R; t += 0.16 * k) {
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * t - Math.sin(a) * R, cy + Math.sin(a) * t + Math.cos(a) * R);
          ctx.lineTo(cx + Math.cos(a) * t + Math.sin(a) * R, cy + Math.sin(a) * t - Math.cos(a) * R); ctx.stroke();
        }
      } else if (pat === 'dots') {
        ctx.globalAlpha = 0.45;
        const n = Math.round(((x1 - x0) * (y1 - y0)) / (k * k) * 40);
        for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), (0.012 + r() * 0.014) * k, 0, TAU); ctx.fill(); }
      } else if (pat === 'waves') {
        ctx.lineWidth = 0.025 * k;
        for (let y = y0 + 0.12 * k; y < y1; y += 0.22 * k) {
          for (let x = x0 + r() * 0.3 * k; x < x1; x += (0.5 + r() * 0.5) * k) {
            ctx.globalAlpha = 0.35 + r() * 0.3; ctx.beginPath();
            const L = (0.18 + r() * 0.16) * k;
            for (let s = 0; s <= 8; s++) { const xx = x + (s / 8) * L, yy = y + Math.sin((s / 8) * TAU) * 0.025 * k; if (s) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
            ctx.stroke();
          }
        }
      } else if (pat === 'grass') {
        ctx.lineWidth = 0.022 * k;
        const n = Math.round(((x1 - x0) * (y1 - y0)) / (k * k) * 14);
        for (let i = 0; i < n; i++) {
          const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = (0.04 + r() * 0.05) * k;
          ctx.globalAlpha = 0.4 + r() * 0.3; ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.8); ctx.lineTo(x, y); ctx.lineTo(x + s, y - s * 0.8); ctx.stroke();
        }
      }
      ctx.restore();
      strokePath(ctx, pts, true); ctx.strokeStyle = g.outline || 'rgba(70,48,40,0.45)'; ctx.lineWidth = 0.03 * k; ctx.stroke();
    }
    for (const p of paths) {
      strokePath(ctx, P(p.points), false);
      ctx.strokeStyle = p.color || 'rgba(70,48,40,0.5)'; ctx.lineWidth = (p.width || 0.05) * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash(p.dash ? p.dash.map((d) => d * k) : []); ctx.stroke(); ctx.setLineDash([]);
    }
    // a light speckle of ink over the whole page
    ctx.fillStyle = 'rgba(90,64,56,0.14)';
    for (let i = 0; i < (w * h) / 900; i++) ctx.fillRect(r() * w, r() * h, 2, 2);
    inkUnevenness(ctx, w, h, r, 50, 0.045);
    if (gutter) {
      const g = ctx.createLinearGradient(0, Z(-0.6), 0, Z(0.6));
      g.addColorStop(0, 'rgba(60,40,30,0)'); g.addColorStop(0.5, 'rgba(60,40,30,0.22)'); g.addColorStop(1, 'rgba(60,40,30,0)');
      ctx.fillStyle = g; ctx.fillRect(0, Z(-0.6), w, Z(0.6) - Z(-0.6));
    }
  }, {color: true, anisotropy: 16});

// A soft round shadow (data for ContactShadow): opaque centre fading to nothing.
export const blobTexture = () => canvasTexture('paper:blob', 128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}, {color: false});

export const prints = {stripes, dots, hatch, stone, wood, water, tiles, cloth, pageEdges, map};
