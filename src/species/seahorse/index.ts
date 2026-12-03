import type { SpeciesDef } from '../../core/types';
import { buildSeahorseGeometry } from './geometry';
import { drawSeahorseColoringPage, drawSeahorseTemplate } from './template';

/**
 * Seahorse. It swims upright, so its geometry is measured by HEIGHT (~0.9 units tall, snout +X);
 * the renderer scales it by swim.bodyLength * entity.scale. Slow and gentle: it potters about
 * close to the kelp, pushed by its fluttering dorsal fin, its curled tail barely moving.
 * See layout.ts for the UV layout.
 */
export const seahorse: SpeciesDef = {
  id: 'seahorse',
  name: 'Seahorse',
  kind: 'creature',
  biomes: ['ocean'],
  // Unicode has no seahorse emoji; the catalog shows the rendered thumbnail anyway.
  icon: '🌊',
  symmetry: 'bilateral',
  buildGeometry: buildSeahorseGeometry,
  drawTemplate: drawSeahorseTemplate,
  drawColoringPage: drawSeahorseColoringPage,
  // Left flank faces -Z: the flat view looks at the left flank, snout pointing left on screen.
  sideView: { direction: [0, 0, -1], up: [0, 1, 0] },
  locomotion: 'swim-fish',
  activity: 'diurnal',
  // Low down and never far from the kelp it likes to hold on to.
  habitat: { heightMin: 0.5, heightMax: 2.2, coverAffinity: 0.9 },
  swim: {
    cruiseSpeed: 0.12,
    maxSpeed: 0.35,
    turnRate: 1.2,
    // Pairs.
    schooling: 0.1,
    neighbourRadius: 1.2,
    // Its height, as it swims upright.
    bodyLength: 0.28,
    roamRadius: 4,
    // Upright and stiff: no body wave, only the curled tail sways, and only slightly.
    bodyWave: 0,
    tailBeat: 0.25,
  },
  scaleRange: [0.85, 1.15],
  diet: 'flakes',
};

export { fishToCanvas } from './layout';
