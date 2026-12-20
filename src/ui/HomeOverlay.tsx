import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Compass, GraduationCap, Star, Volume2 } from 'lucide-react';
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
  const setVehicleType = useSimulationStore((s) => s.setVehicleType);
  const stopAndReturnToBuild = useSimulationStore((s) => s.stopAndReturnToBuild);
  const levelStars = useProgressStore((s) => s.levelStars);

  const [selectedTier, setSelectedTier] = useState<Exclude<LevelTier, 'Tutorial'>>('Basic');

  if (activeView !== 'home') return null;

  const launchLevel = (level: GameLevel) => {
    stopAndReturnToBuild();
    setWorldId(level.worldId);
    setPreviewGapWidth(level.gapWidth);
    setPreviewRightOffsetY(level.rightOffsetY);
    setVehicleType(level.vehicleType);
    const spec = getActiveTerrainSpec(level.gapWidth, level.rightOffsetY, level.worldId);
    startLevel(level, spec);
    setCameraMode('side');
    setActiveView('build');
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
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-[#D99B26] backdrop-blur-md">
              <Compass className="h-3.5 w-3.5" />
              Class 9–12 · Trigonometry Bridge Studio
            </div>
            <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-[11px] font-bold text-[#F4F1EA] backdrop-blur-md">
              <Star className="h-3 w-3 fill-[#D99B26] text-[#D99B26]" />
              {totalEarnedStars} / 30
            </div>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-[#F4F1EA] sm:text-5xl">
            SpanMaster
          </h1>

          <p className="mt-1.5 max-w-md text-sm text-stone-300">
            Learn sin θ, cos θ, tan θ & equations by engineering 10 real bridges.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => launchLevel(GAME_LEVELS[0])}
              className="group flex items-center gap-2 rounded-full bg-[#F4F1EA] px-5 py-2.5 text-sm font-bold text-[#14171C] shadow-xl transition hover:bg-white"
            >
              <GraduationCap className="h-4 w-4 text-[#D99B26]" />
              <span>Tutorial: How to Play</span>
            </button>

            <button
              type="button"
              onClick={() => launchLevel(GAME_LEVELS[1])}
              className="group flex items-center gap-2 rounded-full bg-[#2E9E78] px-5 py-2.5 text-sm font-bold text-white shadow-xl transition hover:bg-[#35B288]"
            >
              <span>Play Level 1</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveView('guide')}
              className="flex items-center gap-2 rounded-full border border-white/20 bg-black/35 px-4 py-2.5 text-sm font-semibold text-[#F4F1EA] backdrop-blur-md transition hover:bg-white/10"
            >
              <BookOpen className="h-4 w-4 text-[#D99B26]" />
              <span>Trig Lab</span>
              <Volume2 className="h-3.5 w-3.5 text-[#2E9E78]" />
            </button>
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
                    className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[#F4F1EA] text-[#14171C] shadow'
                        : 'border border-white/12 bg-[#14171C]/70 text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: tier.accent }}
                    />
                    <span>{tier.id}</span>
                    <span className={active ? 'text-stone-600' : 'text-stone-400'}>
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
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => launchLevel(lvl)}
                    className="rounded-2xl border border-white/12 bg-[#14171C]/80 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-[#D99B26]/70 hover:bg-[#1B1F26]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#D99B26]">
                      <span>L{lvl.number} · {lvl.classTag}</span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-2.5 w-2.5 ${
                              s <= earned
                                ? 'fill-[#D99B26] text-[#D99B26]'
                                : 'text-stone-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="mt-1 truncate text-xs font-bold text-[#F4F1EA]">
                      {lvl.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-stone-400">
                      {lvl.gapWidth}m · {lvl.vehicleType === 'car' ? 'Car' : 'Truck'} · ₹{lvl.budgetINR.toLocaleString('en-IN')}
                    </div>
                  </button>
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
