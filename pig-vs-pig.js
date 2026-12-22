// ----- Pig vs Pig game -----
// Each side has 10 acorns, in 5 pairs. A narrow brick wall separates each pair
// from the next one. The walls start at the edge of the board and run almost all
// the way to the middle, so every pair sits in its own lane. A pig that wants to
// eat a different pair has to go back to the open space in the middle first.
//
// The left pig (the computer) and the right pig (you) each guard their own
// acorns and try to eat the other side's acorns. The first pig to eat all 10 of
// the other side's acorns wins. Controls: the arrow keys move the right pig.
//
// The left pig repeats two 4-second phases:
//   1. DEFEND: it moves up and down at random in the middle of the board
//   2. ATTACK: it goes to a lane on your side and eats the acorns in it
// The pigs can't walk through each other or through the walls.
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
  var ROW_COUNT = 5;                         // 5 pairs of acorns on each side
  var ROW_SPACING = (H - 80) / (ROW_COUNT - 1);   // distance between pairs (70 pixels)
  var WALL_THICK = 8;        // how thick the brick walls are
  var CENTER = W / 2;
  var GAP_HALF = 70;         // the open space in the middle is 2 x this wide (140 pixels)
  var LEFT_WALL_END = CENTER - GAP_HALF;     // left walls run from the edge to here
  var RIGHT_WALL_START = CENTER + GAP_HALF;  // right walls run from here to the edge
  var AI_HOME_X = CENTER - 35;               // where the left pig waits while defending
  var CLEAR_LEFT = LEFT_WALL_END + PIG_R + 5;     // a pig is "in the open middle" between these
  var CLEAR_RIGHT = RIGHT_WALL_START - PIG_R - 5;
  var AI_TURN_MIN = 0.4;     // the defending pig changes direction every 0.4 to 1.0 seconds
  var AI_TURN_MAX = 1.0;

  canvas.width = W;
  canvas.height = H;

  function rowY(row) { return 40 + row * ROW_SPACING; }

  // ----- The brick walls: one between each pair of rows, on each side -----
  var WALLS = [];
  (function () {
    for (var i = 0; i < ROW_COUNT - 1; i++) {
      var y = (rowY(i) + rowY(i + 1)) / 2 - WALL_THICK / 2;
      WALLS.push({ x: 0, y: y, w: LEFT_WALL_END, h: WALL_THICK });
      WALLS.push({ x: RIGHT_WALL_START, y: y, w: W - RIGHT_WALL_START, h: WALL_THICK });
    }
  })();

  // ----- Game state -----
  var leftPig = { x: AI_HOME_X, y: H / 2, facing: 1 };               // facing 1 = looks right
  var rightPig = { x: W - AI_HOME_X, y: H / 2, facing: -1 };         // facing -1 = looks left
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
  var nudgeDir = 0;       // when blocked in the middle, step left (-1) or right (1)
  var nudgeTimer = 0;
  var detourDir = 0;      // when blocked on the way to a lane, go around: up (-1) or down (1)
  var detourTimer = 0;

  // Two columns of acorns along each edge, 5 pairs (10 acorns) per side.
  // Each pair sits in the middle of its own lane between two walls.
  function makeAcorns(firstX, secondX) {
    var list = [];
    for (var i = 0; i < ACORNS_PER_SIDE; i++) {
      list.push({
        x: i % 2 === 0 ? firstX : secondX,
        y: rowY(Math.floor(i / 2)),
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

  function drawWall(w) {
    ctx.fillStyle = '#b5523b';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    // mortar: a line along the middle and short upright lines, staggered like bricks
    ctx.strokeStyle = '#e8d5c4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y + w.h / 2);
    ctx.lineTo(w.x + w.w, w.y + w.h / 2);
    var offset = 0;
    for (var x = w.x + 10; x < w.x + w.w; x += 20) {
      ctx.moveTo(x + offset, w.y);
      ctx.lineTo(x + offset, w.y + w.h / 2);
      ctx.moveTo(x + offset + 10, w.y + w.h / 2);
      ctx.lineTo(x + offset + 10, w.y + w.h);
    }
    ctx.stroke();
    ctx.strokeStyle = '#7a2f1f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w.x + 0.75, w.y + 0.75, w.w - 1.5, w.h - 1.5);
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

    WALLS.forEach(drawWall);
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

  // Would a pig standing at (x, y) be touching one of the brick walls?
  function hitsWall(x, y) {
    for (var i = 0; i < WALLS.length; i++) {
      var w = WALLS[i];
      var nearestX = clamp(x, w.x, w.x + w.w);
      var nearestY = clamp(y, w.y, w.y + w.h);
      var dx = x - nearestX;
      var dy = y - nearestY;
      if (dx * dx + dy * dy < PIG_R * PIG_R) { return true; }
    }
    return false;
  }

  // Move a pig by (dx, dy). The pig stays on the board and can't walk into the
  // other pig or into a wall. It tries each direction separately, so it slides
  // along an obstacle instead of sticking. Returns how far it really moved.
  function movePig(pig, other, dx, dy) {
    var startX = pig.x;
    var startY = pig.y;
    var nx = clamp(pig.x + dx, PIG_R, W - PIG_R);
    if (!overlapsPig(nx, pig.y, other) && !hitsWall(nx, pig.y)) { pig.x = nx; }
    var ny = clamp(pig.y + dy, PIG_R, H - PIG_R);
    if (!overlapsPig(pig.x, ny, other) && !hitsWall(pig.x, ny)) { pig.y = ny; }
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
  // The walls leave only one way between lanes: the open middle. So to eat
  // from a lane the left pig: (1) backs out to the middle if it is in another
  // lane, (2) moves up or down in the middle to the height of the lane, then
  // (3) runs along the lane to the acorns.
  function inOpenMiddle(pig) {
    return pig.x >= CLEAR_LEFT && pig.x <= CLEAR_RIGHT;
  }

  // Pick the acorn that is cheapest to reach: same lane first, then the closest lane.
  function chooseTarget(pig, list) {
    var best = null;
    var bestCost = Infinity;
    for (var i = 0; i < list.length; i++) {
      if (list[i].eaten) { continue; }
      var cost = Math.abs(list[i].y - pig.y) * 10 + Math.abs(list[i].x - pig.x);
      // A lane that your pig is standing in (or at the mouth of) is blocked, so try other lanes first.
      if (Math.abs(rightPig.y - list[i].y) < PIG_R * 2 && rightPig.x > RIGHT_WALL_START - PIG_R * 2) { cost += 1000; }
      if (cost < bestCost) { bestCost = cost; best = list[i]; }
    }
    return best;
  }

  // Number of pixels to move toward a goal, never going past it.
  function toward(from, goal, step) {
    var d = goal - from;
    if (Math.abs(d) <= step) { return d; }
    return d > 0 ? step : -step;
  }

  function updateLeftPig(dt) {
    phaseTimer += dt;
    if (phaseTimer >= PHASE_SECONDS) {
      phaseTimer = 0;
      phase = (phase === 'defend') ? 'attack' : 'defend';
      wanderTimer = 0;
      stuckTimer = 0;
      nudgeTimer = 0;
      detourTimer = 0;
      showPhase();
    }

    var step = AI_SPEED * dt;
    var dx = 0;
    var dy = 0;

    if (phase === 'defend') {
      if (!inOpenMiddle(leftPig)) {
        // still inside a lane: back out toward the middle (walls block up and down)
        dx = toward(leftPig.x, AI_HOME_X, step);
      } else {
        // in the open middle: move up and down at random
        wanderTimer -= dt;
        if (wanderTimer <= 0) {
          wanderDir = Math.random() < 0.5 ? -1 : 1;
          wanderTimer = AI_TURN_MIN + Math.random() * (AI_TURN_MAX - AI_TURN_MIN);
        }
        // bounce off the top and bottom edges
        if (leftPig.y <= PIG_R + 1) { wanderDir = 1; }
        if (leftPig.y >= H - PIG_R - 1) { wanderDir = -1; }
        dy = wanderDir * step;
        if (Math.abs(leftPig.x - AI_HOME_X) > 4) { dx = toward(leftPig.x, AI_HOME_X, step); }
      }
      leftPig.facing = 1;
      movePig(leftPig, rightPig, dx, dy);
    } else {
      // Go and eat the nearest acorn on the right side.
      var target = chooseTarget(leftPig, rightAcorns);
      if (!target) { return; }

      var lined = Math.abs(leftPig.y - target.y) <= 6;   // standing level with the lane?
      var moved = step;

      if (detourTimer > 0 && inOpenMiddle(leftPig)) {
        // blocked in the middle: go around the blocker for a moment
        detourTimer -= dt;
        dy = detourDir * step;
        dx = toward(leftPig.x, target.x, step * 0.6);
        moved = movePig(leftPig, rightPig, dx, dy);
      } else if (lined) {
        // run along the lane to the acorns
        dx = toward(leftPig.x, target.x, step);
        dy = toward(leftPig.y, target.y, step);
        nudgeTimer = 0;
        moved = movePig(leftPig, rightPig, dx, dy);
        // Blocked in the open middle (for example by your pig): go around it.
        if (inOpenMiddle(leftPig) && moved < step * 0.3) {
          stuckTimer += dt;
          if (stuckTimer > 0.15) {
            stuckTimer = 0;
            detourTimer = 0.6;
            detourDir = leftPig.y > rightPig.y ? 1 : -1;
          }
        } else {
          stuckTimer = 0;
        }
      } else if (!inOpenMiddle(leftPig)) {
        // in a different lane: back out to the middle first
        dx = toward(leftPig.x, CENTER, step);
        moved = movePig(leftPig, rightPig, dx, 0);
      } else {
        // in the open middle: go up or down to the height of the lane
        dy = toward(leftPig.y, target.y, step);
        if (nudgeTimer > 0) {
          nudgeTimer -= dt;
          dx = nudgeDir * step;
        } else {
          dx = toward(leftPig.x, CENTER, step * 0.5);
        }
        moved = movePig(leftPig, rightPig, dx, dy);
        // If you are standing in the way, slide sideways around you.
        if (nudgeTimer <= 0 && moved < step * 0.3) {
          stuckTimer += dt;
          if (stuckTimer > 0.15) {
            stuckTimer = 0;
            nudgeTimer = 0.5;
            nudgeDir = Math.random() < 0.5 ? -1 : 1;
          }
        } else if (moved >= step * 0.3) {
          stuckTimer = 0;
        }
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
    nudgeTimer = 0;
    detourTimer = 0;
    clearKeys();
  }

  function startGame() {
    setup();
    playing = true;
    startBtn.disabled = true;
    statusEl.textContent = 'Go! Eat the acorns on the left side. The walls block the way, so go back to the middle to reach a different pair.';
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
  // ----- On-screen arrow buttons -----
  // For touch screens, or for anyone who would rather not use the keyboard.
  // Holding a button down works the same as holding the matching arrow key.
  function makeArrowPad(beforeEl) {
    var pad = document.createElement('div');
    pad.className = 'arrow-pad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Arrow buttons');
    [['up', '\u25B2', 'Up'], ['left', '\u25C0', 'Left'], ['down', '\u25BC', 'Down'], ['right', '\u25B6', 'Right']].forEach(function (b) {
      var dir = b[0];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'arrow-btn arrow-' + dir;
      btn.textContent = b[1];
      btn.setAttribute('aria-label', b[2]);
      function press(e) {
        if (e) { e.preventDefault(); }
        if (playing) { keys[dir] = true; }
      }
      function release() { keys[dir] = false; }
      // mouse, finger, or pen: move while the button is held down
      btn.addEventListener('pointerdown', function (e) {
        press(e);
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
      });
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });  // no long-press menu on phones
      // keyboard users: holding Enter or Space on a focused button works the same way
      btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { press(e); } });
      btn.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') { release(); } });
      btn.addEventListener('blur', release);
      pad.appendChild(btn);
    });
    beforeEl.parentNode.insertBefore(pad, beforeEl);
  }

  makeArrowPad(statusEl);   // the buttons go right above the game message
  startBtn.addEventListener('click', startGame);

  setup();
  showScore();
  draw();
})();
