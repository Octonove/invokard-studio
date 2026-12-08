// The night set every neon scene shares: blue-black air, haze, a brick wall, wet asphalt that mirrors the tubes,
// a sodium street lamp, and a post chain of bloom (only what is brighter than 1 glows, by luminance or, at half weight,
// by its brightest channel), vignette and fine grain.
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {ThreeCanvas} from 'invokard-studio/three';
import {GLSL_NOISE, usePostProcessing} from '../shared.js';
import {look} from './look.js';
import {asphaltTexture, brickTextures} from './surfaces.js';

// ---------------------------------------------------------------- wet floor
// A Reflector renders the mirrored scene; this shader turns the mirror into wet asphalt: puddles that reflect sharp,
// damp ground that smears reflections into vertical streaks, Fresnel so it reflects more at grazing angles.
// Drawn additively over the lit asphalt (reflection is the specular part, the asphalt the diffuse part).
// Rain: rings spreading from random points (a few per square metre), each repeating a whole number of times per
// uTime loop (0..1), so the ripples of a looping video join up at the cut.
const WET = {
  name: 'NeonWetFloor',
  uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, uWet: {value: 0.9},
    uGloss: {value: 0}, uRain: {value: 0}, uTime: {value: 0}, uCycles: {value: 40}},
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vProj;
    varying vec3 vWorld;
    void main() {
      vProj = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uWet, uGloss, uRain, uTime, uCycles;
    varying vec4 vProj;
    varying vec3 vWorld;
    ${GLSL_NOISE}
    float rh(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 ripples(vec2 p) {                   // xy: how the rings bend the reflection, z: their crests
      vec3 acc = vec3(0.0);
      const float S = 0.24;
      vec2 cell = floor(p / S);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = cell + vec2(float(i), float(j));
        float h = rh(c);
        float t = fract(uTime * floor(uCycles * (0.75 + 0.5 * h)) + h);
        vec2 d = p - (c + vec2(rh(c + 1.7), rh(c + 3.1))) * S;
        float L = length(d), r = t * 0.1;
        float ring = sin((L - r) * 150.0) * exp(-pow((L - r) / 0.014, 2.0)) * (1.0 - t) * (1.0 - t);
        acc += vec3(d / max(L, 1e-4) * ring, abs(ring));
      }
      return acc;
    }
    void main() {
      vec2 p = vWorld.xz;
      float puddle = max(uGloss, smoothstep(0.02, 0.3, fbm(vec3(p * 0.33, 2.0), 4) + 0.06));
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
      vec2 uv = vProj.xy / vProj.w;
      uv += vec2(vnoise(vec3(p * 2.5, 1.0)), vnoise(vec3(p * 2.5, 9.0))) * 0.0015 * (1.0 - 0.8 * puddle);
      vec3 rip = uRain > 0.0 ? ripples(p) * uRain : vec3(0.0);
      uv += rip.xy * 0.006;
      float spread = mix(0.05, 0.004, puddle);
      // taps shifted by a per-pixel offset: the blur turns into fine noise instead of stacked copies
      float jitter = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      vec3 acc = vec3(0.0);
      float wsum = 0.0;
      for (int i = -10; i <= 10; i++) {
        float fi = float(i) + jitter;
        float w = exp(-fi * fi / 36.0);
        acc += texture2D(tDiffuse, uv + vec2(0.0, fi * spread / 10.0)).rgb * w;
        wsum += w;
      }
      acc /= wsum;
      float grit = 0.8 + 0.2 * vnoise(vec3(p * 14.0, 4.0));
      float k = uWet * mix(0.45, 1.0, puddle) * mix(0.6, 1.0, fres) * grit * (1.0 + 0.6 * rip.z);
      gl_FragColor = vec4(acc * k * color, 1.0);
    }`,
};

// A horizontal mirror that reads as wet ground (or, with gloss 1, as wet black acrylic), drawn over what is below it.
// size [width, depth]; rain 0..1 adds ripples that repeat exactly over `loop` frames (default: the composition).
export function WetMirror({size = [80, 80], position = [0, 0, 0], wetness = look.floor.wetness, gloss = 0, rain = 0, loop}) {
  const {size: view, gl} = useThree();
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const pr = gl.getPixelRatio();
  const [w, d] = size;
  const reflector = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(w, d), {shader: WET, color: 0xffffff, multisample: 4,
      textureWidth: Math.round(view.width * pr * 0.6), textureHeight: Math.round(view.height * pr * 0.6)});
    r.material.transparent = true;
    r.material.blending = THREE.AdditiveBlending;
    r.material.depthWrite = false;
    r.rotation.x = -Math.PI / 2;
    return r;
  }, [w, d, view.width, view.height, pr]);
  useLayoutEffect(() => () => reflector.dispose(), [reflector]);
  const period = loop || durationInFrames;
  const u = reflector.material.uniforms;
  u.uWet.value = wetness; u.uGloss.value = gloss; u.uRain.value = rain;
  u.uTime.value = (((frame % period) + period) % period) / period;
  u.uCycles.value = Math.max(1, Math.round((period / fps) * 1.6));
  return <primitive object={reflector} position={[position[0], position[1] + 0.002, position[2]]} />;
}

function WetFloor({y = 0, wetness = look.floor.wetness, size = 80, rain = 0}) {
  const asphalt = useMemo(() => asphaltTexture(size / 2), [size]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={y}>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={asphalt} color="#8d93a0" roughness={0.62} metalness={0} envMapIntensity={0.6} />
      </mesh>
      <WetMirror size={[size, size]} position={[0, y, 0]} wetness={wetness} rain={rain} />
    </group>
  );
}

function BrickWall({size = look.wall.size, z = 0, y = 0, color = '#ffffff'}) {
  const [w, h] = size;
  const maps = useMemo(() => brickTextures(w, h), [w, h]);
  return (
    <mesh position={[0, y + h / 2, z]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={maps.map} color={color} normalMap={maps.normalMap} normalScale={[1.1, 1.1]} roughness={0.88}
        metalness={0} envMapIntensity={0.5} />
    </mesh>
  );
}

// ---------------------------------------------------------------- environment, camera, lights, post

// A dim night environment for reflections on glass and acrylic: blue sky glow, a warm lamp, a cold window.
function nightEnvironment(gl) {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(vec3(0.012, 0.014, 0.02), vec3(0.02, 0.03, 0.06), smoothstep(-0.2, 0.6, h)), 1.0); }',
  }));
  env.add(sky);
  const panel = (w, h, color, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide}));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(1.2, 0.6, new THREE.Color(3.0, 1.7, 0.7), [-5, 6, 4]);
  panel(2.5, 1.5, new THREE.Color(0.25, 0.4, 0.9), [7, 2, 3]);
  panel(4, 0.4, new THREE.Color(0.5, 0.45, 0.4), [0, 8, -2]);
  const pmrem = new THREE.PMREMGenerator(gl);
  const target = pmrem.fromScene(env, 0.03);
  pmrem.dispose();
  return target.texture;
}

const GRAIN = {
  uniforms: {tDiffuse: {value: null}, uFrame: {value: 0}, uGrain: {value: 1}, uVignette: {value: 0.4}, uAspect: {value: 1}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFrame, uGrain, uVignette, uAspect;
    varying vec2 vUv;
    float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
      c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(d) * 1.15);
      vec2 q = floor(gl_FragCoord.xy) + vec2(mod(uFrame * 37.0, 911.0), mod(uFrame * 61.0, 577.0));
      float n = h21(q) + h21(q + 71.3) - 1.0;
      float L = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      // about two output steps of the final 8-bit image, whatever the brightness: dithers the halo, no banding
      c.rgb = max(c.rgb + n * uGrain * 0.022 * pow(L + 0.0006, 0.55), 0.0);
      gl_FragColor = c;
    }`,
};

function Stage({camera, background, fog, exposure, toneMapping, bloom, grain, vignette, street, ambient, environment}) {
  const {gl, scene, camera: cam, size} = useThree();
  const frame = useCurrentFrame();
  const frameRef = useRef(frame);
  frameRef.current = frame;

  const envTex = useMemo(() => nightEnvironment(gl), [gl]);
  useLayoutEffect(() => {
    scene.background = new THREE.Color(background);
    scene.fog = fog ? new THREE.FogExp2(new THREE.Color(fog.color), fog.density) : null;
    scene.environment = envTex;
    scene.environmentIntensity = environment;
    gl.toneMappingExposure = exposure;
    gl.toneMapping = toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  }, [scene, gl, background, fog && fog.color, fog && fog.density, envTex, environment, exposure, toneMapping]);

  useLayoutEffect(() => {                              // the camera is set on every frame (it may move)
    const {position = [0, 1.8, 9], target = [0, 1.8, 0], fov = 40, near = 0.05, far = 200} = camera || {};
    cam.position.set(...position);
    cam.fov = fov; cam.near = near; cam.far = far;
    cam.lookAt(...target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  });

  usePostProcessing((composer, {size: s}) => {
    const pass = new UnrealBloomPass(new THREE.Vector2(s.width, s.height), bloom.strength, bloom.radius, bloom.threshold);
    // the glow close to the glass at full weight, the wide air glow scaled by haze (many tubes otherwise fog the frame)
    pass.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.8, 0.6, 0.4 * bloom.haze, 0.2 * bloom.haze];
    // by luminance alone a pure red or blue tube is too dark to glow: count its brightest channel too, at half weight
    const highPass = pass.materialHighPassFilter;
    highPass.fragmentShader = highPass.fragmentShader.replace('float v = luminance( texel.xyz );',
      'float v = max( luminance( texel.xyz ), 0.5 * max( texel.r, max( texel.g, texel.b ) ) );');
    highPass.needsUpdate = true;
    composer.addPass(pass);
    const finish = new ShaderPass(GRAIN);
    composer.addPass(finish);
    return ({size: now}) => {
      finish.uniforms.uFrame.value = frameRef.current;
      finish.uniforms.uGrain.value = grain;
      finish.uniforms.uVignette.value = vignette;
      finish.uniforms.uAspect.value = now.width / now.height;
    };
  }, [bloom.strength, bloom.radius, bloom.threshold, bloom.haze, grain, vignette]);

  const spot = useRef();
  useLayoutEffect(() => {
    if (!spot.current) return;
    spot.current.target.position.set(...street.target);
    spot.current.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[ambient.sky, ambient.ground, ambient.intensity]} />
      {street.intensity > 0 && (
        <spotLight ref={spot} position={street.position} color={street.color} intensity={street.intensity}
          angle={street.angle} penumbra={1} decay={2} distance={0} />
      )}
    </>
  );
}

// A full-frame 3D night scene. Put tubes, signs and text inside; everything else is already there.
export function NeonScene({width, height, camera, children, dpr = 1, background = look.background, fog = look.fog,
  wall = look.wall.kind, wallSize = look.wall.size, wallZ = 0, wallColor = '#ffffff', floor = true, floorY = 0, wetness = look.floor.wetness,
  bloom = look.bloom, exposure = look.exposure, toneMapping = look.toneMapping, grain = look.grain, vignette = look.vignette, street = {},
  ambient = look.ambient, environment = 1, rain = 0, style}) {
  const config = useVideoConfig();
  const lamp = {position: [-3.2, 6.8, wallZ + 2.6], target: [-0.7, 1.8, wallZ + 0.6], angle: 0.62, ...look.street, ...street};
  return (
    <ThreeCanvas width={width || config.width} height={height || config.height} dpr={dpr} style={style}
      camera={{fov: (camera && camera.fov) || 40, near: 0.05, far: 200, position: (camera && camera.position) || [0, 1.8, 9]}}>
      <Stage camera={camera} background={background} fog={fog} exposure={exposure} toneMapping={toneMapping} bloom={{...look.bloom, ...bloom}}
        grain={grain} vignette={vignette} street={lamp} ambient={{...look.ambient, ...ambient}} environment={environment} />
      {wall === 'brick' && <BrickWall size={wallSize} z={wallZ} y={floorY} color={wallColor} />}
      {floor && <WetFloor y={floorY} wetness={wetness} rain={rain} />}
      {children}
    </ThreeCanvas>
  );
}
