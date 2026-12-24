import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, Physics, type RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { BEAM_MATERIALS } from '../game/materials';
import { findDeckPath, solveTruss } from '../game/TrussSolver';
import type { BeamData, JointData, TerrainSpec } from '../game/types';
import { VEHICLES, type VehicleType } from '../game/vehicles';
import { computeBridgeCost, useBridgeStore } from '../store/bridgeStore';
import { useNavigationStore } from '../store/navigationStore';
import { buildFailedDetail, useSimulationStore } from '../store/simulationStore';
import { emitParticleBurst } from './Particles3D';

interface VehicleTest3DProps {
  spec: TerrainSpec;
  shadowsEnabled: boolean;
}

interface DebrisPiece {
  key: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  length: number;
  radius: number;
  color: string;
  isCable: boolean;
  linVel: [number, number, number];
  angVel: [number, number, number];
}

function VehicleMesh({
  type,
  isDriving,
  shadowsEnabled,
}: {
  type: VehicleType;
  isDriving: boolean;
  shadowsEnabled: boolean;
}) {
  const isTruck = type === 'truck';
  const spec = VEHICLES[type];
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame((_, delta) => {
    if (!isDriving) return;
    const spin = (spec.speedMS * Math.min(delta, 0.05)) / spec.wheelRadius;
    for (const w of wheelRefs.current) {
      if (w) w.rotation.z -= spin;
    }
  });

  const wheelPositions: [number, number, number][] = isTruck
    ? [
        [-1.35, spec.wheelRadius, 0.78],
        [-1.35, spec.wheelRadius, -0.78],
        [0.45, spec.wheelRadius, 0.78],
        [0.45, spec.wheelRadius, -0.78],
        [1.35, spec.wheelRadius, 0.78],
        [1.35, spec.wheelRadius, -0.78],
      ]
    : [
        [-0.86, spec.wheelRadius, 0.7],
        [-0.86, spec.wheelRadius, -0.7],
        [0.86, spec.wheelRadius, 0.7],
        [0.86, spec.wheelRadius, -0.7],
      ];

  return (
    <group>
      {isTruck ? (
        <>
          {/* Heavy Steel Ladder Chassis */}
          <mesh position={[0, 0.46, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[4.15, 0.22, 1.56]} />
            <meshStandardMaterial color="#1F242B" metalness={0.7} roughness={0.4} />
          </mesh>
          {/* Rear Bumper & Mudflaps */}
          <mesh position={[-2.08, 0.42, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.12, 0.22, 1.62]} />
            <meshStandardMaterial color="#B91C1C" roughness={0.5} />
          </mesh>
          {/* Cargo Carrier Body with Indian Highway Saffron & Emerald Accents */}
          <mesh position={[-0.62, 1.24, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[2.82, 1.38, 1.68]} />
            <meshPhysicalMaterial
              color="#EAE3D2"
              roughness={0.48}
              metalness={0.1}
              clearcoat={0.25}
            />
          </mesh>
          {/* Decorative Painted Side Stripes */}
          {[-0.85, 0.85].map((zSide) => (
            <group key={zSide}>
              <mesh position={[-0.62, 1.66, zSide]}>
                <boxGeometry args={[2.84, 0.14, 0.03]} />
                <meshStandardMaterial color="#EA580C" roughness={0.4} />
              </mesh>
              <mesh position={[-0.62, 0.86, zSide]}>
                <boxGeometry args={[2.84, 0.12, 0.03]} />
                <meshStandardMaterial color="#15803D" roughness={0.45} />
              </mesh>
            </group>
          ))}
          {/* Ribbed Tarpaulin Arch Roof */}
          <mesh position={[-0.62, 1.98, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[2.76, 0.14, 1.6]} />
            <meshStandardMaterial color="#C28B38" roughness={0.65} />
          </mesh>
          {/* Sculpted Truck Cab */}
          <mesh position={[1.38, 1.08, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[1.18, 1.14, 1.6]} />
            <meshPhysicalMaterial
              color={spec.bodyColor}
              roughness={0.28}
              metalness={0.45}
              clearcoat={0.7}
              clearcoatRoughness={0.2}
            />
          </mesh>
          {/* Cab Sun Visor & Roof Carrier */}
          <mesh position={[1.82, 1.68, 0]}>
            <boxGeometry args={[0.38, 0.08, 1.56]} />
            <meshStandardMaterial color="#D97706" roughness={0.35} />
          </mesh>
          {/* Chrome Front Grille */}
          <mesh position={[1.98, 0.78, 0]}>
            <boxGeometry args={[0.06, 0.44, 1.15]} />
            <meshStandardMaterial color="#D1D5DB" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Vertical Exhaust Stack */}
          <mesh position={[0.78, 1.62, -0.82]}>
            <cylinderGeometry args={[0.045, 0.055, 1.1, 8]} />
            <meshStandardMaterial color="#9CA3AF" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Side Mirrors */}
          {[-0.88, 0.88].map((zOff) => (
            <mesh key={zOff} position={[1.72, 1.25, zOff]}>
              <boxGeometry args={[0.08, 0.24, 0.14]} />
              <meshStandardMaterial color="#1F242B" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
          {/* Windshield */}
          <mesh position={[1.92, 1.28, 0]}>
            <boxGeometry args={[0.14, 0.48, 1.38]} />
            <meshPhysicalMaterial
              color="#111C28"
              roughness={0.08}
              metalness={0.85}
              clearcoat={1}
            />
          </mesh>
          {/* Glowing Headlights */}
          {[-0.54, 0.54].map((zOff) => (
            <mesh key={zOff} position={[1.99, 0.68, zOff]}>
              <boxGeometry args={[0.06, 0.16, 0.24]} />
              <meshStandardMaterial
                color="#FFF8DF"
                emissive="#FFE89E"
                emissiveIntensity={2.3}
              />
            </mesh>
          ))}
        </>
      ) : (
        <>
          {/* Compact Hatchback Lower Chassis */}
          <mesh position={[0, 0.44, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[2.72, 0.44, 1.5]} />
            <meshPhysicalMaterial
              color={spec.bodyColor}
              roughness={0.22}
              metalness={0.5}
              clearcoat={0.85}
              clearcoatRoughness={0.14}
            />
          </mesh>
          {/* Sculpted Front Hood Slope */}
          <mesh position={[0.96, 0.62, 0]} rotation={[0, 0, -0.14]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.78, 0.16, 1.42]} />
            <meshPhysicalMaterial
              color={spec.bodyColor}
              roughness={0.22}
              metalness={0.5}
              clearcoat={0.85}
            />
          </mesh>
          {/* Cabin Greenhouse */}
          <mesh position={[-0.18, 0.85, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[1.48, 0.44, 1.28]} />
            <meshPhysicalMaterial
              color="#2E64AA"
              roughness={0.2}
              metalness={0.48}
              clearcoat={0.85}
            />
          </mesh>
          {/* Roof Rails */}
          {[-0.48, 0.48].map((zRail) => (
            <mesh key={zRail} position={[-0.2, 1.09, zRail]}>
              <boxGeometry args={[1.15, 0.04, 0.06]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
            </mesh>
          ))}
          {/* Windshield & Rear Window */}
          <mesh position={[0.48, 0.84, 0]} rotation={[0, 0, -0.4]}>
            <boxGeometry args={[0.46, 0.36, 1.18]} />
            <meshPhysicalMaterial
              color="#121E2B"
              roughness={0.08}
              metalness={0.9}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[-0.86, 0.83, 0]} rotation={[0, 0, 0.42]}>
            <boxGeometry args={[0.38, 0.34, 1.14]} />
            <meshPhysicalMaterial color="#121E2B" roughness={0.08} metalness={0.9} />
          </mesh>
          {/* Chrome Grille & Bumpers */}
          <mesh position={[1.38, 0.43, 0]}>
            <boxGeometry args={[0.06, 0.18, 0.92]} />
            <meshStandardMaterial color="#D1D5DB" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Side Mirrors */}
          {[-0.78, 0.78].map((zOff) => (
            <mesh key={zOff} position={[0.42, 0.72, zOff]}>
              <boxGeometry args={[0.12, 0.1, 0.14]} />
              <meshStandardMaterial color={spec.bodyColor} roughness={0.3} />
            </mesh>
          ))}
          {/* Glowing Headlights */}
          {[-0.5, 0.5].map((zOff) => (
            <mesh key={zOff} position={[1.37, 0.5, zOff]}>
              <boxGeometry args={[0.05, 0.14, 0.24]} />
              <meshStandardMaterial
                color="#FFF8DF"
                emissive="#FFE89E"
                emissiveIntensity={2.3}
              />
            </mesh>
          ))}
          {/* Red Taillights */}
          {[-0.5, 0.5].map((zOff) => (
            <mesh key={zOff} position={[-1.37, 0.5, zOff]}>
              <boxGeometry args={[0.05, 0.14, 0.24]} />
              <meshStandardMaterial color="#E03E36" emissive="#E03E36" emissiveIntensity={1.6} />
            </mesh>
          ))}
        </>
      )}

      {/* Rotating Wheels */}
      {wheelPositions.map((pos, idx) => (
        <group
          key={idx}
          ref={(el) => {
            wheelRefs.current[idx] = el;
          }}
          position={pos}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[spec.wheelRadius, spec.wheelRadius, 0.24, 16]} />
            <meshStandardMaterial color="#1B1F26" roughness={0.88} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[spec.wheelRadius * 0.56, spec.wheelRadius * 0.56, 0.26, 10]}
            />
            <meshStandardMaterial color="#C8D0DA" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function buildDebrisFromBridge(
  joints: JointData[],
  beams: BeamData[],
  brokenIds: string[]
): DebrisPiece[] {
  const jMap = new Map(joints.map((j) => [j.id, j]));
  const brokenSet = new Set(brokenIds);
  const pieces: DebrisPiece[] = [];

  for (const beam of beams) {
    const a = jMap.get(beam.startJointId);
    const b = jMap.get(beam.endJointId);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.2) continue;

    const angle = Math.atan2(dy, dx);
    const mat = BEAM_MATERIALS[beam.material];
    const isBroken = brokenSet.has(beam.id);

    if (isBroken) {
      // Split snapped beam into two tumbling halves
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      const halfLen = len * 0.46;
      [-1, 1].forEach((side, idx) => {
        const cx = (side < 0 ? a.x + midX : midX + b.x) * 0.5;
        const cy = (side < 0 ? a.y + midY : midY + b.y) * 0.5;
        pieces.push({
          key: `${beam.id}-split-${idx}`,
          x: cx,
          y: cy,
          z: 0,
          angle,
          length: halfLen,
          radius: mat.radius,
          color: '#E03E36',
          isCable: beam.material === 'cable',
          linVel: [side * 2.4, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5],
          angVel: [0, 0, side * -3.8],
        });
      });
    } else {
      pieces.push({
        key: `${beam.id}-drop`,
        x: (a.x + b.x) * 0.5,
        y: (a.y + b.y) * 0.5,
        z: 0,
        angle,
        length: len * 0.92,
        radius: mat.radius,
        color: mat.swatchColor,
        isCable: beam.material === 'cable',
        linVel: [(Math.random() - 0.5) * 1.2, -0.4, (Math.random() - 0.5) * 0.8],
        angVel: [0, 0, (Math.random() - 0.5) * 2.4],
      });
    }
  }
  return pieces;
}

export function VehicleTest3D({ spec, shadowsEnabled }: VehicleTest3DProps) {
  const activeView = useNavigationStore((s) => s.activeView);

  const joints = useBridgeStore((s) => s.joints);
  const beams = useBridgeStore((s) => s.beams);
  const budgetLimit = useBridgeStore((s) => s.budgetLimit);

  const simPhase = useSimulationStore((s) => s.simPhase);
  const vehicleType = useSimulationStore((s) => s.vehicleType);
  const testRunId = useSimulationStore((s) => s.testRunId);
  const setActiveSolve = useSimulationStore((s) => s.setActiveSolve);
  const updateVehiclePose = useSimulationStore((s) => s.updateVehiclePose);
  const triggerCollapse = useSimulationStore((s) => s.triggerCollapse);
  const triggerPass = useSimulationStore((s) => s.triggerPass);

  const vehicle = VEHICLES[vehicleType];
  const halfGap = spec.gapWidth * 0.5;

  const driveGroupRef = useRef<THREE.Group>(null);
  const poseRef = useRef({ x: -halfGap - 5.2, y: spec.leftAnchorY, pitch: 0 });
  const dynamicVehicleBodyRef = useRef<RapierRigidBody>(null);
  const splashedRef = useRef(false);
  const solveSyncTimerRef = useRef(0);

  const [collapseSnapshot, setCollapseSnapshot] = useState<{
    vx: number;
    vy: number;
    vpitch: number;
    debris: DebrisPiece[];
  } | null>(null);

  // Live preview truss solve during Build Lab editing & dragging
  useEffect(() => {
    if (simPhase !== 'idle') return;
    const previewSolve = solveTruss(joints, beams, spec, {
      x: 0,
      weightKN: vehicle.weightKN,
    });
    setActiveSolve(previewSolve);
  }, [joints, beams, spec, vehicle.weightKN, simPhase, setActiveSolve]);

  // Reset vehicle position at start of each test drive
  useEffect(() => {
    if (simPhase === 'driving') {
      const startX = -halfGap - 6.2;
      poseRef.current = { x: startX, y: spec.leftAnchorY, pitch: 0 };
      splashedRef.current = false;
      solveSyncTimerRef.current = 0;
      setCollapseSnapshot(null);
      if (driveGroupRef.current) {
        driveGroupRef.current.position.set(startX, spec.leftAnchorY, 0);
        driveGroupRef.current.rotation.set(0, 0, 0);
      }
    } else if (simPhase === 'idle') {
      setCollapseSnapshot(null);
      splashedRef.current = false;
    }
  }, [simPhase, testRunId, halfGap, spec.leftAnchorY]);

  const deckPath = useMemo(
    () => findDeckPath(joints, beams, spec),
    [joints, beams, spec]
  );

  const jointMap = useMemo(() => new Map(joints.map((j) => [j.id, j])), [joints]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Monitor falling Rapier vehicle for water splash impact
    if (simPhase === 'collapsed' && dynamicVehicleBodyRef.current && !splashedRef.current) {
      const pos = dynamicVehicleBodyRef.current.translation();
      if (pos.y <= spec.waterY + 0.35) {
        splashedRef.current = true;
        emitParticleBurst('splash', pos.x, spec.waterY + 0.1, pos.z, 36);
        soundEngine.playSplash();
      }
    }

    if (simPhase !== 'driving') return;

    const nextX = poseRef.current.x + vehicle.speedMS * dt;

    let targetY = spec.leftAnchorY;
    let targetPitch = 0;

    if (nextX < -halfGap) {
      targetY = spec.leftAnchorY;
      targetPitch = 0;
    } else if (nextX > halfGap) {
      targetY = spec.rightAnchorY;
      targetPitch = 0;
    } else {
      // Across the bridge span — evaluate real solver & deck geometry
      const solve = solveTruss(joints, beams, spec, {
        x: nextX,
        weightKN: vehicle.weightKN,
      });
      solveSyncTimerRef.current += dt;
      if (solveSyncTimerRef.current >= 0.04) {
        solveSyncTimerRef.current = 0;
        setActiveSolve(solve);
      }

      // 1. Check continuous connected deck road
      if (!deckPath) {
        const debris = buildDebrisFromBridge(joints, beams, []);
        emitParticleBurst('dust', nextX, poseRef.current.y, 0, 24);
        setCollapseSnapshot({
          vx: nextX,
          vy: poseRef.current.y,
          vpitch: -0.15,
          debris,
        });
        triggerCollapse(
          'No connected road deck across the canyon! Mark your roadway beams as "Deck".',
          [],
          null
        );
        return;
      }

      const activeSeg = deckPath.find(
        (s) =>
          nextX >= Math.min(s.startX, s.endX) - 0.15 &&
          nextX <= Math.max(s.startX, s.endX) + 0.15
      );

      if (!activeSeg) {
        const debris = buildDebrisFromBridge(joints, beams, []);
        emitParticleBurst('dust', nextX, poseRef.current.y, 0, 24);
        setCollapseSnapshot({
          vx: nextX,
          vy: poseRef.current.y,
          vpitch: -0.15,
          debris,
        });
        triggerCollapse('Gap in the road deck — the vehicle plunged into the gorge!', [], null);
        return;
      }

      // Compute flexed deck Y and slope angle
      const beam = beams.find((b) => b.id === activeSeg.beamId);
      const jA = beam ? jointMap.get(beam.startJointId) : null;
      const jB = beam ? jointMap.get(beam.endJointId) : null;
      let y1 = activeSeg.startY;
      let y2 = activeSeg.endY;
      let x1 = activeSeg.startX;
      let x2 = activeSeg.endX;

      if (jA && jB) {
        const leftJ = jA.x <= jB.x ? jA : jB;
        const rightJ = jA.x <= jB.x ? jB : jA;
        const uL = solve.isStable ? solve.joints[leftJ.id] : null;
        const uR = solve.isStable ? solve.joints[rightJ.id] : null;
        x1 = leftJ.x;
        x2 = rightJ.x;
        y1 = leftJ.y + (uL ? Math.max(-0.55, Math.min(0.55, uL.uy * 14)) : 0);
        y2 = rightJ.y + (uR ? Math.max(-0.55, Math.min(0.55, uR.uy * 14)) : 0);
      }

      const spanDx = x2 - x1;
      const segT = Math.abs(spanDx) > 1e-4 ? Math.max(0, Math.min(1, (nextX - x1) / spanDx)) : 0.5;
      targetY = y1 + (y2 - y1) * segT + 0.06;
      targetPitch = Math.atan2(y2 - y1, Math.max(0.1, spanDx));

      // 2. Check slope climb angle: W * sin(theta) vs traction
      const slopeDeg = Math.abs((targetPitch * 180) / Math.PI);
      if (slopeDeg > vehicle.maxSlopeDeg) {
        const debris = buildDebrisFromBridge(joints, beams, []);
        emitParticleBurst('dust', nextX, targetY, 0, 20);
        setCollapseSnapshot({ vx: nextX, vy: targetY, vpitch: targetPitch, debris });
        triggerCollapse(
          `Ramp angle (${slopeDeg.toFixed(1)}°) exceeds ${vehicle.name} climb limit (${vehicle.maxSlopeDeg}°) — gravity component W·sin θ pulled it back!`,
          [],
          null
        );
        return;
      }

      // 3. Check structural stability (triangles vs unbraced hinges) or overloaded beams
      if (!solve.isStable || solve.failedBeamIds.length > 0) {
        const primaryFailId = solve.failedBeamIds[0] ?? null;
        const detail = primaryFailId ? buildFailedDetail(primaryFailId, beams, solve) : null;

        if (primaryFailId) {
          const fb = beams.find((b) => b.id === primaryFailId);
          const fa = fb ? jointMap.get(fb.startJointId) : null;
          const fc = fb ? jointMap.get(fb.endJointId) : null;
          if (fa && fc && fb) {
            const mx = (fa.x + fc.x) * 0.5;
            const my = (fa.y + fc.y) * 0.5;
            emitParticleBurst(
              fb.material === 'steel' ? 'sparks' : 'splinters',
              mx,
              my,
              1.1,
              32
            );
            emitParticleBurst('dust', mx, my, 0, 18);
          }
        } else {
          emitParticleBurst('dust', nextX, targetY, 0, 24);
        }

        const debris = buildDebrisFromBridge(joints, beams, solve.failedBeamIds);
        setCollapseSnapshot({
          vx: nextX,
          vy: targetY,
          vpitch: targetPitch - 0.1,
          debris,
        });

        const reason =
          detail !== null
            ? `${detail.materialName} snapped under ${detail.axialForceKN} kN ${
                detail.isCompression ? 'compression' : 'tension'
              } (max ${detail.capacityKN} kN) at angle θ = ${detail.angleDeg}°!`
            : solve.unstableReason ?? 'Bridge structure collapsed under load!';

        triggerCollapse(reason, solve.failedBeamIds, detail);
        return;
      }
    }

    poseRef.current = { x: nextX, y: targetY, pitch: targetPitch };

    if (driveGroupRef.current) {
      driveGroupRef.current.position.set(nextX, targetY + 0.04, 0);
      driveGroupRef.current.rotation.set(0, 0, targetPitch);
    }

    if (nextX >= halfGap + 4.5) {
      updateVehiclePose(nextX, targetY, targetPitch);
      const cost = computeBridgeCost(joints, beams);
      triggerPass(cost, budgetLimit);
    }
  });

  if (activeView !== 'build') return null;

  return (
    <group>
      {/* Parked or Driving Vehicle */}
      {simPhase !== 'collapsed' && (
        <group
          ref={driveGroupRef}
          position={[
            simPhase === 'idle' || simPhase === 'predict'
              ? -halfGap - 5.2
              : simPhase === 'passed'
                ? halfGap + 4.8
                : poseRef.current.x,
            (simPhase === 'passed' ? spec.rightAnchorY : spec.leftAnchorY) + 0.06,
            0,
          ]}
        >
          <VehicleMesh
            type={vehicleType}
            isDriving={simPhase === 'driving'}
            shadowsEnabled={shadowsEnabled}
          />
        </group>
      )}

      {/* Real Rapier 3D Physics Collapse World */}
      {simPhase === 'collapsed' && collapseSnapshot && (
        <Physics gravity={[0, -9.81, 0]}>
          {/* Static canyon banks and riverbed floor colliders */}
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider
              args={[28, 4, 4]}
              position={[-halfGap - 28, spec.leftAnchorY - 4, 0]}
            />
            <CuboidCollider
              args={[28, 4, 4]}
              position={[halfGap + 28, spec.rightAnchorY - 4, 0]}
            />
            <CuboidCollider
              args={[halfGap + 32, 1, 16]}
              position={[0, spec.waterY - 2.2, 0]}
            />
          </RigidBody>

          {/* Falling Dynamic Vehicle RigidBody */}
          <RigidBody
            ref={dynamicVehicleBodyRef}
            position={[collapseSnapshot.vx, collapseSnapshot.vy + 0.4, 0]}
            rotation={[0, 0, collapseSnapshot.vpitch]}
            linearVelocity={[vehicle.speedMS * 0.8, -0.8, 0]}
            angularVelocity={[0, 0, -0.65]}
            restitution={0.22}
            friction={0.6}
          >
            <CuboidCollider
              args={[vehicle.lengthM * 0.46, vehicle.heightM * 0.45, vehicle.widthM * 0.45]}
              position={[0, vehicle.heightM * 0.45, 0]}
            />
            <VehicleMesh
              type={vehicleType}
              isDriving={false}
              shadowsEnabled={shadowsEnabled}
            />
          </RigidBody>

          {/* Falling Dynamic Beam Debris */}
          {collapseSnapshot.debris.map((d) => (
            <RigidBody
              key={d.key}
              position={[d.x, d.y, d.z]}
              rotation={[0, 0, d.angle]}
              linearVelocity={d.linVel}
              angularVelocity={d.angVel}
              restitution={0.18}
              friction={0.75}
            >
              <CuboidCollider args={[d.length * 0.5, d.radius, 1.1]} />
              {[-1.1, 1.1].map((zOff) => (
                <mesh key={zOff} position={[0, 0, zOff]} castShadow={shadowsEnabled}>
                  <boxGeometry args={[d.length, d.radius * 2, d.radius * 1.8]} />
                  <meshStandardMaterial color={d.color} roughness={0.65} metalness={0.35} />
                </mesh>
              ))}
            </RigidBody>
          ))}
        </Physics>
      )}
    </group>
  );
}
