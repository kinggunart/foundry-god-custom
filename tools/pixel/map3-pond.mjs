// 정원 연못(3×3칸, 바닥에 구움): 돌 테두리·물(가장자리 얕고 가운데 깊게)·물결 반짝임·연잎 셋(꽃 하나)·갈대 두 무더기.
// 1배 픽셀. 칸마다 광선으로 테두리 윗면/옆면/안쪽 턱/수면을 찾아 칠함(그림을 늘이거나 줄이지 않음). 보라 없음.
// 앵커 [ax, ay] = 원점 칸 마름모의 위 꼭짓점이 놓이는 PNG 픽셀.
import { Canvas, hex } from './px.mjs';
import { outline } from './iso.mjs';

const N = 3, S = N * 16; // 3칸 = 48 월드 단위
const C = {
  line: '#262b31',
  rimT: ['#b9b6a8', '#a39f91', '#8d897c'], rimS: '#6c695e', rimSD: '#55534b', mortar: '#5f5c52', lip: '#3a4644',
  deep: '#1f5662', mid: '#2a6e78', shal: '#3c8a8c', edge: '#58a39c', glint: '#a8dcd2', glintD: '#7cc2ba',
  padD: '#2f5f2c', pad: '#4f8f3f', padL: '#78b058', petal: '#f4dfe0', petalD: '#e2b8bc', core: '#f0c64a',
  reed: '#5f8a34', reedL: '#8db44a', reedD: '#44692a', tail: '#6b4526', tailL: '#8a5d34'
};
const hsh = (a, b, s = 1) => { let h = (a * 374761393 + b * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const CX = S / 2, CY = S / 2;
// 둥근 네모(초타원)에 살짝 물결진 둘레
const rad = (dx, dy) => Math.pow(Math.abs(dx) ** 3.2 + Math.abs(dy) ** 3.2, 1 / 3.2);
const wob = (dx, dy) => { const a = Math.atan2(dy, dx); return 1 + 0.035 * Math.sin(3 * a + 0.7) + 0.025 * Math.sin(5 * a + 2.1); };
const R_OUT = 22.5, R_IN = 18.2, RIM_Z = 2.5, WATER_Z = -1;
const rr = (X, Y) => rad(X - CX, Y - CY) / wob(X - CX, Y - CY);
const inRim = (X, Y) => { const r = rr(X, Y); return r <= R_OUT && r > R_IN; };
const inWater = (X, Y) => rr(X, Y) <= R_IN;

export function pondSprite() {
  const W = 4 * S + 8, H = 2 * S + 16, ax = 2 * S + 4, ay = 6;
  const cv = new Canvas(W, H);
  const col = (c) => hex(c);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const sx = px + 0.5 - ax, sy = py + 0.5 - ay;
    let hit = null;
    for (let z = RIM_Z + 0.5; z >= WATER_Z; z -= 0.25) {
      const X = (sx / 2 + sy + z) / 2, Y = (sy + z - sx / 2) / 2;
      if (X < 0 || Y < 0 || X > S || Y > S) continue;
      if (z <= RIM_Z && inRim(X, Y)) { hit = { k: z > RIM_Z - 0.3 ? 'top' : 'side', X, Y, z }; break; }
      if (z <= WATER_Z + 0.01 && inWater(X, Y)) { hit = { k: 'water', X, Y }; break; }
    }
    if (!hit) continue;
    const { X, Y } = hit, dx = X - CX, dy = Y - CY;
    if (hit.k === 'top') {
      // 돌: 둘레 각도로 나눈 돌덩이 + 줄눈, 안쪽(물 쪽) 가장자리는 밝게
      const a = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI), n = 22, f = a * n, i = Math.floor(f), fr = f - i;
      const r = rr(X, Y), t = (r - R_IN) / (R_OUT - R_IN);
      if (fr < 0.07 || Math.abs(t - 0.5) < 0.06 && hsh(i, 3) % 3 === 0) { cv.set(px, py, col(C.mortar)); continue; }
      const tone = hsh(i, 7) % 3, lit = t < 0.35 ? Math.max(0, tone - 1) : t > 0.8 ? Math.min(2, tone + 1) : tone;
      cv.set(px, py, col(C.rimT[lit]));
    } else if (hit.k === 'side') {
      const inner = rr(X, Y) < (R_IN + R_OUT) / 2; // 안쪽 턱(물 위로 보이는 먼 쪽 벽)
      cv.set(px, py, col(inner ? C.lip : (dx > dy ? C.rimS : C.rimSD)));
    } else {
      const r = rr(X, Y), d = R_IN - r; // 테두리에서 떨어진 정도
      let c = d < 1.2 ? C.lip : d < 3.2 ? C.edge : d < 7 ? C.shal : d < 11 ? C.mid : C.deep;
      if (d >= 1.2 && d < 3.2 && (dx + dy) > 6) c = C.shal; // 앞쪽 가장자리는 덜 밝게
      // 물결 반짝임: 화면 가로 짧은 줄
      const gy = Math.floor(py / 3), g = hsh(gy, Math.floor(px / 9), 11);
      if (d > 3 && py % 3 === 0 && g % 7 === 0 && (px % 9) < 3 + (g >>> 8) % 3) c = (g >>> 4) % 2 ? C.glint : C.glintD;
      cv.set(px, py, col(c));
    }
  }
  // 연잎(수면 위 평평한 타원 + 갈라진 틈), 꽃 하나
  const toScr = (X, Y, Z = WATER_Z) => [Math.round(ax + 2 * (X - Y)), Math.round(ay + X + Y - Z)];
  const pads = [[17, 30, 3.6, 0.6, true], [30, 19, 3.0, 2.4, false], [26, 31, 2.4, 4.0, false]];
  for (const [PX, PY, R, rot, flower] of pads) {
    for (let v = -R; v <= R; v += 0.25) for (let u = -R; u <= R; u += 0.25) {
      const d = Math.hypot(u, v); if (d > R) continue;
      const a = Math.atan2(v, u) - rot; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32 && d > 0.6) continue; // 틈
      const [x, y] = toScr(PX + u, PY + v);
      cv.set(x, y, col(d > R - 0.6 ? C.padD : (u + v) < -R * 0.5 ? C.padL : C.pad));
    }
    const [cx, cy] = toScr(PX, PY);
    cv.set(cx - 1, cy - 1, col(C.padL)); // 잎맥 빛
    if (flower) {
      const F = ['.pp.', 'pPPp', 'PccP', '.PP.'], P = { p: C.petal, P: C.petalD, c: C.core };
      F.forEach((row, j) => [...row].forEach((ch, i) => { if (P[ch]) cv.set(cx - 2 + i, cy - 4 + j, col(P[ch])); }));
    }
  }
  outline(cv, C.line);
  // 갈대 두 무더기(테두리 안쪽, 옆 꼭짓점 쪽): 줄기 + 부들 이삭 (외곽선 뒤에 그려 가늘게)
  const clump = (X, Y, seed) => {
    const [bx, by] = toScr(X, Y, 0);
    const stems = [[-3, 9, 0], [-1, 12, 1], [1, 10, -1], [3, 7, 1], [0, 6, 0]];
    stems.forEach(([ox, h, lean], k) => {
      for (let j = 0; j < h; j++) { const x = bx + ox + (j > h * 0.6 ? lean : 0); cv.set(x, by - j, col(j < 2 ? C.reedD : (k + j) % 4 === 0 ? C.reedL : C.reed)); }
      if (k === 1 || (k === 2 && seed)) { const x = bx + ox + lean; for (let j = 0; j < 3; j++) { cv.set(x, by - h - j, col(j === 2 ? C.tailL : C.tail)); cv.set(x + 1, by - h - j, col(C.line)); } cv.set(x, by - h - 3, col(C.reedD)); }
    });
    for (let i = -4; i <= 4; i++) cv.set(bx + i, by + 1, col(C.reedD)); // 밑동 그늘
  };
  clump(6, 40, 1);  // 왼쪽 꼭짓점 쪽
  clump(42, 9, 0);  // 오른쪽 꼭짓점 쪽
  return { cv, ax, ay, fx: N, fy: N, blocking: true, layer: 'floor', glows: [] };
}
