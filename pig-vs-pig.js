// ----- Pig vs Pig game -----
// Each side has 10 acorns. The left pig (the computer) and the right pig (you)
// each guard their own acorns and try to eat the other side's acorns.
// The first pig to eat all 10 of the other side's acorns wins.
// Controls: the arrow keys move the right pig.
//
// The left pig repeats two 4-second phases:
//   1. DEFEND: it moves up and down at random near its own acorns
//   2. ATTACK: it runs across to eat acorns from the right side
// The pigs can't walk through each other, so you can block the left pig.
(function () {
  var canvas = document.getElementById('pig-canvas');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var startBtn = document.getElementById('pig-start');
  var scoreEl = document.getElementById('pig-score');
  var phaseEl = document.getElementById('pig-phase');
  var statusEl = document.getElementById('pig-status');

  // ----- Settings (change these to tune the game) -----
  var W = 800;
  var H = 360;
  var PIG_R = 20;            // pig size (radius in pixels)
  var ACORN_R = 9;           // acorn size (radius in pixels)
  var PLAYER_SPEED = 170;    // your pig, pixels per second
  var AI_SPEED = 160;        // left pig, pixels per second (a bit slower than you)
  var PHASE_SECONDS = 4;     // seconds spent defending, then attacking, then defending...
  var ACORNS_PER_SIDE = 10;
  var AI_HOME_X = 200;       // where the left pig stands while defending (your pig starts the same distance from the right edge)
  var AI_TURN_MIN = 0.4;     // the defending pig changes direction every 0.4 to 1.0 seconds
  var AI_TURN_MAX = 1.0;

  canvas.width = W;
  canvas.height = H;

  // ----- Game state -----
  var leftPig = { x: AI_HOME_X, y: H / 2, facing: 1 };      // facing 1 = looks right
  var rightPig = { x: W - 150, y: H / 2, facing: -1 };      // facing -1 = looks left
  var leftAcorns = [];    // acorns the left pig guards (you eat these)
  var rightAcorns = [];   // acorns your pig guards (the left pig eats these)
  var keys = { up: false, down: false, left: false, right: false };
  var playing = false;
  var lastFrame = 0;

  // Left pig brain
  var phase = 'defend';   // 'defend' or 'attack'
  var phaseTimer = 0;     // seconds spent in the current phase
  var wanderDir = 1;      // -1 = up, 1 = down
  var wanderTimer = 0;    // seconds until the next random direction change
  var stuckTimer = 0;     // how long the left pig has been blocked
  var detourDir = 0;      // when blocked, sidestep up (-1) or down (1)
  var detourTimer = 0;

  // Two columns of five acorns along each edge (10 per side)
  function makeAcorns(firstX, secondX) {
    var list = [];
    for (var i = 0; i < ACORNS_PER_SIDE; i++) {
      var column = i % 2;
      var row = Math.floor(i / 2);
      list.push({
        x: column === 0 ? firstX : secondX,
        y: 40 + row * ((H - 80) / 4),
        eaten: false
      });
    }
    return list;
  }

  function remaining(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) { if (!list[i].eaten) { n++; } }
    return n;
  }

  // ----- Drawing -----
  function drawAcorn(a) {
    if (a.eaten) { return; }
    // nut
    ctx.fillStyle = '#a1662f';
    ctx.beginPath();
    ctx.ellipse(a.x, a.y + 2, ACORN_R - 1, ACORN_R, 0, 0, Math.PI * 2);
    ctx.fill();
    // cap
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.arc(a.x, a.y - 3, ACORN_R, Math.PI, 0);
    ctx.fill();
    // stem
    ctx.fillRect(a.x - 1, a.y - ACORN_R - 3, 2, 4);
  }

  function drawPig(p, bodyColor) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);  // flips the drawing so the pig faces its enemy
    // ears
    ctx.fillStyle = '#ec7fa0';
    ctx.beginPath();
    ctx.moveTo(-4, -PIG_R + 4); ctx.lineTo(-14, -PIG_R - 8); ctx.lineTo(4, -PIG_R + 1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -PIG_R + 2); ctx.lineTo(10, -PIG_R - 9); ctx.lineTo(15, -PIG_R + 8);
    ctx.fill();
    // body
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(0, 0, PIG_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#c2557a';
    ctx.stroke();
    // snout
    ctx.fillStyle = '#f48fb1';
    ctx.beginPath();
    ctx.ellipse(PIG_R - 4, 4, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8e2d52';
    ctx.fillRect(PIG_R - 8, 2, 3, 5);
    ctx.fillRect(PIG_R - 2, 2, 3, 5);
    // eye
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(6, -6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    // grass, with a darker half for each side
    ctx.fillStyle = '#7cc576';
    ctx.fillRect(0, 0, W / 2, H);
    ctx.fillStyle = '#6bb866';
    ctx.fillRect(W / 2, 0, W / 2, H);
    // dashed line down the middle
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    leftAcorns.forEach(drawAcorn);
    rightAcorns.forEach(drawAcorn);
    drawPig(leftPig, '#f8a5c2');
    drawPig(rightPig, '#ffb74d');
  }

  function showScore() {
    // "Eaten" counts are the acorns taken from the OTHER side
    var youAte = ACORNS_PER_SIDE - remaining(leftAcorns);
    var leftAte = ACORNS_PER_SIDE - remaining(rightAcorns);
    scoreEl.textContent = 'You ate: ' + youAte + ' / ' + ACORNS_PER_SIDE +
      '   |   Left pig ate: ' + leftAte + ' / ' + ACORNS_PER_SIDE;
  }

  function showPhase() {
    phaseEl.textContent = playing
      ? (phase === 'defend' ? 'Left pig: defending' : 'Left pig: attacking!')
      : '';
  }

  // ----- Moving and bumping -----
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function overlapsPig(x, y, other) {
    var dx = x - other.x;
    var dy = y - other.y;
    return dx * dx + dy * dy < (PIG_R * 2) * (PIG_R * 2);
  }

  // Move a pig by (dx, dy). The pig stays on the board and can't walk into the
  // other pig. It tries each direction separately, so it slides along the
  // other pig instead of sticking. Returns how far it really moved.
  function movePig(pig, other, dx, dy) {
    var startX = pig.x;
    var startY = pig.y;
    var nx = clamp(pig.x + dx, PIG_R, W - PIG_R);
    if (!overlapsPig(nx, pig.y, other)) { pig.x = nx; }
    var ny = clamp(pig.y + dy, PIG_R, H - PIG_R);
    if (!overlapsPig(pig.x, ny, other)) { pig.y = ny; }
    return Math.sqrt((pig.x - startX) * (pig.x - startX) + (pig.y - startY) * (pig.y - startY));
  }

  // Eat any acorn of the other side that the pig is touching.
  function eatAcorns(pig, list) {
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.eaten) { continue; }
      var dx = pig.x - a.x;
      var dy = pig.y - a.y;
      var reach = PIG_R + ACORN_R - 4;
      if (dx * dx + dy * dy <= reach * reach) { a.eaten = true; }
    }
  }

  // ----- The left pig (computer) -----
  function nearestAcorn(pig, list) {
    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < list.length; i++) {
      if (list[i].eaten) { continue; }
      var dx = list[i].x - pig.x;
      var dy = list[i].y - pig.y;
      var d = dx * dx + dy * dy;
      if (d < bestDist) { bestDist = d; best = list[i]; }
    }
    return best;
  }

  function updateLeftPig(dt) {
    phaseTimer += dt;
    if (phaseTimer >= PHASE_SECONDS) {
      phaseTimer = 0;
      phase = (phase === 'defend') ? 'attack' : 'defend';
      wanderTimer = 0;
      stuckTimer = 0;
      detourTimer = 0;
      showPhase();
    }

    var step = AI_SPEED * dt;
    var dx = 0;
    var dy = 0;

    if (phase === 'defend') {
      // Move up and down at random. Drift back to the home spot if far away.
      wanderTimer -= dt;
      if (wanderTimer <= 0) {
        wanderDir = Math.random() < 0.5 ? -1 : 1;
        wanderTimer = AI_TURN_MIN + Math.random() * (AI_TURN_MAX - AI_TURN_MIN);
      }
      // bounce off the top and bottom edges
      if (leftPig.y <= PIG_R + 1) { wanderDir = 1; }
      if (leftPig.y >= H - PIG_R - 1) { wanderDir = -1; }
      dy = wanderDir * step;
      if (Math.abs(leftPig.x - AI_HOME_X) > 4) {
        dx = (leftPig.x < AI_HOME_X ? 1 : -1) * Math.min(step, Math.abs(leftPig.x - AI_HOME_X));
      }
      leftPig.facing = 1;
      movePig(leftPig, rightPig, dx, dy);
    } else {
      // Go and eat the nearest acorn on the right side.
      var target = nearestAcorn(leftPig, rightAcorns);
      if (!target) { return; }
      var tx = target.x - leftPig.x;
      var ty = target.y - leftPig.y;
      var len = Math.sqrt(tx * tx + ty * ty) || 1;
      dx = tx / len * step;
      dy = ty / len * step;

      // If you are blocking the way, sidestep up or down for a moment.
      if (detourTimer > 0) {
        detourTimer -= dt;
        dy = detourDir * step;
        dx = dx * 0.4;
      }
      var moved = movePig(leftPig, rightPig, dx, dy);
      if (detourTimer <= 0 && moved < step * 0.3) {
        stuckTimer += dt;
        if (stuckTimer > 0.15) {
          stuckTimer = 0;
          detourTimer = 0.5;
          detourDir = Math.random() < 0.5 ? -1 : 1;
        }
      } else if (moved >= step * 0.3) {
        stuckTimer = 0;
      }
      if (dx !== 0) { leftPig.facing = dx > 0 ? 1 : -1; }
    }
    eatAcorns(leftPig, rightAcorns);
  }

  // ----- Your pig -----
  function updateRightPig(dt) {
    var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      var len = Math.sqrt(dx * dx + dy * dy);
      movePig(rightPig, leftPig, dx / len * PLAYER_SPEED * dt, dy / len * PLAYER_SPEED * dt);
      if (dx !== 0) { rightPig.facing = dx > 0 ? 1 : -1; }
    }
    eatAcorns(rightPig, leftAcorns);
  }

  // ----- Game flow -----
  function clearKeys() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
  }

  function setup() {
    leftPig.x = AI_HOME_X;
    leftPig.y = H / 2;
    leftPig.facing = 1;
    rightPig.x = W - AI_HOME_X;
    rightPig.y = H / 2;
    rightPig.facing = -1;
    leftAcorns = makeAcorns(40, 80);
    rightAcorns = makeAcorns(W - 40, W - 80);
    phase = 'defend';
    phaseTimer = 0;
    wanderTimer = 0;
    stuckTimer = 0;
    detourTimer = 0;
    clearKeys();
  }

  function startGame() {
    setup();
    playing = true;
    startBtn.disabled = true;
    statusEl.textContent = 'Go! Eat all 10 acorns on the left side. Block the left pig from eating yours!';
    showScore();
    showPhase();
    draw();
    requestAnimationFrame(function (now) {
      lastFrame = now;
      requestAnimationFrame(loop);
    });
  }

  function endGame(message, buttonText) {
    playing = false;
    clearKeys();
    startBtn.disabled = false;
    startBtn.textContent = buttonText;
    statusEl.textContent = message;
    showScore();
    showPhase();
    draw();
    startBtn.focus();
  }

  function loop(now) {
    if (!playing) { return; }

    // Stop if the Games tab was closed while playing
    if (canvas.offsetParent === null) {
      playing = false;
      clearKeys();
      startBtn.disabled = false;
      startBtn.textContent = 'Start';
      statusEl.textContent = 'Game stopped because you left the Games tab. Press Start to play again.';
      showPhase();
      return;
    }

    var dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;

    updateRightPig(dt);
    updateLeftPig(dt);
    showScore();

    // Who finished first? (Checked right after each pig moves; you are checked first
    // only if both finish in the very same frame.)
    var youWin = remaining(leftAcorns) === 0;
    var leftWins = remaining(rightAcorns) === 0;
    if (youWin) {
      endGame('You win! You ate all the left side acorns first.', 'Play again');
      return;
    }
    if (leftWins) {
      endGame('The left pig wins. It ate all your acorns. Press "Try again" to play another round.', 'Try again');
      return;
    }

    draw();
    requestAnimationFrame(loop);
  }

  // ----- Keyboard controls (arrow keys) -----
  var KEY_DIRS = {
    'ArrowUp': 'up',
    'ArrowDown': 'down',
    'ArrowLeft': 'left',
    'ArrowRight': 'right'
  };

  document.addEventListener('keydown', function (e) {
    var dir = KEY_DIRS[e.key];
    if (playing && dir) {
      keys[dir] = true;
      e.preventDefault();  // stop the arrow keys from scrolling the page
    }
  });

  document.addEventListener('keyup', function (e) {
    var dir = KEY_DIRS[e.key];
    if (dir) { keys[dir] = false; }
  });

  window.addEventListener('blur', clearKeys);
  startBtn.addEventListener('click', startGame);

  setup();
  showScore();
  draw();
})();
