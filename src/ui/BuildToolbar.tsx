import { useEffect } from 'react';
import {
  Eraser,
  FunctionSquare,
  Minus,
  Move,
  RotateCcw,
  Square,
  Trash2,
  Triangle,
  Volume2,
} from 'lucide-react';
import {
  HOW_TO_PLAY_SCRIPT,
  speakWithElevenLabs,
  stopVoice,
  useVoiceStore,
} from '../audio/elevenLabsVoice';
import { GAME_LEVELS } from '../game/levels';
import { BEAM_MATERIALS, MATERIAL_ORDER } from '../game/materials';
import { useBridgeStore, type BuildTool } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { KaTeXMath } from './KaTeXMath';

const TOOLS: {
  id: BuildTool;
  label: string;
  key: string;
  icon: typeof Minus;
  activeBg: string;
  iconBg: string;
}[] = [
  {
    id: 'beam',
    label: 'Draw',
    key: 'B',
    icon: Minus,
    activeBg: 'bg-[#3B7DD8] text-white shadow-md ring-1 ring-blue-300/40',
    iconBg: 'bg-[#3B7DD8]/25 text-[#60A5FA]',
  },
  {
    id: 'move',
    label: 'Drag',
    key: 'M',
    icon: Move,
    activeBg: 'bg-[#D99B26] text-[#14171C] shadow-md ring-1 ring-amber-200/50',
    iconBg: 'bg-[#D99B26]/25 text-[#FBBF24]',
  },
  {
    id: 'erase',
    label: 'Erase',
    key: 'X',
    icon: Eraser,
    activeBg: 'bg-[#E05A47] text-white shadow-md ring-1 ring-red-300/40',
    iconBg: 'bg-[#E05A47]/25 text-[#FCA5A5]',
  },
];

const ANGLE_SNAPS: { deg: number | null; label: string }[] = [
  { deg: null, label: 'Free' },
  { deg: 30, label: '30°' },
  { deg: 45, label: '45°' },
  { deg: 60, label: '60°' },
];

export function BuildToolbar() {
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);
  const activeSolve = useSimulationStore((s) => s.activeSolve);

  const activeTool = useBridgeStore((s) => s.activeTool);
  const activeMaterial = useBridgeStore((s) => s.activeMaterial);
  const angleSnapDeg = useBridgeStore((s) => s.angleSnapDeg);
  const trigLensEnabled = useBridgeStore((s) => s.trigLensEnabled);
  const equationBoxOpen = useBridgeStore((s) => s.equationBoxOpen);
  const activeLevelId = useBridgeStore((s) => s.activeLevelId);
  const isFreestyle = useBridgeStore((s) => s.isFreestyle);
  const history = useBridgeStore((s) => s.history);

  const setActiveTool = useBridgeStore((s) => s.setActiveTool);
  const setActiveMaterial = useBridgeStore((s) => s.setActiveMaterial);
  const setAngleSnapDeg = useBridgeStore((s) => s.setAngleSnapDeg);
  const setTrigLensEnabled = useBridgeStore((s) => s.setTrigLensEnabled);
  const setEquationBoxOpen = useBridgeStore((s) => s.setEquationBoxOpen);
  const undo = useBridgeStore((s) => s.undo);
  const clearSpan = useBridgeStore((s) => s.clearSpan);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);
  const voiceStatus = useVoiceStore((s) => s.status);

  useEffect(() => {
    if (activeView !== 'build' || simPhase !== 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'z') {
        e.preventDefault();
        undo();
        return;
      }
      if (k === 'b') setActiveTool('beam');
      else if (k === 'm') setActiveTool('move');
      else if (k === 'x') setActiveTool('erase');
      else if (k === 't') setTrigLensEnabled(!trigLensEnabled);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, simPhase, setActiveTool, setTrigLensEnabled, trigLensEnabled, undo]);

  if (activeView !== 'build' || simPhase !== 'idle') return null;

  const spec = getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId);
  const level = GAME_LEVELS.find((l) => l.id === activeLevelId) ?? GAME_LEVELS[0];
  const isSpeaking =
    voiceStatus === 'loading' || voiceStatus === 'speaking' || voiceStatus === 'fallback';

  const stressPct = activeSolve ? Math.round(activeSolve.maxStressRatio * 100) : 0;
  const isStrong = activeSolve && activeSolve.isStable && activeSolve.maxStressRatio <= 1.0;

  return (
    <>
      {/* Compact 1-line Mission Pill (yields to Tutorial bar & Freestyle bar) */}
      {activeLevelId !== 'tutorial' && !isFreestyle && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-20 hidden -translate-x-1/2 md:block">
          <div className="studio-pill pointer-events-auto flex items-center gap-2.5 rounded-full border-sky-400/35 px-3.5 py-1 text-xs">
            <span className="rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EC4899] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
              L{level.number}
            </span>
            <span className="font-bold text-stone-100">{level.title}</span>
            <span className="text-white/25">•</span>
            <KaTeXMath latex={level.trigFormulaLatex} className="text-[#FDE047]" />
            <button
              type="button"
              onClick={() => {
                stopVoice();
                void speakWithElevenLabs(level.voiceTip);
              }}
              title="Hear level tip aloud"
              className="ml-0.5 rounded-full bg-pink-500/25 p-1 text-pink-100 transition hover:bg-[#EC4899] hover:text-white"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Left Clean 3-Tool & Material Dock */}
      <aside className="studio-panel pointer-events-auto fixed top-20 left-4 z-20 flex flex-col gap-2.5 rounded-2xl p-2">
        <div className="flex flex-col gap-1">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                title={`${tool.label} (${tool.key})`}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition hover:scale-[1.03] active:scale-95 ${
                  active
                    ? tool.activeBg
                    : 'text-stone-200 hover:bg-white/10'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg ${
                    active ? 'bg-black/20' : tool.iconBg
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="hidden sm:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>

        <div className="h-px bg-white/10" />

        <div className="flex flex-col gap-1">
          {MATERIAL_ORDER.map((matId) => {
            const mat = BEAM_MATERIALS[matId];
            const active = activeMaterial === matId;
            return (
              <button
                key={matId}
                type="button"
                onClick={() => {
                  setActiveMaterial(matId);
                  if (activeTool === 'erase' || activeTool === 'move') {
                    setActiveTool('beam');
                  }
                }}
                title={`${mat.name} — ₹${mat.costPerMeter}/m`}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-bold transition hover:scale-[1.02] ${
                  active
                    ? 'bg-white/20 text-[#F4F1EA] ring-2 ring-[#2E9E78]'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/40"
                  style={{ backgroundColor: mat.swatchColor }}
                />
                <span className="hidden sm:inline">{mat.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="h-px bg-white/10" />

        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:bg-white/10 disabled:opacity-35"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            onClick={() => clearSpan(spec)}
            title="Clear bridge"
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-400 transition hover:bg-[#E05A47]/20 hover:text-[#E05A47]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </aside>

      {/* Bottom Simple Helper & Bridge Status Bar */}
      <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-20 flex justify-center">
        <div className="studio-pill pointer-events-auto flex flex-wrap items-center gap-2 rounded-full px-3.5 py-1.5">
          <button
            type="button"
            onClick={() => setTrigLensEnabled(!trigLensEnabled)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
              trigLensEnabled
                ? 'bg-gradient-to-r from-[#10B981] to-[#14B8A6] text-white shadow'
                : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            <Triangle className="h-3.5 w-3.5" />
            <span>P·B·H View</span>
          </button>

          <button
            type="button"
            onClick={() => setEquationBoxOpen(!equationBoxOpen)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
              equationBoxOpen
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#EC4899] text-white shadow'
                : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            <FunctionSquare className="h-3.5 w-3.5" />
            <span>Equation</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isSpeaking) stopVoice();
              else void speakWithElevenLabs(HOW_TO_PLAY_SCRIPT);
            }}
            title="Hear Natasha explain how to play"
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
              isSpeaking
                ? 'bg-[#F43F5E] text-white shadow'
                : 'bg-pink-500/20 text-pink-200 hover:bg-pink-500/35'
            }`}
          >
            {isSpeaking ? (
              <Square className="h-3 w-3 fill-current" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isSpeaking ? 'Stop' : 'Guide'}
            </span>
          </button>

          <div className="h-4 w-px bg-white/10" />

          <div className="flex items-center gap-0.5">
            <span className="px-1.5 text-[11px] font-medium text-stone-400">Snap</span>
            {ANGLE_SNAPS.map((opt) => {
              const active = angleSnapDeg === opt.deg;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setAngleSnapDeg(opt.deg)}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[#F4F1EA] text-[#14171C]'
                      : 'text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="h-4 w-px bg-white/10" />

          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              !activeSolve?.isStable
                ? 'bg-[#E05A47]/20 text-[#FCA5A5]'
                : isStrong
                  ? 'bg-[#2E9E78]/20 text-[#6EE7B7]'
                  : 'bg-[#D99B26]/20 text-[#FCD34D]'
            }`}
          >
            {!activeSolve?.isStable
              ? 'Needs Triangle'
              : isStrong
                ? `Safe (${stressPct}%)`
                : `Overload (${stressPct}%)`}
          </span>
        </div>
      </div>
    </>
  );
}
