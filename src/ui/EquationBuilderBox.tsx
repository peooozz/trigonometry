import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, FunctionSquare, RotateCcw, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { narrateIfEnabled } from '../audio/elevenLabsVoice';
import { GAME_LEVELS, type EquationPuzzlePartSlot, type PuzzleChip } from '../game/levels';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { sampleBridgeEquation, type AngleUnit } from '../utils/equationBridge';

const TRIG_CHIPS = ['sin(', 'cos(', 'tan(', 'sqrt(', 'theta', 'pi', 't', '*'];

const FREESTYLE_PRESETS: { label: string; expr: string; unit: AngleUnit; bays: number }[] = [
  { label: 'Sine Arch', expr: '6 * sin(theta)', unit: 'deg', bays: 6 },
  { label: 'Bell Wave', expr: '3.5 * (1 - cos(2 * theta))', unit: 'deg', bays: 6 },
  { label: '√sin Bow', expr: '6.5 * sqrt(sin(theta))', unit: 'deg', bays: 6 },
  { label: 'Under Arch', expr: '-5 * sin(theta)', unit: 'deg', bays: 6 },
  { label: 'Fourier π', expr: '8 * sin(pi * t) + 2.5 * sin(3 * pi * t)', unit: 'rad', bays: 8 },
];

function resolveTemplateFormula(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => values[key] ?? '');
}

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
  const isFreestyle = useBridgeStore((s) => s.isFreestyle);

  const setEquationBoxOpen = useBridgeStore((s) => s.setEquationBoxOpen);
  const setEquationText = useBridgeStore((s) => s.setEquationText);
  const setEquationUnit = useBridgeStore((s) => s.setEquationUnit);
  const setEquationBays = useBridgeStore((s) => s.setEquationBays);
  const setActiveMaterial = useBridgeStore((s) => s.setActiveMaterial);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const activeLevel =
    GAME_LEVELS.find((l) => l.id === activeLevelId) ?? GAME_LEVELS[1];
  const puzzle = isFreestyle ? null : (activeLevel.puzzle ?? null);

  const [mode, setMode] = useState<'puzzle' | 'type'>(puzzle ? 'puzzle' : 'type');
  const [slotValues, setSlotValues] = useState<Record<string, string>>({});
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [draggingChip, setDraggingChip] = useState<PuzzleChip | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [exactRevealed, setExactRevealed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset puzzle blanks & mode when switching levels
  useEffect(() => {
    setExactRevealed(false);
    setSubmitError(null);
    setSlotValues({});
    setDragOverSlot(null);
    setMode(activeLevel.puzzle ? 'puzzle' : 'type');
  }, [activeLevelId, activeLevel.puzzle]);

  const spec = useMemo(
    () => getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId),
    [previewGapWidth, previewRightOffsetY, worldId]
  );

  const puzzleSlots = useMemo(() => {
    if (!puzzle) return [];
    return puzzle.parts.filter(
      (p): p is EquationPuzzlePartSlot => typeof p !== 'string'
    );
  }, [puzzle]);

  const allSlotsFilled =
    Boolean(puzzle) &&
    puzzleSlots.length > 0 &&
    puzzleSlots.every((slot) => Boolean(slotValues[slot.slotId]));

  const effectiveEquationText =
    mode === 'puzzle' && puzzle
      ? allSlotsFilled
        ? resolveTemplateFormula(puzzle.formulaTemplate, slotValues)
        : ''
      : equationText;

  const hasText = effectiveEquationText.trim().length > 0;

  const preview = useMemo(() => {
    if (!hasText) return { points: [], error: null };
    return sampleBridgeEquation(
      effectiveEquationText,
      spec,
      equationUnit,
      Math.max(12, equationBays * 2)
    );
  }, [hasText, effectiveEquationText, spec, equationUnit, equationBays]);

  // Yield right slot if user clicked a beam or joint to inspect
  const isOpen =
    activeView === 'build' &&
    simPhase === 'idle' &&
    equationBoxOpen &&
    !selectedBeamId &&
    !selectedJointId;

  const applySlotValuesAndAutoBuild = (nextValues: Record<string, string>) => {
    if (!puzzle) return;
    setSlotValues(nextValues);
    setSubmitError(null);
    const complete = puzzleSlots.every((s) => Boolean(nextValues[s.slotId]));
    if (complete) {
      soundEngine.playDrop();
      const expr = resolveTemplateFormula(puzzle.formulaTemplate, nextValues);
      setEquationText(expr);
      setEquationUnit(activeLevel.exactEquationUnit);
      setEquationBays(activeLevel.exactEquationBays);
      setActiveMaterial(activeLevel.exactEquationMaterial);
      const err = useBridgeStore.getState().buildFromEquation(spec);
      setSubmitError(err);
      if (!err) {
        const matchedExact = puzzleSlots.every(
          (s) => nextValues[s.slotId] === puzzle.solutionValues[s.slotId]
        );
        if (matchedExact) {
          narrateIfEnabled('Awesome! Your bridge arch is built! Click Drive to test it!');
        } else if (nextValues.fn === 'cos') {
          narrateIfEnabled(
            'Ooh, look at cosine! Cosine starts high instead of zero on the cliff. Try sine so it meets both cliffs!'
          );
        }
      }
    } else {
      soundEngine.playPop(640);
    }
  };

  const handleDropOnSlot = (slot: EquationPuzzlePartSlot, rawChip?: PuzzleChip) => {
    const chip = rawChip ?? draggingChip;
    setDragOverSlot(null);
    setDraggingChip(null);
    if (!chip) return;
    // Allow matching kind, or snap cleanly if user dropped on compatible blank
    if (chip.kind !== slot.kind) {
      // Find first empty matching slot instead so kids never get frustrated
      const match = puzzleSlots.find((s) => s.kind === chip.kind);
      if (match) {
        applySlotValuesAndAutoBuild({ ...slotValues, [match.slotId]: chip.value });
      }
      return;
    }
    applySlotValuesAndAutoBuild({ ...slotValues, [slot.slotId]: chip.value });
  };

  const handleTapChip = (chip: PuzzleChip) => {
    if (!puzzle) return;
    // Fill first empty matching slot, or replace matching slot directly
    const emptyMatch = puzzleSlots.find(
      (s) => s.kind === chip.kind && !slotValues[s.slotId]
    );
    const targetSlot = emptyMatch ?? puzzleSlots.find((s) => s.kind === chip.kind);
    if (!targetSlot) return;
    applySlotValuesAndAutoBuild({ ...slotValues, [targetSlot.slotId]: chip.value });
  };

  const clearSlot = (slotId: string) => {
    const next = { ...slotValues };
    delete next[slotId];
    setSlotValues(next);
    setSubmitError(null);
  };

  const handleBuild = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!hasText) {
      setSubmitError(
        mode === 'puzzle'
          ? 'Drag colorful tiles into every blank above!'
          : 'Type a trigonometry formula first (or reveal the exact equation below).'
      );
      return;
    }
    setEquationText(effectiveEquationText);
    const err = useBridgeStore.getState().buildFromEquation(spec);
    setSubmitError(err);
  };

  const insertChip = (chip: string) => {
    const next = equationText
      ? `${equationText}${equationText.endsWith(' ') || equationText.endsWith('(') ? '' : ' '}${chip}`
      : chip;
    setEquationText(next);
    setSubmitError(null);
    inputRef.current?.focus();
  };

  const useExactEquation = () => {
    setEquationText(activeLevel.exactEquation);
    setEquationUnit(activeLevel.exactEquationUnit);
    setEquationBays(activeLevel.exactEquationBays);
    setActiveMaterial(activeLevel.exactEquationMaterial);
    if (puzzle) {
      setSlotValues({ ...puzzle.solutionValues });
    }
    const err = useBridgeStore.getState().buildFromEquation(spec);
    setSubmitError(err);
  };

  const svgWidth = 252;
  const svgHeight = 82;
  const padX = 16;
  const halfGap = spec.gapWidth * 0.5;

  const minY = Math.min(0, spec.rightAnchorY, ...preview.points.map((pt) => pt.y));
  const maxY = Math.max(4, spec.rightAnchorY, ...preview.points.map((pt) => pt.y));
  const spanY = Math.max(5, maxY - minY);
  const scaleY = 58 / spanY;
  const baseLineY = 12 + maxY * scaleY;
  const mapX = (wx: number) => padX + ((wx + halfGap) / spec.gapWidth) * (svgWidth - padX * 2);
  const mapY = (wy: number) => baseLineY - wy * scaleY;

  const curvePath = preview.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.x).toFixed(1)} ${mapY(pt.y).toFixed(1)}`)
    .join(' ');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ opacity: 0, x: 24, scale: 0.94 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 20, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28, mass: 0.8 }}
          className="playful-card pointer-events-auto fixed top-20 right-4 z-20 w-72 rounded-3xl border-[#F59E0B]/40 p-3.5 text-xs text-[#F4F1EA]"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#EC4899] text-white shadow">
                <FunctionSquare className="h-3.5 w-3.5" />
              </span>
              <span className="text-[#FDE047]">Equation Box</span>
            </div>

            <div className="flex items-center gap-1">
              {puzzle && (
                <div className="flex rounded-xl bg-black/40 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setMode('puzzle')}
                    className={`rounded-lg px-2 py-0.5 font-extrabold transition ${
                      mode === 'puzzle'
                        ? 'bg-gradient-to-r from-[#F59E0B] to-[#EC4899] text-white shadow'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Drag
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('type')}
                    className={`rounded-lg px-2 py-0.5 font-extrabold transition ${
                      mode === 'type'
                        ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white shadow'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Type
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setEquationBoxOpen(false)}
                aria-label="Close equation box"
                className="rounded-lg p-1 text-stone-400 hover:bg-white/15 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

      {mode === 'puzzle' && puzzle ? (
        <div className="space-y-3">
          {/* Colorful Fill-in-the-Blank Equation Bar */}
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/15 bg-black/45 px-2.5 py-2.5 font-mono text-[11px]">
            {puzzle.parts.map((part, idx) => {
              if (typeof part === 'string') {
                return (
                  <span key={idx} className="font-bold text-stone-200">
                    {part}
                  </span>
                );
              }
              const val = slotValues[part.slotId];
              const matchedChip = val
                ? puzzle.chips.find((c) => c.value === val && c.kind === part.kind)
                : null;
              const isDragTarget = dragOverSlot === part.slotId;

              return (
                <button
                  key={part.slotId}
                  type="button"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverSlot(part.slotId);
                  }}
                  onDragLeave={() => setDragOverSlot(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData('text/plain');
                    const parsed = puzzle.chips.find((c) => `${c.kind}:${c.value}` === raw);
                    handleDropOnSlot(part, parsed);
                  }}
                  onClick={() => val && clearSlot(part.slotId)}
                  title={val ? 'Click to clear' : `Drop ${part.placeholder} here`}
                  style={
                    matchedChip
                      ? {
                          backgroundColor: matchedChip.bgColor,
                          color: matchedChip.textColor ?? '#FFFFFF',
                        }
                      : undefined
                  }
                  className={`min-w-[40px] rounded-lg px-2 py-1 text-center font-mono text-[11px] font-extrabold transition ${
                    matchedChip
                      ? 'shadow-md ring-2 ring-white/30 hover:opacity-85'
                      : isDragTarget
                        ? 'border-2 border-dashed border-[#D99B26] bg-[#D99B26]/20 text-[#FCD34D] scale-105'
                        : 'border-2 border-dashed border-white/25 bg-white/5 text-stone-400 hover:border-white/45'
                  }`}
                >
                  {matchedChip ? matchedChip.label : part.placeholder}
                </button>
              );
            })}
          </div>

          {/* Colorful Draggable Value Chips */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10px] text-stone-400">
              <span>Drag or tap tiles:</span>
              {Object.keys(slotValues).length > 0 && (
                <button
                  type="button"
                  onClick={() => setSlotValues({})}
                  className="flex items-center gap-0.5 text-stone-300 hover:text-white"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {puzzle.chips.map((chip) => (
                <motion.div
                  key={`${chip.kind}-${chip.value}`}
                  whileHover={{ scale: 1.09, y: -2 }}
                  whileTap={{ scale: 0.91 }}
                >
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      setDraggingChip(chip);
                      e.dataTransfer.setData('text/plain', `${chip.kind}:${chip.value}`);
                    }}
                    onDragEnd={() => {
                      setDraggingChip(null);
                      setDragOverSlot(null);
                    }}
                    onClick={() => handleTapChip(chip)}
                    style={{
                      backgroundColor: chip.bgColor,
                      color: chip.textColor ?? '#FFFFFF',
                    }}
                    className="cursor-grab rounded-xl border-b-2 border-black/30 px-3 py-1.5 font-mono text-xs font-extrabold shadow-md transition active:cursor-grabbing"
                  >
                    {chip.label}
                  </button>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Live Curve Preview */}
          <div className="rounded-xl border border-white/10 bg-[#0D1014] p-2">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-18 w-full">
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
                  stroke="#38BDF8"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              )}
              <circle cx={padX} cy={baseLineY} r="4.5" fill="#34D399" />
              <circle cx={svgWidth - padX} cy={mapY(spec.rightAnchorY)} r="4.5" fill="#F472B6" />
            </svg>
            {!allSlotsFilled && !submitError && (
              <div className="mt-1 text-center text-[10px] text-stone-400">
                Fill blanks to build
              </div>
            )}
            {(preview.error || submitError) && (
              <div className="mt-1 text-[10px] font-medium text-[#FCA5A5]">
                {submitError ?? preview.error}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Editable Formula Typing Mode (L5-L10 & optional on L1-L4) */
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

          <div className="rounded-xl border border-white/10 bg-[#0D1014] p-2">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-18 w-full">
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
                Use <code className="text-stone-200">t</code> (0→1) or{' '}
                <code className="text-stone-200">θ</code>
              </div>
            )}
            {(preview.error || submitError) && (
              <div className="mt-1 text-[10px] font-medium text-[#FCA5A5]">
                {submitError ?? preview.error}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-[10px] text-stone-400">
              <span>Bays:</span>
              {(isFreestyle ? [4, 6, 8, 10] : [4, 6, 8]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setEquationBays(b)}
                  className={`rounded px-1.5 py-0.5 font-mono font-bold transition ${
                    equationBays === b
                      ? 'bg-gradient-to-r from-[#38BDF8] to-[#6366F1] text-white'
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
              className="candy-btn flex items-center gap-1.5 rounded-xl border border-amber-700 bg-gradient-to-r from-[#F59E0B] to-[#EC4899] px-4 py-2 text-xs font-extrabold text-white shadow transition disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Build Bridge</span>
            </button>
          </div>

          {isFreestyle && (
            <div className="space-y-1 border-t border-white/10 pt-2">
              <div className="text-[10px] font-bold uppercase tracking-wide text-sky-300">
                Quick Ideas
              </div>
              <div className="flex flex-wrap gap-1">
                {FREESTYLE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setEquationText(p.expr);
                      setEquationUnit(p.unit);
                      setEquationBays(p.bays);
                      setSubmitError(null);
                      setTimeout(() => {
                        const err = useBridgeStore.getState().buildFromEquation(spec);
                        setSubmitError(err);
                      }, 0);
                    }}
                    className="rounded-lg border border-sky-400/25 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-100 transition hover:bg-sky-500/30"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {/* Hidden Exact Equation Spoiler Bar at Bottom with Eye Button (hidden in Freestyle) */}
      {!isFreestyle && (
      <div className="mt-2.5 border-t border-white/10 pt-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-stone-400">
            Solution
          </span>
          <button
            type="button"
            onClick={() => setExactRevealed(!exactRevealed)}
            aria-label={exactRevealed ? 'Hide exact equation' : 'Show exact equation'}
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
                • • • • • • • • • •
              </span>
              <span>Hidden</span>
            </div>
          )}
        </div>
      </div>
      )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
