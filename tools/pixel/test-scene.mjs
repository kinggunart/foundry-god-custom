// 시안 확인용: 바닥 4×4 + 책상 + 의자 + 앉은 캐릭터
import { Canvas, preview } from './px.mjs';
import { scr, T } from './iso.mjs';
import { FLOORS } from './floors.mjs';
import { renderProp } from './props-src.mjs';
import { frame } from './build-chars.mjs';

const N = 4;
const cv = new Canvas(360, 240);
const ox = 180, oy = 70;
for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
  const u = (px + 0.5 - ox) / 2, v = py + 0.5 - oy;
  const X = (u + v) / 2, Y = (v - u) / 2;
  if (X < 0 || Y < 0 || X >= N * T || Y >= N * T) continue;
  const gx = Math.floor(X / T), gy = Math.floor(Y / T);
  cv.set(px, py, FLOORS.wood(gx, gy, Math.floor(X) - gx * T, Math.floor(Y) - gy * T));
}
const at = (gx, gy, p) => { const [sx, sy] = scr(gx * T, gy * T); cv.blit(p.cv, ox + sx - p.ox, oy + sy - p.oy); };
at(1, 1, renderProp('chair'));
const ch = frame('claude_architect', { sit: true });
{ const [sx, sy] = scr(1.5 * T, 1.5 * T); cv.blit(ch, ox + sx - 20, oy + sy - 44 - 6); }
at(1, 2, renderProp('desk'));
const st = frame('gemini_mage');
{ const [sx, sy] = scr(3.5 * T, 2.5 * T); cv.blit(st, ox + sx - 20, oy + sy - 44); }
preview(cv, 3, '#1d3a36').save(process.argv[2]);
