import { create } from 'zustand';
import { soundEngine } from '../audio/soundEngine';
import { BEAM_MATERIALS } from '../game/materials';
import type { TrussSolveResult } from '../game/TrussSolver';
import { solveTruss } from '../game/TrussSolver';
import type { BeamData, JointData, TerrainSpec } from '../game/types';
import type { VehicleType } from '../game/vehicles';
import { VEHICLES } from '../game/vehicles';
import { degToRad } from '../utils/trigHelpers';
import { useBridgeStore } from './bridgeStore';
import { useProgressStore } from './progressStore';

export type SimPhase = 'idle' | 'predict' | 'driving' | 'collapsed' | 'passed';

export interface PredictQuestion {
  prompt: string;
  latex: string;
  correctValue: number;
  unit: string;
  choices: number[];
  hint: string;
  concept: 'sin' | 'cos' | 'tan' | 'cable';
}

export interface FailedBeamDetail {
  beamId: string;
  materialName: string;
  axialForceKN: number;
  capacityKN: number;
  angleDeg: number;
  sinTheta: number;
  cosTheta: number;
  isCompression: boolean;
}

export interface StarBreakdown {
  safety: boolean;
  cost: boolean;
  prediction: boolean;
  total: number;
}

interface SimulationState {
  simPhase: SimPhase;
  vehicleType: VehicleType;
  vehicleX: number;
  vehicleY: number;
  vehiclePitchRad: number;
  showStressInBuild: boolean;
  showForceArrows: boolean;
  soundMuted: boolean;
  activeSolve: TrussSolveResult | null;
  brokenBeamIds: string[];
  collapseReason: string | null;
  failedBeamDetail: FailedBeamDetail | null;
  predictQuestion: PredictQuestion | null;
  predictionCorrect: boolean | null;
  stars: StarBreakdown | null;
  testRunId: number;

  setVehicleType: (type: VehicleType) => void;
  setShowStressInBuild: (show: boolean) => void;
  setShowForceArrows: (show: boolean) => void;
  toggleMute: () => void;
  updateVehiclePose: (x: number, y: number, pitchRad: number) => void;
  setActiveSolve: (solve: TrussSolveResult | null) => void;

  openPredictOrStart: (
    joints: JointData[],
    beams: BeamData[],
    spec: TerrainSpec,
    skipPredict?: boolean
  ) => void;
  submitPrediction: (chosenValue: number) => void;
  startDriveNow: (spec: TerrainSpec) => void;
  triggerCollapse: (
    reason: string,
    failedBeamIds: string[],
    failedDetail: FailedBeamDetail | null
  ) => void;
  triggerPass: (cost: number, budgetLimit: number) => void;
  stopAndReturnToBuild: () => void;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Generates a real trigonometric prediction question directly from the student's current bridge!
 */
export function buildPredictQuestion(
  joints: JointData[],
  beams: BeamData[],
  spec: TerrainSpec,
  vehicleType: VehicleType,
  levelId = 'level-1'
): PredictQuestion {
  // Keep Tutorial and Basic levels (L1-L3) crisp & friendly with exact textbook values
  if (levelId === 'tutorial' || levelId === 'level-1') {
    return {
      prompt: 'A bridge beam has length H = 10 m at θ = 30° (sin 30° = 0.5). What is its height P?',
      latex: 'P = 10 \\times \\sin(30^\\circ)',
      correctValue: 5,
      unit: 'm',
      choices: [5, 8.7, 10],
      hint: 'Height P = H × sin(30°) = 10 × 0.5.',
      concept: 'sin',
    };
  }
  if (levelId === 'level-2') {
    return {
      prompt: 'If Base B = 6 m and angle θ = 45° (tan 45° = 1), how tall is the peak P?',
      latex: 'P = 6 \\times \\tan(45^\\circ)',
      correctValue: 6,
      unit: 'm',
      choices: [3, 6, 12],
      hint: 'Since tan(45°) = P / B = 1, P equals B!',
      concept: 'tan',
    };
  }
  if (levelId === 'level-3') {
    return {
      prompt: 'A 12 m beam leans at 60° (cos 60° = 0.5). What is its horizontal Base B?',
      latex: 'B = 12 \\times \\cos(60^\\circ)',
      correctValue: 6,
      unit: 'm',
      choices: [6, 10.4, 12],
      hint: 'Base B = H × cos(60°) = 12 × 0.5.',
      concept: 'cos',
    };
  }

  const vehicle = VEHICLES[vehicleType];
  const solve = solveTruss(joints, beams, spec, {
    x: 0,
    weightKN: vehicle.weightKN,
  });

  // Prefer an angled diagonal member with non-trivial force
  const angledBeams = Object.values(solve.beams).filter(
    (b) => b.angleDeg >= 15 && b.angleDeg <= 75 && Math.abs(b.axialForceKN) >= 3
  );

  if (angledBeams.length > 0) {
    const sample = angledBeams.sort((a, b) => Math.abs(b.axialForceKN) - Math.abs(a.axialForceKN))[0];
    const absF = Math.round(Math.abs(sample.axialForceKN));
    const theta = Math.round(sample.angleDeg);
    const askSin = absF % 2 === 0;

    if (askSin) {
      const ans = round1(absF * Math.sin(degToRad(theta)));
      const wrong1 = round1(absF * Math.cos(degToRad(theta)));
      const wrong2 = round1(absF * Math.tan(degToRad(theta)));
      const choices = Array.from(
        new Set([ans, wrong1 !== ans ? wrong1 : round1(ans + 4.5), wrong2 !== ans ? wrong2 : round1(Math.max(1, ans - 3.5))])
      ).sort((a, b) => a - b);

      return {
        prompt: `Beam at θ = ${theta}° carries ${absF} kN. Find its vertical part Fy (Perpendicular):`,
        latex: `F_y = ${absF} \\cdot \\sin(${theta}^\\circ)`,
        correctValue: ans,
        unit: 'kN',
        choices: choices.slice(0, 3),
        hint: `Opposite / Perpendicular side uses sin θ: Fy = F × sin(${theta}°).`,
        concept: 'sin',
      };
    }

    const ans = round1(absF * Math.cos(degToRad(theta)));
    const wrong1 = round1(absF * Math.sin(degToRad(theta)));
    const wrong2 = round1(absF / Math.max(0.25, Math.cos(degToRad(theta))));
    const choices = Array.from(
      new Set([ans, wrong1 !== ans ? wrong1 : round1(ans + 5.2), wrong2 !== ans ? wrong2 : round1(Math.max(1, ans - 4.1))])
    ).sort((a, b) => a - b);

    return {
      prompt: `Beam at θ = ${theta}° carries ${absF} kN. Find its horizontal part Fx (Base):`,
      latex: `F_x = ${absF} \\cdot \\cos(${theta}^\\circ)`,
      correctValue: ans,
      unit: 'kN',
      choices: choices.slice(0, 3),
      hint: `Adjacent / Base side uses cos θ: Fx = F × cos(${theta}°).`,
      concept: 'cos',
    };
  }

  // Fallback cable / triangle question
  const theta = 30;
  const W = Math.round(vehicle.weightKN);
  const ans = round1(W / (2 * Math.sin(degToRad(theta))));
  return {
    prompt: `A ${W} kN ${vehicle.name} rests on two symmetric ${theta}° cables. What is each cable's tension T?`,
    latex: `T = \\frac{${W}}{2\\sin(${theta}^\\circ)}`,
    correctValue: ans,
    unit: 'kN',
    choices: [round1(W * 0.5), ans, round1(W * 1.5)].sort((a, b) => a - b),
    hint: `Two cables split the weight vertically: 2·T·sin(30°) = W.`,
    concept: 'cable',
  };
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  simPhase: 'idle',
  vehicleType: 'car',
  vehicleX: -14,
  vehicleY: 0,
  vehiclePitchRad: 0,
  showStressInBuild: true,
  showForceArrows: true,
  soundMuted: false,
  activeSolve: null,
  brokenBeamIds: [],
  collapseReason: null,
  failedBeamDetail: null,
  predictQuestion: null,
  predictionCorrect: null,
  stars: null,
  testRunId: 0,

  setVehicleType: (vehicleType) => set({ vehicleType }),
  setShowStressInBuild: (showStressInBuild) => set({ showStressInBuild }),
  setShowForceArrows: (showForceArrows) => set({ showForceArrows }),
  toggleMute: () => {
    const next = !get().soundMuted;
    soundEngine.setMuted(next);
    set({ soundMuted: next });
  },
  updateVehiclePose: (vehicleX, vehicleY, vehiclePitchRad) =>
    set({ vehicleX, vehicleY, vehiclePitchRad }),
  setActiveSolve: (activeSolve) => set({ activeSolve }),

  openPredictOrStart: (joints, beams, spec, skipPredict = false) => {
    const { vehicleType } = get();
    const startX = -spec.gapWidth * 0.5 - 6.5;

    if (skipPredict) {
      set((s) => ({
        simPhase: 'driving',
        vehicleX: startX,
        vehicleY: spec.leftAnchorY,
        vehiclePitchRad: 0,
        brokenBeamIds: [],
        collapseReason: null,
        failedBeamDetail: null,
        predictionCorrect: null,
        stars: null,
        testRunId: s.testRunId + 1,
      }));
      return;
    }

    const activeLevelId = useBridgeStore.getState().activeLevelId;
    const q = buildPredictQuestion(joints, beams, spec, vehicleType, activeLevelId);
    set({
      simPhase: 'predict',
      predictQuestion: q,
      predictionCorrect: null,
      brokenBeamIds: [],
      collapseReason: null,
      failedBeamDetail: null,
      stars: null,
    });
  },

  submitPrediction: (chosenValue) => {
    const q = get().predictQuestion;
    const isCorrect = q ? Math.abs(chosenValue - q.correctValue) <= 0.6 : false;
    soundEngine.playSnap(isCorrect ? 'cable' : 'wood');
    if (q) {
      const concept = q.concept === 'cable' ? 'sin' : q.concept;
      useProgressStore.getState().recordConceptPractice(concept, isCorrect);
    }
    set({ predictionCorrect: isCorrect });
  },

  startDriveNow: (spec) => {
    const startX = -spec.gapWidth * 0.5 - 6.5;
    set((s) => ({
      simPhase: 'driving',
      vehicleX: startX,
      vehicleY: spec.leftAnchorY,
      vehiclePitchRad: 0,
      brokenBeamIds: [],
      collapseReason: null,
      failedBeamDetail: null,
      stars: null,
      testRunId: s.testRunId + 1,
    }));
  },

  triggerCollapse: (reason, failedBeamIds, failedDetail) => {
    const matKey = failedDetail?.materialName.toLowerCase().includes('steel')
      ? 'steel'
      : 'wood';
    soundEngine.playBreak(matKey);
    set({
      simPhase: 'collapsed',
      brokenBeamIds: failedBeamIds,
      collapseReason: reason,
      failedBeamDetail: failedDetail,
      stars: {
        safety: false,
        cost: false,
        prediction: Boolean(get().predictionCorrect),
        total: 0,
      },
    });
  },

  triggerPass: (cost, budgetLimit) => {
    const { activeSolve, predictionCorrect } = get();
    soundEngine.playVictory();
    const safety = (activeSolve?.maxStressRatio ?? 0) <= 0.85;
    const withinBudget = cost <= budgetLimit;
    const pred = Boolean(predictionCorrect);
    const finalStars = Math.max(1, (safety ? 1 : 0) + (withinBudget ? 1 : 0) + (pred ? 1 : 0));
    const activeLevelId = useBridgeStore.getState().activeLevelId;
    if (activeLevelId !== 'freestyle') {
      useProgressStore.getState().recordLevelPass(activeLevelId, finalStars);
    }
    set({
      simPhase: 'passed',
      stars: {
        safety,
        cost: withinBudget,
        prediction: pred,
        total: finalStars,
      },
    });
  },

  stopAndReturnToBuild: () =>
    set({
      simPhase: 'idle',
      brokenBeamIds: [],
      collapseReason: null,
      failedBeamDetail: null,
      stars: null,
    }),
}));

export function buildFailedDetail(
  beamId: string,
  beams: BeamData[],
  solve: TrussSolveResult
): FailedBeamDetail | null {
  const beam = beams.find((b) => b.id === beamId);
  const res = solve.beams[beamId];
  if (!beam || !res) return null;
  return {
    beamId,
    materialName: BEAM_MATERIALS[beam.material].name,
    axialForceKN: Math.round(Math.abs(res.axialForceKN) * 10) / 10,
    capacityKN: Math.round(res.capacityKN * 10) / 10,
    angleDeg: Math.round(res.angleDeg * 10) / 10,
    sinTheta: Math.round(res.sinTheta * 100) / 100,
    cosTheta: Math.round(res.cosTheta * 100) / 100,
    isCompression: res.axialForceKN < 0,
  };
}
