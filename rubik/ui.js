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

  // Kamera chirog'i (faqat brauzer ruxsat bergan telefonlarda ishlaydi)
  var torchTrack = null, torchOn = false;
  function torch(stream) {
    var btn = $('#cam-torch'); if (!btn) return;
    torchTrack = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    torchOn = false; btn.classList.remove('on'); btn.textContent = '🔦 Chiroq';
  }
  function toggleTorch() {
    var btn = $('#cam-torch'), tip = $('#cam-tip');
    var caps = torchTrack && torchTrack.getCapabilities ? torchTrack.getCapabilities() : {};
    function fail() {
      tip.innerHTML = '⚠️ Bu telefon/brauzer saytga chiroqni yoqishga ruxsat bermaydi. Yorug‘ joyga o‘ting yoki xona chirog‘ini yoqing.';
    }
    if (!torchTrack || !caps.torch) { fail(); return; }
    torchOn = !torchOn;
    torchTrack.applyConstraints({ advanced: [{ torch: torchOn }] }).then(function () {
      btn.classList.toggle('on', torchOn); btn.textContent = torchOn ? '🔦 Chiroqni o‘chirish' : '🔦 Chiroq';
    }).catch(function () { torchOn = false; fail(); });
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
    }
    var h = (location.hash || '').slice(1);
    show(h === 'learn' ? 'learn' : 'input');
  }
  window.UI = { show: show, torch: torch, current: function () { return current; } };
  document.addEventListener('DOMContentLoaded', init);
})();
