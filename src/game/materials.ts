import type { BeamMaterialId } from './types';

export interface BeamMaterialSpec {
  id: BeamMaterialId;
  name: string;
  shortLabel: string;
  costPerMeter: number; // INR (₹) per meter
  maxTensionKN: number;
  maxCompressionKN: number;
  densityKgPerM: number;
  radius: number;
  swatchColor: string;
  accentColor: string;
  roughness: number;
  metalness: number;
}

export const BEAM_MATERIALS: Record<BeamMaterialId, BeamMaterialSpec> = {
  wood: {
    id: 'wood',
    name: 'Timber Beam',
    shortLabel: 'Wood',
    costPerMeter: 15,
    maxTensionKN: 46,
    maxCompressionKN: 38,
    densityKgPerM: 28,
    radius: 0.13,
    swatchColor: '#B87A44',
    accentColor: '#D99B26',
    roughness: 0.78,
    metalness: 0.05,
  },
  steel: {
    id: 'steel',
    name: 'Structural Steel',
    shortLabel: 'Steel',
    costPerMeter: 38,
    maxTensionKN: 190,
    maxCompressionKN: 170,
    densityKgPerM: 50,
    radius: 0.11,
    swatchColor: '#5B6B7C',
    accentColor: '#3B7DD8',
    roughness: 0.34,
    metalness: 0.82,
  },
  cable: {
    id: 'cable',
    name: 'Steel Cable',
    shortLabel: 'Cable',
    costPerMeter: 24,
    maxTensionKN: 165,
    maxCompressionKN: 0, // Tension only
    densityKgPerM: 14,
    radius: 0.055,
    swatchColor: '#C4B38A',
    accentColor: '#2E9E78',
    roughness: 0.72,
    metalness: 0.35,
  },
};

export const MATERIAL_ORDER: BeamMaterialId[] = ['wood', 'steel', 'cable'];
