import type { SpeciesDef } from '../../core/types';
import { buildAngelfishGeometry } from './geometry';
import { drawAngelfishColoringPage, drawAngelfishTemplate } from './template';

/**
 * Queen angelfish. Geometry is 1 unit long (snout +X); the renderer scales it to
 * swim.bodyLength * entity.scale. A stately reef fish: it drifts between the kelp in pairs,
 * rowing with its pectorals and turning on the spot, rather than darting like a clownfish.
 * See layout.ts for the UV layout used by the studio.
 */
export const angelfish: SpeciesDef = {
  id: 'angelfish',
  name: 'Angelfish',
  kind: 'creature',
  biomes: ['ocean'],
  icon: '🐟',
  symmetry: 'bilateral',
  buildGeometry: buildAngelfishGeometry,
  drawTemplate: drawAngelfishTemplate,
  drawColoringPage: drawAngelfishColoringPage,
  // Left flank faces -Z: the flat view looks at the left flank, snout pointing left on screen.
  sideView: { direction: [0, 0, -1], up: [0, 1, 0] },
  locomotion: 'swim-fish',
  activity: 'diurnal',
  // Mid-water around the reef, near cover but roaming wider than clownfish.
  habitat: { heightMin: 0.8, heightMax: 4.5, coverAffinity: 0.45 },
  swim: {
    cruiseSpeed: 0.38,
    maxSpeed: 1.5,
    turnRate: 2.2,
    // Pairs and loose trios rather than shoals.
    schooling: 0.2,
    neighbourRadius: 2.5,
    bodyLength: 0.4,
    // Labriform swimmer: mostly pectoral rowing, a calm body.
    bodyWave: 0.35,
  },
  scaleRange: [0.85, 1.15],
  diet: 'flakes',
};

export { fishToCanvas } from './layout';
