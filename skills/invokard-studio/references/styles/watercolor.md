# Watercolor style — a 3D scene painted on paper

`import {...} from 'invokard-studio/styles/watercolor'`

## What it looks like and when to use it

A three.js scene that comes out as a watercolor on cold-press paper: the paper tooth everywhere, darker pigment at the
drying border of every wash, pigment settling in the valleys of the paper (granulation), neighbouring washes bleeding
into each other, wobbly hand-made borders, highlights that are the paper itself, shadows laid as a transparent glaze over
the base colour, and a faint pencil underdrawing. The painting can stop short of the frame with a ragged border, like a
sketch on a sheet.

Its signature motion is **the scene painting itself**: the pencil drawing is there from the first frame, then each wash
blooms from a seed point with a fractal front, sky first, objects after, while a light boil (the hand-drawn shimmer,
on twos) keeps the finished painting alive.

Use it for calm, warm, handmade stories: a place, a product in its world, a children's or travel tone, an explainer that
should feel crafted. Avoid it for fast cuts and fast camera moves (a wash needs a second or more to read), for dark
scenes (watercolor is light pigment on white) and for small UI-like detail (the wobble eats anything under ~8 px).

## Minimal example (works as it is)

`examples/styles/watercolor/src/minimal.jsx` — render frame 119:

```jsx
import React from 'react';
import {Composition, registerRoot, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {Hill, House, Paint, Tree, Wash, WatercolorScene, reveal} from 'invokard-studio/styles/watercolor';

const Painting = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <WatercolorScene width={width} height={height} margin={0.05}
      camera={{position: [6, 4, 9], target: [0, 0.8, 0], fov: 32}}>
      <Wash colors={['#8fb3dc', '#f1e0bd']} reveal={reveal(frame, 0, 40)} />
      <Hill radius={6} height={1.5} reveal={reveal(frame, 20, 40)} />
      <House roof="#7d93c4" reveal={reveal(frame, 40, 50)} />
      <Tree position={[-2.2, 0, 1]} reveal={reveal(frame, 60, 40)} />
      <mesh position={[2, 0.45, 1.3]}>
        <sphereGeometry args={[0.45, 48, 24]} />
        <Paint color="#e39aa6" reveal={reveal(frame, 70, 30)} from={[2, 0.9, 1.3]} spread={1} />
      </mesh>
    </WatercolorScene>
  );
};

registerRoot(() => (
  <Composition id="Minimal" component={Painting} width={1080} height={1350} fps={30} durationInFrames={120} />
));
```

```bash
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still examples/styles/watercolor/src/minimal.jsx Minimal out.png --frame 119
```

Any mesh works: give it a `<Paint>` instead of a three.js material. Meshes with another material are still drawn and
still pass through the watercolor, but they are lit as three.js lights them (only the style's sun, intensity π).

## How it works (enough to tune it)

Colours are **transmittance**: a pigment laid on white paper. Each colour becomes a density `D = -log(colour)`, the effects
add to or scale the density, and the pixel is `paper × exp(-D)`. That is why a highlight (D = 0) is exactly the paper and
why a shadow glaze darkens like a second transparent layer instead of mixing towards grey.

1. The scene is drawn with `Paint` materials: the Lambert result of the sun (N·L × cast shadow) picks between the wash,
   the wash under a `shadow` glaze (noisy, hand-painted terminator) and paper (highlight). Alpha carries `1 - granulation`,
   or `2 + 2 × glow` for pieces turned into lamplight (lit windows).
2. A normals-and-depth render of the same scene (reveals ignored) feeds the pencil.
3. One pass does the rest, in this order: wobble → wet-in-wet bleed → edge darkening (+ dry-brush skips) → mottling →
   granulation → lamplight → ragged margin → falling snow → wash-out → pencil → paper relief.
4. Only when `table` asks for it (zoom below 1, or a drop falling), a second pass lays the result as a sheet on a painted
   table, with a water jar, a brush and their shadows.

The paper and the pass noises live in screen space: they are the sheet. A 3D camera move would slide the painting over a
paper that stays still. To move the camera, keep the 3D camera still and move over the sheet instead: `table.zoom` and
`table.center` zoom the finished painting in 2D, and the table's own paper grain lives in table coordinates, so grain and
image move together (used in `work/styles/watercolor/pueblo`, 1 → 0.43 → 1 in 30 + 26 frames).

## API

### `<WatercolorScene>`

A full-frame `<ThreeCanvas>` (`flat`, `dpr` 1, PCF shadows) with a sun, a camera rig and the watercolor pass. Children are
three.js objects.

| Prop | Default | What it does |
|---|---|---|
| `width`, `height` | — | canvas size (the composition size) |
| `camera` | `{position: [6, 5, 9], target: [0, 1, 0], fov: 30, near: 0.1, far: 200}` | plain values, so it can be animated per frame |
| `light` | `[4, 7, 5]` | direction the sun comes from (world); intensity is fixed at π |
| `shadows` | `true` | cast shadows; every mesh casts and receives unless `userData.watercolorNoShadow` |
| `shadowBounds` | `9` | half-size (world units) of the square the shadows cover, centred on `camera.target` |
| `paper` | `1` | strength of the paper tooth relief and tone |
| `edgeDarkening` | `1` | pigment pooled at the drying border of washes (also dry-brush skips and the margin rim) |
| `granulation` | `1` | pigment settling in the paper valleys (scaled per material by its `granulation`) |
| `wobble` | `1` | hand-made irregularity of every border (1 = 4.5 px at 1080 on the short side) |
| `bleed` | `1` | wet-in-wet: neighbouring washes interpenetrate in irregular patches |
| `mottle` | `1` | low-frequency variation of pigment density inside washes |
| `boil` | `1` | the part of the wobble that changes every `boilEvery` frames (1 = 1.1 px); 0 = still |
| `boilEvery` | `2` | frames each boil "drawing" is held (2 = on twos) |
| `pencil` | `0.45` | opacity of the pencil underdrawing; 0 = none |
| `margin` | `null` | leave paper around the painting: a fraction, or `[left, top, right, bottom]` fractions; ragged border |
| `paperColor` | `'#fbf7ee'` | the sheet (and every highlight) |
| `pencilColor` | `'#6a6c78'` | graphite |
| `seed` | `0` | another sheet and another hand (moves every screen-space noise) |
| `boilCycle` | `0` | the boil repeats every N frames (0 = never). For a loop of 2N frames whose last frame must equal the first, N |
| `lamp` | `'#f5cf6a'` | colour of the lamplight of pieces with `glow` (lit windows); glazes laid over do not dim it |
| `halo` | `0` | 0..1 how much lamplight lightens the paint around a lit piece |
| `snow`, `snowTime` | `0`, `0` | falling flakes lifted out of the paint (0..1 how many) and the seconds they have been falling |
| `washOut` | `null` | `{from: [u, v], progress}`: water from a point lifts the painting back to white paper, with a tide line (0 → 1) |
| `table` | `null` | the sheet on a table: `{zoom, center, jar, brush, drop, wood, wood2, shadow, water, handle, bristle}` (below) |
| `reserve` | `true` | `true`: an unpainted piece is white paper and hides what is behind it (a watercolorist's reserve). `false`: it lets what is behind show and its wash is laid over that, so a late piece never leaves a white hole |
| `marginUnderText` | `false` | `true`: the `margin` cuts the painting but not the `PaintedText` laid over it, so texts can sit on the paper around the painting (a paper cover is drawn under the texts, with the same ragged border) |
| `dpr`, `style` | `1`, — | passed to the canvas |

`table` units are reference pixels of the sheet (1080 on its short side), origin at its centre, y up. `zoom` 1 = the sheet
fills the frame and the pass is skipped (exact passthrough); 0.43 shows a 9:16 sheet with room around it. `center` is
the table point at the middle of the frame. `jar: [x, y, r]` a water jar seen from above, `brush: [ax, ay, bx, by]` a
brush from its handle end to its tip. `drop: {at: [x, y], fall, size = 28, water = true, color}`: a drop falling onto
`at` as `fall` goes 0 → 1 (gone at 1); `water: false` makes it a pigment drop (default ultramarine). Colours are
pigments, as everywhere (defaults: light wood `'#e6cba8'` / `'#dcbc96'`).

Pixel sizes scale with the frame (`min(width, height) / 1080`), so a 4:5 and a 9:16 look alike.

### `<Paint>` and `watercolorMaterial(options)`

`<Paint>` goes inside a `<mesh>`; `watercolorMaterial()` returns the same material for code that builds meshes itself, and
`setPaint(material, options)` updates it in place (cheap, every frame).

| Option | Default | What it does |
|---|---|---|
| `color` | `look.pigments.sapGreen` | the wash, as laid on white paper (sRGB hex) |
| `shadow` | `look.shadow` (`'#8e8fc4'`) | colour of the glaze laid over the shadow side and cast shadows |
| `glaze` | `0.65` | strength of that glaze (0 = no shadows on this material) |
| `highlight` | `0.5` | how much of the fully lit part goes back to paper |
| `modelling` | `0.35` | how much the wash darkens away from the light (0 = flat wash) |
| `granulation` | `0.45` | how much this pigment granulates (0..1) |
| `reveal` | `1` | 0..1: how far the wash has spread; unpainted parts stay paper (they reserve; with the scene's `reserve={false}` they let what is behind show) |
| `from` | `[0, 0, 0]` | world point the wash spreads from |
| `spread` | `3` | world distance the wash covers at `reveal = 1` (the size of the object, roughly) |
| `seed` | `0` | another pattern of front, terminator and pigment flow |
| `glints` | `0` | 0..1 short dashes of paper left unpainted along x (light on water) |
| `snow` | `0` | 0..1 pigment lifted from the faces that look up, in patches that grow (snow settling) |
| `glow` | `0` | 0..1 the piece becomes the scene's `lamp` colour (a lit window) |
| `flatShading`, `side` | `false`, `FrontSide` | as in three.js (component props; set once) |

### `<Wash>`

A 2D wash over an area of the frame, behind the 3D scene: skies, backgrounds, colour fields. Washes multiply with each
other (glazes); `layer` orders them.

| Prop | Default | What it does |
|---|---|---|
| `colors` | `look.sky` (`['#8cb2dc', '#c9def0', '#fbf0d8']`) | 1–4 pigments from the top of the area to its bottom |
| `reveal` | `1` | 0..1 bloom from `from` |
| `from` | `[0.3, 0.85]` | seed point (uv, y up) |
| `area` | `[0, 0, 1, 1]` | `[x0, y0, x1, y1]` in uv, y up; its border is ragged |
| `edge` | `1` | raggedness of that border |
| `clouds` | `0.5` | soft horizontal shapes lifted back to paper |
| `granulation` | `0.8` | sky pigments granulate a lot |
| `variation` | `1` | how much the colour boundaries drift and the density mottles |
| `seed`, `layer` | `0`, `0` | pattern; draw order between washes |
| `bloom` | `null` | `{colors, from: [u, v], reveal, soft = 0.3}`: a second charge dropped into the wet wash (a sunset blooming into the blue); `soft` is the width of its front, a fraction of the area |
| `cloudColor` | `null` | tint the clouds with this pigment instead of lifting them to paper |
| `cloudBleed` | `0` | 0..1 the clouds feather into the wet sky |
| `splatter` | `0` | satellite drops around `from` from the first moment (the drop that started the wash) |
| `over` | `false` | lay it over the finished scene (an evening glaze) instead of behind it |

### `<Birds>` and `<Smoke>`

| Component | Props (defaults) |
|---|---|
| `Birds` | `birds []` — `[[u, v, span, beat], …]` up to 8: position in uv (y up), span in reference px, wing beat -1 (down) .. 1 (up), e.g. `Math.sin(frame / 3.3 + i)` · `color paynesGrey` · `strength 1` · `layer 0`. One-stroke "v"s over the scene, out of the pencil |
| `Smoke` | `position [0,0,0]` (world, the base of the plume) · `size [0.8, 2.4]` (world) · `time 0` (seconds: it curls and drifts with it) · `amount 1` (0..1 how far up it has risen) · `drift 0.15` · `seed 0` · `color '#b9b9c4'` · `strength 1`. A soft plume on a quad that faces the camera |

### Pieces

All take `reveal` (0..1) and paint their parts in order from one seed point; positions are world coordinates. Put them
straight in the scene, not inside moved groups (their seed points are computed from `position`).

| Piece | Props (defaults) |
|---|---|
| `Hill` | `position [0,0,0]` (its top) · `radius 5` · `height 1.6` · `color sapGreen` · `from` · `seed 1` · `granulation 0.5` · `snow 0` |
| `House` | `position` · `rotation 0` · `scale 1` · `wallHeight 1.6` · `ridge 2.6` · `wall yellowOchre` · `roof terracotta` · `door burntSienna` · `window cerulean` · `seed 2` · `chimney false` · `smoke null` (`Smoke` props for a plume from the chimney) · `lit 0` (0..1 lights the windows one by one) · `snow 0` (roof and chimney) — 2×2 plan, ridge along x, door and a window on +z, a window on +x, an upper window when `wallHeight` ≥ 2.1; walls → roof → details |
| `Tree` | `position` · `trunk 1` · `crown 0.9` · `color hookersGreen` · `bark rawUmber` · `lean 0` · `seed 3` · `snow 0` — crown → trunk |
| `Figure` | `position` · `facing 0.5` (radians about y) · `color '#eda24a'` · `eyes '#2c3140'` · `wave 0` (radians added to the raised arm) · `seed 4` |
| `Boat` | `position` · `rotation 0` · `roll 0` · `scale 1` · `hull burntSienna` · `sail '#f4efe4'` (`false`: a rowboat, an open curved hull with no mast or sail) · `seed 5` · `pencil true` (false: out of the underdrawing, for a boat that sails) |
| `River` | `points [[x, z]…]` · `y 0` · `width 1.2` · `widen 1.8` (width factor at the last point) · `color cerulean` · `from` (first point) · `seed 6` · `glints 0` |
| `SunDisc` | `position [8, 9, -12]` · `radius 0.9` · `color '#f6cf6a'` · `seed 7` · `pencil true` — flat, casts no shadow |
| `Sea` | `position [0,0,0]` (its centre) · `size [60, 40]` (along x, along z) · `round false` (true: an oval lake) · `color '#8fb4d6'` · `glints 0.6` · `from` · `seed 8` — flat water with dashes of paper |
| `Mountain` | `position` (its foot) · `radius 8` · `height 5` · `color '#9aa4c0'` · `snow 0` (share of the height under a snow cap) · `seed 9` — faceted rock, painted from the peak down |
| `Pine` | `position` · `height 2` · `radius 0.6` · `color '#5f8f72'` · `bark rawUmber` · `seed 10` — three stacked cones, top down |
| `Forest` | `position` · `size [10, 5]` (x, z) · `count 14` · `height [1.4, 2.4]` · `ground null` (`([x, z]) => y`, e.g. `(p) => hillHeight(p, hill)`) · `color` · `seed` — seeded pines, painted back to front |
| `OliveTree` | `position` · `size 1` (≈ 1.6 × size tall) · `color '#a7b07e'` · `bark '#8d7a63'` · `seed 12` — gnarled trunk under three silvery clumps; crown first |
| `PalmTree` | `position` · `height 3.2` · `lean 0.5` (along x) · `color '#7fa66a'` · `bark '#b59a74'` · `seed 13` — curved trunk, seven drooping fronds; fronds first |
| `Lighthouse` | `position` · `height 3` · `radius 0.42` · `color '#f4efe6'` · `stripe '#c8564a'` · `stripes 2` · `cap '#b0574a'` · `glow 0` (lantern) · `seed 14` — bottom up |
| `Building` | `position` · `rotation 0` · `width 1.6` · `depth 1.6` · `height 3` · `color '#e7c9a0'` · `cornice '#b98d6e'` · `window '#7f93b4'` · `lit 0` · `seed 15` — windows on +z and +x; wall, then cornice and windows |

`hillHeight([x, z], {position, radius, height, seed})` gives the height of a `Hill`'s surface at world `[x, z]`, to stand
houses and trees on it.

### `<PaintedText>` and `fitText`

Text written with a brush over the painting (inside `<WatercolorScene>`): line after line, left to right, with a wet
front; the pass then wobbles, edges and granulates it like any wash. It always fits its box.

| Prop | Default | What it does |
|---|---|---|
| `text` | `''` | any text: accents, ñ, ü, ¡ ¿, figures, `·`, `€` (the latin subsets of the bundled fonts) |
| `box` | `[60, 300, 960, 200]` | `[x, y, width, height]` in px of the frame, top-left origin; the text is centred in it |
| `font`, `weight` | `'Caveat'`, `700` | a family of `invokard-studio/google-fonts` (one of the 15 bundled ones keeps renders offline). The component loads it and holds the frame until it is drawn with it |
| `size`, `minSize` | `160`, `90` | the largest size tried, and the smallest before going to two lines |
| `maxLines`, `lineHeight` | `2`, `1` | up to 3 lines |
| `align` | `'center'` | or `'left'` |
| `color`, `strength` | `'#33405e'`, `1` | the pigment, and how much of it |
| `reveal` | `1` | 0..1: how far the brush has written (all lines share it, one after another) |
| `crisp` | `false` | no wet-in-wet bleeding into or out of it: small lines stay clean (it still wobbles and pools) |
| `seed`, `layer` | `0`, `0` | pattern; draw order between texts |

`fitText(ctx, text, w, h, {font, weight, size, minSize, maxLines, lineHeight})` is the fitting on its own (a 2D canvas
context): the largest size from `size` to `minSize` on one line, then on two lines split where they balance best, and
only then below `minSize`. It returns `{px, lines, width, height, ascent}` and never overflows the box.

### `<PaintedImage>`: a logo or a product photo, painted

A file of `public/` (PNG, JPG, WebP or SVG) painted on the sheet (inside `<WatercolorScene>`). It is loaded and its
plain background taken out by `styles/image.js` (`usePicture`, re-exported here with `PICTURE` and
`isPictureFile`; thresholds in `paper.md`, «Pictures»). First the paint under it is lifted back to the paper: its shape
and a thin rim, as masking fluid leaves, and part of the paint in an area round it. Then the picture is laid in as
washes, with pigment pooled at its edges and never quite even, and the pass wobbles, edges and granulates it like the
rest. A pale picture (a white logo) is left as paper inside a patch of `ground`. A photo with a scene behind it is
painted as a vignette: it fades out inside a strip of paper kept round it, whose border wanders like a wash painted
round a shape, under a light glaze of `ground` that ties it to the palette.

| Prop | Default | What it does |
|---|---|---|
| `src` · `picture` | `null` | a file of `public/` (`'logo.png'`, `'products/cake.webp'`), or a picture already loaded with `usePicture` (to lay it out by its aspect first) |
| `box`, `align` | `[60, 300, 960, 300]`, `[0.5, 0.5]` | `[x, y, width, height]` px of the frame (top-left origin): the picture is fitted in it keeping its painted aspect (`paintedAspect`) and placed by `align` (0 = left / top) |
| `reveal`, `sweep`, `from` | `1`, `false`, `[0.5, 0.3]` | 0..1: the paint arrives. `sweep`: left to right with a wet front, like a written line (a logo); otherwise it blooms from `from` (uv of the picture, y up): a light first wash, then the details |
| `simplify` | `0` | 0..1 flattens a photo into patches of colour (an edge-keeping filter weighted by coverage, then a light blur); 0 keeps a logo exact. A cut-out product reads well at 0.7, a photo with its scene at 0.45 |
| `whites`, `strength` | `false`, `1` | a product's whites are left as paper and its blacks softened; the amount of pigment |
| `halo`, `lift` | `0`, `0.85` | the lifted area round it (px; 0 = only the rim) and how much of the paint there it lifts |
| `ground` | Payne's grey | the patch round a pale picture (at least 14 px), and the glaze over a vignette |
| `shadow` | `0` | 0..1: the scene's light on a cut-out (a glaze over its left side) and its shadow at its foot (a product standing) |
| `pencil`, `sketch` | `0`, `1` | strength of a pencil sketch of its outline and main changes of tone, and its progress 0..1 (draw it before the paint). With `pencil` the pencil underdrawing of what it covers goes, and it is outlined in it |
| `granulation`, `crisp` | `0.35`, `false` | granulation of its pigment; `crisp`: no wet-in-wet bleeding in or out of it (a logo stays legible) |
| `seed`, `layer` | `0`, `0` | pattern; order between several pictures |

It is drawn after the margin cover and before the texts (render order 1060 + 2 × `layer`), so a product may stand on
the ragged border of the painting. While the file loads it returns nothing and the frame waits. `paintedAspect(picture)`
is the aspect it is painted at: a photo is cropped round its centre to between 3:4 and 7:5, a cut-out keeps its own.
`picture.js` holds the preparation (`paintable`: the colour on white and a mask with the coverage, a ramp round the
shape and the depth inside it, cached per size).

### Landscapes

Whole places that paint themselves, made of the pieces above, for a 9:16 frame. The upper part is left to the sky (room
for a title) and silhouettes stay below y ≈ 600 of 1920.

| Name | What it is (aliases) |
|---|---|
| `costa` | a white village on a hill by the sea, a lighthouse on a cape, a sailing boat and two rowboats |
| `montaña` | three snowy peaks, a meadow, a forest and a cabin with smoke (`montana`) |
| `campo` | far hills, a farmhouse with smoke and five staggered rows of olive trees (`campo con olivos`, `olivos`) |
| `ciudad` | two rows of town buildings, a river front with trees and a rowboat |
| `playa` | open sea with a sailing boat, a sandy beach and three palms |
| `lago` | snowy mountains, a forest on the far shore, a round lake with a rowboat (`lago con bosque`, `bosque`) |

```jsx
const place = landscape('costa');      // forgives capitals, spaces and missing accents; unknown names throw, listing the options
<WatercolorScene camera={place.camera} light={place.light} shadowBounds={place.shadowBounds} reserve={false} …>
  <Landscape kind="costa" frame={frame} paint={[20, 150]} life={[175, 238]} sky="#6f9fd0" accent="#f08a4b" />
</WatercolorScene>
```

`Landscape` props: `kind` · `frame` · `paint [20, 150]` (frames over which it paints itself: the sky takes the first 60,
then the place from the back to the front) · `life [180, 270]` (birds cross the sky and smoke rises; boats rock all
along) · `sky '#7fa7d6'` (the sky and, mixed, the water) · `accent '#f0a35e'` (the sunset that blooms into the sky, the sun,
some details) · `aspect 9/16` · `seed 0`. `landscape(name)` returns `{name, Scene, camera, light, shadowBounds, drop}`:
`drop` is the uv point the sky blooms from (land a first `table.drop` there). All share the camera
`{position: [0, 4, 36], target: [0, 0.6, 0], fov: 24}` and the light `[5, 7, 7]`.

**Adding a place.** Write a component that receives `{at, frame, accent, sea, life}` and returns pieces, and register it
in `LANDSCAPES` (in `landscapes.jsx`, or from a file of your own project imported before the composition renders).
`at(k, duration = 30)` is the reveal of a piece laid at `k` (0 = first, 1 = last) of the painting time; `life` is
`{t, seconds, rock(phase)}` (`t` 0..1 through the life window, `rock` a gentle roll). Rendered and checked as written:

```jsx
import React from 'react';
import {Boat, Hill, House, LANDSCAPES, Sea, hillHeight} from 'invokard-studio/styles/watercolor';

const hill = {position: [-3, 0.5, -9], radius: 4.5, height: 1.2, seed: 101};
const Puerto = ({at, accent, sea, life}) => (
  <>
    <Sea position={[0, 0, -10]} size={[80, 60]} color={sea} reveal={at(0, 40)} from={[8, 0, -30]} />
    <Hill {...hill} color="#cdc590" reveal={at(0.2)} />
    {[-4, -2.8, -1.6].map((x, i) => (
      <House key={i} position={[x, hillHeight([x, -9], hill), -9]} scale={0.35} wall="#f5f1e8"
        seed={110 + i} reveal={at(0.4 + i * 0.08, 24)} />
    ))}
    <Boat position={[1.5, 0, 0]} roll={life.rock(0)} hull={accent} reveal={at(0.9, 18)} />
  </>
);
LANDSCAPES.puerto = {...LANDSCAPES.costa, Scene: Puerto};     // same camera, light and drop point as costa
```

With that camera ground y = 0 is seen at y ≈ 772 (z = -40) to 1176 (z = 8) of 1920, and the frame is about ±4.9 units
wide at z = 0: keep pieces inside x ±4 and their tops below ~600 px, or they cross the title or leave the frame.

### Helpers and `look`

| Export | What it does |
|---|---|
| `reveal(frame, start, duration = 36)` | 0..1 progress of a wash with ease-out (fast while wet, slow as the paper drinks it) |
| `sub(p, a, b)` | a stretch of a progress: 0 until `a`, 1 from `b` — to stagger parts |
| `sway(frame, {period = 90, amplitude = 1, phase = 0, every = 2})` | gentle back-and-forth, held on twos like the boil |
| `screenPoint(camera, aspect, [u, v], distance = 40)` | world point seen at `[u, v]` (uv, y up) — to hang a `SunDisc` in a corner |
| `look` | `paperColor`, `pencilColor`, `shadow`, `sky`, `light`, `pigments` (ultramarine, cerulean, sapGreen, hookersGreen, oliveGreen, yellowOchre, lemon, burntSienna, rawUmber, terracotta, rose, paynesGrey), `pass` (the defaults above), `px` |

## Motion recipes

**A scene that paints itself.** One `reveal()` per piece, staggered, sky first:

```jsx
<Wash reveal={reveal(frame, -5, 56)} from={[0.24, 0.78]} />   {/* start < 0: frame 0 already has a first bloom */}
<SunDisc position={screenPoint(cam, width / height, [0.74, 0.76], 60)} radius={2.4} reveal={reveal(frame, 20, 30)} />
<Hill reveal={reveal(frame, 62, 46)} />
<House reveal={reveal(frame, 92, 56)} />
<Tree position={[-2.4, 0, 0.6]} reveal={reveal(frame, 108, 44)} />
```

The pencil shows the whole drawing from frame 0 (it ignores reveals), and unpainted objects stay as white paper, so the
sky stops at their silhouettes: that is how a watercolorist reserves, and it makes frame 0 a drawing, not an empty sheet.
Durations of 40–56 frames read as a wash spreading; under ~25 frames it reads as a wipe.

**Your own object.** `<Paint reveal={reveal(frame, 70, 30)} from={[x, y, z]} spread={size} />` — `from` is a world
point on or near the object (top-left reads natural: painters work from there), `spread` about its size. Several meshes
of one object share `from` and the same progress (or `sub()` stretches of it to order the parts).

**Boil.** On by default: part of the wobble changes every 2 frames. `boil={0}` freezes the painting; `boilEvery={3}` is
slower and more hand-drawn; `boil={2}` is nervous. Moving things look best held the same way: `sway()` holds on twos.

**Washes.** A sky is one `Wash` with a light bottom stop; a sunset is `colors={['#e9a0a8', '#f4c98e', '#fbf0d8']}`; a
field of colour behind a product is a `Wash` with `area`. Two washes over the same area glaze (multiply).

**A sky that blooms from a drop.** A pigment `table.drop` (`water: false`) falls onto the wash's `from` (table point
`[(u - 0.5) × width, (v - 0.5) × height]`), then the wash starts with `splatter={1}`, and a `bloom` charge of warm colour
spreads into it while `cloudBleed` goes 0 → 1:

```jsx
<Wash colors={['#86acd8', '#b7d0ea', '#e2e6ea']} reveal={reveal(frame, 12, 75)} from={[0.2, 0.655]} splatter={1}
  cloudColor="#cdbdd3" cloudBleed={sub(frame, 30, 90)}
  bloom={{colors: ['#8fb0d8', '#e6b3a6', '#f4c590'], from: [0.5, 0.48], soft: 0.4, reveal: reveal(frame, 30, 60)}} />
```

**Evening and lit windows.** Lower and warm the `light`, slide the `SunDisc` down behind a far hill (`pencil={false}`),
lay a warm `<Wash over area={[0, 0, 1, 1]} edge={0} clouds={0} granulation={0.3} />` and light the houses one by one with
`lit` (each house lights its windows in turn); `halo` softens the paint around them.

**Snow.** Ramp the scene's `snow` 0 → 1 over a second and give `snowTime` the seconds since it started; ramp `snow` on
the `House` roofs (staggered: `sub(p, i × 0.06, 0.7 + i × 0.05)`), `Hill`s and `Tree`s more slowly. Flakes and settled
snow are paint lifted back to the paper, never white paint on top. Cool the evening glaze as it comes (a blue dusk).

**The sheet on the table, washed off, back to the start (a loop).** Ease `table.zoom` 1 → 0.43, drop water onto the
painting (`table.drop`, 12 frames), run `washOut` from the same point 0 → 1 over ~40 frames, ease the zoom back to 1.
For the last frame to equal the first: `boilCycle` = half the length, everything that moves by itself frozen before the
camera move (a pure `Math.min(frame, freeze)` clock), and moving pieces out of the pencil (`pencil={false}`), because
the pencil is still there when the paint is gone. Pueblo's frame 554 equals its frame 0 pixel for pixel (PNG and JPEG).

**An ad on paper: the place, a name over the sky, the texts below.** `reserve={false}` (no white holes while the place
paints itself), `margin={[0.055, 0.1, 0.055, 0.365]} marginUnderText` (the painting stops at y ≈ 1219 and the texts sit on
the paper under it), a pigment `table.drop` on `place.drop` before the sky, then `PaintedText` for the name over the sky
and for the phrase and the small line under the painting (`crisp` for the small one). See
`work/styles/watercolor/plantilla/src/acuarela/` for the whole template.

**The business's logo and product in that ad.** The logo goes with the name over the sky: on its left when it is not
wide (under 1.9 : 1, up to 250 px high, 24 px in from the ragged border), above it when it is wide (up to 125 × 760 px,
the name taking the height left), in its place when there is no name; `halo={18} crisp sweep`, painted in the ink of
the texts right after the name. A logo that already carries the business's name takes the name's place and is painted
in the name's time (see «A logo that already carries the name is the name» in `references/styles.md`); if the big
text is a place («Cadaqués») rather than the business, the place stays and the logo is painted beside it. The
person's phrase and footer go in as they wrote them, even when they repeat the name. The product stands on the lower edge of the painting, centred (`box={[320, 868, 440, 340]}
align={[0.5, 1]}`), sketched in pencil first (`pencil={0.35}`, `sketch` over frames 86–112) and painted with the
foreground (`reveal(frame, 100, 64)`, `shadow={1}`, `whites`, `simplify={0.7}`, `ground` the sky colour). A photo with
its scene is a vignette a little larger and less simplified (`[250, 830, 580, 390]`, `simplify={0.45}`), whose paper
opens onto the paper under the painting. Keep both clear of the place's silhouettes: they start at y ≈ 600 and the sun
sits near (858, 800).

## Rules and traps (each one from a real render)

- **Clearing the render target to alpha 0 turned the empty paper black.** The renderer premultiplies the clear colour, so
  white at alpha 0 is black. The style stores `1 - granulation` in alpha and clears to white at alpha 1; if you add passes
  or render targets of your own around it, clear to opaque white.
- **Complementary colours graded evenly go grey.** A blue-to-beige sky turned grey in the middle (blue × beige transmits
  grey). `Wash` thins the pigment between two stops so the middle goes towards paper; for a clean sky still give it a
  light middle or bottom stop.
- **Reveal noise must scale with the piece.** A meadow 30 units wide broke into dozens of islands while it spread, with
  noise sized for a house. The front noise is now relative to `spread`: give `spread` the real size of the object.
- **A highlight-heavy material shows its cast shadows as dark blots.** The river (highlight 0.8) showed a tree's shadow as
  a dark blue pond, because in shadow the full pigment returns. Flat water: `highlight` ≤ 0.25, `glaze` ≤ 0.15,
  `modelling 0` (the `River` defaults).
- **Small dark parts lose their lit side to the paper.** A trunk with the default highlight came out white on its sunny
  side and looked broken. Dark, thin things: `highlight` ≈ 0.1 (the `Tree` trunk does that).
- **Pencil and paint show every gap in the model.** A crown with a flattened underside left paper between it and the
  trunk, and the pencil outlined the gap. Let parts overlap (the `Tree` trunk now runs up into its crown).
- **Light the scene from the painted sun.** With the sun painted upper right but lit from the front, a tree's cast shadow
  landed detached on the hill and read as a bush. Light from the sun's side (`light={[5, 9, -2]}` in the showcase) puts
  shadows under and in front of what casts them.
- **Custom geometry must face up/out.** A hill built with its triangles wound clockwise was culled and the frame showed
  empty paper (then black, before the clear fix) where it should be. Wind counter-clockwise seen from outside, or use
  `<Paint side={THREE.DoubleSide} />` for flat ribbons.
- **A wash showed up before it started.** Near its seed point the fractal offset makes the distance negative, so at
  `reveal = 0` a blob was already painted (an evening glaze appeared at frame 0). Fixed: nothing shows at `reveal` 0.
- **Unpainted pieces hide the sky behind them.** They reserve white paper, so a first bloom seeded behind the far hills
  was invisible for a second. Seed a sky where the sky is really visible at frame 0 (above the lowest silhouettes), or
  give the scene `reserve={false}`.
- **A glaze with a ragged area left a hole in the painting.** An `over` glaze whose area ended inside the painting
  showed its own ragged edge as a light patch. Give it the full frame and `edge={0}`; the painting's `margin` trims it.
- **A loop broke where something moved.** The pencil ignores reveals, so a boat or a setting sun leaves its lines where
  it is at the last frame. `pencil={false}` on whatever moves; freeze time-based motion before the end.
- **A near camera pushes the foreground under Instagram's buttons.** With fov 36 at 19 units, a river in front of the
  hill landed at y ≈ 1600 of 1920. A far, narrow camera (fov 22 at ~36 units) flattens depth and keeps village and
  river between y 600 and 1330.
- **The MP4 of a loop is not pixel-identical at both ends.** Rendered frames 0 and 554 are identical; in the H.264 file
  they differ (max 28/255, mean 2.6/255) only because one is a key frame and the other is predicted.
- **A margin cuts texts too.** The pass trims everything outside `margin`, so a phrase written under the painting
  vanished. `marginUnderText` lays clean paper over the scene outside the margin before the texts and lets them through.
- **That paper cover once broke determinism.** Its border was a hard threshold of noise: whether the 3D target used was
  the first or the second of the composer (it alternates when the table pass switches on and off) flipped a few border
  pixels by up to 165/255. The cover is now blended over 1.5 px, and the same frame matches after any history (≤ 1/255).
- **A font that arrives late is never drawn.** The 3D canvas redraws only when the frame number changes, so a single
  `still` showed the text in a fallback serif. `PaintedText` asks for its font while rendering, holds the frame and
  redraws the canvas once the font is in; check new texts with a lone `still`, not only inside a sequence.
- **Small text grew ghosts.** Wet-in-wet bleeding pulls a faint copy of thin letters 15 px aside, which dirties a 40 px
  line. `crisp` keeps the bleeding out of that text (and out of the paper around it).
- **A backlit place goes lilac.** With the light behind the scene every wall faced away from it and took the shadow
  glaze. The landscapes light from the front right (`[5, 7, 7]`) even with the sun painted on the right of the sky.
- **A rowboat read as a plank.** The sailing hull is a flat slab that the sail hides; without the sail the low camera
  of a landscape saw only its side, a brown strip on the sea. `sail={false}` now builds an open hull (the lower half
  of a long ellipsoid, rim above the water), curved from the side and with a little of its inside showing.
- **Module-level code in a piece file cannot read `look`.** `index.jsx` re-exports `pieces.jsx` and `landscapes.jsx`,
  which import from it: at load time `look` is still undefined there (`Cannot read properties of undefined`). Read
  `look.pigments.x` inside components, never into a top-level constant.
- **A shader that does not compile draws nothing, silently.** The engine reports page errors, not console ones, so a
  `PaintedImage` with a variable named `patch`, `cast` or `half` (reserved words in GLSL ES 3.00, like `sample`,
  `filter`, `input`, `output`, `common`, `inline`) rendered as if it were not there. When a new piece shows nothing,
  check its identifiers first.
- **The pencil of the place crossed the product.** The underdrawing comes from the normals and depth of the 3D scene,
  so the outline of a sailing boat behind a vignette showed through the photo. A picture with `pencil` draws a flat card
  into that pass where it is (a vignette: its paper), which erases what it covers and outlines it.
- **That card cannot fade.** Blended in softly, it left a grey band of pencil round the photo: the edge finder compares
  normals as unit vectors and depths relatively, so any mix of two of them reads as an edge. The card is hard and has
  the exact shape of the paper kept; its outline lies on the border of the wash, where a pencil line belongs.
- **A photo painted with its scene over the place read as a smudge.** Faded straight into the sea, its colours mixed
  with the water into mud; with a torn white border it looked like a photo stuck on. A strip of paper of changing
  width between the photo and the wash, with a border that wanders in wide waves (no fine fraying), reads as a vignette.
- **A pale patch round a logo looked like a sticker.** Lifting the whole area evenly gave a white label with a torn
  edge. Two levels read as blotted paper: a thin rim of clean paper round the shape, then a soft, wandering area where
  85 % of the paint is lifted.
- **Simplifying a photo left blocks.** An edge-keeping filter on a cut-out took the transparent pixels as colour and
  printed squares on the edges; weighted by coverage, followed by one light blur, it gives patches of colour. Two
  blurs made it mush.
- **Determinism.** The same frame rendered twice, and with `INVOKARD_BUNDLE=safe`, gives identical PNGs (checked pixel by
  pixel). Boil measured on the MP4: mean change 0.65/255 between boil drawings, 0.01/255 between held frames. In Pueblo a
  frame rendered after others in the same tab differed from its fresh still in 1 pixel by 1/255 (inside a smoke plume).

## Cost

Measured on an RTX 3090 (24 threads), 1080×1920, `render --concurrency 2`: 210 frames in 21.3 s, **0.10 s per frame**
(about 0.2 s per frame in each tab). A `still` takes ~4 s, mostly start-up. The pass does ~45 texture reads and a few
procedural noises per pixel; shadows render a 2048² map per frame.

The `acuarela` template (a landscape, three texts, `marginUnderText`, `reserve={false}`): 300 frames in 33–34 s with
`render --concurrency 2`, **0.11 s per frame**. With a logo and a product: 34 s against 32 s
without them; preparing a picture (decoding, background, simplifying) is done once per render.

Pueblo (6 houses, 8 trees, river, boat, birds, smoke, snow, table): 555 frames as JPEG stills in two processes of one
tab each, 18.6 s wall (**0.034 s per frame of wall time**, ~0.067 s per frame in each tab); the MP4 with
`render --concurrency 2`, 57 s (**0.10 s per frame**, PNG capture and encoding included).
