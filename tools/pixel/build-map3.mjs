// 모험가 길드 본부 맵 v3 (붙인 방판): 방들이 벽을 맞대고 한 건물로 붙어 있다. 복도·빈 틈 없음, 방끼리는 맞닿은 벽의 문으로 오간다.
// 건물 바깥 뒤(−Y)·왼쪽(−X) 테두리 벽만 높고(72), 방 사이 칸막이와 앞 바깥 벽은 낮다(14). 기둥 없음.
// 로비 뒤 높은 바깥벽에 FLEXUS 엠블럼 C 간판, 그 벽 뒤 바깥에 채석장(광산). 건물 둘레는 바깥 땅(멀수록 어둡지만 아주 검지는 않게).
// 바닥: 로비 슬레이트+황동, GPT 포세린, 클로드 헤링본, 현관·서버실 테라조 (map3-tiles.mjs = tile-mockups.py 그대로)
// 원본 v2 파일·공용 모듈은 고치지 않고 가져다 쓴다.
// 실행: node tools/pixel/build-map3.mjs [--preview 파일.png 배율]
// 출력: public/assets/guild/px/map_v3/{bg.png, *.png, map.json}
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Canvas, hex, preview } from './px.mjs';
import { box, outline, decal, propCanvas, trim, scr, T } from './iso.mjs';
import { PROPS, renderProp, LINE2 } from './props2-src.mjs';
import { place } from './props-src.mjs';
import { logoSign, WALL_DEC } from './map3-props.mjs';
import { WALLS as AMEN_WALLS } from './amenity-rooms.mjs';
import { PORC, TERR, HERR, SLATE, drawEmblemC } from './map3-tiles.mjs';
import { trainSprites, isoShear } from './map3-train.mjs';
import { pondSprite } from './map3-pond.mjs';
import { infirmarySprites } from './map3-infirmary.mjs';
import { questSprites, NOTE_SLOTS, BOARD as QB_PLANE } from './map3-quest.mjs';
import { ringSprites, RING_PARTS, RING_H } from './map3-ring.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PX = path.resolve(HERE, '../../public/assets/guild/px');
const OUT = path.join(PX, 'map_v3');

// ── 배치(설계 좌표, 타일). DX·DY만큼 밀어 바깥 땅 여백을 만든다 ─────────
const DX = 5, DY = 17; // 광산이 로비 뒤(−Y 12칸)에 있어 위쪽 여백이 크다 (2026-12-14: 채석장 세로 14→12칸이라 19→17)
const H_OUT = 72, H_TALL = 44, H_LOW = 14, WALL_T = 6;
// 방: rects 합집합 − cut. 방끼리 벽을 맞대고 붙는다(빈 틈 없음). 바깥 테두리만 들쭉날쭉.
const ROOM_DEF = [
  { id: 'gpt', name: 'GPT 팀', rects: [[0, 10, 0, 6]], kind: 'in', floor: 'porc', wall: 'gpt' },
  { id: 'lobby', name: '로비', rects: [[10, 22, 0, 10]], kind: 'in', floor: 'slate', wall: 'stone' },
  // 서버실(25~30 × 6~10)은 없애고 클로드 팀이 그 자리까지 넓게 쓴다(8×10)
  { id: 'claude', name: '클로드 팀', rects: [[22, 30, 0, 10]], kind: 'in', floor: 'herr', wall: 'claude' },
  { id: 'gym', name: '체력단련실', rects: [[30, 36, 0, 8]], kind: 'in', floor: 'pack', wall: 'gym' },
  { id: 'bath', name: '온천', rects: [[36, 44, 0, 6]], kind: 'in', floor: 'pack', wall: 'bath' },
  { id: 'arcade', name: '오락실', rects: [[36, 46, 6, 12]], kind: 'in', floor: 'pack', wall: 'arcade' },
  { id: 'nap', name: '양호실', rects: [[30, 36, 8, 18]], kind: 'in', floor: 'pack', wall: 'nap' },
  { id: 'gemini', name: '제미나이 팀', rects: [[0, 10, 6, 13]], cut: [[7, 10, 12, 13]], kind: 'in', floor: 'gemini', wall: 'gemini' },
  { id: 'garden', name: '정원', rects: [[10, 18, 10, 16]], kind: 'out', bld: true, floor: 'pack' },
  { id: 'gate', name: '현관', rects: [[18, 22, 10, 16]], kind: 'in', floor: 'terr', wall: 'stone' },
  { id: 'cafeteria', name: '식당', rects: [[22, 30, 10, 16]], kind: 'in', floor: 'pack', wall: 'cafe' },
  // 로비 뒤 벽에서 2칸 띄운 바깥 채석장 터(절벽·울타리 한 틀)를 셋으로 나눔: 왼쪽 = 대련실(복싱 링), 가운데 = 대장간(예전 야외 훈련장), 오른쪽 = 광산.
  // 사이는 절벽 등성이(15열·22열)로 완전히 막힘. 로비 뒷문 셋: 10열 → 대련실, 20열 → 대장간, 21열 → 광산 (각 흙길, 로비 벽 뒤에 가려짐)
  // 2026-12-14: 대련실↔훈련장 자리 바꿈 + 세로를 줄여 정사각형 느낌(안쪽: 대련실 8×8, 훈련장 6×8, 광산 7×8). 예전: 훈련장 [8,16,-14,-2] · 대련실 [16,22,-14,-2] · 광산 [22,30,-14,-2]
  // 2026-12-14: 훈련장 → 대장간(이름·소품만 바꿈, 방 id 'training'은 다른 코드가 써서 그대로)
  { id: 'training', name: '대장간', rects: [[15, 22, -11, -2], [20, 21, -2, 0]], kind: 'out', floor: 'train' },
  { id: 'spar', name: '대련실', rects: [[6, 15, -11, -2], [10, 11, -2, 0]], kind: 'out', floor: 'spar' },
  { id: 'mine', name: '광산', rects: [[22, 30, -11, -2], [21, 22, -2, 0], [22, 24, -2, -1]], kind: 'out', floor: 'mine' }
];
const MAXX = Math.max(...ROOM_DEF.flatMap((r) => r.rects.map((q) => q[1])));
const MAXY = Math.max(...ROOM_DEF.flatMap((r) => r.rects.map((q) => q[3])));
export const GW = MAXX + DX + 5, GH = MAXY + DY + 5;
const inR = (q, x, y) => x >= q[0] && x < q[1] && y >= q[2] && y < q[3];
export const ROOMS = ROOM_DEF.map((r) => {
  const xs = r.rects.flatMap((q) => [q[0], q[1]]), ys = r.rects.flatMap((q) => [q[2], q[3]]);
  const has = (x, y) => r.rects.some((q) => inR(q, x, y)) && !(r.cut || []).some((q) => inR(q, x, y));
  const m = r.rects[0], main = { x0: m[0] + DX, x1: m[1] + DX, y0: m[2] + DY, y1: m[3] + DY }; // 첫 사각형 = 본채(광산 절벽 틀)
  return { ...r, main, has: (gx, gy) => has(gx - DX, gy - DY), x0: Math.min(...xs) + DX, x1: Math.max(...xs) + DX, y0: Math.min(...ys) + DY, y1: Math.max(...ys) + DY };
});
const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
const QUARRY = new Set(['mine', 'training', 'spar']); // 절벽·울타리로 두른 바깥 터(바깥 땅과 안 이어짐)
// 2026-12-14: 바깥 절벽을 한 줄로 — 뒤 줄(ly 0)·왼쪽 줄(lx 0)은 방에서 빼서 바깥 땅으로. 터 좌표(lx/ly)는 그대로 쓰려고 틀은 한 칸 밖에서 시작
const QR = { x0: ROOM.spar.main.x0 - 1, x1: ROOM.mine.main.x1, y0: ROOM.mine.main.y0 - 1, y1: ROOM.mine.main.y1 }; // 터 전체 틀(25×10, lx 0·ly 0은 바깥)
const YARD = { id: 'yard', name: '바깥', kind: 'yard', floor: 'yard', x0: 0, x1: GW, y0: 0, y1: GH };
const ALL = [...ROOMS, YARD];
const IDX = Object.fromEntries(ALL.map((r, i) => [r.id, i]));

// 칸 → 구역 (-1 = 아직 없음). 바깥은 빛 계산 뒤에 채운다.
const ZONE = Array.from({ length: GH }, () => Array(GW).fill(-1));
for (const r of ROOMS) for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) if (r.has(x, y)) {
  if (ZONE[y][x] >= 0) throw new Error(`방 겹침: ${r.id}`);
  ZONE[y][x] = IDX[r.id];
}
// 건물 안 구멍 검사: 바깥에서 건물 칸을 지나지 않고 닿지 못하는 빈 칸이 있으면 안 됨
{
  const bld = (x, y) => { const i = ZONE[y][x]; return i >= 0 && !QUARRY.has(ALL[i].id); };
  const seen = Array.from({ length: GH }, () => Array(GW).fill(false)), q = [[0, 0]]; seen[0][0] = true;
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || seen[ny][nx] || bld(nx, ny)) continue; seen[ny][nx] = true; q.push([nx, ny]); } }
  const holes = []; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (!seen[y][x] && !bld(x, y)) holes.push([x - DX, y - DY]);
  if (holes.length) throw new Error('건물 안 빈 칸: ' + holes.map((h) => h.join(',')).join(' '));
}
const zoneAt = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? null : ZONE[y][x] < 0 ? null : ALL[ZONE[y][x]]);
const inBld = (z) => !!z && (z.kind === 'in' || !!z.bld); // 건물 안(정원 포함)
const isRoom = inBld;

// 문: 맞닿은 벽의 틈(설계 좌표 [방 칸, 옆 칸]). 1~2칸 너비면 같은 벽에 나란히 두 줄. 옆 칸이 바깥이면 뒷문.
const DOOR_DEF = [
  ['lobby', [19, 9], [19, 10]], ['lobby', [20, 9], [20, 10]], // 로비 ↔ 현관(2칸)
  ['lobby', [10, 4], [9, 4]], ['lobby', [10, 5], [9, 5]], // 로비 ↔ GPT(2칸)
  ['lobby', [10, 7], [9, 7]], ['lobby', [10, 8], [9, 8]], // 로비 ↔ 제미나이(2칸)
  ['lobby', [21, 4], [22, 4]], ['lobby', [21, 5], [22, 5]], // 로비 ↔ 클로드(2칸)
  ['lobby', [16, 9], [16, 10]], // 로비 ↔ 정원
  ['gate', [21, 13], [22, 13]], // 현관 ↔ 식당
  ['cafeteria', [29, 12], [30, 12]], ['cafeteria', [29, 13], [30, 13]], // 식당 ↔ 수면실(2칸)
  ['nap', [35, 9], [36, 9]], // 양호실 ↔ 오락실
  ['claude', [29, 2], [30, 2]], // 클로드 ↔ 체력단련실
  ['gym', [35, 3], [36, 3]], // 체력단련실 ↔ 온천
  ['bath', [39, 5], [39, 6]], // 온천 ↔ 오락실
  ['lobby', [10, 0], [10, -1]], // 로비 뒷문 왼쪽(엠블럼 벽 왼쪽 끝) → 훈련장 흙길
  ['lobby', [20, 0], [20, -1]], // 로비 뒷문 가운데 오른쪽(엠블럼 오른쪽) → 대련실 흙길
  ['lobby', [21, 0], [21, -1]] // 로비 뒷문 오른쪽(엠블럼 벽 오른쪽 끝) → 광산 흙길(꺾여 광산 앞으로)
];
const DOORS = DOOR_DEF.map(([a, pa0, pb0]) => {
  const pa = [pa0[0] + DX, pa0[1] + DY], pb = [pb0[0] + DX, pb0[1] + DY];
  const B = zoneAt(...pb), out = !B; // 바깥 칸은 아직 구역이 없음(뒤에 yard로 채움)
  if (Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) !== 1 || zoneAt(...pa) !== ROOM[a] || B === ROOM[a]) throw new Error(`문 위치 오류: ${a} ${pa0}`);
  return { room: a, walk: out ? 'yard' : B.id, in: pa, out: pb };
});
// 정문: 현관 앞변(+Y) 가운데 칸
const GATE = ROOM.gate;
const GATE_DOOR = { from: [GATE.x0 + 2, GATE.y1], to: [GATE.x0 + 2, GATE.y1 - 1] };
export const SPAWN = { tx: GATE_DOOR.to[0], ty: GATE_DOOR.to[1], exit: [GATE_DOOR.from[0] + 0.5, GATE_DOOR.from[1] + 2.5] };
const sameEdge = (a, b, p, q) => (a[0] === p[0] && a[1] === p[1] && b[0] === q[0] && b[1] === q[1]) || (a[0] === q[0] && a[1] === q[1] && b[0] === p[0] && b[1] === p[1]);
const isDoor = (a, b) => DOORS.some((d) => sameEdge(a, b, d.in, d.out)) || sameEdge(a, b, GATE_DOOR.from, GATE_DOOR.to);

// ── 빛(바깥 어둠): 건물·등불에서 멀수록 어둡게 ──────────────────
const CELL = 4, CW4 = GW * (T / CELL), CH4 = GH * (T / CELL), CPT = T / CELL; // 4단위 칸
function distField(isSrc) { // 두 번 훑는 거리 변환(칸 단위 → 타일)
  const D = new Float32Array(CW4 * CH4).fill(1e9);
  for (let j = 0; j < CH4; j++) for (let i = 0; i < CW4; i++) if (isSrc(Math.floor(i / CPT), Math.floor(j / CPT))) D[j * CW4 + i] = 0;
  const s2 = Math.SQRT2;
  for (let j = 0; j < CH4; j++) for (let i = 0; i < CW4; i++) {
    let d = D[j * CW4 + i];
    if (i > 0) d = Math.min(d, D[j * CW4 + i - 1] + 1);
    if (j > 0) d = Math.min(d, D[(j - 1) * CW4 + i] + 1);
    if (i > 0 && j > 0) d = Math.min(d, D[(j - 1) * CW4 + i - 1] + s2);
    if (i < CW4 - 1 && j > 0) d = Math.min(d, D[(j - 1) * CW4 + i + 1] + s2);
    D[j * CW4 + i] = d;
  }
  for (let j = CH4 - 1; j >= 0; j--) for (let i = CW4 - 1; i >= 0; i--) {
    let d = D[j * CW4 + i];
    if (i < CW4 - 1) d = Math.min(d, D[j * CW4 + i + 1] + 1);
    if (j < CH4 - 1) d = Math.min(d, D[(j + 1) * CW4 + i] + 1);
    if (i < CW4 - 1 && j < CH4 - 1) d = Math.min(d, D[(j + 1) * CW4 + i + 1] + s2);
    if (i > 0 && j < CH4 - 1) d = Math.min(d, D[(j + 1) * CW4 + i - 1] + s2);
    D[j * CW4 + i] = d;
  }
  for (let k = 0; k < D.length; k++) D[k] /= CPT;
  return D;
}
const D_ROOM = distField((x, y) => !!zoneAt(x, y));
const LAMPS = []; // 바깥 등불 [gx, gy, 반지름(타일)] — 소품 배치 때 채움
const sampleD = (D, X, Y) => { // 월드 단위 → 쌍선형
  const fx = X / CELL - 0.5, fy = Y / CELL - 0.5;
  const i = Math.max(0, Math.min(CW4 - 2, Math.floor(fx))), j = Math.max(0, Math.min(CH4 - 2, Math.floor(fy)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fy - j));
  const a = D[j * CW4 + i], b = D[j * CW4 + i + 1], c = D[(j + 1) * CW4 + i], d = D[(j + 1) * CW4 + i + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const R_ROOM = 4.6;
const EDGE_FADE = 2.5; // 맵 끝 몇 타일에 걸쳐 페이지 배경으로 흐려지나
const L_MIN = 0.42; // 바깥에서 가장 먼 땅도 아주 어둡게는 보이게(밝기 약 30%)
function lightAt(X, Y) { // L_MIN..1
  let L = Math.max(0, 1 - sampleD(D_ROOM, X, Y) / R_ROOM);
  for (const [gx, gy, r] of LAMPS) { const d = Math.hypot(X / T - gx, Y / T - gy); L = Math.max(L, 0.9 * Math.max(0, 1 - d / r)); }
  return Math.max(L_MIN, L);
}
const BAND_MUL = [0, 0.13, 0.3, 0.52, 0.76, 1];
function bandOf(L, px, py) { // 5단 + 경계 바로 위 1/3은 바둑판 섞기
  const b = Math.min(5, L * 5), f = Math.floor(b), fr = b - f;
  return Math.min(5, f + (fr > 0.66 && ((px + py) & 1) ? 1 : 0));
}

// ── 소품 배치 ────────────────────────────────────────────
const P = [];
const put = (key, gx, gy, o = {}) => { P.push({ key, gx, gy, z: o.z || 0, bake: !!o.bake, fpY: o.fpY || null, block: o.block ?? true, ext: o.ext || null }); return P.length - 1; };
const SEATS = [];
const seat = (kind, prop, gx, gy, o = {}) => SEATS.push({ kind, prop, tx: gx, ty: gy, face: o.face || 'down', dir: o.dir || 'right', pose: o.pose || 'sit', lift: o.lift ?? 6, room: o.room || null });
const STAND = [];
const stand = (kind, gx, gy, face = 'up', dir = 'right', room = null, frame = null) => { STAND.push({ kind, tx: gx, ty: gy, face, dir, room }); if (frame) STAND[STAND.length - 1].frame = frame; };
const L_ = (room) => { const R = ROOM[room]; return (lx, ly) => [R.x0 + lx, R.y0 + ly]; };
const putL = (room, key, lx, ly, o) => { const [x, y] = L_(room)(lx, ly); return put(key, x, y, o); };
const standL = (room, kind, lx, ly, face, dir, frame) => stand(kind, ...L_(room)(lx, ly), face, dir, null, frame);
// 업무 자리: 책상(lx,ly) + 의자(lx,ly+1, 앉는 부분/등받이 두 장). 길드원은 −Y(책상·화면 쪽)를 봄
function work(room, desk, chair, lx, ly) {
  const [x, y] = L_(room)(lx, ly);
  put(desk, x, y);
  const s = put(chair + 'Seat', x, y + 1, { fpY: [0, 0.5] });
  put(chair + 'Back', x, y + 1, { fpY: [0.5, 1] });
  seat('work', s, x, y + 1, { face: 'up', dir: 'right', lift: 6 });
}
const stool = (room, kind, lx, ly, o) => { const [x, y] = L_(room)(lx, ly); const s = put('stool', x, y); seat(kind, s, x, y, o); };
const seatOn = (room, key, kind, lx, ly, o) => { const [x, y] = L_(room)(lx, ly); const s = put(key, x, y); seat(kind, s, x, y, o); return s; };

// GPT 사무실(10×6): 앞줄 책상 6, 커피바, 회의 탁자. 2열은 통로, 문은 앞벽 가운데
{
  const R = 'gpt';
  for (const lx of [1, 2, 3, 6, 7, 8]) work(R, 'deskGpt', 'chairGpt', lx, 0);
  putL(R, 'waterCooler', 0, 0); putL(R, 'copier', 4, 0); putL(R, 'filing', 9, 0);
  putL(R, 'coffeeBar', 0, 3); standL(R, 'bar', 1, 4, 'up', 'left');
  putL(R, 'meetTable', 6, 3); stool(R, 'table', 8, 3, { dir: 'left' }); stool(R, 'table', 8, 4, { dir: 'left' }); stool(R, 'table', 5, 4, { dir: 'right' });
  putL(R, 'plantSnake', 0, 5); putL(R, 'plantBush', 9, 2); putL(R, 'filingL', 3, 3); // (9,4)(9,5)는 로비 문
}
// 클로드 팀 서점(8×10, 옛 서버실 자리까지): 책장 벽, 독서 책상 3+3+3, 왼쪽 아래 독서 구석
{
  const R = 'claude';
  putL(R, 'shelfB', 0, 0); putL(R, 'shelfB', 6, 0);
  for (const ly of [0, 3, 6]) for (const lx of [3, 4, 5]) work(R, 'deskClaude', 'chairClaude', lx, ly);
  putL(R, 'floorLamp', 7, 7); putL(R, 'plantBush', 7, 9); putL(R, 'shelfL', 7, 8);
  putL(R, 'shelfL', 0, 2);
  putL(R, 'floorLamp', 7, 3); putL(R, 'plantSnake', 7, 5);
  seatOn(R, 'armchair', 'sofa', 0, 7, { lift: 4 }); putL(R, 'sideTable', 1, 7); seatOn(R, 'armchair', 'sofa', 2, 7, { dir: 'left', lift: 4 });
  putL(R, 'shelfL', 0, 8); putL(R, 'floorLamp', 2, 9);
}
// 제미나이 PC방(9×7, 앞 오른쪽 모서리 파임): 게이밍 PC 6+2, 게이머 소파, 간식 선반
{
  const R = 'gemini';
  for (const lx of [1, 2, 3, 5, 6, 7]) work(R, 'deskGem', 'chairGem', lx, 0);
  for (const lx of [1, 2]) work(R, 'deskGem', 'chairGem', lx, 3);
  putL(R, 'plantSnake', 0, 0); putL(R, 'drinkFridge', 4, 0); putL(R, 'hotWater', 8, 0);
  { const [x, y] = L_(R)(5, 4); const s = put('gamerSofa', x, y); seat('sofa', s, x, y, { lift: 4 }); seat('sofa', s, x + 1, y, { lift: 4 }); }
  putL(R, 'snackShelf', 2, 6); putL(R, 'beanbag', 4, 6); putL(R, 'plantBush', 0, 6);
}
// 로비(12×10): 뒤 벽 FLEXUS 간판 아래 안내 데스크, 의뢰 전시대, 라운지 소파, 둥근 탁자
{
  const R = 'lobby';
  putL(R, 'reception', 5, 2); standL(R, 'bartender', 5, 1, 'down', 'right'); standL(R, 'quest', 5, 3, 'up', 'right'); standL(R, 'quest', 6, 3, 'up', 'left');
  // 뒤 벽 앞(0줄)은 엠블럼이 가리지 않게 비움(구석 화분만). 가운데 (5,5)~(6,6)은 크리스마스 트리(placeXmas) → 의뢰 전시대는 왼쪽 (2,3)~(3,4)로, 자판기·냉장고는 오른쪽 벽 앞
  putL(R, 'displayTable', 2, 3); standL(R, 'quest', 2, 5, 'up', 'right'); standL(R, 'quest', 4, 4, 'up', 'left');
  putL(R, 'drinkFridge', 11, 2); putL(R, 'vending', 11, 3); putL(R, 'plantSnake', 11, 1); // (0,0)은 훈련장 뒷문, (11,0)은 광산 뒷문
  putL(R, 'armor', 0, 1); putL(R, 'weaponRack', 0, 2); // 왼쪽 벽 (0,4)(0,5)·(0,7)(0,8)은 GPT·제미나이 문
  { const [x, y] = L_(R)(8, 2); const s2 = put('officeSofa', x, y); seat('sofa', s2, x, y, { lift: 4 }); seat('sofa', s2, x + 1, y, { dir: 'left', lift: 4 }); }
  putL(R, 'loungeTable', 8, 3); putL(R, 'loungeTable', 9, 3);
  { const [x, y] = L_(R)(1, 7); const s = put('officeSofa', x, y); seat('sofa', s, x, y, { lift: 4 }); seat('sofa', s, x + 1, y, { lift: 4 }); }
  putL(R, 'loungeTable', 1, 8); putL(R, 'loungeTable', 2, 8);
  putL(R, 'roundTable', 9, 6); stool(R, 'table', 8, 6, { dir: 'right' }); stool(R, 'table', 10, 6, { dir: 'left' });
  seatOn(R, 'armchair', 'sofa', 10, 8, { lift: 4 }); // (9,9)는 앞문
  putL(R, 'plantBush', 0, 9); putL(R, 'plantSnake', 11, 9); putL(R, 'floorLamp', 3, 7);
}
// 현관(4×6): 화분·무기 걸이·갑옷, 경비 자리 둘(가운데 열은 정문 길)
{
  const R = 'gate';
  putL(R, 'plantSnake', 0, 0); putL(R, 'plantBush', 3, 0); putL(R, 'weaponRack', 3, 1); putL(R, 'armor', 0, 4);
  standL(R, 'guard', 0, 2, 'down', 'right'); standL(R, 'guard', 3, 4, 'down', 'left');
}

// 바깥 소품(설계 좌표): 정문 기둥·가로등·표지판·나무·덤불·바위·그루터기
const YARD_PROPS = [
  ['gatePillar', 18, 16], ['gatePillar', 22, 16], ['signpost', 24, 17],
  ['lampPost', -1, 3], ['lampPost', -1, 11], ['lampPost', 5, 15], ['lampPost', 13, 18], ['lampPost', 27, 18], ['lampPost', 38, 14], ['lampPost', 47, 9],
  ['lampPost', 46, 1], ['lampPost', 33, -2], ['lampPost', 3, -3], ['lampPost', 32, -3], ['lampPost', 3, -9], ['lampPost', 32, -11],
  ['tree', -1, 0], ['tree', -1, 7], ['tree', 3, 15], ['tree', 9, 17], ['tree', 25, 19], ['tree', 40, 15], ['tree', 47, 13], ['tree', 48, 4],
  ['tree', 3, -5], ['tree', 6, -13], ['tree', 34, -7], ['tree', 36, -4], ['tree', 44, -3], ['tree', 41, -10], ['tree', 33, -12], ['tree', 1, -1],
  ['bush', -1, 14], ['bush', 7, 16], ['bush', 15, 18], ['bush', 22, 19], ['bush', 34, 19], ['bush', 44, 13], ['bush', 31, -1], ['bush', 40, -2], ['bush', 4, -2], ['bush', 32, -6],
  ['rockS', 2, -10], ['rockS', 31, -9], ['rockS', 45, -7], ['rockS', 42, 17], ['stump', 0, 17], ['stump', 37, -9], ['stump', 29, 19]
];

// ── 벽 무늬 ──────────────────────────────────────────────
const hsh = (a, b, c = 0) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const mod = (a, n) => ((a % n) + n) % n;
const WK = {
  stone: { pat: 'brick', L: ['#4a5064', '#454b5e', '#40465a', '#5a6176'], R: ['#343849', '#30343f', '#2c303b', '#3d4253'], m: '#1a1c24', neon: ['#7ff6ff', '#1f5866'],
    top: '#2a2e3b', band: { lip: '#5c6478', line: '#14161c', L: '#3b4052', R: '#2a2e3b' }, base: { L: '#2a2e3b', R: '#20232c', d: '#121318' } },
  gpt: { pat: 'panel', L: ['#e2e4e1', '#dedfdc', '#d9dbd8', '#f4f5f3'], R: ['#b9bcb9', '#b4b7b4', '#afb2af', '#c8cbc8'], m: '#a3a7a5', mR: '#8e9290', neon: ['#ffffff', '#e6eaea'], chan: ['#2a2c30', '#1a1b1e'],
    top: '#1c1d20', band: { lip: '#4a4d52', line: '#0c0c0e', L: '#26282c', R: '#1a1b1e' }, base: { L: '#26282c', R: '#1a1b1e', d: '#0c0c0e' } },
  claude: { pat: 'plaster', L: ['#c96a48', '#c4664a', '#bf6244', '#d97757'], R: ['#a8553a', '#a35237', '#9e4f35', '#b8603f'], m: '#8e4a30', wain: { L: '#55331f', R: '#3c2416', hi: '#7c5034', d: '#28180e' }, gold: '#e8b84e',
    top: '#3a2016', band: { lip: '#f6d27a', line: '#2a140c', L: '#55331f', R: '#3c2416' }, base: { L: '#3a2315', R: '#28180e', d: '#1a0e08' } },
  gemini: { pat: 'acoustic', L: ['#1e2330', '#1b202c', '#191d28', '#2a3142'], R: ['#161a24', '#141821', '#12151d', '#20252f'], m: '#0e1118', neon: ['#7fe6f6', '#1d7488'], neon2: ['#4285f4', '#244c96'],
    top: '#0e1118', band: { lip: '#3fc6dc', line: '#080a0e', L: '#1b202c', R: '#141821' }, base: { L: '#20242c', R: '#16181d', d: '#0a0b0e' } },
  cafe: { pat: 'tile', L: ['#efe3cf', '#ebdfca', '#e6dac4', '#fbf5ea'], R: ['#cdbfa6', '#c8baa1', '#c3b59c', '#dccdb4'], m: '#b8a88e', top: '#5a3a24', band: { lip: '#d97757', line: '#3a2416', L: '#b8603f', R: '#8e4a30' }, base: { L: '#8e4a30', R: '#6e3a24', d: '#3a2416' } },
  gym: { pat: 'panel', L: ['#4a4f58', '#474c55', '#444951', '#5a606b'], R: ['#33373e', '#31353c', '#2f3339', '#3e434b'], m: '#22252a', mR: '#1a1c20', neon: ['#fbbc04', '#8a6a10'], chan: ['#16181d', '#101115'],
    top: '#16181d', band: { lip: '#fbbc04', line: '#0a0b0e', L: '#2c313b', R: '#20242c' }, base: { L: '#20242c', R: '#16181d', d: '#0a0b0e' } },
  bath: { pat: 'tile', L: ['#cfe0e0', '#cadcdc', '#c5d7d7', '#e6f2f2'], R: ['#a9bebe', '#a4b9b9', '#9fb4b4', '#bcd0d0'], m: '#8aa2a2', top: '#3a4a4e', band: { lip: '#bcd0d0', line: '#22302f', L: '#6a8a8a', R: '#4e6a6a' }, base: { L: '#4e6a6a', R: '#3a5050', d: '#22302f' } },
  nap: { pat: 'plaster', L: ['#2c3e6a', '#2a3b66', '#283862', '#3a508a'], R: ['#1f2d50', '#1d2b4c', '#1b2948', '#283a66'], m: '#16203e', wain: { L: '#1b2b54', R: '#131f3e', hi: '#32508e', d: '#0c1428' }, gold: '#ffd38a',
    top: '#0c1428', band: { lip: '#ffd38a', line: '#060a14', L: '#1b2b54', R: '#131f3e' }, base: { L: '#131f3e', R: '#0c1428', d: '#060a14' } },
  arcade: { pat: 'acoustic', L: ['#1a1c22', '#18191f', '#16171c', '#26282f'], R: ['#121317', '#101115', '#0e0f13', '#1c1d22'], m: '#0a0b0e', neon: ['#ffd34a', '#8a6a10'], neon2: ['#3fc6dc', '#1d7488'],
    top: '#0a0b0e', band: { lip: '#ea4335', line: '#060708', L: '#18191f', R: '#101115' }, base: { L: '#18191f', R: '#101115', d: '#060708' } }
};
// 벽 윗면(갓돌): 벽 면보다 밝게. [앞 모서리, 안쪽]
const CAP = {
  stone: ['#9aa1b4', '#7c8396'], gpt: ['#ffffff', '#dcdedb'], claude: ['#f6d27a', '#c9a25a'], gemini: ['#5ad6ea', '#3a4458'],
  cafe: ['#fbf5ea', '#d9c9ad'], gym: ['#7a818e', '#5c626e'], bath: ['#f2fafa', '#c4d6d6'], nap: ['#5a74b0', '#3e5488'], arcade: ['#4a4e5a', '#34363f'],
  hedge: ['#8fd46a', '#5aa84a']
};
const neonZ = (z1) => z1 - 22; // 네온 줄 높이(벽 높이에 맞춤: 72 → 50, 48 → 26)
function wallTex(kind) {
  const K = WK[kind] || WK.stone;
  return (face, a, c, info) => {
    const b = info.b;
    if (face === 'top') return K.top;
    const z1 = b.z1, isR = face === 'right', S = isR ? K.R : K.L, NZ = neonZ(z1);
    if (c >= z1 - 4) return c === z1 - 1 ? K.band.lip : c === z1 - 4 ? K.band.line : isR ? K.band.R : K.band.L;
    if (c < 3) return c === 2 ? (isR ? K.base.R : K.base.L) : K.base.d;
    if (K.neon && NZ > 8 && c === NZ) return isR ? K.neon[1] : K.neon[0];
    if (K.neon && K.chan && NZ > 8 && (c === NZ - 1 || c === NZ + 1)) return K.chan[isR ? 1 : 0];
    if (K.neon2 && z1 > 30 && c === 8) return isR ? K.neon2[1] : K.neon2[0];
    if (K.pat === 'panel') {
      const p = mod(a, 24);
      if (p === 0 || c === 30) return isR ? K.mR : K.m;
      if (p === 1 || c === 31) return S[3];
      return S[hsh(Math.floor(a / 24), 3) % 3];
    }
    if (K.pat === 'plaster') { // 위: 매끈한 회벽(아주 옅은 결), 아래: 나무 징두리 + 금 몰딩
      if (c === 24 || c === 25) return c === 25 ? K.gold : (isR ? '#8e621e' : '#c08a2c');
      if (c < 24) { const W = K.wain; const p = mod(a, 20); if (c === 23 || c === 4) return W.d; if (p === 0) return W.d; if (p === 1) return W.hi; return isR ? W.R : W.L; }
      if (c === z1 - 6) return K.gold;
      return (hsh(Math.floor(a / 9), Math.floor(c / 7)) % 7 === 0) ? S[2] : S[0];
    }
    if (K.pat === 'acoustic') { // 흡음 패널: 12단위 사각, 가운데 살짝 밝게
      const p = mod(a, 12), q = (c - 3) % 12;
      if (p === 0 || q === 0) return K.m;
      if (p === 1 || q === 1) return S[3];
      return (p > 3 && p < 9 && q > 3 && q < 9) ? S[0] : S[1];
    }
    if (K.pat === 'tile') {
      if (mod(a, 8) === 0 || (c - 3) % 8 === 0) return K.m;
      if (mod(a, 8) === 1 && (c - 3) % 8 === 7) return S[3];
      return S[hsh(Math.floor(a / 8), Math.floor((c - 3) / 8)) % 3];
    }
    const row = Math.floor((c - 3) / 6), w = (c - 3) % 6;
    const off = row % 2 ? 8 : 0, col = Math.floor((a + off) / 16), al = mod(a + off, 16);
    if (w === 0 || al === 0) return K.m;
    if (w === 5) return S[3];
    if (al === 15) return S[2];
    return S[hsh(row, col) % 3];
  };
}
// 정원 생울타리(낮은 벽)
const hedgeTex = (f, a, c) => (f === 'top' ? ((a + c) % 5 === 0 ? '#8fd46a' : '#5aa84a') : f === 'left' ? ((a * 3 + c) % 7 === 0 ? '#5aa84a' : '#3c8040') : ((a * 3 + c) % 7 === 0 ? '#3c8040' : '#285a30'));

// ── 바닥 재질 ────────────────────────────────────────────
const H = (s) => hex(s);
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a, b) => hsh(a, b, s) / 4294967296, sm = (t) => t * t * (3 - 2 * t);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), u = sm(xf), v = sm(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function ledRubber(P, leds) { // 제미나이: 짙은 고무 타일 + LED 띠(손으로 정한 선)
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v;
    for (const L of leds) {
      const d = L.axis === 'x' ? Y - L.at : X - L.at, along = L.axis === 'x' ? X : Y;
      if (along >= L.a && along < L.b) { if (d === 0) return P.led; if (d === -1 || d === 1) return P.ledG; }
    }
    if ((X & 7) === 0 || (Y & 7) === 0) return P.grout;
    return ((X >> 3) + (Y >> 3)) & 1 ? P.a : P.b;
  };
}
function pavers(P) { // 정문 앞 돌 광장 (8단위, 줄마다 4 엇갈림)
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v, row = Y >> 3, off = (row & 1) * 4, a = mod(X + off, 8), b = Y & 7;
    if (a === 0 || b === 0) return P.grout;
    if (a === 1 || b === 1) return P.hi;
    return [P.a, P.b, P.c][hsh(Math.floor((X + off) / 8), row, 2) % 3];
  };
}
function quarry(P) { // 채석장 자갈(광산 바닥 그림 밑바탕)
  const CL = [['.ab', 'abd', '.dd'], ['ab.', 'bdd'], ['.a.', 'abd', 'bdd']];
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v, ci = Math.floor(X / 10), cj = Math.floor(Y / 10), h = hsh(ci, cj, 9);
    if (h % 3 === 0) { const m = CL[(h >>> 3) % 3], ox = 2 + (h >>> 6) % 5, oy = 2 + (h >>> 9) % 5; const k = m[(Y % 10) - oy]?.[(X % 10) - ox]; if (k && k !== '.') return P[k]; }
    return vnoise(X / 48, Y / 48, 3) > 0.56 ? P.alt : P.base;
  };
}
// 제미나이 LED 띠: 자리 둘레를 도는 고리(9×7 방, 앞 오른쪽 파인 칸은 피함; 방 원점 기준 월드 단위)
const LED_GEM = (() => { const R = ROOM.gemini, x0 = R.x0 * 16, y0 = R.y0 * 16; return [
  { axis: 'y', at: x0 + 8, a: y0 + 20, b: y0 + 89 }, { axis: 'x', at: y0 + 88, a: x0 + 8, b: x0 + 153 },
  { axis: 'y', at: x0 + 152, a: y0 + 20, b: y0 + 89 }
]; })();
const FLOORS3 = {
  gemini: ledRubber({ a: H('#1c212c'), b: H('#1f2530'), grout: H('#141821'), led: H('#7fe6f6'), ledG: H('#2a6a86') }, LED_GEM),
  plaza: pavers({ grout: H('#4f4a42'), hi: H('#a49e90'), a: H('#8c867a'), b: H('#878175'), c: H('#827c70') }),
  mine: quarry({ base: H('#6e604e'), alt: H('#665846'), a: H('#a39888'), b: H('#7e7262'), d: H('#4a4034') }),
  spar: sparFloor({ base: H('#a08664'), alt: H('#987e5c'), peb: H('#8a7352'), pebD: H('#5e4a33'), path: H('#8a7050'), pathD: H('#76603f'), shadow: H('#6f5a40'),
    mat: H('#d3c6a0'), matN: H('#c4b690'), matD: H('#7a6448'), rope: H('#c0443a'), ropeD: H('#8e2f27'), post: H('#8a5a30'), postL: H('#b07a42'), postD: H('#4a2e18'), line: H('#b05a44') }),
  train: trainFloor({ base: H('#7e6a52'), alt: H('#76624c'), hi: H('#937c60'), peb: H('#55565a'), pebD: H('#2e2a28'), path: H('#6c5944'), pathD: H('#5e4c3a'), soot: H('#5a4a3c'), sootD: H('#4a3c32') })
};
// 바닥 타일 4종(시안 그대로) → 방
const PORTED = { lobby: SLATE, gpt: PORC, claude: HERR, gate: TERR };
// 클로드 러그 (짙은 테라코타 바탕 + 크림 테두리 + 금 안줄 + 가운데 마름모) — 책상 묶음 밑, 헤링본 위
const RUG_CL = (() => { const R = ROOM.claude; return { x0: R.x0 + 2, x1: R.x0 + 7, y0: R.y0 + 1, y1: R.y0 + 8 }; })(); // 넓힌 방: 책상 세 줄을 다 덮는다
function rugClaude(X, Y) {
  const r = RUG_CL, a = X - r.x0 * 16, b = Y - r.y0 * 16, W = (r.x1 - r.x0) * 16, Hh = (r.y1 - r.y0) * 16;
  if (a < 0 || b < 0 || a >= W || b >= Hh) return null;
  const e = Math.min(a, b, W - 1 - a, Hh - 1 - b);
  if (e < 1) return '#5a2a18';
  if (e < 4) return (a + b) % 6 < 3 ? '#f1e6d4' : '#e6d8bf';
  if (e === 4) return '#e8b84e';
  if (e === 5) return '#7a3220';
  const cx = a - W / 2, cy = b - Hh / 2, dm = Math.abs(cx) / 2 + Math.abs(cy);
  if (dm < 14 && dm > 11) return '#e8b84e';
  if (dm <= 11) return dm < 5 ? '#f1e6d4' : '#a8553a';
  return ((a >> 3) + (b >> 3)) & 1 ? '#96452c' : '#8e4129';
}
// 첫 화면: 로비 가운데(뒤 벽 FLEXUS 엠블럼이 화면 위 가운데 오게)
const LANDING = { gx: ROOM.lobby.x0 + 6, gy: ROOM.lobby.y0 + 3.5 };

// 보라 금지: 소품 원본에 남은 보라 계열은 청록으로 돌린다
function dePurple(cv) {
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
    const [r, g, b, a] = cv.get(x, y);
    if (!a) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 30 || mx !== b && mx !== r) continue;
    let h = mx === r ? ((g - b) / d) % 6 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    if (h < 255 || h > 320) continue;
    cv.set(x, y, [Math.round(mn * 0.8), Math.round((r + b) / 2 * 0.85), Math.round(b * 0.8), a]);
  }
}

// ── 그리기 ───────────────────────────────────────────────
const pixWorld = (px, py, OX, OY) => { const u = (px + 0.5 - OX) / 2, v = py + 0.5 - OY; return [(u + v) / 2, (v - u) / 2]; };
function drawGround(cv, OX, OY) {
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const [X, Y] = pixWorld(px, py, OX, OY);
    if (X < 0 || Y < 0 || X >= GW * T || Y >= GH * T) continue; // 맵 밖: 투명(페이지 배경이 보임)
    const gx = Math.floor(X / T), gy = Math.floor(Y / T), uu = Math.floor(X) - gx * T, vv = Math.floor(Y) - gy * T;
    const z = zoneAt(gx, gy);
    let col;
    if (!z || z.kind === 'yard') col = yardColor(Math.floor(X), Math.floor(Y));
    else if (PORTED[z.id]) col = [0, 0, 0, 255]; // 아래 drawPortedFloors가 채움
    else col = packFloorColor(z.id, gx, gy, uu, vv) || FLOORS3[z.floor]?.(gx, gy, uu, vv) || H('#3a3a3a');
    cv.set(px, py, col);
  }
}
// 시안(tile-mockups.py)의 draw_floor 규칙 그대로: 무늬 키 → 칸마다 찍는 무늬(같은 판·몸통 색일 때만) → 팔레트 → 리벳
function drawPortedFloors(cv, OX, OY) {
  for (const [id, F] of Object.entries(PORTED)) {
    const R = ROOM[id], nx = R.x1 - R.x0, ny = R.y1 - R.y0;
    const cs = [[R.x0, R.y0], [R.x1, R.y0], [R.x0, R.y1], [R.x1, R.y1]].map(([x, y]) => scr(x * T, y * T));
    const bx0 = OX + Math.min(...cs.map((c) => c[0])) - 2, bx1 = OX + Math.max(...cs.map((c) => c[0])) + 2;
    const by0 = OY + Math.min(...cs.map((c) => c[1])) - 2, by1 = OY + Math.max(...cs.map((c) => c[1])) + 2;
    const pq = (px, py) => [(px - OX) + 2 * (py - OY) + 1 - 64 * R.x0, 2 * (py - OY) - (px - OX) - 64 * R.y0];
    const inside = (px, py) => { const [X, Y] = pixWorld(px, py, OX, OY); return zoneAt(Math.floor(X / T), Math.floor(Y / T)) === R; };
    const keys = new Map();
    for (let py = by0; py <= by1; py++) for (let px = bx0; px <= bx1; px++) if (inside(px, py)) keys.set(px + ',' + py, F.key(...pq(px, py)));
    for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
      const sx = OX + 32 * ((R.x0 + gx) - (R.y0 + gy)), sy = OY + 16 * ((R.x0 + gx) + (R.y0 + gy));
      const anchor = F.unit(...pq(sx, sy + 16));
      for (const [dx, dy, rows] of F.stamps(gx, gy)) rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.') return;
        const px = sx + dx + x, py = sy + dy + y, k = px + ',' + py, cur = keys.get(k);
        if (cur == null || !F.body.includes(cur) || F.unit(...pq(px, py)) !== anchor) return;
        keys.set(k, ch);
      }));
    }
    for (const [k, key] of keys) { const [px, py] = k.split(',').map(Number); cv.set(px, py, H(F.pal[key])); }
    if (F.studs) { // 리벳: 2칸마다 꼭짓점(방 가장자리 제외), 바닥 색과 무관하게 찍음
      const S = F.studs;
      for (let gy = S.every; gy < ny; gy += S.every) for (let gx = S.every; gx < nx; gx += S.every) {
        const cx = R.x0 + gx, cy = R.y0 + gy;
        if (![[cx, cy], [cx - 1, cy], [cx, cy - 1], [cx - 1, cy - 1]].every(([x, y]) => zoneAt(x, y) === R)) continue; // 꼭짓점 둘레 네 칸이 모두 이 방일 때만
        const sx = OX + 32 * ((R.x0 + gx) - (R.y0 + gy)), sy = OY + 16 * ((R.x0 + gx) + (R.y0 + gy));
        S.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') cv.set(sx - 3 + x, sy - 2 + y, H(S.pal[ch])); }));
      }
    }
    if (id === 'claude') for (const k of keys.keys()) {
      const [px, py] = k.split(',').map(Number), [X, Y] = pixWorld(px, py, OX, OY), c = rugClaude(Math.floor(X), Math.floor(Y));
      if (c) cv.set(px, py, H(c));
    }
  }
}
// 문턱: 문 틈(벽 두께 자리)에 나무 + 황동 줄
function drawThresholds(cv, OX, OY) {
  const strips = [...DOORS.filter((d) => inBld(zoneAt(...d.in)) || inBld(zoneAt(...d.out))).map((d) => [d.in, d.out]), [GATE_DOOR.from, GATE_DOOR.to]].map(([a, b]) => {
    if (a[0] === b[0]) { const L = Math.max(a[1], b[1]); return { x0: a[0] * T, x1: a[0] * T + T, y0: L * T - WALL_T, y1: L * T, h: true }; }
    const L = Math.max(a[0], b[0]); return { x0: L * T - WALL_T, x1: L * T, y0: a[1] * T, y1: a[1] * T + T, h: false };
  });
  for (const s of strips) {
    const cs = [[s.x0, s.y0], [s.x1, s.y0], [s.x0, s.y1], [s.x1, s.y1]].map(([x, y]) => scr(x, y));
    for (let py = OY + Math.min(...cs.map((c) => c[1])) - 1; py <= OY + Math.max(...cs.map((c) => c[1])) + 1; py++)
      for (let px = OX + Math.min(...cs.map((c) => c[0])) - 1; px <= OX + Math.max(...cs.map((c) => c[0])) + 1; px++) {
        const [X, Y] = pixWorld(px, py, OX, OY);
        if (X < s.x0 || X >= s.x1 || Y < s.y0 || Y >= s.y1) continue;
        const across = s.h ? Math.floor(Y) - s.y0 : Math.floor(X) - s.x0, along = s.h ? Math.floor(X) - s.x0 : Math.floor(Y) - s.y0;
        let c = '#6b4a2e';
        if (across === 0 || along === 0 || along === T - 1) c = '#3a2818';
        else if (across === WALL_T - 1) c = '#2a1c10';
        else if (across === 2 || across === 3) c = across === 2 ? '#e6bd62' : '#b8892f';
        cv.set(px, py, H(c));
      }
  }
}
// 바깥 땅: 흙 바탕 + 풀밭 덩어리(낮은 주파수, 2단위로 끊어 각진 가장자리) + 규칙 간격 풀잎·자갈
const GR = { g: H('#4a7a3c'), gd: H('#3c6832'), gl: H('#68a04e'), rim: H('#2f5228'), rimL: H('#5e9046'), dirt: H('#6b5139'), dirtA: H('#644b34'), peb: H('#8a7258'), pebD: H('#4e3a28'), curb: H('#77736b'), curbD: H('#4a4740') };
// ── 맵 밖 바깥 땅 (2026-12-14): 맵 끝 너머로 풀밭·숲·정문 길이 이어지고, 멀수록 계단+디더로 어두워지다 사라진다 ──
const OUT_K = 15; // 맵 끝에서 몇 타일 더 그리나(outer 조각 그림)
const OUT_STEP = [3, 6.5], OUT_MUL = [1, 0.66, 0.4]; // 어둠 계단(맵 끝에서 타일 거리). 계단 앞 1타일은 4×4 디더로 섞음
const OUT_D0 = 9.5, OUT_D1 = OUT_K - 1; // 이 사이에서 4×4 디더로 지워져 끝 색(OUT_BG)이 된다(완전 투명)
const OUT_BG = '#090f07'; // 끝 색 = 가장 어두운 계단의 풀색. 화면 바탕(guild.js 캔버스 채움·guild.css body)도 이 색
const B44 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const outDist = (X, Y) => Math.hypot(Math.max(0, -X, X - GW * T), Math.max(0, -Y, Y - GH * T)) / T; // 맵 밖 거리(타일), 맵 안 0
// 정문 길: 광장 끝에서 +Y로 3칸 너비 포장길 → 맵 끝 2타일 지나 벽돌이 빠지며 흙길로 바뀌어 숲으로 이어짐
const ROAD = { x0: (GATE_DOOR.from[0] - 1) * T, x1: (GATE_DOOR.from[0] + 2) * T, y0: (GATE_DOOR.from[1] + 3) * T, yd: (GH + 2) * T };
const roadC = (Y) => { const k = Math.min(1, Math.max(0, (Y - ROAD.yd) / (4 * T))); return (ROAD.x0 + ROAD.x1) / 2 + Math.round((vnoise(Y / 96, 0.5, 61) - 0.5) * 40 * k); };
const roadW = (Y) => { const k = Math.min(1, Math.max(0, (Y - ROAD.yd) / (4 * T))); return 22 - 4 * k + Math.round((vnoise(Y / 24, 0.5, 62) - 0.5) * 6); };
function roadAt(X, Y) { // 0 없음 · 1 포장 · 2 흙길
  if (Y < ROAD.y0) return 0;
  if (Y < ROAD.yd) return X >= ROAD.x0 && X < ROAD.x1 ? 1 : 0;
  return Math.abs(X + 0.5 - roadC(Y)) < roadW(Y) ? 2 : 0;
}
function dirtColor(X, Y) {
  const h = hsh(X >> 3, Y >> 3, 8), lx = X & 7, ly = Y & 7;
  if (h % 6 === 0 && ly === 4 && (lx === 3 || lx === 4)) return GR.peb;
  if (h % 6 === 0 && ly === 5 && (lx === 3 || lx === 4)) return GR.pebD;
  return vnoise(X / 40, Y / 40, 5) > 0.62 ? GR.dirtA : GR.dirt;
}
function roadColor(X, Y, r) {
  if (r === 1) {
    if (Y >= GH * T) { // 맵 끝 2타일: 벽돌이 하나둘 빠져 흙이 드러남
      const row = Y >> 3, bk = Math.floor((X + (row & 1) * 4) / 8);
      if (hsh(bk, row, 63) % 100 < ((Y - GH * T) / (ROAD.yd - GH * T)) * 100) return dirtColor(X, Y);
    }
    const e = Math.min(X - ROAD.x0, ROAD.x1 - 1 - X);
    if (e < 2) return ((X + Y) & 7) === 0 ? GR.curbD : GR.curb;
    return FLOORS3.plaza(0, 0, X, Y);
  }
  const dx = Math.abs(X + 0.5 - roadC(Y));
  if (Math.abs(dx - 9) < 1 && (Y >> 1) % 5) return GR.pebD; // 바퀴 자국 두 줄
  return dirtColor(X, Y);
}
function grassy(X, Y) {
  if (roadAt(X, Y)) return false;
  const Xq = X & ~1, Yq = Y & ~1;
  let g = vnoise(Xq / 70, Yq / 70, 1) * 0.72 + vnoise(Xq / 22, Yq / 22, 2) * 0.28;
  const dR = sampleD(D_ROOM, Xq, Yq);
  if (dR < 1.1) g -= 0.3 * (1.1 - dR); // 건물 앞은 밟혀서 흙
  g += Math.min(0.12, outDist(Xq, Yq) * 0.015); // 맵 밖은 멀수록 풀이 덮임(맵 안은 0)
  return g > 0.47;
}
function yardColor(X, Y) {
  // 건물 앞 받침돌(앞변 바깥 2단위)
  const gx = Math.floor(X / 16), gy = Math.floor(Y / 16), here = zoneAt(gx, gy);
  const zl = zoneAt(Math.floor((X - 2) / 16), gy), zu = zoneAt(gx, Math.floor((Y - 2) / 16));
  if ((inBld(zl) && zl !== here) || (inBld(zu) && zu !== here)) return ((X + Y) & 7) === 0 ? GR.curbD : GR.curb;
  // 정문 앞 돌 광장(+Y 쪽)
  const gd = GATE_DOOR.from;
  if (gx >= gd[0] - 2 && gx <= gd[0] + 2 && gy >= gd[1] && gy <= gd[1] + 2) return FLOORS3.plaza(gx, gy, X - gx * 16, Y - gy * 16);
  const rd = roadAt(X, Y);
  if (rd) return roadColor(X, Y, rd);
  const gs = grassy(X, Y);
  if (gs) {
    if (!grassy(X, Y + 2) || !grassy(X + 2, Y)) return GR.rim;
    if (!grassy(X, Y - 2) || !grassy(X - 2, Y)) return GR.rimL;
    const h = hsh(X >> 3, Y >> 3, 7), lx = X & 7, ly = Y & 7;
    if (h % 5 === 0 && ((lx === 2 && ly >= 3 && ly <= 4) || (lx === 4 && ly >= 2 && ly <= 4) || (lx === 3 && ly === 5))) return GR.gd; // 풀잎 'v'
    if (h % 5 === 0 && lx === 4 && ly === 1) return GR.gl;
    if (h % 7 === 3 && lx === 5 && ly === 3) return GR.gl;
    return GR.g;
  }
  return dirtColor(X, Y);
}
const TUFT = [['.l.l.', 'lgdgl'], ['l...l', '.gdg.'], ['..l..', '.lgl.', 'lgdgl']];
const TUFT_PAL = { l: '#78b058', g: '#4e8a3e', d: '#2f5228' };
function drawTufts(cv, OX, OY) { // 풀밭 위 손으로 그린 풀포기
  const pal = TUFT_PAL;
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const z = zoneAt(gx, gy);
    if (!z || z.kind !== 'yard') continue;
    const h = hsh(gx, gy, 31);
    if (h % 3) continue;
    const X = gx * 16 + 3 + (h >>> 4) % 10, Y = gy * 16 + 3 + (h >>> 8) % 10;
    if (!grassy(X, Y)) continue;
    place(cv, OX, OY, X, Y, 0, TUFT[(h >>> 12) % 3], pal);
  }
}
function applyLight(cv, OX, OY) {
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const [X, Y] = pixWorld(px, py, OX, OY);
    if (X < 0 || Y < 0 || X >= GW * T || Y >= GH * T) continue;
    const z = zoneAt(Math.floor(X / T), Math.floor(Y / T));
    if (z && z.kind !== 'yard') continue;
    const L = lightAt(X, Y), b = bandOf(L, px, py);
    if (b >= 5) continue;
    const m = BAND_MUL[b], c = cv.get(px, py);
    const warm = b >= 3 ? 0.06 : 0; // 건물 가까이는 따뜻한 빛
    cv.set(px, py, [Math.round(c[0] * m + 255 * warm * m), Math.round(c[1] * m + 170 * warm * m), Math.round(c[2] * m + 80 * warm * m), 255]);
  }
}
// 맵 끝 EDGE_FADE 타일: 알파를 4단(2×2 바둑 섞기)으로 낮춰 페이지 배경과 이어지게
function fadeEdges(cv, OX, OY) {
  const B = [[0, 2], [3, 1]];
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const c = cv.get(px, py); if (!c[3]) continue;
    const [X, Y] = pixWorld(px, py, OX, OY);
    const e = Math.min(X, Y, GW * T - X, GH * T - Y) / T;
    if (e >= EDGE_FADE) continue;
    const a = Math.max(0, e / EDGE_FADE), lv = Math.min(4, Math.floor(a * 4 + B[py & 1][px & 1] / 4));
    if (!lv) cv.clear(px, py); else cv.set(px, py, [c[0], c[1], c[2], Math.round(lv * 255 / 4)]);
  }
}
function darken(cv, m) { const o = new Canvas(cv.w, cv.h); for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) { const c = cv.get(x, y); if (c[3]) o.set(x, y, [Math.round(c[0] * m), Math.round(c[1] * m), Math.round(c[2] * m), c[3]]); } return o; }
// 맵 밖 바깥 땅 그림(bg 밑에 깐다). pre = 끝 흐림 전 bg, fin = 완성 bg. 맵 안은 bg 끝 흐림 띠 밑에만 같은 그림을 깔아 이음매가 없다.
// 맵 밖: 바깥 땅 규칙 그대로(풀·흙·풀포기·정문 길) + 같은 빛 → 나무·덤불·바위·그루터기(멀수록 숲) → 어둠 계단 2단 + 디더로 사라짐.
// 소품은 맵 마름모 위로 한 픽셀도 걸치지 않는 자리만(bg가 덮으면 잘려 보이므로). 결과는 1024px 조각(겹침 4px)들.
function buildOuter(pre, fin, OX, OY, propImg) {
  const K = OUT_K, MW = GW * T, MH = GH * T;
  const ox0 = 32 * (GH + 2 * K) - OX, oy0 = 32 * K - OY; // 바깥 px = bg px + (ox0, oy0)
  const W = 32 * (GW + GH + 4 * K), Hh = 16 * (GW + GH + 4 * K);
  const OXo = OX + ox0, OYo = OY + oy0;
  const oc = new Canvas(W, Hh), D = oc.d;
  const inMap = (X, Y) => X >= 0 && Y >= 0 && X < MW && Y < MH;
  // 1) 땅
  for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
    const [X, Y] = pixWorld(px, py, OXo, OYo), bx = px - ox0, by = py - oy0;
    if (inMap(X, Y)) { if (bx >= 0 && by >= 0 && bx < fin.w && by < fin.h && fin.d[(by * fin.w + bx) * 4 + 3] < 255) oc.set(px, py, pre.get(bx, by)); continue; }
    if (outDist(X, Y) >= OUT_D1) continue;
    oc.set(px, py, yardColor(Math.floor(X), Math.floor(Y)));
  }
  // 2) 풀포기 (맵 끝에서 1타일 이상 떨어진 곳만)
  for (let gy = -K; gy < GH + K; gy++) for (let gx = -K; gx < GW + K; gx++) {
    if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) continue;
    const h = hsh(gx, gy, 31);
    if (h % 3) continue;
    const X = gx * 16 + 3 + (h >>> 4) % 10, Y = gy * 16 + 3 + (h >>> 8) % 10, d = outDist(X, Y);
    if (d < 1 || d > OUT_D0 || !grassy(X, Y)) continue;
    place(oc, OXo, OYo, X, Y, 0, TUFT[(h >>> 12) % 3], TUFT_PAL);
  }
  // 3) 빛: 맵 안 바깥 땅과 같은 규칙(applyLight)
  for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
    const i = (py * W + px) * 4; if (!D[i + 3]) continue;
    const [X, Y] = pixWorld(px, py, OXo, OYo); if (inMap(X, Y)) continue;
    const b = bandOf(lightAt(X, Y), px - ox0, py - oy0); if (b >= 5) continue;
    const m = BAND_MUL[b], warm = b >= 3 ? 0.06 : 0;
    D[i] = Math.round(D[i] * m + 255 * warm * m); D[i + 1] = Math.round(D[i + 1] * m + 170 * warm * m); D[i + 2] = Math.round(D[i + 2] * m + 80 * warm * m);
  }
  // 4) 소품: 멀수록 나무가 빽빽(숲), 덤불·바위·그루터기는 드문드문. 길 둘레 1타일은 비움
  const items = [];
  for (let gy = -K; gy < GH + K; gy++) for (let gx = -K; gx < GW + K; gx++) {
    if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) continue;
    const cx = (gx + 0.5) * T, cy = (gy + 0.5) * T, d = outDist(cx, cy);
    if (d < 0.8 || d > OUT_D1 - 1.5) continue;
    if ([[-T, 0], [T, 0], [0, 0], [0, -T], [0, T]].some(([dx, dy]) => roadAt(Math.floor(cx + dx), Math.floor(cy + dy)))) continue;
    const h = hsh(gx, gy, 91), r = (h % 10000) / 10000, pt = 0.05 + 0.33 * Math.min(1, Math.max(0, (d - 1) / 7));
    const key = r < pt ? 'tree' : r < pt + 0.07 ? 'bush' : r < pt + 0.095 ? 'rockS' : r < pt + 0.11 ? 'stump' : null;
    if (key) items.push({ key, gx, gy, flip: !!((h >>> 20) & 1) });
  }
  items.sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.gx - b.gx);
  const lit = {};
  let nProps = 0;
  for (const it of items) {
    const s = propImg(it.key), L = lightAt((it.gx + 0.5) * T, (it.gy + 0.5) * T), b = Math.min(5, Math.floor(L * 5 + 0.5));
    const cv = b < 5 ? (lit[it.key + b] ||= darken(s.cv, BAND_MUL[b] * 0.85 + 0.15)) : s.cv; // 맵 안 바깥 소품과 같은 어둡기
    const [sx, sy] = scr(it.gx * T, it.gy * T, 0), x0 = OXo + sx - (it.flip ? cv.w - s.ox : s.ox), y0 = OYo + sy - s.oy;
    let ok = true;
    for (let y = 0; y < cv.h && ok; y++) for (let x = 0; x < cv.w; x++) {
      if (!cv.d[(y * cv.w + x) * 4 + 3]) continue;
      const [X, Y] = pixWorld(x0 + x, y0 + y, OXo, OYo);
      if (X > -2 && Y > -2 && X < MW + 2 && Y < MH + 2) { ok = false; break; }
    }
    if (!ok) continue;
    oc.blit(cv, x0, y0, it.flip); nProps++;
  }
  // 5) 어둠 계단 + 사라짐(맵 밖 픽셀 전부, 화면 자리 기준)
  for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) {
    const i = (py * W + px) * 4; if (!D[i + 3]) continue;
    const [X, Y] = pixWorld(px, py, OXo, OYo), d = outDist(X, Y); if (d <= 0) continue;
    const th = (B44[(py - oy0) & 3][(px - ox0) & 3] + 0.5) / 16;
    if (d >= OUT_D1 || (d >= OUT_D0 && (d - OUT_D0) / (OUT_D1 - OUT_D0) >= th)) { D[i + 3] = 0; continue; }
    let lv = 0;
    OUT_STEP.forEach((s, k) => { if (d >= s || (d > s - 1 && d - (s - 1) > th)) lv = k + 1; });
    if (lv) { const m = OUT_MUL[lv]; D[i] = Math.round(D[i] * m); D[i + 1] = Math.round(D[i + 1] * m); D[i + 2] = Math.round(D[i + 2] * m); }
  }
  // 6) 조각내기: 1024 격자, 내용 있는 칸만, 4px 겹침(축소해 그릴 때 이음선 방지), 좌표는 4의 배수
  const parts = [], CS2 = 1024, OV = 4;
  for (let cy = 0; cy < Hh; cy += CS2) for (let cx = 0; cx < W; cx += CS2) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = cy; y < Math.min(Hh, cy + CS2); y++) for (let x = cx; x < Math.min(W, cx + CS2); x++) if (D[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue;
    x0 = Math.max(0, (x0 & ~3) - OV); y0 = Math.max(0, (y0 & ~3) - OV); x1 = Math.min(W, ((x1 + 4) & ~3) + OV); y1 = Math.min(Hh, ((y1 + 4) & ~3) + OV);
    const c = new Canvas(x1 - x0, y1 - y0);
    for (let y = y0; y < y1; y++) c.d.set(D.subarray((y * W + x0) * 4, (y * W + x1) * 4), (y - y0) * c.w * 4);
    parts.push({ cv: c, x: x0 - ox0, y: y0 - oy0, w: c.w, h: c.h });
  }
  return { parts, x: -ox0, y: -oy0, w: W, h: Hh, nProps };
}

// ── PNG 읽기 (외부 소품 그림용) ──────────────────────────
function decodePNG(buf) {
  let p = 8, w = 0, h = 0, bd = 8, ct = 6, pal = null, trns = null; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; }
    else if (type === 'PLTE') pal = d; else if (type === 'tRNS') trns = d; else if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  if (bd !== 8) throw new Error('PNG 비트 깊이 8만 지원');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], bpp = ch, stride = w * ch;
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[o - stride + x] : 0, c = x >= bpp && y ? px[o - stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v & 255;
    }
  }
  const cv = new Canvas(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * stride + x * ch; let c;
    if (ct === 6) c = [px[i], px[i + 1], px[i + 2], px[i + 3]];
    else if (ct === 2) c = [px[i], px[i + 1], px[i + 2], 255];
    else if (ct === 3) { const k = px[i]; c = [pal[k * 3], pal[k * 3 + 1], pal[k * 3 + 2], trns && k < trns.length ? trns[k] : 255]; }
    else if (ct === 0) c = [px[i], px[i], px[i], 255]; else c = [px[i], px[i], px[i], px[i + 1]];
    if (c[3]) cv.set(x, y, c);
  }
  return cv;
}
export { decodePNG };

// ── 외부 소품 묶음 (mine_props / amenity_props) ─────────────
const EXT = {}; // key → { cv, ax, ay, fx, fy, blocking, glows }
function loadPack(dir, file) {
  const f = path.join(PX, dir, file);
  if (!fs.existsSync(f)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [k, s] of Object.entries(j.sprites || {})) {
      const img = path.join(PX, dir, s.file);
      if (!fs.existsSync(img)) continue;
      // 두 묶음의 필드 이름이 달라 여기서 맞춤: footprint|fp, blocking|blocks, layer floor|ground
      EXT[dir + ':' + k] = { ...s, cv: decodePNG(fs.readFileSync(img)), ax: s.anchor[0], ay: s.anchor[1], fx: (s.footprint || s.fp)?.[0] || 1, fy: (s.footprint || s.fp)?.[1] || 1,
        blocking: s.blocking ?? s.blocks ?? true, layer: s.layer === 'ground' ? 'floor' : s.layer };
    }
    return j;
  } catch (e) { console.warn(dir + ' 읽기 실패:', e.message); return null; }
}
const MINE_PACK = loadPack('mine_props', 'mine_props.json');
const AMEN_PACK = loadPack('amenity_props', 'amenity_props.json');
if (!MINE_PACK || !AMEN_PACK) throw new Error('mine_props / amenity_props 묶음이 필요합니다');
const EXT_GLOWS = [];
// 묶음의 막힘 값 보정: 낮잠 포드는 뒤 칸에 눕는 자리가 있어 앞 칸(입구)을 열어야 들어갈 수 있다
const BLOCK_FIX = { 'amenity_props:napPod': ['1', '0'] };
const putExt = (pack, key, gx, gy) => {
  const e = EXT[pack + ':' + key];
  if (!e) throw new Error('묶음 그림 없음: ' + pack + ':' + key);
  for (const g of e.glows || []) EXT_GLOWS.push({ gx: gx + (g.dx ?? g.gx), gy: gy + (g.dy ?? g.gy), z: g.z, r: g.r, c: g.c });
  return put(pack + ':' + key, gx, gy, { ext: e, bake: e.layer === 'floor', block: BLOCK_FIX[pack + ':' + key] || e.blocking });
};

// ── 편의시설: 묶음 그림(amenity_props)을 이 건물 크기에 맞춰 새로 배치(그림은 그대로) ─────
// 묶음 방 이름 → 이 맵의 방 id (온천은 묶음에서 'spring'). 바닥·벽 무늬는 묶음 것, 배치·벽 장식 위치는 여기서.
const PACK_ROOM = { cafeteria: 'cafeteria', gym: 'gym', bath: 'spring', nap: 'nap', arcade: 'arcade', garden: 'garden' };
const AMEN_USED = {};
const AMEN_LAYOUT = {
  // 식당(8×6): 문 (0,2) 왼쪽 복도. 뒤 줄 주방·배식대·커피·주스, 식탁 셋(의자는 식탁 뒤 −Y쪽, 아래를 봄)
  cafeteria: {
    items: [['kitchenRange', 1, 0], ['serveCounter', 3, 0], ['coffeeMachine', 6, 0], ['juiceDispenser', 7, 0],
      ['cafeChairCoral', 2, 2], ['cafeChairSage', 3, 2], ['diningTable', 2, 3], ['cafeChairSage', 5, 2], ['cafeChairCoral', 6, 2], ['diningTable', 5, 3],
      ['cafeChairCoral', 5, 4], ['cafeChairSage', 6, 4], ['diningTable', 5, 5], ['smoothieBar', 2, 5], ['cafePlant', 0, 5], ['cafePlant', 7, 5]],
    spots: [['seat', 'eat', 4, 2, 2, 'down', 'right', { lift: 6 }], ['seat', 'eat', 5, 3, 2, 'down', 'left', { lift: 6 }],
      ['seat', 'eat', 7, 5, 2, 'down', 'right', { lift: 6 }], ['seat', 'eat', 8, 6, 2, 'down', 'left', { lift: 6 }],
      ['seat', 'eat', 10, 5, 4, 'down', 'right', { lift: 6 }], ['seat', 'eat', 11, 6, 4, 'down', 'left', { lift: 6 }],
      ['stand', 'eat', null, 4, 1, 'up', 'right']],
    decals: [{ key: 'menuBoard', face: 'left', a0: 40, c0: 24 }]
  },
  // 체력단련실(6×8): 문 (3,7) 앞 복도. 러닝머신 셋·덤벨 랙·스피닝 자전거 둘·샌드백·요가 매트 둘·벤치프레스
  gym: {
    items: [['treadmill', 0, 0], ['treadmill', 1, 0], ['treadmill', 2, 0], ['dumbbellRack', 4, 0], ['spinBike', 0, 4], ['spinBike', 1, 4],
      ['punchingBag', 5, 4], ['yogaMat', 0, 6], ['yogaMat', 1, 6], ['benchPress', 5, 6], ['cafePlant', 5, 2]],
    spots: [['stand', 'gym', null, 0, 1, 'down', 'right'], ['stand', 'gym', null, 1, 1, 'down', 'right'], ['stand', 'gym', null, 2, 1, 'down', 'right'],
      ['stand', 'gym', null, 4, 1, 'down', 'left'], ['seat', 'gym', 4, 0, 4, 'down', 'right', { lift: 12 }], ['seat', 'gym', 5, 1, 4, 'down', 'right', { lift: 12 }],
      ['stand', 'gym', null, 4, 4, 'down', 'right', { frame: 'act2' }], ['stand', 'gym', null, 0, 6, 'down', 'right', { frame: 'idle1' }], ['stand', 'gym', null, 1, 6, 'down', 'left', { frame: 'idle1' }]],
    decals: [{ key: 'mirror', face: 'right', a0: 24, c0: 4 }, { key: 'mirror', face: 'right', a0: 56, c0: 4 }]
  },
  // 온천(8×6): 문 (7,2) 오른쪽 복도. 탕 3×3(바닥에 구움) + 탕 안 자리 셋, 씻는 자리, 히노키 벤치 둘
  bath: {
    items: [['towelShelf', 0, 0], ['bucketStack', 1, 0], ['springPool', 2, 0], ['stoneLantern', 5, 0], ['springRock', 5, 1], ['bambooFenceX', 6, 0],
      ['hinokiBench', 1, 5], ['stoneLantern', 7, 5], ['springRock', 0, 5], ['hinokiBench', 4, 5]],
    spots: [['seat', 'soak', null, 2, 2, 'down', 'right', { pose: 'soak', lift: 0 }], ['seat', 'soak', null, 3, 2, 'down', 'left', { pose: 'soak', lift: 0 }],
      ['seat', 'soak', null, 4, 2, 'down', 'right', { pose: 'soak', lift: 0 }], ['stand', 'soak', null, 0, 2, 'down', 'right'],
      ['seat', 'bench', 6, 1, 5, 'down', 'right', { lift: 6 }], ['seat', 'bench', 6, 2, 5, 'down', 'left', { lift: 6 }],
      ['seat', 'bench', 9, 4, 5, 'down', 'right', { lift: 6 }], ['seat', 'bench', 9, 5, 5, 'down', 'left', { lift: 6 }]],
    decals: []
  },
  // 양호실(옛 수면실 자리, 방 id는 'nap' 그대로, 6×10): 문 (0,4)(0,5) 식당. 병상 = 캡슐 침대·포드 셋·요 셋(자리 모두 heal:true).
  // 손으로 찍은 소품(map3-infirmary.mjs): 약장 (0,2) 왼쪽 벽, 포드 사이 칸막이 커튼 (2,2), 간호 책상·의자 (2,4). 문 옆 벽에 붉은 십자(DECOR.nap). 문 옆 대기 자리 heal_wait (1,5)
  nap: {
    inf: [['med_cabinet', 0, 2], ['curtain_y', 2, 2], ['nurse_desk', 2, 4]],
    items: [['capsuleBunk', 0, 0], ['capsuleBunk', 2, 0], ['dimLamp', 4, 0], ['nightstand', 5, 0], ['napPod', 1, 2], ['napPod', 3, 2], ['napPod', 5, 2],
      ['futon', 0, 6], ['futon', 1, 6], ['futon', 2, 6], ['curtainY', 3, 6], ['nightstand', 5, 6], ['dimLamp', 0, 9], ['capsuleBunk', 4, 9]],
    spots: [['seat', 'nap', 4, 1, 2, 'down', 'right', { lift: 6 }], ['seat', 'nap', 5, 3, 2, 'down', 'left', { lift: 6 }], ['seat', 'nap', 6, 5, 2, 'down', 'right', { lift: 6 }],
      ['seat', 'nap', null, 0, 7, 'down', 'right', { lift: 2 }], ['seat', 'nap', null, 1, 7, 'down', 'left', { lift: 2 }], ['seat', 'nap', null, 2, 7, 'down', 'right', { lift: 2 }],
      ['stand', 'heal_wait', null, 1, 5, 'down', 'right']],
    decals: [{ key: 'moonLamp', face: 'left', a0: 40, c0: 18 }]
  },
  // 오락실(10×6): 문 (4,0) 뒤 복도. 오락기 넷·인형 뽑기 둘·에어하키·라운지 소파
  arcade: {
    items: [['arcadeBlue', 0, 0], ['arcadeTeal', 1, 0], ['arcadeGreen', 2, 0], ['arcadeRed', 6, 0], ['clawMachine', 7, 0], ['clawMachine', 8, 0], ['cafePlant', 9, 0],
      ['airHockey', 2, 3], ['loungeSofa', 7, 4], ['cafePlant', 0, 5], ['cafePlant', 9, 5]],
    spots: [['stand', 'game', null, 0, 1, 'up', 'right'], ['stand', 'game', null, 1, 1, 'up', 'left'], ['stand', 'game', null, 2, 1, 'up', 'right'],
      ['stand', 'game', null, 6, 1, 'up', 'left'], ['stand', 'game', null, 7, 1, 'up', 'right'],
      ['stand', 'game', null, 1, 3, 'down', 'right', { frame: 'act2' }], ['stand', 'game', null, 4, 3, 'down', 'left'],
      ['seat', 'bench', 8, 7, 4, 'down', 'right', { lift: 6 }], ['seat', 'bench', 8, 8, 4, 'down', 'left', { lift: 6 }]],
    decals: [{ key: 'neonPad', face: 'left', a0: 110, c0: 20 }]
  },
  // 정원(8×6, 지붕 없는 안뜰): 문 (6,0) 로비 → 디딤돌 길. 나무·화단 둘·파라솔 탁자·벤치. 연못(3×3)은 placePond()
  garden: {
    items: [['gardenTree', 0, 0], ['flowerBed', 2, 0], ['flowerBed', 4, 0], ['gardenTree', 7, 0], ['gardenBench', 0, 2],
      ['parasolTable', 3, 3], ['wateringCan', 7, 2], ['gardenTree', 0, 5], ['gardenTree', 7, 5]],
    spots: [['stand', 'garden', null, 2, 1, 'up', 'right', { frame: 'act1' }], ['stand', 'garden', null, 4, 1, 'up', 'left', { frame: 'act1' }],
      ['seat', 'bench', 4, 0, 2, 'down', 'right', { lift: 4 }], ['seat', 'bench', 4, 1, 2, 'down', 'left', { lift: 4 }]],
    decals: [],
    floorMask: ['00000010', '00111110', '00100000', '00100000', '00000000', '00000000']
  }
};
for (const [k, s] of Object.entries(infirmarySprites())) EXT['inf_props:' + k] = s;
function placeAmenities() {
  for (const [id, L] of Object.entries(AMEN_LAYOUT)) {
    const plan = AMEN_PACK.rooms?.[PACK_ROOM[id]];
    if (!plan) throw new Error('묶음 방 사양 없음: ' + id);
    AMEN_USED[id] = { ...plan, wallDecals: L.decals, floorMask: L.floorMask || null };
    const idx = L.items.map(([k, lx, ly]) => putExt('amenity_props', k, ...L_(id)(lx, ly)));
    for (const [k, lx, ly] of L.inf || []) putExt('inf_props', k, ...L_(id)(lx, ly));
    for (const [type, kind, prop, lx, ly, face, dir, o = {}] of L.spots) {
      const [sx, sy] = L_(id)(lx, ly);
      if (type === 'stand') stand(kind, sx, sy, face, dir, id, o.frame);
      else seat(kind, prop == null ? null : idx[prop], sx, sy, { face, dir, pose: o.pose || 'sit', lift: o.lift ?? 6, room: id });
      if (id === 'nap') (type === 'stand' ? STAND : SEATS).at(-1)[kind === 'heal_wait' ? 'healWait' : 'heal'] = true; // 양호실: 병상 heal, 문 옆 대기 heal_wait
    }
  }
}
// 묶음 바닥: rows 문자(1 문자 = 월드 1단위) → 팔레트, 방 원점 기준 주기 반복
const PACK_FLOOR = {};
function packFloorColor(id, gx, gy, u, v) {
  const plan = AMEN_USED[id]; if (!plan) return null;
  const R = ROOM[id], lx = gx - R.x0, ly = gy - R.y0;
  const alt = plan.floorAlt && plan.floorMask?.[ly]?.[lx] === '1', fk = alt ? plan.floorAlt : plan.floor;
  let F = PACK_FLOOR[fk];
  if (!F) { const f = AMEN_PACK.floors?.[fk]; if (!f) return null; F = PACK_FLOOR[fk] = { tw: f.period[0], th: f.period[1], rows: f.rows, pal: Object.fromEntries(Object.entries(f.palette).map(([k, c]) => [k, hex(c)])) }; }
  const ch = F.rows[mod(ly, F.th) * 16 + v]?.[mod(lx, F.tw) * 16 + u];
  return F.pal[ch] || null;
}

// ── 대련실 | 대장간 | 광산 (절벽·울타리 한 틀 25×10, 터 좌표 lx/ly) ───────────────────
// ly 0 / lx 0 = 뒤쪽 고원(절벽 윗면), ly 1 / lx 1 = 절벽 줄. lx 2~9 = 대련실(8×8), lx 10 = 가름 절벽, lx 11~16 = 대장간(6×8), lx 17 = 가름 절벽, lx 18~24 = 광산(7×8), lx 25 = 오른쪽 울타리.
// 안쪽 줄 ly 2~9, 앞 울타리 줄 ly 10. 흙길(로비 벽 뒤에 가려짐): 대련실 (5, 10~11) ← 뒷문(10,0) / 대장간 (15, 10~11) ← 뒷문(20,0) / 광산 (16,10~11)(17~18,10) ← 뒷문(21,0)
const DIV = 10, DIV2 = 17, QH = 10; // QH = 본채 줄 수(절벽 둘 + 안쪽 8)
const MINE_PORTAL = { lx: 19, ly: 1 }; // 4×1
const MINE_RAILS = [
  [22, 2, 'rail_y'], [22, 3, 'rail_switch_y'], [23, 3, 'rail_x'], [24, 3, 'rail_curve_mx_py'],
  [24, 4, 'rail_y'], [24, 5, 'rail_y'], [22, 4, 'rail_y'], [22, 5, 'rail_y']
];
// 입구 앞 길: 20열을 내려와 앞줄에서 왼쪽 18열 → 흙길 → 로비 뒷문
const MINE_PATH = new Set([...[2, 3, 4, 5, 6, 7, 8, 9].map((y) => '20,' + y), '19,9', '18,9', '18,10', '17,10', '16,10', '16,11']);
const MINE_PATH_OUT = new Set(['16,12']);
const MINE_LAYOUT = [ // [키, lx, ly] (절벽·레일·바닥 빼고)
  ['shed_x', 18, 2], ['hardhat_rack', 21, 2], ['coffee_crate', 23, 2], ['barrel', 18, 4], ['ore_sack', 19, 4], ['crane_x', 18, 7],
  ['minecart_y', 22, 5], ['minecart_y', 24, 5], ['lantern_post_x', 24, 2], ['lantern_post_x', 24, 9],
  ['ore_crate', 21, 4], ['pick_rock', 23, 9], ['cone', 22, 7], ['safety_sign', 21, 3]
];
// 바깥 땅과 터를 가르는 울타리(바깥 칸): 앞(ly 10, 흙길 칸 빼고)·오른쪽(lx 25)
const MINE_FENCE = [...[2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 19, 20, 21, 22, 23, 24].map((lx) => ['fence_x', lx, QH]), ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((ly) => ['fence_y', 25, ly])];
// 광석 바위 + 캐는 자리(모두 'down'): 바위가 +X면 dir right, +Y면 dir left
const MINE_ORE = [
  ['ore_teal', 19, 6, 19, 5, 'left'], ['ore_gold', 21, 7, 21, 6, 'left'], ['ore_teal', 23, 7, 23, 6, 'left'],
  ['ore_red', 22, 9, 21, 9, 'right'], ['ore_gold', 24, 8, 24, 7, 'left']
];
// 대련실(8×8): 복싱 링 5×5(높인 단, 로프 세 줄, 홍·청·중립 코너) — map3-ring.mjs. 링 둘레 한 칸 통로 + 앞 두 줄 관중석.
//  링 칸은 RING_H만큼 높다(map.json raised). 로프 변은 길찾기 벽, 계단 칸(홍 (4,8)·청 (8,4))으로만 오르내린다.
//  점수판(scoreBoardIso, 글씨 없음)은 뒤 절벽 벽 앞 (5,2). 코너 의자 홍 (3,8)·청 (8,3). 앞줄 벤치(위를 봄) 둘 (6~9,9), 등불 (9,7), 물통 (9,5).
const SPAR_RING = { lx: 3, ly: 3, n: 5 };
const SPAR_STEPS = [['ring_steps_y', 4, 8], ['ring_steps_x', 8, 4]];
const SPAR_FIGHT = [['spar_a', 4, 5, 'down', 'right'], ['spar_b', 6, 5, 'up', 'left']]; // 링 안 가운데 줄, 서로 마주봄(+X ↔ −X)
const SPAR_WATCH = [ // 링 쪽을 봄: 왼쪽 통로·뒤 통로(로프 뒤), 오른쪽 통로, 앞 통로
  [2, 4, 'down', 'right'], [2, 6, 'down', 'right'], [3, 2, 'down', 'left'], [7, 2, 'down', 'left'],
  [8, 5, 'up', 'left'], [8, 6, 'up', 'left'], [5, 8, 'up', 'right'], [7, 8, 'up', 'right']
];
const SPAR_LAYOUT = [['scoreboard', 5, 2], ['bench_x', 6, 9], ['bench_x', 8, 9], ['water_barrel', 9, 5]]; // 앞 왼쪽 (2~4, 8~9)은 비워 둔다(왼쪽·뒤 통로로 가는 길)
const SPAR_PATH = new Set(['5,11', '5,10', '5,9', '5,8']);
const SPAR = { a: -1, b: -1, watch: [], seats: [] };
// 링 칸(격자) · 높이 칸(raised) · 로프 벽(계단 칸 쪽만 열림)
const RING = { x0: QR.x0 + SPAR_RING.lx, y0: QR.y0 + SPAR_RING.ly, n: SPAR_RING.n };
const inRing = (x, y) => x >= RING.x0 && x < RING.x0 + RING.n && y >= RING.y0 && y < RING.y0 + RING.n;
const RING_OPEN = SPAR_STEPS.map(([, lx, ly]) => [QR.x0 + lx, QR.y0 + ly]);
const RAISED = [{ x0: RING.x0, y0: RING.y0, x1: RING.x0 + RING.n, y1: RING.y0 + RING.n, z: RING_H }, ...RING_OPEN.map(([x, y]) => ({ x0: x, y0: y, x1: x + 1, y1: y + 1, z: 5 }))];
const ringWall = (a, b) => { const ia = inRing(...a), ib = inRing(...b); if (ia === ib) return false; const o = ia ? b : a; return !RING_OPEN.some(([x, y]) => x === o[0] && y === o[1]); };
// 대장간(6×8, 2026-12-14 훈련장 자리): 뒤 왼쪽 모서리에 벽돌 화덕(2×2), 그 앞 모루 둘, 오른쪽 벽에 숫돌, 담금질 통·쇠 무기대·석탄 더미·벤치.
//  lx 15~16 줄은 앞 가름 절벽(lx 17)에 가려 잘 안 보이므로 소품은 lx 11~14(뒤 절벽·왼쪽 절벽 쪽)에 모은다. 벤치(쉬는 자리)만 오른쪽 앞.
//  길드원 자리는 모두 작업 소품의 −X/−Y쪽(얼굴이 보이게 아래를 봄): 모루 A (14,3) ← (14,2) · 모루 B (13,7) ← (13,6)·(12,7) · 숫돌 (11,6) ← (11,5)
//  대장장이 NPC 자리(map.json training.smith): 모루 A의 −X쪽 (13,3), 화덕을 등지고 모루를 봄. 길드원 자리와 겹치지 않음.
const FORGE_HEARTH = [11, 2];
const FORGE_ANVIL = [['a0', 14, 3, [[14, 2, 'left']]], ['a1', 13, 7, [[13, 6, 'left'], [12, 7, 'right']]]]; // [id, lx, ly, 치는 자리 [lx, ly, dir]]
const FORGE_GRIND = { at: [11, 6], from: [11, 5, 'left'], spark: [27, 13] }; // spark = 기울인 숫돌 그림(PNG)에서 칼이 닿는 바퀴 테 점(정면 (27,9) → 기울임 +4)
const FORGE_SMITH = [13, 3, 'down', 'right'];
const FORGE_LAYOUT = [['quench_barrel', 12, 4], ['blade_rack', 13, 2], ['coal_pile', 11, 4], ['bench_x', 15, 8]];
const TRAIN_PATH = new Set(['15,11', '15,10', '15,9', '14,9', '14,8', '14,7', '14,6', '14,5', '14,4', '13,4', '13,3']);
const TRAIN = { dummies: [], targets: [], anvils: [], grind: null, hearth: null, quench: null, smith: null }; // map.json용(정적 번호는 빌드 때 채움)
for (const [k, s] of Object.entries(trainSprites())) EXT['train_props:' + k] = s;
for (const [k, s] of Object.entries(ringSprites())) EXT['ring_props:' + k] = s;
function cliffKey(kind, lx, ly) {
  const h = hsh(lx, ly, 55) % 16;
  if (kind !== 'inner' && h === 0) return `cliff_${kind}_ore`;
  if (h === 1) return `cliff_${kind}_crystal`;
  return `cliff_${kind}_${hsh(lx, ly, 56) % 2 ? 'b' : 'a'}`;
}
function mineFloorKey(lx, ly) {
  const isP = (x, y) => MINE_PATH.has(`${x},${y}`) || MINE_PATH_OUT.has(`${x},${y}`);
  if (MINE_PATH.has(`${lx},${ly}`)) {
    const b = (isP(lx - 1, ly) ? 1 : 0) + (isP(lx + 1, ly) ? 2 : 0) + (isP(lx, ly - 1) ? 4 : 0) + (isP(lx, ly + 1) ? 8 : 0);
    return 'path_' + String(b).padStart(2, '0');
  }
  const h = hsh(lx, ly, 57) % 6;
  return h < 3 ? 'ground_a' : h < 5 ? 'ground_b' : 'ground_c';
}
function placeMine() {
  const R = QR, W = R.x1 - R.x0, Hh = R.y1 - R.y0, at = (k, lx, ly) => putExt('mine_props', k, R.x0 + lx, R.y0 + ly);
  // 바깥 절벽은 한 줄(ly 1 뒤 · lx 1 왼쪽)만 — 예전의 한 겹 더 세운 고원 줄(ly 0 · lx 0)은 없앴다(2026-12-14)
  at(cliffKey('inner', 1, 1), 1, 1);
  for (let lx = 2; lx < W; lx++) {
    if (lx === DIV || lx === DIV2) { at(cliffKey('inner', lx, 1), lx, 1); continue; } // 가름 등성이와 뒤 절벽이 만나는 안쪽 모서리
    if (lx >= MINE_PORTAL.lx && lx < MINE_PORTAL.lx + 4) { if (lx === MINE_PORTAL.lx) at('portal_x', lx, 1); continue; }
    at(lx === W - 1 ? cliffKey('outer', lx, 1) : cliffKey('x', lx, 1), lx, 1);
  }
  for (let ly = 2; ly < Hh; ly++) at(ly === Hh - 1 ? cliffKey('outer', 1, ly) : cliffKey('y', 1, ly), 1, ly);
  for (const D of [DIV, DIV2]) for (let ly = 2; ly < Hh; ly++) at(ly === Hh - 1 ? cliffKey('outer', D, ly) : cliffKey('y', D, ly), D, ly); // 대련실 | 훈련장 | 광산 가름 절벽(틈 없음)
  for (const [lx, ly, k] of MINE_RAILS) at(k, lx, ly);
  for (const [k, lx, ly] of MINE_LAYOUT) at(k, lx, ly);
  for (const [k, lx, ly] of MINE_FENCE) at(k, lx, ly);
  for (const [k, rx, ry, sx, sy, dir] of MINE_ORE) { at(k, rx, ry); stand('mine', R.x0 + sx, R.y0 + sy, 'down', dir, 'mine'); }
  // 대장간(방 id training): 화덕·모루·숫돌·담금질 통·무기대·석탄·벤치 + 망치질 자리(train:'anvil')·숫돌 자리(train:'grind')
  const tp = (k, lx, ly) => putExt('train_props', k, R.x0 + lx, R.y0 + ly);
  for (const [k, lx, ly] of FORGE_LAYOUT) {
    const i = tp(k, lx, ly);
    if (k === 'quench_barrel') TRAIN.quench = { tx: R.x0 + lx, ty: R.y0 + ly };
    if (k === 'bench_x') { seat('bench', i, R.x0 + lx, R.y0 + ly, { face: 'down', dir: 'right', lift: 6, room: 'training' }); seat('bench', i, R.x0 + lx + 1, R.y0 + ly, { face: 'down', dir: 'left', lift: 6, room: 'training' }); }
  }
  at('lantern_post_x', 16, 9);
  { const [lx, ly] = FORGE_HEARTH, prop = tp('hearth', lx, ly);
    TRAIN.hearth = { id: 'h0', prop, tx: R.x0 + lx, ty: R.y0 + ly, fp: [2, 2], frames: ['train_props_hearth', 'train_props_hearth_f1', 'train_props_hearth_f2'] }; }
  for (const [id, lx, ly, from] of FORGE_ANVIL) {
    const t = [R.x0 + lx, R.y0 + ly];
    TRAIN.anvils.push({ id, prop: tp('anvil', lx, ly), tx: t[0], ty: t[1] });
    for (const [sx, sy, dir] of from) { stand('train', R.x0 + sx, R.y0 + sy, 'down', dir, 'training'); Object.assign(STAND[STAND.length - 1], { train: 'anvil', ref: id, at: t }); }
  }
  { const [lx, ly] = FORGE_GRIND.at, [sx, sy, dir] = FORGE_GRIND.from, t = [R.x0 + lx, R.y0 + ly];
    TRAIN.grind = { id: 'g0', prop: tp('grindstone', lx, ly), tx: t[0], ty: t[1], spark: FORGE_GRIND.spark, frames: ['train_props_grindstone', 'train_props_grindstone_f1'] };
    stand('train', R.x0 + sx, R.y0 + sy, 'down', dir, 'training'); Object.assign(STAND[STAND.length - 1], { train: 'grind', ref: 'g0', at: t }); }
  { const [lx, ly, face, dir] = FORGE_SMITH, a = TRAIN.anvils[0];
    TRAIN.smith = { tx: R.x0 + lx, ty: R.y0 + ly, face, dir, at: [a.tx, a.ty], anvil: a.id }; }
  // 대련실: 복싱 링(바닥 단·계단은 배경에 굽고, 로프 네 변은 따로) + 코너 의자 + 점수판·앞줄 벤치(앉는 자리 넷)·물통·등불, 싸우는 자리 둘(spar_a/b, 링 높이만큼 lift) + 구경 자리(spar_watch)
  const rp = (k, lx, ly) => putExt('ring_props', k, R.x0 + lx, R.y0 + ly);
  for (const [k, dx, dy] of RING_PARTS) rp(k, SPAR_RING.lx + dx, SPAR_RING.ly + dy);
  for (const [k, lx, ly] of SPAR_STEPS) rp(k, lx, ly);
  rp('stool_red', 3, 8); rp('stool_blue', 8, 3);
  for (const [k, lx, ly] of SPAR_LAYOUT) {
    const i = tp(k, lx, ly);
    if (k === 'scoreboard') SPAR.board = { prop: i, tx: R.x0 + lx, ty: R.y0 + ly };
    if (k === 'bench_x') { SPAR.seats.push(SEATS.length); seat('bench', i, R.x0 + lx, R.y0 + ly, { face: 'up', dir: 'right', lift: 6, room: 'spar' }); SPAR.seats.push(SEATS.length); seat('bench', i, R.x0 + lx + 1, R.y0 + ly, { face: 'up', dir: 'left', lift: 6, room: 'spar' }); }
  }
  at('lantern_post_x', 9, 7);
  for (const [k, lx, ly, face, dir] of SPAR_FIGHT) { SPAR[k === 'spar_a' ? 'a' : 'b'] = STAND.length; stand('spar', R.x0 + lx, R.y0 + ly, face, dir, 'spar'); Object.assign(STAND[STAND.length - 1], { spar: k, lift: RING_H }); }
  for (const [lx, ly, face, dir] of SPAR_WATCH) { SPAR.watch.push(STAND.length); stand('spar', R.x0 + lx, R.y0 + ly, face, dir, 'spar'); STAND[STAND.length - 1].spar = 'spar_watch'; }
  // 큰 빛(등불·입구·크레인)은 바깥 밝기 계산에도 넣는다
  for (const p of P) if (p.ext && p.key.startsWith('mine_props:')) for (const g of p.ext.glows || []) if (g.r >= 30) LAMPS.push([p.gx + g.gx, p.gy + g.gy, 2.2]);
}
// 광산 바닥 그림(64×32 마름모)을 bg에 굽기: 광산 칸(+흙길) + 훈련장 쪽 절벽 밑(lx 0~1, ly 0~1)
function bakeMineFloor(bg, OX, OY) {
  const R = QR;
  for (let ly = 0; ly < R.y1 - R.y0 + 2; ly++) for (let lx = 0; lx < R.x1 - R.x0; lx++) {
    const z = zoneAt(R.x0 + lx, R.y0 + ly);
    if (!(z?.id === 'mine' || ((z?.id === 'training' || z?.id === 'spar') && (lx <= 1 || ly <= 1 || lx === DIV)))) continue;
    const e = EXT['mine_props:' + mineFloorKey(lx, ly)]; if (!e) continue;
    const [sx, sy] = scr((R.x0 + lx) * T, (R.y0 + ly) * T, 0);
    bg.blit(e.cv, OX + sx - e.ax, OY + sy - e.ay);
  }
}
// 대장간 바닥: 짙게 다져진 흙 + 쇠똥(슬래그) 부스러기 + 밟힌 길, 화덕 둘레는 그을음(격자 점 디더 두 단) (월드 단위)
function trainFloor(P) {
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v, lx = gx - QR.x0, ly = gy - QR.y0;
    const hx = (QR.x0 + FORGE_HEARTH[0] + 1) * 16, hy = (QR.y0 + FORGE_HEARTH[1] + 1) * 16, d = Math.hypot(X - hx, Y - hy) / 16;
    if (d < 2.1 || (d < 2.7 && ((X >> 1) + (Y >> 1)) % 2 === 0)) return d < 1.6 || ((X >> 1) + (Y >> 1)) % 4 === 0 ? P.sootD : P.soot;
    if (d < 3.4 && ((X >> 1) + (Y >> 1)) % 4 === 0) return P.soot;
    const onP = (x, y) => TRAIN_PATH.has(`${x},${y}`);
    if (onP(lx, ly)) {
      const e = Math.min(onP(lx - 1, ly) ? 9 : u, onP(lx + 1, ly) ? 9 : 15 - u, onP(lx, ly - 1) ? 9 : v, onP(lx, ly + 1) ? 9 : 15 - v);
      if (e >= 2 || ((u + v) & 1)) return hsh(X >> 2, Y >> 2, 41) % 9 === 0 ? P.pathD : P.path;
    }
    const h = hsh(X >> 3, Y >> 3, 42), qx = X & 7, qy = Y & 7;
    if (h % 7 === 0 && qy === 4 && (qx === 3 || qx === 4)) return P.peb;
    if (h % 7 === 0 && qy === 5 && (qx === 3 || qx === 4)) return P.pebD;
    if (h % 11 === 5 && qx === 6 && qy === 2) return P.hi;
    return vnoise(X / 36, Y / 36, 6) > 0.6 ? P.alt : P.base;
  };
}
// 대련실 바닥: 다져진 흙 + 잔돌 + 밟힌 길 (링은 map3-ring.mjs 단을 따로 굽는다)
function sparFloor(P) {
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v, lx = gx - QR.x0, ly = gy - QR.y0;
    const onP = (x, y) => SPAR_PATH.has(`${x},${y}`);
    if (onP(lx, ly)) {
      const e = Math.min(onP(lx - 1, ly) ? 9 : u, onP(lx + 1, ly) ? 9 : 15 - u, onP(lx, ly - 1) ? 9 : v, onP(lx, ly + 1) ? 9 : 15 - v);
      if (e >= 2 || ((u + v) & 1)) return hsh(X >> 2, Y >> 2, 41) % 9 === 0 ? P.pathD : P.path;
    }
    const h = hsh(X >> 3, Y >> 3, 62), qx = X & 7, qy = Y & 7;
    if (h % 7 === 0 && qy === 4 && (qx === 3 || qx === 4)) return P.peb;
    if (h % 7 === 0 && qy === 5 && (qx === 3 || qx === 4)) return P.pebD;
    return vnoise(X / 36, Y / 36, 7) > 0.6 ? P.alt : P.base;
  };
}
function drawTrainTufts(cv, OX, OY) { // 가장자리 쪽 풀포기 — 대장간(2026-12-14)부터는 안 그린다(그을린 흙바닥)
  return;
  const TUFT = [['.l.l.', 'lgdgl'], ['l...l', '.gdg.'], ['..l..', '.lgl.', 'lgdgl']];
  const pal = { l: '#78b058', g: '#4e8a3e', d: '#2f5228' };
  for (let ly = 2; ly < QH; ly++) for (let lx = DIV + 1; lx < DIV2; lx++) {
    const gx = QR.x0 + lx, gy = QR.y0 + ly, h = hsh(gx, gy, 43);
    if (TRAIN_PATH.has(`${lx},${ly}`) || zoneAt(gx, gy)?.id !== 'training') continue;
    const edge = lx === DIV2 - 1 || ly === 2 || ly === QH - 1;
    if (h % (edge ? 2 : 6)) continue;
    const X = gx * 16 + 2 + (h >>> 4) % 12, Y = gy * 16 + 2 + (h >>> 8) % 12;
    const d = Math.hypot(X / 16 - QR.x0 - TRAIN_SPAR.c[0], Y / 16 - QR.y0 - TRAIN_SPAR.c[1]);
    if (d < TRAIN_SPAR.r + 0.4) continue;
    place(cv, OX, OY, X, Y, 0, TUFT[(h >>> 12) % 3], pal);
  }
}
placeAmenities();
// 정원 연못(손으로 찍은 3×3, 바닥에 구움, 물 칸은 막힘) + 물가 자리(pond:true). map.json ponds[]에 물 칸·물가 칸을 적는다.
EXT['garden_props:pond3'] = pondSprite();
const POND = { id: 'pond0', room: 'garden', at: [4, 2], n: 3, stand: [3, 4, 'down', 'right'] };
function placePond() {
  const [gx, gy] = L_(POND.room)(...POND.at);
  putExt('garden_props', 'pond3', gx, gy);
  const [sx, sy] = L_(POND.room)(POND.stand[0], POND.stand[1]);
  stand('garden', sx, sy, POND.stand[2], POND.stand[3], POND.room); STAND[STAND.length - 1].pond = POND.id;
  POND.tiles = []; for (let j = 0; j < POND.n; j++) for (let i = 0; i < POND.n; i++) POND.tiles.push([gx + i, gy + j]);
}
placePond();
// 로비 가운데 크리스마스 트리: 다른 작업자 그림(px/xmas/tree.png + tree.json, 반짝임 3프레임 + 발광 마스크). 그림은 그대로 쓰고 자리·막힘·빛·구경 자리만 여기서.
const XMAS = { room: 'lobby', at: [5, 5], watch: [[4, 6, 'down', 'right'], [7, 5, 'up', 'left'], [6, 7, 'up', 'right'], [5, 4, 'down', 'left']], glow: { dx: 1, dy: 1, z: 30, r: 44, c: '255,214,140' } };
function placeXmas() {
  const dir = path.join(PX, 'xmas'), jf = path.join(dir, 'tree.json');
  if (!fs.existsSync(jf)) { console.warn('트리 그림 없음 — 건너뜀'); XMAS.skip = true; return; }
  const J = JSON.parse(fs.readFileSync(jf, 'utf8')), sheet = decodePNG(fs.readFileSync(path.join(dir, J.image)));
  const frame = (name) => { const [fx0, fy0, w, h] = J.frameRects[name], c = new Canvas(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.set(x, y, sheet.get(fx0 + x, fy0 + y)); return c; };
  XMAS.frames = J.anim.twinkle.map((n) => ({ name: 'xmas_tree_' + n, cv: frame(n) })); XMAS.fps = J.anim.fps;
  XMAS.glowImg = { name: 'xmas_tree_' + J.glowFrame, cv: frame(J.glowFrame) };
  EXT['xmas:tree'] = { cv: XMAS.frames[0].cv, ax: J.anchor[0], ay: J.anchor[1], fx: J.footprint[0], fy: J.footprint[1], blocking: J.blocking !== false, layer: 'static', glows: [XMAS.glow] };
  const [gx, gy] = L_(XMAS.room)(...XMAS.at);
  XMAS.tx = gx; XMAS.ty = gy; XMAS.prop = putExt('xmas', 'tree', gx, gy);
  XMAS.watchIdx = XMAS.watch.map(([lx, ly, face, dir2]) => { const [sx, sy] = L_(XMAS.room)(lx, ly); stand('tree_watch', sx, sy, face, dir2, XMAS.room); STAND.at(-1).xmas = true; return STAND.length - 1; });
}
placeXmas();
placeMine();
for (const [k, x, y] of YARD_PROPS) if (k === 'lampPost' || k === 'gatePillar') LAMPS.push([x + DX + 0.5, y + DY + 0.5, 3.4]);

// ── 바깥(yard) 구역 확정: 빛이 닿는 땅 ─────────────────────
const YARD_MIN = 0.17;
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (ZONE[y][x] < 0 && lightAt((x + 0.5) * T, (y + 0.5) * T) >= YARD_MIN) ZONE[y][x] = IDX.yard;
for (const [k, x, y] of YARD_PROPS) {
  const gx = x + DX, gy = y + DY, z = zoneAt(gx, gy);
  if (!z || z.kind !== 'yard') { console.warn(`바깥 소품 ${k} (${x},${y}) 자리가 바깥 땅이 아님 — 뺌`); continue; }
  if (Math.min(gx, gy, GW - 1 - gx, GH - 1 - gy) < EDGE_FADE + 0.5) continue; // 맵 끝 흐려지는 띠에는 소품을 두지 않음
  put(k, gx, gy);
}
// 로비 의뢰 게시판(map3-quest.mjs, 2×1, 판은 X축과 나란함 → +Y면이 보임): 현관 문(9,9)(10,9)과 정원 문(6,9) 사이 (7,8)~(8,8).
// 읽는 자리 둘 (7,9)(8,9)은 판 앞에서 −Y(판)를 본다. 쪽지는 quest.js가 map.json questBoard.notes 좌표에 그린다. P 끝에 넣어 기존 소품 id는 그대로.
const QBOARD = { room: 'lobby', at: [7, 8], read: [[7, 9, 'up', 'right'], [8, 9, 'up', 'right']] };
{
  for (const [k, s] of Object.entries(questSprites())) EXT['quest:' + k] = s;
  const [gx, gy] = L_(QBOARD.room)(...QBOARD.at);
  QBOARD.tx = gx; QBOARD.ty = gy; QBOARD.prop = putExt('quest', 'board', gx, gy);
  QBOARD.readIdx = QBOARD.read.map(([lx, ly, face, dir2]) => { const [sx, sy] = L_(QBOARD.room)(lx, ly); stand('quest', sx, sy, face, dir2, QBOARD.room); return STAND.length - 1; });
}

// ── 벽 ───────────────────────────────────────────────────
// 칸 경계마다 벽 종류: A = −쪽 칸, B = +쪽 칸. 보이는 면은 B쪽(+X/+Y).
// 건물 바깥 뒤(−Y)·왼쪽(−X) 테두리만 높은 벽(72). 방 사이 칸막이·앞 바깥 테두리는 낮은 벽(14). 정원은 생울타리. 기둥 없음.
const HEDGE = { h: H_LOW, face: 'hedge', cap: 'hedge', room: null };
function edgeType(A, B) {
  const a = inBld(A), b = inBld(B);
  if ((!a && !b) || A === B) return null;
  if (b) return B.id === 'garden' ? HEDGE : { h: a ? H_LOW : H_OUT, face: B.id, cap: B.wall, room: B.id }; // B 방의 뒤·옆 벽
  return A.id === 'garden' ? HEDGE : { h: H_LOW, face: A.id, cap: A.wall, room: A.id }; // A 방의 앞 바깥 벽
}
const typeKey = (t) => `${t.h}|${t.face}|${t.room}`;
const HE = Array.from({ length: GH + 1 }, () => Array(GW).fill(null)); // 가로 경계 y, 칸 x
const VE = Array.from({ length: GW + 1 }, () => Array(GH).fill(null)); // 세로 경계 x, 칸 y
// 바깥 높은 벽은 건물 뒤·왼쪽 윤곽에만: 그 벽 뒤(−쪽)에 다른 방 바닥이 있으면(앞으로 튀어나온 방의 옆·뒤) 낮춘다 — 바닥을 가리지 않게
const bldAt = (x, y) => inBld(zoneAt(x, y));
const behindBld = (dir, x, y) => { for (let k = 1; k <= Math.max(GW, GH); k++) for (let j = 0; j <= 2; j++) if (dir === 'h' ? bldAt(x - j, y - k) : bldAt(x - k, y - j)) return true; return false; };
const lowerIfBehind = (t, dir, x, y) => (t && t.h === H_OUT && behindBld(dir, x, y) ? { ...t, h: H_LOW } : t);
for (let y = 0; y <= GH; y++) for (let x = 0; x < GW; x++) {
  const A = zoneAt(x, y - 1), B = zoneAt(x, y), t = lowerIfBehind(edgeType(A, B), 'h', x, y);
  if (t) HE[y][x] = isDoor([x, y - 1], [x, y]) ? 'gap' : t;
}
for (let x = 0; x <= GW; x++) for (let y = 0; y < GH; y++) {
  const A = zoneAt(x - 1, y), B = zoneAt(x, y), t = lowerIfBehind(edgeType(A, B), 'v', x, y);
  if (t) VE[x][y] = isDoor([x - 1, y], [x, y]) ? 'gap' : t;
}
// 높은 바깥벽이 한 칸짜리로 툭 튀어나오면 낮은 벽으로 낮춘다
for (const dir of ['h', 'v']) {
  const E = dir === 'h' ? HE : VE;
  for (let L = 0; L < E.length; L++) for (let i = 0; i < E[L].length; i++) {
    const w = E[L][i]; if (!w || w === 'gap' || w.h !== H_OUT) continue;
    const same = (j) => { const o = E[L][j]; return o && o !== 'gap' && o.h === H_OUT; };
    if (!same(i - 1) && !same(i + 1)) E[L][i] = { ...w, h: H_LOW };
  }
}
const edgeAt = (dir, L, i) => (dir === 'h' ? HE[L]?.[i] : VE[L]?.[i]) || null;
const wallAt = (dir, L, i) => { const w = edgeAt(dir, L, i); return w && w !== 'gap' ? w : null; };
function runsOf(dir) {
  const out = [], NL = dir === 'h' ? GH + 1 : GW + 1, NI = dir === 'h' ? GW : GH;
  for (let L = 0; L < NL; L++) {
    let s = -1;
    for (let i = 0; i <= NI; i++) {
      const w = i < NI ? wallAt(dir, L, i) : null, prev = s >= 0 ? wallAt(dir, L, i - 1) : null;
      if (s >= 0 && (!w || typeKey(w) !== typeKey(prev))) { out.push({ dir, L, s, e: i, t: prev }); s = -1; }
      if (w && s < 0) s = i;
    }
  }
  return out;
}
const SEGS = [...runsOf('h'), ...runsOf('v')].map((r) => {
  const gapAt = (i) => edgeAt(r.dir, r.L, i) === 'gap';
  // 문틀: 문 옆 벽 끝에 벽 색 가는 문설주
  const jS = gapAt(r.s - 1), jE = gapAt(r.e);
  // 모서리 메우기: 가로 벽이 시작하는 곳에서 세로 벽이 아래로만 이어지면 모서리 네모(벽 두께)가 빈다 → 가로 벽을 두께만큼 앞으로
  const ext = r.dir === 'h' && wallAt('v', r.s, r.L) && !wallAt('v', r.s, r.L - 1) ? WALL_T : 0;
  const a0 = r.s * T - ext, a1 = r.e * T;
  const b = r.dir === 'h' ? { x0: a0, x1: a1, y0: r.L * T - WALL_T, y1: r.L * T } : { x0: r.L * T - WALL_T, x1: r.L * T, y0: a0, y1: a1 };
  const fp = r.dir === 'h' ? [r.s - ext / T, r.e, r.L, r.L] : [r.L, r.L, r.s, r.e];
  return { ...r, ...b, z1: r.t.h, jS, jE, fp, decals: [], pdecals: [], signs: [], emblem: null };
});
// 로비 뒤 높은 벽: FLEXUS 엠블럼 C 간판
{
  const R = ROOM.lobby, s = SEGS.find((q) => q.dir === 'h' && q.L === R.y0 && q.t.room === 'lobby' && q.z1 === H_OUT);
  if (!s) throw new Error('로비 뒤 높은 벽 없음');
  s.emblem = true;
}

// 벽 장식: 방마다 back(뒤 벽, X 위치) / left(옆 벽, Y 위치). 방 원점 기준 월드 단위 [키, 시작 위치, 높이]
const DECOR = {
  gpt: { back: [['whiteboard', 24, 24], ['clock', 140, 40]], left: [['posterA', 20, 30], ['sticky', 60, 34]], sign: { side: 'back', at: 96, z: 50 } },
  claude: { back: [['sconce', 8, 44], ['painting', 100, 24]], left: [], sign: { side: 'back', at: 72, z: 50 } },
  gemini: { back: [], left: [['gamePoster', 16, 26], ['neonPC', 90, 30]], sign: { side: 'left', at: 56, z: 46 } },
  lobby: { back: [], left: [] },
  gate: { back: [], left: [] },
  nap: { back: [], left: [['redCross', 52, 2]] } // 양호실 문(옆 벽 64~96) 바로 앞 낮은 칸막이에
};
const PLACED_DECOR = []; // 빛 계산용 [방 id, side, 월드 a(가운데), z(가운데), 반지름, 색]
function fitDecor() {
  for (const R of ROOMS) {
    const D = DECOR[R.id] || { back: [], left: [] };
    const reqs = [];
    for (const side of ['back', 'left']) for (const [k, a, z] of D[side] || []) { const d = WALL_DEC[k]; reqs.push({ side, a, z, w: d.rows[0].length, h: d.rows.length, put: (s, a1) => s.decals.push([k, a1, z]), glow: { sconce: ['255,206,130', 44], neonPC: ['127,230,246', 46], screenWide: ['127,246,255', 34], gamePoster: ['90,200,240', 22] }[k] }); }
    for (const w of AMEN_USED[R.id]?.wallDecals || []) {
      const d = AMEN_PACK.decals?.[w.key]; if (!d) continue;
      reqs.push({ side: w.face === 'left' ? 'back' : 'left', a: w.a0, z: w.c0, w: d.size[0], h: d.size[1], put: (s, a1) => s.pdecals.push({ ...d, a: a1, z: w.c0 }), glow: d.glow ? [d.glow.c, d.glow.r] : null });
    }
    if (D.sign) { const cv = logoSign(R.id), w = Math.ceil(cv.w / 2); reqs.push({ side: D.sign.side, a: D.sign.at - w / 2, z: D.sign.z, w, h: 0, put: (s, a1) => s.signs.push({ cv, at: a1 + w / 2, z: D.sign.z }), glow: [{ gpt: '255,255,255', claude: '255,170,120', gemini: '120,180,255' }[R.id], 46], sign: true }); }
    for (const q of reqs) {
      const dir = q.side === 'back' ? 'h' : 'v', L = q.side === 'back' ? R.y0 : R.x0, base = (q.side === 'back' ? R.x0 : R.y0) * T;
      const segs = SEGS.filter((s) => s.dir === dir && s.L === L && s.t.room === R.id).map((s) => ({ s, lo: (dir === 'h' ? s.x0 : s.y0) - base + 1, hi: (dir === 'h' ? s.x1 : s.y1) - base - 1 }));
      let best = null, bd = 1e9;
      for (const g of segs) {
        if (g.hi - g.lo < q.w) continue;
        const a1 = Math.max(g.lo, Math.min(g.hi - q.w, q.a)), d = Math.abs(a1 - q.a);
        if (d < bd) { bd = d; best = { g, a1 }; }
      }
      if (!best || (q.h && q.z + q.h > best.g.s.z1 - 4)) { console.warn(`벽 장식 자리 없음: ${R.id} ${q.side} ${q.a}`); continue; }
      const segBase = (dir === 'h' ? best.g.s.x0 : best.g.s.y0) - base;
      q.put(best.g.s, best.a1 - segBase); // 조각 원점 기준
      if (q.glow) PLACED_DECOR.push([R.id, q.side, (best.a1 + q.w / 2) / T, q.z + q.h / 2, q.glow[1], q.glow[0]]);
    }
  }
}
fitDecor();
function faceTexOf(key) {
  if (key === 'hedge') return hedgeTex;
  if (key === 'stone') return wallTex('stone');
  const R = ROOM[key], plan = AMEN_USED[key], AW = plan && AMEN_WALLS[plan.wall];
  return AW ? AW.tex : wallTex(R.wall);
}
const rgbOf = (c) => (Array.isArray(c) ? c : hex(c));
const dim = (c, m) => { const [r, g, b] = rgbOf(c); return [Math.round(r * m), Math.round(g * m), Math.round(b * m), 255]; };
function segTex(seg) {
  const base = faceTexOf(seg.t.face), cap = CAP[seg.t.cap] || CAP.stone;
  const main = seg.dir === 'h' ? 'left' : 'right', off = seg.dir === 'h' ? seg.x0 : seg.y0;
  return (face, a, c, info) => {
    const b = info.b;
    if (face === 'top') {
      if (seg.t.face === 'hedge') return base('top', a, c, info);
      return (seg.dir === 'h' ? c === b.y1 - 1 : a === b.x1 - 1) ? cap[0] : cap[1];
    }
    if (face === main) return base(main, a + off, c, info);
    // 벽 끝 면(문 틈·끝): 어둡게
    const col = base('right', a + off, c, info);
    return col ? dim(col, 0.72) : null;
  };
}
// FLEXUS 엠블럼 C를 벽 면(Y = 두께 면)에 새로 그린다: 벽 위 한 점(X, Z) → 글자 좌표(gu = X, gv = 아래로 Z×EM_S).
// 바닥용 도형(map3-tiles.mjs drawEmblemC)을 벽 기울기로 1×에서 다시 칠함(그림을 늘이거나 줄이지 않음).
const EM_S = 0.64; // 벽 높이 1단위 = 글자 0.64단위 (바닥에 누운 것과 비슷한 글자 비율)
const EM_L = drawEmblemC([], 0, 0, () => {}).length;
function drawWallEmblem(cv, ox, oy, W, Dp, z1, cx = W / 2) {
  const gu0 = cx - EM_L / 2, vTop = z1 - 7 - 9 / EM_S; // 상자 위(gv −9)가 벽 띠 바로 밑
  const pixels = [];
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const sx = px + 0.5 - ox, sy = py + 0.5 - oy, X = sx / 2 + Dp, Z = X + Dp - sy;
    if (X < 0 || X > W || Z < 3 || Z > z1 - 4) continue;
    const gu = X - gu0, gv = (vTop - Z) * EM_S;
    if (gu < -20 || gu > EM_L + 20 || gv < -12 || gv > 32) continue;
    pixels.push([px + ',' + py, 4 * gv - 0.5, -4 * gu - 0.5]);
  }
  drawEmblemC(pixels, 0, 0, (x, y, c) => cv.set(x, y, hex(c)));
  return { a: cx, z: vTop - 10 / EM_S };
}
function renderSeg(seg) {
  const W = seg.x1 - seg.x0, Dp = seg.y1 - seg.y0;
  const pad = seg.signs.length ? 40 : 2;
  const { cv, ox, oy } = propCanvas(Math.ceil(W / T) + 1, Math.ceil(Dp / T) + 1, seg.z1 + 9, pad);
  const st = segTex(seg), cap = CAP[seg.t.cap] || CAP.stone, hedge = seg.t.face === 'hedge';
  // 문틀: 벽 끝 2단위, 벽과 같은 두께·같은 색(조금 어둡게), 벽보다 2 높고 갓은 벽 갓 색
  const FW = 2, zt = seg.z1 + 2;
  const postTex = (face, a, c, info) => { if (face === 'top') return cap[0]; if (c >= info.b.z1 - 2) return cap[1]; const col = st(face, a, c, info); return col ? dim(col, 0.86) : null; };
  const post = (atEnd, z0) => { const bb = seg.dir === 'h' ? { x0: atEnd ? W - FW : 0, x1: atEnd ? W : FW, y0: 0, y1: Dp } : { x0: 0, x1: W, y0: atEnd ? Dp - FW : 0, y1: atEnd ? Dp : FW }; box(cv, ox, oy, { ...bb, z0, z1: zt }, postTex); };
  box(cv, ox, oy, { x0: 0, x1: W, y0: 0, y1: Dp, z0: 0, z1: seg.z1 }, st);
  if (!hedge && seg.jS) post(false, seg.z1); // 앞쪽 끝 문설주는 벽 위로 나온 부분만(안쪽 면이 벽 면을 덮지 않게)
  if (!hedge && seg.jE) post(true, 0);
  const face = seg.dir === 'h' ? 'left' : 'right', plane = seg.dir === 'h' ? Dp : W;
  for (const [k, a, z] of seg.decals) { const d = WALL_DEC[k]; decal(cv, ox, oy, face, plane, a, z, d.rows, d.pal); }
  for (const d of seg.pdecals) decal(cv, ox, oy, face, plane, d.a, d.z, d.rows, d.palette);
  if (seg.emblem) {
    const R = ROOM.lobby, e = drawWallEmblem(cv, ox, oy, W, Dp, seg.z1, ((R.x0 + R.x1) / 2) * T - seg.x0);
    PLACED_DECOR.push(['lobby', 'back', (seg.x0 + e.a) / T - R.x0, +e.z.toFixed(1), 64, '120,230,246']);
  }
  outline(cv, LINE2);
  for (const s of seg.signs) { // 로고 간판: 벽면 기울기를 따라 반측면으로 붙인다(가로 2px당 1px, 늘이기 없음)
    const [sx, sy] = seg.dir === 'h' ? scr(s.at, Dp, s.z) : scr(W, s.at, s.z);
    const r = isoShear(s.cv, seg.dir === 'h' ? 1 : -1), cx = Math.floor(s.cv.w / 2);
    cv.blit(r.cv, Math.round(ox + sx - s.cv.w / 2), Math.round(oy + sy - s.cv.h / 2 - r.dy(cx)));
  }
  return trim(cv, ox, oy);
}

// ── 길찾기 격자 ──────────────────────────────────────────
function navGrid() {
  const block = Array.from({ length: GH }, (_, y) => Array.from({ length: GW }, (_, x) => (zoneAt(x, y) ? 0 : 1)));
  P.forEach((p) => {
    if (p.block === false) return;
    const d = p.ext ? { fx: p.ext.fx, fy: p.ext.fy } : PROPS[p.key];
    for (let y = p.gy; y < p.gy + d.fy; y++) for (let x = p.gx; x < p.gx + d.fx; x++) {
      if (y >= GH || x >= GW) continue;
      if (Array.isArray(p.block) && p.block[y - p.gy]?.[x - p.gx] === '0') continue;
      block[y][x] = 1;
    }
  });
  const e = Array.from({ length: GH }, () => Array(GW).fill(0));
  const s = Array.from({ length: GH }, () => Array(GW).fill(0));
  const fenceEdge = (A, a, b) => QUARRY.has(A.id); // 광산 둘레는 절벽·울타리: 바깥 땅과 안 이어짐(로비 뒷문으로만)
  const blocked = (a, b) => {
    if (ringWall(a, b)) return true; // 복싱 링 로프 변(계단 칸 쪽만 열림)
    const A = zoneAt(...a), B = zoneAt(...b);
    if (!A || !B || A === B) return false;
    if (isDoor(a, b)) return false;
    if (inBld(A) || inBld(B)) return true;
    if (fenceEdge(A, a, b) || fenceEdge(B, a, b)) return true;
    return false;
  };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (x + 1 < GW && blocked([x, y], [x + 1, y])) e[y][x] = 1;
    if (y + 1 < GH && blocked([x, y], [x, y + 1])) s[y][x] = 1;
  }
  return { block: block.map((r) => r.join('')), e: e.map((r) => r.join('')), s: s.map((r) => r.join('')) };
}
function stepper(nav) {
  const open = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && nav.block[y][x] === '0';
  const edgeOK = (x, y, x2, y2) => {
    if (x2 === x + 1) return nav.e[y][x] === '0';
    if (x2 === x - 1) return nav.e[y][x2] === '0';
    if (y2 === y + 1) return nav.s[y][x] === '0';
    if (y2 === y - 1) return nav.s[y2][x] === '0';
    return false;
  };
  const can = (x, y, dx, dy, destOpen = open) => {
    const x2 = x + dx, y2 = y + dy;
    if (!destOpen(x2, y2)) return false;
    if (!dx || !dy) return edgeOK(x, y, x2, y2);
    return open(x2, y) && open(x, y2) && edgeOK(x, y, x2, y) && edgeOK(x2, y, x2, y2) && edgeOK(x, y, x, y2) && edgeOK(x, y2, x2, y2);
  };
  return { open, can };
}
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function flood(nav, sx, sy, ok = () => true, dirs = DIRS8) {
  const { can } = stepper(nav);
  const seen = Array.from({ length: GH }, () => Array(GW).fill(false));
  const q = [[sx, sy]]; seen[sy][sx] = true;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of dirs) if (can(x, y, dx, dy) && !seen[y + dy][x + dx] && ok(x + dx, y + dy)) { seen[y + dy][x + dx] = true; q.push([x + dx, y + dy]); }
  }
  return seen;
}
const outdoorOK = (x, y) => { const z = zoneAt(x, y); return !!z && (z.kind === 'yard' || QUARRY.has(z.id)); };
function reachCheck(nav, spawns) {
  const { can } = stepper(nav);
  const seen = flood(nav, SPAWN.tx, SPAWN.ty);
  const bad = [];
  for (const s of SEATS) {
    const ok = DIRS8.some(([dx, dy]) => { const nx = s.tx + dx, ny = s.ty + dy; return nx >= 0 && ny >= 0 && nx < GW && ny < GH && seen[ny][nx] && can(nx, ny, -dx, -dy, (x, y) => x === s.tx && y === s.ty); });
    if (!ok) bad.push(`seat ${s.kind} (${s.tx},${s.ty})`);
  }
  for (const s of STAND) if (!seen[s.ty][s.tx]) bad.push(`stand ${s.kind} (${s.tx},${s.ty})`);
  for (const d of DOORS) for (const p of [d.in, d.out]) if (!seen[p[1]][p[0]]) bad.push(`door ${d.room}-${d.walk} (${p})`);
  const gseen = flood(nav, GATE_DOOR.from[0], GATE_DOOR.from[1], outdoorOK);
  for (const m of spawns) if (!gseen[m.ty][m.tx]) bad.push(`monsterSpawn (${m.tx},${m.ty})`);
  return bad;
}
// 몬스터 출발점: 어두운 바깥 가장자리에서 정문까지 바깥으로 닿는 칸 중 서로 멀리 떨어진 8곳
function pickMonsterSpawns(nav) {
  const gseen = flood(nav, GATE_DOOR.from[0], GATE_DOOR.from[1], outdoorOK);
  const cand = [];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!gseen[y][x] || zoneAt(x, y)?.kind !== 'yard' || nav.block[y][x] !== '0') continue;
    const L = lightAt((x + 0.5) * T, (y + 0.5) * T);
    if (L < L_MIN + 0.1 && Math.min(x, y, GW - 1 - x, GH - 1 - y) >= EDGE_FADE + 0.5) cand.push([x, y]);
  }
  const pick = [];
  const cx = GW / 2, cy = GH / 2;
  cand.sort((a, b) => Math.hypot(b[0] - cx, b[1] - cy) - Math.hypot(a[0] - cx, a[1] - cy));
  if (cand.length) pick.push(cand[0]);
  while (pick.length < 8 && pick.length < cand.length) {
    let best = null, bd = -1;
    for (const c of cand) { const d = Math.min(...pick.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))); if (d > bd) { bd = d; best = c; } }
    pick.push(best);
  }
  return pick.map(([tx, ty]) => ({ tx, ty }));
}
function monsterRoute(nav, from) {
  const { can } = stepper(nav);
  const prev = new Map(), k = (x, y) => y * GW + x;
  const q = [[from.tx, from.ty]]; prev.set(k(from.tx, from.ty), null);
  const [gx, gy] = GATE_DOOR.from;
  while (q.length) {
    const [x, y] = q.shift();
    if (x === gx && y === gy) break;
    for (const [dx, dy] of DIRS8.slice(0, 4)) if (can(x, y, dx, dy) && zoneAt(x + dx, y + dy)?.kind === 'yard' && !prev.has(k(x + dx, y + dy))) { prev.set(k(x + dx, y + dy), [x, y]); q.push([x + dx, y + dy]); }
  }
  if (!prev.has(k(gx, gy))) return null;
  const route = []; let c = [gx, gy];
  while (c) { route.unshift(c); c = prev.get(k(c[0], c[1])); }
  return route;
}

// ── 광원(클라이언트용) ───────────────────────────────────
function makeGlows() {
  const G = [];
  const g = (gx, gy, z, r, c) => G.push({ gx: +gx.toFixed(2), gy: +gy.toFixed(2), z, r, c });
  for (const p of P) {
    const k = p.key;
    if (k === 'deskGpt') g(p.gx + 0.5, p.gy + 0.4, 26, 22, '235,240,245');
    else if (k === 'deskClaude') { g(p.gx + 0.45, p.gy + 0.35, 22, 18, '255,236,200'); g(p.gx + 0.8, p.gy + 0.25, 24, 22, '255,200,120'); }
    else if (k === 'deskGem') g(p.gx + 0.45, p.gy + 0.4, 26, 24, '90,170,255');
    else if (k === 'floorLamp') g(p.gx + 0.5, p.gy + 0.5, 48, 46, '255,200,120');
    else if (k === 'drinkFridge') g(p.gx + 0.5, p.gy + 0.9, 30, 28, '127,230,246');
    else if (k === 'vending') g(p.gx + 0.5, p.gy + 0.6, 30, 26, '255,190,120');
    else if (k === 'board') g(p.gx + 1, p.gy + 0.6, 30, 32, '127,246,255');
    else if (k === 'lampPost') g(p.gx + 0.5, p.gy + 0.5, 70, 80, '255,200,110');
    else if (k === 'gatePillar') g(p.gx + 0.5, p.gy + 0.5, 72, 70, '255,200,110');
    else if (k === 'copier') g(p.gx + 0.4, p.gy + 0.9, 20, 8, '120,255,160');
  }
  // 벽 네온(보이는 면, 3칸마다)·장식·간판
  const NEONC = { gpt: '255,255,255', gemini: '127,230,246', stone: '127,246,255', gym: '251,188,4', arcade: '255,211,74' };
  for (const s of SEGS) {
    if (s.t.face === 'hedge' || s.t.h < 40) continue;
    const c = NEONC[s.t.face === 'stone' ? 'stone' : ROOM[s.t.face]?.wall]; if (!c) continue;
    for (let i = s.s + 1.5; i < s.e; i += 3) s.dir === 'h' ? g(i, s.L + 0.1, neonZ(s.z1), 36, c) : g(s.L + 0.1, i, neonZ(s.z1), 36, c);
  }
  for (const [id, side, a, z, r, c] of PLACED_DECOR) { const R = ROOM[id]; side === 'back' ? g(R.x0 + a, R.y0 + 0.1, z, r, c) : g(R.x0 + 0.1, R.y0 + a, z, r, c); }
  for (const e of EXT_GLOWS) g(e.gx, e.gy, e.z, e.r, e.c);
  return G;
}

// ── 정렬 ─────────────────────────────────────────────────
// 발자국이 한 축에서만 떨어지면 그 축으로, 두 축 다 떨어지면(대각선으로 비낀 것: 붙인 방의 벽 끝·모서리) 깊이 합으로
function behind(A, B) {
  const sx = A.fp[1] <= B.fp[0] || B.fp[1] <= A.fp[0], sy = A.fp[3] <= B.fp[2] || B.fp[3] <= A.fp[2];
  if (sx && !sy) return A.fp[1] <= B.fp[0];
  if (sy && !sx) return A.fp[3] <= B.fp[2];
  return (A.fp[0] + A.fp[1] + A.fp[2] + A.fp[3]) < (B.fp[0] + B.fp[1] + B.fp[2] + B.fp[3]);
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
  if (order.length !== n) { const left = list.filter((_, i) => !order.includes(i)); throw new Error('정렬 순환: ' + (n - order.length) + ' ' + left.slice(0, 60).map((q) => q.id + '[' + q.fp.map((v) => +(+v).toFixed(2)).join(',') + ']').join(' ')); }
  return order.map((i) => list[i]);
}

// ── 빌드 ─────────────────────────────────────────────────
export function build() {
  // 캔버스: 바닥 있는 칸(바깥 포함)에서 3칸 더 (끝은 완전 검정)
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (zoneAt(x, y)) { u0 = Math.min(u0, x - y - 1); u1 = Math.max(u1, x - y + 1); v0 = Math.min(v0, x + y); v1 = Math.max(v1, x + y + 2); }
  const PAD = 3;
  const OX = Math.round(-(u0 - PAD) * 32), OY = Math.round(-(v0 - PAD) * 16 + H_OUT + 24);
  const CW = Math.round((u1 - u0 + PAD * 2) * 32), CH = Math.round((v1 - v0 + PAD * 2) * 16 + H_OUT + 24);
  const bg = new Canvas(CW, CH);
  drawGround(bg, OX, OY);
  drawPortedFloors(bg, OX, OY);
  drawThresholds(bg, OX, OY);
  drawTufts(bg, OX, OY);
  drawTrainTufts(bg, OX, OY);

  const sprites = {};
  const imgOf = (p) => {
    if (p.ext) return (sprites[p.key.replace(':', '_')] ||= { cv: p.ext.cv, ox: p.ext.ax, oy: p.ext.ay });
    return (sprites[p.key] ||= (() => { const s = renderProp(p.key); dePurple(s.cv); return s; })());
  };
  bakeMineFloor(bg, OX, OY);
  for (const p of P.filter((q) => q.bake)) { const s = imgOf(p); const [sx, sy] = scr(p.gx * T, p.gy * T, p.z); bg.blit(s.cv, OX + sx - s.ox, OY + sy - s.oy); }
  applyLight(bg, OX, OY);
  const preFade = new Canvas(bg.w, bg.h); preFade.d.set(bg.d);
  fadeEdges(bg, OX, OY);
  const outer = buildOuter(preFade, bg, OX, OY, (k) => imgOf({ key: k }));

  const statics = [];
  P.forEach((p, idx) => {
    if (p.bake) return;
    let s = imgOf(p);
    let img = p.ext ? p.key.replace(':', '_') : p.key;
    const z = zoneAt(p.gx, p.gy);
    if (!z || z.kind === 'yard') { // 바깥 소품은 그 자리 밝기로 어둡게
      const L = lightAt((p.gx + 0.5) * T, (p.gy + 0.5) * T), b = Math.min(5, Math.floor(L * 5 + 0.5));
      if (b < 5) { img = img + '_d' + b; sprites[img] ||= { ...s, cv: darken(s.cv, BAND_MUL[b] * 0.85 + 0.15) }; s = sprites[img]; }
    }
    const fx = p.ext ? p.ext.fx : PROPS[p.key].fx, fy = p.ext ? p.ext.fy : PROPS[p.key].fy;
    const [sx, sy] = scr(p.gx * T, p.gy * T, p.z);
    const fp = p.fpY ? [p.gx, p.gx + fx, p.gy + p.fpY[0], p.gy + p.fpY[1]] : [p.gx, p.gx + fx, p.gy, p.gy + fy];
    statics.push({ id: 'p' + idx, prop: idx, img, x: OX + sx - s.ox, y: OY + sy - s.oy, w: s.cv.w, h: s.cv.h, fp });
  });
  SEGS.forEach((seg, i) => {
    const id = `wall${i}_${seg.dir}${seg.L}_${seg.s}`, s = renderSeg(seg); sprites[id] = s;
    const [sx, sy] = scr(seg.x0, seg.y0, 0);
    statics.push({ id, prop: null, img: id, x: OX + sx - s.ox, y: OY + sy - s.oy, w: s.cv.w, h: s.cv.h, fp: seg.fp });
  });
  const sorted = topoSort(statics);
  const idOfProp = new Map(sorted.filter((s) => s.prop != null).map((s) => [s.prop, s.id]));
  for (const d of TRAIN.dummies) { const k = d.hit.replace('train_props_', ''); sprites[d.hit] ||= { cv: EXT['train_props:' + k].cv }; }
  for (const o of [TRAIN.hearth, TRAIN.grind]) for (const n of o?.frames || []) sprites[n] ||= { cv: EXT['train_props:' + n.replace('train_props_', '')].cv }; // 대장간 애니 프레임(같은 캔버스·앵커)
  if (!XMAS.skip) for (const f of [...XMAS.frames, XMAS.glowImg]) sprites[f.name] ||= { cv: f.cv };
  const xmasSt = XMAS.skip ? null : statics.find((s) => s.prop === XMAS.prop);
  const xmas = XMAS.skip ? null : { room: XMAS.room, static: idOfProp.get(XMAS.prop), tx: XMAS.tx, ty: XMAS.ty, fp: [2, 2], x: xmasSt.x, y: xmasSt.y, frames: XMAS.frames.map((f) => f.name), fps: XMAS.fps, glowImg: XMAS.glowImg.name,
    glow: { gx: XMAS.tx + XMAS.glow.dx, gy: XMAS.ty + XMAS.glow.dy, z: XMAS.glow.z, r: XMAS.glow.r, c: XMAS.glow.c }, watch: XMAS.watchIdx.map((i) => 'st' + i) };
  const qbSt = statics.find((s) => s.prop === QBOARD.prop), qbE = EXT['quest:board'];
  // 쪽지 텍셀 (X, Z) → 맵 픽셀 두 점: (ox + 2(X − plane), oy + X + plane − Z − 1) 과 (+1, +1)
  const questBoard = { room: QBOARD.room, static: idOfProp.get(QBOARD.prop), tx: QBOARD.tx, ty: QBOARD.ty, fp: [2, 1], ox: qbSt.x + qbE.ax, oy: qbSt.y + qbE.ay, x: qbSt.x, y: qbSt.y, w: qbSt.w, h: qbSt.h,
    plane: QB_PLANE.y1, note: [6, 9], slots: NOTE_SLOTS, read: QBOARD.readIdx.map((i) => 'st' + i) };
  const withSt = (o) => { if (!o) return null; const { prop, ...r } = o; return { ...r, static: idOfProp.get(prop) }; };
  const training = { kind: 'forge', dummies: TRAIN.dummies.map(withSt), targets: TRAIN.targets.map(withSt), hearth: withSt(TRAIN.hearth), anvils: TRAIN.anvils.map(withSt), grind: withSt(TRAIN.grind), quench: TRAIN.quench, smith: TRAIN.smith };

  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  for (const [k, s] of Object.entries(sprites)) s.cv.save(path.join(OUT, k + '.png'));
  bg.save(path.join(OUT, 'bg.png'));
  outer.parts.forEach((p, i) => { p.file = `outer_${i}.png`; p.cv.save(path.join(OUT, p.file)); });

  const nav = navGrid();
  const spawns = pickMonsterSpawns(nav);
  const bad = reachCheck(nav, spawns);
  const pseen = flood(nav, SPAWN.tx, SPAWN.ty), wet = new Set(POND.tiles.map(([x, y]) => x + ',' + y));
  const pondEdge = [];
  for (const [x, y] of POND.tiles) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
    if (wet.has(k) || !pseen[ny]?.[nx] || zoneAt(nx, ny)?.id !== POND.room || pondEdge.some((e) => e[0] === nx && e[1] === ny)) continue;
    pondEdge.push([nx, ny, -dx, -dy]); // 물가 칸 + 물 쪽 방향
  }
  const spar = { room: 'spar', ring: { tx: RING.x0, ty: RING.y0, n: RING.n, z: RING_H }, a: 'st' + SPAR.a, b: 'st' + SPAR.b, watch: SPAR.watch.map((i) => 'st' + i), seats: SPAR.seats.map((i) => 's' + i), board: { tx: SPAR.board.tx, ty: SPAR.board.ty, static: idOfProp.get(SPAR.board.prop) } };
  const ponds = [{ id: POND.id, room: POND.room, tiles: POND.tiles, edge: pondEdge, stands: STAND.map((s, i) => s.pond ? 'st' + i : null).filter(Boolean) }];
  const route = spawns.length ? monsterRoute(nav, spawns[0]) : null;
  if (!route) bad.push('monsterRoute 없음');
  if (spawns.length < 8) bad.push('monsterSpawns ' + spawns.length + '곳');
  const roomOfTile = (x, y) => zoneAt(x, y)?.id;
  const seats = SEATS.map((s, i) => ({ id: 's' + i, kind: s.kind, tx: s.tx, ty: s.ty, face: s.face, dir: s.dir, pose: s.pose, lift: s.lift, room: s.room || roomOfTile(s.tx, s.ty), after: s.prop == null ? null : idOfProp.get(s.prop), ...(s.heal ? { heal: true } : {}) }));
  const stands = STAND.map((s, i) => { const o = { id: 'st' + i, kind: s.kind, tx: s.tx, ty: s.ty, face: s.face, dir: s.dir, room: s.room || roomOfTile(s.tx, s.ty) }; if (s.frame) o.frame = s.frame; if (s.pond) o.pond = s.pond; if (s.healWait) o.type = 'heal_wait'; if (s.xmas) o.type = 'tree_watch'; if (s.spar) { o.type = 'spar'; o.spar = s.spar; } if (s.lift) o.lift = s.lift; if (s.train) { o.train = s.train; if (s.ref) { o.ref = s.ref; o.at = s.at; } } return o; });
  const map = {
    version: 3, tile: T, gw: GW, gh: GH, ox: OX, oy: OY, width: CW, height: CH,
    rooms: ALL.map((r) => {
      const o = { id: r.id, name: r.name, x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 };
      if (r.kind === 'yard') o.outdoor = true;
      const lb = QUARRY.has(r.id) ? r.main : r; // 광산 이름표는 채석장 본채 앞줄(흙길 말고)
      if (r.kind === 'in' || r.kind === 'out') { o.lx = +((lb.x0 + lb.x1) / 2).toFixed(2); o.ly = +(lb.y1 - 0.6).toFixed(2); }
      if (r.kind === 'out') o.outdoor = true;
      return o;
    }),
    roomGrid: ZONE.map((row) => row.map((i) => (i < 0 ? '.' : i.toString(36))).join('')),
    spawn: SPAWN, landing: LANDING, nav,
    raised: RAISED, // 높인 바닥(복싱 링·계단): 이 칸에 선 캐릭터를 z만큼 올려 그림
    statics: sorted.map(({ prop, ...s }) => s),
    seats, stands,
    glows: makeGlows(),
    gateDoor: GATE_DOOR,
    doors: DOORS.map((d) => ({ room: d.room, walk: d.walk, in: d.in, out: d.out })),
    monsterSpawns: spawns,
    monsterRoute: route,
    training,
    ponds,
    spar,
    xmas,
    questBoard,
    // 맵 밖 바깥 땅(bg 밑에 그림). x·y·w·h = 맵 px. tiles = 맵 끝에서 그린 타일 수, dark = 여기부터 디더로 사라짐, end = 완전 투명
    outer: { bg: OUT_BG, tiles: OUT_K, dark: OUT_D0, end: OUT_D1, x: outer.x, y: outer.y, w: outer.w, h: outer.h, props: outer.nProps, parts: outer.parts.map(({ file, x, y, w, h }) => ({ file, x, y, w, h })) }
  };
  fs.writeFileSync(path.join(OUT, 'map.json'), JSON.stringify(map));
  return { map, bg, sprites, sorted, bad };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = Date.now();
  const { map, bg, sprites, sorted, bad } = build();
  console.log(`grid ${map.gw}x${map.gh} map ${map.width}x${map.height} statics ${map.statics.length} (벽 ${SEGS.length}, 기둥 없음) seats ${map.seats.length} stands ${map.stands.length} glows ${map.glows.length} (${Date.now() - t0}ms)`);
  const per = {};
  for (const s of map.seats) per[`${s.room}:${s.kind}`] = (per[`${s.room}:${s.kind}`] || 0) + 1;
  for (const s of map.stands) per[`${s.room}:stand-${s.kind}`] = (per[`${s.room}:stand-${s.kind}`] || 0) + 1;
  console.log(JSON.stringify(per));
  console.log('landing', JSON.stringify(map.landing), 'gateDoor', JSON.stringify(map.gateDoor), 'spawns', JSON.stringify(map.monsterSpawns));
  console.log('monsterRoute', map.monsterRoute?.length, '칸');
  console.log(bad.length ? '닿지 않는 자리: ' + bad.join(', ') : '모든 자리 도달 가능');
  const pi = process.argv.indexOf('--preview');
  if (pi > 0) {
    // 미리보기: chars_v5 시트로 길드원을 자리에 앉힘(맵 2배 = CS 2)
    const CJ = JSON.parse(fs.readFileSync(path.join(PX, 'chars_v5/chars.json'), 'utf8'));
    const files = fs.readdirSync(path.join(PX, 'chars_v5')).filter((f) => f.endsWith('.png'));
    const sheets = files.map((f) => decodePNG(fs.readFileSync(path.join(PX, 'chars_v5', f))));
    const fr = (sh, name) => { const i = CJ.frames.indexOf(name); const c = new Canvas(CJ.frameW * 2, CJ.frameH * 2); for (let y = 0; y < CJ.frameH * 2; y++) for (let x = 0; x < CJ.frameW * 2; x++) c.set(x, y, sh.get(i * CJ.frameW + (x >> 1), y >> 1)); return c; };
    const cv = new Canvas(bg.w, bg.h); cv.blit(bg, 0, 0);
    const chars = [];
    map.seats.forEach((s, i) => chars.push({ s, k: i % sheets.length }));
    map.stands.forEach((s, i) => { if (i % 2 === 0) chars.push({ s, k: (i + 3) % sheets.length, stand: true }); });
    const drawChar = ({ s, k, stand }) => {
      const back = s.face === 'up';
      const name = stand ? (back ? 'up' : 'down') : (s.pose === 'soak' ? 'down_sit' : back ? 'up_sit' : 'down_sit');
      const f = fr(sheets[k], name);
      const [sx, sy] = scr((s.tx + 0.5) * T, (s.ty + 0.5) * T);
      const flip = s.dir === 'left';
      cv.blit(f, map.ox + sx - CJ.foot[0] * 2, map.oy + sy - CJ.foot[1] * 2 - (stand ? 0 : (s.lift || 0)) + (s.pose === 'soak' ? 10 : 0), flip);
    };
    for (const st of sorted) {
      cv.blit(sprites[st.img].cv, st.x, st.y);
      chars.filter((c) => !c.stand && c.s.after === st.id).forEach(drawChar);
    }
    chars.filter((c) => c.stand || c.s.after == null).forEach(drawChar);
    // 반투명 끝자락은 페이지 배경색(#17151d 근처) 위에 섞어서 미리보기
    const PG = [20, 18, 25];
    for (let i = 0; i < cv.d.length; i += 4) { const al = cv.d[i + 3] / 255; for (let k = 0; k < 3; k++) cv.d[i + k] = Math.round(cv.d[i + k] * al + PG[k] * (1 - al)); cv.d[i + 3] = 255; }
    preview(cv, Number(process.argv[pi + 2] || 1), '#000000').save(process.argv[pi + 1]);
  }
}
