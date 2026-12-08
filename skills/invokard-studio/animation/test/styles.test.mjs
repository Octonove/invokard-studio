// The visual styles (paper, clay, neon, watercolor): each one is found by its import, and the Reference scene of its
// example draws a real picture, the same in two renders and in the safe bundle mode. A logo and product photos of the
// business are loaded and drawn by every style, and picture fields left empty change nothing.
// Needs ffmpeg and Chrome or Edge (skipped otherwise). On a machine without a GPU, INVOKARD_TEST_GL=swangle.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {findFfmpeg, launchBrowser, renderStills} from '../src/index.mjs';
import {styleIds} from '../src/bundle.mjs';

const STYLES = ['clay', 'neon', 'paper', 'watercolor'];
const browser = process.env.INVOKARD_TEST_GL ? {gl: process.env.INVOKARD_TEST_GL} : {};
const ffmpeg = findFfmpeg();
let browserOk = false;
try { const b = await launchBrowser(browser); await b.browser.close(); browserOk = true; } catch { /* no browser */ }
const skip = !ffmpeg ? 'ffmpeg not found' : !browserOk ? 'no browser' : false;
const keep = process.env.INVOKARD_TEST_OUT;
if (keep) mkdirSync(keep, {recursive: true});
const out = keep || mkdtempSync(join(tmpdir(), 'invokard-styles-'));
// The examples live at the root of the repository (examples/styles/<id>), next to the skill.
const example = (id) => fileURLToPath(new URL(`../../../../examples/styles/${id}/src/index.jsx`, import.meta.url));

// The decoded pixels of a picture (PNG bytes may differ for the same pixels).
const pixels = (file) => spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'],
  {encoding: 'buffer', maxBuffer: 1 << 26}).stdout;

// Brightness statistics of a picture reduced to 54x68 (mean and standard deviation of the luma, 0-255).
const stats = (file) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-vf', 'scale=54:68,format=gray', '-f', 'rawvideo', '-'],
    {encoding: 'buffer'});
  const px = [...r.stdout];
  const mean = px.reduce((a, b) => a + b, 0) / px.length;
  return {mean, sd: Math.sqrt(px.reduce((a, b) => a + (b - mean) ** 2, 0) / px.length)};
};

test('the four styles are installed with the engine', () => {
  assert.deepEqual(styleIds(), STYLES);
});

// styles/neon/scene.jsx rewrites this line of three's bloom shader so red and blue tubes glow; if it is gone, they don't.
test('neon: the bloom shader still has the line the neon glow rewrites', async () => {
  const {LuminosityHighPassShader} = await import('three/examples/jsm/shaders/LuminosityHighPassShader.js');
  assert.ok(LuminosityHighPassShader.fragmentShader.includes('float v = luminance( texel.xyz );'));
});

test('importing a style that does not exist stops the build and lists the styles', {skip}, async () => {
  const entry = fileURLToPath(new URL('./fixtures/styles/src/missing.jsx', import.meta.url));
  const missing = renderStills({entry, composition: 'Missing', frames: [0], output: join(out, 'missing.png'), browser});
  await assert.rejects(missing, new RegExp(`There is no style "nope"\. Styles: ${STYLES.join(', ')}`));
});

for (const id of STYLES) {
  test(`${id}: the Reference scene draws a picture, the same every time and in the safe bundle mode`, {skip}, async () => {
    const entry = example(id);
    assert.ok(existsSync(entry), `missing example: ${entry}`);
    const file = (n) => join(out, `style-${id}-${n}.png`);
    await renderStills({entry, composition: 'Reference', frames: [0], output: file('a'), browser, timeoutMs: 120000});
    const {mean, sd} = stats(file('a'));
    assert.ok(mean > 12 && mean < 245, `${id}: mean luma ${mean.toFixed(1)} (blank or black frame)`);
    assert.ok(sd > 12, `${id}: luma deviation ${sd.toFixed(1)} (no picture)`);
    await renderStills({entry, composition: 'Reference', frames: [0], output: file('b'), browser, timeoutMs: 120000});
    assert.ok(pixels(file('a')).equals(pixels(file('b'))), `${id}: two renders of the same frame differ`);
    process.env.INVOKARD_BUNDLE = 'safe';
    try {
      await renderStills({entry, composition: 'Reference', frames: [0], output: file('safe'), browser, timeoutMs: 120000});
    } finally {
      delete process.env.INVOKARD_BUNDLE;
    }
    assert.ok(pixels(file('a')).equals(pixels(file('safe'))), `${id}: the safe bundle mode draws another frame`);
  });
}

// A logo or a product photo of the business (styles/image.js and each style's picture code).
const fixture = fileURLToPath(new URL('./fixtures/styles/src/pictures.jsx', import.meta.url));
const pictures = fileURLToPath(new URL('../../../../examples/styles/pictures/src/index.jsx', import.meta.url));

for (const style of ['Paper', 'Clay', 'Neon', 'Watercolor']) {
  test(`${style.toLowerCase()}: picture fields left empty draw the scene exactly as without them`, {skip}, async () => {
    const file = (n) => join(out, `pictures-${style}-${n}.png`);
    await renderStills({entry: fixture, composition: `${style}Plain`, frames: [0], output: file('plain'), browser, timeoutMs: 120000});
    await renderStills({entry: fixture, composition: `${style}Empty`, frames: [0], output: file('empty'), browser, timeoutMs: 120000});
    assert.ok(pixels(file('plain')).equals(pixels(file('empty'))), `${style}: an empty picture field changed the frame`);
  });
}

test('a picture that is not in public/ stops the render and says so', {skip}, async () => {
  for (const composition of ['PaperMissing', 'NeonMissing']) {
    const missing = renderStills({entry: fixture, composition, frames: [0], output: join(out, `${composition}.png`), browser});
    await assert.rejects(missing, /The picture "nope\.(png|svg)" is not in public\//);
  }
});

for (const [composition, what] of [
  ['ChecksAccent', 'the background removal keeps an accent over a letter and erases the dust round it'],
  ['ChecksStar', 'neon outlines a small star instead of drawing a cross along its middle'],
  ['ChecksClayGrid', 'clayLogo is made once per grid'],
]) {
  test(`${what}`, {skip}, async () => {
    const file = join(out, `${composition}.png`);
    await renderStills({entry: fixture, composition, frames: [0], output: file, browser, timeoutMs: 120000});
    assert.ok(stats(file).mean > 250, `${composition}: the check drew black (it does not hold)`);
  });
}

test('neon: NeonIcon takes on as a function of the stroke index', {skip}, async () => {
  const file = (n) => join(out, `NeonOn${n}.png`);
  for (const n of ['Value', 'Function']) {
    await renderStills({entry: fixture, composition: `NeonOn${n}`, frames: [0], output: file(n), browser, timeoutMs: 120000});
  }
  assert.ok(pixels(file('Value')).equals(pixels(file('Function'))), 'on={() => 0.4} and on={0.4} drew different frames');
});

// Two renders of the same pictures: equal but for GPU rounding (a few values, scattered, 1/255 off; the watercolour
// scene with a logo and a product shows it about one run in four, before and after its pictures are cleaned).
const nearlySame = (a, b) => {
  const x = pixels(a), y = pixels(b);
  if (x.length !== y.length) return false;
  let off = 0;
  for (let i = 0; i < x.length; i++) {
    const d = Math.abs(x[i] - y[i]);
    if (d > 1) return false;
    off += d;
  }
  return off <= 1e-4 * x.length;
};

// The mean absolute difference (0-255) between two pictures of the same size, on their luma reduced to 54x68.
const apart = (a, b) => {
  const luma = (f) => [...spawnSync(ffmpeg, ['-v', 'error', '-i', f, '-vf', 'scale=54:68,format=gray', '-f', 'rawvideo', '-'],
    {encoding: 'buffer'}).stdout];
  const x = luma(a), y = luma(b);
  return x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / x.length;
};

// Each case: a composition of examples/styles/pictures, the frame, the props that draw pictures (the defaults: a JPG
// logo on white, PNGs and WebPs with transparency, photos with a scene, a filled SVG) and the props that leave them out.
const CASES = [
  ['Paper', 59, {}, {logo: '', products: []}],
  ['Clay', 99, {}, {product: '', logo: ''}],
  ['Neon', 89, {}, {logo: '', photo: ''}],
  ['Neon', 89, {logo: 'cafeteria-la-guera-logo.jpg', photo: ''}, {logo: '', photo: ''}],
  ['Neon', 89, {logo: 'peluqueria-nandu-logo.svg', photo: ''}, {logo: '', photo: ''}],
  ['Watercolor', 109, {}, {logo: '', product: ''}],
];
for (const [composition, frame, props, none] of CASES) {
  const name = `${composition}${props.logo ? ` (${props.logo})` : ''}`;
  test(`${name}: a logo and product photos are loaded and drawn, the same every time`, {skip}, async () => {
    const file = (n) => join(out, `pictures-${composition}-${props.logo ? `${props.logo}-` : ''}${n}.png`);
    const draw = (n, p) => renderStills({entry: pictures, composition, frames: [frame], output: file(n), props: p, browser,
      timeoutMs: 180000});
    await draw('with', props);
    await draw('again', props);
    await draw('without', none);
    assert.ok(nearlySame(file('with'), file('again')), `${name}: two renders with the same pictures differ`);
    const d = apart(file('with'), file('without'));
    assert.ok(d > 4, `${name}: the pictures barely changed the frame (mean difference ${d.toFixed(2)})`);
  });
}

test.after(() => { if (!keep && existsSync(out)) rmSync(out, {recursive: true, force: true}); });
