/**
 * Custom GLSL shaders for Act 05 (SFT Large-Box & Glitch) and Act 06 (GRPO 8-Rollout Reward Sweep).
 */
import { Color, ShaderMaterial } from '../../vendor/three-and-postprocessing.js';

export function createLargeBoxWarningMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color('#ff2a4b') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float stripe = step(0.55, fract((vUv.x + vUv.y) * 14.0 - uTime * 1.8));
        float edge = step(0.96, max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0));
        float pulse = 0.65 + 0.35 * sin(uTime * 10.0);
        float a = (stripe * 0.14 + edge * 0.9) * pulse * uOpacity;
        gl_FragColor = vec4(uColor * (1.0 + edge * 0.8), a);
      }
    `,
  });
}

export function createGrpoSweepPlaneMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2,
    side: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color('#00e5ff') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float core = exp(-pow((vUv.x - 0.5) * 9.0, 2.0));
        float grid = 0.5 + 0.5 * sin(vUv.y * 60.0 - uTime * 8.0);
        float a = core * (0.55 + 0.45 * grid) * uOpacity;
        gl_FragColor = vec4(uColor * 1.8, a);
      }
    `,
  });
}
