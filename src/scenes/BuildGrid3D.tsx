import { useEffect, useMemo, useRef } from 'react';
import { Line } from '@react-three/drei';
import { LabelSprite3D } from './LabelSprite3D';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { TerrainSpec } from '../game/types';
import { BEAM_MATERIALS } from '../game/materials';
import { useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';
import { snapBuildPoint } from '../utils/snapping';

interface BuildGrid3DProps {
  spec: TerrainSpec;
}

const BUILD_PLANE_Z = 1.1;

export function BuildGrid3D({ spec }: BuildGrid3DProps) {
  const activeView = useNavigationStore((s) => s.activeView);
  const simPhase = useSimulationStore((s) => s.simPhase);

  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const activeLevelId = useBridgeStore((s) => s.activeLevelId);
  const activeTool = useBridgeStore((s) => s.activeTool);
  const activeMaterial = useBridgeStore((s) => s.activeMaterial);
  const gridStep = useBridgeStore((s) => s.gridStep);
  const angleSnapDeg = useBridgeStore((s) => s.angleSnapDeg);
  const beamOriginJointId = useBridgeStore((s) => s.beamOriginJointId);
  const draggingJointId = useBridgeStore((s) => s.draggingJointId);
  const hoverPoint = useBridgeStore((s) => s.hoverPoint);

  const setHoverPoint = useBridgeStore((s) => s.setHoverPoint);
  const setBeamOriginJointId = useBridgeStore((s) => s.setBeamOriginJointId);
  const setDraggingJointId = useBridgeStore((s) => s.setDraggingJointId);
  const moveJoint = useBridgeStore((s) => s.moveJoint);
  const addOrGetJoint = useBridgeStore((s) => s.addOrGetJoint);
  const addBeamBetween = useBridgeStore((s) => s.addBeamBetween);

  const pointerDownInfo = useRef<{
    x: number;
    y: number;
    hadOriginBeforeDown: boolean;
  } | null>(null);

  const halfGap = spec.gapWidth * 0.5;
  const gridHalfW = halfGap + 2;
  const minY = Math.floor(
    Math.max(spec.waterY + 1.5, Math.min(spec.leftAnchorY, spec.rightAnchorY) - 5)
  );
  const maxY = Math.ceil(Math.max(spec.leftAnchorY, spec.rightAnchorY) + 10);

  // Cancel active beam drawing or joint drag on Escape / global pointerup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBeamOriginJointId(null);
        setDraggingJointId(null);
      }
    };
    const onWinUp = () => {
      if (useBridgeStore.getState().draggingJointId) {
        setDraggingJointId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerup', onWinUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerup', onWinUp);
    };
  }, [setBeamOriginJointId, setDraggingJointId]);

  const { minorGeom, majorGeom } = useMemo(() => {
    const minorVerts: number[] = [];
    const majorVerts: number[] = [];

    const pushSeg = (target: number[], x1: number, y1: number, x2: number, y2: number) => {
      target.push(x1, y1, -0.05, x2, y2, -0.05);
    };

    const startX = Math.ceil(-gridHalfW / gridStep) * gridStep;
    for (let x = startX; x <= gridHalfW + 0.001; x += gridStep) {
      const rx = Math.round(x * 100) / 100;
      const isMajor = Math.abs(rx % 2) < 0.01;
      pushSeg(isMajor ? majorVerts : minorVerts, rx, minY, rx, maxY);
    }

    for (let y = minY; y <= maxY + 0.001; y += gridStep) {
      const ry = Math.round(y * 100) / 100;
      const isMajor = Math.abs(ry % 2) < 0.01;
      pushSeg(isMajor ? majorVerts : minorVerts, -gridHalfW, ry, gridHalfW, ry);
    }

    const gMinor = new THREE.BufferGeometry();
    gMinor.setAttribute('position', new THREE.Float32BufferAttribute(minorVerts, 3));

    const gMajor = new THREE.BufferGeometry();
    gMajor.setAttribute('position', new THREE.Float32BufferAttribute(majorVerts, 3));

    return { minorGeom: gMinor, majorGeom: gMajor };
  }, [gridHalfW, minY, maxY, gridStep]);

  const originJoint = useMemo(
    () => joints.find((j) => j.id === beamOriginJointId) ?? null,
    [joints, beamOriginJointId]
  );

  if (activeView !== 'build' || simPhase !== 'idle') return null;

  const computeSnap = (e: ThreeEvent<PointerEvent>, excludeJointId?: string | null) => {
    const filteredJoints = excludeJointId
      ? joints.filter((j) => j.id !== excludeJointId)
      : joints;
    return snapBuildPoint(e.point.x, e.point.y, {
      gridStep,
      angleSnapDeg: excludeJointId ? null : angleSnapDeg,
      originJoint: excludeJointId ? null : originJoint,
      existingJoints: filteredJoints,
      spec,
    });
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();

    // Real-time Drag-and-Drop joint movement
    if (draggingJointId) {
      const snapped = computeSnap(e, draggingJointId);
      setHoverPoint(snapped);
      moveJoint(draggingJointId, snapped.x, snapped.y);
      return;
    }

    setHoverPoint(computeSnap(e));
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;

    if (activeTool === 'beam') {
      const snapped = computeSnap(e);
      const hadOrigin = Boolean(beamOriginJointId);
      pointerDownInfo.current = {
        x: e.clientX,
        y: e.clientY,
        hadOriginBeforeDown: hadOrigin,
      };
      // Support fluid drag-to-draw beam from an existing joint
      if (!hadOrigin && snapped.snappedToJointId) {
        setBeamOriginJointId(snapped.snappedToJointId);
      }
      return;
    }

    pointerDownInfo.current = { x: e.clientX, y: e.clientY, hadOriginBeforeDown: false };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;

    if (draggingJointId) {
      e.stopPropagation();
      setDraggingJointId(null);
      pointerDownInfo.current = null;
      return;
    }

    if (!pointerDownInfo.current) return;
    const distPx = Math.hypot(
      e.clientX - pointerDownInfo.current.x,
      e.clientY - pointerDownInfo.current.y
    );
    const { hadOriginBeforeDown } = pointerDownInfo.current;
    pointerDownInfo.current = null;

    const snapped = computeSnap(e);

    // Drag-to-draw completion when dragging from an origin joint (>12px)
    if (activeTool === 'beam' && beamOriginJointId && distPx > 12) {
      e.stopPropagation();
      const targetId = snapped.snappedToJointId ?? addOrGetJoint(snapped.x, snapped.y);
      if (targetId !== beamOriginJointId) {
        addBeamBetween(beamOriginJointId, targetId);
      }
      setBeamOriginJointId(null);
      return;
    }

    // Ignore camera orbit drags
    if (distPx > 6) return;

    e.stopPropagation();

    if (activeTool === 'joint') {
      addOrGetJoint(snapped.x, snapped.y);
      return;
    }

    if (activeTool === 'beam') {
      // If pointerDown just picked up a joint as origin, keep it ready for next click
      if (!hadOriginBeforeDown && beamOriginJointId) {
        return;
      }

      const targetId = snapped.snappedToJointId ?? addOrGetJoint(snapped.x, snapped.y);
      if (!beamOriginJointId) {
        setBeamOriginJointId(targetId);
      } else if (beamOriginJointId === targetId) {
        setBeamOriginJointId(null);
      } else {
        addBeamBetween(beamOriginJointId, targetId);
        setBeamOriginJointId(e.shiftKey ? null : targetId);
      }
    }
  };

  const matSpec = BEAM_MATERIALS[activeMaterial];

  return (
    <group>
      <lineSegments geometry={minorGeom}>
        <lineBasicMaterial color="#94A3B8" transparent opacity={0.14} />
      </lineSegments>
      <lineSegments geometry={majorGeom}>
        <lineBasicMaterial color="#CBD5E1" transparent opacity={0.28} />
      </lineSegments>

      {/* Invisible Z=1.1 build capture plane */}
      <mesh
        position={[0, (minY + maxY) * 0.5, BUILD_PLANE_Z]}
        onPointerMove={handlePointerMove}
        onPointerOut={() => {
          if (!draggingJointId) setHoverPoint(null);
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <planeGeometry args={[gridHalfW * 2, maxY - minY]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Snapped cursor node indicator */}
      {hoverPoint &&
        (activeTool === 'beam' || activeTool === 'joint' || Boolean(draggingJointId)) && (
          <mesh position={[hoverPoint.x, hoverPoint.y, BUILD_PLANE_Z + 0.12]}>
            <ringGeometry args={[0.16, 0.24, 20]} />
            <meshBasicMaterial
              color={draggingJointId ? '#38BDF8' : hoverPoint.snappedToJointId ? '#2E9E78' : '#D99B26'}
              transparent
              opacity={0.92}
            />
          </mesh>
        )}

      {/* Ghost preview beam while connecting from originJoint */}
      {activeTool === 'beam' && originJoint && hoverPoint && !draggingJointId && (
        <Line
          points={[
            [originJoint.x, originJoint.y, BUILD_PLANE_Z + 0.08],
            [hoverPoint.x, hoverPoint.y, BUILD_PLANE_Z + 0.08],
          ]}
          color={matSpec.accentColor}
          lineWidth={3}
          dashed
          dashSize={0.3}
          gapSize={0.15}
        />
      )}

      {/* Friendly Level 1 Beginner Guide showing the 1 missing beam to connect */}
      {activeLevelId === 'level-1' && (() => {
        const peak = joints.find((j) => j.id === 'j-peak');
        const right = joints.find((j) => j.id === 'anchor-right');
        if (!peak || !right) return null;
        const alreadyConnected = beams.some(
          (b) =>
            (b.startJointId === peak.id && b.endJointId === right.id) ||
            (b.startJointId === right.id && b.endJointId === peak.id)
        );
        if (alreadyConnected) return null;
        return (
          <group>
            <Line
              points={[
                [peak.x, peak.y, BUILD_PLANE_Z + 0.14],
                [right.x, right.y, BUILD_PLANE_Z + 0.14],
              ]}
              color="#FBBF24"
              lineWidth={3.2}
              dashed
              dashSize={0.38}
              gapSize={0.22}
            />
            <LabelSprite3D
              position={[
                (peak.x + right.x) * 0.5 + 0.4,
                (peak.y + right.y) * 0.5 + 0.65,
                BUILD_PLANE_Z + 0.2,
              ]}
              text="Connect Peak → Cliff"
              color="#FCD34D"
              borderColor="rgba(251, 191, 36, 0.7)"
              worldHeight={0.56}
            />
          </group>
        );
      })()}
    </group>
  );
}
