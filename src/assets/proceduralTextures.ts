import * as THREE from 'three';
import { mulberry32 } from '../utils/noise';

export type ProceduralMaterialKind =
  | 'concrete'
  | 'cliffRock'
  | 'terrainTop'
  | 'asphalt'
  | 'steel'
  | 'wood'
  | 'rope';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, PBRTextureSet>();

/**
 * Tileable periodic 2D value noise helper so generated PBR maps wrap seamlessly.
 */
function tileableNoise(
  u: number,
  v: number,
  freq: number,
  grid: Float32Array
): number {
  const x = ((u * freq) % freq + freq) % freq;
  const y = ((v * freq) % freq + freq) % freq;
  const ix0 = Math.floor(x);
  const iy0 = Math.floor(y);
  const ix1 = (ix0 + 1) % freq;
  const iy1 = (iy0 + 1) % freq;
  const fx = x - ix0;
  const fy = y - iy0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const g00 = grid[iy0 * freq + ix0];
  const g10 = grid[iy0 * freq + ix1];
  const g01 = grid[iy1 * freq + ix0];
  const g11 = grid[iy1 * freq + ix1];

  const nx0 = g00 + (g10 - g00) * sx;
  const nx1 = g01 + (g11 - g01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function makeNoiseGrid(freq: number, seed: number): Float32Array {
  const rand = mulberry32(seed);
  const arr = new Float32Array(freq * freq);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = rand();
  }
  return arr;
}

function tileableFbm(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  grids: Float32Array[]
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableNoise(u, v, freq, grids[i]);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless PBR Albedo, Normal (Sobel), Roughness, and AO maps procedurally.
 */
export function getProceduralPBR(
  kind: ProceduralMaterialKind,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8
): PBRTextureSet {
  const key = `${kind}:${repeatX}:${repeatY}`;
  const existing = textureCache.get(key);
  if (existing) {
    existing.map.anisotropy = anisotropy;
    existing.normalMap.anisotropy = anisotropy;
    existing.roughnessMap.anisotropy = anisotropy;
    existing.aoMap.anisotropy = anisotropy;
    return existing;
  }

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');

  colorCanvas.width = normalCanvas.width = roughCanvas.width = aoCanvas.width = size;
  colorCanvas.height = normalCanvas.height = roughCanvas.height = aoCanvas.height = size;

  const colorCtx = colorCanvas.getContext('2d')!;
  const normalCtx = normalCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const aoCtx = aoCanvas.getContext('2d')!;

  const colorImg = colorCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);
  const normalImg = normalCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  const seedMap: Record<ProceduralMaterialKind, number> = {
    concrete: 1101,
    cliffRock: 2203,
    terrainTop: 3307,
    asphalt: 4409,
    steel: 5519,
    wood: 6637,
    rope: 7741,
  };
  const seed = seedMap[kind];
  const baseFreq = 8;
  const grids = [
    makeNoiseGrid(baseFreq, seed + 1),
    makeNoiseGrid(baseFreq * 2, seed + 2),
    makeNoiseGrid(baseFreq * 4, seed + 3),
    makeNoiseGrid(baseFreq * 8, seed + 4),
  ];

  let normalStrength = 2.4;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const pIdx = idx * 4;

      const fbm = tileableFbm(u, v, baseFreq, 4, grids);
      const fine = tileableNoise(u, v, baseFreq * 8, grids[3]);

      let r = 180;
      let g = 180;
      let b = 180;
      let rough = 0.7;
      let ao = 0.9;
      let h = fbm;

      if (kind === 'concrete') {
        normalStrength = 2.0;
        // Formwork panel seams + subtle aggregate pores
        const seamH = Math.abs(((v * 2) % 1) - 0.5) > 0.485 ? 0.14 : 0;
        const seamV = Math.abs(((u * 2) % 1) - 0.5) > 0.488 ? 0.12 : 0;
        const seam = Math.max(seamH, seamV);
        const streak = tileableNoise(u, v * 0.25, baseFreq, grids[0]) * 0.15;
        const speckle = fine > 0.82 ? -0.1 : fine < 0.15 ? 0.08 : 0;

        h = fbm * 0.55 + fine * 0.25 - seam * 0.75 + speckle;
        const shade = 205 + (fbm - 0.5) * 32 - streak * 28 - seam * 45 + speckle * 20;
        r = shade;
        g = shade + 1;
        b = shade + 3;
        rough = 0.78 + (1 - fbm) * 0.14 + seam * 0.08;
        ao = 0.92 - seam * 0.35 - (1 - fbm) * 0.15;
      } else if (kind === 'cliffRock') {
        normalStrength = 3.8;
        // Horizontal sedimentary strata + vertical fracture fissures
        const strata = Math.sin(v * Math.PI * 10 + fbm * 4.5) * 0.5 + 0.5;
        const fissure = Math.abs(tileableNoise(u * 1.4, v * 0.5, baseFreq * 2, grids[1]) - 0.5);
        const crack = fissure < 0.055 ? (0.055 - fissure) * 14 : 0;

        h = fbm * 0.5 + strata * 0.35 + fine * 0.15 - crack * 0.6;
        const tone = 175 + strata * 45 + (fbm - 0.5) * 48 - crack * 75;
        r = tone + 6;
        g = tone;
        b = tone - 6;
        rough = 0.84 + (1 - strata) * 0.12;
        ao = 0.95 - crack * 0.55 - (1 - strata) * 0.2;
      } else if (kind === 'terrainTop') {
        normalStrength = 1.8;
        // Neutral grayscale-tinted micro-detail so vertex colors control biome hue cleanly
        const blade = tileableNoise(u, v, baseFreq * 8, grids[3]);
        h = fbm * 0.6 + blade * 0.4;
        const val = 212 + (fbm - 0.5) * 36 + (blade - 0.5) * 26;
        r = val;
        g = val + 4;
        b = val - 2;
        rough = 0.88 + (1 - fbm) * 0.1;
        ao = 0.86 + fbm * 0.14;
      } else if (kind === 'asphalt') {
        normalStrength = 2.2;
        const grit = fine;
        h = fbm * 0.3 + grit * 0.7;
        const val = 66 + (grit - 0.5) * 26 + (fbm - 0.5) * 14;
        r = val;
        g = val + 2;
        b = val + 5;
        rough = 0.82 + (1 - grit) * 0.14;
        ao = 0.82 + grit * 0.18;
      } else if (kind === 'steel') {
        normalStrength = 1.4;
        const brushed = tileableNoise(u * 4, v * 0.3, baseFreq * 2, grids[1]);
        h = brushed * 0.6 + fbm * 0.4;
        const val = 185 + (brushed - 0.5) * 26 + (fbm - 0.5) * 16;
        r = val - 4;
        g = val;
        b = val + 6;
        rough = 0.32 + (1 - brushed) * 0.22;
        ao = 0.9 + fbm * 0.1;
      } else if (kind === 'wood') {
        normalStrength = 2.1;
        const grain = Math.sin((u * 14 + fbm * 2.8) * Math.PI * 2) * 0.5 + 0.5;
        h = grain * 0.65 + fbm * 0.35;
        r = 178 + grain * 42 + (fbm - 0.5) * 24;
        g = 128 + grain * 34 + (fbm - 0.5) * 18;
        b = 82 + grain * 22 + (fbm - 0.5) * 14;
        rough = 0.72 + (1 - grain) * 0.2;
        ao = 0.82 + grain * 0.18;
      } else if (kind === 'rope') {
        normalStrength = 3.2;
        const twist = Math.sin(((u * 6 + v * 6) + fbm * 0.4) * Math.PI * 2) * 0.5 + 0.5;
        h = twist * 0.75 + fine * 0.25;
        r = 190 + twist * 38;
        g = 165 + twist * 32;
        b = 120 + twist * 24;
        rough = 0.88 + (1 - twist) * 0.1;
        ao = 0.7 + twist * 0.3;
      }

      heights[idx] = h;

      colorImg.data[pIdx] = clamp255(r);
      colorImg.data[pIdx + 1] = clamp255(g);
      colorImg.data[pIdx + 2] = clamp255(b);
      colorImg.data[pIdx + 3] = 255;

      const roughByte = clamp255(rough * 255);
      roughImg.data[pIdx] = roughByte;
      roughImg.data[pIdx + 1] = roughByte;
      roughImg.data[pIdx + 2] = roughByte;
      roughImg.data[pIdx + 3] = 255;

      const aoByte = clamp255(ao * 255);
      aoImg.data[pIdx] = aoByte;
      aoImg.data[pIdx + 1] = aoByte;
      aoImg.data[pIdx + 2] = aoByte;
      aoImg.data[pIdx + 3] = 255;
    }
  }

  // Compute seamless Sobel normal map from heightfield
  const sampleH = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * normalStrength;
      let ny = -dY * normalStrength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const pIdx = (y * size + x) * 4;
      normalImg.data[pIdx] = clamp255((nx * 0.5 + 0.5) * 255);
      normalImg.data[pIdx + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      normalImg.data[pIdx + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      normalImg.data[pIdx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  normalCtx.putImageData(normalImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const set: PBRTextureSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true, anisotropy),
    normalMap: configureTexture(normalCanvas, repeatX, repeatY, false, anisotropy),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false, anisotropy),
    aoMap: configureTexture(aoCanvas, repeatX, repeatY, false, anisotropy),
  };

  textureCache.set(key, set);
  return set;
}
