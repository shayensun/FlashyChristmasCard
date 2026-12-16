/* ==================================================================
 *  tree.js — the particle Christmas tree that a spiral beam of light
 *  draws upward from the fold of the open card.
 * ================================================================== */
import * as THREE from 'three';
import { rng } from './art.js';

export const TREE_H = 3.5;
export const TREE_R = 1.35;
const TURNS = 5.0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* the light spiral: starts at the very centre of the fold, swings out, climbs */
export function helixJS(t, out = new THREE.Vector3()) {
  t = clamp(t, 0, 1);
  const a = t * TURNS * Math.PI * 2;
  const grow = Math.min(1, t / 0.05);
  const r = (1 - t) * TREE_R * 1.1 * grow * (2 - grow) + 0.03;
  return out.set(Math.cos(a) * r, t * TREE_H, Math.sin(a) * r);
}
const HELIX_GLSL = /* glsl */ `
  const float H = ${TREE_H.toFixed(3)};
  const float R = ${TREE_R.toFixed(3)};
  const float TURNS = ${TURNS.toFixed(3)};
  vec3 helix(float t){
    t = clamp(t, 0.0, 1.0);
    float a = t * TURNS * 6.2831853;
    float grow = min(1.0, t / 0.05);
    float r = (1.0 - t) * R * 1.1 * grow * (2.0 - grow) + 0.03;
    return vec3(cos(a) * r, t * H, sin(a) * r);
  }
  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
`;

export function radiusAt(h) {
  const tiers = 7;
  const f = (h * tiers) % 1;
  return (1 - h) * TREE_R * (0.78 + 0.3 * (1 - f));
}

export function createTree() {
  const uniforms = {
    uProgress: { value: -0.05 },
    uTime: { value: 0 },
    uSpin: { value: 0 },
    uFade: { value: 1 },
    uScale: { value: 1 },
    uDay: { value: 0 },
  };
  const group = new THREE.Group();

  /* ---------------- particles ---------------- */
  const P = [], C = [], S = [], REV = [], PH = [], TY = [];
  const rand = rng(2026);
  const col = new THREE.Color();
  const push = (x, y, z, c, size, reveal, type) => {
    P.push(x, y, z); C.push(c.r, c.g, c.b); S.push(size); REV.push(reveal); PH.push(rand()); TY.push(type);
  };
  // 0 needles
  for (let i = 0; i < 6400; i++) {
    const h = 1 - Math.sqrt(rand());
    const rMax = radiusAt(h);
    const shell = rand() < 0.8;
    const r = shell ? rMax * (0.82 + rand() * 0.18) : rMax * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    const pick = rand();
    if (pick < 0.88) col.setHSL(0.33 + rand() * 0.06, 0.8 + rand() * 0.2, 0.22 + rand() * 0.2);   // mostly deep green
    else if (pick < 0.97) col.setRGB(1.0, 0.76 + rand() * 0.12, 0.38 + rand() * 0.15);
    else col.setRGB(0.85, 0.92, 1.0);
    push(Math.cos(a) * r, h * TREE_H - (shell ? 0.06 * r / TREE_R : 0), Math.sin(a) * r, col,
      0.03 + rand() * 0.024, clamp(h + (rand() - 0.5) * 0.02, 0, 0.995), 0);
  }
  // 1 garland
  for (let i = 0; i < 900; i++) {
    const t = rand(), h = t * 0.95;
    const a = -t * 4.2 * Math.PI * 2 + 1.3;
    const r = radiusAt(h) * 1.02 + 0.03;
    col.setRGB(0.62, 0.48 + rand() * 0.06, 0.24 + rand() * 0.1);          // softer, dimmer string lights
    push(Math.cos(a) * r + (rand() - 0.5) * 0.04, h * TREE_H + (rand() - 0.5) * 0.04, Math.sin(a) * r + (rand() - 0.5) * 0.04,
      col, 0.03 + rand() * 0.018, clamp(h + 0.01, 0, 0.995), 1);
  }
  // 2 ornaments
  const ornamentCols = [[1, 0.16, 0.2], [1, 0.72, 0.22], [0.3, 0.55, 1], [1, 0.32, 0.75], [0.9, 0.95, 1]];
  for (let i = 0; i < 150; i++) {
    const h = 0.04 + (1 - Math.sqrt(rand())) * 0.86;
    const a = rand() * Math.PI * 2, r = radiusAt(h) * 0.98;
    const oc = ornamentCols[Math.floor(rand() * ornamentCols.length)];
    col.setRGB(oc[0], oc[1], oc[2]);
    push(Math.cos(a) * r, h * TREE_H - 0.04, Math.sin(a) * r, col, 0.1 + rand() * 0.06, clamp(h + 0.01, 0, 0.995), 2);
  }
  // 3 star (kept soft — it used to be far too bright)
  const starY = TREE_H + 0.18;
  const inStar = (x, y) => {
    const ang = Math.atan2(y, x) + Math.PI / 2, seg = Math.PI / 5;
    const k = ((ang % (2 * seg)) + 2 * seg) % (2 * seg);
    const t = Math.abs(k - seg) / seg;
    return Math.hypot(x, y) < lerp(0.1, 0.26, t);
  };
  let made = 0;
  while (made < 380) {
    const x = (rand() - 0.5) * 0.54, y = (rand() - 0.5) * 0.54;
    if (!inStar(x, y)) continue;
    col.setRGB(0.95, 0.75 + rand() * 0.1, 0.35 + rand() * 0.2);
    push(x, starY + y, (rand() - 0.5) * 0.04, col, 0.032 + rand() * 0.02, 1.0 + rand() * 0.04, 3);
    made++;
  }
  // 4 a glowing ring of light on the paper around the trunk
  for (let i = 0; i < 1000; i++) {
    const r = Math.sqrt(rand()) * 1.4, a = rand() * Math.PI * 2;
    col.setRGB(0.4 + rand() * 0.2, 0.5 + rand() * 0.15, 0.75);
    push(Math.cos(a) * r, 0.01 + rand() * 0.02, Math.sin(a) * r, col, 0.024 + rand() * 0.018, (r / 1.4) * 0.05, 4);
  }
  // 5 drifting golden dust
  for (let i = 0; i < 300; i++) {
    const h = rand();
    const r = radiusAt(Math.min(h, 0.95)) + 0.2 + rand() * 0.9, a = rand() * Math.PI * 2;
    col.setRGB(0.9, 0.66 + rand() * 0.1, 0.3 + rand() * 0.15);
    push(Math.cos(a) * r, h * TREE_H * 1.1, Math.sin(a) * r, col, 0.016 + rand() * 0.016, clamp(h, 0.02, 0.99), 5);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geo.setAttribute('aReveal', new THREE.Float32BufferAttribute(REV, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(PH, 1));
  geo.setAttribute('aType', new THREE.Float32BufferAttribute(TY, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uProgress, uTime, uSpin, uFade, uScale, uDay;
      attribute vec3 aColor; attribute float aSize, aReveal, aPhase, aType;
      varying vec3 vColor; varying float vAlpha;
      ${HELIX_GLSL}
      void main(){
        float since = uProgress - aReveal;
        float local = clamp(since / 0.075, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - local, 3.0);
        vec3 p = mix(helix(aReveal), position, e);
        if (aType > 4.5) {
          p += vec3(sin(uTime * 0.6 + aPhase * 30.0) * 0.1, sin(uTime * 0.45 + aPhase * 17.0) * 0.14, cos(uTime * 0.5 + aPhase * 23.0) * 0.1);
        }
        bool isStar = aType > 2.5 && aType < 3.5;
        if (!isStar) p = rotY(p, uSpin);
        else {
          float s = 1.0 + 0.04 * sin(uTime * 2.0);
          p.xy = (p.xy - vec2(0.0, H + 0.18)) * s + vec2(0.0, H + 0.18);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.72 + 0.28 * sin(uTime * (2.0 + aPhase * 3.0) + aPhase * 40.0);
        float glint = pow(max(0.0, sin(uTime * (0.6 + aPhase * 1.4) + aPhase * 91.0)), 48.0) * mix(1.1, 0.8, uDay);
        float flash = since > 0.0 ? exp(-since * 28.0) * 2.4 : 0.0;
        if (isStar) { flash = since > 0.0 ? exp(-since * 12.0) * 1.0 : 0.0; glint *= 0.3; tw = 0.9 + 0.1 * tw; }
        bool orn = aType > 1.5 && aType < 2.5;
        if (aType > 0.5 && aType < 1.5) glint *= 0.35;
        gl_PointSize = aSize * uScale * (tw + glint * (orn ? 0.4 : 1.0) + flash) / -mv.z * mix(1.0, 0.85, uDay);
        gl_PointSize *= step(0.0, since);
        vec3 base = aColor * (isStar ? 0.6 : 1.0);
        vColor = mix(base * (1.0 + glint * 0.4), vec3(1.0, 0.96, 0.86), clamp(flash * 0.45, 0.0, 1.0));
        vAlpha = smoothstep(0.0, 0.25, local) * uFade;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDay;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        // night: soft additive glow    day: crisp, saturated glitter dots
        float a = mix(smoothstep(0.5, 0.18, d), smoothstep(0.5, 0.3, d), uDay);
        vec3 dayCol = pow(vColor, vec3(2.2)) * 1.1;
        float wht = smoothstep(0.45, 0.85, min(min(vColor.r, vColor.g), vColor.b));
        dayCol = mix(dayCol, vec3(0.62, 0.36, 0.06), wht * 0.85);     // whites read as gold glitter by day
        vec3 nightCol = pow(vColor, vec3(1.8)) * 1.15;                  // brighter, still saturated: bloom makes it glow
        gl_FragColor = vec4(mix(nightCol, dayCol, uDay), a * vAlpha);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  /* ---------------- the beam ---------------- */
  const TRAIL = 170;
  const beamU = { uScale: uniforms.uScale, uFade: { value: 0 }, uDay: uniforms.uDay };
  const bGeo = new THREE.BufferGeometry();
  const bPos = new Float32Array(TRAIL * 3), bA = new Float32Array(TRAIL), bS = new Float32Array(TRAIL);
  for (let i = 0; i < TRAIL; i++) {
    const k = i / TRAIL;
    bA[i] = Math.pow(1 - k, 1.6);
    bS[i] = i === 0 ? 0.5 : lerp(0.15, 0.025, k);
  }
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bGeo.setAttribute('aA', new THREE.BufferAttribute(bA, 1));
  bGeo.setAttribute('aS', new THREE.BufferAttribute(bS, 1));
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uScale; attribute float aA; attribute float aS; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aS * uScale / -mv.z; vA = aA; }`,
    fragmentShader: /* glsl */ `
      uniform float uFade, uDay; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float a = pow(smoothstep(0.5, 0.0, d), 2.2);
        vec3 c = mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 0.98, 0.92), a);
        gl_FragColor = vec4(c * mix(1.0, 1.0, uDay), a * vA * uFade); }`,
  });
  const beam = new THREE.Points(bGeo, beamMat);
  beam.frustumCulled = false;
  group.add(beam);
  const tmp = new THREE.Vector3();
  function updateBeam(head) {
    for (let i = 0; i < TRAIL; i++) {
      helixJS(head - i * 0.0032, tmp);
      bPos[i * 3] = tmp.x; bPos[i * 3 + 1] = tmp.y; bPos[i * 3 + 2] = tmp.z;
    }
    bGeo.attributes.position.needsUpdate = true;
  }

  /* ---------------- the seam: light running along the fold ---------- */
  const SEAM = 90;
  const sGeo = new THREE.BufferGeometry();
  const sPos = new Float32Array(SEAM * 3), sA = new Float32Array(SEAM), sS = new Float32Array(SEAM);
  for (let i = 0; i < SEAM; i++) {
    sPos[i * 3 + 2] = lerp(-2.05, 2.05, i / (SEAM - 1));
    sPos[i * 3 + 1] = 0.01;
    sS[i] = 0.09;
  }
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aA', new THREE.BufferAttribute(sA, 1));
  sGeo.setAttribute('aS', new THREE.BufferAttribute(sS, 1));
  const seamU = { uScale: uniforms.uScale, uFade: { value: 1 }, uDay: uniforms.uDay };
  const seam = new THREE.Points(sGeo, new THREE.ShaderMaterial({ uniforms: seamU,
    vertexShader: beamMat.vertexShader, fragmentShader: beamMat.fragmentShader,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  seam.frustumCulled = false;
  group.add(seam);
  /** k: 0→1 light runs in from both ends to the centre, then gathers there */
  function updateSeam(k, fade) {
    for (let i = 0; i < SEAM; i++) {
      const u = Math.abs(i / (SEAM - 1) - 0.5) * 2;       // 1 at the ends, 0 at the centre
      const front = 1 - k;                                 // the running edge
      const lit = clamp((u - front) / 0.08 + 1, 0, 1) * (u >= front - 0.02 ? 1 : 0);
      const head = Math.exp(-Math.pow((u - front) / 0.05, 2)) * 2.2;
      sA[i] = clamp(lit * 0.55 + head, 0, 2.5) * fade;
      sS[i] = 0.07 + head * 0.06;
    }
    sGeo.attributes.aA.needsUpdate = true;
    sGeo.attributes.aS.needsUpdate = true;
  }
  updateSeam(0, 0);

  /* ---------------- a soft halo behind the star -------------------- */
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,235,190,0.9)'); gr.addColorStop(0.2, 'rgba(255,205,130,0.35)');
  gr.addColorStop(0.55, 'rgba(255,170,80,0.06)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const flareTex = new THREE.CanvasTexture(c); flareTex.colorSpace = THREE.SRGBColorSpace;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flare.position.set(0, starY, 0.02);
  flare.scale.set(0.9, 0.9, 1);
  group.add(flare);

  function setDay(day) {
    uniforms.uDay.value = day ? 1 : 0;
    mat.blending = THREE.NormalBlending; mat.needsUpdate = true;
  }

  return { group, uniforms, beamU, seamU, updateBeam, updateSeam, flare, setDay, starY };
}
