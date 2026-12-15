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
    var N = this.N, f = mv.f, layers = mv.layers.slice(), q = mv.q;
    var half = (N + 1) / 2;
    if (layers.length === 1 && layers[0] > half) {
      f = OPP[f]; layers = [N + 1 - layers[0]]; q = 4 - q;
    }
    var suf = q === 2 ? '2' : q === 3 ? "'" : '';
    if (layers.length === 1) return (layers[0] > 1 ? layers[0] : '') + f + suf;
    var mx = Math.max.apply(null, layers);
    return (mx > 2 ? mx : '') + f + 'w' + suf;
  };
  Cube.prototype.invert = function (mv) { return { f: mv.f, layers: mv.layers.slice(), q: mv.q === 2 ? 2 : 4 - mv.q }; };
  Cube.prototype.invertSeq = function (seq) { var self = this; return seq.slice().reverse().map(function (m) { return self.invert(m); }); };

  Cube.prototype.solved = function (scheme) {
    return this.stickers.map(function (s) { return scheme[s.face]; });
  };
  // Sxema: toq N da markaziy stikerlardan
  Cube.prototype.schemeOf = function (state) {
    var h = (this.N - 1) / 2, sc = {}, self = this;
    this.stickers.forEach(function (s, i) { if (s.row === h && s.col === h) sc[s.face] = state[i]; });
    void self;
    return sc;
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
      return 'Har bir rangdan aynan ' + (N * N) + ' ta bo‘lishi kerak. Hozir: ' + cols.map(function (x) { return x + '=' + counts[x]; }).join(', ');
    var sc = this.schemeOf(state), seen = {};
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
    for (var k in have) if (have[k] !== need[k]) return 'Bunday bo‘lak bo‘lishi mumkin emas: ' + k + '. Ranglarni tekshiring.';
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
  Cube.forSize = function (N) {
    var c = new Cube(N);
    if (N === 7) c.setCommutators(COMMS7.map(function (x) { return Object.assign({}, x); }));
    return c;
  };

  root.NxN = { Cube: Cube, FACES: FACES, NORMAL: NORMAL, rotMatrix: rotMatrix, mulMV: mulMV, parity: parity };
})(typeof window !== 'undefined' ? window : module.exports);
