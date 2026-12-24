import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { TerrainSpec } from '../game/types';
import { mulberry32 } from '../utils/noise';
import { sampleTerrainHeight, sampleTerrainNormal } from './Terrain';
import type { WorldTheme } from './worldThemes';

interface InstancedFoliageProps {
  spec: TerrainSpec;
  theme: WorldTheme;
  density: number; // 0.25 .. 1.0
  shadowsEnabled: boolean;
}

interface TreePlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  tiltZ: number;
  tint: number;
}

interface RockPlacement {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
  tint: number;
}

interface GrassPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  tint: number;
}

export function InstancedFoliage({
  spec,
  theme,
  density,
  shadowsEnabled,
}: InstancedFoliageProps) {
  const { trees, rocks, grasses } = useMemo(() => {
    const rand = mulberry32(theme.seed + 4099);
    const halfGap = spec.gapWidth * 0.5;
    const normal = new THREE.Vector3();

    const maxTrees = Math.round(240 * density * theme.foliage.treeDensity);
    const maxRocks = Math.round(160 * density);
    const maxGrass = Math.round(380 * density);

    const treeList: TreePlacement[] = [];
    const rockList: RockPlacement[] = [];
    const grassList: GrassPlacement[] = [];

    const isInsideBridgeOrRoad = (x: number, z: number) => {
      if (Math.abs(z) < 4.5 && Math.abs(x) < halfGap + 37) return true;
      if (Math.abs(z) < 5.2 && Math.abs(x) < halfGap + 4.5) return true;
      return false;
    };

    // Scatter trees across banks and hillsides
    for (let i = 0; i < maxTrees * 5 && treeList.length < maxTrees; i++) {
      const x = (rand() * 2 - 1) * 96;
      const z = (rand() * 2 - 1) * 78;
      if (isInsideBridgeOrRoad(x, z)) continue;

      const y = sampleTerrainHeight(x, z, spec, theme);
      if (y < spec.waterY + 1.4) continue;

      sampleTerrainNormal(x, z, spec, theme, normal);
      if (normal.y < 0.76) continue;

      // Coastal wind-lean on Storm Coast
      const tiltZ =
        theme.foliage.style === 'coastal' ? -0.14 - rand() * 0.14 : (rand() - 0.5) * 0.06;

      treeList.push({
        x,
        y: y - 0.12,
        z,
        scale: 0.75 + rand() * 0.75,
        rotY: rand() * Math.PI * 2,
        tiltZ,
        tint: rand(),
      });
    }

    // Scatter river boulders and cliff-toe scree rocks
    for (let i = 0; i < maxRocks * 5 && rockList.length < maxRocks; i++) {
      const x = (rand() * 2 - 1) * 86;
      const z = (rand() * 2 - 1) * 74;
      // Keep approach road clear, allow river boulders below the bridge line
      if (Math.abs(z) < 3.5 && Math.abs(x) > halfGap - 0.5 && Math.abs(x) < halfGap + 36) {
        continue;
      }
      const y = sampleTerrainHeight(x, z, spec, theme);
      // Prefer shoreline, riverbed edges, and hillside outcrops
      const nearWater = Math.abs(y - spec.waterY) < 2.2;
      sampleTerrainNormal(x, z, spec, theme, normal);
      const steepToe = normal.y < 0.85 && y > spec.waterY - 0.8;
      if (!nearWater && !steepToe && rand() > 0.22) continue;
      if (y < spec.waterY - 1.2) continue;

      const base = nearWater ? 0.55 + rand() * 1.1 : 0.35 + rand() * 0.75;
      rockList.push({
        x,
        y: y - base * 0.25,
        z,
        sx: base * (0.85 + rand() * 0.7),
        sy: base * (0.55 + rand() * 0.55),
        sz: base * (0.85 + rand() * 0.7),
        rx: rand() * Math.PI,
        ry: rand() * Math.PI,
        rz: rand() * Math.PI,
        tint: rand(),
      });
    }

    // Scatter grass & sedge tufts on meadows and banks
    for (let i = 0; i < maxGrass * 4 && grassList.length < maxGrass; i++) {
      const x = (rand() * 2 - 1) * 84;
      const z = (rand() * 2 - 1) * 70;
      if (isInsideBridgeOrRoad(x, z)) continue;

      const y = sampleTerrainHeight(x, z, spec, theme);
      if (y < spec.waterY + 0.6 || y > theme.terrain.snowLineY + 1.5) continue;

      sampleTerrainNormal(x, z, spec, theme, normal);
      if (normal.y < 0.8) continue;

      grassList.push({
        x,
        y: y - 0.04,
        z,
        scale: 0.65 + rand() * 0.85,
        rotY: rand() * Math.PI * 2,
        tint: rand(),
      });
    }

    return { trees: treeList, rocks: rockList, grasses: grassList };
  }, [spec, theme, density]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownLowerRef = useRef<THREE.InstancedMesh>(null);
  const crownUpperRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const grassRef = useRef<THREE.InstancedMesh>(null);

  const isConifer = theme.foliage.style === 'pine' || theme.foliage.style === 'alpine';

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const c1 = new THREE.Color(theme.foliage.treeColorPrimary);
    const c2 = new THREE.Color(theme.foliage.treeColorSecondary);
    const cSnow = new THREE.Color(theme.terrain.snowColor);
    const color = new THREE.Color();

    if (trunkRef.current && crownLowerRef.current && crownUpperRef.current) {
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];

        // Trunk
        dummy.position.set(t.x, t.y + 1.1 * t.scale, t.z);
        dummy.rotation.set(0, t.rotY, t.tiltZ);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(i, dummy.matrix);

        // Lower foliage crown
        dummy.position.set(
          t.x - Math.sin(t.tiltZ) * 2.2 * t.scale,
          t.y + (isConifer ? 2.5 : 2.7) * t.scale,
          t.z
        );
        dummy.rotation.set(0, t.rotY, t.tiltZ);
        dummy.scale.set(
          t.scale * (isConifer ? 1.05 : 1.15),
          t.scale * (isConifer ? 1.25 : 0.95),
          t.scale * (isConifer ? 1.05 : 1.15)
        );
        dummy.updateMatrix();
        crownLowerRef.current.setMatrixAt(i, dummy.matrix);
        color.copy(c1).lerp(c2, t.tint);
        crownLowerRef.current.setColorAt(i, color);

        // Upper foliage crown (snow-dusted on Mountain Pass)
        dummy.position.set(
          t.x - Math.sin(t.tiltZ) * 3.1 * t.scale,
          t.y + (isConifer ? 3.85 : 3.45) * t.scale,
          t.z
        );
        dummy.rotation.set(0, t.rotY + 0.5, t.tiltZ);
        dummy.scale.set(
          t.scale * (isConifer ? 0.72 : 0.8),
          t.scale * (isConifer ? 1.05 : 0.78),
          t.scale * (isConifer ? 0.72 : 0.8)
        );
        dummy.updateMatrix();
        crownUpperRef.current.setMatrixAt(i, dummy.matrix);

        color.copy(c2).lerp(c1, t.tint * 0.6);
        if (theme.foliage.style === 'alpine' && t.y > theme.terrain.snowLineY - 0.5) {
          color.lerp(cSnow, 0.55);
        }
        crownUpperRef.current.setColorAt(i, color);
      }

      trunkRef.current.instanceMatrix.needsUpdate = true;
      crownLowerRef.current.instanceMatrix.needsUpdate = true;
      crownUpperRef.current.instanceMatrix.needsUpdate = true;
      if (crownLowerRef.current.instanceColor) crownLowerRef.current.instanceColor.needsUpdate = true;
      if (crownUpperRef.current.instanceColor) crownUpperRef.current.instanceColor.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      crownLowerRef.current.computeBoundingSphere();
      crownUpperRef.current.computeBoundingSphere();
    }

    if (rockRef.current) {
      const cRock = new THREE.Color(theme.foliage.boulderColor);
      const cDark = cRock.clone().multiplyScalar(0.65);
      for (let i = 0; i < rocks.length; i++) {
        const r = rocks[i];
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(r.rx, r.ry, r.rz);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rockRef.current.setMatrixAt(i, dummy.matrix);
        color.copy(cDark).lerp(cRock, r.tint);
        rockRef.current.setColorAt(i, color);
      }
      rockRef.current.instanceMatrix.needsUpdate = true;
      if (rockRef.current.instanceColor) rockRef.current.instanceColor.needsUpdate = true;
      rockRef.current.computeBoundingSphere();
    }

    if (grassRef.current) {
      const cGrass = new THREE.Color(theme.foliage.grassTuftColor);
      const cDry = new THREE.Color(theme.terrain.grassDryColor);
      for (let i = 0; i < grasses.length; i++) {
        const g = grasses[i];
        dummy.position.set(g.x, g.y + 0.24 * g.scale, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(g.scale, g.scale, g.scale);
        dummy.updateMatrix();
        grassRef.current.setMatrixAt(i, dummy.matrix);
        color.copy(cGrass).lerp(cDry, g.tint * 0.5);
        grassRef.current.setColorAt(i, color);
      }
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true;
      grassRef.current.computeBoundingSphere();
    }
  }, [trees, rocks, grasses, theme, isConifer]);

  return (
    <group>
      {/* Trees */}
      {trees.length > 0 && (
        <group key={`trees-${trees.length}-${isConifer ? 'conifer' : 'broadleaf'}`}>
          <instancedMesh
            ref={trunkRef}
            args={[undefined, undefined, trees.length]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
            frustumCulled
          >
            <cylinderGeometry args={[0.14, 0.24, 2.2, 6]} />
            <meshStandardMaterial color={theme.foliage.trunkColor} roughness={0.94} />
          </instancedMesh>

          <instancedMesh
            ref={crownLowerRef}
            args={[undefined, undefined, trees.length]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
            frustumCulled
          >
            {isConifer ? (
              <coneGeometry args={[1.35, 2.5, 7]} />
            ) : (
              <dodecahedronGeometry args={[1.25, 1]} />
            )}
            <meshStandardMaterial color="#ffffff" roughness={0.86} metalness={0.02} />
          </instancedMesh>

          <instancedMesh
            ref={crownUpperRef}
            args={[undefined, undefined, trees.length]}
            castShadow={shadowsEnabled}
            receiveShadow={shadowsEnabled}
            frustumCulled
          >
            {isConifer ? (
              <coneGeometry args={[1.1, 2.2, 7]} />
            ) : (
              <dodecahedronGeometry args={[1.05, 1]} />
            )}
            <meshStandardMaterial color="#ffffff" roughness={0.84} metalness={0.02} />
          </instancedMesh>
        </group>
      )}

      {/* Boulders & scree stones */}
      {rocks.length > 0 && (
        <instancedMesh
          key={`rocks-${rocks.length}`}
          ref={rockRef}
          args={[undefined, undefined, rocks.length]}
          castShadow={shadowsEnabled}
          receiveShadow={shadowsEnabled}
          frustumCulled
        >
          <dodecahedronGeometry args={[0.75, 0]} />
          <meshStandardMaterial color="#ffffff" roughness={0.92} metalness={0.04} />
        </instancedMesh>
      )}

      {/* Grass & reed tufts */}
      {grasses.length > 0 && (
        <instancedMesh
          key={`grass-${grasses.length}`}
          ref={grassRef}
          args={[undefined, undefined, grasses.length]}
          receiveShadow={shadowsEnabled}
          frustumCulled
        >
          <coneGeometry args={[0.26, 0.55, 4]} />
          <meshStandardMaterial color="#ffffff" roughness={0.9} />
        </instancedMesh>
      )}
    </group>
  );
}
