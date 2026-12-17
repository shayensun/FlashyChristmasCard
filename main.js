import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as ART from './art.js';
import { createTree } from './tree.js';
import { createDecorations, initPanel, showViewer, setSharedItems, encodeShare, decodeShare, getItems, setOnOpen } from './deco.js';
import { createMusic } from './music.js';
import { initSparkler } from './sparkler.js';

const params = new URLSearchParams(location.search);
const DAY_START = 7, DAY_END = 17;   // daytime look between 7:00 and 17:00 (viewer's local time)

/* ------------------------------ constants ------------------------- */
const W = 3, H = 4.5, T = 0.03, RADIUS = 0.1;   // 2:3 card, like the cover artwork
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;

/* ------------------------------ renderer -------------------------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('capture') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = 0.7;

const ambient = new THREE.AmbientLight(0xffffff, 1.0);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xfff0dc, 1.6);
keyLight.position.set(3, 4, 6);
scene.add(keyLight);
const treeLight = new THREE.PointLight(0xffc77a, 0, 8, 1.6);
treeLight.position.set(0, 1.4, 0.4);
scene.add(treeLight);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.5, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ------------------------------ page background -----------------
 * night: aurora across the top third, stars in the middle, snowy ground below
 * day:   cream paper with bows and holly (kept at the corners on any screen shape)
 */
const auroraU = { uTime: { value: 0 }, uNight: { value: 1 }, uAspect: { value: 1 }, tDay: { value: null }, uImgAspect: { value: 0.75 } };
const aurora = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: auroraU, depthWrite: false, depthTest: false,
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime, uNight, uAspect, uImgAspect; uniform sampler2D tDay;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      vec2 p = vUv;
      float x = (p.x - 0.5) * uAspect;
      float t = uTime * 0.05;
      // ---- night: deep starry sky, aurora across the top quarter ----
      vec3 sky = mix(vec3(0.006, 0.01, 0.03), vec3(0.001, 0.002, 0.01), smoothstep(0.0, 1.0, p.y));
      vec3 aur = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float y0 = 0.8 + 0.035 * fi + 0.025 * sin(x * 1.5 + t * 3.0 + fi * 2.1) + 0.04 * (fbm(vec2(x * 1.6 + fi * 7.0 + t, t * 0.7)) - 0.5);
        float d = p.y - y0;
        float curtain = smoothstep(-0.01, 0.01, d) * exp(-max(d, 0.0) * (7.0 + fi * 2.0));
        float rays = 0.35 + 0.65 * fbm(vec2(x * 16.0 + fi * 3.0 + t * 2.0, t * 1.5));
        vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), clamp(d * 5.0 + fi * 0.2, 0.0, 1.0));
        aur += col * curtain * rays * (0.6 - 0.14 * fi);
      }
      aur *= smoothstep(0.72, 0.8, p.y);
      float st = step(0.9965, hash(floor(p * vec2(uAspect * 650.0, 650.0))));
      float tw = 0.55 + 0.45 * sin(uTime * 2.0 + hash(floor(p * 260.0)) * 40.0);
      float big = step(0.9993, hash(floor(p * vec2(uAspect * 180.0, 180.0)) + 7.0));
      vec3 stars = vec3(1.0, 0.96, 0.9) * (st * tw * 0.75 + big * 0.85);
      vec3 night = sky + aur * 0.75 + stars * (1.0 - smoothstep(0.2, 0.5, length(aur)));
      night *= 1.0 - 0.2 * length((p - 0.5) * vec2(1.0, 0.7));
      // ---- day: the paper image, fitted to the height, corners kept ----
      float dw = uImgAspect / uAspect;
      float ix = p.x < 0.5 ? min(p.x / dw, 0.5) : max(1.0 - (1.0 - p.x) / dw, 0.5);
      vec3 day = texture2D(tDay, vec2(ix, p.y)).rgb;
      gl_FragColor = vec4(mix(day, night, uNight), 1.0);
    }`,
}));
aurora.frustumCulled = false;
aurora.renderOrder = -1000;
scene.add(aurora);

/* ================================================================== *
 *  THE CARD — two sheets of white watercolour paper, hinged like an
 *  ordinary card. The cover carries the holographic picture.
 * ================================================================== */
function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const SHAPE = roundedShape(W, H, RADIUS);
function faceGeo(back) {
  const g = new THREE.ShapeGeometry(SHAPE, 10);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / W, (p.getY(i) + H / 2) / H);
  if (back) g.rotateY(Math.PI);
  return g;
}
const edgeGeo = new THREE.ExtrudeGeometry(SHAPE, { depth: T, bevelEnabled: false, curveSegments: 10 });
edgeGeo.translate(0, 0, -T / 2);
const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.95 });

function makeSheet(frontMat, backMat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(edgeGeo, edgeMat));
  const front = new THREE.Mesh(faceGeo(false), frontMat); front.position.z = T / 2 + 0.0008;
  const back = new THREE.Mesh(faceGeo(true), backMat); back.position.z = -T / 2 - 0.0008;
  g.add(front, back);
  return { group: g, front, back };
}

/* ---- watercolour paper for the inside and the back ---- */
const paper = ART.paintPaper(1024, 1536, 5);
const paperTex = new THREE.CanvasTexture(paper.color);
paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.anisotropy = maxAniso;
const paperBump = new THREE.CanvasTexture(paper.bump);
const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, bumpMap: paperBump, bumpScale: 0.45, roughness: 0.95 });

/* ---- the cover: watercolour paper + holographic picture ---- */
const coverSnow = new ART.CoverSnow(512, 768);
const snowTexture = new THREE.CanvasTexture(coverSnow.canvas);
snowTexture.wrapS = snowTexture.wrapT = THREE.RepeatWrapping;
const coverU = {
  tPlate: { value: null }, tFoil: { value: null }, tVig: { value: null }, tSnow: { value: snowTexture },
  tBg: { value: null }, tMid: { value: null }, tFront: { value: null }, tContour: { value: null },
  uView: { value: new THREE.Vector2() }, uTime: { value: 0 }, uShade: { value: 1 },
};
const coverMat = new THREE.ShaderMaterial({
  uniforms: coverU,
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tPlate, tFoil, tVig, tSnow, tBg, tMid, tFront, tContour;
    uniform vec2 uView; uniform float uTime, uShade;
    vec3 spectrum(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec2 q = vUv, v = uView;
      vec3 plate = texture2D(tPlate, q).rgb;
      vec4 fm = texture2D(tFoil, q);
      float vig = texture2D(tVig, q).r;

      // the picture in three layers, each at its own depth:
      //   background: the tree, its star and the sky
      //   middle:     the shops, sidewalks, road and the people on it
      //   front:      the candle lanterns, the gift basket and the string of lights (pops forward)
      vec2 uB = q - v * 0.04, uM = q - v * 0.018, uF = q + v * 0.014;
      vec3 sc = texture2D(tBg, uB).rgb;
      float treeLine = texture2D(tContour, uB).r;
      vec4 mid = texture2D(tMid, uM);
      sc = mix(sc, mid.rgb, mid.a);
      treeLine *= 1.0 - mid.a;
      float shadow = texture2D(tFront, uF + vec2(-0.006, -0.004), 2.0).a;     // the front objects cast a soft shadow
      sc *= 1.0 - 0.3 * shadow;
      vec4 fr = texture2D(tFront, uF);
      sc = mix(sc, fr.rgb, fr.a);
      float frontLine = texture2D(tContour, uF).g;
      treeLine *= 1.0 - fr.a;
      vec4 sn = texture2D(tSnow, q + v * 0.018);           // snow falls only inside the picture
      sc = mix(sc, vec3(1.0), sn.a * 0.6);
      sc = max(mix(vec3(luma(sc)), sc, 1.18), 0.0);                    // keep the picture's colour rich

      // ---- holographic flash-card foil over the picture ----
      float phase = q.x * 0.62 + q.y * 0.38 + v.x * 1.9 + v.y * 0.85 + uTime * 0.015;
      vec3 spec = spectrum(phase * 2.0);
      float band = pow(max(0.0, 1.0 - abs(fract(phase * 0.8 + 0.15) - 0.5) * 2.0), 3.0);
      float lines = 0.5 + 0.5 * sin((q.x + q.y * 0.55) * 760.0 + v.x * 40.0 - v.y * 25.0);
      sc = mix(sc, sc * (0.6 + spec * 0.75) + spec * 0.06, band * 0.75);   // rainbow light band
      sc += spec * 0.05 * lines * band;                                // fine laser lines
      float warm = smoothstep(0.06, 0.3, sc.r - sc.b);
      float foil = smoothstep(0.5, 0.85, luma(sc)) * warm;              // lights, star, gold ornaments
      sc = mix(sc, sc * (0.55 + spec * 0.6) + spec * (0.15 + 0.25 * lines) * band, foil * (0.25 + 0.75 * band));
      sc += (spec * 0.9 + 0.15) * (treeLine * 0.6 + frontLine) * smoothstep(0.08, 0.7, band) * 0.75;   // outlines light up in the band
      float h = hash(floor(q * vec2(300.0, 450.0)));
      float tw = pow(max(0.0, sin(h * 90.0 + v.x * 30.0 + v.y * 24.0 + uTime * 1.5)), 20.0);
      sc += spec * step(0.97, h) * tw * (0.45 + band * 1.2);
      vec2 cc = fract(q * vec2(22.0, 33.0)) - 0.5; float sd = hash(floor(q * vec2(22.0, 33.0)));
      float star = pow(max(0.0, 1.0 - abs(cc.x) * 16.0), 12.0) * pow(max(0.0, 1.0 - abs(cc.y) * 2.2), 5.0)
                 + pow(max(0.0, 1.0 - abs(cc.y) * 16.0), 12.0) * pow(max(0.0, 1.0 - abs(cc.x) * 2.2), 5.0);
      sc += spec * star * step(0.95, sd) * (0.25 + band) * 1.1;

      vec3 c = mix(plate, sc, vig);
      // gold snowflakes / stars / dots flash with rainbow foil; red bows get a soft sheen
      c = mix(c, c * (0.62 + spec * 0.55) + spec * 0.22 * band, fm.r * (0.35 + 0.65 * band));
      c = mix(c, c * (0.85 + spec * 0.25), fm.g * band * 0.6);
      c += spec * band * 0.025 * (1.0 - vig);                          // a faint pearly sheen on the paper
      float glare = pow(max(0.0, 1.0 - length((q - vec2(0.5 + v.x * 0.8, 0.6 + v.y * 0.8)) * vec2(1.0, 0.7))), 4.0);
      c += glare * 0.08;
      gl_FragColor = vec4(c * uShade, 1.0);
    }`,
});

/* ---- inside right page: plain paper, or the letter written on it ---- */
const pageCanvas = ART.mkCanvas(1024, 1536);
const pageTex = new THREE.CanvasTexture(pageCanvas);
pageTex.colorSpace = THREE.SRGBColorSpace; pageTex.anisotropy = maxAniso;
const insideRightMat = new THREE.MeshStandardMaterial({ map: pageTex, bumpMap: paperBump, bumpScale: 0.45, roughness: 0.95 });
function drawLetterPage(letter, alpha = 1) {
  const g = pageCanvas.getContext('2d');
  g.globalAlpha = 1;
  g.drawImage(paper.color, 0, 0);
  if (letter && alpha > 0) {
    const all = (letter.to || '') + (letter.text || '') + (letter.from || '');
    if (!ART.fontIsReady(all)) {            // Chinese glyphs are fetched on demand; redraw once they arrive
      ART.ensureHandFont(all).then(() => drawLetterPage(letter, letterShown || alpha));
    }
    g.globalAlpha = alpha;
    const x0 = 300, x1 = 940, maxY = 1400;
    const zh = ART.isCJK(all);
    g.textBaseline = 'alphabetic';
    let fs = zh ? 64 : 78, lines;
    const lhK = zh ? 1.45 : 1.3;
    const wrap = () => { g.font = `${fs}px ${ART.HAND}`; return ART.wrapText(g, letter.text, x1 - x0); };
    lines = wrap();
    while (240 + (lines.length + 2) * fs * lhK > maxY && fs > 28) { fs -= 4; lines = wrap(); }
    g.fillStyle = '#9a2430';
    g.font = `600 ${Math.round(fs * 1.2)}px ${ART.HAND}`;
    let y = 250;
    const hi = ART.greeting(letter);
    if (hi) { g.fillText(hi, x0, y); y += fs * 1.6; }
    g.fillStyle = '#3b2b2e';
    g.font = `${fs}px ${ART.HAND}`;
    for (const ln of lines) { g.fillText(ln, x0, y); y += fs * lhK; }
    const sig = ART.signature(letter);
    if (sig) {
      g.fillStyle = '#9a2430';
      g.font = `600 ${Math.round(fs * 1.1)}px ${ART.HAND}`;
      g.textAlign = 'right';
      g.fillText(sig, x1, Math.min(maxY, y + fs * 0.6));
      g.textAlign = 'left';
    }
    g.globalAlpha = 1;
  }
  pageTex.needsUpdate = true;
}
drawLetterPage(null);

const card = new THREE.Group();
scene.add(card);
const backSheet = makeSheet(insideRightMat, paperMat);   // inside right page (letter) + back of the card
card.add(backSheet.group);
const pivot = new THREE.Group();
pivot.position.set(-W / 2, 0, T + 0.002);
card.add(pivot);
const frontSheet = makeSheet(coverMat, paperMat);  // cover + inside left page
frontSheet.group.position.x = W / 2;
pivot.add(frontSheet.group);
const coverFace = frontSheet.front;

/* ---- tree + decorations stand on the open card ---- */
const tree = createTree();
tree.group.position.set(0, T * 1.6, 0);
tree.group.visible = false;
scene.add(tree.group);
const decos = createDecorations();
tree.group.add(decos.group);

/* ================================================================== *
 *  DAY / NIGHT
 * ================================================================== */
const themeSwitch = document.getElementById('themeSwitch');
// first visit: day or night by the viewer's local time; after that, the switch decides
let themeName = null;
function initialTheme() {
  const p = params.get('theme');
  if (p === 'day' || p === 'night') return p;
  const h = new Date().getHours();
  return h >= DAY_START && h < DAY_END ? 'day' : 'night';
}
function applyTheme(name) {
  if (name === themeName) return;
  themeName = name;
  const night = name === 'night';
  auroraU.uNight.value = night ? 1 : 0;
  ambient.color.set(night ? 0xc8d0f0 : 0xffffff); ambient.intensity = night ? 0.85 : 2.3;
  keyLight.intensity = night ? 1.1 : 1.6;
  // by day the colours should stay true to the paper background, so no filmic tone mapping
  renderer.toneMapping = night ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  bloom.enabled = night;
  bloom.threshold = 0.97; bloom.strength = 0.45; bloom.radius = 0.4;
  tree.setDay(!night);
  document.body.classList.toggle('day', !night);
}
function updateThemeSwitch() {
  const night = themeName === 'night';
  themeSwitch.setAttribute('aria-checked', String(night));
  themeSwitch.textContent = night ? '☾ Night' : '☀ Day';
  themeSwitch.title = night ? 'Night — pull for day' : 'Day — pull for night';
}
themeSwitch.addEventListener('click', () => { applyTheme(themeName === 'night' ? 'day' : 'night'); updateThemeSwitch(); });

/* ================================================================== *
 *  CHOREOGRAPHY
 * ================================================================== */
const tweens = [];
function tween({ dur, delay = 0, ease = easeInOutCubic, update }) {
  return new Promise((resolve) => tweens.push({ t: -delay, dur, ease, update, resolve }));
}
function runTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    if (tw.t < 0) continue;
    const k = clamp(tw.t / tw.dur, 0, 1);
    tw.update(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); tw.resolve(); }
  }
}

let state = 'closed';
let growing = false, growT = 0, spinStart = -1, starDone = false;
const SWEEP_TIME = 1.4, GROW_TIME = 7.2, STAR_TIME = 1.4;
let idleTime = 0, swayAmt = 1;

function fitDistance(w, h) {
  const vf = THREE.MathUtils.degToRad(camera.fov);
  return Math.max((h / 2) / Math.tan(vf / 2), (w / 2) / (Math.tan(vf / 2) * camera.aspect));
}
const closedDist = () => fitDistance(W * 1.25, H * 1.28) + 0.4;
const frontOpenDist = () => fitDistance(W * 2 + 0.6, H * 1.2) + 0.4;
const OPEN_DIR = new THREE.Vector3(0, 0.62, 1).normalize();
const openTarget = new THREE.Vector3(0, 1.75, 0.2);
const openDist = () => (camera.aspect < 1 ? fitDistance(W * 2 + 0.6, 6.4) * 1.1 : fitDistance(W * 2 + 1.2, 6.6));

function setClosedControls() {
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = Math.PI * 0.22; controls.maxPolarAngle = Math.PI * 0.78;
  const d = closedDist(); controls.minDistance = d * 0.6; controls.maxDistance = d * 1.6;
}
function setOpenControls() {
  controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1;
  controls.minPolarAngle = Math.PI * 0.12; controls.maxPolarAngle = Math.PI * 0.46;
  const d = openDist(); controls.minDistance = d * 0.4; controls.maxDistance = d * 1.4;
}
function flyCamera(toPos, toTarget, dur) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  controls.enabled = false;
  return tween({ dur, update: (k) => {
    controls.target.lerpVectors(t0, toTarget, k);
    camera.position.lerpVectors(p0, toPos, k);
    camera.lookAt(controls.target);
  } });
}
function orbitToFront(dist, dur) {
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  let th = sph.theta;
  while (th > Math.PI) th -= Math.PI * 2;
  while (th < -Math.PI) th += Math.PI * 2;
  const r0 = sph.radius, ph0 = sph.phi, t0 = controls.target.clone();
  controls.enabled = false;
  return tween({ dur, update: (k) => {
    controls.target.lerpVectors(t0, new THREE.Vector3(), k);
    camera.position.setFromSpherical(new THREE.Spherical(lerp(r0, dist, k), lerp(ph0, Math.PI / 2, k), lerp(th, 0, k))).add(controls.target);
    camera.lookAt(controls.target);
  } });
}

const ui = {
  hint: document.getElementById('hint'), open: document.getElementById('openBtn'),
  replay: document.getElementById('replayBtn'), close: document.getElementById('closeBtn'),
  sound: document.getElementById('sound'), makeOwn: document.getElementById('makeOwnBtn'),
};
const music = createMusic(ui.sound);
function showButtons(which) {
  for (const k of ['open', 'replay', 'close']) ui[k].classList.toggle('hidden', !which.includes(k));
  // someone who received the card gets an invitation to make their own once the tree is lit
  ui.makeOwn.classList.toggle('hidden', !(VIEWER && which.includes('replay')));
}

async function openCard() {
  if (state !== 'closed') return;
  state = 'opening';
  music.start();
  showButtons([]); ui.hint.classList.add('faded');
  swayAmt = 0;
  const r0 = card.rotation.clone();
  tween({ dur: 0.9, update: (k) => { card.rotation.x = lerp(r0.x, 0, k); card.rotation.y = lerp(r0.y, 0, k); } });
  await orbitToFront(closedDist(), 0.9);
  // 1. the cover swings open to the left
  flyCamera(new THREE.Vector3(0, 0, frontOpenDist()), new THREE.Vector3(), 1.9);
  await tween({ dur: 1.9, update: (k) => { pivot.rotation.y = -Math.PI * k; card.position.x = (W / 2) * k; } });
  // 2. the open card lies down flat along the x axis
  const openPos = openTarget.clone().addScaledVector(OPEN_DIR, openDist());
  flyCamera(openPos, openTarget, 1.7);
  await tween({ dur: 1.7, update: (k) => { card.rotation.x = -Math.PI / 2 * k; } });
  // 3. a beam of light sweeps in from the left, reaches the fold, and the tree rises up the y axis
  startGrowing();
  setOpenControls();
  controls.enabled = true;
  state = 'open';
}
function startGrowing() {
  tree.group.visible = true;
  tree.uniforms.uFade.value = 1;
  tree.uniforms.uProgress.value = -0.05;
  tree.uniforms.uSpin.value = 0;
  tree.flare.material.opacity = 0;
  tree.beamU.uFade.value = 0;
  decos.hide();
  letterShown = 0; drawLetterPage(null, 0);
  spinStart = -1; starDone = false;
  growT = -SWEEP_TIME;
  growing = true;
  showButtons([]);
}
async function fadeTree(dur) {
  const f0 = tree.flare.material.opacity, l0 = treeLight.intensity;
  decos.hide(); starDone = false;
  const ls0 = letterShown;
  await tween({ dur, update: (k) => {
    if (ls0 > 0) { letterShown = ls0 * (1 - k); drawLetterPage(currentLetter, letterShown); }
    tree.uniforms.uFade.value = 1 - k; tree.flare.material.opacity = f0 * (1 - k); treeLight.intensity = l0 * (1 - k);
  } });
}
async function replay() {
  if (state !== 'open' || growing) return;
  await fadeTree(0.7);
  startGrowing();
}
async function closeCard() {
  if (state !== 'open' || growing) return;
  state = 'closing';
  showButtons([]);
  await fadeTree(0.7);
  tree.group.visible = false;
  flyCamera(new THREE.Vector3(0, 0, frontOpenDist()), new THREE.Vector3(), 1.6);
  await tween({ dur: 1.6, update: (k) => { card.rotation.x = -Math.PI / 2 * (1 - k); } });
  flyCamera(new THREE.Vector3(0, 0, closedDist()), new THREE.Vector3(), 1.8);
  await tween({ dur: 1.8, update: (k) => { pivot.rotation.y = -Math.PI * (1 - k); card.position.x = (W / 2) * (1 - k); } });
  setClosedControls();
  controls.enabled = true;
  state = 'closed'; swayAmt = 0; idleTime = 0;
  showButtons(['open']); ui.hint.classList.remove('faded');
}

/* ------------------------------ input ----------------------------- */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; idleTime = 0; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && performance.now() - down.t < 450;
  down = null;
  if (!tap) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  if (state === 'closed') { if (raycaster.intersectObject(card, true).length) openCard(); return; }
  if (state === 'open') {
    const hit = raycaster.intersectObjects(decos.sprites, false)[0];
    if (hit && hit.object.scale.x > 0.05) showViewer(hit.object.userData.item);
  }
});
controls.addEventListener('start', () => { idleTime = 0; swayAmt = 0; });
ui.open.addEventListener('click', openCard);
ui.replay.addEventListener('click', replay);
ui.close.addEventListener('click', closeCard);
ui.sound.addEventListener('click', () => music.toggle());
ui.makeOwn.addEventListener('click', () => {
  const base = SITE_BASE;
  window.open(base, '_blank') || (location.href = base);
});

// a share link carries its photos and letters after #card=
const SHARE_BASE = 'https://flashychristmascard.vercel.app/';
// on the real site (Vercel, GitHub Pages, a custom domain) links point to wherever the card is open;
// inside a preview frame or on localhost they point to the Vercel site
const ON_REAL_SITE = (() => {
  try { return window.top === window.self && location.protocol === 'https:' && !/localhost|127\.0\.0\.1/.test(location.hostname); } catch (e) { return false; }
})();
const SITE_BASE = ON_REAL_SITE ? location.origin + location.pathname : SHARE_BASE;
const VIEWER = location.hash.startsWith('#card=');      // opened from a share link: just the card, no editing buttons
if (VIEWER) {
  document.body.classList.add('viewer');
  try { setSharedItems(await decodeShare(location.hash.slice(6))); } catch (e) { console.warn('Could not read the shared card', e); setSharedItems([]); }
}
let currentLetter = null;    // the letter that has been opened on the tree (null until then)
let letterShown = 0;          // 0 → 1: it fades onto the page
function markOpened(item) {
  if (item.type === 'letter') { if (!currentLetter || currentLetter.id !== item.id) { currentLetter = item; letterShown = 0; } }
}
setOnOpen(markOpened);
initPanel(async (items) => {
  if (currentLetter) {         // keep the page in step if that letter was edited or removed
    currentLetter = items.find((it) => it.id === currentLetter.id) || null;
    if (!currentLetter) letterShown = 0;
  }
  drawLetterPage(currentLetter, letterShown);   // the letter is also written inside the card
  await decos.build(items);
  if (starDone) decos.popIn();
});

/* ================================================================== *
 *  SAVE VIDEO · SHARE LINK
 * ================================================================== */
const modal = document.getElementById('exportModal');
const mTitle = modal.querySelector('.export-title'), mMsg = modal.querySelector('.export-msg'), mBody = modal.querySelector('.export-body');
function showModal(title, msg, html = '') { mTitle.textContent = title; mMsg.innerHTML = msg; mBody.innerHTML = html; modal.classList.add('open'); }
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.viewer-close')) modal.classList.remove('open'); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) { while (!fn()) await wait(100); }

const videoBtn = document.getElementById('videoBtn');
let showcase = null;          // { x, y } — the card's turn at the start of a video, instead of the idle sway
const SHOWCASE_TIME = 4.6;
/** turn the closed card to the right, then to the left, then back to face us */
function startShowcase() {
  showcase = { x: 0, y: 0 };
  return tween({ dur: SHOWCASE_TIME, ease: (k) => k, update: (k) => {
    const u = easeInOutSine(k);
    showcase.y = 0.62 * Math.sin(Math.PI * 2 * u);                  // front → right → left → front
    showcase.x = -0.08 * Math.sin(Math.PI * u);                     // a slight tilt back while it turns
  } }).then(() => { showcase.x = 0; showcase.y = 0; });
}
const VIDEO_FPS = 30;

/* ---- what an opened letter / photo looks like inside the video ---- */
function drawOverlay(g, W, H, item, img, a) {
  if (a <= 0) return;
  const e = 1 - Math.pow(1 - a, 3);
  g.save();
  g.fillStyle = `rgba(5,7,15,${0.55 * a})`;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = a;
  g.translate(W / 2, H / 2);
  g.scale(0.94 + 0.06 * e, 0.94 + 0.06 * e);
  g.rotate((1 - e) * -0.02);
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
  const u = Math.min(W, H) / 720;                       // scale everything to the video size
  if (item.type === 'letter') {
    const pw = Math.min(W * 0.8, 560 * u);
    const fs = 30 * u, lh = 44 * u;
    g.font = `${fs}px ${ART.HAND}`;
    const lines = ART.wrapText(g, item.text, pw - 70 * u).slice(0, 12);
    const ph = (lines.length + (item.to ? 1.6 : 0) + (item.from ? 1.6 : 0)) * lh + 70 * u;
    const hi = ART.greeting(item), sig = ART.signature(item);
    g.fillStyle = '#f8efdc';
    g.fillRect(-pw / 2, -ph / 2, pw, ph);
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(122,27,34,0.18)'; g.lineWidth = 1.5;
    for (let y = -ph / 2 + 35 * u + lh; y < ph / 2 - 20 * u; y += lh) { g.beginPath(); g.moveTo(-pw / 2 + 20 * u, y + 8 * u); g.lineTo(pw / 2 - 20 * u, y + 8 * u); g.stroke(); }
    let y = -ph / 2 + 35 * u + lh;
    g.textBaseline = 'alphabetic';
    if (hi) { g.fillStyle = '#b3202b'; g.font = `600 ${fs}px ${ART.HAND}`; g.fillText(hi, -pw / 2 + 35 * u, y); y += lh * 1.6; }
    g.fillStyle = '#2a2230'; g.font = `${fs}px ${ART.HAND}`;
    for (const ln of lines) { g.fillText(ln, -pw / 2 + 35 * u, y); y += lh; }
    if (sig) { g.fillStyle = '#b3202b'; g.font = `600 ${fs}px ${ART.HAND}`; g.textAlign = 'right'; g.fillText(sig, pw / 2 - 35 * u, y + lh * 0.3); }
  } else if (img) {
    const maxW = W * 0.62, maxH = H * 0.62;
    const s2 = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const iw = img.naturalWidth * s2, ih = img.naturalHeight * s2;
    const padS = 16 * u, padB = (item.caption ? 64 : 24) * u;
    g.fillStyle = '#fbf8f1';
    g.fillRect(-iw / 2 - padS, -ih / 2 - padS, iw + padS * 2, ih + padS + padB);
    g.shadowColor = 'transparent';
    g.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    if (item.caption) { g.fillStyle = '#2a2230'; g.font = `${32 * u}px ${ART.HAND}`; g.textAlign = 'center'; g.fillText(item.caption, 0, ih / 2 + 44 * u); }
  }
  g.restore();
}

/** Smooth export: render every frame at a fixed 1/30 s step and encode it to MP4 (WebCodecs).
 *  It doesn't matter how fast the computer renders, so the video never stutters. */
async function renderVideoMP4(progress, portrait) {
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const vw = portrait ? 720 : 1280, vh = portrait ? 1280 : 720;
  let vcfg = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f']) {
    const c = { codec, width: vw, height: vh, bitrate: 10_000_000, framerate: VIDEO_FPS };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; break; } } catch (e) { /* try next */ }
  }
  if (!vcfg) throw new Error('no H.264 encoder');
  const acfg = { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: 128000 };
  let audioOk = false;
  try { audioOk = typeof AudioEncoder !== 'undefined' && (await AudioEncoder.isConfigSupported(acfg)).supported; } catch (e) { audioOk = false; }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(), fastStart: 'in-memory', firstTimestampBehavior: 'offset',
    video: { codec: 'avc', width: vw, height: vh },
    ...(audioOk ? { audio: { codec: 'aac', sampleRate: 44100, numberOfChannels: 2 } } : {}),
  });
  let encErr = null;
  const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { encErr = e; } });
  venc.configure(vcfg);

  // take over the renderer: fixed size, our own clock
  renderer.setAnimationLoop(null);
  const pr = renderer.getPixelRatio(), aspect = camera.aspect;
  renderer.setPixelRatio(1); renderer.setSize(vw, vh, false);
  composer.setPixelRatio(1); composer.setSize(vw, vh); bloom.setSize(vw, vh);
  camera.aspect = vw / vh; camera.updateProjectionMatrix();
  tree.uniforms.uScale.value = pointScale(); auroraU.uAspect.value = vw / vh;
  controls.target.set(0, 0, 0);
  camera.position.set(0, 0.15, closedDist() * (portrait ? 0.92 : 1));   // frame the card for this shape
  camera.lookAt(controls.target);
  const dt = 1 / VIDEO_FPS;
  const comp = document.createElement('canvas'); comp.width = vw; comp.height = vh;
  const cg = comp.getContext('2d');
  let overlay = null;                                   // { item, img, a } while a letter or photo is open
  const its = getItems();
  const expectedSec = 23 + its.filter((i) => i.type === 'letter').slice(0, 3).length * 6 + its.filter((i) => i.type === 'photo').slice(0, 5).length * 3.8;
  let n = 0;
  const shoot = async () => {
    clock.elapsedTime += dt;
    frame(dt);
    cg.drawImage(canvas, 0, 0, vw, vh);
    if (overlay) drawOverlay(cg, vw, vh, overlay.item, overlay.img, overlay.a);
    const vf = new VideoFrame(comp, { timestamp: Math.round((n * 1e6) / VIDEO_FPS), duration: Math.round(1e6 / VIDEO_FPS) });
    venc.encode(vf, { keyFrame: n % 60 === 0 });
    vf.close();
    n++;
    if (encErr) throw encErr;
    while (venc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
    if (n % 3 === 0) { progress(Math.min(0.97, n / (VIDEO_FPS * expectedSec))); await new Promise((r) => setTimeout(r, 0)); }
    else await Promise.resolve();
  };
  try {
    // the cover: a moment facing us, then a turn to each side to show off the 3D foil
    showcase = { x: 0, y: 0 };
    for (let i = 0; i < VIDEO_FPS * 0.6; i++) await shoot();
    startShowcase();
    for (let i = 0; i < VIDEO_FPS * SHOWCASE_TIME; i++) await shoot();
    for (let i = 0; i < VIDEO_FPS * 0.4; i++) await shoot();
    showcase = null;
    const openAt = n / VIDEO_FPS;
    openCard();
    while (!(state === 'open' && !growing) && n < VIDEO_FPS * 40) await shoot();
    // open what hangs on the tree: the letters first, then the photos
    const hung = getItems();
    await ART.ensureHandFont(hung.map((it) => (it.to || '') + (it.text || '') + (it.from || '') + (it.caption || '')).join(''));
    const letters = hung.filter((it) => it.type === 'letter').slice(0, 3);
    const photos = hung.filter((it) => it.type === 'photo').slice(0, 5);
    const show = async (item, img, hold) => {
      const fIn = Math.round(VIDEO_FPS * 0.5), fHold = Math.round(VIDEO_FPS * hold);
      overlay = { item, img, a: 0 };
      for (let i = 1; i <= fIn; i++) { overlay.a = i / fIn; await shoot(); }
      for (let i = 0; i < fHold; i++) await shoot();
      for (let i = fIn; i >= 1; i--) { overlay.a = (i - 1) / fIn; await shoot(); }
      overlay = null;
    };
    if (letters.length || photos.length) {
      for (let i = 0; i < VIDEO_FPS * 1.2; i++) await shoot();
      for (const l of letters) {
        await show(l, null, Math.min(6, 2.5 + String(l.text || '').length / 60));
        markOpened(l);                                   // once read, it appears on the card too
        for (let i = 0; i < VIDEO_FPS * 1.6; i++) await shoot();
      }
      for (const ph of photos) {
        let img = null;
        try { img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = ph.src; }); } catch (e) { continue; }
        await show(ph, img, 2.4);
        for (let i = 0; i < VIDEO_FPS * 0.4; i++) await shoot();
      }
    }
    for (let i = 0; i < VIDEO_FPS * 2.5; i++) await shoot();          // admire the tree
    await venc.flush();
    if (audioOk) {
      const buf = await music.renderOffline(n / VIDEO_FPS, openAt);
      const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { encErr = e; } });
      aenc.configure(acfg);
      const L = buf.getChannelData(0), R = buf.getChannelData(1), N = buf.length, STEP = 4096;
      for (let o = 0; o < N; o += STEP) {
        const k = Math.min(STEP, N - o), data = new Float32Array(k * 2);
        data.set(L.subarray(o, o + k), 0); data.set(R.subarray(o, o + k), k);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 44100, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round((o / 44100) * 1e6), data });
        aenc.encode(ad); ad.close();
      }
      await aenc.flush();
    }
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } finally {
    renderer.setPixelRatio(pr); camera.aspect = aspect; camera.updateProjectionMatrix();
    composer.setPixelRatio(pr);
    resize();
    clock.getDelta();
    renderer.setAnimationLoop(loop);
  }
}

/** Fallback for browsers without WebCodecs: record the screen in real time. */
async function recordVideoRealtime() {
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error('no recorder');
  const stream = canvas.captureStream(30);
  const audio = music.stream();
  if (audio) audio.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((r) => { rec.onstop = r; });
  rec.start(250);
  await wait(500);
  await startShowcase();
  await wait(400);
  showcase = null;
  openCard();
  await until(() => state === 'open' && !growing);
  await wait(2500);
  rec.stop(); await done;
  return new Blob(chunks, { type: type.split(';')[0] });
}

/** ask landscape or portrait; resolves null if the dialog is closed */
function askShape() {
  return new Promise((resolve) => {
    showModal('Save a video', 'Choose the shape of your video.',
      `<div class="shape-pick">
         <button class="shape" data-shape="landscape"><i class="frame land"></i><b>Landscape</b><small>16:9 · for computers, YouTube</small></button>
         <button class="shape" data-shape="portrait"><i class="frame port"></i><b>Portrait</b><small>9:16 · for phones, Stories, Reels</small></button>
       </div>`);
    const done = (v) => { modal.removeEventListener('click', onClose); resolve(v); };
    const onClose = (e) => { if (e.target === modal || e.target.closest('.viewer-close')) done(null); };
    modal.addEventListener('click', onClose);
    mBody.querySelectorAll('.shape').forEach((b) => b.addEventListener('click', () => done(b.dataset.shape)));
  });
}

videoBtn.addEventListener('click', async () => {
  const shape = await askShape();
  if (!shape) return;
  videoBtn.disabled = true;
  try {
    if (state === 'open') { await until(() => !growing); await closeCard(); }
    await until(() => state === 'closed');
    let blob;
    if (typeof VideoEncoder !== 'undefined') {
      showModal('Making your video…', 'Rendering every frame so the video is perfectly smooth. <b id="vidPct">0%</b>');
      try {
        blob = await renderVideoMP4((p) => { const el = document.getElementById('vidPct'); if (el) el.textContent = Math.round(p * 100) + '%'; }, shape === 'portrait');
      } catch (e) {
        console.warn('Frame-by-frame export failed, recording in real time instead', e);
        if (state !== 'closed') { await until(() => !growing); await closeCard(); }
      }
    }
    if (!blob) {
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) throw new Error('no recording support');
      showModal('Recording…', '<span class="recording-dot"></span>Recording the card in real time (about 20 seconds). Keep this tab in front.');
      modal.classList.remove('open');
      blob = await recordVideoRealtime();
    }
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    const file = new File([blob], `christmas-card.${ext}`, { type: blob.type });
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    showModal('Your video', `Ready to save (${(blob.size / 1e6).toFixed(1)} MB).`,
      `<video src="${url}" controls playsinline></video>
       <div class="row"><a class="btn" href="${url}" download="christmas-card.${ext}">Download</a>
       ${canShare ? '<button class="btn ghost" id="shareVideo">Share…</button>' : ''}</div>`);
    const sv = document.getElementById('shareVideo');
    if (sv) sv.addEventListener('click', () => navigator.share({ files: [file], title: 'Merry Christmas' }).catch(() => {}));
  } catch (e) {
    showModal('Sorry', 'This browser couldn’t make the video. Chrome, Edge or Safari on a computer works best; open the card on its own page (not inside a preview).');
  } finally { videoBtn.disabled = false; }
});

document.getElementById('shareBtn').addEventListener('click', async () => {
  let link = SHARE_BASE;
  const base = SITE_BASE;
  try {
    const items = getItems();
    link = `${base}#card=${await encodeShare(items)}`;
  } catch (e) { link = base; }
  let copied = false;
  try { await navigator.clipboard.writeText(link); copied = true; } catch (e) { /* show it instead */ }
  const long = link.length > 30000;
  showModal('Share your card',
    (copied ? 'The link is copied. ' : 'Copy this link: ') +
    'Anyone who opens it sees your card with the photos and letters on the tree.' +
    (long ? '<br><br>This link is long because of the photos; some chat apps may cut it off. If that happens, share fewer photos.' : ''),
    `<textarea rows="4" readonly></textarea><div class="row"><button class="btn" id="copyLink">Copy link</button></div>`);
  const ta = mBody.querySelector('textarea'); ta.value = link;
  document.getElementById('copyLink').addEventListener('click', async () => {
    ta.select();
    try { await navigator.clipboard.writeText(link); document.getElementById('copyLink').textContent = 'Copied ✓'; } catch (e) { document.execCommand && document.execCommand('copy'); }
  });
});

/* ================================================================== *
 *  LOOP
 * ================================================================== */
const clock = new THREE.Clock();
const camLocal = new THREE.Vector3();
const keyDir = new THREE.Vector3();
const faceNormal = new THREE.Vector3();

function pointScale() {
  const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
  return h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h); bloom.setSize(w, h);
  tree.uniforms.uScale.value = pointScale();
  auroraU.uAspect.value = w / h;
  if (state === 'closed') setClosedControls();
  if (state === 'open') setOpenControls();
}
window.addEventListener('resize', resize);

let snowAccum = 0;
const loop = () => frame(Math.min(clock.getDelta(), 0.05));
function frame(dt, render = true) {
  const t = clock.elapsedTime;
  runTweens(dt);
  auroraU.uTime.value = t;
  tree.uniforms.uTime.value = t;
  coverU.uTime.value = t;

  if (state === 'closed' && showcase) {
    card.rotation.y = showcase.y; card.rotation.x = showcase.x;
  } else if (state === 'closed') {
    idleTime += dt;
    swayAmt = lerp(swayAmt, idleTime > 2.5 ? 1 : 0, dt * 1.2);
    card.rotation.y = Math.sin(t * 0.55) * 0.3 * swayAmt;
    card.rotation.x = Math.sin(t * 0.4 + 1) * 0.08 * swayAmt;
  }
  // cover: view angle → holographic shift and window parallax
  if (state !== 'open') {
    card.updateMatrixWorld(true);
    coverFace.worldToLocal(camLocal.copy(camera.position));
    const z = Math.max(0.5, camLocal.z);
    coverU.uView.value.set(clamp(camLocal.x / z, -0.6, 0.6), clamp(camLocal.y / z, -0.6, 0.6));
    keyDir.copy(keyLight.position).normalize();
    faceNormal.set(0, 0, 1).transformDirection(coverFace.matrixWorld);
    const lit = themeName === 'night' ? 0.82 : 0.86;
    coverU.uShade.value = lit + 0.12 * Math.max(0, faceNormal.dot(keyDir));
    snowAccum += dt;
    if (snowAccum > 1 / 40) { coverSnow.update(snowAccum, t); snowTexture.needsUpdate = true; snowAccum = 0; }
  }

  if (growing) {
    growT += dt;
    if (growT < 0) {
      // a single beam sweeps in from the left edge of the page to the fold
      const k = 1 + growT / SWEEP_TIME;
      tree.updateSweep(easeInOutSine(k));
      tree.beamU.uFade.value = Math.min(1, k / 0.1);
    } else {
      const p = growT / GROW_TIME;
      const prog = p < 1 ? lerp(-0.02, 1.0, easeInOutSine(p)) : 1.0 + (growT - GROW_TIME) / STAR_TIME * 0.25;
      tree.uniforms.uProgress.value = prog;
      tree.updateBeam(clamp(prog, 0, 1));
      tree.beamU.uFade.value = p < 1 ? 1 : Math.max(0, 1 - (growT - GROW_TIME) * 2.5);
      if (p >= 1) {
        const k = clamp((growT - GROW_TIME) / STAR_TIME, 0, 1);
        tree.flare.material.opacity = (themeName === 'night' ? 0.25 : 0.85) * easeOutCubic(k);   // by day the star glows gold
        treeLight.intensity = (themeName === 'night' ? 1.4 : 0.8) * easeOutCubic(k);
        if (spinStart < 0) spinStart = t;
        if (!starDone && k > 0.35) { starDone = true; decos.popIn(); }
        if (k >= 1) { growing = false; if (state === 'open') showButtons(['replay', 'close']); }
      }
    }
  }
  if (currentLetter && letterShown < 1 && state === 'open' && !growing) {
    letterShown = Math.min(1, letterShown + dt / 1.4);
    drawLetterPage(currentLetter, easeOutCubic(letterShown));
  }
  if (spinStart >= 0) {
    const s = t - spinStart;
    tree.uniforms.uSpin.value = s * 0.22 * clamp(s / 2, 0, 1);
  }
  if (tree.flare.material.opacity > 0.01) {
    const pulse = (themeName === 'day' ? 1.5 : 0.85) + Math.sin(t * 2.2) * 0.06;
    tree.flare.scale.set(pulse, pulse, 1);
  }
  if (tree.group.visible) {
    tree.group.worldToLocal(camLocal.copy(camera.position));
    decos.update(tree.uniforms.uSpin.value, camLocal, dt, starDone);
  }

  if (controls.enabled) controls.update();
  if (render) composer.render();
}

/* ------------------------------ boot ------------------------------ */
const loadTex = (url, color = true) => new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => {
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  res(t);
}, undefined, rej));

async function boot() {
  initSparkler();
  const [plate, foil, vig, bgL, midL, frontL, contour, dayBg] = await Promise.all([
    loadTex('assets/cover-plate.jpg'), loadTex('assets/cover-foil.png', false), loadTex('assets/cover-vignette.png', false),
    loadTex('assets/scene-bg.jpg'), loadTex('assets/scene-mid.webp'), loadTex('assets/scene-front.webp'),
    loadTex('assets/scene-contour.png', false), loadTex('assets/bg-day.jpg'),
  ]);
  coverU.tPlate.value = plate; coverU.tFoil.value = foil; coverU.tVig.value = vig;
  coverU.tBg.value = bgL; coverU.tMid.value = midL; coverU.tFront.value = frontL; coverU.tContour.value = contour;
  auroraU.tDay.value = dayBg; auroraU.uImgAspect.value = dayBg.image.width / dayBg.image.height;
  try { await Promise.race([Promise.all([document.fonts.load('40px "Caveat"'), document.fonts.load('600 40px "Caveat"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* system font */ }
  drawLetterPage(currentLetter, letterShown);   // again, now that the handwriting font is ready
  applyTheme(initialTheme());
  updateThemeSwitch();
  camera.position.set(0, 0.2, closedDist());
  controls.target.set(0, 0, 0);
  setClosedControls();
  resize();
  document.getElementById('loader').classList.add('gone');
  if (params.has('manual')) {
    window.__card = { frame, render: () => composer.render(), openCard, closeCard, clock, camera, controls, applyTheme,
      get state() { return state; } };
    return;
  }
  renderer.setAnimationLoop(loop);
}
boot();
