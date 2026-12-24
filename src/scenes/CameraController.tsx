import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { CameraMode, TerrainSpec } from '../game/types';

interface CameraControllerProps {
  mode: CameraMode;
  idleOrbit: boolean;
  resetCounter: number;
  spec: TerrainSpec;
  disablePointerControls?: boolean;
  onModeChange?: (mode: CameraMode) => void;
}

const CAMERA_TRANSITION_SPEED = 4.2;

function getPresetPose(mode: CameraMode, spec: TerrainSpec): {
  position: THREE.Vector3;
  target: THREE.Vector3;
} {
  const halfGap = spec.gapWidth * 0.5;
  const centerY = (spec.leftAnchorY + spec.rightAnchorY) * 0.5 + 1.2;
  const spanScale = Math.max(1.0, spec.gapWidth / 18);

  switch (mode) {
    case 'side':
      return {
        position: new THREE.Vector3(0, centerY + 1.2, 26 * spanScale),
        target: new THREE.Vector3(0, centerY, 0),
      };
    case 'cinematic':
      return {
        position: new THREE.Vector3(16 * spanScale, centerY + 7.5, 22 * spanScale),
        target: new THREE.Vector3(0, centerY - 1.5, 0),
      };
    case 'abutment':
      return {
        position: new THREE.Vector3(-halfGap - 5.5, spec.leftAnchorY + 3.8, 9.5),
        target: new THREE.Vector3(halfGap * 0.35, centerY - 1.0, 0),
      };
    case 'build':
    default:
      return {
        position: new THREE.Vector3(-5.5 * spanScale, centerY + 7.5, 24 * spanScale),
        target: new THREE.Vector3(0, centerY - 0.5, 0),
      };
  }
}

export function CameraController({
  mode,
  idleOrbit,
  resetCounter,
  spec,
  disablePointerControls = false,
  onModeChange,
}: CameraControllerProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const desiredPos = useRef(new THREE.Vector3(-5.5, 8.7, 24));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.7, 0));
  const isTransitioning = useRef(true);
  const userInteracting = useRef(false);
  const keysPressed = useRef(new Set<string>());

  // Trigger smooth transition when camera mode, resetCounter, or span changes significantly
  useEffect(() => {
    const pose = getPresetPose(mode, spec);
    desiredPos.current.copy(pose.position);
    desiredTarget.current.copy(pose.target);
    isTransitioning.current = true;
  }, [mode, resetCounter, spec.gapWidth, spec.leftAnchorY, spec.rightAnchorY]);

  // Keyboard shortcuts (1-4 camera modes, R reset, WASD/Arrows pan)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      keysPressed.current.add(key);

      if (key === '1') onModeChange?.('build');
      else if (key === '2') onModeChange?.('side');
      else if (key === '3') onModeChange?.('cinematic');
      else if (key === '4') onModeChange?.('abutment');
      else if (key === 'r') {
        const pose = getPresetPose(mode, spec);
        desiredPos.current.copy(pose.position);
        desiredTarget.current.copy(pose.target);
        isTransitioning.current = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [mode, spec, onModeChange]);

  const rightVec = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const dt = Math.min(delta, 0.05);

    // Smooth camera preset transition
    if (isTransitioning.current && !userInteracting.current) {
      const alpha = 1 - Math.exp(-CAMERA_TRANSITION_SPEED * dt);
      camera.position.lerp(desiredPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);

      if (
        camera.position.distanceTo(desiredPos.current) < 0.08 &&
        controls.target.distanceTo(desiredTarget.current) < 0.08
      ) {
        isTransitioning.current = false;
      }
    }

    // Keyboard pan (WASD / Arrow keys)
    if (keysPressed.current.size > 0) {
      const panSpeed = 16 * dt;
      rightVec.current.set(1, 0, 0).applyQuaternion(camera.quaternion);
      rightVec.current.y = 0;
      if (rightVec.current.lengthSq() > 0.001) rightVec.current.normalize();

      const move = new THREE.Vector3();
      if (keysPressed.current.has('a') || keysPressed.current.has('arrowleft')) {
        move.addScaledVector(rightVec.current, -panSpeed);
      }
      if (keysPressed.current.has('d') || keysPressed.current.has('arrowright')) {
        move.addScaledVector(rightVec.current, panSpeed);
      }
      if (keysPressed.current.has('w') || keysPressed.current.has('arrowup')) {
        move.addScaledVector(upVec.current, panSpeed);
      }
      if (keysPressed.current.has('s') || keysPressed.current.has('arrowdown')) {
        move.addScaledVector(upVec.current, -panSpeed);
      }

      if (move.lengthSq() > 0) {
        isTransitioning.current = false;
        camera.position.add(move);
        controls.target.add(move);
      }
    }

    // Clamp target within the playable valley bounds and above water
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -60, 60);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, spec.waterY + 1.0, 26);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -32, 32);

    // Prevent camera from dipping below water or terrain floor
    if (camera.position.y < spec.waterY + 1.3) {
      camera.position.y = spec.waterY + 1.3;
    }

    controls.update();
  });

  const autoRotateSpeed =
    mode === 'cinematic' ? 0.55 : mode === 'build' && idleOrbit ? 0.22 : 0;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!disablePointerControls}
      enableRotate={mode !== 'side'}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.75}
      panSpeed={0.85}
      zoomSpeed={0.95}
      minDistance={7}
      maxDistance={115}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI * 0.485}
      autoRotate={autoRotateSpeed > 0 && !userInteracting.current && !isTransitioning.current}
      autoRotateSpeed={autoRotateSpeed}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onStart={() => {
        userInteracting.current = true;
        isTransitioning.current = false;
      }}
      onEnd={() => {
        userInteracting.current = false;
      }}
    />
  );
}
