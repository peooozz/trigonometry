import { describe, expect, it } from 'vitest';
import { fbm2D, mulberry32, noise2D, ridged2D } from './noise';
import { sampleTerrainHeight, sampleTerrainNormal } from '../scenes/Terrain';
import { WORLD_ORDER, WORLD_THEMES, resolveLightingPreset } from '../scenes/worldThemes';
import { getActiveTerrainSpec } from '../store/graphicsStore';

describe('Noise utilities', () => {
  it('produces deterministic PRNG sequences for a given seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('keeps 2D noise and FBM bounded in [-1, 1] and ridged noise in [0, 1]', () => {
    for (let i = -20; i <= 20; i++) {
      const n = noise2D(i * 0.37, i * -0.53);
      const f = fbm2D(i * 0.21, i * 0.43, 4);
      const r = ridged2D(i * 0.19, i * -0.31, 3);
      expect(n).toBeGreaterThanOrEqual(-1);
      expect(n).toBeLessThanOrEqual(1);
      expect(f).toBeGreaterThanOrEqual(-1);
      expect(f).toBeLessThanOrEqual(1);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
    }
  });
});

describe('Terrain sampling & world themes', () => {
  it('carves a submerged gorge at center and aligns approach banks to anchor height', () => {
    for (const worldId of WORLD_ORDER) {
      const theme = WORLD_THEMES[worldId];
      const spec = getActiveTerrainSpec(20, 2, worldId);

      // Center of chasm should sit well below water level
      const centerY = sampleTerrainHeight(0, 0, spec, theme);
      expect(centerY).toBeLessThan(spec.waterY);

      // Left road approach behind abutment should align closely to leftAnchorY
      const leftRoadY = sampleTerrainHeight(-15, 0, spec, theme);
      expect(leftRoadY).toBeCloseTo(spec.leftAnchorY - 0.14, 0);

      // Right road approach behind abutment should align closely to rightAnchorY (+2m)
      const rightRoadY = sampleTerrainHeight(15, 0, spec, theme);
      expect(rightRoadY).toBeCloseTo(spec.rightAnchorY - 0.14, 0);

      // Surface normal must be normalized with positive upward Y on flat roadbeds
      const normal = sampleTerrainNormal(-15, 0, spec, theme);
      expect(normal.length()).toBeCloseTo(1, 3);
      expect(normal.y).toBeGreaterThan(0.85);

      // Verify large 38m map scales depth accurately and maintains level roadbeds behind both cliffs
      const bigSpec = getActiveTerrainSpec(38, 2.5, worldId);
      expect(bigSpec.valleyDepth).toBeGreaterThan(spec.valleyDepth);
      expect(sampleTerrainHeight(0, 0, bigSpec, theme)).toBeLessThan(bigSpec.waterY);
      expect(sampleTerrainHeight(-25, 0, bigSpec, theme)).toBeCloseTo(bigSpec.leftAnchorY - 0.14, 0);
      expect(sampleTerrainHeight(25, 0, bigSpec, theme)).toBeCloseTo(bigSpec.rightAnchorY - 0.14, 0);
    }
  });

  it('resolves lighting presets for all worlds and times of day', () => {
    for (const worldId of WORLD_ORDER) {
      const theme = WORLD_THEMES[worldId];
      const lighting = resolveLightingPreset(worldId, theme.defaultTimeOfDay);
      expect(lighting.sunIntensity).toBeGreaterThan(0);
      expect(lighting.fogDensity).toBeGreaterThan(0);
    }
  });
});
