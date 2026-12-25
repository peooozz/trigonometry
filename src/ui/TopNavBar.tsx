import { motion } from 'framer-motion';
import {
  BookOpen,
  Car,
  Compass,
  Hammer,
  Home,
  Play,
  Settings,
  Sparkles,
  Square,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { narrateIfEnabled, stopVoice, useVoiceStore } from '../audio/elevenLabsVoice';
import { soundEngine } from '../audio/soundEngine';
import { GAME_LEVELS } from '../game/levels';
import { VEHICLES } from '../game/vehicles';
import { computeBridgeCost, useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore, type AppView } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';

const NAV_TABS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'build', label: 'Build', icon: Hammer },
  { id: 'guide', label: 'Trig Lab', icon: BookOpen },
];

export function TopNavBar() {
  const activeView = useNavigationStore((s) => s.activeView);
  const setActiveView = useNavigationStore((s) => s.setActiveView);
  const settingsOpen = useNavigationStore((s) => s.settingsOpen);
  const setSettingsOpen = useNavigationStore((s) => s.setSettingsOpen);

  const worldId = useGraphicsStore((s) => s.worldId);
  const setWorldId = useGraphicsStore((s) => s.setWorldId);
  const cameraMode = useGraphicsStore((s) => s.cameraMode);
  const setCameraMode = useGraphicsStore((s) => s.setCameraMode);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);
  const telemetry = useGraphicsStore((s) => s.telemetry);

  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const budgetLimit = useBridgeStore((s) => s.budgetLimit);
  const activeLevelId = useBridgeStore((s) => s.activeLevelId);
  const isFreestyle = useBridgeStore((s) => s.isFreestyle);
  const startLevel = useBridgeStore((s) => s.startLevel);
  const startFreestyle = useBridgeStore((s) => s.startFreestyle);

  const simPhase = useSimulationStore((s) => s.simPhase);
  const vehicleType = useSimulationStore((s) => s.vehicleType);
  const soundMuted = useSimulationStore((s) => s.soundMuted);
  const setVehicleType = useSimulationStore((s) => s.setVehicleType);
  const toggleMute = useSimulationStore((s) => s.toggleMute);
  const openPredictOrStart = useSimulationStore((s) => s.openPredictOrStart);
  const stopAndReturnToBuild = useSimulationStore((s) => s.stopAndReturnToBuild);

  const autoGuide = useVoiceStore((s) => s.autoGuide);
  const setAutoGuide = useVoiceStore((s) => s.setAutoGuide);
  const voiceStatus = useVoiceStore((s) => s.status);

  const cost = computeBridgeCost(joints, beams);
  const overBudget = cost > budgetLimit;
  const spec = getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId);
  const isTesting = simPhase !== 'idle';

  const handleSelectLevel = (id: string) => {
    if (id === 'freestyle') {
      soundEngine.playPop(680);
      stopAndReturnToBuild();
      const gap = 20;
      setPreviewGapWidth(gap);
      setPreviewRightOffsetY(0);
      setVehicleType('car');
      const nextSpec = getActiveTerrainSpec(gap, 0, worldId);
      startFreestyle(nextSpec);
      setCameraMode('build');
      narrateIfEnabled('Freestyle Sandbox ready! Pick any span length and type your own trig equation.');
      return;
    }
    const lvl = GAME_LEVELS.find((l) => l.id === id);
    if (!lvl) return;
    soundEngine.playPop(640);
    stopAndReturnToBuild();
    setWorldId(lvl.worldId);
    setPreviewGapWidth(lvl.gapWidth);
    setPreviewRightOffsetY(lvl.rightOffsetY);
    setVehicleType(lvl.vehicleType);
    const nextSpec = getActiveTerrainSpec(lvl.gapWidth, lvl.rightOffsetY, lvl.worldId);
    startLevel(lvl, nextSpec);
    narrateIfEnabled(lvl.voiceTip);
  };

  return (
    <header className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-center justify-between gap-2 px-4 py-3">
      {/* Left: Brand & Clean Navigation */}
      <div className="studio-pill pointer-events-auto flex items-center gap-1 rounded-full p-1">
        <button
          type="button"
          onClick={() => {
            stopAndReturnToBuild();
            setActiveView('home');
          }}
          className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-extrabold tracking-tight text-[#F4F1EA]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#F59E0B] to-[#EC4899] text-white shadow">
            <Compass className="h-3.5 w-3.5" />
          </span>
          <span className="hidden sm:inline">SpanMaster</span>
        </button>

        <div className="mx-1 h-4 w-px bg-white/10" />

        <nav className="flex items-center gap-0.5">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  stopAndReturnToBuild();
                  setActiveView(tab.id);
                  if (tab.id === 'build' && cameraMode === 'cinematic') {
                    setCameraMode('build');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white shadow'
                    : 'text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Level + Budget (₹) + Vehicle + Drive Test */}
      {activeView === 'build' && (
        <div className="studio-pill pointer-events-auto flex items-center gap-2.5 rounded-full px-3 py-1 text-xs">
          <select
            aria-label="Mission level"
            disabled={isTesting}
            value={activeLevelId}
            onChange={(e) => handleSelectLevel(e.target.value)}
            className="hidden cursor-pointer bg-transparent font-semibold text-[#F4F1EA] focus:outline-none disabled:opacity-50 md:block"
          >
            {GAME_LEVELS.map((lvl) => (
              <option key={lvl.id} value={lvl.id} className="bg-[#14171C] text-[#F4F1EA]">
                {lvl.id === 'tutorial'
                  ? 'Tutorial: How to Play'
                  : `L${lvl.number} (${lvl.tierLabel}): ${lvl.title}`}
              </option>
            ))}
            <option value="freestyle" className="bg-[#14171C] text-[#38BDF8]">
              Freestyle Sandbox (Custom Span)
            </option>
          </select>

          <div className="hidden h-3.5 w-px bg-white/10 md:block" />

          {isFreestyle ? (
            <span className="hidden font-mono font-bold text-[#38BDF8] lg:inline">
              ₹{cost.toLocaleString('en-IN')} · ∞
            </span>
          ) : (
            <span
              className={`hidden font-mono tabular-nums lg:inline ${
                overBudget ? 'font-semibold text-[#E05A47]' : 'text-[#2E9E78]'
              }`}
            >
              ₹{cost.toLocaleString('en-IN')}
              {budgetLimit < 90000 && (
                <span className="text-stone-500"> / ₹{budgetLimit.toLocaleString('en-IN')}</span>
              )}
            </span>
          )}

          <div className="hidden h-3.5 w-px bg-white/10 lg:block" />

          {/* Car / Truck Switcher */}
          <div className="flex items-center gap-0.5 rounded-full bg-black/35 p-0.5">
            <button
              type="button"
              disabled={isTesting}
              onClick={() => setVehicleType('car')}
              title={`${VEHICLES.car.name} (${VEHICLES.car.weightKN} kN)`}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                vehicleType === 'car'
                  ? 'bg-[#3B7DD8] text-white'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Car</span>
            </button>
            <button
              type="button"
              disabled={isTesting}
              onClick={() => setVehicleType('truck')}
              title={`${VEHICLES.truck.name} (${VEHICLES.truck.weightKN} kN)`}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                vehicleType === 'truck'
                  ? 'bg-[#D99B26] text-[#14171C]'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Truck</span>
            </button>
          </div>

          {simPhase === 'idle' ? (
            <motion.button
              whileHover={{ scale: 1.07, y: -1 }}
              whileTap={{ scale: 0.93, y: 1 }}
              type="button"
              onClick={() => {
                soundEngine.playPop(720);
                openPredictOrStart(joints, beams, spec, false);
              }}
              className="candy-btn flex items-center gap-1.5 rounded-full border border-emerald-700 bg-gradient-to-r from-[#10B981] to-[#14B8A6] px-4 py-1.5 text-xs font-extrabold text-white shadow-lg"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Drive!</span>
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => {
                soundEngine.playPop(460);
                stopAndReturnToBuild();
              }}
              className="candy-btn flex items-center gap-1.5 rounded-full border border-rose-800 bg-gradient-to-r from-[#F43F5E] to-[#F97316] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Edit</span>
            </motion.button>
          )}
        </div>
      )}

      {/* Right: 2D/3D View + Audio + Settings */}
      <div className="studio-pill pointer-events-auto flex items-center gap-1 rounded-full p-1">
        {activeView === 'build' && (
          <>
            <button
              type="button"
              onClick={() => setCameraMode('build')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                cameraMode === 'build'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white shadow'
                  : 'text-stone-300 hover:bg-white/10'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => setCameraMode('side')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                cameraMode === 'side'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white shadow'
                  : 'text-stone-300 hover:bg-white/10'
              }`}
            >
              2D
            </button>
            <div className="mx-0.5 h-4 w-px bg-white/10" />
          </>
        )}

        <span className="hidden px-1.5 font-mono text-[11px] tabular-nums text-stone-400 xl:inline">
          {telemetry.fps} FPS
        </span>

        <button
          type="button"
          onClick={() => {
            soundEngine.playPop(620);
            if (autoGuide) stopVoice();
            setAutoGuide(!autoGuide);
          }}
          title={autoGuide ? 'Voice Guide: ON' : 'Voice Guide: OFF'}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
            autoGuide
              ? 'bg-[#EC4899]/25 text-[#F9A8D4] ring-1 ring-[#EC4899]/50'
              : 'bg-white/5 text-stone-400 hover:text-white'
          }`}
        >
          <Sparkles
            className={`h-3 w-3 ${voiceStatus === 'speaking' ? 'animate-spin' : ''}`}
          />
          <span className="hidden sm:inline">{autoGuide ? 'Voice On' : 'Voice Off'}</span>
        </button>

        <button
          type="button"
          onClick={toggleMute}
          aria-label="Toggle audio"
          className="rounded-full p-1.5 text-stone-300 transition hover:bg-white/10 hover:text-white"
        >
          {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(!settingsOpen)}
          aria-label="Studio settings"
          className={`rounded-full p-1.5 transition ${
            settingsOpen
              ? 'bg-[#F4F1EA] text-[#14171C]'
              : 'text-stone-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
