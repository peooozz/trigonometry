import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getProceduralPBR } from '../assets/proceduralTextures';
import type { TerrainSpec } from '../game/types';
import { fbm2D, mulberry32, ridged2D } from '../utils/noise';
import type { WorldTheme } from './worldThemes';

interface TerrainProps {
  spec: TerrainSpec;
  theme: WorldTheme;
  anisotropy: number;
  segments: number;
  shadowsEnabled: boolean;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates the continuous canyon / coastal cliff terrain height at (x, z).
 * Exported so instanced trees, boulders, and cliff shelves align cleanly to ground.
 */
export function sampleTerrainHeight(
  x: number,
  z: number,
  spec: TerrainSpec,
  theme: WorldTheme
): number {
  const halfGap = spec.gapWidth * 0.5;
  const seed = theme.seed;

  // Meander the river/gorge axis away from the bridge crossing (kept centered near z=0)
  const bridgeZoneFade = smoothstep(5, 22, Math.abs(z));
  const meander =
    bridgeZoneFade *
    (Math.sin(z * 0.045 + seed * 0.01) * (halfGap * 0.28) +
      Math.cos(z * 0.021) * 2.2);

  // Subtle widening of the chasm away from the crossing site
  const chasmFlare = bridgeZoneFade * (1.2 + Math.max(0, fbm2D(0.3, z * 0.03, 3, 2.0, 0.5, seed)) * 3.5);
  const localHalfGap = halfGap + chasmFlare;

  const distFromCenter = x - meander;
  const absX = Math.abs(distFromCenter);
  const sideSign = distFromCenter >= 0 ? 1 : -1;

  // Target bank deck elevation for left vs right side
  const bankBaseY = sideSign < 0 ? spec.leftAnchorY : spec.rightAnchorY;

  // Gorge wall transition profile (0 = riverbed floor, 1 = upper bank plateau)
  const cliffSpan = Math.max(3.2, 6.2 / theme.terrain.cliffSteepness);
  const cliffStart = localHalfGap - 0.5;
  const rawWallT = smoothstep(cliffStart, cliffStart + cliffSpan, absX);

  // Add stratified terraced step modulation on steep cliff walls
  const terraceSteps = theme.terrain.terraceSteps;
  const steppedT =
    rawWallT +
    (Math.sin(rawWallT * Math.PI * terraceSteps) / (Math.PI * terraceSteps)) * 0.45;
  const wallT = Math.max(0, Math.min(1, lerp(rawWallT, steppedT, 0.65)));

  // Canyon floor depth with subtle submerged river channel relief
  const channelDeep =
    -spec.valleyDepth +
    fbm2D(x * 0.07, z * 0.06, 3, 2.1, 0.5, seed + 19) * 1.15 -
    (1 - smoothstep(0, localHalfGap * 0.75, absX)) * 1.1;

  // Rock crag detail mostly on cliff faces and outer hills
  const cliffMask = Math.sin(wallT * Math.PI);
  const rockDetail =
    (ridged2D(x * 0.09, z * 0.09, 3, seed + 43) - 0.35) *
    theme.terrain.cliffRoughness *
    (0.35 + cliffMask * 1.25);

  // Outer rolling terrain / mountains away from the road corridor
  const roadCorridorMask = smoothstep(3.2, 11.5, Math.abs(z));
  const outerDistMask = smoothstep(localHalfGap + 4, localHalfGap + 24, absX);
  const hillBase =
    fbm2D(x * 0.025, z * 0.025, 4, 2.05, 0.5, seed + 71) * 0.55 +
    ridged2D(x * 0.032, z * 0.032, 3, seed + 113) * 0.65;

  const hills =
    Math.max(-1.8, hillBase) *
    theme.terrain.hillAmplitude *
    roadCorridorMask *
    (0.25 + 0.75 * outerDistMask);

  // Keep approach roadbed level near z=0 for vehicle approach
  const approachBand = 1 - smoothstep(2.4, 6.0, Math.abs(z));
  const onBank = smoothstep(localHalfGap + 0.5, localHalfGap + 3.2, absX);
  const roadElevation = bankBaseY - 0.14;

  const naturalHeight = lerp(channelDeep, bankBaseY - 0.25, wallT) + rockDetail * (1 - approachBand * 0.85) + hills;

  // Blend smoothly into graded roadbed right behind each abutment (supports spans up to 42m+)
  const roadMask = approachBand * onBank * (1 - smoothstep(34, 62, absX));
  return lerp(naturalHeight, roadElevation, roadMask * 0.94);
}

/**
 * Computes surface normal via central finite differences for slope shading & foliage placement.
 */
export function sampleTerrainNormal(
  x: number,
  z: number,
  spec: TerrainSpec,
  theme: WorldTheme,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const eps = 0.45;
  const hL = sampleTerrainHeight(x - eps, z, spec, theme);
  const hR = sampleTerrainHeight(x + eps, z, spec, theme);
  const hD = sampleTerrainHeight(x, z - eps, spec, theme);
  const hU = sampleTerrainHeight(x, z + eps, spec, theme);
  return target.set(hL - hR, 2 * eps, hD - hU).normalize();
}

interface AbutmentProps {
  side: 'left' | 'right';
  x: number;
  y: number;
  waterY: number;
  concretePBR: ReturnType<typeof getProceduralPBR>;
  asphaltPBR: ReturnType<typeof getProceduralPBR>;
  concreteTint: string;
  roadTint: string;
  shadowsEnabled: boolean;
}

function BridgeAbutment({
  side,
  x,
  y,
  waterY,
  concretePBR,
  asphaltPBR,
  concreteTint,
  roadTint,
  shadowsEnabled,
}: AbutmentProps) {
  const dir = side === 'left' ? -1 : 1; // points away from gap into the bank
  const wallHeight = Math.max(8, y - waterY + 4.5);
  const wallCenterY = y - wallHeight * 0.5 - 0.15;
  const roadLength = 34;

  return (
    <group position={[x, 0, 0]}>
      {/* Main reinforced concrete abutment stem grounded deep into bedrock */}
      <mesh
        position={[dir * 1.45, wallCenterY, 0]}
        castShadow={shadowsEnabled}
        receiveShadow={shadowsEnabled}
      >
        <boxGeometry args={[2.9, wallHeight, 4.4]} />
        <meshStandardMaterial
          color={concreteTint}
          map={concretePBR.map}
          normalMap={concretePBR.normalMap}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={concretePBR.roughnessMap}
          aoMap={concretePBR.aoMap}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>

      {/* Stepped concrete footing base */}
      <mesh
        position={[dir * 1.35, waterY - 1.2, 0]}
        receiveShadow={shadowsEnabled}
      >
        <boxGeometry args={[3.8, 3.2, 5.2]} />
        <meshStandardMaterial
          color={concreteTint}
          map={concretePBR.map}
          normalMap={concretePBR.normalMap}
          roughnessMap={concretePBR.roughnessMap}
          roughness={0.94}
          metalness={0.02}
        />
      </mesh>

      {/* Flared wing walls left & right */}
      {[-1, 1].map((zSign) => (
        <mesh
          key={zSign}
          position={[dir * 2.8, y - 1.9, zSign * 2.75]}
          rotation={[0, dir * zSign * 0.42, 0]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
        >
          <boxGeometry args={[3.6, 4.2, 0.65]} />
          <meshStandardMaterial
            color={concreteTint}
            map={concretePBR.map}
            normalMap={concretePBR.normalMap}
            roughnessMap={concretePBR.roughnessMap}
            aoMap={concretePBR.aoMap}
            roughness={0.9}
          />
        </mesh>
      ))}

      {/* Upper bridge seat coping & backwall */}
      <mesh
        position={[dir * 0.65, y - 0.35, 0]}
        castShadow={shadowsEnabled}
        receiveShadow={shadowsEnabled}
      >
        <boxGeometry args={[1.6, 0.55, 4.7]} />
        <meshStandardMaterial
          color={concreteTint}
          map={concretePBR.map}
          normalMap={concretePBR.normalMap}
          roughnessMap={concretePBR.roughnessMap}
          roughness={0.82}
        />
      </mesh>

      {/* Approach asphalt roadbed */}
      <mesh
        position={[dir * (roadLength * 0.5 + 0.8), y - 0.12, 0]}
        receiveShadow={shadowsEnabled}
      >
        <boxGeometry args={[roadLength, 0.24, 3.5]} />
        <meshStandardMaterial
          color={roadTint}
          map={asphaltPBR.map}
          normalMap={asphaltPBR.normalMap}
          normalScale={new THREE.Vector2(0.7, 0.7)}
          roughnessMap={asphaltPBR.roughnessMap}
          roughness={0.9}
          metalness={0.05}
        />
      </mesh>

      {/* Raised concrete road curbs */}
      {[-1.85, 1.85].map((zOff) => (
        <mesh
          key={zOff}
          position={[dir * (roadLength * 0.5 + 0.8), y + 0.06, zOff]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
        >
          <boxGeometry args={[roadLength, 0.22, 0.26]} />
          <meshStandardMaterial
            color={concreteTint}
            map={concretePBR.map}
            roughness={0.85}
          />
        </mesh>
      ))}

      {/* Dashed road center markings */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh
          key={i}
          position={[dir * (3.2 + i * 3.6), y + 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[1.6, 0.14]} />
          <meshStandardMaterial color="#e6b83c" roughness={0.65} />
        </mesh>
      ))}

      {/* Steel highway guardrails along both road edges */}
      {[-1.72, 1.72].map((zEdge) => (
        <group key={zEdge} position={[dir * 16.5, y, zEdge]}>
          <mesh position={[0, 0.48, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[30, 0.12, 0.06]} />
            <meshStandardMaterial color="#9aa3ad" metalness={0.75} roughness={0.35} />
          </mesh>
          {[-13, -7, 0, 7, 13].map((px) => (
            <mesh key={px} position={[px, 0.28, 0]} castShadow={shadowsEnabled}>
              <boxGeometry args={[0.1, 0.56, 0.1]} />
              <meshStandardMaterial color="#525b66" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Indian-style yellow & white highway bridge milestone marker */}
      <mesh position={[dir * 2.3, y + 0.42, 2.05]} castShadow={shadowsEnabled}>
        <boxGeometry args={[0.26, 0.65, 0.18]} />
        <meshStandardMaterial color="#f5f2eb" roughness={0.7} />
      </mesh>
      <mesh position={[dir * 2.3, y + 0.68, 2.05]}>
        <boxGeometry args={[0.27, 0.22, 0.19]} />
        <meshStandardMaterial color="#d99b26" roughness={0.6} />
      </mesh>

      {/* Steel bridge bearing plates & anchor bolts directly at (x, y, ±1.1) */}
      {[-1.1, 1.1].map((zOff) => (
        <group key={zOff} position={[0, y, zOff]}>
          <mesh position={[dir * 0.2, -0.05, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.75, 0.12, 0.65]} />
            <meshStandardMaterial color="#3b434f" metalness={0.85} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.04, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.16, 0.18, 0.16, 12]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.65} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Subtle glowing engineering anchor datum ring at (0, y, 0) */}
      <mesh position={[0, y + 0.04, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.28, 0.045, 10, 24]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#0891b2"
          emissiveIntensity={1.4}
          roughness={0.25}
          metalness={0.6}
        />
      </mesh>
    </group>
  );
}

export function Terrain({
  spec,
  theme,
  anisotropy,
  segments,
  shadowsEnabled,
}: TerrainProps) {
  const terrainPBR = useMemo(
    () => getProceduralPBR('terrainTop', 18, 16, anisotropy),
    [anisotropy]
  );
  const cliffPBR = useMemo(
    () => getProceduralPBR('cliffRock', 2, 1, anisotropy),
    [anisotropy]
  );
  const concretePBR = useMemo(
    () => getProceduralPBR('concrete', 2, 2, anisotropy),
    [anisotropy]
  );
  const asphaltPBR = useMemo(
    () => getProceduralPBR('asphalt', 6, 1, anisotropy),
    [anisotropy]
  );

  // Build displaced canyon geometry with slope/elevation/strata vertex coloring
  const terrainGeometry = useMemo(() => {
    const width = 212;
    const depth = 176;
    const segX = segments;
    const segZ = Math.round(segments * 0.86);

    const geom = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleTerrainHeight(vx, vz, spec, theme);
      pos.setY(i, vy);
    }
    geom.computeVertexNormals();

    const norm = geom.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cGrass = new THREE.Color(theme.terrain.grassColor);
    const cGrassDry = new THREE.Color(theme.terrain.grassDryColor);
    const cCliffLight = new THREE.Color(theme.terrain.cliffLightColor);
    const cCliffDark = new THREE.Color(theme.terrain.cliffDarkColor);
    const cWetRock = new THREE.Color(theme.terrain.wetRockColor);
    const cSnow = new THREE.Color(theme.terrain.snowColor);
    const cRoad = new THREE.Color(theme.terrain.roadColor);
    const workColor = new THREE.Color();
    const rockCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ny = norm.getY(i);

      // Biome moisture / dry variation
      const patch = fbm2D(vx * 0.06, vz * 0.06, 2, 2.0, 0.5, theme.seed + 5) * 0.5 + 0.5;
      workColor.copy(cGrass).lerp(cGrassDry, patch * 0.65);

      // Layered strata rock color for steep faces
      const strata = Math.sin(vy * 1.45 + fbm2D(vx * 0.1, vz * 0.1, 2, 2.0, 0.5, theme.seed) * 1.6) * 0.5 + 0.5;
      rockCol.copy(cCliffDark).lerp(cCliffLight, strata);

      // Blend grass -> rock based on slope
      const rockMask = 1 - smoothstep(0.62, 0.84, ny);
      workColor.lerp(rockCol, rockMask);

      // Alpine snow on upper flat slopes (Mountain Pass)
      if (vy > theme.terrain.snowLineY) {
        const snowSlope = smoothstep(0.54, 0.78, ny);
        const snowHeight = smoothstep(theme.terrain.snowLineY, theme.terrain.snowLineY + 2.5, vy);
        workColor.lerp(cSnow, snowSlope * snowHeight * 0.92);
      }

      // Gravel/asphalt shoulder tint along approach corridor
      const absX = Math.abs(vx);
      const roadStrip =
        (1 - smoothstep(2.0, 4.4, Math.abs(vz))) *
        smoothstep(spec.gapWidth * 0.5 + 0.3, spec.gapWidth * 0.5 + 2.0, absX) *
        (1 - smoothstep(34, 48, absX));
      workColor.lerp(cRoad, roadStrip * 0.72);

      // Wet shoreline darkening near & below water surface
      const wetFactor = 1 - smoothstep(spec.waterY - 0.5, spec.waterY + 1.35, vy);
      workColor.lerp(cWetRock, wetFactor * 0.88);

      colors[i * 3] = workColor.r;
      colors[i * 3 + 1] = workColor.g;
      colors[i * 3 + 2] = workColor.b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeBoundingSphere();
    return geom;
  }, [spec, theme, segments]);

  // Instanced stratified rock ledges jutting out from the gorge cliff faces
  const cliffLedgeMatrices = useMemo(() => {
    const rand = mulberry32(theme.seed + 901);
    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const halfGap = spec.gapWidth * 0.5;
    const normal = new THREE.Vector3();

    for (let attempt = 0; attempt < 320 && matrices.length < 96; attempt++) {
      const side = rand() > 0.5 ? 1 : -1;
      const z = (rand() * 2 - 1) * 66;
      // Avoid blocking the central bridge deck corridor
      if (Math.abs(z) < 3.6) continue;

      const x = side * (halfGap + 0.4 + rand() * 5.2);
      const y = sampleTerrainHeight(x, z, spec, theme);
      if (y < spec.waterY - 0.3) continue;

      sampleTerrainNormal(x, z, spec, theme, normal);
      // Place ledges specifically on steeper cliff slopes
      if (normal.y > 0.76) continue;

      dummy.position.set(x, y - 0.25, z);
      dummy.rotation.set(
        (rand() - 0.5) * 0.28,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 0.24
      );
      const sx = 1.6 + rand() * 2.8;
      const sy = 0.45 + rand() * 0.85;
      const sz = 1.5 + rand() * 2.4;
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
    return matrices;
  }, [spec, theme]);

  const cliffLedgeMeshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = cliffLedgeMeshRef.current;
    if (!mesh || cliffLedgeMatrices.length === 0) return;
    const cLight = new THREE.Color(theme.terrain.cliffLightColor);
    const cDark = new THREE.Color(theme.terrain.cliffDarkColor);
    const c = new THREE.Color();
    for (let i = 0; i < cliffLedgeMatrices.length; i++) {
      mesh.setMatrixAt(i, cliffLedgeMatrices[i]);
      c.copy(cDark).lerp(cLight, (i % 7) / 6);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [cliffLedgeMatrices, theme]);

  // Build distant mountain ridge ring for sweeping cinematic horizon depth
  const horizonRidgeGeom = useMemo(() => {
    const geom = new THREE.CylinderGeometry(148, 168, 34, 64, 3, true);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      if (vy > 0) {
        const angle = Math.atan2(vz, vx);
        const peak =
          (Math.sin(angle * 7 + theme.seed) * 0.5 + 0.5) * 9 +
          ridged2D(vx * 0.03, vz * 0.03, 2, theme.seed + 501) * 14;
        pos.setY(i, peak + (theme.id === 'mountain-pass' ? 12 : 2));
      } else {
        pos.setY(i, -18);
      }
    }
    geom.computeVertexNormals();
    return geom;
  }, [theme.seed, theme.id]);

  const landmarkRef = useRef<THREE.InstancedMesh>(null);

  // Biome-distinct geological formations (basalt canyon mesas, alpine spires, coastal sea stacks)
  const landmarkMatrices = useMemo(() => {
    const rand = mulberry32(theme.seed + 1993);
    const arr: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const dummy = new THREE.Object3D();
    const halfGap = spec.gapWidth * 0.5;
    const baseC = new THREE.Color(theme.terrain.cliffDarkColor);
    const tipC = new THREE.Color(
      theme.id === 'mountain-pass'
        ? theme.terrain.snowColor
        : theme.terrain.cliffLightColor
    );

    const count = theme.id === 'foothills' ? 12 : 22;
    for (let i = 0; i < count * 3 && arr.length < count; i++) {
      const z = (rand() > 0.5 ? 1 : -1) * (10 + rand() * 52);
      const inChannel = theme.id === 'storm-coast' || theme.id === 'river-gorge';
      const x = inChannel && rand() > 0.45
        ? (rand() * 2 - 1) * Math.max(2, halfGap - 2.5)
        : (rand() > 0.5 ? 1 : -1) * (halfGap + 6 + rand() * 26);

      const baseY = sampleTerrainHeight(x, z, spec, theme);
      const h =
        theme.id === 'mountain-pass'
          ? 7 + rand() * 11
          : theme.id === 'storm-coast'
            ? 5 + rand() * 9
            : theme.id === 'river-gorge'
              ? 4 + rand() * 7
              : 2.2 + rand() * 3.2;
      const r = theme.id === 'mountain-pass' ? 2.2 + rand() * 2.4 : 1.6 + rand() * 2.5;

      dummy.position.set(x, Math.max(baseY, spec.waterY - 1.5) + h * 0.35, z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(r, h, r * (0.7 + rand() * 0.5));
      dummy.updateMatrix();
      arr.push({
        m: dummy.matrix.clone(),
        c: baseC.clone().lerp(tipC, rand() * 0.65),
      });
    }
    return arr;
  }, [spec, theme]);

  useLayoutEffect(() => {
    const mesh = landmarkRef.current;
    if (!mesh || landmarkMatrices.length === 0) return;
    for (let i = 0; i < landmarkMatrices.length; i++) {
      mesh.setMatrixAt(i, landmarkMatrices[i].m);
      mesh.setColorAt(i, landmarkMatrices[i].c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [landmarkMatrices]);

  return (
    <group>
      {/* Distant horizon silhouette ridges */}
      <mesh geometry={horizonRidgeGeom}>
        <meshStandardMaterial
          color={theme.terrain.cliffDarkColor}
          roughness={0.96}
          metalness={0.02}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Main continuous displaced terrain mesh */}
      <mesh
        geometry={terrainGeometry}
        receiveShadow={shadowsEnabled}
        castShadow={shadowsEnabled}
      >
        <meshStandardMaterial
          vertexColors
          map={terrainPBR.map}
          normalMap={terrainPBR.normalMap}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={terrainPBR.roughnessMap}
          aoMap={terrainPBR.aoMap}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Instanced stratified cliff ledges for crisp 3D cliff silhouettes */}
      {cliffLedgeMatrices.length > 0 && (
        <instancedMesh
          key={`cliff-ledges-${cliffLedgeMatrices.length}`}
          ref={cliffLedgeMeshRef}
          args={[undefined, undefined, cliffLedgeMatrices.length]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          frustumCulled
        >
          <dodecahedronGeometry args={[0.8, 1]} />
          <meshStandardMaterial
            map={cliffPBR.map}
            normalMap={cliffPBR.normalMap}
            normalScale={new THREE.Vector2(1.2, 1.2)}
            roughnessMap={cliffPBR.roughnessMap}
            aoMap={cliffPBR.aoMap}
            roughness={0.9}
            metalness={0.03}
          />
        </instancedMesh>
      )}

      {/* Biome-specific cliff spires, basalt pillars, & coastal sea stacks */}
      {landmarkMatrices.length > 0 && (
        <instancedMesh
          key={`landmarks-${theme.id}-${landmarkMatrices.length}`}
          ref={landmarkRef}
          args={[undefined, undefined, landmarkMatrices.length]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          frustumCulled
        >
          {theme.id === 'mountain-pass' ? (
            <coneGeometry args={[1, 1, 6]} />
          ) : (
            <cylinderGeometry args={[0.72, 1.05, 1, 7]} />
          )}
          <meshStandardMaterial
            map={cliffPBR.map}
            normalMap={cliffPBR.normalMap}
            roughnessMap={cliffPBR.roughnessMap}
            roughness={0.92}
            metalness={0.04}
          />
        </instancedMesh>
      )}

      {/* Left & right reinforced concrete bridge abutments */}
      <BridgeAbutment
        side="left"
        x={-spec.gapWidth * 0.5}
        y={spec.leftAnchorY}
        waterY={spec.waterY}
        concretePBR={concretePBR}
        asphaltPBR={asphaltPBR}
        concreteTint={theme.terrain.concreteColor}
        roadTint={theme.terrain.roadColor}
        shadowsEnabled={shadowsEnabled}
      />
      <BridgeAbutment
        side="right"
        x={spec.gapWidth * 0.5}
        y={spec.rightAnchorY}
        waterY={spec.waterY}
        concretePBR={concretePBR}
        asphaltPBR={asphaltPBR}
        concreteTint={theme.terrain.concreteColor}
        roadTint={theme.terrain.roadColor}
        shadowsEnabled={shadowsEnabled}
      />
    </group>
  );
}
