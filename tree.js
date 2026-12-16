/* ==================================================================
 *  tree.js — the particle Christmas tree.
 *  A beam of light sweeps in from the left edge of the page to the
 *  fold of the open card, then spirals upward and draws the tree.
 *
 *  Day:   green glitter, coloured baubles, a gold five-point star.
 *  Night: dense sparkle-crosses in green / red / white / gold, no
 *         baubles, a glowing snowflake star and a gold ring of light.
 * ================================================================== */
import * as THREE from 'three';
import { rng } from './art.js';

export const TREE_H = 3.5;
export const TREE_R = 1.35;
const TURNS = 5.0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* the light spiral: starts at the centre of the fold, swings out, climbs */
export function helixJS(t, out = new THREE.Vector3()) {
  t = clamp(t, 0, 1);
  const a = t * TURNS * Math.PI * 2;
  const grow = Math.min(1, t / 0.05);
  const r = (1 - t) * TREE_R * 1.1 * grow * (2 - grow) + 0.03;
  return out.set(Math.cos(a) * r, t * TREE_H, Math.sin(a) * r);
}
/* the sweep: from far off the left of the page, in a gentle arc, down to the fold */
const SW0 = new THREE.Vector3(-10, 2.4, 1.2), SWC = new THREE.Vector3(-4.2, 3.2, 1.6), SW1 = new THREE.Vector3(0, 0.02, 0);
export function sweepJS(t, out = new THREE.Vector3()) {
  t = clamp(t, 0, 1);
  const u = 1 - t;
  return out.set(
    u * u * SW0.x + 2 * u * t * SWC.x + t * t * SW1.x,
    u * u * SW0.y + 2 * u * t * SWC.y + t * t * SW1.y,
    u * u * SW0.z + 2 * u * t * SWC.z + t * t * SW1.z,
  );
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

/* types: 0 needles · 1 garland · 2 baubles (day) · 3 star (day) · 4 base glow
 *        5 dust · 6 snowflake star (night) · 7 gold ring (night) */
export function createTree() {
  const uniforms = {
    uProgress: { value: -0.05 }, uTime: { value: 0 }, uSpin: { value: 0 },
    uFade: { value: 1 }, uScale: { value: 1 }, uDay: { value: 0 },
  };
  const group = new THREE.Group();

  const P = [], C = [], CN = [], S = [], REV = [], PH = [], TY = [];
  const rand = rng(2026);
  const col = new THREE.Color(), coln = new THREE.Color();
  const push = (x, y, z, c, cn, size, reveal, type) => {
    P.push(x, y, z); C.push(c.r, c.g, c.b); CN.push(cn.r, cn.g, cn.b);
    S.push(size); REV.push(reveal); PH.push(rand()); TY.push(type);
  };
  const nightPalette = () => {
    const k = rand();
    if (k < 0.56) return coln.setRGB(0.1 + rand() * 0.1, 0.75 + rand() * 0.25, 0.25 + rand() * 0.15);   // green
    if (k < 0.76) return coln.setRGB(1.0, 0.12 + rand() * 0.08, 0.16 + rand() * 0.08);                 // red
    if (k < 0.9) return coln.setRGB(0.95, 0.97, 1.0);                                                   // white
    return coln.setRGB(1.0, 0.76 + rand() * 0.1, 0.32);                                                 // gold
  };
  // 0 needles
  for (let i = 0; i < 6400; i++) {
    const h = 1 - Math.sqrt(rand());
    const rMax = radiusAt(h);
    const shell = rand() < 0.8;
    const r = shell ? rMax * (0.82 + rand() * 0.18) : rMax * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    const pick = rand();
    if (pick < 0.88) col.setHSL(0.33 + rand() * 0.06, 0.8 + rand() * 0.2, 0.22 + rand() * 0.2);
    else if (pick < 0.97) col.setRGB(1.0, 0.76 + rand() * 0.12, 0.38 + rand() * 0.15);
    else col.setRGB(0.85, 0.92, 1.0);
    nightPalette();
    push(Math.cos(a) * r, h * TREE_H - (shell ? 0.06 * r / TREE_R : 0), Math.sin(a) * r, col, coln,
      0.03 + rand() * 0.024, clamp(h + (rand() - 0.5) * 0.02, 0, 0.995), 0);
  }
  // 1 garland — soft string lights
  for (let i = 0; i < 900; i++) {
    const t = rand(), h = t * 0.95;
    const a = -t * 4.2 * Math.PI * 2 + 1.3;
    const r = radiusAt(h) * 1.02 + 0.03;
    col.setRGB(1.0, 0.82 + rand() * 0.08, 0.36 + rand() * 0.08);          // by day: warm, lit bulbs
    coln.setRGB(0.95, 0.7 + rand() * 0.08, 0.3);
    push(Math.cos(a) * r + (rand() - 0.5) * 0.04, h * TREE_H + (rand() - 0.5) * 0.04, Math.sin(a) * r + (rand() - 0.5) * 0.04,
      col, coln, 0.03 + rand() * 0.018, clamp(h + 0.01, 0, 0.995), 1);
  }
  // 2 baubles (day only)
  const ornamentCols = [[1, 0.16, 0.2], [1, 0.72, 0.22], [0.3, 0.55, 1], [1, 0.32, 0.75], [0.9, 0.95, 1]];
  for (let i = 0; i < 150; i++) {
    const h = 0.04 + (1 - Math.sqrt(rand())) * 0.86;
    const a = rand() * Math.PI * 2, r = radiusAt(h) * 0.98;
    const oc = ornamentCols[Math.floor(rand() * ornamentCols.length)];
    col.setRGB(oc[0], oc[1], oc[2]);
    push(Math.cos(a) * r, h * TREE_H - 0.04, Math.sin(a) * r, col, col, 0.1 + rand() * 0.06, clamp(h + 0.01, 0, 0.995), 2);
  }
  // 3 five-point star (day)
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
    push(x, starY + y, (rand() - 0.5) * 0.04, col, col, 0.032 + rand() * 0.02, 1.0 + rand() * 0.04, 3);
    made++;
  }
  // 4 glow on the paper around the trunk
  for (let i = 0; i < 800; i++) {
    const r = Math.sqrt(rand()) * 1.4, a = rand() * Math.PI * 2;
    col.setRGB(0.4 + rand() * 0.2, 0.5 + rand() * 0.15, 0.75);
    coln.setRGB(1.0, 0.8, 0.45);
    push(Math.cos(a) * r, 0.01 + rand() * 0.02, Math.sin(a) * r, col, coln, 0.022 + rand() * 0.016, (r / 1.4) * 0.05, 4);
  }
  // 5 drifting gold dust
  for (let i = 0; i < 300; i++) {
    const h = rand();
    const r = radiusAt(Math.min(h, 0.95)) + 0.2 + rand() * 0.9, a = rand() * Math.PI * 2;
    col.setRGB(0.9, 0.66 + rand() * 0.1, 0.3 + rand() * 0.15);
    push(Math.cos(a) * r, h * TREE_H * 1.1, Math.sin(a) * r, col, col, 0.016 + rand() * 0.016, clamp(h, 0.02, 0.99), 5);
  }
  // 6 snowflake star (night): six arms with little side branches
  const flakeY = TREE_H + 0.24;
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm / 6) * Math.PI * 2 + Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (let i = 0; i < 46; i++) {
      const s = rand() * 0.34;
      coln.setRGB(1.0, 0.97, 0.9);
      push(dx * s + (rand() - 0.5) * 0.012, flakeY + dy * s + (rand() - 0.5) * 0.012, (rand() - 0.5) * 0.02, coln, coln, 0.026 + rand() * 0.014, 1.0 + rand() * 0.04, 6);
    }
    for (const at of [0.14, 0.24]) {
      for (const side of [-1, 1]) {
        const b = a + side * 0.75;
        for (let i = 0; i < 10; i++) {
          const s = rand() * (0.32 - at) * 0.55;
          coln.setRGB(1.0, 0.95, 0.85);
          push(dx * at + Math.cos(b) * s, flakeY + dy * at + Math.sin(b) * s, 0, coln, coln, 0.022 + rand() * 0.01, 1.0 + rand() * 0.04, 6);
        }
      }
    }
  }
  for (let i = 0; i < 40; i++) { coln.setRGB(1, 0.92, 0.75); push((rand() - 0.5) * 0.08, flakeY + (rand() - 0.5) * 0.08, 0, coln, coln, 0.05, 1.0, 6); }
  // 7 gold ring of light at the base (night)
  for (let i = 0; i < 700; i++) {
    const a = rand() * Math.PI * 2, r = 1.55 + (rand() - 0.5) * 0.06;
    coln.setRGB(1.0, 0.78 + rand() * 0.1, 0.4);
    push(Math.cos(a) * r, 0.02, Math.sin(a) * r, coln, coln, 0.02 + rand() * 0.014, 0.02 + rand() * 0.03, 7);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('aColorN', new THREE.Float32BufferAttribute(CN, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geo.setAttribute('aReveal', new THREE.Float32BufferAttribute(REV, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(PH, 1));
  geo.setAttribute('aType', new THREE.Float32BufferAttribute(TY, 1));

  const makeMat = (glow) => new THREE.ShaderMaterial({
    defines: glow ? { GLOW: '' } : {},
    uniforms, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      uniform float uProgress, uTime, uSpin, uFade, uScale, uDay;
      attribute vec3 aColor, aColorN; attribute float aSize, aReveal, aPhase, aType;
      varying vec3 vColor; varying float vAlpha; varying float vSpark; varying float vRot;
      ${HELIX_GLSL}
      bool is(float t){ return abs(aType - t) < 0.5; }
      void main(){
        float night = 1.0 - uDay;
        // which particles belong to which look
        float show = 1.0;
        if (is(2.0) || is(3.0)) show = uDay;          // baubles + gold star: day
        if (is(6.0) || is(7.0)) show = night;         // snowflake star + ring: night
        if (is(4.0)) show = uDay;                     // the glow on the paper: day only
        float since = uProgress - aReveal;
        float local = clamp(since / 0.075, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - local, 3.0);
        vec3 p = mix(helix(aReveal), position, e);
        if (is(5.0)) p += vec3(sin(uTime * 0.6 + aPhase * 30.0) * 0.1, sin(uTime * 0.45 + aPhase * 17.0) * 0.14, cos(uTime * 0.5 + aPhase * 23.0) * 0.1);
        bool star = is(3.0) || is(6.0);
        if (!star) p = rotY(p, uSpin);
        else {
          float s = 1.0 + 0.04 * sin(uTime * 2.0);
          float cy = is(6.0) ? H + 0.24 : H + 0.18;
          p.xy = (p.xy - vec2(0.0, cy)) * s + vec2(0.0, cy);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.72 + 0.28 * sin(uTime * (2.0 + aPhase * 3.0) + aPhase * 40.0);
        float glint = pow(max(0.0, sin(uTime * (0.6 + aPhase * 1.4) + aPhase * 91.0)), 48.0) * mix(1.1, 0.8, uDay);
        if (is(1.0)) glint *= 0.35;
        float flash = since > 0.0 ? exp(-since * 28.0) * 2.4 : 0.0;
        if (star) { flash = since > 0.0 ? exp(-since * 12.0) : 0.0; glint *= 0.3; tw = 0.9 + 0.1 * tw; }
        bool orn = is(2.0);
        // night sparkles are drawn as little crosses, so they need a bigger sprite
        float nightSize = (is(0.0) || is(1.0) || is(5.0)) ? 1.9 : 1.0;
        gl_PointSize = aSize * uScale * (tw + glint * (orn ? 0.4 : 1.0) + flash) / -mv.z * mix(nightSize, 0.85, uDay);
        #ifdef GLOW
          // daytime halo around the string lights and the star
          show *= uDay * ((is(1.0) || is(3.0)) ? 1.0 : 0.0);
          gl_PointSize *= is(3.0) ? 3.6 : 4.6;
          gl_PointSize *= 0.8 + 0.4 * sin(uTime * 2.5 + aPhase * 30.0);
        #endif
        gl_PointSize *= step(0.0, since) * show;
        vec3 base = mix(aColorN, aColor, uDay) * ((is(6.0) || is(7.0)) ? 0.8 : 1.0);
        vColor = mix(base * (1.0 + glint * 0.4), vec3(1.0, 0.96, 0.86), clamp(flash * 0.45, 0.0, 1.0));
        vAlpha = smoothstep(0.0, 0.25, local) * uFade;
        vSpark = night * ((is(0.0) || is(1.0) || is(5.0) || is(6.0)) ? 1.0 : 0.0);
        vRot = aPhase * 6.2831853 + uTime * (aPhase - 0.5) * 0.6;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDay;
      varying vec3 vColor; varying float vAlpha; varying float vSpark; varying float vRot;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        // day: crisp dot   night: a soft core with a little cross of light
        float dot_ = smoothstep(0.5, 0.3, d);
        float cs = cos(vRot), sn = sin(vRot);
        vec2 q = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y);
        float arms = max(smoothstep(0.07, 0.0, abs(q.x)) * smoothstep(0.5, 0.05, abs(q.y)),
                         smoothstep(0.07, 0.0, abs(q.y)) * smoothstep(0.5, 0.05, abs(q.x)));
        float spark = max(smoothstep(0.2, 0.0, d), arms);
        float a = mix(dot_, spark, vSpark);
        vec3 dayCol = pow(vColor, vec3(2.2)) * 1.1;
        float wht = smoothstep(0.45, 0.85, min(min(vColor.r, vColor.g), vColor.b));
        dayCol = mix(dayCol, vec3(0.62, 0.36, 0.06), wht * 0.85);
        vec3 nightCol = pow(vColor, vec3(2.0)) * 1.05;             // saturated reds and greens, softly lit
        #ifdef GLOW
          gl_FragColor = vec4(1.0, 0.88, 0.42, pow(smoothstep(0.5, 0.0, d), 1.3) * 0.8 * vAlpha);
        #else
          gl_FragColor = vec4(mix(nightCol, dayCol, uDay), a * vAlpha);
        #endif
      }`,
  });
  const mat = makeMat(false);
  const glowPts = new THREE.Points(geo, makeMat(true));
  glowPts.frustumCulled = false;
  group.add(glowPts);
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
        float a = pow(smoothstep(0.5, 0.0, d), mix(2.2, 1.4, uDay));
        vec3 night = mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 0.98, 0.92), a);
        vec3 day = mix(vec3(0.85, 0.5, 0.08), vec3(1.0, 0.86, 0.45), a);     // solid gold, visible on light paper
        gl_FragColor = vec4(mix(night, day, uDay), a * vA * uFade); }`,
  });
  const beam = new THREE.Points(bGeo, beamMat);
  beam.frustumCulled = false;
  group.add(beam);
  const tmp = new THREE.Vector3();
  /** spiral phase: head = growth progress 0..1 */
  function updateBeam(head) {
    for (let i = 0; i < TRAIL; i++) {
      helixJS(head - i * 0.0032, tmp);
      bPos[i * 3] = tmp.x; bPos[i * 3 + 1] = tmp.y; bPos[i * 3 + 2] = tmp.z;
    }
    bGeo.attributes.position.needsUpdate = true;
  }
  /** sweep phase: k 0..1, the head travels from the left edge to the fold */
  function updateSweep(k) {
    for (let i = 0; i < TRAIL; i++) {
      sweepJS(k - i * 0.004, tmp);
      bPos[i * 3] = tmp.x; bPos[i * 3 + 1] = tmp.y; bPos[i * 3 + 2] = tmp.z;
    }
    bGeo.attributes.position.needsUpdate = true;
  }

  /* ---------------- soft halo behind the star -------------------- */
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,240,205,0.9)'); gr.addColorStop(0.2, 'rgba(255,215,150,0.35)');
  gr.addColorStop(0.55, 'rgba(255,180,90,0.06)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const flareTex = new THREE.CanvasTexture(c); flareTex.colorSpace = THREE.SRGBColorSpace;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flare.position.set(0, starY, 0.02);
  flare.scale.set(0.9, 0.9, 1);
  group.add(flare);

  function setDay(day) {
    uniforms.uDay.value = day ? 1 : 0;
    beamMat.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending; beamMat.needsUpdate = true;
    flare.material.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending; flare.material.needsUpdate = true;
    flare.position.y = day ? starY : flakeY;
    flare.scale.setScalar(day ? 1.5 : 0.9);
  }
  return { group, uniforms, beamU, updateBeam, updateSweep, flare, setDay };
}
