// 일의 반응 플러그인: 실제 에이전트 상태가 바뀔 때 길드가 눈에 보이게 반응하고, 하루 성과를 일일 요약 카드로 보여 준다.
// guild.js·다른 플러그인 파일은 고치지 않는다. window.GUILD 핸들과 onState / update / drawWorld / drawUI 훅만 쓴다.
// 그림: 손으로 찍은 도트 격자 → 1배 캔버스 → 정수 배율로만 확대(보간 끔). 이모지·보라색·나무 틀 없음.
// 시험: GUILD.workfx.test('done' | 'waiting' | 'error' | 'start' | 'sweat' | 'coffee' | 'long', 멤버id?) · 주소에 ?daily=show 면 요약 카드가 바로 열린다.

const G = () => window.GUILD;
const Q = new URLSearchParams(location.search);
const DEMO = Q.get('demo');
// 테스트 데이터(?demo=)로 생긴 기록이 실제 기록에 섞이지 않게 키를 나눈다
const DAILY_KEY = DEMO ? 'guild.daily.demo' : 'guild.daily';
const SINCE_KEY = DEMO ? 'guild.workfx.since.demo' : 'guild.workfx.since';
const KEEP_DAYS = 14;
const LONG_MS = 30 * 60 * 1000;
const INK = '#2a2420';
const RACES = ['claude', 'gemini', 'codex'];
const GUILD_NAME = { claude: '클로드 길드', gemini: '제미나이 길드', codex: 'GPT 길드' };
const ROOM_ID = { claude: 'claude', gemini: 'gemini', codex: 'gpt' };

if (!document.querySelector('link[data-workfx-css]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/guild/workfx.css'; l.dataset.workfxCss = '1';
  document.head.appendChild(l);
}

// ── 손으로 찍은 도트 ────────────────────────────────────────────────
function pix(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const urlCache = new WeakMap();
const pixImg = (c, s = 2) => {
  let u = urlCache.get(c);
  if (!u) { u = c.toDataURL(); urlCache.set(c, u); }
  return `<img class="wfx-pix" src="${u}" width="${c.width * s}" height="${c.height * s}" alt="">`;
};
// 말풍선: f 바탕 · s 그늘 · h 하이라이트 · m 느낌표
const WAIT_BALLOON = pix([
  '..kkkkkkkk..',
  '.khhffffffk.',
  'khfffmmfffsk',
  'khfffmmfffsk',
  'kffffmmfffsk',
  'kffffmmfffsk',
  'kffffmmfffsk',
  'kffffffffssk',
  'kffffmmfffsk',
  'kffffmmfffsk',
  '.ksffffffsk.',
  '..kkkffkkk..',
  '....kffk....',
  '....kfk.....',
  '....kk......'
], { k: INK, f: '#ffe27a', s: '#c9932b', h: '#fff3a8', m: INK });
// 경고 표지판 말풍선(빨강 삼각형 + 흰 느낌표)
const ERR_BALLOON = pix([
  '.....kkk.....',
  '.....khk.....',
  '....khffk....',
  '....kfmfk....',
  '...khfmffk...',
  '...kffmffk...',
  '..khffmfffk..',
  '..kfffmffsk..',
  '.kffffffffsk.',
  '.kffffmffssk.',
  'kfffffffffssk',
  'kkkkkkkkkkkkk',
  '.....kfk.....',
  '......k......'
], { k: INK, f: '#e8574a', s: '#b3302a', h: '#ff9a8a', m: '#ffffff' });
const SWEAT = pix(['..k..', '.kbk.', 'kbWbk', 'kbbbk', '.kkk.'], { k: '#3b6f8a', b: '#8fd3f0', W: '#ffffff' });
const MUG = pix([
  '.s..s...',
  '..s..s..',
  'kkkkkk..',
  'kcccckkk',
  'kwwwwk.k',
  'kwwwwkkk',
  'kwwwwk..',
  '.kkkk...'
], { k: INK, c: '#6e4a28', w: '#f9f4e6', s: '#d8d2c6' });
const STAR = pix(['..y..', '..y..', 'yyWyy', '..y..', '..y..'], { y: '#f2c14e', W: '#ffffff' });
const STAR_S = pix(['.y.', 'yWy', '.y.'], { y: '#ffe27a', W: '#ffffff' });
const PUFF = pix([
  '...bb....',
  '.bbbbbb..',
  'bbabbbbbb',
  'babbbabba',
  '.aaabaaa.',
  '..cc.cc..'
], { a: '#8a8580', b: '#b9b3ab', c: '#5d5853' });
const ICON = {
  daily: pix([
    '...kk....kk...',
    '.kkkkkkkkkkkk.',
    '.kRRRRRRRRRRk.',
    '.kRRRRRRRRRRk.',
    '.kkkkkkkkkkkk.',
    '.kwwwwwwwwwwk.',
    '.kwwwwwwwyywk.',
    '.kwwwwwwwyywk.',
    '.kwwwwddwyywk.',
    '.kwwwwddwyywk.',
    '.kwddwddwyywk.',
    '.kwddwddwyywk.',
    '.kwwwwwwwwwwk.',
    '.kkkkkkkkkkkk.'
  ], { k: INK, R: '#b3302a', w: '#f9f4e6', d: '#34363d', y: '#f2c14e' }),
  slime: pix([
    '...kkk...',
    '..kgggk..',
    '.kgWgggk.',
    'kgWggggGk',
    'kgkggkgGk',
    'kggggggGk',
    'kGGGGGGGk',
    '.kkkkkkk.'
  ], { k: INK, g: '#6cc04a', G: '#3f8a2e', W: '#ffffff' }),
  ore: pix(['..kkkk..', '.kggwgk.', 'kgyggGgk', 'kggyygGk', 'kgGgggyk', 'kGgyGgGk', '.kGGGGk.', '..kkkk..'],
    { k: INK, g: '#9aa3b2', G: '#646b7a', y: '#f2c14e', w: '#ffffff' }),
  coin: pix(['..kkkk..', '.kyLLyk.', 'kyLyyyYk', 'kyLyYyYk', 'kyyyYyYk', 'kyyyyyYk', '.kYYYYk.', '..kkkk..'],
    { k: INK, y: '#f2c14e', Y: '#c9932b', L: '#fff3a8' }),
  paw: pix([
    '.kk...kk.',
    'kbbk.kbbk',
    'kbbk.kbbk',
    '.kkkkkkk.',
    '.kbbbbbk.',
    'kbbbbbbbk',
    'kbbbbbbbk',
    '.kkkkkkk.'
  ], { k: INK, b: '#a0703f' }),
  trophy: pix([
    '.kkkkkkkkk.',
    'k.kyWyyYk.k',
    'k.kyWyyYk.k',
    '.kkyyyyYkk.',
    '...kyyYk...',
    '....kYk....',
    '....kyk....',
    '...kyyYk...',
    '..kkkkkkk..'
  ], { k: INK, y: '#f2c14e', Y: '#c9932b', W: '#fff3a8' }),
  laugh: pix([
    '..kkkkk..',
    '.kyyyyyk.',
    'kykyyykyk',
    'kyyyyyyyk',
    'kykkkkkyk',
    'kykrrrkyk',
    '.kykkkyk.',
    '..kkkkk..'
  ], { k: INK, y: '#ffe27a', r: '#e8574a' }),
  close: pix(['kk...kk', 'kkk.kkk', '.kkkkk.', '..kkk..', '.kkkkk.', 'kkk.kkk', 'kk...kk'], { k: INK }),
  left: pix(['...k', '..kk', '.kk.', 'kk..', '.kk.', '..kk', '...k'], { k: INK }),
  right: pix(['k...', 'kk..', '.kk.', '..kk', '.kk.', 'kk..', 'k...'], { k: INK })
};

// ── 도우미 ──────────────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);
const todayStr = (d = new Date()) => d.toLocaleDateString('sv-SE');
const trim = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const batchim = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const ga = (w) => `${w}${batchim(w) ? '이' : '가'}`;
const eul = (w) => `${w}${batchim(w) ? '을' : '를'}`;
const nameOf = (m) => { try { return G().charName(m.data); } catch { return m.data?.title || '길드원'; } };
const dayLabel = (ds) => { const d = new Date(ds + 'T12:00:00'); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`; };
const shiftDay = (ds, n) => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return todayStr(d); };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ── 일일 기록(localStorage guild.daily) ─────────────────────────────
const store = load(DAILY_KEY, null) || { days: {}, seen: null, shown: null };
if (!store.days || typeof store.days !== 'object') store.days = {};
function blankDay() {
  return { done: { claude: 0, gemini: 0, codex: 0 }, who: {}, kills: 0, ore: 0, coin: 0, pets: 0, petBy: {}, starts: 0, waits: 0, errors: 0, events: [] };
}
function day(ds = todayStr()) {
  let d = store.days[ds];
  if (!d) {
    d = store.days[ds] = blankDay();
    const keys = Object.keys(store.days).sort();
    while (keys.length > KEEP_DAYS) delete store.days[keys.shift()];
  }
  for (const [k, v] of Object.entries(blankDay())) if (d[k] === undefined) d[k] = v;
  return d;
}
let saveT = 0;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => save(DAILY_KEY, store), 600); }
// 오늘의 웃긴 일: 같은 key는 점수가 높은 것으로 바꾼다
function funny(key, score, text) {
  const d = day();
  const old = d.events.find((e) => e.k === key);
  if (old) { if (score >= old.s) { old.s = score; old.t = text; old.at = Date.now(); } }
  else d.events.push({ k: key, s: score, t: text, at: Date.now() });
  d.events.sort((a, b) => b.s - a.s || b.at - a.at);
  d.events.length = Math.min(d.events.length, 12);
  persist();
}
const hasActivity = (d) => d && (RACES.some((r) => d.done[r]) || d.kills || d.ore || d.coin || d.pets || d.starts || d.errors || d.waits);

// 작업 시작 시각(서버가 실행 시작 시각을 주지 않아서, 처음 '작업 중'으로 본 시각을 저장)
const since = load(SINCE_KEY, {});

// ── 상태 분류 ────────────────────────────────────────────────────────
// 서버는 waiting/waiting_for_user 실행을 isBusy(작업 중)로 보내므로 runStatus로 다시 구분한다.
function cls(m) {
  const a = m.data || {};
  if (m.status === 'error') return 'error';
  if (m.status === 'waiting' || /^waiting/.test(a.runStatus || '')) return 'waiting';
  if (m.status === 'working') return 'working';
  return 'rest';
}
const isDone = (a) => a.runStatus === 'completed' || a.state === 'celebrating';

// ── 화면 효과 상태 ───────────────────────────────────────────────────
const prev = new Map();      // id → { c, title, errAt, waitAt }
const fxWorld = [];          // 별·연기·땀(월드 좌표)
const pops = [];             // 화면 글자(+1 금화 등)
const bubbles = new Map();   // id → { text, until, kind }
const testWait = new Map();  // id → until (시험용 확인 필요 표시)
const testErr = new Map();   // id → until
const balloonAt = new Map(); // id → 처음 뜬 시각(톡 튀어나오기)
const anims = new Map();     // id → { m, anim, until }
const longNext = new Map();  // id → 다음 땀/커피 시각
const coffeeN = new Map();   // id → 오늘 커피 잔 수
let baseline = false;

function setAnim(m, anim, ms) {
  if (!m || m.held) return false;
  if (m.forceAnim && m.forceAnim !== m._wfxAnim) return false; // 다른 플러그인 동작 우선
  m.forceAnim = anim; m._wfxAnim = anim;
  anims.set(m.id, { m, anim, until: performance.now() + ms });
  return true;
}
function clearAnim(m) {
  if (m.forceAnim && m.forceAnim === m._wfxAnim && !m.held) delete m.forceAnim;
  delete m._wfxAnim;
  anims.delete(m.id);
}
const say = (m, text, ms = 2400, kind = 'work') => bubbles.set(m.id, { text, until: performance.now() + ms, kind });
const free = (m) => m && !m.held && !m.leaving && m.fade >= 1 && !m._social && !m.forceAnim && !m._wfxJob;

// ── 반응: 의뢰 완료 ─────────────────────────────────────────────────
function reactDone(m, test) {
  const g = G(), now = performance.now();
  setAnim(m, 'cheer', 3000);
  // 반짝이 터짐: 큰 별 + 작은 별 + 금빛 가루
  const cx = m.x, cy = m.y - 22 * g.CS;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2), v = rnd(40, 75);
    fxWorld.push({ type: i % 3 ? 'star_s' : 'star', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 30, g: 70, life: 1.1, max: 1.1 });
  }
  if (test) {
    const cols = ['#f2c14e', '#e8574a', '#ffffff', '#ffe27a'];
    for (let i = 0; i < 22; i++) g.spawn({ x: cx, y: cy, vx: rnd(-35, 35), vy: rnd(-90, -40), g: 120, life: 1.5, max: 1.5, c: cols[i % cols.length], s: 2 });
  }
  // 가까운 동료들이 돌아보고 박수(환호)
  const near = [...g.members.values()]
    .filter((o) => o !== m && free(o) && !o.path.length && o.atSpot && Math.hypot(o.gx - m.gx, o.gy - m.gy) < 7)
    .filter((o) => !(o.face === 'up' && o.spot?.pose === 'sit'))
    .sort((a, b) => Math.hypot(a.gx - m.gx, a.gy - m.gy) - Math.hypot(b.gx - m.gx, b.gy - m.gy))
    .slice(0, 4);
  near.forEach((o, i) => setTimeout(() => {
    if (!free(o)) return;
    const face = o.face, flip = o.flip;
    o.face = 'down'; o.flip = m.x < o.x;
    if (setAnim(o, 'cheer', 2200)) {
      if (i === 0) say(o, '수고했어!', 2000, 'chat');
      setTimeout(() => { if (!o.path.length) { o.face = face; o.flip = flip; } }, 2300);
    }
  }, 150 + i * 140));
  doneToast(m);
  if (!test) {
    const r = RACES.includes(m.race) ? m.race : 'codex';
    const d = day();
    d.done[r]++;
    const w = d.who[m.id] || (d.who[m.id] = { n: 0 });
    w.n++; w.name = nameOf(m); w.race = r; w.key = m.key;
    const st = since[m.id];
    if (st && Date.now() - st < 120000) funny(`fast:${m.id}`, 3, `${ga(nameOf(m))} 시작 ${Math.max(5, Math.round((Date.now() - st) / 1000))}초 만에 의뢰를 끝냄`);
    if (w.n >= 3) funny(`many:${m.id}`, w.n, `${ga(nameOf(m))} 오늘만 의뢰 ${w.n}건째 해치움`);
    persist();
    if (g.play?.addCoin) { g.play.addCoin(1); pops.push({ id: m.id, text: '+1', icon: ICON.coin, t0: now }); }
  }
}
function doneToast(m) {
  const g = G(), box = document.getElementById('toasts');
  if (!box) return;
  const name = nameOf(m);
  // guild.js가 같은 순간에 띄운 '판정 성공! 의뢰 완료' 토스트는 이 토스트로 대신한다(두 장 겹치지 않게)
  for (const el of box.querySelectorAll('.toast.done:not(.wfx-toast)')) if (el.textContent.includes('판정 성공') && el.textContent.includes(name)) el.remove();
  const el = document.createElement('div');
  el.className = 'plate toast done wfx-toast';
  el.innerHTML = `<span class="die d20"><span>20</span></span><div class="portrait r-${esc(m.race)}" style="${g.portraitStyle(m.key, 30, 1)}"></div>
    <div><b>${esc(name)} 의뢰 완료!</b> ${esc(trim(m.data?.title || '의뢰', 22))}</div>`;
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4200);
}

// ── 반응: 확인 필요 ─────────────────────────────────────────────────
function reactWaiting(m, test) {
  balloonAt.set(m.id, performance.now());
  if (test) testWait.set(m.id, performance.now() + 9000);
  else { day().waits++; persist(); }
}

// ── 반응: 오류 ──────────────────────────────────────────────────────
function reactError(m, test) {
  const g = G(), now = performance.now();
  balloonAt.set(m.id, now);
  if (test) testErr.set(m.id, now + 9000);
  setAnim(m, 'sleep', 3800); // 털썩 주저앉기
  // 책상 위 작은 연기
  const [sx, sy] = m.spot?.orb || [m.x, m.y - 18 * g.CS];
  for (let i = 0; i < 3; i++) fxWorld.push({ type: 'puff', x: sx + rnd(-8, 8), y: sy - 4 - i * 4, vx: rnd(-4, 4), vy: rnd(-14, -8), g: 0, life: 1.6 + i * 0.3, max: 1.6 + i * 0.3, delay: i * 0.18 });
  for (let i = 0; i < 12; i++) g.spawn({ x: sx + rnd(-8, 8), y: sy - 2, vx: rnd(-10, 10), vy: rnd(-22, -10), g: 0, life: 1.3, max: 1.3, c: 'rgba(80,74,70,A)', s: 3 });
  sendHelper(m);
  if (!test) {
    const d = day();
    d.errors++;
    const k = `err:${m.id}`;
    const n = (d.who[m.id]?.err || 0) + 1;
    (d.who[m.id] || (d.who[m.id] = { n: 0, name: nameOf(m), race: m.race, key: m.key })).err = n;
    if (n >= 2) funny(k, n * 2, `${ga(nameOf(m))} 오늘만 오류 ${n}번… 그래도 다시 일어남`);
    persist();
  }
}
// 같은 길드 동료가 잠깐 도와주러 온다
function sendHelper(target) {
  const g = G(), W = g.WORLD, now = performance.now();
  if (!W) return;
  const cand = [...g.members.values()]
    .filter((o) => o !== target && o.race === target.race && cls(o) === 'rest' && free(o) && now >= (o.holdUntil || 0) && o.atSpot && o.spot && o.spot.kind !== 'fight' && o.spot.kind !== 'exit')
    .sort((a, b) => Math.hypot(a.gx - target.gx, a.gy - target.gy) - Math.hypot(b.gx - target.gx, b.gy - target.gy));
  const helper = cand[0];
  if (!helper) return null;
  const tx = target.spot ? target.spot.tx : Math.floor(target.gx), ty = target.spot ? target.spot.ty : Math.floor(target.gy);
  const room = W.roomOf?.(tx + 0.5, ty + 0.5)?.id;
  const spotTiles = new Set(W.spots.map((s) => `${s.tx},${s.ty}`));
  const hx = Math.floor(helper.gx), hy = Math.floor(helper.gy);
  const tiles = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = tx + dx, y = ty + dy;
    if ((!dx && !dy) || x < 0 || y < 0 || x >= W.gw || y >= W.gh || !W.walkable(x, y) || spotTiles.has(`${x},${y}`)) continue;
    if (g.reserved.has(`ov_${x}_${y}`) || g.reserved.has(`wfx_help_${x}_${y}`)) continue;
    if (room && W.roomOf?.(x + 0.5, y + 0.5)?.id !== room) continue;
    if ([...g.members.values()].some((o) => o !== helper && Math.hypot(o.gx - (x + 0.5), o.gy - (y + 0.5)) < 0.7)) continue;
    tiles.push([x, y, Math.abs(dx) + Math.abs(dy)]);
  }
  tiles.sort((a, b) => a[2] - b[2]);
  const t = tiles.find(([x, y]) => W.findPath(hx, hy, x, y));
  if (!t) return null;
  const [x, y] = t;
  const spot = { id: `wfx_help_${x}_${y}`, kind: 'help', tx: x, ty: y, gx: x + 0.5, gy: y + 0.5, pose: 'stand', face: 'down', dir: 'right', lift: 0, room, act: null, after: null };
  if (helper.spot && g.reserved.get(helper.spot.id) === helper.id) g.reserved.delete(helper.spot.id);
  g.reserved.set(spot.id, helper.id);
  g.sendTo(helper, spot);
  helper.holdUntil = now + 30000;
  helper._wfxJob = { kind: 'help', target, spot, phase: 'go', until: now + 25000 };
  say(helper, '내가 가 볼게!', 1800, 'chat');
  funny(`help:${helper.id}:${target.id}`, 3, `${ga(nameOf(helper))} 오류 난 ${eul(nameOf(target))} 도우러 뛰어감`);
  return helper;
}
function endJob(m) {
  const g = G(), j = m._wfxJob;
  if (!j) return;
  delete m._wfxJob;
  clearAnim(m);
  if (j.kind === 'coffee' && j.phase === 'sip') m._wfxCup = performance.now() + 8000;
  if (g.reserved.get(j.spot.id) === m.id) g.reserved.delete(j.spot.id);
  m.holdUntil = 0;
  if (j.kind === 'coffee' && j.home && !m.leaving) {
    // 자기 책상으로 돌아가기(책상 예약은 그대로 남아 있다)
    if (cls(m) !== 'rest' && (!g.reserved.has(j.home.id) || g.reserved.get(j.home.id) === m.id)) { g.reserved.set(j.home.id, m.id); g.sendTo(m, j.home); return; }
  }
  m.wanderAt = 0;
  try { g.assignSpots(performance.now()); } catch {}
}

// ── 반응: 새 의뢰 시작 ─────────────────────────────────────────────
function reactStart(m, test) {
  const g = G(), now = performance.now();
  say(m, '출발!', 2600, 'work');
  if (test && cls(m) === 'rest' && free(m)) {
    // 시험: 쉬던 길드원을 잠깐 자기 길드 책상으로 걸어가게 했다가 돌려보낸다
    const spot = g.chooseSpot(m, 'desk');
    if (spot && spot.kind !== 'exit') {
      if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
      g.reserved.set(spot.id, m.id);
      g.sendTo(m, spot);
      m.holdUntil = now + 9000;
      m._wfxJob = { kind: 'test', spot, phase: 'go', until: now + 9000 };
    }
  }
  if (!test) { day().starts++; persist(); }
}

// ── 반응: 오래 걸리는 의뢰(30분+) ───────────────────────────────────
function sweat(m) {
  fxWorld.push({ type: 'sweat', m, life: 1.4, max: 1.4, x: 0, y: 0 });
}
function coffeeTrip(m) {
  const g = G(), W = g.WORLD, now = performance.now();
  if (!W || !free(m) || !m.atSpot || !m.spot) return false;
  const spots = W.spots.filter((s) => s.kind === 'leisure' && s.id !== 'throne' && /drink|eat|serve/.test(s.act || '') && (!g.reserved.has(s.id) || g.reserved.get(s.id) === m.id));
  const list = spots.length ? spots : W.spots.filter((s) => s.kind === 'leisure' && s.id !== 'throne' && !g.reserved.has(s.id));
  if (!list.length) return false;
  list.sort((a, b) => Math.hypot(a.gx - m.gx, a.gy - m.gy) - Math.hypot(b.gx - m.gx, b.gy - m.gy));
  const spot = list[0];
  const home = m.spot;
  g.reserved.set(spot.id, m.id);
  g.sendTo(m, spot);
  m.holdUntil = now + 60000;
  m._wfxJob = { kind: 'coffee', spot, home, phase: 'go', until: now + 45000 };
  say(m, '커피 좀…', 1800, 'chat');
  const n = (coffeeN.get(m.id) || 0) + 1;
  coffeeN.set(m.id, n);
  if (n >= 2) funny(`coffee:${m.id}`, n + 1, `${ga(nameOf(m))} 긴 의뢰 중 커피 ${n}잔째 리필`);
  return true;
}
function workMinutes(m) { const s = since[m.id]; return s ? (Date.now() - s) / 60000 : 0; }

// ── 상태 비교(onState) ──────────────────────────────────────────────
let sinceDirty = false;
function onState(roster) {
  const g = G();
  if (!g) return;
  const seen = new Set();
  for (const a of roster || []) {
    const m = g.members.get(a.id);
    if (!m) continue;
    seen.add(a.id);
    const c = cls(m), p = prev.get(a.id);
    // 작업 시작 시각
    const start = Date.parse(a.runStartedAt || a.startedAt || '') || 0;
    if (c === 'rest') { if (since[a.id]) { delete since[a.id]; sinceDirty = true; } }
    else if (!since[a.id] || (start && since[a.id] !== start)) { since[a.id] = start || Date.now(); sinceDirty = true; }
    if (baseline) {
      if (!p) { if (c === 'working') reactStart(m); }
      else {
        if (p.c !== 'rest' && p.c !== 'error' && c === 'rest' && isDone(a)) reactDone(m);
        if (p.c === 'rest' && c === 'working') reactStart(m);
        else if (p.c === 'working' && c === 'working' && a.title && p.title && a.title !== p.title) say(m, '다음 의뢰 출발!', 2400);
        if (p.c !== 'waiting' && c === 'waiting') reactWaiting(m);
        if (p.c !== 'error' && c === 'error') reactError(m);
        if (p.c === 'error' && c !== 'error' && p.errAt) {
          const min = (Date.now() - p.errAt) / 60000;
          if (min < 3) funny(`recover:${m.id}`, 4, `${ga(nameOf(m))} 오류 내고 ${Math.max(1, Math.round(min * 60))}초 만에 아무 일 없던 척 복귀`);
        }
      }
    }
    prev.set(a.id, { c, title: a.title, errAt: c === 'error' ? (p?.c === 'error' ? p.errAt : Date.now()) : 0 });
    if (c !== 'working' && m._wfxJob?.kind === 'coffee') endJob(m);
  }
  for (const id of [...prev.keys()]) if (!seen.has(id)) prev.delete(id);
  baseline = true;
  if (sinceDirty) { sinceDirty = false; save(SINCE_KEY, since); }
}

// ── 매 프레임 ───────────────────────────────────────────────────────
let lastPoll = 0, lastPets = 0, lastBank = null, lastPetStore = null, lastCards = 0, lastDayCheck = 0;
const monSeen = new Set();
function update(dt, nowMs) {
  const g = G();
  if (!g) return;
  for (const [id, e] of anims) if (nowMs > e.until || !g.members.has(id)) clearAnim(e.m);
  for (const [id, b] of bubbles) if (nowMs > b.until || !g.members.has(id)) bubbles.delete(id);
  for (const mp of [testWait, testErr]) for (const [id, u] of mp) if (nowMs > u) mp.delete(id);

  for (const m of g.members.values()) {
    const j = m._wfxJob;
    if (j) {
      if (m.leaving || m.held || nowMs > j.until || (j.phase === 'go' && m.spot !== j.spot)) { endJob(m); continue; }
      if (j.phase === 'go' && m.atSpot && m.spot === j.spot) {
        if (j.kind === 'help') {
          j.phase = 'help'; j.until = nowMs + 5200;
          m.face = 'down'; m.flip = j.target.x < m.x;
          setAnim(m, 'act', 5200);
          say(m, '여기 이렇게 해 봐', 2600, 'chat');
        } else if (j.kind === 'coffee') {
          j.phase = 'sip'; j.until = nowMs + 3600;
          setAnim(m, 'idle', 3600);
          say(m, '커피 충전…', 2200, 'chat');
        } else if (j.kind === 'test') { j.phase = 'at'; j.until = Math.min(j.until, nowMs + 2500); }
      }
      if (j.phase === 'help' && nowMs > j.until - 2400 && !j.thanked) {
        j.thanked = true;
        if (cls(j.target) !== 'error' || testErr.has(j.target.id)) say(j.target, '고마워!', 1800, 'chat');
        say(m, '이제 될 거야', 1800, 'chat');
      }
    }
    if (m._wfxCup && (nowMs > m._wfxCup || m.atSpot)) delete m._wfxCup;
    // 오래 걸리는 의뢰: 가끔 땀 한 방울 또는 커피 리필
    if (cls(m) === 'working' && m.atSpot && workMinutes(m) * 60000 > LONG_MS && !m._wfxJob) {
      const due = longNext.get(m.id);
      if (!due) longNext.set(m.id, nowMs + rnd(8000, 25000));
      else if (nowMs > due) {
        longNext.set(m.id, nowMs + rnd(40000, 90000));
        if (Math.random() < 0.3 && nowMs - (m._wfxCoffeeAt || -1e9) > 240000) { if (coffeeTrip(m)) m._wfxCoffeeAt = nowMs; else sweat(m); }
        else sweat(m);
        const h = Math.floor(workMinutes(m) / 60);
        if (h >= 1) funny(`long:${m.id}`, 2 * h + 1, `${ga(nameOf(m))} 의뢰 하나를 ${h}시간째 붙잡고 있음`);
      }
    } else longNext.delete(m.id);
  }

  // 월드 효과 이동
  for (let i = fxWorld.length - 1; i >= 0; i--) {
    const f = fxWorld[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.life -= dt;
    if (f.life <= 0) { fxWorld.splice(i, 1); continue; }
    f.vy = (f.vy || 0) + (f.g || 0) * dt;
    f.x += (f.vx || 0) * dt; f.y += f.vy * dt;
  }
  for (let i = pops.length - 1; i >= 0; i--) if (nowMs - pops[i].t0 > 1400) pops.splice(i, 1);

  // 재화·몬스터·펫 기록(가볍게 띄엄띄엄)
  if (nowMs - lastPoll > 300) {
    lastPoll = nowMs;
    const play = g.play;
    if (play) {
      try {
        const list = play.monsters?.() || [];
        const cur = new Set(list);
        for (const mon of monSeen) if (!cur.has(mon)) {
          monSeen.delete(mon);
          if (mon.hp <= 0) {
            const d = day(); d.kills++; persist();
            if (d.kills === 10 || d.kills === 25 || d.kills === 50) funny('kills', 2 + d.kills / 10, `몬스터 ${d.kills}마리째 퇴치, 앞마당이 조용해짐`);
          }
        }
        for (const mon of list) monSeen.add(mon);
        const b = play.bank;
        if (b) {
          if (lastBank) {
            const d = day();
            if (b.ore > lastBank.ore) { d.ore += b.ore - lastBank.ore; persist(); }
            if (b.coin > lastBank.coin) { d.coin += b.coin - lastBank.coin; persist(); }
          }
          lastBank = { ore: b.ore | 0, coin: b.coin | 0 };
        }
      } catch {}
    }
  }
  if (nowMs - lastPets > 2000 && g.pets?.stats) {
    lastPets = nowMs;
    try {
      const s = g.pets.stats();
      if (lastPetStore && s.total > lastPetStore.total) {
        const d = day();
        d.pets += s.total - lastPetStore.total;
        for (const [pid, rec] of Object.entries(s.pets || {})) {
          const old = lastPetStore.pets?.[pid] || {};
          for (const [item, n] of Object.entries(rec)) if (n > (old[item] || 0)) {
            const pet = g.pets.list?.find((p) => p.id === pid);
            const pn = pet?.name || '펫';
            const e = d.petBy[pid] || (d.petBy[pid] = { name: pn, n: 0 });
            e.n += n - (old[item] || 0);
            const ITEM = { bone: '뼈다귀', ball: '공', fish: '생선', seed: '해바라기씨', coin: '동전', gift: '선물 상자', star: '별 조각' };
            funny(`pet:${pid}:${item}`, item === 'gift' || item === 'star' ? 3 : 1.5, `${ga(pn)} 바닥에서 ${eul(ITEM[item] || item)} 주워 옴`);
          }
        }
        persist();
      }
      lastPetStore = s;
    } catch {}
  }
  // 확인 필요 카드 깜빡이(명부는 2.5초마다 다시 그려지므로 계속 다시 붙인다)
  if (nowMs - lastCards > 300) {
    lastCards = nowMs;
    for (const el of document.querySelectorAll('#members .card[data-id]')) {
      const m = g.members.get(el.dataset.id);
      el.classList.toggle('wfx-wait', !!m && (cls(m) === 'waiting' || testWait.has(m.id)));
    }
  }
  // 날짜가 바뀌면(자정) 어제 요약을 띄운다
  if (nowMs - lastDayCheck > 10000) {
    lastDayCheck = nowMs;
    const t = todayStr();
    if (store.seen && store.seen !== t) autoShow(store.seen);
    if (store.seen !== t) { store.seen = t; persist(); }
  }
}

// ── 그리기 ──────────────────────────────────────────────────────────
function blitW(ctx, img, x, y, s, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, Math.round(x - (img.width * s) / 2), Math.round(y - img.height * s), img.width * s, img.height * s);
  ctx.globalAlpha = 1;
}
function drawWorld(t, nowMs) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  for (const f of fxWorld) {
    if (f.delay > 0) continue;
    const k = f.life / f.max;
    if (f.type === 'star') blitW(ctx, STAR, f.x, f.y, CS, Math.min(1, k * 2));
    else if (f.type === 'star_s') blitW(ctx, STAR_S, f.x, f.y, CS, Math.min(1, k * 2));
    else if (f.type === 'puff') blitW(ctx, PUFF, f.x, f.y, CS, Math.min(1, k * 1.6) * 0.9);
    else if (f.type === 'sweat') {
      const m = f.m;
      if (!g.members.has(m.id)) { f.life = 0; continue; }
      const top = g.headTop(m);
      const slide = Math.floor((1 - k) * 6) * CS; // 한 칸씩 흘러내림
      blitW(ctx, SWEAT, m.x + (m.flip ? -7 : 7) * CS, top + 6 * CS + slide, CS, Math.min(1, k * 3));
    }
  }
  // 커피를 들고 돌아가는 길·마시는 중
  for (const m of g.members.values()) {
    const sip = m._wfxJob?.kind === 'coffee' && m._wfxJob.phase === 'sip';
    if (!sip && !m._wfxCup) continue;
    const bob = Math.floor(t * 4) % 2;
    blitW(ctx, MUG, m.x + (m.flip ? -8 : 8) * CS, m.y - 9 * CS - bob, CS);
  }
  ctx.imageSmoothingEnabled = smooth;
}
function drawUI(t, nowMs) {
  const g = G(), ctx = g.ctx, dpr = g.dpr;
  const u = Math.max(2, Math.round(dpr * 2));
  ctx.imageSmoothingEnabled = false;
  for (const m of g.members.values()) {
    if (m.fade < 0.5) continue;
    const c = cls(m);
    const err = c === 'error' || testErr.has(m.id);
    const wait = !err && (c === 'waiting' || testWait.has(m.id));
    const p = g.screenOf(m.x, g.headTop(m));
    if (err || wait) {
      const img = err ? ERR_BALLOON : WAIT_BALLOON;
      const born = balloonAt.get(m.id) || 0;
      const hop = nowMs - born < 160 ? 2 * u : 0;
      const bob = (Math.floor(t * 2.5 + m.phase) % 2) * u;
      // 머리 위 상태 표시(guild.js) 보다 한 단 위에 띄운다
      const x = Math.round(p.x - (img.width * u) / 2), y = Math.round(p.y - 30 * dpr - img.height * u) - bob - hop;
      ctx.drawImage(img, x, y, img.width * u, img.height * u);
    } else balloonAt.delete(m.id);
    const b = bubbles.get(m.id);
    if (b) g.drawBubble(p.x, p.y - (err || wait ? 30 * dpr + 15 * u : 0), b.text, b.kind);
  }
  for (const pp of pops) {
    const m = g.members.get(pp.id);
    if (!m) continue;
    const k = (nowMs - pp.t0) / 1400;
    const p = g.screenOf(m.x, g.headTop(m));
    const y = Math.round(p.y - 40 * dpr - k * 18 * dpr);
    ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
    ctx.drawImage(pp.icon, Math.round(p.x + 18 * dpr), y, pp.icon.width * u, pp.icon.height * u);
    ctx.font = g.tagFont(12); ctx.textBaseline = 'top';
    ctx.fillStyle = INK; ctx.fillText(pp.text, Math.round(p.x + 18 * dpr + 9 * u + 1), y + 1);
    ctx.fillStyle = '#ffe27a'; ctx.fillText(pp.text, Math.round(p.x + 18 * dpr + 9 * u), y);
    ctx.globalAlpha = 1;
  }
}

// ── 일일 요약: 공용 네모 아이콘 버튼 + 공용 팝업(shop.js의 GUILD.ui) ─────────
const card = document.createElement('div');
card.className = 'wfx-card';
card.innerHTML = `<div class="wfx-nav">
    <button type="button" class="wfx-sq" data-nav="-1" aria-label="이전 날">${pixImg(ICON.left, 2)}</button>
    <b class="wfx-date"></b>
    <button type="button" class="wfx-sq" data-nav="1" aria-label="다음 날">${pixImg(ICON.right, 2)}</button>
  </div>
  <div class="wfx-sec wfx-guilds"></div>
  <div class="wfx-row">
    <div class="wfx-sec wfx-top"></div>
    <div class="wfx-sec wfx-stats"></div>
  </div>
  <div class="wfx-sec wfx-fun"></div>
  <div class="wfx-sec wfx-chart">
    <div class="wfx-h">최근 14일 완료 의뢰<small>막대를 누르면 그날로</small></div>
    <canvas width="140" height="44"></canvas>
    <div class="wfx-days"></div>
  </div>`;
let viewDay = todayStr(), pop = null, iconH = null;
function withUi(fn) {
  const g = G();
  if (!g) return;
  if (g.ui) { try { fn(g.ui); } catch (err) { console.error('workfx ui', err); } }
  else (g.uiQueue ||= []).push(fn);
}
withUi((ui) => { iconH = ui.addIconButton({ id: 'daily', title: '일일 요약', icon: ICON.daily, order: 100, onClick: () => openDaily() }); });
card.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav && !nav.disabled) { viewDay = shiftDay(viewDay, +nav.dataset.nav); renderCard(); }
});
card.querySelector('canvas').addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const i = Math.max(0, Math.min(13, Math.floor(((e.clientX - r.left) / r.width) * 14)));
  viewDay = shiftDay(todayStr(), i - 13); renderCard();
});
function openDaily(ds) {
  viewDay = ds || todayStr();
  renderCard();
  iconH?.setBadge?.(false);
  if (pop?.open) return pop;
  withUi((ui) => { pop = ui.popup({ title: '일일 요약', icon: ICON.daily, content: card, width: 420, iconId: 'daily', onClose: () => { pop = null; } }); });
  return pop;
}
function closeDaily() { pop?.close?.(); pop = null; }
function autoShow(ds) {
  if (store.shown === ds || !hasActivity(store.days[ds])) return;
  store.shown = ds; persist();
  openDaily(ds);
}

function renderCard() {
  const g = G(), $ = (s) => card.querySelector(s);
  const today = todayStr();
  if (viewDay > today) viewDay = today;
  if (viewDay < shiftDay(today, -13)) viewDay = shiftDay(today, -13);
  const d = store.days[viewDay] || blankDay();
  for (const [k, v] of Object.entries(blankDay())) if (d[k] === undefined) d[k] = v;
  $('.wfx-date').textContent = viewDay === today ? `오늘 · ${dayLabel(viewDay).replace(/^\d+월 /, '')}` : dayLabel(viewDay);
  $('[data-nav="-1"]').disabled = viewDay <= shiftDay(today, -13);
  $('[data-nav="1"]').disabled = viewDay >= today;

  // 길드별 완료 의뢰
  const max = Math.max(1, ...RACES.map((r) => d.done[r] || 0));
  const total = RACES.reduce((s, r) => s + (d.done[r] || 0), 0);
  const roomName = (r) => g?.WORLD?.rooms?.find((q) => q.id === ROOM_ID[r])?.name || GUILD_NAME[r];
  $('.wfx-guilds').innerHTML = `<div class="wfx-h">길드별 완료 의뢰<small>합계 ${total}건</small></div>` + RACES.map((r) => {
    const n = d.done[r] || 0, on = n ? Math.max(1, Math.round((n / max) * 12)) : 0;
    return `<div class="wfx-g">${g?.iconSVG ? g.iconSVG(r, 16) : ''}<span class="nm">${esc(roomName(r))}</span>
      <span class="wfx-cells ${r}">${Array.from({ length: 12 }, (_, i) => `<i${i < on ? ' class="on"' : ''}></i>`).join('')}</span><b class="n">${n}</b></div>`;
  }).join('');

  // 오늘의 에이스
  const top = Object.entries(d.who || {}).filter(([, w]) => w.n > 0).sort((a, b) => b[1].n - a[1].n)[0];
  $('.wfx-top').innerHTML = top
    ? `<div class="portrait r-${esc(top[1].race)}" style="${g?.sprites?.[top[1].key] ? g.portraitStyle(top[1].key, 48) : ''}"></div>
       <div><div class="wfx-h">${pixImg(ICON.trophy, 1)}오늘의 에이스</div><b>${esc(top[1].name || '길드원')}</b><span class="big">${top[1].n}</span> 건</div>`
    : `<div><div class="wfx-h">${pixImg(ICON.trophy, 1)}오늘의 에이스</div><span class="wfx-empty">아직 끝낸 의뢰가 없어요</span></div>`;

  // 몬스터·광석·금화·펫
  const pet = Object.values(d.petBy || {}).sort((a, b) => b.n - a.n)[0];
  $('.wfx-stats').innerHTML = `
    <div class="wfx-st">${pixImg(ICON.slime, 2)}<span>몬스터</span><b>${d.kills}</b></div>
    <div class="wfx-st">${pixImg(ICON.ore, 2)}<span>광석</span><b>+${d.ore}</b></div>
    <div class="wfx-st">${pixImg(ICON.coin, 2)}<span>금화</span><b>+${d.coin}</b></div>
    <div class="wfx-st">${pixImg(ICON.paw, 2)}<span>펫 발견</span><b>${d.pets}</b></div>
    <div class="wfx-sub" style="grid-column: 1 / -1">${pet ? `${esc(pet.name)} ${pet.n}개 · ` : ''}새 의뢰 ${d.starts} · 확인 ${d.waits} · 오류 ${d.errors}</div>`;

  // 오늘의 웃긴 일
  const ev = (d.events || [])[0];
  $('.wfx-fun').innerHTML = `${pixImg(ICON.laugh, 3)}<div><div class="wfx-h" style="margin:0">오늘의 웃긴 일</div><p>${ev ? esc(ev.t) : '<span class="wfx-empty">조용한 하루였어요</span>'}</p></div>`;

  drawChart();
}
function drawChart() {
  const cv = card.querySelector('canvas'), x = cv.getContext('2d');
  const today = todayStr();
  const days = Array.from({ length: 14 }, (_, i) => shiftDay(today, i - 13));
  const tot = (ds) => { const d = store.days[ds]; return d ? RACES.reduce((s, r) => s + (d.done?.[r] || 0), 0) : 0; };
  const max = Math.max(1, ...days.map(tot));
  x.clearRect(0, 0, cv.width, cv.height);
  const H = 40, base = 41;
  x.fillStyle = INK; x.fillRect(0, base, 140, 1);
  const COL = { claude: '#d9733f', gemini: '#2f74c8', codex: '#202123' };
  days.forEach((ds, i) => {
    const bx = i * 10 + 2;
    if (ds === viewDay) { x.fillStyle = '#ffe27a'; x.fillRect(i * 10, 0, 10, base); }
    const d = store.days[ds];
    const n = tot(ds);
    if (!n) { x.fillStyle = '#9a948a'; x.fillRect(bx, base - 1, 6, 1); return; }
    const h = Math.max(3, Math.round((n / max) * (H - 4)));
    // 잉크 테두리 막대 안을 길드 색으로 쌓는다
    x.fillStyle = INK; x.fillRect(bx, base - h, 6, h);
    let y = base - 2;
    const inner = h - 2;
    for (const r of RACES) {
      const k = d.done?.[r] || 0;
      if (!k) continue;
      const seg = Math.max(1, Math.round((k / n) * inner));
      const top = Math.max(base - h + 1, y - seg + 1);
      x.fillStyle = COL[r]; x.fillRect(bx + 1, top, 4, y - top + 1);
      y = top - 1;
    }
  });
  card.querySelector('.wfx-days').innerHTML = days.map((ds) => `<span${ds === viewDay ? ' class="on"' : ''}>${+ds.slice(8)}</span>`).join('');
}

// ── 시험용 핸들 ─────────────────────────────────────────────────────
function pickMember(id, want) {
  const g = G();
  if (id) return g.members.get(id) || [...g.members.values()].find((m) => nameOf(m) === id) || null;
  const all = [...g.members.values()].filter((m) => !m.leaving && m.fade >= 1);
  return all.find((m) => want(m)) || all[0] || null;
}
function test(kind = 'done', id) {
  const g = G();
  if (!g) return 'GUILD 없음';
  const working = (m) => cls(m) === 'working' && m.atSpot;
  const resting = (m) => cls(m) === 'rest' && free(m);
  const m = pickMember(id, kind === 'start' || kind === 'coffee' ? (kind === 'start' ? resting : working) : working);
  if (!m) return '길드원 없음';
  const name = nameOf(m);
  if (kind === 'done') reactDone(m, true);
  else if (kind === 'waiting' || kind === 'wait') reactWaiting(m, true);
  else if (kind === 'error') reactError(m, true);
  else if (kind === 'start') reactStart(m, true);
  else if (kind === 'sweat') sweat(m);
  else if (kind === 'coffee') { if (!coffeeTrip(m)) return `${name}: 커피 자리로 갈 수 없음`; }
  else if (kind === 'long') { sweat(m); setTimeout(() => coffeeTrip(m), 1500); }
  else return `모르는 종류: ${kind} (done | waiting | error | start | sweat | coffee | long)`;
  return `${kind} → ${name} (${m.id})`;
}
function expose() {
  const g = G();
  if (!g) return;
  g.workfx = {
    test,
    open: (ds) => openDaily(ds),
    close: closeDaily,
    stats: (ds = todayStr()) => JSON.parse(JSON.stringify(store.days[ds] || blankDay())),
    get days() { return Object.keys(store.days).sort(); },
    // 테스트 데이터(?demo=)에서만: 지난 14일 표본 기록 채우기
    seed: () => {
      if (!DEMO) return '실제 기록 보호: ?demo= 에서만 됩니다';
      const ms = [...g.members.values()];
      for (let i = 13; i >= 0; i--) {
        const ds = shiftDay(todayStr(), -i), d = store.days[ds] = blankDay();
        for (const r of RACES) d.done[r] = Math.floor(Math.random() * 6);
        const m = ms[i % Math.max(1, ms.length)];
        if (m) d.who[m.id] = { n: 3 + (i % 4), name: nameOf(m), race: m.race, key: m.key };
        d.kills = Math.floor(Math.random() * 20); d.ore = Math.floor(Math.random() * 30); d.coin = Math.floor(Math.random() * 15);
        d.pets = Math.floor(Math.random() * 6); d.petBy = { kong: { name: '콩이', n: d.pets } };
        d.starts = 4 + (i % 5); d.waits = i % 3; d.errors = i % 2;
        if (m) d.events = [{ k: 'x', s: 3, t: `${ga(nameOf(m))} 의뢰 하나를 ${1 + (i % 3)}시간째 붙잡고 있음`, at: Date.now() }];
      }
      persist();
      return '표본 14일 채움';
    }
  };
}

// ── 플러그인 ─────────────────────────────────────────────────────────
const plugin = {
  name: 'workfx',
  onState,
  update,
  drawWorld,
  drawUI
};

expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });
// 지난번에 열어 둔 날이 어제 이전이면(다음 날 처음 열 때) 그날 요약을 띄운다
setTimeout(() => {
  const t = todayStr();
  if (Q.get('daily') === 'show') { if (store.seen && store.seen !== t) { store.shown = store.seen; } openDaily(); }
  else if (store.seen && store.seen !== t) autoShow(store.seen);
  store.seen = t; persist();
}, 1200);

export default plugin;
