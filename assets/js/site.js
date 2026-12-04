/* webshop.tech one-pager. No dependencies.
   Desktop ("board mode"): every section is a frame the size of the window with a 1440-wide drawing
   board scaled into it. The drafting grid ("paper") moves all the time at about a third of the
   scroll. A frame scrolls in and, in the sections marked data-scroll, sticks while its text blocks
   scroll through it one after another (in at the bottom, out at the top); then the frame scrolls on.
   The whole page has one colour at a time. One webshop window stays still while the first four
   sections pass: it builds up on load, shows the client logos, gets measured, and is attacked by
   pixel aliens. Phones and "reduce motion" get a plain scrolling layout with the window pinned
   under the header. */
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
  var boardMode = false, motion = false, rm = false, S = 1;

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
    var copyLabel = copyBtn.textContent;
    copyBtn.addEventListener('click', function () {
      var done = function () { copyBtn.textContent = copyBtn.dataset.done; setTimeout(function () { copyBtn.textContent = copyLabel; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, function () { location.href = 'mailto:' + addr; });
      else location.href = 'mailto:' + addr;
    });
  }

  /* ---------- time in AI-assisted development (since 2022-11-30) ---------- */
  (function () {
    var now = new Date();
    var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var y = now.getFullYear() - 2022;
    var anniv = Date.UTC(2022 + y, 10, 30);
    if (anniv > today) { y--; anniv = Date.UTC(2022 + y, 10, 30); }
    var d = Math.round((today - anniv) / 864e5);
    var cy = $('#cy'), cd = $('#cd'), cyu = $('#cyu'), cdu = $('#cdu');
    if (!cy) return;
    cy.textContent = y; cd.textContent = d;
    cyu.textContent = y === 1 ? cyu.dataset.one : cyu.dataset.many;
    cdu.textContent = d === 1 ? cdu.dataset.one : cdu.dataset.many;
  })();

  /* ---------- sections ---------- */
  var slides = $$('.slide').map(function (sec, i) {
    return {
      sec: sec, id: sec.id, stage: $('.stage', sec), tb: $('.tb', sec), board: $('.board', sec),
      theme: sec.dataset.theme, next: sec.dataset.next, scroll: !!sec.dataset.scroll, pinLen: 0, seed: i + 1,
      blks: $$('.blk', sec).map(function (el) { return { el: el, h: 0, start: 0, len: 0, st: 0 }; }),
      depth: $$('[data-depth]', sec).map(function (el) { return { el: el, k: parseFloat(el.dataset.depth) }; }),
      p: -1
    };
  });
  var byId = {}; slides.forEach(function (s) { byId[s.id] = s; });
  var footer = $('#footer');

  /* ---------- layout ---------- */
  function layout() {
    rm = rmQuery.matches;
    W = innerWidth; H = innerHeight;
    boardMode = W >= 900 && H >= 480 && !rm;
    motion = boardMode;
    S = boardMode ? clamp(Math.min(W / 1440, H / 900), 0.5, 1.6) : 1;
    doc.classList.toggle('board-mode', boardMode);
    doc.classList.toggle('pinned', motion);
    doc.classList.toggle('no-anim', rm);
    doc.style.setProperty('--s', S.toFixed(4));
    doc.style.setProperty('--m', clamp((W - 56) / 640, 0.3, 1).toFixed(4));
    var T0 = 96 * S, B0 = H - 20;                           // visible part of a frame: under the header .. frame bottom
    slides.forEach(function (s) {
      s.stage.style.height = boardMode ? H + 'px' : '';
      if (!motion) s.depth.forEach(function (d) { d.el.style.transform = ''; });
      s.p = -1;
      s.blks.forEach(function (b) { b.el.style.top = ''; b.el.style.visibility = ''; b.h = b.el.offsetHeight; });
      if (boardMode && s.scroll) {
        // every block gets its own stretch of scrolling, one after another, so only one is in the frame;
        // the frame sticks for all of them
        var acc = 0;
        s.blks.forEach(function (b) { b.start = acc; b.len = Math.round((B0 - T0 + b.h * S) * BLOCK_SCROLL); acc += b.len; b.el.classList.add('in'); });
        s.pinLen = acc;
        s.sec.style.height = (H + s.pinLen) + 'px';
      } else {
        s.pinLen = 0; s.sec.style.height = '';
      }
    });
    layoutDock();
    sizeCanvases();
  }

  /* progress of a section through the window: 0 = its top enters at the bottom, 1 = its bottom leaves at the top */
  function progress(r) {
    if (rm) return 1;
    return clamp((H - r.top) / (H + r.height));
  }

  /* ---------- parallax ---------- */
  function parallax(s, r) {
    if (!motion) return;
    var sr = s.stage.getBoundingClientRect();
    var d = (sr.top + sr.height / 2 - H / 2) / S;            // board px from the window centre
    s.depth.forEach(function (o) { o.el.style.transform = 'translate3d(0,' + (d * o.k).toFixed(1) + 'px,0)'; });
  }

  /* ---------- text blocks ---------- */
  // sections that do not stick: a block slides in when it reaches the lower part of the window
  function reveals(s) {
    s.blks.forEach(function (b) { b.el.classList.toggle('in', rm || b.el.getBoundingClientRect().top < H * 0.86); });
  }
  // sticking sections: the blocks pass through the frame one after another. Within its stretch a
  // block comes in fast, slows down to almost a stop in the middle of the frame, then leaves fast.
  var BLOCK_SCROLL = 1.5;                                  // scroll distance per block, relative to its path
  function glide(t) { var x = t - 0.5; return 0.5 + 3.2 * x * x * x + 0.2 * x; }   // 0..1, slope 0.2 in the middle
  function scrollBlocks(s, r) {
    var u = clamp(-r.top, 0, s.pinLen);
    var bt = s.board.getBoundingClientRect().top, T0 = 96 * S, B0 = H - 20;
    var ft = s.stage.getBoundingClientRect().top;          // the frame's own top (0 while it sticks)
    s.blks.forEach(function (b) {
      var t = clamp((u - b.start) / b.len);
      var path = B0 - T0 + b.h * S;                        // from just below the frame to just under the header
      b.st = ft + B0 - glide(t) * path;
      // outside its own stretch a block waits out of sight (below before, above after)
      b.el.style.visibility = t > 0 && t < 1 ? '' : 'hidden';
      b.el.style.top = ((b.st - bt) / S).toFixed(1) + 'px';
    });
    return s.pinLen ? u / s.pinLen : 0;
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
      var g = mk(svg, 'g', {}), m;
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
      var d = document.createElement('div'); d.className = 'num'; d.style.left = l + 'px'; d.style.top = t + 'px';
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

  /* ---------- hero: the shop builds up once, on load ---------- */
  var shop1 = $('#shop1') && buildShop($('#shop1'), false);
  var buildEl = $('#build');
  function setBuild(k) {
    if (!shop1) return;
    shop1.update(k >= 1 ? 1 : k * 0.995);
    if (buildEl) buildEl.textContent = Math.round(clamp(k / 0.92) * 100) + '%';
  }
  var built = false;
  function finishBuild() { if (!built) { built = true; setBuild(1); } }
  function runBuild() {
    if (rm) { finishBuild(); return; }
    setBuild(0);
    var t0 = null, DUR = 2600;
    function step(ts) {
      if (built) return;
      if (t0 === null) t0 = ts;
      var k = clamp((ts - t0) / DUR);
      setBuild(k);
      if (k < 1) requestAnimationFrame(step); else built = true;
    }
    setTimeout(function () { requestAnimationFrame(step); }, 350);
  }

  /* ---------- section 1: client logos in columns, moving with the scroll ---------- */
  var colsEl = $('#cols'), cols = [];
  var LOGO_STEP = 130;                                   // cell 110 + gap 20 (board px)
  if (colsEl) {
    var logos = $$('.clients img').map(function (img) { return { src: img.getAttribute('src'), alt: img.alt }; });
    var n = logos.length;
    for (var c = 0; c < 3; c++) {
      var col = document.createElement('div'); col.className = 'col';
      for (var rep = 0; rep < 2; rep++) for (var j = 0; j < n; j++) {
        var idx = (j + c * 2) % n;
        var cell = document.createElement('div'); cell.className = 'lc';
        cell.innerHTML = '<span>C-' + ('0' + (idx + 1)).slice(-2) + '</span><img alt="" loading="lazy" src="' + logos[idx].src + '">';
        col.appendChild(cell);
      }
      colsEl.appendChild(col);
      cols.push({ el: col, dir: c % 2 ? 1 : -1, speed: 900 + c * 200, phase: c * 260, loop: n * LOGO_STEP });
    }
  }
  function updateCols(p) {
    cols.forEach(function (o) {
      var v = (o.phase + p * o.speed) % o.loop;
      var y = o.dir < 0 ? -v : -(o.loop - v);
      o.el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
    });
  }

  /* ---------- canvases ---------- */
  var alien = $('#alien'), alienCtx = alien && alien.getContext('2d'), alienZ = 1;
  var AS = 0.82, AX = 752, AY = 190;                     // alien field: scale and position in the window (board px)
  function sizeCanvases() {
    if (alien) {
      alienZ = (boardMode ? S : dockScale) * AS * DPR;
      alien.width = Math.round(760 * alienZ); alien.height = Math.round(420 * alienZ);
    }
  }

  /* ---------- pinned webshop window ---------- */
  var dock = $('#dock'), dockIn = $('#dockin'), dboard = $('#dboard'), dockScale = 1;
  var DOCK_IDS = ['hero', 's1', 's2', 's3'];
  function layoutDock() {
    if (!dock) return;
    if (boardMode) {
      dboard.style.transform = ''; dockIn.style.height = ''; doc.style.removeProperty('--dh');
    } else {
      // phones: show the window area of the board (x 730..1390, y 100..650) across the screen width
      dockScale = clamp(Math.min((W - 24) / 660, H * 0.42 / 550), 0.3, 1);
      dboard.style.transform = 'translate(' + ((W - 660 * dockScale) / 2 - 730 * dockScale).toFixed(1) + 'px,' + (-100 * dockScale).toFixed(1) + 'px) scale(' + dockScale.toFixed(4) + ')';
      var dh = Math.round(550 * dockScale);
      dockIn.style.height = dh + 'px';
      doc.style.setProperty('--dh', dh + 'px');
    }
  }
  function updateDock() {
    if (!dock) return;
    var y = boardMode ? H * 0.55 : dockIn.getBoundingClientRect().bottom + 40;
    var ph = 'hero';
    DOCK_IDS.forEach(function (id) {
      var s = byId[id]; if (!s) return;
      if (s.sec.getBoundingClientRect().top <= y) ph = id;
    });
    if (ph !== dock.dataset.ph) { dock.dataset.ph = ph; if (ph !== 'hero') finishBuild(); }
  }

  /* ---------- section 3: pixel aliens ---------- */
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
    var q = p * TOTAL, n = Math.min(TOTAL, Math.floor(q)), u = n >= TOTAL ? 0 : q - n;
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
    ctx.fillStyle = '#ffffff';                              // cannon
    ctx.fillRect(cx - 27, 350, 54, 12); ctx.fillRect(cx - 12, 344, 24, 6);
    ctx.fillStyle = '#7caad3'; ctx.fillRect(cx - 3, 332, 6, 12);

    var done = n + (n < TOTAL && u >= 0.72 ? 1 : 0);
    if (cntEl) cntEl.textContent = Math.min(TOTAL, done) + ' / ' + TOTAL;
    if (tlabel) {
      if (cur && u > 0.2 && u < 0.72) {
        tlabel.textContent = typesUp[n % typesUp.length];
        tlabel.style.left = (AX + tcx(cur) * AS) + 'px'; tlabel.style.top = (AY + (ay(cur) - 34) * AS) + 'px'; tlabel.style.opacity = 1;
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
  // shooting starts when the protection section's top passes 60% of the window and ends when the
  // pinned window lets go (the section's bottom reaches the bottom of the window)
  function alienProgress(s, r) {
    if (rm) return 1;
    if (boardMode && s.scroll) return s.p;                  // the whole time the frame sticks
    return clamp((0.6 * H - r.top) / Math.max(1, r.height - 0.4 * H));
  }

  /* ---------- section 5: outlined pixel squares ---------- */
  var pxs = $('#pxs'), sqs = [];
  if (pxs) {
    for (var k = 0; k < 30; k++) {
      var sq = document.createElement('i'); sq.className = 'sq';
      var sz = rnd(k, 63) > 0.5 ? 20 : 10;
      sq.style.cssText = 'left:' + Math.round(rnd(k, 61) * 380) + 'px;top:' + Math.round(rnd(k, 62) * 80) + 'px;width:' + sz + 'px;height:' + sz + 'px';
      sq.dataset.at = (0.18 + 0.25 * rnd(k, 61)).toFixed(2); sq.dataset.o = (0.2 + 0.8 * rnd(k, 64)).toFixed(2);
      pxs.appendChild(sq); sqs.push(sq);
    }
  }

  /* ---------- per-section setup ---------- */
  if ($('#shop2')) buildShop($('#shop2'), true);
  var dims2, dims4;
  var dsv = $('#dims2');
  if (dsv) dims2 = buildDims(dsv, [
    { k: 'h', x1: 740, x2: 1380, y: 128, t: '1280 PX', ly: 104, from: 0.03, to: 0.15 },
    { k: 'v', x: 1408, y1: 150, y2: 610, t: '800 PX', lx: 1426, from: 0.1, to: 0.22 },
    { k: 'v', x: 716, y1: 246, y2: 357, t: dsv.dataset.hero, lx: 696, from: 0.17, to: 0.29 },
    { k: 'h', x1: 966, x2: 1156, y: 640, t: dsv.dataset.card, ly: 654, from: 0.24, to: 0.36, ext: [966, 1156], extFrom: 480 }
  ]);
  var d4 = $('#dims4');
  if (d4) dims4 = buildDims(d4, [
    { k: 'v', x: 990, y1: 130, y2: 590, t: '460', lx: 977, from: 0.2, to: 0.36 },
    { k: 'h', x1: 1010, x2: 1376, y: 650, t: '366', ly: 666, from: 0.26, to: 0.42 }
  ]);
  var revEl = $('#rev');
  var nf = new Intl.NumberFormat(lang === 'hu' ? 'hu-HU' : 'en-US');
  function fmtRev(v) { var s = nf.format(Math.round(v)); return lang === 'hu' ? s.replace(/\s/g, ' ') + ' €' : '€' + s; }

  function updateSlide(s, p, r) {
    switch (s.id) {
      case 's1': updateCols(p); break;
      case 's2':
        dims2 && updateDims(dims2, p);
        // the income counts up while its block rises through the lower part of the frame
        var rb = s.blks[1], k = boardMode && rb ? clamp((H * 0.95 - rb.st) / (H * 0.4)) : clamp((p - 0.12) / 0.3);
        if (revEl) revEl.textContent = k >= 1 ? revEl.dataset.final : fmtRev(16236972 * ease(k));
        break;
      case 's3': s.p = p; drawAliens(alienProgress(s, r)); break;
      case 's4': dims4 && updateDims(dims4, p); break;
      case 's5':
        sqs.forEach(function (q) { q.style.opacity = p >= parseFloat(q.dataset.at) ? q.dataset.o : 0; });
        break;
    }
  }

  /* ---------- header colour follows the section under it ---------- */
  var theme = '';
  function setTheme(t) { theme = t; document.body.dataset.theme = t; document.body.className = 'th-' + t; }
  function updateTheme() {
    var y = H * 0.5, t = 'blue';
    var all = slides.map(function (s) { return { el: s.stage, th: s.theme, s: s }; });
    if (footer) all.push({ el: footer, th: 'ink' });
    for (var i = 0; i < all.length; i++) {
      var r = all[i].el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) {
        t = all[i].th;
        break;
      }
    }
    if (t !== theme) setTheme(t);
  }

  /* ---------- frame ---------- */
  var bgl = $('.bgl');
  function frame() {
    if (bgl) bgl.style.backgroundPosition = motion ? '0 ' + (-window.scrollY * 0.3).toFixed(1) + 'px' : '';
    slides.forEach(function (s) {
      var r = s.sec.getBoundingClientRect();
      if (r.bottom < -50 || r.top > H + 50) return;       // off screen
      var p;
      if (boardMode && s.scroll) p = scrollBlocks(s, r);
      else { p = progress(r); reveals(s); }
      parallax(s, r);
      if (p !== s.p) { s.p = p; updateSlide(s, p, r); }
    });
    updateDock();
    updateTheme();
  }
  var running = false;
  function tick() { running = false; frame(); }
  function request() { if (!running) { running = true; requestAnimationFrame(tick); } }

  /* ---------- navigation ---------- */
  function go(id) {
    var s = byId[id]; if (!s) return;
    var top = id === 'hero' ? 0 : s.sec.getBoundingClientRect().top + window.scrollY;
    if (boardMode && s.scroll && s.blks[0]) top += Math.round(s.blks[0].len / 2);   // first block resting in the frame
    window.scrollTo({ top: top, behavior: rm ? 'auto' : 'smooth' });
  }
  var menu = $('#menu'), mbtn = $('.menu-btn');
  function setMenu(open) {
    menu.hidden = !open;
    mbtn.setAttribute('aria-expanded', String(open));
    mbtn.textContent = open ? mbtn.dataset.close : mbtn.dataset.open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { setTheme('blue'); $('a', menu).focus(); } else { theme = ''; request(); }
  }
  mbtn.addEventListener('click', function () { setMenu(menu.hidden); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); mbtn.focus(); } });
  $$('[data-go]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (!menu.hidden) setMenu(false);
      go(a.dataset.go);
    });
  });

  /* ---------- init ---------- */
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { layout(); request(); });
  if (rmQuery.addEventListener) rmQuery.addEventListener('change', function () { layout(); request(); });
  layout();
  runBuild();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); request(); });
  request();
})();
