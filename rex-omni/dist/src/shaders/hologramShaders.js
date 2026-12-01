/**
 * Advanced GLSL Shaders for Rex-Omni v2.0:
 * 1) HologramFresnelMaterial: volumetric 3D rim-glow + scanlines for apples, bars, masks, rails.
 * 2) CurlShatterParticleMaterial: 3,000+ GPU particles exploding with 3D Curl-Noise when GRPO purges rollouts.
 */
import { Color, ShaderMaterial } from '../../vendor/three-and-postprocessing.js';

export function createHologramMaterial(hexColor = '#ff6a1a', baseAlpha = 0.72) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uColor: { value: new Color(hexColor) },
      uOpacity: { value: baseAlpha },
      uTime: { value: 0 },
      uScanFreq: { value: 18.0 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity, uTime, uScanFreq;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.1);
        float scan = 0.78 + 0.22 * sin(vLocalPos.y * uScanFreq - uTime * 5.0);
        vec3 col = uColor * (0.45 + fresnel * 1.45) * scan;
        float alpha = clamp((0.26 + fresnel * 0.78) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createCurlShatterMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2, // AdditiveBlending
    uniforms: {
      uSweepZ: { value: -5.0 },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uPx: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aVel;
      attribute vec3 aColor;
      attribute float aGood;
      attribute float aSize;
      uniform float uSweepZ, uTime, uPx;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vec3 pos = position;

        // Distance behind the cyan GRPO reward wave
        float passed = clamp((uSweepZ - pos.z) * 0.85, 0.0, 2.5);

        if (aGood < 0.5 && passed > 0.0) {
          // Defective rollout shatters outward with curl-like turbulence
          float t = passed;
          vec3 curl = vec3(
            sin(pos.y * 2.7 + uTime * 3.0),
            cos(pos.x * 2.3 - uTime * 2.5),
            sin(pos.x * 1.9 + pos.y * 1.7)
          );
          pos += (aVel * 1.8 + curl * 0.85) * t * t;
          vAlpha = clamp(1.0 - t * 0.65, 0.0, 1.0);
        } else {
          // Good rollout brightens when scanned
          vAlpha = 0.75 + 0.25 * clamp(passed, 0.0, 1.0);
        }

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, aSize * uPx * (22.0 / max(1.0, -mv.z)));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float glow = exp(-d * d * 4.5);
        gl_FragColor = vec4(vColor * glow * 1.5, glow * vAlpha * uOpacity);
      }
    `,
  });
}
