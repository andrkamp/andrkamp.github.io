// ----- Space Shooter game -----
// Spaceships fly down from the top of a dark, starry sky. You control the gun at
// the bottom. Move it left and right and shoot the ships before they reach the
// bottom. If a ship touches the bottom, the game is over. Every ship you shoot
// down is 1 point. The ships fly faster the longer you play.
//
// Controls:
//   Left / Right arrow keys, or the left and right buttons: move the gun
//   Space bar, or the FIRE button: shoot (hold it down to keep shooting)
(function () {
  var canvas = document.getElementById('space-canvas');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var startBtn = document.getElementById('space-start');
  var scoreEl = document.getElementById('space-score');
  var bestEl = document.getElementById('space-best');
  var statusEl = document.getElementById('space-status');
  var leftBtn = document.getElementById('space-left');
  var rightBtn = document.getElementById('space-right');
  var fireBtn = document.getElementById('space-fire');

  // ----- Settings (change these to tune the game) -----
  var W = 600;
  var H = 640;
  var GUN_W = 44;              // width of the gun
  var GUN_H = 34;              // height of the gun
  var GUN_Y = H - GUN_H - 12;  // top of the gun
  var GUN_SPEED = 360;         // pixels per second
  var BULLET_SPEED = 620;      // pixels per second, upward
  var FIRE_DELAY = 0.22;       // seconds between shots when the fire button is held
  var SHIP_W = 40;
  var SHIP_H = 30;
  var START_SHIP_SPEED = 45;   // how fast ships fall at the start (pixels per second)
  var SHIP_SPEED_UP = 3;       // added to the ship speed every second
  var MAX_SHIP_SPEED = 260;    // fastest ship speed
  var SPAWN_EVERY = 1.3;       // a new ship every 1.3 seconds
  var BOTTOM_Y = H - 4;        // a ship that reaches this line ends the game
  var STAR_COUNT = 110;
  var SHIP_COLORS = ['#ef5350', '#ab47bc', '#42a5f5', '#26a69a', '#ffca28', '#ff7043', '#66bb6a', '#ec407a'];

  canvas.width = W;
  canvas.height = H;

  // ----- Game state -----
  var gunX = (W - GUN_W) / 2;  // left edge of the gun
  var bullets = [];
  var ships = [];
  var sparks = [];             // little pieces flying out of an exploded ship
  var stars = [];
  var score = 0;
  var elapsed = 0;             // seconds since Start
  var shipSpeed = START_SHIP_SPEED;
  var spawnTimer = 0;
  var fireTimer = 0;
  var keys = { left: false, right: false, fire: false };
  var playing = false;
  var lostShip = null;         // the ship that reached the bottom (drawn in red)
  var lastFrame = 0;

  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }

  // ----- Stars in the background -----
  function makeStars() {
    stars = [];
    for (var i = 0; i < STAR_COUNT; i++) {
      var depth = Math.random();             // far stars are small, dim, and slow
      stars.push({ x: rand(0, W), y: rand(0, H), size: depth < 0.7 ? 1 : 2, speed: 15 + depth * 45, alpha: 0.35 + depth * 0.65 });
    }
  }

  // ----- Best score (kept in the browser) -----
  function loadBest() {
    try { return parseInt(localStorage.getItem('spaceShooterBest'), 10) || 0; } catch (e) { return 0; }
  }
  function saveBest(n) {
    try { localStorage.setItem('spaceShooterBest', String(n)); } catch (e) { /* storage blocked */ }
  }
  function showScore() {
    scoreEl.textContent = 'Score: ' + score;
    var best = loadBest();
    bestEl.textContent = best ? 'Best: ' + best : '';
  }

  // ----- Shooting -----
  function shoot() {
    bullets.push({ x: gunX + GUN_W / 2, y: GUN_Y - 6 });
    fireTimer = FIRE_DELAY;
  }

  // ----- Spaceships -----
  function spawnShip() {
    // try a few spots so a new ship does not land on top of one that just appeared
    var x = rand(8, W - SHIP_W - 8);
    for (var tries = 0; tries < 6; tries++) {
      var clash = ships.some(function (s) { return s.y < SHIP_H * 2 && Math.abs(s.x - x) < SHIP_W + 6; });
      if (!clash) { break; }
      x = rand(8, W - SHIP_W - 8);
    }
    ships.push({ x: x, y: -SHIP_H, color: SHIP_COLORS[Math.floor(Math.random() * SHIP_COLORS.length)], wobble: rand(0, Math.PI * 2) });
  }

  function explode(s) {
    for (var i = 0; i < 14; i++) {
      var a = rand(0, Math.PI * 2);
      var v = rand(60, 220);
      sparks.push({ x: s.x + SHIP_W / 2, y: s.y + SHIP_H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), color: i % 3 === 0 ? '#fff59d' : s.color });
    }
  }

  // ----- Drawing -----
  function drawStars() {
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = st.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(s, danger) {
    var x = s.x, y = s.y, w = SHIP_W, h = SHIP_H;
    // body: pointed nose at the bottom (the ships fly down)
    ctx.fillStyle = danger ? '#ff1744' : s.color;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h);            // nose
    ctx.lineTo(x + w, y + h * 0.35);         // right wing tip
    ctx.lineTo(x + w * 0.72, y);             // right back corner
    ctx.lineTo(x + w * 0.28, y);             // left back corner
    ctx.lineTo(x, y + h * 0.35);             // left wing tip
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();
    // cockpit window
    ctx.fillStyle = '#b3e5fc';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h * 0.45, w * 0.13, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // engine glow at the back
    ctx.fillStyle = '#ffab40';
    ctx.fillRect(x + w * 0.36, y - 4, w * 0.1, 5);
    ctx.fillRect(x + w * 0.54, y - 4, w * 0.1, 5);
  }

  function drawGun() {
    var x = gunX, y = GUN_Y;
    // barrel
    ctx.fillStyle = '#b0bec5';
    ctx.fillRect(x + GUN_W / 2 - 4, y - 8, 8, 16);
    // body
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.moveTo(x, y + GUN_H);
    ctx.lineTo(x + 8, y + 8);
    ctx.lineTo(x + GUN_W - 8, y + 8);
    ctx.lineTo(x + GUN_W, y + GUN_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0288d1';
    ctx.fillRect(x + 10, y + 16, GUN_W - 20, 8);
  }

  function draw() {
    drawStars();
    // the bottom line the ships must not reach
    ctx.fillStyle = lostShip ? '#ff1744' : 'rgba(255, 82, 82, 0.55)';
    ctx.fillRect(0, BOTTOM_Y, W, H - BOTTOM_Y);

    ctx.fillStyle = '#ffee58';
    for (var i = 0; i < bullets.length; i++) { ctx.fillRect(bullets[i].x - 2, bullets[i].y - 10, 4, 12); }

    for (var j = 0; j < ships.length; j++) { drawShip(ships[j], ships[j] === lostShip); }

    for (var k = 0; k < sparks.length; k++) {
      var p = sparks[k];
      ctx.globalAlpha = Math.max(0, p.life / 0.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    drawGun();
  }

  // ----- One step of the game -----
  function update(dt) {
    elapsed += dt;
    shipSpeed = Math.min(MAX_SHIP_SPEED, START_SHIP_SPEED + SHIP_SPEED_UP * elapsed);

    // stars drift down
    for (var i = 0; i < stars.length; i++) {
      stars[i].y += stars[i].speed * dt;
      if (stars[i].y > H) { stars[i].y -= H; stars[i].x = rand(0, W); }
    }

    // move the gun
    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    gunX = Math.max(0, Math.min(W - GUN_W, gunX + dir * GUN_SPEED * dt));

    // shoot while the fire button or space bar is held
    fireTimer -= dt;
    if (keys.fire && fireTimer <= 0) { shoot(); }

    // move bullets
    for (var b = 0; b < bullets.length; b++) { bullets[b].y -= BULLET_SPEED * dt; }
    bullets = bullets.filter(function (bl) { return bl.y > -12; });

    // new ships
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnShip(); spawnTimer = SPAWN_EVERY; }

    // move ships (with a little side-to-side wobble)
    for (var s = 0; s < ships.length; s++) {
      var sh = ships[s];
      sh.y += shipSpeed * dt;
      sh.wobble += dt * 2;
      sh.x = Math.max(0, Math.min(W - SHIP_W, sh.x + Math.sin(sh.wobble) * 20 * dt));
    }

    // bullets hitting ships
    for (var bi = bullets.length - 1; bi >= 0; bi--) {
      var bl2 = bullets[bi];
      for (var si = ships.length - 1; si >= 0; si--) {
        var t = ships[si];
        if (bl2.x >= t.x && bl2.x <= t.x + SHIP_W && bl2.y - 10 <= t.y + SHIP_H && bl2.y >= t.y) {
          explode(t);
          ships.splice(si, 1);
          bullets.splice(bi, 1);
          score++;
          break;
        }
      }
    }

    // exploding pieces
    for (var p = 0; p < sparks.length; p++) {
      sparks[p].x += sparks[p].vx * dt;
      sparks[p].y += sparks[p].vy * dt;
      sparks[p].life -= dt;
    }
    sparks = sparks.filter(function (sp) { return sp.life > 0; });

    // did a ship reach the bottom?
    for (var q = 0; q < ships.length; q++) {
      if (ships[q].y + SHIP_H >= BOTTOM_Y) { return ships[q]; }
    }
    return null;
  }

  // ----- Game flow -----
  function clearKeys() {
    keys.left = false;
    keys.right = false;
    keys.fire = false;
  }

  function resetWorld() {
    gunX = (W - GUN_W) / 2;
    bullets = [];
    ships = [];
    sparks = [];
    score = 0;
    elapsed = 0;
    shipSpeed = START_SHIP_SPEED;
    spawnTimer = 0.6;          // first ship shortly after Start
    fireTimer = 0;
    lostShip = null;
    clearKeys();
  }

  function startGame() {
    resetWorld();
    playing = true;
    startBtn.disabled = true;
    statusEl.textContent = 'Go! Shoot the spaceships before they reach the bottom.';
    showScore();
    draw();
    requestAnimationFrame(function (now) {
      lastFrame = now;
      requestAnimationFrame(loop);
    });
  }

  function endGame() {
    playing = false;
    clearKeys();
    var message = 'Game over! A spaceship reached the bottom. You shot down ' + score + (score === 1 ? ' ship.' : ' ships.');
    if (score > loadBest()) {
      saveBest(score);
      message += ' New best score!';
    }
    showScore();
    startBtn.disabled = false;
    startBtn.textContent = 'Play again';
    statusEl.textContent = message + ' Press "Play again" to try again.';
    draw();
    // Focus is not moved to the Play again button, so a space bar held down
    // for shooting does not start a new game by accident.
  }

  function loop(now) {
    if (!playing) { return; }
    // dt is capped, so the game does not jump ahead after the browser tab was in the background
    var dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;

    var landed = update(dt);
    if (landed) {
      lostShip = landed;
      endGame();
      return;
    }
    showScore();
    draw();
    requestAnimationFrame(loop);
  }

  // ----- Keyboard -----
  var KEY_DIRS = { 'ArrowLeft': 'left', 'ArrowRight': 'right', ' ': 'fire', 'Spacebar': 'fire' };

  document.addEventListener('keydown', function (e) {
    var k = KEY_DIRS[e.key];
    if (!k || !playing) { return; }
    e.preventDefault();             // no page scrolling, and no clicking a focused button
    if (k === 'fire' && !keys.fire && fireTimer <= 0) { shoot(); }   // shoot right away on a fresh press
    keys[k] = true;
  });

  document.addEventListener('keyup', function (e) {
    var k = KEY_DIRS[e.key];
    if (k) { keys[k] = false; }
  });

  window.addEventListener('blur', clearKeys);

  // ----- On-screen buttons: hold to move, hold FIRE to keep shooting -----
  function holdButton(btn, name) {
    function press(e) {
      if (e) { e.preventDefault(); }
      if (!playing) { return; }
      if (name === 'fire' && !keys.fire && fireTimer <= 0) { shoot(); }
      keys[name] = true;
    }
    function release() { keys[name] = false; }
    btn.addEventListener('pointerdown', function (e) {
      press(e);
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });  // no long-press menu on phones
    // keyboard users: holding Enter on a focused button works the same way
    btn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { press(e); } });
    btn.addEventListener('keyup', function (e) { if (e.key === 'Enter') { release(); } });
    btn.addEventListener('blur', release);
  }
  holdButton(leftBtn, 'left');
  holdButton(rightBtn, 'right');
  holdButton(fireBtn, 'fire');

  startBtn.addEventListener('click', startGame);

  makeStars();
  resetWorld();
  showScore();
  draw();
})();
