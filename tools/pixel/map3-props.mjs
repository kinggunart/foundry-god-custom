// 맵 v3 전용 소품·간판·벽 장식 (build-map3.mjs에서 씀). 원본 props-src / props2-src는 고치지 않고 PROPS에 새 키만 더한다.
// 빛: 왼쪽 위. 재질마다 윗면(밝음)·왼쪽 면(+Y, 중간)·오른쪽 면(+X, 어두움) 3단 + 모서리 하이라이트 1줄.
import { Canvas, hex, grid } from './px.mjs';
import { box, ramp, decal } from './iso.mjs';
import { PROPS, MAT, LINE2 } from './props2-src.mjs';
import { place } from './props-src.mjs';

export const def = (key, fx, fy, h, draw, line = LINE2) => { PROPS[key] = { fx, fy, h, draw, line }; };
export const box4 = (cv, ox, oy, x0, x1, y0, y1, z0, z1, m, opt) => box(cv, ox, oy, { x0, x1, y0, y1, z0, z1 }, ramp(m, opt));

// ── 재질 ────────────────────────────────────────────────
export const M = {
  white: { hi: '#ffffff', top: '#eef0ee', left: '#d3d6d3', right: '#aeb2af', edge: '#f8faf8', lip: '#e2e4e1', lipR: '#bdc1be' },
  grey: { hi: '#d4d7d4', top: '#b9bdba', left: '#9da19e', right: '#7d817e', edge: '#c6cac7' },
  greyDk: { hi: '#7c8088', top: '#5e626a', left: '#4a4e56', right: '#373a40', edge: '#6c7078' },
  black: { hi: '#4a4d52', top: '#2c2e32', left: '#202226', right: '#16171a', edge: '#3a3d42' },
  chrome: { hi: '#f4f6f6', top: '#c4c8c8', left: '#9a9fa0', right: '#6e7374', edge: '#dfe3e3' },
  walnut: { hi: '#8e5e3c', top: '#6c432a', left: '#55331f', right: '#3c2416', edge: '#7c5034', lip: '#603a24', lipR: '#46291a' },
  walnutDk: { hi: '#5e3c26', top: '#4a2e1c', left: '#3a2315', right: '#28180e', edge: '#55361f' },
  leather: { hi: '#c87a4c', top: '#a65a36', left: '#8a4a2c', right: '#663620', edge: '#b8683e' },
  brass: { hi: '#fff0b8', top: '#e8b84e', left: '#c08a2c', right: '#8e621e', edge: '#f6d27a' },
  terra: { hi: '#e89474', top: '#d97757', left: '#b8603f', right: '#8e4a30', edge: '#e88a66' },
  cream: { hi: '#fffaf0', top: '#f1e6d4', left: '#dccdb4', right: '#b8a88e', edge: '#fbf5ea' },
  green: { hi: '#5fae7a', top: '#2f6b4a', left: '#25563b', right: '#1a3f2b', edge: '#3f8a5e' },
  gblack: { hi: '#3a404c', top: '#20242c', left: '#181b22', right: '#101217', edge: '#2c313b' },
  teal: { hi: '#9af0ff', top: '#3fc6dc', left: '#2a9cb4', right: '#1d7488', edge: '#7fe6f6' },
  blue: { hi: '#8ab4f8', top: '#4285f4', left: '#3266c8', right: '#244c96', edge: '#6a9ef6' },
  navy: { hi: '#4a6ab0', top: '#24386a', left: '#1b2b54', right: '#131f3e', edge: '#32508e' },
  rubber: { hi: '#4a4f58', top: '#33373e', left: '#272a30', right: '#1b1d22', edge: '#3e434b' },
  wood: MAT.wood, woodDk: MAT.woodDk,
  rock: { hi: '#a39d90', top: '#7f796e', left: '#5e5a52', right: '#44413b', edge: '#918b7f' },
  bark: { hi: '#8a6a48', top: '#6a4e34', left: '#523a26', right: '#3a281a', edge: '#7a5c3e' }
};

// 면 하나에 그리드 그림을 꽉 채우는 상자 (화면·문·서랍 등). face: 'left'(+Y면) 또는 'right'(+X면)
// grid 행 0 = 위(z 높은 쪽). 'left'면 열 i → X = x0 + i, 'right'면 열 i(화면 왼→오) → Y = y0 + i
export function faceBox(cv, ox, oy, b, m, face, rows, pal, inset = 0) {
  const W = rows[0].length, H = rows.length;
  box(cv, ox, oy, b, (f, a, c, info) => {
    if (f === face) {
      const i = face === 'left' ? a - b.x0 - inset : a - b.y0 - inset;
      const j = b.z1 - 1 - inset - c;
      if (i >= 0 && j >= 0 && i < W && j < H) { const k = rows[j][i]; if (k && k !== '.') return pal[k]; }
    }
    return ramp(m)(f, a, c, info);
  });
}

// ── 화면 그림 (모니터 앞면, 텍셀 = 2×1px) ─────────────────
const SCR = {
  gpt: { rows: ['kkkkkkkkkk', 'nnnnnnnnnn', 'naaaaaaann', 'nnnnnnnnnn', 'nnnnwwwwwn', 'nnnnnnnnnn', 'naaaaannnn', 'nnnnnnnnnn', 'nmmmmmmmwn'],
    pal: { k: '#0d0d0d', n: '#212121', a: '#b4b4b4', w: '#ffffff', m: '#3c3c3c' } },
  claude: { rows: ['hhhhhhhhhh', 'bbbbbbbbbb', 'bsssssssbb', 'bbbbbbbbbb', 'bbbbtttttb', 'bbbbbbbbbb', 'bsssssbbbb', 'bAbbbbbbbb'],
    pal: { h: '#e8dcc6', b: '#f8f1e4', s: '#8a6a52', t: '#c96a48', A: '#d97757' } },
  gem: { rows: ['ssssssssssss', 'ssSsssssssSs', 'ssssssyssss', 'ssssssssssss', 'sssbsssssrss', 'ggggggggggggg', 'GGGGGGGGGGGG', 'GGgGGGGGGgGG', 'dddddddddddd'],
    pal: { s: '#3b78e8', S: '#9ac2ff', y: '#ffd04a', b: '#ffffff', r: '#ea4335', g: '#5cd07a', G: '#34a853', d: '#1f6b34' } }
};

// 모니터: 받침 + 목 + 화면 상자(앞면 = +Y 쪽 '왼쪽 면', 화면 그림), 윗면·옆면은 몸체색
function monitorFront(cv, ox, oy, { x0, x1, y, z0, z1, body, scr, stand, sticky }) {
  const xm = (x0 + x1) >> 1;
  box4(cv, ox, oy, xm - 3, xm + 3, y - 1, y + 3, z0 - 4, z0 - 3, stand);
  box4(cv, ox, oy, xm - 1, xm + 1, y - 1, y + 1, z0 - 3, z0 + 2, stand);
  const S = SCR[scr];
  box(cv, ox, oy, { x0, x1, y0: y, y1: y + 2, z0, z1 }, (f, a, c, { b }) => {
    if (f === 'left') {
      const i = a - b.x0 - 1, j = b.z1 - 2 - c;
      if (sticky && a >= b.x1 - 3 && a < b.x1 - 1 && c >= b.z1 - 3 && c < b.z1 - 1) return '#ffd34a';
      if (i >= 0 && j >= 0 && i < S.rows[0].length && j < S.rows.length && a < b.x1 - 1 && c > b.z0) { const k = S.rows[j][i]; if (k) return S.pal[k]; }
      return body.left;
    }
    if (f === 'top') return a === b.x1 - 1 ? body.hi : body.top;
    return body.right;
  });
}

// ── GPT 사무실 ───────────────────────────────────────────
def('deskGpt', 1, 1, 44, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 3, 2, 14, 0, 14, M.white);
  box4(cv, ox, oy, 13, 15, 2, 14, 0, 14, M.white);
  box4(cv, ox, oy, 3, 13, 2, 3, 5, 14, M.grey);
  box4(cv, ox, oy, 0, 16, 1, 15, 14, 16, M.white, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 ? '#2c2e32' : null) });
  monitorFront(cv, ox, oy, { x0: 2, x1: 14, y: 3, z0: 20, z1: 31, body: M.black, scr: 'gpt', stand: M.chrome, sticky: true });
  decal(cv, ox, oy, 'top', 16, 3, 9, ['kkkkkkkkkk', 'kskskskskk', 'kkkkkkkkkk'], { k: '#2c2e32', s: '#6a6e74' });
  decal(cv, ox, oy, 'top', 16, 13, 10, ['mm'], { m: '#2c2e32' });
  place(cv, ox, oy, 14.5, 6, 16, ['.ooo.', 'owwwo', 'owwwoo', 'owwwo.', '.ooo.'], { o: '#1f2124', w: '#f4f6f6' });
});
// 의자: 앉은 길드원 앞(화면에서 아래)으로 등받이가 와서 등받이는 따로(뒤에 그림)
function chairPair(key, { seat, back, base, accent }) {
  def(key + 'Seat', 1, 1, 22, (cv, ox, oy) => {
    box4(cv, ox, oy, 3, 13, 7, 9, 0, 1, base); box4(cv, ox, oy, 7, 9, 3, 13, 0, 1, base);
    box4(cv, ox, oy, 7, 9, 7, 9, 1, 8, M.chrome);
    box4(cv, ox, oy, 3, 13, 3, 13, 8, 11, seat);
    box4(cv, ox, oy, 2, 3, 5, 12, 11, 15, base);
  });
  def(key + 'Back', 1, 1, 30, (cv, ox, oy) => {
    box4(cv, ox, oy, 7, 9, 12, 14, 9, 13, base);
    box4(cv, ox, oy, 13, 14, 5, 12, 11, 15, base);
    box4(cv, ox, oy, 3, 13, 12, 14, 13, 26, back, { tex: accent });
  });
}
chairPair('chairGpt', { seat: M.black, back: M.black, base: M.greyDk, accent: (f, a, c) => (f === 'left' && c > 15 && c < 24 && (a % 2) ? '#2a2c31' : null) });
// 유리 칸막이 1×1 (X 가운데 세로 판, Y로 뻗음)
def('glassPane', 1, 1, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 6, 10, 1, 15, 0, 3, M.greyDk);
  box(cv, ox, oy, { x0: 7, x1: 9, y0: 1, y1: 15, z0: 3, z1: 34 }, (f, a, c, { b }) => {
    if (f === 'top' || a === b.y0 || a === b.y1 - 1 || c === b.z1 - 1) return f === 'right' ? '#9a9fa0' : '#dfe3e3';
    if (f === 'left') return '#c8dcdf';
    if (c >= 14 && c <= 18) return '#dbe8ea';
    const d = (a + c) % 13;
    return d === 0 || d === 1 ? '#eef7f8' : '#a9c4c9';
  });
});
def('copier', 1, 1, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 15, 2, 14, 0, 24, M.white, { tex: (f, a, c) => (f !== 'top' && (c === 8 || c === 16) ? (f === 'left' ? '#b6b9b6' : '#8e928f') : f === 'left' && c > 18 && c < 22 && a > 3 && a < 7 ? '#2c2e32' : f === 'left' && c === 20 && a === 9 ? '#4ade80' : null) });
  box4(cv, ox, oy, 2, 14, 3, 13, 24, 26, M.greyDk);
  box4(cv, ox, oy, 4, 12, 13, 16, 10, 11, M.white);
  decal(cv, ox, oy, 'top', 26, 4, 5, ['gggggggg', 'gGGGGGGg', 'gggggggg'], { g: '#3c4048', G: '#5a6070' });
});
def('waterCooler', 1, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 4, 12, 4, 12, 0, 22, M.white, { tex: (f, a, c) => (f === 'left' && c >= 12 && c <= 16 && a >= 6 && a <= 9 ? (c === 12 ? '#9da19e' : '#3c4048') : f === 'left' && c === 15 && (a === 6 || a === 9) ? (a === 6 ? '#4285f4' : '#ea4335') : null) });
  box(cv, ox, oy, { x0: 5, x1: 11, y0: 5, y1: 11, z0: 22, z1: 36 }, (f, a, c, { b }) => {
    if (c === b.z1 - 1 || f === 'top') return '#2c64b8';
    if (f === 'left') return a === b.x0 + 1 ? '#d4f0ff' : c > 28 ? '#8ccaf2' : '#6ab4ea';
    return c > 28 ? '#5a9ad6' : '#4a86c4';
  });
});
def('filing', 1, 1, 36, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 4, 14, 0, 30, M.grey, { tex: (f, a, c) => (f === 'left' && (c === 10 || c === 20) ? '#7d817e' : f === 'left' && (c === 6 || c === 16 || c === 26) && a >= 6 && a <= 9 ? '#4a4e56' : null) });
});
def('filingL', 1, 1, 36, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 12, 2, 14, 0, 30, M.grey, { tex: (f, a, c) => (f === 'right' && (c === 10 || c === 20) ? '#5e625f' : f === 'right' && (c === 6 || c === 16 || c === 26) && a >= 6 && a <= 9 ? '#2c2e32' : null) });
});
def('coffeeBar', 2, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 2, 14, 0, 16, M.white, { tex: (f, a, c) => (f === 'left' && (a === 10 || a === 21) ? '#b6b9b6' : f === 'left' && c === 12 && (a === 5 || a === 16 || a === 26) ? '#6e7374' : null) });
  box4(cv, ox, oy, 0, 32, 2, 15, 16, 18, M.walnut);
  box4(cv, ox, oy, 4, 13, 4, 11, 18, 33, M.black, { tex: (f, a, c) => (f === 'left' && c >= 22 && c <= 26 && a >= 6 && a <= 10 ? '#16171a' : f === 'left' && c === 30 && a === 6 ? '#ff5a4a' : null) });
  box4(cv, ox, oy, 7, 10, 10, 13, 18, 22, M.white);
  for (const [x, y] of [[17, 6], [20, 6], [23, 6]]) box4(cv, ox, oy, x, x + 2, y, y + 2, 18, 22, M.white, { tex: (f, a, c) => (c === 20 && f !== 'top' ? '#d97757' : null) });
  box4(cv, ox, oy, 26, 30, 5, 9, 18, 26, { hi: '#e2f0f2', top: '#c3dadf', left: '#7a4a2a', right: '#5a341c', edge: '#e2f0f2' });
});

// 화분: 산세베리아(세로 잎) / 둥근 덤불. 흰 화분
const SNAKE = (() => { // 잎 4장: [시작 열, 높이]
  const leaves = [[0, 13], [3, 19], [6, 16], [9, 11]], H = 20, W = 12;
  const rows = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [x0, h] of leaves) for (let j = 0; j < h; j++) {
    const y = H - 1 - j;
    if (j === h - 1) { rows[y][x0 + 1] = 'G'; continue; }
    rows[y][x0] = 'l'; rows[y][x0 + 1] = j % 4 === 2 ? 'y' : 'G'; rows[y][x0 + 2] = 'd';
  }
  return rows.map((r) => r.join(''));
})();
const LEAF_PAL = { l: '#6cbf5a', G: '#3f8f45', d: '#2a6534', y: '#9ad06a', o: '#14301a' };
def('plantSnake', 1, 1, 50, (cv, ox, oy) => {
  box4(cv, ox, oy, 4, 12, 4, 12, 0, 13, M.white, { tex: (f, a, c) => (f !== 'top' && c === 3 ? (f === 'left' ? '#b9bdba' : '#8e928f') : f === 'top' ? '#3a2a1e' : null) });
  place(cv, ox, oy, 8, 8, 12, SNAKE, LEAF_PAL);
});
function bushRows(w, h, seed = 1) { // 둥근 잎 덩어리: 빛 왼쪽 위, 잎 끝 몇 개 손으로
  const rows = [];
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) {
    let r = '';
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2), d = dx * dx + dy * dy;
      const bump = ((x * 7 + y * 3 + seed) % 5 === 0) ? 0.12 : 0;
      if (d > 1 - bump) { r += '.'; continue; }
      const l = -0.6 * dx - 0.8 * dy;
      r += l > 0.55 ? 'h' : l > 0.05 ? 'l' : l > -0.5 ? 'G' : 'd';
    }
    rows.push(r);
  }
  const out = rows.map((r) => [...r]);
  // 잎 결: 밝은 쪽에 짧은 하이라이트, 어두운 쪽에 그늘 점 (규칙 간격)
  for (let y = 2; y < h - 2; y += 3) for (let x = 2 + (y % 2) * 2; x < w - 2; x += 4) {
    const c = out[y][x];
    if (c === 'l') out[y][x] = 'h'; else if (c === 'G') out[y][x] = 'd';
  }
  return out.map((r) => r.join(''));
}
const BUSH_PAL = { h: '#8fd46a', l: '#5aa84a', G: '#3c8040', d: '#285a30' };
def('plantBush', 1, 1, 52, (cv, ox, oy) => {
  box4(cv, ox, oy, 4, 12, 4, 12, 0, 12, M.white, { tex: (f, a, c) => (f !== 'top' && c === 3 ? (f === 'left' ? '#b9bdba' : '#8e928f') : f === 'top' ? '#3a2a1e' : null) });
  box4(cv, ox, oy, 7, 9, 7, 9, 12, 20, M.bark);
  place(cv, ox, oy, 8, 8, 18, bushRows(22, 20, 3), BUSH_PAL);
});

// ── 클로드 서점 ───────────────────────────────────────────
const BOOK_M = [
  { top: '#e0b088', left: '#b5603e', right: '#86452d', hi: '#e0b088' },  // 테라코타
  { top: '#fbf5ea', left: '#e6d8bf', right: '#b8a88e', hi: '#fbf5ea' },  // 크림
  { top: '#7ea07a', left: '#3f6b4a', right: '#2b4a33', hi: '#7ea07a' },  // 숲초록
  { top: '#7a90b8', left: '#2e4a7a', right: '#203456', hi: '#7a90b8' },  // 남색
  { top: '#f0cc7a', left: '#c9952e', right: '#93691c', hi: '#f0cc7a' },  // 겨자
  { top: '#c27a6a', left: '#7a2a22', right: '#561c17', hi: '#c27a6a' },  // 진홍
  { top: '#d8b894', left: '#9a7652', right: '#6e5236', hi: '#d8b894' }   // 황갈
];
const goldBand = (z0, h) => (f, a, c) => (f !== 'top' && (c === z0 + h - 3) ? '#e8b84e' : null);
// 책 한 칸: 왼쪽 면(+Y)으로 책등이 보이는 줄. X 방향으로 x0..x1, 깊이 y0..y1, 바닥 z
function bookRowY(cv, ox, oy, x0, x1, y0, y1, z, seed) {
  let x = x0, i = 0;
  while (x < x1) {
    const w = 2 + ((seed + i * 5) % 3 === 0 ? 1 : 0);
    if (x + w > x1) break;
    const h = 9 + ((seed * 3 + i * 7) % 4);
    if ((seed + i) % 11 === 7) { x += 2; i++; continue; } // 빈칸
    const m = BOOK_M[(seed + i * 3) % BOOK_M.length];
    box4(cv, ox, oy, x, x + w, y0 + ((i + seed) % 3 === 0 ? 1 : 0), y1, z, z + h, m, { tex: goldBand(z, h), lip: false });
    x += w; i++;
  }
}
function bookRowX(cv, ox, oy, y0, y1, x0, x1, z, seed) {
  let y = y0, i = 0;
  while (y < y1) {
    const w = 2 + ((seed + i * 5) % 3 === 0 ? 1 : 0);
    if (y + w > y1) break;
    const h = 9 + ((seed * 3 + i * 7) % 4);
    if ((seed + i) % 11 === 7) { y += 2; i++; continue; }
    const m = BOOK_M[(seed + i * 3) % BOOK_M.length];
    box4(cv, ox, oy, x0 + ((i + seed) % 3 === 0 ? 1 : 0), x1, y, y + w, z, z + h, m, { tex: goldBand(z, h), lip: false });
    y += w; i++;
  }
}
// 키 큰 책장 2×1, 앞면 +Y (뒤 벽에 붙임)
def('shelfB', 2, 1, 72, (cv, ox, oy) => {
  const SH = [2, 18, 34, 50];
  box4(cv, ox, oy, 0, 32, 1, 3, 0, 66, M.walnutDk);
  box4(cv, ox, oy, 0, 2, 1, 14, 0, 66, M.walnut); box4(cv, ox, oy, 30, 32, 1, 14, 0, 66, M.walnut);
  for (const z of SH) box4(cv, ox, oy, 2, 30, 3, 14, z - 2, z, M.walnut);
  box4(cv, ox, oy, 0, 32, 1, 15, 64, 67, M.walnut, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 + 1 ? '#e8b84e' : null) });
  SH.forEach((z, k) => bookRowY(cv, ox, oy, 2, 30, 3, 13, z, k * 4 + 1));
});
// 키 큰 책장 1×2, 앞면 +X (왼쪽 벽에 붙임)
def('shelfL', 1, 2, 72, (cv, ox, oy) => {
  const SH = [2, 18, 34, 50];
  box4(cv, ox, oy, 1, 3, 0, 32, 0, 66, M.walnutDk);
  box4(cv, ox, oy, 1, 14, 0, 2, 0, 66, M.walnut); box4(cv, ox, oy, 1, 14, 30, 32, 0, 66, M.walnut);
  for (const z of SH) box4(cv, ox, oy, 3, 14, 2, 30, z - 2, z, M.walnut);
  box4(cv, ox, oy, 1, 15, 0, 32, 64, 67, M.walnut, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 + 1 ? '#e8b84e' : null) });
  SH.forEach((z, k) => bookRowX(cv, ox, oy, 2, 30, 3, 13, z, k * 4 + 3));
});
// 독서 책상 1×1: 호두나무 + 노트북(화면 +Y) + 초록 갓 은행 등
def('deskClaude', 1, 1, 40, (cv, ox, oy) => {
  for (const [x, y] of [[1, 2], [13, 2], [1, 12], [13, 12]]) box4(cv, ox, oy, x, x + 2, y, y + 2, 0, 13, M.walnutDk);
  box4(cv, ox, oy, 1, 15, 2, 14, 10, 13, M.walnut);
  box4(cv, ox, oy, 0, 16, 1, 15, 13, 15, M.walnut, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 ? '#e8b84e' : null) });
  decal(cv, ox, oy, 'top', 15, 3, 4, ['gggggggggg', 'gGGGGGGGGg', 'gGGGGGGGGg', 'gGGGGGGGGg', 'gGGGGGGGGg', 'gggggggggg'], { g: '#1f4a34', G: '#2f6b4a' });
  // 노트북: 바닥판 + 세운 화면
  box4(cv, ox, oy, 3, 12, 6, 11, 15, 16, M.greyDk);
  decal(cv, ox, oy, 'top', 16, 4, 7, ['ksksksksk', 'kkkkkkkkk', 'kkkkssskk'], { k: '#373a40', s: '#5e626a' });
  box(cv, ox, oy, { x0: 3, x1: 12, y0: 4, y1: 6, z0: 16, z1: 26 }, (f, a, c, { b }) => {
    if (f === 'left') {
      const S = SCR.claude, i = a - b.x0 - 0, j = b.z1 - 2 - c;
      if (a > b.x0 - 1 && i < S.rows[0].length - 1 && j >= 0 && j < S.rows.length && c > b.z0) return S.pal[S.rows[j][i]];
      return '#4a4e56';
    }
    return f === 'top' ? '#7c8088' : '#373a40';
  });
  // 은행 등: 황동 받침 + 초록 유리 갓
  box4(cv, ox, oy, 12, 15, 2, 5, 15, 16, M.brass);
  box4(cv, ox, oy, 13, 14, 3, 4, 16, 24, M.brass);
  box(cv, ox, oy, { x0: 10, x1: 16, y0: 2, y1: 6, z0: 23, z1: 27 }, (f, a, c, { b }) => (f === 'top' ? (a === b.x1 - 1 ? '#7fd49a' : '#2f8a5a') : c === b.z0 ? '#fff0b8' : f === 'left' ? '#24704a' : '#1a5236'));
  place(cv, ox, oy, 2.5, 12, 15, ['oooo', 'orro', 'occo', 'oooo'], { o: '#2a1a10', r: '#b5603e', c: '#f1e6d4' });
});
chairPair('chairClaude', { seat: M.leather, back: M.leather, base: M.walnutDk, accent: (f, a, c) => (f === 'left' && c > 15 && c < 24 && (a + c) % 4 === 0 ? '#c87a4c' : null) });
// 전시 테이블 2×2: 책 더미 + 펼친 책 + 황동 안내판
def('displayTable', 2, 2, 40, (cv, ox, oy) => {
  for (const [x, y] of [[3, 3], [27, 3], [3, 27], [27, 27]]) box4(cv, ox, oy, x, x + 2, y, y + 2, 0, 14, M.walnutDk);
  box4(cv, ox, oy, 2, 30, 2, 30, 11, 14, M.walnut);
  box4(cv, ox, oy, 1, 31, 1, 31, 14, 16, M.walnut, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 ? '#e8b84e' : null) });
  const stacks = [[5, 5, 4, 0], [12, 5, 3, 2], [20, 6, 5, 4], [6, 14, 3, 1], [22, 16, 4, 5], [6, 22, 2, 3], [14, 22, 3, 6]];
  for (const [x, y, n, s] of stacks) for (let k = 0; k < n; k++) {
    const m = BOOK_M[(s + k * 2) % BOOK_M.length], dx = (k % 2) ? 1 : 0;
    box4(cv, ox, oy, x + dx, x + dx + 7, y, y + 5, 16 + k * 2, 18 + k * 2, m, { lip: false });
  }
  decal(cv, ox, oy, 'top', 16, 13, 13, ['wwwwkwwwww', 'wssswksssw', 'wwwwkwwwww', 'wsswwkssww', 'wwwwkwwwww'], { w: '#fbf5ea', s: '#a8826a', k: '#b8a88e' });
  box4(cv, ox, oy, 25, 26, 24, 25, 16, 22, M.brass);
  box4(cv, ox, oy, 23, 28, 24, 25, 22, 27, M.brass);
});
// 황동 스탠드 조명 1×1
def('floorLamp', 1, 1, 64, (cv, ox, oy) => {
  box4(cv, ox, oy, 5, 11, 5, 11, 0, 2, M.brass);
  box4(cv, ox, oy, 7, 9, 7, 9, 2, 44, M.brass);
  box(cv, ox, oy, { x0: 3, x1: 13, y0: 3, y1: 13, z0: 42, z1: 54 }, (f, a, c, { b }) => (f === 'top' ? '#fff0c8' : c === b.z0 ? '#ffd38a' : c === b.z1 - 1 ? '#e8b84e' : f === 'left' ? '#f6e2b8' : '#d8bc8a'));
});
// 가죽 안락의자 (장식, 등받이 −Y)
def('armchair', 1, 1, 34, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 2, 14, 0, 10, M.leather);
  box4(cv, ox, oy, 2, 14, 2, 5, 10, 24, M.leather, { tex: (f, a, c) => (f === 'left' && (a + c) % 4 === 0 && c > 12 && c < 22 ? '#c87a4c' : null) });
  box4(cv, ox, oy, 2, 4, 5, 14, 10, 16, M.leather); box4(cv, ox, oy, 12, 14, 5, 14, 10, 16, M.leather);
  box4(cv, ox, oy, 4, 12, 5, 13, 10, 12, { hi: '#d88a5c', top: '#b8683e', left: '#96522f', right: '#723e22', edge: '#c87a4c' });
});
def('sideTable', 1, 1, 30, (cv, ox, oy) => {
  box4(cv, ox, oy, 7, 9, 7, 9, 0, 14, M.brass);
  box4(cv, ox, oy, 3, 13, 3, 13, 14, 16, M.walnut);
  box4(cv, ox, oy, 5, 9, 5, 8, 16, 21, { top: '#fbf5ea', left: '#d97757', right: '#b8603f', hi: '#fbf5ea' });
  box4(cv, ox, oy, 10, 12, 8, 10, 16, 19, M.cream);
});

// ── 제미나이 PC방 ─────────────────────────────────────────
def('deskGem', 1, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 3, 2, 14, 0, 14, M.gblack); box4(cv, ox, oy, 13, 15, 2, 14, 0, 14, M.gblack);
  box4(cv, ox, oy, 0, 16, 1, 15, 14, 16, M.gblack, { tex: (f, a, c, b) => (f === 'left' && c === b.z0 ? ['#ea4335', '#fbbc04', '#34a853', '#4285f4'][Math.floor(a / 4) % 4] : f === 'right' && c === b.z0 ? '#2a9cb4' : null) });
  monitorFront(cv, ox, oy, { x0: 1, x1: 13, y: 3, z0: 20, z1: 31, body: M.gblack, scr: 'gem', stand: M.gblack });
  // 유리 본체(+Y 면에 팬 빛)
  box(cv, ox, oy, { x0: 13, x1: 16, y0: 3, y1: 11, z0: 16, z1: 32 }, (f, a, c, { b }) => {
    if (f === 'top') return '#2c313b';
    if (f === 'right') { const r = (a - 4) % 4, k = Math.floor((c - 18) / 5); return c > 17 && c < 31 && r > 0 && r < 3 ? ['#3fc6dc', '#4285f4', '#34a853'][k % 3] : '#181b22'; }
    return '#101217';
  });
  decal(cv, ox, oy, 'top', 16, 2, 9, ['kkkkkkkkkk', 'kcbgykcbgk', 'kkkkkkkkkk'], { k: '#16181d', c: '#3fc6dc', b: '#4285f4', g: '#34a853', y: '#fbbc04' });
  decal(cv, ox, oy, 'top', 16, 13, 12, ['cc'], { c: '#3fc6dc' });
});
chairPair('chairGem', { seat: M.gblack, back: M.gblack, base: M.gblack, accent: (f, a, c, b) => (f === 'left' && (a === b.x0 + 2 || a === b.x1 - 3) && c > 14 ? '#3fc6dc' : f === 'left' && c >= 21 && c <= 23 && a > b.x0 + 3 && a < b.x1 - 4 ? '#24386a' : null) });
// 컵라면·과자 진열대 2×1 (앞면 +Y)
def('snackShelf', 2, 1, 60, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 1, 3, 0, 52, M.grey);
  box4(cv, ox, oy, 0, 2, 1, 14, 0, 52, M.white); box4(cv, ox, oy, 30, 32, 1, 14, 0, 52, M.white);
  for (const z of [2, 18, 34, 50]) box4(cv, ox, oy, 2, 30, 3, 14, z - 2, z, M.white);
  const CUP = [{ top: '#fbf5ea', left: '#ea4335', right: '#b03228', hi: '#ffffff' }, { top: '#fbf5ea', left: '#fbbc04', right: '#c48e00', hi: '#ffffff' }, { top: '#fbf5ea', left: '#f4f6f6', right: '#c4c8c8', hi: '#ffffff' }];
  for (let k = 0; k < 6; k++) { const m = CUP[k % 3]; box4(cv, ox, oy, 3 + k * 4.5 | 0, (3 + k * 4.5 | 0) + 4, 6, 10, 34, 42, m, { tex: (f, a, c) => (f !== 'top' && c === 37 ? '#ffffff' : null) }); }
  for (let k = 0; k < 6; k++) { const m = CUP[(k + 1) % 3]; box4(cv, ox, oy, 3 + k * 4.5 | 0, (3 + k * 4.5 | 0) + 4, 6, 10, 18, 26, m, { tex: (f, a, c) => (f !== 'top' && c === 21 ? '#ffffff' : null) }); }
  const BAG = [{ top: '#8ab4f8', left: '#4285f4', right: '#2a5ec0', hi: '#c4dcff' }, { top: '#ffe08a', left: '#fbbc04', right: '#c48e00', hi: '#fff2c4' }, { top: '#8ce0a4', left: '#34a853', right: '#23803c', hi: '#c4f0d0' }];
  for (let k = 0; k < 4; k++) { const m = BAG[k % 3]; box4(cv, ox, oy, 3 + k * 7, 3 + k * 7 + 6, 7, 10, 2, 13, m, { tex: (f, a, c) => (f === 'left' && c >= 6 && c <= 8 && a % 7 >= 2 && a % 7 <= 4 ? '#ffffff' : null) }); }
});
// 음료 냉장고 1×1 (유리문 +Y, 안에 병)
def('drinkFridge', 1, 1, 66, (cv, ox, oy) => {
  box(cv, ox, oy, { x0: 1, x1: 15, y0: 2, y1: 14, z0: 0, z1: 58 }, (f, a, c, { b }) => {
    if (f === 'top') return '#2c313b';
    if (f === 'right') return c > 52 ? '#1d7488' : '#181b22';
    if (c > 52) return a % 3 === 0 ? '#ffffff' : '#3fc6dc';
    if (a === b.x0 || a === b.x1 - 1 || c < 3 || c === 52) return '#20242c';
    const shelf = Math.floor((c - 3) / 12), cc = (c - 3) % 12;
    if (cc === 0) return '#9af0ff';
    const col = ['#ea4335', '#34a853', '#fbbc04', '#4285f4'][(Math.floor((a - 1) / 3) + shelf) % 4];
    const ba = (a - 1) % 3;
    if (ba < 2 && cc > 1 && cc < 9) return cc > 6 ? '#e8f2ff' : col;
    return a === b.x0 + 1 ? '#d4f6ff' : '#bfeefa';
  });
});
// 카운터 2×1 (앞 +Y): 검은 상판 + 청록 빛 띠 + 4색 점 + 계산 모니터
def('pcCounter', 2, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 2, 14, 0, 18, M.gblack, { tex: (f, a, c) => (f === 'left' && c === 3 ? '#3fc6dc' : f === 'left' && c === 10 && a >= 12 && a <= 19 && a % 2 === 0 ? ['#ea4335', '#fbbc04', '#34a853', '#4285f4'][(a - 12) / 2] : f === 'right' && c === 3 ? '#1d7488' : null) });
  box4(cv, ox, oy, 0, 32, 1, 15, 18, 20, M.white);
  monitorFront(cv, ox, oy, { x0: 18, x1: 28, y: 4, z0: 24, z1: 32, body: M.gblack, scr: 'gem', stand: M.gblack });
  box4(cv, ox, oy, 5, 9, 7, 11, 20, 22, M.brass);
});
// 온수기(컵라면용) 1×1
def('hotWater', 1, 1, 50, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 3, 13, 0, 18, M.gblack);
  box4(cv, ox, oy, 3, 13, 4, 12, 18, 38, M.white, { tex: (f, a, c) => (f === 'left' && c >= 24 && c <= 30 && a >= 6 && a <= 9 ? '#2c313b' : f === 'left' && c === 34 && a === 5 ? '#ea4335' : f === 'left' && c === 34 && a === 7 ? '#4285f4' : null) });
});
// 빈백 1×1 (장식)
def('beanbag', 1, 1, 22, (cv, ox, oy) => {
  place(cv, ox, oy, 8, 9, 0, bushRows(26, 14, 2).map((r) => r.replace(/h/g, 'a').replace(/l/g, 'b').replace(/G/g, 'c').replace(/d/g, 'e')), { a: '#8ae8ff', b: '#3fc6dc', c: '#2a9cb4', e: '#1d7488' });
});

// ── 로비·바깥 ────────────────────────────────────────────
def('lampPost', 1, 1, 84, (cv, ox, oy) => {
  box4(cv, ox, oy, 5, 11, 5, 11, 0, 4, M.greyDk);
  box4(cv, ox, oy, 7, 9, 7, 9, 4, 62, M.gblack);
  box4(cv, ox, oy, 4, 12, 4, 12, 62, 64, M.gblack);
  box(cv, ox, oy, { x0: 5, x1: 11, y0: 5, y1: 11, z0: 64, z1: 74 }, (f, a, c, { b }) => (f === 'top' ? '#2c313b' : c === b.z1 - 1 ? '#20242c' : f === 'left' ? (a === b.x0 + 1 ? '#fffbe0' : '#ffd77a') : '#f2b24a'));
  box4(cv, ox, oy, 4, 12, 4, 12, 74, 76, M.gblack);
});
def('signpost', 1, 1, 52, (cv, ox, oy) => {
  box4(cv, ox, oy, 7, 9, 7, 9, 0, 40, M.bark);
  box4(cv, ox, oy, 2, 15, 7, 9, 30, 38, M.wood, { tex: (f, a, c) => (f === 'left' && c === 34 && a > 3 && a < 13 && a % 3 !== 0 ? '#3a2416' : null) });
  box4(cv, ox, oy, 7, 9, 1, 13, 20, 27, M.wood, { tex: (f, a, c) => (f === 'right' && c === 23 && a > 2 && a < 11 && a % 3 !== 1 ? '#2a1a10' : null) });
});
def('stump', 1, 1, 20, (cv, ox, oy) => {
  box(cv, ox, oy, { x0: 4, x1: 12, y0: 4, y1: 12, z0: 0, z1: 9 }, (f, a, c, { b }) => {
    if (f === 'top') { const r = Math.max(Math.abs(a - 7.5), Math.abs(c - 7.5)); return r > 3 ? '#8a6a48' : r > 1.5 ? '#c9a678' : '#b08c5e'; }
    return f === 'left' ? (a % 3 === 0 ? '#3a281a' : '#523a26') : (a % 3 === 0 ? '#2a1c12' : '#3a281a');
  });
});
export const ROCK_ROWS = [
  '....oooooo....', '..ooaaabbboo..', '.oaaabbbbmmdo.', 'oaabbbbmmmmddo', 'oabbbmmmmmdddo', 'obbmmmmmddddko', '.okkddddddkko.', '..oooooooooo..'
];
export const ROCK_PAL = { o: '#14110e', a: '#a39d90', b: '#7f796e', m: '#5e5a52', d: '#44413b', k: '#2c2824' };
def('rockS', 1, 1, 16, (cv, ox, oy) => { place(cv, ox, oy, 8, 8, 0, ROCK_ROWS, ROCK_PAL); });
def('bush', 1, 1, 26, (cv, ox, oy) => { place(cv, ox, oy, 8, 9, 0, bushRows(28, 18, 5), BUSH_PAL); });
def('tree', 1, 1, 96, (cv, ox, oy) => {
  box4(cv, ox, oy, 6, 10, 6, 10, 0, 34, M.bark, { tex: (f, a, c) => (f !== 'top' && c % 7 === 3 && a % 2 ? '#3a281a' : null) });
  place(cv, ox, oy, 8, 8, 30, bushRows(40, 34, 7), BUSH_PAL);
  place(cv, ox, oy, 5, 7, 56, bushRows(24, 18, 2), BUSH_PAL);
});
// 나무 울타리 조각: 축 'x'(X로 뻗음, 1×1) / 'y'
def('fenceX', 1, 1, 24, (cv, ox, oy) => {
  for (const x of [1, 13]) box4(cv, ox, oy, x, x + 2, 7, 9, 0, 16, M.bark);
  for (const z of [6, 12]) box4(cv, ox, oy, 0, 16, 7, 9, z, z + 2, M.wood);
});
def('fenceY', 1, 1, 24, (cv, ox, oy) => {
  for (const y of [1, 13]) box4(cv, ox, oy, 7, 9, y, y + 2, 0, 16, M.bark);
  for (const z of [6, 12]) box4(cv, ox, oy, 7, 9, 0, 16, z, z + 2, M.wood);
});
// 정문 기둥 (등 달린 돌기둥)
def('gatePillar', 1, 1, 90, (cv, ox, oy) => {
  box4(cv, ox, oy, 3, 13, 3, 13, 0, 6, M.greyDk);
  box4(cv, ox, oy, 4, 12, 4, 12, 6, 62, { hi: '#a3abbd', top: '#767f94', left: '#5c6478', right: '#424859', edge: '#8c95a9' }, { tex: (f, a, c) => (f !== 'top' && c % 12 === 0 ? (f === 'left' ? '#4a5064' : '#343849') : null) });
  box4(cv, ox, oy, 3, 13, 3, 13, 62, 66, M.greyDk);
  box(cv, ox, oy, { x0: 5, x1: 11, y0: 5, y1: 11, z0: 66, z1: 76 }, (f, a, c, { b }) => (f === 'top' ? '#2c313b' : c === b.z1 - 1 ? '#20242c' : f === 'left' ? (a === b.x0 + 1 ? '#fffbe0' : '#ffd77a') : '#f2b24a'));
  box4(cv, ox, oy, 4, 12, 4, 12, 76, 78, M.gblack);
});

// ── 편의시설 임시 소품 (편의시설 그림이 오면 대체) ───────────
def('treadmill', 1, 2, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 3, 13, 4, 30, 0, 5, M.gblack, { tex: (f, a, c) => (f === 'top' && a > 4 && a < 11 ? (c % 3 ? '#2c313b' : '#3a404c') : null) });
  box4(cv, ox, oy, 3, 5, 3, 6, 5, 28, M.greyDk); box4(cv, ox, oy, 11, 13, 3, 6, 5, 28, M.greyDk);
  box4(cv, ox, oy, 3, 13, 2, 7, 28, 32, M.gblack, { tex: (f, a) => (f === 'left' && a > 5 && a < 11 ? '#3fc6dc' : null) });
});
def('weights', 1, 1, 34, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 4, 12, 0, 20, M.greyDk);
  for (const z of [8, 16]) for (const x of [3, 7, 11]) box4(cv, ox, oy, x, x + 3, 5, 11, z, z + 3, M.gblack);
});
def('bed', 1, 2, 30, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 15, 1, 31, 0, 8, M.walnut);
  box4(cv, ox, oy, 2, 14, 2, 30, 8, 12, M.white);
  box4(cv, ox, oy, 2, 14, 12, 30, 12, 13, M.navy);
  box4(cv, ox, oy, 3, 13, 3, 9, 12, 15, M.cream);
  box4(cv, ox, oy, 1, 15, 0, 2, 0, 22, M.walnut);
});
def('arcadeCab', 1, 1, 64, (cv, ox, oy) => {
  box(cv, ox, oy, { x0: 2, x1: 14, y0: 2, y1: 13, z0: 0, z1: 54 }, (f, a, c, { b }) => {
    if (f === 'top') return '#20242c';
    if (f === 'right') return c > 46 ? '#fbbc04' : (c === 30 || c === 31) ? '#3fc6dc' : '#181b22';
    if (c > 46) return a % 2 ? '#fbbc04' : '#ffe08a';
    if (c >= 32 && c <= 44 && a > b.x0 && a < b.x1 - 1) return (c + a) % 5 === 0 ? '#ffffff' : c > 40 ? '#3b78e8' : c > 35 ? '#34a853' : '#1f6b34';
    if (c >= 24 && c <= 27 && (a === 5 || a === 10)) return a === 5 ? '#ea4335' : '#4285f4';
    return c < 23 && a % 4 === 0 ? '#2c313b' : '#20242c';
  });
});

// ── 회사 로고 간판 (정면으로 보이게 화면 좌표로 그림: 벽 기울기에 안 찌그러짐) ─────
// 마스크: icons/*.svg를 36·32px로 16배 슈퍼샘플 래스터 후 50% 문턱값으로 자른 것(비율 그대로)
const MASK_GPT = [
  '.............######.................', '...........##########...............', '..........#####..#####..............', '.........###........########........',
  '........###........###########......', '........##........#####....####.....', '.......###......#####........###....', '....######....#####...........###...',
  '...######....####..............##...', '..####.##...###.......###......###..', '..###..##...##......#######....###..', '.###...##...##....###...#####..###..',
  '.##....##...##..####......####.###..', '###....##...##.######......#######..', '###....##...####....###......#####..', '###....##...###......####......###..',
  '###....##...##........####......###.', '.##....###..##........##.###.....##.', '.###....###.##........##..###....##.', '.###......####........##...##....###',
  '..###......####......###...##....###', '..#####......###....####...##....###', '..#######......######.##...##....###', '..###.####......####..##...##....##.',
  '..###..#####...###....##...##...###.', '..###....#######......##...##..###..', '..###......###.......###...##.####..', '...##..............####....######...',
  '...###...........#####....#####.....', '....###........#####......###.......', '.....####....#####........##........', '......###########........###........',
  '........########........###.........', '..............#####..#####..........', '...............##########...........', '.................######.............'
];
const MASK_CLAUDE = [
  '........###.....................', '.......####.......##............', '........####.....###............', '........####.....###............',
  '........#####....###....###.....', '.........####....###...#####....', '...##.....###....##....####.....', '...####...####...##...#####.....',
  '...#####...####..##..#####......', '....#####..####..##.#####.......', '.....######.############........', '.......#################........',
  '........###############.........', '..........############...#######', '...........####################.', '##########..################....',
  '.######################.........', '............################....', '...........####################.', '.........#############...#######',
  '........####.##########......##.', '......#####.###.########........', '.....####...##..##.###.###.......', '...####....##..##..###.###......',
  '....##....###..##...###..##.....', '.........###...##...###...##....', '........###....##....###...#....', '........##.....##.....###.......',
  '.......##.....###.....###.......', '..............###......#........', '..............###...............', '...............#................'
];
const MASK_GEM = (() => { // 4점 별 (24×24 부분만)
  const R = [
    '...............##...............', '...............##...............', '...............##...............', '..............####..............', '..............####..............',
    '.............######.............', '............########............', '...........##########...........', '..........############..........', '.........##############.........',
    '.......##################.......', '....########################....', '....########################....', '.......##################.......', '.........##############.........',
    '..........############..........', '...........##########...........', '............########............', '.............######.............', '..............####..............',
    '..............####..............', '...............##...............', '...............##...............', '...............##...............'
  ];
  return R.map((r) => r.slice(4, 28));
})();
// 간판 캔버스: 테두리(frame) 2px + 안쪽 하이라이트 1px + 바탕 + 로고, 오른쪽·아래 2px 두께(어두운 테두리색)로 벽에서 떠 있는 판
function plaqueCanvas(mask, { pad, frame, frameDk, hi, bg, color }) {
  const mw = mask[0].length, mh = mask.length;
  const iw = mw + pad * 2, ih = mh + pad * 2, W = iw + 4, H = ih + 4;
  const cv = new Canvas(W + 2, H + 2);
  const F = hex(frame), FD = hex(frameDk), HI = hex(hi), BG = hex(bg);
  for (let y = 0; y < H + 2; y++) for (let x = 0; x < W + 2; x++) {
    const inMain = x < W && y < H;
    if (!inMain) { if (x >= 2 && y >= 2) cv.set(x, y, FD); continue; }
    const edge = x < 2 || y < 2 || x >= W - 2 || y >= H - 2;
    if (edge) { cv.set(x, y, (x === 0 || y === 0) ? HI : F); continue; }
    if (x === 2 || y === 2) { cv.set(x, y, FD); continue; }
    const mx = x - 2 - pad, my = y - 2 - pad;
    const on = mx >= 0 && my >= 0 && mx < mw && my < mh && mask[my][mx] === '#';
    cv.set(x, y, on ? hex(color(mx, my, mw, mh)) : BG);
  }
  // 모서리 둥글게
  for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) cv.set(x, y, [0, 0, 0, 0]) || cv.clear(x, y);
  return cv;
}
export function logoSign(kind) {
  if (kind === 'gpt') return plaqueCanvas(MASK_GPT, { pad: 4, frame: '#1a1b1e', frameDk: '#0c0c0e', hi: '#4a4d52', bg: '#ffffff', color: () => '#0d0d0d' });
  if (kind === 'claude') return plaqueCanvas(MASK_CLAUDE, { pad: 5, frame: '#c08a2c', frameDk: '#6e4a14', hi: '#fff0b8', bg: '#f4ead8', color: () => '#d97757' });
  return plaqueCanvas(MASK_GEM, { pad: 6, frame: '#3fc6dc', frameDk: '#1d5a6a', hi: '#c4f6ff', bg: '#0c1630', color: (x, y, w, h) => {
    const dx = x - (w - 1) / 2, dy = y - (h - 1) / 2;
    if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? '#ea4335' : '#34a853';
    return dx < 0 ? '#fbbc04' : '#4285f4';
  } });
}

// ── 벽 장식 (벽면 기울기를 따르는 그림: 포스터·화이트보드 등) ─────
export const WALL_DEC = {
  // 양호실 붉은 십자 표지(9×8, 흰 판 + 붉은 십자 + 짙은 테)
  redCross: { rows: ['kkkkkkkkk', 'kwwwrwwwk', 'kwwwrwwwk', 'kwwrrrwwk', 'kwwrrrwwk', 'kwwwrwwwk', 'kwwwrwwwk', 'kkkkkkkkk'], pal: { k: '#3a3f46', w: '#f4f6f4', r: '#d23c30' } },
  whiteboard: { rows: [
    'ffffffffffffffffffffffffffffff', 'fwwwwwwwwwwwwwwwwwwwwwwwwwwwwf', 'fwbbbbbbwwwwwwwwwwwwwyyywwwwwf', 'fwwwwwwwwwwwkkkwwwwwwyyywwgggf',
    'fwbbbbwwwwwwkwkwwrrrwwwwwwgggf', 'fwwwwwwwwkkkkwkkkwwrwwwwwwwwwf', 'fwwrrwwwwkwwwwwwkwwrwwwwoowwwf', 'fwrwwrwwwkkkwwkkkwwrrrwwoowwwf',
    'fwrwwrwwwwwkwwkwwwwwwwwwwwwwwf', 'fwwrrwwwwwwkkkkwwwwbbbbbbbbwwf', 'fwwwwwwwwwwwwwwwwwwwwwwwwwwwwf', 'fwbbbbbbbbbbwwwwwwwwbbbbbwwwwf',
    'fwwwwwwwwwwwwwwwwwwwwwwwwwwwwf', 'ffffffffffffffffffffffffffffff', '....ss..................ss....'
  ], pal: { f: '#9a9fa0', w: '#f8faf8', b: '#4285f4', k: '#2c2e32', r: '#ea4335', y: '#ffd34a', g: '#7fd49a', o: '#ffa64a', s: '#6e7374' } },
  posterA: { rows: [ // 모던 포스터: 검정 바탕에 흰 원·줄
    'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwkkkkkkkkwk', 'kwkkwwwwkkwk', 'kwkwwkkwwkwk', 'kwkwkkkkwkwk', 'kwkwwkkwwkwk', 'kwkkwwwwkkwk', 'kwkkkkkkkkwk', 'kwkkkkkkkkwk', 'kwkggggkkkwk', 'kwkkkkkkkkwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'
  ], pal: { k: '#16171a', w: '#eef0ee', g: '#9da19e' } },
  posterB: { rows: [
    'kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kbbbbbbyybbk', 'kbbbbbbyybbk', 'kbbbbbbbbbbk', 'kbbggbbbbbbk', 'kbggggbbbbbk', 'kggggggbgggk', 'kggggggggggk', 'kwwwwwwwwwwk', 'kwkkkwkkwwwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'
  ], pal: { k: '#2c2e32', b: '#8ab4f8', y: '#ffd34a', g: '#5aa84a', w: '#f8faf8' } },
  clock: { rows: ['.kkkkk.', 'kwwkwwk', 'kwwkwwk', 'kwwkkkk', 'kwwwwwk', 'kwwwwwk', '.kkkkk.'], pal: { k: '#2c2e32', w: '#f8faf8' } },
  sticky: { rows: ['yyy.ggg', 'yyy.ggg', 'yyy.ggg', '...ooo.', '...ooo.', '...ooo.'], pal: { y: '#ffd34a', g: '#7fd49a', o: '#ffa64a' } },
  sconce: { rows: ['.cccc.', 'cyyyyc', 'cyWWyc', '.cyyc.', '..bb..', '..bb..', '.bbbb.'], pal: { c: '#c08a2c', y: '#ffd38a', W: '#fffbe0', b: '#8e621e' } },
  painting: { rows: [ // 금박 액자 풍경화
    'gggggggggggggggg', 'gGGGGGGGGGGGGGGg', 'gGsssssssssssyGg', 'gGsssssssssssssGg'.slice(0, 16), 'gGsssshhssssssGg', 'gGsshhhhhssmmsGg', 'gGhhhhhhhhmmmmGg', 'gGdddddddddddddg'.slice(0, 15) + 'g', 'gGddddwwddddddGg', 'gGGGGGGGGGGGGGGg', 'gggggggggggggggg'
  ], pal: { g: '#8e621e', G: '#e8b84e', s: '#e8c89a', y: '#fff0b8', h: '#6e8a5a', m: '#4a6a46', d: '#3f5a3a', w: '#d97757' } },
  neonPC: { rows: [ // 네온 'PC' 글씨 + 4색 점
    '.cccc...cccc.....', '.c...c.c.........', '.cccc..c.........', '.c.....c.........', '.c......cccc.....', '...........r.y.g.b'
  ], pal: { c: '#7fe6f6', r: '#ea4335', y: '#fbbc04', g: '#34a853', b: '#4285f4' } },
  gamePoster: { rows: [
    'cccccccccccc', 'cnnnnnnnnnnc', 'cnnnnyynnnnc', 'cnnnyyyynnnc', 'cnnnnyynnnnc', 'cnnbnnnnbnnc', 'cnbbbnnbbbnc', 'cnnnnnnnnnnc', 'cGGGGGGGGGGc', 'cgggggggggGc', 'cccccccccccc'
  ], pal: { c: '#3fc6dc', n: '#0c1630', y: '#fbbc04', b: '#4285f4', G: '#34a853', g: '#1f6b34' } },
  screenWide: { rows: [ // 로비 안내 화면
    'kkkkkkkkkkkkkkkkkkkkkk', 'knnnnnnnnnnnnnnnnnnnnk', 'knccccnnnnnnnnnnyyynnk', 'knnnnnnnnnnnnnnnnnnnnk', 'knwwwwwwwwwwnngggggnnk', 'knnnnnnnnnnnnnnnnnnnnk', 'knwwwwwwwnnnnnnggggnnk', 'knnnnnnnnnnnnnnnnnnnnk',
    'knwwwwwwwwwnnnnnnnnnnk', 'knnnnnnnnnnnnnnnnnnnnk', 'kkkkkkkkkkkkkkkkkkkkkk'
  ], pal: { k: '#16171a', n: '#0f2238', c: '#7ff6ff', y: '#ffd36a', w: '#b8d4e8', g: '#8cff9c' } }
};

// ── 추가: 회의 테이블·소파 (GPT 회의 구역, 제미나이 라운지) ─────────────
// 회의 테이블 2×2: 흰 상판(두께 2) + 크롬 다리 4개, 위에 노트북 2대(화면 +Y)·서류·머그
def('meetTable', 2, 2, 34, (cv, ox, oy) => {
  for (const [x, y] of [[4, 4], [26, 4], [4, 26], [26, 26]]) box4(cv, ox, oy, x, x + 2, y, y + 2, 0, 14, M.chrome);
  box4(cv, ox, oy, 2, 30, 2, 30, 14, 16, M.white, { tex: (f, a, c, b) => (f !== 'top' && c === b.z0 ? '#9a9fa0' : null) });
  decal(cv, ox, oy, 'top', 16, 6, 18, ['wwwwww', 'wkkkkw', 'wwwwww'], { w: '#c3c7c4', k: '#9ea3a0' });
  for (const x of [6, 18]) {
    box4(cv, ox, oy, x, x + 8, 8, 13, 16, 17, M.greyDk);
    box(cv, ox, oy, { x0: x, x1: x + 8, y0: 7, y1: 8, z0: 17, z1: 23 }, (f, a, c, { b }) => (f === 'left' ? (c === b.z1 - 1 || a === b.x0 || a === b.x1 - 1 ? '#4a4e56' : c > 19 ? '#3a3d42' : '#2c2e32') : f === 'top' ? '#7c8088' : '#373a40'));
  }
  place(cv, ox, oy, 24, 22, 16, ['.ooo.', 'owwwo', 'owwwoo', 'owwwo.', '.ooo.'], { o: '#1f2124', w: '#d97757' });
  place(cv, ox, oy, 9, 24, 16, ['.ooo.', 'owwwo', 'owwwoo', 'owwwo.', '.ooo.'], { o: '#1f2124', w: '#f4f6f6' });
});
// 쉘 의자(장식): 흰 좌판 + 크롬 다리, 등받이 방향 4가지
for (const [key, side] of [['shellN', 'n'], ['shellS', 's'], ['shellW', 'w'], ['shellE', 'e']]) {
  def(key, 1, 1, 26, (cv, ox, oy) => {
    box4(cv, ox, oy, 7, 9, 7, 9, 0, 8, M.chrome);
    box4(cv, ox, oy, 4, 12, 4, 12, 8, 10, M.white);
    const b = { n: [4, 12, 4, 6], s: [4, 12, 10, 12], w: [4, 6, 4, 12], e: [10, 12, 4, 12] }[side];
    box4(cv, ox, oy, b[0], b[1], b[2], b[3], 10, 20, M.white);
  });
}
// 소파 2×1 (등받이 −Y, 팔걸이 X 양끝, 쿠션 2개). m = 천, p = 테두리 빛 띠(없으면 null)
function sofaDef(key, m, p) {
  def(key, 2, 1, 32, (cv, ox, oy) => {
    box4(cv, ox, oy, 1, 31, 2, 15, 0, 3, M.black);
    box4(cv, ox, oy, 1, 31, 2, 15, 3, 10, m, { tex: (f, a, c) => (p && f === 'left' && c === 4 ? p : null) });
    box4(cv, ox, oy, 1, 31, 2, 6, 10, 24, m, { tex: (f, a, c) => (f === 'left' && (a === 16) ? m.right : null) });
    for (const x0 of [4, 16]) box4(cv, ox, oy, x0, x0 + 12, 6, 14, 10, 13, m, { tex: (f, a, c) => (f === 'top' && (a === x0 || a === x0 + 11) ? m.left : null) });
    box4(cv, ox, oy, 1, 4, 6, 15, 10, 17, m); box4(cv, ox, oy, 28, 31, 6, 15, 10, 17, m);
  });
}
sofaDef('officeSofa', { hi: '#b9c0c8', top: '#97a0aa', left: '#7c8590', right: '#5e6670', edge: '#a8b0b8' }, null);
sofaDef('gamerSofa', M.gblack, '#3fc6dc');
// 낮은 탁자 (제미나이 라운지): 검은 상판 + 청록 테두리, 위에 컵라면·게임패드
def('loungeTable', 1, 1, 20, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 3, 13, 0, 8, M.gblack, { tex: (f, a, c, b) => (f !== 'top' && c === b.z1 - 1 ? '#3fc6dc' : null) });
  box4(cv, ox, oy, 4, 8, 5, 9, 8, 13, M.white, { tex: (f, a, c) => (f !== 'top' && c === 11 ? '#ea4335' : f === 'top' ? '#f8e0a0' : null) });
  place(cv, ox, oy, 11, 9, 8, ['.oooooo.', 'okkbkkko', 'okyksgko', '.oo..oo.'], { o: '#0a0b0e', k: '#2c313b', b: '#4285f4', y: '#fbbc04', s: '#ea4335', g: '#34a853' });
});
