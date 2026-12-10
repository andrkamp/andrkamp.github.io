// ----- Calculus animation: find f(5) when f(x) = x squared + 3x -----
// Plays these steps, with a sentence of narration under each one:
//   1. the function f(x) = x^2 + 3x
//   2. put x = 5 in place of every x
//   3. exponent first: 5^2 = 25
//   4. then multiply: 3 x 5 = 15
//   5. then add: 25 + 15 = 40
//   6. the answer: f(5) = 40
// The page needs: <div id="calculus-demo" class="step-demo"></div>
(function () {
  var root = document.getElementById('calculus-demo');
  if (!root) { return; }

  var STEP_MS = 3600;   // time each step stays on screen

  // ----- Build the board, the narration and the button -----
  var board = document.createElement('div');
  board.className = 'step-board';
  board.style.setProperty('--lines', '5');
  board.setAttribute('aria-hidden', 'true');  // the narration below says what is happening

  var caption = document.createElement('p');
  caption.className = 'step-caption';
  caption.setAttribute('aria-live', 'polite');

  var result = document.createElement('p');
  result.className = 'step-result step-hidden';
  result.textContent = 'f(5) = 40';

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
  // Pieces of a line: 0 = "f(..)", 1 = " = ", 2 = first term, 3 = " + ", 4 = second term
  var SQ = '\u00B2';   // the small 2 (squared)
  var TIMES = ' \u00D7 ';

  var steps = [
    function () {
      caption.textContent = 'A function is a rule. f(x) = x' + SQ + ' + 3x says: take a number x, square it, then add 3 times x.';
      addLine(['f(x)', ' = ', 'x' + SQ, ' + ', '3x']);
    },
    function () {
      caption.textContent = 'We want f(5), so x is 5. Put 5 in place of every x. Remember that 3x means 3 times x.';
      markLast([2, 4]);
      addLine(['f(5)', ' = ', ['5' + SQ, 'res'], ' + ', ['3' + TIMES + '5', 'res']]);
    },
    function () {
      caption.textContent = 'The exponent comes first. 5' + SQ + ' means 5 times 5, which is 25.';
      markLast([2]);
      addLine(['f(5)', ' = ', ['25', 'res'], ' + ', '3' + TIMES + '5']);
    },
    function () {
      caption.textContent = 'Now the multiplication. 3 times 5 is 15.';
      markLast([4]);
      addLine(['f(5)', ' = ', '25', ' + ', ['15', 'res']]);
    },
    function () {
      caption.textContent = 'Last, add. 25 plus 15 is 40.';
      markLast([2, 3, 4]);
      addLine(['f(5)', ' = ', ['40', 'res']]);
    },
    function () {
      caption.textContent = 'So f(5) = 40. When x is 5, this function gives 40.';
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
  caption.textContent = 'Press "Play animation" to watch how to find f(5) step by step.';
})();
