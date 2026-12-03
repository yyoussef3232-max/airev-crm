// Activity pages. Each exporter returns { body, answer } where answer is an
// optional SVG snippet (or text) for the answer key.
const L = require('./lib');
const { W, H, rng, circle, dot, ellipse, rect, path, open, line, text, heading, star, snowflake, poly, icon, union, uc, ur } = L;
const { tier, ground } = require('./coloring');

// ---------- Maze ----------
function genMaze(cols, rows, seed) {
  const r = rng(seed);
  const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ n: 1, s: 1, e: 1, w: 1, v: 0 })));
  const stack = [[0, 0]];
  cells[0][0].v = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const nb = [];
    if (y > 0 && !cells[y - 1][x].v) nb.push([x, y - 1, 'n', 's']);
    if (y < rows - 1 && !cells[y + 1][x].v) nb.push([x, y + 1, 's', 'n']);
    if (x > 0 && !cells[y][x - 1].v) nb.push([x - 1, y, 'w', 'e']);
    if (x < cols - 1 && !cells[y][x + 1].v) nb.push([x + 1, y, 'e', 'w']);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, a, b] = nb[Math.floor(r() * nb.length)];
    cells[y][x][a] = 0; cells[ny][nx][b] = 0; cells[ny][nx].v = 1;
    stack.push([nx, ny]);
  }
  // solve with BFS
  const prev = new Map(); const q = [[0, 0]]; const seen = new Set(['0,0']);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === cols - 1 && y === rows - 1) break;
    const c = cells[y][x];
    const nbs = [];
    if (!c.n) nbs.push([x, y - 1]); if (!c.s) nbs.push([x, y + 1]); if (!c.w) nbs.push([x - 1, y]); if (!c.e) nbs.push([x + 1, y]);
    for (const [nx, ny] of nbs) { const k = `${nx},${ny}`; if (!seen.has(k)) { seen.add(k); prev.set(k, `${x},${y}`); q.push([nx, ny]); } }
  }
  const sol = []; let k = `${cols - 1},${rows - 1}`;
  while (k) { sol.unshift(k.split(',').map(Number)); k = prev.get(k); }
  return { cells, sol };
}

function drawMaze(cols, rows, seed, size, ox, oy, withSolution = false) {
  const { cells, sol } = genMaze(cols, rows, seed);
  const sw = size > 50 ? 6 : 4;
  let s = '';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = cells[y][x], X = ox + x * size, Y = oy + y * size;
    if (c.n && !(x === 0 && y === 0)) s += line(X, Y, X + size, Y, sw);
    if (c.w) s += line(X, Y, X, Y + size, sw);
    if (c.e && x === cols - 1) s += line(X + size, Y, X + size, Y + size, sw);
    if (c.s && y === rows - 1 && !(x === cols - 1)) s += line(X, Y + size, X + size, Y + size, sw);
  }
  if (withSolution) {
    const d = sol.map(([x, y], i) => `${i ? 'L' : 'M'}${ox + x * size + size / 2},${oy + y * size + size / 2}`).join(' ');
    s += `<path d="M${ox + size / 2},${oy - size / 2} ${d} L${ox + (cols - 0.5) * size},${oy + (rows + 0.5) * size}" fill="none" stroke="#000" stroke-width="${Math.max(3, size / 5)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${size / 4} ${size / 4}" opacity="0.8"/>`;
  }
  return s;
}

function mazePage(cols, rows, seed, label) {
  const size = Math.floor(600 / cols);
  const ox = (W - cols * size) / 2, oy = 250;
  let body = '';
  body += icon('santahat', ox + size / 2, oy - 70, 0.7) + text(ox + size / 2 + 90, oy - 60, 'START', 18, 'font-weight="700"');
  body += drawMaze(cols, rows, seed, size, ox, oy);
  const fx = ox + (cols - 0.5) * size, fy = oy + rows * size + 70;
  body += icon('gift', fx, fy, 0.8) + text(fx - 95, fy + 8, 'FINISH', 18, 'font-weight="700"');
  if (label) body += text(W / 2, oy + rows * size + 120, label, 17, 'font-style="italic"');
  const ansSize = Math.floor(200 / cols);
  const answer = (ax, ay) => drawMaze(cols, rows, seed, ansSize, ax, ay, true);
  return { body, answer, ansW: cols * ansSize, ansH: rows * ansSize };
}

// ---------- Word search ----------
function wordSearch(words, n, seed) {
  const r = rng(seed);
  const grid = Array.from({ length: n }, () => Array(n).fill(''));
  const placed = [];
  for (const w of words) {
    let ok = false;
    for (let tries = 0; tries < 500 && !ok; tries++) {
      const dir = r() < 0.5 ? [1, 0] : [0, 1];
      const x0 = Math.floor(r() * (n - (dir[0] ? w.length - 1 : 0)));
      const y0 = Math.floor(r() * (n - (dir[1] ? w.length - 1 : 0)));
      let fits = true;
      for (let i = 0; i < w.length; i++) { const c = grid[y0 + i * dir[1]][x0 + i * dir[0]]; if (c && c !== w[i]) { fits = false; break; } }
      if (!fits) continue;
      for (let i = 0; i < w.length; i++) grid[y0 + i * dir[1]][x0 + i * dir[0]] = w[i];
      placed.push({ w, x0, y0, dir }); ok = true;
    }
    if (!ok) throw new Error('could not place ' + w);
  }
  const letters = 'ABCDEFGHIJKLMNOPRSTUVWY';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!grid[y][x]) grid[y][x] = letters[Math.floor(r() * letters.length)];
  return { grid, placed };
}

function wordSearchPage(words, n, seed) {
  const { grid, placed } = wordSearch(words, n, seed);
  const cell = Math.floor(560 / n), ox = (W - n * cell) / 2, oy = 160;
  let body = rect(ox - 10, oy - 10, n * cell + 20, n * cell + 20, 12);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) body += text(ox + x * cell + cell / 2, oy + y * cell + cell * 0.7, grid[y][x], cell * 0.55, 'font-weight="700"');
  // word bank
  const by = oy + n * cell + 40;
  body += rect(80, by, W - 160, 220, 14, 'stroke-dasharray="10 8"');
  body += heading(W / 2, by + 38, 'Find these words:', 22);
  const colW = (W - 160) / 3;
  words.forEach((w, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    body += rect(80 + 24 + col * colW, by + 58 + row * 40, 22, 22, 4, 'stroke-width="3"');
    body += text(80 + 58 + col * colW, by + 77 + row * 40, w, 22, 'font-weight="600" text-anchor="start"');
  });
  const answer = (ax, ay, size) => {
    const c = size / n; let s = rect(ax, ay, size, size, 6, 'stroke-width="2"');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) s += text(ax + x * c + c / 2, ay + y * c + c * 0.72, grid[y][x], c * 0.55, placed.some((p) => isIn(p, x, y)) ? 'font-weight="900"' : 'fill="#999"');
    for (const p of placed) {
      const x1 = ax + p.x0 * c + c / 2, y1 = ay + p.y0 * c + c / 2;
      const x2 = x1 + p.dir[0] * (p.w.length - 1) * c, y2 = y1 + p.dir[1] * (p.w.length - 1) * c;
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${c * 0.8}" stroke-linecap="round" opacity="0.18"/>`;
    }
    return s;
  };
  return { body, answer };
}
const isIn = (p, x, y) => { for (let i = 0; i < p.w.length; i++) if (p.x0 + i * p.dir[0] === x && p.y0 + i * p.dir[1] === y) return true; return false; };

// ---------- Dot to dot ----------
function dotToDot() {
  // Tree outline points, clockwise from the apex (with midpoints on long edges).
  const cx = 408;
  const right = [[cx, 230], [cx + 68, 325], [cx + 135, 420], [cx + 92, 420], [cx + 144, 500], [cx + 195, 580], [cx + 132, 580], [cx + 196, 670], [cx + 260, 760], [cx + 40, 760], [cx + 40, 850]];
  const left = right.slice(1).reverse().map(([x, y]) => [2 * cx - x, y]);
  const pts = right.concat(left);
  let body = '';
  // hint: star and ornaments
  body += star(cx, 200, 40) + ground(930);
  body += circle(cx - 60, 500, 16) + circle(cx + 70, 640, 16) + circle(cx - 90, 700, 16) + circle(cx + 20, 420, 16) + circle(cx + 110, 520, 16);
  pts.forEach(([x, y], i) => {
    body += dot(x, y, 7);
    const ang = Math.atan2(y - 560, x - cx);
    body += text(x + 26 * Math.cos(ang), y + 26 * Math.sin(ang) + 7, String(i + 1), 20, 'font-weight="700"');
  });
  body += text(W / 2, 1000 - 20, 'Connect the dots from 1 to ' + pts.length + ', then color your tree!', 18, 'font-style="italic"');
  const answer = (ax, ay, sc) => {
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${ax + (x - 100) * sc},${ay + (y - 180) * sc}`).join(' ') + ' Z';
    return `<path d="${d}" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>`;
  };
  return { body, answer };
}

// ---------- Count and write ----------
function countPage() {
  const rows = [['star', 3], ['ornament', 5], ['candy', 4], ['snowflake', 7], ['gift', 6]];
  let body = '';
  rows.forEach(([name, n], i) => {
    const y = 210 + i * 150;
    body += open(`M60,${y + 70} L${W - 60},${y + 70}`, 2, 'stroke-dasharray="6 6"');
    for (let k = 0; k < n; k++) body += icon(name, 110 + k * 78, y, 0.55, { plain: true });
    body += rect(W - 170, y - 50, 100, 100, 14);
  });
  const answer = rows.map(([n, c]) => `${c} ${n}s`).join(', ').replace('candys', 'candy canes').replace('snowflakes', 'snowflakes');
  return { body, answer };
}

// ---------- Color by number ----------
function colorByNumber() {
  const cx = 408;
  let body = '';
  body += tier(cx, 520, 760, 230, 5) + tier(cx, 390, 600, 170, 4) + tier(cx, 270, 450, 115, 3);
  body += rect(cx - 36, 760, 72, 80, 6) + star(cx, 250, 46);
  const orn = [[cx - 40, 370, 2], [cx + 45, 380, 4], [cx - 90, 520, 4], [cx, 560, 2], [cx + 95, 520, 2], [cx - 140, 690, 4], [cx - 40, 720, 2], [cx + 60, 720, 4], [cx + 150, 690, 2]];
  for (const [x, y, n] of orn) body += circle(x, y, 24) + text(x, y + 7, String(n), 20, 'font-weight="700"');
  body += text(cx, 330, '1', 30, 'font-weight="900"') + text(cx, 470, '1', 30, 'font-weight="900"') + text(cx, 640, '1', 30, 'font-weight="900"');
  body += text(cx, 810, '5', 24, 'font-weight="900"') + text(cx, 258, '3', 24, 'font-weight="900"');
  // gifts
  body += rect(120, 760, 130, 100, 6) + rect(112, 740, 146, 28, 6) + rect(173, 740, 24, 120) + text(145, 820, '2', 26, 'font-weight="900"') + text(225, 820, '2', 26, 'font-weight="900"') + text(185, 757, '3', 18, 'font-weight="900"');
  body += rect(570, 770, 120, 90, 6) + rect(562, 750, 136, 26, 6) + rect(620, 750, 20, 110) + text(594, 822, '4', 26, 'font-weight="900"') + text(664, 822, '4', 26, 'font-weight="900"') + text(630, 766, '3', 16, 'font-weight="900"');
  body += ground(900);
  // legend
  const legend = [['1', 'Green'], ['2', 'Red'], ['3', 'Yellow'], ['4', 'Blue'], ['5', 'Brown']];
  legend.forEach(([n, c], i) => {
    const x = 90 + i * 136;
    body += rect(x, 930, 40, 40, 8) + text(x + 20, 958, n, 22, 'font-weight="900"') + text(x + 85, 958, c, 20);
  });
  return { body };
}

// ---------- Match the mittens ----------
function matchPage(seed) {
  const pats = ['dots', 'stripes', 'zigzag', 'heart', 'star', 'snow'];
  const r = rng(seed);
  const order = pats.map((_, i) => i).sort(() => r() - 0.5);
  let body = '';
  pats.forEach((p, i) => {
    const y = 210 + i * 130;
    body += icon('mitten', 180, y, 0.9, { pattern: p }) + circle(260, y, 7, 'stroke-width="3"');
    body += `<g transform="translate(${636} ${y}) scale(-0.9 0.9)">${L.ICONS.mitten({ pattern: pats[order[i]] })}</g>` + circle(556, y, 7, 'stroke-width="3"');
  });
  const answer = (ax, ay) => {
    let s = '';
    pats.forEach((p, i) => {
      const y = ay + i * 36;
      const j = order.indexOf(i);
      s += icon('mitten', ax, y, 0.3, { pattern: p }) + line(ax + 24, y, ax + 166, ay + j * 36, 2) + `<g transform="translate(${ax + 190} ${ay + j * 36}) scale(-0.3 0.3)">${L.ICONS.mitten({ pattern: pats[order[j]] })}</g>`;
    });
    return s;
  };
  return { body, answer };
}

// ---------- Spot the difference ----------
function scene(ox, oy, d = {}) {
  // d: which differences to apply to this copy
  let s = `<g transform="translate(${ox} ${oy})">`;
  s += rect(0, 0, 320, 330, 10);
  // ground
  s += open('M0,270 Q80,255 160,270 Q240,285 320,270', 3);
  // tree
  s += path('M70,80 L110,140 L96,140 L124,190 L108,190 L140,250 L0,250 L32,190 L16,190 L44,140 L30,140 Z');
  if (!d.noStar) s += star(70, 72, 12);
  s += rect(60, 250, 20, 20);
  if (!d.noOrnament) s += circle(70, 200, 9);
  s += circle(50, 160, 9) + circle(100, 230, 9);
  // snowman
  s += circle(230, 225, 44) + circle(230, 160, 30) + circle(230, 110, 22);
  s += rect(208, 88, 44, 6, 2) + rect(214, 60, 32, 30, 2);
  if (!d.noHatBand) s += open('M214,80 L246,80', 3);
  s += dot(222, 106, 3) + dot(238, 106, 3) + poly([[232, 112], [250, 116], [232, 120]]);
  const buttons = d.twoButtons ? [150, 170] : [148, 160, 172];
  for (const by of buttons) s += dot(230, by, 3);
  s += line(200, 155, 170, 130, 3) + line(260, 155, 290, 130, 3);
  // scarf
  s += path('M200,134 Q230,150 260,134 Q262,146 230,152 Q198,146 200,134 Z');
  // sky things
  if (d.moon) s += icon('moon', 270, 40, 0.3); else s += icon('star', 270, 40, 0.3);
  if (!d.noBird) s += icon('bird', 170, 45, 0.35);
  const flakes = [[30, 40], [120, 30], [170, 100], [295, 120], [290, 200]];
  if (d.extraFlake) flakes.push([150, 290]);
  for (const [x, y] of flakes) s += snowflake(x, y, 9, 2);
  // gift
  if (!d.noGift) s += icon('gift', 290, 258, 0.35);
  s += '</g>';
  return s;
}

function spotPage() {
  const diffs = { noHatBand: true, twoButtons: true, moon: true, noBird: true, extraFlake: true, noGift: true, noOrnament: true };
  let body = '';
  const sc = 1.1, gap = 20, w = 320 * sc;
  const ox = (W - (2 * w + gap)) / 2;
  body += `<g transform="translate(${ox} 180) scale(${sc})">${scene(0, 0, {})}</g>`;
  body += `<g transform="translate(${ox + w + gap} 180) scale(${sc})">${scene(0, 0, diffs)}</g>`;
  // bigger versions below for little hands: second row shows same pair? Instead, circles to tick off
  const n = Object.keys(diffs).length;
  body += heading(W / 2, 620, `I found ${n} differences! Color a star for each one.`, 22);
  for (let i = 0; i < n; i++) body += star(W / 2 - (n - 1) * 45 + i * 90, 690, 32);
  // bonus: tiny scene prompts
  body += rect(80, 760, W - 160, 200, 14, 'stroke-dasharray="10 8"');
  body += heading(W / 2, 800, 'Bonus!', 22) + text(W / 2, 835, 'Draw your own snowflake in the box,', 19) + text(W / 2, 862, 'then give the snowman a friend.', 19);
  body += rect(W / 2 - 60, 880, 120, 70, 8, 'stroke-width="3"');
  const answer = 'Hat band missing; snowman has 2 buttons instead of 3; moon instead of star; bird missing; extra snowflake near the ground; gift missing; tree ornament missing.';
  return { body, answer };
}

// ---------- Trace the words ----------
function tracePage() {
  let body = '';
  const words = ['MERRY', 'CHRISTMAS'];
  const trace = (y, w, size) => `<text x="${W / 2}" y="${y}" font-family="'Inter Display', Inter, sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" fill="none" stroke="#000" stroke-width="2.5" stroke-dasharray="7 6">${w}</text>`;
  body += trace(290, words[0], 128);
  body += open(`M70,310 L${W - 70},310`, 2);
  body += trace(470, words[1], 96);
  body += open(`M70,490 L${W - 70},490`, 2);
  // practice lines
  body += heading(W / 2, 560, 'Now try it yourself!', 24);
  for (let i = 0; i < 3; i++) {
    const y = 620 + i * 110;
    body += open(`M70,${y} L${W - 70},${y}`, 2);
    body += open(`M70,${y + 40} L${W - 70},${y + 40}`, 2, 'stroke-dasharray="8 8"');
    body += open(`M70,${y + 80} L${W - 70},${y + 80}`, 2);
  }
  body += icon('star', 110, 170, 0.6) + icon('star', 706, 170, 0.6);
  return { body };
}

// ---------- Draw the other half ----------
function halfPage() {
  const cx = 408;
  let body = '';
  // left half of a snowman with hat and scarf, clipped
  body += `<defs><clipPath id="leftHalf"><rect x="0" y="0" width="${cx}" height="${H}"/></clipPath></defs>`;
  body += '<g clip-path="url(#leftHalf)">';
  body += circle(cx, 740, 150) + circle(cx, 520, 110) + circle(cx, 340, 80);
  body += rect(cx - 90, 262, 180, 24, 8) + rect(cx - 64, 170, 128, 100, 6);
  body += dot(cx - 30, 320, 8) + open(`M${cx - 40},370 Q${cx},400 ${cx + 40},370`, 5);
  body += path(`M${cx - 80},410 Q${cx},450 ${cx + 80},410 Q${cx + 84},440 ${cx},460 Q${cx - 84},440 ${cx - 80},410 Z`);
  body += dot(cx, 490, 9) + dot(cx, 540, 9) + dot(cx, 590, 9);
  body += line(cx - 100, 500, cx - 220, 420, 6) + line(cx - 170, 455, cx - 190, 410, 6);
  body += snowflake(130, 260, 28) + snowflake(120, 620, 30) + snowflake(160, 880, 24);
  body += '</g>';
  body += open(`M${cx},150 L${cx},960`, 3, 'stroke-dasharray="12 10"');
  body += ground(930);
  return { body };
}

// ---------- Tic tac toe ----------
function tttPage() {
  let body = '';
  body += text(W / 2, 170, 'Player 1 draws a star.  Player 2 draws a tree.', 20);
  body += icon('star', W / 2 - 230, 160, 0.4) + icon('tree', W / 2 + 230, 160, 0.4);
  const grid = (x, y, s) => open(`M${x + s / 3},${y} L${x + s / 3},${y + s} M${x + 2 * s / 3},${y} L${x + 2 * s / 3},${y + s} M${x},${y + s / 3} L${x + s},${y + s / 3} M${x},${y + 2 * s / 3} L${x + s},${y + 2 * s / 3}`, 6);
  const s = 300;
  body += grid(90, 220, s) + grid(426, 220, s) + grid(90, 590, s) + grid(426, 590, s);
  body += text(W / 2, 960, 'Best of 4 wins a candy cane!', 20, 'font-style="italic"') + icon('candy', W / 2 + 180, 950, 0.5);
  return { body };
}

// ---------- Letter to Santa ----------
function letterPage() {
  let body = '';
  body += rect(70, 150, W - 140, 820, 18);
  body += heading(170, 230, 'Dear Santa,', 34, 'text-anchor="start"');
  for (let i = 0; i < 10; i++) body += open(`M110,${300 + i * 58} L${W - 110},${300 + i * 58}`, 2);
  body += heading(W - 300, 905, 'Love,', 26, 'text-anchor="start"') + open(`M${W - 300},940 L${W - 120},940`, 2);
  body += icon('star', 110, 180, 0.4) + icon('candy', W - 110, 190, 0.5) + icon('santahat', 150, 925, 0.6);
  return { body };
}

// ---------- Design your own ornaments ----------
function ornamentDesignPage() {
  let body = '';
  body += open('M40,150 Q408,110 776,150', 8);
  const spots = [[200, 360], [616, 360], [200, 700], [616, 700], [408, 530]];
  for (const [x, y] of spots) {
    const top = y - 120;
    body += open(`M${x},${145 - (x - 408) ** 2 / 4500} L${x},${top}`, 3);
    body += rect(x - 18, top, 36, 28, 6) + circle(x, y, 112);
  }
  body += text(W / 2, 880, 'Add stripes, stars, zigzags, dots, or anything you like!', 19, 'font-style="italic"');
  body += icon('star', 110, 940, 0.5) + icon('snowflake', 230, 940, 0.5) + icon('heart', 350, 940, 0.4) + icon('candy', 470, 940, 0.5) + icon('bell', 590, 940, 0.5) + icon('ornament', 706, 940, 0.5);
  return { body };
}

// ---------- Finish the pattern ----------
function patternPage() {
  const rows = [
    [['star', 'tree', 'star', 'tree', 'star'], 'tree'],
    [['gift', 'gift', 'bell', 'gift', 'gift'], 'bell'],
    [['snowflake', 'candy', 'candy', 'snowflake', 'candy'], 'candy'],
    [['ornament', 'star', 'star', 'ornament', 'star'], 'star'],
    [['heart', 'mitten', 'heart', 'mitten', 'heart'], 'mitten'],
  ];
  let body = '';
  rows.forEach(([seq, ans], i) => {
    const y = 230 + i * 155;
    seq.forEach((n, k) => body += icon(n, 110 + k * 108, y, 0.62, { plain: true, pattern: 'dots' }));
    body += rect(W - 170, y - 55, 110, 110, 14, 'stroke-dasharray="10 8"') + text(W - 115, y + 12, '?', 44, 'font-weight="900" fill="#999"');
  });
  const answer = rows.map(([, a], i) => `Row ${i + 1}: ${a}`).join('; ');
  return { body, answer };
}

// ---------- Odd one out ----------
function oddPage(seed) {
  const r = rng(seed);
  const rows = [
    ['star', {}, { points: 6 }],
    ['gift', {}, { noBow: true }],
    ['tree', {}, { noStar: true }],
    ['mitten', { pattern: 'dots' }, { pattern: 'stripes' }],
    ['ornament', {}, { plain: true }],
  ];
  let body = '';
  const answers = [];
  rows.forEach(([name, normal, odd], i) => {
    const y = 230 + i * 155;
    const oddIdx = Math.floor(r() * 4);
    answers.push(oddIdx + 1);
    for (let k = 0; k < 4; k++) body += icon(name, 150 + k * 172, y, 0.72, k === oddIdx ? odd : normal);
    body += open(`M60,${y + 78} L${W - 60},${y + 78}`, 2, 'stroke-dasharray="6 6"');
  });
  const answer = rows.map((_, i) => `Row ${i + 1}: number ${answers[i]}`).join('; ');
  return { body, answer };
}

module.exports = { mazePage, wordSearchPage, dotToDot, countPage, colorByNumber, matchPage, spotPage, tracePage, halfPage, tttPage, letterPage, ornamentDesignPage, patternPage, oddPage, scene };
