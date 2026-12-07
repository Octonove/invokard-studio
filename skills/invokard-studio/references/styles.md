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

## 4. Demos

`examples/styles/<style>/` in the repository: a `Showcase` (7 s, 9:16) and a `Reference` still. The `Reference` is the
same scene in the four styles — a house on a green hill, a round tree, a waving character and the sun (the moon, in
neon), seen from the same camera — so they can be compared side by side.

```
node cli.mjs still  examples/styles/paper/src/index.jsx Reference out/paper.png
node cli.mjs render examples/styles/paper/src/index.jsx Showcase  out/paper.mp4
```
