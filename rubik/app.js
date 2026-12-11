/* Sahifa mantiqi: rasmlardan ranglarni kiritish, yechish, bosqichma-bosqich o'rgatish */
(function () {
  'use strict';
  var C = window.Cube, R = window.CubeRender;
  var PAL = R.PALETTE, NAMES = R.NAMES;
  var COLORS = ['W', 'Y', 'R', 'O', 'G', 'B'];
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- Ko'rinishlar (rasmlar) ----------
  // 1-rasm: kubik o'z holatida (tepa = U, chap = F, o'ng = R).
  // 2-rasm: kubik x2 y' bilan ag'darilgan (tepa = D, chap = L, o'ng = B).
  var I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  var CYC = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]; // (1,1,1) diagonali atrofida 120°
  var M2 = C.mulMM(C.rotMatrix([0, 1, 0], 1), C.rotMatrix([1, 0, 0], -2));
  var VIEW2_VARIANTS = [M2, C.mulMM(CYC, M2), C.mulMM(CYC, C.mulMM(CYC, M2))];
  var VISIBLE = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  var FACE_ORDER = { U: 0, F: 1, R: 2 };
  // Ko'rinishdagi 12 ta stiker (displey kubigi stikerlari indekslari)
  var DISPLAY = C.STICKERS.map(function (s, i) { return i; })
    .filter(function (i) { return FACE_ORDER[C.STICKERS[i].face] !== undefined; })
    .sort(function (a, b) {
      var fa = FACE_ORDER[C.STICKERS[a].face], fb = FACE_ORDER[C.STICKERS[b].face];
      return fa - fb || a - b;
    });
  // Haqiqiy stiker indeksi: displey kubigi = M · haqiqiy kubik
  function realIndex(M, dispIdx) {
    var Mi = C.transpose(M), s = C.STICKERS[dispIdx];
    return C.findSticker(C.mulMV(Mi, s.cubie), C.mulMV(Mi, s.normal));
  }

  var views = [
    { M: I3, colors: new Array(12).fill(null), active: 0 },
    { M: M2, colors: new Array(12).fill(null), active: 0 }
  ];
  var brush = 'W';

  function iso(p) {
    var c30 = Math.cos(Math.PI / 6);
    return [(p[0] - p[2]) * c30, (p[0] + p[2]) * 0.5 - p[1]];
  }
  function basis(n) {
    var u = Math.abs(n[1]) === 1 ? [1, 0, 0] : [0, 1, 0];
    var v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return [u, v];
  }

  function buildEditor(vi) {
    var svg = $('#view' + vi + ' svg.editor');
    var NS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    // kubik tanasi (qora fon)
    var outline = [[2, 2, 2], [2, 2, -2], [-2, 2, -2], [-2, 2, 2]];
    var body = document.createElementNS(NS, 'polygon');
    var hex = [[-2, 2, -2], [2, 2, -2], [2, -2, -2], [2, -2, 2], [-2, -2, 2], [-2, 2, 2]].map(iso);
    body.setAttribute('points', hex.map(function (p) { return p.join(','); }).join(' '));
    body.setAttribute('class', 'cube-body');
    svg.appendChild(body);
    DISPLAY.forEach(function (di, k) {
      var s = C.STICKERS[di], b = basis(s.normal);
      var center = [s.pos[0], s.pos[1], s.pos[2]];
      var pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (q) {
        var p = [0, 1, 2].map(function (i) { return center[i] + (b[0][i] * q[0] + b[1][i] * q[1]) * 0.86; });
        return iso(p);
      });
      var poly = document.createElementNS(NS, 'polygon');
      poly.setAttribute('points', pts.map(function (p) { return p.join(','); }).join(' '));
      poly.setAttribute('class', 'st');
      poly.dataset.k = k;
      poly.addEventListener('click', function () {
        views[vi].colors[k] = brush;
        views[vi].active = (k + 1) % 12;
        refreshEditor(vi);
      });
      svg.appendChild(poly);
    });
    void outline;
    refreshEditor(vi);
  }
  function refreshEditor(vi) {
    var v = views[vi];
    $$('#view' + vi + ' svg.editor polygon.st').forEach(function (p) {
      var k = +p.dataset.k, c = v.colors[k];
      p.setAttribute('fill', c ? PAL[c] : '#3a3a44');
      p.classList.toggle('active', k === v.active);
      p.classList.toggle('empty', !c);
    });
    var filled = v.colors.filter(Boolean).length;
    $('#view' + vi + ' .count').textContent = filled + ' / 12';
  }

  // ---------- Palitra ----------
  function buildPalette() {
    var box = $('#palette');
    COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'swatch'; b.style.background = PAL[c];
      b.title = NAMES[c]; b.dataset.c = c;
      b.innerHTML = '<span>' + NAMES[c] + '</span>';
      b.addEventListener('click', function () { brush = c; refreshPalette(); });
      box.appendChild(b);
    });
    refreshPalette();
  }
  function refreshPalette() {
    $$('#palette .swatch').forEach(function (b) { b.classList.toggle('on', b.dataset.c === brush); });
  }

  // ---------- Rasm yuklash va rangni rasmdan olish ----------
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx];
  }
  function classify(r, g, b) {
    var hsv = rgbToHsv(r, g, b), h = hsv[0], s = hsv[1], v = hsv[2];
    if (s < 0.22 && v > 0.45) return 'W';
    if (s < 0.3 && v > 0.7) return 'W';
    if (h < 14 || h >= 300) return 'R';
    if (h < 38) return 'O';
    if (h < 72) return 'Y';
    if (h < 170) return 'G';
    if (h < 260) return 'B';
    return 'W'; // binafsha tus — odatda oq stiker soyada
  }
  function setupPhoto(vi) {
    var box = $('#view' + vi);
    var input = $('input[type=file]', box);
    var canvas = $('canvas.photo', box);
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (!f) return;
      var img = new Image();
      img.onload = function () {
        var maxW = 900, k = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        box.classList.add('has-photo');
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(f);
    });
    canvas.addEventListener('click', function (e) {
      var r = canvas.getBoundingClientRect();
      var x = Math.round((e.clientX - r.left) / r.width * canvas.width);
      var y = Math.round((e.clientY - r.top) / r.height * canvas.height);
      // 9x9 atrofidagi o'rtacha rang
      var d = ctx.getImageData(Math.max(0, x - 4), Math.max(0, y - 4), 9, 9).data, rs = 0, gs = 0, bs = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) { rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++; }
      var c = classify(rs / n, gs / n, bs / n);
      var v = views[vi];
      v.colors[v.active] = c;
      v.active = (v.active + 1) % 12;
      refreshEditor(vi);
      flash(box, NAMES[c]);
    });
  }
  function flash(box, text) {
    var el = $('.picked', box);
    el.textContent = 'Tanlandi: ' + text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 900);
  }

  // ---------- Ranglardan 24 talik holat ----------
  function colorsFromViews(variant) {
    var colors = new Array(24).fill(null);
    DISPLAY.forEach(function (di, k) {
      colors[realIndex(I3, di)] = views[0].colors[k];
      colors[realIndex(VIEW2_VARIANTS[variant], di)] = views[1].colors[k];
    });
    return colors;
  }
  function fillViewsFromState(state) {
    DISPLAY.forEach(function (di, k) {
      views[0].colors[k] = state[realIndex(I3, di)];
      views[1].colors[k] = state[realIndex(M2, di)];
    });
    views[0].active = views[1].active = 0;
    refreshEditor(0); refreshEditor(1);
  }

  var SOLVED_SCHEME = { U: 'G', F: 'O', R: 'Y', D: 'B', B: 'R', L: 'W' }; // foydalanuvchi rasmidagi kabi

  // ---------- Yechim va pleyer ----------
  var player = null, demo = null;
  var plan = null; // {start, mode, items:[{move, stage}], stages:{...}}
  var pos = 0, playing = false;

  function moveText(m) {
    var f = m[0], q = m.slice(1);
    var name = { U: 'Tepa (U)', R: 'O‘ng (R)', F: 'Old (F)', D: 'Past (D)', L: 'Chap (L)', B: 'Orqa (B)' }[f];
    var how = q === '2' ? 'ikki marta (180°) buring' :
      q === "'" ? 'soat strelkasiga qarshi buring' : 'soat strelkasi bo‘yicha buring';
    var hint = {
      R: q === "'" ? 'o‘ng qatlam pastga tushadi' : (q === '2' ? '' : 'o‘ng qatlam yuqoriga ko‘tariladi'),
      U: q === "'" ? 'tepadagi qatlam o‘ngga suriladi' : (q === '2' ? '' : 'tepadagi qatlam chapga suriladi'),
      F: q === "'" ? 'old qatlam chapga og‘adi' : (q === '2' ? '' : 'old qatlam o‘ngga og‘adi')
    }[f] || '';
    return '<b>' + m + '</b> — ' + name + ' tomonni ' + how + (hint ? ' <span class="muted">(' + hint + ')</span>' : '');
  }

  function fmtAlg(alg) {
    return C.parseAlg(alg).map(function (m) { return '<span class="mv">' + m + '</span>'; }).join(' ');
  }

  function buildPlan(state, mode) {
    var a = null, used = -1;
    if (!state) {
      for (var v = 0; v < 3; v++) {
        var cols = colorsFromViews(v);
        var r = C.analyze(cols);
        if (r.ok) { a = r; used = v; state = cols; break; }
        if (v === 0) a = r;
      }
      if (used < 0) return { error: a.error };
    } else {
      a = C.analyze(state);
      if (!a.ok) return { error: a.error };
    }
    var items = [], stages = [];
    function addStage(info, moves) {
      var idx = stages.length;
      info.from = items.length;
      moves.forEach(function (m) { items.push({ move: m, stage: idx }); });
      info.to = items.length;
      stages.push(info);
    }
    var bottom = NAMES[a.scheme.D];
    if (mode === 'fast') {
      var sol = C.solveOptimal(a) || [];
      addStage({ title: 'Eng qisqa yechim', text: 'Kompyuter topgan eng qisqa yo‘l: ' + sol.length +
        ' ta harakat. Formulani yodlash shart emas — harakatlarni ketma-ket bajaring.' }, sol);
    } else {
      var steps = C.solveBeginner(a);
      if (steps.length) {
        var s1 = steps[0];
        addStage({
          title: '1-bosqich: Pastki qatlam',
          text: 'Pastki qatlamni yig‘amiz — pastki tomon <b>' + bottom + '</b> rangga aylanadi va ' +
            'yon tomonlardagi pastki stikerlar ham mos keladi. Bu qismda formula yo‘q: ' +
            'burchaklarni birma-bir joyiga olib kelamiz. ' +
            (s1.moves.length ? s1.moves.length + ' ta harakat.' : 'Pastki qatlam allaqachon tayyor!')
        }, s1.moves);
        var o = steps[1].oll;
        if (o) {
          addStage({
            title: '2-bosqich: Tepani bir rangga keltirish (OLL)',
            text: 'Endi tepa tomonni to‘liq <b>' + NAMES[a.scheme.U] + '</b> qilamiz. Holat: <b>' + o.f.name + '</b>. ' +
              o.f.desc + (o.pre ? ' Avval tepani <b>' + o.pre + '</b> bilan to‘g‘rilab olamiz.' : ''),
            alg: o.f.alg, algName: o.f.name
          }, C.parseAlg(o.pre + ' ' + o.f.alg));
        } else {
          addStage({ title: '2-bosqich: Tepani bir rangga keltirish (OLL)', text: 'Tepa tomon allaqachon bir rangda — bu bosqich shart emas!' }, []);
        }
        var p = steps[2].pll;
        if (p) {
          var mv = C.parseAlg(p.pre + ' ' + (p.f ? p.f.alg : '') + ' ' + p.post);
          addStage({
            title: '3-bosqich: Tepa burchaklarini joyiga qo‘yish (PLL)',
            text: p.f ? ('Holat: <b>' + p.f.name + '</b>. ' + p.f.desc +
              (p.pre ? ' Avval <b>' + p.pre + '</b>.' : '') + (p.post ? ' Oxirida tepani <b>' + p.post + '</b> bilan joyiga buring.' : ''))
              : 'Burchaklar to‘g‘ri tartibda — faqat tepani <b>' + p.post + '</b> bilan burib qo‘yamiz.',
            alg: p.f ? p.f.alg : null, algName: p.f ? p.f.name : null
          }, mv);
        }
      }
    }
    return { start: state, analysis: a, items: items, stages: stages, mode: mode };
  }

  function stateAt(i) {
    return C.applyMoves(plan.start, plan.items.slice(0, i).map(function (x) { return x.move; }));
  }

  function renderPlan() {
    var list = $('#steps');
    list.innerHTML = '';
    if (!plan.items.length) {
      list.innerHTML = '<div class="done-msg">🎉 Kubik allaqachon yig‘ilgan!</div>';
    }
    plan.stages.forEach(function (st, si) {
      var div = document.createElement('div');
      div.className = 'stage'; div.dataset.si = si;
      var html = '<h4>' + st.title + '</h4><p>' + st.text + '</p>';
      if (st.alg) html += '<div class="formula"><span class="label">Formula:</span> ' + fmtAlg(st.alg) + '</div>';
      html += '<div class="chips">';
      for (var i = st.from; i < st.to; i++) html += '<button class="chip" data-i="' + i + '">' + plan.items[i].move + '</button>';
      html += '</div>';
      div.innerHTML = html;
      list.appendChild(div);
    });
    $$('#steps .chip').forEach(function (b) {
      b.addEventListener('click', function () { jump(+b.dataset.i); });
    });
    updatePlayer();
  }

  function updatePlayer() {
    if (!plan) return;
    var n = plan.items.length;
    $('#progress').textContent = pos + ' / ' + n;
    $('#bar').style.width = (n ? pos / n * 100 : 100) + '%';
    $$('#steps .chip').forEach(function (b) {
      var i = +b.dataset.i;
      b.classList.toggle('done', i < pos);
      b.classList.toggle('cur', i === pos);
    });
    var cur = plan.items[pos];
    $$('#steps .stage').forEach(function (d) {
      var si = +d.dataset.si, st = plan.stages[si];
      d.classList.toggle('cur', cur ? cur.stage === si : false);
      d.classList.toggle('done', pos >= st.to && st.to > st.from);
    });
    if (cur) {
      $('#now').innerHTML = '<span class="step-n">' + (pos + 1) + '-harakat:</span> ' + moveText(cur.move);
      player.arrow = cur.move;
    } else {
      $('#now').innerHTML = n ? '🎉 <b>Tabriklaymiz! Kubik yig‘ildi.</b>' : '🎉 Kubik yig‘ilgan.';
      player.arrow = null;
    }
    player.draw();
    $('#btn-play').textContent = playing ? '⏸ Pauza' : '▶ Avtomatik';
  }

  function next(cb) {
    if (!plan || pos >= plan.items.length || player.busy()) { if (cb) cb(false); return; }
    var m = plan.items[pos].move;
    player.arrow = null;
    player.animate(m, function () { pos++; updatePlayer(); if (cb) cb(true); });
  }
  function prev() {
    if (!plan || pos <= 0 || player.busy()) return;
    var m = C.invertAlg([plan.items[pos - 1].move])[0];
    player.arrow = null;
    player.animate(m, function () { pos--; updatePlayer(); });
  }
  function jump(i) {
    if (player.busy()) return;
    playing = false;
    pos = i; player.setState(stateAt(i)); updatePlayer();
  }
  function togglePlay() {
    if (!plan) return;
    if (pos >= plan.items.length) jump(0);
    playing = !playing;
    updatePlayer();
    (function loop() {
      if (!playing) return;
      next(function (ok) {
        if (!ok) { playing = false; updatePlayer(); return; }
        setTimeout(loop, 250 / player.speed);
      });
    })();
  }

  function solve(mode) {
    var err = $('#error');
    err.textContent = '';
    var p = buildPlan(null, mode);
    if (p.error) {
      err.innerHTML = '⚠️ ' + p.error;
      return;
    }
    plan = p; pos = 0; playing = false;
    $('#result').hidden = false;
    $$('.mode-tab').forEach(function (t) { t.classList.toggle('on', t.dataset.mode === mode); });
    player.resize();
    player.setState(plan.start);
    renderPlan();
    $('#hold').innerHTML = 'Kubikni <b>1-rasmdagidek</b> ushlang va butun yechim davomida aylantirmang ' +
      '(faqat qatlamlarni buring). Chap tomondagi 3D kubik ham xuddi shu holatda turibdi.';
    $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Formulalar bo'limi ----------
  function buildFormulas() {
    var notation = [
      ['R', 'O‘ng tomon soat strelkasi bo‘yicha (o‘ng qatlam yuqoriga)'],
      ["R'", 'O‘ng tomon teskari (o‘ng qatlam pastga)'],
      ['U', 'Tepa tomon soat strelkasi bo‘yicha (tepa chapga suriladi)'],
      ["U'", 'Tepa tomon teskari (tepa o‘ngga suriladi)'],
      ['F', 'Old tomon soat strelkasi bo‘yicha'],
      ["F'", 'Old tomon teskari'],
      ['R2', '2 marta (180°) burish — U2, F2 ham shunday']
    ];
    var nb = $('#notation');
    notation.forEach(function (n) {
      var b = document.createElement('button');
      b.className = 'note';
      b.innerHTML = '<span class="mv big">' + n[0] + '</span><span>' + n[1] + '</span>';
      b.addEventListener('click', function () { demoAlg(n[0], null); });
      nb.appendChild(b);
    });
    var groups = [
      ['Yordamchi harakat', [{ name: '«Sexy move» — eng ko‘p ishlatiladigan juftlik', alg: "R U R' U'",
        desc: '6 marta takrorlansa kubik avvalgi holatiga qaytadi. Ko‘p formulalar shundan tuzilgan — avval shuni yodlang!' }]],
      ['2-bosqich: tepani bir rangga keltirish (OLL)', C.OLL],
      ['3-bosqich: burchaklarni joyiga qo‘yish (PLL)', C.PLL]
    ];
    var box = $('#algs');
    groups.forEach(function (g) {
      var h = document.createElement('h3'); h.textContent = g[0]; box.appendChild(h);
      g[1].forEach(function (f) {
        var d = document.createElement('div');
        d.className = 'alg-card';
        d.innerHTML = '<div class="alg-head"><b>' + f.name + '</b><button class="btn small">▶ Ko‘rsat</button></div>' +
          '<div class="formula">' + fmtAlg(f.alg) + '</div><p class="muted">' + f.desc + '</p>';
        $('button', d).addEventListener('click', function () {
          demoAlg(f.alg, f.name);
          $('#demo-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        box.appendChild(d);
      });
    });
  }
  var demoToken = 0;
  function demoAlg(alg, name) {
    var moves = C.parseAlg(alg);
    var solved = C.solvedState(SOLVED_SCHEME);
    var start = name ? C.applyMoves(solved, C.invertAlg(moves)) : solved;
    var tok = ++demoToken;
    demo.arrow = null;
    demo.setState(start);
    $('#demo-cap').innerHTML = (name ? '<b>' + name + '</b>: ' : '') + fmtAlg(alg);
    var i = 0;
    var spans = $$('#demo-cap .mv');
    (function step() {
      if (tok !== demoToken) return;
      spans.forEach(function (s, k) { s.classList.toggle('cur', k === i); });
      if (i >= moves.length) return;
      if (demo.busy()) { setTimeout(step, 50); return; }
      demo.arrow = moves[i]; demo.draw();
      setTimeout(function () {
        if (tok !== demoToken) return;
        demo.arrow = null;
        demo.animate(moves[i], function () { i++; setTimeout(step, 120); });
      }, 380 / demo.speed);
    })();
  }

  // ---------- Ishga tushirish ----------
  function init() {
    buildPalette();
    buildEditor(0); buildEditor(1);
    setupPhoto(0); setupPhoto(1);
    player = new R.Renderer($('#player'));
    demo = new R.Renderer($('#demo'));
    demo.setState(C.solvedState(SOLVED_SCHEME));
    buildFormulas();

    $('#btn-solve').addEventListener('click', function () { solve('learn'); });
    $$('.mode-tab').forEach(function (t) {
      t.addEventListener('click', function () { if (plan) solve(t.dataset.mode); });
    });
    $('#btn-example').addEventListener('click', function () {
      var st = C.applyMoves(C.solvedState(SOLVED_SCHEME), C.randomScramble(12));
      fillViewsFromState(st);
    });
    $('#btn-solved').addEventListener('click', function () { fillViewsFromState(C.solvedState(SOLVED_SCHEME)); });
    $('#btn-clear').addEventListener('click', function () {
      views.forEach(function (v, i) { v.colors.fill(null); v.active = 0; refreshEditor(i); });
    });
    $('#btn-next').addEventListener('click', function () { playing = false; next(); });
    $('#btn-prev').addEventListener('click', function () { playing = false; prev(); });
    $('#btn-start').addEventListener('click', function () { jump(0); });
    $('#btn-end').addEventListener('click', function () { if (plan) jump(plan.items.length); });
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
