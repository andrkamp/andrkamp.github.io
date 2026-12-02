// ----- Long division animation: 248 divided by 4 -----
// Draws the "box" (long division bracket) and plays these steps:
//   1. write 248 in the box and 4 outside
//   2. 4 can't go into 2
//   3. reveal the 4: 24 / 4 = 6
//   4. subtract: 24 - 24 = 0
//   5. reveal the 8: 8 / 4 = 2
//   6. subtract: 8 - 8 = 0
//   7. the answer is 62
// The page needs: <div id="division-demo"></div>
(function () {
  var root = document.getElementById('division-demo');
  if (!root) { return; }

  var STEP_MS = 2800;   // time each step stays on screen

  // ----- Build the board (a grid: column 1 = the divisor, columns 2-4 = the digits) -----
  var board = document.createElement('div');
  board.className = 'dd-board';
  board.setAttribute('aria-hidden', 'true');  // the caption below says what is happening

  var cells = {};
  function cell(name, text, col, row, extraClass) {
    var el = document.createElement('div');
    el.className = 'dd-cell dd-hidden' + (extraClass ? ' ' + extraClass : '');
    el.textContent = text;
    el.style.gridColumn = String(col);
    el.style.gridRow = String(row);
    board.appendChild(el);
    cells[name] = el;
  }

  cell('divisor', '4', 1, 2);
  cell('d1', '2', 2, 2, 'dd-digit dd-first');
  cell('d2', '4', 3, 2, 'dd-digit');
  cell('d3', '8', 4, 2, 'dd-digit');

  cell('q1', '6', 3, 1, 'dd-answer');          // 6 goes above the 4
  cell('q2', '2', 4, 1, 'dd-answer');          // 2 goes above the 8

  cell('minus1', '\u2212', 1, 3, 'dd-minus');  // 24 - 24
  cell('s1a', '2', 2, 3);
  cell('s1b', '4', 3, 3);
  cell('line1a', '', 2, 4, 'dd-line');
  cell('r1', '0', 3, 4, 'dd-line');
  cell('down', '8', 4, 4, 'dd-down');          // the 8 brought down next to the 0

  cell('minus2', '\u2212', 3, 5, 'dd-minus');  // 8 - 8
  cell('s2', '8', 4, 5);
  cell('r2', '0', 4, 6, 'dd-line');

  var caption = document.createElement('p');
  caption.className = 'dd-caption';
  caption.setAttribute('aria-live', 'polite');

  var result = document.createElement('p');
  result.className = 'dd-result dd-hidden';
  result.textContent = '248 \u00F7 4 = 62';

  var playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'dd-play';
  playBtn.textContent = 'Play animation';

  root.appendChild(board);
  root.appendChild(caption);
  root.appendChild(result);
  root.appendChild(playBtn);

  // ----- Helpers -----
  function show() {
    for (var i = 0; i < arguments.length; i++) { cells[arguments[i]].classList.remove('dd-hidden'); }
  }
  function hide(el) { el.classList.add('dd-hidden'); }

  // Mark digits: 'try' (yellow), 'no' (red), 'yes' (green) or '' to clear
  function mark(names, state) {
    names.forEach(function (n) {
      var c = cells[n].classList;
      c.remove('dd-try', 'dd-no', 'dd-yes');
      if (state) { c.add('dd-' + state); }
    });
  }
  function dim(names, on) {
    names.forEach(function (n) { cells[n].classList[on ? 'add' : 'remove']('dd-dim'); });
  }

  // ----- The steps -----
  var steps = [
    function () {
      caption.textContent = 'Write 248 inside the box and 4 outside the box. We are dividing 248 by 4.';
      show('divisor', 'd1', 'd2', 'd3');
    },
    function () {
      caption.textContent = 'Can 4 go into 2? No! 2 is smaller than 4.';
      dim(['d2', 'd3'], true);
      mark(['d1'], 'no');
    },
    function () {
      caption.textContent = 'So reveal the 4. Can 4 go into 24? Yes! 24 \u00F7 4 = 6. Write the 6 above the 4.';
      dim(['d2'], false);
      mark(['d1'], '');
      mark(['d1', 'd2'], 'yes');
      show('q1');
    },
    function () {
      caption.textContent = 'Check it: 6 \u00D7 4 = 24, and 24 \u2212 24 = 0. Nothing is left over.';
      show('minus1', 's1a', 's1b', 'line1a', 'r1');
    },
    function () {
      caption.textContent = 'Now reveal the 8 and bring it down. Can 4 go into 8? Yes! 8 \u00F7 4 = 2. Write the 2 above the 8.';
      dim(['d3'], false);
      mark(['d1', 'd2'], '');
      mark(['d3'], 'yes');
      show('down', 'q2');
    },
    function () {
      caption.textContent = 'Check it: 2 \u00D7 4 = 8, and 8 \u2212 8 = 0. Nothing is left over.';
      show('minus2', 's2', 'r2');
    },
    function () {
      caption.textContent = 'The answer is the number on top: 6 and 2 make 62.';
      mark(['d3'], '');
      cells.q1.classList.add('dd-final');
      cells.q2.classList.add('dd-final');
      result.classList.remove('dd-hidden');
    }
  ];

  // ----- Playing -----
  var timers = [];
  function stopTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function reset() {
    stopTimers();
    Object.keys(cells).forEach(function (n) {
      cells[n].classList.add('dd-hidden');
      cells[n].classList.remove('dd-dim', 'dd-try', 'dd-no', 'dd-yes', 'dd-final');
    });
    hide(result);
  }

  function play() {
    reset();
    playBtn.textContent = 'Replay';
    steps.forEach(function (step, i) {
      timers.push(setTimeout(step, i === 0 ? 0 : i * STEP_MS));
    });
  }

  playBtn.addEventListener('click', play);
  caption.textContent = 'Press "Play animation" to watch 248 \u00F7 4 step by step.';
})();
