/* ==================================================================
 *  sparkler.js — the mouse pointer becomes a sparkler (仙女棒):
 *  a little wire stick whose tip throws off golden sparks.
 *  On touch screens the sparks follow your finger while it's down.
 * ================================================================== */
export function initSparkler() {
  const cv = document.createElement('canvas');
  cv.id = 'sparkler';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  let dpr = 1, W = 0, H = 0;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  size();
  window.addEventListener('resize', size);

  const tip = { x: W / 2, y: H / 2, visible: false, mouse: false, down: false };
  const sparks = [];
  window.addEventListener('pointermove', (e) => {
    tip.x = e.clientX; tip.y = e.clientY;
    tip.mouse = e.pointerType === 'mouse';
    tip.visible = tip.mouse || tip.down;
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    tip.x = e.clientX; tip.y = e.clientY; tip.down = true;
    tip.mouse = e.pointerType === 'mouse'; tip.visible = true;
  }, { passive: true });
  window.addEventListener('pointerup', () => { tip.down = false; if (!tip.mouse) tip.visible = false; }, { passive: true });
  document.addEventListener('mouseleave', () => { tip.visible = false; });
  document.addEventListener('mouseenter', () => { if (tip.mouse) tip.visible = true; });
  if (window.matchMedia('(pointer: fine)').matches) document.body.classList.add('sparkler-cursor');

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (tip.visible) {
      // emit
      const n = reduce ? 2 : 9;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 220;
        sparks.push({ x: tip.x, y: tip.y, px: tip.x, py: tip.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0, max: 0.25 + Math.random() * 0.45, fork: Math.random() < 0.12 });
      }
      // the stick, held from the lower right
      g.lineCap = 'round';
      g.strokeStyle = '#6b6b72'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(tip.x + 3, tip.y + 3); g.lineTo(tip.x + 46, tip.y + 46); g.stroke();
      g.strokeStyle = '#3a2a22'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(tip.x + 30, tip.y + 30); g.lineTo(tip.x + 46, tip.y + 46); g.stroke();
      // burning tip
      const flick = 0.8 + Math.random() * 0.4;
      const gr = g.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 16 * flick);
      gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.3, 'rgba(255,215,120,0.8)'); gr.addColorStop(1, 'rgba(255,150,40,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(tip.x, tip.y, 16 * flick, 0, Math.PI * 2); g.fill();
    }
    // sparks
    g.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life > s.max) {
        if (s.fork && !reduce) {           // little secondary bursts, like a real sparkler
          for (let k = 0; k < 4; k++) {
            const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 80;
            sparks.push({ x: s.x, y: s.y, px: s.x, py: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.12 + Math.random() * 0.15, fork: false });
          }
        }
        sparks.splice(i, 1); continue;
      }
      s.px = s.x; s.py = s.y;
      s.vy += 380 * dt; s.vx *= 0.98;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.life / s.max;
      g.strokeStyle = `rgba(255,${200 + 55 * k | 0},${120 + 120 * k | 0},${k})`;
      g.lineWidth = 1.2 + k;
      g.beginPath(); g.moveTo(s.px, s.py); g.lineTo(s.x, s.y); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    if (sparks.length > 600) sparks.splice(0, sparks.length - 600);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
