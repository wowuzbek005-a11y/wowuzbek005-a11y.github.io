/* NxN kubik uchun canvas 3D chizuvchi: qatlam burilish animatsiyasi va yo'nalish strelkasi */
(function (root) {
  'use strict';
  var PALETTE = { W: '#f5f5f7', Y: '#ffd60a', R: '#ef3340', O: '#ff8c1a', G: '#2fd158', B: '#1e90ff' };
  var NORMAL = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };

  function rod(v, n, th) {
    if (!th) return v;
    var c = Math.cos(th), s = Math.sin(th), d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    return [v[0] * c + (n[1] * v[2] - n[2] * v[1]) * s + n[0] * d * (1 - c),
            v[1] * c + (n[2] * v[0] - n[0] * v[2]) * s + n[1] * d * (1 - c),
            v[2] * c + (n[0] * v[1] - n[1] * v[0]) * s + n[2] * d * (1 - c)];
  }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sc(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  function basis(n) {
    var u = Math.abs(n[1]) === 1 ? [1, 0, 0] : [0, 1, 0];
    var v = cross(n, u); u = cross(v, n); return [u, v];
  }

  function Renderer(canvas, cube) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.cube = cube;
    this.state = null; this.anim = null; this.arrow = null; this.speed = 1;
    this.yaw = 45 * Math.PI / 180; this.pitch = 32 * Math.PI / 180;
    var self = this;
    this.resize();
    window.addEventListener('resize', function () { self.resize(); self.draw(); });
    var drag = null;
    canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) return;
      self.yaw = drag.yaw - (e.clientX - drag.x) * 0.01;
      self.pitch = Math.max(-1.4, Math.min(1.4, drag.pitch + (e.clientY - drag.y) * 0.01));
      self.draw();
    });
    canvas.addEventListener('pointerup', function () { drag = null; });
    canvas.addEventListener('dblclick', function () { self.resetView(); });
  }
  Renderer.prototype.resetView = function () { this.yaw = 45 * Math.PI / 180; this.pitch = 32 * Math.PI / 180; this.draw(); };
  Renderer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    this.w = Math.max(100, r.width); this.h = Math.max(100, r.height);
    this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr); this.dpr = dpr;
  };
  Renderer.prototype.setState = function (s) { this.state = s.slice(); this.draw(); };
  Renderer.prototype.camera = function () {
    var cp = Math.cos(this.pitch);
    var d = [cp * Math.sin(this.yaw), Math.sin(this.pitch), cp * Math.cos(this.yaw)];
    var right = norm(cross([0, 1, 0], d));
    return { d: d, right: right, up: cross(d, right) };
  };
  Renderer.prototype.project = function (p, cam) {
    var N = this.cube.N, scale = Math.min(this.w, this.h) / (3.6 * N);
    var depth = dot(p, cam.d), f = 7 * N, k = f / (f - depth);
    return [this.w / 2 + dot(p, cam.right) * scale * k, this.h / 2 - dot(p, cam.up) * scale * k];
  };

  // Harakat -> {axis, levels, angle}
  Renderer.prototype.moveInfo = function (mv) {
    var n = this.cube.normalize(mv), c = this.cube.c;
    var axis = NORMAL[n.f];
    var levels = n.layers.map(function (l) { return c - 2 * (l - 1); });
    var q = n.q === 3 ? -1 : n.q;
    return { axis: axis, levels: levels, angle: -q * Math.PI / 2, q: n.q };
  };

  Renderer.prototype.draw = function () {
    var ctx = this.ctx, cam = this.camera(), self = this, cube = this.cube, c = cube.c;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.state) return;
    var an = this.anim, info = an ? an.info : null;
    var th = an ? info.angle * an.t : 0;
    // guruhlar: animatsiyada harakatlanuvchi qatlam(lar) va ikki tomondagi qo'zg'almas qismlar
    var groups = {};
    function gid(lv) {
      if (!info) return 'all';
      if (info.levels.indexOf(lv) >= 0) return 'm';
      return lv > Math.max.apply(null, info.levels) ? 'hi' : 'lo';
    }
    function push(g, q) { (groups[g] = groups[g] || []).push(q); }
    var hl = this.arrow ? this.moveInfo(this.arrow) : null;
    cube.stickers.forEach(function (s, i) {
      var lv = info ? dot(s.cubie, info.axis) : 0;
      var g = gid(lv), moving = g === 'm';
      var n = moving ? rod(s.normal, info.axis, th) : s.normal;
      if (dot(n, cam.d) <= 0.001) return;
      var b = basis(s.normal), u = b[0], v = b[1];
      var center = add(s.cubie, s.normal);
      function pt(a, bb) { var p = add(center, add(sc(u, a), sc(v, bb))); return moving ? rod(p, info.axis, th) : p; }
      var body = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
      var k = 0.84, st = [pt(-k, -k), pt(k, -k), pt(k, k), pt(-k, k)];
      var hot = hl && hl.levels.indexOf(dot(s.cubie, hl.axis)) >= 0;
      push(g, { depth: dot(moving ? rod(center, info.axis, th) : center, cam.d), body: body, st: st, col: self.state[i], hot: hot });
    });
    // kesim tekisliklari (qora) — animatsiyada ichki bo'shliqni yopish uchun
    if (info) {
      var lvs = info.levels, mn = Math.min.apply(null, lvs), mx = Math.max.apply(null, lvs);
      var bs = basis(info.axis), u = bs[0], v = bs[1], R = c + 1;
      function cap(level, g, rot, dir) {
        var o = sc(info.axis, level);
        var pts = [[-R, -R], [R, -R], [R, R], [-R, R]].map(function (q) {
          var p = add(o, add(sc(u, q[0]), sc(v, q[1])));
          return rot ? rod(p, info.axis, th) : p;
        });
        var nn = rot ? rod(sc(info.axis, dir), info.axis, th) : sc(info.axis, dir);
        if (dot(nn, cam.d) <= 0) return;
        var ctr = rot ? rod(o, info.axis, th) : o;
        push(g, { depth: dot(ctr, cam.d) - 0.01, body: pts, cap: true });
      }
      if (mx < c) { cap(mx + 1, 'm', true, 1); cap(mx + 1, 'hi', false, -1); }
      if (mn > -c) { cap(mn - 1, 'm', true, -1); cap(mn - 1, 'lo', false, 1); }
    }
    // guruhlarni uzoqdan yaqinga chizish
    var order = Object.keys(groups).map(function (g) {
      var ctr = g === 'all' || g === 'm' ? 0 : (g === 'hi' ? c : -c);
      return { g: g, d: info && g !== 'm' ? dot(sc(info.axis, ctr), cam.d) : (info ? dot(sc(info.axis, (Math.min.apply(null, info.levels) + Math.max.apply(null, info.levels)) / 2), cam.d) : 0) };
    }).sort(function (a, b) { return a.d - b.d; });
    order.forEach(function (o) {
      groups[o.g].sort(function (a, b) { return a.depth - b.depth; }).forEach(function (q) {
        self.poly(q.body, cam, '#111216');
        if (!q.cap) self.poly(q.st, cam, PALETTE[q.col] || '#555', q.hot && !an ? 'rgba(255,255,255,0.9)' : null);
      });
    });
    if (this.arrow && !an) this.drawArrow(this.arrow, cam);
  };
  Renderer.prototype.poly = function (pts, cam, fill, stroke) {
    var ctx = this.ctx, self = this;
    ctx.beginPath();
    pts.forEach(function (p, i) { var s = self.project(p, cam); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  };
  // Strelka: qatlam bo'ylab, kameraga eng ko'p qaragan yon tomonda
  Renderer.prototype.drawArrow = function (mv, cam) {
    var info = this.moveInfo(mv), c = this.cube.c, ctx = this.ctx, self = this;
    var best = null, bd = -1;
    ['U', 'D', 'R', 'L', 'F', 'B'].forEach(function (f) {
      var n = NORMAL[f];
      if (Math.abs(dot(n, info.axis)) > 0.5) return;
      var d = dot(n, cam.d); if (d > bd) { bd = d; best = n; }
    });
    if (!best || bd < 0.05) return;
    var lv = (Math.min.apply(null, info.levels) + Math.max.apply(null, info.levels)) / 2;
    var base = add(sc(best, c + 1.05), sc(info.axis, lv));
    var w = sc(info.q === 3 ? info.axis : sc(info.axis, -1), 1); // aylanish vektori
    var dir = norm(cross(w, best));
    var L = c * 0.75;
    var a = this.project(add(base, sc(dir, -L)), cam), b = this.project(add(base, sc(dir, L)), cam);
    ctx.save(); ctx.lineCap = 'round';
    [['rgba(0,0,0,0.6)', 10], ['#ffffff', 6]].forEach(function (sty) {
      ctx.strokeStyle = sty[0]; ctx.lineWidth = sty[1];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });
    var ang = Math.atan2(b[1] - a[1], b[0] - a[0]), H = 20;
    ctx.beginPath();
    ctx.moveTo(b[0] + Math.cos(ang) * H * 0.6, b[1] + Math.sin(ang) * H * 0.6);
    ctx.lineTo(b[0] + Math.cos(ang + 2.4) * H, b[1] + Math.sin(ang + 2.4) * H);
    ctx.lineTo(b[0] + Math.cos(ang - 2.4) * H, b[1] + Math.sin(ang - 2.4) * H);
    ctx.closePath(); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
    if (info.q === 2) {
      ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText('×2', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 18);
      ctx.fillStyle = '#fff'; ctx.fillText('×2', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 18);
    }
    ctx.restore();
    void self;
  };
  Renderer.prototype.animate = function (mv, done) {
    var self = this, info = this.moveInfo(mv);
    var dur = (info.q === 2 ? 1040 : 720) / this.speed, t0 = null;
    this.anim = { info: info, t: 0 };
    function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var x = Math.min(1, (ts - t0) / dur);
      self.anim.t = ease(x); self.draw();
      if (x < 1) requestAnimationFrame(frame);
      else { self.anim = null; self.state = self.cube.apply(self.state, mv); self.draw(); if (done) done(); }
    }
    requestAnimationFrame(frame);
  };
  Renderer.prototype.busy = function () { return !!this.anim; };

  root.NxNRender = { Renderer: Renderer, PALETTE: PALETTE };
})(window);
