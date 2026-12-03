// Assembles every page into book.html, then render.js turns it into a PDF.
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const { W, H, page, circle, rect, open, text, heading, star, snowflake, icon, dot } = L;
const C = require('./coloring');
const A = require('./activities');

const pages = [];
const answers = [];
let n = 0;
const add = (title, instruction, body, opts) => { n++; pages.push(page(n, title, instruction, body, opts)); return n; };

// ---- Cover (no page number) ----
{
  let b = '';
  b += rect(56, 56, W - 112, H - 112, 30, 'stroke-width="6"');
  b += heading(W / 2, 190, 'My Christmas', 64);
  b += heading(W / 2, 262, 'Coloring &', 64);
  b += heading(W / 2, 334, 'Activity Book', 64);
  b += `<g transform="translate(163 150) scale(0.6) translate(0 230)">${C.pages.tree()}</g>`;
  for (const [x, y, r] of [[110, 420, 30], [706, 400, 34], [120, 760, 30], [700, 780, 28]]) b += snowflake(x, y, r);
  b += star(130, 560, 26) + star(690, 580, 30);
  b += rect(120, 900, W - 240, 90, 20, 'stroke-width="4"');
  b += text(W / 2, 938, 'This book belongs to:', 20) + open(`M160,972 L${W - 160},972`, 2);
  b += text(W / 2, 1020, 'Ages 4 to 9  •  Coloring  •  Mazes  •  Puzzles  •  Games', 17);
  pages.push(page(0, '', '', b, { noBorder: true }));
}

// ---- Welcome / how to use ----
{
  let b = '';
  b += heading(W / 2, 200, 'Ho ho ho!', 44);
  const lines = [
    'This book is packed with Christmas fun.',
    'Grab your crayons, markers or colored pencils and dive in!',
    '',
    'Coloring pages — color them any way you like.',
    'Mazes — start at the Santa hat and find the gift.',
    'Puzzles — count, match, search and spot the difference.',
    'Games — play tic-tac-toe or write a letter to Santa.',
    '',
    'Stuck on a puzzle? The answers are at the back of the book.',
    'Grown-ups: the easier pages are marked with one star,',
    'the trickier ones with two.',
  ];
  lines.forEach((t, i) => b += text(W / 2, 270 + i * 40, t, 21));
  b += `<g transform="scale(0.38) translate(666 1709)">${C.pages.santa()}</g>`;
  add('', '', b);
}

// Helper to label difficulty
const lvl = (k) => (k === 1 ? '★ Easy' : '★★ Tricky');

// ---- Pages, alternating coloring and activities ----
add('Christmas Tree', 'Color the tree and add your own decorations.', C.pages.tree());
{ const m = A.mazePage(8, 8, 11, lvl(1)); const p = add('Santa Maze', 'Help Santa find his way to the gift.', m.body); answers.push({ p, title: 'Santa Maze', draw: m.answer, w: m.ansW, h: m.ansH }); }
add('Frosty Friend', 'Give the snowman a bright scarf and hat.', C.pages.snowman());
{ const c = A.countPage(); const p = add('Count & Write', 'Count the pictures in each row. Write the number in the box.', c.body); answers.push({ p, title: 'Count & Write', text: c.answer }); }
add('Santa Claus', 'Color Santa and his cozy hat.', C.pages.santa());
{ const w = A.wordSearchPage(['SANTA', 'TREE', 'GIFT', 'SNOW', 'STAR', 'ELF', 'BELL', 'SLED', 'JOY', 'CANDY', 'COOKIE', 'REINDEER'], 11, 7); const p = add('Word Search', 'Find the hidden words. They go across and down.  ' + lvl(2), w.body); answers.push({ p, title: 'Word Search', draw: w.answer, square: true }); }
add('Rudolph the Reindeer', 'Make his nose extra bright!', C.pages.reindeer());
{ const d = A.dotToDot(); const p = add('Dot to Dot', 'Connect the dots in order to finish the picture.  ' + lvl(1), d.body); answers.push({ p, title: 'Dot to Dot', draw: d.answer, tree: true }); }
add('Gingerbread Man', 'Decorate him with icing and candy.', C.pages.gingerbread());
{ const m = A.matchPage(5); const p = add('Match the Mittens', 'Draw a line to join each pair of matching mittens.', m.body); answers.push({ p, title: 'Match the Mittens', draw: m.answer, mittens: true }); }
add('Christmas Stocking', 'Write your name on the stocking and fill it with color.', C.pages.stocking());
{ const c = A.colorByNumber(); add('Color by Number', 'Use the key at the bottom to color each number.', c.body); }
add('Presents!', 'Color the gifts and write who they are for.', C.pages.gifts());
{ const s = A.spotPage(); const p = add('Spot the Difference', 'Can you find all 7 differences between the two pictures?  ' + lvl(2), s.body); answers.push({ p, title: 'Spot the Difference', text: s.answer }); }
add('Shiny Ornaments', 'Color the decorations hanging from the branch.', C.pages.ornaments());
{ const t = A.tracePage(); add('Trace the Words', 'Trace the dotted letters with your pencil.', t.body); }
add('Penguin in a Santa Hat', 'Keep him warm with lots of color!', C.pages.penguin());
{ const m = A.mazePage(14, 14, 23, lvl(2)); const p = add('Big Reindeer Maze', 'This one is harder! Find the way to the gift.', m.body); answers.push({ p, title: 'Big Reindeer Maze', draw: m.answer, w: m.ansW, h: m.ansH }); }
add('Christmas Wreath', 'Color the leaves, berries and bow.', C.pages.wreath());
{ const h = A.halfPage(); add('Draw the Other Half', 'Finish the snowman by drawing the missing side.', h.body); }
add('Jingle Bells', 'Color the bells and holly.', C.pages.bell());
{ const p = A.patternPage(); const pg = add('Finish the Pattern', 'What comes next? Draw it in the box.', p.body); answers.push({ p: pg, title: 'Finish the Pattern', text: p.answer }); }
add('Gingerbread House', 'Decorate the house with candy, icing and lights.', C.pages.gingerbreadHouse());
{ const o = A.oddPage(3); const p = add('Odd One Out', 'Circle the picture in each row that is different.', o.body); answers.push({ p, title: 'Odd One Out', text: o.answer }); }
{ const t = A.tttPage(); add('Christmas Tic-Tac-Toe', 'Play with a friend! Three in a row wins.', t.body); }
{ const o = A.ornamentDesignPage(); add('Design Your Own Ornaments', 'Decorate the blank ornaments however you like.', o.body); }
{ const l = A.letterPage(); add('A Letter to Santa', 'Write or draw your letter to Santa.', l.body); }

// ---- Answer key (two pages) ----
{
  let b = '';
  const drawn = answers.filter((a) => a.draw);
  drawn.forEach((a, i) => {
    const x = 70 + (i % 2) * 348, yy = 160 + Math.floor(i / 2) * 285;
    b += heading(x + 160, yy, `Page ${a.p}: ${a.title}`, 16);
    if (a.square) b += a.draw(x + 40, yy + 14, 230);
    else if (a.tree) b += a.draw(x + 75, yy + 20, 0.33);
    else if (a.mittens) b += a.draw(x + 60, yy + 50);
    else b += a.draw(x + 160 - a.w / 2, yy + 22);
  });
  add('Answer Key', 'Peek here if you get stuck!', b);

  b = '';
  const texts = answers.filter((a) => a.text);
  let ly = 180;
  const wrap = (s, maxChars = 70) => { const words = s.split(' '); const out = []; let cur = ''; for (const w of words) { if ((cur + ' ' + w).trim().length > maxChars) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; } if (cur.trim()) out.push(cur.trim()); return out; };
  for (const a of texts) {
    b += `<text x="90" y="${ly}" font-family="'Inter Display', Inter, sans-serif" font-weight="900" font-size="22">Page ${a.p}: ${L.esc(a.title)}</text>`;
    ly += 32;
    for (const ln of wrap(a.text)) { b += `<text x="90" y="${ly}" font-family="Inter, sans-serif" font-size="19">${L.esc(ln)}</text>`; ly += 28; }
    ly += 34;
  }
  b += icon('star', 110, 940, 0.5) + icon('tree', 706, 930, 0.5) + icon('snowflake', 408, 940, 0.5);
  add('Answer Key', 'More answers!', b);
}

// ---- Certificate ----
{
  let b = '';
  b += rect(70, 150, W - 140, 780, 24, 'stroke-width="6"');
  b += rect(90, 170, W - 180, 740, 18, 'stroke-width="2"');
  b += heading(W / 2, 270, 'Certificate of', 40) + heading(W / 2, 330, 'Christmas Fun!', 52);
  b += text(W / 2, 420, 'This certificate is awarded to', 20);
  b += open(`M180,480 L${W - 180},480`, 2);
  b += text(W / 2, 540, 'for finishing every page of this', 20) + text(W / 2, 570, 'Christmas Coloring & Activity Book.', 20);
  b += heading(W / 2, 650, 'Merry Christmas!', 34);
  b += text(230, 820, 'Date', 16) + open('M150,800 L310,800', 2) + text(586, 820, 'Signed', 16) + open('M506,800 L666,800', 2);
  for (let i = 0; i < 7; i++) b += star(160 + i * 82, 720, 20);
  b += icon('santahat', 150, 240, 0.8) + icon('bell', 666, 240, 0.8) + snowflake(150, 880, 26) + snowflake(666, 880, 26);
  add('', '', b, { dashed: false });
}

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>My Christmas Coloring & Activity Book</title>
<style>
@page { size: 8.5in 11in; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
.page { width: 8.5in; height: 11in; overflow: hidden; page-break-after: always; break-after: page; }
.page svg { width: 8.5in; height: 11in; display: block; }
</style></head><body>${pages.join('\n')}</body></html>`;
fs.writeFileSync(path.join(__dirname, 'book.html'), html);
console.log(`Wrote book.html with ${pages.length} pages`);
