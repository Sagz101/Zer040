import type { CityDistrictId } from './cityNetwork';

export type DistrictArchitectureStyle =
  | 'residential-compound'
  | 'market-street'
  | 'civic-modern'
  | 'rail-industrial'
  | 'waterfront-commercial'
  | 'motorway-service'
  | 'airfield-utility';

export interface DistrictArchitectureProfile {
  districtId: CityDistrictId;
  style: DistrictArchitectureStyle;
  archetypeWeights: [number, number, number, number];
  facadePalette: readonly number[];
  trimPalette: readonly number[];
  heightScale: number;
  footprintScale: number;
  signatureFeatures: readonly string[];
}

export const DISTRICT_ARCHITECTURE: Record<CityDistrictId, DistrictArchitectureProfile> = {
  southgate: {
    districtId: 'southgate', style: 'residential-compound',
    archetypeWeights: [0.02, 0.24, 0.04, 0.70],
    facadePalette: [0xd9c6a5, 0xc7b79a, 0xe6d7bd, 0xb9aa91, 0xd7b58a],
    trimPalette: [0x8b7355, 0x9a8060, 0x6b705c],
    heightScale: 0.82, footprintScale: 1.08,
    signatureFeatures: ['boundary-walls', 'courtyard-houses', 'verandas', 'solar-water-tanks'],
  },
  oldTown: {
    districtId: 'oldTown', style: 'market-street',
    archetypeWeights: [0.01, 0.18, 0.08, 0.73],
    facadePalette: [0xc97945, 0xd9a36f, 0xe4c49a, 0xb85f3b, 0xe1b77e],
    trimPalette: [0x7c3f28, 0x3f4b45, 0x1f2937],
    heightScale: 0.78, footprintScale: 1.02,
    signatureFeatures: ['shopfront-shutters', 'market-awning', 'arcades', 'signage-bands'],
  },
  capitalCentre: {
    districtId: 'capitalCentre', style: 'civic-modern',
    archetypeWeights: [0.36, 0.48, 0.01, 0.15],
    facadePalette: [0x9eabb5, 0xc4cbd0, 0x7f929e, 0xd9d6cc, 0x657985],
    trimPalette: [0x38bdf8, 0xd6a84b, 0x334155],
    heightScale: 1.32, footprintScale: 1.12,
    signatureFeatures: ['civic-podiums', 'glass-curtain-walls', 'sun-shading-fins', 'formal-plazas'],
  },
  westRail: {
    districtId: 'westRail', style: 'rail-industrial',
    archetypeWeights: [0.01, 0.22, 0.55, 0.22],
    facadePalette: [0x68747b, 0x8a8175, 0x59656d, 0x9a927f],
    trimPalette: [0xe6a23c, 0x3f4850, 0xb45309],
    heightScale: 0.92, footprintScale: 1.2,
    signatureFeatures: ['loading-bays', 'steel-sheds', 'gantry-frames', 'service-yards'],
  },
  eastbank: {
    districtId: 'eastbank', style: 'waterfront-commercial',
    archetypeWeights: [0.22, 0.5, 0.02, 0.26],
    facadePalette: [0xc6d4d8, 0xe0d7c7, 0x91aab0, 0xd1c2a7, 0x8da0a4],
    trimPalette: [0x0e7490, 0x2b6f73, 0xd6a84b],
    heightScale: 1.08, footprintScale: 0.96,
    signatureFeatures: ['shaded-balconies', 'riverside-terraces', 'glazed-corners', 'promenade-frontages'],
  },
  northernGateway: {
    districtId: 'northernGateway', style: 'motorway-service',
    archetypeWeights: [0.04, 0.28, 0.38, 0.30],
    facadePalette: [0x7b8790, 0x9ca3a8, 0x626d75, 0xb7b1a5],
    trimPalette: [0xf59e0b, 0x475569, 0x0f766e],
    heightScale: 0.86, footprintScale: 1.16,
    signatureFeatures: ['fuel-canopies', 'logistics-depots', 'service-stations', 'weighbridge-buildings'],
  },
  chisamba: {
    districtId: 'chisamba', style: 'airfield-utility',
    archetypeWeights: [0, 0.24, 0.5, 0.26],
    facadePalette: [0xb8b0a0, 0x8d928b, 0xc9c0ad, 0x777f7b],
    trimPalette: [0x64705e, 0xd6a84b, 0x4b5563],
    heightScale: 0.74, footprintScale: 1.18,
    signatureFeatures: ['hangars', 'maintenance-sheds', 'low-terminal-blocks', 'airfield-service-yards'],
  },
};

export function getDistrictArchitectureProfile(districtId: CityDistrictId): DistrictArchitectureProfile {
  return DISTRICT_ARCHITECTURE[districtId];
}
