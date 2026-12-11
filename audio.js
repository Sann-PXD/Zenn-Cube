/* Zenn Cube — semua suara dibuat langsung oleh kode, tanpa file audio */
(function (g) {
  'use strict';
  const st = { click: true, clickVol: 70, music: true, musicVol: 45 };
  let ctx = null, noise = null, bus = null, loop = null, next = 0, step = 0, el = null, url = null, playing = false;

  function ac() {
    if (!ctx) {
      const AC = g.AudioContext || g.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return ctx;
  }

  /* klik renyah: letupan noise pendek + "tik" nada tinggi */
  function click() {
    if (!st.click || !st.clickVol) return;
    const c = ac();
    if (!c) return;
    if (!noise) {
      noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.028), c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 7);
    }
    const t = c.currentTime, out = c.createGain();
    out.gain.value = st.clickVol / 100;
    out.connect(c.destination);
    const src = c.createBufferSource(), bp = c.createBiquadFilter();
    src.buffer = noise;
    bp.type = 'bandpass'; bp.frequency.value = 3600; bp.Q.value = 0.7;
    src.connect(bp).connect(out);
    src.start(t);
    const o = c.createOscillator(), gn = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(2100, t);
    o.frequency.exponentialRampToValueAtTime(850, t + 0.03);
    gn.gain.setValueAtTime(0.22, t);
    gn.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(gn).connect(out);
    o.start(t); o.stop(t + 0.05);
  }

  /* backsound adem: akor lembut yang berganti pelan + denting acak */
  const CHORDS = [
    [130.81, 261.63, 329.63, 392.0, 493.88], [110.0, 220.0, 261.63, 329.63, 392.0],
    [87.31, 174.61, 261.63, 329.63, 440.0], [98.0, 196.0, 293.66, 392.0, 440.0]
  ];
  const BELLS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  function tone(freq, t, attack, hold, release, vol, dest, type = 'sine') {
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    gn.gain.setValueAtTime(0, t);
    gn.gain.linearRampToValueAtTime(vol, t + attack);
    gn.gain.setValueAtTime(vol, t + attack + hold);
    gn.gain.linearRampToValueAtTime(0, t + attack + hold + release);
    o.connect(gn).connect(dest);
    o.start(t); o.stop(t + attack + hold + release + 0.1);
  }
  function schedule() {
    while (next < ctx.currentTime + 2) {
      CHORDS[step % CHORDS.length].forEach((f, i) => {
        tone(f, next, 3, 4, 3.5, i ? 0.07 : 0.1, bus.pad);
        if (i) tone(f * 1.003, next, 3.5, 3.5, 3.5, 0.025, bus.pad, 'triangle');
      });
      for (let t = next + 1; t < next + 8; t += 1.4 + Math.random() * 1.8)
        tone(BELLS[Math.random() * BELLS.length | 0], t, 0.02, 0, 2.6, 0.045, bus.bell);
      next += 8; step++;
    }
  }
  const level = () => (st.musicVol / 100) * 0.9;
  function start() {
    if (playing || !st.music) return;
    if (url) {
      if (!el) { el = new Audio(url); el.loop = true; }
      el.volume = st.musicVol / 100;
      el.play().then(() => (playing = true)).catch(() => {});
      return;
    }
    const c = ac();
    if (!c) return;
    const master = c.createGain(), pad = c.createBiquadFilter(), bell = c.createGain();
    const delay = c.createDelay(1), fb = c.createGain();
    master.gain.setValueAtTime(0, c.currentTime);
    master.gain.linearRampToValueAtTime(level(), c.currentTime + 2);
    pad.type = 'lowpass'; pad.frequency.value = 1100;
    delay.delayTime.value = 0.42; fb.gain.value = 0.38;
    pad.connect(master);
    bell.connect(master); bell.connect(delay); delay.connect(fb).connect(delay); delay.connect(master);
    master.connect(c.destination);
    bus = { master, pad, bell };
    next = c.currentTime + 0.05;
    playing = true;
    schedule();
    loop = setInterval(schedule, 500);
  }
  function stop() {
    playing = false;
    clearInterval(loop);
    if (el) el.pause();
    if (bus) { bus.master.disconnect(); bus = null; }
  }
  function set(opts) {
    Object.assign(st, opts);
    if (!st.music) return stop();
    if (el) el.volume = st.musicVol / 100;
    if (bus) { bus.master.gain.cancelScheduledValues(ctx.currentTime); bus.master.gain.value = level(); }
  }
  function custom(blob) {
    const was = playing;
    stop();
    if (url) URL.revokeObjectURL(url);
    el = null;
    url = blob ? URL.createObjectURL(blob) : null;
    if (was) start();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (ctx) ctx.suspend();
      if (el) el.pause();
    } else {
      if (ctx) ctx.resume();
      if (el && playing && st.music) el.play().catch(() => {});
    }
  });

  g.Sound = { click, start, stop, set, custom, unlock: ac, get playing() { return playing; } };
})(window);
