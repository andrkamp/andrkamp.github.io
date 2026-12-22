// ----- Smiley Dash (a geometry dash style game) -----
// A square with a smiley face races along the grass. Round purple and pink
// obstacles of different sizes come toward it. Press the up arrow key (or the
// up arrow button under the game) to jump over them. Touching one ends the run.
// The game slowly speeds up. The score is the number of obstacles jumped.
(function () {
  var canvas = document.getElementById('dash-canvas');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var startBtn = document.getElementById('dash-start');
  var jumpBtn = document.getElementById('dash-jump');
  var scoreEl = document.getElementById('dash-score');
  var bestEl = document.getElementById('dash-best');
  var statusEl = document.getElementById('dash-status');

  // ----- Settings (change these to tune the game) -----
  var W = 800;
  var H = 300;
  var GROUND_Y = H - 50;     // top of the grass
  var PLAYER_X = 120;        // the square stays at this spot; the world moves
  var SIZE = 36;             // the square is SIZE x SIZE pixels
  var GRAVITY = 2200;        // pixels per second per second
  var JUMP_SPEED = 820;      // upward speed at the start of a jump (about 150 pixels high)
  var START_SPEED = 300;     // how fast the obstacles come at the start (pixels per second)
  var MAX_SPEED = 560;       // fastest speed
  var SPEED_UP = 8;          // speed added every second
  var MIN_R = 12;            // smallest obstacle radius
  var MAX_R = 34;            // biggest obstacle radius
  var JUMP_BUFFER = 0.12;    // a jump pressed this many seconds before landing still counts
  var HIT_SLACK = 3;         // a little forgiveness so near misses don't count as crashes
  var COLORS = ['#9c27b0', '#ba68c8', '#7b1fa2', '#ce93d8', '#e91e63', '#f06292', '#ff80ab', '#ad1457'];

  canvas.width = W;
  canvas.height = H;

  // ----- Game state -----
  var groundTop = GROUND_Y - SIZE;   // the square's top edge when it stands on the grass
  var player = { y: groundTop, vy: 0, onGround: true };
  var obstacles = [];
  var speed = START_SPEED;
  var nextSpawnIn = 0;     // pixels until the next obstacle appears
  var score = 0;
  var scroll = 0;          // how far the grass has moved (for drawing)
  var jumpQueued = 0;      // seconds left on a pressed-but-not-yet-done jump
  var playing = false;
  var crashed = false;
  var lastFrame = 0;

  // ----- Best score (kept in the browser, like the car maze best time) -----
  function loadBest() {
    try { return parseInt(localStorage.getItem('smileyDashBest'), 10) || 0; } catch (e) { return 0; }
  }
  function saveBest(n) {
    try { localStorage.setItem('smileyDashBest', String(n)); } catch (e) { /* storage blocked */ }
  }
  function showScore() {
    scoreEl.textContent = 'Score: ' + score;
    var best = loadBest();
    bestEl.textContent = best ? 'Best: ' + best : '';
  }

  // ----- Obstacles -----
  function randomBetween(lo, hi) { return lo + Math.random() * (hi - lo); }

  function spawnObstacle() {
    var r = Math.round(randomBetween(MIN_R, MAX_R));
    obstacles.push({
      x: W + r,
      r: r,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      passed: false
    });
    // Leave enough room after each obstacle to land and jump again at the current speed.
    var minGap = speed * 0.85 + 2 * MAX_R + SIZE;
    nextSpawnIn = minGap + Math.random() * 260;
  }

  // Does the square touch this circle? (closest point of the square to the circle's center)
  function hits(o) {
    var left = PLAYER_X + HIT_SLACK;
    var right = PLAYER_X + SIZE - HIT_SLACK;
    var top = player.y + HIT_SLACK;
    var bottom = player.y + SIZE - HIT_SLACK;
    var cx = o.x;
    var cy = GROUND_Y - o.r;          // obstacles sit on the grass
    var nx = Math.max(left, Math.min(cx, right));
    var ny = Math.max(top, Math.min(cy, bottom));
    var dx = cx - nx;
    var dy = cy - ny;
    return dx * dx + dy * dy < o.r * o.r;
  }

  // ----- Drawing -----
  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, '#81d4fa');
    g.addColorStop(1, '#e1f5fe');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, GROUND_Y);
    // a few clouds that drift slowly
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (var i = 0; i < 4; i++) {
      var x = ((i * 230 - scroll * 0.15) % (W + 160) + W + 160) % (W + 160) - 80;
      var y = 40 + (i % 2) * 35;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.arc(x + 20, y - 8, 22, 0, Math.PI * 2);
      ctx.arc(x + 44, y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGrass() {
    ctx.fillStyle = '#4caf50';
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = '#388e3c';
    ctx.fillRect(0, GROUND_Y, W, 6);
    // grass blades that move with the ground, so it looks like racing
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 2;
    ctx.beginPath();
    var offset = scroll % 24;
    for (var x = -offset; x < W + 24; x += 24) {
      ctx.moveTo(x, GROUND_Y + 2);
      ctx.lineTo(x + 5, GROUND_Y - 8);
      ctx.moveTo(x + 10, GROUND_Y + 2);
      ctx.lineTo(x + 12, GROUND_Y - 6);
      ctx.moveTo(x + 6, GROUND_Y + 22);
      ctx.lineTo(x + 9, GROUND_Y + 14);
    }
    ctx.stroke();
  }

  function drawObstacle(o) {
    var cy = GROUND_Y - o.r;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.arc(o.x, cy, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.stroke();
    // a shine so it looks round
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(o.x - o.r * 0.35, cy - o.r * 0.35, o.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer() {
    var x = PLAYER_X;
    var y = player.y;
    // the square
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(x, y, SIZE, SIZE);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5d4037';
    ctx.strokeRect(x + 1.5, y + 1.5, SIZE - 3, SIZE - 3);
    // the face
    ctx.fillStyle = '#3e2723';
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = 2.5;
    if (crashed) {
      // X eyes and a frown
      [[x + 11, y + 13], [x + 25, y + 13]].forEach(function (p) {
        ctx.beginPath();
        ctx.moveTo(p[0] - 3, p[1] - 3); ctx.lineTo(p[0] + 3, p[1] + 3);
        ctx.moveTo(p[0] + 3, p[1] - 3); ctx.lineTo(p[0] - 3, p[1] + 3);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(x + SIZE / 2, y + 30, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      // round eyes and a smile
      ctx.beginPath(); ctx.arc(x + 11, y + 13, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 25, y + 13, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(x + SIZE / 2, y + 19, 8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }

  function draw() {
    drawSky();
    drawGrass();
    obstacles.forEach(drawObstacle);
    drawPlayer();
    if (crashed) {
      ctx.beginPath();
      ctx.arc(PLAYER_X + SIZE / 2, player.y + SIZE / 2, SIZE * 0.85, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff1744';
      ctx.stroke();
    }
  }

  // ----- Jumping -----
  function requestJump() {
    if (!playing) { return; }
    jumpQueued = JUMP_BUFFER;
  }

  // ----- One step of the game -----
  function update(dt) {
    speed = Math.min(MAX_SPEED, speed + SPEED_UP * dt);
    var move = speed * dt;
    scroll += move;

    // the square falls back down after a jump
    if (!player.onGround) {
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y >= groundTop) {
        player.y = groundTop;
        player.vy = 0;
        player.onGround = true;
      }
    }
    // start a jump (only from the grass: no jumping again in the air)
    if (jumpQueued > 0) {
      if (player.onGround) {
        player.vy = -JUMP_SPEED;
        player.onGround = false;
        jumpQueued = 0;
      } else {
        jumpQueued -= dt;
      }
    }

    // move the obstacles toward the square
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      o.x -= move;
      if (!o.passed && o.x + o.r < PLAYER_X) {
        o.passed = true;
        score++;
      }
    }
    obstacles = obstacles.filter(function (o) { return o.x + o.r > -10; });

    nextSpawnIn -= move;
    if (nextSpawnIn <= 0) { spawnObstacle(); }

    for (var j = 0; j < obstacles.length; j++) {
      if (hits(obstacles[j])) { return true; }   // crashed
    }
    return false;
  }

  // ----- Game flow -----
  function resetWorld() {
    player.y = groundTop;
    player.vy = 0;
    player.onGround = true;
    obstacles = [];
    speed = START_SPEED;
    nextSpawnIn = 350;       // a short run before the first obstacle
    score = 0;
    jumpQueued = 0;
    crashed = false;
  }

  function startGame() {
    resetWorld();
    playing = true;
    startBtn.disabled = true;
    statusEl.textContent = 'Go! Press the up arrow (or the button below) to jump over the balls.';
    showScore();
    draw();
    requestAnimationFrame(function (now) {
      lastFrame = now;
      requestAnimationFrame(loop);
    });
  }

  function endGame(message) {
    playing = false;
    jumpQueued = 0;
    if (score > loadBest()) {
      saveBest(score);
      message += ' New best score!';
    }
    showScore();
    startBtn.disabled = false;
    startBtn.textContent = 'Try again';
    statusEl.textContent = message;
    draw();
    startBtn.focus();
  }

  function loop(now) {
    if (!playing) { return; }
    var dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;

    if (update(dt)) {
      crashed = true;
      endGame('Crash! You jumped over ' + score + (score === 1 ? ' ball.' : ' balls.') + ' Press "Try again" to play again.');
      return;
    }
    showScore();
    draw();
    requestAnimationFrame(loop);
  }

  // ----- Controls -----
  // The up arrow key on the keyboard
  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' && playing) {
      e.preventDefault();          // stop the arrow key from scrolling the page
      requestJump();
    }
  });

  // The up arrow button: jump as soon as it is pressed (mouse, finger, or pen)
  jumpBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    requestJump();
  });
  // Pressing the button with Enter or Space from the keyboard
  jumpBtn.addEventListener('click', function (e) {
    if (e.detail === 0) { requestJump(); }
  });

  // Stop the run if the visitor switches to another browser tab
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing) {
      endGame('Game stopped because you left the page. Press "Try again" to play again.');
    }
  });

  startBtn.addEventListener('click', startGame);

  resetWorld();
  showScore();
  draw();
})();
