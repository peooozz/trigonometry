import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Accessibility, CloudSun, KeyRound, Sliders, Sparkles, X } from 'lucide-react';
import {
  getElevenLabsApiKey,
  setElevenLabsApiKey,
  useVoiceStore,
} from '../audio/elevenLabsVoice';
import {
  QUALITY_PRESETS,
  getEffectiveTimeOfDay,
  useGraphicsStore,
} from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import type { GraphicsQuality, TimeOfDay } from '../game/types';

const QUALITY_OPTIONS: GraphicsQuality[] = ['low', 'medium', 'high', 'ultra'];
const TIME_OPTIONS: { id: TimeOfDay | 'world-default'; label: string }[] = [
  { id: 'world-default', label: 'Auto' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'day', label: 'Day' },
  { id: 'golden', label: 'Golden' },
  { id: 'night', label: 'Night' },
];

export function SettingsPopover() {
  const settingsOpen = useNavigationStore((s) => s.settingsOpen);
  const setSettingsOpen = useNavigationStore((s) => s.setSettingsOpen);
  const largeText = useNavigationStore((s) => s.largeText);
  const setLargeText = useNavigationStore((s) => s.setLargeText);
  const colorBlindSafe = useNavigationStore((s) => s.colorBlindSafe);
  const setColorBlindSafe = useNavigationStore((s) => s.setColorBlindSafe);

  const quality = useGraphicsStore((s) => s.quality);
  const setQuality = useGraphicsStore((s) => s.setQuality);
  const worldId = useGraphicsStore((s) => s.worldId);
  const timeOfDayOverride = useGraphicsStore((s) => s.timeOfDayOverride);
  const setTimeOfDayOverride = useGraphicsStore((s) => s.setTimeOfDayOverride);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const setPreviewGapWidth = useGraphicsStore((s) => s.setPreviewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);
  const setPreviewRightOffsetY = useGraphicsStore((s) => s.setPreviewRightOffsetY);

  const [apiKeyInput, setApiKeyInput] = useState(() => getElevenLabsApiKey());
  const [keySaved, setKeySaved] = useState(false);

  const speechSpeed = useVoiceStore((s) => s.speechSpeed);
  const setSpeechSpeed = useVoiceStore((s) => s.setSpeechSpeed);

  const effectiveTime = getEffectiveTimeOfDay(worldId, timeOfDayOverride);

  const saveVoiceKey = () => {
    setElevenLabsApiKey(apiKeyInput);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 1800);
  };

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.78 }}
          className="playful-card pointer-events-auto fixed top-16 right-4 z-40 max-h-[82vh] w-80 overflow-y-auto rounded-3xl border-[#38BDF8]/30 p-4 text-[#F4F1EA]"
        >
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-stone-300">
          <Sliders className="h-3.5 w-3.5 text-[#D99B26]" />
          Studio Settings
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="rounded-lg p-1 text-stone-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4">
        {/* Graphics Quality */}
        <div>
          <div className="mb-1.5 text-[11px] font-medium text-stone-400">Graphics</div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/30 p-1">
            {QUALITY_OPTIONS.map((q) => {
              const active = q === quality;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`rounded-lg py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[#F4F1EA] text-[#14171C] shadow-sm'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {QUALITY_PRESETS[q].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sky & Time of Day */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-stone-400">
            <span className="flex items-center gap-1">
              <CloudSun className="h-3.5 w-3.5 text-[#D99B26]" />
              Atmosphere
            </span>
            <span className="capitalize text-stone-300">{effectiveTime}</span>
          </div>
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-black/30 p-1">
            {TIME_OPTIONS.map((opt) => {
              const active = opt.id === timeOfDayOverride;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeOfDayOverride(opt.id)}
                  className={`rounded-lg py-1.5 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[#D99B26] font-semibold text-[#14171C]'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Canyon Span Geometry */}
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-stone-400">Gap Width</span>
              <span className="font-mono font-semibold text-[#F4F1EA]">
                {previewGapWidth} m
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={42}
              step={2}
              value={previewGapWidth}
              onChange={(e) => setPreviewGapWidth(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#D99B26]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="text-stone-400">Bank Elevation Δh</span>
              <span className="font-mono font-semibold text-[#F4F1EA]">
                {previewRightOffsetY > 0 ? `+${previewRightOffsetY}` : previewRightOffsetY} m
              </span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.5}
              value={previewRightOffsetY}
              onChange={(e) => setPreviewRightOffsetY(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#2E9E78]"
            />
          </div>
        </div>

        {/* Voice Teacher & Pace + ElevenLabs API Key */}
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-stone-400">
            <span className="flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-[#F472B6]" />
              Voice Teacher & Key
            </span>
            {keySaved && <span className="font-semibold text-[#6EE7B7]">Saved!</span>}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-pink-400/30 bg-gradient-to-r from-pink-500/15 to-amber-500/15 px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-pink-100">
              <Sparkles className="h-3.5 w-3.5 text-[#FCD34D]" />
              Natasha · Warm Indian Teacher
            </span>
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#FCD34D]">
              Locked
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/35 p-1">
            {[
              { speed: 0.78, label: 'Slow 0.78×' },
              { speed: 0.86, label: 'Calm 0.86×' },
              { speed: 0.98, label: 'Normal' },
            ].map((opt) => {
              const active = Math.abs(speechSpeed - opt.speed) < 0.03;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSpeechSpeed(opt.speed)}
                  className={`rounded-lg py-1 text-[10px] font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#EC4899] text-white shadow'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Optional custom sk_..."
              className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-stone-200 focus:border-[#D99B26] focus:outline-none"
            />
            <button
              type="button"
              onClick={saveVoiceKey}
              className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/25"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setElevenLabsApiKey('');
                setApiKeyInput(getElevenLabsApiKey());
                setKeySaved(true);
                setTimeout(() => setKeySaved(false), 1800);
              }}
              title="Use default project key"
              className="shrink-0 rounded-lg bg-white/5 px-2 py-1.5 text-[10px] text-stone-400 hover:bg-white/15 hover:text-white"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Accessibility */}
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-400">
            <Accessibility className="h-3.5 w-3.5 text-[#2E9E78]" />
            Accessibility
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-300">Large Labels</span>
            <button
              type="button"
              onClick={() => setLargeText(!largeText)}
              className={`h-5 w-9 rounded-full p-0.5 transition ${
                largeText ? 'bg-[#2E9E78]' : 'bg-white/15'
              }`}
            >
              <div
                className={`h-4 w-4 rounded-full bg-white transition-transform ${
                  largeText ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-300">Color-Blind Palette</span>
            <button
              type="button"
              onClick={() => setColorBlindSafe(!colorBlindSafe)}
              className={`h-5 w-9 rounded-full p-0.5 transition ${
                colorBlindSafe ? 'bg-[#3B7DD8]' : 'bg-white/15'
              }`}
            >
              <div
                className={`h-4 w-4 rounded-full bg-white transition-transform ${
                  colorBlindSafe ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
