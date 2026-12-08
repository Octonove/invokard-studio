// The visual styles (paper, clay, neon, watercolor): each one is found by its import, and the Reference scene of its
// example draws a real picture, the same in two renders and in the safe bundle mode.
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

test.after(() => { if (!keep && existsSync(out)) rmSync(out, {recursive: true, force: true}); });
