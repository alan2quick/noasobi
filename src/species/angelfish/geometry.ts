import type { BufferGeometry } from 'three';
import { FishMeshBuilder, buildEyeDome, buildPairedFin, buildSheet } from '../common/fishMesh';
import {
  ANAL_BASE,
  ANAL_EDGE,
  BODY_LEN,
  CAUDAL_OUTLINE,
  DORSAL_BASE,
  DORSAL_EDGE,
  EYE,
  NOSE_X,
  PECTORAL_BASE,
  PECTORAL_ISLAND,
  PECTORAL_LEN,
  PECTORAL_OUTLINE,
  PELVIC_BASE,
  PELVIC_ISLAND,
  PELVIC_LEN,
  PELVIC_OUTLINE,
  PEDUNCLE_X,
  PROFILE_BOT,
  PROFILE_HW,
  PROFILE_T,
  PROFILE_TOP,
  SECTION_Y_EXP,
  SECTION_Z_EXP,
  bodyBot,
  bodyTop,
  medianFinPolygon,
  planarUV,
  surfaceZ,
} from './layout';

/**
 * Procedural low-poly queen angelfish, built for the left half (z <= 0) and mirrored (see
 * common/fishMesh.ts for the vertex attributes). A tall, flat disc of a body with sail-like dorsal
 * and anal fins whose long lobes trail past the tail; the pectorals row (aPec) as it hovers. The
 * eye is a separate procedural dome (isEye = 1, the amber-ringed reef-fish eye).
 */

const SEGS = 10; // segments per half ring (top → bottom)

function sectionPoint(top: number, bot: number, hw: number, theta: number): [number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const mid = (top + bot) / 2;
  const half = (top - bot) / 2;
  const y = mid + half * Math.sign(c) * Math.pow(Math.abs(c), SECTION_Y_EXP);
  const z = -hw * Math.pow(Math.abs(s), SECTION_Z_EXP);
  return [y, z];
}

/** Body triangle oriented away from the fish's long axis. */
function bodyTri(m: FishMeshBuilder, a: number, b: number, c: number) {
  const p = m.pos;
  const cx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3;
  const ax = Math.min(0.32, Math.max(-0.18, cx));
  m.triAwayFrom(a, b, c, ax, 0.005, 0);
}

function buildBody(m: FishMeshBuilder) {
  const rings: number[][] = [];
  for (let k = 1; k < PROFILE_T.length; k++) {
    const x = NOSE_X - PROFILE_T[k] * BODY_LEN;
    const ring: number[] = [];
    for (let j = 0; j <= SEGS; j++) {
      const [y, z] = sectionPoint(PROFILE_TOP[k], PROFILE_BOT[k], PROFILE_HW[k], (j / SEGS) * Math.PI);
      ring.push(m.v(x, y, z, 0));
    }
    rings.push(ring);
  }
  // Small pointed mouth: fan to the snout tip.
  const nose = m.v(NOSE_X, (PROFILE_BOT[0] + PROFILE_TOP[0]) / 2, 0, 0);
  for (let j = 0; j < SEGS; j++) bodyTri(m, nose, rings[0][j], rings[0][j + 1]);
  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    for (let j = 0; j < SEGS; j++) {
      bodyTri(m, r0[j], r1[j], r1[j + 1]);
      bodyTri(m, r0[j], r1[j + 1], r0[j + 1]);
    }
  }
  // Close the peduncle (hidden by the caudal fin root).
  const last = rings[rings.length - 1];
  const cap = m.v(PEDUNCLE_X - 0.006, (bodyTop(PEDUNCLE_X) + bodyBot(PEDUNCLE_X)) / 2, 0, 0);
  for (let j = 0; j < SEGS; j++) bodyTri(m, cap, last[j + 1], last[j]);
}

export function buildAngelfishGeometry(): BufferGeometry {
  const m = new FishMeshBuilder(planarUV, NOSE_X);
  buildBody(m);
  buildSheet(m, medianFinPolygon(DORSAL_BASE, DORSAL_EDGE, 1));
  buildSheet(m, medianFinPolygon(ANAL_BASE, ANAL_EDGE, -1));
  buildSheet(m, CAUDAL_OUTLINE);

  // Pectoral: just behind the gill cover, angled back and out; it does most of the swimming.
  const px = PECTORAL_BASE.x;
  const py = PECTORAL_BASE.y;
  buildPairedFin(m, [px, py, -surfaceZ(px, py) + 0.004], [-1, -0.15, -0.45], [0.2, 1, 0], PECTORAL_OUTLINE, PECTORAL_ISLAND, PECTORAL_LEN);
  // Pelvic: long and pointed under the throat, trailing back and down.
  const vx = PELVIC_BASE.x;
  const vy = bodyBot(vx) + 0.016;
  buildPairedFin(m, [vx, vy, -0.02], [-0.7, -0.65, -0.18], [1, 0, 0], PELVIC_OUTLINE, PELVIC_ISLAND, PELVIC_LEN, 0.5);

  buildEyeDome(m, EYE.x, EYE.y, -surfaceZ(EYE.x, EYE.y), EYE.r, [0.2, 0.08, -1], 1);
  return m.build();
}
