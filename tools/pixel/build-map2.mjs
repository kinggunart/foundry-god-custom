// 모험가 길드 본부 맵 v2: 엔터 더 건전 분위기의 어두운 석조 던전 + 현대 장비(모니터·PC·서버랙·벽면 화면).
// 원본 build-map.mjs와 배치·자리·길찾기는 같다. 실행: node tools/pixel/build-map2.mjs [--preview 파일.png 배율]
// 출력: public/assets/guild/px/map_v2/{bg.png, *.png, map.json}
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, grid, hex, preview } from './px.mjs';
import { box, outline, decal, propCanvas, trim, scr, T } from './iso.mjs';
import { FLOORS2, rug2 } from './floors2.mjs';
import { PROPS, renderProp, MAT, LINE2 } from './props2-src.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../public/assets/guild/px/map_v2');

export const GW = 24, GH = 20;          // 타일 수
const WALL_H = 72, PART_H = 30;          // 외벽·칸막이 높이(단위)
const MARGIN = 16;
export const OX = GH * T * 2 + MARGIN;   // 월드 원점(0,0,0)의 화면 위치
export const OY = WALL_H + 8 + MARGIN;
const CW = (GW + GH) * T * 2 + MARGIN * 2;
const CH = OY + (GW + GH) * T + 14 + MARGIN;

// ── 방 ───────────────────────────────────────────────────
export const ROOMS = [
  { id: 'throne', name: '길드장실', x0: 0, x1: 8, y0: 0, y1: 6, floor: 'throne' },
  { id: 'tavern', name: '주점', x0: 0, x1: 8, y0: 6, y1: 14, floor: 'tavern' },
  { id: 'hall', name: '의뢰 홀', x0: 8, x1: 18, y0: 0, y1: 14, floor: 'hall' },
  { id: 'gate', name: '정문 로비', x0: 18, x1: 24, y0: 0, y1: 20, floor: 'gate' },
  { id: 'bath', name: '온천', x0: 0, x1: 10, y0: 14, y1: 20, floor: 'bath' },
  { id: 'war', name: '작전실', x0: 10, x1: 18, y0: 14, y1: 20, floor: 'war' }
];
const RUGS = [
  { x0: 1, x1: 4, y0: 2, y1: 6, f: rug2(FLOORS2.carpet) },
  { x0: 10, x1: 14, y0: 10, y1: 14, f: rug2(FLOORS2.carpetDk) },
  { x0: 11, x1: 17, y0: 15, y1: 19, f: rug2(FLOORS2.carpetDk, hex('#2fb8d0'), hex('#14303a')) },
  { x0: 18, x1: 24, y0: 9, y1: 11, f: rug2(FLOORS2.carpet) }
];
const roomAt = (gx, gy) => ROOMS.find((r) => gx >= r.x0 && gx < r.x1 && gy >= r.y0 && gy < r.y1);

// ── 칸막이 벽 (문 칸은 비움) ─────────────────────────────
// X = L 선: y a..b / Y = L 선: x a..b. trim0/trim1: 다른 벽과 만나는 끝을 반 두께만큼 줄임
const WALLS = [
  { axis: 'x', L: 8, a: 0, b: 14, doors: [3, 10], trim1: true },
  { axis: 'x', L: 10, a: 14, b: 20, doors: [17], trim0: true },
  { axis: 'x', L: 18, a: 0, b: 20, doors: [6, 7, 16] },
  { axis: 'y', L: 6, a: 0, b: 8, doors: [5], trim1: true },
  { axis: 'y', L: 14, a: 0, b: 18, doors: [4, 9, 14], trim1: true }
];

// ── 소품 배치 [키, gx, gy, {z}] ──────────────────────────
const P = [];
const put = (key, gx, gy, o = {}) => { P.push({ key, gx, gy, z: o.z || 0, bake: !!o.bake }); return P.length - 1; };
const SEATS = [];
const seat = (kind, prop, gx, gy, o = {}) => SEATS.push({ kind, prop, tx: gx, ty: gy, face: o.face || 'down', dir: o.dir || 'right', pose: o.pose || 'sit', lift: o.lift ?? 6 });
const STAND = [];
const stand = (kind, gx, gy, face = 'up', dir = 'right') => STAND.push({ kind, tx: gx, ty: gy, face, dir });

// 의뢰 홀
for (const gy of [4, 9]) for (const gx of [9, 12, 15]) {
  put('desk', gx, gy);
  for (const dx of [0, 1]) { const c = put('chair', gx + dx, gy - 1); seat('work', c, gx + dx, gy - 1); }
}
put('plant', 8, 0); put('bookshelf', 9, 0); put('serverRack', 11, 0); put('serverRack', 12, 0); put('serverRack', 13, 0); put('board', 14, 0); put('serverRack', 16, 0); put('plant', 17, 0);
put('mapTable', 11, 11); put('plant', 8, 13); put('plant', 17, 13);
stand('browse', 9, 1); stand('browse', 12, 1); stand('quest', 14, 1); stand('quest', 15, 1);
stand('map', 10, 12, 'down', 'right'); stand('map', 13, 11, 'up', 'left'); stand('map', 12, 13, 'up', 'right');

// 길드장실
put('dais', 1, 0, { bake: true });
{ const t = put('throne', 2, 0, { z: 6 }); seat('throne', t, 2, 0, { lift: 12, pose: 'throne' }); }
put('chest', 7, 0); put('plant', 6, 0);
put('bossDesk', 4, 3);
{ const c = put('chair', 4, 2); seat('work', c, 4, 2); }

// 주점
put('bottleShelf', 0, 7); put('bar', 2, 7);
for (const gy of [7, 8, 9, 10]) { const s = put('stool', 3, gy); seat('bar', s, 3, gy, { face: 'up', dir: 'left' }); }
put('roundTable', 6, 8); put('roundTable', 6, 11);
for (const [gx, gy, dir] of [[5, 8, 'right'], [6, 7, 'left'], [5, 11, 'right'], [6, 10, 'left']]) { const s = put('stool', gx, gy); seat('table', s, gx, gy, { dir }); }
put('vending', 0, 11); put('barrel', 0, 12); put('barrel', 0, 13); put('barrel', 1, 13); put('showcase', 7, 12); put('plant', 7, 6);
stand('bartender', 1, 9, 'down', 'right');

// 온천
put('tub', 2, 15, { bake: true });
for (const [gx, gy] of [[2, 15], [4, 16], [3, 17]]) SEATS.push({ kind: 'soak', prop: null, tx: gx, ty: gy, face: 'down', dir: 'right', pose: 'soak', lift: 0 });
put('shower', 6, 14); put('shower', 7, 14); put('towels', 0, 14);
{ const s = put('sofa', 6, 18); seat('sofa', s, 6, 18, { lift: 4 }); seat('sofa', s, 7, 18, { lift: 4 }); }
put('plant', 0, 19); put('plant', 9, 19);
stand('shower', 6, 15, 'up', 'right'); stand('shower', 7, 15, 'up', 'right');

// 작전실
put('warTable', 13, 16);
for (const [gx, gy, face, dir] of [[12, 16, 'down', 'right'], [12, 17, 'down', 'right'], [13, 15, 'down', 'left'], [14, 15, 'down', 'left'], [15, 16, 'up', 'left'], [15, 17, 'up', 'left'], [13, 18, 'up', 'right'], [14, 18, 'up', 'right']]) stand('coop', gx, gy, face, dir);
put('weaponRack', 10, 14); put('board', 15, 14); put('crates', 17, 14); put('plant', 11, 19);

// 정문 로비
put('reception', 20, 4);
for (const gx of [20, 21]) { const c = put('chair', gx, 3); seat('work', c, gx, 3); }
for (const gy of [13, 17]) { const b = put('bench', 20, gy); seat('bench', b, 20, gy, { lift: 4 }); seat('bench', b, 21, gy, { lift: 4 }); }
put('plant', 18, 0); put('plant', 23, 0); put('plant', 18, 19); put('plant', 23, 19); put('crates', 23, 4); put('barrel', 23, 5);
stand('guard', 22, 9, 'down', 'left'); stand('guard', 22, 10, 'down', 'left');

export const SPAWN = { tx: 23, ty: 9, exit: [26, 9.5] };

// ── 외벽 무늬 v2: 어두운 석벽(어긋난 벽돌 줄) + 네온 띠 ─────────
const C = (s) => hex(s);
const hsh = (a, b, c = 0) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const WK = { // 벽 종류별 벽돌 색 [왼쪽 면 3톤, 위 하이라이트], [오른쪽 면 3톤, 하이라이트], 줄눈, 네온 [밝음, 번짐]
  stone: { L: ['#4a5064', '#454b5e', '#40465a', '#5a6176'], R: ['#343849', '#30343f', '#2c303b', '#3d4253'], m: '#1a1c24', neon: ['#7ff6ff', '#1f5866'] },
  red: { L: ['#5e2f2c', '#582b28', '#512724', '#70403a'], R: ['#43211f', '#3e1e1c', '#381a19', '#4f2a26'], m: '#1e1010', neon: ['#ffd36a', '#6a4a16'] },
  plank: { L: ['#5c3d29', '#563926', '#503423', '#6a4630'], R: ['#43291b', '#3e2619', '#382216', '#4d3020'], m: '#1f140e', neon: ['#ffb048', '#6a3a12'] },
  aqua: { L: ['#2f6560', '#2a5a56', '#26504d', '#4f8f88'], R: ['#22474a', '#1f4144', '#1b3a3d', '#2f5e60'], m: '#16302f', neon: ['#8cffe4', '#1f5a50'] }
};
const NEON_Z = 50;
function wallTex(kind) {
  const P = WK[kind] || WK.stone;
  return (face, a, c, info) => {
    if (face === 'top') return '#2a2e3b';
    const b = info.b, z1 = b.z1, isR = face === 'right', S = isR ? P.R : P.L;
    if (c >= z1 - 4) return c === z1 - 1 ? '#5c6478' : c === z1 - 4 ? '#14161c' : isR ? '#2a2e3b' : '#3b4052'; // 위 돌림띠
    if (c < 3) return c === 2 ? (isR ? '#20232c' : '#2a2e3b') : '#121318'; // 걸레받이
    if (z1 > 60 && c === NEON_Z) return isR ? P.neon[1] : P.neon[0]; // 네온 띠
    if (z1 > 60 && (c === NEON_Z - 1 || c === NEON_Z + 1)) return P.neon[1];
    if (kind === 'plank') { // 판자(세로)
      if (a % 6 === 0) return P.m;
      const t = hsh(Math.floor(a / 6), 1) % 3;
      if (a % 6 === 1) return S[3];
      if ((c + a * 7) % 23 === 0) return P.m;
      return S[t];
    }
    if (kind === 'aqua') { // 타일 6단위
      if (a % 6 === 0 || (c - 3) % 6 === 0) return P.m;
      if (a % 6 === 1 && (c - 3) % 6 === 5) return S[3];
      return S[hsh(Math.floor(a / 6), Math.floor((c - 3) / 6)) % 3];
    }
    // 벽돌: 줄 높이 6, 길이 16, 홀수 줄은 8 어긋남
    const row = Math.floor((c - 3) / 6), w = (c - 3) % 6;
    const off = row % 2 ? 8 : 0, col = Math.floor((a + off) / 16), al = (a + off) % 16;
    if (w === 0 || al === 0) return P.m;
    if (w === 5) return S[3];
    if (al === 15) return S[2];
    const t = hsh(row, col) % 3;
    if (hsh(row, col, 5) % 11 === 0 && al > 3 && al < 12 && w === 2 && (a % 3 === 0)) return P.m; // 금
    return S[t];
  };
}
const kindAlongBack = (X) => (X < 128 ? 'red' : 'stone');
const kindAlongLeft = (Y) => (Y < 96 ? 'red' : Y < 224 ? 'plank' : 'aqua');

const DEC_PAL = {
  o: '#100c12', x: '#5a3a24', k: '#8a5e34', l: '#e8603a', Y: '#f8b048', W: '#fff4b0',
  r: '#a8322a', R: '#641c1a', K: '#c9922e', b: '#2e4f8a', B: '#1d335c', w: '#e8dcc0',
  m: '#2a2e3b', n: '#0f2238', c: '#7ff6ff', v: '#8cff9c', y: '#ffd36a', p: '#ff8ab8', t: '#3f9e8a', T: '#24604f'
};
const SCREEN_CODE = [
  'oooooooooooooooo', 'ommmmmmmmmmmmmmo', 'omnnnnnnnnnnnnmo', 'omncccnyyynnnnmo', 'omnnnvvvvvnnnnmo', 'omnnnvvvncccnnmo',
  'omnnnnnnnnnnnnmo', 'omncccccnnnnnnmo', 'omnnnyyyyynnnnmo', 'omnnnnnnnnnnnnmo', 'ommmmmmmmmmmmmmo', 'oooooooooooooooo'
];
const SCREEN_GRAPH = [
  'oooooooooooooooo', 'ommmmmmmmmmmmmmo', 'omnnnnnnnnnnnnmo', 'omnyyyynnnnnvnmo', 'omnnnnnnnnnnvnmo', 'omnnnnnnnnvnvnmo',
  'omnnnnnvnnvnvnmo', 'omnnvnnvnnvnvnmo', 'omnnvnnvnnvnvnmo', 'omnccccccccccnmo', 'ommmmmmmmmmmmmmo', 'oooooooooooooooo'
];
const BANNER = (c, C2) => [
  'oooooooooo', 'oKKKKKKKKo', `o${c.repeat(8)}o`, `o${C2}${c.repeat(6)}${C2}o`, `o${c.repeat(3)}KK${c.repeat(3)}o`,
  `o${c.repeat(2)}KwwK${c.repeat(2)}o`, `o${c.repeat(2)}KwwK${c.repeat(2)}o`, `o${c.repeat(3)}KK${c.repeat(3)}o`,
  `o${c.repeat(8)}o`, `o${C2}${c.repeat(6)}${C2}o`, `o${c.repeat(8)}o`, 'oKKKKKKKKo', `o${c.repeat(8)}o`, `o${c.repeat(8)}o`,
  `.o${c.repeat(6)}o.`, `..o${c.repeat(4)}o..`, `...o${c.repeat(2)}o...`, '....oo....'
];
const TORCH = ['..ll..', '.lYYl.', '.lYWYl', 'lYWWYl', '.lYYl.', '..oo..', '.okko.', '.okko.', '..oo..', '..oo..', '.oooo.', '..oo..'];
const CREST = [
  'oooooooooooo', 'oKKKKKKKKKKo', 'oKbbbbwbbbKo', 'oKbbbbwbbbKo', 'oKbbbwwwbbKo', 'oKbbbbwbbbKo',
  'oKbbbbwbbbKo', '.oKbbbwbbKo.', '.oKbbbbbbKo.', '..oKbbbbKo..', '...oKKKKo...', '....oooo....'
];
const NEON_MUG = [ // 주점 네온 간판(벽에 직접 붙은 관)
  '.YYYYYYYY....', 'YWWWWWWWWY...', 'Y........YYY.', 'Y........Y..Y', 'Y........Y..Y', 'Y........YYY.', 'Y........Y...', 'YWWWWWWWWY...', '.YYYYYYYY....'
];
// 뒷벽(Y=0, 왼쪽 면): [그림, X 시작, Z 바닥]
const BACK_DECALS = [
  [BANNER('r', 'R'), 18, 26], [CREST, 34, 54], [BANNER('r', 'R'), 58, 26], [TORCH, 92, 30], [SCREEN_GRAPH, 102, 30],
  [CREST, 230, 54], [TORCH, 276, 54],
  [SCREEN_CODE, 296, 28], [BANNER('b', 'B'), 324, 26], [TORCH, 342, 30], [SCREEN_GRAPH, 354, 28]
];
// 옆벽(X=0, 오른쪽 면): [그림, Y 시작, Z 바닥]
const LEFT_DECALS = [
  [SCREEN_CODE, 18, 28], [BANNER('r', 'R'), 66, 26],
  [TORCH, 100, 30], [NEON_MUG, 194, 34], [TORCH, 212, 30],
  [BANNER('t', 'T'), 244, 26], [TORCH, 270, 30], [BANNER('t', 'T'), 286, 26]
];

// 보라 금지: 소품 원본에 남은 보라 계열은 청록으로 돌린다(색 단위 치환, 축소·양자화 없음)
function dePurple(cv) {
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
    const [r, g, b, a] = cv.get(x, y);
    if (!a) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 30 || mx !== b && mx !== r) continue;
    let h = mx === r ? ((g - b) / d) % 6 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    if (h < 255 || h > 320) continue;
    cv.set(x, y, [Math.round(mn * 0.8), Math.round((r + b) / 2 * 0.85), Math.round(b * 0.8), a]); // 같은 밝기대의 청록
  }
}

// ── 그리기 ───────────────────────────────────────────────
function drawFloor(cv) {
  // 받침 석판(앞 두 면만)
  const slab = { hi: '#5c6478', top: '#3b4052', left: '#2a2e3b', right: '#1d2029', edge: '#454b5f' };
  box(cv, OX, OY, { x0: 0, x1: GW * T, y0: 0, y1: GH * T, z0: -12, z1: 0 }, (f, a, c) => (f === 'top' ? null : f === 'left' ? (c === -1 ? slab.edge : (a + c) % 16 === 0 ? '#1d2029' : slab.left) : (c === -1 ? slab.left : (a - c) % 16 === 0 ? '#14161c' : slab.right)));
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const u = (px + 0.5 - OX) / 2, v = py + 0.5 - OY;
    const X = (u + v) / 2, Y = (v - u) / 2;
    if (X < 0 || Y < 0 || X >= GW * T || Y >= GH * T) continue;
    const gx = Math.floor(X / T), gy = Math.floor(Y / T), uu = Math.floor(X) - gx * T, vv = Math.floor(Y) - gy * T;
    const r = RUGS.find((q) => gx >= q.x0 && gx < q.x1 && gy >= q.y0 && gy < q.y1);
    const room = roomAt(gx, gy);
    const col = r ? r.f(gx, gy, uu, vv, r) : FLOORS2[room.floor](gx, gy, uu, vv);
    cv.set(px, py, col);
  }
  // 방 경계 바닥에 얇은 문턱선(재질이 바뀌는 곳)
}
function drawOuterWalls(cv) {
  // 뒷벽 Y=0 (왼쪽 면이 보임) — 구간별로 벽지 바꿈
  const segs = [[0, 128], [128, GW * T]];
  for (const [a, b] of segs) box(cv, OX, OY, { x0: a, x1: b, y0: -6, y1: 0, z0: 0, z1: WALL_H }, wallTex(kindAlongBack(a)));
  const lsegs = [[-6, 96], [96, 224], [224, GH * T]];
  for (const [a, b] of lsegs) box(cv, OX, OY, { x0: -6, x1: 0, y0: a, y1: b, z0: 0, z1: WALL_H }, wallTex(kindAlongLeft(Math.max(0, a))));
  for (const [g, a, z] of BACK_DECALS) decal(cv, OX, OY, 'left', 0, a, z, g, DEC_PAL);
  for (const [g, a, z] of LEFT_DECALS) decal(cv, OX, OY, 'right', 0, a, z, g, DEC_PAL);
}

function wallSegments() {
  const out = [];
  const th = 2; // 반 두께(단위)
  for (const w of WALLS) {
    const runs = [];
    let s = null;
    for (let t = w.a; t <= w.b; t++) {
      const open = t === w.b || w.doors.includes(t);
      if (!open && s === null) s = t;
      if (open && s !== null) { runs.push([s, t]); s = null; }
    }
    for (const [s0, s1] of runs) {
      let a0 = s0 * T, a1 = s1 * T;
      if (w.trim0 && s0 === w.a) a0 += th;
      if (w.trim1 && s1 === w.b) a1 -= th;
      const L = w.L * T;
      const b = w.axis === 'x' ? { x0: L - th, x1: L + th, y0: a0, y1: a1 } : { x0: a0, x1: a1, y0: L - th, y1: L + th };
      out.push({ ...b, axis: w.axis });
    }
  }
  return out;
}
function renderWall(b) {
  const fx = Math.ceil((b.x1 - b.x0) / T) + 1, fy = Math.ceil((b.y1 - b.y0) / T) + 1;
  const { cv, ox, oy } = propCanvas(fx, fy, PART_H + 4);
  const kind = 'stone';
  box(cv, ox, oy, { x0: 0, x1: b.x1 - b.x0, y0: 0, y1: b.y1 - b.y0, z0: 0, z1: PART_H }, wallTex(kind));
  outline(cv, LINE2);
  return trim(cv, ox, oy);
}

// ── 길찾기 격자 ──────────────────────────────────────────
function navGrid() {
  const block = Array.from({ length: GH }, () => Array(GW).fill(0));
  P.forEach((p) => {
    const d = PROPS[p.key];
    for (let y = p.gy; y < p.gy + d.fy; y++) for (let x = p.gx; x < p.gx + d.fx; x++) if (y < GH && x < GW) block[y][x] = 1;
  });
  // 가장자리 막힘: e[y][x] = (x,y)→(x+1,y) 막힘, s[y][x] = (x,y)→(x,y+1) 막힘
  const e = Array.from({ length: GH }, () => Array(GW).fill(0));
  const s = Array.from({ length: GH }, () => Array(GW).fill(0));
  for (const w of WALLS) for (let t = w.a; t < w.b; t++) {
    if (w.doors.includes(t)) continue;
    if (w.axis === 'x') e[t][w.L - 1] = 1; else s[w.L - 1][t] = 1;
  }
  return { block: block.map((r) => r.join('')), e: e.map((r) => r.join('')), s: s.map((r) => r.join('')) };
}

// ── 정렬: 겹치는 정적 스프라이트끼리 위상 정렬 ───────────
function behind(A, B) { // A가 B 뒤에 있으면 true
  if (A.fp[1] <= B.fp[0]) return true;
  if (B.fp[1] <= A.fp[0]) return false;
  if (A.fp[3] <= B.fp[2]) return true;
  if (B.fp[3] <= A.fp[2]) return false;
  return (A.fp[0] + A.fp[2]) < (B.fp[0] + B.fp[2]);
}
const overlap = (A, B) => A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h;
function topoSort(list) {
  const n = list.length, adj = Array.from({ length: n }, () => []), indeg = Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (!overlap(list[i], list[j])) continue;
    const [a, b] = behind(list[i], list[j]) ? [i, j] : [j, i];
    adj[a].push(b); indeg[b]++;
  }
  const key = (i) => list[i].fp[0] + list[i].fp[2];
  const ready = []; for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
  const order = [];
  while (ready.length) {
    ready.sort((a, b) => key(a) - key(b));
    const i = ready.shift(); order.push(i);
    for (const j of adj[i]) if (!--indeg[j]) ready.push(j);
  }
  if (order.length !== n) throw new Error('정렬 순환: ' + (n - order.length));
  return order.map((i) => list[i]);
}

// ── 빌드 ─────────────────────────────────────────────────
export function build() {
  fs.mkdirSync(OUT, { recursive: true });
  const bg = new Canvas(CW, CH);
  drawFloor(bg);
  drawOuterWalls(bg);
  const sprites = {};
  const imgOf = (key) => (sprites[key] ||= (() => { const s = renderProp(key); dePurple(s.cv); return s; })());
  // 바닥에 굽는 소품(단상·온천탕)
  for (const p of P.filter((q) => q.bake)) {
    const s = imgOf(p.key); const [sx, sy] = scr(p.gx * T, p.gy * T, p.z);
    bg.blit(s.cv, OX + sx - s.ox, OY + sy - s.oy);
  }
  outline(bg, LINE2);

  const statics = [];
  P.forEach((p, idx) => {
    if (p.bake) return;
    const s = imgOf(p.key), d = PROPS[p.key];
    const [sx, sy] = scr(p.gx * T, p.gy * T, p.z);
    statics.push({ id: 'p' + idx, prop: idx, img: p.key, x: OX + sx - s.ox, y: OY + sy - s.oy, w: s.cv.w, h: s.cv.h, fp: [p.gx, p.gx + d.fx, p.gy, p.gy + d.fy] });
  });
  wallSegments().forEach((b, i) => {
    const s = renderWall(b); const key = 'wall' + i; sprites[key] = s;
    const [sx, sy] = scr(b.x0, b.y0, 0);
    statics.push({ id: key, prop: null, img: key, x: OX + sx - s.ox, y: OY + sy - s.oy, w: s.cv.w, h: s.cv.h, fp: [b.x0 / T, b.x1 / T, b.y0 / T, b.y1 / T] });
  });
  const sorted = topoSort(statics);
  const indexOfProp = new Map(sorted.map((s, i) => [s.prop, i]));

  for (const [k, s] of Object.entries(sprites)) s.cv.save(path.join(OUT, k + '.png'));
  bg.save(path.join(OUT, 'bg.png'));

  const nav = navGrid();
  const seats = SEATS.map((s, i) => ({ id: 's' + i, ...s, room: roomAt(s.tx, s.ty).id, after: s.prop == null ? null : sorted[indexOfProp.get(s.prop)].id, prop: undefined }));
  const stands = STAND.map((s, i) => ({ id: 'st' + i, ...s, room: roomAt(s.tx, s.ty).id }));
  const map = {
    version: 1, tile: T, gw: GW, gh: GH, ox: OX, oy: OY, width: CW, height: CH,
    rooms: ROOMS.map(({ floor, ...r }) => r), spawn: SPAWN, nav,
    statics: sorted.map(({ prop, ...s }) => s),
    seats, stands
  };
  fs.writeFileSync(path.join(OUT, 'map.json'), JSON.stringify(map));
  return { map, bg, sprites, sorted };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const { map, bg, sprites, sorted } = build();
  console.log(`map ${map.width}x${map.height} statics ${map.statics.length} seats ${map.seats.length} stands ${map.stands.length} (${Date.now() - t0}ms)`);
  const pi = process.argv.indexOf('--preview');
  if (pi > 0) {
    const { frame, CLASSES } = await import('./build-chars.mjs');
    const cv = new Canvas(bg.w, bg.h);
    cv.blit(bg, 0, 0);
    const keys = Object.keys(CLASSES);
    const chars = [];
    map.seats.forEach((s, i) => { if (i % 2 === 0 || s.kind === 'throne') chars.push({ s, k: keys[i % keys.length] }); });
    map.stands.forEach((s, i) => { if (i % 3 === 0) chars.push({ s, k: keys[(i + 4) % keys.length], stand: true }); });
    const drawChar = ({ s, k, stand }) => {
      const sit = !stand && s.pose !== 'soak';
      let f = frame(k, { back: s.face === 'up', sit });
      const [sx, sy] = scr((s.tx + 0.5) * T, (s.ty + 0.5) * T);
      const x = OX + sx - 20, y = OY + sy - 44 - (stand ? 0 : s.lift);
      if (s.pose === 'soak') { const g = new Canvas(f.w, 30); for (let yy = 0; yy < 30; yy++) for (let xx = 0; xx < f.w; xx++) g.set(xx, yy, f.get(xx, yy)); cv.blit(g, x, y + 8); return; }
      cv.blit(f, x, y, s.dir === 'left');
    };
    for (const st of sorted) {
      cv.blit(sprites[st.img].cv, st.x, st.y);
      chars.filter((c) => !c.stand && c.s.after === st.id).forEach(drawChar);
    }
    chars.filter((c) => c.stand || c.s.after == null).forEach(drawChar);
    preview(cv, Number(process.argv[pi + 2] || 1), '#0b0a10').save(process.argv[pi + 1]);
  }
}
