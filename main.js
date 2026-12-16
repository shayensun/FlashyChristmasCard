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

/* ------------------------------------------------------------------ *
 *  Personalise with URL parameters:
 *  index.html?to=Emma&from=Shayen&msg=Have%20a%20wonderful%20holiday!
 *  &theme=day | night   (default: switches automatically by time of day)
 * ------------------------------------------------------------------ */
const params = new URLSearchParams(location.search);
const now = new Date();
const CONFIG = {
  to: params.get('to') || 'Friend',
  from: params.get('from') || '',
  message: params.get('msg') ||
    'May your days be merry and bright, your home be filled with warmth and laughter, and the year ahead sparkle with every good thing.',
  year: now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear(),
};
const DAY_START = 7, DAY_END = 17;   // daytime look between 7:00 and 17:00

/* ------------------------------ constants ------------------------- */
const W = 3, H = 4.2, T = 0.03, RADIUS = 0.13;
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
renderer.toneMappingExposure = 1.05;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = 0.7;

const ambient = new THREE.AmbientLight(0x8090c0, 0.9);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xffe2b8, 2.0);
keyLight.position.set(3, 4, 6);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x6f8cff, 1.0);
rimLight.position.set(-5, 2, -4);
scene.add(rimLight);
const treeLight = new THREE.PointLight(0xffc77a, 0, 8, 1.6);
treeLight.position.set(0, 1.4, 0.4);
scene.add(treeLight);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ------------------------------ 3D falling snow ------------------- */
const snowU = { uTime: { value: 0 }, uScale: { value: 1 }, uAlpha: { value: 1 } };
const snow = (() => {
  const N = 1400, pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
  const rand = ART.rng(42);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rand() - 0.5) * 26; pos[i * 3 + 1] = (rand() - 0.5) * 18; pos[i * 3 + 2] = -10 + rand() * 16;
    size[i] = 0.025 + rand() * 0.06; phase[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: snowU,
    vertexShader: /* glsl */ `
      uniform float uTime, uScale; attribute float aSize, aPhase; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * (0.35 + aPhase * 0.5) + 9.0, 18.0) - 9.0;
        p.x += sin(uTime * 0.6 + aPhase * 30.0) * 0.35;
        p.z += cos(uTime * 0.4 + aPhase * 20.0) * 0.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uScale / -mv.z;
        vA = 0.55 + aPhase * 0.4;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        gl_FragColor = vec4(0.93, 0.96, 1.0, smoothstep(0.5, 0.0, d) * vA * uAlpha); }`,
  }));
  pts.frustumCulled = false;
  return pts;
})();
scene.add(snow);

/* ================================================================== *
 *  THE CARD — two rounded sheets, hinged like an ordinary card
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
const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 0.65, roughness: 0.35 });

function makeSheet(frontMat, backMat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(edgeGeo, edgeMat));
  const front = new THREE.Mesh(faceGeo(false), frontMat); front.position.z = T / 2 + 0.0008;
  const back = new THREE.Mesh(faceGeo(true), backMat); back.position.z = -T / 2 - 0.0008;
  g.add(front, back);
  return { group: g, front, back };
}

const tex = (cnv, wrap = false) => {
  const t = new THREE.CanvasTexture(cnv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const dataTex = (cnv) => { const t = new THREE.CanvasTexture(cnv); t.colorSpace = THREE.NoColorSpace; return t; };

/* ---- holographic laser cover ---- */
const coverU = {
  tSky: { value: null }, tTree: { value: null }, tTreeM: { value: null }, tFar: { value: null },
  tNear: { value: null }, tFg: { value: null }, tFrame: { value: null }, tFrameM: { value: null }, tSnow: { value: null },
  uView: { value: new THREE.Vector2() }, uTime: { value: 0 }, uNight: { value: 1 }, uShade: { value: 1 },
};
const coverMat = new THREE.ShaderMaterial({
  uniforms: coverU,
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tSky, tTree, tTreeM, tFar, tNear, tFg, tFrame, tFrameM, tSnow;
    uniform vec2 uView; uniform float uTime, uNight, uShade;
    vec3 spectrum(float t){ return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec2 p = vUv, v = uView;
      // layers, each shifted by its depth: deeper layers follow the eye
      vec3 c = texture2D(tSky, p - v * 0.10).rgb;
      vec2 tp = p - v * 0.068;
      vec4 tr = texture2D(tTree, tp), tm = texture2D(tTreeM, tp);
      c = mix(c, tr.rgb, tr.a);
      vec4 fa = texture2D(tFar, p - v * 0.038);  c = mix(c, fa.rgb, fa.a);
      vec4 ne = texture2D(tNear, p - v * 0.015); c = mix(c, ne.rgb, ne.a);
      vec4 fg = texture2D(tFg, p + v * 0.006);   c = mix(c, fg.rgb, fg.a);
      float treeVis = tr.a * (1.0 - fa.a) * (1.0 - ne.a) * (1.0 - fg.a);
      vec4 fr = texture2D(tFrame, p), fm = texture2D(tFrameM, p);
      vec4 sn = texture2D(tSnow, p + v * 0.02);
      c = mix(c, vec3(1.0), sn.a * 0.85);
      // warm windows and lamps glow at night
      c += c * uNight * smoothstep(0.7, 0.92, luma(c)) * step(0.25, c.r - c.b) * 0.35 * (1.0 - treeVis);
      c = mix(c, fr.rgb, fr.a);
      c *= uShade;

      // ---- holographic laser foil ----
      float phase = p.x * 0.62 + p.y * 0.38 + v.x * 1.9 + v.y * 0.85 + uTime * 0.015;
      vec3 spec = spectrum(phase * 2.0);
      float band = pow(max(0.0, 1.0 - abs(fract(phase * 0.8 + 0.15) - 0.5) * 2.0), 3.0);
      float lines = 0.5 + 0.5 * sin((p.x + p.y * 0.55) * 760.0 + v.x * 40.0 - v.y * 25.0);
      c = mix(c, c * (0.75 + spec * 0.5), band * 0.45);                  // sheen over everything
      float foil = max(fm.r * fr.a, tm.r * treeVis);
      vec3 foilCol = c * (0.55 + spec * 0.6) + spec * (0.15 + 0.25 * lines) * band;
      c = mix(c, foilCol, foil * (0.2 + 0.8 * band));                 // gold frame + ornaments: rainbow where the light band passes
      float line = tm.g * treeVis;                                      // contour glow on the tree
      c += (spec * 0.8 + 0.2) * line * smoothstep(0.15, 0.8, band) * (0.22 + uNight * 0.2);
      float bulb = tm.b * treeVis;                                      // tree lights twinkle
      c += vec3(1.0, 0.8, 0.45) * bulb * (0.1 + uNight * 0.35) * (0.5 + 0.5 * sin(uTime * 3.0 + hash(floor(p * 90.0)) * 30.0));
      // glitter + cross sparkles that catch the light as the card tilts
      float h = hash(floor(p * vec2(300.0, 420.0)));
      float tw = pow(max(0.0, sin(h * 90.0 + v.x * 30.0 + v.y * 24.0 + uTime * 1.5)), 20.0);
      c += spec * step(0.975, h) * tw * (0.3 + band * 0.9);
      vec2 cc = fract(p * vec2(22.0, 31.0)) - 0.5; float sd = hash(floor(p * vec2(22.0, 31.0)));
      float star = pow(max(0.0, 1.0 - abs(cc.x) * 16.0), 12.0) * pow(max(0.0, 1.0 - abs(cc.y) * 2.2), 5.0)
                 + pow(max(0.0, 1.0 - abs(cc.y) * 16.0), 12.0) * pow(max(0.0, 1.0 - abs(cc.x) * 2.2), 5.0);
      c += spec * star * step(0.955, sd) * band * 0.9;
      float glare = pow(max(0.0, 1.0 - length((p - vec2(0.5 + v.x * 0.8, 0.6 + v.y * 0.8)) * vec2(1.0, 0.75))), 4.0);
      c += glare * 0.1;
      gl_FragColor = vec4(c, 1.0);
    }`,
});

const insideLeftMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
const insideRightMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
const backCoverMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });

const card = new THREE.Group();
scene.add(card);
const backSheet = makeSheet(insideRightMat, backCoverMat);
card.add(backSheet.group);
const pivot = new THREE.Group();
pivot.position.set(-W / 2, 0, T + 0.002);
card.add(pivot);
const frontSheet = makeSheet(coverMat, insideLeftMat);
frontSheet.group.position.x = W / 2;
pivot.add(frontSheet.group);
const coverFace = frontSheet.front;

/* ---- tree + decorations stand on the open card, in world space ---- */
const tree = createTree();
tree.group.position.set(0, T * 1.6, 0);
tree.group.visible = false;
scene.add(tree.group);
const decos = createDecorations();
tree.group.add(decos.group);

/* ================================================================== *
 *  DAY / NIGHT
 * ================================================================== */
const themeCache = {};
const coverSnow = new ART.CoverSnow();
const snowTexture = tex(coverSnow.canvas, true);
coverU.tSnow.value = snowTexture;

function themeAssets(name) {
  if (themeCache[name]) return themeCache[name];
  const Th = ART.THEMES[name];
  const treeArt = ART.paintTree(Th), frame = ART.paintFrame(Th);
  const bg = ART.mkCanvas(512, 512), g = bg.getContext('2d');
  const gr = g.createRadialGradient(256, 230, 10, 256, 256, 360);
  if (Th.night) { gr.addColorStop(0, '#1d2a52'); gr.addColorStop(0.6, '#0b1128'); gr.addColorStop(1, '#03050c'); }
  else { gr.addColorStop(0, '#f1f5fa'); gr.addColorStop(0.6, '#c3d1e2'); gr.addColorStop(1, '#8ea4c0'); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  return (themeCache[name] = {
    sky: tex(ART.paintSky(Th)), tree: tex(treeArt.color), treeM: dataTex(treeArt.mask),
    far: tex(ART.paintFarStreet(Th)), near: tex(ART.paintNearStreet(Th)), fg: tex(ART.paintForeground(Th)),
    frame: tex(frame.color), frameM: dataTex(frame.mask),
    left: tex(ART.paintInsideLeft(Th, CONFIG)), right: tex(ART.paintInsideRight(Th, CONFIG)), back: tex(ART.paintBack(Th, CONFIG)),
    bg: tex(bg),
  });
}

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
  const A = themeAssets(name), night = name === 'night';
  coverU.tSky.value = A.sky; coverU.tTree.value = A.tree; coverU.tTreeM.value = A.treeM;
  coverU.tFar.value = A.far; coverU.tNear.value = A.near; coverU.tFg.value = A.fg;
  coverU.tFrame.value = A.frame; coverU.tFrameM.value = A.frameM;
  coverU.uNight.value = night ? 1 : 0;
  insideLeftMat.map = A.left; insideRightMat.map = A.right; backCoverMat.map = A.back;
  insideLeftMat.needsUpdate = insideRightMat.needsUpdate = backCoverMat.needsUpdate = true;
  scene.background = A.bg;
  ambient.color.set(night ? 0x8090c0 : 0xffffff); ambient.intensity = night ? 0.9 : 1.6;
  keyLight.intensity = night ? 2.0 : 1.7;
  rimLight.intensity = night ? 1.0 : 0.6;
  bloom.enabled = night;
  bloom.strength = 0.8;
  bloom.threshold = night ? 0.9 : 0.97;
  renderer.toneMappingExposure = night ? 1.05 : 1.0;
  snowU.uAlpha.value = night ? 1 : 0.9;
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
const closedDist = () => fitDistance(W * 1.25, H * 1.3) + 0.4;
const frontOpenDist = () => fitDistance(W * 2 + 0.6, H * 1.2) + 0.4;
const OPEN_DIR = new THREE.Vector3(0, 0.62, 1).normalize();
const openTarget = new THREE.Vector3(0, 1.75, 0.2);
const openDist = () => (camera.aspect < 1 ? fitDistance(W * 2 + 0.6, 6.2) * 1.1 : fitDistance(W * 2 + 1.2, 6.4));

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
  // 1. the cover swings open to the left, like any card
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
  const s = pointScale();
  tree.uniforms.uScale.value = s; snowU.uScale.value = s;
  if (state === 'closed') setClosedControls();
  if (state === 'open') setOpenControls();
}
window.addEventListener('resize', resize);

let snowAccum = 0;
function frame(dt, render = true) {
  const t = clock.elapsedTime;
  runTweens(dt);
  snowU.uTime.value = t;
  tree.uniforms.uTime.value = t;
  coverU.uTime.value = t;

  if (state === 'closed') {
    idleTime += dt;
    swayAmt = lerp(swayAmt, idleTime > 2.5 ? 1 : 0, dt * 1.2);
    card.rotation.y = Math.sin(t * 0.55) * 0.3 * swayAmt;
    card.rotation.x = Math.sin(t * 0.4 + 1) * 0.08 * swayAmt;
  }
  // cover: view angle → holographic shift and parallax
  if (state !== 'open') {
    card.updateMatrixWorld(true);
    coverFace.worldToLocal(camLocal.copy(camera.position));
    const z = Math.max(0.5, camLocal.z);
    coverU.uView.value.set(clamp(camLocal.x / z, -0.6, 0.6), clamp(camLocal.y / z, -0.6, 0.6));
    keyDir.copy(keyLight.position).normalize();
    faceNormal.set(0, 0, 1).transformDirection(coverFace.matrixWorld);
    coverU.uShade.value = 0.84 + 0.22 * Math.max(0, faceNormal.dot(keyDir));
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
        treeLight.intensity = (themeName === 'night' ? 3.0 : 1.2) * easeOutCubic(k);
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
async function boot() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('120px "Great Vibes"'), document.fonts.load('italic 40px "Cormorant Garamond"'),
        document.fonts.load('40px "Permanent Marker"'), document.fonts.load('40px "Caveat"'),
      ]),
      new Promise((r) => setTimeout(r, 3500)),
    ]);
  } catch (e) { /* system fonts */ }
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
