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

  // ---- 2b. Photo viewer (lightbox) ----------------------------------
  // Any <a class="lb" data-group="name" href="full.jpg" data-caption="...">
  // opens a full-screen viewer; links that share a group form one album.
  var lbLinks = Array.prototype.slice.call(document.querySelectorAll("a.lb"));
  if (lbLinks.length) {
    var dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.setAttribute("aria-label", "Photo viewer");
    dlg.innerHTML =
      '<figure><img alt=""><figcaption><span class="lb-cap"></span><span class="lb-count"></span></figcaption></figure>' +
      '<button type="button" class="lb-btn lb-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="lb-btn lb-next" aria-label="Next photo">&#8250;</button>' +
      '<button type="button" class="lb-btn lb-close" aria-label="Close">&#215;</button>';
    document.body.appendChild(dlg);
    var lbImg = dlg.querySelector("img"), lbCap = dlg.querySelector(".lb-cap"), lbCount = dlg.querySelector(".lb-count");
    var album = [], idx = 0;

    var show = function (i) {
      idx = (i + album.length) % album.length;
      var a = album[idx];
      lbImg.src = a.getAttribute("href");
      lbImg.alt = a.querySelector("img") ? a.querySelector("img").alt : (a.getAttribute("data-caption") || "");
      lbCap.textContent = a.getAttribute("data-caption") || "";
      lbCount.textContent = album.length > 1 ? (idx + 1) + " / " + album.length : "";
      dlg.classList.toggle("single", album.length < 2);
      var next = album[(idx + 1) % album.length];
      if (next) { var pre = new Image(); pre.src = next.getAttribute("href"); }
    };
    lbLinks.forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (!dlg.showModal) return; // very old browsers: just follow the link
        e.preventDefault();
        var g = a.getAttribute("data-group");
        album = g ? lbLinks.filter(function (x) { return x.getAttribute("data-group") === g; }) : [a];
        show(album.indexOf(a));
        dlg.showModal();
      });
    });
    dlg.querySelector(".lb-prev").addEventListener("click", function () { show(idx - 1); });
    dlg.querySelector(".lb-next").addEventListener("click", function () { show(idx + 1); });
    dlg.querySelector(".lb-close").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") show(idx + 1);
      if (e.key === "ArrowLeft") show(idx - 1);
    });
    dlg.addEventListener("close", function () { lbImg.removeAttribute("src"); });
  }

  // ---- 3. Hero swarm ----------------------------------------------------
  // Robots do a random walk with collision avoidance. A target area (the
  // "black spot" of the ARES aggregation mission) follows the pointer; robots
  // near it steer toward it, and those inside slow down and light up, so the
  // swarm visibly aggregates wherever the visitor points.
  var canvas = document.getElementById("swarm");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.parentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, dpr = 1, robots = [], running = false, visible = true;
  var spot = { x: 0, y: 0, r: 70, tx: 0, ty: 0 };
  var R = 5;                 // robot radius (css px)
  var active = false;        // pointer is steering the spot
  var idleTimer = null;

  function resize() {
    var rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spot.r = Math.max(48, Math.min(80, W * 0.055));
    if (!active) { homeSpot(); spot.x = spot.tx; spot.y = spot.ty; }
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
    var ease = active ? 0.18 : 0.05;
    spot.x += (spot.tx - spot.x) * ease;
    spot.y += (spot.ty - spot.y) * ease;
    var n = robots.length, i, j, b, o, dx, dy, d2, min = (R * 2.6) * (R * 2.6);
    var reach = spot.r * (active ? 9 : 4.5);      // how far robots "sense" the spot
    var pull = active ? 0.14 : 0.06;              // how hard they turn toward it
    for (i = 0; i < n; i++) {
      b = robots[i];
      var sx = spot.x - b.x, sy = spot.y - b.y;
      var dist = Math.sqrt(sx * sx + sy * sy);
      var inSpot = dist < spot.r;
      b.a += (Math.random() - 0.5) * (inSpot ? 0.15 : 0.5);
      if (dist < reach && dist > 1) {
        var want = Math.atan2(sy, sx), diff = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
        b.a += diff * pull;
      }
      var v = inSpot ? 0.15 : (active && dist < reach ? 1.9 : 0.75);
      b.x += Math.cos(b.a) * v;
      b.y += Math.sin(b.a) * v;
      b.glow += ((inSpot ? 1 : 0) - b.glow) * 0.08;
      if (b.x < R) { b.x = R; b.a = Math.PI - b.a; }
      if (b.x > W - R) { b.x = W - R; b.a = Math.PI - b.a; }
      if (b.y < R) { b.y = R; b.a = -b.a; }
      if (b.y > H - R) { b.y = H - R; b.a = -b.a; }
    }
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

  // Robots are dimmed behind the text column so the copy stays readable,
  // except near the spot, where they are always drawn at full strength.
  function textFade(x, y) {
    var edge = W > 860 ? W * 0.5 : W;
    var fx = W > 860 ? Math.min(1, Math.max(0, (x - edge * 0.55) / (edge * 0.45))) : 0;
    var fy = W > 860 ? 0 : Math.min(1, Math.max(0, (y - H * 0.6) / (H * 0.2)));
    return 0.35 + 0.65 * Math.max(fx, fy);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(4, 14, 28, 0.6)";
    ctx.fill();
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.strokeStyle = active ? "rgba(127, 178, 240, 0.7)" : "rgba(127, 178, 240, 0.35)";
    ctx.stroke();
    for (var i = 0; i < robots.length; i++) {
      var b = robots[i], g = b.glow;
      var dxs = b.x - spot.x, dys = b.y - spot.y;
      var near = Math.max(0, 1 - Math.sqrt(dxs * dxs + dys * dys) / (spot.r * 3));
      var vis = Math.max(textFade(b.x, b.y), near, g);
      ctx.globalAlpha = vis;
      ctx.beginPath();
      ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + Math.round(127 + 100 * g) + "," + Math.round(178 + 60 * g) + ",255," + (0.5 + 0.5 * g).toFixed(2) + ")";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + Math.cos(b.a) * R * 1.7, b.y + Math.sin(b.a) * R * 1.7);
      ctx.strokeStyle = "rgba(10, 31, 58, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (!running) return;
    step(); draw();
    requestAnimationFrame(loop);
  }
  // With reduced motion the swarm only moves while the visitor interacts.
  function wantsMotion() { return visible && !document.hidden && (!reduce || active); }
  function start() { if (!running && wantsMotion()) { running = true; requestAnimationFrame(loop); } }
  function stop() { running = false; }

  function pointTo(clientX, clientY) {
    var r = hero.getBoundingClientRect();
    spot.tx = clientX - r.left;
    spot.ty = clientY - r.top;
    active = true;
    start();
    clearTimeout(idleTimer);
  }
  function release(delay) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      active = false;
      homeSpot();
      if (reduce) setTimeout(function () { if (!active) stop(); }, 2500);
    }, delay);
  }

  resize();
  if (reduce) {
    for (var k = 0; k < 600; k++) step();
    draw();
  } else {
    start();
  }

  window.addEventListener("resize", function () { resize(); if (!running) draw(); });

  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    pointTo(e.clientX, e.clientY);
  });
  hero.addEventListener("pointerleave", function (e) {
    if (e.pointerType !== "touch") release(0);
  });
  // On touch screens, a tap moves the spot; it returns home after a while.
  hero.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch" || e.target.closest("a, button")) return;
    pointTo(e.clientX, e.clientY);
    release(6000);
  });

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
