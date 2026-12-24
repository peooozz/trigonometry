import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface LabelSprite3DProps {
  position: [number, number, number];
  text: string;
  color?: string;
  borderColor?: string;
  bgColor?: string;
  fontSizePx?: number;
  worldHeight?: number;
  renderOrder?: number;
}

/**
 * Crisp offscreen-canvas 3D pill sprite that replaces `@react-three/drei` `<Html>` portals
 * so Three.js scene labels stay frame-locked without nested `ReactDOM.createRoot` StrictMode crashes.
 */
export function LabelSprite3D({
  position,
  text,
  color = '#F4F1EA',
  borderColor = 'rgba(217, 155, 38, 0.55)',
  bgColor = 'rgba(15, 18, 22, 0.92)',
  fontSizePx = 28,
  worldHeight = 0.52,
  renderOrder = 25,
}: LabelSprite3DProps) {
  const { texture, aspect } = useMemo(() => {
    if (typeof document === 'undefined') {
      return { texture: null as THREE.CanvasTexture | null, aspect: 2.5 };
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { texture: null as THREE.CanvasTexture | null, aspect: 2.5 };
    }

    const font = `700 ${fontSizePx}px "JetBrains Mono", "Segoe UI", system-ui, sans-serif`;
    ctx.font = font;
    const textWidth = Math.ceil(ctx.measureText(text).width);
    const padX = 24;
    const padY = 14;
    const w = Math.max(48, textWidth + padX * 2);
    const h = fontSizePx + padY * 2;

    const dpr = 2;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    // Rounded glass pill background
    const radius = Math.min(18, h * 0.45);
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, radius);
    ctx.fillStyle = bgColor;
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w * 0.5, h * 0.52);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    return { texture: tex, aspect: w / h };
  }, [text, color, borderColor, bgColor, fontSizePx]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture) return null;

  return (
    <sprite
      position={position}
      scale={[worldHeight * aspect, worldHeight, 1]}
      renderOrder={renderOrder}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </sprite>
  );
}
