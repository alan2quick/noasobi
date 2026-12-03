import {
  ANAL_BASE,
  ANAL_EDGE,
  CAUDAL_OUTLINE,
  CROWN,
  DORSAL_BASE,
  DORSAL_EDGE,
  GILL,
  LEFT_ORIGIN_PX,
  NOSE_X,
  PECTORAL_ISLAND,
  PECTORAL_OUTLINE,
  PELVIC_ISLAND,
  PELVIC_OUTLINE,
  PEDUNCLE_X,
  PX_PER_UNIT,
  TEX_W,
  bodyBot,
  bodyTop,
  medianFinPolygon,
} from './layout';
import { islandPoint } from '../common/fishMesh';
import type { Pt } from '../common/fishMesh';

/**
 * Natural queen angelfish colouring: a teal-blue body that warms to yellow-green below, every
 * scale rimmed in gold, a golden face with blue lips and gill edge, the dark blue "crown" on the
 * forehead, blue dorsal and anal fins with electric-blue margins and golden trailing lobes, and a
 * bright yellow tail and pectorals. Drawn in fish space for the left flank, then replayed
 * horizontally flipped for the right flank (the bilateral (1 - u) mirror). Units are fish units.
 */

const BODY_TOP = '#1f6f9c';
const BODY_MID = '#2f9a9a';
const BODY_LOW = '#9cc94e';
const SCALE_RIM = 'rgba(255, 214, 64, 0.55)';
const FACE = '#f0c232';
const BLUE = '#2a5fc4';
const ELECTRIC = '#4fc3ff';
const NAVY = '#152c6b';
const GOLD = '#ffb81f';
const YELLOW = '#ffd51c';
const WHITE = '#fbfbf6';
const LINE = '#1b2a3a';

type Ctx = CanvasRenderingContext2D;

function polyPath(ctx: Ctx, poly: Pt[]) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function bodyPath(ctx: Ctx, grow = 1.02) {
  const steps = 32;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = NOSE_X - (i / steps) * (NOSE_X - PEDUNCLE_X);
    const mid = (bodyTop(x) + bodyBot(x)) / 2;
    const y = mid + (bodyTop(x) - mid) * grow;
    if (i === 0) ctx.moveTo(x + 0.006, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(PEDUNCLE_X - 0.012, bodyTop(PEDUNCLE_X) * grow);
  ctx.lineTo(PEDUNCLE_X - 0.012, bodyBot(PEDUNCLE_X) * grow);
  for (let i = steps; i >= 0; i--) {
    const x = NOSE_X - (i / steps) * (NOSE_X - PEDUNCLE_X);
    const mid = (bodyTop(x) + bodyBot(x)) / 2;
    ctx.lineTo(i === 0 ? x + 0.006 : x, mid + (bodyBot(x) - mid) * grow);
  }
  ctx.closePath();
}

/** Open path through points (free fin edges: the body outline already closes them off). */
function linePath(ctx: Ctx, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

function islandPath(ctx: Ctx, island: { x: number; y: number }, outline: Pt[]) {
  polyPath(ctx, outline.map(([l, w]) => islandPoint(island, l, w)));
}

const dorsal = () => medianFinPolygon(DORSAL_BASE, DORSAL_EDGE, 1);
const anal = () => medianFinPolygon(ANAL_BASE, ANAL_EDGE, -1);

/** Fin with a blue body, an electric-blue free margin and a golden trailing lobe. */
function sailFin(ctx: Ctx, poly: Pt[], edge: Pt[], coloring: boolean) {
  polyPath(ctx, poly);
  if (coloring) {
    ctx.fillStyle = WHITE;
    ctx.fill();
    return;
  }
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.save();
  polyPath(ctx, poly);
  ctx.clip();
  // Golden lobe: everything behind the tail root.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.5);
  ctx.lineTo(-0.3, 0.5);
  ctx.lineTo(-0.6, 0.5);
  ctx.lineTo(-0.6, -0.5);
  ctx.closePath();
  ctx.fill();
  // Electric-blue margin along the free edge.
  ctx.strokeStyle = ELECTRIC;
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

/** `coloring`: white colouring-book page that keeps only the outlines. */
function drawFlank(ctx: Ctx, coloring: boolean) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Background (covers stray texels around the fins).
  ctx.fillStyle = coloring ? WHITE : BODY_MID;
  ctx.fillRect(-0.6, -0.6, 1.2, 1.2);

  // Fins first, the body on top hides their sunk bases.
  sailFin(ctx, dorsal(), DORSAL_EDGE.slice(0, 10), coloring);
  sailFin(ctx, anal(), ANAL_EDGE.slice(0, 7), coloring);
  polyPath(ctx, CAUDAL_OUTLINE);
  ctx.fillStyle = coloring ? WHITE : YELLOW;
  ctx.fill();

  // Body: teal-blue back, yellow-green belly.
  bodyPath(ctx);
  if (coloring) {
    ctx.fillStyle = WHITE;
  } else {
    const g = ctx.createLinearGradient(0, 0.23, 0, -0.21);
    g.addColorStop(0, BODY_TOP);
    g.addColorStop(0.45, BODY_MID);
    g.addColorStop(1, BODY_LOW);
    ctx.fillStyle = g;
  }
  ctx.fill();

  if (!coloring) {
    ctx.save();
    bodyPath(ctx);
    ctx.clip();
    // Gold-rimmed scales: offset rows of little arcs, each bulging towards the tail.
    ctx.strokeStyle = SCALE_RIM;
    ctx.lineWidth = 0.006;
    const step = 0.03;
    for (let row = 0, y = -0.24; y < 0.25; y += step * 0.8, row++) {
      for (let x = 0.22 - (row % 2) * step * 0.5; x > -0.26; x -= step) {
        ctx.beginPath();
        ctx.arc(x, y, step * 0.55, Math.PI * 0.55, Math.PI * 1.45);
        ctx.stroke();
      }
    }
    // Golden face over the gill cover, with a blue edge to the gill cover.
    ctx.fillStyle = FACE;
    ctx.beginPath();
    ctx.arc(GILL.x, GILL.y, GILL.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 0.014;
    ctx.beginPath();
    ctx.arc(GILL.x, GILL.y, GILL.r, Math.PI * 0.62, Math.PI * 1.32);
    ctx.stroke();
    // Blue lips.
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.ellipse(NOSE_X - 0.012, 0.002, 0.03, 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
    // The crown: dark spot ringed in electric blue, speckled with blue.
    ctx.fillStyle = ELECTRIC;
    ctx.beginPath();
    ctx.arc(CROWN.x, CROWN.y, CROWN.r * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.arc(CROWN.x, CROWN.y, CROWN.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ELECTRIC;
    for (const [dx, dy] of [[-0.012, 0.01], [0.01, 0.014], [0.004, -0.012], [-0.014, -0.008], [0.016, -0.002]]) {
      ctx.beginPath();
      ctx.arc(CROWN.x + dx, CROWN.y + dy, 0.0045, 0, Math.PI * 2);
      ctx.fill();
    }
    // A dark spot at the pectoral base (painted where the fin hinges on the flank).
    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.ellipse(0.2, -0.02, 0.016, 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Outlines.
  ctx.strokeStyle = coloring ? LINE : 'rgba(20, 40, 70, 0.55)';
  ctx.lineWidth = coloring ? 0.012 : 0.008;
  const d = dorsal();
  const a = anal();
  linePath(ctx, d.slice(0, DORSAL_EDGE.length + 2));
  ctx.stroke();
  linePath(ctx, a.slice(0, ANAL_EDGE.length + 2));
  ctx.stroke();
  linePath(ctx, CAUDAL_OUTLINE);
  ctx.stroke();
  bodyPath(ctx, 1);
  ctx.stroke();
  if (coloring) {
    // Regions to colour in: the gill cover, the crown, and where the golden lobes begin.
    ctx.save();
    bodyPath(ctx, 1);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(GILL.x, GILL.y, GILL.r, Math.PI * 0.62, Math.PI * 1.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CROWN.x, CROWN.y, CROWN.r * 1.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    polyPath(ctx, dorsal());
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-0.3, 0);
    ctx.lineTo(-0.3, 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    polyPath(ctx, anal());
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-0.3, 0);
    ctx.lineTo(-0.3, -0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Paired fin islands: golden-yellow pectoral, yellow pelvic with a blue leading edge.
  ctx.fillStyle = coloring ? WHITE : YELLOW;
  islandPath(ctx, PECTORAL_ISLAND, PECTORAL_OUTLINE);
  ctx.fill();
  ctx.strokeStyle = coloring ? LINE : 'rgba(150, 100, 0, 0.6)';
  ctx.lineWidth = 0.01;
  ctx.stroke();
  ctx.fillStyle = coloring ? WHITE : GOLD;
  islandPath(ctx, PELVIC_ISLAND, PELVIC_OUTLINE);
  ctx.fill();
  ctx.strokeStyle = coloring ? LINE : ELECTRIC;
  ctx.lineWidth = coloring ? 0.01 : 0.014;
  ctx.stroke();
}

function drawBothFlanks(ctx: Ctx, coloring: boolean) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const sx = W / TEX_W;
  const sy = H / (TEX_W / 2);
  ctx.save();
  // Left flank: fish (x, y) → canvas (256 - k x, 256 - k y).
  ctx.setTransform(-PX_PER_UNIT * sx, 0, 0, -PX_PER_UNIT * sy, LEFT_ORIGIN_PX[0] * sx, LEFT_ORIGIN_PX[1] * sy);
  drawFlank(ctx, coloring);
  // Right flank: the horizontal mirror of the whole canvas.
  ctx.setTransform(PX_PER_UNIT * sx, 0, 0, -PX_PER_UNIT * sy, (TEX_W - LEFT_ORIGIN_PX[0]) * sx, LEFT_ORIGIN_PX[1] * sy);
  drawFlank(ctx, coloring);
  ctx.restore();
}

export function drawAngelfishTemplate(ctx: Ctx) {
  drawBothFlanks(ctx, false);
}

/** White colouring-book page: body and fin outlines plus the gill cover, crown and lobe lines. */
export function drawAngelfishColoringPage(ctx: Ctx) {
  drawBothFlanks(ctx, true);
}
