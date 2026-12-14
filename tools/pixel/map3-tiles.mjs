// 사용자가 고른 바닥 타일 4종 + FLEXUS 엠블럼(글자 C) — tools/pixel/tile-mockups.py의 도트 규칙을 그대로 옮김(다시 그리지 않음).
// 좌표: 화면 픽셀 (px,py) → 4분의1 월드 좌표 P=(px-OX)+2(py-OY)+1, Q=2(py-OY)-(px-OX). 한 칸 = 64×64 (P,Q).
// 방 원점 기준으로 P,Q를 넘기면 시안과 같은 무늬가 같은 자리에 나온다(정수 월드 단위 이동 = 정수 픽셀 이동).
const mod = (a, n) => ((a % n) + n) % n;
const fdiv = (a, n) => Math.floor(a / n);

// 1) 대형 포세린
const PORC_TONE = [['a', 'b'], ['b', 'a']];
const SHEEN = ['..........gg', '.........gg.', '........gG..', '.......gG...', '......gg....', '.....gg.....',
  '....gg......', '...gg.......', '..gg........', '.gg.........'];
const SHEEN2 = ['.....gg', '....gg.', '...gg..', '..gg...', '.gg....'];
const PORC_SHEEN = [[-14, 20], [4, 24], [-24, 28], [-2, 18]];
export const PORC = {
  pal: { j: '#3a3733', h: '#99948b', l: '#88847c', a: '#76726b', b: '#716d66', s: '#615d57', d: '#5a5650', g: '#817d75', G: '#8c877f' },
  key(P, Q) {
    const sp = mod(P, 128), sq = mod(Q, 128);
    if (sp < 2 || sq < 2) return 'j';
    if (sp < 4) return 'h';
    if (sq < 4) return 'l';
    if (sp >= 124) return 'd';
    if (sq >= 124) return 's';
    return PORC_TONE[mod(fdiv(Q, 128), 2)][mod(fdiv(P, 128), 2)];
  },
  unit: (P, Q) => fdiv(P, 128) + ',' + fdiv(Q, 128),
  body: 'ab',
  stamps(gx, gy) {
    if (gx % 2 || gy % 2) return [];
    const i = (fdiv(gx, 2) + 2 * fdiv(gy, 2)) % 4, [dx, dy] = PORC_SHEEN[i];
    return [[dx, dy, SHEEN], [dx + 10, dy + 4, SHEEN2]];
  }
};

// 2) 테라조
const CHIP = { d: ['xx'], v: ['x', 'x'], r: ['xx.', '.xx'], q: ['xx', 'xx'], L: ['.xx', 'xxx'], B: ['.xx.', 'xxxx', '.xx.'], S: ['xxx.', '.xxx'] };
const LAY = [
  [[-4, 5, 'r', 'k'], [8, 9, 'L', 't'], [-16, 10, 'd', 'c'], [-6, 14, 'q', 'w'], [15, 15, 'S', 'k'],
    [-23, 15, 'd', 't'], [3, 18, 'r', 'c'], [-12, 20, 'L', 'k'], [10, 21, 'd', 'w'], [-1, 25, 'd', 't']],
  [[0, 4, 'd', 't'], [-11, 8, 'S', 'k'], [8, 9, 'q', 'c'], [18, 13, 'd', 'w'], [-20, 14, 'r', 't'],
    [-3, 14, 'L', 'w'], [10, 17, 'r', 'k'], [-12, 19, 'd', 'c'], [2, 22, 'q', 't'], [-5, 26, 'd', 'k']]
];
const TERR_VAR = [[0, 1, 2, 3], [2, 3, 1, 0], [1, 0, 3, 2], [3, 2, 0, 1]];
const HILITE = { t: 'T', c: 'C' };
export const TERR = {
  pal: { y: '#b8892f', Y: '#e6bd62', u: '#bdb5a7', a: '#d8d1c4', b: '#d3ccbe', t: '#b9694a', T: '#d98a68', k: '#5d5f64', w: '#f4f0e7', c: '#5a80bd', C: '#86a8dc', n: '#9e9688' },
  key(P, Q) {
    const sp = mod(P, 128), sq = mod(Q, 128);
    if (sp < 2 || sq < 2) return 'y';
    if (sp >= 126 || sq >= 126) return 'u';
    return mod(fdiv(P, 128) + fdiv(Q, 128), 2) === 0 ? 'a' : 'b';
  },
  unit: (P, Q) => fdiv(P, 64) + ',' + fdiv(Q, 64),
  body: 'ab',
  stamps(gx, gy) {
    const v = TERR_VAR[gy % 4][gx % 4], lay = LAY[v % 2], flip = v >= 2;
    return lay.map(([dx, dy, shape, col]) => {
      let rows = CHIP[shape]; const w = rows[0].length;
      if (flip) { rows = rows.map((r) => [...r].reverse().join('')); dx = -dx - w; }
      rows = rows.map((r) => r.replaceAll('x', col));
      if (shape === 'B' && HILITE[col]) { const r0 = [...rows[0]]; r0[flip ? 2 : 1] = HILITE[col]; rows[0] = r0.join(''); }
      return [dx, dy, rows];
    });
  }
};

// 3) 헤링본 오크
function herrPlank(P, Q) {
  const x = fdiv(P, 16), y = fdiv(Q, 16), pp = mod(P, 16), qq = mod(Q, 16), r = mod(x - y, 8);
  if (r < 4) return ['H', y + ',' + fdiv(x - y - r, 8), r * 16 + pp, qq, y, fdiv(x - y - r, 8)];
  const pos = 7 - r;
  return ['V', x + ',' + (y - pos), pos * 16 + qq, pp, x, y - pos];
}
const GRAIN = [[8, 10, 40], [10, 24, 58], [6, 6, 30], [12, 30, 56], [8, 18, 50]];
export const HERR = {
  pal: { g: '#86613e', h: '#d6b082', v: '#c39b6c', a: '#bd9564', A: '#b68d5c', b: '#aa8255', B: '#a37b4f', x: '#a98153', z: '#977049', o: '#7a5536' },
  key(P, Q) {
    const [o, , al, ac, p0, p1] = herrPlank(P, Q);
    if (ac < 2 || al < 2) return 'g';
    if (ac < 4) return o === 'H' ? 'h' : 'v';
    const n = mod(p0 * 3 + p1 * 2, 5);
    const base = o === 'H' ? ['a', 'A', 'a', 'A', 'a'][n] : ['b', 'B', 'b', 'B', 'b'][(n + 1) % 5];
    const [ga, g0, g1] = GRAIN[n];
    if ((ac === ga || ac === ga + 1) && g0 <= al && al < g1) return o === 'H' ? 'x' : 'z';
    return base;
  },
  unit: (P, Q) => { const p = herrPlank(P, Q); return p[0] + p[1]; },
  body: 'aAbB',
  stamps: () => []
};

// 4) 슬레이트 + 황동 줄눈 (+ 리벳)
const CLEAVE = [
  [[-12, 12, ['ll......', '..llll..', '......kk']]],
  [[4, 18, ['..ll', 'll..']], [-14, 20, ['kk....', '..kkkk']]],
  [[-4, 9, ['llll..', '....ll']]],
  [[8, 13, ['..kk', 'kk..']], [-18, 17, ['ll..', '..ll']]]
];
const SLATE_VAR = [[0, 2, 1, 3], [1, 3, 0, 2], [3, 0, 2, 1], [2, 1, 3, 0]];
export const SLATE = {
  pal: { y: '#b48a3a', Y: '#ecc469', u: '#1b1d21', j: '#2a2e34', h: '#4a5058', a: '#383d44', b: '#343940', l: '#424850', k: '#2e3238' },
  key(P, Q) {
    const sp = mod(P, 128), sq = mod(Q, 128);
    if (sp < 2 || sq < 2) return 'y';
    if (sp >= 126 || sq >= 126) return 'u';
    const cp = mod(P, 64), cq = mod(Q, 64);
    if (cp < 2 || cq < 2) return 'j';
    if (cp < 4 || cq < 4) return 'h';
    return (mod(fdiv(P, 64), 2) + mod(fdiv(Q, 64), 2)) % 2 === 0 ? 'a' : 'b';
  },
  unit: (P, Q) => fdiv(P, 64) + ',' + fdiv(Q, 64),
  body: 'ab',
  stamps: (gx, gy) => CLEAVE[SLATE_VAR[gy % 4][gx % 4]],
  studs: { every: 2, rows: ['..oo..', '.oYyo.', 'oYyyyo', '.oyyo.', '..oo..'], pal: { o: '#1b1d21', Y: '#f6d27a', y: '#c49536' } }
};

// ── FLEXUS 엠블럼(글자 C): 황동 팔각 테 + 안쪽 LED 선 + 양끝 마름모 + 줄기 3 글자 ──
function glyphs(sP, sM, t, H, W1, W2, xw, orient) {
  const c = 6, c2 = 5, m0 = Math.floor((H - t) / 2), m1 = m0 + t;
  let W = W1;
  const G = {
    F: [W, [[[0, 0], [W, 0], [W, t], [t, t], [t, m0], [W - 2, m0], [W - 2, m1], [t, m1], [t, H], [0, H]]]],
    L: [W, [[[0, 0], [t, 0], [t, H - t], [W, H - t], [W, H], [0, H]]]],
    E: [W, [[[0, 0], [W, 0], [W, t], [t, t], [t, m0], [W - 2, m0], [W - 2, m1], [t, m1], [t, H - t], [W, H - t], [W, H], [0, H]]]]
  };
  W = W2;
  G.U = [W, [[[0, 0], [t, 0], [t, H - c - sM + t], [c + sM - t, H - t], [W - c - sP + t, H - t], [W - t, H - c - sP + t],
    [W - t, 0], [W, 0], [W, H - c], [W - c, H], [c, H], [0, H - c]]]];
  G.S = [W, [[[c, 0], [W, 0], [W, t], [c + sP - t, t], [t, c + sP - t], [t, m1 - c2 - sM + t], [c2 + sM - t, m0],
    [W - c2, m0], [W, m0 + c2], [W, H - c], [W - c, H], [0, H], [0, H - t], [W - c - sP + t, H - t],
    [W - t, H - c - sP + t], [W - t, m0 + c2 + sM - t], [W + t - c2 - sM, m1], [c2, m1], [0, m1 - c2], [0, c]]]];
  const [wb, wf] = xw, d = H / 3, x1 = d + (wb - wf) / 2;
  const left = Math.min(0, x1 - d), right = Math.max(d + wb, x1 + wf), Wx = W1, sh = (Wx - (right - left)) / 2 - left, e = 3;
  let bs = [[sh - e / 3, -e], [sh + wb - e / 3, -e], [sh + d + wb + e / 3, H + e], [sh + d + e / 3, H + e]];
  let fs = [[sh + x1 + e / 3, -e], [sh + x1 + wf + e / 3, -e], [sh + x1 - d + wf - e / 3, H + e], [sh + x1 - d - e / 3, H + e]];
  if (orient === 'A') {
    bs = { poly: bs, hp: [[-1, -1, -(sh + wb / 2)], [1, 1, sh + d + wb / 2 + H]] };
    fs = { poly: fs, hp: [[0, -1, 0], [0, 1, H]] };
  } else {
    fs = { poly: fs, hp: [[1, -1, sh + x1 + wf / 2], [-1, 1, H - (sh + x1 - d + wf / 2)]] };
    bs = { poly: bs, hp: [[0, -1, 0], [0, 1, H]] };
  }
  G.X = [Wx, [bs, fs]];
  return G;
}
function inPoly(x, y, poly) {
  let ins = false;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % n];
    if ((y1 > y) !== (y2 > y)) { const xi = x1 + (y - y1) * (x2 - x1) / (y2 - y1); if (x < xi) ins = !ins; }
  }
  return ins;
}
const octagon = (u0, u1, v0, v1, cP, cM) => [[u0 + cP, v0], [u1 - cM, v0], [u1, v0 + cM], [u1, v1 - cP], [u1 - cP, v1], [u0 + cM, v1], [u0, v1 - cM], [u0, v0 + cP]];
class Word {
  constructor(orient, X0, Y0, { text = 'FLEXUS', gap = 5, t = 4, H = 26, W1 = 14, W2 = 17 } = {}) {
    Object.assign(this, { o: orient, X0, Y0 });
    const sv = t * 7 / 8, shh = t * 7 / 4;
    const [sP, sM] = orient === 'A' ? [sv, shh] : [shh, sv];
    const w41 = 1.2 * t, w45 = 0.83 * t;
    const G = glyphs(sP, sM, t, H, W1, W2, orient === 'A' ? [w41, w45] : [w45, w41], orient);
    this.polys = [];
    let u = 0;
    for (const ch of text) {
      const [w, ps] = G[ch];
      for (let poly of ps) {
        let hp = [];
        if (!Array.isArray(poly)) { hp = poly.hp.map(([a, b, c]) => [a, b, c + a * u]); poly = poly.poly; }
        this.polys.push({ poly: poly.map(([x, y]) => [x + u, y]), hp });
      }
      u += w + gap;
    }
    this.length = u - gap;
  }
  toGlyph(X, Y) { return this.o === 'A' ? [this.Y0 - Y, X - this.X0] : [X - this.X0, Y - this.Y0]; }
  // px 목록 [(px,py,P,Q)] 중 도형 안 픽셀 키 집합
  mask(pixels, polys = this.polys) {
    const boxes = polys.map((p) => { const poly = p.poly || p, hp = p.hp || []; const us = poly.map((q) => q[0]), vs = poly.map((q) => q[1]); return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs), poly, hp]; });
    const out = new Set();
    for (const [k, P, Q] of pixels) {
      const X = (P + 0.5) / 4 + 1e-4, Y = (Q + 0.5) / 4 + 2e-4, [gu, gv] = this.toGlyph(X, Y);
      for (const [u0, u1, v0, v1, poly, hp] of boxes) {
        if (u0 <= gu && gu <= u1 && v0 <= gv && gv <= v1 && inPoly(gu, gv, poly) && hp.every(([a, b, c]) => a * gu + b * gv <= c)) { out.add(k); break; }
      }
    }
    return out;
  }
}
// 엠블럼을 그린다: pixels = [[key(px,py 문자열 "x,y"), P, Q], ...] (방 원점 기준 P,Q), set(px,py,'#rrggbb')
export function drawEmblemC(pixels, X0, Y0, set) {
  const w = new Word('A', X0, Y0, { gap: 4, t: 3, H: 20, W1: 11, W2: 13 });
  const L = w.length, box = [-17, L + 17, -9, 29];
  const oct = (u0, u1, v0, v1, cP, cM) => w.mask(pixels, [octagon(u0, u1, v0, v1, cP, cM)]);
  const ring = ([u0, u1, v0, v1], c, t, sP, sM) => { const outer = oct(u0, u1, v0, v1, c, c), inner = oct(u0 + t, u1 - t, v0 + t, v1 - t, c + sP - 2 * t, c + sM - 2 * t); return new Set([...outer].filter((k) => !inner.has(k))); };
  const xy = (k) => k.split(',').map(Number), K = (x, y) => x + ',' + y;
  const brass = (m, outline = true) => {
    if (outline) for (const k of m) { const [x, y] = xy(k); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(K(x + dx, y + dy))) set(x + dx, y + dy, '#1e150a'); }
    for (const k of m) { const [x, y] = xy(k); set(x, y, !m.has(K(x, y - 1)) || !m.has(K(x - 1, y)) ? '#f6d47a' : !m.has(K(x, y + 1)) || !m.has(K(x + 1, y)) ? '#8c5f1c' : '#cc962e'); }
  };
  const flat = (m, top, mid, bot) => { for (const k of m) { const [x, y] = xy(k); set(x, y, !m.has(K(x, y - 1)) || !m.has(K(x - 1, y)) ? top : !m.has(K(x, y + 1)) || !m.has(K(x + 1, y)) ? bot : mid); } };
  for (const k of oct(...box, 10, 10)) set(...xy(k), '#33312d');
  brass(ring(box, 10, 2, 2, 4));
  flat(ring([box[0] + 4, box[1] - 4, box[2] + 4, box[3] - 4], 8, 1, 1, 2), '#d8fdff', '#6fe3f2', '#2fa9bf');
  // 글자: 외톨이 픽셀 정리(이웃 1개 이하를 더 없을 때까지 지움 = 순서와 무관한 같은 결과)
  const m = w.mask(pixels);
  for (let ch = true; ch;) { ch = false; for (const k of [...m]) { const [x, y] = xy(k); const n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => m.has(K(x + dx, y + dy))).length; if (n4 <= 1) { m.delete(k); ch = true; } } }
  const dia = w.mask(pixels, [[[-10, 7.5], [-5, 7.5], [-5, 12.5], [-10, 12.5]], [[L + 5, 7.5], [L + 10, 7.5], [L + 10, 12.5], [L + 5, 12.5]]]);
  brass(new Set([...m, ...dia]));
  return { length: L, box, center: [X0 + (box[2] + box[3]) / 2, Y0 - (box[0] + box[1]) / 2] };
}
