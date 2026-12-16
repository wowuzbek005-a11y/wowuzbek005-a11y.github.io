/* 2x2 kubik modeli va yechuvchi.
 * Koordinatalar: x = o'ng (R), y = tepa (U), z = old (F).
 * Stikerlar 3D geometriyadan hosil qilinadi, harakatlar ham shundan.
 */
(function (root) {
  'use strict';

  var FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  var NORMAL = {
    U: [0, 1, 0], D: [0, -1, 0],
    R: [1, 0, 0], L: [-1, 0, 0],
    F: [0, 0, 1], B: [0, 0, -1]
  };

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function eq(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
  function faceOfNormal(n) {
    for (var i = 0; i < 6; i++) if (eq(NORMAL[FACES[i]], n)) return FACES[i];
    return null;
  }

  // Butun sonli burish matritsasi (o'q atrofida, 90 gradus karrali)
  function rotMatrix(axis, quarter) {
    var a = ((quarter % 4) + 4) % 4;
    var c = [1, 0, -1, 0][a], s = [0, 1, 0, -1][a];
    var x = axis[0], y = axis[1], z = axis[2];
    var t = 1 - c;
    return [
      [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
      [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
      [t * x * z - s * y, t * y * z + s * x, t * z * z + c]
    ];
  }
  function mulMV(m, v) {
    return [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
  }
  function mulMM(a, b) {
    var r = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++)
      for (var k = 0; k < 3; k++) r[i][j] += a[i][k] * b[k][j];
    return r;
  }
  function transpose(m) {
    return [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
  }

  // ---- Stikerlar ----
  // Kubik markazlari: koordinatalar ±1. Stiker markazi = kubik markazi + normal.
  var STICKERS = [];   // {face, pos:[..], normal:[..], cubie:[..]}
  var stickerIndex = {};
  function key(p, n) { return p.join(',') + '|' + n.join(','); }

  // Har bir tomonda stikerlar tartibi: o'sha tomonga tashqaridan qaraganda,
  // chap-yuqoridan boshlab satr bo'yicha (0 1 / 2 3).
  var FACE_FRAME = {
    // [o'ngga yo'nalish, pastga yo'nalish]
    U: [[1, 0, 0], [0, 0, 1]],
    D: [[1, 0, 0], [0, 0, -1]],
    F: [[1, 0, 0], [0, -1, 0]],
    B: [[-1, 0, 0], [0, -1, 0]],
    R: [[0, 0, -1], [0, -1, 0]],
    L: [[0, 0, 1], [0, -1, 0]]
  };
  FACES.forEach(function (f) {
    var n = NORMAL[f], fr = FACE_FRAME[f];
    for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) {
      var dc = c === 0 ? -1 : 1, dr = r === 0 ? -1 : 1;
      var cub = [0, 1, 2].map(function (i) { return n[i] + fr[0][i] * dc + fr[1][i] * dr; });
      var pos = [0, 1, 2].map(function (i) { return cub[i] + n[i]; });
      stickerIndex[key(cub, n)] = STICKERS.length;
      STICKERS.push({ face: f, row: r, col: c, normal: n, cubie: cub, pos: pos });
    }
  });

  function findSticker(cub, n) { return stickerIndex[key(cub, n)]; }

  // Matritsa bilan berilgan burish uchun stiker almashtirish:
  // perm[i] = j  =>  i-stiker j-o'ringa boradi. filter(cubie) — qaysi kubiklar buriladi.
  function stickerPerm(m, filter) {
    var perm = [];
    for (var i = 0; i < 24; i++) {
      var s = STICKERS[i];
      if (filter && !filter(s.cubie)) { perm.push(i); continue; }
      perm.push(findSticker(mulMV(m, s.cubie), mulMV(m, s.normal)));
    }
    return perm;
  }
  // holat = 24 ta rang. yangi[perm[i]] = eski[i]
  function applyPerm(state, perm) {
    var r = new Array(24);
    for (var i = 0; i < 24; i++) r[perm[i]] = state[i];
    return r;
  }

  // ---- Harakatlar ----
  var MOVES = {};      // nom -> {face, quarter, perm, axis}
  FACES.forEach(function (f) {
    var n = NORMAL[f];
    [[1, ''], [2, '2'], [3, "'"]].forEach(function (q) {
      // tashqaridan qaraganda soat strelkasi bo'yicha = normal atrofida -90°
      var m = rotMatrix(n, -q[0]);
      MOVES[f + q[1]] = {
        name: f + q[1], face: f, quarter: q[0], axis: n,
        perm: stickerPerm(m, function (c) { return dot(c, n) > 0; })
      };
    });
  });
  // Butun kubikni burish: x (R kabi), y (U kabi), z (F kabi)
  var ROT_AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  var ROTATIONS = {};
  Object.keys(ROT_AXIS).forEach(function (a) {
    [[1, ''], [2, '2'], [3, "'"]].forEach(function (q) {
      var m = rotMatrix(ROT_AXIS[a], -q[0]);
      ROTATIONS[a + q[1]] = { name: a + q[1], matrix: m, perm: stickerPerm(m, null) };
    });
  });

  function parseAlg(s) {
    return s.replace(/[()\[\]]/g, ' ').trim().split(/\s+/).filter(Boolean).map(function (t) {
      return t.replace('’', "'");
    });
  }
  function invertMove(m) {
    if (m.endsWith('2')) return m;
    if (m.endsWith("'")) return m.slice(0, -1);
    return m + "'";
  }
  function invertAlg(arr) { return arr.slice().reverse().map(invertMove); }

  function applyMoves(state, moves) {
    if (typeof moves === 'string') moves = parseAlg(moves);
    moves.forEach(function (m) {
      var mv = MOVES[m] || ROTATIONS[m];
      if (!mv) throw new Error('Nomaʼlum harakat: ' + m);
      state = applyPerm(state, mv.perm);
    });
    return state;
  }

  function solvedState(scheme) {
    // scheme: {U:'col',...}
    return STICKERS.map(function (s) { return scheme[s.face]; });
  }

  // ---- Burchaklar (cubie darajasi) ----
  // Uyalar tartibi (Kociemba): URF UFL ULB UBR DFR DLF DBL DRB
  var SLOT_POS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1],
                  [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
  var SLOT_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
  // Har bir uya uchun 3 ta stiker: avval U/D, keyin soat strelkasi bo'yicha
  var SLOT_FACELETS = SLOT_POS.map(function (p) {
    var ud = [0, p[1], 0], xs = [p[0], 0, 0], zs = [0, 0, p[2]];
    var order = dot(ud, cross(xs, zs)) === -1 ? [ud, xs, zs] : [ud, zs, xs];
    return order.map(function (n) { return findSticker(p, n); });
  });

  function slotOfPos(p) {
    for (var i = 0; i < 8; i++) if (eq(SLOT_POS[i], p)) return i;
    return -1;
  }

  // Facelet harakatidan cubie harakati: to[s], d[s]
  function cubieMove(perm) {
    var to = [], d = [];
    for (var s = 0; s < 8; s++) {
      var f0 = SLOT_FACELETS[s][0];
      var dest = perm[f0];
      // dest qaysi uyaga va qaysi indeksga tushadi
      for (var t = 0; t < 8; t++) {
        var k = SLOT_FACELETS[t].indexOf(dest);
        if (k >= 0) { to[s] = t; d[s] = k; break; }
      }
    }
    return { to: to, d: d };
  }
  var CUBIE_MOVES = {};
  Object.keys(MOVES).forEach(function (m) { CUBIE_MOVES[m] = cubieMove(MOVES[m].perm); });

  function applyCubie(cs, m) {
    var mv = CUBIE_MOVES[m];
    var cp = new Array(8), co = new Array(8);
    for (var s = 0; s < 8; s++) {
      cp[mv.to[s]] = cs.cp[s];
      co[mv.to[s]] = (cs.co[s] + mv.d[s]) % 3;
    }
    return { cp: cp, co: co };
  }

  // ---- Ranglardan holatni o'qish ----
  // colors: 24 ta rang (stiker indeksi bo'yicha).
  // DBL burchagi joyida deb qabul qilinadi; rang sxemasi shu burchakdan aniqlanadi.
  function analyze(colors) {
    var counts = {};
    colors.forEach(function (c) { counts[c] = (counts[c] || 0) + 1; });
    var cols = Object.keys(counts);
    if (colors.some(function (c) { return !c; })) return { ok: false, error: 'Hamma stikerlar bo‘yalmagan.' };
    if (cols.length !== 6 || cols.some(function (c) { return counts[c] !== 4; })) {
      return { ok: false, error: 'Har bir rangdan aynan 4 ta bo‘lishi kerak. Hozir: ' +
        '<span class="notranslate">' + cols.map(function (c) { return c + '=' + counts[c]; }).join(', ') + '</span>' };
    }
    var triples = SLOT_FACELETS.map(function (fs) { return fs.map(function (i) { return colors[i]; }); });
    // qarama-qarshi ranglar: birorta burchakda birga uchramaydigan
    var together = {};
    cols.forEach(function (a) { together[a] = {}; });
    for (var i = 0; i < 8; i++) {
      var t = triples[i];
      if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2])
        return { ok: false, error: 'Bitta burchakda bir xil rang ikki marta bor (<span>' + SLOT_NAMES[i] + '</span>).' };
      for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) together[t[a]][t[b]] = true;
    }
    var opp = {};
    for (var ci = 0; ci < 6; ci++) {
      var c = cols[ci];
      var never = cols.filter(function (o) { return o !== c && !together[c][o]; });
      if (never.length !== 1) return { ok: false, error: 'Ranglar mos kelmayapti (qarama-qarshi tomonlar aniqlanmadi).' };
      opp[c] = never[0];
    }
    // DBL uyasi stikerlari: SLOT_FACELETS[6] = [D, ?, ?]
    var scheme = {};
    SLOT_FACELETS[6].forEach(function (fi) { scheme[STICKERS[fi].face] = colors[fi]; });
    scheme.U = opp[scheme.D]; scheme.R = opp[scheme.L]; scheme.F = opp[scheme.B];
    // har bir bo'lakning ranglari (yig'ilgan holatda)
    var pieceTriples = SLOT_FACELETS.map(function (fs) { return fs.map(function (fi) { return scheme[STICKERS[fi].face]; }); });
    var cp = [], co = [], used = {};
    for (var s = 0; s < 8; s++) {
      var tr = triples[s];
      var k = -1;
      for (var j = 0; j < 3; j++) if (tr[j] === scheme.U || tr[j] === scheme.D) k = j;
      if (k < 0) return { ok: false, error: 'Burchakda tepa/past rangi yo‘q.' };
      var rot = [tr[k], tr[(k + 1) % 3], tr[(k + 2) % 3]];
      var p = -1;
      for (var q = 0; q < 8; q++) {
        var pt = pieceTriples[q];
        if (pt[0] === rot[0] && pt[1] === rot[1] && pt[2] === rot[2]) { p = q; break; }
      }
      if (p < 0) return { ok: false, error: 'Bunday burchak bo‘lishi mumkin emas (ranglar tartibi xato).' };
      if (used[p]) return { ok: false, error: 'Bir xil burchak ikki marta uchradi.' };
      used[p] = true;
      cp.push(p); co.push(k);
    }
    var sum = co.reduce(function (a, b) { return a + b; }, 0);
    if (sum % 3 !== 0) return { ok: false, error: 'Bitta burchak buralgan ko‘rinadi — bunday holat bo‘lmaydi. Ranglarni tekshiring.' };
    return { ok: true, cp: cp, co: co, scheme: scheme };
  }

  // ---- Yechuvchi (IDA*) — faqat U, R, F harakatlari (DBL qimirlamaydi) ----
  var SOLVE_MOVES = ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2'];
  var FACT = [1, 1, 2, 6, 24, 120, 720, 5040];

  function permIndex(cp) { // cp ning birinchi 7 elementi (0..6 ning almashtirishi)
    var idx = 0;
    for (var i = 0; i < 7; i++) {
      var smaller = 0;
      for (var j = i + 1; j < 7; j++) if (cp[j] < cp[i]) smaller++;
      idx += smaller * FACT[6 - i];
    }
    return idx;
  }
  function oriIndex(co) { var r = 0; for (var i = 0; i < 6; i++) r = r * 3 + co[i]; return r; }

  var tables = null;
  function buildTables() {
    if (tables) return tables;
    function bfs(indexFn, size) {
      var dist = new Int8Array(size).fill(-1);
      var start = { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0] };
      var q = [start]; dist[indexFn(start)] = 0;
      for (var h = 0; h < q.length; h++) {
        var cur = q[h], dc = dist[indexFn(cur)];
        for (var m = 0; m < 9; m++) {
          var nx = applyCubie(cur, SOLVE_MOVES[m]);
          var ix = indexFn(nx);
          if (dist[ix] < 0) { dist[ix] = dc + 1; q.push(nx); }
        }
      }
      return dist;
    }
    tables = {
      perm: bfs(function (c) { return permIndex(c.cp); }, 5040),
      ori: bfs(function (c) { return oriIndex(c.co); }, 729)
    };
    return tables;
  }

  function isSolvedCubie(c) {
    for (var i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
    return true;
  }
  function sameFace(a, b) { return a && b && a[0] === b[0]; }

  // Umumiy IDA*: goal(c), h(c)
  function ida(start, goal, h, maxDepth) {
    var path = [];
    function search(c, g, bound, last) {
      var f = g + h(c);
      if (f > bound) return f;
      if (goal(c)) return true;
      var min = Infinity;
      for (var m = 0; m < 9; m++) {
        var mv = SOLVE_MOVES[m];
        if (sameFace(mv, last)) continue;
        path.push(mv);
        var r = search(applyCubie(c, mv), g + 1, bound, mv);
        if (r === true) return true;
        if (r < min) min = r;
        path.pop();
      }
      return min;
    }
    var bound = h(start);
    while (bound <= maxDepth) {
      var r = search(start, 0, bound, null);
      if (r === true) return path.slice();
      if (r === Infinity) return null;
      bound = r;
    }
    return null;
  }

  function solveOptimal(c) {
    var t = buildTables();
    return ida(c, isSolvedCubie, function (x) {
      return Math.max(t.perm[permIndex(x.cp)], t.ori[oriIndex(x.co)]);
    }, 14);
  }

  // Pastki qatlam (DFR=4, DLF=5, DRB=7 joyida; DBL=6 doim joyida)
  var LAYER = [4, 5, 7];
  function layerSolved(c) {
    for (var i = 0; i < 3; i++) { var s = LAYER[i]; if (c.cp[s] !== s || c.co[s] !== 0) return false; }
    return true;
  }
  var layerTable = null;
  function layerKey(c) {
    var k = 0;
    for (var i = 0; i < 3; i++) {
      var piece = LAYER[i], slot = c.cp.indexOf(piece);
      var sIdx = slot === 7 ? 6 : slot; // 0..6 (6-uya ishlatilmaydi)
      k = k * 21 + sIdx * 3 + c.co[slot];
    }
    return k;
  }
  function buildLayerTable() {
    if (layerTable) return layerTable;
    var dist = new Int8Array(21 * 21 * 21).fill(-1);
    var start = { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0] };
    var q = [start]; dist[layerKey(start)] = 0;
    for (var h = 0; h < q.length; h++) {
      var cur = q[h], dc = dist[layerKey(cur)];
      for (var m = 0; m < 9; m++) {
        var nx = applyCubie(cur, SOLVE_MOVES[m]);
        var ix = layerKey(nx);
        if (dist[ix] < 0) { dist[ix] = dc + 1; q.push(nx); }
      }
    }
    layerTable = dist;
    return dist;
  }
  function topOriented(c) { for (var i = 0; i < 4; i++) if (c.co[i] !== 0) return false; return true; }
  function applyCubieAlg(c, alg) { parseAlg(alg).forEach(function (m) { c = applyCubie(c, m); }); return c; }

  // Formulalar (qatlamma-qatlam usuli)
  var OLL = [
    { id: 'sune', name: 'Sune («Baliqcha»)', alg: "R U R' U R U2 R'",
      desc: 'Tepada bitta stiker to‘g‘ri (baliqcha shakli). To‘g‘ri stiker old-chapda bo‘lsin.' },
    { id: 'antisune', name: 'Anti-Sune («Teskari baliqcha»)', alg: "R U2 R' U' R U' R'",
      desc: 'Tepada bitta stiker to‘g‘ri, lekin baliqcha boshqa tomonga qaragan.' },
    { id: 'u', name: '«Faralar» (U)', alg: "F R U R' U' F'",
      desc: 'Tepada ikkita qo‘shni stiker to‘g‘ri, oldda ikki stiker tepa rangida (faralar).' },
    { id: 't', name: '«T» shakli', alg: "R U R' U' R' F R F'",
      desc: 'Tepada ikkita qo‘shni stiker to‘g‘ri, tepa rangi chap tomonda.' },
    { id: 'l', name: '«Kamalak» (L / diagonal)', alg: "F R' F' R U R U' R'",
      desc: 'Tepada ikkita stiker diagonal holatda to‘g‘ri.' },
    { id: 'pi', name: '«Pi» shakli', alg: "F R U R' U' R U R' U' F'",
      desc: 'Tepada birorta ham stiker to‘g‘ri emas, chapda ikkita faralar.' },
    { id: 'h', name: '«H» shakli', alg: "F R U R' U' R U R' U' R U R' U' F'",
      desc: 'Tepada birorta ham stiker to‘g‘ri emas, oldda va orqada faralar.' }
  ];
  var PLL = [
    { id: 'adj', name: 'Qo‘shni almashtirish (T-perm)', alg: "R U R' U' R' F R2 U' R' U' R U R' F'",
      desc: 'Bir tomonda «faralar» (bir xil rangli juftlik) bor. Faralarni chapga qo‘ying.' },
    { id: 'diag', name: 'Diagonal almashtirish (Y-perm)', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
      desc: 'Hech qaysi tomonda faralar yo‘q — ikki burchak diagonal bo‘yicha almashadi.' }
  ];
  var AUF = ['', 'U', 'U2', "U'"];

  // Qatlamma-qatlam yechim: [{stage, title, moves, alg, aufBefore, aufAfter}]
  function solveBeginner(c) {
    var steps = [];
    if (isSolvedCubie(c)) return steps;
    // 1) pastki qatlam
    var lt = buildLayerTable();
    var p1 = ida(c, layerSolved, function (x) { return lt[layerKey(x)]; }, 12) || [];
    p1.forEach(function (m) { c = applyCubie(c, m); });
    steps.push({ stage: 1, moves: p1 });
    // 2) OLL
    var oll = null;
    if (!topOriented(c)) {
      outer: for (var a = 0; a < 4; a++) for (var i = 0; i < OLL.length; i++) {
        var pre = AUF[a];
        var t = applyCubieAlg(c, pre + ' ' + OLL[i].alg);
        if (topOriented(t) && layerSolved(t)) { oll = { pre: pre, f: OLL[i] }; c = t; break outer; }
      }
    }
    steps.push({ stage: 2, oll: oll });
    // 3) PLL
    var pll = null;
    if (!isSolvedCubie(c)) {
      var cands = [null].concat(PLL);
      outer2: for (var j = 0; j < cands.length; j++) for (var b = 0; b < 4; b++) for (var e = 0; e < 4; e++) {
        if (!cands[j] && b > 0) continue;
        var seq = AUF[b] + ' ' + (cands[j] ? cands[j].alg : '') + ' ' + AUF[e];
        var t2 = applyCubieAlg(c, seq);
        if (isSolvedCubie(t2)) { pll = { pre: AUF[b], f: cands[j], post: AUF[e] }; c = t2; break outer2; }
      }
    }
    steps.push({ stage: 3, pll: pll });
    return steps;
  }

  function randomScramble(n) {
    var res = [], last = null;
    while (res.length < (n || 11)) {
      var m = SOLVE_MOVES[Math.floor(Math.random() * 9)];
      if (sameFace(m, last)) continue;
      res.push(m); last = m;
    }
    return res;
  }

  root.Cube = {
    FACES: FACES, NORMAL: NORMAL, STICKERS: STICKERS, MOVES: MOVES, ROTATIONS: ROTATIONS,
    SLOT_FACELETS: SLOT_FACELETS, SLOT_POS: SLOT_POS,
    rotMatrix: rotMatrix, mulMV: mulMV, mulMM: mulMM, transpose: transpose, findSticker: findSticker,
    stickerPerm: stickerPerm, applyPerm: applyPerm,
    parseAlg: parseAlg, invertAlg: invertAlg, applyMoves: applyMoves, solvedState: solvedState,
    analyze: analyze, applyCubie: applyCubie, applyCubieAlg: applyCubieAlg,
    solveOptimal: solveOptimal, solveBeginner: solveBeginner, isSolvedCubie: isSolvedCubie,
    OLL: OLL, PLL: PLL, randomScramble: randomScramble, slotOfPos: slotOfPos
  };
})(typeof window !== 'undefined' ? window : module.exports);
