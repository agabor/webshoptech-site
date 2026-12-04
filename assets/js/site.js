/* webshop.tech one-pager: scroll-driven drawing sheets. No dependencies. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var lang = doc.lang === 'hu' ? 'hu' : 'en';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (x, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, x)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  var rnd = function (i, k) { var x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

  var COLORS = { blue: '#005bab', paper: '#f7f9fb', ink: '#191919' };
  var rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  var W = innerWidth, H = innerHeight, DPR = Math.min(2, window.devicePixelRatio || 1);
  var boardMode = false, pinned = false, rm = false, S = 1;
  var introF = 1.15;           // hero dissolve front, animated on load
  var dirty = true;

  /* ---------- language preference ---------- */
  $$('[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () { try { localStorage.setItem('lang', a.dataset.lang); } catch (e) {} });
  });
  try { localStorage.setItem('lang', lang); } catch (e) {}

  /* ---------- e-mail address assembled in the browser ---------- */
  var addr = 'gabor@webshop.tech';
  $$('[data-u][data-d]').forEach(function (a) {
    addr = a.dataset.u + '@' + a.dataset.d;
    a.href = 'mailto:' + addr;
    a.textContent = addr;
  });
  var copyBtn = $('#copy');
  if (copyBtn) {
    var label = copyBtn.textContent;
    copyBtn.addEventListener('click', function () {
      var done = function () { copyBtn.textContent = copyBtn.dataset.done; setTimeout(function () { copyBtn.textContent = label; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, function () { location.href = 'mailto:' + addr; });
      else location.href = 'mailto:' + addr;
    });
  }

  /* ---------- time in AI-assisted development (since 2022-11-30) ---------- */
  function elapsed() {
    var now = new Date();
    var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var y = now.getFullYear() - 2022;
    var anniv = Date.UTC(2022 + y, 10, 30);
    if (anniv > today) { y--; anniv = Date.UTC(2022 + y, 10, 30); }
    return { y: y, d: Math.round((today - anniv) / 864e5) };
  }
  (function () {
    var e = elapsed();
    var cy = $('#cy'), cd = $('#cd'), cyu = $('#cyu'), cdu = $('#cdu');
    if (!cy) return;
    cy.textContent = e.y; cd.textContent = e.d;
    cyu.textContent = e.y === 1 ? cyu.dataset.one : cyu.dataset.many;
    cdu.textContent = e.d === 1 ? cdu.dataset.one : cdu.dataset.many;
  })();

  /* ---------- slides ---------- */
  var slides = $$('.slide').map(function (sec, i) {
    return {
      sec: sec, id: sec.id, stage: $('.stage', sec), edge: $('canvas.edge', sec), tb: $('.tb', sec), board: $('.board', sec),
      theme: sec.dataset.theme, next: sec.dataset.next, len: parseFloat(sec.dataset.len || '2'), seed: i + 1,
      p: -1, t: -1, rv: $$('.rv[data-at]', sec), ew: 0, eh: 0
    };
  });
  var byId = {}; slides.forEach(function (s) { byId[s.id] = s; });
  var footer = $('#footer');

  /* ---------- layout ---------- */
  function layout() {
    rm = rmQuery.matches;
    W = innerWidth; H = innerHeight;
    boardMode = W >= 900 && H >= 480;
    pinned = boardMode && !rm;
    S = boardMode ? clamp(Math.min(W / 1440, H / 900), 0.5, 1.6) : 1;
    doc.classList.toggle('board-mode', boardMode);
    doc.classList.toggle('pinned', pinned);
    doc.classList.toggle('no-anim', rm);
    doc.style.setProperty('--s', S.toFixed(4));
    doc.style.setProperty('--m', clamp((W - 56) / 640, 0.3, 1).toFixed(4));
    slides.forEach(function (s) {
      s.sec.style.setProperty('--len', s.len);
      var w = s.stage.clientWidth, h = s.stage.clientHeight;
      s.edge.width = Math.round(w * DPR); s.edge.height = Math.round(h * DPR);
      s.ew = w; s.eh = h; s.t = -1; s.p = -1; s.role = '';
      s.stage.style.clipPath = '';
      s.stage.style.zIndex = pinned ? String(40 - s.seed) : '';
    });
    sizeCanvases();
    dirty = true;
  }

  /* ---------- progress ---------- */
  function progress(s) {
    if (rm) return 1;
    var r = s.sec.getBoundingClientRect();
    if (s.id === 'hero' && !pinned) return clamp(-r.top / Math.max(1, r.height));
    if (pinned) return clamp(-r.top / Math.max(1, r.height));
    return clamp((H * 0.8 - r.top) / (r.height * 0.8));
  }

  /* ---------- pixel edge between sheets ---------- */
  function drawEdge(s, t) {
    var c = s.edge, ctx = c.getContext('2d');
    var w = s.ew, h = s.eh;
    var px = boardMode ? Math.max(10, Math.round(24 * S)) : 14;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = COLORS[s.next];
    var cols = Math.ceil(w / px), pts = [];
    for (var i = 0; i < cols; i++) {
      var hc = 3 + Math.round(1.6 * Math.sin(i * 0.21 * (24 / px) + s.seed) + 1.2 * Math.sin(i * 0.55 * (24 / px) + s.seed * 2) + rnd(i, 1) * 1.4);
      var hh = hc * px + t * (h + 9 * px) * (0.92 + 0.16 * rnd(i, 9));
      hh = Math.ceil(hh / px) * px;
      if (pinned) pts.push(Math.min(w, (i + 1) * px) + 'px ' + (h - hh) + 'px', (i * px) + 'px ' + (h - hh) + 'px');
      else ctx.fillRect(i * px, h - hh, px + 0.6, hh + 1);
      if (t < 0.97) {
        if (rnd(i, 2) > 0.4) { var q = px / 2; ctx.fillRect(i * px + Math.round(rnd(i, 3) * q), h - hh - q * 1.4, q, q); }
        if (rnd(i, 4) > 0.7) { var z = px / 4; ctx.fillRect(i * px + Math.round(rnd(i, 5) * px * 0.75), h - hh - px * 1.9, z, z); }
      }
    }
    if (pinned) s.stage.style.clipPath = 'polygon(0 0,' + w + 'px 0,' + pts.reverse().join(',') + ')';
    if (s.tb) s.tb.style.opacity = String(1 - clamp((t - 0.1) / 0.3));
  }

  /* ---------- reveal helper ---------- */
  function reveals(s, p) {
    s.rv.forEach(function (el) { el.classList.toggle('in', p >= parseFloat(el.dataset.at) - 0.3); });
  }

  /* ---------- dimension lines (SVG) ---------- */
  function buildDims(svg, list) {
    var NS = 'http://www.w3.org/2000/svg';
    function mk(parent, name, attrs) {
      var e = document.createElementNS(NS, name);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      parent.appendChild(e); return e;
    }
    return list.map(function (d) {
      var g = mk(svg, 'g', {});
      var m, ticks = [];
      if (d.k === 'h') {
        (d.ext || []).forEach(function (x) { mk(g, 'line', { class: 'dx', x1: x, y1: d.extFrom, x2: x, y2: d.y }); });
        m = mk(g, 'line', { class: 'dl', pathLength: 1, x1: d.x1, y1: d.y, x2: d.x2, y2: d.y });
        [d.x1, d.x2].forEach(function (x) { mk(g, 'line', { class: 'dt', x1: x - 9, y1: d.y + 9, x2: x + 9, y2: d.y - 9 }); });
        var th = mk(g, 'text', { class: 'dtx', x: (d.x1 + d.x2) / 2, y: d.ly + 11 }); th.textContent = d.t;
      } else {
        m = mk(g, 'line', { class: 'dl', pathLength: 1, x1: d.x, y1: d.y1, x2: d.x, y2: d.y2 });
        [d.y1, d.y2].forEach(function (y) { mk(g, 'line', { class: 'dt', x1: d.x - 9, y1: y + 9, x2: d.x + 9, y2: y - 9 }); });
        var cy = (d.y1 + d.y2) / 2;
        var tv = mk(g, 'text', { class: 'dtx', x: d.lx, y: cy, transform: 'rotate(90 ' + d.lx + ' ' + cy + ')' }); tv.textContent = d.t;
      }
      return { d: d, g: g, m: m };
    });
  }
  function updateDims(items, p) {
    items.forEach(function (it) {
      var f = clamp((p - it.d.from) / (it.d.to - it.d.from));
      it.m.style.strokeDashoffset = String(1 - f);
      it.g.classList.toggle('dn', f >= 0.98);
    });
  }

  /* ---------- wireframe shop ---------- */
  function buildShop(root, full) {
    root.innerHTML = '<div class="bar"><i></i><i></i><i></i><u></u></div><div class="ct"></div>';
    var ct = root.lastChild, parts = [], cells = [], nums = [];
    function add(cls, l, t, w, h, th) {
      var d = document.createElement('div');
      d.className = 'part ' + cls + (full ? ' on' : '');
      d.style.left = l + 'px'; d.style.top = t + 'px'; d.style.width = w + 'px';
      if (h) d.style.height = h + 'px';
      d.dataset.th = th; ct.appendChild(d); parts.push(d); return d;
    }
    var box = function (l, t, w, h, th, x) { return add('box' + (x ? ' ' + x : ''), l, t, w, h, th); };
    var ln = function (l, t, w, th) { return add('ln', l, t, w, 0, th); };
    function grid(x, y, w, h, s, prob, k, a, b, parentTh) {
      for (var i = 0; i < w / s; i++) for (var j = 0; j < h / s; j++) {
        if (rnd(i * 31 + j, k) >= prob) continue;
        var c = document.createElement('div');
        c.className = 'cell';
        c.style.cssText = 'left:' + (x + i * s) + 'px;top:' + (y + j * s) + 'px;width:' + (s - 2) + 'px;height:' + (s - 2) + 'px';
        c.dataset.a = lerp(a, b, rnd(i * 17 + j, k + 5)); c.dataset.b = parentTh;
        ct.appendChild(c); cells.push(c);
      }
    }
    function num(l, t, n, th) {
      var d = document.createElement('div'); d.className = 'num' + (full ? '' : ''); d.style.left = l + 'px'; d.style.top = t + 'px';
      d.textContent = n; d.dataset.th = th; ct.appendChild(d); nums.push(d);
    }
    if (full) {
      box(16, 12, 605, 34, 0); box(16, 62, 605, 110, 0);
      [16, 224, 432].forEach(function (x) { box(x, 188, 190, 100, 0); ln(x, 304, 140, 0); ln(x, 318, 80, 0); });
      box(16, 350, 605, 28, 0);
    } else {
      box(16, 12, 605, 34, 0.08);
      box(16, 62, 420, 110, 0.2); box(436, 62, 185, 110, 0.5, 'rnb');
      box(16, 188, 190, 100, 0.3); ln(16, 304, 140, 0.36); ln(16, 318, 80, 0.38);
      box(224, 188, 190, 100, 0.62); ln(224, 304, 140, 0.68); ln(224, 318, 80, 0.7);
      box(432, 188, 190, 100, 0.82); ln(432, 304, 140, 0.86); ln(432, 318, 80, 0.88);
      box(16, 350, 605, 28, 0.92);
      grid(436, 62, 185, 110, 18, 0.45, 23, 0.22, 0.46, 0.5);
      grid(224, 188, 190, 100, 19, 0.55, 21, 0.34, 0.58, 0.62);
      grid(432, 188, 190, 100, 19, 0.35, 22, 0.52, 0.78, 0.82);
      num(596, 1, '1', 0.1); num(405, 51, '2', 0.22); num(195, 177, '3', 0.32);
    }
    return {
      update: function (p) {
        parts.forEach(function (d) { d.classList.toggle('on', p >= parseFloat(d.dataset.th)); });
        cells.forEach(function (c) { c.classList.toggle('on', p >= parseFloat(c.dataset.a) && p < parseFloat(c.dataset.b)); });
        nums.forEach(function (d) { d.classList.toggle('on', p >= parseFloat(d.dataset.th)); });
      }
    };
  }

  /* ---------- canvas helpers ---------- */
  var melt = $('#melt'), meltCtx = melt && melt.getContext('2d'), meltW = 0, meltH = 0;
  var alien = $('#alien'), alienCtx = alien && alien.getContext('2d'), alienZ = 1;
  function sizeCanvases() {
    var z = boardMode ? S * DPR : DPR;
    if (melt) {
      meltW = melt.offsetWidth; meltH = melt.offsetHeight;
      melt.width = Math.round(meltW * z); melt.height = Math.round(meltH * z); melt._z = z;
    }
    if (alien) {
      var m = boardMode ? 1 : clamp((W - 56) / 760, 0.3, 1);
      alienZ = (boardMode ? S : m) * DPR;
      alien.width = Math.round(760 * alienZ); alien.height = Math.round(420 * alienZ);
      alien.style.width = (boardMode ? 760 : Math.round(760 * m)) + 'px';
      alien.style.height = (boardMode ? 420 : Math.round(420 * m)) + 'px';
    }
  }

  /* ---------- hero ---------- */
  function drawHero(p) {
    if (!melt || !meltW) return;
    var ctx = meltCtx, z = melt._z;
    ctx.setTransform(z, 0, 0, z, 0, 0);
    ctx.clearRect(0, 0, meltW, meltH);
    var front = lerp(introF, -0.2, p);
    var C = 20, cols = Math.ceil(meltW / C), rows = Math.ceil(meltH / C);
    ctx.fillStyle = COLORS.blue;
    for (var i = 0; i < cols; i++) {
      var xf = (i * C + C / 2) / meltW;
      for (var j = 0; j < rows; j++) {
        if (xf > front + (rnd(i * 9 + j, 7) - 0.5) * 0.36) ctx.fillRect(i * C, j * C, C + 0.5, C + 0.5);
      }
    }
    for (var k = 0; k < 30; k++) {
      var big = rnd(k, 11) > 0.55, s = big ? 20 : 10;
      var x = (Math.max(front, -0.1) + 0.06 + rnd(k, 12) * 0.34) * meltW + p * 260 * (0.4 + rnd(k, 15));
      var y = rnd(k, 13) * (meltH - s);
      var a = (0.3 + 0.7 * rnd(k, 14)) * (1 - p * 0.85);
      if (a <= 0.02) continue;
      ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s, s);
    }
  }

  /* ---------- slide 3: pixel aliens ---------- */
  var SP = [
    ['X.......X', '.X.XXX.X.', '..XXXXX..', '.XX.X.XX.', 'XXXXXXXXX', 'X.XXXXX.X', '..X...X..'],
    ['..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.X.XXX.X.', 'X.X...X.X', '.X.....X.'],
    ['...XXX...', '..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.XX...XX.', 'X.......X']
  ];
  var order = [];
  [2, 1, 0].forEach(function (row) { for (var col = 0; col < 6; col++) order.push({ row: row, col: col, k: order.length }); });
  var s3data = $('#s3data'), types = [], typesUp = [];
  if (s3data) { types = JSON.parse(s3data.dataset.types); typesUp = JSON.parse(s3data.dataset.up); }
  var logEl = $('#logl'), cntEl = $('#cnt'), tlabel = $('#tlabel'), logKey = '';
  var TOTAL = 18;
  var ax = function (o) { return 20 + o.col * 120; }, ay = function (o) { return 30 + o.row * 100; };
  var tcx = function (o) { return ax(o) + 27; }, tcy = function (o) { return ay(o) + 21; };
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function stamp(k) { var s = 22 * 3600 + 41 * 60 + 7 + k * 3; return pad(Math.floor(s / 3600) % 24) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }

  function drawAliens(p) {
    if (!alien) return;
    var ctx = alienCtx;
    ctx.setTransform(alienZ, 0, 0, alienZ, 0, 0);
    ctx.clearRect(0, 0, 760, 420);
    var q = clamp((p - 0.04) / 0.9) * TOTAL, n = Math.min(TOTAL, Math.floor(q)), u = n >= TOTAL ? 0 : q - n;
    var cur = n < TOTAL ? order[n] : null;
    var prev = n > 0 ? order[n - 1] : order[0];
    var fromX = tcx(prev), toX = cur ? tcx(cur) : 347;
    var cx = lerp(fromX, toX, ease(clamp(cur ? u / 0.4 : 1)));
    var U = 6;
    order.forEach(function (o) {
      var dead = o.k < n || (o.k === n && u >= 0.72);
      var x0 = ax(o), y0 = ay(o);
      if (dead) {
        ctx.fillStyle = 'rgba(255,255,255,.25)';
        for (var d = 0; d < 6; d++) ctx.fillRect(x0 + Math.round(rnd(o.k, d) * 54), y0 + Math.round(rnd(o.k, d + 20) * 42), 4, 4);
        return;
      }
      var target = cur && o.k === n && u > 0.45;
      ctx.fillStyle = target ? '#7caad3' : '#ffffff';
      var g = SP[(o.row + o.col) % 3];
      for (var yy = 0; yy < 7; yy++) for (var xx = 0; xx < 9; xx++) {
        if (g[yy].charAt(xx) !== 'X') continue;
        if (target && rnd(xx * 7 + yy + o.k, 40) > 0.75 + (0.25 - 0.25 * clamp((u - 0.45) / 0.27))) continue;
        ctx.fillRect(x0 + xx * U, y0 + yy * U, U - 1, U - 1);
      }
    });
    if (cur) {
      var tx = tcx(cur), ty = tcy(cur);
      if (u > 0.2 && u < 0.72) {
        var ra = clamp((u - 0.2) / 0.15);
        ctx.strokeStyle = 'rgba(124,170,211,' + ra.toFixed(2) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(tx, ty, 48, 0, 6.2832); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx - 68, ty); ctx.lineTo(tx + 68, ty); ctx.moveTo(tx, ty - 68); ctx.lineTo(tx, ty + 68); ctx.stroke();
      }
      if (u >= 0.45 && u < 0.72) {
        ctx.strokeStyle = '#7caad3'; ctx.setLineDash([4, 4]); ctx.beginPath();
        ctx.moveTo(cx + 0.5, 328); ctx.lineTo(cx + 0.5, ty + 48); ctx.stroke(); ctx.setLineDash([]);
      }
      if (u >= 0.72) {
        var b = (u - 0.72) / 0.28;
        ctx.fillStyle = 'rgba(124,170,211,' + (1 - b).toFixed(2) + ')';
        for (var r = 0; r < 12; r++) {
          var a = r / 12 * 6.2832, rad = 14 + 52 * b, s = 8 - 4 * b;
          ctx.fillRect(tx + Math.cos(a) * rad - s / 2, ty + Math.sin(a) * rad * 0.8 - s / 2, s, s);
        }
      }
    }
    // cannon
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 27, 350, 54, 12); ctx.fillRect(cx - 12, 344, 24, 6);
    ctx.fillStyle = '#7caad3'; ctx.fillRect(cx - 3, 332, 6, 12);

    // text parts
    var done = n + (n < TOTAL && u >= 0.72 ? 1 : 0);
    if (cntEl) cntEl.textContent = Math.min(TOTAL, done) + ' / ' + TOTAL;
    if (tlabel) {
      if (cur && u > 0.2 && u < 0.72) {
        tlabel.textContent = typesUp[n % typesUp.length];
        tlabel.style.left = (640 + tcx(cur)) + 'px'; tlabel.style.top = (120 + ay(cur) - 34) + 'px'; tlabel.style.opacity = 1;
      } else tlabel.style.opacity = 0;
    }
    var analysing = cur && u > 0.2 && u < 0.72;
    var key = done + ':' + (analysing ? n : -1);
    if (logEl && key !== logKey) {
      logKey = key;
      var rows = [], from = Math.max(0, done - (analysing ? 3 : 4));
      for (var k = from; k < done; k++) rows.push('<div>' + stamp(k) + ' &nbsp;' + types[k % types.length] + ' &nbsp;<span class="dim">' + s3data.dataset.blocked + '</span></div>');
      if (analysing) rows.push('<div class="cur">' + stamp(n) + ' &nbsp;' + types[n % types.length] + ' &nbsp;' + s3data.dataset.analysing + '</div>');
      logEl.innerHTML = rows.join('');
    }
  }

  /* ---------- slide 5: outlined pixel squares ---------- */
  var pxs = $('#pxs'), sqs = [];
  if (pxs) {
    for (var k = 0; k < 30; k++) {
      var sq = document.createElement('i'); sq.className = 'sq';
      var s = rnd(k, 63) > 0.5 ? 20 : 10;
      sq.style.cssText = 'left:' + Math.round(rnd(k, 61) * 380) + 'px;top:' + Math.round(rnd(k, 62) * 80) + 'px;width:' + s + 'px;height:' + s + 'px';
      sq.dataset.at = (0.3 + 0.4 * rnd(k, 61)).toFixed(2); sq.dataset.o = (0.2 + 0.8 * rnd(k, 64)).toFixed(2);
      pxs.appendChild(sq); sqs.push(sq);
    }
  }

  /* ---------- per-slide setup ---------- */
  var shop1, shop2, dims2, dims4;
  var elShop1 = $('#shop1'), elShop2 = $('#shop2');
  if (elShop1) shop1 = buildShop(elShop1, false);
  if (elShop2) shop2 = buildShop(elShop2, true);
  var dsv = $('#dims2');
  if (dsv) dims2 = buildDims(dsv, [
    { k: 'h', x1: 700, x2: 1340, y: 128, t: '1280 PX', ly: 104, from: 0.12, to: 0.3 },
    { k: 'v', x: 1392, y1: 150, y2: 610, t: '800 PX', lx: 1410, from: 0.2, to: 0.4 },
    { k: 'v', x: 676, y1: 246, y2: 357, t: dsv.dataset.hero, lx: 656, from: 0.28, to: 0.46 },
    { k: 'h', x1: 926, x2: 1116, y: 640, t: dsv.dataset.card, ly: 654, from: 0.36, to: 0.56, ext: [926, 1116], extFrom: 480 }
  ]);
  var d4 = $('#dims4');
  if (d4) dims4 = buildDims(d4, [
    { k: 'v', x: 990, y1: 130, y2: 590, t: '460', lx: 977, from: 0.25, to: 0.5 },
    { k: 'h', x1: 1010, x2: 1376, y: 650, t: '366', ly: 666, from: 0.3, to: 0.55 }
  ]);
  var revEl = $('#rev');
  var nf = new Intl.NumberFormat(lang === 'hu' ? 'hu-HU' : 'en-US');
  function fmtRev(v) { var s = nf.format(Math.round(v)); return lang === 'hu' ? s + ' €' : '€' + s; }

  function updateSlide(s, p) {
    reveals(s, p);
    switch (s.id) {
      case 'hero': drawHero(rm ? 0 : p); break;
      case 's1':
        shop1 && shop1.update(p);
        var bp = $('#build'); if (bp) bp.textContent = Math.round(clamp(p / 0.92) * 100) + '%';
        break;
      case 's2':
        dims2 && updateDims(dims2, p);
        if (revEl) revEl.textContent = p >= 0.62 ? revEl.dataset.final : fmtRev(16236972 * ease(clamp(p / 0.6)));
        break;
      case 's3': drawAliens(p); break;
      case 's4': dims4 && updateDims(dims4, p); break;
      case 's5':
        sqs.forEach(function (q) { q.style.opacity = p >= parseFloat(q.dataset.at) ? q.dataset.o : 0; });
        break;
    }
  }

  /* ---------- header theme ---------- */
  var theme = '';
  function updateTheme() {
    var y = Math.min(48, H / 2), t = 'blue';
    var all = slides.map(function (s) { return { el: s.sec, th: s.t > 0.93 ? s.next : s.theme }; });
    if (footer) all.push({ el: footer, th: 'ink' });
    for (var i = 0; i < all.length; i++) {
      var r = all[i].el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { t = all[i].th; break; }
    }
    if (t !== theme) { theme = t; document.body.dataset.theme = t; }
  }

  /* ---------- frame ---------- */
  function frame() {
    if (pinned) {
      var cur = slides.length;
      for (var i = 0; i < slides.length; i++) { if (slides[i].sec.getBoundingClientRect().bottom > 0) { cur = i; break; } }
      slides.forEach(function (s, i) {
        var vis = i === cur || i === cur + 1;
        s.stage.classList.toggle('vis', vis);
        if (!vis) return;
        // the next sheet is already fully drawn when it is uncovered
        var p = i === cur ? progress(s) : 0;
        var t = i === cur ? ease(clamp((p - 0.86) / 0.14)) : 0;
        if (p !== s.p) { s.p = p; updateSlide(s, p); }
        var role = i === cur ? 'cur' : 'next';
        if (t !== s.t || role !== s.role) {
          s.t = t; s.role = role;
          if (i === cur) drawEdge(s, t);
          else { s.stage.style.clipPath = ''; s.edge.getContext('2d').clearRect(0, 0, s.edge.width, s.edge.height); if (s.tb) s.tb.style.opacity = '0'; }
        }
      });
    } else {
      slides.forEach(function (s) {
        var r = s.sec.getBoundingClientRect();
        if (r.bottom < -50 || r.top > H + 50) return;       // off screen
        var p = progress(s);
        if (p !== s.p) { s.p = p; updateSlide(s, p); }
        if (s.t !== 0) { s.t = 0; drawEdge(s, 0); }
      });
    }
    updateTheme();
  }
  var running = false;
  function tick() {
    running = false;
    frame();
    if (introF > 0.421) {
      introF = Math.max(0.42, introF - (introF - 0.42) * 0.045 - 0.0012);
      slides[0].p = -1; running = true; requestAnimationFrame(tick);
    }
  }
  function request() { if (!running) { running = true; requestAnimationFrame(tick); } }

  /* ---------- navigation ---------- */
  var GO = { hero: 0, s1: 0.8, s2: 0.6, s3: 0.84, s4: 0.6, s5: 0.5 };
  function go(id) {
    var s = byId[id]; if (!s) return;
    var top = s.sec.getBoundingClientRect().top + window.scrollY;
    var off = pinned ? GO[id] * s.sec.offsetHeight : 0;
    window.scrollTo({ top: top + off, behavior: rm ? 'auto' : 'smooth' });
  }
  var menu = $('#menu'), mbtn = $('.menu-btn');
  function setMenu(open) {
    menu.hidden = !open;
    mbtn.setAttribute('aria-expanded', String(open));
    mbtn.textContent = open ? mbtn.dataset.close : mbtn.dataset.open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { document.body.dataset.theme = 'blue'; $('a', menu).focus(); } else { theme = ''; request(); }
  }
  mbtn.addEventListener('click', function () { setMenu(menu.hidden); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); mbtn.focus(); } });
  $$('[data-go]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var wasOpen = !menu.hidden;
      if (wasOpen) setMenu(false);
      go(a.dataset.go);
    });
  });

  /* ---------- init ---------- */
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { layout(); request(); });
  if (rmQuery.addEventListener) rmQuery.addEventListener('change', function () { layout(); request(); });
  layout();
  if (rm) introF = 0.42;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sizeCanvases(); slides.forEach(function (s) { s.p = -1; }); request(); });
  request();
})();
