/* Zenn Cube — logika tampilan */
(function () {
  'use strict';
  const C = window.Cube, A = window.ALGS, S = window.Solver;
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];

  /* warna stiker. WCA = putih di atas (untuk scramble), CFOP = kuning di atas */
  const HEX = { putih: '#f4f4f2', kuning: '#ffd500', hijau: '#0aa35a', biru: '#1a69de', merah: '#dc2f2f', oranye: '#ff7d0d' };
  const WCA = { U: HEX.putih, R: HEX.merah, F: HEX.hijau, D: HEX.kuning, L: HEX.oranye, B: HEX.biru };
  const CFOP = { U: HEX.kuning, R: HEX.oranye, F: HEX.hijau, D: HEX.putih, L: HEX.merah, B: HEX.biru };
  const NAMA = S.WARNA, SISI = S.SISI;

  /* ---------- simpanan ---------- */
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Penyimpanan penuh atau diblokir browser.'); } };
  const cfg = Object.assign({ theme: 'system', wall: 'none', dim: 35, click: true, clickVol: 70, music: true, musicVol: 45, inspect: false, hold: 300, preview: true, orient: 'white' }, load('zc.settings', {}));
  let solves = load('zc.solves', []);
  const saveCfg = () => save('zc.settings', cfg);
  const saveSolves = () => save('zc.solves', solves);

  function idb(mode, fn) {
    return new Promise((res, rej) => {
      const open = indexedDB.open('zenncube', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('files');
      open.onerror = () => rej(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('files', mode), req = fn(tx.objectStore('files'));
        tx.oncomplete = () => { res(req.result); open.result.close(); };
        tx.onerror = () => rej(tx.error);
      };
    });
  }
  const filePut = (k, v) => idb('readwrite', s => s.put(v, k));
  const fileGet = k => idb('readonly', s => s.get(k));
  const fileDel = k => idb('readwrite', s => s.delete(k));

  /* ---------- ikon ---------- */
  const ICON = {
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.500l4 4"/>',
    timer: '<circle cx="12" cy="14" r="7"/><path d="M12 14V10M9 3h6"/>',
    history: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    cube: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
    book: '<path d="M5 4h13v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8h5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900 7 7M17 17l2.100 2.100M19.100 4.900 17 7M7 17l-2.100 2.100"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    mute: '<path d="M9 18V5l11-2v13M3 3l18 18"/><circle cx="6" cy="18" r="3"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  /* ---------- toast, panel ---------- */
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }
  let sheetOpen = false, onClose = null;
  function openSheet(title, html, zoom) {
    if (onClose) onClose();
    onClose = null;
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    $('#sheetBody').scrollTop = 0;
    $('#sheet').classList.toggle('zoom', !!zoom);
    $('#sheet').hidden = false;
    if (!sheetOpen) { sheetOpen = true; history.pushState({ sheet: 1 }, ''); }
  }
  function hideSheet() {
    sheetOpen = false;
    $('#sheet').hidden = true;
    if (onClose) onClose();
    onClose = null;
  }
  function closeSheet() { if (sheetOpen) { hideSheet(); history.back(); } }
  window.addEventListener('popstate', () => { if (sheetOpen) hideSheet(); });

  /* ---------- waktu & statistik ---------- */
  const val = s => (s.dnf ? Infinity : s.t + s.p * 1000);
  function fmt(ms) {
    if (ms == null) return '-';
    if (ms === Infinity) return 'DNF';
    const cs = Math.floor(ms / 10 + 1e-6), s = Math.floor(cs / 100), c = String(cs % 100).padStart(2, '0');
    if (s < 60) return `${s}.${c}`;
    const m = Math.floor(s / 60), r = String(s % 60).padStart(2, '0');
    return m < 60 ? `${m}:${r}.${c}` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${r}`;
  }
  const label = s => (s.dnf ? 'DNF' : fmt(val(s)) + (s.p ? '+' : ''));
  function avgOf(list) {
    const n = list.length, cut = Math.ceil(n * 0.05);
    const v = list.map(val).sort((a, b) => a - b).slice(cut, n - cut);
    return v.some(x => x === Infinity) ? Infinity : v.reduce((a, b) => a + b, 0) / v.length;
  }
  const ao = (n, end = solves.length) => (end < n ? null : avgOf(solves.slice(end - n, end)));
  function bestAo(n) {
    let best = null;
    for (let i = n; i <= solves.length; i++) { const a = ao(n, i); if (best == null || a < best) best = a; }
    return best;
  }
  const pbValue = () => { const v = solves.map(val).filter(isFinite); return v.length ? Math.min(...v) : null; };

  /* ---------- angka digital ala stopwatch speedcubing ---------- */
  const hz = y => `M12 ${y}l5-5h26l5 5-5 5H17z`;
  const vt = (x, y) => `M${x} ${y}l5 5v29l-5 5-5-5v-29z`;
  const SEG = { a: hz(7), g: hz(50), d: hz(93), f: vt(9, 9), b: vt(51, 9), e: vt(9, 52), c: vt(51, 52) };
  const GLYPH = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', D: 'bcdeg', N: 'ceg', F: 'aefg' };
  let lastDigits = null;
  function digits(text) {
    if (text === lastDigits) return;
    lastDigits = text;
    let x = 0, out = '';
    for (const ch of text) {
      if (ch === '.' || ch === ':') {
        const dots = ch === '.' ? [92] : [32, 70];
        out += dots.map(y => `<circle cx="${x + 9}" cy="${y}" r="7"/>`).join('');
        x += 22;
      } else {
        const on = GLYPH[ch] || '';
        out += `<g transform="translate(${x})">` + Object.entries(SEG).map(([k, d]) => `<path d="${d}"${on.includes(k) ? '' : ' opacity=".06"'}/>`).join('') + '</g>';
        x += 66;
      }
    }
    $('#digits').innerHTML = `<svg viewBox="-2 0 ${x + 12} 100" fill="currentColor"><g transform="translate(11) skewX(-6)">${out}</g></svg>`;
  }

  /* ---------- timer ---------- */
  let scr = '', phase = 'idle', held = 'idle', holdT, t0 = 0, raf, inspStart = 0, inspTimer, inspPen = 0, swallow = false, justSaved = false, wake = null;
  const pad = $('#pad');

  function setScramble(text) {
    scr = text;
    $('#scramble').textContent = text;
    $('#preview').innerHTML = cfg.preview ? C.netSVG(C.apply(C.SOLVED, text), cfg.orient === 'white' ? WCA : CFOP) : '';
  }
  const newScramble = () => setScramble(C.scramble());

  function renderTimer() {
    const last = solves[solves.length - 1];
    if (phase === 'idle') digits(justSaved && last ? (last.dnf ? 'DNF' : fmt(val(last))) : '0.00');
    $('#pb').textContent = fmt(pbValue());
    $('#avg').innerHTML = `<div><span>ao5</span><b>${fmt(ao(5))}</b></div><div><span>ao12</span><b>${fmt(ao(12))}</b></div><div><span>solve</span><b>${solves.length}</b></div>`;
    $('#penalty').hidden = !(justSaved && last && phase === 'idle');
    if (last) {
      $('[data-act="plus2"]').classList.toggle('on', last.p === 2);
      $('[data-act="dnf"]').classList.toggle('on', last.dnf);
    }
    $('#mini').innerHTML = solves.length ? '<tr><th>no</th><th>waktu</th><th>ao5</th></tr>' + solves.map((s, i) => [s, i]).slice(-4).reverse()
      .map(([s, i]) => `<tr><th>${i + 1}</th><td>${label(s)}</td><td>${fmt(ao(5, i + 1))}</td></tr>`).join('') : '';
    if (phase === 'idle') $('#hint').textContent = cfg.inspect ? 'Ketuk untuk mulai inspeksi' : 'Tahan sampai hijau, lalu lepas';
  }
  function setPhase(p) {
    phase = p;
    pad.className = p === 'holding' || p === 'ready' || p === 'inspect' ? p : '';
  }
  function startInspect() {
    setPhase('inspect');
    justSaved = false;
    $('#penalty').hidden = true;
    inspStart = performance.now();
    $('#hint').textContent = 'Inspeksi. Tahan lalu lepas untuk mulai.';
    const tick = () => {
      const e = (performance.now() - inspStart) / 1000;
      inspPen = e > 17 ? 'dnf' : e > 15 ? 2 : 0;
      digits(inspPen === 'dnf' ? 'DNF' : String(Math.max(0, Math.ceil(15 - e))));
      if (inspPen === 2) $('#hint').textContent = 'Lewat 15 detik, kena +2';
    };
    tick();
    inspTimer = setInterval(tick, 100);
  }
  function press() {
    if (phase === 'running') { stopTimer(); swallow = true; return; }
    if (phase === 'holding' || phase === 'ready') return;
    if (phase === 'idle' && cfg.inspect) return;
    held = phase;
    setPhase('holding');
    if (held === 'idle') { digits('0.00'); $('#penalty').hidden = true; }
    const ready = () => { setPhase('ready'); $('#hint').textContent = 'Lepas!'; };
    if (cfg.hold) holdT = setTimeout(ready, cfg.hold); else ready();
  }
  function release() {
    if (swallow) { swallow = false; return; }
    if (phase === 'ready') return startTimer();
    if (phase === 'holding') return cancelHold();
    if (phase === 'idle' && cfg.inspect) { Sound.click(); startInspect(); }
  }
  function cancelHold() {
    clearTimeout(holdT);
    if (phase !== 'holding' && phase !== 'ready') return;
    setPhase(held);
    if (held === 'idle') renderTimer();
  }
  function startTimer() {
    clearInterval(inspTimer);
    if (held !== 'inspect') inspPen = 0;
    setPhase('running');
    Sound.click();
    justSaved = false;
    document.body.classList.add('solving');
    $('#hint').textContent = 'Ketuk di mana saja untuk berhenti';
    t0 = performance.now();
    const tick = () => { digits(fmt(performance.now() - t0)); raf = requestAnimationFrame(tick); };
    tick();
    if (app) app.keepOn(true);
    else if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => (wake = w)).catch(() => {});
  }
  function stopTimer() {
    const t = Math.round(performance.now() - t0);
    cancelAnimationFrame(raf);
    if (app) app.keepOn(false);
    if (wake) { wake.release().catch(() => {}); wake = null; }
    Sound.click();
    const before = pbValue();
    solves.push({ t, p: inspPen === 2 ? 2 : 0, dnf: inspPen === 'dnf', s: scr, d: Date.now() });
    saveSolves();
    document.body.classList.remove('solving');
    setPhase('idle');
    justSaved = true;
    renderTimer();
    newScramble();
    const now = pbValue();
    if (before != null && now < before) { toast('PB baru! ' + fmt(now)); celebrate(); }
  }
  function celebrate() {
    const cols = Object.values(CFOP);
    for (let i = 0; i < 28; i++) {
      const e = document.createElement('i');
      e.className = 'confetti';
      e.style.background = cols[i % 6];
      e.style.setProperty('--x', (Math.random() - 0.5) * 340 + 'px');
      e.style.setProperty('--y', (Math.random() - 0.6) * 420 + 'px');
      document.body.appendChild(e);
      setTimeout(() => e.remove(), 1200);
    }
  }
  pad.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || e.button > 0) return;
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch { /* tidak apa-apa */ }
    press();
  });
  pad.addEventListener('pointerup', e => { if (!e.target.closest('button')) release(); });
  pad.addEventListener('pointercancel', () => { swallow = false; cancelHold(); });
  pad.addEventListener('contextmenu', e => e.preventDefault());
  const onTimer = () => !$('#v-timer').hidden && !sheetOpen && $('#splash').classList.contains('gone');
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') return closeSheet();
    if (phase === 'running') { e.preventDefault(); stopTimer(); swallow = true; return; }
    if (e.code === 'Space' && onTimer()) { e.preventDefault(); if (!e.repeat) press(); }
  });
  document.addEventListener('keyup', e => { if (onTimer() && (e.code === 'Space' || swallow)) { e.preventDefault(); release(); } });

  function resetInspect() {
    cancelHold();
    if (phase !== 'inspect') return;
    clearInterval(inspTimer);
    setPhase('idle');
    justSaved = false;
    renderTimer();
  }

  /* ---------- scramble sendiri ---------- */
  let draft = [], moreKeys = false;
  function renderCustom() {
    const base = ['U', 'R', 'F', 'D', 'L', 'B'], extra = ['M', 'E', 'S', 'x', 'y', 'z', 'u', 'r', 'f', 'd', 'l', 'b'];
    const keys = list => {
      let out = '';
      for (let i = 0; i < list.length; i += 6)
        for (const suf of ['', "'", '2']) out += list.slice(i, i + 6).map(m => `<button data-act="key" data-m="${m}${suf}">${m}${suf}</button>`).join('');
      return `<div class="keys">${out}</div>`;
    };
    openSheet('Scramble sendiri', `
      <div class="draft">${draft.join(' ') || '<span class="muted">Pencet notasi di bawah</span>'}</div>
      <div class="bignet">${C.netSVG(C.apply(C.SOLVED, draft.join(' ')), cfg.orient === 'white' ? WCA : CFOP)}</div>
      ${keys(base)}
      ${moreKeys ? keys(extra) : ''}
      <p><button class="link" data-act="moreKeys">${moreKeys ? 'Sembunyikan gerakan lain' : 'Tampilkan gerakan lain (M, x, y, dua lapis)'}</button></p>
      <div class="row actions">
        <button data-act="undo" ${draft.length ? '' : 'disabled'}>Undo</button>
        <button class="primary" data-act="done">Selesai</button>
      </div>`);
  }
  const rerenderCustom = () => { const y = $('#sheetBody').scrollTop; renderCustom(); $('#sheetBody').scrollTop = y; };

  /* ---------- riwayat ---------- */
  function renderHistory() {
    const v = $('#v-history');
    if (!solves.length) {
      v.innerHTML = '<div class="panel step"><b>Belum ada solve.</b><p>Buka tab Timer, tahan layar sampai angkanya hijau, lepas, lalu selesaikan rubikmu. Hasilnya muncul di sini.</p></div>';
      return;
    }
    const ok = solves.map(val).filter(isFinite), sum = ok.reduce((a, b) => a + b, 0);
    const cell = (k, x, cls = '') => `<div class="${cls}"><small>${k}</small><b>${x}</b></div>`;
    const recent = solves.slice(-60).map(val).filter(isFinite);
    let chart = '';
    if (recent.length > 1) {
      const lo = Math.min(...recent), hi = Math.max(...recent) || 1;
      const pts = recent.map((x, i) => `${(i / (recent.length - 1) * 296 + 2).toFixed(1)},${(hi === lo ? 40 : 74 - (x - lo) / (hi - lo) * 68).toFixed(1)}`);
      chart = `<div class="panel chart"><svg viewBox="0 0 300 80" preserveAspectRatio="none"><polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><small class="muted">Grafik ${recent.length} solve terakhir. Makin ke bawah makin cepat.</small></div>`;
    }
    const from = Math.max(0, solves.length - 300);
    let rows = '';
    for (let i = solves.length - 1; i >= from; i--)
      rows += `<button data-act="solve" data-i="${i}"><span>${i + 1}</span><span>${label(solves[i])}</span><span>${fmt(ao(5, i + 1))}</span><span>${fmt(ao(12, i + 1))}</span></button>`;
    v.innerHTML = `<div class="stats">
        ${cell('PB (waktu terbaik)', fmt(pbValue()), 'hero')}
        ${cell('Jumlah solve', solves.length)}${cell('Sum (total)', fmt(sum))}${cell('Rata-rata', ok.length ? fmt(sum / ok.length) : '-')}
        ${cell('ao5', fmt(ao(5)))}${cell('ao12', fmt(ao(12)))}${cell('Terburuk', ok.length ? fmt(Math.max(...ok)) : '-')}
        ${cell('ao5 terbaik', fmt(bestAo(5)))}${cell('ao12 terbaik', fmt(bestAo(12)))}${cell('DNF', solves.filter(s => s.dnf).length)}
        ${cell('ao50', fmt(ao(50)))}${cell('ao100', fmt(ao(100)))}${cell('mo3', solves.length < 3 ? '-' : fmt(solves.slice(-3).reduce((a, s) => a + val(s), 0) / 3))}
      </div>${chart}
      <div class="panel solves"><div class="th"><span>no</span><span>waktu</span><span>ao5</span><span>ao12</span></div>${rows}</div>
      ${from ? `<p class="muted">Yang ditampilkan 300 terbaru. Statistik menghitung semuanya.</p>` : ''}
      <div class="row"><button class="danger" data-act="askClear">Hapus semua riwayat</button></div>`;
  }
  function solveSheet(i) {
    const s = solves[i];
    openSheet('Solve no. ' + (i + 1), `
      <p class="big">${label(s)}</p>
      <p class="muted">${new Date(s.d).toLocaleString('id-ID')}</p>
      <div class="draft">${s.s}</div>
      <div class="row"><button data-act="iPlus" data-i="${i}">${s.p ? 'Batalkan +2' : '+2'}</button><button data-act="iDnf" data-i="${i}">${s.dnf ? 'Batalkan DNF' : 'DNF'}</button></div>
      <div class="row"><button data-act="iReuse" data-i="${i}">Ulangi scramble ini</button><button class="danger" data-act="iDel" data-i="${i}">Hapus</button></div>`);
  }
  const changed = () => { saveSolves(); renderTimer(); renderHistory(); };

  /* ---------- solver ---------- */
  const MODES = {
    full: ['Penuh', 'Menyelesaikan seluruh rubik dengan putaran sesedikit mungkin (sekitar 20).'],
    cross: ['Cross', 'Hanya cross putih di bawah, dengan putaran paling pendek (maksimal 8). Cocok untuk latihan cross cepat.'],
    f2l: ['F2L', 'Dua lapis pertama: cross dulu, lalu empat pasangan satu per satu.'],
    oll: ['OLL', 'Sampai sisi kuning jadi. Langkah sebelum OLL ditampilkan sebagai persiapan.'],
    pll: ['PLL', 'Sampai PLL. Langkah sebelum PLL ditampilkan sebagai persiapan.']
  };
  const FACE_AT = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
  const blank = () => [...Array(54)].map((_, i) => (i % 9 === 4 ? C.SOLVED[i] : null));
  let paint = load('zc.paint', blank()), brush = 'U', mode = 'full', undoStack = [], job = 0, sol = null, at = 0;
  if (!Array.isArray(paint) || paint.length !== 54) paint = blank();

  function buildNet() {
    let out = '';
    C.FACES.split('').forEach((f, fi) => {
      const [ox, oy] = FACE_AT[f];
      for (let i = 0; i < 9; i++) {
        const k = fi * 9 + i;
        out += `<button style="grid-column:${ox + i % 3 + 1};grid-row:${oy + (i / 3 | 0) + 1}" data-act="cell" data-k="${k}"${i === 4 ? ' class="center"' : ''}></button>`;
      }
    });
    $('#net').innerHTML = out;
  }
  function renderPaint() {
    $$('#net button').forEach(b => {
      const k = +b.dataset.k, c = paint[k], center = k % 9 === 4;
      b.style.background = c ? CFOP[c] : 'transparent';
      b.classList.toggle('filled', !!c);
      b.textContent = center ? c : '';
      b.setAttribute('aria-label', `${SISI[C.FACES[k / 9 | 0]]} kotak ${k % 9 + 1}: ${c ? NAMA[c] : 'kosong'}`);
    });
    $('#palette').innerHTML = [...'UDFBRL'].map(f => {
      const left = 9 - paint.filter(c => c === f).length;
      return `<button data-act="brush" data-c="${f}" class="${brush === f ? 'on' : ''}" style="background:${CFOP[f]}" aria-label="${NAMA[f]}, sisa ${left}">${left}</button>`;
    }).join('') + `<button data-act="brush" data-c="" class="erase ${brush ? '' : 'on'}">Hapus</button>`;
  }
  function renderModes() {
    $('#modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-act="mode" data-m="${k}" class="${k === mode ? 'on' : ''}">${m[0]}</button>`).join('');
    $('#modeInfo').textContent = MODES[mode][1];
  }

  let worker = null, noWorker = false, waiting = null;
  function runSolver(state, m) {
    return new Promise(res => {
      const direct = () => setTimeout(() => {
        try { res({ steps: S.solve(state, m) }); } catch (e) { res({ error: e.user ? e.message : 'Solver gagal. Cek lagi isian warnanya.' }); }
      }, 40);
      if (noWorker) return direct();
      try {
        if (waiting && worker) { worker.terminate(); worker = null; }
        if (!worker) worker = new Worker('worker.js');
        waiting = res;
        worker.onmessage = e => { waiting = null; res(e.data); };
        worker.onerror = () => { noWorker = true; worker = null; waiting = null; direct(); };
        worker.postMessage({ id: job, state, mode: m });
      } catch { noWorker = true; direct(); }
    });
  }
  async function trySolve() {
    const id = ++job;
    sol = null;
    const box = $('#result');
    const left = paint.filter(c => !c).length;
    if (left) { box.innerHTML = `<p class="muted">Pilih warna di atas, lalu ketuk kotaknya. Sisa ${left} kotak.</p>`; return; }
    box.innerHTML = '<div class="panel step"><b>Menghitung…</b></div>';
    const state = paint.join('');
    const r = await runSolver(state, mode);
    if (id !== job) return;
    if (r.error) { box.innerHTML = `<div class="panel error"><b>Belum bisa diselesaikan.</b><br>${r.error}</div>`; return; }
    const moves = [];
    r.steps.forEach(s => C.parse(s.moves).forEach(m => moves.push(m)));
    const states = [state];
    moves.forEach(m => states.push(C.apply(states[states.length - 1], [m])));
    sol = { steps: r.steps, moves, states };
    at = 0;
    renderResult();
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderResult() {
    let n = 0;
    const cards = sol.steps.map(s => {
      const list = C.parse(s.moves);
      const chips = list.map(m => `<button data-act="jump" data-n="${n++}">${C.moveName(m)}</button>`).join('');
      const prep = !s.focus && (mode === 'oll' || mode === 'pll' || mode === 'f2l');
      return `<div class="panel step ${s.focus ? 'focus' : ''} ${prep ? 'dim' : ''}">
        <header><b>${prep ? 'Persiapan: ' : ''}${s.title}</b><span>${list.length ? list.length + ' putaran' : ''}</span></header>
        <div class="moves">${chips}</div>
        ${s.note ? `<p>${s.note}</p>` : ''}
        ${s.alt && s.alt.length ? `<p>Cross lain yang sama pendek: <b>${s.alt.join('</b> atau <b>')}</b></p>` : ''}
        ${s.ref ? `<p><button class="link" data-act="zoom" data-type="${s.ref.type}" data-id="${s.ref.id}">Lihat rumus ${s.ref.type.toUpperCase()} ini</button></p>` : ''}
      </div>`;
    }).join('');
    $('#result').innerHTML = cards + (sol.moves.length ? '<div class="panel player" id="player"></div>' : '');
    renderPlayer();
  }
  const PART = {
    U: 'sisi atas', R: 'sisi kanan', F: 'sisi depan', D: 'sisi bawah', L: 'sisi kiri', B: 'sisi belakang',
    u: 'dua lapis atas', r: 'dua lapis kanan', f: 'dua lapis depan', d: 'dua lapis bawah', l: 'dua lapis kiri', b: 'dua lapis belakang',
    M: 'lapis tengah (searah L)', E: 'lapis tengah mendatar (searah D)', S: 'lapis tengah depan (searah F)',
    x: 'seluruh rubik (searah R)', y: 'seluruh rubik (searah U)', z: 'seluruh rubik (searah F)'
  };
  const explain = ([b, a]) => `Putar ${PART[b]} ${a === 2 ? 'dua kali (180°)' : a === 1 ? 'searah jarum jam' : 'berlawanan jarum jam'}`;
  function renderPlayer() {
    const p = $('#player');
    if (!p) return;
    const total = sol.moves.length, m = sol.moves[at];
    p.innerHTML = `${C.isoSVG(sol.states[at], CFOP)}
      <div class="what"><b>${m ? C.moveName(m) : 'Selesai!'}</b><small>${m ? `${at + 1} dari ${total}. ${explain(m)}.` : 'Semua langkah sudah dijalankan.'}</small>
      <div class="row"><button data-act="prev" ${at ? '' : 'disabled'}>Mundur</button><button class="primary" data-act="next" ${at < total ? '' : 'disabled'}>Lanjut</button></div></div>`;
    $$('#result .moves button').forEach((b, i) => { b.classList.toggle('done', i < at); b.classList.toggle('now', i === at); });
  }
  function setPaint(next) {
    undoStack.push(paint.slice());
    if (undoStack.length > 120) undoStack.shift();
    paint = next;
    save('zc.paint', paint);
    renderPaint();
    trySolve();
  }

  /* ---------- rumus ---------- */
  let algTab = 'f2l';
  const cubies = {};
  C.STK.forEach((s, i) => (cubies[s.p.join()] ||= []).push(i));
  const caseCache = {};
  function caseOf(type, id) {
    const key = type + id;
    if (caseCache[key]) return caseCache[key];
    const a = A[type].find(x => String(x.id) === String(id));
    const state = C.caseState(a.alg);
    const title = type === 'f2l' ? `F2L ${a.id}` : type === 'oll' ? `OLL ${a.id}${a.name ? ' ' + a.name : ''}` : `${a.id} Perm`;
    return (caseCache[key] = { a, state, title, type });
  }
  function arrows(state) {
    const cell = { c: [8, 6, 0, 2], e: [5, 7, 3, 1] };
    const now = S.toCubie(state);
    let best = null;
    for (const u of ['', 'U', 'U2', "U'"]) {
      const goal = S.toCubie(C.apply(C.SOLVED, u));
      let score = 0;
      for (let i = 0; i < 4; i++) score += (now.cp[i] === goal.cp[i] ? 1.1 : 0) + (now.ep[i] === goal.ep[i] ? 1 : 0);
      if (!best || score > best.score) best = { score, goal };
    }
    const list = [];
    for (const [kind, key] of [['c', 'cp'], ['e', 'ep']]) {
      const to = i => best.goal[key].indexOf(now[key][i]);
      for (let i = 0; i < 4; i++) {
        const t = to(i);
        if (t === i) continue;
        const both = to(t) === i;
        if (both && t < i) continue;
        list.push([cell[kind][i], cell[kind][t], both]);
      }
    }
    return list;
  }
  function picture(c) {
    if (c.type === 'f2l') {
      const s = [...c.state];
      Object.values(cubies).forEach(g => { if (g.some(i => c.state[i] === 'U')) g.forEach(i => (s[i] = 'x')); });
      return C.isoSVG(s.join(''), CFOP);
    }
    if (c.type === 'oll') return C.topSVG([...c.state].map(ch => (ch === 'U' ? 'U' : 'x')).join(''), CFOP);
    return C.topSVG(c.state, CFOP, arrows(c.state));
  }
  const join = list => (list.length > 1 ? list.slice(0, -1).join(', ') + ' dan ' + list[list.length - 1] : list[0]);
  /* penjelasan posisi awal, dibuat dari keadaan kubusnya */
  function startHint(c) {
    const s = c.state;
    if (c.type === 'f2l') {
      const find = cols => Object.values(cubies).find(g => g.length === cols.length && [...cols].every(x => g.some(i => s[i] === x)));
      const where = g => {
        const [x, y, z] = C.STK[g[0]].p;
        const h = [z === 1 ? 'depan' : z === -1 ? 'belakang' : '', x === 1 ? 'kanan' : x === -1 ? 'kiri' : ''].filter(Boolean).join(' ');
        return y === 1 ? 'di atas ' + h : 'di slotnya';
      };
      const corner = find('DFR'), edge = find('FR');
      const white = C.STK[corner.find(i => s[i] === 'D')].f;
      const edgeTop = edge.find(i => C.STK[i].f === 'U');
      const eText = edgeTop != null ? `warna atasnya ${NAMA[s[edgeTop]]}` : (edge.every(i => s[i] === C.STK[i].f) ? 'arahnya sudah benar' : 'arahnya terbalik');
      return `Hijau di depan, slot tujuan depan kanan. Sudut ${where(corner)}, putih menghadap ${SISI[white]}. Rusuk ${where(edge)}, ${eText}.`;
    }
    if (c.type === 'oll') {
      const sides = [['depan', [18, 19, 20]], ['kanan', [9, 10, 11]], ['belakang', [45, 46, 47]], ['kiri', [36, 37, 38]]]
        .map(([n, ids]) => [n, ids.filter(i => s[i] === 'U').length]).filter(x => x[1]).map(([n, k]) => `${k} di ${n}`);
      return sides.length ? `Putar lapis atas sampai kuning di samping: ${join(sides)}.` : 'Semua kuning samping tidak ada, cocokkan sisi atas dengan gambar.';
    }
    const found = { penuh: [], lampu: [], blok: [] };
    for (const [n, b] of [['depan', 18], ['kanan', 9], ['belakang', 45], ['kiri', 36]]) {
      const [p, q, r] = [s[b], s[b + 1], s[b + 2]];
      if (p === q && q === r) found.penuh.push(n);
      else if (p === r) found.lampu.push(n);
      else if (p === q || q === r) found.blok.push(n);
    }
    const parts = [];
    if (found.penuh.length) parts.push(`satu baris penuh sewarna di ${join(found.penuh)}`);
    if (found.lampu.length) parts.push(found.lampu.length === 4 ? 'sepasang sudut sewarna di semua sisi' : `sepasang sudut sewarna di ${join(found.lampu)}`);
    if (found.blok.length) parts.push(`blok 2 kotak di ${join(found.blok)}`);
    const tail = found.lampu.length === 4 ? ' Lalu putar sampai arah panahnya sama dengan gambar.' : '';
    return parts.length ? `Posisikan: ${parts.join('; ')}.${tail}` : 'Tidak ada pasangan sewarna di samping, ikuti arah panah.';
  }
  function renderAlgs() {
    $('#algTabs').innerHTML = [['f2l', 'F2L (41)'], ['oll', 'OLL (57)'], ['pll', 'PLL (21)']]
      .map(([k, n]) => `<button data-act="algTab" data-t="${k}" class="${k === algTab ? 'on' : ''}">${n}</button>`).join('');
    const card = id => {
      const c = caseOf(algTab, id);
      return `<button class="card panel" data-act="zoom" data-type="${algTab}" data-id="${id}">
        <span class="pic"><b>${c.title}</b>${picture(c)}</span>
        <span><small>${startHint(c)}</small><code>${c.a.alg}</code></span></button>`;
    };
    let groups;
    if (algTab === 'f2l') groups = A.f2lGroups.map((n, g) => [n, A.f2l.filter(a => a.group === g)]);
    else if (algTab === 'oll') {
      const kind = a => {
        const s = caseOf('oll', a.id).state, e = [1, 3, 5, 7].filter(i => s[i] === 'U').join();
        return e === '1,3,5,7' ? 0 : !e ? 3 : e === '1,7' || e === '3,5' ? 2 : 1;
      };
      groups = ['Rusuk sudah palang', 'Bentuk siku (2 rusuk bersebelahan)', 'Bentuk garis (2 rusuk berseberangan)', 'Titik (tidak ada rusuk kuning)']
        .map((n, g) => [n, A.oll.filter(a => kind(a) === g)]);
    } else {
      groups = [['Hanya rusuk bertukar', ['Ua', 'Ub', 'H', 'Z']], ['Hanya sudut bertukar', ['Aa', 'Ab', 'E']],
        ['Sudut dan rusuk bertukar', ['T', 'F', 'Ja', 'Jb', 'Ra', 'Rb', 'Y', 'V', 'Na', 'Nb', 'Ga', 'Gb', 'Gc', 'Gd']]]
        .map(([n, ids]) => [n, ids.map(id => ({ id }))]);
    }
    $('#algList').innerHTML = groups.map(([n, list]) => `<h3>${n}</h3>${list.map(a => card(a.id)).join('')}`).join('');
  }
  let demo = null;
  function zoom(type, id) {
    const c = caseOf(type, id), moves = C.parse(c.a.alg);
    const states = [c.state];
    moves.forEach(m => states.push(C.apply(states[states.length - 1], [m])));
    openSheet(c.title, `
      <div class="zoompics">${type === 'f2l' ? '' : `<div>${picture(c)}Tampak atas</div>`}<div><div id="live"></div>Tampak 3D</div></div>
      <p><b>Mulai dari:</b> kuning di atas. ${startHint(c)}</p>
      <div class="moves zoomalg">${moves.map((m, i) => `<button data-act="dJump" data-n="${i}">${C.moveName(m)}</button>`).join('')}</div>
      <p class="muted" id="demoText"></p>
      <div class="row"><button data-act="dPrev">Mundur</button><button class="primary" data-act="dPlay">Putar</button><button data-act="dNext">Lanjut</button></div>`, true);
    demo = { moves, states, at: 0, timer: null, type, c };
    onClose = () => { clearInterval(demo.timer); demo = null; };
    renderDemo();
  }
  function renderDemo() {
    const d = demo;
    let s = d.states[d.at];
    if (d.type === 'f2l') {
      const a = [...s];
      Object.values(cubies).forEach(g => { if (g.some(i => s[i] === 'U')) g.forEach(i => (a[i] = 'x')); });
      s = a.join('');
    }
    $('#live').innerHTML = C.isoSVG(s, CFOP);
    $$('#sheetBody .moves button').forEach((b, i) => { b.classList.toggle('done', i < d.at); b.classList.toggle('now', i === d.at); });
    const m = d.moves[d.at];
    $('#demoText').textContent = m ? `${C.moveName(m)}: ${explain(m)}.` : 'Selesai!';
  }
  function demoStop() { clearInterval(demo.timer); demo.timer = null; const b = $('[data-act="dPlay"]'); if (b) b.textContent = 'Putar'; }

  /* ---------- setelan ---------- */
  const WALLS = {
    none: ['Polos', 'none'],
    aurora: ['Aurora', 'radial-gradient(circle at 15% 15%, #36d1a0 0, transparent 55%), radial-gradient(circle at 90% 30%, #6a7dff 0, transparent 55%), radial-gradient(circle at 40% 95%, #b86bff 0, transparent 60%), linear-gradient(#10243a, #10243a)'],
    senja: ['Senja', 'linear-gradient(165deg, #2b2a6f, #a5488a 48%, #ff8e5e 78%, #ffd47a)'],
    laut: ['Laut', 'linear-gradient(180deg, #9ee7f2, #2f9fc4 45%, #12557f 75%, #0a2740)'],
    stiker: ['Stiker', 'conic-gradient(from 45deg, #ffd500 0 16.6%, #ff7d0d 0 33.3%, #dc2f2f 0 50%, #1a69de 0 66.6%, #0aa35a 0 83.3%, #f4f4f2 0)']
  };
  let wallURL = null;
  async function applyWall() {
    const w = $('#wallpaper');
    document.documentElement.style.setProperty('--dim', cfg.wall === 'none' ? 1 : cfg.dim / 100);
    if (cfg.wall !== 'photo') { w.style.backgroundImage = (WALLS[cfg.wall] || WALLS.none)[1]; return; }
    try {
      const blob = await fileGet('wall');
      if (!blob) return;
      if (wallURL) URL.revokeObjectURL(wallURL);
      wallURL = URL.createObjectURL(blob);
      w.style.backgroundImage = `url("${wallURL}")`;
    } catch { toast('Foto wallpaper tidak bisa dibuka.'); }
  }
  async function pickPhoto(file) {
    try {
      const url = URL.createObjectURL(file), img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, 1800 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.86));
      await filePut('wall', blob);
      cfg.wall = 'photo'; saveCfg();
      await applyWall(); renderSettings();
      toast('Wallpaper dipasang.');
    } catch { toast('Foto itu tidak bisa dipakai. Coba foto JPG atau PNG.'); }
  }
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const app = window.ZennApp || null; /* ada kalau dibuka lewat APK */
  const sysDark = () => (app ? app.isDark() : dark.matches);
  function applyTheme() {
    const t = cfg.theme === 'system' ? (sysDark() ? 'dark' : 'light') : cfg.theme;
    document.documentElement.dataset.theme = t;
    $('meta[name="theme-color"]').content = t === 'dark' ? '#0b0d11' : '#f3f5f8';
    if (app) app.setBars(t === 'dark');
  }
  dark.addEventListener('change', applyTheme);
  window.addEventListener('zenn-theme', applyTheme);
  function renderMusicBtn() { $('#musicBtn').innerHTML = icon(cfg.music ? 'music' : 'mute'); }
  const soundCfg = () => ({ click: cfg.click, clickVol: cfg.clickVol, music: cfg.music, musicVol: cfg.musicVol });

  function renderSettings() {
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, n]) => `<button data-act="cfg" data-key="${key}" data-v="${v}" class="${String(cfg[key]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const sw = (key, name) => `<label class="line">${name}<input type="checkbox" class="switch" data-key="${key}" ${cfg[key] ? 'checked' : ''}></label>`;
    const range = (key, name, max = 100) => `<label class="line">${name}<input type="range" min="0" max="${max}" value="${cfg[key]}" data-key="${key}"></label>`;
    const v = $('#v-settings'), y = v.scrollTop;
    v.innerHTML = `
      <h3>Tampilan</h3>${seg('theme', [['light', 'Terang'], ['dark', 'Gelap'], ['system', 'Ikut sistem']])}
      <h3>Wallpaper</h3>
      <div class="panel set">
        <div class="walls">${Object.entries(WALLS).map(([k, w]) => `<button data-act="wall" data-w="${k}" class="${cfg.wall === k ? 'on' : ''}" style="background-image:${w[1].replace(/"/g, "'")}">${w[0]}</button>`).join('')}</div>
        <div class="row" style="margin:0"><label class="btn ${cfg.wall === 'photo' ? 'primary' : ''}">Pilih foto dari galeri<input type="file" accept="image/*" id="photo"></label></div>
        ${range('dim', 'Samarkan wallpaper', 90)}
      </div>
      <h3>Suara</h3>
      <div class="panel set">
        ${sw('click', 'Suara klik tombol')}${range('clickVol', 'Volume klik')}
        ${sw('music', 'Backsound')}${range('musicVol', 'Volume backsound')}
        <div class="row" style="margin:0"><label class="btn">Pakai lagu dari HP<input type="file" accept="audio/*" id="song"></label><button data-act="defaultSong">Musik bawaan</button></div>
      </div>
      <h3>Timer</h3>
      <div class="panel set">
        ${sw('inspect', 'Inspeksi 15 detik')}
        <div>Lama tahan sebelum hijau${seg('hold', [[0, 'Langsung'], [300, '0,3 detik'], [550, '0,55 detik']])}</div>
        ${sw('preview', 'Tampilkan gambar scramble')}
        <div>Arah pegang saat scramble${seg('orient', [['white', 'Putih di atas (standar)'], ['yellow', 'Kuning di atas']])}</div>
      </div>
      <h3>Cadangan data</h3>
      <div class="row" style="margin:0"><button data-act="export">Unduh cadangan</button><label class="btn">Pulihkan<input type="file" accept=".json,application/json" id="restore"></label></div>
      <div class="panel about">
        <img src="logo.png" alt="Logo">
        <h2>Zenn Cube</h2>
        <p>Dibuat oleh <b>Zenn</b></p>
        <p>Credit: <b>Shnndy</b></p>
      </div>`;
    v.scrollTop = y;
  }
  document.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.key;
    if (!k || e.target.type !== 'range') return;
    cfg[k] = +e.target.value; saveCfg();
    if (k === 'dim') applyWall(); else Sound.set(soundCfg());
  });
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.classList.contains('switch')) {
      cfg[t.dataset.key] = t.checked; saveCfg();
      Sound.set(soundCfg());
      if (t.dataset.key === 'music' && t.checked) Sound.start();
      Sound.click(); renderMusicBtn(); setScramble(scr); renderTimer();
    } else if (t.id === 'photo' && t.files[0]) pickPhoto(t.files[0]);
    else if (t.id === 'song' && t.files[0]) {
      const f = t.files[0];
      if (f.size > 20e6) return toast('File lagunya terlalu besar (maksimal 20 MB).');
      try { await filePut('song', f); } catch { toast('Lagu tidak bisa disimpan, hanya dipakai sekarang.'); }
      cfg.music = true; saveCfg(); Sound.set(soundCfg()); Sound.custom(f); Sound.start();
      renderMusicBtn(); renderSettings(); toast('Backsound diganti.');
    } else if (t.id === 'restore' && t.files[0]) {
      try {
        const data = JSON.parse(await t.files[0].text());
        const list = data.solves.filter(s => Number.isFinite(s.t) && typeof s.s === 'string')
          .map(s => ({ t: s.t, p: s.p === 2 ? 2 : 0, dnf: !!s.dnf, s: C.str(C.parse(s.s)), d: +s.d || Date.now() }));
        const have = new Set(solves.map(s => s.d + ':' + s.t));
        const add = list.filter(s => !have.has(s.d + ':' + s.t));
        solves = solves.concat(add).sort((a, b) => a.d - b.d);
        justSaved = false; changed(); toast(`${add.length} solve dipulihkan.`);
      } catch { toast('File itu bukan cadangan Zenn Cube.'); }
      t.value = '';
    }
  });

  /* ---------- tab & semua tombol ---------- */
  function showTab(name) {
    resetInspect();
    $$('.view').forEach(v => (v.hidden = v.id !== 'v-' + name));
    $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    if (name === 'history') renderHistory();
    if (name === 'algs' && !$('#algList').childElementCount) renderAlgs();
    if (name === 'settings') renderSettings();
  }
  const ACT = {
    tab: d => showTab(d.tab),
    close: closeSheet,
    shuffle: () => { justSaved = false; clearInterval(inspTimer); setPhase('idle'); newScramble(); renderTimer(); },
    custom: () => { resetInspect(); draft = []; moreKeys = false; renderCustom(); },
    key: d => { draft.push(d.m); rerenderCustom(); },
    undo: () => { draft.pop(); rerenderCustom(); },
    moreKeys: () => { moreKeys = !moreKeys; rerenderCustom(); },
    done: () => { if (draft.length) { setScramble(draft.join(' ')); toast('Scramble kamu dipakai.'); } closeSheet(); },
    plus2: () => { const s = solves[solves.length - 1]; s.p = s.p ? 0 : 2; saveSolves(); renderTimer(); },
    dnf: () => { const s = solves[solves.length - 1]; s.dnf = !s.dnf; saveSolves(); renderTimer(); },
    delLast: () => { solves.pop(); justSaved = false; saveSolves(); renderTimer(); toast('Solve terakhir dihapus.'); },
    solve: d => solveSheet(+d.i),
    iPlus: d => { solves[d.i].p = solves[d.i].p ? 0 : 2; changed(); solveSheet(+d.i); },
    iDnf: d => { solves[d.i].dnf = !solves[d.i].dnf; changed(); solveSheet(+d.i); },
    iDel: d => { solves.splice(+d.i, 1); justSaved = false; changed(); closeSheet(); toast('Solve dihapus.'); },
    iReuse: d => { setScramble(solves[d.i].s); closeSheet(); showTab('timer'); },
    askClear: () => openSheet('Hapus semua riwayat?', `<p>${solves.length} solve akan hilang dan tidak bisa dikembalikan. Unduh cadangan dulu di Setelan kalau masih perlu.</p><div class="row"><button data-act="close">Batal</button><button class="danger" data-act="clearAll">Hapus semua</button></div>`),
    clearAll: () => { solves = []; justSaved = false; changed(); closeSheet(); toast('Riwayat dihapus.'); },

    mode: d => { mode = d.m; renderModes(); trySolve(); },
    brush: d => { brush = d.c; renderPaint(); },
    cell: d => {
      const k = +d.k;
      if (k % 9 === 4) return toast('Kotak tengah sudah tetap, itu patokan sisinya.');
      const color = brush || null;
      if (paint[k] === color) return;
      if (color && paint.filter(c => c === color).length >= 9) return toast(`Warna ${NAMA[color]} sudah 9 kotak.`);
      const next = paint.slice(); next[k] = color; setPaint(next);
    },
    sUndo: () => { if (!undoStack.length) return; paint = undoStack.pop(); save('zc.paint', paint); renderPaint(); trySolve(); },
    sClear: () => setPaint(blank()),
    sDemo: () => setPaint([...C.apply(C.SOLVED, C.scramble())]),
    howto: () => openSheet('Cara mengisi warna', `
      <p>Mulai dengan <b>kuning di atas</b> dan <b>hijau di depan</b>. Kotak tengah di gambar sudah terisi sebagai patokan: U atas, D bawah, F depan, B belakang, R kanan, L kiri.</p>
      <p><b>Depan (hijau):</b> salin apa yang kamu lihat.</p>
      <p><b>Kanan, belakang, kiri:</b> putar seluruh rubik ke samping (kuning tetap di atas) sampai sisi itu menghadapmu.</p>
      <p><b>Atas (kuning):</b> dari posisi awal, miringkan rubik ke arahmu sampai kuning terlihat penuh. Hijau ada di bawah.</p>
      <p><b>Bawah (putih):</b> dari posisi awal, miringkan menjauh sampai putih terlihat penuh. Hijau ada di atas.</p>
      <p>Setelah itu kembalikan ke posisi awal, baru ikuti notasinya.</p>`),
    jump: d => { at = +d.n; renderPlayer(); },
    prev: () => { if (at > 0) at--; renderPlayer(); },
    next: () => { if (at < sol.moves.length) at++; renderPlayer(); },

    algTab: d => { algTab = d.t; renderAlgs(); $('#v-algs').scrollTop = 0; },
    zoom: d => zoom(d.type, d.id),
    dJump: d => { demoStop(); demo.at = +d.n; renderDemo(); },
    dPrev: () => { demoStop(); if (demo.at > 0) demo.at--; renderDemo(); },
    dNext: () => { demoStop(); if (demo.at < demo.moves.length) demo.at++; renderDemo(); },
    dPlay: () => {
      if (demo.timer) return demoStop();
      if (demo.at >= demo.moves.length) demo.at = 0;
      renderDemo();
      $('[data-act="dPlay"]').textContent = 'Jeda';
      demo.timer = setInterval(() => { demo.at++; renderDemo(); if (demo.at >= demo.moves.length) demoStop(); }, 750);
    },

    cfg: d => {
      cfg[d.key] = d.key === 'hold' ? +d.v : d.v; saveCfg();
      applyTheme(); renderSettings(); setScramble(scr); renderTimer();
    },
    wall: d => { cfg.wall = d.w; saveCfg(); applyWall(); renderSettings(); },
    defaultSong: async () => { try { await fileDel('song'); } catch { /* abaikan */ } Sound.custom(null); Sound.start(); toast('Pakai musik bawaan.'); },
    export: () => {
      if (app) return app.saveText('zenn-cube-cadangan.json', JSON.stringify({ app: 'Zenn Cube', solves }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'Zenn Cube', solves })], { type: 'application/json' }));
      a.download = 'zenn-cube-cadangan.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  };
  document.addEventListener('click', e => {
    if (e.target.closest('button, label.btn') && e.target.tagName !== 'INPUT') Sound.click();
    const el = e.target.closest('[data-act]');
    if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el.dataset);
  });
  $('#musicBtn').addEventListener('click', () => {
    cfg.music = !cfg.music; saveCfg();
    Sound.set(soundCfg());
    if (cfg.music) Sound.start();
    renderMusicBtn();
    if (!$('#v-settings').hidden) renderSettings();
  });

  /* ---------- mulai ---------- */
  function enter() {
    Sound.unlock();
    Sound.start();
    Sound.click();
    $('#splash').classList.add('gone');
    $('#splash').tabIndex = -1;
    $('#splash').blur();
  }
  $('#splash').addEventListener('click', enter);
  $('#splash').addEventListener('keydown', e => { if (e.key === 'Enter') enter(); });

  $$('[data-icon]').forEach(i => (i.innerHTML = icon(i.dataset.icon)));
  $('[data-act="shuffle"]').innerHTML = icon('shuffle');
  $('[data-act="custom"]').innerHTML = icon('pencil');
  $('#sheet .head button').innerHTML = icon('close');
  Sound.set(soundCfg());
  applyTheme();
  applyWall();
  renderMusicBtn();
  newScramble();
  renderTimer();
  buildNet();
  renderPaint();
  renderModes();
  trySolve();
  showTab('timer');
  fileGet('song').then(f => f && Sound.custom(f)).catch(() => {});
  if (!app && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
