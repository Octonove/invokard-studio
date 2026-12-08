# Clay style — plasticine stop motion

`import {...} from 'invokard-studio/styles/clay'`

A photograph of real plasticine on a tabletop set: soft matte clay with a slight waxy sheen, fingerprints and tool
strokes in close-ups, lumpy imperfect silhouettes, saturated but earthy colours, a warm soft key light with a cool
bounce, soft coloured shadows, macro depth of field with a blurred background, film grain. The clay moves on twos
(12 drawings a second) and its surface "boils" a little between drawings, as when an animator retouches it.

Use it for friendly explainers, mascots, kids' and food brands, product stories told with a character, anything that
should feel hand-made. Avoid it for data-heavy or corporate-technical pieces, and for text: put titles in HTML over the
canvas (§ 6).

Everything is code: no images, no models, no downloads. Every piece is the same subdivided sphere moulded by a
function, so any piece can morph into any other.

## 1. Minimal example (complete, renders as is)

```jsx
import React from 'react';
import {Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {ClayScene, ClayHill, ClayTree, ClayRock, ClayCharacter, held, hop, blink, keyframes} from 'invokard-studio/styles/clay';

const Hello = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const f = held(frame, 2);                                   // the clay moves on twos
  const jump = hop(f, {start: 30, height: 0.5});              // crouch, stretch, squash on landing
  const gaze = keyframes(f, [[0, [-0.8, 0]], [16, [0.8, 0.1]], [28, [0, 0]]]);
  return (
    <ClayScene width={width} height={height} camera={{position: [0, 2.4, 7.5], target: [0, 0.8, -0.6], fov: 30}}>
      <ClayHill radius={3} height={0.2} />
      <ClayTree position={[-1.5, 0, -2.4]} />
      <ClayRock position={[1.1, 0, -0.6]} size={0.35} />
      <ClayCharacter position={[0, 0.18, 0]} lift={jump.lift} squash={jump.squash}
        gaze={gaze} blink={blink(f, [56])} armLeft={2.4} />
    </ClayScene>
  );
};

registerRoot(() => (
  <Composition id="Hello" component={Hello} width={1080} height={1080} fps={30} durationInFrames={90} />
));
```

```bash
INVOKARD_OFFLINE=1 node <skill>/animation/cli.mjs still src/index.jsx Hello out/hello.png --frame 36
```

A full demo (a 7 s vertical showcase and the cross-style reference scene) is in `examples/styles/clay/`.

## 2. World conventions

- y is up; the table is at `floor` (default 0). One unit ≈ the height of a character. Characters face +z.
- **Ground pieces stand on their origin** (base at y = 0): pass `position` on the ground. Parts (`ball`, `crown`, `disc`,
  `lid`, `capsule` without `base`) are centred.
- Every piece takes the same placement props (§ 3, `Grounded`): `position`, `rotation`, `scale`, `lift` (height above
  the ground: the piece rises, its contact shadow stays and fades), `squash` (`[sx, sy, sz]`, pivot at the base) and
  `contact` (radius of the soft contact shadow, 0 = none).
- On a `ClayHill`, stand pieces at `y = hillHeight(x, z, {radius, height})` (a little less, to press them in).

## 3. API

### Scene

| Export | Props (default) | What it is |
|---|---|---|
| `ClayScene` | `width`, `height` (required) · `camera` `{position [0, 2.2, 6], target [0, 0.6, 0], fov 30}` (vertical fov, degrees) · `focus` (camera target; a distance or a world point `[x, y, z]`) · `aperture` 1 (0 = all sharp, 1 = macro, 2 = very shallow) · `floor` 0 · `set` true · `table` (`look.table`) · `plank` 1.6 · `backdrop` (`look.backdrop`) · `shadowArea` 8 (half size of the shadow-casting region) · `light` `{main 4.5, fill 0.4, rim 1.8, environment 0.3}` · `exposure` 0.85 · `grain` 1 · `vignette` 1 · `warmth` 1 · `dpr` 1 · `children` | Full-frame `<ThreeCanvas>` with the set, lights, soft shadows, environment reflections and the finish (depth of field, warm grade, vignette, grain). Put your pieces inside. |
| `ClaySet` | `floor` 0 · `table` · `plank` 1.6 (plank width) · `backdrop` `[top, horizon]` · `radius` 12 · `height` 18 | The wooden tabletop (`woodMaterial`) and a curved painted-sky paper sweep all around it (any camera direction works). Included by `ClayScene` unless `set={false}`. |
| `look` | `palette` {orange, red, terracotta, yellow, green, leaf, olive, teal, blue, sky, cream, brown, stone, pink, white, black} · `table` · `woods` {light, honey, walnut} · `backdrop` · `shadow` · `step` 2 · `aperture` 1 · `material` {roughness 0.6, sheen 0.35, clearcoat 0.1, fingerprints 1, marks 1, dents 0} | The palette (sRGB hex) and the defaults every piece reads. `woods` are table tops: `table={look.woods.light}` for a light wooden table. |
| `woodMaterial(options)` | `color` (`look.table`) · `plank` 1.6 · `seams` true · `turned` false · `turnedRadius` 1 · `roughness` 0.62 | Real wood (not clay), drawn in the shader from the object-space position: staggered planks, warped grain with arches, pores, seams. The grain fades with distance instead of shimmering, so the table reads as wood from a macro close-up to a wide shot. Flat pieces use (x, y); `turned: true` runs the grain along y and around (lathe pieces), `turnedRadius` = their radius. |

### Pieces

| Export | Props (default) | What it is |
|---|---|---|
| `ClayBlob` | `shape` (`shapes.blob()`) · `color` orange · `material` (else one is made from `fingerprints`, `marks`, `dents`, `sheen`, `gloss`, `glow`, `roughness`, `markScale`) · `detail` 24 · `step` 2 · `boil` 1 · `seed` 0 · `frame` (current; pass a fixed number to freeze the boil on one drawing, e.g. to make the last frame of a loop match the first) · `castShadow`/`receiveShadow` true · any `<mesh>` prop (`position`, `rotation`, `scale`) | The basic piece: a sphere moulded by `shape`, re-sculpted every frame (the boil is redrawn every `step` frames). Not grounded: wrap it in `Grounded` for a contact shadow. |
| `ClayDino` | placement · `color` green · `plateColor` orange · `toeColor` cream · `gaze` [0, 0] · `blink` 0 · `features` 1 (eyes and mouth) · `legs` 1 (0 = legs inside the body) · `plates` 1 (0…1 pops them in one by one) · `turn`, `lift` (head), `wag` (tail) 0 · `roar` 0 (0…1 opens the mouth: throat, tongue, two teeth) · `twist` 0 (rolls the body about its long axis, legs stay) · `pitch` 0 (+ rears up on the hind legs) · `steps` `[[forward, up, out] × 4]` (front +z, front −z, back +z, back −z; `out` splays a foot away from the body) · `form` 1 · `bodyShape` · `dents` 0.8 · `fingerprints` · `frame` · `seed` 12 | A friendly quadruped dinosaur, head along +x, 2.6 long and 1.55 tall: one body surface (`shapes.dino`), four stubby legs with three toes, six back plates, eyes with lids and catch lights, a smile. Grow it from a lump: `bodyShape={morph(shapes.blob(), shapes.dino({form: 0}), t)}`, then raise `form`, `legs`, `plates`, `features`. |
| `ClayCar` | placement · `color` red · `cabin` (= color) · `glass` sky · `tyres` black · `roll` 0 · `seed` 71 | A little car facing +x, 1.5 long, 0.88 tall, wheels of radius 0.19. `roll = distance / 0.19` turns the wheels as it drives. |
| `ClayRollingPin` | `length` 3 (barrel) · `radius` 0.4 · `handle` 0.7 · `roll` 0 · `color` `#dcb98c` · `castShadow` true · any `<group>` prop | A turned wooden rolling pin (`woodMaterial`, not clay) lying along x, centred: put it at `y = radius` to rest on the table. Rolling without slipping: `roll = −distance / radius`. |
| `ClayCharacter` | placement · `color` orange · `height` 1 · `gaze` [0, 0] (−1…1) · `blink` 0 (0 open … 1 shut) · `armLeft`, `armRight` 0.45 (radians: 0 hanging, π/2 out, 2.5 up; left = the character's own left, +x) · `smile` 1 · `features` 1 (0…1 grows eyes, arms, feet and mouth) · `bodyShape` (replaces the jellybean body, e.g. a morph) · `reach` 1 (arm length; 1.5-1.6 makes a wave read in a wide shot) · `seed` 11 | Jellybean creature ~0.96 tall facing +z: ball eyes with pupils, catch lights and lids, sausage arms, feet, a smile. |
| `ClayTree` | placement · `trunk` brown · `leaves` leaf · `seed` 31 | Trunk 1.0 tall, lumpy crown of radius 0.9 centred at 1.9. |
| `ClayRock` | placement · `size` 0.5 · `color` stone · `seed` 21 | A faceted pebble. |
| `ClayHill` | placement · `radius` 5 · `height` 0.5 · `color` green · `markScale` 2.5 · `seed` 41 | A gentle mound of clay ground (matte, larger relief). |
| `ClayHouse` | placement · `walls` cream · `roof` terracotta · `door` brown · `glass` sky · `roofOffset` [0, 0, 0] · `roofTilt` [0, 0, 0] · `seed` 51 | Walls 2 × 1.6 × 2, gable roof with the ridge at ~2.56 along x, chimney, door and two windows facing +z. `roofOffset`/`roofTilt` move the roof and its chimney off the walls (blown off, put back crooked). |
| `ClaySun` | `color` yellow · `radius` 0.6 · `seed` 61 · any `<mesh>` prop | A disc with soft rays facing +z, a little self-lit. Turn it to the camera with `rotation`. |
| `ClayProduct` | placement (`position`, `rotation`, `scale`, `lift`, `squash`, `contact`) · `product` 'cupcake' (a name of `products`, or your own product function) · `color` pink (brand colour: the body) · `accent` cream · `form` 1 (0 = the ball … 1 = the body) · `parts` 1 (0…1 pops the details on one by one) · `ball` (`clayBall`) · `boil` 1 · `frame` · `seed` 0 | Something a shop sells, in clay. A number `scale` keeps the clay relief at world size (`markScale = 1 / scale`). An unknown name throws an error listing the catalogue. Drive `form`/`parts` with `becomes()`. |
| `products` | `cupcake`, `cake`, `croissant`, `coffee`, `pizza`, `burger`, `icecream`, `plant`, `sneaker`, `gift`, `house` | The catalogue. Each is `({color, accent}) => ({size: [w, h], pose: {position, rotation}, body: part, parts: [part…]})`; a part is `{shape, color, position, rotation, scale, detail, free, …ClayBlob props}`, base on y = 0, facing +z; `free: true` keeps a part out of the pose (a stand under a tilted pizza). Section 4 shows how to write one. |
| `foods`, `clayBall` | — | The catalogue's fixed colours (cherry, chocolate, coffee, crust, wafer, cheese, tomato, soil, stem, leaf, meat, white, dark) and the default ball (`shapes.blob({radius: 0.5, seed: 3})`). |
| `ClayLetters` | any `<group>` prop · `text` · `font` 'Poppins' (a bundled family) · `weight` 800 · `width` 6 · `size` 0.5 (largest cap height) · `height` ∞ · `minSize` 0 · `maxLines` 2 · `color` red · `strip` cream (`false` = none) · `start` (frame; without it all is in place) · `every` 4 · `bits` 5 · `step` 2 · `boil` 1 · `seed` 0 · `frame` | Text in letters of plasticine standing on the table (y = 0), facing +z, centred on x = 0. Real glyphs of the font, traced and extruded with a puffy bevel; every accent, dot and tilde is a separate piece. From `start` the strips roll out, the letters drop in one by one every `every` frames and their accents `bits` frames later. Fits `width`/`height` in one line, or two split at a space (the top line stands behind, on a taller block). Never overflows. |
| `layoutClayText(text, {font, weight, width, size, height, minSize, maxLines})` | → `{size, lines: [{text, width}]}` | The layout `ClayLetters` will use, to frame or measure before drawing. Two lines only when the letters get clearly bigger (×1.2) or one line would fall under `minSize`. |
| `measureClayText(text, {font, weight})` | → width in cap heights | Kerning included; needs the font loaded. |
| `Grounded` | `position` [0,0,0] · `rotation` · `scale` 1 · `lift` 0 · `squash` [1,1,1] · `contact` 0.5 · `children` | Places any clay group like the built-in pieces. |
| `ContactShadow` | `radius` 0.5 · `opacity` 0.6 · `lift` 0 · `color` (`look.shadow`) · `y` 0.045 | The soft dark patch under a piece. |
| `clayMaterial(options)` | `color` · `fingerprints` 1 · `marks` 1 · `dents` 0 (large shallow thumb presses, ~0.15 across; 0.6-1 on a hand-squeezed body) · `pits` 1 · `mottle` 0.07 · `specks` 1 · `sheen` 0.35 · `roughness` 0.6 · `gloss` 0.1 (clear coat; 0.5-0.8 for varnished eyes) · `glossRoughness` 0.35 · `glow` 0 · `markScale` 1 · `seed` 0 | A `MeshPhysicalMaterial` with the procedural clay relief and colour variation. Works on any geometry (it uses the object-space position when there is no `clayRef` attribute). |

### Shapes (functions of the sphere)

A shape is `(d) => [x, y, z]`: it receives a unit direction `{x, y, z}` and returns where that point of the sphere goes.
Write your own the same way.

| Export | Parameters (default) |
|---|---|
| `shapes.blob` | `radius` 0.5 · `lump` 0.12 · `squat` 0.8 · `seed` 1 — a lump pressed on the table |
| `shapes.bean` | `height` 1 · `width` 0.64 · `depth` 0.54 · `bend` 0.05 · `pear` 0.16 · `lump` 0.035 · `seed` 2 — character body |
| `shapes.rock` | `size` 0.5 · `faces` 9 · `round` 6 · `lump` 0.08 · `seed` 3 |
| `shapes.hill` | `radius` 5 · `height` 0.5 · `lump` 0.06 · `round` 2 · `seed` 4 |
| `shapes.box` | `size` [1,1,1] · `round` 0.12 · `lump` 0.015 · `sag` 0.02 · `seed` 5 — soft slab, base at 0 |
| `shapes.roof` | `size` [2.4, 1, 2.4] · `round` 0.1 · `ridge` 0.08 · `lump` 0.015 · `seed` 6 — gable, ridge along x |
| `shapes.capsule` | `radius` 0.1 · `length` 0.6 · `taper` 0 · `bend` 0 · `lump` 0.04 · `base` false · `seed` 7 — along y |
| `shapes.ball` | `radius` 0.1 · `squash` [1,1,1] · `lump` 0.03 · `seed` 8 — centred |
| `shapes.crown` | `radius` 0.9 · `bulge` 0.22 · `seed` 9 — foliage, centred |
| `shapes.disc` | `radius` 0.6 · `thickness` 0.2 · `rays` 0 · `ray` 0.25 · `lump` 0.04 · `seed` 10 — faces +z |
| `shapes.lid` | `radius` 0.1 — dome over +y, flat underneath |
| `shapes.plate` | `width` 0.2 · `height` 0.24 · `thickness` 0.06 · `lump` 0.04 · `seed` 13 — a back plate or spike, flat along z, base at 0 |
| `shapes.lathe` | `profile` `[[r, y]…]` from the bottom (r = 0) to the top (r = 0), may fold back inside (a cup's inner wall) · `ripple(angle, t)` (multiplies the radius: pleats, swirls, drips; t 0 bottom … 1 top) · `lump` 0.02 · `seed` 14 — a turned piece: cup, pot, bun, cone. The profile is smoothed and resampled by length |
| `shapes.tube` | `points` `[[x, y, z]…]` · `radius` 0.1 (a number or knots along the curve) · `width` (thickness across the plane of the bend; default the radius, smaller for flat ribbons) · `lump` 0.04 · `seed` 15 — a sausage along a curve with round ends: croissant, handle, stem, bow, steam |
| `shapes.dino` | `form` 1 (0 = a sausage lying on the table, 1 = the animal; in between morphs) · `turn` 0 (neck about the vertical, + toward +z) · `lift` 0 (head up +) · `wag` 0 (tail, + toward +z) · `jaw` 0 (0…1 drops the bottom of the snout) · `lump` 0.03 · `seed` 12 — one surface wrapped along a spine (s = −1 tail tip … +1 nose). Carries `frame(s)` → `{p, t, n}` (spine point, forward, up, `THREE.Vector3`, bent like the surface) and `at(s, angle)` → the surface point (angle 0 on top, π/2 on the +z side): attach eyes, plates and mouths with them so they follow the bends |
| `morph(a, b, t)` | shape a at t = 0, b at t = 1; t outside 0-1 overshoots (feed it a spring) |
| `surfacePoint(shape, [x, y, z])` | the point of a shape in a direction: where to attach eyes, arms, a door |
| `hillHeight(x, z, {radius, height, round})` | height of a plain hill, to stand pieces on it |
| `clayGeometry(detail)`, `sculpt(geometry, shape, {key, boil, seed})` | the low level under `ClayBlob` |

### Motion (pure functions of the frame)

| Export | Returns |
|---|---|
| `held(frame, every = 2)` | the frame held for `every` frames (stop motion) |
| `squash(frame, {at, amount 0.3, frames 14, wobbles 1.5})` | `[sx, sy, sz]` after an impact at `at`; negative `amount` stretches first |
| `stretch(sy)` | `[sx, sy, sz]` keeping the volume |
| `hop(frame, {start, height 0.6, air 14, crouch 6, land 14, amount 0.28})` | `{lift, squash}`: crouch before `start`, stretch in the air, squash on landing |
| `hopIn(frame, {start, from, to, hops 3, frames 24, height 0.35, amount 0.22, settle 10, seed})` | `{position, lift, squash, turn}`: a prop hopping into place, unevenly spaced like hand animation |
| `dropIn(frame, {start, height 3, frames 8, amount 0.25, settle 12})` | `{lift, squash}`: put down from above |
| `flatten(frame, {at, frames 4, thickness 0.07, spread 1.4, recover ∞, rise 24, seed})` | `{squash, tremble}`: pressed flat like a pancake at `at`; from `recover` it rebuilds in 5 uneven, trembling pushes over `rise` frames and overshoots. Add `tremble` (radians) to a rotation |
| `shake(frame, {at, frames 18, turns 3.5, amount 0.3})` | `{twist, lag, squash}`: shaking like a wet dog; `twist` for the body (`ClayDino twist`), `lag` for head and tail (`turn`, `wag`). Draw it on ones (`frame`, not `f`) |
| `blink(frame, [frames…], length 6)` | 0…1 for the eyelids |
| `keyframes(frame, [[f, value]…], ease)` | eased value between keys; value = number, array or object of those (a whole camera) |
| `becomes(frame, {at, frames 75, steps 5, seed})` | `{form, parts, lift, squash}`: a ball turning into something from `at`: pressed flat (first 12 %), pulled up (12-24 %), moulded in `steps` uneven pushes with holds (24-70 %), details on (62-88 %), a little bounce. Feed it to `ClayProduct` (`form`, `parts`, `lift`, `squash`) |
| `easeIn`, `easeOut`, `easeInOut`, `easeBack` | curves; `easeBack` ends with a small overshoot (a piece popping into place), clamped to 0…1 |

### A product or a logo of the business: `clayPicture()`, `clayLogo()`, `<ClayPicture>`

A picture of `public/` (PNG with or without transparency, JPG, WebP or SVG) modelled in clay the way a hand would:
its silhouette pressed out with a round edge and its colours pressed on as a few flat patches. It is slow (pixels and
distance fields), so it is made once and the frame is held meanwhile: call it through `useAsset` and return before the
scene until it has a value (a `ThreeCanvas` must not be waiting for anything; see `useAsset` in `references/styles.md`, «Your logo and product photos»).

```jsx
import {clayLogo, clayPicture, ClayPicture, becomes, useAsset} from 'invokard-studio/styles/clay';

const pic = useAsset(`clay:${file}`, () => clayPicture(file, {frame: accent}));
const plaque = useAsset(`clay-logo:${logo}`, () => clayLogo(logo, {width: 0.6, height: 0.68}));
if (!pic || !plaque) return null;                   // before the <ClayScene>: the frame waits for them
const t = becomes(f, {at: 30, frames: 75});
// <ClayPicture picture={pic} form={t.form} parts={t.parts} lift={t.lift} squash={t.squash}
//   position={[x, 0, 0]} scale={0.82 / pic.size[1]} />
// <ClayPicture picture={plaque} parts={p} position={[x, 0, z]} rotation={[0, -0.22, 0]} />
```

- `clayPicture(name, {frame})` resolves to a model. `kind: 'product'` for a picture with a transparent or a plain
  background (taken out): `size` in units where its long side is 1, so scale it like a catalogue product (a number
  `scale` keeps the clay relief at world size). `kind: 'board'` for a photo with a scene: a board with a border in
  `frame` (cream by default) and the photo on it in patches of its colours. `color` is the clay it grows from: the
  photo's most used colour, or the board's border.
- `clayLogo(name, {width 0.5, height 0.5, grid})` resolves to `kind: 'plaque'`: the logo's colours in relief, one layer per
  colour, on a plaque as big as fits `width` x `height` world units. A disc when the logo is about square (0.8-1.25)
  and its drawing keeps off the corners of its box (an emblem), else a box with round corners. The plaque takes the
  colour the logo had behind it (a logo on white: white); cream if it came cut out, dark if its drawing is pale.
  `grid` (default `CLAY_PICTURE.logoGrid`, 280) is the cells on the logo's long side: a big plaque needs more for the
  small print of its logo to stay sharp (about 560 for a plaque as big as a name).
- `<ClayPicture picture form parts ball boil step frame seed contact …placement>` works like `ClayProduct`. `form`
  0…1 grows it from `ball` (a plaque is always whole): until 1 it is a smoothed star-shaped hull of the silhouette, and
  at 1 the exact piece appears. `parts` 0…1 presses the patches on one by one, biggest first, once it is whole. The
  patches ride the boil of the piece under them, so they never come off.
- `isPictureFile(value)` tells a file name (`.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`) from a catalogue name.

How it models:

- **Silhouette**: traced on a grid of `CLAY_PICTURE.grid` (200) cells on the long side (`logoGrid` 280 for a logo, or the `grid`
  passed to `clayLogo`).
  Gaps narrower than `gap` (0.012 of the long side) are closed, so the parts make one piece; bits under `speck` (1 %)
  of the biggest are left out.
- **Volume**: a round edge of radius `edge` (0.07) or half the local thickness, whichever is smaller (thin parts become
  round sausages), and a dome of `dome` (0.05) over the middle. Front and back are one closed piece.
- **Colours**: `posterize()` of `styles/shared.js` in `colors` (8) flat colours (`sceneColors` 8 for a board, `logoColors`
  5 for a logo). Patches narrower than `patch` (0.03) take the colour round them, and a product keeps its `pieces`
  (24) biggest, `layer` (0.014) thick with their edges pressed in. Nothing is quite black: the clay would read as a hole.
- **Background**: transparency is kept; a plain light or uniform background is flooded from the border by
  `styles/image.js` (tolerance 44 RGB), and `clearedCanvas()` of `styles/shared.js` also empties the patches of it the
  drawing encloses (the inside of an O).

The thresholds are in `CLAY_PICTURE` (`grid`, `logoGrid`, `colors`, `sceneColors`, `logoColors`, `patch`, `pieces`,
`gap`, `speck`, `edge`, `dome`, `layer`, `border`, `logoLayer`). A worked scene (a burger grown from a ball and a logo
plaque dropped beside it) is the `Clay` composition of `examples/styles/pictures/`.

## 4. Motion recipes

```jsx
const frame = useCurrentFrame();
const f = held(frame, 2);                                    // every clay motion reads f, not frame
```

- **Stop motion.** Feed `f` to every motion of the clay (`hop`, `keyframes`, `blink`, `spring({frame: f, …})`). The boil
  is redrawn every `step` frames by itself (`ClayBlob step`, default 2), keyed by `Math.floor(frame / step)`.
- **Boil.** Automatic and subtle (about 4 thousandths of a unit, plus a tiny shift of the fingerprints). `boil={0}` on
  a piece to freeze it, `boil={2}` for a hand-made, nervous look. `step={1}` boils on ones.
- **Morph.** All shapes share one sphere, so any shape becomes any other:
  ```jsx
  const t = spring({frame: f - 28, fps, config: {damping: 9, stiffness: 80}});      // overshoots, then settles
  <ClayCharacter bodyShape={morph(shapes.blob(), shapes.bean(), t)} features={spring({frame: f - 52, fps})} />
  ```
  Pass `bodyShape={undefined}` once the morph has settled. Morph a free piece with `<ClayBlob shape={morph(a, b, t)} />`.
- **Squash & stretch.** `hop()` gives both the height and the scale; combine scales by multiplying their `sy` and
  rebuilding with `stretch(sy)`: `squash={stretch(press * jump.squash[1])}`. Squash pivots at the base, so feet stay down.
- **Props placed by hand.** `hopIn` (from off screen, in uneven little jumps) or `dropIn` (from above). Before `start`
  they wait at `from` / above: keep that outside the frame.
- **Camera: smooth (recommended) or stepped.** Real stop-motion features move the camera with a motion-control rig that
  shoots every frame, while the puppets are animated on twos: do the same, `keyframes(frame, …)` for the camera and `f`
  for the clay. The whole picture then glides while the clay steps, which reads as "real stop motion" and keeps the
  depth of field and grain stable. For a home-made look, step it too: `keyframes(held(frame, 2), …)` — expect the whole
  frame to jump 15 times a second (not tested in a full render here).

- **Lump to animal.** `bodyShape={morph(shapes.blob(), shapes.dino({form: 0}), t)}` (lump → sausage), then drop
  `bodyShape` and raise `form` 0→1 while `legs`, `plates` and `features` grow a little later. Steps of a few frames each
  read as stop motion; one smooth tween reads as CG.
- **Ball to product.** `const t = becomes(f, {at: 30, frames: 75, seed: 7});` then `<ClayProduct product="cupcake"
  form={t.form} parts={t.parts} lift={t.lift} squash={t.squash} ball={shapes.blob({radius: 0.34 / k, seed: 3})}
  scale={k} />`. Give the ball a radius divided by the product's `scale`, so the lump looks the same size whatever the
  product. Fit every product in the same space with `k = min(H / size[1], W / size[0])`.
- **A product that is not in the catalogue.** Write a function like the ones in `products.jsx` and pass it as `product`:
  ```jsx
  const jar = ({color, accent}) => ({
    size: [0.9, 1.1],
    body: {color, detail: 32, shape: shapes.lathe({profile: [[0, 0], [0.36, 0], [0.4, 0.06], [0.42, 0.66], [0.36, 0.8],
      [0.3, 0.84], [0, 0.84]], seed: 161})},
    parts: [
      {color: accent, detail: 28, position: [0, 0.8, 0], shape: shapes.lathe({profile: [[0, 0], [0.33, 0], [0.35, 0.04],
        [0.35, 0.16], [0.3, 0.2], [0, 0.2]], ripple: (a) => 1 + 0.02 * Math.cos(a * 24), seed: 162})},
      {color: foods.white, detail: 20, position: [0, 0.36, 0.43], shape: shapes.box({size: [0.46, 0.3, 0.08], round: 0.3, seed: 163})},
    ],
  });
  <ClayProduct product={jar} color="#b3172b" accent="#e7c46a" />
  ```
  The body must be one closed shape (it is what the ball morphs into); flat details sit a little proud of a round body
  (the label above floats 0.02 in front of the jar, or the curve swallows its middle).
- **A name in clay.** `<ClayLetters text={name} width={960 / ppu} size={150 / ppu} minSize={98 / ppu} height={0.5}
  start={105} position={[0, 0, 2]} />`, with `ppu` the pixels per unit at that depth: `ppu = H / (2 · d · tan(fov / 2))`,
  `d` = distance from the camera along its view direction. Space the drops by length: `every = clamp(round(56 /
  letters), 2, 4)` keeps 4 to 16 letters within ~2 s.
- **Pancake gag.** `flatten()` on the dino's `squash`, with the legs splayed out (`steps` with a large `out`) and the
  eyes kept visible. To peel it off the table, rotate it about its front edge, at most ~0.8 rad.
- **Something huge off screen.** With the default key light from (−10, 10, 5), an object at height h throws its
  shadow (+h, 0, −h/2) away: place an off-frame rolling pin or hand accordingly to darken the set before it enters.
- **Seamless loop.** End on the opening shot with the camera steep enough that only table shows behind the subject, so
  anything the story changed (crooked roofs, characters who fled) stays out of it; give the last frames the boil drawing
  of frame 0 (`frame={0}` or the same `held` key); check the seam with a pixel diff of the first and last frames.

## 5. Rules and traps (each one from a real render)

- **Vertical frames are narrow.** At 9:16 a vertical fov of 32° is only ~18° wide: a rock 1 unit to the side and a house
  1 unit to the side were cut by the frame edge. Stagger props in depth, not sideways (that also shows off the depth of
  field).
- **Exposure 1 flattened the clay.** With ACES the lit side of orange clay clipped to a flat colour. Defaults now: exposure
  0.85, key 4.5 / fill 0.4, and the rim light straight from behind (a rim from the side lit the shadow side and killed
  the modelling).
- **Big grounds go hazy.** Clear coat and sheen on a wide ground seen at grazing angles showed a milky patch; `ClayHill`
  is matte (`gloss 0`, `sheen 0.08`, `roughness 0.75`). Do the same for any large flat clay piece.
- **Contact shadows on lumpy ground.** A shadow decal 0.006 above the base vanished where the lumps of the hill poked
  through it, leaving a pale ellipse; it floats 0.045 above the base. Press pieces 0.02 into the ground.
- **Fingerprints only show in close-ups.** They fade out when the pixel is larger than a ridge (otherwise they shimmer).
  On grounds and far props the relief is drawn larger (`markScale 2.5`). Size pieces with shape parameters rather than
  big mesh `scale`, or the relief scales with them.
- **Eyes need a catch light.** Glossy pupils did not catch the environment and the character looked dead; the eyes carry
  a dot of white clay. Lids opened to −1.05 rad: at −0.55 the creature looked sleepy.
- **Arms low on the body read as legs.** Shoulders sit at mid height (`surfacePoint(body, [±1, 0.1, 0.08])`).
- **Dark specks:** dense specks read as dirt; they are rare now (`specks` 0 to remove them).
- **The table needed real grain.** A noise texture read as a plain brown floor in the hook close-up; stripe-like grain
  read as corduroy. `woodMaterial` uses wide, warped grain lines with arches and a strength per line, fading with
  distance.
- **Dents read as craters** when deep with a sharp rim: they are shallow bowls with a faint lip now.
- **Thin legs read as sticks**, and pointed toes as teeth: the dino's legs are stubby (radius 0.125) with round toes.
- **A lifted foot sank into the body** when raised high; a step reaches forward (~0.3) and rises little (~0.16).
- **Text loaded late was not drawn.** `ThreeCanvas` draws once per frame (`frameloop="never"`), and the font arrived
  after that draw: the letters were missing from every render, with no error. Anything that appears asynchronously in
  the canvas must call `useThree().advance(performance.now())` before `continueRender` (`ClayLetters` does).
- **Descenders.** Letters stand on their baseline, so the foot of a q, p or g would sink into the table: each line stands
  on a clay strip as tall as a descender.
- **Name too small on one line.** A 13-letter name at full width came out at ~85 px: `minSize` forces two lines when one
  would fall under it. A single word with no space cannot split and shrinks instead.
- **Relief under `scale`.** A product scaled by 0.5 got fingerprints twice as fine; `ClayProduct` sets `markScale = 1 /
  scale`. Do the same on any clay group scaled with a number.
- **Plank seams under a piece.** A table seam (at z = multiples of `plank`) running just behind a product made it look
  like it floated: move the subject (or the whole scene) so no seam passes under it. Also, from a camera looking down the
  backdrop is barely visible: put a brand colour on the `table` (painted wood), and lighter mixes of it on the backdrop.
- **Contact shadow of wide pieces.** `ClayProduct` uses a contact radius of 0.55 × its width; smaller and wide products
  looked as if they hovered.
- **Long sequences are not bit-exact.** Rendering 0-366 of the dinosaur twice in one tab gave 1-level differences on
  a quarter to 40 % of the frames (JPEG: up to 5 levels, never visible); a frame rendered alone matches itself exactly. Compare
  single frames, not long runs, when checking that a change altered nothing.
- **Determinism:** the same frame rendered in two calls, and once with `INVOKARD_BUNDLE=safe`, gave identical PNGs
  (0 different pixels). Never keep sculpted state between frames: `ClayBlob` re-sculpts from the frame number.

## 6. Text and layout

Titles are HTML over the canvas (an `AbsoluteFill` after `<ClayScene>`), in a bundled family: Fraunces, Shrikhand or
Caveat suit the hand-made look. For a name made of clay, use `ClayLetters` (section 3). On 9:16 keep the subject between y = 300 and y = 1380: aim the camera target a little
below the subject to raise it in the frame.

## 7. Cost

Measured on this machine (RTX 3090, 24 threads), `Showcase` at 1080×1920, 210 frames, `--concurrency 2`: 18.7 s,
i.e. **0.09 s per frame** of wall time (about 0.18 s per frame in each tab). A single `still` takes ~2.5 s including the
bundle and browser start. Not profiled further: each frame re-sculpts ~30 meshes on the CPU (up to ~24 000 vertices for
a hill at `detail` 48) and runs a depth pre-pass plus a 96-tap depth-of-field pass.

A busier scene (a dino, 6 houses, 5 trees, 4 neighbours, a car and a rolling pin; `work/styles/clay/dinosaurio`),
1080×1920, 555 frames: `renderMedia` with 2 tabs, 63.2 s (**0.114 s per frame**); `renderStills` to JPEG with 1 tab,
98.4 s (0.177 s per frame).

The ad template `work/styles/clay/plantilla/src/plastilina` (a product grown from a ball, 13 letters, a neighbour, depth
of field), 1080×1920, 300 frames, `--concurrency 2`: 27.9 s (**0.093 s per frame**). The glyphs are traced and extruded
once per character and cached; their own cost was not measured separately.

With a product photo and a logo (`clayPicture` + `clayLogo`: a burger and an emblem), the same template took
23.9-24.8 s against 22.8 s with a catalogue product (8 Dec 2026): each picture is modelled once per tab, before the
first frame.
