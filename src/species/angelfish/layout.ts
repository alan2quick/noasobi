/**
 * Queen angelfish shape + UV layout, shared by the procedural mesh (geometry.ts) and the template
 * painters (template.ts) so the two can never drift apart. Pure data/maths, no DOM, no three.
 * Follows the clownfish layout conventions.
 *
 * Fish space: forward +X, up +Y, left flank faces -Z. Snout tip at x = +0.5, the trailing tip of
 * the dorsal fin at x = -0.5 (1 unit long), body centre line around y = 0.
 *
 * ── UV LAYOUT (bilateral, 1024 x 512 design canvas) ───────────────────────────────────────────
 *  Planar side projection, same scale on both axes (471.04 canvas px per unit):
 *
 *    left flank  (u < 0.5):  px = 256 - 471.04 * x      py = 256 - 471.04 * y
 *    right flank (u >= 0.5): px = 768 + 471.04 * x      py = 256 - 471.04 * y   (= 1024 - left px)
 *
 *  The LEFT half of the canvas is the left flank seen from the fish's left (-Z), snout pointing
 *  LEFT (snout tip at px 20, trailing fin tips at px ~490), back up. The right half is its
 *  horizontal mirror. A tall fish: the body spans py ~150..355 and the dorsal/anal fins reach
 *  py ~110..400.
 *
 *  - Body shell: each flank's half of the body uses the planar projection above.
 *  - Median fins (dorsal, anal, caudal; thin sheets): the face looking at -Z uses the left-half
 *    projection, the face looking at +Z the right-half one. The long trailing lobes of the dorsal
 *    and anal fins pass above and below the tail fin without overlapping it, so every fin has its
 *    own pixels.
 *  - Paired fins sit ON the flank in the side view, so they get their own islands. The fish is
 *    too tall for the strip below it, so they use the free corners in front of the face:
 *       pectoral island: hinge at px ~35, py ~77 (above the snout), extends right to px ~103
 *       pelvic   island: hinge at px ~35, py ~435 (below the chin), extends right to px ~130
 *    (right flank: mirrored, px' = 1024 - px).
 *  - The eye is separate, non-paintable geometry (see geometry.ts). Its centre in the side view
 *    is canvas ~(86, 230) left / (938, 230) right, radius ~16 px.
 * ──────────────────────────────────────────────────────────────────────────────────────────────
 */

import { makePlanarUV } from '../common/fishMesh';
import type { Pt } from '../common/fishMesh';

export const TEX_W = 1024;
export const TEX_H = 512;
/** Canvas pixels per unit (both axes, so the side view is undistorted). */
export const PX_PER_UNIT = 471.04;
/** Canvas position of fish (0,0) in the left half. */
export const LEFT_ORIGIN_PX: Pt = [256, 256];

export const NOSE_X = 0.5;
export const TAIL_X = -0.5;
/** Body (shell) length from snout to the end of the caudal peduncle, units. */
export const BODY_LEN = 0.75;
export const PEDUNCLE_X = NOSE_X - BODY_LEN; // -0.25

/** Fish-space point → design-texture uv for the given flank (-1 = left, +1 = right). */
export const planarUV = makePlanarUV(PX_PER_UNIT, LEFT_ORIGIN_PX, TEX_W, TEX_H);

/** Fish-space point → left-half canvas pixel (for studio guides). */
export function fishToCanvas(x: number, y: number): Pt {
  return [LEFT_ORIGIN_PX[0] - PX_PER_UNIT * x, LEFT_ORIGIN_PX[1] - PX_PER_UNIT * y];
}

// ── Body profile ────────────────────────────────────────────────────────────────────────────────
// Knots along t = (NOSE_X - x) / BODY_LEN. Holacanthus ciliaris: a deep, disc-like oval (depth
// ≈ 0.55 SL), small pointed mouth, steep forehead, short deep peduncle, very compressed.
export const PROFILE_T = [0, 0.03, 0.08, 0.15, 0.24, 0.35, 0.46, 0.57, 0.68, 0.79, 0.88, 0.95, 1.0];
export const PROFILE_TOP = [0.012, 0.05, 0.096, 0.148, 0.19, 0.214, 0.226, 0.226, 0.21, 0.17, 0.12, 0.086, 0.07];
export const PROFILE_BOT = [-0.008, -0.036, -0.07, -0.108, -0.148, -0.183, -0.205, -0.21, -0.195, -0.155, -0.11, -0.078, -0.064];
export const PROFILE_HW = [0.0, 0.018, 0.03, 0.04, 0.048, 0.053, 0.055, 0.053, 0.048, 0.04, 0.03, 0.024, 0.021];

function sample(arr: number[], x: number): number {
  const t = Math.min(1, Math.max(0, (NOSE_X - x) / BODY_LEN));
  for (let i = 1; i < PROFILE_T.length; i++) {
    if (t <= PROFILE_T[i]) {
      const k = (t - PROFILE_T[i - 1]) / (PROFILE_T[i] - PROFILE_T[i - 1]);
      const s = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
      return arr[i - 1] + (arr[i] - arr[i - 1]) * s;
    }
  }
  return arr[arr.length - 1];
}

export const bodyTop = (x: number) => sample(PROFILE_TOP, x);
export const bodyBot = (x: number) => sample(PROFILE_BOT, x);
export const bodyHalfWidth = (x: number) => sample(PROFILE_HW, x);

/** Cross-section exponents: flat flanks (a laterally compressed, disc-like body). */
export const SECTION_Z_EXP = 0.6;
export const SECTION_Y_EXP = 0.9;

/** |z| of the body surface at (x, y) on the flank (0 outside the body). */
export function surfaceZ(x: number, y: number): number {
  const top = bodyTop(x);
  const bot = bodyBot(x);
  const mid = (top + bot) / 2;
  const half = (top - bot) / 2;
  if (half <= 0) return 0;
  const yn = Math.min(1, Math.abs((y - mid) / half));
  const c = Math.pow(yn, 1 / SECTION_Y_EXP);
  const s = Math.sqrt(Math.max(0, 1 - c * c));
  return bodyHalfWidth(x) * Math.pow(s, SECTION_Z_EXP);
}

// ── Median fins ─────────────────────────────────────────────────────────────────────────────────
/** How far a fin base is sunk into the body so no gap shows. */
export const FIN_EMBED = 0.012;
export const FIN_BASE_STEP = 0.03;

/**
 * Dorsal fin: base along the back from DORSAL_BASE[0] to DORSAL_BASE[1]; free edge as absolute
 * [x, y] points, front to back, ending in a long trailing lobe that sweeps back over the tail fin.
 */
export const DORSAL_BASE: [number, number] = [0.21, -0.245];
export const DORSAL_EDGE: Pt[] = [
  [0.18, 0.255],
  [0.12, 0.282],
  [0.05, 0.298],
  [-0.02, 0.31],
  [-0.1, 0.312],
  [-0.18, 0.298],
  [-0.26, 0.272],
  [-0.34, 0.248],
  [-0.42, 0.228],
  [-0.5, 0.212], // trailing lobe tip
  [-0.44, 0.182],
  [-0.36, 0.152],
  [-0.29, 0.116],
];
/** Anal fin: base along the belly, a long trailing lobe sweeping back under the tail fin. */
export const ANAL_BASE: [number, number] = [0.0, -0.245];
export const ANAL_EDGE: Pt[] = [
  [-0.03, -0.258],
  [-0.09, -0.285],
  [-0.16, -0.284],
  [-0.24, -0.262],
  [-0.32, -0.238],
  [-0.41, -0.216],
  [-0.485, -0.198], // trailing lobe tip
  [-0.43, -0.17],
  [-0.35, -0.142],
  [-0.285, -0.108],
];

/** Closed fin polygon: base front, free edge front → back, then the base back → front. */
export function medianFinPolygon(base: [number, number], edge: Pt[], dir: 1 | -1): Pt[] {
  const y = (x: number) => (dir > 0 ? bodyTop(x) - FIN_EMBED : bodyBot(x) + FIN_EMBED);
  const [xf, xb] = base;
  const poly: Pt[] = [[xf, y(xf)], ...edge, [xb, y(xb)]];
  const n = Math.floor((xf - xb) / FIN_BASE_STEP);
  for (let k = 1; k <= n; k++) {
    const x = xb + k * FIN_BASE_STEP;
    if (x < xf - 0.008) poly.push([x, y(x)]);
  }
  return poly;
}

/** Tail fin: broad and squarish with slightly rounded corners. Outline root top → back → root bottom. */
export const CAUDAL_OUTLINE: Pt[] = [
  [-0.235, 0.06],
  [-0.29, 0.084],
  [-0.35, 0.104],
  [-0.41, 0.122],
  [-0.448, 0.128],
  [-0.462, 0.09],
  [-0.468, 0.03],
  [-0.468, -0.03],
  [-0.462, -0.088],
  [-0.448, -0.122],
  [-0.41, -0.118],
  [-0.35, -0.1],
  [-0.29, -0.08],
  [-0.235, -0.055],
];

// ── Paired fins (own UV islands) ────────────────────────────────────────────────────────────────
/** Outline in fin-local units [along the span (0 = hinge), across (+ = towards the back)]. */
export const PECTORAL_OUTLINE: Pt[] = [
  [0, 0.03],
  [0.04, 0.045],
  [0.08, 0.05],
  [0.115, 0.042],
  [0.138, 0.02],
  [0.145, 0.0],
  [0.138, -0.02],
  [0.11, -0.035],
  [0.07, -0.04],
  [0.03, -0.032],
  [0, -0.022],
];
/** Long, pointed pelvic fin ending in a fine filament. */
export const PELVIC_OUTLINE: Pt[] = [
  [0, 0.02],
  [0.05, 0.024],
  [0.1, 0.02],
  [0.15, 0.011],
  [0.2, 0.0],
  [0.14, -0.005],
  [0.08, -0.013],
  [0.03, -0.018],
  [0, -0.016],
];
export const PECTORAL_LEN = 0.145;
export const PELVIC_LEN = 0.2;

/** Island anchors in "virtual fish space": the free corners above the snout and below the chin. */
export const PECTORAL_ISLAND = { x: 0.47, y: 0.38 };
export const PELVIC_ISLAND = { x: 0.47, y: -0.38 };

/** Hinge positions on the body. */
export const PECTORAL_BASE = { x: 0.2, y: -0.02 };
export const PELVIC_BASE = { x: 0.215 };

// ── Face details (texture only) ─────────────────────────────────────────────────────────────────
/** The "crown": a dark spot ringed in electric blue on the forehead. */
export const CROWN = { x: 0.27, y: 0.15, r: 0.032 };
/** Gill cover rear edge: centre and radius of the arc (texture only). */
export const GILL = { x: 0.37, y: -0.01, r: 0.15 };

// ── Eye ─────────────────────────────────────────────────────────────────────────────────────────
export const EYE = { x: 0.365, y: 0.055, r: 0.034 };
