/**
 * Act 06 Geometry-Aware GRPO Dual Reward Landscape Shader:
 * Left side: Jagged, high-entropy 1D text-coordinate reward cliffs.
 * Right side: Smooth, low-entropy 2D GETok convex reward basin.
 */

export const LANDSCAPE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSide;    // -1.0 = jagged 1D, +1.0 = smooth 2D GETok
  uniform float uReveal;

  varying float vHeight;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float jaggedField(vec2 p) {
    vec2 cell = floor(p * 6.5);
    float spike = hash(cell) * 1.55;
    float ridge = abs(sin(p.x * 11.0) * cos(p.y * 9.5)) * 0.55;
    float falloff = exp(-dot(p, p) * 0.42);
    return (spike * 0.7 + ridge - 0.45) * falloff;
  }

  float smoothField(vec2 p) {
    // Smooth convex 2D reward hill peaking at center
    float peak = 1.65 * exp(-dot(p, p) * 0.65);
    float ripple = 0.08 * sin(length(p) * 5.0 - uTime * 2.2) * exp(-dot(p, p) * 0.4);
    return peak + ripple;
  }

  void main() {
    vUv = uv;
    vec2 p = (uv - 0.5) * 4.0;
    float h = uSide < 0.0 ? jaggedField(p) : smoothField(p);
    h *= uReveal;
    vHeight = h;

    vec3 pos = position;
    pos.y += h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const LANDSCAPE_FRAG = /* glsl */ `
  uniform float uSide;
  uniform float uOpacity;
  varying float vHeight;
  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005) discard;

    // Fine topographic grid + contour lines
    vec2 g = abs(fract(vUv * 24.0 - 0.5) - 0.5) / fwidth(vUv * 24.0);
    float gridLine = 1.0 - min(min(g.x, g.y), 1.0);
    float contour = 1.0 - smoothstep(0.02, 0.07, abs(fract(vHeight * 3.5) - 0.5));

    vec3 lowCol = vec3(0.06, 0.08, 0.12);
    vec3 highCol = uSide < 0.0
      ? vec3(1.0, 0.25, 0.22)   // Jagged 1D crimson alert
      : vec3(0.18, 0.85, 0.62); // Smooth 2D emerald-cyan optimum

    float hNorm = clamp((vHeight + 0.3) / 1.8, 0.0, 1.0);
    vec3 base = mix(lowCol, highCol, hNorm * 0.85);
    base += highCol * contour * 0.45;
    base += vec3(0.45, 0.55, 0.72) * gridLine * 0.22;

    float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                   * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    gl_FragColor = vec4(base, uOpacity * edgeFade * 0.9);
  }
`;
