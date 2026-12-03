// Shared drawing helpers for the Christmas coloring & activity book.
// Page coordinate space: 816 x 1056 (US Letter at 96 dpi).

const W = 816, H = 1056;
const LINE = 'stroke="#000" stroke-linejoin="round" stroke-linecap="round" fill="#fff"';
const SW = 5;

// Deterministic RNG so the book renders identically every time.
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Basic outlined primitives.
const circle = (cx, cy, r, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" ${LINE} stroke-width="${SW}" ${extra}/>`;
const dot = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#000"/>`;
const ellipse = (cx, cy, rx, ry, rot = 0, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" ${LINE} stroke-width="${SW}" ${extra}/>`;
const rect = (x, y, w, h, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${LINE} stroke-width="${SW}" ${extra}/>`;
const path = (d, extra = '') => `<path d="${d}" ${LINE} stroke-width="${SW}" ${extra}/>`;
const open = (d, sw = SW, extra = '') => `<path d="${d}" fill="none" stroke="#000" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const line = (x1, y1, x2, y2, sw = SW) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${sw}" stroke-linecap="round"/>`;
const anchor = (extra) => (/text-anchor=/.test(extra) ? '' : 'text-anchor="middle"');
const text = (x, y, s, size = 20, extra = '') =>
  `<text x="${x}" y="${y}" font-family="Inter, 'Liberation Sans', sans-serif" font-size="${size}" ${anchor(extra)} ${extra}>${esc(s)}</text>`;
const heading = (x, y, s, size = 20, extra = '') =>
  `<text x="${x}" y="${y}" font-family="'Inter Display', Inter, sans-serif" font-weight="900" font-size="${size}" ${anchor(extra)} ${extra}>${esc(s)}</text>`;

// Union of several shapes drawn as a single outline. Parts are raw
// self-closing elements WITHOUT fill/stroke attributes; lines may carry a
// data-w attribute for their thickness.
function union(parts, sw = SW) {
  const prep = (p, mode) => {
    const isLine = p.startsWith('<line');
    const w = isLine ? Number((p.match(/data-w="(\d+)"/) || [0, 20])[1]) : 0;
    if (mode === 'outer') {
      return isLine
        ? p.replace('/>', ` stroke="#000" stroke-width="${w + sw * 2}" stroke-linecap="round"/>`)
        : p.replace('/>', ` fill="#000" stroke="#000" stroke-width="${sw * 2}" stroke-linejoin="round"/>`);
    }
    return isLine
      ? p.replace('/>', ` stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`)
      : p.replace('/>', ' fill="#fff"/>');
  };
  return `<g>${parts.map((p) => prep(p, 'outer')).join('')}${parts.map((p) => prep(p, 'inner')).join('')}</g>`;
}
const uc = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const ue = (cx, cy, rx, ry, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const ur = (x, y, w, h, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
const ul = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" data-w="${w}"/>`;
const up = (d) => `<path d="${d}"/>`;

// Star polygon points.
function starPts(cx, cy, r, n = 5, inner = 0.45) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return pts;
}
const poly = (pts, extra = '') => `<polygon points="${pts.map((p) => p.map((v) => +v.toFixed(1)).join(',')).join(' ')}" ${LINE} stroke-width="${SW}" ${extra}/>`;
const star = (cx, cy, r, n = 5, extra = '') => poly(starPts(cx, cy, r, n), extra);

function snowflake(cx, cy, r, sw = 3) {
  let s = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x2 = cx + r * Math.cos(a), y2 = cy + r * Math.sin(a);
    s += line(cx, cy, x2, y2, sw);
    // little branches
    const bx = cx + r * 0.6 * Math.cos(a), by = cy + r * 0.6 * Math.sin(a);
    for (const d of [-1, 1]) {
      const a2 = a + d * Math.PI / 4;
      s += line(bx, by, bx + r * 0.3 * Math.cos(a2), by + r * 0.3 * Math.sin(a2), sw);
    }
  }
  return s;
}

// Small icon set (each drawn in a 100x100 box centered at 0,0; scale with `s`).
function icon(name, cx, cy, s = 1, variant = {}) {
  const inner = ICONS[name](variant);
  return `<g transform="translate(${cx} ${cy}) scale(${s})">${inner}</g>`;
}
const ICONS = {
  star: (v) => star(0, 0, 45, v.points || 5),
  gift: (v) => {
    let g = rect(-35, -15, 70, 55, 4) + rect(-42, -30, 84, 20, 4) + rect(-8, -30, 16, 70);
    if (!v.noBow) g += ellipse(-18, -38, 16, 9, -20) + ellipse(18, -38, 16, 9, 20) + circle(0, -36, 6);
    return g;
  },
  tree: (v) => {
    let g = path('M0,-40 L28,-10 L14,-10 L38,22 L20,22 L46,52 L-46,52 L-20,22 L-38,22 L-14,-10 L-28,-10 Z') + rect(-10, 52, 20, 16);
    if (!v.noStar) g = star(0, -42, 12) + g.replace('M0,-40', 'M0,-34');
    return g;
  },
  bell: () => path('M0,-42 C22,-42 30,-20 30,10 L36,22 L-36,22 L-30,10 C-30,-20 -22,-42 0,-42 Z') + circle(0, 30, 10) + circle(0, -46, 8),
  ornament: (v) => rect(-10, -48, 20, 14, 3) + circle(0, 8, 38) + (v.plain ? '' : open('M-30,0 L-18,10 L-6,0 L6,10 L18,0 L30,10', 3)),
  candy: () => union([up('M-22,-20 C-22,-45 22,-45 22,-20 L22,45 L4,45 L4,-18 C4,-28 -4,-28 -4,-18 L-4,-5 L-22,-5 Z')]) +
    open('M-18,-28 L-8,-30 M-22,-14 L-4,-12 M4,2 L22,-2 M4,16 L22,12 M4,30 L22,26', 3),
  snowflake: () => snowflake(0, 0, 42, 4),
  mitten: (v) => {
    let g = path('M-30,-40 C-30,-60 10,-60 10,-40 L10,-20 C22,-32 42,-20 32,-4 L12,22 L12,36 L-30,36 Z') + rect(-30, 36, 42, 18, 4);
    const pat = v.pattern || 'dots';
    if (pat === 'dots') g += dot(-14, -30, 5) + dot(-4, -8, 5) + dot(-18, 12, 5) + dot(2, 20, 5);
    if (pat === 'stripes') g += open('M-30,-24 L10,-24 M-30,-8 L14,-8 M-30,8 L22,8', 3);
    if (pat === 'zigzag') g += open('M-30,-10 L-20,-22 L-10,-10 L0,-22 L10,-10', 3) + open('M-30,14 L-20,2 L-10,14 L0,2 L10,14', 3);
    if (pat === 'heart') g += path('M-10,-16 C-10,-26 -24,-26 -24,-14 C-24,-4 -10,6 -10,6 C-10,6 4,-4 4,-14 C4,-26 -10,-26 -10,-16 Z', 'stroke-width="3"');
    if (pat === 'star') g += star(-10, -10, 16);
    if (pat === 'snow') g += snowflake(-10, -8, 18, 3);
    return g;
  },
  heart: () => path('M0,-20 C0,-45 -45,-45 -45,-12 C-45,15 0,42 0,42 C0,42 45,15 45,-12 C45,-45 0,-45 0,-20 Z'),
  stocking: () => path('M-20,-46 L-20,8 C-20,24 -36,26 -42,38 C-50,54 -36,64 -24,64 L28,64 C40,64 38,50 34,40 L26,8 L26,-46 Z') + rect(-26, -56, 58, 20, 5),
  snowman: () => circle(0, 26, 30) + circle(0, -20, 20) + rect(-16, -46, 32, 6, 2) + rect(-11, -66, 22, 20, 2) + dot(-7, -26, 3) + dot(7, -26, 3) + poly([[0, -18], [14, -14], [0, -11]]) + dot(0, 14, 3) + dot(0, 28, 3) + dot(0, 42, 3),
  santahat: () => path('M-42,20 C-30,-30 10,-50 44,-30 L36,-14 C10,-30 -16,-12 -22,20 Z') + rect(-50, 14, 80, 20, 10) + circle(44, -30, 12),
  moon: () => path('M10,-45 C-20,-45 -42,-25 -42,5 C-42,35 -20,50 10,50 C-6,40 -16,24 -16,2 C-16,-20 -6,-36 10,-45 Z'),
  bird: () => path('M-30,0 C-30,-18 -10,-26 4,-16 L20,-30 L14,-10 C28,-4 20,18 0,18 C-18,18 -30,10 -30,0 Z') + dot(2, -8, 3) + poly([[-30, -2], [-42, 2], [-30, 6]]),
};

// Page frame: decorative border, title, instruction line, page number.
function page(num, title, instruction, body, opts = {}) {
  const border = opts.noBorder ? '' : `<rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="22" fill="none" stroke="#000" stroke-width="3" stroke-dasharray="${opts.dashed === false ? 'none' : '14 10'}"/>`;
  const titleY = 86;
  let head = '';
  if (title) head += heading(W / 2, titleY, title, 38);
  if (instruction) head += text(W / 2, titleY + 36, instruction, 19);
  const footer = num ? circle(W / 2, H - 46, 18, 'stroke-width="3"') + text(W / 2, H - 39, String(num), 18, 'font-weight="700"') : '';
  return `<section class="page"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#fff"/>
${border}${head}${body}${footer}</svg></section>`;
}

module.exports = {
  W, H, SW, LINE, rng, esc, circle, dot, ellipse, rect, path, open, line, text, heading, union,
  uc, ue, ur, ul, up, starPts, poly, star, snowflake, icon, ICONS, page,
};
