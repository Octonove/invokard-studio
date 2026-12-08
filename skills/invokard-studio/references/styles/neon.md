# Neon style

Night neon signs, rendered so they read like a photo taken in the street: bent glass tubes with a
bright core and a saturated halo, the glass still visible where the gas is off, clips and cables
behind, a brick wall lit by the tubes, a wet floor carrying long reflections and a faint haze in the air.

Import from `invokard-studio/styles/neon`. Everything is a pure function of the frame number, so renders
are deterministic in both bundlers.

## When to use it

- Opening signs, café and bar names, "OPEN / ABIERTO" moments, nightlife, gaming, music, retro.
- A logo or icon that draws itself as a line (a tube draws on with a spark at its tip).
- One short word or a few icons. Neon is a display style: long sentences turn into noise.

Avoid it for dense information, small text (keep letters above ~0.25 m at a 7-10 m camera) and
daylight moods. For a diagram-like scene without a wall, pass `wall={null}` (see the Reference
composition in `examples/styles/neon/src/Reference.jsx`).

## Minimal example

```jsx
import React from 'react';
import {useCurrentFrame} from 'invokard-studio';
import {NeonScene, NeonSign, NeonText, NeonTube, drawOn, hum, letterOn, look} from 'invokard-studio/styles/neon';

const HEART = [[0, -0.42], [-0.38, -0.05], [-0.42, 0.2], [-0.24, 0.36], [0, 0.22], [0.24, 0.36], [0.42, 0.2],
  [0.38, -0.05]];

export const Minimal = () => {
  const frame = useCurrentFrame();
  return (
    <NeonScene camera={{position: [0.8, 1.7, 7], target: [0, 1.9, 0], fov: 38}}>
      <NeonTube points={HEART} closed position={[0, 2.75, 0]} color={look.colors.red}
        reveal={drawOn(frame, 0, 40)} glass={false} on={hum(frame, 'heart')} />
      <NeonSign width={3.2} height={0.9} position={[0, 1.45, 0]}>
        <NeonText text="¡Sí, mañana!" font="Caveat" weight={700} size={0.42} position={[0, -0.16, 0]}
          color={look.colors.cyan} on={(i) => letterOn(frame, i, {start: 30, stagger: 4})} />
      </NeonSign>
    </NeonScene>
  );
};
```

Register it with `<Composition id="Minimal" component={Minimal} width={1080} height={1350} fps={30}
durationInFrames={90} />`. The full demo (coffee cup + ABIERTO, 1080×1920) lives in
`examples/styles/neon/src/index.jsx`.

Units are metres. The wall is the plane z = 0 and the floor is y = 0. Tube points are 2D `[x, y]` or 3D
`[x, y, z]`, relative to the component's `position`.

## API

### `look`

The shared defaults. Read it for colours (`look.colors.pink`, …) and override values per scene through
props rather than by mutating it.

| key | value |
|---|---|
| `background` | `'#0a0e18'` (blue-black, never pure black) |
| `fog` | `{color: '#0d1220', density: 0.035}` (exp² haze) |
| `colors` | `pink #ff2d78`, `red #ff3b30`, `amber #ffa62b`, `yellow #ffe14d`, `green #3dff8a`, `cyan #33e1ff`, `blue #3d6bff`, `violet #a64dff`, `white #f3f1ff` |
| `tube` | `{radius: 0.014, standoff: 0.07, intensity: 2.3, core: 0.9, supportEvery: 0.45, tipHeat: 14}` |
| `spill` | `{intensity: 0.28, distance: 3.2, decay: 1.6}` (coloured point lights on the wall) |
| `bloom` | `{strength: 0.65, radius: 0, threshold: 1.0, haze: 0.7}` |
| `exposure`, `toneMapping` | `1.0`, `'neutral'` (`'aces'` also accepted) |
| `wall` | `{kind: 'brick', size: [14, 9]}` |
| `floor` | `{wetness: 0.9}` |
| `street` | `{color: '#ffb066', intensity: 120}` (sodium street lamp, top left) |
| `ambient` | `{sky: '#1b2745', ground: '#050608', intensity: 0.35}` |
| `grain`, `vignette` | `1`, `0.45` |

### `<NeonScene>`

The stage: canvas, camera, wall, wet floor, lamp, environment and post-processing (bloom + grain).

| prop | default | notes |
|---|---|---|
| `width`, `height` | composition size | |
| `camera` | `{position: [0, 1.8, 9], target: [0, 1.8, 0], fov: 40, near: 0.05, far: 200}` | recomputed every frame, so it can be animated |
| `wall` | `'brick'` | `null` for no wall |
| `wallColor` | `'#ffffff'` | tint multiplied over the brick: white keeps it red, a blue grey (`#c3cad6`) cools it |
| `wallSize`, `wallZ` | `[14, 9]`, `0` | |
| `floor`, `floorY`, `wetness` | `true`, `0`, `0.9` | `wetness` 0 = dry asphalt, 1 = puddles everywhere |
| `background`, `fog` | from `look` | `fog={null}` turns the haze off |
| `bloom` | `look.bloom` | partial objects are merged, e.g. `{haze: 0.25}` |
| `exposure`, `toneMapping` | `1`, `'neutral'` | |
| `grain`, `vignette` | `1`, `0.45` | |
| `street` | `{}` | merged over the lamp: `{position, target, angle: 0.62, color, intensity}`; `{intensity: 0}` turns it off |
| `ambient` | `look.ambient` | |
| `environment` | `1` | strength of the night reflection environment on glass and metal |
| `rain` | `0` | 0..1 rain ripples on the wet floor (loop-safe over the composition); add `<Rain>` for the drops |
| `dpr`, `style` | `1`, — | |

### `<NeonTube>`

One bent glass tube along a path.

| prop | default | notes |
|---|---|---|
| `points` | — | `[x, y]` or `[x, y, z]` array; a centripetal Catmull-Rom curve runs through them |
| `curve` | — | any `THREE.Curve` instead of `points` |
| `closed` | `false` | closed loops are opened at their lowest point, where the electrodes go |
| `corners` | `0` | > 0: straight segments with filleted corners of that radius instead of a smooth curve |
| `radius` | `0.014` | |
| `color` | `look.colors.pink` | any CSS colour |
| `on` | `1` | gas brightness 0..1 (feed `flicker`, `hum`, `letterOn`) |
| `reveal` | `1` | draw-on 0..1 along the tube; the head glows hot |
| `glass` | `true` | show the unlit glass ahead of the cut; `false` = the tube appears as it is drawn |
| `intensity`, `core` | `2.3`, `0.9` | emission and hot core strength (the core is near-white for light colours; red, blue and violet keep their colour) |
| `mount` | `true` | ends bend back into the wall with electrode boots; clips and posts behind |
| `standoff`, `supportEvery` | `0.07`, `0.45` | distance from the wall, metres between clips |
| `lights`, `spill` | `true`, `1` | coloured light on the wall, and its multiplier |
| `spark` | `true` | point light at the hot head while drawing |
| `tail` | `0` | > 0: only the last `tail` (fraction of the length) behind the head glows, like a light trail; use with `glass={false}` |
| `wave` | `null` | a `waveAt(...)` object: the tube is lit only within `radius` of `origin` along its own local x, with a bright front band in `wave.color` |
| `position`, `rotation`, `scale` | — | |

`neonPath(points, closed)` returns the curve, and `tubeHead(points, reveal, opts)` returns the position
`[x, y, z]` of the drawing head (or `null` when `reveal` is 0 or 1), for attaching `Sparks`. Give it the
same shape options as the tube (`closed`, `corners`, `radius`, `mount`, …). The result is in the tube's
own coordinates, without `position`: put the tube and its `Sparks` in the same `<group position>`.

### `<NeonText>`

A word bent in glass, one tube set per letter. Any bundled font, with accents, ñ, ¿ and ¡.

| prop | default | notes |
|---|---|---|
| `text` | — | `\n` for line breaks |
| `font`, `weight` | `'Inter'`, `700` | bundled fonts only (Inter, Outfit, Figtree, Poppins, Montserrat, Space Grotesk, Barlow, Barlow Condensed, Oswald, Anton, Bebas Neue, Playfair Display, Fraunces, Shrikhand, Caveat) |
| `size` | `0.5` | cap height in metres |
| `maxWidth`, `maxHeight` | `0` | > 0: the text shrinks (never grows) until its whole block fits this box in metres; `0` = no limit. The tube radius follows the fitted size |
| `color`, `on`, `reveal` | pink, `1`, `1` | each accepts a value, an array (per letter) or `(i, char) => value` |
| `stroke` | `'auto'` | `'outline'` traces the letter's contour; `'center'` bends one tube along its centre line; `'auto'` picks centre for thin or script fonts |
| `outline` | `0.025` | contour dilation (outline mode), as a fraction of the cap height |
| `radius` | `max(0.006, size·0.045)` | |
| `align`, `letterSpacing`, `lineHeight` | `'center'`, `0.08`, `1.5` | |
| `glass`, `intensity`, `core`, `mount`, `standoff`, `supportEvery`, `lights`, `spill` | as `NeonTube` | |
| `wires` | `false` | jumper wires between letters |
| `position`, `rotation`, `scale` | — | the baseline sits at `position.y` |

### `<NeonSign>`

A board on the wall with bolts, a transformer box with a red LED, leads and a power cable down to the
floor. Children are placed on the board's face.

| prop | default |
|---|---|
| `width`, `height` | `3`, `1` |
| `position`, `rotation` | `[0, 1.5, 0]`, — |
| `board`, `boardColor`, `gap` | `true`, `'#0c0c10'`, `0.05` |
| `transformer`, `cable`, `floorY` | `true`, `true`, `0` |

### `<NeonIcon>` and the icon catalogue

An icon bent in glass, one `NeonTube` per stroke, drawn in stroke order.

| prop | default | notes |
|---|---|---|
| `icon` | — | a name from `NEON_ICONS` or an icon object `{strokes: [{points, closed, corners}]}` |
| `size` | `1` | the larger side, in metres |
| `color`, `on`, `reveal` | — | `reveal` 0..1 runs over all strokes in order, as one pen. `on` is a value or a function `(k) => value` of the stroke index, so the strokes can strike one by one like letters |
| `radius`, `glass`, `intensity`, `core`, `lights`, `spill`, `spark`, `wave` | as `NeonTube` | only the first four strokes cast spill lights |
| `mount` | `true` | electrodes at the ends, as `NeonTube` |
| `bare` | `0.5` | closed strokes shorter than this (metres) are bent without electrodes, so rings and small loops stay whole. A large value (`10`) keeps every closed stroke whole. A stroke with `bare: true` is always bent without them |
| `position`, `rotation` | — | |

`NEON_ICONS` has 14 icons: `cup`, `wineglass`, `beer`, `scissors`, `heart`, `star`, `pizza`, `burger`,
`dumbbell`, `note`, `flower`, `key`, `camera`, `bicycle`. In an icon, points are 2D with y up, in any units;
`corners` > 0 makes straight runs with filleted corners, 0 a smooth curve. `neonIcon(icon)` returns
`{width, height, strokes}` scaled so the larger side is 1 and centred on the origin (it throws on an unknown
name). `iconHead(icon, reveal, {size, radius, mount, bare})` gives the drawing head for `Sparks`, like
`tubeHead`.

### A logo or a product of the business: `neonPicture()`

A picture of `public/` (PNG with or without transparency, JPG, WebP or SVG) bent in glass the way a sign
maker would, as an icon for `NeonIcon` / `iconHead`. It is slow (pixels and distance fields), so it is made
once and the frame is held meanwhile: call it through `useAsset` and mount the scene only when it has a value
(a `ThreeCanvas` must not be waiting for anything; see `useAsset` in `references/styles.md`, «Your logo and product photos»).

```jsx
import {neonPicture, NeonIcon, NeonPhoto, photoFrame, frameSize, useAsset} from 'invokard-studio/styles/neon';

const pic = useAsset(`neon:${file}`, () => neonPicture(file, {width: 2.5, height: 1.22, radius: 0.016}));
if (!pic) return null;                              // before the <NeonScene>: the frame waits for it
// pic.kind === 'icon':  <NeonIcon icon={pic.icon} size={pic.size} bare={10} ... />  (pic.width x pic.height metres)
// pic.kind === 'photo': <NeonPhoto image={pic.image} width={w} height={w / pic.aspect} color={pic.color} />
//                       + <NeonIcon icon={photoFrame(w, h)} size={frameSize(w, h)} bare={0} />
```

`neonPicture(name, {width, height, radius})` fits the drawing in `width` x `height` metres (a tall or square
one as tall as `height`, a wide one up to `width`) for tubes of `radius`, and resolves to
`{kind: 'icon', icon, size, width, height}` (pass `size` to `NeonIcon`) or, for a photo with a scene behind,
`{kind: 'photo', image, aspect, color}`. Made once per name and room. How it bends:

- **Thin parts** (narrower than `NEON_PICTURE.thin` = 2.6 tube diameters: letters, lines, stems, handles)
  get one tube along their middle (thinned skeleton, spurs pruned, branches joined through junctions,
  smoothed to the tightest bend glass takes, 1.2 diameters). A path that comes back to its start is a ring.
- **Bodies** (what a disc 2.6 diameters wide fits in, a morphological opening) get a loop just inside their
  edge, holes included; a part whose body is under a fifth of it stays thin all through (a letter is never half
  outlined). Inside a body, a tube follows each edge where one flat colour meets another (`posterize()` of
  `styles/shared.js`): a colour patch as thin as a stripe gets its middle line, the body's ground colour none,
  and the lines keep 1.5 diameters in from the outline.
- **Pointed shapes** (a star, a sparkle) are thin nearly all through, but one tube along their middle would
  make a cross: a part with no hole, at least `NEON_PICTURE.point` (1.2) diameters wide at its deepest point,
  which lies at its middle, and whose middle line runs `taper` (2) times shallower than that point or more, is
  outlined like a body, on its very edge (not inset), so its points stay.
- **Photos of products** (mean RGB distance to the flat colours over 14) follow their silhouette: gaps and
  frills under 1.5 diameters are closed, and only the 10 longest interior lines (6 diameters or more) stay.
- **Small print** (3 or more parts in a row, none taller than 3 diameters) is left out, with its accents and
  dots, and with any part that fits whole in the row's band (an Í whose accent joined it, too tall to count).
- **SVG**: elements that are only stroked are sampled from the file itself (`getPointAtLength`, in the page):
  each stroke is the middle of a tube. Fills, text and embedded images are drawn and traced as above. A
  filled `rect` covering the whole drawing is its background and is dropped.
- **Background**: transparency is kept; a plain light or uniform background is flooded from the border by
  `styles/image.js` (tolerance 44 RGB), and `clearHoles()` of `styles/shared.js` empties the patches of it the
  drawing encloses (the inside of an O).
- At most `NEON_PICTURE.strokes` (40) tubes: a busier drawing keeps its longest ones. Drawing order: row by
  row from the top, left to right, each part whole, outline first. An open stroke that ends within two tubes
  of another gets `bare: true` (no electrode, whose black return bend would cut into the other).
- Traced at 400 px on the long side, more for a wide logo (a tube is never under 8 px, up to 800 px).

`photoFrame(width, height, {gap, corner})` is the tube round a photo (an icon; pass
`size = frameSize(width, height)`). `<NeonPhoto image width height on intensity light color position>` is the
photo backlit in a steel box, like a menu board: under the bloom threshold, so it glows without blooming;
`on` lights it (use `flicker`), `color` tints the light it casts (its average colour).

The thresholds are in `NEON_PICTURE` (`work`, `thin`, `speck`, `print`, `hole`, `colors`, `margin`,
`photo`, `photoLines`, `strokes`, `point`, `taper`). A worked scene (an SVG logo bent in glass over a backlit photo) is the `Neon`
composition of `examples/styles/pictures/`.

### `<Sparks>`

Short-lived hot particles with gravity, re-launched deterministically from the frame number.

| prop | default |
|---|---|
| `at` | `(bornFrame) => [x, y, z] \| null`: the emitter position at the frame a spark was born; `null` = no sparks born then |
| `count`, `life` | `3` per frame, `16` frames |
| `speed`, `gravity` | `1.8`, `-6` |
| `size`, `color`, `intensity` | `0.016`, `'#ffc070'`, `4` |
| `floorY`, `seed` | `0`, `'sparks'` |
| `head` | `0`: > 0 also draws a hot sphere of that radius at `at(frame)` (a spark you can see flying) |

### City, characters and alley

A city drawn in neon, the things that live in it, and the box it hangs in. The city components work in
sign units: x = 0 is the centre of the skyline and y = 0 the street. Put them inside a `<SignBox>` (or any
group) to place them in the scene.

| export | what it is |
|---|---|
| `cityProfile({seed, count = 6, width = 2.4, height = [0.5, 1.5], heights, widths, roofs, kinds})` | `{points, buildings, roofAt}`. `points` is one continuous path from the street on the left to the street on the right, for one `NeonTube` (use `corners` ≈ 0.03). `buildings` are `{x0, x1, height, roof, peak}`. `roofAt(x)` gives the flat roof height at x, for walking on it. Roofs: `'flat'`, `'gable'`, `'stepped'`, `'tower'` (set-back storey + antenna). `heights`, `widths` and `roofs` fix values per building; the rest comes from the seed |
| `cityWindows(buildings, {seed, size, gap, margin, base, top, lit = 0.8, exclude})` | `[{x, y, w, h, order, tint}]`: a window grid per facade. `exclude: [[x0, y0, x1, y1], …]` keeps areas free for signs |
| `<CityWindows windows progress on wave color tint warm intensity z>` | all windows as one additive mesh. `progress` 0..1 runs the lighting sequence (each window stutters on in its turn); `on` dims them all; `wave` as on `NeonTube`; `warm` is the share in `color` (amber), the rest in `tint` (cold) |
| `crossPoints(size = 0.2, arm = 0.34)` | the 12 corners of a pharmacy cross; draw it with `<NeonTube closed corners={0.015}>` |
| `moonPoints(radius = 0.4, phase = 0.4, steps = 36)` | a crescent as one closed path; `phase` 0..1 = thin to fat |
| `<NeonCat position size facing walk stride jump tail tilt color on reveal glass eyes eyeColor blink>` | a cat in profile, feet at `position`. `walk` is the gait phase in cycles (animate it while it moves), `stride` the leg swing, `jump` 0..1 stretches the legs, `tail` the sway phase. `eyes` 0..1 lights the eyes on their own: they stay lit when `on` is 0. `blink` closes them |
| `<NeonCar road at y z size color on headColor tailColor trail trailOn>` | a car in profile driving `road = [xFrom, xTo]`, `at` 0..1 of the way; head and tail lights leave trails `trail` metres long. Put it at a `z` in front of the sign so its reflection falls on the floor |
| `<SignBox width height depth position glow sky shell wetness rain braces cable floorY led light lightColor gloss>` | a deep shadow-box sign on the wall: night-sky back panel and sides, a black mirror ledge that reads as a wet street, a frame, wall braces, a transformer with an LED and the cable. `glow` scales the sky and the inner light (0 = switched off). Children sit on the panel face, with x centred and y = 0 on the ledge |
| `<WallLamp position reach color intensity angle shade on target>` | a gooseneck lamp on the wall: plate, arm, enamelled shade and a warm bulb, with a spot aimed at `target` (default: the floor under it). Lights the wall and the wet floor before any tube is on |
| `<LightBox text font weight width height position color ink on intensity light>` | a back-lit sign panel with printed text (bundled fonts only), shrunk to fit the panel. `on` 0..1 (feed `flicker`); `color` the panel, `ink` the letters. Its light takes the lighter of the two. Next to lit tubes, a dark panel with light letters (`color="#1c1a1e" ink="#f0e2c6"`) keeps the neon in charge; a white panel is the brightest thing in frame and leaves a grey slab on the wet floor |
| `<Rain count area speed length wind color intensity seed loop>` | fine rain streaks in `area = [x0, x1, y0, y1, z0, z1]`. Each drop falls a whole number of times per `loop` frames (default: the composition), so a looping video has no jump |

### Motion helpers (pure functions of the frame)

| function | returns |
|---|---|
| `drawOn(frame, start, duration, ease?)` | 0..1 with a cosine ease in-out; feed `reveal` |
| `flicker(frame, seed, start, duration = 18)` | 0 before `start`, an uneven strike (first frame a full flash, faint embers between), then 1 |
| `hum(frame, seed, amount = 0.035)` | ≈1 with a slow, slight mains wobble; multiply `on` by it once lit |
| `letterOn(frame, i, {start, stagger = 8, duration = 14, seed})` | `flicker` for letter `i`, starting `stagger` frames after the previous one |
| `colorShift(frame, colors, {start, hold = 30, blend = 20, loop = true})` | `'#rrggbb'`, cycling through `colors` and blending in linear light |
| `blackout(frame, seed, start, duration = 20)` | 1 before `start`, then dying flashes that get rarer and weaker, 0 at the end; multiply every `on` by it |
| `waveAt(frame, {start, origin, speed = 0.08, width = 0.08, color})` | `{origin, radius, width, color}` for the `wave` prop: a front that grows `speed` metres per frame from x = `origin` |
| `waveOn(frame, x, {start, origin, speed, duration = 8, seed})` | `flicker` for an element at x, struck when the wave front reaches it |

## Motion recipes

- **Draw-on**: `reveal={drawOn(frame, 10, 60)}`. Keep `glass` on to show the empty tube first, or
  `glass={false}` for the "drawn with light" look. For a spark at the head, place the tube and
  `<Sparks at={(f) => tubeHead(points, drawOn(f, 10, 60))} />` in the same group. `tubeHead` returns
  `null` once the tube is complete, so the sparks die out by themselves.
- **Strike**: `on={flicker(frame, 'sign', 40)}`. Strike tubes at different starts; two tubes striking
  on the same frame look mechanical.
- **Hum**: once lit, `on={flicker(...) * hum(frame, 'sign')}`. Use a different seed per tube.
- **Letters**: `on={(i) => letterOn(frame, i, {start: 60, stagger: 8}) * hum(frame, 'word')}`. A stagger
  of 4-8 frames reads as one sign waking up. Above 10 it reads as typing.
- **Colour change**: `color={colorShift(frame, [look.colors.cyan, look.colors.violet], {start: 120,
  loop: false})}`. Use it on one element. Shift the whole sign and it looks like a disco.
- **Camera**: a slow push in (0.5-1 m over the whole clip, ease out) is enough. Fast moves smear the
  reflections.
- **Blackout**: `const down = blackout(frame, 'cut', 300, 22)` and multiply every `on` (and the
  `SignBox` `glow`) by `down`. Leave the cat's `eyes` alone and they are all that remains.
- **Wave of light**: `const wave = waveAt(frame, {start: 400, origin: x, color: look.colors.pink})`.
  Pass it to the skyline tube and to `CityWindows`; strike separate signs with
  `waveOn(frame, signX, {start: 400, origin: x})` so they light as the front passes them.
- **A city that is a sign**: build the scene inside `<SignBox>` with the camera close, inside the box opening
  (fov ≈ 66, camera y above twice the ledge height), then pull back to reveal the box on the wall. The
  Ciudad scene in `work/styles/neon/ciudad/src/index.jsx` (not shipped) does this in 555 frames.

## Rules and traps found in real renders

- **Thin tubes.** Real tubes are 8-15 mm. Above `radius` 0.02 at a 9 m camera they read as plastic
  pipes. Thickness comes from bloom, not from the radius.
- **Brightness comes from the core, not from more intensity.** Raising `intensity` washes the colour
  into white and floods the frame. To make a tube read hotter, raise `core` a little or leave it alone.
- **Many tubes means less haze.** The `haze` value scales only the widest bloom levels. With more than
  ~10 lit tubes in frame (a whole scene drawn in neon), set `bloom={{haze: 0.25}}`. Otherwise the
  overlapping glows tint the whole picture green or yellow.
- **Neutral tone mapping keeps the hue.** ACES shifts saturated pink and cyan towards white and orange.
  Use `'aces'` only for a deliberately filmic look.
- **Red stays red, blue stays blue.** A white core turned a red tube pink and a blue one lilac, so dark
  colours whiten less. They are too dark to pass the bloom threshold by luminance alone, so the glow also
  counts a pixel's brightest channel at half weight. Without that line they would have no halo.
- **Outline or centre line.** Bold sans fonts (Barlow Condensed, Anton, Bebas Neue, Inter 700) look best
  traced as outlines. Thin and script fonts (Caveat, light weights) must be bent along their centre line,
  which `stroke='auto'` does. If counters (the holes in A, B, O) close up, lower `outline`.
- **Reflections need a low sign and a pitched camera.** The wet floor only shows what is above it, from
  a camera slightly above and looking a little down. A sign placed above y ≈ 1.5 reflects off-frame.
  Put the main word low (y 0.8-1.2) and the camera 2.5-3.5 m high.
- **Before the letters light, the floor is dark.** The reflections are of the lit tubes. In a vertical
  frame, plan for the bottom third to stay mostly empty until the main word is on, or light the street
  first: a `WallLamp` and the `street` lamp aimed at the floor give the wall and the puddles light from
  frame 0.
- **The number of spill lights is constant.** Every tube keeps its point lights even when off (at
  intensity 0), so switching letters on and off never recompiles shaders. Do not mount or unmount tubes
  per frame; animate `on` and `reveal` instead.
- **Fonts.** `NeonText` and `LightBox` load their font through `invokard-studio/google-fonts` and hold the
  frame until the glyphs exist. Use only the bundled fonts listed above: anything else would need the network.
- **Accents, dots and tildes are tubes of their own.** In outline mode each small part of a letter (the
  accent, the dots of ü, the tilde of ñ, the dot of i) is traced apart and kept a tube's width away from the
  body, so dilation never merges them. Thin marks (an acute accent, a tilde) are bent along their centre
  line instead of as a flat loop.
- **Overhanging marks push the next letter.** A raised mark that leans right (the script í of Caveat) would
  float over a following comma and read as «;». The next letter on the line moves right until it clears
  it, and the line is re-centred.
- **Script accents and punctuation.** In centre-line mode a comma or an accent can split into a dot
  plus a bar. Check small punctuation in a still before a full render.
- **A glossy surface behind text mirrors the spill lights.** Each letter's light sits a little in front of
  it; on a glossy panel its reflection is a hot dot beside the letter, and next to a comma that dot reads as
  «;». The `NeonSign` acrylic has a satin coat for this reason. On any other glossy backing, pass
  `lights={false}` to small text.
- **Small loops are bent without electrodes.** A closed stroke shorter than one cap height (in text) or than
  `bare` (in icons) stays whole: the electrode gap would turn a dot or a counter into a hook. Script fonts
  under ~0.35 m still need `mount={false}`: the gap opens the o and the a.
- **Hide glass with `reveal={0}` and `glass={false}`.** Never with `visible` or by unmounting: a hidden
  group drops its spill lights, the light count changes and every material recompiles.
- **Two mirrors must not nest.** The `SignBox` ledge and the floor are both reflectors. Keep the camera
  higher than twice the ledge height and each one skips the other.
- **The inside of a `SignBox` is unlit on purpose.** A street lamp that reached the sky panel would tint
  it. The box has its own light at the opening (`light`, `lightColor`).
- **Loops.** `Rain` and the floor ripples repeat exactly over the composition. For a seamless loop, end with
  the camera and every `on`/`glow` back at their frame 0 values.

## Render cost

Measured on an RTX 3090 with 24 threads, `--concurrency 2`, the 1080×1920 Showcase (210 frames,
brick wall, wet floor, ~10 tubes and the 8-letter sign): 23.9 s in total, i.e. **0.11 s per frame**
of wall time (≈0.23 s per frame per tab). The floor's mirror pass renders the scene a second time, at
0.6× the view size.

The Ciudad scene (1080×1920, 555 frames, SignBox with two mirrors, rain, ~25 tubes) renders as JPEG stills
in two sessions at **0.033 s per frame** of wall time.

The neon ad template (`work/styles/neon/plantilla/`, 1080×1920, 300 frames: icon, two-line name, script
phrase, `LightBox`, `WallLamp`, rain) renders to MP4 with `--concurrency 2` in 24.1-24.6 s, **0.08 s per
frame**.
