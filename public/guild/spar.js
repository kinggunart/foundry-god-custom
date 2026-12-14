// 대련실 플러그인: 자유로운 길드원 둘이 링에 올라 1:1로 겨루고, 나머지는 구경한다.
// 맵(map.json): spar { ring, a, b, watch[], board:{tx,ty,static} }. a·b 자리는 reserved(평소엔 아무도 안 감).
// 직업 역할(GUILD.play.roleOf)마다 싸우는 방식이 다르다: melee 연타 / ranged 뒤로 빠져 사격 / support 버프 후 일격 / tech 함정 설치.
// 상성: melee > ranged > support > tech > melee (×1.25). 근력(GUILD.train.power)이 곱해진다. 네트워크·AI 호출 없음(템플릿 대사).
// 공개: GUILD.spar = { start(aId?, bId?), record(m), active(), stats() }  /  ?spar=fast 로 자동 대련을 빠르게
import { BASE } from './tileworld.js';

const G = () => window.GUILD;
const Q = new URLSearchParams(location.search);
const FAST = Q.get('spar') === 'fast';
const DEMO = Q.get('demo');
const KEY = DEMO ? 'guild.spar.demo' : 'guild.spar';
const INK = '#1b1820';
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);

// ── 전적(localStorage) ───────────────────────────────────────────────
const store = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' && v.rec ? v : { rec: {} }; } catch { return { rec: {} }; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const idOf = (m) => (typeof m === 'string' ? m : m?.id);
const recOf = (m) => store.rec[idOf(m)] || { w: 0, l: 0, s: 0 };
const nameOf = (m) => { try { return G().charName(m.data); } catch { return m.id; } };

// ── 맵 준비 ─────────────────────────────────────────────────────────
let ready = false, cfg = null, spotA = null, spotB = null, watchSpots = [], boardPos = null, loading = false;
function init() {
  const g = G(), W = g?.WORLD;
  if (!W?.spots || !W.toScreen) return false;
  if (!cfg) {
    if (!loading) {
      loading = true;
      fetch(BASE + 'map.json').then((r) => r.json()).then((j) => { cfg = j.spar || false; }).catch(() => { cfg = false; });
    }
    return false;
  }
  if (cfg === false) return false;
  g.ACT_LABEL.spar = '대련 구경 중';
  g.CHATTER.spar = ['가라!', '좋은 승부다', '한 방 먹여!', '누가 이길까'];
  const by = (id) => W.spots.find((s) => s.id === id);
  spotA = by(cfg.a); spotB = by(cfg.b);
  watchSpots = (cfg.watch || []).map(by).filter(Boolean);
  if (!spotA || !spotB) return false;
  const st = cfg.board && W.statics.find((s) => s.id === cfg.board.static);
  if (st) boardPos = { x: st.x + (st.w || 40) / 2, y: st.y, w: st.w || 40, h: st.h || 42 };
  else if (cfg.board) { const [x, y] = W.toScreen(cfg.board.tx + 0.5, cfg.board.ty + 0.5); boardPos = { x, y: y - 30, w: 40, h: 42 }; }
  return true;
}

// ── 자격 ────────────────────────────────────────────────────────────
let duel = null, lastAbort = '';
const inDuel = (m) => !!duel && (duel.a.m === m || duel.b.m === m || duel.spec.some((s) => s.m === m));
function injured(m) { try { return !!G().play?.injured?.(m); } catch { return false; } }
function waveOn() { try { return !!G().play?.waveActive?.(); } catch { return false; } }
function freeMember(m) {
  const st = m.data?.status;
  return m.status === 'rest' && !(st === 'working' || st === 'waiting' || st === 'waiting_user' || st === 'error')
    && !m.leaving && !m.held && m.fade >= 1 && !m.forceAnim && !m._social && !m.data?.isSubagent && !injured(m) && !inDuel(m)
    && !(m.spot?.kind === 'exit');
}
const freeList = () => [...G().members.values()].filter(freeMember);
function staysFit(m) { // 대련 도중에도 계속 조건이 맞는지
  const st = m.data?.status;
  return G().members.has(m.id) && !m.leaving && !m.held && m.status !== 'working' && m.status !== 'waiting' && m.status !== 'error'
    && !(st === 'working' || st === 'waiting' || st === 'waiting_user' || st === 'error') && !injured(m);
}

// ── 이펙트 ──────────────────────────────────────────────────────────
const pops = [], shots = [], flashes = [], traps = [], bolts = [];
function sparks(x, y, n = 5, cols = ['#fff3a8', '#ffffff']) {
  const g = G();
  for (let i = 0; i < n; i++) g.spawn({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-60, 60), vy: rnd(-65, -10), g: 80, life: 0.32, max: 0.32, c: pickOne(cols), s: 2 });
}
function glitter(m, n = 3) {
  const g = G();
  for (let i = 0; i < n; i++) g.spawn({ x: m.x + rnd(-9, 9), y: m.y - rnd(2, 30), vx: rnd(-6, 6), vy: rnd(-26, -10), g: 0, life: 0.7, max: 0.7, c: pickOne(['#f2c14e', '#fff3a8', '#ffffff']), s: 2 });
}
const chest = (m) => (m.y + G().headTop(m)) / 2 + 2;
function say(m, text, ms = 2200) { const now = performance.now(); m.chatter = { text, until: now + ms }; m.nextChat = now + 9000; }

// ── 싸움 계산 ───────────────────────────────────────────────────────
const BEATS = { melee: 'ranged', ranged: 'support', support: 'tech', tech: 'melee' };
const ROLE_TXT = { melee: '연타', ranged: '사격', support: '강화', tech: '함정' };
const roleOf = (m) => { try { return G().play?.roleOf?.(m) || 'melee'; } catch { return 'melee'; } };
const powerOf = (m) => { try { return G().train?.power?.(m) || 1; } catch { return 1; } };
const HP = 50;
// 한 턴 구성: dur(초), 이동(tile, 상대 쪽이 +) 키프레임, 동작 구간, 이벤트
const PLAN = {
  melee: { dur: 1.9, mv: [[0, 0], [0.28, 0.95], [0.52, 0.95], [0.66, 1.08], [1.1, 1.0], [1.5, 0]], act: [[0.12, 0.45], [0.55, 0.95]], ev: [[0.32, 'hit', 0.7], [0.7, 'hit', 0.6]] },
  ranged: { dur: 2.0, mv: [[0, 0], [0.25, -0.65], [1.1, -0.65], [1.6, 0]], act: [[0.3, 0.75]], ev: [[0.45, 'shoot'], [0.85, 'hit', 1.0]] },
  support: { dur: 2.4, mv: [[0, 0], [1.0, 0], [1.25, 0.95], [1.7, 0.95], [2.1, 0]], cheer: [[0, 0.95]], act: [[1.1, 1.65]], ev: [[0.05, 'buff'], [0.45, 'buff2'], [1.3, 'hit', 1.25]] },
  tech: { dur: 2.3, mv: [[0, 0]], act: [[0.05, 0.5], [1.15, 1.45]], ev: [[0.3, 'trap'], [1.25, 'zap'], [1.3, 'hit', 1.15], [1.75, 'untrap']] }
};
function kf(tt, arr) {
  if (tt <= arr[0][0]) return arr[0][1];
  for (let i = 1; i < arr.length; i++) {
    if (tt <= arr[i][0]) { const [t0, v0] = arr[i - 1], [t1, v1] = arr[i]; return v0 + (v1 - v0) * ease((tt - t0) / (t1 - t0)); }
  }
  return arr[arr.length - 1][1];
}
const inSpan = (tt, spans) => !!spans && spans.some(([a, b]) => tt >= a && tt < b);

function mkSide(m, spot, sgn) {
  return { m, spot, sgn, hp: HP, role: roleOf(m), pw: powerOf(m), home: { gx: spot.gx, gy: spot.gy }, kb: null, dodge: null, lunge: 0, buff: false, combo: 0 };
}

function startDuel(am, bm, manual = false, tnRef = null) {
  const g = G(), now = performance.now();
  if (duel || !ready || am === bm) return false;
  if (waveOn()) return false;
  const a = mkSide(am, spotA, +1), b = mkSide(bm, spotB, -1);
  duel = { a, b, spec: [], phase: 'gather', t0: now, phaseAt: now, turns: 0, turn: null, nextTurnAt: 0, manual, winner: null, endReason: '', tn: tnRef };
  for (const [s, m] of [[spotA, am], [spotB, bm]]) {
    if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
    g.reserved.set(s.id, m.id);
    delete m.forceAnim;
    m.holdUntil = now + 120000; m.wanderAt = now + 120000;
    g.sendTo(m, s);
  }
  say(am, '달려간다!', 2000); say(bm, '달려간다!', 2000);
  for (const m of [am, bm]) pops.push({ wx: m.x, wy: g.headTop(m) - 4, text: '달려간다!', col: '#f2c14e', t0: now });
  // 구경꾼: 쉬는 다른 길드원 1~3명을 구경 자리로
  const others = freeList().filter((m) => m !== am && m !== bm);
  const seats = watchSpots.filter((s) => !g.reserved.has(s.id));
  const want = Math.min(seats.length, others.length, 1 + Math.floor(Math.random() * 3));
  for (let i = 0; i < want; i++) {
    const k = g.traits?.sparIndex?.(others) ?? Math.floor(Math.random() * others.length), m = others.splice(k, 1)[0], s = seats.shift();
    if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
    g.reserved.set(s.id, m.id);
    m.holdUntil = now + 120000; m.wanderAt = now + 120000;
    g.sendTo(m, s);
    duel.spec.push({ m, spot: s, cheerAt: 0, saidAt: 0 });
  }
  // 이미 구경 자리에 앉아 있는 사람도 같이 환호
  for (const m of g.members.values()) if (m.spot?.act === 'spar' && m.atSpot && !duel.spec.some((s) => s.m === m) && m !== am && m !== bm && freeMember(m)) duel.spec.push({ m, spot: m.spot, cheerAt: 0, saidAt: 0, own: true });
  if (!tnRef) g.feed?.push?.({ text: `대련 시작: ${nameOf(am)} vs ${nameOf(bm)}`, kind: 'event', memberId: am.id, ...ringCenter(), notable: true });
  return true;
}
function ringCenter() {
  if (!spotA || !spotB) return {};
  return { gx: (spotA.gx + spotB.gx) / 2, gy: (spotA.gy + spotB.gy) / 2 };
}

function release(m, keepReserved) {
  const g = G();
  if (!m) return;
  for (const [id, who] of [...g.reserved]) if (who === m.id) g.reserved.delete(id);
  m.spot = null; m.holdUntil = 0; m.wanderAt = 0; m.atSpot = false;
  if (m.forceAnim) delete m.forceAnim;
}
function abortDuel(why) {
  lastAbort = why;
  if (!duel) return;
  const tnRef = duel.tn, ida = duel.a.m.id, idb = duel.b.m.id;
  const all = [duel.a, duel.b];
  for (const s of all) { if (s.m && G().members.has(s.m.id)) { s.m.gx = s.home.gx; s.m.gy = s.home.gy; const [x, y] = G().WORLD.toScreen(s.m.gx, s.m.gy); s.m.x = x; s.m.y = y; } }
  for (const o of [duel.a.m, duel.b.m, ...duel.spec.map((s) => s.m)]) { if (o && G().members.has(o.id)) release(o); }
  duel = null;
  if (tnRef) tnAborted(tnRef, ida, idb, why);
}

// 걷는 중인 길드원을 더 빠르게 달리게 한다(순간이동 없이 경로를 따라 추가 이동)
function boost(m, dt, mul, now) {
  const g = G();
  if (!m.path?.length || m.held) return;
  let extra = 1.6 * mul * dt;
  while (extra > 0 && m.path.length) {
    const st = m.path[0], dx = st.gx - m.gx, dy = st.gy - m.gy, d = Math.hypot(dx, dy);
    if (d <= extra) {
      extra -= d; m.gx = st.gx; m.gy = st.gy; m.path.shift();
      if (st.final) { m.atSpot = true; if (m.spot) { m.face = m.spot.face || 'down'; m.flip = m.spot.dir === 'left'; } break; }
    } else { m.gx += (dx / d) * extra; m.gy += (dy / d) * extra; extra = 0; }
  }
  const [x, y] = g.WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y;
  if (now - (m._dustAt || 0) > 90) { m._dustAt = now; g.spawn({ x: m.x + rnd(-3, 3), y: m.y - 1, vx: rnd(-10, 10), vy: rnd(-14, -4), g: 20, life: 0.35, max: 0.35, c: '#d8cfb8', s: 2 }); }
}

// ── 턴 진행 ─────────────────────────────────────────────────────────
function beginTurn(now) {
  const d = duel;
  const att = d.turns % 2 === 0 ? d.first : d.first === d.a ? d.b : d.a;
  const def = att === d.a ? d.b : d.a;
  const plan = PLAN[att.role] || PLAN.melee;
  d.turn = { att, def, plan, t0: now, fired: new Set(), miss: Math.random() < 0.1, crit: Math.random() < 0.13, trapId: 0 };
  d.turns++;
  att.buff = false; att.combo = 0;
}
function damage(att, def, k, crit) {
  const adv = BEATS[att.role] === def.role ? 1.25 : 1;
  let n = rnd(8, 13) * adv * (att.pw / Math.sqrt(def.pw)) * k * (att.buff ? 1.2 : 1) * (crit ? 1.8 : 1);
  return Math.max(1, Math.round(n));
}
function applyHit(T, k, now, zap) {
  const { att, def } = T;
  const cx = def.m.x, cy = chest(def.m);
  if (T.miss) {
    def.dodge = { t0: now };
    pops.push({ wx: cx, wy: G().headTop(def.m) - 4, text: '빗나감', col: '#cfd6dd', t0: now });
    return;
  }
  const crit = T.crit && !T.critUsed; if (crit) T.critUsed = true;
  const n = damage(att, def, k, crit);
  def.hp = Math.max(0, def.hp - n);
  def.kb = { t0: now, amt: crit ? 1.0 : 0.7 };
  flashes.push({ x: cx, y: cy, t0: now, big: crit });
  sparks(cx, cy, crit ? 9 : 5, crit ? ['#f2c14e', '#fff3a8', '#ffffff'] : ['#fff3a8', '#ffffff']);
  pops.push({ wx: cx + rnd(-5, 5), wy: G().headTop(def.m) - 2, text: crit ? `${n}!` : String(n), col: crit ? '#f2c14e' : '#ffffff', t0: now, big: crit });
  def.m.forceAnim = 'idle';
  for (const s of duel.spec) if (s.m.atSpot && Math.random() < 0.5 && now > s.cheerAt) { s.cheerAt = now + 1000; s.m.forceAnim = 'cheer'; if (now - s.saidAt > 4000 && Math.random() < 0.5) { s.saidAt = now; say(s.m, pickOne(['와!', '좋은 한 방!', '아야…', '끝내 줘!', '어어어!']), 1500); } }
}
function fire(T, e, now) {
  const [, kind, k] = e, { att, def } = T, g = G();
  if (kind === 'hit') {
    const first = !T.hitOnce; T.hitOnce = true;
    if (att.role === 'melee') sparks(att.m.x + att.sgn * 8, chest(att.m), 3);
    applyHit(T, k || 1, now);
    void first;
  } else if (kind === 'shoot') {
    shots.push({ from: att.m, to: def.m, x0: att.m.x + att.sgn * 8, y0: chest(att.m), t0: now, dur: 400, T });
  } else if (kind === 'buff' || kind === 'buff2') {
    att.buff = true;
    for (let i = 0; i < 8; i++) g.spawn({ x: att.m.x + rnd(-10, 10), y: att.m.y - rnd(0, 30), vx: rnd(-8, 8), vy: rnd(-34, -14), g: 0, life: 0.8, max: 0.8, c: pickOne(['#f2c14e', '#fff3a8', '#ffffff', '#9ad0a0']), s: 2 });
    if (kind === 'buff') pops.push({ wx: att.m.x, wy: g.headTop(att.m) - 2, text: '공격 UP', col: '#9ad0a0', t0: now });
  } else if (kind === 'trap') {
    const mx = (att.m.gx + def.m.gx) / 2 + (def.sgn > 0 ? -0.15 : 0.15);
    const [x, y] = g.WORLD.toScreen(mx, def.m.gy);
    T.trap = { x, y, t0: now, die: 0 };
    traps.push(T.trap);
  } else if (kind === 'zap') {
    if (T.trap) bolts.push({ x0: T.trap.x, y0: T.trap.y - 8, def: def.m, t0: now, dur: 220 });
  } else if (kind === 'untrap') {
    if (T.trap) { T.trap.die = now; sparks(T.trap.x, T.trap.y - 4, 5, ['#ffffff', '#a8c8e8']); }
  }
}

// 몸 움직임(매 프레임): 홈 위치 + 돌진 + 넉백 + 회피
function place(s, now, T) {
  const m = s.m;
  let lunge = 0;
  if (T && T.att === s) lunge = kf((now - T.t0) / 1000, T.plan.mv);
  let kb = 0, sideStep = 0;
  if (s.kb) {
    const a = (now - s.kb.t0) / 1000;
    if (a < 0.45) kb = s.kb.amt * (a < 0.1 ? a / 0.1 : 1 - (a - 0.1) / 0.35); else s.kb = null;
  }
  if (s.dodge) {
    const a = (now - s.dodge.t0) / 1000;
    if (a < 0.5) sideStep = Math.sin((a / 0.5) * Math.PI) * 0.45; else s.dodge = null;
  }
  m.gx = s.home.gx + s.sgn * lunge - s.sgn * kb - 0.0;
  m.gy = s.home.gy + sideStep;
  const [x, y] = G().WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y;
  m.path = []; m.atSpot = true;
  m.face = 'side'; m.sideUp = false; m.flip = s.sgn < 0;
}

function pose(T, now) {
  const tt = T ? (now - T.t0) / 1000 : 0;
  const s = T?.att;
  if (s) {
    if (inSpan(tt, T.plan.cheer)) s.m.forceAnim = 'cheer';
    else if (inSpan(tt, T.plan.act)) s.m.forceAnim = 'act';
    else if (s.m.forceAnim !== 'idle') s.m.forceAnim = 'idle';
    if (T.plan.cheer && inSpan(tt, T.plan.cheer) && Math.random() < 0.3) glitter(s.m, 1);
  }
}

function judge(now) {
  const d = duel;
  const A = d.a, B = d.b;
  let w = A.hp > B.hp ? A : B.hp > A.hp ? B : Math.random() < 0.5 ? A : B;
  const lose = w === A ? B : A;
  d.winner = w; d.loser = lose;
  // 전적
  const rw = (store.rec[w.m.id] ||= { w: 0, l: 0, s: 0 }), rl = (store.rec[lose.m.id] ||= { w: 0, l: 0, s: 0 });
  rw.w++; rw.s++; rl.l++; rl.s = 0;
  store.names = store.names || {}; store.names[w.m.id] = nameOf(w.m); store.names[lose.m.id] = nameOf(lose.m);
  save();
  const T = G().titles;
  try { T?.record?.(w.m.id, 'spar_win'); T?.record?.(w.m.id, 'spar_streak', rw.s); } catch {}
  if (d.tn) tnResult(d.tn, w.m.id, lose.m.id);
  const close = w.hp <= HP * 0.3;
  try { if (close) G().social?.rival?.(w.m, lose.m, 1, '대련 접전'); else G().social?.befriend?.(w.m, lose.m, 1); } catch {}
  const streakTxt = rw.s >= 2 ? ` (${rw.s}연승)` : '';
  G().feed?.push?.({ text: `대련 결과: ${nameOf(w.m)} 승 · ${nameOf(lose.m)} 패${streakTxt}`, kind: 'event', memberId: w.m.id, ...ringCenter() });
  board = { name: nameOf(w.m), w: rw.w, l: rw.l, s: rw.s, t0: now, until: now + 15000 };
  w.m.forceAnim = 'cheer'; lose.m.forceAnim = 'idle';
  say(w.m, '이겼다!', 3200);
  for (const s of d.spec) { s.m.forceAnim = 'cheer'; }
  d.phase = 'end'; d.phaseAt = now; d.sighed = false;
}

// ── 메인 루프 ───────────────────────────────────────────────────────
let board = null;
function update(now, dt) {
  const d = duel;
  if (!d) return;
  const g = G();
  const fighters = [d.a, d.b];
  // 중간에 조건이 깨지면(침략·일 시작·부상·이탈) 중단
  if (d.phase !== 'end' && (waveOn() || fighters.some((s) => !staysFit(s.m)))) { abortDuel(waveOn() ? '침략' : '조건: ' + fighters.map((s) => s.m.id + ':' + s.m.status + ':' + (s.m.data?.status || '') + ':' + injured(s.m)).join(',')); return; }
  d.spec = d.spec.filter((s) => g.members.has(s.m.id) && !s.m.leaving && staysFit(s.m));
  // 구경꾼은 도착이 늦어도 된다: 본경기 중에도 달려와서 합류한다
  if (d.phase === 'gather') for (const s of fighters) boost(s.m, dt, now - d.t0 > 5000 ? 8 : now - d.t0 > 3500 ? 4 : 1.6, now);
  for (const s of d.spec) { boost(s.m, dt, 1.6, now); if (s.m.atSpot && !s.m.path.length && !s.m.forceAnim) s.m.forceAnim = 'idle'; }
  if (d.phase === 'gather') {
    if (now - (d.reassertAt || 0) > 1500) { // 다른 플러그인이 자리를 바꿔 놓으면 다시 보낸다
      d.reassertAt = now;
      for (const s of [...fighters, ...d.spec]) {
        if (s.m.spot !== s.spot && !s.m.held) { g.reserved.set(s.spot.id, s.m.id); s.m.holdUntil = now + 120000; s.m.wanderAt = now + 120000; delete s.m.forceAnim; g.sendTo(s.m, s.spot); }
      }
    }
    const arrived = fighters.every((s) => s.m.atSpot && !s.m.path.length && s.m.spot === s.spot);
    if (arrived) {
      if (!d.arrivedAt) { d.arrivedAt = now; for (const s of fighters) { s.m.face = 'side'; s.m.flip = s.sgn < 0; s.m.sideUp = false; s.m.forceAnim = 'idle'; } say(d.b.m, '좋아!', 1200); }
      if (now - d.arrivedAt > 400) {
        d.phase = 'bout'; d.phaseAt = now; d.first = Math.random() < 0.5 ? d.a : d.b; d.nextTurnAt = now + 300;
        pops.push({ wx: (d.a.m.x + d.b.m.x) / 2, wy: Math.min(g.headTop(d.a.m), g.headTop(d.b.m)) - 12, text: '시작!', col: '#f2c14e', t0: now, big: true });
      }
    } else if (now - d.t0 > 90000) { abortDuel('지각'); return; }
    return;
  }
  if (d.phase === 'bout') {
    let T = d.turn;
    if (!T && now >= d.nextTurnAt) { beginTurn(now); T = d.turn; }
    if (T) {
      const tt = (now - T.t0) / 1000;
      for (const e of T.plan.ev) if (tt >= e[0] && !T.fired.has(e)) { T.fired.add(e); fire(T, e, now); }
      pose(T, now);
      if (tt >= T.plan.dur) { d.turn = null; d.nextTurnAt = now + 250; T.att.m.forceAnim = 'idle'; }
    }
    for (const s of fighters) place(s, now, d.turn);
    for (const s of d.spec) if (s.cheerAt && now > s.cheerAt + 900) { s.cheerAt = 0; s.m.forceAnim = 'idle'; }
    // 종료 조건: KO(맞은 뒤 잠깐 뒤) 또는 12턴 또는 25초
    const ko = fighters.some((s) => s.hp <= 0);
    if (ko && !d.koAt) d.koAt = now;
    if ((d.koAt && now - d.koAt > 700) || (!d.turn && d.turns >= 12) || now - d.phaseAt > 26000) { d.turn = null; for (const s of fighters) s.m.forceAnim = 'idle'; judge(now); }
    return;
  }
  if (d.phase === 'end') {
    for (const s of fighters) place(s, now, null);
    const el = now - d.phaseAt;
    if (!d.sighed && el > 900) { d.sighed = true; say(d.loser.m, pickOne(['다음엔 안 져…', '한 판 더…', '분하다…']), 2800); d.loser.m.forceAnim = 'idle'; }
    if (el < 2600 && Math.random() < 0.15) glitter(d.winner.m, 1);
    if (el > 4200) {
      const lm = d.loser.m, spec = d.spec;
      for (const s of fighters) { s.m.gx = s.home.gx; s.m.gy = s.home.gy; }
      for (const o of [d.a.m, d.b.m, ...spec.map((s) => s.m)]) release(o);
      duel = null;
      if (!d.tn && Math.random() < 0.5) { try { g.train?.send?.(lm); } catch {} } // 진 쪽은 가끔 훈련장으로
    }
  }
}

// ── 자동 대련 ───────────────────────────────────────────────────────
let nextAutoAt = 0;
function pickPair() {
  const list = freeList();
  if (list.length < 2) return null;
  const S = G().social;
  let tot = 0; const pairs = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    let w = 1;
    try { if ((S?.rivalry?.(list[i], list[j]) || 0) >= 2) w = 3; } catch {}
    pairs.push([list[i], list[j], w]); tot += w;
  }
  let r = Math.random() * tot;
  for (const p of pairs) { r -= p[2]; if (r <= 0) return Math.random() < 0.5 ? [p[0], p[1]] : [p[1], p[0]]; }
  return pairs.length ? [pairs[0][0], pairs[0][1]] : null;
}
const autoGap = () => (FAST ? rnd(6000, 10000) : rnd(60000, 120000));

// ── 토너먼트(단판 토너먼트: 4명 또는 8명이 링에서 연속 대련) ─────────────
// 쉬는 길드원 4/8명을 전적 순으로 시드 배정 → 링에서 한 경기씩. 경기 사이에 일을 받으면 기권패, 침략이면 잠시 멈춘다.
let tn = null, nextTnAt = 0, tnBanner = null;
const tnBusy = () => !!tn && tn.phase !== 'done';
const TN_ROUND = { 2: '결승', 4: '4강', 8: '8강' };
const fitTn = (m) => !!m && G().members.get(m.id) === m && staysFit(m) && !m.held && m.fade >= 1 && !m.data?.isSubagent;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tnName = (id) => tn?.names[id] || '';
function startTournament(n) {
  if (!ready || tnBusy() || waveOn()) return false;
  const list = freeList();
  const size = n === 4 || n === 8 ? n : list.length >= 8 ? 8 : 4;
  if (list.length < size) return false;
  const picks = shuffle(list).slice(0, size);
  picks.sort((a, b) => { const ra = recOf(a), rb = recOf(b); return (rb.w - rb.l) - (ra.w - ra.l) || rb.w - ra.w; });
  const order = size === 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : [0, 3, 1, 2];
  const seeded = order.map((i) => picks[i]);
  const names = {}, seeds = {};
  picks.forEach((m, i) => { names[m.id] = nameOf(m); seeds[m.id] = i + 1; });
  const rounds = [];
  for (let c = size / 2; c >= 1; c /= 2) rounds.push(Array.from({ length: c }, () => ({ a: null, b: null, state: 'wait', win: null, note: '', fails: 0 })));
  rounds[0].forEach((mt, i) => { mt.a = seeded[i * 2].id; mt.b = seeded[i * 2 + 1].id; });
  const now = performance.now();
  tn = { phase: 'open', size, names, seeds, rounds, t0: now, wait: now + 3500, cur: null, champion: null, doneAt: 0, cheerUntil: 0 };
  tnBanner = { title: '대련 토너먼트 개막', sub: `${TN_ROUND[size]} · ${size}명 출전`, t0: now, until: now + 3400, gold: false };
  G().feed?.push?.({ text: `대련 토너먼트 개막: ${size}명 출전 (${picks.map((m) => nameOf(m)).join(', ')})`, kind: 'event', memberId: picks[0].id, ...ringCenter(), notable: true });
  for (const m of picks) say(m, pickOne(['출전한다!', '이번엔 내가 우승', '잘 부탁해', '한번 해 보자']), 2600);
  return true;
}
function cancelTn(why) {
  if (!tnBusy()) return false;
  const t = tn;
  t.phase = 'done'; t.doneAt = performance.now() - 15000; t.cancelled = why; t.cheerUntil = 0;
  if (duel?.tn) abortDuel('토너먼트 ' + why);
  G().feed?.push?.({ text: `대련 토너먼트 중단: ${why}`, kind: 'info' });
  return true;
}
function tnSetWinner(ref, id, note) {
  const mt = tn.rounds[ref.ri][ref.mi];
  mt.win = id; mt.state = 'done'; mt.note = note || '';
  if (ref.ri + 1 < tn.rounds.length) tn.rounds[ref.ri + 1][ref.mi >> 1][ref.mi % 2 === 0 ? 'a' : 'b'] = id;
  else tn.champion = id;
}
function tnResult(ref, winId) { if (tn) tnSetWinner(ref, winId, ''); }
function tnForfeit(ref, aFit, bFit, why) {
  const mt = tn.rounds[ref.ri][ref.mi];
  const win = !aFit && !bFit ? (recOf(mt.a).w >= recOf(mt.b).w ? mt.a : mt.b) : aFit ? mt.a : mt.b;
  const lose = win === mt.a ? mt.b : mt.a;
  tnSetWinner(ref, win, !aFit && !bFit ? '둘 다 불참' : '기권');
  G().feed?.push?.({ text: `토너먼트 ${TN_ROUND[tn.rounds[ref.ri].length * 2]}: ${tnName(lose)} 기권 (${why}) · ${tnName(win)} 부전승`, kind: 'event', memberId: win, ...ringCenter() });
  const wm = G().members.get(win); if (wm && fitTn(wm)) say(wm, '부전승…?', 1800);
  tn.wait = performance.now() + 1500; tn.cur = null;
}
function tnAborted(ref, ida, idb, why) {
  if (!tn || !tnBusy()) return;
  const mt = tn.rounds[ref.ri][ref.mi];
  if (mt.state === 'done') return;
  const fa = fitTn(G().members.get(ida)), fb = fitTn(G().members.get(idb));
  tn.cur = null;
  if (!fa || !fb) { tnForfeit(ref, fa, fb, !fa && !fb ? '둘 다 자리를 비움' : '일이 생김'); return; }
  mt.state = 'wait'; mt.fails++; tn.wait = performance.now() + 4000;
  if (mt.fails >= 4) tnSetWinner(ref, Math.random() < 0.5 ? mt.a : mt.b, '추첨');
}
function tnFinish(now) {
  const t = tn, id = t.champion, m = G().members.get(id);
  t.phase = 'done'; t.doneAt = now; t.cheerUntil = now + 4500;
  const nm = tnName(id);
  (store.champs ||= []).push({ id, name: nm, at: Date.now(), size: t.size }); if (store.champs.length > 30) store.champs.shift();
  save();
  try { G().titles?.record?.(id, 'tourney_win'); } catch {}
  G().feed?.push?.({ text: `대련 토너먼트 우승: ${nm}`, kind: 'level', memberId: id, ...ringCenter(), notable: true });
  tnBanner = { title: '대련 챔피언', sub: nm, t0: now, until: now + 7000, gold: true };
  if (m && fitTn(m)) { say(m, pickOne(['우승이다!', '내가 최강!', '해냈다!']), 4000); m.forceAnim = 'cheer'; }
  const fin = t.rounds[t.rounds.length - 1][0], runner = fin.a === id ? fin.b : fin.a, rm = G().members.get(runner);
  if (rm && fitTn(rm)) say(rm, pickOne(['아깝다…', '다음엔 내가…', '다음 주엔 안 져']), 3600);
  const crowd = shuffle(freeList().filter((x) => x.id !== id && x.id !== runner)).slice(0, 3);
  for (const x of crowd) say(x, pickOne(['축하해!', '멋진 승부였어', '대단하다!', '챔피언이다!']), 3200);
}
function tickTn(now) {
  if (ready && !tnBusy() && !duel && now > nextTnAt) { nextTnAt = now + (FAST ? 45000 : 15 * 60000); if (!startTournament()) nextTnAt = now + 60000; }
  const t = tn;
  if (!t) return;
  if (t.phase === 'done') {
    if (now < t.cheerUntil) { const m = G().members.get(t.champion); if (m && !duel && fitTn(m)) { m.forceAnim = 'cheer'; if (Math.random() < 0.2) glitter(m, 1); } }
    else if (t.cheerUntil) { t.cheerUntil = 0; const m = G().members.get(t.champion); if (m && m.forceAnim === 'cheer') delete m.forceAnim; }
    return;
  }
  if (now - t.t0 > 25 * 60000) { cancelTn('시간 초과'); return; }
  if (t.phase === 'open') { if (now >= t.wait) t.phase = 'run'; return; }
  if (duel || now < t.wait || waveOn()) return;
  let ref = null;
  outer: for (let ri = 0; ri < t.rounds.length; ri++) for (let mi = 0; mi < t.rounds[ri].length; mi++) if (t.rounds[ri][mi].state !== 'done') { ref = { ri, mi }; break outer; }
  if (!ref) { tnFinish(now); return; }
  const mt = t.rounds[ref.ri][ref.mi];
  if (!mt.a || !mt.b) { t.wait = now + 500; return; }
  const ma = G().members.get(mt.a), mb = G().members.get(mt.b);
  const fa = fitTn(ma), fb = fitTn(mb);
  if (!fa || !fb) { tnForfeit(ref, fa, fb, !fa && !fb ? '둘 다 자리를 비움' : '일을 받음'); return; }
  mt.state = 'live'; t.cur = ref;
  const label = `${TN_ROUND[t.rounds[ref.ri].length * 2]}${t.rounds[ref.ri].length > 1 ? ` ${ref.mi + 1}경기` : ''}`;
  if (!startDuel(ma, mb, true, ref)) { mt.state = 'wait'; mt.fails++; t.cur = null; t.wait = now + 2000; if (mt.fails >= 5) tnSetWinner(ref, Math.random() < 0.5 ? mt.a : mt.b, '추첨'); return; }
  G().feed?.push?.({ text: `토너먼트 ${label}: ${tnName(mt.a)} vs ${tnName(mt.b)}`, kind: 'event', memberId: mt.a, ...ringCenter() });
}
function tnState() {
  if (!tn) return null;
  return JSON.parse(JSON.stringify({ phase: tn.phase, size: tn.size, round: tn.cur?.ri ?? null, cur: tn.cur, champion: tn.champion, cancelled: tn.cancelled || null, names: tn.names, seeds: tn.seeds, rounds: tn.rounds }));
}

// 대진표 패널 + 배너 (화면 고정, 테마 A 종이 패널)
function clipText(ctx, text, w) {
  if (ctx.measureText(text).width <= w) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > w) text = text.slice(0, -1);
  return text + '…';
}
function drawTn(now) {
  const g = G(), ctx = g.ctx, u = Math.max(1, Math.round(g.dpr));
  ctx.textBaseline = 'top';
  const t = tn;
  if (t && (t.phase !== 'done' || now < t.doneAt + 18000)) {
    const fade = t.phase === 'done' ? clamp((t.doneAt + 18000 - now) / 800, 0, 1) : 1;
    ctx.globalAlpha = fade;
    const nR = t.rounds.length, NW = 74, RH = 15, MH = RH * 2 + 1, COLW = NW + 14, PAD = 6, HEAD = 24;
    const firstN = t.rounds[0].length, slot = MH + 6;
    const bodyH = firstN * slot - 6, W = PAD * 2 + nR * COLW - 14 + 0, H = HEAD + bodyH + PAD * 2;
    const px = 10 * u, py = 96 * u;
    const X = (v) => px + v * u, Y = (v) => py + v * u;
    ctx.fillStyle = INK; ctx.fillRect(X(-1), Y(-1), (W + 2) * u, (H + 2) * u);
    ctx.fillStyle = '#f6edd2'; ctx.fillRect(X(0), Y(0), W * u, H * u);
    ctx.fillStyle = INK; ctx.fillRect(X(0), Y(0), W * u, 13 * u);
    ctx.font = g.tagFont(12); ctx.fillStyle = '#f2c14e';
    ctx.fillText(t.phase === 'done' ? (t.cancelled ? '토너먼트 중단' : '토너먼트 종료') : '대련 토너먼트', X(PAD), Y(1));
    const ctr = (ri, mi) => { // 경기 상자의 세로 중심(왼쪽 위 y)
      const span = Math.pow(2, ri); return HEAD + PAD + (mi * span + (span - 1) / 2) * slot;
    };
    ctx.font = g.tagFont(12);
    for (let ri = 0; ri < nR; ri++) {
      const cx = PAD + ri * COLW;
      ctx.fillStyle = '#7a5a1c'; ctx.fillText(TN_ROUND[t.rounds[ri].length * 2], X(cx), Y(14));
      for (let mi = 0; mi < t.rounds[ri].length; mi++) {
        const mt = t.rounds[ri][mi], my = ctr(ri, mi) + 4;
        // 연결선
        if (ri + 1 < nR) {
          const ny = ctr(ri + 1, mi >> 1) + 4 + MH / 2, y0 = my + MH / 2;
          ctx.fillStyle = mt.state === 'done' ? INK : '#b9ab88';
          ctx.fillRect(X(cx + NW), Y(y0), 7 * u, u); ctx.fillRect(X(cx + NW + 6), Y(Math.min(y0, ny)), u, Math.abs(ny - y0) * u + u); ctx.fillRect(X(cx + NW + 6), Y(ny), 8 * u, u);
        }
        const live = mt.state === 'live';
        const blink = live && Math.floor(now / 350) % 2 === 0;
        ctx.fillStyle = live ? (blink ? '#f2c14e' : '#c99a2e') : INK; ctx.fillRect(X(cx - 1), Y(my - 1), (NW + 2) * u, (MH + 2) * u);
        for (const [k, id] of [[0, mt.a], [1, mt.b]]) {
          const ry = my + k * (RH + 1), won = mt.win && mt.win === id, lost = mt.win && id && mt.win !== id;
          ctx.fillStyle = won ? '#cfe8c0' : live ? '#fff3c4' : '#fffaf0'; ctx.fillRect(X(cx), Y(ry), NW * u, RH * u);
          const txt = id ? clipText(ctx, tnName(id), NW - 6) : '·';
          ctx.fillStyle = lost ? '#8a8090' : id ? INK : '#b9ab88'; ctx.fillText(txt, X(cx + 3), Y(ry + 1.5));
          if (lost) { ctx.fillRect(X(cx + 2), Y(ry + 8), Math.min(NW - 4, Math.ceil(ctx.measureText(txt).width / u) + 2) * u, u); }
          if (won) { ctx.fillStyle = '#3f8a4a'; ctx.fillRect(X(cx + NW - 4), Y(ry + 4), 2 * u, 5 * u); }
        }
        if (mt.note) { ctx.fillStyle = '#b05040'; ctx.fillRect(X(cx), Y(my + MH), 1, 1); }
        if (live) { ctx.fillStyle = INK; ctx.fillRect(X(cx - 6), Y(my + MH / 2 - 1), 3 * u, 3 * u); ctx.fillStyle = '#e8574a'; ctx.fillRect(X(cx - 5), Y(my + MH / 2), u, u); }
      }
    }
    ctx.globalAlpha = 1;
  }
  const b = tnBanner;
  if (b) {
    if (now > b.until) tnBanner = null;
    else {
      const age = (now - b.t0) / 1000, left = (b.until - now) / 1000;
      ctx.globalAlpha = left < 0.6 ? left / 0.6 : Math.min(1, age / 0.25);
      ctx.font = g.tagFont(12);
      const w1 = Math.ceil(ctx.measureText(b.title).width), w2 = Math.ceil(ctx.measureText(b.sub).width);
      const bw = Math.max(w1, w2) + 28 * u, bh = 34 * u, x = Math.round((ctx.canvas.width - bw) / 2), y = Math.round(34 * u - (1 - Math.min(1, age / 0.25)) * 8 * u);
      const col = b.gold ? '#f2c14e' : '#efe6d2';
      ctx.fillStyle = col; ctx.fillRect(x - u, y - u, bw + 2 * u, bh + 2 * u);
      ctx.fillStyle = INK; ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = col; ctx.fillRect(x + u, y + u, bw - 2 * u, u);
      ctx.fillStyle = b.gold ? '#f2c14e' : '#efe6d2'; ctx.fillText(b.title, Math.round(x + (bw - w1) / 2), y + 6 * u);
      ctx.fillStyle = '#ffffff'; ctx.fillText(b.sub, Math.round(x + (bw - w2) / 2), y + 20 * u);
      if (b.gold) {
        const bob = Math.floor(age * 3) % 2;
        pix(ctx, CROWN, Math.round(x + bw / 2 - 9 * u), y - 12 * u + bob * u, { k: INK, y: '#f2c14e' }, 2 * u);
        for (let k = 0; k < 6; k++) { const ph = age * 2.4 + k * 1.05; if (Math.floor(ph * 3 + k) % 3) continue; ctx.fillStyle = k % 2 ? '#fff6d0' : '#f2c14e'; ctx.fillRect(Math.round(x + bw / 2 + Math.cos(ph) * (bw / 2 + 4 * u)), Math.round(y + bh / 2 + Math.sin(ph) * (bh / 2 + 4 * u)), 2 * u, 2 * u); }
      }
      ctx.globalAlpha = 1;
    }
  }
}

// ── 그리기 ──────────────────────────────────────────────────────────
const CROWN = ['k.k...k.k', 'kykk.kkyk', 'kyyykyyyk', 'kyyyyyyyk', 'kkkkkkkkk'];
function pix(ctx, rows, x, y, pal, s = 1) {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x + i * s, y + j * s, s, s); } } });
}
function drawWorldFx(now) {
  const g = G(), ctx = g.ctx;
  // 함정/터렛
  for (let i = traps.length - 1; i >= 0; i--) {
    const p = traps[i];
    const age = (now - p.t0) / 1000, dead = p.die && now - p.die > 200;
    if (dead || age > 4) { traps.splice(i, 1); continue; }
    const fall = clamp(age / 0.22, 0, 1), dy = -(1 - fall) * 22;
    const blink = Math.floor(age * 10) % 2;
    const x = Math.round(p.x), y = Math.round(p.y + dy);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 5, Math.round(p.y) - 1, 10, 2);
    ctx.fillStyle = INK; ctx.fillRect(x - 5, y - 7, 10, 7);
    ctx.fillStyle = '#8d96a6'; ctx.fillRect(x - 4, y - 6, 8, 5);
    ctx.fillStyle = '#c9ced4'; ctx.fillRect(x - 4, y - 6, 8, 1);
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 11, 3, 4);
    ctx.fillStyle = fall < 1 ? '#8d96a6' : blink ? '#ffe27a' : '#e8574a'; ctx.fillRect(x - 1, y - 10, 2, 2);
  }
  // 번개
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i], k = (now - b.t0) / b.dur;
    if (k >= 1) { bolts.splice(i, 1); continue; }
    const x1 = b.def.x, y1 = chest(b.def), n = 7;
    let px = b.x0, py = b.y0;
    for (let j = 1; j <= n; j++) {
      const f = j / n, nx = b.x0 + (x1 - b.x0) * f + (j < n ? ((j * 37 + Math.floor(now / 40)) % 7) - 3 : 0), ny = b.y0 + (y1 - b.y0) * f;
      const steps = Math.max(Math.abs(nx - px), Math.abs(ny - py));
      for (let s = 0; s <= steps; s++) {
        const q = steps ? s / steps : 0, X = Math.round(px + (nx - px) * q), Y = Math.round(py + (ny - py) * q);
        ctx.fillStyle = '#7fc7ff'; ctx.fillRect(X - 1, Y - 1, 3, 3);
      }
      px = nx; py = ny;
    }
    px = b.x0; py = b.y0;
    for (let j = 1; j <= n; j++) {
      const f = j / n, nx = b.x0 + (x1 - b.x0) * f + (j < n ? ((j * 37 + Math.floor(now / 40)) % 7) - 3 : 0), ny = b.y0 + (y1 - b.y0) * f;
      const steps = Math.max(Math.abs(nx - px), Math.abs(ny - py));
      for (let s = 0; s <= steps; s++) { const q = steps ? s / steps : 0; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(px + (nx - px) * q), Math.round(py + (ny - py) * q), 1, 1); }
      px = nx; py = ny;
    }
  }
  // 투사체
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], k = (now - s.t0) / s.dur;
    if (k >= 1) { shots.splice(i, 1); continue; }
    const x1 = s.to.x, y1 = chest(s.to);
    const x = s.x0 + (x1 - s.x0) * k, y = s.y0 + (y1 - s.y0) * k - Math.sin(k * Math.PI) * 4;
    const ux = Math.sign(x1 - s.x0) || 1;
    for (let j = 5; j >= 0; j--) { ctx.fillStyle = j === 0 ? '#ffffff' : j < 3 ? '#7fc7ff' : '#3a7ab8'; ctx.globalAlpha = j > 3 ? 0.55 : 1; ctx.fillRect(Math.round(x - ux * j * 2) - 1, Math.round(y) - 1, 3, 3); }
    ctx.globalAlpha = 1;
  }
  // 타격 번쩍임: 십자 + 흰 점
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i], a = (now - f.t0) / 1000;
    if (a > 0.18) { flashes.splice(i, 1); continue; }
    const r = Math.round((f.big ? 9 : 6) * (1 - a / 0.3)), x = Math.round(f.x), y = Math.round(f.y);
    ctx.fillStyle = f.big ? '#f2c14e' : '#ffffff';
    ctx.fillRect(x - r, y - 1, r * 2 + 1, 3); ctx.fillRect(x - 1, y - r, 3, r * 2 + 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillStyle = f.big ? '#fff3a8' : '#fff3a8'; ctx.fillRect(x - r + 2, y - r + 2, 2, 2); ctx.fillRect(x + r - 3, y - r + 2, 2, 2); ctx.fillRect(x - r + 2, y + r - 3, 2, 2); ctx.fillRect(x + r - 3, y + r - 3, 2, 2);
  }
  // 전광판: 왕관 + 승자 이름
  if (board && boardPos) {
    if (now > board.until) board = null;
    else {
      const age = (now - board.t0) / 1000, left = (board.until - now) / 1000;
      ctx.globalAlpha = left < 1 ? left : 1;
      const bob = Math.floor(age * 3) % 2, cx = Math.round(boardPos.x), by = Math.round(boardPos.y);
      const txt = `${board.name}`, sub = `${board.w}승 ${board.l}패${board.s >= 2 ? ` ${board.s}연승` : ''}`;
      ctx.font = '8px Galmuri9, Galmuri11, sans-serif'; ctx.textBaseline = 'top';
      const tw = Math.max(Math.ceil(ctx.measureText(txt).width), Math.ceil(ctx.measureText(sub).width)) + 8;
      const x0 = cx - Math.floor(tw / 2), y0 = by + 6;
      ctx.fillStyle = INK; ctx.fillRect(x0 - 1, y0 - 1, tw + 2, 24);
      ctx.fillStyle = '#f6edd2'; ctx.fillRect(x0, y0, tw, 22);
      ctx.fillStyle = '#e1d2a2'; ctx.fillRect(x0, y0 + 21, tw, 1);
      ctx.fillStyle = INK; ctx.fillText(txt, x0 + 4, y0 + 2);
      ctx.fillStyle = '#7a5a1c'; ctx.fillText(sub, x0 + 4, y0 + 12);
      pix(ctx, CROWN, cx - 9, by - 8 + bob * 1, { k: INK, y: '#f2c14e' }, 2);
      ctx.fillStyle = '#e8574a'; ctx.fillRect(cx - 1, by - 6 + bob, 2, 2);
      if (Math.floor(age * 4) % 3 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx + 11, by - 10, 2, 2); ctx.fillRect(cx - 13, by - 4, 2, 2); }
      ctx.globalAlpha = 1;
    }
  }
}
function drawBars(now) {
  const g = G(), ctx = g.ctx, dpr = g.dpr, u = Math.max(1, Math.round(dpr));
  const d = duel;
  if (d && (d.phase === 'bout' || d.phase === 'end')) {
    for (const s of [d.a, d.b]) {
      const p = g.screenOf(s.m.x, g.headTop(s.m) - 10);
      const w = 22 * u, h = 3 * u, x = Math.round(p.x - w / 2), y = Math.round(p.y - 6 * u);
      const k = clamp(s.hp / HP, 0, 1);
      ctx.fillStyle = INK; ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u);
      ctx.fillStyle = '#4a3f45'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = k > 0.5 ? '#6fcf7a' : k > 0.25 ? '#f2c14e' : '#e8574a';
      ctx.fillRect(x, y, Math.round(w * k), h);
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(x, y, Math.round(w * k), u);
    }
  }
  ctx.textBaseline = 'top';
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i], age = (now - p.t0) / 1000, life = p.big ? 1.3 : 0.9;
    if (age > life) { pops.splice(i, 1); continue; }
    ctx.font = g.tagFont(p.big ? 12 : 10);
    const s = g.screenOf(p.wx, p.wy), tw = Math.ceil(ctx.measureText(p.text).width);
    const x = Math.round(s.x - tw / 2), y = Math.round(s.y - age * 18 * dpr);
    ctx.globalAlpha = age > life - 0.3 ? Math.max(0, (life - age) / 0.3) : 1;
    ctx.fillStyle = INK;
    for (const [ox, oy] of [[-u, 0], [u, 0], [0, -u], [0, u], [u, u]]) ctx.fillText(p.text, x + ox, y + oy);
    ctx.fillStyle = p.col; ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}

const plugin = {
  name: 'spar',
  update(dt, nowMs) {
    if (!ready) { ready = init(); if (!ready) return; nextAutoAt = nowMs + (FAST ? 3000 : rnd(25000, 50000)); nextTnAt = nowMs + (FAST ? 45000 : 15 * 60000); }
    if (duel) update(nowMs, dt);
    tickTn(nowMs);
    if (!duel && !tnBusy() && nowMs > nextAutoAt) {
      nextAutoAt = nowMs + autoGap();
      if (!waveOn()) { const p = pickPair(); if (p) startDuel(p[0], p[1]); }
    }
  },
  drawWorld(t, nowMs) { if (ready) drawWorldFx(nowMs); },
  drawUI(t, nowMs) { if (ready) { drawBars(nowMs); drawTn(nowMs); } }
};

// ── 수동 대련 신청 UI ───────────────────────────────────────────────
function swordsIcon() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const c = cv.getContext('2d');
  const px = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  for (let i = 0; i < 11; i++) { // 두 자루가 X자로
    for (const [x, y] of [[2 + i, 2 + i], [13 - i, 2 + i]]) { px(x, y, '#dfe5ec'); px(x + (x < 8 ? 1 : -1), y, '#8d96a6'); px(x, y - 1, INK); }
  }
  for (const [x0, dir] of [[2, 1], [13, -1]]) { // 날끝 보강
    px(x0 - dir, 1, INK); px(x0, 1, '#ffffff');
  }
  for (const dir of [1, -1]) { // 손잡이와 날밑
    const hx = dir > 0 ? 12 : 3;
    px(hx - 1, 11, '#f2c14e'); px(hx, 11, '#f2c14e'); px(hx + 1, 11, '#f2c14e');
    px(hx + dir, 12, '#8a5a2a'); px(hx + dir * 2, 13, '#8a5a2a'); px(hx + dir * 3, 14, INK);
  }
  px(7, 7, '#ffffff'); px(8, 8, '#ffffff');
  return cv;
}
const STYLE = `
.spr-box{display:flex;flex-direction:column;gap:8px;font-size:12px;line-height:16px;color:var(--ink,#1b1820)}
.spr-row{display:flex;gap:8px;align-items:stretch}
.spr-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.spr-col select{font:inherit;border:2px solid var(--ink,#1b1820);background:var(--sheet-hi,#fffaf0);color:var(--ink,#1b1820);border-radius:0;padding:3px 4px;width:100%}
.spr-rec{font-size:10px;color:var(--ink-soft,#5a5060);min-height:14px}
.spr-vs{align-self:center;font-weight:700}
.spr-go{font:inherit;font-weight:700;border:2px solid var(--ink,#1b1820);background:var(--ink,#1b1820);color:var(--sheet-hi,#fffaf0);padding:5px 10px 3px;border-radius:0;cursor:pointer}
.spr-go:disabled{opacity:.45;cursor:default}
.spr-msg{min-height:16px}
`;
function recText(m) { const r = recOf(m); return `${r.w}승 ${r.l}패${r.s >= 2 ? ` · ${r.s}연승` : ''} · ${ROLE_TXT[roleOf(m)]}형`; }
function openPopup(ui) {
  if (!document.getElementById('spr-style')) { const s = document.createElement('style'); s.id = 'spr-style'; s.textContent = STYLE; document.head.appendChild(s); }
  ui.popup({
    title: '대련 신청', icon: iconCv, width: 420,
    content(body, h) {
      const g = G();
      const box = document.createElement('div'); box.className = 'spr-box'; body.appendChild(box);
      const list = freeList();
      if (list.length < 2 || duel) {
        box.textContent = duel ? '지금 대련이 진행 중이에요.' : '쉬는 길드원이 둘 이상 있어야 대련할 수 있어요.';
        return;
      }
      const opts = list.map((m) => `<option value="${m.id}">${nameOf(m).replace(/</g, '&lt;')}</option>`).join('');
      box.innerHTML = `<div class="spr-row"><div class="spr-col"><select data-s="a">${opts}</select><div class="spr-rec" data-r="a"></div></div><div class="spr-vs">VS</div><div class="spr-col"><select data-s="b">${opts}</select><div class="spr-rec" data-r="b"></div></div></div><div class="spr-msg"></div><button type="button" class="spr-go">시작</button>`;
      const sa = box.querySelector('[data-s=a]'), sb = box.querySelector('[data-s=b]');
      sb.selectedIndex = 1;
      const msg = box.querySelector('.spr-msg'), go = box.querySelector('.spr-go');
      const upd = () => {
        const ma = g.members.get(sa.value), mb = g.members.get(sb.value);
        box.querySelector('[data-r=a]').textContent = ma ? recText(ma) : '';
        box.querySelector('[data-r=b]').textContent = mb ? recText(mb) : '';
        msg.textContent = sa.value === sb.value ? '서로 다른 길드원을 골라 주세요.' : '';
        go.disabled = sa.value === sb.value;
      };
      sa.addEventListener('change', upd); sb.addEventListener('change', upd); upd();
      go.addEventListener('click', () => {
        if (start(sa.value, sb.value)) h.close('start');
        else msg.textContent = waveOn() ? '침략 중에는 대련할 수 없어요.' : '지금은 대련을 시작할 수 없어요.';
      });
    }
  });
}
let iconCv = null;
function installUI() {
  iconCv = swordsIcon();
  const add = (ui) => ui.addIconButton({ id: 'spar', title: '대련 신청', icon: iconCv, order: 140, onClick: () => openPopup(ui) });
  const g = G();
  if (g?.ui?.addIconButton) add(g.ui);
  else if (g) {
    (g.uiQueue ||= []).push(add);
  }
}

// ── 공개 ────────────────────────────────────────────────────────────
function start(aId, bId) {
  const g = G();
  if (!ready || duel) return false;
  let a = aId ? (typeof aId === 'string' ? g.members.get(aId) : aId) : null;
  let b = bId ? (typeof bId === 'string' ? g.members.get(bId) : bId) : null;
  if (a && b) { if (a === b || !freeMember(a) || !freeMember(b)) return false; return startDuel(a, b, true); }
  const p = pickPair();
  if (!p) return false;
  return startDuel(a || p[0], b || (p[0] === a ? p[1] : p[1] === a ? p[0] : p[1]), true);
}
function expose() {
  const g = G();
  if (!g) return;
  g.spar = {
    start, record: (m) => ({ ...recOf(m) }), active: () => !!duel,
    state: () => (duel ? { phase: duel.phase, turns: duel.turns, a: { id: duel.a.m.id, hp: duel.a.hp, role: duel.a.role }, b: { id: duel.b.m.id, hp: duel.b.hp, role: duel.b.role }, spec: duel.spec.length, winner: duel.winner?.m.id || null } : null),
    lastAbort: () => lastAbort,
    tournament: { start: startTournament, cancel: () => cancelTn('취소'), active: tnBusy, state: tnState, history: () => (store.champs || []).slice() },
    board: () => (board ? { ...board } : null),
    stats: () => JSON.parse(JSON.stringify(store.rec))
  };
  if (!expose.ui) { expose.ui = true; installUI(); }
}
addEventListener('pagehide', save);
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
