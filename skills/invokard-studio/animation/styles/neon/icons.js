// Icons bent in glass. An icon is {strokes: [{points, closed, corners}]}: each stroke is one tube, drawn in order.
// Points are 2D, y up; corners > 0 makes straight runs with filleted corners, 0 a smooth curve through the points.
// Define them in any units: neonIcon() scales an icon so its larger side is 1 and centres it on the origin.

const circle = (cx, cy, r, n = 14, ry = r) =>
  Array.from({length: n}, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + ry * Math.sin((i / n) * 2 * Math.PI)]);
const line = (...points) => ({points, closed: false, corners: 0});
const curve = (...points) => ({points, closed: false});
const loop = (points, corners = 0) => ({points, closed: true, corners});
const bent = (corners, ...points) => ({points, closed: false, corners});
const steam = (x, y0, h) => curve([x, y0], [x + 0.05, y0 + h * 0.33], [x - 0.04, y0 + h * 0.66], [x + 0.02, y0 + h]);

export const NEON_ICONS = {
  cup: {strokes: [
    loop([[-0.34, 0.12], [0.34, 0.12], [0.3, -0.16], [0.17, -0.3], [-0.17, -0.3], [-0.3, -0.16]], 0.04),
    curve([0.32, 0.02], [0.47, 0.04], [0.5, -0.06], [0.42, -0.14], [0.27, -0.16]),
    curve([-0.46, -0.37], [-0.2, -0.42], [0.2, -0.42], [0.46, -0.37]),
    steam(-0.12, 0.2, 0.26), steam(0.02, 0.22, 0.3), steam(0.16, 0.2, 0.26),
  ]},
  wineglass: {strokes: [
    curve([-0.27, 0.46], [-0.28, 0.2], [-0.18, 0.02], [0, -0.04], [0.18, 0.02], [0.28, 0.2], [0.27, 0.46]),
    line([-0.25, 0.22], [0.25, 0.22]),
    line([0, -0.04], [0, -0.42]),
    curve([-0.22, -0.47], [0, -0.43], [0.22, -0.47]),
  ]},
  beer: {strokes: [
    loop([[-0.3, 0.26], [0.18, 0.26], [0.18, -0.47], [-0.3, -0.47]], 0.05),
    bent(0.07, [0.18, 0.14], [0.4, 0.14], [0.4, -0.3], [0.18, -0.3]),
    curve([-0.34, 0.26], [-0.37, 0.39], [-0.24, 0.47], [-0.1, 0.41], [0.02, 0.48], [0.15, 0.42], [0.23, 0.36], [0.2, 0.26]),
    line([-0.16, 0.1], [-0.16, -0.33]), line([0.04, 0.1], [0.04, -0.33]),
  ]},
  scissors: {strokes: [
    loop(circle(-0.19, -0.3, 0.15)), loop(circle(0.19, -0.3, 0.15)),
    curve([-0.1, -0.17], [0.06, 0.1], [0.24, 0.48]), curve([0.1, -0.17], [-0.06, 0.1], [-0.24, 0.48]),
  ]},
  heart: {strokes: [
    loop([[0, -0.46], [-0.28, -0.18], [-0.45, 0.08], [-0.42, 0.32], [-0.22, 0.44], [0, 0.3], [0.22, 0.44], [0.42, 0.32],
      [0.45, 0.08], [0.28, -0.18]]),
  ]},
  star: {strokes: [
    loop(Array.from({length: 10}, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.21 : 0.5;
      return [r * Math.cos(a), r * Math.sin(a) - 0.05];
    }), 0.03),
  ]},
  pizza: {strokes: [
    loop([[0, -0.48], [-0.4, 0.3], [0.4, 0.3]], 0.04),
    curve([-0.44, 0.3], [-0.22, 0.45], [0.22, 0.45], [0.44, 0.3]),
    loop(circle(-0.1, 0.1, 0.07, 10)), loop(circle(0.13, 0.06, 0.06, 10)), loop(circle(0.01, -0.2, 0.055, 10)),
  ]},
  burger: {strokes: [
    loop([[-0.46, 0.12], [-0.4, 0.3], [-0.2, 0.44], [0.2, 0.44], [0.4, 0.3], [0.46, 0.12], [0, 0.12]]),
    curve(...Array.from({length: 9}, (_, i) => [-0.48 + i * 0.12, i % 2 ? -0.05 : 0.02])),
    loop([[-0.46, -0.12], [0.46, -0.12], [0.46, -0.25], [-0.46, -0.25]], 0.06),
    loop([[-0.44, -0.33], [0.44, -0.33], [0.4, -0.46], [-0.4, -0.46]], 0.06),
  ]},
  dumbbell: {strokes: [
    line([-0.26, 0], [0.26, 0]),
    loop([[-0.36, 0.26], [-0.26, 0.26], [-0.26, -0.26], [-0.36, -0.26]], 0.03),
    loop([[-0.48, 0.16], [-0.4, 0.16], [-0.4, -0.16], [-0.48, -0.16]], 0.03),
    loop([[0.26, 0.26], [0.36, 0.26], [0.36, -0.26], [0.26, -0.26]], 0.03),
    loop([[0.4, 0.16], [0.48, 0.16], [0.48, -0.16], [0.4, -0.16]], 0.03),
  ]},
  note: {strokes: [
    loop(circle(-0.25, -0.33, 0.14, 14, 0.1)), loop(circle(0.25, -0.23, 0.14, 14, 0.1)),
    bent(0.02, [-0.12, -0.3], [-0.12, 0.36], [0.38, 0.47], [0.38, -0.2]),
    line([-0.12, 0.2], [0.38, 0.31]),
  ]},
  flower: {strokes: [
    loop(Array.from({length: 40}, (_, i) => {
      const a = (i / 40) * 2 * Math.PI, r = 0.2 + 0.13 * Math.abs(Math.cos(2.5 * a));
      return [r * Math.cos(a), 0.15 + r * Math.sin(a)];
    })),
    loop(circle(0, 0.15, 0.08, 10)),
    curve([0, -0.18], [0.02, -0.34], [0, -0.5]),
    loop([[0.01, -0.36], [0.12, -0.27], [0.25, -0.28], [0.14, -0.37]]),
  ]},
  key: {strokes: [
    loop(circle(-0.3, 0, 0.18)),
    loop(circle(-0.3, 0, 0.06, 10)),
    bent(0.015, [-0.12, 0], [0.48, 0], [0.48, -0.16], [0.4, -0.16], [0.4, -0.07], [0.32, -0.07], [0.32, -0.16], [0.25, -0.16]),
  ]},
  camera: {strokes: [
    loop([[-0.48, 0.24], [-0.17, 0.24], [-0.11, 0.35], [0.11, 0.35], [0.17, 0.24], [0.48, 0.24], [0.48, -0.34],
      [-0.48, -0.34]], 0.05),
    loop(circle(0, -0.05, 0.2, 16)), loop(circle(0, -0.05, 0.1, 12)),
    line([0.3, 0.13], [0.4, 0.13]),
  ]},
  bicycle: {strokes: [
    loop(circle(-0.3, -0.16, 0.2, 16)), loop(circle(0.3, -0.16, 0.2, 16)),
    {points: [[-0.3, -0.16], [0, -0.16], [0.18, 0.12], [-0.1, 0.12]], closed: true, corners: 0.02},
    line([0, -0.16], [-0.12, 0.2]),
    bent(0.02, [0.3, -0.16], [0.18, 0.12], [0.16, 0.22], [0.26, 0.24]),
    line([-0.21, 0.21], [-0.04, 0.21]),
  ]},
};

// An icon by name (or an icon object), scaled so its larger side is 1 and centred on the origin.
export function neonIcon(icon) {
  const def = typeof icon === 'string' ? NEON_ICONS[icon] : icon;
  if (!def) throw new Error(`neonIcon: there is no icon "${icon}" (have: ${Object.keys(NEON_ICONS).join(', ')})`);
  const all = def.strokes.flatMap((s) => s.points);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = 1 / Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return {
    width: (x1 - x0) * k, height: (y1 - y0) * k,
    strokes: def.strokes.map((s) => ({closed: !!s.closed, corners: (s.corners || 0) * k, ...(s.bare ? {bare: true} : {}),
      points: s.points.map(([x, y]) => [(x - cx) * k, (y - cy) * k])})),
  };
}
