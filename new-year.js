// ----- Happy New Year 2027 banner -----
// Draws falling snowflakes and confetti on a canvas that sits behind the greeting
// text. The page needs: <div id="new-year" class="new-year"> with a
// <canvas class="ny-canvas"> inside it (see index.html).
// People who ask their device to reduce motion get one still picture instead.
(function () {
  var box = document.getElementById('new-year');
  if (!box) { return; }
  var canvas = box.querySelector('.ny-canvas');
  if (!canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext('2d');

  // ----- Settings (change these to tune the look) -----
  var SNOW_PER_PIXEL = 1 / 6500;       // snowflakes per square pixel of banner
  var CONFETTI_PER_PIXEL = 1 / 5500;   // confetti pieces per square pixel of banner
  var MIN_SNOW = 22, MAX_SNOW = 80;
  var MIN_CONFETTI = 30, MAX_CONFETTI = 110;
  var SNOW_SPEED = [22, 55];            // pixels per second, slowest and fastest
  var CONFETTI_SPEED = [55, 120];
  var CONFETTI_COLORS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ff6e40', '#ffffff'];

  var width = 0;     // size of the banner in CSS pixels
  var height = 0;
  var snow = [];
  var confetti = [];
  var running = false;
  var lastFrame = 0;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ----- Particles -----
  function newSnow(anywhere) {
    return {
      x: rand(0, width),
      y: anywhere ? rand(0, height) : rand(-20, -4),   // start above the top when refilling
      r: rand(1.6, 5.5),                               // size of the flake
      speed: rand(SNOW_SPEED[0], SNOW_SPEED[1]),
      sway: rand(6, 22),                               // how far it drifts sideways
      swaySpeed: rand(0.6, 1.6),
      phase: rand(0, Math.PI * 2),
      spin: rand(-1, 1),
      angle: rand(0, Math.PI),
      alpha: rand(0.55, 1)
    };
  }

  function newConfetti(anywhere) {
    return {
      x: rand(0, width),
      y: anywhere ? rand(0, height) : rand(-20, -4),
      w: rand(5, 10),
      h: rand(3, 6),
      speed: rand(CONFETTI_SPEED[0], CONFETTI_SPEED[1]),
      sway: rand(8, 26),
      swaySpeed: rand(0.8, 2.2),
      phase: rand(0, Math.PI * 2),
      angle: rand(0, Math.PI * 2),
      spin: rand(-5, 5),                               // radians per second
      flip: rand(0, Math.PI * 2),                      // makes the piece flutter
      flipSpeed: rand(3, 8),
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]
    };
  }

  function fillParticles() {
    var area = width * height;
    var nSnow = clamp(Math.round(area * SNOW_PER_PIXEL), MIN_SNOW, MAX_SNOW);
    var nConf = clamp(Math.round(area * CONFETTI_PER_PIXEL), MIN_CONFETTI, MAX_CONFETTI);
    snow = [];
    confetti = [];
    for (var i = 0; i < nSnow; i++) { snow.push(newSnow(true)); }
    for (var j = 0; j < nConf; j++) { confetti.push(newConfetti(true)); }
  }

  // ----- Sizing: keep the canvas sharp on high-resolution screens -----
  function resize() {
    var rect = box.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    if (w === width && h === height) { return; }
    width = w;
    height = h;
    var ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fillParticles();
    if (!running) { draw(); }     // a still picture stays correct after a resize
  }

  // ----- Drawing -----
  function drawFlake(p) {
    ctx.globalAlpha = p.alpha;
    if (p.r < 3.2) {
      // small flakes are soft dots
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // bigger flakes have six arms, each with two little branches
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, p.r * 0.28);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var a = 0; a < 6; a++) {
      ctx.save();
      ctx.rotate(a * Math.PI / 3);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -p.r * 1.5);
      ctx.moveTo(0, -p.r * 0.9);
      ctx.lineTo(-p.r * 0.45, -p.r * 1.3);
      ctx.moveTo(0, -p.r * 0.9);
      ctx.lineTo(p.r * 0.45, -p.r * 1.3);
      ctx.restore();
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawConfetti(c) {
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.scale(1, Math.cos(c.flip));        // squashing the piece makes it look like it is turning over
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (var i = 0; i < confetti.length; i++) { drawConfetti(confetti[i]); }
    for (var j = 0; j < snow.length; j++) { drawFlake(snow[j]); }
    ctx.globalAlpha = 1;
  }

  // ----- Motion -----
  function update(dt) {
    var i, p;
    for (i = 0; i < snow.length; i++) {
      p = snow[i];
      p.y += p.speed * dt;
      p.phase += p.swaySpeed * dt;
      p.x += Math.sin(p.phase) * p.sway * dt;
      p.angle += p.spin * dt;
      if (p.y - p.r * 1.6 > height) { snow[i] = newSnow(false); }   // fell out the bottom: start again at the top
    }
    for (i = 0; i < confetti.length; i++) {
      p = confetti[i];
      p.y += p.speed * dt;
      p.phase += p.swaySpeed * dt;
      p.x += Math.sin(p.phase) * p.sway * dt;
      p.angle += p.spin * dt;
      p.flip += p.flipSpeed * dt;
      if (p.y - p.w > height) { confetti[i] = newConfetti(false); }
    }
  }

  function loop(now) {
    if (!running) { return; }
    // dt is capped, so the pieces do not jump after the browser tab was in the background
    var dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduceMotion) { return; }
    running = true;
    requestAnimationFrame(function (now) {
      lastFrame = now;
      requestAnimationFrame(loop);
    });
  }

  function stop() { running = false; }

  // Pause when the visitor switches to another browser tab, resume when they come back
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stop(); } else { start(); }
  });

  window.addEventListener('resize', resize);

  resize();
  draw();
  start();
})();
