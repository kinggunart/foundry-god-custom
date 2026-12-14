// 길드 컨셉 에셋 빌더 — 원본 이미지는 건드리지 않고 public/assets/guild/ 에 새로 만든다.
//   node tools/guild-assets.mjs
// 필요: ImageMagick 7 (magick) 이 PATH 에 있어야 한다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_MAP = path.join(ROOT, 'public/assets/maps/guild_hq_map.jpg');
const SRC_SHEET = path.join(ROOT, 'public/assets/reference/guild_character_sheet_pixel_v2.png');
const OUT = path.join(ROOT, 'public/assets/guild');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'guild-assets-'));
fs.mkdirSync(path.join(OUT, 'chars'), { recursive: true });

const magick = (...args) => execFileSync('magick', args, { maxBuffer: 1 << 28 });

function readRGBA(file) {
  const [w, h] = magick('identify', '-format', '%w %h', file).toString().trim().split(' ').map(Number);
  const data = magick(file, '-depth', '8', 'rgba:-');
  return { w, h, data: new Uint8Array(data) };
}
function writeRGBA(img, file) {
  const raw = path.join(TMP, `raw_${Math.random().toString(36).slice(2)}.rgba`);
  fs.writeFileSync(raw, img.data);
  magick('-size', `${img.w}x${img.h}`, '-depth', '8', `rgba:${raw}`, file);
}
const dist = (d, i, c) => Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);
const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];

// ── 맵: 선명하게 → 색 정리 → 바깥 남색 배경만 투명 처리 ─────────────────────
function buildMap(scale) {
  const tmp = path.join(TMP, `map_${scale}.png`);
  const args = [SRC_MAP];
  if (scale !== 1) args.push('-filter', 'Lanczos', '-resize', `${scale * 100}%`);
  args.push('-unsharp', `0x${(1.1 * scale).toFixed(2)}+1.25+0`, '+dither', '-colors', '160', tmp);
  magick(...args);
  const img = readRGBA(tmp);
  const { w, h, data } = img;
  const BG = [26, 22, 45];
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    seen[p] = 1;
    if (dist(data, p * 4, BG) > 30) continue;
    data[p * 4 + 3] = 0;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  const name = scale === 1 ? 'map.png' : `map@${scale}.png`;
  writeRGBA(img, path.join(OUT, name));
  return { file: name, w, h };
}

// ── 캐릭터: 시트에서 잘라 원래 도트 격자(7px)로 복원 → 배경 잔여물 제거 → 외곽선 보강 ──
const CHARACTERS = [
  ['claude_architect', 0, 0], ['claude_knight', 1, 0], ['claude_scholar', 2, 0],
  ['gemini_mage', 0, 1], ['gemini_ranger', 1, 1], ['gemini_alchemist', 2, 1],
  ['codex_guardian', 0, 2], ['codex_gunner', 1, 2], ['codex_mechanic', 2, 2]
];
const PITCH = 7;
const SHEET_BG = [248, 238, 226];
const OUTLINE = [43, 26, 23];

function buildChar([key, col, row]) {
  const cut = path.join(TMP, `${key}_cut.png`);
  magick(SRC_SHEET, '-crop', `906x510+${col * 906}+${row * 510}`, '+repage',
    '-fuzz', '12%', '-fill', 'none', '-draw', 'color 5,5 floodfill', '-trim', '+repage',
    '-define', 'sample:offset=50', '-sample', `${(100 / PITCH).toFixed(4)}%`, cut);
  const img = readRGBA(cut);
  const { w, h, data } = img;
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3]);
  // 반투명 정리
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = data[i * 4 + 3] >= 128 ? 255 : 0;
  // 가장자리에 붙은 크림색 배경 잔여 픽셀 제거 (2회)
  for (let pass = 0; pass < 2; pass++) {
    const kill = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!data[i + 3]) continue;
      const edge = !A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1);
      if (edge && dist(data, i, SHEET_BG) < 46) kill.push(i);
    }
    kill.forEach((i) => { data[i + 3] = 0; });
  }
  // 외곽 픽셀이 밝으면 바깥쪽에 1px 외곽선 추가
  const add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (A(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!A(x + dx, y + dy)) continue;
      const j = ((y + dy) * w + x + dx) * 4;
      if (lum(data, j) > 70) { add.push((y * w + x) * 4); break; }
    }
  }
  add.forEach((i) => { data[i] = OUTLINE[0]; data[i + 1] = OUTLINE[1]; data[i + 2] = OUTLINE[2]; data[i + 3] = 255; });

  const out = path.join(OUT, 'chars', `${key}.png`);
  const tmp = path.join(TMP, `${key}_clean.png`);
  writeRGBA(img, tmp);
  magick(tmp, '-trim', '+repage', '-bordercolor', 'none', '-border', '1', out);
  // 발 위치: 맨 아래 5줄에 있는 불투명 픽셀들의 가로 중심
  const fin = readRGBA(out);
  let sx = 0, n = 0, bottom = 0;
  for (let y = fin.h - 1; y >= 0 && !bottom; y--) for (let x = 0; x < fin.w; x++) if (fin.data[(y * fin.w + x) * 4 + 3]) bottom = y;
  for (let y = bottom - 4; y <= bottom; y++) for (let x = 0; x < fin.w; x++) {
    if (fin.data[(y * fin.w + x) * 4 + 3]) { sx += x; n++; }
  }
  return { key, w: fin.w, h: fin.h, footX: Math.round(sx / Math.max(1, n)), footY: bottom };
}

const maps = [buildMap(1)];
const chars = CHARACTERS.map(buildChar);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ maps, chars }, null, 2));
fs.rmSync(TMP, { recursive: true, force: true });
console.log(JSON.stringify({ maps, chars }, null, 1));
