/* Zenn Cube — solver: penuh (dua tahap ala Kociemba), cross optimal, F2L, OLL, PLL */
(function (g) {
  'use strict';
  const C = g.Cube, A = g.ALGS;
  const FACES = 'URFDLB';
  const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
  const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  const CN = CF.map(f => f.map(i => FACES[i / 9 | 0]));
  const EN = EF.map(f => f.map(i => FACES[i / 9 | 0]));
  const WARNA = { U: 'kuning', R: 'oranye', F: 'hijau', D: 'putih', L: 'merah', B: 'biru' };
  const SISI = { U: 'atas', R: 'kanan', F: 'depan', D: 'bawah', L: 'kiri', B: 'belakang' };
  const fail = msg => { const e = new Error(msg); e.user = true; throw e; };
  const posName = cols => cols.map(f => SISI[f]).join('-');

  function toCubie(state) {
    const map = {};
    [4, 13, 22, 31, 40, 49].forEach((i, k) => (map[state[i]] = FACES[k]));
    const s = [...state].map(c => map[c]);
    for (const f of FACES) {
      const n = s.filter(c => c === f).length;
      if (n !== 9) fail(`Warna ${WARNA[f]} ada ${n} kotak, harusnya 9.`);
    }
    const cp = [], co = [], ep = [], eo = [];
    for (let i = 0; i < 8; i++) {
      const f = CF[i];
      let o = 0;
      while (o < 3 && s[f[o]] !== 'U' && s[f[o]] !== 'D') o++;
      const j = o === 3 ? -1 : CN.findIndex(c => c[0] === s[f[o]] && c[1] === s[f[(o + 1) % 3]] && c[2] === s[f[(o + 2) % 3]]);
      if (j < 0) fail(`Sudut ${posName(CN[i])} warnanya tidak mungkin ada (${f.map(k => WARNA[s[k]]).join(', ')}). Cek lagi stikernya.`);
      cp[i] = j; co[i] = o;
    }
    for (let i = 0; i < 12; i++) {
      const a = s[EF[i][0]], b = s[EF[i][1]];
      let j = EN.findIndex(e => e[0] === a && e[1] === b), o = 0;
      if (j < 0) { j = EN.findIndex(e => e[1] === a && e[0] === b); o = 1; }
      if (j < 0) fail(`Rusuk ${posName(EN[i])} warnanya tidak mungkin ada (${WARNA[a]}, ${WARNA[b]}). Cek lagi stikernya.`);
      ep[i] = j; eo[i] = o;
    }
    return { cp, co, ep, eo };
  }
  const parity = p => {
    let n = 0;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) n++;
    return n & 1;
  };
  function validate(state) {
    const c = toCubie(state);
    const dobel = 'Ada potongan yang muncul dua kali. Biasanya ada satu sisi yang diisi terbalik/miring — cek lagi.';
    if (new Set(c.cp).size !== 8 || new Set(c.ep).size !== 12) fail(dobel);
    if (c.co.reduce((a, b) => a + b) % 3) fail('Ada satu sudut yang terpelintir. Cek stiker sudut (atau sudut rubikmu memang terputar, putar balik dulu).');
    if (c.eo.reduce((a, b) => a + b) % 2) fail('Ada satu rusuk yang terbalik. Cek stiker rusuk (atau rusuk rubikmu memang terbalik).');
    if (parity(c.cp) !== parity(c.ep)) fail('Ada dua potongan yang tertukar. Cek lagi isian warnanya.');
    return c;
  }

  const NAMES = [];
  for (const f of FACES) NAMES.push(f, f + '2', f + "'");
  const MOVE = NAMES.map(n => toCubie(C.apply(C.SOLVED, n)));
  const compose = (a, m) => ({
    cp: m.cp.map(i => a.cp[i]), co: m.cp.map((i, k) => (a.co[i] + m.co[k]) % 3),
    ep: m.ep.map(i => a.ep[i]), eo: m.ep.map((i, k) => (a.eo[i] + m.eo[k]) % 2)
  });
  const skip = (f, last) => f === last || f === last - 3;

  /* ---------- CROSS optimal ---------- */
  let crossT = null;
  const EM = MOVE.map(m => {
    const t = new Uint8Array(24);
    for (let p = 0; p < 12; p++) for (let o = 0; o < 2; o++) {
      const i = m.ep.indexOf(p);
      t[p * 2 + o] = i * 2 + ((o + m.eo[i]) % 2);
    }
    return t;
  });
  const cIdx = e => ((e[0] * 24 + e[1]) * 24 + e[2]) * 24 + e[3];
  function initCross() {
    if (crossT) return;
    crossT = new Uint8Array(331776).fill(255);
    let front = [[8, 10, 12, 14]];
    crossT[cIdx(front[0])] = 0;
    for (let d = 1; front.length; d++) {
      const next = [];
      for (const e of front) for (let m = 0; m < 18; m++) {
        const n = [EM[m][e[0]], EM[m][e[1]], EM[m][e[2]], EM[m][e[3]]];
        const k = cIdx(n);
        if (crossT[k] === 255) { crossT[k] = d; next.push(n); }
      }
      front = next;
    }
  }
  function crossSolutions(state, want = 3) {
    initCross();
    const c = toCubie(state);
    const start = [4, 5, 6, 7].map(j => { const p = c.ep.indexOf(j); return p * 2 + c.eo[p]; });
    const out = [], path = [];
    (function dfs(e, d, last) {
      if (out.length >= want) return;
      if (!d) { out.push(path.map(m => NAMES[m]).join(' ')); return; }
      for (let m = 0; m < 18; m++) {
        const f = m / 3 | 0;
        if (skip(f, last)) continue;
        const n = [EM[m][e[0]], EM[m][e[1]], EM[m][e[2]], EM[m][e[3]]];
        if (crossT[cIdx(n)] !== d - 1) continue;
        path.push(m); dfs(n, d - 1, f); path.pop();
      }
    })(start, crossT[cIdx(start)], -9);
    return out;
  }

  /* ---------- F2L / OLL / PLL ---------- */
  const SLOTS = [
    { c: 4, e: 8, nama: 'hijau–oranye' }, { c: 7, e: 11, nama: 'oranye–biru' },
    { c: 6, e: 10, nama: 'biru–merah' }, { c: 5, e: 9, nama: 'merah–hijau' }
  ];
  const Y = { R: 'B', B: 'L', L: 'F', F: 'R' };
  const conj = (alg, k) => C.parse(alg).map(([b, a]) => { for (let i = 0; i < k; i++) b = Y[b] || b; return [b, a]; });
  const AUF = ['', 'U', 'U2', "U'"];
  const crossDone = c => [4, 5, 6, 7].every(i => c.ep[i] === i && !c.eo[i]);
  const pairDone = (c, k) => {
    const s = SLOTS[k];
    return c.cp[s.c] === s.c && !c.co[s.c] && c.ep[s.e] === s.e && !c.eo[s.e];
  };
  const ready = (c, k) => {
    const s = SLOTS[k], cp = c.cp.indexOf(s.c), ep = c.ep.indexOf(s.e);
    return (cp < 4 || cp === s.c) && (ep < 4 || ep === s.e);
  };
  const f2lDone = state => { const c = toCubie(state); return crossDone(c) && [0, 1, 2, 3].every(k => pairDone(c, k)); };

  function bestPair(s, c) {
    let best = null;
    for (let k = 0; k < 4; k++) {
      if (pairDone(c, k) || !ready(c, k)) continue;
      for (const algo of A.f2l) for (const u of AUF) {
        const mv = C.simplify([...C.parse(u), ...conj(algo.alg, k)]);
        if (best && mv.length >= best.mv.length) continue;
        if (pairDone(toCubie(C.apply(s, mv)), k)) best = { k, mv, id: algo.id };
      }
    }
    return best;
  }
  function extract(s, c) {
    const open = [0, 1, 2, 3].filter(k => !pairDone(c, k));
    const trig = [];
    for (const k of open) for (const t of ["R U R'", "R U' R'", "R U2 R'"])
      for (const u of AUF) trig.push([...C.parse(u), ...conj(t, k)]);
    let front = [[]];
    for (let d = 0; d < 3; d++) {
      const next = [];
      for (const p of front) for (const t of trig) {
        const mv = [...p, ...t];
        const x = toCubie(C.apply(s, mv));
        if (open.some(k => ready(x, k))) return C.simplify(mv);
        if (d < 1) next.push(mv);
      }
      front = next;
    }
    return C.simplify(trig[0]);
  }
  function solveF2L(state) {
    let s = state, pre = [];
    const steps = [];
    for (let guard = 0; guard < 20; guard++) {
      const c = toCubie(s);
      if ([0, 1, 2, 3].every(k => pairDone(c, k))) break;
      const b = bestPair(s, c);
      if (b) {
        s = C.apply(s, b.mv);
        const mv = C.simplify([...pre, ...b.mv]);
        steps.push({ kind: 'f2l', title: `F2L pasangan ${SLOTS[b.k].nama}`, moves: C.str(mv), ref: { type: 'f2l', id: b.id },
          note: pre.length ? 'Di awal ada gerakan untuk mengeluarkan potongan yang nyangkut.' : '' });
        pre = [];
      } else {
        const mv = extract(s, c);
        s = C.apply(s, mv); pre = pre.concat(mv);
      }
    }
    return { state: s, steps };
  }
  function solveOLL(s) {
    const done = t => t.slice(0, 9) === t[4].repeat(9);
    if (done(s)) return { state: s, step: { kind: 'oll', title: 'OLL', moves: '', note: 'Sisi kuning sudah jadi.' } };
    let best = null;
    for (const o of A.oll) for (const u of AUF) {
      const mv = [...C.parse(u), ...C.parse(o.alg)];
      if (best && mv.length >= best.mv.length) continue;
      const t = C.apply(s, mv);
      if (done(t) && f2lDone(t)) best = { mv, t, o };
    }
    return { state: best.t, step: { kind: 'oll', title: `OLL ${best.o.id}${best.o.name ? ' · ' + best.o.name : ''}`, moves: C.str(best.mv), ref: { type: 'oll', id: best.o.id } } };
  }
  function solvePLL(s) {
    for (const u of AUF) {
      const t = C.apply(s, u);
      if (C.isSolved(t)) return { state: t, step: { kind: 'pll', title: 'PLL', moves: u, note: u ? 'PLL sudah benar, tinggal luruskan lapisan atas.' : 'Sudah jadi.' } };
    }
    let best = null;
    for (const p of A.pll) for (const a of AUF) {
      const head = [...C.parse(a), ...C.parse(p.alg)];
      const mid = C.apply(s, head);
      for (const b of AUF) {
        const mv = [...head, ...C.parse(b)];
        if (best && mv.length >= best.mv.length) continue;
        const t = C.apply(mid, b);
        if (C.isSolved(t)) best = { mv, t, p };
      }
    }
    return { state: best.t, step: { kind: 'pll', title: `PLL ${best.p.id} Perm`, moves: C.str(best.mv), ref: { type: 'pll', id: best.p.id } } };
  }

  /* ---------- Solver penuh: dua tahap ---------- */
  let T = null;
  const perm = (a, base) => {
    let r = 0;
    for (let i = 0; i < a.length; i++) {
      let n = 0;
      for (let j = i + 1; j < a.length; j++) if (a[j] < a[i]) n++;
      r = r * (a.length - i) + n;
    }
    return r;
  };
  const unperm = (r, n, base) => {
    const d = [];
    for (let i = 1; i <= n; i++) { d.unshift(r % i); r = r / i | 0; }
    const pool = [...Array(n).keys()];
    return d.map(i => pool.splice(i, 1)[0] + base);
  };
  const P2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
  function prune(nA, nB, mA, mB, nm, a0, b0) {
    const t = new Uint8Array(nA * nB).fill(255);
    t[a0 * nB + b0] = 0;
    for (let d = 0, added = 1; added; d++) {
      added = 0;
      for (let i = 0; i < t.length; i++) {
        if (t[i] !== d) continue;
        const a = i / nB | 0, b = i % nB;
        for (let m = 0; m < nm; m++) {
          const j = mA[a * nm + m] * nB + mB[b * nm + m];
          if (t[j] === 255) { t[j] = d + 1; added++; }
        }
      }
    }
    return t;
  }
  function init() {
    if (T) return;
    const masks = [], mIdx = new Int16Array(4096);
    for (let m = 0; m < 4096; m++) {
      let n = 0;
      for (let i = 0; i < 12; i++) n += m >> i & 1;
      if (n === 4) { mIdx[m] = masks.length; masks.push(m); }
    }
    const tw = new Uint16Array(2187 * 18), fl = new Uint16Array(2048 * 18), sl = new Uint16Array(495 * 18);
    for (let v = 0; v < 2187; v++) {
      const o = [];
      let x = v, sum = 0;
      for (let i = 6; i >= 0; i--) { o[i] = x % 3; sum += o[i]; x = x / 3 | 0; }
      o[7] = (3 - sum % 3) % 3;
      MOVE.forEach((m, k) => { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + (o[m.cp[i]] + m.co[i]) % 3; tw[v * 18 + k] = r; });
    }
    for (let v = 0; v < 2048; v++) {
      const o = [];
      let x = v, sum = 0;
      for (let i = 10; i >= 0; i--) { o[i] = x & 1; sum += o[i]; x >>= 1; }
      o[11] = sum & 1;
      MOVE.forEach((m, k) => { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + (o[m.ep[i]] + m.eo[i]) % 2; fl[v * 18 + k] = r; });
    }
    masks.forEach((mask, v) => MOVE.forEach((m, k) => {
      let n = 0;
      for (let i = 0; i < 12; i++) if (mask >> m.ep[i] & 1) n |= 1 << i;
      sl[v * 18 + k] = mIdx[n];
    }));
    const cpm = new Uint16Array(40320 * 10), udm = new Uint16Array(40320 * 10), spm = new Uint16Array(24 * 10);
    for (let v = 0; v < 40320; v++) {
      const p = unperm(v, 8, 0);
      P2.forEach((mi, k) => {
        const m = MOVE[mi];
        cpm[v * 10 + k] = perm(m.cp.map(i => p[i]));
        udm[v * 10 + k] = perm(m.ep.slice(0, 8).map(i => p[i]));
      });
    }
    for (let v = 0; v < 24; v++) {
      const p = unperm(v, 4, 8);
      P2.forEach((mi, k) => (spm[v * 10 + k] = perm(MOVE[mi].ep.slice(8).map(i => p[i - 8]))));
    }
    const SL0 = mIdx[0xf00];
    T = {
      mIdx, tw, fl, sl, cpm, udm, spm, SL0,
      p1a: prune(2187, 495, tw, sl, 18, 0, SL0), p1b: prune(2048, 495, fl, sl, 18, 0, SL0),
      p2a: prune(40320, 24, cpm, spm, 10, 0, 0), p2b: prune(40320, 24, udm, spm, 10, 0, 0)
    };
  }
  function solveFull(state, budget = 1500) {
    const c = validate(state);
    if (C.isSolved(state)) return '';
    init();
    const sol = [], sol2 = [], end = Date.now() + budget;
    let best = null, max = 30;
    function ph2(cp, ud, sp, d, last) {
      if (!d) return !cp && !ud && !sp;
      for (let k = 0; k < 10; k++) {
        const f = P2[k] / 3 | 0;
        if (skip(f, last)) continue;
        const a = T.cpm[cp * 10 + k], b = T.udm[ud * 10 + k], s = T.spm[sp * 10 + k];
        if (T.p2a[a * 24 + s] >= d || T.p2b[b * 24 + s] >= d) continue;
        sol2.push(P2[k]);
        if (ph2(a, b, s, d - 1, f)) return true;
        sol2.pop();
      }
      return false;
    }
    function tryPh2() {
      let x = c;
      for (const m of sol) x = compose(x, MOVE[m]);
      const cp = perm(x.cp), ud = perm(x.ep.slice(0, 8)), sp = perm(x.ep.slice(8));
      const last = sol.length ? sol[sol.length - 1] / 3 | 0 : -9;
      const limit = Math.min(max - sol.length, best ? 12 : 18);
      for (let d = Math.max(T.p2a[cp * 24 + sp], T.p2b[ud * 24 + sp]); d <= limit; d++) {
        sol2.length = 0;
        if (ph2(cp, ud, sp, d, last)) {
          best = [...sol, ...sol2];
          max = best.length - 1;
          break;
        }
      }
      return best && (Date.now() > end || best.length <= 19);
    }
    function ph1(t, f, s, d, last) {
      if (!d) {
        if (t || f || s !== T.SL0 || (sol.length && P2.includes(sol[sol.length - 1]))) return false;
        return tryPh2();
      }
      for (let m = 0; m < 18; m++) {
        const face = m / 3 | 0;
        if (skip(face, last)) continue;
        const a = T.tw[t * 18 + m], b = T.fl[f * 18 + m], q = T.sl[s * 18 + m];
        if (T.p1a[a * 495 + q] >= d || T.p1b[b * 495 + q] >= d) continue;
        sol.push(m);
        const stop = ph1(a, b, q, d - 1, face);
        sol.pop();
        if (stop) return true;
      }
      return false;
    }
    let t = 0, f = 0, mask = 0;
    for (let i = 0; i < 7; i++) t = t * 3 + c.co[i];
    for (let i = 0; i < 11; i++) f = f * 2 + c.eo[i];
    c.ep.forEach((e, i) => { if (e >= 8) mask |= 1 << i; });
    for (let d = 0; d <= 20; d++) {
      if (ph1(t, f, T.mIdx[mask], d, -9)) break;
      if (best && (Date.now() > end || d >= best.length)) break;
    }
    return best.map(m => NAMES[m]).join(' ');
  }

  /* ---------- pintu masuk ---------- */
  function solve(state, mode) {
    validate(state);
    if (mode === 'full') {
      const moves = solveFull(state);
      return [{ kind: 'full', title: 'Selesaikan semua', moves, focus: true, note: moves ? '' : 'Rubiknya sudah jadi.' }];
    }
    const sols = crossSolutions(state, mode === 'cross' ? 4 : 1);
    const cross = { kind: 'cross', title: 'White cross', moves: sols[0], note: sols[0] ? '' : 'Cross putih sudah jadi.' };
    if (mode === 'cross') {
      cross.focus = true;
      cross.alt = sols.slice(1);
      return [cross];
    }
    const steps = [cross];
    const f = solveF2L(C.apply(state, sols[0]));
    steps.push(...f.steps);
    if (mode === 'f2l') {
      if (!f.steps.length) steps.push({ kind: 'f2l', title: 'F2L', moves: '', note: 'F2L sudah jadi.' });
      steps.forEach(s => (s.focus = s.kind === 'f2l'));
      return steps;
    }
    const o = solveOLL(f.state);
    steps.push(o.step);
    if (mode === 'pll') steps.push(solvePLL(o.state).step);
    steps.forEach(s => (s.focus = s.kind === mode));
    return steps;
  }

  g.Solver = { solve, solveFull, crossSolutions, validate, toCubie, init, initCross, WARNA, SISI };
})(typeof self !== 'undefined' ? self : globalThis);
