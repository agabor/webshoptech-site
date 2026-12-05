/* webshop.tech one-pager. No dependencies.
   The page is a sequence of states ("steps"): the hero, then one step per text block in the
   sections marked data-scroll, then contact and the footer. Scrolling moves over invisible snap
   points (one per step, CSS scroll snap), so the page always comes to rest on a step. Every section
   frame, the webshop window and the footer is a fixed layer; when the step changes, the script
   moves them and the motion plays by itself: a block leaves, the next one comes in fast and
   settles; at a section change the frame slides away and the next one arrives already carrying its
   first block. The drafting grid ("paper") follows the scroll continuously at about a third of its
   speed. The page has one colour at a time. Effects autoplay when their section is shown: the shop
   builds up, client logos move, dimension lines draw, the income counts up, aliens are shot. */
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

  var rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W = innerWidth, H = innerHeight, DPR = Math.min(2, window.devicePixelRatio || 1);
  var boardMode = false, rm = false, S = 1;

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

  /* ---------- sections and steps ---------- */
  var DOCK_IDS = ['hero', 's1', 's2', 's3'];
  var sections = $$('.slide').map(function (sec) {
    return { el: sec.querySelector('.stage'), sec: sec, id: sec.id, board: $('.board', sec), theme: sec.dataset.theme,
      per: !!sec.dataset.scroll, blks: $$('.blk', sec), tb: $('.tb', sec), docked: DOCK_IDS.indexOf(sec.id) >= 0 };
  });
  var footer = $('#footer');
  if (footer) sections.push({ el: footer, sec: footer, id: 'footer', board: null, theme: 'ink', per: false, blks: [], docked: false });
  var byId = {}; sections.forEach(function (s) { byId[s.id] = s; });

  var steps = [];
  sections.forEach(function (s, i) {
    s.n = s.per ? s.blks.length : 1;
    s.first = steps.length;
    for (var k = 0; k < s.n; k++) steps.push({ s: i, k: k });
  });
  var rail = document.createElement('div');
  rail.className = 'rail'; rail.setAttribute('aria-hidden', 'true');
  steps.forEach(function () { var d = document.createElement('div'); d.className = 'snap'; rail.appendChild(d); });
  document.body.appendChild(rail);
  var LAST_DOCKED = sections.reduce(function (m, s, i) { return s.docked ? i : m; }, 0);

  /* ---------- wireframe shop ---------- */
  function buildShop(root) {
    root.innerHTML = '<div class="bar"><i></i><i></i><i></i><u></u></div><div class="ct"></div>';
    var ct = root.lastChild, parts = [], cells = [], nums = [];
    function add(cls, l, t, w, h, th, off) {
      var d = document.createElement('div');
      d.className = 'part ' + cls;
      if (off !== undefined) d.dataset.off = off;            // part replaced later in the build
      d.style.left = l + 'px'; d.style.top = t + 'px'; d.style.width = w + 'px';
      if (h) d.style.height = h + 'px';
      d.dataset.th = th; ct.appendChild(d); parts.push(d); return d;
    }
    var box = function (l, t, w, h, th, x, off) { return add('box' + (x ? ' ' + x : ''), l, t, w, h, th, off); };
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
    box(16, 12, 605, 34, 0.08);
    // the banner row builds in two parts and becomes one continuous block at the end
    box(16, 62, 420, 110, 0.2, '', 0.97); box(436, 62, 185, 110, 0.5, 'rnb', 0.97); box(16, 62, 605, 110, 0.97);
    box(16, 188, 190, 100, 0.3); ln(16, 304, 140, 0.36); ln(16, 318, 80, 0.38);
    box(224, 188, 190, 100, 0.62); ln(224, 304, 140, 0.68); ln(224, 318, 80, 0.7);
    box(432, 188, 190, 100, 0.82); ln(432, 304, 140, 0.86); ln(432, 318, 80, 0.88);
    box(16, 350, 605, 28, 0.92);
    grid(436, 62, 185, 110, 18, 0.45, 23, 0.22, 0.46, 0.5);
    grid(224, 188, 190, 100, 19, 0.55, 21, 0.34, 0.58, 0.62);
    grid(432, 188, 190, 100, 19, 0.35, 22, 0.52, 0.78, 0.82);
    num(596, 1, '1', 0.1); num(596, 51, '2', 0.22); num(195, 177, '3', 0.32);
    return {
      update: function (p) {
        parts.forEach(function (d) {
          var gone = d.dataset.off !== undefined && p >= parseFloat(d.dataset.off);
          d.classList.toggle('on', p >= parseFloat(d.dataset.th) && !gone);
          d.style.visibility = gone ? 'hidden' : '';
        });
        cells.forEach(function (c) { c.classList.toggle('on', p >= parseFloat(c.dataset.a) && p < parseFloat(c.dataset.b)); });
        nums.forEach(function (d) { d.classList.toggle('on', p >= parseFloat(d.dataset.th)); });
      }
    };
  }
  var shop = $('#shop1') && buildShop($('#shop1'));
  var buildEl = $('#build'), built = false;
  function setBuild(k) {
    if (!shop) return;
    shop.update(k >= 1 ? 1 : k * 0.995);
    if (buildEl) buildEl.textContent = Math.round(clamp(k / 0.92) * 100) + '%';
  }
  function finishBuild() { if (!built) { built = true; setBuild(1); } }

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
    if (!items) return;
    items.forEach(function (it) {
      var f = clamp((p - it.d.from) / (it.d.to - it.d.from));
      it.m.style.strokeDashoffset = String(1 - f);
      it.g.classList.toggle('dn', f >= 0.98);
    });
  }
  var dsv = $('#dims2'), dims2, dims4;
  if (dsv) dims2 = buildDims(dsv, [
    { k: 'h', x1: 740, x2: 1380, y: 128, t: '1280 PX', ly: 104, from: 0, to: 0.3 },
    { k: 'v', x: 1408, y1: 150, y2: 610, t: '800 PX', lx: 1426, from: 0.2, to: 0.5 },
    { k: 'v', x: 716, y1: 246, y2: 357, t: dsv.dataset.hero, lx: 696, from: 0.45, to: 0.7 },
    { k: 'h', x1: 966, x2: 1156, y: 640, t: dsv.dataset.card, ly: 654, from: 0.65, to: 1, ext: [966, 1156], extFrom: 480 }
  ]);
  var d4 = $('#dims4');
  if (d4) dims4 = buildDims(d4, [
    { k: 'v', x: 990, y1: 130, y2: 590, t: '460', lx: 977, from: 0, to: 0.6 },
    { k: 'h', x1: 1010, x2: 1376, y: 650, t: '366', ly: 666, from: 0.4, to: 1 }
  ]);

  /* ---------- testing animation: magnifying glass + badges ---------- */
  var scanEl = $('#scan'), mag = null, badges = [];
  var CT_X = 741.5, CT_Y = 185;                          // top left of the shop's content area on the window board
  var TARGETS = [                                        // shop parts in check order (content coordinates), and the result
    { l: 16, t: 12, w: 605, h: 34, ok: true }, { l: 16, t: 62, w: 605, h: 110, ok: true },
    { l: 16, t: 188, w: 190, h: 100, ok: true }, { l: 224, t: 188, w: 190, h: 100, ok: false },
    { l: 432, t: 188, w: 190, h: 100, ok: true }, { l: 16, t: 350, w: 605, h: 28, ok: true }
  ];
  if (scanEl) {
    TARGETS.forEach(function (g) {
      var b = document.createElement('span');
      b.className = 'badge' + (g.ok ? '' : ' fail');
      b.textContent = g.ok ? scanEl.dataset.pass : scanEl.dataset.fail;
      b.style.right = (1440 - (CT_X + g.l + g.w - 8)) + 'px';
      b.style.top = (CT_Y + g.t + (g.h > 40 ? 8 : -12)) + 'px';
      scanEl.appendChild(b); badges.push(b);
    });
    mag = document.createElement('div'); mag.className = 'mag';
    mag.innerHTML = '<svg viewBox="0 0 120 120" width="120" height="120"><line x1="82" y1="82" x2="112" y2="112"/><circle cx="54" cy="54" r="34"/></svg>';
    scanEl.appendChild(mag);
  }
  function updateScan(p) {
    if (!mag) return;
    var n = TARGETS.length, q = p * n, i = Math.min(n - 1, Math.floor(q)), u = p >= 1 ? 1 : q - i;
    var c = function (g) { return { x: CT_X + g.l + g.w / 2, y: CT_Y + g.t + g.h / 2 }; };
    var from = i === 0 ? { x: 1420, y: 720 } : c(TARGETS[i - 1]), to = c(TARGETS[i]);
    var m = ease(clamp(u / 0.45));
    var x = lerp(from.x, to.x, m), y = lerp(from.y, to.y, m) - Math.sin(m * Math.PI) * 40;   // a small hop between parts
    mag.style.transform = 'translate(' + (x - 54).toFixed(1) + 'px,' + (y - 54).toFixed(1) + 'px)';
    mag.style.opacity = p >= 1 ? 0 : 1;
    badges.forEach(function (b, j) { b.classList.toggle('on', j < i || (j === i && u >= 0.62)); });
  }

  /* ---------- client logos inside the window ---------- */
  var colsEl = $('#cols'), cols = [];
  var LOGO_STEP = 130;                                   // cell 110 + gap 20 (board px)
  if (colsEl) {
    var logos = $$('.clients img').map(function (img) { return img.getAttribute('src'); });
    var n = logos.length;
    for (var c = 0; c < 3; c++) {
      var col = document.createElement('div'); col.className = 'col';
      for (var rep = 0; rep < 2; rep++) for (var j = 0; j < n; j++) {
        var idx = (j + c * 2) % n;
        var cell = document.createElement('div'); cell.className = 'lc';
        cell.innerHTML = '<span>C-' + ('0' + (idx + 1)).slice(-2) + '</span><img alt="" loading="lazy" src="' + logos[idx] + '">';
        col.appendChild(cell);
      }
      colsEl.appendChild(col);
      cols.push({ el: col, dir: c % 2 ? 1 : -1, speed: 34 + c * 9, v: c * 260, loop: n * LOGO_STEP });
    }
  }
  function moveCols(dt) {
    cols.forEach(function (o) {
      o.v = (o.v + dt * o.speed) % o.loop;
      var y = o.dir < 0 ? -o.v : -(o.loop - o.v);
      o.el.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
    });
  }

  /* ---------- pixel aliens inside the window ---------- */
  var alien = $('#alien'), alienCtx = alien && alien.getContext('2d'), alienZ = 1;
  var AS = 0.82, AX = 752, AY = 190;                     // alien field scale and position on the window board
  // three alien kinds, two frames each (legs and arms move)
  var SP = [
    [['X.......X', '.X.XXX.X.', '..XXXXX..', '.XX.X.XX.', 'XXXXXXXXX', 'X.XXXXX.X', '..X...X..'],
     ['X.......X', '.X.XXX.X.', '..XXXXX..', '.XX.X.XX.', 'XXXXXXXXX', '.XXXXXXX.', '.X.....X.']],
    [['..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.X.XXX.X.', 'X.X...X.X', '.X.....X.'],
     ['..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.X.XXX.X.', '.X.X.X.X.', 'X.......X']],
    [['...XXX...', '..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '.XX...XX.', 'X.......X'],
     ['...XXX...', '..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XXXXXXXXX', '..XX.XX..', '.X.....X.']]
  ];
  var FX = 0, FY = 0;                                   // formation offset: shuffles sideways, steps down during a round
  var order = [];
  [2, 1, 0].forEach(function (row) { for (var col = 0; col < 6; col++) order.push({ row: row, col: col, k: order.length }); });
  var s3data = $('#s3data'), types = [], typesUp = [];
  if (s3data) { types = JSON.parse(s3data.dataset.types); typesUp = JSON.parse(s3data.dataset.up); }
  var logEl = $('#logl'), cntEl = $('#cnt'), tlabel = $('#tlabel'), logKey = '';
  var TOTAL = 18;
  var ax = function (o) { return 20 + o.col * 120 + FX; }, ay = function (o) { return 30 + o.row * 100 + FY; };
  var tcx = function (o) { return ax(o) + 27; }, tcy = function (o) { return ay(o) + 21; };
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function stamp(k) { var s = 22 * 3600 + 41 * 60 + 7 + k * 3; return pad(Math.floor(s / 3600) % 24) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }

  function drawAliens(p) {
    if (!alien) return;
    var ctx = alienCtx;
    ctx.setTransform(alienZ, 0, 0, alienZ, 0, 0);
    ctx.clearRect(0, 0, 760, 420);
    // the formation comes down from the top in pixel steps while shuffling sideways
    FY = Math.round((-70 + p * 96) / 6) * 6;
    FX = rm ? 0 : Math.round(Math.sin(clock * 1.3) * 3) * 6;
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
      // each alien flaps between its two frames at its own rhythm and bobs a little
      var fr = rm ? 0 : Math.floor(clock * (1.8 + rnd(o.k, 71) * 0.8) + rnd(o.k, 72) * 2) % 2;
      var bob = rm ? 0 : Math.round(Math.sin(clock * 2.4 + o.k * 1.7) * 1.5) * 2;
      var g = SP[(o.row + o.col) % 3][fr];
      for (var yy = 0; yy < 7; yy++) for (var xx = 0; xx < 9; xx++) {
        if (g[yy].charAt(xx) !== 'X') continue;
        if (target && rnd(xx * 7 + yy + o.k, 40) > 0.75 + (0.25 - 0.25 * clamp((u - 0.45) / 0.27))) continue;
        ctx.fillRect(x0 + xx * U, y0 + bob + yy * U, U - 1, U - 1);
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

  /* ---------- contact: outlined pixel squares ---------- */
  var pxs = $('#pxs'), sqs = [];
  if (pxs) {
    for (var k = 0; k < 30; k++) {
      var sq = document.createElement('i'); sq.className = 'sq';
      var sz = rnd(k, 63) > 0.5 ? 20 : 10;
      sq.style.cssText = 'left:' + Math.round(rnd(k, 61) * 380) + 'px;top:' + Math.round(rnd(k, 62) * 80) + 'px;width:' + sz + 'px;height:' + sz + 'px;opacity:0';
      sq.dataset.d = (0.2 + 1.2 * rnd(k, 61)).toFixed(2); sq.dataset.o = (0.2 + 0.8 * rnd(k, 64)).toFixed(2);
      pxs.appendChild(sq); sqs.push(sq);
    }
  }

  /* ---------- income count-up ---------- */
  var revEl = $('#rev');
  var nf = new Intl.NumberFormat(lang === 'hu' ? 'hu-HU' : 'en-US');
  function fmtRev(v) { var s = nf.format(Math.round(v)); return lang === 'hu' ? s.replace(/\s/g, ' ') + ' €' : '€' + s; }
  function setRev(k) { if (revEl) revEl.textContent = k >= 1 ? revEl.dataset.final : fmtRev(16236972 * ease(k)); }

  /* ---------- autoplay timelines (seconds) ---------- */
  var tl = { build: -1, dims2: -1, scan: -1, rev: -1, aliens: -1, dims4: -1 };
  var DUR = { build: 2.6, dims2: 1.6, scan: 5.4, rev: 1.4, aliens: 10, dims4: 1.2 };
  var ALIEN_PAUSE = 1.6;                                   // seconds with all aliens down before the fight starts over
  var clock = 0;
  function play(name) { tl[name] = rm ? -2 : clock; }        // -2: show the end state at once
  function prog(name) { var t = tl[name]; if (t === -1) return 0; if (t === -2) return 1; return clamp((clock - t) / DUR[name]); }

  /* ---------- layout ---------- */
  var dock = $('#dock'), dockIn = $('#dockin'), dboard = $('#dboard'), dockScale = 1, dh = 0;
  function layout() {
    rm = rmQuery.matches;
    W = innerWidth; H = innerHeight;
    boardMode = W >= 900 && H >= 480;
    S = boardMode ? clamp(Math.min(W / 1440, H / 900), 0.5, 1.6) : 1;
    doc.classList.toggle('board-mode', boardMode);
    doc.classList.toggle('no-anim', rm);
    doc.style.setProperty('--s', S.toFixed(4));
    doc.style.setProperty('--m', clamp((W - 48) / 640, 0.3, 1).toFixed(4));
    doc.style.setProperty('--bd', ((boardMode ? H / S : H) * 0.55).toFixed(0) + 'px');
    // the window
    if (boardMode) {
      dboard.style.transform = ''; dockIn.style.height = ''; doc.style.removeProperty('--dh'); dh = 0;
    } else {
      dockScale = clamp(Math.min((W - 24) / 660, H * 0.4 / 550), 0.3, 1);
      dboard.style.transform = 'translate(' + ((W - 660 * dockScale) / 2 - 730 * dockScale).toFixed(1) + 'px,' + (-100 * dockScale).toFixed(1) + 'px) scale(' + dockScale.toFixed(4) + ')';
      dh = Math.round(550 * dockScale);
      dockIn.style.height = dh + 'px';
      doc.style.setProperty('--dh', dh + 'px');
    }
    if (alien) {
      alienZ = (boardMode ? S : dockScale) * AS * DPR;
      alien.width = Math.round(760 * alienZ); alien.height = Math.round(420 * alienZ);
    }
    // blocks that take turns sit on the centre line of their lane (CSS moves them up by half their height,
    // so the centring holds whatever the text height is, also before the web font has loaded)
    var hh = boardMode ? 96 * S : 64;
    sections.forEach(function (s) {
      if (!s.per) { s.blks.forEach(function (b) { b.style.top = ''; }); return; }
      var top;
      if (boardMode) {
        var boardTop = (H - 900 * S) / 2;
        top = ((hh + H - 20) / 2 - boardTop) / S;              // between the header and the frame bottom
      } else {
        var laneTop = hh + (s.docked ? dh : 0) + 12;
        top = (laneTop + H - 16) / 2;                        // between the window (or header) and the screen bottom
      }
      // a block taller than its lane is scaled down to fit (e.g. the testimonial on a small phone)
      var laneH = boardMode ? (H - 20 - hh) / S - 16 : (H - 16) - (hh + (s.docked ? dh : 0) + 12) - 8;
      s.blks.forEach(function (b) {
        b.style.top = top.toFixed(1) + 'px';
        b.style.scale = '';
        var h = b.offsetHeight;
        if (h > laneH) b.style.scale = (laneH / h).toFixed(3);
      });
    });
    drawAliens(prog('aliens'));
  }

  /* ---------- applying a step ---------- */
  var curStep = -1, curSec = -1, phase = '';
  function blockState(s, i, k) {
    if (!s.per) { s.blks.forEach(function (b) { setCls(b, 'b-rest'); }); return; }
    s.blks.forEach(function (b, j) { setCls(b, j < k ? 'b-above' : j > k ? 'b-below' : 'b-rest'); });
  }
  function setCls(el, c) {
    if (el.classList.contains(c)) return;
    el.classList.remove('b-rest', 'b-above', 'b-below');
    el.classList.add(c);
  }
  function apply(idx) {
    idx = clamp(idx, 0, steps.length - 1);
    if (idx === curStep) return;
    var prevSec = curSec;
    curStep = idx; curSec = steps[idx].s;
    sections.forEach(function (s, i) {
      var el = s.el; if (!el) return;
      el.classList.toggle('cur', i === curSec);
      el.classList.toggle('up', i < curSec);
      el.classList.toggle('on', Math.abs(i - curSec) <= 1 || i === prevSec);
      // a section that is not current keeps the block it arrives or leaves with
      var k = i === curSec ? steps[idx].k : i < curSec ? s.n - 1 : 0;
      blockState(s, i, k);
    });
    if (dock) dock.classList.toggle('gone', curSec > LAST_DOCKED);
    setTheme(sections[curSec].theme);
    var ph = curSec > LAST_DOCKED ? 'after' : sections[curSec].id;   // 'after': the window has left
    if (ph !== phase) enterPhase(ph);
    var id = sections[curSec].id;
    if (curSec !== prevSec) enterSection(id, prevSec >= 0 ? sections[prevSec].id : '');
    // the income counts up when its block arrives
    if (id === 's2' && steps[idx].k === 1 && tl.rev === -1) play('rev');
    ensureLoop();
  }
  // the window's effects start over every time their section comes into view, from above or below
  function enterPhase(ph) {
    phase = ph;
    if (ph !== 'after') dock.dataset.ph = ph;             // while the window slides away it keeps its last content
    if (ph === 'hero') { built = false; tl.build = -1; setBuild(0); play('build'); } else finishBuild();
    if (ph === 's2') { tl.dims2 = -1; tl.rev = -1; tl.scan = -1; updateDims(dims2, 0); updateScan(0); setRev(0); play('dims2'); play('scan'); }
    if (ph === 's3') { tl.aliens = -1; play('aliens'); }
  }
  function enterSection(id, prevId) {
    if (prevId === 's5') sqs.forEach(function (q) { q.style.transitionDelay = '0s'; q.style.opacity = 0; });
    if (id === 's4') { tl.dims4 = -1; updateDims(dims4, 0); play('dims4'); }
    if (id === 's5') sqs.forEach(function (q) { q.style.transitionDelay = rm ? '0s' : q.dataset.d + 's'; q.style.opacity = q.dataset.o; });
  }

  /* ---------- one animation loop while something moves ---------- */
  var looping = false, last = 0;
  function busy() {
    if (rm) return false;
    if (phase === 's1' || phase === 's3') return true;     // logos keep moving; the alien fight loops
    for (var k in tl) if (tl[k] >= 0 && prog(k) < 1) return true;
    return false;
  }
  function tick(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; clock += dt;
    if (phase === 's1' && !rm) moveCols(dt);
    if (tl.build >= 0 && !built) { setBuild(prog('build')); if (prog('build') >= 1) built = true; }
    updateDims(dims2, prog('dims2'));
    if (tl.scan !== -1) updateScan(prog('scan'));
    if (tl.rev !== -1) setRev(prog('rev'));
    if (phase === 's3' && tl.aliens >= 0 && clock - tl.aliens > DUR.aliens + ALIEN_PAUSE) play('aliens');
    if (tl.aliens !== -1) drawAliens(prog('aliens'));
    updateDims(dims4, prog('dims4'));
    if (busy()) requestAnimationFrame(tick); else { looping = false; last = 0; }
  }
  function ensureLoop() {
    if (rm) { tick(performance.now()); return; }
    if (!looping) { looping = true; last = 0; requestAnimationFrame(tick); }
  }

  /* ---------- scroll: which step is the page on ---------- */
  var bgl = $('.bgl'), snapH = 1, scrollQueued = false;
  function onScroll() {
    scrollQueued = false;
    var y = window.scrollY;
    if (bgl) bgl.style.backgroundPosition = rm ? '' : '0 ' + (-y * 0.3).toFixed(1) + 'px';
    apply(Math.round(y / snapH));
  }
  window.addEventListener('scroll', function () { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* ---------- page colour ---------- */
  var theme = '';
  function setTheme(t) { if (t === theme) return; theme = t; document.body.dataset.theme = t; document.body.className = 'th-' + t; }

  /* ---------- navigation ---------- */
  function go(id) {
    var s = byId[id]; if (!s) return;
    window.scrollTo({ top: s.first * snapH, behavior: rm ? 'auto' : 'smooth' });
  }
  var menu = $('#menu'), mbtn = $('.menu-btn');
  function setMenu(open) {
    menu.hidden = !open;
    mbtn.setAttribute('aria-expanded', String(open));
    mbtn.textContent = open ? mbtn.dataset.close : mbtn.dataset.open;
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { setTheme('blue'); $('a', menu).focus(); }
    else { theme = ''; setTheme(sections[curSec] ? sections[curSec].theme : 'blue'); }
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
  function measure() { snapH = rail.firstChild ? rail.firstChild.offsetHeight || H : H; }
  window.addEventListener('resize', function () { layout(); measure(); onScroll(); });
  if (rmQuery.addEventListener) rmQuery.addEventListener('change', function () { layout(); ensureLoop(); });
  doc.classList.add('instant');
  layout(); measure();
  var start = Math.round(window.scrollY / snapH);
  var hashSec = location.hash && byId[location.hash.slice(1)];
  if (hashSec) { start = hashSec.first; window.scrollTo(0, start * snapH); }
  apply(start);
  if (curSec !== 0) finishBuild();
  // on the hero, its blocks start below and glide in one after another
  var heroIntro = curSec === 0 && byId.hero && !rm;
  if (heroIntro) byId.hero.blks.forEach(function (b) { setCls(b, 'b-below'); });
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      doc.classList.remove('instant');
      if (heroIntro) byId.hero.blks.forEach(function (b, i) { b.style.transitionDelay = (0.15 + i * 0.12) + 's'; setCls(b, 'b-rest'); });
      if (rm) finishBuild(); else if (phase === 'hero') { built = false; setBuild(0); play('build'); ensureLoop(); }
    });
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); });
})();
