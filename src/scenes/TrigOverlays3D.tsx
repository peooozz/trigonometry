import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import { useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { computeBeamTrig, degToRad } from '../utils/trigHelpers';

const OVERLAY_Z = 1.42;

/**
 * Renders the 3D "Trig Lens" right-triangle overlay and interactive Protractor ring
 * directly onto selected/active beams and joints so learners see adjacent, opposite,
 * hypotenuse, and theta in real space.
 */
export function TrigOverlays3D() {
  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const trigLensEnabled = useBridgeStore((s) => s.trigLensEnabled);
  const protractorEnabled = useBridgeStore((s) => s.protractorEnabled);
  const selectedBeamId = useBridgeStore((s) => s.selectedBeamId);
  const selectedJointId = useBridgeStore((s) => s.selectedJointId);
  const hoveredBeamId = useBridgeStore((s) => s.hoveredBeamId);
  const beamOriginJointId = useBridgeStore((s) => s.beamOriginJointId);
  const hoverPoint = useBridgeStore((s) => s.hoverPoint);

  const activeView = useNavigationStore((s) => s.activeView);
  const colorBlindSafe = useNavigationStore((s) => s.colorBlindSafe);

  const adjColor = colorBlindSafe ? '#38BDF8' : '#2E9E78'; // Sage / Sky
  const oppColor = colorBlindSafe ? '#F59E0B' : '#E07B39'; // Warm Ochre / Terracotta
  const hypColor = '#60A5FA'; // Cobalt

  const jointMap = useMemo(() => new Map(joints.map((j) => [j.id, j])), [joints]);

  // Determine the triangle endpoints to display with Trig Lens:
  // Priority 1: Live beam placement preview (originJoint -> hoverPoint)
  // Priority 2: Hovered or selected existing beam
  const activeTriangle = useMemo(() => {
    if (!trigLensEnabled || activeView !== 'build') return null;

    if (beamOriginJointId && hoverPoint) {
      const origin = jointMap.get(beamOriginJointId);
      if (origin && Math.hypot(hoverPoint.x - origin.x, hoverPoint.y - origin.y) > 0.35) {
        return { x1: origin.x, y1: origin.y, x2: hoverPoint.x, y2: hoverPoint.y };
      }
    }

    const targetBeamId = hoveredBeamId ?? selectedBeamId;
    if (targetBeamId) {
      const beam = beams.find((b) => b.id === targetBeamId);
      if (beam) {
        const a = jointMap.get(beam.startJointId);
        const b = jointMap.get(beam.endJointId);
        if (a && b) {
          // Orient from leftmost joint so triangle reads naturally left-to-right
          return a.x <= b.x
            ? { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
            : { x1: b.x, y1: b.y, x2: a.x, y2: a.y };
        }
      }
    }
    return null;
  }, [
    trigLensEnabled,
    activeView,
    beamOriginJointId,
    hoverPoint,
    hoveredBeamId,
    selectedBeamId,
    beams,
    jointMap,
  ]);

  // Center joint for Protractor Ring
  const protractorCenter = useMemo(() => {
    if (!protractorEnabled || activeView !== 'build') return null;
    if (beamOriginJointId) return jointMap.get(beamOriginJointId) ?? null;
    if (selectedJointId) return jointMap.get(selectedJointId) ?? null;
    if (selectedBeamId) {
      const beam = beams.find((b) => b.id === selectedBeamId);
      if (beam) {
        const a = jointMap.get(beam.startJointId);
        const b = jointMap.get(beam.endJointId);
        if (a && b) return a.x <= b.x ? a : b;
      }
    }
    return null;
  }, [
    protractorEnabled,
    activeView,
    beamOriginJointId,
    selectedJointId,
    selectedBeamId,
    beams,
    jointMap,
  ]);

  const trig = useMemo(() => {
    if (!activeTriangle) return null;
    return computeBeamTrig(
      activeTriangle.x1,
      activeTriangle.y1,
      activeTriangle.x2,
      activeTriangle.y2
    );
  }, [activeTriangle]);

  // Angle arc points for Trig Lens
  const angleArcPoints = useMemo(() => {
    if (!activeTriangle || !trig || trig.length < 0.4) return null;
    const { x1, y1, x2, y2 } = activeTriangle;
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (Math.abs(dx) < 0.15 || Math.abs(dy) < 0.15) return null;

    const r = Math.min(1.5, trig.length * 0.34);
    const startAng = dx >= 0 ? 0 : Math.PI;
    const endAng = Math.atan2(dy, dx);
    let sweep = endAng - startAng;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;

    const pts: [number, number, number][] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (sweep * i) / steps;
      pts.push([x1 + r * Math.cos(a), y1 + r * Math.sin(a), OVERLAY_Z]);
    }
    const midAng = startAng + sweep * 0.5;
    const labelPos: [number, number, number] = [
      x1 + (r + 0.55) * Math.cos(midAng),
      y1 + (r + 0.55) * Math.sin(midAng),
      OVERLAY_Z,
    ];
    return { pts, labelPos };
  }, [activeTriangle, trig]);

  // Protractor ticks & ring geometry
  const protractorGeometry = useMemo(() => {
    if (!protractorCenter) return null;
    const radius = 2.4;
    const ringPts: [number, number, number][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      ringPts.push([
        protractorCenter.x + radius * Math.cos(a),
        protractorCenter.y + radius * Math.sin(a),
        OVERLAY_Z - 0.04,
      ]);
    }

    const ticks: {
      pts: [number, number, number][];
      major: boolean;
      deg: number;
      labelPos: [number, number, number];
    }[] = [];

    for (let deg = 0; deg < 360; deg += 15) {
      const rad = degToRad(deg);
      const major = deg % 45 === 0 || deg % 30 === 0;
      const inner = major ? radius - 0.28 : radius - 0.14;
      ticks.push({
        pts: [
          [
            protractorCenter.x + inner * Math.cos(rad),
            protractorCenter.y + inner * Math.sin(rad),
            OVERLAY_Z - 0.04,
          ],
          [
            protractorCenter.x + radius * Math.cos(rad),
            protractorCenter.y + radius * Math.sin(rad),
            OVERLAY_Z - 0.04,
          ],
        ],
        major,
        deg,
        labelPos: [
          protractorCenter.x + (radius + 0.35) * Math.cos(rad),
          protractorCenter.y + (radius + 0.35) * Math.sin(rad),
          OVERLAY_Z - 0.04,
        ],
      });
    }
    return { ringPts, ticks };
  }, [protractorCenter]);

  if (activeView !== 'build') return null;

  return (
    <group>
      {/* Protractor Ring */}
      {protractorGeometry && (
        <group>
          <Line
            points={protractorGeometry.ringPts}
            color="#D99B26"
            lineWidth={1.25}
            transparent
            opacity={0.55}
          />
          {protractorGeometry.ticks.map((tick) => (
            <group key={tick.deg}>
              <Line
                points={tick.pts}
                color={tick.major ? '#F5D08A' : '#94A3B8'}
                lineWidth={tick.major ? 1.4 : 0.9}
                transparent
                opacity={tick.major ? 0.72 : 0.4}
              />
              {tick.deg % 45 === 0 && (
                <Html position={tick.labelPos} center>
                  <span className="pointer-events-none select-none font-mono text-[10px] font-semibold text-amber-200/80 drop-shadow">
                    {tick.deg}°
                  </span>
                </Html>
              )}
            </group>
          ))}
        </group>
      )}

      {/* Trig Lens Right-Triangle Diagram */}
      {activeTriangle && trig && trig.length > 0.35 && (
        <group>
          {/* Hypotenuse highlight */}
          <Line
            points={[
              [activeTriangle.x1, activeTriangle.y1, OVERLAY_Z],
              [activeTriangle.x2, activeTriangle.y2, OVERLAY_Z],
            ]}
            color={hypColor}
            lineWidth={2.5}
          />

          {/* Horizontal Adjacent Leg: L * cos(theta) */}
          {trig.adjacent > 0.15 && (
            <>
              <Line
                points={[
                  [activeTriangle.x1, activeTriangle.y1, OVERLAY_Z],
                  [activeTriangle.x2, activeTriangle.y1, OVERLAY_Z],
                ]}
                color={adjColor}
                lineWidth={2.2}
                dashed
                dashSize={0.28}
                gapSize={0.16}
              />
              <Html
                position={[
                  (activeTriangle.x1 + activeTriangle.x2) * 0.5,
                  activeTriangle.y1 + (trig.dy >= 0 ? -0.48 : 0.48),
                  OVERLAY_Z,
                ]}
                center
              >
                <div className="pointer-events-none select-none whitespace-nowrap rounded-md border border-emerald-400/40 bg-[#14171C]/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 shadow">
                  Base (B) = {trig.adjacent.toFixed(2)}m
                </div>
              </Html>
            </>
          )}

          {/* Vertical Opposite Leg: L * sin(theta) */}
          {trig.opposite > 0.15 && (
            <>
              <Line
                points={[
                  [activeTriangle.x2, activeTriangle.y1, OVERLAY_Z],
                  [activeTriangle.x2, activeTriangle.y2, OVERLAY_Z],
                ]}
                color={oppColor}
                lineWidth={2.2}
                dashed
                dashSize={0.28}
                gapSize={0.16}
              />
              <Html
                position={[
                  activeTriangle.x2 + (trig.dx >= 0 ? 0.95 : -0.95),
                  (activeTriangle.y1 + activeTriangle.y2) * 0.5,
                  OVERLAY_Z,
                ]}
                center
              >
                <div className="pointer-events-none select-none whitespace-nowrap rounded-md border border-amber-400/40 bg-[#14171C]/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-300 shadow">
                  Perp (P) = {trig.opposite.toFixed(2)}m
                </div>
              </Html>
            </>
          )}

          {/* 90-degree corner marker when both legs exist */}
          {trig.adjacent > 0.4 && trig.opposite > 0.4 && (
            <Line
              points={[
                [
                  activeTriangle.x2 - Math.sign(trig.dx) * 0.32,
                  activeTriangle.y1,
                  OVERLAY_Z,
                ],
                [
                  activeTriangle.x2 - Math.sign(trig.dx) * 0.32,
                  activeTriangle.y1 + Math.sign(trig.dy) * 0.32,
                  OVERLAY_Z,
                ],
                [
                  activeTriangle.x2,
                  activeTriangle.y1 + Math.sign(trig.dy) * 0.32,
                  OVERLAY_Z,
                ],
              ]}
              color="#E2E8F0"
              lineWidth={1.4}
            />
          )}

          {/* Hypotenuse L label */}
          <Html
            position={[
              (activeTriangle.x1 + activeTriangle.x2) * 0.5,
              (activeTriangle.y1 + activeTriangle.y2) * 0.5 + 0.38,
              OVERLAY_Z,
            ]}
            center
          >
            <div className="pointer-events-none select-none whitespace-nowrap rounded-md border border-blue-400/45 bg-[#14171C]/92 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-200 shadow">
              Hyp (H) = {trig.length.toFixed(2)}m
            </div>
          </Html>

          {/* Angle arc + theta badge */}
          {angleArcPoints && (
            <>
              <Line
                points={angleArcPoints.pts}
                color="#FBBF24"
                lineWidth={2}
              />
              <Html position={angleArcPoints.labelPos} center>
                <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-amber-400/50 bg-[#14171C]/95 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 shadow">
                  θ {trig.acuteAngleDeg.toFixed(1)}°
                </div>
              </Html>
            </>
          )}
        </group>
      )}
    </group>
  );
}
