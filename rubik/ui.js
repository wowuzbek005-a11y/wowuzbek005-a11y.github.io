/* Umumiy sodda interfeys: kubik turi tugmalari, bo'lim tugmalari (tablar), kamera chirog'i */
(function () {
  'use strict';
  var SIZES = [['./', '2×2'], ['3x3.html', '3×3'], ['7x7.html', '7×7']];
  var TABS = [['input', '📷 Rasm'], ['result', '🧩 Yechim'], ['learn', '📘 O‘rganish']];
  var current = 'input';
  function $(s) { return document.querySelector(s); }
  function page() { var p = location.pathname.split('/').pop(); return p === '3x3.html' ? 1 : p === '7x7.html' ? 2 : 0; }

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
        $('#cam-tip').innerHTML = '🔄 Kamera: ' + ((list.indexOf(nx) + 1) + ' / ' + list.length) + (nx.label ? ' (' + nx.label + ')' : '') + '. Kubik aniq va katta ko‘rinadigan kamerani tanlang.';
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
  window.UI = { show: show, torch: torch, getCamera: getCamera, current: function () { return current; } };
  document.addEventListener('DOMContentLoaded', init);
})();
