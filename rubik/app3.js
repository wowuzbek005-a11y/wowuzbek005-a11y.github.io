/* 3x3 bo'limi: 2 ta rasmdan (har birida 3 tomon) ranglar, eng qisqa yechim (Kociemba) va o'rgatish */
(function () {
  'use strict';
  var N = window.CUBE_N || 3;
  var cube = NxN.Cube.forSize(N);
  var D = window.CubeDetect;
  var PAL = NxNRender.PALETTE;
  var NAMES = { W: 'oq', Y: 'sariq', R: 'qizil', O: 'to‘q sariq', G: 'yashil', B: 'ko‘k' };
  var COLORS = ['W', 'Y', 'R', 'O', 'G', 'B'];
  var PER = N * N;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- Ko'rinishlar ----------
  var I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function mulMM(a, b) {
    var r = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) for (var k = 0; k < 3; k++) r[i][j] += a[i][k] * b[k][j];
    return r;
  }
  function transpose(m) { return [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]]; }
  var CYC = [[0, 0, 1], [1, 0, 0], [0, 1, 0]];
  var M2 = mulMM(NxN.rotMatrix([0, 1, 0], 1), NxN.rotMatrix([1, 0, 0], -2));
  var VIEW2 = [M2, mulMM(CYC, M2), mulMM(CYC, mulMM(CYC, M2))];
  var FACE_ORDER = { U: 0, F: 1, R: 2 };
  var DISPLAY = cube.stickers.map(function (s, i) { return i; })
    .filter(function (i) { return FACE_ORDER[cube.stickers[i].face] !== undefined; })
    .sort(function (a, b) { return FACE_ORDER[cube.stickers[a].face] - FACE_ORDER[cube.stickers[b].face] || a - b; });
  function realIndex(M, di) {
    var Mi = transpose(M), s = cube.stickers[di];
    return cube.find(NxN.mulMV(Mi, s.cubie), NxN.mulMV(Mi, s.normal));
  }
  var CNT = DISPLAY.length; // 27
  var views = [{ colors: new Array(CNT).fill(null) }, { colors: new Array(CNT).fill(null) }];
  var brush = 'W';

  // ---------- Muharrir (izometrik chizma) ----------
  function iso(p) { var c30 = Math.cos(Math.PI / 6); return [(p[0] - p[2]) * c30, (p[0] + p[2]) * 0.5 - p[1]]; }
  function basis(n) {
    var u = Math.abs(n[1]) === 1 ? [1, 0, 0] : [0, 1, 0];
    var v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return [u, v];
  }
  function buildEditor(vi) {
    var svg = $('#view' + vi + ' svg.editor'), NS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    var E = N;
    var hex = [[-E, E, -E], [E, E, -E], [E, -E, -E], [E, -E, E], [-E, -E, E], [-E, E, E]].map(iso);
    var xs = hex.map(function (p) { return p[0]; }), ys = hex.map(function (p) { return p[1]; });
    var pad = 0.4;
    svg.setAttribute('viewBox', [Math.min.apply(null, xs) - pad, Math.min.apply(null, ys) - pad,
      Math.max.apply(null, xs) - Math.min.apply(null, xs) + 2 * pad, Math.max.apply(null, ys) - Math.min.apply(null, ys) + 2 * pad].join(' '));
    var body = document.createElementNS(NS, 'polygon');
    body.setAttribute('points', hex.map(function (p) { return p.join(','); }).join(' '));
    body.setAttribute('class', 'cube-body');
    svg.appendChild(body);
    DISPLAY.forEach(function (di, k) {
      var s = cube.stickers[di], b = basis(s.normal);
      var center = [0, 1, 2].map(function (i) { return s.cubie[i] + s.normal[i]; });
      var pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (q) {
        return iso([0, 1, 2].map(function (i) { return center[i] + (b[0][i] * q[0] + b[1][i] * q[1]) * 0.84; }));
      });
      var poly = document.createElementNS(NS, 'polygon');
      poly.setAttribute('points', pts.map(function (p) { return p.join(','); }).join(' '));
      poly.setAttribute('class', 'st'); poly.dataset.k = k;
      poly.addEventListener('click', function () { views[vi].colors[k] = brush; refreshEditor(vi); });
      svg.appendChild(poly);
    });
    refreshEditor(vi);
  }
  function refreshEditor(vi) {
    var v = views[vi];
    $$('#view' + vi + ' svg.editor polygon.st').forEach(function (p) {
      var c = v.colors[+p.dataset.k];
      p.setAttribute('fill', c ? PAL[c] : '#3a3a44');
    });
    $('#view' + vi + ' .count').textContent = v.colors.filter(Boolean).length + ' / ' + CNT;
    if (photos && photos[vi] && photos[vi].hex) drawOverlay(vi);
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

  // ---------- Rasm va kamera ----------
  var DET_W = 480;
  var photos = [null, null];
  var HANDLES = ['T', 'UL', 'UR', 'C', 'LL', 'LR', 'B'];
  var drag = null;
  var HANDLE_TIP = 'Ranglar aniqlandi ✓ Shtrix chiziqlar kubik qirralariga to‘g‘ri tushmasa, ko‘k burchak nuqtalarini barmoq bilan surib to‘g‘rilang — ranglar o‘zi qayta aniqlanadi.';
  var GUIDE_SHAPE = {
    T: [0.496, 0.168], UL: [0.160, 0.308], UR: [0.831, 0.302], C: [0.506, 0.534],
    LL: [0.228, 0.680], LR: [0.775, 0.680], B: [0.500, 0.907]
  };
  function guideHex(w, h) {
    var m = Math.min(w, h), x0 = (w - m) / 2, y0 = (h - m) / 2, hx = {};
    Object.keys(GUIDE_SHAPE).forEach(function (k) { hx[k] = [x0 + GUIDE_SHAPE[k][0] * m, y0 + GUIDE_SHAPE[k][1] * m]; });
    return hx;
  }
  function recolor() {
    if (photos[0] && photos[1]) {
      var all = D.classify(photos[0].rgbs.concat(photos[1].rgbs), PER);
      views[0].colors = all.slice(0, CNT); views[1].colors = all.slice(CNT);
    } else {
      [0, 1].forEach(function (vi) { if (photos[vi]) views[vi].colors = D.classify(photos[vi].rgbs); });
    }
    [0, 1].forEach(function (vi) { if (photos[vi]) refreshEditor(vi); });
  }
  function resample(vi) {
    var ph = photos[vi], s = D.sampleAll(ph.img, ph.hex, N);
    ph.points = s.points; ph.rgbs = s.rgbs;
  }
  function bil(a, b, c, d, u, v) {
    var t = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], o = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
    return [t[0] + (o[0] - t[0]) * v, t[1] + (o[1] - t[1]) * v];
  }
  function drawGuide(ctx, hx, k, lw) {
    function P(p) { return [p[0] * k, p[1] * k]; }
    function line(a, b) { var p = P(a), q = P(b); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    ctx.save(); ctx.lineCap = 'round';
    var faces = [[hx.T, hx.UR, hx.C, hx.UL], [hx.UL, hx.C, hx.B, hx.LL], [hx.C, hx.UR, hx.LR, hx.B]];
    [['rgba(0,0,0,0.4)', lw + 2], ['rgba(255,255,255,0.95)', lw]].forEach(function (st) {
      ctx.strokeStyle = st[0]; ctx.lineWidth = st[1];
      faces.forEach(function (q) {
        for (var i = 0; i <= N; i++) {
          var t = i / N, thin = i > 0 && i < N;
          ctx.setLineDash(thin ? [lw * 2, lw * 2.5] : [lw * 4, lw * 3]);
          ctx.globalAlpha = thin ? 0.7 : 1;
          line(bil(q[0], q[1], q[2], q[3], t, 0), bil(q[0], q[1], q[2], q[3], t, 1));
          line(bil(q[0], q[1], q[2], q[3], 0, t), bil(q[0], q[1], q[2], q[3], 1, t));
        }
      });
    });
    ctx.restore();
  }
  function drawOverlay(vi) {
    var ph = photos[vi], canvas = $('#view' + vi + ' canvas.photo'), ctx = canvas.getContext('2d');
    var k = canvas.width / ph.img.w;
    ctx.drawImage(ph.bitmap, 0, 0, canvas.width, canvas.height);
    if (!ph.hex) return;
    drawGuide(ctx, ph.hex, k, Math.max(1.5, canvas.width / 450));
    var r = Math.max(3, canvas.width / 150);
    ph.points.forEach(function (p, i) {
      var c = views[vi].colors[i];
      ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, r, 0, Math.PI * 2);
      ctx.fillStyle = c ? PAL[c] : '#888'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#000'; ctx.stroke();
    });
    var hr = Math.max(7, canvas.width / 65);
    HANDLES.forEach(function (key) {
      var q = ph.hex[key];
      ctx.beginPath(); ctx.arc(q[0] * k, q[1] * k, hr, 0, Math.PI * 2);
      ctx.fillStyle = drag && drag.vi === vi && drag.key === key ? '#ffd60a' : 'rgba(30,144,255,0.9)';
      ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    });
  }
  function setupHandles(vi) {
    var canvas = $('#view' + vi + ' canvas.photo');
    function toImg(e) {
      var r = canvas.getBoundingClientRect(), ph = photos[vi];
      return [(e.clientX - r.left) / r.width * ph.img.w, (e.clientY - r.top) / r.height * ph.img.h];
    }
    canvas.addEventListener('pointerdown', function (e) {
      var ph = photos[vi]; if (!ph || !ph.hex) return;
      var p = toImg(e), best = null, bd = Infinity;
      HANDLES.forEach(function (key) { var q = ph.hex[key], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = key; } });
      var rect = canvas.getBoundingClientRect();
      if (bd > ph.img.w * (rect.width < 500 ? 0.11 : 0.07)) return;
      drag = { vi: vi, key: best }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); drawOverlay(vi);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || drag.vi !== vi) return;
      var ph = photos[vi], p = toImg(e);
      ph.hex[drag.key] = [Math.max(0, Math.min(ph.img.w, p[0])), Math.max(0, Math.min(ph.img.h, p[1]))];
      resample(vi); drawOverlay(vi);
    });
    function end() { if (!drag || drag.vi !== vi) return; drag = null; recolor(); [0, 1].forEach(function (k) { if (photos[k]) drawOverlay(k); }); }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }
  function makeBitmap(src, sw, sh) {
    var dw = Math.min(1100, sw), bmp = document.createElement('canvas');
    bmp.width = dw; bmp.height = Math.round(sh * dw / sw);
    bmp.getContext('2d').drawImage(src, 0, 0, bmp.width, bmp.height);
    return bmp;
  }
  function showPhoto(vi, ph, status) {
    var box = $('#view' + vi), canvas = $('canvas.photo', box);
    canvas.width = ph.bitmap.width; canvas.height = ph.bitmap.height;
    photos[vi] = ph; box.classList.add('has-photo');
    resample(vi); recolor();
    [0, 1].forEach(function (k) { if (photos[k]) drawOverlay(k); });
    $('.det-status', box).textContent = status;
  }
  function setupPhoto(vi) {
    var box = $('#view' + vi), input = $('input[type=file]', box);
    $('.cam-btn', box).addEventListener('click', function () { openCamera(vi); });
    setupHandles(vi);
    input.addEventListener('change', function () {
      var f = input.files && input.files[0]; if (!f) return;
      var img = new Image();
      img.onload = function () {
        var w = DET_W, h = Math.round(img.height * DET_W / img.width);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
        var data = cx.getImageData(0, 0, w, h);
        var bmp = makeBitmap(img, img.width, img.height);
        URL.revokeObjectURL(img.src);
        $('.det-status', box).textContent = 'Aniqlanmoqda…';
        setTimeout(function () {
          var ph = { img: { w: w, h: h, data: data.data }, bitmap: bmp, hex: null, points: [], rgbs: [] };
          var r = D.detect(ph.img);
          ph.hex = r ? r.hex : guideHex(w, h);
          showPhoto(vi, ph, r ? HANDLE_TIP : 'Kubik avtomatik topilmadi. ' + HANDLE_TIP);
        }, 30);
      };
      img.src = URL.createObjectURL(f);
    });
  }
  var cam = { vi: 0, stream: null, raf: 0, hex: null, live: null, last: 0 };
  function openCamera(vi) {
    cam.vi = vi;
    $('#cam-tip').textContent = vi === 0
      ? '1-rasm: kubikning tepa tomoni yuqorida, bir burchagi sizga qaragan bo‘lsin. Kubikni shtrix chiziqlar ichiga to‘liq joylang.'
      : '2-rasm: kubikni boshi bilan pastga ag‘daring — avval ko‘rinmagan 3 tomon ko‘rinsin. Kubikni shtrix chiziqlar ichiga joylang.';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camFallback(vi); return; }
    var video = $('#cam-video');
    (window.UI ? UI.getCamera : navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices))({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then(function (stream) { cam.stream = stream; if (window.UI) UI.torch(stream); video.srcObject = stream; return video.play(); })
      .then(function () { $('#cam').hidden = false; document.body.classList.add('no-scroll'); cam.hex = null; cam.live = null; cam.raf = requestAnimationFrame(camFrame); })
      .catch(function () { closeCamera(); camFallback(vi); });
  }
  function camFallback(vi) {
    $('#view' + vi).classList.add('has-photo');
    $('#view' + vi + ' .det-status').textContent = 'Kamera ochilmadi (brauzer ruxsat bermadi). Rasm yuklash orqali davom eting.';
    $('#view' + vi + ' input[type=file]').click();
  }
  function camFrame(ts) {
    var video = $('#cam-video'), canvas = $('#cam-canvas'), w = video.videoWidth, h = video.videoHeight;
    if (w && h) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; cam.hex = null; }
      if (!cam.hex) cam.hex = guideHex(w, h);
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, w, h);
      if (!cam.live || ts - cam.last > 400) {
        cam.last = ts;
        var s = D.sampleAll({ w: w, h: h, data: ctx.getImageData(0, 0, w, h).data }, cam.hex, N);
        cam.live = { points: s.points, colors: D.classify(s.rgbs) };
      }
      drawGuide(ctx, cam.hex, 1, Math.max(2, w / 360));
      var r = Math.max(4, w / 110);
      cam.live.points.forEach(function (p, i) {
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
        ctx.fillStyle = PAL[cam.live.colors[i]]; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.stroke();
      });
    }
    cam.raf = requestAnimationFrame(camFrame);
  }
  function capture() {
    var video = $('#cam-video'), w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(video, 0, 0, w, h);
    var ph = { img: { w: w, h: h, data: cx.getImageData(0, 0, w, h).data }, bitmap: makeBitmap(c, w, h), hex: guideHex(w, h), points: [], rgbs: [] };
    var vi = cam.vi;
    closeCamera();
    showPhoto(vi, ph, HANDLE_TIP);
  }
  function closeCamera() {
    cancelAnimationFrame(cam.raf);
    if (cam.stream) cam.stream.getTracks().forEach(function (t) { t.stop(); });
    cam.stream = null; cam.live = null; $('#cam-video').srcObject = null;
    $('#cam').hidden = true; document.body.classList.remove('no-scroll');
  }

  // ---------- Holat ----------
  function colorsFromViews(variant) {
    var colors = new Array(cube.size).fill(null);
    DISPLAY.forEach(function (di, k) {
      colors[realIndex(I3, di)] = views[0].colors[k];
      colors[realIndex(VIEW2[variant], di)] = views[1].colors[k];
    });
    return colors;
  }
  function fillViews(state) {
    DISPLAY.forEach(function (di, k) {
      views[0].colors[k] = state[realIndex(I3, di)];
      views[1].colors[k] = state[realIndex(M2, di)];
    });
    refreshEditor(0); refreshEditor(1);
  }
  var SCHEME = { U: 'W', F: 'G', R: 'R', D: 'Y', B: 'B', L: 'O' };

  // ---------- Yechim va pleyer ----------
  var STAGES = N > 3 ? UI.bigStages(N) : {
    three: { title: 'Eng qisqa yechim', text: 'Kompyuter Kociemba ikki fazali algoritmi bilan eng qisqa yo‘lga yaqin yechimni topdi (odatda 18–22 harakat). Har bir harakatni navbat bilan bajaring — kubik yig‘iladi.' }
  };
  var player = null, demo = null, plan = null, pos = 0, playing = false;

  function fmtMoves(arr) { return arr.map(function (m) { return cube.fmt(m); }).join(' '); }
  function moveText(m) {
    var t = cube.fmt(m), mm = /^(\d*)(?:-(\d+))?([URFDLB])(w?)(.*)$/.exec(t);
    mm = [mm[0], mm[1], mm[3], mm[4], mm[5], mm[2]];
    var face = { U: 'Tepa', R: 'O‘ng', F: 'Old', D: 'Past', L: 'Chap', B: 'Orqa' }[mm[2]];
    var layer = mm[3] ? ((mm[1] || 2) + ' ta qatlamni birga') : mm[5] ? face.toLowerCase() + ' tomondan ' + mm[1] + '- va ' + mm[5] + '-qatlamlarni birga' : (mm[1] ? face.toLowerCase() + ' tomondan ' + mm[1] + '-qatlamni' : face.toLowerCase() + ' tomonni');
    var how = mm[4] === '2' ? 'ikki marta (180°)' : mm[4] === "'" ? 'soat strelkasiga qarshi' : 'soat strelkasi bo‘yicha';
    if (mm[3]) layer = face.toLowerCase() + ' tomondan ' + layer;
    return '<b>' + t + '</b> — ' + layer.charAt(0).toUpperCase() + layer.slice(1) + ' ' + how + ' buring <span class="muted">(' + face.toLowerCase() + ' tomonga qarab turib)</span>';
  }

  function prepState() {
    var state = null, err = null;
    for (var v = 0; v < 3; v++) {
      var cols = colorsFromViews(v), e = cube.validate(cols);
      if (!e) { state = cols; break; }
      if (v === 0) err = e;
    }
    if (!state) return { error: err };
    return { state: state };
  }
  function buildPlan(state, r) {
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
    return { start: state, items: items, blocks: blocks, stages: stages, scheme: r.scheme };
  }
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
      if (b.comm) html += '<div class="legend small"><span class="lg s">sozlash</span><span class="lg c">kommutator ' + b.alg + '</span><span class="lg u">qaytarish</span></div>';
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
  var worker = null, reqId = 0, kReady = false;
  function solveInline(state) {
    if (!kReady) { window.Cube.initSolver(); kReady = true; }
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
  function solveMsg() { return N > 3 ? '⏳ Yechim hisoblanmoqda… (' + (N >= 5 ? '5–20 soniya' : 'bir necha soniya') + ')' : '⏳ Eng qisqa yo‘l qidirilmoqda…'; }
  function solve() {
    var err = $('#error'), btn = $('#btn-solve'); err.textContent = '';
    var ps = prepState();
    if (ps.error) { err.innerHTML = '⚠️ ' + ps.error; return; }
    btn.disabled = true; err.innerHTML = '<span class="muted">' + solveMsg() + '</span>';
    runSolver(ps.state, function (r) {
      btn.disabled = false; err.textContent = '';
      var p = buildPlan(ps.state, r);
      if (p.error) { err.innerHTML = '⚠️ ' + p.error; return; }
      showPlan(p);
    });
  }
  function showPlan(p) {
    plan = p; pos = 0; playing = false;
    $('#result').hidden = false; if (window.UI) UI.show('result');
    player.resize(); player.setState(plan.start); renderPlan();
    $('#hold').innerHTML = (N % 2 ? 'Kubikni <b>1-rasmdagidek</b> ushlang: tepada <b>' + NAMES[plan.scheme.U] + '</b> markaz, sizga qaragan chap tomonda <b>' +
      NAMES[plan.scheme.F] + '</b>, o‘ngda <b>' + NAMES[plan.scheme.R] + '</b>.' : 'Kubikni <b>1-rasmga olgandagidek</b> ushlang (o‘sha tomoni tepada, o‘sha burchagi sizga qarab).') + ' Butun yechim davomida kubikni aylantirmang — faqat qatlamlarni buring. Jami ' +
      plan.items.length + ' ta harakat.';
    
  }

  // ---------- Formulalar ----------
  var LEARN = N > 3 ? UI.bigLearn(N) : [
    ['Belgilar (yozuv)', [
      { name: 'R — o‘ng tomon', alg: 'R', desc: 'O‘ng tomonga qarab turib soat strelkasi bo‘yicha 90°. R\' — teskari, R2 — ikki marta.' },
      { name: 'U — tepa tomon', alg: 'U', desc: 'Tepadan qarab soat strelkasi bo‘yicha.' },
      { name: 'F — old tomon', alg: 'F', desc: 'Sizga qaragan tomon.' },
      { name: 'L, D, B', alg: 'L D B', desc: 'Chap, past va orqa tomonlar — har biri o‘sha tomonga qarab turib buriladi.' }
    ]],
    ['1–2. Oq xoch va oq burchaklar', [
      { name: 'Burchakni pastga tushirish', alg: "R U R' U'", desc: 'Burchakni joyining ustiga qo‘yib, to‘g‘ri tushguncha takrorlang (1, 3 yoki 5 marta).' }
    ]],
    ['3. O‘rta qatlam qirralari', [
      { name: 'Qirra o‘ngga', alg: "U R U' R' U' F' U F", desc: 'Tepadagi qirrani old-o‘ng joyga tushiradi.' },
      { name: 'Qirra chapga', alg: "U' L' U L U F U' F'", desc: 'Tepadagi qirrani old-chap joyga tushiradi.' }
    ]],
    ['4–5. Sariq xoch va sariq tomon', [
      { name: 'Sariq xoch', alg: "F R U R' U' F'", desc: 'Nuqta → «L» → chiziq → xoch. Kerakicha takrorlang.' },
      { name: 'Sune', alg: "R U R' U R U2 R'", desc: 'Sariq tomonni to‘liq sariq qilish (bir sariq burchak old-chapda bo‘lsin).' }
    ]],
    ['6–7. Oxirgi qatlamni joylash', [
      { name: 'Burchaklar (Niklas)', alg: "U R U' L' U R' U' L", desc: 'Uchta burchakni joyma-joy almashtiradi; to‘g‘ri burchak old-o‘ngda tursin.' },
      { name: 'Qirralar (U-perm)', alg: "R U' R U R U R U' R' U' R2", desc: 'Uchta qirrani almashtiradi; yig‘ilgan tomonni orqaga qo‘ying.' },
      { name: 'T-perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: 'Ikki burchak va ikki qirrani almashtiradi (tezkor usul).' }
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
    buildPalette(); buildEditor(0); buildEditor(1); setupPhoto(0); setupPhoto(1);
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
      fillViews(cube.applyAll(cube.solved(SCHEME), seq));
    });
    $('#btn-solved').addEventListener('click', function () { fillViews(cube.solved(SCHEME)); });
    $('#btn-clear').addEventListener('click', function () {
      photos = [null, null];
      views.forEach(function (v, i) { v.colors.fill(null); refreshEditor(i); $('#view' + i).classList.remove('has-photo'); $('#view' + i + ' input[type=file]').value = ''; });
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
