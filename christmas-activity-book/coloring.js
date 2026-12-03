// Full-page coloring illustrations.
const L = require('./lib');
const { circle, dot, ellipse, rect, path, open, line, union, uc, ue, ur, ul, up, star, snowflake, poly, text, icon } = L;

// Scalloped tree tier: apex at (cx, top), bottom edge at `bottom`, half width hw.
function tier(cx, top, bottom, hw, bumps = 5) {
  let d = `M${cx},${top} L${cx + hw},${bottom}`;
  const step = (2 * hw) / bumps;
  for (let i = 0; i < bumps; i++) {
    const x1 = cx + hw - i * step, x2 = x1 - step;
    d += ` Q${(x1 + x2) / 2},${bottom + 34} ${x2},${bottom}`;
  }
  return path(d + ' Z');
}

function ground(y, amp = 10) {
  let d = `M40,${y}`;
  for (let x = 40; x < 776; x += 92) d += ` Q${x + 46},${y - amp} ${x + 92},${y}`;
  return open(d, 4);
}

const pages = {};

pages.tree = () => {
  let s = '';
  s += tier(408, 470, 760, 260, 6);
  s += tier(408, 330, 580, 195, 5);
  s += tier(408, 210, 420, 135, 4);
  s += rect(368, 760, 80, 90, 8);
  s += star(408, 190, 52);
  // garland swags
  s += open('M300,400 Q408,470 516,400', 4);
  s += open('M240,560 Q408,650 576,560', 4);
  s += open('M190,720 Q408,830 626,720', 4);
  // ornaments
  const orn = [[360, 300], [455, 310], [300, 470], [408, 510], [520, 470], [250, 650], [370, 690], [460, 700], [570, 650], [408, 350]];
  for (const [x, y] of orn) s += circle(x, y, 22);
  // gifts at base
  s += rect(150, 800, 120, 100, 6) + rect(140, 780, 140, 28, 6) + rect(198, 780, 24, 120) + ellipse(190, 766, 20, 11, -20) + ellipse(230, 766, 20, 11, 20);
  s += rect(560, 820, 110, 80, 6) + rect(552, 802, 126, 26, 6) + rect(605, 802, 20, 98) + ellipse(600, 790, 18, 10, -20) + ellipse(630, 790, 18, 10, 20);
  s += ground(920);
  s += snowflake(120, 250, 28) + snowflake(690, 300, 34) + snowflake(130, 560, 24) + snowflake(700, 520, 26);
  return s;
};

pages.snowman = () => {
  let s = '';
  s += circle(408, 750, 165);
  s += circle(408, 520, 125);
  s += circle(408, 320, 92);
  // hat
  s += rect(310, 232, 196, 26, 8);
  s += rect(338, 140, 140, 100, 6);
  s += open('M338,215 L478,215', 4);
  // face
  s += dot(378, 300, 9) + dot(436, 300, 9);
  s += poly([[410, 316], [482, 332], [410, 342]]);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.25 + i * 0.125);
    s += dot(408 + 50 * Math.cos(a), 318 + 48 * Math.sin(a), 6);
  }
  // scarf
  s += path('M322,400 Q408,450 494,400 Q500,440 408,458 Q316,440 322,400 Z');
  s += path('M440,440 L480,560 L520,540 L492,428 Z');
  s += open('M470,560 L480,590 M498,552 L508,582', 4);
  // buttons
  s += dot(408, 480, 10) + dot(408, 530, 10) + dot(408, 580, 10);
  // arms
  s += line(300, 500, 170, 410, 6) + line(215, 440, 190, 390, 6) + line(215, 440, 170, 455, 6);
  s += line(516, 500, 646, 410, 6) + line(600, 440, 625, 390, 6) + line(600, 440, 646, 455, 6);
  s += ground(930);
  for (const [x, y, r] of [[110, 180, 30], [700, 160, 36], [120, 320, 24], [720, 330, 26], [90, 620, 30], [730, 600, 30], [150, 850, 22], [690, 820, 26]]) s += snowflake(x, y, r);
  return s;
};

pages.santa = () => {
  let s = '';
  // beard
  s += union([uc(258, 560, 62), uc(285, 655, 68), uc(340, 735, 70), uc(408, 770, 76), uc(476, 735, 70), uc(531, 655, 68), uc(558, 560, 62), uc(408, 640, 130)]);
  // face
  s += circle(408, 470, 142);
  // hat
  s += path('M262,340 C290,180 380,130 460,132 C530,134 575,170 606,210 L584,236 C548,196 500,184 456,186 C390,190 338,250 322,340 Z');
  s += circle(612, 216, 32);
  s += rect(238, 318, 340, 52, 26);
  // ears
  s += ellipse(262, 490, 20, 30) + ellipse(554, 490, 20, 30);
  // eyes + brows
  s += circle(355, 440, 14) + dot(358, 442, 6) + circle(461, 440, 14) + dot(464, 442, 6);
  s += open('M330,406 Q355,392 380,404', 5) + open('M436,404 Q461,392 486,406', 5);
  // cheeks
  s += circle(318, 500, 22) + circle(498, 500, 22);
  // nose + mustache + mouth
  s += ellipse(408, 530, 32, 24);
  s += ellipse(408, 580, 26, 16);
  s += union([ue(350, 545, 60, 24, -15), ue(466, 545, 60, 24, 15)]);
  s += ellipse(408, 530, 32, 24);
  s += star(120, 200, 28) + star(700, 180, 32) + snowflake(110, 820, 32) + snowflake(700, 860, 30) + star(680, 760, 20) + star(140, 700, 22);
  return s;
};

pages.reindeer = () => {
  let s = '';
  // body
  s += path('M312,690 C240,780 220,880 216,960 L600,960 C596,880 576,780 504,690 Z');
  s += rect(250, 850, 316, 44, 12);
  s += circle(408, 912, 26) + dot(408, 926, 6);
  // antlers
  const antler = (m) => union([
    ul(m(340), 400, m(300), 250, 26), ul(m(316), 320, m(240), 290, 22), ul(m(306), 270, m(286), 190, 22), ul(m(300), 250, m(350), 200, 22),
  ]);
  s += antler((x) => x) + antler((x) => 816 - x);
  // ears
  s += ellipse(276, 440, 28, 58, 35) + ellipse(540, 440, 28, 58, -35);
  // head
  s += ellipse(408, 560, 130, 150);
  // eyes
  s += circle(352, 520, 20) + dot(356, 524, 8) + circle(464, 520, 20) + dot(468, 524, 8);
  // muzzle + nose + mouth
  s += ellipse(408, 665, 92, 66);
  s += circle(408, 650, 38);
  s += open('M368,700 Q408,725 448,700', 4);
  s += star(130, 260, 30) + star(690, 230, 36) + snowflake(120, 600, 30) + snowflake(700, 620, 30) + star(160, 820, 22) + star(660, 800, 24);
  return s;
};

pages.gingerbread = () => {
  let s = '';
  s += union([uc(408, 300, 96), ur(326, 370, 164, 220, 70), ul(360, 420, 236, 500, 74), ul(456, 420, 580, 500, 74), ul(372, 560, 330, 740, 78), ul(444, 560, 486, 740, 78)]);
  // icing
  s += open('M236,470 Q250,455 264,470 Q278,485 292,470', 4) + open('M524,470 Q538,455 552,470 Q566,485 580,470', 4);
  s += open('M300,710 Q318,695 336,710 Q354,725 372,710', 4) + open('M444,710 Q462,695 480,710 Q498,725 516,710', 4);
  s += open('M330,224 Q350,206 370,224 Q390,242 410,224 Q430,206 450,224 Q470,242 490,224', 4);
  // face
  s += dot(378, 290, 10) + dot(438, 290, 10) + open('M370,330 Q408,362 446,330', 5);
  // buttons + bow
  s += circle(408, 450, 14) + circle(408, 500, 14) + circle(408, 550, 14);
  s += path('M408,400 L360,378 L360,422 Z') + path('M408,400 L456,378 L456,422 Z') + circle(408, 400, 10);
  // treats around
  s += icon('candy', 150, 760, 1.6) + icon('candy', 666, 760, 1.6);
  s += icon('heart', 130, 240, 0.8) + icon('heart', 690, 240, 0.8);
  s += circle(160, 920, 36) + circle(650, 920, 36) + open('M140,920 Q160,900 180,920', 3) + open('M630,920 Q650,900 670,920', 3);
  s += ground(970);
  return s;
};

pages.stocking = () => {
  let s = '<g transform="translate(20 70) scale(0.95)">';
  // things poking out (drawn first so the cuff overlaps)
  s += icon('candy', 330, 180, 1.4);
  s += rect(400, 150, 110, 90, 6) + rect(392, 136, 126, 24, 6) + rect(446, 136, 20, 104) + ellipse(440, 124, 18, 10, -20) + ellipse(470, 124, 18, 10, 20);
  s += icon('bell', 540, 190, 1.0);
  // stocking body
  s += path('M290,270 L290,640 C290,720 220,730 170,790 C110,870 160,935 250,935 L560,935 C620,935 605,860 585,800 L556,640 L556,270 Z');
  // decorations
  s += open('M290,340 L556,340', 4) + open('M290,520 L556,520', 4);
  for (const [x, y] of [[340, 430], [423, 430], [506, 430]]) s += star(x, y, 30);
  s += open('M300,600 L330,580 L360,600 L390,580 L420,600 L450,580 L480,600 L510,580 L540,600', 4);
  s += icon('heart', 300, 850, 0.5) + icon('heart', 380, 870, 0.5) + icon('heart', 460, 870, 0.5) + icon('heart', 540, 850, 0.5);
  // cuff
  s += rect(258, 230, 330, 92, 20);
  s += text(423, 290, 'Name: ____________', 26);
  // hook
  s += open('M258,250 Q210,250 200,210 Q198,180 230,170', 6);
  s += snowflake(110, 400, 30) + snowflake(700, 440, 32) + snowflake(120, 700, 26) + snowflake(690, 700, 28);
  return s + '</g>';
};

function gift(x, y, w, h, pattern) {
  let s = rect(x, y, w, h, 8);
  if (pattern === 'dots') for (let i = x + 30; i < x + w - 20; i += 44) for (let j = y + 40; j < y + h - 15; j += 44) s += circle(i, j, 9, 'stroke-width="3"');
  if (pattern === 'stripes') for (let i = y + 36; i < y + h - 10; i += 34) s += open(`M${x},${i} L${x + w},${i}`, 3);
  if (pattern === 'stars') for (let i = x + 36; i < x + w - 20; i += 56) for (let j = y + 46; j < y + h - 20; j += 56) s += star(i, j, 14);
  s += rect(x - 10, y - 10, w + 20, 34, 8);
  s += rect(x + w / 2 - 16, y - 10, 32, h + 10);
  s += ellipse(x + w / 2 - 36, y - 30, 34, 18, -20) + ellipse(x + w / 2 + 36, y - 30, 34, 18, 20) + circle(x + w / 2, y - 26, 12);
  s += open(`M${x + w / 2 - 10},${y - 14} L${x + w / 2 - 30},${y + 10}`, 4) + open(`M${x + w / 2 + 10},${y - 14} L${x + w / 2 + 30},${y + 10}`, 4);
  return s;
}

pages.gifts = () => {
  let s = '';
  s += gift(130, 620, 280, 250, 'dots');
  s += gift(470, 700, 220, 170, 'stripes');
  s += gift(230, 330, 230, 200, 'stars');
  s += gift(530, 470, 160, 140, 'dots');
  // tag
  s += path('M560,330 L660,330 L690,360 L660,390 L560,390 Z') + circle(672, 360, 6) + text(610, 368, 'To:', 20);
  s += ground(920);
  s += star(110, 200, 36) + star(700, 170, 28) + star(150, 480, 22) + snowflake(120, 540, 26) + snowflake(740, 300, 30);
  return s;
};

pages.ornaments = () => {
  let s = '<g transform="translate(28 75) scale(0.93)">';
  // branch across top
  s += open('M40,150 Q408,110 776,150', 8);
  for (let x = 90; x < 780; x += 60) s += open(`M${x},${145 - (x - 408) ** 2 / 4500} l-14,30 M${x},${145 - (x - 408) ** 2 / 4500} l14,30`, 4);
  const hang = (x, y) => open(`M${x},${145 - (x - 408) ** 2 / 4500} L${x},${y}`, 4);
  // round bauble
  s += hang(170, 380) + rect(152, 380, 36, 30, 6) + circle(170, 500, 100);
  s += open('M80,480 Q170,540 260,480', 4) + open('M80,520 Q170,580 260,520', 4) + star(170, 450, 20);
  // teardrop
  s += hang(408, 330) + rect(390, 330, 36, 30, 6) + path('M408,360 C340,440 300,520 318,600 C336,680 480,680 498,600 C516,520 476,440 408,360 Z');
  s += open('M330,560 L350,540 L370,560 L390,540 L410,560 L430,540 L450,560 L470,540 L488,560', 4);
  s += circle(408, 470, 16) + circle(360, 630, 12) + circle(456, 630, 12);
  // tall onion
  s += hang(640, 400) + rect(622, 400, 36, 30, 6) + path('M640,430 C560,470 540,560 580,620 C600,650 600,690 640,720 C680,690 680,650 700,620 C740,560 720,470 640,430 Z');
  s += open('M570,560 L710,560', 4) + open('M585,600 L695,600', 4) + star(640, 510, 22) + circle(640, 660, 14);
  // candy cane hooked on branch
  s += hang(290, 200) + icon('candy', 290, 290, 2.0);
  // little bauble bottom
  s += rect(150, 760, 30, 24, 5) + circle(165, 850, 66) + open('M110,840 Q165,880 220,840', 4);
  s += rect(625, 790, 30, 24, 5) + circle(640, 870, 60) + star(640, 870, 24);
  s += snowflake(408, 820, 40) + snowflake(300, 900, 26) + snowflake(520, 920, 28);
  return s + '</g>';
};

pages.penguin = () => {
  let s = '';
  // hat first parts behind head
  s += '<g transform="translate(0 32)">' + path('M300,300 C320,180 400,120 500,150 C560,170 610,200 640,260 L616,290 C580,240 540,220 500,210 C420,200 360,250 340,310 Z');
  s += circle(644, 270, 34) + '</g>';
  // body
  s += ellipse(408, 600, 180, 240);
  // wings
  s += ellipse(236, 620, 42, 130, 18) + ellipse(580, 620, 42, 130, -18);
  // belly
  s += ellipse(408, 650, 118, 170);
  // face patch
  s += path('M300,440 C320,360 496,360 516,440 C500,490 316,490 300,440 Z');
  s += circle(366, 430, 22) + dot(370, 434, 9) + circle(450, 430, 22) + dot(454, 434, 9);
  s += poly([[378, 470], [438, 470], [408, 505]]);
  // hat brim over head
  s += rect(290, 314, 272, 50, 25);
  // scarf
  s += path('M262,510 Q408,580 554,510 Q560,560 408,600 Q256,560 262,510 Z');
  s += path('M480,560 L560,690 L610,660 L540,540 Z') + open('M562,690 L572,724 M588,676 L598,710', 4);
  // feet
  s += path('M300,830 C260,830 240,880 280,890 L370,890 L370,830 Z') + path('M516,830 C556,830 576,880 536,890 L446,890 L446,830 Z');
  s += ground(930);
  for (const [x, y, r] of [[110, 200, 30], [720, 440, 30], [100, 480, 26], [730, 620, 28], [120, 760, 30], [700, 820, 26]]) s += snowflake(x, y, r);
  return s;
};

pages.wreath = () => {
  let s = '';
  const cx = 408, cy = 520, R = 190;
  const leaves = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    leaves.push(ue(cx + R * Math.cos(a), cy + R * Math.sin(a), 80, 58, (a * 180) / Math.PI + 90));
  }
  s += union(leaves);
  // small leaf outlines for texture
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const deg = (a * 180) / Math.PI;
    for (const off of [-30, 30]) {
      const x = cx + (R + off) * Math.cos(a), y = cy + (R + off) * Math.sin(a);
      s += ellipse(x, y, 30, 14, deg + (off < 0 ? 60 : 120), 'stroke-width="3"');
      s += open(`M${x - 22 * Math.cos(a + (off < 0 ? 1.05 : 2.1))},${y - 22 * Math.sin(a + (off < 0 ? 1.05 : 2.1))} L${x + 22 * Math.cos(a + (off < 0 ? 1.05 : 2.1))},${y + 22 * Math.sin(a + (off < 0 ? 1.05 : 2.1))}`, 2);
    }
  }
  // berries
  for (const k of [1, 4, 7, 10, 13, 16]) {
    const a = (k / 20) * Math.PI * 2;
    const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
    s += circle(x - 14, y - 10, 13) + circle(x + 14, y - 10, 13) + circle(x, y + 12, 13);
  }
  // bow at bottom
  const by = cy + R + 10;
  s += path(`M${cx},${by} C${cx - 40},${by - 70} ${cx - 150},${by - 60} ${cx - 130},${by + 10} C${cx - 110},${by + 70} ${cx - 30},${by + 40} ${cx},${by} Z`);
  s += path(`M${cx},${by} C${cx + 40},${by - 70} ${cx + 150},${by - 60} ${cx + 130},${by + 10} C${cx + 110},${by + 70} ${cx + 30},${by + 40} ${cx},${by} Z`);
  s += path(`M${cx - 20},${by + 20} L${cx - 70},${by + 150} L${cx - 20},${by + 130} Z`) + path(`M${cx + 20},${by + 20} L${cx + 70},${by + 150} L${cx + 20},${by + 130} Z`);
  s += circle(cx, by, 24);
  // hanging ribbon
  s += open(`M${cx},${cy - R - 50} L${cx},${212}`, 5) + path(`M${cx - 50},212 L${cx + 50},212 L${cx + 30},172 L${cx - 30},172 Z`);
  s += star(120, 220, 30) + star(700, 200, 26) + snowflake(110, 880, 30) + snowflake(700, 900, 32);
  return s;
};

pages.bell = () => {
  let s = '';
  // bow on top
  s += ellipse(330, 200, 80, 44, -20) + ellipse(486, 200, 80, 44, 20) + circle(408, 210, 26);
  s += path('M380,230 L300,330 L340,350 L400,236 Z') + path('M436,230 L516,330 L476,350 L416,236 Z');
  // bells
  const bell = (cx, cy, sc) => `<g transform="translate(${cx} ${cy}) scale(${sc})">` +
    path('M0,-160 C90,-160 120,-80 120,40 L150,90 L-150,90 L-120,40 C-120,-80 -90,-160 0,-160 Z') +
    open('M-120,30 L120,30', 4) + open('M-100,-40 L100,-40', 4) + circle(0, 115, 34) + rect(-18, -190, 36, 36, 10) + '</g>';
  s += bell(300, 560, 1.15) + bell(530, 640, 1.0);
  s += star(300, 470, 24) + star(530, 560, 20);
  // holly
  const leaf = (cx, cy, rot) => `<g transform="translate(${cx} ${cy}) rotate(${rot})">` + path('M0,-70 C15,-60 25,-45 40,-45 C30,-30 45,-15 55,-5 C40,0 40,20 40,30 C25,25 10,35 0,50 C-10,35 -25,25 -40,30 C-40,20 -40,0 -55,-5 C-45,-15 -30,-30 -40,-45 C-25,-45 -15,-60 0,-70 Z') + open('M0,-58 L0,38', 3) + '</g>';
  s += leaf(170, 340, -30) + leaf(646, 320, 30) + circle(230, 300, 16) + circle(255, 330, 16) + circle(590, 290, 16) + circle(565, 320, 16);
  s += leaf(170, 880, 20) + leaf(646, 900, -20);
  s += snowflake(120, 600, 32) + snowflake(700, 480, 30);
  return s;
};

pages.gingerbreadHouse = () => {
  let s = '';
  // house body
  s += rect(190, 520, 436, 360, 10);
  // chimney with smoke
  s += rect(540, 300, 60, 120, 6) + open('M570,280 Q590,250 570,220 Q550,190 570,160', 4);
  // roof
  s += path('M150,540 L408,220 L666,540 Z');
  // scalloped roof edge
  let d = 'M150,540';
  for (let x = 150; x < 666; x += 43) d += ` Q${x + 21.5},${575} ${x + 43},540`;
  s += open(d, 5);
  // door
  s += path('M348,880 L348,720 C348,660 468,660 468,720 L468,880 Z') + circle(448, 790, 8);
  // windows
  s += rect(230, 600, 90, 90, 8) + open('M275,600 L275,690 M230,645 L320,645', 4);
  s += rect(496, 600, 90, 90, 8) + open('M541,600 L541,690 M496,645 L586,645', 4);
  // candy accents
  s += circle(408, 420, 30) + open('M388,420 Q408,400 428,420', 3);
  s += icon('candy', 150, 760, 1.5) + icon('candy', 666, 760, 1.5);
  for (const x of [220, 300, 520, 600]) s += circle(x, 850, 22) + circle(x, 850, 10, 'stroke-width="3"');
  s += ground(940);
  s += snowflake(110, 300, 30) + snowflake(700, 250, 26) + star(408, 190, 30);
  return s;
};

// Half-page scenes used by activities
module.exports = { pages, tier, ground, gift };
