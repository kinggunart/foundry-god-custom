// 낮·밤 순환 플러그인. 실제 시계로 3시간마다 낮과 밤이 바뀐다(00–03 낮, 03–06 밤, 06–09 낮 …).
// - 바뀌기 전 10분은 노을(낮→밤)·새벽(밤→낮). 색은 호박색(노을)·남청색(밤)만 쓴다. 보라·분홍 없음.
// - 밤에는 바깥(마당·광산·정원·맵 밖)에만 남청색 그림자판을 곱하기(multiply)로 얹는다. 실내(방 바닥·벽면)는 낮과 똑같이 밝다.
//   가로등·벽등·광산 등불·포털·바깥으로 난 문은
//   그림자판에 구멍을 뚫고 따뜻한 빛 웅덩이를 더한다. 빛은 2px 칸 단위 계단 + 바둑판 디더(부드러운 흐림 없음).
// - 그림자판·빛판·노을판은 화면 밖 캔버스에 한 번만 그려 둔다.
// - 밤에는 쉬는 길드원 일부가 수면실·소파로 가서 자고, 일하는 길드원은 그대로 야근한다(칩에 인원 표시).
// - 다른 모듈용: GUILD.daynight = { phase(), isNight(), light(), nextChangeAt(), ... } / window 이벤트 'guild:daynight'
// 시험용: ?daynight=fast (한 구간 60초), ?daynight=night | day | dusk | dawn (고정)
// guild.js는 건드리지 않고 window.GUILD 핸들만 쓴다.

const G = () => window.GUILD;
const MODE = (new URLSearchParams(location.search).get('daynight') || '').toLowerCase();
const FAST = MODE === 'fast';
const BLOCK = FAST ? 60e3 : 3 * 3600e3;      // 낮·밤 한 구간
const TRANS = FAST ? 10e3 : 10 * 60e3;       // 노을·새벽 길이(구간 끝부분)
const PHASES = ['day', 'dusk', 'night', 'dawn'];
let forced = PHASES.includes(MODE) ? MODE : null;

// ── 색 ──────────────────────────────────────────────────────────────
const NIGHT_RGB = [22, 46, 88];          // 남청색(곱하기). R < G < B → 보라 없음
const A_OUT = 0.76;                       // 바깥 밤 그림자 진하기. 실내(방 바닥·벽면)는 0 — 밤에도 낮과 똑같이 밝다
const DUSK_RGB = [255, 186, 104];         // 노을 호박색(곱하기), 바깥에만
const WARM = '255,196,112';               // 가로등 빛
const LS = 2;                              // 그림자판 1칸 = 월드 2px (캐릭터 도트 배율과 같다)

// ── 시간 계산 ────────────────────────────────────────────────────────
const tzMs = () => new Date().getTimezoneOffset() * 60000;
function clock(nowEpoch = Date.now()) {
  if (forced) {
    const light = { day: 1, dusk: 0.5, night: 0, dawn: 0.5 }[forced];
    return { phase: forced, night: forced === 'night' || forced === 'dawn', light, p: 0.5, next: null, left: null };
  }
  const local = nowEpoch - tzMs();
  const block = Math.floor(local / BLOCK);
  const night = block % 2 === 1; // 하루가 BLOCK×2의 배수라 자정을 넘어도 짝·홀이 맞는다
  const left = (block + 1) * BLOCK - local;
  const next = nowEpoch + left;
  if (left <= TRANS) {
    const p = 1 - left / TRANS; // 0 → 1
    return night ? { phase: 'dawn', night, light: p, p, next, left } : { phase: 'dusk', night, light: 1 - p, p, next, left };
  }
  return { phase: night ? 'night' : 'day', night, light: night ? 0 : 1, p: 0, next, left };
}
let C = clock();

// ── 손도트(1글자 = 1칸) ──────────────────────────────────────────────
const PAL = {
  k: '#2a2420', y: '#f2c14e', Y: '#ffe98a', W: '#ffffff', o: '#c9932b', O: '#a8761c',
  L: '#f9f4e6', S: '#8d96a6', s: '#ffe98a', h: '#e0b24a'
};
const ICON = {
  sun: [
    '.....oo.....',
    '.o...oo...o.',
    '..o.kkkk.o..',
    '...kYYyyk...',
    '..kYWYyyyk..',
    'ookYYyyyykoo',
    'ookyyyyyykoo',
    '..kyyyyyOk..',
    '...kyyOOk...',
    '..o.kkkk.o..',
    '.o...oo...o.',
    '.....oo.....'
  ],
  sunset: [
    '............',
    '.....oo.....',
    '.o...oo...o.',
    '..o.kkkk.o..',
    '...kYYyyk...',
    '..kYWyyyyk..',
    'ookyyyyyykoo',
    '..kyyyyyOk..',
    'kkkkkkkkkkkk',
    '............',
    '.hhhh..hhh..',
    '...hhh..hh..'
  ],
  moon: [
    '....kkkk....',
    '..kkLLLLk...',
    '.kLLLkkkk...',
    '.kLLk.......',
    'kLLk........',
    'kLLk......s.',
    'kLLk.....sWs',
    'kLSk......s.',
    '.kLSk.......',
    '.kLSSkkkk...',
    '..kkSSSSk...',
    '....kkkk....'
  ]
};
const ZZZ = ['kkkk', '..k.', '.k..', 'kkkk'];
function glyph(rows, pal = PAL) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const Z_IMG = glyph(ZZZ, { k: '#dfe9f2' });

// 손으로 찍은 별 자리(맵 바깥 어두운 곳, 월드 px). 맵 마름모 안에 들어가는 점은 불러올 때 뺀다.
const STARS = [
  [200, 120, 1], [420, 60, 0], [640, 210, 0], [880, 90, 1], [1100, 40, 0], [300, 380, 0], [150, 560, 1], [760, 330, 0], [560, 470, 0],
  [1650, 150, 0], [1800, 60, 1], [2100, 180, 0], [2400, 90, 1], [2700, 260, 0], [3000, 420, 1], [3200, 150, 0], [2550, 520, 0], [2900, 640, 0],
  [120, 1200, 0], [260, 1050, 1], [400, 1500, 0], [700, 1680, 1], [180, 1620, 0],
  [3100, 1500, 1], [2800, 1650, 0], [3250, 1250, 0], [2500, 1700, 0], [3020, 1340, 0],
  [-220, 300, 0], [-160, 980, 1], [3520, 700, 0], [3480, 260, 1], [1500, -140, 0], [2200, -90, 0], [1200, 1900, 0], [2300, 1880, 1]
];

// ── 빛 목록·그림자판 ─────────────────────────────────────────────────
let ready = false;
let dark = null, warm = null, duskC = null; // 화면 밖 캔버스(한 번만 그린다)
let lightsStatic = [];
let stars = [];
let flies = [];
let mapW = 0, mapH = 0;

const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// 타원 빛 웅덩이를 칸 단위 가로줄로 채운다. 가장자리 1.5칸은 바둑판 디더.
function span(g, X, Y, ax, ay) {
  if (ax < 0.5 || ay < 0.5) return;
  const D = 1.5, bx = ax + D, by = ay + D * (ay / ax);
  const y0 = Math.floor(Y - by), y1 = Math.ceil(Y + by);
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - Y;
    const wi = Math.abs(dy) < ay ? ax * Math.sqrt(1 - (dy / ay) ** 2) : -1;
    const wo = Math.abs(dy) < by ? bx * Math.sqrt(1 - (dy / by) ** 2) : -1;
    let li = Math.round(X), ri = li;
    if (wi > 0) { li = Math.round(X - wi); ri = Math.round(X + wi); if (ri > li) g.fillRect(li, y, ri - li, 1); }
    if (wo > 0) {
      const lo = Math.round(X - wo), ro = Math.round(X + wo);
      for (let x = lo; x < li; x++) if ((x + y) & 1) g.fillRect(x, y, 1, 1);
      for (let x = ri; x < ro; x++) if ((x + y) & 1) g.fillRect(x, y, 1, 1);
    }
  }
}
// 계단식 웅덩이: 바깥 고리부터 rings겹. 겹칠수록 가운데가 밝다.
function pool(g, cx, cy, rx, ry, rings) {
  for (let k = 0; k < rings; k++) {
    const f = 1 - k / rings;
    span(g, cx / LS, cy / LS, (rx * f) / LS, (ry * f) / LS);
  }
}
const isCool = (c) => { const [r, , b] = c.split(',').map(Number); return b > r; };

// 빛 세기·거리: 바깥 밤이 아늑하게 보이도록 넉넉하게(반경 약 1.8배, 겹수 늘림)
function collectLights() {
  const W = G().WORLD;
  const out = [];
  const outdoorAt = (x, y) => { const a = (x - W.ox) / 32, b = (y - W.oy) / 16; const r = W.roomOf((a + b) / 2, (b - a) / 2); return !r || r.outdoor; };
  // 맵에 적힌 광원(광산 등불·벽등·창·화면 …). 실내 것은 어차피 가려지지만 벽 바깥으로 번지는 빛이 된다.
  for (const o of W.glows || []) {
    if ((o.r || 0) >= 70 && (o.z || 0) >= 60) continue; // 가로등 머리 빛은 아래 등불 웅덩이가 맡는다(겹쳐서 밤이 사라지지 않게)
    const [x, y] = W.toScreen(o.gx, o.gy, o.z || 0);
    const r = Math.max(16, o.r || 20) * 2.1;
    const cool = isCool(o.c);
    out.push({ x, y, rx: r, ry: r * 0.85, c: o.c, cut: 0.16, glow: cool ? 0.03 : 0.045, rings: 6 });
  }
  // 바닥에 떨어지는 등불 웅덩이(가로등은 길 사이가 이어 보이게 멀리)
  const LAMP = {
    lampPost: { r: 190, head: 46, rings: 9 }, mine_props_lantern_post_x: { r: 110, head: 26, rings: 7 },
    amenity_props_stoneLantern: { r: 100, head: 26, rings: 7 }, amenity_props_dimLamp: { r: 80, head: 22, rings: 6 }, floorLamp: { r: 90, head: 26, rings: 6 }
  };
  for (const s of W.statics) {
    const L = LAMP[s.img];
    if (L) {
      const [gx, gy] = W.toScreen((s.fp[0] + s.fp[1]) / 2, (s.fp[2] + s.fp[3]) / 2);
      out.push({ x: gx, y: gy, rx: L.r, ry: L.r * 0.5, c: WARM, cut: 0.15, glow: 0.04, rings: L.rings });
      out.push({ x: s.x + s.w / 2, y: s.y + 6, rx: L.head, ry: L.head, c: '255,230,170', cut: 0.3, glow: 0.09, rings: 4 });
    } else if (s.img === 'mine_props_portal_x') {
      const cx = s.x + s.w / 2, cy = s.y + s.h * 0.55; // 광산 포털: 큰 청록 빛
      out.push({ x: cx, y: cy, rx: 200, ry: 130, c: '120,236,246', cut: 0.2, glow: 0.04, rings: 8 });
    } else if (/arcade|vending|clawMachine/.test(s.img) && outdoorAt(s.x + s.w / 2, s.y + s.h)) {
      out.push({ x: s.x + s.w / 2, y: s.y + s.h * 0.4, rx: 60, ry: 50, c: '160,230,240', cut: 0.2, glow: 0.03, rings: 4 });
    }
  }
  // 바깥으로 난 문: 실내 불빛이 마당 쪽으로 은은하게 샌다
  const doorOut = [];
  for (const d of W.doors || []) { const r = W.rooms.find((q) => q.id === d.walk); if (r?.outdoor) doorOut.push(d.out); }
  if (W.gateDoor) doorOut.push(W.gateDoor.from);
  for (const [tx, ty] of doorOut) {
    const [x, y] = W.toScreen(tx + 0.5, ty + 0.5);
    out.push({ x, y, rx: 70, ry: 36, c: '255,206,140', cut: 0.2, glow: 0.035, rings: 5 });
  }
  return out;
}

// 실내: 방 바닥 마름모 + 벽 높이(84px, 벽 스프라이트에서 잰 값)만큼 위로 늘린 육각형.
// 한 번에 채워서(nonzero) 겹친 곳도 한 번만 깎인다 → 실내는 그림자 0.
const WALL_H = 86;
function indoorPath(g) {
  const W = G().WORLD;
  const rows = W.roomGrid;
  g.beginPath();
  for (let ty = 0; ty < W.gh; ty++) for (let tx = 0; tx < W.gw; tx++) {
    let room;
    if (rows) { const ch = rows[ty]?.[tx]; if (!ch || ch === '.') continue; room = W.rooms[parseInt(ch, 36)]; }
    else room = W.roomOf(tx + 0.5, ty + 0.5);
    if (!room || room.outdoor || /^(yard|outside|out)/.test(room.id)) continue;
    const [ax, ay] = W.toScreen(tx, ty), [bx, by] = W.toScreen(tx + 1, ty), [cx, cy] = W.toScreen(tx + 1, ty + 1), [dx, dy] = W.toScreen(tx, ty + 1);
    const s = 1 / LS;
    g.moveTo(ax * s, (ay - WALL_H) * s); g.lineTo(bx * s, (by - WALL_H) * s); g.lineTo(bx * s, by * s);
    g.lineTo(cx * s, cy * s); g.lineTo(dx * s, dy * s); g.lineTo(dx * s, (dy - WALL_H) * s); g.closePath();
  }
}
function cutIndoor(g) {
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  indoorPath(g); g.fill();
  g.globalCompositeOperation = 'source-over';
}

function buildBase() {
  const W = G().WORLD;
  mapW = W.width; mapH = W.height;
  const cw = Math.ceil(mapW / LS), ch = Math.ceil(mapH / LS);
  dark = newCanvas(cw, ch); warm = newCanvas(cw, ch); duskC = newCanvas(cw, ch);
  const g = dark.getContext('2d');
  g.fillStyle = `rgba(${NIGHT_RGB},${A_OUT})`;
  g.fillRect(0, 0, cw, ch);
  lightsStatic = collectLights();
  g.globalCompositeOperation = 'destination-out';
  for (const L of lightsStatic) { g.fillStyle = `rgba(0,0,0,${L.cut})`; pool(g, L.x, L.y, L.rx, L.ry, L.rings); }
  cutIndoor(g);
  // 따뜻한 빛(더하기) — 실내에는 아무것도 얹지 않는다
  const w = warm.getContext('2d');
  w.globalCompositeOperation = 'lighter';
  for (const L of lightsStatic) { w.fillStyle = `rgba(${L.c},${L.glow})`; pool(w, L.x, L.y, L.rx * 0.8, L.ry * 0.8, L.rings); }
  cutIndoor(w);
  // 노을 호박색판 — 바깥에만
  const d = duskC.getContext('2d');
  d.fillStyle = `rgb(${DUSK_RGB})`; d.fillRect(0, 0, cw, ch);
  cutIndoor(d);
  // 별: 맵 마름모 밖에 있는 것만
  const M = 1.5 + (W.outer?.dark || 0); // 맵 밖 바깥 땅(outer)이 보이는 곳에는 별을 찍지 않는다
  const inside = (x, y) => { const a = (x - W.ox) / 32, b = (y - W.oy) / 16; const gx = (a + b) / 2, gy = (b - a) / 2; return gx > -M && gy > -M && gx < W.gw + M && gy < W.gh + M; };
  stars = STARS.filter(([x, y]) => !inside(x, y)).map(([x, y, big], i) => ({ x, y, big, ph: (i * 2.399) % 6.28, sp: 0.6 + ((i * 7) % 5) * 0.18 }));
  // 반딧불: 정원 칸 위
  const garden = (W.roomTiles?.('garden') || []).slice();
  const pickT = (i) => garden.length ? garden[(i * 7 + 3) % garden.length] : [19, 32];
  flies = Array.from({ length: 9 }, (_, i) => { const [tx, ty] = pickT(i); return { tx: tx + 0.5, ty: ty + 0.5, ph: i * 1.7, sp: 0.35 + (i % 4) * 0.08, z: 14 + (i % 3) * 8 }; });
  ready = true;
}


const onDesk = (m) => m.status === 'working' && m.atSpot && !m.leaving && (m.spot?.kind === 'desk' || m.spot?.kind === 'coop');

// ── 밤 행동: 잠자기·야근 ─────────────────────────────────────────────
const sleepers = new Map(); // memberId → spotId
let skip = new Set();       // 이번 밤에 다른 모듈이 데려간 길드원은 다시 재우지 않는다
let nightKey = '';
let nextBehave = 0;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function release(m, reassign) {
  sleepers.delete(m.id);
  delete m._dnSleep;
  if (reassign) { m.holdUntil = 0; m.wanderAt = 0; }
}
function behave(nowMs) {
  const g = G();
  const W = g.WORLD;
  const sleepy = C.night && C.phase === 'night';
  const key = C.next ? String(C.next) : forced || '';
  if (key !== nightKey) { nightKey = key; skip = new Set(); }
  let changed = false;
  // 잠든 길드원 점검: 일이 생겼거나, 누가 데려갔거나, 아침이면 깨운다
  for (const [id, spotId] of [...sleepers]) {
    const m = g.members.get(id);
    if (!m) { sleepers.delete(id); continue; }
    if (m.status !== 'rest' || m.leaving) { release(m, true); changed = true; continue; }
    if (m.held || m.spot?.id !== spotId) { release(m, false); skip.add(id); continue; }
    if (!sleepy) { release(m, true); changed = true; continue; }
    m.holdUntil = nowMs + 60000; // 계속 붙잡아 둔다(플러그인이 멈추면 1분 뒤 풀림)
  }
  if (sleepy) {
    const napSpots = W.spots.filter((s) => s.act === 'nap');
    const restSpots = W.spots.filter((s) => s.kind === 'leisure' && s.act === 'relax');
    const freeSpot = (list, m) => list.find((s) => !g.reserved.has(s.id) || g.reserved.get(s.id) === m.id);
    const idle = [...g.members.values()].filter((m) => m.status === 'rest' && !m.leaving && !m.held && !sleepers.has(m.id) && !skip.has(m.id)
      && !m.forceAnim && !m._social && nowMs > (m.holdUntil || 0) && hash(m.id + nightKey) % 10 < 7);
    for (const m of idle) {
      const s = freeSpot(napSpots, m) || freeSpot(restSpots, m);
      if (!s) break;
      if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
      g.reserved.set(s.id, m.id);
      g.sendTo(m, s);
      m.holdUntil = nowMs + 60000;
      m._dnSleep = s.id;
      sleepers.set(m.id, s.id);
    }
  }
  if (changed) g.assignSpots(nowMs);
}

// ── HUD 칩 ──────────────────────────────────────────────────────────
const LABEL = { day: '낮', dusk: '노을', night: '밤', dawn: '새벽' };
let chip = null, chipIcon = null, chipText = null, chipSub = null, chipIconKey = '';
function makeChip() {
  if (chip || !document.querySelector('.hud-top')) return;
  const st = document.createElement('style');
  st.textContent = `
.dn-chip { display: flex; align-items: center; gap: 7px; padding: 6px 11px 6px 8px; align-self: flex-start; }
.dn-chip canvas { width: 24px; height: 24px; image-rendering: pixelated; flex: none; }
.dn-chip .dn-t { display: flex; flex-direction: column; gap: 2px; line-height: 1; }
.dn-chip b { font-size: 12px; font-weight: 700; white-space: nowrap; color: var(--ink, #2a2420); }
.dn-chip small { font-size: 12px; color: var(--ink-soft, #6b6157); white-space: nowrap; }
.dn-chip small:empty { display: none; }
.dn-chip.night { background: #dfe6ea; }
@media (max-width: 760px) { .dn-chip { padding: 5px 8px 5px 6px; gap: 5px; align-self: stretch; } .dn-chip small { display: none; } }`;
  document.head.appendChild(st);
  chip = document.createElement('div');
  chip.className = 'plate dn-chip';
  chip.setAttribute('role', 'status');
  chipIcon = document.createElement('canvas'); chipIcon.width = 12; chipIcon.height = 12;
  const tw = document.createElement('div'); tw.className = 'dn-t';
  chipText = document.createElement('b'); chipSub = document.createElement('small');
  tw.append(chipText, chipSub);
  chip.append(chipIcon, tw);
  const plate = document.querySelector('.hud-top .guild-plate');
  if (plate) plate.after(chip); else document.querySelector('.hud-top').prepend(chip);
}
function fmtLeft(ms) {
  if (ms == null) return '고정';
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (FAST || s < 60) return `${s}초 남음`;
  const m = Math.ceil(s / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} 남음`;
}
let shiftCount = 0;
function renderChip() {
  makeChip();
  if (!chip) return;
  const iconKey = C.phase === 'day' ? 'sun' : C.phase === 'night' ? 'moon' : 'sunset';
  if (iconKey !== chipIconKey) {
    chipIconKey = iconKey;
    const x = chipIcon.getContext('2d'); x.clearRect(0, 0, 12, 12); x.drawImage(glyph(ICON[iconKey]), 0, 0);
  }
  // 노을·새벽은 남은 시간 = 다음 구간까지(바뀌는 순간)
  chipText.textContent = `${LABEL[C.phase]} · ${fmtLeft(C.left)}`;
  const sub = C.night ? [shiftCount ? `야근 ${shiftCount}명` : '', sleepers.size ? `취침 ${sleepers.size}명` : ''].filter(Boolean).join(' · ') : '';
  if (chipSub.textContent !== sub) chipSub.textContent = sub;
  chip.classList.toggle('night', C.phase === 'night');
  const when = C.next ? new Date(C.next).toTimeString().slice(0, 5) : '';
  chip.title = when ? `${C.night ? '낮' : '밤'}이 ${when}에 시작돼요 (3시간마다 바뀜)` : '시험용으로 고정됨';
}

// ── 그리기 ──────────────────────────────────────────────────────────
function viewRect() {
  const g = G();
  const a = g.toWorld(0, 0), b = g.toWorld(g.cv.clientWidth, g.cv.clientHeight);
  return { x0: Math.floor(a.x) - 4, y0: Math.floor(a.y) - 4, x1: Math.ceil(b.x) + 4, y1: Math.ceil(b.y) + 4 };
}
function drawNight(ctx, n, v) {
  // 1) 맵 바깥(사각형 밖) 하늘
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = n;
  ctx.fillStyle = `rgba(${NIGHT_RGB},${A_OUT})`;
  if (v.y0 < 0) ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, -v.y0);
  if (v.y1 > mapH) ctx.fillRect(v.x0, mapH, v.x1 - v.x0, v.y1 - mapH);
  const ya = Math.max(0, v.y0), yb = Math.min(mapH, v.y1);
  if (v.x0 < 0 && yb > ya) ctx.fillRect(v.x0, ya, -v.x0, yb - ya);
  if (v.x1 > mapW && yb > ya) ctx.fillRect(mapW, ya, v.x1 - mapW, yb - ya);
  // 2) 그림자판(보이는 부분만, 칸 그대로 확대)
  const sx = Math.max(0, Math.floor(v.x0 / LS)), sy = Math.max(0, Math.floor(v.y0 / LS));
  const ex = Math.min(dark.width, Math.ceil(v.x1 / LS)), ey = Math.min(dark.height, Math.ceil(v.y1 / LS));
  if (ex > sx && ey > sy) {
    ctx.drawImage(dark, sx, sy, ex - sx, ey - sy, sx * LS, sy * LS, (ex - sx) * LS, (ey - sy) * LS);
    // 3) 따뜻한 빛 웅덩이
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(warm, sx, sy, ex - sx, ey - sy, sx * LS, sy * LS, (ex - sx) * LS, (ey - sy) * LS);
  }
}
// 맵 밖 바깥 땅(outer 조각)에 호박색을 곱해 둔 사본: 한 번만 만든다(알파는 원본 그대로 → 투명한 곳엔 색이 안 묻음)
let outerDusk = null;
function duskOuter() {
  const parts = G().WORLD.outer?.parts;
  if (!parts?.length || !parts.every((p) => p.img)) return null;
  return (outerDusk ||= parts.map((p) => {
    const c = newCanvas(p.w, p.h), g = c.getContext('2d');
    g.drawImage(p.img, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${DUSK_RGB})`; g.fillRect(0, 0, p.w, p.h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(p.img, 0, 0);
    return c;
  }));
}
// guild.js가 outer를 그린 직후(bg 밑) 부른다. drawTint와 같은 세기, drawTint가 칠하는 곳은 빼고.
function drawOuterTint(ctx) {
  if (C.phase !== 'dusk' && C.phase !== 'dawn') return;
  const list = duskOuter(); if (!list) return;
  const W = G().WORLD, O = W.outer, amt = forced ? 1 : Math.sin(Math.PI * C.p);
  const P = [[0, 0], [W.gw, 0], [W.gw, W.gh], [0, W.gh]].map(([x, y]) => W.toScreen(x, y));
  ctx.save();
  ctx.beginPath(); ctx.rect(O.x, O.y, O.w, O.h);
  ctx.moveTo(P[0][0], P[0][1] - WALL_H); ctx.lineTo(P[1][0], P[1][1] - WALL_H); ctx.lineTo(...P[1]); ctx.lineTo(...P[2]); ctx.lineTo(...P[3]); ctx.lineTo(P[3][0], P[3][1] - WALL_H); ctx.closePath();
  ctx.clip('evenodd');
  ctx.imageSmoothingEnabled = G().cam.z < 1;
  ctx.globalAlpha = (C.phase === 'dusk' ? 0.42 : 0.28) * amt;
  list.forEach((c, i) => ctx.drawImage(c, O.parts[i].x, O.parts[i].y));
  ctx.restore();
}
function drawTint(ctx, v) {
  // 노을·새벽: 가운데가 가장 진한 호박색
  if (C.phase !== 'dusk' && C.phase !== 'dawn') return;
  const amt = forced ? 1 : Math.sin(Math.PI * C.p);
  // 맵 마름모 안 바깥 칸에만(빈 하늘·실내에는 칠하지 않는다). 새벽은 더 옅게.
  const W = G().WORLD, P = [[0, 0], [W.gw, 0], [W.gw, W.gh], [0, W.gh]].map(([x, y]) => W.toScreen(x, y));
  ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1] - WALL_H); ctx.lineTo(P[1][0], P[1][1] - WALL_H); ctx.lineTo(...P[1]); ctx.lineTo(...P[2]); ctx.lineTo(...P[3]); ctx.lineTo(P[3][0], P[3][1] - WALL_H); ctx.closePath(); ctx.clip();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = (C.phase === 'dusk' ? 0.42 : 0.28) * amt;
  const sx = Math.max(0, Math.floor(v.x0 / LS)), sy = Math.max(0, Math.floor(v.y0 / LS));
  const ex = Math.min(duskC.width, Math.ceil(v.x1 / LS)), ey = Math.min(duskC.height, Math.ceil(v.y1 / LS));
  if (ex > sx && ey > sy) ctx.drawImage(duskC, sx, sy, ex - sx, ey - sy, sx * LS, sy * LS, (ex - sx) * LS, (ey - sy) * LS);
}
// 화면 좌표(장치 px)로 찍는 작은 점들: 별·반딧불·Zzz
function drawSparks(ctx, t, n) {
  const g = G();
  const z = g.cam.z, dpr = g.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  const u = Math.max(1, Math.round(Math.max(dpr, z)));
  // 별: 1칸 점 또는 십자, 천천히 깜빡
  for (const s of stars) {
    const k = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
    const lv = k > 0.75 ? 2 : k > 0.3 ? 1 : 0;
    if (!lv) continue;
    const p = g.screenOf(s.x, s.y);
    ctx.globalAlpha = n * (lv === 2 ? 1 : 0.6);
    ctx.fillStyle = s.big ? '#fff3c4' : '#dfeaf2';
    ctx.fillRect(p.x, p.y, u, u);
    if (s.big && lv === 2) {
      ctx.globalAlpha = n * 0.55;
      ctx.fillRect(p.x - u, p.y, u, u); ctx.fillRect(p.x + u, p.y, u, u); ctx.fillRect(p.x, p.y - u, u, u); ctx.fillRect(p.x, p.y + u, u, u);
    }
  }
  // 반딧불: 정원 위를 맴돌며 켜졌다 꺼졌다
  const fu = Math.max(1, Math.round(z));
  for (const f of flies) {
    const on = Math.sin(t * 1.3 * f.sp * 3 + f.ph);
    if (on < 0.1) continue;
    const gx = f.tx + Math.sin(t * f.sp + f.ph) * 0.9, gy = f.ty + Math.cos(t * f.sp * 0.8 + f.ph * 1.3) * 0.7;
    const [wx, wy] = g.WORLD.toScreen(gx, gy, f.z + Math.sin(t * 2 + f.ph) * 3);
    const p = g.screenOf(wx, wy);
    ctx.globalAlpha = n * Math.min(1, on * 1.6) * 0.45;
    ctx.fillStyle = '#d6f08a';
    ctx.fillRect(p.x - fu, p.y, fu * 3, fu); ctx.fillRect(p.x, p.y - fu, fu, fu * 3);
    ctx.globalAlpha = n * Math.min(1, on * 1.6);
    ctx.fillStyle = '#f4ffc0';
    ctx.fillRect(p.x, p.y, fu, fu);
  }
  // 자는 길드원 머리 위 Z
  const zu = Math.max(1, Math.round(z * g.CS / 2));
  for (const [id] of sleepers) {
    const m = g.members.get(id);
    if (!m || !m.atSpot || m.fade < 0.5) continue;
    const k = ((t * 0.5 + (hash(id) % 100) / 100) % 1);
    const p = g.screenOf(m.x + 6 + k * 6, g.headTop(m) - 4 - k * 12);
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.6) * Math.max(0.4, n);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(Z_IMG, p.x, p.y, 4 * zu, 4 * zu);
  }
  ctx.globalAlpha = 1;
}

// ── 공개 핸들 ────────────────────────────────────────────────────────
let lastPhase = C.phase;
const api = {
  phase: () => C.phase,
  isNight: () => C.night,
  light: () => C.light,
  nextChangeAt: () => C.next,
  nightShift: () => [...G().members.values()].filter(onDesk).map((m) => m.id),
  sleeping: () => [...sleepers.keys()],
  force(p) { forced = PHASES.includes(p) ? p : null; C = clock(); return C.phase; }
};
if (window.GUILD) window.GUILD.daynight = api;

let chipAt = 0;
const plugin = {
  name: 'daynight',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!g.daynight) g.daynight = api;
    if (!ready) buildBase();
    C = clock();
    if (C.phase !== lastPhase) {
      lastPhase = C.phase;
      window.dispatchEvent(new CustomEvent('guild:daynight', { detail: { phase: C.phase, isNight: C.night, nextChangeAt: C.next } }));
    }
    if (nowMs > nextBehave) { nextBehave = nowMs + 1500; behave(nowMs); }
    // 야근 인원(실내는 밤에도 낮처럼 밝으므로 따로 빛을 얹지 않는다)
    shiftCount = C.night ? [...g.members.values()].filter(onDesk).length : 0;
    if (nowMs > chipAt) { chipAt = nowMs + 500; renderChip(); }
  },
  drawOuter() { if (ready) drawOuterTint(G().ctx); },
  drawWorld(t) {
    if (!ready) return;
    const n = 1 - C.light;
    const dusk = C.phase === 'dusk' || C.phase === 'dawn';
    if (n <= 0.001 && !dusk) return;
    const ctx = G().ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const v = viewRect();
    if (n > 0.001) drawNight(ctx, n, v);
    drawTint(ctx, v);
    ctx.restore();
    if (n > 0.05) { ctx.save(); drawSparks(ctx, t, n); ctx.restore(); }
  }
};

// 그림자판은 길드원·몬스터·소품을 다 그린 뒤, 다른 플러그인 효과(말풍선·불꽃 등)보다 먼저 얹는다.
// 플러그인 목록이 늘어날 때마다 한 번만 맨 앞으로 옮긴다(매 프레임 자리 다툼 없음).
let seenLen = -1;
function keepFirst() {
  const P = G()?.PLUGINS;
  if (!P || P.length === seenLen) return;
  seenLen = P.length;
  const i = P.indexOf(plugin);
  if (i > 0) { P.splice(i, 1); P.unshift(plugin); }
}
const _upd = plugin.update;
plugin.update = function (dt, nowMs, t) { _upd.call(this, dt, nowMs, t); queueMicrotask(keepFirst); };

export default plugin;
