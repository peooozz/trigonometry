import { create } from 'zustand';
import type {
  CameraMode,
  GraphicsQuality,
  GraphicsQualityConfig,
  TelemetrySnapshot,
  TerrainSpec,
  TimeOfDay,
  WorldId,
} from '../game/types';
import { WORLD_THEMES } from '../scenes/worldThemes';

export const QUALITY_PRESETS: Record<GraphicsQuality, GraphicsQualityConfig> = {
  low: {
    label: 'Low',
    dpr: [1, 1],
    shadowMapSize: 512,
    shadowsEnabled: false,
    contactShadows: false,
    vegetationDensity: 0.25,
    terrainSegments: 72,
    waterSegments: 48,
    mistLayers: 0,
    weatherParticles: 80,
    anisotropy: 2,
    antialias: false,
  },
  medium: {
    label: 'Medium',
    dpr: [1, 1.5],
    shadowMapSize: 1024,
    shadowsEnabled: true,
    contactShadows: true,
    vegetationDensity: 0.55,
    terrainSegments: 104,
    waterSegments: 72,
    mistLayers: 2,
    weatherParticles: 240,
    anisotropy: 4,
    antialias: true,
  },
  high: {
    label: 'High',
    dpr: [1, 2],
    shadowMapSize: 2048,
    shadowsEnabled: true,
    contactShadows: true,
    vegetationDensity: 0.85,
    terrainSegments: 136,
    waterSegments: 96,
    mistLayers: 4,
    weatherParticles: 520,
    anisotropy: 8,
    antialias: true,
  },
  ultra: {
    label: 'Ultra',
    dpr: [1, 2],
    shadowMapSize: 4096,
    shadowsEnabled: true,
    contactShadows: true,
    vegetationDensity: 1.0,
    terrainSegments: 168,
    waterSegments: 128,
    mistLayers: 6,
    weatherParticles: 900,
    anisotropy: 16,
    antialias: true,
  },
};

function loadInitialQuality(): GraphicsQuality {
  try {
    const saved = localStorage.getItem('spanmaster.graphicsQuality');
    if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'ultra') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'high';
}

interface GraphicsState {
  quality: GraphicsQuality;
  worldId: WorldId;
  timeOfDayOverride: TimeOfDay | 'world-default';
  cameraMode: CameraMode;
  idleOrbit: boolean;
  resetCounter: number;
  previewGapWidth: number;
  previewRightOffsetY: number;
  telemetry: TelemetrySnapshot;

  setQuality: (quality: GraphicsQuality) => void;
  setWorldId: (worldId: WorldId) => void;
  setTimeOfDayOverride: (tod: TimeOfDay | 'world-default') => void;
  setCameraMode: (mode: CameraMode) => void;
  setIdleOrbit: (enabled: boolean) => void;
  triggerCameraReset: () => void;
  setPreviewGapWidth: (gap: number) => void;
  setPreviewRightOffsetY: (offsetY: number) => void;
  setTelemetry: (snapshot: TelemetrySnapshot) => void;
}

export const useGraphicsStore = create<GraphicsState>((set) => ({
  quality: loadInitialQuality(),
  worldId: 'foothills',
  timeOfDayOverride: 'world-default',
  cameraMode: 'build',
  idleOrbit: true,
  resetCounter: 0,
  previewGapWidth: 12,
  previewRightOffsetY: 0,
  telemetry: {
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  },

  setQuality: (quality) => {
    try {
      localStorage.setItem('spanmaster.graphicsQuality', quality);
    } catch {
      // ignore storage errors
    }
    set({ quality });
  },
  setWorldId: (worldId) => set({ worldId }),
  setTimeOfDayOverride: (timeOfDayOverride) => set({ timeOfDayOverride }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setIdleOrbit: (idleOrbit) => set({ idleOrbit }),
  triggerCameraReset: () => set((s) => ({ resetCounter: s.resetCounter + 1 })),
  setPreviewGapWidth: (previewGapWidth) => set({ previewGapWidth }),
  setPreviewRightOffsetY: (previewRightOffsetY) => set({ previewRightOffsetY }),
  setTelemetry: (telemetry) => set({ telemetry }),
}));

export function getActiveTerrainSpec(gapWidth: number, rightOffsetY: number, worldId: WorldId): TerrainSpec {
  const valleyDepthByWorld: Record<WorldId, number> = {
    foothills: 8.5,
    'river-gorge': 11.5,
    'mountain-pass': 14.0,
    'storm-coast': 10.5,
  };
  const extraDepth = Math.max(0, gapWidth - 20) * 0.25;
  const valleyDepth = Math.round((valleyDepthByWorld[worldId] + extraDepth) * 10) / 10;
  return {
    gapWidth,
    leftAnchorY: 0,
    rightAnchorY: rightOffsetY,
    waterY: -valleyDepth + 1.6,
    valleyDepth,
  };
}

export function getEffectiveTimeOfDay(
  worldId: WorldId,
  override: TimeOfDay | 'world-default'
): TimeOfDay {
  if (override !== 'world-default') return override;
  return WORLD_THEMES[worldId].defaultTimeOfDay;
}
