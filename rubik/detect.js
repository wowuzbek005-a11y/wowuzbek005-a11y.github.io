/* Rasmdan kubikni avtomatik aniqlash:
 * 1) fon ranglari (rasm chetlari) bo'yicha kubik maskasini topish,
 * 2) maskaning qavariq qobig'idan 6 burchakli konturni (olti burchak) topish,
 * 3) uchta tomon ichidagi 12 ta stiker markazidan rang olish,
 * 4) ranglarni 6 ta guruhga ajratish (har biridan 4 tadan).
 */
(function (root) {
  'use strict';

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx];
  }

  // Kichraytirilgan rasm: {w, h, data(Uint8ClampedArray RGBA)}
  function kmeans(pts, k, iters) {
    var cents = [];
    for (var i = 0; i < k; i++) cents.push(pts[Math.floor((i + 0.5) / k * pts.length)].slice());
    for (var it = 0; it < iters; it++) {
      var sums = cents.map(function () { return [0, 0, 0, 0]; });
      pts.forEach(function (p) {
        var bi = 0, bd = Infinity;
        for (var c = 0; c < k; c++) {
          var d = dist2(p, cents[c]);
          if (d < bd) { bd = d; bi = c; }
        }
        var s = sums[bi]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
      });
      cents = cents.map(function (c, i) { var s = sums[i]; return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : c; });
    }
    return cents;
  }
  function dist2(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; }

  // Rang fazosi: yorug'likka kamroq sezgir (xromatiklik + yorqinlik)
  function feat(r, g, b) {
    var s = r + g + b + 1;
    return [r / s * 300, g / s * 300, (r + g + b) / 6];
  }

  function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
  function convexHull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var lower = [], upper = [];
    pts.forEach(function (p) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    });
    for (var i = pts.length - 1; i >= 0; i--) {
      var p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    upper.pop(); lower.pop();
    return lower.concat(upper);
  }

  function findMask(img, fixedT) {
    var w = img.w, h = img.h, d = img.data;
    var bw = Math.max(2, Math.round(Math.min(w, h) * 0.05));
    var border = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (x >= bw && x < w - bw && y >= bw && y < h - bw) continue;
      if ((x + y) % 2) continue;
      var i = (y * w + x) * 4;
      border.push(feat(d[i], d[i + 1], d[i + 2]));
    }
    var bg = kmeans(border, 6, 8);
    var score = new Float32Array(w * h);
    for (var p = 0; p < w * h; p++) {
      var f = feat(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
      var m = Infinity;
      for (var c = 0; c < bg.length; c++) m = Math.min(m, dist2(f, bg[c]));
      score[p] = Math.sqrt(m);
    }
    // Otsu bo'sag'asi
    var maxS = 0; for (p = 0; p < w * h; p++) if (score[p] > maxS) maxS = score[p];
    var bins = 64, hist = new Array(bins).fill(0);
    for (p = 0; p < w * h; p++) hist[Math.min(bins - 1, Math.floor(score[p] / maxS * bins))]++;
    var total = w * h, sumAll = 0; for (var b = 0; b < bins; b++) sumAll += b * hist[b];
    var wB = 0, sumB = 0, best = 0, thr = bins / 4;
    for (b = 0; b < bins; b++) {
      wB += hist[b]; if (!wB) continue;
      var wF = total - wB; if (!wF) break;
      sumB += b * hist[b];
      var mB = sumB / wB, mF = (sumAll - sumB) / wF;
      var between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = b; }
    }
    var t = fixedT || Math.min(Math.max((thr + 0.5) / bins * maxS, 9), 16);
    var mask = new Uint8Array(w * h);
    for (p = 0; p < w * h; p++) mask[p] = score[p] > t ? 1 : 0;
    // ochish (shovqinni olib tashlash): eroziya + dilatsiya
    mask = morph(morph(mask, w, h, false, 2), w, h, true, 2);
    return mask;
  }

  // Ortografik kubik modeli: markaz (ox, oy), o'lcham k, burilish th, egilish ph (radian)
  function modelHex(m) {
    var ct = Math.cos(m.th), st = Math.sin(m.th), cp = Math.cos(m.ph), sp = Math.sin(m.ph);
    function pr(x, y, z) {
      var sx = x * ct - z * st;
      var sy = -(-x * st * sp + y * cp - z * ct * sp);
      return [m.ox + sx * m.k, m.oy + sy * m.k];
    }
    return {
      T: pr(-1, 1, -1), UL: pr(-1, 1, 1), UR: pr(1, 1, -1), C: pr(1, 1, 1),
      LL: pr(-1, -1, 1), LR: pr(1, -1, -1), B: pr(1, -1, 1)
    };
  }
  function hexPoly(hx) { return [hx.T, hx.UR, hx.LR, hx.B, hx.LL, hx.UL]; }
  function insideConvex(poly, x, y) {
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false;
    }
    return true;
  }
  function modelScore(mask, w, h, m, alpha) {
    var poly = hexPoly(modelHex(m));
    var x0 = w, x1 = 0, y0 = h, y1 = 0;
    poly.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var sc = 0;
    for (var y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y += 2)
      for (var x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x += 2)
        if (insideConvex(poly, x, y)) sc += mask[y * w + x] ? 1 : -alpha;
    // rasmdan chiqib ketgan qismlar uchun jarima
    poly.forEach(function (p) { if (p[0] < 0 || p[1] < 0 || p[0] > w || p[1] > h) sc -= 50; });
    return sc;
  }
  function fitModel(mask, w, h, init) {
    var best = null, bestS = -Infinity, alpha = 0.7;
    var D = Math.PI / 180;
    [35, 45, 55].forEach(function (th) {
      [25, 40].forEach(function (ph) {
        var m = { ox: init.ox, oy: init.oy, k: init.k, th: th * D, ph: ph * D };
        var s = modelScore(mask, w, h, m, alpha);
        var steps = { ox: init.k * 0.15, oy: init.k * 0.15, k: init.k * 0.08, th: 5 * D, ph: 5 * D };
        var lim = { th: [10 * D, 80 * D], ph: [8 * D, 70 * D] };
        for (var it = 0; it < 60; it++) {
          var improved = false;
          Object.keys(steps).forEach(function (key) {
            [1, -1].forEach(function (sg) {
              var t = Object.assign({}, m); t[key] += sg * steps[key];
              if (lim[key] && (t[key] < lim[key][0] || t[key] > lim[key][1])) return;
              if (t.k < 3) return;
              var ts = modelScore(mask, w, h, t, alpha);
              if (ts > s) { s = ts; m = t; improved = true; }
            });
          });
          if (!improved) {
            var small = true;
            Object.keys(steps).forEach(function (key) { steps[key] /= 2; });
            if (steps.k > 0.3 || steps.th > 0.5 * D) small = false;
            if (small) break;
          }
        }
        if (s > bestS) { bestS = s; best = m; }
      });
    });
    return best;
  }

  function morph(m, w, h, dilate, r) {
    var out = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = dilate ? 0 : 1;
      for (var dy = -r; dy <= r && (dilate ? !v : v); dy++) for (var dx = -r; dx <= r; dx++) {
        var xx = x + dx, yy = y + dy;
        var mv = (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 0 : m[yy * w + xx];
        if (dilate && mv) { v = 1; break; }
        if (!dilate && !mv) { v = 0; break; }
      }
      out[y * w + x] = v;
    }
    return out;
  }

  // Markazga yaqin va katta komponentni tanlash
  function largestComponent(m, w, h) {
    var lab = new Int32Array(w * h).fill(-1), comps = [];
    for (var s = 0; s < w * h; s++) {
      if (!m[s] || lab[s] >= 0) continue;
      var id = comps.length, stack = [s], pix = [];
      lab[s] = id;
      while (stack.length) {
        var p = stack.pop(); pix.push(p);
        var x = p % w, y = (p - x) / w;
        var nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
        for (var k = 0; k < 4; k++) { var q = nb[k]; if (q >= 0 && m[q] && lab[q] < 0) { lab[q] = id; stack.push(q); } }
      }
      var cx = 0, cy = 0;
      pix.forEach(function (p) { cx += p % w; cy += Math.floor(p / w); });
      cx /= pix.length; cy /= pix.length;
      var dc = Math.hypot((cx - w / 2) / w, (cy - h / 2) / h);
      comps.push({ pix: pix, score: pix.length * (1.2 - Math.min(1, dc * 1.6)) });
    }
    if (!comps.length) return null;
    comps.sort(function (a, b) { return b.score - a.score; });
    return comps[0].pix.map(function (p) { return [p % w, Math.floor(p / w)]; });
  }

  // Bilinear: to'rtburchak (a=chap-yuqori, b=o'ng-yuqori, c=o'ng-past, d=chap-past)
  function bil(a, b, c, d, u, v) {
    var top = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    var bot = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
    return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
  }

  // 12 ta stiker markazi, tartib: tepa (4), chap/old (4), o'ng (4); har biri satr bo'yicha.
  // Tepa tomon: 0 — T yonida, 1 — UR yonida, 2 — UL yonida, 3 — C (old burchak) yonida:
  //   a=T, b=UR, c=C, d=UL
  // Chap (F) tomon: a=UL, b=C, c=B, d=LL
  // O'ng (R) tomon: a=C, b=UR, c=LR, d=B
  // n×n kubik uchun ham: har bir tomonda satr bo'yicha n*n nuqta
  function stickerPoints(hx, n) {
    n = n || 2;
    var faces = [[hx.T, hx.UR, hx.C, hx.UL], [hx.UL, hx.C, hx.B, hx.LL], [hx.C, hx.UR, hx.LR, hx.B]];
    var pts = [];
    function t(i) { return (i + 0.5) / n * 0.92 + 0.04; }
    faces.forEach(function (q) {
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++)
        pts.push(bil(q[0], q[1], q[2], q[3], t(c), t(r)));
    });
    return pts;
  }

  // Nuqta atrofidan median rang
  function sampleColor(img, p, r) {
    var rs = [], gs = [], bs = [];
    var x0 = Math.round(p[0]), y0 = Math.round(p[1]);
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      var x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      var i = (y * img.w + x) * 4;
      rs.push(img.data[i]); gs.push(img.data[i + 1]); bs.push(img.data[i + 2]);
    }
    function med(a) { a.sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)] || 0; }
    return [med(rs), med(gs), med(bs)];
  }

  var REF_HUE = { R: 355, O: 24, Y: 52, G: 125, B: 208 };
  var MIN_SAT = { R: 0.42, O: 0.42, Y: 0.32, G: 0.32, B: 0.58 };
  var COLS = ['W', 'Y', 'R', 'O', 'G', 'B'];
  function hueDist(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }
  function cost(rgb, c, satScale) {
    var hsv = rgbToHsv(rgb[0], rgb[1], rgb[2]), h = hsv[0], s = hsv[1] * (satScale || 1), v = hsv[2];
    // Oq stiker soyada ko'kimtir ko'rinadi (tusi ko'k bilan bir xil), farqi — to'yinganlikda
    if (c === 'W') return Math.max(0, s - 0.28) * 7 + Math.max(0, 0.35 - v) * 4;
    var hd = hueDist(h, REF_HUE[c]) / 22;
    return hd * hd + Math.max(0, MIN_SAT[c] - s) * 9 + Math.max(0, 0.3 - v) * 4;
  }

  // Vengriya algoritmi (kvadrat matritsa, minimal xarajat)
  function hungarian(a) {
    var n = a.length, INF = 1e18;
    var u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
    for (var i = 1; i <= n; i++) {
      p[0] = i; var j0 = 0;
      var minv = new Array(n + 1).fill(INF), used = new Array(n + 1).fill(false);
      do {
        used[j0] = true; var i0 = p[j0], delta = INF, j1 = 0;
        for (var j = 1; j <= n; j++) if (!used[j]) {
          var cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
        j0 = j1;
      } while (p[j0] !== 0);
      do { var jj = way[j0]; p[j0] = p[jj]; j0 = jj; } while (j0);
    }
    var res = new Array(n);
    for (j = 1; j <= n; j++) res[p[j] - 1] = j - 1;
    return res;
  }

  // rgbs: rang namunalari. Agar 24 ta bo'lsa — har bir rangdan aynan 4 ta.
  // Kamera rangni kuchaytirishi/so'ndirishi mumkin: to'yinganlikni eng to'yingan stikerlarga nisbatan olamiz
  function satScaleOf(rgbs) {
    var ss = rgbs.map(function (c) { return rgbToHsv(c[0], c[1], c[2])[1]; }).sort(function (a, b) { return b - a; });
    var ref = ss[Math.min(ss.length - 1, Math.floor(ss.length * 0.15))] || 0.8;
    return 0.85 / Math.max(0.55, Math.min(1, ref));
  }
  // perColor: har bir rangdan nechta bo'lishi kerak (2x2: 4, 7x7: 49). Butun kubik bo'lsa — birga taqsimlanadi.
  function classify(rgbs, perColor) {
    var k0 = satScaleOf(rgbs);
    var pc = perColor || 4;
    if (rgbs.length === 6 * pc) {
      var m = rgbs.map(function (rgb) {
        var row = [];
        COLS.forEach(function (c) { var k = cost(rgb, c, k0); for (var t = 0; t < pc; t++) row.push(k); });
        return row;
      });
      var asg = hungarian(m);
      return asg.map(function (j) { return COLS[Math.floor(j / pc)]; });
    }
    return rgbs.map(function (rgb) {
      var best = 'W', bc = Infinity;
      COLS.forEach(function (c) { var k = cost(rgb, c, k0); if (k < bc) { bc = k; best = c; } });
      return best;
    });
  }

  // Asosiy: ImageData (kichraytirilgan) -> {hex, points, rgbs}
  function detect(img, fixedT) {
    var mask = findMask(img, fixedT);
    var pix = largestComponent(mask, img.w, img.h);
    if (!pix || pix.length < img.w * img.h * 0.01) return null;
    var x0 = Infinity, x1 = -Infinity, cx = 0, cy = 0;
    pix.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); cx += p[0]; cy += p[1]; });
    cx /= pix.length; cy /= pix.length;
    var m = fitModel(mask, img.w, img.h, { ox: cx, oy: cy, k: Math.max(5, (x1 - x0) / 2.9) });
    return { hex: modelHex(m), model: m, hull: convexHull(pix) };
  }
  function sampleAll(img, hx, n) {
    n = n || 2;
    var pts = stickerPoints(hx, n);
    var size = Math.hypot(hx.T[0] - hx.B[0], hx.T[1] - hx.B[1]);
    var r = Math.max(1, Math.round(size * 0.09 / n));
    return { points: pts, rgbs: pts.map(function (p) { return sampleColor(img, p, r); }) };
  }

  root.CubeDetect = { modelHex: modelHex, detect: detect, sampleAll: sampleAll, classify: classify, stickerPoints: stickerPoints, sampleColor: sampleColor };
})(typeof window !== 'undefined' ? window : module.exports);
