// 도트 그리드 → PNG 도구. 문자 하나 = 픽셀 하나. 축소·필터 없음.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

export function hex(c) {
  if (!c || c === 'transparent') return [0, 0, 0, 0];
  const h = c.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

export class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]; const i = (y * this.w + x) * 4; return [...this.d.slice(i, i + 4)]; }
  set(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c || c[3] === 0) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = c[3];
  }
  clear(x, y) { const i = (y * this.w + x) * 4; this.d[i + 3] = 0; }
  // 다른 캔버스를 (dx,dy)에 덮어 그림. flip=true면 좌우 반전.
  blit(src, dx, dy, flip = false) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.get(flip ? src.w - 1 - x : x, y);
      if (c[3]) this.set(dx + x, dy + y, c);
    }
  }
  png() { return encodePNG(this.w, this.h, this.d); }
  save(file) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, this.png()); }
}

// rows: 문자열 배열, pal: {문자: '#rrggbb'}. '.'과 ' '는 투명.
export function grid(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length));
  const cv = new Canvas(w, rows.length);
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const k = r[x];
      if (k === '.' || k === ' ') continue;
      if (!(k in pal)) throw Error(`팔레트에 없는 문자 '${k}' (행 ${y}: ${r})`);
      cv.set(x, y, hex(pal[k]));
    }
  });
  return cv;
}

// 왼쪽 절반만 쓴 행을 좌우 대칭으로 펼친다. odd=true면 가운데 열을 공유.
export function mirrorRows(rows, odd = false) {
  return rows.map((r) => r + [...r].reverse().join('').slice(odd ? 1 : 0));
}

// 행 배열의 특정 위치 문자를 바꾼다 (비대칭 디테일용). edits: [[x,y,'k'], ...]
export function patch(rows, edits) {
  const out = rows.map((r) => [...r]);
  for (const [x, y, k] of edits) {
    for (let i = 0; i < k.length; i++) out[y][x + i] = k[i];
  }
  return out.map((r) => r.join(''));
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// 미리보기: 정수 배율 최근접 확대 + 배경색
export function preview(cv, scale, bg = '#20302e') {
  const out = new Canvas(cv.w * scale, cv.h * scale);
  const b = hex(bg);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    const c = cv.get((x / scale) | 0, (y / scale) | 0);
    out.set(x, y, c[3] ? c : b);
  }
  return out;
}
