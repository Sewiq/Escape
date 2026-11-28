// WebGL renderer wrapper: canvas sizing, pixel ratio cap, missing-WebGL detection.
import * as THREE from 'three';

export interface Renderer {
  readonly three: THREE.WebGLRenderer;
  // Resizes the drawing buffer to the canvas' CSS size; returns true when it changed.
  fit(): boolean;
  width(): number;
  height(): number;
  dispose(): void;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  let three: THREE.WebGLRenderer;
  try {
    three = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    throw new Error('no-webgl');
  }
  three.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  three.outputColorSpace = THREE.SRGBColorSpace;
  three.shadowMap.enabled = false;

  let w = 0;
  let h = 0;
  return {
    three,
    fit() {
      const cw = Math.max(1, Math.round(canvas.clientWidth));
      const ch = Math.max(1, Math.round(canvas.clientHeight));
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (cw === w && ch === h && three.getPixelRatio() === ratio) return false;
      w = cw;
      h = ch;
      three.setPixelRatio(ratio);
      three.setSize(w, h, false);
      return true;
    },
    width: () => w,
    height: () => h,
    dispose: () => three.dispose(),
  };
}
