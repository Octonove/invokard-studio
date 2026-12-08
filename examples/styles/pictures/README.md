# Your logo and product photos — demo

![The four compositions at their last frame](preview.jpg)

A logo and product photos in each of the four visual styles (reference: `skills/invokard-studio/references/styles.md`,
«Your logo and product photos»). The pictures in `public/` belong to fictitious businesses and cover every kind of
file the styles take: a JPG logo on white (its background is taken out), PNG and WebP cut-outs with transparency,
photos with a scene behind them, a filled SVG and one drawn with strokes (`peluqueria-nandu-logo.svg`, to try with
`--props`).

- **`Paper`** (1080 × 1350, 2 s): a logo printed on a die-cut card glued to a sign, a cheesecake die-cut round its
  shape and a terrace photo on a polaroid, popping up from the page (`PaperCutout`, `cutoutAspect`, `usePicture`).
- **`Clay`** (1080 × 1350, 3.3 s): a burger photo modelled in clay that grows from a ball, and a logo in relief on a clay
  plaque that drops beside it (`clayPicture`, `clayLogo`, `ClayPicture`, `useAsset`).
- **`Neon`** (1080 × 1350, 3 s): an SVG logo bent in glass tubes (its star outlined, its cup and name traced) over a
  photo backlit in a box framed by a tube (`neonPicture`, `NeonIcon`, `NeonPhoto`, `photoFrame`, `useAsset`).
- **`Watercolor`** (1080 × 1350, 3.7 s): a logo written in paint over the sky and a cheesecake sketched in pencil and
  painted in the foreground (`PaintedImage`).

```bash
cd <repo>
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs still  examples/styles/pictures/src/index.jsx Clay out/clay.png --frame 99
INVOKARD_OFFLINE=1 node skills/invokard-studio/animation/cli.mjs render examples/styles/pictures/src/index.jsx Neon out/neon.mp4
```

To try your own files, copy them into `public/` and pass their names with `--props` (`logo`, and `products` for
`Paper`, `product` for `Clay` and `Watercolor`, `photo` for `Neon`); an empty name leaves that picture out:

```bash
node skills/invokard-studio/animation/cli.mjs still examples/styles/pictures/src/index.jsx Watercolor out/w.png --frame 109 --props '{"logo": "my-logo.png", "product": ""}'
```
