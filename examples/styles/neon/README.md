# Neon style examples

Three compositions in `src/index.jsx`, all using `invokard-studio/styles/neon`:

- **Showcase** (1080×1920, 30 fps, 210 frames): a coffee cup draws itself in glass with a spark at the
  tip, steam changes colour, then ABIERTO strikes letter by letter on a board, reflected on the wet floor.
- **Reference** (1080×1350 still, `src/Reference.jsx`): the shared comparison scene (hill, house, tree,
  waving character, moon) drawn in neon without a wall.
- **Minimal** (1080×1350, 90 frames, `src/Minimal.jsx`): the 20-line example from
  `skills/invokard-studio/references/styles/neon.md`.

Render from the repository root:

```sh
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs render examples/styles/neon/src/index.jsx Showcase out/neon.mp4 --concurrency 2
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still examples/styles/neon/src/index.jsx Reference out/neon-reference.png
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still examples/styles/neon/src/index.jsx Minimal out/neon-minimal.png --frame 89
```
