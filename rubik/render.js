/* Canvas 3D chizuvchi: 2x2 kubik, qatlam burilish animatsiyasi va strelkalar */
(function (root) {
  'use strict';
  var C = root.Cube;

  var PALETTE = {
    W: '#f5f5f7', Y: '#ffd60a', R: '#ef3340', O: '#ff8c1a', G: '#2fd158', B: '#1e90ff'
  };
  var NAMES = { W: 'oq', Y: 'sariq', R: 'qizil', O: 'to‘q sariq', G: 'yashil', B: 'ko‘k' };

  function rodrigues(v, n, th) {
    var c = Math.cos(th), s = Math.sin(th);
    var d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    var cx = n[1] * v[2] - n[2] * v[1], cy = n[2] * v[0] - n[0] * v[2], cz = n[0] * v[1] - n[1] * v[0];
    return [v[0] * c + cx * s + n[0] * d * (1 - c),
            v[1] * c + cy * s + n[1] * d * (1 - c),
            v[2] * c + cz * s + n[2] * d * (1 - c)];
  }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sc(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }

  var CUBIES = C.SLOT_POS;
  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function basis(n) {
    var u = Math.abs(n[1]) === 1 ? [1, 0, 0] : [0, 1, 0];
    var v = cross(n, u);
    u = cross(v, n);
    return [u, v];
  }

  function Renderer(canvas, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = null;
    this.yaw = 45 * Math.PI / 180;
    this.pitch = 32 * Math.PI / 180;
    this.anim = null;
    this.arrow = null;
    this.queue = [];
    this.speed = 1;
    this.onDone = null;
    this.opts = opts || {};
    var self = this;
    this.resize();
    window.addEventListener('resize', function () { self.resize(); self.draw(); });
    // sichqoncha/barmoq bilan aylantirish
    var drag = null;
    canvas.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) return;
      self.yaw = drag.yaw - (e.clientX - drag.x) * 0.01;
      self.pitch = Math.max(-1.4, Math.min(1.4, drag.pitch + (e.clientY - drag.y) * 0.01));
      self.draw();
    });
    canvas.addEventListener('pointerup', function () { drag = null; });
    canvas.addEventListener('dblclick', function () { self.resetView(); });
  }
  Renderer.prototype.resetView = function () {
    this.yaw = 45 * Math.PI / 180; this.pitch = 32 * Math.PI / 180; this.draw();
  };
  Renderer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(100, r.width), h = Math.max(100, r.height);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.w = w; this.h = h; this.dpr = dpr;
  };
  Renderer.prototype.setState = function (s) { this.state = s.slice(); this.draw(); };

  Renderer.prototype.camera = function () {
    var cp = Math.cos(this.pitch);
    var d = [cp * Math.sin(this.yaw), Math.sin(this.pitch), cp * Math.cos(this.yaw)];
    var right = norm(cross([0, 1, 0], d));
    var up = cross(d, right);
    return { d: d, right: right, up: up };
  };

  Renderer.prototype.project = function (p, cam) {
    var scale = Math.min(this.w, this.h) / 7.2;
    var depth = dot(p, cam.d);
    var f = 14, k = f / (f - depth);
    return [this.w / 2 + dot(p, cam.right) * scale * k, this.h / 2 - dot(p, cam.up) * scale * k, depth];
  };

  Renderer.prototype.colorAt = function (cub, n) {
    var idx = C.findSticker(cub, n);
    if (idx === undefined || !this.state) return null;
    return this.state[idx];
  };

  Renderer.prototype.draw = function () {
    var ctx = this.ctx, cam = this.camera(), self = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.state) return;
    var quads = [];
    var an = this.anim;
    CUBIES.forEach(function (c) {
      var moving = an && dot(c, an.axis) > 0;
      var th = moving ? an.angle * an.t : 0;
      DIRS.forEach(function (n) {
        var col = self.colorAt(c, n);
        var b = basis(n), u = b[0], v = b[1];
        var h = 0.97;
        var center = add(c, sc(n, h));
        function pt(a, bb, inset) {
          var p = add(center, add(sc(u, a * inset), sc(v, bb * inset)));
          return moving ? rodrigues(p, an.axis, th) : p;
        }
        var nn = moving ? rodrigues(n, an.axis, th) : n;
        if (dot(nn, cam.d) <= 0.001) return;
        var cc = moving ? rodrigues(center, an.axis, th) : center;
        var body = [pt(-1, -1, h), pt(1, -1, h), pt(1, 1, h), pt(-1, 1, h)];
        var st = null;
        if (col) {
          // yumaloq burchakli stiker
          st = [];
          var r = 0.82, rr = 0.2, steps = 4;
          var cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
          for (var q = 0; q < 4; q++) {
            var cx = cs[q][0] * (r - rr), cy = cs[q][1] * (r - rr);
            var a0 = q * Math.PI / 2;
            for (var s = 0; s <= steps; s++) {
              var a = a0 + s / steps * Math.PI / 2;
              st.push(pt(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1));
            }
          }
        }
        quads.push({ depth: dot(cc, cam.d), body: body, st: st, col: col, light: dot(nn, norm([0.3, 1, 0.6])) });
      });
    });
    quads.sort(function (a, b) { return a.depth - b.depth; });
    quads.forEach(function (q) {
      ctx.beginPath();
      q.body.forEach(function (p, i) { var s = self.project(p, cam); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
      ctx.closePath();
      ctx.fillStyle = '#16161a'; ctx.fill();
      ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = 1; ctx.stroke();
      if (q.st) {
        ctx.beginPath();
        q.st.forEach(function (p, i) { var s = self.project(p, cam); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
        ctx.closePath();
        ctx.fillStyle = PALETTE[q.col] || '#555';
        ctx.fill();
        var shade = 0.18 * (1 - Math.max(0, Math.min(1, (q.light + 0.2))));
        if (shade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + shade.toFixed(3) + ')'; ctx.fill(); }
      }
    });
    if (this.arrow && !this.anim) this.drawArrow(this.arrow, cam);
  };

  // Harakat strelkasi (masalan "R", "U'")
  Renderer.prototype.drawArrow = function (move, cam) {
    var mv = C.MOVES[move];
    if (!mv) return;
    var n = mv.axis;
    if (dot(n, cam.d) < 0.05) return;
    var b = basis(n), u = b[0], v = b[1]; // u×v = n => t oshganda soat strelkasiga qarshi
    var ctx = this.ctx, self = this;
    var center = sc(n, 2.08);
    var rad = 1.15;
    var cw = mv.quarter !== 3;
    var span = mv.quarter === 2 ? Math.PI * 1.55 : Math.PI * 1.1;
    var start = Math.PI * 0.75;
    var pts = [];
    for (var i = 0; i <= 40; i++) {
      var t = start + (cw ? -1 : 1) * span * i / 40;
      pts.push(self.project(add(center, add(sc(u, Math.cos(t) * rad), sc(v, Math.sin(t) * rad))), cam));
    }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [['rgba(0,0,0,0.55)', 9], ['#ffffff', 5]].forEach(function (sty) {
      ctx.strokeStyle = sty[0]; ctx.lineWidth = sty[1];
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.stroke();
    });
    // uchburchak uchi
    var pA = pts[pts.length - 3], pB = pts[pts.length - 1];
    var ang = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
    var L = 16;
    ctx.beginPath();
    ctx.moveTo(pB[0] + Math.cos(ang) * L * 0.6, pB[1] + Math.sin(ang) * L * 0.6);
    ctx.lineTo(pB[0] + Math.cos(ang + 2.4) * L, pB[1] + Math.sin(ang + 2.4) * L);
    ctx.lineTo(pB[0] + Math.cos(ang - 2.4) * L, pB[1] + Math.sin(ang - 2.4) * L);
    ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2;
    ctx.stroke(); ctx.fill();
    if (mv.quarter === 2) {
      var cpt = self.project(center, cam);
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText('×2', cpt[0], cpt[1]); ctx.fillStyle = '#fff'; ctx.fillText('×2', cpt[0], cpt[1]);
    }
    ctx.restore();
  };

  // Bitta harakatni animatsiya bilan bajarish
  Renderer.prototype.animate = function (move, done) {
    var mv = C.MOVES[move] || null;
    var self = this;
    if (!mv) { // butun kubikni burish yoki nomaʼlum
      if (C.ROTATIONS[move]) this.state = C.applyPerm(this.state, C.ROTATIONS[move].perm);
      this.draw(); if (done) done(); return;
    }
    var q = mv.quarter === 3 ? -1 : mv.quarter;
    var angle = -q * Math.PI / 2;
    var dur = (mv.quarter === 2 ? 1040 : 720) / this.speed;
    var t0 = null;
    this.anim = { axis: mv.axis, angle: angle, t: 0 };
    function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var x = Math.min(1, (ts - t0) / dur);
      self.anim.t = ease(x);
      self.draw();
      if (x < 1) requestAnimationFrame(frame);
      else {
        self.anim = null;
        self.state = C.applyPerm(self.state, mv.perm);
        self.draw();
        if (done) done();
      }
    }
    requestAnimationFrame(frame);
  };
  Renderer.prototype.busy = function () { return !!this.anim; };

  root.CubeRender = { Renderer: Renderer, PALETTE: PALETTE, NAMES: NAMES };
})(window);
