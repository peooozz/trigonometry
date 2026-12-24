import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment as DreiEnvironment, Lightformer, Stars } from '@react-three/drei';
import * as THREE from 'three';
import type { GraphicsQualityConfig, TerrainSpec, TimeOfDay } from '../game/types';
import { mulberry32 } from '../utils/noise';
import type { LightingPreset, WorldTheme } from './worldThemes';

interface SceneEnvironmentProps {
  spec: TerrainSpec;
  theme: WorldTheme;
  lighting: LightingPreset;
  timeOfDay: TimeOfDay;
  qualityConfig: GraphicsQualityConfig;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunGlow;
  uniform float uLightning;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);
    float skyT = pow(clamp(h, 0.0, 1.0), 0.58);
    vec3 sky = mix(uHorizonColor, uTopColor, skyT);

    // Horizon haze blend below horizon
    float below = smoothstep(0.05, -0.18, dir.y);
    sky = mix(sky, uHorizonColor * 0.72, below);

    // Sun / moon atmospheric halo & disc
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 12.0) * 0.35 * uSunGlow;
    float disc = smoothstep(0.9982, 0.9994, sunDot) * 1.45 * uSunGlow;
    sky += uSunColor * (halo + disc);

    // Optional distant storm lightning flash
    sky += vec3(0.55, 0.72, 1.0) * uLightning * 0.35;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export function SceneEnvironment({
  spec,
  theme,
  lighting,
  timeOfDay,
  qualityConfig,
}: SceneEnvironmentProps) {
  const { gl } = useThree();
  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const pointsRef = useRef<THREE.Points>(null);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = lighting.exposure;
  }, [gl, lighting.exposure]);

  const sunPosition = useMemo(() => {
    const phi = THREE.MathUtils.degToRad(90 - lighting.sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(lighting.sunAzimuthDeg);
    return new THREE.Vector3().setFromSphericalCoords(68, phi, theta);
  }, [lighting.sunAzimuthDeg, lighting.sunElevationDeg]);

  const sunDirection = useMemo(() => sunPosition.clone().normalize(), [sunPosition]);

  const skyUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color(lighting.skyTopColor) },
      uHorizonColor: { value: new THREE.Color(lighting.skyHorizonColor) },
      uSunDir: { value: sunDirection.clone() },
      uSunColor: { value: new THREE.Color(lighting.sunColor) },
      uSunGlow: { value: timeOfDay === 'night' ? 0.38 : 1.0 },
      uLightning: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    if (!skyMatRef.current) return;
    skyMatRef.current.uniforms.uTopColor.value.set(lighting.skyTopColor);
    skyMatRef.current.uniforms.uHorizonColor.value.set(lighting.skyHorizonColor);
    skyMatRef.current.uniforms.uSunDir.value.copy(sunDirection);
    skyMatRef.current.uniforms.uSunColor.value.set(lighting.sunColor);
    skyMatRef.current.uniforms.uSunGlow.value = timeOfDay === 'night' ? 0.38 : 1.0;
  }, [lighting, sunDirection, timeOfDay]);

  // Atmospheric weather particles (rain / snow / pollen dust)
  const particleData = useMemo(() => {
    const count = qualityConfig.weatherParticles;
    const rand = mulberry32(theme.seed + 7717);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() * 2 - 1) * 38;
      positions[i * 3 + 1] = -8 + rand() * 30;
      positions[i * 3 + 2] = (rand() * 2 - 1) * 34;
      speeds[i] = 0.75 + rand() * 0.65;
    }
    return { count, positions, speeds };
  }, [qualityConfig.weatherParticles, theme.seed]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // Update weather particle positions in place (zero GC)
    if (pointsRef.current) {
      const pos = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const isStorm = theme.weather === 'storm';
      const isSnow = theme.weather === 'snow';

      const fallSpeed = isStorm ? 26 : isSnow ? 2.4 : 0.35;
      const driftX = isStorm ? -6.5 : isSnow ? Math.sin(t * 0.6) * 0.9 : 0.45;

      for (let i = 0; i < particleData.count; i++) {
        const s = particleData.speeds[i];
        const ix = i * 3;
        arr[ix] += driftX * s * delta;
        arr[ix + 1] -= fallSpeed * s * delta;
        if (!isStorm) {
          arr[ix + 2] += Math.cos(t * 0.5 + i) * 0.25 * delta;
        }
        if (arr[ix + 1] < spec.waterY - 1) {
          arr[ix + 1] = 22;
        }
        if (arr[ix] < -38) arr[ix] += 76;
        if (arr[ix] > 38) arr[ix] -= 76;
      }
      pos.needsUpdate = true;
    }

    // Occasional distant lightning shimmer in Storm Coast
    if (theme.weather === 'storm' && skyMatRef.current) {
      const cycle = t % 9.5;
      const pulse =
        cycle > 8.9 && cycle < 9.08
          ? 1.0
          : cycle > 9.15 && cycle < 9.26
            ? 0.65
            : 0;
      skyMatRef.current.uniforms.uLightning.value = pulse;
      if (sunLightRef.current) {
        sunLightRef.current.intensity = lighting.sunIntensity + pulse * 2.2;
      }
    } else if (skyMatRef.current) {
      skyMatRef.current.uniforms.uLightning.value = 0;
    }
  });

  const midAnchorY = (spec.leftAnchorY + spec.rightAnchorY) * 0.5;

  return (
    <>
      <color attach="background" args={[lighting.fogColor]} />
      <fogExp2 attach="fog" args={[lighting.fogColor, lighting.fogDensity]} />

      {/* Atmospheric gradient sky dome */}
      <mesh scale={[290, 290, 290]} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_VERTEX_SHADER}
          fragmentShader={SKY_FRAGMENT_SHADER}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Night / dusk starfield */}
      {lighting.starsOpacity > 0.05 && (
        <Stars
          radius={140}
          depth={40}
          count={2200}
          factor={3.5}
          saturation={0.2}
          fade
          speed={0.4}
        />
      )}

      {/* Procedural offline HDRI environment map for accurate PBR reflections */}
      <DreiEnvironment
        key={`${theme.id}-${timeOfDay}`}
        resolution={256}
        frames={1}
        environmentIntensity={lighting.envIntensity}
      >
        <color attach="background" args={[lighting.skyHorizonColor]} />
        {/* Zenith sky dome lightformer */}
        <Lightformer
          form="ring"
          intensity={1.6}
          color={lighting.skyTopColor}
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
        {/* Sun hotspot */}
        <Lightformer
          form="circle"
          intensity={4.5}
          color={lighting.sunColor}
          position={[sunDirection.x * 16, sunDirection.y * 16, sunDirection.z * 16]}
          scale={[6, 6, 1]}
          target={[0, 0, 0]}
        />
        {/* Warm/cool horizon fill */}
        <Lightformer
          form="rect"
          intensity={1.1}
          color={lighting.skyHorizonColor}
          position={[0, 2, -18]}
          scale={[40, 10, 1]}
        />
        {/* Ground / water bounce */}
        <Lightformer
          form="rect"
          intensity={0.7}
          color={lighting.groundBounceColor}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[40, 40, 1]}
        />
      </DreiEnvironment>

      {/* Hemisphere sky/ground ambient bounce */}
      <hemisphereLight
        args={[lighting.skyHorizonColor, lighting.groundBounceColor, lighting.ambientIntensity]}
      />

      {/* Primary directional sun/moon key light with tight shadow frustum */}
      <directionalLight
        ref={sunLightRef}
        position={sunPosition}
        intensity={lighting.sunIntensity}
        color={lighting.sunColor}
        castShadow={qualityConfig.shadowsEnabled}
        shadow-mapSize={[qualityConfig.shadowMapSize, qualityConfig.shadowMapSize]}
        shadow-camera-near={10}
        shadow-camera-far={200}
        shadow-camera-left={-64}
        shadow-camera-right={64}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-bias={-0.00035}
        shadow-normalBias={0.035}
      />

      {/* Subtle rim/fill directional light from opposite side for canyon depth */}
      <directionalLight
        position={[-sunPosition.x * 0.6, 18, -sunPosition.z * 0.6]}
        intensity={lighting.ambientIntensity * 0.55}
        color={lighting.skyTopColor}
      />

      {/* Grounding contact shadows along abutment deck plane */}
      {qualityConfig.contactShadows && (
        <ContactShadows
          position={[0, midAnchorY + 0.02, 0]}
          opacity={0.38}
          scale={Math.max(44, spec.gapWidth + 16)}
          blur={2.2}
          far={6}
          resolution={256}
          color="#0a0f18"
        />
      )}

      {/* Atmospheric weather particles */}
      {particleData.count > 0 && (
        <points ref={pointsRef} key={`weather-${theme.id}-${particleData.count}`} frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particleData.positions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            color={theme.atmosphere.particleTint}
            size={theme.weather === 'snow' ? 0.22 : theme.weather === 'storm' ? 0.14 : 0.12}
            transparent
            opacity={theme.weather === 'storm' ? 0.55 : theme.weather === 'snow' ? 0.8 : 0.35}
            depthWrite={false}
          />
        </points>
      )}
    </>
  );
}
