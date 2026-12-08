# Visual styles — a finished look for a 3D scene

A style gives a three.js scene a complete look in one import: the material of every piece, the light, the background,
the shadows and the post-processing. You put your objects inside its scene component; the style makes them look like
paper, clay, neon or watercolour. Everything is drawn by code: no generated images, no textures downloaded, no network.

```jsx
import {PaperScene, PopUp, PaperCard} from 'invokard-studio/styles/paper';
```

| Style | Import | It looks like | Use it for | Reference |
|---|---|---|---|---|
| Paper | `invokard-studio/styles/paper` | cut card and pop-up books: matte card with grain, darker cut edges, printed ink, coloured soft shadows, tilt-shift depth of field | worlds that unfold from a page, maps, storybook scenes, a shop or a product as a paper model | `styles/paper.md` |
| Clay | `invokard-studio/styles/clay` | plasticine stop motion: soft rounded shapes, fingerprints and tool marks, warm studio light, motion on twos | characters, mascots, playful products, anything that squashes and stretches | `styles/clay.md` |
| Neon | `invokard-studio/styles/neon` | glowing glass tubes at night: bloom, reflections on wet ground, flicker and switch-on | signs, names and logos that light up, night cities, openings and events | `styles/neon.md` |
| Watercolour | `invokard-studio/styles/watercolor` | paint on cold-pressed paper: soft washes, pigment pooling at the edges, wet-on-wet blooms, paper texture | landscapes, travel, gentle stories, scenes that paint themselves | `styles/watercolor.md` |

`node cli.mjs doctor` lists the styles that are installed. An unknown name fails at build time with the list.

## 1. Every style has the same shape

- `look` — the palette and defaults of the style, as a documented object. Read it to match your own colours.
- `<XScene width height camera ...options>` (`PaperScene`, `ClayScene`, `NeonScene`, `WatercolorScene`) — a
  full-frame `<ThreeCanvas>` with the light, background, shadows and post-processing of the style already set up. Put
  your meshes inside.
- Materials and pieces of the style, as components or factories with defaults that already look right.
- Motion helpers of the style: pure functions of the frame number (pop-up hinge, squash and stretch, flicker, a wash
  that spreads...).

A decent scene is 20-30 lines of JSX. Each reference has a minimal example that works as it is: start from it.

## 2. Choosing

- **The message is a word or a name** → neon (a sign) or paper (a banner or pop-up letters).
- **A character has to act** → clay. Paper works for simple, flat characters.
- **A place has to appear** → paper (it unfolds) or watercolour (it gets painted).
- **Mood and calm** → watercolour. **Energy and night** → neon.
- One style per scene. Mixing two in the same frame breaks both looks; cut between them instead.

## 3. Rules (each one comes from a real render)

- **Determinism, as everywhere in the engine.** The styles compute everything from the frame number and their own
  seeded noise; keep your own code the same way (`random(seed)`, no `Math.random`, no state between frames).
- **Use the scene component of the style**, not a bare `<ThreeCanvas>`: the look is mostly light and post-processing,
  and a style's materials under someone else's light look wrong.
- **Colours.** The scenes manage tone mapping themselves. Pass colours as you want to see them; if you add your own
  `<ThreeCanvas>`, remember that @react-three/fiber applies ACESFilmic by default (`flat` turns it off).
- **Cost.** Styles with post-processing (bloom, depth of field, paper grain) are slower to draw than plain 3D: see the
  seconds per frame in each reference before rendering a long piece, and design with `still` and `frames` first.
- **No GPU** (servers, CI, some virtual machines): `--gl swangle` draws WebGL in software. Slower, same image.

## 4. Your logo and product photos

Every style takes the business's own pictures: a logo or a product photo copied into the project's `public/` folder
(PNG with or without transparency, JPG, WebP or SVG; any name, spaces and accents included). `styles/image.js` loads
them once per render and decides what each one is: a **cut-out** (it came with transparency), a picture on a **plain
background** (white or any even colour, taken out from the border) or a **photo** with a scene behind it (kept whole,
and framed by the style). Each style then makes it its own:

| Style | Entry point | A logo or a cut-out product | A photo with a scene |
|---|---|---|---|
| Paper | `<PaperCutout src>` (inside `PaperScene`) | printed on card, die-cut round its shape with a white margin | printed on a polaroid or a plain card |
| Clay | `clayPicture(file)`, `clayLogo(file)` + `<ClayPicture>` | a product modelled in clay that grows from a ball; a logo in relief on a clay plaque | a clay painting on a board |
| Neon | `neonPicture(file)` + `<NeonIcon>` | bent in glass tubes (an SVG's strokes are read from the file) | `<NeonPhoto>`, backlit in a box framed by a tube |
| Watercolour | `<PaintedImage src>` (inside `WatercolorScene`) | painted in washes on paper lifted out of the scene | painted as a vignette |

```jsx
// paper and watercolour: a component that takes the file and holds the frame while it loads
<PaperCutout src="my-cake.webp" height={1.2} />
<PaintedImage src="my-logo.png" box={[250, 100, 580, 280]} crisp sweep reveal={reveal(frame, 70, 30)} />

// clay and neon: slow work (pixels, distance fields) made once through useAsset, before the scene mounts
const sign = useAsset(logo && `neon:${logo}`, () => neonPicture(logo, {width: 2.4, height: 1.25}));
if (logo && !sign) return null;                     // the frame waits for it
```

- **`useAsset(key, load, {label, fail})`** (exported by clay and neon, from `styles/shared.js`) holds the frame
  (`delayRender`) until `load()` — a value or a promise — is done, and returns its value (null meanwhile). Each key is
  made once per tab. A null or empty key gives null at once, so `useAsset(file && key, …)` skips an empty field. Call
  it outside the scene component and return before it until it has a value: a `<ThreeCanvas>` must never wait. A
  failed load stops the render with `fail(error)` or the error's own message.
- **`usePicture(file)`** (paper and watercolour) does the same for one picture inside a scene, and returns
  `{kind, canvas, aspect, light, …}` to lay it out first (`cutoutAspect`, `paintedAspect`). `isPictureFile(value)`
  tells a file name from anything else.
- **Empty means absent.** `src={null}` or `''`, and a null or empty `useAsset` key, draw nothing and hold nothing: the
  frame is the same, pixel for pixel, as without the component.
- **A missing or unreadable file stops the render** with a message that says what to do ("The picture "x.png" is not
  in public/…"). Check a new picture with a lone `still` before a sequence.
- **Pale logos.** `picture.light` is true for a white logo; paper prints it on dark card and watercolour leaves it as
  paper in a patch of colour.
- **A logo that already carries the name is the name.** Look at the logo before laying out the texts. If the
  business's name is written in it, leave the name field empty: the logo takes the name's place, size and entrance
  (in neon, the big sign lit tube by tube). Use its horizontal version if it has one: it fills that place better.
  When the logo sits next to a written name instead, use its square or stacked version (the drawing above the name)
  or one without the slogan: it comes out bigger and reads better.
- **The person's own texts go in as they wrote them.** Their phrase and footer stay word for word, even when they
  repeat the name or something the logo already says: never trim them yourself. If they repeat it, say so when you
  hand the video over, in case they prefer to take it out. When you check that the business's name does not appear
  twice, check only the texts you added; a repeat in their phrase or footer stays.
- The thresholds are in `PICTURE` (loading, background, outline; `paper.md`), `CLAY_PICTURE` (`clay.md`) and
  `NEON_PICTURE` (`neon.md`); the props of `PaintedImage` are in `watercolor.md`.

## 5. Demos

`examples/styles/<style>/` in the repository: a `Showcase` (7 s, 9:16) and a `Reference` still. The `Reference` is the
same scene in the four styles — a house on a green hill, a round tree, a waving character and the sun (the moon, in
neon), seen from the same camera — so they can be compared side by side.

```
node cli.mjs still  examples/styles/paper/src/index.jsx Reference out/paper.png
node cli.mjs render examples/styles/paper/src/index.jsx Showcase  out/paper.mp4
```

`examples/styles/pictures/` has one composition per style (`Paper`, `Clay`, `Neon`, `Watercolor`, 1080 × 1350) drawn
with the logos and product photos of fictitious businesses in its `public/`. Copy your own files there and pass
them with `--props`:

```
node cli.mjs still examples/styles/pictures/src/index.jsx Clay out/clay.png --frame 99 --props '{"product": "my-burger.png", "logo": "my-logo.png"}'
```
