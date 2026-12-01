/**
 * Custom GLSL shaders for Act 02: 1000-Coord Vocab Unprojection Particles & 1000x1000 Target Grid.
 */
import { Color, ShaderMaterial } from '../../vendor/three-and-postprocessing.js';

export function createLexiconParticleMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2, // AdditiveBlending
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uPx: { value: 1 },
    },
    vertexShader: `
      attribute vec3 aTarget;
      attribute float aDelay;
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uProgress, uTime, uPx;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        float p = clamp((uProgress - aDelay) / max(0.18, 1.0 - aDelay), 0.0, 1.0);
        float s = p * p * (3.0 - 2.0 * p);

        // Cubic arc control point
        vec3 mid = mix(position, aTarget, 0.5) + vec3(0.0, 1.25 * sin(p * 3.14159), 1.4 * sin(p * 3.14159));
        vec3 ab = mix(position, mid, s);
        vec3 bc = mix(mid, aTarget, s);
        vec3 pos = mix(ab, bc, s);
        pos.z += sin(uTime * 2.2 + aDelay * 18.0) * 0.04 * (1.0 - s);

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, aSize * uPx * (22.0 / max(1.0, -mv.z)));
        vAlpha = smoothstep(0.0, 0.12, p);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float glow = exp(-d * d * 4.5) * (1.0 - smoothstep(0.8, 1.0, d));
        gl_FragColor = vec4(vColor * glow * 1.35, glow * vAlpha * uOpacity);
      }
    `,
  });
}

export function createTargetPlaneMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2, // DoubleSide
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uScanY: { value: 0 },
      uAccent: { value: new Color('#ff6a1a') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity, uScanY;
      uniform vec3 uAccent;
      varying vec2 vUv;

      void main() {
        vec2 g10 = abs(fract(vUv * 10.0 - 0.5) - 0.5) / fwidth(vUv * 10.0);
        float major = 1.0 - min(min(g10.x, g10.y), 1.0);

        vec2 g50 = abs(fract(vUv * 50.0 - 0.5) - 0.5) / fwidth(vUv * 50.0);
        float minor = 1.0 - min(min(g50.x, g50.y), 1.0);

        float border = step(0.985, max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0));
        float scan = exp(-pow((vUv.y - fract(uScanY)) * 18.0, 2.0));

        vec3 base = vec3(0.05, 0.06, 0.085);
        vec3 col = base
          + vec3(0.18, 0.22, 0.30) * minor * 0.22
          + vec3(0.32, 0.38, 0.50) * major * 0.45
          + uAccent * (border * 0.85 + scan * 0.38);

        float alpha = (0.35 + major * 0.35 + border * 0.5 + scan * 0.25) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
