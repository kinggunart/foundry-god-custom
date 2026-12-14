// 길드원 상호작용 플러그인: 탭 → 캐릭터 옆 간단 정보 쪽지, 끌어서 옮기기, 간식 주기(호감).
// guild.js가 월드를 불러온 뒤 import하고 default 객체를 플러그인 목록에 넣는다. guild.js는 고치지 않는다.
// 도트 규칙: 손으로 찍은 작은 격자를 오프스크린 캔버스에 1배로 그린 뒤 정수 배율로만 키운다.
import { growthFor } from '/character-growth.js';

const G = window.GUILD;
const AFF_KEY = 'guild.affection';
const DRAG_PX = 6;              // 이만큼(css px) 움직이면 탭이 아니라 끌기
const LIFT = 14;                // 들어 올린 높이(맵 px)
const SNACK_COOLDOWN = 6000;    // 같은 길드원에게 간식 다시 줄 수 있는 간격(ms)
const FLY_MS = 620;

// ── CSS 주입 ──────────────────────────────────────────────────────────
if (!document.querySelector('link[data-interact]')) {
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = '/guild/interact.css'; link.dataset.interact = '1';
  document.head.appendChild(link);
}

// ── 도트 그림 ─────────────────────────────────────────────────────────
const PAL = {
  k: '#2a2420', c: '#d9a05b', C: '#b8783a', h: '#f2c98a', d: '#5a3a26',
  r: '#e8574a', R: '#b3302a', w: '#ffd8c8', g: '#7cc35a', p: '#5fae4a', P: '#3d7a30',
  b: '#8a6a44', m: '#b8643a', M: '#8a4426', W: '#f9f4e6', s: '#dccfb1', f: '#5a3a26', F: '#8a5a3a',
  v: 'rgba(255,255,255,.8)', e: '#dccfb1', E: '#b9ab8c', y: '#ffe27a'
};
const ART = {
  cookie: [
    '..kkkkkk..',
    '.khhcccck.',
    'khccdcccck',
    'khcccccdCk',
    'kccdccccCk',
    'kccccdcCCk',
    'kcdcccccCk',
    'kcccccdCCk',
    '.kcCCCCCk.',
    '..kkkkkk..'
  ],
  apple: [
    '.....b.gg.',
    '.....bgg..',
    '.kkkkbkkk.',
    'kwrrrrrrrk',
    'kwwrrrrrRk',
    'kwrrrrrrRk',
    'krrrrrrrRk',
    'krrrrrrRRk',
    '.kRRRRRRk.',
    '..kkkkkk..'
  ],
  skewer: [
    '...b...',
    '.kkkkk.',
    'kmhmmMk',
    'kmmmMMk',
    'kkkkkkk',
    'kpgpppk',
    'kppppPk',
    'kkkkkkk',
    'kmhmmMk',
    'kmmmMMk',
    '.kkkkk.',
    '...b...',
    '...b...',
    '...b...'
  ],
  coffee: [
    '..v..v.....',
    '...v..v....',
    'kkkkkkkkk..',
    'kffffffFk..',
    'kWWWWWWskkk',
    'kWWWWWWsk.k',
    'kWWrrrWsk.k',
    'kWWWWWWskkk',
    'kWWWWWWsk..',
    '.kkkkkkk...'
  ],
  heart: [
    '.kk.kk.',
    'krrkrrk',
    'kwrrrrk',
    '.krrRk.',
    '..kRk..',
    '...k...'
  ],
  heartEmpty: [
    '.kk.kk.',
    'keekeek',
    'keeeeEk',
    '.keeEk.',
    '..kEk..',
    '...k...'
  ]
};
const SNACKS = [
  { key: 'cookie', name: '쿠키', crumb: '#d9a05b' },
  { key: 'apple', name: '사과', crumb: '#e8574a' },
  { key: 'skewer', name: '꼬치', crumb: '#b8643a' },
  { key: 'coffee', name: '커피', crumb: '#8a5a3a' }
];
function bake(rows) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, y, 1, 1); } }));
  return c;
}
const IMG = Object.fromEntries(Object.entries(ART).map(([k, rows]) => [k, bake(rows)]));
const URL_OF = Object.fromEntries(Object.entries(IMG).map(([k, c]) => [k, c.toDataURL()]));
// 정수 배율 <img> (css px = 원본 × n)
const pxImg = (key, n, cls = '') => `<img class="ia-px ${cls}" src="${URL_OF[key]}" width="${IMG[key].width * n}" height="${IMG[key].height * n}" alt="">`;

// ── 호감(간식) 저장 ───────────────────────────────────────────────────
const loadAff = () => { try { return JSON.parse(localStorage.getItem(AFF_KEY) || '{}') || {}; } catch { return {}; } };
let affection = loadAff();
const affOf = (id) => affection[id] || 0;
function addAff(id) {
  affection = loadAff(); // 다른 탭에서 바뀌었을 수도 있다
  affection[id] = (affection[id] || 0) + 1;
  try { localStorage.setItem(AFF_KEY, JSON.stringify(affection)); } catch {}
  return affection[id];
}
const lastSnack = new Map(); // id → 마지막 간식 시각(ms)

// ── 좌표 도우미 ───────────────────────────────────────────────────────
const W = () => G.WORLD;
function gridOf(x, y) { // 맵 px → 타일 좌표(실수). toScreen의 역변환
  const a = (x - W().ox) / 32, b = (y - W().oy) / 16;
  return [(a + b) / 2, (b - a) / 2];
}
function nearestWalkable(gx, gy) {
  const w = W();
  const tx0 = Math.floor(gx), ty0 = Math.floor(gy);
  if (w.walkable(tx0, ty0)) return [tx0, ty0];
  for (let r = 1; r <= 10; r++) {
    let best = null, bd = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const tx = tx0 + dx, ty = ty0 + dy;
      if (!w.walkable(tx, ty)) continue;
      const d = (tx + 0.5 - gx) ** 2 + (ty + 0.5 - gy) ** 2;
      if (d < bd) { bd = d; best = [tx, ty]; }
    }
    if (best) return best;
  }
  return [w.spawn.tx, w.spawn.ty];
}
const cssOf = (wx, wy) => { const p = G.screenOf(wx, wy); return { x: p.x / G.dpr, y: p.y / G.dpr }; };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
// 맵 좌표에서 도트 그림을 정수 배율(CS)로 찍는다
function blitPx(img, cx, by, alpha = 1) {
  const ctx = G.ctx, s = G.CS;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, Math.round(cx - (img.width * s) / 2), Math.round(by - img.height * s), img.width * s, img.height * s);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = prev;
}

// ── 말풍선(플러그인 몫) ───────────────────────────────────────────────
const says = new Map(); // id → { text, until }
function say(m, text, ms = 2400) { says.set(m.id, { text, until: G.now() + ms }); m.chatter = null; }
function coreBubble(m, nowMs) { // 코어가 머리 위에 상태 말풍선/아이콘을 그리는지
  return nowMs < m.celebrateUntil || m.status === 'waiting' || m.status === 'error' || (m.status === 'working' && m.atSpot);
}

// ── 정보 쪽지(팝업) ───────────────────────────────────────────────────
const stage = document.getElementById('stage') || document.body;
const pop = { el: null, m: null, side: 'r', refreshAt: 0, w: 0, h: 0 };
function buildPop() {
  const el = document.createElement('div');
  el.className = 'plate ia-pop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '길드원 정보');
  el.innerHTML = `
    <div class="ia-head"><span class="ia-ico"></span><b class="ia-name"></b><span class="ia-lv"></span><span class="chip"></span></div>
    <div class="ia-quest"></div>
    <div class="ia-meta"><span class="ia-pj"></span><span class="ia-job"></span></div>
    <div class="ia-act"></div>
    <div class="ia-love"><span class="k">호감</span><span class="ia-hearts"></span><small class="ia-cnt"></small></div>
    <div class="ia-pal"><span class="k">친한 동료</span><b class="ia-pal-name"></b><span class="ia-pal-heart">${pxImg('heart', 2)}</span></div>
    <div class="ia-btns">
      <button type="button" class="btn-ink ia-snack">${pxImg('cookie', 2)}<span>간식 주기</span></button>
      <button type="button" class="btn-ink ia-card">카드 보기</button>
    </div>
    <i class="ia-tail"></i>`;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.querySelector('.ia-snack').addEventListener('click', (e) => { if (pop.m) giveSnack(pop.m, e.currentTarget); });
  el.querySelector('.ia-card').addEventListener('click', () => {
    if (!pop.m) return;
    const id = pop.m.id;
    const panel = document.getElementById('panel');
    if (innerWidth <= 760 && panel?.classList.contains('closed')) { // 폰: 접힌 명부를 펴고 쪽지는 닫는다(명부가 화면 아래를 덮으므로)
      panel.classList.remove('closed');
      document.getElementById('panelToggle')?.setAttribute('aria-expanded', 'true');
      closePop();
    }
    G.focusMember(id, true);
  });
  stage.appendChild(el);
  return el;
}
function openPop(m) {
  if (!pop.el) pop.el = buildPop();
  pop.m = m;
  pop.refreshAt = 0;
  pop.el.hidden = false;
  pop.el.classList.remove('ia-in'); void pop.el.offsetWidth; pop.el.classList.add('ia-in');
  fillPop(G.now());
  placePop();
}
function closePop() {
  if (pop.el) pop.el.hidden = true;
  pop.m = null;
}
function fillPop(nowMs) {
  const m = pop.m, el = pop.el;
  if (!m || !el) return;
  const a = m.data || {};
  const q = (s) => el.querySelector(s);
  const ico = q('.ia-ico');
  if (ico.dataset.race !== m.race) { ico.innerHTML = G.iconSVG(m.race, 16); ico.dataset.race = m.race; }
  q('.ia-name').textContent = G.charName(a);
  const lv = growthFor(G.growth(), m.id).level;
  q('.ia-lv').textContent = `Lv ${lv}`;
  const [chipCls, chipLabel] = G.STATUS_CHIP[G.chipKey(m)] || G.STATUS_CHIP.rest;
  const chip = q('.chip');
  chip.className = `chip ${chipCls}`; chip.textContent = chipLabel;
  q('.ia-quest').textContent = a.title || '이름 없는 의뢰';
  el.classList.toggle('st-rest', m.status === 'rest');
  q('.ia-pj').textContent = a.project || '개인 작업';
  const job = G.CLASS_LABEL[String(m.key || '').split('_')[1]] || '';
  const trainLv = G.train?.level?.(m) || 0;
  q('.ia-job').textContent = `${G.tribeOf?.(m)?.name || G.RACE[m.race]?.name || ''} ${job}${trainLv > 0 ? ` · 근력 Lv.${trainLv}` : ''}`.trim();
  q('.ia-act').textContent = m.held ? '들려 있는 중' : G.social?.labelOf?.(m.id) || G.actText(m);
  const n = affOf(m.id);
  const filled = Math.min(5, n);
  const hs = q('.ia-hearts');
  const sig = String(filled);
  if (hs.dataset.sig !== sig) {
    hs.innerHTML = Array.from({ length: 5 }, (_, i) => pxImg(i < filled ? 'heart' : 'heartEmpty', 2)).join('');
    hs.dataset.sig = sig;
  }
  q('.ia-cnt').textContent = n ? `간식 ${n}번` : '아직 없음';
  // 친한 동료(social.js 친밀도가 가장 높은 길드원)
  const pal = G.social?.bestFriend?.(m.id);
  q('.ia-pal-name').textContent = pal ? pal.name : '아직 없음';
  q('.ia-pal').classList.toggle('none', !pal);
  const btn = q('.ia-snack');
  const left = (lastSnack.get(m.id) || -1e9) + SNACK_COOLDOWN - nowMs;
  btn.disabled = left > 0;
  btn.querySelector('span').textContent = left > 0 ? `냠냠 중 ${Math.ceil(left / 1000)}초` : '간식 주기';
}
function safeArea() {
  const vw = innerWidth, vh = innerHeight;
  const mobile = vw <= 760;
  const panelOpen = mobile && !document.getElementById('panel')?.classList.contains('closed');
  return {
    L: 8,
    R: mobile ? vw - 8 : vw - 352 - 26,
    T: mobile ? 112 : 78,
    B: mobile ? (panelOpen ? vh * 0.42 : vh - 104) : vh - 64
  };
}
function placePop() {
  const m = pop.m, el = pop.el;
  if (!m || !el) return;
  const r = G.cv.getBoundingClientRect();
  const sc = G.scale;
  const foot = cssOf(m.x, m.y), head = cssOf(m.x, G.headTop(m));
  const cx = foot.x + r.left, top = head.y + r.top - 4, bot = foot.y + r.top + 2;
  const hw = Math.max(6, 11 * G.CS * sc);
  const mid = Math.max(top + 10, (top + bot) / 2 - 6); // 꼬리가 가리킬 높이(가슴께)
  const A = safeArea();
  if (cx < A.L - hw || cx > A.R + hw || bot < A.T || top > A.B) { el.style.visibility = 'hidden'; return; }
  el.style.visibility = '';
  const w = el.offsetWidth, h = el.offsetHeight, gap = 12;
  const clampY = (y) => Math.max(A.T, Math.min(A.B - h, y));
  const clampX = (x) => Math.max(A.L, Math.min(A.R - w, x));
  const cands = [
    // 옆에 붙일 때는 머리 높이부터 아래로(머리 위 상태 말풍선을 가리지 않게)
    { side: 'r', x: cx + hw + gap, y: clampY(top - 8) },
    { side: 'l', x: cx - hw - gap - w, y: clampY(top - 8) },
    { side: 'u', x: clampX(cx - w / 2), y: top - gap - h },
    { side: 'd', x: clampX(cx - w / 2), y: bot + gap }
  ];
  const over = (c) => Math.max(0, A.L - c.x) + Math.max(0, c.x + w - A.R) + Math.max(0, A.T - c.y) + Math.max(0, c.y + h - A.B);
  // 지난번 방향이 아직 맞으면 유지(왔다 갔다 깜빡임 방지)
  let best = cands.find((c) => c.side === pop.side && over(c) === 0) || cands.find((c) => over(c) === 0);
  if (!best) { best = cands.reduce((a, b) => (over(b) < over(a) ? b : a)); best = { ...best, x: clampX(best.x), y: clampY(best.y) }; }
  pop.side = best.side;
  const x = Math.round(best.x), y = Math.round(best.y);
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  el.dataset.side = best.side;
  const tail = el.querySelector('.ia-tail');
  if (best.side === 'r' || best.side === 'l') { tail.style.top = `${Math.round(Math.max(10, Math.min(h - 22, mid - y - 6)))}px`; tail.style.left = ''; }
  else { tail.style.left = `${Math.round(Math.max(10, Math.min(w - 22, cx - x - 6)))}px`; tail.style.top = ''; }
}

// ── 끌기 ──────────────────────────────────────────────────────────────
let press = null;   // 길드원 위에서 누름(아직 탭인지 끌기인지 모름)
let held = null;    // 들고 있는 길드원
let bgPress = null; // 빈 곳 누름(탭이면 쪽지 닫기)
const HOLD_LINES = ['으앗!', '내려 줘~', '높다!', '어디 가는 거야?'];
const DROP_LINES = ['휴~', '여기는 어디?', '다시 일하러 가야지'];

function shadowActor() {
  const act = {
    gx: 0, gy: 0, x: 0, y: 0, tile: null,
    draw() {
      const ctx = G.ctx;
      if (act.tile) { // 내려놓을 칸: 계단식 마름모 테두리(형광 노랑)
        const [tx, ty] = act.tile;
        const [x0, y0] = W().toScreen(tx, ty);
        ctx.fillStyle = 'rgba(255,226,122,.85)';
        for (let dy = 0; dy < 32; dy++) {
          const hw = dy < 16 ? 2 * dy + 2 : 2 * (31 - dy) + 2;
          ctx.fillRect(Math.round(x0 - hw), Math.round(y0 + dy), 2, 1);
          ctx.fillRect(Math.round(x0 + hw - 2), Math.round(y0 + dy), 2, 1);
        }
      }
      // 바닥 그림자: 높이 들수록 작고 옅게
      const l = held ? held.lift : 0;
      const w = Math.max(8, Math.round(10 * G.CS - l / 3)) & ~1;
      const X = Math.round(act.x), Y = Math.round(act.y);
      ctx.fillStyle = `rgba(30,15,10,${(0.38 - l * 0.008).toFixed(2)})`;
      ctx.fillRect(X - w / 2, Y - 1, w, 2);
      ctx.fillRect(X - w / 2 + 2, Y - 2, w - 4, 4);
    }
  };
  return act;
}
function startDrag(m, pos) {
  closePop();
  const act = shadowActor();
  held = {
    m, lift: 0, phase: 'hold', fx: m.x, fy: m.y,
    gdx: pos.world.x - m.x, gdy: pos.world.y - m.y, // 집은 곳과 발 사이 거리
    act, t0: 0, from: null, to: null, tile: null
  };
  m.held = true;
  m.forceAnim = 'cheer';
  m.path = []; m.atSpot = false; m.face = 'down';
  G.ACTORS.add(act);
  G.cv.classList.add('dragging');
  say(m, pick(HOLD_LINES), 1800);
  // 집어 올릴 때 작은 먼지
  dust(m.x, m.y, 5);
}
function moveDrag(pos) {
  if (!held || held.phase !== 'hold') return;
  const w = W();
  held.fx = Math.max(0, Math.min(w.width, pos.world.x - held.gdx));
  held.fy = Math.max(0, Math.min(w.height, pos.world.y - held.gdy + LIFT));
}
function drop() {
  if (!held || held.phase !== 'hold') return;
  const [gx, gy] = gridOf(held.fx, held.fy);
  const [tx, ty] = nearestWalkable(gx, gy);
  const [x, y] = W().toScreen(tx + 0.5, ty + 0.5);
  held.phase = 'land';
  held.t0 = G.now();
  held.from = { x: held.fx, y: held.fy, lift: held.lift };
  held.to = { x, y, tx, ty };
}
function finishDrop() {
  const { m, act, to } = held;
  G.ACTORS.delete(act);
  held = null;
  G.cv.classList.remove('dragging');
  delete m.held;
  if (m.forceAnim === 'cheer') delete m.forceAnim;
  m.gx = to.tx + 0.5; m.gy = to.ty + 0.5;
  [m.x, m.y] = W().toScreen(m.gx, m.gy);
  dust(m.x, m.y, 12);
  // 자리 내놓고 새 칸에서 다시 길 찾기
  if (m.spot && G.reserved.get(m.spot.id) === m.id) G.reserved.delete(m.spot.id);
  m.spot = null; m.path = []; m.atSpot = false; m.holdUntil = 0;
  G.assignSpots(G.now());
  say(m, pick(DROP_LINES), 1800);
}
function dust(x, y, n) {
  for (let i = 0; i < n; i++) {
    const dir = i % 2 ? 1 : -1;
    G.spawn({ x: x + dir * (4 + Math.random() * 10), y: y - 1 - Math.random() * 3, vx: dir * (18 + Math.random() * 26), vy: -8 - Math.random() * 14, g: 50, life: 0.5, max: 0.5, c: 'rgba(236,226,204,A)', s: 2 });
  }
}
function updateHeld(dt, nowMs, t) {
  const m = held.m;
  if (!G.members.has(m.id)) { G.ACTORS.delete(held.act); held = null; G.cv.classList.remove('dragging'); return; }
  m.path = []; m.atSpot = false; m.face = 'down';
  let fx = held.fx, fy = held.fy;
  if (held.phase === 'hold') {
    m.forceAnim = 'cheer';
    const target = LIFT + Math.round(Math.sin(t * 7) * 2);
    held.lift += (target - held.lift) * Math.min(1, dt * 14);
    const [gx, gy] = gridOf(fx, fy);
    held.act.tile = nearestWalkable(gx, gy);
  } else {
    const k = Math.min(1, (nowMs - held.t0) / 140);
    const e = k * k;
    fx = held.from.x + (held.to.x - held.from.x) * e;
    fy = held.from.y + (held.to.y - held.from.y) * e;
    held.lift = held.from.lift * (1 - e);
    held.act.tile = [held.to.tx, held.to.ty];
    if (k >= 1) { held.fx = fx; held.fy = fy; finishDrop(); return; }
  }
  const [gx, gy] = gridOf(fx, fy);
  // 공중에 든 길드원은 책상·벽보다 앞에 보여야 한다: 깊이 정렬용 타일 좌표를 맵 맨 앞으로 보낸다.
  // (진짜 바닥 칸은 그림자 actor가 갖고, 내려놓을 때 m.gx/gy를 제대로 다시 넣는다)
  m.gx = W().gw + 8; m.gy = W().gh + 8;
  m.x = fx; m.y = fy - held.lift;
  Object.assign(held.act, { x: fx, y: fy, gx: gx - 0.02, gy: gy - 0.02 });
}

// ── 간식 ──────────────────────────────────────────────────────────────
const flying = []; // { m, snack, sx, sy, t0 }
const hearts = []; // { x, y, vy, life, max, delay, sway }
function giveSnack(m, fromEl) {
  const nowMs = G.now();
  if ((lastSnack.get(m.id) || -1e9) + SNACK_COOLDOWN > nowMs) return;
  lastSnack.set(m.id, nowMs);
  const snack = pick(SNACKS);
  // 버튼 위치에서 출발해 캐릭터 입으로 포물선을 그리며 날아간다
  const r = G.cv.getBoundingClientRect();
  let start;
  if (fromEl) {
    const b = fromEl.getBoundingClientRect();
    start = G.toWorld(b.left + 14 - r.left, b.top + b.height / 2 - r.top);
  } else start = { x: m.x + 60, y: m.y - 80 };
  flying.push({ m, snack, sx: start.x, sy: start.y, t0: nowMs });
  fillPop(nowMs);
}
function mouthOf(m) { return { x: m.x, y: G.headTop(m) + 13 * G.CS }; }
function eat(m, snack) {
  const nowMs = G.now();
  const n = addAff(m.id);
  const mo = mouthOf(m);
  for (let i = 0; i < 7; i++) G.spawn({ x: mo.x + (Math.random() - 0.5) * 10, y: mo.y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, g: 140, life: 0.7, max: 0.7, c: snack.crumb, s: 2 });
  for (let i = 0; i < 5; i++) G.spawn({ x: mo.x + (Math.random() - 0.5) * 34, y: mo.y - 20 - Math.random() * 20, vx: 0, vy: -10, g: 0, life: 0.9, max: 0.9, c: '#ffe27a', s: 2 });
  const k = Math.min(4, 2 + Math.floor(n / 5));
  for (let i = 0; i < k; i++) hearts.push({ x: m.x + (i - (k - 1) / 2) * 12, y: G.headTop(m) - 2, vy: -20 - Math.random() * 6, life: 1.5, max: 1.5, delay: i * 0.16, sway: Math.random() * 6 });
  if (!m.held) { m.forceAnim = 'cheer'; m._iaAnimUntil = nowMs + 1800; }
  say(m, pick(['냠냠!', '고마워!', '맛있다~', `${snack.name} 최고!`, '힘이 난다!']), 2400);
  if (pop.m === m) fillPop(nowMs);
}
function updateSnacks(dt, nowMs) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    if (!G.members.has(f.m.id)) { flying.splice(i, 1); continue; }
    if ((nowMs - f.t0) / FLY_MS >= 1) { flying.splice(i, 1); eat(f.m, f.snack); }
  }
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    if (h.delay > 0) { h.delay -= dt; continue; }
    h.life -= dt;
    if (h.life <= 0) { hearts.splice(i, 1); continue; }
    h.y += h.vy * dt;
  }
  for (const m of G.members.values()) {
    if (m._iaAnimUntil && nowMs > m._iaAnimUntil) {
      if (!m.held && m.forceAnim === 'cheer') delete m.forceAnim;
      delete m._iaAnimUntil;
    }
  }
}
function drawSnacks(t, nowMs) {
  for (const f of flying) {
    const k = Math.min(1, (nowMs - f.t0) / FLY_MS);
    const to = mouthOf(f.m);
    const d = Math.hypot(to.x - f.sx, to.y - f.sy);
    const x = f.sx + (to.x - f.sx) * k;
    const y = f.sy + (to.y - f.sy) * k - Math.sin(Math.PI * k) * (24 + d * 0.25);
    const img = IMG[f.snack.key];
    blitPx(img, x, y + (img.height * G.CS) / 2);
  }
  for (const h of hearts) {
    if (h.delay > 0) continue;
    const a = Math.min(1, h.life / h.max * 2.2);
    const x = h.x + Math.round(Math.sin((h.max - h.life) * 5 + h.sway) * 3);
    blitPx(IMG.heart, x, h.y, a);
  }
}

// ── 화면 UI: 플러그인 말풍선 ─────────────────────────────────────────
function drawSays(nowMs) {
  const dpr = G.dpr;
  for (const [id, s] of says) {
    const m = G.members.get(id);
    if (!m || nowMs > s.until) { says.delete(id); continue; }
    if (m.fade < 0.5) continue;
    const p = G.screenOf(m.x, G.headTop(m));
    const off = coreBubble(m, nowMs) ? Math.round(26 * dpr) : 0;
    G.drawBubble(p.x, p.y - off, s.text, 'work');
  }
}

// ── 입력 ──────────────────────────────────────────────────────────────
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
// 빈 곳을 "탭"하면 닫는다(끌어서 카메라를 옮기는 건 닫지 않는다)
G.cv.addEventListener('pointerup', (e) => {
  if (!bgPress || bgPress.id !== e.pointerId) return;
  const moved = Math.abs(e.clientX - bgPress.x) + Math.abs(e.clientY - bgPress.y) > DRAG_PX;
  bgPress = null;
  if (!moved) closePop();
});
// 캔버스 밖(명부·HUD 등)을 누르면 닫는다
document.addEventListener('pointerdown', (e) => {
  if (!pop.m || e.target === G.cv || pop.el?.contains(e.target)) return;
  if (e.target.closest?.('.hud-bottom')) return; // 확대·축소 버튼은 쪽지를 유지
  closePop();
}, true);

export default {
  name: 'interact',
  update(dt, nowMs, t) {
    if (held) updateHeld(dt, nowMs, t);
    updateSnacks(dt, nowMs);
    if (pop.m && !G.members.has(pop.m.id)) closePop();
    if (pop.m && nowMs > pop.refreshAt) { fillPop(nowMs); pop.refreshAt = nowMs + 300; }
  },
  drawWorld(t, nowMs) { drawSnacks(t, nowMs); },
  drawUI(t, nowMs) {
    drawSays(nowMs);
    if (pop.m) placePop();
  },
  pointerdown(e, pos) {
    if (held) return true;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return false;
    const m = G.hitTest(pos.x, pos.y);
    if (!m || m.fade < 0.5 || m.leaving) { bgPress = { x: e.clientX, y: e.clientY, id: e.pointerId }; return false; }
    bgPress = null;
    press = { m, x: e.clientX, y: e.clientY, id: e.pointerId };
    return true;
  },
  pointermove(e, pos) {
    if (held) { moveDrag(pos); return; }
    if (!press || press.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX && G.members.has(press.m.id)) {
      startDrag(press.m, pos);
      press = null;
      moveDrag(pos);
    }
  },
  pointerup(e) {
    if (held) { drop(); press = null; return; }
    if (!press) return;
    const m = press.m;
    press = null;
    if (e.type === 'pointercancel' || !G.members.has(m.id)) return;
    // 탭: 같은 길드원이면 쪽지 닫기, 아니면 열기. 명부 카드 강조는 늘 함께
    G.focusMember(m.id, false);
    if (pop.m === m) closePop();
    else openPop(m);
  },
  onState() {
    if (pop.m && !G.members.has(pop.m.id)) closePop();
    else if (pop.m) fillPop(G.now());
  }
};
