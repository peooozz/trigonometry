import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Hammer, RotateCcw, Square, Star, Truck, Volume2 } from 'lucide-react';
import { narrateIfEnabled, speakWithElevenLabs, stopVoice, type VoiceStatus } from '../audio/elevenLabsVoice';
import { GAME_LEVELS } from '../game/levels';
import { VEHICLES } from '../game/vehicles';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useSimulationStore } from '../store/simulationStore';
import { KaTeXMath } from './KaTeXMath';

export function TestResultModal() {
  const simPhase = useSimulationStore((s) => s.simPhase);
  const vehicleType = useSimulationStore((s) => s.vehicleType);
  const stars = useSimulationStore((s) => s.stars);
  const collapseReason = useSimulationStore((s) => s.collapseReason);
  const failedBeamDetail = useSimulationStore((s) => s.failedBeamDetail);
  const activeSolve = useSimulationStore((s) => s.activeSolve);

  const setVehicleType = useSimulationStore((s) => s.setVehicleType);
  const startDriveNow = useSimulationStore((s) => s.startDriveNow);
  const stopAndReturnToBuild = useSimulationStore((s) => s.stopAndReturnToBuild);

  const activeLevelId = useBridgeStore((s) => s.activeLevelId);
  const startLevel = useBridgeStore((s) => s.startLevel);

  const worldId = useGraphicsStore((s) => s.worldId);
  const setWorldId = useGraphicsStore((s) => s.setWorldId);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');

  const isPassed = simPhase === 'passed';
  const isDone = simPhase === 'passed' || simPhase === 'collapsed';
  const spec = getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId);
  const vehicle = VEHICLES[vehicleType];

  const spokenSummary = isPassed
    ? `Yay! Your bridge held the ${vehicle.name} safely across the gap using triangle trigonometry!`
    : `Oops! Your bridge collapsed! ${collapseReason ?? ''} Try raising the angle higher so sine theta is bigger, or switch to Steel!`;

  useEffect(() => {
    if (!isDone) return;
    narrateIfEnabled(spokenSummary);
  }, [isDone, simPhase]);

  if (!isDone) return null;

  const toggleVoiceExplain = () => {
    if (voiceStatus === 'speaking' || voiceStatus === 'loading' || voiceStatus === 'fallback') {
      stopVoice();
      setVoiceStatus('idle');
      return;
    }
    void speakWithElevenLabs(spokenSummary, undefined, {
      onStatusChange: (status) => setVoiceStatus(status),
    });
  };

  const currentIdx = GAME_LEVELS.findIndex((l) => l.id === activeLevelId);
  const nextLevel =
    currentIdx >= 0 && currentIdx + 1 < GAME_LEVELS.length ? GAME_LEVELS[currentIdx + 1] : null;

  const testWithTruck = () => {
    setVehicleType('truck');
    startDriveNow(spec);
  };

  const goNextLevel = () => {
    if (!nextLevel) return;
    stopAndReturnToBuild();
    setWorldId(nextLevel.worldId);
    setPreviewGapWidth(nextLevel.gapWidth);
    setPreviewRightOffsetY(nextLevel.rightOffsetY);
    setVehicleType(nextLevel.vehicleType);
    const nextSpec = getActiveTerrainSpec(
      nextLevel.gapWidth,
      nextLevel.rightOffsetY,
      nextLevel.worldId
    );
    startLevel(nextLevel, nextSpec);
    narrateIfEnabled(nextLevel.voiceTip);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="studio-panel pointer-events-auto w-full max-w-lg rounded-3xl p-5 text-[#F4F1EA]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div
              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${
                isPassed
                  ? 'bg-[#2E9E78]/25 text-[#6EE7B7]'
                  : 'bg-[#E05A47]/25 text-[#FCA5A5]'
              }`}
            >
              {isPassed ? 'Bridge Held!' : 'Bridge Collapsed!'}
            </div>
            <h3 className="mt-1 text-lg font-bold">
              {isPassed
                ? `${vehicle.name} crossed safely`
                : `${vehicle.name} fell into the gorge`}
            </h3>
          </div>

          {stars && (
            <div className="flex items-center gap-1 pt-1">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-5 w-5 ${
                    idx <= stars.total
                      ? 'fill-[#D99B26] text-[#D99B26]'
                      : 'text-stone-600'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 rounded-2xl bg-black/35 p-3 text-xs">
          {isPassed ? (
            <div className="space-y-1 text-stone-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <KaTeXMath latex="F_y = F\sin\theta,\quad F_x = F\cos\theta" className="text-[#6EE7B7]" />
                <span className="font-mono text-[11px] text-stone-300">
                  {vehicle.weightKN} kN · {Math.round((activeSolve?.maxStressRatio ?? 0) * 100)}% stress
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-stone-300">
              <p className="font-medium text-[#FCA5A5]">{collapseReason}</p>
              {failedBeamDetail && (
                <div className="rounded-xl bg-black/30 p-2 text-center">
                  <KaTeXMath
                    latex={`F = \\frac{F_y}{\\sin(${failedBeamDetail.angleDeg}^\\circ)} = ${failedBeamDetail.axialForceKN}\\text{ kN} > ${failedBeamDetail.capacityKN}\\text{ kN}`}
                  />
                </div>
              )}
              <p className="text-[11px] text-stone-400">
                Try steeper 45°–60° triangles or switch to Steel.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={toggleVoiceExplain}
            className="flex items-center gap-1.5 rounded-full border border-[#D99B26]/40 bg-[#D99B26]/15 px-3.5 py-2 text-xs font-semibold text-[#FCD34D] transition hover:bg-[#D99B26]/25"
          >
            {voiceStatus === 'speaking' || voiceStatus === 'fallback' ? (
              <Square className="h-3 w-3 fill-current" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span>{voiceStatus === 'speaking' ? 'Stop' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopVoice();
              stopAndReturnToBuild();
            }}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#F4F1EA] transition hover:bg-white/15"
          >
            <Hammer className="h-3.5 w-3.5" />
            <span>Edit Bridge</span>
          </button>

          <button
            type="button"
            onClick={() => startDriveNow(spec)}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#F4F1EA] transition hover:bg-white/15"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>

          {isPassed && vehicleType === 'car' && (
            <button
              type="button"
              onClick={testWithTruck}
              className="flex items-center gap-1.5 rounded-full bg-[#D99B26] px-4 py-2 text-xs font-bold text-[#14171C] transition hover:bg-[#E5AA38]"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Test Truck</span>
            </button>
          )}

          {isPassed && nextLevel && (
            <button
              type="button"
              onClick={() => {
                stopVoice();
                goNextLevel();
              }}
              className="flex items-center gap-1.5 rounded-full bg-[#F4F1EA] px-4 py-2 text-xs font-bold text-[#14171C] transition hover:bg-white"
            >
              <span>Next: L{nextLevel.number} ({nextLevel.tierLabel})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
