/* dust.js — "Sand".
   ~700 white specks rest and twinkle. On cue they fly to the sampled points
   of a shape (the AV mark, the panda, a letter), hold it, then let go.
   Hover blooms nearby specks. Click sends a ripple. Press-and-drag stirs
   them like fluid.

   Usage:  <canvas id="dust" data-count="700" data-shapes="1" data-idle="AV"></canvas>
     data-count   number of specks (default 700)
     data-shapes  "0" disables gathering (post pages)
     data-idle    shape to form now and then when nothing happens ("AV", "panda",
                  a letter, or "" for none). Default "AV".
   API:  window.dust.form("A")    fly into a letter (any single character)
         window.dust.form("AV")   the wave and arrow
         window.dust.form("panda")
         window.dust.release()    let go early
         window.dust.ripple(x, y) push specks away from a point
         window.dustPulse()       kept for older pages: a ripple from the centre */
(function () {
  "use strict";
  var canvas = document.getElementById("dust");
  if (!canvas) return;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var ctx = canvas.getContext("2d");
  var N = parseInt(canvas.dataset.count || "700", 10);
  var SHAPES = canvas.dataset.shapes !== "0";
  var IDLE = canvas.dataset.idle === undefined ? "AV" : canvas.dataset.idle;
  var HOLD_MS = 4200, IDLE_MS = 26000;

  var W, H, P = [], raf = null, t = 0;
  var state = "rest", stateSince = 0, lastActivity = 0;
  var mouse = { x: -9999, y: -9999, on: false, down: false, px: 0, py: 0 };

  /* ---------- fluid grid (coarse, only alive while stirring) ---------- */
  var CELL = 28, cols, rows, vx, vy, vx2, vy2;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1;
    vx = new Float32Array(cols * rows); vy = new Float32Array(cols * rows);
    vx2 = new Float32Array(cols * rows); vy2 = new Float32Array(cols * rows);
    for (var i = 0; i < P.length; i++) { P[i].hx = Math.random() * W; P[i].hy = Math.random() * H; }
  }

  function stir(x, y, dx, dy) {
    var r = 3;
    var cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) {
      var gx = cx + i, gy = cy + j;
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
      var k = 1 - Math.sqrt(i * i + j * j) / (r + 1); if (k <= 0) continue;
      vx[gy * cols + gx] += dx * k * 0.35; vy[gy * cols + gx] += dy * k * 0.35;
    }
  }

  function diffuse() {
    /* one cheap relaxation pass + decay; enough to feel like liquid */
    for (var y = 1; y < rows - 1; y++) for (var x = 1; x < cols - 1; x++) {
      var i = y * cols + x;
      vx2[i] = (vx[i] * 4 + vx[i - 1] + vx[i + 1] + vx[i - cols] + vx[i + cols]) / 8 * 0.965;
      vy2[i] = (vy[i] * 4 + vy[i - 1] + vy[i + 1] + vy[i - cols] + vy[i + cols]) / 8 * 0.965;
    }
    var s = vx; vx = vx2; vx2 = s; s = vy; vy = vy2; vy2 = s;
  }

  /* ---------- specks ---------- */
  for (var i = 0; i < N; i++) {
    P.push({
      x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, tx: 0, ty: 0,
      r: 0.9 + Math.random() * 1.6,
      a: 0.25 + Math.random() * 0.5,
      ph: Math.random() * 6.283, sp: 0.4 + Math.random() * 0.8,
      g: i < N * 0.68            /* the rest stay behind as stars while a shape forms */
    });
  }
  window.addEventListener("resize", function () { resize(); if (state !== "rest") relayout(); });
  resize();
  for (i = 0; i < N; i++) { P[i].x = P[i].hx; P[i].y = P[i].hy; }

  /* ---------- shape sampling ---------- */
  var off = document.createElement("canvas"), octx = off.getContext("2d");
  var currentShape = null, requested = false;

  function shapeBox() {
    /* the shape goes where the card isn't: the wider side gap if there is room,
       else above or below the card (staying clear of the footer) */
    var card = document.getElementById("card");
    var footer = document.querySelector(".site-footer");
    var floor = footer ? footer.getBoundingClientRect().top - 16 : H;
    var size = Math.min(W, H) * 0.56, x, y;
    if (card) {
      var r = card.getBoundingClientRect();
      var left = r.left, right = W - r.right, gap = Math.max(left, right);
      if (gap >= 260) {
        size = Math.min(size, gap * 0.88, H * 0.7);
        x = left > right ? left / 2 : r.right + right / 2;
        y = Math.min(H / 2, floor - size / 2);
      } else {
        var above = r.top, below = floor - r.bottom;
        var room = Math.max(above, below);
        size = Math.min(size, W * 0.7, room * 0.9);
        x = W / 2;
        y = above > below ? above / 2 : r.bottom + below / 2;
      }
    } else { x = W / 2; y = Math.min(H / 2, floor - size / 2); }
    return { x: x, y: y, size: Math.max(size, 90) };
  }

  function drawShape(name, s) {
    octx.clearRect(0, 0, s, s);
    octx.fillStyle = "#fff"; octx.strokeStyle = "#fff";
    octx.lineCap = "round"; octx.lineJoin = "round";
    if (name === "AV") {
      octx.lineWidth = s * 0.055;
      octx.beginPath();
      octx.moveTo(s * 0.06, s * 0.5);
      octx.bezierCurveTo(s * 0.20, s * 0.22, s * 0.34, s * 0.22, s * 0.48, s * 0.5);
      octx.bezierCurveTo(s * 0.62, s * 0.78, s * 0.76, s * 0.78, s * 0.90, s * 0.5);
      octx.stroke();
      octx.lineWidth = s * 0.03;
      octx.beginPath(); octx.moveTo(s * 0.06, s * 0.5); octx.lineTo(s * 0.88, s * 0.5); octx.stroke();
      octx.beginPath(); octx.moveTo(s * 0.86, s * 0.43); octx.lineTo(s * 0.97, s * 0.5); octx.lineTo(s * 0.86, s * 0.57); octx.closePath(); octx.fill();
    } else if (name === "panda") {
      /* a simple panda head: ears, head, then eye patches, eyes and nose cut out */
      octx.beginPath(); octx.arc(s * 0.27, s * 0.30, s * 0.13, 0, 6.283); octx.fill();
      octx.beginPath(); octx.arc(s * 0.73, s * 0.30, s * 0.13, 0, 6.283); octx.fill();
      octx.beginPath(); octx.ellipse(s * 0.5, s * 0.55, s * 0.36, s * 0.33, 0, 0, 6.283); octx.fill();
      octx.globalCompositeOperation = "destination-out";
      octx.beginPath(); octx.ellipse(s * 0.37, s * 0.50, s * 0.10, s * 0.13, -0.5, 0, 6.283); octx.fill();
      octx.beginPath(); octx.ellipse(s * 0.63, s * 0.50, s * 0.10, s * 0.13, 0.5, 0, 6.283); octx.fill();
      octx.beginPath(); octx.ellipse(s * 0.5, s * 0.70, s * 0.06, s * 0.045, 0, 0, 6.283); octx.fill();
      octx.globalCompositeOperation = "source-over";
      /* eyes back inside the patches */
      octx.beginPath(); octx.arc(s * 0.39, s * 0.50, s * 0.035, 0, 6.283); octx.fill();
      octx.beginPath(); octx.arc(s * 0.61, s * 0.50, s * 0.035, 0, 6.283); octx.fill();
    } else {
      /* a letter (or short word) in the display face */
      var text = String(name).slice(0, 3);
      octx.font = "bold " + Math.round(s * (text.length > 1 ? 0.55 : 0.92)) + 'px "CodeBold", "Trebuchet MS", Arial, sans-serif';
      octx.textAlign = "center"; octx.textBaseline = "middle";
      octx.fillText(text, s / 2, s * 0.56);
    }
  }

  function samplePoints(name) {
    var box = shapeBox(), s = Math.round(box.size);
    off.width = off.height = s;
    drawShape(name, s);
    var data = octx.getImageData(0, 0, s, s).data, pts = [];
    var step = 2;
    for (var y = 0; y < s; y += step) for (var x = 0; x < s; x += step) {
      if (data[(y * s + x) * 4 + 3] > 120) pts.push([x, y]);
    }
    /* shuffle, then take N; if the shape is sparse, reuse points with jitter */
    for (var i = pts.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var q = pts[i]; pts[i] = pts[j]; pts[j] = q; }
    var out = [];
    for (i = 0; i < N; i++) {
      var p = pts[i % pts.length] || [s / 2, s / 2];
      var jit = pts.length < N ? 1.5 : 0.6;
      out.push([box.x - s / 2 + p[0] + (Math.random() - 0.5) * jit, box.y - s / 2 + p[1] + (Math.random() - 0.5) * jit]);
    }
    return out;
  }

  function relayout() {
    if (!currentShape) return;
    var pts = samplePoints(currentShape);
    for (var i = 0; i < N; i++) { P[i].tx = pts[i][0]; P[i].ty = pts[i][1]; }
  }

  function form(name) {
    if (!SHAPES || reduced.matches || !name) return;
    requested = true;
    currentShape = name;
    relayout();
    state = "gather"; stateSince = performance.now(); lastActivity = stateSince;
  }
  function release() {
    if (state === "rest") return;
    state = "release"; stateSince = performance.now();
    for (var i = 0; i < N; i++) { var a = Math.random() * 6.283, m = 1.5 + Math.random() * 3; P[i].vx += Math.cos(a) * m; P[i].vy += Math.sin(a) * m; }
  }
  function ripple(x, y) {
    lastActivity = performance.now();
    for (var i = 0; i < N; i++) {
      var dx = P[i].x - x, dy = P[i].y - y, d2 = dx * dx + dy * dy;
      if (d2 < 90000) { var d = Math.sqrt(d2) + 8, k = 240 / d; P[i].vx += dx / d * k * 0.35; P[i].vy += dy / d * k * 0.35; }
    }
  }

  /* ---------- input ---------- */
  window.addEventListener("pointermove", function (e) {
    mouse.px = mouse.x; mouse.py = mouse.y; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    if (mouse.down) { stir(mouse.x, mouse.y, mouse.x - mouse.px, mouse.y - mouse.py); lastActivity = performance.now(); }
  });
  window.addEventListener("pointerleave", function () { mouse.on = false; mouse.x = -9999; mouse.y = -9999; });
  window.addEventListener("pointerdown", function (e) {
    if (e.target.closest("a, button, input, textarea")) return;
    mouse.down = true; mouse.x = mouse.px = e.clientX; mouse.y = mouse.py = e.clientY; mouse.on = true;
    ripple(e.clientX, e.clientY);
  });
  window.addEventListener("pointerup", function () { mouse.down = false; });
  window.addEventListener("pointercancel", function () { mouse.down = false; });

  /* ---------- the loop ---------- */
  function frame(now) {
    t += 0.016;
    var i, p;
    var elapsed = now - stateSince;
    if (state === "gather" && elapsed > 1400) { state = "hold"; stateSince = now; }
    else if (state === "hold" && elapsed > HOLD_MS) release();
    else if (state === "release" && elapsed > 1600) { state = "rest"; stateSince = now; currentShape = null; }
    if (state === "rest" && IDLE && SHAPES && now - lastActivity > IDLE_MS && !mouse.down) form(IDLE);

    diffuse();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";

    var gathering = state === "gather" || state === "hold";
    var mx = mouse.x, my = mouse.y;

    for (i = 0; i < N; i++) {
      p = P[i];
      /* fluid field */
      var gx = (p.x / CELL) | 0, gy = (p.y / CELL) | 0;
      if (gx >= 0 && gy >= 0 && gx < cols && gy < rows) { var k = gy * cols + gx; p.vx += vx[k] * 0.12; p.vy += vy[k] * 0.12; }

      if (gathering && p.g) {
        /* spring to the target, with a slow breathing wobble so it feels alive */
        var wob = state === "hold" ? Math.sin(t * 1.3 + p.ph) * 1.2 : 0;
        p.vx += (p.tx + wob - p.x) * 0.045; p.vy += (p.ty - p.y) * 0.045;
        p.vx *= 0.78; p.vy *= 0.78;
      } else {
        /* home in on the resting spot very gently; tiny drift */
        p.vx += (p.hx - p.x) * 0.0015 + Math.cos(t * p.sp + p.ph) * 0.004;
        p.vy += (p.hy - p.y) * 0.0015 + Math.sin(t * p.sp * 0.8 + p.ph) * 0.004;
        p.vx *= 0.94; p.vy *= 0.94;
      }
      p.x += p.vx; p.y += p.vy;

      /* twinkle + hover bloom */
      var tw = 0.75 + 0.25 * Math.sin(t * p.sp * 1.7 + p.ph);
      var dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy, bloom = 0;
      if (d2 < 14400) bloom = 1 - Math.sqrt(d2) / 120;
      var alpha = Math.min(1, p.a * tw + bloom * 0.6 + (gathering && p.g ? 0.2 : 0));
      var r = p.r * (1 + bloom * 1.6);
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "#fff";
    for (var i = 0; i < N; i++) { ctx.globalAlpha = P[i].a; ctx.beginPath(); ctx.arc(P[i].x, P[i].y, P[i].r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function start() { if (reduced.matches) { drawStatic(); return; } if (!raf) { lastActivity = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
  if (reduced.addEventListener) reduced.addEventListener("change", function () { stop(); start(); });

  window.dust = { form: form, release: release, ripple: ripple };
  window.dustPulse = function () { ripple(W / 2, H / 2); };

  start();
  /* first impression: the AV mark assembles once the fonts are in */
  if (SHAPES && IDLE && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { setTimeout(function () { if (!requested) form(IDLE); }, 900); });
  }
})();
