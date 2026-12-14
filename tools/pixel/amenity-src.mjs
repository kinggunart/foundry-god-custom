// 편의시설 확장 공사: 식당·체력단련실·온천·수면실·오락실·정원 소품 도트 원본.
// 맵 v3와 같은 2:1 아이소(타일 16단위 = 64×32px, sx = 2(X−Y), sy = X+Y−Z), 같은 외곽선(#100c12), 빛은 왼쪽 위
// (윗면 밝게 · 왼쪽 면(+Y) 중간 · 오른쪽 면(+X) 어둡게).
// 상자형 몸체는 iso.box로 면을 정확히 세우고, 작은 물건·식물·화면·바위는 손으로 찍은 그리드(행 문자열)로 얹는다.
// 노이즈·필터·축소 없음. 보라 계열 색 없음.
import { grid, hex } from './px.mjs';
import { box, ramp, decal, scr, T } from './iso.mjs';

export const LINE = '#100c12';
export const H = hex;
export { T };

// ── 기본 도구 ────────────────────────────────────────────
// 상자: b = [x0,x1,y0,y1,z0,z1], m = 재질 램프 또는 셰이드 함수
export const B = (cv, ox, oy, b, m, opt) =>
  box(cv, ox, oy, { x0: b[0], x1: b[1], y0: b[2], y1: b[3], z0: b[4], z1: b[5] }, typeof m === 'function' ? m : ramp(m, opt));
// 손 그리드를 월드 점(X,Y,Z)에 놓는다: 그리드 아랫변 가운데가 그 점
export function put(cv, ox, oy, X, Y, Z, rows, pal) {
  const g = grid(rows, pal);
  const [sx, sy] = scr(X, Y, Z);
  cv.blit(g, Math.round(ox + sx - g.w / 2), Math.round(oy + sy - g.h + 1));
}
// X축을 향한 원판(Y–Z 평면, 두께 th). Z 1단위 = 1px라서 세로 반지름은 2r(그래야 화면에서 둥글게 섬): 앞면(X = X1)은 반지름별 색, 두께 부분은 edge 색. 픽셀마다 월드로 되돌려 판정 → 매끈한 타원
// pal = { hub, hole, face, faceHi, rim, edge }
export function disc(cv, ox, oy, X1, Yc, Zc, r, th, pal) {
  const [sx, sy] = scr(X1, Yc, Zc);
  const inside = (px, py, X) => { const u = (px + 0.5 - ox) / 2, v = py + 0.5 - oy, Y = X - u, Z = X + Y - v; return [Y - Yc, Z - Zc]; };
  for (let py = Math.floor(oy + sy - 3 * r - th - 4); py <= oy + sy + 3 * r + th + 4; py++) for (let px = Math.floor(ox + sx - 2 * r - 2 * th - 4); px <= ox + sx + 2 * r + 4; px++) {
    const [dy, dz] = inside(px, py, X1), rho = Math.hypot(dy / r, dz / (2 * r));
    if (rho <= 1) {
      const k = rho < 0.16 ? pal.hole : rho < 0.32 ? pal.hub : rho > 0.82 ? pal.rim : (dz > 0 && dy < 0 && rho > 0.5 ? pal.faceHi : pal.face);
      cv.set(px, py, hex(k)); continue;
    }
    for (let t = 0.5; t <= th; t += 0.5) { const [ey, ez] = inside(px, py, X1 - t); if (Math.hypot(ey / r, ez / (2 * r)) <= 1) { cv.set(px, py, hex(pal.edge)); break; } }
  }
}
// 2:1 타원 줄 너비(짝수). w = 외곽선 포함 너비
export function ellRuns(w) {
  const eh = Math.max(2, Math.round(w / 2)), rx = w / 2, out = [];
  for (let j = 0; j < eh; j++) {
    const t = (j + 0.5 - eh / 2) / (eh / 2);
    out.push(Math.max(2, 2 * Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t)) + 0.25)));
  }
  return out;
}
// 세로 원기둥 그리드. 키: o 선 · t 윗면 · T 윗면 뒤쪽 밝은 테 · L 앞 테(입술) · i 안쪽(열린 통) · q 내용물 · Q 내용물 밝은 점
//   몸통 a 밝은 띠 · b 기본 · c 그늘 · d 어두운 끝
export function cylRows(w, bodyH, { open = false, fill = 0 } = {}) {
  const runs = ellRuns(w), eh = runs.length, Hh = eh + bodyH;
  const m = Array.from({ length: Hh }, () => Array(w).fill('.'));
  const inEll = (x, j) => j >= 0 && j < eh && Math.abs(x + 0.5 - w / 2) <= runs[j] / 2;
  const inTop = (x, y) => inEll(x, y);
  const inBot = (x, y) => inEll(x, y - bodyH);
  const inside = (x, y) => x >= 0 && x < w && y >= 0 && y < Hh && (inTop(x, y) || inBot(x, y) || (y >= eh / 2 && y < bodyH + eh / 2));
  for (let y = 0; y < Hh; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) { m[y][x] = 'o'; continue; }
    if (inTop(x, y)) {
      const frontArc = !inTop(x, y + 1);
      if (frontArc) { m[y][x] = 'L'; continue; }
      const backArc = !inTop(x, y - 1) || (!inTop(x - 1, y) && x < w / 2);
      if (open) {
        // 안쪽: 테 두께 1 (가로 2) 안은 어둡게, 내용물이 있으면 아래쪽부터 채움
        const inner = inTop(x - 1, y) && inTop(x + 1, y) && inTop(x - 2, y) && inTop(x + 2, y) && inTop(x, y - 1) && inTop(x, y + 1);
        if (!inner) { m[y][x] = backArc ? 'T' : 't'; continue; }
        if (fill && y >= 2) { m[y][x] = 'q'; continue; }
        m[y][x] = 'i'; continue;
      }
      m[y][x] = backArc ? 'T' : 't';
      continue;
    }
    const f = (x - 1) / Math.max(1, w - 3);
    m[y][x] = w <= 7 ? (f < 0.34 ? 'a' : f < 0.67 ? 'b' : 'c') : f < 0.12 ? 'b' : f < 0.38 ? 'a' : f < 0.64 ? 'b' : f < 0.86 ? 'c' : 'd';
  }
  return m.map((r) => r.join(''));
}
// 행 그리드 위에 글자 덮어쓰기 (손 보정용): edits = [[x, y, 'abc'], ...]
export function fix(rows, edits) {
  const out = rows.map((r) => [...r]);
  for (const [x, y, s] of edits) for (let i = 0; i < s.length; i++) if (out[y] && x + i < out[y].length) out[y][x + i] = s[i];
  return out.map((r) => r.join(''));
}
// 행 그리드의 키 바꾸기 (같은 모양 다른 재질)
export const rekey = (rows, map) => rows.map((r) => [...r].map((k) => map[k] ?? k).join(''));
// 램프 만들기: [hi, top, left, right, edge] (+lip,lipR)
const R = (hi, top, left, right, edge, lip, lipR) => ({ hi, top, left, right, edge: edge || hi, lip: lip || left, lipR: lipR || right });

// ── 공용 재질 (빛: 왼쪽 위) ──────────────────────────────
export const M = {
  oak: R('#f2c890', '#d6a06a', '#b37e4c', '#875a34', '#e6b47c', '#c48d58', '#9a683e'),
  oakDk: R('#a87650', '#80583a', '#66452c', '#4a311f', '#93664a'),
  quartz: R('#ffffff', '#ecebe6', '#d0cec7', '#a9a69f', '#f8f7f3', '#dcdad3', '#b8b5ae'),
  char: R('#555a64', '#3c4048', '#2c2f36', '#1f2126', '#4a4e57'),
  black: R('#3a3e46', '#24272d', '#1a1c21', '#121317', '#30343b'),
  steel: R('#f4f8fb', '#c9d2da', '#a3aeb9', '#73808f', '#dfe6ec'),
  steelDk: R('#a3aeb9', '#7d8895', '#606a76', '#454d57', '#8f9aa6'),
  coral: R('#ffb796', '#f08460', '#d06644', '#a34a2e', '#ffa07c'),
  sage: R('#cfe6bc', '#98c48e', '#76a26e', '#547a50', '#b4d8a6'),
  mint: R('#d6fff0', '#8fe0c6', '#62bea4', '#3f8f7c', '#b4f2dc'),
  white: R('#ffffff', '#eef1f2', '#d4d9dc', '#aab1b6', '#f7f9fa'),
  orange: R('#ffd08a', '#ff9e3d', '#e07a22', '#b05a16', '#ffb860'),
  red: R('#ff9a88', '#e0483b', '#b8362e', '#862722', '#f06a5a'),
  teal: R('#a8f4ec', '#3fbfb4', '#2d9890', '#1f6e6a', '#6fdcd2'),
  tealDk: R('#3f8f88', '#24605c', '#1b4a47', '#123432', '#2f7670'),
  navy: R('#5d7fb8', '#34507e', '#263c62', '#1a2a46', '#46679e'),
  slate: R('#8c968f', '#626c67', '#4d5652', '#373e3b', '#78827c'),
  slateDk: R('#5a625e', '#434a47', '#343a37', '#262b29', '#4f5753'),
  hinoki: R('#fff0c8', '#ecd49a', '#d2b578', '#a88c56', '#f6e2b0', '#dcc184', '#b49860'),
  bamboo: R('#d6e88a', '#9ec450', '#7a9e3a', '#56742a', '#bcd870'),
  concrete: R('#d4d6d2', '#b4b7b2', '#9a9d98', '#767973', '#c4c7c2'),
  corten: R('#e08a52', '#b8602e', '#984c24', '#6e3618', '#cc7440'),
  felt: R('#5f8f9a', '#3f6a76', '#30545e', '#223e46', '#4f7e8a'),
  cream: R('#fffaf0', '#f4ead6', '#ddd0b4', '#b8a88a', '#fbf3e2')
};
// 작은 물건 공용 팔레트 조각
export const P = {
  o: LINE,
  W: '#ffffff', w: '#eef1f2', v: '#cdd4d8', V: '#9aa3aa',     // 흰 그릇·도자기
  s: '#dfe6ec', S: '#a3aeb9', D: '#6a7684', E: '#47505c',     // 스틸
  k: '#24272d', K: '#3a3e46',                                  // 검정 부품
  y: '#ffd36a', Y: '#d99a2a',                                  // 노랑
  g: '#8fd468', G: '#4f9a3e', j: '#2f6a2e',                    // 잎 초록
  r: '#f06050', R: '#b8362e',                                  // 빨강
  n: '#ff9e3d', N: '#d0701e',                                  // 주황
  b: '#7fd0ff', c: '#bff4ff', C: '#3f9ed8',                    // 물·유리
  x: '#b37e4c', X: '#875a34', h: '#e6b47c',                    // 나무
  l: '#8fd468', L: '#4f9a3e'
};

// ── 소품 등록 ────────────────────────────────────────────
// key → { room, fx, fy, h, draw, blocking, layer, glows, note }
//   blocking: true(발밑 전부) / false / 행 배열(y마다 x 문자열 '1' 막힘)
//   layer: 'static'(정렬되는 스프라이트) / 'floor'(배경에 구워 넣음: 낮은 탕·매트·연못)
//   glows: [{ dx, dy, z, r, c }] dx,dy = 소품 원점(뒤 모서리)에서 타일 단위, z 높이 단위, r 반지름 px, c 'r,g,b'
export const AP = {};
const def = (key, room, fx, fy, h, draw, o = {}) => {
  AP[key] = { key, room, fx, fy, h, draw, post: o.post, blocking: o.blocking ?? true, layer: o.layer || 'static', glows: o.glows || [], note: o.note || '', frames: o.frames };
};

// 김(효과): 외곽선 없이 외곽선 처리 뒤에 얹는다 (post)
export const STEAM_PAL = { v: '#c9d2da', w: '#eef3f6', W: '#ffffff' };
export const STEAM_A = [ // 한 가닥 S자 김 (2px 굵기)
  '..v.',
  '.ww.',
  '.wW.',
  '..ww',
  '..Ww',
  '.ww.',
  'wW..',
  'ww..',
  '.wv.',
  '..v.'
];
export const STEAM_B = STEAM_A.slice(2);
// 김 두 가닥을 나란히 (x 간격 4단위)
export function steam(cv, ox, oy, X, Y, Z) { put(cv, ox, oy, X - 1, Y + 1, Z, STEAM_A, STEAM_PAL); put(cv, ox, oy, X + 2, Y - 1, Z - 4, STEAM_B, STEAM_PAL); }

// ════════════════════════════════════════════════════════
// 1. 식당 (사내 카페테리아): 오크 + 흰 쿼츠 + 산호·세이지 포인트
// ════════════════════════════════════════════════════════
const PLATE_PAL = { ...P, f: '#f4e6b8', F: '#fffbe6', t: '#e0483b', m: '#e0a040', M: '#a8682a', n: '#ff9e3d' };
const PLATE_A = [ // 밥 + 샐러드 + 방울토마토
  '....oooooooo....',
  '..oowwwwwwwwoo..',
  '.owwwfFFwwlgwwo.',
  'owwwfFFffwgglLwo',
  'owwffffftwlLLvvo',
  '.owwvvvvvvvvvvo.',
  '..oovvvvvvvvoo..',
  '....oooooooo....'
];
const PLATE_B = [ // 카레라이스
  '....oooooooo....',
  '..oowwwwwwwwoo..',
  '.owwfFFwwmnmmwo.',
  'owwfFFffmmnmMmwo',
  'owwffffmmmmMMvvo',
  '.owwvvvvvvvvvvo.',
  '..oovvvvvvvvoo..',
  '....oooooooo....'
];
const GLASS_W = ['.oooo.', 'ocWcco', 'obWbbo', 'obbbCo', 'oCCCCo', '.oooo.'];
const GLASS_J = ['.oooo.', 'oyWyyo', 'onWnno', 'onnnNo', 'oNNNNo', '.oooo.'];
const CUTLERY = ['o..o', 'so.s', 'so.s', 'oo.o'];

// 배식대 3×1 (뒤 벽에 붙음, 앞면 = +Y): 오크 세로 살 + 흰 쿼츠 상판 + 음식 칸 4개 + 유리 가림막
def('serveCounter', 'cafeteria', 3, 1, 40, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 47, 3, 13, 0, 2], M.black);
  B(cv, ox, oy, [0, 48, 2, 14, 2, 16], M.oak, { tex: (f, a, c, b) => (f === 'left' && a > b.x0 && a < b.x1 - 1 && a % 4 === 0 ? M.oak.right : f === 'right' && c % 4 === 0 && c > 2 ? '#7a5030' : null) });
  B(cv, ox, oy, [-1, 49, 1, 15, 16, 18], M.quartz);
  // 음식 칸(바트): 스틸 테 + 음식. 칸마다 손으로 정한 무늬(밥 알·잎·당근 깍둑·토마토)
  const pans = [
    ['#f4e6b8', '#fffbe6', (a, c) => (a + c) % 3 === 0],
    ['#76c058', '#b4e890', (a, c) => (a % 3 === 1 && c % 2 === 0)],
    ['#e08a2a', '#ffc070', (a, c) => (a % 2 === 0 && c % 2 === 1)],
    ['#d8402f', '#ff9a88', (a, c) => (a % 3 === 2 && c % 3 === 1)]
  ];
  pans.forEach(([c1, c2, dot], i) => {
    const x0 = 3 + i * 10;
    B(cv, ox, oy, [x0, x0 + 8, 4, 11, 18, 19], (f, a, c, { b }) => {
      if (f !== 'top') return M.steel.left;
      if (a === b.x0 || c === b.y0) return '#73808f';
      if (a === b.x1 - 1 || c === b.y1 - 1) return '#f4f8fb';
      return dot(a, c) ? c2 : c1;
    });
  });
  for (const x of [2, 45]) B(cv, ox, oy, [x, x + 1, 2, 3, 18, 30], M.steel);
  B(cv, ox, oy, [2, 46, 2, 3, 29, 31], M.steel);
  // 식판 더미(오른쪽 끝)
  put(cv, ox, oy, 45, 10, 18, ['..oooooo..', '.oSsssssSo', 'oDDDDDDDDo', 'oSSSSSSSSo', 'oDDDDDDDDo', '.oooooooo.'], P);
}, { glows: [{ dx: 1.5, dy: 0.5, z: 26, r: 30, c: '255,214,160' }], note: '뒤 벽 배식대. 사람은 앞(+Y)에 줄 섬(face up).' });

// 주방 레인지 2×1 (뒤 벽, 앞면 +Y): 스틸 오븐 2칸 + 검은 쿡탑 + 큰 냄비·빨간 냄비 + 김(효과)
const POT_BIG = cylRows(16, 11);
const POT_RED = cylRows(12, 7);
def('kitchenRange', 'cafeteria', 2, 1, 60, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 31, 2, 14, 0, 2], M.black);
  B(cv, ox, oy, [0, 32, 1, 15, 2, 17], M.steel, { tex: (f, a, c) => {
    if (f === 'left') {
      if (c === 13) return '#73808f';
      if (c === 12 && ((a > 3 && a < 12) || (a > 19 && a < 28))) return '#f4f8fb';
      if ((a === 2 || a === 15 || a === 18 || a === 29) && c > 3 && c < 11) return '#73808f';
      if ((c === 4 || c === 10) && ((a > 2 && a < 15) || (a > 18 && a < 29))) return '#73808f';
      if (c > 4 && c < 10 && ((a > 4 && a < 13) || (a > 20 && a < 27))) return c > 7 ? '#2c3440' : '#3a4656';
      if (c === 15 && a % 4 === 2) return '#e0483b';
    }
    return null;
  } });
  B(cv, ox, oy, [0, 32, 1, 15, 17, 18], M.black);
  decal(cv, ox, oy, 'top', 18, 3, 3, ['.kkkk.', 'kDDDDk', 'kD..Dk', 'kD..Dk', 'kDDDDk', '.kkkk.'], { k: '#121317', D: '#555a64' });
  decal(cv, ox, oy, 'top', 18, 21, 5, ['.kkkk.', 'kDDDDk', 'kD..Dk', 'kD..Dk', 'kDDDDk', '.kkkk.'], { k: '#121317', D: '#555a64' });
  const potPal = { o: LINE, t: '#c9d2da', T: '#f4f8fb', L: '#dfe6ec', a: '#f4f8fb', b: '#c9d2da', c: '#a3aeb9', d: '#73808f', D: '#47505c' };
  put(cv, ox, oy, 8, 9, 18, fix(POT_BIG, [[0, 9, 'oDo'], [13, 9, 'oDo']].map(([x, y, s]) => [x, y, s])), potPal);
  put(cv, ox, oy, 7, 8, 29, ['.oo.', 'oDDo', '.oo.'], { o: LINE, D: '#47505c' });
  const redPal = { o: LINE, t: '#ff9a88', T: '#ffc4b8', L: '#f06a5a', a: '#ff9a88', b: '#e0483b', c: '#b8362e', d: '#862722' };
  put(cv, ox, oy, 25, 9, 18, POT_RED, redPal);
  put(cv, ox, oy, 25, 8, 25, ['.oo.', 'oRRo', '.oo.'], { o: LINE, R: '#862722' });
  B(cv, ox, oy, [14, 22, 8, 14, 18, 19], M.oak);                                   // 도마
  put(cv, ox, oy, 17, 12, 19, ['..oo.oo..', '.onnoolo.', 'onnNoglLo', '.ooo.ooo.'], { ...P, n: '#ff9e3d', N: '#d0701e' });
}, {
  post: (cv, ox, oy) => { steam(cv, ox, oy, 8, 8, 42); put(cv, ox, oy, 25, 9, 34, STEAM_B, STEAM_PAL); },
  glows: [{ dx: 0.6, dy: 0.5, z: 22, r: 22, c: '255,160,90' }], note: '뒤 벽 레인지. 김은 외곽선 없는 효과 픽셀로 그림에 포함.'
});

// 에스프레소 머신 1×1 (뒤 벽, 앞면 +Y): 오크 받침장 + 스틸 머신(추출구 2·포터필터·압력계·스팀봉) + 위에 엎어 둔 잔
def('coffeeMachine', 'cafeteria', 1, 1, 60, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 15, 2, 14, 0, 16], M.oak, { tex: (f, a, c) => (f === 'left' && a === 8 && c > 1 ? M.oak.right : f === 'left' && c === 12 && (a === 6 || a === 10) ? '#4a311f' : null) });
  B(cv, ox, oy, [0, 16, 1, 15, 16, 18], M.quartz);
  B(cv, ox, oy, [1, 15, 3, 10, 18, 33], M.steel, { tex: (f, a, c) => {
    if (f === 'left') {
      if (c >= 28 && c <= 30 && a >= 5 && a <= 10) return c === 29 && a > 5 && a < 10 ? (a < 8 ? '#62e0a0' : '#2f8f6a') : '#24272d'; // 작은 화면
      if (c === 26 && a > 1 && a < 14) return '#e0483b';                 // 빨간 띠
      if (c === 32) return '#73808f';
    }
    if (f === 'right' && (c === 26)) return '#862722';
    return null;
  } });
  B(cv, ox, oy, [1, 15, 3, 10, 33, 35], M.black);
  // 추출구 + 포터필터(검은 손잡이가 앞으로)
  for (const x of [3, 10]) { B(cv, ox, oy, [x, x + 3, 10, 12, 22, 25], M.steelDk); B(cv, ox, oy, [x + 1, x + 2, 12, 16, 22, 23], M.black); }
  // 받침 그릴 + 잔 2개
  B(cv, ox, oy, [2, 14, 10, 14, 18, 19], M.char, { tex: (f, a) => (f === 'top' && a % 2 === 0 ? '#24272d' : null) });
  put(cv, ox, oy, 4.5, 12, 19, ['.oooo.', 'oXXXXo', 'owwwvoo', 'owwwvo.', '.oooo.'].map(r=>r.padEnd(7,'.')), P);
  put(cv, ox, oy, 11.5, 12, 19, ['.oooo.', 'oXXXXo', 'owwwvoo', 'owwwvo.', '.oooo.'].map(r=>r.padEnd(7,'.')), P);
  // 스팀봉 (오른쪽)
  B(cv, ox, oy, [14, 15, 8, 9, 20, 28], M.steel);
  // 위: 스틸 잔 데우개 난간
  B(cv, ox, oy, [2, 14, 3, 4, 35, 37], M.steel); B(cv, ox, oy, [2, 3, 3, 10, 35, 37], M.steel);
}, { glows: [{ dx: 0.5, dy: 0.6, z: 28, r: 14, c: '255,200,150' }], note: '에스프레소 머신. 앞에 서서 커피 받는 자리 가능.' });

// 스무디 바 2×1 (뒤 벽, 앞면 +Y): 세이지 타일 몸체 + 오크 상판 + 블렌더 2개(키위·딸기) + 과일 바구니 + 컵
const BLENDER = [
  '..oooooo..',
  '.oKKKKKKo.',
  '.ocWcccco.',
  '.ocWcccco.',
  '.ojWjjjJo.',
  '.ojjjjjJo.',
  '.ojjjjJJo.',
  '.ojjjJJJo.',
  '..ojjJJo..',
  '..oooooo..',
  '.oKKKKKKo.',
  'oKKKgKKKKo',
  'oKKKKKKKKo',
  '.oooooooo.'
];
const FRUIT = [
  '...oo..ooo....',
  '..oyyo.onnoo..',
  '.oyWyyoonnNno.',
  '.oyyYoolloNno.',
  'oorroolLLloooo',
  'orWrRolllLooXo',
  'oXXXXXXXXXXXXo',
  'ohXhXhXhXhXhXo',
  '.oXXXXXXXXXXo.',
  '..oooooooooo..'
];
def('smoothieBar', 'cafeteria', 2, 1, 50, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 31, 3, 13, 0, 2], M.black);
  B(cv, ox, oy, [0, 32, 2, 14, 2, 16], M.sage, { tex: (f, a, c) => {
    if (f === 'left' && (c % 4 === 2 || (a + (((c - 2) >> 2) % 2) * 2) % 4 === 0)) return '#5e8a58';
    if (f === 'right' && c % 4 === 2) return '#3f6440';
    return null;
  } });
  B(cv, ox, oy, [-1, 33, 1, 15, 16, 18], M.oak);
  const bp = (j, J) => ({ ...P, c: '#e8fbff', W: '#ffffff', j, J, K: '#3a3e46', g: '#62e0a0' });
  put(cv, ox, oy, 6, 6, 18, BLENDER, bp('#9ad860', '#5a9e3a'));
  put(cv, ox, oy, 13, 6, 18, BLENDER, bp('#ff8070', '#c8403a'));
  put(cv, ox, oy, 23, 8, 18, FRUIT, { ...P, n: '#ff9e3d', N: '#d0701e' });
  put(cv, ox, oy, 30, 11, 18, ['.oooo.', 'ownnwo', 'onnnNo', 'onnnNo', '.oooo.', '.oooo.', 'owwwvo', '.oooo.'], { ...P, n: '#ffb860', N: '#e07a22' });
}, { glows: [{ dx: 0.6, dy: 0.4, z: 24, r: 18, c: '160,240,170' }], note: '뒤 벽 스무디 바. 앞(+Y)에 서서 주문.' });

// 음료 디스펜서 1×1: 오크 받침 + 유리 통 2개(오렌지 주스·레몬 물) + 꼭지
const JAR = cylRows(10, 12, { open: true, fill: 1 });
def('juiceDispenser', 'cafeteria', 1, 1, 52, (cv, ox, oy) => {
  B(cv, ox, oy, [2, 14, 3, 13, 0, 18], M.oak, { tex: (f, a, c) => (f === 'left' && c === 9 ? M.oak.right : null) });
  B(cv, ox, oy, [1, 15, 2, 14, 18, 20], M.quartz);
  const pal = (q, a, b, c, d) => ({ o: LINE, t: '#e8fbff', T: '#ffffff', L: '#bff4ff', i: '#a8e4f4', q, a, b, c, d });
  put(cv, ox, oy, 5, 8, 20, JAR, pal('#ffb860', '#ffd08a', '#ffb860', '#e8922e', '#c87420'));
  put(cv, ox, oy, 11, 9, 20, JAR, pal('#e8fbff', '#ffffff', '#e2f8ff', '#b4e4f2', '#86c6dc'));
  put(cv, ox, oy, 11, 10, 27, ['.oo.', 'oyyo', 'oYyo', '.oo.'], P);
  for (const [x, y] of [[6, 11], [12, 12]]) put(cv, ox, oy, x, y, 21, ['ooo', 'oDo', '.o.'], { o: LINE, D: '#a3aeb9' });
}, { note: '음료 디스펜서. 옆에 서서 컵 채우기.' });

// 식탁 2×1: 오크 상판 + 검은 철제 다리 + 접시 2인분 + 컵 + 작은 꽃병
def('diningTable', 'cafeteria', 2, 1, 30, (cv, ox, oy) => {
  for (const [x, y] of [[2, 3], [28, 3], [2, 12], [28, 12]]) B(cv, ox, oy, [x, x + 2, y, y + 2, 0, 14], M.black);
  B(cv, ox, oy, [2, 30, 4, 5, 9, 10], M.black);
  B(cv, ox, oy, [0, 32, 2, 14, 14, 16], M.oak, { tex: (f, a, c, b) => (f === 'top' && c === 8 && a > b.x0 + 1 && a < b.x1 - 2 && a % 9 !== 4 ? '#c8925c' : null) });
  put(cv, ox, oy, 9, 7, 16, PLATE_A, PLATE_PAL);
  put(cv, ox, oy, 25, 7, 16, PLATE_B, PLATE_PAL);
  put(cv, ox, oy, 15, 4, 16, GLASS_W, P);
  put(cv, ox, oy, 31, 4, 16, GLASS_J, P);
  put(cv, ox, oy, 3, 8, 16, CUTLERY, P);
  put(cv, ox, oy, 19, 8, 16, CUTLERY, P);
  put(cv, ox, oy, 17, 12, 16, ['.o.o..', 'orooyo', '.ogog.', '.owwo.', '.owvo.', '..oo..'], P);
}, { note: '식탁. 의자는 뒤(−Y) 줄에 두고 앉은 사람이 아래(시청자)를 봄.' });

// 의자 1×1 (등받이 −Y): 산호·세이지 몰딩 셸 + 오크 다리
function cafeChair(key, mat) {
  def(key, 'cafeteria', 1, 1, 32, (cv, ox, oy) => {
    for (const [x, y] of [[4, 5], [11, 5], [4, 11], [11, 11]]) B(cv, ox, oy, [x, x + 1, y, y + 1, 0, 9], M.oakDk);
    B(cv, ox, oy, [3, 13, 4, 13, 9, 11], mat);
    B(cv, ox, oy, [3, 13, 3, 5, 11, 22], mat);
    B(cv, ox, oy, [4, 12, 3, 5, 22, 24], mat, { lip: false });
  }, { note: '식당 의자. 앉는 자리(lift 6).' });
}
cafeChair('cafeChairCoral', M.coral);
cafeChair('cafeChairSage', M.sage);
// 화분 1×1: 흰 원통 화분 + 몬스테라
export const MONSTERA = [
  '......oo....oo......',
  '.....oggo..oggo.....',
  '....oggGoooggGgo....',
  '...oggoGgooGgoggo...',
  '..oggGooGggGooggGo..',
  '..ogGgggoGgoggGgo...',
  '.oggoGgggGgGgggoGgo.',
  '.oGggoGgGgjGggoggGo.',
  'oggGgggjGjjgGgggGgo.',
  '.ooGgGGjjjjGGgGGoo..',
  '...ooGGjjjjjGGoo....',
  '.....oooojjoooo.....',
  '........ojjo........'
];
def('cafePlant', 'cafeteria', 1, 1, 50, (cv, ox, oy) => {
  put(cv, ox, oy, 8, 8, 0, cylRows(12, 10), { o: LINE, t: '#3a2a1e', T: '#5a3e2a', L: '#ffffff', a: '#ffffff', b: '#eef1f2', c: '#d4d9dc', d: '#aab1b6' });
  put(cv, ox, oy, 8, 8, 14, MONSTERA, P);
}, { note: '화분(장식).' });

// ════════════════════════════════════════════════════════
// 2. 체력단련실 (모던 짐): 무광 검정 + 크롬 + 주황 포인트 + 청록 화면
// ════════════════════════════════════════════════════════
// 러닝머신 1×2: 뒤(−Y) 칸 = 콘솔(막힘), 앞 칸 = 벨트(열림, 사람이 서서 아래를 보고 달림)
def('treadmill', 'gym', 1, 2, 48, (cv, ox, oy) => {
  B(cv, ox, oy, [2, 14, 3, 31, 0, 5], M.char, { tex: (f, a, c, b) => {
    if (f === 'top') { if (a === b.x0 || a === b.x1 - 1) return '#555a64'; return c % 3 === 0 ? '#1a1c21' : '#24272d'; } // 벨트 살
    if (f === 'right' && c === 3) return '#e07a22';                                                                  // 옆 주황 줄
    if (f === 'left' && c === 3) return '#ff9e3d';
    return null;
  } });
  B(cv, ox, oy, [2, 14, 29, 31, 5, 6], M.black);                       // 뒤끝 롤러 덮개
  for (const x of [2, 12]) B(cv, ox, oy, [x, x + 2, 3, 5, 5, 30], M.black); // 기둥 2
  for (const x of [1, 13]) B(cv, ox, oy, [x, x + 2, 3, 13, 26, 28], M.steelDk); // 손잡이(앞으로)
  B(cv, ox, oy, [1, 15, 1, 6, 30, 36], M.black, { tex: (f, a, c) => {
    if (f === 'left') { if (c >= 31 && c <= 34 && a >= 3 && a <= 12) return c === 34 || a === 3 || a === 12 ? '#1f6e6a' : (a + c) % 4 === 0 ? '#a8f4ec' : '#3fbfb4'; } // 청록 화면
    if (f === 'top' && c >= 4) return '#3a3e46';
    return null;
  } });
}, { blocking: ['1', '0'], glows: [{ dx: 0.5, dy: 0.35, z: 33, r: 16, c: '63,191,180' }], note: '러닝머신. 앞 칸(벨트)은 열려 있어 서는 자리(gym, face down).' });

// 벤치 프레스 1×2: 뒤에 랙(바벨 + 주황 원판), 앞으로 긴 벤치
def('benchPress', 'gym', 1, 2, 50, (cv, ox, oy) => {
  for (const x of [1, 13]) { B(cv, ox, oy, [x, x + 2, 2, 6, 0, 2], M.black); B(cv, ox, oy, [x, x + 2, 3, 5, 2, 34], M.black); B(cv, ox, oy, [x, x + 2, 5, 7, 26, 28], M.steelDk); }
  B(cv, ox, oy, [6, 10, 10, 28, 0, 2], M.black);
  for (const y of [11, 25]) B(cv, ox, oy, [7, 9, y, y + 2, 2, 9], M.steelDk);
  B(cv, ox, oy, [5, 11, 8, 29, 9, 12], M.char, { tex: (f, a, c, b) => (f === 'top' && (a === b.x0 + 1 || a === b.x1 - 2) ? '#ff9e3d' : null) }); // 패드(주황 박음질)
  // 바벨: 가로 막대 + 원판(오른쪽 면이 원)
  const PLATE = { hole: '#24272d', hub: '#c9d2da', face: '#e07a22', faceHi: '#ff9e3d', rim: '#b05a16', edge: '#7a3a10' };
  B(cv, ox, oy, [-3, 19, 5, 6, 30, 31], M.steel);
  disc(cv, ox, oy, 0, 5.5, 30.5, 3.5, 2, PLATE);
  disc(cv, ox, oy, 18, 5.5, 30.5, 3.5, 2, PLATE);
  B(cv, ox, oy, [18, 20, 5, 6, 30, 31], M.steel);
}, { blocking: ['1', '1'], note: '벤치 프레스. 옆 칸에 서서 보조(gym) 또는 벤치 끝에 앉기.' });

// 덤벨 랙 2×1 (뒤 벽, 앞면 +Y): 2단 경사 랙 + 육각 덤벨 6쌍(작은 것 청록·중간 주황·큰 것 검정)
def('dumbbellRack', 'gym', 2, 1, 36, (cv, ox, oy) => {
  for (const x of [0, 30]) B(cv, ox, oy, [x, x + 2, 2, 14, 0, 22], M.black);
  const bell = (x, y0, z, m) => {                         // Y 방향으로 누운 덤벨: 머리 2개(3×2×3) + 강철 손잡이
    B(cv, ox, oy, [x, x + 3, y0, y0 + 2, z, z + 3], m);
    B(cv, ox, oy, [x + 1, x + 2, y0 + 2, y0 + 4, z + 1, z + 2], M.steel, { lip: false });
    B(cv, ox, oy, [x, x + 3, y0 + 4, y0 + 6, z, z + 3], m);
  };
  B(cv, ox, oy, [2, 30, 2, 8, 17, 19], M.steelDk);
  [[3, M.teal], [8, M.teal], [13, M.teal], [18, M.orange], [23, M.orange]].forEach(([x, m]) => bell(x, 2, 19, m));
  B(cv, ox, oy, [2, 30, 7, 14, 7, 9], M.steelDk);
  [[3, M.orange], [8, M.orange], [13, M.black], [18, M.black], [23, M.black]].forEach(([x, m]) => bell(x, 7, 9, m));
}, { note: '뒤 벽 덤벨 랙. 앞(+Y) 칸에 서서 운동(gym, face down).' });

// 샌드백 1×1: 검은 받침 + 뒤 기둥 + 팔 + 사슬 + 빨강·검정 샌드백
const BAG = cylRows(14, 26);
def('punchingBag', 'gym', 1, 1, 72, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 15, 1, 15, 0, 2], M.char);
  B(cv, ox, oy, [7, 9, 1, 3, 2, 66], M.black, { tex: (f, a, c) => (f === 'left' && c > 40 && c < 44 ? '#ff9e3d' : null) });
  B(cv, ox, oy, [7, 9, 1, 11, 62, 66], M.black);
  B(cv, ox, oy, [8, 9, 9, 10, 52, 62], M.steelDk);                  // 사슬(막대)
  const bp = { o: LINE, t: '#3a3e46', T: '#555a64', L: '#24272d', a: '#ff8070', b: '#e0483b', c: '#b8362e', d: '#862722', k: '#24272d', K: '#3a3e46' };
  const rows = BAG.map((r, y) => (y === 9 || y === 10 || y === 25 || y === 26 ? r.replace(/[abcd]/g, (m) => (m === 'a' ? 'K' : 'k')) : r));
  put(cv, ox, oy, 9, 10, 18, rows, bp);
}, { note: '샌드백. 왼쪽(−X) 칸에 서서 치기(gym, face down, dir right).' });

// 요가 매트 1×2 (바닥에 굽기, 안 막힘): 청록 매트 + 끝에 말아 둔 주황 매트 + 폼 블록
def('yogaMat', 'gym', 1, 2, 14, (cv, ox, oy) => {
  B(cv, ox, oy, [2, 14, 2, 30, 0, 1], M.teal, { tex: (f, a, c, b) => (f === 'top' ? (a === b.x0 || c === b.y0 ? '#6fdcd2' : a === b.x1 - 1 || c === b.y1 - 1 ? '#2d9890' : c % 6 === 0 && a > b.x0 + 1 && a < b.x1 - 2 ? '#36aca2' : '#3fbfb4') : null) });
  B(cv, ox, oy, [2, 14, 3, 7, 1, 5], M.orange, { tex: (f, a, c) => (f === 'right' ? (Math.hypot(a + 0.5 - 5, c + 0.5 - 3) < 1.1 ? '#b05a16' : null) : null) }); // 말린 매트
  B(cv, ox, oy, [10, 14, 24, 28, 1, 4], M.coral);                     // 폼 블록
}, { layer: 'floor', blocking: false, note: '요가 매트(바닥). 위에 서서 스트레칭(gym, face down).' });

// 스피닝 자전거 1×1: 검은 프레임 + 주황 플라이휠(앞 +Y) + 핸들 + 안장
def('spinBike', 'gym', 1, 1, 40, (cv, ox, oy) => {
  B(cv, ox, oy, [3, 13, 2, 4, 0, 2], M.black); B(cv, ox, oy, [3, 13, 12, 14, 0, 2], M.black);
  B(cv, ox, oy, [7, 9, 3, 13, 2, 4], M.black);
  B(cv, ox, oy, [7, 9, 4, 6, 4, 22], M.black);                          // 안장 기둥
  disc(cv, ox, oy, 9, 11.5, 10, 4, 2, { hole: '#24272d', hub: '#c9d2da', face: '#3a3e46', faceHi: '#555a64', rim: '#ff9e3d', edge: '#1a1c21' });
  B(cv, ox, oy, [7, 9, 9, 11, 4, 26], M.black);                         // 앞 기둥
  B(cv, ox, oy, [3, 13, 10, 12, 26, 28], M.steelDk);                    // 핸들
  B(cv, ox, oy, [6, 10, 10, 12, 28, 31], M.black, { tex: (f, a, c) => (f === 'left' && c === 29 && a > 6 && a < 9 ? '#3fbfb4' : null) }); // 작은 화면
  B(cv, ox, oy, [5, 11, 3, 8, 22, 24], M.char);                         // 안장
}, { glows: [{ dx: 0.5, dy: 0.7, z: 29, r: 10, c: '63,191,180' }], note: '스피닝 자전거. 안장에 앉기(seat gym, lift 12).' });

// ════════════════════════════════════════════════════════
// 3. 온천 (일본식 모던): 슬레이트 돌 + 히노키 + 대나무 + 종이 등 빛
// ════════════════════════════════════════════════════════
// 탕 위 김: 굵기 3–4px 리본(밝은 심), 외곽선 없음. 물빛이 살짝 도는 흰색
const POOL_STEAM = [
  '...ww..',
  '..wWWw.',
  '..wWw..',
  '...wWw.',
  '....wWw',
  '....wWw',
  '...wWw.',
  '..wWw..',
  '.wWw...',
  '.wWw...',
  '..wWw..',
  '...wWw.',
  '...wWw.',
  '..wWw..',
  '..ww...'
];
const POOL_STEAM_PAL = { w: '#d2e8ec', W: '#ffffff' };
// 대나무(울타리·홈통): 차분한 녹황, 대 두 가지 밝기 번갈아
const FENCE_LIGHT = { top: '#cfd88a', hi: '#dfe6a0', left: '#a9b55e', lip: '#bcc670', edge: '#b8c36a', right: '#7f8c42', lipR: '#8e9a4a' };
const FENCE_DARK = { top: '#bcc672', hi: '#cdd684', left: '#94a24f', lip: '#a6b25c', edge: '#a2ae58', right: '#6d7a38', lipR: '#7a8740' };
// 노천탕 3×3 (바닥에 굽기): 슬레이트 돌 테두리(높이 8) + 물(높이 5, 잔물결 줄) + 뒤쪽 김
// 길드원 'soak'는 물 칸 가운데에 그려지고 허리 아래가 잘린다(물선 = 발점 위 5px = 물 높이 z5와 맞음).
const WATER = { d: '#1f6e78', b: '#2f97a2', B: '#3fb2bc', h: '#8fe4e8', W: '#e8fbff' };
const RIPPLES = [[12, 13, 6], [28, 11, 5], [33, 23, 6], [14, 30, 5], [27, 36, 6]];
def('springPool', 'spring', 3, 3, 40, (cv, ox, oy) => {
  const rim = (b) => B(cv, ox, oy, b, M.slate, { tex: (f, a, c) => {
    if (f === 'top') return (a % 8 === 0 && b[3] - b[2] <= 5) || (c % 8 === 0 && b[1] - b[0] <= 5) ? '#4d5652' : null; // 돌 이음매
    if (f === 'left' && a % 8 === 0) return '#373e3b';
    if (f === 'right' && a % 8 === 0) return '#262b29';
    return null;
  } });
  rim([0, 48, 0, 5, 0, 8]); rim([0, 5, 5, 48, 0, 8]);
  B(cv, ox, oy, [5, 43, 5, 43, 0, 5], (f, a, c, { b }) => {
    if (f !== 'top') return WATER.d;
    if (c < 7 || a < 7) return WATER.d;                      // 뒤 테두리 그늘
    if (c < 9 || a < 9) return WATER.b;
    for (const [x, y, l] of RIPPLES) if (c === y && a >= x && a < x + l) return a === x ? WATER.W : WATER.h;
    for (const [x, y, l] of RIPPLES) if (c === y + 1 && a >= x + 1 && a < x + l + 1) return WATER.b;
    return WATER.B;
  });
  rim([43, 48, 5, 48, 0, 8]); rim([5, 43, 43, 48, 0, 8]);
  // 대나무 물 홈통(뒤 모서리에서 물이 떨어짐)
  B(cv, ox, oy, [2, 4, 2, 4, 8, 23], FENCE_LIGHT);
  B(cv, ox, oy, [4, 14, 2, 4, 20, 22], FENCE_DARK, { lip: false });
}, {
  post: (cv, ox, oy) => {
    put(cv, ox, oy, 15, 3, 5, [...Array(14).fill('.Wc.'), '.cb.', 'bccb', 'W..W'], { c: '#bff4ff', b: '#8fe4e8', W: '#ffffff' }); // 떨어지는 물줄기 + 튀는 물
    // ♨ 모양: 김 세 가닥을 탕 가운데에 나란히(화면 가로 8px 간격), 가운데가 제일 높음
    put(cv, ox, oy, 22, 26, 14, POOL_STEAM.slice(3), POOL_STEAM_PAL);
    put(cv, ox, oy, 24, 24, 16, POOL_STEAM, POOL_STEAM_PAL);
    put(cv, ox, oy, 26, 22, 14, POOL_STEAM.slice(3), POOL_STEAM_PAL);
  },
  layer: 'floor', glows: [{ dx: 1.5, dy: 1.5, z: 6, r: 50, c: '143,228,232' }],
  note: '노천탕 3×3, 바닥에 구움. 발밑 9칸 막힘. 물 칸 가운데에 soak 자리(테두리 칸이 옆 바닥과 닿아야 도달 가능).'
});

// 바위 1×1 (손 그리드): 슬레이트 바위 + 이끼
const ROCK = (() => {
  const W = 30, Hh = 22, lobes = [[14, 11, 13, 9.5], [23, 14, 7, 6.5], [6, 15, 6.5, 5.5]];
  const own = (x, y) => { let o = -1; lobes.forEach(([cx, cy, rx, ry], i) => { if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && y <= 19) o = i; }); return o; };
  const rows = [];
  for (let y = 0; y < Hh; y++) {
    let r = '';
    for (let x = 0; x < W; x++) {
      const i = own(x, y);
      if (i < 0) { r += [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => own(x + dx, y + dy) >= 0) ? 'o' : '.'; continue; }
      const [cx, cy, rx, ry] = lobes[i], up = own(x, y - 1), lf = own(x - 1, y);
      if ((up >= 0 && up !== i) || (lf >= 0 && lf !== i)) { r += 'k'; continue; }
      const d = -0.55 * (x - cx) / rx - 0.85 * (y - cy) / ry;
      r += y >= 18 ? 'd' : d > 0.5 ? 'a' : d > 0.05 ? 'b' : d > -0.45 ? 'm' : 'd';
    }
    rows.push(r);
  }
  // 이끼(윗면 밝은 쪽에 덩어리 2개)와 금 몇 줄을 손으로
  return fix(rows, [[8, 3, 'gg'], [7, 4, 'gGgg'], [9, 5, 'G'], [18, 6, 'ggg'], [17, 7, 'gGG'], [12, 8, 'k'], [13, 9, 'k'], [22, 11, 'k']]);
})();
const ROCK_PAL = { o: LINE, a: '#a3ada6', b: '#7f8a84', m: '#606a65', d: '#454d49', k: '#2c3230', g: '#8fbf5a', G: '#5f8f3a' };
def('springRock', 'spring', 1, 1, 30, (cv, ox, oy) => { put(cv, ox, oy, 8, 8, 0, ROCK, ROCK_PAL); }, { note: '정원석. 탕 모서리나 울타리 앞 장식.' });

// 석등(토로) 1×1: 받침·기둥·불집(종이 창 빛)·넓은 지붕·꼭지
def('stoneLantern', 'spring', 1, 1, 64, (cv, ox, oy) => {
  B(cv, ox, oy, [3, 13, 3, 13, 0, 4], M.slate);
  B(cv, ox, oy, [6, 10, 6, 10, 4, 22], M.slate, { tex: (f, a, c) => (f !== 'top' && c === 13 ? '#4d5652' : null) });
  B(cv, ox, oy, [4, 12, 4, 12, 22, 25], M.slate);
  B(cv, ox, oy, [5, 11, 5, 11, 25, 35], (f, a, c, { b }) => {
    if (f === 'top') return M.slate.top;
    const edge = a === (f === 'left' ? b.x0 : b.y0) || a === (f === 'left' ? b.x1 - 1 : b.y1 - 1) || c === b.z0 || c === b.z1 - 1;
    if (edge) return f === 'left' ? M.slate.left : M.slate.right;
    if (a === 8) return f === 'left' ? '#d99a2a' : '#b07a1e';
    return f === 'left' ? (c > 31 ? '#ffe9a8' : '#ffd36a') : '#f0b040';
  });
  B(cv, ox, oy, [2, 14, 2, 14, 35, 38], M.slate);
  B(cv, ox, oy, [4, 12, 4, 12, 38, 41], M.slate);
  B(cv, ox, oy, [6, 10, 6, 10, 41, 43], M.slate);
  B(cv, ox, oy, [7, 9, 7, 9, 43, 47], M.slateDk);
}, { glows: [{ dx: 0.5, dy: 0.5, z: 30, r: 44, c: '255,200,110' }], note: '석등. 따뜻한 빛.' });

// 히노키 물통 더미 1×1: 큰 통 2개 + 위에 작은 통 1개 + 작은 히노키 의자
const BUCKET = (w, h) => cylRows(w, h, { open: true });
const BUCKET_PAL = { o: LINE, t: '#ecd49a', T: '#fff0c8', L: '#d2b578', i: '#a88c56', a: '#fff0c8', b: '#ecd49a', c: '#d2b578', d: '#a88c56', k: '#24272d', K: '#3a3e46' };
const hoops = (rows, ys) => rows.map((r, y) => (ys.includes(y) ? r.replace(/[abcd]/g, (m) => (m === 'a' ? 'K' : 'k')) : r));
def('bucketStack', 'spring', 1, 1, 40, (cv, ox, oy) => {
  
  put(cv, ox, oy, 5, 6, 0, hoops(BUCKET(16, 9), [10, 13]), BUCKET_PAL);
  put(cv, ox, oy, 9, 12, 0, hoops(BUCKET(16, 9), [10, 13]), BUCKET_PAL);
  put(cv, ox, oy, 7, 9, 14, hoops(BUCKET(12, 7), [8, 10]), BUCKET_PAL);
}, { note: '히노키 물통 더미(장식, 막힘).' });

// 대나무 울타리 2×1 (X 방향, 뒤 −Y에 붙임) / 1×2 (Y 방향, 옆 −X에 붙임)
function bambooFence(key, alongX) {
  def(key, 'spring', alongX ? 2 : 1, alongX ? 1 : 2, 56, (cv, ox, oy) => {
    for (let t = 0, n = 0; t < 32; t += 2, n++) {
      const tall = 44, m = n % 2 ? FENCE_DARK : FENCE_LIGHT;
      const b = alongX ? [t, t + 2, 3, 5, 0, tall] : [3, 5, t, t + 2, 0, tall];
      B(cv, ox, oy, b, m, { tex: (f, a, c) => {           // 마디: 같은 높이에 어두운 줄 + 아래 밝은 줄
        if (f === 'top') return null;
        if (c === 9 || c === 27) return f === 'left' ? '#5f6c30' : '#4c5726';
        if (c === 8 || c === 26) return f === 'left' ? '#c8d27a' : '#97a352';
        return null;
      } });
    }
    for (const z of [14, 32, 44]) {                                  // 가로대: 짙은 갈색 + 검은 매듭
      const b = z === 44 ? (alongX ? [0, 32, 2, 7, 44, 46] : [2, 7, 0, 32, 44, 46]) : alongX ? [0, 32, 5, 7, z, z + 3] : [5, 7, 0, 32, z, z + 3];
      B(cv, ox, oy, b, { top: '#7a583a', hi: '#8c6844', left: '#5a3e26', lip: '#6a4a30', edge: '#6a4a30', right: '#43301e', lipR: '#4f3a26' },
        { tex: (f, a, c, bb) => (bb.z0 < 44 && f !== 'top' && (a % 10 === 4 || a % 10 === 5) ? '#16181c' : null) });
    }
  }, { note: alongX ? '대나무 울타리(X 방향 2칸, 뒤 벽 앞).' : '대나무 울타리(Y 방향 2칸, 옆 벽 앞).' });
}
bambooFence('bambooFenceX', true);
bambooFence('bambooFenceY', false);

// 히노키 벤치 2×1: 살 6줄 + 짙은 다리
def('hinokiBench', 'spring', 2, 1, 24, (cv, ox, oy) => {
  for (const x of [3, 27]) B(cv, ox, oy, [x, x + 2, 4, 12, 0, 8], M.slateDk);
  B(cv, ox, oy, [0, 32, 3, 13, 8, 11], M.hinoki, { tex: (f, a, c, b) => (f === 'top' && (c - b.y0) % 3 === 2 && c < b.y1 - 1 ? '#c4a468' : f === 'left' && a % 16 === 15 ? '#c4a468' : null) });
  put(cv, ox, oy, 25, 6, 11, ['..oooo..', '.owwwwoo', 'owwvwwvo', 'oCCCCCCo', '.oooooo.'], { ...P, C: '#3fbfb4' }); // 개어 둔 수건
}, { note: '히노키 벤치. 쉬는 자리(bench, lift 6).' });

// 수건 선반 1×1 (뒤 벽): 히노키 선반 3단 + 말아 둔 수건(흰·청록)
const TOWEL = (k, K) => ['..oooo..', '.o' + k + 'WW' + k + 'o.', 'o' + k + k + K + K + k + k + 'o', 'o' + k + K + k + k + K + k + 'o', 'o' + k + k + K + K + k + K + 'o', '.o' + K + k + k + K + 'o.', '..oooo..'];
def('towelShelf', 'spring', 1, 1, 56, (cv, ox, oy) => {
  for (const x of [1, 13]) B(cv, ox, oy, [x, x + 2, 2, 8, 0, 46], M.hinoki);
  for (const z of [4, 18, 32, 44]) B(cv, ox, oy, [1, 15, 2, 8, z, z + 2], M.hinoki);
  const tp = { o: LINE, W: '#ffffff', w: '#eef1f2', v: '#b8c2c8', t: '#6fdcd2', T: '#2d9890' };
  for (const [z, k, K] of [[6, 'w', 'v'], [20, 't', 'T'], [34, 'w', 'v']]) for (const x of [5, 11]) put(cv, ox, oy, x, 7, z + 1, TOWEL(k, K), tp);
}, { note: '수건 선반(뒤 벽).' });

// ════════════════════════════════════════════════════════
// 4. 수면실 (캡슐·낮잠 포드): 흰 셸 + 청록 쿠션 + 따뜻한 간접등 + 짙은 남색 천
// ════════════════════════════════════════════════════════
const WARM = { w: '#ffe9bc', W: '#fff4d8', s: '#e8c890', d: '#c9a070' };
// 캡슐 침대 2×1 (뒤 벽): 2층 캡슐, 앞면(+Y)에 둥근 입구 2개, 안은 따뜻한 빛 + 베개·이불, 위층은 남색 블라인드 반쯤 내림. 오른쪽에 강철 사다리
def('capsuleBunk', 'nap', 2, 1, 68, (cv, ox, oy) => {
  const hole = (a, c, c0) => a >= 3 && a <= 27 && c >= c0 && c <= c0 + 20 && !((a === 3 || a === 27) && (c === c0 || c === c0 + 20));
  B(cv, ox, oy, [0, 32, 0, 14, 0, 58], M.white, { tex: (f, a, c, b) => {
    if (f === 'top') return a === b.x1 - 1 || c === b.y1 - 1 ? null : '#dfe4e7';
    if (f === 'right') return c === 28 || c === 29 ? '#959ca1' : null;
    if (c === 28 || c === 29) return '#bfc6ca';                               // 층 사이 이음
    for (const c0 of [4, 32]) {
      if (!hole(a, c, c0)) continue;
      const i = c - c0, edge = a === 3 || a === 27 || i === 0 || i === 20;
      if (edge) return '#9aa3a8';                                              // 입구 테두리(안쪽 그늘)
      if (c0 === 32 && i >= 11) return i % 3 === 0 ? '#1a2a46' : '#263c62';    // 위층 블라인드
      if (c0 === 32 && i === 10) return '#121317';
      if (i === 19 && a >= 6 && a <= 24) return WARM.W;                         // 천장 줄 조명
      if (i <= 4) {                                                              // 매트리스·이불
        if (a >= 13) return i === 4 ? '#6fdcd2' : i >= 2 ? '#3fbfb4' : '#2d9890';
        if (a >= 5 && a <= 10 && i >= 3) return i === 4 ? '#ffffff' : '#eef1f2';  // 베개
        return i >= 3 ? '#f7f9fa' : '#d4d9dc';
      }
      return i >= 15 ? WARM.W : i >= 8 ? WARM.w : WARM.s;                       // 안쪽 벽(위가 밝음)
    }
    return null;
  } });
  for (const x of [28, 31]) B(cv, ox, oy, [x, x + 1, 14, 15, 0, 58], M.steelDk);   // 사다리
  for (let z = 8; z < 56; z += 8) B(cv, ox, oy, [28, 32, 14, 15, z, z + 1], M.steel, { lip: false });
}, { glows: [{ dx: 1, dy: 0.9, z: 14, r: 30, c: '255,214,150' }, { dx: 1, dy: 0.9, z: 40, r: 24, c: '255,214,150' }], note: '2층 캡슐 침대(뒤 벽). 장식. 안쪽 따뜻한 빛.' });

// 낮잠 포드 1×2: 흰 셸 리클라이너 + 청록 쿠션 + 머리 위 둥근 후드(앞 가장자리 청록 LED). 머리 쪽이 뒤(−Y)
def('napPod', 'nap', 1, 2, 52, (cv, ox, oy) => {
  B(cv, ox, oy, [5, 11, 10, 24, 0, 3], M.steelDk);
  B(cv, ox, oy, [1, 15, 6, 31, 3, 9], M.white);
  B(cv, ox, oy, [2, 14, 8, 30, 9, 10], M.teal, { lip: false });
  B(cv, ox, oy, [1, 15, 2, 8, 3, 22], M.white);
  B(cv, ox, oy, [2, 14, 8, 9, 10, 21], M.teal, { lip: false });
  for (const x of [1, 14]) B(cv, ox, oy, [x, x + 1, 8, 31, 9, 12], M.white, { tex: (f, a, c, b) => (f === 'right' && c === 11 ? '#6fdcd2' : null) });
  // 머리 후드: 1단위 층을 쌓은 사분 원통(축 = X). 층마다 같은 색으로 칠해 줄무늬 없이 둥글게
  for (let z = 22; z < 34; z++) {
    const yMax = 2 + Math.round(Math.sqrt(121 - (z - 22) ** 2));
    const tone = z === 22 ? '#6fdcd2' : z < 26 ? '#d4d9dc' : z < 30 ? '#e6eaec' : '#f7f9fa';
    B(cv, ox, oy, [1, 15, 0, yMax, z, z + 1], (f) => (f === 'right' ? (z === 22 ? '#2d9890' : '#aab1b6') : f === 'top' ? (z < 26 ? '#e6eaec' : '#f7f9fa') : tone));
  }
}, { glows: [{ dx: 0.5, dy: 0.6, z: 24, r: 20, c: '111,220,210' }], note: '낮잠 포드. 앉는 자리 = 뒤 칸(lift 6). 머리 후드는 캐릭터 뒤에 보임.' });

// 요(낮은 이불) 1×2, 바닥에 구움: 크림 요 + 흰 베개 + 청록 이불(접힌 줄)
def('futon', 'nap', 1, 2, 16, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 15, 1, 31, 0, 3], M.cream);
  B(cv, ox, oy, [2, 14, 13, 30, 3, 5], M.teal, { tex: (f, a, c, b) => (f === 'top' && c === 18 ? '#2d9890' : f === 'top' && c === 19 ? '#6fdcd2' : null) });
  B(cv, ox, oy, [3, 13, 3, 9, 3, 6], M.white);
}, { layer: 'floor', blocking: false, note: '요. 바닥에 구움, 안 막힘. 앞 칸에 앉는 자리(prop null, lift 2).' });

// 종이 구 조명 1×1: 검은 받침·가는 기둥 + 따뜻한 구(손 그리드, 가운데가 가장 밝음)
const GLOBE = (() => {
  const n = 18, c = (n - 1) / 2, rows = [];
  for (let y = 0; y < n; y++) {
    let r = '';
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c) / (n / 2);
      if (d > 1) { r += '.'; continue; }
      if (d > 0.86) { r += 'o'; continue; }
      const l = Math.hypot(x - c + 2, y - c + 2.5) / (n / 2);   // 밝은 곳 = 왼쪽 위로 조금
      r += l < 0.3 ? 'W' : l < 0.58 ? 'w' : (x + y > n + 3 ? 'd' : 's');
    }
    rows.push(r);
  }
  return rows;
})();
def('dimLamp', 'nap', 1, 1, 56, (cv, ox, oy) => {
  B(cv, ox, oy, [4, 12, 4, 12, 0, 2], M.black);
  B(cv, ox, oy, [7, 9, 7, 9, 2, 32], M.black);
}, { post: (cv, ox, oy) => put(cv, ox, oy, 8, 8, 30, GLOBE, { o: LINE, ...WARM }), glows: [{ dx: 0.5, dy: 0.5, z: 40, r: 46, c: '255,206,140' }], note: '종이 구 스탠드. 따뜻한 빛(수면실 주 조명).' });

// 협탁 1×1: 오크 상자 + 서랍 + 초록 숫자 시계 + 물컵
def('nightstand', 'nap', 1, 1, 30, (cv, ox, oy) => {
  B(cv, ox, oy, [2, 14, 2, 14, 0, 12], M.white, { tex: (f, a, c) => (f === 'left' && c === 6 ? '#aab1b6' : f === 'left' && c === 9 && a >= 6 && a <= 9 ? '#73808f' : null) });
  B(cv, ox, oy, [1, 15, 1, 15, 12, 14], M.oak);
  B(cv, ox, oy, [3, 9, 4, 8, 14, 18], M.black, { tex: (f, a, c) => (f === 'left' && c >= 15 && c <= 16 && a >= 4 && a <= 7 && (a + c) % 2 === 0 ? '#62e0a0' : f === 'left' && c >= 15 && c <= 16 && a >= 4 && a <= 7 ? '#2e8a5e' : null) });
  put(cv, ox, oy, 11, 10, 14, ['oooo', 'occo', 'obbo', 'obbo', 'oooo'], { o: LINE, c: '#e6f6ff', b: '#9fd8f0' });
}, { note: '협탁. 초록 숫자 시계·물컵.' });

// 커튼 칸막이 1×2 (Y 방향): 강철 레일 + 짙은 남색 천 주름(세로 줄 밝고 어둡게 번갈아) + 밝은 밑단
def('curtainY', 'nap', 1, 2, 64, (cv, ox, oy) => {
  B(cv, ox, oy, [6, 10, 2, 30, 2, 50], M.navy, { tex: (f, a, c, b) => {
    if (f === 'top') return null;
    if (c <= 3) return f === 'left' ? '#46679e' : '#34507e';           // 밑단
    const k = a % 4;
    if (f === 'right') return k === 0 ? '#121c30' : k === 3 ? '#263c62' : '#1a2a46';
    return k === 0 ? '#1a2a46' : k === 3 ? '#34507e' : '#263c62';
  } });
  B(cv, ox, oy, [7, 9, 0, 32, 50, 52], M.steel);
  for (const y of [0, 30]) B(cv, ox, oy, [7, 9, y, y + 2, 0, 52], M.steelDk);
}, { note: '커튼 칸막이(Y 방향 2칸).' });

// ════════════════════════════════════════════════════════
// 5. 오락실 (네온 아케이드): 검은 몸통 + 파랑·청록·초록·빨강 네온만 (보라·자홍 없음)
// ════════════════════════════════════════════════════════
const SCR_PAL = { k: '#0e1a2a', w: '#ffffff', y: '#ffd36a', g: '#62e07a', G: '#2e8a4a', r: '#ff5a4a', b: '#5aa8ff', t: '#3fdcd0', T: '#1f6e6a', n: '#ffd36a', s: '#4a5560' };
const dbl = (rows) => rows.flatMap((r) => [r, r]); // 화면 텍셀은 가로 2px·세로 1px → 줄을 두 번 써서 네모 픽셀로
const SCREENS = {
  shooter: ['kwkkkkkkyk', 'kgkgkgkgkk', 'kkrkrkrkkk', 'kkkkkkkkkk', 'kkkkwkkkkk', 'kykkkkkkwk', 'kkkkbkkkkk', 'kkkbbbkkkk'],
  maze: ['tttttttttt', 'tkykkkykkt', 'tkttktttkt', 'tkkkrkkkkt', 'ttktttktkt', 'tkknkkkkyt', 'tkttttttkt', 'tttttttttt'],
  racer: ['GgkkwkkkgG', 'gkkkkkkkkg', 'gkkkwkrkkg', 'gkkkkkrkkg', 'gkkkwkkkkg', 'gkkkkkkkkg', 'gkkbkwkkkg', 'GgkbkkkkgG'],
  blocks: ['kkkkkkkkkk', 'kkkyykkkkk', 'kkkkykkkkk', 'kkkkykkkkk', 'kkkkkkkkkk', 'ktkkkkkbbk', 'ttkrrkgbbk', 'tttrrggggk']
};
const STICK = ['.oo.', 'orro', 'oRro', '.oo.', '.ok.', '.ok.'];
function arcadeCabinet(key, acc, accDk, accLt, screen, glow) {
  def(key, 'arcade', 1, 1, 64, (cv, ox, oy) => {
    B(cv, ox, oy, [2, 14, 2, 12, 0, 54], M.black, { tex: (f, a, c) => {
      if (f === 'right') {                                           // 옆 그림: 앞 모서리 네온 테 + 가로 띠 2줄
        if (a === 11 && c >= 4) return acc;
        if (c === 38 || c === 34) return acc;
        if (c === 39 || c === 33 || c === 35 || c === 37) return accDk;
        return null;
      }
      if (f !== 'left') return null;
      if (c < 3) return '#121317';
      if (c >= 7 && c <= 14 && a >= 6 && a <= 9) return c === 12 && (a === 7 || a === 8) ? acc : c === 14 || a === 6 ? '#3a3e46' : '#2c2f36'; // 동전 문
      if (c >= 28 && c <= 47 && a >= 2 && a <= 13) return '#2c2f36';  // 화면 베젤
      return null;
    } });
    decal(cv, ox, oy, 'left', 12, 3, 30, dbl(SCREENS[screen]), SCR_PAL);
    B(cv, ox, oy, [2, 14, 12, 16, 20, 24], M.black, { tex: (f, a, c) => {
      if (f === 'left' && c === 22) return accDk;
      if (f === 'top' && c === 13 && (a === 9 || a === 11)) return a === 9 ? acc : '#ffd36a';  // 버튼
      return null;
    } });
    B(cv, ox, oy, [2, 14, 11, 13, 47, 54], (f, a, c, { b }) => {      // 마퀴(빛남)
      if (f === 'top') return accDk;
      if (f === 'right') return accDk;
      if (c === 47 || c === 53) return accDk;
      if ((a === 4 || a === 8 || a === 11) && c === 50) return '#ffffff';
      return c >= 51 ? accLt : acc;
    });
    put(cv, ox, oy, 5, 14, 24, STICK, { o: LINE, r: '#ff8a7a', R: '#e0483b', k: '#24272d' });
  }, { glows: [{ dx: 0.5, dy: 0.9, z: 38, r: 30, c: glow }], note: '아케이드 기계. 화면은 앞(+Y)을 봄. 사람은 앞 칸에 서서 face up.' });
}
arcadeCabinet('arcadeBlue', '#5aa8ff', '#2a5aa8', '#a8d4ff', 'shooter', '90,168,255');
arcadeCabinet('arcadeTeal', '#3fdcd0', '#1f7e78', '#a8f4ec', 'maze', '63,220,208');
arcadeCabinet('arcadeGreen', '#62e07a', '#2e8a4a', '#b4f4c0', 'racer', '98,224,122');
arcadeCabinet('arcadeRed', '#ff5a4a', '#a8302a', '#ffb4a8', 'blocks', '255,90,74');

// 인형 뽑기 1×1: 빨간 받침(경품 구멍·동전) + 유리 상자(안쪽 뒷벽 짙은 청록, 바닥에 인형 6개, 집게) + 전구 지붕
const PL = (k, K) => ['.o..o.', 'o' + k + 'oo' + k + 'o', 'o' + k + k + k + k + 'o', 'o' + k + 'e' + 'e' + k + 'o', 'o' + K + k + k + K + 'o', '.oooo.'];
const CLAW = ['..s..', '..s..', '..s..', '.SSS.', 'oSSSo', 'S...S', 'S...S', '.o.o.'];
def('clawMachine', 'arcade', 1, 1, 72, (cv, ox, oy) => {
  B(cv, ox, oy, [1, 15, 1, 15, 0, 20], M.red, { tex: (f, a, c) => {
    if (f !== 'left') return null;
    if (c >= 3 && c <= 10 && a >= 3 && a <= 7) return c === 10 || a === 3 ? '#3a3e46' : '#121317';   // 경품 구멍
    if (c >= 12 && c <= 16 && a >= 10 && a <= 12) return c === 14 && a === 11 ? '#ffd36a' : '#24272d'; // 동전
    return null;
  } });
  B(cv, ox, oy, [1, 15, 1, 2, 20, 46], () => '#173a42');
  B(cv, ox, oy, [1, 2, 2, 15, 20, 46], (f) => (f === 'right' ? '#1c4850' : '#173a42'));
  B(cv, ox, oy, [2, 15, 2, 15, 20, 21], () => '#2c5c64');
  const pp = { o: LINE, e: '#121317' };
  for (const [x, y, k, K] of [[5, 5, '#ffd36a', '#d99a2a'], [10, 4, '#3fdcd0', '#1f7e78'], [12, 9, '#ff8a7a', '#e0483b'], [6, 10, '#5aa8ff', '#2a5aa8'], [9, 13, '#62e07a', '#2e8a4a'], [3, 13, '#ffffff', '#c9d2da']])
    put(cv, ox, oy, x, y, 21, PL('k', 'K'), { ...pp, k, K });
  put(cv, ox, oy, 9, 8, 32, CLAW, { o: LINE, s: '#73808f', S: '#dfe6ec' });
  B(cv, ox, oy, [8, 10, 7, 9, 44, 46], M.steelDk);                                // 집게 레일 수레
  for (const [x, y] of [[14, 14], [1, 14], [14, 1]]) B(cv, ox, oy, [x, x + 1, y, y + 1, 20, 46], M.red, { lip: false });
  B(cv, ox, oy, [1, 15, 1, 15, 20, 46], (f, a, c) => {                            // 유리: 사선 반사 줄만
    if (f === 'top') return null;
    if (c < 30 || c > 43) return null;                              // 세로 반사 줄 2개(면마다)
    if (f === 'left') return a === 3 ? '#e6f6ff' : a === 4 && c > 34 ? '#9fd8f0' : null;
    return a === 4 ? '#c9e6f2' : null;
  });
  B(cv, ox, oy, [0, 16, 0, 16, 46, 52], M.red, { tex: (f, a, c) => (f !== 'top' && c === 49 && a % 3 === 1 ? (a % 6 === 1 ? '#fff4d8' : '#ffd36a') : null) });
  B(cv, ox, oy, [4, 12, 6, 10, 52, 58], (f, a, c) => (f === 'top' ? '#ffd36a' : f === 'right' ? '#d99a2a' : c === 55 && a % 2 === 0 ? '#ffffff' : '#ffc94a'));
}, { glows: [{ dx: 0.5, dy: 0.5, z: 40, r: 30, c: '255,120,100' }], note: '인형 뽑기. 앞 칸에 서서 face up.' });

// 에어하키 2×1: 검은 몸통 + 청록 LED 띠 + 흰 판(가운데 빨간 줄·원, 양 끝 골) + 퍽·말렛
const MALLET = (k, K) => ['.oooo.', 'o' + k + 'WW' + k + 'o', 'o' + K + k + k + K + 'o', '.o' + K + K + 'o.', '..oo..'];
def('airHockey', 'arcade', 2, 1, 32, (cv, ox, oy) => {
  for (const [x, y] of [[2, 4], [28, 4], [2, 10], [28, 10]]) B(cv, ox, oy, [x, x + 2, y, y + 2, 0, 10], M.black);
  B(cv, ox, oy, [0, 32, 1, 15, 10, 16], M.black, { tex: (f, a, c) => (f !== 'top' && c === 12 ? '#3fdcd0' : f !== 'top' && (c === 11 || c === 13) ? '#1f6e6a' : null) });
  B(cv, ox, oy, [1, 31, 2, 14, 16, 17], (f, a, c) => {
    if (f !== 'top') return '#c9dfe6';
    if (a <= 1 && c >= 6 && c <= 9) return '#121317';
    if (a >= 29 && c >= 6 && c <= 9) return '#121317';
    if (a === 15 || a === 16) return '#ff5a4a';
    if ((a === 8 || a === 23) && (c === 7 || c === 8)) return '#ff5a4a';    // 페이스오프 점
    if (a === 6 || a === 25) return '#9fd8f0';
    return '#eef6fa';
  });
  const rim = (b) => B(cv, ox, oy, b, { top: '#24272d', hi: '#3fdcd0', left: '#1a1c21', lip: '#3fdcd0', edge: '#3fdcd0', right: '#121317', lipR: '#1f7e78' });
  rim([0, 32, 1, 2, 16, 18]); rim([0, 1, 2, 15, 16, 18]); rim([31, 32, 2, 15, 16, 18]); rim([1, 31, 14, 15, 16, 18]);
  put(cv, ox, oy, 19, 8, 17, ['.oo.', 'okko', '.oo.'], { o: LINE, k: '#24272d' });
  put(cv, ox, oy, 6, 8, 17, MALLET('r', 'R'), { o: LINE, r: '#ff5a4a', R: '#a8302a', W: '#ffb4a8' });
  put(cv, ox, oy, 26, 7, 17, MALLET('b', 'B'), { o: LINE, b: '#5aa8ff', B: '#2a5aa8', W: '#a8d4ff' });
}, { glows: [{ dx: 1, dy: 0.5, z: 14, r: 34, c: '63,220,208' }], note: '에어하키. 양 끝(왼쪽·오른쪽 칸)에 서서 치기.' });

// 라운지 소파 2×1 (빨강, 낮고 반듯): 등받이 −Y, 쿠션 두 개, 팔걸이, 청록 쿠션 하나
def('loungeSofa', 'arcade', 2, 1, 32, (cv, ox, oy) => {
  for (const x of [2, 28]) B(cv, ox, oy, [x, x + 2, 12, 14, 0, 3], M.black);
  B(cv, ox, oy, [0, 32, 2, 15, 3, 7], M.red, { lip: false });
  B(cv, ox, oy, [3, 29, 2, 7, 7, 20], M.red, { tex: (f, a) => (f === 'left' && a === 15 ? M.red.right : null) });
  B(cv, ox, oy, [3, 29, 7, 15, 7, 11], M.red, { tex: (f, a, c, b) => (f === 'top' && a === 15 ? M.red.left : f === 'left' && a === 15 ? M.red.right : null) });
  for (const x of [0, 29]) B(cv, ox, oy, [x, x + 3, 2, 15, 7, 14], M.red);
  B(cv, ox, oy, [22, 27, 7, 9, 11, 18], M.teal);
}, { note: '라운지 소파. 앉는 자리 2개(bench, lift 6).' });

// ════════════════════════════════════════════════════════
// 6. 옥상 정원: 코르텐 화단 + 콘크리트 + 오크 + 빨강·노랑·흰·주황 꽃 (보라·라벤더 없음)
// ════════════════════════════════════════════════════════
const LEAF = { g: '#6fb04a', G: '#3f7f34' };
const CLUMP = [
  '..f....f....',
  '.fFf..fFf...',
  '..f.f..f.f..',
  '.g.fFf..fFf.',
  'gGg.f.g..f..',
  '.gGg.gGg.g..',
  'gGgGgGgGgGg.',
  '.gGGgGGgGGg.'
];
const FLOWERS = [['#ff5a4a', '#ffd36a'], ['#ffd36a', '#e07a22'], ['#ffffff', '#ffd36a'], ['#ff9e3d', '#ffe9bc']];
// 화단 2×1: 코르텐 강판 상자(세로 이음 8) + 흙 + 꽃 덤불 4개(빨강·노랑·흰·주황)
def('flowerBed', 'garden', 2, 1, 36, (cv, ox, oy) => {
  B(cv, ox, oy, [0, 32, 1, 15, 0, 12], M.corten, { tex: (f, a, c, b) => {
    if (f === 'top') return a === 0 || a === 31 || c === 1 || c === 14 ? null : c % 3 === 0 ? '#5a4030' : '#4a3424';
    if (f === 'left' && a % 8 === 7 && a < 31) return '#7a3e1c';
    if (f === 'right' && a % 8 === 7) return '#5a2c14';
    return null;
  } });
  [[4, 5], [4, 11], [11, 7], [17, 4], [17, 10], [24, 6], [28, 11], [10, 12]].forEach(([x, y], i) => put(cv, ox, oy, x, y, 12, CLUMP, { ...LEAF, f: FLOWERS[i % 4][0], F: FLOWERS[i % 4][1] }));
}, { note: '코르텐 화단. 앞 칸에 서서 face up(물 주기).' });

// 나무 1×1: 콘크리트 화분 + 줄기 + 손 그린 덩어리 잎(겹친 타원 6개, 왼쪽 위 빛, 덩어리 사이 어두운 선)
const CANOPY = (() => {
  const W = 34, Hh = 30, lobes = [[12, 8, 7, 6], [23, 9, 7, 6], [17, 12, 11, 9], [8, 17, 8, 7], [26, 17, 8, 7], [17, 21, 10, 6.5]];
  const own = (x, y) => { let o = -1; lobes.forEach(([cx, cy, rx, ry], i) => { if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) o = i; }); return o; };
  const rows = [];
  for (let y = 0; y < Hh; y++) {
    let r = '';
    for (let x = 0; x < W; x++) {
      const i = own(x, y);
      if (i < 0) { r += '.'; continue; }
      const [cx, cy, rx, ry] = lobes[i], up = own(x, y - 1), lf = own(x - 1, y);
      if ((up >= 0 && up < i) || (lf >= 0 && lf < i)) { r += 'k'; continue; }
      const d = -0.55 * (x - cx) / rx - 0.85 * (y - cy) / ry;
      r += d > 0.55 ? 'a' : d > 0.1 ? 'b' : d > -0.45 ? 'm' : 'd';
    }
    rows.push(r);
  }
  return rows;
})();
def('gardenTree', 'garden', 1, 1, 72, (cv, ox, oy) => {
  B(cv, ox, oy, [2, 14, 2, 14, 0, 10], M.concrete, { tex: (f, a, c, b) => (f === 'top' && a > 2 && a < 13 && c > 2 && c < 13 ? '#4a3424' : null) });
  B(cv, ox, oy, [7, 9, 7, 9, 10, 30], M.oakDk);
  put(cv, ox, oy, 8, 8, 26, CANOPY, { a: '#9ed46a', b: '#6fb04a', m: '#4f8f3a', d: '#346a2c', k: '#244d22' });
}, { note: '화분 나무. 장식(막힘).' });

// 정원 벤치 2×1: 콘크리트 받침 2개 + 오크 살 4줄(등받이 없음)
def('gardenBench', 'garden', 2, 1, 20, (cv, ox, oy) => {
  for (const x of [3, 24]) B(cv, ox, oy, [x, x + 5, 4, 12, 0, 8], M.concrete);
  for (let i = 0; i < 4; i++) B(cv, ox, oy, [0, 32, 2 + i * 3, 4 + i * 3, 8, 10], M.oak, { lip: false });
}, { note: '정원 벤치. 앉는 자리 2개(bench, lift 4).' });

// 물뿌리개 1×1 (안 막힘): 옆모습 손 그리드, 청록 금속
const CAN = [
  '........oooo..',
  '.......o....o.',
  'oo...ooooooooo',
  'oWo..oWwwwwwvo',
  '.owo.oWwwwwwvo',
  '..owooWwwwwwvo',
  '...owwWwwwwwvo',
  '....ooWwwwwwvo',
  '.....owwwwwwvo',
  '.....ovvvvvvvo',
  '.....ooooooooo'
];
def('wateringCan', 'garden', 1, 1, 16, (cv, ox, oy) => { put(cv, ox, oy, 8, 8, 0, CAN, { o: LINE, w: '#3fbfb4', W: '#a8f4ec', v: '#1f6e6a' }); },
  { blocking: false, note: '물뿌리개(장식, 안 막힘).' });

// 연못 2×2, 바닥에 구움: 낮은 돌 테(폭 3) + 짙은 청록 물 + 연잎 3장(홈 있음) + 비단잉어 2마리
const PADS = [[10, 9], [22, 20], [9, 22]];
const KOI = [[16, 12, '#ff9e3d'], [13, 18, '#ffffff']];
def('pond', 'garden', 2, 2, 12, (cv, ox, oy) => {
  B(cv, ox, oy, [0, 32, 0, 32, 0, 3], M.slate, { tex: (f, a, c, b) => (f === 'top' && a > 2 && a < 29 && c > 2 && c < 29 ? null : f === 'top' && (a % 6 === 0 || c % 6 === 0) ? '#4d5652' : null) });
  B(cv, ox, oy, [3, 29, 3, 29, 0, 2], (f, a, c) => {
    if (f !== 'top') return '#1b4a47';
    if (c < 5 || a < 5) return '#173f3c';
    for (const [x, y] of PADS) {
      const r = Math.hypot(a + 0.5 - x, c + 0.5 - y);
      if (r < 2.8) { if (a >= x && Math.abs(c + 0.5 - y) < 0.6) return '#24605c'; return r > 2 && (a < x || c < y) ? '#8fd468' : r > 2 ? '#3f7f34' : '#5fa83a'; }
    }
    for (const [x, y, k] of KOI) { if (c === y && a >= x && a < x + 4) return a === x + 3 ? '#e0483b' : k; if (c === y && a === x - 1) return '#c9a070'; }
    if ((c === 14 && a >= 20 && a < 25) || (c === 25 && a >= 14 && a < 18)) return '#3fa59c';
    return '#24605c';
  });
}, { layer: 'floor', blocking: true, glows: [], note: '연못 2×2. 바닥에 구움, 4칸 막힘.' });

// 파라솔 테이블 1×1: 검은 기둥 + 오크 사각 탁자 + 청록·흰 줄 파라솔(계단식 지붕)
def('parasolTable', 'garden', 1, 1, 64, (cv, ox, oy) => {
  B(cv, ox, oy, [5, 11, 5, 11, 0, 2], M.black);
  B(cv, ox, oy, [7, 9, 7, 9, 2, 14], M.black);
  B(cv, ox, oy, [2, 14, 2, 14, 14, 16], M.oak);
  B(cv, ox, oy, [7, 9, 7, 9, 16, 42], M.black);
  // 파라솔: 가운데에서 뻗는 부채꼴 8칸(청록·흰 번갈아), 층을 쌓아 낮은 지붕 모양
  const sector = (a, c) => Math.floor(((Math.atan2(c + 0.5 - 8, a + 0.5 - 8) + Math.PI) / (2 * Math.PI)) * 8) % 2;
  const shade = (f, a, c, { b }) => {
    if (f === 'top') return sector(a, c) ? '#3fbfb4' : '#f7f9fa';
    const k = f === 'left' ? sector(a, b.y1 - 1) : sector(b.x1 - 1, a);
    return f === 'left' ? (k ? '#2d9890' : '#d4d9dc') : (k ? '#1f6e6a' : '#aab1b6');
  };
  [[-3, 19, 40], [-1, 17, 41], [1, 15, 42], [3, 13, 43], [5, 11, 44]].forEach(([p, q, z]) => B(cv, ox, oy, [p, q, p, q, z, z + 1], shade));
  B(cv, ox, oy, [7, 9, 7, 9, 45, 48], M.black);
}, { note: '파라솔 테이블. 앞 칸에 서기.' });
