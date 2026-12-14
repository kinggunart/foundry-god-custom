// 길드 소품 도트 원본. 상자형 몸체는 iso.box(2:1 정확한 면)로, 위에 올리는 작은 물건은 손으로 찍은 그리드로.
import { Canvas, grid, hex } from './px.mjs';
import { box, ramp, outline, decal, propCanvas, trim, scr, T } from './iso.mjs';

// ── 재질 램프 (빛: 왼쪽 위) ─────────────────────────────
export const MAT = {
  wood: { hi: '#f3c78f', top: '#d89f62', left: '#b87c46', right: '#8c5832', edge: '#e2ad72', lip: '#c88b52', lipR: '#9a6338' },
  woodDk: { hi: '#c98a55', top: '#a8683c', left: '#87502c', right: '#653a20', edge: '#b4764a', lip: '#94592f', lipR: '#6e4024' },
  cherry: { hi: '#e88a6a', top: '#c4604a', left: '#9e4636', right: '#783226', edge: '#d47458' },
  stone: { hi: '#f4ead2', top: '#ddcfae', left: '#c2b28c', right: '#9c8a68', edge: '#ebdfc0' },
  steel: { hi: '#f4f8fb', top: '#cdd7e0', left: '#a6b3c0', right: '#76849a', edge: '#e2e9ef' },
  gold: { hi: '#fff0a8', top: '#f2c14e', left: '#d39a2e', right: '#a8701e', edge: '#ffe07a' },
  red: { hi: '#ff9a88', top: '#d9483b', left: '#b2362e', right: '#862722', edge: '#ef6a58' },
  navy: { hi: '#8aa6d8', top: '#4d6aa8', left: '#3a5288', right: '#2a3c66', edge: '#6a88c4' },
  cream: { hi: '#fffaf0', top: '#f6ead2', left: '#e2d2b0', right: '#c4b08a', edge: '#fff3dc' },
  teal: { hi: '#c8fff4', top: '#7ad8d0', left: '#4fb2b0', right: '#358a90', edge: '#a8efe6' },
  lilac: { hi: '#f3d8ff', top: '#c9a0e6', left: '#a87cc8', right: '#7e58a0', edge: '#e0bff6' },
  green: { hi: '#b8f0a0', top: '#6cc058', left: '#4e9a42', right: '#357030', edge: '#94dc7c' }
};
export const LINE = { wood: '#3a2216', stone: '#4a3e30', steel: '#2a3444', dark: '#2a1a22' };

// 작은 물건 팔레트
export const SMALL = {
  o: '#2a1a22', p: '#fbf3df', q: '#ddcca6', x: '#b77a45', y: '#7a4a2a', g: '#bff6ff', G: '#5ac0ee', H: '#ffffff',
  b: '#3f6fb0', B: '#2a4a80', r: '#d9483b', R: '#8e2a2a', n: '#6cc058', N: '#357030', k: '#f2c14e', K: '#a8701e',
  w: '#f4f0dc', s: '#a9b7c4', S: '#66748a', c: '#9a6ad0', C: '#5e3a8a', l: '#e8d27a'
};
export const ITEMS = {
  orb: ['..oooo..', '.oHgggo.', 'oHggggGo', 'ogggggGo', 'oggggGGo', '.oGGGGo.', '..oooo..', '.okkkKo.', 'okkkkKKo', '.oooooo.'],
  papers: ['.oooooo', 'oppppqo', 'opqqppo', 'oppppqo', 'oooooo.'],
  book: ['oooooo', 'orrrRo', 'oppppo', 'oooooo'],
  quill: ['....o', '...ow', '..ow.', '.oo..', 'oxo..', 'oo...'],
  mug: ['.ooo.', 'opppo', 'oqqqoo', 'oqqqo.', '.ooo.'],
  bottle: ['.oo.', '.on.', 'onno', 'onNo', 'onNo', 'oooo'],
  bottleR: ['.oo.', '.or.', 'orro', 'orRo', 'orRo', 'oooo'],
  bottleB: ['.oo.', '.ob.', 'obbo', 'obBo', 'obBo', 'oooo'],
  candle: ['.k.', '.l.', 'opo', 'opo', 'ooo'],
  scrollR: ['oooooooo', 'oppppqqo', 'oooooooo'],
  plantTop: ['...oo.oo...', '..onnonnno.', '.onnNnnNnno', 'onNnnnnnNno', 'onnnNnnNnno', '.oNnnnnnNo.', '..oNNNNNo..', '...ooooo...'],
  gem: ['.oo.', 'oHgo', 'ogGo', '.oo.']
};

// 화면 좌표(월드 X,Y,Z)에 작은 물건 놓기: 물건 아랫변 가운데가 그 점에 닿는다
export function place(cv, ox, oy, X, Y, Z, rows, pal = SMALL) {
  const g = grid(rows, pal);
  const [sx, sy] = scr(X, Y, Z);
  cv.blit(g, Math.round(ox + sx - g.w / 2), Math.round(oy + sy - g.h + 1));
}

// ── 소품 정의 ─────────────────────────────────────────
// 각 소품: fx, fy(타일), h(픽셀 높이), draw(cv, ox, oy). 결과는 trim 된 캔버스 + 원점.
export const PROPS = {};
const def = (key, fx, fy, h, draw, line = LINE.wood) => { PROPS[key] = { fx, fy, h, draw, line }; };

// 의뢰 책상 2×1 (수정구 단말 + 서류 + 책)
def('desk', 2, 1, 40, (cv, ox, oy) => {
  const W = ramp(MAT.wood), D = ramp(MAT.woodDk);
  box(cv, ox, oy, { x0: 2, x1: 11, y0: 3, y1: 14, z0: 0, z1: 15 }, ramp(MAT.woodDk, { tex: (f, a, c, b) => (f === 'left' && (c === 5 || c === 10) && a > b.x0 && a < b.x1 - 1 ? MAT.woodDk.right : f === 'left' && c > 6 && c < 9 && a === 6 ? '#f2c14e' : null) }));
  box(cv, ox, oy, { x0: 27, x1: 30, y0: 3, y1: 14, z0: 0, z1: 15 }, D);
  box(cv, ox, oy, { x0: 0, x1: 32, y0: 1, y1: 15, z0: 15, z1: 18 }, ramp(MAT.wood, { tex: (f, a, c) => (f === 'top' && (c === 5 || c === 10) && a % 11 !== 0 ? '#c99256' : null) }));
  place(cv, ox, oy, 22, 6, 18, ITEMS.orb);
  place(cv, ox, oy, 8, 9, 18, ITEMS.papers);
  place(cv, ox, oy, 13, 11, 18, ITEMS.quill);
  place(cv, ox, oy, 4, 6, 18, ITEMS.book);
});

// 의자 (등받이가 뒤쪽 = 화면 위쪽). 앉은 캐릭터는 이 칸에 그려진다.
def('chair', 1, 1, 30, (cv, ox, oy) => {
  const R = ramp(MAT.red), D = ramp(MAT.woodDk);
  box(cv, ox, oy, { x0: 4, x1: 6, y0: 4, y1: 6, z0: 0, z1: 9 }, D);
  box(cv, ox, oy, { x0: 10, x1: 12, y0: 10, y1: 12, z0: 0, z1: 9 }, D);
  box(cv, ox, oy, { x0: 10, x1: 12, y0: 4, y1: 6, z0: 0, z1: 9 }, D);
  box(cv, ox, oy, { x0: 4, x1: 6, y0: 10, y1: 12, z0: 0, z1: 9 }, D);
  box(cv, ox, oy, { x0: 3, x1: 13, y0: 3, y1: 13, z0: 9, z1: 12 }, R);
  box(cv, ox, oy, { x0: 3, x1: 13, y0: 2, y1: 4, z0: 12, z1: 26 }, ramp(MAT.woodDk, { tex: (f, a, c) => (f === 'left' && c > 14 && c < 24 && a > 4 && a < 11 ? MAT.red.left : null) }));
});

export function renderProp(key) {
  const p = PROPS[key];
  const { cv, ox, oy } = propCanvas(p.fx, p.fy, p.h);
  p.draw(cv, ox, oy);
  outline(cv, p.line);
  return trim(cv, ox, oy);
}

// ── 나머지 소품 ─────────────────────────────────────────
const box4 = (cv, ox, oy, x0, x1, y0, y1, z0, z1, m, opt) => box(cv, ox, oy, { x0, x1, y0, y1, z0, z1 }, ramp(m, opt));

// 책장 2×1 (벽에 붙음, 앞면 = +Y)
def('bookshelf', 2, 1, 70, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 4, 14, 0, 60, MAT.woodDk);
  // 칸마다 책: 왼쪽 면(Y=14)에 데칼
  const shelves = [6, 20, 34, 48];
  const pal = { a: '#d9483b', A: '#8e2a2a', b: '#3f6fb0', B: '#2a4a80', c: '#6cc058', C: '#357030', d: '#f2c14e', D: '#a8701e', e: '#c9a0e6', E: '#7e58a0', s: '#4e2e1a', t: '#87502c' };
  const colors = ['a', 'b', 'c', 'd', 'e', 'b', 'a', 'd', 'c', 'e'];
  shelves.forEach((z, si) => {
    const rows = [];
    for (let j = 0; j < 11; j++) {
      let r = '';
      for (let i = 0; i < 30; i++) {
        const book = Math.floor((i + si * 3) / 3);
        const k = colors[(book + si) % colors.length];
        const tall = 7 + ((book * 7 + si) % 4);
        const lean = (book * 5 + si) % 9 === 0;
        if (j >= 11 - tall && !(lean && j < 11 - tall + 2)) r += (i + si * 3) % 3 === 2 ? k.toUpperCase() : k;
        else r += 's';
      }
      rows.push(r);
    }
    decal(cv, ox, oy, 'left', 14, 1, z, rows, pal);
    decal(cv, ox, oy, 'left', 14, 1, z - 1, ['t'.repeat(30)], pal);
  });
});

// 의뢰 게시판 (세워 둔 판) 2×1
def('board', 2, 1, 56, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 4, 6, 9, 0, 40, MAT.woodDk);
  box4(cv, ox, oy, 28, 30, 6, 9, 0, 40, MAT.woodDk);
  box4(cv, ox, oy, 0, 32, 6, 9, 14, 46, MAT.wood);
  const pal = { c: '#b88a5a', p: '#fbf3df', q: '#ddcca6', r: '#d9483b', b: '#3f6fb0', k: '#f2c14e', o: '#2a1a22' };
  const rows = [
    'cccccccccccccccccccccccccccc',
    'cppppppcccpppppcccppppppcccc',
    'cpqqqqpcccpqqqpcccpqqqqpcccc',
    'cppppppcccpppppcccpqqqqpcccc',
    'cpqqqrpcccpqqqpcccppppppcccc',
    'cppppppcccpppppcccpqqqkpcccc',
    'cccccccccccccccccccppppppccc',
    'ccccpppppppcccbpppppcccccccc',
    'ccccpqqqqqpcccbpqqqpcccccccc',
    'ccccpppppppcccbpppppcccccccc',
    'ccccpqqqqkpcccbpqqqpcccccccc',
    'ccccpppppppcccbpppppcccccccc',
    'cccccccccccccccccccccccccccc'
  ];
  decal(cv, ox, oy, 'left', 9, 2, 17, rows, pal);
}, LINE.wood);

// 지도 탁자 2×2
def('mapTable', 2, 2, 30, (cv, ox, oy) => {
  for (const [x, y] of [[3, 3], [27, 3], [3, 27], [27, 27]]) box4(cv, ox, oy, x, x + 3, y, y + 3, 0, 14, MAT.woodDk);
  box4(cv, ox, oy, 1, 31, 1, 31, 14, 17, MAT.wood);
  const pal = { p: '#f3e2b4', q: '#dcc48c', b: '#5aa0d8', g: '#6cc058', r: '#d9483b', k: '#a8701e', w: '#7fb8e8' };
  const rows = [];
  for (let j = 0; j < 22; j++) {
    let r = '';
    for (let i = 0; i < 22; i++) {
      const edge = i === 0 || j === 0 || i === 21 || j === 21;
      const land = ((i - 8) ** 2 / 40 + (j - 9) ** 2 / 30) < 1 || ((i - 15) ** 2 / 18 + (j - 15) ** 2 / 14) < 1;
      const road = land && (i + j) % 7 === 0;
      r += edge ? 'q' : (i === 14 && j === 12) ? 'r' : road ? 'k' : land ? 'g' : (i + 2 * j) % 9 === 0 ? 'w' : 'b';
    }
    rows.push(r);
  }
  decal(cv, ox, oy, 'top', 17, 5, 5, rows, pal);
  place(cv, ox, oy, 26, 8, 17, ITEMS.candle);
});

// 바 카운터 1×4 (Y 방향으로 김), 앞면 = +X(오른쪽 아래)
def('bar', 1, 4, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 13, 0, 64, 0, 18, MAT.cherry, { tex: (f, a, c, b) => (f === 'right' && (c === 4 || c === 13) ? MAT.cherry.left : f === 'right' && a % 16 === 0 && c < 13 && c > 4 ? MAT.cherry.left : null) });
  box4(cv, ox, oy, 0, 16, 0, 64, 18, 21, MAT.wood);
  place(cv, ox, oy, 7, 12, 21, ITEMS.mug);
  place(cv, ox, oy, 7, 34, 21, ITEMS.bottleR);
  place(cv, ox, oy, 8, 50, 21, ITEMS.mug);
});
// 술병 선반 1×4 (벽 X=0에 붙음, 앞면 = +X)
def('bottleShelf', 1, 4, 72, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 6, 0, 64, 0, 30, MAT.woodDk);
  box4(cv, ox, oy, 0, 6, 0, 64, 44, 47, MAT.wood);
  box4(cv, ox, oy, 0, 6, 0, 64, 60, 63, MAT.wood);
  const bottles = [ITEMS.bottle, ITEMS.bottleR, ITEMS.bottleB];
  for (let i = 0; i < 9; i++) place(cv, ox, oy, 3, 4 + i * 7, 47, bottles[i % 3]);
  for (let i = 0; i < 8; i++) place(cv, ox, oy, 3, 8 + i * 7, 63, bottles[(i + 1) % 3]);
  place(cv, ox, oy, 3, 20, 30, ITEMS.mug); place(cv, ox, oy, 3, 44, 30, ITEMS.mug);
});
// 바 의자
def('stool', 1, 1, 20, (cv, ox, oy) => {
  box4(cv, ox, oy, 7, 9, 7, 9, 0, 10, MAT.woodDk);
  box4(cv, ox, oy, 4, 12, 4, 12, 10, 13, MAT.red);
});
// 둥근(팔각) 탁자 1×1
def('roundTable', 1, 1, 24, (cv, ox, oy) => {
  box4(cv, ox, oy, 7, 9, 7, 9, 0, 13, MAT.woodDk);
  box4(cv, ox, oy, 4, 12, 4, 12, 0, 2, MAT.woodDk);
  for (const [x0, x1, y0, y1] of [[2, 14, 4, 12], [4, 12, 2, 14], [3, 13, 3, 13]]) box4(cv, ox, oy, x0, x1, y0, y1, 13, 15, MAT.wood);
  place(cv, ox, oy, 6, 8, 15, ITEMS.mug); place(cv, ox, oy, 10, 9, 15, ITEMS.bottle);
});
// 나무통 1×1
def('barrel', 1, 1, 26, (cv, ox, oy) => {
  for (const [x0, x1, y0, y1] of [[3, 13, 5, 11], [5, 11, 3, 13], [4, 12, 4, 12]]) box4(cv, ox, oy, x0, x1, y0, y1, 0, 18, MAT.wood, { tex: (f, a, c) => (f !== 'top' && (c === 3 || c === 14) ? '#6c7a8e' : null) });
});
// 화분 1×1
def('plant', 1, 1, 40, (cv, ox, oy) => {
  for (const [x0, x1, y0, y1] of [[4, 12, 5, 11], [5, 11, 4, 12]]) box4(cv, ox, oy, x0, x1, y0, y1, 0, 9, MAT.cherry);
  place(cv, ox, oy, 8, 8, 8, ['.....oo.oo......', '...oonnonnno....', '..onnNnnnNnnoo..', '.onNnnnnnnNnnno.', 'onnnNnnNnnnNnnno', 'onNnnnnnNnnnnNno', '.onnnNnnnnnNnno.', 'onNnnnnNnnnnnNno', '.oonNnnnnnnNnoo.', '...oNNNnnNNNo...', '....ooNNNNoo....', '......oooo......']);
});
// 진열장 1×2 (주점 디저트)
def('showcase', 1, 2, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 15, 2, 30, 0, 12, MAT.cherry);
  box(cv, ox, oy, { x0: 2, x1: 14, y0: 3, y1: 29, z0: 12, z1: 26 }, (f, a, c, { b }) => (f === 'top' ? '#e8fbff' : f === 'left' ? (c === 13 ? '#f6ead2' : '#bfe8f0') : (a % 9 === 0 ? '#a0d4e0' : '#cdeff5')));
  for (let i = 0; i < 3; i++) place(cv, ox, oy, 12, 8 + i * 8, 13, ['.oooo.', 'olllko', 'oppppo', 'orrrro', '.oooo.']);
});

// 왕좌 1×1 (등받이가 뒤 = -X,-Y 쪽), 단상 위
def('throne', 1, 1, 64, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 2, 14, 0, 6, MAT.gold);
  box4(cv, ox, oy, 3, 13, 3, 13, 6, 12, MAT.red);
  box4(cv, ox, oy, 2, 4, 2, 14, 12, 20, MAT.gold);
  box4(cv, ox, oy, 2, 14, 2, 4, 12, 20, MAT.gold);
  box4(cv, ox, oy, 1, 4, 1, 4, 6, 46, MAT.gold);
  box(cv, ox, oy, { x0: 3, x1: 14, y0: 1, y1: 3, z0: 12, z1: 44 }, ramp(MAT.red, { tex: (f, a, c) => (f === 'left' && (a === 3 || a === 13 || c === 43) ? MAT.gold.top : null) }));
  place(cv, ox, oy, 8, 2, 46, ITEMS.gem);
}, '#4a2a10');
// 단상 3×2 (빨간 카펫 깔린 계단 한 단)
def('dais', 3, 2, 12, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 48, 0, 32, 0, 6, MAT.stone, { tex: (f, a, c, b) => (f === 'top' && a > 4 && a < 44 && c > 4 && c < 28 ? (a < 7 || a > 41 || c < 7 || c > 25 ? MAT.gold.top : MAT.red.top) : null) });
}, LINE.stone);
// 길드장 책상 2×1
def('bossDesk', 2, 1, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 31, 2, 14, 0, 16, MAT.woodDk, { tex: (f, a, c) => (f === 'left' && (c === 2 || c === 13) ? MAT.gold.left : f === 'left' && a % 10 === 5 && c > 3 && c < 12 ? MAT.woodDk.right : null) });
  box4(cv, ox, oy, 0, 32, 1, 15, 16, 19, MAT.wood);
  place(cv, ox, oy, 8, 8, 19, ITEMS.scrollR); place(cv, ox, oy, 20, 7, 19, ITEMS.candle); place(cv, ox, oy, 25, 10, 19, ITEMS.book);
});
// 수정 기둥 1×1
def('crystal', 1, 1, 64, (cv, ox, oy) => {
  box4(cv, ox, oy, 3, 13, 3, 13, 0, 8, MAT.stone);
  box(cv, ox, oy, { x0: 5, x1: 11, y0: 5, y1: 11, z0: 8, z1: 40 }, ramp(MAT.teal, { tex: (f, a, c) => (f !== 'top' && (a + c) % 11 === 0 ? MAT.teal.hi : null) }));
  box(cv, ox, oy, { x0: 6, x1: 10, y0: 6, y1: 10, z0: 40, z1: 46 }, ramp(MAT.teal));
}, '#1e4a52');
// 보물상자 1×1
def('chest', 1, 1, 24, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 4, 12, 0, 10, MAT.woodDk, { tex: (f, a, c) => (f !== 'top' && (a === 7 || a === 8) ? MAT.gold.left : null) });
  box4(cv, ox, oy, 2, 14, 4, 12, 10, 14, MAT.wood, { tex: (f, a) => (a === 7 || a === 8 ? MAT.gold.top : null) });
});

// 온천탕 3×3 (나무 테두리 + 물)
def('tub', 3, 3, 16, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 48, 0, 48, 0, 8, MAT.wood, { tex: (f, a, c, b) => {
    if (f !== 'top') return null;
    if (a > 3 && a < 44 && c > 3 && c < 44) return (a * 3 + c * 5) % 23 === 0 ? '#e8fbff' : (a + c) % 9 === 0 ? '#9fe6ee' : '#7fd2e0';
    return null;
  } });
  place(cv, ox, oy, 6, 6, 8, ['.oo.', 'oxyo', 'oyyo', '.oo.']);
});
// 샤워기 1×1 (벽 Y=0쪽)
def('shower', 1, 1, 70, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 2, 14, 0, 2, MAT.teal);
  box4(cv, ox, oy, 7, 9, 2, 4, 2, 58, MAT.steel);
  box4(cv, ox, oy, 5, 11, 2, 9, 56, 59, MAT.steel);
  place(cv, ox, oy, 8, 6, 52, ['o.o.o', '.g.g.', 'g.g.g']);
}, LINE.steel);
// 소파 2×1 (등받이가 뒤 = -Y)
def('sofa', 2, 1, 34, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 2, 15, 0, 9, MAT.lilac);
  box4(cv, ox, oy, 0, 32, 1, 5, 9, 22, MAT.lilac);
  box4(cv, ox, oy, 0, 4, 2, 15, 9, 15, MAT.lilac);
  box4(cv, ox, oy, 28, 32, 2, 15, 9, 15, MAT.lilac);
  box4(cv, ox, oy, 4, 16, 5, 14, 9, 11, MAT.lilac);
  box4(cv, ox, oy, 16, 28, 5, 14, 9, 11, MAT.lilac);
});
// 수건 선반 1×1
def('towels', 1, 1, 44, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 14, 2, 8, 0, 34, MAT.wood);
  for (const z of [6, 17]) place(cv, ox, oy, 8, 9, z, ['.oooooo.', 'owwwwwwo', 'orrrrrro', 'owwwwwwo', 'oggggggo', '.oooooo.'], { ...SMALL, g: '#7ad8d0' });
});

// 작전 원탁 2×2 (홀로그램 지도)
def('warTable', 2, 2, 46, (cv, ox, oy) => {
  box4(cv, ox, oy, 10, 22, 10, 22, 0, 12, MAT.woodDk);
  for (const [x0, x1, y0, y1] of [[2, 30, 8, 24], [8, 24, 2, 30], [4, 28, 4, 28]]) box4(cv, ox, oy, x0, x1, y0, y1, 12, 15, MAT.wood);
  box(cv, ox, oy, { x0: 9, x1: 23, y0: 9, y1: 23, z0: 15, z1: 16 }, () => '#3fd6c8');
  place(cv, ox, oy, 16, 16, 16, ['....oo....', '..oggggo..', '.ogGgggGo.', 'oggggGgggo', '.oGgggggo.', '..ogggo...', '....oo....'], { ...SMALL, g: '#a8fff4', G: '#3fd6c8' });
});
// 무기 걸이 1×2
def('weaponRack', 1, 2, 50, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 4, 2, 30, 0, 34, MAT.woodDk);
  for (let i = 0; i < 3; i++) place(cv, ox, oy, 5, 7 + i * 9, 6, ['.o.', 'oso', 'oso', 'oso', 'oso', 'oso', 'oso', 'oso', 'oso', 'oso', 'okko'.slice(0, 3), 'oxo', 'oxo', '.o.']);
}, LINE.wood);

// 접수대 2×1 (앞면 = +Y)
def('reception', 2, 1, 40, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 32, 3, 14, 0, 18, MAT.woodDk, { tex: (f, a, c) => (f === 'left' && (c === 3 || c === 14) ? MAT.gold.left : f === 'left' && a % 8 === 4 && c > 4 && c < 13 ? MAT.woodDk.right : null) });
  box4(cv, ox, oy, 0, 32, 2, 15, 18, 21, MAT.wood);
  place(cv, ox, oy, 8, 8, 21, ITEMS.papers); place(cv, ox, oy, 20, 8, 21, ['.ooo.', 'okkko', 'oKKKo', '.ooo.']); place(cv, ox, oy, 26, 9, 21, ITEMS.book);
});
// 갑옷 조각상 1×1
def('armor', 1, 1, 64, (cv, ox, oy) => {
  box4(cv, ox, oy, 3, 13, 3, 13, 0, 6, MAT.stone);
  box4(cv, ox, oy, 6, 10, 6, 10, 6, 22, MAT.steel);
  box4(cv, ox, oy, 4, 12, 5, 11, 22, 36, MAT.steel);
  box4(cv, ox, oy, 5, 11, 5, 11, 36, 46, MAT.steel, { tex: (f, a, c) => (f === 'left' && c === 41 && a > 5 && a < 10 ? '#2a3444' : null) });
  box4(cv, ox, oy, 7, 9, 7, 9, 46, 50, MAT.red);
  place(cv, ox, oy, 13, 9, 8, ['.o.', 'oso', ...Array(14).fill('oso'), 'okko'.slice(0, 3), '.o.']);
}, LINE.steel);
// 벤치 2×1
def('bench', 2, 1, 22, (cv, ox, oy) => {
  box4(cv, ox, oy, 2, 5, 4, 12, 0, 8, MAT.woodDk);
  box4(cv, ox, oy, 27, 30, 4, 12, 0, 8, MAT.woodDk);
  box4(cv, ox, oy, 0, 32, 3, 13, 8, 11, MAT.wood);
});
// 나무 상자 더미 1×1
def('crates', 1, 1, 34, (cv, ox, oy) => {
  box4(cv, ox, oy, 1, 15, 1, 15, 0, 12, MAT.wood, { tex: (f, a, c) => (f !== 'top' && (c === 0 || c === 11 || a === 1 || a === 14) ? MAT.woodDk.left : null) });
  box4(cv, ox, oy, 4, 13, 3, 12, 12, 22, MAT.wood, { tex: (f, a, c) => (f !== 'top' && (c === 12 || c === 21 || a === 4 || a === 12 || a === 3 || a === 11) ? MAT.woodDk.left : null) });
});

// ── 보강판 (덮어쓰기) ───────────────────────────────────
const BIG = {
  bottleG: ['..oo..', '..on..', '..on..', '.onno.', 'onnnNo', 'onwnNo', 'onwnNo', 'onnnNo', '.oooo.'],
  bottleR: ['..oo..', '..or..', '..or..', '.orro.', 'orrrRo', 'orwrRo', 'orwrRo', 'orrrRo', '.oooo.'],
  bottleB: ['..oo..', '..ok..', '.obbo.', 'obbbBo', 'obwbBo', 'obbbBo', 'obbbBo', '.oooo.'],
  jar: ['.oooo.', 'oxxxxo', 'okkkKo', 'okwkKo', 'okkkKo', '.oooo.']
};
def('bottleShelf', 1, 4, 74, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 3, 0, 64, 0, 66, MAT.woodDk);            // 뒷판
  box4(cv, ox, oy, 0, 7, 0, 2, 0, 66, MAT.woodDk);             // 옆기둥
  box4(cv, ox, oy, 0, 7, 62, 64, 0, 66, MAT.woodDk);
  box4(cv, ox, oy, 0, 7, 2, 62, 0, 22, MAT.woodDk, { tex: (f, a, c) => (f === 'right' && a % 15 === 0 ? MAT.woodDk.right : null) });
  for (const z of [40, 62]) box4(cv, ox, oy, 3, 7, 2, 62, z - 2, z, MAT.wood);
  const set = [BIG.bottleG, BIG.bottleR, BIG.bottleB, BIG.jar];
  for (let i = 0; i < 7; i++) place(cv, ox, oy, 5, 7 + i * 8, 40, set[i % 4]);
  for (let i = 0; i < 7; i++) place(cv, ox, oy, 5, 7 + i * 8, 62, set[(i + 2) % 4]);
  for (let i = 0; i < 3; i++) place(cv, ox, oy, 5, 12 + i * 18, 22, ITEMS.mug);
});
def('plant', 1, 1, 52, (cv, ox, oy) => {
  for (const [x0, x1, y0, y1] of [[4, 12, 5, 11], [5, 11, 4, 12]]) box4(cv, ox, oy, x0, x1, y0, y1, 0, 10, MAT.cherry, { tex: (f, a, c) => (f !== 'top' && c === 8 ? MAT.cherry.hi : null) });
  place(cv, ox, oy, 8, 8, 9, [
    '.......oo.......', '......onno..oo..', '..oo..onNo.onno.', '.onno.onNo.onNo.', '.onNno.ono.onNo..'.slice(0, 16), '..onNo.onoonNo..',
    'oo.onNoonnnNo.oo', 'onoonnNnnnNooono', 'onnNnnnnNnnnnNno', '.onnnNnnnnNnnno.', 'oonNnnnNnnnnNnoo', 'onnnnNnnnNnnnnno',
    '.onNnnnnnnnnNno.', 'onnnNnnNnnNnnnNo', '.onnnnnnNnnnnno.', '..oNNnnnnnnNNo..', '...ooNNNNNNoo...', '.....oxxyyo.....', '.....oxxyyo.....'
  ]);
});
def('weaponRack', 1, 2, 54, (cv, ox, oy) => {
  box4(cv, ox, oy, 0, 3, 1, 31, 0, 40, MAT.woodDk);
  box4(cv, ox, oy, 0, 6, 1, 31, 4, 6, MAT.wood);
  box4(cv, ox, oy, 0, 6, 1, 31, 30, 32, MAT.wood);
  const sword = ['..o..', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', '.oso.', 'okkko', '.oxo.', '.oxo.', '.oko.'];
  const axe = ['.oo...', 'osso..', 'ossSoo', 'ossSxo', 'osso.o', '.oo.ox', '....ox', '....ox', '....ox', '....ox', '....ox', '....ox', '....ox', '....ox', '....ox', '....oo'];
  const spear = ['.o.', 'oso', 'oso', 'oSo', '.o.', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', 'oxo', '.o.'];
  place(cv, ox, oy, 4, 8, 6, sword);
  place(cv, ox, oy, 4, 16, 6, axe);
  place(cv, ox, oy, 4, 24, 6, spear);
});
