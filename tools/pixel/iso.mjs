// 2:1 아이소 도트 도구. 월드 단위: X(오른쪽 아래), Y(왼쪽 아래), Z(위). 타일 1칸 = 16단위.
// 화면: sx = ox + 2(X − Y), sy = oy + (X + Y) − Z. 바닥 타일 = 64×32px.
// 면은 화면 픽셀 중심에서 거꾸로 좌표를 구해 채운다 → 계단이 2px씩 일정하고 구멍이 생기지 않는다.
import { Canvas, hex } from './px.mjs';

export const T = 16;
export const scr = (X, Y, Z = 0) => [2 * (X - Y), X + Y - Z];

const toCol = (c) => (Array.isArray(c) ? c : hex(c));

// 상자: b = {x0,x1,y0,y1,z0,z1}. shade(face, a, c, info) → 색 문자열/배열 또는 null(투명)
//  top: a=X, c=Y · left(+Y면, 왼쪽 아래를 봄): a=X, c=Z · right(+X면, 오른쪽 아래를 봄): a=Y, c=Z
export function box(cv, ox, oy, b, shade) {
  const pts = [];
  for (const X of [b.x0, b.x1]) for (const Y of [b.y0, b.y1]) for (const Z of [b.z0, b.z1]) pts.push(scr(X, Y, Z));
  const minx = Math.floor(Math.min(...pts.map((p) => p[0]))) + ox - 1, maxx = Math.ceil(Math.max(...pts.map((p) => p[0]))) + ox + 1;
  const miny = Math.floor(Math.min(...pts.map((p) => p[1]))) + oy - 1, maxy = Math.ceil(Math.max(...pts.map((p) => p[1]))) + oy + 1;
  for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
    const u = (px + 0.5 - ox) / 2, v = py + 0.5 - oy; // u = X−Y, v = X+Y−Z
    let col = null;
    // 윗면
    {
      const X = (u + v + b.z1) / 2, Y = (v + b.z1 - u) / 2;
      if (X >= b.x0 && X < b.x1 && Y >= b.y0 && Y < b.y1) col = shade('top', Math.floor(X), Math.floor(Y), { X, Y, b });
    }
    if (!col) { // 왼쪽 면 (Y = y1)
      const X = u + b.y1, Z = X + b.y1 - v;
      if (X >= b.x0 && X < b.x1 && Z >= b.z0 && Z < b.z1) col = shade('left', Math.floor(X), Math.floor(Z), { X, Z, b });
    }
    if (!col) { // 오른쪽 면 (X = x1)
      const Y = b.x1 - u, Z = b.x1 + Y - v;
      if (Y >= b.y0 && Y < b.y1 && Z >= b.z0 && Z < b.z1) col = shade('right', Math.floor(Y), Math.floor(Z), { Y, Z, b });
    }
    if (col) cv.set(px, py, toCol(col));
  }
}

// 재질 램프로 기본 셰이딩: 윗면 밝게, 왼쪽 면 중간, 오른쪽 면 어둡게. 앞 모서리에 하이라이트 1줄.
export function ramp(m, opt = {}) {
  return (face, a, c, { b }) => {
    if (opt.tex) { const t = opt.tex(face, a, c, b); if (t) return t; }
    if (face === 'top') {
      if (a === b.x1 - 1 || c === b.y1 - 1) return m.hi;
      return m.top;
    }
    if (face === 'left') {
      if (c === b.z1 - 1 && opt.lip !== false) return m.lip || m.left;
      if (a === b.x1 - 1) return m.edge || m.hi;
      return m.left;
    }
    if (c === b.z1 - 1 && opt.lip !== false) return m.lipR || m.right;
    return m.right;
  };
}

// 외곽선: 투명과 맞닿은 픽셀을 선 색으로
export function outline(cv, color) {
  const c = toCol(color);
  const mark = [];
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
    if (!cv.get(x, y)[3]) continue;
    if (!cv.get(x - 1, y)[3] || !cv.get(x + 1, y)[3] || !cv.get(x, y - 1)[3] || !cv.get(x, y + 1)[3]) mark.push([x, y]);
  }
  for (const [x, y] of mark) cv.set(x, y, c);
}

// 면 위에 손으로 찍은 그림(데칼) 붙이기. 텍셀 1개 = 가로 2px × 세로 1px (면 방향대로 기울어짐)
//  face 'left': 평면 Y=plane, 열 i → X = a0 + i, 행 j(위→아래) → Z = c0 + (h−1−j)
//  face 'right': 평면 X=plane, 열 i(화면 왼→오) → Y = a0 + (w−1−i)
//  face 'top': 평면 Z=plane, 열 i → X = a0 + i, 행 j → Y = c0 + j
export function decal(cv, ox, oy, face, plane, a0, c0, rows, pal) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const tex = (i, j) => { const k = rows[j]?.[i]; return k && k !== '.' && k !== ' ' ? pal[k] : null; };
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const u = (px + 0.5 - ox) / 2, v = py + 0.5 - oy;
    let i, j;
    if (face === 'left') { const X = Math.floor(u + plane); const Z = Math.floor(u + plane + plane - v); i = X - a0; j = h - 1 - (Z - c0); }
    else if (face === 'right') { const Y = Math.floor(plane - u); const Z = Math.floor(plane + (plane - u) - v); i = w - 1 - (Y - a0); j = h - 1 - (Z - c0); }
    else { const X = Math.floor((u + v + plane) / 2), Y = Math.floor((v + plane - u) / 2); i = X - a0; j = Y - c0; }
    if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const c = tex(i, j);
    if (c) cv.set(px, py, toCol(c));
  }
}

// 소품 캔버스: 발밑 칸(fx×fy 타일)과 높이에 맞춰 캔버스를 만들고, 원점(뒤 모서리 X=0,Y=0,Z=0)의 화면 위치를 돌려준다.
export function propCanvas(fx, fy, height, pad = 2) {
  const w = (fx + fy) * T * 2 + pad * 2;
  const h = (fx + fy) * T + height + pad * 2;
  const cv = new Canvas(w, h);
  const ox = fy * T * 2 + pad, oy = height + pad;
  return { cv, ox, oy };
}

export function trim(cv, ox, oy) {
  let x0 = cv.w, y0 = cv.h, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (cv.get(x, y)[3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0) return { cv: new Canvas(1, 1), ox, oy };
  const out = new Canvas(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(x - x0, y - y0, cv.get(x, y));
  return { cv: out, ox: ox - x0, oy: oy - y0 };
}
