// 양호실(수면실 자리) 소품(손으로 찍은 1배 도트): 약장·간호 책상(의자 포함)·병상 칸막이 커튼. 벽 붉은 십자 표지는 map3-props.mjs WALL_DEC.redCross.
// 같은 규칙: 1배 픽셀, 1px 짙은 외곽선, 면마다 2~3단 명암(윗면 밝게·왼쪽 중간·오른쪽 어둡게). 보라 없음.
// 앵커 [ax, ay] = 원점 칸 마름모의 위 꼭짓점이 놓이는 PNG 픽셀. 카메라는 +X·+Y 면을 보므로 벽에 붙는 것은 왼쪽 벽(−X)에 둔다.
import { Canvas } from './px.mjs';
import { box, ramp, outline } from './iso.mjs';

const LINE = '#262a30';
const WHITE = { top: '#f4f6f4', hi: '#ffffff', left: '#dfe4e2', right: '#c3cac8', lip: '#e9eeec', lipR: '#b6bebc', edge: '#f8faf8' };
const STEEL = { top: '#a9b1b8', hi: '#c6ccd2', left: '#8a939b', right: '#6d767e' };
const WOOD = { top: '#c99a66', hi: '#dcb07c', left: '#a87a4c', right: '#86603a', lip: '#b8885a', lipR: '#7a5532', edge: '#d0a470' };
const CUR = { top: '#d9efe9', hi: '#eefaf6', left: '#bfe0d8', right: '#9fcac0' };

// ── 약장(1×1, 왼쪽 벽에 붙음, 앞면 = +X): 흰 장 + 유리문 둘(약병) + 위 붉은 십자 + 아래 서랍 ──
function medCabinet() {
  const cv = new Canvas(64, 50), ox = 32, oy = 25;
  const B = { x0: 1, x1: 8, y0: 2, y1: 14, z0: 0, z1: 26 };
  const BOTTLE = ['#d65a48', '#f0c64a', '#5a9ad0', '#7cc2a0', '#f4f6f4'];
  const tex = (face, a, c) => {
    if (face !== 'right') return null;
    const y = a, z = c; // 앞면 좌표: y 2..13, z 0..25
    if (z >= 23 || z <= 0) return null;
    if (z >= 19 && z <= 21 && y >= 6 && y <= 9) return (y === 7 || y === 8 || z === 20) ? '#d23c30' : null; // 십자 가로·세로
    if (z === 22 && (y === 7 || y === 8)) return '#d23c30';
    if (z === 18 && (y === 7 || y === 8)) return '#d23c30';
    if (z >= 2 && z <= 5) return y === 7 || y === 8 ? '#8a939b' : (z === 4 && (y === 4 || y === 11) ? '#6d767e' : '#e4e9e7'); // 서랍 + 손잡이
    if (z === 6 || z === 17) return '#c3cac8';
    if (z >= 7 && z <= 16) { // 유리문 둘
      if (y === 2 || y === 13 || y === 7 || y === 8) return '#c3cac8';
      if (z === 11) return '#9fb4b8'; // 선반
      const shelf = z < 11 ? 0 : 1, k = (y * 3 + shelf * 5) % 7;
      if ((z === 8 || z === 12) && k < 5 && y % 2 === 1) return BOTTLE[(y + shelf * 2) % BOTTLE.length];
      if ((z === 9 || z === 13) && k < 5 && y % 2 === 1) return BOTTLE[(y + shelf * 2) % BOTTLE.length];
      return (y + z) % 5 === 0 ? '#d6eef0' : '#a9ccd2';
    }
    return null;
  };
  box(cv, ox, oy, B, ramp(WHITE, { tex }));
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}

// ── 간호 책상(1×1): 나무 상판 + 흰 서랍장 + 클립보드·약 쟁반 + 둥근 의자(앞) ──
function nurseDesk() {
  const cv = new Canvas(68, 50), ox = 32, oy = 16;
  box(cv, ox, oy, { x0: 2, x1: 7, y0: 2, y1: 13, z0: 0, z1: 13 }, ramp(WHITE, { tex: (f, a, c) => (f === 'right' && (c === 9 || c === 4) ? '#c3cac8' : f === 'right' && c === 7 && a > 5 && a < 9 ? '#8a939b' : null) }));
  box(cv, ox, oy, { x0: 11, x1: 12, y0: 3, y1: 4, z0: 0, z1: 13 }, ramp(STEEL, { lip: false }));
  box(cv, ox, oy, { x0: 11, x1: 12, y0: 11, y1: 12, z0: 0, z1: 13 }, ramp(STEEL, { lip: false }));
  box(cv, ox, oy, { x0: 1, x1: 13, y0: 1, y1: 14, z0: 13, z1: 15 }, ramp(WOOD));
  box(cv, ox, oy, { x0: 4, x1: 9, y0: 3, y1: 7, z0: 15, z1: 16 }, (f) => (f === 'top' ? '#f8faf8' : '#9a7a52')); // 클립보드 종이
  box(cv, ox, oy, { x0: 6, x1: 7, y0: 4, y1: 5, z0: 16, z1: 17 }, () => '#8a939b'); // 집게
  box(cv, ox, oy, { x0: 5, x1: 10, y0: 9, y1: 12, z0: 15, z1: 16 }, (f) => (f === 'top' ? '#dfe4e2' : '#a9b1b8')); // 쟁반
  box(cv, ox, oy, { x0: 6, x1: 7, y0: 10, y1: 11, z0: 16, z1: 18 }, () => '#d65a48'); // 약병
  box(cv, ox, oy, { x0: 8, x1: 9, y0: 10, y1: 11, z0: 16, z1: 17 }, () => '#5a9ad0');
  // 둥근 의자(+X 쪽)
  box(cv, ox, oy, { x0: 14.5, x1: 15.5, y0: 7, y1: 8, z0: 0, z1: 7 }, ramp(STEEL, { lip: false }));
  box(cv, ox, oy, { x0: 13, x1: 17, y0: 5.5, y1: 9.5, z0: 7, z1: 9 }, ramp({ top: '#5a9ad0', hi: '#7ab4e2', left: '#3a6f9e', right: '#2c5a82' }));
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}

// ── 병상 칸막이 커튼(1×1, Y 방향 판): 쇠 받침 둘 + 위 막대 + 주름진 연청록 천 ──
function curtainY() {
  const cv = new Canvas(64, 56), ox = 32, oy = 27;
  for (const y of [1, 14]) {
    box(cv, ox, oy, { x0: 7, x1: 8, y0: y, y1: y + 1, z0: 0, z1: 32 }, ramp(STEEL, { lip: false }));
    box(cv, ox, oy, { x0: 5, x1: 10, y0: y - 0.5, y1: y + 1.5, z0: 0, z1: 1 }, ramp(STEEL, { lip: false }));
  }
  box(cv, ox, oy, { x0: 7, x1: 8, y0: 1, y1: 15, z0: 31, z1: 32 }, ramp(STEEL, { lip: false }));
  const pleat = (f, a, c) => {
    if (f === 'right') return c >= 29 ? '#9fcac0' : a % 3 === 0 ? '#9fcac0' : a % 3 === 1 ? '#c6e6de' : '#b2d8cf';
    return null;
  };
  box(cv, ox, oy, { x0: 7, x1: 8, y0: 1.5, y1: 14.5, z0: 4, z1: 30 }, ramp(CUR, { tex: pleat, lip: false }));
  outline(cv, LINE);
  return { cv, ax: ox, ay: oy };
}

const S = (o, blocking = true) => ({ cv: o.cv, ax: o.ax, ay: o.ay, fx: 1, fy: 1, blocking, layer: 'static', glows: [] });
export function infirmarySprites() {
  return { med_cabinet: S(medCabinet()), nurse_desk: S(nurseDesk()), curtain_y: S(curtainY()) };
}
