// Gabriel M. Madroñero — site behaviour
// 1) mobile menu  2) current-section highlight  3) hero swarm (aggregation demo)

(function () {
  "use strict";

  // ---- 1. Mobile menu --------------------------------------------------
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // ---- 2. Highlight the section in view --------------------------------
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  if (links.length && "IntersectionObserver" in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && byId[en.target.id]) {
          links.forEach(function (a) { a.removeAttribute("aria-current"); });
          byId[en.target.id].setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // ---- 3. Hero swarm ----------------------------------------------------
  // Robots do a random walk with collision avoidance. A target area (the
  // "black spot" of the ARES aggregation mission) follows the pointer; robots
  // that reach it slow down and light up, so the swarm aggregates there.
  var canvas = document.getElementById("swarm");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.parentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, dpr = 1, robots = [], running = false, visible = true;
  var spot = { x: 0, y: 0, r: 70, tx: 0, ty: 0 };
  var R = 5; // robot radius (css px)

  function resize() {
    var rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spot.r = Math.max(50, Math.min(90, W * 0.06));
    homeSpot();
    spot.x = spot.tx; spot.y = spot.ty;
    var n = Math.round(Math.min(110, Math.max(36, (W * H) / 9000)));
    while (robots.length < n) robots.push(newRobot());
    robots.length = n;
    robots.forEach(function (b) { b.x = Math.min(b.x, W - R); b.y = Math.min(b.y, H - R); });
  }

  function homeSpot() {
    spot.tx = W > 860 ? W * 0.76 : W * 0.7;
    spot.ty = W > 860 ? H * 0.5 : H - 105;
  }

  function newRobot() {
    return { x: Math.random() * W, y: Math.random() * H, a: Math.random() * Math.PI * 2, glow: 0 };
  }

  function step() {
    spot.x += (spot.tx - spot.x) * 0.06;
    spot.y += (spot.ty - spot.y) * 0.06;
    var n = robots.length, i, j, b, o, dx, dy, d2, min = (R * 2.6) * (R * 2.6);
    for (i = 0; i < n; i++) {
      b = robots[i];
      var sx = spot.x - b.x, sy = spot.y - b.y;
      var inSpot = sx * sx + sy * sy < spot.r * spot.r;
      // random walk; slower and steadier inside the target area
      b.a += (Math.random() - 0.5) * (inSpot ? 0.15 : 0.5);
      // weak bias toward the spot (robots "sense" the ground colour nearby)
      var dist = Math.sqrt(sx * sx + sy * sy);
      if (dist < spot.r * 4.5 && dist > 1) {
        var want = Math.atan2(sy, sx), diff = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
        b.a += diff * 0.06;
      }
      var v = inSpot ? 0.12 : 0.75;
      b.x += Math.cos(b.a) * v;
      b.y += Math.sin(b.a) * v;
      b.glow += ((inSpot ? 1 : 0) - b.glow) * 0.05;
      // walls
      if (b.x < R) { b.x = R; b.a = Math.PI - b.a; }
      if (b.x > W - R) { b.x = W - R; b.a = Math.PI - b.a; }
      if (b.y < R) { b.y = R; b.a = -b.a; }
      if (b.y > H - R) { b.y = H - R; b.a = -b.a; }
    }
    // collision avoidance between robots
    for (i = 0; i < n; i++) {
      b = robots[i];
      for (j = i + 1; j < n; j++) {
        o = robots[j];
        dx = o.x - b.x; dy = o.y - b.y; d2 = dx * dx + dy * dy;
        if (d2 < min && d2 > 0.0001) {
          var d = Math.sqrt(d2), push = (Math.sqrt(min) - d) / 2;
          dx /= d; dy /= d;
          b.x -= dx * push; b.y -= dy * push;
          o.x += dx * push; o.y += dy * push;
        }
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // target area
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(4, 14, 28, 0.55)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(127, 178, 240, 0.35)";
    ctx.stroke();
    // robots: body + heading tick; LEDs light up inside the target area
    for (var i = 0; i < robots.length; i++) {
      var b = robots[i], g = b.glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + Math.round(127 + 100 * g) + "," + Math.round(178 + 60 * g) + ",255," + (0.45 + 0.5 * g).toFixed(2) + ")";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + Math.cos(b.a) * R * 1.7, b.y + Math.sin(b.a) * R * 1.7);
      ctx.strokeStyle = "rgba(10, 31, 58, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function loop() {
    if (!running) return;
    step(); draw();
    requestAnimationFrame(loop);
  }
  function start() { if (!running && !reduce && visible) { running = true; requestAnimationFrame(loop); } }
  function stop() { running = false; }

  resize();
  if (reduce) {
    for (var k = 0; k < 600; k++) step(); // settle into an aggregated state, draw once
    draw();
  } else {
    start();
  }

  window.addEventListener("resize", function () { resize(); if (reduce) draw(); });

  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    var r = hero.getBoundingClientRect();
    spot.tx = e.clientX - r.left;
    spot.ty = e.clientY - r.top;
  });
  hero.addEventListener("pointerleave", homeSpot);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      visible ? start() : stop();
    }).observe(hero);
  }
  document.addEventListener("visibilitychange", function () {
    document.hidden ? stop() : start();
  });
})();
