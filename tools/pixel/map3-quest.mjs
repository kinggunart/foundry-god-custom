// 로비 의뢰 게시판(2×1, 손으로 찍은 1배 도트). 판은 X축과 나란한 평면(앞면 = +Y면, 2:1 기울기) → 정면을 보는 간판이 아니다.
// 구성: 짙은 나무 기둥 둘 + 테두리 두른 코르크 판 + 지붕 갓 + 놋쇠 이름판('의뢰' 글자) + 아래 선반(빈 쪽지 묶음·잉크병·깃펜).
// 쪽지(의뢰서)는 그림에 넣지 않는다: 열린 의뢰 수만큼 public/guild/quest.js가 같은 면 좌표(NOTE_SLOTS)에 그때그때 찍는다.
// 같은 규칙: 1배 픽셀, 재질 색을 어둡게 한 외곽선, 면마다 2~3단 명암. 보라 없음.
// 앵커 [ax, ay] = 원점 칸(발자국 왼쪽 위 칸) 마름모 위 꼭짓점이 놓이는 PNG 픽셀.
import { Canvas } from './px.mjs';
import { box, ramp, outline, trim } from './iso.mjs';

const LINE = '#2b180e';
const WOOD = { top: '#7a5034', hi: '#8e6040', left: '#5a3a24', right: '#3e2818', lip: '#6e4a30', lipR: '#4a3020', edge: '#6a4630' };
const STONE = { top: '#7c8396', hi: '#9aa1b4', left: '#5a6176', right: '#40465a' };
const BRASS = { lo: '#8e621e', mid: '#c9932b', hi: '#e8b84e', top: '#f6d27a' };
const CORK = ['#b98a58', '#ad7e4e', '#c4966a', '#946a40'];
const INK = '#3a2414';
export const BOARD = { y0: 8, y1: 10, x0: 2, x1: 30, z0: 18, z1: 46 }; // 판(앞면 평면 Y = y1)
const hsh = (a, b) => { let h = (a * 73856093) ^ (b * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

// '의뢰' 7줄 글자(텍셀 1개 = 가로 2px × 세로 1px)
const GLYPH = [
  ['.##..#', '#..#.#', '.##..#', '.....#', '####.#', '.....#', '.....#'],
  ['###..#', '..#..#', '###..#', '#....#', '###..#', '.#...#', '####.#']
];
// 쪽지 자리: 판 앞면(Y = BOARD.y1)의 텍셀 좌표. x0 = 왼쪽 열, zt = 맨 윗줄(핀 줄) 높이. 쪽지 = 6텍셀 × 9줄
export const NOTE_SLOTS = [
  { x0: 5, zt: 43 }, { x0: 13, zt: 42 }, { x0: 21, zt: 43 },
  { x0: 5, zt: 31 }, { x0: 13, zt: 32 }, { x0: 21, zt: 31 }
];

function questBoard() {
  const cv = new Canvas(104, 112), ox = 36, oy = 66;
  const B = BOARD;
  // 받침돌 + 기둥 둘(판보다 위로 조금 솟음)
  for (const x of [3, 27]) {
    box(cv, ox, oy, { x0: x - 1, x1: x + 3, y0: B.y0 - 1, y1: B.y1 + 1, z0: 0, z1: 3 }, ramp(STONE, { lip: false }));
    box(cv, ox, oy, { x0: x, x1: x + 2, y0: B.y0, y1: B.y1, z0: 3, z1: 50 }, ramp(WOOD, { lip: false, tex: (f, a, c) => (f === 'left' && c % 9 === 4 ? '#4e3220' : null) }));
  }
  // 판: 앞면 = 테두리(나무 2텍셀) + 안쪽 코르크(얼룩) + 테두리 아래 그늘 한 줄
  const face = (f, a, c) => {
    if (f !== 'left') return null;
    const fr = a < B.x0 + 2 || a >= B.x1 - 2 || c < B.z0 + 2 || c >= B.z1 - 2;
    if (fr) {
      if ((a === B.x0 || a === B.x1 - 1) && (c === B.z0 || c === B.z1 - 1)) return BRASS.hi; // 모서리 놋쇠 징
      if (c === B.z1 - 1) return WOOD.lip;
      if (c === B.z0) return '#3e2818';
      return (a + c) % 11 === 0 ? '#4e3220' : WOOD.left;
    }
    if (c === B.z1 - 3) return CORK[3]; // 위 테두리 그늘
    if (a === B.x0 + 2) return CORK[1];
    const h = hsh(a, c) % 13;
    return h === 0 ? CORK[1] : h === 1 ? CORK[2] : h === 2 && c % 2 ? CORK[3] : CORK[0];
  };
  box(cv, ox, oy, B, ramp(WOOD, { tex: face }));
  // 지붕 갓(짙은 나무 + 앞 끝 놋쇠 줄)
  box(cv, ox, oy, { x0: B.x0 - 1, x1: B.x1 + 1, y0: B.y0 - 1.5, y1: B.y1 + 1.5, z0: B.z1, z1: B.z1 + 3 }, ramp(WOOD, {
    tex: (f, a, c) => (f === 'left' && c === B.z1 ? BRASS.mid : f === 'top' && (a + c) % 4 === 0 ? '#6a4630' : null) }));
  // 놋쇠 이름판 '의뢰'
  const P = { x0: 8, x1: 25, y0: B.y0 + 0.5, y1: B.y1 - 0.5, z0: B.z1 + 3, z1: B.z1 + 12 };
  const plate = (f, a, c) => {
    if (f === 'top') return BRASS.top;
    if (f === 'right') return BRASS.lo;
    if (c === P.z0 || c === P.z1 - 1 || a === P.x0 || a === P.x1 - 1) return c === P.z1 - 1 ? BRASS.top : BRASS.lo;
    const row = P.z1 - 2 - c; // 0 = 맨 윗줄
    const gi = a < 16 ? 0 : 1, col = gi ? a - 17 : a - 10; // 글자 열 10~15 · 17~22
    if (row >= 0 && row < 7 && col >= 0 && col < 6 && GLYPH[gi][row][col] === '#') return INK;
    return row === -1 ? BRASS.top : BRASS.hi;
  };
  box(cv, ox, oy, P, plate);
  // 선반 + 빈 쪽지 묶음 + 잉크병 + 깃펜
  box(cv, ox, oy, { x0: B.x0 + 2, x1: B.x1 - 2, y0: B.y1, y1: B.y1 + 2.5, z0: B.z0 - 2, z1: B.z0 }, ramp(WOOD));
  box(cv, ox, oy, { x0: 6, x1: 10, y0: B.y1 + 0.5, y1: B.y1 + 2, z0: B.z0, z1: B.z0 + 2 }, (f) => (f === 'top' ? '#f9f4e6' : f === 'left' ? '#e6d9b8' : '#cdbf9c'));
  box(cv, ox, oy, { x0: 22, x1: 24, y0: B.y1 + 0.5, y1: B.y1 + 2, z0: B.z0, z1: B.z0 + 3 }, (f) => (f === 'top' ? '#3a4a5e' : f === 'left' ? '#26303e' : '#1a2230'));
  box(cv, ox, oy, { x0: 23, x1: 24, y0: B.y1 + 1, y1: B.y1 + 1.5, z0: B.z0 + 3, z1: B.z0 + 8 }, (f) => (f === 'right' ? '#dfe4e2' : '#ffffff'));
  outline(cv, LINE);
  const t = trim(cv, ox, oy);
  return { cv: t.cv, ax: t.ox, ay: t.oy };
}

export function questSprites() {
  const b = questBoard();
  return { board: { cv: b.cv, ax: b.ax, ay: b.ay, fx: 2, fy: 1, blocking: true, layer: 'static', glows: [] } };
}
