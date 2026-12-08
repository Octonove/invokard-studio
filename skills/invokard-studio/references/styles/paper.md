# Paper style — cut card and pop-up books

`import {...} from 'invokard-studio/styles/paper'` (the folder `animation/styles/paper/`). A 3D scene drawn by the
animation engine that looks like coloured card stock photographed on a table in a room lit by a warm lamp.

## 1. What it looks like and when to use it

- **Matte card** with grain, fibres and a slight tooth (bump from the grain), never a plastic highlight.
- **Visible thickness** on every cut-out, with the **cut edge one step darker** than the face, and cuts that are not
  perfectly straight.
- **Prints** with the fill ink a few pixels out of register against the outline ink: stripes, dots, ink hatching,
  stone, wood, water, roof tiles, book cloth, page edges and whole printed maps.
- **Warm key light from one side, cool fill and a pink/brown hemisphere**, so shadows come out coloured (green on grass,
  warm brown on cream walls), soft, plus a **contact shadow** under each piece.
- **Tilt-shift** inside the engine: a sharp horizontal band and a blur that grows above and below it, plus a light
  vignette and warmth.
- **Pop-up motion**: pieces lie flat on a printed page and rise on a hinge, staggered from near to far, with a short
  bounce; they can fold back flat; a book opens and closes.

Use it for explainers, storybook openers, maps that come alive, "how it works" scenes, products shown as a small
world. Not for photoreal product shots or anything that needs glossy materials.

Showcase and the cross-style reference scene: `examples/styles/paper/src/index.jsx`.

## 2. Minimal example (works as is)

`src/index.jsx` of a project (`package.json` = `{"private": true, "type": "module"}`):

```jsx
import React from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'invokard-studio';
import {PaperScene, PaperTable, PaperPage, PopUp, PaperHouse, PaperTree, PaperBanner, Hanging, PaperCloud, map, look, orbitCamera,
  depthStagger} from 'invokard-studio/styles/paper';

const P = look.palette;
const page = map({size: [8, 6], regions: [{points: [[-3.6, -2.6], [3.6, -2.6], [3.6, 2.6], [-3.6, 2.6]], fill: P.leafLight, ink: P.leafDeep, pattern: 'grass'}]});

const Village = () => {
  const frame = useCurrentFrame();
  return (
    <PaperScene camera={orbitCamera(frame, {target: [0, 0.6, 0], yaw: [-12, 6], pitch: [36, 32], distance: [15, 13], to: 89})} tiltShift>
      <PaperTable />
      <PaperPage width={8} depth={6} print={page} />
      <PopUp at={8} depth={1.2} squash shadow={2.2} position={[-0.8, 0.02, 0.3]}>
        <PaperHouse width={1.4} depth={1.2} height={1} roof={0.7} chimney={[0.35, -0.3]} />
      </PopUp>
      {[[1.4, -0.6], [2.2, 0.4], [-2.4, -0.8]].map(([x, z], i) => (
        <PopUp key={i} at={depthStagger(-z, {near: -1, far: 1, start: 14, end: 26})} squash shadow={1} position={[x, 0.02, z]}>
          <PaperTree kind={i % 2 ? 'pine' : 'round'} trunk={0.5} radius={0.45} seed={i} />
        </PopUp>
      ))}
      <PopUp at={30} position={[0.9, 0.02, 1.2]}><PaperBanner /></PopUp>
      <Hanging length={2.2} position={[0.4, 5, -1.5]}><PaperCloud seed={2} /></Hanging>
    </PaperScene>
  );
};

registerRoot(() => <Composition id="Village" component={Village} width={1080} height={1350} fps={30} durationInFrames={90} />);
```

```bash
INVOKARD_OFFLINE=1 node <skill>/animation/cli.mjs still src/index.jsx Village out/village.png --frame 89
```

## 3. Conventions

- World units, y up. The page (or table) is y = 0; the default camera looks along −z, so **+z is toward the viewer**.
- **Cards** are outlines `[[x, y], …]` (y up) extruded by `thickness`, centred on z = 0. Face UVs are the outline
  coordinates in world units (× `uvScale`), so a print's `repeat` is "tiles per world unit".
- Everything animated takes its pose from `useCurrentFrame()` only. Caches (textures, geometries, materials) are keyed
  by their arguments, so building the same piece every frame costs nothing.

## 4. API

### Stage

| Export | Props (default) | What it does |
|---|---|---|
| `PaperScene` | `camera` ({position [0,8,12], target [0,0,0], fov 30, near 0.1, far 400}) · `width`/`height` (composition size) · `background` (`look.background`) · `light` (overrides of `look.light`) · `shadowArea` (12) · `shadowTarget` (camera target) · `tiltShift` (false · true · {center, band, ramp, radius}) · `vignette` (0.35) · `warmth` (0.5) · `dpr` (2) · `children` | Full-frame `<ThreeCanvas>` (flat, PCF shadows) with the paper light, the room colour and the post-processing. Recompute `camera` each frame to move it. |
| `look` | `palette`, `light` {key #FFD9A0, keyIntensity 1.05, azimuth −50°, elevation 34°, fill #BFD2EE 0.3, sky #EBC8B4, bounce #94664E, hemiIntensity 0.55, shadowRadius 5, shadowMapSize 4096}, `card` {thickness 0.03, edge 0.72, rough 0.008}, `grain` {scale 1.6, amount 0.2, mottle 0.7, bump 0.0012}, `pop` {damping 13, stiffness 170, mass 1}, `tiltShift` {center 0.5, band 0.16, ramp 0.22, radius 14}, `vignette` 0.35, `warmth` 0.5, `background` #3A2C25, `dpr` 2 | Palette and defaults. `light.azimuth` is degrees around y from +z; negative = from the left. Tilt-shift `center`, `band` (half height of the sharp band) and `ramp` are fractions of the frame height from the top; `radius` is the largest blur in output pixels. |
| `PaperTable` | `size` (80) · `color` (#8A5A3B) · `print` (wood) · `repeat` (10) | The wooden board under everything, at y = −0.002. |
| `PaperPage` | `width` (10) · `depth` (10) · `thickness` (0.02) · `color` · `print` | A loose printed sheet lying on y = 0 (top at y = thickness). |
| `PaperBook` | `t` (1: 0 closed, 1 open flat) · `width` (8) · `depth` (5.5, each page) · `pages` (0.22) · `cover` (0.06) · `overhang` (0.12) · `cloth` · `endpaper` · `pageColor` · `farPrint` · `nearPrint` · `near` (node) · `children` | A book on the table, gutter along x at z = 0. `children` stand on the far page (z < 0, y = 0 is the page surface); `near` is glued to the near page and turns with it when the book closes. `bookPageHeight({pages, cover})` gives the page height above the table. |

### Cards and pieces

| Export | Props (default) | What it does |
|---|---|---|
| `PaperCard` | `points` (rect 1×1) · `thickness` (0.03) · `color` · `print` · `edge` (0.72) · `edgeColor` · `rough` (0.008) · `seed` · `holes` · `uvScale` (1) · `glow` · `emissive` · `castShadow` · `receiveShadow` · group props | The basic cut-out. With a `print`, pass `color` (or `edgeColor`) as the print's main colour so the cut edge matches. |
| `PaperBox` | `size` ([1,1,1]) · `color` · `print` | A folded block (posts, chimneys, decks). |
| `PaperHouse` | `width` (2, along x) · `depth` (2) · `height` (1.6) · `roof` (1, ridge above the walls) · `overhang` (0.14) · `wall` · `wallPrint` · `roofColor` · `roofPrint` (tiles) · `door` · `doorWidth` · `windows` ([[x, y]…]) · `windowColor` · `frameColor` · `chimney` ([x, z] or null) · `thickness` (0.04) · `seed` | Four wall cards (gables on ±x, ridge along x), two roof cards whose cut edge shows, door and windows glued on the +z front. `chimneyTop({height, roof, depth, chimney})` = where smoke starts. |
| `PaperTree` | `kind` ('round' · 'pine') · `trunk` (1) · `radius` (0.9; crown centre at trunk + radius) · `color` · `light` · `trunkColor` · `seed` · `crossed` (true) · `thickness` (0.04) | Two crossed cards, each with a lighter layer glued on both sides, crown printed with ink hatching. |
| `PaperHill` | `width` (8) · `height` (2) · `color` · `ink` · `seed` · `thickness` (0.06) | A hill silhouette card with hatching. Layer three at different depths. |
| `PaperMound` | `radius` (5) · `top` (3) · `height` (0.2) · `layers` (4) · `colors` · `seed` | Stacked contour layers (layered-card topography); the top surface is at y = height. |
| `PaperRock` | `size` (0.5) · `color` · `seed` | A faceted folded-paper rock. |
| `PaperCloud` | `width` (2) · `height` (0.9) · `color` · `seed` | Two layered cloud cards, top at y = 0 (made to hang). |
| `PaperFlame` | `height` (0.8) · `width` (0.4) · `cards` (3) · `at` (0) · `seed` · `color` · `core` | Layered flame tongues (emissive) that flicker; they grow in over 8 frames from `at`. |
| `PaperSmoke` | `from` (0) · `until` (∞) · `every` (6) · `life` (80) · `rise` (0.9/s) · `drift` ([0.3, −0.15]/s) · `size` (0.28) · `color` · `dark` · `seed` | Card puffs that rise, curl, grow and shrink away; they always face the camera. |
| `Scraps` | `at` · `origin` · `count` (30) · `colors` · `speed` (3) · `up` (3.5) · `size` (0.12) · `spread` (2π) · `direction` (0) · `ground` (0) · `seed` | A burst of paper bits that tumble and land flat. |
| `PaperBanner` | `width` (0.8) · `height` (0.45) · `color` · `stripe` (null for none) · `pole` (1.4) · `segments` (6) · `amp` (0.35) · `speed` · `seed` | A swallowtail flag on a pole that waves as a chain of hinged card strips. |
| `PaperBunting` | `from` · `to` · `count` (9) · `colors` · `sag` (0.18) · `size` (0.16) · `amp` · `speed` · `seed` | Pennants on a sagging string, each swinging. |
| `ContactShadow` | `width` (1) · `depth` · `opacity` (0.5) · `color` (umbra) · `y` (0.004) | A soft blob under a piece. |
| `Wire` | `from` · `to` · `radius` (0.006) · `color` | A thin dark wire. |
| `Hanging` | `length` (2) · `sway` (0.05 rad) · `twist` (0.15) · `speed` · `seed` · `wire` (true) | Hangs its children on a wire below this point, swinging like a light pendulum. |
| `Billboard` | group props | Turns its children to the camera (used by the smoke). |

### Pop-up and motion (pure functions of the frame)

| Export | Signature | What it does |
|---|---|---|
| `PopUp` | `at` · `foldAt` · `foldFrames` (16) · `progress` · `config` (POP) · `lie` (0) · `depth` (0.1) · `squash` · `shadow` · `shadowOpacity` (0.5) | Lies flat toward −z (turned by `lie` radians), rises on a hinge on the back edge of a `depth`-deep footprint from frame `at`; past upright it leans on the front edge, so nothing crosses the page. `squash`: a piece with volume comes folded flat and opens as it rises. `foldAt`: folds back flat. `progress` drives it directly. `shadow`: width or [w, d] of a contact shadow that fades in with it. |
| `popUp(frame, {at, foldAt, foldFrames, config, fps})` | → 0…≈1.12…1 | The hinge value PopUp uses. |
| `depthStagger(value, {near, far, start, end})` | → frame | The start frame from a depth: near → `start`, far → `end`. |
| `flutter(frame, {amp, speed, seed})` | → value | Smooth noise wander (flags, hanging cards). |
| `settle(frame, at, {amp, freq, decay})` | → value | A damped wobble after `at`. |
| `bob(frame, {amp, roll, period, phase})` | → {y, roll, pitch} | A boat on paper waves. |
| `bookOpen(frame, {openAt, openFrames, closeAt, closeFrames})` | → t | 0 closed … 1 open, eased; feeds `PaperBook t`. |
| `orbitCamera(frame, {target, yaw: [a, b], pitch: [a, b], distance: [a, b], fov, from, to})` | → camera | An eased orbit + push, at rest before `from` and after `to`. Degrees; yaw 0 looks along −z. |
| `held(frame, every)` | → frame | Stop motion (from shared.js): `popUp(held(frame, 2), …)` animates on twos. |
| `foldSchedule(values, times, {descending})` | → foldAt per piece | Folds a set before a book closes, by groups: `values` (z on the page, distance to the gutter…) are sorted and split into `times.length` equal groups; the first group folds at `times[0]`. |
| `cameraPath(frame, keys)` | → camera | Keys `[{frame, position, target, fov}]`: a smooth curve through every pose, holding before the first and after the last. Also good for any path (`{frame, position, target: position}`), e.g. a flight. |

### Figures, flight and the dragon

| Export | Props / signature (default) | What it does |
|---|---|---|
| `PaperFigure` | `team` ('red' · 'blue') · `color` · `trim` · `shield` (null: none) · `emblem` · `weapon` ('spear' · 'sword' · 'bow' · 'banner' · null) · `headgear` ('helmet' · 'hood' · 'crown' · null) · `pose` (0–1: weapon raised / bow drawn) · `size` (1 ≈ 1 unit tall) · `skin` · `flag` · `seed` | A layered card person facing +z, feet at y = 0: legs, tunic (darker back), belt, head, arms, weapon, round shield with a cross. Put it in a `PopUp` (`lie={Math.PI}` makes it fall backward, flat). |
| `PaperSoldier` · `PaperArcher` | as `PaperFigure` | Spear + helmet; bow + hood, no shield. |
| `TEAMS` | `{red, blue}` → {color, trim, shield, emblem} | Team colours. |
| `PaperHorse` | `color` · `mane` · `cloth` · `trim` · `gallop` (0–1 blend) · `run` (frame-like phase) · `size` · `seed` | A profile horse facing +x. |
| `PaperKnight` | `team` · `color` · `trim` · `horse` · `gallop` · `run` · `lance` (0 raised … 1 couched) · `size` · `seed` | A rider on a `PaperHorse`, facing +x. |
| `arc(frame, {at, frames, from, to, height})` | → {position, direction, u, landed} or null | A throw: constant horizontal speed, `height` above the straight line at mid-flight. |
| `aim(direction)` | → quaternion | Turns local +x along `direction`. |
| `Flight` | `at` · `frames` · `from` · `to` · `height` · `aimed` · `spin` · `hold` · `children` | Carries its children along `arc`; hidden before `at`; hidden after landing unless `hold`. |
| `PaperArrow` | `length` (0.6) · `color` · `head` · `fletch` · `seed` | Tip at the origin, shaft along −x (so +x points forward with `aim`). |
| `Volley` | `at` · `shots` ([{from, to, delay, frames, height, vanish}]) · `linger` (24) · `sink` (10) · `length` · `color` · `fletch` · `seed` | A volley of arrows: shots with `vanish` disappear on landing (they hit someone); the rest stick in the page, then sink through it. |
| `PaperDragon` | `wing` (rad; + = up) · `open` (0 folded … 1 spread) · `neck` · `head` · `jaw` (0–1) · `tail` (phase) · `tailAmp` · `legs` (0 standing … 1 tucked) · `size` · `colors` (DRAGON) · `mouth` (node at the jaw) · `seed` | A red-and-gold dragon in profile facing +x, origin at the body centre, feet `DRAGON_FEET × size` below it. Wings are faceted pleated fans (light/dark facets on both sides) with gold ribs; the far wing mirrors the near one. |
| `flapAngle(frame, {down, rate, amp, base, fps})` | → wing angle | A flap with the wing fully down at `down` and every 1/`rate` s after. |
| `PaperBreath` | `from` · `until` · `every` · `life` · `speed` · `spread` · `droop` · `size` · `seed` | Fire as flame cards streaming along the local +x (put it in `mouth`); world-placed, they keep flying after the head turns. |
| `FlyingShadow` | `width` (4) · `opacity` (0.45) · `color` · group props | A soft winged silhouette lying on the page (head toward +x) for something passing over. Keep the wingspan inside the frame (width ≈ 60 % of the visible field) or it reads as a dimming, not a shape. |

`PaperCard` also takes `back` (a colour or `{color, print}`): a different print on the back face (a lowering
drawbridge, a page turning). The back print reads mirrored. `PaperBanner` takes `unfurl` (0 folded like an accordion
against the pole … 1 open; drive it with a spring).

### High street, signs and printed text (`shop.jsx`)

| Export | Props / signature (default) | What it does |
|---|---|---|
| `PaperShopfront` | `width` (3) · `height` (2) · `depth` (1) · `wall` · `trim` (frames, cornice, roof) · `awningColors` ([stripe, stripe]) · `awning` (0 folded up … 1 open) · `interior` · `sill` (`SHOPFRONT_SILL` = 0.55) · `display` (nodes) · `seed` | A shop: front with a big window hole, side walls, flat roof and cornice, dark interior with a shelf, striped awning hinged over the window with a scalloped valance. Origin at the bottom middle of the front face; the body goes back to z = −depth. `display` nodes stand on the shelf, evenly spaced. The band under the window (0 … sill) is free for a plate. |
| `PaperSign` | `text` · `font` ('Fraunces') · `weight` (800) · `width` (3) · `height` (1) · `color` · `ink` (null: automatic) · `border` (colour of a double frame line, or null) · `size` (height·0.6) · `minSize` · `maxLines` (2) · `lineHeight` (1.04) · `pad` ([x, y]) · `shift` ([0, 0]) · `thickness` · `points` · `back` · `seed` | A card with words printed on it, origin at the middle of its bottom edge, facing +z. The frame is held until the font is loaded (`usePrintFont`). `shift` moves the words off centre (world units): with `pad` it fits them beside or under something glued on the card, such as a logo. |
| `PaperStandard` | `text` · `font` · `weight` (700) · `width` (3.6) · `height` (0.7) · `color` · `ink` · `size` · `panels` (6) · `unfurl` (0 pleated stack … 1 flat) · `tail` (fork depth) · `seed` | A ribbon banner with forked tails, hung by the middle of its top edge. It folds into its middle as an accordion; one print runs across every panel, so the words read whole only once it is open. Drive `unfurl` with a spring. |
| `PaperStreetLamp` | `height` (2.2) · `color` · `glass` · `glow` | A post on a base with a glowing four-pane lantern and a pyramid roof. Origin at the foot. |
| `PaperBird` | `color` · `wing` · `beak` · `flap` (rad above level; −0.15 resting) · `seed` | A small bird in profile (head toward +x), origin at its feet, two wing cards hinged along the back. Swing `flap` to fly; perch it on a wire. |
| `SHOP_ITEMS` · `PaperShopItem` | `kind` ('bread' · 'loaf' · 'cake' · 'croissant' · 'flowers' · 'pot' · 'books' · 'clothes' · 'shoes' · 'glasses' · 'coffee' · 'wine' · 'gift') · `size` (1 ≈ 0.5 tall) · `color` · `seed` | Shop-window goods, layered cards standing on y = 0, facing +z. `kind` is a key or a function `({color, seed}) => cards`: an animation draws its own goods that way, without touching the style (the template's NOTAS.md has a worked example). |
| `ShopCard` · `ellipse` · `capsule` · `trapezoid` · `turned` | `ShopCard`: `p` (outline) · `c` (colour) · `z` (layer offset, 0.01–0.03) · `t` (thickness, 0.02) · `s` (seed) · `ellipse(rx, ry, {x, y, n, from, to})` · `capsule(w, h, {x, y})` · `trapezoid(bottom, top, h, {y})` · `turned(points, angle, [ox, oy])` | The card and the outlines the goods are made of, for drawing new ones that match. |
| `textPrint({text, font, weight, width, height, color, ink, border, size, minSize, maxLines, lineHeight, pad, shift})` | → {texture, fit} | The print behind `PaperSign`, for a card made with `rect(width, height)` (or any outline inside it). `fit.size` × pixels-per-unit on screen is the font size in pixels. |
| `fitText(text, {width, height, size, minSize, maxLines, lineHeight, prefer: 1.12, measure})` | → {lines, size, width, height, baselines, small} | One line, or the two most balanced lines when that prints at least `prefer` × bigger; a separator (· \| • – —) at the break is dropped. Never cuts: below `minSize` it still shrinks and sets `small` (textPrint then warns in the console). |
| `usePrintFont(font, weight, text)` | → ready | Loads a bundled family (`invokard-studio/google-fonts`) and holds the frame until the canvas has been drawn with it. Inside `PaperScene`. |
| `contrastInk(background, light, dark)` | → colour | The ink that reads best on a colour (WCAG luminance): pass any brand colour as a card and the words stay legible. |

Worked use: `work/styles/paper/plantilla/src/papel/` (a 10 s shop ad where every text and colour comes from a data
file).

### Pictures: a logo or a product photo on card (`cutout.jsx`)

A file the user puts in `public/` (PNG, JPG, WebP or SVG; any name, spaces and accents included) printed on card. The
loading and the background removal are in `styles/image.js`, shared by the four styles (the paper style re-exports it).

| Export | Props / signature (default) | What it does |
|---|---|---|
| `usePicture(name)` | → picture, or null while it loads | Inside `PaperScene` (any `<ThreeCanvas>`). Loads and prepares the file once per render and holds the frame (`delayRender`) until it is ready, then draws the canvas again with it. A missing or unreadable file stops the render with a message that says what to do. `null` or `''` gives null at once. |
| `loadPicture(name)` | → {promise, value, error} | The same outside React (cached by name). |
| `isPictureFile(value)` · `pictureUrl(name)` | → boolean · URL | Whether a value (a prop, a field of a data file) names a picture (by its extension); the URL of a file of `public/` (a leading `./`, `/` or `public/` is forgiven). |
| `PaperCutout` | `src` or `picture` · `height` (0.6) · `width` (∞) · `border` (0.045) · `frame` ('polaroid' · 'card') · `card` (null: `CARD_WHITE`, or `CARD_DARK` for a pale picture) · `thickness` · `seed` · group props | The picture on card, fitted in width × height, standing on y = 0 and facing +z. A cut-out is a die-cut round its own shape with a white margin of `border` × its long side; a photo with a scene behind it is printed on a polaroid (`'polaroid'`, the photo cropped to between 4:5 and 5:4) or on a plain card with a thin margin (`'card'`). It has the grain, the matte ink, the cut edge and the shadow of every card, so it pops up, jumps and lands like the catalogue's goods. |
| `cutoutCard(picture, {height, width, border, frame, card})` | → {points, print, width, height} | The card behind `PaperCutout`, to lay it out or to give it to a `PaperCard` of your own. |
| `cutoutAspect(picture, {border, frame})` | → width / height | The aspect of that card before drawing it (to choose a layout). |
| `pictureOutline(picture, {border, bridge: 0.05})` | → {points, bounds} | The die-cut outline in picture px (y down): the drawn shape grown by `border`, gaps narrower than `bridge` closed (letters and parts of a product make one piece), parts still apart joined by their hull. |
| `distanceField(on, w, h)` · `contours(field, w, h)` | → Float32Array · loops | Exact Euclidean distance from every cell to the nearest set one; closed loops where a field crosses 0 (marching squares). |
| `CARD_WHITE` · `CARD_DARK` | colours | The warm white card, and the dark brown one for a pale picture. |

A picture is `{name, kind, background, canvas, width, height, aspect, luminance, light, id}`, with `kind`:

- `'cutout'`: it came with transparency (at least 0.5 % of its pixels with alpha under 240), and is used as it is;
- `'removed'`: it had a plain background, white or any even colour: the background is flooded in from the border and
  taken out, the pixels of the drawing that touch it keep their share of coverage (soft edges), and the JPEG dust round
  it is erased (not the accents, tildes and dots of its letters: see `markReach`);
- `'photo'`: a scene behind it: it keeps its rectangle, and the style frames it.

`canvas` is trimmed to what is drawn (a photo is not). `light` is true when what is drawn is too pale to read on white
(less than 8 % of it darker than mid grey and a mean luminance over 0.7): a white logo. White enclosed by the drawing
(the inside of an O) is not flooded: it stays white, the colour of the card.

Every threshold is in `PICTURE`:

| Key | Value | What it decides |
|---|---|---|
| `size` | 1024 | px of the long side a picture is worked at. Bitmaps are never enlarged; an SVG is drawn at it from its viewBox |
| `transparent` | 0.005 | share of see-through pixels (alpha < 240) from which a picture counts as a cut-out already |
| `ring` | 0.015 | width of the border ring that decides the background, as a share of the short side (at least 2 px) |
| `plain` | 0.9 | share of that ring that must be within `tolerance` of its median colour for the background to count as plain |
| `tolerance` | 26 | RGB distance (0–255) to that colour, for the ring test |
| `flood` | 44 | RGB distance up to which the flood from the border takes a pixel as background |
| `speck` | 0.00012 | drawn islands smaller than this share of the picture are dust and are erased… |
| `markReach` | 0.6 | … unless they lie within this share of a letter's height of it (an accent, a tilde, a dot) |
| `markShare` | 0.05 | … and are at least this share of its area: JPEG specks beside a letter are smaller |
| `outline` | 220 | px of the long side of the grid the die-cut outline is traced on |

Worked use: the `Paper` composition of `examples/styles/pictures/` (a logo on a sign, a product die-cut and a photo on
a polaroid). In the shop ad template the logo is a die-cut on a card glued to the name sign: on
the left of the name up to 1.9 : 1, above it when wider, filling the sign when there is no name (a logo that already
carries the name: see «A logo that already carries the name is the name» in `references/styles.md`), and, when it is pale,
on a card of the sign's colour a shade darker (on `CARD_DARK` if that shade is still too pale to carry white:
`contrastInk(shade, CARD_WHITE, CARD_DARK)`). Files in the window's list stand among the catalogue's goods as die-cuts
or polaroids.

### Materials, prints, outlines

| Export | Signature | What it does |
|---|---|---|
| `paperMaterial({color, print, shade, emissive, glow, side, grain, transparent, opacity})` | → cached material | Matte Lambert + object-space grain, mottling and tooth. Use it on any mesh (cylinders, cones…). |
| `cardMaterials({color, print, edge, edgeColor, glow, emissive, grain})` | → [face, edge] | For your own `ExtrudeGeometry`. |
| `prints.stripes({colors, count, vertical, offset, repeat})` · `dots({base, ink, size, spacing})` · `hatch({base, ink, spacing, angle: 45 · −45 · 0 · 90, dots})` · `stone({base, ink, rows})` · `wood({base, ink, lines})` · `water({base, ink, light, rows})` · `tiles({base, ink, light, size})` · `cloth({base})` · `pageEdges({base, line, count})` | all take `repeat: [u, v]` | Tileable prints (also exported one by one). |
| `map({size: [w, d], px: 2048, base, regions, paths, gutter, seed, misregister: [5, 4]})` | → texture | A printed page in world units: `regions` = [{points: [[x, z]…], fill, ink, pattern: 'plain' · 'hatch' · 'dots' · 'waves' · 'grass', angle, outline}], `paths` = [{points, width, color, dash}]. Canvas top = −z (far). |
| `shapes.rect(w, h, {x, y, centered})` · `circle(r, {x, y, n})` · `blob(r, {seed, lobes, amount, x, y})` · `hill(w, h, {seed})` · `cloud(w, h, {seed, bumps})` · `flame(w, h, {seed})` · `bean(w, h, {lean})` · `star(outer, inner, {points})` | → points | Outlines for `PaperCard` (also exported one by one). `cardGeometry(points, {thickness, rough, seed, holes, uvScale})` builds the cached geometry. |

## 5. Motion recipes

- **Staggered unfold, near to far**: `at={depthStagger(-z, {near: zMinusNearest, far: zMinusFarthest, start: 9, end: 62})}`
  on each `PopUp` (0.3 s to ~2.1 s; the spring settles ~18 frames later, so everything is still by 2.7 s).
- **Volumes open as they rise**: `squash` on houses, trees, lighthouses, rocks; flat cards (hills, waves, banners) without it.
- **Fold back for the end of a book**: `foldAt` on each piece, staggered far to near, then `bookOpen(frame, {closeAt})`
  once everything is flat (fold 16 frames, close 30–36).
- **Theatre waves**: rows of `PaperCard` wave strips in `PopUp`s, each sliding `x = 0.12·sin(frame·0.07 + row)`.
- **Things on wires drop in**: `Hanging length={0.5 + (L − 0.5)·spring(...)}` with damping 9 and the anchor well above
  the frame; the spring's overshoot is the bounce on the wire.
- **Boats**: `bob(frame)` on the boat group (position-y and rotation [pitch, 0, roll]).
- **Camera**: `orbitCamera(frame, {yaw: [−8, 0], pitch: [44, 38], distance: [25, 23], to: 205})` — a slow push with a
  little orbit that ends at rest before the last frame.

## 6. Rules and traps (each one from a real render)

- **The table must be under the page.** `PaperTable` is at y = −0.002: if you sink the ground (a mound whose top is
  y = 0), sink the table with it or the page disappears under the wood.
- **Grain smaller than a pixel vanishes.** The grain is in world units (`look.grain.scale`, units per tile). At 0.9 it
  averaged out in a 2-unit-house shot; 1.6 plus the bump reads as paper. For close-ups lower `scale`, for wide shots raise it.
- **With a print, give the card its main colour** (`color` or `edgeColor`), or the cut edge comes out as the default
  cream × 0.72.
- **Shadows were grey-taupe** on the shaded wall with a weaker, cooler hemisphere; the defaults (warm sky #EBC8B4, warm
  bounce #94664E at 0.55, fill 0.3) keep them coloured. Change `light` with care.
- **Hanging anchors must be far above the frame.** With a 40° camera, an anchor 7 units over the page was still in view
  at frame 0; at 14 units it is out. The long wires stay visible as thin lines — that is the look.
- **Birds seen from above** need wings spread across the view (along x); wings along z read as a cross.
- **Pieces lie toward −z** (away from the camera) so at frame 0 their printed front faces up: the first frame reads as
  an illustrated page. Use `lie={Math.PI}` only for pieces that face away from the camera.
- **In a closing book**, anything on the near page must be inside `near`; scraps and smoke are world-placed, so let
  them land on the far page or end them before the book turns (`until`, or stop rendering them).
- **`shadowArea` must cover the scene but no more**: shadows outside it are cut, and a larger area softens and blurs
  every shadow (one shadow-map texel covers more world). 8–12 suits a 10-unit scene.
- **Vertical frames**: a 7-unit-wide spread fills a 1080 × 1920 frame from about 23 units away at fov 30; keep wide
  pieces within ±3 units of the centre to hold the 60 px side margins.
- **Smoke and other billboards** must be inside `PaperScene` (they read the camera after it is placed for the frame).
- **Fold direction before a book closes**: everything must fold away from the gutter on the near page and toward it
  on the far page only if it is short enough. A tall piece (a trebuchet, a tree) folded toward the gutter on the near
  page sticks out of the spine once the book is shut; give it `lie={Math.PI}` there.
- **A tall backdrop rising late shows the table behind it**: when the camera pulls back during the unfold, the sky
  card must already be up (it is the top layer lying on the page anyway, so it rises before what lies under it).
- **Lay pieces so that nothing lies on top of anything.** A piece lying over another one has to rise first, or float
  above it while lying, and a stack of lying cards fights for depth. In the shop template the shop lies back
  (`lie 0`), the houses and the banner poles lie forward (`lie={Math.PI}`), and the sky lies forward from the far
  edge of the page. Then nothing overlaps and any order works.
- **A backdrop must rise outside everything's reach.** A card of length L hinged on the page sweeps a quarter disc of
  radius L. Keep every standing piece further than L from its hinge. For a tall sky, use two panels with the top one
  folded behind the bottom one; unfold it only once the bottom one is nearly upright. Raise the sky first, while the
  camera still sees the whole book: a backdrop half up in a close shot reads as an odd strip with the table above it.
- **A sign that should not be read early** lies face down: hinge it on the roof's front edge with
  `lie={Math.PI}`, so it rests over the awning and its words appear as it stands.
- **No overshoot against a wall**: a `PopUp` springs past upright and leans. With `lie={Math.PI}` it leans toward −z,
  into whatever stands behind it. Give a plate that rises in front of a facade
  `config={{damping: 26, stiffness: 160}}`.
- **The shadow of a banner hung in front of a sign darkens its top line.** Hang it in the sign's plane, or at most
  0.2 in front.
- **Text sizes**: at the end of the shop template (camera about 14.8 from the shop, fov 30) a world unit is about
  242 px. A name sign 3.3 × 1.4 prints a two-line name with capitals of about 105 px. Keep every text at 0.17 units
  or more (about 40 px).
- **A pale logo vanishes on white card.** A white logo printed on `CARD_WHITE` was a white blank on the sign. Check
  `picture.light` and print it on a darker card (`CARD_DARK`, or the colour of what it is glued to, a shade darker).
- **A picture arrives after the first frame.** Like a font, a file decodes after React has rendered. `usePicture` asks
  for it while rendering, holds the frame and draws the canvas again once it is ready; check a new picture with a lone
  `still`, not only inside a sequence.
- **Determinism**: the same frame rendered twice, and with `INVOKARD_BUNDLE=safe`, came out identical pixel for pixel.

## 7. Cost

Measured on an RTX 3090 / 24 threads at 1080 × 1920 with the defaults (dpr 2, 4× MSAA, 4096 shadow map, tilt-shift),
Showcase scene (~6 houses, 9 trees, a book, waves, smoke): **about 0.10 s per frame with one tab** (60 frames in 6.2 s,
startup included) and **0.066 s per frame of wall time with two tabs** (210 frames in 13.9 s). Lower `dpr` to 1.5 for
drafts.

## 8. Not done yet

See the end of `examples/styles/paper/README.md`.
