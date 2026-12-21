// ----- "How a small HTML page works" (Code tab) -----
// Shows the source code of a tiny web page, with one example script in it.
// Under the code is a button. Pressing it shows what each part of the HTML and
// of the JavaScript does, and tints the matching lines of the code in the same color.
// The page needs: <div id="html-example" class="html-example"></div>
(function () {
  var root = document.getElementById('html-example');
  if (!root) { return; }

  // ----- The example page that is shown (a plain list of lines) -----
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

  // ----- What each part does. "from" and "to" are line numbers in CODE (starting at 1) -----
  var PARTS = [
    { from: 1, to: 1, kind: 'HTML',
      text: 'Tells the browser this is an HTML5 page.' },
    { from: 2, to: 2, kind: 'HTML',
      text: 'The <html> tag wraps the whole page. It closes with </html> on the last line.' },
    { from: 3, to: 5, kind: 'HTML',
      text: 'The <head> holds information about the page. The <title> is the text shown on the browser tab. It is not drawn on the page itself.' },
    { from: 6, to: 6, kind: 'HTML',
      text: 'The <body> holds everything the visitor sees on the page.' },
    { from: 7, to: 8, kind: 'HTML',
      text: 'A big heading that says "Hello!" and a button that says "Click me". Each has an id (greeting and change) which is a name the script can use to find it.' },
    { from: 10, to: 10, kind: 'HTML',
      text: 'The <script> tag starts the JavaScript. The browser runs it as soon as it reaches this line. It closes with </script>.' },
    { from: 11, to: 12, kind: 'JavaScript',
      text: 'Finds the button and the heading by their ids and stores each one in a variable (a named box), so the script can use them below.' },
    { from: 14, to: 16, kind: 'JavaScript',
      text: 'Says what should happen when the button is clicked: change the heading text to "You clicked the button!". Nothing happens until someone clicks.' },
    { from: 17, to: 19, kind: 'HTML',
      text: 'Closes the script, the body, and the page.' }
  ];

  var PART_COLORS = 6;   // styles.css has this many colors; parts take turns using them

  // ----- Build the page -----
  var title = document.createElement('p');
  title.className = 'hx-title';
  title.textContent = 'A small HTML page with one script (file name: first-page.html)';

  var codeBox = document.createElement('pre');
  codeBox.className = 'hx-code';
  codeBox.setAttribute('aria-label', 'Example HTML code');
  var codeEl = document.createElement('code');
  codeBox.appendChild(codeEl);

  var lineEls = [];
  CODE.forEach(function (text, i) {
    var line = document.createElement('span');
    line.className = 'hx-line';
    var num = document.createElement('span');
    num.className = 'hx-num';
    num.textContent = String(i + 1);
    var body = document.createElement('span');
    body.className = 'hx-text';
    body.textContent = text === '' ? ' ' : text;   // textContent, so the < > in the code are shown, not run
    line.appendChild(num);
    line.appendChild(body);
    codeEl.appendChild(line);
    lineEls.push(line);
  });

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'hx-button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'hx-explain');
  button.textContent = 'Show what the code does';

  var explain = document.createElement('div');
  explain.id = 'hx-explain';
  explain.className = 'hx-explain';
  explain.hidden = true;

  var intro = document.createElement('p');
  intro.textContent = 'The page has two jobs. The HTML builds what you see (a heading and a button). The JavaScript makes it react when you click. Each color below matches the same-colored lines in the code above.';
  explain.appendChild(intro);

  var list = document.createElement('ol');
  list.className = 'hx-list';
  PARTS.forEach(function (part, i) {
    var item = document.createElement('li');
    item.className = 'hx-item hx-color-' + (i % PART_COLORS);

    var label = document.createElement('strong');
    var lines = part.from === part.to ? 'Line ' + part.from : 'Lines ' + part.from + '-' + part.to;
    label.textContent = lines + ' (' + part.kind + '): ';
    item.appendChild(label);
    item.appendChild(document.createTextNode(part.text));
    list.appendChild(item);
  });
  explain.appendChild(list);

  var result = document.createElement('p');
  result.className = 'hx-result';
  result.textContent = 'What the visitor sees: the heading "Hello!" and a button. After pressing the button, the heading changes to "You clicked the button!".';
  explain.appendChild(result);

  root.appendChild(title);
  root.appendChild(codeBox);
  root.appendChild(button);
  root.appendChild(explain);

  // ----- Colors on the code lines (only while the explanation is open) -----
  function tintLines(on) {
    lineEls.forEach(function (el) {
      for (var c = 0; c < PART_COLORS; c++) { el.classList.remove('hx-color-' + c); }
    });
    if (!on) { return; }
    PARTS.forEach(function (part, i) {
      for (var n = part.from; n <= part.to; n++) {
        lineEls[n - 1].classList.add('hx-color-' + (i % PART_COLORS));
      }
    });
  }

  button.addEventListener('click', function () {
    var open = explain.hidden;          // it is closed now, so this click opens it
    explain.hidden = !open;
    tintLines(open);
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.textContent = open ? 'Hide the explanation' : 'Show what the code does';
  });
})();
