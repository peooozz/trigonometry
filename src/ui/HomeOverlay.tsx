import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Compass, GraduationCap, Sparkles, Square, Star, Volume2 } from 'lucide-react';
import {
  HOW_TO_PLAY_SCRIPT,
  narrateIfEnabled,
  speakWithElevenLabs,
  stopVoice,
  useVoiceStore,
} from '../audio/elevenLabsVoice';
import { soundEngine } from '../audio/soundEngine';
import { GAME_LEVELS, type GameLevel, type LevelTier } from '../game/levels';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useProgressStore } from '../store/progressStore';
import { useSimulationStore } from '../store/simulationStore';
import { WORLD_ORDER, WORLD_THEMES } from '../scenes/worldThemes';
import type { WorldId } from '../game/types';

const WORLD_ACCENTS: Record<WorldId, string> = {
  foothills: '#4C8C42',
  'river-gorge': '#C86D4A',
  'mountain-pass': '#6B8FB8',
  'storm-coast': '#4A758A',
};

const TIERS: { id: Exclude<LevelTier, 'Tutorial'>; sub: string; accent: string }[] = [
  { id: 'Basic', sub: 'Levels 1–3', accent: '#2E9E78' },
  { id: 'Intermediate', sub: 'Levels 4–7', accent: '#D99B26' },
  { id: 'Advance', sub: 'Levels 8–10', accent: '#3B7DD8' },
];

export function HomeOverlay() {
  const activeView = useNavigationStore((s) => s.activeView);
  const setActiveView = useNavigationStore((s) => s.setActiveView);

  const worldId = useGraphicsStore((s) => s.worldId);
  const setWorldId = useGraphicsStore((s) => s.setWorldId);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);
  const setCameraMode = useGraphicsStore((s) => s.setCameraMode);

  const startLevel = useBridgeStore((s) => s.startLevel);
  const startFreestyle = useBridgeStore((s) => s.startFreestyle);
  const setVehicleType = useSimulationStore((s) => s.setVehicleType);
  const stopAndReturnToBuild = useSimulationStore((s) => s.stopAndReturnToBuild);
  const levelStars = useProgressStore((s) => s.levelStars);
  const voiceStatus = useVoiceStore((s) => s.status);
  const isSpeaking =
    voiceStatus === 'loading' || voiceStatus === 'speaking' || voiceStatus === 'fallback';

  const [selectedTier, setSelectedTier] = useState<Exclude<LevelTier, 'Tutorial'>>('Basic');

  if (activeView !== 'home') return null;

  const launchLevel = (level: GameLevel) => {
    soundEngine.playPop(660);
    stopAndReturnToBuild();
    setWorldId(level.worldId);
    setPreviewGapWidth(level.gapWidth);
    setPreviewRightOffsetY(level.rightOffsetY);
    setVehicleType(level.vehicleType);
    const spec = getActiveTerrainSpec(level.gapWidth, level.rightOffsetY, level.worldId);
    startLevel(level, spec);
    setCameraMode('build');
    setActiveView('build');
    narrateIfEnabled(level.voiceTip);
  };

  const launchFreestyle = () => {
    soundEngine.playPop(700);
    stopAndReturnToBuild();
    const gap = 20;
    const offsetY = 0;
    setPreviewGapWidth(gap);
    setPreviewRightOffsetY(offsetY);
    setVehicleType('car');
    const spec = getActiveTerrainSpec(gap, offsetY, worldId);
    startFreestyle(spec);
    setCameraMode('build');
    setActiveView('build');
    narrateIfEnabled(
      'Welcome to Freestyle Studio! Slide the Canyon Span length up to 48 meters, invent your own trigonometry equation, and test your bridge in 3D!'
    );
  };

  const tierLevels = GAME_LEVELS.filter((l) => l.tierLabel === selectedTier);
  const totalEarnedStars = GAME_LEVELS.slice(1).reduce(
    (sum, l) => sum + (levelStars[l.id] ?? 0),
    0
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Soft architectural vignette framing the live 3D landscape */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(15,18,22,0.86) 0%, rgba(15,18,22,0.45) 52%, rgba(15,18,22,0.12) 100%), linear-gradient(0deg, rgba(15,18,22,0.88) 0%, rgba(15,18,22,0) 36%)',
        }}
      />

      {/* Hero + Tutorial + 10 Levels grouped cleanly into Basic / Intermediate / Advance */}
      <div className="relative mt-16 px-5 sm:mt-20 sm:px-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="pointer-events-auto max-w-2xl"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-gradient-to-r from-pink-500/20 to-amber-500/20 px-3 py-1 text-[11px] font-extrabold tracking-wider uppercase text-[#FDE047] backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-[#F472B6]" />
              Bridge Studio
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#FDE047] backdrop-blur-md">
              <Star className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]" />
              {totalEarnedStars} / 30
            </div>
          </div>

          <h1 className="bg-gradient-to-r from-[#FFF7ED] via-[#FDE047] to-[#38BDF8] bg-clip-text text-4xl font-black tracking-tight text-transparent drop-shadow-sm sm:text-5xl">
            SpanMaster
          </h1>

          <p className="mt-1 max-w-sm text-xs font-medium text-stone-200 sm:text-sm">
            Build colorful bridges with sin, cos & tan!
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.94, y: 1 }}
              type="button"
              onClick={() => launchLevel(GAME_LEVELS[0])}
              className="candy-btn group flex items-center gap-2 rounded-full border border-amber-600 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2 text-xs font-extrabold text-[#14171C] shadow-xl sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <GraduationCap className="h-4 w-4 text-[#14171C]" />
              <span>Tutorial</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.94, y: 1 }}
              type="button"
              onClick={() => launchLevel(GAME_LEVELS[1])}
              className="candy-btn group flex items-center gap-2 rounded-full border border-emerald-800 bg-gradient-to-r from-[#10B981] to-[#14B8A6] px-4 py-2 text-xs font-extrabold text-white shadow-xl sm:px-5 sm:py-2.5 sm:text-sm"
            >
              <span>Play L1</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.94, y: 1 }}
              type="button"
              onClick={launchFreestyle}
              className="candy-btn flex items-center gap-2 rounded-full border border-sky-700 bg-gradient-to-r from-[#0EA5E9] to-[#06B6D4] px-4 py-2 text-xs font-extrabold text-white shadow-xl sm:py-2.5 sm:text-sm"
            >
              <Sparkles className="h-4 w-4 text-[#FDE047]" />
              <span>Freestyle</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.94, y: 1 }}
              type="button"
              onClick={() => {
                soundEngine.playPop(580);
                setActiveView('guide');
              }}
              className="candy-btn flex items-center gap-2 rounded-full border border-indigo-700 bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-4 py-2 text-xs font-extrabold text-white shadow-xl sm:py-2.5 sm:text-sm"
            >
              <BookOpen className="h-4 w-4 text-[#FDE047]" />
              <span>Trig Lab</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => {
                soundEngine.playPop(610);
                if (isSpeaking) {
                  stopVoice();
                } else {
                  void speakWithElevenLabs(HOW_TO_PLAY_SCRIPT);
                }
              }}
              title="Hear Natasha explain how to play step by step"
              className={`candy-btn flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold backdrop-blur-md sm:py-2.5 ${
                isSpeaking
                  ? 'border-rose-800 bg-[#F43F5E] text-white'
                  : 'border-pink-700 bg-gradient-to-r from-[#EC4899] to-[#F43F5E] text-white'
              }`}
            >
              {isSpeaking ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>{isSpeaking ? 'Stop' : 'How to Play'}</span>
            </motion.button>
          </div>

          {/* 10 Levels grouped cleanly into Basic / Intermediate / Advance tabs */}
          <div className="mt-5">
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              {TIERS.map((tier) => {
                const active = selectedTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTier(tier.id)}
                    style={
                      active
                        ? { backgroundColor: tier.accent, color: '#0F172A' }
                        : undefined
                    }
                    className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'shadow-lg'
                        : 'border border-white/15 bg-[#14171C]/75 text-stone-200 hover:bg-white/15'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full ring-2 ring-white/40"
                      style={{ backgroundColor: active ? '#0F172A' : tier.accent }}
                    />
                    <span>{tier.id}</span>
                    <span className={active ? 'opacity-80' : 'text-stone-400'}>
                      {tier.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {tierLevels.map((lvl) => {
                const earned = levelStars[lvl.id] ?? 0;
                return (
                  <motion.button
                    key={lvl.id}
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => launchLevel(lvl)}
                    className="candy-btn rounded-2xl border border-white/20 bg-gradient-to-br from-[#192134]/90 to-[#141825]/90 px-3.5 py-2.5 text-left backdrop-blur-md hover:border-[#38BDF8]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-extrabold text-[#FDE047]">
                      <span>Level {lvl.number}</span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3 w-3 ${
                              s <= earned
                                ? 'fill-[#FBBF24] text-[#FBBF24]'
                                : 'text-stone-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="mt-1 truncate text-xs font-extrabold text-[#F4F1EA]">
                      {lvl.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-sky-200/80">
                      {lvl.gapWidth}m · {lvl.vehicleType === 'car' ? 'Car' : 'Truck'} · ₹{lvl.budgetINR.toLocaleString('en-IN')}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom 4-Region Preview Selector */}
      <div className="relative px-5 pb-4 sm:px-10 sm:pb-6">
        <div className="pointer-events-auto grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {WORLD_ORDER.map((id, idx) => {
            const theme = WORLD_THEMES[id];
            const active = id === worldId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setWorldId(id)}
                className={`group relative overflow-hidden rounded-2xl border px-4 py-2.5 text-left backdrop-blur-md transition ${
                  active
                    ? 'border-[#F4F1EA]/65 bg-[#14171C]/90 shadow-2xl'
                    : 'border-white/10 bg-[#14171C]/55 hover:border-white/25 hover:bg-[#14171C]/80'
                }`}
              >
                <div
                  className="mb-1.5 h-1 w-8 rounded-full transition-all group-hover:w-12"
                  style={{ backgroundColor: WORLD_ACCENTS[id] }}
                />
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#F4F1EA] sm:text-sm">
                    {idx + 1}. {theme.name}
                  </span>
                  <span className="font-mono text-[10px] text-stone-400">
                    {theme.levelRange}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
