import { describe, expect, it } from 'vitest';
import { GAME_LEVELS } from '../game/levels';
import { solveTruss } from '../game/TrussSolver';
import { VEHICLES } from '../game/vehicles';
import { getActiveTerrainSpec } from '../store/graphicsStore';
import {
  evaluateMathExpression,
  generateBridgeFromEquation,
  sampleBridgeEquation,
} from './equationBridge';

describe('Equation-to-Bridge Trig Parser & Generator', () => {
  const spec = getActiveTerrainSpec(16, 0, 'foothills');

  it('evaluates trigonometric expressions in degrees and radians accurately', () => {
    expect(evaluateMathExpression('4 * sin(30)', {}, 'deg')).toBeCloseTo(2, 5);
    expect(evaluateMathExpression('10 * cos(60)', {}, 'deg')).toBeCloseTo(5, 5);
    expect(evaluateMathExpression('5 * tan(45)', {}, 'deg')).toBeCloseTo(5, 5);
    expect(evaluateMathExpression('4 * sin(pi * t)', { t: 0.5 }, 'rad')).toBeCloseTo(4, 5);
    expect(evaluateMathExpression('y = 6sin(180t)', { t: 0.5 }, 'deg')).toBeCloseTo(6, 5);
  });

  it('samples curve points cleanly across the gap', () => {
    const { points, error } = sampleBridgeEquation('4 * sin(180 * t)', spec, 'deg', 4);
    expect(error).toBeNull();
    expect(points).toHaveLength(5);
    expect(points[0].y).toBeCloseTo(0, 4);
    expect(points[2].y).toBeCloseTo(4, 4);
    expect(points[4].y).toBeCloseTo(0, 4);
  });

  it('builds a stable, drivable triangulated bridge from a sine arch equation', () => {
    const res = generateBridgeFromEquation('4.5 * sin(180 * t)', spec, 'deg', 4, 'steel');
    expect(res.error).toBeNull();
    expect(res.joints.length).toBeGreaterThanOrEqual(7);
    expect(res.beams.length).toBeGreaterThanOrEqual(11);

    const solved = solveTruss(res.joints, res.beams, spec, { x: 0, weightKN: 38 });
    expect(solved.isStable).toBe(true);
    expect(solved.failedBeamIds).toHaveLength(0);
  });

  it('builds a stable under-arch suspension truss from a negative sine equation', () => {
    const res = generateBridgeFromEquation('-4 * sin(180 * t)', spec, 'deg', 4, 'steel');
    expect(res.error).toBeNull();
    const solved = solveTruss(res.joints, res.beams, spec, { x: 0, weightKN: 14.2 });
    expect(solved.isStable).toBe(true);
    expect(solved.failedBeamIds).toHaveLength(0);
  });

  it('resolves all 11 levels (Tutorial + L1-L10) fill-in-the-blank puzzle solutions into stable bridges', () => {
    for (const lvl of GAME_LEVELS) {
      expect(lvl.puzzle, `${lvl.id} missing puzzle`).toBeDefined();
      const formula = lvl.puzzle!.formulaTemplate.replace(
        /\{([a-zA-Z0-9_]+)\}/g,
        (_, key: string) => lvl.puzzle!.solutionValues[key] ?? ''
      );
      expect(formula, lvl.id).toBe(lvl.exactEquation);

      const lvlSpec = getActiveTerrainSpec(lvl.gapWidth, lvl.rightOffsetY, lvl.worldId);
      const built = generateBridgeFromEquation(
        formula,
        lvlSpec,
        lvl.exactEquationUnit,
        lvl.exactEquationBays,
        lvl.exactEquationMaterial
      );
      expect(built.error, lvl.id).toBeNull();

      const solved = solveTruss(built.joints, built.beams, lvlSpec, {
        x: 0,
        weightKN: VEHICLES[lvl.vehicleType].weightKN,
      });
      expect(solved.isStable, lvl.id).toBe(true);
      expect(solved.failedBeamIds, lvl.id).toHaveLength(0);
    }
  });
});
