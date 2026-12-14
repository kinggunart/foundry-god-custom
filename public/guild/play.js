// 길드 놀이 플러그인: 몬스터 디펜스 · 광산 채굴 · 가끔 터지는 이벤트(생일·침략·풍년 광맥·떠돌이 상인).
// guild.js가 월드를 읽은 뒤 import한다. 핵심 파일(guild.js)은 건드리지 않고 window.GUILD 핸들만 쓴다.
// 그림 규칙: 원본 도트를 정수 배율(GUILD.CS)로만, 보간 끔. 아이콘은 이모지 대신 도트 격자로 직접 찍는다.

import { createEvents } from './play-events.js';

const G = () => window.GUILD;
const Q = new URLSearchParams(location.search);
const FAST = Q.get('events') === 'fast';
const MON_DIR = '/assets/guild/px/monsters/';
const ORE_KEY = 'guild.ore', COIN_KEY = 'guild.coin';
const KILL_KEY = 'guild.kills', WAVE_KEY = 'guild.waveNo';

// ── CSS ──────────────────────────────────────────────────────────────
if (!document.querySelector('link[data-play-css]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/guild/play.css'; l.dataset.playCss = '1';
  document.head.appendChild(l);
}

// ── 작은 도구 ────────────────────────────────────────────────────────
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const loadNum = (k) => { const n = parseInt(localStorage.getItem(k) || '0', 10); return Number.isFinite(n) && n > 0 ? n : 0; };
const saveNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loadJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
// 가중치 뽑기: items 배열, w(item) → 무게
function weighted(items, w) {
  let sum = 0; const ws = items.map((it) => { const v = Math.max(0, w(it) || 0); sum += v; return v; });
  if (sum <= 0) return items.length ? pickOne(items) : null;
  let r = Math.random() * sum;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
// 다른 모듈(없을 수도 있음): 소리 · 낮밤 · 훈련장
function sfx(name) { try { G()?.sound?.play?.(name); } catch {} }
function isNight() { try { return !!G()?.daynight?.isNight?.(); } catch { return false; } }
function trainPower(m) { try { const v = G()?.train?.power?.(m); return Number.isFinite(v) && v >= 1 ? v : 1; } catch { return 1; } }

// 도트 격자 → 캔버스(1칸 = 1px). 팔레트 문자 없는 칸은 투명
const INK = '#2a2420';
function pixCanvas(rows, pal) {
  const c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const ICON = {
  ore: pixCanvas([
    '..kkkk..',
    '.kggwgk.',
    'kgyggGgk',
    'kggyygGk',
    'kgGgggyk',
    'kGgyGgGk',
    '.kGGGGk.',
    '..kkkk..'
  ], { k: INK, g: '#9aa3b2', G: '#646b7a', y: '#f2c14e', w: '#ffffff' }),
  coin: pixCanvas([
    '..kkkk..',
    '.kyyyyk.',
    'kywyyYYk',
    'kyyYYyYk',
    'kyyYYyYk',
    'kyyyyYYk',
    '.kYYYYk.',
    '..kkkk..'
  ], { k: INK, y: '#f2c14e', Y: '#c9932b', w: '#fff3a8' }),
  cake: pixCanvas([
    '.....y......',
    '.....o......',
    '.....w......',
    '.kkkkkkkkkk.',
    'kwwwwwwwwwwk',
    'kwrwwwrwwwrk',
    'kbwbbwbbwbbk',
    'kbbbbbbbbbbk',
    'krrrrrrrrrrk',
    'kbbbbbbbbbbk',
    'kbbbbbbbbbbk',
    '.kkkkkkkkkk.'
  ], { k: INK, w: '#f9f4e6', r: '#e8574a', b: '#c98a52', y: '#f2c14e', o: '#e8574a' }),
  hat: pixCanvas([
    '...y...',
    '..yyy..',
    '..krk..',
    '..kyk..',
    '.krrrk.',
    '.kyyyk.',
    'krrrrrk',
    'krrrrrk',
    'kkkkkkk'
  ], { k: INK, r: '#e8574a', y: '#f2c14e' }),
  pick: pixCanvas([
    '..kkkkkk....',
    '.kssssssk...',
    'kssk..kssk..',
    'ksk..kbk.k..',
    'kk..kbk.....',
    '...kbk......',
    '..kbk.......',
    '.kbk........',
    'kbk.........',
    'kk..........'
  ], { k: INK, s: '#c7ced9', b: '#a0703f' })
};
const iconImgTag = (c, s, cls = '') => `<img class="pix ${cls}" src="${c.toDataURL()}" width="${c.width * s}" height="${c.height * s}" alt="">`;

// ── 저장되는 재화 ────────────────────────────────────────────────────
const bank = { ore: loadNum(ORE_KEY), coin: loadNum(COIN_KEY) };
function addOre(n = 1) { bank.ore += n; saveNum(ORE_KEY, bank.ore); renderHud('ore'); }
function addCoin(n = 1) { bank.coin += n; saveNum(COIN_KEY, bank.coin); renderHud('coin'); }

/// ── 몬스터 스프라이트(종마다 따로 읽는다: 그림이나 항목이 없는 종은 건너뛰고, 1분마다 새 종을 찾아 붙인다) ──
let MDEF = null;            // monsters.json 공통 값(frameW, frameH, foot)
const SPEC = {};            // 다 읽은 종 → 정의(monsters.json 항목)
const MIMG = {};            // 종류 → 시트
const MWHITE = {};          // 종류 → 흰 실루엣(맞았을 때 번쩍)
const MBOX = {};            // 종류 → 프레임 안 그림 영역(모든 프레임 합)
const MBLACK = {};          // 종류 → 어두운 실루엣(어둠 속 몬스터를 어둡게)
const MTINT = {};           // '종류:색' → 물들인 시트(황금 슬라임 등)
let monstersReady = false;
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
const specFail = new Map(); // 종류 → 다시 시도할 시각
// monsters.json의 종별 수치(자리표시 값) → 실제로 쓰는 값. 비어 있으면 기본값
function tune(d) {
  const n = (v, f) => (typeof v === 'number' && Number.isFinite(v) ? v : f);
  d.cloudR = Math.max(1.3, n(d.cloudRadius, 1.3) + 0.3);
  d.cloudMs = Math.max(3500, n(d.cloudSec, 4) * 1000 + 1000);
  d.stealMax = Math.max(1, Math.round(n(d.stealAmt, 4)));
  d.stealMin = Math.max(1, d.stealMax - 2);
  d.reviveMs = Math.max(1500, n(d.reviveSec, 2.5) * 1000 + 500);
  d.phaseMs = Math.max(1200, n(d.phaseSec, 2.5) * 1000);
  d.visibleMs = Math.max(1600, n(d.visibleSec, 3.5) * 1000);
  d.dashV = Math.max(4, n(d.dashSpeed, 3) * 1.5);
  d.dashLen = Math.max(3, n(d.chargeRange, 5) + 1);
  d.dashCd = Math.max(3000, n(d.chargeCooldown, 5) * 1000);
  d.throwCd = Math.max(1500, n(d.fireCooldown, 2.3) * 1000);
  d.shotV = Math.max(2, n(d.projectileSpeed, 4));
  d.shotP = Math.max(1, n(d.fireDmg, 1) * 1.5);
  d.fuseMs = Math.max(1600, n(d.fuseSec, 1.4) * 1000 + 400);
  d.boomR = Math.max(1.8, n(d.blastRadius, 1.9) + 0.3);
  d.healR = Math.max(2, n(d.healRadius, 2) + 0.5);
  d.healCd = Math.max(3000, n(d.healCooldown, 4) * 1000 + 500);
  return d;
}
async function loadSpecies(k, def) {
  const img = await loadImg(MON_DIR + k + '.png' + (def.v ? '?v=' + encodeURIComponent(def.v) : ''));
  const fw = MDEF.frameW, fh = MDEF.frameH;
  if (img.width < fw || img.height < fh) throw Error('작은 시트 ' + k);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = fw, y0 = fh, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) {
    if (d[(y * c.width + xx) * 4 + 3] < 20) continue;
    const fx = xx % fw;
    x0 = Math.min(x0, fx); x1 = Math.max(x1, fx + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  if (x1 <= x0) throw Error('빈 시트 ' + k);
  MBOX[k] = { x0, y0, x1, y1 };
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
  MWHITE[k] = c;
  const b = document.createElement('canvas'); b.width = img.width; b.height = img.height;
  const bx = b.getContext('2d');
  bx.drawImage(img, 0, 0);
  bx.globalCompositeOperation = 'source-in';
  bx.fillStyle = '#0a0c10'; bx.fillRect(0, 0, b.width, b.height);
  MBLACK[k] = b;
  for (const key of Object.keys(MTINT)) if (key.startsWith(k + ':')) delete MTINT[key];
  MIMG[k] = img;
  SPEC[k] = def;
  def._frames = def.frames.join(',');
  def._base = null;
  tune(def);
  monstersReady = true;
}
async function syncSpecies() {
  let j;
  try {
    const r = await fetch(MON_DIR + 'monsters.json', { cache: 'no-cache' });
    if (!r.ok) throw Error('monsters.json ' + r.status);
    j = await r.json();
  } catch (err) { if (!MDEF) console.warn('몬스터 목록을 못 읽었어요', err.message); return; }
  if (!j?.monsters) return;
  MDEF = { frameW: j.frameW || 36, frameH: j.frameH || 36, foot: Array.isArray(j.foot) ? j.foot : [18, 29] };
  const now = performance.now();
  await Promise.allSettled(Object.entries(j.monsters).map(async ([k, def]) => {
    if (!def || !Array.isArray(def.frames) || !def.frames.length || !(def.hp > 0)) return;
    const have = SPEC[k];
    // 이미 있는 종: 수치만 바꿔 끼운다(살아 있는 몬스터도 같은 정의를 본다). 프레임 목록이 바뀌면 그림을 다시 읽는다
    if (have && have._frames === def.frames.join(',') && (have.v || '') === (def.v || '')) { Object.assign(have, def); tune(have); return; }
    if ((specFail.get(k) || 0) > now) return;
    try { await loadSpecies(k, have ? Object.assign(have, def) : def); specFail.delete(k); }
    catch (err) { if (!specFail.has(k)) console.info(`몬스터 '${k}' 그림이 아직 없어 건너뜀`); specFail.set(k, now + 55000); }
  }));
  if (MIMG.slime && !ICON.slime) { // 침략 알림 아이콘: 슬라임 첫 프레임을 잘라 쓴다
    const c = document.createElement('canvas'); c.width = 18; c.height = 18;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(MIMG.slime, 9, 14, 18, 18, 0, 0, 18, 18);
    ICON.slime = c;
  }
}
syncSpecies();
setInterval(syncSpecies, 60000);
// 시트를 한 색 계열로 물들인다(밝기 → 색 사다리). 도트 그대로, 칸마다 계산
function tintedSheet(k, name, ramp) {
  const key = k + ':' + name;
  if (MTINT[key]) return MTINT[key];
  const img = MIMG[k];
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  const rgb = ramp.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 10) continue;
    const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    const [r, g, b] = rgb[Math.min(rgb.length - 1, Math.floor(L * rgb.length * 1.15))];
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  x.putImageData(id, 0, 0);
  return (MTINT[key] = c);
}
const BUG_RAMP = ['#2a0a08', '#5c1410', '#9c2a1c', '#d9522e', '#ff8a4a', '#ffd9a0']; // 버그: 붉은 주황 계열(보라 없음)
const GOLD_RAMP = ['#3a2410', '#6b4a12', '#a8741c', '#d9a02e', '#f2c14e', '#fff3a8'];

// ── 종 정보: 행동 · 난이도 ───────────────────────────────────────────
// behavior: poison · thief · revive · phase · charge · ranged · explode · split · healer · pack
const BEH_TIER = { poison: 1, thief: 1, phase: 2, split: 2, ranged: 2, revive: 2, explode: 2, charge: 3, healer: 3, pack: 3 };
const behOf = (mon) => mon.def?.behavior || '';
function tierOf(k) { const d = SPEC[k]; if (!d) return 9; return Number.isFinite(d.tier) ? d.tier : BEH_TIER[d.behavior] ?? (d.hp >= 5 ? 2 : 1); }
const spawnable = (k) => !!SPEC[k] && SPEC[k].spawn !== false && !/_small$/.test(k) && !SPEC[k].minion && !SPEC[k].noSpawn; // spawn:false = 분열로만 생긴다
const packSize = (k) => Math.max(2, Math.min(5, SPEC[k]?.packSize || 3));
const NIGHT_KINDS = /ghost|wolf|skeleton|bat/;
const isNightKind = (k) => NIGHT_KINDS.test(k) || ['phase', 'pack', 'revive'].includes(SPEC[k]?.behavior);
// 처치 기록(종별). 상점 도감은 monsters()에서 사라진 몬스터의 kind로 따로 센다
const kills = loadJSON(KILL_KEY, {});
function noteKill(kind) { kills[kind] = (kills[kind] || 0) + 1; saveJSON(KILL_KEY, kills); }
let waveNo = loadNum(WAVE_KEY);
// ── 몬스터 ──────────────────────────────────────────────────────────
const monsters = [];
const drops = [];
const pops = [];            // 화면에 떠오르는 +1 글자
const ouch = new Map();     // 길드원 id → { until, text }
const knock = new Map();    // 길드원 id → { dx, dy, t0 }
const defenders = new Map(); // 길드원 id → { mon, nextHit, resendAt, prevNext }
let wave = null;            // { started, killed, fled, loot:{ore,coin}, queue:[...], nextSpawn, origin }

function tileStep(x, y, jit = 0) { return { gx: x + 0.5 + (jit ? rnd(-jit, jit) : 0), gy: y + 0.5 + (jit ? rnd(-jit, jit) : 0), tx: x, ty: y }; }
function syncO(o) { const [x, y] = G().WORLD.toScreen(o.gx, o.gy); o.x = x; o.y = y; }
const tileOf = (o) => [Math.floor(o.gx), Math.floor(o.gy)];
function inMap(x, y) { const W = G().WORLD; return x >= 0 && y >= 0 && x < W.gw && y < W.gh; }
// map.json 좌표 표기 통일: [x, y] · {tx, ty} · {x, y} → [x, y]
const ptOf = (p) => (Array.isArray(p) ? [p[0], p[1]] : p && (p.tx ?? p.x) != null ? [p.tx ?? p.x, p.ty ?? p.y] : null);
const waveMons = () => monsters.filter((m) => !m.roam && !m.bug);
const roamMons = () => monsters.filter((m) => m.roam);
// 상점(shop.js) 장비 보너스: 없으면 1배. shop.js가 안 불렸거나 오류가 나도 게임은 그대로
function gearBonus(id, key) {
  try { const v = G()?.shop?.bonus?.(id)?.[key]; return Number.isFinite(v) && v > 0 ? v : 1; } catch { return 1; }
}
const gearLv = (m) => (Number.isFinite(m?.gearLv) ? m.gearLv : 0);

// ── 바깥 마당(yard): 몬스터가 늘 어슬렁거리는 곳 ─────────────────────
// map.json을 런타임에 읽는다(맵이 바뀌어도 타일을 박아 두지 않는다). 'yard' 방이 없으면 null → 예전 방식.
let yardCache = null;
function yard() {
  const W = G()?.WORLD;
  if (!W) return null;
  if (yardCache?.W === W) return yardCache.ok ? yardCache : null;
  const ok = !!(W.rooms?.some((r) => r.id === 'yard') && W.roomTiles && W.roomTiles('yard').length);
  yardCache = { W, ok };
  if (!ok) return null;
  const tiles = W.roomTiles('yard');
  const key = (x, y) => y * W.gw + x;
  const set = new Set(tiles.map(([x, y]) => key(x, y)));
  // 바깥 어둠(바닥 없는 칸·맵 밖)에서 몇 칸 들어왔나 → 가장자리일수록 어둡게(배경 그라데이션과 같은 방향)
  const dist = new Float32Array(W.gw * W.gh).fill(99);
  const q = [];
  for (let y = 0; y < W.gh; y++) for (let x = 0; x < W.gw; x++) {
    const r = W.roomOf(x + 0.5, y + 0.5);
    if (!r) { dist[key(x, y)] = 0; q.push([x, y]); }
    else if (x === 0 || y === 0 || x === W.gw - 1 || y === W.gh - 1) { dist[key(x, y)] = 1; q.push([x, y]); }
  }
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i], d = dist[key(x, y)] + 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W.gw || ny >= W.gh || dist[key(nx, ny)] <= d) continue;
      dist[key(nx, ny)] = d; q.push([nx, ny]);
    }
  }
  // 가로등: statics 중 이름에 lantern/lamp/torch가 있는 것(발자리 fp = [x0, x1, y0, y1]).
  // 박쥐는 가로등에서 가장 가까운 '사방이 마당인' 칸을 맴돈다 → 맴돌아도 건물·길 안으로 들어가지 않는다
  const inner = tiles.filter(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!set.has(key(x + dx, y + dy))) return false; return true; });
  const lamps = [];
  for (const s of W.statics || []) {
    if (!/lantern|lamp|torch/i.test(s.img || s.id || '') || !Array.isArray(s.fp)) continue;
    const lx = (s.fp[0] + s.fp[1]) / 2, ly = (s.fp[2] + s.fp[3]) / 2;
    let best = null, bd = 3.5;
    for (const [x, y] of inner) { const d = Math.hypot(x + 0.5 - lx, y + 0.5 - ly); if (d < bd) { bd = d; best = [x, y]; } }
    if (best) lamps.push({ gx: best[0] + 0.5, gy: best[1] + 0.5, lx, ly });
  }
  const roam = (Array.isArray(W.monsterRoam) ? W.monsterRoam.map(ptOf).filter(Boolean) : []).filter(([x, y]) => set.has(key(x, y)));
  const spawns = (Array.isArray(W.monsterSpawns) ? W.monsterSpawns.map(ptOf).filter(Boolean) : []).filter(([x, y]) => inMap(x, y));
  // 어두운 가장자리: monsterSpawns가 없으면 바깥 어둠에 맞닿은 마당 칸들
  const edge = spawns.length ? spawns : [...tiles].sort((a, b) => dist[key(a[0], a[1])] - dist[key(b[0], b[1])]).slice(0, Math.max(3, Math.ceil(tiles.length * 0.08)));
  Object.assign(yardCache, { tiles, set, dist, lamps, roam: roam.length ? roam : tiles, edge, key });
  return yardCache;
}
// 마당 칸만 밟는 길찾기(BFS, 대각선은 양옆이 열려 있을 때만, 칸 사이 벽 존중). 출발 칸은 마당 밖이어도 된다.
function yardPath(Y, sx, sy, tx, ty) {
  const W = Y.W, k = Y.key;
  const e = W.nav?.e, s = W.nav?.s;
  const wall = (x, y, nx, ny) => {
    if (!e || !s) return false;
    if (nx === x + 1) return e[y]?.[x] === '1';
    if (nx === x - 1) return e[y]?.[nx] === '1';
    if (ny === y + 1) return s[y]?.[x] === '1';
    if (ny === y - 1) return s[ny]?.[x] === '1';
    return false;
  };
  const ok = (x, y) => Y.set.has(k(x, y)) && W.walkable(x, y);
  if (!ok(tx, ty)) return null;
  const from = new Map([[k(sx, sy), -1]]);
  const q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    if (x === tx && y === ty) {
      const out = []; let c = k(x, y);
      while (c !== -1) { out.unshift([c % W.gw, Math.floor(c / W.gw)]); c = from.get(c); }
      return out;
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny) || from.has(k(nx, ny)) || !ok(nx, ny)) continue;
      if (dx && dy) { if (!ok(x + dx, y) || !ok(x, y + dy) || wall(x, y, x + dx, y) || wall(x, y, x, y + dy) || wall(x + dx, y, nx, ny) || wall(x, y + dy, nx, ny)) continue; }
      else if (wall(x, y, nx, ny)) continue;
      from.set(k(nx, ny), k(x, y));
      q.push([nx, ny]);
    }
  }
  return null;
}
// 밝기 0.3~1: 건물 옆은 1, 어둠 속 가장자리로 갈수록 어둡게
function brightAt(gx, gy) {
  const Y = yard();
  if (!Y) return 1;
  // 칸 가운데 값을 부드럽게 이어서(칸을 넘을 때 밝기가 툭 바뀌지 않게)
  const dAt = (x, y) => (inMap(x, y) ? Math.min(6, Y.dist[Y.key(x, y)]) : 0);
  const fx = gx - 0.5, fy = gy - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  const d = (dAt(x0, y0) * (1 - ax) + dAt(x0 + 1, y0) * ax) * (1 - ay) + (dAt(x0, y0 + 1) * (1 - ax) + dAt(x0 + 1, y0 + 1) * ax) * ay;
  let b = 0.3 + (d - 1) * 0.2; // 어둠에 맞닿은 칸 0.3 → 다섯 칸 안쪽부터 1
  for (const l of Y.lamps) b = Math.max(b, 1 - (Math.hypot(gx - l.lx, gy - l.ly) - 1.5) * 0.25); // 가로등 불빛 안은 밝게
  return Math.max(0.3, Math.min(1, b));
}
// 마당 칸(또는 맵 밖)에 있나 = 아직 건물 밖
function isOutside(mon) {
  const Y = yard();
  if (!Y) return false;
  const [x, y] = tileOf(mon);
  return !inMap(x, y) || Y.set.has(Y.key(x, y));
}
// 정문: gateDoor {from, to} 중 마당 쪽 칸 = 밖, 건물 쪽 칸 = 안(이름 순서에 기대지 않는다)
function gateEnds() {
  const W = G().WORLD;
  const a = ptOf(W.gateDoor?.from), b = ptOf(W.gateDoor?.to);
  if (!a || !b) return { out: a || null, inn: b || [W.spawn.tx, W.spawn.ty] };
  const yardAt = (p) => W.roomOf(p[0] + 0.5, p[1] + 0.5)?.id === 'yard';
  return yardAt(b) && !yardAt(a) ? { out: b, inn: a } : { out: a, inn: b };
}
const GATE_IN = () => gateEnds().inn;
const GATE_OUT = () => gateEnds().out;

// 몬스터가 들어오는 곳: 마당이 있으면 어두운 가장자리(monsterSpawns) → 정문으로 행진.
// 마당이 없으면 예전 방식: monsterSpawns(광산 동굴 등) → 없으면 정문
function spawnPoint(forWave) {
  const W = G().WORLD;
  const Y = yard();
  if (Y) {
    // 침략: monsterRoute 시작점이나 정문에서 가까운 가장자리 몇 곳 중 하나(행진이 너무 길지 않게)
    let pool = Y.edge;
    if (forWave) {
      const g = GATE_OUT() || GATE_IN();
      const r0 = ptOf(W.monsterRoute?.[0]);
      const byGate = [...Y.edge].sort((a, b) => Math.hypot(a[0] - g[0], a[1] - g[1]) - Math.hypot(b[0] - g[0], b[1] - g[1])).slice(0, 3);
      pool = r0 && Y.edge.some(([x, y]) => x === r0[0] && y === r0[1]) ? [...byGate, r0] : byGate;
    }
    const [tx, ty] = pickOne(pool);
    return { tx, ty, gx: tx + 0.5, gy: ty + 0.5, cave: false, edge: true };
  }
  if (Array.isArray(W.monsterSpawns) && W.monsterSpawns.length) {
    const s = pickOne(W.monsterSpawns);
    return { tx: s.tx, ty: s.ty, gx: s.tx + 0.5, gy: s.ty + 0.5, cave: true };
  }
  const sp = W.spawn;
  return { tx: sp.tx, ty: sp.ty, gx: sp.exit?.[0] ?? sp.tx + 0.5, gy: sp.exit?.[1] ?? sp.ty + 0.5, cave: false };
}
// 들어오는 길: monsterRoute(동굴 → 광산 길 → 로비 문) → 없으면 정문에서 로비 아무 칸으로 A*
function lobbyTile() {
  const W = G().WORLD;
  const tiles = (W.roomTiles?.('lobby')?.length ? W.roomTiles('lobby') : W.roomTiles?.('gate')) || [];
  return tiles.length ? pickOne(tiles) : null;
}
// 마당 → 정문 → 로비: 가장자리에서 monsterRoute(마당을 돌아 정문까지)를 따라 행진, 정문(gateDoor)을 지나 로비 아무 칸으로
function gateRoute(sx, sy) {
  const W = G().WORLD, Y = yard();
  const out = [];
  let cx = sx, cy = sy;
  const add = (pts) => { for (const [x, y] of pts) { out.push(tileStep(x, y, 0.15)); cx = x; cy = y; } };
  const route = Array.isArray(W.monsterRoute) ? W.monsterRoute.map(ptOf).filter(Boolean) : [];
  if (route.length > 1) {
    // 가장 가까운 경로 칸에서 합류
    let bi = 0, bd = Infinity;
    route.forEach(([x, y], i) => { const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; bi = i; } });
    const [rx, ry] = route[bi];
    if (rx !== sx || ry !== sy) { const lead = (Y && yardPath(Y, sx, sy, rx, ry)) || W.findPath(sx, sy, rx, ry); if (lead) add(lead.slice(1)); }
    add(route.slice(bi + 1));
  }
  for (const p of [GATE_OUT(), GATE_IN()]) {
    if (!p || (p[0] === cx && p[1] === cy)) continue;
    const seg = W.findPath(cx, cy, p[0], p[1]);
    if (seg) add(seg.slice(1));
  }
  const lt = lobbyTile();
  if (lt) { const seg = W.findPath(cx, cy, lt[0], lt[1]); if (seg) add(seg.slice(1)); }
  return out;
}
function entryRoute(sp) {
  const W = G().WORLD;
  if (sp.edge) return gateRoute(sp.tx, sp.ty);
  const steps = [];
  if (!inMap(Math.floor(sp.gx), Math.floor(sp.gy))) steps.push(tileStep(sp.tx, sp.ty, 0.12));
  if (Array.isArray(W.monsterRoute) && W.monsterRoute.length > 1) {
    let r = W.monsterRoute;
    const [rx, ry] = r[0];
    if (rx !== sp.tx || ry !== sp.ty) { const lead = W.findPath(sp.tx, sp.ty, rx, ry); if (lead) r = [...lead.slice(0, -1), ...r]; }
    for (const [x, y] of r.slice(1)) steps.push(tileStep(x, y, 0.12));
    return steps;
  }
  const tiles = (W.roomTiles?.('lobby')?.length ? W.roomTiles('lobby') : W.roomTiles?.('gate')) || [];
  if (tiles.length) {
    const [lx, ly] = pickOne(tiles);
    const p = W.findPath(sp.tx, sp.ty, lx, ly);
    if (p) for (const [x, y] of p.slice(1)) steps.push(tileStep(x, y, 0.12));
  }
  return steps;
}

// ── 종별 행동에 쓰는 상태 ────────────────────────────────────────────
const clouds = [];               // 독버섯 독구름 { gx, gy, r, t0, until, seed }
const shots = [];                // 임프 불덩이 { x0, y0, x1, y1, gx, gy, t0, dur, h }
const slowUntil = new Map();     // 길드원 id → 독구름 느려짐 끝 시각
const slowPrev = new Map();      // 길드원 id → 직전 위치 { gx, gy, st }
const GONE = new Set(['dead', 'leaving', 'boomed']);
let packSeq = 0;
function setPose(mon, name, ms) { mon.pose = name; mon.poseUntil = performance.now() + ms; }
function say(mon, text, ms = 1600) { mon.say = { text, until: performance.now() + ms }; }
const distTo = (a, gx, gy) => Math.hypot(a.gx - gx, a.gy - gy);
// 칸 사이 벽(nav.e: (x,y)|(x+1,y), nav.s: (x,y)|(x,y+1))
function navWall(x, y, nx, ny) {
  const nav = G().WORLD.nav, e = nav?.e, s = nav?.s;
  if (!e || !s) return false;
  if (nx === x + 1) return e[y]?.[x] === '1';
  if (nx === x - 1) return e[y]?.[nx] === '1';
  if (ny === y + 1) return s[y]?.[x] === '1';
  if (ny === y - 1) return s[ny]?.[x] === '1';
  return false;
}
// 곧게 미끄러질 때 다음 위치로 갈 수 있나(돌진용): 걸을 수 있는 칸 · 벽 없음 · 마당 몬스터는 마당 안에서만
function canPass(mon, x0, y0, x1, y1) {
  const W = G().WORLD, Y = yard();
  const ax = Math.floor(x0), ay = Math.floor(y0), bx = Math.floor(x1), by = Math.floor(y1);
  if (ax === bx && ay === by) return true;
  const okT = (x, y) => inMap(x, y) && W.walkable(x, y) && (!mon.roam || !Y || Y.set.has(Y.key(x, y)));
  if (!okT(bx, by)) return false;
  if (ax !== bx && ay !== by) {
    if (!okT(bx, ay) || !okT(ax, by)) return false;
    return !(navWall(ax, ay, bx, ay) || navWall(ax, ay, ax, by) || navWall(bx, ay, bx, by) || navWall(ax, by, bx, by));
  }
  return !navWall(ax, ay, bx, by);
}

// opts.roam: 마당을 늘 어슬렁거리는 몬스터 / opts.gather: 침략 무리, 가장자리에 모였다가 정문으로 행진
// opts.inside: 건물 안에서 바로 튀어나와 덤빈다 / opts.bare: 길 없이 만든다(분열 등)
// opts.scale(정수) · hpMul · speedMul · tint('gold') · boss · pack
function makeMonster(kind, sp, opts = {}) {
  const def = SPEC[kind];
  const now = performance.now();
  const hp = def.hp * (opts.hpMul || 1);
  const mon = {
    kind, species: kind, def, hp, max: hp, speed: (def.speed || 1) * (opts.speedMul || 1),
    gx: sp.gx, gy: sp.gy, x: 0, y: 0, home: sp,
    path: [], state: 'enter', born: now, fade: 0, fadeRate: 2,
    flip: false, phase: Math.random() * 10, flashUntil: 0, atkUntil: 0, nextAtk: 0, target: null, repathAt: 0,
    kx: 0, ky: 0, kt: 0, hurtAt: 0, engagedAt: 0,
    scale: Math.max(1, Math.round(opts.scale || 1)), tint: opts.tint || null, boss: !!opts.boss,
    pose: null, poseUntil: 0, stunUntil: 0, say: null, loot: 0, pack: opts.pack || null,
    get maxHp() { return this.max; },
    get dead() { return GONE.has(this.state); },
    draw(t, nowMs) { drawMonster(this, t, nowMs); }
  };
  if (mon.pack) mon.pack.list.push(mon);
  switch (def.behavior) {
    case 'poison': mon.nextPuff = now + rnd(3000, 6000); break;
    case 'phase': mon.phased = false; mon.phaseAt = now + (def.visibleMs || 3500) * rnd(0.9, 1.2); break;
    case 'charge': mon.nextDash = now + rnd(2500, 4500); mon.charge = null; break;
    case 'ranged': mon.nextThrow = now + rnd(800, 1600); mon.throwAt = 0; break;
    case 'healer': mon.nextHeal = now + rnd(2500, 4500); break;
  }
  if (opts.roam) {
    Object.assign(mon, { roam: true, state: 'roam', fadeRate: 0.45, waitUntil: now + rnd(600, 2500), theta: Math.random() * Math.PI * 2, lamp: null, lampUntil: 0 });
    if (opts.inward) mon.waitUntil = 0;
  } else if (opts.inside) {
    Object.assign(mon, { state: 'chase', fadeRate: 3, engagedAt: now, repathAt: now + 500 });
  } else if (opts.bare) {
    // 부르는 쪽이 상태를 정한다
  } else if (opts.gather) {
    mon.state = 'gather';
    mon.fadeRate = 0.6;
    const Y = yard();
    // 가장자리 근처 마당 칸에 흩어져 모인다
    const near = Y ? Y.tiles.filter(([x, y]) => Math.hypot(x - sp.tx, y - sp.ty) <= 2.3) : [];
    const t = near.length ? pickOne(near) : null;
    const p = t && Y ? yardPath(Y, sp.tx, sp.ty, t[0], t[1]) : null;
    mon.path = p ? p.slice(1).map(([x, y]) => tileStep(x, y, 0.3)) : [];
  } else mon.path = entryRoute(sp);
  syncO(mon);
  return mon;
}
function addMonster(kind, sp, opts) {
  if (!SPEC[kind]) return null;
  const mon = makeMonster(kind, sp, opts);
  monsters.push(mon);
  G().ACTORS.add(mon);
  return mon;
}

// 침략 구성: 웨이브를 거듭할수록 센 종이 풀리고 종류가 다양해진다. 밤엔 유령·늑대·해골이 잘 나온다
function buildQueue(n) {
  const night = isNight();
  const maxTier = Math.min(3, 1 + Math.floor(waveNo / 2) + (night ? 1 : 0));
  let pool = Object.keys(SPEC).filter((k) => spawnable(k) && tierOf(k) <= maxTier);
  if (!pool.length) pool = Object.keys(SPEC).filter(spawnable);
  if (!pool.length) return [];
  const variety = Math.min(pool.length, 2 + Math.floor(waveNo / 3) + (night ? 1 : 0));
  // 아직 덜 잡아 본 종을 조금 더 자주 넣는다
  const chosen = pool.map((k) => ({ k, r: Math.random() + Math.min(1, (kills[k] || 0) / 20) * 0.5 - (night && isNightKind(k) ? 0.4 : 0) }))
    .sort((a, b) => a.r - b.r).slice(0, variety).map((o) => o.k);
  const count = Math.max(1, Math.min(10, n || Math.floor(rnd(3, 7)) + Math.min(3, Math.floor(waveNo / 4)) + (night ? 1 : 0)));
  const base = { slime: 5, bat: 3, golem: 2 };
  const w = (k) => (base[k] ?? (tierOf(k) <= 1 ? 3 : tierOf(k) === 2 ? 2 : 1.5)) * (night && isNightKind(k) ? 2.5 : 1);
  const q = [];
  while (q.length < count) {
    const k = weighted(chosen, w);
    if (SPEC[k].behavior === 'pack') { const pack = { id: ++packSeq, list: [] }; for (let i = 0, s = packSize(k); i < s; i++) q.push({ kind: k, pack }); }
    else q.push({ kind: k });
  }
  return q;
}

// opts: { queue:[{kind, pack, boss, scale, hpMul, speedMul, tint}], at:[tx,ty](건물 안에서 바로), head, body, icon }
function startWave(n, opts = {}) {
  const g = G();
  if (!g?.WORLD || !monstersReady) return false;
  if (wave) return false;
  const queue = (opts.queue ? opts.queue.map((it) => (typeof it === 'string' ? { kind: it } : it)) : buildQueue(n)).filter((it) => SPEC[it.kind]);
  if (!queue.length) return false;
  waveNo++; saveNum(WAVE_KEY, waveNo);
  const at = opts.at;
  const sp = at ? { tx: at[0], ty: at[1], gx: at[0] + 0.5, gy: at[1] + 0.5, cave: false } : spawnPoint(true);
  const Y = at ? null : yard();
  const count = queue.length;
  // 마당이 있으면 한 가장자리에 모두 모였다가(gather) 정문으로 행진한다
  wave = { started: performance.now(), killed: 0, fled: 0, boomed: 0, loot: { ore: 0, coin: 0 }, queue, nextSpawn: performance.now() + 600, origin: sp.cave, sp, yard: !!Y, inside: !!at, readyAt: 0, marchAt: 0, no: waveNo };
  if (!opts.silent) banner({
    kind: 'raid', icon: opts.icon || ICON.slime || ICON.pick, iconScale: opts.iconScale || 2,
    head: opts.head || '몬스터가 쳐들어온다!',
    body: opts.body || (at ? `${count}마리가 튀어나왔다 · 눌러서 물리치자` : Y ? `정문 쪽으로 ${count}마리가 몰려온다 · 눌러서 물리치자` : `${sp.cave ? '광산 동굴' : '정문'}에서 ${count}마리 · 몬스터를 눌러서 물리치자`), ms: 6500
  });
  sfx('waveStart');
  // 쉬던 길드원 몇 명이 소리친다
  const now = performance.now();
  for (const m of g.members.values()) {
    if (m.status === 'rest' && Math.random() < 0.5) { m.chatter = { text: pickOne(['몬스터다!', '무기 챙겨!', '또 왔어?']), until: now + 2600 }; m.nextChat = now + 9000; }
  }
  renderHud();
  return true;
}
function spawnFromQueue(now) {
  const it = wave.queue.shift();
  const opts = { pack: it.pack, boss: it.boss, scale: it.scale, hpMul: it.hpMul, speedMul: it.speedMul, tint: it.tint };
  let sp;
  if (wave.inside) { sp = { ...wave.sp, gx: wave.sp.tx + 0.5 + rnd(-0.3, 0.3), gy: wave.sp.ty + 0.5 + rnd(-0.3, 0.3) }; opts.inside = true; }
  else if (wave.yard && yard()) { sp = { ...wave.sp, gx: wave.sp.tx + 0.5 + rnd(-0.25, 0.25), gy: wave.sp.ty + 0.5 + rnd(-0.25, 0.25) }; opts.gather = true; }
  else sp = spawnPoint();
  const mon = addMonster(it.kind, sp, opts);
  wave.lastSpawn = now;
  if (mon && wave.inside) { mon.fade = 0.3; mon.kt = now; }
  wave.nextSpawn = now + (wave.inside ? 350 : wave.yard ? (it.pack ? 220 : 500 + Math.random() * 500) : 1400 + Math.random() * 900);
  renderHud();
}

function endWave() {
  if (!wave) return;
  const w = wave;
  wave = null;
  for (const id of [...defenders.keys()]) releaseDefender(id);
  if (w.killed) {
    const loot = [w.loot.coin ? `금화 ${w.loot.coin}` : '', w.loot.ore ? `광석 ${w.loot.ore}` : ''].filter(Boolean).join(' · ');
    banner({ kind: 'win', icon: ICON.coin, iconScale: 4, head: '몬스터를 물리쳤다!', body: `${w.killed}마리 퇴치${w.fled ? ` · ${w.fled}마리 도망` : ''}${w.boomed ? ` · ${w.boomed}마리 펑` : ''}${loot ? ` · ${loot} 획득` : ''}`, ms: 4500 });
  } else banner({ kind: 'calm', icon: ICON.pick, iconScale: 3, head: '몬스터가 물러갔다', body: '길드는 다시 평화롭다', ms: 4000 });
  renderHud();
}

function validTarget(m) {
  return m && !m.held && !m.leaving && m.fade >= 1 && m.spot?.kind !== 'exit' && !injAway(m);
}
// 가장 가까운 길드원. 마당이 있으면 이미 다른 몬스터 둘이 붙은 길드원은 덜 고른다(정문에서만 뭉치지 않고 로비로도 퍼지게)
function nearestMember(mon, maxD = Infinity) {
  const spread = !!yard();
  let best = null, bs = Infinity;
  for (const m of G().members.values()) {
    if (!validTarget(m)) continue;
    const d = Math.hypot(m.gx - mon.gx, m.gy - mon.gy);
    if (d > maxD) continue;
    let crowd = 0;
    if (spread) for (const o of monsters) if (o !== mon && o.target === m && (o.state === 'chase' || o.state === 'attack')) crowd++;
    const r = roleOf(m);
    // 도발: 근접 직업이 4칸 안에 있으면 몬스터는 그쪽을 먼저 노린다(원거리·지원이 맞고 싸우지 않게)
    const sc = d + (crowd >= 2 ? 4 * (crowd - 1) : 0) + (r === 'melee' ? (d <= 4 ? -10 : -2) : r === 'tech' ? 0 : 1.5);
    if (sc < bs) { bs = sc; best = m; }
  }
  return best;
}
function chasePath(mon, m) {
  const W = G().WORLD;
  const [sx, sy] = tileOf(mon), [tx, ty] = tileOf(m);
  if (!inMap(sx, sy) || !inMap(tx, ty)) return null;
  const p = W.findPath(sx, sy, tx, ty);
  if (!p) return null;
  return p.slice(1, -1).map(([x, y]) => tileStep(x, y, 0.15)); // 목표 칸 바로 앞에서 멈춘다
}
function moveAlong(o, dt, speed) {
  const st = o.path[0];
  if (!st) return false;
  const dx = st.gx - o.gx, dy = st.gy - o.gy, d = Math.hypot(dx, dy), step = speed * dt;
  const sxd = dx - dy;
  if (Math.abs(sxd) > 0.02) o.flip = sxd < 0;
  if (d <= step) { o.gx = st.gx; o.gy = st.gy; o.path.shift(); }
  else { o.gx += (dx / d) * step; o.gy += (dy / d) * step; }
  syncO(o);
  return true;
}

// ── 마당을 어슬렁거리는 몬스터 ──────────────────────────────────────
const roamCtl = { target: 0, rerollAt: 0, nextSpawn: 0, seeded: false, night: false };
function roamKind(Y, room) {
  const night = isNight();
  const ks = Object.keys(SPEC).filter((k) => spawnable(k) && !SPEC[k].noRoam && (SPEC[k].behavior !== 'pack' || room >= packSize(k) - 1));
  const base = { slime: 4, golem: 2, bat: Y.lamps.length ? 2 : 1 };
  return weighted(ks, (k) => {
    const t = tierOf(k);
    let w = base[k] ?? (t <= 1 ? 2 : t === 2 ? 1.5 : 1);
    if (night) w *= (isNightKind(k) ? 3 : 1) * (t >= 2 ? 1.5 : 1);
    else if (t >= 3) w *= 0.6;
    return w;
  });
}
function spawnRoamer(Y, atEdge, kind, extra = {}) {
  const [tx, ty] = atEdge ? pickOne(Y.edge) : pickOne(Y.roam);
  const k = kind || roamKind(Y, Math.max(0, roamCtl.target - roamMons().length));
  if (!k || !SPEC[k]) return [];
  const opts = { roam: true, inward: atEdge, hpMul: isNight() ? 1.5 : 1, ...extra };
  const n = SPEC[k].behavior === 'pack' ? packSize(k) : 1;
  if (n > 1) opts.pack = { id: ++packSeq, list: [] };
  const out = [];
  for (let i = 0; i < n; i++) {
    const sp = { tx, ty, gx: tx + 0.5 + rnd(-0.3, 0.3), gy: ty + 0.5 + rnd(-0.3, 0.3), edge: true, cave: false };
    const mon = addMonster(k, sp, opts);
    if (mon) { if (i) mon.waitUntil = performance.now() + 400 * i; out.push(mon); }
  }
  return out;
}
// 마당 몬스터 하나를 가장 가까운 어두운 가장자리로 돌려보낸다
function sendHome(m, Y) {
  m.goHome = true;
  const [sx, sy] = tileOf(m);
  let best = null, bd = Infinity;
  for (const [x, y] of Y.edge) { const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = [x, y]; } }
  const p = best && yardPath(Y, sx, sy, best[0], best[1]);
  m.path = p ? p.slice(1).map(([x, y]) => tileStep(x, y, 0.3)) : [];
  m.waitUntil = 0;
  m.charge = null;
}
function updateRoamPopulation(now) {
  const Y = yard();
  if (!Y || !monstersReady) return;
  const night = isNight();
  // 밤에는 더 많이, 더 자주(낮밤 모듈이 없으면 늘 낮)
  if (now > roamCtl.rerollAt || night !== roamCtl.night) {
    roamCtl.night = night;
    roamCtl.target = Math.floor(night ? rnd(5, 9) : rnd(3, 7));
    roamCtl.rerollAt = now + rnd(120000, 240000);
    if (night) roamCtl.nextSpawn = Math.min(roamCtl.nextSpawn, now + 3000);
  }
  const list = roamMons().filter((m) => !GONE.has(m.state) && !m.goHome && !m.migrate && !m.special);
  if (!roamCtl.seeded) {
    // 처음: 마당 곳곳에서 어둠 속에서 스며 나온다
    roamCtl.seeded = true;
    for (let i = list.length, guard = 0; i < roamCtl.target && guard < 12; guard++) i += Math.max(1, spawnRoamer(Y, false).length);
    roamCtl.nextSpawn = now + rnd(15000, 30000);
    return;
  }
  if (list.length < roamCtl.target && now > roamCtl.nextSpawn) {
    spawnRoamer(Y, true);
    roamCtl.nextSpawn = now + (night ? rnd(8000, 15000) : rnd(15000, 30000));
  } else if (list.length > roamCtl.target + 1 || (list.length > roamCtl.target && !list.some((m) => m.pack))) {
    // 너무 많으면 하나(무리면 무리째)가 어둠 속으로 돌아간다
    const solo = list.filter((m) => !m.pack);
    const m = solo.length ? pickOne(solo) : pickOne(list);
    for (const o of m.pack ? m.pack.list : [m]) if (monsters.includes(o) && o.state === 'roam') sendHome(o, Y);
  }
}
function roamWander(mon, Y, now) {
  const [sx, sy] = tileOf(mon);
  const cands = Y.roam.filter(([x, y]) => { const d = Math.hypot(x - sx, y - sy); return d >= 1.5 && d <= 6; });
  for (let i = 0; i < 6 && cands.length; i++) {
    const [tx, ty] = pickOne(cands);
    const p = yardPath(Y, sx, sy, tx, ty);
    if (p && p.length > 1 && p.length <= 12) { mon.path = p.slice(1).map(([x, y]) => tileStep(x, y, 0.3)); return true; } // 길 건너로 크게 돌아가는 곳은 빼고
  }
  mon.waitUntil = now + rnd(1500, 3000);
  return false;
}
const packAlive = (pack) => pack.list.filter((m) => monsters.includes(m) && !GONE.has(m.state) && m.state !== 'bones');
const packLeader = (pack) => packAlive(pack)[0] || null;
function packHowl(pack, now) {
  pack.howled = true;
  pack.howlAt = now;
  const alive = packAlive(pack);
  alive.forEach((m, i) => { setPose(m, 'howl', 1100); m.stunUntil = Math.max(m.stunUntil, now + 900 + i * 60); });
  if (alive[0]) say(alive[0], '아우우~', 1700);
}
// 무리 따라가기: 우두머리가 가는 곳 근처 마당 칸으로
function followLeader(mon, L, Y, now) {
  const dest = L.path.length ? L.path[L.path.length - 1] : L;
  const cx = Math.floor(dest.gx), cy = Math.floor(dest.gy);
  const [sx, sy] = tileOf(mon);
  const cands = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = cx + dx, y = cy + dy;
    if ((dx || dy) && Math.hypot(dx, dy) <= 2 && Y.set.has(Y.key(x, y))) cands.push([x, y]);
  }
  for (let i = 0; i < 4 && cands.length; i++) {
    const [tx, ty] = cands.splice(Math.floor(Math.random() * cands.length), 1)[0];
    const p = yardPath(Y, sx, sy, tx, ty);
    if (p && p.length > 1 && p.length <= 16) { mon.path = p.slice(1).map(([x, y]) => tileStep(x, y, 0.3)); return; }
  }
  mon.waitUntil = now + rnd(500, 1200);
}
function updateRoamer(mon, dt, now) {
  const Y = yard();
  if (!Y) { mon.state = 'leaving'; return; }
  if (mon.goHome && !mon.path.length) { mon.state = 'leaving'; return; }
  mon.fade = Math.min(1, mon.fade + dt * mon.fadeRate);
  // 대이동: 정해진 길로 마당을 가로질러 반대편 어둠으로
  if (mon.migrate) {
    if (!moveAlong(mon, dt, mon.speed * 0.75)) mon.state = 'leaving';
    return;
  }
  // 황금 슬라임 등: 시간이 지나면 달아난다
  if (mon.escapeAt && now > mon.escapeAt && !mon.goHome) { sendHome(mon, Y); say(mon, '안녕~', 1400); }
  if (mon.charge) { stepCharge(mon, dt, now); return; }
  // 박쥐: 가로등 둘레를 맴돈다(가끔 다른 가로등으로)
  if (mon.def.fly && Y.lamps.length && !mon.goHome && !(mon.noLampUntil > now) && behOf(mon) !== 'phase') {
    if (!mon.lamp || now > mon.lampUntil) {
      // 가까운 가로등부터, 마당 길로 닿는 곳만(건물·길 위를 가로질러 날지 않는다)
      const prev = mon.lamp;
      const [sx, sy] = tileOf(mon);
      const cands = Y.lamps.filter((l) => l !== prev).map((l) => ({ l, d: Math.hypot(l.gx - mon.gx, l.gy - mon.gy) + rnd(0, 6) })).sort((a, b) => a.d - b.d);
      mon.lamp = null;
      for (const { l } of cands.slice(0, 4)) {
        const p = yardPath(Y, sx, sy, Math.floor(l.gx), Math.floor(l.gy));
        if (p) { mon.lamp = l; mon.path = p.slice(1).map(([x, y]) => tileStep(x, y, 0.2)); break; }
      }
      if (!mon.lamp) { mon.lamp = prev; mon.noLampUntil = prev ? 0 : now + 20000; }
      mon.lampUntil = now + rnd(15000, 30000);
      if (!mon.lamp) return;
    }
    if (mon.path.length) { moveAlong(mon, dt, mon.speed * 0.6); return; }
    mon.theta += dt * 0.9 * (mon.phase > 5 ? 1 : -1);
    const r = 0.9 + Math.sin(now / 1300 + mon.phase) * 0.15;
    const tx = mon.lamp.gx + Math.cos(mon.theta) * r, ty = mon.lamp.gy + Math.sin(mon.theta) * r;
    const dx = tx - mon.gx, dy = ty - mon.gy, d = Math.hypot(dx, dy), step = Math.max(0.9, mon.speed * 0.7) * dt;
    if (d > 0.001) {
      const k = Math.min(1, step / d);
      mon.gx += dx * k; mon.gy += dy * k;
      const sxd = dx - dy;
      if (Math.abs(sxd) > 0.01) mon.flip = sxd < 0;
    }
    syncO(mon);
    return;
  }
  // 늑대 무리: 우두머리 근처로 따라다닌다
  if (mon.pack && !mon.goHome) {
    const L = packLeader(mon.pack);
    if (L && L !== mon) {
      if (!mon.path.length && now > mon.waitUntil) followLeader(mon, L, Y, now);
      if (mon.path.length) moveAlong(mon, dt, mon.speed * (distTo(mon, L.gx, L.gy) > 2.5 ? 0.75 : 0.5));
      return;
    }
  }
  if (mon.path.length) {
    moveAlong(mon, dt, mon.speed * (mon.def.fly ? 0.6 : 0.45));
    if (!mon.path.length) {
      mon.waitUntil = now + rnd(1500, 5000); // 다 오면 잠깐 멈춰 두리번
      if (mon.pack && Math.random() < 0.35 && !(now - (mon.pack.howlAt || 0) < 12000)) packHowl(mon.pack, now);
    }
    return;
  }
  // 멧돼지: 가끔 마당에서 곧게 돌진
  if (behOf(mon) === 'charge' && now > mon.nextDash && mon.fade >= 1 && !mon.goHome) {
    mon.nextDash = now + rnd(9000, 15000);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of dirs) {
      let ok = true;
      for (let s = 0.5; s <= 3 && ok; s += 0.5) ok = canPass(mon, mon.gx + dx * (s - 0.5), mon.gy + dy * (s - 0.5), mon.gx + dx * s, mon.gy + dy * s);
      if (ok) { startCharge(mon, dx, dy, now, rnd(2.5, 3.5)); return; }
    }
  }
  if (now > mon.waitUntil) roamWander(mon, Y, now);
}

// ── 종별 행동 ────────────────────────────────────────────────────────
// 시간마다 하는 일(독구름 · 치유 · 유령 깜빡임 · 불덩이 던지기): 상태와 상관없이
function behaveTimers(mon, dt, now) {
  const b = behOf(mon);
  if (!b || mon.state === 'retreat' || mon.state === 'leaving' || mon.state === 'flee') return;
  const active = mon.state === 'roam' ? mon.fade >= 0.9 : (mon.state === 'chase' || mon.state === 'attack' || (mon.state === 'enter' && !isOutside(mon)));
  if (b === 'poison' && now > mon.nextPuff) {
    mon.nextPuff = now + (mon.roam ? rnd(9000, 15000) : rnd(5000, 8000));
    if (active) puffCloud(mon, now);
  } else if (b === 'healer' && now > mon.nextHeal) {
    mon.nextHeal = now + (mon.def.healCd || 4500) * rnd(0.9, 1.2);
    if (mon.fade >= 0.9) doHeal(mon, now);
  } else if (b === 'phase' && now > mon.phaseAt) {
    mon.phased = !mon.phased;
    mon.phaseAt = now + (mon.phased ? mon.def.phaseMs || 2500 : mon.def.visibleMs || 3500) * rnd(0.85, 1.15);
    if (mon.phased && Math.random() < 0.3) say(mon, pickOne(['우우~', '스르르…', '못 잡지롱']), 1300);
  }
  if (b === 'ranged' && mon.throwAt && now >= mon.throwAt) { mon.throwAt = 0; launchShot(mon, mon.throwTarget, now); }
}
// 뒤처리: 유령은 흐려진 동안 fade를 낮춰 둔다(포탑도 안 쏜다)
function behaveAfter(mon, dt, now) {
  if (behOf(mon) !== 'phase') return;
  if (mon.phased) mon.fade = Math.min(mon.fade, mon.def.frames.includes('fade1') ? 0.7 : 0.4); // 흐린 그림이 있으면 덜 투명하게(포탑은 0.9 미만이면 안 쏜다)
  else if (mon.fade < 1 && now - mon.born > 2500 && mon.state !== 'leaving' && mon.state !== 'retreat') mon.fade = Math.min(1, mon.fade + dt * 2.5);
}

// 독버섯: 초록 독구름. 안에 있는 길드원은 몇 초 동안 느려진다
function puffCloud(mon, now) {
  setPose(mon, 'puff', 700);
  mon.stunUntil = Math.max(mon.stunUntil, now + 500);
  clouds.push({ gx: mon.gx, gy: mon.gy, r: mon.def.cloudR || 1.6, t0: now, until: now + (mon.def.cloudMs || 5000), seed: Math.random() * 100 });
  if (clouds.length > 8) clouds.shift();
  const g = G();
  for (let i = 0; i < 10; i++) g.spawn({ x: mon.x + rnd(-6, 6), y: mon.y - 10 * g.CS, vx: rnd(-40, 40), vy: rnd(-40, -10), g: 20, life: 0.7, max: 0.7, c: i % 2 ? '#7ed957' : '#4f8f3a', s: 2 });
}
function updateClouds(dt, now) {
  const g = G();
  for (let i = clouds.length - 1; i >= 0; i--) if (now > clouds[i].until) clouds.splice(i, 1);
  for (const m of g.members.values()) {
    if (m.held) continue;
    if (clouds.some((c) => Math.hypot(m.gx - c.gx, m.gy - c.gy) <= c.r)) {
      if (!slowUntil.has(m.id) && m.status === 'rest' && Math.random() < 0.5) { m.chatter = { text: pickOne(['콜록콜록', '몸이 무거워…', '독이다!']), until: now + 2000 }; m.nextChat = now + 8000; }
      slowUntil.set(m.id, now + 2500);
    }
  }
  for (const [id, until] of slowUntil) {
    const m = g.members.get(id);
    if (!m || now > until) { slowUntil.delete(id); slowPrev.delete(id); continue; }
    // 느려짐: core가 이번 프레임에 옮긴 거리의 절반을 되돌린다(같은 걸음 안에서만)
    const pv = slowPrev.get(id);
    if (pv && m.path.length && m.path[0] === pv.st && !m.held) {
      m.gx = pv.gx + (m.gx - pv.gx) * 0.5; m.gy = pv.gy + (m.gy - pv.gy) * 0.5;
      const [x, y] = g.WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y;
    }
    slowPrev.set(id, { gx: m.gx, gy: m.gy, st: m.path[0] });
    if (Math.random() < dt * 3) g.spawn({ x: m.x + rnd(-6, 6), y: g.headTop(m) + rnd(0, 8), vx: 0, vy: -14, g: 0, life: 0.8, max: 0.8, c: '#7ed957', s: 2 });
  }
}
const isSlowed = (m) => (slowUntil.get(m.id) || 0) > performance.now();

// 나무정령: 주변 몬스터를 치유(초록 + 무늬)
function plusFx(cx, cy) {
  const g = G();
  for (const [ox, oy, c] of [[0, -2, '#7ed957'], [-2, 0, '#7ed957'], [0, 0, '#d8f5c0'], [2, 0, '#7ed957'], [0, 2, '#7ed957']]) g.spawn({ x: cx + ox, y: cy + oy, vx: 0, vy: -22, g: 0, life: 1, max: 1, c, s: 2 });
}
function doHeal(mon, now) {
  const r = mon.def.healR || 2.5, amt = mon.def.healAmt ?? 1;
  const hurt = monsters.filter((o) => o !== mon && !GONE.has(o.state) && o.state !== 'bones' && o.hp < o.max && distTo(o, mon.gx, mon.gy) <= r);
  if (!hurt.length && Math.random() > 0.3) return;
  setPose(mon, 'heal', 900);
  mon.stunUntil = Math.max(mon.stunUntil, now + 700);
  const g = G(), CS = g.CS;
  const lift = monLift(mon, now / 1000);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.spawn({ x: mon.x + Math.cos(a) * 16, y: mon.y - lift - 4 + Math.sin(a) * 8, vx: Math.cos(a) * 10, vy: -18, g: 0, life: 0.9, max: 0.9, c: i % 2 ? '#7ed957' : '#d8f5c0', s: 2 });
  }
  plusFx(mon.x, mon.y - lift - 22 * CS * mon.scale);
  for (const o of hurt) {
    o.hp = Math.min(o.max, o.hp + amt);
    o.healedAt = now;
    const ol = monLift(o, now / 1000);
    plusFx(o.x + rnd(-4, 4), o.y - ol - 16 * CS * o.scale);
    pops.push({ wx: o.x, wy: o.y - ol - 8 * CS, text: `+${amt}`, col: '#7ed957', t0: now });
  }
}

// 멧돼지: 멈칫(기 모으기) → 곧게 돌진, 부딪힌 길드원은 크게 밀려난다
function startCharge(mon, dx, dy, now, len) {
  mon.charge = { phase: 'wind', until: now + (mon.def.windMs || 800), dx, dy, left: len || mon.def.dashLen || 6, hit: new Set() };
  const sxd = dx - dy;
  if (Math.abs(sxd) > 0.05) mon.flip = sxd < 0;
  mon.path = [];
}
function stepCharge(mon, dt, now) {
  const c = mon.charge, g = G();
  if (c.phase === 'wind') {
    if (Math.random() < dt * 12) g.spawn({ x: mon.x + (mon.flip ? 10 : -10) + rnd(-4, 4), y: mon.y - 2, vx: (mon.flip ? 30 : -30) + rnd(-10, 10), vy: rnd(-25, -10), g: 60, life: 0.45, max: 0.45, c: 'rgba(160,120,80,A)', s: 3 });
    if (now > c.until) c.phase = 'dash';
    return true;
  }
  const sp = mon.def.dashV || 5;
  const step = Math.min(c.left, sp * dt);
  const nx = mon.gx + c.dx * step, ny = mon.gy + c.dy * step;
  if (!canPass(mon, mon.gx, mon.gy, nx, ny)) { endCharge(mon, now, true); return true; }
  mon.gx = nx; mon.gy = ny; c.left -= step; syncO(mon);
  if (Math.random() < dt * 30) g.spawn({ x: mon.x + rnd(-6, 6), y: mon.y - 2, vx: -c.dx * 20 + rnd(-10, 10), vy: rnd(-20, -5), g: 40, life: 0.5, max: 0.5, c: 'rgba(170,130,90,A)', s: 3 });
  if (!mon.roam) for (const m of g.members.values()) {
    if (!validTarget(m) || c.hit.has(m.id) || Math.hypot(m.gx - mon.gx, m.gy - mon.gy) > 0.8) continue;
    c.hit.add(m.id);
    hurtMember(m, mon, 3);
  }
  if (c.left <= 0.001) endCharge(mon, now, false);
  return true;
}
function endCharge(mon, now, bump) {
  mon.charge = null;
  mon.nextDash = now + (mon.roam ? rnd(9000, 15000) : (mon.def.dashCd || 5000) + rnd(0, 1500));
  mon.path = []; mon.repathAt = 0;
  if (bump) {
    mon.stunUntil = now + 700; mon.kt = now;
    pops.push({ wx: mon.x, wy: mon.y - 30, text: '쿵', col: '#d7dde6', t0: now });
    const g = G();
    for (let i = 0; i < 8; i++) g.spawn({ x: mon.x + rnd(-8, 8), y: mon.y - 6, vx: rnd(-40, 40), vy: rnd(-50, -20), g: 120, life: 0.5, max: 0.5, c: '#d7dde6', s: 2 });
  }
}
function updateCharge(mon, dt, now) {
  if (mon.charge) return stepCharge(mon, dt, now);
  if (now < mon.nextDash || isOutside(mon)) return false;
  const t = mon.target && validTarget(mon.target) && G().members.has(mon.target.id) ? mon.target : nearestMember(mon, mon.def.dashLen || 6);
  if (!t) return false;
  const d = Math.hypot(t.gx - mon.gx, t.gy - mon.gy);
  if (d < 1.2 || d > (mon.def.dashLen || 6)) return false;
  mon.target = t;
  if (!mon.engagedAt) mon.engagedAt = now;
  startCharge(mon, (t.gx - mon.gx) / d, (t.gy - mon.gy) / d, now, Math.min(mon.def.dashLen || 6, d + 1.5));
  return true;
}

// 불꼬마 임프: 사거리 안에 길드원이 있으면 멈춰서 불덩이를 던진다
function updateRanged(mon, dt, now) {
  const range = mon.def.range ?? 4;
  const g = G();
  const t = mon.target && validTarget(mon.target) && g.members.has(mon.target.id) && distTo(mon.target, mon.gx, mon.gy) <= range ? mon.target : nearestMember(mon, range);
  if (!t) return false;
  // 마당을 행진하는 중이면 정문 가까이(사거리 안)에 왔을 때만 멈춘다
  if (mon.state === 'enter' && isOutside(mon)) {
    const gin = GATE_IN();
    if (!gin || Math.hypot(gin[0] + 0.5 - mon.gx, gin[1] + 0.5 - mon.gy) > range + 0.5) return false;
  }
  mon.target = t;
  if (!mon.engagedAt) mon.engagedAt = now;
  const sxd = (t.gx - mon.gx) - (t.gy - mon.gy);
  if (Math.abs(sxd) > 0.05) mon.flip = sxd < 0;
  if (now > mon.nextThrow && !mon.throwAt) {
    setPose(mon, 'throw', 500);
    mon.throwAt = now + 220; mon.throwTarget = t;
    mon.nextThrow = now + (mon.def.throwCd || 2300) * rnd(0.85, 1.15);
  }
  return true;
}
function launchShot(mon, t, now) {
  const g = G();
  if (!t || !g.members.has(t.id) || GONE.has(mon.state)) return;
  const lift = monLift(mon, now / 1000);
  const x0 = mon.x + (mon.flip ? -6 : 6) * g.CS, y0 = mon.y - lift - 14 * g.CS * mon.scale;
  const gx = t.gx + rnd(-0.25, 0.25), gy = t.gy + rnd(-0.25, 0.25);
  const [x1, y1] = g.WORLD.toScreen(gx, gy);
  const d = Math.hypot(x1 - x0, y1 - y0);
  shots.push({ x0, y0, x1, y1, gx, gy, t0: now, dur: Math.max(350, Math.min(1400, (Math.hypot(gx - mon.gx, gy - mon.gy) / (mon.def.shotV || 4)) * 1000)), h: 20 + d * 0.3, kind: mon.kind, p: mon.def.shotP || 1.5 });
}
function shotPos(s, now) {
  const k = Math.min(1, (now - s.t0) / s.dur);
  return { k, x: s.x0 + (s.x1 - s.x0) * k, y: s.y0 + (s.y1 - s.y0) * k - s.h * 4 * k * (1 - k) };
}
function updateShots(dt, now) {
  const g = G();
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    const p = shotPos(s, now);
    if (Math.random() < dt * 40) g.spawn({ x: p.x + rnd(-2, 2), y: p.y + rnd(-2, 2), vx: rnd(-8, 8), vy: rnd(-12, 0), g: 0, life: 0.3, max: 0.3, c: Math.random() < 0.5 ? '#f2c14e' : '#e8574a', s: 2 });
    if (p.k < 1) continue;
    shots.splice(i, 1);
    for (let j = 0; j < 14; j++) { const a = Math.random() * Math.PI * 2, v = rnd(30, 80); g.spawn({ x: s.x1, y: s.y1 - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 20, g: 90, life: 0.5, max: 0.5, c: pickOne(['#f2c14e', '#e8574a', '#fff3a8']), s: 2 }); }
    for (const m of g.members.values()) if (validTarget(m) && Math.hypot(m.gx - s.gx, m.gy - s.gy) <= 0.9) hurtMember(m, { x: s.x1, y: s.y1 + 4 }, s.p || 1.5);
  }
}

// 폭탄 슬라임: 정문(2칸)이나 길드원(1.5칸) 가까이서 심지에 불 → 펑. 그 전에 쓰러뜨리면 그냥 퐁
function updateFuse(mon, dt, now) {
  if (mon.fuseAt) {
    if (Math.random() < dt * 14) { const g = G(); g.spawn({ x: mon.x + rnd(-3, 3), y: mon.y - 22 * g.CS * mon.scale, vx: rnd(-20, 20), vy: rnd(-40, -20), g: 60, life: 0.35, max: 0.35, c: Math.random() < 0.5 ? '#fff3a8' : '#f2c14e', s: 2 }); }
    if (now - mon.fuseAt >= (mon.def.fuseMs || 2200)) boom(mon, now);
    return true;
  }
  const gin = GATE_IN();
  const nearGate = !!yard() && gin && Math.hypot(gin[0] + 0.5 - mon.gx, gin[1] + 0.5 - mon.gy) <= 2;
  if (!nearGate && !nearestMember(mon, 1.5)) return false;
  mon.fuseAt = now;
  if (!mon.engagedAt) mon.engagedAt = now;
  say(mon, '치익…', 1800);
  return true;
}
function boom(mon, now) {
  const g = G();
  mon.state = 'boomed'; mon.boomUntil = now + 420; mon.flashUntil = now + 140;
  setPose(mon, 'boom', 420);
  sfx('explode');
  const lift = monLift(mon, now / 1000), cy = mon.y - lift - 10 * g.CS;
  for (let i = 0; i < 34; i++) { const a = Math.random() * Math.PI * 2, v = rnd(40, 130); g.spawn({ x: mon.x, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 30, g: 110, life: rnd(0.4, 0.8), max: 0.8, c: pickOne(['#fff3a8', '#f2c14e', '#e8574a', '#e8574a', '#5b6170']), s: pickOne([2, 2, 3]) }); }
  for (let i = 0; i < 10; i++) g.spawn({ x: mon.x + rnd(-14, 14), y: cy + rnd(-6, 6), vx: rnd(-10, 10), vy: rnd(-24, -8), g: -4, life: 1.2, max: 1.2, c: 'rgba(90,90,96,A)', s: 4 });
  const R = mon.def.boomR || 2.2;
  for (const m of g.members.values()) if (validTarget(m) && Math.hypot(m.gx - mon.gx, m.gy - mon.gy) <= R) hurtMember(m, mon, 2.5);
  const gin = GATE_IN();
  if (gin && Math.hypot(gin[0] + 0.5 - mon.gx, gin[1] + 0.5 - mon.gy) <= 3.5) {
    const n = Math.min(bank.coin, mon.def.gatePenalty ?? 2);
    if (n > 0) { addCoin(-n); pops.push({ wx: mon.x, wy: mon.y - 40, text: `정문 수리비 금화 -${n}`, col: '#e8574a', t0: now }); }
    sfx('gateHit');
  }
  for (const [, d] of defenders) if (d.mon === mon) d.mon = null;
  if (wave && !mon.roam) wave.boomed++;
}

// 고블린 도둑: 정문까지 와서 금화를 훔쳐 달아난다. 잡으면 되찾는다
function updateThiefEnter(mon, dt, now) {
  const gin = GATE_IN();
  const moving = moveAlong(mon, dt, isOutside(mon) ? Math.max(1.2, mon.speed * 1.5) : mon.speed * 1.2);
  const atGate = gin && Math.hypot(gin[0] + 0.5 - mon.gx, gin[1] + 0.5 - mon.gy) < 0.75;
  if (atGate || !moving) steal(mon, now);
}
function steal(mon, now) {
  const g = G();
  const n = Math.min(bank.coin, Math.floor(rnd(mon.def.stealMin ?? 2, (mon.def.stealMax ?? 4) + 1)));
  if (n > 0) { addCoin(-n); pops.push({ wx: mon.x, wy: mon.y - 30, text: `금화 -${n}`, col: '#e8574a', t0: now }); sfx('gateHit'); }
  mon.loot = n;
  mon.state = 'flee'; mon.target = null;
  if (!mon.engagedAt) mon.engagedAt = now;
  say(mon, n ? '헤헤, 금화 챙겼다' : '쳇, 빈털터리잖아', 2000);
  const W = g.WORLD, h = mon.home, [sx, sy] = tileOf(mon);
  const p = inMap(sx, sy) ? W.findPath(sx, sy, h.tx, h.ty) : null;
  mon.path = p ? p.slice(1).map(([x, y]) => tileStep(x, y, 0.1)) : [];
  mon.path.push({ gx: h.gx, gy: h.gy });
  for (const m of g.members.values()) {
    if (m.status === 'rest' && Math.hypot(m.gx - mon.gx, m.gy - mon.gy) < 7 && Math.random() < 0.6) { m.chatter = { text: pickOne(['도둑이야!', '거기 서!', '내 금화!']), until: now + 2400 }; m.nextChat = now + 9000; }
  }
}

// 해골 병사: 처음 쓰러지면 뼈더미 → 3초 뒤 체력 절반으로 한 번 일어난다
function collapse(mon, now) {
  const g = G();
  mon.state = 'bones'; mon.hp = 0; mon.path = []; mon.target = null; mon.charge = null;
  mon.boneUntil = now + (mon.def.reviveMs || 3000);
  mon.wasOutside = isOutside(mon);
  for (const [, d] of defenders) if (d.mon === mon) d.mon = null;
  for (let i = 0; i < 10; i++) g.spawn({ x: mon.x + rnd(-8, 8), y: mon.y - 10 * g.CS, vx: rnd(-40, 40), vy: rnd(-70, -30), g: 180, life: 0.6, max: 0.6, c: i % 2 ? '#ece6da' : '#c9c1b0', s: 2 });
  say(mon, '덜그럭…', 1200);
}
function updateBones(mon, dt, now) {
  mon.fade = Math.min(1, mon.fade + dt * 2);
  if (now < mon.boneUntil) return;
  mon.revived = true;
  mon.hp = Math.min(mon.max, Math.max(0.5, mon.def.reviveHp ? mon.def.reviveHp * (mon.max / mon.def.hp) : mon.max / 2));
  mon.hurtAt = now;
  setPose(mon, 'rise', 800);
  mon.stunUntil = now + 800;
  if (mon.roam) { mon.state = 'roam'; mon.waitUntil = now + 1200; }
  else if (mon.wasOutside && yard()) { mon.state = 'enter'; const [sx, sy] = tileOf(mon); mon.path = gateRoute(sx, sy); }
  else { mon.state = 'chase'; mon.repathAt = 0; }
  say(mon, '다시 일어났다!', 1500);
}

// 분열 젤리: 쓰러지면 작은 젤리 둘
function splitApart(mon, now) {
  const kind = mon.def.splitInto || 'jelly_small';
  if (!SPEC[kind]) return;
  const n = mon.def.splitCount ?? 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random();
    const gx = mon.gx + Math.cos(a) * 0.35, gy = mon.gy + Math.sin(a) * 0.35;
    const okPos = canPass(mon, mon.gx, mon.gy, gx, gy);
    const c = addMonster(kind, { ...mon.home, gx: okPos ? gx : mon.gx, gy: okPos ? gy : mon.gy }, mon.roam ? { roam: true } : { bare: true });
    if (!c) continue;
    c.home = mon.home; c.fade = 1; c.kt = now; c.flashUntil = now + 120; c.stunUntil = now + 400;
    if (mon.roam) c.waitUntil = now + 500;
    else if (mon.state === 'gather') { c.state = 'gather'; c.marchAt = mon.marchAt; }
    else if (isOutside(c) && yard()) { c.state = 'enter'; const [sx, sy] = tileOf(c); c.path = gateRoute(sx, sy); c.repathAt = now + 700; }
    else { c.state = 'chase'; c.repathAt = 0; c.engagedAt = mon.engagedAt || now; }
    syncO(c);
  }
}

function updateMonster(mon, dt, now) {
  if (mon.state === 'dead') return;
  if (mon.state === 'boomed') { if (now > mon.boomUntil) removeMonster(mon, 'boom'); return; }
  if (mon.state === 'bones') { updateBones(mon, dt, now); return; }
  behaveTimers(mon, dt, now);
  if (now < mon.stunUntil && mon.state !== 'leaving' && mon.state !== 'retreat') { mon.fade = Math.min(1, mon.fade + dt * Math.max(0.5, mon.fadeRate)); behaveAfter(mon, dt, now); return; }
  updateMonsterCore(mon, dt, now);
  behaveAfter(mon, dt, now);
}
function updateMonsterCore(mon, dt, now) {
  const g = G();
  if (mon.bug) { updateBug(mon, dt, now); return; }
  if (mon.state === 'roam') { updateRoamer(mon, dt, now); return; }
  if (mon.state === 'gather') {
    // 침략 무리: 가장자리에서 어둠을 뚫고 나타나 모인다 → 차례로 행진
    mon.fade = Math.min(1, mon.fade + dt * mon.fadeRate);
    if (mon.path.length) moveAlong(mon, dt, mon.speed * 0.6);
    if (mon.marchAt && now >= mon.marchAt) {
      mon.state = 'enter';
      const [sx, sy] = tileOf(mon);
      mon.path = gateRoute(sx, sy);
      mon.repathAt = now + 700;
    }
    if (now - mon.born > 180000) retreat(mon);
    return;
  }
  if (mon.state === 'retreat') {
    mon.fade = Math.min(1, mon.fade + dt * 2);
    if (!moveAlong(mon, dt, mon.speed * 1.4)) {
      mon.fade -= dt * 3;
      mon.state = 'leaving';
    }
    return;
  }
  if (mon.state === 'flee') {
    // 금화를 들고 어둠 속으로
    mon.fade = Math.min(1, mon.fade + dt * 2);
    if (!moveAlong(mon, dt, Math.max(1.2, mon.def.fleeSpeed || mon.speed * 1.35))) {
      if (mon.loot > 0) pops.push({ wx: mon.x, wy: mon.y - 30, text: `금화 ${mon.loot}개를 뺏겼다`, col: '#e8574a', t0: now });
      mon.state = 'leaving';
    }
    return;
  }
  if (mon.state === 'leaving') {
    mon.fade -= dt * (mon.roam ? 0.6 : 2.5); // 마당 몬스터는 어둠 속으로 천천히 사라진다
    if (mon.fade <= 0) removeMonster(mon, 'fled');
    return;
  }
  mon.fade = Math.min(1, mon.fade + dt * Math.max(2, mon.fadeRate));
  // 싸움을 시작하고 약 60초가 지나면 물러난다(행진이 길어도 3분이면 무조건)
  if ((mon.engagedAt && now - mon.engagedAt > 60000) || now - mon.born > 180000) { retreat(mon); return; }
  const b = behOf(mon);
  if (b === 'charge' && updateCharge(mon, dt, now)) return;
  if (b === 'explode' && updateFuse(mon, dt, now)) return;
  if (b === 'ranged' && updateRanged(mon, dt, now)) return;

  if (mon.state === 'enter') {
    if (mon.pack && !mon.pack.howled && yard() && !isOutside(mon)) packHowl(mon.pack, now);
    if (b === 'thief') { updateThiefEnter(mon, dt, now); return; }
    // 들어오는 길에 길드원이 가까이 있으면(광산에서 캐는 중 등) 바로 덤빈다
    // 마당을 행진하는 동안엔 덤비지 않는다(정문을 지나 건물 안에 들어온 뒤부터)
    const near = now > mon.repathAt && !isOutside(mon) ? nearestMember(mon, 2.6) : null;
    if (near) { mon.state = 'chase'; mon.target = near; mon.repathAt = 0; mon.engagedAt = now; }
    // 마당 행진은 조금 빠르게(정문까지 너무 오래 걸리지 않게)
    else if (!moveAlong(mon, dt, isOutside(mon) ? Math.max(1.2, mon.speed * 1.5) : mon.speed)) { mon.state = 'chase'; mon.repathAt = 0; mon.engagedAt = now; }
    if (now > mon.repathAt) mon.repathAt = now + 700;
    return;
  }
  // chase / attack
  let tgt = mon.target;
  if (!validTarget(tgt) || !g.members.has(tgt.id)) { tgt = mon.target = null; mon.repathAt = 0; }
  if (now > mon.repathAt) {
    mon.repathAt = now + 1400 + Math.random() * 400;
    const n = nearestMember(mon);
    if (n) {
      mon.target = tgt = n;
      const d = Math.hypot(n.gx - mon.gx, n.gy - mon.gy);
      if (d > 1.6) { const p = chasePath(mon, n); if (p) mon.path = p; else mon.path = []; }
    }
  }
  const d = tgt ? Math.hypot(tgt.gx - mon.gx, tgt.gy - mon.gy) : Infinity;
  if (tgt && d <= 1.6) {
    mon.state = 'attack';
    mon.path = [];
    const sxd = (tgt.gx - mon.gx) - (tgt.gy - mon.gy);
    if (Math.abs(sxd) > 0.05) mon.flip = sxd < 0;
    if (now > mon.nextAtk) {
      mon.windUntil = now + 420; // 예비 동작: 뒤로 젖혔다가(그리기에서 음수 구간) 앞으로
      mon.atkUntil = now + 840;
      mon.nextAtk = now + 2000 + Math.random() * 900;
      setTimeout(() => { if (!GONE.has(mon.state) && mon.state !== 'bones' && G().members.has(tgt.id) && Math.hypot(tgt.gx - mon.gx, tgt.gy - mon.gy) <= 2.1) hurtMember(tgt, mon, mon.boss ? 2 : 1); }, 580);
    }
  } else {
    mon.state = 'chase';
    if (!moveAlong(mon, dt, mon.speed) && tgt && d > 1.6 && now > mon.repathAt - 1000) mon.repathAt = 0;
  }
}

function retreat(mon) {
  if (mon.state === 'retreat' || GONE.has(mon.state) || mon.state === 'bones') return;
  mon.state = 'retreat';
  mon.target = null; mon.charge = null; mon.fuseAt = 0;
  const W = G().WORLD, h = mon.home;
  const [sx, sy] = tileOf(mon);
  const p = inMap(sx, sy) ? W.findPath(sx, sy, h.tx, h.ty) : null;
  mon.path = p ? p.slice(1).map(([x, y]) => tileStep(x, y, 0.1)) : [];
  if (!h.cave) mon.path.push({ gx: h.gx, gy: h.gy });
  for (const [, d] of defenders) if (d.mon === mon) d.mon = null;
}

function removeMonster(mon, why) {
  mon.state = 'dead';
  const i = monsters.indexOf(mon);
  if (i >= 0) monsters.splice(i, 1);
  G().ACTORS.delete(mon);
  if (wave && why === 'fled' && !mon.roam) wave.fled++;
  if (mon.roam && why === 'killed') roamCtl.nextSpawn = Math.max(roamCtl.nextSpawn, performance.now() + (isNight() ? rnd(8000, 15000) : rnd(15000, 30000)));
  for (const [, d] of defenders) if (d.mon === mon) d.mon = null;
}

// 반환: 맞았으면 true(유령이 흐려져 있거나 뼈더미면 false)
function damageMonster(mon, amt, fromUser) {
  if (GONE.has(mon.state) || mon.state === 'bones') return false;
  const g = G(), now = performance.now();
  if (mon.phased) {
    // 흐려진 유령: 스르륵 빠져나간다
    pops.push({ wx: mon.x, wy: mon.y - 24, text: '스르륵', col: '#c9d6e3', t0: now });
    for (let i = 0; i < 5; i++) g.spawn({ x: mon.x + rnd(-8, 8), y: mon.y - 14 * g.CS, vx: rnd(-20, 20), vy: rnd(-30, -10), g: 0, life: 0.5, max: 0.5, c: 'rgba(220,232,240,A)', s: 2 });
    return false;
  }
  if (now < (mon.weakUntil || 0)) amt *= 1.15; // 학자·서기가 약점을 간파
  mon.hp -= amt;
  mon.hurtAt = now;
  mon.flashUntil = now + 110;
  mon.kt = now;
  if (fromUser) sfx('hit');
  const lift = monLift(mon, now / 1000);
  const cx = mon.x, cy = mon.y - lift - 8 * g.CS * mon.scale;
  const n = fromUser ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rnd(40, 90);
    g.spawn({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 10, g: 60, life: 0.32, max: 0.32, c: i % 3 ? '#fff3a8' : '#ffffff', s: fromUser ? 2 : 1 });
  }
  if (mon.hp <= 0) killMonster(mon);
  return true;
}

const MON_COL = { slime: '#6cc04a', golem: '#8d96a6' };
function killMonster(mon) {
  const g = G(), now = performance.now();
  if (behOf(mon) === 'revive' && !mon.revived) { collapse(mon, now); return; }
  sfx('monsterDie');
  const lift = monLift(mon, now / 1000);
  const s = mon.scale;
  for (let i = 0; i < 16 * s; i++) {
    const a = (i / (16 * s)) * Math.PI * 2;
    g.spawn({ x: mon.x + Math.cos(a) * 6 * s, y: mon.y - lift - 6 * g.CS * s + Math.sin(a) * 4 * s, vx: Math.cos(a) * rnd(14, 30) * s, vy: Math.sin(a) * rnd(8, 18) - 10, g: -6, life: 0.9, max: 0.9, c: 'rgba(236,230,218,A)', s: 4 });
  }
  const col = mon.tint === 'gold' ? '#f2c14e' : mon.def.color || MON_COL[mon.kind] || '#5b6170';
  for (let i = 0; i < 6 * s; i++) g.spawn({ x: mon.x + rnd(-8, 8) * s, y: mon.y - lift - 6 * g.CS * s, vx: rnd(-20, 20), vy: rnd(-40, -20), g: 80, life: 0.6, max: 0.6, c: col, s: 2 });
  const kind = mon.def.loot === 'ore' || mon.kind === 'golem' ? 'ore' : 'coin';
  const drop = [kind];
  if (mon.boss) drop.push('coin', 'coin', 'coin', 'coin', 'ore', 'ore', 'ore');
  if (mon.tint === 'gold') drop.push(...Array(7).fill('coin'));
  for (let i = 0; i < (mon.loot || 0); i++) drop.push('coin');
  if (mon.loot > 0) pops.push({ wx: mon.x, wy: mon.y - 40, text: `금화 ${mon.loot}개를 되찾았다`, col: '#f2c14e', t0: now });
  if (behOf(mon) === 'explode') pops.push({ wx: mon.x, wy: mon.y - 26, text: '퐁', col: '#d7dde6', t0: now });
  const at = [mon.gx, mon.gy];
  drop.forEach((k, i) => setTimeout(() => addDrop(at[0] + (i ? rnd(-0.4, 0.4) : 0), at[1] + (i ? rnd(-0.4, 0.4) : 0), k), i * 90));
  if (mon.bug) onBugDead(mon, now); else noteKill(mon.kind);
  if (wave && !mon.roam && !mon.bug) { wave.killed++; for (const k of drop) wave.loot[k]++; }
  if (behOf(mon) === 'split') splitApart(mon, now);
  removeMonster(mon, 'killed');
}

// 길드원이 맞는다. power: 밀려나는 세기(멧돼지 3 · 폭발 2.5)
function hurtMember(m, src, power = 1) {
  const g = G(), now = performance.now();
  if (!validTarget(m)) return;
  m.fade = 0.5; // 짧게 깜빡(core가 다시 1로 채운다)
  injure(m, power);
  const dx = m.x - src.x, dy = m.y - src.y, d = Math.hypot(dx, dy) || 1;
  knock.set(m.id, { dx: dx / d, dy: dy / d * 0.5, t0: now, p: roleOf(m) === 'melee' ? power * 0.7 : power });
  ouch.set(m.id, { until: now + 1400, text: power >= 2.5 ? pickOne(['으악!', '날아간다!', '아이고!']) : pickOne(['아야!', '아얏!', '앗 따거!']) });
  const top = g.headTop(m);
  const cx = m.x, cy = Math.round((top + m.y) / 2);
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, v = rnd(30, 70);
    g.spawn({ x: cx + rnd(-4, 4), y: cy, vx: Math.cos(a) * v + dx / d * 20, vy: Math.sin(a) * v * 0.6 - 15, g: 90, life: 0.45, max: 0.45, c: i % 2 ? '#e8574a' : '#ffffff', s: 2 });
  }
}

// ── 맞서 싸우는 길드원 ───────────────────────────────────────────────
// 길드원 한 방 세기: 장비(상점) × 훈련(훈련장). 둘 다 없으면 1
const memberPower = (m) => gearBonus(m.id, 'dmg') * trainPower(m);
// 원거리·지원은 몬스터에서 몇 칸 떨어진 곳에 선다(갈 수 있는 칸만)
function fightSpotNear(m, mon) {
  const band = BAND[roleOf(m)];
  if (!band) return fightSpotAdj(m, mon);
  const W = G().WORLD, Y = yard();
  const [mx, my] = tileOf(mon);
  const taken = new Set([...defenders.keys()].filter((id) => id !== m.id).map((id) => G().members.get(id)?.spot).filter((s) => s?.kind === 'fight').map((s) => `${s.tx},${s.ty}`));
  const mid = (band[0] + band[1]) / 2;
  const cands = [];
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const x = mx + dx, y = my + dy;
    const dm = Math.hypot(x + 0.5 - mon.gx, y + 0.5 - mon.gy);
    if (dm < band[0] || dm > band[1]) continue;
    if (!inMap(x, y) || !W.walkable(x, y) || taken.has(`${x},${y}`)) continue;
    if (Y && Y.set.has(Y.key(x, y))) continue;
    cands.push({ x, y, sc: Math.abs(dm - mid) + Math.hypot(x + 0.5 - m.gx, y + 0.5 - m.gy) * 0.35 });
  }
  cands.sort((a, b) => a.sc - b.sc);
  const [ux, uy] = tileOf(m);
  for (const c of cands.slice(0, 4)) {
    if (!inMap(ux, uy) || !W.findPath(ux, uy, c.x, c.y)) continue;
    const sxd = (mon.gx - (c.x + 0.5)) - (mon.gy - (c.y + 0.5));
    return { id: 'fight_' + m.id, kind: 'fight', tx: c.x, ty: c.y, gx: c.x + 0.5, gy: c.y + 0.5, face: 'down', pose: 'stand', dir: sxd < 0 ? 'left' : 'right', lift: 0 };
  }
  return fightSpotAdj(m, mon);
}
function fightSpotAdj(m, mon) {
  const W = G().WORLD, Y = yard();
  const [mx, my] = tileOf(mon);
  const taken = new Set([...defenders.keys()].filter((id) => id !== m.id).map((id) => G().members.get(id)?.spot).filter((s) => s?.kind === 'fight').map((s) => `${s.tx},${s.ty}`));
  let best = null, bd = Infinity;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = mx + dx, y = my + dy;
    if (!inMap(x, y) || !W.walkable(x, y) || taken.has(`${x},${y}`)) continue;
    if (Y && Y.set.has(Y.key(x, y))) continue; // 길드원은 마당으로 나가지 않는다
    const d = Math.hypot(x + 0.5 - m.gx, y + 0.5 - m.gy) + (dx && dy ? 0.3 : 0);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  if (!best) { if (!inMap(mx, my) || (Y && Y.set.has(Y.key(mx, my)))) return null; best = [mx, my]; }
  const [tx, ty] = best;
  const sxd = (mon.gx - (tx + 0.5)) - (mon.gy - (ty + 0.5));
  return { id: 'fight_' + m.id, kind: 'fight', tx, ty, gx: tx + 0.5, gy: ty + 0.5, face: 'down', pose: 'stand', dir: sxd < 0 ? 'left' : 'right', lift: 0 };
}
function sendDefender(m, mon, now) {
  const g = G();
  const spot = fightSpotNear(m, mon);
  if (!spot) return false;
  if (m.spot && m.spot.id !== spot.id && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  g.reserved.set(spot.id, m.id);
  g.sendTo(m, spot);
  m.holdUntil = now + 9000;
  return true;
}
function canDefend(m) {
  return validTarget(m) && m.status !== 'working' && !bugOwner.has(m.id) && !defenders.has(m.id) && m.spot?.kind !== 'fight' && !injBusy(m);
}
// 침략 몬스터 중 아직 살아서 덤비는 중인가(모이는 중·물러나는 중 제외)
const liveWave = (x) => !x.roam && (x.state === 'chase' || x.state === 'attack' || x.state === 'enter' || x.state === 'flee');
// 길드원 m이 지금 붙어 싸울 만한가: 마당이 있으면 건물 안에 들어왔거나 아주 가까운(3.5칸) 몬스터만
function engageable(mon, m) {
  if (!liveWave(mon) || mon.fade < 1) return false;
  if (!yard()) return true;
  return !isOutside(mon) || (mon.target === m && Math.hypot(m.gx - mon.gx, m.gy - mon.gy) <= 2); // 마당으로는 나가 싸우지 않는다(나를 노리는 놈만 예외)
}
// 정문 안쪽 집결 자리(정문 안 칸이 있는 방에서 정문에 가까운 순)
function rallySpot(m) {
  const g = G(), W = g.WORLD;
  const gin = GATE_IN();
  if (!gin) return null;
  const room = W.roomOf(gin[0] + 0.5, gin[1] + 0.5);
  const tiles = (room && W.roomTiles(room.id)) || [gin];
  const taken = new Set([...defenders.keys()].filter((id) => id !== m.id).map((id) => g.members.get(id)?.spot).filter((s) => s?.kind === 'fight').map((s) => `${s.tx},${s.ty}`));
  const out = GATE_OUT() || gin;
  const want = RALLY_D[roleOf(m)] || 1;
  const cands = tiles.filter(([x, y]) => W.walkable(x, y) && !taken.has(`${x},${y}`) && !(x === gin[0] && y === gin[1]))
    .map(([x, y]) => ({ x, y, d: Math.hypot(x - gin[0], y - gin[1]) }))
    .filter((c) => c.d >= 0.9).sort((a, b) => Math.abs(a.d - want) - Math.abs(b.d - want) || a.d - b.d);
  const c = cands[0];
  if (!c) return null;
  const sxd = (out[0] - c.x) - (out[1] - c.y); // 정문 쪽을 바라본다
  return { id: 'fight_' + m.id, kind: 'fight', tx: c.x, ty: c.y, gx: c.x + 0.5, gy: c.y + 0.5, face: 'down', pose: 'stand', dir: sxd < 0 ? 'left' : 'right', lift: 0, rally: true };
}
function sendRally(m, now) {
  const g = G();
  const spot = rallySpot(m);
  if (!spot) return false;
  if (m.spot && m.spot.id !== spot.id && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  g.reserved.set(spot.id, m.id);
  g.sendTo(m, spot);
  m.holdUntil = now + 9000;
  return true;
}
// 몬스터가 아직 마당에 있으면: 경비 → 쉬는 길드원 순으로 정문에 모여 막는다
function rallyAtGate(now, count) {
  const g = G();
  const want = Math.min(wave?.raid ? 4 : 3, Math.max(2, Math.ceil(count / 2)));
  let guard = 0;
  while (defenders.size < want && guard++ < 4) {
    let best = null;
    const gin = GATE_IN();
    for (const m of g.members.values()) {
      if (!canDefend(m)) continue;
      const pri = (m.spot?.act === 'guard' ? 0 : m.status === 'rest' ? 10 : 30) - Math.min(8, gearLv(m) * 2) - (g.traits?.raidBonus?.(m) || 0); // 장비 좋은 길드원 먼저
      const d = pri + Math.hypot(m.gx - gin[0], m.gy - gin[1]);
      if (!best || d < best.d) best = { m, d };
    }
    if (!best) break;
    if (!sendRally(best.m, now)) break;
    defenders.set(best.m.id, { mon: null, rally: true, nextHit: now + 900, resendAt: now + 1500, prevNext: best.m.nextChat });
    best.m.nextChat = now + 1e9;
    best.m.chatter = { text: pickOne(RALLY_SAY[roleOf(best.m)]), until: now + 2400 };
  }
}
function recruitDefenders(now) {
  const g = G();
  let alive = monsters.filter((x) => liveWave(x) && x.fade >= 1);
  if (yard()) {
    const outside = waveMons().filter((x) => x.state !== 'dead' && x.state !== 'retreat' && x.state !== 'leaving');
    const inside = alive.filter((x) => !isOutside(x));
    if (!inside.length) { if (outside.length) rallyAtGate(now, outside.length); return; }
    alive = inside;
  }
  if (!alive.length) return;
  const want = Math.min(wave?.raid ? 4 : 3, alive.length + 1);
  let guard = 0;
  while (defenders.size < want && guard++ < 3) {
    let best = null;
    for (const m of g.members.values()) {
      if (!canDefend(m)) continue;
      const restBonus = m.status === 'rest' ? 0 : 6; // 확인 대기·오류 길드원은 마지막에
      for (const mon of alive) {
        // 아직 동굴 길 깊숙이 있는 몬스터는 길드 안 몬스터보다 덜 급하다
        const d = Math.hypot(m.gx - mon.gx, m.gy - mon.gy) + restBonus + (mon.state === 'enter' ? 4 : 0) - Math.min(8, gearLv(m) * 2) - (behOf(mon) === 'healer' ? 3 : 0) - (g.traits?.raidBonus?.(m) || 0); // 치유하는 나무정령 먼저(성격: 호전적은 앞장, 겁쟁이는 뒤로)
        if (!best || d < best.d) best = { m, mon, d };
      }
    }
    if (!best) break;
    if (!sendDefender(best.m, best.mon, now)) break;
    defenders.set(best.m.id, { mon: best.mon, nextHit: now + 900, resendAt: now + 1200, prevNext: best.m.nextChat });
    best.m.nextChat = now + 1e9;
    best.m.chatter = { text: pickOne(['내가 간다!', '덤벼라!', '길드를 지켜!']), until: now + 2200 };
  }
}
function releaseDefender(id) {
  const g = G();
  const d = defenders.get(id);
  defenders.delete(id);
  const m = g.members.get(id);
  g.reserved.delete('fight_' + id);
  if (!m) return;
  delete m.forceAnim;
  m.holdUntil = 0;
  m.nextChat = performance.now() + 4000 + Math.random() * 6000;
  if (m.spot?.kind === 'fight') { m.spot = null; m.wanderAt = 0; }
  try { g.assignSpots(performance.now()); } catch {}
  void d;
}
function updateDefenders(dt, now) {
  const g = G();
  for (const [id, d] of [...defenders]) {
    const m = g.members.get(id);
    if (!m || m.held || m.leaving || m.status === 'working') { releaseDefender(id); continue; }
    if (!d.mon || GONE.has(d.mon.state) || d.mon.state === 'retreat' || d.mon.state === 'bones') {
      // 다음 몬스터로
      d.mon = null;
      let best = null, bd = Infinity;
      for (const mon of waveMons()) {
        if (!engageable(mon, m)) continue;
        const dd = Math.hypot(m.gx - mon.gx, m.gy - mon.gy) - (behOf(mon) === 'healer' ? 3 : 0);
        if (dd < bd) { bd = dd; best = mon; }
      }
      if (best) { d.mon = best; d.resendAt = 0; d.rally = false; }
      else if (yard() && waveMons().some((x) => x.state === 'gather' || (x.state === 'enter' && isOutside(x)))) {
        // 아직 마당에서 몰려오는 중: 정문 안쪽에서 버틴다
        delete m.forceAnim;
        m.holdUntil = now + 6000;
        if (now > d.resendAt) {
          d.resendAt = now + 1500;
          if (!m.path.length && (m.spot?.kind !== 'fight' || !m.spot.rally)) { sendRally(m, now); d.rally = true; }
        }
        continue;
      } else { releaseDefender(id); continue; }
    }
    const mon = d.mon;
    const dist = Math.hypot(m.gx - mon.gx, m.gy - mon.gy);
    const role = roleOf(m);
    m.holdUntil = now + 6000;
    // 원거리·지원: 몬스터가 다가오면 뒤로 물러나 거리를 지킨다
    if (BAND[role] && now > (d.kiteAt || 0)) {
      const keep = BAND[role][0] - 0.5;
      let th = null, td = keep;
      for (const o of monsters) {
        if (!alive(o) || o.roam || o.fade < 0.6 || !(o.state === 'chase' || o.state === 'attack' || o.state === 'bug')) continue;
        const dd = Math.hypot(m.gx - o.gx, m.gy - o.gy);
        if (dd < td) { td = dd; th = o; }
      }
      if (th) {
        d.kiteAt = now + 1000; d.kiteUntil = now + 1600; d.aim = null; delete m.forceAnim;
        if (sendDefender(m, th, now)) { d.resendAt = now + 1600; if (Math.random() < 0.3) m.chatter = { text: pickOne(['거리 유지!', '뒤로 빠진다!', '너무 가까워!']), until: now + 1500 }; }
      }
    }
    if (now < (d.kiteUntil || 0)) continue;
    if (dist <= REACH[role] && !m.path.length) {
      faceTo(m, mon);
      if (!d.engaged) { d.engaged = now; d.nextBuff = now + 1500 + Math.random() * 1000; d.nextBuild = now + 600; if (Math.random() < 0.5) roleSay(m, role, now); }
      roleAct(m, d, mon, role, now); // 근접: 돌진 · 원거리: 조준 후 발사 · 지원: 버프 · 기술: 설치(세기 = 장비 × 훈련 × 역할)
    } else {
      if (!d.aim) delete m.forceAnim;
      if (now > d.resendAt) {
        d.resendAt = now + 1100;
        const s = m.spot;
        const sd = s ? Math.hypot(s.gx - mon.gx, s.gy - mon.gy) : 99;
        const stale = !s || s.kind !== 'fight' || sd > REACH[role] - 0.2 || (BAND[role] && sd < BAND[role][0] * 0.75);
        if (stale || (!m.path.length && dist > REACH[role])) sendDefender(m, mon, now);
      }
    }
  }
}


// ── 직업별 전투 역할 ─────────────────────────────────────────────────
// 직업(m.key = '종족_직업')마다 싸우는 방식이 다르다. 다른 모듈(대련 등)도 쓰도록 GUILD.play.ROLE로 내보낸다
const ROLE = {
  knight: 'melee', guardian: 'melee', smith: 'melee', miner: 'melee',
  ranger: 'ranged', gunner: 'ranged', mage: 'ranged', navigator: 'ranged', photographer: 'ranged', astronomer: 'ranged',
  alchemist: 'support', bard: 'support', scholar: 'support', scribe: 'support',
  mechanic: 'tech', engineer: 'tech', architect: 'tech', courier: 'tech'
};
const classOf = (m) => String(m?.key || '').split('_')[1] || '';
const roleOf = (m) => ROLE[classOf(m)] || 'melee';
const ROLE_DMG = { melee: 1.4, ranged: 0.9, support: 0.5, tech: 0.8 };
const REACH = { melee: 1.75, tech: 1.75, ranged: 4.6, support: 3.6 };
const BAND = { ranged: [2.8, 4.1], support: [2.0, 3.2] };   // 몬스터와 떨어져 서는 거리(칸)
const RALLY_D = { melee: 1, tech: 1.6, ranged: 2.8, support: 4 }; // 정문 집결: 근접 앞줄 · 원거리 뒤 · 지원은 그 뒤
const HIT_BASE = 0.3; // 길드원 한 방 기본값(몬스터 한 마리와 10~20초 주고받게)
const ROLE_SAY = {
  melee: ['앞은 내가 맡는다!', '받아라!', '이얍!', '물러서지 마!'],
  ranged: ['조준… 발사!', '거리 유지!', '맞혔다!', '뒤는 맡겨!'],
  support: ['힘내, 다들!', '지원 간다!', '조금만 버텨!'],
  tech: ['설치 완료!', '뚝딱뚝딱!', '작동 개시!']
};
const RALLY_SAY = {
  melee: ['앞줄은 내가!', '정문을 막아!'], ranged: ['뒤에서 쏠게!', '사거리 확보!'],
  support: ['뒤를 받칠게!', '다들 힘내!'], tech: ['장비 챙겨!', '설치 준비!']
};
const SHOT_OF = { ranger: 'arrow', gunner: 'bullet', mage: 'bolt', navigator: 'hook', photographer: 'flash', astronomer: 'star', bard: 'note', alchemist: 'flask', scholar: 'page', scribe: 'page' };
// 날아가는 속도(도트/초)와 포물선 높이(도트)
const SHOT_SPEC = { arrow: [260, 10], bullet: [560, 0], bolt: [200, 3], hook: [260, 6], star: [220, 8], note: [170, 12], flask: [150, 16], page: [190, 6], tbullet: [420, 0], flash: [9999, 0] };
const fx = { shots: [], builds: [], rings: [], notes: [], flashes: [], aura: 0, allyIcon: new Map() };
const roleSay = (m, role, now) => { m.chatter = { text: pickOne(ROLE_SAY[role]), until: now + 1800 }; };
const bardOn = () => performance.now() < fx.aura;
const roleDmg = (m) => HIT_BASE * (ROLE_DMG[roleOf(m)] || 1) * memberPower(m) * (bardOn() ? 1.2 : 1);
const record = (id, stat, n = 1, kind) => { try { G().titles?.record?.(id, stat, n, kind); } catch {} };
const alive = (mon) => mon && monsters.includes(mon) && !GONE.has(mon.state) && mon.state !== 'bones';

// ── 버그 몬스터 ──────────────────────────────────────────────────────
// 길드원이 오류(error)에 빠지면 그 책상 곁에 '버그'가 생긴다. 오류 중인 길드원은 싸우지 않고, 쉬는 길드원들이 몰려와 때려잡는다.
// 오류가 풀리면 버그가 약화되어 곧 쓰러진다. 풀리지 않으면 책상에서 계속 버틴다.
const BUG_KIND = 'slime';      // 보통 크기 그대로 쓰는 몬스터 그림(붉은 주황으로 물들임)
const BUG_HP = 15;             // 보통 몬스터(3~5)의 3~4배
const BUG_MAX_TOTAL = 3;
const bugOwner = new Map();    // 오류 길드원 id → 버그 몬스터
const errSince = new Map();    // id → 오류가 시작된 시각
const bugDone = new Set();     // 이번 오류로 이미 버그가 생긴 길드원(오류가 풀려야 다시 생김)
let bugRecruitAt = 0;
const bugs = () => monsters.filter((x) => x.bug && !GONE.has(x.state));
const shortOf = (s, n = 10) => { s = String(s || '작업').replace(/\s+/g, ' ').trim() || '작업'; return s.length > n ? s.slice(0, n) + '…' : s; };
const feedPush = (o) => { try { G().feed?.push?.(o); } catch {} };
function bugSpot(m) {
  const W = G().WORLD, Y = yard();
  const room = W.roomOf(m.gx, m.gy)?.id;
  const [ux, uy] = tileOf(m);
  const c = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = ux + dx, y = uy + dy, d = Math.hypot(dx, dy);
    if (d < 1 || d > 2.4 || !inMap(x, y) || !W.walkable(x, y) || (Y && Y.set.has(Y.key(x, y)))) continue;
    if (room != null && W.roomOf(x + 0.5, y + 0.5)?.id !== room) continue;
    c.push({ x, y, sc: d + Math.random() * 0.8 });
  }
  c.sort((a, b) => a.sc - b.sc);
  const t = c[0] || { x: ux, y: uy };
  return { gx: t.x + 0.5, gy: t.y + 0.5, tx: t.x, ty: t.y };
}
function spawnBug(m, forced) {
  if (!monstersReady || !SPEC[BUG_KIND] || !m || bugOwner.has(m.id) || bugs().length >= BUG_MAX_TOTAL) return null;
  const now = performance.now(), g = G();
  const sp = bugSpot(m);
  const mon = addMonster(BUG_KIND, sp, { bare: true, tint: 'bug', hpMul: BUG_HP / SPEC[BUG_KIND].hp, speedMul: 1.1 });
  if (!mon) return null;
  const short = shortOf(m.data?.title || m.data?.activity?.detail);
  Object.assign(mon, { state: 'bug', bug: true, owner: m.id, special: true, fade: 0, fadeRate: 2.5, hurtAt: 1, bugName: `버그 (${short})`, bugShort: short, bugHome: { gx: sp.gx, gy: sp.gy }, forceErr: !!forced, weak: false, nextAtk: now + 1500, lastHitBy: null });
  bugOwner.set(m.id, mon);
  bugDone.add(m.id);
  const sx = mon.x, sy = mon.y - 10 * g.CS;
  for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = rnd(30, 70); g.spawn({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 10, g: 50, life: 0.5, max: 0.5, c: i % 2 ? '#ff8a4a' : '#e8574a', s: 2 }); }
  ring(mon.x, mon.y, '#e8574a', 24);
  pops.push({ wx: mon.x, wy: mon.y - 40, text: 'BUG 발생!', col: '#ff8a4a', t0: now });
  sfx('eventStart');
  feedPush({ text: `버그 발생: ${short}`, kind: 'error', memberId: m.id, notable: true, gx: sp.gx, gy: sp.gy });
  m.chatter = { text: '으악, 버그다!', until: now + 2400 };
  return mon;
}
function bugWeaken(mon, now) {
  if (mon.weak) return;
  const g = G();
  mon.weak = true;
  mon.hp = Math.max(0.3, Math.min(mon.hp, mon.max * 0.16)); // 체력이 확 깎인다
  mon.stunUntil = now + 1100; mon.hurtAt = now; mon.flashUntil = now + 400; mon.kt = now;
  mon.finishAt = now + 5500; mon.nextAtk = Infinity; mon.target = null; mon.path = [];
  ring(mon.x, mon.y, '#ffd36b', 30); ring(mon.x, mon.y, '#ffffff', 18);
  pops.push({ wx: mon.x, wy: mon.y - 44, text: '약화!', col: '#ffd36b', t0: now });
  pops.push({ wx: mon.x + 10, wy: mon.y - 26, text: '체력 급감', col: '#e8574a', t0: now + 150 });
  for (let i = 0; i < 18; i++) g.spawn({ x: mon.x + rnd(-8, 8), y: mon.y - 8 * g.CS, vx: rnd(-25, 25), vy: rnd(-70, -30), g: 90, life: 0.7, max: 0.7, c: i % 2 ? '#ffd36b' : '#ffffff', s: 2 });
  sfx('hit');
  const o = g.members.get(mon.owner);
  if (o) o.chatter = { text: pickOne(['고쳤다!', '이제 됐어!', '복구 완료!']), until: now + 2400 };
  feedPush({ text: `버그 약화: ${mon.bugShort}`, kind: 'work', memberId: mon.owner });
}
function onBugDead(mon, now) {
  const g = G();
  bugOwner.delete(mon.owner);
  const killer = mon.lastHitBy && g.members.has(mon.lastHitBy) ? mon.lastHitBy : null;
  if (killer) record(killer, 'kill', 1, 'bug');
  if (g.members.has(mon.owner)) record(mon.owner, 'bug_survived');
  pops.push({ wx: mon.x, wy: mon.y - 44, text: '버그 퇴치!', col: '#7ed957', t0: now });
  feedPush({ text: `버그 퇴치: ${mon.bugShort}`, kind: 'done', memberId: killer || mon.owner, notable: true });
}
// 버그 한 마리의 행동: 책상 곁에서 맞서는 길드원을 때린다(오류 길드원은 건드리지 않는다)
function updateBug(mon, dt, now) {
  const g = G();
  if (mon.state === 'leaving') { mon.fade -= dt * 2.5; if (mon.fade <= 0) { bugOwner.delete(mon.owner); removeMonster(mon, 'fled'); } return; }
  mon.fade = Math.min(1, mon.fade + dt * 2.5);
  const o = g.members.get(mon.owner);
  if (!o || o.leaving) { mon.state = 'leaving'; return; }
  if (mon.weak) {
    if (now > mon.finishAt && alive(mon)) { // 약해진 버그는 곧 마무리된다
      if (!mon.lastHitBy) { let bd = Infinity; for (const [id] of defenders) { const f = g.members.get(id); const dd = f ? Math.hypot(f.gx - mon.gx, f.gy - mon.gy) : Infinity; if (dd < bd) { bd = dd; mon.lastHitBy = id; } } }
      damageMonster(mon, mon.hp + 1, false);
    }
    return;
  }
  let tgt = null, bs = Infinity; // 맞서는 길드원 중 가까운 쪽(근접 우선)
  for (const m of g.members.values()) {
    if (m.id === mon.owner || !validTarget(m)) continue;
    const fighting = defenders.get(m.id)?.mon === mon;
    const d = Math.hypot(m.gx - mon.gx, m.gy - mon.gy);
    if (!fighting && d > 3.2) continue;
    const sc = d + (fighting ? -2 : 0) + (roleOf(m) === 'melee' ? -3 : 0);
    if (sc < bs) { bs = sc; tgt = m; }
  }
  mon.target = tgt;
  if (!tgt) { if (mon.path.length) moveAlong(mon, dt, mon.speed); return; }
  const d = Math.hypot(tgt.gx - mon.gx, tgt.gy - mon.gy);
  if (d <= 1.6) {
    mon.path = [];
    const sxd = (tgt.gx - mon.gx) - (tgt.gy - mon.gy);
    if (Math.abs(sxd) > 0.05) mon.flip = sxd < 0;
    if (now > mon.nextAtk) {
      mon.windUntil = now + 420; mon.atkUntil = now + 840; mon.nextAtk = now + 2300 + Math.random() * 900;
      setTimeout(() => { if (alive(mon) && !mon.weak && g.members.has(tgt.id) && Math.hypot(tgt.gx - mon.gx, tgt.gy - mon.gy) <= 2.1) hurtMember(tgt, mon, 1); }, 580);
    }
  } else {
    const away = Math.hypot(tgt.gx - mon.bugHome.gx, tgt.gy - mon.bugHome.gy) > 5; // 책상에서 너무 멀면 쫓지 않는다
    if (!away && now > (mon.repathAt || 0)) { mon.repathAt = now + 1200; const p = chasePath(mon, tgt); mon.path = p || []; }
    if (mon.path.length) moveAlong(mon, dt, mon.speed);
  }
}
// 매 프레임: 오류 감지 · 약화 · 지원군 모집 · 오류 길드원의 허둥지둥
function updateBugs(dt, now) {
  const g = G();
  for (const m of g.members.values()) { // 새 오류 → 버그
    if (m.status !== 'error') { errSince.delete(m.id); if (!bugOwner.has(m.id)) bugDone.delete(m.id); continue; }
    if (m.leaving || m.held || bugOwner.has(m.id) || bugDone.has(m.id)) continue;
    if (!errSince.has(m.id)) errSince.set(m.id, now);
    if (now - errSince.get(m.id) > 1500) spawnBug(m, false);
  }
  const list = bugs();
  if (!list.length) return;
  for (const mon of list) {
    const o = g.members.get(mon.owner);
    if (!mon.weak && o && !mon.forceErr && o.status !== 'error') bugWeaken(mon, now); // 오류가 풀렸다
    if (o && !mon.weak) { // 오류 길드원: 땀 뻘뻘 허둥지둥(싸우지 않는다)
      if (now > (mon.panicAt || 0)) { mon.panicAt = now + 2600; o.chatter = { text: pickOne(['으악, 버그!', '살려줘…', '왜 안 돼?!', '어떡해…']), until: now + 2200 }; o.nextChat = now + 4000; }
      if (Math.random() < dt * 3) { const top = g.headTop(o); g.spawn({ x: o.x + (Math.random() < 0.5 ? -5 : 5) * g.CS, y: top + 2 * g.CS, vx: rnd(-8, 8), vy: rnd(10, 25), g: 40, life: 0.5, max: 0.5, c: '#9fe0ff', s: 2 }); }
    }
  }
  if (now > bugRecruitAt) { // 지원군: 쉬는 길드원이 몰려와 에워싼다
    bugRecruitAt = now + 900;
    for (const mon of list) {
      if (mon.fade < 1) continue;
      const have = [...defenders.values()].filter((d) => d.mon === mon).length;
      let need = (mon.weak ? 0 : 4) - have, guard = 0;
      while (need > 0 && guard++ < 3) {
        let best = null, bd = Infinity;
        for (const m of g.members.values()) {
          if (m.status !== 'rest' || m.id === mon.owner || !canDefend(m)) continue;
          const dd = Math.hypot(m.gx - mon.gx, m.gy - mon.gy) - Math.min(8, gearLv(m) * 2) + (roleOf(m) === 'melee' ? -3 : 0);
          if (dd < bd) { bd = dd; best = m; }
        }
        if (!best || !sendDefender(best, mon, now)) break;
        defenders.set(best.id, { mon, nextHit: now + 900, resendAt: now + 1200, prevNext: best.nextChat });
        best.nextChat = now + 1e9;
        best.chatter = { text: pickOne(['버그 잡으러 간다!', '같이 잡자!', '디버깅 시작!']), until: now + 2200 };
        need--;
      }
    }
  }
}
function drawBugPlates(nowMs) {
  const list = bugs();
  if (!list.length) return;
  const g = G(), ctx = g.ctx, dpr = g.dpr, u = Math.max(1, Math.round(dpr)), t = nowMs / 1000;
  ctx.font = g.tagFont(11);
  ctx.textBaseline = 'top';
  for (const mon of list) {
    if (mon.fade < 0.3) continue;
    const b = monBounds(mon, t);
    const p = g.screenOf((b.x0 + b.x1) / 2, b.y0);
    // 눈에 띄게: 발밑 경고 링(맥박) + 스프라이트 모서리 괄호(깜빡임). 전부 정수 픽셀
    {
      const fp = g.screenOf(mon.x, mon.y), pulse = Math.floor(nowMs / 140) % 6;
      const col = mon.weak ? '#ffd36b' : (Math.floor(nowMs / 280) % 2 ? '#ff4a3a' : '#ffb04a');
      ctx.globalAlpha = Math.max(0, Math.min(1, mon.fade));
      const rx = (14 + (pulse < 3 ? pulse : 6 - pulse) * 2) * u, ry = Math.round(rx / 2);
      const cx = Math.round(fp.x), cy = Math.round(fp.y);
      const dot = (px, py, c) => { ctx.fillStyle = c; ctx.fillRect(px, py, u, u); };
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2, px = cx + Math.round(Math.cos(a) * rx / u) * u, py = cy + Math.round(Math.sin(a) * ry / u) * u;
        dot(px + u, py + u, INK); dot(px, py, col);
      }
      const bw = Math.round((b.x1 - b.x0) / u) * u, bx0 = Math.round(p.x - bw / 2 - 3 * u), bx1 = bx0 + bw + 6 * u;
      const by0 = Math.round(g.screenOf(0, b.y0).y - 2 * u), by1 = Math.round(fp.y + 2 * u), L = 4 * u;
      const off = (Math.floor(nowMs / 200) % 2) * u;
      for (const [x, y, sx, sy] of [[bx0 - off, by0 - off, 1, 1], [bx1 + off, by0 - off, -1, 1], [bx0 - off, by1 + off, 1, -1], [bx1 + off, by1 + off, -1, -1]]) {
        ctx.fillStyle = INK; ctx.fillRect(sx > 0 ? x - u : x - L, sy > 0 ? y - u : y - u + 0, L + u, 3 * u); ctx.fillRect(sx > 0 ? x - u : x - u, sy > 0 ? y - u : y - L, 3 * u, L + u);
        ctx.fillStyle = col; ctx.fillRect(sx > 0 ? x : x - L + u, y, L, u); ctx.fillRect(x, sy > 0 ? y : y - L + u, u, L);
      }
    }
    const label = mon.weak ? `약화 ${mon.bugShort}` : `BUG ${mon.bugShort}`;
    const tw = Math.ceil(ctx.measureText(label).width), pad = 3 * u, h = 13 * u, w = tw + pad * 2;
    const x = Math.round(p.x - w / 2), y = Math.round(p.y - h - 14 * u);
    ctx.globalAlpha = Math.max(0, Math.min(1, mon.fade));
    ctx.fillStyle = INK; ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u);
    ctx.fillStyle = mon.weak && Math.floor(nowMs / 150) % 2 ? '#d9a02e' : mon.weak ? '#8a6a1c' : '#a8281c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, u);
    ctx.fillStyle = '#fff3e0';
    ctx.fillText(label, x + pad, y + Math.round((h - 11 * u) / 2));
    if (mon.weak) { // 약화: 아래 화살표
      const ax = Math.round(p.x), ay = y - 8 * u - (Math.floor(nowMs / 200) % 2) * u;
      ctx.fillStyle = INK; ctx.fillRect(ax - 4 * u, ay - u, 8 * u, 3 * u); ctx.fillRect(ax - 3 * u, ay + 2 * u, 6 * u, 2 * u); ctx.fillRect(ax - 2 * u, ay + 4 * u, 4 * u, 2 * u); ctx.fillRect(ax - u, ay + 6 * u, 2 * u, u);
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(ax - 3 * u, ay, 6 * u, u); ctx.fillRect(ax - 2 * u, ay + 2 * u, 4 * u, u); ctx.fillRect(ax - u, ay + 4 * u, 2 * u, u);
    }
  }
  ctx.globalAlpha = 1;
}
function bugTest(recover) {
  const g = G();
  if (recover) { const l = bugs(); l.forEach((x) => { x.forceErr = false; }); return l.length; }
  const all = [...g.members.values()].filter((m) => !m.leaving && !m.held && !bugOwner.has(m.id));
  const m = pickOne(all.filter((x) => x.status === 'working')) || pickOne(all);
  return m ? !!spawnBug(m, true) : false;
}

// 길드원(또는 설치물)의 한 방: 멈칫(히트스톱) · 밀림 · 숫자
function landHit(mon, amt, from, big, who) {
  if (!alive(mon)) return false;
  const now = performance.now();
  if (who) mon.lastHitBy = who;
  if (!damageMonster(mon, amt, false)) return false;
  if (mon.state === 'dead') {
    if (who && !mon.bug) { record(who, 'kill', 1, mon.kind); if (mon.boss) record(who, 'boss_kill', 1, mon.kind); }
  } else if (mon.state !== 'bones') {
    mon.stunUntil = Math.max(mon.stunUntil || 0, now + (big ? 120 : 70));
    if (from) { const dx = mon.gx - from.gx, dy = mon.gy - from.gy, d = Math.hypot(dx, dy) || 1; mon.kb = { dx: dx / d, dy: dy / d, t0: now, p: big ? 1.6 : 1 }; }
  }
  pops.push({ wx: mon.x + rnd(-6, 6), wy: mon.y - 14, text: String(Math.max(1, Math.round(amt * 10))), col: big ? '#ffd36b' : '#f3ead6', t0: now });
  if (big) sfx('hit');
  return true;
}
function faceTo(m, o) {
  m.face = 'down';
  const sxd = (o.gx - m.gx) - (o.gy - m.gy);
  if (Math.abs(sxd) > 0.05) m.flip = sxd < 0;
}

// 역할별 한 박자
function roleAct(m, d, mon, role, now) {
  if (d.aim) { // 조준이 끝나면 쏜다
    if (now < d.aim.until) return;
    const a = d.aim; d.aim = null;
    m.forceAnim = 'act'; d.actUntil = now + 320;
    if (alive(a.mon)) fireShot(m, a.mon, SHOT_OF[classOf(m)] || 'arrow', roleDmg(m) * (Math.random() < 0.15 ? 1.6 : 1));
    return;
  }
  if (d.actUntil && now > d.actUntil) { d.actUntil = 0; m.forceAnim = role === 'melee' || role === 'tech' ? 'act' : 'idle'; }
  if (!m.forceAnim) m.forceAnim = role === 'melee' || role === 'tech' ? 'act' : 'idle';
  if (role === 'support' && now > d.nextBuff) { d.nextBuff = now + 6000 + Math.random() * 1200; supportBuff(m, d, mon, now); return; }
  if (role === 'tech' && now > d.nextBuild) { d.nextBuild = techBuild(m, d, mon, now) ? now + 9500 : now + 3000; if (d.nextBuild - now > 5000) return; }
  if (now < d.nextHit) return;
  const slow = isSlowed(m) ? 1.6 : 1;
  if (role === 'ranged' || role === 'support') {
    d.aim = { until: now + 380, mon, t0: now };
    m.forceAnim = 'idle';
    d.nextHit = now + (role === 'ranged' ? 2000 + Math.random() * 600 : 2500 + Math.random() * 700) * slow;
  } else {
    d.nextHit = now + (1700 + Math.random() * 600) * slow;
    const big = Math.random() < 0.18;
    d.lunge = { t0: now, mon };
    m.forceAnim = 'act';
    d.pend = { at: now + 130, mon, amt: roleDmg(m) * (big ? 1.6 : 1), big };
    if (Math.random() < 0.12) roleSay(m, role, now);
  }
}

// 투사체: 길드원 손 → 몬스터(또는 아군)
function fireShot(src, tgt, kind, amt, onHit, who) {
  const g = G(), CS = g.CS, now = performance.now();
  const x0 = src.x + (src.flip ? -4 : 4) * CS, y0 = src.y - (src.build ? 6 : 12) * CS;
  const [v, arc] = SHOT_SPEC[kind] || SHOT_SPEC.arrow;
  const dist = Math.hypot(tgt.x - x0, tgt.y - 10 * CS - y0) / CS;
  const dur = kind === 'flash' ? 90 : Math.max(160, Math.min(800, (dist / v) * 1000));
  fx.shots.push({ kind, x0, y0, tgt, t0: now, dur, arc: arc * CS, amt, onHit, who: who ?? (src.build ? src.owner : src.id), from: { gx: src.gx, gy: src.gy }, px: x0, py: y0, lx: x0, ly: y0 });
  if (kind === 'bullet' || kind === 'tbullet') for (let i = 0; i < 3; i++) g.spawn({ x: x0, y: y0, vx: rnd(-20, 20), vy: rnd(-20, 5), g: 0, life: 0.15, max: 0.15, c: '#fff3a8', s: 2 });
  if (kind === 'flash') fx.flashes.push({ x: x0, y: y0, t0: now });
}
function shotTarget(s) {
  const g = G(), CS = g.CS, t = s.tgt;
  if (t.def) { // 몬스터
    if (!alive(t)) return null;
    return [t.x, t.y - monLift(t, performance.now() / 1000) - 8 * CS * (t.scale || 1)];
  }
  if (!g.members.has(t.id)) return null;
  return [t.x, t.y - 9 * CS];
}
function updateRoleShots(now) {
  const g = G(), CS = g.CS;
  for (let i = fx.shots.length - 1; i >= 0; i--) {
    const s = fx.shots[i];
    const tp = shotTarget(s);
    if (tp) { s.tx = tp[0]; s.ty = tp[1]; }
    if (s.tx === undefined) { fx.shots.splice(i, 1); continue; }
    const p = Math.min(1, (now - s.t0) / s.dur);
    s.lx = s.px; s.ly = s.py;
    s.px = s.x0 + (s.tx - s.x0) * p;
    s.py = s.y0 + (s.ty - s.y0) * p - s.arc * 4 * p * (1 - p);
    if ((s.kind === 'bolt' || s.kind === 'star') && Math.random() < 0.6) g.spawn({ x: s.px, y: s.py, vx: rnd(-8, 8), vy: rnd(-8, 8), g: 0, life: 0.25, max: 0.25, c: s.kind === 'bolt' ? '#8fe6f0' : '#ffe17a', s: 1 });
    if (p < 1) continue;
    fx.shots.splice(i, 1);
    if (s.onHit) { try { s.onHit(); } catch {} continue; }
    if (!tp) { for (let k = 0; k < 3; k++) g.spawn({ x: s.tx, y: s.ty, vx: rnd(-20, 20), vy: rnd(-20, 0), g: 40, life: 0.2, max: 0.2, c: '#d7dde6', s: 1 }); continue; }
    const col = { arrow: '#e8e2d4', bullet: '#fff3a8', tbullet: '#fff3a8', bolt: '#8fe6f0', star: '#ffe17a', note: '#ffd36b', page: '#f3ead6', hook: '#c9d6e3', flash: '#ffffff' }[s.kind] || '#ffffff';
    for (let k = 0; k < (s.kind === 'flash' ? 10 : 5); k++) { const a = Math.random() * Math.PI * 2, v = rnd(30, 70); g.spawn({ x: s.tx, y: s.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, g: 30, life: 0.25, max: 0.25, c: col, s: s.kind === 'flash' ? 2 : 1 }); }
    if (s.kind === 'flash') fx.flashes.push({ x: s.tx, y: s.ty, t0: now, big: true });
    landHit(s.tgt, s.amt, s.from, s.amt > 0.5 && s.kind !== 'tbullet', s.who);
  }
}

// 지원: 음유시인 응원 · 연금술사 물약 · 학자·서기 약점 간파
function ring(x, y, col, r = 14) { fx.rings.push({ x, y, col, r, t0: performance.now() }); }
function supportBuff(m, d, mon, now) {
  const g = G(), cls = classOf(m);
  m.forceAnim = 'cheer'; d.actUntil = now + 800;
  if (cls === 'bard') {
    fx.aura = now + 5000;
    ring(m.x, m.y, '#ffd36b', 22);
    for (let i = 0; i < 6; i++) fx.notes.push({ x: m.x + rnd(-8, 8) * g.CS, y: m.y - 14 * g.CS, vx: rnd(-10, 10), t0: now + i * 120 });
    pops.push({ wx: m.x, wy: m.y - 30, text: '공격 +20%', col: '#ffd36b', t0: now });
    m.chatter = { text: pickOne(['힘내라 힘!', '응원가 간다!', '박자 맞춰!']), until: now + 1800 };
  } else if (cls === 'alchemist') {
    // 가장 다친(또는 독구름에 느려진) 아군에게 물약을 던진다
    let best = null, bs = Infinity;
    for (const [id] of defenders) {
      const o = g.members.get(id);
      if (!o || o === m) continue;
      const e = inj.get(id);
      const sc = (e ? e.hp / e.max : 1) - (isSlowed(o) ? 0.5 : 0);
      if (sc < bs) { bs = sc; best = o; }
    }
    const o = best || m;
    m.chatter = { text: pickOne(['물약 받아!', '이거 마셔!', '치료 간다!']), until: now + 1800 };
    fireShot(m, o, 'flask', 0, () => {
      slowUntil.delete(o.id);
      const e = inj.get(o.id);
      if (e && !e.state) e.hp = Math.min(e.max, e.hp + e.max * 0.35);
      plusFx(o.x, o.y - 14 * g.CS);
      for (let k = 0; k < 6; k++) g.spawn({ x: o.x + rnd(-6, 6), y: o.y - 8 * g.CS, vx: rnd(-15, 15), vy: rnd(-40, -15), g: 20, life: 0.6, max: 0.6, c: '#7ed957', s: 2 });
      fx.allyIcon.set(o.id, { kind: 'cross', until: performance.now() + 2500 });
      pops.push({ wx: o.x, wy: o.y - 26, text: '회복', col: '#7ed957', t0: performance.now() });
    });
  } else {
    if (!alive(mon)) return;
    mon.weakUntil = now + 6000;
    ring(mon.x, mon.y, '#9fe0ff', 16);
    pops.push({ wx: mon.x, wy: mon.y - 34, text: '약점 발견!', col: '#9fe0ff', t0: now });
    m.chatter = { text: pickOne(['약점이 보여!', '저기를 노려!', '기록해 뒀어!']), until: now + 1800 };
  }
}

// 기술: 정비사 포탑 · 공학자 덫 · 건축가 바리케이드 · 배달부 지원 요청
function nearFreeTile(m, toward, exclude) {
  const W = G().WORLD, Y = yard();
  const [ux, uy] = tileOf(m);
  const busy = new Set(exclude || []);
  for (const b of fx.builds) busy.add(`${Math.floor(b.gx)},${Math.floor(b.gy)}`);
  for (const [id] of defenders) { const s = G().members.get(id)?.spot; if (s) busy.add(`${s.tx},${s.ty}`); }
  let best = null, bd = Infinity;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = ux + dx, y = uy + dy;
    if (!inMap(x, y) || !W.walkable(x, y) || busy.has(`${x},${y}`) || (Y && Y.set.has(Y.key(x, y)))) continue;
    const dd = toward ? Math.hypot(x + 0.5 - toward.gx, y + 0.5 - toward.gy) : Math.random();
    if (dd < bd) { bd = dd; best = [x, y]; }
  }
  return best;
}
function techBuild(m, d, mon, now) {
  const g = G(), cls = classOf(m);
  if (cls === 'courier') { if (d.called) return false; d.called = true; return callHelp(m, mon, now); }
  const kind = cls === 'mechanic' ? 'turret' : cls === 'engineer' ? 'trap' : cls === 'architect' ? 'wall' : null;
  if (!kind || !alive(mon) || fx.builds.some((b) => b.owner === m.id)) return false;
  let gx, gy;
  if (kind === 'trap') { gx = mon.gx; gy = mon.gy; }
  else {
    const [mx, my] = tileOf(mon);
    const t = nearFreeTile(m, kind === 'wall' ? mon : null, [`${mx},${my}`]);
    if (!t) return false;
    gx = t[0] + 0.5; gy = t[1] + 0.5;
  }
  const [x, y] = g.WORLD.toScreen(gx, gy);
  const build = kind === 'wall' ? 900 : kind === 'trap' ? 500 : 700;
  fx.builds.push({ build: true, kind, owner: m.id, gx, gy, x, y, t0: now, ready: now + build, until: now + 8000 + build, nextShot: 0, power: memberPower(m), flip: false });
  m.forceAnim = 'act'; d.actUntil = now + build;
  m.chatter = { text: kind === 'turret' ? '포탑 설치!' : kind === 'trap' ? '덫 놓는다!' : '바리케이드!', until: now + 1800 };
  return true;
}
function callHelp(m, mon, now) {
  const g = G();
  m.chatter = { text: '지원 요청!', until: now + 2000 };
  ring(m.x, m.y, '#ffd36b', 26);
  if (!alive(mon)) return true;
  let best = null;
  for (const o of g.members.values()) {
    if (!canDefend(o) || o.status !== 'rest') continue;
    const dd = Math.hypot(o.gx - m.gx, o.gy - m.gy);
    if (!best || dd < best.d) best = { o, d: dd };
  }
  if (!best) return true;
  const o = best.o;
  if (sendDefender(o, mon, now)) {
    defenders.set(o.id, { mon, nextHit: now + 900, resendAt: now + 1200, prevNext: o.nextChat });
    o.nextChat = now + 1e9;
    o.chatter = { text: '알았어, 간다!', until: now + 2200 };
    fx.allyIcon.set(o.id, { kind: 'bang', until: now + 2000 });
  }
  return true;
}
function updateBuilds(now) {
  const g = G();
  for (let i = fx.builds.length - 1; i >= 0; i--) {
    const b = fx.builds[i];
    if (now > b.until) {
      fx.builds.splice(i, 1);
      for (let k = 0; k < 6; k++) g.spawn({ x: b.x + rnd(-6, 6), y: b.y - 4, vx: rnd(-15, 15), vy: rnd(-25, -8), g: -4, life: 0.6, max: 0.6, c: 'rgba(220,214,204,A)', s: 3 });
      continue;
    }
    if (now < b.ready) { if (Math.random() < 0.25) g.spawn({ x: b.x + rnd(-5, 5), y: b.y - rnd(2, 10), vx: rnd(-30, 30), vy: rnd(-40, -10), g: 80, life: 0.3, max: 0.3, c: '#ffd36b', s: 1 }); continue; }
    if (b.kind === 'turret' && now > b.nextShot) {
      let tgt = null, bd = 4.5;
      for (const mon of waveMons()) { if (!liveWave(mon) || mon.fade < 1) continue; const dd = Math.hypot(mon.gx - b.gx, mon.gy - b.gy); if (dd < bd) { bd = dd; tgt = mon; } }
      if (tgt) { b.flip = tgt.x < b.x; b.nextShot = now + 1300; b.kick = now; fireShot(b, tgt, 'tbullet', 0.18 * b.power); }
    } else if (b.kind === 'trap' && !b.snap) {
      const mon = waveMons().find((x) => alive(x) && Math.hypot(x.gx - b.gx, x.gy - b.gy) < 0.6);
      if (mon) {
        b.snap = now; b.until = now + 500;
        landHit(mon, 0.5 * b.power, null, true, b.owner);
        if (alive(mon)) mon.stunUntil = Math.max(mon.stunUntil || 0, now + 1200);
        pops.push({ wx: b.x, wy: b.y - 20, text: '철컥!', col: '#d7dde6', t0: now });
      }
    }
  }
}
// 바리케이드 근처 몬스터는 반쯤 느려진다
function slowAt(mon, now) {
  for (const b of fx.builds) if (b.kind === 'wall' && now > b.ready && Math.hypot(mon.gx - b.gx, mon.gy - b.gy) < 1.1) { mon.walled = now; return 0.45; }
  return 1;
}

// 매 프레임: 미룬 근접 타격 · 돌진 · 몬스터 밀림 · 이동 속도(배달부 빠르게, 다친 길드원 절뚝)
const lastPos = new Map();
function updateRoleFx(dt, now) {
  const g = G(), W = g.WORLD, CS = g.CS;
  for (const [id, d] of defenders) {
    const m = g.members.get(id);
    if (!m) continue;
    if (d.pend && now >= d.pend.at) {
      const p = d.pend; d.pend = null;
      if (alive(p.mon) && Math.hypot(m.gx - p.mon.gx, m.gy - p.mon.gy) <= REACH.melee + 0.3) {
        const hx = (m.x + p.mon.x) / 2, hy = (m.y + p.mon.y) / 2 - 10 * CS;
        for (let k = 0; k < 5; k++) g.spawn({ x: hx, y: hy, vx: rnd(-40, 40), vy: rnd(-40, 10), g: 60, life: 0.2, max: 0.2, c: k % 2 ? '#ffffff' : '#ffd36b', s: 2 });
        landHit(p.mon, p.amt, m, p.big, m.id);
      }
    }
    if (d.lunge) {
      const age = now - d.lunge.t0;
      const [bx, by] = W.toScreen(m.gx, m.gy);
      if (age > 260 || m.path.length || knock.has(id) || !alive(d.lunge.mon)) { d.lunge = null; if (!m.path.length && !knock.has(id)) { m.x = bx; m.y = by; } }
      else {
        const t = d.lunge.mon, dx = t.x - bx, dy = t.y - by, dd = Math.hypot(dx, dy) || 1;
        const f = Math.sin((age / 260) * Math.PI) * 5 * CS;
        m.x = bx + Math.round((dx / dd) * f); m.y = by + Math.round((dy / dd) * f * 0.6);
      }
    }
  }
  for (const mon of monsters) {
    if (!mon.kb) continue;
    const age = now - mon.kb.t0;
    if (age > 140 || !alive(mon)) { mon.kb = null; continue; }
    const step = 1.1 * dt * mon.kb.p;
    const nx = mon.gx + mon.kb.dx * step, ny = mon.gy + mon.kb.dy * step;
    if (inMap(Math.floor(nx), Math.floor(ny)) && W.walkable(Math.floor(nx), Math.floor(ny))) { mon.gx = nx; mon.gy = ny; syncO(mon); }
  }
  for (const m of g.members.values()) {
    const lp = lastPos.get(m.id);
    const e = inj.get(m.id);
    let k = 1;
    if (e && (e.state === 'going' || e.state === 'wait')) k = 0.5;
    else if (classOf(m) === 'courier' && defenders.has(m.id)) k = 1.8;
    if (lp && m.path.length && k !== 1 && !m.held) {
      const dx = m.gx - lp[0], dy = m.gy - lp[1], dd = Math.hypot(dx, dy);
      if (dd > 0 && dd < 0.4) {
        if (k < 1) { m.gx = lp[0] + dx * k; m.gy = lp[1] + dy * k; }
        else {
          let rest = dd * (k - 1);
          while (rest > 1e-4 && m.path.length) {
            const st = m.path[0], ex = st.gx - m.gx, ey = st.gy - m.gy, ed = Math.hypot(ex, ey);
            if (ed > rest || m.path.length === 1) { const s = Math.min(rest, ed); if (ed > 0) { m.gx += (ex / ed) * s; m.gy += (ey / ed) * s; } rest = 0; }
            else { m.gx = st.gx; m.gy = st.gy; m.path.shift(); rest -= ed; }
          }
          if (Math.random() < 0.35) g.spawn({ x: m.x + rnd(-3, 3), y: m.y - 1, vx: rnd(-12, 12), vy: rnd(-12, -4), g: 0, life: 0.35, max: 0.35, c: 'rgba(214,200,176,A)', s: 2 });
        }
        const [x, y] = W.toScreen(m.gx, m.gy); m.x = x; m.y = y;
        if (k < 1) m.y -= (Math.floor(now / 170) % 2) * CS; // 절뚝절뚝
      }
    }
    lastPos.set(m.id, [m.gx, m.gy]);
  }
  for (let i = fx.rings.length - 1; i >= 0; i--) if (now - fx.rings[i].t0 > 650) fx.rings.splice(i, 1);
  for (let i = fx.notes.length - 1; i >= 0; i--) if (now - fx.notes[i].t0 > 1000) fx.notes.splice(i, 1);
  for (let i = fx.flashes.length - 1; i >= 0; i--) if (now - fx.flashes[i].t0 > 160) fx.flashes.splice(i, 1);
  for (const [id, a] of fx.allyIcon) if (now > a.until) fx.allyIcon.delete(id);
  if (bardOn() && Math.random() < dt * 3) { // 응원 중: 싸우는 길드원 머리 위로 음표
    const ids = [...defenders.keys()];
    const o = g.members.get(pickOne(ids));
    if (o) fx.notes.push({ x: o.x + rnd(-5, 5) * CS, y: o.y - 16 * CS, vx: rnd(-6, 6), t0: now });
  }
}

// ── 다친 길드원: 양호실(수면실 침대)에서 최소 3분 쉬고 복귀 ─────────────
const INJ_KEY = 'guild.injury';
const INJ_FAST = FAST || Q.get('daynight') === 'fast' || Q.get('injury') === 'fast';
const INJ_MS = INJ_FAST ? 25000 : 180000;
const inj = new Map();  // id → { hp, max, state: ''|'hurt'|'going'|'wait'|'bed', bed, until, left, boostUntil }
const injSaved = (() => { // id → { until(Date.now 기준) } 또는 { left(남은 ms), at }
  const o = loadJSON(INJ_KEY, {});
  const t = Date.now();
  for (const k of Object.keys(o)) { const v = o[k]; if (!v || (v.until && v.until < t) || (!v.until && !(v.left > 0)) || (v.at && t - v.at > 864e5)) delete o[k]; }
  saveJSON(INJ_KEY, o);
  return o;
})();
const saveInj = () => saveJSON(INJ_KEY, injSaved);
const injMax = (m) => (roleOf(m) === 'melee' ? 12 : 7);
const injOf = (m) => { let e = inj.get(m.id); if (!e) { e = { hp: injMax(m), max: injMax(m), state: '' }; inj.set(m.id, e); } return e; };
const injAway = (m) => { const s = inj.get(m?.id)?.state; return s === 'going' || s === 'wait' || s === 'bed'; };
const injBusy = (m) => !!inj.get(m?.id)?.state;
function injure(m, power) {
  const e = injOf(m);
  if (e.state && e.state !== 'hurt') return;
  e.hp = Math.max(0, e.hp - power);
  if (!e.state && e.hp <= e.max * 0.3) { e.state = 'hurt'; e.since = performance.now(); }
}
const healBeds = () => { const S = G().WORLD.spots; const h = S.filter((s) => s.heal); return h.length ? h : S.filter((s) => s.act === 'nap'); };
function waitSpot(m, beds) {
  const g = G(), W = g.WORLD;
  const ws = W.spots.find((s) => (s.act === 'heal_wait' || s.id === 'heal_wait' || s.healWait || s.type === 'heal_wait') && (!g.reserved.has(s.id) || g.reserved.get(s.id) === m.id));
  if (ws) return ws;
  // 없으면 양호실 문 앞 칸
  const b = beds[0];
  const room = b && W.roomOf(b.gx, b.gy);
  if (!room) return null;
  const tiles = (W.roomTiles(room.id) || []).filter(([x, y]) => W.walkable(x, y));
  const inRoom = new Set(tiles.map(([x, y]) => x + ',' + y));
  const taken = new Set([...inj.values()].filter((e) => e.state === 'wait' && e.bed).map((e) => `${e.bed.tx},${e.bed.ty}`));
  for (const s of W.spots) taken.add(`${s.tx},${s.ty}`);
  const door = tiles.filter(([x, y]) => !taken.has(x + ',' + y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => W.walkable(x + dx, y + dy) && !inRoom.has(`${x + dx},${y + dy}`)));
  const t = door[0] || tiles.find(([x, y]) => !taken.has(x + ',' + y));
  if (!t) return null;
  return { id: 'injwait_' + m.id, kind: 'heal_wait', tx: t[0], ty: t[1], gx: t[0] + 0.5, gy: t[1] + 0.5, face: 'down', pose: 'stand', dir: 'right', lift: 0, room: room.id };
}
function claim(m, spot, now) {
  const g = G();
  if (m.spot && m.spot.id !== spot.id && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  g.reserved.set(spot.id, m.id);
  g.sendTo(m, spot);
  m.holdUntil = now + 600000;
}
function unclaim(m, e, now) {
  const g = G();
  if (e.bed && g.reserved.get(e.bed.id) === m.id) g.reserved.delete(e.bed.id);
  if (e.bed && m.spot?.id === e.bed.id) { m.spot = null; m.wanderAt = 0; }
  e.bed = null;
  delete m.forceAnim;
  m.holdUntil = 0;
}
function goInfirmary(m, e, now) {
  const g = G();
  const beds = healBeds();
  let bed = beds.find((s) => !g.reserved.has(s.id) || g.reserved.get(s.id) === m.id);
  if (!bed) {
    // 자는 길드원보다 다친 길드원이 먼저: 한 명을 깨운다
    bed = beds.find((s) => { const o = g.members.get(g.reserved.get(s.id)); return !o || !injBusy(o); });
    if (bed) {
      const o = g.members.get(g.reserved.get(bed.id));
      g.reserved.delete(bed.id);
      if (o) {
        if (o.spot?.id === bed.id) o.spot = null;
        o.holdUntil = 0; o.wanderAt = 0; delete o.forceAnim;
        o.chatter = { text: pickOne(['하암… 비켜줄게', '으음… 다친 사람 먼저', '졸려… 일어날게']), until: now + 2600 };
      }
    }
  }
  const first = !e.announced;
  e.announced = true;
  if (bed) { e.state = 'going'; e.bed = bed; claim(m, bed, now); }
  else { const w = waitSpot(m, beds); e.state = 'wait'; e.bed = w; e.recheck = now + 1000; if (w) claim(m, w, now); else m.holdUntil = now + 600000; }
  if (first) {
    m.chatter = { text: '아야… 양호실 갈게', until: now + 2600 };
    m.nextChat = now + 1e9;
    try { G().feed?.push?.({ text: '부상 → 양호실', kind: 'error', memberId: m.id }); } catch {}
    record(m.id, 'injured');
  }
  try { g.assignSpots(now); } catch {}
}
function healDone(m, e, now) {
  const g = G();
  unclaim(m, e, now);
  inj.delete(m.id);
  delete injSaved[m.id]; saveInj();
  m.chatter = { text: pickOne(['다 나았다!', '개운하다!', '복귀합니다!']), until: now + 2600 };
  m.nextChat = now + 6000;
  for (let k = 0; k < 10; k++) g.spawn({ x: m.x + rnd(-8, 8), y: m.y - rnd(4, 20), vx: rnd(-20, 20), vy: rnd(-50, -20), g: 40, life: 0.7, max: 0.7, c: k % 2 ? '#7ed957' : '#fff3a8', s: 2 });
  try { g.feed?.push?.({ text: '양호실에서 복귀', kind: 'done', memberId: m.id }); } catch {}
  record(m.id, 'healed');
  try { g.assignSpots(now); } catch {}
}
function updateInjury(dt, now) {
  const g = G();
  for (const m of g.members.values()) { // 새로 고침 전에 쉬던 길드원
    const v = injSaved[m.id];
    if (!v || inj.get(m.id)?.state) continue;
    const e = injOf(m);
    e.state = 'hurt'; e.hp = Math.min(e.hp, e.max * 0.3);
    e.left = v.until ? Math.max(1000, v.until - Date.now()) : v.left;
  }
  for (const [id, e] of [...inj]) {
    const m = g.members.get(id);
    if (!m) { if (!e.state) inj.delete(id); continue; }
    if (!e.state) { e.hp = Math.min(e.max, e.hp + dt / 15); if (e.hp >= e.max) inj.delete(id); continue; }
    const free = m.status === 'rest' && !m.leaving && !m.held;
    if (e.state === 'hurt') {
      // 진짜 일 중이면 붕대만 보인다. 웨이브 밖이면 하던 이벤트·교류를 마치고 간다
      if (!free || m._social || (!wave && (m.spot?.kind === 'event' || m.spot?.kind === 'tend'))) continue;
      if (defenders.has(id)) releaseDefender(id);
      goInfirmary(m, e, now);
      continue;
    }
    if (!free) { // 침대에서 일이 생기면 보낸다(남은 시간은 기억)
      if (e.state === 'bed') { e.left = Math.max(1000, e.until - now); e.until = 0; injSaved[id] = { left: e.left, at: Date.now() }; saveInj(); }
      unclaim(m, e, now); e.state = 'hurt';
      try { g.assignSpots(now); } catch {}
      continue;
    }
    if (e.bed && m.spot?.id !== e.bed.id) { // 누가 자리를 가져갔다 → 다시 고른다
      if (g.reserved.get(e.bed.id) === m.id) g.reserved.delete(e.bed.id);
      e.bed = null; e.state = 'hurt'; m.holdUntil = 0;
      continue;
    }
    if (e.state === 'wait') {
      m.holdUntil = now + 600000;
      if (now > e.recheck) {
        e.recheck = now + 1000;
        if (healBeds().some((s) => !g.reserved.has(s.id) || !injBusy(g.members.get(g.reserved.get(s.id)) || {}))) { unclaim(m, e, now); e.state = 'hurt'; }
      }
      continue;
    }
    if (e.state === 'going') {
      m.holdUntil = now + 600000;
      if (m.atSpot && !m.path.length) {
        e.state = 'bed';
        e.until = now + (e.left > 0 ? e.left : INJ_MS);
        e.left = 0; e.nextFx = now + 800;
        injSaved[id] = { until: Date.now() + (e.until - now) }; saveInj();
      }
      continue;
    }
    // 침대: 누워 쉬며 천천히 회복. 물약은 막대만 빨리 채우고 3분 최소는 그대로
    m.holdUntil = now + 600000;
    m.forceAnim = 'sleep';
    m.nextChat = now + 1e9;
    e.hp = Math.min(e.max, e.hp + (e.max / (INJ_MS / 1000)) * dt * (now < (e.boostUntil || 0) ? 3 : 1) * (g.traits?.healMul?.(m) || 1));
    if (now > e.nextFx) { e.nextFx = now + 1400 + Math.random() * 600; plusFx(m.x + rnd(-4, 4), m.y - 12 * g.CS); }
    if (now >= e.until) healDone(m, e, now);
  }
}
// 쉬는 연금술사가 다친 길드원을 돌본다(물약 3번)
const tends = new Map(), tendCd = new Map();
function updateTend(now) {
  const g = G(), W = g.WORLD;
  for (const [aid, t] of [...tends]) {
    const a = g.members.get(aid), p = g.members.get(t.pid);
    const done = !a || !p || inj.get(t.pid)?.state !== 'bed' || a.status !== 'rest' || a.leaving || a.held || a.spot?.id !== t.spot.id || defenders.has(aid) || (t.n >= 3 && now > t.nextPotion - 1800);
    if (done) {
      tends.delete(aid); tendCd.set(aid, now + 40000);
      if (a && a.spot?.id === t.spot.id) {
        g.reserved.delete(t.spot.id); a.spot = null; a.holdUntil = 0; a.wanderAt = 0; delete a.forceAnim;
        if (t.n >= 3) a.chatter = { text: '푹 쉬어!', until: now + 2000 };
        try { g.assignSpots(now); } catch {}
      }
      continue;
    }
    a.holdUntil = now + 20000;
    if (t.actUntil && now > t.actUntil) { t.actUntil = 0; delete a.forceAnim; }
    if (a.atSpot && !a.path.length && now > t.nextPotion && t.n < 3) {
      t.nextPotion = now + 3200; t.n++;
      faceTo(a, p); a.forceAnim = 'act'; t.actUntil = now + 400;
      fireShot(a, p, 'flask', 0, () => {
        const e = inj.get(p.id);
        if (e) { e.hp = Math.min(e.max, e.hp + e.max * 0.2); e.boostUntil = performance.now() + 6000; }
        plusFx(p.x, p.y - 12 * g.CS);
        pops.push({ wx: p.x, wy: p.y - 20, text: '치료', col: '#7ed957', t0: performance.now() });
      });
    }
  }
  const patients = [...g.members.values()].filter((m) => inj.get(m.id)?.state === 'bed' && ![...tends.values()].some((t) => t.pid === m.id));
  if (!patients.length) return;
  for (const a of g.members.values()) {
    if (!patients.length) break;
    if (classOf(a) !== 'alchemist' || tends.has(a.id) || a.status !== 'rest' || a.leaving || a.held || a.forceAnim || a._social || defenders.has(a.id) || injBusy(a)
      || now < (tendCd.get(a.id) || 0) || now < (a.holdUntil || 0) || a.spot?.kind === 'event') continue;
    const p = patients.shift();
    const [bx, by] = tileOf(p);
    const used = new Set(W.spots.map((s) => `${s.tx},${s.ty}`));
    let best = null, bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = bx + dx, y = by + dy;
      if ((!dx && !dy) || !inMap(x, y) || !W.walkable(x, y) || used.has(`${x},${y}`)) continue;
      const dd = Math.hypot(dx, dy);
      if (dd < bd) { bd = dd; best = [x, y]; }
    }
    if (!best) continue;
    const sxd = (p.gx - (best[0] + 0.5)) - (p.gy - (best[1] + 0.5));
    const spot = { id: 'tend_' + a.id, kind: 'tend', tx: best[0], ty: best[1], gx: best[0] + 0.5, gy: best[1] + 0.5, face: 'down', pose: 'stand', dir: sxd < 0 ? 'left' : 'right', lift: 0 };
    if (a.spot && g.reserved.get(a.spot.id) === a.id) g.reserved.delete(a.spot.id);
    g.reserved.set(spot.id, a.id);
    g.sendTo(a, spot);
    a.holdUntil = now + 20000;
    a.chatter = { text: '내가 봐 줄게!', until: now + 2200 };
    tends.set(a.id, { pid: p.id, spot, nextPotion: 0, n: 0 });
  }
}

// ── 밤의 습격: 밤이 될 때마다 한 번, 노을이 지고 몇 초 뒤 ──────────────
const raidCtl = { night: false, at: 0, done: true };
function nightRaid() {
  if (wave || !monstersReady) return false;
  const pool = Object.keys(SPEC).filter((k) => spawnable(k) && (isNightKind(k) || tierOf(k) <= 2));
  if (!pool.length) return false;
  const count = Math.min(9, 4 + Math.floor(waveNo / 3));
  const q = [];
  while (q.length < count) {
    const k = weighted(pool, (x) => (isNightKind(x) ? 3 : 1));
    if (SPEC[k].behavior === 'pack') { const pack = { id: ++packSeq, list: [] }; for (let i = 0, s = Math.min(3, packSize(k)); i < s; i++) q.push({ kind: k, pack }); }
    else q.push({ kind: k });
  }
  const lead = q.find((it) => isNightKind(it.kind)) || q[0];
  const ok = startWave(0, { queue: q, head: '밤의 습격!', body: `어둠 속에서 ${q.length}마리가 몰려온다 · 모두 제자리로!`, icon: monIcon(lead.kind) || ICON.slime, iconScale: 1 });
  if (ok && wave) { wave.raid = true; if (yard()) rallyAtGate(performance.now(), 8); }
  return ok;
}
function updateNightRaid(now) {
  const dn = G().daynight;
  if (!dn?.isNight) return;
  let n = false;
  try { n = !!dn.isNight(); } catch { return; }
  if (n && !raidCtl.night) { raidCtl.at = now + (INJ_FAST ? 2500 : rnd(4000, 7000)); raidCtl.done = false; }
  raidCtl.night = n;
  if (!n || raidCtl.done || now < raidCtl.at) return;
  if (!monstersReady || !G().members.size) return;
  if (wave) { raidCtl.at = now + 3000; return; } // 다른 습격이 끝나면
  raidCtl.done = true;
  if (!EV.fire('nightraid')) nightRaid();
}

// ── 습격 경보: 밤의 습격 약 60초 전부터 카운트다운 · 붉은 경광등 · 길드원 외침 ──
const WARN_MS = INJ_FAST ? 15000 : 60000;
const raidWarn = { active: false, left: 0, at: 0, fake: 0, said: new Set(), el: null, sec: -1 };
const WARN_SAY = ['곧 습격이다!', '밤이 온다, 준비해!', '무기 챙겨!', '정문 지켜!', '또 오겠지…', '다들 제자리로!'];
function warnDom() {
  if (raidWarn.el) return raidWarn.el;
  const el = document.createElement('div');
  el.id = 'raidWarn'; el.hidden = true;
  (document.getElementById('stage') || document.body).appendChild(el);
  return (raidWarn.el = el);
}
function warnShout(now, n) {
  const ms = [...G().members.values()].filter((m) => !m.leaving && !m.held && !injAway(m));
  for (let i = 0; i < n && ms.length; i++) {
    const m = ms.splice(Math.floor(Math.random() * ms.length), 1)[0];
    m.chatter = { text: pickOne(WARN_SAY), until: now + 2600 }; m.nextChat = now + 9000;
  }
}
function updateRaidWarn(now) {
  const g = G(), W = raidWarn;
  let left = 0;
  if (W.fake) { left = W.fake - now; if (left <= 0) { W.fake = 0; left = 0; } }
  else {
    const dn = g.daynight;
    try { if (dn?.nextChangeAt && !dn.isNight()) { const nx = dn.nextChangeAt(); if (nx) left = nx - Date.now(); } } catch { left = 0; }
    if (left > WARN_MS || left <= 0 || wave) left = 0;
  }
  const on = left > 0 && monstersReady && g.members.size > 0;
  if (!on) {
    if (W.active) { W.active = false; W.left = 0; W.said.clear(); if (W.el) W.el.hidden = true; document.body.classList.remove('raidwarn-on'); }
    return;
  }
  W.left = left;
  const el = warnDom();
  const total = W.fake ? Math.max(left, W.total || left) : WARN_MS;
  if (!W.active) {
    W.active = true; W.at = now; W.said.clear(); W.sec = -1; W.total = W.fake ? left : WARN_MS;
    el.hidden = false; document.body.classList.add('raidwarn-on');
    sfx('eventStart');
    warnShout(now, 3);
    feedPush({ text: `습격 경보: ${Math.ceil(left / 1000)}초 뒤 밤의 습격`, kind: 'error', notable: true });
    W.said.add('start');
  }
  const frac = left / (W.total || total);
  for (const [key, f, n] of [['half', 0.5, 2], ['last', 0.17, 3]]) {
    if (frac <= f && !W.said.has(key)) { W.said.add(key); warnShout(now, n); feedPush({ text: `습격까지 ${Math.ceil(left / 1000)}초`, kind: 'error' }); }
  }
  const sec = Math.ceil(left / 1000);
  if (sec !== W.sec) {
    W.sec = sec;
    const mm = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, '0');
    el.className = 'on';
    el.innerHTML = `<div class="plate pev k-raid"><span class="pev-ico">${ICON.slime ? iconImgTag(ICON.slime, 2) : ''}</span>
      <div class="pev-txt"><b>습격 경보! <span class="rw-t">${mm}:${ss}</span></b><span>곧 밤의 습격 · 정문으로 몬스터가 몰려온다</span></div></div>`;
  }
}
// 붉은 경광등: 정문 앞과 가로등 위에서 번쩍 + 화면 가장자리 붉은 띠
function drawRaidWarn(nowMs) {
  const W = raidWarn;
  if (!W.active) return;
  const g = G(), ctx = g.ctx, u = Math.max(1, Math.round(g.dpr));
  const flash = Math.floor(nowMs / 250) % 2;
  const urgent = W.left < (W.total || WARN_MS) * 0.17;
  const spots = [];
  const Y = yard();
  try { const o = GATE_OUT(); if (o) spots.push(g.WORLD.toScreen(o[0] + 0.5, o[1] + 0.5)); } catch {}
  if (Y) for (const l of Y.lamps) spots.push(g.WORLD.toScreen(l.gx, l.gy));
  spots.forEach((s, i) => {
    const p = g.screenOf(s[0], s[1]);
    const cx = Math.round(p.x), cy = Math.round(p.y);
    const on = (flash + i) % 2 === 0 || urgent;
    const top = cy - (i === 0 ? 34 : 40) * u; // 경광등 높이
    ctx.fillStyle = INK; ctx.fillRect(cx - 3 * u, top - 4 * u, 6 * u, 6 * u); ctx.fillRect(cx - 4 * u, top + 2 * u, 8 * u, 2 * u);
    ctx.fillStyle = on ? '#ff4a3a' : '#7a2a22'; ctx.fillRect(cx - 2 * u, top - 3 * u, 4 * u, 4 * u);
    if (on) {
      ctx.fillStyle = '#ffd0c8'; ctx.fillRect(cx - u, top - 3 * u, u, u);
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#ff4a3a';
      ctx.fillRect(cx - 6 * u, top - u, 2 * u, u); ctx.fillRect(cx + 4 * u, top - u, 2 * u, u); ctx.fillRect(cx - u, top - 7 * u, u, 2 * u);
      ctx.globalAlpha = 1;
      if (i === 0) { // 정문 앞 바닥 경고 링
        ctx.fillStyle = '#ff4a3a';
        for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; ctx.fillRect(cx + Math.round(Math.cos(a) * 18) * u, cy + Math.round(Math.sin(a) * 9) * u, u, u); }
      }
    }
  });
  if (flash || urgent) {
    const w = g.cv.width, h = g.cv.height, b = 3 * u;
    ctx.globalAlpha = urgent ? 0.8 : 0.5; ctx.fillStyle = '#c0301f';
    ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b); ctx.fillRect(0, 0, b, h); ctx.fillRect(w - b, 0, b, h);
    ctx.globalAlpha = 1;
  }
}

// ── 보스 등장 컷인 ──────────────────────────────────────────────────
const BOSS_TITLE = { golem: '동굴의 주인', treant: '숲의 노인', skeleton: '무덤의 기사', ghost: '안개의 망령', boar: '들판의 폭군', wolf: '달빛 사냥꾼', slime: '끈적한 왕', jelly: '출렁이는 군주', mushroom: '독버섯 여왕', goblin: '약탈단 두목', imp: '불꽃 악동', bomber: '폭약 장인', bat: '밤하늘 그림자' };
const CUT_IN = 320, CUT_HOLD = 1200, CUT_OUT = 320, CUT_ALL = CUT_IN + CUT_HOLD + CUT_OUT;
let cutin = null;
function startCutin(kind) {
  if (cutin) return false;
  const img = monIcon(kind);
  if (!img) return false;
  const g = G();
  cutin = { t0: performance.now(), img, name: `거대한 ${SPEC[kind]?.name || kind}`, title: BOSS_TITLE[kind] || '어둠의 우두머리', freeze: new Map([...g.members.values()].map((m) => [m.id, [m.gx, m.gy]])) };
  return true;
}
// 컷인 동안: 길드원은 그 자리에 멈추고 몬스터·웨이브 시계도 멈춘다
function holdCutin(dt, now) {
  if (!cutin) return false;
  if (now - cutin.t0 > CUT_ALL) { cutin = null; return false; }
  const g = G();
  for (const m of g.members.values()) {
    const f = cutin.freeze.get(m.id);
    if (!f || m.held) continue;
    m.gx = f[0]; m.gy = f[1];
    const [x, y] = g.WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y;
  }
  if (wave) { wave.nextSpawn += dt * 1000; if (wave.readyAt) wave.readyAt += dt * 1000; }
  for (const mon of monsters) { if (mon.marchAt) mon.marchAt += dt * 1000; if (mon.nextAtk) mon.nextAtk += dt * 1000; }
  return true;
}
function drawCutin(nowMs) {
  if (!cutin) return;
  const g = G(), ctx = g.ctx, W = g.cv.width, H = g.cv.height, u = Math.max(1, Math.round(g.dpr));
  const age = nowMs - cutin.t0;
  if (age > CUT_ALL) return;
  const a = Math.max(0, Math.min(1, age / 200, (CUT_ALL - age) / 200));
  ctx.fillStyle = `rgba(16,10,8,${(0.4 * a).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
  let off = 0;
  if (age < CUT_IN) off = -W * Math.pow(1 - age / CUT_IN, 3);
  else if (age > CUT_IN + CUT_HOLD) off = W * Math.pow((age - CUT_IN - CUT_HOLD) / CUT_OUT, 3);
  off = Math.round(off / u) * u;
  const img = cutin.img, sc = (img.height > 30 ? 2 : 3) * u;
  const bh = Math.max(img.height * sc + 14 * u, 76 * u);
  const y0 = Math.round((H - bh) / 2 / u) * u;
  ctx.fillStyle = INK; ctx.fillRect(off, y0, W, bh);
  ctx.fillStyle = '#efe2c4'; ctx.fillRect(off, y0 + 3 * u, W, bh - 6 * u);
  ctx.fillStyle = '#b8432f'; ctx.fillRect(off, y0 + 5 * u, W, 2 * u); ctx.fillRect(off, y0 + bh - 7 * u, W, 2 * u);
  // 초상: 원본 도트를 정수 배로
  const pw = img.width * sc + 8 * u, ph = img.height * sc + 8 * u;
  const px = off + Math.max(16 * u, Math.round(W * 0.16 / u) * u), py = y0 + Math.round((bh - ph) / 2 / u) * u;
  ctx.fillStyle = INK; ctx.fillRect(px - u, py - u, pw + 2 * u, ph + 2 * u);
  ctx.fillStyle = '#3a2f28'; ctx.fillRect(px, py, pw, ph);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, px + 4 * u, py + 4 * u, img.width * sc, img.height * sc);
  const tx = px + pw + 14 * u;
  let ty = y0 + Math.round((bh - 52 * u) / 2 / u) * u;
  ctx.textBaseline = 'top';
  ctx.font = g.tagFont(12); ctx.fillStyle = '#b8432f'; ctx.fillText('보스 출현', tx, ty);
  ty += 16 * u;
  ctx.font = g.tagFont(24); ctx.fillStyle = INK; ctx.fillText(cutin.name, tx, ty);
  ty += 28 * u;
  ctx.font = g.tagFont(12); ctx.fillStyle = '#5a4a3c'; ctx.fillText(cutin.title, tx, ty);
}

// ── 역할 효과 그리기(월드 좌표, 도트 단위 = CS) ───────────────────────
function px(ctx, x, y, w, h, c, CS) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w * CS, h * CS); }
const BANDAGE = pixCanvas(['.kkkkk.', 'kwwrwwk', 'kwwrwwk', 'krrrrrk', 'kwwrwwk', 'kwwrwwk', '.kkkkk.'], { k: INK, w: '#f3ead6', r: '#d8453a' });
const NOTE = pixCanvas(['..kk', '..kw', '..k.', 'kkk.', 'kyk.', 'kkk.'], { k: INK, w: '#ffd36b', y: '#ffd36b' });
const NOTE2 = pixCanvas(['.yy', '.y.', 'yy.', 'yy.'], { y: '#ffd36b' });
const CROSS = pixCanvas(['.kkk.', 'kkgkk', 'kgggk', 'kkgkk', '.kkk.'], { k: INK, g: '#7ed957' });
const BANG = pixCanvas(['kk', 'yy', 'yy', 'yy', 'kk', 'yy', 'kk'], { k: INK, y: '#ffd36b' });
const LENS = pixCanvas(['.kkk..', 'kbbbk.', 'kbwbk.', 'kbbbk.', '.kkkk.', '....kk'], { k: INK, b: '#9fe0ff', w: '#ffffff' });
const WARN = pixCanvas(['kkk', 'krk', 'krk', 'krk', 'kkk', 'krk', 'kkk'], { k: INK, r: '#ff6a55' });
// 투사체(2배 크기): 2도트 굵기 · 1도트 어두운 윤곽 · 짧은 꼬리. 도트 격자에 맞춰 그린다
function drawShot(ctx, s, CS) {
  let dx = (s.tx ?? s.px) - s.px, dy = (s.ty ?? s.py) - s.py;
  if (Math.hypot(s.px - s.lx, s.py - s.ly) > 0.5) { dx = s.px - s.lx; dy = s.py - s.ly; }
  const dd = Math.hypot(dx, dy) || 1; dx /= dd; dy /= dd;
  const q = (v) => Math.round(v / CS) * CS;
  const x = q(s.px), y = q(s.py);
  const dot = (ox, oy, w, h, c) => px(ctx, x + ox * CS, y + oy * CS, w, h, c, CS);
  const at = (i) => [Math.round(-dx * i), Math.round(-dy * i)]; // 진행 방향 뒤쪽 i번째 도트
  const line = (n, col, hi) => { // 윤곽(4x4)을 먼저, 그 위에 2x2 색
    for (let i = 0; i < n; i++) { const [a, b] = at(i); dot(a - 2, b - 2, 4, 4, INK); }
    for (let i = 0; i < n; i++) { const [a, b] = at(i); dot(a - 1, b - 1, 2, 2, col(i)); }
    if (hi) { const [a, b] = at(0); dot(a - 1, b - 1, 1, 1, hi); }
  };
  const trail = (c, n = 3, from = 1) => { ctx.save(); for (let k = 0; k < n; k++) { const [a, b] = at(from + k * 2); ctx.globalAlpha = 0.55 - k * 0.17; dot(a - 1, b - 1, 2, 2, c); } ctx.restore(); };
  switch (s.kind) {
    case 'arrow': case 'hook':
      trail(s.kind === 'hook' ? '#c9d6e3' : '#f3ead6', 3, 9);
      line(9, (i) => (i < 2 ? (s.kind === 'hook' ? '#dfe9f3' : '#ffffff') : i > 6 ? '#e8e2d4' : '#b98a5a'));
      break;
    case 'bullet': case 'tbullet':
      trail('#fff3a8', 3, 5);
      line(4, (i) => (i < 2 ? '#fff3a8' : '#d98a2b'), '#ffffff');
      break;
    case 'bolt': case 'star': {
      const c1 = s.kind === 'bolt' ? '#5fd3e6' : '#ffe17a', c2 = s.kind === 'bolt' ? '#bff4fb' : '#fff3c4';
      trail(c1, 3, 3);
      dot(-3, -2, 6, 4, INK); dot(-2, -3, 4, 6, INK);
      dot(-2, -1, 4, 2, c1); dot(-1, -2, 2, 4, c1); dot(-1, -1, 2, 2, c2);
      if (s.kind === 'star') { dot(-4, 0, 1, 1, c1); dot(3, -1, 1, 1, c1); dot(0, -4, 1, 1, c1); dot(-1, 3, 1, 1, c1); }
      break;
    }
    case 'note': ctx.drawImage(NOTE2, Math.round(x - 3 * CS), Math.round(y - 4 * CS), 6 * CS, 8 * CS); break;
    case 'flask':
      dot(-1, -5, 2, 2, '#b98a5a'); dot(-3, -3, 6, 6, INK); dot(-2, -3, 4, 5, '#7ed957'); dot(-2, -3, 4, 1, '#c8f0a8'); dot(-1, -1, 1, 1, '#ffffff');
      break;
    case 'page':
      dot(-4, -3, 8, 6, INK); dot(-3, -2, 6, 4, '#f3ead6'); dot(-3, 0, 6, 1, '#b8a888'); dot(-3, 1, 4, 1, '#b8a888');
      break;
    default: break;
  }
}
function drawBuild(ctx, b, now, CS) {
  const q = Math.min(1, (now - b.t0) / (b.ready - b.t0));
  const x = Math.round(b.x), y = Math.round(b.y);
  const fade = b.until - now < 600 ? (Math.floor(now / 90) % 2 ? 0.4 : 1) : 1;
  ctx.globalAlpha = fade;
  if (b.kind === 'turret') {
    const h = Math.ceil(q * 9);
    const kick = b.kick && now - b.kick < 120 ? CS : 0;
    const dir = b.flip ? -1 : 1;
    // 받침 → 몸통 → 포신 순으로 아래부터 쌓인다
    const rows = [[-3, -1, 7, 1, INK], [-3, -2, 7, 1, '#5b6170'], [-2, -3, 5, 1, '#5b6170'], [-2, -4, 5, 1, INK], [-2, -5, 5, 1, '#8d96a6'], [-2, -6, 5, 1, '#8d96a6'], [-2, -7, 5, 1, '#c9d6e3'], [-1, -8, 3, 1, INK], [-1, -9, 3, 1, '#d98a2b']];
    for (let i = 0; i < Math.min(h, rows.length); i++) { const r = rows[i]; px(ctx, x + r[0] * CS, y + r[1] * CS, r[2], r[3], r[4], CS); }
    if (q >= 1) { px(ctx, x + (dir > 0 ? 3 : -6) * CS - dir * kick, y - 6 * CS, 3, 1, INK, CS); px(ctx, x + (dir > 0 ? 3 : -6) * CS - dir * kick, y - 5 * CS, 3, 1, '#5b6170', CS); }
  } else if (b.kind === 'trap') {
    const shut = b.snap;
    px(ctx, x - 4 * CS, y - CS, 9, 1, q < 1 ? '#5b6170' : INK, CS);
    if (q >= 1) {
      for (let i = 0; i < 4; i++) px(ctx, x + (-4 + i * 2 + (shut ? 1 : 0)) * CS, y - (shut ? 3 : 2) * CS, 1, shut ? 2 : 1, '#c9d6e3', CS);
      if (!shut) { px(ctx, x - 4 * CS, y - 2 * CS, 1, 1, '#8d96a6', CS); px(ctx, x + 4 * CS, y - 2 * CS, 1, 1, '#8d96a6', CS); }
    }
  } else if (b.kind === 'wall') {
    const n = Math.ceil(q * 3);
    for (let i = 0; i < n; i++) { px(ctx, x + (-5 + i * 4) * CS, y - 8 * CS, 2, 8, '#8a5a32', CS); px(ctx, x + (-5 + i * 4) * CS, y - 8 * CS, 2, 1, '#b98a5a', CS); }
    if (q >= 1) { px(ctx, x - 6 * CS, y - 6 * CS, 12, 1, '#b98a5a', CS); px(ctx, x - 6 * CS, y - 3 * CS, 12, 1, '#b98a5a', CS); px(ctx, x - 6 * CS, y - 5 * CS, 12, 1, INK, CS); }
  }
  ctx.globalAlpha = 1;
}
function drawRoleFx(t, now) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  ctx.imageSmoothingEnabled = false;
  for (const b of fx.builds) drawBuild(ctx, b, now, CS);
  // 버프 고리: 점 16개로 그린 타원이 퍼진다
  for (const r of fx.rings) {
    const p = (now - r.t0) / 650, R = r.r * CS * (0.3 + p * 0.9);
    ctx.globalAlpha = Math.max(0, 1 - p);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; px(ctx, r.x + Math.cos(a) * R, r.y - 2 * CS + Math.sin(a) * R * 0.5, 1, 1, r.col, CS); }
  }
  ctx.globalAlpha = 1;
  for (const n of fx.notes) {
    const p = (now - n.t0) / 1000;
    if (p < 0) continue;
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.drawImage(NOTE, Math.round(n.x + n.vx * p * CS + Math.sin(p * 8) * 2 * CS), Math.round(n.y - p * 14 * CS), 4 * CS, 6 * CS);
  }
  ctx.globalAlpha = 1;
  for (const f of fx.flashes) { // 사진사 플래시
    const p = (now - f.t0) / 160, R = (f.big ? 4 : 2) * CS;
    ctx.globalAlpha = 1 - p;
    px(ctx, f.x - R, f.y - CS, (2 * R) / CS + 1, 1, '#ffffff', CS); px(ctx, f.x - CS, f.y - R, 1, (2 * R) / CS + 1, '#ffffff', CS);
  }
  ctx.globalAlpha = 1;
  for (const s of fx.shots) if (s.px !== undefined && s.kind !== 'flash') drawShot(ctx, s, CS);
  // 몬스터: 공격 직전 느낌표 · 약점 돋보기 · 조준선
  for (const mon of monsters) {
    if (!alive(mon) || mon.fade < 0.5) continue;
    const b = monBounds(mon, t);
    const cx = Math.round((b.x0 + b.x1) / 2);
    if (now < (mon.windUntil || 0)) ctx.drawImage(WARN, cx - Math.round(1.5 * CS), Math.round(b.y0 - 10 * CS), 3 * CS, 7 * CS);
    if (now < (mon.weakUntil || 0)) ctx.drawImage(LENS, cx + 4 * CS, Math.round(b.y0 - 6 * CS), 6 * CS, 6 * CS);
    if (mon.walled && now - mon.walled < 200 && Math.random() < 0.15) g.spawn({ x: mon.x + rnd(-6, 6), y: mon.y - 2, vx: rnd(-8, 8), vy: -8, g: 0, life: 0.3, max: 0.3, c: 'rgba(185,138,90,A)', s: 2 });
  }
  for (const [id, d] of defenders) {
    const m = g.members.get(id);
    if (!m) continue;
    if (d.aim && alive(d.aim.mon)) { // 조준: 모서리 네 개가 좁혀진다
      const mon = d.aim.mon, b = monBounds(mon, t);
      const p = Math.min(1, (now - d.aim.t0) / 380);
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + mon.y) / 2;
      const R = Math.round((10 - 5 * p)) * CS;
      const col = p >= 1 ? '#ff6a55' : '#ffd36b';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        px(ctx, cx + sx * R - (sx > 0 ? CS : 0), cy + sy * R - (sy > 0 ? CS : 0), 1, 1, col, CS);
        px(ctx, cx + sx * R - (sx > 0 ? 2 * CS : -CS), cy + sy * R - (sy > 0 ? CS : 0), 1, 1, col, CS);
        px(ctx, cx + sx * R - (sx > 0 ? CS : 0), cy + sy * R - (sy > 0 ? 2 * CS : -CS), 1, 1, col, CS);
      }
    }
    const top = g.headTop(m);
    if (bardOn()) ctx.drawImage(NOTE2, Math.round(m.x - 8 * CS), Math.round(top - 2 * CS), 3 * CS, 4 * CS);
  }
  for (const [id, a] of fx.allyIcon) {
    const m = g.members.get(id);
    if (!m) continue;
    const img = a.kind === 'cross' ? CROSS : BANG;
    ctx.drawImage(img, Math.round(m.x + 5 * CS), Math.round(g.headTop(m) - 2 * CS + Math.sin(now / 150) * CS), img.width * CS, img.height * CS);
  }
  // 다친 길드원: 머리 옆 붕대
  for (const [id, e] of inj) {
    if (!e.state || e.state === 'bed') continue;
    const m = g.members.get(id);
    if (!m || m.fade < 0.5) continue;
    ctx.drawImage(BANDAGE, Math.round(m.x + 4 * CS), Math.round(g.headTop(m) - CS), 7 * CS, 7 * CS);
  }
}
// 침대 위 회복 막대 + 남은 시간(화면 좌표)
function drawInjuryUI(nowMs) {
  const g = G(), ctx = g.ctx, u = Math.max(1, Math.round(g.dpr));
  for (const [id, e] of inj) {
    if (e.state !== 'bed') continue;
    const m = g.members.get(id);
    if (!m) continue;
    const p = g.screenOf(m.x, g.headTop(m));
    const w = 26 * u, h = 4 * u;
    const x = Math.round(p.x - w / 2), y = Math.round(p.y - 8 * u);
    const frac = Math.max(0, Math.min(1, e.hp / e.max));
    ctx.fillStyle = INK; ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u);
    ctx.fillStyle = '#24402a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#7ed957'; ctx.fillRect(x, y, Math.round(w * frac), h);
    ctx.fillStyle = '#c8f0a8'; ctx.fillRect(x, y, Math.round(w * frac), u);
    const s = Math.max(0, Math.ceil((e.until - nowMs) / 1000));
    const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    ctx.font = g.tagFont(12); ctx.textBaseline = 'top';
    const tw = Math.ceil(ctx.measureText(txt).width);
    const tx = Math.round(p.x - tw / 2), ty = y - 15 * u;
    ctx.fillStyle = INK;
    for (const [ox, oy] of [[-u, 0], [u, 0], [0, -u], [0, u]]) ctx.fillText(txt, tx + ox, ty + oy);
    ctx.fillStyle = '#c8f0a8'; ctx.fillText(txt, tx, ty);
  }
}

// ── 떨어진 전리품 ────────────────────────────────────────────────────
function addDrop(gx, gy, kind) {
  const d = {
    kind, gx, gy, x: 0, y: 0, t0: performance.now(), vx: rnd(-14, 14),
    draw(t, nowMs) { drawDrop(this, nowMs); }
  };
  syncO(d);
  drops.push(d);
  G().ACTORS.add(d);
}
function updateDrops(dt, now) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    const age = now - d.t0;
    if (age < 500) { d.x += d.vx * dt; }
    if (age > 1700) {
      drops.splice(i, 1);
      G().ACTORS.delete(d);
      if (d.kind === 'ore') addOre(1); else { addCoin(1); sfx('coin'); }
      pops.push({ wx: d.x, wy: d.y - 12, text: d.kind === 'ore' ? '광석 +1' : '금화 +1', col: d.kind === 'ore' ? '#d7dde6' : '#f2c14e', t0: now });
    }
  }
}
function drawDrop(d, nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  const age = (nowMs - d.t0) / 1000;
  let z = 0;
  if (age < 0.5) z = Math.max(0, Math.sin((age / 0.5) * Math.PI) * 22);
  else if (age < 0.75) z = Math.sin(((age - 0.5) / 0.25) * Math.PI) * 5;
  else if (age > 1.45) z = (age - 1.45) * 120;
  const alpha = age > 1.45 ? Math.max(0, 1 - (age - 1.45) * 4) : 1;
  const ic = ICON[d.kind];
  const X = Math.round(d.x), Y = Math.round(d.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  ctx.fillRect(X - 3 * u, Y - 1, 6 * u, 2);
  ctx.drawImage(ic, X - 4 * u, Math.round(Y - 8 * u - z), 8 * u, 8 * u);
  ctx.restore();
}

// ── 몬스터 그리기 ────────────────────────────────────────────────────
function monLift(mon, t) {
  if (!mon.def.fly) return 0;
  const CS = G().CS;
  const bob = Math.round(Math.sin(t * 5 + mon.phase) * 1.5);
  const dive = performance.now() < mon.atkUntil ? -4 : 0;
  return ((mon.def.lift || 4) + bob + dive) * CS;
}
// 프레임 고르기: 종마다 가진 프레임 이름으로. 특수 프레임(행동용)은 기본 걷기·숨쉬기 순환에서 뺀다
const SPECIAL = new Set(['attack', 'hurt', 'die', 'puff', 'carry', 'bones', 'rise', 'fade1', 'fade2', 'dash', 'throw', 'fireball', 'fireball2', 'fuse1', 'fuse2', 'boom', 'heal', 'howl', 'hop']);
const MOVING = new Set(['enter', 'chase', 'retreat', 'roam', 'gather', 'flee', 'bug']);
function baseFrames(def) {
  const fr = def.frames, has = (n) => fr.includes(n);
  const plain = fr.filter((f) => !SPECIAL.has(f));
  const idle = has('idle1') && has('idle2') ? ['idle1', 'idle2'] : has('idle') ? ['idle'] : [plain[0] || fr[0]];
  const walk = has('walk1') && has('walk2') ? ['walk1', 'walk2'] : has('hop') ? [idle[0], 'hop'] : null;
  return { idle, walk, fly: plain.length ? plain : fr };
}
function monFrame(mon, t, nowMs) {
  const def = mon.def, fr = def.frames, has = (n) => fr.includes(n);
  const B = def._base || (def._base = baseFrames(def));
  const tt = t + mon.phase;
  const pose = mon.pose && nowMs < mon.poseUntil ? mon.pose : null;
  // 오래 가는 모습: 뼈더미 · 펑 · 일어나기 · 심지 · 흐려짐 · 돌진
  if (mon.state === 'bones') return has('bones') ? 'bones' : has('die') ? 'die' : B.idle[0];
  if (mon.state === 'boomed') return has('boom') ? 'boom' : B.idle[0];
  if (pose === 'rise' && has('rise')) return 'rise';
  if (mon.fuseAt && has('fuse1')) return has('fuse2') && Math.floor(nowMs / 130) % 2 ? 'fuse2' : 'fuse1';
  if (mon.phased && has('fade1')) return has('fade2') && Math.floor(tt * 3) % 2 ? 'fade2' : 'fade1';
  if (mon.charge) { if (mon.charge.phase === 'dash' && has('dash')) return 'dash'; if (mon.charge.phase === 'wind') return B.idle[0]; }
  // 잠깐 하는 동작: 독구름 · 던지기 · 치유 · 울부짖기
  if (pose && has(pose)) return pose;
  if (nowMs < mon.atkUntil && has('attack')) return 'attack';
  if (mon.hurtAt && nowMs - mon.hurtAt < 180 && has('hurt')) return 'hurt';
  if (mon.state === 'flee' && mon.loot > 0 && has('carry')) return 'carry';
  if (def.fly) return B.fly[Math.floor(tt * (nowMs < mon.atkUntil ? 12 : 8)) % B.fly.length];
  if (mon.path.length && MOVING.has(mon.state) && B.walk) return B.walk[Math.floor(tt * (mon.state === 'flee' ? 6 : 4)) % 2];
  return B.idle[Math.floor(tt * 2) % B.idle.length];
}
function drawMonster(mon, t, nowMs) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  const base = MIMG[mon.kind];
  if (!base) return;
  const img = (mon.tint === 'gold' && tintedSheet(mon.kind, 'gold', GOLD_RAMP)) || (mon.tint === 'bug' && tintedSheet(mon.kind, 'bug', BUG_RAMP)) || base;
  const s = mon.scale || 1, u = CS * s; // 보스는 정수 배(2배)로 크게
  const fw = MDEF.frameW, fh = MDEF.frameH, [fx, fy] = MDEF.foot;
  const fr = mon.def.frames;
  const fi = Math.max(0, fr.indexOf(monFrame(mon, t, nowMs)));
  // 맞으면 살짝 밀리고, 공격할 땐 목표 쪽으로 한 걸음
  let ox = 0;
  const kAge = nowMs - mon.kt;
  if (kAge < 160) ox = Math.round((mon.flip ? 1 : -1) * 3 * CS * (1 - kAge / 160));
  if (nowMs < mon.atkUntil && mon.target) {
    const k = Math.sin(((mon.atkUntil - nowMs) / 420) * Math.PI);
    ox += Math.round((mon.target.x - mon.x > 0 ? 1 : -1) * 3 * CS * k);
  }
  // 기 모으기 · (그림이 없을 때) 심지: 부들부들
  if (mon.charge?.phase === 'wind' || (mon.fuseAt && !fr.includes('fuse1'))) ox += (Math.floor(nowMs / 60) % 2 ? 1 : -1) * CS;
  const X = Math.round(mon.x) + ox, Y = Math.round(mon.y);
  const lift = monLift(mon, t);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  let a = Math.max(0, Math.min(1, mon.fade));
  if (mon.state === 'bones' && !fr.includes('bones')) a *= 0.45;
  if (mon.state === 'boomed') a *= Math.max(0, Math.min(1, (mon.boomUntil - nowMs) / 420));
  ctx.globalAlpha = a;
  // 그림자(길드원과 같은 모양, 날면 작게)
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  if (mon.def.fly) { ctx.fillRect(X - 3 * u, Y - 1, 6 * u, 2); ctx.fillRect(X - 2 * u, Y - 2, 4 * u, 2 + CS); }
  else if (mon.kind === 'golem' || s > 1) { ctx.fillRect(X - 7 * u, Y - 1, 14 * u, 2); ctx.fillRect(X - 6 * u, Y - 2, 12 * u, 3 + CS); }
  else { ctx.fillRect(X - 6 * CS, Y - 1, 12 * CS, 2); ctx.fillRect(X - 5 * CS, Y - 2, 10 * CS, 3 + CS); }
  const dy = Y - fy * u - lift;
  const blit = (src) => {
    if (mon.flip) { ctx.save(); ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(src, fi * fw, 0, fw, fh, X - (fw - fx) * u, dy, fw * u, fh * u); ctx.restore(); }
    else ctx.drawImage(src, fi * fw, 0, fw, fh, X - fx * u, dy, fw * u, fh * u);
  };
  blit(img);
  if (mon.bug && mon.weak && MWHITE[mon.kind] && Math.floor(nowMs / 130) % 2) { ctx.globalAlpha = a * 0.55; blit(MWHITE[mon.kind]); ctx.globalAlpha = a; } // 약화: 번쩍번쩍
  // 건물에서 멀리 어둠 속에 있을수록 어둡게(가로등 불빛 안은 밝게)
  const dark = 1 - brightAt(mon.gx, mon.gy);
  if (dark > 0.02 && MBLACK[mon.kind]) { ctx.globalAlpha = a * dark; blit(MBLACK[mon.kind]); }
  const white = nowMs < mon.flashUntil
    || (mon.fuseAt && !fr.includes('fuse1') && Math.floor(nowMs / 120) % 2)
    || (mon.state === 'boomed' && !fr.includes('boom'));
  if (white && MWHITE[mon.kind]) { ctx.globalAlpha = a * 0.85; blit(MWHITE[mon.kind]); }
  ctx.globalAlpha = a;
  const b = MBOX[mon.kind] || { x0: 8, y0: 10, x1: 28, y1: 30 };
  const top = dy + b.y0 * u;
  // 도둑: carry 그림이 없으면 머리 위에 금화
  if (mon.state === 'flee' && mon.loot > 0 && !fr.includes('carry')) {
    const c = ICON.coin;
    ctx.drawImage(c, X - Math.floor(c.width / 2) * CS, top - (c.height + 1) * CS + (Math.floor(nowMs / 160) % 2) * CS, c.width * CS, c.height * CS);
  }
  // 보스: 왕관
  if (mon.boss && ICON.crown) { const c = ICON.crown; ctx.drawImage(c, X - Math.floor(c.width / 2) * u, top - (c.height - 1) * u, c.width * u, c.height * u); }
  // 황금 슬라임: 반짝이
  if (mon.tint === 'gold' && a > 0.5 && Math.random() < 0.12) g.spawn({ x: X + rnd(-8, 8) * s, y: top + rnd(0, 10) * u, vx: 0, vy: -10, g: 0, life: 0.6, max: 0.6, c: Math.random() < 0.5 ? '#fff3a8' : '#f2c14e', s: 2 });
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = prevSmooth;
}
// 몬스터가 화면에서 차지하는 칸(맵 px) — 누르기 판정·HP 바 위치
function monBounds(mon, t) {
  const u = G().CS * (mon.scale || 1), b = MBOX[mon.kind] || { x0: 8, y0: 10, x1: 28, y1: 30 };
  const [fx, fy] = MDEF.foot;
  const lift = monLift(mon, t);
  return { x0: mon.x + (b.x0 - fx) * u, x1: mon.x + (b.x1 - fx) * u, y0: mon.y - lift + (b.y0 - fy) * u, y1: mon.y - lift + (b.y1 - fy) * u };
}
function monsterAt(wx, wy) {
  const g = G(), t = performance.now() / 1000;
  const pad = Math.max(4, 10 / Math.max(0.1, g.scale)); // 화면에서 약 10px 여유(손가락)
  let best = null;
  for (const mon of monsters) {
    if (mon.dead || mon.state === 'bones' || mon.fade < 0.3) continue;
    const b = monBounds(mon, t);
    if (wx >= b.x0 - pad && wx <= b.x1 + pad && wy >= b.y0 - pad && wy <= b.y1 + pad && (!best || mon.y > best.y)) best = mon;
  }
  return best;
}
// 독구름: 초록 도트 뭉치(맵 위)
function drawClouds(nowMs) {
  if (!clouds.length) return;
  const g = G(), ctx = g.ctx, CS = g.CS, W = g.WORLD;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const c of clouds) {
    const life = Math.min(1, (nowMs - c.t0) / 400, (c.until - nowMs) / 600);
    if (life <= 0) continue;
    for (let i = 0; i < 10; i++) {
      const ang = c.seed + i * 2.399 + (nowMs / 2600) * (i % 2 ? 1 : -1);
      const rr = c.r * (0.2 + 0.7 * (((i * 37) % 10) / 10));
      const [x, y] = W.toScreen(c.gx + Math.cos(ang) * rr, c.gy + Math.sin(ang) * rr);
      const sz = (6 + (i % 3) * 2) * CS;
      const X = Math.round(x / CS) * CS, Y = Math.round((y - 5 * CS) / CS) * CS;
      ctx.globalAlpha = 0.3 * life;
      ctx.fillStyle = i % 3 ? '#7ed957' : '#4f8f3a';
      ctx.fillRect(X - sz / 2, Y - sz / 4, sz, sz / 2);
      ctx.fillRect(X - sz / 4, Y - sz / 2, sz / 2, sz);
    }
  }
  ctx.restore();
}
// 임프 불덩이: 임프 시트 안 fireball / fireball2 프레임(가운데 projectileCenter)
function drawShots(nowMs) {
  if (!shots.length) return;
  const g = G(), ctx = g.ctx, CS = g.CS;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const s of shots) {
    const p = shotPos(s, nowMs);
    const def = SPEC[s.kind], img = MIMG[s.kind], fr = def?.frames || [];
    const name = Math.floor(nowMs / 90) % 2 && fr.includes('fireball2') ? 'fireball2' : def?.projectile || 'fireball';
    const fi = fr.indexOf(name);
    if (img && fi >= 0) {
      const [cx, cy] = Array.isArray(def.projectileCenter) ? def.projectileCenter : [18, 18];
      ctx.drawImage(img, fi * MDEF.frameW, 0, MDEF.frameW, MDEF.frameH, Math.round(p.x - cx * CS), Math.round(p.y - cy * CS), MDEF.frameW * CS, MDEF.frameH * CS);
    } else {
      const X = Math.round(p.x), Y = Math.round(p.y);
      ctx.fillStyle = '#e8574a'; ctx.fillRect(X - 3 * CS, Y - 3 * CS, 6 * CS, 6 * CS);
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(X - 2 * CS, Y - 2 * CS, 4 * CS, 4 * CS);
    }
  }
  ctx.restore();
}
// 몬스터 말풍선(도둑 · 해골 · 늑대 · 유령 등)
function drawMonSays(nowMs) {
  const g = G(), t = nowMs / 1000, placed = [];
  for (const mon of monsters) {
    if (!mon.say || nowMs > mon.say.until || mon.fade < 0.3 || mon.dead) continue;
    const b = monBounds(mon, t);
    const p = g.screenOf(mon.x, b.y0);
    g.drawBubble(p.x, p.y - Math.round(2 * g.dpr), mon.say.text, 'chat', placed);
  }
}

// ── 광산 채굴 ────────────────────────────────────────────────────────
let bonusUntil = 0;
const mineTick = new Map(); // 길드원 id → 직전 곡괭이 박자
function updateMining(dt, now, t) {
  const g = G();
  const bonus = now < bonusUntil;
  for (const m of g.members.values()) {
    // 뒤돌아 캐는 자리(face 'up')는 guild.js가 곡괭이 동작을 안 그리지만, 박자는 같게 두고 부스러기·광석은 똑같이 낸다
    if (!(m.atSpot && m.spot?.act === 'mine' && !m.held && !m.path.length && !m.forceAnim)) { mineTick.delete(m.id); continue; }
    // guild.js 광산 동작과 같은 박자: c = ((t + phase) * 5) % 12, c < 8 이면 곡괭이질(act1~4)
    const c = ((t + m.phase) * 5) % 12;
    const beat = c < 8 ? Math.floor(c) : -1;
    const prev = mineTick.get(m.id);
    mineTick.set(m.id, beat);
    if (beat === prev || (beat !== 2 && beat !== 6)) continue;
    // 곡괭이가 바위를 때리는 순간: 돌 부스러기
    const up = m.face === 'up';
    const hx = m.x + (m.flip ? -1 : 1) * (up ? 6 : 9) * g.CS, hy = m.y - (up ? 9 : 3) * g.CS;
    for (let i = 0; i < (bonus ? 7 : 4); i++) {
      const gold = bonus ? Math.random() < 0.5 : Math.random() < 0.15;
      g.spawn({ x: hx + rnd(-3, 3), y: hy, vx: rnd(-35, 35), vy: rnd(-60, -25), g: 200, life: 0.55, max: 0.55, c: gold ? '#f2c14e' : pickOne(['#8d96a6', '#646b7a', '#a0703f']), s: 2 });
    }
    if (Math.random() < Math.min(0.9, (bonus ? 0.25 : 0.08) * gearBonus(m.id, 'mine'))) { // 좋은 곡괭이면 더 자주
      addOre(1);
      pops.push({ wx: m.x, wy: g.headTop(m) - 6, text: '광석 +1', col: '#d7dde6', t0: now, icon: 'ore' });
      if (Math.random() < 0.3 && m.status === 'rest') { m.chatter = { text: pickOne(['광석 나왔다!', '오, 반짝인다', '한 덩이 더!']), until: now + 2200 }; m.nextChat = now + 9000; }
    }
  }
  // 풍년 광맥: 광산 자리 위로 반짝이
  if (bonus && g.WORLD?.spots) {
    for (const s of g.WORLD.spots) {
      if (s.act !== 'mine' || Math.random() > dt * 2) continue;
      const [x, y] = g.WORLD.toScreen(s.gx, s.gy);
      g.spawn({ x: x + rnd(-16, 16), y: y - rnd(4, 30), vx: 0, vy: -8, g: 0, life: 0.9, max: 0.9, c: Math.random() < 0.6 ? '#fff3a8' : '#f2c14e', s: 2 });
    }
  }
}

// ── 이벤트 ──────────────────────────────────────────────────────────
const bday = { id: null, until: 0, cakeUntil: 0, cake: null };
function eligibleMembers() {
  return [...G().members.values()].filter((m) => !m.leaving && m.fade >= 1 && !m.held && !injBusy(m));
}
function eventBirthday(target) {
  const g = G(), now = performance.now();
  const list = eligibleMembers();
  if (!list.length) return false;
  const m = target ? g.members.get(target) || list[0] : pickOne(list.sort((a, b) => (a.status === 'rest' ? -1 : 1) - (b.status === 'rest' ? -1 : 1)).slice(0, Math.max(1, Math.ceil(list.length / 2))));
  const name = g.charName(m.data);
  bday.id = m.id; bday.until = now + 90000;
  // 케이크: 생일인 길드원 옆 바닥에 놓는다(다른 것들과 깊이 정렬)
  if (bday.cake) g.ACTORS.delete(bday.cake);
  const W = g.WORLD;
  let cg = [m.gx + 0.7, m.gy + 0.15];
  for (const [ox, oy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1]]) {
    const x = Math.floor(m.gx) + ox, y = Math.floor(m.gy) + oy;
    if (inMap(x, y) && W.walkable(x, y)) { cg = [m.gx + ox * 0.75, m.gy + oy * 0.75]; break; }
  }
  const cake = { gx: cg[0], gy: cg[1], x: 0, y: 0, until: now + 45000, draw(tt, nowMs) { drawCake(this, nowMs); } };
  syncO(cake);
  bday.cake = cake;
  g.ACTORS.add(cake);
  // 폭죽
  const burst = (k) => setTimeout(() => {
    const mm = g.members.get(m.id); if (!mm) return;
    const cols = ['#f2c14e', '#e8574a', '#5fae4a', '#4aa3d9', '#ffffff'];
    for (let i = 0; i < 22; i++) g.spawn({ x: mm.x + rnd(-14, 14), y: g.headTop(mm) - 6, vx: rnd(-55, 55), vy: rnd(-95, -40), g: 120, life: 1.6, max: 1.6, c: pickOne(cols), s: 2 });
  }, k * 650);
  for (let k = 0; k < 4; k++) burst(k);
  if (m.status === 'rest' && !defenders.has(m.id)) {
    m.forceAnim = 'cheer';
    setTimeout(() => { if (m.forceAnim === 'cheer') delete m.forceAnim; }, 3600);
  }
  m.chatter = { text: '고마워 다들!', until: now + 3000 }; m.nextChat = now + 12000;
  // 다른 길드원들이 축하한다
  const others = [...g.members.values()].filter((o) => o.id !== m.id && !o.leaving);
  others.forEach((o, i) => setTimeout(() => {
    if (!g.members.has(o.id) || o.status !== 'rest') return;
    o.chatter = { text: pickOne(['생일 축하해!', '축하해!', '생일 축하해!']), until: performance.now() + 3200 };
    o.nextChat = performance.now() + 10000;
  }, 700 + i * 450 + Math.random() * 600));
  banner({ kind: 'bday', icon: ICON.cake, iconScale: 3, head: `${name}의 생일이다!`, body: '케이크를 들고 다 같이 축하해 주자', ms: 6500 });
  g.focusMember?.(m.id, false);
  return true;
}
function eventBonus() {
  const g = G(), now = performance.now();
  bonusUntil = now + 60000;
  // 쉬는 길드원 1~2명을 빈 광산 자리로 보낸다
  const mines = (g.WORLD?.spots || []).filter((s) => s.act === 'mine' && !g.reserved.has(s.id))
    .sort((a, b) => (a.face === 'up') - (b.face === 'up')); // 곡괭이질이 보이는(앞을 보는) 자리부터
  const rest = eligibleMembers().filter((m) => m.status === 'rest' && !defenders.has(m.id) && m.spot?.act !== 'mine');
  let sent = 0;
  for (const s of mines) {
    if (sent >= 2 || !rest.length) break;
    const m = rest.splice(Math.floor(Math.random() * rest.length), 1)[0];
    if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
    g.reserved.set(s.id, m.id);
    g.sendTo(m, s);
    m.holdUntil = now + 40000;
    m.chatter = { text: '광맥이다! 캐러 가자', until: now + 2600 }; m.nextChat = now + 12000;
    sent++;
  }
  banner({ kind: 'ore', icon: ICON.ore, iconScale: 4, head: '풍년 광맥 발견!', body: '1분 동안 광산에서 광석이 잘 나온다', ms: 6000 });
  return true;
}
const TRADE = { ore: 5, coin: 1 };
function eventMerchant() {
  banner({
    kind: 'shop', icon: ICON.coin, iconScale: 4, head: '떠돌이 상인이 왔다',
    body: `광석 ${TRADE.ore}개를 금화 ${TRADE.coin}개로 바꿔 준대`, ms: 20000,
    button: { label: `광석 ${TRADE.ore} → 금화 ${TRADE.coin}`, enabled: () => bank.ore >= TRADE.ore, run: () => {
      if (bank.ore < TRADE.ore) return;
      addOre(-TRADE.ore); addCoin(TRADE.coin);
    } }
  });
  return true;
}
// ── 이벤트용 몬스터 도우미(보스 · 대이동 · 황금 슬라임 · 늑대 무리) ──
// 종 첫 프레임을 잘라 알림 아이콘으로
function monIcon(k, tint) {
  const img = tint === 'gold' ? tintedSheet(k, 'gold', GOLD_RAMP) : MIMG[k], b = MBOX[k];
  if (!img || !b) return null;
  const w = Math.min(MDEF.frameW, b.x1 - b.x0), h = b.y1 - b.y0;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, b.x0, b.y0, w, h, 0, 0, w, h);
  return c;
}
function evBoss() {
  if (wave || !monstersReady) return false;
  const big = Object.keys(SPEC).filter((k) => spawnable(k) && !['pack', 'explode', 'thief', 'ranged'].includes(SPEC[k].behavior)).sort((a, b) => SPEC[b].hp - SPEC[a].hp)[0];
  if (!big) return false;
  const esc = Object.keys(SPEC).filter((k) => spawnable(k) && k !== big && tierOf(k) <= 2 && SPEC[k].behavior !== 'pack');
  const queue = [{ kind: big, boss: true, scale: 2, hpMul: 4, speedMul: 0.85 }];
  for (let i = 0; i < 3 && esc.length; i++) queue.push({ kind: pickOne(esc) });
  const ok = startWave(0, { queue, head: '보스 습격!', body: `거대한 ${SPEC[big].name || big} 등장 · 부하 ${queue.length - 1}마리와 함께`, icon: monIcon(big) || ICON.crown, iconScale: 1 });
  if (ok) startCutin(big);
  return ok;
}
function evWolfPack() {
  if (wave || !monstersReady) return false;
  const k = Object.keys(SPEC).find((x) => spawnable(x) && SPEC[x].behavior === 'pack');
  if (!k) return false;
  const pack = { id: ++packSeq, list: [] };
  const n = packSize(k) + 1;
  return startWave(0, { queue: Array.from({ length: n }, () => ({ kind: k, pack })), head: `${SPEC[k].name || '늑대'} 무리 출현`, body: `${n}마리가 한 덩어리로 몰려온다`, icon: monIcon(k), iconScale: 1 });
}
function evGoldSlime() {
  const Y = yard();
  if (!Y || !SPEC.slime) return false;
  const [mon] = spawnRoamer(Y, true, 'slime', { tint: 'gold', hpMul: 2, speedMul: 1.4 });
  if (!mon) return false;
  mon.special = true;
  mon.escapeAt = performance.now() + 25000;
  banner({ kind: 'ore', icon: monIcon('slime', 'gold') || ICON.coin, iconScale: 1, head: '황금 슬라임 출현!', body: '25초 안에 잡으면 금화가 쏟아진다', ms: 6500 });
  return mon;
}
function evMigration() {
  const Y = yard();
  if (!Y || !monstersReady || Y.edge.length < 2) return false;
  const ks = Object.keys(SPEC).filter((k) => spawnable(k) && !SPEC[k].noRoam && tierOf(k) <= 2 && !['explode', 'thief', 'pack'].includes(SPEC[k].behavior));
  if (!ks.length) return false;
  // 마당 길로 이어진, 서로 먼 가장자리 둘
  let best = null;
  for (let i = 0; i < 16; i++) {
    const a = pickOne(Y.edge), b = pickOne(Y.edge), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (best && d <= best.d) continue;
    const p = yardPath(Y, a[0], a[1], b[0], b[1]);
    if (p && p.length > 4) best = { a, d, p };
  }
  if (!best) return false;
  const n = Math.floor(rnd(6, 10)), kinds = [pickOne(ks), pickOne(ks)];
  for (let i = 0; i < n; i++) setTimeout(() => {
    const k = kinds[i % 2];
    if (!SPEC[k]) return;
    const [tx, ty] = best.a;
    const mon = addMonster(k, { tx, ty, gx: tx + 0.5 + rnd(-0.3, 0.3), gy: ty + 0.5 + rnd(-0.3, 0.3), edge: true, cave: false }, { roam: true });
    if (!mon) return;
    mon.migrate = true; mon.special = true; mon.fadeRate = 0.9;
    mon.path = best.p.slice(1).map(([x, y]) => tileStep(x, y, 0.35));
  }, i * 480);
  banner({ kind: 'calm', icon: monIcon(kinds[0]) || ICON.pick, iconScale: 1, head: '몬스터 대이동', body: `${n}마리가 마당을 가로질러 지나간다 · 잡아도 된다`, ms: 6000 });
  return true;
}

const EV = createEvents({
  G, rnd, pickOne, weighted, sfx, isNight, FAST, pixCanvas, INK, ICON, loadJSON, saveJSON,
  banner, pops, addOre, addCoin, addDrop, syncO, inMap, yard,
  get bank() { return bank; },
  startWave, waveActive: () => !!wave, monstersReady: () => monstersReady, SPEC,
  isDefender: (id) => defenders.has(id) || injBusy({ id }), // 다친 길드원도 이벤트에 끼지 않는다
  nightRaid,
  spawnRoamer, howl: (pack) => packHowl(pack, performance.now()),
  birthday: eventBirthday, bonus: eventBonus, merchant: eventMerchant,
  boss: evBoss, wolfPack: evWolfPack, goldSlime: evGoldSlime, migration: evMigration,
  hasPack: () => Object.keys(SPEC).some((k) => spawnable(k) && SPEC[k].behavior === 'pack'),
  monIcon
});

// ── DOM: 광석 계수기 · 이벤트 알림 ───────────────────────────────────
let hud = null, evBox = null;
function buildDom() {
  const stage = document.getElementById('stage') || document.body;
  if (!hud) {
    hud = document.createElement('div');
    hud.className = 'plate play-hud';
    hud.innerHTML = `<span class="pc pc-ore" title="팀이 캔 광석">${iconImgTag(ICON.ore, 2)}<b>0</b></span>
      <span class="pc pc-coin" title="팀 금화">${iconImgTag(ICON.coin, 2)}<b>0</b></span>
      <span class="pc pc-mon" hidden title="남은 몬스터">${iconImgTag(ICON.pick, 2)}<b>0</b></span>`;
    (stage.querySelector('.hud-top') || stage).appendChild(hud);
  }
  if (!evBox) {
    evBox = document.createElement('div');
    evBox.id = 'playEvents';
    evBox.setAttribute('aria-live', 'polite');
    stage.appendChild(evBox);
  }
  renderHud();
}
function renderHud(bump) {
  if (!hud) return;
  hud.querySelector('.pc-ore b').textContent = bank.ore;
  hud.querySelector('.pc-coin b').textContent = bank.coin;
  const mon = hud.querySelector('.pc-mon');
  const left = waveMons().filter((m) => m.state !== 'dead').length + (wave ? wave.queue.length : 0);
  mon.hidden = !wave;
  mon.querySelector('b').textContent = `몬스터 ${left}`;
  if (ICON.slime && !mon.dataset.slime) { mon.dataset.slime = '1'; mon.querySelector('img').outerHTML = iconImgTag(ICON.slime, 1); }
  if (bump) {
    const el = hud.querySelector(`.pc-${bump}`);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
  for (const b of evBox?.querySelectorAll('button[data-trade]') || []) b.disabled = !(b._en ? b._en() : bank.ore >= TRADE.ore);
}
const isMobile = () => matchMedia('(max-width: 760px)').matches;
// 팝업 윗줄 분류 글자
const PEV_TAG = { weather: '날씨', office: '사무실 소식', bday: '축하', ore: '광산 소식', raid: '긴급', win: '경사', calm: '소식', shop: '상점', pet: '펫 소식' };
function banner({ kind, icon, iconScale = 3, head, body, ms = 6000, button }) {
  if (!evBox) buildDom();
  const mob = isMobile();
  if (mob) iconScale = Math.max(1, Math.min(iconScale, icon && icon.width > 12 ? 1 : 2)); // 휴대폰: 아이콘 작게
  const el = document.createElement('div');
  el.className = `plate pev k-${kind}`;
  el.style.setProperty('--pev-ms', ms + 'ms');
  el.innerHTML = `<span class="pev-ico">${icon ? iconImgTag(icon, iconScale) : ''}</span>
    <div class="pev-txt"><i class="pev-tag">${esc(PEV_TAG[kind] || '이벤트')}</i><b>${esc(head)}</b><span>${esc(body)}</span></div>
    ${button ? `<button type="button" class="btn-ink" data-trade="1">${esc(button.label)}</button>` : ''}
    <i class="pev-bar" aria-hidden="true"></i>`;
  if (button) {
    const b = el.querySelector('button');
    b._en = button.enabled;
    b.disabled = !button.enabled();
    b.addEventListener('click', (e) => { e.stopPropagation(); button.run(); b.disabled = !button.enabled(); });
  }
  el.addEventListener('click', (e) => { if (!e.target.closest('button')) close(); });
  evBox.prepend(el);
  if (mob) setTimeout(() => el.classList.add('slim'), 2500); // 휴대폰: 2.5초 뒤 제목만 남긴 얇은 띠
  while (evBox.children.length > 2) evBox.lastElementChild.remove();
  document.body.classList.add('pev-on');
  // 시간이 다 되면 스르르 사라진다. 마우스를 올리면 멈췄다가 떼면 남은 시간만큼 더 보인다
  let done = false, left = ms, startAt = performance.now(), timer = setTimeout(close, ms);
  el.addEventListener('mouseenter', () => { if (done) return; clearTimeout(timer); left -= performance.now() - startAt; el.classList.add('hold'); });
  el.addEventListener('mouseleave', () => { if (done) return; startAt = performance.now(); timer = setTimeout(close, Math.max(800, left)); el.classList.remove('hold'); });
  function close() {
    if (done) return; done = true; clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => { el.remove(); if (!evBox.children.length) document.body.classList.remove('pev-on'); }, 600);
  }
  return el;
}

// ── 그리기: 케이크 · 고깔모자 · 떠오르는 글자 · HP 바 · 아야 ───────────
function drawCake(c, nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  if (nowMs > c.until) { g.ACTORS.delete(c); if (bday.cake === c) bday.cake = null; return; }
  const X = Math.round(c.x), Y = Math.round(c.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(1, (c.until - nowMs) / 600);
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  ctx.fillRect(X - 6 * u, Y - 1, 12 * u, 2);
  ctx.drawImage(ICON.cake, X - 6 * u, Y - 12 * u, 12 * u, 12 * u);
  // 촛불 깜빡
  if (Math.floor(nowMs / 180) % 2) { ctx.fillStyle = '#fff3a8'; ctx.fillRect(X - 1 * u, Y - 13 * u, u, u); }
  ctx.restore();
}
function drawHat(t, nowMs) {
  const g = G();
  if (!bday.id || nowMs > bday.until) return;
  const m = g.members.get(bday.id);
  if (!m || m.fade < 0.5 || m.spot?.pose === 'soak') return;
  const ctx = g.ctx, u = g.CS;
  const top = g.headTop(m);
  const X = Math.round(m.x) + (m.flip ? -1 : 1) * u;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = m.fade;
  ctx.drawImage(ICON.hat, X - 3 * u - Math.floor(u / 2), top - 5 * u, 7 * u, 9 * u); // 귀 사이에 얹는다
  ctx.restore();
}
function drawPops(nowMs) {
  const g = G(), ctx = g.ctx, dpr = g.dpr, u = Math.max(1, Math.round(dpr));
  ctx.font = g.tagFont(12);
  ctx.textBaseline = 'top';
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    const age = (nowMs - p.t0) / 1000;
    if (age > 1.3) { pops.splice(i, 1); continue; }
    const s = g.screenOf(p.wx, p.wy);
    const tw = Math.ceil(ctx.measureText(p.text).width);
    const x = Math.round(s.x - tw / 2), y = Math.round(s.y - 34 * dpr - age * 22 * dpr);
    ctx.globalAlpha = age > 0.9 ? Math.max(0, 1 - (age - 0.9) / 0.4) : 1;
    ctx.fillStyle = INK;
    for (const [ox, oy] of [[-u, 0], [u, 0], [0, -u], [0, u], [u, u]]) ctx.fillText(p.text, x + ox, y + oy);
    ctx.fillStyle = p.col;
    ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}
function drawHpBars(t) {
  const g = G(), ctx = g.ctx, dpr = g.dpr, u = Math.max(1, Math.round(dpr));
  const now = performance.now();
  for (const mon of monsters) {
    if ((mon.hp >= mon.max && !mon.bug) || mon.dead || mon.state === 'bones' || !mon.hurtAt) continue;
    const b = monBounds(mon, t);
    const p = g.screenOf((b.x0 + b.x1) / 2, b.y0);
    const cont = mon.max * 2 > 24; // 체력이 아주 많으면(보스) 칸 대신 이어진 바
    const segs = cont ? 24 : Math.round(mon.max * 2); // 반 칸 단위(길드원 한 방 = 0.5)
    // 몬스터가 화면에서 보이는 너비에 맞춘다(확대하면 바도 커짐), 칸은 정수 픽셀
    const sprW = (b.x1 - b.x0) * g.scale * dpr;
    const target = Math.max(24 * u, Math.min(64 * u, sprW * 0.9));
    const seg = Math.max(2 * u, Math.floor(target / segs));
    const bh = Math.max(3 * u, Math.min(6 * u, Math.round(seg * 0.8)));
    const w = segs * seg + 2 * u, h = bh + 2 * u;
    const x = Math.round(p.x - w / 2), y = Math.round(p.y - h - 4 * u);
    ctx.globalAlpha = Math.max(0, Math.min(1, mon.fade));
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x + u, y + u, w, h);
    ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#5a2a24'; ctx.fillRect(x + u, y + u, w - 2 * u, h - 2 * u);
    const filled = Math.max(0, cont ? Math.ceil((mon.hp / mon.max) * 24) : Math.round(mon.hp * 2));
    for (let i = 0; i < filled; i++) {
      ctx.fillStyle = now - mon.hurtAt < 120 ? '#ffffff' : '#e8574a';
      ctx.fillRect(x + u + i * seg, y + u, seg - (i < segs - 1 ? u : 0), h - 2 * u);
      ctx.fillStyle = '#ff9a8a';
      ctx.fillRect(x + u + i * seg, y + u, seg - (i < segs - 1 ? u : 0), u);
    }
  }
  ctx.globalAlpha = 1;
}
function drawOuch(nowMs) {
  const g = G(), dpr = g.dpr;
  const placed = [];
  for (const [id, o] of ouch) {
    if (nowMs > o.until) { ouch.delete(id); continue; }
    const m = g.members.get(id);
    if (!m || m.fade < 0.3) continue;
    const p = g.screenOf(m.x, g.headTop(m));
    const coreBubble = m.status !== 'rest' || (m.chatter && nowMs < m.chatter.until);
    g.drawBubble(p.x, p.y - (coreBubble ? Math.round(30 * dpr) : 0), o.text, 'error', placed);
  }
}
function applyKnock(now) {
  const g = G();
  for (const [id, k] of knock) {
    const m = g.members.get(id);
    const age = now - k.t0, p = k.p || 1, dur = p > 1 ? 380 : 260;
    if (!m || m.held || m.path.length || age > dur) {
      knock.delete(id);
      if (m && !m.held && !m.path.length) { const [x, y] = g.WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y; }
      continue;
    }
    const [bx, by] = g.WORLD.toScreen(m.gx, m.gy);
    const f = Math.sin((age / dur) * Math.PI) * 4 * g.CS * (1 + (p - 1) * 0.6); // 멧돼지·폭발은 더 크게 밀린다
    m.x = bx + Math.round(k.dx * f); m.y = by + Math.round(k.dy * f);
  }
}

// ── 플러그인 ────────────────────────────────────────────────────────
let started = false;
function ensureStarted(now) {
  if (started || !G()?.WORLD) return;
  started = true;
  buildDom();
  EV.begin(now);
}

const plugin = {
  name: 'play',
  update(dt, nowMs, t) {
    const g = G();
    if (!g?.WORLD) return;
    ensureStarted(nowMs);
    if (holdCutin(dt, nowMs)) return; // 보스 컷인 동안 잠깐 멈춤
    // 웨이브: 몬스터를 하나씩 내보낸다
    if (wave) {
      if (wave.queue.length && nowMs > wave.nextSpawn) spawnFromQueue(nowMs);
      // 다 모이면 잠깐 숨 고르고 하나씩 정문으로 행진(무리는 붙어서)
      if (wave.yard && !wave.marchAt && !wave.queue.length) {
        const gath = waveMons().filter((m) => m.state === 'gather');
        // 유령은 흐려진 동안 fade가 1 아래로 눌려 있다 → 다 모였는지 볼 때 fade·phase는 무시하고, 길이 남았는지만 본다
        const ready = gath.every((m) => !m.path.length && (m.fade >= 0.95 || behOf(m) === 'phase'));
        // 안전장치: 마지막 소환 뒤 6초가 지나면 무조건 행진
        const stale = nowMs - (wave.lastSpawn || wave.started) > 6000;
        if (ready || stale) {
          if (!wave.readyAt) wave.readyAt = nowMs;
          if (stale || nowMs - wave.readyAt > 1200) {
            wave.marchAt = nowMs;
            let at = nowMs, prev = null;
            for (const m of gath) { if (prev) at += m.pack && m.pack === prev.pack ? 250 : 700; m.marchAt = at; prev = m; }
            for (const pk of new Set(gath.map((m) => m.pack).filter(Boolean))) if (!pk.howled) packHowl(pk, nowMs);
          }
        }
      }
      if (!wave.queue.length && !waveMons().length) endWave();
    }
    updateRoamPopulation(nowMs);
    let n0 = waveMons().length;
    for (const mon of [...monsters]) updateMonster(mon, dt * slowAt(mon, nowMs), nowMs); // 바리케이드 근처는 느리게
    if (waveMons().length !== n0) renderHud();
    if (wave && (!this._rec || nowMs > this._rec)) { this._rec = nowMs + 900; recruitDefenders(nowMs); }
    updateDefenders(dt, nowMs);
    updateRoleFx(dt, nowMs);
    updateRoleShots(nowMs);
    updateBuilds(nowMs);
    updateInjury(dt, nowMs);
    updateTend(nowMs);
    updateNightRaid(nowMs);
    updateRaidWarn(nowMs);
    updateBugs(dt, nowMs);
    updateClouds(dt, nowMs);
    updateShots(dt, nowMs);
    updateDrops(dt, nowMs);
    updateMining(dt, nowMs, t);
    applyKnock(nowMs);
    EV.update(dt, nowMs, t);
  },
  drawWorld(t, nowMs) {
    drawClouds(nowMs);
    drawShots(nowMs);
    drawRoleFx(t, nowMs);
    drawHat(t, nowMs);
    EV.drawWorld(t, nowMs);
  },
  drawUI(t, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    g.ctx.imageSmoothingEnabled = false;
    drawHpBars(t);
    drawInjuryUI(nowMs);
    drawRaidWarn(nowMs);
    drawBugPlates(nowMs);
    drawMonSays(nowMs);
    drawOuch(nowMs);
    drawPops(nowMs);
    EV.drawUI(t, nowMs);
    drawCutin(nowMs);
  },
  pointerdown(e, pos) {
    if (e.button && e.button !== 0) return false;
    const mon = monsterAt(pos.world.x, pos.world.y);
    if (!mon) return EV.pointerdown(pos);
    damageMonster(mon, 1, true);
    return true;
  },
  pointerhover(e, pos) {
    const over = !!monsterAt(pos.world.x, pos.world.y) || EV.hover(pos);
    G().cv.classList.toggle('play-hit', over);
  },
  pointerup() {},
  onState() { ensureStarted(performance.now()); }
};

// 시험용 핸들: GUILD.play.startWave(), GUILD.play.event('birthday' | 'invasion' | 'bonus' | 'merchant')
function expose() {
  const g = G();
  if (!g) return;
  g.play = {
    startWave: (n) => startWave(n),
    // 이벤트: GUILD.play.event('rain') · eventNames · eventLog() (localStorage 'guild.events')
    event: (name, arg) => (name === 'bug' ? bugTest(false) : name === 'warn' ? (raidWarn.fake = performance.now() + (Number(arg) || 20000), true) : EV.fire(name, arg)), // 'bug' = 일하는 길드원 한 명의 책상에 버그 소환(시험용)
    bugs: () => bugs().map((x) => ({ name: x.bugName, hp: x.hp, max: x.max, weak: x.weak, owner: x.owner, state: x.state, fighters: [...defenders.values()].filter((d) => d.mon === x).length })),
    bugRecover: () => bugTest(true),
    eventNames: EV.names(),
    events: () => EV.names(),
    eventLog: () => EV.history(),
    activeEvent: () => EV.active(),
    endEvent: () => EV.stop(),
    // 정문 포탑(shop.js)용: 살아 있는 몬스터 목록(x, y, gx, gy, hp, maxHp, dead, kind = species) · 탭과 같은 효과로 데미지
    waveActive: () => !!wave, // feed.js(관전 카메라 · 습격 기록 · 끝난 뒤 환호)
    monsters: () => monsters.filter((m) => !m.dead),
    damage: (mon, amt = 1) => {
      if (!mon || mon.dead || mon.state === 'bones' || !monsters.includes(mon)) return false;
      const a = Number(amt);
      return damageMonster(mon, Number.isFinite(a) && a > 0 ? a : 1, true) !== false; // 흐려진 유령은 false
    },
    kills: () => ({ ...kills }),
    species: () => Object.keys(SPEC).map((k) => ({ key: k, name: SPEC[k].name || k, behavior: SPEC[k].behavior || '', tier: tierOf(k), spawn: spawnable(k), kills: kills[k] || 0 })),
    isNight,
    get waveNo() { return waveNo; },
    // 시험용: 한 종만 n마리 침략(무리 종은 한 무리)
    test: (kind, n = 1, inside = false) => {
      if (!SPEC[kind]) return false;
      const pack = SPEC[kind].behavior === 'pack' ? { id: ++packSeq, list: [] } : null;
      const gin = GATE_IN();
      return startWave(0, { queue: Array.from({ length: n }, () => ({ kind, pack })), at: inside && gin ? gin : undefined });
    },
    get wave() { return wave; },
    get roamers() { return roamMons(); },
    hasYard: () => !!yard(),
    yardInfo: () => { const Y = yard(); return Y && { tiles: Y.tiles.length, edge: Y.edge, lamps: Y.lamps, roam: Y.roam.length, gate: gateEnds() }; },
    get bank() { return { ...bank }; },
    addOre, addCoin,
    nextEventIn: () => EV.nextIn(),
    // 직업별 전투 역할(대련 등 다른 모듈도 같은 표를 쓴다)
    ROLE,
    roleOf: (m) => roleOf(m),
    // 다친 길드원: false 또는 { state: 'hurt'|'going'|'wait'|'bed', hp, max, leftMs }
    injured: (m) => {
      const id = typeof m === 'string' ? m : m?.id;
      const e = inj.get(id);
      if (!e?.state) return false;
      return { state: e.state, hp: e.hp, max: e.max, leftMs: e.state === 'bed' ? Math.max(0, e.until - performance.now()) : e.left || INJ_MS };
    },
    hurt: (m, n = 99) => { const x = typeof m === 'string' ? G().members.get(m) : m; if (!x) return false; injure(x, n); return true; }, // 시험용
    nightRaid,
    get raidWarn() { return { active: raidWarn.active, leftMs: Math.round(raidWarn.left), fake: !!raidWarn.fake }; },
    cutin: () => !!cutin
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
