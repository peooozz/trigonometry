import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Triangle, X } from 'lucide-react';
import { BEAM_MATERIALS, MATERIAL_ORDER } from '../game/materials';
import { useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec, useGraphicsStore } from '../store/graphicsStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { computeBeamTrig, polarToCartesian } from '../utils/trigHelpers';
import { KaTeXMath } from './KaTeXMath';

const QUICK_ANGLES = [30, 45, 60, 90, 120, 135, 150];

export function BeamInspector() {
  const activeView = useNavigationStore((s) => s.activeView);
  const largeText = useNavigationStore((s) => s.largeText);

  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const selectedBeamId = useBridgeStore((s) => s.selectedBeamId);
  const selectedJointId = useBridgeStore((s) => s.selectedJointId);
  const beamOriginJointId = useBridgeStore((s) => s.beamOriginJointId);
  const hoverPoint = useBridgeStore((s) => s.hoverPoint);

  const selectBeam = useBridgeStore((s) => s.selectBeam);
  const selectJoint = useBridgeStore((s) => s.selectJoint);
  const updateBeamMaterial = useBridgeStore((s) => s.updateBeamMaterial);
  const toggleBeamDeck = useBridgeStore((s) => s.toggleBeamDeck);
  const removeBeam = useBridgeStore((s) => s.removeBeam);
  const removeJoint = useBridgeStore((s) => s.removeJoint);
  const addBeamFromPolar = useBridgeStore((s) => s.addBeamFromPolar);
  const addTriangleOnBeam = useBridgeStore((s) => s.addTriangleOnBeam);

  const worldId = useGraphicsStore((s) => s.worldId);
  const previewGapWidth = useGraphicsStore((s) => s.previewGapWidth);
  const previewRightOffsetY = useGraphicsStore((s) => s.previewRightOffsetY);

  const simPhase = useSimulationStore((s) => s.simPhase);
  const activeSolve = useSimulationStore((s) => s.activeSolve);

  const [polarLength, setPolarLength] = useState(5.0);
  const [polarAngle, setPolarAngle] = useState(45);

  const jointMap = useMemo(() => new Map(joints.map((j) => [j.id, j])), [joints]);

  if (activeView !== 'build' || simPhase !== 'idle') return null;

  const originJoint = beamOriginJointId ? jointMap.get(beamOriginJointId) : null;
  const isLivePreview = Boolean(originJoint && hoverPoint);

  const selectedBeam =
    !isLivePreview && selectedBeamId
      ? beams.find((b) => b.id === selectedBeamId) ?? null
      : null;

  const selectedJoint =
    !isLivePreview && !selectedBeam && selectedJointId
      ? jointMap.get(selectedJointId) ?? null
      : null;

  if (!isLivePreview && !selectedBeam && !selectedJoint) return null;

  const spec = getActiveTerrainSpec(previewGapWidth, previewRightOffsetY, worldId);

  if (selectedJoint) {
    const endPreview = polarToCartesian(selectedJoint.x, selectedJoint.y, polarLength, polarAngle);
    const dx = endPreview.x - selectedJoint.x;
    const dy = endPreview.y - selectedJoint.y;

    return (
      <motion.aside
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        className={`studio-panel pointer-events-auto fixed top-20 right-4 z-20 w-72 rounded-2xl p-4 ${
          largeText ? 'text-sm' : 'text-xs'
        }`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <div>
            <div className="font-bold text-[#F4F1EA]">
              {selectedJoint.isAnchor ? 'Cliff Anchor' : 'Joint Node'}
            </div>
            <div className="font-mono text-[11px] text-stone-400">
              x = {selectedJoint.x.toFixed(1)}m, y = {selectedJoint.y.toFixed(1)}m
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!selectedJoint.isAnchor && (
              <button
                type="button"
                onClick={() => removeJoint(selectedJoint.id)}
                title="Remove joint"
                className="rounded-lg p-1.5 text-stone-400 hover:bg-[#E05A47]/20 hover:text-[#E05A47]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => selectJoint(null)}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#D99B26]">
            Build with H & Angle θ
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-stone-400">Hypotenuse (H)</span>
              <span className="font-semibold text-[#F4F1EA]">{polarLength.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={1.5}
              max={12}
              step={0.5}
              value={polarLength}
              onChange={(e) => setPolarLength(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#3B7DD8]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between font-mono text-[11px]">
              <span className="text-stone-400">Angle θ</span>
              <span className="font-semibold text-[#D99B26]">{polarAngle}°</span>
            </div>
            <input
              type="range"
              min={-90}
              max={180}
              step={5}
              value={polarAngle}
              onChange={(e) => setPolarAngle(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#D99B26]"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {QUICK_ANGLES.map((ang) => (
                <button
                  key={ang}
                  type="button"
                  onClick={() => setPolarAngle(ang)}
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] transition ${
                    polarAngle === ang
                      ? 'bg-[#D99B26] font-bold text-[#14171C]'
                      : 'bg-white/5 text-stone-300 hover:bg-white/15'
                  }`}
                >
                  {ang}°
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-black/30 p-2.5 font-mono text-[11px] leading-relaxed">
            <div className="text-[#2E9E78]">Base B = H·cos θ = {dx.toFixed(2)} m</div>
            <div className="text-[#E07B39]">Perp P = H·sin θ = {dy.toFixed(2)} m</div>
          </div>

          <button
            type="button"
            onClick={() => addBeamFromPolar(selectedJoint.id, polarLength, polarAngle, spec)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F4F1EA] py-2 text-xs font-bold text-[#14171C] transition hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Place Beam</span>
          </button>
        </div>
      </motion.aside>
    );
  }

  let p1 = { x: 0, y: 0 };
  let p2 = { x: 0, y: 0 };
  if (isLivePreview && originJoint && hoverPoint) {
    p1 = originJoint;
    p2 = hoverPoint;
  } else if (selectedBeam) {
    const a = jointMap.get(selectedBeam.startJointId);
    const b = jointMap.get(selectedBeam.endJointId);
    if (!a || !b) return null;
    p1 = a;
    p2 = b;
  }

  const trig = computeBeamTrig(p1.x, p1.y, p2.x, p2.y);
  const beamMat = selectedBeam ? BEAM_MATERIALS[selectedBeam.material] : null;
  const beamCost =
    beamMat && selectedBeam
      ? Math.round(trig.length * beamMat.costPerMeter * (selectedBeam.isDeck ? 1.25 : 1))
      : null;
  const beamSolve = selectedBeam ? activeSolve?.beams[selectedBeam.id] ?? null : null;

  return (
    <motion.aside
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      className={`studio-panel pointer-events-auto fixed top-20 right-4 z-20 w-72 rounded-2xl p-4 ${
        largeText ? 'text-sm' : 'text-xs'
      }`}
    >
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
        <div className="font-bold text-[#F4F1EA]">
          {isLivePreview ? 'Drawing Beam' : beamMat?.name}
        </div>
        {selectedBeam && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => removeBeam(selectedBeam.id)}
              title="Delete beam"
              className="rounded-lg p-1.5 text-stone-400 hover:bg-[#E05A47]/20 hover:text-[#E05A47]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => selectBeam(null)}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Primary Metrics */}
      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-black/30 p-2 text-center">
          <div className="text-[10px] text-stone-400">Hyp (H)</div>
          <div className="font-mono font-bold text-[#60A5FA]">{trig.length.toFixed(2)}m</div>
        </div>
        <div className="rounded-xl bg-black/30 p-2 text-center">
          <div className="text-[10px] text-stone-400">Angle θ</div>
          <div className="font-mono font-bold text-[#D99B26]">
            {trig.acuteAngleDeg.toFixed(1)}°
          </div>
        </div>
        <div className="rounded-xl bg-black/30 p-2 text-center">
          <div className="text-[10px] text-stone-400">Cost</div>
          <div className="font-mono font-bold text-[#F4F1EA]">
            {beamCost !== null ? `₹${beamCost}` : '—'}
          </div>
        </div>
      </div>

      {/* Class 9–12 NCERT P, B, H Formulas */}
      <div className="space-y-2 rounded-xl bg-black/30 p-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-[#E07B39]">Perp (P)</span>
          <KaTeXMath
            latex={`\\sin\\theta = \\frac{P}{H} = \\frac{${trig.opposite.toFixed(1)}}{${trig.length.toFixed(1)}} = ${trig.sinTheta.toFixed(2)}`}
            className="text-stone-200"
          />
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-[#2E9E78]">Base (B)</span>
          <KaTeXMath
            latex={`\\cos\\theta = \\frac{B}{H} = \\frac{${trig.adjacent.toFixed(1)}}{${trig.length.toFixed(1)}} = ${trig.cosTheta.toFixed(2)}`}
            className="text-stone-200"
          />
        </div>
        {trig.tanTheta !== null && (
          <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[11px]">
            <span className="font-medium text-[#D99B26]">Ratio P/B</span>
            <KaTeXMath
              latex={`\\tan\\theta = ${trig.tanTheta.toFixed(2)}`}
              className="text-stone-200"
            />
          </div>
        )}
      </div>

      {/* Live Load Meter */}
      {beamSolve && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 font-mono text-[11px]">
          <span
            className={
              beamSolve.isSlack
                ? 'text-stone-400'
                : beamSolve.axialForceKN >= 0
                  ? 'font-semibold text-[#2E9E78]'
                  : 'font-semibold text-[#E07B39]'
            }
          >
            {beamSolve.isSlack
              ? 'Slack'
              : beamSolve.axialForceKN >= 0
                ? 'Pull (T)'
                : 'Push (C)'}{' '}
            {Math.abs(beamSolve.axialForceKN).toFixed(1)} kN
          </span>
          <span
            className={
              beamSolve.stressRatio > 1
                ? 'font-bold text-[#E03E36]'
                : beamSolve.stressRatio > 0.75
                  ? 'font-semibold text-[#D99B26]'
                  : 'text-stone-300'
            }
          >
            {Math.round(beamSolve.stressRatio * 100)}% load
          </span>
        </div>
      )}

      {/* Easy 1-Click Triangle Builder for horizontal deck beams */}
      {selectedBeam && trig.acuteAngleDeg < 20 && (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-black/25 p-2.5">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#D99B26]">
            <Triangle className="h-3 w-3" />
            Add Triangle Above
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[30, 45, 60].map((ang) => (
              <button
                key={ang}
                type="button"
                onClick={() => addTriangleOnBeam(selectedBeam.id, ang, spec)}
                className="rounded-lg bg-white/10 py-1 font-mono text-[11px] font-bold text-[#F4F1EA] transition hover:bg-[#D99B26] hover:text-[#14171C]"
              >
                {ang}° Peak
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Material & Deck toggles */}
      {selectedBeam && (
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
          <div className="grid grid-cols-3 gap-1">
            {MATERIAL_ORDER.map((mId) => {
              const m = BEAM_MATERIALS[mId];
              const active = selectedBeam.material === mId;
              return (
                <button
                  key={mId}
                  type="button"
                  onClick={() => updateBeamMaterial(selectedBeam.id, mId)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[#F4F1EA] text-[#14171C]'
                      : 'bg-white/5 text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => toggleBeamDeck(selectedBeam.id)}
            className={`w-full rounded-lg py-1.5 text-[11px] font-semibold transition ${
              selectedBeam.isDeck
                ? 'bg-[#D99B26]/25 text-[#F5D08A] ring-1 ring-[#D99B26]/40'
                : 'bg-white/5 text-stone-400 hover:bg-white/10 hover:text-stone-200'
            }`}
          >
            {selectedBeam.isDeck ? 'Road Surface: On' : 'Make Road Surface'}
          </button>
        </div>
      )}
    </motion.aside>
  );
}
