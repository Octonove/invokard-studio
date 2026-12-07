// A pop-up book lying on the table: cloth covers, a spine and two blocks of pages. The gutter runs along x through the
// origin; the far half (z < 0) stays on the table and the near half (z > 0) turns over onto it to close the book.
import React from 'react';
import * as THREE from 'three';
import {canvasTexture} from '../shared.js';
import {cachedGeometry} from './shapes.js';
import {paperMaterial} from './material.js';
import {cloth as clothPrint, pageEdges} from './textures.js';
import {PALETTE} from './palette.js';

const gutterTexture = () => canvasTexture('paper:gutter', 4, 128, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}, {color: false});

const gutters = new Map();
const gutterMaterial = (depth) => {
  if (!gutters.has(depth)) {
    const m = new THREE.MeshBasicMaterial({color: PALETTE.umbra, alphaMap: gutterTexture(), transparent: true, opacity: 0.3, depthWrite: false});
    m.userData.depth = depth;
    gutters.set(depth, m);
  }
  return gutters.get(depth);
};

const Box = ({size, materials, ...rest}) => (
  <mesh geometry={cachedGeometry('bbox|' + size.join(), () => new THREE.BoxGeometry(...size))} material={materials} castShadow receiveShadow {...rest} />
);

// One half of the book in its open position: cover, block of pages and a soft shadow along the gutter. s = -1 far, +1 near.
const Half = ({s, W, D, c, b, o, mats, print, gutter}) => (
  <group>
    <Box size={[W + 2 * o, c, D + o]} materials={mats.cover} position={[0, c / 2, (s * (D + o)) / 2]} />
    <Box size={[W, b, D]} materials={[mats.edge, mats.edge, print, mats.page, s > 0 ? mats.edge : mats.page, s > 0 ? mats.page : mats.edge]}
      position={[0, c + b / 2, (s * D) / 2]} />
    <mesh geometry={cachedGeometry('gutterplane', () => new THREE.PlaneGeometry(1, 1))} material={gutter} rotation-x={-Math.PI / 2}
      rotation-z={s > 0 ? 0 : Math.PI} scale={[W, gutter.userData.depth, 1]} position={[0, c + b + 0.003, (s * gutter.userData.depth) / 2]} renderOrder={1} />
  </group>
);

// t: 0 closed, 1 open flat (use bookOpen()). width along x, depth of each page along z, pages: thickness of each
// block of pages, cover: board thickness, overhang: how far the covers stick out. farPrint / nearPrint: the textures
// printed on the two pages (prints.map). children stand on the far page (y = 0 is the page surface); `near` holds
// what is glued to the near page and turns with it. Pop-up pieces should be folded flat before the book closes.
export const PaperBook = ({t = 1, width = 8, depth = 5.5, pages = 0.22, cover = 0.06, overhang = 0.12, cloth = PALETTE.cloth, endpaper = PALETTE.ochre,
  pageColor = PALETTE.page, farPrint = null, nearPrint = null, near = null, children, ...rest}) => {
  const W = width, D = depth, c = cover, b = pages, o = overhang, h = c + b;
  const theta = Math.PI * (1 - Math.min(1, Math.max(0, t)));
  const clothMat = paperMaterial({print: clothPrint({base: cloth, repeat: [4, 4]}), grain: {amount: 0.06}});
  const mats = {
    cover: [clothMat, clothMat, paperMaterial({color: endpaper}), clothMat, clothMat, clothMat],
    edge: paperMaterial({print: pageEdges({base: pageColor, repeat: [1, 1]}), grain: {amount: 0.05}}),
    page: paperMaterial({color: pageColor}),
  };
  const printMat = (tex) => paperMaterial({color: tex ? '#ffffff' : pageColor, print: tex});
  const gutter = gutterMaterial(Math.min(1.2, D * 0.2));
  const spineLen = 2 * h * Math.sin(theta / 2) + c;
  return (
    <group {...rest}>
      <Half s={-1} W={W} D={D} c={c} b={b} o={o} mats={mats} print={printMat(farPrint)} gutter={gutter} />
      <group position-y={h}>{children}</group>
      <group position-y={h} rotation-x={-theta}>
        <group position-y={-h}>
          <Half s={1} W={W} D={D} c={c} b={b} o={o} mats={mats} print={printMat(nearPrint)} gutter={gutter} />
          <group position-y={h}>{near}</group>
        </group>
      </group>
      <group rotation-x={-theta / 2}>
        <Box size={[W + 2 * o, c, 1]} materials={clothMat} position={[0, -c / 2, spineLen / 2]} scale-z={spineLen} />
      </group>
    </group>
  );
};

// Height of the page surface above the table, for placing things on an open book (same arguments as PaperBook).
export const bookPageHeight = ({pages = 0.22, cover = 0.06} = {}) => pages + cover;
