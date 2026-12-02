/**
 * Lightweight Post-Processing Shaders extracted from rex-omni / dualvision.
 * uTime is strictly driven by explicit deterministic timeline time t (never wall-clock).
 */
import { Vector2 } from './three.js';

export function createFilmGrainShader() {
  return {
    uniforms: {
      tDiffuse: { value: null },
      uRes: { value: new Vector2(1280, 720) },
      uTime: { value: 0 },
      uGrain: { value: 0.035 },
      uVig: { value: 0.3 },
      uCA: { value: 0.0006 },
      uFlash: { value: 0.0 },
      uGlitch: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uRes;
      uniform float uTime, uGrain, uVig, uCA, uFlash, uGlitch;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec2 uv = vUv;

        if (uGlitch > 0.001) {
          float slice = floor(uv.y * 42.0 + floor(uTime * 18.0));
          float rnd = hash(vec2(slice, floor(uTime * 14.0)));
          if (rnd > 0.78) {
            uv.x += (rnd - 0.89) * 0.065 * uGlitch;
          }
        }

        vec2 dir = uv - 0.5;
        float ca = uCA + uGlitch * 0.0038;
        vec3 col;
        col.r = texture2D(tDiffuse, clamp(uv + dir * ca, 0.0, 1.0)).r;
        col.g = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).g;
        col.b = texture2D(tDiffuse, clamp(uv - dir * ca, 0.0, 1.0)).b;

        if (uGlitch > 0.001) {
          float sl = 0.5 + 0.5 * sin(uv.y * uRes.y * 1.4 + uTime * 30.0);
          col *= mix(1.0, 0.84 + 0.16 * sl, uGlitch * 0.7);
          col.r += 0.04 * uGlitch * step(0.92, hash(vec2(floor(uv.y * 80.0), floor(uTime * 24.0))));
        }

        vec2 frag = uv * uRes;
        col += (hash(frag + fract(uTime) * 91.7) - 0.5) * uGrain;

        float v = smoothstep(1.48, 0.28, length(vUv * 2.0 - 1.0));
        col *= mix(1.0, v, uVig);

        col = mix(col, vec3(1.0, 0.96, 0.92), clamp(uFlash, 0.0, 0.65));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

export const FILM_GRAIN_SHADER = createFilmGrainShader();
