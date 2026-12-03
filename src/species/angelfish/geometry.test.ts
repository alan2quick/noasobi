import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildAngelfishGeometry } from './geometry';
import { CAUDAL_OUTLINE, DORSAL_EDGE, ANAL_EDGE } from './layout';

describe('angelfish geometry', () => {
  const g = buildAngelfishGeometry();
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const spine = g.getAttribute('aSpine');
  const pec = g.getAttribute('aPec');
  const eye = g.getAttribute('aEye');
  const nrm = g.getAttribute('normal');
  const tris = g.getIndex()!.count / 3;

  it('stays within the low-poly budget and carries the swim attributes', () => {
    expect(tris).toBeGreaterThanOrEqual(500);
    expect(tris).toBeLessThanOrEqual(1100);
    for (const name of ['aSpine', 'aPec', 'aEye', 'uv', 'normal']) expect(g.getAttribute(name)).toBeTruthy();
  });

  it('is 1 unit long, snout +X, aSpine 0 at the snout → 1 at the tail', () => {
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    expect(bb.max.x).toBeCloseTo(0.5, 2);
    expect(bb.min.x).toBeCloseTo(-0.5, 2);
    // A tall fish: the fins make it nearly as tall as it is long.
    expect(bb.max.y - bb.min.y).toBeGreaterThan(0.55);
    for (let i = 0; i < pos.count; i++) {
      expect(spine.getX(i)).toBeCloseTo(Math.min(1, Math.max(0, 0.5 - pos.getX(i))), 5);
    }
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

  it('paired fins row outwards (opposite aPec signs on the two sides), median fins are still', () => {
    const half = pos.count / 2;
    let paired = 0;
    for (let i = 0; i < half; i++) {
      const p = pec.getX(i);
      expect(p).toBeLessThanOrEqual(0);
      expect(pec.getX(i + half)).toBeCloseTo(-p, 6);
      if (p < 0) paired++;
    }
    expect(paired).toBeGreaterThan(10);
  });

  it('has an amber-ringed procedural eye', () => {
    let eyes = 0;
    for (let i = 0; i < eye.count; i++) if (eye.getX(i) > 0.5) (eyes++, expect(eye.getX(i)).toBe(1));
    expect(eyes).toBeGreaterThan(0);
  });

  it('keeps the trailing lobes clear of the tail fin, so every fin has its own pixels', () => {
    const caudalTop = (x: number) => {
      // Upper caudal edge (outline points before the trailing edge) at x.
      const top = CAUDAL_OUTLINE.slice(0, 5);
      for (let k = 1; k < top.length; k++) {
        const [x0, y0] = top[k - 1];
        const [x1, y1] = top[k];
        if (x <= x0 && x >= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
      return 0;
    };
    // Underside of the dorsal lobe and top side of the anal lobe, behind the tail root.
    for (const [x, y] of DORSAL_EDGE.slice(10)) expect(y - caudalTop(x)).toBeGreaterThan(0.02);
    for (const [x, y] of ANAL_EDGE.slice(7)) expect(-caudalTop(x) - y).toBeGreaterThan(0.02);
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
