/**
 * Seahorse shape + UV layout, shared by the procedural mesh (geometry.ts) and the template
 * painters (template.ts) so the two can never drift apart. Pure data/maths, no DOM, no three.
 *
 * Shape space: forward +X (where the snout points and the seahorse swims), up +Y, left flank faces
 * -Z. Unlike the other fish the seahorse swims upright, so its size unit is its HEIGHT: the crown
 * tops out near y = +0.45 and the curled tail reaches y ≈ -0.42 (~0.87 tall, snout tip at
 * x ≈ +0.33). swim.bodyLength is that unit in metres.
 *
 * The body is one tube swept along a spine curve in the XY plane, from the snout tip (s = 0) along
 * the head, down the neck and trunk, then curling forward into a spiral tail (s = 1). The tube is
 * deeper on the belly side than on the back. `n` below is the in-plane normal on the belly
 * (ventral) side: it points down under the snout, forward on the trunk and into the spiral.
 *
 * ── UV LAYOUT (bilateral, 1024 x 512 design canvas) ───────────────────────────────────────────
 *  Planar side projection, same scale on both axes (471.04 canvas px per unit):
 *
 *    left flank  (u < 0.5):  px = 256 - 471.04 * x      py = 256 - 471.04 * y
 *    right flank (u >= 0.5): px = 768 + 471.04 * x      py = 256 - 471.04 * y   (= 1024 - left px)
 *
 *  So the LEFT half of the canvas is the left flank seen from the seahorse's left (-Z), snout
 *  pointing LEFT (snout tip at px ~100), crown up (py ~45), tail curl at the bottom (py ~455). The
 *  right half is its horizontal mirror. The spine is a single curve, so no part of the body hides
 *  another in the side view: each texel belongs to exactly one place on the flank.
 *
 *  - Body tube: each flank's half of the tube uses the planar projection above.
 *  - Dorsal fin and coronet (thin sheets on the mid-plane): the face looking at -Z uses the left
 *    projection, the face looking at +Z the right one, so they paint where they appear.
 *  - The little pectoral fins behind the eyes sit ON the flank in the side view, so they get their
 *    own island in the free space behind the back: hinge at px ~426, py ~209, extending right to
 *    px ~455 (right flank: mirrored, px' = 1024 - px).
 *  - The eye is separate, non-paintable geometry (see geometry.ts).
 * ──────────────────────────────────────────────────────────────────────────────────────────────
 */

import { makePlanarUV } from '../common/fishMesh';
import type { Pt } from '../common/fishMesh';

export const TEX_W = 1024;
export const TEX_H = 512;
export const PX_PER_UNIT = 471.04;
export const LEFT_ORIGIN_PX: Pt = [256, 256];

/** Shape-space point → design-texture uv for the given flank (-1 = left, +1 = right). */
export const planarUV = makePlanarUV(PX_PER_UNIT, LEFT_ORIGIN_PX, TEX_W, TEX_H);

/** Shape-space point → left-half canvas pixel (for studio guides). */
export function fishToCanvas(x: number, y: number): Pt {
  return [LEFT_ORIGIN_PX[0] - PX_PER_UNIT * x, LEFT_ORIGIN_PX[1] - PX_PER_UNIT * y];
}

// ── Spine curve ─────────────────────────────────────────────────────────────────────────────────
/** Snout → head → neck → trunk → top of the tail, smoothed with a Catmull-Rom spline. */
export const SPINE_POINTS: Pt[] = [
  [0.33, 0.352],
  [0.26, 0.36],
  [0.19, 0.37],
  [0.12, 0.385],
  [0.05, 0.385],
  [-0.01, 0.36],
  [-0.05, 0.3],
  [-0.06, 0.22],
  [-0.045, 0.13],
  [-0.04, 0.04],
  [-0.06, -0.05],
  [-0.09, -0.14],
  [-0.11, -0.23],
  [-0.115, -0.3],
];
/** The tail then curls forward and up: a spiral (anticlockwise in the side view) around SPIRAL.c. */
export const SPIRAL = { c: [0.0, -0.3] as Pt, r0: 0.115, r1: 0.03, turns: 1.05 };

export interface SpineSample {
  /** Arc-length fraction, 0 at the snout tip .. 1 at the tail tip. */
  u: number;
  x: number;
  y: number;
  /** Unit tangent (snout → tail). */
  tx: number;
  ty: number;
  /** Unit in-plane normal on the belly side (the tangent turned anticlockwise). */
  nx: number;
  ny: number;
  /** Belly-side and back-side depth, and half-width (z). */
  rV: number;
  rD: number;
  hw: number;
}

// ── Tube radii along u ──────────────────────────────────────────────────────────────────────────
// Long thin snout flaring a little at the mouth, a deep horse-like head, a slim neck, the round
// belly pushing forward, then a tail tapering to a fine curled tip.
export const PROFILE_U = [0, 0.012, 0.05, 0.085, 0.12, 0.16, 0.21, 0.26, 0.31, 0.4, 0.5, 0.59, 0.67, 0.74, 0.82, 0.9, 1];
export const PROFILE_RV = [0.014, 0.017, 0.013, 0.02, 0.036, 0.046, 0.05, 0.046, 0.04, 0.066, 0.078, 0.062, 0.04, 0.03, 0.022, 0.014, 0.004];
export const PROFILE_RD = [0.014, 0.017, 0.013, 0.022, 0.04, 0.05, 0.056, 0.052, 0.036, 0.036, 0.04, 0.04, 0.034, 0.028, 0.021, 0.014, 0.004];
export const PROFILE_HW = [0.013, 0.015, 0.012, 0.018, 0.03, 0.036, 0.039, 0.036, 0.03, 0.04, 0.045, 0.04, 0.03, 0.023, 0.017, 0.011, 0.004];

function profile(arr: number[], u: number): number {
  const t = Math.min(1, Math.max(0, u));
  for (let i = 1; i < PROFILE_U.length; i++) {
    if (t <= PROFILE_U[i]) {
      const k = (t - PROFILE_U[i - 1]) / (PROFILE_U[i] - PROFILE_U[i - 1]);
      const s = k * k * (3 - 2 * k);
      return arr[i - 1] + (arr[i] - arr[i - 1]) * s;
    }
  }
  return arr[arr.length - 1];
}

/** Dense polyline of the whole spine (Catmull-Rom part + spiral). */
function spinePolyline(): Pt[] {
  const P = SPINE_POINTS;
  const out: Pt[] = [];
  const sub = 12;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)];
    const p1 = P[i];
    const p2 = P[i + 1];
    // Last segment: aim the end tangent straight down into the spiral.
    const p3: Pt = i + 2 < P.length ? P[i + 2] : [p2[0], p2[1] - 0.07];
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[P.length - 1]);
  // Spiral: starts at the last spine point (left of the centre), heading down, anticlockwise.
  const { c, r0, r1, turns } = SPIRAL;
  const end = P[P.length - 1];
  const a0 = Math.atan2(end[1] - c[1], end[0] - c[0]);
  const rStart = Math.hypot(end[0] - c[0], end[1] - c[1]);
  const steps = 60;
  for (let k = 1; k <= steps; k++) {
    const f = k / steps;
    const a = a0 + f * turns * Math.PI * 2;
    // Ease the radius from the join radius into the spiral's own shrinking radius.
    const r = rStart + (r0 - rStart) * Math.min(1, f * 4) + (r1 - r0) * f;
    out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
  }
  return out;
}

/** Resamples the spine into `count` evenly spaced samples with tangents, normals and radii. */
export function spineSamples(count: number): SpineSample[] {
  const line = spinePolyline();
  const acc = [0];
  for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = acc[acc.length - 1];
  const at = (s: number): Pt => {
    let i = 1;
    while (i < acc.length - 1 && acc[i] < s) i++;
    const k = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k];
  };
  const out: SpineSample[] = [];
  const h = total * 0.004;
  for (let k = 0; k < count; k++) {
    const u = k / (count - 1);
    const s = u * total;
    const [x, y] = at(s);
    const a = at(Math.max(0, s - h));
    const b = at(Math.min(total, s + h));
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    out.push({ u, x, y, tx, ty, nx: -ty, ny: tx, rV: profile(PROFILE_RV, u), rD: profile(PROFILE_RD, u), hw: profile(PROFILE_HW, u) });
  }
  return out;
}

/** Number of tube rings along the spine. */
export const RING_COUNT = 40;

/** One shared sampling for the mesh and the template. */
export const SPINE = spineSamples(RING_COUNT);

/** Spine sample nearest to arc-length fraction u. */
export function sampleAt(u: number): SpineSample {
  return SPINE[Math.round(Math.min(1, Math.max(0, u)) * (SPINE.length - 1))];
}

/** Silhouette in the side view: belly edge snout → tail, then the back edge tail → snout. */
export function silhouette(): Pt[] {
  const front: Pt[] = SPINE.map((p) => [p.x + p.nx * p.rV, p.y + p.ny * p.rV]);
  const back: Pt[] = SPINE.map((p) => [p.x - p.nx * p.rD, p.y - p.ny * p.rD]);
  return [...front, ...back.reverse()];
}

// ── Fins and crown (mid-plane sheets) ───────────────────────────────────────────────────────────
/** Dorsal fin along the back of the lower trunk, between these u values. */
export const DORSAL_U: [number, number] = [0.5, 0.63];
/** Height of the dorsal fin at fraction f along its base (0 front .. 1 back). */
export const dorsalHeight = (f: number) => 0.072 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, f))), 0.6) * (1 - 0.25 * f);
/** How far sheet bases sink into the body. */
export const FIN_EMBED = 0.01;

/** Dorsal fin polygon: base along the back (sunk), free edge offset away from the back. */
export function dorsalPolygon(steps = 8): { poly: Pt[]; height: number[]; u: number[] } {
  const base: Pt[] = [];
  const tip: Pt[] = [];
  const hs: number[] = [];
  const us: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    const u = DORSAL_U[0] + (DORSAL_U[1] - DORSAL_U[0]) * f;
    const p = sampleSmooth(u);
    const d = p.rD - FIN_EMBED;
    const bx = p.x - p.nx * d;
    const by = p.y - p.ny * d;
    const hgt = dorsalHeight(f);
    // Rays lean back towards the tail a little.
    base.push([bx, by]);
    tip.push([bx - p.nx * hgt + p.tx * hgt * 0.25, by - p.ny * hgt + p.ty * hgt * 0.25]);
    hs.push(hgt);
    us.push(u);
  }
  // Free edge front → back, then base back → front (drop the zero-height ends' duplicate tips).
  const poly: Pt[] = [];
  const height: number[] = [];
  const u: number[] = [];
  for (let k = 0; k <= steps; k++) {
    if (k === 0 || k === steps) {
      poly.push(base[k]);
      height.push(0);
    } else {
      poly.push(tip[k]);
      height.push(hs[k]);
    }
    u.push(us[k]);
  }
  for (let k = steps - 1; k >= 1; k--) {
    poly.push(base[k]);
    height.push(0);
    u.push(us[k]);
  }
  return { poly, height, u };
}

/** Coronet: a little crown of knobs on top of the head. */
export const CORONET_U: [number, number] = [0.195, 0.265];
export function coronetPolygon(): { poly: Pt[]; u: number[] } {
  const knobs = [0, 0.03, 0.012, 0.038, 0.014, 0.03, 0];
  const poly: Pt[] = [];
  const u: number[] = [];
  const n = knobs.length - 1;
  for (let k = 0; k <= n; k++) {
    const uu = CORONET_U[0] + (CORONET_U[1] - CORONET_U[0]) * (k / n);
    const p = sampleSmooth(uu);
    const d = p.rD - FIN_EMBED;
    poly.push([p.x - p.nx * (d + knobs[k]), p.y - p.ny * (d + knobs[k])]);
    u.push(uu);
  }
  for (let k = n - 1; k >= 1; k--) {
    const uu = CORONET_U[0] + (CORONET_U[1] - CORONET_U[0]) * (k / n);
    const p = sampleSmooth(uu);
    const d = p.rD - FIN_EMBED;
    poly.push([p.x - p.nx * d, p.y - p.ny * d]);
    u.push(uu);
  }
  return { poly, u };
}

/** Linear interpolation between neighbouring spine samples. */
export function sampleSmooth(u: number): SpineSample {
  const f = Math.min(1, Math.max(0, u)) * (SPINE.length - 1);
  const i = Math.min(SPINE.length - 2, Math.floor(f));
  const k = f - i;
  const a = SPINE[i];
  const b = SPINE[i + 1];
  const l = (p: number, q: number) => p + (q - p) * k;
  const tx = l(a.tx, b.tx);
  const ty = l(a.ty, b.ty);
  const tl = Math.hypot(tx, ty) || 1;
  return {
    u,
    x: l(a.x, b.x),
    y: l(a.y, b.y),
    tx: tx / tl,
    ty: ty / tl,
    nx: -ty / tl,
    ny: tx / tl,
    rV: l(a.rV, b.rV),
    rD: l(a.rD, b.rD),
    hw: l(a.hw, b.hw),
  };
}

// ── Pectoral fins (own UV island) ───────────────────────────────────────────────────────────────
/** Small rounded fan, fin-local [along (0 = hinge), across]. */
export const PECTORAL_OUTLINE: Pt[] = [
  [0, 0.014],
  [0.02, 0.022],
  [0.042, 0.022],
  [0.058, 0.012],
  [0.062, 0.0],
  [0.058, -0.012],
  [0.042, -0.02],
  [0.02, -0.018],
  [0, -0.01],
];
export const PECTORAL_LEN = 0.062;
/** Where the pectoral hinges: just behind the head, low on the cheek. */
export const PECTORAL_U = 0.29;
export const PECTORAL_ISLAND = { x: -0.36, y: 0.1 };

// ── Eye ─────────────────────────────────────────────────────────────────────────────────────────
export const EYE_U = 0.15;
/** Eye radius; it sits a little above the head's centre line. */
export const EYE = { r: 0.019, lift: 0.012 };
