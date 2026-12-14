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

// ── 허수아비: 통통한 자루 머리·몸통(점 눈·볼터치·웃는 입)·뭉툭한 짚 팔·밧줄 허리·말뚝·통나무 받침 (44×54) ──
// 부위별로 손으로 찍은 격자를 정수 칸에 겹쳐 그린다. 맞은 프레임은 부위를 통째로 밀고(말뚝은 꺾임)
// 머리·몸통을 한 줄씩 눌러 찌그러뜨린다. 받침은 고정이라 바닥 닿는 점이 흔들리지 않는다.
const DUMMY_W = 44, DUMMY_H = 54, DUMMY_AX = 22, DUMMY_AY = 34;
const DPAL = { ...PAL, L: '#ecd9a8', q: '#fff6e0', e: LINE, p: '#e8927c', H: '#d6a466' };
const DPAL_B = { ...DPAL, B: '#f2e8d0', b: '#dacdaa', d: '#b09f7c', L: '#fffaee' }; // 솜 넣은 무명천
const D_HEAD = [
  '......oooooo......',
  '....ooLLBBBBoo....',
  '...oLLBBBBBBBBo...',
  '..oLBBBBBBBBBBbo..',
  '.oLBBBBBBBBBBBBbo.',
  '.oLBBBBBBBBBBBBbo.',
  'oLBBBBBBBBBBBBBbbo',
  'oBBBBBBBBBBBBBBbbo',
  'oBBBBBBBBBBBBBBbbo',
  'oBBBBBBBBBBBBBBbbo',
  'odBBBBBBBBBBBBbbdo',
  '.odBBBBBBBBBBbbdo.',
  '..oddBBBBBBbbddo..',
  '...ooddddddddoo...',
  '.....oooooooo.....'
];
const D_FACE = [[4, 7, 'q'], [5, 7, 'e'], [4, 8, 'e'], [5, 8, 'e'], [4, 9, 'e'], [5, 9, 'e'],
  [12, 7, 'q'], [13, 7, 'e'], [12, 8, 'e'], [13, 8, 'e'], [12, 9, 'e'], [13, 9, 'e'],
  [2, 10, 'p'], [3, 10, 'p'], [14, 10, 'p'], [15, 10, 'p'], [7, 10, 'e'], [10, 10, 'e'], [8, 11, 'e'], [9, 11, 'e']];
// 맞은 얼굴(머리 여섯째 줄을 뺀 눌린 머리 좌표): 질끈 감은 눈(> <)·동그랗게 벌린 입
const D_FACE_HIT = [[4, 6, 'e'], [5, 7, 'e'], [4, 8, 'e'], [13, 6, 'e'], [12, 7, 'e'], [13, 8, 'e'],
  [2, 9, 'p'], [3, 9, 'p'], [14, 9, 'p'], [15, 9, 'p'], [8, 9, 'e'], [9, 9, 'e'], [8, 10, 'x'], [9, 10, 'x'], [8, 11, 'e'], [9, 11, 'e']];
const D_TUFT = [ // a: 머리 꼭대기를 묶은 짚 다발(마지막 줄은 머리 윗선 위 노끈)
  '.....S..SS..S.....',
  '......tSSSSs......',
  '.......sSSt.......',
  '.......rRRr.......'
];
const D_TAILS = [ // b: 머리띠 매듭과 꼬리 둘(머리 오른쪽)
  '.ooo....',
  'oXXXoo..',
  'oxxoXXo.',
  '.oo.oxXo',
  '.oXo.oxo',
  '.oxo..o.',
  '..o.....'
];
const D_BODY = [
  '........oooooooooo........',
  '.....oooLLBBBBBBbbooo.....',
  '...ooLLBBBBBBBBBBBbbboo...',
  '..oLLBBBBBBBBBBBBBBBbbbo..',
  '.oLBBBBBBBBBBBBBBBBBBbbbo.',
  '.oLBBBBBBBBBBBBBBBBBBbbbo.',
  'oLBBBBBBBBBBBBBBBBBBBBbbbo',
  'oLBBBBBBBBBBBBBBBBBBBBbbbo',
  'oBBBBBBBBBBBBBBBBBBBBBbbbo',
  'oRrRrRrRrRrRrRrRrRrRrRrRro',
  'orrrrrrrrrrrrrrrrrrrrrrrro',
  'oBBBBBBBBBBBBBBBBBBBBbbbdo',
  'odBBBBBBBBBBBBBBBBBBbbbddo',
  '.odBBBBBBBBBBBBBBBBbbbddo.',
  '..oddBBBBBBBBBBBBbbbdddo..',
  '...ooddBBBBBBBbbbddddoo...',
  '.....oooooooooooooooo.....'
];
const D_WEAVE = [[8, 5, 'b'], [14, 4, 'b'], [5, 8, 'b'], [11, 12, 'b'], [17, 13, 'b'], [7, 14, 'b']]; // 자루 올 몇 점
const D_HEART = [ // a: 배에 기운 하트 천 조각
  '.XX.XX.',
  'XqXXXXx',
  'XXXXXXx',
  '.XXXXx.',
  '..XXx..',
  '...x...'
];
const D_TARGET = [ // b: 가슴 표적
  '..xxxx..',
  '.xXXXXx.',
  'xXBBBBXx',
  'xXBXXBXx',
  'xXBBBBXx',
  '.xXXXXx.',
  '..xxxx..'
];
const D_STRAW_UNDER = [[7, 17, 'S'], [8, 17, 't'], [17, 17, 's'], [18, 17, 'S'], [6, 18, 't'], [8, 18, 's'], [18, 18, 't']];
const D_ARM_L = ['....oooo', '.S.oLBBB', 'tSsoBBBB', '.sSoBbbb', '..t.oooo'];
const D_ARM_R = ['oooo....', 'bbbbo.S.', 'bbbdosSt', 'bdddoSs.', 'oooo.t..'];
const D_POST = 'ohwwWo';
const D_DISC = [
  '......oooooooooo......',
  '...oooHHHHhhhhhhooo...',
  '..oHHHhhhhhhhhhhhhho..',
  '.oHhhhhhhhhhhhhhhhhho.',
  '.ohhhhhhhhhhhhhhhhhho.',
  '.oohhhhhhhhhhhhhhhhoo.',
  '.owooohhhhhhhhhhoooWo.',
  '..owwwooooooooooWWWo..',
  '...ooowwwwwWWWWWooo...',
  '......oooooooooo......'
];
function dummyCompose(variant, dir = 0) {
  const g = Array.from({ length: DUMMY_H }, () => Array(DUMMY_W).fill('.'));
  const put = (x, y, c) => { if (c !== '.' && x >= 0 && y >= 0 && x < DUMMY_W && y < DUMMY_H) g[y][x] = c; };
  const place = (rows, x0, y0) => rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) put(x0 + x, y0 + y, r[x]); });
  const dots = (list, x0, y0) => { for (const [x, y, c] of list) put(x0 + x, y0 + y, c); };
  const hit = dir !== 0, d = dir;
  const head = hit ? D_HEAD.filter((_, i) => i !== 5) : D_HEAD; // 맞으면 한 줄씩 눌림
  const body = hit ? D_BODY.filter((_, i) => i !== 6) : D_BODY;
  const bodyX = 9 + 2 * d, bodyY = 41 - (body.length - 1);
  const headX = 13 + 3 * d, headY = bodyY + 1 - (head.length - 1);
  place(D_DISC, 11, 44);
  for (let y = 40; y <= 47; y++) place([D_POST], 19 + (hit && y <= 44 ? d : 0), y); // 맞으면 위쪽이 꺾인다
  place(['oWWWWo'], 19, 48);
  place(D_ARM_L, 3 + 2 * d, hit ? 27 : 29); // 맞으면 팔이 번쩍
  place(D_ARM_R, 32 + 2 * d, hit ? 27 : 29);
  place(body, bodyX, bodyY);
  dots(D_WEAVE.map(([x, y, c]) => [x, hit && y > 6 ? y - 1 : y, c]), bodyX, bodyY);
  if (variant === 'a') place(hit ? D_HEART.filter((_, i) => i !== 2) : D_HEART, bodyX + 14, bodyY + 3);
  else place(hit ? D_TARGET.filter((_, i) => i !== 3) : D_TARGET, bodyX + 9, bodyY + 2);
  dots(D_STRAW_UNDER, bodyX, bodyY + (body.length - 17));
  place(head, headX, headY);
  if (variant === 'a') place(D_TUFT, headX, headY - 3);
  else { // 머리띠: 정해진 두 줄의 머리 안쪽만 칠한다
    const by = hit ? 3 : 4;
    for (const [row, c] of [[by, 'X'], [by + 1, 'x']]) for (let x = 0; x < head[row].length; x++) if ('LBbd'.includes(head[row][x])) put(headX + x, headY + row, c === 'X' && x >= 14 ? 'x' : c);
    place(D_TAILS, headX + 16, headY + by - 1);
  }
  dots(hit ? D_FACE_HIT : D_FACE, headX, headY);
  if (hit) { // 맞은 쪽으로 튀는 짚 부스러기
    const bits = [[6, 20, 'S'], [7, 21, 's'], [2, 26, 't'], [3, 25, 'S'], [4, 37, 'S'], [3, 38, 's'], [9, 14, 't'], [1, 31, 'S']];
    for (const [x, y, c] of bits) { const xx = d > 0 ? x : DUMMY_W - 1 - x; if (g[y][xx] === '.') g[y][xx] = c; }
  }
  return g.map((r) => r.join(''));
}
function dummyRows(variant) { return dummyCompose(variant, 0); }
function dummyHit(variant, dir) { return dummyCompose(variant, dir); }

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
function weaponRack(steel = false) { // steel: 대장간용(벼린 쇠칼·쇠 방패)
  const cv = new Canvas(34, 40);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  const rail = (y0) => { for (let x = 3; x <= 30; x++) { const y = y0 + Math.floor((x - 3) / 2); put(x, y, PAL.h); put(x, y + 1, PAL.w); put(x, y + 2, PAL.W); } };
  const post = (x, y0, y1) => { for (let y = y0; y <= y1; y++) { put(x, y, PAL.w); put(x + 1, y, PAL.W); } };
  post(3, 8, 28); post(29, 20, 38);
  rail(26); // 아래 가로대(뒤)
  // 무기: x 위치, 꼭대기 y, 종류
  const sword = (x, top, base) => {
    for (let y = top; y <= base; y++) { put(x, y, steel ? (y === top ? '#eef2f6' : FP.irH) : y === top ? '#d8c39a' : '#c9ad7e'); put(x + 1, y, steel ? FP.irL : '#a88a5c'); }
    for (let i = -2; i <= 3; i++) put(x + i, top + 8, steel ? FP.ir : PAL.W); // 코등이
    for (let y = top + 9; y <= top + 12; y++) { put(x, y, '#5a3a24'); put(x + 1, y, '#41291a'); } // 손잡이
  };
  sword(8, 4, 30); sword(14, 7, 33); sword(20, 10, 35);
  for (let y = 0; y <= 36; y++) { put(25, y, y < 4 ? '#b8bec6' : PAL.w); put(26, y, y < 4 ? '#7e8690' : PAL.W); } // 창
  put(25, 4, '#3e2a18'); put(26, 4, '#3e2a18');
  rail(10); // 위 가로대(앞) — 무기를 받친다
  // 둥근 나무 방패(앞에 기대 놓음)
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const d = Math.hypot(x - 5.5, y - 5.5); if (d > 5.8) continue;
    put(1 + x, 26 + y, d > 4.6 ? '#7e8690' : d < 1.6 ? '#c9ced4' : steel ? (x < 6 ? FP.irL : FP.ir) : (x + y) % 4 === 0 ? PAL.W : x < 6 ? PAL.h : PAL.w);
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

// ── 대련 점수판: 글씨 없는 나무 판 + 홍·청 점수 칸 둘(숫자 0) + 두 기둥 (40×30). 기울인 뒤 두께를 붙인다(scoreBoardIso) ──
const DIGIT0 = ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.']; // 기울인 판에서 9로 안 읽히게 빗금 없는 0
function scoreBoard() {
  const W = 40, Hh = 30, cv = new Canvas(W, Hh);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  for (const px of [5, 33]) for (let y = 16; y < Hh - 1; y++) { put(px, y, PAL.w); put(px + 1, y, PAL.W); } // 기둥
  for (let y = 1; y <= 17; y++) for (let x = 1; x < W - 1; x++) put(x, y, y === 1 ? '#d29c62' : y === 17 ? '#7a4e2a' : (y % 6 === 4 && x % 11 === 6) ? '#a87444' : '#c08a52');
  const panel = (px, stripe, stripeD) => {
    for (let y = 3; y <= 15; y++) for (let x = px; x < px + 13; x++) put(x, y, y <= 4 ? (y === 3 ? stripe : stripeD) : (x === px || x === px + 12 || y === 15) ? '#1f272b' : '#2e3a40');
    DIGIT0.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') put(px + 4 + i, 6 + j, '#f1e6c8'); }));
  };
  panel(4, '#d65a48', '#a83c30'); panel(23, '#5a9ad0', '#3a6f9e');
  put(19, 8, '#f1e6c8'); put(19, 11, '#f1e6c8'); put(20, 8, '#cfc2a0'); put(20, 11, '#cfc2a0'); // 쌍점
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, 16], [W - 3, 16]]) put(x, y, '#7e8690'); // 못
  outline(cv, LINE);
  return cv;
}
// 기울인 판 뒤로 두께(T칸 = 오른쪽 2T px, 위 T px)를 밀어 붙인다: 윗면은 밝게, 옆면은 어둡게, 마지막에 외곽선.
function scoreBoardIso(dir = 1, ax = 20, ay = 10, T = 2) {
  const r = isoShear(scoreBoard(), dir, ax, ay), F = r.cv;
  const out = new Canvas(F.w + 2 * T, F.h + T), sx = dir > 0 ? 1 : -1, bx = dir > 0 ? 0 : 2 * T;
  for (let k = T; k >= 1; k--) for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) if (F.get(x, y)[3]) out.set(bx + x + sx * 2 * k, T + y - k, hex('#6e4626'));
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) { const c = out.get(x, y); if (c[3] && !out.get(x, y - 1)[3]) out.set(x, y, hex('#d8a468')); }
  out.blit(F, bx, T);
  outline(out, LINE);
  return { cv: out, ax: r.ax + bx, ay: r.ay + T };
}

// ── 반측면(아이소 칸 방향) 판: 정면 그림을 칸 축 기울기(가로 2px당 1px)로 세로 밀기만 한다(늘이기·보간 없음).
// dir=+1: 판이 화면 오른쪽 아래로 뻗음(격자 X축, +Y를 봄) · dir=-1: 왼쪽 아래로 뻗음(격자 Y축, +X를 봄). 세로선(기둥)은 그대로 세로.
export function isoShear(cv, dir = 1, ax = 0, ay = 0) {
  const dy = (x) => (dir > 0 ? Math.floor(x / 2) : Math.floor((cv.w - 1 - x) / 2));
  const out = new Canvas(cv.w, cv.h + dy(dir > 0 ? cv.w - 1 : 0));
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) { const c = cv.get(x, y); if (c[3]) out.set(x, y + dy(x), c); }
  return { cv: out, ax, ay: ay + dy(ax), dy };
}
// ── 대장간 소품(2026-12-14, 훈련장 → 대장간): 벽돌 화덕(숯불 3프레임)·모루(달군 쇠)·숫돌(바퀴 2프레임)·담금질 통·쇠 무기대·석탄 더미 ──
// 같은 규칙: 1배 픽셀, 1px 짙은 갈색 외곽선(LINE), 면마다 2~3단 명암. 벽돌·쇠·숯 색은 아래 FP에서만 쓴다(보라 없음).
const FP = {
  br: '#a85e3c', brL: '#c47a50', brD: '#86462e', brDD: '#5a2e1e', mor: '#4a2c1e', soot: '#3a2a22',
  st: '#8a8274', stL: '#aaa294', stD: '#625b50',
  coal: '#2a2321', coalL: '#463a35', coalD: '#1c1716',
  emb: '#c8402a', hot: '#f07a32', hotL: '#ffb648', wht: '#fff0a8',
  ir: '#5c636c', irL: '#8e959e', irH: '#c9ced4', irD: '#3c4148'
};
// 벽돌 한 장 = 가로 8 · 세로 4(아래 줄 1px 줄눈), 줄마다 반 장 엇갈림. lit = 불빛 받는 쪽(밝은 벽돌 섞음)
function brickAt(a, c, lit, sootFrom = 1e9) {
  const row = c >> 2, off = row & 1 ? 4 : 0;
  if (c % 4 === 0 || (a + off) % 8 === 0) return c >= sootFrom ? FP.soot : FP.mor;
  if (c >= sootFrom) return ((a + off) >> 3) % 2 ? FP.brDD : FP.soot; // 굴뚝 꼭대기 그을음
  const n = (((a + off) >> 3) * 5 + row * 3) % 4;
  return [FP.br, lit ? FP.brL : FP.br, FP.brD, lit ? FP.brL : FP.br][n];
}
// 화덕(2×2칸): 벽돌 받침(높이 18) 위 앞쪽에 숯 바닥, 뒤 모서리에 벽돌 굴뚝, +X면(방 안쪽)에 둥근 불구멍. f = 숯불·불꽃 프레임(0~2)
function hearth(f = 0) {
  const cv = new Canvas(140, 150), ox = 70, oy = 80;
  const B = { x0: 1, x1: 31, y0: 1, y1: 31, z0: 0, z1: 18 };
  const C = { x0: 13, x1: 29, y0: 13, y1: 29 }; // 숯 바닥
  const mouthTop = (a) => 11 - (a === 11 || a === 22 ? 2 : a === 12 || a === 21 ? 1 : 0); // 불구멍 윗선(둥근 아치)
  const coal = (X, Y) => {
    if (X === C.x0 || Y === C.y0) return FP.stD; // 안쪽 그늘 턱
    const d = Math.hypot(X - 20.5, Y - 20.5), k = (X * 3 + Y * 5 + f * 4) % 9;
    if (d < 2.6) return k < 3 ? FP.wht : FP.hotL;
    if (d < 4.6) return k < 2 ? FP.hotL : k < 6 ? FP.hot : FP.emb;
    if (d < 6.4) return k < 2 ? FP.hot : k < 5 ? FP.emb : FP.coalL;
    return k === 0 ? FP.emb : k < 4 ? FP.coalL : FP.coal;
  };
  const fire = (a, c) => {
    const fl = (a * 7 + f * 3) % 5; // 불꽃 혀 높이(프레임마다 바뀜)
    if (c <= 2) return (a + f) % 3 === 0 ? FP.wht : FP.hotL; // 숯 바닥이 제일 뜨겁다
    if (c <= 3 + fl) return (a + c + f) % 4 === 0 ? FP.hotL : FP.hot;
    if (c <= 6 + fl) return FP.emb;
    return FP.brDD; // 안쪽 그을음
  };
  box(cv, ox, oy, B, (face, a, c) => {
    if (face === 'top') {
      if (a >= C.x0 && a < C.x1 && c >= C.y0 && c < C.y1) return coal(a, c);
      if (a === B.x1 - 1 || c === B.y1 - 1) return FP.stL;
      return a % 8 === 0 || c % 8 === 0 ? FP.stD : FP.st; // 돌판 이음매
    }
    if (c === B.z1 - 1) return face === 'left' ? FP.stL : FP.st; // 돌 갓
    if (c === 0) return FP.brDD;
    if (face === 'right') { // +X면: 불구멍
      const am = Math.min(22, Math.max(11, a));
      if (a >= 11 && a <= 22 && c >= 1 && c <= mouthTop(a)) return fire(a, c);
      if (a >= 10 && a <= 23 && c >= 1 && c <= mouthTop(am) + 1) return c === mouthTop(am) + 1 || a === 10 || a === 23 ? FP.stL : FP.st;
      return brickAt(a, c, Math.abs(a - 16.5) < 10);
    }
    // +Y면: 재 받이 틈(빨갛게 비치는 숯)
    if (a >= 12 && a <= 19 && c >= 2 && c <= 4) return c === 4 ? FP.stD : (a + f) % 3 === 0 ? FP.emb : FP.coal;
    return brickAt(a, c, a > 22);
  });
  const chim = { x0: 2, x1: 13, y0: 2, y1: 13, z0: 18, z1: 70 };
  box(cv, ox, oy, chim, (face, a, c) => {
    if (face === 'top') return FP.coalD;
    return brickAt(a, c - 18, c < 32, 44); // 아래쪽은 숯불을 받아 밝고, 꼭대기는 그을음
  });
  box(cv, ox, oy, { x0: 1, x1: 14, y0: 1, y1: 14, z0: 70, z1: 74 }, (face, a, c) => (face === 'top' ? (a > 3 && a < 12 && c > 3 && c < 12 ? FP.coalD : FP.stD) : face === 'left' ? FP.st : FP.stD)); // 굴뚝 갓돌
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}
// 모루(1칸): 통나무 받침 + 쇠 모루(뿔은 +X) + 위에 달군 쇳덩이
function anvil() {
  const cv = new Canvas(72, 74), ox = 36, oy = 44;
  const WOOD = { top: '#9a6a3e', hi: '#b8844e', left: '#7a4e2c', right: '#5e3c20', lip: '#8a5a32', lipR: '#6b4426', edge: '#a87444' };
  const IRON = { top: FP.irL, hi: FP.irH, left: FP.ir, right: FP.irD, lip: FP.irL, lipR: FP.ir, edge: FP.irL };
  const DARK = { top: FP.ir, hi: FP.irL, left: FP.irD, right: '#2a2e34', lip: FP.ir, lipR: FP.irD };
  const ring = (face, a, c) => (face === 'top' ? (Math.round(Math.hypot(a + 0.5 - 8, c + 0.5 - 8)) % 3 === 0 ? '#7e5430' : null) : a % 4 === 1 ? '#4a2e18' : null);
  box(cv, ox, oy, { x0: 3, x1: 13, y0: 3, y1: 13, z0: 0, z1: 10 }, ramp(WOOD, { tex: ring }));
  box(cv, ox, oy, { x0: 4, x1: 12, y0: 5, y1: 11, z0: 10, z1: 12 }, ramp(DARK, { lip: false }));
  box(cv, ox, oy, { x0: 6, x1: 10, y0: 6, y1: 10, z0: 12, z1: 15 }, ramp(DARK, { lip: false }));
  box(cv, ox, oy, { x0: 2, x1: 13, y0: 5, y1: 11, z0: 15, z1: 20 }, ramp(IRON));
  box(cv, ox, oy, { x0: 13, x1: 16, y0: 6, y1: 10, z0: 16, z1: 20 }, ramp(IRON));
  box(cv, ox, oy, { x0: 16, x1: 18, y0: 7, y1: 9, z0: 17, z1: 19 }, ramp(IRON, { lip: false }));
  box(cv, ox, oy, { x0: 5, x1: 10, y0: 7, y1: 9, z0: 20, z1: 22 }, (face, a, c) => (face === 'top' ? (a === 7 ? FP.wht : FP.hotL) : face === 'left' ? FP.hot : FP.emb)); // 달군 쇳덩이
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}
// 숫돌: 정면 그림(나무 다리·쇠 굴대·사암 바퀴·손잡이·물받이)을 칸 축으로 기울인다. f = 바퀴 홈 각도(0·1)
function grindFront(f = 0) {
  const W = 36, Hh = 33, cv = new Canvas(W, Hh);
  const put = (x, y, k) => cv.set(x, y, hex(k));
  const cx = 17.5, cy = 14.5;
  for (const px of [5, 29]) for (let y = 12; y <= 31; y++) { put(px, y, PAL.w); put(px + 1, y, PAL.W); } // 다리
  for (let x = 5; x <= 31; x++) { put(x, 14, FP.irL); put(x, 15, FP.ir); } // 굴대
  for (let y = 0; y < 30; y++) for (let x = 0; x < W; x++) { // 사암 바퀴
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d > 11.2) continue;
    let c = d > 10 ? '#7a6e58' : d > 8.8 ? (y < cy ? '#c8bc9e' : '#9a8d72') : (y + x) % 7 === 0 ? '#a89b80' : '#b8ab8e';
    if (d < 2.2) c = d < 1.2 ? FP.irH : FP.ir; // 굴대 머리
    else if (d > 3.5 && d < 8) { // 바퀴 홈 넷: 프레임마다 45도씩 돈다
      const ang = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) + f * Math.PI / 4;
      const m = ((ang % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (m < 0.2) c = '#7a6e58';
    }
    put(x, y, c);
  }
  put(32, 15, FP.irD); put(33, 15, FP.irD); for (let y = 15; y <= 19; y++) put(33, y, FP.ir); put(33, 20, PAL.w); put(34, 20, PAL.W); put(33, 21, PAL.w); // 손잡이
  for (let y = 25; y <= 31; y++) for (let x = 3; x <= 32; x++) put(x, y, y === 25 ? '#b07a42' : y === 26 ? '#3d6372' : y === 31 ? PAL.W : (x % 9 === 4 ? '#6b4426' : PAL.w)); // 물받이(물 한 줄)
  outline(cv, LINE);
  return cv;
}
// 담금질 통: 물통 그림에서 물을 검푸르게, 국자를 쇠 집게로
const QUENCH_PAL = { ...PAL, M: '#4a2e18', m: '#3a2414', c: '#2e4a56', C: '#3d6372', Q: '#8fb4c0', I: '#8a9098', i: '#62686f', R: FP.irL, r: FP.irD };
// 석탄 더미(+ 꽂힌 삽)
const COAL_ROWS = [
  '.........................oo...........',
  '........................oho...........',
  '.......................ohwo...........',
  '......................ohwo............',
  '.....................ohwo.............',
  '....................ohwo..............',
  '...............ooooiIwoooo............',
  '............oooKkkiIIIikKkooo.........',
  '..........ooKkKKkiIIIIIkkKKkkoo.......',
  '........ooKKkkKkkKiIIIikKkkKkKkoo.....',
  '.......oKkkKKkkKkkKkiikKkkKKkkkkdo....',
  '......oKKkkkkKKkkkkKkkkKkkkkKkkkkdo...',
  '.....okkKkkKkkkkKkkkkKkkkKKkkkkkddo...',
  '....okKkkkkkKkkKKkkkkkkkkkkkKkkkdddo..',
  '...okkkkKkkkkkkkkkKkkkKkkkkkkkkddddo..',
  '..okkKkkkkkkkKkkkkkkkkkkkkkKkkdddddo..',
  '..oddkkkkkkkkkkkkkkkkkkkkkkkkdddddoo..',
  '...oodddkkkkkkkkkkkkkkkkkddddddooo....',
  '.....ooooddddddddddddddddddoooo.......',
  '.........oooooooooooooooooo...........'
];
const COAL_PAL = { o: LINE, k: FP.coal, K: FP.coalL, d: FP.coalD, w: PAL.w, h: PAL.h, i: FP.ir, I: FP.irL };
const S = (cv, ax, ay, fx = 1, fy = 1, blocking = true) => ({ cv, ax, ay, fx, fy, blocking, layer: 'static', glows: [] });
const SI = (cv, ax, ay, dir) => { const r = isoShear(cv, dir, ax, ay); return S(r.cv, r.ax, r.ay); };
// 팻말·점수판이 향하는 칸 방향(+1: 격자 X축을 따라 섬, -1: Y축)
export const TRAIN_SIGN_DIR = 1, SCOREBOARD_DIR = 1;
export function trainSprites() {
  const out = {};
  for (const v of ['a', 'b']) {
    const pal = v === 'b' ? DPAL_B : DPAL; // 세 장 모두 같은 캔버스, 받침 고정이라 앵커가 같다
    out['dummy_' + v] = S(grid(dummyRows(v), pal), DUMMY_AX, DUMMY_AY);
    out['dummy_' + v + '_hitR'] = S(grid(dummyHit(v, 1), pal), DUMMY_AX, DUMMY_AY);
    out['dummy_' + v + '_hitL'] = S(grid(dummyHit(v, -1), pal), DUMMY_AX, DUMMY_AY);
  }
  out.target = S(target(), 13, 16);
  out.weapon_rack = S(weaponRack(), 16, 17);
  const b = bench(); out.bench_x = S(b.cv, b.ax, b.ay, 2, 1);
  out.water_barrel = S(grid(BARREL_ROWS, BARREL_PAL), 10, 6);
  out.train_sign = SI(signBoard(), 17, 8, TRAIN_SIGN_DIR);
  { const sb = scoreBoardIso(SCOREBOARD_DIR); out.scoreboard = S(sb.cv, sb.ax, sb.ay); }
  // 대장간: 화덕은 숯불 프레임 셋(hearth = 0프레임, hearth_f1·f2는 런타임 깜빡임용), 숫돌은 바퀴 프레임 둘
  for (let f = 0; f < 3; f++) {
    const h = hearth(f), s = S(h.cv, h.ax, h.ay, 2, 2);
    if (f === 0) s.glows = [{ dx: 1.3, dy: 1.3, z: 24, r: 78, c: '255,140,60' }, { dx: 2.05, dy: 1.05, z: 8, r: 40, c: '255,110,40' }];
    out[f ? 'hearth_f' + f : 'hearth'] = s;
  }
  { const a = anvil(); out.anvil = S(a.cv, a.ax, a.ay); }
  for (let f = 0; f < 2; f++) out[f ? 'grindstone_f1' : 'grindstone'] = SI(grindFront(f), 18, 15, -1); // 바퀴 면이 격자 Y축을 따라 섬(+X쪽, 화면 오른쪽 아래를 봄)
  out.quench_barrel = S(grid(BARREL_ROWS, QUENCH_PAL), 10, 6);
  out.blade_rack = S(weaponRack(true), 16, 17);
  out.coal_pile = S(grid(COAL_ROWS, COAL_PAL), 18, 1);
  return out;
}
