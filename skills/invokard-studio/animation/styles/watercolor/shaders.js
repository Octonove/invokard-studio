// GLSL for the watercolor style. Written for this engine; every noise comes from ../shared.js (GLSL_NOISE).
//
// The model in one paragraph: colours are treated as *transmittance* of a pigment layer over white paper. Each colour
// becomes a density D = -log(colour) (Beer–Lambert), the effects add or scale density (a darker rim where a wash dries,
// pigment settling in the paper valleys, a glaze for shadows), and the final colour is paper × exp(-D). A highlight is
// zero density, so it is the paper itself, never a grey.
import {GLSL_NOISE} from '../shared.js';

// ------------------------------------------------------------------ shared helpers (paper height, density)

const GLSL_PAPER = /* glsl */ `
float wc_cells(vec2 p) {                       // distance to the nearest jittered point (rounded bumps)
  vec2 i = floor(p), f = fract(p);
  float d = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 pt = o + 0.5 + 0.42 * vec2(ik_hash(vec3(i + o, 1.7)), ik_hash(vec3(i + o, 5.3)));
    d = min(d, length(pt - f));
  }
  return d;
}
// Cold-press paper: rounded tooth (~7 px), finer grit, broad undulation and a few fibres. 0 = valley, 1 = peak.
float wc_paper(vec2 q) {
  float tooth = 1.0 - wc_cells(q / 7.5) * 1.15;
  float tooth2 = 1.0 - wc_cells(q / 3.6 + 11.0) * 1.15;
  float grit = vnoise(vec3(q / 1.8, 3.1));
  float broad = fbm(vec3(q / 70.0, 7.7), 3);
  float fib = 0.0;
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 2.1 + 0.4;
    vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    fib += smoothstep(0.45, 0.7, vnoise(vec3(r.x / 46.0, r.y / 1.1, float(k) * 9.0)));
  }
  return clamp(0.5 + 0.46 * (tooth - 0.45) + 0.14 * (tooth2 - 0.45) + 0.06 * grit + 0.16 * broad + 0.035 * fib, 0.0, 1.0);
}
vec3 wc_density(vec3 c) { return -log(clamp(c, 0.002, 1.0)); }
`;

// ------------------------------------------------------------------ the watercolor pass (after the scene pass)

export const WATERCOLOR_PASS = {
  uniforms: {
    tDiffuse: {value: null},      // scene: linear rgb, a = 1 - granulation of the pigment
    tNormal: {value: null},       // view normal (rgb) and depth / 100 (a) for the pencil
    uRes: {value: null},
    uUnit: {value: 1},            // drawing-buffer pixels per reference pixel (1080 on the short side)
    uBoil: {value: 0},            // index of the current boil drawing (changes every boilEvery frames)
    uPaperColor: {value: null},
    uPaper: {value: 1},
    uEdge: {value: 1},
    uGran: {value: 1},
    uWobble: {value: 4.5},        // px
    uBoilAmt: {value: 1.2},       // px
    uBleed: {value: 1},
    uMottle: {value: 1},
    uPencil: {value: 0.5},
    uPencilColor: {value: null},
    uMargin: {value: null},       // left, top, right, bottom as fractions of the frame
    uMarginOn: {value: 0},
    uSeed: {value: 0},
    uLamp: {value: null},         // density of the lamplight of glowing windows
    uHalo: {value: 0},            // strength of the warm light around them
    uSnow: {value: 0},            // amount of falling flakes (lifted pigment)
    uSnowTime: {value: 0},        // seconds of fall
    uWashOut: {value: null},      // u, v, progress: the painting washed off from a point
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uLamp, uWashOut;
    uniform float uHalo, uSnow, uSnowTime;
    uniform sampler2D tNormal;
    uniform vec2 uRes;
    uniform float uUnit, uBoil, uPaper, uEdge, uGran, uWobble, uBoilAmt, uBleed, uMottle, uPencil, uMarginOn, uSeed;
    uniform vec3 uPaperColor, uPencilColor;
    uniform vec4 uMargin;
    varying vec2 vUv;
    ${GLSL_NOISE}
    ${GLSL_PAPER}

    vec2 toUv(vec2 refPx) { return refPx * uUnit / uRes; }
    float lum(vec3 d) { return (d.r + d.g + d.b) / 3.0; }

    // pencil: edges of the normal / depth buffer
    float pencilAt(vec2 uv) {
      vec4 c = texture2D(tNormal, uv);
      float e = 0.0;
      for (int k = 0; k < 4; k++) {
        vec2 o = k == 0 ? vec2(1, 0) : k == 1 ? vec2(-1, 0) : k == 2 ? vec2(0, 1) : vec2(0, -1);
        vec4 n = texture2D(tNormal, uv + toUv(o * 1.1));
        float dz = abs(n.a - c.a) / max(min(n.a, c.a), 0.002);
        float dn = 1.0 - dot(n.rgb * 2.0 - 1.0, c.rgb * 2.0 - 1.0);
        e = max(e, max(smoothstep(0.03, 0.08, dz), smoothstep(0.18, 0.4, dn)));
      }
      return e;
    }

    // Falling snow: three layers of flakes on a grid that scrolls down; each cell holds at most one flake.
    float snowFlakes(vec2 q, float t, float amount) {
      float s = 0.0;
      for (int L = 0; L < 3; L++) {
        float fl = float(L);
        float cell = 50.0 - fl * 13.0, speed = 46.0 - fl * 11.0, r = 4.8 - fl * 1.25;
        vec2 p = q + vec2(sin(t * 0.6 + fl * 2.1) * 12.0, t * speed);
        vec2 id = floor(p / cell);
        vec2 f = fract(p / cell) * cell;
        vec2 c = (vec2(ik_hash(vec3(id, 3.0 + fl)), ik_hash(vec3(id, 7.0 + fl))) * 0.33 + 0.5) * cell;
        c.x += sin(t * 1.3 + ik_hash(vec3(id, 11.0)) * 6.28) * cell * 0.1;
        float here = step(1.0 - amount * (0.55 + 0.15 * fl), ik_hash(vec3(id, 13.0 + fl)) * 0.5 + 0.5);
        float d = length(f - c) + vnoise(vec3(q / 1.8, fl * 5.0)) * 0.9;
        s = max(s, here * (1.0 - smoothstep(r - 1.2, r + 0.5, d)));
      }
      return s;
    }

    void main() {
      vec2 q = vUv * uRes / uUnit + uSeed * 97.0;        // reference pixels (seeded)
      float h = wc_paper(q);

      // 1. wobble: the hand is not a plotter. A fixed irregularity plus a small part that changes with the boil.
      vec2 wob = vec2(fbm(vec3(q / 150.0, 1.3), 3), fbm(vec3(q / 150.0, 9.1), 3)) * uWobble
               + vec2(vnoise(vec3(q / 36.0, 2.0)), vnoise(vec3(q / 36.0, 4.0))) * uWobble * 0.35
               + vec2(vnoise(vec3(q / 55.0, 11.0 + uBoil * 1.37)), vnoise(vec3(q / 55.0, 23.0 + uBoil * 1.37))) * uBoilAmt;
      vec2 uv = vUv + toUv(wob);

      vec4 c0 = texture2D(tDiffuse, uv);
      vec3 D = wc_density(c0.rgb);
      // alpha: 1 - granulation of the pigment, or 2 + 2 × glow for lit windows (lamplight)
      float glow = clamp((c0.a - 2.0) * 0.5, 0.0, 1.0);
      // (negative alpha: a crisp text, see the crisp option of PaintedText; it neither bleeds nor is bled into)
      float gran = c0.a > 1.5 ? 0.0 : clamp(1.0 - abs(c0.a), 0.0, 1.0);

      // 2. wet-in-wet: where the mask says so, the colour is fetched through a large fractal warp, so neighbouring
      //    washes interpenetrate with feathery edges instead of meeting on a line.
      float bm = c0.a < 0.0 ? 0.0 : uBleed * smoothstep(-0.05, 0.4, fbm(vec3(q / 240.0, 53.0), 3));
      if (bm > 0.001) {
        vec2 bw = vec2(fbm(vec3(q / 38.0, 31.0), 4), fbm(vec3(q / 38.0, 47.0), 4)) * 16.0;
        vec3 Db = vec3(0.0);
        for (int k = 0; k < 4; k++) {
          float a = float(k) * 1.5708 + 0.6;
          vec4 s = texture2D(tDiffuse, uv + toUv(bw + vec2(cos(a), sin(a)) * 2.5));
          Db += s.a < 0.0 ? D : wc_density(s.rgb);
        }
        Db *= 0.25;
        // bleeding between two pigments is strong; out into dry paper it is weaker (a soft, not a blurred, edge)
        float intoPaper = 1.0 - smoothstep(0.02, 0.12, min(lum(D), lum(Db)));
        D = mix(D, Db, bm * mix(0.85, 0.4, intoPaper));
      }

      // 3. edge darkening: pigment flows to the drying border of a wash. Compare with a disk average around the pixel:
      //    on the denser side of a border the pixel holds more pigment than its neighbourhood -> darker rim.
      vec3 Dblur = vec3(0.0);
      float rot = fbm(vec3(q / 30.0, 5.0), 2) * 3.0;
      for (int k = 0; k < 16; k++) {
        float r = sqrt((float(k) + 0.5) / 16.0) * 7.0;
        float a = float(k) * 2.39996 + rot;
        Dblur += wc_density(texture2D(tDiffuse, uv + toUv(vec2(cos(a), sin(a)) * r)).rgb);
      }
      Dblur /= 16.0;
      float e = max(lum(D) - lum(Dblur), 0.0) / max(lum(D), 0.02);
      float rimNoise = 0.65 + 0.7 * smoothstep(-0.4, 0.4, fbm(vec3(q / 90.0, 19.0), 3));
      D *= 1.0 + uEdge * 1.9 * pow(clamp(e * 2.0, 0.0, 1.0), 1.3) * rimNoise;

      // dry brush: on some borders the brush skips the paper peaks
      float dry = smoothstep(0.66, 0.86, h) * smoothstep(0.05, 0.3, e) * smoothstep(0.15, 0.5, fbm(vec3(q / 130.0, 37.0), 3));
      D *= 1.0 - 0.8 * dry * uEdge;

      // 4. pigment density varies inside every wash (low frequency) ...
      D *= 1.0 + uMottle * (0.32 * fbm(vec3(q / 190.0, 61.0), 4) + 0.12 * vnoise(vec3(q / 30.0, 67.0)));
      // ... and settles in the valleys of the paper (granulation), more for granulating pigments (alpha).
      float clump = smoothstep(-0.3, 0.6, vnoise(vec3(q / 4.0, 73.0)) + 0.5 * vnoise(vec3(q / 11.0, 75.0)));
      float settle = (0.5 - h) * 1.25 + 0.12 * vnoise(vec3(q / 1.6, 71.0)) + 0.3 * (clump - 0.4);
      D *= max(1.0 + uGran * (0.15 + 0.85 * gran) * settle, 0.0);

      // lamplight: a lit window is its own warm colour whatever glazes went over it, and lightens around itself
      if (uHalo > 0.0) {
        float halo = 0.0;
        for (int k = 0; k < 8; k++) {
          float a = float(k) * 0.785 + rot;
          halo += clamp((texture2D(tDiffuse, uv + toUv(vec2(cos(a), sin(a)) * 15.0)).a - 2.0) * 0.5, 0.0, 1.0);
        }
        D *= 1.0 - uHalo * 0.5 * clamp(halo / 8.0 * 2.0, 0.0, 1.0) * (1.0 - glow);
      }
      D = mix(D, uLamp * (0.85 + 0.3 * vnoise(vec3(q / 9.0, 77.0))), glow);

      // 5. the painting can stop short of the frame, with a ragged border (an unframed sketch on a sheet)
      //    (uMarginOn 2: the scene was already cut by a paper cover under the texts; only the pencil is cut here)
      float pencilKeep = 1.0;
      if (uMarginOn > 0.5) {
        vec2 lo = vec2(uMargin.x, uMargin.w), hi = vec2(1.0 - uMargin.z, 1.0 - uMargin.y);
        vec2 dd = min(vUv - lo, hi - vUv) * uRes / uUnit;
        float sd = min(dd.x, dd.y) + fbm(vec3(q / 75.0, 101.0), 4) * 34.0 + vnoise(vec3(q / 11.0, 103.0)) * 5.0;
        float inside = smoothstep(0.0, 1.5, sd);
        float rim = (1.0 - smoothstep(0.0, 12.0, sd)) * inside;
        if (uMarginOn < 1.5) D *= inside * (1.0 + 0.7 * rim * uEdge);
        pencilKeep = smoothstep(-34.0, -12.0, sd);          // the pencil runs a little past the paint
      }

      // snow: flakes are pigment lifted back to the paper
      if (uSnow > 0.0) D *= 1.0 - 0.96 * snowFlakes(q, uSnowTime, uSnow);

      // wash-out: water from a point lifts the whole painting; the pigment it pushes forms a tide line at the front
      if (uWashOut.z > 0.0) {
        vec2 pp = vUv * uRes / uUnit, o = uWashOut.xy * uRes / uUnit, far = max(o, uRes / uUnit - o);
        float maxR = length(far);
        float rr = length(pp - o) + fbm(vec3(q / 120.0, 111.0), 4) * 0.16 * maxR + vnoise(vec3(q / 16.0, 113.0)) * 9.0;
        float front = uWashOut.z * (maxR * 1.3 + 220.0);
        float behind = front - rr;
        float gone = smoothstep(-6.0, 6.0, behind);
        float stain = 0.35 * (1.0 - smoothstep(0.0, 160.0, behind));          // a ghost of the colour just behind
        float tide = exp(-pow(max(-behind, 0.0) / 16.0, 2.0)) * (1.0 - gone) * (1.0 - smoothstep(0.75, 1.0, uWashOut.z));
        D *= mix(1.0 + 0.9 * tide, stain, gone);
      }

      // 6. pencil underdrawing: under the paint, graphite catches the paper peaks
      if (uPencil > 0.0) {
        vec2 pw = vec2(vnoise(vec3(q / 80.0, 81.0 + uBoil * 0.71)), vnoise(vec3(q / 80.0, 83.0 + uBoil * 0.71))) * 2.2
                + vec2(fbm(vec3(q / 260.0, 87.0), 2), fbm(vec3(q / 260.0, 89.0), 2)) * 3.0;
        float line = pencilAt(vUv + toUv(pw));
        float pressure = 0.55 + 0.45 * smoothstep(-0.5, 0.5, fbm(vec3(q / 110.0, 91.0), 3));
        float catchPeak = smoothstep(0.2, 0.75, h);
        D += uPencilColor * line * pressure * catchPeak * uPencil * pencilKeep;
      }

      // 7. paper: warm white with tooth relief lit from the top left (also seen through the paint)
      float hx = wc_paper(q + vec2(1.0, 0.0)), hy = wc_paper(q + vec2(0.0, 1.0));
      vec3 n = normalize(vec3((h - hx) * 2.2, (h - hy) * 2.2, 1.0));
      vec3 L = normalize(vec3(-0.55, 0.6, 0.6));
      float relief = dot(n, L) / L.z;
      vec3 paper = uPaperColor * (1.0 + 0.02 * fbm(vec3(q / 320.0, 107.0), 3) - 0.035 * uPaper * (0.5 - h));
      vec3 col = paper * exp(-max(D, 0.0)) * mix(1.0, relief, 0.45 * uPaper);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// ------------------------------------------------------------------ normals and depth for the pencil

export const NORMAL_DEPTH = {
  vertexShader: /* glsl */ `
    varying vec3 vN; varying float vZ;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vZ = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vN; varying float vZ;
    void main() { gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, clamp(vZ / 100.0, 0.0, 1.0)); }
  `,
};

// ------------------------------------------------------------------ the paint material (patched MeshLambertMaterial)

export const PAINT_VERTEX_HEAD = 'varying vec3 vWcWorld;\n';
export const PAINT_VERTEX_WORLD = /* glsl */ `
#include <worldpos_vertex>
{
  vec4 wcP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wcP = instanceMatrix * wcP;
  #endif
  vWcWorld = (modelMatrix * wcP).xyz;
}
`;
export const PAINT_FRAGMENT_HEAD = /* glsl */ `
varying vec3 vWcWorld;
uniform vec3 uPaint, uShadowTint;
uniform float uGlaze, uHighlight, uGranulation, uReveal, uSpread, uSeed, uModel, uGlints, uSnow, uGlow, uReserve;
uniform vec3 uFrom;
${GLSL_NOISE}
`;
// Replaces <opaque_fragment>. The material is white and the sun has intensity PI, so the Lambert result is
// "how much light reaches this point" (N·L × cast shadow) in 0..1. That amount picks between the wash and the wash
// with a shadow glaze over it; a near-full amount lifts the pigment back to paper (a reserved highlight).
export const PAINT_FRAGMENT_BODY = /* glsl */ `
float lit = clamp(dot(outgoingLight, vec3(0.3333)), 0.0, 1.0);
vec3 wp = vWcWorld + uSeed * 13.1;
float litN = lit + 0.16 * fbm(wp * 1.6, 3);
float shade = 1.0 - smoothstep(0.14, 0.32, litN);
float hi = smoothstep(0.66, 0.96, litN) * uHighlight;
// how far the wash has spread from its seed point (a fractal front), and the pigment pooling at the wet front
float rr = distance(vWcWorld, uFrom) + fbm(wp * (2.4 / uSpread) + 3.0, 4) * 0.42 * uSpread;
float front = uReveal * uSpread * 1.5;
if (uReveal <= 0.0 || rr > front) {
  if (uReserve < 0.5) discard;                       // not painted yet: see what is behind ...
  gl_FragColor = vec4(1.0);                          // ... or keep the paper reserved
} else {
  float wet = smoothstep(front - 0.22 * uSpread, front, rr) * (1.0 - smoothstep(0.8, 1.0, uReveal));
  float flow = fbm(vec3(wp.xy * 0.8 + wp.z * 0.5, (1.0 - uReveal) * 1.8 + 5.0), 3);
  vec3 dBase = -log(clamp(uPaint, 0.003, 1.0));
  vec3 dGlaze = -log(clamp(uShadowTint, 0.003, 1.0)) * uGlaze;
  vec3 d = dBase * (1.0 - hi) * (1.0 + 0.22 * flow + uModel * (0.55 - lit)) + dGlaze * shade;
  d *= 1.0 + 0.7 * wet;
  // glints: short dashes of paper left unpainted (water)
  if (uGlints > 0.0) d *= 1.0 - uGlints * smoothstep(0.42, 0.6, vnoise(vec3(vWcWorld.x * 1.2, vWcWorld.z * 8.0, uSeed)));
  // snow: pigment lifted from the faces that look up, in patches that grow with uSnow
  if (uSnow > 0.0) {
    float up = inverseTransformDirection(normal, viewMatrix).y;
    float patchN = fbm(wp * 2.2 + 7.0, 3) * 0.6 + 0.5;
    d *= 1.0 - 0.94 * smoothstep(patchN - 0.08, patchN + 0.08, uSnow * 1.3 - 0.12) * smoothstep(0.2, 0.5, up);
  }
  // alpha: 1 - granulation, or 2 + 2 × glow for lamplight (read by the pass)
  gl_FragColor = vec4(exp(-max(d, 0.0)), uGlow > 0.0 ? 2.0 + 2.0 * uGlow : 1.0 - uGranulation);
}
`;

// ------------------------------------------------------------------ the 2D wash (a full-frame quad behind the scene)

export const WASH = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCols[4], uCols2[4], uCloudColor;
    uniform int uCount, uCount2;
    uniform vec2 uFrom2;
    uniform float uReveal2, uSoft2, uCloudBleed, uSplatter, uOver;
    uniform vec4 uArea;            // x0, y0, x1, y1 (uv, y up)
    uniform vec2 uFrom, uRes;
    uniform float uUnit, uReveal, uEdge, uClouds, uGranulation, uVariation, uSeed;
    varying vec2 vUv;
    ${GLSL_NOISE}
    // Density along the stops. Between two stops the pigments thin out (as a painter grades one wash into the next,
    // leaving lighter paper between them): mixing two complementary washes evenly would turn the middle grey.
    vec3 gradOf(vec3 cols[4], int count, float t) {
      float x = clamp(t, 0.0, 1.0) * float(count - 1);
      vec3 d = -log(clamp(cols[0], 0.003, 1.0));
      for (int i = 1; i < 4; i++) {
        if (i >= count) break;
        float s = smoothstep(0.0, 1.0, x - float(i - 1));
        if (s <= 0.0) break;
        vec3 next = -log(clamp(cols[i], 0.003, 1.0));
        d = mix(d, next, s) * (1.0 - 1.8 * s * (1.0 - s));
      }
      return d;
    }
    void main() {
      vec2 q = vUv * uRes / uUnit + uSeed * 53.0;
      vec2 lo = uArea.xy, hi = uArea.zw;
      vec2 dd = min(vUv - lo, hi - vUv) * uRes / uUnit;
      float sd = min(dd.x, dd.y) + (fbm(vec3(q / 90.0, 1.0), 4) * 46.0 + vnoise(vec3(q / 13.0, 3.0)) * 6.0) * uEdge;
      float inside = smoothstep(0.0, 1.5, sd);
      vec2 pq = q - uSeed * 53.0;
      // the bloom: a fractal front spreading from the seed point
      vec2 o = uFrom * uRes / uUnit;
      vec2 a = lo * uRes / uUnit, b = hi * uRes / uUnit;
      float maxR = max(max(length(a - o), length(b - o)), max(length(vec2(a.x, b.y) - o), length(vec2(b.x, a.y) - o)));
      float rr = length(q - uSeed * 53.0 - o) + fbm(vec3(q / 130.0, 5.0), 5) * 0.2 * maxR;
      float front = uReveal * maxR * 1.3;
      // (the fractal offset can make rr negative near the seed: nothing is shown before the wash starts)
      float shown = uReveal <= 0.0 ? 0.0 : uReveal >= 1.0 ? 1.0 : smoothstep(front, front - 1.5, rr);
      float wet = smoothstep(front - 0.07 * maxR, front, rr) * (1.0 - smoothstep(0.8, 1.0, uReveal));
      // colour along the area, top to bottom, with the boundaries between colours drifting like wet paint
      float t = (hi.y - vUv.y) / max(hi.y - lo.y, 0.001) + fbm(vec3(q / 230.0, 9.0), 3) * 0.14 * uVariation;
      vec3 d = gradOf(uCols, uCount, t);
      // a second charge of colour dropped into the wet wash: it spreads from its own point with a soft, wide front
      if (uReveal2 > 0.0) {
        vec2 o2 = uFrom2 * uRes / uUnit;
        float r2 = length(pq - o2) + fbm(vec3(q / 110.0, 21.0), 5) * 0.25 * maxR;
        float f2 = uReveal2 * maxR * 1.4;
        float m2 = smoothstep(f2, f2 - max(uSoft2 * maxR, 2.0), r2);
        d = mix(d, gradOf(uCols2, uCount2, t), m2);
      }
      d *= 1.0 + 0.3 * uVariation * fbm(vec3(q / 160.0, 13.0 + (1.0 - uReveal) * 1.5), 4);
      // clouds: lifted back to the paper, or tinted; uCloudBleed feathers their edges as the wet sky takes them
      float cn = fbm(vec3(q * vec2(1.0, 2.4) / 300.0 + vec2(fbm(vec3(q / 70.0, 23.0), 3) * 0.12 * uCloudBleed, 0.0), 17.0), 5);
      float cl = smoothstep(0.08 - 0.12 * uCloudBleed, 0.42 + 0.06 * uCloudBleed, cn) * uClouds;
      vec3 dc = uCloudColor.r < 0.0 ? vec3(0.0) : -log(clamp(uCloudColor, 0.003, 1.0));
      d = mix(d, dc, cl);
      d *= 1.0 + 0.8 * wet;
      float m = inside * shown;
      // splatter: a few satellite drops around the seed point, there from the first moment
      if (uSplatter > 0.0 && uReveal > 0.0) {
        for (int k = 0; k < 9; k++) {
          float fk = float(k);
          float ang = fk * 2.39996 + ik_hash(vec3(fk, 1.0, uSeed)) * 0.8;
          float dist = (55.0 + 120.0 * (ik_hash(vec3(fk, 2.0, uSeed)) * 0.5 + 0.5)) * uSplatter;
          float rad = (4.0 + 7.0 * (ik_hash(vec3(fk, 3.0, uSeed)) * 0.5 + 0.5)) * min(uReveal * 6.0, 1.0);
          vec2 c = o + vec2(cos(ang), sin(ang)) * dist;
          float dd2 = length(pq - c) + vnoise(vec3(q / 4.0, fk)) * 1.5;
          m = max(m, inside * (1.0 - smoothstep(rad - 1.0, rad + 0.5, dd2)));
        }
      }
      gl_FragColor = vec4(exp(-d * m), uOver > 0.5 ? 1.0 : 1.0 - uGranulation * m);
    }
  `,
};

// ------------------------------------------------------------------ birds: one-stroke "v"s on a full-frame quad

export const BIRDS = {
  vertexShader: WASH.vertexShader,
  fragmentShader: /* glsl */ `
    uniform vec4 uBirds[8];        // x, y (uv), span (reference px), wing beat (-1 down .. 1 up)
    uniform int uCount;
    uniform vec3 uInk;             // density of the stroke
    uniform vec2 uRes;
    uniform float uUnit;
    varying vec2 vUv;
    float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h) - mix(ra, rb, h);
    }
    void main() {
      vec2 q = vUv * uRes / uUnit;
      float m = 0.0;
      for (int i = 0; i < 8; i++) {
        if (i >= uCount) break;
        vec4 b = uBirds[i];
        float s = b.z * 0.5, k = b.w;
        vec2 p = q - b.xy * uRes / uUnit;
        p.x = abs(p.x);                                   // two mirrored wings
        vec2 mid = vec2(0.42 * s, s * (0.24 + 0.2 * k)), tip = vec2(s, s * (0.08 + 0.46 * k));
        float d = min(seg(p, vec2(0.0), mid, 0.085 * s, 0.055 * s), seg(p, mid, tip, 0.055 * s, 0.012 * s));
        m = max(m, 1.0 - smoothstep(-0.6, 0.6, d));
      }
      gl_FragColor = vec4(exp(-uInk * m), 1.0);
    }
  `,
};

// ------------------------------------------------------------------ smoke: a soft grey plume on a camera-facing quad

export const SMOKE = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime, uAmount, uSeed, uDrift;
    uniform vec3 uInk;
    varying vec2 vUv;
    ${GLSL_NOISE}
    void main() {
      float y = vUv.y, x = vUv.x - 0.5;
      float cx = sin(y * 4.0 - uTime * 0.9 + uSeed) * 0.07 * y + y * y * uDrift;
      float w = 0.05 + 0.26 * y;
      float wob = fbm(vec3(x * 4.0, y * 5.0 - uTime * 0.6, uSeed), 3) * 0.09;
      float body = 1.0 - smoothstep(w * 0.3, w, abs(x - cx) + wob);
      float puffs = 0.55 + 0.55 * fbm(vec3(x * 5.0, y * 6.0 - uTime * 1.1, uSeed + 3.0), 4);
      float top = 1.0 - smoothstep(0.5, 1.0, y);
      float rise = smoothstep(uAmount * 1.2, uAmount * 1.2 - 0.18, y);
      float m = clamp(body * puffs * top * rise, 0.0, 1.0);
      gl_FragColor = vec4(exp(-uInk * m), 1.0);
    }
  `,
};

// ------------------------------------------------------------------ the sheet on a table (after the watercolor pass)

// The painted frame becomes a sheet lying on a table painted in the same style; zoom 1 = the sheet fills the frame.
// Table coordinates: reference pixels of the sheet, origin at its centre, y up. Everything on the table (wood, jar,
// brush, the shadows and a falling drop) has its paper grain in table coordinates, so it moves with the zoom.
export const TABLE_PASS = {
  uniforms: {
    tDiffuse: {value: null}, uRes: {value: null}, uUnit: {value: 1}, uZoom: {value: 1}, uCenter: {value: null},
    uSheet: {value: null}, uBoil: {value: 0}, uSeed: {value: 0}, uPaperColor: {value: null}, uTableOn: {value: 1},
    uWood: {value: null}, uWood2: {value: null}, uShadowD: {value: null}, uWater: {value: null}, uHandle: {value: null},
    uBristle: {value: null}, uJar: {value: null}, uBrush: {value: null}, uDrop: {value: null}, uDropD: {value: null},
    uDropWater: {value: 0},
  },
  vertexShader: WATERCOLOR_PASS.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes, uCenter, uSheet;
    uniform float uUnit, uZoom, uBoil, uSeed, uTableOn, uDropWater;
    uniform vec3 uPaperColor, uWood, uWood2, uShadowD, uWater, uHandle, uBristle, uDropD, uJar;
    uniform vec4 uBrush, uDrop;
    varying vec2 vUv;
    ${GLSL_NOISE}
    ${GLSL_PAPER}
    float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
    float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h) - mix(ra, rb, h);
    }
    float inside(float sd) { return 1.0 - smoothstep(-0.8, 0.8, sd); }
    float rim(float sd) { return exp(min(sd, 0.0) / 6.0); }           // 1 on the border, fading inwards
    vec3 sheetAt(vec2 uv) {
      float px = 1.0 / uZoom;                                         // sheet texels under one output pixel
      if (px <= 1.001) return texture2D(tDiffuse, uv).rgb;
      vec3 s = vec3(0.0);
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++)
        s += texture2D(tDiffuse, uv + (vec2(float(i), float(j)) + 0.5 - 2.0) * 0.25 * px / uRes).rgb;
      return s / 16.0;
    }
    // the brush: handle, ferrule and bristles along a -> b, as a density layer
    vec3 brushD(vec2 p, vec2 a, vec2 b, out float m) {
      float L = length(b - a);
      vec2 f0 = mix(a, b, 0.6), f1 = mix(a, b, 0.72);
      float dh = seg(p, a, f0, 0.026 * L, 0.03 * L);
      float df = seg(p, f0, f1, 0.034 * L, 0.034 * L);
      float db = seg(p, f1, b, 0.034 * L, 0.002 * L);
      m = inside(min(dh, min(df, db)));
      float tip = clamp(dot(p - f1, b - f1) / dot(b - f1, b - f1), 0.0, 1.0);
      vec3 d = dh < min(df, db) ? uHandle * (1.0 + 0.9 * rim(dh)) * (1.0 - 0.7 * smoothstep(0.006 * L, 0.0, abs(seg(p, a, f0, 0.0, 0.0) - 0.012 * L)))
             : df < db ? vec3(0.55, 0.5, 0.45) * (0.6 + 0.9 * rim(df)) * (1.0 - 0.8 * smoothstep(0.012 * L, 0.0, abs(seg(p, f0, f1, 0.0, 0.0) - 0.012 * L)))
             : mix(uBristle, vec3(1.6, 0.9, 0.35), smoothstep(0.55, 0.9, tip)) * (1.0 + 0.6 * rim(db));
      return d;
    }
    void main() {
      vec2 p = vUv * uRes / uUnit, fc = uRes / uUnit * 0.5;
      vec2 T = uCenter + (p - fc) / uZoom;
      float away = 1.0 - smoothstep(0.995, 1.0, uZoom);             // no table hand-wobble at zoom 1
      vec2 wob = vec2(vnoise(vec3(T / 70.0, 3.0 + uBoil * 1.37)), vnoise(vec3(T / 70.0, 5.0 + uBoil * 1.37))) * 2.0
               + vec2(fbm(vec3(T / 220.0, 7.0), 3), fbm(vec3(T / 220.0, 9.0), 3)) * 4.0;
      vec2 Tw = T + wob * away;
      vec2 halfS = uSheet * 0.5;
      vec2 Q = T + uSeed * 31.0;
      float h = wc_paper(Q);
      vec3 col;
      if (uTableOn > 0.5 && sdBox(Tw, halfS) > 0.0) {
        // wood: planks of warm washes, grain along them, darker seams; the paper of this painting under it all
        float plank = floor((Tw.x + 4000.0) / 320.0), px = fract((Tw.x + 4000.0) / 320.0);
        // broad washes along each plank, a few soft grain strokes, darker seams
        float grain = fbm(vec3(Tw.x / 45.0, Tw.y / 700.0, plank * 3.1), 4);
        float strokes = smoothstep(0.25, 0.6, fbm(vec3(Tw.x / 9.0, Tw.y / 900.0, plank * 7.3), 3));
        vec3 D = mix(uWood, uWood2, 0.5 + 0.5 * ik_hash(vec3(plank, 1.0, 2.0)))
               * (1.0 + 0.22 * grain + 0.25 * fbm(vec3(Tw / 520.0, plank), 3) + 0.35 * strokes);
        D *= 1.0 + 1.2 * (1.0 - smoothstep(0.0, 0.012, min(px, 1.0 - px)));
        // shadows: the sheet, the jar and the brush lie on the wood
        D += uShadowD * 0.75 * (1.0 - smoothstep(-12.0, 46.0, sdBox(T - vec2(20.0, -28.0), halfS)));
        D += uShadowD * 0.8 * (1.0 - smoothstep(-20.0, 40.0, length(T - uJar.xy - vec2(26.0, -36.0)) - uJar.z));
        D += uShadowD * 0.6 * (1.0 - smoothstep(-8.0, 22.0, seg(T, uBrush.xy + vec2(16.0, -22.0), uBrush.zw + vec2(16.0, -22.0), 30.0, 4.0)));
        D *= 1.0 + 0.7 * (0.5 - h) + 0.2 * vnoise(vec3(Q / 1.7, 5.0));
        float hx = wc_paper(Q + vec2(1.0, 0.0)), hy = wc_paper(Q + vec2(0.0, 1.0));
        vec3 n = normalize(vec3((h - hx) * 2.2, (h - hy) * 2.2, 1.0));
        col = uPaperColor * exp(-max(D, 0.0)) * mix(1.0, dot(n, normalize(vec3(-0.55, 0.6, 0.6))) / 0.5774, 0.4);
      } else {
        col = sheetAt(T / uSheet + 0.5);
      }
      if (uTableOn > 0.5) {
        // the water jar seen from above: glass ring, rinse water clouded with pigment, a reserved crescent of light
        vec2 jp = Tw - uJar.xy;
        float r = length(jp) - uJar.z;
        if (r < 2.0) {
          float wall = uJar.z * 0.09;
          float glass = inside(r) * (1.0 - inside(r + wall));
          float water = inside(r + wall);
          vec3 swirl = vec3(0.04, 0.12, 0.38) * smoothstep(0.05, 0.45, fbm(vec3(Tw / 70.0, 9.0), 4))
                     + vec3(0.3, 0.12, 0.03) * smoothstep(0.15, 0.55, fbm(vec3(Tw / 55.0, 13.0), 4));
          vec3 D = vec3(0.16, 0.13, 0.1) * glass * (1.0 + 2.0 * rim(r) + 1.5 * rim(r + wall))
                 + (uWater * (1.0 + 0.3 * fbm(vec3(Tw / 40.0, 2.0), 3)) + swirl) * water * (1.0 + 1.2 * rim(r + wall));
          float ang = dot(normalize(jp), normalize(vec2(-1.0, 1.0)));
          float hl = inside(abs(length(jp) - uJar.z * 0.8) - uJar.z * 0.045) * smoothstep(0.55, 0.9, ang);
          D *= 1.0 - 0.95 * hl;
          D *= 1.0 + 0.5 * (0.5 - h);
          col = mix(col, uPaperColor * exp(-D), inside(r));
        }
        float bm;
        vec3 bd = brushD(Tw, uBrush.xy, uBrush.zw, bm);
        if (bm > 0.0) col = mix(col, uPaperColor * exp(-bd * (1.0 + 0.5 * (0.5 - h))), bm);
      }
      // a falling drop: it shrinks onto its landing point, its shadow gathers under it, and it is gone at 1
      if (uDrop.z >= 0.0 && uDrop.z < 1.0) {
        float f = uDrop.z, r = uDrop.w;
        vec2 c = uDrop.xy + vec2(0.0, 320.0 * (1.0 - f * f));
        float sd = min(length(Tw - c) - r, seg(Tw, c, c + vec2(0.0, r * (1.4 + 1.6 * f)), r * 0.95, 0.0));
        float sh = (1.0 - smoothstep(-r * 0.3, r * 0.3, length(Tw - uDrop.xy) - r * (1.4 - 0.6 * f))) * f;
        vec3 D = uShadowD * 0.35 * sh;
        float dm = inside(sd);
        float hl = 1.0 - smoothstep(-1.5, 1.5, length(Tw - c - vec2(-0.32, 0.3) * r) - r * 0.26);
        vec3 dd = uDropWater > 0.5 ? uDropD * (0.25 + 1.6 * rim(sd)) : uDropD * (1.0 + 0.8 * rim(sd));
        D += dd * dm * (1.0 - hl);
        col *= exp(-D);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// ------------------------------------------------------------------ painted text (a quad over the box of the text)

// The text is a mask drawn once on a canvas; the brush writes it line after line, left to right, with a ragged wet
// front; the pass then wobbles it, darkens its edges and granulates it like every other wash.
export const PAINTED_TEXT = {
  vertexShader: /* glsl */ `
    uniform vec4 uBox;             // x0, y0, x1, y1 of the box in uv of the frame (y up)
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(mix(uBox.xy, uBox.zw, uv) * 2.0 - 1.0, 0.9999, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tText;
    uniform vec4 uLines[3];        // per line: x0, x1, y0, y1 in uv of the box (y up)
    uniform int uCount;
    uniform vec3 uInk;             // density of the pigment
    uniform vec2 uSize;            // box size in reference px
    uniform float uReveal, uSeed, uCrisp;
    varying vec2 vUv;
    ${GLSL_NOISE}
    void main() {
      float mask = texture2D(tText, vUv).a;
      if (mask <= 0.002) { gl_FragColor = vec4(1.0); return; }
      vec2 q = vUv * uSize + uSeed * 41.0;
      // which line this pixel belongs to, and how far the brush has got along it
      float shown = 0.0, wet = 0.0;
      float n = float(uCount);
      for (int i = 0; i < 3; i++) {
        if (i >= uCount) break;
        vec4 L = uLines[i];
        float h = L.w - L.z;
        if (vUv.y < L.z - h * 0.35 || vUv.y > L.w + h * 0.35) continue;
        float local = clamp(uReveal * n - float(i), 0.0, 1.0);
        float pad = 0.06;
        float fx = mix(L.x - pad, L.y + pad, local);
        float x = vUv.x + (fbm(vec3(q / 26.0, 3.0), 3) * 0.5 + (vUv.y - L.z) / max(h, 0.001) * 0.3) * 50.0 / uSize.x;
        shown = max(shown, local >= 1.0 ? 1.0 : smoothstep(fx + 4.0 / uSize.x, fx - 4.0 / uSize.x, x));
        wet = max(wet, smoothstep(fx - 70.0 / uSize.x, fx, x) * (1.0 - smoothstep(0.85, 1.0, local)));
      }
      float m = mask * shown;
      float pool = 1.0 + 0.28 * fbm(vec3(q / 40.0, 7.0), 3) + 0.5 * wet;
      float a = 1.0 - 0.35 * m;
      // crisp: a negative alpha tells the pass to keep the wet-in-wet bleeding out of this text
      gl_FragColor = vec4(exp(-uInk * pool * m), uCrisp > 0.5 && m > 0.002 ? -a : a);
    }
  `,
};

// ------------------------------------------------------------------ a painted picture (a logo, a product photo)

// The picture is a colour (over white) and a mask drawn once on canvases (picture.js). The same quad is drawn twice:
// first as the reserve (uReserve 1: paper laid over what is there: the picture's own shape and a thin rim, plus a lifted
// area of uHalo px round it, or for a photo the vignette, fading as the paint does), then as the paint, multiplied over it: the picture's
// densities laid in as a light first wash and then its details (or written left to right with a wet front: uSweep), with
// pigment pooled at its edges, a pale picture left as paper in a patch of ground colour, the scene's light and shadow,
// and a pencil sketch under it all. The pass then wobbles, edges and granulates it like every other wash.
// The paper kept round a photo painted as a vignette (the paint and its pencil eraser use it). shape: 0 at the middle of
// the picture, 1 on its rounded rectangle grown by grow px. paperKept: 1 inside a border that wanders in wide waves, as
// when a wash is painted round a shape, leaving a strip of paper of changing width round the photo, which fades out in it.
const GLSL_VIGNETTE = /* glsl */ `
  float shape(vec2 p, vec2 r0, vec2 r1, float grow) {
    vec2 d = abs(p - (r0 + r1) * 0.5) / ((r1 - r0) * 0.5 + grow);
    return pow(pow(d.x, 4.0) + pow(d.y, 4.0), 0.25);
  }
  float paperKept(vec2 p, vec2 q, vec2 r0, vec2 r1) {
    return 1.0 - smoothstep(0.99, 1.01, shape(p, r0, r1, 12.0) + fbm(vec3(q / 90.0, 39.0), 3) * 0.08);
  }
`;

export const PAINTED_IMAGE = {
  vertexShader: PAINTED_TEXT.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor, tMask;
    uniform vec2 uSize;            // the quad in px
    uniform vec2 uTexel;           // one texel in uv of the quad
    uniform vec4 uRect;            // the picture inside the quad: x0, y0, x1, y1 (uv of the quad, y up)
    uniform vec2 uFrom;            // where the paint blooms from (uv of the picture, y up)
    uniform float uReach;          // px at which the mask's green reaches 0 (distance from the picture)
    uniform float uHalo, uLift;    // the lifted area round the picture: its size (px) and how much paint it lifts
    uniform float uReveal, uSketch, uSweep, uSeed, uStrength, uGran, uCrisp, uVignette, uWhites, uLight, uShadow, uPencil;
    uniform float uReserve;        // 1: this draw is the reserve (paper), 0: the paint
    uniform vec3 uGround, uShade, uGraphite;     // densities: the patch round a pale picture, shadows, pencil
    varying vec2 vUv;
    ${GLSL_NOISE}
    float lum3(vec3 d) { return (d.r + d.g + d.b) / 3.0; }
    vec3 dens(vec3 c) { return -log(clamp(c, 0.002, 1.0)); }

    // How far the paint has got: x = 1 behind its front, y = wet (just behind it). lead (px) moves the front ahead.
    vec2 arrived(vec2 p, vec2 q, float progress, float lead) {
      if (progress <= 0.0) return vec2(0.0);
      if (progress >= 1.0) return vec2(1.0, 0.0);
      float drying = 1.0 - smoothstep(0.8, 1.0, progress);
      if (uSweep > 0.5) {
        float x = p.x + (fbm(vec3(q / 28.0, 3.0), 3) * 0.6 + (p.y / uSize.y - 0.5) * 0.5) * 60.0;
        float f = mix(-90.0, uSize.x + 90.0, progress) + lead;
        return vec2(smoothstep(f + 5.0, f - 5.0, x), smoothstep(f - 80.0, f, x) * drying);
      }
      vec2 o = mix(uRect.xy, uRect.zw, uFrom) * uSize;
      float maxR = max(max(length(o), length(uSize - o)), max(length(vec2(o.x, uSize.y - o.y)), length(vec2(uSize.x - o.x, o.y))));
      float r = length(p - o) + fbm(vec3(q / 60.0, 5.0), 4) * 0.2 * maxR;
      float f = progress * maxR * 1.25 + lead;
      return vec2(smoothstep(f, f - 8.0, r), smoothstep(f - 0.12 * maxR, f, r) * drying);
    }

    ${GLSL_VIGNETTE}
    // a photo painted as a vignette fades out over its outer third, frayed like the end of brush strokes, inside the
    // paper kept for it
    float vignette(vec2 p, vec2 q, vec2 r0, vec2 r1) {
      float n = fbm(vec3(q / 70.0, 31.0), 4) * 0.1 + fbm(vec3(q / 18.0, 33.0), 3) * 0.05 + vnoise(vec3(q / 5.0, 35.0)) * 0.012;
      return 1.0 - smoothstep(0.62, 0.9, shape(p, r0, r1, 0.0) + n);
    }

    void main() {
      vec2 p = vUv * uSize, q = p + uSeed * 41.0;
      vec4 mk = texture2D(tMask, vUv);
      float a = mk.r;
      vec2 r0 = uRect.xy * uSize, r1 = uRect.zw * uSize;
      // a bloom lays its first wash fast and its details after it; a sweep is one stroke
      float first = uSweep > 0.5 ? uReveal : min(uReveal * 1.6, 1.0);
      // distance to the picture: a thin rim of paper is kept round it (as masking fluid leaves), and the area of uHalo
      // px round it, with a soft wandering edge, is lifted (or, round a pale picture, painted with the ground colour)
      float dist = (1.0 - mk.g) * uReach;
      float rim = 1.0 - smoothstep(2.0, 3.5, dist + vnoise(vec3(q / 5.0, 15.0)) * 0.8);
      float area = uHalo > 0.0
        ? 1.0 - smoothstep(-6.0, 6.0, dist - uHalo - fbm(vec3(q / 34.0, 13.0), 3) * 0.45 * uHalo) : 0.0;
      if (uReserve > 0.5) {
        float cover = uVignette > 0.5 ? paperKept(p, q, r0, r1)
          : max(rim, area * (uLight > 0.5 ? 1.0 : uLift));
        cover *= arrived(p, q, first, 40.0).x;
        if (cover <= 0.002) discard;
        gl_FragColor = vec4(1.0, 1.0, 1.0, cover);
        return;
      }
      float fade = uVignette > 0.5 ? vignette(p, q, r0, r1) : 1.0;
      vec2 now = arrived(p, q, first, 0.0);
      vec3 D = dens(texture2D(tColor, vUv).rgb);
      if (uSweep < 0.5) {
        // under the details, a light wash of the main colours (the blurred picture)
        vec3 Dw = dens(texture2D(tColor, vUv, 3.0).rgb) * 0.6;
        D = mix(Dw, D, arrived(p, q, (uReveal - 0.3) / 0.7, 0.0).x);
      }
      // a product's whites are left as paper, and watercolour never gets as dark as a photo's blacks
      if (uWhites > 0.5) D = 3.0 * (1.0 - exp(-D * smoothstep(0.03, 0.12, lum3(D)) / 3.0));
      // pigment pools where a wash dries at the edges of the shapes (not at the soft border of a vignette); and it is
      // never even inside a wash
      float pool = uVignette > 0.5 ? 0.0 : pow(1.0 - mk.b, 2.0);
      D *= (1.0 + 0.55 * pool * (0.7 + 0.6 * vnoise(vec3(q / 16.0, 35.0)))) * (1.0 + 0.2 * fbm(vec3(q / 45.0, 37.0), 3));
      D *= fade * uStrength * now.x;
      float pic = a * fade * now.x;
      float ground = uLight * area * (1.0 - a * fade) * now.x;
      D += uGround * ground;
      // a light glaze of the ground colour over a vignette ties the photo to the palette of the painting
      if (uVignette > 0.5) D += uGround * 0.1 * fade * now.x;
      D *= 1.0 + 0.45 * now.y;
      // the scene's light: a glaze over the side away from the sun, and a shadow on the ground at its foot (a vignette
      // keeps the light of its photo)
      if (uShadow > 0.0 && uVignette < 0.5) {
        float w = r1.x - r0.x, h = r1.y - r0.y;
        D += uShade * 0.3 * uShadow * (1.0 - smoothstep(0.0, 0.6, (p.x - r0.x) / w)) * pic;
        vec2 e = (p - vec2(r0.x + w * 0.4, r0.y + h * 0.01)) / vec2(w * 0.5, max(h * 0.06, 8.0));
        float onGround = 1.0 - smoothstep(0.5, 1.0, length(e) + fbm(vec3(q / 18.0, 17.0), 3) * 0.2);
        D += uShade * 0.8 * uShadow * onGround * (1.0 - a * fade) * now.x;
      }
      // the pencil sketch drawn first: the outline and the main changes of tone, with a slight tremor
      if (uPencil > 0.0 && uSketch > 0.0) {
        vec2 j = vec2(vnoise(vec3(q / 40.0, 21.0)), vnoise(vec3(q / 40.0, 23.0))) * 1.2 * uTexel;
        vec2 ox = vec2(uTexel.x * 1.5, 0.0), oy = vec2(0.0, uTexel.y * 1.5);
        float ax = texture2D(tMask, vUv + j + ox).r - texture2D(tMask, vUv + j - ox).r;
        float ay = texture2D(tMask, vUv + j + oy).r - texture2D(tMask, vUv + j - oy).r;
        float lx = lum3(texture2D(tColor, vUv + j + ox).rgb - texture2D(tColor, vUv + j - ox).rgb);
        float ly = lum3(texture2D(tColor, vUv + j + oy).rgb - texture2D(tColor, vUv + j - oy).rgb);
        float edge = smoothstep(0.3, 0.75, (length(vec2(ax, ay)) + 0.9 * length(vec2(lx, ly))) * fade);
        D += uGraphite * uPencil * edge * arrived(p, q, uSketch, 0.0).x * (0.6 + 0.4 * vnoise(vec3(q / 9.0, 25.0)));
      }
      if (max(D.r, max(D.g, D.b)) <= 0.0005) discard;
      float m = clamp(pic + ground, 0.0, 1.0);
      float al = 1.0 - uGran * m;
      // crisp: a negative alpha keeps the wet-in-wet bleeding out of it (a logo stays legible)
      gl_FragColor = vec4(exp(-D), uCrisp > 0.5 && m > 0.002 ? -al : al);
    }
  `,
  // drawn into the normals and depth of the pencil pass: a flat card in front of the scene where the picture is (a
  // vignette: the paper kept for it), so the pencil lines of what it covers go and its outline is drawn
  eraser: /* glsl */ `
    uniform sampler2D tMask;
    uniform vec2 uSize;
    uniform vec4 uRect;
    uniform float uVignette, uSeed;
    varying vec2 vUv;
    ${GLSL_NOISE}
    ${GLSL_VIGNETTE}
    void main() {
      vec2 p = vUv * uSize;
      float on = uVignette > 0.5 ? paperKept(p, p + uSeed * 41.0, uRect.xy * uSize, uRect.zw * uSize) : texture2D(tMask, vUv).r;
      if (on < 0.35) discard;
      gl_FragColor = vec4(0.5, 0.5, 1.0, 0.2);
    }
  `,
};

// ------------------------------------------------------------------ the margin as a paper cover (texts stay over it)

// Clean paper laid over the scene outside the margin, with the same ragged border the pass draws, before the texts.
export const MARGIN_COVER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 uRes;
    uniform float uUnit, uSeed;
    uniform vec4 uMargin;          // left, top, right, bottom as fractions of the frame
    varying vec2 vUv;
    ${GLSL_NOISE}
    void main() {
      vec2 q = vUv * uRes / uUnit + uSeed * 97.0;
      vec2 lo = vec2(uMargin.x, uMargin.w), hi = vec2(1.0 - uMargin.z, 1.0 - uMargin.y);
      vec2 dd = min(vUv - lo, hi - vUv) * uRes / uUnit;
      float sd = min(dd.x, dd.y) + fbm(vec3(q / 75.0, 101.0), 4) * 34.0 + vnoise(vec3(q / 11.0, 103.0)) * 5.0;
      // an anti-aliased border (the paper is blended in over 1.5 px): a hard threshold would flip single pixels
      float cover = 1.0 - smoothstep(0.0, 1.5, sd);
      if (cover <= 0.0) discard;
      gl_FragColor = vec4(1.0, 1.0, 1.0, cover);
    }
  `,
};
