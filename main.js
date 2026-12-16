import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as ART from './art.js';
import { createTree } from './tree.js';
import { createDecorations, initPanel, showViewer } from './deco.js';
import { createMusic } from './music.js';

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

/* ------------------------------ aurora background ----------------- */
const auroraU = { uTime: { value: 0 }, uNight: { value: 1 }, uAspect: { value: 1 } };
const aurora = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: auroraU, depthWrite: false, depthTest: false,
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime, uNight, uAspect;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      vec2 p = vUv;
      float x = (p.x - 0.5) * uAspect;
      float t = uTime * 0.05;
      vec3 skyN = mix(vec3(0.004, 0.008, 0.03), vec3(0.01, 0.03, 0.08), p.y);
      vec3 skyD = mix(vec3(0.62, 0.72, 0.86), vec3(0.3, 0.46, 0.72), p.y);
      vec3 aur = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float y0 = 0.42 + 0.13 * fi + 0.07 * sin(x * 1.4 + t * 3.0 + fi * 2.1) + 0.09 * (fbm(vec2(x * 1.6 + fi * 7.0 + t, t * 0.7)) - 0.5);
        float d = p.y - y0;
        float curtain = smoothstep(-0.015, 0.012, d) * exp(-max(d, 0.0) * (4.0 + fi * 1.5));
        float rays = 0.35 + 0.65 * fbm(vec2(x * 16.0 + fi * 3.0 + t * 2.0, t * 1.5));
        vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.3, 1.0), clamp(d * 2.6 + fi * 0.25, 0.0, 1.0));
        col = mix(col, vec3(0.2, 0.75, 1.0), 0.3 * sin(x * 0.8 + fi + t * 2.0) * 0.5 + 0.15);
        aur += col * curtain * rays * (0.6 - 0.14 * fi);
      }
      float stars = step(0.997, hash(floor(p * vec2(uAspect * 700.0, 700.0)))) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(floor(p * 300.0)) * 40.0));
      vec3 night = skyN + aur * 0.75 + vec3(stars) * 0.6 * (1.0 - smoothstep(0.3, 0.7, length(aur)));
      vec3 day = skyD + aur * 0.28;
      vec3 c = mix(day, night, uNight);
      c *= 1.0 - 0.25 * length((p - 0.5) * vec2(1.0, 0.8));
      gl_FragColor = vec4(c, 1.0);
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
  tPlate: { value: null }, tFoil: { value: null }, tVig: { value: null }, tScene: { value: null }, tSnow: { value: snowTexture },
  uView: { value: new THREE.Vector2() }, uTime: { value: 0 }, uShade: { value: 1 },
};
const coverMat = new THREE.ShaderMaterial({
  uniforms: coverU,
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tPlate, tFoil, tVig, tScene, tSnow;
    uniform vec2 uView; uniform float uTime, uShade;
    const vec2 PS = vec2(1024.0, 1536.0);   // cover artwork size (px)
    const vec2 SC = vec2(506.0, 772.0);     // where the picture sits (centre, from top)
    const vec2 SS = vec2(840.0, 1183.0);    // and how big it is
    vec3 spectrum(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec2 q = vUv, v = uView;
      vec3 plate = texture2D(tPlate, q).rgb;
      vec4 fm = texture2D(tFoil, q);
      float vig = texture2D(tVig, q).r;

      // the picture, seen through the oval like a window: it shifts as the card tilts
      vec2 px = vec2(q.x * PS.x, (1.0 - q.y) * PS.y);
      vec2 su = (px - SC) / SS + 0.5;
      su -= vec2(v.x, -v.y) * 0.028;
      vec3 sc = texture2D(tScene, vec2(su.x, 1.0 - su.y)).rgb;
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

const card = new THREE.Group();
scene.add(card);
const backSheet = makeSheet(paperMat, paperMat);   // inside right page + back of the card: plain paper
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
const themeBtn = document.getElementById('themeBtn');
let themeMode = (() => {
  const p = params.get('theme');
  if (p === 'day' || p === 'night') return p;
  try { return localStorage.getItem('card-theme') || 'auto'; } catch (e) { return 'auto'; }
})();
let themeName = null;
function resolveTheme() {
  if (themeMode !== 'auto') return themeMode;
  const h = new Date().getHours();
  return h >= DAY_START && h < DAY_END ? 'day' : 'night';
}
function applyTheme(name) {
  if (name === themeName) return;
  themeName = name;
  const night = name === 'night';
  auroraU.uNight.value = night ? 1 : 0;
  ambient.color.set(night ? 0xd6dcf0 : 0xffffff); ambient.intensity = night ? 0.95 : 1.5;
  keyLight.intensity = night ? 1.3 : 1.6;
  bloom.enabled = night;
  bloom.threshold = 0.97; bloom.strength = 0.7; bloom.radius = 0.45;
  tree.setDay(!night);
  document.body.classList.toggle('day', !night);
}
function updateThemeButton() {
  const icon = resolveTheme() === 'day' ? '☀' : '☾';
  themeBtn.textContent = `${icon} ${themeMode === 'auto' ? 'Auto' : themeMode === 'day' ? 'Day' : 'Night'}`;
  themeBtn.title = themeMode === 'auto' ? `Switches by time: day ${DAY_START}:00–${DAY_END}:00` : 'Tap to change';
}
themeBtn.addEventListener('click', () => {
  themeMode = themeMode === 'auto' ? 'day' : themeMode === 'day' ? 'night' : 'auto';
  try { localStorage.setItem('card-theme', themeMode); } catch (e) { /* private mode */ }
  applyTheme(resolveTheme()); updateThemeButton();
});
setInterval(() => { if (themeMode === 'auto') { applyTheme(resolveTheme()); updateThemeButton(); } }, 60000);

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
const SEAM_TIME = 1.0, GROW_TIME = 7.2, STAR_TIME = 1.4;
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
  sound: document.getElementById('sound'),
};
const music = createMusic(ui.sound);
function showButtons(which) { for (const k of ['open', 'replay', 'close']) ui[k].classList.toggle('hidden', !which.includes(k)); }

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
  // 3. light runs along the fold, then the tree rises up the y axis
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
  spinStart = -1; starDone = false;
  growT = -SEAM_TIME;
  growing = true;
  showButtons([]);
}
async function fadeTree(dur) {
  const f0 = tree.flare.material.opacity, l0 = treeLight.intensity;
  decos.hide(); starDone = false;
  await tween({ dur, update: (k) => {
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

initPanel(async (items) => {
  await decos.build(items);
  if (starDone) decos.popIn();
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
function frame(dt, render = true) {
  const t = clock.elapsedTime;
  runTweens(dt);
  auroraU.uTime.value = t;
  tree.uniforms.uTime.value = t;
  coverU.uTime.value = t;

  if (state === 'closed') {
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
    const lit = themeName === 'night' ? 0.8 : 0.92;
    coverU.uShade.value = lit + 0.12 * Math.max(0, faceNormal.dot(keyDir));
    snowAccum += dt;
    if (snowAccum > 1 / 40) { coverSnow.update(snowAccum, t); snowTexture.needsUpdate = true; snowAccum = 0; }
  }

  if (growing) {
    growT += dt;
    if (growT < 0) {
      tree.updateSeam(1 + growT / SEAM_TIME, 1);
    } else {
      tree.updateSeam(1, Math.max(0, 1 - growT / 0.8));
      const p = growT / GROW_TIME;
      const prog = p < 1 ? lerp(-0.02, 1.0, easeInOutSine(p)) : 1.0 + (growT - GROW_TIME) / STAR_TIME * 0.25;
      tree.uniforms.uProgress.value = prog;
      tree.updateBeam(clamp(prog, 0, 1));
      tree.beamU.uFade.value = p < 0.03 ? p / 0.03 : p < 1 ? 1 : Math.max(0, 1 - (growT - GROW_TIME) * 2.5);
      if (p >= 1) {
        const k = clamp((growT - GROW_TIME) / STAR_TIME, 0, 1);
        tree.flare.material.opacity = 0.4 * easeOutCubic(k);
        treeLight.intensity = (themeName === 'night' ? 2.2 : 0.8) * easeOutCubic(k);
        if (spinStart < 0) spinStart = t;
        if (!starDone && k > 0.35) { starDone = true; decos.popIn(); }
        if (k >= 1) { growing = false; if (state === 'open') showButtons(['replay', 'close']); }
      }
    }
  }
  if (spinStart >= 0) {
    const s = t - spinStart;
    tree.uniforms.uSpin.value = s * 0.22 * clamp(s / 2, 0, 1);
  }
  if (tree.flare.material.opacity > 0.01) {
    const pulse = 0.85 + Math.sin(t * 2.2) * 0.06;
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
  const [plate, foil, vig, pic] = await Promise.all([
    loadTex('assets/cover-plate.jpg'), loadTex('assets/cover-foil.png', false),
    loadTex('assets/cover-vignette.png', false), loadTex('assets/cover-scene.jpg'),
  ]);
  coverU.tPlate.value = plate; coverU.tFoil.value = foil; coverU.tVig.value = vig; coverU.tScene.value = pic;
  try { await Promise.race([document.fonts.load('40px "Caveat"'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* system font */ }
  applyTheme(resolveTheme());
  updateThemeButton();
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
  renderer.setAnimationLoop(() => frame(Math.min(clock.getDelta(), 0.05)));
}
boot();
