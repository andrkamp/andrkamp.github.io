// ----- "How a small HTML page works" (Code tab) -----
// Shows the source code of a tiny web page, one line of code per row, with one
// example script in it. Under the code is a button. Pressing it starts a walk
// through the code: an arrow points to a line, the explanation of that line appears
// in orange letters right under it, then the arrow moves to the next line, and so on.
// The page needs: <div id="html-example" class="html-example"></div>
(function () {
  var root = document.getElementById('html-example');
  if (!root) { return; }

  var STEP_MS = 4000;   // how long the arrow stays on each line

  // ----- The example page that is shown. Every item is ONE line of code. -----
  var CODE = [
    '<!DOCTYPE html>',
    '<html>',
    '  <head>',
    '    <title>My First Page</title>',
    '  </head>',
    '  <body>',
    '    <h1 id="greeting">Hello!</h1>',
    '    <button id="change">Click me</button>',
    '',
    '    <script>',
    '      var button = document.getElementById("change");',
    '      var greeting = document.getElementById("greeting");',
    '',
    '      button.onclick = function () {',
    '        greeting.textContent = "You clicked the button!";',
    '      };',
    '    </script>',
    '  </body>',
    '</html>'
  ];

  // ----- What each line does, by line number (starting at 1). Blank lines have no note. -----
  var NOTES = {
    1:  'Tells the browser this is an HTML5 page.',
    2:  'Starts the page. Everything is inside the <html> tag, which closes on the last line.',
    3:  'The <head> holds information about the page. It is not drawn on the screen.',
    4:  'The <title> is the text shown on the browser tab.',
    5:  'Ends the head.',
    6:  'The <body> holds everything the visitor sees on the page.',
    7:  'HTML: a big heading that says "Hello!". Its id, greeting, is a name the script uses to find it.',
    8:  'HTML: a button that says "Click me". Its id, change, is a name the script uses to find it.',
    10: 'Starts the JavaScript. The browser runs it as soon as it reaches this line.',
    11: 'JavaScript: finds the button by its id and keeps it in a variable named button (a named box).',
    12: 'JavaScript: finds the heading by its id and keeps it in a variable named greeting.',
    14: 'JavaScript: says what to do when the button is clicked. Nothing happens until someone clicks.',
    15: 'When the button is clicked, this line changes the heading text to "You clicked the button!".',
    16: 'Ends the instructions that run on a click.',
    17: 'Ends the script.',
    18: 'Ends the body.',
    19: 'Ends the page.'
  };

  var ARROW = '\u25B6';   // the arrow that points at the current line

  // ----- Build the page -----
  var title = document.createElement('p');
  title.className = 'hx-title';
  title.textContent = 'A small HTML page with one script (file name: first-page.html)';

  var codeBox = document.createElement('pre');
  codeBox.className = 'hx-code';
  codeBox.setAttribute('aria-label', 'Example HTML code');
  var codeEl = document.createElement('code');
  codeBox.appendChild(codeEl);

  // Each line is its own block element (a div), so the code is always shown one line
  // per row, even if the style sheet did not load.
  var lineEls = [];
  var arrowEls = [];
  CODE.forEach(function (text, i) {
    var line = document.createElement('div');
    line.className = 'hx-line';

    var arrow = document.createElement('span');
    arrow.className = 'hx-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = ARROW;

    var num = document.createElement('span');
    num.className = 'hx-num';
    num.setAttribute('aria-hidden', 'true');
    num.textContent = String(i + 1);

    var body = document.createElement('span');
    body.className = 'hx-text';
    body.textContent = text === '' ? ' ' : text;   // textContent: the < > in the code are shown, not run

    line.appendChild(arrow);
    line.appendChild(num);
    line.appendChild(body);
    codeEl.appendChild(line);
    lineEls.push(line);
    arrowEls.push(arrow);
  });

  // The orange explanation. It is moved so it sits right under the current line.
  var note = document.createElement('div');
  note.className = 'hx-note';
  note.setAttribute('aria-hidden', 'true');   // the status line below is what screen readers read

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'hx-button';
  button.textContent = 'Show what the code does';

  // A hint that stays visible next to the button.
  var hint = document.createElement('p');
  hint.className = 'hx-hint';
  hint.textContent = 'An arrow will go down the code one line at a time, with the explanation in orange.';

  // Read out by screen readers only (the orange text already shows the same words).
  var status = document.createElement('p');
  status.className = 'hx-sr';
  status.setAttribute('aria-live', 'polite');

  var result = document.createElement('p');
  result.className = 'hx-result';
  result.hidden = true;
  result.textContent = 'What the visitor sees: the heading "Hello!" and a button. After pressing the button, the heading changes to "You clicked the button!".';

  root.appendChild(title);
  root.appendChild(codeBox);
  root.appendChild(button);
  root.appendChild(hint);
  root.appendChild(status);
  root.appendChild(result);

  // ----- The walk through the code -----
  // Only lines that have a note are visited (blank lines are skipped).
  var STEPS = [];
  CODE.forEach(function (text, i) { if (NOTES[i + 1]) { STEPS.push(i + 1); } });

  var timers = [];

  function clearMarks() {
    lineEls.forEach(function (el) { el.classList.remove('hx-current'); });
    if (note.parentNode) { note.parentNode.removeChild(note); }
  }

  function showLine(lineNumber) {
    clearMarks();
    var el = lineEls[lineNumber - 1];
    el.classList.add('hx-current');
    note.textContent = NOTES[lineNumber];
    codeEl.insertBefore(note, el.nextSibling);   // right under the line it explains
    status.textContent = 'Line ' + lineNumber + ': ' + NOTES[lineNumber];
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function play() {
    stop();
    clearMarks();
    result.hidden = true;
    button.textContent = 'Replay';
    STEPS.forEach(function (lineNumber, i) {
      timers.push(setTimeout(function () { showLine(lineNumber); }, i * STEP_MS));
    });
    // after the last line has been explained, say what the visitor sees
    timers.push(setTimeout(function () {
      result.hidden = false;
      status.textContent = result.textContent;
    }, STEPS.length * STEP_MS));
  }

  button.addEventListener('click', play);
})();
