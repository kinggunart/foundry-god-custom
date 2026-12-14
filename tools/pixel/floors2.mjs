// 바닥 v2: 어두운 던전 석재. 원본 floors.mjs는 그대로 두고 새 재질만 정의한다.
// 무늬는 월드 축을 따르므로 2:1 선으로 찍힌다. (gx,gy)=타일, (u,v)=칸 안 0~15
import { hex } from './px.mjs';

const H = (s) => hex(s);
const hash = (a, b, c = 0) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

// 돌 타일: 한 칸을 n×n 장으로 나눔. 위·왼 변 밝게, 아래·오른 변 어둡게, 장마다 색조 3단, 가끔 금
function flags(P, n = 2) {
  const s = 16 / n;
  return (gx, gy, u, v) => {
    const X = gx * 16 + u, Y = gy * 16 + v;
    const si = Math.floor(X / s), sj = Math.floor(Y / s), a = X % s, b = Y % s;
    if (a === 0 || b === 0) return P.mortar;
    const t = hash(si, sj) % 4;
    const base = [P.base, P.alt, P.base, P.dim][t];
    if (a === 1 || b === 1) return P.hi;
    if (a === s - 1 || b === s - 1) return P.shade;
    // 금: 장 안에 대각 짧은 선
    const k = hash(si, sj, 9) % 9;
    if (k === 0 && b === 3 + (hash(si, sj, 4) % (s - 6)) && a > 2 && a < s - 3) return P.shade; // 가는 금(축을 따라 2:1)
    if (hash(X, Y, 3) % 61 === 0) return P.shade;
    return base;
  };
}
// 어두운 널마루
function planks(P) {
  return (gx, gy, u, v) => {
    const row = gy * 4 + (v >> 2), lv = v & 3, X = gx * 16 + u, len = 24;
    const off = hash(row, 7) % len, pos = (X + off) % len;
    const tone = hash(row, Math.floor((X + off) / len)) % 3;
    if (lv === 0 || pos === 0) return P.seam;
    if (pos === 1) return P.hi;
    if (lv === 1) return [P.light, P.base, P.light][tone];
    if (lv === 3 && tone === 1) return P.dark;
    if (pos === 9 && lv === 2 && tone === 2) return P.seam; // 못 자국
    return [P.base, P.alt, P.base][tone];
  };
}
// 큰 판석 + 금 상감 (길드장실)
function inlay(P) {
  const f = flags(P, 1);
  return (gx, gy, u, v) => {
    if ((u === 0 || v === 0) && (gx + gy) % 2 === 0) return P.gold;
    if (u === 8 && v === 8) return P.gold;
    return f(gx, gy, u, v);
  };
}
// 작은 모자이크 (온천)
function mosaic(P) {
  return (gx, gy, u, v) => {
    if (u % 4 === 0 || v % 4 === 0) return P.grout;
    const t = hash(gx * 4 + (u >> 2), gy * 4 + (v >> 2)) % 6;
    if (u % 4 === 1 && v % 4 === 1) return P.hi;
    return t === 0 ? P.alt : t === 1 ? P.dim : P.base;
  };
}
// 강철 그레이팅 (작전실): 4단위 격자, 칸 가운데 볼록 점
function grating(P) {
  return (gx, gy, u, v) => {
    const a = u & 3, b = v & 3;
    if (u === 0 || v === 0) return P.seam;
    if (a === 0 || b === 0) return P.dark;
    if (a === 1 && b === 1) return P.hi;
    if (a === 2 && b === 2) return P.base;
    return P.alt;
  };
}

export const FLOORS2 = {
  hall: flags({ mortar: H('#1c1f29'), hi: H('#5d6479'), base: H('#454b5e'), alt: H('#41475a'), dim: H('#3c4254'), shade: H('#30353f') }),
  gate: flags({ mortar: H('#1c1e24'), hi: H('#6b6e78'), base: H('#50535d'), alt: H('#4b4e58'), dim: H('#464851'), shade: H('#373941') }, 1),
  throne: inlay({ mortar: H('#1e1414'), hi: H('#6e4c44'), base: H('#523632'), alt: H('#4d332f'), dim: H('#48302c'), shade: H('#3a2624'), gold: H('#b8842a') }),
  tavern: planks({ seam: H('#1f140e'), hi: H('#83573a'), light: H('#6a4630'), base: H('#5c3d29'), alt: H('#563926'), dark: H('#4a3120') }),
  bath: mosaic({ grout: H('#16302f'), hi: H('#4f8f88'), base: H('#2f6560'), alt: H('#2a5a56'), dim: H('#26504d') }),
  war: grating({ seam: H('#14171d'), dark: H('#22262f'), hi: H('#7d899d'), base: H('#4c5466'), alt: H('#363c4a') }),
  carpet: (gx, gy, u, v) => H(((u * 3 + v) % 8 === 0) ? '#6e1e1c' : '#7e2622'),
  carpetDk: (gx, gy, u, v) => H(((u + v) % 6 === 0) ? '#1d2a44' : '#22314f')
};

export function rug2(fill, border = H('#b8842a'), inner = H('#5a3a12')) {
  return (gx, gy, u, v, r) => {
    const X = gx * 16 + u - r.x0 * 16, Y = gy * 16 + v - r.y0 * 16;
    const W = (r.x1 - r.x0) * 16, Hh = (r.y1 - r.y0) * 16;
    const d = Math.min(X, Y, W - 1 - X, Hh - 1 - Y);
    if (d === 0) return inner;
    if (d <= 2) return border;
    if (d === 3) return inner;
    return fill(gx, gy, u, v);
  };
}
