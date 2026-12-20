import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, FunctionSquare, Sparkles, X } from 'lucide-react';
import { GAME_LEVELS } from '../game/levels';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { sampleBridgeEquation, type AngleUnit } from '../utils/equationBridge';

const TRIG_CHIPS = ['sin(', 'cos(', 'tan(', 't', 'theta', '*'];

export function EquationBuilderBox() {
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);

  const equationBoxOpen = useBridgeStore((s) => s.equationBoxOpen);
  const equationText = useBridgeStore((s) => s.equationText);
  const equationUnit = useBridgeStore((s) => s.equationUnit);
  const equationBays = useBridgeStore((s) => s.equationBays);
  const selectedBeamId = useBridgeStore((s) => s.selectedBeamId);
  const selectedJointId = useBridgeStore((s) => s.selectedJointId);
  const activeLevelId = useBridgeStore((s) => s.activeLevelId);

  const setEquationBoxOpen = useBridgeStore((s) => s.setEquationBoxOpen);
  const setEquationText = useBridgeStore((s) => s.setEquationText);
  const setEquationUnit = useBridgeStore((s) => s.setEquationUnit);
  const setEquationBays = useBridgeStore((s) => s.setEquationBays);
  const setActiveMaterial = useBridgeStore((s) => s.setActiveMaterial);
  const buildFromEquation = useBridgeStore((s) => s.buildFromEquation);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [exactRevealed, setExactRevealed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Re-hide exact equation whenever switching levels
  useEffect(() => {
    setExactRevealed(false);
    setSubmitError(null);
  }, [activeLevelId]);

  const activeLevel =
    GAME_LEVELS.find((l) => l.id === activeLevelId) ?? GAME_LEVELS[1];

  const spec = useMemo(
    () => getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId),
    [previewGapWidth, previewRightOffsetY, worldId]
  );

  const hasText = equationText.trim().length > 0;

  const preview = useMemo(() => {
    if (!hasText) return { points: [], error: null };
    return sampleBridgeEquation(
      equationText,
      spec,
      equationUnit,
      Math.max(12, equationBays * 2)
    );
  }, [hasText, equationText, spec, equationUnit, equationBays]);

  // Yield right slot if user clicked a beam or joint to inspect
  if (
    activeView !== 'build' ||
    simPhase !== 'idle' ||
    !equationBoxOpen ||
    selectedBeamId ||
    selectedJointId
  ) {
    return null;
  }

  const handleBuild = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!hasText) {
      setSubmitError('Type a trigonometry formula first (or reveal the exact equation below).');
      return;
    }
    const err = buildFromEquation(spec);
    setSubmitError(err);
  };

  const insertChip = (chip: string) => {
    const next = equationText ? `${equationText}${equationText.endsWith(' ') || equationText.endsWith('(') ? '' : ' '}${chip}` : chip;
    setEquationText(next);
    setSubmitError(null);
    inputRef.current?.focus();
  };

  const useExactEquation = () => {
    setEquationText(activeLevel.exactEquation);
    setEquationUnit(activeLevel.exactEquationUnit);
    setEquationBays(activeLevel.exactEquationBays);
    setActiveMaterial(activeLevel.exactEquationMaterial);
    const err = useBridgeStore.getState().buildFromEquation(spec);
    setSubmitError(err);
  };

  const svgWidth = 252;
  const svgHeight = 82;
  const padX = 16;
  const baseLineY = 58;
  const halfGap = spec.gapWidth * 0.5;

  const mapX = (wx: number) => padX + ((wx + halfGap) / spec.gapWidth) * (svgWidth - padX * 2);
  const mapY = (wy: number) => baseLineY - wy * 5.0;

  const curvePath = preview.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.x).toFixed(1)} ${mapY(pt.y).toFixed(1)}`)
    .join(' ');

  return (
    <motion.aside
      initial={{ opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      className="studio-panel pointer-events-auto fixed top-20 right-4 z-20 w-80 rounded-2xl p-4 text-xs text-[#F4F1EA]"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-1.5 font-bold">
          <FunctionSquare className="h-4 w-4 text-[#D99B26]" />
          <span>Equation Bridge</span>
        </div>
        <button
          type="button"
          onClick={() => setEquationBoxOpen(false)}
          aria-label="Close equation box"
          className="rounded-lg p-1 text-stone-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Editable Trigonometry Input */}
      <form onSubmit={handleBuild} className="space-y-2.5">
        <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/45 px-3 py-2 focus-within:border-[#D99B26]">
          <span className="font-mono font-bold text-[#D99B26]">y =</span>
          <input
            ref={inputRef}
            type="text"
            aria-label="Editable bridge trigonometry equation"
            value={equationText}
            onChange={(e) => {
              setEquationText(e.target.value);
              setSubmitError(null);
            }}
            placeholder="A * sin(180 * t)"
            className="w-full bg-transparent font-mono text-xs text-[#F4F1EA] placeholder:text-stone-500 focus:outline-none"
          />
        </div>

        {/* Quick Trig Symbol Chips + DEG/RAD */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex flex-wrap gap-1">
            {TRIG_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => insertChip(chip)}
                className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-200 transition hover:bg-white/20"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-black/35 p-0.5">
            {(['deg', 'rad'] as AngleUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setEquationUnit(u)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase transition ${
                  equationUnit === u
                    ? 'bg-[#D99B26] font-bold text-[#14171C]'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Live Curve Preview */}
        <div className="rounded-xl border border-white/10 bg-[#0D1014] p-2">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-20 w-full">
            <line
              x1={padX}
              y1={baseLineY}
              x2={svgWidth - padX}
              y2={mapY(spec.rightAnchorY)}
              stroke="#475569"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            {curvePath && (
              <path
                d={curvePath}
                fill="none"
                stroke="#D99B26"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
            <circle cx={padX} cy={baseLineY} r="3.5" fill="#2E9E78" />
            <circle cx={svgWidth - padX} cy={mapY(spec.rightAnchorY)} r="3.5" fill="#2E9E78" />
          </svg>
          {!hasText && !submitError && (
            <div className="mt-1 text-center text-[10px] text-stone-400">
              Type a trig formula with <code className="text-stone-200">t</code> (0→1) or{' '}
              <code className="text-stone-200">theta</code>
            </div>
          )}
          {(preview.error || submitError) && (
            <div className="mt-1 text-[10px] font-medium text-[#FCA5A5]">
              {submitError ?? preview.error}
            </div>
          )}
        </div>

        {/* Bays & Build Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-[10px] text-stone-400">
            <span>Bays:</span>
            {[4, 6, 8].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setEquationBays(b)}
                className={`rounded px-1.5 py-0.5 font-mono font-bold transition ${
                  equationBays === b
                    ? 'bg-white/20 text-white'
                    : 'bg-white/5 text-stone-400 hover:text-white'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={Boolean(preview.error)}
            className="flex items-center gap-1.5 rounded-xl bg-[#F4F1EA] px-4 py-2 text-xs font-bold text-[#14171C] transition hover:bg-white disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D99B26]" />
            <span>Build Bridge</span>
          </button>
        </div>
      </form>

      {/* Hidden Exact Equation Spoiler Bar at Bottom with Eye Button */}
      <div className="mt-3.5 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-stone-400">
            Exact Equation ({activeLevel.tierLabel})
          </span>
          <button
            type="button"
            onClick={() => setExactRevealed(!exactRevealed)}
            aria-label={exactRevealed ? 'Hide exact equation' : 'Show exact equation'}
            title={exactRevealed ? 'Hide exact equation' : 'Click to see exact equation'}
            className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-stone-200 transition hover:bg-white/20"
          >
            {exactRevealed ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-[#D99B26]" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-[#D99B26]" />
                <span>Show</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2">
          {exactRevealed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-bold text-[#6EE7B7]">
                  y = {activeLevel.exactEquation}
                </div>
                <div className="text-[10px] text-stone-400">
                  {activeLevel.exactEquationBays} bays · {activeLevel.exactEquationMaterial}
                </div>
              </div>
              <button
                type="button"
                onClick={useExactEquation}
                className="shrink-0 rounded-lg bg-[#2E9E78] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#35B288]"
              >
                Use
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-stone-500">
              <span className="select-none font-mono tracking-widest">
                • • • • • • • • • • •
              </span>
              <span>Hidden — tap Eye</span>
            </div>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
