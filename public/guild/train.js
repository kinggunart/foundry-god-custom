// 야외 훈련장 플러그인: 쉬는 길드원이 가끔 훈련장에 가서 허수아비·과녁을 때리며 근력을 키운다.
// 맵(map.json): stands[].train = 'dummy' | 'target' | 'spar' (+ ref, at), training.dummies[] { id, static, tx, ty, img, hit }, training.targets[].
// 공개: GUILD.train = { power(m), level(m), points(m), send(m?), stats() }
//   power(m) = 방어 데미지 배율(근력 1레벨마다 +2%, 최대 +30%). m은 길드원 객체 또는 id.
import { BASE } from './tileworld.js';

const G = () => window.GUILD;
const KEY = 'guild.train';
const INK = '#1b1820';
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── 근력 점수(localStorage) ─────────────────────────────────────────
const store = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
let dirtyAt = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const idOf = (m) => (typeof m === 'string' ? m : m?.id);
const points = (m) => store[idOf(m)] | 0;
// 레벨 L에 닿는 누적 점수 = 10·L·(L−1)  (Lv2 20점, Lv3 60점, Lv5 200점, Lv10 900점)
const levelOfPts = (p) => Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.4 * p)) / 2));
const level = (m) => levelOfPts(points(m));
const power = (m) => 1 + Math.min(0.3, 0.02 * (level(m) - 1));
function addPoints(m, n, now) {
  const before = level(m);
  store[m.id] = points(m) + n;
  if (!dirtyAt) dirtyAt = now + 2000;
  const after = level(m);
  if (after > before) {
    pops.push({ wx: m.x, wy: G().headTop(m) - 4, text: `근력 Lv.${after}!`, col: '#f2c14e', t0: now, big: true });
    m.chatter = { text: pickOne(['힘이 붙는다!', '근력 레벨 업!', '더 세졌어!']), until: now + 2600 }; m.nextChat = now + 9000;
  }
}

// ── 맵 준비: 훈련 자리 표시, 허수아비를 직접 그리는 배우로 바꾸기 ─────────
let ready = false;
const dummies = new Map(); // id → 배우
const targets = new Map(); // id → { x, y }
const standInfo = new Map(); // spot id → map.json stand
const imgs = {};
const loadImg = (k) => imgs[k] || (imgs[k] = Object.assign(new Image(), { src: BASE + k + '.png' }));
function init() {
  const g = G(), W = g?.WORLD;
  if (!W?.spots || !W.toScreen) return false;
  g.ACT_LABEL.train = '훈련 중';
  g.CHATTER.train = ['얍!', '하나, 둘!', '한 번 더!', '근력이 자란다', '이번엔 정통으로!'];
  for (const s of W.stands || []) if (s.train) standInfo.set(s.id, s);
  for (const sp of W.spots) if (standInfo.has(sp.id)) { sp.act = 'train'; sp.train = standInfo.get(sp.id).train; }
  const T = W.training || {};
  for (const d of T.dummies || []) {
    const st = W.statics.find((s) => s.id === d.static);
    if (!st) continue;
    const [x, y] = W.toScreen(d.tx + 0.5, d.ty + 0.5);
    const actor = {
      gx: d.tx + 0.5, gy: d.ty + 0.5, x, y, sx: st.x, sy: st.y, hitUntil: 0,
      norm: loadImg(d.img), hit: loadImg(d.hit),
      draw(t, nowMs) {
        const hit = nowMs < this.hitUntil, im = hit ? this.hit : this.norm;
        if (!im.complete || !im.naturalWidth) return;
        G().ctx.drawImage(im, this.sx, this.sy);
      }
    };
    st.x = -1e6; // 정적 그림은 숨기고(번호는 그대로) 배우가 같은 자리에 그린다
    dummies.set(d.id, actor);
    g.ACTORS.add(actor);
  }
  for (const t of T.targets || []) { const [x, y] = W.toScreen(t.tx + 0.5, t.ty + 0.5); targets.set(t.id, { x, y }); }
  return true;
}

// ── 이펙트 ──────────────────────────────────────────────────────────
const pops = [];   // 떠오르는 숫자
const arrows = []; // 날아가는 화살 { x0, y0, x1, y1, t0, dur }
function sparks(x, y, n = 4) {
  const g = G();
  for (let i = 0; i < n; i++) g.spawn({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-50, 50), vy: rnd(-55, -10), g: 60, life: 0.28, max: 0.28, c: Math.random() < 0.5 ? '#fff3a8' : '#ffffff', s: 2 });
}
function straw(x, y, n = 3) {
  const g = G();
  for (let i = 0; i < n; i++) g.spawn({ x: x + rnd(-4, 4), y, vx: rnd(-30, 30), vy: rnd(-50, -20), g: 180, life: 0.6, max: 0.6, c: pickOne(['#f3dc8c', '#d9b65a', '#a8843a']), s: 2 });
}
function dust(x, y) {
  const g = G();
  for (let i = 0; i < 3; i++) g.spawn({ x: x + rnd(-8, 8), y: y + rnd(-2, 2), vx: rnd(-14, 14), vy: rnd(-10, -3), g: 0, life: 0.5, max: 0.5, c: '#c8b088', s: 2 });
}
function hitNumber(m, wx, wy, now) {
  if (Math.random() > 0.4) return;
  const crit = Math.random() < 0.12;
  const n = Math.round((6 + level(m)) * power(m) * rnd(0.8, 1.25) * (crit ? 2 : 1));
  pops.push({ wx: wx + rnd(-6, 6), wy, text: crit ? `${n}!` : String(n), col: crit ? '#f2c14e' : '#ffffff', t0: now });
}

// ── 훈련 동작: 휘두르기 박자마다 한 대 ───────────────────────────────────
const own = new Map(); // id → { next, swingEnd, hitAt, anim }
function trainee(m) {
  return m.atSpot && m.spot?.act === 'train' && !m.path.length && !m.held && !m.leaving && m.status === 'rest';
}
function release(m) {
  const st = own.get(m.id);
  if (st?.anim && m.forceAnim === 'act') delete m.forceAnim;
  own.delete(m.id);
}
function doHit(m, now) {
  const g = G(), info = standInfo.get(m.spot.id);
  if (!info) return;
  if (info.train === 'dummy') {
    const d = dummies.get(info.ref);
    if (d) { d.hitUntil = now + 220; sparks(d.x + (m.flip ? 4 : -4), d.y - 24); straw(d.x, d.y - 18); hitNumber(m, d.x, d.y - 40, now); }
    addPoints(m, 1, now);
  } else if (info.train === 'target') {
    const t = targets.get(info.ref);
    if (t) arrows.push({ m, x0: m.x + (m.flip ? -10 : 10), y0: m.y - 26, x1: t.x, y1: t.y - 26, t0: now, dur: 260 });
    addPoints(m, 1, now);
  } else {
    dust(m.x, m.y);
    addPoints(m, 1, now);
  }
}
function updateTraining(now) {
  const g = G();
  for (const m of g.members.values()) {
    if (!trainee(m)) { if (own.has(m.id)) release(m); continue; }
    let st = own.get(m.id);
    if (!st) { st = { next: now + rnd(300, 900), swingEnd: 0, hitAt: 0, anim: false }; own.set(m.id, st); }
    // 다른 플러그인이 정한 동작(들림·환호·전투 등)이 있으면 끼어들지 않는다
    if (m.forceAnim && !(st.anim && m.forceAnim === 'act')) { st.anim = false; continue; }
    const back = m.spot.face === 'up'; // 뒤돌아 선 대련 상대: 동작 없이 받아 준다
    if (now >= st.next) {
      if (!back) { m.forceAnim = 'act'; st.anim = true; }
      st.swingEnd = now + 660; st.hitAt = now + 380; st.next = now + 660 + rnd(450, 1100);
    }
    if (st.hitAt && now >= st.hitAt) { st.hitAt = 0; doHit(m, now); }
    if (st.anim && now >= st.swingEnd) { if (m.forceAnim === 'act') delete m.forceAnim; st.anim = false; }
  }
  for (const id of [...own.keys()]) if (!g.members.has(id)) own.delete(id);
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    if (now - a.t0 >= a.dur) { arrows.splice(i, 1); sparks(a.x1, a.y1, 3); if (a.m) hitNumber(a.m, a.x1, a.y1 - 14, now); }
  }
  if (dirtyAt && now > dirtyAt) { dirtyAt = 0; save(); }
}

// ── 가끔 쉬는 길드원을 훈련장으로 ─────────────────────────────────────
let nextSendAt = 0;
function freeSpots() {
  const g = G();
  return g.WORLD.spots.filter((s) => s.act === 'train' && !g.reserved.has(s.id));
}
function send(target, now = performance.now()) {
  const g = G();
  const spots = freeSpots().sort((a, b) => (a.train === 'spar') - (b.train === 'spar')); // 허수아비·과녁부터
  if (!spots.length) return false;
  let m = target ? (typeof target === 'string' ? g.members.get(target) : target) : null;
  if (!m) {
    const list = [...g.members.values()].filter((o) => o.status === 'rest' && !o.leaving && !o.held && o.fade >= 1 && !o.forceAnim && o.spot?.act !== 'train' && o.spot?.act !== 'mine');
    if (!list.length) return false;
    m = pickOne(list);
  }
  const s = pickOne(spots.slice(0, Math.max(1, spots.filter((x) => x.train !== 'spar').length || spots.length)));
  if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  g.reserved.set(s.id, m.id);
  g.sendTo(m, s);
  m.holdUntil = now + 40000;
  m.chatter = { text: pickOne(['훈련하러 가 볼까', '몸 좀 풀고 올게', '허수아비 한 판!']), until: now + 2600 }; m.nextChat = now + 12000;
  return true;
}

// ── 그리기 ──────────────────────────────────────────────────────────
function drawArrows(now) {
  const ctx = G().ctx;
  for (const a of arrows) {
    const k = Math.min(1, (now - a.t0) / a.dur), x = a.x0 + (a.x1 - a.x0) * k, y = a.y0 + (a.y1 - a.y0) * k - Math.sin(k * Math.PI) * 6;
    const dx = a.x1 - a.x0, dy = a.y1 - a.y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i < 1 ? '#c9ced4' : i > 4 ? '#efe6d2' : '#6a4a2a'; ctx.fillRect(Math.round(x - ux * i * 2), Math.round(y - uy * i * 2), 2, 2); }
  }
}
function drawPops(now) {
  const g = G(), ctx = g.ctx, dpr = g.dpr, u = Math.max(1, Math.round(dpr));
  ctx.textBaseline = 'top';
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i], age = (now - p.t0) / 1000, life = p.big ? 1.8 : 0.9;
    if (age > life) { pops.splice(i, 1); continue; }
    ctx.font = g.tagFont(p.big ? 12 : 10);
    const s = g.screenOf(p.wx, p.wy), tw = Math.ceil(ctx.measureText(p.text).width);
    const x = Math.round(s.x - tw / 2), y = Math.round(s.y - age * 18 * dpr);
    ctx.globalAlpha = age > life - 0.3 ? Math.max(0, (life - age) / 0.3) : 1;
    ctx.fillStyle = INK;
    for (const [ox, oy] of [[-u, 0], [u, 0], [0, -u], [0, u], [u, u]]) ctx.fillText(p.text, x + ox, y + oy);
    ctx.fillStyle = p.col;
    ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}

const plugin = {
  name: 'train',
  update(dt, nowMs) {
    if (!ready) { ready = init(); if (!ready) return; nextSendAt = nowMs + rnd(15000, 30000); }
    updateTraining(nowMs);
    if (nowMs > nextSendAt) {
      nextSendAt = nowMs + rnd(40000, 80000);
      if (!G().play?.wave) send(null, nowMs); // 침략 중엔 안 보낸다
    }
  },
  drawWorld(t, nowMs) { if (ready) drawArrows(nowMs); },
  drawUI(t, nowMs) { if (ready) drawPops(nowMs); }
};

function expose() {
  const g = G();
  if (!g) return;
  g.train = {
    power, level, points,
    send: (m) => send(m),
    label: (m) => `근력 Lv.${level(m)}`,
    stats: () => Object.fromEntries(Object.keys(store).map((id) => [id, { points: store[id], level: levelOfPts(store[id]), power: +power(id).toFixed(2) }]))
  };
}
addEventListener('pagehide', save);
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
