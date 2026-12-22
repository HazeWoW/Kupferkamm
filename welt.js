'use strict';
/* Kupferkamm – 3D-Welt (WebGL 2, ohne fremde Bibliotheken) */
const Welt = (() => {
  let gl, cv, P, PS, PP, ok = false, zeitT = 0, W = 1, H = 1, schatten = true, tagModus = 'auto', nachtW = 0;
  const kam = { x: 2, z: 16, d: 205, rot: -.32, zx: 2, zz: 16, zd: 205, schub: 0, folge: null, schnitt: 0, schnittZ: 0, hoch: 0 };
  const meshes = {}, inst = {}, puffer = [], rauch = [], lichter = [];
  let gebaut = '';

  /* ---------- Mathe ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let x = 0; for (let k = 0; k < 4; k++) x += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = x; } return o; };
  const lage = (x, y, z, ry = 0, rx = 0, sc = 1, rz = 0) => { const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx), e = Math.cos(rz), f = Math.sin(rz);
    return [(a * e + b * d * f) * sc, c * f * sc, (-b * e + a * d * f) * sc, 0, (-a * f + b * d * e) * sc, c * e * sc, (b * f + a * d * e) * sc, 0, b * c * sc, -d * sc, a * c * sc, 0, x, y, z, 1]; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  let saat = 7; const zuf = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  const rausch = (x, z) => { const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };

  /* ---------- Formen ---------- */
  class Form {
    constructor() { this.v = []; this.o = [0, 0, 0, 0]; }
    an(x, y, z, r = 0) { this.o = [x, y, z, r]; return this; }
    p(x, y, z, c, e) { const [ox, oy, oz, r] = this.o; if (r) { const a = Math.cos(r), b = Math.sin(r); [x, z] = [x * a + z * b, -x * b + z * a]; } this.v.push(x + ox, y + oy, z + oz, c[0], c[1], c[2], e || 0); }
    tri(a, b, c, f, e) { if (typeof f === 'string') f = hex(f); this.p(...a, f, e); this.p(...b, f, e); this.p(...c, f, e); return this; }
    quad(a, b, c, d, f, e) { return this.tri(a, b, c, f, e).tri(a, c, d, f, e); }
    box(x, y, z, a, b, c, f, e) { const X = x - a / 2, Y = y, Z = z - c / 2, U = X + a, V = Y + b, S = Z + c; if (typeof f === 'string') f = hex(f);   // y = Unterkante
      return this.quad([X, Y, Z], [U, Y, Z], [U, V, Z], [X, V, Z], f, e).quad([X, Y, S], [U, Y, S], [U, V, S], [X, V, S], f, e).quad([X, Y, Z], [X, Y, S], [X, V, S], [X, V, Z], f, e).quad([U, Y, Z], [U, Y, S], [U, V, S], [U, V, Z], f, e).quad([X, V, Z], [U, V, Z], [U, V, S], [X, V, S], f, e).quad([X, Y, Z], [U, Y, Z], [U, Y, S], [X, Y, S], f, e); }
    zyl(x, y, z, r, h, f, { n = 10, r2 = r, ax = 'y', e = 0, deckel = true } = {}) { if (typeof f === 'string') f = hex(f);
      const q = (a, rr, t) => { const c = Math.cos(a) * rr, d = Math.sin(a) * rr; return ax === 'y' ? [x + c, y + t, z + d] : ax === 'z' ? [x + c, y + d, z + t] : [x + t, y + c, z + d]; };
      for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.quad(q(a, r, 0), q(b, r, 0), q(b, r2, h), q(a, r2, h), f, e); if (deckel) { this.tri(q(0, 0, h), q(a, r2, h), q(b, r2, h), f, e); this.tri(q(0, 0, 0), q(a, r, 0), q(b, r, 0), f, e); } } return this; }
    kugel(x, y, z, r, f, { n = 8, m = 5, sy = 1, halb = false, e = 0 } = {}) { if (typeof f === 'string') f = hex(f); const a0 = halb ? 0 : -Math.PI / 2;
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = (u, w) => { const a = u / n * 6.2832, b = a0 + (Math.PI / 2 - a0) * w / m; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r * sy, z + Math.sin(a) * Math.cos(b) * r]; }; this.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), f, e); } return this; }
    dach(x, y, z, a, h, c, f, gf) { const X = a / 2, Z = c / 2; f = typeof f === 'string' ? hex(f) : f; gf = gf ? hex(gf) : f;   // First entlang x
      this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y + h, z], [x - X, y + h, z], f).quad([x - X, y, z - Z], [x + X, y, z - Z], [x + X, y + h, z], [x - X, y + h, z], f);
      const i = X - .25; return this.tri([x - i, y, z - Z], [x - i, y, z + Z], [x - i, y + h, z], gf).tri([x + i, y, z - Z], [x + i, y, z + Z], [x + i, y + h, z], gf); }
    rad(r, dick, zaehne, f, naben = '#5b4326') { // Zahnrad in der xy-Ebene
      const n = zaehne * 2; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, R = i % 2 ? r : r * .82, q = (w, rr, z) => [Math.cos(w) * rr, Math.sin(w) * rr, z];
        this.quad(q(a, r * .6, dick), q(a, R, dick), q(b, R, dick), q(b, r * .6, dick), f).quad(q(a, R, 0), q(a, R, dick), q(b, R, dick), q(b, R, 0), f).quad(q(a, r * .6, 0), q(a, r * .6, dick), q(b, r * .6, dick), q(b, r * .6, 0), f);
        if (i % 2 === 0) this.quad(q(b, R, 0), q(b, R, dick), q(b, r, dick), q(b, r, 0), f), this.quad(q(a, R, 0), q(a, R, dick), q(a, r, dick), q(a, r, 0), f); }
      for (let i = 0; i < 4; i++) { const w = i * Math.PI / 4, c = Math.cos(w), s = Math.sin(w), b = r * .08, l = r * .63; this.quad([-c * l - s * b, -s * l + c * b, dick * .7], [c * l - s * b, s * l + c * b, dick * .7], [c * l + s * b, s * l - c * b, dick * .7], [-c * l + s * b, -s * l - c * b, dick * .7], f); }
      return this.zyl(0, 0, 0, r * .2, dick * 1.4, naben, { ax: 'z', n: 8 }); }
  }
  const F = { ziegel: '#8c4a35', ziegel2: '#a35c40', dunkel: '#3b3230', eisen: '#50565a', stahl: '#7d8588', messing: '#cf9f45', kupfer: '#b8653a', patina: '#4f9483', holz: '#7a5436', holz2: '#94693f', creme: '#dfcfae', fenster: '#f3c777', schiefer: '#47525a', stein: '#8b8174', leder: '#5e3d2b' };

  /* ---------- Gelände ---------- */
  const BX = 0, BZ = -8, BR = 26.5, BH = 37;
  const roh = (x, z) => {
    const dx = x - BX, dz = z - BZ, w = Math.atan2(dz, dx), d = Math.hypot(dx, dz) / (1 + .07 * Math.sin(w * 5 + 1) + .05 * Math.sin(w * 9)), m = 1 - d / BR;
    let h = (rausch(x * .11 + 9, z * .11) - .5) * .7;
    if (m > 0) h += BH * Math.pow(m, 1.12) * (.86 + .3 * rausch(x * .17, z * .17)) + Math.min(1, m * 6) * (rausch(x * .5, z * .5) - .5) * 2.6;
    const hg = (hx, hz, r, hh) => { const q = 1 - Math.hypot(x - hx, z - hz) / r; return q > 0 ? hh * q * q * (3 - 2 * q) * (.8 + .4 * rausch(x * .25, z * .25)) : 0; };
    h += hg(-57, -22, 15, 11) + hg(-52, -50, 17, 8) + hg(52, -52, 18, 9) + hg(8, -62, 14, 5) + hg(60, 40, 11, 4) + hg(-60, 22, 9, 4) + hg(-66, 62, 14, 17) + hg(66, 62, 14, 17);
    const s = 1 - Math.hypot((x - 48) / 13, (z + 8) / 15); if (s > 0) h -= Math.min(3, s * 9);
    return h;
  };
  /* ---------- Strecken: geschlossene Kurven, [x, y, z] ---------- */
  const PUNKTE = {
    erz: [[-15, .7, 21.5], [-23, .7, 18], [-30, .7, 7], [-31.5, .7, -9], [-24, .7, -29], [-8, .7, -38], [10, .7, -38], [25, .7, -29], [32, .7, -10], [30.5, .7, 9], [23, .7, 23], [12, .7, 30], [2, .7, 30], [-6, .7, 26.5]],
    kohle: [[-49, .7, -19], [-51.5, .7, -4], [-51, .7, 16], [-46.5, .7, 34], [-43, .7, 44], [-39, .7, 56], [-26, .7, 63.5], [0, .7, 66], [26, .7, 64.5], [43, 1.2, 54], [51, 3.6, 36], [54, 6.4, 16], [54.5, 7, -8], [50, 6.6, -30], [36, 5.4, -47], [12, 3.6, -52], [-14, 2, -53], [-36, 1, -46], [-46, .7, -33]],
    wasser: [[39, .7, 13], [43.5, .7, 25], [40, .7, 42], [30, .7, 55], [8, .7, 58.5], [-12, .7, 57.5], [-22, .7, 51], [-25.5, .7, 42], [-28, 1.5, 32], [-35, 3.8, 22], [-39.5, 6.6, 9], [-36.5, 8.4, -4], [-27, 9, -17], [-17, 9.2, -28], [-1, 9.4, -33], [16, 9.2, -28.5], [26, 8.8, -17], [32, 7.6, -7], [36.5, 4.4, 2]],
    handel: [[22, 6, 61.2], [6, 6, 62.2], [-12, 6, 61.6], [-28, 6, 60.2], [-44, 6, 61.6], [-60, 6, 62], [-84, 6, 74], [-44, 6, 112], [0, 6, 118], [44, 6, 112], [84, 6, 74], [60, 6, 62], [46, 6, 61.8], [34, 6, 61]],
    gipfel: [[-8.6, 24.6, -7], [-6.5, 23.2, .6], [-8.6, 19.4, 5.6], [-13.2, 15.2, 9], [-18.2, 11.4, 13], [-20.8, 8.6, 20], [-17, 6.7, 28.6], [-9, 6, 33], [2, 6, 33.8], [14, 6, 33.4], [22.4, 6.5, 29.6], [25.8, 7.3, 20], [24.2, 8.5, 9], [20.8, 10, -1], [17.2, 12.2, -9.8], [12.4, 14.9, -17.2], [4.4, 17.6, -20.6], [-4.8, 20.4, -18.6], [-9.4, 23, -13]],
    stadt: [[-44, .7, 78], [-20, .7, 78], [4, .7, 78], [28, .7, 78], [45, .7, 78.6], [52, .7, 85], [52.6, .7, 98], [49, .7, 108], [40, .7, 111.4], [24, .7, 111.6], [11, .7, 110.4], [5, .7, 105], [2, .7, 98.6], [-5, .7, 94.6], [-20, .7, 94], [-42, .7, 94], [-51, .7, 91.4], [-52.6, .7, 84.6]]
  };
  const STATION = { erz: [[-13, 21.5], [9, 30.5]], kohle: [[-49.2, -17], [-43, 44]], wasser: [[39.6, 15], [-25.3, 43]], handel: [[20, 61.3], [0, 118]], gipfel: [[-8.4, -5.4], [8.6, 33.7]], stadt: [[-16, 94], [7, 78]] };
  const BAHN = {};
  function strecke(pk) {
    const n = pk.length, q = []; for (let i = 0; i < n; i++) for (let j = 0; j < 30; j++) { const t = j / 30, a = pk[(i + n - 1) % n], b = pk[i], c = pk[(i + 1) % n], d = pk[(i + 2) % n];
      q.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
    const l = [0]; for (let i = 1; i <= q.length; i++) { const a = q[i - 1], b = q[i % q.length]; l.push(l[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
    const L = l[q.length], N = Math.round(L / .5), s = []; let i = 0;
    for (let k = 0; k < N; k++) { const d = k / N * L; while (l[i + 1] < d) i++; const t = (d - l[i]) / (l[i + 1] - l[i] || 1), a = q[i], b = q[(i + 1) % q.length]; s.push([0, 1, 2].map(m => a[m] + (b[m] - a[m]) * t)); }
    return { L, N, s, bei(d) { d = ((d % L) + L) % L; const f = d / L * N, i = Math.floor(f) % N, t = f - Math.floor(f), a = s[i], b = s[(i + 1) % N], c = s[(i + 3) % N], e = s[(i + N - 2) % N];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, ry: Math.atan2(c[0] - e[0], c[2] - e[2]), rx: -Math.atan2(c[1] - e[1], Math.hypot(c[0] - e[0], c[2] - e[2])) }; },
      nah(x, z) { let m = 1e9, r = 0; s.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[2] - z); if (d < m) { m = d; r = i; } }); return r / N * L; } };
  }
  const laengen = {};
  for (const k in PUNKTE) { const b = BAHN[k] = strecke(PUNKTE[k]); b.a = b.nah(...STATION[k][0]); b.b = b.nah(...STATION[k][1]); b.ab = (b.b - b.a + b.L) % b.L; laengen[k] = { ab: b.ab, zurueck: b.L - b.ab }; }
  const alleP = Object.keys(BAHN).filter(k => k !== 'handel').map(k => BAHN[k]).flatMap(b => b.s.filter((_, i) => i % 3 === 0));
  function hoehe(x, z) { let h = roh(x, z), best = 1e9, y = 0; for (const p of alleP) { const d = (p[0] - x) * (p[0] - x) + (p[2] - z) * (p[2] - z); if (d < best && (p[1] < 1.4 || h > p[1] - .6)) { best = d; y = p[1]; } }
    best = Math.sqrt(best); if (best < 6) { const t = Math.max(0, Math.min(1, (best - 2.1) / 3.4)), s = t * t * (3 - 2 * t), ziel = y - .5; h = ziel + (h - ziel) * s; } return h; }
  const draussen = p => Math.abs(p.x ?? p[0]) > 61.8 || (p.z ?? p[2]) > 70;   // hinter dem Tunnel
  const imBerg = (x, z) => Math.hypot(x - BX, z - BZ) < BR * 1.12;

  function gelaende(lang) {
    const g = new Form(), b = new Form(), X0 = -66, X1 = 66, Z0 = -66, Z1 = lang ? 123 : 82.5, st = 1.5, nx = (X1 - X0) / st, nz = Math.round((Z1 - Z0) / st), hh = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hh.push(hoehe(X0 + i * st, Z0 + j * st));
    const pt = (i, j) => [X0 + i * st, hh[j * (nx + 1) + i], Z0 + j * st];
    const farbe = (x, y, z, steil) => {
      const r = rausch(x * .35, z * .35), hof = (x > -21 && x < 36 && z > 33 && z < 57) || Math.hypot(x + 34, z - 41) < 11, m = (a, b, t) => { a = hex(a); b = hex(b); t = Math.max(0, Math.min(1, t)); return a.map((v, i) => v + (b[i] - v) * t); };
      if (Math.hypot((x - 48) / 13, (z + 8) / 15) < 1.02 && y < .1) return hex('#6f7a66');
      if (hof) return m('#7d7064', '#675b51', r * 1.4);
      if (imBerg(x, z) && y > 1.6) { const c = m('#7d5a45', '#96705a', r * 1.3 + steil * .2), t = (y - 23 + r * 9) / 8, u = rausch(x * .22 + 40, z * .3) > .68 ? .55 : 0; return m('#000000', '#ffffff', 0) && (t > 0 || u ? (() => { const p = hex('#5a9a88'), q = Math.max(u, Math.min(1, t)); return c.map((v, i) => v + (p[i] - v) * q); })() : (y < 7 ? c.map((v, i) => v + (hex('#7d8052')[i] - v) * (7 - y) / 9) : c)); }
      if (y > 3) return m('#6f6e47', '#7f6a4e', (y - 3) / 5 + r * .3);
      return m('#6b6f45', '#877a4c', r * 1.3);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = pt(i, j), c = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1);
      for (const t of (i + j) % 2 ? [[a, c, d], [a, d, e]] : [[a, c, e], [c, d, e]]) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3, s = Math.max(...t.map(p => p[1])) - Math.min(...t.map(p => p[1])); (imBerg(x, z) ? b : g).tri(...t, farbe(x, y, z, s)); }
    }
    // Rand wie bei einem Modell auf einer Platte
    const rand = (p, q) => { g.quad([p[0], -2.2, p[2]], [q[0], -2.2, q[2]], q, p, '#5d4a3a'); g.quad([p[0], -4, p[2]], [q[0], -4, q[2]], [q[0], -2.2, q[2]], [p[0], -2.2, p[2]], '#3f322b'); };
    for (let i = 0; i < nx; i++) { rand(pt(i, 0), pt(i + 1, 0)); rand(pt(i, nz), pt(i + 1, nz)); } for (let j = 0; j < nz; j++) { rand(pt(0, j), pt(0, j + 1)); rand(pt(nx, j), pt(nx, j + 1)); }
    const mx = 0, mz = (Z0 + Z1) / 2; const ZL = Z1 - Z0 + 6; g.box(mx, -6.4, mz, 138, 2.4, ZL, '#4a2f20'); g.box(mx, -4.1, Z1 + 1.4, 137, .5, 1, F.messing); g.box(mx, -4.1, Z0 - 1.4, 137, .5, 1, F.messing); g.box(X0 - 1.4, -4.1, mz, 1, .5, ZL - 1, F.messing); g.box(X1 + 1.4, -4.1, mz, 1, .5, ZL - 1, F.messing);
    for (const x of [-67.4, 67.4]) for (const z of [Z0 - 1.4, Z1 + 1.4]) g.zyl(x, -4.2, z, 1.6, 1.2, F.messing, { n: 12 });
    // Boden unter dem aufgeklappten Berg
    return [g, b];
  }

  /* ---------- Gleise ---------- */
  function gleis(b, zahn) {
    const f = new Form(), n = b.N, hol = hex('#5a4030'), sch = hex('#767d80');
    for (let i = 0; i < n; i += 2) { const p = b.s[i], q = b.s[(i + 2) % n], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, u = dz / l, v = -dx / l;
      if (b === BAHN.handel && draussen(p)) continue;
      const s = (o, h, w) => [w[0] + u * o, w[1] + h, w[2] + v * o], hoch = p[1] - hoehe(p[0], p[2]) > 1.3;
      f.quad(s(-1.5, -.16, p), s(1.5, -.16, p), s(1.5, -.16, q), s(-1.5, -.16, q), hoch ? '#6d4c37' : '#74675a');
      if (hoch) for (const o of [-1.5, 1.5]) { f.quad(s(o, -.75, p), s(o, .5, p), s(o, .5, q), s(o, -.75, q), F.kupfer); }
      else for (const o of [-1.5, 1.5]) f.quad(s(o, -.16, p), s(o, -.16, q), s(o * 1.5, -.75, q), s(o * 1.5, -.75, p), '#695d50');
      f.an(p[0], p[1] - .16, p[2], Math.atan2(dx, dz)).box(0, 0, 0, 2.1, .12, .42, hol).an(0, 0, 0);
      if (zahn) { f.quad(s(-.16, .02, p), s(.16, .02, p), s(.16, .02, q), s(-.16, .02, q), F.messing); f.an(p[0], p[1], p[2], Math.atan2(dx, dz)).box(0, 0, 0, .3, .22, .4, F.messing).an(0, 0, 0); }
      for (const o of [-.72, .72]) { f.quad(s(o - .07, .12, p), s(o + .07, .12, p), s(o + .07, .12, q), s(o - .07, .12, q), sch); f.quad(s(o + .07, -.1, p), s(o + .07, .12, p), s(o + .07, .12, q), s(o + .07, -.1, q), sch); }
    }
    for (let i = 0; i < n; i += 9) { const p = b.s[i], q = b.s[(i + 1) % n]; if (b === BAHN.handel && draussen(p)) continue; if (b === BAHN.gipfel) { const K = KIPP.erz[0]; if (Math.hypot(p[0] - K.x, p[2] - K.z) < 4.2 || (p[0] > EB[0] + 1.6 && p[0] < K.x && p[2] > 31)) continue; } const g = Math.max(roh(p[0], p[2]) < -1 ? -3 : hoehe(p[0], p[2]), -3); if (p[1] - g < 1.3) continue;
      if (Object.values(BAHN).some(o => o !== b && o.s.some(r => r[1] < p[1] - 1 && Math.hypot(r[0] - p[0], r[2] - p[2]) < 2.2))) continue;
      f.an(p[0], 0, p[2], Math.atan2(q[0] - p[0], q[2] - p[2])); const h = p[1] - g - .7;
      f.box(0, g, 0, 3, .7, 1.7, F.stein); for (const o of [-.95, .95]) f.box(o, g, 0, .5, h, .7, F.ziegel); f.box(0, g + h * .5, 0, 1.7, .3, .4, F.messing); f.box(0, g + h - .1, 0, 2.9, .5, 1.2, F.ziegel2); f.an(0, 0, 0); }
    return f;
  }

  /* ---------- Fahrzeuge (Blick nach +z) ---------- */
  function lok(farbe, st) { const f = new Form(), m = F.messing;
    f.box(0, .45, 0, 1.5, .35, 4.2, F.dunkel).zyl(0, 1.45, -.4, .68, 2.5, farbe, { ax: 'z', n: 12 }); for (const z of [-.2, .8, 1.8]) f.zyl(0, 1.45, z, .73, .16, m, { ax: 'z', n: 12 });
    f.zyl(0, 1.45, 2.1, .6, .2, F.eisen, { ax: 'z', n: 12 }).zyl(0, 1.45, 2.3, .2, .12, m, { ax: 'z', n: 8 }).zyl(0, 2, 1.55, .2, .95, F.dunkel, { r2: .24 }).zyl(0, 2.9, 1.55, .24, .3, m, { r2: .42 });
    f.kugel(0, 2.05, .55, .36, m, { halb: true, sy: 1.3 }).box(0, .8, -1.35, 1.6, 1.7, 1.5, farbe).box(0, 2.5, -1.35, 1.85, .14, 1.85, st > 1 ? m : F.dunkel).box(0, 1.6, -1.35, 1.64, .6, .8, F.fenster, 1).box(0, .5, 2.2, 1.5, .3, .3, m).zyl(0, 1.95, 2.25, .2, .3, '#ffe1a0', { ax: 'z', e: 1, n: 8 });
    if (st > 0) { for (const x of [-.78, .78]) f.zyl(x, 1.1, -.3, .16, 1.9, F.kupfer, { ax: 'z', n: 7 }); f.zyl(0, 2.05, -.2, .11, .6, F.kupfer, { n: 6 }); }
    if (st > 1) { f.zyl(.38, 2, 1.1, .13, .9, m, { n: 7 }).zyl(-.38, 2, 1.1, .13, .9, m, { n: 7 }).box(0, 2.64, -1.35, .3, .35, 1.4, F.kupfer); }
    return f; }
  function wagen(farbe, art) { const f = new Form(); f.box(0, .42, 0, 1.2, .25, 2.2, F.dunkel);
    if (art === 'tank') { f.zyl(0, 1.25, -1.02, .66, 2.04, farbe, { ax: 'z', n: 12 }); for (const z of [-.75, 0, .65]) f.zyl(0, 1.25, z, .7, .12, F.messing, { ax: 'z', n: 12 }); f.zyl(0, 1.85, 0, .25, .3, F.messing, { n: 8 }); }
    else if (art === 'person') { f.box(0, .67, 0, 1.5, .75, 2.3, farbe).box(0, 1.42, 0, 1.36, .7, 2.1, F.fenster, 1); for (const z of [-1.1, -.4, .4, 1.1]) f.box(0, 1.42, z, 1.5, .7, .12, F.holz2); f.box(0, 2.12, 0, 1.7, .16, 2.5, F.patina).box(0, 1.38, 0, 1.56, .1, 2.36, F.messing); }
    else if (art === 'kasten') { f.box(0, .67, 0, 1.45, .9, 2.1, farbe).box(0, 1.57, 0, 1.6, .14, 2.25, F.messing).box(0, .9, 0, 1.5, .5, .7, F.leder); for (const z of [-.95, .95]) f.box(0, .67, z, 1.55, .95, .12, F.messing); }
    else { const c = hex(farbe); f.quad([-.55, .65, -.9], [.55, .65, -.9], [.8, 1.5, -1.05], [-.8, 1.5, -1.05], c).quad([-.55, .65, .9], [.55, .65, .9], [.8, 1.5, 1.05], [-.8, 1.5, 1.05], c).quad([-.55, .65, -.9], [-.55, .65, .9], [-.8, 1.5, 1.05], [-.8, 1.5, -1.05], c).quad([.55, .65, -.9], [.55, .65, .9], [.8, 1.5, 1.05], [.8, 1.5, -1.05], c).box(0, .62, 0, 1.1, .06, 1.8, F.dunkel);
      for (const z of [-1.03, 1.03]) f.box(0, 1.42, z, 1.65, .12, .1, F.messing); for (const x of [-.8, .8]) f.box(x, 1.42, 0, .1, .12, 2.1, F.messing); }
    for (const z of [-.7, .7]) for (const x of [-.72, .62]) f.zyl(x, .38, z, .36, .1, F.stahl, { ax: 'x', n: 10 }); return f; }

  /* ---------- Gebäude ---------- */
  const schlot = (f, x, z, y, h, r = .55) => f.zyl(x, y, z, r * 1.25, h, F.ziegel, { r2: r, n: 10 }).zyl(x, y + h * .55, z, r * 1.2, .25, F.messing, { n: 10 }).zyl(x, y + h, z, r * 1.25, .4, F.dunkel, { n: 10 });
  function haus(f, x, z, a, h, c, { w = F.ziegel, d = F.schiefer, dh = 2, fe = 3, y = 0 } = {}) { f.box(x, y - .6, z, a + .4, 1, c + .4, F.stein).box(x, y, z, a, h, c, w).dach(x, y + h, z, a + .8, dh, c + .9, d, w).box(x, y + h - .15, z, a + .2, .25, c + .2, F.messing);
    for (let i = 0; i < fe; i++) { const u = x - a / 2 + a * (i + .5) / fe; for (const s of [-1, 1]) { f.box(u, y + h * .32, z + s * c / 2, a / fe * .5, h * .42, .14, F.fenster, 1); f.box(u, y + h * .28, z + s * c / 2, a / fe * .6, .16, .3, F.creme); } }
    for (const s of [-1, 1]) f.box(x + s * a / 2, y + h * .32, z, .14, h * .42, c * .34, F.fenster, 1); }
  const rohrw = (f, x1, z1, x2, y, r = .22) => { f.zyl(x1, y, z1, r, x2 - x1, F.kupfer, { ax: 'x', n: 8 }); for (let x = x1; x <= x2 + .01; x += (x2 - x1) / 3) f.zyl(x - .08, y, z1, r * 1.4, .16, F.messing, { ax: 'x', n: 8 }); };
  // Ort, Radius zum Antippen, Schornsteine [x,z,h], Zahnräder [x,y,z,r]
  const ORT = {
    schmelz: { x: 3, z: 39.5, r: 5, halb: 5, raeder: [{ p: [-3.6, 2.6, 3.25], n: 11, kette: [[6, .75]], an: 'balg' }], schlot: [[3.2, -1.5, 8], [1, -1.5, 7], [4.4, .8, 9], [-1.2, -1.6, 10]] },
    zahnrad: { x: -12, z: 39.5, r: 4.5, halb: 4.2, raeder: [{ p: [0, 5.2, 3.2], n: 18, kette: [[10, -.72], [11, 3.75]], an: 'hammer' }], schlot: [[-2.8, -1.3, 7], [2.8, -1.4, 6], [0, -2, 8]] },
    rohr: { x: 18, z: 39.5, r: 4.5, halb: 4.2, raeder: [{ p: [-2.9, 2.6, 3.65], n: 11, kette: [[6, .4]], an: 'pumpe' }], schlot: [[2.8, -1.4, 7], [.6, -1.6, 8], [-1.6, -1.5, 6]] },
    glas: { x: 29, z: 43, r: 4, halb: 1, raeder: [{ p: [-2.7, 2.3, 3.2], n: 8, kette: [], an: 'balg' }], schlot: [[0, 0, 9.5]] },
    fein: { x: -9, z: 50, r: 4, raeder: [{ p: [-2.5, 2.5, 2.75], n: 8, kette: [], an: 'pumpe' }, { p: [2.5, 2.6, 2.75], n: 8, kette: [[5, 2.6]], an: 'hammer' }], schlot: [[2.7, -1.2, 6], [-2.6, -1.2, 6]] },
    halle: { x: 9, z: 50.3, r: 5.5, halb: 6.4, raeder: [{ p: [-4.6, 3.1, 3.85], n: 13, kette: [[9, -.3]], an: 'pumpe' }, { p: [4.9, 3.3, 3.85], n: 13, kette: [], an: 'hammer' }], schlot: [[-5, -2, 8], [5, -2, 8], [0, -2.5, 10]] },
    lager: { x: 23.5, z: 50.5, r: 3.6, halb: 2.8, raeder: [], schlot: [] },
    kessel: { x: -34, z: 40.5, r: 5, raeder: [], schlot: [[-3.5, -2.4, 13], [3.5, -2.4, 13], [0, -3, 15]] },
    auto: { x: -43.8, z: 19, r: 5, raeder: [{ p: [.4, 4.3, 2.75], n: 10, kette: [[6, -.5]], an: 'hammer' }], schlot: [[3, -1.4, 7]] }, rathaus: { x: 28, z: 90.4, r: 8, raeder: [], schlot: [] },
    warte: { x: 0, z: -8, r: 5, raeder: [], schlot: [] },
    kohle: { x: -54.5, z: -17, r: 6, raeder: [], schlot: [] }, wasser: { x: 40.5, z: 4, r: 6, raeder: [], schlot: [] }
  };
  const ZR = n => n * .11;   // Radius eines Zahnrads mit n Zähnen, so passen alle ineinander
  const rn = l => [5, 15, 30, 40, 50, 60, 72].filter(x => l >= x).length + 1;
  // Anbauten ab Stufe 4: a = Breite, h = Höhe der Wand, c = Tiefe, dz = Versatz
  function anbau(f, st, a, h, c, dz = 0) {
    if (st >= 4) { for (const s of [-1, 1]) { const x = s * a * .36; f.zyl(x, h + 1, dz - c * .3, .75, 2.4, s > 0 ? F.kupfer : F.messing, { n: 10 }).kugel(x, h + 3.4, dz - c * .3, .75, F.messing, { halb: true }).zyl(x, h + 2.2, dz - c * .3, .82, .18, F.dunkel, { n: 10 }); } f.zyl(-a * .36, h + 2.7, dz - c * .3, .18, a * .72, F.kupfer, { ax: 'x', n: 7 }); }
    if (st >= 5) { f.box(0, h * .92, dz + c * .5 + .55, a * .94, .16, 1.1, F.eisen).box(0, h * .92 + .85, dz + c * .5 + 1.05, a * .94, .1, .1, F.messing); for (let i = 0; i <= 5; i++) f.box((i / 5 - .5) * a * .92, h * .92, dz + c * .5 + 1.05, .1, .9, .1, F.messing); for (const s of [-1, 1]) f.box(s * a * .42, 0, dz + c * .5 + .95, .2, h * .92, .2, F.eisen); }
    if (st >= 6) { const x = a * .22; f.box(x, h, dz - c * .05, a * .26, 4.4, c * .42, F.ziegel2).box(x, h + 4.4, dz - c * .05, a * .3, .25, c * .48, F.messing).kugel(x, h + 4.6, dz - c * .05, a * .13, F.patina, { halb: true, n: 10 }).zyl(x, h + 4.6 + a * .13, dz - c * .05, .07, 1.2, F.messing, { n: 5 }); for (const s of [-1, 1]) f.box(x + s * a * .06, h + 2.5, dz - c * .05 + c * .21, a * .07, 1.3, .12, F.fenster, 1); }
    if (st >= 7) { const x = -a * .2; f.box(x, h + .6, dz, .4, 4.2, .4, F.eisen).an(x, h + 4.8, dz, .6).box(1.6, 0, 0, 5.4, .3, .35, F.messing).box(-1.6, -.4, 0, 1, .9, .9, F.eisen).zyl(3.8, -1.8, 0, .04, 1.8, F.dunkel, { n: 4 }).box(3.8, -2.4, 0, .8, .7, .8, F.holz2).an(0, 0, 0); }
    if (st >= 8) { for (let i = 0; i < 3; i++) f.zyl(a * (.05 + i * .13), h + .4, dz + c * .32, .34, 2.6 + i * .5, i % 2 ? F.messing : F.kupfer, { n: 8 }).kugel(a * (.05 + i * .13), h + 3 + i * .5, dz + c * .32, .34, F.patina, { halb: true, n: 7 }); f.kugel(-a * .1, h + 1, dz - c * .1, 1.15, F.messing, { n: 10 }).zyl(-a * .1, h + 1.7, dz - c * .1, .3, 1.4, F.kupfer, { n: 7 }); }
    return f;
  }
  const BAU = {
    schmelz(st) { const f = new Form(); haus(f, 0, 0, 10, 3.6, 6, { fe: 5 }); f.box(1.2, 0, 3.1, 1.8, 2, .3, F.dunkel).box(1.2, .1, 3.2, 1.3, 1.6, .3, '#ff8a3a', 2); rohrw(f, -4.6, 3.3, 4.6, 3.9);
      if (st > 1) f.box(-6.4, 0, .6, 2.6, 2.6, 4, F.ziegel2).kugel(-6.4, 2.6, .6, 1.5, F.kupfer, { halb: true, n: 10 }); if (st > 2) f.box(6.4, 0, 0, 2.6, 2.4, 4.6, F.ziegel2).zyl(6.4, 2.4, 0, 1.1, 2.2, F.messing, { n: 12 }).kugel(6.4, 4.6, 0, 1.1, F.messing, { halb: true, n: 12 }); return anbau(f, st, 10, 3.6, 6); },
    zahnrad(st) { const f = new Form(); haus(f, 0, 0, 8.4, 4, 5.8, { w: F.ziegel2, d: F.patina, fe: 4 }); f.box(0, 4, 2.7, 3.4, 2.8, .7, F.ziegel).box(0, 6.8, 2.7, 3.8, .3, 1, F.messing); if (st > 1) f.box(-5.4, 0, 0, 2.4, 2.8, 4.4, F.ziegel).dach(-5.4, 2.8, 0, 3, 1.1, 5, F.patina); if (st > 2) f.zyl(3, 5, -1, .9, 2.4, F.kupfer, { n: 10 }).kugel(3, 7.4, -1, .9, F.messing, { halb: true }); return anbau(f, st, 8.4, 4, 5.8); },
    rohr(st) { const f = new Form(); haus(f, 0, 0, 8.4, 3.4, 5.8, { d: F.kupfer, fe: 4 }); for (let i = 0; i < 2 + Math.min(4, st); i++) f.zyl(-3.6, 4.9 + (i % 3) * .5, 3.2 + i * .1, .22, 7.2, i % 2 ? F.kupfer : F.messing, { ax: 'x', n: 8 }); for (const x of [-3.4, 3.4]) f.zyl(x, 0, 3.3, .24, 5.2, F.kupfer, { n: 8 }); for (let i = 0; i < Math.min(4, st) * 2; i++) f.zyl(5 + (i % 2) * .5, .3 + Math.floor(i / 2) * .5, -2, .24, 4.4, F.kupfer, { ax: 'z', n: 7 }); return anbau(f, st, 8.4, 3.4, 5.8); },
    glas(st) { const f = new Form(); f.zyl(0, -.4, 0, 3.9, .8, F.stein, { n: 14 }).zyl(0, 0, 0, 3.4, 5.4, F.ziegel2, { r2: 1.6, n: 14 }).zyl(0, 5.4, 0, 1.75, .35, F.messing, { n: 14 }).zyl(0, 5.6, 0, 1.4, 3.8, F.ziegel, { r2: .8, n: 12 }).box(0, .1, 3, 1.5, 1.8, .9, '#ff9a45', 2); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .5; f.an(Math.sin(a) * 3, 0, Math.cos(a) * 3, a).box(0, 1, 0, .7, 1.2, .25, F.fenster, 1).an(0, 0, 0); } if (st > 1) { f.box(4.3, 0, 0, 2.6, 2.1, 3.6, F.eisen).box(4.3, .5, 0, 2.7, 1.2, 3.1, '#b9e0da', 1).dach(4.3, 2.1, 0, 3, 1, 4, F.patina); } if (st > 3) f.zyl(0, 3, 0, 3.5, .2, F.eisen, { r2: 3.4, n: 14 }).zyl(0, 3.9, 0, 3.4, .1, F.messing, { r2: 3.4, n: 14, deckel: false }); if (st > 4) f.kugel(4.3, 3.1, 0, .9, F.messing, { halb: true }); if (st > 5) for (let i = 0; i < 5; i++) { const w = i / 5 * 6.28; f.zyl(Math.cos(w) * 3.5, 0, Math.sin(w) * 3.5, .2, 4.6, i % 2 ? F.kupfer : F.messing, { n: 7 }); } if (st > 6) f.zyl(0, 7, 0, 1.7, .3, F.patina, { n: 12 }).zyl(0, 8.4, 0, 1.4, .3, F.messing, { n: 12 }); if (st > 7) f.zyl(-3.2, 0, 2.4, .8, 3.6, F.kupfer, { n: 10 }).kugel(-3.2, 3.6, 2.4, .8, F.messing, { halb: true }); return f; },
    fein(st) { const f = new Form(); haus(f, 0, 0, 7.4, 3.6, 5, { w: F.creme, d: F.kupfer, dh: 1.6, fe: 4 }); f.box(0, 3.6, .6, 2.3, 3.2, 2.3, F.creme).kugel(0, 6.8, .6, 1.4, F.messing, { halb: true, n: 12, sy: 1.1 }).zyl(0, 8.2, .6, .1, 1, F.messing, { n: 6 }).zyl(0, 5.4, 1.75, .8, .15, '#f6ecd0', { ax: 'z', n: 14, e: 1 }).box(.12, 5.4, 1.95, .08, .6, .05, F.dunkel).box(.25, 5.36, 1.95, .5, .08, .05, F.dunkel); if (st > 1) f.kugel(-2.6, 4.2, 0, 1, F.patina, { halb: true }); if (st > 2) f.kugel(2.6, 4.2, 0, 1, F.patina, { halb: true }); return anbau(f, st, 7.4, 3.6, 5); },
    halle(st) { const f = new Form(); f.box(0, -.6, 0, 13.4, 1, 7.4, F.stein).box(0, 0, 0, 13, 3.8, 7, F.ziegel); const n = 9; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI, q = (w, x) => [x, 3.8 + Math.sin(w) * 3, Math.cos(w) * 3.7]; const glas = i > 1 && i < 7; f.quad(q(a, -6.6), q(a, 6.6), q(b, 6.6), q(b, -6.6), glas ? '#a9c9bd' : F.patina, glas ? .55 : 0); for (const x of [-6.4, 6.4]) f.tri([x, 3.8, 0], q(a, x), q(b, x), F.ziegel2); }
      for (const x of [-6.6, -3.3, 0, 3.3, 6.6]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI, q = (w, u) => [u, 3.8 + Math.sin(w) * 3.12, Math.cos(w) * 3.82]; f.quad(q(a, x - .14), q(a, x + .14), q(b, x + .14), q(b, x - .14), F.messing); }
      f.box(1.8, 0, 3.55, 2.6, 2.9, .2, F.dunkel).box(1.8, .1, 3.62, 2.1, 2.5, .2, F.fenster, 1); if (st > 1) f.zyl(-7.6, 0, 1, 1, 3.6, F.kupfer, { n: 12 }).kugel(-7.6, 3.6, 1, 1, F.messing, { halb: true }); if (st > 2) f.zyl(7.6, 0, 1, 1, 3.6, F.kupfer, { n: 12 }).kugel(7.6, 3.6, 1, 1, F.messing, { halb: true }); return anbau(f, st, 13, 5.7, 5); },
    lager(st0) { const st = Math.min(4, st0), f = new Form(); haus(f, 0, 0, 5.6, 2.6 + st * .5, 4.4, { w: F.holz2, d: F.schiefer, fe: 2, dh: 1.7 }); f.box(.3, 0, 2.38, 1.7, 2, .3, F.leder).box(-1.55, .5, 2.36, 1.7, 1.7, .4, F.holz).box(-1.55, .75, 2.5, 1.2, 1.2, .2, '#140e0b').box(-1.55, 2.2, 2.45, 1.9, .2, .5, F.messing); for (let i = 0; i < st * 3; i++) f.box(-3.8 + (i % 3) * .1, (Math.floor(i / 3)) * .9, -1.4 + (i % 3) * 1.1, .9, .85, .9, i % 2 ? F.holz : F.holz2); return anbau(f, st0, 5.6, 4, 4.4); },
    kessel(st) { const f = new Form(); f.box(0, -.6, 0, 11, 1, 8.4, F.stein); haus(f, 0, -1.4, 10, 3.6, 4.4, { w: F.ziegel, d: F.dunkel, fe: 4 }); for (let i = 0; i < Math.min(3, st + 1); i++) { const x = -3 + i * 3; f.zyl(x, 1.4, .8, 1.2, 3.2, F.kupfer, { ax: 'z', n: 14 }); for (const z of [1.2, 2.4, 3.6]) f.zyl(x, 1.4, z, 1.28, .2, F.messing, { ax: 'z', n: 14 }); f.zyl(x, 1.4, 3.95, .85, .15, F.eisen, { ax: 'z', n: 12 }).zyl(x, 1.2, 4.05, .42, .1, '#ff8130', { ax: 'z', n: 10, e: 2 }).zyl(x, 2.5, 2.2, .18, 1.9, F.messing, { n: 7 }); } rohrw(f, -4.6, 2.2, 4.6, 4.4, .28); return anbau(f, st, 10, 3.6, 4.4, -1.4); },
    auto(st) { const f = new Form(); haus(f, 0, 0, 7.6, 3.4, 5, { w: F.ziegel2, d: F.messing, dh: 1.6, fe: 3 }); f.box(-1.6, 0, 2.55, 2, 2.4, .2, F.dunkel).box(-1.6, .1, 2.6, 1.6, 2.1, .16, F.fenster, 1).box(0, 3.4, 2.3, 2.4, 1.7, .5, F.ziegel); for (let i = 0; i < Math.min(st, 6); i++) f.zyl(-3 + i * 1.2, 3.8, -1.2, .4, 1.7, i % 2 ? F.kupfer : F.patina, { n: 8 }).kugel(-3 + i * 1.2, 5.5, -1.2, .4, F.messing, { halb: true, n: 7 }); return f; },
    rathaus(st) { const f = new Form(), b = 8 + Math.min(4, st); f.box(0, -.5, 0, b + 2, 1, 7, F.stein); haus(f, 0, 0, b, 3.6 + Math.min(st, 3) * .7, 4.6, { w: F.creme, d: F.patina, fe: 5, dh: 1.8 }); const h = 3.6 + Math.min(st, 3) * .7;
      for (const x of [-1.6, -.55, .55, 1.6]) f.zyl(x, .4, 2.9, .2, h - .6, F.stein, { n: 8 }); f.dach(0, h - .2, 2.9, 4.6, 1, 1.4, F.kupfer).box(0, .3, 2.4, 1.2, 2.2, .1, F.leder).box(0, 0, 3.4, 4.4, .3, 1.4, F.stein);
      if (st > 1) { const t = h + 1.5 + st * .9; f.box(0, h, -.2, 2.4, t - h, 2.4, F.ziegel2).box(0, t, -.2, 2.9, .3, 2.9, F.messing).box(0, t + .3, -.2, 2.4, 2.2, 2.4, F.creme).zyl(0, t + 1.4, 1.02, .85, .1, '#fff1cc', { ax: 'z', n: 14, e: 1 }).box(.02, t + 1.4, 1.15, .1, .6, .05, F.dunkel).box(.2, t + 1.36, 1.15, .42, .1, .05, F.dunkel).kugel(0, t + 2.5, -.2, 1.35, F.kupfer, { halb: true, n: 12, sy: 1.25 }).zyl(0, t + 4, -.2, .08, 1.5, F.messing, { n: 6 }).kugel(0, t + 5.5, -.2, .22, F.messing); }
      if (st > 3) for (const s of [-1, 1]) f.box(s * (b / 2 + 1), 0, 0, 2.6, h + .8, 5, F.creme).box(s * (b / 2 + 1), h * .3, 2.55, 1.4, 1.6, .1, F.fenster, 1).kugel(s * (b / 2 + 1), h + .8, 0, 1.4, F.patina, { halb: true, n: 10 });
      if (st > 5) for (const s of [-1, 1]) f.zyl(s * b * .32, h, 1.2, .5, 3, F.messing, { n: 9 }).kugel(s * b * .32, h + 3, 1.2, .5, F.kupfer, { halb: true }); if (st > 7) for (const s of [-1, 1]) f.zyl(s * (b / 2 + 1), h + 2.1, 0, .06, 2.4, F.messing, { n: 5 }).quad([s * (b / 2 + 1), h + 3.4, 0], [s * (b / 2 + 1) + 1.5, h + 3.3, .1], [s * (b / 2 + 1) + 1.5, h + 4.2, .1], [s * (b / 2 + 1), h + 4.4, 0], F.kupfer); return f; },
    warte() { const f = new Form(); f.zyl(0, -13, 0, 4.7, 9.1, F.ziegel, { n: 14, r2: 4.3 }).zyl(0, -4.1, 0, 4.75, .3, F.messing, { n: 14 }).zyl(0, -7.6, 0, 4.68, .22, F.kupfer, { n: 14 }); for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * 6.28; f.an(Math.sin(a) * 4.4, 0, Math.cos(a) * 4.4, a).box(0, -13, 0, .8, 8.9, .7, F.stein); const b = i / 7 * 6.28; f.an(Math.sin(b) * 4.35, 0, Math.cos(b) * 4.35, b).box(0, -6.7, 0, 1, 1.5, .24, F.fenster, 1).box(0, -6.9, .05, 1.3, .2, .4, F.messing).box(0, -5.2, .05, 1.3, .2, .4, F.messing); f.an(Math.sin(a) * 4.75, -4.5, Math.cos(a) * 4.75, a); TEIL.laterne(f); f.an(0, 0, 0); } f.zyl(0, -4, 0, 4.4, 4.4, F.stein, { n: 14, r2: 3.8 }).zyl(0, .4, 0, 3, 3, F.creme, { n: 14 }).zyl(0, 3.3, 0, 3.3, .35, F.messing, { n: 14 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; f.an(Math.sin(a) * 2.95, 0, Math.cos(a) * 2.95, a).box(0, 1.2, 0, .8, 1.4, .2, F.fenster, 1).an(0, 0, 0); } return f; },
    kuppel() { const f = new Form(); f.kugel(0, 0, 0, 2.9, F.kupfer, { halb: true, n: 14, m: 5 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; f.an(0, 0, 0, a).box(2.2, .9, 0, 1.2, .12, .12, F.messing).an(0, 0, 0); } f.box(0, .8, 2.1, 1, 1.9, 1.4, F.dunkel); const n = 8; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, q = (w, t, r) => [Math.cos(w) * r, 1.4 + t * .62 + Math.sin(w) * r, 1.4 + t]; f.quad(q(a, 0, .4), q(b, 0, .4), q(b, 3.4, .5), q(a, 3.4, .5), F.messing); f.tri([0, 1.4 + 3.4 * .62, 4.8], q(a, 3.4, .5), q(b, 3.4, .5), '#bfe4e8', 1); } return f; },
    kohle() { const f = new Form(); f.box(.2, -11, 0, 4.4, 11, 4.4, F.stein).box(-.9, -11, 3.5, 2.9, 11, 2.9, F.stein).box(.2, -.1, 0, 4.7, .25, 4.7, F.messing); for (const y of [-2.5, -5, -7.5]) f.box(.2, y, 0, 4.6, .2, 4.6, F.ziegel); f.box(0, 0, 0, 3.4, 3.4, 3.4, F.holz).box(1.75, .1, 0, .2, 2.6, 2.2, '#171210').box(1.9, 2.7, 0, .5, .5, 3, F.holz2); for (const z of [-1.3, 1.3]) f.box(1.9, 0, z, .5, 3, .4, F.holz2); for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) balken(f, [x, 3.3, z], [x * .48, 10.4, z * .48], .17, F.eisen); { const e = u => 1.6 * (1 - .52 * u), y = u => 3.35 + 7 * u; for (const [u, v] of [[.02, .34], [.34, .64], [.64, .92]]) for (let s = 0; s < 4; s++) { const P = (w, a) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]][(s + a) % 4]; return [q[0] * e(w), y(w), q[1] * e(w)]; }; balken(f, P(v, 0), P(v, 1), .09, F.messing); balken(f, P(u, 0), P(v, 1), .06, F.eisen); balken(f, P(u, 1), P(v, 0), .06, F.eisen); } } for (const [x, z] of [[-1.55, 1.75], [1.55, 1.75]]) f.box(x, 2.5, z, .1, .1, .5, F.eisen).zyl(x, 2.1, z + .25, .16, .4, '#ffd98a', { n: 6, e: 1 }).zyl(x, 2.5, z + .25, .24, .16, F.messing, { r2: .05, n: 6 }); f.box(0, 10.3, 0, 1.8, .3, 1.8, F.messing); for (const x of [-.45, .45]) f.box(x, 10.5, 0, .14, 1.3, .5, F.eisen); f.quad([-.05, 12.9, .3], [.05, 12.9, .3], [.05, 1.6, 1.6], [-.05, 1.6, 1.6], F.dunkel).quad([-.05, 11.6, -1.3], [.05, 11.6, -1.3], [.05, 3.2, -.9], [-.05, 3.2, -.9], F.dunkel); f.box(-.9, 0, 3.4, 2.4, 2, 2.4, F.ziegel).box(-.9, 2, 3.4, 2.8, .25, 2.8, F.messing).box(-.9, .5, 4.62, 1, .9, .1, F.fenster, 1); return f; },
    wasser() { const f = new Form(); f.box(0, -2.4, 0, 6, 2.6, 5, F.holz).box(-.6, 0, 0, 4, 2.8, 3.8, F.ziegel2).kugel(-.6, 2.8, 0, 2, F.patina, { halb: true, n: 12 }).zyl(-.6, 4.7, 0, .16, .8, F.messing, { n: 6 }).box(-.6, .9, 1.95, 2.4, 1.1, .15, F.fenster, 1).zyl(2, .8, 1, .3, 5.5, F.kupfer, { ax: 'x', n: 8 }).zyl(7.3, -2.6, 1, .3, 3.7, F.kupfer, { n: 8 }); return f; },
    portal() { const f = new Form(); f.box(-1.3, -5, 0, .5, 7.6, 2.4, F.holz2).box(1.3, -5, 0, .5, 7.6, 2.4, F.holz2).box(0, -5, 0, 2.7, 4.9, 2.2, F.stein).box(0, 2.4, 0, 3.6, .5, 2.6, F.holz2).box(0, -.2, -.2, 2.4, 2.7, 2, '#130f0d').box(0, 2.9, .9, 1.6, .6, .3, F.messing).zyl(1.75, 1.7, 1.2, .18, .4, '#ffd98a', { e: 1, n: 6 }); return f; }
  };
  /* ---------- Verzierungen: ein Teil je Ausbau, 80 insgesamt ----------
     Jedes Teil wird an seiner Wand gebaut (z = 0 ist die Wand, +z zeigt nach außen) */
  const BUNT = ['#e8694c', '#4fb3c9', '#f0bd4a', '#7fc46a', '#b98ad8'];
  const TEIL = {
    laterne: f => f.box(0, -.05, .28, .08, .08, .66, F.eisen).box(0, -.62, .55, .27, .44, .27, '#ffdf9a', 1).zyl(0, -.2, .55, .27, .22, F.messing, { r2: .05, n: 6 }).box(0, -.72, .55, .34, .1, .34, F.messing),
    rohr: (f, W, n) => { const H = W.rohrH || W.h * .86, e = W.rund ? 1.5 : .5; f.zyl(0, -H, .2, .13, H + .1, F.kupfer, { n: 7 }).kugel(0, .1, .2, .19, F.messing, { n: 7, m: 4 }).zyl(0, .1, .2 - e, .13, e, F.kupfer, { ax: 'z', n: 7 }); for (const u of [.25, .8]) f.zyl(0, -H * u, .2, .19, .12, F.messing, { n: 7 }); f.zyl(0, -H * .5, .3, .05, .2, F.stahl, { ax: 'z', n: 5 }).zyl(0, -H * .5, .48, .24, .07, n % 2 ? '#a33a24' : F.messing, { ax: 'z', n: 9 }); },
    ranke: f => { for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const q = j => { const w = j * .72, r = .34 - j * .032; return [s * (.36 - Math.cos(w) * r), -.12 - Math.sin(w) * r]; }, a = q(i), b = q(i + 1), g = .055, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * g, ny = dx / l * g; f.quad([a[0] + nx, a[1] + ny, .1], [b[0] + nx, b[1] + ny, .1], [b[0] - nx, b[1] - ny, .1], [a[0] - nx, a[1] - ny, .1], F.messing); } f.box(0, -.1, .05, 1.3, .1, .14, F.messing).kugel(0, -.3, .08, .12, F.kupfer, { n: 6, m: 3 }); },
    gaube: (f, W) => { f.box(0, -.7, -.35, .95, 1.35, 1.3, W.w).box(0, -.1, .3, .6, .62, .08, F.fenster, 1).box(0, -.18, .32, .74, .1, .16, F.creme); for (const s of [-1, 1]) f.quad([s * .62, .55, .44], [0, 1.1, .44], [0, 1.1, -1.2], [s * .62, .55, -1.2], W.d); f.tri([-.5, .62, .31], [.5, .62, .31], [0, 1.06, .31], W.w).kugel(0, 1.12, .36, .11, F.messing, { n: 6, m: 3 }); },
    ventil: f => f.zyl(0, -.7, 0, .14, 1.5, F.kupfer, { n: 7 }).zyl(0, .15, 0, .2, .12, F.messing, { n: 7 }).zyl(0, .8, 0, .15, .2, F.messing, { r2: .26, n: 8 }).zyl(0, .45, .1, .05, .2, F.stahl, { ax: 'z', n: 5 }).zyl(0, .45, .28, .18, .06, '#a33a24', { ax: 'z', n: 8 }),
    first: (f, W) => { const l = W.rund ? 1.3 : W.a / 8; f.box(0, -.12, 0, l, .2, .12, F.messing); for (let i = 0; i < 4; i++) f.box((i / 4 + .125 - .5) * l, .05, 0, .06, .36, .06, F.messing); f.box(0, .36, 0, l, .06, .07, F.kupfer).kugel(0, .55, 0, .13, F.messing, { n: 6, m: 3 }); },
    turm: (f, W, n) => { f.zyl(0, -1.7, 0, .1, 1, F.stein, { r2: .6, n: 8 }).zyl(0, -.7, 0, .58, 2.1, n % 2 ? F.creme : F.ziegel2, { n: 8 }).zyl(0, 1.35, 0, .68, .14, F.messing, { n: 8 }).zyl(0, 1.45, 0, .76, 1.35, n % 2 ? F.kupfer : F.patina, { r2: .05, n: 8 }).zyl(0, 2.7, 0, .05, .7, F.messing, { n: 5 }).kugel(0, 3.45, 0, .12, F.messing, { n: 6, m: 3 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .39; f.box(Math.sin(a) * .55, .1, Math.cos(a) * .55, .24, .7, .24, F.fenster, 1); } },
    kran: f => f.zyl(0, -1, 0, .16, 3, F.eisen, { n: 7 }).zyl(0, -.1, 0, .32, .25, F.messing, { n: 8 }).zyl(0, 1.75, 0, .24, .2, F.messing, { n: 8 }),
    uhr: (f, W) => { f.box(0, -.9, -.1, 1.6, 2.1, .7, W.w).box(0, -1, -.05, 1.8, .2, .9, F.messing).box(0, 1.2, -.05, 1.8, .16, .9, F.messing).zyl(0, .2, .25, .66, .06, F.messing, { ax: 'z', n: 14 }).zyl(0, .2, .3, .55, .06, '#fff1cc', { ax: 'z', n: 14, e: 1 }).box(0, .2, .38, .07, .4, .04, F.dunkel).box(.14, .17, .38, .3, .07, .04, F.dunkel).kugel(0, 1.3, -.05, .6, F.patina, { halb: true, n: 9, m: 4 }).zyl(0, 1.85, -.05, .05, .7, F.messing, { n: 5 }); },
    fahne: (f, W, n) => { f.zyl(0, -.5, 0, .055, 2.5, F.messing, { n: 5 }).kugel(0, 2.05, 0, .13, F.messing, { n: 6, m: 3 }); if (n % 2) f.tri([0, 1.9, 0], [0, 1.3, 0], [.95, 1.6, .05], F.kupfer); else { const g = new Form().rad(.36, .08, 7, F.messing); for (let i = 0; i < g.v.length; i += 7) g.v[i + 1] += 1.35; const [ox, oy, oz, ry] = f.o, c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < g.v.length; i += 7) f.v.push(g.v[i] * c + g.v[i + 2] * s + ox, g.v[i + 1] + oy, -g.v[i] * s + g.v[i + 2] * c + oz, g.v[i + 3], g.v[i + 4], g.v[i + 5], 0); } }
  };
  // Eigenheit je Gebäude: [Höhe an der Wand 0..1, Zeichnung]
  const EIGEN = {
    schmelz: [.1, f => f.box(0, -.3, .03, .8, .62, .14, F.dunkel).box(0, -.2, .1, .56, .4, .1, '#ff7a2a', 2)],
    zahnrad: [.14, f => f.zyl(0, 0, -.05, .42, .3, F.messing, { ax: 'z', n: 10 }).zyl(0, 0, .25, .2, .14, F.kupfer, { ax: 'z', n: 8 }).box(.52, -.1, 0, .5, .2, .16, F.eisen)],
    rohr: ['dach', (f, W) => { f.zyl(-W.a * .44, .12, 0, .15, W.a * .88, F.kupfer, { ax: 'x', n: 7 }); for (const u of [-.4, -.13, .13, .4]) f.box(u * W.a, -.25, 0, .16, .5, .36, F.messing); }],
    glas: [.3, (f, W, n) => f.box(0, -.45, -.25, .9, 1.1, .6, F.messing).box(0, -.35, .02, .7, .9, .1, BUNT[n % 5], 1)],
    fein: [.12, f => f.zyl(0, 0, -.05, .36, .16, F.messing, { ax: 'z', n: 12 }).zyl(0, 0, .1, .29, .05, '#fff1cc', { ax: 'z', n: 12, e: 1 }).box(0, 0, .17, .05, .22, .03, F.dunkel).box(.07, -.02, .17, .16, .05, .03, F.dunkel)],
    halle: ['dach', f => f.zyl(0, -.2, 0, .5, .4, F.messing, { n: 10 }).kugel(0, .15, 0, .42, '#ffe2a0', { halb: true, n: 9, m: 4, e: 1 })],
    kessel: [.93, f => f.zyl(0, 0, -.05, .42, .18, F.messing, { ax: 'z', n: 12 }).zyl(0, 0, .12, .34, .05, '#ffe9c0', { ax: 'z', n: 12, e: 1 }).box(.06, 0, .19, .06, .27, .03, '#a33a24')],
    lager: [.95, f => f.box(0, -.08, .55, .14, .16, 1.3, F.messing).zyl(0, -.12, 1, .14, .1, F.kupfer, { ax: 'x', n: 8 }).zyl(0, -1.1, 1, .03, 1.05, F.dunkel, { n: 4 }).box(0, -1.5, 1, .45, .42, .45, F.holz2)],
    auto: [.98, f => f.zyl(0, 0, .22, .12, .2, F.messing, { n: 7 }).box(0, -.05, .1, .12, .1, .4, F.eisen).kugel(0, .34, .22, .2, '#bff4ff', { n: 8, m: 5, e: 1 })],
    haus: [.5, f => { f.box(0, -.12, .4, 1.1, .12, .85, F.eisen).box(0, .5, .78, 1.1, .07, .07, F.messing); for (const x of [-.5, -.17, .17, .5]) f.box(x, 0, .78, .06, .5, .06, F.messing); f.box(0, -.4, .2, .1, .3, .35, F.messing); }]
  };
  // Reihenfolge: jede Sorte gleichmäßig über die 80 Ausbauten verteilt, Laterne zuerst
  const ORDNUNG = (() => { const A = { laterne: 8, ranke: 14, rohr: 8, gaube: 8, eigen: 10, first: 8, ventil: 6, turm: 6, kran: 4, fahne: 6, uhr: 2 }, z = {}, o = []; for (let i = 1; i <= 80; i++) { let b = '', d = -9; for (const k in A) { const x = A[k] * i / 80 - (z[k] || 0); if (x > d + 1e-6) { d = x; b = k; } } o.push([b, z[b] || 0]); z[b] = (z[b] || 0) + 1; } return o; })();
  const WAND = {
    schmelz: { a: 10, h: 3.6, c: 6, dh: 2, w: F.ziegel, d: F.schiefer }, zahnrad: { a: 8.4, h: 4, c: 5.8, dh: 2, w: F.ziegel2, d: F.patina }, rohr: { a: 8.4, h: 3.4, c: 5.8, dh: 2, w: F.ziegel, d: F.kupfer },
    glas: { rund: 1, h: 5.4, w: F.ziegel2, d: F.patina, rohrH: 3 }, fein: { a: 7.4, h: 3.6, c: 5, dh: 1.6, w: F.creme, d: F.kupfer }, halle: { a: 13, h: 3.8, c: 7, dh: 3, w: F.ziegel, d: F.patina, bogen: 1 },
    kessel: { a: 10, h: 3.6, c: 4.4, dh: 2, dz: -1.4, w: F.ziegel, d: F.dunkel }, lager: { a: 5.6, h: 3.1, c: 4.4, dh: 1.7, w: F.holz2, d: F.schiefer }, auto: { a: 7.6, h: 3.4, c: 5, dh: 1.6, w: F.ziegel2, d: F.messing },
    haus: { a: 5, h: 3.2, c: 4, dh: 2, w: F.creme, d: F.kupfer }, haus2: { a: 5, h: 5.2, c: 4, dh: 1.7, w: F.ziegel2, d: F.patina }, haus3: { a: 4.4, h: 7, c: 4, dh: 1.5, w: F.ziegel, d: F.schiefer }
  };
  // Platz des n-ten Teils einer Sorte: [x, y, z, Drehung]
  function platz(W, art, n) {
    if (W.rund) { const R = y => 3.4 - 1.8 * y / 5.4, P = (w, rr, y) => [Math.sin(w) * rr, y, Math.cos(w) * rr, w], T = 6.2832; return { laterne: () => P(n / 8 * T + .42, R(3.1), 3.1), ranke: () => P(n / 14 * T, R(5) + .02, 5.1), rohr: () => P((n + .5) / 8 * T + .1, 3.45, 3.3), gaube: () => P((n + .5) / 8 * T, R(4.1) - .1, 4.1), eigen: () => P(n / 10 * T + .3, R(1.5), 1.5), first: () => P(n / 8 * T, 1.72, 5.85), ventil: () => P(n / 6 * T + .8, 3.62, .9), turm: () => P(n / 6 * T + .55, 3.1, 2.4), kran: () => P(n / 4 * T + 1.1, 3.6, 1.2), uhr: () => P(n * Math.PI, R(2.7) + .1, 2.9), fahne: () => P(n / 6 * T + .3, 1.7, 5.9) }[art](); }
    const A = W.a / 2, Z = W.c / 2, dz = W.dz || 0, dach = z => W.bogen ? W.h + 3 * Math.sqrt(Math.max(0, 1 - (z / 3.75) ** 2)) : W.h + W.dh * (1 - Math.min(1, Math.abs(z) / (Z + .45))), reihe = (m, x0 = A) => { const i = n % m, k = i % 2 ? m - 1 - (i >> 1) : i >> 1; return -x0 + x0 * 2 * (k + .5) / m; }, hinten = m => Math.floor(n / m) % 2, wand = (x, y, h) => [h ? -x : x, y, dz + (h ? -Z : Z), h ? Math.PI : 0];
    const m = Math.max(3, Math.round(W.a / 1.7)), mr = Math.max(4, Math.round(W.a / 1.35));
    switch (art) {
      case 'laterne': return wand(reihe(m), W.h * .9, hinten(m));
      case 'ranke': { const p = wand(reihe(mr), W.h + .02, hinten(mr)); p[2] += hinten(mr) ? -.44 : .44; if (W.bogen) p[2] = dz + (hinten(mr) ? -Z : Z); return p; }
      case 'rohr': { const s = n % 2 ? 1 : -1, z = [-.42, .42, -.26, .26][(n >> 1) % 4] * W.c; return [s * A, W.h - .1, dz + z, s * Math.PI / 2]; }
      case 'gaube': { const h = hinten(m), z = Z * .52; return [h ? -reihe(m) : reihe(m), dach(z) + .1, dz + (h ? -z : z), h ? Math.PI : 0]; }
      case 'first': return [-A + W.a * (n + .5) / 8, dach(0) + .1, dz, 0];
      case 'ventil': { const z = (n % 2 ? .28 : -.3) * W.c; return [reihe(6, A * .9), dach(z), dz + z, 0]; }
      case 'turm': if (n < 4) return [(n % 2 ? 1 : -1) * A, W.h - .3, dz + (n < 2 ? Z : -Z), 0]; return [(n % 2 ? .5 : -.5) * A, dach(0) + .4, dz, 0];
      case 'kran': { const z = -.32 * W.c; return [[-.7, .7, -.25, .25][n] * A, dach(z) + .2, dz + z, 0]; }
      case 'uhr': return n ? [A * .55, W.h + .7, dz + Z + .05, 0] : [-A * .05, W.h + .7, dz + Z + .05, 0];
      case 'fahne': return [reihe(6, A * .96), dach(0) + .1, dz, 0];
      default: { const E = EIGEN[W.k] || EIGEN.haus; if (E[0] === 'dach') { if (W.k === 'rohr') { const z = Z + .1 - n * .42; return [0, dach(z), dz + z, 0]; } const z = n < 5 ? 2 : -2; return [-A + W.a * (n % 5 + .5) / 5, dach(z), dz + z, 0]; } return wand(reihe(m), W.h * E[0] + (E[0] < .2 ? .25 : 0), hinten(m)); }
    } }
  function verzieren(f, k, anzahl, h, art4 = -1) { const W = { ...WAND[k], k }; if (h) W.h = h; const Z = { dampf: [], kran: [], licht: [] };
    for (const [art, n] of ORDNUNG.slice(0, Math.min(80, anzahl))) { if (k.startsWith('haus') && (art === 'kran' || (art === 'turm' && n !== art4 % 2 && (art4 || n > 1)) || (art === 'uhr' && art4 !== 1) || (art === 'gaube' && art4 === 1 && n < 1) || (art === 'fahne' && n % 2 !== art4 % 2))) continue; const [x, y, z, ry] = platz(W, art, n); f.an(x, y, z, ry); if (art === 'eigen') (EIGEN[k] || EIGEN.haus)[1](f, W, n); else TEIL[art](f, W, n); f.an(0, 0, 0);
      if (art === 'ventil') Z.dampf.push([x, y + 1.1, z]); if (art === 'kran') Z.kran.push([x, y + 1.95, z, ry]); if (art === 'laterne') Z.licht.push([x + Math.sin(ry) * .55, y - .4, z + Math.cos(ry) * .55]); }
    return Z; }
  const ZIER = {}, STAND = {};
  function gebaeude(k, lvl, st) { if (STAND[k] === lvl) return; STAND[k] = lvl; const f = BAU[k](st); ZIER[k] = verzieren(f, k, lvl, k === 'lager' ? 2.6 + Math.min(4, st) * .5 : 0); netz('b_' + k, f); }
  // schräger Balken von a nach b
  function balken(f, a, b, r, c) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map(v => v / l), h = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let p = [u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]; const m = Math.hypot(...p); p = p.map(v => v / m); const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]], e = (o, i) => { const w = i * 1.5708 + .7854, C = Math.cos(w) * r * 1.414, S = Math.sin(w) * r * 1.414; return [0, 1, 2].map(j => o[j] + p[j] * C + q[j] * S); }; for (let i = 0; i < 4; i++) f.quad(e(a, i), e(a, i + 1), e(b, i + 1), e(b, i), c); return f; }
  // Verladesilo: oben offen, Rutschen zum Gleis (-z), Rückseite mit Treppe, Rohren und Manometer; auf Stahlgerüst oder gemauertem Sockel
  function siloForm(f, L, tief, stein, erz = ['#8c5a44', '#7d6a62', '#5f8f7e']) { const n = stein ? 2 : 3, xs = Array.from({ length: n + 1 }, (_, i) => -L + .1 + i * (2 * L - .2) / n);
    f.box(0, 3.5, .1, 2 * L, 2.7, 2, F.holz2).box(0, 6.2, .1, 2 * L - .5, .12, 1.6, '#4a3a34'); for (const z of [-.95, 1.15]) f.box(0, 6.15, z, 2 * L + .3, .42, .22, F.messing); for (const x of [-L, L]) f.box(x, 6.15, .1, .22, .42, 2.3, F.messing);
    for (let i = 0; i < L * 2; i++) f.kugel(-L + .7 + i * (2 * L - 1.4) / (L * 2 - 1), 6.2, .1 + (i % 2 ? .3 : -.3), .5, erz[i % 3], { n: 6, m: 3 });
    f.box(0, 4.6, .1, 2 * L + .08, .14, 2.08, F.kupfer); for (const x of xs) f.box(x, 3.4, .1, .22, 2.9, 2.15, F.messing);
    if (stein) { f.box(0, 2.9, .3, 2 * L, .7, 1.7, F.eisen).box(0, tief - 12, .75, 2 * L + .2, 14.9 - tief - 1.9 + tief, 1.7, F.stein); for (const y of [1.6, -.8, -3.4, -6]) f.box(0, y, .75, 2 * L + .4, .22, 1.9, F.ziegel); for (const x of xs) f.box(x, tief - 12, 1.7, .5, 14.2, .5, F.ziegel2); f.box(0, .1, 1.62, .9, 1.4, .1, F.fenster, 1).box(0, 1.5, 1.66, 1.2, .16, .2, F.messing); }
    else { for (const x of xs) { for (const z of [-.7, .95]) f.box(x, tief, z, .3, 3.5 - tief, .3, F.eisen); f.box(x, 1.7, .12, .16, .16, 1.7, F.eisen); } for (let i = 0; i < n; i++) for (const s of [0, 1]) { const u = xs[i + s], v = xs[i + 1 - s]; f.quad([u, .4, 1.12], [u, .6, 1.12], [v, 3.3, 1.12], [v, 3.1, 1.12], F.messing); } }
    for (let i = 0; i < n; i++) { const x = (xs[i] + xs[i + 1]) / 2; f.quad([x - .5, 3.7, -.85], [x + .5, 3.7, -.85], [x + .38, 2.75, -2.35], [x - .38, 2.75, -2.35], F.kupfer); for (const s of [-1, 1]) f.quad([x + s * .5, 3.7, -.85], [x + s * .5, 4.15, -.85], [x + s * .38, 3.05, -2.35], [x + s * .38, 2.75, -2.35], F.messing); f.box(x, 3.7, -.93, 1.1, .75, .12, F.eisen).zyl(x, 5, -1.1, .28, .2, '#a33a24', { ax: 'z', n: 9 });
      f.an(x, 5.6, 1.12, 0); TEIL.ranke(f); f.an(0, 0, 0).zyl(x, 5, 1.1, .4, .12, F.messing, { ax: 'z', n: 12 }).zyl(x, 5, 1.2, .32, .05, '#fff1cc', { ax: 'z', n: 12, e: 1 }).box(x + .06, 5, 1.26, .05, .24, .03, '#a33a24'); }
    for (const s of [-1, 1]) { f.zyl(s * (L - .5), 3.2, 1.3, .13, 2.9, F.kupfer, { n: 7 }).zyl(s * (L - .5), 4.4, 1.3, .2, .14, F.messing, { n: 7 }).box(s * (L - .5), 3.2, 1.2, .3, .2, .3, F.messing).box(s * L, 5.4, -1.1, .1, .1, .5, F.eisen).zyl(s * L, 4.98, -1.3, .17, .42, '#ffd98a', { n: 6, e: 1 }).zyl(s * L, 5.4, -1.3, .24, .16, F.messing, { r2: .05, n: 6 }); }
    f.box(0, 5, -1, Math.min(2.6, L), .5, .12, F.messing); }
  /* ---------- Kleinteile ---------- */
  const KLEIN = {
    laterne: f => f.zyl(0, 0, 0, .28, .3, F.dunkel, { n: 8 }).zyl(0, .3, 0, .09, 2.6, F.eisen, { n: 6 }).box(0, 2.85, 0, .5, .65, .5, '#ffdf9a', 1).zyl(0, 3.5, 0, .42, .35, F.messing, { r2: .06, n: 6 }),
    kisten: f => f.box(0, 0, 0, 1.1, 1, 1.1, F.holz2).box(1.3, 0, .2, 1, .9, 1, F.holz).box(.5, 1, 0, 1, .9, 1, F.holz2).box(0, .4, 0, 1.14, .14, 1.14, F.messing),
    faesser: f => { for (const [x, z] of [[0, 0], [1, .2], [.5, .95]]) f.zyl(x, 0, z, .42, 1.1, F.holz, { n: 9 }).zyl(x, .25, z, .46, .12, F.messing, { n: 9 }).zyl(x, .75, z, .46, .12, F.messing, { n: 9 }); },
    baum: f => { for (const [x, z, s] of [[0, 0, 1], [2, .8, .75], [-1.6, 1.3, .85]]) { f.zyl(x, -1.6, z, .2 * s, 1.6 + 1.2 * s, F.leder, { n: 6 }); for (let i = 0; i < 3; i++) f.zyl(x, (1 + i * 1.15) * s, z, (1.35 - i * .33) * s, 1.7 * s, ['#4f6340', '#586d45', '#64794c'][i], { r2: .02, n: 7 }); } },
    mast: f => f.zyl(0, 0, 0, .14, 6, F.holz, { n: 6 }).box(0, 5.3, 0, 2, .16, .16, F.holz2).box(0, 4.6, 0, 1.5, .14, .14, F.holz2).zyl(-.8, 5.45, 0, .1, .25, F.patina, { n: 6 }).zyl(.8, 5.45, 0, .1, .25, F.patina, { n: 6 }),
    schild: f => f.zyl(0, 0, 0, .1, 2.4, F.holz, { n: 6 }).box(.5, 1.9, 0, 1.5, .4, .1, F.messing).box(-.4, 1.35, 0, 1.3, .4, .1, F.kupfer),
    karren: f => f.box(0, .55, 0, 1.1, .6, 1.7, F.holz2).zyl(-.65, .45, 0, .45, .1, F.dunkel, { ax: 'x', n: 10 }).zyl(.55, .45, 0, .45, .1, F.dunkel, { ax: 'x', n: 10 }).kugel(0, 1.1, 0, .5, '#6f5a4a', { halb: true, sy: .6 }),
    brunnen: f => f.zyl(0, 0, 0, 1.2, .8, F.stein, { n: 10 }).zyl(0, .82, 0, .95, .02, '#69a9b8', { n: 10 }).zyl(0, .8, 0, .16, 1.5, F.kupfer, { n: 7 }).kugel(0, 2.4, 0, .3, F.messing),
    haufen: f => f.zyl(0, 0, 0, 2, 1.5, '#2e2a2b', { r2: .2, n: 8 }).zyl(1.6, 0, .9, 1.2, .8, '#3a3536', { r2: .1, n: 7 }),
    denkmal: f => { f.box(0, 0, 0, 1.8, .7, 1.2, F.stein); const g = new Form().rad(1.3, .3, 10, F.messing); g.v.forEach((v, i) => { if (i % 7 === 1) g.v[i] = v + 2; }); f.v.push(...g.v); },
    rohrbruecke: f => { for (const x of [-2.4, 2.4]) f.zyl(x, 0, 0, .2, 3.4, F.eisen, { n: 7 }); for (const [y, r] of [[3.4, .3], [4, .2]]) f.zyl(-3.4, y, 0, r, 6.8, F.kupfer, { ax: 'x', n: 8 }); f.zyl(-.1, 3.4, 0, .42, .25, F.messing, { ax: 'x', n: 9 }).zyl(0, 4.2, 0, .3, .1, F.messing, { n: 8 }); },
    wasserturm: f => { for (const x of [-1, 1]) for (const z of [-1, 1]) f.box(x, 0, z, .25, 4.2, .25, F.eisen); f.zyl(0, 4.2, 0, 1.8, 2.6, F.holz2, { n: 12 }).zyl(0, 4.7, 0, 1.86, .15, F.messing, { n: 12 }).zyl(0, 6, 0, 1.86, .15, F.messing, { n: 12 }).zyl(0, 6.8, 0, 2, 1.2, F.patina, { r2: .05, n: 12 }); },
    uhrturm: f => { f.box(0, 0, 0, 2.6, .8, 2.6, F.stein).box(0, .8, 0, 2, 7, 2, F.ziegel2).box(0, 7.8, 0, 2.5, .3, 2.5, F.messing).box(0, 8.1, 0, 2.1, 2.2, 2.1, F.creme).zyl(0, 10.3, 0, 1.8, 2.4, F.patina, { r2: .05, n: 4 }); f.zyl(0, 9.2, 1.06, .8, .1, '#fff1cc', { ax: 'z', n: 14, e: 1 }).zyl(1.06, 9.2, 0, .8, .1, '#fff1cc', { ax: 'x', n: 14, e: 1 }).zyl(-1.16, 9.2, 0, .8, .1, '#fff1cc', { ax: 'x', n: 14, e: 1 }); f.box(.02, 9.2, 1.2, .09, .55, .05, F.dunkel).box(.2, 9.16, 1.2, .4, .09, .05, F.dunkel).box(0, 3, 1.02, .6, 1.2, .1, F.fenster, 1); },
    boot: f => f.quad([-.7, 0, -1], [.7, 0, -1], [.6, 0, 1], [-.6, 0, 1], F.holz).quad([-.7, 0, -1], [-.9, .6, -1.2], [-.7, .6, 1.2], [-.6, 0, 1], F.holz2).quad([.7, 0, -1], [.9, .6, -1.2], [.7, .6, 1.2], [.6, 0, 1], F.holz2).quad([-.7, 0, -1], [.7, 0, -1], [.9, .6, -1.2], [-.9, .6, -1.2], F.holz2).tri([-.7, .6, 1.2], [.7, .6, 1.2], [0, .7, 2.1], F.messing).box(0, .35, 0, 1.4, .1, .4, F.holz2),
    kran: f => { f.box(0, 0, 0, 1.8, .8, 1.8, F.dunkel).box(0, .8, 0, .5, 4.6, .5, F.eisen); f.an(0, 5.2, 0, .7).box(0, 0, 1.6, .35, .35, 5, F.messing).box(0, -.3, -1.5, 1, .9, 1, F.eisen).zyl(0, -2.4, 3.8, .04, 2.4, F.dunkel, { n: 4 }).box(0, -3, 3.8, .7, .6, .7, F.holz2).an(0, 0, 0); },
    haus: f => { haus(f, 0, 0, 5, 3.2, 4, { w: F.creme, d: F.kupfer, fe: 2, dh: 2 }); f.box(1.5, 4.2, -.6, .7, 1.8, .7, F.ziegel).box(1.5, 6, -.6, .9, .2, .9, F.messing).box(0, 0, 2.05, .9, 1.8, .12, F.leder).zyl(-2.95, 0, .6, .45, 1.9, F.kupfer, { n: 9 }).kugel(-2.95, 1.9, .6, .45, F.messing, { halb: true, n: 8 }).zyl(-2.95, 2.2, .6, .1, 2.2, F.messing, { n: 6 }); },
    stand: f => { f.box(0, 0, 0, 3, 1, 1.4, F.holz2); for (const x of [-1.4, 1.4]) f.box(x, 1, .6, .12, 1.6, .12, F.holz); for (let i = 0; i < 5; i++) f.quad([-1.7 + i * .68, 2.6, 1.1], [-1.02 + i * .68, 2.6, 1.1], [-1.02 + i * .68, 3, -.8], [-1.7 + i * .68, 3, -.8], i % 2 ? F.creme : F.kupfer); f.kugel(-.6, 1.1, 0, .3, F.messing).kugel(.4, 1.1, .1, .3, F.kupfer); },
    pavillon: f => { f.zyl(0, 0, 0, 2.6, .5, F.stein, { n: 8 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; f.zyl(Math.cos(a) * 2.2, .5, Math.sin(a) * 2.2, .1, 2.5, F.messing, { n: 6 }); } f.zyl(0, 3, 0, 2.9, 1.5, F.patina, { r2: .3, n: 8 }).kugel(0, 4.7, 0, .35, F.messing); },
    statue: f => { f.box(0, 0, 0, 2.4, 1.4, 2.4, F.stein).zyl(0, 1.4, 0, .6, 2, F.patina, { r2: .4, n: 8 }).kugel(0, 3.8, 0, .42, F.patina).zyl(0, 4.1, 0, .32, .6, F.patina, { n: 8 }).zyl(0, 4.05, 0, .52, .08, F.patina, { n: 8 }); },
    ballon: f => { f.kugel(0, 6, 0, 3, F.kupfer, { n: 12, m: 8, sy: 1.15 }).zyl(0, 5.8, 0, 3.05, .4, F.messing, { n: 12 }).box(0, 0, 0, 1.4, 1, 1.4, F.holz2); for (const x of [-.6, .6]) for (const z of [-.6, .6]) f.quad([x, 1, z], [x + .06, 1, z], [x * 2.4 + .06, 4.4, z * 2.4], [x * 2.4, 4.4, z * 2.4], F.dunkel); },
    droschke: f => { f.box(0, .5, 0, 1.3, .9, 2.4, F.leder).box(0, 1.4, -.5, 1.2, .9, 1.1, F.kupfer).box(0, 2.3, -.5, 1.4, .1, 1.3, F.messing).zyl(0, 1.3, .8, .3, 1, F.messing, { n: 8 }).zyl(.35, 2, .8, .1, .8, F.dunkel, { n: 6 }).zyl(0, 1.1, 1.2, .16, .15, '#ffe1a0', { ax: 'z', e: 1, n: 7 }); for (const x of [-.75, .65]) for (const z of [-.75, .8]) f.zyl(x, .5, z, .5, .1, F.dunkel, { ax: 'x', n: 10 }); },
    vogel: f => f.box(0, 0, 0, .2, .2, .8, F.messing).tri([0, .15, .2], [0, .15, -.3], [1, .4, -.2], F.kupfer).tri([0, .15, .2], [0, .15, -.3], [-1, .4, -.2], F.kupfer),
    mann: f => f.box(-.13, 0, 0, .17, .5, .2, F.dunkel).box(.13, 0, 0, .17, .5, .2, F.dunkel).zyl(0, .5, 0, .28, .65, '#ffffff', { r2: .22, n: 7 }).kugel(0, 1.33, 0, .2, '#d9a884', { n: 7, m: 4 }).zyl(0, 1.44, 0, .3, .05, F.dunkel, { n: 8 }).zyl(0, 1.48, 0, .19, .32, F.dunkel, { n: 8 }),
    hacke: f => f.box(0, 0, 0, .07, 1, .07, F.holz2).box(0, .92, 0, .1, .12, .8, F.stahl),
    lore: f => { f.box(0, .3, 0, .9, .6, 1.2, F.eisen).box(0, .86, 0, 1, .08, 1.3, F.messing); for (const z of [-.4, .4]) f.zyl(-.45, .25, z, .22, .9, F.stahl, { ax: 'x', n: 8 }); },
    korb: f => { for (const x of [-.7, .7]) f.box(x, 0, 0, .12, 2, 1.1, F.messing); f.box(0, 0, 0, 1.5, .14, 1.2, F.eisen).box(0, 2, 0, 1.6, .16, 1.2, F.messing).zyl(0, 2.1, 0, .05, 1, F.dunkel, { n: 4 }); },
    ladung: f => { f.kugel(0, 0, .45, .55, '#ffffff', { halb: true, n: 6, m: 3, sy: .8 }).kugel(.05, 0, -.4, .6, '#ffffff', { halb: true, n: 6, m: 3, sy: .75 }); },
    wolke: f => { f.kugel(0, 0, 0, 1, '#ffffff', { n: 9, m: 6, sy: .8 }); },
    silo: f => siloForm(f, 4, -9), silo2: f => siloForm(f, 2.7, -3.2, 1, ['#e8e4ea', '#c3ccd8', '#a9b4c4']), silok: f => siloForm(f, 4, -9, 0, ['#2e2a2b', '#3a3536', '#252223']),
    brocken: f => { f.kugel(-.1, .1, .1, .24, '#ffffff', { n: 6, m: 3 }).kugel(.14, .08, -.12, .19, '#ffffff', { n: 6, m: 3 }); },
    ausleger: f => f.box(0, 0, .9, .16, .16, 2.7, F.messing).box(0, -.2, -.6, .4, .4, .5, F.eisen).zyl(0, -1.5, 2.05, .035, 1.5, F.dunkel, { n: 4 }).box(0, -1.95, 2.05, .5, .45, .5, F.holz2).box(0, -1.78, 2.05, .54, .1, .54, F.messing).zyl(0, -.1, 0, .2, .4, F.kupfer, { n: 7 }),
    seil: f => f.box(0, 0, 0, .07, 1, .07, F.dunkel),
    eimer: f => f.box(0, 0, 0, .5, .4, .62, F.messing).box(0, .34, 0, .4, .16, .5, '#262223'),
    wkran: f => f.zyl(0, 0, 0, .55, .5, F.stein, { n: 9 }).zyl(0, .5, 0, .24, 3.5, F.kupfer, { n: 9 }).zyl(0, 1.6, 0, .32, .2, F.messing, { n: 9 }).zyl(0, 3.2, 0, .32, .2, F.messing, { n: 9 }).kugel(0, 4.05, 0, .36, F.messing, { n: 9 }),
    wkranarm: f => f.zyl(0, 4, 0, .19, 2.9, F.kupfer, { ax: 'z', n: 9 }).zyl(0, 4, 2.6, .27, .2, F.messing, { ax: 'z', n: 9 }).zyl(0, 2.75, 2.85, .24, 1.3, F.leder, { n: 8 }).zyl(0, 2.7, 2.85, .3, .15, F.messing, { n: 8 }).box(0, 4.1, -.8, .14, .14, 1.4, F.eisen).kugel(0, 4.1, -1.5, .3, F.eisen, { n: 7 }),
    schwung: f => { const n = 22; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = (w, R, z) => [Math.cos(w) * R, Math.sin(w) * R, z]; f.quad(q(a, 1.2, .3), q(a, 1.5, .3), q(b, 1.5, .3), q(b, 1.2, .3), F.messing).quad(q(a, 1.5, 0), q(a, 1.5, .3), q(b, 1.5, .3), q(b, 1.5, 0), F.kupfer).quad(q(a, 1.2, 0), q(a, 1.2, .3), q(b, 1.2, .3), q(b, 1.2, 0), F.dunkel); } for (let i = 0; i < 3; i++) { const w = i * 1.0472, c = Math.cos(w), s = Math.sin(w); f.quad([-c * 1.25 - s * .1, -s * 1.25 + c * .1, .18], [c * 1.25 - s * .1, s * 1.25 + c * .1, .18], [c * 1.25 + s * .1, s * 1.25 - c * .1, .18], [-c * 1.25 + s * .1, -s * 1.25 - c * .1, .18], F.messing); } f.zyl(0, 0, -1.7, .14, 2.1, F.stahl, { ax: 'z', n: 7 }); },
    pleuel: f => f.box(.95, -.08, 0, 1.9, .16, .14, F.stahl).zyl(0, 0, -.1, .17, .22, F.messing, { ax: 'z', n: 8 }).zyl(1.9, 0, -.1, .17, .22, F.messing, { ax: 'z', n: 8 }),
    kstange: f => f.zyl(0, 0, 0, .09, 1.6, F.stahl, { ax: 'x', n: 7 }).box(0, -.2, 0, .34, .4, .4, F.messing),
    scheibe: f => f.zyl(0, 0, -.2, .5, .4, F.kupfer, { ax: 'z', n: 12 }).zyl(0, 0, .2, .56, .06, F.messing, { ax: 'z', n: 12 }).zyl(0, 0, -.26, .56, .06, F.messing, { ax: 'z', n: 12 }).box(.25, -.05, .24, .3, .1, .06, F.dunkel),
    welle: f => { f.zyl(0, 0, -3.6, .11, 7.4, F.stahl, { ax: 'z', n: 6 }); for (const z of [-3, -1.2, .8, 2.8]) f.box(0, -.16, z, .3, .32, .16, F.messing); },
    hammer: f => f.box(0, -.75, 0, .75, .75, .55, F.eisen).box(0, -.3, 0, .8, .12, .6, F.messing).zyl(0, 0, -.12, .15, .24, F.messing, { ax: 'z', n: 7 }),
    amboss: f => f.box(0, 0, 0, 1.1, .5, .9, F.stein).box(0, .5, 0, .8, .35, .6, F.dunkel).box(-.62, .5, 0, .12, 2.3, .14, F.messing).box(.62, .5, 0, .12, 2.3, .14, F.messing),
    pkolben: f => f.zyl(0, -1.5, 0, .09, 1.5, F.stahl, { n: 7 }).zyl(0, 0, -.12, .15, .24, F.messing, { ax: 'z', n: 7 }),
    pzyl: f => f.zyl(0, 0, 0, .5, .2, F.stein, { n: 10 }).zyl(0, .2, 0, .34, .95, F.kupfer, { n: 10 }).zyl(0, 1.1, 0, .42, .14, F.messing, { n: 10 }).zyl(0, .3, 0, .42, .12, F.messing, { n: 10 }).zyl(.3, .4, 0, .12, .8, F.kupfer, { ax: 'x', n: 7 }),
    balg: f => { for (let i = 0; i < 5; i++) f.box(0, i * .2, 0, i % 2 ? .75 : .95, .2, i % 2 ? .7 : .9, i % 2 ? '#4a2d1f' : F.leder); },
    arm: f => f.box(0, -1, 0, .13, 1, .12, F.stahl),
    schleuse: f => { f.box(0, 0, 0, 7, .6, 2.6, F.holz).box(-2.6, .6, -.9, .2, 2.6, .2, F.eisen).box(2.6, .6, -.9, .2, 2.6, .2, F.eisen).box(0, 3.1, -.2, 6.6, .16, 2.4, F.patina).box(0, 2.7, .95, 2.4, .5, .1, F.messing); },
    hochbahnhof: f => { f.box(0, -.3, 0, 8, .4, 2.6, F.holz2).box(0, 2.9, 0, 8.4, .18, 2.8, F.patina).box(0, 2.4, -1.1, 3, .6, .12, F.messing); for (const x of [-3.6, 0, 3.6]) f.box(x, .1, .9, .2, 2.8, .2, F.eisen).box(x, -.62, -.8, .34, .36, 4, F.eisen); for (const x of [-3.6, 0, 3.6]) for (const o of [-.14, .14]) f.quad([x + o, -.5, .9], [x + o, -.85, .9], [x + o, -2.3, -2.7], [x + o, -1.95, -2.7], F.messing); for (const x of [-2, 2]) f.zyl(x, 2.55, .3, .05, .4, F.eisen, { n: 5 }).zyl(x, 2.2, .3, .2, .4, '#ffd98a', { n: 7, e: 1 }); },
    tunnel: f => { f.box(-2.6, -7, 0, 1.3, 11.6, 3, F.stein).box(2.6, -7, 0, 1.3, 11.6, 3, F.stein).box(0, 4.2, 0, 6.5, 1.4, 3, F.ziegel).box(0, 5.6, 0, 7, .4, 3.4, F.messing).box(0, -.8, 3.1, 4.1, 5, 9, '#0f0c0b').box(0, -7, 0, 5, 6.2, 2.6, F.ziegel); },
    automat: f => { f.box(-.16, 0, 0, .2, .5, .24, F.eisen).box(.16, 0, 0, .2, .5, .24, F.eisen).zyl(0, .5, 0, .36, .75, F.messing, { r2: .42, n: 9 }).zyl(0, .82, 0, .45, .1, F.kupfer, { n: 9 }).zyl(0, .95, .36, .16, .1, '#ff9a45', { ax: 'z', n: 8, e: 2 }).kugel(0, 1.27, 0, .34, F.kupfer, { halb: true, n: 9, sy: 1.1 }).box(-.13, 1.36, .26, .13, .12, .12, '#bff4ff', 2).box(.13, 1.36, .26, .13, .12, .12, '#bff4ff', 2).zyl(.18, 1.5, -.12, .08, .45, F.dunkel, { n: 6 }).box(-.5, .6, .1, .14, .6, .14, F.stahl).box(.5, .6, .1, .14, .6, .14, F.stahl); },
    haus2: f => { haus(f, 0, 0, 5, 5.2, 4, { w: F.ziegel2, d: F.patina, fe: 3, dh: 1.7 }); f.box(0, 2.5, 0, 5.2, .22, 4.2, F.creme).box(0, 0, 2.05, .9, 1.7, .12, F.leder).box(-1.5, 6, -.7, .8, 1.8, .8, F.ziegel).zyl(2.2, 0, 2.15, .12, 5.2, F.kupfer, { n: 6 }); const g = new Form().rad(.75, .16, 8, F.messing); for (let i = 0; i < g.v.length; i += 7) { g.v[i] -= 1.2; g.v[i + 1] += 5.75; g.v[i + 2] += 2.1; } f.v.push(...g.v); },
    haus3: f => { haus(f, 0, 0, 4.4, 7, 4, { w: F.ziegel, d: F.schiefer, fe: 3, dh: 1.5 }); for (const y of [2.3, 4.6]) { f.box(0, y, 2.3, 3.6, .14, .9, F.eisen).box(0, y + .7, 2.72, 3.6, .08, .08, F.messing); for (const x of [-1.7, 0, 1.7]) f.box(x, y, 2.72, .08, .75, .08, F.messing); } f.box(0, 0, 2.05, .9, 1.7, .12, F.leder).zyl(1.2, 7.4, -.6, .7, 1.7, F.kupfer, { n: 9 }).kugel(1.2, 9.1, -.6, .7, F.messing, { halb: true }).box(-1.3, 7.6, -.8, .7, 1.7, .7, F.ziegel2); },
    bank: f => f.box(0, .4, 0, 1.6, .12, .5, F.holz2).box(0, .5, -.24, 1.6, .5, .08, F.holz2).box(-.6, 0, 0, .1, .4, .4, F.eisen).box(.6, 0, 0, .1, .4, .4, F.eisen),
    springbrunnen: f => { f.zyl(0, 0, 0, 2.3, .7, F.stein, { n: 14 }).zyl(0, .72, 0, 2, .03, '#69a9b8', { n: 14 }).zyl(0, .7, 0, .3, 1.6, F.kupfer, { n: 8 }).zyl(0, 2.2, 0, .3, .3, F.messing, { r2: 1.1, n: 12 }).zyl(0, 2.5, 0, .95, .03, '#69a9b8', { n: 12 }).zyl(0, 2.5, 0, .14, .8, F.messing, { n: 6 }).kugel(0, 3.4, 0, .28, F.messing); },
    torhaus: f => { f.box(0, 0, 0, 3.4, 2.7, 2.2, F.ziegel2).dach(0, 2.7, 0, 4, 1.1, 2.9, F.patina).box(0, 0, 1.12, 1.7, 2.1, .1, '#14100e').box(0, 2.15, 1.16, 2.6, .4, .14, F.messing).zyl(-1.25, 1.7, 1.2, .16, .35, '#ffd98a', { n: 6, e: 1 }).zyl(1.25, 1.7, 1.2, .16, .35, '#ffd98a', { n: 6, e: 1 }); },
    portalkran: f => { for (const x of [-10, 10]) { f.box(x, 0, -.8, .5, 9.4, .5, F.eisen).box(x, 0, .8, .5, 9.4, .5, F.eisen).box(x, 0, 0, .9, .5, 2.6, F.messing); for (const y of [3, 6]) f.box(x, y, 0, .3, .25, 1.6, F.messing); } f.box(0, 9.2, 0, 21, .7, 1.5, F.kupfer).box(0, 9.9, 0, 21, .15, 1.2, F.messing); },
    katze: f => { f.box(0, 0, 0, 1.5, .9, 1.7, F.eisen).zyl(0, -3.6, 0, .05, 3.6, F.dunkel, { n: 4 }).box(0, -4.6, 0, 1.3, 1, 1.3, F.holz2).box(0, -4.2, 0, 1.36, .16, 1.36, F.messing); },
    kiste: f => f.box(0, 0, 0, .6, .5, .6, F.holz2).box(0, .2, 0, .64, .1, .64, F.messing),
    schaufel: f => f.box(0, 0, 0, .07, 1.1, .07, F.holz2).box(0, -.25, 0, .34, .4, .08, F.stahl),
    rutsche: f => { f.quad([-.7, 0, 0], [.7, 0, 0], [.7, 1, 1], [-.7, 1, 1], F.eisen); }
  };
  /* ---------- Rohrbrücken und Förderbänder zwischen den Werken: [Art, Werk, Werk, ab Stufe, von, nach] ---------- */
  const VERBUND = [['rohr', 'zahnrad', 'schmelz', 2, [-8.6, 4.6, 38], [-1.4, 4.6, 38]], ['rohr', 'schmelz', 'rohr', 2, [7.6, 4.4, 38], [14.2, 4.4, 38]], ['rohr', 'rohr', 'glas', 3, [21.8, 4.2, 40], [27, 4.2, 42]], ['band', 'schmelz', 'halle', 3, [6.4, 3.4, 42.6], [6.4, 4.6, 47]], ['band', 'zahnrad', 'fein', 3, [-11.4, 3.6, 42.6], [-10.8, 3.8, 47.4]], ['rohr', 'fein', 'halle', 4, [-5.6, 4, 50], [2.8, 4.4, 50]], ['band', 'halle', 'lager', 4, [15.2, 3.4, 51], [21, 3.8, 51]], ['band', 'rohr', 'halle', 5, [15.4, 3.6, 42.4], [13.6, 4.4, 47]], ['rohr', 'glas', 'lager', 5, [28, 3.4, 46.4], [25.6, 3.8, 48.6]], ['rohr', 'zahnrad', 'schmelz', 6, [-8.6, 6, 37.6], [-1.1, 6, 37.6]], ['rohr', 'schmelz', 'rohr', 6, [7, 5.8, 37.7], [14.6, 5.8, 37.7]], ['rohr', 'kessel', 'zahnrad', 3, [-28.8, 5.4, 39], [-16, 5.4, 39]], ['rohr', 'kessel', 'zahnrad', 6, [-30.2, 6.4, 37.8], [-15.2, 6.4, 37.8]]];
  const werkSt = k => k === 'kessel' ? (Spiel.liFrei('kohle') ? rn(Spiel.s.kessel) : 0) : k === 'lager' ? 9 : Spiel.geFrei(k) ? rn(Spiel.s.ge[k]) : 0;
  let baender = [];
  // Kleinteile rücken vom Gleis weg
  const ORTE = DETAILS.map(D => { let [n, art, x, z] = D; if (x === undefined) return D; const R = 1.2 + ({ baum: 2.3, uhrturm: 1.8, laterne: .6 }[art] || 0); if (R < 1.3) return D; for (let j = 0; j < 40; j++) { let b = null, m = R; for (const k in BAHN) for (const q of BAHN[k].s) { const e = Math.hypot(q[0] - x, q[2] - z); if (q[1] < hoehe(x, z) + 3.5 && e < m) { m = e; b = q; } } if (!b) break; const w = m || .01; x += (x - b[0]) / w * .2; z += (z - b[2]) / w * .2; } return [n, art, x, z]; });
  const amZug = (x, z, r) => Object.values(BAHN).some(B => B.s.some(q => q[1] < bh(x, z) + 3.5 && Math.hypot(q[0] - x, q[2] - z) < r));
  function verbund() { const f = new Form(); baender = [];
    for (const [art, a, b, ab, p, q] of VERBUND) { if (Math.min(werkSt(a), werkSt(b)) < ab) continue; const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), n = Math.ceil(l / 1.2);
      const an = (i, o, y) => [p[0] + dx * i / n + Math.cos(ry) * o, p[1] + dy * i / n + y, p[2] + dz * i / n - Math.sin(ry) * o];
      if (art === 'band') { baender.push([p, q, l, ry]); for (let i = 0; i < n; i++) { f.quad(an(i, -.5, 0), an(i, .5, 0), an(i + 1, .5, 0), an(i + 1, -.5, 0), F.dunkel); for (const o of [-.55, .55]) f.quad(an(i, o, -.25), an(i, o, .2), an(i + 1, o, .2), an(i + 1, o, -.25), F.messing); } }
      else for (const [o, h, c] of [[-.28, 0, F.kupfer], [.28, .1, F.messing]]) for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const w = j / 6 * 6.283, u = (j + 1) / 6 * 6.283, e = (k, z) => an(k, o + Math.cos(z) * .22, h + Math.sin(z) * .22); f.quad(e(i, w), e(i, u), e(i + 1, u), e(i + 1, w), c); }
      const m = [p[0] + dx / 2, p[2] + dz / 2]; f.box(m[0], 0, m[1], .3, p[1] + dy / 2 - .2, .3, F.eisen).an(m[0], 0, m[1], ry).box(0, p[1] + dy / 2 - .42, 0, 1.15, .22, .3, F.messing).an(0, 0, 0); if (l > 9) for (const t of [.2, .8]) if (!amZug(p[0] + dx * t, p[2] + dz * t, 1.5)) f.box(p[0] + dx * t, 0, p[2] + dz * t, .3, p[1] - .2, .3, F.eisen).an(p[0] + dx * t, 0, p[2] + dz * t, ry).box(0, p[1] - .42, 0, 1.15, .22, .3, F.messing).an(0, 0, 0); }
    if (!f.v.length) f.box(0, -9, 0, .1, .1, .1, F.dunkel); return f; }
  /* ---------- Arbeiterstadt ---------- */
  const HAEUSER = [...[-43, -36, -29, -22, -15, -8, 13, 44].map(x => [x, 83.4]), ...[-50, -43, -36, -29, -22, -15, -8].map(x => [x, 99.6]), ...[-47, -40, -33, -26, -19, -12].map(x => [x, 109.2]), ...[17, 25, 33].map(x => [x, 117.6])].sort((a, b) => Math.hypot(a[0], (a[1] - 84) * 1.3) - Math.hypot(b[0], (b[1] - 84) * 1.3));
  const STRASSEN = [[-47, 0, 88.2], [8, 47, 84.4], [-54, -4, 104.4], [10, 46, 107], [-52, 4, 114], [8, 46, 114.6]];   // von x, bis x, z
  const PLATZ = [28, 100.4, 17, 9.5];
  let stadtLicht = [];
  const hausCache = {}; let hausLicht = [];
  function hausForm(art, st, v4) { const k = art + st + '_' + v4; if (!hausCache[k]) { const f = new Form(); KLEIN[art](f); const z = verzieren(f, art, st * 4, 0, v4); hausCache[k] = { v: f.v, z }; } return hausCache[k]; }
  function stadt() { const s = Spiel.s.stadt, f = new Form(); stadtLicht = []; hausLicht = [];
    const setz = (art, x, z, ry = 0, y = bh(x, z)) => { const g = new Form(); (typeof art === 'string' ? KLEIN[art] : art)(g); const c = Math.cos(ry), d = Math.sin(ry); for (let i = 0; i < g.v.length; i += 7) { const a = g.v[i], b = g.v[i + 2]; g.v[i] = a * c + b * d + x; g.v[i + 1] += y; g.v[i + 2] = -a * d + b * c + z; } for (const v of g.v) f.v.push(v); if (art === 'laterne') stadtLicht.push([x, y + 3, z + .6]); };
    const pflaster = (x1, x2, z1, z2, a, b) => { for (let x = x1; x < x2; x += 1.5) for (let z = z1; z < z2 - .1; z += 1.5) { const u = Math.min(x2, x + 1.5), v = Math.min(z2, z + 1.5), e = (p, q) => [p, hoehe(p, q) + .14, q], c = rausch(x * 1.3, z * 1.3); f.quad(e(x, z), e(u, z), e(u, v), e(x, v), c > .5 ? a : b); } };
    const n = s.strasse; STRASSEN.slice(0, n).forEach(([a, b, z], i) => { pflaster(a, b, z - 1.5, z + 1.5, '#7f7468', '#71665b'); for (let x = a + 4; x < b; x += 13) setz('laterne', x, z + (i % 2 ? 1.9 : -1.9)); });
    if (n > 6) for (let x = -46; x < 0; x += 9) if (!amZug(x + 3, 91.2, 3.6)) setz('baum', x + 3, 91.2, x, bh(x, 91.2) - .3); if (n > 7) for (let x = 12; x < 46; x += 11) setz('laterne', x, 116.2); if (n > 8) for (let x = -44; x < 0; x += 11) { setz('bank', x, 106.4); setz('faesser', x + 5, 112.2); } if (n > 9) for (let x = -50; x < 50; x += 20) setz('mast', x, 120.6); if (n > 10) for (const x of [-30, -8]) setz('brunnen', x, 116.8); if (n > 11) { setz('statue', -2, 101.6); setz('denkmal', 47, 118); }
    for (let i = 0; i < s.haus; i++) { const [x, z] = HAEUSER[i]; const art = ['haus', 'haus2', 'haus', 'haus3', 'haus2'][i % 5]; setz(g => { g.v = hausForm(art, s.rathaus, i * 7 % 4).v.slice(); }, x, z); for (const p of hausForm(art, s.rathaus, i * 7 % 4).z.licht) hausLicht.push([x + p[0], bh(x, z) + p[1], z + p[2]]); }
    if (s.markt || s.rathaus) pflaster(PLATZ[0] - PLATZ[2] / 2 - 4, PLATZ[0] + PLATZ[2] / 2 + 4, 95.4, 105.6, '#a08c72', '#8d7a64');
    const M = [['stand', 20, 98], ['stand', 36, 98], ['springbrunnen', 28, 100.4], ['stand', 20, 103], ['stand', 36, 103], ['kisten', 24, 104], ['laterne', 23.4, 97], ['laterne', 32.6, 97], ['karren', 32, 104], ['pavillon', 41.5, 100.4]]; M.slice(0, s.markt).forEach(([a, x, z]) => setz(a, x, z));
    if (s.rathaus) setz(g => { g.v = BAU.rathaus(s.rathaus).v; }, ORT.rathaus.x, ORT.rathaus.z);
    if (Spiel.liFrei('stadt')) { for (const q of BSTEIG.stadt) setz('schleuse', q.x, q.z, q.ry, bh(q.x, q.z) - .15); setz('torhaus', -2, 75.1); setz('torhaus', -17.6, 47.6, Math.PI / 2); stadtLicht.push([-2, 2, 78], [-14.5, 2, 47.6]); }
    if (!f.v.length) f.box(0, -9, 0, .1, .1, .1, F.dunkel); return f; }
  /* ---------- Schnitt durch den Berg ---------- */
  const GAENGE = [['eisen', 2.2, 14.5], ['kupfer', 8, 10.5], ['zink', 13.6, 7.6], ['quarz', 19, 5.2], ['silber', 24.4, 3.5]], ZS = BZ + 1;
  function schnitt(offen) {
    const f = new Form(), st = .4, prof = x => { let m = -1; for (const z of [ZS, ZS - .7]) m = Math.max(m, hoehe(x, z)); return m; };
    const drin = (x, y) => { if (Math.abs(x) < 1.15 && y > 1.5 && y < (offen.silber ? 27.5 : 23)) return true; for (const [k, gy, gw] of GAENGE) if (offen[k] && Math.abs(x) < gw && y > gy && y < gy + 3.5) return true; return false; };
    const sch = ['#6b4636', '#7d5440', '#5f4436', '#8a5e45', '#70503f'], erz = { eisen: '#a8644a', kupfer: '#4fae97', zink: '#9fb0c9', quarz: '#e0d8f2', silber: '#c9d8e4' };
    for (let x = -28; x < 28; x += st) { const hx = Math.min(prof(x), prof(x + st)); for (let y = -.4; y < hx; y += st) { const cx = x + st / 2, cy = y + st / 2; if (drin(cx, cy)) continue; const s = Math.floor((cy + Math.sin(cx * .22) * 1.2 + rausch(cx * .5, cy * .5) * .8) / 2.3); let c = hex(sch[((s % 5) + 5) % 5]); const d = .92 + rausch(cx * 1.9, cy * 1.9) * .16; c = c.map(v => v * d);
      for (const [k, gy, gw] of GAENGE) if (Math.abs(cy - gy - 1.7) < 2.9 && Math.abs(cx) < gw + 3.5 && rausch(cx * .8 + gy * 3, cy * .8) > .68) c = c.map((v, i) => v * .35 + hex(erz[k])[i] * .62); f.quad([x, y, ZS], [x + st, y, ZS], [x + st, Math.min(y + st, hx), ZS], [x, Math.min(y + st, hx), ZS], c); } }
    for (const [k, gy, gw] of GAENGE) if (offen[k]) { const t = ZS - 3.4, y0 = gy, y1 = gy + 3.6; f.quad([-gw, y0, t], [gw, y0, t], [gw, y1, t], [-gw, y1, t], '#4b342a').quad([-gw, y0, t], [gw, y0, t], [gw, y0, ZS], [-gw, y0, ZS], '#6e5341').quad([-gw, y1, t], [gw, y1, t], [gw, y1, ZS], [-gw, y1, ZS], '#33241d').quad([-gw, y0, t], [-gw, y1, t], [-gw, y1, ZS], [-gw, y0, ZS], '#57402f').quad([gw, y0, t], [gw, y1, t], [gw, y1, ZS], [gw, y0, ZS], '#57402f');
      for (let x = -gw + 1.4; x < gw; x += 2.8) if (Math.abs(x) > 1.5) f.box(x, y0, ZS - .2, .28, 3.4, .28, F.holz2).box(x, y1 - .4, ZS - 1.6, .3, .35, 3, F.holz2).box(x + 1.2, y1 - .9, ZS - 1.8, .3, .4, .3, '#ffd98a', 2); for (const z of [ZS - .8, ZS - 1.7]) f.box(0, y0 + .02, z, gw * 2 - .4, .08, .1, F.stahl);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.kugel(s * (gw - .3), y0 + .4 + i * .75, ZS - .8 - (i % 2), .4, erz[k], { n: 5, m: 3 }); }
    f.quad([-1.2, 1.5, ZS - 2.4], [1.2, 1.5, ZS - 2.4], [1.2, 26.5, ZS - 2.4], [-1.2, 26.5, ZS - 2.4], '#2b1f1a'); for (const x of [-1.05, 1.05]) f.box(x, 1.5, ZS - .3, .16, 25, .16, F.messing); return f;
  }

  /* ---------- WebGL ---------- */
  const VS = `#version 300 es
  layout(location=0) in vec3 p;layout(location=1) in vec4 c;layout(location=2) in vec4 m0;layout(location=3) in vec4 m1;layout(location=4) in vec4 m2;layout(location=5) in vec4 m3;layout(location=6) in vec4 t;
  uniform mat4 vp,sm;out vec3 w;out vec4 f;out vec4 s;out float tn;void main(){vec4 q=mat4(m0,m1,m2,m3)*vec4(p,1.);w=q.xyz;f=vec4(c.rgb*t.rgb,c.a);tn=t.a;s=sm*q;gl_Position=vp*q;}`;
  const FS = `#version 300 es
  precision highp float;precision highp sampler2DShadow;in vec3 w;in vec4 f;in vec4 s;in float tn;uniform sampler2DShadow sh;uniform vec3 sonne,sonnF,himF,bodF,auge;uniform float nacht,schat;uniform vec4 cut;uniform int nl;uniform vec4 li[20];uniform vec3 lf[20];out vec4 o;
  void main(){if(cut.w>.5&&cut.z<w.z&&w.y>-.55&&length(w.xz-cut.xy)<33.)discard;vec3 n=normalize(cross(dFdx(w),dFdy(w)));vec3 a=f.rgb*f.rgb;float d=max(dot(n,sonne),0.);
  if(schat>.5&&d>0.){vec3 q=s.xyz/s.w*.5+.5;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float b=.0016;float z=0.;for(int i=0;i<4;i++)z+=texture(sh,vec3(q.xy+vec2(float(i%2)-.5,float(i/2)-.5)/1500.,q.z-b));d*=z*.25;}}
  vec3 l=mix(bodF,himF,n.y*.5+.5)+sonnF*d;if(nacht>.05)for(int i=0;i<nl;i++){vec3 r=li[i].xyz-w;float e=length(r);l+=lf[i]*nacht*max(dot(n,r/e)*.6+.4,0.)/(1.+e*e*li[i].w);}
  vec3 h=a*l;float e=f.a;if(e>1.5)h=a*2.4;else if(e>.01)h=mix(h,a*2.1,nacht*min(e,1.));h=h/(h*.18+1.);h*=1.12;
  o=vec4(sqrt(h),1.)*tn;}`;
  const VSS = `#version 300 es
  layout(location=0) in vec3 p;layout(location=2) in vec4 m0;layout(location=3) in vec4 m1;layout(location=4) in vec4 m2;layout(location=5) in vec4 m3;uniform mat4 vp;out vec3 w;void main(){vec4 q=mat4(m0,m1,m2,m3)*vec4(p,1.);w=q.xyz;gl_Position=vp*q;}`;
  const FSS = `#version 300 es
  precision highp float;in vec3 w;uniform vec4 cut;void main(){if(cut.w>.5&&cut.z<w.z&&w.y>-.55&&length(w.xz-cut.xy)<33.)discard;}`;
  const VP = `#version 300 es
  layout(location=0) in vec4 p;layout(location=1) in vec4 c;uniform mat4 vp;uniform float gr;out vec4 f;void main(){gl_Position=vp*vec4(p.xyz,1.);gl_PointSize=min(p.w*gr/gl_Position.w,400.);f=c;}`;
  const FP = `#version 300 es
  precision mediump float;in vec4 f;uniform float art;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float a=1.-d;if(art>.5){a=a*a*a;o=vec4(f.rgb*f.a*a,0.);}else{float s=.82+.25*(-q.y);a=smoothstep(0.,.55,a)*f.a;o=vec4(f.rgb*s*a,a);}}`;
  const VH = `#version 300 es
  out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,.99999,1.);}`;
  const FH = `#version 300 es
  precision mediump float;in vec2 u;uniform vec3 oben,unten;uniform float nacht,seite;out vec4 o;void main(){vec3 c=mix(unten,oben,smoothstep(0.,1.,u.y));if(nacht>.2){vec2 g=floor(u*vec2(seite,1.)*170.);float h=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5);if(h>.9965&&u.y>.45)c+=vec3(.5,.48,.4)*nacht*(h-.9965)*285.;}o=vec4(c,1.);}`;
  function prog(v, f) { const p = gl.createProgram(); for (const [t, q] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return new Proxy({ p, u: {} }, { get: (o, k) => k === 'p' ? p : (o.u[k] ??= gl.getUniformLocation(p, k)) }); }
  function netz(name, form, opt = {}) {
    const alt = meshes[name]; if (alt) { gl.deleteBuffer(alt.b); gl.deleteBuffer(alt.i); gl.deleteVertexArray(alt.a); }
    const a = gl.createVertexArray(), b = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(form.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, i); for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 80, k * 16); gl.vertexAttribDivisor(2 + k, 1); } gl.bindVertexArray(null);
    meshes[name] = { a, b, i, n: form.v.length / 7, d: [], ...opt };
  }
  const WEISS = [1, 1, 1, 1], put = (n, m, t = WEISS) => { const q = meshes[n]; if (q) q.d.push(...m, ...t); };
  let schT, schF, punktB, punktA;
  function start(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; }); cv.addEventListener('webglcontextrestored', () => location.reload());
    P = prog(VS, FS); PS = prog(VSS, FSS); PP = prog(VP, FP); start.h = prog(VH, FH);
    schT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, schT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    schF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, schF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, schT, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    punktA = gl.createVertexArray(); punktB = gl.createBuffer(); gl.bindVertexArray(punktA); gl.bindBuffer(gl.ARRAY_BUFFER, punktB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
    const [g, b] = gelaende(false); netz('boden', g); netz('berg', b, { cut: true }); for (const k in BAHN) netz('gleis_' + k, gleis(BAHN[k], k === 'gipfel'), { cut: k === 'gipfel' });
    for (const k in KLEIN) { const f = new Form(); KLEIN[k](f); netz(k, f); } for (const k of ['kuppel', 'portal']) netz(k, BAU[k](), { cut: true });
    for (const k in LINIEN) { for (let i = 0; i < 3; i++) netz('lok_' + k + i, lok(LINIEN[k].f, i)); netz('wagen_' + k, wagen(k === 'kohle' ? '#5a5f5c' : k === 'wasser' ? F.kupfer : k === 'handel' ? '#3c4f78' : k === 'stadt' ? '#8a3f4a' : k === 'gipfel' ? '#4c6e58' : '#8a5a3c', k === 'wasser' ? 'tank' : k === 'handel' ? 'kasten' : k === 'stadt' ? 'person' : '')); }
    netz('lrad', new Form().zyl(-.86, 0, 0, .48, .14, F.kupfer, { ax: 'x', n: 12 }).zyl(.72, 0, 0, .48, .14, F.kupfer, { ax: 'x', n: 12 }).box(-.93, -.4, 0, .1, .8, .12, F.messing).box(.93, -.4, 0, .1, .8, .12, F.messing));
    netz('zrad', new Form().rad(1, .24, 9, F.messing)); for (const n of [5, 6, 8, 9, 10, 11, 13, 18]) netz('z' + n, new Form().rad(ZR(n), .24, n, n < 9 ? F.kupfer : F.messing).zyl(0, 0, -.7, .1, .7, F.dunkel, { ax: 'z', n: 6 })); netz('entlade', entlade()); netz('wasserrohr', wasserrohr()); netz('handelsband', handelsband()); netz('schlot1', schlot(new Form(), 0, 0, 0, 1, .5)); netz('ring', new Form().zyl(0, 0, 0, .74, .34, '#ffffff', { n: 10 }));
    const see = new Form(); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, b = (i + 1) / 28 * 6.2832; see.tri([48, -.42, -8], [48 + Math.cos(a) * 14.5, -.42, -8 + Math.sin(a) * 16.5], [48 + Math.cos(b) * 14.5, -.42, -8 + Math.sin(b) * 16.5], '#3f7f8c'); } netz('see', see); netz('sohle', new Form().zyl(BX, -.6, BZ, BR * 1.2, .35, '#6a4a38', { n: 32 }));
    ok = true; return true;
  }
  const PORTALE = [['eisen', -9.5, 14], ['kupfer', -3.5, 12.2], ['zink', 3.5, 9], ['quarz', 8, 4.5], ['silber', 2.6, 1.4]].map(([k, x, z]) => { const h = hoehe(x, z + 1); return { k, x, z, y: h }; });
  let langJetzt = false, stadtKey = '';
  function aufbauen() {            // Gebäude je nach Ausbaustufe neu formen
    const lang = Spiel.rang('s_stadt') > 0; if (lang !== langJetzt) { langJetzt = lang; sonneM = null; netz('boden', gelaende(lang)[0]); }
    const sk = JSON.stringify([lang, Spiel.s.stadt, Spiel.liFrei('stadt'), Spiel.rang('w_auto'), Spiel.s.auto.length]); if (sk !== stadtKey) { stadtKey = sk; if (lang) netz('stadt', stadt()); }
    { const s = Spiel.s; for (const k in s.ge) gebaeude(k, s.ge[k], rn(s.ge[k])); gebaeude('lager', s.lagerLvl * 2, rn(s.lagerLvl * 2)); gebaeude('kessel', s.kessel, rn(s.kessel)); gebaeude('auto', s.auto.length * 12, s.auto.length); }
    const s = Spiel.s, off = {}; for (const [k] of GAENGE) off[k] = Spiel.stFrei(k);
    const key = JSON.stringify([Object.keys(s.ge).map(k => Spiel.geFrei(k) ? rn(s.ge[k]) : 0), rn(s.kessel), rn(s.lagerLvl * 2), off, Spiel.liFrei('kohle'), Spiel.liFrei('gipfel')]); if (key === gebaut) return; gebaut = key;
    if (!meshes.b_warte) { netz('b_warte', BAU.warte(), { cut: true }); netz('b_kohle', BAU.kohle()); netz('b_wasser', BAU.wasser()); } netz('schnitt', schnitt(off), { innen: true }); netz('verbund', verbund()); netz('zulauf', zulaufNetz());
  }

  /* ---------- Züge: Lage aus dem Fahrplan ---------- */
  function zugOrt(k, i) { const L = Spiel.s.li[k], f = Spiel.fahrplan(k), b = BAHN[k], p = (L.phase + i / L.zuege) % 1, sanft = t => { const r = .12; return t < r ? t * t / (2 * r) / (1 - r) : t > 1 - r ? 1 - (1 - t) * (1 - t) / (2 * r) / (1 - r) : (t - r / 2) / (1 - r); };
    if (p < f.a) return { d: b.a, steht: 1, t: p / f.a }; if (p < f.b) return { d: b.a + b.ab * sanft((p - f.a) / (f.b - f.a)) }; if (p < f.c) return { d: b.b, steht: 1, ziel: 1, t: (p - f.b) / (f.c - f.b) }; return { d: b.b + (b.L - b.ab) * sanft((p - f.c) / (1 - f.c)) }; }
  const qualm = (x, y, z, gr, dunkel, vy = 1.6, leben = 3) => { if (rauch.length < 560 && (rauchF === 1 || Math.random() < rauchF)) rauch.push([x, y, z, gr, dunkel, vy, 0, leben, (Math.random() - .5) * .5]); };
  const wegBau = p => { const l = [0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; l.push(l[i] + Math.hypot(a[0] - b[0], a[1] - b[1])); }); return { p, l, L: l[p.length] }; };
  const STADTWEGE = [[[-46, 88.7], [-1, 88.7], [-1, 87.7], [-46, 87.7]], [[-53, 104.4], [-5, 104.4], [-5, 103.6], [-53, 103.6]], [[-51, 114], [3, 114], [3, 113.2], [-51, 113.2]], [[17.5, 100.4], [23, 96.4], [33, 96.4], [38.5, 100.4], [33, 105], [23, 105]], [[9, 84.4], [40, 84.4], [40, 85.2], [9, 85.2]]].map(wegBau);
  const WEGE = [[[-20, 46], [-4, 46], [14, 46], [17, 47], [17, 54], [2, 55], [-15, 53], [-20, 48]], [[-6, 34], [12, 34], [26, 36], [25, 46], [11, 46], [11, 35], [-5, 35]], [[-30.6, 47.8], [-24.8, 48.6], [-26.4, 53], [-34, 53], [-34, 52], [-30.6, 51.4]], [[-19, 25.5], [-20, 34], [-20.4, 46], [-3, 46], [-4, 34], [-14, 26]], [[-44, 71], [-10, 70], [20, 70], [44, 67], [20, 71], [-10, 71.5]], [[34, 34], [36, 47], [28, 54], [14, 55], [28, 53], [35, 45]], [[-20, 60.6], [2, 62.4], [20, 61], [2, 61.4]]]
    .map(wegBau);
  const wegOrt = (w, d) => { d = ((d % w.L) + w.L) % w.L; let i = 0; while (w.l[i + 1] < d) i++; const a = w.p[i], b = w.p[(i + 1) % w.p.length], t = (d - w.l[i]) / (w.l[i + 1] - w.l[i]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
  // [Stand x, Höhe (null = Boden), z, Zug x, z, am Ziel?]
  const VERLADER = {}; let gehPlan = '', gehL = [];
  // Verteilt Leute gleichmäßig auf die Wege, jede Richtung hat ihre eigene Spur, so läuft niemand ineinander
  function gehen(wege, n, name) { const key = name + n + wege.length; gehen.c ??= {}; if (gehen.c[name]?.key === key) return gehen.c[name].l; const frei = wege.map(w => ({ w, max: Math.max(1, Math.floor(w.L / 1.9)), n: [0, 0] })), l = []; let k = 0;
    for (let i = 0; i < n; i++) { let v = 0; while (v < frei.length * 2 && frei[k % frei.length].n[Math.floor(k / frei.length) % 2] >= frei[k % frei.length].max) { k++; v++; } if (v >= frei.length * 2) break; const f = frei[k % frei.length], r = Math.floor(k / frei.length) % 2; l.push([f, r, f.n[r]++]); k++; }
    gehen.c[name] = { key, l }; return l; }
  function gangOrt([f, r, j], t) { const d = (r ? -1 : 1) * t * 1.15 + j * f.w.L / f.n[r] + r * 1.3, [x, z, ry] = wegOrt(f.w, d), a = r ? ry + Math.PI : ry; return [x - Math.cos(a) * .55, z + Math.sin(a) * .55, a]; }
  const JACKEN = ['#8c4a35', '#4d6b63', '#a77a3b', '#5d5148', '#7b3f3a', '#46566b'].map(h => [...hex(h), 1]);
  const boden = {}; const bh = (x, z) => boden[(x * 2 | 0) + '_' + (z * 2 | 0)] ??= hoehe(x, z);
  const farbM = {}, fm = h => farbM[h] ??= [...hex(h), 1];
  const nebel = {}; // Dampf über gesperrten Orten, 1 = zu, 0 = weg
  const NEBEL = { zahnrad: [-12, 39.5, 4.6], rohr: [18, 39.5, 4.6], auto: [-43.8, 19, 4.6], glas: [29, 43, 4.2], fein: [-9, 50, 4], halle: [9, 50.3, 5.4], kessel: [-34, 41, 6], kohle: [-54, -17, 8], wasser: [47, -5, 12] };
  const offen = k => k === 'kessel' || k === 'kohle' ? Spiel.liFrei('kohle') : k === 'wasser' ? Spiel.liFrei('wasser') : k === 'auto' ? Spiel.rang('w_auto') > 0 : Spiel.geFrei(k);

  // Platz neben dem Gleis: vor = Abstand vor dem Haltepunkt der Lok, (px, pz) legt die Seite fest
  function amGleis(k, ziel, vor, px, pz, ab = 3.05) { const b = BAHN[k], q = b.bei((ziel ? b.b : b.a) - vor), a = q.ry, s = (px - q.x) * -Math.cos(a) + (pz - q.z) * Math.sin(a) > 0 ? 1 : -1, nx = -Math.cos(a) * s, nz = Math.sin(a) * s;
    return { x: q.x + nx * ab, z: q.z + nz * ab, y: q.y, ry: a - Math.PI / 2 + (s < 0 ? Math.PI : 0), nx, nz, tx: Math.sin(a), tz: Math.cos(a), s, q }; }
  // Bahnsteige nur dort, wo Kisten oder Leute einsteigen
  const STEIGE = { stadt: [[0, 7, -16, 99], [1, 7, 7, 70]], handel: [[0, 3, 18, 55]] };
  // Silos mit Rutschen über den Wagen: [Bahn, Abstand vor der Lok, Seite x, z]
  const SILO = { erz: amGleis('erz', 0, 7, -10, 8, 3.3), kohle: amGleis('kohle', 0, 7, -58, -22, 3.3), gipfel: amGleis('gipfel', 0, 6, 0, -9, 3.3) };
  const BSTEIG = {}; for (const k in STEIGE) BSTEIG[k] = STEIGE[k].map(a => ({ ...amGleis(k, ...a), ziel: a[0], hoch: k === 'handel' || k === 'gipfel' }));
  // Kohle: Trichter am Gleis, Schaufelkette zum Bunker. Wasser: Kräne am Gleis
  const KIPPE = amGleis('kohle', 1, 5, -34, 40, 2.6), KRAN = [amGleis('wasser', 1, 4, -32, 42, 2.5), amGleis('wasser', 0, 3, 50, 10, 2.5)];
  const KIPP = { kohle: [KIPPE, 4.4], erz: [amGleis('erz', 1, 5, 12, 38, 2.5), 3.1], gipfel: [amGleis('gipfel', 1, 5, 4, 40, 2.4), 2.9] };
  const EB = [KIPP.gipfel[0].x + .2, 35.95];   // Erzbunker hinter der Schmelzhütte
  const KT = [KIPPE.x + .3, .75, KIPPE.z], KB = [-38.5, 6.2, 42.4], MA = [-37.2, 1.8, 49.7], WX = -39.3, WY = 4.6;
  function entlade() { const f = new Form(), K = KIPPE, y = bh(K.x, K.z) - .2;
    f.an(K.x, y, K.z, K.ry).box(0, 0, 0, 8.4, 1.1, 1.7, F.eisen).box(0, 1.1, 0, 8, .12, 1.3, '#262223'); for (const z of [-.8, .8]) f.box(0, 1.05, z, 8.6, .22, .16, F.messing); for (const x of [-4.2, 0, 4.2]) f.box(x, 0, 0, .25, 1.2, 1.9, F.messing); f.an(0, 0, 0);
    const d = [0, 1, 2].map(i => KB[i] - KT[i]), l = Math.hypot(d[0], d[2]), sx = -d[2] / l, sz = d[0] / l, e = (u, o, h) => [KT[0] + d[0] * u + sx * o, KT[1] + d[1] * u + h, KT[2] + d[2] * u + sz * o];
    for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6; f.quad(e(a, -.34, 0), e(a, .34, 0), e(b, .34, 0), e(b, -.34, 0), F.dunkel); for (const o of [-.42, .42]) f.quad(e(a, o, -.35), e(a, o, .16), e(b, o, .16), e(b, o, -.35), F.messing); }
    for (const u of [.38, .72]) { const q = e(u, 0, -.3); for (const o of [-.4, .4]) f.box(q[0] + sx * o, 0, q[2] + sz * o, .16, q[1], .16, F.eisen); }
    f.box(-37.9, 3.9, 42.6, 1.9, 1.9, 1.7, F.eisen).box(-37.9, 5.8, 42.6, 2.1, .16, 1.9, F.messing).box(-37.9, 5.7, 42.6, 1.6, .16, 1.4, '#262223'); for (const x of [-38.7, -37.1]) for (const z of [41.9, 43.3]) f.box(x, 0, z, .2, 4, .2, F.eisen); f.zyl(-37.2, 2.3, 42.8, .3, 1.7, F.kupfer, { n: 8 });
    // Dampfmaschine: Sockel, Zylinder, Lager, Dampfrohr zum Kessel, Transmission
    f.box(MA[0] + 1.9, -.2, MA[2] - .4, 6.4, .55, 2.9, F.stein).box(MA[0] + 1.9, .35, MA[2] - .4, 6, .2, .8, F.dunkel).zyl(MA[0] + 2.9, MA[1], MA[2] - .4, .55, 1.7, F.kupfer, { ax: 'x', n: 12 }); for (const x of [2.85, 3.7, 4.55]) f.zyl(MA[0] + x, MA[1], MA[2] - .4, .63, .14, F.messing, { ax: 'x', n: 12 });
    f.box(MA[0] + 3.7, .5, MA[2] - .4, 1.3, .8, .7, F.eisen).box(MA[0] + 1.75, 1.45, MA[2] - .4, 1.7, .12, .5, F.eisen); for (const x of [1.1, 2.4]) f.box(MA[0] + x, .5, MA[2] - .4, .16, 1, .4, F.eisen); for (const z of [-.1, -1.2]) f.box(MA[0], .3, MA[2] + z, .5, 1.45, .2, F.eisen);
    f.zyl(MA[0] + 3.7, 2.3, MA[2] - .4, .16, 1.5, F.kupfer, { n: 7 }).zyl(MA[0] + 3.7, 3.7, 44.3, .16, MA[2] - 44.6, F.kupfer, { ax: 'z', n: 7 }).zyl(MA[0] + 3.7, 2.4, 44.4, .16, 1.4, F.kupfer, { n: 7 }).kugel(MA[0] + 3.7, 3.7, MA[2] - .4, .26, F.messing, { n: 8 });
    for (const z of [43.2, 47.8]) f.box(WX, 0, z, .24, WY, .24, F.eisen).box(WX, WY - .25, z, .5, .5, .3, F.messing);
    { const a = [MA[0], MA[1]], b = [WX, WY], w = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, z = MA[2] - 1.6; for (const s of [-.5, .5]) { const ox = Math.cos(w) * s, oy = Math.sin(w) * s; f.quad([a[0] + ox, a[1] + oy, z - .13], [a[0] + ox, a[1] + oy, z + .13], [b[0] + ox, b[1] + oy, z + .13], [b[0] + ox, b[1] + oy, z - .13], F.leder); } }
    return f; }
  // Förderband mit Stützen von a nach b
  function band(f, a, b, br = .42) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), sx = Math.cos(ry), sz = -Math.sin(ry), n = Math.max(2, Math.ceil(l / 1.3)), e = (u, o, h) => [a[0] + dx * u + sx * o, a[1] + dy * u + h, a[2] + dz * u + sz * o];
    for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; f.quad(e(u, -br, 0), e(u, br, 0), e(v, br, 0), e(v, -br, 0), F.dunkel); for (const o of [-br - .08, br + .08]) f.quad(e(u, o, -.28), e(u, o, .2), e(v, o, .2), e(v, o, -.28), F.messing); }
    const m = Math.max(1, Math.round(l / 3.2)); for (let i = 0; i <= m; i++) { const q = e(Math.min(.97, .03 + i / m * .94), 0, -.26), g = hoehe(q[0], q[2]); if (q[1] - g < .4 || Object.values(BAHN).some(B => B.s.some(s => s[1] < q[1] && Math.hypot(s[0] - q[0], s[2] - q[2]) < 2))) continue; for (const o of [-br, br]) f.box(q[0] + sx * o, g - .4, q[2] + sz * o, .16, q[1] - g + .4, .16, F.eisen); f.an(q[0], 0, q[2], ry).box(0, q[1] - .1, 0, br * 2 + .2, .12, .16, F.messing).an(0, 0, 0); }
    return [a, b, Math.hypot(l, dy), ry]; }
  let zulauf = [];
  function zulaufNetz() { const f = new Form(); zulauf = []; const S = SILO.erz, ob = S.q.y + 6.35; let i = 0;
    for (const p of PORTALE) if (Spiel.stFrei(p.k) && Spiel.liVon(p.k) === 'erz') { const o = [-2.6, .2, 2.4, 1.3][i++ % 4]; zulauf.push([...band(f, [p.x, p.y + .7, p.z + 1.5], [S.x + S.tx * o + S.nx * .3, ob, S.z + S.tz * o + S.nz * .3]), STOLLEN[p.k].w]); }
    if (Spiel.liFrei('gipfel')) { const G = SILO.gipfel, w = PORTALE.filter(p => Spiel.stFrei(p.k) && Spiel.liVon(p.k) === 'gipfel').map(p => STOLLEN[p.k].w); if (w.length) zulauf.push([...band(f, [-3.6, 30.9, -10.6], [G.x + .1, G.q.y + 7.1, -11]), w]); }   // Aufzug im Berg, oben ein eigener Stollenmund
    if (Spiel.liFrei('kohle')) { const K = SILO.kohle, y = bh(-54.5, -17); zulauf.push([...band(f, [-54.5, y + 4.6, -17], [K.x + K.nx * .3, Math.max(K.q.y + 6.35, 0), K.z + K.nz * .3]), 'kohle']); }
    // Kipptrichter und Erzbunker an der Schmelzhütte
    { const K = KIPP.erz[0], y = bh(K.x, K.z) - .25; f.an(K.x, y, K.z, K.ry).box(0, 0, 0, 6, 1.15, 1.3, F.eisen).box(0, 1.15, 0, 5.7, .12, 1, '#8c5a44'); for (const z of [-.62, .62]) f.box(0, 1.1, z, 6.2, .22, .14, F.messing); for (const x of [-3, 0, 3]) f.box(x, 0, 0, .22, 1.25, 1.45, F.messing); f.an(0, 0, 0);
      f.box(EB[0], 4, EB[1], 5.2, 2.1, 1.5, F.eisen).box(EB[0], 6.1, EB[1], 5.4, .16, 1.7, F.messing).box(EB[0], 6, EB[1], 4.8, .2, 1.2, '#8c5a44'); for (const x of [-2.4, -.8, .8, 2.4]) f.box(EB[0] + x, 4, EB[1] - .72, .18, 2.1, .16, F.messing); for (const x of [-2.4, 2.4]) f.box(EB[0] + x, -.3, EB[1] - .5, .3, 4.4, .3, F.eisen); f.zyl(EB[0], 2.6, EB[1] + .1, .35, 1.6, F.kupfer, { n: 8 }).zyl(EB[0], 2.8, EB[1] + .1, .35, 1.6, F.kupfer, { ax: 'z', n: 8 });
      const e = K.tx < 0 ? 1 : -1; zulauf.push([...band(f, [K.x + K.tx * 2.3 * e, y + 1.35, K.z + K.tz * 2.3 * e], [EB[0] + 2.2, 5.75, EB[1]], .34), 'eisenerz']); }
    return f; }
  function wasserrohr() { const f = new Form(), a = KRAN[0], b = KRAN[1]; f.zyl(-28, .7, a.z, .2, a.x + 28, F.kupfer, { ax: 'x', n: 7 }).zyl(-28, .7, 40.6, .2, a.z - 40.4, F.kupfer, { ax: 'z', n: 7 }).kugel(-28, .7, a.z, .3, F.messing, { n: 8 }).kugel(-28, .7, 40.6, .3, F.messing, { n: 8 }).zyl(-29.4, .7, 40.6, .2, 1.5, F.kupfer, { ax: 'x', n: 7 }); for (const z of [41.6, a.z - 1]) f.box(-28, -.2, z, .5, .75, .3, F.stein); f.zyl(41.4, .9, 5.3, .2, b.z - 5.3, F.kupfer, { ax: 'z', n: 7 }).zyl(Math.min(41.4, b.x), .9, b.z, .2, Math.abs(41.4 - b.x) + .05, F.kupfer, { ax: 'x', n: 7 }).kugel(41.4, .9, b.z, .3, F.messing, { n: 8 }); for (const z of [6.6, b.z - .8]) f.box(41.4, bh(41.4, z) - .3, z, .45, 1.1 - bh(41.4, z), .3, F.stein); return f; }
  function handelsband() { const f = new Form(), a = HB[0], b = HB[1], n = 6, l = Math.hypot(b[0] - a[0], b[2] - a[2]), sx = -(b[2] - a[2]) / l, sz = (b[0] - a[0]) / l, e = (u, o, h) => [a[0] + (b[0] - a[0]) * u + sx * o, a[1] + (b[1] - a[1]) * u + h, a[2] + (b[2] - a[2]) * u + sz * o];
    for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; f.quad(e(u, -.45, 0), e(u, .45, 0), e(v, .45, 0), e(v, -.45, 0), F.dunkel); for (const o of [-.52, .52]) f.quad(e(u, o, -.3), e(u, o, .2), e(v, o, .2), e(v, o, -.3), F.messing); }
    for (const u of [.06, .32, .5]) { const q = e(u, 0, -.25), y = bh(q[0], q[2]) - .2; for (const o of [-.42, .42]) f.box(q[0] + sx * o, y, q[2] + sz * o, .18, q[1] - y, .18, F.eisen); f.an(q[0], 0, q[2], Math.atan2(-sz, sx)).box(0, y + (q[1] - y) * .6, 0, .95, .12, .14, F.messing).an(0, 0, 0); } return f; }
  const HB = [[21.95, 1.15, 53], [BSTEIG.handel[0].x + 2.6, 6.12, BSTEIG.handel[0].z - 1]];
  let maschW = 0; const kranW = [1.25, 1.25];
  function getriebe(o, y, an, t, lvl = 0) { o.raeder.forEach((G, gi) => { const w0 = an ? t * .9 / ZR(G.n) : .4, z = o.z + G.p[2], L = [[o.x + G.p[0], y + G.p[1], G.n, w0]]; put('z' + G.n, lage(L[0][0], L[0][1], z, 0, 0, 1, w0));
      const dazu = (i, m, w) => { const [X, H, n, th] = L[i], d1 = 1.5 * Math.PI / n, d2 = 1.5 * Math.PI / m, D = (ZR(n) + ZR(m)) * .92, a = w + Math.PI - d2 - ((th + d1 - w) * n + Math.PI) / m; L.push([X + Math.cos(w) * D, H + Math.sin(w) * D, m, a]); put('z' + m, lage(X + Math.cos(w) * D, H + Math.sin(w) * D, z, 0, 0, 1, a)); };
      for (const [m, w] of G.kette) dazu(0, m, w);
      const neu = gi ? 0 : Math.min(6, Math.floor(lvl / 10)), s = G.p[0] > 0 ? -1 : 1, rand = (o.halb || 3.6) - .5; let i0 = G.kette.length;
      for (let i = 0; i < neu; i++) { const m = [6, 9, 5, 8, 6, 10][i], hoch = L[i0][1] - y > 3 ? -1 : 1, w = (i % 2 ? hoch : -hoch) * .5, a = s > 0 ? w : Math.PI - w, D = (ZR(L[i0][2]) + ZR(m)) * .92, x = L[i0][0] + Math.cos(a) * D; if (Math.abs(x - o.x) > rand) break; dazu(i0, m, a); i0 = L.length - 1; }
      kurbel(L[0], y, z + .42, G.an); if (neu > 1 && L.length > G.kette.length + 2) kurbel(L[i0], y, z + .42, 'pumpe'); }); }
  // Kurbel treibt Hammer, Pumpe oder Blasebalg
  function kurbel([x, h, n, th], y, zz, art) { const p = h - y, rk = ZR(n) * .5, l = Math.max(.7, art === 'hammer' ? p - rk - 1.75 : art === 'pumpe' ? p - rk - 1.35 : p - rk - .75), cx = Math.cos(th) * rk, cy = Math.sin(th) * rk, ys = cy - Math.sqrt(Math.max(.01, l * l - cx * cx)), m = lage(x + cx, h + cy, zz, 0, 0, 1, Math.atan2(ys - cy, -cx) + Math.PI / 2), S = h + ys, g = bh(x, zz) - .08;
    for (const i of [4, 5, 6]) m[i] *= l; put('arm', m);
    if (art === 'hammer') { put('hammer', lage(x, S, zz)); put('amboss', lage(x, g, zz)); } else if (art === 'pumpe') { put('pkolben', lage(x, S, zz)); put('pzyl', lage(x, g, zz)); } else { const b = lage(x, g, zz); b[5] = Math.max(.15, S - g); put('balg', b); } }
  const schein = [];
  let schlotU = 0, rauchF = 1, leuteF = 1;
  function szene(dt) {
    const s = Spiel.s, t = zeitT; aufbauen(); lichter.length = schein.length = 0;
    const I = lage(0, 0, 0), licht = (x, y, z, r, g, b, a = .05) => lichter.push([x, y, z, a, r, g, b]);
    put('boden', I); put('berg', I); put('see', lage(0, Math.sin(t * .8) * .05, 0)); if (kam.schnitt > .01) { put('schnitt', I); put('sohle', I); }
    put('gleis_erz', I); for (const k in LINIEN) if (k !== 'erz' && Spiel.liFrei(k)) put('gleis_' + k, I); put('verbund', I);
    schlotU += dt; const puff = schlotU > .22; if (puff) schlotU = 0;
    // Gebäude
    const bau = (k, an, st) => { const o = ORT[k], y = k === 'warte' ? 0 : bh(o.x, o.z); put('b_' + k, lage(o.x, y, o.z));
      const Z = ZIER[k], lvl = STAND[k] || 0; getriebe(o, y, an, t, lvl);
      if (Z) { Z.dampf.forEach((p, i) => { if (puff && (t * .23 + i * .37) % 1 < (an ? .2 : .05)) qualm(o.x + p[0], y + p[1], o.z + p[2], .3, .9, 2.4, 1.3); }); Z.kran.forEach((p, i) => put('ausleger', lage(o.x + p[0], y + p[1], o.z + p[2], p[3] + Math.sin(t * .3 + i * 1.9) * (an ? 1.3 : .2)))); for (const p of Z.licht) schein.push([o.x + p[0], y + p[1], o.z + p[2]]); }
      // Schmelzhütte: ein Schornstein je Ofen, der Ring zeigt das Metall, Rauch nur wenn der Ofen arbeitet
      if (k === 'schmelz') Object.keys(OEFEN).forEach((q, i) => { if (!Spiel.reFrei(q)) return; const c = o.schlot[i], m = lage(o.x + c[0], y, o.z + c[1]); m[5] = c[2]; put('schlot1', m); for (const h of [.9, 1.3]) put('ring', lage(o.x + c[0], y + c[2] * h, o.z + c[1]), fm(WAREN[q].f)); if (Spiel.s.re[q].an && puff && Math.random() < .55) qualm(o.x + c[0], y + c[2] * 1.4 + .2, o.z + c[1], .8, .62, 1.9, 4); });
      else o.schlot.slice(0, st).forEach((c, i) => { if (k !== 'glas') { const m = lage(o.x + c[0], y, o.z + c[1]); m[5] = c[2]; put('schlot1', m); } if (an && puff && Math.random() < .55) qualm(o.x + c[0], y + c[2] + .8, o.z + c[1], .8, k === 'kessel' ? .45 : .62, 1.9, 4); }); };
    for (const g in GEBAEUDE) if (Spiel.geFrei(g)) { const an = Object.keys(REZEPTE).some(r => REZEPTE[r].g === g && s.re[r].an); bau(g, an, rn(s.ge[g])); { const q = .9 + Math.min(80, s.ge[g]) / 200; licht(ORT[g].x, 3.4, ORT[g].z + 5, 2 * q, 1.15 * q, .5 * q, .06); } }
    bau('lager', false, 0);
    if (Spiel.rang('w_auto')) { bau('auto', s.auto.some(a => a.aufgabe), 1); licht(-43.8, 3, 23, 1.8, 1.1, .5, .06); }
    if (langJetzt) { put('stadt', I); for (const p of hausLicht) schein.push(p); for (const [x, y, z] of stadtLicht) licht(x, y, z, 1.7, 1.15, .55, .07); if (s.stadt.rathaus) licht(28, 4, 96, 2, 1.4, .7, .04); if (puff) for (let i = 0; i < s.stadt.haus; i++) if (Math.random() < .1) { const [x, z] = HAEUSER[i]; qualm(x + (i % 5 === 1 || i % 5 === 4 ? -1.5 : 1.3), i % 5 === 3 ? 9.6 : 6.6, z - .7, .4, .75, .9, 2.6); } }
    let summe = 0; for (const g in GEBAEUDE) summe += werkSt(g); summe += werkSt('kessel');
    for (const [p, q, l, ry] of baender) for (let i = 0; i < l / 1.8; i++) { const u = ((t * .16 + i * 1.8 / l) % 1); put('kiste', lage(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, ry)); }
    if (summe >= 18) { put('portalkran', lage(4, bh(4, 45), 45)); put('katze', lage(4 + Math.sin(t * .22) * 8.5, bh(4, 45) + 8.3 , 45)); }
    if (Spiel.liFrei('gipfel')) {  licht(3, 8, 35, 1.5, 1, .5, .06); }
    if (Spiel.liFrei('handel')) { put('handelsband', I); for (const s of [-1, 1]) { const y = 6, x = s * 58; put('tunnel', lage(x, y, 61.9, s * Math.PI / 2)); licht(x - s * 3, 9, 62, 1.5, 1, .5, .08); } for (let i = 0; i < 4; i++) { const u = (t * .14 + i / 4) % 1; put('kiste', lage(HB[0][0] + (HB[1][0] - HB[0][0]) * u, HB[0][1] + (HB[1][1] - HB[0][1]) * u, HB[0][2] + (HB[1][2] - HB[0][2]) * u)); } } if (Spiel.liFrei('kohle')) { bau('kessel', Spiel.druck.bedarf > Spiel.V.handDampf, Math.min(3, rn(s.kessel))); licht(-34, 2.5, 47, 2.6, 1.1, .4, .05); }
    const wy = bergspitze; put('b_warte', lage(0, wy, BZ)); put('kuppel', lage(0, wy + 3.6, BZ, s.laufend.length ? .5 + Math.sin(t * .1) * 1.2 : .5)); if (s.laufend.length) licht(0, wy + 4, BZ + 5, 1.6, 1.3, .8, .05);
    for (const p of PORTALE) if (Spiel.stFrei(p.k)) { put('portal', lage(p.x, p.y, p.z, p.x * .06)); licht(p.x + 1, p.y + 2, p.z + 2, 1.4, .9, .4, .12); }
    for (const k in SILO) if (Spiel.liFrei(k) && !(k === 'gipfel' && kam.schnitt > .3)) put(k === 'gipfel' ? 'silo2' : k === 'kohle' ? 'silok' : 'silo', lage(SILO[k].x, SILO[k].q.y + (k === 'gipfel' ? .4 : 0), SILO[k].z, SILO[k].ry)); put('zulauf', I);
    for (const [p, q, l, ry, w] of zulauf) for (let i = 0; i < l / 1.5; i++) { const u = (t * 1.1 / l + i * 1.5 / l) % 1; put('brocken', lage(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, i), fm(WAREN[Array.isArray(w) ? w[i % w.length] : w].f)); }
    if (Spiel.liFrei('gipfel') && kam.schnitt <= .3) put('portal', lage(-4.1, 29.9, -10.6, -Math.PI / 2, 0, .8));
    for (const k in BSTEIG) if (k !== 'stadt' && Spiel.liFrei(k)) for (const q of BSTEIG[k]) if (!(k === 'gipfel' && !q.ziel && kam.schnitt > .3)) put(q.hoch ? 'hochbahnhof' : 'schleuse', lage(q.x, q.hoch ? q.y : bh(q.x, q.z) - .15, q.z, q.ry));
    if (Spiel.liFrei('kohle')) { put('b_kohle', lage(-54.5, bh(-54.5, -17), -17)); put('zrad', lage(-54.5, bh(-54.5, -17) + 11.6, -17, Math.PI / 2, 0, 1.3, t)); put('haufen', lage(-55.6, bh(-55.6, -8.6) - .4, -8.6)); 
      put('entlade', I); const an = Spiel.druck.dampf > Spiel.V.handDampf + .01; maschW += dt * (an ? 2.6 : .5); const w = maschW, c = Math.cos(w) * .55, d = Math.sin(w) * .55, xp = c + Math.sqrt(3.61 - d * d), v = .5 / .5;
      put('schwung', lage(MA[0], MA[1], MA[2] + .2, 0, 0, 1, w)); put('pleuel', lage(MA[0] + c, MA[1] + d, MA[2] - .32, 0, 0, 1, Math.atan2(-d, xp - c))); put('kstange', lage(MA[0] + xp, MA[1], MA[2] - .4)); put('scheibe', lage(MA[0], MA[1], MA[2] - 1.6, 0, 0, 1, w)); put('scheibe', lage(WX, WY, MA[2] - 1.6, 0, 0, 1, w * v)); put('welle', lage(WX, WY, 45.1, 0, 0, 1, w)); put('z9', lage(WX, WY, 41.9, 0, 0, 1, w));
      for (let i = 0; i < 9; i++) { const u = (w * .045 + i / 9) % 1; put('eimer', lage(KT[0] + (KB[0] - KT[0]) * u, KT[1] + (KB[1] - KT[1]) * u, KT[2] + (KB[2] - KT[2]) * u, 0, 0, 1)); }
      if (an && puff) qualm(MA[0] + 4.9, MA[1] + .8, MA[2] - .4, .25, .85, 1.1, 1.2); }
    if (Spiel.liFrei('wasser')) { put('b_wasser', lage(40.5, .3, 3.6)); put('wasserrohr', I); KRAN.forEach((q, i) => { const y = bh(q.x, q.z) - .1, da = Array.from({ length: s.li.wasser.zuege }, (_, j) => zugOrt('wasser', j)).some(o => o.steht && !!o.ziel === !i); kranW[i] += ((da ? 0 : 1.25) - kranW[i]) * Math.min(1, dt * 2.5); put('wkran', lage(q.x, y, q.z)); put('wkranarm', lage(q.x, y, q.z, Math.atan2(-q.nx, -q.nz) + kranW[i])); }); licht(40, 3, 9, 1.4, .9, .5, .07); }
    // Dampf über Unerforschtem
    for (const k in NEBEL) { const zu = offen(k) ? 0 : 1; nebel[k] ??= zu; nebel[k] += (zu - nebel[k]) * Math.min(1, dt * .6); if (nebel[k] < .02) continue; const [x, z, r] = NEBEL[k], n = r > 7 ? 11 : 6; for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i / n) * r * .85, g = r * (.34 + .1 * Math.sin(i * 5)) * nebel[k]; put('wolke', lage(x + Math.cos(a) * q, 1.3 + Math.sin(t * .5 + i) * .25 + (1 - q / r) * r * .25, z + Math.sin(a) * q, i, 0, g), [.74, .7, .65, 1]); if (puff && Math.random() < .5) { const a = Math.random() * 6.28, q = Math.random() * r * .8; qualm(x + Math.cos(a) * q, 1.5 + r * .2, z + Math.sin(a) * q, 2 * nebel[k], .8, .7, 4); } } }
    // Züge
    for (const k in LINIEN) if (Spiel.liFrei(k)) { const L = s.li[k], b = BAHN[k], st = L.lok >= 25 ? 2 : L.lok >= 10 ? 1 : 0;
      for (let i = 0; i < L.zuege; i++) { const o = zugOrt(k, i), q = b.bei(o.d), weg = k === 'handel' ? draussen : k === 'gipfel' && kam.schnitt > .3 ? p => p.z > ZS - 1 && p.z < 24 : () => false; if (!weg(q)) put('lok_' + k + st, lage(q.x, q.y, q.z, q.ry, q.rx)); if (!weg(q)) for (const z of [-1.1, .1, 1.3]) { const c = Math.cos(q.ry), d = Math.sin(q.ry); put('lrad', lage(q.x + d * z, q.y + .52 - Math.sin(q.rx) * z, q.z + c * z, q.ry, o.d / .48)); }
        if (kam.folge && kam.folge[0] === k && kam.folge[1] === i && !(k === 'handel' && draussen(q))) { kam.zx = q.x; kam.zz = q.z; kam.hoch = q.y; }
        if (puff && !weg(q) && Math.random() < (o.steht ? .3 : .95)) qualm(q.x + Math.sin(q.ry) * 1.55, q.y + 3.3, q.z + Math.cos(q.ry) * 1.55, .55, .85, 1.7, 2.6); if (i < 2 && !weg(q)) licht(q.x + Math.sin(q.ry) * 4, q.y + 2, q.z + Math.cos(q.ry) * 4, 2, 1.5, .8, .09);
        const Z = L.ladung[i] || {}; let ges = 0, best = null, bm = 0; for (const w in Z) { ges += Z[w]; if (Z[w] > bm) { bm = Z[w]; best = w; } } const voll = ges / Spiel.zugKap(k), arten = Object.keys(Z);
        for (let j = 0; j < L.wag; j++) { const u = b.bei(o.d - 3.55 - j * 2.55); if (weg(u)) continue; const KP = KIPP[k], KQ = KP && KP[0], kipp = KP && o.ziel && Math.abs(3.55 + j * 2.55 - 5) < KP[1] ? Math.sin(Math.min(1, o.t * 1.15) * Math.PI) * .72 * KQ.s : 0; if (kipp && puff && o.t > .3 && o.t < .7) qualm(u.x + KQ.nx * 1.8, u.y + 1, u.z + KQ.nz * 1.8, .5, k === 'kohle' ? .3 : .5, .5, 1.2); if (KP && o.steht && !o.ziel && !ges && o.t > (j + .3) / L.wag) { const S = Object.keys(STOLLEN).filter(x => Spiel.stFrei(x) && Spiel.liVon(x) === k); put('ladung', lage(u.x, u.y + 1.15, u.z, u.ry, u.rx, 1.1), fm(WAREN[STOLLEN[S[j % S.length]].w].f)); if (puff && j < 3 && Math.random() < .5) qualm(u.x, u.y + 2.4, u.z, .3, .5, -.6, .7); } put('wagen_' + k, lage(u.x, u.y, u.z, u.ry, u.rx, 1, kipp)); if (kipp && o.t > .45) continue; if (k !== 'wasser' && k !== 'handel' && k !== 'stadt' && voll > (j + .4) / L.wag) { const w = arten[j % arten.length] || best; put('ladung', lage(u.x + (kipp ? KQ.nx * Math.sin(Math.abs(kipp)) * 1.15 : 0), u.y + 1.15 * Math.cos(kipp), u.z + (kipp ? KQ.nz * Math.sin(Math.abs(kipp)) * 1.15 : 0), u.ry, u.rx, 1.15, kipp), fm(WAREN[w].f)); } } } }
    // Kleinteile und Menschen
    let mann = 3, dro = 0; for (let i = 0; i < s.details; i++) { const [, art, x, z] = ORTE[i]; if (art === 'mann') { mann += 2; continue; } if (art === 'voegel') { for (let j = 0; j < 5; j++) { const a = t * .25 + j * .35; put('vogel', lage(Math.cos(a) * (24 + j), 27 + j + Math.sin(t + j), BZ + Math.sin(a) * (24 + j), -a, 0, 1.1, Math.sin(t * 6 + j) * .25)); } continue; }
      if (art === 'droschke') { const [px, pz, ry] = wegOrt(WEGE[4], t * 3.2 + dro++ * 70); put('droschke', lage(px, bh(px, pz), pz, ry)); if (puff) qualm(px, 3, pz, .3, .85, 1.2, 1.6); continue; }
      put(art, lage(x, art === 'boot' ? -.3 + Math.sin(t) * .06 : art === 'ballon' ? 5 + Math.sin(t * .4) * .7 : bh(x, z), z, art === 'boot' ? .8 + Math.sin(t * .1) : art === 'baum' ? i : 0)); if (art === 'ballon') { const g = bh(x, z), m = lage(x, g, z); m[5] = 5 + Math.sin(t * .4) * .7 - g; put('seil', m); } if (art === 'laterne') licht(x, 4, z, 1.7, 1.15, .55, .07); }
    const hoechst = Math.max(3, Math.round(Spiel.V.maxLeute * leuteF)); let da = 0; const kerl = (x, y, z, ry, i, sc = 1.15) => { if (da++ < hoechst) { put('mann', lage(x, y, z, ry, 0, sc, Math.sin(t * 5 + i) * .05), JACKEN[i % 6]); return true; } return false; };
    // Verlader an den Bahnhöfen: tragen Kisten zum Zug, solange einer steht
    for (const k in BSTEIG) if (Spiel.liFrei(k)) { const b = BAHN[k], steht = Array.from({ length: s.li[k].zuege }, (_, i) => zugOrt(k, i)); for (const q of BSTEIG[k]) { if (k === 'gipfel' && !q.ziel && kam.schnitt > .3) continue; const an = steht.some(o => o.steht && !!o.ziel === !!q.ziel), y = q.hoch ? q.y + .1 : bh(q.x, q.z) + .45;
      for (let j = 0; j < 3; j++) { const u = an ? Math.abs(((t * .5 + j * .37) % 2) - 1) : .1, hin = ((t * .5 + j * .37) % 2) > 1 !== !!q.ziel, e = (j - 1) * 2.1, o = .75 - u * 1.6, ry = Math.atan2(-q.nx, -q.nz) + (((t * .5 + j * .37) % 2) > 1 ? Math.PI : 0), X = q.x + q.tx * e + q.nx * o, Z = q.z + q.tz * e + q.nz * o; if (kerl(X, y, Z, ry, j + 2) && an && k !== 'stadt' && !hin) put('kiste', lage(X + Math.sin(ry) * .5, y + .75, Z + Math.cos(ry) * .5, ry)); } } }
    // Stellwerker an Silos und Trichtern
    for (const [k, q] of [['erz', SILO.erz], ['kohle', SILO.kohle], ['erz', KIPP.erz[0]], ['kohle', KIPPE]]) if (Spiel.liFrei(k)) { const X = q.x + q.tx * 4.9 - q.nx * .3, Z = q.z + q.tz * 4.9 - q.nz * .3; kerl(X, bh(X, Z), Z, Math.atan2(-q.nx, -q.nz) + Math.sin(t * .6) * .5, k.length); }
    // Heizer am Kesselhaus
    if (Spiel.liFrei('kohle')) for (let j = 0; j < Math.min(3, rn(s.kessel) + 1); j++) { const x = -37 + j * 3 + .8, y = bh(x, 46), sw = Math.sin(t * 3 + j * 2); if (kerl(x, y, 46.4, Math.PI + sw * .7, j)) put('schaufel', lage(x + .4, y + .6, 46 , Math.PI + sw * .7, .9)); }
    // Automaten: Messingfiguren zwischen den Leuten
    s.auto.forEach((A, i) => { const an = Spiel.demo || A.aufgabe, w = WEGE[[1, 0, 3, 5, 2, 1][i % 6]], [x, z, ry] = wegOrt(w, (an ? t * 1.7 : 0) + i * 23 + 6), y = bh(x, z); put('automat', lage(x, y + (an ? Math.abs(Math.sin(t * 7 + i)) * .08 : 0), z, ry, 0, 1.35, an ? Math.sin(t * 7 + i) * .06 : 0)); if (an && puff && Math.random() < .6) qualm(x, y + 2.8, z, .22, .85, 1, 1.3); });
    // Bewohner der Arbeiterstadt
    const bew = langJetzt ? Math.min(hoechst - da - 3, Math.floor(s.stadt.haus * 1.5 + s.stadt.markt + s.stadt.strasse * .3)) : 0;
    gehen(s.stadt.markt ? STADTWEGE : STADTWEGE.slice(0, 3), Math.max(0, bew), 'stadt').forEach((g, i) => { const [X, Z, a] = gangOrt(g, t * .85); if (kerl(X, bh(X, Z) + .1 + Math.abs(Math.sin(t * 5 + i)) * .1, Z, a, i) && i % 6 === 2) put('kiste', lage(X + Math.sin(a) * .5, bh(X, Z) + .85, Z + Math.cos(a) * .5, a)); });
    mann += Math.floor(summe * .55); const wn = Spiel.liFrei('handel') ? 7 : 6;
    gehen(s.details > 36 ? WEGE.slice(0, wn) : WEGE.slice(0, 4), mann, 'tal').forEach((g, i) => { const [X, Z, a] = gangOrt(g, t), y = bh(X, Z); if (!kerl(X, y + Math.abs(Math.sin(t * 5 + i)) * .12, Z, a, i)) return;
      if (i % 4 === 1) put('kiste', lage(X + Math.sin(a) * .5, y + .8, Z + Math.cos(a) * .5, a)); else if (i % 8 === 3) put('karren', lage(X + Math.sin(a) * 1.3, y, Z + Math.cos(a) * 1.3, a, 0, .75)); });
    // Leben im Berg
    if (kam.schnitt > .01) { GAENGE.forEach(([k, y, gw], gi) => { if (!Spiel.stFrei(k)) return; const st = s.st[k], n = Math.min(12, st.leute); for (let i = 0; i < n; i++) { const se = i % 2 ? 1 : -1, x = se * (gw - 1.1 - Math.floor(i / 2) * (gw - 3) / 6), z = ZS - 2 + (i % 3) * .55, sw = st.steht ? 0 : Math.sin(t * 5 + i * 1.7); put('mann', lage(x, y, z, se * Math.PI / 2, 0, 1), JACKEN[(i + gi) % 6]); put('hacke', lage(x + se * .35, y + .7, z, se * Math.PI / 2, .7 + sw * .7)); }
        const lx = Math.sin(t * .35 + gi * 1.7) * (gw - 3); put('lore', lage(lx, y + .1, ZS - 1.2, Math.PI / 2)); put('ladung', lage(lx, y + .95, ZS - 1.2, Math.PI / 2, 0, .75), fm(WAREN[STOLLEN[k].w].f)); licht(-gw * .5, y + 2.5, ZS + 1.4, 1.5, 1, .5, .1); licht(gw * .5, y + 2.5, ZS + 1.4, 1.5, 1, .5, .1); });
      const top = Math.max(...GAENGE.filter(g => Spiel.stFrei(g[0])).map(g => g[1])); put('korb', lage(0, 1.6 + (Math.sin(t * .4) * .5 + .5) * (top - 1 + 1), ZS - 1.2)); }
    for (let i = rauch.length - 1; i >= 0; i--) { const r = rauch[i]; r[6] += dt; if (r[6] > r[7]) { rauch.splice(i, 1); continue; } r[1] += r[5] * dt; r[5] *= 1 - dt * .25; r[0] += (.7 + r[8]) * dt; r[2] += r[8] * dt; r[3] += dt * .55; }
  }
  const bergspitze = Math.max(...[-2, 0, 2].flatMap(x => [-10, -8, -6].map(z => hoehe(x, z)))) - .4;

  /* ---------- Kamera ---------- */
  let VPm = null, auge = [0, 0, 0];
  function kamera() { const f = 26 * Math.PI / 180, asp = W / H, e = .72 - kam.schnitt * .38, r = kam.rot * (1 - kam.schnitt * .75), y0 = kam.hoch * .8 + kam.schnitt * 11, d = kam.d;
    auge = [kam.x + Math.sin(r) * Math.cos(e) * d, y0 + Math.sin(e) * d, kam.z + Math.cos(r) * Math.cos(e) * d];
    const n = Math.max(2, d - 150), F2 = d + 270, t = 1 / Math.tan(f / 2) * (asp < 1 ? 1 : 1), pr = new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, -kam.schub, (F2 + n) / (n - F2), -1, 0, 0, 2 * F2 * n / (n - F2), 0]);
    const z = [auge[0] - kam.x, auge[1] - y0, auge[2] - kam.z].map(v => v / d), x = [z[2], 0, -z[0]], l = Math.hypot(x[0], x[2]); x[0] /= l; x[2] /= l; const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], dot = a => -(a[0] * auge[0] + a[1] * auge[1] + a[2] * auge[2]);
    VPm = mul(pr, new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1])); }
  const schirm = (x, y, z) => { const m = VPm, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * cv.clientWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * cv.clientHeight, cv.clientHeight * 2.17 / w]; };

  function nachtWert() { if (tagModus === 'tag') return 0; if (tagModus === 'nacht') return 1; const d = new Date(), h = d.getHours() + d.getMinutes() / 60, a = Spiel.V.tagAb, b = Spiel.V.nachtAb, r = x => Math.max(0, Math.min(1, x)); return h < 12 ? 1 - r((h - a + .75) / 1.5) : r((h - b + .75) / 1.5); }
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let sonneM = null;
  function sonnenM(so) { const x = [so[2], 0, -so[0]], l = Math.hypot(x[0], x[2]); x[0] /= l; x[2] /= l; const y = [so[1] * x[2], so[2] * x[0] - so[0] * x[2], -so[1] * x[0]], lang = Spiel.rang('s_stadt') > 0, c = [0, 4, lang ? 27 : 6], S = lang ? 1 / 116 : 1 / 92, D = lang ? 1 / 170 : 1 / 130, d = a => -(a[0] * c[0] + a[1] * c[1] + a[2] * c[2]);
    return new Float32Array([x[0] * S, y[0] * S, -so[0] * D, 0, x[1] * S, y[1] * S, -so[1] * D, 0, x[2] * S, y[2] * S, -so[2] * D, 0, d(x) * S, d(y) * S, -d(so) * D, 1]); }
  function bild(dt, voll = true) {
    if (!ok) return; dt = Math.min(dt, .1); zeitT += dt;
    const g = 1 - Math.pow(.002, dt); kam.x += (kam.zx - kam.x) * g; kam.z += (kam.zz - kam.z) * g; kam.d += (kam.zd - kam.d) * g; kam.schnitt += (kam.schnittZ - kam.schnitt) * g; if (!kam.folge) kam.hoch *= 1 - g; kam.schub += ((kam.schubZ || 0) - kam.schub) * g;
    kamera(); szene(dt); if (!voll) { for (const n in meshes) meshes[n].d.length = 0; return; }
    nachtW = nachtWert(); const N = nachtW, daem = 1 - Math.abs(N * 2 - 1), so = [-.52, .68, .52], cut = [BX, BZ, 30 - (30 - ZS) * kam.schnitt + .05, 1];
    sonneM ??= sonnenM(so);
    for (const n in meshes) { const m = meshes[n]; m.z = m.d.length / 20; if (m.z) { gl.bindBuffer(gl.ARRAY_BUFFER, m.i); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.d), gl.DYNAMIC_DRAW); } m.d.length = 0; }
    const alle = p => { for (const n in meshes) { const m = meshes[n]; if (!m.z) continue; gl.uniform4f(p.cut, cut[0], cut[1], cut[2], (m.cut && kam.schnitt > .01) ? 1 : 0); gl.bindVertexArray(m.a); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.z); } };
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    if (schatten) { gl.bindFramebuffer(gl.FRAMEBUFFER, schF); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.vp, false, sonneM); alle(PS); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const Hp = start.h; gl.useProgram(Hp.p); gl.disable(gl.DEPTH_TEST); gl.uniform3fv(Hp.oben, mix(mix([.42, .55, .56], [.05, .08, .13], N), [.42, .4, .45], daem * .7)); gl.uniform3fv(Hp.unten, mix(mix([.83, .7, .52], [.14, .15, .18], N), [.85, .5, .3], daem * .7)); gl.uniform1f(Hp.nacht, N); gl.uniform1f(Hp.seite, W / H); gl.bindVertexArray(punktA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.p); gl.uniformMatrix4fv(P.vp, false, VPm); gl.uniformMatrix4fv(P.sm, false, sonneM); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, schT); gl.uniform1i(P.sh, 0); gl.uniform1f(P.schat, schatten ? 1 : 0); gl.uniform3fv(P.sonne, so.map(v => v / Math.hypot(...so))); gl.uniform3fv(P.sonnF, mix(mix([1.75, 1.42, .98], [.16, .22, .36], N), [1.9, 1, .5], daem * .7)); gl.uniform3fv(P.himF, mix([.46, .52, .55], [.15, .19, .29], N)); gl.uniform3fv(P.bodF, mix([.3, .24, .2], [.09, .09, .12], N)); const nl = kam.schnitt > .3 ? Math.max(N, .75) : N; gl.uniform1f(P.nacht, nl);
    const L = lichter.sort((a, b) => Math.hypot(a[0] - kam.x, a[2] - kam.z) - Math.hypot(b[0] - kam.x, b[2] - kam.z)).slice(0, 20); gl.uniform1i(P.nl, nl > .05 ? L.length : 0); if (L.length) { gl.uniform4fv(P.li, L.flatMap(l => l.slice(0, 4))); gl.uniform3fv(P.lf, L.flatMap(l => l.slice(4))); } alle(P);
    // Rauch und Lichtschein
    gl.useProgram(PP.p); gl.uniformMatrix4fv(PP.vp, false, VPm); gl.uniform1f(PP.gr, H * 4.33); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(punktA); gl.bindBuffer(gl.ARRAY_BUFFER, punktB);
    const hell = 1 - N * .68, tief = (a) => a[0] * Math.sin(kam.rot) + a[2] * Math.cos(kam.rot); const R = rauch.slice().sort((a, b) => tief(a) - tief(b)).flatMap(r => { const c = r[4] * (r[4] >= .7 ? 1 - N * .34 : hell), a = Math.min(1, r[6] * 5) * (1 - r[6] / r[7]) * .72; return [r[0], r[1], r[2], r[3], c * 1.06, c, c * .94, a]; });
    if (R.length) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(PP.art, 0); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(R), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, R.length / 8); }
    if (N > .05) { const G = lichter.flatMap(l => [l[0], l[1] - .6, l[2], 2.6, 1, .62, .28, .2 * N]).concat(schein.flatMap(l => [l[0], l[1], l[2], 1.5, 1, .66, .3, .3 * N])); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(PP.art, 1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, G.length / 8); }
    gl.depthMask(true); gl.bindVertexArray(null);
  }
  function groesse() { const r = Math.min(window.devicePixelRatio || 1, 2); W = cv.width = Math.round(cv.clientWidth * r); H = cv.height = Math.round(cv.clientHeight * r); }

  /* ---------- Bedienung der Kamera ---------- */
  const stufe = () => Spiel.liFrei('wasser') ? 3 : Spiel.liFrei('kohle') ? 2 : 1;
  const maxD = () => [0, 230, 330, 400][stufe()];
  function grenzen() { const s = stufe(), gx = [0, 24, 50, 54][s], gz = [0, 52, 66, 72][s]; const st = Spiel.rang('s_stadt') > 0; kam.zd = Math.max(45, Math.min(st ? 480 : maxD(), kam.zd)); kam.zx = Math.max(-gx, Math.min(gx, kam.zx)); kam.zz = Math.max(s > 1 ? -45 : -22, Math.min(st ? 112 : gz, kam.zz)); }
  function schieben(dx, dy) { kam.folge = null; const m = kam.d * .4617 / cv.clientHeight, c = Math.cos(kam.rot), s = Math.sin(kam.rot), a = -dx * m, b = -dy * m / .66; kam.zx += a * c + b * s; kam.zz += -a * s + b * c; kam.x += a * c + b * s; kam.z += -a * s + b * c; grenzen(); }
  function zoomen(f) { kam.zd /= f; grenzen(); }
  function drehen(w) { kam.rot = Math.max(-.95, Math.min(.95, kam.rot + w)); }
  function treffer(px, py) { let best = null, bd = 1e9; const test = (art, id, x, y, z, r) => { const [a, b, sk] = schirm(x, y, z), d = Math.hypot(a - px, b - py), R = Math.max(26, r * sk); if (d < R && d / R < bd) { bd = d / R; best = [art, id]; } };
    if (kam.schnitt < .5) { for (const k in LINIEN) if (Spiel.liFrei(k)) for (let i = 0; i < Spiel.s.li[k].zuege; i++) { const q = BAHN[k].bei(zugOrt(k, i).d - 2); if (k === 'handel' && draussen(q)) continue; test('zug', k + ':' + i, q.x, q.y + 1, q.z, 3); } if (best) return best;
      for (const k in GEBAEUDE) test(Spiel.geFrei(k) ? 'bau' : 'zu', k, ORT[k].x, 2.5, ORT[k].z, ORT[k].r); test('lager', '', ORT.lager.x, 2, ORT.lager.z, 3.6); test(Spiel.liFrei('kohle') ? 'kessel' : 'zu', 'kessel', -34, 3, 41, 6); if (Spiel.rang('s_stadt')) { test('stadt', '', 28, 4, 96, 10); test('stadt', '', -28, 3, 100, 12); } test(Spiel.rang('w_auto') ? 'auto' : 'zu', 'auto', -43.8, 2.5, 19, 5); test('warte', '', 0, bergspitze + 3, BZ, 5); test(Spiel.liFrei('kohle') ? 'stollen' : 'zu', 'kohle', -54, 3, -17, 7); test(Spiel.liFrei('wasser') ? 'stollen' : 'zu', 'wasser', 45, 1, -2, 9); if (best) return best; }
    test('berg', '', 0, 12, BZ + 4, 17); return best; }
  const zeig = (x, z, d) => { kam.folge = null; kam.zx = x; kam.zz = z; if (d) kam.zd = d; grenzen(); };
  return { start, bild, groesse, schieben, zoomen, drehen, treffer, zeig, kam, laengen, ORT, schirm, get ok() { return ok; }, get nacht() { return nachtW; }, set schatten(v) { schatten = v; }, set tagModus(v) { tagModus = v; }, sparen(stufe) { rauchF = [1, .5, .2, .2, .2][stufe]; leuteF = [1, 1, 1, .6, .35][stufe]; },
    schnitt(an) { kam.schnittZ = an ? 1 : 0; if (an) { kam.vor = kam.vor || [kam.zx, kam.zz, kam.zd]; kam.folge = null; kam.zx = 0; kam.zz = BZ + 2; kam.zd = Spiel.stFrei('silber') ? 180 : 158; } else if (kam.vor) { [kam.zx, kam.zz, kam.zd] = kam.vor; kam.vor = null; } }, folgen(k, i) { kam.folge = [k, i]; kam.zd = Math.min(kam.zd, 85); } };
})();
