# Paper style — demo

A seaside village that pops up from the printed pages of a book on a wooden table, made only with
`invokard-studio/styles/paper` (reference: `skills/invokard-studio/references/styles/paper.md`).

- **`Showcase`** (1080 × 1920, 30 fps, 7 s): the first frame is a printed spread; from 0.3 s the pieces rise on their
  hinges from near to far (waves, boat, rocks, pier, houses, lighthouse, trees, hills) with a short bounce; then clouds
  and gulls come down on wires, smoke leaves the chimneys, the boat and buoy bob, waves slide, a fish leaps, flags and
  bunting wave, and the camera pushes in with a little orbit until it rests.
- **`Reference`** (1080 × 1350, one frame): the scene every style draws (mound, house, tree, waving character, sun,
  camera at (6, 5, 9) looking at (0, 1, 0), fov 30), for side-by-side comparison.

```bash
cd <repo>
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still  examples/styles/paper/src/index.jsx Reference out/reference.png
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs frames examples/styles/paper/src/index.jsx Showcase out/f --frames 0,60,120,209
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs render examples/styles/paper/src/index.jsx Showcase out/showcase.mp4
```

## Not done yet (for the pop-up book reel)

- **Figures**: no knight, archer or dragon pieces yet. They would be layered `PaperCard`s on a `PopUp` (body, shield,
  helmet as separate cards) and a dragon with faceted wings made of hinged triangles, flapping with `flutter`.
- **Arrows**: a flight helper (parabola + orientation along the tangent) is not in the API; the scraps' ballistic code
  is the starting point.
- **Fold order**: folding a whole scene flat before `PaperBook` closes is done by hand with `foldAt`; a helper that
  derives `foldAt` from depth (far to near) and the close frame would make the end of the reel one line.
- **Page curvature** at the gutter (pages are flat boxes with a printed shadow) and different prints on the front and
  back of a card.
