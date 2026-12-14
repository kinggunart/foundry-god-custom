// 로비 집사 플러그인: 로비 정문 옆 제자리를 지키며 손님을 맞고 배웅한다.
// - 스프라이트: /assets/guild/px/butler/ (tools/pixel/build-butler.py 손도트 원본, 손님과 같은 36×36 틀)
// - 하는 일(전부 화면에서 보이게):
//   · 제자리: 두 손을 모으고 꼿꼿이 선다(숨쉬기·눈 깜빡임), 가끔 정문 쪽을 돌아본다
//   · 손님이 다가오면 허리 숙여 인사 → 안내 손짓 + "어서 오십시오", 나가는 손님은 "살펴 가십시오"
//   · 길드원이 옆을 지나가면 가볍게 목례, 가끔 회중시계 확인, 로비를 몇 칸 돌아보고 제자리로
//   · 몬스터 습격 때는 제자리에서 안으로 들어오라고 손짓
// - 대사는 butler.json의 고정 문장만 쓴다(실행 중 네트워크·AI 호출 없음).
// - 클릭하면 인사하고 한마디(새 창·패널 없음). 시험용: GUILD.butler = { state, greet(), patrol(), say(text) }
const G = () => window.GUILD;
const DIR = '/assets/guild/px/butler/';
const PAPER = '#f9f4e6';
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
const isNight = () => { try { return !!G()?.daynight?.isNight?.(); } catch { return false; } };
const waveOn = () => { try { return !!G()?.play?.wave; } catch { return false; } };

let META = null, IMG = null;
const FR = {};
let loading = false, ready = false;
async function load() {
  loading = true;
  try {
    META = await fetch(DIR + 'butler.json').then((r) => r.json());
    META.frames.forEach((n, i) => { FR[n] = i; });
    IMG = await loadImg(DIR + META.img);
    ready = true;
  } catch (err) {
    console.warn('집사 스프라이트를 불러오지 못했어요', err);
  }
}

// ── 제자리 찾기: 로비↔현관 문 바로 옆, 문 앞 통로·자리·게시판 칸은 피한다 ─────────
function findPost(W) {
  const lobby = (W.roomTiles?.('lobby') || []);
  if (!lobby.length) return null;
  const doors = (W.doors || []).filter((d) => d.room === 'lobby' && d.walk === 'gate').map((d) => d.in);
  const busy = new Set();
  for (const s of [...(W.spots || []), ...(W.seats || []), ...(W.stands || [])]) if (s && s.tx != null) busy.add(s.tx + ',' + s.ty);
  const doorSet = new Set(doors.map(([x, y]) => x + ',' + y));
  const doorX = new Set(doors.map(([x]) => x));
  const ok = lobby.filter(([x, y]) => !busy.has(x + ',' + y) && !doorSet.has(x + ',' + y) && !doorX.has(x));
  if (!ok.length) return null;
  if (!doors.length) { const t = ok[Math.floor(ok.length / 2)]; return { tx: t[0], ty: t[1] }; }
  const dist = ([x, y]) => Math.min(...doors.map(([a, b]) => Math.hypot(x - a, y - b)));
  // 앞에 그려지는 가구·벽에 가려지면 안 보이므로, 가리는 넓이만큼 감점한다
  const CS = G().CS;
  const hidden = ([x, y]) => {
    try {
      const [sx, sy] = W.toScreen(x + 0.5, y + 0.5);
      const slot = G().slotOf({ gx: x + 0.5, gy: y + 0.5, x: sx, y: sy });
      const x0 = sx - 9 * CS, x1 = sx + 9 * CS, y0 = sy - 26 * CS, y1 = sy + 2;
      let area = 0;
      W.statics.forEach((s, i) => {
        if (i <= slot) return;
        const ox = Math.min(x1, s.x + s.w) - Math.max(x0, s.x), oy = Math.min(y1, s.y + s.h) - Math.max(y0, s.y);
        if (ox > 0 && oy > 0) area += ox * oy;
      });
      return area;
    } catch { return 0; }
  };
  const score = new Map(ok.map((t) => [t, dist(t) + hidden(t) / 150]));
  ok.sort((a, b) => score.get(a) - score.get(b) || b[1] - a[1]);
  const [tx, ty] = ok[0];
  const door = doors.reduce((best, d) => (Math.hypot(tx - d[0], ty - d[1]) < Math.hypot(tx - best[0], ty - best[1]) ? d : best), doors[0]);
  return { tx, ty, door };
}

// ── 집사 ─────────────────────────────────────────────────────────────
const B = {
  gx: 0, gy: 0, x: 0, y: 0, path: [], face: 'down', flip: false, sideUp: false,
  state: 'post', act: null, actUntil: 0, actStart: 0, post: null, phase: Math.random() * 10,
  blinkAt: 0, bubble: null, nextIdle: 0, nextGlance: 0, glanceUntil: 0, nextNod: 0, nextLine: 0,
  after: null, wasWave: false, hover: false
};
const seen = new WeakMap(); // 손님 → { hi, bye }
function syncXY() { const [x, y] = G().WORLD.toScreen(B.gx, B.gy); B.x = x; B.y = y; }
function say(text, nowMs, ms = 2600) { if (text) B.bubble = { text, until: nowMs + ms }; }
function line(kind) { return pickOne(META.info[kind] || ['…']); }

// 짧은 동작: bow(인사) / nod(목례) / watch(회중시계) / usher(안내 손짓) / look(정문 쪽 보기)
function doAct(act, nowMs, ms, then = null) {
  B.act = act; B.actStart = nowMs; B.actUntil = nowMs + ms; B.after = then;
}
function greet(nowMs, kind = 'greet') {
  B.face = 'down'; B.flip = false;
  doAct('bow', nowMs, 1500, kind === 'greet' ? () => { doAct('usher', performance.now(), 1300); } : null);
  say(line(kind), nowMs, 2600);
}

function setPath(tx, ty) {
  const W = G().WORLD;
  const sx = Math.floor(B.gx), sy = Math.floor(B.gy);
  if (sx === tx && sy === ty) { B.path = [{ gx: tx + 0.5, gy: ty + 0.5 }]; return true; }
  const p = W.findPath(sx, sy, tx, ty);
  if (!p || p.length > 14) return false;
  B.path = p.slice(1).map(([x, y]) => ({ gx: x + 0.5, gy: y + 0.5 }));
  return true;
}
function patrol(nowMs) {
  const W = G().WORLD, P = B.post;
  const busy = new Set((W.spots || []).map((s) => s.tx + ',' + s.ty));
  const cand = (W.roomTiles?.('lobby') || []).filter(([x, y]) => {
    const d = Math.hypot(x - P.tx, y - P.ty);
    return d >= 2 && d <= 4.5 && !busy.has(x + ',' + y);
  });
  for (let i = 0; i < 4 && cand.length; i++) {
    const [tx, ty] = cand.splice(Math.floor(Math.random() * cand.length), 1)[0];
    if (setPath(tx, ty)) { B.state = 'patrol'; B.act = null; return true; }
  }
  return false;
}
function goHome() {
  if (setPath(B.post.tx, B.post.ty)) B.state = 'return';
  else { B.gx = B.post.tx + 0.5; B.gy = B.post.ty + 0.5; syncXY(); B.state = 'post'; }
}

function step(dt) {
  const st = B.path[0];
  const dx = st.gx - B.gx, dy = st.gy - B.gy;
  const d = Math.hypot(dx, dy);
  const sp = 1.25 * dt; // 서두르지 않는 걸음
  const sxd = dx - dy, syd = dx + dy;
  if (Math.abs(sxd) > 0.01) B.flip = sxd < 0;
  if (Math.abs(sxd) * 32 > Math.abs(syd) * 16 * 0.5) { B.face = 'side'; B.sideUp = syd < 0; }
  else if (Math.abs(syd) > 0.01) B.face = syd < 0 ? 'up' : 'down';
  if (d <= sp) { B.gx = st.gx; B.gy = st.gy; B.path.shift(); }
  else { B.gx += (dx / d) * sp; B.gy += (dy / d) * sp; }
  syncXY();
}

function lookAtDoor() {
  const door = B.post?.door;
  if (!door) return;
  const dx = door[0] + 0.5 - B.gx, dy = door[1] + 0.5 - B.gy;
  B.face = 'side'; B.flip = dx - dy < 0; B.sideUp = dx + dy < 0;
}

function watchGuests(nowMs) {
  if (B.act === 'bow') return;
  for (const g of G().guests?.list || []) {
    if (g.fade != null && g.fade < 0.5) continue;
    const d = Math.hypot(g.gx - B.gx, g.gy - B.gy);
    let s = seen.get(g);
    if (!s) { s = { hi: false, bye: false }; seen.set(g, s); }
    if (d > 4.5) continue;
    if (!s.hi && g.state !== 'leaving' && g.state !== 'leavePick') { s.hi = true; greet(nowMs, 'greet'); return; }
    if (!s.bye && (g.state === 'leaving' || g.state === 'leavePick') && s.hi) { s.bye = true; greet(nowMs, 'farewell'); return; }
  }
  // 길드원이 옆을 지나가면 목례(자주 하지 않는다)
  if (nowMs > B.nextNod && !B.act) {
    for (const m of G().members?.values?.() || []) {
      if (!m.path?.length || m.gx == null) continue;
      if (Math.hypot(m.gx - B.gx, m.gy - B.gy) < 2.2) {
        B.nextNod = nowMs + rnd(14000, 26000);
        B.face = 'down'; B.flip = false;
        doAct('nod', nowMs, 900);
        if (Math.random() < 0.5) say(line('member'), nowMs, 2000);
        return;
      }
    }
  }
}

function update(dt, nowMs) {
  const W = G().WORLD;
  if (!B.post) {
    B.post = findPost(W);
    if (!B.post) return;
    B.gx = B.post.tx + 0.5; B.gy = B.post.ty + 0.5; syncXY();
    B.nextIdle = nowMs + rnd(12000, 20000); B.nextGlance = nowMs + rnd(4000, 8000); B.nextNod = nowMs + 6000;
    try { G().reserved?.set?.(`ov_${B.post.tx}_${B.post.ty}`, 'butler'); } catch {}
    G().ACTORS.add(B);
    say('어서 오십시오', nowMs, 2400);
  }
  // 몬스터 습격: 제자리로 돌아가 안으로 들어오라고 손짓
  const wave = waveOn();
  if (wave && !B.wasWave) {
    B.wasWave = true;
    if (B.state !== 'post') goHome();
    say(line('wave'), nowMs, 2600);
  }
  if (!wave) B.wasWave = false;

  // 짧은 동작이 끝나면 다음 동작으로
  if (B.act && nowMs > B.actUntil) {
    const then = B.after; B.act = null; B.after = null;
    if (then) then();
  }
  if (B.act === 'bow' || B.act === 'nod' || B.act === 'usher') return; // 인사하는 동안은 멈춰 선다

  switch (B.state) {
    case 'post': {
      if (B.act) break;
      watchGuests(nowMs);
      if (B.act) break;
      if (wave) { if (nowMs > B.nextIdle) { B.nextIdle = nowMs + rnd(3500, 5000); doAct('usher', nowMs, 1600); } break; }
      if (nowMs > B.nextGlance) {
        B.nextGlance = nowMs + rnd(7000, 13000);
        lookAtDoor(); B.glanceUntil = nowMs + rnd(1500, 2800);
      }
      if (B.glanceUntil && nowMs > B.glanceUntil) { B.glanceUntil = 0; B.face = 'down'; B.flip = false; }
      if (nowMs > B.nextIdle) {
        B.nextIdle = nowMs + rnd(18000, 32000);
        B.glanceUntil = 0; B.face = 'down'; B.flip = false;
        const r = Math.random();
        if (r < 0.45 && patrol(nowMs)) break;
        if (r < 0.75) { doAct('watch', nowMs, 3200); if (Math.random() < 0.5) say(line(isNight() ? 'night' : 'idle'), nowMs, 2200); }
        else { doAct('nod', nowMs, 700); if (Math.random() < 0.4) say(line(isNight() ? 'night' : 'idle'), nowMs, 2200); }
      }
      break;
    }
    case 'patrol':
      watchGuests(nowMs);
      if (B.act === 'bow') break;
      if (B.path.length) step(dt);
      else { B.state = 'look'; B.lookUntil = nowMs + rnd(2500, 4500); B.face = 'side'; B.flip = Math.random() < 0.5; B.lookFlipAt = nowMs + 1200; }
      break;
    case 'look':
      watchGuests(nowMs);
      if (B.act === 'bow') break;
      if (nowMs > B.lookFlipAt) { B.flip = !B.flip; B.lookFlipAt = nowMs + rnd(1000, 1800); }
      if (nowMs > B.lookUntil) {
        if (Math.random() < 0.35) say(line('idle'), nowMs, 2000);
        goHome();
      }
      break;
    case 'return':
      watchGuests(nowMs);
      if (B.act === 'bow') break;
      if (B.path.length) step(dt);
      else { B.state = 'post'; B.face = 'down'; B.flip = false; B.nextGlance = nowMs + rnd(3000, 6000); }
      break;
  }
}

// ── 그리기 ───────────────────────────────────────────────────────────
function frameOf(t, nowMs) {
  const tt = t + B.phase;
  if (B.path.length && !B.act) {
    const k = Math.floor(tt * 6) % 4;
    if (B.face === 'side') return META.anims[B.sideUp ? 'side_up_walk' : 'side_walk'][k];
    return B.face === 'up' ? ['up_walk1', 'up', 'up_walk2', 'up'][k] : ['down_walk1', 'down', 'down_walk2', 'down'][k];
  }
  const blink = nowMs > B.blinkAt;
  if (nowMs > B.blinkAt + 150) B.blinkAt = nowMs + 2800 + Math.random() * 3500;
  if (B.act === 'bow') {
    const k = (nowMs - B.actStart) / (B.actUntil - B.actStart);
    return k < 0.2 || k > 0.8 ? 'bow1' : 'bow2';
  }
  if (B.act === 'nod') return 'bow1';
  if (B.act === 'usher') return 'usher';
  if (B.act === 'watch') return Math.floor((nowMs - B.actStart) / 700) % 2 ? 'watch2' : 'watch1';
  if (B.face === 'side') return B.sideUp ? 'side_up' : blink ? 'side_blink' : 'side';
  if (B.face === 'up') return 'up';
  if (B.state !== 'post') return blink ? 'down_blink' : 'down';
  if (blink) return 'post_blink';
  return Math.floor(tt / 1.6) % 2 ? 'post2' : 'post'; // 느린 숨쉬기
}

function draw(t, nowMs) {
  if (!ready) return;
  const gg = G(), ctx = gg.ctx, CS = gg.CS;
  const fw = META.frameW, fh = META.frameH, [fxp, fyp] = META.foot;
  const fi = FR[frameOf(t, nowMs)] ?? 0;
  const X = Math.round(B.x), Y = Math.round(B.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  ctx.fillRect(X - 5 * CS, Y - 1, 10 * CS, 2); ctx.fillRect(X - 4 * CS, Y - 2, 8 * CS, 3 + CS);
  if (B.flip) { ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(IMG, fi * fw, 0, fw, fh, X - (fw - fxp) * CS, Y - fyp * CS, fw * CS, fh * CS); }
  else ctx.drawImage(IMG, fi * fw, 0, fw, fh, X - fxp * CS, Y - fyp * CS, fw * CS, fh * CS);
  ctx.restore();
}
B.draw = draw;

// 말풍선(손님과 같은 종이 말풍선 모양)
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
function drawSay() {
  const gg = G(), ctx = gg.ctx, dpr = gg.dpr, CS = gg.CS;
  const u = Math.max(1, Math.round(dpr)), b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr), pad = Math.round(5 * dpr);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  ctx.textBaseline = 'top';
  const tw = Math.ceil(ctx.measureText(B.bubble.text).width);
  const w = b * 2 + pad * 2 + tw, h = b * 2 + fs + Math.round(2 * dpr) + pad;
  const hp = gg.screenOf(B.x, B.y - 26 * CS);
  const x = Math.round(hp.x - w / 2), y = Math.round(hp.y - h - 6 * u);
  pixelBox(ctx, x, y, w, h, PAPER, '#2c2d38', b);
  tail(ctx, hp.x, y + h - b, u, b, PAPER, '#2c2d38');
  ctx.fillStyle = '#2a2420';
  ctx.fillText(B.bubble.text, x + b + pad, Math.round(y + (h - fs) / 2));
}

function hit(wx, wy) {
  if (!ready || !B.post) return false;
  const CS = G().CS;
  return wx >= B.x - 8 * CS && wx <= B.x + 8 * CS && wy >= B.y - 26 * CS && wy <= B.y + 3;
}

// 손가락 모양 커서(길드원처럼). guild.js가 inline cursor를 비우므로 클래스로 준다.
const style = document.createElement('style');
style.textContent = 'canvas.butler-hit{cursor:pointer}';
document.head.appendChild(style);

let press = null;
const plugin = {
  name: 'butler',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!ready) { if (!loading) load(); return; }
    update(Math.min(dt, 0.1), nowMs);
  },
  drawWorld() {},
  drawUI(t, nowMs) {
    if (!ready || !B.post) return;
    if (B.bubble && nowMs < B.bubble.until) drawSay();
  },
  pointerdown(e, pos) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return false;
    if (!hit(pos.world.x, pos.world.y)) return false;
    try { if (G().hitTest(pos.x, pos.y)) return false; } catch {} // 길드원이 앞에 있으면 양보
    press = { x: e.clientX, y: e.clientY };
    return true;
  },
  pointermove() {},
  pointerup(e) {
    const pr = press; press = null;
    if (!pr || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 12) return;
    const nowMs = performance.now();
    B.face = 'down'; B.flip = false;
    doAct('bow', nowMs, 1200);
    say(line('click'), nowMs, 2400);
  },
  pointerhover(e, pos) {
    const over = hit(pos.world.x, pos.world.y);
    if (over !== B.hover) { B.hover = over; G().cv.classList.toggle('butler-hit', over); }
  },
  onState() {}
};

function expose() {
  const g = G();
  if (!g) return;
  g.butler = {
    get state() { return { state: B.state, act: B.act, gx: B.gx, gy: B.gy, post: B.post, bubble: B.bubble?.text || null, ready }; },
    actor: B,
    greet: () => greet(performance.now(), 'greet'),
    patrol: () => patrol(performance.now()),
    say: (text) => say(String(text), performance.now())
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
