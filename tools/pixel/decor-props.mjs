// 꾸미기 모드(public/guild/decor.js)용 바닥 소품 4종: 벽이 낮아져 못 걸게 된 벽 장식을 바닥에 세우는 판으로 다시 그림.
//  체력단련실 거울 → 스탠드 거울 · 오락실 네온 패드 → 스탠드 네온 간판 · 수면실 달 무드등 → 달 스탠드 · 식당 메뉴판 → A자 입간판
// 그리는 법은 props-src.mjs와 같다: iso.mjs 상자(box·ramp) + 손으로 찍은 면 그림(decal) + 바깥선(LINE2) + trim.
// 실행: node tools/pixel/decor-props.mjs [--preview 파일.png]
// 출력: public/assets/guild/px/decor/{키}.png + decor.json(anchor = 뒤 모서리 원점의 그림 속 위치, footprint, blocking, glows)
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Canvas, preview, hex as hexOf } from './px.mjs';
import { box, ramp, decal, outline, propCanvas, trim } from './iso.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../public/assets/guild/px/decor');
const LINE2 = '#100c12';
const box4 = (cv, ox, oy, x0, x1, y0, y1, z0, z1, m, opt) => box(cv, ox, oy, { x0, x1, y0, y1, z0, z1 }, ramp(m, opt));

// 재질(기존 맵 소품 램프와 같은 톤)
const STEEL_DK = { top: '#3b4052', left: '#2c2f36', right: '#1d2029', hi: '#4c5268', edge: '#454b5f' };
const BLACK = { top: '#22252b', left: '#16181d', right: '#101115', hi: '#2e3138', edge: '#2a2d33' };
const OAK = { hi: '#c99a62', top: '#a8794a', left: '#8a5f39', right: '#66452a', edge: '#b98a55', lip: '#946640', lipR: '#6e4a2d' };
const BRASS = { hi: '#ffe7a0', top: '#e0ad44', left: '#b8842a', right: '#8a5e1c', edge: '#f3cd6a' };

// ── 1. 스탠드 거울(체력단련실): 검은 틀 + 은빛 유리 + 사선 반사 줄. 유리 8×32 텍셀(텍셀 = 가로 2px·세로 1px) ──
const MIRROR_PAL = { m: '#a9bfcc', M: '#c8dbe4', n: '#8aa2b2', N: '#7a92a2', W: '#eef6fa' };
const MIRROR_GLASS = Array.from({ length: 32 }, (_, j) => Array.from({ length: 8 }, (_, i) => {
  const d = (i + Math.floor(j / 2)) % 14;                  // 벽 거울 데칼과 같은 사선 반사(2행마다 1칸)
  if (d === 5 || d === 6) return j > 23 ? 'N' : 'M';
  if (d === 8) return j > 23 ? 'n' : 'W';
  return j > 23 ? 'n' : 'm';
}).join(''));
function floorMirror() {
  const { cv, ox, oy } = propCanvas(1, 1, 44);
  box4(cv, ox, oy, 2, 14, 9, 13, 0, 2, STEEL_DK);          // 받침
  box4(cv, ox, oy, 3, 13, 10, 12, 2, 38, STEEL_DK);        // 틀
  decal(cv, ox, oy, 'left', 12, 4, 4, MIRROR_GLASS, MIRROR_PAL); // 유리(Y=12 면, X 4..11, Z 4..35)
  outline(cv, LINE2);
  return trim(cv, ox, oy);
}

// ── 2. 스탠드 네온 간판(오락실): 검은 판에 청록 게임 패드 + 빨강 버튼, 관 둘레 1텍셀 어두운 번짐 ──
const NEON_CORE = [
  '..tttttttttt..',
  '.t..........t.',
  't..t.....r...t',
  't.ttt...r.r..t',
  't..t.....r...t',
  't.....tt.....t',
  '.t...t..t...t.',
  '..ttt....ttt..'
];
const NEON_PAL = { t: '#7ff4ea', r: '#ff7a6a', T: '#174442', R: '#4a1a1a', k: '#121317' };
const NEON_ROWS = (() => {
  const core = NEON_CORE.flatMap((r) => [r, r]); // 세로 2배(벽 데칼과 같은 비율)
  return core.map((row, j) => [...row].map((k, i) => {
    if (k !== '.') return k;
    let near = 'k';
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const n = core[j + dj]?.[i + di]; if (n === 't') near = 'T'; else if (n === 'r' && near === 'k') near = 'R'; }
    return near;
  }).join(''));
})();
function neonSign() {
  const { cv, ox, oy } = propCanvas(1, 1, 44);
  box4(cv, ox, oy, 2, 14, 9, 13, 0, 1, BLACK);             // 발판
  box4(cv, ox, oy, 4, 5, 10, 12, 1, 16, STEEL_DK);         // 다리 둘
  box4(cv, ox, oy, 11, 12, 10, 12, 1, 16, STEEL_DK);
  box4(cv, ox, oy, 1, 15, 10, 12, 16, 36, BLACK);          // 판
  decal(cv, ox, oy, 'left', 12, 1, 18, NEON_ROWS, NEON_PAL);
  outline(cv, LINE2);
  return trim(cv, ox, oy);
}

// ── 3. 달 스탠드(수면실): 둥근 받침 + 황동 기둥 + 초승달 등판(손 그림 12×12) ──
const MOON_PAL = { o: '#100c12', m: '#1a2130', y: '#ffe9bc', Y: '#fff4d8', s: '#e8c890' };
const MOON_ROWS = [ // 화면 그대로(1문자 = 1px) 둥근 달 전등: 왼쪽은 밤(남색), 오른쪽은 따뜻한 빛
  '....oooooo....',
  '..oommsyyyoo..',
  '.ommmsyyYYyyo.',
  '.ommsyyYYYYyo.',
  'ommmsyyYYYYYyo',
  'ommmsyyYYYYYyo',
  'ommmsyyYYYYyyo',
  'ommmssyyYYYyyo',
  'ommmmsyyyyyyso',
  '.ommmssyyyyso.',
  '.oommmsssssoo.',
  '..oommmmmmoo..',
  '....oooooo....'
];
function moonLamp() {
  const { cv, ox, oy } = propCanvas(1, 1, 48);
  box4(cv, ox, oy, 4, 12, 4, 12, 0, 2, BLACK);             // 받침
  box4(cv, ox, oy, 7, 9, 7, 9, 2, 30, BRASS);              // 기둥
  box4(cv, ox, oy, 6, 10, 6, 10, 29, 32, BLACK);           // 전구 받침
  const top = oy + 16 - 32, g = new Canvas(14, 13);         // 기둥 꼭대기 화면 위치에 둥근 전등
  MOON_ROWS.forEach((r, j) => [...r].forEach((k, i) => { if (MOON_PAL[k]) g.set(i, j, hexOf(MOON_PAL[k])); }));
  cv.blit(g, ox - 7, top - 11);
  outline(cv, LINE2);
  return trim(cv, ox, oy);
}

// ── 4. A자 입간판(식당): 오크 틀 + 칠판(음식 아이콘·분필 줄·노란 값 막대, 글자 없음) + 뒤 다리 ──
const MENU_PAL = { b: '#1f2a24', B: '#26332c', w: '#eef1f2', y: '#ffd36a', u: '#e0a050', g: '#8fd468', r: '#e0483b', c: '#7fd0ff', o: '#8e5a34' };
const MENU_ROWS = [
  'bbbbbbbbbb',
  'bbuuuubbbb',
  'buuuuuubbb',
  'bggggggbbb',
  'brrrrrrbbb',
  'buuuuuubbb',
  'bbbbbbbbbb',
  'bwwwwbyyyb',
  'bbbbbbbbbb',
  'bwwwbbyyyb',
  'bbbbbbbbbb',
  'bBBBBBBBBb',
  'bbbbbbbbbb',
  'bbbccccbbb',
  'bbbccccbbb',
  'bbbwwwwbbb',
  'bbbbbbbbbb',
  'bwwwwwbyyb',
  'bbbbbbbbbb',
  'bwwwbbbyyb',
  'bbbbbbbbbb'
];
function menuBoard() {
  const { cv, ox, oy } = propCanvas(1, 1, 36);
  for (let z = 0; z < 24; z += 3) { const y = 5 + Math.floor((z * 5) / 24); box4(cv, ox, oy, 3, 13, y, y + 1, z, z + 3, OAK, { lip: false }); } // 뒤 다리판(옆에서 보면 A자 빗변)
  box4(cv, ox, oy, 2, 14, 10, 11, 0, 27, OAK);             // 앞판 틀
  decal(cv, ox, oy, 'left', 11, 3, 3, MENU_ROWS, MENU_PAL); // 칠판(Y=11 면, X 3..12, Z 3..23)
  outline(cv, LINE2);
  return trim(cv, ox, oy);
}

const ITEMS = {
  floorMirror: { draw: floorMirror, name: '스탠드 거울', room: 'gym', glows: [] },
  neonSign: { draw: neonSign, name: '네온 입간판', room: 'arcade', glows: [{ dx: 0.5, dy: 0.7, z: 26, r: 40, c: '63,220,208' }] },
  moonLamp: { draw: moonLamp, name: '달 스탠드', room: 'nap', glows: [{ dx: 0.5, dy: 0.5, z: 36, r: 32, c: '255,220,160' }] },
  menuBoard: { draw: menuBoard, name: 'A자 메뉴판', room: 'cafeteria', glows: [] }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT, { recursive: true });
  const meta = { version: 1, note: 'tools/pixel/decor-props.mjs 출력. anchor = 발밑 뒤 모서리(타일 원점)의 그림 속 픽셀 위치', sprites: {} };
  const out = [];
  for (const [k, it] of Object.entries(ITEMS)) {
    const s = it.draw();
    s.cv.save(path.join(OUT, k + '.png'));
    meta.sprites[k] = { file: k + '.png', name: it.name, room: it.room, w: s.cv.w, h: s.cv.h, anchor: [s.ox, s.oy], footprint: [1, 1], blocking: true, glows: it.glows };
    out.push(s);
    console.log(k, s.cv.w + 'x' + s.cv.h, 'anchor', s.ox, s.oy);
  }
  fs.writeFileSync(path.join(OUT, 'decor.json'), JSON.stringify(meta, null, 1));
  const pi = process.argv.indexOf('--preview');
  if (pi > 0) {
    const W = out.reduce((a, s) => a + s.cv.w + 8, 8), H = Math.max(...out.map((s) => s.cv.h)) + 16;
    const sheet = new Canvas(W, H);
    let x = 8;
    for (const s of out) { sheet.blit(s.cv, x, H - 8 - s.cv.h); x += s.cv.w + 8; }
    preview(sheet, 6, '#3a3b44').save(process.argv[pi + 1]);
  }
}
