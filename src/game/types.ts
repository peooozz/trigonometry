/**
 * Core domain and scene configuration types for SpanMaster: The Trig Bridge Builder.
 */

export type WorldId = 'foothills' | 'river-gorge' | 'mountain-pass' | 'storm-coast';

export type TimeOfDay = 'dawn' | 'day' | 'golden' | 'night';

export type WeatherType = 'clear' | 'mist' | 'snow' | 'storm';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type CameraMode = 'build' | 'side' | 'cinematic' | 'abutment';

export interface GraphicsQualityConfig {
  label: string;
  dpr: [number, number];
  shadowMapSize: number;
  shadowsEnabled: boolean;
  contactShadows: boolean;
  vegetationDensity: number; // 0.25 .. 1.0
  terrainSegments: number;
  waterSegments: number;
  mistLayers: number;
  weatherParticles: number;
  anisotropy: number;
  antialias: boolean;
}

export interface TerrainSpec {
  gapWidth: number;
  leftAnchorY: number;
  rightAnchorY: number;
  waterY: number;
  valleyDepth: number;
}

export interface TelemetrySnapshot {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/**
 * Shared structural types prepared for subsequent stages (build mode, solver, levels).
 */
export type BeamMaterialId = 'wood' | 'steel' | 'cable';

export interface JointData {
  id: string;
  x: number;
  y: number;
  isAnchor?: boolean;
  support?: 'pin' | 'roller' | 'none';
}

export interface BeamData {
  id: string;
  startJointId: string;
  endJointId: string;
  material: BeamMaterialId;
  isDeck?: boolean;
}
