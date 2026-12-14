// 사무실 펫 플러그인: 강아지·고양이·햄스터·로봇청소기가 길드 방과 로비를 돌아다닌다.
// - 스프라이트: /assets/guild/px/pets/ (tools/pixel/build-pets.py 손도트, 24×22 프레임, 발 [12,21])
// - guild.js는 건드리지 않고 window.GUILD 핸들만 쓴다. 맵 좌표는 실행 중에 WORLD에서 읽는다(하드코딩 없음).
// - 바깥(yard)·광산·광산 길·현관에는 들어가지 않는다. 몬스터가 오면 도망가고, 개는 짖는다.
// - 가끔 바닥에 아이템이 생기고, 관심 있는 펫이 주우러 간다. 모은 개수는 localStorage 'guild.petItems'.
// 시험용: GUILD.pets.dropItem('bone'), ?pets=fast 이면 아이템이 몇 초마다 생긴다.

const G = () => window.GUILD;
const DIR = '/assets/guild/px/pets/';
const FAST = new URLSearchParams(location.search).get('pets') === 'fast';
const STORE_KEY = 'guild.petItems';
const MAX_ITEMS = 4;
const INK = '#2a2420', PAPER = '#f9f4e6';

const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist = (a, b) => Math.hypot(a.gx - b.gx, a.gy - b.gy);

// ── 펫 종류 ─────────────────────────────────────────────────────────
// speed = 타일/초, h = 머리 꼭대기 높이(원본 px), sw = 그림자 반폭(원본 px), likes = 줍는 아이템
const KINDS = {
  shiba:   { group: 'dog', speed: 1.9, h: 16, sw: 7, likes: ['bone', 'ball'], says: ['멍!', '왈왈!', '헥헥', '산책 가요?'] },
  corgi:   { group: 'dog', speed: 1.7, h: 15, sw: 7, likes: ['bone', 'ball'], says: ['멍멍!', '왈!', '간식?', '꼬리 살랑'] },
  tabby:   { group: 'cat', speed: 1.5, h: 14, sw: 6, likes: ['fish'], says: ['냥~', '야옹', '그르릉', '골골골'] },
  tux:     { group: 'cat', speed: 1.5, h: 14, sw: 6, likes: ['fish'], says: ['냐아', '야옹?', '그르릉', '흥'] },
  hamster: { group: 'ham', speed: 1.0, h: 8, sw: 4, likes: ['seed'], says: ['찍찍!', '오물오물', '찍?'] },
  robovac: { group: 'bot', speed: 0.9, h: 8, sw: 7, likes: [], says: ['위잉~', '삐빅', '청소 중', '먼지 발견!'] },
  // ── 2차 10종 (fav = 좋아하는 방, tap = 탭했을 때 특수 동작, curl = 몬스터가 오면 도망 대신 몸을 만다)
  golden:   { group: 'dog', speed: 2.1, h: 17, sw: 7, likes: ['bone', 'ball'], fetch: 1.9, says: ['멍!', '공 던져 줘요!', '헥헥', '가져올게요!'] },
  pug:      { group: 'dog', speed: 1.4, h: 15, sw: 6, likes: ['bone', 'ball'], snore: true, says: ['킁킁', '멍?', '푸흥', '간식…'] },
  rabbit:   { group: 'rab', speed: 1.6, h: 18, sw: 6, likes: ['seed'], says: ['깡총!', '오물오물', '…!', '당근 없나?'] },
  parrot:   { group: 'bird', speed: 1.3, h: 15, sw: 4, likes: ['seed'], perch: true, tap: 'talk', tapMs: 1600, says: ['안녕!', '커밋 완료!', '배포 배포!', '회의 시간!', '코드 리뷰!'] },
  turtle:   { group: 'rep', speed: 0.35, h: 9, sw: 7, likes: ['fish'], tap: 'hide', tapMs: 3200, curl: 'hide', calm: true, says: ['…', '느긋~', '천천히…'] },
  hedgehog: { group: 'hog', speed: 1.1, h: 8, sw: 7, likes: ['seed'], tap: 'ball', tapMs: 2400, curl: 'ball', calm: true, says: ['킁킁', '뾰족!', '부스럭'] },
  capy:     { group: 'capy', speed: 1.0, h: 14, sw: 8, likes: ['seed'], fav: 'bath', swim: true, says: ['극락…', '느긋~', '유자 최고', '뜨끈하다'] },
  duck:     { group: 'bird', speed: 1.2, h: 16, sw: 5, likes: ['seed', 'fish'], fav: 'garden', swim: true, says: ['꽥!', '꽥꽥♪', '뒤뚱뒤뚱'] },
  ferret:   { group: 'fer', speed: 2.6, h: 9, sw: 8, likes: ['ball'], tap: 'dance', tapMs: 1600, says: ['쪼르르!', '헉헉', '놀자!', '킥킥'] },
  penguin:  { group: 'bird', speed: 1.1, h: 16, sw: 5, likes: ['fish'], slide: true, tap: 'flap', tapMs: 1400, says: ['펭!', '슝~', '추워…?', '뒤뚱'] }
};
const ANY_ITEMS = ['coin', 'gift', 'star'];
// 처음 풀어놓는 펫: 이름, 종류, 어디에 사는지(방 고르는 규칙)
const ROSTER = [
  { id: 'kong', name: '콩이', kind: 'shiba', home: 'lobby' },
  { id: 'sikppang', name: '식빵', kind: 'corgi', home: 'office' },
  { id: 'nabi', name: '나비', kind: 'tabby', home: 'books' },
  { id: 'kkami', name: '까미', kind: 'tux', home: 'office' },
  { id: 'cookie', name: '쿠키', kind: 'hamster', home: 'desk' },
  { id: 'robo', name: '로보', kind: 'robovac', home: 'lobby' },
  { id: 'dubu', name: '두부', kind: 'shiba', home: 'office' },
  // home 이 방 id 면 그 방(없으면 로비). 이름은 길드원 이름과 겹치지 않게(보리 → 버터)
  { id: 'butter', name: '버터', kind: 'golden', home: 'lobby' },
  { id: 'hoppang', name: '호빵', kind: 'pug', home: 'office' },
  { id: 'somi', name: '솜이', kind: 'rabbit', home: 'garden' },
  { id: 'mango', name: '망고', kind: 'parrot', home: 'office' },
  { id: 'neurimbo', name: '느림보', kind: 'turtle', home: 'garden' },
  { id: 'bamsong', name: '밤송이', kind: 'hedgehog', home: 'office' },
  { id: 'capy', name: '카피', kind: 'capy', home: 'bath' },
  { id: 'kkwaek', name: '꽥이', kind: 'duck', home: 'garden' },
  { id: 'jjoreu', name: '쪼르', kind: 'ferret', home: 'office' },
  { id: 'peng', name: '펭', kind: 'penguin', home: 'lobby' }
];
const ITEM_NAME = { bone: '뼈다귀', ball: '공', fish: '생선', seed: '해바라기씨', coin: '동전', gift: '선물', star: '별' };

// ── 자원 ────────────────────────────────────────────────────────────
let META = null, FR = {}, ITEM_FR = {};
const IMG = {};
let ITEM_IMG = null;
const GLYPH = {}; // 이름 → 캔버스(1칸 = 1px)
let loading = false, ready = false;

const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
function glyphCanvas(rows, pal) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
async function load() {
  loading = true;
  try {
    META = await fetch(DIR + 'pets.json').then((r) => r.json());
    META.frames.forEach((n, i) => { FR[n] = i; });
    META.items.frames.forEach((n, i) => { ITEM_FR[n] = i; });
    await Promise.all([
      ...Object.keys(META.pets).map(async (k) => { IMG[k] = await loadImg(DIR + k + '.png'); }),
      loadImg(DIR + 'items.png').then((i) => { ITEM_IMG = i; })
    ]);
    const pal = META.glyphPalette;
    for (const [k, v] of Object.entries(META.glyphs)) GLYPH[k] = glyphCanvas(v.rows, pal);
    // 거품 안 아이콘용: 아이템 칸에서 실제 그림 영역만 잘라 둔다
    ready = true;
  } catch (err) {
    console.warn('펫 스프라이트를 불러오지 못했어요', err);
  }
}

// ── 저장 ────────────────────────────────────────────────────────────
function loadStore() {
  try { const v = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); if (v && typeof v === 'object') return { total: v.total | 0, pets: v.pets || {} }; } catch {}
  return { total: 0, pets: {} };
}
const store = loadStore();
const saveStore = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {} };

// ── 맵 읽기(실행 중) ────────────────────────────────────────────────
const OUTSIDE = /yard|out|mine|cave|training|spar/i;
let roomCache = null;
function rooms() {
  if (roomCache) return roomCache;
  const W = G().WORLD;
  const all = (W.rooms || []).filter((r) => !OUTSIDE.test(r.id));
  // 로비 가운데서 실내 칸만 따라 퍼져 나가며 실제로 걸어갈 수 있는 칸을 모은다(책상 뒤 막힌 칸 제외).
  // 이웃 칸끼리 findPath 길이가 2면 바로 이어진 것(벽 사이는 우회로가 나와 길이가 길다). 맵 전체 1~2ms.
  const reach = new Set();
  const hubRoom = all.find((r) => r.id === 'lobby') || all[0];
  const hubTiles = hubRoom ? (W.roomTiles?.(hubRoom.id) || []) : [];
  if (hubTiles.length) {
    const s = hubTiles[Math.floor(hubTiles.length / 2)];
    const indoorOk = (x, y) => x >= 0 && y >= 0 && x < W.gw && y < W.gh && W.walkable(x, y) && !OUTSIDE.test(W.roomOf(x + 0.5, y + 0.5)?.id || '');
    reach.add(s[0] + ',' + s[1]);
    const q = [s];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (reach.has(k) || !indoorOk(nx, ny)) continue;
        const p = W.findPath(x, y, nx, ny);
        if (p && p.length === 2) { reach.add(k); q.push([nx, ny]); }
      }
    }
  }
  const tiles = {};
  for (const r of all) tiles[r.id] = (W.roomTiles?.(r.id) || []).filter(([x, y]) => reach.has(x + ',' + y));
  const desks = (W.spots || []).filter((s) => s.kind === 'desk');
  const office = all.filter((r) => desks.some((s) => s.room === r.id) && tiles[r.id].length);
  const lobby = all.find((r) => r.id === 'lobby') || [...all].sort((a, b) => tiles[b.id].length - tiles[a.id].length)[0];
  const books = all.find((r) => /book|libr|서점|도서|책/i.test(r.id + ' ' + (r.name || '')));
  roomCache = { reach, all, tiles, desks, office, lobby, books };
  return roomCache;
}
const indoorId = (gx, gy) => { const r = G().WORLD.roomOf(gx, gy); return r && !OUTSIDE.test(r.id) ? r.id : null; };
// 실내 타일인지(방 사이 1칸 통로는 roomOf가 없을 수 있어 길로만 허용)
function okTile(x, y) { return rooms().reach.has(x + ',' + y) && !!indoorId(x + 0.5, y + 0.5); }
function pathOk(p) {
  if (!p) return false;
  const W = G().WORLD;
  for (const [x, y] of p) { const r = W.roomOf(x + 0.5, y + 0.5); if (r && OUTSIDE.test(r.id)) return false; }
  return true;
}

// 길찾기 예산: 한 프레임에 A*는 최대 2번
let pathBudget = 2;
function findPath(pet, tx, ty) {
  if (pathBudget <= 0) return undefined; // 다음 프레임에 다시
  pathBudget--;
  const W = G().WORLD;
  const sx = Math.floor(pet.gx), sy = Math.floor(pet.gy);
  if (sx === tx && sy === ty) return [];
  const p = W.findPath(sx, sy, tx, ty);
  if (!pathOk(p) || p.length > 60) return null;
  return p.slice(1);
}

// ── 펫 ──────────────────────────────────────────────────────────────
const pets = [];
const items = [];
const fx = [];     // 하트·반짝이·+1 같은 월드 좌표 효과
let nextItemAt = 0, nextChatAt = 0;

function syncXY(o) { const [x, y] = G().WORLD.toScreen(o.gx, o.gy); o.x = x; o.y = y; }

function homeTiles(def) {
  const R = rooms();
  const pickRoom = () => {
    if (def.home === 'lobby' && R.lobby) return [R.lobby.id];
    if (def.home === 'books' && R.books) return [R.books.id];
    if (def.home === 'books' && R.lobby) return [R.lobby.id];
    if ((def.home === 'office' || def.home === 'desk') && R.office.length) return R.office.map((r) => r.id);
    if (R.tiles[def.home]?.length) return [def.home];          // 방 id 로 지정(온천·정원 등)
    if (R.lobby) return [R.lobby.id];
    return R.all.map((r) => r.id);
  };
  return pickRoom();
}

function makePet(def, usedRooms) {
  const R = rooms();
  let homeIds = homeTiles(def);
  // 사무실 펫은 서로 다른 길드 방으로 나눠 보낸다
  if (homeIds.length > 1) { const free = homeIds.filter((id) => !usedRooms.has(id)); if (free.length) homeIds = [pickOne(free)]; else homeIds = [pickOne(homeIds)]; }
  const home = homeIds[0];
  let tile = null, desk = null;
  if (def.home === 'desk') {
    desk = pickOne(R.desks.filter((s) => s.room === home)) || pickOne(R.desks);
    if (desk) tile = nearTile(desk.tx, desk.ty, 2);
  }
  if (!tile) tile = pickOne(R.tiles[home] || []) || pickOne(R.tiles[R.lobby?.id] || []);
  if (!tile) return null;
  usedRooms.add(home);
  const k = KINDS[def.kind];
  const pet = {
    ...def, k, home, desk, gx: tile[0] + 0.5, gy: tile[1] + 0.5, x: 0, y: 0,
    path: [], state: 'idle', until: performance.now() + rnd(1000, 4000), face: Math.random() < 0.5 ? 'side' : 'down', sideUp: false,
    flip: Math.random() < 0.5, phase: Math.random() * 10, blinkAt: 0, lift: 0, hop: 0,
    excl: 0, bubble: null, card: 0, follow: null, fetch: null, flee: false, bark: 0, ride: null, rider: null,
    atSpot: false, spot: null, monCheck: 0, repathAt: 0,
    draw(t, nowMs) { drawPet(this, t, nowMs); }
  };
  syncXY(pet);
  return pet;
}

// (tx,ty) 근처 실내 빈 칸
function nearTile(tx, ty, r = 1, avoid) {
  const out = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (!dx && !dy) continue;
    const x = tx + dx, y = ty + dy;
    if (!okTile(x, y)) continue;
    if (avoid && pets.some((p) => p !== avoid && Math.floor(p.gx) === x && Math.floor(p.gy) === y)) continue;
    out.push([x, y]);
  }
  out.sort((a, b) => Math.hypot(a[0] - tx, a[1] - ty) - Math.hypot(b[0] - tx, b[1] - ty));
  return out.length ? out[Math.min(out.length - 1, Math.floor(Math.random() * Math.min(3, out.length)))] : null;
}

function spawnPets() {
  const used = new Set();
  for (const def of ROSTER) {
    const p = makePet(def, used);
    if (p) { pets.push(p); G().ACTORS.add(p); }
  }
}

// 상태 바꾸기
function setState(p, st, ms, nowMs) { p.state = st; p.until = nowMs + ms; if (st !== 'sleep') { p.atSpot = false; p.spot = null; p.lift = 0; } }
function goTo(p, tx, ty, nowMs, then = 'idle') {
  const path = findPath(p, tx, ty);
  if (path === undefined) return undefined;
  if (!path) return false;
  p.path = path; p.state = 'walk'; p.after = then; p.atSpot = false; p.spot = null; p.lift = 0;
  moveStyle(p);
  return true;
}
// 먼 길: 앵무새는 날아가고 펭귄은 배로 미끄러진다
function moveStyle(p) {
  p.flying = !!p.k.perch && p.path.length > 3;
  p.sliding = !!p.k.slide && p.path.length > 6;
  if (p.sliding && Math.random() < 0.5) p.bubble = { text: '슝~', until: performance.now() + 1200 };
}

// ── 종마다 좋아하는 곳 ─────────────────────────────────────────────
// 물에 들어갈 자리: 온천 반신욕 자리(soak) + 연못·수영장 옆 칸
function waterSpots() {
  const R = rooms();
  if (!R.water) {
    const W = G().WORLD;
    const soak = (W.spots || []).filter((s) => (s.pose === 'soak' || s.kind === 'soak') && indoorId(s.gx, s.gy));
    const ponds = (W.statics || []).filter((s) => /pond|pool|연못/i.test(s.img || s.id || '') && s.fp && indoorId((s.fp[0] + s.fp[1]) / 2, (s.fp[2] + s.fp[3]) / 2))
      .map((s) => { const cx = Math.floor((s.fp[0] + s.fp[1]) / 2), cy = Math.floor((s.fp[2] + s.fp[3]) / 2); return { id: 'pond:' + s.id, gx: cx + 0.5, gy: cy + 0.5, tx: cx, ty: cy, pond: true, room: indoorId(cx + 0.5, cy + 0.5) }; });
    R.water = [...ponds, ...soak];
  }
  return R.water;
}
function spotTaken(s, self) {
  const g = G();
  return g.reserved.has(s.id) || [...g.members.values()].some((m) => m.spot?.id === s.id) || pets.some((q) => q !== self && (q.spot?.id === s.id || q.swimTarget === s));
}
function favAction(p, nowMs, roll) {
  const R = rooms();
  if (p.k.swim && roll < 0.55) {
    const list = waterSpots().filter((s) => !spotTaken(s, p) && (p.kind !== 'capy' || s.room === p.k.fav || !R.tiles[p.k.fav]));
    const s = pickOne(list.filter((q) => q.room === p.k.fav).concat(list.filter((q) => q.pond))) || pickOne(list);
    if (s) { const r = goTo(p, s.tx, s.ty, nowMs, 'swim'); if (r) { p.swimTarget = s; return true; } if (r === undefined) return true; }
  }
  const list = R.tiles[p.k.fav];
  if (list?.length && indoorId(p.gx, p.gy) !== p.k.fav) {
    const t = pickOne(list);
    if (t && goTo(p, t[0], t[1], nowMs) !== false) return true;
  }
  return false;
}
// 앵무새가 앉을 가구: 실내 정적 소품 중 적당한 높이, 옆에 걸어갈 칸이 있는 것
function perches() {
  const R = rooms();
  if (R.perches) return R.perches;
  const W = G().WORLD, CS = G().CS;
  R.perches = [];
  for (const s of W.statics || []) {
    if (!s.fp || /wall|cliff|rock|floor|rug|carpet|mat|door|stair|water|pond|pool|tree|bush|grass|fence|gate|tile/i.test(s.img || s.id || '')) continue;
    if (s.h < 20 * CS / 2 || s.h > 110 * CS / 2 || s.w > 96 * CS / 2) continue;
    const [x0, x1, y0, y1] = s.fp;
    if (!indoorId((x0 + x1) / 2, (y0 + y1) / 2)) continue;
    let tile = null;
    for (let y = Math.floor(y0) - 1; y <= Math.ceil(y1) && !tile; y++) for (let x = Math.floor(x0) - 1; x <= Math.ceil(x1) && !tile; x++) {
      if ((x === Math.floor(x0) - 1 || x === Math.ceil(x1) || y === Math.floor(y0) - 1 || y === Math.ceil(y1)) && okTile(x, y)) tile = [x, y];
    }
    if (tile) R.perches.push({ s, tile });
  }
  return R.perches;
}
function perchAction(p, nowMs) {
  const list = perches().filter((q) => !pets.some((o) => o !== p && o.perchOn === q) && Math.hypot(q.tile[0] - p.gx, q.tile[1] - p.gy) < 14);
  const c = pickOne(list);
  if (!c) return false;
  const r = goTo(p, c.tile[0], c.tile[1], nowMs, 'perch');
  if (r) { p.perchOn = c; return true; }
  return r === undefined;
}
// 올라앉기/내려오기 0.6초 포물선
function startHop(p, toX, toY, nowMs) { p.air = { fx: p.x, fy: p.y, tx: toX, ty: toY, t0: nowMs, dur: 600 }; }
function talk(p, nowMs) {
  const pool = ['note', 'dots', 'heart_s', 'q', 'note'];
  p.talk = { g: [pickOne(pool), pickOne(pool)], until: nowMs + 1700 };
}

// ── 결정(몇 초에 한 번) ─────────────────────────────────────────────
function decide(p, nowMs) {
  const g = G();
  const R = rooms();
  const roll = Math.random();
  // 로봇청소기: 계속 청소, 가끔 충전(잠)
  if (p.kind === 'robovac') {
    if (roll < 0.15 && !p.rider) { setState(p, 'sleep', rnd(8000, 16000), nowMs); return; }
    const t = pickOne(R.tiles[pickOne([p.home, p.home, ...R.office.map((r) => r.id)])] || []);
    if (t && goTo(p, t[0], t[1], nowMs) !== undefined) return;
    setState(p, 'idle', 1500, nowMs); return;
  }
  // 햄스터: 책상 근처만 조금씩, 자주 오물오물
  if (p.kind === 'hamster') {
    if (roll < 0.3) { setState(p, 'sit', rnd(3000, 6000), nowMs); return; }
    if (roll < 0.45) { setState(p, 'sleep', rnd(8000, 16000), nowMs); return; }
    const base = p.desk ? [p.desk.tx, p.desk.ty] : [Math.floor(p.gx), Math.floor(p.gy)];
    const t = nearTile(base[0], base[1], 2, p);
    if (t && goTo(p, t[0], t[1], nowMs) !== undefined) return;
    setState(p, 'idle', 1500, nowMs); return;
  }
  // 좋아하는 곳: 카피바라는 온천 물속, 오리는 정원(연못·물), 앵무새는 가구 위
  if (p.k.fav && roll < 0.5 && favAction(p, nowMs, Math.random())) return;
  if (p.k.perch && roll < 0.45 && perchAction(p, nowMs)) return;
  if (p.kind === 'turtle' && roll < 0.5) { setState(p, 'sit', rnd(5000, 12000), nowMs); return; }
  const members = [...g.members.values()].filter((m) => m.fade >= 1 && !m.leaving && indoorId(m.gx, m.gy));
  // 걷는 길드원 따라가기(느린 거북이는 빼고)
  if (roll < 0.18 && p.k.speed >= 1) {
    const walker = members.filter((m) => m.path?.length && dist(m, p) < 6).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (walker) { p.follow = { id: walker.id, until: nowMs + rnd(7000, 12000) }; p.state = 'follow'; p.repathAt = 0; return; }
  }
  // 일하는 길드원 옆에 앉기
  if (roll < 0.42) {
    const worker = members.filter((m) => m.status === 'working' && m.atSpot && dist(m, p) < 10).sort(() => Math.random() - 0.5)[0];
    if (worker) {
      const t = nearTile(Math.floor(worker.gx), Math.floor(worker.gy), 1, p);
      if (t) { const r = goTo(p, t[0], t[1], nowMs, 'sitBy'); if (r !== false) { p.sitBy = worker.id; return; } }
    }
  }
  // 고양이: 가끔 빈 책상 자리에서 낮잠, 가끔 로봇청소기 타기
  if (p.k.group === 'cat') {
    if (roll < 0.55) {
      const vac = pets.find((q) => q.kind === 'robovac' && !q.rider && q.state !== 'sleep' && dist(q, p) < 8);
      if (vac) { vac.state = 'wait'; vac.path = []; vac.until = nowMs + 9000; p.rideTarget = vac; const r = goTo(p, Math.floor(vac.gx), Math.floor(vac.gy), nowMs, 'mount'); if (r) return; vac.state = 'idle'; p.rideTarget = null; }
    }
    if (roll < 0.7) {
      const taken = new Set([...g.reserved.keys(), ...members.map((m) => m.spot?.id)]);
      const free = R.desks.filter((s) => !taken.has(s.id) && indoorId(s.gx, s.gy) && Math.hypot(s.gx - p.gx, s.gy - p.gy) < 9 && !pets.some((q) => q.spot?.id === s.id || q.deskTarget === s));
      const s = pickOne(free);
      if (s) { const r = goTo(p, s.tx, s.ty, nowMs, 'deskNap'); if (r) { p.deskTarget = s; return; } }
    }
  }
  // 낮잠·앉아서 쉬기(나머지는 돌아다니기)
  const r2 = Math.random();
  if (r2 < 0.22) {
    setState(p, 'sleep', rnd(10000, 22000), nowMs);
    if (p.k.snore) { p.snoreAt = nowMs + rnd(1500, 3000); }
    return;
  }
  if (r2 < 0.34) { setState(p, 'sit', rnd(4000, 9000), nowMs); return; }
  // 돌아다니기: 대개 자기 방, 가끔 다른 실내 방
  const rid = Math.random() < 0.75 ? p.home : pickOne(R.all).id;
  const list = R.tiles[rid] || [];
  let t = null;
  for (let i = 0; i < 6 && !t; i++) { const c = pickOne(list); if (c && Math.hypot(c[0] - p.gx, c[1] - p.gy) < 12) t = c; }
  if (t && goTo(p, t[0], t[1], nowMs) !== undefined) return;
  setState(p, 'idle', rnd(1500, 3000), nowMs);
}

// ── 몬스터 피하기 ───────────────────────────────────────────────────
function nearestMonster(p) {
  const list = G().play?.monsters;
  if (!list?.length) return null;
  let best = null, bd = 1e9;
  for (const m of list) {
    if (m.state === 'dead' || m.fade === 0) continue;
    const d = Math.hypot(m.gx - p.gx, m.gy - p.gy);
    if (d < bd) { bd = d; best = m; }
  }
  return best ? { m: best, d: bd } : null;
}
function fleeFrom(p, mon, nowMs) {
  // 몬스터 반대쪽, 6~10칸 떨어진 실내 칸으로. 길이 몬스터 옆(1.5칸)을 지나가면 버린다.
  const R = rooms();
  const ax = p.gx - mon.gx, ay = p.gy - mon.gy;
  const cands = [];
  for (const k of R.reach) {
    const [x, y] = k.split(',').map(Number);
    if (!indoorId(x + 0.5, y + 0.5)) continue;
    const dx = x + 0.5 - p.gx, dy = y + 0.5 - p.gy;
    const d = Math.hypot(dx, dy);
    if (d < 3 || d > 10 || dx * ax + dy * ay <= 0) continue;
    cands.push([x, y, Math.hypot(x + 0.5 - mon.gx, y + 0.5 - mon.gy) + Math.random()]);
  }
  cands.sort((a, b) => b[2] - a[2]);
  for (const c of cands.slice(0, 2)) {
    const path = findPath(p, c[0], c[1]);
    if (path === undefined) return false;
    if (!path || path.some(([x, y]) => Math.hypot(x + 0.5 - mon.gx, y + 0.5 - mon.gy) < 1.5)) continue;
    p.path = path; p.state = 'walk'; p.after = null; p.atSpot = false; p.spot = null; p.lift = 0;
    p.flee = true;
    return true;
  }
  return false;
}

// ── 아이템 ──────────────────────────────────────────────────────────
function interested(p, kind) {
  if (ANY_ITEMS.includes(kind)) return true;
  return p.k.likes.includes(kind);
}
function freeTile() {
  const R = rooms();
  const ids = [...R.office.map((r) => r.id), R.lobby?.id, R.lobby?.id].filter(Boolean);
  for (let i = 0; i < 10; i++) {
    const t = pickOne(R.tiles[pickOne(ids)] || []);
    if (t && !items.some((it) => Math.floor(it.gx) === t[0] && Math.floor(it.gy) === t[1])) return t;
  }
  return null;
}
function makeItem(kind, tile, nowMs) {
  const it = {
    item: true, kind, gx: tile[0] + 0.5, gy: tile[1] + 0.5, x: 0, y: 0, z: 18, vz: 0, born: nowMs, claimed: null, toss: null,
    draw(t, n) { drawItem(this, t, n); }
  };
  syncXY(it);
  items.push(it); G().ACTORS.add(it);
  for (let i = 0; i < 6; i++) fx.push({ g: 'spark_s', x: it.x + rnd(-10, 10), y: it.y - rnd(4, 20), vy: -rnd(4, 12), life: rnd(0.5, 0.9) });
  return it;
}
function dropItem(kind, gx, gy) {
  if (!ready) return null;
  const kinds = META.items.frames;
  if (!kinds.includes(kind)) kind = pickOne(kinds);
  const tile = gx != null && gy != null ? [Math.floor(gx), Math.floor(gy)] : freeTile();
  if (!tile) return null;
  return makeItem(kind, tile, performance.now());
}
function removeItem(it) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); G().ACTORS.delete(it); }

// 주인 없는 아이템마다 관심 있는 가장 가까운 펫을 보낸다
function assignItems(nowMs) {
  for (const it of items) {
    if (it.claimed || it.z > 0 || it.toss || nowMs < (it.badUntil || 0)) continue;
    // 자는 펫도 가까우면(5칸) 깬다. 책상 위에서 자는 고양이·충전 중 청소기는 그대로.
    const cand = pets.filter((p) => interested(p, it.kind) && !p.fetch && !p.ride && !p.rider && !p.flee && !p.rideTarget && p.state !== 'mount' && p.state !== 'wait'
      && !['swim', 'perch', 'land'].includes(p.state) && !(p.pause && nowMs < p.pause)
      && (p.state !== 'sleep' || (!p.spot && p.kind !== 'robovac' && dist(p, it) < 5)) && dist(p, it) < 14 * (p.k.fetch || 1))
      .sort((a, b) => dist(a, it) / (a.k.fetch || 1) - dist(b, it) / (b.k.fetch || 1));   // 골든 리트리버는 멀리서도 먼저 달려온다
    const p = cand[0];
    if (!p) continue;
    const r = goTo(p, Math.floor(it.gx), Math.floor(it.gy), nowMs, 'pickup');
    if (r === undefined) return; // 예산 다 씀
    if (!r) { it.badUntil = nowMs + 4000; continue; }
    it.claimed = p; p.fetch = it; p.follow = null;
    p.excl = nowMs + 900;
    p.pause = nowMs + 450; // 알아차리고 잠깐 멈칫
  }
}
function pickup(p, it, nowMs) {
  removeItem(it);
  p.fetch = null;
  const rec = store.pets[p.id] || (store.pets[p.id] = {});
  rec[it.kind] = (rec[it.kind] || 0) + 1;
  store.total++;
  saveStore();
  happy(p, nowMs, 1400);
  fx.push({ g: 'item', kind: it.kind, x: p.x, y: p.y - p.k.h * G().CS - 6, vy: -16, life: 1.3, plus: true });
  if (it.kind === 'gift') confetti(p);
  if (it.kind === 'coin' || it.kind === 'star') for (let i = 0; i < 6; i++) fx.push({ g: 'spark_s', x: p.x + rnd(-14, 14), y: p.y - rnd(6, 30), vy: -rnd(6, 16), life: rnd(0.5, 1) });
}
function confetti(p) {
  const cols = ['#d6453c', '#f6c650', '#5fa8e8', '#7fe08a', '#ff6f8e', '#ffffff'];
  const CS = G().CS;
  for (let i = 0; i < 26; i++) {
    G().spawn({ x: p.x, y: p.y - p.k.h * CS * 0.6, vx: rnd(-70, 70), vy: rnd(-120, -50), g: 260, life: rnd(0.7, 1.2), max: 1.2, c: pickOne(cols), s: CS });
  }
}
// 탭한 아이템을 가장 가까운 펫 쪽으로 던지기
function tossItem(it, nowMs) {
  const cand = pets.filter((p) => !p.ride && p.state !== 'mount' && !['swim', 'perch', 'land'].includes(p.state)).sort((a, b) => {
    const ia = interested(a, it.kind) ? 0 : 1, ib = interested(b, it.kind) ? 0 : 1;
    return ia - ib || dist(a, it) - dist(b, it);
  });
  const p = cand[0];
  if (!p) return;
  const t = nearTile(Math.floor(p.gx), Math.floor(p.gy), 1) || [Math.floor(p.gx), Math.floor(p.gy)];
  if (it.claimed) { it.claimed.fetch = null; if (it.claimed.state === 'walk') it.claimed.path = []; it.claimed = null; }
  it.toss = { fx: it.gx, fy: it.gy, tx: t[0] + 0.5, ty: t[1] + 0.5, t0: nowMs, dur: 650, for: p };
  if (p.state === 'sleep') setState(p, 'idle', 400, nowMs);
}

// ── 반응 ────────────────────────────────────────────────────────────
function happy(p, nowMs, ms = 1600) {
  if (p.ride) return;
  p.happyUntil = nowMs + ms;
  const CS = G().CS;
  for (let i = 0; i < 4; i++) fx.push({ g: i === 0 ? 'heart' : 'heart_s', x: p.x + rnd(-8, 8), y: p.y - p.k.h * CS - rnd(0, 6), vy: -rnd(14, 26), life: rnd(0.8, 1.3), wob: Math.random() * 6 });
}
function tapPet(p, nowMs) {
  if (p.state === 'sleep') { p.state = 'idle'; p.until = nowMs + 2500; p.atSpot = false; p.spot = null; p.lift = 0; }
  if (p.state === 'walk' && !p.fetch && !p.flee) { p.path = []; p.state = 'idle'; p.until = nowMs + 2500; p.flying = p.sliding = false; }
  const sp = p.k.tap;
  // 거북이·고슴도치는 부끄러워 숨는다(하트 없음), 나머지는 하트 + 종마다 다른 동작
  if (!p.k.calm) happy(p, nowMs);
  if (sp && !['swim', 'perch', 'land'].includes(p.state) && !p.flying) {
    p.special = { anim: sp, until: nowMs + (p.k.tapMs || 1500) };
    if (sp !== 'talk') { p.pause = p.special.until; p.happyUntil = 0; }
    if (sp === 'dance') p.happyUntil = 0;
  }
  if (p.kind === 'parrot') talk(p, nowMs);
  p.card = nowMs + 3800;
  p.bubble = null;
}

// ── 갱신 ────────────────────────────────────────────────────────────
function updatePet(p, dt, nowMs) {
  const g = G();
  // 타고 있는 고양이는 청소기를 따라간다
  if (p.ride) {
    const v = p.ride;
    p.gx = v.gx + 0.01; p.gy = v.gy + 0.01; p.x = v.x; p.y = v.y; p.flip = v.flip;
    if (nowMs > p.until || v.state === 'sleep' || !pets.includes(v)) dismount(p, nowMs);
    return;
  }
  // 몬스터 확인(0.4초마다)
  if (nowMs > p.monCheck) {
    p.monCheck = nowMs + 400;
    const nm = nearestMonster(p);
    if (nm && p.k.group === 'dog' && nm.d < 6 && nowMs > p.bark) {
      p.bark = nowMs + 3500;
      p.bubble = { text: pickOne(['멍멍!', '왈왈왈!', '으르릉…']), until: nowMs + 1400 };
      p.flip = nm.m.gx - nm.m.gy < p.gx - p.gy;
    }
    if (nm && nm.d < 4 && !p.flee && !['swim', 'perch', 'land'].includes(p.state)) {
      if (p.fetch) { p.fetch.claimed = null; p.fetch = null; }
      p.follow = null;
      if (p.rider) dismount(p.rider, nowMs);
      if (p.k.curl) { // 거북이는 등껍질 속, 고슴도치는 밤송이처럼 동그랗게
        p.path = []; p.state = 'idle'; p.until = nowMs + 3500;
        p.special = { anim: p.k.curl, until: nowMs + 3000 }; p.pause = p.special.until;
      } else fleeFrom(p, nm.m, nowMs);
    }
  }
  // 앵무새: 가끔 도트 말풍선으로 수다
  if (p.kind === 'parrot' && nowMs > (p.talkAt || 0)) {
    p.talkAt = nowMs + rnd(7000, 16000);
    if (p.state !== 'sleep' && Math.random() < 0.7) talk(p, nowMs);
  }
  // 퍼그: 자면서 드르렁
  if (p.k.snore && p.state === 'sleep' && nowMs > (p.snoreAt || 0)) {
    p.snoreAt = nowMs + rnd(5000, 9000);
    p.bubble = { text: pickOne(['드르렁~', '쿨…쿨…', '드르렁 푸우']), until: nowMs + 1800 };
  }
  // 가구 위로 올라앉기/내려오기
  if (p.air) {
    const k = Math.min(1, (nowMs - p.air.t0) / p.air.dur);
    p.x = p.air.fx + (p.air.tx - p.air.fx) * k;
    p.y = p.air.fy + (p.air.ty - p.air.fy) * k - Math.sin(k * Math.PI) * 10 * G().CS;
    if (k < 1) return;
    p.air = null;
    if (p.state === 'land') { p.perchOn = null; syncXY(p); setState(p, 'idle', rnd(1500, 3000), nowMs); return; }
  }
  if (p.state === 'perch') {
    if (nowMs > p.until) { // 내려온다
      const [x, y] = g.WORLD.toScreen(p.gx, p.gy);
      p.state = 'land'; startHop(p, x, y, nowMs);
    }
    return;
  }
  if (p.state === 'land') return;
  if (p.pause && nowMs < p.pause) return;
  if (p.state === 'follow') {
    const m = g.members.get(p.follow?.id);
    if (!m || nowMs > p.follow.until || m.leaving || !indoorId(m.gx, m.gy)) { p.follow = null; setState(p, 'idle', rnd(1500, 3000), nowMs); }
    else if (nowMs > p.repathAt) {
      p.repathAt = nowMs + 1300;
      if (dist(m, p) > 1.6) {
        const t = nearTile(Math.floor(m.gx), Math.floor(m.gy), 1, p);
        if (t) { const path = findPath(p, t[0], t[1]); if (path) p.path = path; }
      }
    }
    if (p.path.length) step(p, dt, nowMs, 1.15);
    return;
  }
  if (p.state === 'walk') {
    if (p.fetch && !items.includes(p.fetch)) { p.fetch = null; p.path = []; }
    if (p.path.length) { step(p, dt, nowMs, (p.flee ? 1.7 : p.fetch ? 1.4 * (p.k.fetch || 1) : 1) * (p.flying ? 1.8 : p.sliding ? 1.9 : 1)); return; }
    arrive(p, nowMs);
    return;
  }
  if ((p.state === 'sleep' || p.state === 'swim') && p.spot) {
    // 책상·반신욕 자리에서 쉬다가 길드원이 오면 비킨다
    const taken = g.reserved.has(p.spot.id) || [...g.members.values()].some((m) => m.spot?.id === p.spot.id);
    if (taken) {
      const t = nearTile(p.spot.tx, p.spot.ty, 1, p);
      p.atSpot = false; p.spot = null; p.lift = 0;
      if (t) goTo(p, t[0], t[1], nowMs); else setState(p, 'idle', 1500, nowMs);
      p.bubble = { text: p.k.group === 'cat' ? '냥!' : pickOne(p.k.says), until: nowMs + 1200 };
      return;
    }
  }
  if (p.state === 'wait' && nowMs > p.until) { p.state = 'idle'; p.until = nowMs + 500; }
  if (p.state !== 'walk' && p.state !== 'wait' && nowMs > p.until) decide(p, nowMs);
}
function step(p, dt, nowMs, mul) {
  const st = p.path[0];
  const tx = st[0] + 0.5, ty = st[1] + 0.5;
  const dx = tx - p.gx, dy = ty - p.gy;
  const d = Math.hypot(dx, dy);
  const sp = p.k.speed * mul * dt;
  const sxd = dx - dy, syd = dx + dy;
  if (Math.abs(sxd) > 0.01) p.flip = sxd < 0;
  if (Math.abs(sxd) * 32 > Math.abs(syd) * 16 * 0.5) p.face = 'side';
  else if (Math.abs(syd) > 0.01) p.face = syd < 0 ? 'up' : 'down';
  if (d <= sp) { p.gx = tx; p.gy = ty; p.path.shift(); }
  else { p.gx += (dx / d) * sp; p.gy += (dy / d) * sp; }
  syncXY(p);
  // 청소기를 탄 고양이
  if (p.rider) { p.rider.gx = p.gx + 0.01; p.rider.gy = p.gy + 0.01; }
}
function arrive(p, nowMs) {
  const after = p.after; p.after = null;
  p.flee = false; p.flying = false; p.sliding = false;
  if (after === 'swim' && p.swimTarget) {
    const s = p.swimTarget; p.swimTarget = null;
    if (!spotTaken(s, p)) {
      setState(p, 'swim', rnd(16000, 32000), nowMs);
      p.atSpot = true; p.spot = s; p.lift = s.lift || 0; p.gx = s.gx; p.gy = s.gy; syncXY(p);
      p.bubble = { text: p.kind === 'capy' ? pickOne(['극락…', '뜨끈~', '유자 동동']) : pickOne(['꽥꽥♪', '첨벙!']), until: nowMs + 1800 };
      return;
    }
  }
  if (after === 'perch' && p.perchOn) {
    const { s } = p.perchOn;
    const CS = G().CS;
    p.state = 'perch'; p.until = nowMs + rnd(12000, 26000);
    p.atSpot = true; p.spot = { id: 'perch:' + s.id, after: s.id };
    p.flip = s.x + s.w / 2 < p.x;
    startHop(p, Math.round(s.x + s.w / 2), Math.round(s.y + Math.min(s.h * 0.45, s.w * 0.25) + 2 * CS), nowMs);
    return;
  }
  if (after === 'pickup' && p.fetch) {
    const it = p.fetch;
    if (items.includes(it) && dist(p, it) < 0.9) { pickup(p, it, nowMs); setState(p, 'idle', 1500, nowMs); return; }
    if (items.includes(it)) it.claimed = null;
    p.fetch = null;
  }
  if (after === 'sitBy') {
    const m = G().members.get(p.sitBy);
    if (m) { p.flip = m.gx - m.gy < p.gx - p.gy; p.face = 'side'; }
    setState(p, 'sit', rnd(8000, 18000), nowMs); return;
  }
  if (after === 'deskNap' && p.deskTarget) {
    const s = p.deskTarget; p.deskTarget = null;
    const taken = G().reserved.has(s.id) || [...G().members.values()].some((m) => m.spot?.id === s.id);
    if (!taken) { setState(p, 'sleep', rnd(15000, 30000), nowMs); p.atSpot = true; p.spot = s; p.lift = s.lift || 0; p.gx = s.gx; p.gy = s.gy; syncXY(p); return; }
  }
  if (after === 'mount' && p.rideTarget) {
    const v = p.rideTarget; p.rideTarget = null;
    if (!v.rider && dist(v, p) < 1.2 && pets.includes(v)) { mount(p, v, nowMs); return; }
    if (v.state === 'wait') v.state = 'idle';
  }
  setState(p, 'idle', rnd(1500, 4000), nowMs);
}
function mount(cat, vac, nowMs) {
  cat.ride = vac; vac.rider = cat;
  cat.state = 'ride'; cat.until = nowMs + rnd(14000, 24000);
  vac.state = 'idle'; vac.until = nowMs + 300;
  G().ACTORS.delete(cat); // 청소기가 함께 그린다
  cat.bubble = { text: pickOne(['출발!', '냥~♪', '부릉부릉']), until: nowMs + 1600 };
}
function dismount(cat, nowMs) {
  const v = cat.ride;
  cat.ride = null; if (v) v.rider = null;
  const t = nearTile(Math.floor(cat.gx), Math.floor(cat.gy), 1, cat);
  if (t) { cat.gx = t[0] + 0.5; cat.gy = t[1] + 0.5; }
  syncXY(cat);
  cat.hop = nowMs;
  G().ACTORS.add(cat);
  setState(cat, 'idle', rnd(2000, 4000), nowMs);
}

function updateItems(dt, nowMs) {
  for (const it of items) {
    if (it.toss) {
      const k = Math.min(1, (nowMs - it.toss.t0) / it.toss.dur);
      it.gx = it.toss.fx + (it.toss.tx - it.toss.fx) * k;
      it.gy = it.toss.fy + (it.toss.ty - it.toss.fy) * k;
      it.z = Math.sin(k * Math.PI) * 26;
      syncXY(it);
      if (k >= 1) {
        const p = it.toss.for; it.toss = null; it.z = 0;
        if (p && pets.includes(p) && !p.ride) {
          const r = goTo(p, Math.floor(it.gx), Math.floor(it.gy), nowMs, 'pickup');
          if (r) { it.claimed = p; p.fetch = it; p.excl = nowMs + 900; p.follow = null; }
          else if (r === false && dist(p, it) < 1.2) pickup(p, it, nowMs);
        }
      }
      continue;
    }
    if (it.z > 0 || it.vz) { // 떨어져 통통
      it.vz -= 420 * dt; it.z += it.vz * dt;
      if (it.z <= 0) { it.z = 0; it.vz = Math.abs(it.vz) > 60 ? -it.vz * 0.35 : 0; }
    }
  }
}

function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    if (f.life <= 0) { fx.splice(i, 1); continue; }
    f.y += f.vy * dt;
  }
}

// ── 그리기 ──────────────────────────────────────────────────────────
function frameOf(p, t, nowMs) {
  const A = META.anims;
  const SA = META.pets[p.kind]?.anims || {};   // 종마다 특수 동작(pets.json)
  const tt = t + p.phase;
  const loop = (arr, r) => arr[Math.floor(tt * r) % arr.length];
  if (p.special && nowMs < p.special.until) {
    const s = p.special;
    if (s.anim === 'hide' && s.until - nowMs < 1300 && SA.peek) return loop(SA.peek, 2);   // 숨었다가 빼꼼
    if (SA[s.anim]) return loop(SA[s.anim], s.anim === 'ball' ? 6 : 7);
  }
  if (p.air && SA.fly) return loop(SA.fly, 9);
  if (p.state === 'swim' && SA.swim) return loop(SA.swim, 1.6);
  if (p.talk && nowMs < p.talk.until && SA.talk && p.state !== 'sleep') return loop(SA.talk, 5);
  if (nowMs < (p.happyUntil || 0)) return 'happy';
  if (p.state === 'sleep') return A.sleep[Math.floor(tt * 0.9) % 2];
  const moving = (p.state === 'walk' || p.state === 'follow') && p.path.length && !(p.pause && nowMs < p.pause);
  const rate = p.kind === 'hamster' ? 10 : p.kind === 'robovac' ? 6 : 8 * (p.flee ? 1.4 : 1);
  if (moving) {
    if (p.flying && SA.fly) return loop(SA.fly, 9);
    if (p.sliding && SA.slide) return loop(SA.slide, 6);
    const k = Math.floor(tt * rate) % 4;
    if (p.face === 'up') return A.up_walk[k];
    if (p.face === 'down') return A.down_walk[k];
    return A.walk[k];
  }
  const blink = nowMs > p.blinkAt;
  if (nowMs > p.blinkAt + 150) p.blinkAt = nowMs + 2200 + Math.random() * 4000;
  if (p.state === 'sit' || p.state === 'ride') return p.kind === 'hamster' ? (Math.floor(tt * 3) % 2 ? 'sit' : 'sit_blink') : blink ? 'sit_blink' : 'sit';
  if (p.face === 'up') return 'up';
  if (p.face === 'down') return blink ? 'down_blink' : 'down';
  return blink ? 'side_blink' : A.idle[Math.floor(tt * 1.4) % 2];
}
function blitPet(p, fname, X, Y) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  const fw = META.frameW, fh = META.frameH, [fxp, fyp] = META.foot;
  const fi = FR[fname] ?? 0;
  const img = IMG[p.kind];
  if (!img) return;
  const dy = Y - fyp * CS;
  if (p.flip) { ctx.save(); ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(img, fi * fw, 0, fw, fh, X - (fw - fxp) * CS, dy, fw * CS, fh * CS); ctx.restore(); }
  else ctx.drawImage(img, fi * fw, 0, fw, fh, X - fxp * CS, dy, fw * CS, fh * CS);
}
function drawPet(p, t, nowMs) {
  if (!ready) return;
  const g = G(), ctx = g.ctx, CS = g.CS;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const X = Math.round(p.x), Y0 = Math.round(p.y);
  // 깡충: 기쁠 때·청소기에서 내릴 때
  let hop = 0;
  if (nowMs < (p.happyUntil || 0)) hop = Math.round(Math.abs(Math.sin((nowMs - (p.happyUntil - 1600)) / 1000 * Math.PI * 2.5)) * 3) * CS;
  if (p.hop && nowMs - p.hop < 350) hop = Math.round(Math.sin((nowMs - p.hop) / 350 * Math.PI) * 4) * CS;
  if (p.state === 'swim' || p.state === 'perch') hop = 0;
  if (p.special && nowMs < p.special.until && p.special.anim === 'dance') hop = Math.round(Math.abs(Math.sin((p.special.until - nowMs) / 1000 * Math.PI * 3)) * 4) * CS;
  // 날아가는 앵무새는 바닥에서 띄운다(그림자는 그대로)
  if (p.flying) p.airLift = Math.min(8 * CS, (p.airLift || 0) + CS); else if (p.airLift) p.airLift = Math.max(0, p.airLift - CS);
  const Y = Y0 - Math.round(p.lift) - hop - (p.airLift || 0);
  if (!p.lift && p.state !== 'swim' && p.state !== 'perch' && !p.air) { // 그림자
    const w = p.k.sw;
    ctx.fillStyle = 'rgba(30,15,10,.25)';
    ctx.fillRect(X - w * CS, Y0 - 1, w * 2 * CS, 2);
    ctx.fillRect(X - (w - 1) * CS, Y0 - 2, (w - 1) * 2 * CS, 2 + CS);
  }
  blitPet(p, frameOf(p, t, nowMs), X, Y);
  // 청소기 위의 고양이: 앉은 모습으로 위판(4px 위)에
  if (p.rider) {
    const c = p.rider;
    c.flip = p.flip;
    blitPet(c, nowMs < (c.happyUntil || 0) ? 'happy' : (nowMs % 3000 < 140 ? 'sit_blink' : 'sit'), X, Y - 4 * CS);
  }
  // 잠: z가 떠오른다
  if (p.state === 'sleep' && !p.rider && GLYPH.z) {
    const k = ((t + p.phase) * 0.6) % 1;
    ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) * 5;
    const zs = Math.max(1, CS - 1);
    ctx.drawImage(GLYPH.z, X + 3 * CS + Math.round(k * 4) * CS, Y - (p.k.h - 2) * CS - Math.round(k * 10) * CS, 3 * zs, 4 * zs);
    ctx.globalAlpha = 1;
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}
function drawItem(it, t, nowMs) {
  if (!ready) return;
  const g = G(), ctx = g.ctx, CS = g.CS;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const X = Math.round(it.x), Y0 = Math.round(it.y);
  const iw = META.items.frameW, ih = META.items.frameH, [ix, iy] = META.items.foot;
  const fi = ITEM_FR[it.kind] ?? 0;
  const S = CS; // 아이템도 펫과 같은 배율(원본 1px = 맵 CS px)
  const bob = it.z > 0 ? Math.round(it.z) : (Math.floor((t * 2 + it.born / 700)) % 2) * S;
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  ctx.fillRect(X - 4 * S, Y0 - 1, 8 * S, 2);
  ctx.drawImage(ITEM_IMG, fi * iw, 0, iw, ih, X - ix * S, Y0 - iy * S - bob - S, iw * S, ih * S);
  // 반짝: 가끔 한 번
  const k = ((t + it.born / 1000) * 0.5) % 1;
  if (k < 0.12 && GLYPH.spark_s) ctx.drawImage(GLYPH.spark_s, X + 3 * S, Y0 - 9 * S - bob, 3 * S, 3 * S);
  ctx.imageSmoothingEnabled = prevSmooth;
}
function drawFx(t) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  if (!fx.length) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const f of fx) {
    const blinkOut = f.life < 0.25 && Math.floor(f.life * 20) % 2;
    if (blinkOut) continue;
    if (f.g === 'item') {
      const iw = META.items.frameW, ih = META.items.frameH;
      const S = CS;
      const fi = ITEM_FR[f.kind] ?? 0;
      ctx.drawImage(ITEM_IMG, fi * iw, 0, iw, ih, Math.round(f.x - 6 * S), Math.round(f.y - 11 * S), iw * S, ih * S);
      continue;
    }
    const gl = GLYPH[f.g];
    if (!gl) continue;
    const s = f.g === 'heart' ? Math.max(1, CS - 1) : CS;
    const wob = f.wob != null ? Math.round(Math.sin(t * 6 + f.wob) * 2) : 0;
    ctx.drawImage(gl, Math.round(f.x - (gl.width * s) / 2) + wob, Math.round(f.y), gl.width * s, gl.height * s);
  }
  ctx.restore();
}

// 화면 UI(장치 px): 느낌표, 말풍선, 이름·수집 카드
function pixelBox(ctx, x, y, w, h, fill, border, b) {
  ctx.fillStyle = border;
  ctx.fillRect(x + b, y, w - 2 * b, h);
  ctx.fillRect(x, y + b, w, h - 2 * b);
  ctx.fillStyle = fill;
  ctx.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
}
function headPos(p) {
  const g = G();
  const host = p.ride || p;
  const lift = p.ride ? 4 * g.CS : 0;
  return g.screenOf(host.x, host.y - (p.lift || 0) - lift - p.k.h * g.CS);
}
// 앵무새 수다: 글자 대신 작은 도트 아이콘 두 개가 든 말풍선
function drawTalk(p, t) {
  const g = G(), ctx = g.ctx;
  const u = Math.max(2, Math.round(g.dpr * 2));
  const hp = headPos(p);
  const icons = p.talk.g.map((k) => GLYPH[k]).filter(Boolean);
  if (!icons.length) return;
  const iw = icons.reduce((s, c) => s + c.width, 0) + (icons.length - 1) * 2;
  const ih = Math.max(...icons.map((c) => c.height));
  const w = (iw + 6) * u, h = (ih + 6) * u;
  const bob = (Math.floor(t * 4) % 2) * u;
  const x = Math.round(hp.x - w / 2), y = Math.round(hp.y - h - 5 * u - bob);
  pixelBox(ctx, x, y, w, h, PAPER, INK, u);
  ctx.fillStyle = INK; ctx.fillRect(x + w / 2 - u, y + h, 2 * u, u); ctx.fillRect(x + w / 2 - u, y + h + u, u, u);   // 꼬리
  const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  let cx = x + 3 * u;
  for (const c of icons) { ctx.drawImage(c, cx, y + 3 * u + Math.round((ih - c.height) / 2) * u, c.width * u, c.height * u); cx += (c.width + 2) * u; }
  ctx.imageSmoothingEnabled = prev;
}
function drawExcl(p, t) {
  const g = G(), ctx = g.ctx;
  const u = Math.max(2, Math.round(g.dpr * 2));
  const hp = headPos(p);
  const bob = (Math.floor(t * 6) % 2) * u;
  const w = 6 * u, h = 11 * u;
  const x = Math.round(hp.x - w / 2), y = hp.y - h - 3 * u - bob;
  pixelBox(ctx, x, y, w, h, '#ffe98a', INK, u);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 2 * u, y + 2 * u, 2 * u, 4 * u);
  ctx.fillRect(x + 2 * u, y + 7 * u, 2 * u, 2 * u);
}
function drawCard(p) {
  const g = G(), ctx = g.ctx, dpr = g.dpr;
  const u = Math.max(1, Math.round(dpr));
  const b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr);
  const rec = store.pets[p.id] || {};
  const owned = META.items.frames.filter((k) => rec[k]);
  const S = Math.max(1, Math.round(dpr * 1.5)); // 아이콘 1px 크기
  const iw = META.items.frameW, ih = META.items.frameH;
  ctx.font = `700 ${fs}px Galmuri11, sans-serif`;
  ctx.textBaseline = 'top';
  const title = p.name;
  const sub = KINDS[p.kind] && META.pets[p.kind]?.label ? META.pets[p.kind].label : '';
  const tw = Math.ceil(ctx.measureText(title).width);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  const sw = Math.ceil(ctx.measureText(sub).width);
  const cells = owned.map((k) => { const txt = `${rec[k]}`; return { k, txt, w: iw * S + 2 * u + Math.ceil(ctx.measureText(txt).width) }; });
  const empty = '아직 모은 것 없음';
  const rowW = cells.length ? cells.reduce((a, c) => a + c.w, 0) + (cells.length - 1) * 6 * u : Math.ceil(ctx.measureText(empty).width);
  const pad = 6 * u;
  const w = Math.max(tw + 6 * u + sw, rowW) + pad * 2 + b * 2;
  const h = b * 2 + pad + fs + 5 * u + Math.max(ih * S, fs) + pad;
  const hp = headPos(p);
  const x = Math.round(hp.x - w / 2);
  const y = Math.round(hp.y - h - 10 * u);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + 2 * u, y + 2 * u, w, h);
  pixelBox(ctx, x, y, w, h, PAPER, INK, b);
  // 꼬리
  ctx.fillStyle = INK;
  const tx = Math.round(hp.x - 3 * u), ty = y + h - b;
  ctx.fillRect(tx, ty, 6 * u, 2 * u + b); ctx.fillRect(tx + u, ty + 2 * u, 4 * u, 2 * u + b); ctx.fillRect(tx + 2 * u, ty + 4 * u, 2 * u, u + b);
  ctx.fillStyle = PAPER;
  ctx.fillRect(tx + b, ty, 6 * u - 2 * b, 2 * u); ctx.fillRect(tx + u + b, ty + 2 * u, Math.max(u, 4 * u - 2 * b), 2 * u);
  // 이름 + 종류
  let cx = x + b + pad, cy = y + b + Math.round(pad / 2) + u;
  ctx.font = `700 ${fs}px Galmuri11, sans-serif`;
  ctx.fillStyle = INK; ctx.fillText(title, cx, cy);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  ctx.fillStyle = '#8a7f72'; ctx.fillText(sub, cx + tw + 6 * u, cy);
  // 구분선
  cy += fs + 2 * u;
  ctx.fillStyle = '#d9cfbf'; ctx.fillRect(x + b + pad, cy, w - 2 * (b + pad), u);
  cy += 3 * u;
  // 모은 아이템
  ctx.imageSmoothingEnabled = false;
  if (!cells.length) { ctx.fillStyle = '#8a7f72'; ctx.fillText(empty, cx, cy + u); return; }
  for (const c of cells) {
    const fi = ITEM_FR[c.k];
    ctx.drawImage(ITEM_IMG, fi * iw, 0, iw, ih, cx, cy, iw * S, ih * S);
    ctx.fillStyle = INK;
    ctx.fillText(c.txt, cx + iw * S + 2 * u, cy + ih * S - fs);
    cx += c.w + 6 * u;
  }
}

// ── 입력 ────────────────────────────────────────────────────────────
function petAt(wx, wy) {
  const CS = G().CS;
  let best = null;
  for (const p of pets) {
    const host = p.ride || p;
    const lift = (p.lift || 0) + (p.ride ? 4 * CS : 0);
    const half = (p.k.sw + 2) * CS, top = host.y - lift - (p.k.h + 2) * CS;
    if (wx >= host.x - half && wx <= host.x + half && wy >= top && wy <= host.y - lift + 3 && (!best || host.y > best.y)) best = { p, y: host.y };
  }
  return best?.p || null;
}
function itemAt(wx, wy) {
  const S = G().CS;
  return items.find((it) => !it.toss && Math.abs(wx - it.x) <= 7 * S && wy <= it.y + 3 && wy >= it.y - 12 * S) || null;
}
let press = null;

// ── 플러그인 ────────────────────────────────────────────────────────
let started = false;
function start(nowMs) {
  started = true;
  spawnPets();
  nextItemAt = nowMs + (FAST ? rnd(2000, 4000) : rnd(30000, 90000));
  nextChatAt = nowMs + rnd(15000, 30000);
}

const plugin = {
  name: 'pets',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!ready) { if (!loading) load(); return; }
    if (!started) start(nowMs);
    pathBudget = 2;
    for (const p of pets) updatePet(p, dt, nowMs);
    updateItems(dt, nowMs);
    updateFx(dt);
    if (nowMs > nextItemAt) {
      nextItemAt = nowMs + (FAST ? rnd(4000, 8000) : rnd(30000, 90000));
      if (items.length < MAX_ITEMS) dropItem(pickOne(META.items.frames));
    }
    if (items.length) assignItems(nowMs);
    if (nowMs > nextChatAt) {
      nextChatAt = nowMs + rnd(18000, 36000);
      const p = pickOne(pets.filter((q) => q.state !== 'sleep'));
      if (p) p.bubble = { text: pickOne(p.k.says), until: nowMs + 2200 };
    }
  },
  drawWorld(t) { if (ready) drawFx(t); },
  drawUI(t, nowMs) {
    if (!ready) return;
    const g = G();
    for (const p of pets) {
      if (nowMs < p.excl) drawExcl(p, t);
      else if (nowMs < p.card) drawCard(p);
      else if (p.talk && nowMs < p.talk.until) drawTalk(p, t);
      else if (p.bubble && nowMs < p.bubble.until) { const hp = headPos(p); g.drawBubble(hp.x, hp.y, p.bubble.text, 'chat'); }
    }
  },
  pointerdown(e, pos) {
    if (!ready || !started) return false;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return false;
    const p = petAt(pos.world.x, pos.world.y);
    const it = p ? null : itemAt(pos.world.x, pos.world.y);
    if (!p && !it) return false;
    press = { p, it, x: e.clientX, y: e.clientY };
    return true;
  },
  pointermove() {},
  pointerup(e) {
    const pr = press; press = null;
    if (!pr || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 12) return;
    const nowMs = performance.now();
    if (pr.p) tapPet(pr.p, nowMs);
    else if (pr.it && items.includes(pr.it)) tossItem(pr.it, nowMs);
  },
  onState() {}
};

// 시험용 핸들
function expose() {
  const g = G();
  if (!g) return;
  g.pets = {
    dropItem: (kind, gx, gy) => dropItem(kind, gx, gy),
    get list() { return pets; },
    get items() { return items; },
    stats: () => JSON.parse(JSON.stringify(store)),
    tap: (name) => { const p = pets.find((q) => q.name === name || q.id === name); if (p) tapPet(p, performance.now()); return !!p; },
    // 시험용: 좋아하는 곳으로 보내기(swim·perch)
    act: (name, what) => {
      const p = pets.find((q) => q.name === name || q.id === name); if (!p) return false;
      const now = performance.now(); pathBudget = 4;
      if (what === 'swim') return favAction(p, now, 0);
      if (what === 'perch') return perchAction(p, now);
      return false;
    }
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
