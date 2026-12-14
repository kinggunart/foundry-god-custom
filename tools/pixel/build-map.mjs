// 모험가 길드 본부 맵 조립: 바닥·외벽(배경), 칸막이 벽·소품(정렬용 스프라이트), 길찾기 격자, 자리 목록.
// 실행: node tools/pixel/build-map.mjs [--preview 파일.png]
// 출력: public/assets/guild/px/map/{bg.png, *.png, map.json}
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, grid, hex, preview } from './px.mjs';
import { box, outline, decal, propCanvas, trim, scr, T } from './iso.mjs';
import { FLOORS, rug } from './floors.mjs';
import { PROPS, renderProp, MAT, LINE } from './props-src.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../public/assets/guild/px/map');

export const GW = 24, GH = 20;          // 타일 수
const WALL_H = 72, PART_H = 30;          // 외벽·칸막이 높이(단위)
const MARGIN = 16;
export const OX = GH * T * 2 + MARGIN;   // 월드 원점(0,0,0)의 화면 위치
export const OY = WALL_H + 8 + MARGIN;
const CW = (GW + GH) * T * 2 + MARGIN * 2;
const CH = OY + (GW + GH) * T + 14 + MARGIN;

// ── 방 ───────────────────────────────────────────────────
export const ROOMS = [
  { id: 'throne', name: '길드장실', x0: 0, x1: 8, y0: 0, y1: 6, floor: 'goldStone' },
  { id: 'tavern', name: '주점', x0: 0, x1: 8, y0: 6, y1: 14, floor: 'tavern' },
  { id: 'hall', name: '의뢰 홀', x0: 8, x1: 18, y0: 0, y1: 14, floor: 'wood' },
  { id: 'gate', name: '정문 로비', x0: 18, x1: 24, y0: 0, y1: 20, floor: 'sand' },
  { id: 'bath', name: '온천', x0: 0, x1: 10, y0: 14, y1: 20, floor: 'bath' },
  { id: 'war', name: '작전실', x0: 10, x1: 18, y0: 14, y1: 20, floor: 'navy' }
];
const RUGS = [
  { x0: 1, x1: 4, y0: 2, y1: 6, f: rug(FLOORS.redCarpet) },
  { x0: 10, x1: 14, y0: 10, y1: 14, f: rug(FLOORS.woodDark) },
  { x0: 11, x1: 17, y0: 15, y1: 19, f: rug(FLOORS.navy) },
  { x0: 18, x1: 24, y0: 9, y1: 11, f: rug(FLOORS.redCarpet) }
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
put('plant', 8, 0); put('bookshelf', 9, 0); put('bookshelf', 11, 0); put('plant', 13, 0); put('board', 14, 0); put('plant', 17, 0);
put('mapTable', 11, 11); put('plant', 8, 13); put('plant', 17, 13);
stand('browse', 9, 1); stand('browse', 12, 1); stand('quest', 14, 1); stand('quest', 15, 1);
stand('map', 10, 12, 'down', 'right'); stand('map', 13, 11, 'up', 'left'); stand('map', 12, 13, 'up', 'right');

// 길드장실
put('dais', 1, 0, { bake: true });
{ const t = put('throne', 2, 0, { z: 6 }); seat('throne', t, 2, 0, { lift: 12, pose: 'throne' }); }
put('crystal', 0, 0); put('crystal', 4, 0); put('chest', 7, 0); put('plant', 6, 0);
put('bossDesk', 4, 3);
{ const c = put('chair', 4, 2); seat('work', c, 4, 2); }
put('armor', 0, 3); put('armor', 7, 5);

// 주점
put('bottleShelf', 0, 7); put('bar', 2, 7);
for (const gy of [7, 8, 9, 10]) { const s = put('stool', 3, gy); seat('bar', s, 3, gy, { face: 'up', dir: 'left' }); }
put('roundTable', 6, 8); put('roundTable', 6, 11);
for (const [gx, gy, dir] of [[5, 8, 'right'], [6, 7, 'left'], [5, 11, 'right'], [6, 10, 'left']]) { const s = put('stool', gx, gy); seat('table', s, gx, gy, { dir }); }
put('barrel', 0, 12); put('barrel', 0, 13); put('barrel', 1, 13); put('showcase', 7, 12); put('plant', 7, 6);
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
put('weaponRack', 10, 14); put('board', 15, 14); put('crates', 17, 14); put('armor', 17, 19); put('plant', 11, 19);

// 정문 로비
put('reception', 20, 4);
for (const gx of [20, 21]) { const c = put('chair', gx, 3); seat('work', c, gx, 3); }
put('armor', 23, 8); put('armor', 23, 11);
for (const gy of [13, 17]) { const b = put('bench', 20, gy); seat('bench', b, 20, gy, { lift: 4 }); seat('bench', b, 21, gy, { lift: 4 }); }
put('plant', 18, 0); put('plant', 23, 0); put('plant', 18, 19); put('plant', 23, 19); put('crates', 23, 4); put('barrel', 23, 5);
stand('guard', 22, 9, 'down', 'left'); stand('guard', 22, 10, 'down', 'left');

export const SPAWN = { tx: 23, ty: 9, exit: [26, 9.5] };

// ── 외벽 무늬 ────────────────────────────────────────────
const C = (s) => hex(s);
const PLASTER = { base: C('#f3e4c4'), shade: C('#e4d0a8'), beam: C('#8c5832'), beamHi: C('#a8683c') };
function wallTex(kind) {
  return (face, a, c, b) => {
    if (face === 'top') return MAT.woodDk.top;
    const z1 = b.z1, isR = face === 'right';
    if (c >= z1 - 4) return c === z1 - 1 ? MAT.woodDk.edge : isR ? MAT.woodDk.right : MAT.woodDk.left; // 윗보
    if (c < 2) return C('#4e2e1a'); // 걸레받이
    if (c < 20) { // 징두리 판벽
      if (c === 19) return isR ? MAT.wood.lipR : MAT.wood.lip;
      if (a % 16 === 0) return isR ? MAT.woodDk.right : MAT.woodDk.left;
      return isR ? MAT.wood.right : MAT.wood.left;
    }
    if (c < 22) return isR ? MAT.woodDk.right : MAT.woodDk.left; // 몰딩
    if (kind === 'red') { // 길드장실 벽지
      if (a % 8 === 0) return isR ? C('#c99a3a') : C('#e2b44e');
      return isR ? C('#8e2a2a') : C('#a83434');
    }
    if (kind === 'aqua') { // 온천 타일
      if (a % 6 === 0 || c % 6 === 0) return C('#e6fbff');
      return isR ? C('#6cb8c4') : C('#8fd8dc');
    }
    if (kind === 'plank') { // 주점 판자벽
      if (a % 5 === 0) return isR ? C('#653a20') : C('#7a4a2a');
      return isR ? C('#87502c') : C('#a06a3e');
    }
    // 회벽 + 목조 기둥
    if (a % 48 < 3) return a % 48 === 0 ? PLASTER.beamHi : PLASTER.beam;
    if (c === z1 - 5) return PLASTER.shade;
    return isR ? PLASTER.shade : PLASTER.base;
  };
}
const kindAlongBack = (X) => (X < 128 ? 'red' : 'plaster');
const kindAlongLeft = (Y) => (Y < 96 ? 'red' : Y < 224 ? 'plank' : 'aqua');

const DEC_PAL = {
  o: '#3a2216', x: '#8c5832', k: '#d89f62', g: '#9fd8f0', G: '#7fc0e8', H: '#e8fbff',
  r: '#c9463a', R: '#8e2a2a', K: '#f2c14e', b: '#3f6fb0', B: '#2a4a80', w: '#f4f0dc',
  l: '#e8603a', Y: '#f8b048', W: '#fff4b0', s: '#6c4a2a'
};
const WINDOW = [
  '....oooooo....', '..ooxxxxxxoo..', '.oxxggggggxxo.', '.oxgHggggggxo.',
  'oxgHggxxgggGxo', 'oxHgggxxggggxo', 'oxggggxxgggGxo', 'oxgggGxxggggxo', 'oxxxxxxxxxxxxo',
  'oxgHggxxggggxo', 'oxHgggxxgggGxo', 'oxggggxxggggxo', 'oxgggGxxgggGxo', 'oxggggxxggggxo',
  'oxggggxxggggxo', 'oxxxxxxxxxxxxo', 'okkkkkkkkkkkko', '.oooooooooooo.'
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
const MUGSIGN = ['oooooooooooo', 'osssssssssso', 'osKKKKKKsWso', 'osKwwwwKKsso', 'osKYYYYKsKso', 'osKYYYYKKsso', 'osKYYYYKssso', 'osKKKKKKssso', 'osssssssssso', 'oooooooooooo'];
// 뒷벽(Y=0, 왼쪽 면): [그림, X 시작, Z 바닥]
const BACK_DECALS = [
  [BANNER('r', 'R'), 18, 30], [CREST, 34, 50], [BANNER('r', 'R'), 58, 30], [TORCH, 96, 34], [WINDOW, 104, 30],
  [TORCH, 216, 50], [CREST, 230, 52], [WINDOW, 262, 30],
  [WINDOW, 298, 30], [BANNER('b', 'B'), 324, 30], [WINDOW, 352, 30], [TORCH, 342, 36]
];
// 옆벽(X=0, 오른쪽 면): [그림, Y 시작, Z 바닥]
const LEFT_DECALS = [
  [WINDOW, 20, 30], [BANNER('r', 'R'), 66, 30],
  [TORCH, 100, 36], [MUGSIGN, 112, 50], [MUGSIGN, 150, 50], [WINDOW, 188, 30],
  [WINDOW, 244, 30], [TORCH, 274, 36], [WINDOW, 286, 30]
];

// ── 그리기 ───────────────────────────────────────────────
function drawFloor(cv) {
  // 받침 석판(앞 두 면만)
  const slab = { hi: '#c2b28c', top: '#a89470', left: '#8a7656', right: '#6c5a40', edge: '#b4a07c' };
  box(cv, OX, OY, { x0: 0, x1: GW * T, y0: 0, y1: GH * T, z0: -12, z1: 0 }, (f, a, c) => (f === 'top' ? null : f === 'left' ? (c === -1 ? slab.edge : (a + c) % 16 === 0 ? slab.right : slab.left) : (c === -1 ? slab.left : (a - c) % 16 === 0 ? '#5a4a34' : slab.right)));
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const u = (px + 0.5 - OX) / 2, v = py + 0.5 - OY;
    const X = (u + v) / 2, Y = (v - u) / 2;
    if (X < 0 || Y < 0 || X >= GW * T || Y >= GH * T) continue;
    const gx = Math.floor(X / T), gy = Math.floor(Y / T), uu = Math.floor(X) - gx * T, vv = Math.floor(Y) - gy * T;
    const r = RUGS.find((q) => gx >= q.x0 && gx < q.x1 && gy >= q.y0 && gy < q.y1);
    const room = roomAt(gx, gy);
    const col = r ? r.f(gx, gy, uu, vv, r) : FLOORS[room.floor](gx, gy, uu, vv);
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
  const kind = 'plaster';
  box(cv, ox, oy, { x0: 0, x1: b.x1 - b.x0, y0: 0, y1: b.y1 - b.y0, z0: 0, z1: PART_H }, wallTex(kind));
  outline(cv, LINE.wood);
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
  const imgOf = (key) => (sprites[key] ||= renderProp(key));
  // 바닥에 굽는 소품(단상·온천탕)
  for (const p of P.filter((q) => q.bake)) {
    const s = imgOf(p.key); const [sx, sy] = scr(p.gx * T, p.gy * T, p.z);
    bg.blit(s.cv, OX + sx - s.ox, OY + sy - s.oy);
  }
  outline(bg, LINE.dark);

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
    preview(cv, Number(process.argv[pi + 2] || 1), '#1d3a36').save(process.argv[pi + 1]);
  }
}
