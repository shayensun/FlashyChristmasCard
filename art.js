/* ==================================================================
 *  art.js — paper and small painted things, all generated in code:
 *  white cold-press watercolour paper, the snow that falls inside the
 *  holo card, and the soft shadow under the card.
 * ================================================================== */

export const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const mkCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};
export const HAND = '"Caveat", "ZCOOL KuaiLe", "Comic Sans MS", cursive';   // Latin: Caveat · 中文: 站酷快乐体

/* ---------- writing that may be Chinese ---------- */
const CJK = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/;
export const isCJK = (s) => CJK.test(String(s || ''));
// punctuation that must not start a line
const NO_START = /^[，。！？、；：」』）》〉】,.!?;:)\]}…—～]/;
/** wrap text to a width: Chinese breaks between characters, English between words */
export function wrapText(g, text, maxW) {
  const out = [];
  for (const para of String(text || '').split(/\n/)) {
    const tokens = para.match(/[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/g) || [''];
    let line = '';
    for (const tk of tokens) {
      if (!line && /^\s+$/.test(tk)) continue;
      const test = line + tk;
      if (g.measureText(test).width > maxW && line && !NO_START.test(tk)) {
        out.push(line.trimEnd());
        line = /^\s+$/.test(tk) ? '' : tk;
      } else line = test;
    }
    out.push(line.trimEnd());
  }
  return out;
}
/** greeting and signature in the letter's own language */
export function greeting(item) {
  const zh = isCJK((item.to || '') + (item.text || ''));
  return item.to ? (zh ? `亲爱的${item.to}：` : `Dear ${item.to},`) : '';
}
export function signature(item) {
  if (!item.from) return '';
  return isCJK((item.from || '') + (item.text || '')) ? `—— ${item.from}` : `— ${item.from}`;
}
/** make sure the handwriting font has the glyphs for this text before drawing it on a canvas */
const fontReady = new Set();
export async function ensureHandFont(text) {
  const t = String(text || '');
  if (!isCJK(t) || fontReady.has(t)) return;
  try {
    await Promise.race([
      Promise.all([document.fonts.load('40px "ZCOOL KuaiLe"', t), document.fonts.load('40px "Caveat"', t)]),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
  } catch (e) { /* draw with whatever is there */ }
  fontReady.add(t);
}
export const fontIsReady = (text) => !isCJK(text) || fontReady.has(String(text || ''));

/* ------------------------------ watercolour paper ------------------
 * Fractal noise is built by stretching small random canvases (the
 * browser's bilinear scaling does the smoothing), then embossed with a
 * light from the top-left to get the cold-press "tooth".
 * Returns { color, bump } canvases.
 */
export function paintPaper(w = 1024, h = 1434, seed = 1) {
  const rand = rng(seed);
  const height = mkCanvas(w, h), hg = height.getContext('2d');
  hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h);
  hg.imageSmoothingEnabled = true;
  const octaves = [[w / 3, 0.22], [w / 6, 0.3], [w / 14, 0.3], [w / 40, 0.18]];
  for (const [cells, alpha] of octaves) {
    const cw = Math.max(2, Math.round(cells)), ch = Math.max(2, Math.round(cells * h / w));
    const n = mkCanvas(cw, ch), ng = n.getContext('2d');
    const img = ng.createImageData(cw, ch);
    for (let i = 0; i < cw * ch; i++) {
      const v = Math.floor(rand() * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    ng.putImageData(img, 0, 0);
    hg.globalAlpha = alpha;
    hg.drawImage(n, 0, 0, w, h);
  }
  hg.globalAlpha = 1;
  const H = hg.getImageData(0, 0, w, h).data;

  // large, very faint watercolour tone variation
  const tone = mkCanvas(8, 11), tg = tone.getContext('2d');
  const timg = tg.createImageData(8, 11);
  for (let i = 0; i < 88; i++) { const v = 118 + rand() * 20; timg.data[i * 4] = timg.data[i * 4 + 1] = timg.data[i * 4 + 2] = v; timg.data[i * 4 + 3] = 255; }
  tg.putImageData(timg, 0, 0);
  const toneBig = mkCanvas(w, h); toneBig.getContext('2d').drawImage(tone, 0, 0, w, h);
  const TD = toneBig.getContext('2d').getImageData(0, 0, w, h).data;

  const color = mkCanvas(w, h), cg = color.getContext('2d');
  const out = cg.createImageData(w, h), O = out.data;
  const bumpC = mkCanvas(w, h), bg = bumpC.getContext('2d');
  const bump = bg.createImageData(w, h), B = bump.data;
  const base = [250, 248, 243];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const x0 = x > 0 ? i - 4 : i, x1 = x < w - 1 ? i + 4 : i;
      const y0 = y > 0 ? i - w * 4 : i, y1 = y < h - 1 ? i + w * 4 : i;
      const grain = (rand() - 0.5) * 10;
      const hv = H[i] + grain;
      // emboss: light from top-left
      const slope = (H[x0] + H[y0] - H[x1] - H[y1]) * 0.5;
      const shade = 1 + slope * 0.012 + (hv - 128) * 0.0009;
      const t = (TD[i] - 128) * 0.004;
      O[i] = base[0] * shade * (1 + t);
      O[i + 1] = base[1] * shade * (1 + t * 0.9);
      O[i + 2] = base[2] * shade * (1 + t * 0.7);
      O[i + 3] = 255;
      B[i] = B[i + 1] = B[i + 2] = Math.max(0, Math.min(255, hv)); B[i + 3] = 255;
    }
  }
  cg.putImageData(out, 0, 0);
  bg.putImageData(bump, 0, 0);
  return { color, bump: bumpC };
}

/* ------------------------------ soft shadow under the holo card --- */
export function paintShadow(w, h, r) {
  const pad = 60, c = mkCanvas(w + pad * 2, h + pad * 2), g = c.getContext('2d');
  g.shadowColor = 'rgba(40,30,20,0.55)';
  g.shadowBlur = 34;
  g.shadowOffsetX = 5000; g.shadowOffsetY = 10;
  g.beginPath();
  g.roundRect(pad - 5000, pad, w, h, r);
  g.fillStyle = '#000'; g.fill();
  return c;
}

/* ------------------------------ snow falling inside the card ------ */
export class CoverSnow {
  constructor(w = 512, h = 720) {
    this.w = w; this.h = h;
    this.canvas = mkCanvas(w, h);
    this.g = this.canvas.getContext('2d');
    const rand = rng(3);
    this.flakes = Array.from({ length: 170 }, () => ({
      x: rand() * w, y: rand() * h, r: 0.7 + rand() * 2.2, s: 10 + rand() * 26, p: rand() * 10,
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
