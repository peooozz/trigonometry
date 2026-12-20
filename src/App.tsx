import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY_PRESETS, useGraphicsStore } from './store/graphicsStore';
import { WorldStageScene } from './scenes/WorldStageScene';
import { TopNavBar } from './ui/TopNavBar';
import { HomeOverlay } from './ui/HomeOverlay';
import { BuildToolbar } from './ui/BuildToolbar';
import { BeamInspector } from './ui/BeamInspector';
import { TrigGuideModal } from './ui/TrigGuideModal';
import { SettingsPopover } from './ui/SettingsPopover';
import { PredictPanel } from './ui/PredictPanel';
import { TestResultModal } from './ui/TestResultModal';
import { EquationBuilderBox } from './ui/EquationBuilderBox';
import { TutorialOverlay } from './ui/TutorialOverlay';

export function App() {
  const quality = useGraphicsStore((s) => s.quality);
  const qualityConfig = QUALITY_PRESETS[quality];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0F1216] select-none">
      <Canvas
        shadows={qualityConfig.shadowsEnabled ? 'percentage' : false}
        dpr={qualityConfig.dpr}
        camera={{
          fov: 45,
          near: 0.25,
          far: 450,
          position: [16, 8.7, 22],
        }}
        gl={{
          antialias: qualityConfig.antialias,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <Suspense fallback={null}>
          <WorldStageScene />
        </Suspense>
      </Canvas>

      <TopNavBar />
      <HomeOverlay />
      <BuildToolbar />
      <BeamInspector />
      <EquationBuilderBox />
      <TutorialOverlay />
      <TrigGuideModal />
      <SettingsPopover />
      <PredictPanel />
      <TestResultModal />
    </div>
  );
}

export default App;
