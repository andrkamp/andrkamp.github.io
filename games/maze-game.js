// ----- Car Maze game -----
// Drive the car from the start (bottom) to the checkered flag (top).
// Touching a tree, the spikes, or the edge of the board ends the run.
// Controls: the arrow keys on the keyboard.
(function () {
  var canvas = document.getElementById('maze-canvas');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var startBtn = document.getElementById('maze-start');
  var timerEl = document.getElementById('maze-timer');
  var bestEl = document.getElementById('maze-best');
  var tokensEl = document.getElementById('maze-tokens');
  // There can be more than one "Remove spikes" button (Games tab and Shop tab)
  var removeSpikesBtns = document.querySelectorAll('#maze-remove-spikes');
  var resetBtn = document.getElementById('maze-reset');
  var statusEl = document.getElementById('maze-status');

  // ----- The maze -----
  // #  = trees or spikes (don't touch!)
  // .  = road
  // S  = start (bottom)
  // G  = goal, the checkered flag (top)
  // Every row must have the same number of characters.
  // The board is wide and short (20 x 9) so it fits on screen without scrolling.
  var MAP = [
    '#################G##',
    '#####..............#',
    '##################.#',
    '##.....#...........#',
    '##.#####.###########',
    '##................##',
    '#################.##',
    '#.................##',
    '##########S#########'
  ];

  var TILE = 40;          // size of one square in pixels
  var ROWS = MAP.length;
  var COLS = MAP[0].length;
  var SPEED = 110;        // car speed in pixels per second
  var CAR_SIZE = 26;      // how big the car is drawn
  var HIT_RADIUS = 9;     // how close the car's middle can get to a wall

  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;

  // ----- Images (from the img folder) -----
  var images = {};
  ['car', 'road', 'grass', 'tree', 'spikes', 'finish'].forEach(function (name) {
    var img = new Image();
    img.onload = function () { draw(); };  // redraw as each picture finishes loading
    img.src = 'img/' + name + '.svg';
    images[name] = img;
  });

  function ready(img) {
    return img.complete && img.naturalWidth > 0;
  }

  // ----- Find the start square -----
  var start = { x: 0, y: 0 };
  for (var r = 0; r < ROWS; r++) {
    var c = MAP[r].indexOf('S');
    if (c !== -1) {
      start.x = (c + 0.5) * TILE;
      start.y = (r + 0.5) * TILE;
    }
  }

  // ----- Game state -----
  var car = { x: start.x, y: start.y, angle: 0 };
  var keys = { up: false, down: false, left: false, right: false };
  var playing = false;
  var crashed = false;
  var startTime = 0;
  var lastFrame = 0;

  // Spikes are bought away with the "Remove spikes" button. They stay
  // removed until "Reset maze" is pressed or the page is reloaded.
  var spikesRemoved = false;

  // Which wall squares are spikes (the rest are trees).
  function isSpike(row, col) {
    return MAP[row].charAt(col) === '#' && (row * 7 + col * 3) % 5 === 0;
  }

  // What is on the map at this pixel? Outside the board counts as a wall.
  // Once the spikes are removed, spike squares become grass ('g') you can drive on.
  function tileAt(px, py) {
    var col = Math.floor(px / TILE);
    var row = Math.floor(py / TILE);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) { return '#'; }
    if (spikesRemoved && isSpike(row, col)) { return 'g'; }
    return MAP[row].charAt(col);
  }

  // Check the middle of the car and 8 points in a circle around it.
  function touchesWall(x, y) {
    if (tileAt(x, y) === '#') { return true; }
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      if (tileAt(x + Math.cos(a) * HIT_RADIUS, y + Math.sin(a) * HIT_RADIUS) === '#') {
        return true;
      }
    }
    return false;
  }

  // ----- Drawing -----
  function paint(img, x, y, fallbackColor) {
    if (ready(img)) {
      ctx.drawImage(img, x, y, TILE, TILE);
    } else if (fallbackColor) {
      ctx.fillStyle = fallbackColor;
      ctx.fillRect(x, y, TILE, TILE);
    }
  }

  function draw() {
    for (var row = 0; row < ROWS; row++) {
      for (var col = 0; col < COLS; col++) {
        var ch = MAP[row].charAt(col);
        var x = col * TILE;
        var y = row * TILE;
        if (ch === '#') {
          paint(images.grass, x, y, '#4caf50');
          // Mix trees and spikes so the edges look dangerous.
          // Removed spikes leave plain grass behind.
          if (!isSpike(row, col)) {
            paint(images.tree, x, y, null);
          } else if (!spikesRemoved) {
            paint(images.spikes, x, y, null);
          }
        } else {
          paint(images.road, x, y, '#555b61');
          if (ch === 'G') { paint(images.finish, x, y, '#ffffff'); }
        }
      }
    }

    // The car, turned to face the way it is driving
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    if (ready(images.car)) {
      ctx.drawImage(images.car, -CAR_SIZE / 2, -CAR_SIZE / 2, CAR_SIZE, CAR_SIZE);
    } else {
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-7, -11, 14, 22);
    }
    ctx.restore();

    // Red ring where the car crashed
    if (crashed) {
      ctx.beginPath();
      ctx.arc(car.x, car.y, 18, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff1744';
      ctx.stroke();
    }
  }

  // ----- Timer and best time -----
  function showTime(seconds) {
    timerEl.textContent = 'Time: ' + seconds.toFixed(1) + ' s';
  }

  function loadBest() {
    try { return parseFloat(localStorage.getItem('carMazeBest')) || 0; } catch (e) { return 0; }
  }

  function saveBest(seconds) {
    try { localStorage.setItem('carMazeBest', String(seconds)); } catch (e) { /* storage blocked */ }
  }

  function showBest() {
    var best = loadBest();
    bestEl.textContent = best ? 'Best: ' + best.toFixed(1) + ' s' : '';
  }

  // ----- Tokens (kept in the browser's localStorage, like the best time) -----
  var TOKENS_FOR_FINISH = 5;     // every time the maze is finished
  var TOKENS_FOR_NEW_BEST = 10;  // extra, every time the best time improves

  function loadTokens() {
    try { return parseInt(localStorage.getItem('carMazeTokens'), 10) || 0; } catch (e) { return 0; }
  }

  function saveTokens(count) {
    try { localStorage.setItem('carMazeTokens', String(count)); } catch (e) { /* storage blocked */ }
  }

  // Token top-up: each time the game opens, a player with fewer than 500 tokens gets
  // 100000 more. A new player (nothing saved yet) counts as 0, so they start with 100000.
  // A player with 500 or more tokens keeps exactly what they have.
  var TOP_UP_BELOW = 500;
  var TOP_UP_AMOUNT = 100000;

  function topUpTokens() {
    var tokens = loadTokens();
    if (tokens < TOP_UP_BELOW) { saveTokens(tokens + TOP_UP_AMOUNT); }
  }

  function showTokens() {
    if (tokensEl) { tokensEl.textContent = 'Tokens: ' + loadTokens(); }
  }

  // ----- Shop: remove the spikes -----
  var REMOVE_SPIKES_COST = 10;  // tokens taken away when you buy it

  function removeSpikes() {
    if (spikesRemoved) { return; }
    var tokens = loadTokens();
    if (tokens < REMOVE_SPIKES_COST) {
      statusEl.textContent = 'sorry you need ' + REMOVE_SPIKES_COST + ' tokens for that';
      return;
    }
    saveTokens(tokens - REMOVE_SPIKES_COST);
    showTokens();
    spikesRemoved = true;
    setRemoveSpikesButtons(true, 'Spikes removed');
    statusEl.textContent = 'Spikes removed! You can drive on the grass where they were. Trees still crash you.';
    draw();
  }

  function setRemoveSpikesButtons(disabled, text) {
    for (var i = 0; i < removeSpikesBtns.length; i++) {
      removeSpikesBtns[i].disabled = disabled;
      removeSpikesBtns[i].textContent = text;
    }
  }

  // ----- Reset: put the spikes back -----
  // Brings back every spike and tree and turns "Remove spikes" back on.
  // Tokens and the best time are NOT changed.
  function resetMaze() {
    spikesRemoved = false;
    setRemoveSpikesButtons(false, 'Remove spikes');
    // Stop any run and put the car back at the start, so it isn't
    // suddenly sitting on a spike that just came back.
    playing = false;
    clearKeys();
    crashed = false;
    car.x = start.x;
    car.y = start.y;
    car.angle = 0;
    startBtn.disabled = false;
    startBtn.textContent = 'Start';
    showTime(0);
    statusEl.textContent = 'Maze reset. The spikes are back. Press Start to play.';
    draw();
  }

  // ----- Game flow -----
  function clearKeys() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
  }

  function startGame() {
    car.x = start.x;
    car.y = start.y;
    car.angle = 0;
    clearKeys();
    crashed = false;
    playing = true;
    startBtn.disabled = true;
    statusEl.textContent = 'Go! Drive to the checkered flag at the top.';
    showTime(0);
    draw();
    // Start the clock on the next animation frame
    requestAnimationFrame(function (now) {
      startTime = now;
      lastFrame = now;
      requestAnimationFrame(loop);
    });
  }

  function endGame(message, buttonText, giveFocus) {
    playing = false;
    clearKeys();
    startBtn.disabled = false;
    startBtn.textContent = buttonText;
    statusEl.textContent = message;
    draw();
    if (giveFocus) { startBtn.focus(); }
  }

  function crash() {
    crashed = true;
    endGame('Crash! You touched the trees or spikes. Press "Try again" to start over.', 'Try again', true);
  }

  function win(seconds) {
    var best = loadBest();
    var newBest = !best || seconds < best;
    if (newBest) { saveBest(seconds); }
    var earned = TOKENS_FOR_FINISH + (newBest ? TOKENS_FOR_NEW_BEST : 0);
    saveTokens(loadTokens() + earned);
    showBest();
    showTokens();
    endGame('You made it in ' + seconds.toFixed(1) + ' seconds!' + (newBest ? ' New best time!' : '') + ' You earned ' + earned + ' tokens.', 'Play again', true);
  }

  function loop(now) {
    if (!playing) { return; }

    // Stop if the Games tab was closed while driving
    if (canvas.offsetParent === null) {
      endGame('Game stopped because you left the Games tab. Press Start to play again.', 'Start', false);
      return;
    }

    var dt = Math.min(Math.max((now - lastFrame) / 1000, 0), 0.05);
    lastFrame = now;

    var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      var len = Math.sqrt(dx * dx + dy * dy);
      car.x += dx / len * SPEED * dt;
      car.y += dy / len * SPEED * dt;
      car.angle = Math.atan2(dx, -dy);  // 0 = facing up
    }

    var seconds = (now - startTime) / 1000;
    showTime(seconds);

    if (touchesWall(car.x, car.y)) { crash(); return; }
    if (tileAt(car.x, car.y) === 'G') { win(seconds); return; }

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
  for (var b = 0; b < removeSpikesBtns.length; b++) {
    removeSpikesBtns[b].addEventListener('click', removeSpikes);
  }
  if (resetBtn) { resetBtn.addEventListener('click', resetMaze); }

  showBest();
  topUpTokens();   // runs every time the game opens
  showTokens();
  draw();
})();
