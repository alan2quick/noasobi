import type { BufferGeometry } from 'three';
import { FishMeshBuilder, buildEyeDome, buildPairedFin, buildSheet, triangulate } from '../common/fishMesh';
import {
  EYE,
  EYE_U,
  PECTORAL_ISLAND,
  PECTORAL_LEN,
  PECTORAL_OUTLINE,
  PECTORAL_U,
  SPINE,
  coronetPolygon,
  dorsalPolygon,
  planarUV,
  sampleSmooth,
} from './layout';

/**
 * Procedural low-poly seahorse: one tube swept along the spine curve (see layout.ts), deeper on
 * the belly than on the back, ending in a curled tail; a dorsal fin on the lower back, a crown of
 * knobs on the head, two tiny pectoral fins behind the eyes and dark procedural eyes (isEye = 2).
 * Built for the left half (z <= 0) and mirrored (see common/fishMesh.ts).
 *
 * Attribute notes specific to the seahorse:
 *  - aSpine is the arc-length fraction along the spine (snout 0 .. curled tail tip 1). With the
 *    species' bodyWave of 0 the swim shader only moves the curled tail, and only a little.
 *  - aPec: the dorsal fin is what drives a seahorse, so it flutters (a median-fin weight that
 *    grows towards its free edge, same sign on both faces). The pectorals flutter as paired fins.
 */

const SEGS = 6; // segments per half ring (belly → back)
/** Dorsal fin flutter weight at its free edge (aPec), and the pectorals'. */
const DORSAL_FLUTTER = 0.4;
const PECTORAL_FLUTTER = 0.45;

function buildBody(m: FishMeshBuilder) {
  const rings: number[][] = [];
  for (const p of SPINE) {
    const ring: number[] = [];
    for (let j = 0; j <= SEGS; j++) {
      const th = (j / SEGS) * Math.PI;
      const c = Math.cos(th);
      const r = c >= 0 ? p.rV : p.rD;
      const z = -p.hw * Math.pow(Math.sin(th), 0.9);
      ring.push(m.v(p.x + p.nx * r * c, p.y + p.ny * r * c, Math.abs(z) < 1e-9 ? 0 : z, 0, { spine: p.u }));
    }
    rings.push(ring);
  }
  // Mouth: a small cap at the snout tip.
  const s0 = SPINE[0];
  const mouth = m.v(s0.x - s0.tx * 0.006, s0.y - s0.ty * 0.006, 0, 0, { spine: 0 });
  for (let j = 0; j < SEGS; j++) m.triAwayFrom(mouth, rings[0][j], rings[0][j + 1], SPINE[1].x, SPINE[1].y, 0);
  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    const cx = (SPINE[k].x + SPINE[k + 1].x) / 2;
    const cy = (SPINE[k].y + SPINE[k + 1].y) / 2;
    for (let j = 0; j < SEGS; j++) {
      m.triAwayFrom(r0[j], r1[j], r1[j + 1], cx, cy, 0);
      m.triAwayFrom(r0[j], r1[j + 1], r0[j + 1], cx, cy, 0);
    }
  }
  // Tail tip: a short point.
  const sl = SPINE[SPINE.length - 1];
  const prev = SPINE[SPINE.length - 2];
  const tip = m.v(sl.x + sl.tx * 0.008, sl.y + sl.ty * 0.008, 0, 0, { spine: 1 });
  const last = rings[rings.length - 1];
  for (let j = 0; j < SEGS; j++) m.triAwayFrom(tip, last[j + 1], last[j], prev.x, prev.y, 0);
}

function buildDorsalFin(m: FishMeshBuilder) {
  const { poly, height, u } = dorsalPolygon();
  const maxH = Math.max(...height);
  const ids = poly.map(([x, y], i) =>
    m.v(x, y, 0, 1, { pec: (height[i] / maxH) * DORSAL_FLUTTER, medianPec: true, spine: u[i] }),
  );
  for (const [a, b, c] of triangulate(poly)) m.tri(ids[a], ids[b], ids[c], 0, 0, -1);
}

function buildCoronet(m: FishMeshBuilder) {
  const { poly, u } = coronetPolygon();
  const mid = u.reduce((a, b) => a + b, 0) / u.length;
  buildSheet(m, poly, undefined, () => mid);
}

export function buildSeahorseGeometry(): BufferGeometry {
  const m = new FishMeshBuilder(planarUV);
  buildBody(m);
  buildDorsalFin(m);
  buildCoronet(m);

  // Pectoral "ears": behind the head, low on the cheek, fanning back and out from the flank.
  const p = sampleSmooth(PECTORAL_U);
  const base: [number, number, number] = [p.x + p.nx * p.rV * 0.15, p.y + p.ny * p.rV * 0.15, -p.hw * 0.95];
  buildPairedFin(m, base, [-p.nx * 0.5 + p.tx * 0.3, -p.ny * 0.5 + p.ty * 0.3, -0.8], [p.tx, p.ty, 0], PECTORAL_OUTLINE, PECTORAL_ISLAND, PECTORAL_LEN, PECTORAL_FLUTTER, PECTORAL_U);

  // Eye: on the side of the head, a little above its centre line.
  const e = sampleSmooth(EYE_U);
  const ex = e.x - e.nx * EYE.lift;
  const ey = e.y - e.ny * EYE.lift;
  buildEyeDome(m, ex, ey, -e.hw * 0.97, EYE.r, [0.25, 0.15, -1], 2, 0.45, EYE_U);
  return m.build(0.6);
}
