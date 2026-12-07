// The clay set: a full-frame <ThreeCanvas> with a wooden table, a painted sky backdrop, warm soft light with a cool
// bounce, soft shadows, and the photographic finish (macro depth of field, warm grade, vignette, film grain).
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'invokard-studio';
import {ThreeCanvas} from 'invokard-studio/three';
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {canvasTexture, seeded, usePostProcessing} from '../shared.js';
import {look, woodMaterial} from './material.js';

// ------------------------------------------------------------------ the set

const skyTexture = ([top, horizon]) => canvasTexture(`clay-sky:${top}:${horizon}`, 256, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, top);
  gr.addColorStop(0.62, top);
  gr.addColorStop(0.9, horizon);
  gr.addColorStop(1, horizon);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  // soft painted clouds
  const rnd = seeded('clay-sky-clouds');
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w, y = h * (0.12 + rnd() * 0.45), r = 30 + rnd() * 50;
    const c = g.createRadialGradient(x, y, 0, x, y, r);
    c.addColorStop(0, 'rgba(255,255,255,0.45)');
    c.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = c;
    g.save(); g.translate(x, y); g.scale(1.8, 0.7); g.translate(-x, -y);
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }
});

// The tabletop and a curved paper backdrop all around it (the camera can turn anywhere).
// table: the wood colour (look.woods.light for a pale table); plank: plank width in world units.
export function ClaySet({floor = 0, table = look.table, plank = 1.6, backdrop = look.backdrop, radius = 12, height = 18}) {
  const wood = useMemo(() => woodMaterial({color: table, plank}), [table, plank]);
  useLayoutEffect(() => () => wood.dispose(), [wood]);
  const sweep = useMemo(() => {
    const cove = 4, pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI / 2;
      pts.push(new THREE.Vector2(radius + cove * Math.sin(a), cove * (1 - Math.cos(a)) + 0.004));
    }
    for (let y = cove + 1; y <= height; y += 1) pts.push(new THREE.Vector2(radius + cove, y));
    return new THREE.LatheGeometry(pts, 96);
  }, [radius, height]);
  useLayoutEffect(() => () => sweep.dispose(), [sweep]);
  return (
    <group position={[0, floor, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={wood} receiveShadow>
        <circleGeometry args={[radius + 0.5, 96]} />
      </mesh>
      <mesh geometry={sweep}>
        <meshStandardMaterial map={skyTexture(backdrop)} roughness={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------ light

const environments = new WeakMap();

function ClayLights({area, floor, main = 4.5, fill = 0.4, rim = 1.8, environment = 0.3}) {
  const sun = useRef();
  const {gl, scene} = useThree();
  useLayoutEffect(() => {
    let env = environments.get(gl);
    if (!env) {
      const pm = new THREE.PMREMGenerator(gl);
      env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
      environments.set(gl, env);
    }
    scene.environment = env;
    scene.environmentIntensity = environment;
  }, [gl, scene, environment]);
  useLayoutEffect(() => {
    const l = sun.current;
    const c = l.shadow.camera;
    c.left = -area; c.right = area; c.top = area; c.bottom = -area; c.near = 0.5; c.far = 60;
    c.updateProjectionMatrix();
    l.target.position.set(0, floor, 0);
    l.target.updateMatrixWorld();
  }, [area, floor]);
  return (
    <>
      {/* key: a big warm softbox high on the left */}
      <directionalLight ref={sun} color="#ffd9ae" intensity={main} position={[-10, 10, 5]} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={7} />
      {/* fill: cool sky from above, warm bounce from the wooden table below */}
      <hemisphereLight args={['#bfd2ff', '#d9a06c', fill]} />
      {/* rim: cool light from behind, to separate the silhouettes from the backdrop */}
      <directionalLight color="#d3e2ff" intensity={rim} position={[3, 7, -10]} />
    </>
  );
}

// ------------------------------------------------------------------ the finish

// Depth of field gathered from a depth pre-pass: every pixel averages the samples whose blur circle reaches it.
// A sample behind the pixel may not spread over it (sharp edges of things in focus stay sharp); bright samples weigh
// a little more, so highlights open into round bokeh.
class ClayDofPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.depth = new THREE.WebGLRenderTarget(1, 1, {depthTexture: new THREE.DepthTexture(1, 1)});
    this.depthMaterial = new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide});
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: {value: null}, tDepth: {value: null}, uTexel: {value: new THREE.Vector2()},
        uNear: {value: 0.1}, uFar: {value: 100}, uFocus: {value: 5}, uCoc: {value: 0}, uMaxCoc: {value: 1},
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tColor; uniform sampler2D tDepth;
        uniform vec2 uTexel; uniform float uNear, uFar, uFocus, uCoc, uMaxCoc;
        varying vec2 vUv;
        float depthAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
        float cocAt(float z) { return min(uCoc * abs(1.0 - uFocus / z), uMaxCoc); }
        const int TAPS = 96;
        void main() {
          vec4 base = texture2D(tColor, vUv);
          float z0 = depthAt(vUv);
          float c0 = cocAt(z0);
          float reach = max(c0, uMaxCoc * 0.3);
          float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
          vec3 sum = base.rgb; float wsum = 1.0;
          for (int i = 0; i < TAPS; i++) {
            float fi = float(i) + 0.5;
            float r = reach * sqrt(fi / float(TAPS));
            float a = fi * 2.39996323 + spin;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
            float z = depthAt(uv);
            float c = cocAt(z);
            if (z > z0) c = min(c, c0 * 1.5 + 0.5);
            float w = smoothstep(r - 1.0, r + 1.0, c);
            vec3 s = texture2D(tColor, uv).rgb;
            w *= 1.0 + 0.6 * smoothstep(0.8, 2.0, dot(s, vec3(0.2126, 0.7152, 0.0722)));
            sum += s * w; wsum += w;
          }
          gl_FragColor = vec4(sum / wsum, base.a);
        }`,
    });
    this.quad = new FullScreenQuad(this.material);
  }
  setSize(width, height) {
    this.depth.setSize(width, height);
    this.material.uniforms.uTexel.value.set(1 / width, 1 / height);
    this.height = height;
  }
  render(renderer, writeBuffer, readBuffer) {
    const {scene, camera} = this;
    const u = this.material.uniforms;
    if (u.uCoc.value > 0) {
      const auto = renderer.shadowMap.autoUpdate;
      const background = scene.background, override = scene.overrideMaterial;
      renderer.shadowMap.autoUpdate = false;
      scene.background = null;
      scene.overrideMaterial = this.depthMaterial;
      renderer.setRenderTarget(this.depth);
      renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = override;
      scene.background = background;
      renderer.shadowMap.autoUpdate = auto;
    }
    u.tColor.value = readBuffer.texture;
    u.tDepth.value = this.depth.depthTexture;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() {
    this.depth.dispose();
    this.material.dispose();
    this.depthMaterial.dispose();
    this.quad.dispose();
  }
}

const GRADE = {
  uniforms: {tDiffuse: {value: null}, uFrame: {value: 0}, uGrain: {value: 1}, uVignette: {value: 1},
    uAspect: {value: 1}, uWarmth: {value: 1}},
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uFrame, uGrain, uVignette, uAspect, uWarmth;
    varying vec2 vUv;
    float grainHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * mix(vec3(1.0), vec3(1.04, 1.0, 0.94), uWarmth);
      vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
      col *= 1.0 - 0.35 * uVignette * smoothstep(0.25, 0.85, length(q) * 1.25);
      vec2 o = vec2(mod(uFrame * 37.0, 251.0), mod(uFrame * 91.0, 241.0));
      float g = grainHash(gl_FragCoord.xy + o) + grainHash(gl_FragCoord.xy * 1.7 + o.yx) - 1.0;
      col *= 1.0 + 0.06 * uGrain * g;
      gl_FragColor = vec4(col, c.a);
    }`,
};

function ClayFinish({focus, aperture, grain, vignette, warmth, target}) {
  const frame = useCurrentFrame();
  const params = useRef({});
  params.current = {focus, aperture, grain, vignette, warmth, target, frame};
  const point = useMemo(() => new THREE.Vector3(), []);
  usePostProcessing((composer, {scene, camera}) => {
    const dof = new ClayDofPass(scene, camera);
    const grade = new ShaderPass(GRADE);
    composer.addPass(dof);
    composer.addPass(grade);
    return ({camera: cam, size}) => {
      const p = params.current;
      cam.updateMatrixWorld();
      let distance;
      if (typeof p.focus === 'number') distance = p.focus;
      else {
        point.fromArray(p.focus || p.target).applyMatrix4(cam.matrixWorldInverse);
        distance = Math.max(0.05, -point.z);
      }
      const h = dof.height || size.height;
      dof.material.uniforms.uFocus.value = distance;
      dof.material.uniforms.uCoc.value = p.aperture * 0.03 * h;
      dof.material.uniforms.uMaxCoc.value = Math.max(1, Math.min(0.022 * h, p.aperture * 0.03 * h));
      grade.uniforms.uFrame.value = p.frame;
      grade.uniforms.uGrain.value = p.grain;
      grade.uniforms.uVignette.value = p.vignette;
      grade.uniforms.uWarmth.value = p.warmth;
      grade.uniforms.uAspect.value = size.width / size.height;
    };
  });
  return null;
}

// ------------------------------------------------------------------ the scene

function Rig({position, target, fov, exposure}) {
  const {camera, gl, scene} = useThree();
  useLayoutEffect(() => {
    camera.position.set(...position);
    camera.fov = fov;
    camera.near = 0.1;
    camera.far = 120;
    camera.updateProjectionMatrix();
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    scene.background = new THREE.Color(look.backdrop[0]);
  });
  return null;
}

// A full-frame clay set. camera {position, target, fov (vertical, degrees)}. focus: distance or world point in focus
// (default the camera target). aperture: depth of field (0 sharp, 1 macro, 2 very shallow). floor: height of the table.
// set: false to drop the table and backdrop. table, plank: wood colour and plank width (see ClaySet).
// shadowArea: half size of the region that casts sharp shadows.
// light {main, fill, rim, environment}: intensities. grain, vignette, warmth: 0-1 strengths of the finish.
export function ClayScene({width, height, camera = {}, focus, aperture = look.aperture, floor = 0, set = true,
  table, plank, backdrop, shadowArea = 8, light = {}, exposure = 0.85, grain = 1, vignette = 1, warmth = 1, dpr = 1, children}) {
  const cam = {position: [0, 2.2, 6], target: [0, 0.6, 0], fov: 30, ...camera};
  return (
    <ThreeCanvas width={width} height={height} dpr={dpr} shadows="percentage"
      camera={{fov: cam.fov, near: 0.1, far: 120, position: cam.position}}>
      <Rig position={cam.position} target={cam.target} fov={cam.fov} exposure={exposure} />
      <ClayLights area={shadowArea} floor={floor} {...light} />
      {set && <ClaySet floor={floor} table={table} plank={plank} backdrop={backdrop} />}
      {children}
      <ClayFinish focus={focus} target={cam.target} aperture={aperture} grain={grain} vignette={vignette} warmth={warmth} />
    </ThreeCanvas>
  );
}
