import {
  LEFT_ORIGIN_PX,
  PECTORAL_ISLAND,
  PECTORAL_OUTLINE,
  PX_PER_UNIT,
  SPINE,
  TEX_W,
  coronetPolygon,
  dorsalPolygon,
  sampleSmooth,
  silhouette,
} from './layout';
import { islandPoint } from '../common/fishMesh';
import type { Pt } from '../common/fishMesh';

/**
 * Natural seahorse colouring: warm golden orange, darker along the back and paler on the belly,
 * the bony rings of the trunk and tail showing as fine darker bands, a sprinkle of pale speckles,
 * a banded snout, a darker crown and a pale, finely rayed dorsal fin. Drawn in shape space for the
 * left flank, then replayed horizontally flipped for the right flank (the bilateral mirror).
 */

const BASE = '#f39a26';
const BACK = '#d0661a';
const BELLY = '#ffcf6a';
const RING = 'rgba(150, 70, 10, 0.45)';
const SPECKLE = 'rgba(255, 246, 220, 0.85)';
const CROWN = '#c25a16';
const FIN = '#ffe2a6';
const FIN_RAY = 'rgba(214, 120, 40, 0.8)';
const WHITE = '#fbfbf6';
const LINE = '#3a2414';
const OUTLINE = 'rgba(110, 50, 10, 0.55)';

type Ctx = CanvasRenderingContext2D;

function polyPath(ctx: Ctx, poly: Pt[]) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Band along the body between the edge on one side (side = 1 belly, -1 back) and an inner line. */
function sideBand(ctx: Ctx, side: 1 | -1, inner: number, u0: number, u1: number) {
  const pts = SPINE.filter((p) => p.u >= u0 && p.u <= u1);
  const edge: Pt[] = pts.map((p) => {
    const r = (side > 0 ? p.rV : p.rD) * 1.1;
    return [p.x + p.nx * r * side, p.y + p.ny * r * side];
  });
  const mid: Pt[] = pts.map((p) => {
    const r = (side > 0 ? p.rV : p.rD) * inner;
    return [p.x + p.nx * r * side, p.y + p.ny * r * side];
  });
  polyPath(ctx, [...edge, ...mid.reverse()]);
}

/** A ring line across the body at u, from the belly edge to the back edge. */
function ringLine(ctx: Ctx, u: number, inset = 1) {
  const p = sampleSmooth(u);
  ctx.beginPath();
  ctx.moveTo(p.x + p.nx * p.rV * inset, p.y + p.ny * p.rV * inset);
  ctx.lineTo(p.x - p.nx * p.rD * inset, p.y - p.ny * p.rD * inset);
  ctx.stroke();
}

/** Small deterministic PRNG so the speckles are the same every time. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function drawFlank(ctx: Ctx, coloring: boolean) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = coloring ? WHITE : BASE;
  ctx.fillRect(-0.6, -0.6, 1.2, 1.2);

  const body = silhouette();
  const dorsal = dorsalPolygon();
  const crown = coronetPolygon().poly;

  // Dorsal fin: pale with fine rays fanning from its base.
  polyPath(ctx, dorsal.poly);
  ctx.fillStyle = coloring ? WHITE : FIN;
  ctx.fill();
  if (!coloring) {
    ctx.save();
    polyPath(ctx, dorsal.poly);
    ctx.clip();
    ctx.strokeStyle = FIN_RAY;
    ctx.lineWidth = 0.003;
    const n = dorsal.height.length;
    const half = (n + 1) / 2;
    // Free-edge points are 1..half-2, their bases are mirrored in the second half of the polygon.
    for (let k = 1; k < half - 1; k++) {
      const tipPt = dorsal.poly[k];
      const basePt = dorsal.poly[n - k];
      ctx.beginPath();
      ctx.moveTo(basePt[0], basePt[1]);
      ctx.lineTo(tipPt[0], tipPt[1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crown.
  polyPath(ctx, crown);
  ctx.fillStyle = coloring ? WHITE : CROWN;
  ctx.fill();

  // Body.
  polyPath(ctx, body);
  ctx.fillStyle = coloring ? WHITE : BASE;
  ctx.fill();

  if (!coloring) {
    ctx.save();
    polyPath(ctx, body);
    ctx.clip();
    // Darker back, paler belly.
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = BACK;
    sideBand(ctx, -1, 0.25, 0.1, 1);
    ctx.fill();
    ctx.fillStyle = BELLY;
    sideBand(ctx, 1, 0.2, 0.12, 0.78);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Bony rings along the trunk and tail.
    ctx.strokeStyle = RING;
    ctx.lineWidth = 0.006;
    for (let u = 0.33; u < 0.98; u += 0.026) ringLine(ctx, u, 1.1);
    // Banded snout and a darker mouth.
    ctx.strokeStyle = 'rgba(150, 70, 10, 0.6)';
    ctx.lineWidth = 0.01;
    for (const u of [0.035, 0.065]) ringLine(ctx, u, 1.2);
    ctx.lineWidth = 0.016;
    ringLine(ctx, 0.004, 1.3);
    // Pale speckles over the head and trunk.
    const r = rng(11);
    ctx.fillStyle = SPECKLE;
    for (let i = 0; i < 70; i++) {
      const p = sampleSmooth(0.1 + r() * 0.62);
      const side = r() * 2 - 1;
      const rad = side > 0 ? p.rV : p.rD;
      ctx.beginPath();
      ctx.arc(p.x + p.nx * rad * side * 0.85, p.y + p.ny * rad * side * 0.85, 0.003 + r() * 0.004, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Outlines.
  ctx.strokeStyle = coloring ? LINE : OUTLINE;
  ctx.lineWidth = coloring ? 0.008 : 0.006;
  polyPath(ctx, body);
  ctx.stroke();
  polyPath(ctx, dorsal.poly);
  ctx.stroke();
  polyPath(ctx, crown);
  ctx.stroke();
  if (coloring) {
    // Stripes to colour in: every other bony ring, plus the snout bands.
    ctx.save();
    polyPath(ctx, body);
    ctx.clip();
    for (let u = 0.33; u < 0.98; u += 0.052) ringLine(ctx, u, 1.1);
    for (const u of [0.035, 0.065]) ringLine(ctx, u, 1.2);
    ctx.restore();
  }

  // Pectoral fin island.
  polyPath(ctx, PECTORAL_OUTLINE.map(([l, w]) => islandPoint(PECTORAL_ISLAND, l, w)));
  ctx.fillStyle = coloring ? WHITE : FIN;
  ctx.fill();
  ctx.strokeStyle = coloring ? LINE : FIN_RAY;
  ctx.lineWidth = 0.006;
  ctx.stroke();
}

function drawBothFlanks(ctx: Ctx, coloring: boolean) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const sx = W / TEX_W;
  const sy = H / (TEX_W / 2);
  ctx.save();
  ctx.setTransform(-PX_PER_UNIT * sx, 0, 0, -PX_PER_UNIT * sy, LEFT_ORIGIN_PX[0] * sx, LEFT_ORIGIN_PX[1] * sy);
  drawFlank(ctx, coloring);
  ctx.setTransform(PX_PER_UNIT * sx, 0, 0, -PX_PER_UNIT * sy, (TEX_W - LEFT_ORIGIN_PX[0]) * sx, LEFT_ORIGIN_PX[1] * sy);
  drawFlank(ctx, coloring);
  ctx.restore();
}

export function drawSeahorseTemplate(ctx: Ctx) {
  drawBothFlanks(ctx, false);
}

/** White colouring-book page: outlines of the body, fins and crown, plus stripes along the rings. */
export function drawSeahorseColoringPage(ctx: Ctx) {
  drawBothFlanks(ctx, true);
}
