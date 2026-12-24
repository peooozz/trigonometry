import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, GraduationCap, Play, Sparkles, Square, Volume2 } from 'lucide-react';
import {
  HOW_TO_PLAY_SCRIPT,
  narrateIfEnabled,
  speakWithElevenLabs,
  stopVoice,
  useVoiceStore,
} from '../audio/elevenLabsVoice';
import { soundEngine } from '../audio/soundEngine';
import { findDeckPath } from '../game/TrussSolver';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';

export function TutorialOverlay() {
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);
  const activeSolve = useSimulationStore((s) => s.activeSolve);
  const openPredictOrStart = useSimulationStore((s) => s.openPredictOrStart);

  const activeLevelId = useBridgeStore((s) => s.activeLevelId);
  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const hasMovedJointInSession = useBridgeStore((s) => s.hasMovedJointInSession);
  const addOrGetJoint = useBridgeStore((s) => s.addOrGetJoint);
  const addBeamBetween = useBridgeStore((s) => s.addBeamBetween);
  const addTriangleOnBeam = useBridgeStore((s) => s.addTriangleOnBeam);
  const setActiveTool = useBridgeStore((s) => s.setActiveTool);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const [step3DoneManual, setStep3DoneManual] = useState(false);
  const voiceStatus = useVoiceStore((s) => s.status);
  const isSpeaking =
    voiceStatus === 'loading' || voiceStatus === 'speaking' || voiceStatus === 'fallback';

  const spec = useMemo(
    () => getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId),
    [previewGapWidth, previewRightOffsetY, worldId]
  );

  const hasDeck = useMemo(
    () => Boolean(findDeckPath(joints, beams, spec)),
    [joints, beams, spec]
  );

  const isTriangulated = hasDeck && Boolean(activeSolve?.isStable);
  const step1Done = hasDeck;
  const step2Done = isTriangulated;
  const step3Done = step2Done && (hasMovedJointInSession || step3DoneManual);

  const currentStep = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4;
  const lastNarratedStep = useRef<number>(0);

  useEffect(() => {
    if (activeView !== 'build' || activeLevelId !== 'tutorial' || simPhase !== 'idle') {
      lastNarratedStep.current = 0;
      return;
    }
    if (lastNarratedStep.current === currentStep) return;
    lastNarratedStep.current = currentStep;

    if (currentStep === 2) {
      narrateIfEnabled(
        'Great road! Now add a triangle above it, or drag 4, sin, and 180 into the Equation Box!'
      );
    } else if (currentStep === 3) {
      narrateIfEnabled(
        'Nice triangle! Pick Drag to pull the top peak up or down and watch angle theta change.'
      );
    } else if (currentStep === 4) {
      narrateIfEnabled('Your bridge is super strong! Hit Drive Car to test it!');
    }
  }, [activeView, activeLevelId, simPhase, currentStep]);

  const isOpen = activeView === 'build' && activeLevelId === 'tutorial' && simPhase === 'idle';

  const autoDrawRoad = () => {
    soundEngine.playDrop();
    const midId = addOrGetJoint(0, 0);
    addBeamBetween('anchor-left', midId);
    addBeamBetween(midId, 'anchor-right');
  };

  const autoAddTriangle = () => {
    soundEngine.playDrop();
    const firstBeam = beams.find((b) => b.isDeck);
    if (firstBeam) {
      const midJoint = joints.find((j) => Math.abs(j.x) < 1 && !j.isAnchor);
      if (midJoint) {
        const peakId = addOrGetJoint(0, 4.5);
        addBeamBetween('anchor-left', peakId);
        addBeamBetween('anchor-right', peakId);
        addBeamBetween(midJoint.id, peakId);
      } else {
        addTriangleOnBeam(firstBeam.id, 45, spec);
      }
    }
  };

  const speakCurrentStep = () => {
    if (isSpeaking) {
      stopVoice();
      return;
    }
    if (currentStep === 1) {
      void speakWithElevenLabs(
        'Step 1: Draw a flat road deck from the left cliff anchor, to the center, and then to the right cliff anchor — or click Draw Road right above!'
      );
    } else if (currentStep === 2) {
      void speakWithElevenLabs(
        'Step 2: Flat beams collapse! Connect beams up to the center peak at 0 comma 4.5 to build triangles, or fill in the Equation Box on the right.'
      );
    } else if (currentStep === 3) {
      void speakWithElevenLabs(
        'Step 3: Pick the Drag tool and pull the top peak up or down to see how angle theta and beam forces change!'
      );
    } else {
      void speakWithElevenLabs(
        'Step 4: Your triangle bridge is strong! Click Drive Car now to test it across the gap.'
      );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28, mass: 0.8 }}
          className="pointer-events-auto fixed top-16 left-1/2 z-20 w-[560px] max-w-[94vw] -translate-x-1/2"
        >
          <div className="playful-card rounded-3xl border-[#38BDF8]/35 px-4 py-3 text-xs text-[#F4F1EA]">
            {/* Header + 4 Step Pills + Voice Controls */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#EC4899] text-white shadow">
                  <GraduationCap className="h-3.5 w-3.5" />
                </span>
                <span>Tutorial · {currentStep}/4</span>
                <button
                  type="button"
                  onClick={speakCurrentStep}
                  title="Hear this step explained aloud"
                  className={`candy-btn inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${
                    isSpeaking
                      ? 'border-rose-700 bg-[#F43F5E] text-white'
                      : 'border-pink-400/40 bg-pink-500/20 text-pink-100 hover:bg-pink-500/35'
                  }`}
                >
                  {isSpeaking ? (
                    <Square className="h-2.5 w-2.5 fill-current" />
                  ) : (
                    <Volume2 className="h-3 w-3" />
                  )}
                  <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void speakWithElevenLabs(HOW_TO_PLAY_SCRIPT)}
                  title="Hear full 4-step guide"
                  className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-semibold text-stone-100 hover:bg-white/25"
                >
                  <span>Guide</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                {[
                  { num: 1, label: 'Road', done: step1Done },
                  { num: 2, label: 'Triangle', done: step2Done },
                  { num: 3, label: 'Angle θ', done: step3Done },
                  { num: 4, label: 'Drive', done: false },
                ].map((s) => (
                  <span
                    key={s.num}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      s.done
                        ? 'bg-emerald-500/25 text-[#6EE7B7]'
                        : s.num === currentStep
                          ? 'bg-gradient-to-r from-[#F59E0B] to-[#EC4899] text-white shadow'
                          : 'bg-white/8 text-stone-400'
                    }`}
                  >
                    {s.done && <CheckCircle2 className="h-3 w-3" />}
                    {s.num}. {s.label}
                  </span>
                ))}
              </div>
            </div>

        {/* Active Step Instruction + Quick Helper */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/35 px-3 py-2">
          {currentStep === 1 && (
            <>
              <p className="flex-1 text-stone-200">
                Draw a road across the cliffs.
              </p>
              <button
                type="button"
                onClick={autoDrawRoad}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#F4F1EA] px-3 py-1.5 font-bold text-[#14171C] hover:bg-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D99B26]" />
                <span>Draw Road</span>
              </button>
            </>
          )}

          {currentStep === 2 && (
            <>
              <p className="flex-1 text-stone-200">
                Add triangles or fill Equation tiles.
              </p>
              <button
                type="button"
                onClick={autoAddTriangle}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#F4F1EA] px-3 py-1.5 font-bold text-[#14171C] hover:bg-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D99B26]" />
                <span>Add Triangle</span>
              </button>
            </>
          )}

          {currentStep === 3 && (
            <>
              <p className="flex-1 text-stone-200">
                Drag peak to adjust θ.
              </p>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTool('move')}
                  className="rounded-xl bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                >
                  Drag
                </button>
                <button
                  type="button"
                  onClick={() => setStep3DoneManual(true)}
                  className="flex items-center gap-1 rounded-xl bg-[#F4F1EA] px-2.5 py-1.5 font-bold text-[#14171C] hover:bg-white"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}

          {currentStep === 4 && (
            <>
              <p className="flex-1 text-stone-200">
                Ready — test the bridge!
              </p>
              <button
                type="button"
                onClick={() => openPredictOrStart(joints, beams, spec, false)}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2E9E78] px-3.5 py-1.5 font-bold text-white hover:bg-[#35B288]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Drive</span>
              </button>
            </>
          )}
        </div>
      </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
