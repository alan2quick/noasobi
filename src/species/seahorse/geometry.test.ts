import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildSeahorseGeometry } from './geometry';
import { SPINE, silhouette } from './layout';

/** Even-odd point-in-polygon. */
function inside(poly: [number, number][], x: number, y: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

describe('seahorse geometry', () => {
  const g = buildSeahorseGeometry();
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const spine = g.getAttribute('aSpine');
  const pec = g.getAttribute('aPec');
  const eye = g.getAttribute('aEye');
  const nrm = g.getAttribute('normal');
  const tris = g.getIndex()!.count / 3;
  g.computeBoundingBox();
  const bb = g.boundingBox!;

  it('stays within the low-poly budget and carries the swim attributes', () => {
    expect(tris).toBeGreaterThanOrEqual(600);
    expect(tris).toBeLessThanOrEqual(1300);
    for (const name of ['aSpine', 'aPec', 'aEye', 'uv', 'normal']) expect(g.getAttribute(name)).toBeTruthy();
  });

  it('stands upright: about 1 unit tall, much narrower than tall, snout towards +X', () => {
    const h = bb.max.y - bb.min.y;
    expect(h).toBeGreaterThan(0.85);
    expect(h).toBeLessThanOrEqual(1);
    expect(bb.max.x - bb.min.x).toBeLessThan(h * 0.6);
    expect(bb.max.y).toBeLessThan(0.5);
    expect(bb.min.y).toBeGreaterThan(-0.5);
    // The snout is the forward-most part, up by the head.
    expect(SPINE[0].x).toBeCloseTo(bb.max.x, 1);
    expect(SPINE[0].y).toBeGreaterThan(0.3);
  });

  it('runs aSpine along the body: 0 at the snout, 1 at the curled tail tip', () => {
    let min = 1, max = 0;
    for (let i = 0; i < spine.count; i++) {
      min = Math.min(min, spine.getX(i));
      max = Math.max(max, spine.getX(i));
    }
    expect(min).toBe(0);
    expect(max).toBe(1);
  });

  it('never overlaps itself in the side view (the tail spiral clears the trunk)', () => {
    // Every tube ring centre lies inside the silhouette exactly once: the outline is a simple shape.
    const sil = silhouette();
    for (let i = 0; i < sil.length; i++) {
      const [ax, ay] = sil[i];
      const [bx, by] = sil[(i + 1) % sil.length];
      for (let j = i + 2; j < sil.length; j++) {
        if (i === 0 && j === sil.length - 1) continue;
        const [cx, cy] = sil[j];
        const [dx, dy] = sil[(j + 1) % sil.length];
        const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
        const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
        const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
        expect(d1 * d2 < 0 && d3 * d4 < 0, `silhouette edges ${i} and ${j} cross`).toBe(false);
      }
    }
    for (const p of SPINE.slice(1, -1)) expect(inside(sil, p.x, p.y)).toBe(true);
  });

  it('follows the bilateral uv convention: left flank (z<0) u<0.5, mirror at (1-u, v)', () => {
    const half = pos.count / 2;
    for (let i = 0; i < half; i++) {
      const j = i + half;
      expect(pos.getZ(i)).toBeLessThanOrEqual(1e-6);
      expect(pos.getZ(j)).toBeCloseTo(-pos.getZ(i), 6);
      expect(uv.getX(i)).toBeLessThan(0.5);
      expect(uv.getX(i)).toBeGreaterThan(0);
      expect(uv.getX(j)).toBeCloseTo(1 - uv.getX(i), 6);
      expect(uv.getY(j)).toBeCloseTo(uv.getY(i), 6);
      expect(uv.getY(i)).toBeGreaterThan(0);
      expect(uv.getY(i)).toBeLessThan(1);
    }
  });

  it('flutters its dorsal fin as one sheet and its pectorals as a pair', () => {
    const half = pos.count / 2;
    let dorsal = 0, paired = 0;
    for (let i = 0; i < half; i++) {
      const l = pec.getX(i);
      const r = pec.getX(i + half);
      if (l > 0) {
        dorsal++;
        expect(r).toBeCloseTo(l, 6); // median fin: same sign on both faces
        expect(pos.getZ(i)).toBe(0);
      } else if (l < 0) {
        paired++;
        expect(r).toBeCloseTo(-l, 6);
      }
      expect(Math.abs(l)).toBeLessThanOrEqual(0.5);
    }
    expect(dorsal).toBeGreaterThan(4);
    expect(paired).toBeGreaterThan(4);
  });

  it('has dark procedural eyes', () => {
    let eyes = 0;
    for (let i = 0; i < eye.count; i++) if (eye.getX(i) > 0.5) (eyes++, expect(eye.getX(i)).toBe(2));
    expect(eyes).toBeGreaterThan(0);
  });

  it('has outward-facing triangles that agree with vertex normals', () => {
    const idx = g.getIndex()!;
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), vn = new Vector3();
    let bad = 0;
    for (let t = 0; t < idx.count; t += 3) {
      a.fromBufferAttribute(pos, idx.getX(t));
      b.fromBufferAttribute(pos, idx.getX(t + 1));
      c.fromBufferAttribute(pos, idx.getX(t + 2));
      n.subVectors(b, a).cross(c.clone().sub(a));
      if (n.lengthSq() < 1e-12) continue;
      vn.fromBufferAttribute(nrm, idx.getX(t));
      if (n.dot(vn) < 0) bad++;
    }
    expect(bad).toBe(0);
  });
});
