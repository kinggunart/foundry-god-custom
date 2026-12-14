// 편의시설 소품 빌드: amenity-src.mjs의 원본 → public/assets/guild/px/amenity_props/<room>/*.png + amenity_props.json
// 실행: node tools/pixel/build-amenity-props.mjs [--preview 폴더]
//   --preview: 방마다 바닥·벽·소품·길드원을 합친 장면(1×·2×)과 낱개 소품 목록(sheet_src.json, 라벨은 python으로)을 그 폴더에 저장
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Canvas, hex, preview } from './px.mjs';
import { box, outline, propCanvas, trim, scr, T, decal } from './iso.mjs';
import { AP, LINE } from './amenity-src.mjs';
import { ROOMS_SPEC, FLOORS, WALLS, DECALS } from './amenity-rooms.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'public/assets/guild/px/amenity_props');

// ── 소품 그리기 ──────────────────────────────────────────
export function renderAP(key, frame) {
  const p = AP[key];
  const { cv, ox, oy } = propCanvas(p.fx, p.fy, p.h, 16);
  p.draw(cv, ox, oy, frame);
  outline(cv, LINE);
  if (p.post) p.post(cv, ox, oy, frame);
  return trim(cv, ox, oy);
}

// 보라 금지 검사: 색상 255–320°, 채도 차 30 이상
function purpleCount(cv) {
  let n = 0;
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
    const [r, g, b, a] = cv.get(x, y);
    if (!a) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 30) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    if (h >= 255 && h <= 320) n++;
  }
  return n;
}
// 반투명 픽셀 검사
const semiCount = (cv) => { let n = 0; for (let i = 3; i < cv.d.length; i += 4) if (cv.d[i] && cv.d[i] < 255) n++; return n; };

// ── PNG 읽기 (길드원 미리보기용, 8비트 RGBA·비인터레이스만) ─────
function readPNG(file) {
  const buf = fs.readFileSync(file);
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp;
  const out = new Canvas(w, h), prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      cur[i] = (line[i] + [0, a, b, (a + b) >> 1, pr][f]) & 255;
    }
    for (let x = 0; x < w; x++) out.set(x, y, [cur[x * bpp], cur[x * bpp + 1], cur[x * bpp + 2], bpp === 4 ? cur[x * bpp + 3] : 255]);
    cur.copy(prev);
  }
  return out;
}

// ── 빌드 ─────────────────────────────────────────────────
export function build() {
  fs.mkdirSync(OUT, { recursive: true });
  const sprites = {}, problems = [];
  const json = {
    version: 1,
    tile: T,
    projection: 'map_v3와 같음: sx = 2(X−Y), sy = X+Y−Z (월드 단위, 타일 1칸 = 16단위 = 64×32px). 길드원 도트는 맵 2배(CS=2).',
    placement: '소품 원점 = 발밑 칸의 뒤 모서리(월드 X=gx·16, Y=gy·16, Z=0). PNG에서 그 점의 위치가 anchor. 맵 좌표: x = OX + 32(gx−gy) − anchor[0], y = OY + 16(gx+gy) − anchor[1]. statics 항목은 { img, x, y, w, h, fp: [gx, gx+fx, gy, gy+fy] }.',
    fields: {
      footprint: '[fx, fy] 타일 수 (fx = +X 쪽, fy = +Y 쪽)',
      blocking: 'true = 발밑 전부 막힘, false = 안 막힘, 배열 = y행마다 문자열(x마다 1 막힘 / 0 열림)',
      layer: "'static' = 다른 정적과 위상 정렬하는 스프라이트 / 'floor' = 바닥(bg)에 구워 넣음(낮아서 길드원을 가리지 않음)",
      glows: '[{ dx, dy, z, r, c }] dx·dy = 소품 원점에서 타일 단위(맵 glows의 gx = 소품 gx + dx), z 높이 단위, r 반지름 px, c "r,g,b"',
      frames: '애니메이션이 있는 소품: 파일 이름 배열(같은 anchor), ms = 한 장 시간'
    },
    sprites: {}, decals: {}, floors: {}, walls: {}, rooms: {}
  };
  for (const [key, p] of Object.entries(AP)) {
    const frames = p.frames ? p.frames.n : 1;
    const files = [];
    let first = null;
    for (let f = 0; f < frames; f++) {
      const s = renderAP(key, f);
      if (!first) first = s;
      const name = frames > 1 ? `${key}_${f}.png` : `${key}.png`;
      const rel = `${p.room}/${name}`;
      s.cv.save(path.join(OUT, rel));
      files.push(rel);
      const pc = purpleCount(s.cv), sc = semiCount(s.cv);
      if (pc) problems.push(`${key}: 보라 픽셀 ${pc}`);
      if (sc) problems.push(`${key}: 반투명 픽셀 ${sc}`);
      if (s.ox !== first.ox || s.oy !== first.oy) problems.push(`${key}: 프레임 원점 다름`);
      sprites[frames > 1 ? `${key}_${f}` : key] = s;
    }
    json.sprites[key] = {
      room: p.room, file: files[0], w: first.cv.w, h: first.cv.h, anchor: [first.ox, first.oy],
      footprint: [p.fx, p.fy], blocking: p.blocking, layer: p.layer, glows: p.glows,
      ...(p.frames ? { frames: files, ms: p.frames.ms } : {}), note: p.note
    };
  }
  // 벽 데칼(손 그리드): 맵 빌더가 decal(cv, OX, OY, face, plane, a0, c0, rows, palette)로 바로 붙임
  for (const [key, d] of Object.entries(DECALS)) {
    const cv = new Canvas(d.rows[0].length + 2, d.rows.length + 2);
    d.rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') cv.set(i + 1, j + 1, hex(d.pal[k])); }));
    cv.save(path.join(OUT, `${d.room}/decal_${key}.png`));
    json.decals[key] = { room: d.room, file: `${d.room}/decal_${key}.png`, size: [d.rows[0].length, d.rows.length], rows: d.rows, palette: d.pal, glow: d.glow || null, note: d.note };
    if (purpleCount(cv)) problems.push(`decal ${key}: 보라`);
  }
  // 바닥 타일: 한 칸 마름모 PNG(주기 전체) + 텍셀 그리드(16단위/칸)
  for (const [key, f] of Object.entries(FLOORS)) {
    const [tw, th] = f.period;
    const cv = new Canvas((tw + th) * 32, (tw + th) * 16);
    const oxf = th * 32;
    for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
      const u = (px + 0.5 - oxf) / 2, v = py + 0.5, X = (u + v) / 2, Y = (v - u) / 2;
      if (X < 0 || Y < 0 || X >= tw * T || Y >= th * T) continue;
      cv.set(px, py, hex(f.pal[f.rows[Math.floor(Y)][Math.floor(X)]]));
    }
    cv.save(path.join(OUT, `${f.room}/floor_${key}.png`));
    json.floors[key] = { room: f.room, file: `${f.room}/floor_${key}.png`, period: f.period, texel: '1 문자 = 1 월드 단위, 행 = Y, 열 = X. 색 = palette[rows[(gy%th)*16+v][(gx%tw)*16+u]]', rows: f.rows, palette: f.pal, note: f.note };
    if (purpleCount(cv)) problems.push(`floor ${key}: 보라`);
  }
  // 벽: 미리보기 PNG(뒤 벽 + 옆 벽 모서리) + 설명
  for (const [key, w] of Object.entries(WALLS)) {
    const { cv, ox, oy } = propCanvas(3, 3, w.h + 4);
    box(cv, ox, oy, { x0: 0, x1: 48, y0: -6, y1: 0, z0: 0, z1: w.h }, w.tex);
    box(cv, ox, oy, { x0: -6, x1: 0, y0: -6, y1: 48, z0: 0, z1: w.h }, w.tex);
    outline(cv, LINE);
    const s = trim(cv, ox, oy);
    s.cv.save(path.join(OUT, `${w.room}/wall_${key}.png`));
    json.walls[key] = { room: w.room, file: `${w.room}/wall_${key}.png`, height: w.h, module: 'tools/pixel/amenity-rooms.mjs → WALLS.' + key + '.tex (map_v3 wallTex와 같은 (face, a, c, info) 함수)', note: w.note };
    if (purpleCount(s.cv)) problems.push(`wall ${key}: 보라`);
  }
  for (const [room, r] of Object.entries(ROOMS_SPEC)) {
    json.rooms[room] = {
      name: r.name, size: r.size, floor: r.floor, floorAlt: r.floorAlt || null, floorMask: r.floorMask || null, wall: r.wall, outdoor: !!r.outdoor,
      layout: r.layout.map(([key, gx, gy]) => ({ key, gx, gy })),
      wallDecals: (r.decals || []).map(([key, face, a0, c0]) => ({ key, face, a0, c0 })),
      spots: r.spots.map((s) => ({ ...s }))
    };
  }
  fs.writeFileSync(path.join(OUT, 'amenity_props.json'), JSON.stringify(json, null, 1));
  return { json, sprites, problems };
}

// ── 방 장면 미리보기 ─────────────────────────────────────
const CHAR_DIR = path.join(ROOT, 'public/assets/guild/px/chars_v5');
const CH = JSON.parse(fs.readFileSync(path.join(CHAR_DIR, 'chars.json'), 'utf8'));
const charImg = {};
const charFrame = (cls, name) => {
  charImg[cls] ||= readPNG(path.join(CHAR_DIR, cls + '.png'));
  const i = CH.frames.indexOf(name), img = charImg[cls], f = new Canvas(36, 36);
  for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) f.set(x, y, img.get(i * 36 + x, y));
  return f;
};
// 길드원을 2배로 찍기 (발 = [18,29])
function drawChar(cv, X, Y, f, { flip = false, cut = 36, sink = 0 } = {}) {
  for (let y = 0; y < cut; y++) for (let x = 0; x < 36; x++) {
    const c = f.get(flip ? 35 - x : x, y);
    if (!c[3]) continue;
    for (let k = 0; k < 4; k++) cv.set(X - 36 + x * 2 + (k & 1), Y - 58 + sink + y * 2 + (k >> 1), c);
  }
}
function behind(A, B) {
  if (A.fp[1] <= B.fp[0]) return true;
  if (B.fp[1] <= A.fp[0]) return false;
  if (A.fp[3] <= B.fp[2]) return true;
  if (B.fp[3] <= A.fp[2]) return false;
  return (A.fp[0] + A.fp[2]) < (B.fp[0] + B.fp[2]);
}
const overlap = (A, B) => A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h;
function topo(list) {
  const n = list.length, adj = Array.from({ length: n }, () => []), indeg = Array(n).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (!overlap(list[i], list[j])) continue;
    const [a, b] = behind(list[i], list[j]) ? [i, j] : [j, i];
    adj[a].push(b); indeg[b]++;
  }
  const ready = []; for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
  const order = [];
  while (ready.length) { ready.sort((a, b) => list[a].fp[0] + list[a].fp[2] - list[b].fp[0] - list[b].fp[2]); const i = ready.shift(); order.push(i); for (const j of adj[i]) if (!--indeg[j]) ready.push(j); }
  if (order.length !== n) throw new Error('정렬 순환');
  return order.map((i) => list[i]);
}
const CLASSES = Object.keys(CH.classes);
export function scene(room, sprites, castSeed = 0) {
  const r = ROOMS_SPEC[room];
  const [GW, GH] = r.size, WH = WALLS[r.wall].h, M = 12;
  const OX = GH * 32 + M + 8, OY = WH + M + 4;
  const cv = new Canvas((GW + GH) * 32 + 2 * M + 16, (GW + GH) * 16 + WH + 2 * M + 18);
  const floorAt = (gx, gy) => (r.floorMask ? r.floorMask[gy][gx] : '0');
  // 받침 석판(섬 테두리)
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    box(cv, OX, OY, { x0: gx * T, x1: gx * T + T, y0: gy * T, y1: gy * T + T, z0: -12, z1: 0 }, (f, a, c) => (f === 'top' ? null
      : f === 'left' ? (c === -1 ? r.slab[3] : (a + c) % 16 === 0 ? r.slab[2] : r.slab[0]) : (c === -1 ? r.slab[0] : (a - c) % 16 === 0 ? r.slab[2] : r.slab[1])));
  }
  for (let py = 0; py < cv.h; py++) for (let px = 0; px < cv.w; px++) {
    const u = (px + 0.5 - OX) / 2, v = py + 0.5 - OY, X = (u + v) / 2, Y = (v - u) / 2;
    if (X < 0 || Y < 0 || X >= GW * T || Y >= GH * T) continue;
    const gx = Math.floor(X / T), gy = Math.floor(Y / T);
    const f = FLOORS[floorAt(gx, gy) === '1' ? r.floorAlt : r.floor];
    const [tw, th] = f.period;
    const k = f.rows[(gy % th) * T + (Math.floor(Y) - gy * T)][(gx % tw) * T + (Math.floor(X) - gx * T)];
    cv.set(px, py, hex(f.pal[k]));
  }
  // 바닥에 굽는 소품
  const placed = r.layout.map(([key, gx, gy], i) => ({ key, gx, gy, i }));
  for (const p of placed.filter((q) => AP[q.key].layer === 'floor')) {
    const s = sprites[AP[p.key].frames ? p.key + '_0' : p.key];
    const [sx, sy] = scr(p.gx * T, p.gy * T);
    cv.blit(s.cv, OX + sx - s.ox, OY + sy - s.oy);
  }
  // 뒤 벽(Y=0, 왼쪽 면) + 옆 벽(X=0, 오른쪽 면)
  const W = WALLS[r.wall];
  if (!r.outdoor || W.always) {
    box(cv, OX, OY, { x0: 0, x1: GW * T, y0: -6, y1: 0, z0: 0, z1: WH }, W.tex);
    box(cv, OX, OY, { x0: -6, x1: 0, y0: -6, y1: GH * T, z0: 0, z1: WH }, W.tex);
    for (const [key, face, a0, c0] of r.decals || []) { const d = DECALS[key]; decal(cv, OX, OY, face, 0, a0, c0, d.rows, d.pal); }
  }
  outline(cv, LINE);
  // 정적 + 길드원
  const items = [];
  for (const p of placed.filter((q) => AP[q.key].layer !== 'floor')) {
    const s = sprites[AP[p.key].frames ? p.key + '_0' : p.key], d = AP[p.key];
    const [sx, sy] = scr(p.gx * T, p.gy * T);
    items.push({ id: 'p' + p.i, cv: s.cv, x: OX + sx - s.ox, y: OY + sy - s.oy, w: s.cv.w, h: s.cv.h, fp: [p.gx, p.gx + d.fx, p.gy, p.gy + d.fy] });
  }
  const sorted = topo(items);
  const cast = r.spots.filter((s) => s.preview);
  const chars = cast.map((s, i) => {
    const cls = s.cls || CLASSES[(i * 3 + castSeed) % CLASSES.length];
    const [sx, sy] = scr((s.tx + 0.5) * T, (s.ty + 0.5) * T);
    return { s, cls, X: OX + sx, Y: OY + sy };
  });
  const paint = (c) => {
    const s = c.s;
    if (s.pose === 'soak') { drawChar(cv, c.X, c.Y, charFrame(c.cls, 'down'), { cut: 22, sink: 10 }); const wy = c.Y - 58 + 10 + 44 - 1; for (let x = -18; x < 18; x++) cv.set(c.X + x, wy, hex('#bff4f4')); for (let x = -16; x < -10; x++) cv.set(c.X + x, wy, hex('#ffffff')); return; }
    const fname = s.frame || (s.type === 'seat' ? (s.face === 'up' ? 'up_sit' : 'down_sit') : (s.face === 'up' ? 'up' : 'down'));
    drawChar(cv, c.X, c.Y - (s.type === 'seat' ? s.lift || 0 : 0), charFrame(c.cls, fname), { flip: s.dir === 'left' });
  };
  // 앉는 자리: 그 소품 바로 다음. 서는 자리: 칸 1×1로 같이 정렬
  const standItems = chars.filter((c) => c.s.type !== 'seat' || c.s.prop == null).map((c) => ({ char: c, x: c.X - 36, y: c.Y - 58, w: 72, h: 60, fp: [c.s.tx + 0.05, c.s.tx + 0.95, c.s.ty + 0.05, c.s.ty + 0.95] }));
  const all = topo([...sorted, ...standItems]);
  for (const it of all) {
    if (it.char) { paint(it.char); continue; }
    cv.blit(it.cv, it.x, it.y);
    chars.filter((c) => c.s.type === 'seat' && c.s.prop != null && 'p' + c.s.prop === it.id).forEach(paint);
  }
  return cv;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { json, sprites, problems } = build();
  console.log(`sprites ${Object.keys(json.sprites).length} decals ${Object.keys(json.decals).length} floors ${Object.keys(json.floors).length} walls ${Object.keys(json.walls).length} rooms ${Object.keys(json.rooms).length}`);
  console.log(problems.length ? '문제: ' + problems.join(' / ') : '보라·반투명 없음');
  const pi = process.argv.indexOf('--preview');
  if (pi > 0) {
    const dir = process.argv[pi + 1];
    fs.mkdirSync(dir, { recursive: true });
    Object.keys(ROOMS_SPEC).forEach((room, i) => {
      const cv = scene(room, sprites, i);
      preview(cv, 1, '#0b0a10').save(path.join(dir, `scene_${room}_1x.png`));
      preview(cv, 2, '#0b0a10').save(path.join(dir, `scene_${room}_2x.png`));
    });
    // 낱개 목록: python 라벨 시트용
    const list = Object.entries(json.sprites).map(([k, s]) => ({ key: k, room: s.room, file: path.join(OUT, s.file) }));
    for (const [k, d] of Object.entries(json.decals)) list.push({ key: 'decal ' + k, room: d.room, file: path.join(OUT, d.file) });
    for (const [k, f] of Object.entries(json.floors)) list.push({ key: 'floor ' + k, room: f.room, file: path.join(OUT, f.file) });
    for (const [k, w] of Object.entries(json.walls)) list.push({ key: 'wall ' + k, room: w.room, file: path.join(OUT, w.file) });
    fs.writeFileSync(path.join(dir, 'sheet_src.json'), JSON.stringify(list, null, 1));
    console.log('preview →', dir);
  }
}
