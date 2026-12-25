import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY_PRESETS, useGraphicsStore } from './store/graphicsStore';
import { useNavigationStore } from './store/navigationStore';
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
import { FreestylePanel } from './ui/FreestylePanel';
import { TutorialOverlay } from './ui/TutorialOverlay';
import { VoiceGuideBanner } from './ui/VoiceGuideBanner';
import { ErrorBoundary } from './ui/ErrorBoundary';

export function App() {
  const quality = useGraphicsStore((s) => s.quality);
  const qualityConfig = QUALITY_PRESETS[quality];
  const setActiveView = useNavigationStore((s) => s.setActiveView);

  return (
    <ErrorBoundary
      title="SpanMaster Recovered"
      onReset={() => setActiveView('home')}
    >
      <div className="relative h-screen w-screen overflow-hidden bg-[#0F1216] select-none">
        <ErrorBoundary title="3D Viewport Paused" fallback={<div className="h-full w-full bg-[#0F1216]" />}>
          <Canvas
            shadows={qualityConfig.shadowsEnabled ? 'percentage' : false}
            dpr={qualityConfig.dpr}
            camera={{
              fov: 45,
              near: 0.25,
              far: 650,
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
        </ErrorBoundary>

        <TopNavBar />
        <HomeOverlay />
        <BuildToolbar />
        <BeamInspector />
        <EquationBuilderBox />
        <FreestylePanel />
        <TutorialOverlay />
        <TrigGuideModal />
        <SettingsPopover />
        <PredictPanel />
        <TestResultModal />
        <VoiceGuideBanner />
      </div>
    </ErrorBoundary>
  );
}

export default App;
