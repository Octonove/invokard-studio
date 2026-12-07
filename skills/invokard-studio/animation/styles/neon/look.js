// The neon look: palette and defaults. Units are metres (a letter 0.5 tall is a shop sign; a brick is 0.215 wide).
export const look = {
  // Night air: a blue-black, never pure black.
  background: '#0a0e18',
  fog: {color: '#0d1220', density: 0.035},
  // Gas and phosphor colours, saturated. Any CSS colour works for `color`; these are the ones that read as neon.
  colors: {
    pink: '#ff2d78', red: '#ff3b30', amber: '#ffa62b', yellow: '#ffe14d', green: '#3dff8a',
    cyan: '#33e1ff', blue: '#3d6bff', violet: '#a64dff', white: '#f3f1ff',
  },
  tube: {
    radius: 0.014,          // glass radius in metres (sign tubing is 12-15 mm across; a little fatter reads better)
    standoff: 0.07,         // tube centre in front of the wall or board
    intensity: 2.3,         // emission of a lit tube (linear, above the bloom threshold)
    core: 0.9,              // how white-hot the middle of the tube is
    supportEvery: 0.45,     // one support clip every this many metres of glass
    tipHeat: 14,            // brightness of the hot tip while a tube draws itself
  },
  spill: {intensity: 0.28, distance: 3.2, decay: 1.6},   // the coloured light each tube throws on the wall
  bloom: {strength: 0.65, radius: 0, threshold: 1.0, haze: 0.7},   // haze: weight of the widest glow (0..1)
  exposure: 1.0,
  toneMapping: 'neutral',  // 'neutral' keeps the gas colours saturated up to the white core; 'aces' is warmer, more filmic
  wall: {kind: 'brick', size: [14, 9]},
  floor: {wetness: 0.9},
  street: {color: '#ffb066', intensity: 120},              // the sodium lamp up to the left; 0 turns it off
  ambient: {sky: '#1b2745', ground: '#050608', intensity: 0.35},
  grain: 1,
  vignette: 0.45,
};
