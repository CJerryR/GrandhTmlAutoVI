import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
  createFrustumGeometry,
} from "../lib/three.js";
import { createSceneRandom, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Act 07 (122s -> 140s): Degradation-Aware Training (p_d = 0.25) Dual Adaptive Spectral Gate
// Left: Without Deg-Aware Training (beam stuck on RGB, collapses in fog -> 76.10%)
// Right: DUALVISION with p_d=0.25 stochastic corruptions (beam dynamically tilts to IR -> 82.57%, +6.47%, 13/13 wins)
export function createDegGateScene() {
  const group = new Group();
  const shared = { uOpacity: { value: 0 }, uTime: { value: 0 } };

  function makeBox(w, h, d, hex, emissive = 0.2) {
    const col = new Color(hex);
    return new Mesh(
      new BoxGeometry(w, h, d),
      new ShaderMaterial({
        uniforms: { ...shared, uCol: { value: col }, uEm: { value: emissive } },
        transparent: true,
        vertexShader: `
          varying vec3 vN;
          void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform vec3 uCol;
          uniform float uEm, uOpacity;
          varying vec3 vN;
          void main() {
            float ndl = max(0.32, dot(vN, normalize(vec3(0.3, 0.8, 0.6))));
            gl_FragColor = vec4(uCol * (ndl + uEm), 0.88 * uOpacity);
          }
        `,
      }),
    );
  }

  function buildGateRig(xOff, isAdaptive) {
    const rig = new Group();
    rig.position.set(xOff, 0, 0);

    // Pedestal base
    const base = makeBox(3.4, 0.18, 1.2, isAdaptive ? "#1e293b" : "#271c22", 0.15);
    base.position.set(0, -1.5, 0);
    rig.add(base);

    // Fulcrum pillar
    const pillar = new Mesh(
      createFrustumGeometry(0.14, 0.24, 1.35, 12),
      base.material,
    );
    pillar.position.set(0, -0.78, 0);
    rig.add(pillar);

    // Pivoting Balance Beam (Left pan = RGB Cyan, Right pan = IR Amber)
    const beamGroup = new Group();
    beamGroup.position.set(0, -0.1, 0);
    const bar = makeBox(2.9, 0.14, 0.24, isAdaptive ? "#2dd4bf" : "#ef4444", 0.35);
    const rgbNode = makeBox(0.68, 0.68, 0.68, "#38bdf8", 0.35);
    rgbNode.position.set(-1.35, 0.42, 0);
    const irNode = makeBox(0.68, 0.68, 0.68, isAdaptive ? "#ff6a1a" : "#3f2e32", isAdaptive ? 0.45 : 0.05);
    irNode.position.set(1.35, 0.42, 0);
    beamGroup.add(bar, rgbNode, irNode);
    rig.add(beamGroup);

    // Output accuracy vertical bar above the rig
    const accBar = makeBox(0.52, 1.0, 0.42, isAdaptive ? "#2dd4bf" : "#ef4444", 0.45);
    accBar.position.set(0, 1.25, -0.35);
    rig.add(accBar);

    group.add(rig);
    return { rig, beamGroup, accBar };
  }

  const leftRig = buildGateRig(-2.85, false);
  const rightRig = buildGateRig(2.85, true);

  // Center divider laser
  const divGeo = new BufferGeometry();
  divGeo.setAttribute("position", new Float32BufferAttribute([0, -1.8, 0, 0, 2.3, 0], 3));
  const divMat = new LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.45 });
  group.add(new LineSegments(divGeo, divMat));

  // Ambient stochastic corruption snow/fog particles falling onto both rigs
  const rng = createSceneRandom(25);
  const pCount = 220;
  const pPos = new Float32Array(pCount * 3);
  const pSpeed = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = rng.range(-5.2, 5.2);
    pPos[i * 3 + 1] = rng.range(-1.6, 2.8);
    pPos[i * 3 + 2] = rng.range(-1.0, 1.0);
    pSpeed[i] = rng.range(0.6, 1.5);
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new Float32BufferAttribute(pPos, 3));
  pGeo.setAttribute("aSpeed", new Float32BufferAttribute(pSpeed, 1));
  const pU = { ...shared, uStorm: { value: 0 }, uPx: { value: 1 } };
  const pMat = new ShaderMaterial({
    uniforms: pU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aSpeed;
      uniform float uTime, uPx;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * aSpeed + 1.8, 4.4) - 1.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.0, 12.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity, uStorm;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 3.5) * uOpacity * (0.18 + 0.55 * uStorm);
        gl_FragColor = vec4(0.75, 0.80, 0.88, a);
      }
    `,
  });
  group.add(new Points(pGeo, pMat));

  const anchors = [
    { id: "g-left", k: "w/o DEG-AWARE", v: "Blur Max: 76.10% (RGB-Lazy)", pos: new Vector3(-2.85, -2.05, 0) },
    { id: "g-right", k: "p_d = 0.25 DEG-AWARE", v: "Blur Max: 82.57% (+6.47% · 13/13)", pos: new Vector3(2.85, -2.05, 0) },
  ];

  function update(pageT, elapsed, pixelRatio, vh) {
    const vis = timeEnvelope(pageT, 121.8, 123.5, 138.8, 140.4);
    group.visible = vis > 0.002;
    const op = easings.smooth(vis);
    if (!group.visible) return 0;

    shared.uOpacity.value = op;
    shared.uTime.value = elapsed;
    divMat.opacity = 0.45 * op;
    pU.uPx.value = (vh / 860) * pixelRatio;

    // Storm wave hits midway through Act 07 (127s -> 136s)
    const storm = easings.inOut2(timeProgress(pageT, 127.0, 132.5));
    pU.uStorm.value = storm;

    // Left rig stays stubbornly tilted toward RGB (-0.28 rad), accuracy bar crashes down!
    leftRig.beamGroup.rotation.z = 0.26 + Math.sin(elapsed * 8.0) * 0.03 * storm;
    const leftAccH = lerp(1.45, 0.48, storm);
    leftRig.accBar.scale.y = leftAccH;
    leftRig.accBar.position.y = 0.8 + leftAccH / 2;

    // Right rig smoothly pivots from RGB (+0.22) to IR (-0.30) as storm intensifies, keeping accuracy tall!
    rightRig.beamGroup.rotation.z = lerp(0.22, -0.3, storm);
    const rightAccH = lerp(1.52, 1.38, storm);
    rightRig.accBar.scale.y = rightAccH;
    rightRig.accBar.position.y = 0.8 + rightAccH / 2;

    return op;
  }

  return { group, anchors, update };
}
