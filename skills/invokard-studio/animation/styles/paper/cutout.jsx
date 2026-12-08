// A picture of the business printed on card: a logo or a product photo die-cut around its own shape with a white
// margin (when it came with a transparent or a plain background), or a photo with a scene behind it printed on a
// polaroid or a plain card. It is a PaperCard like any other piece — paper grain, matte, a cut edge with thickness, a
// shadow — standing on y = 0 and facing +z, so it pops up, jumps and lands like the catalogue's goods.
// See references/styles/paper.md, «Pictures».
import React from 'react';
import {canvasTexture} from '../shared.js';
import {PaperCard} from './pieces.jsx';
import {rect} from './shapes.js';
import {pictureOutline, usePicture} from '../image.js';
import {PALETTE} from './palette.js';

export const CARD_WHITE = '#FBF7EE';   // the card a picture is printed on (warm white)
export const CARD_DARK = PALETTE.umbra;  // …or, for a pale picture that would vanish on white (picture.light), dark brown
const TEXELS = 1024;                   // texels on the long side of a print

// Ink on matte card: the darkest blacks lift a little and the whites take the warmth of the card.
const matte = (ctx, w, h) => {
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#FFF8EC';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgb(20,16,12)';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
};

// A photo is seen through a window cropped to between 4:5 and 5:4 around its centre, with these margins (side, top,
// bottom, as a share of the photo's width).
const photoAspect = (picture) => Math.min(1.25, Math.max(0.8, picture.aspect));
const MARGINS = {polaroid: [0.065, 0.065, 0.24], card: [0.045, 0.045, 0.045]};

// width / height of the card of a picture (with its margin or frame), to lay it out before drawing it.
export const cutoutAspect = (picture, {border = 0.045, frame = 'polaroid'} = {}) => {
  if (picture.kind === 'photo') {
    const a = photoAspect(picture), m = MARGINS[frame] || MARGINS.polaroid;
    return (a * (1 + 2 * m[0])) / (1 + a * (m[1] + m[2]));
  }
  const [x0, y0, x1, y1] = pictureOutline(picture, {border}).bounds;
  return (x1 - x0) / (y1 - y0);
};

// The card for a picture, fitted in width × height (world units): {points (its outline, origin at the middle of the
// bottom edge, y up), print (the texture), width, height}. border: the white margin of a die-cut, as a share of the
// picture's long side. frame: how a photo with a scene behind it is presented, 'polaroid' or 'card'. card: its colour.
export const cutoutCard = (picture, {height = 0.6, width = Infinity, border = 0.045, frame = 'polaroid', card = CARD_WHITE} = {}) => {
  if (picture.kind === 'photo') {
    const a = photoAspect(picture);
    const [sw, sh] = picture.aspect > a ? [picture.height * a, picture.height] : [picture.width, picture.width / a];
    const sx = (picture.width - sw) / 2, sy = (picture.height - sh) / 2;
    const m = MARGINS[frame] || MARGINS.polaroid;
    const cw0 = a * (1 + 2 * m[0]), ch0 = 1 + a * (m[1] + m[2]);            // card size for a photo 1 tall
    const k = Math.min(height / ch0, width / cw0);
    const W = cw0 * k, H = ch0 * k;
    const q = TEXELS / Math.max(W, H);
    const print = canvasTexture(`paper:cutout:${picture.id}|${frame}|${card}|${W.toFixed(4)}|${H.toFixed(4)}`, Math.ceil(W * q), Math.ceil(H * q),
      (ctx, w, h) => {
        ctx.fillStyle = card; ctx.fillRect(0, 0, w, h);
        ctx.imageSmoothingQuality = 'high';
        const pw = a * k * q, ph = k * q, px = m[0] * a * k * q, py = m[1] * a * k * q;
        ctx.drawImage(picture.canvas, sx, sy, sw, sh, px, py, pw, ph);
        ctx.strokeStyle = 'rgba(60,45,35,0.18)'; ctx.lineWidth = Math.max(1, w * 0.002);
        ctx.strokeRect(px, py, pw, ph);
        matte(ctx, w, h);
      });
    print.offset.set(0.5, 0); print.repeat.set(1 / W, 1 / H);
    return {points: rect(W, H), print, width: W, height: H};
  }
  const {points, bounds: [x0, y0, x1, y1]} = pictureOutline(picture, {border});
  const ow = x1 - x0, oh = y1 - y0, cx = (x0 + x1) / 2;
  const k = Math.min(height / oh, width / ow);
  const W = ow * k, H = oh * k;
  const q = TEXELS / Math.max(ow, oh);
  const print = canvasTexture(`paper:cutout:${picture.id}|${border}|${card}|${W.toFixed(4)}|${H.toFixed(4)}`, Math.ceil(ow * q), Math.ceil(oh * q),
    (ctx, w, h) => {
      ctx.fillStyle = card; ctx.fillRect(0, 0, w, h);    // the whole sheet, so the cut edge never samples a dark border
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(picture.canvas, -x0 * q, -y0 * q, picture.width * q, picture.height * q);
      matte(ctx, w, h);
    });
  print.offset.set(0.5, 0); print.repeat.set(1 / W, 1 / H);
  return {points: points.map(([x, y]) => [(x - cx) * k, (y1 - y) * k]), print, width: W, height: H};
};

// A picture (src: a file of public/, or an already loaded `picture` from usePicture) on card, fitted in width × height
// and standing on y = 0. Until the file is loaded the frame is held. card: its colour (by default white, or CARD_DARK
// for a pale picture); the back of the card is plain card.
export const PaperCutout = ({src = null, picture = null, height = 0.6, width = Infinity, border = 0.045, frame = 'polaroid', card = null,
  thickness = 0.025, rough = 0.003, seed = 1, ...rest}) => {
  const loaded = usePicture(picture ? null : src);
  const p = picture || loaded;
  if (!p) return null;
  const face = card || (p.light ? CARD_DARK : CARD_WHITE);
  const {points, print} = cutoutCard(p, {height, width, border, frame, card: face});
  return <PaperCard points={points} thickness={thickness} color={face} print={print} back={face} rough={rough} seed={seed} {...rest} />;
};
