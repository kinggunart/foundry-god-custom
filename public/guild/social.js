// 길드원끼리 노는 장면 10가지(하이파이브·수다·커피·가위바위보·팔씨름·페어 프로그래밍·대련·선물·단체 셀카·같이 낮잠).
// guild.js 플러그인. 쉬는 길드원 2~3명을 골라 임시 자리(sendTo + holdUntil)로 모으고, 짧은 대본(cue)을 돌린 뒤 원래 일로 돌려보낸다.
// 친밀도는 localStorage 'guild.social'에 쌍마다 쌓이고, 친한 쌍일수록 자주 어울린다.
// 효과는 손으로 찍은 작은 도트 격자를 정수 배율(CS)로만 그린다. 이모지·보라색 없음.

const G = window.GUILD;
const W = () => G.WORLD;
const SOC_KEY = 'guild.social';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── 도트 그림 ─────────────────────────────────────────────────────────
const PAL = {
  k: '#2a2420', y: '#f2c14e', Y: '#ffe98a', w: '#ffffff', W: '#f9f4e6', g: '#8d96a6', G: '#5d6470',
  r: '#e8574a', R: '#b3302a', p: '#ffd8c8', s: '#f6c9a2', S: '#d9a07a', f: '#5a3a26', v: 'rgba(255,255,255,.8)',
  b: '#bff4ff', l: '#dfe6ee', d: '#4a5260', o: '#dccfb1'
};
const ART = {
  spark: ['...y...', '.y.Y.y.', '..YwY..', 'yYwwwYy', '..YwY..', '.y.Y.y.', '...y...'],
  hit: ['Y...Y', '.YwY.', '.www.', '.YwY.', 'Y...Y'],
  heart: ['.kk.kk.', 'krrkrrk', 'kprrrrk', '.krrRk.', '..kRk..', '...k...'],
  gift: ['...y.y...', '..y.y.y..', 'kkkkykkkk', 'krrryrrrk', 'kkkkykkkk', '.krryrrk.', '.krryrrk.', '.kRRyRRk.', '.kkkkkkk.'],
  camera: ['.kkk.....', 'kkkkkkkkk', 'kggkkkgYk', 'kgklllkgk', 'kgkldlkgk', 'kgklllkgk', 'kkkkkkkkk'],
  cup: ['.v.v..', 'kkkkk.', 'kfffkk', 'kWWWk.k', 'kWWWkk.', '.kkk...'],
  z: ['kkkk', '..k.', '.k..', 'kkkk'],
  bulb: ['.kkk.', 'kYYYk', 'kYwYk', 'kYYYk', '.kyk.', '.kgk.', '..k..'],
  clasp: ['.kk.kk.', 'kssksSk', 'kssksSk', '.kk.kk.'],
  sweat: ['.b.', 'bbb', '.b.'],
  gloom: ['G..G..G', 'G..G..G', '.G..G..', '.G..G..', 'G..G..G', '.......', 'G..G..G'],
  rock: ['.kkkkk.', 'kssssSk', 'ksksksk', 'kssssSk', 'kSSSSSk', '.kkkkk.'],
  paper: ['.k.k.k.', 'ksksksk', 'ksksksk', 'kssssSk', 'kssssSk', 'kssssSk', '.kSSSk.', '..kkk..'],
  scissors: ['k.....k', 'ks...sk', '.ks.sk.', '..kssk.', '.kssssk', '.kssSSk', '..kkkk.'],
  bang: ['rr.rr', 'rr.rr', 'rr.rr', 'rr.rr', 'rr.rr', '.....', 'rr.rr', 'rr.rr'] // 라이벌 "!!" 스파크
};
function bake(rows, shadow = false) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const c = document.createElement('canvas');
  c.width = w + (shadow ? 1 : 0); c.height = h + (shadow ? 1 : 0);
  const x = c.getContext('2d');
  const put = (dx, dy, col) => rows.forEach((row, y) => [...row].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = col || PAL[ch]; x.fillRect(i + dx, y + dy, 1, 1); } }));
  if (shadow) put(1, 1, '#2a2420');
  put(0, 0);
  return c;
}
// 가위바위보 손: 작은 종이 쪽지 안에 손 그림
function handCard(rows) {
  const hw = Math.max(...rows.map((r) => r.length)), hh = rows.length;
  const c = document.createElement('canvas');
  c.width = hw + 4; c.height = hh + 4;
  const x = c.getContext('2d');
  x.fillStyle = PAL.k; x.fillRect(1, 0, c.width - 2, c.height); x.fillRect(0, 1, c.width, c.height - 2);
  x.fillStyle = PAL.W; x.fillRect(1, 1, c.width - 2, c.height - 2);
  x.drawImage(bake(rows), 2, 2);
  return c;
}
const IMG = Object.fromEntries(Object.entries(ART).map(([k, rows]) => [k, bake(rows, k === 'z' || k === 'bang')]));
const HAND = { rock: handCard(ART.rock), paper: handCard(ART.paper), scissors: handCard(ART.scissors) };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const HAND_WORD = { rock: '바위', paper: '보', scissors: '가위' };

// 맵 좌표에 정수 배율로 찍기(cx = 가운데, by = 아래 끝)
function blit(img, cx, by, alpha = 1, scale = G.CS) {
  const ctx = G.ctx;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, Math.round(cx - (img.width * scale) / 2), Math.round(by - img.height * scale), img.width * scale, img.height * scale);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = prev;
}

// ── 친밀도 저장 ───────────────────────────────────────────────────────
// { pairs: { "idA|idB": 점수 }, names: { id: 이름 } }
function loadSoc() {
  try { const v = JSON.parse(localStorage.getItem(SOC_KEY) || 'null'); if (v && v.pairs) return { pairs: v.pairs, names: v.names || {}, rivals: v.rivals || {} }; } catch {}
  return { pairs: {}, names: {}, rivals: {} };
}
let soc = loadSoc();
const pairKey = (a, b) => [a, b].sort().join('|');
const friendship = (a, b) => soc.pairs[pairKey(a, b)] || 0;
function addFriend(ms, n) {
  soc = loadSoc();
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const k = pairKey(ms[i].id, ms[j].id);
    soc.pairs[k] = (soc.pairs[k] || 0) + n;
  }
  for (const m of ms) soc.names[m.id] = G.charName(m.data);
  try { localStorage.setItem(SOC_KEY, JSON.stringify(soc)); } catch {}
}
const saveSoc = () => { try { localStorage.setItem(SOC_KEY, JSON.stringify(soc)); } catch {} };
// ── 라이벌: 쌍마다 경쟁 점수(soc.rivals). RIVAL_T 이상이면 라이벌. 동시에 일을 끝내거나 내기에서 지면 올라간다. ──
const FAST = new URLSearchParams(location.search).get('talk') === 'fast'; // 시험용: 타이머를 빠르게
const RIVAL_T = 2, FRIEND_T = 4;
const rivalry = (a, b) => soc.rivals[pairKey(a, b)] || 0;
function addRival(a, b, n = 1, why = '') {
  soc = loadSoc();
  const k = pairKey(a.id, b.id);
  const before = soc.rivals[k] || 0;
  soc.rivals[k] = before + n;
  soc.names[a.id] = G.charName(a.data); soc.names[b.id] = G.charName(b.data);
  saveSoc();
  if (before < RIVAL_T && before + n >= RIVAL_T) G.feed?.push({ text: `라이벌 탄생: ${G.charName(a.data)} vs ${G.charName(b.data)}${why ? ` (${why})` : ''}`, kind: 'social', memberId: a.id, notable: true });
}
function rivalOf(x) {
  const id = typeof x === 'string' ? x : x?.id;
  let best = null;
  for (const [k, n] of Object.entries(soc.rivals)) {
    if (n < RIVAL_T) continue;
    const [a, b] = k.split('|');
    if (a !== id && b !== id) continue;
    const other = a === id ? b : a, here = G.members.get(other);
    const name = here ? G.charName(here.data) : soc.names[other];
    if (!name) continue;
    if (!best || (here && !best.here) || (!!here === best.here && n > best.points)) best = { id: other, name, points: n, here: !!here, member: here || null };
  }
  return best;
}
function bestFriend(id) {
  let best = null;
  for (const [k, n] of Object.entries(soc.pairs)) {
    const [a, b] = k.split('|');
    if (a !== id && b !== id) continue;
    const other = a === id ? b : a;
    const here = G.members.get(other);
    const name = here ? G.charName(here.data) : soc.names[other];
    if (!name) continue;
    if (!best || n > best.points || (n === best.points && here && !best.here)) best = { id: other, name, points: n, here: !!here };
  }
  return best;
}

// ── 타일 도우미 ───────────────────────────────────────────────────────
const tileOf = (m) => [Math.floor(m.gx), Math.floor(m.gy)];
const roomAt = (x, y) => W().roomOf?.(x + 0.5, y + 0.5)?.id ?? null;
let spotTiles = null;
function spotTileSet() {
  if (!spotTiles || spotTiles.w !== W()) spotTiles = { w: W(), set: new Set(W().spots.map((s) => `${s.tx},${s.ty}`)) };
  return spotTiles.set;
}
const usedTiles = new Set(); // 진행 중 장면이 잡아 둔 칸
function tileFree(x, y, who) {
  const w = W();
  if (!w.walkable(x, y)) return false;
  const k = `${x},${y}`;
  if (spotTileSet().has(k) || usedTiles.has(k)) return false;
  if (w.spawn && x === w.spawn.tx && y === w.spawn.ty) return false;
  if (G.reserved.has(`ov_${x}_${y}`)) return false;
  for (const m of G.members.values()) {
    if (who.includes(m)) continue;
    const [mx, my] = tileOf(m);
    if (mx === x && my === y) return false;
    if (m.spot && m.spot.tx === x && m.spot.ty === y) return false;
  }
  return true;
}
const adjacent = (x0, y0, x1, y1) => { const p = W().findPath(x0, y0, x1, y1); return p && p.length <= 3; };
const reach = (m, x, y) => !!W().findPath(...tileOf(m).map((v, i) => Math.max(0, Math.min((i ? W().gh : W().gw) - 1, v))), x, y);
// 화면에서 한 줄(같은 높이)로 나란한 n칸: (x+i, y−i). 가운데(cx, cy)에서 가까운 것부터.
// 칸 앞(화면 아래쪽 세 칸)이 비어 있어야 가구에 몸이 가리지 않는다
const openFront = (x, y) => W().walkable(x + 1, y) && W().walkable(x, y + 1) && W().walkable(x + 1, y + 1);
function findRow(n, cx, cy, who, roomId = null, maxR = 12) {
  return findRowPass(n, cx, cy, who, roomId, maxR, true) || findRowPass(n, cx, cy, who, roomId, maxR, false);
}
function findRowPass(n, cx, cy, who, roomId, maxR, strict) {
  const x0 = Math.round(cx - (n - 1) / 2), y0 = Math.round(cy + (n - 1) / 2);
  for (let r = 0; r <= maxR; r++) {
    const ring = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push([x0 + dx, y0 + dy]);
    ring.sort((a, b) => Math.hypot(a[0] - x0, a[1] - y0) - Math.hypot(b[0] - x0, b[1] - y0));
    for (const [x, y] of ring) {
      const tiles = Array.from({ length: n }, (_, i) => [x + i, y - i]);
      if (!tiles.every(([tx, ty]) => tileFree(tx, ty, who))) continue;
      if (strict && !tiles.every(([tx, ty]) => openFront(tx, ty))) continue;
      const room = roomAt(x, y);
      if (roomId ? !tiles.every(([tx, ty]) => roomAt(tx, ty) === roomId) : !tiles.every(([tx, ty]) => roomAt(tx, ty) === room)) continue;
      if (!tiles.slice(1).every(([tx, ty], i) => adjacent(tiles[i][0], tiles[i][1], tx, ty))) continue;
      if (!who.every((m) => reach(m, x, y))) continue;
      return tiles;
    }
  }
  return null;
}
function roomCenter(id) {
  const tiles = W().roomTiles?.(id) || [];
  if (!tiles.length) return null;
  const sx = tiles.reduce((a, t) => a + t[0], 0) / tiles.length, sy = tiles.reduce((a, t) => a + t[1], 0) / tiles.length;
  return [sx, sy];
}
const hasRoom = (id) => W().rooms?.some((r) => r.id === id);
// 자리(의자) 두 개가 붙어 있는 쌍: acts 순서대로 찾는다
function findSeatPair(acts, who) {
  const spots = W().spots.filter((s) => s.kind === 'leisure' && acts.includes(s.act) && (!G.reserved.has(s.id) || who.some((m) => G.reserved.get(s.id) === m.id)));
  let best = null;
  for (const act of acts) {
    const list = spots.filter((s) => s.act === act);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const d = Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty);
      if (d > 2 || a.room !== b.room) continue;
      if (a.face === 'up' || b.face === 'up') continue; // 뒷모습 자리는 동작이 안 보인다
      if (!who.every((m) => reach(m, a.tx, a.ty))) continue;
      const score = d + rnd(0, 0.5);
      if (!best || score < best.score) best = { score, pair: W().toScreen(a.gx, a.gy)[0] <= W().toScreen(b.gx, b.gy)[0] ? [a, b] : [b, a] };
    }
    if (best) return best.pair;
  }
  return null;
}
function staticCenter(re) {
  const s = W().statics.find((o) => re.test(o.img) && o.fp);
  if (!s) return null;
  const [x0, x1, y0, y1] = s.fp;
  return [(x0 + x1) / 2, y1 + 0.5];
}

// ── 장면 ──────────────────────────────────────────────────────────────
let seq = 0;
const scenes = [];
const says = new Map(); // id → { text, until }
const hearts = [];      // 떠오르는 하트(맵 좌표)
function say(m, text, ms = 2000) { says.set(m.id, { text, until: G.now() + ms }); m.chatter = null; }
function spawnHearts(m, k = 3) {
  for (let i = 0; i < k; i++) hearts.push({ x: m.x + (i - (k - 1) / 2) * 12, y: G.headTop(m) - 2, vy: -20 - Math.random() * 6, life: 1.5, max: 1.5, delay: i * 0.16, sway: Math.random() * 6 });
}
function sparks(x, y, n, cols = ['#ffe98a', '#f2c14e', '#ffffff']) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 40;
    G.spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, g: 60, life: 0.5, max: 0.5, c: pick(cols), s: 2 });
  }
}
const headOf = (m) => ({ x: m.x, y: G.headTop(m) });
const chestOf = (m) => ({ x: m.x, y: m.y - 14 * G.CS });
const handOf = (m) => ({ x: m.x + (m.flip ? -7 : 7) * G.CS, y: m.y - 11 * G.CS });
const midOf = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// 진 쪽 머리 위 먹구름 선(살짝 흔들린다)
function drawGloom(sc) {
  if (sc.d.lose == null) return;
  const h = headOf(sc.m(sc.d.lose));
  blit(IMG.gloom, h.x + (Math.floor(sc.t * 3) % 2) * G.CS, h.y + 2 * G.CS, 0.85);
}
function tempSpot(sc, i, [tx, ty], dir) {
  return { id: `soc_${sc.id}_${i}`, kind: 'social', tx, ty, gx: tx + 0.5, gy: ty + 0.5, pose: 'stand', face: 'down', dir, lift: 0, room: roomAt(tx, ty), act: null, after: null };
}
// 화면 한 줄 칸 배정: 왼쪽 칸 = 지금 더 왼쪽에 있는 길드원. 양 끝은 서로 마주 본다.
function rowSpots(sc, tiles) {
  const ms = [...sc.members].sort((a, b) => a.x - b.x);
  const n = tiles.length;
  const spots = tiles.map((t, i) => tempSpot(sc, i, t, i < n / 2 ? 'right' : 'left'));
  if (n === 3) spots[1].dir = 'right';
  sc.members = ms;
  return spots;
}

const LINES = {
  chat: [
    [['어제 그 버그 봤어?', '봤지, 진짜 황당하더라'], ['결국 세미콜론 하나였대', '하하하!']],
    [['점심 뭐 먹지?', '식당 오늘 카레래!'], ['또 카레야?', '카레는 매일 먹어도 맛있어']],
    [['다음 의뢰 보상 좋더라', 'S급이라던데?'], ['같이 갈래?', '좋아, 파티 짜자']],
    [['요즘 광산 어때?', '반짝이는 게 꽤 나와'], ['곡괭이 빌려줄까?', '오, 고마워']],
    [['테스트 다 통과했어!', '오 대단한데'], ['한 번에 통과한 건 아니고…', '그럼 그렇지']],
    [['오늘 날씨 좋다', '정원 산책 갈까?'], ['일 끝나고 가자', '약속!']]
  ],
  invite: {
    hi5: ['하이파이브!', '수고했어!'], chat: ['잠깐 얘기 좀 할래?', '있잖아…'], coffee: ['커피 한잔 할래?', '커피 마시러 가자'],
    rps: ['가위바위보 하자!', '내기 한 판?'], arm: ['팔씨름 한 판!', '힘 좀 써 볼까'], pair: ['나도 같이 볼게', '어디 막혔어?'],
    spar: ['대련 한 판 어때?', '몸 좀 풀자'], gift: ['줄 게 있어!', '잠깐만!'], selfie: ['다들 모여! 사진 찍자', '단체 사진!'], nap: ['졸리다… 같이 잘래?', '낮잠 시간이다']
  }
};

// 각 장면: n명, 자리 정하기(setup), 대본(cues), 계속 돌리는 일(tick), 그리기(draw/ui)
const DEFS = {
  hi5: {
    label: '하이파이브', n: 2, ms: 2800, fr: 1,
    setup(sc) { const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy }))); const t = findRow(2, c.x, c.y, sc.members); return t && rowSpots(sc, t); },
    cues: [
      [0.1, (sc) => sc.say(0, '하이파이브!', 1200)],
      [0.7, (sc) => { sc.anim(0, 'cheer'); sc.anim(1, 'cheer'); sc.d.spark = sc.t; const p = midOf(headOf(sc.m(0)), headOf(sc.m(1))); sparks(p.x, p.y + 6 * G.CS, 12); sc.say(1, '짝!', 1300); }],
      [2.2, (sc) => { sc.anim(0, null); sc.anim(1, null); }]
    ],
    draw(sc) {
      if (sc.d.spark == null) return;
      const k = sc.t - sc.d.spark;
      if (k > 0.5) return;
      const p = midOf(headOf(sc.m(0)), headOf(sc.m(1)));
      blit(IMG.spark, p.x, p.y + 10 * G.CS, 1 - k * 1.6, G.CS + (k < 0.15 ? 1 : 0));
    }
  },
  chat: {
    label: '수다', n: 2, ms: 0, fr: 1,
    setup(sc) {
      const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy })));
      const t = findRow(2, c.x, c.y, sc.members);
      if (!t) return null;
      const talk = pick(LINES.chat).flat();
      sc.ms = talk.length * 1900 + 800;
      sc.cues = talk.map((line, i) => [0.2 + i * 1.9, (s) => s.say(i % 2, line, 1800)]);
      return rowSpots(sc, t);
    },
    tick(sc) { // 말하는 쪽이 살짝 손짓
      for (let i = 0; i < 2; i++) { const s = says.get(sc.m(i).id); sc.anim(i, s && G.now() < s.until && Math.floor(sc.t * 2) % 3 === 0 ? 'act' : null); }
    }
  },
  coffee: {
    label: '커피 한잔', n: 2, ms: 9000, fr: 2,
    setup(sc) {
      const at = staticCenter(/coffeeMachine|coffeeBar|vending|juice/i) || (hasRoom('cafeteria') && roomCenter('cafeteria'));
      if (!at) return null;
      const room = roomAt(Math.floor(at[0]), Math.floor(at[1]));
      const t = findRow(2, at[0], at[1], sc.members, room || null, 6) || findRow(2, at[0], at[1], sc.members, null, 8);
      return t && rowSpots(sc, t);
    },
    cues: [
      [0, (sc) => { sc.anim(0, 'act'); sc.anim(1, 'act'); sc.say(0, '나는 아메리카노', 1600); }],
      [1.3, (sc) => { sc.anim(0, null); sc.anim(1, null); sc.d.cups = true; }],
      [1.8, (sc) => sc.say(1, '역시 커피는 여기가 최고', 2000)],
      [4.2, (sc) => sc.say(0, '하아, 살 것 같다', 1800)],
      [6.4, (sc) => sc.say(1, '한 잔 더?', 1500)],
      [7.8, (sc) => sc.say(0, '좋지!', 1100)]
    ],
    tick(sc, dt) {
      if (!sc.d.cups) return;
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 3) { const h = handOf(sc.m(i)); G.spawn({ x: h.x + rnd(-2, 2), y: h.y - 8 * G.CS, vx: rnd(-3, 3), vy: -10, g: 0, life: 1.2, max: 1.2, c: 'rgba(255,255,255,A)', s: 2, fadeIn: true }); }
    },
    draw(sc) { if (!sc.d.cups) return; for (let i = 0; i < 2; i++) { const h = handOf(sc.m(i)); blit(IMG.cup, h.x, h.y); } }
  },
  rps: {
    label: '가위바위보', n: 2, ms: 5200, fr: 1,
    setup(sc) {
      const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy })));
      const t = findRow(2, c.x, c.y, sc.members);
      if (!t) return null;
      const h0 = pick(Object.keys(BEATS)); const h1 = pick(Object.keys(BEATS).filter((h) => h !== h0));
      sc.d.hands = [h0, h1]; sc.d.win = BEATS[h0] === h1 ? 0 : 1;
      return rowSpots(sc, t);
    },
    cues: [
      [0, (sc) => { sc.say(0, '가위, 바위…', 1200); sc.anim(0, 'act'); sc.anim(1, 'act'); }],
      [1.2, (sc) => { sc.anim(0, null); sc.anim(1, null); sc.d.show = true; sc.say(1, '보!', 900); }],
      [2.2, (sc) => {
        const w = sc.d.win, l = 1 - w;
        sc.anim(w, 'cheer'); sc.d.lose = l;
        sc.say(w, `${HAND_WORD[sc.d.hands[w]]}로 이겼다!`, 1800); sc.say(l, '털썩…', 1800);
        const h = headOf(sc.m(l)); G.spawn({ x: h.x + 10, y: h.y + 4, vx: 0, vy: 14, g: 40, life: 0.8, max: 0.8, c: '#bff4ff', s: 2 });
      }],
      [4.4, (sc) => { sc.d.show = false; sc.d.lose = null; sc.anim(0, null); sc.anim(1, null); }]
    ],
    draw(sc) {
      drawGloom(sc);
      for (let i = 0; i < 2; i++) {
        const h = headOf(sc.m(i));
        const hx = h.x + (i ? 15 : -15) * G.CS, hy = h.y + 13 * G.CS; // 머리 옆, 얼굴 높이(말풍선과 안 겹치게)
        if (sc.d.show) blit(HAND[sc.d.hands[i]], hx, hy);
        else if (sc.t < 1.2) { const k = Math.floor(sc.t * 6) % 2; blit(HAND.rock, hx, hy - k * 2 * G.CS); } // 흔드는 주먹
      }
    }
  },
  arm: {
    label: '팔씨름', n: 2, ms: 6500, fr: 1,
    setup(sc) {
      const seats = findSeatPair(['eat', 'chat'], sc.members);
      if (seats) { sc.members.sort((a, b) => a.x - b.x); return seats; }
      const c = staticCenter(/diningTable|roundTable|meetTable|loungeTable|parasolTable/i);
      const t = c && findRow(2, c[0], c[1], sc.members, null, 6);
      return t && rowSpots(sc, t);
    },
    cues: [
      [0, (sc) => { sc.say(0, '팔씨름 한 판!', 1300); sc.d.w = Math.random() < 0.5 ? 0 : 1; }],
      [0.8, (sc) => { sc.anim(0, 'act'); sc.anim(1, 'act'); sc.d.on = true; sc.say(1, '으으읏…', 1600); }],
      [4.6, (sc) => {
        const w = sc.d.w, l = 1 - w; sc.d.on = false; sc.d.done = sc.t;
        sc.anim(w, 'cheer'); sc.d.lose = l; sc.say(w, '이겼다!', 1500); sc.say(l, '한 번만 더…', 1500);
        const p = midOf(chestOf(sc.m(0)), chestOf(sc.m(1))); sparks(p.x, p.y, 8);
      }],
      [6.2, (sc) => { sc.d.lose = null; sc.anim(0, null); sc.anim(1, null); }]
    ],
    tick(sc, dt) {
      if (!sc.d.on) return;
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 1.6) { const h = headOf(sc.m(i)); G.spawn({ x: h.x + (i ? 8 : -8), y: h.y + 6, vx: (i ? 10 : -10), vy: -12, g: 60, life: 0.6, max: 0.6, c: '#bff4ff', s: 2 }); }
    },
    draw(sc) {
      drawGloom(sc);
      if (!sc.d.on) return;
      const p = midOf(chestOf(sc.m(0)), chestOf(sc.m(1)));
      const lean = sc.t < 3.2 ? Math.round(Math.sin(sc.t * 9) * 1.5) : (sc.d.w ? 2 : -2); // 엎치락뒤치락 → 이긴 쪽으로 기운다
      blit(IMG.clasp, p.x + lean * G.CS, p.y + 4 * G.CS);
    }
  },
  pair: {
    label: '페어 프로그래밍', n: 2, ms: 10000, fr: 2, needsWorker: true,
    setup(sc) {
      const [h, wkr] = sc.members;
      const s = wkr.spot;
      if (!s) return null;
      const [wx] = W().toScreen(s.gx, s.gy);
      let best = null;
      for (let r = 1; r <= 2 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = s.tx + dx, y = s.ty + dy;
        if (!tileFree(x, y, sc.members) || roomAt(x, y) !== roomAt(s.tx, s.ty) || !reach(h, x, y)) continue;
        const d = Math.hypot(dx, dy) + (dx + dy < 0 ? 0.4 : 0); // 책상 뒤(화면 위쪽)보다 옆·앞을 조금 더
        if (!best || d < best.d) best = { d, x, y };
      }
      if (!best) return null;
      const [hx] = W().toScreen(best.x + 0.5, best.y + 0.5);
      return [tempSpot(sc, 0, [best.x, best.y], hx > wx ? 'left' : 'right'), null];
    },
    cues: [
      [0, (sc) => { sc.anim(0, 'act'); sc.say(0, '여기 봐 봐', 1600); }],
      [1.8, (sc) => sc.say(1, '어디?', 1200)],
      [3.3, (sc) => sc.say(0, '이 줄 조건이 반대야', 1900)],
      [5.3, (sc) => { sc.anim(0, null); sc.say(1, '아하!', 1300); sc.d.bulb = sc.t; }],
      [7.0, (sc) => sc.say(0, '좋아, 테스트 돌려 보자', 1800)],
      [8.8, (sc) => { sc.say(1, '고마워!', 1100); sc.anim(0, 'cheer'); }]
    ],
    draw(sc) {
      if (sc.d.bulb == null || sc.t - sc.d.bulb > 2.6) return;
      const h = headOf(sc.m(1));
      const blink = Math.floor((sc.t - sc.d.bulb) * 6) % 2;
      blit(IMG.bulb, h.x + 11 * G.CS, h.y - 2 * G.CS - blink * G.CS);
    }
  },
  spar: {
    label: '대련 연습', n: 2, ms: 6600, fr: 1,
    setup(sc) {
      const c = (hasRoom('gym') && roomCenter('gym')) || null;
      const t = (c && findRow(2, c[0], c[1], sc.members, 'gym', 8)) || (() => { const m = midOf(...sc.members.map((x) => ({ x: x.gx, y: x.gy }))); return findRow(2, m.x, m.y, sc.members); })();
      return t && rowSpots(sc, t);
    },
    cues: [
      [0, (sc) => sc.say(0, '한 판 붙자!', 1200)],
      [0.8, (sc) => sc.say(1, '덤벼!', 1000)],
      [5.0, (sc) => { sc.d.end = true; sc.anim(0, 'cheer'); sc.anim(1, 'cheer'); sc.say(0, '좋은 승부였어', 1500); }],
      [6.3, (sc) => { sc.anim(0, null); sc.anim(1, null); }]
    ],
    tick(sc) {
      if (sc.t < 1.4 || sc.d.end) return;
      const beat = Math.floor((sc.t - 1.4) / 0.6);
      const atk = beat % 2, def = 1 - atk;
      sc.anim(atk, 'act'); sc.anim(def, 'idle');
      if (beat !== sc.d.beat) {
        sc.d.beat = beat; sc.d.hitAt = sc.t; sc.d.hitOn = def;
        const c = chestOf(sc.m(def)); sparks(c.x + (def ? -6 : 6), c.y, 5, ['#ffffff', '#ffe98a']);
      }
    },
    draw(sc) {
      if (sc.d.hitAt == null || sc.t - sc.d.hitAt > 0.22 || sc.d.end) return;
      const c = chestOf(sc.m(sc.d.hitOn));
      blit(IMG.hit, c.x + (sc.d.hitOn ? -8 : 8) * G.CS, c.y + 3 * G.CS);
    }
  },
  gift: {
    label: '선물 주기', n: 2, ms: 5200, fr: 3,
    setup(sc) { const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy }))); const t = findRow(2, c.x, c.y, sc.members); return t && rowSpots(sc, t); },
    cues: [
      [0.1, (sc) => sc.say(0, '이거 너 주려고!', 1500)],
      [1.2, (sc) => { sc.d.fly = sc.t; }],
      [1.9, (sc) => { sc.d.fly = null; sc.d.held = true; sc.anim(1, 'cheer'); spawnHearts(sc.m(1), 3); spawnHearts(sc.m(0), 1); sc.say(1, '와, 고마워!', 1800); }],
      [4.2, (sc) => { sc.d.held = false; sc.anim(1, null); }]
    ],
    draw(sc) {
      const a = handOf(sc.m(0)), b = handOf(sc.m(1));
      if (sc.t < 1.2) blit(IMG.gift, a.x, a.y);
      else if (sc.d.fly != null) {
        const k = Math.min(1, (sc.t - sc.d.fly) / 0.7);
        blit(IMG.gift, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * 22);
      } else if (sc.d.held) blit(IMG.gift, b.x, b.y - (Math.floor(sc.t * 4) % 2) * G.CS);
    }
  },
  selfie: {
    label: '단체 셀카', n: 3, ms: 5400, fr: 1,
    setup(sc) {
      const c = sc.members.reduce((a, m) => ({ x: a.x + m.gx / 3, y: a.y + m.gy / 3 }), { x: 0, y: 0 });
      const t = findRow(3, c.x, c.y, sc.members);
      return t && rowSpots(sc, t);
    },
    cues: [
      [0, (sc) => { sc.say(0, '다들 여기 봐!', 1200); sc.anim(0, 'act'); }],
      [1.2, (sc) => { sc.anim(0, null); sc.say(0, '하나, 둘…', 1100); }],
      [2.4, (sc) => sc.say(0, '셋!', 500)],
      [2.7, (sc) => { sc.d.flash = G.now(); for (let i = 0; i < 3; i++) sc.anim(i, 'cheer'); const c = handOf(sc.m(0)); sparks(c.x, c.y - 30, 10, ['#ffffff', '#ffe98a']); }],
      [3.9, (sc) => { sc.say(2, '잘 나왔다!', 1400); sc.say(1, '한 장 더!', 1400); }],
      [5.0, (sc) => { for (let i = 0; i < 3; i++) sc.anim(i, null); }]
    ],
    draw(sc) {
      if (sc.t > 4.6) return;
      const m = sc.m(0), h = headOf(m);
      blit(IMG.camera, m.x - 12 * G.CS, h.y - 3 * G.CS + (sc.t < 2.7 ? 0 : -G.CS)); // 셀카봉처럼 머리 위 왼쪽에 든 카메라
    },
    ui(sc) {
      if (sc.d.flash == null) return;
      const k = (G.now() - sc.d.flash) / 320;
      if (k > 1) return;
      const ms = sc.members;
      const x0 = Math.min(...ms.map((m) => m.x)) - 26 * G.CS, x1 = Math.max(...ms.map((m) => m.x)) + 26 * G.CS;
      const y0 = Math.min(...ms.map((m) => G.headTop(m))) - 22 * G.CS, y1 = Math.max(...ms.map((m) => m.y)) + 6 * G.CS;
      const a = G.screenOf(x0, y0), b = G.screenOf(x1, y1);
      const ctx = G.ctx;
      ctx.fillStyle = `rgba(255,255,255,${(0.85 * (1 - k)).toFixed(2)})`;
      const u = Math.max(2, Math.round(4 * G.dpr)); // 모서리를 계단으로 깎은 도트 사각형
      ctx.fillRect(a.x + u, a.y, b.x - a.x - 2 * u, b.y - a.y);
      ctx.fillRect(a.x, a.y + u, b.x - a.x, b.y - a.y - 2 * u);
    }
  },
  nap: {
    label: '같이 낮잠', n: 2, ms: 16000, fr: 2,
    setup(sc) {
      const seats = findSeatPair(['nap', 'relax'], sc.members);
      if (!seats) return null;
      sc.members.sort((a, b) => a.x - b.x);
      return seats;
    },
    cues: [
      [0, (sc) => { sc.anim(0, 'sleep'); sc.say(0, '쿨…', 1400); }],
      [0.8, (sc) => sc.anim(1, 'sleep')],
      [7.5, (sc) => sc.say(1, '음냐… 오 분만…', 1800)],
      [15.0, (sc) => { sc.anim(0, null); sc.anim(1, null); sc.say(0, '잘 잤다!', 1200); }]
    ],
    tick(sc) {
      if (sc.t > 15) return;
      for (let i = 0; i < 2; i++) {
        const z = sc.d.z || (sc.d.z = [[], []]);
        const due = Math.floor((sc.t + i * 0.7) / 1.4);
        if (due !== sc.d['zb' + i]) { sc.d['zb' + i] = due; const h = headOf(sc.m(i)); z[i].push({ x: h.x + 8 * G.CS, y: h.y, t0: sc.t }); }
        z[i] = z[i].filter((p) => sc.t - p.t0 < 2.2);
      }
    },
    draw(sc) {
      for (const list of sc.d.z || []) for (const p of list) {
        const k = (sc.t - p.t0) / 2.2;
        blit(IMG.z, p.x + Math.round(Math.sin(k * 6) * 3) + k * 10, p.y - k * 26, Math.min(1, (1 - k) * 2), k > 0.45 ? G.CS : 1);
      }
    }
  },
  // ── 단짝(친구) 전용: 먼저 한자리에 모인 뒤 같이 걸어가서 논다 ──
  buddy: {
    label: '단짝 휴식', n: 2, ms: 10000, fr: 2,
    setup(sc) {
      const acts = [['eat', 'drink', 'chat', 'relax'], ['relax', 'eat', 'chat', 'drink'], ['chat', 'relax', 'eat', 'drink']];
      const seats = findSeatPair(pick(acts), sc.members);
      if (!seats) return null;
      const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy })));
      const t = findRow(2, c.x, c.y, sc.members);
      if (!t) return null;
      const meet = rowSpots(sc, t);
      sc.next = (s, now) => walkTogether(s, now, seats, ['같이 가자!', '단짝끼리 쉬러 가자', '가자~'], ['좋아!', '나도 마침 쉬고 싶었어', '오예~']);
      const talk = pick(LINES.chat).flat();
      sc.ms = talk.length * 1900 + 3200;
      sc.cues = [
        [0.2, (s) => { s.d.heart = s.t; spawnHearts(s.m(0), 2); spawnHearts(s.m(1), 2); G.feed?.push({ text: `단짝 ${G.charName(s.m(0).data)} · ${G.charName(s.m(1).data)} 같이 휴식`, kind: 'social', memberId: s.m(0).id }); }],
        ...talk.map((line, i) => [1.2 + i * 1.9, (s) => s.say(i % 2, line, 1800)]),
        [1.2 + talk.length * 1.9, (s) => { s.d.heart = s.t; spawnHearts(s.m(0), 1); spawnHearts(s.m(1), 1); }]
      ];
      return meet;
    },
    draw(sc) {
      const k = sc.d.heart == null ? 99 : sc.t - sc.d.heart;
      const p = midOf(headOf(sc.m(0)), headOf(sc.m(1)));
      if (k < 1.6) blit(IMG.spark, p.x, p.y + 8 * G.CS, 1 - k / 1.6, G.CS);
      if (Math.floor(sc.t * 0.8) % 3 === 1) blit(IMG.heart, p.x, p.y + 2 * G.CS, 0.9, G.CS); // 둘 사이에 가끔 하트
    }
  },
  stroll: {
    label: '단짝 퇴근길', n: 2, ms: 6500, fr: 1,
    setup(sc) {
      const sp = W().spawn;
      const gate = sp && findRow(2, sp.tx, sp.ty + 1, sc.members, null, 6);
      if (!gate) return null;
      const c = midOf(...sc.members.map((m) => ({ x: m.gx, y: m.gy })));
      const t = findRow(2, c.x, c.y, sc.members);
      if (!t) return null;
      const meet = rowSpots(sc, t);
      sc.next = (s, now) => walkTogether(s, now, gate.map((tt, i) => tempSpot(s, i + 2, tt, i ? 'left' : 'right')), ['같이 나가자~', '퇴근길 같이 가자', '오늘도 수고했어'], ['좋아!', '그래그래', '밤바람 좋다']);
      sc.cues = [
        [0.3, (s) => { spawnHearts(s.m(0), 1); G.feed?.push({ text: `단짝 ${G.charName(s.m(0).data)} · ${G.charName(s.m(1).data)} 함께 나서는 중`, kind: 'social', memberId: s.m(0).id }); }],
        [1.0, (s) => s.say(0, pick(['내일 또 보자', '푹 쉬어~']), 1800)],
        [3.0, (s) => s.say(1, pick(['너도! 조심히 가', '응, 내일 봐~']), 1800)],
        [4.8, (s) => { s.d.heart = s.t; spawnHearts(s.m(1), 2); }]
      ];
      return meet;
    },
    draw(sc) { if (sc.d.heart != null && sc.t - sc.d.heart < 1.4) { const p = midOf(headOf(sc.m(0)), headOf(sc.m(1))); blit(IMG.heart, p.x, p.y + 2 * G.CS, 1 - (sc.t - sc.d.heart) / 1.4); } }
  },
  // 단짝이 길드를 나서는 길드원을 문 앞까지 배웅 (n=1)
  escort: {
    label: '배웅', n: 1, ms: 5200, fr: 0,
    setup(sc) {
      const sp = W().spawn;
      const t = sp && findRow(1, sp.tx, sp.ty + 1, sc.members, null, 6);
      return t && rowSpots(sc, t);
    },
    cues: [
      [0.5, (sc) => { sc.say(0, pick(['잘 가~ 조심히!', '수고했어, 또 보자', '다음에 또 같이 일하자']), 2200); spawnHearts(sc.m(0), 2); sc.anim(0, 'cheer'); }],
      [3.4, (sc) => sc.anim(0, null)]
    ]
  }
};
const KINDS = Object.keys(DEFS);

function makeScene(name, members) {
  const def = DEFS[name];
  const sc = {
    id: ++seq, name, def, members: [...members], spots: [], phase: 'gather', start: G.now(), playAt: 0, t: 0,
    ms: def.ms, cues: def.cues ? [...def.cues] : [], cueIdx: 0, d: {}, status: new Map(),
    m: (i) => sc.members[i],
    say: (i, text, ms) => { const m = sc.members[i]; if (m) say(m, text, ms); },
    anim(i, a) {
      const m = sc.members[i];
      if (!m || m.held) return;
      if (a) { if (!m.forceAnim || m.forceAnim === m._socAnim) { m.forceAnim = a; m._socAnim = a; } }
      else if (m._socAnim) { if (m.forceAnim === m._socAnim) delete m.forceAnim; delete m._socAnim; }
    }
  };
  return sc;
}
function startScene(name, members) {
  const now = G.now();
  const sc = makeScene(name, members);
  const spots = sc.def.setup(sc);
  if (!spots) return null;
  sc.spots = spots;
  sc.cues = (sc.cues.length ? sc.cues : sc.def.cues || []).slice().sort((a, b) => a[0] - b[0]);
  sc.members.forEach((m, i) => {
    sc.status.set(m.id, m.status);
    m._social = sc.id;
    m.nextChat = now + 60000; m.chatter = null;
    const s = spots[i];
    if (!s) return; // 제자리(예: 페어 프로그래밍의 책상 주인)
    if (m.spot && G.reserved.get(m.spot.id) === m.id && m.spot.id !== s.id) G.reserved.delete(m.spot.id);
    G.reserved.set(s.id, m.id);
    if (s.kind === 'social') usedTiles.add(`${s.tx},${s.ty}`);
    m.holdUntil = now + 40000;
    if (m.spot !== s) G.sendTo(m, s);
  });
  const inv = LINES.invite[name];
  if (inv) say(sc.members[0], pick(inv), 1800);
  scenes.push(sc);
  return sc;
}
function valid(sc) {
  return sc.members.every((m, i) => {
    if (!G.members.has(m.id) || m.leaving || m.held || m._social !== sc.id) return false;
    if (sc.status.get(m.id) !== m.status) return false; // 일하러 가야 하면 바로 끝낸다
    const s = sc.spots[i];
    if (s && m.spot !== s) return false; // 다른 플러그인(몬스터 방어 등)이 데려감
    if (!s && sc.name === 'pair' && !(m.atSpot && m.spot?.kind === 'desk')) return false;
    return true;
  });
}
function endScene(sc, ok) {
  const now = G.now();
  const i0 = scenes.indexOf(sc);
  if (i0 >= 0) scenes.splice(i0, 1);
  sc.members.forEach((m, i) => {
    sc.anim(i, null);
    if (m._social !== sc.id) return;
    delete m._social;
    m.nextChat = now + 8000;
    const s = sc.spots[i];
    if (!s) return;
    if (s.kind === 'social') usedTiles.delete(`${s.tx},${s.ty}`);
    if (m.spot !== s) return; // 이미 다른 데로 불려 갔으면 건드리지 않는다
    if (s.kind === 'social') {
      if (G.reserved.get(s.id) === m.id) G.reserved.delete(s.id);
      m.spot = null; m.atSpot = false;
    } else m.wanderAt = now + 4000; // 진짜 자리(의자·낮잠)는 잠깐 더 있다가 이동
    m.holdUntil = 0;
  });
  if (ok) addFriend(sc.members, sc.def.fr || 1);
  if (ok && sc.d.hadLose && sc.members.length === 2) addRival(sc.members[0], sc.members[1], 1, sc.def.label);
  G.assignSpots(now);
}
function updateScene(sc, dt, now) {
  if (!valid(sc)) { endScene(sc, false); return; }
  if (sc.phase === 'gather') {
    const ready = sc.members.every((m, i) => !sc.spots[i] || (m.atSpot && m.spot === sc.spots[i]));
    if (ready && sc.next) { // 2단계 장면(함께 걷기): 먼저 모인 뒤 같이 목적지로
      const nx = sc.next; sc.next = null;
      if (nx(sc, now)) return;
    }
    if (ready) {
      sc.phase = 'play'; sc.playAt = now;
      sc.members.forEach((m, i) => { if (sc.spots[i]) { m.holdUntil = now + sc.ms + 3000; if (sc.spots[i].kind === 'social') { m.face = 'down'; m.flip = sc.spots[i].dir === 'left'; } } });
    } else if (now - sc.start > 40000) { endScene(sc, false); return; }
    else return;
  }
  sc.t = (now - sc.playAt) / 1000;
  while (sc.cueIdx < sc.cues.length && sc.cues[sc.cueIdx][0] <= sc.t) { const fn = sc.cues[sc.cueIdx++][1]; fn(sc); }
  sc.def.tick?.(sc, dt);
  if (sc.d.lose != null) sc.d.hadLose = true;
  if (sc.t * 1000 >= sc.ms) endScene(sc, true);
}

// 2단계 장면의 둘째 걸음: 모여 있던 둘이 한꺼번에 목적지로 나란히 걷는다
function walkTogether(sc, now, spots, lines0, lines1) {
  if (!spots || spots.length < sc.members.length) return false;
  sc.members.sort((a, b) => a.x - b.x);
  sc.members.forEach((m, i) => {
    const old = sc.spots[i], s = spots[i];
    if (old && old.kind === 'social') { usedTiles.delete(`${old.tx},${old.ty}`); if (G.reserved.get(old.id) === m.id) G.reserved.delete(old.id); }
    G.reserved.set(s.id, m.id);
    if (s.kind === 'social') usedTiles.add(`${s.tx},${s.ty}`);
    m.holdUntil = now + 40000;
    m.spot = null; // sendTo가 현재 칸에서 새 길 계산
    G.sendTo(m, s);
  });
  sc.spots = spots.slice();
  sc.start = now;
  sc.say(0, pick(lines0), 1600); sc.say(1, pick(lines1), 1600);
  return true;
}

// 단짝 행동: 둘 다 쉬는 중이면 같이 쉬러 가고, 밤에는 같이 나서고, 한 쪽이 떠나면 배웅한다
const friendKey = (a, b) => friendship(a.id, b.id);
let nextFriendAt = 0;
function tryFriends(now) {
  if (isFighting()) return;
  const maxScenes = G.members.size >= 8 ? 3 : 2;
  if (scenes.length >= maxScenes) return;
  // 배웅: 떠나는 길드원에게 단짝이 있으면
  for (const m of G.members.values()) {
    if (!m.leaving || m._escorted || m.fade < 1) continue;
    const pool = [...G.members.values()].filter((o) => o !== m && !o.leaving && eligible(o, now) && friendKey(m, o) >= FRIEND_T);
    m._escorted = true;
    if (!pool.length) continue;
    pool.sort((a, b) => friendKey(m, b) - friendKey(m, a));
    if (startScene('escort', [pool[0]])) { G.feed?.push({ text: `단짝 ${G.charName(pool[0].data)}이(가) ${G.charName(m.data)} 배웅`, kind: 'social', memberId: pool[0].id }); return; }
  }
  const pool = [...G.members.values()].filter((m) => eligible(m, now));
  if (pool.length < 2) return;
  const pairs = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const f = friendKey(pool[i], pool[j]);
    if (f >= FRIEND_T) pairs.push({ a: pool[i], b: pool[j], f });
  }
  if (!pairs.length) { // 기준 미달이어도 지금 모인 쌍 중 가장 친한 쌍(최소 2점)은 단짝 취급
    let top = null;
    for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) { const f = friendKey(pool[i], pool[j]); if (f >= 2 && (!top || f > top.f)) top = { a: pool[i], b: pool[j], f }; }
    if (top) pairs.push(top);
  }
  if (!pairs.length) return;
  pairs.sort((x, y) => y.f - x.f);
  const pr = pairs[0];
  const night = !!G.daynight?.isNight?.();
  const kind = night ? 'stroll' : 'buddy';
  if (!startScene(kind, [pr.a, pr.b]) && night) startScene('buddy', [pr.a, pr.b]);
}

// 라이벌: 일을 거의 동시에 끝내면 경쟁 점수, 가까이 지나가면 "!!" 노려보기
const prevSt = new Map(), finishAt = new Map(), glareAt = new Map();
const glares = []; // { a, b, t0 }
const RIVAL_LINES = [['이번엔 내가 먼저 끝냈다', '흥, 다음엔 안 져'], ['또 너냐…', '그건 내가 할 말이야'], ['내 의뢰가 더 어려웠거든?', '변명은~'], ['오늘은 내가 이긴다', '두고 보자고'], ['저 녀석한텐 질 수 없지', '(노려보는 중)']];
function trackRivals(nowMs) {
  for (const m of G.members.values()) {
    const p = prevSt.get(m.id);
    if (p === 'working' && m.status === 'rest' && !m.leaving) {
      for (const [id, t] of finishAt) {
        const o = G.members.get(id);
        if (o && o !== m && nowMs - t < 8000 && !(glareAt.get(pairKey(m.id, id)) > nowMs)) { addRival(m, o, 1, '동시에 끝낸 작업'); glareAt.set(pairKey(m.id, id), nowMs + 1000); }
      }
      finishAt.set(m.id, nowMs);
    }
    prevSt.set(m.id, m.status);
  }
  for (const id of [...prevSt.keys()]) if (!G.members.has(id)) { prevSt.delete(id); finishAt.delete(id); }
  // 노려보기: 라이벌 둘이 가까이 있을 때 (일하는 중이 아니면)
  const list = [...G.members.values()].filter((m) => m.status === 'rest' && !m.leaving && !m.held && m.fade >= 1);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (rivalry(a.id, b.id) < RIVAL_T) continue;
    if (Math.hypot(a.gx - b.gx, a.gy - b.gy) > 2.6) continue;
    const k = pairKey(a.id, b.id);
    if ((glareAt.get(k) || 0) > nowMs) continue;
    glareAt.set(k, nowMs + (FAST ? 6000 : 30000 + Math.random() * 30000));
    const lines = pick(RIVAL_LINES);
    glares.push({ a, b, t0: nowMs });
    if (!says.has(a.id)) say(a, lines[0], 2000);
    setTimeout(() => { if (G.members.has(b.id) && !says.has(b.id)) say(b, lines[1], 2000); }, 900);
    const p = midOf(a, b); sparks(p.x, p.y - 20 * G.CS, 6, ['#e8574a', '#ffe98a', '#ffffff']);
    G.feed?.push({ text: `라이벌 ${G.charName(a.data)} · ${G.charName(b.data)} 마주침`, kind: 'social', memberId: a.id });
  }
}

// ── 자동으로 짝 짓기 ─────────────────────────────────────────────────
const isFighting = () => [...G.members.values()].some((m) => m.spot?.kind === 'fight');
function eligible(m, now) {
  return m.status === 'rest' && !m.held && !m.leaving && m.fade >= 1 && !m._social && !m.forceAnim
    && now >= m.holdUntil && m.atSpot && m.spot && m.spot.kind !== 'fight' && m.spot.kind !== 'exit';
}
function pickGroup(n, pool) {
  if (pool.length < n) return null;
  const pairs = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const a = pool[i], b = pool[j];
    const d = Math.hypot(a.gx - b.gx, a.gy - b.gy);
    pairs.push({ a, b, w: (1 + 0.35 * Math.min(20, friendship(a.id, b.id))) / (1 + d / 6) });
  }
  let r = Math.random() * pairs.reduce((s, p) => s + p.w, 0);
  const pr = pairs.find((p) => (r -= p.w) <= 0) || pairs[0];
  const g = [pr.a, pr.b];
  if (n === 3) {
    const rest = pool.filter((m) => !g.includes(m)).sort((x, y) => Math.hypot(x.gx - pr.a.gx, x.gy - pr.a.gy) - Math.hypot(y.gx - pr.a.gx, y.gy - pr.a.gy));
    if (!rest.length) return null;
    g.push(rest[0]);
  }
  return g;
}
function workerFor(helper) {
  const ws = [...G.members.values()].filter((m) => m.status === 'working' && m.atSpot && m.spot?.kind === 'desk' && !m._social && !m.held && !m.leaving);
  if (!ws.length) return null;
  const same = ws.filter((w) => G.raceOf(w.data) === G.raceOf(helper.data));
  return pick(same.length ? same : ws);
}
const WEIGHT = { chat: 3, hi5: 2, coffee: 2, rps: 2, arm: 1, pair: 1, spar: 1, gift: 1, selfie: 1, nap: 1, buddy: 0, stroll: 0, escort: 0 }; // 뒤 셋은 단짝 전용(tryFriends)
function trySchedule(now) {
  if (isFighting()) return;
  const pool = [...G.members.values()].filter((m) => eligible(m, now));
  const maxScenes = G.members.size >= 8 ? 3 : 2;
  if (scenes.length >= maxScenes || pool.length < 1) return;
  const order = [];
  const bag = KINDS.flatMap((k) => Array(WEIGHT[k] ?? 1).fill(k));
  while (order.length < 4) { const k = pick(bag); if (!order.includes(k)) order.push(k); }
  for (const k of order) {
    const def = DEFS[k];
    let group;
    if (def.needsWorker) { const h = pick(pool); const w = h && workerFor(h); group = w ? [h, w] : null; }
    else group = pickGroup(def.n, pool);
    if (!group) continue;
    if (startScene(k, group)) return;
  }
}
let nextAt = 0;

// ── 화면 UI: 말풍선·하트 ─────────────────────────────────────────────
function coreBubble(m, nowMs) {
  return nowMs < m.celebrateUntil || m.status === 'waiting' || m.status === 'error' || (m.status === 'working' && m.atSpot);
}
function drawSays(nowMs) {
  for (const [id, s] of says) {
    const m = G.members.get(id);
    if (!m || nowMs > s.until) { says.delete(id); continue; }
    if (m.fade < 0.5) continue;
    const p = G.screenOf(m.x, G.headTop(m));
    const off = coreBubble(m, nowMs) ? Math.round(26 * G.dpr) : 0;
    G.drawBubble(p.x, p.y - off, s.text, 'work');
  }
}

// ── 테스트·다른 모듈용 핸들 ──────────────────────────────────────────
const asMember = (x) => (typeof x === 'string' ? G.members.get(x) : x) || null;
G.social = {
  rivalOf, rivalry: (a, b) => rivalry(asMember(a)?.id ?? a, asMember(b)?.id ?? b),
  // 시험·다른 모듈용: 친밀도/라이벌 점수 직접 올리기
  befriend(a, b, n = 5) { const x = asMember(a), y = asMember(b); if (x && y) addFriend([x, y], n); },
  rival(a, b, n = 2, why = '시험') { const x = asMember(a), y = asMember(b); if (x && y) addRival(x, y, n, why); },
  saying: (id) => { const s = says.get(typeof id === 'string' ? id : id?.id); return !!s && G.now() < s.until; },
  glares,
  kinds: KINDS.map((k) => ({ name: k, label: DEFS[k].label, n: DEFS[k].n })),
  scenes,
  // 강제로 장면 시작: play('hi5', a, b[, c]) — a·b·c는 길드원 객체나 id. 빠지면 쉬는 길드원 중에서 고른다.
  play(name, a, b, c) {
    const def = DEFS[name];
    if (!def) throw Error(`없는 장면: ${name} (${KINDS.join(', ')})`);
    const now = G.now();
    let group = [a, b, c].map(asMember).filter(Boolean).slice(0, def.n);
    for (const m of group) if (m._social) { const s = scenes.find((x) => x.id === m._social); if (s) endScene(s, false); }
    const free = [...G.members.values()].filter((m) => !group.includes(m) && !m._social && !m.held && !m.leaving && m.status === 'rest');
    if (def.needsWorker) {
      if (!group[0]) group[0] = pick(free);
      if (!group[1]) group[1] = group[0] && workerFor(group[0]);
    } else while (group.length < def.n && free.length) group.push(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
    if (group.length < def.n || group.some((m) => !m)) return null;
    for (const m of group) { if (m.holdUntil > now && !def.needsWorker) m.holdUntil = 0; }
    const sc = startScene(name, group);
    return sc ? { id: sc.id, name, label: def.label, members: sc.members.map((m) => m.id) } : null;
  },
  stopAll() { for (const sc of [...scenes]) endScene(sc, false); },
  friendship, bestFriend,
  labelOf(id) { const m = G.members.get(id); const sc = m && scenes.find((s) => s.id === m._social); return sc ? `${sc.def.label} ${sc.phase === 'gather' ? '하러 가는 중' : '중'}` : null; }
};

export default {
  name: 'social',
  update(dt, nowMs) {
    for (const sc of [...scenes]) updateScene(sc, dt, nowMs);
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.life -= dt;
      if (h.life <= 0) { hearts.splice(i, 1); continue; }
      h.y += h.vy * dt;
    }
    trackRivals(nowMs);
    for (let i = glares.length - 1; i >= 0; i--) if (nowMs - glares[i].t0 > 1600) glares.splice(i, 1);
    if (!nextFriendAt) nextFriendAt = nowMs + (FAST ? 2000 : rnd(8000, 14000));
    if (nowMs > nextFriendAt) { nextFriendAt = nowMs + (FAST ? 4000 : rnd(18000, 34000)); try { tryFriends(nowMs); } catch (err) { console.error('social 단짝 오류', err); } }
    if (!nextAt) nextAt = nowMs + rnd(5000, 9000);
    if (nowMs > nextAt) { nextAt = nowMs + rnd(9000, 16000); try { trySchedule(nowMs); } catch (err) { console.error('social 짝 짓기 오류', err); } }
  },
  drawWorld(t, nowMs) {
    for (const sc of scenes) if (sc.phase === 'play') sc.def.draw?.(sc, t, nowMs);
    for (const g of glares) { // 라이벌 "!!" 스파크: 둘 머리 사이에서 깜빡
      if (!G.members.has(g.a.id) || !G.members.has(g.b.id)) continue;
      const k = (nowMs - g.t0) / 1600, p = midOf(headOf(g.a), headOf(g.b));
      if (Math.floor(nowMs / 140) % 2 || k < 0.2) blit(IMG.bang, p.x, p.y + 4 * G.CS, Math.min(1, (1 - k) * 2.5), G.CS + (k < 0.2 ? 1 : 0));
    }
    for (const h of hearts) {
      if (h.delay > 0) continue;
      blit(IMG.heart, h.x + Math.round(Math.sin((h.max - h.life) * 5 + h.sway) * 3), h.y, Math.min(1, (h.life / h.max) * 2.2));
    }
  },
  drawUI(t, nowMs) {
    for (const sc of scenes) if (sc.phase === 'play') sc.def.ui?.(sc, t, nowMs);
    drawSays(nowMs);
  },
  onState() {
    // 상태가 바뀐 길드원(쉬다가 일하러 가는 등)의 장면은 다음 프레임 valid()에서 정리된다
  }
};
