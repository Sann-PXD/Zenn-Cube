/* Zenn Cube — mesin kubus 3x3: notasi, gerakan, scramble, dan gambar */
(function (g) {
  'use strict';
  const FACES = 'URFDLB';
  const SOLVED = [...FACES].map(f => f.repeat(9)).join('');
  const DEF = {
    U: { n: [0, 1, 0], at: (r, c) => [c - 1, 1, r - 1] },
    R: { n: [1, 0, 0], at: (r, c) => [1, 1 - r, 1 - c] },
    F: { n: [0, 0, 1], at: (r, c) => [c - 1, 1 - r, 1] },
    D: { n: [0, -1, 0], at: (r, c) => [c - 1, -1, 1 - r] },
    L: { n: [-1, 0, 0], at: (r, c) => [-1, 1 - r, c - 1] },
    B: { n: [0, 0, -1], at: (r, c) => [1 - c, 1 - r, -1] }
  };
  const STK = [];
  for (const f of FACES)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) STK.push({ f, p: DEF[f].at(r, c), n: DEF[f].n });
  const key = (p, n) => p.join() + '|' + n.join();
  const IDX = new Map(STK.map((s, i) => [key(s.p, s.n), i]));

  function rot([x, y, z], axis, dir) {
    if (axis === 0) return dir < 0 ? [x, z, -y] : [x, -z, y];
    if (axis === 1) return dir < 0 ? [-z, y, x] : [z, y, -x];
    return dir < 0 ? [y, -x, z] : [-y, x, z];
  }
  const hi = v => v === 1, lo = v => v === -1, mid = v => v === 0, all = () => true;
  const MOVES = {
    U: [1, -1, hi], D: [1, 1, lo], R: [0, -1, hi], L: [0, 1, lo], F: [2, -1, hi], B: [2, 1, lo],
    M: [0, 1, mid], E: [1, 1, mid], S: [2, -1, mid],
    x: [0, -1, all], y: [1, -1, all], z: [2, -1, all],
    u: [1, -1, v => v >= 0], d: [1, 1, v => v <= 0], r: [0, -1, v => v >= 0],
    l: [0, 1, v => v <= 0], f: [2, -1, v => v >= 0], b: [2, 1, v => v <= 0]
  };
  const PERM = {};
  for (const [name, [axis, dir, pick]] of Object.entries(MOVES)) {
    const one = STK.map((_, i) => i);
    STK.forEach((s, i) => {
      if (pick(s.p[axis])) one[IDX.get(key(rot(s.p, axis, dir), rot(s.n, axis, dir)))] = i;
    });
    const two = one.map(i => one[i]);
    PERM[name] = [null, one, two, two.map(i => one[i])];
  }

  function parse(alg) {
    if (Array.isArray(alg)) return alg;
    const out = [];
    const re = /([URFDLBMESxyzurfdlb])(w?)([2']*)/g;
    let m;
    while ((m = re.exec(alg))) {
      const base = m[2] ? m[1].toLowerCase() : m[1];
      out.push([base, m[3].includes('2') ? 2 : m[3].includes("'") ? 3 : 1]);
    }
    return out;
  }
  const moveName = ([b, a]) => b + ['', '', '2', "'"][a];
  const str = list => list.map(moveName).join(' ');
  function apply(state, alg) {
    let s = state;
    for (const [b, a] of parse(alg)) {
      const p = PERM[b][a];
      let n = '';
      for (let i = 0; i < 54; i++) n += s[p[i]];
      s = n;
    }
    return s;
  }
  const invert = alg => parse(alg).slice().reverse().map(([b, a]) => [b, 4 - a]);

  const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
  function simplify(alg) {
    const out = [];
    for (const [b, a] of parse(alg)) {
      let i = out.length - 1;
      if (i >= 1 && out[i][0] === OPP[b] && out[i - 1][0] === b) i--;
      if (i >= 0 && out[i][0] === b) {
        const t = (out[i][1] + a) % 4;
        if (t) out[i] = [b, t]; else out.splice(i, 1);
      } else out.push([b, a]);
    }
    return out;
  }

  const ROTS = [];
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"])
    for (const b of ['', 'y', 'y2', "y'"]) ROTS.push((a + ' ' + b).trim());
  const centers = s => [4, 13, 22, 31, 40, 49].map(i => s[i]).join('');
  /* posisi awal sebuah kasus: kalau alg dijalankan dari sini, kubus jadi */
  function caseState(alg) {
    const inv = invert(alg);
    for (const q of ROTS) {
      const s = apply(apply(SOLVED, q), inv);
      if (centers(s) === FACES) return s;
    }
    return apply(SOLVED, inv);
  }
  const isSolved = s => [0, 9, 18, 27, 36, 45].every(k => s.slice(k, k + 9) === s[k + 4].repeat(9));

  function scramble(len = 21) {
    const f = 'URFDLB', out = [];
    while (out.length < len) {
      const b = f[Math.random() * 6 | 0];
      const p = out.length ? out[out.length - 1][0] : '';
      const q = out.length > 1 ? out[out.length - 2][0] : '';
      if (b === p || (b === q && p === OPP[b])) continue;
      out.push([b, 1 + (Math.random() * 3 | 0)]);
    }
    return str(out);
  }

  /* ---------- gambar SVG ---------- */
  const fill = (pal, c) => pal[c] || 'var(--sticker-off)';
  const rect = (x, y, w, h, color, extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.16}" fill="${color}" stroke="#000" stroke-opacity=".3" stroke-width="${Math.min(w, h) * 0.07}" ${extra}/>`;

  function netSVG(state, pal) {
    const at = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
    let out = '';
    [...FACES].forEach((f, fi) => {
      const [ox, oy] = at[f];
      const gx = ox / 3 * 0.18, gy = oy / 3 * 0.18;
      for (let i = 0; i < 9; i++)
        out += rect(ox + gx + i % 3 + 0.04, oy + gy + (i / 3 | 0) + 0.04, 0.92, 0.92, fill(pal, state[fi * 9 + i]));
    });
    return `<svg viewBox="0 0 12.6 9.4" aria-label="Gambar rubik">${out}</svg>`;
  }

  /* tampak atas (OLL / PLL). Bagian bawah gambar = sisi depan */
  const SIDE = {
    back: [47, 46, 45], front: [18, 19, 20], left: [36, 37, 38], right: [11, 10, 9]
  };
  function topSVG(state, pal, arrows) {
    let out = '';
    for (let i = 0; i < 9; i++) out += rect(i % 3 * 10 + 5.5, (i / 3 | 0) * 10 + 5.5, 9, 9, fill(pal, state[i]));
    for (let i = 0; i < 3; i++) {
      out += rect(i * 10 + 6, 0.8, 8, 3.6, fill(pal, state[SIDE.back[i]]));
      out += rect(i * 10 + 6, 35.6, 8, 3.6, fill(pal, state[SIDE.front[i]]));
      out += rect(0.8, i * 10 + 6, 3.6, 8, fill(pal, state[SIDE.left[i]]));
      out += rect(35.6, i * 10 + 6, 3.6, 8, fill(pal, state[SIDE.right[i]]));
    }
    if (arrows) {
      const xy = i => [i % 3 * 10 + 10, (i / 3 | 0) * 10 + 10];
      for (const [a, b, both] of arrows) {
        const [x1, y1] = xy(a), [x2, y2] = xy(b);
        const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
        const sx = x1 + ux * 2, sy = y1 + uy * 2, ex = x2 - ux * 2, ey = y2 - uy * 2;
        const head = (px, py, vx, vy) =>
          `<path d="M${px} ${py}L${px - vx * 3 - vy * 1.8} ${py - vy * 3 + vx * 1.8}L${px - vx * 3 + vy * 1.8} ${py - vy * 3 - vx * 1.8}Z" fill="#111"/>`;
        out += `<line x1="${sx + (both ? ux * 2 : 0)}" y1="${sy + (both ? uy * 2 : 0)}" x2="${ex - ux * 2}" y2="${ey - uy * 2}" stroke="#111" stroke-width="1.1"/>`;
        out += head(ex, ey, ux, uy);
        if (both) out += head(sx, sy, -ux, -uy);
      }
    }
    return `<svg viewBox="0 0 40 40" aria-label="Tampak atas">${out}</svg>`;
  }

  /* tampak 3D (atas, depan, kanan) + lipatan sisi kiri & belakang lapisan atas */
  function isoSVG(state, pal) {
    const P = ([x, y, z]) => `${((x - z) * 0.866).toFixed(2)},${((x + z) * 0.5 - y).toFixed(2)}`;
    let out = '';
    STK.forEach((s, i) => {
      const flap = (s.f === 'L' || s.f === 'B') && s.p[1] === 1;
      if (!'URF'.includes(s.f) && !flap) return;
      const k = flap ? 1.25 : 0.5;
      const c = s.p.map((v, a) => v + s.n[a] * k);
      const axes = [0, 1, 2].filter(a => !s.n[a]);
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const q = c.slice();
        q[axes[0]] += u * 0.45; q[axes[1]] += v * 0.45;
        return P(q);
      }).join(' ');
      out += `<polygon points="${pts}" fill="${fill(pal, state[i])}" stroke="#16181d" stroke-width="0.09" stroke-linejoin="round" ${flap ? 'opacity="0.92"' : ''}/>`;
    });
    return `<svg viewBox="-3.8 -3.7 7.6 7" aria-label="Gambar rubik 3D">${out}</svg>`;
  }

  g.Cube = { FACES, SOLVED, STK, PERM, parse, str, moveName, apply, invert, simplify, caseState, isSolved, scramble, netSVG, topSVG, isoSVG };
})(typeof self !== 'undefined' ? self : globalThis);
