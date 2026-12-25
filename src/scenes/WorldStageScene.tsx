import { useEffect, useMemo } from 'react';
import {
  QUALITY_PRESETS,
  getActiveTerrainSpec,
  getEffectiveTimeOfDay,
  useGraphicsStore,
} from '../store/graphicsStore';
import { useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { WORLD_THEMES, resolveLightingPreset } from './worldThemes';
import { SceneEnvironment } from './Environment';
import { Terrain } from './Terrain';
import { InstancedFoliage } from './InstancedFoliage';
import { WaterPlane } from './WaterPlane';
import { VolumetricMist } from './VolumetricMist';
import { CameraController } from './CameraController';
import { PerformanceMonitor } from './PerformanceMonitor';
import { BridgeMesh3D } from './BridgeMesh3D';
import { BuildGrid3D } from './BuildGrid3D';
import { TrigOverlays3D } from './TrigOverlays3D';
import { ForceArrows3D } from './ForceArrows3D';
import { Particles3D } from './Particles3D';
import { VehicleTest3D } from './VehicleTest3D';
import { PostEffects } from './PostEffects';
import { ErrorBoundary } from '../ui/ErrorBoundary';

export function WorldStageScene() {
  const quality = useGraphicsStore((s) => s.quality);
  const worldId = useGraphicsStore((s) => s.worldId);
  const timeOfDayOverride = useGraphicsStore((s) => s.timeOfDayOverride);
  const cameraMode = useGraphicsStore((s) => s.cameraMode);
  const resetCounter = useGraphicsStore((s) => s.resetCounter);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);
  const setCameraMode = useGraphicsStore((s) => s.setCameraMode);

  const syncAnchors = useBridgeStore((s) => s.syncAnchors);
  const isFreestyle = useBridgeStore((s) => s.isFreestyle);
  const rebuildFreestyleIfEquation = useBridgeStore((s) => s.rebuildFreestyleIfEquation);
  const draggingJointId = useBridgeStore((s) => s.draggingJointId);
  const beamOriginJointId = useBridgeStore((s) => s.beamOriginJointId);
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);

  const qualityConfig = QUALITY_PRESETS[quality];
  const theme = WORLD_THEMES[worldId];
  const effectiveTime = getEffectiveTimeOfDay(worldId, timeOfDayOverride);
  const lighting = useMemo(
    () => resolveLightingPreset(worldId, effectiveTime),
    [worldId, effectiveTime]
  );

  const spec = useMemo(
    () => getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId),
    [previewGapWidth, previewRightOffsetY, worldId]
  );

  useEffect(() => {
    if (isFreestyle) {
      rebuildFreestyleIfEquation(spec);
    } else {
      syncAnchors(spec);
    }
  }, [spec, isFreestyle, rebuildFreestyleIfEquation, syncAnchors]);

  const effectiveCameraMode =
    activeView === 'home'
      ? 'cinematic'
      : simPhase === 'collapsed'
        ? 'build'
        : cameraMode;

  return (
    <>
      <PerformanceMonitor />

      <SceneEnvironment
        spec={spec}
        theme={theme}
        lighting={lighting}
        timeOfDay={effectiveTime}
        qualityConfig={qualityConfig}
      />

      <Terrain
        spec={spec}
        theme={theme}
        anisotropy={qualityConfig.anisotropy}
        segments={qualityConfig.terrainSegments}
        shadowsEnabled={qualityConfig.shadowsEnabled}
      />

      <InstancedFoliage
        spec={spec}
        theme={theme}
        density={qualityConfig.vegetationDensity}
        shadowsEnabled={qualityConfig.shadowsEnabled}
      />

      <WaterPlane
        spec={spec}
        theme={theme}
        lighting={lighting}
        segments={qualityConfig.waterSegments}
      />

      <VolumetricMist spec={spec} theme={theme} layers={qualityConfig.mistLayers} />

      <BridgeMesh3D
        anisotropy={qualityConfig.anisotropy}
        shadowsEnabled={qualityConfig.shadowsEnabled}
      />

      <BuildGrid3D spec={spec} />

      <TrigOverlays3D />

      <ForceArrows3D />

      <VehicleTest3D spec={spec} shadowsEnabled={qualityConfig.shadowsEnabled} />

      <Particles3D />

      <CameraController
        mode={effectiveCameraMode}
        idleOrbit={activeView === 'home'}
        resetCounter={resetCounter}
        spec={spec}
        disablePointerControls={Boolean(draggingJointId || beamOriginJointId)}
        onModeChange={setCameraMode}
      />

      <ErrorBoundary fallback={null}>
        <PostEffects quality={quality} />
      </ErrorBoundary>
    </>
  );
}
