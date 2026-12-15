import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ------------------------------------------------------------------ *
 *  Personalise the card with URL parameters, e.g.
 *  index.html?to=Emma&from=Shayen&msg=Have%20a%20wonderful%20holiday!
 * ------------------------------------------------------------------ */
const params = new URLSearchParams(location.search);
const CONFIG = {
  to: params.get('to') || 'Friend',
  from: params.get('from') || '',
  message:
    params.get('msg') ||
    'May your days be merry and bright, your home be filled with warmth and laughter, and the year ahead sparkle with every good thing.',
  year: new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear(),
};

/* ------------------------------ constants ------------------------- */
const CARD_W = 3;          // closed card width
const CARD_H = 4.2;        // card height
const CARD_T = 0.035;      // paper thickness
const FLAP_W = CARD_W / 2; // gatefold: two half-width doors
const OPEN_ANGLE = Math.PI * 0.9;

const CW = 1024, CH = 1434; // cover texture size (matches 3 : 4.2)
const GROUND = 1090;        // y of the street on the cover

const TREE_H = 3.4;
const TREE_R = 1.35;
const TREE_TURNS = 5.0;     // turns of the light spiral

const GOLD = '#f0c66b';

/* ------------------------------ helpers --------------------------- */
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const mkCanvas = (w = CW, h = CH) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};
const SCRIPT = '"Great Vibes", "Brush Script MT", cursive';
const SERIF = '"Cormorant Garamond", Georgia, serif';

/* ================================================================== *
 *  COVER ART — a snowy Christmas street, painted in layers so the
 *  cover becomes a little diorama with real depth.
 * ================================================================== */

function goldGradient(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#fff6d0');
  gr.addColorStop(0.45, '#f3cd75');
  gr.addColorStop(1, '#b07d2a');
  return gr;
}

function glow(g, x, y, r, color, alpha = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color.replace('A', alpha));
  gr.addColorStop(1, color.replace('A', 0));
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

function drawSnowCapRoof(g, x, y, w, roofH, roofColor) {
  // roof
  g.fillStyle = roofColor;
  g.beginPath();
  g.moveTo(x - 14, y);
  g.lineTo(x + w / 2, y - roofH);
  g.lineTo(x + w + 14, y);
  g.closePath(); g.fill();
  // snow on roof — thick soft stroke along the two slopes
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = '#9fb0d0'; g.lineWidth = 26;
  g.beginPath(); g.moveTo(x - 10, y + 2); g.lineTo(x + w / 2, y - roofH + 4); g.lineTo(x + w + 10, y + 2); g.stroke();
  g.strokeStyle = '#f4f8ff'; g.lineWidth = 22;
  g.beginPath(); g.moveTo(x - 10, y - 3); g.lineTo(x + w / 2, y - roofH); g.lineTo(x + w + 10, y - 3); g.stroke();
  g.restore();
  // icicles
  g.fillStyle = 'rgba(230,240,255,0.85)';
  for (let ix = x; ix < x + w; ix += 13) {
    const len = 6 + ((ix * 7) % 13);
    g.beginPath(); g.moveTo(ix, y + 6); g.lineTo(ix + 6, y + 6); g.lineTo(ix + 3, y + 6 + len); g.fill();
  }
}

function drawWindow(g, x, y, w, h, lit, small = false) {
  if (lit) {
    g.save();
    g.shadowColor = 'rgba(255,170,60,0.95)';
    g.shadowBlur = small ? 22 : 40;
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#fff0b8');
    gr.addColorStop(1, '#ffad42');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.restore();
    // curtain hint
    g.fillStyle = 'rgba(200,80,40,0.35)';
    g.fillRect(x, y, w * 0.18, h); g.fillRect(x + w * 0.82, y, w * 0.18, h);
  } else {
    g.fillStyle = '#1a2342';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(140,170,230,0.18)';
    g.beginPath(); g.moveTo(x, y + h * 0.6); g.lineTo(x + w * 0.6, y); g.lineTo(x + w, y); g.lineTo(x, y + h); g.fill();
  }
  // frame + mullions
  g.strokeStyle = '#2a1c18'; g.lineWidth = small ? 2 : 3;
  g.strokeRect(x, y, w, h);
  g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
  // snowy sill
  g.fillStyle = '#eef4ff';
  g.beginPath(); g.ellipse(x + w / 2, y + h + 2, w / 2 + 5, 5, 0, 0, Math.PI * 2); g.fill();
}

function drawWreath(g, cx, cy, r) {
  g.save();
  g.strokeStyle = '#1f5a34'; g.lineWidth = r * 0.55;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#d23a3a';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#c62828';
  g.beginPath(); g.moveTo(cx, cy + r); g.lineTo(cx - 9, cy + r - 6); g.lineTo(cx - 9, cy + r + 6); g.fill();
  g.beginPath(); g.moveTo(cx, cy + r); g.lineTo(cx + 9, cy + r - 6); g.lineTo(cx + 9, cy + r + 6); g.fill();
  g.restore();
}

function drawHouse(g, rand, h) {
  const { x, w, ht, roof, color, base, lit = 0.8, small = false, door = true } = h;
  const top = base - ht;
  // body
  const gr = g.createLinearGradient(0, top, 0, base);
  gr.addColorStop(0, color);
  gr.addColorStop(1, shade(color, -0.35));
  g.fillStyle = gr;
  g.fillRect(x, top, w, ht);
  // subtle brick / board lines
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1;
  for (let yy = top + 14; yy < base; yy += small ? 10 : 16) {
    g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
  }
  // chimney
  if (!small || rand() < 0.5) {
    const cx = x + w * (0.65 + rand() * 0.15);
    const cTop = top - roof * 0.75;
    g.fillStyle = shade(color, -0.25);
    g.fillRect(cx, cTop, small ? 14 : 24, roof * 0.6);
    g.fillStyle = '#f4f8ff';
    g.fillRect(cx - 3, cTop - 6, (small ? 14 : 24) + 6, 9);
  }
  drawSnowCapRoof(g, x, top, w, roof, small ? '#251d2e' : '#2c2030');
  // windows
  const ww = small ? 20 : 38, wh = small ? 28 : 52;
  const cols = Math.max(1, Math.floor((w - 20) / (small ? 42 : 72)));
  const rows = Math.max(1, Math.floor((ht - (door ? 110 : 50)) / (small ? 56 : 96)));
  const gapX = (w - cols * ww) / (cols + 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + gapX + c * (ww + gapX);
      const wy = top + (small ? 22 : 34) + r * (small ? 56 : 96);
      drawWindow(g, wx, wy, ww, wh, rand() < lit, small);
    }
  }
  // door
  if (door) {
    const dw = small ? 24 : 46, dh = small ? 44 : 82;
    const dx = x + w / 2 - dw / 2, dy = base - dh;
    g.fillStyle = '#4a2416';
    g.fillRect(dx, dy, dw, dh);
    g.save(); g.shadowColor = 'rgba(255,170,60,0.9)'; g.shadowBlur = 18;
    g.fillStyle = '#ffd27a';
    g.fillRect(dx + 4, dy + 4, dw - 8, small ? 6 : 10);
    g.restore();
    g.fillStyle = '#e8b04a';
    g.beginPath(); g.arc(dx + dw - 8, dy + dh * 0.55, small ? 1.6 : 3, 0, Math.PI * 2); g.fill();
    if (!small) drawWreath(g, dx + dw / 2, dy + 34, 11);
  }
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l * (1 + amt), 0, 1));
  return '#' + c.getHexString();
}

function drawStringLights(g, x0, y0, x1, y1, sag, rand) {
  const pt = (t) => [lerp(x0, x1, t), lerp(y0, y1, t) + Math.sin(Math.PI * t) * sag];
  g.strokeStyle = '#1a1414'; g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 40; i++) { const [x, y] = pt(i / 40); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  const cols = ['#ff4d4d', '#ffd24d', '#4dd2ff', '#7dff7a', '#ff8ce6'];
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 26);
  for (let i = 1; i < n; i++) {
    const [x, y] = pt(i / n);
    const col = cols[i % cols.length];
    g.save(); g.shadowColor = col; g.shadowBlur = 14;
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x, y + 6, 4, 6, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
}

function drawPine(g, cx, base, h, w, color = '#123d2f', snowy = true, lights = false, rand = Math.random) {
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const tw = w * (1 - t0 * 0.7);
    const ty = base - h * t0 * 0.82;
    const th = h * 0.42;
    g.fillStyle = shade(color, -0.1 + i * 0.06);
    g.beginPath(); g.moveTo(cx - tw / 2, ty); g.lineTo(cx, ty - th); g.lineTo(cx + tw / 2, ty);
    g.quadraticCurveTo(cx, ty + 12, cx - tw / 2, ty); g.fill();
    if (snowy) {
      g.strokeStyle = 'rgba(240,246,255,0.95)'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - tw / 2 + 4, ty - 2); g.quadraticCurveTo(cx, ty + 8, cx + tw / 2 - 4, ty - 2); g.stroke();
    }
    if (lights) {
      const cols = ['#ffdf7a', '#ff6b6b', '#8fd3ff', '#ffffff'];
      for (let k = 0; k < 7; k++) {
        const u = (k + 0.5) / 7;
        const x = cx - tw / 2 + u * tw;
        const y = ty - 6 - Math.abs(u - 0.5) * 10 - rand() * th * 0.25;
        const col = cols[(k + i) % cols.length];
        g.save(); g.shadowColor = col; g.shadowBlur = 12; g.fillStyle = col;
        g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
  }
  g.fillStyle = '#3a2418';
  g.fillRect(cx - w * 0.05, base - 4, w * 0.1, 20);
}

function drawStar(g, cx, cy, ro, ri, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
}

/* ---- layer 0: sky, stars, moon, faraway town ---- */
function paintSky() {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(7);
  const gr = g.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, '#070d24');
  gr.addColorStop(0.5, '#16234d');
  gr.addColorStop(0.85, '#3b3566');
  gr.addColorStop(1, '#6a4a6e');
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  // stars
  for (let i = 0; i < 320; i++) {
    const x = rand() * CW, y = rand() * GROUND * 0.7;
    const r = rand() < 0.08 ? 1.8 + rand() : 0.5 + rand() * 1.1;
    g.fillStyle = `rgba(255,${235 + rand() * 20},${200 + rand() * 55},${0.35 + rand() * 0.6})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    if (r > 1.8) {
      g.strokeStyle = 'rgba(255,245,220,0.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke();
    }
  }
  // moon
  glow(g, 800, 560, 170, 'rgba(255,236,190,A)', 0.28);
  g.fillStyle = '#fff6dc';
  g.beginPath(); g.arc(800, 560, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(210,200,170,0.35)';
  g.beginPath(); g.arc(785, 550, 9, 0, Math.PI * 2); g.arc(812, 574, 6, 0, Math.PI * 2); g.arc(806, 545, 4, 0, Math.PI * 2); g.fill();
  // distant snowy hills
  g.fillStyle = '#56638f';
  g.beginPath(); g.moveTo(0, GROUND);
  for (let x = 0; x <= CW; x += 8) g.lineTo(x, GROUND - 190 - Math.sin(x * 0.006) * 40 - Math.sin(x * 0.017 + 1) * 18);
  g.lineTo(CW, GROUND); g.fill();
  // distant town silhouette with a church spire
  g.fillStyle = '#2b3460';
  let x = -10;
  while (x < CW) {
    const w = 30 + rand() * 50, h = 40 + rand() * 70;
    g.fillRect(x, GROUND - 120 - h, w, h + 120);
    g.beginPath(); g.moveTo(x - 4, GROUND - 120 - h); g.lineTo(x + w / 2, GROUND - 145 - h); g.lineTo(x + w + 4, GROUND - 120 - h); g.fill();
    // tiny lit windows
    for (let k = 0; k < 3; k++) if (rand() < 0.5) {
      g.fillStyle = 'rgba(255,200,110,0.85)';
      g.fillRect(x + 6 + rand() * (w - 14), GROUND - 110 - rand() * h, 4, 5);
      g.fillStyle = '#2b3460';
    }
    x += w - 4;
  }
  // church spire
  g.fillStyle = '#2b3460';
  g.fillRect(150, GROUND - 330, 40, 220);
  g.beginPath(); g.moveTo(144, GROUND - 330); g.lineTo(170, GROUND - 440); g.lineTo(196, GROUND - 330); g.fill();
  g.save(); g.shadowColor = '#ffcc66'; g.shadowBlur = 16; g.fillStyle = '#ffd98a';
  g.beginPath(); g.arc(170, GROUND - 290, 8, 0, Math.PI * 2); g.fill(); g.restore();
  // haze above the street (warm town glow)
  const hz = g.createLinearGradient(0, GROUND - 260, 0, GROUND);
  hz.addColorStop(0, 'rgba(255,170,110,0)');
  hz.addColorStop(1, 'rgba(255,170,110,0.25)');
  g.fillStyle = hz; g.fillRect(0, GROUND - 260, CW, 260);
  return c;
}

/* ---- layer 1: back row of houses ---- */
function paintBackHouses() {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(21);
  const colors = ['#4b3550', '#36466a', '#5a3a3c', '#3c5156', '#55476a'];
  let x = -20;
  const base = GROUND - 26;
  while (x < CW + 10) {
    const w = 110 + rand() * 60;
    drawHouse(g, rand, {
      x, w, ht: 150 + rand() * 80, roof: 60 + rand() * 30,
      color: colors[Math.floor(rand() * colors.length)], base, lit: 0.55, small: true, door: rand() < 0.6,
    });
    x += w + 6 + rand() * 18;
  }
  // snow strip at their feet
  g.fillStyle = '#9aabcf';
  g.fillRect(0, base - 2, CW, 40);
  return c;
}

/* ---- layer 2: the square — front houses, tree, lamps, ground ---- */
function paintStreet() {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(99);
  const base = GROUND + 18;

  // ground (snow)
  const gg = g.createLinearGradient(0, base - 30, 0, CH);
  gg.addColorStop(0, '#93a3c8');
  gg.addColorStop(0.5, '#b4c2e2');
  gg.addColorStop(1, '#d2dcf0');
  g.fillStyle = gg;
  g.beginPath(); g.moveTo(0, base - 20);
  for (let x = 0; x <= CW; x += 16) g.lineTo(x, base - 20 + Math.sin(x * 0.05) * 3);
  g.lineTo(CW, CH); g.lineTo(0, CH); g.fill();

  // trodden lane towards the square
  g.fillStyle = 'rgba(110,125,170,0.28)';
  g.beginPath(); g.moveTo(470, base); g.lineTo(554, base); g.lineTo(760, CH); g.lineTo(264, CH); g.fill();

  // central town tree
  glow(g, 512, base - 160, 260, 'rgba(255,200,120,A)', 0.35);
  drawPine(g, 512, base, 360, 200, '#164d36', true, true, rand);
  g.save(); g.shadowColor = '#ffd36b'; g.shadowBlur = 30; g.fillStyle = '#ffe08a';
  drawStar(g, 512, base - 352, 20, 8); g.fill(); g.restore();
  // little gifts under the tree
  const gifts = [[470, '#c62828', 34], [505, '#2e7d32', 26], [536, '#f2b134', 30], [565, '#5c6bc0', 22]];
  for (const [gx, col, s] of gifts) {
    g.fillStyle = col; g.fillRect(gx - s / 2, base - s + 8, s, s);
    g.fillStyle = '#ffe9a8'; g.fillRect(gx - 2, base - s + 8, 4, s); g.fillRect(gx - s / 2, base - s / 2 + 6, s, 4);
  }

  // front houses
  const houses = [
    { x: -36, w: 236, ht: 340, roof: 120, color: '#8a3434' },
    { x: 196, w: 196, ht: 280, roof: 104, color: '#2f5a52' },
    { x: 632, w: 200, ht: 300, roof: 110, color: '#3d4f7a' },
    { x: 826, w: 236, ht: 360, roof: 126, color: '#7a5233' },
  ];
  for (const h of houses) drawHouse(g, rand, { ...h, base, lit: 0.85 });

  // string lights between the eaves
  drawStringLights(g, 10, base - 330, 192, base - 270, 34, rand);
  drawStringLights(g, 196, base - 272, 392, base - 272, 26, rand);
  drawStringLights(g, 632, base - 292, 826, base - 352, 30, rand);
  drawStringLights(g, 834, base - 352, 1020, base - 352, 26, rand);

  // warm light pools on the snow
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const h of houses) {
    for (let i = 0; i < 3; i++) {
      const lx = h.x + h.w * (0.25 + i * 0.25);
      g.save(); g.translate(lx, base + 26); g.scale(1, 0.28);
      glow(g, 0, 0, 90, 'rgba(255,170,80,A)', 0.22); g.restore();
    }
  }
  g.restore();

  // lamp posts
  for (const lx of [418, 606]) {
    const top = base - 290;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.save(); g.translate(lx, base + 40); g.scale(1, 0.3); glow(g, 0, 0, 150, 'rgba(255,190,100,A)', 0.4); g.restore();
    glow(g, lx, top + 10, 130, 'rgba(255,200,120,A)', 0.55);
    g.restore();
    g.fillStyle = '#16141c';
    g.fillRect(lx - 5, top + 30, 10, base + 30 - top - 30);
    g.fillRect(lx - 14, base + 22, 28, 12);
    // lantern
    g.beginPath(); g.moveTo(lx - 20, top + 30); g.lineTo(lx + 20, top + 30); g.lineTo(lx + 14, top - 14); g.lineTo(lx - 14, top - 14); g.fill();
    g.save(); g.shadowColor = '#ffc46b'; g.shadowBlur = 30;
    g.fillStyle = '#ffe7a6';
    g.beginPath(); g.moveTo(lx - 15, top + 25); g.lineTo(lx + 15, top + 25); g.lineTo(lx + 10, top - 9); g.lineTo(lx - 10, top - 9); g.fill();
    g.restore();
    g.fillStyle = '#16141c';
    g.beginPath(); g.moveTo(lx - 24, top - 12); g.lineTo(lx, top - 36); g.lineTo(lx + 24, top - 12); g.fill();
    g.fillStyle = '#f4f8ff';
    g.beginPath(); g.ellipse(lx, top - 26, 18, 7, 0, 0, Math.PI * 2); g.fill();
    // ribbon
    g.fillStyle = '#c62828';
    g.beginPath(); g.ellipse(lx - 9, top + 56, 9, 6, 0.4, 0, Math.PI * 2); g.ellipse(lx + 9, top + 56, 9, 6, -0.4, 0, Math.PI * 2); g.fill();
  }

  // footprints
  g.fillStyle = 'rgba(90,105,150,0.35)';
  for (let i = 0; i < 14; i++) {
    const t = i / 14, x = lerp(560, 690, t) + (i % 2 ? 10 : -10), y = lerp(base + 30, CH - 40, t);
    g.beginPath(); g.ellipse(x, y, 5 + t * 5, 8 + t * 7, 0.2, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ---- layer 3: foreground — big pines, snowman, snowbank ---- */
function paintForeground() {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(5);
  drawPine(g, 70, CH - 70, 520, 300, '#0e3427', true, false, rand);
  drawPine(g, 975, CH - 90, 440, 260, '#0e3427', true, false, rand);

  // snowman
  const sx = 780, sb = CH - 130;
  g.save(); g.shadowColor = 'rgba(40,50,90,0.4)'; g.shadowBlur = 20;
  g.fillStyle = '#f2f6ff';
  g.beginPath(); g.arc(sx, sb - 52, 58, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(sx, sb - 140, 42, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(sx, sb - 205, 30, 0, Math.PI * 2); g.fill();
  g.restore();
  // snow shading
  g.fillStyle = 'rgba(150,170,215,0.35)';
  g.beginPath(); g.arc(sx + 18, sb - 44, 48, -0.6, 1.8); g.fill();
  // hat
  g.fillStyle = '#1b1b22';
  g.fillRect(sx - 34, sb - 234, 68, 8);
  g.fillRect(sx - 22, sb - 284, 44, 52);
  g.fillStyle = '#c62828'; g.fillRect(sx - 22, sb - 248, 44, 9);
  // face
  g.fillStyle = '#1b1b22';
  g.beginPath(); g.arc(sx - 10, sb - 212, 3.5, 0, Math.PI * 2); g.arc(sx + 10, sb - 212, 3.5, 0, Math.PI * 2); g.fill();
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(sx + i * 7, sb - 192 + Math.abs(i) * -2, 2.2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff8a2a';
  g.beginPath(); g.moveTo(sx, sb - 206); g.lineTo(sx + 26, sb - 200); g.lineTo(sx, sb - 199); g.fill();
  // buttons
  g.fillStyle = '#1b1b22';
  for (const yy of [-150, -128, -60]) { g.beginPath(); g.arc(sx, sb + yy, 4, 0, Math.PI * 2); g.fill(); }
  // scarf
  g.fillStyle = '#d23434';
  g.beginPath(); g.ellipse(sx, sb - 176, 34, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(sx + 10, sb - 178, 14, 48);
  g.fillStyle = '#f5d76e';
  g.fillRect(sx + 10, sb - 150, 14, 5); g.fillRect(sx + 10, sb - 140, 14, 5);
  // stick arms
  g.strokeStyle = '#4a2e1c'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx - 38, sb - 145); g.lineTo(sx - 95, sb - 185); g.moveTo(sx - 80, sb - 174); g.lineTo(sx - 88, sb - 196);
  g.moveTo(sx + 38, sb - 145); g.lineTo(sx + 92, sb - 175); g.moveTo(sx + 78, sb - 167); g.lineTo(sx + 92, sb - 186); g.stroke();

  // snowbank
  const sg = g.createLinearGradient(0, CH - 170, 0, CH);
  sg.addColorStop(0, '#f6f9ff'); sg.addColorStop(1, '#c7d3ec');
  g.fillStyle = sg;
  g.beginPath(); g.moveTo(0, CH);
  g.lineTo(0, CH - 110);
  for (let x = 0; x <= CW; x += 4) {
    const y = CH - 95 - Math.sin(x * 0.012) * 26 - Math.sin(x * 0.031 + 2) * 12 - Math.max(0, 40 - Math.abs(x - 780) * 0.4);
    g.lineTo(x, y);
  }
  g.lineTo(CW, CH); g.fill();
  // sparkles in the snowbank
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.6})`;
    g.fillRect(rand() * CW, CH - 90 + rand() * 80, 2, 2);
  }
  return c;
}

/* ---- layer 4: title + gold frame (floats closest) ---- */
function paintTitle() {
  const c = mkCanvas(), g = c.getContext('2d');
  // frame
  g.strokeStyle = goldGradient(g, 0, CH);
  g.lineWidth = 6; g.strokeRect(30, 30, CW - 60, CH - 60);
  g.lineWidth = 2; g.strokeRect(46, 46, CW - 92, CH - 92);
  g.fillStyle = GOLD;
  for (const [x, y] of [[38, 38], [CW - 38, 38], [38, CH - 38], [CW - 38, CH - 38]]) {
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-11, -11, 22, 22); g.restore();
  }
  // small caps line
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 34px ${SERIF}`;
  g.fillStyle = '#f7e6bd';
  if ('letterSpacing' in g) g.letterSpacing = '12px';
  g.fillText("SEASON'S GREETINGS", CW / 2 + 6, 170);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.fillStyle = GOLD;
  g.fillRect(CW / 2 - 200, 205, 150, 2); g.fillRect(CW / 2 + 50, 205, 150, 2);
  drawStar(g, CW / 2, 206, 10, 4); g.fill();
  // title
  g.save();
  g.font = `150px ${SCRIPT}`;
  g.shadowColor = 'rgba(255,190,90,0.75)'; g.shadowBlur = 30;
  g.fillStyle = goldGradient(g, 250, 420);
  g.fillText('Merry Christmas', CW / 2, 338);
  g.shadowBlur = 0;
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(110,70,20,0.55)';
  g.strokeText('Merry Christmas', CW / 2, 338);
  g.restore();
  return c;
}

/* ---- inside of the card ---- */
function paperTexture(g, w, h, c1, c2, seed) {
  const gr = g.createRadialGradient(w / 2, h * 0.45, 30, w / 2, h / 2, h * 0.75);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const rand = rng(seed);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(255,255,255,${rand() * 0.035})`;
    g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  // gold frame
  g.strokeStyle = goldGradient(g, 0, h);
  g.lineWidth = 4; g.strokeRect(26, 26, w - 52, h - 52);
  g.lineWidth = 1.5; g.strokeRect(38, 38, w - 76, h - 76);
}

function drawHolly(g, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  g.fillStyle = '#2e7d4f';
  for (const a of [-0.5, 0.5, Math.PI + 0.3]) {
    g.save(); g.rotate(a);
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(20, -18, 50, -18, 72, 0);
    g.bezierCurveTo(50, 18, 20, 18, 0, 0); g.fill();
    g.strokeStyle = '#1c5434'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(4, 0); g.lineTo(66, 0); g.stroke();
    g.restore();
  }
  g.fillStyle = '#d32f2f';
  for (const [x, y] of [[-6, -6], [8, -4], [0, 9]]) {
    g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x - 3, y - 3, 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d32f2f';
  }
  g.restore();
}

function drawBauble(g, x, top, len, r, col) {
  g.strokeStyle = 'rgba(240,198,107,0.7)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + len); g.stroke();
  g.fillStyle = GOLD; g.fillRect(x - 5, top + len - 2, 10, 8);
  const gr = g.createRadialGradient(x - r * 0.35, top + len + r * 0.6, 2, x, top + len + r, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, shade(col, -0.6));
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, top + len + r + 4, r, 0, Math.PI * 2); g.fill();
}

function paintInsideLeft() {
  const w = 512, h = CH, c = mkCanvas(w, h), g = c.getContext('2d');
  paperTexture(g, w, h, '#6d1626', '#2c0710', 11);
  drawBauble(g, 130, 40, 120, 26, '#d4af37');
  drawBauble(g, 256, 40, 190, 34, '#c62828');
  drawBauble(g, 380, 40, 90, 22, '#2e7d4f');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save();
  g.shadowColor = 'rgba(255,190,90,0.6)'; g.shadowBlur = 20;
  g.fillStyle = goldGradient(g, 520, 820);
  g.font = `150px ${SCRIPT}`;
  g.fillText('Merry', w / 2, 600);
  g.font = `112px ${SCRIPT}`;
  g.fillText('Christmas', w / 2, 760);
  g.restore();
  drawHolly(g, w / 2, 900, 1.1);
  g.fillStyle = '#f7e6bd';
  g.font = `italic 44px ${SERIF}`;
  g.fillText('& a Happy New Year', w / 2, 1040);
  g.font = `600 40px ${SERIF}`;
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  g.fillStyle = GOLD;
  g.fillText(String(CONFIG.year), w / 2 + 5, 1120);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  for (let i = 0; i < 3; i++) { drawStar(g, w / 2 - 50 + i * 50, 1260, 9, 4); g.fill(); }
  return c;
}

function wrapText(g, text, maxW) {
  const words = text.split(/\s+/), lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function paintInsideRight() {
  const w = 512, h = CH, c = mkCanvas(w, h), g = c.getContext('2d');
  paperTexture(g, w, h, '#123f30', '#051a13', 12);
  g.textBaseline = 'middle';
  // greeting
  g.textAlign = 'center';
  g.fillStyle = goldGradient(g, 220, 320);
  let size = 76;
  g.font = `${size}px ${SCRIPT}`;
  const hello = `Dear ${CONFIG.to},`;
  while (g.measureText(hello).width > w - 110 && size > 40) { size -= 4; g.font = `${size}px ${SCRIPT}`; }
  g.fillText(hello, w / 2, 260);
  // message
  g.fillStyle = '#f5e8c8';
  let fs = 42;
  g.font = `italic ${fs}px ${SERIF}`;
  let lines = wrapText(g, CONFIG.message, w - 130);
  while (lines.length * fs * 1.32 > 640 && fs > 26) { fs -= 2; g.font = `italic ${fs}px ${SERIF}`; lines = wrapText(g, CONFIG.message, w - 130); }
  const lh = fs * 1.32;
  const startY = 400;
  lines.forEach((ln, i) => g.fillText(ln, w / 2, startY + i * lh));
  // divider
  const dy = startY + lines.length * lh + 50;
  g.fillStyle = GOLD;
  g.fillRect(w / 2 - 90, dy, 70, 2); g.fillRect(w / 2 + 20, dy, 70, 2);
  drawStar(g, w / 2, dy + 1, 9, 4); g.fill();
  // signature
  g.textAlign = 'center';
  const sigY = Math.max(dy + 130, 1120);
  if (CONFIG.from) {
    g.fillStyle = '#f5e8c8';
    g.font = `italic 40px ${SERIF}`;
    g.fillText('With love,', w / 2, sigY - 30);
    g.fillStyle = goldGradient(g, sigY, sigY + 80);
    let fsz = 78;
    g.font = `${fsz}px ${SCRIPT}`;
    while (g.measureText(CONFIG.from).width > w - 110 && fsz > 40) { fsz -= 4; g.font = `${fsz}px ${SCRIPT}`; }
    g.fillText(CONFIG.from, w / 2, sigY + 50);
  } else {
    g.fillStyle = goldGradient(g, sigY - 40, sigY + 40);
    g.font = `78px ${SCRIPT}`;
    g.fillText('With love', w / 2, sigY + 10);
  }
  drawHolly(g, w / 2, 1290, 0.7);
  return c;
}

function paintInsideCenter() {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(77);
  const gr = g.createLinearGradient(0, 0, 0, CH);
  gr.addColorStop(0, '#080d22'); gr.addColorStop(1, '#16214a');
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  // faint gold snowflakes
  g.strokeStyle = 'rgba(240,198,107,0.12)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = rand() * CW, y = rand() * CH, s = 14 + rand() * 26;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.stroke();
    }
  }
  // warm glow where the tree stands
  g.save(); g.translate(CW / 2, CH - 160); g.scale(1, 0.45);
  glow(g, 0, 0, 420, 'rgba(255,190,110,A)', 0.25); g.restore();
  g.strokeStyle = goldGradient(g, 0, CH);
  g.lineWidth = 4; g.strokeRect(26, 26, CW - 52, CH - 52);
  return c;
}

function paintBack() {
  const c = mkCanvas(), g = c.getContext('2d');
  paperTexture(g, CW, CH, '#1b2650', '#080c1e', 31);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.shadowColor = 'rgba(255,190,90,0.7)'; g.shadowBlur = 24; g.fillStyle = goldGradient(g, 560, 680);
  drawStar(g, CW / 2, 620, 60, 24); g.fill(); g.restore();
  g.fillStyle = '#f2ddb0';
  g.font = `600 30px ${SERIF}`;
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  g.fillText('FLASHY CHRISTMAS CARD', CW / 2 + 5, 760);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = `italic 30px ${SERIF}`;
  g.fillStyle = 'rgba(242,221,176,0.75)';
  g.fillText(`made with love · ${CONFIG.year - 1}`, CW / 2, 810);
  return c;
}

/* ---- animated snow drawn over the cover art ---- */
class CoverSnow {
  constructor() {
    this.w = 512; this.h = Math.round(512 * CH / CW);
    this.canvas = mkCanvas(this.w, this.h);
    this.g = this.canvas.getContext('2d');
    const rand = rng(3);
    this.flakes = Array.from({ length: 170 }, () => ({
      x: rand() * this.w, y: rand() * this.h, r: 0.6 + rand() * 2.2, s: 8 + rand() * 26, p: rand() * 10,
    }));
    this.sprite = mkCanvas(16, 16);
    const sg = this.sprite.getContext('2d');
    const gr = sg.createRadialGradient(8, 8, 0, 8, 8, 8);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    sg.fillStyle = gr; sg.fillRect(0, 0, 16, 16);
  }
  update(dt, t) {
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h);
    for (const f of this.flakes) {
      f.y += f.s * dt * (0.6 + f.r * 0.3);
      f.x += Math.sin(t * 0.8 + f.p) * 6 * dt;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      const d = f.r * 3.2;
      g.globalAlpha = 0.55 + f.r * 0.15;
      g.drawImage(this.sprite, f.x - d / 2, f.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
  }
}

/* ================================================================== *
 *  THREE.JS SCENE
 * ================================================================== */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!params.get('capture') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
{
  const c = mkCanvas(512, 512), g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 230, 10, 256, 256, 360);
  gr.addColorStop(0, '#1d2a52'); gr.addColorStop(0.6, '#0b1128'); gr.addColorStop(1, '#03050c');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  const bg = new THREE.CanvasTexture(c); bg.colorSpace = THREE.SRGBColorSpace;
  scene.background = bg;
}

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = 0.7;
controls.minPolarAngle = Math.PI * 0.22;
controls.maxPolarAngle = Math.PI * 0.78;

// lights
scene.add(new THREE.AmbientLight(0x8090c0, 0.9));
const keyLight = new THREE.DirectionalLight(0xffe2b8, 2.0);
keyLight.position.set(3, 4, 6);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x6f8cff, 1.0);
rimLight.position.set(-5, 2, -4);
scene.add(rimLight);
const treeLight = new THREE.PointLight(0xffc77a, 0, 9, 1.6);
scene.add(treeLight);
const beamLight = new THREE.PointLight(0xfff0c8, 0, 6, 1.8);
scene.add(beamLight);

// post-processing — bloom makes every light glow
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.8, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ------------------------------ falling snow ---------------------- */
function makeSnow() {
  const N = 1400, pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
  const rand = rng(42);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rand() - 0.5) * 26;
    pos[i * 3 + 1] = (rand() - 0.5) * 18;
    pos[i * 3 + 2] = -10 + rand() * 16;
    size[i] = 0.025 + rand() * 0.06;
    phase[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uScale;
      attribute float aSize; attribute float aPhase;
      varying float vA;
      void main(){
        vec3 p = position;
        float speed = 0.35 + aPhase * 0.5;
        p.y = mod(p.y - uTime * speed + 9.0, 18.0) - 9.0;
        p.x += sin(uTime * 0.6 + aPhase * 30.0) * 0.35;
        p.z += cos(uTime * 0.4 + aPhase * 20.0) * 0.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uScale / -mv.z;
        vA = 0.55 + aPhase * 0.4;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), a * vA);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}
const snow = makeSnow();
scene.add(snow);

/* ------------------------------ the card -------------------------- */
const card = new THREE.Group();
scene.add(card);

const tex = (cnv) => {
  const t = new THREE.CanvasTexture(cnv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
};
const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 0.7, roughness: 0.35 });
const plainFront = new THREE.MeshStandardMaterial({ color: 0x0b1430, roughness: 0.8 });

let leftPivot, rightPivot, leftFlap, rightFlap, centerPanel, coverSnow, snowTexture;

function buildCard() {
  const insideCenter = new THREE.MeshStandardMaterial({ map: tex(paintInsideCenter()), roughness: 0.85 });
  const backMat = new THREE.MeshStandardMaterial({ map: tex(paintBack()), roughness: 0.6, metalness: 0.1 });
  // center panel: [px, nx, py, ny, pz, nz]
  centerPanel = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, CARD_H, CARD_T),
    [edgeMat, edgeMat, edgeMat, edgeMat, insideCenter, backMat]);
  card.add(centerPanel);

  const leftInside = new THREE.MeshStandardMaterial({ map: tex(paintInsideLeft()), roughness: 0.7, metalness: 0.05 });
  const rightInside = new THREE.MeshStandardMaterial({ map: tex(paintInsideRight()), roughness: 0.7, metalness: 0.05 });

  const flapGeo = new THREE.BoxGeometry(FLAP_W, CARD_H, CARD_T);
  const zFlap = CARD_T + 0.003;

  leftPivot = new THREE.Group(); leftPivot.position.set(-CARD_W / 2, 0, zFlap);
  leftFlap = new THREE.Mesh(flapGeo, [edgeMat, edgeMat, edgeMat, edgeMat, plainFront, leftInside]);
  leftFlap.position.x = FLAP_W / 2;
  leftPivot.add(leftFlap); card.add(leftPivot);

  rightPivot = new THREE.Group(); rightPivot.position.set(CARD_W / 2, 0, zFlap);
  rightFlap = new THREE.Mesh(flapGeo, [edgeMat, edgeMat, edgeMat, edgeMat, plainFront, rightInside]);
  rightFlap.position.x = -FLAP_W / 2;
  rightPivot.add(rightFlap); card.add(rightPivot);

  // the diorama: each painted layer floats a little further from the paper
  coverSnow = new CoverSnow();
  snowTexture = tex(coverSnow.canvas);
  const layers = [
    { cnv: paintSky(), z: 0.001, emissive: 0.3 },
    { cnv: paintBackHouses(), z: 0.03, emissive: 0.25 },
    { cnv: paintStreet(), z: 0.065, emissive: 0.22 },
    { cnv: paintForeground(), z: 0.11, emissive: 0.15 },
    { cnv: paintTitle(), z: 0.15, emissive: 0.55 },
    { cnv: null, tex: snowTexture, z: 0.17, emissive: 0.6 },
  ];
  layers.forEach((L, i) => {
    const t = L.tex || tex(L.cnv);
    const mat = new THREE.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: L.emissive,
      transparent: true, depthWrite: false, roughness: 0.75, side: THREE.FrontSide,
    });
    for (const [flap, u0] of [[leftFlap, 0], [rightFlap, 0.5]]) {
      const geo = new THREE.PlaneGeometry(FLAP_W, CARD_H);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + u0);
      const m = new THREE.Mesh(geo, mat);
      m.position.z = CARD_T / 2 + L.z;
      m.renderOrder = 10 + i;
      flap.add(m);
    }
  });
}

/* ------------------------------ particle tree --------------------- */
const treeUniforms = {
  uProgress: { value: -0.05 },
  uTime: { value: 0 },
  uSpin: { value: 0 },
  uFade: { value: 1 },
  uScale: { value: 1 },
};
const HELIX_GLSL = /* glsl */ `
  const float H = ${TREE_H.toFixed(3)};
  const float R = ${TREE_R.toFixed(3)};
  const float TURNS = ${TREE_TURNS.toFixed(3)};
  vec3 helix(float t){
    t = clamp(t, 0.0, 1.0);
    float a = t * TURNS * 6.2831853;
    float r = (1.0 - t) * R * 1.1 + 0.04;
    return vec3(cos(a) * r, t * H, sin(a) * r);
  }
  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
`;
function helixJS(t) {
  t = clamp(t, 0, 1);
  const a = t * TREE_TURNS * Math.PI * 2;
  const r = (1 - t) * TREE_R * 1.1 + 0.04;
  return new THREE.Vector3(Math.cos(a) * r, t * TREE_H, Math.sin(a) * r);
}

const tree = new THREE.Group();
tree.position.set(0, -CARD_H / 2 + 0.14, 1.4);
tree.visible = false;
card.add(tree);

function buildTree() {
  const P = [], C = [], S = [], REV = [], PH = [], TY = [];
  const rand = rng(2026);
  const col = new THREE.Color();
  const push = (x, y, z, c, size, reveal, type) => {
    P.push(x, y, z); C.push(c.r, c.g, c.b); S.push(size); REV.push(reveal); PH.push(rand()); TY.push(type);
  };
  const tiers = 7;
  const radiusAt = (h) => {
    const f = (h * tiers) % 1;               // layered branches
    return (1 - h) * TREE_R * (0.78 + 0.3 * (1 - f));
  };

  // 0 — body (needles)
  for (let i = 0; i < 6200; i++) {
    const h = 1 - Math.sqrt(rand());          // more points near the wide base
    const rMax = radiusAt(h);
    const shell = rand() < 0.8;
    const r = shell ? rMax * (0.82 + rand() * 0.18) : rMax * Math.sqrt(rand());
    const a = rand() * Math.PI * 2;
    const droop = shell ? -0.06 * (r / TREE_R) : 0;
    const pick = rand();
    if (pick < 0.7) col.setHSL(0.36 + rand() * 0.07, 0.65 + rand() * 0.25, 0.32 + rand() * 0.25);
    else if (pick < 0.87) col.setRGB(1.0, 0.78 + rand() * 0.12, 0.4 + rand() * 0.15);
    else col.setRGB(0.85, 0.92, 1.0);
    push(Math.cos(a) * r, h * TREE_H + droop, Math.sin(a) * r, col, 0.03 + rand() * 0.024,
      clamp(h + (rand() - 0.5) * 0.02, 0, 0.995), 0);
  }
  // 1 — garland of warm light spiralling the other way
  for (let i = 0; i < 1300; i++) {
    const t = rand();
    const h = t * 0.95;
    const a = -t * 4.2 * Math.PI * 2 + 1.3;
    const r = radiusAt(h) * 1.02 + 0.03;
    col.setRGB(1.0, 0.86 + rand() * 0.1, 0.55 + rand() * 0.2);
    push(Math.cos(a) * r + (rand() - 0.5) * 0.04, h * TREE_H + (rand() - 0.5) * 0.04, Math.sin(a) * r + (rand() - 0.5) * 0.04,
      col, 0.04 + rand() * 0.025, clamp(h + 0.01, 0, 0.995), 1);
  }
  // 2 — ornaments
  const ornamentCols = [[1, 0.18, 0.22], [1, 0.75, 0.25], [0.35, 0.6, 1], [1, 0.35, 0.8], [0.9, 0.95, 1]];
  for (let i = 0; i < 150; i++) {
    const h = 0.04 + (1 - Math.sqrt(rand())) * 0.86;
    const a = rand() * Math.PI * 2;
    const r = radiusAt(h) * 0.98;
    const oc = ornamentCols[Math.floor(rand() * ornamentCols.length)];
    col.setRGB(oc[0], oc[1], oc[2]);
    push(Math.cos(a) * r, h * TREE_H - 0.04, Math.sin(a) * r, col, 0.11 + rand() * 0.06, clamp(h + 0.01, 0, 0.995), 2);
  }
  // 3 — the star on top (stays facing us)
  const starY = TREE_H + 0.2;
  let made = 0;
  const inStar = (x, y) => {
    const ang = Math.atan2(y, x) + Math.PI / 2;
    const seg = Math.PI / 5;
    const k = ((ang % (2 * seg)) + 2 * seg) % (2 * seg);
    const t = Math.abs(k - seg) / seg;           // 0 at inner vertex, 1 at tip
    const edge = lerp(0.12, 0.3, t);
    return Math.hypot(x, y) < edge;
  };
  while (made < 520) {
    const x = (rand() - 0.5) * 0.62, y = (rand() - 0.5) * 0.62;
    if (!inStar(x, y)) continue;
    col.setRGB(1, 0.85 + rand() * 0.12, 0.45 + rand() * 0.3);
    push(x, starY + y, (rand() - 0.5) * 0.05, col, 0.045 + rand() * 0.03, 1.0 + rand() * 0.04, 3);
    made++;
  }
  // 4 — glowing snow disc at the base
  for (let i = 0; i < 1100; i++) {
    const r = Math.sqrt(rand()) * 1.45;
    const a = rand() * Math.PI * 2;
    col.setRGB(0.35 + rand() * 0.15, 0.45 + rand() * 0.1, 0.7);
    push(Math.cos(a) * r, (rand() - 0.5) * 0.03, Math.sin(a) * r * 0.85, col, 0.025 + rand() * 0.02, (r / 1.45) * 0.05, 4);
  }
  // 5 — drifting golden dust / sparks
  for (let i = 0; i < 520; i++) {
    const h = rand();
    const r = radiusAt(Math.min(h, 0.95)) + 0.2 + rand() * 0.9;
    const a = rand() * Math.PI * 2;
    col.setRGB(1, 0.8 + rand() * 0.2, 0.5 + rand() * 0.4);
    push(Math.cos(a) * r, h * TREE_H * 1.1, Math.sin(a) * r * 0.8, col, 0.02 + rand() * 0.025, clamp(h, 0.02, 0.99), 5);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geo.setAttribute('aReveal', new THREE.Float32BufferAttribute(REV, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(PH, 1));
  geo.setAttribute('aType', new THREE.Float32BufferAttribute(TY, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: treeUniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uProgress, uTime, uSpin, uFade, uScale;
      attribute vec3 aColor; attribute float aSize, aReveal, aPhase, aType;
      varying vec3 vColor; varying float vAlpha;
      ${HELIX_GLSL}
      void main(){
        float since = uProgress - aReveal;
        float local = clamp(since / 0.075, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - local, 3.0);
        vec3 p = mix(helix(aReveal), position, e);
        if (aType > 4.5) {
          p += vec3(sin(uTime * 0.6 + aPhase * 30.0) * 0.1,
                    sin(uTime * 0.45 + aPhase * 17.0) * 0.14,
                    cos(uTime * 0.5 + aPhase * 23.0) * 0.1);
        }
        bool isStar = aType > 2.5 && aType < 3.5;
        if (!isStar) p = rotY(p, uSpin);
        else {
          // the star breathes a little
          float s = 1.0 + 0.06 * sin(uTime * 2.0);
          p.xy = (p.xy - vec2(0.0, H + 0.2)) * s + vec2(0.0, H + 0.2);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float tw = 0.72 + 0.28 * sin(uTime * (2.0 + aPhase * 3.0) + aPhase * 40.0);
        float glint = pow(max(0.0, sin(uTime * (0.6 + aPhase * 1.4) + aPhase * 91.0)), 48.0) * 2.4;
        float flash = since > 0.0 ? exp(-since * 28.0) * 2.6 : 0.0;
        if (isStar) flash = since > 0.0 ? exp(-since * 9.0) * 3.0 : 0.0;
        float boost = aType > 1.5 && aType < 2.5 ? 1.0 : 0.0; // ornaments shimmer slower
        gl_PointSize = aSize * uScale * (tw + glint * (1.0 - boost * 0.6) + flash) / -mv.z;
        gl_PointSize *= step(0.0, since);
        vColor = mix(aColor * (1.0 + glint * 0.7), vec3(1.0, 0.96, 0.86), clamp(flash * 0.45, 0.0, 1.0));
        vAlpha = smoothstep(0.0, 0.25, local) * uFade;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.0, d);
        float a = pow(core, 2.4);
        gl_FragColor = vec4(vColor * 0.55, a * vAlpha);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  tree.add(pts);
}

/* ---- the light beam that draws the tree ---- */
const TRAIL = 170;
const beamUniforms = { uScale: { value: 1 }, uFade: { value: 0 } };
const beamGeo = new THREE.BufferGeometry();
const beamPos = new Float32Array(TRAIL * 3);
const beamA = new Float32Array(TRAIL);
const beamS = new Float32Array(TRAIL);
for (let i = 0; i < TRAIL; i++) {
  const k = i / TRAIL;
  beamA[i] = Math.pow(1 - k, 1.6);
  beamS[i] = i === 0 ? 0.55 : lerp(0.16, 0.025, k);
}
beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3));
beamGeo.setAttribute('aA', new THREE.BufferAttribute(beamA, 1));
beamGeo.setAttribute('aS', new THREE.BufferAttribute(beamS, 1));
const beam = new THREE.Points(beamGeo, new THREE.ShaderMaterial({
  uniforms: beamUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uScale; attribute float aA; attribute float aS; varying float vA;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = aS * uScale / -mv.z; vA = aA; }`,
  fragmentShader: /* glsl */ `
    uniform float uFade; varying float vA;
    void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      float a = pow(smoothstep(0.5, 0.0, d), 2.2);
      gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 0.98, 0.92), a), a * vA * uFade); }`,
}));
beam.frustumCulled = false;
tree.add(beam);

function updateBeam(head) {
  for (let i = 0; i < TRAIL; i++) {
    const p = helixJS(head - i * 0.0032);
    beamPos[i * 3] = p.x; beamPos[i * 3 + 1] = p.y; beamPos[i * 3 + 2] = p.z;
  }
  beamGeo.attributes.position.needsUpdate = true;
}

/* ---- a big soft flare behind the star ---- */
function flareTexture() {
  const c = mkCanvas(256, 256), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,245,215,1)'); gr.addColorStop(0.15, 'rgba(255,210,130,0.6)');
  gr.addColorStop(0.5, 'rgba(255,170,80,0.12)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'lighter';
  for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    g.save(); g.translate(128, 128); g.rotate(a);
    const len = a % (Math.PI / 2) === 0 ? 128 : 70;
    const lg = g.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,230,180,0)'); lg.addColorStop(0.5, 'rgba(255,240,210,0.9)'); lg.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = lg; g.fillRect(-len, -1.5, len * 2, 3); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const starFlare = new THREE.Sprite(new THREE.SpriteMaterial({
  map: flareTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
}));
starFlare.position.set(0, TREE_H + 0.2, 0.02);
starFlare.scale.set(1.4, 1.4, 1);
tree.add(starFlare);

/* ================================================================== *
 *  CHOREOGRAPHY
 * ================================================================== */
const tweens = [];
function tween({ dur, delay = 0, ease = easeInOutCubic, update, done }) {
  return new Promise((resolve) => {
    tweens.push({ t: -delay, dur, ease, update, done: () => { done && done(); resolve(); } });
  });
}
function runTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    if (tw.t < 0) continue;
    const k = clamp(tw.t / tw.dur, 0, 1);
    tw.update(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); tw.done(); }
  }
}

let state = 'closed'; // closed | opening | open | closing
let growing = false;
let growT = 0;
const GROW_TIME = 7.2;     // seconds for the beam to climb the tree
const STAR_TIME = 1.6;
let spinStart = -1;
let idleTime = 0;
let swayAmt = 1;

function fitDistance(w, h) {
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const dh = (h / 2) / Math.tan(vfov / 2);
  const dw = (w / 2) / (Math.tan(vfov / 2) * camera.aspect);
  return Math.max(dh, dw);
}
const closedDist = () => fitDistance(CARD_W * 1.25, CARD_H * 1.3) + 0.4;
const openDist = () => (camera.aspect < 1
  ? fitDistance(CARD_W * 2 + 0.2, CARD_H * 1.1) + 0.5
  : fitDistance(CARD_W * 2 + 0.8, CARD_H * 1.22) + 1.4);
const openTarget = new THREE.Vector3(0, -0.1, 0.7);

function setClosedControls() {
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = Math.PI * 0.22; controls.maxPolarAngle = Math.PI * 0.78;
  const d = closedDist();
  controls.minDistance = d * 0.6; controls.maxDistance = d * 1.6;
}
function setOpenControls() {
  controls.minAzimuthAngle = -0.85; controls.maxAzimuthAngle = 0.85;
  controls.minPolarAngle = Math.PI * 0.28; controls.maxPolarAngle = Math.PI * 0.6;
  const d = openDist();
  controls.minDistance = d * 0.45; controls.maxDistance = d * 1.4;
}

function moveCamera(target, dist, theta, phi, dur) {
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  let th0 = sph.theta;
  // take the short way round
  while (th0 - theta > Math.PI) th0 -= Math.PI * 2;
  while (th0 - theta < -Math.PI) th0 += Math.PI * 2;
  const r0 = sph.radius, ph0 = sph.phi, t0 = controls.target.clone();
  controls.enabled = false;
  return tween({
    dur, update: (k) => {
      controls.target.lerpVectors(t0, target, k);
      const s = new THREE.Spherical(lerp(r0, dist, k), lerp(ph0, phi, k), lerp(th0, theta, k));
      camera.position.setFromSpherical(s).add(controls.target);
      camera.lookAt(controls.target);
    },
  });
}

const ui = {
  hint: document.getElementById('hint'),
  open: document.getElementById('openBtn'),
  replay: document.getElementById('replayBtn'),
  close: document.getElementById('closeBtn'),
  sound: document.getElementById('sound'),
};
function showButtons(which) {
  for (const k of ['open', 'replay', 'close']) ui[k].classList.toggle('hidden', !which.includes(k));
}

async function openCard() {
  if (state !== 'closed') return;
  state = 'opening';
  Music.start();
  showButtons([]);
  ui.hint.classList.add('faded');
  const sway0 = card.rotation.clone();
  tween({ dur: 1.0, update: (k) => { card.rotation.x = lerp(sway0.x, 0, k); card.rotation.y = lerp(sway0.y, 0, k); } });
  swayAmt = 0;
  await moveCamera(new THREE.Vector3(0, 0, 0), closedDist(), 0, Math.PI / 2 - 0.04, 1.1);
  // doors swing open
  const camStart = camera.position.clone();
  const tStart = controls.target.clone();
  const camEnd = new THREE.Vector3(0, 0.55, 0.7 + openDist());
  tween({
    dur: 2.4, ease: easeInOutCubic,
    update: (k) => {
      controls.target.lerpVectors(tStart, openTarget, k);
      camera.position.lerpVectors(camStart, camEnd, k);
      camera.lookAt(controls.target);
    },
  });
  await tween({
    dur: 2.0, ease: easeInOutCubic,
    update: (k) => { leftPivot.rotation.y = -OPEN_ANGLE * k; rightPivot.rotation.y = OPEN_ANGLE * k; },
  });
  // light the tree
  startGrowing();
  await tween({ dur: 0.45, update: () => {} });
  setOpenControls();
  controls.enabled = true;
  state = 'open';
}

function startGrowing() {
  tree.visible = true;
  treeUniforms.uFade.value = 1;
  treeUniforms.uProgress.value = -0.03;
  treeUniforms.uSpin.value = 0;
  starFlare.material.opacity = 0;
  spinStart = -1;
  growT = 0;
  growing = true;
  showButtons([]);
}

async function replay() {
  if (state !== 'open' || growing) return;
  await tween({ dur: 0.7, update: (k) => { treeUniforms.uFade.value = 1 - k; starFlare.material.opacity *= 1 - k; treeLight.intensity *= 1 - k; } });
  startGrowing();
}

async function closeCard() {
  if (state !== 'open' || growing) return;
  state = 'closing';
  showButtons([]);
  await tween({ dur: 0.8, update: (k) => { treeUniforms.uFade.value = 1 - k; starFlare.material.opacity *= 1 - k; treeLight.intensity *= 1 - k; } });
  tree.visible = false;
  const camStart = camera.position.clone();
  const tStart = controls.target.clone();
  controls.enabled = false;
  const camEnd = new THREE.Vector3(0, 0, closedDist());
  tween({ dur: 2.2, update: (k) => { controls.target.lerpVectors(tStart, new THREE.Vector3(), k); camera.position.lerpVectors(camStart, camEnd, k); camera.lookAt(controls.target); } });
  await tween({ dur: 2.0, delay: 0.1, update: (k) => { leftPivot.rotation.y = -OPEN_ANGLE * (1 - k); rightPivot.rotation.y = OPEN_ANGLE * (1 - k); } });
  await tween({ dur: 0.15, update: () => {} });
  setClosedControls();
  controls.enabled = true;
  state = 'closed';
  swayAmt = 0; idleTime = 0;
  showButtons(['open']);
  ui.hint.classList.remove('faded');
}

/* ------------------------------ input ----------------------------- */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; idleTime = 0; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 450;
  down = null;
  if (moved > 8 || !quick || state !== 'closed') return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.intersectObject(card, true).length) openCard();
});
controls.addEventListener('start', () => { idleTime = 0; swayAmt = 0; });
ui.open.addEventListener('click', openCard);
ui.replay.addEventListener('click', replay);
ui.close.addEventListener('click', closeCard);
ui.sound.addEventListener('click', () => Music.toggle());

/* ================================================================== *
 *  A little music box — "Jingle Bells" (public domain, 1857)
 * ================================================================== */
const Music = (() => {
  const E = 76, F = 77, G = 79, C = 72, D = 74;
  const mel = [
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [E,1],[D,1],[D,1],[E,1], [D,2],[G,2],
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [G,1],[G,1],[F,1],[D,1], [C,4],
  ];
  const bass = [48,48,48,48, 53,48,50,55, 48,48,48,48, 53,48,55,48];
  const BEAT = 0.3;
  let ctx = null, master = null, on = false, started = false, timer = null, next = 0, i = 0, songStart = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function bell(t, m, vol, dur) {
    for (const [mult, v, type] of [[1, 1, 'sine'], [2, 0.35, 'sine'], [3.01, 0.12, 'triangle']]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = hz(m) * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function schedule() {
    while (next < ctx.currentTime + 0.5) {
      const [m, b] = mel[i];
      bell(next, m, 0.16, Math.max(0.9, b * BEAT * 2.2));
      next += b * BEAT;
      i++;
      if (i >= mel.length) {
        // bass line for the whole loop is queued at loop start
        i = 0; queueBass(next);
      }
    }
  }
  function queueBass(t0) {
    songStart = t0;
    bass.forEach((m, bar) => {
      bell(t0 + bar * 4 * BEAT, m, 0.1, 1.4);
      bell(t0 + (bar * 4 + 2) * BEAT, m + 7, 0.07, 1.2);
    });
  }
  return {
    start() {
      if (started) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.55;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
        master.connect(lp).connect(ctx.destination);
        started = true; on = true;
        next = ctx.currentTime + 0.15; i = 0; queueBass(next);
        timer = setInterval(schedule, 120);
        ui.sound.classList.add('on');
      } catch (e) { /* audio not available */ }
    },
    toggle() {
      if (!started) { this.start(); return; }
      on = !on;
      master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.08);
      ui.sound.classList.toggle('on', on);
    },
  };
})();

/* ================================================================== *
 *  LOOP
 * ================================================================== */
const clock = new THREE.Clock();
function pointScale() {
  const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
  return h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h); bloom.setSize(w, h);
  const s = pointScale();
  treeUniforms.uScale.value = s; beamUniforms.uScale.value = s; snow.material.uniforms.uScale.value = s;
  if (state === 'closed' && controls.enabled) setClosedControls();
  if (state === 'open') setOpenControls();
}
window.addEventListener('resize', resize);

let snowAccum = 0;
function frame(dt, render = true) {
  const t = clock.elapsedTime;
  runTweens(dt);
  snow.material.uniforms.uTime.value = t;
  treeUniforms.uTime.value = t;

  // closed card: a gentle idle sway (fades out while the user is dragging)
  if (state === 'closed') {
    idleTime += dt;
    swayAmt = lerp(swayAmt, idleTime > 2.5 ? 1 : 0, dt * 1.2);
    card.rotation.y = Math.sin(t * 0.55) * 0.28 * swayAmt;
    card.rotation.x = Math.sin(t * 0.4 + 1) * 0.06 * swayAmt;
  }
  // animated cover snow (only while the cover can be seen)
  if (state === 'closed' || state === 'opening' || state === 'closing') {
    snowAccum += dt;
    if (snowAccum > 1 / 40) { coverSnow.update(snowAccum, t); snowTexture.needsUpdate = true; snowAccum = 0; }
  }

  // the growing tree
  if (growing) {
    growT += dt;
    const p = growT / GROW_TIME;
    const head = clamp(p, 0, 1);
    treeUniforms.uProgress.value = p < 1 ? lerp(-0.03, 1.0, easeInOutSine(p)) : 1.0 + (growT - GROW_TIME) / STAR_TIME * 0.25;
    const hp = clamp(treeUniforms.uProgress.value, 0, 1);
    updateBeam(hp);
    beamUniforms.uFade.value = p < 0.03 ? p / 0.03 : p < 1 ? 1 : Math.max(0, 1 - (growT - GROW_TIME) * 2.5);
    const bp = helixJS(hp).applyMatrix4(tree.matrixWorld);
    beamLight.position.copy(bp);
    beamLight.intensity = 6 * beamUniforms.uFade.value;
    if (p >= 1) {
      const k = clamp((growT - GROW_TIME) / STAR_TIME, 0, 1);
      starFlare.material.opacity = easeOutCubic(k);
      treeLight.intensity = 3.5 * easeOutCubic(k);
      if (spinStart < 0) spinStart = t;
      if (k >= 1) {
        growing = false;
        if (state === 'open' || state === 'opening') showButtons(['replay', 'close']);
      }
    }
    void head;
  }
  if (spinStart >= 0) {
    const s = t - spinStart;
    treeUniforms.uSpin.value = s * 0.25 * clamp(s / 2, 0, 1);
  }
  if (starFlare.material.opacity > 0.01) {
    const pulse = 1.25 + Math.sin(t * 2.2) * 0.12 + Math.sin(t * 5.3) * 0.05;
    starFlare.scale.set(pulse, pulse, 1);
    starFlare.material.rotation = t * 0.15;
  }
  treeLight.position.set(0, tree.position.y + 1.6, tree.position.z + 0.2);

  if (controls.enabled) controls.update();
  if (render) composer.render();
}
function easeInOutSine(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }

/* ------------------------------ boot ------------------------------ */
async function boot() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`120px "Great Vibes"`),
        document.fonts.load(`italic 40px "Cormorant Garamond"`),
        document.fonts.load(`600 40px "Cormorant Garamond"`),
      ]),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch (e) { /* fall back to system fonts */ }
  buildCard();
  buildTree();
  camera.position.set(0, 0.25, closedDist());
  controls.target.set(0, 0, 0);
  setClosedControls();
  resize();
  document.getElementById('loader').classList.add('gone');

  if (params.has('manual')) {
    // test hook: step the clock by hand
    window.__card = { frame, render: () => composer.render(), openCard, closeCard, replay, startGrowing, clock, treeUniforms, leftPivot, rightPivot, camera, controls, get state() { return state; } };
    return;
  }
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    frame(dt);
  });
}
boot();
