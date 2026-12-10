// ----- Order of operations animation: 10 + (6 - 2) x 3 / 2 - 4 -----
// The order is:
//   1. parentheses
//   2. multiplication and division, from left to right
//   3. addition and subtraction, from left to right
// Plays these steps, with a sentence of narration under each one:
//   1. the expression
//   2. (6 - 2) = 4
//   3. 4 x 3 = 12
//   4. 12 / 2 = 6
//   5. 10 + 6 = 16
//   6. 16 - 4 = 12
//   7. the answer: 12
// The page needs: <div id="order-demo" class="step-demo"></div>
(function () {
  var root = document.getElementById('order-demo');
  if (!root) { return; }

  var STEP_MS = 3600;   // time each step stays on screen

  // ----- Build the board, the narration and the button -----
  var board = document.createElement('div');
  board.className = 'step-board';
  board.style.setProperty('--lines', '6');
  board.setAttribute('aria-hidden', 'true');  // the narration below says what is happening

  var caption = document.createElement('p');
  caption.className = 'step-caption';
  caption.setAttribute('aria-live', 'polite');

  var result = document.createElement('p');
  result.className = 'step-result step-hidden';
  result.textContent = '10 + (6 \u2212 2) \u00D7 3 \u00F7 2 \u2212 4 = 12';

  var playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'step-play';
  playBtn.textContent = 'Play animation';

  root.appendChild(board);
  root.appendChild(caption);
  root.appendChild(result);
  root.appendChild(playBtn);

  // ----- Helpers -----
  // A line is a list of pieces. A piece is plain text, or [text, 'res'] for a
  // piece that was just worked out (shown in green).
  function addLine(pieces) {
    var line = document.createElement('div');
    line.className = 'step-line';
    pieces.forEach(function (p) {
      var span = document.createElement('span');
      if (typeof p === 'string') {
        span.textContent = p;
      } else {
        span.textContent = p[0];
        span.className = 'step-' + p[1];
      }
      line.appendChild(span);
    });
    board.appendChild(line);
    return line;
  }

  // Highlight (yellow) the pieces of the last line that we are about to work on.
  function markLast(indexes) {
    var line = board.lastChild;
    if (!line) { return; }
    indexes.forEach(function (i) { line.children[i].classList.add('step-try'); });
  }

  // ----- The steps -----
  var PLUS = ' + ';
  var MINUS = ' \u2212 ';
  var TIMES = ' \u00D7 ';
  var DIVIDE = ' \u00F7 ';

  var steps = [
    function () {
      caption.textContent = 'Here is the problem. We do the parentheses first, then multiplication and division from left to right, then addition and subtraction from left to right.';
      // pieces: 0 = 10, 1 = +, 2 = (6 - 2), 3 = x, 4 = 3, 5 = /, 6 = 2, 7 = -, 8 = 4
      addLine(['10', PLUS, '(6' + MINUS + '2)', TIMES, '3', DIVIDE, '2', MINUS, '4']);
    },
    function () {
      caption.textContent = 'Step 1: parentheses first. Inside them, 6 minus 2 is 4.';
      markLast([2]);
      addLine(['10', PLUS, ['4', 'res'], TIMES, '3', DIVIDE, '2', MINUS, '4']);
    },
    function () {
      caption.textContent = 'Step 2: multiplication and division, from left to right. The multiplication comes first, so 4 times 3 is 12.';
      markLast([2, 3, 4]);
      // pieces: 0 = 10, 1 = +, 2 = 12, 3 = /, 4 = 2, 5 = -, 6 = 4
      addLine(['10', PLUS, ['12', 'res'], DIVIDE, '2', MINUS, '4']);
    },
    function () {
      caption.textContent = 'Still step 2. Next is the division: 12 divided by 2 is 6.';
      markLast([2, 3, 4]);
      // pieces: 0 = 10, 1 = +, 2 = 6, 3 = -, 4 = 4
      addLine(['10', PLUS, ['6', 'res'], MINUS, '4']);
    },
    function () {
      caption.textContent = 'Step 3: addition and subtraction, from left to right. The addition comes first, so 10 plus 6 is 16.';
      markLast([0, 1, 2]);
      addLine([['16', 'res'], MINUS, '4']);
    },
    function () {
      caption.textContent = 'Still step 3. Last is the subtraction: 16 minus 4 is 12.';
      markLast([0, 1, 2]);
      addLine([['12', 'res']]);
    },
    function () {
      caption.textContent = 'The answer is 12. Doing the steps in this order always gives the same answer.';
      board.lastChild.classList.add('step-final');
      result.classList.remove('step-hidden');
    }
  ];

  // ----- Playing -----
  var timers = [];

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    board.textContent = '';
    result.classList.add('step-hidden');
  }

  function play() {
    reset();
    playBtn.textContent = 'Replay';
    steps.forEach(function (step, i) {
      timers.push(setTimeout(step, i * STEP_MS));
    });
  }

  playBtn.addEventListener('click', play);
  caption.textContent = 'Press "Play animation" to watch the order of operations step by step.';
})();
