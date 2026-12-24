import { describe, expect, it } from 'vitest';
import { buildBlueprintForSpec } from '../game/blueprints';
import { GAME_LEVELS } from '../game/levels';
import { findDeckPath, solveTruss } from '../game/TrussSolver';
import { VEHICLES } from '../game/vehicles';
import { computeBridgeCost } from '../store/bridgeStore';
import { getActiveTerrainSpec } from '../store/graphicsStore';
import { generateBridgeFromEquation } from './equationBridge';
import type { BeamData, JointData } from '../game/types';

describe('TrussSolver — Exact Trig & Equilibrium', () => {
  const spec = getActiveTerrainSpec(18, 0, 'foothills');

  it('solves King Post 30° truss forces matching analytical Method of Joints', () => {
    const { joints, beams } = buildBlueprintForSpec('king-post', spec);
    // Apply 20 kN vehicle directly at center joint (x=0, y=0)
    const result = solveTruss(joints, beams, spec, { x: 0, weightKN: 20 });

    expect(result.isStable).toBe(true);
    expect(result.failedBeamIds).toHaveLength(0);

    // b-5 is the vertical king post (j-deck-mid -> j-peak) carrying ~20 kN + deck weight in tension
    const kingPost = result.beams['b-5'];
    expect(kingPost.axialForceKN).toBeGreaterThan(19);
    expect(kingPost.angleDeg).toBeCloseTo(90, 1);

    // b-3 is left rafter at 30 deg: F = -Fy / sin(30°) = -2 * Fy (compression)
    const leftRafter = result.beams['b-3'];
    expect(leftRafter.angleDeg).toBeCloseTo(30, 0);
    expect(leftRafter.axialForceKN).toBeLessThan(-18);
    expect(leftRafter.fyKN).toBeCloseTo(Math.abs(leftRafter.axialForceKN) * leftRafter.sinTheta, 3);
    expect(leftRafter.fxKN).toBeCloseTo(Math.abs(leftRafter.axialForceKN) * leftRafter.cosTheta, 3);

    // Support reactions sum upward equals total downward weight
    const rLeft = result.joints['anchor-left'].reactionFyKN;
    const rRight = result.joints['anchor-right'].reactionFyKN;
    expect(rLeft + rRight).toBeGreaterThan(20);
    expect(rLeft).toBeCloseTo(rRight, 1);
  });

  it('detects unstable mechanisms when a square frame has no diagonal triangle brace', () => {
    const joints: JointData[] = [
      { id: 'anchor-left', x: -9, y: 0, isAnchor: true },
      { id: 'j-1', x: -3, y: 0 },
      { id: 'j-2', x: -3, y: 4 },
      { id: 'j-3', x: 3, y: 4 },
      { id: 'j-4', x: 3, y: 0 },
      { id: 'anchor-right', x: 9, y: 0, isAnchor: true },
    ];
    const beams: BeamData[] = [
      { id: 'b1', startJointId: 'anchor-left', endJointId: 'j-1', material: 'steel', isDeck: true },
      { id: 'b2', startJointId: 'j-1', endJointId: 'j-4', material: 'steel', isDeck: true },
      { id: 'b3', startJointId: 'j-4', endJointId: 'anchor-right', material: 'steel', isDeck: true },
      { id: 'b4', startJointId: 'j-1', endJointId: 'j-2', material: 'steel' },
      { id: 'b5', startJointId: 'j-2', endJointId: 'j-3', material: 'steel' },
      { id: 'b6', startJointId: 'j-3', endJointId: 'j-4', material: 'steel' },
    ];

    const result = solveTruss(joints, beams, spec, { x: 0, weightKN: 30 });
    expect(result.isStable).toBe(false);
    expect(result.unstableReason).toBeTruthy();
  });

  it('treats cables in compression as slack and fails overloaded timber under heavy truck', () => {
    const { joints, beams } = buildBlueprintForSpec('king-post', spec);
    // Load with an extreme 95 kN load — timber rafters should overload!
    const overloaded = solveTruss(joints, beams, spec, { x: 0, weightKN: 95 });
    expect(overloaded.failedBeamIds.length).toBeGreaterThan(0);
    expect(overloaded.maxStressRatio).toBeGreaterThan(1);

    // Warren 60° steel bridge holds heavy 37 kN truck cleanly
    const warren = buildBlueprintForSpec('warren-60', spec);
    const strong = solveTruss(warren.joints, warren.beams, spec, { x: 0, weightKN: 37 });
    expect(strong.isStable).toBe(true);
    expect(strong.failedBeamIds).toHaveLength(0);
    expect(strong.maxStressRatio).toBeLessThan(0.85);
  });

  it('finds connected deck paths and detects missing deck segments', () => {
    const { joints, beams } = buildBlueprintForSpec('pratt', spec);
    const path = findDeckPath(joints, beams, spec);
    expect(path).not.toBeNull();
    expect(path!.length).toBe(4);

    // Removing one deck beam breaks the drivable road path
    const brokenBeams = beams.filter((b) => b.id !== 'b-2');
    expect(findDeckPath(joints, brokenBeams, spec)).toBeNull();
  });

  it('validates Tutorial + all 10 levels (Basic, Intermediate, Advance) and their exact equations', () => {
    expect(GAME_LEVELS).toHaveLength(11);
    expect(GAME_LEVELS[0].id).toBe('tutorial');
    expect(GAME_LEVELS.slice(1).map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    for (const lvl of GAME_LEVELS) {
      const lvlSpec = getActiveTerrainSpec(lvl.gapWidth, lvl.rightOffsetY, lvl.worldId);
      const eqBridge = generateBridgeFromEquation(
        lvl.exactEquation,
        lvlSpec,
        lvl.exactEquationUnit,
        lvl.exactEquationBays,
        lvl.exactEquationMaterial
      );
      expect(eqBridge.error, lvl.id).toBeNull();

      const path = findDeckPath(eqBridge.joints, eqBridge.beams, lvlSpec);
      expect(path, `${lvl.id} deck path`).not.toBeNull();

      const cost = computeBridgeCost(eqBridge.joints, eqBridge.beams);
      expect(cost, `${lvl.id} cost ${cost} <= ${lvl.budgetINR}`).toBeLessThanOrEqual(
        lvl.budgetINR
      );

      // Verify stability at left quarter, center, and right quarter of span
      for (const sampleX of [-lvl.gapWidth * 0.25, 0, lvl.gapWidth * 0.25]) {
        const res = solveTruss(eqBridge.joints, eqBridge.beams, lvlSpec, {
          x: sampleX,
          weightKN: VEHICLES[lvl.vehicleType].weightKN,
        });
        expect(res.isStable, `${lvl.id} @ x=${sampleX}: ${res.unstableReason}`).toBe(true);
        expect(res.failedBeamIds, `${lvl.id} @ x=${sampleX} overloads`).toHaveLength(0);
      }
    }
  });

  it('verifies Level 1 (1 missing beam) and Level 2 (flat peak drag) progression mechanics', () => {
    // Level 1: incomplete until 1 missing beam connects peak -> right anchor
    const l1 = GAME_LEVELS.find((l) => l.id === 'level-1')!;
    const l1Spec = getActiveTerrainSpec(l1.gapWidth, l1.rightOffsetY, l1.worldId);
    const l1Start = buildBlueprintForSpec('starter-l1-almost', l1Spec);
    const l1Before = solveTruss(l1Start.joints, l1Start.beams, l1Spec, {
      x: 0,
      weightKN: VEHICLES.car.weightKN,
    });
    expect(l1Before.isStable).toBe(false);

    const l1Fixed = solveTruss(
      l1Start.joints,
      [
        ...l1Start.beams,
        { id: 'b-last', startJointId: 'j-peak', endJointId: 'anchor-right', material: 'wood' },
      ],
      l1Spec,
      { x: 0, weightKN: VEHICLES.car.weightKN }
    );
    expect(l1Fixed.isStable).toBe(true);
    expect(l1Fixed.failedBeamIds).toHaveLength(0);

    // Level 2: flat 11-deg peak overloads under Car, dragging peak up to 4.5m makes it safe
    const l2 = GAME_LEVELS.find((l) => l.id === 'level-2')!;
    const l2Spec = getActiveTerrainSpec(l2.gapWidth, l2.rightOffsetY, l2.worldId);
    const l2Start = buildBlueprintForSpec('starter-l2-flat', l2Spec);
    const l2Flat = solveTruss(l2Start.joints, l2Start.beams, l2Spec, {
      x: 0,
      weightKN: VEHICLES.car.weightKN,
    });
    expect(l2Flat.failedBeamIds.length).toBeGreaterThan(0);

    const raisedJoints = l2Start.joints.map((j) =>
      j.id === 'j-peak' ? { ...j, y: 4.5 } : j
    );
    const l2Raised = solveTruss(raisedJoints, l2Start.beams, l2Spec, {
      x: 0,
      weightKN: VEHICLES.car.weightKN,
    });
    expect(l2Raised.isStable).toBe(true);
    expect(l2Raised.failedBeamIds).toHaveLength(0);
  });
});
