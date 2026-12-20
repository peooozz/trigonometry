import { describe, expect, it } from 'vitest';
import {
  computeBeamTrig,
  decomposeForce,
  lawOfCosinesAngle,
  lawOfCosinesSide,
  lawOfSinesSide,
  polarToCartesian,
  suspensionCableTension,
} from './trigHelpers';
import { snapBuildPoint } from './snapping';
import { buildBlueprintForSpec } from '../game/blueprints';
import { getActiveTerrainSpec } from '../store/graphicsStore';

describe('Trigonometry helpers', () => {
  it('computes right-triangle beam metrics accurately for a 3-4-5 triangle', () => {
    const trig = computeBeamTrig(0, 0, 4, 3);
    expect(trig.length).toBeCloseTo(5, 5);
    expect(trig.adjacent).toBeCloseTo(4, 5);
    expect(trig.opposite).toBeCloseTo(3, 5);
    expect(trig.cosTheta).toBeCloseTo(0.8, 5);
    expect(trig.sinTheta).toBeCloseTo(0.6, 5);
    expect(trig.tanTheta).toBeCloseTo(0.75, 5);
    expect(trig.acuteAngleDeg).toBeCloseTo(36.8699, 3);
  });

  it('converts polar coordinates (L, theta) to cartesian accurately', () => {
    const pt = polarToCartesian(-9, 0, 10, 60);
    expect(pt.x).toBeCloseTo(-4, 4);
    expect(pt.y).toBeCloseTo(8.66025, 4);
  });

  it('decomposes forces and computes suspension cable tension', () => {
    const { fx, fy } = decomposeForce(100, 30);
    expect(fx).toBeCloseTo(86.6025, 3);
    expect(fy).toBeCloseTo(50, 4);

    // W = 100 kN at 30 deg -> T = 100 / (2 * 0.5) = 100 kN
    expect(suspensionCableTension(100, 30)).toBeCloseTo(100, 4);
    // Flatter cable at 15 deg -> tension jumps sharply
    expect(suspensionCableTension(100, 15)).toBeGreaterThan(190);
  });

  it('computes Law of Sines and Law of Cosines', () => {
    const c = lawOfCosinesSide(6, 6, 60);
    expect(c).toBeCloseTo(6, 5);
    expect(lawOfCosinesAngle(6, 6, 6)).toBeCloseTo(60, 4);
    expect(lawOfSinesSide(10, 30, 90)).toBeCloseTo(20, 4);
  });
});

describe('Snapping & bridge blueprints', () => {
  const spec = getActiveTerrainSpec(18, 0, 'foothills');

  it('magnetically snaps near existing joints and snaps polar angles cleanly', () => {
    const origin = { id: 'anchor-left', x: -9, y: 0, isAnchor: true };
    const snapExisting = snapBuildPoint(-8.7, 0.2, {
      gridStep: 0.5,
      angleSnapDeg: 15,
      existingJoints: [origin],
      spec,
    });
    expect(snapExisting.snappedToJointId).toBe('anchor-left');
    expect(snapExisting.x).toBe(-9);
    expect(snapExisting.y).toBe(0);

    // Polar snap at ~45 deg and ~5m length from (-9, 0)
    const snapPolar = snapBuildPoint(-9 + 3.6, 3.5, {
      gridStep: 0.5,
      angleSnapDeg: 45,
      originJoint: origin,
      existingJoints: [origin],
      spec,
    });
    expect(snapPolar.snappedAngleDeg).toBe(45);
    expect(Math.hypot(snapPolar.x - origin.x, snapPolar.y - origin.y)).toBeCloseTo(5, 1);
  });

  it('generates exact 60-degree equilateral bays for Warren 60 blueprint', () => {
    const { joints, beams } = buildBlueprintForSpec('warren-60', spec);
    expect(joints.length).toBeGreaterThanOrEqual(8);
    expect(beams.length).toBeGreaterThanOrEqual(12);

    const jMap = new Map(joints.map((j) => [j.id, j]));
    const firstDiag = beams.find(
      (b) => b.startJointId === 'anchor-left' && !b.isDeck
    );
    expect(firstDiag).toBeDefined();
    const a = jMap.get(firstDiag!.startJointId)!;
    const b = jMap.get(firstDiag!.endJointId)!;
    const trig = computeBeamTrig(a.x, a.y, b.x, b.y);
    expect(trig.acuteAngleDeg).toBeCloseTo(60, 1);
  });
});
