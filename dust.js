/* dust.js — dust on a current, with constellations.
   Dots ride three traveling sine bands (the site's motion). When two dots
   drift within reach an edge fades in between them and fades out as they
   part, so a small graph keeps assembling and dissolving. The cursor is a
   node too. window.dustPulse() sends a surge through the bands and edges.

   Usage: <canvas id="dust" data-count="70" data-edges="1"></canvas>
   data-count: number of dots (home ~70, blog index ~55, post ~30)
   data-edges: "0" to disable constellations (posts) */
(function () {
  "use strict";
  var canvas = document.getElementById("dust");
  if (!canvas) return;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var ctx = canvas.getContext("2d");
  var N = parseInt(canvas.dataset.count || "70", 10);
  var EDGES = canvas.dataset.edges !== "0";
  var REACH = 96, REACH2 = REACH * REACH;   /* edge forms inside this distance */
  var W, H, dots = [], bands = [], mouse = { x: -9999, y: -9999, on: false };
  var pulseAmp = 1, t = 0, raf = null;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    bands = [
      { base: 0.24 * H, amp: 0.055 * H, len: 0.55 * W, speed: 0.55, phase: 0.0 },
      { base: 0.50 * H, amp: 0.075 * H, len: 0.70 * W, speed: 0.40, phase: 2.1 },
      { base: 0.78 * H, amp: 0.050 * H, len: 0.45 * W, speed: 0.70, phase: 4.2 }
    ];
    REACH = Math.max(70, Math.min(120, W * 0.075)); REACH2 = REACH * REACH;
  }
  window.addEventListener("resize", resize);
  resize();

  for (var i = 0; i < N; i++) {
    dots.push({
      band: i % 3,
      x: Math.random() * W,
      drift: 0.35 + Math.random() * 0.55,
      jitter: (Math.random() - 0.5) * 26,
      r: 1.0 + Math.random() * 2.2,
      a: 0.25 + Math.random() * 0.45,
      dy: 0, sx: 0, sy: 0
    });
  }

  window.addEventListener("pointermove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; });
  window.addEventListener("pointerleave", function () { mouse.on = false; mouse.x = -9999; mouse.y = -9999; });
  document.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; } });

  window.dustPulse = function () { if (!reduced.matches) pulseAmp = 2.0; };

  function position(d, amp) {
    var b = bands[d.band];
    var y = b.base + d.jitter + b.amp * amp * Math.sin((d.x / b.len) * 6.2832 - t * b.speed * 2 + b.phase);
    d.sx = d.x; d.sy = y + d.dy;
  }

  function frame() {
    t += 0.016;
    pulseAmp += (1 - pulseAmp) * 0.03;
    var glow = Math.min(1, (pulseAmp - 1) * 1.6);   /* 0 at rest, ~1 right after a pulse */
    ctx.clearRect(0, 0, W, H);

    var i, j, d;
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      d.x += d.drift * bands[d.band].speed * 2;
      if (d.x > W + 10) d.x = -10;
      position(d, pulseAmp);
      /* the cursor gently pushes dots off their line; they spring back */
      var dx = d.sx - mouse.x, dyy = d.sy - mouse.y, dist2 = dx * dx + dyy * dyy;
      if (dist2 < 12100) d.dy += (dyy > 0 ? 1 : -1) * (55 / (Math.sqrt(dist2) + 12));
      d.dy *= 0.90;
    }

    if (EDGES) {
      ctx.lineWidth = 1;
      for (i = 0; i < dots.length; i++) {
        var a = dots[i];
        for (j = i + 1; j < dots.length; j++) {
          var b = dots[j];
          var ex = a.sx - b.sx, ey = a.sy - b.sy, e2 = ex * ex + ey * ey;
          if (e2 < REACH2) {
            var k = 1 - e2 / REACH2;               /* 1 when touching, 0 at the edge of reach */
            ctx.globalAlpha = (0.05 + 0.20 * k) * (1 + glow);
            ctx.strokeStyle = "#ffffff";
            ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
          }
        }
        if (mouse.on) {
          var mx = a.sx - mouse.x, my = a.sy - mouse.y, m2 = mx * mx + my * my, MR2 = REACH2 * 2.2;
          if (m2 < MR2) {
            ctx.globalAlpha = 0.06 + 0.22 * (1 - m2 / MR2);
            ctx.strokeStyle = "#ffffff";
            ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
      }
    }

    ctx.fillStyle = "#ffffff";
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      ctx.globalAlpha = Math.min(1, d.a * (1 + glow * 0.6));
      ctx.beginPath(); ctx.arc(d.sx, d.sy, d.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i]; position(d, 1);
      ctx.globalAlpha = d.a;
      ctx.beginPath(); ctx.arc(d.sx, d.sy, d.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function start() {
    if (reduced.matches) { drawStatic(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
  if (reduced.addEventListener) reduced.addEventListener("change", function () { stop(); start(); });

  start();
})();
