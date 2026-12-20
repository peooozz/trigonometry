import { Bloom, EffectComposer, SMAA, Vignette } from '@react-three/postprocessing';
import type { GraphicsQuality } from '../game/types';

export function PostEffects({ quality }: { quality: GraphicsQuality }) {
  if (quality === 'low' || quality === 'medium') return null;

  return (
    <EffectComposer multisampling={quality === 'ultra' ? 4 : 0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.96}
        luminanceSmoothing={0.22}
        intensity={0.38}
      />
      <Vignette offset={0.32} darkness={0.3} />
      {quality === 'ultra' ? <SMAA /> : <></>}
    </EffectComposer>
  );
}
