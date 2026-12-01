/**
 * Custom GLSL shaders for Act 03 & Act 07: Laser Point-Shooting Beams & Glowing Coordinate Nodes.
 */
import { Color, ShaderMaterial } from '../../vendor/three-and-postprocessing.js';

export function createLaserBeamMaterial(hexColor = '#ff6a1a') {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2, // AdditiveBlending
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color(hexColor) },
    },
    vertexShader: `
      attribute float aAlong;
      varying float vAlong;
      void main() {
        vAlong = aAlong;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying float vAlong;
      void main() {
        float pulse = 0.65 + 0.35 * sin(vAlong * 18.0 - uTime * 12.0);
        float head = smoothstep(0.0, 0.12, vAlong) * (0.4 + 0.6 * vAlong);
        gl_FragColor = vec4(uColor * (1.2 + pulse * 0.5), head * uOpacity);
      }
    `,
  });
}

export function createGlowPointMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2, // AdditiveBlending
    uniforms: {
      uOpacity: { value: 1.0 },
      uPx: { value: 1.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uPx, uTime;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float breathe = 0.92 + 0.14 * sin(uTime * 4.0 + position.x * 3.0);
        gl_PointSize = max(2.0, aSize * breathe * uPx * (24.0 / max(1.0, -mv.z)));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float core = smoothstep(0.55, 0.0, d);
        float halo = exp(-d * d * 4.2);
        vec3 col = mix(vColor, vec3(1.0), core * 0.65);
        gl_FragColor = vec4(col * halo * 1.4, halo * uOpacity);
      }
    `,
  });
}
