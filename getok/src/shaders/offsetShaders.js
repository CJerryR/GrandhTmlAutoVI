/**
 * Act 05 Climax Shaders:
 * 1) Offset Laser Vector Shader (#38bdf8 traveling beam)
 * 2) <DELETE> Particle Annihilation Burst Shader
 */

export const OFFSET_LASER_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const OFFSET_LASER_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005 || uProgress <= 0.005) discard;
    // Beam extends from vUv.x = 0 to uProgress
    float reveal = smoothstep(uProgress + 0.03, uProgress - 0.05, vUv.x);
    float crossProfile = exp(-pow((vUv.y - 0.5) * 2.0, 2.0) * 6.5);
    float headPulse = exp(-pow((vUv.x - uProgress) * 9.0, 2.0)) * 1.4;
    float flow = 0.72 + 0.28 * sin(vUv.x * 28.0 - uTime * 14.0);

    vec3 col = uColor * (flow + headPulse) + vec3(0.6, 0.92, 1.0) * headPulse * 0.65;
    float a = reveal * crossProfile * uOpacity;
    if (a <= 0.01) discard;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

export const ANNIHILATE_PARTICLE_VERT = /* glsl */ `
  attribute vec3 aVelocity;
  attribute float aSize;
  attribute float aSeed;

  uniform float uBurst;   // 0..1 explosion timeline
  uniform float uPx;

  varying float vLife;
  varying float vSeed;

  void main() {
    vLife = uBurst;
    vSeed = aSeed;

    // Exponentially damped radial burst
    float drag = 1.0 - exp(-uBurst * 4.2);
    vec3 displaced = position + aVelocity * drag * 1.55;
    displaced.y += sin(uBurst * 3.14159) * 0.22 * aSeed;

    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    gl_Position = projectionMatrix * mv;
    float fadeScale = (1.0 - smoothstep(0.35, 1.0, uBurst)) * smoothstep(0.0, 0.06, uBurst);
    gl_PointSize = max(1.0, aSize * fadeScale * uPx / max(0.5, -mv.z));
  }
`;

export const ANNIHILATE_PARTICLE_FRAG = /* glsl */ `
  varying float vLife;
  varying float vSeed;

  void main() {
    if (vLife <= 0.005 || vLife >= 0.995) discard;
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    if (d > 1.0) discard;
    float glow = exp(-d * d * 4.5);
    // Flash white -> hot crimson -> warm orange ember
    vec3 hotWhite = vec3(1.0, 0.98, 0.96);
    vec3 crimson = vec3(0.98, 0.24, 0.36);
    vec3 ember = vec3(1.0, 0.42, 0.10);
    vec3 col = mix(hotWhite, mix(crimson, ember, vSeed), smoothstep(0.04, 0.38, vLife));
    float alpha = glow * (1.0 - smoothstep(0.45, 1.0, vLife));
    gl_FragColor = vec4(col * 1.35, alpha);
  }
`;
