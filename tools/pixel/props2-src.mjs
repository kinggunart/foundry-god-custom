// 길드 소품 v2: 엔터 더 건전 분위기(어두운 석조 던전, 따뜻한 횃불 + 차가운 화면 빛) + 현대 장비(모니터·PC·서버랙·대형 화면).
// 원본 props-src.mjs는 고치지 않는다. 재질 램프만 어둡게 바꾸고, 바뀌는 소품은 여기서 다시 정의한다.
import { grid } from './px.mjs';
import { box, ramp, decal, scr } from './iso.mjs';
import { PROPS, MAT, SMALL, ITEMS, place, renderProp } from './props-src.mjs';

// ── 어두운 재질 램프 (빛: 왼쪽 위, 바깥선은 거의 검정) ──────────
Object.assign(MAT, {
  wood:   { hi: '#b07a4c', top: '#82563a', left: '#65412b', right: '#472d1e', edge: '#98663f', lip: '#734b31', lipR: '#523422' },
  woodDk: { hi: '#77503a', top: '#5a3b2a', left: '#452c1f', right: '#311f16', edge: '#66442f', lip: '#4f3324', lipR: '#382318' },
  cherry: { hi: '#b95a45', top: '#8c3f31', left: '#6d3026', right: '#4d211b', edge: '#a24c3b' },
  stone:  { hi: '#a3abbd', top: '#767f94', left: '#5c6478', right: '#424859', edge: '#8c95a9' },
  steel:  { hi: '#dfe6ef', top: '#a4b0c1', left: '#7d899d', right: '#566074', edge: '#c3cdd9' },
  gold:   { hi: '#ffe7a0', top: '#e0ad44', left: '#b8842a', right: '#8a5e1c', edge: '#f3cd6a' },
  red:    { hi: '#e8665a', top: '#b03a31', left: '#8c2b26', right: '#641c1a', edge: '#cf4a3e' },
  navy:   { hi: '#6f86b8', top: '#3d5288', left: '#2e3f6c', right: '#212d4e', edge: '#5670a6' },
  cream:  { hi: '#e2d6bf', top: '#bfb197', left: '#9d8f77', right: '#7a6e5a', edge: '#d0c3a9' },
  lilac:  { hi: '#6fa08c', top: '#3f6e60', left: '#305649', right: '#223e35', edge: '#558a76' }, // 소파: 보라 대신 짙은 초록 가죽
});
export const LINE2 = '#100c12';
export const DARK = { top: '#3b4052', left: '#2a2e3b', right: '#1d2029', hi: '#4c5268', edge: '#454b5f' }; // 장비 케이스
export { MAT, PROPS, renderProp };

const def = (key, fx, fy, h, draw) => { PROPS[key] = { fx, fy, h, draw, line: LINE2 }; };
const box4 = (cv, ox, oy, x0, x1, y0, y1, z0, z1, m, opt) => box(cv, ox, oy, { x0, x1, y0, y1, z0, z1 }, ramp(m, opt));

const EQ = { // 장비 팔레트
  o: '#100c12', k: '#1d2029', K: '#2a2e3b', m: '#3b4052', M: '#4c5268',
  c: '#7ff6ff', C: '#2fb8d0', g: '#8cff9c', G: '#2fae5a', y: '#ffd36a', Y: '#c98a1e', r: '#ff6a5a', R: '#a8322a',
  w: '#e8f2ff', W: '#ffffff', b: '#1a2a4a', B: '#24406e', n: '#33588e', p: '#ff8ab8', s: '#9aa6b8', S: '#566074'
};

// 모니터(뒷면이 보임: 화면은 앉은 길드원 쪽 −Y). 위 가장자리에 화면 빛이 새어 나온다.
function monitor(cv, ox, oy, x0, x1, y, z0, z1) {
  const xm = (x0 + x1) >> 1;
  box4(cv, ox, oy, xm - 1, xm + 1, y + 1, y + 3, z0 - 3, z0, DARK);                 // 목
  box4(cv, ox, oy, xm - 3, xm + 3, y - 1, y + 4, z0 - 4, z0 - 3, DARK);             // 받침
  box(cv, ox, oy, { x0, x1, y0: y, y1: y + 2, z0, z1 }, (f, a, c, { b }) => {
    if (f === 'top') return '#7ff6ff';
    if (f === 'left') {
      if (c === b.z1 - 1) return '#7ff6ff';                 // 새어 나오는 화면 빛
      if (a === b.x0) return '#2fb8d0';
      if (a === xm && c === ((b.z0 + b.z1) >> 1)) return '#4c5268'; // 로고 점
      return (a + c) % 7 === 0 ? '#31354a' : DARK.left;
    }
    return c === b.z1 - 1 ? '#2fb8d0' : DARK.right;
  });
}
// 키보드·마우스 (윗면 데칼)
const KEYB = ['KKKKKKKKKK', 'KsKsKsKsKK', 'KKsKsKsKsK', 'KsKKKKKKsK', 'KKKKKKKKKK'];
const MOUSE = ['KK', 'Ks', 'KK'];
// PC 본체(앞면 = +Y, 왼쪽 면이 보임)
function tower(cv, ox, oy, x0, x1, y0, y1, z1) {
  box(cv, ox, oy, { x0, x1, y0, y1, z0: 0, z1 }, (f, a, c, { b }) => {
    if (f === 'top') return a === b.x1 - 1 || c === b.y1 - 1 ? DARK.hi : DARK.top;
    if (f === 'left') {
      if (a === b.x1 - 1) return DARK.edge;
      if (c === z1 - 3 && a === b.x0 + 1) return '#8cff9c';           // 전원 불빛
      if (c === z1 - 3 && a === b.x0 + 3) return '#7ff6ff';
      if (c < z1 - 5 && c > 2 && c % 2 === 0 && a > b.x0 && a < b.x1 - 1) return '#1d2029'; // 통풍구
      return DARK.left;
    }
    return c % 4 === 1 ? '#262a35' : DARK.right;
  });
}

// ── 의뢰 책상 2×1: 자리마다 모니터 + 키보드, 왼쪽 끝에 PC 본체, 오른쪽 끝에 머그 ──
def('desk', 2, 1, 44, (cv, ox, oy) => {
  tower(cv, ox, oy, 1, 7, 3, 14, 14);
  box4(cv, ox, oy, 28, 31, 3, 14, 0, 14, MAT.woodDk);
  box4(cv, ox, oy, 0, 32, 1, 15, 14, 17, MAT.wood, { tex: (f, a, c) => (f === 'top' && (c === 5 || c === 10) && a % 11 !== 0 ? '#76503a' : null) });
  decal(cv, ox, oy, 'top', 17, 3, 2, KEYB, EQ);
  decal(cv, ox, oy, 'top', 17, 19, 2, KEYB, EQ);
  decal(cv, ox, oy, 'top', 17, 14, 3, MOUSE, EQ);
  decal(cv, ox, oy, 'top', 17, 30, 3, MOUSE, EQ);
  monitor(cv, ox, oy, 3, 14, 8, 21, 31);
  monitor(cv, ox, oy, 19, 30, 8, 21, 31);
  place(cv, ox, oy, 15, 12, 17, ITEMS.mug);
  place(cv, ox, oy, 30, 12, 17, ['.oo.', 'oggo', 'oGGo', '.oo.'], { ...SMALL, g: '#8cff9c', G: '#2fae5a' }); // 작은 화분 대신 에너지 캔
});

// ── 서버랙 1×1 (앞면 = +Y) ─────────────────────────────
const RACK = (() => {
  const rows = [];
  for (let j = 0; j < 56; j++) {
    const u = j % 7;
    if (u === 0) { rows.push('mmmmmmmmmmmm'); continue; }
    if (u === 6) { rows.push('kkkkkkkkkkkk'); continue; }
    const led = (i) => {
      const t = (j * 5 + i * 3) % 11;
      return t === 0 ? 'g' : t === 4 ? 'c' : t === 7 ? 'y' : 'K';
    };
    if (u === 2 || u === 4) rows.push('K' + [0, 1, 2].map(led).join('') + 'KkkkkkkK');
    else rows.push('KkkkkkkkkkkK'.replace(/k/g, (m, i) => (i % 2 ? 'k' : 'K')));
  }
  return rows;
})();
def('serverRack', 1, 1, 76, (cv, ox, oy) => {
  box(cv, ox, oy, { x0: 1, x1: 15, y0: 2, y1: 14, z0: 0, z1: 64 }, (f, a, c, { b }) => {
    if (f === 'top') return a === b.x1 - 1 || c === b.y1 - 1 ? DARK.hi : DARK.top;
    if (f === 'left') return a === b.x1 - 1 ? DARK.edge : DARK.left;
    return c % 3 === 0 ? '#262a35' : DARK.right;
  });
  decal(cv, ox, oy, 'left', 14, 2, 4, RACK, EQ);
});

// ── 대형 화면 게시판 2×1 (의뢰 칸반) ─────────────────────
const KANBAN = [
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BccccccBBBBggggggBBBByyyyyyB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BwwwwwwBBBBwwwwwwBBBBwwwwwwB',
  'BwsssswBBBBwsssswBBBBwssswwB',
  'BwwwwwwBBBBwwwwwwBBBBwwwwwwB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BwwwwwwBBBBwwwwwwBBBBwwwwwwB',
  'BwssswwBBBBwsssswBBBBwsssswB',
  'BwwwwwwBBBBwwwwwwBBBBwwwwwwB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BwwwwwwBBBBBBBBBBBBBBwwwwwwB',
  'BwsssswBBBBBBBBBBBBBBwsssswB',
  'BwwwwwwBBBBBBBBBBBBBBwwwwwwB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BnnnnnnnnnnnnnnnnnnnnnnnnnnB',
  'BngggggggggggggggnnnnnnnnnnB',
  'BnnnnnnnnnnnnnnnnnnnnnnnnnnB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBB'
];
def('board', 2, 1, 56, (cv, ox, oy) => {
  box4(cv, ox, oy, 4, 6, 6, 9, 0, 16, DARK);
  box4(cv, ox, oy, 26, 28, 6, 9, 0, 16, DARK);
  box4(cv, ox, oy, 0, 32, 5, 9, 16, 42, DARK);
  decal(cv, ox, oy, 'left', 9, 2, 19, KANBAN, EQ);
  decal(cv, ox, oy, 'left', 9, 1, 41, ['c'.repeat(30)], EQ);
});

// ── 접수대 2×1: 카운터 + 모니터 2대 ───────────────────────
def('reception', 2, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 3, 14, 0, 18, MAT.woodDk, { tex: (f, a, c) => (f === 'left' && (c === 3 || c === 14) ? MAT.gold.left : f === 'left' && c === 9 && a > 2 && a < 30 ? '#2fb8d0' : null) });
  box4(cv, ox, oy, 0, 32, 2, 15, 18, 21, MAT.wood);
  decal(cv, ox, oy, 'top', 21, 3, 3, KEYB, EQ);
  decal(cv, ox, oy, 'top', 21, 19, 3, KEYB, EQ);
  monitor(cv, ox, oy, 4, 13, 9, 24, 32);
  monitor(cv, ox, oy, 20, 29, 9, 24, 32);
  place(cv, ox, oy, 16, 12, 21, ITEMS.book);
});

// ── 길드장 책상 2×1: 넓은 모니터 + 노트북 ───────────────────
def('bossDesk', 2, 1, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 31, 2, 14, 0, 16, MAT.woodDk, { tex: (f, a, c) => (f === 'left' && (c === 2 || c === 13) ? MAT.gold.left : f === 'left' && a % 10 === 5 && c > 3 && c < 12 ? MAT.woodDk.right : null) });
  box4(cv, ox, oy, 0, 32, 1, 15, 16, 19, MAT.wood);
  decal(cv, ox, oy, 'top', 19, 4, 2, KEYB, EQ);
  monitor(cv, ox, oy, 2, 17, 8, 23, 33);
  // 노트북: 열린 화면이 오른쪽(+X)을 봄
  box(cv, ox, oy, { x0: 20, x1: 29, y0: 4, y1: 12, z0: 19, z1: 20 }, () => DARK.top);
  box(cv, ox, oy, { x0: 20, x1: 21, y0: 4, y1: 12, z0: 20, z1: 27 }, (f, a, c, { b }) => (f === 'right' ? (c === 26 || a === 4 || a === 11 ? '#2a2e3b' : (c + a) % 3 === 0 ? '#7ff6ff' : '#24406e') : DARK.left));
  place(cv, ox, oy, 28, 12, 19, ITEMS.mug);
});

// ── 자판기 1×1 (앞면 = +X, 오른쪽 면) ────────────────────
def('vending', 1, 1, 70, (cv, ox, oy) => {
  box(cv, ox, oy, { x0: 2, x1: 14, y0: 1, y1: 15, z0: 0, z1: 54 }, (f, a, c, { b }) => {
    if (f === 'top') return '#c4473a';
    if (f === 'left') return c === 53 ? '#e8665a' : '#8c2b26';
    // 앞면: 유리 진열칸 + 버튼 + 꺼내는 곳
    if (c >= 50 || c <= 1) return '#641c1a';
    if (c > 24 && a > 2 && a < 10) {
      const shelf = (c - 25) % 7;
      if (shelf === 0) return '#3b4052';
      const can = ['#ffd36a', '#7ff6ff', '#8cff9c', '#ff8ab8'][((a >> 1) + ((c - 25) / 7 | 0)) % 4];
      return a % 2 === 0 && shelf > 1 && shelf < 6 ? can : '#1a2a4a';
    }
    if (c > 24 && a >= 11 && a < 14) return (c % 4 === 0) ? '#ffd36a' : '#2a2e3b';
    if (c > 5 && c < 11 && a > 3 && a < 11) return '#100c12';
    return '#b03a31';
  });
});

// ── 벽걸이 큰 화면 (작전실) 은 board를 같이 쓴다 ──
// 모든 기존 소품 외곽선을 어둡게 통일
for (const k of Object.keys(PROPS)) PROPS[k].line = LINE2;
