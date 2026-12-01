import { Vector2 } from "../lib/three.js";

// Cinema-grade film grain + radial chromatic aberration + soft vignette + flash postprocessing pass
// IMPORTANT: All smoothstep(edge0, edge1, x) strictly satisfy edge0 < edge1 for Apple Metal / WebGL2 compliance!
export const FILM_GRAIN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uGrain: { value: 0.032 },
    uVig: { value: 0.22 },
    uCA: { value: 0.0007 },
    uFlash: { value: 0 },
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
    uniform float uTime, uGrain, uVig, uCA, uFlash;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 dir = vUv - 0.5;
      float r2 = dot(dir, dir);
      vec2 caOffset = dir * (uCA * (0.6 + 1.6 * r2));

      vec3 col;
      col.r = texture2D(tDiffuse, clamp(vUv + caOffset, 0.0, 1.0)).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, clamp(vUv - caOffset, 0.0, 1.0)).b;

      // Soft highlight roll-off without crushing darks
      col = col / (1.0 + col * 0.18);

      // Subtle dynamic film grain
      vec2 frag = vUv * uRes;
      float grain = (hash(frag + fract(uTime * 1.7) * 97.3) - 0.5) * uGrain;
      col += grain;

      // Gentle cinema vignette (strictly edge0 < edge1!)
      float vig = 1.0 - smoothstep(0.45, 1.55, length(dir * 2.0));
      col *= mix(1.0, vig, uVig);

      // Collapse flash pulse
      col = mix(col, vec3(0.92, 0.99, 1.0), clamp(uFlash, 0.0, 0.65));

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

export const POINTER_VERT = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uPx;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.0, aSize * uPx / max(0.5, -mv.z));
  }
`;

export const POINTER_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    float a = exp(-d * d * 4.5) * (1.0 - smoothstep(0.85, 1.0, d)) * vAlpha;
    if (a < 0.005) discard;
    gl_FragColor = vec4(vColor * a, a);
  }
`;
