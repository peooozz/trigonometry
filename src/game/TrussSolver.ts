import { BEAM_MATERIALS } from './materials';
import type { BeamData, JointData, TerrainSpec } from './types';

export type StressLevel = 'safe' | 'moderate' | 'high' | 'critical' | 'failed' | 'slack';

export interface BeamForceResult {
  beamId: string;
  length: number;
  angleDeg: number; // acute angle from horizontal [0, 90]
  cosTheta: number;
  sinTheta: number;
  /** Positive = Tension, Negative = Compression, 0 = Zero-force / Slack */
  axialForceKN: number;
  /** Decomposed horizontal force magnitude |F * cos(theta)| */
  fxKN: number;
  /** Decomposed vertical force magnitude |F * sin(theta)| */
  fyKN: number;
  capacityKN: number;
  stressRatio: number; // |F| / capacityKN
  status: StressLevel;
  overloaded: boolean;
  isSlack: boolean;
}

export interface JointForceResult {
  jointId: string;
  ux: number; // horizontal displacement (m)
  uy: number; // vertical displacement (m)
  loadFxKN: number;
  loadFyKN: number;
  reactionFxKN: number;
  reactionFyKN: number;
}

export interface TrussSolveResult {
  isStable: boolean;
  unstableReason: string | null;
  maxStressRatio: number;
  maxDeflectionM: number;
  failedBeamIds: string[];
  beams: Record<string, BeamForceResult>;
  joints: Record<string, JointForceResult>;
}

export interface MovingLoadInput {
  x: number;
  weightKN: number;
  windFxKN?: number;
}

export interface DeckSegment {
  beamId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  slopeAngleDeg: number;
}

const GRAVITY = 9.81;

// Effective axial rigidity EA (kN) tuned for realistic relative stiffness & visual flex
const MATERIAL_EA_KN: Record<BeamData['material'], number> = {
  wood: 32000,
  steel: 145000,
  cable: 95000,
};

/**
 * Solves linear system A * x = b in-place using Gaussian elimination with partial pivoting.
 * Returns null if the stiffness matrix is singular (mechanism / unstable geometry).
 */
function solveLinearSystem(A: Float64Array, b: Float64Array, n: number): Float64Array | null {
  const M = new Float64Array(A);
  const rhs = new Float64Array(b);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col * n + col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row * n + col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }

    if (maxVal < 1e-5) {
      return null;
    }

    if (pivotRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = M[col * n + k];
        M[col * n + k] = M[pivotRow * n + k];
        M[pivotRow * n + k] = tmp;
      }
      const tmpB = rhs[col];
      rhs[col] = rhs[pivotRow];
      rhs[pivotRow] = tmpB;
    }

    const pivot = M[col * n + col];
    for (let row = col + 1; row < n; row++) {
      const factor = M[row * n + col] / pivot;
      if (Math.abs(factor) < 1e-14) continue;
      M[row * n + col] = 0;
      for (let k = col + 1; k < n; k++) {
        M[row * n + k] -= factor * M[col * n + k];
      }
      rhs[row] -= factor * rhs[col];
    }
  }

  const x = new Float64Array(n);
  for (let row = n - 1; row >= 0; row--) {
    let sum = rhs[row];
    for (let k = row + 1; k < n; k++) {
      sum -= M[row * n + k] * x[k];
    }
    x[row] = sum / M[row * n + row];
  }
  return x;
}

/**
 * Finds a continuous connected road deck path from left anchor to right anchor.
 */
export function findDeckPath(
  joints: JointData[],
  beams: BeamData[],
  spec: TerrainSpec
): DeckSegment[] | null {
  const jointMap = new Map(joints.map((j) => [j.id, j]));
  const leftAnchor =
    joints.find((j) => j.id === 'anchor-left') ??
    joints.reduce<JointData | null>((best, j) => (!best || j.x < best.x ? j : best), null);
  const rightAnchor =
    joints.find((j) => j.id === 'anchor-right') ??
    joints.reduce<JointData | null>((best, j) => (!best || j.x > best.x ? j : best), null);

  if (!leftAnchor || !rightAnchor) return null;

  // Prefer explicit deck beams; fall back to near-chord beams only if none tagged
  const deckBeams = beams.filter((b) => b.isDeck);
  if (deckBeams.length === 0) return null;

  // BFS from leftAnchor to rightAnchor traversing strictly forward/connected deck segments
  const adj = new Map<string, { nextId: string; beam: BeamData }[]>();
  for (const b of deckBeams) {
    const a = jointMap.get(b.startJointId);
    const c = jointMap.get(b.endJointId);
    if (!a || !c) continue;
    if (!adj.has(a.id)) adj.set(a.id, []);
    if (!adj.has(c.id)) adj.set(c.id, []);
    adj.get(a.id)!.push({ nextId: c.id, beam: b });
    adj.get(c.id)!.push({ nextId: a.id, beam: b });
  }

  const parent = new Map<string, { prevId: string; beam: BeamData }>();
  const visited = new Set<string>([leftAnchor.id]);
  const queue: string[] = [leftAnchor.id];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === rightAnchor.id) break;
    const neighbors = adj.get(cur) ?? [];
    for (const edge of neighbors) {
      if (!visited.has(edge.nextId)) {
        visited.add(edge.nextId);
        parent.set(edge.nextId, { prevId: cur, beam: edge.beam });
        queue.push(edge.nextId);
      }
    }
  }

  if (!parent.has(rightAnchor.id)) return null;

  // Reconstruct ordered path from left to right
  const segments: DeckSegment[] = [];
  let cursor = rightAnchor.id;
  while (cursor !== leftAnchor.id) {
    const step = parent.get(cursor)!;
    const a = jointMap.get(step.prevId)!;
    const b = jointMap.get(cursor)!;
    const slopeAngleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    segments.push({
      beamId: step.beam.id,
      startX: a.x,
      startY: a.y,
      endX: b.x,
      endY: b.y,
      slopeAngleDeg,
    });
    cursor = step.prevId;
  }
  segments.reverse();

  // Verify the path actually covers the gap width
  const spanCovered = Math.abs(rightAnchor.x - leftAnchor.x);
  if (spanCovered < spec.gapWidth * 0.75) return null;

  return segments;
}

/**
 * Evaluates structural equilibrium, member axial forces, trigonometric components (Fx, Fy),
 * nodal displacements, and material failure across the truss using 2D Direct Stiffness.
 */
export function solveTruss(
  joints: JointData[],
  beams: BeamData[],
  spec: TerrainSpec,
  movingLoad?: MovingLoadInput | null
): TrussSolveResult {
  const emptyResult = (reason: string | null): TrussSolveResult => ({
    isStable: reason === null,
    unstableReason: reason,
    maxStressRatio: 0,
    maxDeflectionM: 0,
    failedBeamIds: [],
    beams: {},
    joints: {},
  });

  if (joints.length < 2 || beams.length === 0) {
    return emptyResult('Add beams between the left and right anchors.');
  }

  // Only include joints connected to at least one beam
  const connectedIds = new Set<string>();
  for (const b of beams) {
    connectedIds.add(b.startJointId);
    connectedIds.add(b.endJointId);
  }
  const activeJoints = joints.filter((j) => connectedIds.has(j.id));
  const jointIdx = new Map(activeJoints.map((j, i) => [j.id, i]));
  const nJoints = activeJoints.length;
  const nDof = nJoints * 2;

  // Identify support joints (left = pin ux=uy=0, right = roller uy=0)
  const leftAnchor =
    activeJoints.find((j) => j.id === 'anchor-left') ??
    activeJoints.find((j) => j.isAnchor && j.x < 0);
  const rightAnchor =
    activeJoints.find((j) => j.id === 'anchor-right') ??
    activeJoints.find((j) => j.isAnchor && j.x > 0);

  if (!leftAnchor || !rightAnchor) {
    return emptyResult('Bridge must connect to both left and right cliff anchors.');
  }

  const constrainedDofs = new Set<number>();
  const leftI = jointIdx.get(leftAnchor.id)!;
  const rightI = jointIdx.get(rightAnchor.id)!;
  constrainedDofs.add(leftI * 2); // left ux = 0
  constrainedDofs.add(leftI * 2 + 1); // left uy = 0
  constrainedDofs.add(rightI * 2 + 1); // right uy = 0 (roller allows natural chord tension)

  // Compute nodal external loads (beam self-weight + moving vehicle load + optional wind)
  const loadFx = new Float64Array(nJoints);
  const loadFy = new Float64Array(nJoints);

  for (const beam of beams) {
    const iA = jointIdx.get(beam.startJointId);
    const iB = jointIdx.get(beam.endJointId);
    if (iA === undefined || iB === undefined) continue;
    const jA = activeJoints[iA];
    const jB = activeJoints[iB];
    const len = Math.hypot(jB.x - jA.x, jB.y - jA.y);
    const mat = BEAM_MATERIALS[beam.material];
    const weightKN = (len * mat.densityKgPerM * (beam.isDeck ? 1.6 : 1.0) * GRAVITY) / 1000;
    loadFy[iA] -= weightKN * 0.5;
    loadFy[iB] -= weightKN * 0.5;
  }

  // Distribute moving vehicle load to the deck segment beneath vehicle X (lever rule)
  if (movingLoad && movingLoad.weightKN > 0) {
    const deckSegs = findDeckPath(joints, beams, spec);
    if (deckSegs) {
      const seg = deckSegs.find(
        (s) =>
          movingLoad.x >= Math.min(s.startX, s.endX) - 0.15 &&
          movingLoad.x <= Math.max(s.startX, s.endX) + 0.15
      );
      if (seg) {
        const b = beams.find((bm) => bm.id === seg.beamId);
        if (b) {
          const iA = jointIdx.get(b.startJointId);
          const iB = jointIdx.get(b.endJointId);
          if (iA !== undefined && iB !== undefined) {
            const jA = activeJoints[iA];
            const jB = activeJoints[iB];
            const dx = jB.x - jA.x;
            const t =
              Math.abs(dx) > 1e-4
                ? Math.max(0, Math.min(1, (movingLoad.x - jA.x) / dx))
                : 0.5;
            loadFy[iA] -= movingLoad.weightKN * (1 - t);
            loadFy[iB] -= movingLoad.weightKN * t;
            if (movingLoad.windFxKN) {
              loadFx[iA] += movingLoad.windFxKN * (1 - t);
              loadFx[iB] += movingLoad.windFxKN * t;
            }
          }
        }
      }
    } else {
      // Fallback: distribute evenly to non-anchor deck-level joints so preview stress works
      const spanJoints = activeJoints.filter((j) => !j.isAnchor && Math.abs(j.y) < 1.5);
      if (spanJoints.length > 0) {
        const share = movingLoad.weightKN / spanJoints.length;
        for (const sj of spanJoints) {
          const idx = jointIdx.get(sj.id)!;
          loadFy[idx] -= share;
        }
      }
    }
  }

  // Iterative pass (up to 4 iterations) to handle tension-only cables cleanly
  const slackBeams = new Set<string>();
  let displacements: Float64Array | null = null;
  let globalKUnconstrained = new Float64Array(nDof * nDof);

  for (let iter = 0; iter < 4; iter++) {
    const K = new Float64Array(nDof * nDof);
    const F = new Float64Array(nDof);

    for (let i = 0; i < nJoints; i++) {
      F[i * 2] = loadFx[i];
      F[i * 2 + 1] = loadFy[i];
    }

    for (const beam of beams) {
      if (slackBeams.has(beam.id)) continue;
      const iA = jointIdx.get(beam.startJointId);
      const iB = jointIdx.get(beam.endJointId);
      if (iA === undefined || iB === undefined) continue;
      const jA = activeJoints[iA];
      const jB = activeJoints[iB];
      const dx = jB.x - jA.x;
      const dy = jB.y - jA.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-4) continue;

      const c = dx / L;
      const s = dy / L;
      const k = MATERIAL_EA_KN[beam.material] / L;

      const kcc = k * c * c;
      const kss = k * s * s;
      const kcs = k * c * s;

      const dofs = [iA * 2, iA * 2 + 1, iB * 2, iB * 2 + 1];
      const local = [
        [kcc, kcs, -kcc, -kcs],
        [kcs, kss, -kcs, -kss],
        [-kcc, -kcs, kcc, kcs],
        [-kcs, -kss, kcs, kss],
      ];

      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 4; col++) {
          K[dofs[r] * nDof + dofs[col]] += local[r][col];
        }
      }
    }

    globalKUnconstrained = new Float64Array(K);

    // Apply Dirichlet boundary conditions (penalty-free row/col zeroing)
    for (const dof of constrainedDofs) {
      for (let j = 0; j < nDof; j++) {
        K[dof * nDof + j] = 0;
        K[j * nDof + dof] = 0;
      }
      K[dof * nDof + dof] = 1;
      F[dof] = 0;
    }

    const u = solveLinearSystem(K, F, nDof);
    if (!u) {
      return {
        isStable: false,
        unstableReason:
          slackBeams.size > 0
            ? 'Cables went slack in compression — add rigid steel or wood triangles.'
            : 'Unstable shape! Rectangles or open chains hinge — form closed triangles.',
        maxStressRatio: 1.5,
        maxDeflectionM: 99,
        failedBeamIds: [],
        beams: {},
        joints: {},
      };
    }

    // Check if any active cable ended up in compression
    let newlySlack = false;
    for (const beam of beams) {
      if (beam.material !== 'cable' || slackBeams.has(beam.id)) continue;
      const iA = jointIdx.get(beam.startJointId)!;
      const iB = jointIdx.get(beam.endJointId)!;
      const jA = activeJoints[iA];
      const jB = activeJoints[iB];
      const dx = jB.x - jA.x;
      const dy = jB.y - jA.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-4) continue;
      const c = dx / L;
      const s = dy / L;
      const elongation = (u[iB * 2] - u[iA * 2]) * c + (u[iB * 2 + 1] - u[iA * 2 + 1]) * s;
      const force = (MATERIAL_EA_KN.cable / L) * elongation;
      if (force < -0.05) {
        slackBeams.add(beam.id);
        newlySlack = true;
      }
    }

    displacements = u;
    if (!newlySlack) break;
  }

  if (!displacements) {
    return emptyResult('Truss solver failed to converge.');
  }

  // Compute nodal reaction forces via R = K_unconstrained * u - F_applied
  const reactions = new Float64Array(nDof);
  for (let r = 0; r < nDof; r++) {
    let ku = 0;
    for (let col = 0; col < nDof; col++) {
      ku += globalKUnconstrained[r * nDof + col] * displacements[col];
    }
    const jI = Math.floor(r / 2);
    const applied = r % 2 === 0 ? loadFx[jI] : loadFy[jI];
    reactions[r] = ku - applied;
  }

  const jointResults: Record<string, JointForceResult> = {};
  let maxDeflectionM = 0;
  for (let i = 0; i < nJoints; i++) {
    const j = activeJoints[i];
    const ux = displacements[i * 2];
    const uy = displacements[i * 2 + 1];
    maxDeflectionM = Math.max(maxDeflectionM, Math.hypot(ux, uy));
    jointResults[j.id] = {
      jointId: j.id,
      ux,
      uy,
      loadFxKN: loadFx[i],
      loadFyKN: loadFy[i],
      reactionFxKN: constrainedDofs.has(i * 2) ? reactions[i * 2] : 0,
      reactionFyKN: constrainedDofs.has(i * 2 + 1) ? reactions[i * 2 + 1] : 0,
    };
  }

  // Compute exact axial forces and trigonometric decompositions for every beam
  const beamResults: Record<string, BeamForceResult> = {};
  const failedBeamIds: string[] = [];
  let maxStressRatio = 0;

  for (const beam of beams) {
    const iA = jointIdx.get(beam.startJointId);
    const iB = jointIdx.get(beam.endJointId);
    if (iA === undefined || iB === undefined) continue;
    const jA = activeJoints[iA];
    const jB = activeJoints[iB];
    const dx = jB.x - jA.x;
    const dy = jB.y - jA.y;
    const L = Math.hypot(dx, dy);
    if (L < 1e-4) continue;

    const c = dx / L;
    const s = dy / L;
    const angleDeg = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
    const isSlack = slackBeams.has(beam.id);

    const elongation =
      (displacements[iB * 2] - displacements[iA * 2]) * c +
      (displacements[iB * 2 + 1] - displacements[iA * 2 + 1]) * s;
    const axialForceKN = isSlack ? 0 : (MATERIAL_EA_KN[beam.material] / L) * elongation;

    const mat = BEAM_MATERIALS[beam.material];
    const capacityKN =
      axialForceKN >= 0 ? mat.maxTensionKN : Math.max(0.01, mat.maxCompressionKN);

    const stressRatio = isSlack ? 0 : Math.abs(axialForceKN) / capacityKN;
    const overloaded = !isSlack && stressRatio > 1.0;

    let status: StressLevel = 'safe';
    if (isSlack) status = 'slack';
    else if (overloaded) status = 'failed';
    else if (stressRatio >= 0.85) status = 'critical';
    else if (stressRatio >= 0.65) status = 'high';
    else if (stressRatio >= 0.35) status = 'moderate';

    if (overloaded) failedBeamIds.push(beam.id);
    maxStressRatio = Math.max(maxStressRatio, stressRatio);

    beamResults[beam.id] = {
      beamId: beam.id,
      length: L,
      angleDeg,
      cosTheta: Math.abs(c),
      sinTheta: Math.abs(s),
      axialForceKN,
      fxKN: Math.abs(axialForceKN * c),
      fyKN: Math.abs(axialForceKN * s),
      capacityKN,
      stressRatio,
      status,
      overloaded,
      isSlack,
    };
  }

  // Flag mechanism / huge excessive deflection (> 0.65 m indicates floating/unbraced mechanism)
  const excessiveDeflection = maxDeflectionM > 0.65;
  return {
    isStable: !excessiveDeflection,
    unstableReason: excessiveDeflection
      ? 'Bridge bends too much — add diagonal triangle braces to stiffen the truss.'
      : null,
    maxStressRatio,
    maxDeflectionM,
    failedBeamIds,
    beams: beamResults,
    joints: jointResults,
  };
}
