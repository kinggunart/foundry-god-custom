// 대장간 플러그인(2026-12-14, 예전 야외 훈련장 자리 · 방 id 'training'은 그대로): 쉬는 길드원이 가끔 대장간에 가서
// 모루에 망치질하고 숫돌에 날을 세우며 근력을 키운다. 망치는 손으로 찍은 세 프레임(들기·중간·내려침), 내려칠 때마다 주황 불똥,
// 숫돌은 바퀴가 돌며 불똥 줄기, 화덕은 숯불 세 프레임이 깜빡이고 굴뚝 연기·불티가 오른다. 네트워크·AI 호출 없음(고정 대사).
// 맵(map.json): stands[].train = 'anvil' | 'grind' (+ ref, at),
//   training = { hearth { static, tx, ty, frames[] }, anvils[] { id, static, tx, ty }, grind { id, static, tx, ty, spark, frames[] }, quench { tx, ty }, smith { tx, ty, face, dir } }
// 공개: GUILD.train = { power(m), level(m), points(m), send(m?), stats(), label(m) }
//   power(m) = 방어 데미지 배율(근력 1레벨마다 +2%, 최대 +30%). m은 길드원 객체 또는 id.
import { BASE } from './tileworld.js';

const G = () => window.GUILD;
const KEY = 'guild.train';
const INK = '#1b1820';
const LINE = '#2b1d12';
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
    m.chatter = { text: pickOne(['팔에 힘이 붙는다!', '근력 레벨 업!', '망치가 가벼워졌어!']), until: now + 2600 }; m.nextChat = now + 9000;
  }
}

// ── 손으로 찍은 망치 세 프레임(캐릭터 도트 1칸 = CS px). g = 손에 쥐는 칸. 바깥 1px 선은 굽을 때 두른다 ──
const HPAL = { H: '#c9ced4', I: '#8e959e', i: '#5c636c', w: '#a06a3a', W: '#6b4426' };
const HAMMER = {
  up: { g: [2, 7], rows: ['HIIIi', 'IIiii', '..w..', '..w..', '..w..', '..w..', '..W..', '..W..'] },
  mid: { g: [0, 5], rows: ['....HI.', '...HIIi', '..wIii.', '..w.i..', '.w.....', 'W......'] },
  down: { g: [0, 1], rows: ['......HI', 'Wwwwwwii', '......Ii', '......ii'] }
};
// 숫돌에 대는 칼(손잡이·코등이만 그림, 칼날은 손에서 바퀴 테까지 정수 칸으로 잇는다)
const HILT = { g: [1, 1], rows: ['.i.', 'iWi', '.W.'] };
function bake({ g, rows }) {
  const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2;
  const fill = (x, y) => { const c = rows[y - 1]?.[x - 1]; return c && c !== '.' ? c : null; };
  const make = (mirror) => {
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = cv.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = fill(x, y), X = mirror ? w - 1 - x : x;
      if (k) { c.fillStyle = HPAL[k]; c.fillRect(X, y, 1, 1); continue; }
      if (fill(x - 1, y) || fill(x + 1, y) || fill(x, y - 1) || fill(x, y + 1)) { c.fillStyle = LINE; c.fillRect(X, y, 1, 1); }
    }
    return cv;
  };
  return { w, h, g, n: make(false), m: make(true) };
}
let HB = null; // 구운 망치·손잡이(처음 그릴 때)
// 손 위치에 프레임을 찍는다. side = +1(화면 오른쪽으로 침) | −1(왼쪽). 손 = 발에서 옆 9칸·위 5칸
function stamp(ctx, f, footX, footY, side, cs) {
  const hx = footX + side * 9 * cs, hy = footY - 5 * cs;
  const y = hy - (f.g[1] + 1) * cs;
  if (side > 0) ctx.drawImage(f.n, hx - (f.g[0] + 1) * cs, y, f.w * cs, f.h * cs);
  else ctx.drawImage(f.m, hx - cs - (f.w - 2 - f.g[0]) * cs, y, f.w * cs, f.h * cs);
}

// ── 맵 준비 ─────────────────────────────────────────────────────────
let ready = false;
const standInfo = new Map(); // spot id → map.json stand
const anvils = new Map(); // id → { tx, ty, static, x, y(내려치는 점) }
let grind = null, hearth = null, quench = null;
const imgs = {};
const loadImg = (k) => imgs[k] || (imgs[k] = Object.assign(new Image(), { src: BASE + k + '.png' }));
const ok = (im) => im && im.complete && im.naturalWidth;
// 정적 그림 바로 뒤 차례에 그려지는 배우(guild.js slotOf: atSpot + spot.after). 같은 칸 안에서는 gx+gy가 작아 먼저 그린다.
const actorAfter = (staticId, gx, gy, draw) => ({ gx, gy, x: 0, y: 0, atSpot: true, spot: { after: staticId }, draw });
function init() {
  const g = G(), W = g?.WORLD;
  if (!W?.spots || !W.toScreen) return false;
  g.ACT_LABEL.train = '쇠 벼리는 중';
  g.CHATTER.train = ['땅! 땅!', '쇠는 달궜을 때 쳐야지', '불 좀 더 세게!', '날이 선다', '한 번 더!'];
  for (const s of W.stands || []) if (s.train) standInfo.set(s.id, s);
  for (const sp of W.spots) if (standInfo.has(sp.id)) { sp.act = 'train'; sp.train = standInfo.get(sp.id).train; }
  const T = W.training || {};
  const stOf = (id) => W.statics.find((s) => s.id === id);
  for (const a of T.anvils || []) {
    const [x, y] = W.toScreen(a.tx + 0.47, a.ty + 0.5, 21); // 달군 쇳덩이 윗면
    anvils.set(a.id, { ...a, x, y });
    // 이 모루를 치는 길드원의 망치: 모루 그림 바로 뒤에 그려 모루 위로 내려친다
    if (stOf(a.static)) g.ACTORS.add(actorAfter(a.static, a.tx - 9, a.ty - 9, (t, now) => drawHammers(a.id, now)));
  }
  if (T.grind && stOf(T.grind.static)) {
    const st = stOf(T.grind.static), G0 = T.grind;
    grind = { ...G0, st, frames: (G0.frames || []).map(loadImg), busyUntil: 0, sx: st.x + (G0.spark?.[0] ?? 27), sy: st.y + (G0.spark?.[1] ?? 13) };
    g.ACTORS.add(actorAfter(G0.static, G0.tx - 9, G0.ty - 9, (t, now) => drawGrind(now)));
  }
  if (T.hearth && stOf(T.hearth.static)) {
    const st = stOf(T.hearth.static), H = T.hearth;
    const [cx, cy] = W.toScreen(H.tx + 1.3, H.ty + 1.3, 19), [mx, my] = W.toScreen(H.tx + 1.97, H.ty + 1.05, 6), [kx, ky] = W.toScreen(H.tx + 0.47, H.ty + 0.47, 76);
    hearth = { ...H, st, frames: (H.frames || []).map(loadImg), f: 0, nextF: 0, coal: [cx, cy], mouth: [mx, my], chimney: [kx, ky] };
    g.ACTORS.add(actorAfter(H.static, H.tx - 9, H.ty - 9, (t, now) => drawHearth(now)));
  }
  if (T.quench) { const [x, y] = W.toScreen(T.quench.tx + 0.5, T.quench.ty + 0.5, 24); quench = { x, y }; }
  return true;
}

// ── 이펙트 ──────────────────────────────────────────────────────────
const pops = []; // 떠오르는 글자(레벨 업)
const SPARK = ['#fff0a8', '#ffb648', '#ffb648', '#f07a32', '#ffffff'];
function strikeSparks(x, y, n = 9) {
  const g = G();
  for (let i = 0; i < n; i++) { const l = rnd(0.3, 0.5); g.spawn({ x: x + rnd(-2, 2), y: y + rnd(-1, 1), vx: rnd(-80, 80), vy: rnd(-110, -35), g: 300, life: l, max: l, c: pickOne(SPARK), s: Math.random() < 0.35 ? 1 : 2 }); }
}
function grindSpark(x, y, side) {
  const l = rnd(0.25, 0.45);
  G().spawn({ x: x + rnd(-1, 1), y: y + rnd(-1, 1), vx: -side * rnd(40, 110), vy: rnd(-45, 5), g: 240, life: l, max: l, c: pickOne(SPARK), s: Math.random() < 0.5 ? 1 : 2 });
}
function steam(x, y) {
  const g = G();
  for (let i = 0; i < 6; i++) g.spawn({ x: x + rnd(-6, 6), y: y + rnd(-2, 2), vx: rnd(-5, 5), vy: rnd(-22, -12), g: 0, life: 1.4, max: 1.4, c: 'rgba(236,236,232,A)', s: 3, fadeIn: true });
}

// ── 작업 동작 ──────────────────────────────────────────────────────
// 망치: 들기(mid→up) 330ms 뒤 내려침(down) + 불똥, 모루 위에 잠깐 얹었다가 다음 박자. 숫돌: 바퀴가 돌고 불똥 줄기, 1.5초마다 1점.
const own = new Map(); // id → { kind, side, t0, hitAt, end, next, n, flashUntil, ptAt }
function trainee(m) {
  return m.atSpot && m.spot?.act === 'train' && !m.path.length && !m.held && !m.leaving && m.status === 'rest';
}
function hammerFrame(st, now) {
  if (!st.t0 || now > st.end) return 'down'; // 박자 사이엔 망치를 모루에 얹어 둔다
  const e = now - st.t0;
  return e < 110 ? 'mid' : e < 300 ? 'up' : e < 330 ? 'mid' : e < 560 ? 'down' : 'mid';
}
function updateWork(now, dt) {
  const g = G();
  for (const m of g.members.values()) {
    if (!trainee(m)) { own.delete(m.id); continue; }
    const info = standInfo.get(m.spot.id);
    if (!info) continue;
    let st = own.get(m.id);
    if (!st) { st = { kind: info.train, ref: info.ref, side: info.dir === 'left' ? -1 : 1, t0: 0, hitAt: 0, end: 0, next: now + rnd(300, 800), n: 0, flashUntil: 0, ptAt: now + 1500 }; own.set(m.id, st); }
    // 다른 플러그인이 정한 동작(들림·환호·전투 등)이 있으면 끼어들지 않는다
    if (m.forceAnim) { st.t0 = 0; continue; }
    if (st.kind === 'anvil') {
      if (now >= st.next) { st.t0 = now; st.hitAt = now + 330; st.end = now + 620; st.next = now + 620 + rnd(260, 620); }
      if (st.hitAt && now >= st.hitAt) {
        st.hitAt = 0; st.flashUntil = now + 90; st.n++;
        const a = anvils.get(st.ref);
        if (a) strikeSparks(a.x, a.y);
        if (quench && st.n % 6 === 0) steam(quench.x, quench.y); // 몇 번 치면 담금질(치익)
        addPoints(m, 1, now);
      }
    } else if (st.kind === 'grind' && grind) {
      grind.busyUntil = now + 200;
      if (Math.random() < dt * 38) grindSpark(grind.sx, grind.sy, st.side);
      if (now >= st.ptAt) { st.ptAt = now + 1500; addPoints(m, 1, now); }
    }
  }
  for (const id of [...own.keys()]) if (!g.members.has(id)) own.delete(id);
  if (dirtyAt && now > dirtyAt) { dirtyAt = 0; save(); }
}
// 화덕: 숯불 프레임을 불규칙하게 바꾸고, 불티·굴뚝 연기
function updateHearth(now, dt) {
  if (!hearth) return;
  if (now >= hearth.nextF) { hearth.f = (hearth.f + 1 + Math.floor(Math.random() * 2)) % 3; hearth.nextF = now + rnd(110, 260); }
  const g = G();
  if (Math.random() < dt * 1.6) { const [x, y] = hearth.coal, l = rnd(0.9, 1.5); g.spawn({ x: x + rnd(-10, 10), y: y + rnd(-3, 3), vx: rnd(-6, 6), vy: rnd(-30, -18), g: 0, life: l, max: l, c: pickOne(['#ffb648', '#f07a32', '#fff0a8']), s: 1 }); }
  if (Math.random() < dt * 1.3) { const [x, y] = hearth.chimney; g.spawn({ x: x + rnd(-4, 4), y, vx: rnd(-2, 5), vy: rnd(-14, -9), g: 0, life: 2.8, max: 2.8, c: 'rgba(84,76,72,A)', s: 3, fadeIn: true }); }
}

// ── 쉬는 길드원을 가끔 대장간으로 ─────────────────────────────────────
let nextSendAt = 0;
function freeSpots() {
  const g = G();
  return g.WORLD.spots.filter((s) => s.act === 'train' && !g.reserved.has(s.id));
}
function send(target, now = performance.now(), say = null) {
  const g = G();
  const spots = freeSpots();
  if (!spots.length) return false;
  let m = target ? (typeof target === 'string' ? g.members.get(target) : target) : null;
  if (!m) {
    const list = [...g.members.values()].filter((o) => o.status === 'rest' && !o.leaving && !o.held && o.fade >= 1 && !o.forceAnim && !o._social && o.spot?.act !== 'train' && o.spot?.act !== 'mine');
    if (!list.length) return false;
    m = pickOne(list);
  }
  const s = pickOne(spots);
  if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  g.reserved.set(s.id, m.id);
  g.sendTo(m, s);
  m.holdUntil = now + 40000;
  m.chatter = { text: say || pickOne(['대장간 좀 다녀올게', '무기 날 좀 세우고 올게', '망치질 한 판!']), until: now + 2600 }; m.nextChat = now + 12000;
  return true;
}
// 상점에서 장비 강화(m.gearLv가 오름)한 길드원은 잠깐 대장간에 들러 손본다(상점 경제는 건드리지 않음)
const gearSeen = new Map();
let gearAt = 0;
function watchGear(now) {
  if (now < gearAt) return;
  gearAt = now + 1000;
  const g = G();
  for (const m of g.members.values()) {
    const lv = m.gearLv | 0, p = gearSeen.get(m.id);
    gearSeen.set(m.id, lv);
    if (p == null || lv <= p) continue;
    if (m.status === 'rest' && !m.leaving && !m.held && !m.forceAnim && m.spot?.act !== 'train' && !g.play?.wave) send(m, now, pickOne([`+${lv} 장비 길들이러 간다`, '강화한 날 좀 세워야지']));
  }
}

// ── 그리기 ──────────────────────────────────────────────────────────
function drawHammers(anvilId, now) {
  const g = G(), ctx = g.ctx, cs = g.CS;
  if (!HB) HB = { up: bake(HAMMER.up), mid: bake(HAMMER.mid), down: bake(HAMMER.down), hilt: bake(HILT) };
  const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  for (const [id, st] of own) {
    if (st.kind !== 'anvil' || st.ref !== anvilId) continue;
    const m = g.members.get(id);
    if (!m || m.forceAnim) continue;
    ctx.globalAlpha = m.fade ?? 1;
    stamp(ctx, HB[hammerFrame(st, now)], Math.round(m.x), Math.round(m.y), st.side, cs);
    if (now < st.flashUntil) { // 내려친 순간: 쇳덩이 위 짧은 불꽃 십자
      const a = anvils.get(anvilId);
      if (a) { const x = Math.round(a.x), y = Math.round(a.y); ctx.fillStyle = '#fff0a8'; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillRect(x - 1, y - 4, 2, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 2, 2); }
    }
  }
  ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = smooth;
}
function drawGrind(now) {
  const g = G(), ctx = g.ctx, cs = g.CS, busy = now < grind.busyUntil;
  const im = grind.frames[busy ? Math.floor(now / 70) % grind.frames.length : 0];
  if (busy && ok(im)) ctx.drawImage(im, grind.st.x, grind.st.y); // 도는 바퀴(가만히 있을 땐 정적 그림 그대로)
  if (!HB) HB = { up: bake(HAMMER.up), mid: bake(HAMMER.mid), down: bake(HAMMER.down), hilt: bake(HILT) };
  for (const [id, st] of own) {
    if (st.kind !== 'grind') continue;
    const m = g.members.get(id);
    if (!m || m.forceAnim) continue;
    // 칼날: 손에서 바퀴 테까지 1칸 굵기로 잇고(밝은 날 + 아래 그늘), 손에 손잡이
    const hx = Math.round(m.x) + st.side * 9 * cs, hy = Math.round(m.y) - 5 * cs, tx = grind.sx, ty = grind.sy + Math.round(Math.sin(now / 90));
    const n = Math.max(1, Math.ceil(Math.hypot(tx - hx, ty - hy) / cs));
    for (let i = 0; i <= n; i++) {
      const x = Math.round((hx + (tx - hx) * i / n) / cs) * cs, y = Math.round((hy + (ty - hy) * i / n) / cs) * cs;
      ctx.fillStyle = '#5c636c'; ctx.fillRect(x, y + cs, cs, cs);
      ctx.fillStyle = i > n - 2 ? '#eef2f6' : '#c9ced4'; ctx.fillRect(x, y, cs, cs);
    }
    const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    stamp(ctx, HB.hilt, Math.round(m.x), Math.round(m.y), st.side, cs);
    ctx.imageSmoothingEnabled = smooth;
  }
}
function drawHearth(now) {
  const ctx = G().ctx, im = hearth.frames[hearth.f];
  if (ok(im)) ctx.drawImage(im, hearth.st.x, hearth.st.y); // 정적 그림과 같은 크기·앵커, 숯불·불구멍만 다르다
}
// 불구멍 앞 깜빡이는 불빛(맵 광원 위에 조금 더)
function drawFireLight(now) {
  if (!hearth) return;
  const ctx = G().ctx, [x, y] = hearth.mouth, k = 0.07 + 0.05 * Math.abs(Math.sin(now / 97) * Math.sin(now / 173 + 1)) + (hearth.f === 0 ? 0.02 : 0);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(x, y, 0, x, y, 34);
  gr.addColorStop(0, `rgba(255,130,50,${k.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,130,50,0)');
  ctx.fillStyle = gr; ctx.fillRect(x - 34, y - 34, 68, 68);
  ctx.restore();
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

let lastMs = 0;
const plugin = {
  name: 'train',
  update(dt, nowMs) {
    if (!ready) { ready = init(); if (!ready) return; nextSendAt = nowMs + rnd(15000, 30000); }
    const d = Number.isFinite(dt) && dt > 0 && dt < 1 ? dt : Math.min(0.1, Math.max(0, (nowMs - lastMs) / 1000)); lastMs = nowMs;
    updateWork(nowMs, d);
    updateHearth(nowMs, d);
    watchGear(nowMs);
    if (nowMs > nextSendAt) {
      nextSendAt = nowMs + rnd(40000, 80000);
      if (!G().play?.wave) send(null, nowMs); // 침략 중엔 안 보낸다
    }
  },
  drawWorld(t, nowMs) { if (ready) drawFireLight(nowMs); },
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
