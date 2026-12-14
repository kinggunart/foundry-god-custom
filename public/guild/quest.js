// 의뢰 게시판(guild.js 플러그인). 로비 게시판(map.json questBoard)에 의뢰서 쪽지가 붙고, 쉬는 길드원이 와서 읽고 한 장 떼어
// 정문 밖으로 외근을 나갔다가 보상(코인·전리품)을 들고 돌아온다. 가끔 다쳐서 오면 양호실로 간다(GUILD.play.hurt).
// 의뢰는 아래 TPL 표에서만 만든다(네트워크·AI 호출 없음). 저장: localStorage 'guild.quest'(?demo= 일 때 'guild.quest.demo').
// 진짜 일(작업·확인 요청·오류)이 생기거나 습격(GUILD.play.waveActive)이 시작되면 그 자리에서 바로 돌려보낸다.
// 쪽지는 게시판 앞면(+Y면, 2:1 기울기) 텍셀 좌표에 1배 도트로 찍는다: (X, Z) → (ox + 2(X − plane), oy + X + plane − Z − 1) 과 (+1, +1).
// 시험용: GUILD.quest = { list(), spawn(tplId?, rank?), take(memberId, questId?), open(), close(), parties() } · 주소 ?quest=fast (시간 1/5)
const G = () => window.GUILD;
const QS = new URLSearchParams(location.search);
const FAST = QS.get('quest') === 'fast';
const KEY = QS.get('demo') ? 'guild.quest.demo' : 'guild.quest';
const SP = FAST ? 0.2 : 1; // 시간 배율
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 의뢰 표 ─────────────────────────────────────────────────────────
// ranks: 나올 수 있는 등급, party: 둘이 가는 일이 잦음, risk: 다쳐서 올 확률(등급 보정 전)
const TPL = [
  { id: 'slime', name: '슬라임 퇴치', icon: 'slime', where: '동쪽 늪', ranks: ['D', 'C'], risk: 0.12, loot: ['슬라임 젤리', '끈적한 핵'], say: ['슬라임쯤이야', '젤리 좀 챙겨 올게'] },
  { id: 'herb', name: '약초 채집', icon: 'herb', where: '뒷산 숲', ranks: ['D', 'C'], risk: 0.05, loot: ['푸른 약초', '달빛 이끼'], say: ['산책 겸 다녀올게', '바구니 챙겨야지'] },
  { id: 'letter', name: '편지 배달', icon: 'letter', where: '옆 마을', ranks: ['D'], risk: 0.02, loot: ['답장 한 통', '감사 쿠키'], say: ['금방 다녀온다', '배달이면 자신 있지'] },
  { id: 'escort', name: '상인 호위', icon: 'coin', where: '남쪽 가도', ranks: ['C', 'B'], party: true, risk: 0.18, loot: ['향신료 한 봉', '상인 추천서'], say: ['마차 지키는 일이네', '보수가 짭짤해'] },
  { id: 'mine', name: '광산 조사', icon: 'pick', where: '버려진 광산', ranks: ['C', 'B', 'A'], risk: 0.25, loot: ['푸른 광석', '오래된 곡괭이'], say: ['광산 안쪽이 수상해', '횃불 챙겨야겠다'] },
  { id: 'wolf', name: '늑대 무리 소탕', icon: 'paw', where: '북쪽 고개', ranks: ['B', 'A'], party: true, risk: 0.3, loot: ['늑대 송곳니', '두꺼운 가죽'], say: ['무리라니 조심해야지', '둘이 가는 게 낫겠어'] },
  { id: 'bandit', name: '도적 토벌', icon: 'sword', where: '숲길 매복지', ranks: ['B', 'A'], party: true, risk: 0.3, loot: ['현상금 증서', '녹슨 단검'], say: ['도적 놈들, 기다려라', '현상금이 꽤 되네'] },
  { id: 'ruins', name: '유적 탐사', icon: 'map', where: '모래 유적', ranks: ['A', 'S'], party: true, risk: 0.35, loot: ['고대 금화', '금 간 석판'], say: ['지도가 낡았네…', '이건 큰 건이다'] }
];
const TPL_BY = Object.fromEntries(TPL.map((t) => [t.id, t]));
const RANKS = ['D', 'C', 'B', 'A', 'S'];
const RANK = { // 보상 코인, 외근 시간(초), 위험 보정
  D: { coin: 12, away: 26, risk: 0.6 }, C: { coin: 24, away: 34, risk: 1 }, B: { coin: 45, away: 44, risk: 1.2 },
  A: { coin: 80, away: 56, risk: 1.4 }, S: { coin: 140, away: 70, risk: 1.6 }
};
const MAX_OPEN = 6, MAX_PARTIES = 2;

// ── 도트(쪽지·아이콘) ───────────────────────────────────────────────
const PAL = {
  w: '#f1e6c8', s: '#d8c9a4', k: '#3a2414', p: '#a83c30', P: '#e8574a',
  g: '#5cb85a', G: '#b6ee8e', K: '#1f3a20', l: '#3c8040', L: '#7ed957', b: '#7a5532',
  y: '#e8b84e', Y: '#fff3a8', o: '#a8741c', m: '#8d96a6', M: '#c6ccd2', r: '#6b4a34',
  c: '#5a9ad0', C: '#2c5a82', t: '#d9b878', T: '#b8985a', R: '#d23c30', h: '#8e621e'
};
const ICON = {
  slime: ['.gg.', 'gGgg', 'gKgK', 'gggg'],
  herb: ['.l.L', 'lLl.', '.Ll.', '.b..'],
  letter: ['cccc', 'CccC', 'cCCc', 'cccc'],
  coin: ['.yy.', 'yYyy', 'yyyo', '.oo.'],
  pick: ['mmM.', '..b.', '.b..', 'b...'],
  paw: ['r..r', '.rr.', 'rrrr', '.rr.'],
  sword: ['...M', '..M.', 'hM..', '.h..'],
  map: ['tttt', 'tRtT', 'tTRt', 'tttt']
};
const RANK_COL = { D: '#8d96a6', C: '#5aa84a', B: '#3a6f9e', A: '#d65a48', S: '#e8b84e' };
// 쪽지 6텍셀 × 9줄: 핀 · 아이콘(4×4) · 글줄 · 등급 도장(오른쪽 아래 2×2)
function noteRows(icon) {
  const I = ICON[icon] || ICON.letter;
  const row = (j) => 'w' + I[j].replace(/\./g, 'w') + 's';
  return ['..pP..', 'wwwwww', row(0), row(1), row(2), row(3), 'wwwwws', 'wkkkSS', 'wwwsSS'];
}
// 기울어진 면에 맞춘 쪽지 그림(캐시): 텍셀 (i, j) → (2i, i + j) 과 (2i + 1, i + j + 1)
const noteCache = new Map();
function noteImg(icon, rank, lift = 0) {
  const k = icon + rank + lift;
  if (noteCache.has(k)) return noteCache.get(k);
  const rows = noteRows(icon), c = document.createElement('canvas');
  c.width = 12; c.height = 16;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = ch === 'S' ? RANK_COL[rank] : PAL[ch];
    if (ch === '.' || !col) return;
    x.fillStyle = col;
    x.fillRect(2 * i, i + j, 1, 1); x.fillRect(2 * i + 1, i + j + 1, 1, 1);
  }));
  noteCache.set(k, c);
  return c;
}
// 맵 위에 손에 든 쪽지·동전(1배 그림 → 캐릭터 배율 CS로 찍음)
function bake(rows) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const HELD = bake(['kkkk.', 'kwwkk', 'kwkwk', 'kwwwk', 'kwkwk', 'kkkkk']);
const COIN = bake(['.kkk.', 'kyYyk', 'kyoyk', 'kyyok', '.kkk.']);
const BITS = ['#f1e6c8', '#d8c9a4', '#ffffff'];

// ── 저장 ─────────────────────────────────────────────────────────────
// { seq, open: [{ id, tpl, rank, coin, away, slot, at }], log: [{ name, rank, who: [이름], coin, loot, hurt, at, fail }] }
function loadStore() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.open)) return { seq: v.seq || 0, open: v.open.filter((q) => TPL_BY[q.tpl]), log: Array.isArray(v.log) ? v.log.slice(0, 12) : [] }; } catch {}
  return { seq: 0, open: [], log: [] };
}
const store = loadStore();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ seq: store.seq, open: store.open.filter((q) => !q.taken).map(({ taken, ...q }) => q), log: store.log })); } catch {} };

// ── 게시판 ───────────────────────────────────────────────────────────
let QB = null, readSpots = [], ready = false;
const slotPos = (i) => { const s = QB.slots[i]; return { x: QB.ox + 2 * (s.x0 - QB.plane), y: QB.oy + s.x0 + QB.plane - s.zt - 1 }; };
function setup() {
  const g = G(), W = g?.WORLD;
  if (!W?.questBoard) return false;
  QB = W.questBoard;
  readSpots = QB.read.map((id) => W.spots.find((s) => s.id === id)).filter(Boolean);
  if (!readSpots.length) return false;
  g.ACT_LABEL.quest_away = '의뢰 외근 중';
  g.ACT_LABEL.quest = '의뢰 확인 중';
  // 빈 자리가 겹치지 않게 다시 맞춤(저장본 슬롯 정리)
  const used = new Set();
  for (const q of store.open) { if (q.slot == null || used.has(q.slot) || q.slot >= QB.slots.length) q.slot = freeSlot(used); used.add(q.slot); }
  store.open = store.open.filter((q) => q.slot != null);
  if (!store.open.length) for (let i = 0; i < 3; i++) post(true);
  G().ACTORS.add(boardActor);
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/guild/quest.css';
  document.head.appendChild(link);
  return true;
}
function freeSlot(used = new Set(store.open.map((q) => q.slot))) {
  const empty = QB.slots.map((_, i) => i).filter((i) => !used.has(i));
  return empty.length ? pick(empty) : null;
}
function makeQuest(tplId, rank) {
  const t = TPL_BY[tplId] || pick(TPL);
  const r = RANKS.includes(rank) ? rank : pick(t.ranks);
  const R = RANK[r];
  return { id: 'q' + (++store.seq), tpl: t.id, rank: r, coin: Math.round(R.coin * rnd(0.85, 1.2)), away: Math.round(R.away * rnd(0.85, 1.15)), slot: null, at: Date.now() };
}
const posts = []; // 새로 붙은 쪽지 반짝임 { slot, t0 }
function post(silent, tplId, rank) {
  if (store.open.length >= MAX_OPEN) return null;
  const slot = freeSlot();
  if (slot == null) return null;
  const q = makeQuest(tplId, rank);
  q.slot = slot;
  store.open.push(q);
  persist();
  if (!silent) {
    const now = performance.now();
    posts.push({ slot, t0: now });
    boardSay(`새 의뢰 · ${TPL_BY[q.tpl].name}`, 2600);
    try { G().feed?.push?.({ text: `의뢰 게시: ${TPL_BY[q.tpl].name} (${q.rank}급 · ${q.coin}코인)`, kind: 'info', gx: QB.tx + 1, gy: QB.ty + 0.5 }); } catch {}
  }
  renderPanel();
  return q;
}
let boardBubble = null;
const boardSay = (text, ms) => { boardBubble = { text, until: performance.now() + ms }; };

// 게시판 쪽지를 정적 스프라이트 바로 다음에 그리는 배우(깊이 정렬: spot.after = 게시판)
const boardActor = {
  gx: 0, gy: 0, x: 0, y: 0, atSpot: true, spot: { after: null },
  draw(t, nowMs) {
    if (!QB) return;
    const ctx = G().ctx;
    for (const q of store.open) {
      if (q.slot == null) continue;
      let lift = 0;
      if (q.wiggle && nowMs < q.wiggle) lift = Math.floor(nowMs / 120) % 2; // 읽는 동안 들썩
      const pp = posts.find((p) => p.slot === q.slot);
      if (pp && nowMs - pp.t0 < 500) lift = nowMs - pp.t0 < 250 ? 2 : 1; // 막 붙인 쪽지는 살짝 떠 있다가 붙음
      const p = slotPos(q.slot);
      ctx.drawImage(noteImg(TPL_BY[q.tpl].icon, q.rank), p.x, p.y - lift);
    }
  }
};
function syncActor() {
  const W = G().WORLD;
  boardActor.spot.after = QB.static;
  boardActor.gx = QB.tx + 1; boardActor.gy = QB.ty + 0.3;
  const [x, y] = W.toScreen(boardActor.gx, boardActor.gy);
  boardActor.x = x; boardActor.y = y;
}

// ── 길드원 자격 ──────────────────────────────────────────────────────
const BUSY = new Set(['working', 'waiting', 'waiting_user', 'error']);
const waveOn = () => { try { return !!G().play?.waveActive?.(); } catch { return false; } };
const injured = (m) => { try { return !!G().play?.injured?.(m); } catch { return false; } };
const TAG = 'quest';
function realBusy(m) { const st = m.data?.status, s2 = m.data?.state; return m.status !== 'rest' || BUSY.has(st) || BUSY.has(s2); }
function freeMember(m, now = performance.now()) {
  return !!m && !realBusy(m) && !m.data?.isSubagent && !m.leaving && !m.held && m.fade >= 1 && !m.forceAnim && !m._social
    && !injured(m) && m.spot?.kind !== 'exit' && now >= (m.celebrateUntil || 0) && now >= (m.holdUntil || 0) && !inParty(m);
}
// 퀘스트 도중 계속 데리고 있어도 되는지(아니면 즉시 돌려보냄)
const aborts = []; // 시험용: 최근 중단 이유
function whyNot(x) {
  const m = x.m, g = G();
  if (!g.members.has(m.id) || m.leaving) return '떠남';
  if (realBusy(m)) return '진짜 일';
  if (m._social !== TAG) return '다른 모듈(' + (m._social || '-') + ')';
  if (m.held && !x.parked) return '들어 옮김';
  if (!x.parked && m.spot?.id !== m._qSpot) return '자리 바뀜(' + (m.spot?.id || '-') + ')';
  return '';
}
const stillOk = (P, x) => { const w = whyNot(x); if (w) { aborts.unshift({ id: x.m.id, phase: P.phase, why: w }); aborts.length = Math.min(aborts.length, 10); } return !w; };

// ── 파티 진행 ────────────────────────────────────────────────────────
// phase: go(게시판으로) → read → take → out(정문 밖으로) → away(사라짐) → back(게시판으로 귀환) → report → 끝
const parties = [];
const inParty = (m) => parties.some((P) => P.ms.some((x) => x.m === m));
// 게시판 앞 두 자리는 한 파티만 쓴다(읽기 · 보고)
const AT_BOARD = new Set(['go', 'read', 'take', 'back', 'report']);
const boardBusy = (self) => parties.some((P) => P !== self && AT_BOARD.has(P.phase));
const say = (m, text, ms = 2400) => { const now = performance.now(); m.chatter = { text, until: now + ms }; m.nextChat = now + 1e9; };
function claim(m, spot, now) {
  const g = G();
  if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  if (spot.kind !== 'questx') {
    const holder = g.reserved.get(spot.id);
    if (holder && holder !== m.id) { const o = g.members.get(holder); if (o && o.spot?.id === spot.id && !inParty(o)) { o.spot = null; o.wanderAt = 0; } }
    g.reserved.set(spot.id, m.id);
  }
  m._social = TAG; m._qSpot = spot.id;
  m.holdUntil = now + 600000;
  m.nextChat = now + 1e9;
  g.sendTo(m, spot);
}
// 외근 길: 정문 → 정문에서 가장 가까운 마당의 어두운 가장자리(monsterSpawns)까지 걸어가 흐려지며 사라진다.
// 가장자리가 없으면 정문 바깥 칸에서 사라진다. 돌아올 때도 같은 곳에서 나타난다.
let edgeCache = null;
function roadEnd() {
  if (edgeCache) return edgeCache;
  const W = G().WORLD, d = W.gateDoor, [ox, oy] = d.from;
  const cand = (W.monsterSpawns || []).map((p) => [p.tx ?? p[0], p.ty ?? p[1]])
    .filter(([x, y]) => W.walkable(x, y) && Math.hypot(x - ox, y - oy) <= 14 && W.findPath(ox, oy, x, y))
    .sort((a, b) => Math.hypot(a[0] - ox, a[1] - oy) - Math.hypot(b[0] - ox, b[1] - oy));
  edgeCache = cand[0] || [ox, oy];
  return edgeCache;
}
function gateOut(i) {
  const [tx, ty] = roadEnd();
  return { id: 'qout' + i, kind: 'questx', tx, ty, gx: tx + 0.5 + (i ? 0.3 : -0.1), gy: ty + 0.5 + (i ? -0.3 : 0.1), pose: 'stand', face: 'down', dir: 'right', lift: 0, room: 'yard', act: null };
}
const awaySpot = (m) => ({ id: 'qaway_' + m.id, kind: 'questx', tx: 0, ty: 0, gx: -40, gy: -40, pose: 'stand', face: 'down', dir: 'right', lift: 0, room: 'yard', act: 'quest_away' });
function park(x) {
  const m = x.m, W = G().WORLD;
  x.parked = true; m.held = true;
  m.spot = awaySpot(m); m.atSpot = true; m.path = [];
  m.gx = -40; m.gy = -40; const [sx, sy] = W.toScreen(m.gx, m.gy); m.x = sx; m.y = sy;
  m.fade = 0;
}
function unpark(x, inside) { // inside = 정문 안쪽 칸(급히 돌아올 때), 아니면 외근 길 끝(어두운 가장자리)
  const m = x.m, W = G().WORLD, d = W.gateDoor;
  if (x.away) { // 맵 밖에 있던 길드원만 옮겨 놓는다(흐려지던 중이면 그 자리에서 다시 진해짐)
    const [tx, ty] = inside ? d.to : roadEnd();
    m.gx = tx + 0.5; m.gy = ty + 0.5; const [sx, sy] = W.toScreen(m.gx, m.gy); m.x = sx; m.y = sy;
    m.path = []; m.atSpot = false; m.fade = 0;
  }
  if (x.parked) delete m.held;
  x.parked = false; x.away = false; x.fadeAt = 0;
}
function release(x, now) {
  const m = x.m, g = G();
  if (x.parked) unpark(x, true);
  if (m._social === TAG) delete m._social;
  delete m._qSpot;
  if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  if (m.spot && (m.spot.kind === 'questx' || readSpots.includes(m.spot))) { m.spot = null; }
  m.holdUntil = 0; m.wanderAt = 0; m.nextChat = now + 6000 + Math.random() * 6000;
  if (m.forceAnim === 'cheer' && x.anim) delete m.forceAnim;
  x.done = true;
}
function startParty(q, ms, now) {
  const P = { q, ms: ms.map((m) => ({ m })), phase: 'go', t0: now, id: q.id };
  q.taken = true;
  P.ms.forEach((x, i) => claim(x.m, readSpots[i % readSpots.length], now));
  parties.push(P);
  renderPanel();
  return P;
}
function endParty(P, now, abort) {
  for (const x of P.ms) if (!x.done) release(x, now);
  const i = parties.indexOf(P);
  if (i >= 0) parties.splice(i, 1);
  if (abort && !P.paid) {
    const q = P.q;
    if (P.took) { // 쪽지를 뗀 뒤면 다시 붙인다
      q.taken = false; q.slot = freeSlot();
      if (q.slot != null && !store.open.includes(q)) store.open.push(q);
      if (q.slot != null) posts.push({ slot: q.slot, t0: now });
      try { G().feed?.push?.({ text: `외근 취소 → 의뢰 반납: ${TPL_BY[q.tpl].name}`, kind: 'idle' }); } catch {}
    } else q.taken = false;
    persist();
  }
  try { G().assignSpots(now); } catch {}
  renderPanel();
}
const names = (P) => P.ms.map((x) => G().charName(x.m.data));
const allAt = (P) => P.ms.every((x) => x.done || (x.m.atSpot && !x.m.path.length));
function coinBurst(m) {
  const g = G();
  for (let k = 0; k < 12; k++) g.spawn({ x: m.x + rnd(-6, 6), y: m.y - rnd(20, 34) * g.CS / 2, vx: rnd(-40, 40), vy: rnd(-80, -40), g: 160, life: 0.8, max: 0.8, c: k % 3 ? '#e8b84e' : '#fff3a8', s: 2 });
}
function paperBits(slot) {
  const g = G(), p = slotPos(slot);
  for (let k = 0; k < 6; k++) g.spawn({ x: p.x + rnd(0, 12), y: p.y + rnd(2, 10), vx: rnd(-18, 18), vy: rnd(-30, -6), g: 90, life: 0.55, max: 0.55, c: pick(BITS), s: 1 });
}
const pops = []; // 머리 위 동전 { m, t0 }

function stepParty(P, dt, now) {
  const g = G();
  // 습격·진짜 일 → 즉시 양보
  if (waveOn()) { aborts.unshift({ id: P.id, phase: P.phase, why: '습격' }); endParty(P, now, true); return; }
  for (const x of P.ms) if (!x.done && !stillOk(P, x)) {
    release(x, now);
    if (x.m.status !== 'rest' || BUSY.has(x.m.data?.status)) try { g.feed?.push?.({ text: `${g.charName(x.m.data)} 외근 중단 → 업무 복귀`, kind: 'work', memberId: x.m.id }); } catch {}
  }
  const live = P.ms.filter((x) => !x.done);
  if (!live.length) { endParty(P, now, true); return; }
  const lead = live[0].m, q = P.q, T = TPL_BY[q.tpl];
  const dtp = now - P.t0;
  switch (P.phase) {
    case 'go':
      if (allAt(P)) { P.phase = 'read'; P.t0 = now; q.wiggle = now + 2200 * Math.max(0.6, SP); say(lead, `${T.name}… ${q.rank}급이라`, 2200); }
      else if (dtp > 30000) endParty(P, now, true); // 길이 막힘
      break;
    case 'read':
      if (live[1] && dtp > 900 && !P.buddySaid) { P.buddySaid = true; say(live[1].m, pick(['같이 가자!', '나도 낄게', '둘이면 금방이지']), 2000); }
      if (dtp > 2300) {
        P.phase = 'take'; P.t0 = now; P.took = true;
        if (q.slot != null) paperBits(q.slot);
        store.open = store.open.filter((o) => o !== q); q.slot = null; persist();
        say(lead, pick(['이걸로 할게!', ...T.say]), 2000);
        lead.forceAnim = 'cheer'; live[0].anim = true;
        try { g.feed?.push?.({ text: `${names(P).join('·')} 외근 출발: ${T.name} (${q.rank}급)`, kind: 'event', memberId: lead.id, notable: q.rank === 'A' || q.rank === 'S' }); } catch {}
        renderPanel();
      }
      break;
    case 'take':
      if (dtp > 900) {
        if (lead.forceAnim === 'cheer') delete lead.forceAnim;
        P.phase = 'out'; P.t0 = now;
        live.forEach((x, i) => claim(x.m, gateOut(i), now));
      }
      break;
    case 'out':
      for (const x of live) {
        const m = x.m;
        if (x.away) continue;
        if (m.atSpot && !m.path.length) { // 외근 길 끝: 흐려지며 사라짐
          if (!x.fadeAt) { x.fadeAt = now; m.held = true; x.parked = true; }
          m.fade = Math.max(0, 1 - (now - x.fadeAt) / 450);
          if (m.fade <= 0) { park(x); x.away = true; }
        }
      }
      if (live.every((x) => x.away)) { P.phase = 'away'; P.t0 = now; P.until = now + q.away * 1000 * SP; renderPanel(); }
      else if (dtp > 40000) live.forEach((x) => { if (!x.away) { park(x); x.away = true; } });
      break;
    case 'away':
      for (const x of live) { x.m.fade = 0; x.m.holdUntil = now + 600000; }
      if (now >= P.until && boardBusy(P)) P.until = now + 3000; // 게시판 앞이 차 있으면 조금 늦게 귀환
      else if (now >= P.until) {
        P.phase = 'back'; P.t0 = now;
        // 결과 미리 정함
        const R = RANK[q.rank];
        P.hurt = live.map(() => Math.random() < T.risk * R.risk * 0.7);
        P.loot = Math.random() < 0.7 ? pick(T.loot) : null;
        live.forEach((x, i) => { unpark(x, false); x.fadeAt = 0; claim(x.m, readSpots[i % readSpots.length], now); });
      }
      break;
    case 'back':
      if (allAt(P)) {
        P.phase = 'report'; P.t0 = now; P.paid = true;
        // 보상: 길드 금고(코인) + 칭호 기록 + 소식
        try { g.play?.addCoin?.(q.coin); } catch {}
        for (const x of live) {
          try { g.titles?.record?.(x.m.id, 'quest', 1); if (q.rank === 'S') g.titles?.record?.(x.m.id, 'quest_s', 1); } catch {}
        }
        say(lead, `외근 완료! +${q.coin}코인`, 2600);
        lead.forceAnim = 'cheer'; live[0].anim = true;
        if (live[1]) { live[1].m.forceAnim = 'cheer'; live[1].anim = true; }
        live.forEach((x) => { coinBurst(x.m); pops.push({ m: x.m, t0: now }); });
        const hurtNames = live.filter((_, i) => P.hurt[i]).map((x) => g.charName(x.m.data));
        try { g.feed?.push?.({ text: `${names(P).join('·')} 귀환: ${T.name} 완료 +${q.coin}코인${P.loot ? ' · ' + P.loot : ''}${hurtNames.length ? ' (부상 ' + hurtNames.join('·') + ')' : ''}`, kind: 'done', memberId: lead.id, notable: q.rank === 'A' || q.rank === 'S' }); } catch {}
        store.log.unshift({ name: T.name, rank: q.rank, who: names(P), coin: q.coin, loot: P.loot, hurt: hurtNames, at: Date.now() });
        store.log.length = Math.min(store.log.length, 12);
        persist(); renderPanel();
      }
      else if (dtp > 40000) live.forEach((x) => { const s = readSpots[0]; x.m.gx = s.gx; x.m.gy = s.gy; x.m.path = []; x.m.atSpot = true; });
      break;
    case 'report':
      if (dtp > 1700 && !P.lootSaid) {
        P.lootSaid = true;
        for (const x of live) if (x.m.forceAnim === 'cheer') delete x.m.forceAnim;
        if (P.loot) say(lead, `전리품: ${P.loot}`, 2200);
        live.forEach((x, i) => { if (P.hurt[i] && !(P.loot && i === 0)) say(x.m, pick(['아야… 좀 다쳤어', '으, 팔이 욱신거려', '양호실 다녀올게']), 2400); });
      }
      if (dtp > 3800) {
        const hurt = live.filter((_, i) => P.hurt[i]).map((x) => x.m);
        endParty(P, now, false);
        for (const m of hurt) { say(m, '아야… 양호실 갈게', 2400); try { g.play?.hurt?.(m); } catch {} }
      }
      break;
  }
}

// ── 일정: 새 의뢰 게시 · 외근 배정 ───────────────────────────────────
let nextPost = 0, nextTake = 0;
function tryTake(now, forced) {
  const g = G();
  if (waveOn() || parties.length >= MAX_PARTIES || boardBusy()) return null;
  const open = store.open.filter((q) => !q.taken);
  if (!open.length) return null;
  const free = [...g.members.values()].filter((m) => freeMember(m, now));
  if (!free.length) return null;
  const lead = forced || pick(free);
  const q = pick(open);
  const T = TPL_BY[q.tpl];
  const ms = [lead];
  if (readSpots.length > 1 && (T.party ? Math.random() < 0.75 : Math.random() < 0.2)) {
    let buddy = null;
    try { const bf = g.social?.bestFriend?.(lead.id); const o = bf && g.members.get(bf.id); if (o && freeMember(o, now) && o !== lead) buddy = o; } catch {}
    if (!buddy) { const rest = free.filter((m) => m !== lead); if (rest.length) buddy = pick(rest); }
    if (buddy) ms.push(buddy);
  }
  return startParty(q, ms, now);
}

// ── 화면: 쪽지 반짝임 · 머리 위 동전 · 손에 든 쪽지 · 게시판 말풍선 ─────
function drawWorld(t, nowMs) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  ctx.imageSmoothingEnabled = false;
  for (let i = posts.length - 1; i >= 0; i--) {
    const p = posts[i], k = nowMs - p.t0;
    if (k > 900) { posts.splice(i, 1); continue; }
    if (Math.floor(k / 150) % 2) continue;
    const s = slotPos(p.slot); // 새 쪽지 네 귀퉁이 반짝
    ctx.fillStyle = '#fff3a8';
    for (const [dx, dy] of [[-2, -1], [13, 5], [-2, 10], [13, 16]]) ctx.fillRect(s.x + dx, s.y + dy, 1, 1);
  }
  for (const P of parties) {
    if (P.phase !== 'take' && P.phase !== 'out') continue;
    const x = P.ms[0];
    if (!x || x.done || x.parked || x.m.fade < 0.5) continue;
    const m = x.m, dir = m.flip ? -1 : 1;
    ctx.globalAlpha = m.fade;
    ctx.drawImage(HELD, Math.round(m.x + dir * 6 * CS - (HELD.width * CS) / 2), Math.round(m.y - 15 * CS), HELD.width * CS, HELD.height * CS);
    ctx.globalAlpha = 1;
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i], k = (nowMs - p.t0) / 1400;
    if (k >= 1 || !g.members.has(p.m.id)) { pops.splice(i, 1); continue; }
    const top = g.headTop(p.m) - 6 * CS - Math.round(k * 10) * 2;
    if (k > 0.75 && Math.floor(nowMs / 90) % 2) continue;
    ctx.drawImage(COIN, Math.round(p.m.x - (COIN.width * CS) / 2), top, COIN.width * CS, COIN.height * CS);
  }
}
function drawUI(t, nowMs) {
  if (!boardBubble || nowMs > boardBubble.until || !QB) return;
  const g = G(), p = g.screenOf(QB.x + QB.w / 2, QB.y + 2);
  g.drawBubble(p.x, p.y, boardBubble.text, 'chat', []);
}

// ── 게시판 누르면 열리는 판(테마 A) ──────────────────────────────────
let panel = null, panelOpen = false, lastRender = 0;
function mountPanel() {
  if (panel) return panel;
  panel = document.createElement('div');
  panel.className = 'plate qst';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '의뢰 게시판');
  panel.addEventListener('click', (e) => { if (e.target.closest('.qst-x')) closePanel(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && panelOpen) closePanel(); });
  document.body.appendChild(panel);
  return panel;
}
function openPanel() { mountPanel(); panelOpen = true; panel.hidden = false; renderPanel(true); }
function closePanel() { panelOpen = false; if (panel) panel.hidden = true; }
const rk = (r) => `<span class="qst-rk r-${r}">${r}</span>`;
const sec = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`; };
const PHASE = { go: '게시판으로 가는 중', read: '의뢰서 읽는 중', take: '의뢰서 떼는 중', out: '정문 나서는 중', away: '외근 중', back: '귀환 중', report: '보고 중' };
function renderPanel(force) {
  if (!panel || !panelOpen) return;
  const now = performance.now();
  if (!force && now - lastRender < 400) return;
  lastRender = now;
  const open = store.open.filter((q) => !q.taken).sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
  const row = (q) => { const T = TPL_BY[q.tpl]; return `<li>${rk(q.rank)}<span class="qst-nm"><b>${esc(T.name)}</b><i>${esc(T.where)} · 외근 약 ${sec(q.away * 1000 * SP)}</i></span><span class="qst-coin">${q.coin}<small>코인</small></span></li>`; };
  const prow = (P) => {
    const T = TPL_BY[P.q.tpl], left = P.phase === 'away' ? ` · ${sec(P.until - now)} 뒤 귀환` : '';
    return `<li>${rk(P.q.rank)}<span class="qst-nm"><b>${esc(T.name)}</b><i>${esc(names(P).join(' · '))} · ${PHASE[P.phase] || ''}${left}</i></span><span class="qst-coin">${P.q.coin}<small>코인</small></span></li>`;
  };
  const lrow = (L) => `<li>${rk(L.rank)}<span class="qst-nm"><b>${esc(L.name)}</b><i>${esc(L.who.join(' · '))}${L.loot ? ' · ' + esc(L.loot) : ''}${L.hurt?.length ? ' · <em>부상</em>' : ''}</i></span><span class="qst-coin">+${L.coin}<small>코인</small></span></li>`;
  panel.innerHTML = `
    <div class="qst-head"><b>의뢰 게시판</b><span>로비 · 쪽지 ${open.length}/${MAX_OPEN}</span><button class="btn-ink qst-x" type="button" aria-label="닫기">닫기</button></div>
    <h4>게시 중 <span>${open.length}</span></h4>
    <ul>${open.map(row).join('') || '<li class="qst-empty">붙은 의뢰가 없어요</li>'}</ul>
    <h4>외근 중 <span>${parties.length}</span></h4>
    <ul>${parties.map(prow).join('') || '<li class="qst-empty">나간 길드원이 없어요</li>'}</ul>
    <h4>최근 완료</h4>
    <ul>${store.log.slice(0, 4).map(lrow).join('') || '<li class="qst-empty">아직 없어요</li>'}</ul>`;
}
function boardHit(pos) {
  if (!QB) return false;
  const { x, y } = pos.world;
  return x >= QB.x + 4 && x <= QB.x + QB.w - 4 && y >= QB.y && y <= QB.y + QB.h - 6;
}

// ── 시험·다른 모듈용 ─────────────────────────────────────────────────
function expose() {
  const g = G();
  if (!g) return;
  g.quest = {
    list: () => ({
      open: store.open.filter((q) => !q.taken).map((q) => ({ id: q.id, name: TPL_BY[q.tpl].name, rank: q.rank, coin: q.coin, away: q.away, slot: q.slot })),
      active: parties.map((P) => ({ id: P.q.id, name: TPL_BY[P.q.tpl].name, rank: P.q.rank, phase: P.phase, members: P.ms.filter((x) => !x.done).map((x) => x.m.id), leftMs: P.phase === 'away' ? Math.round(P.until - performance.now()) : null })),
      log: store.log.slice()
    }),
    spawn: (tplId, rank) => { const q = post(false, tplId, rank); return q ? { id: q.id, name: TPL_BY[q.tpl].name, rank: q.rank, slot: q.slot } : null; },
    take: (memberId, questId) => {
      const m = typeof memberId === 'string' ? g.members.get(memberId) : memberId;
      const now = performance.now();
      if (!m) return { ok: false, why: '길드원 없음' };
      if (!freeMember(m, now)) return { ok: false, why: realBusy(m) ? '진짜 일 중' : injured(m) ? '다침' : inParty(m) ? '이미 외근' : '다른 일 중' };
      if (waveOn()) return { ok: false, why: '습격 중' };
      if (boardBusy()) return { ok: false, why: '게시판 앞에 다른 파티' };
      const q = questId ? store.open.find((o) => o.id === questId && !o.taken) : store.open.find((o) => !o.taken);
      if (!q) return { ok: false, why: '열린 의뢰 없음' };
      const P = startParty(q, [m], now);
      return { ok: true, quest: q.id, party: P.id };
    },
    aborts: () => aborts.slice(),
    parties: () => parties.map((P) => ({ id: P.id, phase: P.phase, members: P.ms.map((x) => x.m.id) })),
    open: openPanel, close: closePanel, TPL
  };
}
expose();

// ── 플러그인 ─────────────────────────────────────────────────────────
let grab = null;
export default {
  name: 'quest',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!g.quest) expose();
    if (!ready) { ready = setup(); if (!ready) return; nextPost = nowMs + rnd(30000, 50000) * SP; nextTake = nowMs + rnd(6000, 10000) * SP; }
    syncActor();
    for (const P of [...parties]) { try { stepParty(P, dt, nowMs); } catch (err) { console.error('quest 파티 오류', err); endParty(P, nowMs, true); } }
    if (nowMs > nextPost) { nextPost = nowMs + rnd(35000, 60000) * SP; if (!waveOn()) post(false); }
    if (nowMs > nextTake) { nextTake = nowMs + rnd(12000, 20000) * SP; tryTake(nowMs); }
    renderPanel();
  },
  drawWorld(t, nowMs) { if (ready) drawWorld(t, nowMs); },
  drawUI(t, nowMs) { if (ready) drawUI(t, nowMs); },
  pointerdown(e, pos) {
    if (!ready || !boardHit(pos)) return false;
    try { if (G().hitTest(pos.x, pos.y)) return false; } catch {} // 길드원을 누른 것이면 양보
    grab = { x: e.clientX, y: e.clientY };
    return true;
  },
  pointermove() {},
  pointerup(e) {
    if (!grab) return;
    const moved = Math.abs(e.clientX - grab.x) + Math.abs(e.clientY - grab.y) > 6;
    grab = null;
    if (!moved) (panelOpen ? closePanel() : openPanel());
  },
  onState() {
    // 상태가 바뀐 길드원은 다음 update의 stillOk()에서 바로 돌려보낸다
    if (!ready) return;
    const now = performance.now();
    for (const P of [...parties]) try { stepParty(P, 0, now); } catch {}
  }
};
