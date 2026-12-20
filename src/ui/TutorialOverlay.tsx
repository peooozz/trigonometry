import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, GraduationCap, Play, Sparkles } from 'lucide-react';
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

  const spec = useMemo(
    () => getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId),
    [previewGapWidth, previewRightOffsetY, worldId]
  );

  const hasDeck = useMemo(
    () => Boolean(findDeckPath(joints, beams, spec)),
    [joints, beams, spec]
  );

  if (activeView !== 'build' || activeLevelId !== 'tutorial' || simPhase !== 'idle') {
    return null;
  }

  const isTriangulated = hasDeck && Boolean(activeSolve?.isStable);
  const step1Done = hasDeck;
  const step2Done = isTriangulated;
  const step3Done = step2Done && (hasMovedJointInSession || step3DoneManual);

  const currentStep = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4;

  const autoDrawRoad = () => {
    const midId = addOrGetJoint(0, 0);
    addBeamBetween('anchor-left', midId);
    addBeamBetween(midId, 'anchor-right');
  };

  const autoAddTriangle = () => {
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

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="pointer-events-auto fixed top-16 left-1/2 z-20 w-[520px] max-w-[92vw] -translate-x-1/2"
    >
      <div className="studio-panel rounded-2xl px-4 py-3 text-xs text-[#F4F1EA]">
        {/* Header + 4 Step Pills */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            <GraduationCap className="h-4 w-4 text-[#D99B26]" />
            <span>Tutorial · Step {currentStep}/4</span>
          </div>

          <div className="flex items-center gap-1">
            {[
              { num: 1, label: 'Road', done: step1Done },
              { num: 2, label: 'Triangle', done: step2Done },
              { num: 3, label: 'Drag θ', done: step3Done },
              { num: 4, label: 'Drive', done: false },
            ].map((s) => (
              <span
                key={s.num}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  s.done
                    ? 'bg-[#2E9E78]/25 text-[#6EE7B7]'
                    : s.num === currentStep
                      ? 'bg-[#D99B26]/25 text-[#FCD34D] ring-1 ring-[#D99B26]/50'
                      : 'bg-white/5 text-stone-400'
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
              <p className="flex-1 text-stone-300">
                Draw a road from left cliff → center → right cliff (or type a trig formula in the Equation Box on the right!).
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
              <p className="flex-1 text-stone-300">
                Flat beams collapse! Connect beams up to `(0, 4.5)` to make triangles — or click Eye in Equation Box!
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
              <p className="flex-1 text-stone-300">
                Pick <strong className="text-white">Drag</strong> and move the peak up/down to watch angle θ & stress change!
              </p>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTool('move')}
                  className="rounded-xl bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
                >
                  Pick Drag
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
              <p className="flex-1 text-stone-300">
                Ready! Click <strong className="text-[#6EE7B7]">Drive!</strong> to send the Car across your triangle bridge.
              </p>
              <button
                type="button"
                onClick={() => openPredictOrStart(joints, beams, spec, false)}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2E9E78] px-3.5 py-1.5 font-bold text-white hover:bg-[#35B288]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Drive Car</span>
              </button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
