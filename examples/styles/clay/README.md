# Clay style demo

Plasticine stop motion on a tabletop set, made entirely with code by `invokard-studio/styles/clay`: no images, no
models, no downloads. Everything is one subdivided sphere moulded by functions, with procedural fingerprints and tool
marks in the shader.

- `Showcase` (1080×1920, 30 fps, 7 s): a lump of clay is pressed, rises into a creature that looks around and blinks;
  a tree, a rock and a house come in by hand; the creature jumps with squash and stretch, waves and rests.
- `Reference` (1080×1350, one frame): the scene every style draws, for side-by-side comparison.

Render from the repository root:

```bash
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still  examples/styles/clay/src/index.jsx Reference out/reference.png
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs render examples/styles/clay/src/index.jsx Showcase out/showcase.mp4 --concurrency 2
```

The style is documented in `skills/invokard-studio/references/styles/clay.md`.
