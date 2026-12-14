// 바닥 재질: 화면 픽셀마다 (타일 gx,gy, 칸 안 좌표 u,v 0~15)로 색을 정한다.
// 무늬(널빤지 줄눈·타일 줄눈·카펫 테두리)는 모두 월드 축을 따라가므로 2:1 선으로 찍힌다.
import { hex } from './px.mjs';

const H = (s) => hex(s);
const hash = (a, b, c = 0) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };

// 원목 마루: X 방향 널빤지 4단위 폭, 이음매는 널빤지마다 어긋남
function planks(P) {
  return (gx, gy, u, v) => {
    const row = gy * 4 + (v >> 2); // 널빤지 번호
    const lv = v & 3;
    const X = gx * 16 + u;
    const len = 24;
    const off = (hash(row, 7) % len);
    const pos = (X + off) % len;
    const tone = hash(row, Math.floor((X + off) / len)) % 3; // 널빤지마다 살짝 다른 색
    if (lv === 0) return P.seam;
    if (pos === 0) return P.seam;
    if (pos === 1) return P.hi;
    if (lv === 1) return [P.light, P.base, P.light][tone];
    if (lv === 3 && tone === 1) return P.dark;
    return [P.base, P.alt, P.base][tone];
  };
}
// 큰 판석: 한 타일 = 한 장, 위 두 변 밝게 아래 두 변 어둡게 (베벨)
function slabs(A, B) {
  return (gx, gy, u, v) => {
    const P = (gx + gy) % 2 ? B : A;
    if (u === 0 || v === 0) return P.hi;
    if (u === 15 || v === 15) return P.dark;
    if (u === 14 || v === 14) return P.shade;
    const s = hash(gx, gy, u * 16 + v) % 97;
    if (s === 0) return P.shade;
    return P.base;
  };
}
// 작은 모자이크 타일 (온천): 한 칸을 4×4로 나눔
function mosaic(P) {
  return (gx, gy, u, v) => {
    if (u % 4 === 0 || v % 4 === 0) return P.grout;
    const t = hash(gx * 4 + (u >> 2), gy * 4 + (v >> 2)) % 5;
    if (u % 4 === 1 && v % 4 === 1) return P.hi;
    return t === 0 ? P.alt : P.base;
  };
}
// 체크 타일 (주점): 한 칸을 2×2로
function checker(A, B) {
  return (gx, gy, u, v) => {
    const odd = ((u >> 3) + (v >> 3) + gx + gy) % 2;
    const P = odd ? B : A;
    if ((u & 7) === 0 || (v & 7) === 0) return P.hi;
    if ((u & 7) === 7 || (v & 7) === 7) return P.dark;
    return P.base;
  };
}

export const FLOORS = {
  wood: planks({ seam: H('#7a4a2a'), hi: H('#e9b27a'), light: H('#d49a5e'), base: H('#c48a52'), alt: H('#bb8049'), dark: H('#a86e3e') }),
  woodDark: planks({ seam: H('#4e2e1a'), hi: H('#b97c4c'), light: H('#a06a3e'), base: H('#8f5c34'), alt: H('#87562f'), dark: H('#754a28') }),
  goldStone: slabs({ hi: H('#fff0c4'), base: H('#ecd39a'), shade: H('#d6b878'), dark: H('#b8955a') }, { hi: H('#fbe6b4'), base: H('#e2c68a'), shade: H('#cfae6c'), dark: H('#b08c52') }),
  sand: slabs({ hi: H('#f4ead6'), base: H('#dccdae'), shade: H('#c8b690'), dark: H('#a89470') }, { hi: H('#ece0c8'), base: H('#d2c2a0'), shade: H('#bfac86'), dark: H('#a08c68') }),
  tavern: checker({ hi: H('#fff6e0'), base: H('#f1dfb8'), dark: H('#d9c294') }, { hi: H('#e08a74'), base: H('#c4645a'), dark: H('#9e4a44') }),
  bath: mosaic({ grout: H('#e6fbff'), hi: H('#c8f4f4'), base: H('#8fd8dc'), alt: H('#74c4cf') }),
  navy: (gx, gy, u, v) => H(((u + v) % 6 === 0) ? '#344c7c' : '#3c5688'),
  redCarpet: (gx, gy, u, v) => H(((u * 3 + v) % 8 === 0) ? '#b33a30' : '#c9463a')
};

// 카펫 테두리 등 덧칠: 영역 [x0,x1)×[y0,y1) 타일, 가장자리 2단위는 금색 테두리
export function rug(fill, border = H('#e8b84a'), inner = H('#a8701e')) {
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
