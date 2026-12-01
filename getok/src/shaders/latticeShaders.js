/**
 * GETok v4.0 Custom GLSL Shaders:
 * 1) 32x32 Optical Spatial Lattice (Instanced 1,024 anchors with comet wake)
 * 2) Analytical Bicycle SDF Field (two hollow wheels + diamond frame + handlebars):
 *    - Mode 0: Live Morphological Erosion E (emerald) / Dilation D (amber) / Gradient Ribbon B (crimson)
 *              + Elastic Green Zipper Contour Snap in Act 05
 *    - Mode 1: Dual-Lens Laser Sweep comparing 1D Fragmented Static vs 2D Smooth GETok Bicycle Activation
 */

export const LATTICE_NODE_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aScale;
  attribute float aAlpha;
  attribute float aLift;

  uniform float uTime;
  uniform float uWave;

  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vColor = aColor;
    vAlpha = aAlpha;

    vec3 pos = position * aScale;
    vec4 worldPos = instanceMatrix * vec4(pos, 1.0);
    float radial = length(worldPos.xz);
    worldPos.y += aLift + sin(radial * 1.6 - uTime * 2.6) * 0.04 * uWave;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const LATTICE_NODE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    float core = exp(-d * d * 9.5);
    float ring = smoothstep(0.78, 0.64, d) * smoothstep(0.45, 0.58, d) * 0.58;
    float a = clamp(core + ring, 0.0, 1.0) * vAlpha;
    if (a <= 0.008) discard;
    vec3 glow = vColor * (0.85 + core * 1.05);
    gl_FragColor = vec4(glow, a);
  }
`;

export const MORPHOLOGY_FIELD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const MORPHOLOGY_FIELD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBandReveal;   // 0..1 reveal E/D/B bands
  uniform float uSweepAngle;   // 0..1 morphological kernel sweep reveal
  uniform float uTightness;    // 0 = coarse wobbly mask, 1 = zipper-snapped tight bicycle mask
  uniform float uHeatMode;     // 0 = morphology mode, 1 = 1D vs 2D laser sweep heatmap compare
  uniform float uScanX;        // -1.2..1.2 laser divider position in HeatMode

  varying vec2 vUv;

  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  // Analytical 2D Bicycle SDF (hollow wheels + diamond frame + handlebars + saddle)
  float bicycleSDF(vec2 p) {
    // Scale to match 3D bicycle sitting on board
    vec2 q = p * 1.12;
    // Two hollow tires
    float rearTire  = abs(length(q - vec2(-0.46, -0.14)) - 0.24) - 0.036;
    float frontTire = abs(length(q - vec2( 0.46, -0.14)) - 0.24) - 0.036;
    // Diamond frame struts
    float s1 = sdSegment(q, vec2(-0.46, -0.14), vec2(-0.05, -0.14)) - 0.026;
    float s2 = sdSegment(q, vec2(-0.46, -0.14), vec2(-0.18,  0.24)) - 0.026;
    float s3 = sdSegment(q, vec2(-0.05, -0.14), vec2(-0.18,  0.24)) - 0.028;
    float s4 = sdSegment(q, vec2(-0.05, -0.14), vec2( 0.29,  0.23)) - 0.030;
    float s5 = sdSegment(q, vec2(-0.18,  0.24), vec2( 0.29,  0.23)) - 0.028;
    // Fork + handlebar + saddle
    float s6 = sdSegment(q, vec2( 0.46, -0.14), vec2( 0.33,  0.34)) - 0.028;
    float s7 = sdSegment(q, vec2( 0.33,  0.34), vec2( 0.44,  0.31)) - 0.024;
    float s8 = sdSegment(q, vec2(-0.28,  0.27), vec2(-0.09,  0.26)) - 0.032;

    float d = min(rearTire, frontTire);
    d = min(d, min(min(s1, s2), min(s3, s4)));
    d = min(d, min(min(s5, s6), min(s7, s8)));
    return d;
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    if (uOpacity <= 0.005) discard;
    // Flip Y so bicycle sits upright facing viewer on XZ plane
    vec2 p = vec2(vUv.x * 2.0 - 1.0, (1.0 - vUv.y) * 2.0 - 1.0);

    // Mode 1: Act 02 Dual-Lens Laser Scanner (1D Fragmented Static vs 2D Smooth GETok Bicycle)
    if (uHeatMode > 0.5) {
      float split = smoothstep(uScanX - 0.02, uScanX + 0.02, p.x);

      // Left of laser: fragmented noisy 1D patch blocks
      vec2 cell = floor((p + 1.0) * 11.0);
      float n = hash(cell + floor(uTime * 1.8) * 0.01);
      float frag = step(0.55, n) * exp(-length(p) * 1.35);
      vec3 leftCol = mix(vec3(0.04, 0.05, 0.08), vec3(1.0, 0.26, 0.22), frag);

      // Right of laser: smooth topology-aligned 2D GETok bicycle activation
      float dBike = bicycleSDF(p);
      float smoothAct = exp(-max(dBike, 0.0) * 11.0);
      vec3 rightCol = mix(vec3(0.03, 0.06, 0.10), vec3(0.18, 0.78, 0.98), smoothAct);
      rightCol += vec3(0.14, 0.88, 0.45) * smoothstep(0.02, -0.02, dBike) * 0.55;

      vec3 col = mix(leftCol, rightCol, split);
      float laserLine = exp(-abs(p.x - uScanX) * 95.0);
      col += vec3(1.0, 0.46, 0.12) * laserLine * 1.35;

      float border = smoothstep(0.98, 0.94, max(abs(p.x), abs(p.y)));
      gl_FragColor = vec4(col, uOpacity * border * 0.86);
      return;
    }

    // Mode 0: Bicycle Morphological 4-Region Field (E / D / B / Far)
    float d = bicycleSDF(p);
    float wobble = (1.0 - uTightness) * 0.028 * sin(atan(p.y, p.x) * 9.0 + uTime * 2.4);
    float dw = d + wobble;

    // Angular sweep reveal for Act 04 morphological kernel
    float ang = (atan(p.y, p.x) + 3.1415926) / 6.2831852;
    float sweepMask = smoothstep(uSweepAngle + 0.06, uSweepAngle - 0.04, ang);
    float bandVis = uBandReveal * sweepMask * (1.0 - uTightness * 0.65);

    // Inside E (core): d < -0.012
    float insideE = smoothstep(-0.004, -0.018, d);
    // Mask fill: dw < 0
    float inMask = smoothstep(0.012, -0.008, dw);
    // Dilation Ring D: 0 < d < 0.095 (one-step reachable warm amber halo)
    float ringD = smoothstep(0.105, 0.075, d) * smoothstep(-0.002, 0.014, d);
    // Narrow boundary uncertainty ribbon B: |d - 0.01| < 0.016
    float ribbonB = exp(-abs(d - 0.012) * 78.0);
    // Razor-sharp final contour
    float contour = exp(-abs(dw) * 110.0);

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    // Inside E emerald glow
    col += vec3(0.13, 0.82, 0.42) * insideE * (0.45 + 0.25 * uTightness);
    alpha += insideE * 0.48;

    // Mask fill
    col += vec3(0.16, 0.78, 0.46) * inMask * (0.20 + 0.28 * uTightness);
    alpha += inMask * 0.34;

    // Ring D warm amber halo
    col += vec3(1.0, 0.44, 0.10) * ringD * 0.62 * bandVis;
    alpha += ringD * 0.52 * bandVis;

    // Ribbon B crimson pulse
    float pulse = 0.72 + 0.28 * sin(uTime * 4.5);
    col += vec3(1.0, 0.22, 0.34) * ribbonB * 0.68 * bandVis * pulse;
    alpha += ribbonB * 0.52 * bandVis;

    // Zipper contour snap wave in Act 05
    vec3 contourCol = mix(vec3(1.0, 0.36, 0.24), vec3(0.22, 0.96, 0.54), uTightness);
    col += contourCol * contour * (0.95 + 0.65 * uTightness);
    alpha += contour * 0.92;

    // Etched 32x32 grid overlay
    vec2 g = abs(fract(vUv * 32.0 - 0.5) - 0.5) / fwidth(vUv * 32.0);
    float gLine = 1.0 - min(min(g.x, g.y), 1.0);
    col += vec3(0.26, 0.34, 0.46) * gLine * 0.16;
    alpha = clamp(alpha + gLine * 0.08, 0.0, 0.94);

    gl_FragColor = vec4(col, alpha * uOpacity);
  }
`;
