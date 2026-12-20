import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralPBR } from '../assets/proceduralTextures';
import { BEAM_MATERIALS } from '../game/materials';
import type { BeamData, JointData } from '../game/types';
import { useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { useSimulationStore } from '../store/simulationStore';

interface BridgeMesh3DProps {
  anisotropy: number;
  shadowsEnabled: boolean;
}

const TRUSS_HALF_Z = 1.1;
const DEFLECTION_VISUAL_SCALE = 14;

function getStressColor(
  ratio: number,
  isSlack: boolean,
  colorBlindSafe: boolean
): string {
  if (isSlack) return '#64748B';
  if (colorBlindSafe) {
    if (ratio < 0.35) return '#2B8CBE'; // Cool blue safe
    if (ratio < 0.65) return '#E6AB02'; // Amber moderate
    if (ratio < 0.88) return '#D95F02'; // Deep orange high
    return '#E7298A'; // Vivid magenta critical
  }
  if (ratio < 0.35) return '#2E9E78'; // Emerald safe
  if (ratio < 0.65) return '#D4B12A'; // Warm yellow
  if (ratio < 0.88) return '#EA7326'; // Orange
  return '#E03E36'; // Critical red
}

function BeamMember3D({
  beam,
  start,
  end,
  isSelected,
  isHovered,
  stressRatio,
  isSlack,
  showStress,
  colorBlindSafe,
  isNewlyAdded,
  shadowsEnabled,
  woodPBR,
  steelPBR,
  ropePBR,
  onSelect,
  onHover,
  blockGridPointer,
}: {
  beam: BeamData;
  start: { x: number; y: number };
  end: { x: number; y: number };
  isSelected: boolean;
  isHovered: boolean;
  stressRatio: number;
  isSlack: boolean;
  showStress: boolean;
  colorBlindSafe: boolean;
  isNewlyAdded: boolean;
  shadowsEnabled: boolean;
  woodPBR: ReturnType<typeof getProceduralPBR>;
  steelPBR: ReturnType<typeof getProceduralPBR>;
  ropePBR: ReturnType<typeof getProceduralPBR>;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
  blockGridPointer: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const spawnProgress = useRef(isNewlyAdded ? 0.05 : 1);

  useFrame((state, delta) => {
    // Smooth animated construction pop-in for newly placed beams
    if (spawnProgress.current < 1 && groupRef.current) {
      spawnProgress.current = Math.min(1, spawnProgress.current + delta * 5.2);
      const t = 1 - Math.pow(1 - spawnProgress.current, 3);
      groupRef.current.scale.set(t, 1 + (1 - t) * 0.25, 1);
    } else if (groupRef.current && groupRef.current.scale.x !== 1) {
      groupRef.current.scale.set(1, 1, 1);
    }

    // Pulsing warning glow near material failure
    if (showStress && stressRatio >= 0.85) {
      const pulse = 0.45 + 0.35 * Math.sin(state.clock.elapsedTime * 10);
      for (const m of pulseMatRefs.current) {
        if (m) m.emissiveIntensity = pulse;
      }
    }
  });

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const midX = (start.x + end.x) * 0.5;
  const midY = (start.y + end.y) * 0.5;

  const matSpec = BEAM_MATERIALS[beam.material];
  const pbr =
    beam.material === 'wood'
      ? woodPBR
      : beam.material === 'steel'
        ? steelPBR
        : ropePBR;

  const baseColor = showStress
    ? getStressColor(stressRatio, isSlack, colorBlindSafe)
    : matSpec.swatchColor;

  const highlightEmissive =
    showStress && stressRatio >= 0.85
      ? '#EF4444'
      : isSelected
        ? '#D99B26'
        : isHovered
          ? '#3B7DD8'
          : '#000000';
  const emissiveIntensity =
    showStress && stressRatio >= 0.85
      ? 0.5
      : isSelected
        ? 0.35
        : isHovered
          ? 0.25
          : 0;

  if (length < 0.05) return null;

  return (
    <group
      ref={groupRef}
      position={[midX, midY, 0]}
      rotation={[0, 0, angle]}
      onPointerDown={(e) => {
        if (blockGridPointer) e.stopPropagation();
      }}
      onPointerUp={(e) => {
        if (blockGridPointer) e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHover(false);
      }}
    >
      {/* Front & back twin truss members at z = ±TRUSS_HALF_Z */}
      {[-TRUSS_HALF_Z, TRUSS_HALF_Z].map((zOff, idx) => (
        <mesh
          key={zOff}
          position={[0, 0, zOff]}
          rotation={[0, 0, beam.material === 'cable' ? Math.PI / 2 : 0]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
        >
          {beam.material === 'cable' ? (
            <cylinderGeometry args={[matSpec.radius, matSpec.radius, length, 8]} />
          ) : (
            <boxGeometry args={[length, matSpec.radius * 2, matSpec.radius * 1.85]} />
          )}
          <meshStandardMaterial
            ref={(el) => {
              pulseMatRefs.current[idx] = el;
            }}
            color={baseColor}
            map={pbr.map}
            normalMap={pbr.normalMap}
            roughnessMap={pbr.roughnessMap}
            aoMap={pbr.aoMap}
            roughness={matSpec.roughness}
            metalness={matSpec.metalness}
            emissive={highlightEmissive}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
      ))}

      {/* Transverse deck roadway slab & curbs when marked as drivable deck */}
      {beam.isDeck && (
        <group position={[0, -0.02, 0]}>
          <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <boxGeometry args={[Math.max(0.1, length - 0.06), 0.14, TRUSS_HALF_Z * 2 + 0.1]} />
            <meshStandardMaterial
              color="#3E444E"
              map={steelPBR.map}
              normalMap={steelPBR.normalMap}
              roughness={0.78}
              metalness={0.28}
              emissive={isSelected ? '#D99B26' : '#000000'}
              emissiveIntensity={isSelected ? 0.25 : 0}
            />
          </mesh>
          <mesh position={[0, 0.075, 0]}>
            <boxGeometry args={[Math.max(0.1, length * 0.7), 0.012, 0.1]} />
            <meshStandardMaterial color="#E0AF3E" roughness={0.6} />
          </mesh>
        </group>
      )}

      {/* Invisible wider hit-target cylinder for effortless mouse/touch selection */}
      <mesh position={[0, 0, TRUSS_HALF_Z]} rotation={[0, 0, Math.PI / 2]} visible={false}>
        <cylinderGeometry args={[0.38, 0.38, length, 6]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}

export function BridgeMesh3D({ anisotropy, shadowsEnabled }: BridgeMesh3DProps) {
  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const activeTool = useBridgeStore((s) => s.activeTool);
  const selectedBeamId = useBridgeStore((s) => s.selectedBeamId);
  const selectedJointId = useBridgeStore((s) => s.selectedJointId);
  const hoveredBeamId = useBridgeStore((s) => s.hoveredBeamId);
  const hoveredJointId = useBridgeStore((s) => s.hoveredJointId);
  const beamOriginJointId = useBridgeStore((s) => s.beamOriginJointId);
  const draggingJointId = useBridgeStore((s) => s.draggingJointId);
  const lastAddedBeamId = useBridgeStore((s) => s.lastAddedBeamId);

  const selectBeam = useBridgeStore((s) => s.selectBeam);
  const selectJoint = useBridgeStore((s) => s.selectJoint);
  const setHoveredBeamId = useBridgeStore((s) => s.setHoveredBeamId);
  const setHoveredJointId = useBridgeStore((s) => s.setHoveredJointId);
  const setDraggingJointId = useBridgeStore((s) => s.setDraggingJointId);
  const pushHistory = useBridgeStore((s) => s.pushHistory);
  const removeBeam = useBridgeStore((s) => s.removeBeam);
  const removeJoint = useBridgeStore((s) => s.removeJoint);

  const activeView = useNavigationStore((s) => s.activeView);
  const colorBlindSafe = useNavigationStore((s) => s.colorBlindSafe);

  const simPhase = useSimulationStore((s) => s.simPhase);
  const showStressInBuild = useSimulationStore((s) => s.showStressInBuild);
  const activeSolve = useSimulationStore((s) => s.activeSolve);

  const isBuildMode = activeView === 'build' && simPhase === 'idle';
  const showStress =
    simPhase === 'driving' || (activeView === 'build' && showStressInBuild);

  const woodPBR = useMemo(() => getProceduralPBR('wood', 2, 1, anisotropy), [anisotropy]);
  const steelPBR = useMemo(() => getProceduralPBR('steel', 2, 1, anisotropy), [anisotropy]);
  const ropePBR = useMemo(() => getProceduralPBR('rope', 4, 1, anisotropy), [anisotropy]);

  // Compute flexed visual positions of joints from solver displacements
  const flexedJointMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number; raw: JointData }>();
    for (const j of joints) {
      const disp = showStress && activeSolve?.isStable ? activeSolve.joints[j.id] : null;
      const dx = disp ? Math.max(-0.45, Math.min(0.45, disp.ux * DEFLECTION_VISUAL_SCALE)) : 0;
      const dy = disp ? Math.max(-0.55, Math.min(0.55, disp.uy * DEFLECTION_VISUAL_SCALE)) : 0;
      map.set(j.id, { x: j.x + dx, y: j.y + dy, raw: j });
    }
    return map;
  }, [joints, activeSolve, showStress]);

  // During collapse, dynamic Rapier debris beams replace the intact bridge
  if (simPhase === 'collapsed') return null;

  const handleBeamClick = (beamId: string) => {
    if (!isBuildMode) return;
    if (activeTool === 'erase') {
      removeBeam(beamId);
      return;
    }
    selectBeam(beamId);
  };

  const handleJointClick = (joint: JointData) => {
    if (!isBuildMode) return;
    if (activeTool === 'erase') {
      removeJoint(joint.id);
      return;
    }
    if (activeTool === 'select' || activeTool === 'move') {
      selectJoint(joint.id);
    }
  };

  return (
    <group>
      {/* Structural Beams */}
      {beams.map((beam) => {
        const start = flexedJointMap.get(beam.startJointId);
        const end = flexedJointMap.get(beam.endJointId);
        if (!start || !end) return null;
        const solveRes = activeSolve?.beams[beam.id];
        return (
          <BeamMember3D
            key={beam.id}
            beam={beam}
            start={start}
            end={end}
            isSelected={isBuildMode && selectedBeamId === beam.id}
            isHovered={isBuildMode && hoveredBeamId === beam.id}
            stressRatio={solveRes ? solveRes.stressRatio : 0}
            isSlack={solveRes ? solveRes.isSlack : false}
            showStress={showStress && Boolean(solveRes)}
            colorBlindSafe={colorBlindSafe}
            isNewlyAdded={beam.id === lastAddedBeamId}
            shadowsEnabled={shadowsEnabled}
            woodPBR={woodPBR}
            steelPBR={steelPBR}
            ropePBR={ropePBR}
            onSelect={() => handleBeamClick(beam.id)}
            onHover={(hovering) => setHoveredBeamId(hovering ? beam.id : null)}
            blockGridPointer={
              isBuildMode &&
              !draggingJointId &&
              (activeTool === 'move' || activeTool === 'select' || activeTool === 'erase')
            }
          />
        );
      })}

      {/* Truss Pin Joints */}
      {joints.map((joint) => {
        const flexed = flexedJointMap.get(joint.id);
        const jx = flexed ? flexed.x : joint.x;
        const jy = flexed ? flexed.y : joint.y;

        const isOrigin = isBuildMode && beamOriginJointId === joint.id;
        const isDragging = isBuildMode && draggingJointId === joint.id;
        const isSelected = isBuildMode && selectedJointId === joint.id;
        const isHovered = isBuildMode && hoveredJointId === joint.id;

        const pinColor = joint.isAnchor
          ? '#D99B26'
          : isDragging
            ? '#38BDF8'
            : isOrigin
              ? '#2E9E78'
              : isSelected
                ? '#3B7DD8'
                : '#9AA5B4';

        return (
          <group
            key={joint.id}
            position={[jx, jy, 0]}
            onPointerDown={(e) => {
              if (!isBuildMode || e.button !== 0) return;
              if (activeTool === 'move' && !joint.isAnchor) {
                e.stopPropagation();
                pushHistory();
                setDraggingJointId(joint.id);
                selectJoint(joint.id);
              }
            }}
            onClick={(e) => {
              if (activeTool === 'select' || activeTool === 'erase' || activeTool === 'move') {
                e.stopPropagation();
                handleJointClick(joint);
              }
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredJointId(joint.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredJointId(null);
            }}
          >
            {/* Cross-tie axle bar spanning front and back truss planes */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={shadowsEnabled}>
              <cylinderGeometry args={[0.075, 0.075, TRUSS_HALF_Z * 2 + 0.12, 10]} />
              <meshStandardMaterial color="#4A5462" metalness={0.85} roughness={0.32} />
            </mesh>

            {/* Twin machined gusset pin caps */}
            {[-TRUSS_HALF_Z, TRUSS_HALF_Z].map((zOff) => (
              <mesh
                key={zOff}
                position={[0, 0, zOff]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow={shadowsEnabled}
              >
                <cylinderGeometry
                  args={[
                    joint.isAnchor ? 0.24 : 0.19,
                    joint.isAnchor ? 0.24 : 0.19,
                    0.24,
                    16,
                  ]}
                />
                <meshStandardMaterial
                  color={pinColor}
                  metalness={0.72}
                  roughness={0.28}
                  emissive={isDragging || isOrigin || isSelected || isHovered ? pinColor : '#000000'}
                  emissiveIntensity={isDragging || isOrigin ? 0.6 : isSelected || isHovered ? 0.35 : 0}
                />
              </mesh>
            ))}

            {/* Selection / Origin / Drag halo ring */}
            {(isDragging || isOrigin || isSelected || isHovered) && (
              <mesh position={[0, 0, TRUSS_HALF_Z + 0.16]}>
                <ringGeometry args={[0.28, 0.37, 24]} />
                <meshBasicMaterial
                  color={isDragging ? '#38BDF8' : isOrigin ? '#2E9E78' : isSelected ? '#D99B26' : '#E5E7EB'}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}

            {/* Larger invisible touch/click target (active in select/move/erase modes) */}
            {(activeTool === 'select' || activeTool === 'move' || activeTool === 'erase') && (
              <mesh position={[0, 0, TRUSS_HALF_Z]} visible={false}>
                <sphereGeometry args={[0.48, 8, 8]} />
                <meshBasicMaterial />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
