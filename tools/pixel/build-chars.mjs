// 길드원 스프라이트 시트 빌드.
//   node tools/pixel/build-chars.mjs            → public/assets/guild/px/chars/*.png + chars.json
//   node tools/pixel/build-chars.mjs --preview P → 4배 확대 미리보기 시트
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, grid, mirrorRows, patch, preview } from './px.mjs';
import * as SRC from './chars-src.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'public/assets/guild/px/chars');
export const W = 40, H = 46, FOOT = [20, 44];

const RACES = {
  claude: {
    pal: { H: '#ffdba3', A: '#ffb36b', B: '#f0843a', C: '#c65a2b', D: '#8a3a24', e: '#5a2e1e', E: '#d08a44' },
    front: SRC.FOX_HEAD_FRONT, back: SRC.FOX_HEAD_BACK, headX: 6, eyes: [[5, 15], [19, 15]], tail: SRC.FOX_TAIL
  },
  gemini: {
    pal: { H: '#f6fbff', A: '#dbe9fb', B: '#aecbee', C: '#7f9fd6', D: '#5a6fae', e: '#2b4a8a', E: '#6fb4f0' },
    front: SRC.ELF_HEAD_FRONT, back: SRC.ELF_HEAD_BACK, headX: 3, eyes: [[8, 15], [22, 15]]
  },
  codex: {
    pal: { H: '#d8ffe4', A: '#8de8ac', B: '#45c07c', C: '#2a8a5c', D: '#1a5a44', v: '#16252c', g: '#8ffcf2', G: '#3fd6c8',
      S: '#eef3f6', s: '#b4c2ce', t: '#6c7a8e' },
    front: SRC.MECH_HEAD_FRONT, back: SRC.MECH_HEAD_BACK, headX: 6, eyes: null
  }
};
const GOLD = { 4: '#ffe18c', 5: '#d39a3e', 6: '#8a5a24' };
const ITEM_PAL = { p: '#f6edd6', q: '#d8c8a2', x: '#b77a45', y: '#7a4a2a', z: '#f4f0dc', g: '#9ff0ff', G: '#46a8e8', H: '#ffffff' };
export const CLASSES = {
  claude_architect: { race: 'claude', item: 'scroll', label: '설계사', pal: { 1: '#8fd0ec', 2: '#4f97c8', 3: '#2f5f8f', ...GOLD } },
  claude_knight: { race: 'claude', item: 'sword', label: '기사', pal: { 1: '#ff9a88', 2: '#d9483b', 3: '#8e2a2a', 4: '#eef3f6', 5: '#a9b7c4', 6: '#66748a' } },
  claude_scholar: { race: 'claude', item: 'book', label: '학자', glasses: true, pal: { 1: '#d3e08f', 2: '#93ab52', 3: '#5a6e34', 4: '#ffe18c', 5: '#b8483e', 6: '#7a2a2a' } },
  gemini_mage: { race: 'gemini', item: 'staff', label: '마법사', pal: { 1: '#b4dcff', 2: '#5a9be8', 3: '#3a5fb0', ...GOLD } },
  gemini_ranger: { race: 'gemini', item: 'bow', label: '레인저', pal: { 1: '#b0e48e', 2: '#5aa850', 3: '#356e3a', 4: '#e2b479', 5: '#a06a3a', 6: '#6a4024' } },
  gemini_alchemist: { race: 'gemini', item: 'flask', label: '연금술사', pal: { 1: '#f9c4d8', 2: '#d9709a', 3: '#9a3f66', ...GOLD, g: '#c4ff9a', G: '#4fc25a' } },
  codex_guardian: { race: 'codex', item: 'shield', label: '수호자', pal: { 1: '#eef3f6', 2: '#a9b7c4', 3: '#66748a', 4: '#a6f0c0', 5: '#45c07c', 6: '#2a8a5c' } },
  codex_gunner: { race: 'codex', item: 'rifle', label: '총잡이', pal: { 1: '#6f7c8a', 2: '#46505e', 3: '#2a313c', 4: '#ffd36b', 5: '#e0962a', 6: '#9a5a1a' } },
  codex_mechanic: { race: 'codex', item: 'wrench', label: '정비공', goggles: true, pal: { 1: '#ffd488', 2: '#e8a23a', 3: '#a8681e', 4: '#cfd8de', 5: '#8a98a6', 6: '#56626e' } }
};

function headRows(race, back) {
  let rows = mirrorRows(back ? race.back : race.front);
  if (!back && race.eyes) {
    // 오른눈 하이라이트를 왼쪽 위로 (빛 방향 통일)
    const [rx, ry] = race.eyes[1];
    rows = patch(rows, [[rx, ry + 1, 'wee']]);
  }
  return rows;
}
function legsRows(lift) {
  const full = mirrorRows(SRC.LEGS);
  const out = full.map((r) => r.split(''));
  const raise = (x0, x1) => {
    for (let y = 0; y < out.length; y++) for (let x = x0; x < x1; x++) out[y][x] = y + 1 < out.length ? full[y + 1][x] : '.';
  };
  if (lift === 1) raise(0, 10);
  if (lift === 2) raise(10, 20);
  return out.map((r) => r.join(''));
}

export function frame(classKey, { back = false, lift = 0, bob = 0, blink = false, sit = false } = {}) {
  const cls = CLASSES[classKey];
  const race = RACES[cls.race];
  const pal = { ...SRC.BASE_PAL, ...ITEM_PAL, ...race.pal, ...cls.pal };
  const cv = new Canvas(W, H);
  const top = 4 + bob + (sit ? 3 : 0);
  const bodyY = top + 23, legsY = bodyY + 11;
  const head = grid(headRows(race, back), pal);
  const body = grid(mirrorRows(back ? SRC.BODY_BACK : SRC.BODY_FRONT), pal);
  const legs = grid(legsRows(lift), pal);
  const item = SRC.ITEMS[cls.item];
  const itemCv = grid(item.rows, pal);
  const ix = back ? W - item.at[0] - itemCv.w : item.at[0];
  const iy = item.at[1] + bob + (sit ? 3 : 0);
  const tail = race.tail ? grid(race.tail, pal) : null;

  if (tail && !back) cv.blit(tail, 3, bodyY - 5, true);
  if (back) cv.blit(itemCv, ix, iy, true);
  if (!sit) cv.blit(legs, 10, legsY);
  cv.blit(body, 10, bodyY);
  cv.blit(head, race.headX, top);
  if (!back) cv.blit(itemCv, ix, iy);
  if (tail && back) cv.blit(tail, W - 3 - tail.w, bodyY - 5);

  if (!back && race.eyes) {
    const hx = race.headX;
    if (blink) {
      const closed = grid(['SSSS', 'SSSS', 'SSSS', 'kkkk'], pal);
      for (const [ex, ey] of race.eyes) cv.blit(closed, hx + ex, top + ey);
    }
    if (cls.glasses) {
      const g = grid(['oooooo', 'o....o', 'o....o', 'o....o', 'oooooo'], pal);
      for (const [ex, ey] of race.eyes) cv.blit(g, hx + ex - 1, top + ey);
      cv.blit(grid(['oooooooo'], pal), hx + race.eyes[0][0] + 5, top + race.eyes[0][1] + 1);
    }
  }
  if (cls.goggles && !back) {
    const gg = grid(['.oooo..oooo.', 'oNggNooNggNo', 'oNgGNooNgGNo', '.oooo..oooo.'], pal);
    cv.blit(gg, race.headX + 8, top + 6);
  }
  return cv;
}

// 시트 프레임 순서 (가로 한 줄)
export const FRAMES = [
  ['down', {}], ['down_walk1', { lift: 1, bob: 1 }], ['down_walk2', { lift: 2, bob: 1 }], ['down_blink', { blink: true }],
  ['down_sit', { sit: true }], ['up', { back: true }], ['up_walk1', { back: true, lift: 1, bob: 1 }], ['up_walk2', { back: true, lift: 2, bob: 1 }],
  ['up_sit', { back: true, sit: true }], ['down_sit_blink', { sit: true, blink: true }]
];

export function buildAll() {
  fs.mkdirSync(OUT, { recursive: true });
  const meta = { frameW: W, frameH: H, foot: FOOT, frames: FRAMES.map(([n]) => n), classes: {} };
  for (const key of Object.keys(CLASSES)) {
    const sheet = new Canvas(W * FRAMES.length, H);
    FRAMES.forEach(([, opt], i) => sheet.blit(frame(key, opt), i * W, 0));
    sheet.save(path.join(OUT, `${key}.png`));
    meta.classes[key] = { race: CLASSES[key].race, label: CLASSES[key].label };
  }
  fs.writeFileSync(path.join(OUT, 'chars.json'), JSON.stringify(meta, null, 2));
  return meta;
}

const MAIN = process.argv[1]?.endsWith('build-chars.mjs');
const pv = process.argv.indexOf('--preview');
const meta = MAIN ? buildAll() : null;
if (MAIN) console.log('chars:', Object.keys(meta.classes).length, 'frames:', meta.frames.length);
if (MAIN && pv > 0) {
  const keys = Object.keys(CLASSES);
  const cols = 6;
  const sheet = new Canvas(W * cols, H * keys.length);
  keys.forEach((k, r) => [{}, { lift: 1, bob: 1 }, { lift: 2, bob: 1 }, { blink: true }, { back: true }, { sit: true }]
    .forEach((o, c) => sheet.blit(frame(k, o), c * W, r * H)));
  preview(sheet, 3, '#2f4f4a').save(process.argv[pv + 1]);
}
