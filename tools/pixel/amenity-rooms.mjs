// 편의시설 방 사양: 바닥 타일(손 텍셀 그리드) · 벽 무늬(map_v3 wallTex와 같은 함수 꼴) · 벽 데칼 · 배치 예시 · 활동 자리.
// 좌표는 방 원점(뒤 모서리 칸 = 0,0) 기준 타일. 맵 빌더는 방 위치(gx0, gy0)를 더해 쓴다.
import { hex } from './px.mjs';

// ── 바닥: 행 = Y(0..16·th−1), 열 = X(0..16·tw−1), 문자 1개 = 월드 1단위 ──
const rowsOf = (tw, th, fn) => Array.from({ length: th * 16 }, (_, Y) => Array.from({ length: tw * 16 }, (_, X) => fn(X, Y)).join(''));
const mod = (a, n) => ((a % n) + n) % n;
export const FLOORS = {};
export const WALLS = {};
export const DECALS = {};
export const ROOMS_SPEC = {};

// 벽 무늬 만들기: pat(a, c, z1) → 팔레트 키, L·R = 왼쪽 면(뒤 벽)·오른쪽 면(옆 벽) 팔레트, top = 윗면
function wallStyle(room, key, h, top, L, R, pat, note, extra = {}) {
  WALLS[key] = { room, h, note, ...extra, tex: (face, a, c, info) => (face === 'top' ? top : (face === 'right' ? R : L)[pat(a, c, info.b.z1)] || null) };
}

// ════════════════════════════════════════════════════════
// 1. 식당
// ════════════════════════════════════════════════════════
// 따뜻한 체크 타일: 한 칸 = 타일 하나, 크림·살구 테라코타 번갈아(주기 2×2). 칸마다 왼쪽·위 1줄 밝게, 오른쪽·아래 1줄 어둡게.
// 크림 칸 가운데에 작은 마름모 무늬(4단위) 하나.
FLOORS.cafeChecker = {
  room: 'cafeteria', period: [2, 2], note: '크림·테라코타 체크 (타일 단위 칸, 크림 칸에 작은 마름모)',
  pal: { a: '#e8d4ae', A: '#f4e4c4', b: '#cbb28a', d: '#d8bf96', t: '#cc8862', T: '#d89a76', u: '#ad6c4c' },
  rows: rowsOf(2, 2, (X, Y) => {
    const cream = ((X >> 4) + (Y >> 4)) % 2 === 0, i = X & 15, j = Y & 15;
    const k = cream ? ['a', 'A', 'b'] : ['t', 'T', 'u'];
    if (i === 15 || j === 15) return k[2];
    if (i === 0 || j === 0) return k[1];
    if (cream && Math.abs(i - 7.5) + Math.abs(j - 7.5) <= 2) return 'd';
    return k[0];
  })
};
// 벽: 아래 세이지 서브웨이 타일(높이 4·길이 8, 반 어긋남) · 오크 몰딩 · 위 크림 회벽 + 맨 위 오크 띠
wallStyle('cafeteria', 'cafeWall', 64, '#3a2a1e',
  { g: '#8fbf86', G: '#a6d29c', j: '#5f8a5a', w: '#efe4cc', W: '#f8f0dc', x: '#b37e4c', X: '#875a34', h: '#e6b47c', k: '#3a2a1e', d: '#2a1e16' },
  { g: '#6e9e68', G: '#84b27c', j: '#476a44', w: '#cfc2a6', W: '#ddd2b8', x: '#966438', X: '#6a4426', h: '#c08a58', k: '#2a1e16', d: '#1f1610' },
  (a, c, z1) => {
    if (c < 2) return c === 1 ? 'X' : 'd';                     // 걸레받이
    if (c >= z1 - 3) return c === z1 - 1 ? 'h' : 'x';         // 맨 위 오크 띠
    if (c === z1 - 4) return 'k';
    if (c >= 26 && c <= 28) return c === 28 ? 'h' : c === 27 ? 'x' : 'X'; // 오크 몰딩
    if (c < 26) {                                             // 서브웨이 타일
      const row = (c - 2) >> 2, w = (c - 2) & 3, al = mod(a + (row % 2) * 4, 8);
      if (w === 3 || al === 7) return 'j';
      if (w === 2 && al < 6) return 'G';
      return 'g';
    }
    return (c - 29) % 12 === 11 ? 'W' : 'w';                  // 회벽(옅은 가로 줄)
  }, '아래 세이지 타일 · 오크 몰딩(z26–28) · 위 크림 회벽');

// 디지털 메뉴판(벽 데칼): 어두운 화면 3칸, 칸마다 음식 아이콘 + 값 막대(글자 없음). 텍셀 1개 = 가로 2px·세로 1px
DECALS.menuBoard = {
  room: 'cafeteria', note: '뒤 벽 레인지·배식대 위(z 36 쯤). 화면 빛 c = 255,214,160',
  glow: { c: '255,214,160', r: 36 },
  pal: { o: '#100c12', m: '#2c2f36', n: '#1a1c21', y: '#ffd36a', Y: '#d99a2a', u: '#e0a050', g: '#8fd468', r: '#e0483b', w: '#eef1f2', c: '#7fd0ff', b: '#8e5a34', n2: '#000', t: '#f08460', l: '#62e0a0' },
  rows: [
    'oooooooooooooooooooooooooooooooooooooooooooo',
    'ommmmmmmmmmmmmmommmmmmmmmmmmmmommmmmmmmmmmmmmo'.slice(0, 44),
    'omnnnnnnnnnnnmmmnnnnnnnnnnnnmmmnnnnnnnnnnnnmo'.slice(0, 44),
    'omnnnuuuunnnnmmmnnnnnnnnnnnnmmmnnnnnnnnnnnnmo'.slice(0, 44),
    'omnnuuuuuunnnmmmnnnwwwwwnnnnmmmnnnccccnnnnnmo'.slice(0, 44),
    'omnngggggggnnmmmnnnwbbbwwnnnmmmnnnccccnnnnnmo'.slice(0, 44),
    'omnnrrrrrrnnnmmmnnnwbbbwnnnnmmmnnnllllnnnnnmo'.slice(0, 44),
    'omnnuuuuuunnnmmmnnnnwwwnnnnnmmmnnnllllnnnnnmo'.slice(0, 44),
    'omnnnnnnnnnnnmmmnnnnnnnnnnnnmmmnnnnnnnnnnnnmo'.slice(0, 44),
    'omnwwwwwnyyynmmmnwwwwwwnyyynmmmnwwwwwnyyynnmo'.slice(0, 44),
    'omnnnnnnnnnnnmmmnnnnnnnnnnnnmmmnnnnnnnnnnnnmo'.slice(0, 44),
    'omnwwwnnnyyynmmmnwwwwnnnyyynmmmnwwwwwwnyyynmo'.slice(0, 44),
    'omnnnnnnnnnnnmmmnnnnnnnnnnnnmmmnnnnnnnnnnnnmo'.slice(0, 44),
    'ommmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmo'.slice(0, 44),
    'oooooooooooooooooooooooooooooooooooooooooooo'
  ]
};

ROOMS_SPEC.cafeteria = {
  name: '식당', size: [9, 8], floor: 'cafeChecker', wall: 'cafeWall',
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  decals: [['menuBoard', 'left', 36, 34]],
  layout: [
    ['kitchenRange', 0, 0], ['serveCounter', 2, 0], ['coffeeMachine', 5, 0], ['smoothieBar', 6, 0], ['juiceDispenser', 8, 0],
    ['cafeChairCoral', 1, 2], ['cafeChairSage', 2, 2], ['diningTable', 1, 3],
    ['cafeChairSage', 5, 2], ['cafeChairCoral', 6, 2], ['diningTable', 5, 3],
    ['cafeChairCoral', 2, 5], ['cafeChairSage', 3, 5], ['diningTable', 2, 6],
    ['cafeChairSage', 6, 5], ['cafeChairCoral', 7, 5], ['diningTable', 6, 6],
    ['cafePlant', 0, 7], ['cafePlant', 8, 3]
  ],
  // type seat: prop = layout 번호(앉는 소품), lift = 앉은 높이 / type stand: 빈 칸에 섬
  spots: [
    { kind: 'eat', type: 'seat', prop: 5, tx: 1, ty: 2, face: 'down', dir: 'right', pose: 'sit', lift: 6, preview: true },
    { kind: 'eat', type: 'seat', prop: 6, tx: 2, ty: 2, face: 'down', dir: 'left', pose: 'sit', lift: 6 },
    { kind: 'eat', type: 'seat', prop: 9, tx: 6, ty: 2, face: 'down', dir: 'left', pose: 'sit', lift: 6, preview: true },
    { kind: 'eat', type: 'seat', prop: 11, tx: 2, ty: 5, face: 'down', dir: 'right', pose: 'sit', lift: 6 },
    { kind: 'eat', type: 'seat', prop: 15, tx: 7, ty: 5, face: 'down', dir: 'left', pose: 'sit', lift: 6 },
    { kind: 'eat', type: 'stand', tx: 3, ty: 1, face: 'up', dir: 'right', pose: 'stand', note: '배식대 앞 줄', preview: true }
  ]
};

// ════════════════════════════════════════════════════════
// 2. 체력단련실
// ════════════════════════════════════════════════════════
// 고무 바닥: 타일 한 칸 = 고무 매트 한 장(가장자리 밝은 턱·어두운 이음매) + 정해진 자리의 알갱이(회색·청록) 6개
const FLECKS = [[3, 4, 'g'], [11, 2, 't'], [6, 10, 'g'], [13, 12, 'g'], [2, 13, 't'], [9, 7, 'g'], [12, 6, 'g'], [5, 1, 'g']];
FLOORS.gymRubber = {
  room: 'gym', period: [1, 1], note: '짙은 고무 매트(타일 단위) + 정해진 자리 알갱이',
  pal: { a: '#30343b', A: '#3c4148', d: '#1c1f24', g: '#4a5058', t: '#2d7f7a' },
  rows: rowsOf(1, 1, (X, Y) => {
    if (X === 15 || Y === 15) return 'd';
    if (X === 0 || Y === 0) return 'A';
    const f = FLECKS.find(([x, y]) => x === X && y === Y);
    return f ? f[2] : 'a';
  })
};
// 벽: 짙은 콘크리트 큰 판(가로 24·세로 이음 z32) + 주황 띠(z18–19) + 검은 걸레받이 + 맨 위 검은 띠
wallStyle('gym', 'gymWall', 64, '#1a1c21',
  { a: '#5a5f68', b: '#535861', s: '#3f434a', h: '#6a7079', n: '#ff9e3d', N: '#e07a22', k: '#24272d', K: '#1a1c21', p: '#2c2f36' },
  { a: '#454a52', b: '#40444c', s: '#30333a', h: '#525760', n: '#d0701e', N: '#b05a16', k: '#1a1c21', K: '#121317', p: '#202227' },
  (a, c, z1) => {
    if (c < 3) return c === 2 ? 'k' : 'K';
    if (c >= z1 - 3) return c === z1 - 1 ? 'p' : 'K';
    if (c === 18) return 'n';
    if (c === 19) return 'N';
    const p = mod(a, 24);
    if (p === 0 || c === 40) return 's';
    if (p === 1 || c === 41) return 'h';
    // 판마다 거푸집 구멍 2개(손으로 정한 자리)
    if ((p === 6 || p === 18) && (c === 30 || c === 52)) return 's';
    return Math.floor(a / 24) % 2 ? 'b' : 'a';
  }, '짙은 콘크리트 판 · 주황 띠 z18–19');
// 거울 판(벽 데칼): 검은 틀 + 은빛 유리 + 사선 반사 줄 2개
DECALS.mirror = {
  room: 'gym', note: '옆 벽(X=0, face right)이나 뒤 벽에 z 6 정도부터. 사람 키 높이.',
  pal: { o: '#121317', k: '#2c2f36', m: '#a9bfcc', M: '#c8dbe4', n: '#8aa2b2', W: '#eef6fa' },
  rows: Array.from({ length: 36 }, (_, j) => Array.from({ length: 24 }, (_, i) => {
    if (i === 0 || j === 0 || i === 23 || j === 35) return 'o';
    if (i === 1 || j === 1 || i === 22 || j === 34) return 'k';
    const d = mod(i + Math.floor(j / 2), 30);
    if (d === 8 || d === 9) return 'M';
    if (d === 11) return 'W';
    if (d === 14) return 'M';
    return j > 24 ? 'n' : 'm';
  }).join(''))
};

ROOMS_SPEC.gym = {
  name: '체력단련실', size: [8, 7], floor: 'gymRubber', wall: 'gymWall',
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  decals: [['mirror', 'right', 30, 8], ['mirror', 'right', 56, 8]],
  layout: [
    ['treadmill', 1, 0], ['treadmill', 2, 0], ['dumbbellRack', 4, 0], ['spinBike', 7, 1],
    ['benchPress', 1, 4], ['punchingBag', 6, 5], ['yogaMat', 3, 3], ['yogaMat', 4, 3], ['cafePlant', 7, 6]
  ],
  spots: [
    { kind: 'gym', type: 'stand', tx: 1, ty: 1, face: 'down', dir: 'right', pose: 'stand', note: '러닝머신 벨트 위', preview: true },
    { kind: 'gym', type: 'stand', tx: 2, ty: 1, face: 'down', dir: 'right', pose: 'stand', note: '러닝머신 벨트 위' },
    { kind: 'gym', type: 'stand', tx: 5, ty: 1, face: 'down', dir: 'left', pose: 'stand', note: '덤벨 랙 앞' },
    { kind: 'gym', type: 'seat', prop: 3, tx: 7, ty: 1, face: 'down', dir: 'right', pose: 'sit', lift: 12, note: '스피닝 자전거', preview: true },
    { kind: 'gym', type: 'stand', tx: 3, ty: 4, face: 'down', dir: 'right', pose: 'stand', note: '요가 매트 위', frame: 'idle1', preview: true },
    { kind: 'gym', type: 'stand', tx: 5, ty: 5, face: 'down', dir: 'right', pose: 'stand', note: '샌드백 왼쪽에서 치기', frame: 'act2', preview: true },
  ]
};

// ════════════════════════════════════════════════════════
// 3. 온천 (일본식 모던)
// ════════════════════════════════════════════════════════
// 슬레이트 판석: 줄 높이 8, 판 길이 16, 줄마다 8 어긋남(주기 2×2). 판마다 정해진 밝기 3단(표), 왼쪽·위 1줄 밝게, 이음매 어둡게
const SLATE_SHADE = [[0, 1], [2, 0], [1, 2], [0, 2]]; // [줄][판] → 0·1·2
FLOORS.springSlate = {
  room: 'spring', period: [2, 2], note: '슬레이트 판석(16×8, 반 어긋남), 판마다 밝기 3단',
  pal: { a: '#5c6663', b: '#66716d', c: '#545d5a', A: '#727d79', B: '#7b8783', C: '#69736f', j: '#2f3634' },
  rows: rowsOf(2, 2, (X, Y) => {
    const row = Y >> 3, x = mod(X + (row % 2) * 8, 32), slab = x >> 4, i = x & 15, j = Y & 7;
    if (i === 15 || j === 7) return 'j';
    const s = 'abc'[SLATE_SHADE[row][slab]];
    return i === 0 || j === 0 ? s.toUpperCase() : s;
  })
};
// 벽: 아래 야키스기(그을린 삼나무 세로 판, z0–30) · 히노키 보(z30–33) · 위 빛나는 쇼지 격자 · 맨 위 히노키 띠
wallStyle('spring', 'springWall', 64, '#2a2420',
  { y: '#2a2624', Y: '#383230', z: '#1c1918', x: '#d8b87c', X: '#b8945a', h: '#f0d8a0', p: '#fff4d6', P: '#ffe8b0', f: '#9a7646' },
  { y: '#211e1c', Y: '#2d2826', z: '#151312', x: '#b8945a', X: '#96723e', h: '#d0b47c', p: '#f0dcae', P: '#e6c88a', f: '#7a5a32' },
  (a, c, z1) => {
    if (c >= z1 - 3) return c === z1 - 1 ? 'h' : 'x';            // 맨 위 히노키 띠
    if (c < 30) {                                                  // 야키스기 세로 판(폭 6) — 판마다 위쪽에 결 1줄
      const p = mod(a, 6);
      if (p === 5) return 'z';
      if (p === 0 && c > 4) return 'Y';
      return 'y';
    }
    if (c < 33) return c === 32 ? 'h' : c === 31 ? 'x' : 'X';      // 히노키 보
    const i = mod(a, 10), k = (c - 33) % 9;                         // 쇼지: 살 간격 가로 10 · 세로 9
    if (i === 0 || k === 8) return 'f';
    return k < 2 ? 'P' : 'p';
  }, '아래 야키스기 판(z0–30) · 히노키 보 · 위 빛나는 쇼지');

ROOMS_SPEC.spring = {
  name: '온천', size: [8, 7], floor: 'springSlate', wall: 'springWall',
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  layout: [
    ['springPool', 3, 2],
    ['towelShelf', 0, 0], ['bucketStack', 1, 0], ['bambooFenceX', 3, 0], ['bambooFenceX', 5, 0], ['stoneLantern', 7, 0],
    ['bambooFenceY', 0, 3], ['springRock', 2, 4], ['springRock', 6, 4], ['stoneLantern', 7, 3],
    ['hinokiBench', 2, 6], ['bucketStack', 6, 6]
  ],
  // soak: 탕은 바닥에 구우므로 prop = null, lift = 0. 물 칸 가운데에 앉고 허리 아래는 잘림(클라이언트 'soak' 포즈)
  spots: [
    { kind: 'soak', type: 'seat', prop: null, tx: 3, ty: 3, face: 'down', dir: 'right', pose: 'soak', lift: 0, note: '탕 안 왼쪽', preview: true },
    { kind: 'soak', type: 'seat', prop: null, tx: 5, ty: 2, face: 'down', dir: 'left', pose: 'soak', lift: 0, note: '탕 안 뒤 오른쪽', preview: true },
    { kind: 'soak', type: 'seat', prop: null, tx: 4, ty: 4, face: 'down', dir: 'left', pose: 'soak', lift: 0, note: '탕 안 앞' },
    { kind: 'bench', type: 'seat', prop: 10, tx: 2, ty: 6, face: 'down', dir: 'right', pose: 'sit', lift: 6, note: '히노키 벤치', preview: true },
    { kind: 'soak', type: 'stand', tx: 1, ty: 1, face: 'down', dir: 'right', pose: 'stand', note: '물통 앞(씻기)' }
  ]
};

// ════════════════════════════════════════════════════════
// 4. 수면실
// ════════════════════════════════════════════════════════
// 카펫 타일: 타일 한 칸 = 카펫 한 장, 남색·짙은 청록 번갈아(주기 2×2), 결 방향도 번갈아(가로 줄 / 세로 줄, 4단위 간격)
FLOORS.napCarpet = {
  room: 'nap', period: [2, 2], note: '남색·청록 카펫 타일, 결 방향 번갈아',
  pal: { a: '#2b3a52', A: '#33445e', b: '#2a4652', B: '#31525e', j: '#1d2738' },
  rows: rowsOf(2, 2, (X, Y) => {
    const odd = ((X >> 4) + (Y >> 4)) % 2 === 1, i = X & 15, j = Y & 15;
    if (i === 15 || j === 15) return 'j';
    const line = (odd ? i : j) % 4 === 1;
    return odd ? (line ? 'B' : 'b') : (line ? 'A' : 'a');
  })
};
// 벽: 펠트 흡음판(가로 12 · 세로 12, 칸마다 정해진 3색) + 이음 홈 + 아래 오크 걸레받이 + 맨 위 짙은 띠
const FELT_TONE = [[0, 2, 1, 0, 2], [1, 0, 2, 1, 0], [2, 1, 0, 2, 1], [0, 2, 1, 0, 2]];
wallStyle('nap', 'napWall', 64, '#161d2a',
  { a: '#3a4a66', b: '#36565e', c: '#44506a', g: '#1f2838', k: '#875a34', K: '#66452c', t: '#1a2130' },
  { a: '#2c3a52', b: '#2a434a', c: '#343f54', g: '#171e2a', k: '#66452c', K: '#4a311f', t: '#121822' },
  (a, c, z1) => {
    if (c < 3) return c === 2 ? 'k' : 'K';
    if (c >= z1 - 3) return 't';
    const i = mod(a, 12), k = (c - 3) % 12;
    if (i === 11 || k === 11) return 'g';
    return 'abc'[FELT_TONE[Math.floor((c - 3) / 12) % 4][Math.floor(mod(a, 60) / 12)]];
  }, '펠트 흡음판(남색·청록·회청 3색) · 오크 걸레받이');
// 달 무드등(벽 데칼): 둥근 판 + 따뜻한 초승달
DECALS.moonLamp = {
  room: 'nap', note: '뒤 벽 z 30 쯤. 빛 c = 255,220,160', glow: { c: '255,220,160', r: 30 },
  pal: { o: '#100c12', m: '#1a2130', y: '#ffe9bc', Y: '#fff4d8', s: '#e8c890' },
  rows: Array.from({ length: 20 }, (_, j) => Array.from({ length: 20 }, (_, i) => {
    const d = Math.hypot((i - 9.5) / 9.5, (j - 9.5) / 9.5);
    if (d > 1.02) return '.';
    if (d > 0.88) return 'o';
    const cut = Math.hypot((i - 13) / 7, (j - 6.5) / 7.6) < 1;      // 초승달 = 원 − 오른쪽 위 원
    if (cut) return 'm';
    return d < 0.45 ? 'Y' : d < 0.7 ? 'y' : 's';
  }).join(''))
};

ROOMS_SPEC.nap = {
  name: '수면실', size: [8, 7], floor: 'napCarpet', wall: 'napWall',
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  decals: [['moonLamp', 'left', 98, 40]],
  layout: [
    ['capsuleBunk', 0, 0], ['capsuleBunk', 2, 0], ['dimLamp', 4, 0], ['napPod', 5, 0], ['nightstand', 6, 0], ['napPod', 7, 0],
    ['futon', 1, 3], ['futon', 2, 3], ['nightstand', 0, 3], ['curtainY', 4, 3], ['futon', 6, 4], ['dimLamp', 7, 4], ['cafePlant', 0, 6]
  ],
  // 포드: prop = 포드 번호, 뒤 칸에 앉음 / 요: 바닥에 구우므로 prop null, 앞 칸에 앉음
  spots: [
    { kind: 'nap', type: 'seat', prop: 3, tx: 5, ty: 0, face: 'down', dir: 'right', pose: 'sit', lift: 6, note: '낮잠 포드', preview: true },
    { kind: 'nap', type: 'seat', prop: 5, tx: 7, ty: 0, face: 'down', dir: 'left', pose: 'sit', lift: 6, note: '낮잠 포드' },
    { kind: 'nap', type: 'seat', prop: null, tx: 1, ty: 4, face: 'down', dir: 'right', pose: 'sit', lift: 2, note: '요 위', preview: true },
    { kind: 'nap', type: 'seat', prop: null, tx: 2, ty: 4, face: 'down', dir: 'left', pose: 'sit', lift: 2, note: '요 위' },
    { kind: 'nap', type: 'seat', prop: null, tx: 6, ty: 5, face: 'down', dir: 'left', pose: 'sit', lift: 2, note: '요 위', preview: true }
  ]
};

// ════════════════════════════════════════════════════════
// 5. 오락실
// ════════════════════════════════════════════════════════
// 아케이드 카펫: 짙은 남흑 바탕 + 정해진 자리의 작은 도형(청록 삼각·빨강 고리·노랑 지그재그·파랑 십자), 주기 2×2
const MOTIFS = [
  [3, 4, ['..t..', '.ttt.', 'ttttt']],
  [20, 6, ['rrrr', 'r..r', 'r..r', 'rrrr']],
  [10, 20, ['y.y.y', '.y.y.']],
  [25, 24, ['.b.', 'bbb', '.b.']],
  [4, 27, ['rrrr', 'r..r', 'r..r', 'rrrr']]
];
FLOORS.arcadeCarpet = {
  room: 'arcade', period: [2, 2], note: '짙은 아케이드 카펫 + 작은 도형(청록·빨강·노랑·파랑)',
  pal: { a: '#161a24', t: '#22706c', r: '#7a2a2a', y: '#7a6a26', b: '#2a4a86' },
  rows: rowsOf(2, 2, (X, Y) => {
    for (const [x0, y0, g] of MOTIFS) { const k = g[Y - y0]?.[X - x0]; if (k && k !== '.') return k; }
    return 'a';
  })
};
// 벽: 검은 판(세로 이음 16) + 청록 네온 줄(z44, 위아래 빛 번짐 1줄씩) + 빨강 네온 줄(z10) + 맨 위 검은 띠
wallStyle('arcade', 'arcadeWall', 64, '#0e1014',
  { a: '#1c1f27', s: '#121419', t: '#7ff4ea', T: '#1f5a58', r: '#ff7a6a', R: '#5a2222', k: '#0e1014' },
  { a: '#16181f', s: '#0e1014', t: '#3fdcd0', T: '#174442', r: '#e0483b', R: '#441a1a', k: '#0a0c0f' },
  (a, c, z1) => {
    if (c < 2 || c >= z1 - 3) return 'k';
    if (c === 44) return 't';
    if (c === 43 || c === 45) return 'T';
    if (c === 10) return 'r';
    if (c === 9 || c === 11) return 'R';
    return mod(a, 16) === 15 ? 's' : 'a';
  }, '검은 판 · 청록 네온(z44) · 빨강 네온(z10)');
// 네온 간판(벽 데칼): 청록 게임 패드 + 빨강 번개. 관 둘레 1텍셀은 어두운 빛 번짐(반투명 없이)
const NEON_CORE = [
  '...tttttttttttttt.........',
  '..t..............t.....rr.',
  '.t..t.........r...t...rr..',
  't..ttt.......r.r...t.rrrr.',
  't...t.........r....t..rr..',
  't.......tttt.......t.rr...',
  '.t.....t....t.....t..r....',
  '..ttttt......ttttt........'
];
DECALS.neonPad = {
  room: 'arcade', note: '옆 벽(face right)이나 뒤 벽 z 24 쯤. 빛 c = 63,220,208',
  glow: { c: '63,220,208', r: 40 },
  pal: { t: '#7ff4ea', r: '#ff7a6a', T: '#174442', R: '#4a1a1a' },
  rows: (() => {
    const core = NEON_CORE.flatMap((r) => [r, r]);
    return core.map((row, j) => [...row].map((k, i) => {
      if (k !== '.') return k;
      let near = '.';
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const n = core[j + dj]?.[i + di]; if (n === 't') near = 'T'; else if (n === 'r' && near === '.') near = 'R'; }
      return near;
    }).join(''));
  })()
};

ROOMS_SPEC.arcade = {
  name: '오락실', size: [8, 7], floor: 'arcadeCarpet', wall: 'arcadeWall',
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  decals: [['neonPad', 'right', 30, 22]],
  layout: [
    ['arcadeBlue', 1, 0], ['arcadeTeal', 2, 0], ['arcadeGreen', 3, 0], ['arcadeRed', 4, 0], ['clawMachine', 6, 0],
    ['airHockey', 2, 3], ['loungeSofa', 5, 5], ['cafePlant', 7, 0], ['cafePlant', 0, 6]
  ],
  spots: [
    { kind: 'game', type: 'stand', tx: 1, ty: 1, face: 'up', dir: 'right', pose: 'stand', note: '아케이드 앞', preview: true },
    { kind: 'game', type: 'stand', tx: 3, ty: 1, face: 'up', dir: 'left', pose: 'stand', note: '아케이드 앞' },
    { kind: 'game', type: 'stand', tx: 6, ty: 1, face: 'up', dir: 'right', pose: 'stand', note: '인형 뽑기 앞', preview: true },
    { kind: 'game', type: 'stand', tx: 1, ty: 3, face: 'down', dir: 'right', pose: 'stand', note: '에어하키 왼쪽 끝', frame: 'act2', preview: true },
    { kind: 'game', type: 'stand', tx: 4, ty: 3, face: 'down', dir: 'left', pose: 'stand', note: '에어하키 오른쪽 끝' },
    { kind: 'bench', type: 'seat', prop: 6, tx: 5, ty: 5, face: 'down', dir: 'right', pose: 'sit', lift: 6, note: '라운지 소파', preview: true }
  ]
};

// ════════════════════════════════════════════════════════
// 6. 옥상 정원
// ════════════════════════════════════════════════════════
// 잔디: 고른 초록 + 정해진 자리의 풀 포기(밝은 V자 3텍셀 + 아래 어두운 1텍셀), 주기 2×2
const TUFTS = [[3, 3], [12, 6], [7, 12], [21, 2], [27, 9], [18, 14], [4, 21], [13, 26], [24, 20], [29, 28], [9, 30], [20, 29]];
FLOORS.gardenGrass = {
  room: 'garden', period: [2, 2], note: '잔디 + 손으로 정한 풀 포기 12개(2×2 타일)',
  pal: { a: '#5f9a3e', h: '#86c25a', d: '#47792e' },
  rows: rowsOf(2, 2, (X, Y) => {
    for (const [x, y] of TUFTS) {
      if (Y === y && (X === x || X === x + 2)) return 'h';
      if (Y === y + 1 && X === x + 1) return 'h';
      if (Y === y + 2 && X === x + 1) return 'd';
    }
    return 'a';
  })
};
// 돌 길: 밝은 판석(16×8, 반 어긋남), 판마다 밝기 2단, 이음매 짙은 회갈
FLOORS.gardenPath = {
  room: 'garden', period: [2, 2], note: '밝은 판석 길(floorMask = 1인 칸)',
  pal: { a: '#cfc8b8', b: '#c2bba9', A: '#e0dacb', B: '#d4cdbd', j: '#8a8576' },
  rows: rowsOf(2, 2, (X, Y) => {
    const row = Y >> 3, x = mod(X + (row % 2) * 8, 32), slab = x >> 4, i = x & 15, j = Y & 7;
    if (i === 15 || j === 7) return 'j';
    const s = (row + slab) % 2 ? 'b' : 'a';
    return i === 0 || j === 0 ? s.toUpperCase() : s;
  })
};
// 난간: 낮은 유리 난간(높이 24) — 강철 기둥(32마다) + 옅은 청록 유리(반사 줄 2개) + 강철 손잡이. 바깥 섬이라도 그린다(always)
wallStyle('garden', 'gardenRail', 24, '#c9d2da',
  { g: '#9fcfd8', G: '#cfeff4', p: '#a3aeb9', P: '#73808f', r: '#f4f8fb', R: '#c9d2da', k: '#454d57' },
  { g: '#7fb0ba', G: '#a8d8e0', p: '#73808f', P: '#4f5a66', r: '#c9d2da', R: '#a3aeb9', k: '#2c333b' },
  (a, c, z1) => {
    if (c >= z1 - 2) return c === z1 - 1 ? 'r' : 'R';
    if (c < 2) return 'k';
    const i = mod(a, 32);
    if (i === 0 || i === 1) return i === 0 ? 'p' : 'P';
    if (i === 7 || i === 9) return c > 6 ? 'G' : 'g';
    return 'g';
  }, '낮은 유리 난간(높이 24)', { always: true });

ROOMS_SPEC.garden = {
  name: '옥상 정원', size: [8, 7], floor: 'gardenGrass', floorAlt: 'gardenPath', wall: 'gardenRail', outdoor: true,
  slab: ['#2a2e3b', '#1d2029', '#14161c', '#454b5f'],
  // 1 = 돌 길 칸
  floorMask: ['00011000', '00011000', '00011000', '11111000', '00011000', '00011000', '00011000'],
  layout: [
    ['flowerBed', 0, 0], ['gardenTree', 2, 0], ['flowerBed', 5, 0], ['gardenTree', 7, 0],
    ['pond', 5, 2], ['wateringCan', 2, 1], ['gardenBench', 0, 5], ['parasolTable', 6, 5], ['flowerBed', 0, 1 + 1], ['gardenTree', 7, 4]
  ],
  spots: [
    { kind: 'garden', type: 'stand', tx: 1, ty: 1, face: 'up', dir: 'right', pose: 'stand', note: '화단 앞(물 주기)', frame: 'act1', preview: true },
    { kind: 'garden', type: 'stand', tx: 6, ty: 1, face: 'up', dir: 'left', pose: 'stand', note: '화단 앞' },
    { kind: 'garden', type: 'stand', tx: 4, ty: 3, face: 'down', dir: 'right', pose: 'stand', note: '연못 옆 길' , preview: true },
    { kind: 'bench', type: 'seat', prop: 6, tx: 0, ty: 5, face: 'down', dir: 'right', pose: 'sit', lift: 4, note: '정원 벤치', preview: true },
    { kind: 'bench', type: 'seat', prop: 6, tx: 1, ty: 5, face: 'down', dir: 'left', pose: 'sit', lift: 4, note: '정원 벤치' },
    { kind: 'garden', type: 'stand', tx: 6, ty: 6, face: 'down', dir: 'right', pose: 'stand', note: '파라솔 앞', preview: true }
  ]
};
