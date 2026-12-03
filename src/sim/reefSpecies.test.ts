import { describe, expect, it } from 'vitest';
import { FishSim } from './fishSim';
import { runtime } from '../core/runtime';
import { terrainHeight } from '../core/terrain';
import type { PlacedEntity } from '../core/types';
import { getSpecies } from '../species';
import { angelfish } from '../species/angelfish';
import { seahorse } from '../species/seahorse';

/** The real angelfish and seahorse definitions, swimming among a kelp grove. */
function ent(id: string, speciesId: string, x: number, h: number, z: number): PlacedEntity {
  return { id, speciesId, designId: `template:${speciesId}`, name: id, position: [x, terrainHeight(x, z) + h, z], rotationY: 0, scale: 1 };
}

function grove(): PlacedEntity[] {
  const out: PlacedEntity[] = [];
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    out.push(ent(`k${k}`, 'kelp', Math.cos(a) * (1 + k * 0.3), 0, Math.sin(a) * (1 + k * 0.3)));
  }
  return out;
}

describe('reef species in the fish sim', () => {
  it('seahorses potter slowly near the kelp, low down, and barely swing their tails', () => {
    runtime.transforms.clear();
    runtime.daylight = 1;
    const sim = new FishSim(getSpecies);
    const kelp = grove();
    sim.sync([...kelp, ent('s1', 'seahorse', 0.5, 1, 0.5), ent('s2', 'seahorse', -0.5, 1.2, 0), ent('a1', 'angelfish', 0, 2.5, 1)]);
    const hs = seahorse.swim!;
    let maxSpeed = 0;
    let maxTailAmp = 0;
    let maxAngelTail = 0;
    const sb = sim.batchFor(seahorse);
    const ab = sim.batchFor(angelfish);
    for (let f = 0; f < 60 * 60; f++) {
      sim.step(1 / 60, 0, 3, 6);
      for (const id of ['s1', 's2']) maxSpeed = Math.max(maxSpeed, sim.speedOf(id));
      for (let s = 0; s < sb.count; s++) maxTailAmp = Math.max(maxTailAmp, sb.swim[s * 4 + 1]);
      for (let s = 0; s < ab.count; s++) maxAngelTail = Math.max(maxAngelTail, ab.swim[s * 4 + 1]);
      if (f > 60 * 10 && f % 30 === 0) {
        for (const id of ['s1', 's2']) {
          const p = runtime.transforms.get(id)!.position;
          expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
          const h = p.y - terrainHeight(p.x, p.z);
          expect(h).toBeGreaterThan(hs.bodyLength * 0.4);
          expect(h).toBeLessThan(seahorse.habitat.heightMax + 1);
          // Never wanders off from the grove.
          const nearest = Math.min(...kelp.map((k) => Math.hypot(k.position[0] - p.x, k.position[2] - p.z)));
          expect(nearest).toBeLessThan(4);
        }
      }
    }
    expect(maxSpeed).toBeLessThanOrEqual(hs.maxSpeed + 1e-6);
    // The curled tail only sways a little; the angelfish swings its tail well over twice as wide.
    expect(maxTailAmp).toBeLessThan(0.08); // body units at the tail tip, peaks only in short bursts
    expect(maxAngelTail).toBeGreaterThan(maxTailAmp * 2.5);
  });

  it('angelfish keep to mid-water around the reef', () => {
    runtime.transforms.clear();
    runtime.daylight = 1;
    const sim = new FishSim(getSpecies);
    sim.sync([...grove(), ent('a1', 'angelfish', 0, 2, 1), ent('a2', 'angelfish', 1, 2.5, 0)]);
    for (let f = 0; f < 60 * 60; f++) {
      sim.step(1 / 60, 0, 3, 6);
      if (f > 60 * 10 && f % 30 === 0) {
        for (const id of ['a1', 'a2']) {
          const p = runtime.transforms.get(id)!.position;
          const h = p.y - terrainHeight(p.x, p.z);
          expect(h).toBeGreaterThan(angelfish.habitat.heightMin * 0.4);
          expect(h).toBeLessThan(angelfish.habitat.heightMax + 1.5);
          expect(Math.hypot(p.x, p.z)).toBeLessThan(15);
        }
      }
    }
  });
});
