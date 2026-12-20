import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGraphicsStore } from '../store/graphicsStore';

/**
 * Samples real FPS and WebGL draw-call telemetry every 500ms without causing render churn.
 */
export function PerformanceMonitor() {
  const { gl } = useThree();
  const setTelemetry = useGraphicsStore((s) => s.setTelemetry);

  const frameCount = useRef(0);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    frameCount.current += 1;
    elapsed.current += delta;

    if (elapsed.current >= 0.5) {
      const fps = Math.round(frameCount.current / elapsed.current);
      setTelemetry({
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      });
      frameCount.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}
