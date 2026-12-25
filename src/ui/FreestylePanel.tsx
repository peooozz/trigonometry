import { AnimatePresence, motion } from 'framer-motion';
import { Infinity as InfinityIcon, Mountain, SlidersHorizontal, Sparkles } from 'lucide-react';
import { WORLD_ORDER, WORLD_THEMES } from '../scenes/worldThemes';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';

export function FreestylePanel() {
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);
  const isFreestyle = useBridgeStore((s) => s.isFreestyle);
  const rebuildFreestyleIfEquation = useBridgeStore((s) => s.rebuildFreestyleIfEquation);

  const worldId = useGraphicsStore((s) => s.worldId);
  const setWorldId = useGraphicsStore((s) => s.setWorldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);

  const isOpen = activeView === 'build' && isFreestyle && simPhase === 'idle';

  const applyEnvironment = (nextWorld = worldId, nextGap = previewGapWidth, nextOffset = previewRightOffsetY) => {
    const nextSpec = getActiveTerrainSpec(nextGap, nextOffset, nextWorld);
    rebuildFreestyleIfEquation(nextSpec);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -14, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28, mass: 0.8 }}
          className="pointer-events-auto fixed top-16 left-1/2 z-20 w-[610px] max-w-[94vw] -translate-x-1/2"
        >
          <div className="playful-card rounded-3xl border-[#38BDF8]/40 px-4 py-2.5 text-xs text-[#F4F1EA]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#38BDF8] to-[#8B5CF6] text-white shadow">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="text-[#FDE047]">Freestyle Studio</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
                  <InfinityIcon className="h-3 w-3" />
                  Unlimited
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {WORLD_ORDER.map((wId) => {
                  const active = wId === worldId;
                  return (
                    <button
                      key={wId}
                      type="button"
                      onClick={() => {
                        setWorldId(wId);
                        applyEnvironment(wId, previewGapWidth, previewRightOffsetY);
                      }}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                        active
                          ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white shadow'
                          : 'bg-white/10 text-stone-300 hover:bg-white/20'
                      }`}
                    >
                      <Mountain className="h-2.5 w-2.5" />
                      <span>{WORLD_THEMES[wId].name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 rounded-2xl bg-black/35 px-3 py-2 sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-sky-200">
                  <SlidersHorizontal className="h-3 w-3 text-[#38BDF8]" />
                  Canyon Span
                </span>
                <input
                  type="range"
                  aria-label="Freestyle canyon span length"
                  min={10}
                  max={48}
                  step={2}
                  value={previewGapWidth}
                  onChange={(e) => {
                    const nextGap = Number(e.target.value);
                    setPreviewGapWidth(nextGap);
                    applyEnvironment(worldId, nextGap, previewRightOffsetY);
                  }}
                  className="h-1.5 flex-1 cursor-pointer accent-[#38BDF8]"
                />
                <span className="w-10 text-right font-mono text-[11px] font-extrabold text-[#FDE047]">
                  {previewGapWidth}m
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="shrink-0 text-[11px] font-bold text-emerald-200">
                  Cliff Slope Δh
                </span>
                <input
                  type="range"
                  aria-label="Freestyle right cliff elevation"
                  min={-4}
                  max={4}
                  step={0.5}
                  value={previewRightOffsetY}
                  onChange={(e) => {
                    const nextOffset = Number(e.target.value);
                    setPreviewRightOffsetY(nextOffset);
                    applyEnvironment(worldId, previewGapWidth, nextOffset);
                  }}
                  className="h-1.5 flex-1 cursor-pointer accent-[#10B981]"
                />
                <span className="w-11 text-right font-mono text-[11px] font-extrabold text-[#6EE7B7]">
                  {previewRightOffsetY > 0 ? `+${previewRightOffsetY}` : previewRightOffsetY}m
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
