import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type BurstKind = 'sparks' | 'splinters' | 'dust' | 'splash';

interface ParticleItem {
  active: boolean;
  kind: BurstKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 180;
const particlePool: ParticleItem[] = Array.from({ length: MAX_PARTICLES }, () => ({
  active: false,
  kind: 'sparks',
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  scale: 1,
  life: 0,
  maxLife: 1,
}));

let poolCursor = 0;

export function emitParticleBurst(
  kind: BurstKind,
  x: number,
  y: number,
  z: number,
  count = 22
) {
  for (let i = 0; i < count; i++) {
    const item = particlePool[poolCursor];
    poolCursor = (poolCursor + 1) % MAX_PARTICLES;

    item.active = true;
    item.kind = kind;
    item.x = x + (Math.random() - 0.5) * 0.4;
    item.y = y + (Math.random() - 0.5) * 0.3;
    item.z = z + (Math.random() - 0.5) * 0.8;
    item.rx = Math.random() * Math.PI;
    item.ry = Math.random() * Math.PI;
    item.rz = Math.random() * Math.PI;

    if (kind === 'sparks') {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 7;
      item.vx = Math.cos(a) * spd;
      item.vy = 2 + Math.random() * 6;
      item.vz = Math.sin(a) * spd * 0.6;
      item.scale = 0.09 + Math.random() * 0.08;
      item.maxLife = 0.55 + Math.random() * 0.35;
    } else if (kind === 'splinters') {
      item.vx = (Math.random() - 0.5) * 7;
      item.vy = 1.5 + Math.random() * 5;
      item.vz = (Math.random() - 0.5) * 4;
      item.scale = 0.22 + Math.random() * 0.2;
      item.maxLife = 1.1 + Math.random() * 0.6;
    } else if (kind === 'splash') {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.5;
      item.vx = Math.cos(a) * spd;
      item.vy = 4.5 + Math.random() * 6.5;
      item.vz = Math.sin(a) * spd;
      item.scale = 0.2 + Math.random() * 0.22;
      item.maxLife = 0.8 + Math.random() * 0.45;
    } else {
      // dust
      item.vx = (Math.random() - 0.5) * 2.5;
      item.vy = 0.6 + Math.random() * 1.8;
      item.vz = (Math.random() - 0.5) * 2.5;
      item.scale = 0.38 + Math.random() * 0.35;
      item.maxLife = 0.9 + Math.random() * 0.5;
    }
    item.life = item.maxLife;
  }
}

export function clearParticles() {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    particlePool[i].active = false;
  }
}

const dummy = new THREE.Object3D();
const tempColor = new THREE.Color();

export function Particles3D() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, new THREE.Color('#ffffff'));
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.05);
    let anyActive = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particlePool[i];
      if (!p.active) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const gravity = p.kind === 'dust' ? -0.5 : -13.5;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += 4 * dt;
      p.ry += 3 * dt;

      const t = p.life / p.maxLife;
      const sx = p.kind === 'splinters' ? p.scale * 1.9 : p.scale * t;
      const sy = p.kind === 'splinters' ? p.scale * 0.45 : p.scale * t;
      const sz = p.kind === 'splinters' ? p.scale * 0.45 : p.scale * t;

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (p.kind === 'sparks') tempColor.set('#FFB74D');
      else if (p.kind === 'splinters') tempColor.set('#B87A44');
      else if (p.kind === 'splash') tempColor.set('#D8F3FF');
      else tempColor.set('#B0B8C2');
      mesh.setColorAt(i, tempColor);
    }

    if (anyActive) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_PARTICLES]}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color="#ffffff"
        roughness={0.45}
        emissive="#ff9f43"
        emissiveIntensity={0.22}
      />
    </instancedMesh>
  );
}
