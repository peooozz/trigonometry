import type { JointData, TerrainSpec } from '../game/types';
import { degToRad, radToDeg } from './trigHelpers';

export interface SnapOptions {
  gridStep: number; // e.g. 0.5m or 1.0m
  angleSnapDeg: number | null; // e.g. 15, 30, 45, or null for free grid
  originJoint?: JointData | null;
  existingJoints: JointData[];
  spec: TerrainSpec;
  jointSnapRadius?: number;
}

export interface SnapResult {
  x: number;
  y: number;
  snappedToJointId: string | null;
  snappedAngleDeg: number | null;
}

/**
 * Clamps point inside the playable build envelope over the canyon.
 */
export function clampToBuildEnvelope(
  x: number,
  y: number,
  spec: TerrainSpec
): { x: number; y: number } {
  const halfGap = spec.gapWidth * 0.5;
  const maxX = halfGap + 2.0;
  const minY = Math.max(spec.waterY + 1.2, Math.min(spec.leftAnchorY, spec.rightAnchorY) - 6.0);
  const maxY = Math.max(spec.leftAnchorY, spec.rightAnchorY) + 11.0;
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

/**
 * Snaps a raw cursor world position (x, y) to existing joints, polar trig angle rays, or grid.
 */
export function snapBuildPoint(
  rawX: number,
  rawY: number,
  options: SnapOptions
): SnapResult {
  const {
    gridStep,
    angleSnapDeg,
    originJoint,
    existingJoints,
    spec,
    jointSnapRadius = 0.72,
  } = options;

  // 1. Magnetic snap to existing joints first
  let closestJoint: JointData | null = null;
  let closestDist = jointSnapRadius;

  for (const joint of existingJoints) {
    if (originJoint && joint.id === originJoint.id) continue;
    const d = Math.hypot(rawX - joint.x, rawY - joint.y);
    if (d < closestDist) {
      closestDist = d;
      closestJoint = joint;
    }
  }

  if (closestJoint) {
    return {
      x: closestJoint.x,
      y: closestJoint.y,
      snappedToJointId: closestJoint.id,
      snappedAngleDeg: originJoint
        ? Math.round(
            radToDeg(Math.atan2(closestJoint.y - originJoint.y, closestJoint.x - originJoint.x)) * 10
          ) / 10
        : null,
    };
  }

  const clamped = clampToBuildEnvelope(rawX, rawY, spec);

  // 2. Polar angle snap from origin joint (great for teaching 15° / 30° / 45° / 60° triangles)
  if (originJoint && angleSnapDeg && angleSnapDeg > 0) {
    const dx = clamped.x - originJoint.x;
    const dy = clamped.y - originJoint.y;
    const rawLen = Math.hypot(dx, dy);

    if (rawLen > 0.35) {
      const rawDeg = radToDeg(Math.atan2(dy, dx));
      const snappedDeg = Math.round(rawDeg / angleSnapDeg) * angleSnapDeg;
      const snappedLen = Math.max(gridStep, Math.round(rawLen / gridStep) * gridStep);
      const rad = degToRad(snappedDeg);

      const px = Math.round((originJoint.x + snappedLen * Math.cos(rad)) * 100) / 100;
      const py = Math.round((originJoint.y + snappedLen * Math.sin(rad)) * 100) / 100;
      const finalPt = clampToBuildEnvelope(px, py, spec);

      return {
        x: finalPt.x,
        y: finalPt.y,
        snappedToJointId: null,
        snappedAngleDeg: snappedDeg,
      };
    }
  }

  // 3. Standard rectangular grid snap
  const step = Math.max(0.25, gridStep);
  const gx = Math.round(clamped.x / step) * step;
  const gy = Math.round(clamped.y / step) * step;

  return {
    x: Math.round(gx * 100) / 100,
    y: Math.round(gy * 100) / 100,
    snappedToJointId: null,
    snappedAngleDeg: null,
  };
}
