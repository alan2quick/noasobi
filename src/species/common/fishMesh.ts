import { BufferGeometry, Float32BufferAttribute, Sphere, Vector3 } from 'three';

/**
 * Shared building blocks for procedural 'swim-fish' meshes that follow the SpeciesDef conventions
 * (forward +X, up +Y, left flank faces -Z, bilateral uv). Used by the angelfish and the seahorse;
 * the clownfish and shark predate it and keep their own copies.
 *
 * A mesh is built for the left half only (z <= 0) and mirrored on build():
 *  z → -z, u → 1 - u, winding reversed.
 *
 * Vertex attributes (besides position/normal/uv):
 *  - aSpine (float): 0 at the nose .. 1 at the tail tip, drives the body wave.
 *  - aPec   (float): fin flutter weight, see the swim shader. Paired fins: side * weight, so the
 *                    left and right fins row outwards. Median fins can flutter too: their vertices
 *                    keep the same sign on both halves, so the two faces of the sheet move as one.
 *  - aEye   (vec3) : (isEye, ex, ey) procedural eye disc, never painted.
 */

export type Vec3 = [number, number, number];
export type Pt = [number, number];
type Group = 0 | 1 | 2; // body, fin, eye

/** Left-flank planar side projection: shape (x, y) → canvas px (256 - k x, 256 - k y) → uv. */
export function makePlanarUV(pxPerUnit: number, origin: Pt, texW = 1024, texH = 512) {
  return (x: number, y: number, side: number, out: Pt): Pt => {
    const pxLeft = origin[0] - pxPerUnit * x;
    const py = origin[1] - pxPerUnit * y;
    const uLeft = pxLeft / texW;
    out[0] = side < 0 ? uLeft : 1 - uLeft;
    out[1] = 1 - py / texH;
    return out;
  };
}

export interface VertexOpts {
  /** Point projected for the uv (defaults to the vertex x, y): fin islands use virtual points. */
  uv?: Pt;
  /** Explicit aSpine (defaults to noseX - x, clamped to 0..1). */
  spine?: number;
  /** aPec on the left half. */
  pec?: number;
  /** true: the mirrored vertex keeps the same aPec sign (median fin flutter). */
  medianPec?: boolean;
  eye?: Vec3;
}

export class FishMeshBuilder {
  pos: number[] = [];
  uv: number[] = [];
  spine: number[] = [];
  pec: number[] = [];
  pecMirror: number[] = [];
  eye: number[] = [];
  group: Group[] = [];
  idx: number[] = [];
  private tmpUv: Pt = [0, 0];

  constructor(
    private planarUV: (x: number, y: number, side: number, out: Pt) => Pt,
    private noseX = 0.5,
  ) {}

  /** Adds a left-side vertex. */
  v(x: number, y: number, z: number, group: Group, o: VertexOpts = {}) {
    const [ux, uy] = o.uv ?? [x, y];
    this.planarUV(ux, uy, -1, this.tmpUv);
    this.pos.push(x, y, z);
    this.uv.push(this.tmpUv[0], this.tmpUv[1]);
    this.spine.push(o.spine ?? Math.min(1, Math.max(0, this.noseX - x)));
    this.pec.push(o.pec ?? 0);
    this.pecMirror.push(o.medianPec ? 1 : -1);
    const e = o.eye ?? [0, 0, 0];
    this.eye.push(e[0], e[1], e[2]);
    this.group.push(group);
    return this.group.length - 1;
  }

  /** Triangle wound so its normal faces along the hint direction. */
  tri(a: number, b: number, c: number, hx: number, hy: number, hz: number) {
    const p = this.pos;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const e1x = p[b * 3] - ax, e1y = p[b * 3 + 1] - ay, e1z = p[b * 3 + 2] - az;
    const e2x = p[c * 3] - ax, e2y = p[c * 3 + 1] - ay, e2z = p[c * 3 + 2] - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    if (nx * hx + ny * hy + nz * hz >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** Triangle facing away from the point (cx, cy, cz) (e.g. a ring's centre on the spine). */
  triAwayFrom(a: number, b: number, c: number, cx: number, cy: number, cz: number) {
    const p = this.pos;
    const mx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3;
    const my = (p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1]) / 3;
    const mz = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3;
    this.tri(a, b, c, mx - cx, my - cy, mz - cz);
  }

  build(boundingRadius = 0.62): BufferGeometry {
    const n = this.group.length;
    // Area-weighted vertex normals on the left half.
    const nrm = new Float32Array(n * 3);
    const p = this.pos;
    for (let t = 0; t < this.idx.length; t += 3) {
      const a = this.idx[t], b = this.idx[t + 1], c = this.idx[t + 2];
      const e1x = p[b * 3] - p[a * 3], e1y = p[b * 3 + 1] - p[a * 3 + 1], e1z = p[b * 3 + 2] - p[a * 3 + 2];
      const e2x = p[c * 3] - p[a * 3], e2y = p[c * 3 + 1] - p[a * 3 + 1], e2z = p[c * 3 + 2] - p[a * 3 + 2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      for (const v of [a, b, c]) {
        nrm[v * 3] += nx;
        nrm[v * 3 + 1] += ny;
        nrm[v * 3 + 2] += nz;
      }
    }
    for (let i = 0; i < n; i++) {
      // Body seam vertices lie on the mid-plane: the mirrored half contributes the opposite z, so
      // the smooth normal across the seam has z = 0.
      if (this.group[i] === 0 && Math.abs(p[i * 3 + 2]) < 1e-6) nrm[i * 3 + 2] = 0;
      const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
      nrm[i * 3] /= l;
      nrm[i * 3 + 1] /= l;
      nrm[i * 3 + 2] /= l;
    }

    const position = new Float32Array(n * 6);
    const normal = new Float32Array(n * 6);
    const uv = new Float32Array(n * 4);
    const spine = new Float32Array(n * 2);
    const pec = new Float32Array(n * 2);
    const eye = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        position[i * 3 + k] = p[i * 3 + k];
        normal[i * 3 + k] = nrm[i * 3 + k];
        position[(n + i) * 3 + k] = k === 2 ? -p[i * 3 + k] : p[i * 3 + k];
        normal[(n + i) * 3 + k] = k === 2 ? -nrm[i * 3 + k] : nrm[i * 3 + k];
        eye[i * 3 + k] = this.eye[i * 3 + k];
        eye[(n + i) * 3 + k] = this.eye[i * 3 + k];
      }
      uv[i * 2] = this.uv[i * 2];
      uv[i * 2 + 1] = this.uv[i * 2 + 1];
      uv[(n + i) * 2] = 1 - this.uv[i * 2];
      uv[(n + i) * 2 + 1] = this.uv[i * 2 + 1];
      spine[i] = spine[n + i] = this.spine[i];
      pec[i] = this.pec[i];
      pec[n + i] = this.pec[i] * this.pecMirror[i];
    }
    const index: number[] = this.idx.slice();
    for (let t = 0; t < this.idx.length; t += 3) index.push(this.idx[t] + n, this.idx[t + 2] + n, this.idx[t + 1] + n);

    const g = new BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('aSpine', new Float32BufferAttribute(spine, 1));
    g.setAttribute('aPec', new Float32BufferAttribute(pec, 1));
    g.setAttribute('aEye', new Float32BufferAttribute(eye, 3));
    g.computeBoundingBox();
    // Generous sphere: covers the swim wave and fin flutter.
    g.boundingSphere = new Sphere(new Vector3(0, 0, 0), boundingRadius);
    return g;
  }
}

export function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Ear-clipping triangulation of a simple polygon → index triples into `poly`. */
export function triangulate(poly: Pt[]): [number, number, number][] {
  const n = poly.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % n];
    area += x0 * y1 - x1 * y0;
  }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) idx.push(area >= 0 ? i : n - 1 - i);
  const cr = (a: number, b: number, c: number) =>
    (poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[b][1] - poly[a][1]) * (poly[c][0] - poly[a][0]);
  const inside = (p: number, a: number, b: number, c: number) => cr(a, b, p) > 1e-12 && cr(b, c, p) > 1e-12 && cr(c, a, p) > 1e-12;
  const tris: [number, number, number][] = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 1000) {
    let clipped = false;
    for (let i = 0; i < idx.length && !clipped; i++) {
      const a = idx[(i + idx.length - 1) % idx.length];
      const b = idx[i];
      const c = idx[(i + 1) % idx.length];
      if (cr(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const k of idx) {
        if (k === a || k === b || k === c) continue;
        if (inside(k, a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      tris.push([a, b, c]);
      idx.splice(i, 1);
      clipped = true;
    }
    if (!clipped) {
      // Collinear points: drop the flattest vertex without emitting a triangle.
      let best = 0;
      let bestV = Infinity;
      for (let i = 0; i < idx.length; i++) {
        const v = Math.abs(cr(idx[(i + idx.length - 1) % idx.length], idx[i], idx[(i + 1) % idx.length]));
        if (v < bestV) {
          bestV = v;
          best = i;
        }
      }
      idx.splice(best, 1);
    }
  }
  if (idx.length === 3 && cr(idx[0], idx[1], idx[2]) > 1e-9) tris.push([idx[0], idx[1], idx[2]]);
  return tris;
}

/**
 * Flat sheet (median fin): triangulated polygon at z = 0 facing -Z (the mirror adds the +Z face).
 * `flutter(x, y)` optionally gives each vertex a median-fin aPec weight.
 */
export function buildSheet(m: FishMeshBuilder, poly: Pt[], flutter?: (x: number, y: number) => number, spine?: (x: number, y: number) => number) {
  const ids = poly.map(([x, y]) =>
    m.v(x, y, 0, 1, { pec: flutter ? flutter(x, y) : 0, medianPec: !!flutter, spine: spine ? spine(x, y) : undefined }),
  );
  for (const [a, b, c] of triangulate(poly)) m.tri(ids[a], ids[b], ids[c], 0, 0, -1);
}

/** Fin-local (along, across) → virtual shape-space position inside its UV island. */
export function islandPoint(island: { x: number; y: number }, along: number, across: number): Pt {
  return [island.x - along, island.y + across];
}

/**
 * Paired fin: two-faced triangulated sheet hinged at `base` (left side), uv from its island.
 * Outline points are [along the span from the hinge, across the chord]. aPec on the left fin is
 * -(along / length) * flutter, so the tip rows the most.
 */
export function buildPairedFin(
  m: FishMeshBuilder,
  base: Vec3,
  along: Vec3,
  chordHint: Vec3,
  outline: Pt[],
  island: { x: number; y: number },
  length: number,
  flutter = 1,
  spine?: number,
) {
  const A = norm3(along);
  const d = chordHint[0] * A[0] + chordHint[1] * A[1] + chordHint[2] * A[2];
  const B = norm3([chordHint[0] - d * A[0], chordHint[1] - d * A[1], chordHint[2] - d * A[2]]);
  const N = cross(A, B);
  const out: Vec3 = N[2] < 0 ? N : [-N[0], -N[1], -N[2]];
  const tris = triangulate(outline);
  for (const face of [1, -1]) {
    const ids = outline.map(([l, w]) =>
      m.v(base[0] + A[0] * l + B[0] * w, base[1] + A[1] * l + B[1] * w, base[2] + A[2] * l + B[2] * w, 1, {
        uv: islandPoint(island, l, w),
        pec: -(Math.max(0, l) / length) * flutter,
        spine,
      }),
    );
    for (const [a, b, c] of tris) m.tri(ids[a], ids[b], ids[c], out[0] * face, out[1] * face, out[2] * face);
  }
}

/**
 * Procedural eye dome on the left flank: centre (x, y) on a surface at z = zSurf, facing `facing`.
 * isEye 1 = amber-ringed reef-fish eye, 2 = dark friendly eye.
 */
export function buildEyeDome(
  m: FishMeshBuilder,
  x: number,
  y: number,
  zSurf: number,
  r: number,
  facing: Vec3,
  isEye: 1 | 2,
  lift = 0.4,
  spine?: number,
) {
  const n = norm3(facing);
  const ex = norm3([1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]]);
  let ey = cross(n, ex);
  if (ey[1] < 0) ey = [-ey[0], -ey[1], -ey[2]];
  const at = (lx: number, ly: number, h: number) =>
    m.v(
      x + ex[0] * lx * r + ey[0] * ly * r + n[0] * h,
      y + ex[1] * lx * r + ey[1] * ly * r + n[1] * h,
      zSurf + ex[2] * lx * r + ey[2] * ly * r + n[2] * h,
      2,
      { uv: [x, y], eye: [isEye, lx, ly], spine },
    );
  const SEG = 10;
  const center = at(0, 0, r * lift);
  const mid: number[] = [];
  const rim: number[] = [];
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    mid.push(at(Math.cos(a) * 0.65, Math.sin(a) * 0.65, r * lift * 0.65));
    rim.push(at(Math.cos(a), Math.sin(a), -r * 0.12));
  }
  for (let i = 0; i < SEG; i++) {
    const j = (i + 1) % SEG;
    m.tri(center, mid[i], mid[j], n[0], n[1], n[2]);
    m.tri(mid[i], rim[i], rim[j], n[0], n[1], n[2]);
    m.tri(mid[i], rim[j], mid[j], n[0], n[1], n[2]);
  }
}
