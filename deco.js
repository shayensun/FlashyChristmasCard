/* ==================================================================
 *  deco.js — photos and hand-written letters that hang on the tree.
 *
 *  Two sources:
 *   1. decorations.json in the repo (what everyone who opens the card sees)
 *   2. items added with the "Photos & letters" panel, kept in this
 *      browser (IndexedDB). "Export" turns them all into a
 *      decorations.json you can commit to share them.
 * ================================================================== */
import * as THREE from 'three';
import { rng, HAND, isCJK, greeting, signature, ensureHandFont } from './art.js';
import { radiusAt, TREE_H } from './tree.js';

/* ------------------------------ storage --------------------------- */
const DB = 'flashy-christmas-card', STORE = 'decorations';
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function dbAll() {
  try {
    const db = await openDB();
    return await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).getAll();
      q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error);
    });
  } catch (e) { return []; }
}
async function dbPut(item) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(item);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}
async function dbDel(id) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(id);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}

const HIDDEN_KEY = 'card-hidden-decorations';
const getHidden = () => { try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'); } catch (e) { return []; } };
const setHidden = (ids) => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids)); } catch (e) { /* private mode */ } };
/** a stable id for a shared item, so hiding it survives reloads */
const keyOf = (it) => 'repo-' + [it.type, it.to, it.from, (it.text || '').slice(0, 40), (it.src || '').slice(-40)].join('|');

let shared = null;              // items carried in a share link (#card=...)
export function setSharedItems(items) { shared = items; }

export async function loadDecorations() {
  let repo = [];
  if (shared) {
    const hidden = getHidden();
    repo = shared.map((it) => ({ ...it, id: keyOf(it), repo: true })).filter((it) => !hidden.includes(it.id));
  } else try {
    const r = await fetch('decorations.json', { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      const hidden = getHidden();
      repo = (Array.isArray(j) ? j : j.items || []).map((it) => ({ ...it, id: keyOf(it), repo: true })).filter((it) => !hidden.includes(it.id));
    }
  } catch (e) { /* no shared decorations */ }
  const local = (await dbAll()).sort((a, b) => a.created - b.created);
  return [...repo, ...local];
}

/* ------------------------------ helpers --------------------------- */
const loadImg = (src) => new Promise((res, rej) => {
  const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src;
});
async function fileToDataURL(file, max = 900) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/* ------------------------------ ornament textures ----------------- */
function stringAndHook(g, w, top) {
  g.strokeStyle = '#e8c36a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, top); g.stroke();
  g.fillStyle = '#e8c36a'; g.beginPath(); g.arc(w / 2, 6, 5, 0, Math.PI * 2); g.fill();
}
/** a photo becomes a glass bauble: photo inside a sphere, gold cap, highlight */
function photoTexture(img, caption, seed) {
  const w = 300, h = 340, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const cx = w / 2, cy = 196, r = 128;
  stringAndHook(g, w, 52);
  // cap
  g.fillStyle = '#c9982e'; g.strokeStyle = '#6b4a12'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(cx - 26, 46, 52, 30, 6); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,240,190,0.8)'; g.lineWidth = 2;
  for (let x = cx - 18; x <= cx + 18; x += 9) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 72); g.stroke(); }
  // the photo, inside the ball
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  const s = Math.max((2 * r) / img.naturalWidth, (2 * r) / img.naturalHeight);
  const sw = (2 * r) / s, sh = (2 * r) / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, cx - r, cy - r, 2 * r, 2 * r);
  // spherical shading
  let gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,10,30,0.55)');
  g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  // glossy highlight
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.ellipse(cx - r * 0.42, cy - r * 0.5, r * 0.26, r * 0.13, -0.7, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.arc(cx - r * 0.2, cy - r * 0.66, r * 0.05, 0, Math.PI * 2); g.fill();
  g.restore();
  // gold rim
  g.strokeStyle = '#d9a940'; g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, r - 2, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(90,60,10,0.6)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, r + 1, 0, Math.PI * 2); g.stroke();
  return c;
}
function letterTexture(item, seed) {
  const w = 300, h = 280, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rand = rng(seed);
  stringAndHook(g, w, 52);
  g.save();
  g.translate(w / 2, 52 + 104); g.rotate((rand() - 0.5) * 0.14);
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  g.fillStyle = '#f5ead2'; g.fillRect(-130, -92, 260, 184);
  g.shadowColor = 'transparent';
  g.strokeStyle = '#1d1820'; g.lineWidth = 3; g.strokeRect(-130, -92, 260, 184);
  // envelope flap
  g.fillStyle = '#ead9b6';
  g.beginPath(); g.moveTo(-130, -92); g.lineTo(0, 12); g.lineTo(130, -92); g.closePath(); g.fill();
  g.stroke();
  g.beginPath(); g.moveTo(-130, 92); g.lineTo(-30, 8); g.moveTo(130, 92); g.lineTo(30, 8);
  g.strokeStyle = 'rgba(29,24,32,0.4)'; g.lineWidth = 2; g.stroke();
  // wax seal
  g.fillStyle = '#b3202b'; g.beginPath(); g.arc(0, 12, 26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1d1820'; g.lineWidth = 2.5; g.stroke();
  g.fillStyle = '#f3c9a0'; g.font = `34px ${HAND}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('♥', 0, 13);
  // "To ..." label
  g.fillStyle = '#2a2230'; g.font = `32px ${HAND}`;
  const to = item.to ? (isCJK(item.to) ? `给 ${item.to}` : `To ${item.to}`) : (isCJK(item.text) ? '给你的信' : 'A letter for you');
  let fs = 32;
  while (g.measureText(to).width > 230 && fs > 18) { fs -= 2; g.font = `${fs}px ${HAND}`; }
  g.fillText(to, 0, 66);
  g.restore();
  return c;
}

/* ------------------------------ hanging them on the tree ---------- */
export function createDecorations() {
  const group = new THREE.Group();
  let entries = [];   // { sprite, item, h, angle, r, pop, w, hgt }

  async function build(items) {
    for (const e of entries) { group.remove(e.sprite); e.sprite.material.map.dispose(); e.sprite.material.dispose(); }
    entries = [];
    const n = items.length;
    await ensureHandFont(items.map((it) => (it.to || '') + (it.caption || '') + (isCJK(it.text) ? '给你的信' : '')).join(''));
    const scale = n > 14 ? 0.8 : n > 9 ? 0.9 : 1;
    for (let i = 0; i < n; i++) {
      const item = items[i];
      let canvas;
      try {
        if (item.type === 'photo') canvas = photoTexture(await loadImg(item.src), item.caption, i + 7);
        else canvas = letterTexture(item, i + 7);
      } catch (e) { continue; }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05, depthWrite: true });
      const sprite = new THREE.Sprite(mat);
      const w = (item.type === 'photo' ? 0.5 : 0.62) * scale;
      const hgt = w * canvas.height / canvas.width;
      sprite.center.set(0.5, 1.0);          // hang from the hook
      sprite.scale.set(0, 0, 1);
      sprite.userData.item = item;
      // spread over the tree: golden-angle spiral, middle band of the tree
      const h = 0.24 + ((i * 0.618034) % 1) * 0.48;
      const angle = i * 2.39996 - Math.PI / 2 - 0.35;
      const r = radiusAt(h) + 0.1;
      group.add(sprite);
      entries.push({ sprite, item, h, angle, r, pop: 0, w, hgt });
    }
    return entries.length;
  }
  /** spin: tree rotation; camPos: camera position in the tree's local space */
  function update(spin, camLocal, dt, visible) {
    for (const e of entries) {
      e.pop = visible ? Math.min(1, e.pop + dt * 1.6) : Math.max(0, e.pop - dt * 3);
      const a = e.angle + spin;
      const x = Math.cos(a) * e.r, z = -Math.sin(a) * e.r;   // matches rotY in the tree shader
      e.sprite.position.set(x, e.h * TREE_H + e.hgt * 0.55, z);
      // facing: ornaments on the far side of the tree fade a little
      const toCam = Math.atan2(camLocal.x, camLocal.z);
      const side = Math.cos(Math.atan2(x, z) - toCam);
      e.sprite.material.opacity = 0.45 + 0.55 * Math.max(0, Math.min(1, side * 0.8 + 0.6));
      const k = e.pop;
      const s = k <= 0 ? 0 : 1 + 0.25 * Math.sin(k * Math.PI) * (1 - k) * 2;  // little bounce
      const sway = Math.sin(performance.now() * 0.0012 + e.angle * 3) * 0.06;
      e.sprite.material.rotation = sway;
      e.sprite.scale.set(e.w * k * s, e.hgt * k * s, 1);
    }
  }
  /** start the pop-in, one after another */
  function popIn() { entries.forEach((e, i) => { e.pop = -i * 0.18; }); }
  function hide() { entries.forEach((e) => { e.pop = 0; e.sprite.scale.set(0, 0, 1); }); }
  return { group, build, update, popIn, hide, get sprites() { return entries.map((e) => e.sprite); } };
}

/* ------------------------------ viewer (tap an ornament) ---------- */
let onOpen = null;
/** called whenever someone opens a photo or letter on the tree */
export function setOnOpen(fn) { onOpen = fn; }
export function showViewer(item) {
  if (onOpen) onOpen(item);
  const v = document.getElementById('viewer');
  const body = v.querySelector('.viewer-body');
  if (item.type === 'photo') {
    body.innerHTML = `<figure class="polaroid"><img alt=""><figcaption></figcaption></figure>`;
    body.querySelector('img').src = item.src;
    body.querySelector('figcaption').textContent = item.caption || '';
  } else {
    body.innerHTML = `<article class="letter"><p class="to"></p><div class="text"></div><p class="from"></p></article>`;
    body.querySelector('.to').textContent = greeting(item);
    body.querySelector('.text').textContent = item.text || '';
    body.querySelector('.from').textContent = signature(item);
  }
  v.classList.add('open');
}

/* ------------------------------ editing panel --------------------- */
export function getItems() { return currentItems; }
let currentItems = [];
export function initPanel(onChange) {
  const panel = document.getElementById('decoPanel');
  const list = panel.querySelector('.deco-list');
  const fileIn = panel.querySelector('#photoInput');
  const form = panel.querySelector('#letterForm');
  const note = panel.querySelector('.deco-note');
  let items = [];

  const say = (t) => { note.textContent = t; };
  function render() {
    if (!items.length) { list.innerHTML = '<p class="empty">Nothing on the tree yet.</p>'; return; }
    list.innerHTML = items.map((it) => `
      <div class="deco-item" data-id="${esc(it.id)}">
        ${it.type === 'photo' ? `<img src="${esc(it.src)}" alt="">` : '<span class="env">✉</span>'}
        <span class="label">${esc(it.type === 'photo' ? (it.caption || 'Photo') : (it.to ? (isCJK(it.to) ? '给 ' : 'To ') + it.to : 'Letter'))}</span>
        ${it.type === 'letter' ? '<button class="edit" title="Edit" aria-label="Edit">✎</button>' : ''}
        <button class="del" title="Remove" aria-label="Remove">✕</button>
      </div>`).join('');
  }
  async function refresh() {
    items = await loadDecorations(); currentItems = items; render(); onChange(items);
  }

  let editing = null;
  const submitBtn = form.querySelector('button[type=submit]');
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button'; cancelBtn.className = 'btn ghost'; cancelBtn.textContent = 'Cancel'; cancelBtn.hidden = true;
  form.appendChild(cancelBtn);
  function stopEditing() { editing = null; form.reset(); submitBtn.textContent = 'Hang it on the tree'; cancelBtn.hidden = true; }
  cancelBtn.addEventListener('click', stopEditing);
  list.addEventListener('click', async (e) => {
    const ed = e.target.closest('.edit');
    if (ed) {
      const it = items.find((x) => x.id === ed.closest('.deco-item').dataset.id);
      if (!it) return;
      editing = it;
      form.elements.to.value = it.to || ''; form.elements.text.value = it.text || ''; form.elements.from.value = it.from || '';
      submitBtn.textContent = 'Save changes'; cancelBtn.hidden = false;
      form.elements.text.focus();
      say('Editing this letter.');
      return;
    }
    const btn = e.target.closest('.del'); if (!btn) return;
    const id = btn.closest('.deco-item').dataset.id;
    if (id.startsWith('repo-')) setHidden([...getHidden(), id]);
    else await dbDel(id);
    await refresh();
  });
  fileIn.addEventListener('change', async () => {
    const files = [...fileIn.files];
    if (!files.length) return;
    const caption = panel.querySelector('#photoCaption').value.trim();
    say('Adding…');
    let ok = 0;
    for (const f of files) {
      try {
        const src = await fileToDataURL(f);
        await dbPut({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 6), type: 'photo', src, caption, created: Date.now() });
        ok++;
      } catch (err) { /* unreadable file */ }
    }
    fileIn.value = ''; panel.querySelector('#photoCaption').value = '';
    say(ok ? `Added ${ok} photo${ok > 1 ? 's' : ''} to the tree.` : 'That file could not be read as an image.');
    await refresh();
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();      // incl. confirming pinyin with Enter
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const text = String(fd.get('text') || '').trim();
    if (!text) { say('Write something first.'); return; }
    const fields = { to: String(fd.get('to') || '').trim(), text, from: String(fd.get('from') || '').trim() };
    if (editing && !editing.repo) {
      await dbPut({ ...editing, ...fields });
      say('Letter updated.');
    } else if (editing && editing.repo) {
      // a shared letter: keep an edited copy here and hide the original
      setHidden([...getHidden(), editing.id]);
      await dbPut({ id: 'l' + Date.now(), type: 'letter', ...fields, created: Date.now() });
      say('Letter updated.');
    } else {
      await dbPut({ id: 'l' + Date.now(), type: 'letter', ...fields, created: Date.now() });
      say('Your letter is hanging on the tree.');
    }
    stopEditing();
    await refresh();
  });
  document.getElementById('decoBtn').addEventListener('click', () => panel.classList.add('open'));
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));
  document.getElementById('viewer').addEventListener('click', (e) => {
    if (e.target.closest('.viewer-close') || e.target.id === 'viewer') e.currentTarget.classList.remove('open');
  });
  refresh();
}

/* ------------------------------ share links ------------------------
 * The photos and letters travel inside the link itself (compressed, in
 * the part after #), so no server is needed and nothing is uploaded.
 * Photos are shrunk to bauble size to keep the link short.
 */
async function shrinkPhoto(src, max = 220) {
  const img = await loadImg(src);
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
const b64url = (bytes) => { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

export async function encodeShare(items) {
  const out = [];
  for (const it of items) {
    if (it.type === 'photo') { try { out.push({ type: 'photo', src: await shrinkPhoto(it.src), caption: it.caption || '' }); } catch (e) { /* skip */ } }
    else out.push({ type: 'letter', to: it.to || '', text: it.text || '', from: it.from || '' });
  }
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, items: out }));
  return b64url(await pipe(json, new CompressionStream('deflate-raw')));
}
export async function decodeShare(code) {
  const bytes = await pipe(unb64url(code), new DecompressionStream('deflate-raw'));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  return Array.isArray(data.items) ? data.items.filter((it) => it && (it.type === 'photo' || it.type === 'letter')) : [];
}
