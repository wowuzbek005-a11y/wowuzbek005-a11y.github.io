/* Tarjima tizimi: sahifadagi o'zbekcha matnlarni tanlangan tilga avtomatik almashtiradi.
   Kalit — o'zbekcha matn (raqamlar {#0}, ichki teglar {0} bilan almashtirilgan).
   Lug'atlar: i18n/keys.js (kalitlar) va i18n/<til>.js (shu tartibdagi tarjimalar). */
(function () {
  'use strict';
  var V = '16';
  var LANGS = [
    ['uz', 'O‘zbekcha'], ['en', 'English'], ['zh', '中文'], ['hi', 'हिन्दी'], ['es', 'Español'],
    ['fr', 'Français'], ['ar', 'العربية'], ['bn', 'বাংলা'], ['pt', 'Português'], ['ru', 'Русский'],
    ['ur', 'اردو'], ['id', 'Bahasa Indonesia'], ['de', 'Deutsch'], ['ja', '日本語'], ['mr', 'मराठी'],
    ['te', 'తెలుగు'], ['tr', 'Türkçe'], ['ta', 'தமிழ்'], ['vi', 'Tiếng Việt'], ['ko', '한국어'], ['it', 'Italiano']
  ];
  var RTL = { ar: 1, ur: 1 };
  var codes = LANGS.map(function (l) { return l[0]; });
  function pick() {
    var q = /[?&]lang=([a-z]{2})/.exec(location.search);
    if (q && codes.indexOf(q[1]) >= 0) { try { localStorage.setItem('rubikLang', q[1]); } catch (e) {} return q[1]; }
    try { var s = localStorage.getItem('rubikLang'); if (s && codes.indexOf(s) >= 0) return s; } catch (e) {}
    var nl = (navigator.languages || [navigator.language || 'uz']);
    for (var i = 0; i < nl.length; i++) { var c = String(nl[i]).slice(0, 2).toLowerCase(); if (codes.indexOf(c) >= 0) return c; }
    return 'uz';
  }
  var lang = pick();
  var collect = /[?&]i18n=collect/.test(location.search);
  var I = window.I18N = { lang: lang, langs: LANGS, keys: null, tr: null, map: null, miss: {}, ctx: {}, setLang: setLang, t: t };
  document.documentElement.lang = lang;
  if (RTL[lang]) {
    document.documentElement.dir = 'rtl';
    // Formulalar (2-3R, R U R') o'ngdan chapga teskari chiqmasin
    document.write('<style>b,strong,code,kbd,.notranslate{unicode-bidi:plaintext}</style>');
  }
  if (lang !== 'uz' || collect) {
    document.write('<script src="i18n/keys.js?v=' + V + '"><\/script>');
    if (lang !== 'uz') {
      document.write('<script src="i18n/' + lang + '.js?v=' + V + '"><\/script>');
      document.write('<style>html.i18n-wait body{visibility:hidden}</style>');
      document.documentElement.classList.add('i18n-wait');
    }
  }
  function setLang(c) {
    try { localStorage.setItem('rubikLang', c); } catch (e) {}
    var u = new URL(location.href); u.searchParams.set('lang', c); location.href = u.toString();
  }

  // ---------- Kalit hosil qilish ----------
  var INLINE = { B: 1, STRONG: 1, I: 1, EM: 1, SPAN: 1, A: 1, CODE: 1, SMALL: 1, SUB: 1, SUP: 1, BR: 1, KBD: 1, MARK: 1 };
  var SKIP = { SCRIPT: 1, STYLE: 1, SVG: 1, CANVAS: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, VIDEO: 1, svg: 1 };
  var LETTER = /[A-Za-z\u00C0-\u024F\u0400-\u04FF]{2,}/;
  function ws(s) { return s.replace(/\s+/g, ' '); }
  function numKey(s, nums) {
    return s.replace(/\{\d+\}|\d+/g, function (d) { if (d.charAt(0) === '{') return d; nums.push(d); return '{#' + (nums.length - 1) + '}'; });
  }
  function lookup(key, ctx) {
    if (!I.map) {
      I.map = {};
      if (I.keys) I.keys.forEach(function (k, i) { I.map[k] = i; });
    }
    var i = I.map[key];
    if (i === undefined) { if (LETTER.test(key.replace(/\{#?\d+\}/g, ''))) { I.miss[key] = (I.miss[key] || 0) + 1; if (ctx && !I.ctx[key]) I.ctx[key] = ctx; } return null; }
    return I.tr ? I.tr[i] || null : null;
  }
  function fillNums(s, nums) { return s.replace(/\{#(\d+)\}/g, function (m, k) { return nums[+k] !== undefined ? nums[+k] : m; }); }
  function t(s) {
    if (lang === 'uz' && !collect) return s;
    var nums = [], k = numKey(ws(s).trim(), nums), r = lookup(k);
    return r == null ? s : fillNums(r, nums);
  }

  // Element birligi: faqat matn va qator ichidagi teglar (b, span, ...) bo'lsa — butun gap bitta kalit
  function isUnit(el) {
    var hasText = false;
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { if (LETTER.test(n.nodeValue)) hasText = true; }
      else if (n.nodeType === 1) { if (!INLINE[n.tagName] || !inlineOnly(n)) return false; }
    }
    return hasText;
  }
  function inlineOnly(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && (!INLINE[n.tagName] || !inlineOnly(n))) return false;
    return true;
  }
  function translateUnit(el) {
    var nums = [], kids = [], key = '';
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) key += n.nodeValue;
      else if (n.nodeType === 1) { key += n.tagName === 'BR' ? '<br>' : '{' + kids.length + '}'; if (n.tagName !== 'BR') kids.push(n); }
    }
    key = ws(key);
    var lead = /^\s/.test(key) ? ' ' : '', trail = /\s$/.test(key) && key.trim() ? ' ' : '';
    key = numKey(key.trim(), nums);
    // ichki teglar alohida tarjima qilinadi
    kids.forEach(function (k) { walk(k); });
    var r = lookup(key, collect ? ws(el.innerHTML) : null);
    if (r == null) return;
    r = fillNums(r, nums);
    var frag = document.createDocumentFragment(), re = /\{(\d+)\}|<br>/g, last = 0, m, used = {};
    while ((m = re.exec(r))) {
      if (m.index > last) frag.appendChild(document.createTextNode(r.slice(last, m.index)));
      if (m[1] !== undefined && kids[+m[1]] && !used[m[1]]) { frag.appendChild(kids[+m[1]]); used[m[1]] = 1; }
      else if (m[0] === '<br>') frag.appendChild(document.createElement('br'));
      last = re.lastIndex;
    }
    if (last < r.length) frag.appendChild(document.createTextNode(r.slice(last)));
    if (lead) frag.insertBefore(document.createTextNode(' '), frag.firstChild);
    if (trail) frag.appendChild(document.createTextNode(' '));
    while (el.firstChild) el.removeChild(el.firstChild);
    el.appendChild(frag);
  }
  function translateText(n) {
    var v = n.nodeValue;
    if (!LETTER.test(v)) return;
    var nums = [], key = numKey(ws(v).trim(), nums), r = lookup(key);
    if (r == null) return;
    n.nodeValue = (/^\s/.test(v) ? ' ' : '') + fillNums(r, nums) + (/\s$/.test(v) ? ' ' : '');
  }
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  function attrs(el) {
    ATTRS.forEach(function (a) {
      var v = el.getAttribute && el.getAttribute(a);
      if (v && LETTER.test(v)) { var r = t(v); if (r !== v) el.setAttribute(a, r); }
    });
  }
  function walk(el) {
    if (el.nodeType === 3) { translateText(el); return; }
    if (el.nodeType !== 1 || SKIP[el.tagName] || el.classList.contains('notranslate')) return;
    attrs(el);
    if (isUnit(el)) { translateUnit(el); return; }
    for (var n = el.firstChild; n; ) { var nx = n.nextSibling; walk(n); n = nx; }
  }

  var obs = null;
  function run(root) {
    if (obs) obs.disconnect();
    walk(root);
    if (obs) { obs.takeRecords(); obs.observe(document.body, OPTS); }
  }
  var OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
  function start() {
    document.title = t(document.title);
    var md = document.querySelector('meta[name=description]');
    if (md) md.setAttribute('content', t(md.getAttribute('content')));
    obs = new MutationObserver(function (recs) {
      var seen = [];
      recs.forEach(function (r) {
        var tg = r.type === 'characterData' ? r.target.parentNode : r.target;
        if (!tg || seen.indexOf(tg) >= 0) return;
        // qator ichidagi teg o'zgarsa — butun gapni qayta ko'rib chiqish
        while (tg.parentNode && tg.parentNode !== document.body && INLINE[tg.tagName] && tg.parentNode.nodeType === 1) tg = tg.parentNode;
        seen.push(tg);
      });
      seen.forEach(function (tg) { if (document.contains(tg)) run(tg); });
    });
    run(document.body);
    document.documentElement.classList.remove('i18n-wait');
  }
  if (lang !== 'uz' || collect) {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });
  }
  // yuklanmay qolsa ham sahifa ko'rinsin
  setTimeout(function () { document.documentElement.classList.remove('i18n-wait'); }, 4000);
})();
