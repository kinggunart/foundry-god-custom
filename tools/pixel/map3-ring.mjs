// 대련실 복싱 링(손으로 찍은 1배 도트, 2:1 아이소). 실제 복싱 경기장을 참고:
//  높인 사각 단(윗면 = 크림색 캔버스 매트 + 가운데 원 표시, 둘레 = 에이프런, 옆면 = 남색 스커트·금 테·크림 띠),
//  네 모서리 기둥 + 패드(홍 코너·청 코너·흰 중립 코너 둘), 각 변 로프 세 줄(위 빨강·가운데 흰색·아래 파랑) + 가운데 묶음 끈,
//  나무 계단 둘(홍·청 코너 옆), 코너 의자 + 물 양동이.
// 깊이: 바닥 단(ring_floor)·계단은 배경에 굽고, 로프는 네 장으로 나눈다 — 뒤 두 변(ring_back_x/y)은 링 안 길드원 뒤, 앞 두 변(ring_front_x/y)은 앞.
// 앵커 [ax, ay] = 발자리(footprint) 원점 칸 마름모의 위 꼭짓점이 놓이는 PNG 픽셀 (map3-train.mjs와 같은 규칙).
import { Canvas, hex } from './px.mjs';
import { box, ramp, outline, trim, T } from './iso.mjs';

const LINE = '#2b1d12';
export const RING_N = 5, RING_H = 12; // 링 크기(칸), 단 높이(월드 단위 = 화면 px)
const S = RING_N * T, P0 = 5, P1 = S - 5; // 로프 사각형 모서리(기둥 중심)
const ROPE_Z = [10, 18, 26].map((z) => RING_H + z), POST_TOP = RING_H + 32;

const C = {
  mat: '#e6dcc3', matN: '#ddd1b4', matE: '#cfc2a2', mark: '#b04a3c', markD: '#8e3a2f',
  apron: '#d3c5a3', apronD: '#c4b592', apronHi: '#f1e9d3',
  gold: '#d4ad52', goldD: '#9e7f34',
  sk: '#2f4268', skR: '#233253', seam: '#3d5585', seamR: '#2c3e66', skB: '#1b2640', skBR: '#141c31', stripe: '#d9cfb4', stripeR: '#a99f86',
  shadow: '#6f5a40'
};
const METAL = { top: '#9aa3ac', hi: '#b8c0c8', left: '#66707b', right: '#48515b', edge: '#7c8692' };
const PADS = {
  red: { top: '#e8786a', hi: '#f39486', left: '#c8463a', right: '#962f26', edge: '#d85848', band: '#7a2219', bandR: '#5e1a13' },
  blue: { top: '#78a6dc', hi: '#94bce8', left: '#3f74b4', right: '#2b5385', edge: '#5288c6', band: '#1f3d66', bandR: '#172e4d' },
  white: { top: '#f8f4ea', hi: '#ffffff', left: '#e2dccd', right: '#b8b0a0', edge: '#efe9db', band: '#9a9282', bandR: '#7c7567' }
};
const ROPES = [ // 아래 → 위
  { hi: '#8ab4e6', mid: '#3f74b4', lo: '#24456f' },
  { hi: '#ffffff', mid: '#e8e1d1', lo: '#a69d8b' },
  { hi: '#f08a7c', mid: '#c8463a', lo: '#7e261e' }
];
const WOOD = { top: '#b88450', hi: '#d29c62', left: '#8a5a30', right: '#6b4426', lip: '#9a6838', lipR: '#7a4e2c', edge: '#c08a52' };

const big = () => ({ cv: new Canvas(440, 300), ox: 200, oy: 90 }); // 링 원점(뒤 꼭짓점) = (ox, oy)
const anchorAt = (ox, oy, tx, ty) => [ox + 2 * (tx - ty) * T, oy + (tx + ty) * T];
const pack = (cv, ox, oy, tx, ty, fx, fy, o = {}) => {
  const [ax, ay] = anchorAt(ox, oy, tx, ty), t = trim(cv, ax, ay);
  return { cv: t.cv, ax: t.ox, ay: t.oy, fx, fy, blocking: o.blocking ?? true, layer: o.layer || 'static', glows: o.glows || [] };
};

// ── 바닥 단: 높인 상자 + 매트 + 에이프런 + 스커트 + 앞쪽 땅 그늘 ──
function ringFloor() {
  const { cv, ox, oy } = big();
  const inMat = (a, c) => a >= P0 && a < P1 && c >= P0 && c < P1;
  box(cv, ox, oy, { x0: 1, x1: S - 1, y0: 1, y1: S - 1, z0: 0, z1: RING_H }, (face, a, c, { b }) => {
    if (face === 'top') {
      if (a === b.x1 - 1 || c === b.y1 - 1) return C.apronHi;
      if (!inMat(a, c)) return (a + 2 * c) % 9 === 0 ? C.apronD : C.apron;
      const dx = a + 0.5 - S / 2, dy = c + 0.5 - S / 2, d = Math.hypot(dx, dy);
      if (d >= 9 && d < 10.6) return d < 9.8 ? C.mark : C.markD; // 가운데 원
      if (Math.abs(dx) < 1.1 && Math.abs(dy) < 1.1) return C.mark; // 가운데 점
      if (a === P0 || c === P0 || a === P1 - 1 || c === P1 - 1) return C.matE; // 로프 밑 매트 가장자리
      return (a * 3 + c * 7) % 13 === 0 ? C.matN : C.mat;
    }
    const L = face === 'left';
    if (c === RING_H - 1) return L ? C.apronHi : C.apron; // 캔버스가 모서리를 감쌈
    if (c === RING_H - 2) return L ? C.gold : C.goldD;
    if (c === 0) return L ? C.skB : C.skBR;
    if (c === 4) return L ? C.stripe : C.stripeR;
    if (a % 16 === 8) return L ? C.seam : C.seamR;
    return L ? C.sk : C.skR;
  });
  outline(cv, LINE);
  // 앞 두 변 바로 밖 땅에 그늘 3단위(외곽선 바깥 빈칸만)
  const sh = hex(C.shadow);
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    if (cv.get(px, py)[3]) continue;
    const u = (px + 0.5 - ox) / 2, v = py + 0.5 - oy, X = (u + v) / 2, Y = (v - u) / 2;
    if ((X >= S - 1 && X < S + 2 && Y >= 3 && Y < S + 2) || (Y >= S - 1 && Y < S + 2 && X >= 3 && X < S + 2)) cv.set(px, py, sh);
  }
  return pack(cv, ox, oy, 0, 0, RING_N, RING_N, {
    blocking: false, layer: 'floor',
    glows: [{ dx: RING_N / 2, dy: RING_N / 2, z: RING_H + 2, r: 96, c: '255,236,200' }, { dx: RING_N / 2, dy: RING_N / 2, z: 70, r: 54, c: '255,248,228' }]
  });
}

// ── 기둥 + 패드 ──
function post(cv, ox, oy, X, Y, pad) {
  const p = PADS[pad];
  box(cv, ox, oy, { x0: X - 1, x1: X + 2, y0: Y - 1, y1: Y + 2, z0: RING_H, z1: POST_TOP }, ramp(METAL, { lip: false }));
  box(cv, ox, oy, { x0: X - 2, x1: X + 3, y0: Y - 2, y1: Y + 3, z0: RING_H + 7, z1: RING_H + 29 }, (face, a, c, { b }) => {
    if (face === 'top') return a === b.x1 - 1 || c === b.y1 - 1 ? p.hi : p.top;
    if (c === RING_H + 17 || c === RING_H + 18) return face === 'left' ? p.band : p.bandR; // 패드 가운데 끈
    if (c === RING_H + 28) return face === 'left' ? p.hi : p.top;
    if (face === 'left') return a === b.x0 ? p.edge : p.left;
    return p.right;
  });
  box(cv, ox, oy, { x0: X - 1, x1: X + 2, y0: Y - 1, y1: Y + 2, z0: POST_TOP, z1: POST_TOP + 2 }, ramp(METAL, { lip: false }));
}
// ── 로프 세 줄 + 가운데 묶음 끈. axis 'x' = 격자 X축을 따라(Y 고정), 'y' = Y축을 따라(X 고정) ──
function ropes(cv, ox, oy, axis, at) {
  const a0 = P0 + 3, a1 = P1 - 2, mid = S / 2;
  const sh = (r) => (face, a, c, { b }) => (face === 'top' ? r.hi : c === b.z1 - 1 ? r.mid : r.lo);
  const strap = { hi: '#e9e2d2', mid: '#cfc6b3', lo: '#8f8775' };
  ROPE_Z.forEach((z, i) => {
    const b = axis === 'x' ? { x0: a0, x1: a1, y0: at, y1: at + 1, z0: z, z1: z + 2 } : { x0: at, x1: at + 1, y0: a0, y1: a1, z0: z, z1: z + 2 };
    box(cv, ox, oy, b, sh(ROPES[i]));
  });
  const s = axis === 'x' ? { x0: mid - 1, x1: mid + 1, y0: at, y1: at + 1 } : { x0: at, x1: at + 1, y0: mid - 1, y1: mid + 1 };
  box(cv, ox, oy, { ...s, z0: ROPE_Z[0] - 1, z1: ROPE_Z[2] + 3 }, sh(strap));
}
function postsLayer(list) {
  const { cv, ox, oy } = big();
  for (const [X, Y, pad] of list) post(cv, ox, oy, X, Y, pad);
  outline(cv, LINE);
  return cv;
}
function side(ropeList, postList, tx, ty, fx, fy) {
  const { cv, ox, oy } = big();
  for (const [axis, at] of ropeList) ropes(cv, ox, oy, axis, at);
  cv.blit(postsLayer(postList), 0, 0);
  return pack(cv, ox, oy, tx, ty, fx, fy, { blocking: false });
}

// ── 계단(나무 두 단). axis 'y' = 링 +Y 변 앞 칸(−Y로 오름), 'x' = 링 +X 변 앞 칸(−X로 오름) ──
function steps(axis) {
  const cv = new Canvas(80, 56), ox = 40, oy = 16;
  const tread = (face, a, c, info) => ramp(WOOD)(face, a, c, info);
  if (axis === 'y') {
    box(cv, ox, oy, { x0: 3, x1: 13, y0: -1, y1: 6, z0: 0, z1: 8 }, tread);
    box(cv, ox, oy, { x0: 3, x1: 13, y0: 6, y1: 12, z0: 0, z1: 4 }, tread);
  } else {
    box(cv, ox, oy, { x0: -1, x1: 6, y0: 3, y1: 13, z0: 0, z1: 8 }, tread);
    box(cv, ox, oy, { x0: 6, x1: 12, y0: 3, y1: 13, z0: 0, z1: 4 }, tread);
  }
  outline(cv, LINE);
  const t = trim(cv, ox, oy);
  return { cv: t.cv, ax: t.ox, ay: t.oy, fx: 1, fy: 1, blocking: false, layer: 'floor', glows: [] };
}

// ── 코너 의자 + 물 양동이(1칸) ──
function cornerStool(pad) {
  const cv = new Canvas(80, 56), ox = 40, oy = 22, p = PADS[pad];
  const LEG = { top: '#6b4426', hi: '#7a4e2c', left: '#5e3c20', right: '#4a2e18' };
  for (const [x, y] of [[3, 3], [8, 3], [3, 8], [8, 8]]) box(cv, ox, oy, { x0: x, x1: x + 1, y0: y, y1: y + 1, z0: 0, z1: 9 }, ramp(LEG, { lip: false }));
  box(cv, ox, oy, { x0: 2, x1: 10, y0: 2, y1: 10, z0: 9, z1: 12 }, (face, a, c, { b }) => (face === 'top' ? (a === b.x1 - 1 || c === b.y1 - 1 ? p.hi : p.top) : face === 'left' ? p.left : p.right));
  // 양동이: 쇠 몸통 + 테 + 물
  const PAIL = { top: '#5cb3d6', hi: '#9fd8ee', left: '#9aa4ad', right: '#6f7983', lip: '#c3cad1', lipR: '#8d969f', edge: '#b0b8c0' };
  box(cv, ox, oy, { x0: 10, x1: 15, y0: 10, y1: 15, z0: 0, z1: 7 }, (face, a, c, info) => {
    if (face === 'top') return (a === 10 || c === 10 || a === 14 || c === 14) ? '#c3cad1' : (a + c) % 4 === 0 ? PAIL.hi : PAIL.top;
    if (c === 3) return face === 'left' ? '#7e8690' : '#5a636c';
    return ramp(PAIL)(face, a, c, info);
  });
  // 의자에 걸친 수건
  box(cv, ox, oy, { x0: 2, x1: 10, y0: 9, y1: 10, z0: 6, z1: 12 }, (face) => (face === 'top' ? '#ffffff' : face === 'left' ? '#efe9db' : '#c9c1b0'));
  outline(cv, LINE);
  const t = trim(cv, ox, oy);
  return { cv: t.cv, ax: t.ox, ay: t.oy, fx: 1, fy: 1, blocking: true, layer: 'static', glows: [] };
}

// 링 원점 칸 기준 발자리: back_x [0..5, 0..1], back_y [0..1, 1..5], front_x [4..5, 1..4], front_y [0..5, 4..5]
export function ringSprites() {
  const n = RING_N;
  return {
    ring_floor: ringFloor(),
    ring_back_x: side([['x', P0]], [[P0, P0, 'white'], [P1, P0, 'blue']], 0, 0, n, 1),
    ring_back_y: side([['y', P0]], [[P0, P1, 'red']], 0, 1, 1, n - 1),
    ring_front_x: side([['y', P1]], [], n - 1, 1, 1, n - 2),
    ring_front_y: side([['x', P1]], [[P1, P1, 'white']], 0, n - 1, n, 1),
    ring_steps_y: steps('y'),
    ring_steps_x: steps('x'),
    stool_red: cornerStool('red'),
    stool_blue: cornerStool('blue')
  };
}
// 링 칸 놓는 법(map3 쪽에서 씀): [키, 링 원점에서 칸 dx, dy]
export const RING_PARTS = [['ring_floor', 0, 0], ['ring_back_x', 0, 0], ['ring_back_y', 0, 1], ['ring_front_x', RING_N - 1, 1], ['ring_front_y', 0, RING_N - 1]];
