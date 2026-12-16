/* NxN (toq N) kubik modeli va yechuvchi.
 * Koordinatalar: x = o'ng (R), y = tepa (U), z = old (F).
 * Kubik markazlari: {-(N-1), ..., N-1} (2 qadam). Stiker = kubik markazi + normal.
 *
 * Yechish usuli (har bosqich 3 ta bo'lakni almashtiruvchi kommutatorlar bilan):
 *   0) paritetni tuzatish (bitta qatlamni burish)
 *   1) markazlar  2) o'rta qirralar  3) qirra bo'laklari (wing)  4) burchaklar
 */
(function (root) {
  'use strict';

  var FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  var NORMAL = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  var OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
  var FACE_FRAME = {
    U: [[1, 0, 0], [0, 0, 1]], D: [[1, 0, 0], [0, 0, -1]],
    F: [[1, 0, 0], [0, -1, 0]], B: [[-1, 0, 0], [0, -1, 0]],
    R: [[0, 0, -1], [0, -1, 0]], L: [[0, 0, 1], [0, -1, 0]]
  };
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function rotMatrix(axis, quarter) {
    var a = ((quarter % 4) + 4) % 4;
    var c = [1, 0, -1, 0][a], s = [0, 1, 0, -1][a];
    var x = axis[0], y = axis[1], z = axis[2], t = 1 - c;
    return [
      [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
      [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
      [t * x * z - s * y, t * y * z + s * x, t * z * z + c]
    ];
  }
  function mulMV(m, v) { return [dot(m[0], v), dot(m[1], v), dot(m[2], v)]; }

  function Cube(N) {
    var self = this;
    this.N = N;
    var c = N - 1;
    this.c = c;
    var st = [], index = {};
    function key(p, n) { return p.join(',') + '|' + n.join(','); }
    FACES.forEach(function (f) {
      var n = NORMAL[f], fr = FACE_FRAME[f];
      for (var r = 0; r < N; r++) for (var col = 0; col < N; col++) {
        var dc = -c + 2 * col, dr = -c + 2 * r;
        var cub = [0, 1, 2].map(function (i) { return n[i] * c + fr[0][i] * dc + fr[1][i] * dr; });
        index[key(cub, n)] = st.length;
        st.push({ face: f, row: r, col: col, normal: n, cubie: cub, ckey: cub.join(',') });
      }
    });
    this.stickers = st;
    this.size = st.length;
    this.find = function (cub, n) { return index[key(cub, n)]; };
    // bir xil kubikdagi stikerlar
    var byCubie = {};
    st.forEach(function (s, i) { (byCubie[s.ckey] = byCubie[s.ckey] || []).push(i); });
    st.forEach(function (s, i) {
      var g = byCubie[s.ckey].filter(function (j) { return j !== i; });
      if (g.length === 2) {
        // soat strelkasi bo'yicha tartib
        var a = st[g[0]].normal, b = st[g[1]].normal;
        if (dot(s.normal, cross(a, b)) !== -1) g = [g[1], g[0]];
      }
      s.partners = g;
      s.kind = g.length === 0 ? 'center' : g.length === 1 ? 'edge' : 'corner';
    });
    this._permCache = {};
    // Har bir stikerning orbitasi (faqat bitta qatlamli harakatlar bilan)
    var basic = this.basicMoves();
    var orbit = new Int16Array(this.size).fill(-1), orbits = [];
    for (var i = 0; i < this.size; i++) {
      if (orbit[i] >= 0) continue;
      var id = orbits.length, q = [i], mem = [];
      orbit[i] = id;
      while (q.length) {
        var x = q.pop(); mem.push(x);
        for (var m = 0; m < basic.length; m++) {
          var y = self.perm(basic[m])[x];
          if (orbit[y] < 0) { orbit[y] = id; q.push(y); }
        }
      }
      orbits.push(mem.sort(function (a, b) { return a - b; }));
    }
    this.orbitOf = orbit;
    this.orbits = orbits;
  }

  // Harakat: {f:'R'|'U'|'F'|'L'|'D'|'B', layers:[1..N], q:1|2|3}
  Cube.prototype.normalize = function (mv) {
    // ichki ko'rinish: faqat R/U/F o'qlari, qatlam 1..N (musbat tomondan)
    var f = mv.f, q = mv.q, N = this.N;
    if ('LDB'.indexOf(f) >= 0) {
      return { f: OPP[f], layers: mv.layers.map(function (l) { return N + 1 - l; }).sort(), q: 4 - q };
    }
    return { f: f, layers: mv.layers.slice().sort(), q: q };
  };
  Cube.prototype.moveKey = function (mv) { var n = this.normalize(mv); return n.f + n.layers.join('.') + ':' + n.q; };
  Cube.prototype.perm = function (mv) {
    var k = this.moveKey(mv);
    var p = this._permCache[k];
    if (p) return p;
    var n = this.normalize(mv), axis = NORMAL[n.f], c = this.c, self = this;
    var levels = n.layers.map(function (l) { return c - 2 * (l - 1); });
    var m = rotMatrix(axis, -n.q);
    p = new Int16Array(this.size);
    this.stickers.forEach(function (s, i) {
      var lv = dot(s.cubie, axis);
      if (levels.indexOf(lv) < 0) { p[i] = i; return; }
      p[i] = self.find(mulMV(m, s.cubie), mulMV(m, s.normal));
    });
    this._permCache[k] = p;
    return p;
  };
  // yangi[perm[i]] = eski[i]
  Cube.prototype.apply = function (state, mv) {
    var p = this.perm(mv), r = new Array(state.length);
    for (var i = 0; i < state.length; i++) r[p[i]] = state[i];
    return r;
  };
  Cube.prototype.applyAll = function (state, moves) {
    var self = this;
    if (typeof moves === 'string') moves = this.parse(moves);
    moves.forEach(function (m) { state = self.apply(state, m); });
    return state;
  };
  // Bitta qatlamli barcha harakatlar (R/U/F o'qlari bo'yicha)
  Cube.prototype.basicMoves = function () {
    var res = [];
    for (var fi = 0; fi < 3; fi++) for (var l = 1; l <= this.N; l++) for (var q = 1; q <= 3; q++)
      res.push({ f: 'RUF'[fi], layers: [l], q: q });
    return res;
  };
  // Tashqi (yuz) harakatlari: 18 ta
  Cube.prototype.outerMoves = function () {
    var res = [];
    FACES.forEach(function (f) { for (var q = 1; q <= 3; q++) res.push({ f: f, layers: [1], q: q }); });
    return res;
  };

  // ---- Yozuv (notatsiya) ----
  // "R", "R'", "R2", "3R" (faqat 3-qatlam), "Rw"/"3Rw" (1..3 qatlamlar), "M" emas.
  Cube.prototype.parse = function (s) {
    var N = this.N;
    return s.replace(/[()\[\],]/g, ' ').trim().split(/\s+/).filter(Boolean).map(function (t) {
      var bl = /^(\d+)-(\d+)([URFDLB])(2|'|’|2'|)$/.exec(t);
      if (bl) {
        var ls = []; for (var a = +bl[1]; a <= +bl[2]; a++) ls.push(a);
        return { f: bl[3], layers: ls, q: bl[4] === '2' || bl[4] === "2'" ? 2 : (bl[4] ? 3 : 1) };
      }
      var m = /^(\d*)([URFDLB])(w?)(2|'|’|2'|)$/.exec(t);
      if (!m) throw new Error('Nomaʼlum harakat: ' + t);
      var k = m[1] ? +m[1] : (m[3] ? 2 : 1);
      var layers = [];
      if (m[3]) for (var l = 1; l <= k; l++) layers.push(l); else layers.push(k);
      var q = m[4] === '2' || m[4] === "2'" ? 2 : (m[4] ? 3 : 1);
      return { f: m[2], layers: layers, q: q };
    });
  };
  // Inson uchun qulay yozuv: o'rtadan uzoq qatlamlar qarama-qarshi tomondan yoziladi
  Cube.prototype.fmt = function (mv) {
    var N = this.N, f = mv.f, layers = mv.layers.slice().sort(function (a, b) { return a - b; }), q = mv.q;
    var half = (N + 1) / 2;
    if (layers[0] > half || (layers[0] === half && layers.length > 1)) {
      f = OPP[f]; layers = layers.map(function (l) { return N + 1 - l; }).sort(function (a, b) { return a - b; }); q = 4 - q;
    }
    var suf = q === 2 ? '2' : q === 3 ? "'" : '';
    if (layers.length === 1) return (layers[0] > 1 ? layers[0] : '') + f + suf;
    var mn = layers[0], mx = layers[layers.length - 1];
    if (mn > 1) return mn + '-' + mx + f + suf; // bir nechta ichki qatlam birga, masalan 2-3R
    return (mx > 2 ? mx : '') + f + 'w' + suf;
  };
  Cube.prototype.invert = function (mv) { return { f: mv.f, layers: mv.layers.slice(), q: mv.q === 2 ? 2 : 4 - mv.q }; };
  Cube.prototype.invertSeq = function (seq) { var self = this; return seq.slice().reverse().map(function (m) { return self.invert(m); }); };

  Cube.prototype.solved = function (scheme) {
    return this.stickers.map(function (s) { return scheme[s.face]; });
  };
  // Sxema: toq N da markaziy stikerlardan
  Cube.prototype.schemeOf = function (state) {
    if (this.N % 2 === 0) return this.cornerScheme(state);
    var h = (this.N - 1) / 2, sc = {}, self = this;
    this.stickers.forEach(function (s, i) { if (s.row === h && s.col === h) sc[s.face] = state[i]; });
    void self;
    return sc;
  };
  // Juft N: qo'zg'almas markaz yo'q — sxema burchaklardan (qarama-qarshi ranglar hech qachon bir burchakda bo'lmaydi).
  // 24 ta yo'nalishdan markazlari eng ko'p mos keladigani tanlanadi.
  var ROTS = (function () {
    var res = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], seen = { '1,0,0,0,1,0,0,0,1': 1 };
    var gens = [rotMatrix([1, 0, 0], 1), rotMatrix([0, 1, 0], 1), rotMatrix([0, 0, 1], 1)];
    for (var i = 0; i < res.length; i++) gens.forEach(function (g) {
      var m = [0, 1, 2].map(function (r) { return [0, 1, 2].map(function (c) { return g[r][0] * res[i][0][c] + g[r][1] * res[i][1][c] + g[r][2] * res[i][2][c]; }); });
      var k = m.join(','); if (!seen[k]) { seen[k] = 1; res.push(m); }
    });
    return res;
  })();
  function faceOfNormal(n) { for (var f in NORMAL) if (NORMAL[f][0] === n[0] && NORMAL[f][1] === n[1] && NORMAL[f][2] === n[2]) return f; }
  Cube.prototype.cornerScheme = function (state) {
    var self = this, c = this.c, together = {}, cols = {};
    this.stickers.forEach(function (s, i) {
      if (s.kind !== 'corner') return;
      cols[state[i]] = 1;
      s.partners.forEach(function (j) { together[state[i] + state[j]] = 1; });
    });
    var list = Object.keys(cols), opp = {};
    if (list.length !== 6) return null;
    for (var a = 0; a < 6; a++) {
      var o = list.filter(function (y) { return y !== list[a] && !together[list[a] + y]; });
      if (o.length !== 1) return null;
      opp[list[a]] = o[0];
    }
    var base = {};
    ['D', 'B', 'L'].forEach(function (f) { base[f] = state[self.find([-c, -c, -c], NORMAL[f])]; });
    base.U = opp[base.D]; base.F = opp[base.B]; base.R = opp[base.L];
    var best = null, bestN = -1;
    ROTS.forEach(function (m) {
      var sc = {};
      FACES.forEach(function (f) { sc[faceOfNormal(mulMV(m, NORMAL[f]))] = base[f]; });
      var n = 0;
      self.stickers.forEach(function (s, i) { if (s.kind === 'center' && state[i] === sc[s.face]) n++; });
      if (n > bestN) { bestN = n; best = sc; }
    });
    return best;
  };
  // Stiker "imzosi": o'z rangi + qo'shni stikerlar ranglari (tartib bilan)
  Cube.prototype.sig = function (state, i) {
    var s = this.stickers[i];
    return state[i] + (s.partners.length ? '|' + s.partners.map(function (j) { return state[j]; }).join('') : '');
  };

  // Ranglarni tekshirish
  Cube.prototype.validate = function (state) {
    var N = this.N, counts = {};
    if (state.some(function (x) { return !x; })) return 'Hamma stikerlar bo‘yalmagan.';
    state.forEach(function (x) { counts[x] = (counts[x] || 0) + 1; });
    var cols = Object.keys(counts);
    if (cols.length !== 6 || cols.some(function (x) { return counts[x] !== N * N; }))
      return 'Har bir rangdan aynan ' + (N * N) + ' ta bo‘lishi kerak. Hozir: <span class="notranslate">' + cols.map(function (x) { return x + '=' + counts[x]; }).join(', ') + '</span>';
    var sc = this.schemeOf(state), seen = {};
    if (!sc) return 'Burchak ranglari noto‘g‘ri — ranglarni tekshiring.';
    FACES.forEach(function (f) { seen[sc[f]] = true; });
    if (Object.keys(seen).length !== 6) return 'Markaziy stikerlar ranglari takrorlanmoqda.';
    // har bir bo'lak (burchak va qirralar) haqiqiy bo'lagi bormi
    var solved = this.solved(sc), self = this;
    var need = {}, have = {};
    this.stickers.forEach(function (s, i) {
      if (s.kind === 'center') return;
      var ok = s.partners.every(function (j) { return j > i; });
      if (!ok) return;
      var k1 = [solved[i]].concat(s.partners.map(function (j) { return solved[j]; })).sort().join('');
      var k2 = [state[i]].concat(s.partners.map(function (j) { return state[j]; })).sort().join('');
      need[k1] = (need[k1] || 0) + 1; have[k2] = (have[k2] || 0) + 1;
    });
    void self;
    for (var k in have) if (have[k] !== need[k]) return 'Bunday bo‘lak bo‘lishi mumkin emas: <span class="notranslate">' + k + '</span>. Ranglarni tekshiring.';
    return null;
  };

  // ---------- Yechuvchi ----------
  function parity(perm) { // perm: massiv (0..n-1 almashtirish)
    var n = perm.length, seen = new Uint8Array(n), p = 0;
    for (var i = 0; i < n; i++) {
      if (seen[i]) continue;
      var len = 0, j = i;
      while (!seen[j]) { seen[j] = 1; j = perm[j]; len++; }
      p ^= (len - 1) & 1;
    }
    return p;
  }

  // Orbita turi va unga mos kommutator (oldindan topilgan, 7x7 uchun)
  // Har biri: {alg, b, p, q} — b→p→q stiker sikli (b = bufer)
  Cube.prototype.setCommutators = function (list) { this.comms = list; };

  // Orbitadagi bo'laklar (bitta stiker = bitta bo'lak vakili)
  Cube.prototype.pieceOrbit = function (oi) {
    // ko'p stikerli bo'laklarda bitta orbita barcha stikerlarni o'z ichiga olishi mumkin (burchak, o'rta qirra)
    return this.orbits[oi];
  };

  // Ikki pozitsiyani (t1,t2) -> (p,q) ga olib boruvchi eng qisqa sozlash (bufer joyida qoladi)
  Cube.prototype.setupTable = function (comm, moves) {
    var self = this, orb = this.orbits[this.orbitOf[comm.b]];
    var pos = {}; orb.forEach(function (x, i) { pos[x] = i; });
    var n = orb.length;
    var bufSet = [comm.b].concat(this.stickers[comm.b].partners);
    var allowed = moves.filter(function (m) {
      var p = self.perm(m);
      return bufSet.every(function (x) { return p[x] === x; });
    });
    // orqaga BFS: (p,q) holatidan; harakat m ning teskarisi bilan
    var dist = new Int16Array(n * n).fill(-1), via = new Int32Array(n * n).fill(-1), nxt = new Int32Array(n * n).fill(-1);
    var start = pos[comm.p] * n + pos[comm.q];
    dist[start] = 0;
    var Q = [start];
    var inv = allowed.map(function (m) { return self.perm(self.invert(m)); });
    for (var h = 0; h < Q.length; h++) {
      var cur = Q[h], a = orb[Math.floor(cur / n)], b = orb[cur % n];
      for (var mi = 0; mi < allowed.length; mi++) {
        // S ning oxirgi harakati m: oldingi holat = m^-1 qo'llanganda
        var a2 = inv[mi][a], b2 = inv[mi][b];
        var k = pos[a2] * n + pos[b2];
        if (dist[k] < 0) { dist[k] = dist[cur] + 1; via[k] = mi; nxt[k] = cur; Q.push(k); }
      }
    }
    return { orb: orb, pos: pos, n: n, dist: dist, via: via, nxt: nxt, allowed: allowed };
  };
  Cube.prototype.setupFor = function (tbl, t1, t2) {
    var k = tbl.pos[t1] * tbl.n + tbl.pos[t2];
    if (tbl.dist[k] < 0) return null;
    var seq = [];
    while (tbl.dist[k] > 0) { seq.push(tbl.allowed[tbl.via[k]]); k = tbl.nxt[k]; }
    return seq;
  };

  // Bitta orbitani bufer usulida yechish. Qaytaradi: [{setup, comm}] bloklar
  Cube.prototype.solveOrbit = function (state, target, comm, tbl, onBlock) {
    var self = this, orb = tbl.orb, b = comm.b;
    var bufCubie = this.stickers[b].ckey;
    function solvedAt(st, x) { return self.sig(st, x) === self.sig(target, x); }
    var blocks = [], guard = 0;
    while (guard++ < 400) {
      var unsolved = orb.filter(function (x) { return self.stickers[x].ckey !== bufCubie && !solvedAt(state, x); });
      if (!unsolved.length) break;
      var bsig = self.sig(state, b);
      // t1: buferdagi stikerning uyi (yechilmagan, buferdan boshqa)
      var t1 = null;
      for (var i = 0; i < unsolved.length; i++) if (self.sig(target, unsolved[i]) === bsig) { t1 = unsolved[i]; break; }
      if (t1 === null) {
        // sikl uzilishi: shunday t1 tanlanadiki, undagi stikerning uyi boshqa bo'lakda bo'lsin
        for (i = 0; i < unsolved.length && t1 === null; i++) {
          var cand = unsolved[i], cs = self.sig(state, cand);
          for (var j = 0; j < unsolved.length; j++) {
            var u = unsolved[j];
            if (self.stickers[u].ckey !== self.stickers[cand].ckey && self.sig(target, u) === cs) { t1 = cand; break; }
          }
        }
        if (t1 === null) t1 = unsolved[0];
      }
      var t1c = self.stickers[t1].ckey, s1 = self.sig(state, t1), t2 = null;
      for (i = 0; i < unsolved.length; i++) {
        var x = unsolved[i];
        if (x !== t1 && self.stickers[x].ckey !== t1c && self.sig(target, x) === s1) { t2 = x; break; }
      }
      if (t2 === null) {
        // bir xil rangli bo'laklar (markazlar): to'g'ri turgan, lekin shu rangdagi joyni ishlatamiz
        for (i = 0; i < orb.length; i++) {
          var z = orb[i];
          if (z !== t1 && self.stickers[z].ckey !== t1c && self.stickers[z].ckey !== bufCubie && self.sig(target, z) === s1) { t2 = z; break; }
        }
      }
      if (t2 === null) {
        for (i = 0; i < unsolved.length; i++) {
          if (self.stickers[unsolved[i]].ckey !== t1c) { t2 = unsolved[i]; break; }
        }
      }
      if (t2 === null) {
        // faqat bir-ikki bo'lak o'z joyida buralgan: uchinchi (yechilgan) bo'lakni vaqtincha ishlatamiz
        for (i = 0; i < orb.length; i++) {
          var w = orb[i], wc = self.stickers[w].ckey;
          if (wc !== t1c && wc !== bufCubie) { t2 = w; break; }
        }
      }
      if (t2 === null) break;
      var S = self.setupFor(tbl, t1, t2);
      if (!S) { // teskari yo'nalish bilan urinib ko'rish mumkin emas; boshqa t2
        var found = false;
        for (i = 0; i < orb.length && !found; i++) {
          var y = orb[i];
          if (self.stickers[y].ckey === bufCubie) continue;
          if (y === t1 || self.stickers[y].ckey === t1c) continue;
          S = self.setupFor(tbl, t1, y);
          if (S) { t2 = y; found = true; }
        }
        if (!found) throw new Error('Sozlash topilmadi');
      }
      var seq = S.concat(comm.moves, self.invertSeq(S));
      state = self.applyAll(state, seq);
      blocks.push({ setup: S, comm: comm, moves: seq });
      if (onBlock) onBlock(blocks.length);
    }
    return { state: state, blocks: blocks };
  };

  Cube.prototype.solve = function (state) {
    var self = this, N = this.N;
    var scheme = this.schemeOf(state), target = this.solved(scheme);
    var stages = [];
    var all = this.basicMoves(), outer = this.outerMoves();
    var comms = this.comms;
    function permOf(st, orb) {
      // orbitadagi bo'laklarning almashtirishi (farqli bo'laklar uchun)
      var pos = {}; orb.forEach(function (x, i) { pos[x] = i; });
      var used = {};
      return orb.map(function (x) {
        var s = self.sig(st, x);
        for (var i = 0; i < orb.length; i++) {
          var y = orb[i];
          if (!used[y] && self.sig(target, y) === s) { used[y] = true; return pos[y]; }
        }
        return -1;
      });
    }
    function cubiePerm(st, kind) {
      // har bir kubik bitta (birinchi) stiker bilan; bo'lak = ranglar to'plami
      var reps = [];
      self.stickers.forEach(function (s, i) {
        if (s.kind !== kind) return;
        if (kind === 'edge' && !isMidge(i)) return;
        if (s.partners.some(function (j) { return j < i; })) return;
        reps.push(i);
      });
      function setKey(src, i) { return [src[i]].concat(self.stickers[i].partners.map(function (j) { return src[j]; })).sort().join(''); }
      var home = {}; reps.forEach(function (i, k) { home[setKey(target, i)] = k; });
      return reps.map(function (i) { return home[setKey(st, i)]; });
    }
    var h = (N - 1) / 2;
    function isMidge(i) { var s = self.stickers[i]; return s.kind === 'edge' && (s.row === h || s.col === h); }

    // 0) Paritet
    var pre = [];
    if (parity(cubiePerm(state, 'corner'))) pre.push({ f: 'U', layers: [1], q: 1 });
    state = this.applyAll(state, pre);
    var pre2 = [];
    if (parity(cubiePerm(state, 'edge'))) pre2.push({ f: 'R', layers: [h + 1], q: 1 });
    state = this.applyAll(state, pre2);
    var pre3 = [];
    comms.filter(function (c) { return c.type === 'wing'; }).forEach(function (c) {
      var orb = self.orbits[self.orbitOf[c.b]];
      if (parity(permOf(state, orb))) {
        // shu orbitaga tegishli ichki qatlam
        var s = self.stickers[c.b], d = Math.min(s.row, s.col, N - 1 - s.row, N - 1 - s.col);
        var idx = s.row === 0 || s.row === N - 1 ? s.col : s.row;
        var layer = Math.min(idx, N - 1 - idx) + 1;
        void d;
        var mv = { f: 'R', layers: [layer], q: 1 };
        pre3.push(mv);
        state = self.apply(state, mv);
      }
    });
    var parMoves = pre.concat(pre2, pre3);
    stages.push({ id: 'parity', blocks: parMoves.length ? [{ moves: parMoves }] : [] });

    // 1..4 bosqichlar
    var order = [
      { id: 'centers', type: 'center', moves: all },
      { id: 'midges', type: 'midge', moves: outer },
      { id: 'wings', type: 'wing', moves: all },
      { id: 'corners', type: 'corner', moves: outer }
    ];
    order.forEach(function (o) {
      var blocks = [];
      comms.filter(function (c) { return c.type === o.type; }).forEach(function (c) {
        if (!c.moves) c.moves = self.parse(c.alg);
        if (!c.tbl) c.tbl = self.setupTable(c, o.moves);
        var r = self.solveOrbit(state, target, c, c.tbl);
        state = r.state;
        blocks = blocks.concat(r.blocks);
      });
      stages.push({ id: o.id, blocks: blocks });
    });
    var ok = state.every(function (x, i) { return x === target[i]; });
    return { stages: stages, solved: ok, scheme: scheme };
  };


  // ================= Tez yechuvchi (reduksiya) =================
  // 1) markazlar va 2) qirra juftlash: blok-kommutatorlar kutubxonasidan ochko'z (greedy) tanlov,
  // 3) 3x3 bosqich: Kociemba ikki fazali algoritmi (tashqi kutubxona, opts.solve3 orqali).
  Cube.prototype.compose = function (moves) {
    var S = this.size, P = new Int16Array(S), i, self = this;
    for (i = 0; i < S; i++) P[i] = i;
    moves.forEach(function (m) { var p = self.perm(m); for (var k = 0; k < S; k++) P[k] = p[P[k]]; });
    return P;
  };
  // [M1 M2 M1', M3] ko'rinishidagi kommutatorlar; faqat ok(i) stikerlarini siljitadiganlari olinadi
  Cube.prototype.genBases = function (ok, m1Sets, m2Sets, m3Sets) {
    var self = this, out = {}, list = [], S = this.size;
    'RUF'.split('').forEach(function (f1) { m1Sets.forEach(function (l1) { [1, 2, 3].forEach(function (q1) {
      'RUF'.split('').forEach(function (f2) { if (f2 === f1) return;
        m2Sets.forEach(function (s2) { [1, 2, 3].forEach(function (q2) { m3Sets.forEach(function (s3) {
          if (s2.some(function (x) { return s3.indexOf(x) >= 0; })) return;
          [1, 2, 3].forEach(function (q3) {
            var M1 = { f: f1, layers: l1, q: q1 }, M2 = { f: f2, layers: s2, q: q2 }, M3 = { f: f2, layers: s3, q: q3 };
            var seq = [M1, M2, self.invert(M1), M3, M1, self.invert(M2), self.invert(M1), self.invert(M3)];
            var P = self.compose(seq), from = [], to = [], good = true;
            for (var i = 0; i < S; i++) if (P[i] !== i) { if (!ok(i)) { good = false; break; } from.push(i); to.push(P[i]); }
            if (!good || !from.length) return;
            var key = from.join(',') + '>' + to.join(',');
            if (out[key]) return;
            out[key] = 1;
            list.push({ seq: seq, from: Int16Array.from(from), to: Int16Array.from(to) });
          });
        }); }); });
      });
    }); }); });
    return list;
  };
  Cube.prototype.setups1 = function () {
    var S = this.size, id = new Int16Array(S), self = this;
    for (var i = 0; i < S; i++) id[i] = i;
    var res = [{ moves: [], sinv: id }];
    this.basicMoves().forEach(function (m) {
      var p = self.perm(m), pi = new Int16Array(S);
      for (var k = 0; k < S; k++) pi[p[k]] = k;
      res.push({ moves: [m], sinv: pi });
    });
    return res;
  };
  // ikki harakatli sozlashlar (tashqi + istalgan qatlam): ochko'z qidiruv to'xtab qolganda ishlatiladi
  Cube.prototype.setups2 = function () {
    if (this._setups2) return this._setups2;
    var S = this.size, self = this, res = [];
    this.outerMoves().forEach(function (a) {
      self.basicMoves().forEach(function (b) {
        if (self.normalize(a).f === self.normalize(b).f) return;
        var mv = [a, b], P = self.compose(mv), pi = new Int16Array(S);
        for (var k = 0; k < S; k++) pi[P[k]] = k;
        res.push({ moves: mv, sinv: pi });
      });
    });
    return (this._setups2 = res);
  };
  Cube.prototype.greedy = function (state, target, bases, setups0) {
    var self = this, blocks = [], guard = 0, setups = setups0, wide = false;
    while (guard++ < 400) {
      var best = null, bestScore = 0;
      for (var bi = 0; bi < bases.length; bi++) {
        var b = bases[bi], n = b.from.length, bc = b.seq.length;
        for (var si = 0; si < setups.length; si++) {
          var su = setups[si], inv = su.sinv, g = 0;
          for (var k = 0; k < n; k++) {
            var x = inv[b.from[k]], y = inv[b.to[k]], v = state[x];
            g += (v === target[y]) - (v === target[x]);
          }
          if (g <= 0) continue;
          var sc = g / (bc + 2 * su.moves.length);
          if (sc > bestScore) { bestScore = sc; best = { b: b, su: su }; }
        }
      }
      if (!best) {
        if (wide) break;
        wide = true; setups = setups0.concat(this.setups2()); continue;
      }
      var setup = best.su.moves, comm = { alg: best.b.seq.map(function (m) { return self.fmt(m); }).join(' '), moves: best.b.seq };
      var mv = setup.concat(best.b.seq, this.invertSeq(setup));
      state = this.applyAll(state, mv);
      blocks.push({ setup: setup, comm: comm, moves: mv });
    }
    return { state: state, blocks: blocks };
  };
  Cube.prototype.isMidge = function (i) {
    var s = this.stickers[i];
    return s.kind === 'edge' && s.cubie.filter(function (x) { return x === 0; }).length === 1;
  };
  // Juftlash bahosi uchun qo'shni stiker: toq N — o'rta qirra (midge), juft N — qirra o'rtasiga yaqinroq qo'shni wing
  Cube.prototype.refOf = function () {
    if (this._ref) return this._ref;
    var self = this, c = this.c, ref = new Int16Array(this.size).fill(-1);
    this.stickers.forEach(function (s, i) {
      if (s.kind !== 'edge' || self.isMidge(i)) return;
      var cub = s.cubie.map(function (x) {
        if (Math.abs(x) === c) return x;
        if (self.N % 2) return 0;
        return Math.abs(x) === 1 ? -x : x - 2 * Math.sign(x);
      });
      ref[i] = self.find(cub, s.normal);
    });
    return (this._ref = ref);
  };
  // Juft N: har bir qirra joyi uchun qaysi qirra (rang juftligi va yo'nalishi) bo'lishini tanlash
  Cube.prototype.evenPairTarget = function (state, scheme) {
    var self = this, c = this.c, ref = this.refOf(), tg = this.solved(scheme);
    var slots = {}, cnt = {};
    this.stickers.forEach(function (s, i) {
      if (ref[i] < 0) return;
      var j = s.partners[0], f1 = s.face, f2 = self.stickers[j].face;
      if (FACES.indexOf(f1) > FACES.indexOf(f2)) return; // har bo'lak bir marta
      var key = s.cubie.map(function (x) { return Math.abs(x) === c ? x : '*'; }).join(',');
      (slots[key] = slots[key] || []).push([i, j]);
      cnt[key] = cnt[key] || {};
      var t = state[i] + state[j];
      cnt[key][t] = (cnt[key][t] || 0) + 1;
    });
    var cand = [];
    Object.keys(cnt).forEach(function (k) { Object.keys(cnt[k]).forEach(function (t) { cand.push([cnt[k][t], k, t]); }); });
    cand.sort(function (a, b) { return b[0] - a[0]; });
    var slotT = {}, used = {};
    function un(t) { return t.split('').sort().join(''); }
    cand.forEach(function (e) { if (slotT[e[1]] || used[un(e[2])]) return; slotT[e[1]] = e[2]; used[un(e[2])] = 1; });
    // qolgan joylarga qolgan qirralar
    var allT = {};
    Object.keys(cnt).forEach(function (k) { Object.keys(cnt[k]).forEach(function (t) { allT[un(t)] = t; }); });
    Object.keys(slots).forEach(function (k) {
      if (slotT[k]) return;
      var free = Object.keys(allT).filter(function (u) { return !used[u]; })[0];
      if (free) { slotT[k] = allT[free]; used[free] = 1; }
    });
    Object.keys(slots).forEach(function (k) {
      var t = slotT[k]; if (!t) return;
      slots[k].forEach(function (pr) { tg[pr[0]] = t[0]; tg[pr[1]] = t[1]; });
    });
    return tg;
  };
  Cube.prototype.allPaired = function (state) {
    var ref = this.refOf();
    for (var i = 0; i < state.length; i++) if (ref[i] >= 0 && state[i] !== state[ref[i]]) return false;
    return true;
  };
  Cube.prototype.pairTarget = function (state, scheme) {
    var self = this, c = this.c, tg = this.solved(scheme);
    this.stickers.forEach(function (s, i) {
      if (s.kind !== 'edge' || self.isMidge(i)) return;
      var mc = s.cubie.map(function (x) { return Math.abs(x) === c ? x : 0; });
      tg[i] = state[self.find(mc, s.normal)];
    });
    return tg;
  };
  // Ichki qatlamlar to'plamlari: 2..N/2 oralig'idagi ketma-ket qatlamlar (har ikki tomondan), toq N da o'rta qatlam
  Cube.prototype.innerSets = function (withMiddle) {
    var N = this.N, half = Math.floor(N / 2), maxLen = N <= 7 ? 99 : 2, sets = [];
    for (var a = 2; a <= half; a++) for (var b = a; b <= half && b - a < maxLen; b++) {
      var l = []; for (var k = a; k <= b; k++) l.push(k);
      sets.push(l, l.map(function (x) { return N + 1 - x; }));
    }
    if (withMiddle && N % 2) sets.push([(N + 1) / 2]);
    return sets;
  };
  Cube.prototype.libs = function () {
    if (this._libs) return this._libs;
    var self = this, N = this.N, sets = this.innerSets(true);
    var outer = [[1], [N]];
    this._libs = {
      centers: this.genBases(function (i) { return self.stickers[i].kind === 'center'; }, outer, sets, sets),
      wings: this.genBases(function (i) { return self.stickers[i].kind === 'edge' && !self.isMidge(i); }, outer, outer.concat(sets), outer.concat(sets)),
      setups: this.setups1()
    };
    return this._libs;
  };
  // Markazlar uchun «erkin» kutubxona: qirra/burchaklar keyin yig'iladi, shuning uchun ularni saqlash shart emas.
  // X, X Y X', X Y X' Y' ko'rinishidagi qisqa ketma-ketliklar (faqat markazlarga ta'siri hisoblanadi).
  Cube.prototype.freeCenterLib = function () {
    if (this._freeC) return this._freeC;
    var self = this, N = this.N, S = this.size, sets = [[1], [N]].concat(this.innerSets(true));
    var moves = [];
    'RUF'.split('').forEach(function (f) { sets.forEach(function (l) { [1, 2, 3].forEach(function (q) { moves.push({ f: f, layers: l, q: q }); }); }); });
    var cen = []; for (var i = 0; i < S; i++) if (this.stickers[i].kind === 'center') cen.push(i);
    var seen = {}, lib = [];
    function add(seq) {
      var P = self.compose(seq), from = [], to = [];
      cen.forEach(function (i) { if (P[i] !== i) { from.push(i); to.push(P[i]); } });
      if (!from.length) return;
      var key = from.join(',') + '>' + to.join(',');
      if (seen[key]) return; seen[key] = 1;
      lib.push({ seq: seq, from: Int16Array.from(from), to: Int16Array.from(to), cost: seq.length });
    }
    moves.forEach(function (x) { add([x]); });
    moves.forEach(function (x) { moves.forEach(function (y) {
      if (x.f === y.f) return;
      add([x, y, self.invert(x)]);
      add([x, y, self.invert(x), self.invert(y)]);
    }); });
    this.libs().centers.forEach(function (b) { lib.push({ seq: b.seq, from: b.from, to: b.to, cost: 8 }); });
    return (this._freeC = lib);
  };
  Cube.C0 = 0;
  Cube.PAIR_BEAM = [4, 4, 0.3];
  // Nur (beam) qidiruv: har qadamda eng yaxshi W ta holatni saqlaydi
  Cube.prototype.beamFree = function (state, target, lib, W, M, lam) {
    var self = this, n0 = 0;
    for (var i = 0; i < state.length; i++) n0 += state[i] === target[i] && this.stickers[i].kind === 'center';
    var nodes = [{ st: state, blocks: [], c: n0, len: 0 }];
    for (var depth = 0; depth < 150; depth++) {
      var next = [];
      nodes.forEach(function (nd) {
        var sc = [], st = nd.st;
        for (var bi = 0; bi < lib.length; bi++) {
          var b = lib[bi], n = b.from.length, g = 0;
          for (var k = 0; k < n; k++) { var x = b.from[k], v = st[x]; g += (v === target[b.to[k]]) - (v === target[x]); }
          if (g > 0) sc.push([g / b.cost, g, b]);
        }
        sc.sort(function (a, b) { return b[0] - a[0]; });
        sc.slice(0, M).forEach(function (e) {
          var b = e[2];
          next.push({ st: self.applyAll(st, b.seq), c: nd.c + e[1], len: nd.len + b.seq.length,
            blocks: nd.blocks.concat([{ setup: [], comm: { alg: b.seq.map(self.fmt, self).join(' '), moves: b.seq }, moves: b.seq.slice(), free: true }]) });
        });
      });
      if (!next.length) break;
      next.sort(function (a, b) { return (b.c - lam * b.len) - (a.c - lam * a.len); });
      var keys = {}, uniq = [];
      for (var j = 0; j < next.length && uniq.length < W; j++) { var key = next[j].st.join(''); if (keys[key]) continue; keys[key] = 1; uniq.push(next[j]); }
      nodes = uniq;
    }
    var best = nodes[0];
    nodes.forEach(function (nd) { if (nd.c - lam * nd.len > best.c - lam * best.len) best = nd; });
    return { state: best.st, blocks: best.blocks };
  };
  Cube.prototype.greedyFree = function (state, target, lib) {
    var blocks = [], guard = 0, setups = this.libs().setups, wide = false, self = this;
    while (guard++ < 400) {
      var best = null, bs = 0, bsu = null;
      for (var bi = 0; bi < lib.length; bi++) {
        var b = lib[bi], n = b.from.length, g = 0, k;
        if (!wide) {
          for (k = 0; k < n; k++) { var x = b.from[k], v = state[x]; g += (v === target[b.to[k]]) - (v === target[x]); }
          if (g > 0 && g / (b.cost + Cube.C0) > bs) { bs = g / (b.cost + Cube.C0); best = b; bsu = null; }
        } else {
          for (var si = 1; si < setups.length; si++) {
            var inv = setups[si].sinv; g = 0;
            for (k = 0; k < n; k++) { var x2 = inv[b.from[k]], v2 = state[x2]; g += (v2 === target[inv[b.to[k]]]) - (v2 === target[x2]); }
            if (g > 0 && g / (b.cost + 2 + Cube.C0) > bs) { bs = g / (b.cost + 2 + Cube.C0); best = b; bsu = setups[si].moves; }
          }
        }
      }
      if (!best) { if (wide) break; wide = true; continue; }
      var setup = bsu || [], mv = setup.concat(best.seq, this.invertSeq(setup));
      state = this.applyAll(state, mv);
      blocks.push({ setup: setup, comm: { alg: best.seq.map(this.fmt, this).join(' '), moves: best.seq }, moves: mv, free: true });
      wide = false;
    }
    void self;
    return { state: state, blocks: blocks };
  };
  // Juftlash uchun kutubxona: markazlarni (rang bo'yicha) saqlaydigan ketma-ketliklar.
  // Baho: har bir wing stikerining rangi o'z qirrasidagi midge stikeri bilan bir xilmi.
  Cube.prototype.pairLib = function () {
    if (this._pairLib) return this._pairLib;
    var self = this, N = this.N, S = this.size;
    var T = this.solved({ U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' });
    var cen = [], wings = [], midOf = this.refOf();
    this.stickers.forEach(function (st, i) {
      if (st.kind === 'center') cen.push(i);
      if (midOf[i] >= 0) wings.push(i);
    });
    var seen = {}, lib = [];
    function add(seq, cost, P0, pure) {
      var P = P0 || self.compose(seq), Pi = new Int16Array(S), i;
      for (i = 0; i < S; i++) Pi[P[i]] = i;
      if (!pure) for (i = 0; i < cen.length; i++) if (T[P[cen[i]]] !== T[cen[i]]) return;
      var W = [], A = [], B = [];
      wings.forEach(function (w) {
        var m = midOf[w];
        if (Pi[w] === w && Pi[m] === m) return;
        W.push(w); A.push(Pi[w]); B.push(Pi[m]);
      });
      if (!W.length) return;
      var key = W.join(',') + '|' + A.join(',') + '|' + B.join(',');
      if (seen[key]) return; seen[key] = 1;
      lib.push({ seq: seq, W: Int16Array.from(W), M: Int16Array.from(W.map(function (w) { return midOf[w]; })), A: Int16Array.from(A), B: Int16Array.from(B), cost: cost || seq.length });
    }
    var outer = this.outerMoves(), inner = [];
    var sets = this.innerSets(false);
    'RUF'.split('').forEach(function (f) { sets.forEach(function (l) { [1, 2, 3].forEach(function (q) { inner.push({ f: f, layers: l, q: q }); }); }); });
    // sof wing kommutatorlari, tashqi sozlash bilan (sozlash qaytarilmaydi: tashqi harakat juftlikni buzmaydi)
    function withOuter(seq, pure, cost) {
      var Pb = self.compose(seq);
      add(seq, cost, Pb, pure);
      outer.forEach(function (o) {
        var po = self.perm(o), P = new Int16Array(S);
        for (var i = 0; i < S; i++) P[i] = Pb[po[i]];
        add([o].concat(seq), cost ? cost + 1 : 0, P, pure);
      });
    }
    this.libs().wings.forEach(function (b) { withOuter(b.seq, true); });
    // juft N: juftlash pariteti formulalari (bitta qirradagi ikki bo'lakni almashtiradi)
    if (N % 2 === 0) for (var k = 2; k <= N / 2; k++) withOuter(this.parityAlg(k), false);
    // «slice — tashqi — slice qaytarish»: A X A'
    var xs = outer.map(function (o) { return [o]; });
    outer.forEach(function (f) { outer.forEach(function (g) {
      if (self.normalize(f).f === self.normalize(g).f) return;
      xs.push([f, g, self.invert(f)]);
    }); });
    inner.forEach(function (A) { xs.forEach(function (X) { add([A].concat(X, [self.invert(A)])); }); });
    return (this._pairLib = lib);
  };
  Cube.prototype.beamPair = function (state, lib, W, M, lam) {
    var self = this;
    var nodes = [{ st: state, blocks: [], c: 0, len: 0 }];
    for (var depth = 0; depth < 100; depth++) {
      var next = [];
      nodes.forEach(function (nd) {
        var sc = [], st = nd.st;
        for (var bi = 0; bi < lib.length; bi++) {
          var b = lib[bi], n = b.W.length, g = 0;
          for (var k = 0; k < n; k++) g += (st[b.A[k]] === st[b.B[k]]) - (st[b.W[k]] === st[b.M[k]]);
          if (g > 0) sc.push([g / b.cost, g, b]);
        }
        sc.sort(function (a, b) { return b[0] - a[0]; });
        sc.slice(0, M).forEach(function (e) {
          var b = e[2];
          next.push({ st: self.applyAll(st, b.seq), c: nd.c + e[1], len: nd.len + b.seq.length,
            blocks: nd.blocks.concat([{ setup: [], comm: { alg: b.seq.map(self.fmt, self).join(' '), moves: b.seq }, moves: b.seq.slice(), free: true }]) });
        });
      });
      if (!next.length) break;
      next.sort(function (a, b) { return (b.c - lam * b.len) - (a.c - lam * a.len); });
      var keys = {}, uniq = [];
      for (var j = 0; j < next.length && uniq.length < W; j++) { var key = next[j].st.join(''); if (keys[key]) continue; keys[key] = 1; uniq.push(next[j]); }
      nodes = uniq;
    }
    var best = nodes[0];
    nodes.forEach(function (nd) { if (nd.c - lam * nd.len > best.c - lam * best.len) best = nd; });
    return { state: best.st, blocks: best.blocks };
  };
  Cube.prototype.greedyPair = function (state, lib) {
    var blocks = [], guard = 0;
    while (guard++ < 300) {
      var best = null, bs = 0;
      for (var bi = 0; bi < lib.length; bi++) {
        var b = lib[bi], n = b.W.length, g = 0;
        for (var k = 0; k < n; k++) g += (state[b.A[k]] === state[b.B[k]]) - (state[b.W[k]] === state[b.M[k]]);
        if (g > 0 && g / b.cost > bs) { bs = g / b.cost; best = b; }
      }
      if (!best) break;
      state = this.applyAll(state, best.seq);
      blocks.push({ setup: [], comm: { alg: best.seq.map(this.fmt, this).join(' '), moves: best.seq }, moves: best.seq.slice(), free: true });
    }
    return { state: state, blocks: blocks };
  };

  // Juftlash paritetini tuzatuvchi formula (bitta qirradagi ikki bo'lakni almashtiradi, markazlarni buzmaydi)
  Cube.prototype.parityAlg = function (layer) {
    var o = this.N + 1 - layer;
    return this.parse("LR2 B2 U2 LL U2 LR' U2 LR U2 F2 LR F2 LL' B2 LR2".replace(/LR/g, layer + 'R').replace(/LL/g, layer + 'L'));
  };

  // opts.solve3(facelets) -> "R U2 F' ..." (Kociemba). facelets: URFDLB tartibida 54 harf.
  Cube.prototype.solveFast = function (state, opts) {
    var self = this, N = this.N, c = this.c;
    var scheme = this.schemeOf(state), solvedT = this.solved(scheme);
    var stages = [];
    if (N === 3) return this.finish3(state, scheme, stages, opts);
    var libs = this.libs(), comms = this.comms || [];
    // 1) markazlar (erkin ketma-ketliklar), qolganini sof kommutatorlar bilan
    var r = N <= 7 ? this.beamFree(state, solvedT, this.freeCenterLib(), N <= 5 ? 16 : 12, 6, 0.45) : { state: state, blocks: [] };
    state = r.state;
    var cblocks = r.blocks;
    r = this.greedyFree(state, solvedT, this.freeCenterLib());
    state = r.state; cblocks = cblocks.concat(r.blocks);
    r = this.greedy(state, solvedT, libs.centers, libs.setups);
    state = r.state; cblocks = cblocks.concat(r.blocks);
    comms.filter(function (cm) { return cm.type === 'center'; }).forEach(function (cm) {
      if (!cm.moves) cm.moves = self.parse(cm.alg);
      if (!cm.tbl) cm.tbl = self.setupTable(cm, self.basicMoves());
      var rr = self.solveOrbit(state, solvedT, cm, cm.tbl); state = rr.state; cblocks = cblocks.concat(rr.blocks);
    });
    stages.push({ id: 'centers', blocks: cblocks });
    // 1b) juftlash pariteti: har bir wing orbitasi uchun toq bo'lsa — paritet formulasi
    var par = [], wingOrbits = [];
    if (N % 2) this.orbits.forEach(function (orb) {
      var s0 = self.stickers[orb[0]];
      if (s0.kind === 'edge' && !self.isMidge(orb[0])) wingOrbits.push({ b: orb[0] });
    });
    wingOrbits.forEach(function (cm) {
      var orb = self.orbits[self.orbitOf[cm.b]];
      var tg = self.pairTarget(state, scheme);
      var pos = {}; orb.forEach(function (x, i) { pos[x] = i; });
      var used = {}, perm = orb.map(function (x) {
        var sig = self.sig(state, x);
        for (var i = 0; i < orb.length; i++) { var y = orb[i]; if (!used[y] && self.sig(tg, y) === sig) { used[y] = true; return pos[y]; } }
        return -1;
      });
      if (perm.indexOf(-1) < 0 && parity(perm)) {
        var s = self.stickers[cm.b], idx = s.row === 0 || s.row === N - 1 ? s.col : s.row;
        var alg = self.parityAlg(Math.min(idx, N - 1 - idx) + 1);
        par.push({ setup: [], comm: { alg: alg.map(self.fmt, self).join(' '), moves: alg }, moves: alg });
        state = self.applyAll(state, alg);
      }
    });
    stages.push({ id: 'parity', blocks: par });
    // 2) qirralarni juftlash (o'rta qirra bo'lagiga moslab)
    r = Cube.PAIR_BEAM && N <= 7 ? this.beamPair(state, this.pairLib(), Cube.PAIR_BEAM[0], Cube.PAIR_BEAM[1], Cube.PAIR_BEAM[2]) : { state: state, blocks: [] };
    state = r.state;
    var wblocks = r.blocks;
    r = this.greedyPair(state, this.pairLib());
    state = r.state; wblocks = wblocks.concat(r.blocks);
    var pt;
    if (N % 2) {
      pt = this.pairTarget(state, scheme);
    } else if (!this.allPaired(state)) {
      // juft N: oxirgi buzilgan qirralar — aniq maqsad tanlab, paritetni tuzatib, 3-sikllar bilan yakunlash
      pt = this.evenPairTarget(state, scheme);
      this.orbits.forEach(function (orb) {
        var s0 = self.stickers[orb[0]];
        if (s0.kind !== 'edge') return;
        var pos = {}; orb.forEach(function (x, i) { pos[x] = i; });
        var used = {}, perm = orb.map(function (x) {
          var sig = self.sig(state, x);
          for (var i = 0; i < orb.length; i++) { var y = orb[i]; if (!used[y] && self.sig(pt, y) === sig) { used[y] = true; return pos[y]; } }
          return -1;
        });
        if (perm.indexOf(-1) < 0 && parity(perm)) {
          var idx = s0.row === 0 || s0.row === N - 1 ? s0.col : s0.row;
          var alg = self.parityAlg(Math.min(idx, N - 1 - idx) + 1);
          wblocks.push({ setup: [], comm: { alg: alg.map(self.fmt, self).join(' '), moves: alg }, moves: alg });
          state = self.applyAll(state, alg);
        }
      });
    }
    if (pt) {
      r = this.greedy(state, pt, libs.wings, libs.setups);
      state = r.state; wblocks = wblocks.concat(r.blocks);
    }
    if (pt) comms.filter(function (cm) { return cm.type === 'wing'; }).forEach(function (cm) {
      if (!cm.moves) cm.moves = self.parse(cm.alg);
      if (!cm.tbl) cm.tbl = self.setupTable(cm, self.basicMoves());
      var rr = self.solveOrbit(state, pt, cm, cm.tbl); state = rr.state; wblocks = wblocks.concat(rr.blocks);
    });
    stages.push({ id: 'pairing', blocks: wblocks });
    return this.finish3(state, scheme, stages, opts);
  };
  // 3x3 bosqich (Kociemba): faqat burchak, o'rta qirra va markaz o'rtalari bo'yicha
  Cube.prototype.facelets3 = function (state, scheme) {
    var self = this, N = this.N, faceOf = {}, fl = '', pos = [0, Math.floor(N / 2), N - 1];
    FACES.forEach(function (f) { faceOf[scheme[f]] = f; });
    if (!this._fl3) {
      this._fl3 = [];
      ['U', 'R', 'F', 'D', 'L', 'B'].forEach(function (f) {
        for (var r3 = 0; r3 < 3; r3++) for (var c3 = 0; c3 < 3; c3++)
          self._fl3.push(self.stickers.findIndex(function (s) { return s.face === f && s.row === pos[r3] && s.col === pos[c3]; }));
      });
    }
    this._fl3.forEach(function (i) { fl += faceOf[state[i]]; });
    return fl;
  };
  // Juft N paritet formulalari: OLL — UF qirrasini aylantirish, PLL — UF va UB qirralarini almashtirish
  Cube.prototype.ollParity = function () {
    var res = [];
    for (var k = 2; k <= this.N / 2; k++) res = res.concat(this.parityAlg(k));
    return res;
  };
  Cube.prototype.pllParity = function () {
    var N = this.N, r = [], w = [];
    for (var k = 2; k <= N / 2; k++) r.push(k);
    for (k = 1; k <= N / 2; k++) w.push(k);
    var R2 = { f: 'R', layers: r, q: 2 }, U2 = { f: 'U', layers: [1], q: 2 }, Uw2 = { f: 'U', layers: w, q: 2 };
    return [R2, U2, R2, Uw2, R2, Uw2];
  };
  // 3x3 bosqich (Kociemba). opts.solve3(facelets) -> "R U2 ...", opts.info3(facelets) -> {eo, ep, cp}
  Cube.prototype.finish3 = function (state, scheme, stages, opts) {
    var self = this, N = this.N, solvedT = this.solved(scheme);
    if (N > 3) {
      var ref = this.refOf(), bad = this.stickers.some(function (st, i) {
        return (st.kind === 'center' && state[i] !== solvedT[i]) || (ref[i] >= 0 && state[i] !== state[ref[i]]);
      });
      if (bad) throw new Error('Kubikni 3x3 holatiga keltirib bo‘lmadi — ranglarni tekshiring.');
    }
    var fl = this.facelets3(state, scheme);
    if (N % 2 === 0 && opts.info3) {
      var info = opts.info3(fl), pb = [];
      var eo = info.eo.reduce(function (a, b) { return a + b; }, 0) % 2;
      if (eo) {
        var o = this.ollParity();
        pb.push({ setup: [], comm: { alg: o.map(this.fmt, this).join(' '), moves: o }, moves: o, parity: 'oll' });
        state = this.applyAll(state, o);
        fl = this.facelets3(state, scheme); info = opts.info3(fl);
      }
      if (parity(info.ep) !== parity(info.cp)) {
        var pl = this.pllParity();
        pb.push({ setup: [], comm: { alg: pl.map(this.fmt, this).join(' '), moves: pl }, moves: pl, parity: 'pll' });
        state = this.applyAll(state, pl);
        fl = this.facelets3(state, scheme);
      }
      if (pb.length) stages.push({ id: 'parity2', blocks: pb });
    }
    var sol = fl === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB' ? '' : opts.solve3(fl);
    var mv3 = sol ? this.parse(sol) : [];
    state = this.applyAll(state, mv3);
    stages.push({ id: 'three', blocks: mv3.length ? [{ moves: mv3 }] : [] });
    var ok = state.every(function (x, i) { return x === solvedT[i]; });
    return { stages: stages, solved: ok, scheme: scheme };
  };

  // 7x7 uchun kompyuter topgan kommutatorlar (har biri b→p→q stiker 3-siklini bajaradi).
  // Markaz va wing kommutatorlari: [A, B] = A B A' B' ko'rinishida, 8 harakat.
  var COMMS7 = [
    {"type": "center", "alg": "R 2U R' 2D' R 2U' R' 2D", "b": 85, "p": 281, "q": 253},
    {"type": "center", "alg": "R 2U R' 3D' R 2U' R' 3D", "b": 78, "p": 274, "q": 254},
    {"type": "center", "alg": "R 2U R' 4U R 2U' R' 4U'", "b": 71, "p": 267, "q": 255},
    {"type": "center", "alg": "R 2U R' 3U R 2U' R' 3U'", "b": 64, "p": 260, "q": 256},
    {"type": "center", "alg": "R 3U R' 3D' R 3U' R' 3D", "b": 79, "p": 275, "q": 261},
    {"type": "center", "alg": "R 3U R' 4U R 3U' R' 4U'", "b": 72, "p": 268, "q": 262},
    {"type": "wing", "alg": "R U R' 2U R U' R' 2U'", "b": 1, "p": 111, "q": 62},
    {"type": "wing", "alg": "R U R' 3U R U' R' 3U'", "b": 2, "p": 118, "q": 69},
    {"type": "midge", "alg": "R U' R U R U R U' R' U' R2", "b": 21, "p": 45, "q": 27},
    {"type": "corner", "alg": "R U R' D R U' R' D'", "b": 48, "p": 91, "q": 140}
  ];
  // Har bir wing orbitasi uchun 3-sikl kommutatori: R U R' kU R U' R' kU' (b -> p -> q)
  Cube.prototype.wingComms = function () {
    var self = this, res = [], half = Math.floor((this.N - 1) / 2) + (this.N % 2 ? 0 : 1);
    for (var k = 2; k <= Math.min(half, this.N / 2 | 0); k++) {
      if (this.N % 2 && k === (this.N + 1) / 2) continue;
      var alg = "R U R' " + k + "U R U' R' " + k + "U'", mv = this.parse(alg);
      var lab = []; for (var i = 0; i < this.size; i++) lab.push(i);
      var L = this.applyAll(lab, mv), cyc = [];
      for (i = 0; i < this.size; i++) if (L[i] !== i && this.stickers[i].kind === 'edge') cyc.push(i);
      var b = cyc.filter(function (x) { return self.stickers[x].face === 'U'; })[0];
      if (b === undefined) continue;
      var pp = L.indexOf(b), q = L.indexOf(pp);
      res.push({ type: 'wing', alg: alg, b: b, p: pp, q: q });
    }
    return res;
  };
  Cube.forSize = function (N) {
    var c = new Cube(N);
    c.comms = [];
    if (N === 7) c.setCommutators(COMMS7.map(function (x) { return Object.assign({}, x); }));
    else if (N > 3) c.comms = c.wingComms();
    return c;
  };

  root.NxN = { Cube: Cube, FACES: FACES, NORMAL: NORMAL, rotMatrix: rotMatrix, mulMV: mulMV, parity: parity };
})(typeof window !== 'undefined' ? window : (typeof module !== 'undefined' ? module.exports : self));
