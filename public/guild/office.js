// 사무실 플러그인: 출근/퇴근 + 접수대 "확인 필요" 줄 서기. 템플릿 대사만 쓴다(AI·네트워크 호출 없음).
// - 출근: 로스터에 새로 나타난 길드원은 guild.js가 현관(spawn.exit)에서 걸어 들어오게 한다. 여기서는 가방 + 인사말 + 피드만 더한다.
// - 퇴근: 로스터에서 빠지면 guild.js가 현관으로 걸어 나가 사라지게 한다. 여기서는 가방 + 인사말 + 피드, 20초가 넘으면 강제로 현관에서 퇴장.
// - 줄 서기: 상태가 waiting(확인 필요)이면 접수대(map.json statics img='reception') 앞 걸을 수 있는 칸 1~4곳에 줄을 선다.
//   넘치는 사람은 접수대 근처 빈 칸에서 기다린다. 상태가 바뀌면 "확인 감사!" 하고 자리로 돌아간다. m.status는 건드리지 않는다.
// 공개: GUILD.office = { queue(), line(), debug() }
const G = () => window.GUILD;
const INK = '#1b1820';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const MAX_LEAVE_MS = 20000;
const Q_LINE_MAX = 4, Q_EXTRA_MAX = 6;

const GREET = {
  dawn: ['좋은 아침~', '출근!'],
  day: ['출근!', '좋은 아침~', '안녕하세요~'],
  dusk: ['출근!', '늦었지만 왔어요'],
  night: ['야근 출근!', '밤샘 각이다']
};
const BYE = ['퇴근~', '내일 봐요', '수고하셨습니다~', '먼저 가볼게요'];
const NAG = ['확인 부탁드려요~', '승인 기다리는 중이에요', '잠깐 봐주실래요?', '확인만 해주시면 돼요'];
const THANKS = ['확인 감사!', '고마워요~ 다시 일하러!', '승인 완료! 가볼게요'];

const info = new Map(); // id → { seen, arrive, bag, leaveAt, qAt, nagAt, nagUntil, nagText }
let ready = false;
let lineSpots = [], extraSpots = [], deskTiles = [];
let queue = []; // 줄 선 길드원 id (앞이 1번)

// ── 접수대 앞 줄 칸 계산 ─────────────────────────────────────────────
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // 줄이 뻗는 방향: 화면 아래쪽 우선
const faceOf = (dx, dy) => ({ face: dy > 0 || dx > 0 ? 'up' : 'down', dir: dx !== 0 ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'right' : 'left') });
function mkSpot(x, y, id, toward) {
  // toward = [dx, dy]: 접수대를 보는 방향 (타일 좌표). 위쪽(gy−, gx−)이면 뒷모습, 아래쪽이면 앞모습.
  const [dx, dy] = toward;
  const up = dx < 0 || dy < 0 || (dx === 0 && dy === 0);
  const left = dx < 0 || dy > 0;
  return { id, tx: x, ty: y, gx: x + 0.5, gy: y + 0.5, pose: 'stand', face: up ? 'up' : 'down', dir: left ? 'left' : 'right', lift: 0, kind: 'queue', room: G().WORLD.roomOf(x + 0.5, y + 0.5)?.id };
}
function init() {
  const g = G(), W = g?.WORLD;
  if (!W?.walkable || !W.statics || !W.spawn) return false;
  const desk = W.statics.find((s) => s.img === 'reception');
  if (!desk) return true; // 접수대가 없는 맵: 출퇴근만
  const [x0, x1, y0, y1] = desk.fp; // fp = [x0, x1, y0, y1) 끝 칸 제외
  deskTiles = [];
  for (let y = y0; y < Math.max(y1, y0 + 1); y++) for (let x = x0; x < Math.max(x1, x0 + 1); x++) deskTiles.push([x, y]);
  const isDesk = (x, y) => deskTiles.some(([a, b]) => a === x && b === y);
  const spotTile = new Set(W.spots.map((s) => `${s.tx},${s.ty}`));
  const sp = W.spawn;
  const okTile = (x, y) => W.walkable(x, y) && !isDesk(x, y) && !spotTile.has(`${x},${y}`) && !(x === sp.tx && y === sp.ty);
  const cx = deskTiles.reduce((s, t) => s + t[0], 0) / deskTiles.length, cy = deskTiles.reduce((s, t) => s + t[1], 0) / deskTiles.length;
  const dist = (x, y) => Math.hypot(x - cx, y - cy);
  // 접수대 칸에 붙은 걸을 수 있는 칸에서 시작해 한 방향으로 곧게 뻗은 줄 중 가장 긴(같으면 가까운) 것
  let best = null;
  for (const [tx, ty] of deskTiles) for (const [dx, dy] of DIRS) {
    const sx = tx + dx, sy = ty + dy;
    if (!okTile(sx, sy)) continue;
    for (const step of [2, 1]) { // 머리가 겹치지 않도록 한 칸씩 띄운 줄(2칸 간격)을 먼저 본다
      const pts = [];
      for (let k = 0; k < Q_LINE_MAX; k++) { const x = sx + dx * k * step, y = sy + dy * k * step; if (!okTile(x, y)) break; pts.push([x, y]); }
      const score = pts.length * 10 - dist(sx, sy) + (dx + dy > 0 ? 0.5 : 0) + (step === 2 && pts.length >= 3 ? 15 : 0);
      if (!best || score > best.score) best = { score, pts, dir: [dx, dy] };
    }
  }
  const used = new Set();
  if (best) {
    best.pts.forEach(([x, y], i) => { used.add(`${x},${y}`); lineSpots.push(mkSpot(x, y, `office_q${i}`, [-best.dir[0], -best.dir[1]])); });
  }
  // 넘치는 사람: 접수대 근처(3칸 이내) 걸을 수 있는 칸을 가까운 순으로
  const near = [];
  for (let y = Math.floor(cy) - 4; y <= Math.ceil(cy) + 4; y++) for (let x = Math.floor(cx) - 4; x <= Math.ceil(cx) + 4; x++) {
    if (!okTile(x, y) || used.has(`${x},${y}`)) continue;
    if (!W.roomOf(x + 0.5, y + 0.5) || W.roomOf(x + 0.5, y + 0.5)?.id !== W.roomOf(cx + 0.5, cy + 0.5)?.id) continue;
    near.push([x, y, dist(x, y)]);
  }
  near.sort((a, b) => a[2] - b[2]);
  near.slice(0, Q_EXTRA_MAX).forEach(([x, y], i) => extraSpots.push(mkSpot(x, y, `office_w${i}`, [Math.sign(cx - x), Math.sign(cy - y)])));
  return true;
}

// ── 시간대 인사 ─────────────────────────────────────────────────────
const phaseNow = () => { const p = G().daynight?.phase?.(); return GREET[p] ? p : 'day'; };

// ── 출퇴근 ──────────────────────────────────────────────────────────
function say(m, text, ms, now) { m.chatter = { text, until: now + ms }; m.nextChat = now + ms + 6000; }
const nameOf = (m) => { try { return G().charName(m.data); } catch { return '길드원'; } };

function trackCommute(now) {
  const g = G();
  for (const m of g.members.values()) {
    let o = info.get(m.id);
    if (!o) {
      o = { seen: now, bag: false, leaveAt: 0, qAt: 0, nagAt: 0, nagUntil: 0, nagText: '' };
      info.set(m.id, o);
      if (m.fade < 1 && !m.leaving) { // 방금 현관에서 생긴 길드원 = 출근
        o.bag = true;
        const t = pick(GREET[phaseNow()]);
        say(m, t, 3000, now);
        g.feed?.push({ text: `출근: ${t}`, kind: 'info', memberId: m.id });
      }
    }
    if (m.leaving) {
      if (!o.leaveAt) {
        o.leaveAt = now; o.bag = true;
        const t = pick(BYE);
        say(m, t, 3200, now);
        g.feed?.push({ text: `퇴근: ${t}`, kind: 'info', memberId: m.id });
      } else if (now - o.leaveAt > MAX_LEAVE_MS && m.path.length) {
        // 길이 막혀 20초가 넘으면 현관으로 옮겨 놓고 그대로 사라지게 한다
        const sp = g.WORLD.spawn;
        m.path = []; m.gx = sp.exit[0]; m.gy = sp.exit[1];
        [m.x, m.y] = g.WORLD.toScreen(m.gx, m.gy);
        m.spot = m.spot?.kind === 'exit' ? m.spot : { id: `exit_${m.id}`, tx: sp.tx, ty: sp.ty, gx: sp.exit[0], gy: sp.exit[1], pose: 'stand', face: 'down', dir: 'right', lift: 0, kind: 'exit' };
      }
    } else if (o.leaveAt) { o.leaveAt = 0; o.bag = false; } // 다시 로스터에 들어옴
    // 출근 가방은 자리에 앉으면 내려놓는다
    if (o.bag && !m.leaving && m.atSpot && !m.path.length && m.fade >= 1) o.bag = false;
  }
  for (const id of info.keys()) if (!g.members.has(id)) info.delete(id);
}

// ── 접수대 줄 ───────────────────────────────────────────────────────
const queueable = (m) => m.status === 'waiting' && !m.leaving && !m.held && !m._social && m.fade >= 1 && (!m.forceAnim || m._officeQ) && !G().play?.wave;
const spotAt = (i) => (i < lineSpots.length ? lineSpots[i] : extraSpots[i - lineSpots.length]);

function release(m, now, thanks) {
  const g = G(), o = info.get(m.id);
  if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
  if (m.spot?.kind === 'queue') m.spot = null;
  m.holdUntil = 0; m._officeQ = false;
  if (o) { o.nagUntil = 0; }
  if (thanks && !m.leaving) say(m, pick(THANKS), 2600, now);
}

function updateQueue(now) {
  const g = G();
  if (!lineSpots.length && !extraSpots.length) return;
  let changed = false;
  // 줄에서 빠질 사람: 상태가 바뀜(승인 등)·떠남·사라짐
  for (const id of [...queue]) {
    const m = g.members.get(id);
    if (!m) { queue = queue.filter((x) => x !== id); continue; }
    if (m.status !== 'waiting' || m.leaving || m.held || m._social) {
      queue = queue.filter((x) => x !== id);
      release(m, now, m.status !== 'waiting' && !m.leaving);
      changed = true;
    }
  }
  // 새로 줄 설 사람(먼저 확인 필요가 된 순서대로: 데스크 도착 순이 아니라 id 순으로 안정 정렬)
  const cap = lineSpots.length + extraSpots.length;
  for (const m of g.members.values()) {
    if (queue.length >= cap) break;
    if (queue.includes(m.id) || !queueable(m)) continue;
    const o = info.get(m.id);
    if (!o) continue;
    if (!o.qAt) o.qAt = now;
    if (now - o.qAt < 600) continue; // 상태가 막 바뀐 순간 깜빡이는 것 방지
    queue.push(m.id);
    m._officeQ = true;
    changed = true;
  }
  for (const m of g.members.values()) { const o = info.get(m.id); if (o && m.status !== 'waiting') o.qAt = 0; }
  // 칸 배정: 앞 사람이 빠지면 뒤 사람이 한 칸씩 앞으로
  queue.forEach((id, i) => {
    const m = g.members.get(id), s = spotAt(i);
    if (!m || !s) return;
    m.holdUntil = now + 3600000; // guild.js의 자리 재배정이 건드리지 못하게 붙잡는다
    if (m.spot?.id !== s.id) {
      if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
      g.reserved.set(s.id, m.id);
      g.sendTo(m, s);
    }
  });
  if (changed) g.assignSpots(now); // 풀려난 사람을 바로 자리로 보낸다
}

// ── 그리기 ──────────────────────────────────────────────────────────
// 가방: 7×6 도트 서류가방
const BAG = ['..hhh..', '.h...h.', 'bbbbbbb', 'bbbcbbb', 'bbbbbbb', 'ddddddd'];
const BAGC = { h: '#2a2420', b: '#8a5a2b', c: '#f2c14e', d: '#5a3a1c' };
function drawBag(m, o, nowMs) {
  const g = G(), ctx = g.ctx, CS = g.CS;
  const bob = m.path.length ? (Math.floor(nowMs / 130 + m.phase) % 2) * CS : 0;
  const side = m.flip ? -1 : 1;
  const x0 = Math.round(m.x + side * 6 * CS - 3 * CS), y0 = Math.round(m.y - 11 * CS + bob);
  ctx.globalAlpha = Math.max(0, Math.min(1, m.fade));
  for (let r = 0; r < BAG.length; r++) for (let c = 0; c < 7; c++) {
    const k = BAG[r][c];
    if (k === '.') continue;
    ctx.fillStyle = BAGC[k];
    ctx.fillRect(x0 + c * CS, y0 + r * CS, CS, CS);
  }
  ctx.globalAlpha = 1;
}
function drawWorld(nowMs) {
  const g = G();
  for (const m of g.members.values()) {
    const o = info.get(m.id);
    if (o?.bag) drawBag(m, o, nowMs);
  }
}
// 줄 선 사람은 한 번에 한 명만, 20~30초마다 돌아가며 말한다. 말하는 동안은 guild.js의 "! 확인 필요" 칩 대신 말풍선만 보인다(m.chipHideUntil).
let nextSpeakAt = 0, rr = 0;
function speakRound(now) {
  const g = G();
  const ready = queue.map((id) => g.members.get(id)).filter((m) => m && m.atSpot && m.fade >= 1);
  if (!ready.length) { nextSpeakAt = 0; return; }
  if (!nextSpeakAt) { nextSpeakAt = now + 3000; return; }
  if (now < nextSpeakAt) return;
  nextSpeakAt = now + 20000 + Math.random() * 10000;
  const m = ready[rr++ % ready.length];
  m.chatter = { text: pick(NAG), until: now + 3200 }; m.nextChat = now + 9000;
  m.chipHideUntil = now + 3200;
}

const plugin = {
  name: 'office',
  update(dt, nowMs) {
    if (!ready) { ready = init(); if (!ready) return; }
    trackCommute(nowMs);
    updateQueue(nowMs);
    speakRound(nowMs);
  },
  drawWorld(t, nowMs) { if (ready) drawWorld(nowMs); }
};

function expose() {
  const g = G();
  if (!g) return;
  g.office = {
    queue: () => [...queue],
    line: () => lineSpots.map((s) => [s.tx, s.ty]),
    extras: () => extraSpots.map((s) => [s.tx, s.ty]),
    debug: () => ({ queue: [...queue], line: lineSpots.map((s) => [s.tx, s.ty]), extras: extraSpots.map((s) => [s.tx, s.ty]), desk: deskTiles, info: [...info].map(([id, o]) => [id, o.bag, o.leaveAt]) })
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
