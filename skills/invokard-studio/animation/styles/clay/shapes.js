// Shapes of clay. Every piece is the same subdivided sphere pushed into a form by a function of the direction of each
// vertex: shape(d) takes a unit vector {x, y, z} and returns the point [x, y, z] it moves to. Because every shape is a
// function on the same sphere, any shape can morph into any other (morph(a, b, t)). Ground shapes (blob, bean, rock,
// hill, box, roof, capsule with base) stand on y = 0; parts (ball, crown, disc, lid, capsule) are centred on the origin.
import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {noise3, seeded} from '../shared.js';

// ------------------------------------------------------------------ helpers

// Fractal noise with numeric seeds (shared fbm3 hashes a string per call: too slow for ~10 000 vertices a frame).
const lumps = (x, y, z, seed, octaves = 2) => {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * f, y * f, z * f, seed * 131 + o * 7919);
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return sum / norm;
};
// max(a, 0) with a rounded corner of size k: what a soft lump does when it is pressed flat on the table.
const softFloor = (a, k) => 0.5 * (a + Math.sqrt(a * a + k * k));
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ geometry

const spheres = new Map();
const unitSphere = (detail) => {
  let s = spheres.get(detail);
  if (!s) {
    let g = new THREE.IcosahedronGeometry(1, detail);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g, 1e-4);                       // shared vertices: smooth normals, no cracks when displaced
    s = {index: g.index.array, dirs: g.attributes.position.array.slice()};
    g.dispose();
    spheres.set(detail, s);
  }
  return s;
};

// A sphere ready to be sculpted. detail: subdivisions per icosahedron edge (24 ≈ 6 000 vertices).
export function clayGeometry(detail = 24) {
  const {index, dirs} = unitSphere(detail);
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute('position', new THREE.BufferAttribute(dirs.slice(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(dirs.slice(), 3));
  g.setAttribute('clayRef', new THREE.BufferAttribute(dirs.slice(), 3));
  g.userData.dirs = dirs;
  return g;
}

// Moves every vertex to shape(direction), plus the boil: a small noise along the direction that is redrawn for each
// `key` (the stop-motion step), the way an animator's fingers change the surface between two photographs.
// boil: 1 = about 4 thousandths of a unit. The relief of the material follows the shape without the boil.
export function sculpt(geometry, shape, {key = 0, boil = 1, seed = 0} = {}) {
  const dirs = geometry.userData.dirs;
  const P = geometry.attributes.position.array;
  const R = geometry.attributes.clayRef.array;
  const rnd = seeded(`clay-boil:${seed}:${key}`);
  const ox = rnd() * 50, oy = rnd() * 50, oz = rnd() * 50;
  const amp = 0.004 * boil;
  const sx = (rnd() - 0.5) * 0.002 * boil, sy = (rnd() - 0.5) * 0.002 * boil, sz = (rnd() - 0.5) * 0.002 * boil;
  const d = {x: 0, y: 0, z: 0};
  for (let i = 0; i < dirs.length; i += 3) {
    d.x = dirs[i]; d.y = dirs[i + 1]; d.z = dirs[i + 2];
    const p = shape(d);
    const b = amp === 0 ? 0 : amp * (noise3(d.x * 2.2 + ox, d.y * 2.2 + oy, d.z * 2.2 + oz, 911)
      + 0.5 * noise3(d.x * 5.5 + oy, d.y * 5.5 + oz, d.z * 5.5 + ox, 912));
    P[i] = p[0] + d.x * b; P[i + 1] = p[1] + d.y * b; P[i + 2] = p[2] + d.z * b;
    R[i] = p[0] + sx; R[i + 1] = p[1] + sy; R[i + 2] = p[2] + sz;
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.clayRef.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// The point of a shape in a direction (normalised for you): where to attach eyes, arms, a door…
export const surfacePoint = (shape, [x, y, z]) => {
  const l = Math.hypot(x, y, z) || 1;
  return shape({x: x / l, y: y / l, z: z / l});
};

// t = 0 is shape a, t = 1 is shape b; values outside 0-1 overshoot (springs).
export const morph = (a, b, t) => (d) => {
  if (t === 0) return a(d);
  if (t === 1) return b(d);
  const p = a(d), q = b(d);
  return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
};

// Catmull-Rom through values at evenly spaced knots on s in [-1, 1].
const spline = (values, s) => {
  const n = values.length - 1;
  const u = Math.max(0, Math.min(n, (s + 1) * 0.5 * n));
  const i = Math.min(n - 1, Math.floor(u)), t = u - i;
  const p0 = values[Math.max(0, i - 1)], p1 = values[i], p2 = values[i + 1], p3 = values[Math.min(n, i + 2)];
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
};
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const turnY = (p, pivot, a) => {
  const x = p[0] - pivot[0], z = p[2] - pivot[2], c = Math.cos(a), s = Math.sin(a);
  return [pivot[0] + x * c - z * s, p[1], pivot[2] + x * s + z * c];
};
const turnZ = (p, pivot, a) => {
  const x = p[0] - pivot[0], y = p[1] - pivot[1], c = Math.cos(a), s = Math.sin(a);
  return [pivot[0] + x * c - y * s, pivot[1] + x * s + y * c, p[2]];
};

// The spine of the quadruped (head along +x), as knots on s = -1 (tail tip) … 1 (nose): centre x, y and the
// half height / half width of the body around it. A sausage lying on the table has the same knots, so a lump can
// become the sausage and the sausage the animal.
const DINO = {
  x: [-1.5, -1.2, -0.85, -0.42, 0, 0.4, 0.66, 0.82, 1.08],
  y: [0.14, 0.24, 0.38, 0.55, 0.63, 0.67, 0.94, 1.3, 1.38],
  ry: [0.04, 0.07, 0.15, 0.3, 0.4, 0.36, 0.16, 0.2, 0.18],
  rz: [0.04, 0.07, 0.14, 0.28, 0.37, 0.33, 0.15, 0.19, 0.17],
  head: 0.82, tail: -0.9,
};
const SAUSAGE = {
  x: DINO.x.map((_, i) => (i / 4 - 1) * 1.05),
  y: DINO.x.map(() => 0.28),
  ry: DINO.x.map(() => 0.28),
  rz: DINO.x.map(() => 0.3),
  head: 0.72, tail: -0.72,
};

// A profile [[r, y], …] smoothed (Catmull-Rom) and resampled by length, so a lathe spreads the sphere evenly along it.
const profileTable = (profile) => {
  const pts = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const p0 = profile[Math.max(0, i - 1)], p1 = profile[i], p2 = profile[i + 1], p3 = profile[Math.min(profile.length - 1, i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      pts.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
        + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t)));
    }
  }
  pts.push(profile[profile.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1] || 1;
  return {pts, len: len.map((l) => l / total)};
};
const sampleProfile = ({pts, len}, t) => {
  let lo = 0, hi = len.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= t) lo = m; else hi = m; }
  const u = (t - len[lo]) / Math.max(1e-9, len[hi] - len[lo]);
  return [lerp(pts[lo][0], pts[hi][0], u), lerp(pts[lo][1], pts[hi][1], u)];
};

// Polyhedron cut by random planes, with soft edges: a pebble, not a bun.
const facets = (seed, count) => {
  const rnd = seeded(`clay-rock:${seed}`);
  return Array.from({length: count}, () => {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return [s * Math.cos(a), u, s * Math.sin(a), 0.78 + rnd() * 0.22];
  });
};

export const shapes = {
  // A round lump of plasticine pressed on the table.
  blob: ({radius = 0.5, lump = 0.12, squat = 0.8, seed = 1} = {}) => (d) => {
    const r = radius * (1 + lump * lumps(d.x * 1.3, d.y * 1.3, d.z * 1.3, seed, 3));
    const y = d.y * r * squat;
    return [d.x * r, softFloor(y + radius * squat * 0.8, radius * 0.16), d.z * r];
  },

  // The body of a character: a jellybean, wider at the bottom, its middle bowed forward (+z).
  bean: ({height = 1, width = 0.64, depth = 0.54, bend = 0.05, pear = 0.16, lump = 0.035, seed = 2} = {}) => (d) => {
    const taper = 1 - pear * d.y;
    const r = 1 + lump * lumps(d.x * 1.6, d.y * 1.6, d.z * 1.6, seed, 2);
    const x = d.x * width * 0.5 * taper * r;
    const z = (d.z * depth * 0.5 * taper + bend * (1 - d.y * d.y)) * r;
    const y = d.y * height * 0.5 * r;
    return [x, softFloor(y + height * 0.46, height * 0.07), z];
  },

  // A stone: random flat faces with rounded edges, a few lumps, squat.
  rock: ({size = 0.5, faces = 9, round = 6, lump = 0.08, seed = 3} = {}) => {
    const planes = facets(seed, faces);
    return (d) => {
      let acc = 0;
      for (const [nx, ny, nz, h] of planes) {
        const c = d.x * nx + d.y * ny + d.z * nz;
        if (c > 0) acc += Math.pow(c / h, round);
      }
      const t = Math.min(1.25, Math.pow(acc + 0.25, -1 / round));
      const r = size * t * (1 + lump * lumps(d.x * 2, d.y * 2, d.z * 2, seed, 2));
      const y = d.y * r * 0.72;
      return [d.x * r * 1.12, softFloor(y + size * 0.5, size * 0.12), d.z * r * 0.95];
    };
  },

  // A gentle mound: height at the centre, falling to 0 at `radius` with no step at the edge.
  hill: ({radius = 5, height = 0.5, lump = 0.06, round = 2, seed = 4} = {}) => (d) => {
    const rho = Math.min(1, Math.hypot(d.x, d.z));
    const x = d.x * radius, z = d.z * radius;
    if (d.y < 0) return [x, d.y * 0.02, z];
    const fall = Math.pow(1 - rho * rho, round);
    const bumps = lump * lumps(x * 0.45, 0.3, z * 0.45, seed, 3) * Math.min(1, fall * 3);
    return [x, height * fall + bumps, z];
  },

  // A box with soft corners (a slab of clay). size [w, h, d]; round: 0.05 sharp … 0.4 pillow.
  box: ({size = [1, 1, 1], round = 0.12, lump = 0.015, sag = 0.02, seed = 5} = {}) => {
    const p = Math.max(2.2, 2 / Math.max(round, 0.02));
    return (d) => {
      const n = Math.pow(Math.abs(d.x) ** p + Math.abs(d.y) ** p + Math.abs(d.z) ** p, 1 / p);
      const qx = d.x / n, qy = d.y / n, qz = d.z / n;
      const k = 1 + lump * lumps(d.x * 2.5, d.y * 2.5, d.z * 2.5, seed, 2);
      const belly = 1 + sag * (1 - qy * qy);           // walls bulge a little in the middle, like soft clay
      return [qx * size[0] * 0.5 * k * belly, (qy + 1) * size[1] * 0.5 * k, qz * size[2] * 0.5 * k * belly];
    };
  },

  // A gable roof: a soft box whose sides slope to a ridge along x. size [length, height, depth].
  roof: ({size = [2.4, 1, 2.4], round = 0.1, ridge = 0.08, lump = 0.015, seed = 6} = {}) => {
    const p = 2 / Math.max(round, 0.02);
    return (d) => {
      const n = Math.pow(Math.abs(d.x) ** p + Math.abs(d.y) ** p + Math.abs(d.z) ** p, 1 / p);
      const qx = d.x / n, qy = d.y / n, qz = d.z / n;
      const t = (qy + 1) * 0.5;
      const k = 1 + lump * lumps(d.x * 2.5, d.y * 2.5, d.z * 2.5, seed, 2);
      return [qx * size[0] * 0.5 * k, t * size[1] * k, qz * (1 - t * (1 - ridge)) * size[2] * 0.5 * k];
    };
  },

  // A sausage along y: trunks, arms, a smile. taper: thinner at the top (0-1). bend: the middle pushed along x.
  // base: true puts its bottom end at the origin (it grows up from there), else it is centred.
  capsule: ({radius = 0.1, length = 0.6, taper = 0, bend = 0, lump = 0.04, base = false, seed = 7} = {}) => (d) => {
    const s = Math.max(-1, Math.min(1, d.y * 3));
    const r = radius * (1 - taper * (s + 1) * 0.5) * (1 + lump * lumps(d.x * 2, d.y * 4, d.z * 2, seed, 2));
    const y = d.y * r + s * length * 0.5 + (base ? length * 0.5 + radius : 0);
    return [d.x * r + bend * s * s, y, d.z * r];
  },

  // A ball. squash [x, y, z] stretches it.
  ball: ({radius = 0.1, squash = [1, 1, 1], lump = 0.03, seed = 8} = {}) => (d) => {
    const r = radius * (1 + lump * lumps(d.x * 2, d.y * 2, d.z * 2, seed, 2));
    return [d.x * r * squash[0], d.y * r * squash[1], d.z * r * squash[2]];
  },

  // A cloud of foliage: a ball with big soft bulges.
  crown: ({radius = 0.9, bulge = 0.22, seed = 9} = {}) => (d) => {
    const r = radius * (1 + bulge * lumps(d.x * 1.5, d.y * 1.5, d.z * 1.5, seed, 1)
      + bulge * 0.3 * lumps(d.x * 4, d.y * 4, d.z * 4, seed + 1, 1));
    return [d.x * r, d.y * r * 0.92, d.z * r];
  },

  // A flat disc facing +z, with soft rays around the rim (a sun, a flower).
  disc: ({radius = 0.6, thickness = 0.2, rays = 0, ray = 0.25, lump = 0.04, seed = 10} = {}) => (d) => {
    const a = Math.atan2(d.y, d.x);
    const rim = Math.hypot(d.x, d.y);
    const k = 1 + (rays ? ray * Math.pow(Math.max(0, Math.cos(a * rays)), 4) * rim * rim : 0);
    const r = radius * k * (1 + lump * lumps(d.x * 2, d.y * 2, d.z * 2, seed, 2));
    return [d.x * r, d.y * r, d.z * thickness * 0.5 * (1 + lump)];
  },

  // An eyelid: a dome over +y with a flat underside. Rotate it about x to open and close it.
  lid: ({radius = 0.1} = {}) => (d) => [d.x * radius, (d.y >= 0 ? d.y : d.y * 0.12) * radius, d.z * radius],

  // A turned piece (a cup, a pot, a bun, a cone): the profile [[r, y], …] spun about y, from the bottom (r = 0) to the
  // top (r = 0). It may fold back inside (a cup's inner wall). ripple(angle, t) multiplies the radius: pleats,
  // swirls, drips (t: 0 at the bottom … 1 at the top of the profile).
  lathe: ({profile, ripple, lump = 0.02, seed = 14} = {}) => {
    const table = profileTable(profile);
    return (d) => {
      const [r, y] = sampleProfile(table, Math.acos(Math.max(-1, Math.min(1, -d.y))) / Math.PI);
      const rho = Math.hypot(d.x, d.z);
      const cx = rho > 1e-7 ? d.x / rho : 1, cz = rho > 1e-7 ? d.z / rho : 0;
      const k = (ripple ? ripple(Math.atan2(d.z, d.x), Math.acos(Math.max(-1, Math.min(1, -d.y))) / Math.PI) : 1)
        * (1 + lump * lumps(d.x * 2, d.y * 2, d.z * 2, seed, 2));
      return [cx * r * k, y, cz * r * k];
    };
  },

  // A sausage along a curve through points [[x, y, z], …], with round ends: a croissant, a handle, a stem, a bow.
  // radius: a number or knots spread along the curve; width: the thickness across the plane of the bend (default the
  // radius), for flat ribbons.
  tube: ({points, radius = 0.1, width, lump = 0.04, seed = 15} = {}) => {
    const knots = (v) => (Array.isArray(v) ? (v.length > 1 ? v : [v[0], v[0]]) : [v, v]);
    const R = knots(radius), W = width === undefined ? R : knots(width);
    const X = points.map((p) => p[0]), Y = points.map((p) => p[1]), Z = points.map((p) => p[2]);
    const at = (s) => new THREE.Vector3(spline(X, s), spline(Y, s), spline(Z, s));
    const plane = new THREE.Vector3();
    for (let i = 1; i < points.length - 1; i++) {
      const a = new THREE.Vector3(...points[i]).sub(new THREE.Vector3(...points[i - 1]));
      const b = new THREE.Vector3(...points[i + 1]).sub(new THREE.Vector3(...points[i]));
      plane.add(a.cross(b));
    }
    const C = 0.8;                                    // share of the sphere along the body; the rest makes the ends
    return (d) => {
      const s = Math.max(-1, Math.min(1, d.x / C));
      const T = at(Math.min(1, s + 0.01)).sub(at(Math.max(-1, s - 0.01))).normalize();
      const ref = plane.lengthSq() > 1e-8 ? plane.clone().normalize() : Math.abs(T.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      const B = ref.addScaledVector(T, -ref.dot(T)).normalize();
      const N = new THREE.Vector3().crossVectors(B, T);
      const rho = Math.hypot(d.y, d.z) || 1e-7;
      const k = 1 + lump * lumps(d.x * 2.5, d.y * 2, d.z * 2, seed, 2);
      const r = spline(R, s) * k, w = spline(W, s) * k;
      const end = Math.abs(d.x) > C ? (Math.abs(d.x) - C) / (1 - C) : 0;
      const across = Math.sqrt(Math.max(0, 1 - end * end));
      const p = at(s).addScaledVector(T, Math.sign(d.x) * end * r)
        .addScaledVector(N, (d.y / rho) * r * across).addScaledVector(B, (d.z / rho) * w * across);
      return [p.x, p.y, p.z];
    };
  },

  // A back plate or a spike: flat along z, wide at the base, a rounded point at the top. Base at y = 0.
  plate: ({width = 0.2, height = 0.24, thickness = 0.06, lump = 0.04, seed = 13} = {}) => (d) => {
    const t = (d.y + 1) * 0.5;
    const taper = 1 - 0.8 * t * t;
    const k = 1 + lump * lumps(d.x * 2, d.y * 2, d.z * 2, seed, 2);
    return [d.x * width * 0.5 * taper * k, t * height * k, d.z * thickness * 0.5 * taper * k];
  },

  // A friendly quadruped, head along +x, 2.6 long and 1.55 tall, feet (see ClayDino) on y = 0: a fat body, a tail
  // that tapers to the table, a neck rising to a round head. One surface wrapped along a spine, so it morphs to and
  // from any shape: form 0 is a sausage lying on the table, 1 the animal.
  // turn: the neck swings the head about the vertical (radians, + toward +z); lift: raises the head (+) or drops it;
  // wag: swings the tail (+ toward +z); jaw 0-1: the bottom of the snout drops (a roar).
  // The function also carries frame(s) → {p, t, n} (spine point, forward, up, all bent like the surface) and
  // at(s, angle) → the surface point at s, angle 0 on the top, π/2 on the +z side: to attach eyes, plates, a mouth.
  dino: ({form = 1, turn = 0, lift = 0, wag = 0, jaw = 0, lump = 0.03, seed = 12} = {}) => {
    const mixK = (key) => DINO[key].map((v, i) => lerp(SAUSAGE[key][i], v, form));
    const X = mixK('x'), Y = mixK('y'), RY = mixK('ry'), RZ = mixK('rz');
    const head = lerp(SAUSAGE.head, DINO.head, form), tail = lerp(SAUSAGE.tail, DINO.tail, form);
    const neckPivot = [spline(X, 0.25), spline(Y, 0.25), 0];
    const tailPivot = [spline(X, -0.3), spline(Y, -0.3), 0];
    const bend = (p, s) => {
      const wn = smooth(0.25, 0.62, s), wt = smooth(-0.3, -0.75, s);
      if (wn > 0) p = turnY(turnZ(p, neckPivot, lift * wn), neckPivot, turn * wn);
      if (wt > 0) p = turnY(p, tailPivot, wag * wt);
      return p;
    };
    const cap = (s) => (s > head ? Math.sqrt(Math.max(0, 1 - ((s - head) / (1 - head)) ** 2))
      : s < tail ? Math.sqrt(Math.max(0, 1 - ((tail - s) / (1 + tail)) ** 2)) : 1);
    const spineAt = (s) => {
      const tx = spline(X, s + 0.01) - spline(X, s - 0.01), ty = spline(Y, s + 0.01) - spline(Y, s - 0.01);
      const l = Math.hypot(tx, ty) || 1;
      return {x: spline(X, s), y: spline(Y, s), nx: -ty / l, ny: tx / l};
    };
    const point = (s, cy, cz, k) => {
      const c = spineAt(s);
      const ry = spline(RY, s) * cap(s) * k, rz = spline(RZ, s) * cap(s) * k;
      let y = c.y + c.ny * ry * cy;
      if (jaw && s > 0.7 && cy < 0) y += jaw * 0.1 * smooth(0.7, 0.92, s) * cy;
      return bend([c.x + c.nx * ry * cy, y, rz * cz], s);
    };
    const fn = (d) => {
      const rho = Math.sqrt(Math.max(1e-12, 1 - d.x * d.x));
      return point(d.x, d.y / rho, d.z / rho, 1 + lump * lumps(d.x * 1.8, d.y * 1.8, d.z * 1.8, seed, 2));
    };
    fn.frame = (s) => {
      const c = spineAt(s);
      const p = bend([c.x, c.y, 0], s);
      const f = bend([c.x + c.ny * 0.01, c.y - c.nx * 0.01, 0], s);
      const u = bend([c.x + c.nx * 0.01, c.y + c.ny * 0.01, 0], s);
      const t = new THREE.Vector3(f[0] - p[0], f[1] - p[1], f[2] - p[2]).normalize();
      const n = new THREE.Vector3(u[0] - p[0], u[1] - p[1], u[2] - p[2]).normalize();
      return {p: new THREE.Vector3(...p), t, n};
    };
    fn.at = (s, angle = 0) => new THREE.Vector3(...point(s, Math.cos(angle), Math.sin(angle), 1));
    return fn;
  },
};

// Height of a plain hill (no lumps) at (x, z): to stand pieces on it.
export const hillHeight = (x, z, {radius = 5, height = 0.5, round = 2} = {}) => {
  const rho = Math.min(1, Math.hypot(x, z) / radius);
  return height * Math.pow(1 - rho * rho, round);
};
