/* A little music box — "Jingle Bells" (public domain, 1857) */
export function createMusic(button) {
  const E = 76, F = 77, G = 79, C = 72, D = 74;
  const mel = [
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [E,1],[D,1],[D,1],[E,1], [D,2],[G,2],
    [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
    [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [G,1],[G,1],[F,1],[D,1], [C,4],
  ];
  const bass = [48,48,48,48, 53,48,50,55, 48,48,48,48, 53,48,55,48];
  const BEAT = 0.3;
  const VOL = 0.12;                      // background level
  let ctx = null, master = null, dest = null, on = false, started = false, next = 0, i = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function bell(t, m, vol, dur, c = ctx, out = master) {
    for (const [mult, v, type] of [[1, 1, 'sine'], [2, 0.35, 'sine'], [3.01, 0.12, 'triangle']]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = hz(m) * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function queueBass(t0, c, out) {
    bass.forEach((m, bar) => {
      bell(t0 + bar * 4 * BEAT, m, 0.1, 1.4, c, out);
      bell(t0 + (bar * 4 + 2) * BEAT, m + 7, 0.07, 1.2, c, out);
    });
  }
  function schedule() {
    while (next < ctx.currentTime + 0.5) {
      const [m, b] = mel[i];
      bell(next, m, 0.16, Math.max(0.9, b * BEAT * 2.2));
      next += b * BEAT;
      if (++i >= mel.length) { i = 0; queueBass(next, ctx, master); }
    }
  }
  return {
    start() {
      if (started) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = VOL;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
        master.connect(lp).connect(ctx.destination);
        dest = ctx.createMediaStreamDestination();   // lets the video export record the music too
        lp.connect(dest);
        started = true; on = true;
        next = ctx.currentTime + 0.15; i = 0; queueBass(next, ctx, master);
        setInterval(schedule, 120);
        button.setAttribute('aria-checked', 'true');
      } catch (e) { /* no audio here */ }
    },
    stream() { this.start(); return dest ? dest.stream : null; },
    /** the same music, rendered offline for a video: silence until startAt, then the tune */
    async renderOffline(total, startAt) {
      const sr = 44100;
      const oc = new OfflineAudioContext(2, Math.ceil(sr * total), sr);
      const m = oc.createGain(); m.gain.value = VOL;
      const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
      m.connect(lp).connect(oc.destination);
      let t = startAt + 0.15, k = 0;
      queueBass(t, oc, m);
      while (t < total) {
        const [mm, b] = mel[k];
        bell(t, mm, 0.16, Math.max(0.9, b * BEAT * 2.2), oc, m);
        t += b * BEAT;
        if (++k >= mel.length) { k = 0; queueBass(t, oc, m); }
      }
      return oc.startRendering();
    },
    toggle() {
      if (!started) { this.start(); return; }
      on = !on;
      master.gain.setTargetAtTime(on ? VOL : 0, ctx.currentTime, 0.08);
      button.setAttribute('aria-checked', String(on));
    },
  };
}
