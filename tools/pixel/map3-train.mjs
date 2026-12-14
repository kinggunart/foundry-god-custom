// 야외 훈련장 소품(손으로 찍은 1배 도트): 허수아비(맞은 프레임 포함)·과녁·무기대·벤치·물통·훈련장 팻말.
// 광산 묶음(mine_props)과 같은 규칙: 1배 픽셀, 1px 짙은 갈색 외곽선, 면마다 2~3단 명암. 보라 없음.
// 앵커 [ax, ay] = 원점 칸 마름모의 위 꼭짓점이 놓이는 PNG 픽셀(칸 가운데 = 위 꼭짓점 + (0, 16)).
import { Canvas, grid, hex } from './px.mjs';
import { box, ramp, outline } from './iso.mjs';

const LINE = '#2b1d12';
const PAL = {
  o: LINE,
  B: '#dcc290', b: '#bfa06c', d: '#94784a', k: '#3e2a18',
  S: '#f3dc8c', s: '#d9b65a', t: '#a8843a',
  r: '#6e5030', R: '#9a7646',
  w: '#8a5a30', W: '#5e3c20', h: '#b07a42',
  X: '#c8463a', x: '#8e2f27',
  G: '#7a6244', g: '#5a4632'
};

// ── 허수아비: 자루 머리(X 눈)·짚 팔·자루 몸통·밧줄 허리·짚 치마·말뚝·흙 둔덕 (24×42) ──
const DUMMY_ROWS = [
  '.........oooooo.........',
  '.......ooBBBBBBoo.......',
  '......oBBBBBBBbbbo......',
  '......oBkBkBBkBkbo......',
  '......oBBkBBBBkbbo......',
  '......oBkBkBBkBkbo......',
  '......oBBBBBBBBbbo......',
  '......oBBBkkkkBbbo......',
  '......odBBBBBBbddo......',
  '.......odbbbbbbdo.......',
  '.........orRRro.........',
  '.S...odBBBBBBBBbbdo...S.',
  'Ssooo.oBBBBBBBBBbdo.oooS',
  'stwhwooBBBBBBBBBbdoowhwt',
  't.oooooBBBBBBBBbbdooooo.',
  '.....odBBBBBBBBbbdo.....',
  '.....odBBBBBBBBbbdo.....',
  '.....odBBBBBBBbbbdo.....',
  '.....odBBBBBBBbbddo.....',
  '.....orRrRrRrRrRrro.....',
  '.....odBBBBBBBbbddo.....',
  '.....oddBBBBBbbbddo.....',
  '.....oSsStSSsStSsSo.....',
  '.....osStsSsStsStso.....',
  '.....t.st.oWho.ts.t.....',
  '.....t..t.oWwo.t..t.....',
  '..........oWho..........',
  '..........oWwo..........',
  '..........oWho..........',
  '..........oWwo..........',
  '..........oWho..........',
  '..........oWwo..........',
  '..........oWho..........',
  '..........oWwo..........',
  '..........oWho..........',
  '..........oWwo..........',
  '..........oWho..........',
  '........ooGWhGoo........',
  '......ooGGGgGGGGoo......',
  '.....oGGgGGGGGgGGgo.....',
  '.....ogGGGgGGGGGggo.....',
  '......oooooooooooo......'
];
const BASE_ROW = 36; // 이 줄부터 아래(말뚝 밑동·둔덕)는 맞아도 안 움직인다
// 가슴에 빨간 표적 천(변형 b)
const PATCH = [[15, 9, 'xxxxxx'], [16, 9, 'xXXXXx'], [17, 9, 'xXBBXx'], [18, 9, 'xxxxxx']];
function dummyRows(variant) {
  const rows = DUMMY_ROWS.map((r) => [...r]);
  if (variant === 'b') for (const [y, x, s] of PATCH) for (let i = 0; i < s.length; i++) rows[y][x + i] = s[i];
  return rows.map((r) => r.join(''));
}
// 맞은 프레임: 밑동 위를 맞은 반대쪽으로 기울이고(줄마다 밀기), 짚 부스러기를 흩뿌린다
function dummyHit(rows, dir) {
  const W = rows[0].length, out = rows.map(() => Array(W).fill('.'));
  for (let y = 0; y < rows.length; y++) {
    const dx = y >= BASE_ROW ? 0 : Math.round((BASE_ROW - y) * 0.16) * dir;
    for (let x = 0; x < W; x++) { const c = rows[y][x]; if (c !== '.' && x + dx >= 0 && x + dx < W) out[y][x + dx] = c; }
  }
  const bits = dir > 0 ? [[2, 9, 'S'], [4, 15, 's'], [1, 20, 'S'], [3, 25, 't']] : [[21, 9, 'S'], [19, 15, 's'], [22, 20, 'S'], [20, 25, 't']];
  for (const [x, y, c] of bits) if (out[y][x] === '.') out[y][x] = c;
  return out.map((r) => r.join(''));
}

// ── 과녁: 짚 원판(크림·빨강·금 고리)을 세 다리 이젤에 (26×35) ──
function target() {
  const cv = new Canvas(26, 35);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  const line = (x0, y0, x1, y1, c, c2) => { // 2px 굵기 다리
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); put(x, y, c); put(x + 1, y, c2); }
  };
  line(13, 20, 13, 29, PAL.W, PAL.W); // 뒤 다리
  line(8, 18, 4, 32, PAL.w, PAL.h); line(18, 18, 21, 32, PAL.w, PAL.W); // 앞 다리
  const cx = 12.5, cy = 11.5;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) {
    const d = Math.hypot(x - cx, (y - cy) * 1.05);
    if (d > 10.6) continue;
    let c;
    if (d > 9) c = (x + y * 3) % 5 === 0 ? PAL.t : (x - y) % 3 === 0 ? PAL.S : PAL.s; // 짚 테두리
    else if (d > 7.2) c = '#efe6d2';
    else if (d > 5.4) c = d > 6.7 ? PAL.x : PAL.X;
    else if (d > 3.4) c = '#efe6d2';
    else if (d > 1.8) c = PAL.X;
    else c = '#f2c84a';
    if (d > 9 && y > cy + 4) c = PAL.t; // 아래쪽 그늘
    put(x, y, c);
  }
  // 꽂힌 화살 둘(깃털 크림·빨강)
  for (const [x, y] of [[16, 7], [17, 6], [18, 5]]) put(x, y, '#6a4a2a');
  put(19, 4, '#efe6d2'); put(19, 3, PAL.X); put(20, 4, PAL.X);
  for (const [x, y] of [[8, 14], [7, 15], [6, 16]]) put(x, y, '#6a4a2a');
  put(5, 17, '#efe6d2'); put(4, 17, PAL.X); put(5, 18, PAL.X);
  // 이젤 가로대
  for (let x = 6; x <= 19; x++) { put(x, 21, PAL.w); put(x, 22, PAL.W); }
  outline(cv, LINE);
  return cv;
}

// ── 무기대: X축으로 놓인 나무 틀 + 목검 셋·창 하나·둥근 방패 (34×40) ──
function weaponRack() {
  const cv = new Canvas(34, 40);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  const rail = (y0) => { for (let x = 3; x <= 30; x++) { const y = y0 + Math.floor((x - 3) / 2); put(x, y, PAL.h); put(x, y + 1, PAL.w); put(x, y + 2, PAL.W); } };
  const post = (x, y0, y1) => { for (let y = y0; y <= y1; y++) { put(x, y, PAL.w); put(x + 1, y, PAL.W); } };
  post(3, 8, 28); post(29, 20, 38);
  rail(26); // 아래 가로대(뒤)
  // 무기: x 위치, 꼭대기 y, 종류
  const sword = (x, top, base) => {
    for (let y = top; y <= base; y++) { put(x, y, y === top ? '#d8c39a' : '#c9ad7e'); put(x + 1, y, '#a88a5c'); }
    for (let i = -2; i <= 3; i++) put(x + i, top + 8, PAL.W); // 코등이
    for (let y = top + 9; y <= top + 12; y++) { put(x, y, '#5a3a24'); put(x + 1, y, '#41291a'); } // 손잡이
  };
  sword(8, 4, 30); sword(14, 7, 33); sword(20, 10, 35);
  for (let y = 0; y <= 36; y++) { put(25, y, y < 4 ? '#b8bec6' : PAL.w); put(26, y, y < 4 ? '#7e8690' : PAL.W); } // 창
  put(25, 4, '#3e2a18'); put(26, 4, '#3e2a18');
  rail(10); // 위 가로대(앞) — 무기를 받친다
  // 둥근 나무 방패(앞에 기대 놓음)
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const d = Math.hypot(x - 5.5, y - 5.5); if (d > 5.8) continue;
    put(1 + x, 26 + y, d > 4.6 ? '#7e8690' : d < 1.6 ? '#c9ced4' : (x + y) % 4 === 0 ? PAL.W : x < 6 ? PAL.h : PAL.w);
  }
  outline(cv, LINE);
  return cv;
}

// ── 벤치: X축 2칸 통나무 판자 벤치 (box로 각을 맞춤) ──
function bench() {
  const cv = new Canvas(92, 60), ox = 26, oy = 14;
  const WOOD = { top: '#b88450', hi: '#d29c62', left: '#8a5a30', right: '#6b4426', lip: '#9a6838', lipR: '#7a4e2c', edge: '#c08a52' };
  const LEG = { top: '#6b4426', hi: '#7a4e2c', left: '#5e3c20', right: '#4a2e18' };
  const grain = (face, a, c) => (face === 'top' && a % 7 === 3 ? '#a07040' : null);
  for (const x0 of [3, 25]) box(cv, ox, oy, { x0, x1: x0 + 3, y0: 5, y1: 11, z0: 0, z1: 8 }, ramp(LEG, { lip: false }));
  box(cv, ox, oy, { x0: 1, x1: 31, y0: 4, y1: 12, z0: 8, z1: 11 }, ramp(WOOD, { tex: grain }));
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}

// ── 물통: 나무 통 + 쇠테 + 물(밝은 청록) + 국자 (22×29) ──
const BARREL_ROWS = [
  '..............oo......',
  '.............oRo......',
  '............oRo.......',
  '.....oooooooRoooo.....',
  '...ooMmmmmmRmmmMoo....',
  '..oMcCCCcCRcCCCcmMo...',
  '..omCCQCCCRCCQCCCmo...',
  '..oMcCCCCCrCCCCcmMo...',
  '..ohooMmmmmmmmMoowo...',
  '..ohwwoooooooooWwwo...',
  '..ohhwwwwwwwwwwWwWo...',
  '..ohhwwwwwwwwwWWwWo...',
  '..oIIiiiiiiiiiiiIIo...',
  '..oIiiiiiiiiiiiiiIo...',
  '..ohhwwwwwwwwwwWwWo...',
  '..ohhwwwwwwwwwwWWWo...',
  '..ohwwwwwwwwwwwWwWo...',
  '..ohhwwwwwwwwwWWwWo...',
  '..ohhwwwwwwwwwwWWWo...',
  '..oIIiiiiiiiiiiiIIo...',
  '..oIiiiiiiiiiiiiiIo...',
  '..ohhwwwwwwwwwwWwWo...',
  '..ohwwwwwwwwwwwWWWo...',
  '...ohwwwwwwwwwwWWo....',
  '....oooooooooooo......'
];
const BARREL_PAL = { ...PAL, M: '#5e3c20', m: '#4a2e18', c: '#3f8fb4', C: '#5cb3d6', Q: '#cfeef8', I: '#8a9098', i: '#62686f' };

// ── 훈련장 팻말: 나무 판 + 지진 글씨 '훈련장' + 두 말뚝 (34×26) ──
// 글자(8×9): 훈 · 련 · 장
const GLYPH = {
  hun: ['...#....', '.#####..', '..###...', '..#.#...', '..###...', '#######.', '...#....', '#.......', '#######.'],
  ryeon: ['####..#.', '...#.##.', '####..#.', '#....##.', '####..#.', '......#.', '#.......', '#.......', '#######.'],
  dae: ['####.#.#', '#....#.#', '#....#.#', '#....###', '#....#.#', '#....#.#', '####.#.#', '.....#.#', '.....#.#'],
  jang: ['#####.#.', '..#...#.', '.#.#..##', '#...#.#.', '......#.', '..####..', '.#....#.', '.#....#.', '..####..']
};
function signBoard() {
  const W = 34, Hh = 26, cv = new Canvas(W, Hh);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  for (const px of [6, 26]) for (let y = 12; y < Hh - 1; y++) { put(px, y, PAL.w); put(px + 1, y, PAL.W); } // 말뚝
  for (let y = 1; y <= 13; y++) for (let x = 1; x < W - 1; x++) put(x, y, y === 1 ? '#d29c62' : y === 13 ? '#8a5a30' : (y === 7 && x % 9 === 4) ? '#a87444' : '#c08a52');
  let x0 = 4;
  for (const k of ['hun', 'ryeon', 'jang']) {
    GLYPH[k].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') put(x0 + i, 3 + j, '#3a2414'); }));
    x0 += 9;
  }
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, 12], [W - 3, 12]]) put(x, y, '#7e8690'); // 못
  outline(cv, LINE);
  return cv;
}

// ── 대련실 점수판: 나무 판(글씨 '대련') + 홍·청 점수 칸 둘(숫자 0) + 두 기둥 (40×42) ──
const DIGIT0 = ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'];
function scoreBoard() {
  const W = 40, Hh = 42, cv = new Canvas(W, Hh);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  for (const px of [5, 33]) for (let y = 28; y < Hh - 1; y++) { put(px, y, PAL.w); put(px + 1, y, PAL.W); } // 기둥
  for (let y = 1; y <= 29; y++) for (let x = 1; x < W - 1; x++) put(x, y, y === 1 ? '#d29c62' : y === 29 ? '#7a4e2a' : y === 13 ? '#8a5a30' : (y % 6 === 4 && x % 11 === 6) ? '#a87444' : '#c08a52');
  let x0 = 11;
  for (const k of ['dae', 'ryeon']) { GLYPH[k].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') put(x0 + i, 3 + j, '#3a2414'); })); x0 += 10; }
  const panel = (px, stripe, stripeD) => {
    for (let y = 15; y <= 27; y++) for (let x = px; x < px + 13; x++) put(x, y, y <= 16 ? (y === 15 ? stripe : stripeD) : (x === px || x === px + 12 || y === 27) ? '#1f272b' : '#2e3a40');
    DIGIT0.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') put(px + 4 + i, 18 + j, '#f1e6c8'); }));
  };
  panel(4, '#d65a48', '#a83c30'); panel(23, '#5a9ad0', '#3a6f9e');
  put(19, 20, '#f1e6c8'); put(19, 23, '#f1e6c8'); put(20, 20, '#cfc2a0'); put(20, 23, '#cfc2a0'); // 쌍점
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, 28], [W - 3, 28]]) put(x, y, '#7e8690'); // 못
  outline(cv, LINE);
  return cv;
}

const S = (cv, ax, ay, fx = 1, fy = 1, blocking = true) => ({ cv, ax, ay, fx, fy, blocking, layer: 'static', glows: [] });
export function trainSprites() {
  const out = {};
  for (const v of ['a', 'b']) {
    const rows = dummyRows(v);
    out['dummy_' + v] = S(grid(rows, PAL), 12, 23);
    out['dummy_' + v + '_hitR'] = S(grid(dummyHit(rows, 1), PAL), 12, 23);
    out['dummy_' + v + '_hitL'] = S(grid(dummyHit(rows, -1), PAL), 12, 23);
  }
  out.target = S(target(), 13, 16);
  out.weapon_rack = S(weaponRack(), 16, 17);
  const b = bench(); out.bench_x = S(b.cv, b.ax, b.ay, 2, 1);
  out.water_barrel = S(grid(BARREL_ROWS, BARREL_PAL), 10, 6);
  out.train_sign = S(signBoard(), 17, 8);
  out.scoreboard = S(scoreBoard(), 20, 22);
  return out;
}
