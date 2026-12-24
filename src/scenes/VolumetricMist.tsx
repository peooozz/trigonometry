import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TerrainSpec } from '../game/types';
import type { WorldTheme } from './worldThemes';

interface VolumetricMistProps {
  spec: TerrainSpec;
  theme: WorldTheme;
  layers: number;
}

const MIST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const MIST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uLayerOffset;
  uniform float uOpacity;
  uniform vec3 uMistColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p *= 2.1;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 drift = vec2(uTime * 0.025 + uLayerOffset, -uTime * 0.045);
    float n = fbm(vUv * vec2(3.2, 5.5) + drift);

    // Smoothly fade edges of mist plane so no hard geometry borders ever appear
    float edgeX = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
    float edgeY = smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));

    float alpha = smoothstep(0.28, 0.85, n) * edgeX * edgeY * uOpacity;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(uMistColor, alpha);
  }
`;

export function VolumetricMist({ spec, theme, layers }: VolumetricMistProps) {
  const matRefs = useRef<(THREE.ShaderMaterial | null)[]>([]);

  const layerSpecs = useMemo(() => {
    const arr: { y: number; offset: number; width: number; opacity: number }[] = [];
    for (let i = 0; i < layers; i++) {
      const t = layers > 1 ? i / (layers - 1) : 0.5;
      arr.push({
        y: spec.waterY + 1.0 + t * Math.max(2.4, spec.valleyDepth * 0.36),
        offset: i * 3.17,
        width: spec.gapWidth + 18 + t * 12,
        opacity: (theme.atmosphere.mistOpacity / Math.max(1, layers * 0.55)) * (1 - t * 0.35),
      });
    }
    return arr;
  }, [layers, spec.waterY, spec.valleyDepth, spec.gapWidth, theme.atmosphere.mistOpacity]);

  useFrame((_, delta) => {
    for (let i = 0; i < matRefs.current.length; i++) {
      const mat = matRefs.current[i];
      if (mat) {
        mat.uniforms.uTime.value += delta;
      }
    }
  });

  if (layers <= 0) return null;

  return (
    <group>
      {layerSpecs.map((layer, idx) => (
        <mesh
          key={idx}
          position={[0, layer.y, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={4}
        >
          <planeGeometry args={[layer.width, 168, 1, 1]} />
          <shaderMaterial
            ref={(el) => {
              matRefs.current[idx] = el;
            }}
            vertexShader={MIST_VERTEX_SHADER}
            fragmentShader={MIST_FRAGMENT_SHADER}
            uniforms={{
              uTime: { value: idx * 7.5 },
              uLayerOffset: { value: layer.offset },
              uOpacity: { value: layer.opacity },
              uMistColor: { value: new THREE.Color(theme.atmosphere.mistColor) },
            }}
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
