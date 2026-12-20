import type { TimeOfDay, WeatherType, WorldId } from '../game/types';

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  levelRange: string;
  seed: number;
  defaultTimeOfDay: TimeOfDay;
  weather: WeatherType;
  /** Terrain sculpting parameters */
  terrain: {
    hillAmplitude: number;
    cliffRoughness: number;
    cliffSteepness: number;
    terraceSteps: number;
    snowLineY: number; // height above deck where snow appears (Infinity = no snow)
    grassColor: string;
    grassDryColor: string;
    cliffLightColor: string;
    cliffDarkColor: string;
    wetRockColor: string;
    snowColor: string;
    roadColor: string;
    concreteColor: string;
  };
  /** Vegetation & scatter style */
  foliage: {
    style: 'broadleaf' | 'pine' | 'alpine' | 'coastal';
    treeColorPrimary: string;
    treeColorSecondary: string;
    trunkColor: string;
    boulderColor: string;
    grassTuftColor: string;
    treeDensity: number;
  };
  /** Water shader parameters */
  water: {
    shallowColor: string;
    deepColor: string;
    foamColor: string;
    flowSpeed: number;
    waveHeight: number;
    waveFrequency: number;
    choppiness: number;
    foamAmount: number;
  };
  /** Mist and particle tuning */
  atmosphere: {
    mistColor: string;
    mistOpacity: number;
    particleTint: string;
  };
}

export interface LightingPreset {
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  sunColor: string;
  sunIntensity: number;
  skyTopColor: string;
  skyHorizonColor: string;
  groundBounceColor: string;
  ambientIntensity: number;
  fogColor: string;
  fogDensity: number;
  envIntensity: number;
  starsOpacity: number;
  skyTurbidity: number;
  skyRayleigh: number;
  exposure: number;
}

export const WORLD_THEMES: Record<WorldId, WorldTheme> = {
  foothills: {
    id: 'foothills',
    name: 'Western Ghats',
    subtitle: 'Sahyadri Creek & Lush Foothills',
    levelRange: 'Class 9–10',
    seed: 1041,
    defaultTimeOfDay: 'day',
    weather: 'clear',
    terrain: {
      hillAmplitude: 6.5,
      cliffRoughness: 0.75,
      cliffSteepness: 1.05,
      terraceSteps: 5,
      snowLineY: 999,
      grassColor: '#4c8c42',
      grassDryColor: '#8ba352',
      cliffLightColor: '#a88766',
      cliffDarkColor: '#66503c',
      wetRockColor: '#3a322b',
      snowColor: '#eef4fa',
      roadColor: '#4b5058',
      concreteColor: '#989ca0',
    },
    foliage: {
      style: 'broadleaf',
      treeColorPrimary: '#3f7d38',
      treeColorSecondary: '#659944',
      trunkColor: '#5c4433',
      boulderColor: '#7a7267',
      grassTuftColor: '#609945',
      treeDensity: 1.0,
    },
    water: {
      shallowColor: '#2ea8a0',
      deepColor: '#134e63',
      foamColor: '#e7f8fa',
      flowSpeed: 0.45,
      waveHeight: 0.14,
      waveFrequency: 0.35,
      choppiness: 0.4,
      foamAmount: 0.55,
    },
    atmosphere: {
      mistColor: '#d9ecf2',
      mistOpacity: 0.22,
      particleTint: '#fff5cf',
    },
  },
  'river-gorge': {
    id: 'river-gorge',
    name: 'Narmada Gorge',
    subtitle: 'Red Basalt Canyon & Whitewater Rapids',
    levelRange: 'Class 10–11',
    seed: 2089,
    defaultTimeOfDay: 'golden',
    weather: 'mist',
    terrain: {
      hillAmplitude: 9.0,
      cliffRoughness: 1.25,
      cliffSteepness: 1.55,
      terraceSteps: 8,
      snowLineY: 999,
      grassColor: '#56783d',
      grassDryColor: '#a6874b',
      cliffLightColor: '#9f5944',
      cliffDarkColor: '#522e28',
      wetRockColor: '#291c1a',
      snowColor: '#eef4fa',
      roadColor: '#42474f',
      concreteColor: '#8d9094',
    },
    foliage: {
      style: 'pine',
      treeColorPrimary: '#2a5a38',
      treeColorSecondary: '#3d7047',
      trunkColor: '#4a3225',
      boulderColor: '#6c493e',
      grassTuftColor: '#6f8545',
      treeDensity: 0.9,
    },
    water: {
      shallowColor: '#2c9b9b',
      deepColor: '#0e3c4a',
      foamColor: '#f0fafc',
      flowSpeed: 1.35,
      waveHeight: 0.28,
      waveFrequency: 0.52,
      choppiness: 0.85,
      foamAmount: 0.92,
    },
    atmosphere: {
      mistColor: '#f0d7c4',
      mistOpacity: 0.36,
      particleTint: '#ffdcb8',
    },
  },
  'mountain-pass': {
    id: 'mountain-pass',
    name: 'Himalayan Pass',
    subtitle: 'High-Altitude Granite Chasm & Alpine Snow',
    levelRange: 'Class 11',
    seed: 3347,
    defaultTimeOfDay: 'dawn',
    weather: 'snow',
    terrain: {
      hillAmplitude: 12.5,
      cliffRoughness: 1.5,
      cliffSteepness: 1.7,
      terraceSteps: 7,
      snowLineY: 0.8,
      grassColor: '#4c6352',
      grassDryColor: '#767a6f',
      cliffLightColor: '#7d8794',
      cliffDarkColor: '#3f4754',
      wetRockColor: '#222833',
      snowColor: '#e9f2fb',
      roadColor: '#3e4450',
      concreteColor: '#88919c',
    },
    foliage: {
      style: 'alpine',
      treeColorPrimary: '#21453a',
      treeColorSecondary: '#315e51',
      trunkColor: '#3d2e26',
      boulderColor: '#68717e',
      grassTuftColor: '#5c6b5e',
      treeDensity: 0.82,
    },
    water: {
      shallowColor: '#42a3b8',
      deepColor: '#113a4d',
      foamColor: '#eff8ff',
      flowSpeed: 0.85,
      waveHeight: 0.22,
      waveFrequency: 0.44,
      choppiness: 0.65,
      foamAmount: 0.72,
    },
    atmosphere: {
      mistColor: '#c7d9ed',
      mistOpacity: 0.4,
      particleTint: '#f2f7ff',
    },
  },
  'storm-coast': {
    id: 'storm-coast',
    name: 'Konkan Coast',
    subtitle: 'Monsoon Sea Cliffs & Surging Swells',
    levelRange: 'Class 12',
    seed: 4723,
    defaultTimeOfDay: 'night',
    weather: 'storm',
    terrain: {
      hillAmplitude: 10.0,
      cliffRoughness: 1.45,
      cliffSteepness: 1.65,
      terraceSteps: 6,
      snowLineY: 999,
      grassColor: '#375742',
      grassDryColor: '#5a6345',
      cliffLightColor: '#525b66',
      cliffDarkColor: '#252b34',
      wetRockColor: '#151920',
      snowColor: '#d9e3ec',
      roadColor: '#2f343d',
      concreteColor: '#727882',
    },
    foliage: {
      style: 'coastal',
      treeColorPrimary: '#284738',
      treeColorSecondary: '#3b5c47',
      trunkColor: '#382f2a',
      boulderColor: '#414954',
      grassTuftColor: '#496347',
      treeDensity: 0.75,
    },
    water: {
      shallowColor: '#1e6973',
      deepColor: '#091f2e',
      foamColor: '#d7e8f0',
      flowSpeed: 1.15,
      waveHeight: 0.52,
      waveFrequency: 0.34,
      choppiness: 1.15,
      foamAmount: 1.0,
    },
    atmosphere: {
      mistColor: '#6d8299',
      mistOpacity: 0.48,
      particleTint: '#b8d3eb',
    },
  },
};

export const WORLD_ORDER: WorldId[] = [
  'foothills',
  'river-gorge',
  'mountain-pass',
  'storm-coast',
];

/**
 * Computes lighting and atmospheric palette given world theme and time of day.
 */
export function resolveLightingPreset(worldId: WorldId, timeOfDay: TimeOfDay): LightingPreset {
  const isStorm = worldId === 'storm-coast';

  switch (timeOfDay) {
    case 'dawn':
      return {
        sunAzimuthDeg: 62,
        sunElevationDeg: 14,
        sunColor: isStorm ? '#b3c2d4' : '#ffbf87',
        sunIntensity: isStorm ? 1.5 : 2.8,
        skyTopColor: isStorm ? '#1b2838' : '#355c8c',
        skyHorizonColor: isStorm ? '#51667a' : '#f2b88f',
        groundBounceColor: isStorm ? '#25313d' : '#574e47',
        ambientIntensity: isStorm ? 0.5 : 0.55,
        fogColor: isStorm ? '#4a5f73' : '#cfac9b',
        fogDensity: isStorm ? 0.014 : 0.0085,
        envIntensity: isStorm ? 0.65 : 0.95,
        starsOpacity: 0.12,
        skyTurbidity: 6.5,
        skyRayleigh: 1.9,
        exposure: 1.05,
      };
    case 'day':
      return {
        sunAzimuthDeg: 45,
        sunElevationDeg: 52,
        sunColor: isStorm ? '#c8d6e6' : '#fff4e0',
        sunIntensity: isStorm ? 1.9 : 3.4,
        skyTopColor: isStorm ? '#364b61' : '#2e72b8',
        skyHorizonColor: isStorm ? '#6e8499' : '#b7d7f0',
        groundBounceColor: isStorm ? '#2d3742' : '#58694e',
        ambientIntensity: isStorm ? 0.62 : 0.6,
        fogColor: isStorm ? '#63788c' : '#a8c8e0',
        fogDensity: isStorm ? 0.013 : 0.0068,
        envIntensity: isStorm ? 0.72 : 1.05,
        starsOpacity: 0,
        skyTurbidity: 3.2,
        skyRayleigh: 1.2,
        exposure: 1.0,
      };
    case 'golden':
      return {
        sunAzimuthDeg: -58,
        sunElevationDeg: 11,
        sunColor: isStorm ? '#b8a89a' : '#ff9f54',
        sunIntensity: isStorm ? 1.6 : 3.1,
        skyTopColor: isStorm ? '#253242' : '#2f4673',
        skyHorizonColor: isStorm ? '#6c6870' : '#f29a5e',
        groundBounceColor: isStorm ? '#2c2f36' : '#5c4636',
        ambientIntensity: isStorm ? 0.5 : 0.48,
        fogColor: isStorm ? '#595f6b' : '#cf8e6b',
        fogDensity: isStorm ? 0.014 : 0.0088,
        envIntensity: isStorm ? 0.65 : 0.9,
        starsOpacity: 0.18,
        skyTurbidity: 8.5,
        skyRayleigh: 2.3,
        exposure: 1.08,
      };
    case 'night':
      return {
        sunAzimuthDeg: -35,
        sunElevationDeg: 28,
        sunColor: isStorm ? '#7ba3cc' : '#96bfff',
        sunIntensity: isStorm ? 1.15 : 1.4,
        skyTopColor: isStorm ? '#070d17' : '#091429',
        skyHorizonColor: isStorm ? '#1b2b3d' : '#1b3152',
        groundBounceColor: '#121c29',
        ambientIntensity: isStorm ? 0.42 : 0.44,
        fogColor: isStorm ? '#162433' : '#152842',
        fogDensity: isStorm ? 0.016 : 0.0105,
        envIntensity: isStorm ? 0.52 : 0.58,
        starsOpacity: isStorm ? 0.25 : 0.95,
        skyTurbidity: 10,
        skyRayleigh: 0.3,
        exposure: 1.12,
      };
  }
}
