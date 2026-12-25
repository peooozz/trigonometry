import { create } from 'zustand';
import { soundEngine } from '../audio/soundEngine';
import type { BeamData, BeamMaterialId, JointData, TerrainSpec } from '../game/types';
import { BEAM_MATERIALS } from '../game/materials';
import { buildBlueprintForSpec, type BlueprintId } from '../game/blueprints';
import { GAME_LEVELS, type GameLevel } from '../game/levels';
import { generateBridgeFromEquation, type AngleUnit } from '../utils/equationBridge';
import { clampToBuildEnvelope } from '../utils/snapping';
import { degToRad, polarToCartesian } from '../utils/trigHelpers';

export type BuildTool = 'beam' | 'move' | 'joint' | 'select' | 'erase';

export interface HoverSnapPoint {
  x: number;
  y: number;
  snappedToJointId: string | null;
  snappedAngleDeg: number | null;
}

interface BridgeSnapshot {
  joints: JointData[];
  beams: BeamData[];
}

interface BridgeState {
  joints: JointData[];
  beams: BeamData[];
  history: BridgeSnapshot[];
  activeTool: BuildTool;
  activeMaterial: BeamMaterialId;
  drawAsDeck: boolean;
  gridStep: number;
  angleSnapDeg: number | null;
  trigLensEnabled: boolean;
  protractorEnabled: boolean;
  selectedBeamId: string | null;
  selectedJointId: string | null;
  hoveredBeamId: string | null;
  hoveredJointId: string | null;
  beamOriginJointId: string | null;
  draggingJointId: string | null;
  lastAddedBeamId: string | null;
  hoverPoint: HoverSnapPoint | null;
  activeBlueprint: BlueprintId;
  activeLevelId: string;
  isFreestyle: boolean;
  builtFromEquation: boolean;
  budgetLimit: number;
  equationBoxOpen: boolean;
  equationText: string;
  equationUnit: AngleUnit;
  equationBays: number;
  hasMovedJointInSession: boolean;

  setActiveTool: (tool: BuildTool) => void;
  setActiveMaterial: (material: BeamMaterialId) => void;
  setDrawAsDeck: (isDeck: boolean) => void;
  setGridStep: (step: number) => void;
  setAngleSnapDeg: (deg: number | null) => void;
  setTrigLensEnabled: (enabled: boolean) => void;
  setProtractorEnabled: (enabled: boolean) => void;
  setEquationBoxOpen: (open: boolean) => void;
  setEquationText: (text: string) => void;
  setEquationUnit: (unit: AngleUnit) => void;
  setEquationBays: (bays: number) => void;
  selectBeam: (id: string | null) => void;
  selectJoint: (id: string | null) => void;
  setHoveredBeamId: (id: string | null) => void;
  setHoveredJointId: (id: string | null) => void;
  setBeamOriginJointId: (id: string | null) => void;
  setDraggingJointId: (id: string | null) => void;
  setHoverPoint: (pt: HoverSnapPoint | null) => void;

  pushHistory: () => void;
  moveJoint: (id: string, x: number, y: number) => void;
  loadBlueprint: (id: BlueprintId, spec: TerrainSpec) => void;
  buildFromEquation: (spec: TerrainSpec) => string | null;
  startLevel: (level: GameLevel, spec: TerrainSpec) => void;
  startFreestyle: (spec: TerrainSpec) => void;
  rebuildFreestyleIfEquation: (spec: TerrainSpec) => void;
  syncAnchors: (spec: TerrainSpec) => void;
  addOrGetJoint: (x: number, y: number) => string;
  addBeamBetween: (startId: string, endId: string) => string | null;
  addTriangleOnBeam: (beamId: string, angleDeg: number, spec: TerrainSpec) => void;
  addBeamFromPolar: (
    originJointId: string,
    length: number,
    angleDeg: number,
    spec: TerrainSpec
  ) => string | null;
  removeBeam: (id: string) => void;
  removeJoint: (id: string) => void;
  updateBeamMaterial: (id: string, material: BeamMaterialId) => void;
  toggleBeamDeck: (id: string) => void;
  undo: () => void;
  clearSpan: (spec: TerrainSpec) => void;
}

const DEFAULT_LEVEL = GAME_LEVELS[1]; // Level 1 (Basic); Tutorial in 1 click
const DEFAULT_SPEC: TerrainSpec = {
  gapWidth: DEFAULT_LEVEL.gapWidth,
  leftAnchorY: 0,
  rightAnchorY: DEFAULT_LEVEL.rightOffsetY,
  waterY: -6.9,
  valleyDepth: 8.5,
};

const initialBridge = buildBlueprintForSpec(DEFAULT_LEVEL.starterBlueprint, DEFAULT_SPEC);

/**
 * Automatically detects whether a beam connecting joints A and B lies along the drivable deck corridor
 * so students don't accidentally drop cars due to forgetting a manual deck toggle.
 */
function shouldAutoDeck(a: JointData, b: JointData, joints: JointData[]): boolean {
  const left = joints.find((j) => j.id === 'anchor-left');
  const right = joints.find((j) => j.id === 'anchor-right');
  if (!left || !right) return false;
  const span = right.x - left.x;
  if (Math.abs(span) < 1) return false;

  const expectedY = (x: number) => {
    const t = Math.max(0, Math.min(1, (x - left.x) / span));
    return left.y + (right.y - left.y) * t;
  };
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    dx > 0.5 &&
    angleDeg <= 26 &&
    Math.abs(a.y - expectedY(a.x)) <= 0.75 &&
    Math.abs(b.y - expectedY(b.x)) <= 0.75
  );
}

function nextId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeBridgeCost(joints: JointData[], beams: BeamData[]): number {
  const jointMap = new Map(joints.map((j) => [j.id, j]));
  let total = 0;
  for (const beam of beams) {
    const a = jointMap.get(beam.startJointId);
    const b = jointMap.get(beam.endJointId);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const mat = BEAM_MATERIALS[beam.material];
    const deckMultiplier = beam.isDeck ? 1.25 : 1.0;
    total += len * mat.costPerMeter * deckMultiplier;
  }
  return Math.round(total);
}

export const useBridgeStore = create<BridgeState>((set, get) => ({
  joints: initialBridge.joints,
  beams: initialBridge.beams,
  history: [],
  activeTool: 'beam',
  activeMaterial: 'wood',
  drawAsDeck: false,
  gridStep: 0.5,
  angleSnapDeg: 15,
  trigLensEnabled: true,
  protractorEnabled: true,
  selectedBeamId: null,
  selectedJointId: null,
  hoveredBeamId: null,
  hoveredJointId: null,
  beamOriginJointId: null,
  draggingJointId: null,
  lastAddedBeamId: null,
  hoverPoint: null,
  activeBlueprint: DEFAULT_LEVEL.starterBlueprint,
  activeLevelId: DEFAULT_LEVEL.id,
  isFreestyle: false,
  builtFromEquation: false,
  budgetLimit: DEFAULT_LEVEL.budgetINR,
  equationBoxOpen: true,
  equationText: '',
  equationUnit: 'deg',
  equationBays: 4,
  hasMovedJointInSession: false,

  setActiveTool: (activeTool) =>
    set({
      activeTool,
      beamOriginJointId: null,
      draggingJointId: null,
    }),
  setActiveMaterial: (activeMaterial) => set({ activeMaterial }),
  setDrawAsDeck: (drawAsDeck) => set({ drawAsDeck }),
  setGridStep: (gridStep) => set({ gridStep }),
  setAngleSnapDeg: (angleSnapDeg) => set({ angleSnapDeg }),
  setTrigLensEnabled: (trigLensEnabled) => set({ trigLensEnabled }),
  setProtractorEnabled: (protractorEnabled) => set({ protractorEnabled }),
  setEquationBoxOpen: (equationBoxOpen) =>
    set((state) => ({
      equationBoxOpen,
      selectedBeamId: equationBoxOpen ? null : state.selectedBeamId,
      selectedJointId: equationBoxOpen ? null : state.selectedJointId,
    })),
  setEquationText: (equationText) => set({ equationText }),
  setEquationUnit: (equationUnit) => set({ equationUnit }),
  setEquationBays: (equationBays) => set({ equationBays }),
  selectBeam: (selectedBeamId) =>
    set({ selectedBeamId, selectedJointId: null }),
  selectJoint: (selectedJointId) =>
    set({ selectedJointId, selectedBeamId: null }),
  setHoveredBeamId: (hoveredBeamId) => set({ hoveredBeamId }),
  setHoveredJointId: (hoveredJointId) => set({ hoveredJointId }),
  setBeamOriginJointId: (beamOriginJointId) => set({ beamOriginJointId }),
  setDraggingJointId: (draggingJointId) => set({ draggingJointId }),
  setHoverPoint: (hoverPoint) => set({ hoverPoint }),

  pushHistory: () =>
    set((state) => ({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
    })),

  moveJoint: (id, x, y) => {
    const rx = round2(x);
    const ry = round2(y);
    set((state) => ({
      hasMovedJointInSession: true,
      joints: state.joints.map((j) => (j.id === id && !j.isAnchor ? { ...j, x: rx, y: ry } : j)),
    }));
  },

  buildFromEquation: (spec) => {
    const state = get();
    const res = generateBridgeFromEquation(
      state.equationText,
      spec,
      state.equationUnit,
      state.equationBays,
      state.activeMaterial
    );
    if (res.error) return res.error;
    soundEngine.playSnap(state.activeMaterial);
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      joints: res.joints,
      beams: res.beams,
      builtFromEquation: true,
      selectedBeamId: null,
      selectedJointId: null,
      beamOriginJointId: null,
      lastAddedBeamId: res.beams[res.beams.length - 1]?.id ?? null,
    });
    return null;
  },

  loadBlueprint: (id, spec) => {
    const prev = get();
    const built = buildBlueprintForSpec(id, spec);
    const firstDiag = built.beams.find((b) => !b.isDeck) ?? built.beams[0] ?? null;
    set({
      history: [...prev.history.slice(-24), { joints: prev.joints, beams: prev.beams }],
      joints: built.joints,
      beams: built.beams,
      activeBlueprint: id,
      builtFromEquation: false,
      selectedBeamId: firstDiag ? firstDiag.id : null,
      selectedJointId: null,
      beamOriginJointId: null,
    });
  },

  startLevel: (level, spec) => {
    const built = buildBlueprintForSpec(level.starterBlueprint, spec);
    set({
      history: [],
      joints: built.joints,
      beams: built.beams,
      activeBlueprint: level.starterBlueprint,
      activeLevelId: level.id,
      isFreestyle: false,
      builtFromEquation: false,
      budgetLimit: level.budgetINR,
      activeMaterial: level.exactEquationMaterial,
      activeTool: level.id === 'level-2' ? 'move' : 'beam',
      selectedBeamId: null,
      selectedJointId: null,
      beamOriginJointId: null,
      draggingJointId: null,
      hasMovedJointInSession: false,
      equationBoxOpen: true,
      equationText: '',
      equationUnit: level.exactEquationUnit,
      equationBays: level.exactEquationBays,
    });
  },

  startFreestyle: (spec) => {
    const starterExpr = '6 * sin(theta)';
    const built = generateBridgeFromEquation(starterExpr, spec, 'deg', 6, 'steel');
    const fallback = buildBlueprintForSpec('empty', spec);
    set({
      history: [],
      joints: built.error ? fallback.joints : built.joints,
      beams: built.error ? fallback.beams : built.beams,
      activeBlueprint: 'empty',
      activeLevelId: 'freestyle',
      isFreestyle: true,
      builtFromEquation: !built.error,
      budgetLimit: 999999,
      activeMaterial: 'steel',
      activeTool: 'beam',
      selectedBeamId: null,
      selectedJointId: null,
      beamOriginJointId: null,
      draggingJointId: null,
      hasMovedJointInSession: false,
      equationBoxOpen: true,
      equationText: starterExpr,
      equationUnit: 'deg',
      equationBays: 6,
    });
  },

  rebuildFreestyleIfEquation: (spec) => {
    const state = get();
    if (!state.isFreestyle || !state.builtFromEquation || !state.equationText.trim()) {
      state.syncAnchors(spec);
      return;
    }
    const res = generateBridgeFromEquation(
      state.equationText,
      spec,
      state.equationUnit,
      state.equationBays,
      state.activeMaterial
    );
    if (!res.error) {
      set({
        joints: res.joints,
        beams: res.beams,
        selectedBeamId: null,
        selectedJointId: null,
        beamOriginJointId: null,
      });
    } else {
      state.syncAnchors(spec);
    }
  },

  syncAnchors: (spec) => {
    const halfGap = round2(spec.gapWidth * 0.5);
    set((state) => ({
      joints: state.joints.map((j) => {
        if (j.id === 'anchor-left') {
          return { ...j, x: -halfGap, y: round2(spec.leftAnchorY) };
        }
        if (j.id === 'anchor-right') {
          return { ...j, x: halfGap, y: round2(spec.rightAnchorY) };
        }
        return j;
      }),
    }));
  },

  addOrGetJoint: (x, y) => {
    const state = get();
    const rx = round2(x);
    const ry = round2(y);
    const existing = state.joints.find((j) => Math.hypot(j.x - rx, j.y - ry) < 0.15);
    if (existing) return existing.id;

    const id = nextId('j');
    soundEngine.playSnap('joint');
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      joints: [...state.joints, { id, x: rx, y: ry }],
      selectedJointId: id,
      selectedBeamId: null,
    });
    return id;
  },

  addBeamBetween: (startId, endId) => {
    if (startId === endId) return null;
    const state = get();
    const duplicate = state.beams.find(
      (b) =>
        (b.startJointId === startId && b.endJointId === endId) ||
        (b.startJointId === endId && b.endJointId === startId)
    );
    if (duplicate) {
      set({ selectedBeamId: duplicate.id, selectedJointId: null });
      return duplicate.id;
    }

    const a = state.joints.find((j) => j.id === startId);
    const b = state.joints.find((j) => j.id === endId);
    if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) < 0.25) return null;

    const id = nextId('b');
    const autoDeck = state.drawAsDeck || shouldAutoDeck(a, b, state.joints);
    const newBeam: BeamData = {
      id,
      startJointId: startId,
      endJointId: endId,
      material: state.activeMaterial,
      isDeck: autoDeck,
    };

    soundEngine.playSnap(state.activeMaterial);
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      beams: [...state.beams, newBeam],
      selectedBeamId: id,
      selectedJointId: null,
      lastAddedBeamId: id,
    });
    return id;
  },

  addTriangleOnBeam: (beamId, angleDeg, spec) => {
    const state = get();
    const beam = state.beams.find((b) => b.id === beamId);
    if (!beam) return;
    const a = state.joints.find((j) => j.id === beam.startJointId);
    const b = state.joints.find((j) => j.id === beam.endJointId);
    if (!a || !b) return;

    const midX = round2((a.x + b.x) * 0.5);
    const halfBase = Math.hypot(b.x - a.x, b.y - a.y) * 0.5;
    if (halfBase < 0.5) return;

    const height = halfBase * Math.tan(degToRad(angleDeg));
    const rawApexY = (a.y + b.y) * 0.5 + height;
    const clamped = clampToBuildEnvelope(midX, rawApexY, spec);
    const apexX = round2(clamped.x);
    const apexY = round2(clamped.y);

    let apex = state.joints.find((j) => Math.hypot(j.x - apexX, j.y - apexY) < 0.35);
    let nextJoints = state.joints;
    if (!apex) {
      apex = { id: nextId('j'), x: apexX, y: apexY };
      nextJoints = [...state.joints, apex];
    }

    const nextBeams = [...state.beams];
    let firstCreated: string | null = null;
    for (const endId of [a.id, b.id]) {
      const exists = nextBeams.some(
        (bm) =>
          (bm.startJointId === apex!.id && bm.endJointId === endId) ||
          (bm.startJointId === endId && bm.endJointId === apex!.id)
      );
      if (!exists) {
        const bId = nextId('b');
        if (!firstCreated) firstCreated = bId;
        nextBeams.push({
          id: bId,
          startJointId: apex.id,
          endJointId: endId,
          material: state.activeMaterial,
          isDeck: false,
        });
      }
    }

    soundEngine.playSnap(state.activeMaterial);
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      joints: nextJoints,
      beams: nextBeams,
      selectedBeamId: firstCreated ?? beamId,
      lastAddedBeamId: firstCreated,
    });
  },

  addBeamFromPolar: (originJointId, length, angleDeg, spec) => {
    const state = get();
    const origin = state.joints.find((j) => j.id === originJointId);
    if (!origin || length < 0.4) return null;

    const rawEnd = polarToCartesian(origin.x, origin.y, length, angleDeg);
    const clamped = clampToBuildEnvelope(rawEnd.x, rawEnd.y, spec);
    const rx = round2(clamped.x);
    const ry = round2(clamped.y);

    // Connect to an existing joint if very close, otherwise spawn a new joint
    let endJoint = state.joints.find(
      (j) => j.id !== originJointId && Math.hypot(j.x - rx, j.y - ry) < 0.35
    );
    let nextJoints = state.joints;

    if (!endJoint) {
      endJoint = { id: nextId('j'), x: rx, y: ry };
      nextJoints = [...state.joints, endJoint];
    }

    const duplicate = state.beams.find(
      (b) =>
        (b.startJointId === originJointId && b.endJointId === endJoint!.id) ||
        (b.startJointId === endJoint!.id && b.endJointId === originJointId)
    );
    if (duplicate) {
      set({ selectedBeamId: duplicate.id, selectedJointId: null });
      return duplicate.id;
    }

    const beamId = nextId('b');
    const newBeam: BeamData = {
      id: beamId,
      startJointId: originJointId,
      endJointId: endJoint.id,
      material: state.activeMaterial,
      isDeck: state.drawAsDeck,
    };

    soundEngine.playSnap(state.activeMaterial);
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      joints: nextJoints,
      beams: [...state.beams, newBeam],
      selectedBeamId: beamId,
      selectedJointId: null,
      beamOriginJointId: endJoint.id,
      lastAddedBeamId: beamId,
    });
    return beamId;
  },

  removeBeam: (id) => {
    const state = get();
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      beams: state.beams.filter((b) => b.id !== id),
      selectedBeamId: state.selectedBeamId === id ? null : state.selectedBeamId,
    });
  },

  removeJoint: (id) => {
    const state = get();
    const target = state.joints.find((j) => j.id === id);
    if (!target || target.isAnchor) return;
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      joints: state.joints.filter((j) => j.id !== id),
      beams: state.beams.filter((b) => b.startJointId !== id && b.endJointId !== id),
      selectedJointId: state.selectedJointId === id ? null : state.selectedJointId,
      beamOriginJointId: state.beamOriginJointId === id ? null : state.beamOriginJointId,
    });
  },

  updateBeamMaterial: (id, material) => {
    const state = get();
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      beams: state.beams.map((b) => (b.id === id ? { ...b, material } : b)),
    });
  },

  toggleBeamDeck: (id) => {
    const state = get();
    set({
      history: [...state.history.slice(-24), { joints: state.joints, beams: state.beams }],
      beams: state.beams.map((b) => (b.id === id ? { ...b, isDeck: !b.isDeck } : b)),
    });
  },

  undo: () => {
    const state = get();
    if (state.history.length === 0) return;
    const prev = state.history[state.history.length - 1];
    set({
      joints: prev.joints,
      beams: prev.beams,
      history: state.history.slice(0, -1),
      selectedBeamId: null,
      selectedJointId: null,
      beamOriginJointId: null,
    });
  },

  clearSpan: (spec) => {
    get().loadBlueprint('empty', spec);
  },
}));
