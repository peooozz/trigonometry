import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildBlueprintForSpec } from '../game/blueprints';
import { GAME_LEVELS } from '../game/levels';
import { findDeckPath, solveTruss } from '../game/TrussSolver';
import { VEHICLES } from '../game/vehicles';
import { LabelSprite3D } from '../scenes/LabelSprite3D';
import { computeBridgeCost, useBridgeStore } from '../store/bridgeStore';
import { getActiveTerrainSpec } from '../store/graphicsStore';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { HomeOverlay } from '../ui/HomeOverlay';
import { TopNavBar } from '../ui/TopNavBar';
import { generateBridgeFromEquation } from './equationBridge';

function resolvePuzzleFormula(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => values[key] ?? '');
}

describe('All 11 levels playability, starter blueprints, and UI safety check', () => {
  it('renders Home UI, ErrorBoundary, and SSR-safe LabelSprite3D without throwing', () => {
    const homeHtml = renderToStaticMarkup(<HomeOverlay />);
    const navHtml = renderToStaticMarkup(<TopNavBar />);
    const boundaryHtml = renderToStaticMarkup(
      <ErrorBoundary>
        <div>ok</div>
      </ErrorBoundary>
    );
    const labelHtml = renderToStaticMarkup(
      <LabelSprite3D position={[0, 1, 0]} text="Connect Peak -> Cliff" />
    );

    expect(homeHtml).toContain('SpanMaster');
    expect(homeHtml).toContain('Play L1');
    expect(navHtml).toContain('SpanMaster');
    expect(boundaryHtml).toContain('ok');
    expect(labelHtml).toBe('');
  });

  it('verifies startLevel initializes cleanly and every level (Tutorial + L1..L10) is unique, playable & winnable', () => {
    expect(GAME_LEVELS).toHaveLength(11);
    const uniqueEquations = new Set(GAME_LEVELS.map((l) => l.exactEquation.replace(/\s+/g, '')));
    expect(uniqueEquations.size).toBe(GAME_LEVELS.length);

    for (const lvl of GAME_LEVELS) {
      const spec = getActiveTerrainSpec(lvl.gapWidth, lvl.rightOffsetY, lvl.worldId);
      useBridgeStore.getState().startLevel(lvl, spec);
      const state = useBridgeStore.getState();

      expect(state.activeLevelId).toBe(lvl.id);
      expect(state.joints.length).toBeGreaterThanOrEqual(2);

      // Verify starter blueprint builds cleanly
      const starter = buildBlueprintForSpec(lvl.starterBlueprint, spec);
      expect(starter.joints.some((j) => j.id === 'anchor-left')).toBe(true);
      expect(starter.joints.some((j) => j.id === 'anchor-right')).toBe(true);

      // Verify puzzle solution is winnable within budget and vehicle climb limits
      expect(lvl.puzzle, `${lvl.id} puzzle missing`).toBeTruthy();
      const expr = resolvePuzzleFormula(lvl.puzzle!.formulaTemplate, lvl.puzzle!.solutionValues);
      const built = generateBridgeFromEquation(
        expr,
        spec,
        lvl.exactEquationUnit,
        lvl.exactEquationBays,
        lvl.exactEquationMaterial
      );
      expect(built.error, `${lvl.id} puzzle expr`).toBeNull();

      const deck = findDeckPath(built.joints, built.beams, spec);
      expect(deck, `${lvl.id} deck`).not.toBeNull();

      const vehicle = VEHICLES[lvl.vehicleType];
      for (const seg of deck!) {
        expect(Math.abs(seg.slopeAngleDeg)).toBeLessThanOrEqual(vehicle.maxSlopeDeg);
      }

      const cost = computeBridgeCost(built.joints, built.beams);
      expect(cost, `${lvl.id} budget`).toBeLessThanOrEqual(lvl.budgetINR);

      // Full continuous crossing sweep across the entire span
      for (const factor of [-0.45, -0.35, -0.25, -0.1, 0, 0.1, 0.25, 0.35, 0.45]) {
        const res = solveTruss(built.joints, built.beams, spec, {
          x: lvl.gapWidth * factor,
          weightKN: vehicle.weightKN,
        });
        expect(res.isStable, `${lvl.id} @ ${factor}`).toBe(true);
        expect(res.failedBeamIds, `${lvl.id} @ ${factor}`).toHaveLength(0);
      }
    }
  });

  it('verifies manual build solutions pass Level 1 (1 beam), Level 2 (drag peak), and Level 5 (upgrade steel)', () => {
    // Level 1 manual: add 1 missing wood beam from j-peak -> anchor-right
    const l1 = GAME_LEVELS[1];
    const l1Spec = getActiveTerrainSpec(l1.gapWidth, l1.rightOffsetY, l1.worldId);
    useBridgeStore.getState().startLevel(l1, l1Spec);
    useBridgeStore.getState().addBeamBetween('j-peak', 'anchor-right');
    const s1 = useBridgeStore.getState();
    expect(findDeckPath(s1.joints, s1.beams, l1Spec)).not.toBeNull();
    expect(computeBridgeCost(s1.joints, s1.beams)).toBeLessThanOrEqual(l1.budgetINR);
    for (const x of [-4, 0, 4]) {
      const r = solveTruss(s1.joints, s1.beams, l1Spec, { x, weightKN: VEHICLES.car.weightKN });
      expect(r.isStable).toBe(true);
      expect(r.failedBeamIds).toHaveLength(0);
    }

    // Level 2 manual: drag j-peak up to 4.5m
    const l2 = GAME_LEVELS[2];
    const l2Spec = getActiveTerrainSpec(l2.gapWidth, l2.rightOffsetY, l2.worldId);
    useBridgeStore.getState().startLevel(l2, l2Spec);
    useBridgeStore.getState().moveJoint('j-peak', 0, 4.5);
    const s2 = useBridgeStore.getState();
    expect(computeBridgeCost(s2.joints, s2.beams)).toBeLessThanOrEqual(l2.budgetINR);
    for (const x of [-5, 0, 5]) {
      const r = solveTruss(s2.joints, s2.beams, l2Spec, { x, weightKN: VEHICLES.car.weightKN });
      expect(r.isStable).toBe(true);
      expect(r.failedBeamIds).toHaveLength(0);
    }

    // Level 5 manual: upgrade king-post beams to steel for Cargo Truck
    const l5 = GAME_LEVELS[5];
    const l5Spec = getActiveTerrainSpec(l5.gapWidth, l5.rightOffsetY, l5.worldId);
    useBridgeStore.getState().startLevel(l5, l5Spec);
    for (const b of useBridgeStore.getState().beams) {
      useBridgeStore.getState().updateBeamMaterial(b.id, 'steel');
    }
    const s5 = useBridgeStore.getState();
    expect(computeBridgeCost(s5.joints, s5.beams)).toBeLessThanOrEqual(l5.budgetINR);
    for (const x of [-6, 0, 6]) {
      const r = solveTruss(s5.joints, s5.beams, l5Spec, { x, weightKN: VEHICLES.truck.weightKN });
      expect(r.isStable).toBe(true);
      expect(r.failedBeamIds).toHaveLength(0);
    }
  });
});
