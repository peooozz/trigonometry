/**
 * Real trigonometric helpers used across snapping, HUD readouts, Trig Lens, and physics.
 */

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export interface BeamTrigMetrics {
  dx: number;
  dy: number;
  length: number;
  /** Signed angle from +X axis in [-180, 180] degrees */
  signedAngleDeg: number;
  /** Acute angle from horizontal in [0, 90] degrees */
  acuteAngleDeg: number;
  /** Horizontal projection |L * cos(theta)| */
  adjacent: number;
  /** Vertical projection |L * sin(theta)| */
  opposite: number;
  sinTheta: number;
  cosTheta: number;
  tanTheta: number | null;
}

export function computeBeamTrig(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): BeamTrigMetrics {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  const signedAngleDeg = radToDeg(Math.atan2(dy, dx));
  const acuteRad = Math.atan2(Math.abs(dy), Math.abs(dx));
  const acuteAngleDeg = radToDeg(acuteRad);
  const adjacent = Math.abs(dx);
  const opposite = Math.abs(dy);
  const sinTheta = length > 1e-6 ? opposite / length : 0;
  const cosTheta = length > 1e-6 ? adjacent / length : 1;
  const tanTheta = adjacent > 1e-5 ? opposite / adjacent : null;

  return {
    dx,
    dy,
    length,
    signedAngleDeg,
    acuteAngleDeg,
    adjacent,
    opposite,
    sinTheta,
    cosTheta,
    tanTheta,
  };
}

/**
 * Computes endpoint from origin (x0, y0), length L, and signed angle (degrees from +X).
 */
export function polarToCartesian(
  x0: number,
  y0: number,
  length: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = degToRad(angleDeg);
  return {
    x: x0 + length * Math.cos(rad),
    y: y0 + length * Math.sin(rad),
  };
}

/**
 * Decomposes an axial or applied force F at angle theta (deg from horizontal).
 */
export function decomposeForce(
  forceKN: number,
  angleDeg: number
): { fx: number; fy: number } {
  const rad = degToRad(angleDeg);
  return {
    fx: forceKN * Math.cos(rad),
    fy: forceKN * Math.sin(rad),
  };
}

/**
 * Law of Cosines: returns side c opposite angle C (degrees) given sides a, b.
 */
export function lawOfCosinesSide(a: number, b: number, angleCDeg: number): number {
  const cSq = a * a + b * b - 2 * a * b * Math.cos(degToRad(angleCDeg));
  return Math.sqrt(Math.max(0, cSq));
}

/**
 * Law of Cosines: returns angle C (degrees) opposite side c given sides a, b, c.
 */
export function lawOfCosinesAngle(a: number, b: number, c: number): number {
  if (a <= 1e-6 || b <= 1e-6) return 0;
  const cosC = Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b)));
  return radToDeg(Math.acos(cosC));
}

/**
 * Law of Sines: returns side b given side a, opposite angle A (deg), and angle B (deg).
 */
export function lawOfSinesSide(a: number, angleADeg: number, angleBDeg: number): number {
  const sinA = Math.sin(degToRad(angleADeg));
  if (Math.abs(sinA) < 1e-6) return 0;
  return (a * Math.sin(degToRad(angleBDeg))) / sinA;
}

/**
 * Suspension cable tension T = W / (2 * sin(theta)) for symmetric sag/inclination angle.
 */
export function suspensionCableTension(weightKN: number, angleDeg: number): number {
  const sinT = Math.sin(degToRad(Math.max(1, Math.min(89, angleDeg))));
  return weightKN / (2 * sinT);
}
