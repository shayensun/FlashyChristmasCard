/* ==================================================================
 *  art.js — everything on paper, painted in code in an
 *  acrylic-marker style: bold opaque fills, visible streaky strokes,
 *  wobbly ink outlines and white paint-pen highlights.
 *
 *  The cover is painted as separate layers (sky → tree → far street
 *  → near street → foreground → frame) so the holographic shader can
 *  move them at different depths.
 * ================================================================== */

export const CW = 1024, CH = 1434;
export const CORNER = 44; // rounded corner radius in cover pixels

export const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const lerp = (a, b, t) => a + (b - a) * t;
export const mkCanvas = (w = CW, h = CH) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};

export const SCRIPT = '"Great Vibes", "Brush Script MT", cursive';
export const SERIF = '"Cormorant Garamond", Georgia, serif';
export const MARKER = '"Permanent Marker", "Comic Sans MS", cursive';
export const HAND = '"Caveat", "Comic Sans MS", cursive';

/* ------------------------------ colour ---------------------------- */
function hexRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
export function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
export const shade = (hex, amt) => (amt < 0 ? mixHex(hex, '#000000', -amt) : mixHex(hex, '#ffffff', amt));
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };

const INK = '#1d1820';

/* ------------------------------ marker toolkit -------------------- */
function wob(pts, rand, amp = 2, seg = 16) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / seg));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([lerp(a[0], b[0], t) + (rand() - 0.5) * amp * 2, lerp(a[1], b[1], t) + (rand() - 0.5) * amp * 2]);
    }
  }
  return out;
}
function tracePath(g, P, close = true) {
  g.beginPath();
  g.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]);
  if (close) g.closePath();
}
function bbox(P) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}
/** streaky marker strokes inside the current clip */
function streaks(g, b, color, rand, o = {}) {
  const ang = o.angle ?? -1.05;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + 10;
  const w = o.width ?? Math.max(4, Math.min(18, D * 0.18));
  const sp = w * 0.85;
  g.lineCap = 'round';
  for (let t = -D; t <= D; t += sp * (0.7 + rand() * 0.6)) {
    const px = cx - dy * t, py = cy + dx * t;
    const dark = rand() < 0.72;
    g.strokeStyle = dark ? rgba(shade(color, -0.22), 0.16 + rand() * 0.14) : rgba(shade(color, 0.22), 0.12 + rand() * 0.12);
    g.lineWidth = w * (0.6 + rand() * 0.6);
    const l0 = -D * (0.7 + rand() * 0.3), l1 = D * (0.7 + rand() * 0.3);
    g.beginPath(); g.moveTo(px + dx * l0, py + dy * l0); g.lineTo(px + dx * l1, py + dy * l1); g.stroke();
  }
}
/**
 * Fill a polygon like an acrylic marker: base colour, streaks, ink outline.
 * o: { outline, wob, angle, ink, streak:false, mask:{ctx, color} }
 */
function marker(g, pts, color, rand, o = {}) {
  const P = wob(pts, rand, o.wob ?? 1.8);
  g.save();
  tracePath(g, P);
  g.fillStyle = color; g.fill();
  if (o.streak !== false) { g.clip(); streaks(g, bbox(P), color, rand, o); }
  g.restore();
  const ow = o.outline ?? 3.2;
  if (ow > 0) {
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = o.ink || INK; g.lineWidth = ow;
    tracePath(g, wob(pts, rand, (o.wob ?? 1.8) * 0.7));
    g.stroke();
    g.restore();
  }
  if (o.mask) {
    const m = o.mask;
    m.ctx.save(); tracePath(m.ctx, P);
    if (m.fill) { m.ctx.fillStyle = m.fill; m.ctx.fill(); }
    if (m.line) { m.ctx.strokeStyle = m.line; m.ctx.lineWidth = m.lw || 3; m.ctx.lineJoin = 'round'; m.ctx.stroke(); }
    m.ctx.restore();
  }
  return P;
}
function ellipsePts(cx, cy, rx, ry, n = 22, rot = 0) {
  const P = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    P.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return P;
}
function inkLine(g, pts, w, rand, color = INK) {
  g.save();
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = pts.map(([x, y]) => [x + (rand() - 0.5) * 1.6, y + (rand() - 0.5) * 1.6]);
  tracePath(g, P, false); g.stroke();
  g.restore();
}
/** white paint-pen dot with a tiny shadow */
function penDot(g, x, y, r, color = '#fbfaf5') {
  g.fillStyle = color;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
function glowDot(g, x, y, r, color, night) {
  if (night) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 4.5);
    gr.addColorStop(0, rgba(color, 0.55)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 4.5, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); g.fill();
}
function softGlow(g, x, y, r, color, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, a)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
function starPts(cx, cy, ro, ri, n = 5, rot = -Math.PI / 2) {
  const P = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n;
    P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return P;
}
function bow(g, x, y, s, rand, color = '#c8202c', mask) {
  const L = [[x, y], [x - 26 * s, y - 16 * s], [x - 30 * s, y + 6 * s], [x - 6 * s, y + 4 * s]];
  const R = [[x, y], [x + 26 * s, y - 16 * s], [x + 30 * s, y + 6 * s], [x + 6 * s, y + 4 * s]];
  const T1 = [[x - 3 * s, y + 3 * s], [x - 16 * s, y + 34 * s], [x - 8 * s, y + 30 * s], [x + 2 * s, y + 6 * s]];
  const T2 = [[x + 3 * s, y + 3 * s], [x + 16 * s, y + 36 * s], [x + 22 * s, y + 30 * s], [x + 6 * s, y + 4 * s]];
  const o = { outline: 2.4 * Math.max(0.6, s), wob: 1.2 * s, mask };
  for (const P of [T1, T2, L, R]) marker(g, P, color, rand, o);
  marker(g, ellipsePts(x, y + 1 * s, 6 * s, 6 * s, 10), shade(color, -0.15), rand, o);
}
function wreath(g, cx, cy, r, rand, night) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    marker(g, ellipsePts(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.42, r * 0.28, 9, a + 1.2),
      i % 2 ? '#2c6b3f' : '#1f5532', rand, { outline: Math.max(1, r * 0.08), wob: r * 0.04 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    glowDot(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(1.2, r * 0.13), i % 2 ? '#ffd56b' : '#e0303a', night);
  }
  bow(g, cx, cy + r * 0.9, r * 0.03 + 0.12, rand);
}

/* =================================================================
 *  THEMES
 * ================================================================= */
export const THEMES = {
  night: {
    night: true,
    skyTop: '#0b1130', skyMid: '#1a2150', skyLow: '#3a3466',
    hill: '#3d4677', hillSnow: '#8f9ac6',
    snow: '#dfe6f6', snowShade: '#9eaad3', road: '#5b5263',
    window: '#ffcf6b', windowHi: '#fff1b8',
    shopDim: 0.28,
    flake: 'rgba(255,255,255,0.9)',
    paperL: ['#173f2d', '#0a2117'], paperR: ['#5a1420', '#2a0710'], ink: '#f6e6bd',
    back: ['#1b2650', '#080c1e'],
  },
  day: {
    night: false,
    skyTop: '#9fb8d3', skyMid: '#c9d6e6', skyLow: '#e8edf3',
    hill: '#c3cde0', hillSnow: '#f2f5fa',
    snow: '#f7f9fd', snowShade: '#b9c6de', road: '#9c8f86',
    window: '#f6d79a', windowHi: '#fff4d6',
    shopDim: 0,
    flake: 'rgba(255,255,255,0.95)',
    paperL: ['#f6efe0', '#e7dcc4'], paperR: ['#f8f0e2', '#e9dcc6'], ink: '#7a1b22',
    back: ['#f2ebdc', '#d9ceb6'],
  },
};

/* =================================================================
 *  PERSPECTIVE STREET — one vanishing point, mirrored left/right
 * ================================================================= */
const VP = { x: 512, y: 770 };
const WALL = { x: 36, top: 90, bot: 1270 };
const CURB = { x: 168, y: 1434 };
const wallPt = (s, v, mir) => {
  const x = lerp(WALL.x, VP.x, s);
  const y = lerp(lerp(WALL.top, VP.y, s), lerp(WALL.bot, VP.y, s), v);
  return [mir ? CW - x : x, y];
};
const curbPt = (s, mir) => {
  const x = lerp(CURB.x, VP.x, s), y = lerp(CURB.y, VP.y, s);
  return [mir ? CW - x : x, y];
};
const quad = (sa, sb, u0, u1, v0, v1, mir) => [
  wallPt(lerp(sa, sb, u0), v0, mir), wallPt(lerp(sa, sb, u1), v0, mir),
  wallPt(lerp(sa, sb, u1), v1, mir), wallPt(lerp(sa, sb, u0), v1, mir),
];

const SHOPS = {
  left: [
    { sa: 0.0, sb: 0.29, v0: 0.0, sv: 0.4, color: '#8e2b30', sign: 'TOYS', awn: ['#c62f36', '#f4eee2'] },
    { sa: 0.29, sb: 0.45, v0: 0.07, sv: 0.3, color: '#2f5a45', sign: 'BAKERY', awn: ['#2f6b4a', '#f4eee2'] },
    { sa: 0.45, sb: 0.56, v0: 0.03, color: '#2d3f66', sign: '', awn: ['#c62f36', '#f4eee2'] },
    { sa: 0.56, sb: 0.65, v0: 0.11, color: '#a2543a', sign: '', awn: ['#2f6b4a', '#f4eee2'] },
    { sa: 0.65, sb: 0.72, v0: 0.05, color: '#b8832c', sign: '', awn: ['#c62f36', '#f4eee2'] },
  ],
  right: [
    { sa: 0.0, sb: 0.29, v0: 0.0, sv: 0.4, color: '#2d3f66', sign: 'SWEETS', awn: ['#c62f36', '#f4eee2'] },
    { sa: 0.29, sb: 0.45, v0: 0.07, sv: 0.3, color: '#a2543a', sign: 'BOOKS', awn: ['#2f6b4a', '#f4eee2'] },
    { sa: 0.45, sb: 0.56, v0: 0.03, color: '#8e2b30', sign: '', awn: ['#2f6b4a', '#f4eee2'] },
    { sa: 0.56, sb: 0.65, v0: 0.11, color: '#2f5a45', sign: '', awn: ['#c62f36', '#f4eee2'] },
    { sa: 0.65, sb: 0.72, v0: 0.05, color: '#6b3d5e', sign: '', awn: ['#2f6b4a', '#f4eee2'] },
  ],
};

function drawShop(g, shop, mir, T, rand) {
  const { sa, sb, v0 } = shop;
  const sc = 1 - (sa + sb) / 2;            // perspective scale (1 near → small far)
  const ow = Math.max(1.1, 3.4 * sc);
  const base = T.night ? shade(shop.color, -T.shopDim) : shop.color;
  const Q = (u0, u1, a, b) => quad(sa, sb, u0, u1, a, b, mir);
  const night = T.night;

  // facade
  marker(g, Q(0, 1, v0, 1), base, rand, { outline: ow, wob: 1.2 * sc + 0.4, angle: -1.25 });
  // cornice + snow on top
  marker(g, Q(-0.02, 1.02, v0, v0 + 0.03), shade(base, -0.3), rand, { outline: ow * 0.8, wob: 0.6 });
  marker(g, Q(-0.03, 1.03, v0 - 0.022, v0 + 0.006), T.snow, rand, { outline: ow * 0.7, wob: 1.6 * sc + 0.4, angle: 0.2 });
  // string lights along the cornice
  const nb = Math.max(3, Math.round(14 * (sb - sa) * 4));
  for (let i = 0; i <= nb; i++) {
    const u = i / nb;
    const [x, y] = wallPt(lerp(sa, sb, u), v0 + 0.045 + Math.sin(u * Math.PI * 3) * 0.006, mir);
    glowDot(g, x, y, Math.max(1.3, 3.4 * sc), ['#ffd56b', '#ff5a5a', '#8fd3ff', '#9bff8a'][i % 4], night);
  }
  // upper windows
  const cols = Math.max(1, Math.round((sb - sa) * 8));
  const rows = v0 < 0.05 ? 3 : 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u0 = (c + 0.22) / cols, u1 = (c + 0.78) / cols;
      const a = v0 + 0.08 + r * 0.14, b = a + 0.1;
      if (b > 0.5) continue;
      const lit = rand() < (night ? 0.8 : 0.5);
      const P = Q(u0, u1, a, b);
      if (lit && night) {
        const [cx, cy] = wallPt(lerp(sa, sb, (u0 + u1) / 2), (a + b) / 2, mir);
        softGlow(g, cx, cy, 70 * sc, '#ffb54a', 0.35);
      }
      marker(g, P, lit ? T.window : (night ? '#1b2340' : '#c9d9e8'), rand, { outline: ow * 0.8, wob: 0.6, angle: 0.4 });
      // muntins + snowy sill
      const [m0] = Q((u0 + u1) / 2, (u0 + u1) / 2, a, a), [m1] = Q((u0 + u1) / 2, (u0 + u1) / 2, b, b);
      inkLine(g, [m0, m1], ow * 0.6, rand);
      const sill = Q(u0 - 0.04, u1 + 0.04, b - 0.004, b + 0.012);
      marker(g, sill, T.snow, rand, { outline: ow * 0.5, wob: 0.5, streak: false });
      if (!lit && !night) inkLine(g, [Q(u0, u1, a, b)[0], Q(u0, u1, a, b)[2]].map(([x, y]) => [x, y]), 1, rand, 'rgba(255,255,255,0.7)');
    }
  }
  // garland across the storefront with bows
  const gv = 0.565;
  const gPts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    gPts.push(wallPt(lerp(sa, sb, u), gv + Math.abs(Math.sin(u * Math.PI * 2)) * 0.03, mir));
  }
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = 24 * sc + 4; tracePath(g, gPts, false); g.stroke();
  g.strokeStyle = '#25643a'; g.lineWidth = 20 * sc + 2; tracePath(g, gPts, false); g.stroke();
  g.strokeStyle = '#3d8a50'; g.lineWidth = 6 * sc + 1; g.setLineDash([4 * sc + 1, 7 * sc + 2]); tracePath(g, gPts, false); g.stroke();
  g.restore();
  gPts.forEach(([x, y], i) => { if (i % 2 === 0) glowDot(g, x + (rand() - 0.5) * 6 * sc, y + (rand() - 0.5) * 8 * sc, Math.max(1.2, 3.2 * sc), i % 4 ? '#ffd56b' : '#ff6b6b', night); });
  for (const u of [0.02, 0.5, 0.98]) {
    const [x, y] = wallPt(lerp(sa, sb, u), gv + 0.005, mir);
    bow(g, x, y, 0.75 * sc + 0.08, rand);
  }
  // awning (striped)
  const stripes = Math.max(3, Math.round((sb - sa) * 22));
  for (let i = 0; i < stripes; i++) {
    marker(g, Q(i / stripes - 0.01, (i + 1) / stripes + 0.01, 0.6, 0.66), shop.awn[i % 2], rand,
      { outline: ow * 0.6, wob: 0.5, angle: 1.2 });
  }
  marker(g, Q(-0.02, 1.02, 0.595, 0.607), T.snow, rand, { outline: ow * 0.6, wob: 1, streak: false });
  // shop window (glowing display)
  const win = Q(0.06, 0.6, 0.68, 0.93);
  if (night) {
    const [cx, cy] = wallPt(lerp(sa, sb, 0.33), 0.8, mir);
    softGlow(g, cx, cy, 160 * sc, '#ffb44a', 0.45);
  }
  marker(g, win, night ? '#ffc961' : '#f3dfb4', rand, { outline: ow, wob: 0.8, angle: 0.5 });
  // goods in the window
  for (let k = 0; k < 4; k++) {
    const u = 0.12 + k * 0.12, h = 0.04 + rand() * 0.04;
    marker(g, Q(u, u + 0.09, 0.93 - h, 0.925), ['#c62f36', '#2f6b4a', '#2d3f66', '#e0a530'][k % 4], rand,
      { outline: ow * 0.6, wob: 0.4, streak: false });
  }
  inkLine(g, [wallPt(lerp(sa, sb, 0.33), 0.68, mir), wallPt(lerp(sa, sb, 0.33), 0.93, mir)], ow * 0.8, rand);
  // door with a wreath
  marker(g, Q(0.68, 0.9, 0.65, 1.0), shade(base, -0.35), rand, { outline: ow, wob: 0.6, angle: -1.4 });
  marker(g, Q(0.71, 0.87, 0.67, 0.75), night ? T.window : '#e9dcb8', rand, { outline: ow * 0.6, wob: 0.4, streak: false });
  const [wx, wy] = wallPt(lerp(sa, sb, 0.79), 0.8, mir);
  wreath(g, wx, wy, 16 * sc + 2, rand, night);
  // red stocking under the garland
  if (sc > 0.45) {
    const [sx, sy] = wallPt(lerp(sa, sb, 0.62), 0.59, mir);
    const k = sc;
    marker(g, [[sx - 7 * k, sy], [sx + 7 * k, sy], [sx + 8 * k, sy + 34 * k], [sx + (mir ? -20 : 20) * k, sy + 40 * k], [sx + (mir ? -20 : 20) * k, sy + 50 * k], [sx - 8 * k, sy + 48 * k]],
      '#c62f36', rand, { outline: 2.2, wob: 0.8 });
    marker(g, [[sx - 9 * k, sy - 4 * k], [sx + 9 * k, sy - 4 * k], [sx + 9 * k, sy + 8 * k], [sx - 9 * k, sy + 8 * k]], '#f7f3ea', rand, { outline: 2, wob: 0.6, streak: false });
  }
  // snow at the foot of the wall
  marker(g, Q(-0.02, 1.02, 0.975, 1.012), T.snow, rand, { outline: ow * 0.6, wob: 2 * sc, streak: false });

  // hanging blade sign, facing the viewer
  if (shop.sign) {
    const [bx, by] = wallPt(lerp(sa, sb, 0.97), shop.sv || 0.4, mir);
    const dir = mir ? -1 : 1;
    const len = 80 * sc + 14;
    inkLine(g, [[bx, by], [bx + dir * len, by]], 4 * sc + 1, rand);
    inkLine(g, [[bx, by + 18 * sc], [bx + dir * len * 0.45, by]], 2.5 * sc + 0.6, rand);
    const sw = 104 * sc + 24, sh = 50 * sc + 12;
    const sx = bx + dir * (len * 0.55), sy = by + 8 * sc;
    inkLine(g, [[sx - sw * 0.38, by], [sx - sw * 0.38, sy]], 1.6, rand);
    inkLine(g, [[sx + sw * 0.38, by], [sx + sw * 0.38, sy]], 1.6, rand);
    const plate = [[sx - sw / 2, sy], [sx + sw / 2, sy], [sx + sw / 2, sy + sh], [sx - sw / 2, sy + sh]];
    marker(g, plate, '#2a1b16', rand, { outline: 2.5, wob: 0.8, angle: 0.1 });
    marker(g, [[sx - sw / 2 + 5, sy + 5], [sx + sw / 2 - 5, sy + 5], [sx + sw / 2 - 5, sy + sh - 5], [sx - sw / 2 + 5, sy + sh - 5]],
      night ? '#e9c77a' : '#f0d58e', rand, { outline: 1.5, wob: 0.5, angle: 0.2 });
    g.fillStyle = '#3a1b14';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = sh * 0.5;
    g.font = `${fs}px ${MARKER}`;
    while (g.measureText(shop.sign).width > sw - 16 && fs > 6) { fs -= 1; g.font = `${fs}px ${MARKER}`; }
    g.fillText(shop.sign, sx, sy + sh / 2 + 1);
    marker(g, [[sx - sw / 2 - 2, sy - 6 * sc], [sx + sw / 2 + 2, sy - 6 * sc], [sx + sw / 2, sy + 3], [sx - sw / 2, sy + 3]], T.snow, rand, { outline: 1.5, wob: 1, streak: false });
  }
}

function drawLamp(g, s, mir, T, rand) {
  const [x, y] = curbPt(s, mir);
  const sc = 1 - s;
  const h = 640 * sc;
  const ow = Math.max(1.2, 3.4 * sc);
  const top = y - h;
  if (T.night) {
    softGlow(g, x, top + 30 * sc, 210 * sc, '#ffcf7a', 0.5);
    g.save(); g.translate(x, y); g.scale(1, 0.3); softGlow(g, 0, 0, 170 * sc, '#ffb85a', 0.35); g.restore();
  }
  // post
  marker(g, [[x - 7 * sc, top + 50 * sc], [x + 7 * sc, top + 50 * sc], [x + 9 * sc, y], [x - 9 * sc, y]], '#1f1c24', rand, { outline: ow * 0.6, wob: 0.5, streak: false });
  marker(g, [[x - 20 * sc, y - 26 * sc], [x + 20 * sc, y - 26 * sc], [x + 22 * sc, y + 4 * sc], [x - 22 * sc, y + 4 * sc]], '#1f1c24', rand, { outline: ow * 0.6, wob: 0.6, streak: false });
  // lantern
  marker(g, [[x - 24 * sc, top + 52 * sc], [x + 24 * sc, top + 52 * sc], [x + 18 * sc, top - 8 * sc], [x - 18 * sc, top - 8 * sc]], T.night ? '#ffe39a' : '#f7eccc', rand, { outline: ow, wob: 0.6, angle: 0.4 });
  inkLine(g, [[x, top - 8 * sc], [x, top + 52 * sc]], ow * 0.7, rand);
  marker(g, [[x - 32 * sc, top - 6 * sc], [x, top - 36 * sc], [x + 32 * sc, top - 6 * sc]], '#1f1c24', rand, { outline: ow * 0.7, wob: 0.6, streak: false });
  marker(g, ellipsePts(x, top - 24 * sc, 24 * sc, 9 * sc, 12), T.snow, rand, { outline: ow * 0.5, wob: 1 * sc, streak: false });
  // wreath + bow on the post
  wreath(g, x, top + 140 * sc, 24 * sc, rand, T.night);
  // spiral ribbon down the post
  g.save(); g.strokeStyle = '#d4232f'; g.lineWidth = 5 * sc; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    const yy = top + 200 * sc + k * 60 * sc;
    if (yy > y - 40 * sc) break;
    g.beginPath(); g.moveTo(x - 9 * sc, yy); g.lineTo(x + 9 * sc, yy + 22 * sc); g.stroke();
  }
  g.restore();
}

function drawPerson(g, x, y, h, coat, hat, rand) {
  const s = h / 100;
  marker(g, [[x - 14 * s, y - 62 * s], [x + 14 * s, y - 62 * s], [x + 18 * s, y - 18 * s], [x - 18 * s, y - 18 * s]], coat, rand, { outline: 1.4, wob: 0.5 });
  marker(g, [[x - 11 * s, y - 18 * s], [x - 2 * s, y - 18 * s], [x - 3 * s, y], [x - 11 * s, y]], '#2a2833', rand, { outline: 1.2, wob: 0.3, streak: false });
  marker(g, [[x + 2 * s, y - 18 * s], [x + 11 * s, y - 18 * s], [x + 11 * s, y], [x + 3 * s, y]], '#2a2833', rand, { outline: 1.2, wob: 0.3, streak: false });
  marker(g, ellipsePts(x, y - 73 * s, 10 * s, 11 * s, 12), '#e8c2a0', rand, { outline: 1.2, wob: 0.3, streak: false });
  marker(g, [[x - 11 * s, y - 76 * s], [x + 11 * s, y - 76 * s], [x + 3 * s, y - 96 * s]], hat, rand, { outline: 1.2, wob: 0.3, streak: false });
  penDot(g, x + 3 * s, y - 96 * s, 3 * s);
}

/* ------------------------------ layer: sky ------------------------- */
export function paintSky(T) {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(7);
  const gr = g.createLinearGradient(0, 0, 0, VP.y + 120);
  gr.addColorStop(0, T.skyTop); gr.addColorStop(0.6, T.skyMid); gr.addColorStop(1, T.skyLow);
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  // broad horizontal marker strokes across the sky
  g.save(); g.lineCap = 'round';
  for (let y = 20; y < VP.y + 80; y += 26 + rand() * 14) {
    const col = y < 300 ? T.skyTop : y < 560 ? T.skyMid : T.skyLow;
    g.strokeStyle = rgba(rand() < 0.6 ? shade(col, -0.12) : shade(col, 0.1), 0.25 + rand() * 0.2);
    g.lineWidth = 18 + rand() * 18;
    g.beginPath(); g.moveTo(-20 + rand() * 60, y); g.lineTo(CW + 20 - rand() * 60, y + (rand() - 0.5) * 16); g.stroke();
  }
  g.restore();
  if (!T.night) {
    // soft snow clouds
    for (let i = 0; i < 7; i++) {
      const cx = rand() * CW, cy = 80 + rand() * 360, w = 140 + rand() * 160;
      marker(g, ellipsePts(cx, cy, w, 36 + rand() * 20, 22), '#eef2f7', rand, { outline: 0, wob: 6, angle: 0.05 });
    }
  } else {
    // stars (the holo shader makes some of them glint)
    for (let i = 0; i < 90; i++) {
      const x = rand() * CW, y = rand() * 520;
      penDot(g, x, y, 0.8 + rand() * 1.6, `rgba(255,246,220,${0.5 + rand() * 0.5})`);
    }
  }
  // distant snowy hills
  g.save();
  const hill = [];
  for (let x = -20; x <= CW + 20; x += 24) hill.push([x, VP.y - 140 - Math.sin(x * 0.006 + 0.5) * 50 - Math.sin(x * 0.019) * 18]);
  hill.push([CW + 20, CH], [-20, CH]);
  marker(g, hill, T.hill, rand, { outline: 2.5, wob: 2, angle: -0.3 });
  const caps = [];
  for (let x = -20; x <= CW + 20; x += 24) caps.push([x, VP.y - 138 - Math.sin(x * 0.006 + 0.5) * 50 - Math.sin(x * 0.019) * 18]);
  g.strokeStyle = T.hillSnow; g.lineWidth = 9; g.lineCap = 'round';
  tracePath(g, caps, false); g.stroke();
  g.restore();
  // a church tower far behind the tree
  const ch = T.night ? '#2a3160' : '#a9b4ca';
  marker(g, [[470, VP.y - 330], [554, VP.y - 330], [560, VP.y + 40], [464, VP.y + 40]], ch, rand, { outline: 2.2, wob: 1 });
  marker(g, [[462, VP.y - 330], [512, VP.y - 450], [562, VP.y - 330]], shade(ch, -0.15), rand, { outline: 2.2, wob: 1 });
  marker(g, ellipsePts(512, VP.y - 280, 16, 16, 14), T.night ? '#ffd27a' : '#f2f0e8', rand, { outline: 2, wob: 0.5, streak: false });
  // far buildings by the square
  for (const mir of [false, true]) {
    let x = 330;
    while (x < 470) {
      const w = 22 + rand() * 20, h = 70 + rand() * 60;
      const X = mir ? CW - x - w : x;
      const col = T.night ? mixHex('#3b3f6e', '#5a3d5a', rand()) : mixHex('#b9a8a0', '#a9b7c9', rand());
      marker(g, [[X, VP.y + 60 - h], [X + w, VP.y + 60 - h], [X + w, VP.y + 70], [X, VP.y + 70]], col, rand, { outline: 1.6, wob: 0.6 });
      marker(g, [[X - 2, VP.y + 60 - h - 6], [X + w + 2, VP.y + 60 - h - 6], [X + w + 2, VP.y + 60 - h + 2], [X - 2, VP.y + 60 - h + 2]], T.snow, rand, { outline: 1, wob: 0.6, streak: false });
      for (let k = 0; k < 3; k++) if (rand() < 0.7) {
        const wx = X + 4 + rand() * (w - 10), wy = VP.y + 66 - h + 10 + rand() * (h - 30);
        g.fillStyle = T.night ? '#ffd27a' : '#e6e1d0'; g.fillRect(wx, wy, 5, 7);
      }
      x += w + 2;
    }
  }
  // snowy square at the end of the street
  marker(g, [[0, VP.y + 50], [CW, VP.y + 50], [CW, CH], [0, CH]], T.snow, rand, { outline: 0, wob: 2, angle: 0.08 });
  if (T.night) { g.save(); g.translate(512, VP.y + 110); g.scale(1, 0.35); softGlow(g, 0, 0, 300, '#ffb85a', 0.4); g.restore(); }
  // painted snowflakes over the sky
  for (let i = 0; i < 160; i++) {
    const x = rand() * CW, y = rand() * (VP.y + 40);
    penDot(g, x, y, 1.2 + rand() * 2.6, T.flake);
  }
  return c;
}

/* ------------------------------ layer: the tree -------------------- */
export function paintTree(T) {
  const c = mkCanvas(), g = c.getContext('2d');
  const mc = mkCanvas(), m = mc.getContext('2d');      // r: foil  g: contour  b: bulbs
  m.globalCompositeOperation = 'lighter';
  const rand = rng(1225);
  const night = T.night;
  const cx = 512, base = 880, top = 262, H = base - top, W = 470;

  if (night) {
    softGlow(g, cx, base - H * 0.45, 380, '#ffb24a', 0.14);
  }
  // snow mound
  marker(g, ellipsePts(cx, base + 6, W * 0.62, 34, 26), T.snow, rand, { outline: 3, wob: 3, angle: 0.1, mask: { ctx: m, line: 'rgb(0,120,0)', lw: 3 } });
  // tiers, bottom to top
  const tiers = 6;
  const tierInfo = [];
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const yb = base - 18 - t0 * H * 0.78;
    const w = W * (1 - t0 * 0.78);
    const tip = yb - H * (0.34 - t0 * 0.03);
    tierInfo.push({ yb, w, tip });
  }
  const green = night ? '#1f5236' : '#2c7347';
  tierInfo.forEach(({ yb, w, tip }, i) => {
    // scalloped bottom edge = branch tips
    const P = [[cx, tip]];
    const n = 7 + (5 - i);
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const x = cx + w / 2 - u * w;
      const y = yb + (k % 2 ? 18 : 2) * (1 - i * 0.08) - Math.sin(u * Math.PI) * 10;
      P.push([x, y]);
    }
    marker(g, [P[0], [cx + w / 2, yb], ...P.slice(1), [cx - w / 2, yb]], green, rand,
      { outline: 4, wob: 2.4, angle: -1.3, mask: { ctx: m, line: 'rgb(0,255,0)', lw: 3.5 } });
    // needle strokes
    g.save(); g.lineCap = 'round';
    for (let k = 0; k < 90 - i * 10; k++) {
      const u = rand(), v = rand();
      const yy = lerp(tip + 20, yb, v);
      const half = (yy - tip) / (yb - tip) * w / 2;
      const x = cx + (u - 0.5) * 2 * half * 0.9;
      g.strokeStyle = rand() < 0.5 ? 'rgba(90,170,110,0.55)' : 'rgba(10,40,25,0.45)';
      g.lineWidth = 2 + rand() * 2;
      const dir = x < cx ? -1 : 1;
      g.beginPath(); g.moveTo(x, yy); g.lineTo(x + dir * (6 + rand() * 8), yy + 6 + rand() * 6); g.stroke();
    }
    g.restore();
    // heavy snow along the branch tips
    for (let k = 0; k < n; k += 1) {
      const u = (k + 0.5) / n;
      const x = cx + w / 2 - u * w;
      const y = yb - 6 + Math.sin(u * Math.PI) * -8;
      marker(g, ellipsePts(x, y, w / n * 0.55, 9 - i * 0.6, 12, (rand() - 0.5) * 0.3), T.snow, rand,
        { outline: 2.4, wob: 1.6, streak: false, mask: { ctx: m, line: 'rgb(0,90,0)', lw: 2 } });
      g.strokeStyle = rgba(T.snowShade, 0.8); g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 10, y + 6); g.lineTo(x + 8, y + 7); g.stroke();
    }
  });

  // red-and-white ribbon swags
  for (let i = 0; i < 5; i++) {
    const t0 = (i + 0.55) / 6;
    const yb = base - 40 - t0 * H * 0.8;
    const w = W * (1 - t0 * 0.8) * 0.92;
    const P = [];
    for (let k = 0; k <= 30; k++) {
      const u = k / 30;
      P.push([cx - w / 2 + u * w, yb - 30 + u * 46 + Math.sin(u * Math.PI) * 18 * (i % 2 ? 1 : -0.4)]);
    }
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = INK; g.lineWidth = 15; tracePath(g, P, false); g.stroke();
    g.strokeStyle = '#d42330'; g.lineWidth = 11; tracePath(g, P, false); g.stroke();
    g.strokeStyle = '#fbf4ea'; g.lineWidth = 11; g.setLineDash([7, 9]); tracePath(g, P, false); g.stroke();
    g.restore();
    m.save(); m.strokeStyle = 'rgb(0,140,0)'; m.lineWidth = 3; tracePath(m, P, false); m.stroke(); m.restore();
  }
  // light strings
  for (let i = 0; i < 6; i++) {
    const t0 = (i + 0.2) / 6.3;
    const yb = base - 30 - t0 * H * 0.82;
    const w = W * (1 - t0 * 0.8) * 0.88;
    for (let k = 0; k <= 9; k++) {
      const u = k / 9;
      const x = cx - w / 2 + u * w;
      const y = yb + 10 - u * 26 + Math.sin(u * Math.PI) * 14;
      const col = ['#ffe28a', '#fff4d0', '#ff8a5a', '#ffd36b', '#9fe0ff'][(k + i) % 5];
      glowDot(g, x, y, 4.6, col, night);
      m.fillStyle = 'rgb(0,0,255)'; m.beginPath(); m.arc(x, y, 7, 0, Math.PI * 2); m.fill();
    }
  }
  // ornaments
  const ornCols = ['#d4232f', '#e0a530', '#d4232f', '#c9c9d6', '#1f6fb5'];
  for (let i = 0; i < 34; i++) {
    const v = Math.sqrt(rand());
    const y = lerp(top + 70, base - 50, v);
    const half = (y - top) / H * W / 2 * 0.86;
    const x = cx + (rand() - 0.5) * 2 * half;
    const r = 8 + rand() * 7;
    const col = ornCols[i % ornCols.length];
    inkLine(g, [[x, y - r - 9], [x, y - r]], 1.5, rand);
    marker(g, ellipsePts(x, y, r, r, 14), col, rand, { outline: 2.4, wob: 0.6, angle: 0.8, mask: { ctx: m, fill: 'rgb(170,0,0)' } });
    penDot(g, x - r * 0.35, y - r * 0.35, r * 0.28);
  }
  // big red bows
  for (const [bx, by, s] of [[cx - 92, base - 150, 1.2], [cx + 110, base - 230, 1.1], [cx - 40, base - 330, 1.0], [cx + 52, base - 420, 0.85], [cx - 120, base - 60, 1.1]]) {
    bow(g, bx, by, s, rand, '#cf1f2b', { ctx: m, line: 'rgb(0,200,0)', lw: 2.5 });
  }
  // gold star on top (foil)
  if (night) softGlow(g, cx, top - 6, 90, '#ffd98a', 0.22);
  marker(g, starPts(cx, top - 6, 46, 19), '#e9b941', rand, { outline: 4, wob: 1, angle: 0.6, mask: { ctx: m, fill: 'rgb(255,0,0)', line: 'rgb(0,255,0)', lw: 3 } });
  marker(g, starPts(cx, top - 6, 22, 9), '#fff0b2', rand, { outline: 0, wob: 0.6, streak: false });
  // presents under the tree
  const gifts = [[cx - 150, 40, '#c62f36', '#f2d27a'], [cx - 100, 30, '#2f6b4a', '#f4eee2'], [cx + 105, 36, '#2d3f66', '#e9b941'], [cx + 152, 28, '#e0a530', '#c62f36'], [cx + 30, 26, '#7a3f8c', '#f4eee2']];
  for (const [gx, s, col, rib] of gifts) {
    const y = base + 18;
    marker(g, [[gx - s, y - s * 1.4], [gx + s, y - s * 1.4], [gx + s, y], [gx - s, y]], col, rand, { outline: 3, wob: 1, mask: { ctx: m, line: 'rgb(0,160,0)', lw: 2.5 } });
    marker(g, [[gx - 5, y - s * 1.4], [gx + 5, y - s * 1.4], [gx + 5, y], [gx - 5, y]], rib, rand, { outline: 1.6, wob: 0.4, streak: false, mask: { ctx: m, fill: 'rgb(120,0,0)' } });
    bow(g, gx, y - s * 1.4 - 2, 0.55, rand, rib === '#f4eee2' ? '#d4232f' : rib);
  }
  return { color: c, mask: mc };
}

/* ------------------------------ layer: far street ------------------ */
export function paintFarStreet(T) {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(31);
  // the road, from the bottom of the card to the square
  const road = [curbPt(0.82, false), curbPt(0.82, true), curbPt(0, true), curbPt(0, false)];
  marker(g, road, T.road, rand, { outline: 0, wob: 1, angle: -1.5 });
  // cobbles in perspective
  g.save(); tracePath(g, road); g.clip();
  for (let r = 0; r < 34; r++) {
    const s = 0.8 * Math.pow(r / 34, 0.8);
    const [xl, y] = curbPt(s, false), [xr] = curbPt(s, true);
    const sc = 1 - s;
    const n = Math.round((xr - xl) / (30 * sc + 4));
    for (let k = 0; k < n; k++) {
      const x = lerp(xl, xr, (k + (r % 2) * 0.5) / n);
      g.strokeStyle = rgba(shade(T.road, -0.3), 0.55);
      g.lineWidth = 1.5 * sc + 0.6;
      g.beginPath(); g.ellipse(x, y, 13 * sc + 2, 5 * sc + 1, 0, 0, Math.PI * 2); g.stroke();
    }
  }
  // snow dust and two wheel/foot tracks
  for (let i = 0; i < 260; i++) {
    const s = rand() * 0.8, sc = 1 - s;
    const [xl, y] = curbPt(s, false), [xr] = curbPt(s, true);
    const x = lerp(xl, xr, rand());
    g.strokeStyle = rgba(T.snow, 0.35 + rand() * 0.4); g.lineWidth = 6 * sc + 1; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 40 * sc, y + (rand() - 0.5) * 4); g.stroke();
  }
  if (T.night) {
    for (const s of [0.18, 0.5, 0.67]) for (const mir of [false, true]) {
      const [x, y] = curbPt(s, mir); g.save(); g.translate(x + (mir ? -60 : 60) * (1 - s), y); g.scale(1, 0.32);
      softGlow(g, 0, 0, 220 * (1 - s), '#ffb85a', 0.3); g.restore();
    }
  }
  g.restore();
  // sidewalks and curb snowbanks (far part)
  for (const mir of [false, true]) {
    const walk = [wallPt(0.42, 1, mir), wallPt(0.74, 1, mir), curbPt(0.82, mir), curbPt(0.42, mir)];
    marker(g, walk, T.snow, rand, { outline: 0, wob: 1.2, angle: 0.15 });
    const bank = [];
    for (let i = 0; i <= 20; i++) { const s = lerp(0.4, 0.8, i / 20); const [x, y] = curbPt(s, mir); bank.push([x, y - (8 + rand() * 6) * (1 - s)]); }
    for (let i = 20; i >= 0; i--) { const s = lerp(0.4, 0.8, i / 20); const [x, y] = curbPt(s, mir); bank.push([x + (mir ? 14 : -14) * (1 - s), y + 6 * (1 - s)]); }
    marker(g, bank, T.snow, rand, { outline: 2, wob: 1.4, streak: false });
  }
  // far shops (drawn far → near so nearer ones overlap)
  for (const side of ['left', 'right']) {
    const mir = side === 'right';
    const shops = SHOPS[side].slice(2).reverse();
    for (const shop of shops) drawShop(g, shop, mir, T, rand);
  }
  // people strolling towards the tree
  drawPerson(g, 470, 952, 64, '#c62f36', '#c62f36', rand);
  drawPerson(g, 494, 958, 70, '#2b2f45', '#d4232f', rand);
  drawPerson(g, 566, 930, 52, '#c62f36', '#f4eee2', rand);
  drawPerson(g, 548, 1000, 82, '#3a4f6b', '#c62f36', rand);
  // far lamps
  for (const mir of [false, true]) { drawLamp(g, 0.66, mir, T, rand); drawLamp(g, 0.52, mir, T, rand); }
  return c;
}

/* ------------------------------ layer: near street ----------------- */
export function paintNearStreet(T) {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(57);
  for (const mir of [false, true]) {
    // sidewalk
    const walk = [wallPt(0, 1, mir), wallPt(0.44, 1, mir), curbPt(0.44, mir), curbPt(0, mir), [mir ? CW : 0, CH], [mir ? CW : 0, WALL.bot]];
    marker(g, walk, T.snow, rand, { outline: 0, wob: 1.2, angle: 0.12 });
    // curb snowbank
    const bank = [];
    for (let i = 0; i <= 24; i++) { const s = lerp(-0.02, 0.44, i / 24); const [x, y] = curbPt(s, mir); bank.push([x, y - (16 + rand() * 12) * (1 - s)]); }
    for (let i = 24; i >= 0; i--) { const s = lerp(-0.02, 0.44, i / 24); const [x, y] = curbPt(s, mir); bank.push([x + (mir ? 26 : -26) * (1 - s), y + 10 * (1 - s)]); }
    marker(g, bank, T.snow, rand, { outline: 3, wob: 2.4, streak: false });
    for (let i = 0; i < 10; i++) {
      const s = rand() * 0.4; const [x, y] = curbPt(s, mir);
      g.strokeStyle = rgba(T.snowShade, 0.9); g.lineWidth = 4 * (1 - s); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 10, y + 2); g.lineTo(x + 12, y + 4); g.stroke();
    }
    const shops = SHOPS[mir ? 'right' : 'left'].slice(0, 2).reverse();
    for (const shop of shops) drawShop(g, shop, mir, T, rand);
    drawLamp(g, 0.13, mir, T, rand);
  }
  return c;
}

/* ------------------------------ layer: foreground ------------------ */
export function paintForeground(T) {
  const c = mkCanvas(), g = c.getContext('2d'), rand = rng(77);
  // snowbanks in both corners
  for (const mir of [false, true]) {
    const P = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const x = u * 400;
      const y = CH - 60 - Math.sin(u * Math.PI) * 120 - (1 - u) * 90 + Math.sin(u * 17) * 8;
      P.push([mir ? CW - x : x, y]);
    }
    P.push([mir ? CW - 400 : 400, CH], [mir ? CW : 0, CH]);
    marker(g, P, T.snow, rand, { outline: 3.5, wob: 3, angle: 0.25 });
    for (let i = 0; i < 9; i++) {
      const x = 40 + rand() * 300, y = CH - 70 - rand() * 120;
      g.strokeStyle = rgba(T.snowShade, 0.8); g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(mir ? CW - x : x, y); g.lineTo(mir ? CW - x - 30 : x + 30, y + 6); g.stroke();
    }
  }
  // snowman (left)
  const sx = 196, sb = CH - 128;
  marker(g, ellipsePts(sx, sb - 70, 82, 76, 26), T.snow, rand, { outline: 4, wob: 2, angle: 0.3 });
  marker(g, ellipsePts(sx, sb - 188, 62, 58, 24), T.snow, rand, { outline: 4, wob: 2, angle: 0.3 });
  marker(g, ellipsePts(sx, sb - 282, 46, 44, 22), T.snow, rand, { outline: 4, wob: 1.6, angle: 0.3 });
  // beanie
  marker(g, [[sx - 46, sb - 300], [sx + 46, sb - 300], [sx + 38, sb - 346], [sx, sb - 362], [sx - 38, sb - 346]], '#c62f36', rand, { outline: 3.5, wob: 1.2 });
  marker(g, [[sx - 50, sb - 312], [sx + 50, sb - 312], [sx + 50, sb - 296], [sx - 50, sb - 296]], '#f4eee2', rand, { outline: 3, wob: 1, streak: false });
  marker(g, ellipsePts(sx + 4, sb - 368, 13, 13, 12), '#f4eee2', rand, { outline: 3, wob: 1, streak: false });
  // face
  for (const dx of [-16, 16]) marker(g, ellipsePts(sx + dx, sb - 284, 5, 6, 8), INK, rand, { outline: 0, wob: 0.3, streak: false });
  marker(g, [[sx - 2, sb - 270], [sx + 40, sb - 260], [sx - 2, sb - 258]], '#ef7d22', rand, { outline: 2.4, wob: 0.6 });
  for (let i = -2; i <= 2; i++) penDot(g, sx + i * 9, sb - 244 + Math.abs(i) * -3, 3, INK);
  // plaid scarf
  const scarf = [[sx - 60, sb - 236], [sx + 60, sb - 236], [sx + 58, sb - 214], [sx - 58, sb - 214]];
  marker(g, scarf, '#b8242d', rand, { outline: 3, wob: 1 });
  marker(g, [[sx + 18, sb - 224], [sx + 44, sb - 222], [sx + 50, sb - 150], [sx + 26, sb - 152]], '#b8242d', rand, { outline: 3, wob: 1 });
  g.save(); g.strokeStyle = 'rgba(40,20,20,0.55)'; g.lineWidth = 3;
  for (let x = sx - 52; x < sx + 60; x += 16) { g.beginPath(); g.moveTo(x, sb - 236); g.lineTo(x, sb - 214); g.stroke(); }
  g.strokeStyle = 'rgba(255,230,180,0.6)'; g.beginPath(); g.moveTo(sx - 58, sb - 225); g.lineTo(sx + 58, sb - 225); g.stroke();
  g.restore();
  // buttons + arms
  for (const yy of [-196, -168, -90]) marker(g, ellipsePts(sx, sb + yy, 6, 6, 8), INK, rand, { outline: 0, wob: 0.4, streak: false });
  inkLine(g, [[sx - 58, sb - 196], [sx - 120, sb - 244], [sx - 136, sb - 262]], 6, rand, '#5a3a22');
  inkLine(g, [[sx + 58, sb - 196], [sx + 122, sb - 230], [sx + 142, sb - 228]], 6, rand, '#5a3a22');
  // presents + little lantern (right)
  const gx = 830, gb = CH - 108;
  marker(g, [[gx - 70, gb - 90], [gx + 50, gb - 90], [gx + 50, gb], [gx - 70, gb]], '#2f6b4a', rand, { outline: 3.5, wob: 1.2 });
  marker(g, [[gx - 18, gb - 90], [gx - 4, gb - 90], [gx - 4, gb], [gx - 18, gb]], '#e9b941', rand, { outline: 2, wob: 0.5, streak: false });
  bow(g, gx - 11, gb - 92, 1.1, rand, '#e9b941');
  marker(g, [[gx + 40, gb - 60], [gx + 120, gb - 60], [gx + 120, gb + 4], [gx + 40, gb + 4]], '#c62f36', rand, { outline: 3.5, wob: 1.2 });
  marker(g, [[gx + 74, gb - 60], [gx + 86, gb - 60], [gx + 86, gb + 4], [gx + 74, gb + 4]], '#f4eee2', rand, { outline: 2, wob: 0.5, streak: false });
  bow(g, gx + 80, gb - 62, 0.9, rand, '#f4eee2');
  marker(g, [[gx - 40, gb - 150], [gx + 20, gb - 150], [gx + 20, gb - 92], [gx - 40, gb - 92]], '#7a3f8c', rand, { outline: 3, wob: 1 });
  marker(g, [[gx - 14, gb - 150], [gx - 6, gb - 150], [gx - 6, gb - 92], [gx - 14, gb - 92]], '#f4eee2', rand, { outline: 1.6, wob: 0.4, streak: false });
  // poinsettia leaves in both corners
  for (const mir of [false, true]) {
    const px = mir ? CW - 70 : 70, py = CH - 120;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - 0.4;
      const lx = px + Math.cos(a) * 34, ly = py + Math.sin(a) * 30;
      marker(g, [[px, py], [lx + Math.cos(a + 1.6) * 14, ly + Math.sin(a + 1.6) * 14], [px + Math.cos(a) * 62, py + Math.sin(a) * 54], [lx + Math.cos(a - 1.6) * 14, ly + Math.sin(a - 1.6) * 14]],
        i % 2 ? '#c8202c' : '#a8151f', rand, { outline: 2.6, wob: 1 });
    }
    for (let i = 0; i < 5; i++) glowDot(g, px + (rand() - 0.5) * 16, py + (rand() - 0.5) * 16, 4, '#f2c94c', false);
  }
  return c;
}

/* ------------------------------ layer: frame ----------------------- */
function roundRectPath(g, x, y, w, h, r, begin = true) {
  if (begin) g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function holly(g, x, y, s, rand, mask) {
  for (const a of [-0.6, 0.55, Math.PI + 0.15]) {
    const tip = [x + Math.cos(a) * 62 * s, y + Math.sin(a) * 62 * s];
    const n1 = [x + Math.cos(a - 0.35) * 32 * s, y + Math.sin(a - 0.35) * 32 * s];
    const n2 = [x + Math.cos(a + 0.35) * 32 * s, y + Math.sin(a + 0.35) * 32 * s];
    marker(g, [[x, y], n1, tip, n2], '#2a7a44', rand, { outline: 3, wob: 1.2, angle: a });
    inkLine(g, [[x, y], [lerp(x, tip[0], 0.85), lerp(y, tip[1], 0.85)]], 1.8, rand, '#174a2a');
  }
  for (const [dx, dy] of [[-6, -6], [8, -3], [0, 9]]) {
    marker(g, ellipsePts(x + dx * s, y + dy * s, 9 * s, 9 * s, 12), '#d42330', rand, { outline: 2.4, wob: 0.6, streak: false });
    penDot(g, x + dx * s - 3 * s, y + dy * s - 3 * s, 2.4 * s);
  }
  if (mask) { /* leaves are not foil */ }
}
function bell(g, x, y, s, rand, m) {
  const P = [[x - 16 * s, y + 22 * s], [x - 12 * s, y - 6 * s], [x, y - 18 * s], [x + 12 * s, y - 6 * s], [x + 16 * s, y + 22 * s]];
  marker(g, P, '#e2ae3c', rand, { outline: 3, wob: 0.8, angle: 0.6, mask: { ctx: m, fill: 'rgb(255,0,0)', line: 'rgb(0,200,0)', lw: 2 } });
  marker(g, ellipsePts(x, y + 24 * s, 5 * s, 5 * s, 10), '#8a5a14', rand, { outline: 2, wob: 0.4, streak: false });
  penDot(g, x - 6 * s, y - 2 * s, 3 * s);
}
export function paintFrame(T) {
  const c = mkCanvas(), g = c.getContext('2d');
  const mc = mkCanvas(), m = mc.getContext('2d');
  m.globalCompositeOperation = 'lighter';
  const rand = rng(404);
  const B = 46;                 // gold band width
  // gold band (ring)
  g.save();
  roundRectPath(g, 0, 0, CW, CH, CORNER);
  roundRectPath(g, B, B, CW - 2 * B, CH - 2 * B, CORNER * 0.55, false);
  g.fillStyle = '#d6a23e'; g.fill('evenodd');
  g.clip('evenodd');
  streaks(g, { x0: 0, y0: 0, x1: CW, y1: CH }, '#d6a23e', rand, { width: 14, angle: -0.8 });
  // engraved scroll pattern on the band
  g.strokeStyle = 'rgba(110,62,10,0.55)'; g.lineWidth = 2.2;
  for (let t = 0; t < 1; t += 0.014) {
    const per = 2 * (CW + CH);
    let d = t * per, x, y, nx, ny;
    if (d < CW) { x = d; y = B / 2; nx = 0; ny = 1; }
    else if ((d -= CW) < CH) { x = CW - B / 2; y = d; nx = 1; ny = 0; }
    else if ((d -= CH) < CW) { x = CW - d; y = CH - B / 2; nx = 0; ny = 1; }
    else { d -= CW; x = B / 2; y = CH - d; nx = 1; ny = 0; }
    g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 1.4); g.stroke();
  }
  g.restore();
  m.save(); roundRectPath(m, 0, 0, CW, CH, CORNER); roundRectPath(m, B, B, CW - 2 * B, CH - 2 * B, CORNER * 0.55, false);
  m.fillStyle = 'rgb(255,0,0)'; m.fill('evenodd'); m.restore();
  // ink edges of the band
  g.save(); g.strokeStyle = INK; g.lineWidth = 4;
  roundRectPath(g, 3, 3, CW - 6, CH - 6, CORNER); g.stroke();
  g.lineWidth = 3.5; roundRectPath(g, B, B, CW - 2 * B, CH - 2 * B, CORNER * 0.55); g.stroke();
  // inner red line with pearls
  g.strokeStyle = '#b81f2a'; g.lineWidth = 9;
  roundRectPath(g, B + 9, B + 9, CW - 2 * B - 18, CH - 2 * B - 18, CORNER * 0.45); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 2;
  roundRectPath(g, B + 14, B + 14, CW - 2 * B - 28, CH - 2 * B - 28, CORNER * 0.4); g.stroke();
  g.restore();
  for (let i = 0; i < 40; i++) {
    const u = i / 40;
    penDot(g, lerp(B + 30, CW - B - 30, u), B + 9, 2.6);
    penDot(g, lerp(B + 30, CW - B - 30, u), CH - B - 9, 2.6);
  }
  for (let i = 0; i < 56; i++) {
    const u = i / 56;
    penDot(g, B + 9, lerp(B + 30, CH - B - 30, u), 2.6);
    penDot(g, CW - B - 9, lerp(B + 30, CH - B - 30, u), 2.6);
  }
  // corners: holly + bells
  for (const [x, y, sx, sy] of [[B + 8, B + 8, 1, 1], [CW - B - 8, B + 8, -1, 1], [B + 8, CH - B - 8, 1, -1], [CW - B - 8, CH - B - 8, -1, -1]]) {
    holly(g, x + sx * 14, y + sy * 14, 1.05, rand);
    bell(g, x + sx * 52, y + sy * 46, 0.9, rand, m);
  }
  // top crest: medallion with a star
  marker(g, ellipsePts(CW / 2, B - 2, 46, 40, 26), '#d6a23e', rand, { outline: 4, wob: 1, angle: 0.4, mask: { ctx: m, fill: 'rgb(255,0,0)', line: 'rgb(0,255,0)', lw: 3 } });
  marker(g, ellipsePts(CW / 2, B - 2, 32, 27, 22), '#9e1b25', rand, { outline: 2.5, wob: 0.6 });
  marker(g, starPts(CW / 2, B, 20, 8), '#f6dc8a', rand, { outline: 2.4, wob: 0.4, mask: { ctx: m, fill: 'rgb(255,0,0)' } });
  // side diamonds
  for (const y of [CH * 0.33, CH * 0.62]) for (const x of [B / 2, CW - B / 2]) {
    marker(g, [[x, y - 22], [x + 14, y], [x, y + 22], [x - 14, y]], '#b81f2a', rand, { outline: 2.6, wob: 0.5 });
    penDot(g, x, y, 3.5);
  }
  // bottom banner ribbon
  const by = CH - B - 60, bw = 560, bh = 74, bx = CW / 2;
  for (const s of [-1, 1]) {
    marker(g, [[bx + s * (bw / 2 - 30), by + 16], [bx + s * (bw / 2 + 60), by + 16], [bx + s * (bw / 2 + 36), by + bh / 2 + 22], [bx + s * (bw / 2 + 60), by + bh + 28], [bx + s * (bw / 2 - 30), by + bh + 28]], '#8f1620', rand, { outline: 3.5, wob: 1 });
  }
  marker(g, [[bx - bw / 2, by], [bx + bw / 2, by], [bx + bw / 2 - 6, by + bh], [bx - bw / 2 + 6, by + bh]], '#c22330', rand, { outline: 4, wob: 1.2, angle: -0.2 });
  g.save();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `66px ${SCRIPT}`;
  g.lineWidth = 7; g.strokeStyle = '#5b0d14'; g.lineJoin = 'round';
  g.strokeText('Merry Christmas', bx, by + bh / 2 + 4);
  g.fillStyle = '#f6d983';
  g.fillText('Merry Christmas', bx, by + bh / 2 + 4);
  g.restore();
  m.save(); m.textAlign = 'center'; m.textBaseline = 'middle'; m.font = `66px ${SCRIPT}`;
  m.fillStyle = 'rgb(200,0,0)'; m.fillText('Merry Christmas', bx, by + bh / 2 + 4); m.restore();
  return { color: c, mask: mc };
}

/* ------------------------------ falling snow over the cover ------- */
export class CoverSnow {
  constructor() {
    this.w = 512; this.h = Math.round(512 * CH / CW);
    this.canvas = mkCanvas(this.w, this.h);
    this.g = this.canvas.getContext('2d');
    const rand = rng(3);
    this.flakes = Array.from({ length: 150 }, () => ({
      x: rand() * this.w, y: rand() * this.h, r: 0.7 + rand() * 2.2, s: 10 + rand() * 26, p: rand() * 10,
    }));
  }
  update(dt, t) {
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    for (const f of this.flakes) {
      f.y += f.s * dt * (0.6 + f.r * 0.3);
      f.x += Math.sin(t * 0.8 + f.p) * 6 * dt;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      g.globalAlpha = 0.55 + f.r * 0.15;
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
}

/* =================================================================
 *  INSIDE PAGES
 * ================================================================= */
function paperPage(g, w, h, cols, T, seed) {
  const rand = rng(seed);
  const gr = g.createRadialGradient(w / 2, h * 0.45, 40, w / 2, h / 2, h * 0.8);
  gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = rgba(rand() < 0.5 ? shade(cols[0], -0.12) : shade(cols[0], 0.1), 0.12);
    g.lineWidth = 30 + rand() * 30;
    const y = rand() * h;
    g.beginPath(); g.moveTo(-30, y); g.lineTo(w + 30, y + (rand() - 0.5) * 120); g.stroke();
  }
  g.restore();
  // marker frame
  g.save();
  g.strokeStyle = '#d6a23e'; g.lineWidth = 12;
  roundRectPath(g, 30, 30, w - 60, h - 60, 30); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 2.5;
  roundRectPath(g, 24, 24, w - 48, h - 48, 34); g.stroke();
  roundRectPath(g, 36, 36, w - 72, h - 72, 26); g.stroke();
  g.restore();
  for (let i = 0; i < 28; i++) penDot(g, lerp(70, w - 70, i / 27), 30, 2.4, T.night ? '#fff6dc' : '#b81f2a');
  for (let i = 0; i < 28; i++) penDot(g, lerp(70, w - 70, i / 27), h - 30, 2.4, T.night ? '#fff6dc' : '#b81f2a');
  return rand;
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

/** left page = inside of the front cover */
export function paintInsideLeft(T, cfg) {
  const w = CW, h = CH, c = mkCanvas(w, h), g = c.getContext('2d');
  const rand = paperPage(g, w, h, T.paperL, T, 11);
  // baubles hanging from the top
  for (const [x, len, r, col] of [[220, 150, 34, '#d4232f'], [380, 230, 44, '#e0a530'], [640, 120, 30, '#2f6b4a'], [800, 200, 40, '#d4232f']]) {
    inkLine(g, [[x, 36], [x, 36 + len]], 2.5, rand, T.night ? '#e9c77a' : '#7a5a2a');
    marker(g, [[x - 9, 36 + len - 2], [x + 9, 36 + len - 2], [x + 9, 36 + len + 12], [x - 9, 36 + len + 12]], '#d6a23e', rand, { outline: 2.2, wob: 0.4 });
    marker(g, ellipsePts(x, 36 + len + 12 + r, r, r, 22), col, rand, { outline: 3, wob: 1, angle: 0.8 });
    penDot(g, x - r * 0.35, 36 + len + 12 + r * 0.65, r * 0.18);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = T.night ? '#f2cf74' : '#b81f2a';
  g.font = `230px ${SCRIPT}`;
  g.fillText('Merry', w / 2, 610);
  g.font = `190px ${SCRIPT}`;
  g.fillText('Christmas', w / 2, 830);
  holly(g, w / 2, 990, 1.3, rand);
  g.fillStyle = T.ink;
  g.font = `italic 64px ${SERIF}`;
  g.fillText('& a Happy New Year', w / 2, 1140);
  g.font = `52px ${MARKER}`;
  g.fillStyle = T.night ? '#f2cf74' : '#2f6b4a';
  g.fillText(String(cfg.year), w / 2, 1240);
  return c;
}

/** right page = inside of the back sheet: the message */
export function paintInsideRight(T, cfg) {
  const w = CW, h = CH, c = mkCanvas(w, h), g = c.getContext('2d');
  const rand = paperPage(g, w, h, T.paperR, T, 12);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = T.night ? '#f2cf74' : '#b81f2a';
  let size = 120;
  const hello = `Dear ${cfg.to},`;
  g.font = `${size}px ${SCRIPT}`;
  while (g.measureText(hello).width > w - 200 && size > 60) { size -= 6; g.font = `${size}px ${SCRIPT}`; }
  g.fillText(hello, w / 2, 250);
  g.fillStyle = T.ink;
  let fs = 66;
  g.font = `italic ${fs}px ${SERIF}`;
  let lines = wrapText(g, cfg.message, w - 220);
  while (lines.length * fs * 1.3 > 600 && fs > 36) { fs -= 3; g.font = `italic ${fs}px ${SERIF}`; lines = wrapText(g, cfg.message, w - 220); }
  const lh = fs * 1.3, y0 = 420;
  lines.forEach((ln, i) => g.fillText(ln, w / 2, y0 + i * lh));
  const dy = y0 + lines.length * lh + 50;
  marker(g, starPts(w / 2, dy, 22, 9), '#e2ae3c', rand, { outline: 2.4, wob: 0.5 });
  g.fillStyle = T.ink;
  const sigY = Math.max(dy + 170, 1110);
  if (cfg.from) {
    g.font = `italic 60px ${SERIF}`;
    g.fillText('With love,', w / 2, sigY - 50);
    g.fillStyle = T.night ? '#f2cf74' : '#b81f2a';
    let f2 = 120; g.font = `${f2}px ${SCRIPT}`;
    while (g.measureText(cfg.from).width > w - 220 && f2 > 60) { f2 -= 6; g.font = `${f2}px ${SCRIPT}`; }
    g.fillText(cfg.from, w / 2, sigY + 60);
  } else {
    g.fillStyle = T.night ? '#f2cf74' : '#b81f2a';
    g.font = `120px ${SCRIPT}`;
    g.fillText('With love', w / 2, sigY + 20);
  }
  return c;
}

export function paintBack(T, cfg) {
  const c = mkCanvas(), g = c.getContext('2d');
  const rand = paperPage(g, CW, CH, T.back, T, 31);
  marker(g, starPts(CW / 2, 620, 70, 28), '#e2ae3c', rand, { outline: 4, wob: 1, angle: 0.6 });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = T.night ? '#f2ddb0' : '#7a1b22';
  g.font = `40px ${MARKER}`;
  g.fillText('Flashy Christmas Card', CW / 2, 780);
  g.font = `italic 34px ${SERIF}`;
  g.fillText(`made with love · ${cfg.year - 1}`, CW / 2, 836);
  return c;
}
