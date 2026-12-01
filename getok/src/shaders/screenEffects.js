import * as THREE from 'three';

/**
 * Cinema post-processing shader inspired by MotionHarness FILM_GRAIN_SHADER:
 * chromatic aberration (uCA), film grain (uGrain), vignette (uVig),
 * transient flash pulse (uFlash), and subtle optical scanline sheen.
 */
export const FILM_GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1920, 1080) },
    uTime: { value: 0 },
    uGrain: { value: 0.045 },
    uVig: { value: 0.34 },
    uCA: { value: 0.0008 },
    uFlash: { value: 0.0 },
    uGlitch: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVig;
    uniform float uCA;
    uniform float uFlash;
    uniform float uGlitch;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 frag = uv * uRes;

      // Subtle horizontal scanline tear during Act 01 1D coordinate collapse
      if (uGlitch > 0.001) {
        float band = floor(uv.y * 42.0);
        float rnd = hash(vec2(band, floor(uTime * 18.0)));
        float tear = step(0.86, rnd) * (rnd - 0.86) * 0.16 * uGlitch;
        uv.x = clamp(uv.x + (rnd > 0.93 ? tear : -tear), 0.0, 1.0);
      }

      vec2 dir = uv - 0.5;
      float ca = uCA + uGlitch * 0.0042;
      vec3 col;
      col.r = texture2D(tDiffuse, clamp(uv + dir * ca, 0.0, 1.0)).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, clamp(uv - dir * ca, 0.0, 1.0)).b;

      // Subtle film grain
      col += (hash(frag + fract(uTime) * 91.7) - 0.5) * uGrain;

      // Cinema vignette
      float vig = smoothstep(1.48, 0.28, length(vUv * 2.0 - 1.0));
      col *= mix(1.0, vig, uVig);

      // Transient annihilation / finale flash
      col = mix(col, vec3(1.0, 0.97, 0.94), clamp(uFlash, 0.0, 0.65));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
