/* 7x7 bo'limi: har bir tomonni alohida rasmga olish, yechim va bosqichma-bosqich o'rgatish */
(function () {
  'use strict';
  var N = window.CUBE_N || 7;
  var cube = NxN.Cube.forSize(N);
  var D = window.CubeDetect;
  var PAL = NxNRender.PALETTE;
  var NAMES = { W: 'oq', Y: 'sariq', R: 'qizil', O: 'to‘q sariq', G: 'yashil', B: 'ko‘k' };
  var COLORS = ['W', 'Y', 'R', 'O', 'G', 'B'];
  var PER = N * N;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- 6 ta tomon (suratga olish tartibida) ----------
  // Rasmdagi katak (qator, ustun) = nxn.js dagi stiker (face, row, col) — FACE_FRAME bilan bir xil.
  // Toq kubikda markazlar qimirlamaydi: tomonlar markaz rangi bilan ataladi (standart ranglar: oq tepada, yashil oldda, qizil o'ngda).
  var SIDES = [
    { f: 'F', c: 'G', name: 'Yashil markazli tomon', up: 'rasm tepasida — oq markazli tomon',
      tip: '<b>Oq</b> markaz tepada, <b>yashil</b> markaz sizga qarab tursin.' },
    { f: 'R', c: 'R', name: 'Qizil markazli tomon', up: 'rasm tepasida — oq markazli tomon',
      tip: 'Kubikni chapga 90° buring: <b>oq</b> markaz tepada, <b>qizil</b> markaz sizga qarab tursin.' },
    { f: 'B', c: 'B', name: 'Ko‘k markazli tomon', up: 'rasm tepasida — oq markazli tomon',
      tip: 'Yana chapga 90° buring: <b>oq</b> markaz tepada, <b>ko‘k</b> markaz sizga qarab tursin.' },
    { f: 'L', c: 'O', name: 'To‘q sariq markazli tomon', up: 'rasm tepasida — oq markazli tomon',
      tip: 'Yana chapga 90° buring: <b>oq</b> markaz tepada, <b>to‘q sariq</b> markaz sizga qarab tursin.' },
    { f: 'U', c: 'W', name: 'Oq markazli tomon', up: 'rasm pastida — yashil markazli tomon',
      tip: '<b>Oq</b> markazni o‘zingizga qarating, <b>yashil</b> markazli tomon rasmning <b>pastida</b> bo‘lsin.' },
    { f: 'D', c: 'Y', name: 'Sariq markazli tomon', up: 'rasm tepasida — yashil markazli tomon',
      tip: '<b>Sariq</b> markazni o‘zingizga qarating, <b>yashil</b> markazli tomon rasmning <b>tepasida</b> bo‘lsin.' }
  ];
  // Juft kubikda qo'zg'almas markaz yo'q: tomonlar joyi bilan ataladi (old, o'ng, ...)
  if (N % 2 === 0) SIDES = [
    { f: 'F', c: null, name: 'Old tomon', up: 'rasm tepasida — tepa tomon',
      tip: 'Kubikni istalgan tomoni bilan ushlang — bu <b>old</b> tomon. Shu holatni eslab qoling: tepa tomon tepada tursin.' },
    { f: 'R', c: null, name: 'O‘ng tomon', up: 'rasm tepasida — tepa tomon',
      tip: 'Kubikni chapga 90° buring (tepa tomoni tepada qoladi): endi <b>o‘ng</b> tomon sizga qarab tursin.' },
    { f: 'B', c: null, name: 'Orqa tomon', up: 'rasm tepasida — tepa tomon',
      tip: 'Yana chapga 90° buring: <b>orqa</b> tomon sizga qarab tursin.' },
    { f: 'L', c: null, name: 'Chap tomon', up: 'rasm tepasida — tepa tomon',
      tip: 'Yana chapga 90° buring: <b>chap</b> tomon sizga qarab tursin.' },
    { f: 'U', c: null, name: 'Tepa tomon', up: 'rasm pastida — old tomon',
      tip: 'Kubikni yana chapga 90° burib, old tomonni qaytaring, so‘ng <b>tepa</b> tomonni o‘zingizga qarating: <b>old</b> tomon rasmning <b>pastida</b> bo‘lsin.' },
    { f: 'D', c: null, name: 'Past tomon', up: 'rasm tepasida — old tomon',
      tip: '<b>Past</b> tomonni o‘zingizga qarating: <b>old</b> tomon rasmning <b>tepasida</b> bo‘lsin.' }
  ];
  var FACE_IDX = {}; // f -> [stiker indekslari, qator bo'yicha]
  SIDES.forEach(function (s) {
    FACE_IDX[s.f] = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      FACE_IDX[s.f].push(cube.stickers.findIndex(function (x) { return x.face === s.f && x.row === r && x.col === c; }));
    }
  });
  var faces = SIDES.map(function () { return { colors: new Array(PER).fill(null), photo: null }; });
  var brush = 'W';
  function rotIdx(k) { var r = Math.floor(k / N), c = k % N; return (N - 1 - c) * N + r; } // soat strelkasi bo'yicha: yangi[k] = eski[rotIdx(k)]
  function rotArr(a) { return a.map(function (_, k) { return a[rotIdx(k)]; }); }

  // ---------- Kataklar (tekis 7x7) ----------
  function buildCards() {
    var box = $('#faces');
    SIDES.forEach(function (s, i) {
      var d = document.createElement('div');
      d.className = 'view face-card'; d.id = 'face' + i;
      d.innerHTML = '<div class="view-head"><h3><span class="dot" style="background:' + (s.c ? PAL[s.c] : '#8a90a0') + '"></span>' + (i + 1) + '. ' + s.name + '</h3><span class="count">0 / ' + PER + '</span></div>' +
        '<p class="small face-tip">' + s.tip + '</p>' +
        '<div class="src-btns"><button class="btn primary cam-btn">📷 Kamera</button><label class="upload btn">🖼 Rasm<input type="file" accept="image/*"></label>' +
        '<button class="btn rot-btn" title="Rasm yon tomonga burilib qolgan bo‘lsa">⟳ Burish</button></div>' +
        '<div class="photo-box"><canvas class="photo"></canvas><p class="photo-tip det-status"></p></div><p class="center-warn"></p>' +
        '<div class="grid-wrap"><div class="up-label">⬆ ' + s.up + '</div><svg class="grid7" viewBox="0 0 ' + N + ' ' + N + '"></svg></div>';
      box.appendChild(d);
      var svg = $('svg', d), NS = 'http://www.w3.org/2000/svg';
      for (var k = 0; k < PER; k++) {
        var rc = document.createElementNS(NS, 'rect');
        rc.setAttribute('x', k % N + 0.05); rc.setAttribute('y', Math.floor(k / N) + 0.05);
        rc.setAttribute('width', 0.9); rc.setAttribute('height', 0.9); rc.setAttribute('rx', 0.12);
        rc.setAttribute('class', 'st'); rc.dataset.k = k;
        (function (k) { rc.addEventListener('click', function () { faces[i].colors[k] = brush; refreshFace(i); }); })(k);
        svg.appendChild(rc);
      }
      $('.cam-btn', d).addEventListener('click', function () { openCamera(i); });
      $('.rot-btn', d).addEventListener('click', function () { rotateFace(i); });
      setupUpload(i); setupHandles(i);
      refreshFace(i);
    });
  }
  function refreshFace(i) {
    var f = faces[i];
    $$('#face' + i + ' svg rect.st').forEach(function (p) {
      var c = f.colors[+p.dataset.k];
      p.setAttribute('fill', c ? PAL[c] : '#3a3a44');
    });
    $('#face' + i + ' .count').textContent = f.colors.filter(Boolean).length + ' / ' + PER;
    $('#face' + i).classList.toggle('filled', f.colors.every(Boolean));
    var mc = f.colors[(PER - 1) / 2], cw = $('#face' + i + ' .center-warn');
    cw.innerHTML = SIDES[i].c && mc && mc !== SIDES[i].c ? '⚠️ Markaz <b>' + NAMES[mc] + '</b> ko‘rinyapti — bu kartochka <b>' + NAMES[SIDES[i].c] + '</b> markazli tomon uchun. Boshqa tomonni olgan bo‘lsangiz, qayta oling.' : '';
    if (f.photo) drawOverlay(i);
  }
  function rotateFace(i) {
    var f = faces[i];
    f.colors = rotArr(f.colors);
    if (f.photo) {
      var q = f.photo.quad; f.photo.quad = [q[3], q[0], q[1], q[2]];
      resample(i);
    }
    refreshFace(i);
  }
  function buildPalette() {
    var box = $('#palette');
    COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'swatch'; b.style.background = PAL[c]; b.title = NAMES[c]; b.dataset.c = c;
      b.innerHTML = '<span>' + NAMES[c] + '</span>';
      b.addEventListener('click', function () { brush = c; refreshPalette(); });
      box.appendChild(b);
    });
    refreshPalette();
  }
  function refreshPalette() { $$('#palette .swatch').forEach(function (b) { b.classList.toggle('on', b.dataset.c === brush); }); }

  // ---------- Rasm, kamera, burchak nuqtalari ----------
  var DET_W = 640;
  var drag = null;
  var HANDLE_TIP = 'Shtrix to‘r tomon chetlariga to‘g‘ri tushmasa, 4 ta ko‘k burchak nuqtasini surib to‘g‘rilang — ranglar o‘zi qayta aniqlanadi.';
  // 7x7 kubikda (ko'p uchraydigan modelda) chetki bo'laklar ichki 5x5 dan ~1.6 marta keng
  var EDGE_W = N === 7 ? 1.6 : 1, CUTS = (function () {
    var w = [], tot = 0, acc = 0, out = [0];
    for (var i = 0; i < N; i++) { w.push(i === 0 || i === N - 1 ? EDGE_W : 1); tot += w[i]; }
    w.forEach(function (x) { acc += x; out.push(acc / tot); });
    return out;
  })();
  function mid(i) { return (CUTS[i] + CUTS[i + 1]) / 2; }
  function guideQuad(w, h) {
    var m = Math.min(w, h) * 0.72, x0 = (w - m) / 2, y0 = (h - m) / 2;
    return [[x0, y0], [x0 + m, y0], [x0 + m, y0 + m], [x0, y0 + m]]; // TL, TR, BR, BL
  }
  function quadPt(q, u, v) {
    var t = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u];
    var b = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u];
    return [t[0] + (b[0] - t[0]) * v, t[1] + (b[1] - t[1]) * v];
  }
  function samplePoints(q) {
    var pts = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) pts.push(quadPt(q, mid(c), mid(r)));
    return pts;
  }
  function sampleQuad(img, q) {
    var pts = samplePoints(q);
    var side = (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1])) / 2;
    var r = Math.max(1, Math.round(side * (CUTS[2] - CUTS[1]) * 0.2));
    return { points: pts, rgbs: pts.map(function (p) { return D.sampleColor(img, p, r); }) };
  }
  function recolor() {
    var have = faces.map(function (f, i) { return f.photo ? i : -1; }).filter(function (i) { return i >= 0; });
    if (have.length === 6) {
      var all = D.classify([].concat.apply([], faces.map(function (f) { return f.photo.rgbs; })), PER);
      faces.forEach(function (f, i) { f.colors = all.slice(i * PER, (i + 1) * PER); });
    } else {
      have.forEach(function (i) { faces[i].colors = D.classify(faces[i].photo.rgbs); });
    }
    have.forEach(refreshFace);
  }
  function resample(i) {
    var ph = faces[i].photo, s = sampleQuad(ph.img, ph.quad);
    ph.points = s.points; ph.rgbs = s.rgbs;
  }
  function drawGrid(ctx, q, k, lw) {
    ctx.save(); ctx.lineCap = 'round';
    [['rgba(0,0,0,0.45)', lw + 2], ['rgba(255,255,255,0.95)', lw]].forEach(function (st) {
      ctx.strokeStyle = st[0]; ctx.lineWidth = st[1];
      for (var i = 0; i <= N; i++) {
        var t = CUTS[i], thin = i > 0 && i < N;
        ctx.setLineDash(thin ? [lw * 2, lw * 2.5] : [lw * 4, lw * 3]);
        ctx.globalAlpha = thin ? 0.7 : 1;
        [[quadPt(q, t, 0), quadPt(q, t, 1)], [quadPt(q, 0, t), quadPt(q, 1, t)]].forEach(function (l) {
          ctx.beginPath(); ctx.moveTo(l[0][0] * k, l[0][1] * k); ctx.lineTo(l[1][0] * k, l[1][1] * k); ctx.stroke();
        });
      }
    });
    ctx.restore();
  }
  function drawOverlay(i) {
    var ph = faces[i].photo, canvas = $('#face' + i + ' canvas.photo'), ctx = canvas.getContext('2d');
    var k = canvas.width / ph.img.w;
    ctx.drawImage(ph.bitmap, 0, 0, canvas.width, canvas.height);
    drawGrid(ctx, ph.quad, k, Math.max(1.5, canvas.width / 400));
    var r = Math.max(3, canvas.width / 110);
    ph.points.forEach(function (p, j) {
      var c = faces[i].colors[j];
      ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, r, 0, Math.PI * 2);
      ctx.fillStyle = c ? PAL[c] : '#888'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.stroke();
    });
    var hr = Math.max(8, canvas.width / 50);
    ph.quad.forEach(function (q, j) {
      ctx.beginPath(); ctx.arc(q[0] * k, q[1] * k, hr, 0, Math.PI * 2);
      ctx.fillStyle = drag && drag.i === i && drag.j === j ? '#ffd60a' : 'rgba(30,144,255,0.9)';
      ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    });
  }
  function setupHandles(i) {
    var canvas = $('#face' + i + ' canvas.photo');
    function toImg(e) {
      var r = canvas.getBoundingClientRect(), ph = faces[i].photo;
      return [(e.clientX - r.left) / r.width * ph.img.w, (e.clientY - r.top) / r.height * ph.img.h];
    }
    canvas.addEventListener('pointerdown', function (e) {
      var ph = faces[i].photo; if (!ph) return;
      var p = toImg(e), best = -1, bd = Infinity;
      ph.quad.forEach(function (q, j) { var d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = j; } });
      if (bd > ph.img.w * 0.14) return;
      drag = { i: i, j: best }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); drawOverlay(i);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || drag.i !== i) return;
      var ph = faces[i].photo, p = toImg(e);
      ph.quad[drag.j] = [Math.max(0, Math.min(ph.img.w, p[0])), Math.max(0, Math.min(ph.img.h, p[1]))];
      resample(i); drawOverlay(i);
    });
    function end() { if (!drag || drag.i !== i) return; drag = null; recolor(); refreshFace(i); }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }
  function makeBitmap(src, sw, sh) {
    var dw = Math.min(900, sw), bmp = document.createElement('canvas');
    bmp.width = dw; bmp.height = Math.round(sh * dw / sw);
    bmp.getContext('2d').drawImage(src, 0, 0, bmp.width, bmp.height);
    return bmp;
  }
  function showPhoto(i, ph, status) {
    var box = $('#face' + i), canvas = $('canvas.photo', box);
    canvas.width = ph.bitmap.width; canvas.height = ph.bitmap.height;
    faces[i].photo = ph; box.classList.add('has-photo');
    resample(i); recolor(); refreshFace(i);
    $('.det-status', box).textContent = status;
  }
  function setupUpload(i) {
    var box = $('#face' + i), input = $('input[type=file]', box);
    input.addEventListener('change', function () {
      var f = input.files && input.files[0]; if (!f) return;
      var img = new Image();
      img.onload = function () {
        var w = DET_W, h = Math.round(img.height * DET_W / img.width);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
        var ph = { img: { w: w, h: h, data: cx.getImageData(0, 0, w, h).data }, bitmap: makeBitmap(img, img.width, img.height), quad: guideQuad(w, h), points: [], rgbs: [] };
        URL.revokeObjectURL(img.src);
        showPhoto(i, ph, HANDLE_TIP);
      };
      img.src = URL.createObjectURL(f);
    });
  }
  var cam = { i: 0, stream: null, raf: 0, quad: null, live: null, last: 0 };
  function openCamera(i) {
    cam.i = i;
    var s = SIDES[i];
    $('#cam-tip').innerHTML = '<b>' + (i + 1) + '. ' + s.name + '</b> (' + s.up + '). ' + s.tip + ' Tomonni shtrix to‘r ichiga to‘liq joylang.';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camFallback(i); return; }
    var video = $('#cam-video');
    (window.UI ? UI.getCamera : navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices))({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then(function (stream) { cam.stream = stream; if (window.UI) UI.torch(stream); video.srcObject = stream; return video.play(); })
      .then(function () { $('#cam').hidden = false; document.body.classList.add('no-scroll'); cam.quad = null; cam.live = null; cam.raf = requestAnimationFrame(camFrame); })
      .catch(function () { closeCamera(); camFallback(i); });
  }
  function camFallback(i) {
    $('#face' + i).classList.add('has-photo');
    $('#face' + i + ' .det-status').textContent = 'Kamera ochilmadi (brauzer ruxsat bermadi). Rasm yuklash orqali davom eting.';
    $('#face' + i + ' input[type=file]').click();
  }
  function camFrame(ts) {
    var video = $('#cam-video'), canvas = $('#cam-canvas'), w = video.videoWidth, h = video.videoHeight;
    if (w && h) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; cam.quad = null; }
      if (!cam.quad) cam.quad = guideQuad(w, h);
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, w, h);
      if (!cam.live || ts - cam.last > 300) {
        cam.last = ts;
        var s = sampleQuad({ w: w, h: h, data: ctx.getImageData(0, 0, w, h).data }, cam.quad);
        cam.live = { points: s.points, colors: D.classify(s.rgbs) };
      }
      drawGrid(ctx, cam.quad, 1, Math.max(2, w / 300));
      var r = Math.max(4, w / 90);
      cam.live.points.forEach(function (p, j) {
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
        ctx.fillStyle = PAL[cam.live.colors[j]]; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.stroke();
      });
    }
    cam.raf = requestAnimationFrame(camFrame);
  }
  function capture() {
    var video = $('#cam-video'), w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(video, 0, 0, w, h);
    var ph = { img: { w: w, h: h, data: cx.getImageData(0, 0, w, h).data }, bitmap: makeBitmap(c, w, h), quad: guideQuad(w, h), points: [], rgbs: [] };
    var i = cam.i;
    closeCamera();
    showPhoto(i, ph, HANDLE_TIP);
    var nextI = faces.findIndex(function (f) { return !f.photo; });
    if (nextI >= 0) $('#face' + nextI).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function closeCamera() {
    cancelAnimationFrame(cam.raf);
    if (cam.stream) cam.stream.getTracks().forEach(function (t) { t.stop(); });
    cam.stream = null; cam.live = null; $('#cam-video').srcObject = null;
    $('#cam').hidden = true; document.body.classList.remove('no-scroll');
  }

  // ---------- Holat ----------
  function stateFrom(arrs) {
    var st = new Array(cube.size).fill(null);
    SIDES.forEach(function (s, i) { FACE_IDX[s.f].forEach(function (si, k) { st[si] = arrs[i][k]; }); });
    return st;
  }
  // Ranglar to'g'ri, lekin ba'zi tomon(lar) burilgan holda olingan bo'lsa — to'g'ri burilishni topadi.
  function findState() {
    var base = faces.map(function (f) { return f.colors; });
    var first = cube.validate(stateFrom(base));
    if (!first) return { state: stateFrom(base), rot: [0, 0, 0, 0, 0, 0] };
    if (base.some(function (a) { return a.some(function (x) { return !x; }); }) || /^Har bir rangdan/.test(first)) return { error: first };
    var rots = base.map(function (a) { var r = [a]; for (var k = 1; k < 4; k++) r.push(rotArr(r[k - 1])); return r; });
    for (var code = 1; code < 4096; code++) {
      var rot = [0, 1, 2, 3, 4, 5].map(function (j) { return (code >> (2 * j)) & 3; });
      var st = stateFrom(rot.map(function (r, j) { return rots[j][r]; }));
      if (!cube.validate(st)) return { state: st, rot: rot };
    }
    return { error: first + '<br>Har bir tomon ko‘rsatilgan yo‘nalishda olinganini tekshiring.' };
  }
  function fillFaces(state) {
    SIDES.forEach(function (s, i) { faces[i].colors = FACE_IDX[s.f].map(function (si) { return state[si]; }); refreshFace(i); });
  }
  var SCHEME = { U: 'W', F: 'G', R: 'R', D: 'Y', B: 'B', L: 'O' };

  // ---------- Yechim va pleyer ----------
  var STAGES = UI.bigStages(N);
  var player = null, demo = null, plan = null, pos = 0, playing = false;

  function fmtMoves(arr) { return arr.map(function (m) { return cube.fmt(m); }).join(' '); }
  function moveText(m) {
    var t = cube.fmt(m), mm = /^(\d*)(?:-(\d+))?([URFDLB])(w?)(.*)$/.exec(t);
    mm = [mm[0], mm[1], mm[3], mm[4], mm[5], mm[2]];
    var face = { U: 'Tepa', R: 'O‘ng', F: 'Old', D: 'Past', L: 'Chap', B: 'Orqa' }[mm[2]];
    var layer = mm[3] ? ((mm[1] || 2) + ' ta qatlamni birga') : mm[5] ? face.toLowerCase() + ' tomondan ' + mm[1] + '- va ' + mm[5] + '-qatlamlarni birga' : (mm[1] ? face.toLowerCase() + ' tomondan ' + mm[1] + '-qatlamni' : face.toLowerCase() + ' tomonni');
    var how = mm[4] === '2' ? 'ikki marta (180°)' : mm[4] === "'" ? 'soat strelkasiga qarshi' : 'soat strelkasi bo‘yicha';
    if (mm[3]) layer = face.toLowerCase() + ' tomondan ' + layer;
    var col = plan && N % 2 ? NAMES[plan.scheme[mm[2]]] + ' markazli ' : '';
    return '<b>' + t + '</b> — ' + layer.charAt(0).toUpperCase() + layer.slice(1) + ' ' + how + ' buring <span class="muted">(' + col + face.toLowerCase() + ' tomonga qarab turib)</span>';
  }

  function prepState() {
    var fs = findState();
    if (fs.error) return { error: fs.error };
    var state = fs.state;
    var rotated = SIDES.filter(function (sd, i) { return fs.rot[i]; }).map(function (sd) { return sd.name; });
    if (fs.rot.some(Boolean)) {
      fs.rot.forEach(function (r, i) { if (r) faces[i].colors = rotArr4(faces[i].colors, r); refreshFace(i); });
    }
    return { state: state, rotated: rotated };
  }
  function buildPlan(state, rotated, r) {
    if (r.error) return { error: r.error };
    if (!r.solved) return { error: 'Yechim topilmadi — ranglarni tekshiring.' };
    var items = [], blocks = [], stages = [];
    r.stages.forEach(function (st) {
      if (!st.blocks.length) return;
      var sInfo = { id: st.id, from: items.length, blockFrom: blocks.length };
      st.blocks.forEach(function (b) {
        var setup = b.setup || [], comm = b.comm ? b.comm.moves : null;
        var bi = blocks.length;
        blocks.push({ stage: stages.length, from: items.length, setup: setup, comm: comm, alg: b.comm ? b.comm.alg : null });
        b.moves.forEach(function (m, j) {
          var part = !comm ? 'p' : (j < setup.length ? 's' : j < setup.length + comm.length ? 'c' : 'u');
          items.push({ move: m, stage: stages.length, block: bi, part: part });
        });
        blocks[bi].to = items.length;
      });
      sInfo.to = items.length; sInfo.blockTo = blocks.length;
      stages.push(sInfo);
    });
    return { rotated: rotated, start: state, items: items, blocks: blocks, stages: stages, scheme: r.scheme };
  }
  function rotArr4(a, r) { for (var k = 0; k < r; k++) a = rotArr(a); return a; }
  function stateAt(i) {
    var st = plan.start;
    for (var k = 0; k < i; k++) st = cube.apply(st, plan.items[k].move);
    return st;
  }
  function renderPlan() {
    var list = $('#steps');
    list.innerHTML = '';
    if (!plan.items.length) { list.innerHTML = '<div class="done-msg">🎉 Kubik allaqachon yig‘ilgan!</div>'; }
    plan.stages.forEach(function (st, si) {
      var info = STAGES[st.id], d = document.createElement('div');
      d.className = 'stage'; d.dataset.si = si;
      d.innerHTML = '<h4>' + info.title + '</h4><p>' + info.text + '</p><p class="muted small">' +
        (st.blockTo - st.blockFrom) + ' ta blok · ' + (st.to - st.from) + ' ta harakat · <a href="#" class="jump">shu bosqichga o‘tish</a></p>';
      $('.jump', d).addEventListener('click', function (e) { e.preventDefault(); jump(st.from); });
      list.appendChild(d);
    });
    updatePlayer();
  }
  function updatePlayer() {
    if (!plan) return;
    var n = plan.items.length;
    $('#progress').textContent = pos + ' / ' + n;
    $('#bar').style.width = (n ? pos / n * 100 : 100) + '%';
    var cur = plan.items[pos];
    $$('#steps .stage').forEach(function (d) {
      var si = +d.dataset.si, st = plan.stages[si];
      d.classList.toggle('cur', cur ? cur.stage === si : false);
      d.classList.toggle('done', pos >= st.to);
    });
    var blk = $('#block');
    if (cur) {
      var b = plan.blocks[cur.block], st = plan.stages[cur.stage];
      var html = '<div class="muted small">' + STAGES[st.id].title + ' · blok ' + (cur.block - st.blockFrom + 1) + ' / ' + (st.blockTo - st.blockFrom) + '</div><div class="chips">';
      for (var i = b.from; i < b.to; i++) {
        var it = plan.items[i];
        html += '<button class="chip part-' + it.part + (i < pos ? ' done' : '') + (i === pos ? ' cur' : '') + '" data-i="' + i + '">' + cube.fmt(it.move) + '</button>';
      }
      html += '</div>';
      if (b.comm) html += '<div class="legend small">' + (b.setup.length ? '<span class="lg s">sozlash</span>' : '') + '<span class="lg c">formula ' + b.alg + '</span>' + (b.setup.length ? '<span class="lg u">qaytarish</span>' : '') + '</div>';
      blk.innerHTML = html;
      $$('.chip', blk).forEach(function (c) { c.addEventListener('click', function () { jump(+c.dataset.i); }); });
      $('#now').innerHTML = '<span class="step-n">' + (pos + 1) + '-harakat:</span> ' + moveText(cur.move);
      player.arrow = cur.move;
    } else {
      blk.innerHTML = '';
      $('#now').innerHTML = n ? '🎉 <b>Tabriklaymiz! Kubik yig‘ildi.</b>' : '🎉 Kubik yig‘ilgan.';
      player.arrow = null;
    }
    player.draw();
    $('#btn-play').textContent = playing ? '⏸ Pauza' : '▶ Avtomatik';
  }
  function next(cb) {
    if (!plan || pos >= plan.items.length || player.busy()) { if (cb) cb(false); return; }
    var m = plan.items[pos].move; player.arrow = null;
    player.animate(m, function () { pos++; updatePlayer(); if (cb) cb(true); });
  }
  function prev() {
    if (!plan || pos <= 0 || player.busy()) return;
    var m = cube.invert(plan.items[pos - 1].move); player.arrow = null;
    player.animate(m, function () { pos--; updatePlayer(); });
  }
  function jump(i) {
    if (player.busy()) return;
    playing = false; pos = Math.max(0, Math.min(plan.items.length, i));
    player.setState(stateAt(pos)); updatePlayer();
  }
  function togglePlay() {
    if (!plan) return;
    if (pos >= plan.items.length) jump(0);
    playing = !playing; updatePlayer();
    (function loop() {
      if (!playing) return;
      next(function (ok) { if (!ok) { playing = false; updatePlayer(); return; } setTimeout(loop, 500); });
    })();
  }
  var worker = null, reqId = 0;
  function solveInline(state) {
    if (!cube._k) { window.Cube.initSolver(); cube._k = 1; }
    try {
      return cube.solveFast(state, {
        solve3: function (f) { return window.Cube.fromString(f).solve(); },
        info3: function (f) { var k = window.Cube.fromString(f); return { eo: k.eo, ep: k.ep, cp: k.cp }; }
      });
    } catch (e) { return { error: String(e && e.message || e) }; }
  }
  function runSolver(state, cb) {
    if (!worker && window.Worker && location.protocol !== 'file:') {
      try { worker = new Worker('solver7.js?v=15'); } catch (e) { worker = false; }
    }
    if (!worker) { setTimeout(function () { cb(solveInline(state)); }, 60); return; }
    var id = ++reqId;
    worker.onmessage = function (e) {
      if (e.data.id !== id) return;
      if (e.data.error) { cb({ error: e.data.error }); return; }
      cb(e.data.result);
    };
    worker.onerror = function () { worker = false; cb(solveInline(state)); };
    worker.postMessage({ id: id, state: state, n: N });
  }
  function solve() {
    var err = $('#error'), btn = $('#btn-solve');
    err.textContent = '';
    var ps = prepState();
    if (ps.error) { err.innerHTML = '⚠️ ' + ps.error; return; }
    btn.disabled = true; err.innerHTML = '<span class="muted">⏳ Yechim hisoblanmoqda… (' + (N >= 8 ? '10–60 soniya' : '5–20 soniya') + ', birinchi marta biroz uzoqroq)</span>';
    runSolver(ps.state, function (r) {
      btn.disabled = false; err.textContent = '';
      solveNow(buildPlan(ps.state, ps.rotated, r));
    });
  }
  function solveNow(p) {
    var err = $('#error');
    if (p.error) { err.innerHTML = '⚠️ ' + p.error; return; }
    plan = p; pos = 0; playing = false;
    $('#result').hidden = false; if (window.UI) UI.show('result');
    player.resize(); player.setState(plan.start); renderPlan();
    $('#hold').innerHTML = (N % 2 ? 'Kubikni shunday ushlang: tepada <b>' + NAMES[plan.scheme.U] + '</b> markaz, sizga qaragan tomonda <b>' +
      NAMES[plan.scheme.F] + '</b>, o‘ngda <b>' + NAMES[plan.scheme.R] + '</b>.' : 'Kubikni <b>1-rasmga olgandagidek</b> ushlang: old tomon sizga qarab, tepa tomon tepada.') + ' Butun yechim davomida kubikni aylantirmang — faqat qatlamlarni buring. Jami ' +
      plan.items.length + ' ta harakat.' +
      (plan.rotated.length ? '<br><span class="muted">Eslatma: ' + plan.rotated.join(', ') + ' rasmi yon tomonga burilgan ekan — avtomatik to‘g‘rilandi.</span>' : '');
    
  }

  // ---------- Formulalar ----------
  var LEARN = N !== 7 ? UI.bigLearn(N) : [
    ['Belgilar (yozuv)', [
      { name: 'R — o‘ng tomon', alg: 'R', desc: 'Faqat eng chetki qatlam. R\' — teskari, R2 — ikki marta.' },
      { name: '2R — o‘ngdan 2-qatlam', alg: '2R', desc: 'Faqat bitta ichki qatlam buriladi. 3R — 3-qatlam, 4R — o‘rta qatlam.' },
      { name: '2-3R — 2- va 3-qatlam birga', alg: '2-3R', desc: 'Chetki qatlamsiz, ichki 2 ta qatlam birga buriladi. Markazlarni tez yig‘ishda ishlatiladi.' },
      { name: 'Rw — 2 qatlam birga', alg: 'Rw', desc: 'Chetki va 2-qatlam birga. 3Rw — chetdan 3 ta qatlam birga.' },
      { name: '3Rw — 3 qatlam birga', alg: '3Rw', desc: 'Markazlarni yig‘ishda ko‘p ishlatiladi.' }
    ]],
    ['1-bosqich: markazlar', [
      { name: 'Markaz kommutatori', alg: "R 2U R' 2D' R 2U' R' 2D", desc: '3 ta markaz bo‘lagini almashtiradi, boshqa markazlarga tegmaydi. Ko‘rinishi: [A, B] = A B A\' B\'.' },
      { name: 'Markaz qatorini ko‘chirish', alg: "3Rw U2 3Rw'", desc: 'Odamlar usuli: bir qator markazni tepaga olib chiqib, joyiga qaytarish.' }
    ]],
    ['2–3-bosqich: qirralar', [
      { name: 'O‘rta qirralar 3-sikli (U-perm)', alg: "R U' R U R U R U' R' U' R2", desc: 'Tepadagi 3 ta qirrani almashtiradi. Markazlarni buzmaydi.' },
      { name: 'Wing kommutatori', alg: "R U R' 2U R U' R' 2U'", desc: '3 ta qirra bo‘lagini (wing) almashtiradi.' },
      { name: 'Qirrani juftlash', alg: "2U' R U R' F R' F' R 2U", desc: 'Odamlar usuli: ikki bo‘lakni bir qatorga keltirib, ichki qatlam bilan birlashtirish.' },
      { name: 'Paritet: bitta qirrani aylantirish', alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: 'Oxirgi qirrada ikki bo‘lak teskari qolsa (OLL paritet). 3-qatlam uchun 2R/2L o‘rniga 3R/3L.' }
    ]],
    ['4-bosqich: burchaklar (3×3 kabi)', [
      { name: 'Burchak 3-sikli', alg: "R U R' D R U' R' D'", desc: '3 ta burchakni almashtiradi, qolganlarga tegmaydi.' },
      { name: 'Sune', alg: "R U R' U R U2 R'", desc: 'Tepani bir rangga keltirish (3×3 dagidek).' },
      { name: 'T-perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: 'Ikki burchak va ikki qirrani almashtiradi.' }
    ]]
  ];
  function buildLearn() {
    var box = $('#algs');
    LEARN.forEach(function (g) {
      var h = document.createElement('h3'); h.textContent = g[0]; box.appendChild(h);
      g[1].forEach(function (f) {
        var d = document.createElement('div'); d.className = 'alg-card';
        d.innerHTML = '<div class="alg-head"><b>' + f.name + '</b><button class="btn small">▶ Ko‘rsat</button></div>' +
          '<div class="formula">' + f.alg.split(' ').map(function (m) { return '<span class="mv">' + m + '</span>'; }).join(' ') + '</div><p class="muted">' + f.desc + '</p>';
        $('button', d).addEventListener('click', function () { demoAlg(f.alg, f.name); $('#demo-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
        box.appendChild(d);
      });
    });
  }
  var demoTok = 0;
  function demoAlg(alg, name) {
    var moves = cube.parse(alg), solved = cube.solved(SCHEME);
    var start = moves.length > 1 ? cube.applyAll(solved, cube.invertSeq(moves)) : solved;
    var tok = ++demoTok, i = 0;
    demo.arrow = null; demo.setState(start);
    $('#demo-cap').innerHTML = '<b>' + name + '</b>: ' + alg.split(' ').map(function (m) { return '<span class="mv">' + m + '</span>'; }).join(' ');
    var spans = $$('#demo-cap .mv');
    (function step() {
      if (tok !== demoTok) return;
      spans.forEach(function (s, k) { s.classList.toggle('cur', k === i); });
      if (i >= moves.length) return;
      if (demo.busy()) { setTimeout(step, 50); return; }
      demo.arrow = moves[i]; demo.draw();
      setTimeout(function () {
        if (tok !== demoTok) return;
        demo.arrow = null;
        demo.animate(moves[i], function () { i++; setTimeout(step, 240); });
      }, 760 / demo.speed);
    })();
  }

  function init() {
    buildPalette(); buildCards();
    $('#cam-shot').addEventListener('click', capture);
    $('#cam-close').addEventListener('click', closeCamera);
    player = new NxNRender.Renderer($('#player'), cube);
    demo = new NxNRender.Renderer($('#demo'), cube);
    demo.setState(cube.solved(SCHEME));
    buildLearn();
    $('#btn-solve').addEventListener('click', solve);
    $('#btn-example').addEventListener('click', function () {
      var all = cube.basicMoves(), seq = [];
      for (var i = 0; i < 80; i++) seq.push(all[Math.floor(Math.random() * all.length)]);
      // markaziy qatlamlarni burmasdan (sxema o'zgarmasligi uchun)
      seq = seq.filter(function (m) { return m.layers[0] !== (N + 1) / 2; });
      fillFaces(cube.applyAll(cube.solved(SCHEME), seq));
    });
    $('#btn-solved').addEventListener('click', function () { fillFaces(cube.solved(SCHEME)); });
    $('#btn-clear').addEventListener('click', function () {
      faces.forEach(function (f, i) { f.colors.fill(null); f.photo = null; $('#face' + i).classList.remove('has-photo'); $('#face' + i + ' input[type=file]').value = ''; refreshFace(i); });
    });
    $('#btn-next').addEventListener('click', function () { playing = false; next(); });
    $('#btn-prev').addEventListener('click', function () { playing = false; prev(); });
    $('#btn-bprev').addEventListener('click', function () {
      if (!plan) return; var cur = plan.items[Math.max(0, pos - 1)]; if (!cur) return;
      var b = plan.blocks[cur.block]; jump(pos > b.from ? b.from : (cur.block > 0 ? plan.blocks[cur.block - 1].from : 0));
    });
    $('#btn-bnext').addEventListener('click', function () {
      if (!plan) return; var cur = plan.items[pos]; if (!cur) return; jump(plan.blocks[cur.block].to);
    });
    $('#btn-play').addEventListener('click', togglePlay);
    $('#btn-view').addEventListener('click', function () { player.resetView(); });
    $('#speed').addEventListener('input', function (e) { player.speed = demo.speed = +e.target.value; });
    document.addEventListener('keydown', function (e) {
      if ($('#result').hidden || e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') { playing = false; next(); }
      if (e.key === 'ArrowLeft') { playing = false; prev(); }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
