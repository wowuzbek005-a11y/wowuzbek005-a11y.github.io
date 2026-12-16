/* Umumiy sodda interfeys: kubik turi tugmalari, bo'lim tugmalari (tablar), kamera chirog'i */
(function () {
  'use strict';
  var SIZES = [['./', '2×2']].concat([3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return [n + 'x' + n + '.html', n + '×' + n]; }));
  var TABS = [['input', '📷 Rasm'], ['result', '🧩 Yechim'], ['learn', '📘 O‘rganish']];
  var current = 'input';
  function $(s) { return document.querySelector(s); }
  function page() {
    var p = location.pathname.split('/').pop();
    for (var i = 1; i < SIZES.length; i++) if (SIZES[i][0] === p) return i;
    return 0;
  }

  function show(id) {
    current = id;
    TABS.forEach(function (t) {
      var sec = document.getElementById(t[0]);
      if (sec) sec.classList.toggle('tab-hidden', t[0] !== id);
      var b = document.querySelector('.tabbar [data-tab="' + t[0] + '"]');
      if (b) b.classList.toggle('on', t[0] === id);
    });
    var res = $('#result'), empty = $('#result-empty');
    if (empty) empty.hidden = !(id === 'result' && res && res.hidden);
    window.dispatchEvent(new Event('resize'));
    var hero = $('.hero'), top = hero ? hero.offsetHeight : 0;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  // ---------- Kamera: asosiy (1x) orqa kamerani tanlash, almashtirish, chiroq ----------
  var BAD = /ultra|wide|tele|dual|triple|depth|macro|infra|0[.,]5/i;
  var camStream = null, backCams = [], lastCard = null;
  function gum(c) { return navigator.mediaDevices.getUserMedia(c); }
  function sizeOf(c) { var v = c && c.video || {}; return { width: v.width, height: v.height }; }
  function useStream(st) { camStream = st; torch(st); return st; }
  function listBack() {
    return navigator.mediaDevices.enumerateDevices().then(function (ds) {
      var v = ds.filter(function (d) { return d.kind === 'videoinput'; });
      var back = v.filter(function (d) { return /back|rear|environment|orqa|задн/i.test(d.label); });
      backCams = back.length ? back : v;
      return backCams;
    }).catch(function () { return []; });
  }
  function score(d) {
    var l = d.label || '', sc = 0;
    if (BAD.test(l)) sc -= 10;
    if (/camera2? 0\b|, 0,|\b0, facing back/i.test(l)) sc += 5;
    if (/^back camera$/i.test(l.trim())) sc += 5;
    return sc;
  }
  function getCamera(constraints) {
    var saved = null;
    try { saved = localStorage.getItem('rubikCam'); } catch (e) {}
    var size = sizeOf(constraints);
    function byId(id) { return gum({ video: { deviceId: { exact: id }, width: size.width, height: size.height }, audio: false }); }
    var first = saved ? byId(saved).catch(function () { return gum(constraints); }) : gum(constraints);
    return first.then(function (stream) {
      var track = stream.getVideoTracks()[0];
      var caps = track.getCapabilities ? track.getCapabilities() : {};
      // Logik kamera (0.5x–10x): kattalashtirishni 1x ga qo'yish
      if (caps.zoom && caps.zoom.min < 1 && caps.zoom.max >= 1) {
        return track.applyConstraints({ advanced: [{ zoom: 1 }] }).catch(function () {}).then(function () { return useStream(stream); });
      }
      if (saved) return useStream(stream);
      return listBack().then(function (list) {
        if (list.length < 2) return useStream(stream);
        var curId = track.getSettings ? track.getSettings().deviceId : null;
        var cur = list.filter(function (d) { return d.deviceId === curId; })[0];
        var best = list.slice().sort(function (a, b) { return score(b) - score(a); })[0];
        if (!best || best.deviceId === curId || (cur && score(cur) >= score(best))) return useStream(stream);
        stream.getTracks().forEach(function (t) { t.stop(); });
        return byId(best.deviceId).then(useStream).catch(function () { return gum(constraints).then(useStream); });
      });
    });
  }
  function switchCamera() {
    var video = $('#cam-video');
    listBack().then(function (list) {
      if (list.length < 2) { $('#cam-tip').innerHTML = 'Bu telefonda boshqa orqa kamera topilmadi.'; return; }
      var curId = camStream ? camStream.getVideoTracks()[0].getSettings().deviceId : null;
      var i = list.findIndex(function (d) { return d.deviceId === curId; });
      var nx = list[(i + 1) % list.length];
      if (camStream) camStream.getTracks().forEach(function (t) { t.stop(); });
      gum({ video: { deviceId: { exact: nx.deviceId }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false }).then(function (st) {
        useStream(st);
        try { localStorage.setItem('rubikCam', nx.deviceId); } catch (e) {}
        video.srcObject = st; video.play();
        $('#cam-tip').innerHTML = '🔄 Kamera: ' + ((list.indexOf(nx) + 1) + ' / ' + list.length) + (nx.label ? ' (<span class="notranslate">' + nx.label + '</span>)' : '') + '. Kubik aniq va katta ko‘rinadigan kamerani tanlang.';
      });
    });
  }
  function stopCam() { setTimeout(function () { if (camStream) camStream.getTracks().forEach(function (t) { t.stop(); }); camStream = null; }, 0); }

  // Chiroq: brauzer ruxsat bersa — to'g'ridan-to'g'ri; bo'lmasa (iPhone) — telefonning o'z kamerasi (u yerda chiroq bor)
  var torchTrack = null, torchOn = false, torchOk = false;
  function torch(stream) {
    var btn = $('#cam-torch'); if (!btn) return;
    torchTrack = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    var caps = torchTrack && torchTrack.getCapabilities ? torchTrack.getCapabilities() : {};
    torchOk = !!caps.torch; torchOn = false; btn.classList.remove('on');
    btn.textContent = torchOk ? '🔦 Chiroq' : '🔦 Chiroq bilan olish';
  }
  function nativeCamera() {
    var card = lastCard, input = card && card.querySelector('input[type=file]');
    if (!input) return;
    $('#cam-close').click();
    input.setAttribute('capture', 'environment');
    input.click();
    setTimeout(function () { input.removeAttribute('capture'); }, 1000);
  }
  function toggleTorch() {
    var btn = $('#cam-torch');
    if (!torchOk) { nativeCamera(); return; }
    torchOn = !torchOn;
    torchTrack.applyConstraints({ advanced: [{ torch: torchOn }] }).then(function () {
      btn.classList.toggle('on', torchOn); btn.textContent = torchOn ? '🔦 O‘chirish' : '🔦 Chiroq';
    }).catch(function () { torchOk = false; torchOn = false; nativeCamera(); });
  }

  function init() {
    var hero = $('.hero .wrap');
    var crumbs = $('.hero .crumbs'); if (crumbs) crumbs.remove();
    var nav = $('.hero nav'); if (nav) nav.remove();
    var heroP = $('.hero .wrap > p'); if (heroP) heroP.classList.add('hero-sub');
    var bar = document.createElement('div');
    bar.className = 'topbar';
    bar.innerHTML = '<div class="wrap"><div class="seg sizebar">' + SIZES.map(function (s, i) {
      return '<a class="segbtn' + (i === page() ? ' on' : '') + '" href="' + s[0] + '">' + s[1] + '</a>';
    }).join('') + '</div><div class="seg tabbar">' + TABS.map(function (t) {
      return '<button class="segbtn" data-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div></div>';
    document.querySelector('.hero').after(bar);
    if (window.I18N) {
      var sel = document.createElement('select');
      sel.className = 'langsel notranslate'; sel.setAttribute('aria-label', 'Language');
      sel.innerHTML = I18N.langs.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === I18N.lang ? ' selected' : '') + '>🌐 ' + l[1] + '</option>'; }).join('');
      sel.addEventListener('change', function () { I18N.setLang(sel.value); });
      bar.querySelector('.wrap').appendChild(sel);
    }
    var sb = bar.querySelector('.sizebar'), on = sb.querySelector('.on');
    if (on && sb.scrollWidth > sb.clientWidth) sb.scrollLeft = on.offsetLeft - (sb.clientWidth - on.offsetWidth) / 2;
    bar.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
    void hero;
    // bo'lim sarlavhalaridagi raqamlarni olib tashlash ("1. ...")
    ['input', 'result', 'learn'].forEach(function (id) {
      var h = document.querySelector('#' + id + ' > h2'); if (h) h.textContent = h.textContent.replace(/^\d+\.\s*/, '');
    });
    // yechim hali yo'q bo'lsa
    var res = $('#result');
    if (res) {
      var e = document.createElement('section');
      e.id = 'result-empty'; e.className = 'card'; e.hidden = true;
      e.innerHTML = '<p>Hali yechim yo‘q. Avval <b>📷 Rasm</b> bo‘limida kubikni rasmga oling va <b>«Yechimni ko‘rsat»</b> ni bosing.</p>' +
        '<button class="btn primary">📷 Rasmga olish</button>';
      e.querySelector('button').addEventListener('click', function () { show('input'); });
      res.after(e);
    }
    // ko'rsatmalarni yig'iladigan qilish
    var how = $('#input .howto');
    if (how) {
      var d = document.createElement('details'); d.className = 'howto-box';
      d.innerHTML = '<summary>ℹ️ Qanday rasmga olish kerak?</summary>';
      how.before(d); d.appendChild(how);
    }
    // kamera chirog'i tugmasi
    var ca = $('.cam-actions');
    if (ca && !$('#cam-torch')) {
      var tb = document.createElement('button');
      tb.id = 'cam-torch'; tb.className = 'btn'; tb.textContent = '🔦 Chiroq';
      tb.addEventListener('click', toggleTorch);
      ca.insertBefore(tb, $('#cam-close'));
      var sw = document.createElement('button');
      sw.id = 'cam-switch'; sw.className = 'btn'; sw.textContent = '🔄';
      sw.title = 'Boshqa kamera';
      sw.addEventListener('click', switchCamera);
      ca.insertBefore(sw, $('#cam-close'));
      $('#cam-close').addEventListener('click', stopCam);
      $('#cam-shot').addEventListener('click', stopCam);
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.cam-btn');
      if (b) lastCard = b.closest('.view, .face-card');
    }, true);
    var h = (location.hash || '').slice(1);
    show(h === 'learn' ? 'learn' : 'input');
  }
  // ---------- Katta kubiklar (4x4 va undan katta) uchun umumiy matnlar ----------
  function bigStages(N) {
    var inner = (N - 2) + '×' + (N - 2), odd = N % 2;
    return {
      centers: { title: '1-bosqich: Markazlar', text: 'Har bir tomonning o‘rtasidagi ' + inner + ' markazni bir rangga keltiramiz.' +
        (odd ? '' : ' Juft kubikda qo‘zg‘almas markaz yo‘q — qaysi rang qayerda bo‘lishi burchaklarga qarab aniqlanadi.') +
        ' Bu bosqichda qirra va burchaklar aralashib ketsa ham mayli — ular keyingi bosqichlarda yig‘iladi. Qisqa formulalar ishlatiladi: bitta qatlamni burish, <b>X Y X’</b> (qatlamni olib chiqib, burib, qaytarish) yoki <b>X Y X’ Y’</b>.' },
      parity: { title: 'Paritet', text: 'Ba’zan bitta qirrada ikki bo‘lak teskari joylashib qoladi va uni oddiy formulalar bilan tuzatib bo‘lmaydi. Buning uchun maxsus paritet formulasi (15 harakat) bajariladi — u markazlarni buzmaydi.' },
      pairing: { title: '2-bosqich: Qirralarni juftlash', text: 'Har bir qirradagi ' + (N - 2) + ' ta bo‘lakni bir rangli qatorga yig‘amiz — 12 ta «katta qirra» hosil bo‘ladi. Asosiy usul: <b>ichki qatlamni burish → tashqi tomonlar bilan bo‘lakni almashtirish → ichki qatlamni qaytarish</b> (markazlar joyiga qaytadi).' },
      parity2: { title: 'Juft kubik pariteti', text: 'Juft kubikda 3×3 da bo‘lmaydigan holatlar uchraydi: bitta katta qirra teskari turadi (<b>OLL paritet</b>) yoki ikki qirra o‘rin almashgan (<b>PLL paritet</b>). Maxsus formula bilan tuzatamiz — markazlar va juftlangan qirralar buzilmaydi.' },
      three: { title: '3-bosqich: 3×3 kabi yig‘ish', text: 'Endi ' + N + '×' + N + ' xuddi katta 3×3 kubik: faqat tashqi tomonlarni burib yig‘amiz. Bu qism eng qisqa yo‘l bilan (Kociemba algoritmi, ~20 harakat) hisoblangan.' }
    };
  }
  function bigLearn(N) {
    var mid = N % 2 ? ((N + 1) / 2) + 'R — o‘rta qatlam.' : '';
    return [
      ['Belgilar (yozuv)', [
        { name: 'R — o‘ng tomon', alg: 'R', desc: 'Faqat eng chetki qatlam. R\' — teskari, R2 — ikki marta.' },
        { name: '2R — o‘ngdan 2-qatlam', alg: '2R', desc: 'Faqat bitta ichki qatlam buriladi. 3R — 3-qatlam. ' + mid },
        { name: 'Rw — 2 qatlam birga', alg: 'Rw', desc: 'Chetki va 2-qatlam birga. 3Rw — chetdan 3 ta qatlam birga.' }
      ].concat(N >= 5 ? [{ name: '2-3R — 2- va 3-qatlam birga', alg: '2-3R', desc: 'Chetki qatlamsiz, ichki 2 ta qatlam birga buriladi. Markazlarni tez yig‘ishda ishlatiladi.' }] : [])],
      ['1-bosqich: markazlar', [
        { name: 'Markaz kommutatori', alg: "R 2U R' 2D' R 2U' R' 2D", desc: '3 ta markaz bo‘lagini almashtiradi, boshqa markazlarga tegmaydi. Ko‘rinishi: [A, B] = A B A\' B\'.' },
        { name: 'Markaz qatorini ko‘chirish', alg: "Rw U2 Rw'", desc: 'Odamlar usuli: bir qator markazni tepaga olib chiqib, joyiga qaytarish.' }
      ]],
      ['2-bosqich: qirralar', [
        { name: 'Wing kommutatori', alg: "R U R' 2U R U' R' 2U'", desc: '3 ta qirra bo‘lagini (wing) almashtiradi.' },
        { name: 'Qirrani juftlash', alg: "2U' R U R' F R' F' R 2U", desc: 'Odamlar usuli: ikki bo‘lakni bir qatorga keltirib, ichki qatlam bilan birlashtirish.' },
        { name: 'Paritet: bitta qirrani aylantirish', alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", desc: 'Oxirgi qirrada bo‘laklar teskari qolsa (OLL paritet).' + (N > 5 ? ' Boshqa qatlam uchun 2R/2L o‘rniga 3R/3L va h.k.' : '') }
      ].concat(N % 2 ? [] : [{ name: 'PLL paritet', alg: N === 4 ? "2R2 U2 2R2 Uw2 2R2 Uw2" : ('2-' + N / 2 + 'R2 U2 2-' + N / 2 + 'R2 ' + N / 2 + 'Uw2 2-' + N / 2 + 'R2 ' + N / 2 + 'Uw2'), desc: 'Ikki qirra o‘rin almashgan bo‘lsa (faqat juft kubiklarda). Markazlarni buzmaydi.' }])],
      ['3-bosqich: 3×3 kabi', [
        { name: 'Burchak 3-sikli', alg: "R U R' D R U' R' D'", desc: '3 ta burchakni almashtiradi, qolganlarga tegmaydi.' },
        { name: 'Sune', alg: "R U R' U R U2 R'", desc: 'Tepani bir rangga keltirish (3×3 dagidek).' },
        { name: 'T-perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", desc: 'Ikki burchak va ikki qirrani almashtiradi.' }
      ]]
    ];
  }
  // Harakat tavsifi (tarjima uchun qismlarga bo'lingan: har bir <span> alohida tarjima qilinadi)
  function moveText(t, color) {
    var mm = /^(\d*)(?:-(\d+))?([URFDLB])(w?)(.*)$/.exec(t);
    var a = mm[1], b = mm[2], f = mm[3], w = mm[4], q = mm[5];
    var face = { U: 'Tepa', R: 'O‘ng', F: 'Old', D: 'Past', L: 'Chap', B: 'Orqa' }[f];
    var layer = w ? face + ' tomondan ' + (a || 2) + ' ta qatlamni birga'
      : b ? face + ' tomondan ' + a + '- va ' + b + '-qatlamlarni birga'
      : a ? face + ' tomondan ' + a + '-qatlamni' : face + ' tomonni';
    var how = q === '2' ? 'ikki marta (180°)' : q === "'" ? 'soat strelkasiga qarshi' : 'soat strelkasi bo‘yicha';
    var look = color ? '<span>' + color + '</span> markazli ' + face.toLowerCase() + ' tomonga qarab turib' : face + ' tomonga qarab turib';
    return '<b>' + t + '</b> — <span>' + layer + '</span> <span>' + how + '</span> buring <span class="muted">(<span>' + look + '</span>)</span>';
  }
  window.UI = { show: show, moveText: moveText, torch: torch, getCamera: getCamera, bigStages: bigStages, bigLearn: bigLearn, current: function () { return current; } };
  document.addEventListener('DOMContentLoaded', init);
})();
