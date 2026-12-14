// 길드원 캐릭터 v3 빌드 (저해상도·굵은 실루엣). 기존 v1(build-chars.mjs)은 그대로 둔다.
//   node tools/pixel/build-chars3.mjs --preview OUT.png   → 시안 시트만 (게임 파일 안 건드림)
//   node tools/pixel/build-chars3.mjs --out DIR            → DIR/{key}.png + chars.json
import fs from 'node:fs';
import path from 'node:path';
import { Canvas, grid, preview, hex } from './px.mjs';
import { BASE_PAL, HEADS, ELF_EARS, BODY, FEET_LINE } from './chars3-src.mjs';

export const W = 24, H = 28, FOOT = [12, 26];
const GX = 2, GY = 2; // 20×25 그리드를 프레임에 놓는 위치

// ── 종족 ───────────────────────────────────────────────
const RACE_PAL = {
  fox: { e: '#1d1730' },
  elf: { e: '#1d48b8' },
  bot: {}
};

// ── 덧그림(모자·망토·소지품). at = 그리드 좌표, pal = 이 부품 전용 색 ─────
const HARDHAT = { at: [4, 5], rows: [
  '...oooooo...',
  '..oYYYyyyo..',
  '.oYYYYyyyuo.',
  'oyyyyyyyyuuo',
  'oooooooooooo'] };
const MORTAR = { at: [3, 4], rows: [
  'oooooooooooooo',
  'oxxxxxxxxxxxvo',
  '.oooxxxxxxvoo.',
  '...oxxxxxvo...',
  '...oooooooo...'], extra: [[15, 6, 'oYo'], [15, 7, 'oYo'], [16, 8, 'o']] };
const WIZHAT = { at: [1, 0], rows: [
  '............ooo...',
  '...........oaao...',
  '..........oabo....',
  '.........oabbo....',
  '........oabYbo....',
  '.......oaabbco....',
  '.....ooaabbbcoo...',
  '.ooooaaabbbbbccoooo.'.slice(0, 18),
  'oYYYYYYYyyyyyyyyuo',
  '.oooooooooooooooo.'], pal: { a: '#7aa8ff', b: '#3f5ed0', c: '#26308a' } };
const HOOD_F = { at: [1, 6], rows: [
  '.....oooooooo.....',
  '...ooaaaaabbboo...',
  '..oaaaaabbbbbbco..',
  '.oaabbbbbbbbbbbco.',
  '.oabooooooooooco..'.slice(0, 18),
  '.oao..........oco.',
  'oaao..........ocdo',
  'oabo..........ocdo',
  'oabo..........ocdo',
  'oabo..........oddo',
  '.obbo........oddo.',
  '..ooabbbbbbbccoo..'], pal: { a: '#8ed060', b: '#4a9a3e', c: '#2e6634', d: '#1c4028' } };
const HOOD_B = { at: [1, 6], rows: [
  '.....oooooooo.....',
  '...ooaaaaabbboo...',
  '..oaaaaabbbbbbco..',
  '.oaabbbbbbbbbbbco.',
  '.oabbbbbbbbbbbbco.',
  '.oabbbbbbbbbbbcco.',
  'oaabbbbbbbbbbbccdo',
  'oabbbbbbbbbbbcccdo',
  'oabbbbbbbbbbbccddo',
  'oabbbbbbbbbbcccddo',
  '.obbbbbbbbbccddoo.',
  '..oobbbbbbbccdo...',
  '....oooooooooo....'], pal: HOOD_F.pal };
const GOGGLE = { at: [4, 8], rows: [
  'oooo..oooo..',
  'oMNoooOMNo..',
  'oNOo..oNOo..',
  'oooo..oooo..'].map((r) => r.slice(0, 12)), pal: { M: '#fff0c0', N: '#ffb03a', O: '#c0601e' } };
const GOGGLE_B = { rows: [[2, 10, 'ojjjjjjjjjjjjjjo']] };
const BUNS = { at: [2, 5], rows: [
  '..oo........oo..',
  '.oABo......oBCo.',
  '.oBCo......oCDo.',
  '..oo........oo..'] };
const CREST = { at: [8, 1], rows: ['.oo.', 'oaao', 'oabo', 'oabo', 'oabo', 'oabo'], pal: { a: '#ff6a5a', b: '#c42a3a' } };
const COWBOY = { at: [0, 3], rows: [
  '......oooooooo......',
  '.....oaaabbbbbo.....',
  '.....oaabbbbbco.....',
  '.....oYYyyyyyuo.....',
  '.oooooaabbbbbcooooo.',
  'oaaaaabbbbbbbbbbccco',
  '.oooooooooooooooooo.'], pal: { a: '#d8a066', b: '#a8693e', c: '#6e3e2a' } };
const ANTENNA = { at: [8, 0], rows: ['.oo.', 'ogGo', 'oGGo', '.oo.', '..o.', '..o.', '..o.'] };
const PAULDRON = { rows: [[1, 17, 'oMMNo'], [1, 18, 'oNNOo'], [1, 19, '.ooo.'], [14, 17, 'oNNOo'], [14, 18, 'oOOxo'], [14, 19, '.ooo.']] };
const SCARF = { rows: [[5, 17, 'oaaaaaaao'.slice(0, 9)], [5, 18, '.oabbbo..'.slice(0, 7)], [11, 18, 'ob'], [11, 19, 'oo']], pal: { a: '#ff6a4a', b: '#c0302a' } };
const APRON = { rows: [[7, 18, 'o55o'.replace('o55o', '5555')], [7, 19, '5556'], [7, 20, '5556'], [7, 21, '5666'], [7, 22, '6666']] };

const CAPE = { at: [2, 17], rows: [
  '..oaabbbbbbbco..',
  '..oabbbbbbbbco..',
  '.oabbbbbbbbbbco.',
  '.oabbbbbbbbbcco.',
  '.oabbbbbbbbbcco.',
  '.obbbbbbbbbbccco'.slice(0, 15) + '.',
  '.oooooooooooooo.'], pal: { a: '#ff6a5a', b: '#c42a3a', c: '#7a1830' } };
const QUIVER = { at: [11, 13], rows: ['.o.o.', 'oaoao', 'oljjo', 'oljjo', 'oljjo', 'oljjo', 'oljjo', '.ooo.'], pal: { a: '#ff6a5a' } };
const PACK_F = { at: [2, 17], rows: [
  '.oo..........oo.',
  'oNNo........oOxo',
  'oNOo........oOxo',
  'oNOo........oOxo',
  'oOxo........oxxo',
  '.oo..........oo.'] };
const PACK_B = { at: [4, 16], rows: [
  '.oooooooooo.',
  'oNNNNNNNNOOo',
  'oNOOOOOOOOxo',
  'oNOyyyyyyOxo',
  'oNOOOOOOOOxo',
  'oOxxxxxxxxxo',
  '.oooooooooo.'] };
const TAIL_F = { at: [14, 14], rows: [
  '...oo.',
  '..oWWo',
  '..oWVo',
  '.oBBo.',
  '.oBCo.',
  'oBBCo.',
  'oBCo..',
  '.oo...'] };
const TAIL_B = { at: [6, 19], rows: [
  '.oooooo.',
  'oABBBCCo',
  'oABBBCDo',
  'oBBBCCDo',
  '.oWWWVo.',
  '..oooo..'] };

// 소지품: grip = 손이 쥐는 칸
const ITEMS = {
  roll: { grip: [1, 5], rows: ['.oo.', 'oaao', 'obco', 'obco', 'obco', 'obco', 'obco', 'oaao', '.oo.'], pal: { a: '#f4efe6', b: '#5a9af0', c: '#2c58b0' } },
  sword: { grip: [2, 9], rows: ['..oo..', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', 'oyYYyo', '.oooo.', '.oljo.', '.oYyo.', '..oo..'] },
  book: { grip: [1, 4], rows: ['ooooooo', 'oaaaaao', 'oabYbbo', 'oabbbbo', 'oabbbbo', 'oc5555o', 'ooooooo'], pal: { a: '#ff6a5a', b: '#b02a3a', c: '#7a1830' } },
  staff: { grip: [1, 12], rows: ['.oo.', 'oggo', 'ogGo', 'oGGo', '.oo.', 'oyyo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', 'oljo', '.oo.'], pal: { g: '#f4f0ff', G: '#b07aff' } },
  bow: { grip: [4, 6], rows: ['...oo', '..olo', '.olo6', '.olo6', 'olo.6', 'olo.6', 'oljo6', 'olo.6', 'olo.6', '.olo6', '.olo6', '..olo', '...oo'], pal: { l: '#c08a5a', 6: '#e8e0d8' } },
  flask: { grip: [1, 5], rows: ['.oooo.', '.ollo.', '..o5o.', '.o55o.', 'o5gGGo', 'ogGGGo', 'oGGGGo', '.oooo.'], pal: { g: '#eaffd0', G: '#62e84a' } },
  shield: { grip: [3, 4], rows: ['.oooooo.', 'oYaaabyo', 'oYagGbyo', 'oYaGGbyo', 'oYaaabyo', 'oYabbbyo', 'oYabbcyo', 'oYbbccyo', '.oybcyo.', '..oyyo..', '...oo...'], pal: { a: '#8af0e0', b: '#2aa8a8', c: '#1a6a78' } },
  rifle: { grip: [1, 9], rows: ['.oo.', 'oNOo', 'oNOo', 'oNOo', 'oNOo', 'oNOo', 'oNOo', 'oyyo', 'oxvo', 'oxvo', 'ollo', 'ollo', 'olljo', 'oooo'] },
  wrench: { grip: [2, 8], rows: ['oo.oo', 'oNoNo', 'oNNNo', '.oNo.', '.oNo.', '.oNo.', '.oNo.', '.oOo.', '.oao.', '.oao.', '.oao.', '..o..'], pal: { a: '#ff6a4a' } }
};

const FOX = (A, B, C, D, i = '#ffd0c0') => ({ A, B, C, D, i });
export const CLASSES = {
  claude_architect: { race: 'fox', body: 'tunic', item: 'roll', label: '설계사', hat: HARDHAT,
    pal: { ...FOX('#ffc070', '#f08a2c', '#c0521e', '#7a2a1e'), 1: '#5fd0d8', 2: '#2a96b0', 3: '#1e5c80', 4: '#163a5a', p: '#4a5070', q: '#343a58', z: '#242840' } },
  claude_knight: { race: 'fox', body: 'tunic', item: 'sword', label: '기사', over: [PAULDRON], cape: CAPE,
    pal: { ...FOX('#ff8a6a', '#d8452e', '#9e2a2a', '#5a1828'), 1: '#f4f7fb', 2: '#aab6c8', 3: '#6a7392', 4: '#3c4260', 5: '#e03a3a', p: '#8a94ac', q: '#5a6280', z: '#3c4260' } },
  claude_scholar: { race: 'fox', body: 'robe', item: 'book', label: '학자', hat: MORTAR, glasses: true,
    pal: { ...FOX('#d8a878', '#a8703e', '#74462a', '#42262a', '#ffd0b8'), 1: '#7ad48a', 2: '#3a9a5a', 3: '#25663e', 4: '#e8b040' } },
  gemini_mage: { race: 'elf', body: 'robe', item: 'staff', label: '마법사', hat: WIZHAT,
    pal: { A: '#ffffff', B: '#d8dcf4', C: '#9ea4d8', D: '#5e5c9e', 1: '#7aa8ff', 2: '#3f62d8', 3: '#2a3a9a', 4: '#ffd25a' } },
  gemini_ranger: { race: 'elf', body: 'tunic', item: 'bow', label: '레인저', hat: HOOD_F, hatBack: HOOD_B, quiver: QUIVER,
    pal: { A: '#fff4a8', B: '#f0c850', C: '#c08a30', D: '#6e4a26', 1: '#d8b080', 2: '#9a7048', 3: '#64462e', 4: '#3e2a20', 5: '#8ed060', p: '#4e6a44', q: '#36503a', z: '#24382c' } },
  gemini_alchemist: { race: 'elf', body: 'tunic', item: 'flask', label: '연금술사', hat: GOGGLE, hatBack: GOGGLE_B, buns: BUNS, over: [APRON],
    pal: { A: '#e4fff4', B: '#8ee8c8', C: '#46a894', D: '#2a6070', 1: '#d08aff', 2: '#9a4ad8', 3: '#62309a', 4: '#3a1c66', p: '#5a4a7a', q: '#3e3258', z: '#2a2240' } },
  codex_guardian: { race: 'bot', body: 'bot', item: 'shield', label: '수호자', hat: CREST, over: [PAULDRON],
    pal: { 1: '#ffffff', 2: '#c8dce8', 3: '#7a98b8', 4: '#3e5878' } },
  codex_gunner: { race: 'bot', body: 'bot', item: 'rifle', label: '총잡이', hat: COWBOY, over: [SCARF],
    pal: { 1: '#9aa4b8', 2: '#646c84', 3: '#40465c', 4: '#262b3c', g: '#fff0c0', G: '#ff9a2a' } },
  codex_mechanic: { race: 'bot', body: 'bot', item: 'wrench', label: '정비공', hat: ANTENNA, packF: PACK_F, packB: PACK_B,
    pal: { 1: '#ffd27a', 2: '#f0962a', 3: '#b85a1e', 4: '#6e3018', g: '#eaffd0', G: '#7aff5a' } }
};

// ── 합성 ───────────────────────────────────────────────
function put(cv, rows, x, y, pal) { cv.blit(grid(rows, pal), GX + x, GY + y); }
function putPart(cv, part, pal) {
  if (!part) return;
  const p = { ...pal, ...(part.pal || {}) };
  if (part.at) put(cv, part.rows, part.at[0], part.at[1], p);
  else for (const [x, y, s] of part.rows) put(cv, [s], x, y, p);
  for (const [x, y, s] of part.extra || []) put(cv, [s], x, y, p);
}
function putItem(cv, item, pal, back) {
  const it = ITEMS[item];
  const p = { ...pal, ...(it.pal || {}) };
  const g = grid(it.rows, p);
  // 정면: 왼손(그리드 5,20) / 뒷면: 오른손(그리드 14,20), 좌우 반전
  if (!back) cv.blit(g, GX + 5 - it.grip[0], GY + 20 - it.grip[1]);
  else cv.blit(g, GX + 14 - (g.w - 1 - it.grip[0]), GY + 20 - it.grip[1], true);
}

export function frame(classKey, { back = false, lift = 0, bob = 0, blink = false, sit = false } = {}) {
  const cls = CLASSES[classKey];
  const race = HEADS[cls.race];
  const pal = { ...BASE_PAL, ...RACE_PAL[cls.race], ...cls.pal };
  // 위·아래를 따로 그린 뒤 합친다 (걷기·앉기는 윗몸만 내린다)
  const up = new Canvas(W, H), low = new Canvas(W, H);
  const body = BODY[cls.body][back ? 'back' : 'front'];

  // 아랫몸(다리·발) = 몸 그리드 5~6행 + 발밑 줄
  const legRows = [...body.slice(5), FEET_LINE[cls.body]];
  if (!sit) {
    const lg = legRows.map((r) => r);
    if (lift) {
      // 한쪽 발을 1px 들어 올린다 (왼쪽 = 열 0~7, 오른쪽 = 8~15)
      const [a, b] = lift === 1 ? [0, 8] : [8, 16];
      for (let y = 0; y < lg.length; y++) {
        const src = y + 1 < lg.length ? legRows[y + 1] : '.'.repeat(16);
        lg[y] = lg[y].slice(0, a) + src.slice(a, b) + lg[y].slice(b);
      }
    }
    put(low, lg, 2, 22, pal);
  }

  // 윗몸
  if (back) {
    putItem(up, cls.item, pal, true);
  } else {
    if (cls.race === 'fox') putPart(up, TAIL_F, pal);
    putPart(up, cls.packF, pal);
  }
  put(up, body.slice(0, 5), 2, 17, pal);
  if (!back) for (const o of cls.over || []) putPart(up, o, pal);
  else for (const o of (cls.over || []).filter((o) => o === PAULDRON)) putPart(up, o, pal);
  if (cls.buns) putPart(up, cls.buns, pal);
  put(up, back ? race.back : race.front, 2, 4, pal);
  if (cls.race === 'elf') put(up, back ? race.locksB : race.locksF, 2, 17, pal);
  if (!back && race.eyes) {
    for (const [ex, ey] of race.eyes) {
      if (blink) put(up, [race.bot ? 'v' : 't'], 2 + ex, 4 + ey, pal);
    }
  }
  if (cls.glasses && !back) {
    put(up, [blink ? 'atao.ata' : 'aeao.aea'], 6, 13, { ...pal, a: '#bfe8ff' });
  }
  putPart(up, back ? (cls.hatBack || cls.hat) : cls.hat, pal);
  if (cls.race === 'elf') for (const [x, y, s] of ELF_EARS) put(up, [s], x, y, pal);
  if (back) {
    putPart(up, cls.cape, pal);
    putPart(up, cls.quiver, pal);
    putPart(up, cls.packB, pal);
    if (cls.race === 'fox') putPart(up, TAIL_B, pal);
  } else {
    putItem(up, cls.item, pal, false);
    // 쥔 손을 아이템 위로
    put(up, [cls.race === 'bot' ? 'M' : 's'], 5, 20, pal);
  }

  const cv = new Canvas(W, H);
  const dy = (sit ? 2 : 0) + bob;
  cv.blit(low, 0, 0);
  cv.blit(up, 0, dy);
  return cv;
}

export const FRAMES = [
  ['down', {}], ['down_walk1', { lift: 1, bob: 1 }], ['down_walk2', { lift: 2, bob: 1 }], ['down_blink', { blink: true }],
  ['down_sit', { sit: true }], ['up', { back: true }], ['up_walk1', { back: true, lift: 1, bob: 1 }], ['up_walk2', { back: true, lift: 2, bob: 1 }],
  ['up_sit', { back: true, sit: true }], ['down_sit_blink', { sit: true, blink: true }]
];

export function buildAll(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const meta = { frameW: W, frameH: H, foot: FOOT, frames: FRAMES.map(([n]) => n), classes: {} };
  for (const key of Object.keys(CLASSES)) {
    const sheet = new Canvas(W * FRAMES.length, H);
    FRAMES.forEach(([, opt], i) => sheet.blit(frame(key, opt), i * W, 0));
    sheet.save(path.join(outDir, `${key}.png`));
    meta.classes[key] = { race: CLASSES[key].race, label: CLASSES[key].label };
  }
  fs.writeFileSync(path.join(outDir, 'chars.json'), JSON.stringify(meta, null, 2));
  return meta;
}

const MAIN = process.argv[1]?.endsWith('build-chars3.mjs');
if (MAIN) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  if (arg('--out')) console.log(buildAll(arg('--out')).frames.length, 'frames');
  if (arg('--preview')) {
    const keys = Object.keys(CLASSES);
    const opts = [{}, { lift: 1, bob: 1 }, { lift: 2, bob: 1 }, { blink: true }, { sit: true }, { back: true }, { back: true, lift: 1, bob: 1 }];
    const sheet = new Canvas(W * opts.length, H * keys.length);
    keys.forEach((k, r) => opts.forEach((o, c) => sheet.blit(frame(k, o), c * W, r * H)));
    preview(sheet, 5, '#3a3f4a').save(arg('--preview'));
    // 한 줄 라인업 (정면) — 어두운 바닥 위
    const line = new Canvas(W * keys.length + 8, H + 8);
    const floor = hex('#24222c'), tile = hex('#2c2a36'), sh = hex('#15131a');
    for (let y = 0; y < line.h; y++) for (let x = 0; x < line.w; x++) line.set(x, y, ((x >> 3) + (y >> 3)) % 2 ? floor : tile);
    keys.forEach((k, i) => {
      const fx = 4 + i * W, fy = 4;
      for (let x = -5; x <= 5; x++) for (let y = -1; y <= 1; y++) if ((x * x) / 30 + y * y <= 1.1) line.set(fx + FOOT[0] + x, fy + FOOT[1] + y, sh);
      line.blit(frame(k, {}), fx, fy);
    });
    preview(line, 6).save(arg('--preview').replace('.png', '_line.png'));
  }
}
