import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';

const ARROW_Z = 1.46;

function VectorArrow3D({
  start,
  end,
  color,
  headSize = 0.22,
}: {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  headSize?: number;
}) {
  const dir = useMemo(() => {
    const v = new THREE.Vector3(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
    return v.length() > 0.01 ? v.normalize() : new THREE.Vector3(1, 0, 0);
  }, [start, end]);

  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [dir]);

  const len = Math.hypot(end[0] - start[0], end[1] - start[1]);
  if (len < 0.15) return null;

  return (
    <group>
      <Line points={[start, end]} color={color} lineWidth={2.4} />
      <mesh position={end} quaternion={quat}>
        <coneGeometry args={[headSize * 0.52, headSize, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/**
 * Displays live solver axial forces and decomposed Fx = F·cos(θ), Fy = F·sin(θ) arrows.
 */
export function ForceArrows3D() {
  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const selectedBeamId = useBridgeStore((s) => s.selectedBeamId);
  const hoveredBeamId = useBridgeStore((s) => s.hoveredBeamId);

  const activeView = useNavigationStore((s) => s.activeView);
  const colorBlindSafe = useNavigationStore((s) => s.colorBlindSafe);

  const activeSolve = useSimulationStore((s) => s.activeSolve);
  const showForceArrows = useSimulationStore((s) => s.showForceArrows);
  const simPhase = useSimulationStore((s) => s.simPhase);

  const jointMap = useMemo(() => new Map(joints.map((j) => [j.id, j])), [joints]);

  if (activeView !== 'build' || !showForceArrows || !activeSolve || simPhase === 'collapsed') {
    return null;
  }

  // Pick highlighted beam or highest-stressed active beam
  let focusBeamId = hoveredBeamId ?? selectedBeamId;
  if (!focusBeamId || !activeSolve.beams[focusBeamId]) {
    let bestRatio = -1;
    for (const bRes of Object.values(activeSolve.beams)) {
      if (bRes.stressRatio > bestRatio) {
        bestRatio = bRes.stressRatio;
        focusBeamId = bRes.beamId;
      }
    }
  }

  const focusBeam = focusBeamId ? beams.find((b) => b.id === focusBeamId) : null;
  const focusRes = focusBeamId ? activeSolve.beams[focusBeamId] : null;
  if (!focusBeam || !focusRes || Math.abs(focusRes.axialForceKN) < 0.2) return null;

  const a = jointMap.get(focusBeam.startJointId);
  const b = jointMap.get(focusBeam.endJointId);
  if (!a || !b) return null;

  const uA = activeSolve.joints[a.id];
  const uB = activeSolve.joints[b.id];
  const defScale = 12;
  const ax = a.x + (uA ? Math.max(-0.5, Math.min(0.5, uA.ux * defScale)) : 0);
  const ay = a.y + (uA ? Math.max(-0.5, Math.min(0.5, uA.uy * defScale)) : 0);
  const bx = b.x + (uB ? Math.max(-0.5, Math.min(0.5, uB.ux * defScale)) : 0);
  const by = b.y + (uB ? Math.max(-0.5, Math.min(0.5, uB.uy * defScale)) : 0);

  const isTension = focusRes.axialForceKN >= 0;
  const tensionColor = colorBlindSafe ? '#38BDF8' : '#2E9E78';
  const compColor = colorBlindSafe ? '#F43F5E' : '#E07B39';
  const axialColor = isTension ? tensionColor : compColor;

  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 0.2) return null;
  const ux = dx / len;
  const uy = dy / len;

  // Scale visual arrow length cleanly with kN
  const arrowLen = Math.min(2.6, Math.max(0.85, Math.abs(focusRes.axialForceKN) * 0.045));

  // Show axial arrows from the leftmost joint (pushing inward on compression, pulling outward on tension)
  const dirSign = isTension ? 1 : -1;
  const startPt: [number, number, number] = [ax, ay, ARROW_Z];
  const axialTip: [number, number, number] = [
    ax + ux * dirSign * arrowLen,
    ay + uy * dirSign * arrowLen,
    ARROW_Z,
  ];
  const fxTip: [number, number, number] = [
    ax + ux * dirSign * arrowLen,
    ay,
    ARROW_Z,
  ];
  const fyTip: [number, number, number] = [
    ax,
    ay + uy * dirSign * arrowLen,
    ARROW_Z,
  ];

  const showDecomposed = focusRes.angleDeg > 6 && focusRes.angleDeg < 84;

  return (
    <group>
      {/* Axial Force F vector */}
      <VectorArrow3D start={startPt} end={axialTip} color={axialColor} />

      {/* Decomposed Fx & Fy vectors */}
      {showDecomposed && (
        <>
          <VectorArrow3D start={startPt} end={fxTip} color="#2E9E78" headSize={0.18} />
          <VectorArrow3D start={startPt} end={fyTip} color="#D99B26" headSize={0.18} />

          <Html position={[fxTip[0], fxTip[1] - 0.35, ARROW_Z]} center>
            <div className="pointer-events-none select-none whitespace-nowrap rounded bg-[#14171C]/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2E9E78] ring-1 ring-[#2E9E78]/40">
              Fx {focusRes.fxKN.toFixed(1)} kN
            </div>
          </Html>
          <Html position={[fyTip[0] - 0.65, fyTip[1], ARROW_Z]} center>
            <div className="pointer-events-none select-none whitespace-nowrap rounded bg-[#14171C]/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#D99B26] ring-1 ring-[#D99B26]/40">
              Fy {focusRes.fyKN.toFixed(1)} kN
            </div>
          </Html>
        </>
      )}

      {/* Mid-beam Tension / Compression & Force badge */}
      <Html position={[(ax + bx) * 0.5, (ay + by) * 0.5 - 0.36, ARROW_Z]} center>
        <div
          className="pointer-events-none select-none whitespace-nowrap rounded-full bg-[#14171C]/92 px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg"
          style={{
            color: axialColor,
            border: `1px solid ${axialColor}66`,
          }}
        >
          {isTension ? 'T' : 'C'} {Math.abs(focusRes.axialForceKN).toFixed(1)} kN (
          {Math.round(focusRes.stressRatio * 100)}%)
        </div>
      </Html>
    </group>
  );
}
