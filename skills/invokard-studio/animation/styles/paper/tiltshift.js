// Tilt-shift as two post-processing passes (horizontal, then vertical): a sharp horizontal band and a blur that
// grows above and below it, like a macro photo of a model. The radius is a smooth function of the screen row, so the
// blur grows gradually instead of cross-fading between a sharp and a blurred copy. The second pass also darkens the
// corners a little (vignette) and warms the image (a photo in a room lit by a lamp).
import * as THREE from 'three';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';

const TAPS = 14;

const shader = {
  uniforms: {
    tDiffuse: {value: null}, resolution: {value: new THREE.Vector2(1, 1)}, dir: {value: new THREE.Vector2(1, 0)},
    center: {value: 0.5}, band: {value: 0.15}, ramp: {value: 0.2}, radius: {value: 14}, vignette: {value: 0}, warmth: {value: 0},
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution, dir;
    uniform float center, band, ramp, radius, vignette, warmth;
    varying vec2 vUv;
    float blurAt(float y) {
      float m = clamp((abs(y - center) - band) / max(ramp, 1e-4), 0.0, 1.0);
      return m * m * (3.0 - 2.0 * m) * radius;
    }
    void main() {
      float r = blurAt(1.0 - vUv.y);
      vec4 col = texture2D(tDiffuse, vUv);
      if (r > 0.3) {
        float sigma = r * 0.5;
        vec4 sum = col; float wsum = 1.0;
        for (int i = 1; i <= ${TAPS}; i++) {
          float x = float(i) / float(${TAPS}) * r;
          float w = exp(-0.5 * x * x / (sigma * sigma));
          vec2 o = dir * x / resolution;
          sum += (texture2D(tDiffuse, vUv + o) + texture2D(tDiffuse, vUv - o)) * w;
          wsum += 2.0 * w;
        }
        col = sum / wsum;
      }
      if (vignette > 0.0) {
        vec2 q = vUv - 0.5;
        q.x *= resolution.x / resolution.y;
        col.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, length(q));
      }
      col.rgb *= vec3(1.0 + 0.06 * warmth, 1.0 + 0.015 * warmth, 1.0 - 0.07 * warmth);
      gl_FragColor = col;
    }`,
};

// Adds the two passes to an EffectComposer; returns update(options, width, height, pixelRatio) for each frame.
// options: {center, band, ramp, radius} — center and band/ramp are fractions of the frame height from the top,
// radius is the largest blur in output pixels (it is scaled by the pixel ratio). vignette 0–1, warmth 0–1.
export const addTiltShift = (composer) => {
  const h = new ShaderPass(shader), v = new ShaderPass(shader);
  v.uniforms.dir.value.set(0, 1);
  composer.addPass(h); composer.addPass(v);
  return ({center = 0.5, band = 0.15, ramp = 0.2, radius = 14, enabled = true}, {vignette = 0, warmth = 0}, width, height, pixelRatio) => {
    for (const p of [h, v]) {
      const u = p.uniforms;
      u.resolution.value.set(width * pixelRatio, height * pixelRatio);
      u.center.value = center; u.band.value = band; u.ramp.value = ramp; u.radius.value = enabled ? radius * pixelRatio : 0;
    }
    h.uniforms.vignette.value = 0; h.uniforms.warmth.value = 0;
    v.uniforms.vignette.value = vignette; v.uniforms.warmth.value = warmth;
  };
};
