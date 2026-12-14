// 외부 손님 플러그인: 마당 끝에서 걸어와 정문·로비를 지나 좋아하는 방 2~4곳을 돌며 놀고, 금화를 내고 돌아간다.
// - 스프라이트: /assets/guild/px/guests/ (tools/pixel/build-guests.py 손도트 원본)
// - 길드원 작업 책상(desk·coop)은 절대 쓰지 않는다. 빈 휴식 자리(leisure)만 GUILD.reserved에 'guest_키'로 잡고, 길드원이 잡으면 비켜 준다.
// - 광산은 로비 뒷문으로만 들어가므로 들어가지 않고 마당 울타리 옆에서 구경한다(경로에 광산 칸이 있으면 버린다).
// - 방문 기록: localStorage 'guild.guests' = { 키: { visits, sat, spent, last } }, 3번 이상이면 단골(별 배지·더 자주 옴)
// - 시험용: ?guests=fast, GUILD.guests = { list, spawn(type), stats() }
const G = () => window.GUILD;
const DIR = '/assets/guild/px/guests/';
const FAST = new URLSearchParams(location.search).get('guests') === 'fast';
const STORE_KEY = 'guild.guests';
const INK = '#2a2420', PAPER = '#f9f4e6', SUB = '#8a7f72';
const SHORT = { kid: 2, dwarf: 2 };          // 키가 작은 손님(머리 위치 보정)
const EXCL_ACT = new Set(['guard', 'bartender', 'mine', 'throne', 'serve']);
const SIP_ACT = new Set(['eat', 'drink', 'bar', 'table', 'chat']);
const ROOM_NAME = { pets: '길드 펫들', training: '대장간', mine: '광산 구경' };

const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
const isNight = () => { try { return !!G()?.daynight?.isNight?.(); } catch { return false; } };
const waveOn = () => { try { return !!G()?.play?.wave; } catch { return false; } };
function sfx(name) { try { G()?.sound?.play?.(name); } catch {} }

// ── 말풍선 아이콘(손도트, 1칸 = 1px) ─────────────────────────────────
const ICON_PAL = { k: INK, Y: '#f6c650', y: '#b07a24', W: '#ffffff', s: '#c9c3b5', r: '#d6453c', b: '#4a8fd6', g: '#3fae5a', o: '#a0673a', c: '#9fe3ef', p: '#f3a7a0' };
const ICONS = {
  note: ['...kkk', '...kYk', '...k.k', '...k..', '.kkk..', 'kYYk..', '.kk...'],
  game: ['.kkkkk.', 'kWWWWWk', 'kWkWrWk', 'kkkkWbk', 'kWkWWWk', '.kk.kk.'],
  steam: ['.W..W.', 'W..W..', '.W..W.', 'kkkkkk', 'kcccck', 'kcccck', '.kkkk.'],
  food: ['..WWW..', '.WWWWW.', 'kkkkkkk', 'krrrrrk', '.krrrk.', '..kkk..'],
  book: ['kkkkkkk', 'kWWkWWk', 'kWskWsk', 'kWWkWWk', 'kWskWsk', 'kkkkkkk'],
  hammer: ['kkkkk.', 'kssskk', 'kkkkk.', '..ko..', '..ko..', '..ko..', '..kk..'],
  coin: ['.kkkk.', 'kYYYYk', 'kYyYYk', 'kYyYYk', 'kYYYyk', '.kkkk.'],
  chart: ['k.....', 'k...g.', 'k..g..', 'kg.g..', 'k.g...', 'kkkkkk'],
  sword: ['.....k', '....kW', '...kW.', 'k.kW..', '.kk...', 'ok.k..', 'k.....'],
  heart: ['.kk.kk.', 'krrkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'],
  star: ['..k..', '.kYk.', 'kYYYk', '.kYk.', 'k.k.k'],
  alert: ['kk', 'rk', 'rk', 'rk', 'kk', '..', 'kk']
};
const BADGE = ['..k..', '.kYk.', 'kYWYk', '.kYk.', '..k..'];
function glyphCanvas(rows) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ICON_PAL[ch]) { x.fillStyle = ICON_PAL[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const GLYPH = {};

// ── 불러오기 ─────────────────────────────────────────────────────────
let META = null, FR = {};
const IMG = {};
let loading = false, ready = false;
async function load() {
  loading = true;
  try {
    META = await fetch(DIR + 'guests.json').then((r) => r.json());
    META.frames.forEach((n, i) => { FR[n] = i; });
    await Promise.all(Object.keys(META.guests).map(async (k) => { IMG[k] = await loadImg(DIR + META.guests[k].img); }));
    for (const [k, v] of Object.entries(ICONS)) GLYPH[k] = glyphCanvas(v);
    GLYPH.badge = glyphCanvas(BADGE);
    ready = true;
  } catch (err) {
    console.warn('손님 스프라이트를 불러오지 못했어요', err);
  }
}

// ── 방문 기록 ────────────────────────────────────────────────────────
function loadStore() { try { const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); return s && typeof s === 'object' ? s : {}; } catch { return {}; } }
const store = loadStore();
const saveStore = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {} };
const recOf = (key) => (store[key] ||= { visits: 0, sat: 0, spent: 0, last: 0 });
const isRegular = (key) => (store[key]?.visits || 0) >= 3;

// ── 맵 도우미(좌표 대신 방 id로) ──────────────────────────────────────
let mapCache = null;
function mapInfo() {
  const W = G().WORLD;
  if (mapCache && mapCache.W === W) return mapCache;
  const ids = new Set((W.rooms || []).map((r) => r.id));
  const nameOf = {};
  for (const r of W.rooms || []) nameOf[r.id] = r.name || r.id;
  const spotTiles = new Set((W.spots || []).map((s) => s.tx + ',' + s.ty));
  const walk = (x, y) => x >= 0 && y >= 0 && x < W.gw && y < W.gh && W.walkable(x, y);
  const tilesOf = (id) => (W.roomTiles?.(id) || []).filter(([x, y]) => walk(x, y));
  // 정문: 마당 쪽 칸 = 밖
  const pt = (p) => (Array.isArray(p) ? p : p ? [p.x ?? p.tx, p.y ?? p.ty] : null);
  const a = pt(W.gateDoor?.from), b = pt(W.gateDoor?.to);
  const yardAt = (p) => p && W.roomOf(p[0] + 0.5, p[1] + 0.5)?.id === 'yard';
  let out = a, inn = b;
  if (a && b && yardAt(b) && !yardAt(a)) { out = b; inn = a; }
  if (!out) out = [W.spawn?.tx ?? 0, W.spawn?.ty ?? 0];
  const yard = tilesOf('yard');
  const far = yard.filter(([x, y]) => { const d = Math.hypot(x - out[0], y - out[1]); return d >= 6 && d <= 12; });
  // 광산 구경: 광산 칸 바로 옆 마당 칸
  const mineSet = new Set((W.roomTiles?.('mine') || []).map(([x, y]) => x + ',' + y));
  const mineView = yard.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => mineSet.has(x + dx + ',' + (y + dy))));
  const training = (W.rooms || []).find((r) => /train|훈련|dojo/i.test(r.id + ' ' + (r.name || '')))?.id || null;
  mapCache = { W, ids, nameOf, spotTiles, tilesOf, out, inn, yard, spawnTiles: far.length ? far : yard.length ? yard : [out], mineSet, mineView, training };
  return mapCache;
}
const roomId = (gx, gy) => G().WORLD.roomOf(gx, gy)?.id || null;
function pathOk(p) {
  if (!p || !p.length) return false;
  const { mineSet } = mapInfo();
  for (const [x, y] of p) if (mineSet.has(x + ',' + y)) return false;
  return p.length <= 120;
}
let pathBudget = 2;
function findPath(g, tx, ty) {
  if (pathBudget <= 0) return undefined; // 다음 프레임에
  pathBudget--;
  const sx = Math.floor(g.gx), sy = Math.floor(g.gy);
  if (sx === tx && sy === ty) return [[sx, sy]];
  const p = G().WORLD.findPath(sx, sy, tx, ty);
  return pathOk(p) ? p : null;
}
function roomLabel(want) {
  const m = mapInfo();
  if (want === 'training' && m.training) return m.nameOf[m.training];
  return ROOM_NAME[want] || m.nameOf[want] || want;
}

// ── 손님 ─────────────────────────────────────────────────────────────
const guests = [];
const fx = [];                 // 금화 +N 같은 떠오르는 글자(월드 좌표)
let nextSpawnAt = 0;
let card = null;               // { g, until }
let press = null;

const gid = (g) => 'guest_' + g.key;
const heldByGuest = (spotId, me) => guests.some((o) => o !== me && o.target?.spot?.id === spotId);
const targetTaken = (tx, ty, me) => guests.some((o) => o !== me && o.target && o.target.tx === tx && o.target.ty === ty);
function syncXY(o) { const [x, y] = G().WORLD.toScreen(o.gx, o.gy); o.x = x; o.y = y; }

function planStops(key) {
  const info = META.guests[key];
  const likes = [...info.likes];
  const n = info.brief ? 1 : Math.min(likes.length + 1, 2 + Math.floor(Math.random() * 3));
  const rest = shuffle(likes.slice(1));
  let plan = [likes[0], ...rest].slice(0, n);
  while (plan.length < n) plan.push(pickOne(['lobby', 'garden', 'cafeteria'].filter((x) => !plan.includes(x))) || 'lobby');
  if (isNight() && !info.brief) {
    // 밤에는 짧게 돌고 로비 소파나 온천에서 오래 머문다
    plan = plan.slice(0, 2);
    const late = Math.random() < 0.5 ? 'bath' : 'lobby';
    if (!plan.includes(late)) plan.push(late);
  }
  return plan;
}

function spawn(key, nowMs = performance.now()) {
  if (!ready || !META.guests[key] || guests.some((o) => o.key === key)) return false;
  const m = mapInfo();
  const [sx, sy] = pickOne(m.spawnTiles);
  const g = {
    key, info: META.guests[key], gx: sx + 0.5, gy: sy + 0.5, x: 0, y: 0, path: [], state: 'arrive',
    face: 'up', flip: false, sideUp: true, phase: Math.random() * 10, blinkAt: 0, fade: 0,
    plan: planStops(key), stopIdx: -1, target: null, until: 0, atSpot: false, spot: null,
    sat: 1, favDone: false, bubble: null, nextTalk: 0, out: true, sheltered: false, paid: 0, regular: isRegular(key), t0: nowMs
  };
  g.draw = (t, now) => drawGuest(g, t, now);
  syncXY(g);
  guests.push(g);
  G().ACTORS.add(g);
  say(g, g.regular ? pickOne(['또 왔어요!', '오늘도 왔어요', '여기 오면 편해요']) : pickOne(['안녕하세요!', '여기가 그 길드?', '구경 좀 할게요']), g.regular ? 'heart' : g.info.icon, nowMs, 2600);
  nextStop(g, nowMs);
  return true;
}

function release(g) {
  const R = G().reserved;
  if (g.spot && R.get(g.spot.id) === gid(g)) R.delete(g.spot.id);
  g.spot = null; g.atSpot = false;
}

// 다음 들를 곳 정하기(못 가면 건너뛴다)
function nextStop(g, nowMs) {
  release(g);
  g.target = null;
  g.stopIdx++;
  if (g.stopIdx >= g.plan.length) { startLeave(g, nowMs); return; }
  g.state = 'pick';
  g.tries = 0;
}

function candidatesFor(g, want) {
  const m = mapInfo(), W = m.W, R = G().reserved;
  if (want === 'pets') {
    const list = (G().pets?.list || []).filter((p) => p && p.gx != null);
    if (!list.length) return candidatesFor(g, 'garden');
    const p = pickOne(list);
    const rid = roomId(p.gx, p.gy);
    if (!rid || rid === 'mine') return candidatesFor(g, 'garden');
    const near = m.tilesOf(rid).filter(([x, y]) => !m.spotTiles.has(x + ',' + y)).sort((a, b) => Math.hypot(a[0] - p.gx, a[1] - p.gy) - Math.hypot(b[0] - p.gx, b[1] - p.gy)).slice(0, 6);
    return shuffle(near).map(([x, y]) => ({ room: rid, want, tx: x, ty: y, face: 'down' }));
  }
  if (want === 'mine') return shuffle(m.mineView).slice(0, 4).map(([x, y]) => ({ room: 'yard', want, tx: x, ty: y, face: 'up' }));
  let rid = want;
  if (want === 'training') rid = m.training || 'gym';
  if (!m.ids.has(rid)) return [];
  const night = isNight();
  const spots = (W.spots || []).filter((s) => s.kind === 'leisure' && s.room === rid && s.id !== 'throne' && !EXCL_ACT.has(s.act) && !R.has(s.id) && !heldByGuest(s.id, g));
  const ordered = shuffle(spots).sort((a, b) => (night && b.pose !== 'stand' ? 1 : 0) - (night && a.pose !== 'stand' ? 1 : 0));
  const floor = shuffle(m.tilesOf(rid).filter(([x, y]) => !m.spotTiles.has(x + ',' + y) && !R.has(`ov_${x}_${y}`) && !targetTaken(x, y, g))).slice(0, 3)
    .map(([x, y]) => ({ room: rid, want, tx: x, ty: y, face: Math.random() < 0.5 ? 'down' : 'side' }));
  const seats = ordered.slice(0, 3).map((s) => ({ room: rid, want, spot: s, tx: s.tx, ty: s.ty, face: s.face || 'down' }));
  return Math.random() < 0.8 ? [...seats, ...floor] : [...floor, ...seats];
}

function tryPick(g, nowMs) {
  if (!g.cands) g.cands = candidatesFor(g, g.plan[g.stopIdx]);
  while (g.cands.length) {
    const c = g.cands[0];
    if (c.spot && (G().reserved.has(c.spot.id) || heldByGuest(c.spot.id, g))) { g.cands.shift(); continue; }
    const p = findPath(g, c.tx, c.ty);
    if (p === undefined) return; // 길찾기 예산 소진: 다음 프레임
    g.cands.shift();
    if (!p) continue;
    g.target = c;
    if (c.spot) G().reserved.set(c.spot.id, gid(g));
    g.path = p.slice(1).map(([x, y]) => ({ gx: x + 0.5, gy: y + 0.5 }));
    if (c.spot) g.path.push({ gx: c.spot.gx, gy: c.spot.gy });
    g.state = 'walk';
    g.cands = null;
    return;
  }
  g.cands = null;
  nextStop(g, nowMs); // 갈 곳이 없으면 건너뛴다
}

function arriveStop(g, nowMs) {
  const c = g.target;
  g.state = 'stay';
  const info = g.info;
  let ms = info.brief ? (FAST ? 3000 : 6000) : FAST ? rnd(4000, 7000) : rnd(10000, 20000);
  if (isNight() && (c.room === 'bath' || c.room === 'lobby') && g.stopIdx === g.plan.length - 1) ms *= 2;
  g.until = nowMs + ms;
  if (c.spot) {
    g.spot = c.spot; g.atSpot = true;
    g.face = c.spot.face || 'down'; g.flip = c.spot.dir === 'left';
    g.gx = c.spot.gx; g.gy = c.spot.gy; syncXY(g);
  } else {
    g.face = c.face === 'side' ? 'down' : c.face; g.flip = Math.random() < 0.5;
  }
  // 만족도: 좋아하는 곳에서 자리까지 잡으면 오른다
  if (c.spot) g.sat = Math.min(3, g.sat + 0.5);
  if (g.stopIdx === 0) { g.favDone = true; g.sat = Math.min(3, g.sat + 0.5); }
  if (Math.random() < 0.7) say(g, pickOne(info.lines), info.icon, nowMs, 2600);
  g.nextTalk = nowMs + rnd(5000, 9000);
}

function startLeave(g, nowMs) {
  release(g);
  if (!g.paid) pay(g, nowMs);
  if (waveOn() && !g.out) { shelter(g, nowMs); return; }
  g.state = 'leavePick';
}
function shelter(g, nowMs) {
  // 몬스터가 오면 로비에서 기다린다
  g.sheltered = true;
  g.state = 'shelterPick';
  if (!g.sayWave) { g.sayWave = true; say(g, pickOne(['으악, 몬스터다!', '잠깐 안에 있을게요', '무서워…']), 'alert', nowMs, 2400); }
}
function pay(g, nowMs) {
  const [a, b] = g.info.spend;
  const n = Math.max(a, Math.min(b, Math.round(a + (b - a) * (g.sat / 3))));
  g.paid = n;
  try { G().play?.addCoin?.(n); } catch {}
  sfx('coin');
  fx.push({ wx: g.x, wy: g.y - (26 - (SHORT[g.key] || 0)) * G().CS, text: `+${n}`, t0: nowMs });
  const r = recOf(g.key);
  r.visits += 1; r.spent += n; r.last = Date.now();
  r.sat = Math.round(((r.sat * (r.visits - 1) + g.sat) / r.visits) * 100) / 100;
  saveStore();
  say(g, pickOne(['잘 놀다 가요!', '또 올게요~', '여기 최고예요', '다음에 또!']), 'coin', nowMs, 2400);
}

function remove(g) {
  release(g);
  const i = guests.indexOf(g);
  if (i >= 0) guests.splice(i, 1);
  G().ACTORS.delete(g);
  if (card?.g === g) card = null;
}

function say(g, text, icon, nowMs, ms = 2400) { g.bubble = { text, icon, until: nowMs + ms }; }

function step(g, dt, mul) {
  const st = g.path[0];
  const dx = st.gx - g.gx, dy = st.gy - g.gy;
  const d = Math.hypot(dx, dy);
  const sp = 1.7 * mul * dt;
  const sxd = dx - dy, syd = dx + dy;
  if (Math.abs(sxd) > 0.01) g.flip = sxd < 0;
  if (Math.abs(sxd) * 32 > Math.abs(syd) * 16 * 0.5) { g.face = 'side'; g.sideUp = syd < 0; }
  else if (Math.abs(syd) > 0.01) g.face = syd < 0 ? 'up' : 'down';
  if (d <= sp) { g.gx = st.gx; g.gy = st.gy; g.path.shift(); }
  else { g.gx += (dx / d) * sp; g.gy += (dy / d) * sp; }
  syncXY(g);
  // 정문을 지날 때 문 소리
  const outNow = roomId(g.gx, g.gy) === 'yard';
  if (outNow !== g.out) { g.out = outNow; sfx('door'); }
}

function updateGuest(g, dt, nowMs) {
  const wave = waveOn();
  const mul = (FAST ? 1.4 : 1) * (wave ? 1.8 : 1);
  if (g.state !== 'leaving') g.fade = Math.min(1, g.fade + dt * 2);
  // 몬스터 습격: 마당에 있는 손님은 서둘러 안으로, 나가려던 손님은 로비에서 대기
  if (wave && !g.sayWave && g.out && g.state !== 'leaving') { g.sayWave = true; say(g, pickOne(['몬스터다! 빨리 안으로!', '으악!']), 'alert', nowMs, 2000); }
  if (wave && g.state === 'leaving' && !g.out && !g.sheltered) { g.path = []; shelter(g, nowMs); }
  if (!wave && g.sheltered && (g.state === 'shelter' || g.state === 'shelterWalk')) { g.sheltered = false; g.sayWave = false; release(g); g.state = 'leavePick'; }

  // 잡아 둔 자리를 길드원이 쓰게 되면 비켜 준다
  if (g.target?.spot && G().reserved.get(g.target.spot.id) !== gid(g) && (g.state === 'walk' || g.state === 'stay')) {
    g.atSpot = false; g.spot = null; g.target = null; g.path = [];
    if (g.state === 'stay') say(g, '아, 자리 비켜 드릴게요', 'star', nowMs, 1800);
    g.state = 'pick'; g.cands = null; g.stopIdx = Math.max(-1, g.stopIdx - 1); nextStop(g, nowMs);
    return;
  }

  switch (g.state) {
    case 'arrive': case 'pick':
      if (g.state === 'arrive') g.state = 'pick';
      tryPick(g, nowMs); break;
    case 'walk':
      if (g.path.length) step(g, dt, mul); else arriveStop(g, nowMs);
      break;
    case 'stay':
      if (nowMs > g.until) { nextStop(g, nowMs); break; }
      if (nowMs > g.nextTalk) { g.nextTalk = nowMs + rnd(7000, 12000); if (Math.random() < 0.6) say(g, pickOne(g.info.lines), g.info.icon, nowMs, 2400); }
      break;
    case 'leavePick': {
      const [tx, ty] = pickOne(mapInfo().spawnTiles);
      const p = findPath(g, tx, ty);
      if (p === undefined) break;
      if (!p) { g.fadeOut = true; g.state = 'leaving'; g.path = []; break; }
      g.path = p.slice(1).map(([x, y]) => ({ gx: x + 0.5, gy: y + 0.5 }));
      g.state = 'leaving';
      break;
    }
    case 'leaving':
      if (g.path.length) { step(g, dt, mul); if (g.path.length <= 2) g.fade = Math.max(0, g.fade - dt * 1.2); }
      else g.fade = Math.max(0, g.fade - dt * 2);
      if (g.fade <= 0 && !g.path.length) remove(g);
      break;
    case 'shelterPick': {
      const m = mapInfo();
      const lobby = m.ids.has('lobby') ? 'lobby' : m.inn && roomId(m.inn[0] + 0.5, m.inn[1] + 0.5);
      const c = candidatesFor(g, lobby || 'lobby')[0];
      if (!c) { g.state = 'shelter'; break; }
      const p = findPath(g, c.tx, c.ty);
      if (p === undefined) break;
      g.target = p ? c : null;
      if (p && c.spot) G().reserved.set(c.spot.id, gid(g));
      g.path = p ? p.slice(1).map(([x, y]) => ({ gx: x + 0.5, gy: y + 0.5 })) : [];
      if (p && c.spot) g.path.push({ gx: c.spot.gx, gy: c.spot.gy });
      g.state = 'shelterWalk';
      break;
    }
    case 'shelterWalk':
      if (g.path.length) step(g, dt, mul);
      else {
        g.state = 'shelter';
        if (g.target?.spot) { g.spot = g.target.spot; g.atSpot = true; g.face = g.spot.face || 'down'; g.flip = g.spot.dir === 'left'; }
        else g.face = 'down';
      }
      break;
    case 'shelter': break;
  }
}

// ── 그리기 ───────────────────────────────────────────────────────────
function frameOf(g, t, nowMs) {
  const tt = t + g.phase;
  if (g.path.length) {
    const k = Math.floor(tt * 8) % 4;
    if (g.face === 'side') return META.anims[g.sideUp ? 'side_up_walk' : 'side_walk'][k];
    return g.face === 'up' ? ['up_walk1', 'up', 'up_walk2', 'up'][k] : ['down_walk1', 'down', 'down_walk2', 'down'][k];
  }
  const blink = nowMs > g.blinkAt;
  if (nowMs > g.blinkAt + 140) g.blinkAt = nowMs + 2500 + Math.random() * 4000;
  const pose = g.atSpot && g.spot ? g.spot.pose || 'stand' : 'stand';
  const act = g.spot?.act;
  const fun = SIP_ACT.has(act) || g.target?.room === 'cafeteria' ? META.anims.sip : META.anims.enjoy;
  if (g.state === 'shelter') return g.face === 'up' ? (pose === 'sit' ? 'up_sit' : 'up') : pose === 'sit' ? 'down_sit' : META.anims.idle[Math.floor(tt * 3) % 2];
  if (g.face === 'up') return pose === 'sit' ? 'up_sit' : 'up';
  if (pose === 'soak') return blink ? 'down_blink' : META.anims.idle[Math.floor(tt * 1.5) % 2];
  if (g.face === 'side') return blink ? 'side_blink' : 'side';
  const c = (tt * 5) % 14;
  if (pose === 'sit') return c < 6 ? fun[Math.floor(c / 1.5) % 2] : blink ? 'down_sit_blink' : 'down_sit';
  if (g.state === 'stay') {
    if (c < 8) return fun[Math.floor(c / 1.2) % 2];
    if (c > 12.5 && Math.floor(tt / 2.8) % 3 === 0) return META.anims.cheer[0];
  }
  return blink ? 'down_blink' : META.anims.idle[Math.floor(tt * 1.5) % 2];
}

function drawGuest(g, t, nowMs) {
  if (!ready) return;
  const gg = G(), ctx = gg.ctx, CS = gg.CS;
  const img = IMG[g.key];
  if (!img) return;
  const fw = META.frameW, fh = META.frameH, [fxp, fyp] = META.foot;
  const fname = frameOf(g, t, nowMs);
  const fi = FR[fname] ?? 0;
  const pose = g.atSpot && g.spot && !g.path.length ? g.spot.pose || 'stand' : 'stand';
  const seatLift = g.atSpot && g.spot ? g.spot.lift || 0 : 0;
  const lift = pose === 'sit' && !fname.includes('sit') ? -CS : 0;
  const X = Math.round(g.x), Y = Math.round(g.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = g.fade;
  if (pose !== 'soak' && pose !== 'sit') {
    ctx.fillStyle = 'rgba(30,15,10,.25)';
    ctx.fillRect(X - 5 * CS, Y - 1, 10 * CS, 2); ctx.fillRect(X - 4 * CS, Y - 2, 8 * CS, 3 + CS);
  }
  const blit = (sy, sh, oy) => {
    if (g.flip) { ctx.save(); ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(img, fi * fw, sy, fw, sh, X - (fw - fxp) * CS, oy, fw * CS, sh * CS); ctx.restore(); }
    else ctx.drawImage(img, fi * fw, sy, fw, sh, X - fxp * CS, oy, fw * CS, sh * CS);
  };
  if (pose === 'soak') {
    const cut = 22, sink = 5 * CS;
    blit(0, cut, Y - fyp * CS + sink);
    ctx.fillStyle = '#bff4f4';
    const wy = Y - fyp * CS + sink + cut * CS - 1;
    ctx.fillRect(X - 9 * CS, wy, 18 * CS, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(X - 8 * CS + (Math.floor(t * 3 + g.phase) % 3) * 5 * CS, wy, 3 * CS, 1);
  } else blit(0, fh, Y - fyp * CS - seatLift - lift);
  // 단골 배지: 머리 옆 작은 별
  if (g.regular && GLYPH.badge) {
    const top = Y - (27 - (SHORT[g.key] || 0)) * CS - seatLift - lift + (pose === 'soak' ? 5 * CS : pose === 'sit' ? CS : 0);
    ctx.drawImage(GLYPH.badge, X + 5 * CS, top - (Math.floor(t * 2) % 2) * CS, 5 * CS, 5 * CS);
  }
  ctx.restore();
}

function headPos(g) {
  const gg = G(), CS = gg.CS;
  const pose = g.atSpot && g.spot ? g.spot.pose || 'stand' : 'stand';
  const drop = pose === 'soak' ? 5 * CS : pose === 'sit' ? CS : 0;
  return gg.screenOf(g.x, g.y - (g.spot?.lift || 0) - (26 - (SHORT[g.key] || 0)) * CS + drop);
}
function pixelBox(ctx, x, y, w, h, fill, border, b) {
  ctx.fillStyle = border;
  ctx.fillRect(x + b, y, w - 2 * b, h);
  ctx.fillRect(x, y + b, w, h - 2 * b);
  ctx.fillStyle = fill;
  ctx.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
}
function tail(ctx, cx, y, u, b, fill, border) {
  const tx = Math.round(cx - 3 * u);
  ctx.fillStyle = border;
  ctx.fillRect(tx, y, 6 * u, 2 * u + b); ctx.fillRect(tx + u, y + 2 * u, 4 * u, 2 * u + b); ctx.fillRect(tx + 2 * u, y + 4 * u, 2 * u, u + b);
  ctx.fillStyle = fill;
  ctx.fillRect(tx + b, y, 6 * u - 2 * b, 2 * u); ctx.fillRect(tx + u + b, y + 2 * u, Math.max(u, 4 * u - 2 * b), 2 * u);
}
function drawSay(g, t) {
  const gg = G(), ctx = gg.ctx, dpr = gg.dpr;
  const u = Math.max(1, Math.round(dpr)), b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr), S = Math.max(1, Math.round(dpr * 1.5));
  const gl = GLYPH[g.bubble.icon];
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  ctx.textBaseline = 'top';
  const tw = Math.ceil(ctx.measureText(g.bubble.text).width);
  const iw = gl ? gl.width * S : 0, ih = gl ? gl.height * S : 0;
  const pad = Math.round(5 * dpr);
  const w = b * 2 + pad * 2 + iw + (gl ? 4 * u : 0) + tw;
  const h = b * 2 + Math.max(fs + Math.round(2 * dpr), ih) + pad;
  const hp = headPos(g);
  const x = Math.round(hp.x - w / 2), y = Math.round(hp.y - h - 6 * u);
  pixelBox(ctx, x, y, w, h, PAPER, '#6b6157', b);
  tail(ctx, hp.x, y + h - b, u, b, PAPER, '#6b6157');
  let cx = x + b + pad;
  if (gl) { ctx.imageSmoothingEnabled = false; ctx.drawImage(gl, cx, Math.round(y + (h - ih) / 2), iw, ih); cx += iw + 4 * u; }
  ctx.fillStyle = '#4a4038';
  ctx.fillText(g.bubble.text, cx, Math.round(y + (h - fs) / 2));
}
function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch === ' ' ? '' : ch; }
    else line += ch;
  }
  if (line) out.push(line);
  return out;
}
function drawCard(g) {
  const gg = G(), ctx = gg.ctx, dpr = gg.dpr;
  const u = Math.max(1, Math.round(dpr)), b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr), lh = fs + 4 * u, pad = 6 * u;
  const info = g.info, rec = store[g.key] || { visits: 0 };
  const regular = isRegular(g.key);
  const maxW = Math.min(Math.round(230 * dpr), gg.cv.width - 24 * u);
  ctx.textBaseline = 'top';
  ctx.font = `700 ${fs}px Galmuri11, sans-serif`;
  const tw = Math.ceil(ctx.measureText(info.name).width);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  const lines = [
    { text: `방문 ${rec.visits}번${regular ? ' · 단골' : ''}${g.paid ? ` · 오늘 금화 ${g.paid}` : ''}`, col: INK, icon: regular ? 'star' : null },
    { text: `좋아하는 곳: ${info.likes.slice(0, 2).map(roomLabel).join(', ')}`, col: INK }
  ];
  const desc = wrap(ctx, info.desc, maxW - 2 * (b + pad)).slice(0, 3);
  const inner = Math.max(tw + 6 * u + Math.ceil(ctx.measureText(info.label).width), ...lines.map((l) => Math.ceil(ctx.measureText(l.text).width) + (l.icon ? 9 * u : 0)), ...desc.map((d) => Math.ceil(ctx.measureText(d).width)));
  const w = Math.min(maxW, inner) + 2 * (b + pad);
  const h = 2 * b + pad + lh + 3 * u + lines.length * lh + desc.length * lh + pad;
  const hp = headPos(g);
  const x = Math.max(4 * u, Math.min(gg.cv.width - w - 4 * u, Math.round(hp.x - w / 2)));
  const y = Math.max(4 * u, Math.round(hp.y - h - 10 * u));
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + 2 * u, y + 2 * u, w, h);
  pixelBox(ctx, x, y, w, h, PAPER, INK, b);
  if (y + h < hp.y) tail(ctx, Math.max(x + 8 * u, Math.min(x + w - 8 * u, hp.x)), y + h - b, u, b, PAPER, INK);
  let cx = x + b + pad, cy = y + b + Math.round(pad / 2) + u;
  ctx.font = `700 ${fs}px Galmuri11, sans-serif`; ctx.fillStyle = INK; ctx.fillText(info.name, cx, cy);
  ctx.font = `${fs}px Galmuri11, sans-serif`; ctx.fillStyle = SUB; ctx.fillText(info.label, cx + tw + 6 * u, cy);
  cy += lh;
  ctx.fillStyle = '#d9cfbf'; ctx.fillRect(cx, cy, w - 2 * (b + pad), u);
  cy += 3 * u;
  ctx.imageSmoothingEnabled = false;
  for (const l of lines) {
    let lx = cx;
    if (l.icon && GLYPH[l.icon]) { ctx.drawImage(GLYPH[l.icon], lx, cy + u, 5 * u + u, 5 * u + u); lx += 9 * u; }
    ctx.fillStyle = l.col; ctx.fillText(l.text, lx, cy);
    cy += lh;
  }
  ctx.fillStyle = SUB;
  for (const d of desc) { ctx.fillText(d, cx, cy); cy += lh; }
}
function drawFx(nowMs) {
  const gg = G(), ctx = gg.ctx, dpr = gg.dpr;
  const fs = Math.round(13 * dpr), S = Math.max(1, Math.round(dpr * 1.5));
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (nowMs - f.t0) / 1600;
    if (k >= 1) { fx.splice(i, 1); continue; }
    const p = gg.screenOf(f.wx, f.wy);
    const y = Math.round(p.y - k * 28 * dpr);
    if (k > 0.8 && Math.floor(nowMs / 60) % 2) continue;
    ctx.font = `700 ${fs}px Galmuri11, sans-serif`;
    ctx.textBaseline = 'top';
    const gl = GLYPH.coin, iw = gl.width * S;
    const tw = Math.ceil(ctx.measureText(f.text).width);
    const x = Math.round(p.x - (iw + 3 * S + tw) / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(gl, x, y, iw, gl.height * S);
    ctx.fillStyle = INK; ctx.fillText(f.text, x + iw + 3 * S + 1, y + 1);
    ctx.fillStyle = '#f6c650'; ctx.fillText(f.text, x + iw + 3 * S, y);
  }
}

// ── 손님 오는 시간표 ───────────────────────────────────────────────────
const GUEST_TARGET = 6; // 당분간: 손님이 늘 이만큼 머물게(밤에도)
function maxActive() { return GUEST_TARGET; }
function pickType() {
  const now = Date.now();
  const keys = Object.keys(META.guests).filter((k) => !guests.some((o) => o.key === k));
  const ok = keys.filter((k) => {
    const last = store[k]?.last || 0;
    const cool = FAST ? 8000 : isRegular(k) ? 10000 : 20000;
    return now - last > cool;
  });
  const pool = ok.length ? ok : [];
  if (!pool.length) return null;
  // 단골은 두 배로 자주 온다
  const weighted = pool.flatMap((k) => (isRegular(k) ? [k, k] : [k]));
  return pickOne(weighted);
}
function schedule(nowMs, first = false) {
  // 목표 인원보다 적으면 금방 다음 손님이 온다
  const base = FAST ? rnd(3000, 6000) : guests.length < GUEST_TARGET ? rnd(3000, 6000) : rnd(10000, 22000);
  nextSpawnAt = nowMs + (first ? (FAST ? 1200 : rnd(1500, 3000)) : base);
}

function guestAt(wx, wy) {
  const CS = G().CS;
  let best = null;
  for (const g of guests) {
    if (g.fade < 0.4) continue;
    const lift = g.spot?.lift || 0;
    const half = 8 * CS, top = g.y - lift - (26 - (SHORT[g.key] || 0)) * CS;
    if (wx >= g.x - half && wx <= g.x + half && wy >= top && wy <= g.y - lift + 3 && (!best || g.y > best.y)) best = g;
  }
  return best;
}

// ── 플러그인 ─────────────────────────────────────────────────────────
let started = false;
const plugin = {
  name: 'guests',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!ready) { if (!loading) load(); return; }
    if (!started) { started = true; schedule(nowMs, true); }
    pathBudget = 2;
    dt = Math.min(dt, 0.1);
    for (const o of [...guests]) updateGuest(o, dt, nowMs);
    if (nowMs > nextSpawnAt) {
      schedule(nowMs);
      const night = isNight();
      if (!waveOn() && guests.length < maxActive()) {
        const k = pickType();
        if (k) spawn(k, nowMs);
      }
    }
    if (card && nowMs > card.until) card = null;
  },
  drawWorld() {},
  drawUI(t, nowMs) {
    if (!ready) return;
    for (const o of guests) {
      if (card?.g === o) continue;
      if (o.bubble && nowMs < o.bubble.until && o.fade > 0.5) drawSay(o, t);
    }
    drawFx(nowMs);
    if (card && guests.includes(card.g)) drawCard(card.g);
  },
  pointerdown(e, pos) {
    if (!ready || !started) return false;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return false;
    const o = guestAt(pos.world.x, pos.world.y);
    if (!o) { if (card) card = null; return false; }
    press = { g: o, x: e.clientX, y: e.clientY };
    return true;
  },
  pointermove() {},
  pointerup(e) {
    const pr = press; press = null;
    if (!pr || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 12) return;
    const nowMs = performance.now();
    card = card?.g === pr.g ? null : { g: pr.g, until: nowMs + 5000 };
  },
  onState() {}
};

function expose() {
  const g = G();
  if (!g) return;
  g.guests = {
    get list() { return guests; },
    get types() { return META ? Object.keys(META.guests) : []; },
    spawn: (type) => spawn(type || pickType() || pickOne(Object.keys(META?.guests || {})), performance.now()),
    stats: () => JSON.parse(JSON.stringify(store)),
    card: (key) => { const o = guests.find((q) => q.key === key); card = o ? { g: o, until: performance.now() + 5000 } : null; return !!o; }
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
