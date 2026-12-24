/* MAIS interactive net: the Olympiapark roof as a live network, plus the animated logo mark.
   No dependencies. Colors come from the element's CSS tokens (--bg behind the net, --muted for cables, --accent for signals, --text for the logo).
     <div data-mais-net></div>        cable-net roof. It appears from its peaks down, signals run along single cables.
                                      It dents under the cursor, without lighting up
     <canvas data-mais-logo></canvas> logo mark: tower, arc and net, drawn still. Add data-animate for travelling signals and hover,
                                      and data-intro to have it draw itself in once when the page loads (without data-animate it then stays still)
   Options: data-speed (default 0.4), data-ink (0 to 0.5, default 0: stronger lines, for light backgrounds). Pauses out of view; one still frame for prefers-reduced-motion.
   Logo only, for large drawings: data-weight (line weight, default 1), data-nodes (node size, default 1),
   data-reach (cursor radius as a share of the width, default 0.45), data-push (how far nodes move away from the cursor, default 60; 0 keeps them still, they only light up). */
(function (global) {
  'use strict';
  var reduce = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = function () { return !!(reduce && reduce.matches); };
  var rgba = function (c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  function token(el, name, fallback) {
    var v = getComputedStyle(el).getPropertyValue(name).trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (!m) return fallback;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function host(canvas, draw, speed, isStill) {
    var ctx = canvas.getContext('2d');
    var st = { W: 0, H: 0, ctx: ctx, mouse: { x: -1e4, y: -1e4 } };
    var raf = 0, alive = true, visible = true, vt = performance.now(), last = vt;
    function resize() {
      var r = canvas.getBoundingClientRect(), d = Math.min(2, global.devicePixelRatio || 1);
      st.W = r.width; st.H = r.height;
      canvas.width = Math.max(1, Math.round(st.W * d)); canvas.height = Math.max(1, Math.round(st.H * d));
      ctx.setTransform(d, 0, 0, d, 0, 0); draw(vt, st);
    }
    function onMove(e) { var r = canvas.getBoundingClientRect(); st.mouse.x = e.clientX - r.left; st.mouse.y = e.clientY - r.top; }
    function onLeave() { st.mouse.x = st.mouse.y = -1e4; }
    function loop(t) {
      if (!alive) return;
      var dt = Math.min(64, t - last); last = t; vt += dt * speed;
      if (visible && !isStill()) draw(vt, st);
      raf = global.requestAnimationFrame(loop);
    }
    var ro = new ResizeObserver(resize); ro.observe(canvas);
    var io = null;
    if ('IntersectionObserver' in global) { io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }); io.observe(canvas); }
    global.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    resize(); raf = global.requestAnimationFrame(loop);
    return { destroy: function () { alive = false; global.cancelAnimationFrame(raf); ro.disconnect(); if (io) io.disconnect(); global.removeEventListener('pointermove', onMove); document.removeEventListener('pointerleave', onLeave); if (canvas.__maisOwned && canvas.parentNode) canvas.parentNode.removeChild(canvas); } };
  }

  // ---------- Roof net ----------
  var PEAKS = [
    { x: -1.8, z: 0.1, h: 0.42, r: 0.7, mast: [-0.2, 0.35] }, { x: -0.95, z: 0.15, h: 0.55, r: 0.8, mast: [-0.25, 0.35] },
    { x: -0.2, z: -0.25, h: 0.75, r: 0.95, mast: [0.05, -0.45] }, { x: 0.65, z: 0.2, h: 0.6, r: 0.82, mast: [0.25, 0.4] },
    { x: 1.35, z: -0.2, h: 0.45, r: 0.65, mast: [0.3, -0.3] }, { x: 2.0, z: 0.1, h: 0.32, r: 0.55 }
  ];
  function net(el, opts) {
    var ink = (opts && opts.ink) || 0;
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true'); canvas.__maisOwned = true;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    el.appendChild(canvas);
    var o = { x0: -2.8, x1: 2.8, z0: -1.35, z1: 1.35, nx: 96, nz: 46, th: 0.025, yaw: -0.82, pitch: 0.62, peaks: PEAKS };
    var bg = token(el, '--bg', [13, 26, 44]), line = token(el, '--muted', [157, 176, 200]), acc = token(el, '--accent', [255, 145, 80]), txt = token(el, '--text', [230, 237, 246]);
    var mix = function (a, b, u) { return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)]; };
    var glint = mix(acc, [255, 255, 255], 0.55);
    // Peaks move to the nearest crossing of two cables, so their tops are drawn whole and even
    var snap = function (v, a, b, n) { return a + Math.round((v - a) / (b - a) * n) * (b - a) / n; };
    o.peaks = o.peaks.map(function (p) { return { x: snap(p.x, o.x0, o.x1, o.nx), z: snap(p.z, o.z0, o.z1, o.nz), h: p.h, r: p.r }; });
    // round() blunts the tip of a peak: 0 is a sharp point, larger is rounder
    var TIP = 0.15, round = function (d) { return (Math.hypot(d, TIP) - TIP) / (Math.hypot(1, TIP) - TIP); };
    var height = function (x, z) {
      var s = 0;
      for (var i = 0; i < o.peaks.length; i++) { var p = o.peaks[i], d = Math.hypot(x - p.x, (z - p.z) * 1.15) / p.r; if (d < 1) s += Math.pow(p.h * Math.pow(1 - round(d), 2), 4); }
      return Math.pow(s, 0.25);
    };
    var pts = [], nx = o.nx, nz = o.nz, cols = nx + 1;
    for (var j = 0; j <= nz; j++) for (var i = 0; i <= nx; i++) {
      var x = o.x0 + (o.x1 - o.x0) * i / nx, z = o.z0 + (o.z1 - o.z0) * j / nz, h = height(x, z);
      pts.push({ x: x, z: z, h: h, m: h > o.th, lum: 0, order: 0, sx: 0, sy: 0, k: 1, A: 0, a: 0, c: 0 });
    }
    var live = pts.filter(function (p) { return p.m; });
    // Shading: height (higher = brighter) mixed with Lambert light from the upper right
    var hMax = 0; live.forEach(function (p) { hMax = Math.max(hMax, p.h); });
    var L = [0.55, 0.75, -0.35], Ln = Math.hypot(L[0], L[1], L[2]); L = [L[0] / Ln, L[1] / Ln, L[2] / Ln];
    live.forEach(function (p) {
      var e = 0.02, dx = (height(p.x + e, p.z) - height(p.x - e, p.z)) / (2 * e), dz = (height(p.x, p.z + e) - height(p.x, p.z - e)) / (2 * e);
      var nl = Math.hypot(dx, 1, dz), lam = Math.max(0, (-dx * L[0] + L[1] - dz * L[2]) / nl);
      p.lum = Math.max(0, Math.min(1, 0.6 * Math.pow(p.h / hMax, 0.8) + 0.5 * lam - 0.12));
      p.foot = Math.min(1, (p.h - o.th) / 0.11); p.foot *= p.foot * (3 - 2 * p.foot); // cables fade out towards the ground, so the net has no cut edge
      p.order = 1 - Math.pow(p.h / hMax, 0.5); // the roof appears from its peaks down to the hem
    });
    // The cells of the net from back to front (this order holds because the view only sways a little), each with its
    // four corners. The first two sides are the cables it shares with cells before it. After the corners come the
    // crossings before and after those two cables (or the cable's own end at the edge), so they can be drawn as curves.
    var cells = [];
    for (var ei = nx - 1; ei >= 0; ei--) for (var ej = 0; ej < nz; ej++) {
      var ia = ej * cols + ei, cell0 = [pts[ia], pts[ia + 1], pts[ia + cols + 1], pts[ia + cols]];
      if (!cell0.every(function (p) { return p.m; })) continue;
      var on = function (i, j, own) { var p = i >= 0 && i <= nx && j >= 0 && j <= nz && pts[j * cols + i]; return p && p.m ? p : own; };
      cells.push(cell0.concat(on(ei - 1, ej, cell0[0]), on(ei + 2, ej, cell0[1]), on(ei + 1, ej - 1, cell0[1]), on(ei + 1, ej + 2, cell0[2])));
    }
    // Unbroken stretches of cable, lengthwise and crosswise: the tracks the signals travel on
    var runs = [];
    function scan(count, len, at, min) {
      for (var n = 0; n < count; n++) {
        var s0 = -1;
        for (var m = 0; m <= len; m++) {
          var on = m < len && pts[at(n, m)].m;
          if (on && s0 < 0) s0 = m;
          if (!on && s0 >= 0) { if (m - s0 >= min) { var ids = []; for (var q = s0; q < m; q++) ids.push(at(n, q)); runs.push(ids); } s0 = -1; }
        }
      }
    }
    scan(nz + 1, cols, function (r, c) { return r * cols + c; }, 30);
    scan(cols, nz + 1, function (c, r) { return r * cols + c; }, 18);

    var NB = 28, NA = 16, TAIL = 18, base = [], over = [];
    // Line colours and widths in steps, from faint to bright, so none are built while drawing
    for (var b0 = 0; b0 < NB; b0++) {
      var al = (b0 + 0.5) / NB * 0.7, lv = Math.sqrt(Math.max(0, al - 0.07) / 0.62);
      base.push([rgba(mix(line, txt, lv), al), 0.55 + ink * 0.5 + lv * 0.5]);
    }
    for (var a0 = 0; a0 < NA; a0++) { var ou = (a0 + 0.5) / NA; over.push([rgba(acc, 0.06 + ou * 0.8), 0.9 + ou * 0.45]); }
    var signals = [], lit = [], nextSignal = 0, start = 0, lastNow = 0;
    // Exponential smoothing, independent of frame rate: tau is the time (ms) to cover about two thirds of the way.
    var ease = function (cur, to, dt, tau) { return cur + (to - cur) * (1 - Math.exp(-dt / tau)); };
    var mx = 0, my = 0, mi = 0;

    function draw(t, st) {
      var W = st.W, H = st.H, ctx = st.ctx, mouse = st.mouse;
      if (!W || !H) return;
      var mo = !reduced(), tt = mo ? t : 0, now = performance.now();
      if (!start) start = now;
      var dt = lastNow ? Math.min(64, now - lastNow) : 16; lastNow = now;
      var narrow = W < 640, R = Math.max(110, Math.min(170, W * 0.14));

      // Pointer: the net gives way under the cursor, like fabric under a hand. No light, only shape.
      // The dent trails the cursor a little and eases in and out.
      var inside = mo && mouse.x > -R && mouse.x < W + R && mouse.y > -R && mouse.y < H + R;
      if (inside && mi < 0.02) { mx = mouse.x; my = mouse.y; }
      if (inside) { mx = ease(mx, mouse.x, dt, 110); my = ease(my, mouse.y, dt, 110); }
      mi = ease(mi, inside ? 1 : 0, dt, inside ? 200 : 450);

      // Entrance: the roof appears from its peaks down
      var rp = mo ? Math.min(1, (now - start) / 2400) : 1, re = (1 - Math.pow(1 - rp, 3)) * 1.3;

      // Signals: a point of light with a fading tail, running along one cable
      for (var li = 0; li < lit.length; li++) lit[li].c = 0;
      lit.length = 0;
      if (mo) {
        // The first signal starts at 40% of the entrance (about 1 s), when the eased roof has just fully appeared
        if (rp >= 0.4 && now > nextSignal && signals.length < (narrow ? 2 : 4)) {
          signals.push({ ids: runs[(Math.random() * runs.length) | 0], pos: 0, v: 15 + Math.random() * 9, rev: Math.random() < 0.5, seen: 1 });
          nextSignal = now + 700 + Math.random() * 1500;
        }
        for (var si = signals.length - 1; si >= 0; si--) {
          var sg = signals[si], sn = sg.ids.length;
          sg.pos += sg.v * dt / 1000;
          if (sg.pos > sn - 1 + TAIL) { signals.splice(si, 1); continue; }
          var env = Math.min(1, sg.pos / 5);
          for (var tb = 0; tb <= TAIL; tb++) {
            var at = Math.floor(sg.pos) - tb; if (at < 0 || at > sn - 1) continue;
            var pt = pts[sg.ids[sg.rev ? sn - 1 - at : at]], tv = env * Math.pow(Math.max(0, 1 - (sg.pos - at) / TAIL), 2.2);
            if (tv > pt.c) pt.c = tv;
            lit.push(pt);
          }
        }
      }

      ctx.clearRect(0, 0, W, H);
      // On phones the net is larger: its front peak stands below the buttons and the ridge climbs to the right behind the copy
      var yaw = (narrow ? -0.9 : o.yaw) + (mo ? Math.sin(tt * 0.00006) * (narrow ? 0.07 : 0.16) : 0), pitch = o.pitch;
      var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var S = narrow ? Math.min(W * 0.52, H * 0.27) : Math.min(W * 0.25, H * 0.5), f = 4.2;
      var cx = narrow ? W * 0.22 + S * 1.55 : W * 0.7, cy = narrow ? H * 0.86 - S * 0.78 : H * 0.5;
      var kMin = 1e9, kMax = -1e9, n, p;
      for (n = 0; n < live.length; n++) {
        p = live[n];
        var y = p.h + (mo ? 0.012 * Math.sin(tt * 0.0011 + p.x * 2.3 + p.z * 3.1) : 0);
        var xr = p.x * cyw - p.z * syw, zr = p.x * syw + p.z * cyw, yy = y * cp - zr * sp, k = f / (f - (y * sp + zr * cp));
        p.sx = cx + xr * S * k; p.sy = cy - yy * S * k; p.k = k;
        if (k < kMin) kMin = k; if (k > kMax) kMax = k;
      }
      var kr = (kMax - kMin) || 1, RR = R * R;
      for (n = 0; n < live.length; n++) {
        p = live[n];
        var near = (p.k - kMin) / kr; // 1 = closest to the viewer
        var rv = Math.max(0, Math.min(1, (re - p.order) / 0.3)); rv = rv * rv * (3 - 2 * rv);
        if (mi > 0.01) { var dxm = p.sx - mx, dym = p.sy - my; p.sy += mi * Math.exp(-2.2 * (dxm * dxm + dym * dym) / RR) * 8; }
        var u = Math.min(1, p.lum * (0.62 + 0.38 * near));
        p.A = Math.min(1, 0.09 + ink * 0.5 + u * u * (0.9 + ink)) * rv * p.foot; // far cables are fainter: depth without fog
        p.a = p.c * rv * p.foot;
      }

      // The net itself, cell by cell from back to front. A cell first covers what lies behind it, then draws its cables,
      // so hills hide what is behind them instead of showing two layers of lines at once.
      ctx.fillStyle = rgba(bg, 1);
      var stroke = function (p, q, prev, next) {
        var A = (p.A + q.A) / 2, a = (p.a + q.a) / 2;
        for (var pass = 0; pass < 2; pass++) {
          var sty = pass ? (a > 0.035 && over[Math.min(NA - 1, (a * NA) | 0)]) : (A > 0.012 && base[Math.min(NB - 1, (A / 0.7 * NB) | 0)]);
          if (!sty) continue;
          ctx.strokeStyle = sty[0]; ctx.lineWidth = sty[1];
          ctx.beginPath(); ctx.moveTo(p.sx, p.sy);
          ctx.bezierCurveTo(p.sx + (q.sx - prev.sx) / 6, p.sy + (q.sy - prev.sy) / 6, q.sx - (next.sx - p.sx) / 6, q.sy - (next.sy - p.sy) / 6, q.sx, q.sy); ctx.stroke();
        }
      };
      for (n = 0; n < cells.length; n++) {
        var cell = cells[n], r0 = cell[0];
        if (r0.sx < -60 || r0.sx > W + 60 || r0.sy < -60 || r0.sy > H + 60) continue;
        if (r0.A > 0.004) {
          ctx.beginPath(); ctx.moveTo(r0.sx, r0.sy); ctx.lineTo(cell[1].sx, cell[1].sy); ctx.lineTo(cell[2].sx, cell[2].sy); ctx.lineTo(cell[3].sx, cell[3].sy); ctx.fill();
        }
        stroke(cell[0], cell[1], cell[4], cell[5]); stroke(cell[1], cell[2], cell[6], cell[7]);
      }
      // Signal heads
      for (var hi = 0; hi < signals.length; hi++) {
        var hs = signals[hi], hn = hs.ids.length; if (hs.pos > hn - 1) continue;
        var i0 = Math.floor(hs.pos), fr = hs.pos - i0, i1 = Math.min(hn - 1, i0 + 1);
        var pa = pts[hs.ids[hs.rev ? hn - 1 - i0 : i0]], pb = pts[hs.ids[hs.rev ? hn - 1 - i1 : i1]];
        var hx = pa.sx + (pb.sx - pa.sx) * fr, hy = pa.sy + (pb.sy - pa.sy) * fr, hidden = false;
        // Behind a hill the head fades out: look from it towards the viewer for a higher part of the roof
        for (var far = 0.08; far < 1.4 && !hidden; far += 0.08) hidden = height(pa.x + far * syw * cp, pa.z + far * cyw * cp) > pa.h + far * sp + 0.03;
        hs.seen = ease(hs.seen, hidden ? 0 : 1, dt, 90);
        var ha = Math.min(1, hs.pos / 5, (hn - 1 - hs.pos) / 4) * hs.seen * pa.foot;
        var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 9);
        hg.addColorStop(0, rgba(acc, 0.3 * ha)); hg.addColorStop(1, rgba(acc, 0));
        ctx.fillStyle = hg; ctx.fillRect(hx - 9, hy - 9, 18, 18);
        ctx.fillStyle = rgba(glint, 0.95 * ha); ctx.beginPath(); ctx.arc(hx, hy, 1.5, 0, 6.283); ctx.fill();
      }
    }
    return host(canvas, draw, opts.speed, function () { return reduced(); });
  }

  // ---------- Logo mark (traced from the Olympiapark logo draft) ----------
  var LN = [
    [230, 825, 13], [443, 695, 12], [677, 558, 17], [902, 732, 12], [1038, 832, 12],
    [105, 932, 0], [180, 945, 11], [265, 970, 11], [445, 938, 14], [595, 1000, 13], [805, 940, 13], [918, 1010, 11], [1068, 942, 12], [1148, 932, 0],
    [272, 907, 7], [385, 895, 11], [478, 885, 7], [503, 830, 8], [550, 920, 11], [612, 826, 11], [620, 726, 8], [677, 740, 16], [718, 868, 15],
    [748, 780, 7], [790, 845, 10], [845, 848, 7], [895, 915, 9], [965, 918, 11], [948, 950, 7], [1000, 893, 7], [390, 820, 5], [320, 897, 5], [522, 862, 9]
  ];
  var SCALLOP = [[5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13]];
  var CABLES = [[0, 5], [0, 6], [0, 14], [0, 31], [1, 31], [1, 30], [1, 16], [2, 15], [2, 17], [2, 20], [2, 21], [2, 23], [2, 25], [3, 25], [3, 26], [3, 27], [4, 29], [4, 12], [4, 13], [4, 28]];
  var NET = [[6, 14], [7, 14], [14, 15], [15, 8], [8, 16], [16, 32], [16, 17], [17, 20], [17, 19], [19, 20], [20, 21], [21, 23], [21, 22], [19, 22], [19, 32], [32, 18], [8, 18], [18, 22], [18, 9], [22, 9], [22, 24], [23, 24], [24, 25], [22, 10], [24, 10], [10, 26], [26, 25], [26, 27], [27, 28], [28, 12], [27, 29], [29, 12], [11, 28], [30, 15], [31, 14]];

  function logo(canvas, opts) {
    var c = token(canvas, '--text', [230, 237, 246]), spark = token(canvas, '--accent', [255, 145, 80]);
    var wt = opts.weight || 1, ns = opts.nodes || 1, reach = opts.reach || 0.45, push = opts.push === undefined ? 60 : opts.push;
    var all = [].concat(SCALLOP.map(function (e) { return [e[0], e[1], 's']; }), CABLES.map(function (e) { return [e[0], e[1], 'c']; }), NET.map(function (e) { return [e[0], e[1], 'n']; }));
    var adj = LN.map(function () { return []; });
    all.forEach(function (e, k) { adj[e[0]].push(k); adj[e[1]].push(k); });
    var glow = LN.map(function () { return 0; }), pulses = [], lastSpawn = 0, lastT = 0, hover = 0;
    // Intro: the arc sweeps over, the tower rises, cables run down from the masts, then the net fills in left to right.
    // Each piece gets a start time on a 0..1 timeline (INTRO units of animation time; about 2.3 s at the default speed).
    var INTRO = 1150, introT0 = 0, introDone = !opts.intro;
    var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
    var ease = function (x) { x = clamp(x); return 1 - (1 - x) * (1 - x) * (1 - x); };
    var pop = function (x) { x = clamp(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
    var EDGE_DUR = 0.2;
    all.forEach(function (e) {
      var nx = ((LN[e[0]][0] + LN[e[1]][0]) / 2 - 105) / 1043;
      e[3] = e[2] === 'c' ? 0.3 + 0.22 * nx : e[2] === 's' ? 0.36 + 0.3 * nx : 0.46 + 0.34 * nx;
    });
    var nodeAt = LN.map(function (n, i) {
      if (i < 5) return 0.26 + 0.1 * (n[0] - 105) / 1043;
      var at = 1;
      all.forEach(function (e) { if (e[0] === i) at = Math.min(at, e[3]); else if (e[1] === i) at = Math.min(at, e[3] + EDGE_DUR * 0.8); });
      return at;
    });
    function ctrl(p, q, kind) {
      if (kind === 's') return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 26];
      if (kind === 'c') return [p[0] * 0.6 + q[0] * 0.4, p[1] * 0.25 + q[1] * 0.75];
      return null;
    }
    function bez(p, cc, q, u) { return cc ? [(1 - u) * (1 - u) * p[0] + 2 * (1 - u) * u * cc[0] + u * u * q[0], (1 - u) * (1 - u) * p[1] + 2 * (1 - u) * u * cc[1] + u * u * q[1]] : [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }
    function spawn(from, t, hops) { var ks = adj[from], k = ks[(Math.random() * ks.length) | 0]; pulses.push({ k: k, fwd: all[k][0] === from, t0: t, dur: 700 + Math.random() * 500, hops: hops }); }
    function draw(t, st) {
      var W = st.W, H = st.H, ctx = st.ctx, mouse = st.mouse;
      if (!W || !H) return;
      var mo = !opts.still && !reduced(), dt = lastT ? Math.min(64, t - lastT) : 16; lastT = t;
      var ip = 1;
      if (!introDone) {
        if (reduced()) introDone = true;
        else {
          if (!introT0) introT0 = t;
          ip = (t - introT0) / INTRO;
          if (ip >= 1) { // first light: a burst of signals from the main mast
            ip = 1; introDone = true;
            if (mo) { lastSpawn = t; glow[2] = 1; for (var b = 0; b < 3; b++) spawn(2, t, 3); }
          }
        }
      }
      var bx0 = 95, by0 = 170, bw = 1065, bh = 860;
      var s = Math.min(W / bw, H / bh), ox = (W - bw * s) / 2 - bx0 * s, oy = (H - bh * s) / 2 - by0 * s;
      var X = function (x) { return ox + x * s; }, Y = function (y) { return oy + y * s; };
      var inside = mouse.x > -20 && mouse.x < W + 20 && mouse.y > -20 && mouse.y < H + 20;
      hover += ((inside ? 1 : 0) - hover) * Math.min(1, dt * 0.01);
      ctx.clearRect(0, 0, W, H);
      var P = LN.map(function (n, i) {
        var px = n[0], py = n[1];
        if (mo && inside) {
          var d = Math.hypot(X(px) - mouse.x, Y(py) - mouse.y), R = Math.max(16, W * reach);
          if (d < R && d > 0.01) { var q = 1 - d / R; px += (X(px) - mouse.x) / d * q * q * push; py += (Y(py) - mouse.y) / d * q * q * push; glow[i] = Math.max(glow[i], q); }
        }
        return [px, py, n[2]];
      });
      for (var g = 0; g < glow.length; g++) glow[g] = Math.max(0, glow[g] - dt * 0.0015);
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(c, 1); ctx.lineWidth = 36 * s * wt;
      var a0 = Math.PI - 0.295, arcP = ease(ip / 0.45);
      if (arcP > 0.001) { ctx.beginPath(); ctx.arc(X(626), Y(686), 496 * s, a0, a0 + (Math.PI + 0.59) * arcP); ctx.stroke(); }
      var towerP = ease((ip - 0.08) / 0.4);
      if (towerP > 0) {
        ctx.save();
        if (towerP < 1) { var top = Y(800) - (Y(800) - Y(340)) * towerP; ctx.beginPath(); ctx.rect(0, top, W, H - top); ctx.clip(); }
        ctx.fillStyle = rgba(c, 1); ctx.lineWidth = 8 * s;
        ctx.beginPath(); ctx.moveTo(X(388), Y(345)); ctx.lineTo(X(388), Y(475)); ctx.stroke();
        [[382, 440, 394, 470], [378, 470, 398, 505], [372, 505, 404, 535], [352, 543, 424, 578], [350, 588, 426, 598], [356, 604, 420, 613], [362, 619, 414, 627]].forEach(function (r) { ctx.fillRect(X(r[0]), Y(r[1]), (r[2] - r[0]) * s, (r[3] - r[1]) * s); });
        ctx.beginPath(); ctx.moveTo(X(374), Y(627)); ctx.lineTo(X(402), Y(627)); ctx.lineTo(X(404), Y(798)); ctx.lineTo(X(372), Y(798)); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = rgba(c, 1);
      [[1, 862, 7, 12], [3, 885, 7, 12], [4, 928, 6, 11]].forEach(function (m) {
        var mp = clamp((ip - nodeAt[m[0]]) / 0.12); if (mp <= 0) return;
        var x = P[m[0]][0], y = P[m[0]][1], bxm = LN[m[0]][0];
        ctx.globalAlpha = mp;
        ctx.beginPath(); ctx.moveTo(X(x - m[2]), Y(y)); ctx.lineTo(X(x + m[2]), Y(y)); ctx.lineTo(X(bxm + m[3]), Y(m[1])); ctx.lineTo(X(bxm - m[3]), Y(m[1])); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      });
      all.forEach(function (e) {
        var pe = introDone ? 1 : ease((ip - e[3]) / EDGE_DUR); if (pe <= 0) return;
        var p = P[e[0]], q = P[e[1]], cc = ctrl(p, q, e[2]);
        ctx.strokeStyle = rgba(c, 1); ctx.lineWidth = Math.max(1, (e[2] === 's' ? 9 : 7) * s * wt);
        ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[1]));
        if (pe < 1) { // the first part of the curve only: split it at pe
          var end = bez(p, cc, q, pe);
          if (cc) ctx.quadraticCurveTo(X(p[0] + (cc[0] - p[0]) * pe), Y(p[1] + (cc[1] - p[1]) * pe), X(end[0]), Y(end[1])); else ctx.lineTo(X(end[0]), Y(end[1]));
        } else if (cc) ctx.quadraticCurveTo(X(cc[0]), Y(cc[1]), X(q[0]), Y(q[1])); else ctx.lineTo(X(q[0]), Y(q[1]));
        ctx.stroke();
      });
      if (mo && introDone) {
        var every = 1400 - hover * 1100;
        if (t - lastSpawn > every) { lastSpawn = t; spawn((Math.random() * LN.length) | 0, t, (Math.random() * 3) | 0); }
        for (var i = pulses.length - 1; i >= 0; i--) {
          var pu = pulses[i], u = (t - pu.t0) / pu.dur, e = all[pu.k], to = pu.fwd ? e[1] : e[0];
          if (u >= 1) { glow[to] = 1; pulses.splice(i, 1); if (pu.hops > 0) spawn(to, t, pu.hops - 1); continue; }
          var cc2 = ctrl(P[e[0]], P[e[1]], e[2]), uu = pu.fwd ? u : 1 - u;
          var hd = bez(P[e[0]], cc2, P[e[1]], uu);
          ctx.fillStyle = rgba(spark, 1); ctx.beginPath(); ctx.arc(X(hd[0]), Y(hd[1]), Math.max(1.4, 14 * s * ns), 0, 6.283); ctx.fill();
        }
      }
      P.forEach(function (n, i) {
        if (!n[2]) return;
        var np = introDone ? 1 : pop((ip - nodeAt[i]) / 0.12); if (np <= 0.01) return;
        var gl = glow[i], r = n[2] * s * 1.7 * ns;
        ctx.fillStyle = gl > 0.05 ? rgba(spark, Math.min(1, 0.4 + gl)) : rgba(c, 1);
        ctx.beginPath(); ctx.arc(X(n[0]), Y(n[1]), Math.max(1, r * (1 + gl * 0.35)) * np, 0, 6.283); ctx.fill();
      });
    }
    return host(canvas, draw, opts.speed, function () { return reduced() || (opts.still && introDone); });
  }

  function init() {
    var nets = document.querySelectorAll('[data-mais-net]');
    for (var i = 0; i < nets.length; i++) if (!nets[i].__maisNet) nets[i].__maisNet = net(nets[i], { speed: parseFloat(nets[i].getAttribute('data-speed')) || 0.4, ink: parseFloat(nets[i].getAttribute('data-ink')) || 0 });
    var logos = document.querySelectorAll('[data-mais-logo]');
    for (var j = 0; j < logos.length; j++) if (!logos[j].__maisNet) logos[j].__maisNet = logo(logos[j], {
      speed: parseFloat(logos[j].getAttribute('data-speed')) || 0.5, still: !logos[j].hasAttribute('data-animate'), intro: logos[j].hasAttribute('data-intro'),
      weight: parseFloat(logos[j].getAttribute('data-weight')) || 1, nodes: parseFloat(logos[j].getAttribute('data-nodes')) || 1,
      reach: parseFloat(logos[j].getAttribute('data-reach')) || 0.45, push: logos[j].hasAttribute('data-push') ? parseFloat(logos[j].getAttribute('data-push')) : 60
    });
  }
  global.MAISNet = { net: net, logo: logo, init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
