import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TerrainSpec } from '../game/types';
import type { LightingPreset, WorldTheme } from './worldThemes';

interface WaterPlaneProps {
  spec: TerrainSpec;
  theme: WorldTheme;
  lighting: LightingPreset;
  segments: number;
}

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uWaveHeight;
  uniform float uWaveFreq;
  uniform float uChoppiness;

  varying vec3 vWorldPos;
  varying float vWaveCrest;

  float evalWave(vec2 p, float t) {
    float flowZ = p.y - t * uFlowSpeed * 2.2;
    float w1 = sin(p.x * uWaveFreq + flowZ * uWaveFreq * 1.15);
    float w2 = cos(p.x * uWaveFreq * 1.7 - flowZ * uWaveFreq * 0.9 + t * 0.7);
    float w3 = sin((p.x * 0.6 + flowZ * 0.8) * uWaveFreq * 2.4 + t * 1.35);
    return (w1 * 0.5 + w2 * 0.32 + w3 * 0.18) * uWaveHeight;
  }

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float h = evalWave(worldPos.xz, uTime);
    worldPos.y += h;
    vWaveCrest = clamp((h / max(0.001, uWaveHeight)) * 0.5 + 0.5, 0.0, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uWaveFreq;
  uniform float uChoppiness;
  uniform float uFoamAmount;
  uniform float uGapHalf;
  uniform float uSeedOffset;

  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying float vWaveCrest;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 flowUv = vec2(vWorldPos.x * 0.25, vWorldPos.z * 0.25 - uTime * uFlowSpeed * 0.45);
    vec2 rippleUv2 = vec2(vWorldPos.x * 0.45 + uTime * 0.14, vWorldPos.z * 0.45 - uTime * uFlowSpeed * 0.72);

    // Multi-scale normal perturbation for realistic water ripples & sun glints
    float n1 = fbm(flowUv * (2.2 + uWaveFreq));
    float n2 = fbm(rippleUv2 * (3.6 + uWaveFreq * 1.4));
    float nx = (n1 - 0.5) * 1.4 + (n2 - 0.5) * 0.9;
    float nz = (fbm(flowUv * 2.7 + 17.3) - 0.5) * 1.4 + (n2 - 0.5) * 0.9;
    vec3 N = normalize(vec3(nx * uChoppiness, 1.6, nz * uChoppiness));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);

    // Approximate channel centerline meander to shade depth & shoreline foam
    float bridgeZoneFade = smoothstep(5.0, 22.0, abs(vWorldPos.z));
    float meander = bridgeZoneFade * (
      sin(vWorldPos.z * 0.045 + uSeedOffset) * (uGapHalf * 0.28) +
      cos(vWorldPos.z * 0.021) * 2.2
    );
    float distFromChannel = abs(vWorldPos.x - meander);
    float bankRatio = clamp(distFromChannel / max(2.0, uGapHalf * 0.9), 0.0, 1.3);

    vec3 waterBase = mix(uDeepColor, uShallowColor, smoothstep(0.25, 1.05, bankRatio));

    // Fresnel sky reflection
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    vec3 skyRefl = mix(waterBase, uSkyColor * 0.95, clamp(fresnel * 0.82 + 0.08, 0.0, 0.88));

    // Crisp sun specular sparkle
    float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.85;
    float broadSpec = pow(max(dot(N, H), 0.0), 22.0) * 0.18;
    vec3 litWater = skyRefl + uSunColor * (spec + broadSpec);

    // Animated shoreline foam + whitewater current streaks + storm whitecaps
    float shoreDist = abs(bankRatio - 0.78);
    float shoreBand = 1.0 - smoothstep(0.0, 0.28, shoreDist);
    float foamNoise = fbm(flowUv * 4.5 + vec2(n1 * 1.3, n2 * 1.3));
    float shoreFoam = smoothstep(0.42, 0.74, foamNoise + shoreBand * 0.55) * shoreBand;

    float currentFoam = smoothstep(0.68, 0.88, foamNoise + vWaveCrest * 0.22) * 0.45;
    float crestFoam = smoothstep(0.72, 0.96, vWaveCrest + (n2 - 0.5) * 0.28) * 0.75;

    float totalFoam = clamp((shoreFoam + currentFoam * uFoamAmount + crestFoam * max(0.0, uFoamAmount - 0.4)) * uFoamAmount, 0.0, 1.0);
    vec3 color = mix(litWater, uFoamColor, totalFoam * 0.88);

    // Exponential squared distance fog matching Three.js FogExp2
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 0.92);
  }
`;

export function WaterPlane({ spec, theme, lighting, segments }: WaterPlaneProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const sunDirection = useMemo(() => {
    const phi = THREE.MathUtils.degToRad(90 - lighting.sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(lighting.sunAzimuthDeg);
    return new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();
  }, [lighting.sunAzimuthDeg, lighting.sunElevationDeg]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlowSpeed: { value: theme.water.flowSpeed },
      uWaveHeight: { value: theme.water.waveHeight },
      uWaveFreq: { value: theme.water.waveFrequency },
      uChoppiness: { value: theme.water.choppiness },
      uFoamAmount: { value: theme.water.foamAmount },
      uGapHalf: { value: spec.gapWidth * 0.5 },
      uSeedOffset: { value: theme.seed * 0.01 },
      uShallowColor: { value: new THREE.Color(theme.water.shallowColor) },
      uDeepColor: { value: new THREE.Color(theme.water.deepColor) },
      uFoamColor: { value: new THREE.Color(theme.water.foamColor) },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color(lighting.sunColor) },
      uSkyColor: { value: new THREE.Color(lighting.skyHorizonColor) },
      uFogColor: { value: new THREE.Color(lighting.fogColor) },
      uFogDensity: { value: lighting.fogDensity },
    }),
    []
  );

  // Sync reactive theme/lighting props into uniforms without recreating shader
  useEffect(() => {
    if (!matRef.current) return;
    const u = matRef.current.uniforms;
    u.uFlowSpeed.value = theme.water.flowSpeed;
    u.uWaveHeight.value = theme.water.waveHeight;
    u.uWaveFreq.value = theme.water.waveFrequency;
    u.uChoppiness.value = theme.water.choppiness;
    u.uFoamAmount.value = theme.water.foamAmount;
    u.uGapHalf.value = spec.gapWidth * 0.5;
    u.uSeedOffset.value = theme.seed * 0.01;
    u.uShallowColor.value.set(theme.water.shallowColor);
    u.uDeepColor.value.set(theme.water.deepColor);
    u.uFoamColor.value.set(theme.water.foamColor);
    u.uSunDir.value.copy(sunDirection);
    u.uSunColor.value.set(lighting.sunColor);
    u.uSkyColor.value.set(lighting.skyHorizonColor);
    u.uFogColor.value.set(lighting.fogColor);
    u.uFogDensity.value = lighting.fogDensity;
  }, [theme, spec.gapWidth, sunDirection, lighting]);

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += delta;
    }
  });

  const waterWidth = Math.max(60, spec.gapWidth + 42);

  return (
    <mesh
      position={[0, spec.waterY, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow={false}
    >
      <planeGeometry args={[waterWidth, 176, segments, segments]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={WATER_VERTEX_SHADER}
        fragmentShader={WATER_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
      />
    </mesh>
  );
}
