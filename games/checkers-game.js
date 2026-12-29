// ----- Checkers game (two players, one screen) -----
// Red plays from the bottom and moves up. Black plays from the top and moves down.
// Red goes first. To move: touch the piece you want to move, then touch the
// square you want to put it on.
//
// Rules used:
//   - Pieces move one square diagonally forward, on the dark squares.
//   - To capture, jump diagonally over an opponent piece into the empty square
//     behind it. The jumped piece is removed from the board.
//   - If you can capture, you must capture (see MUST_CAPTURE below).
//   - After a capture, the same piece must keep jumping if it can.
//   - A piece that reaches the far side becomes a king (drawn thicker).
//     Kings move and capture both forward and backward.
//   - You win when the other player has no pieces left or cannot move.
(function () {
  var canvas = document.getElementById('checkers-canvas');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var lightEl = document.getElementById('checkers-light');
  var turnEl = document.getElementById('checkers-turn');
  var redCountEl = document.getElementById('checkers-red-count');
  var blackCountEl = document.getElementById('checkers-black-count');
  var statusEl = document.getElementById('checkers-status');
  var newBtn = document.getElementById('checkers-new');

  // ----- Settings -----
  var SIZE = 8;               // 8 x 8 board
  var TILE = 60;              // size of one square in pixels
  var MUST_CAPTURE = true;    // set to false to make capturing optional
  var ROWS_OF_PIECES = 3;     // each player starts with 3 rows (12 pieces)

  canvas.width = SIZE * TILE;
  canvas.height = SIZE * TILE;

  var COLORS = {
    red:   { top: '#e53935', side: '#8e1b1b', ring: '#ff8a80', name: 'Red' },
    black: { top: '#2b2b2b', side: '#000000', ring: '#6d6d6d', name: 'Black' }
  };

  // ----- Game state -----
  // board[row][col] is null or { color: 'red' | 'black', king: true | false }
  var board = [];
  var turn = 'red';
  var selected = null;      // { r, c } of the piece the player touched
  var mustContinue = null;  // { r, c } when a piece is in the middle of a multi-jump
  var gameOver = false;

  function other(color) { return color === 'red' ? 'black' : 'red'; }
  function forward(color) { return color === 'red' ? -1 : 1; }  // row direction
  function isDark(r, c) { return (r + c) % 2 === 1; }
  function inside(r, c) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }

  function setup() {
    board = [];
    for (var r = 0; r < SIZE; r++) {
      var row = [];
      for (var c = 0; c < SIZE; c++) {
        var piece = null;
        if (isDark(r, c)) {
          if (r < ROWS_OF_PIECES) { piece = { color: 'black', king: false }; }
          if (r >= SIZE - ROWS_OF_PIECES) { piece = { color: 'red', king: false }; }
        }
        row.push(piece);
      }
      board.push(row);
    }
    turn = 'red';
    selected = null;
    mustContinue = null;
    gameOver = false;
  }

  // ----- Working out the moves -----
  // Every move is { fr, fc, tr, tc, cap } where cap is { r, c } of the piece it jumps over, or null.
  function movesForPiece(r, c) {
    var piece = board[r][c];
    var moves = [];
    if (!piece) { return moves; }
    var rowDirs = piece.king ? [-1, 1] : [forward(piece.color)];
    rowDirs.forEach(function (dr) {
      [-1, 1].forEach(function (dc) {
        var nr = r + dr;
        var nc = c + dc;
        if (!inside(nr, nc)) { return; }
        if (!board[nr][nc]) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, cap: null });
        } else if (board[nr][nc].color !== piece.color) {
          var jr = r + dr * 2;
          var jc = c + dc * 2;
          if (inside(jr, jc) && !board[jr][jc]) {
            moves.push({ fr: r, fc: c, tr: jr, tc: jc, cap: { r: nr, c: nc } });
          }
        }
      });
    });
    return moves;
  }

  // All the moves the current player is allowed to make right now.
  function legalMoves() {
    var all = [];
    var anyCapture = false;

    if (mustContinue) {
      // In the middle of a multi-jump: only more jumps by that same piece.
      return movesForPiece(mustContinue.r, mustContinue.c).filter(function (m) { return m.cap; });
    }

    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] && board[r][c].color === turn) {
          movesForPiece(r, c).forEach(function (m) {
            all.push(m);
            if (m.cap) { anyCapture = true; }
          });
        }
      }
    }
    if (MUST_CAPTURE && anyCapture) {
      all = all.filter(function (m) { return m.cap; });
    }
    return all;
  }

  function movesFrom(r, c) {
    return legalMoves().filter(function (m) { return m.fr === r && m.fc === c; });
  }

  function count(color) {
    var n = 0;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] && board[r][c].color === color) { n++; }
      }
    }
    return n;
  }

  // ----- Drawing -----
  function drawPiece(piece, cx, cy, isSelected) {
    var col = COLORS[piece.color];
    var radius = TILE * 0.36;
    // A king is drawn thick (a tall stack), a normal piece is thin.
    var thickness = piece.king ? 13 : 4;
    var y = cy - thickness / 2;   // keep the piece centred on its square

    // the side of the piece
    ctx.fillStyle = col.side;
    ctx.beginPath();
    ctx.arc(cx, y + thickness, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - radius, y, radius * 2, thickness);

    // the top of the piece
    ctx.fillStyle = col.top;
    ctx.beginPath();
    ctx.arc(cx, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = col.ring;
    ctx.beginPath();
    ctx.arc(cx, y, radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    if (isSelected) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffd600';
      ctx.beginPath();
      ctx.arc(cx, y, radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function draw() {
    var targets = selected ? movesFrom(selected.r, selected.c) : [];

    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        ctx.fillStyle = isDark(r, c) ? '#b58863' : '#f0d9b5';
        ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      }
    }

    // squares the selected piece can go to
    targets.forEach(function (m) {
      ctx.fillStyle = m.cap ? 'rgba(255, 82, 82, 0.55)' : 'rgba(76, 175, 80, 0.6)';
      ctx.beginPath();
      ctx.arc(m.tc * TILE + TILE / 2, m.tr * TILE + TILE / 2, TILE * 0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    for (var pr = 0; pr < SIZE; pr++) {
      for (var pc = 0; pc < SIZE; pc++) {
        var piece = board[pr][pc];
        if (piece) {
          var isSel = !!selected && selected.r === pr && selected.c === pc;
          drawPiece(piece, pc * TILE + TILE / 2, pr * TILE + TILE / 2, isSel);
        }
      }
    }

    // thin border around the board
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5d4037';
    ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
  }

  // ----- Side panel: whose turn it is, and the piece counts -----
  function showPanel() {
    var col = COLORS[turn];
    lightEl.className = 'checkers-light checkers-light-' + turn;
    lightEl.setAttribute('aria-label', col.name + "'s turn");
    turnEl.textContent = gameOver ? 'Game over' : col.name + "'s turn";
    redCountEl.textContent = 'Red pieces: ' + count('red');
    blackCountEl.textContent = 'Black pieces: ' + count('black');
  }

  function say(text) { statusEl.textContent = text; }

  // ----- Playing a move -----
  function finishTurn() {
    selected = null;
    mustContinue = null;
    turn = other(turn);

    // The player who is up next loses if they have no pieces or no legal move.
    if (legalMoves().length === 0) {
      gameOver = true;
      var winner = other(turn);
      showPanel();
      lightEl.className = 'checkers-light checkers-light-' + winner;
      turnEl.textContent = COLORS[winner].name + ' wins!';
      var why = count(turn) === 0 ? 'has no pieces left' : 'has no moves left';
      say(COLORS[winner].name + ' wins! ' + COLORS[turn].name + ' ' + why + '. Press "New game" to play again.');
      return;
    }
    showPanel();
    say(COLORS[turn].name + ", it is your turn. Touch the piece you want to move.");
  }

  function makeMove(m) {
    var piece = board[m.fr][m.fc];
    board[m.fr][m.fc] = null;
    board[m.tr][m.tc] = piece;
    if (m.cap) { board[m.cap.r][m.cap.c] = null; }   // the jumped piece is removed

    var crowned = false;
    var lastRow = piece.color === 'red' ? 0 : SIZE - 1;
    if (!piece.king && m.tr === lastRow) {
      piece.king = true;
      crowned = true;
    }

    // After a capture, the same piece keeps going if it can jump again.
    // A piece that was just crowned stops (it makes its next jump on a later turn).
    if (m.cap && !crowned) {
      var more = movesForPiece(m.tr, m.tc).filter(function (x) { return x.cap; });
      if (more.length > 0) {
        mustContinue = { r: m.tr, c: m.tc };
        selected = { r: m.tr, c: m.tc };
        showPanel();
        draw();
        say(COLORS[turn].name + ', you captured a piece! Keep jumping with the same piece.');
        return;
      }
    }

    finishTurn();
    if (crowned && !gameOver) {
      say(COLORS[other(turn)].name + ' made a king! It can now move forward and backward. ' +
          COLORS[turn].name + ', it is your turn.');
    }
    draw();
  }

  // ----- Touching the board -----
  function onTouch(r, c) {
    if (gameOver) { return; }

    // Second touch: is it one of the squares the selected piece can go to?
    if (selected) {
      var options = movesFrom(selected.r, selected.c);
      for (var i = 0; i < options.length; i++) {
        if (options[i].tr === r && options[i].tc === c) {
          makeMove(options[i]);
          return;
        }
      }
    }

    // In the middle of a multi-jump the player has to keep using the same piece.
    if (mustContinue) {
      say(COLORS[turn].name + ', you must keep jumping with the highlighted piece. Touch a red dot.');
      draw();
      return;
    }

    var piece = board[r][c];
    if (piece && piece.color === turn) {
      if (movesFrom(r, c).length === 0) {
        selected = null;
        var jumpNeeded = MUST_CAPTURE && legalMoves().some(function (m) { return m.cap; });
        say(jumpNeeded
          ? 'You have to capture. Pick a piece that can jump an opponent piece.'
          : 'That piece cannot move. Pick another piece.');
      } else {
        selected = { r: r, c: c };
        say('Now touch the square you want to move to.');
      }
    } else {
      selected = null;
      say(piece ? "That is not your piece. It is " + COLORS[turn].name + "'s turn."
                : 'Touch one of your own pieces first.');
    }
    draw();
  }

  function pointToSquare(e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * (canvas.width / rect.width);
    var y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { r: Math.floor(y / TILE), c: Math.floor(x / TILE) };
  }

  canvas.addEventListener('click', function (e) {
    var sq = pointToSquare(e);
    if (inside(sq.r, sq.c)) { onTouch(sq.r, sq.c); }
  });

  function newGame() {
    setup();
    showPanel();
    say('Red goes first. Touch the piece you want to move.');
    draw();
  }

  newBtn.addEventListener('click', newGame);

  newGame();
})();
