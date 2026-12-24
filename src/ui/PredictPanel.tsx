import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, HelpCircle, Play, Volume2, X, XCircle } from 'lucide-react';
import { narrateIfEnabled, speakWithElevenLabs } from '../audio/elevenLabsVoice';
import { soundEngine } from '../audio/soundEngine';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useSimulationStore } from '../store/simulationStore';
import { KaTeXMath } from './KaTeXMath';

export function PredictPanel() {
  const simPhase = useSimulationStore((s) => s.simPhase);
  const predictQuestion = useSimulationStore((s) => s.predictQuestion);
  const predictionCorrect = useSimulationStore((s) => s.predictionCorrect);
  const submitPrediction = useSimulationStore((s) => s.submitPrediction);
  const startDriveNow = useSimulationStore((s) => s.startDriveNow);
  const stopAndReturnToBuild = useSimulationStore((s) => s.stopAndReturnToBuild);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const [showHint, setShowHint] = useState(false);

  if (simPhase !== 'predict' || !predictQuestion) return null;

  const spec = getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId);
  const answered = predictionCorrect !== null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="studio-panel w-full max-w-md rounded-3xl p-6 text-[#F4F1EA]"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-full bg-[#D99B26]/20 px-3 py-1 text-[11px] font-bold tracking-wide uppercase text-[#D99B26]">
            Predict
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void speakWithElevenLabs(predictQuestion.prompt)}
              title="Read question aloud"
              className="flex items-center gap-1 rounded-full bg-pink-500/20 px-2.5 py-1 text-[11px] font-bold text-pink-200 hover:bg-pink-500/30"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Read</span>
            </button>
            <button
              type="button"
              onClick={stopAndReturnToBuild}
              className="rounded-full p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="text-sm font-medium leading-relaxed text-[#F4F1EA]">
          {predictQuestion.prompt}
        </p>

        <div className="my-4 rounded-2xl bg-black/35 p-3 text-center">
          <KaTeXMath latex={predictQuestion.latex} className="text-base text-[#F4F1EA]" />
        </div>

        {/* 3 Bouncy Tap Choices */}
        <div className="grid grid-cols-3 gap-2">
          {predictQuestion.choices.map((val) => {
            const isCorrectChoice = Math.abs(val - predictQuestion.correctValue) <= 0.6;
            return (
              <motion.button
                key={val}
                whileHover={answered ? undefined : { scale: 1.05, y: -2 }}
                whileTap={answered ? undefined : { scale: 0.94 }}
                type="button"
                disabled={answered}
                onClick={() => {
                  soundEngine.playPop(660);
                  submitPrediction(val);
                  if (isCorrectChoice) {
                    narrateIfEnabled('Spot on! You unlocked a bonus star! Let us drive!');
                  } else {
                    narrateIfEnabled(
                      `Good try! The answer is ${predictQuestion.correctValue} ${predictQuestion.unit}. Let us watch the bridge test!`
                    );
                  }
                }}
                className={`rounded-xl border border-b-2 py-2.5 font-mono text-sm font-bold transition ${
                  !answered
                    ? 'border-white/20 bg-white/10 text-[#F4F1EA] hover:border-[#D99B26] hover:bg-white/15'
                    : isCorrectChoice
                      ? 'border-[#2E9E78] bg-[#2E9E78]/25 text-[#6EE7B7]'
                      : 'border-white/10 bg-black/25 text-stone-500'
                }`}
              >
                {val} {predictQuestion.unit}
              </motion.button>
            );
          })}
        </div>

        {/* Hint */}
        {!answered && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowHint(!showHint)}
              className="flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-[#D99B26]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{showHint ? 'Hide Hint' : 'Need a Hint?'}</span>
            </button>
            {showHint && (
              <p className="mt-1.5 rounded-xl bg-black/30 px-3 py-2 text-xs text-stone-300">
                {predictQuestion.hint}
              </p>
            )}
          </div>
        )}

        {/* Answer Feedback */}
        {answered && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${
              predictionCorrect
                ? 'bg-[#2E9E78]/20 text-[#6EE7B7]'
                : 'bg-[#E05A47]/20 text-[#FCA5A5]'
            }`}
          >
            {predictionCorrect ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>
              {predictionCorrect
                ? 'Correct! +1 Bonus Star'
                : `Answer: ${predictQuestion.correctValue} ${predictQuestion.unit}`}
            </span>
          </div>
        )}

        {/* Drive Actions */}
        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => startDriveNow(spec)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold transition ${
              answered
                ? 'bg-[#2E9E78] text-white hover:bg-[#35B288]'
                : 'bg-white/10 text-stone-300 hover:bg-white/15 hover:text-white'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{answered ? 'Drive!' : 'Skip'}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
