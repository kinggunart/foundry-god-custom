// 소품 전체 접촉 시트(검수용)
import { Canvas, preview } from './px.mjs';
import { PROPS, renderProp } from './props-src.mjs';
const keys = Object.keys(PROPS);
const items = keys.map(k => ({ k, ...renderProp(k) }));
const cols = 7, gap = 8;
let rows = [], row = [];
items.forEach((it, i) => { row.push(it); if (row.length === cols || i === items.length - 1) { rows.push(row); row = []; } });
const W = Math.max(...rows.map(r => r.reduce((s, it) => s + it.cv.w + gap, gap)));
const H = rows.reduce((s, r) => s + Math.max(...r.map(it => it.cv.h)) + gap, gap);
const sheet = new Canvas(W, H);
let y = gap;
for (const r of rows) { let x = gap; const rh = Math.max(...r.map(it => it.cv.h)); for (const it of r) { sheet.blit(it.cv, x, y + rh - it.cv.h); x += it.cv.w + gap; } y += rh + gap; }
preview(sheet, 3, '#3a5a54').save(process.argv[2]);
console.log(keys.join(' '));
