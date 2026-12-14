// 방 담당자 플러그인: 방마다 한 명씩 상주하는 직원(길드원과 별개).
// - 스프라이트: /assets/guild/px/staff/ (tools/pixel/build-staff.py 손도트 원본, 손님·집사와 같은 36×36 틀, 한 줄 = 한 사람)
// - 대장간 대장장이 · 양호실 의사 · 정원 정원사 · 광산 광부 · 식당 요리사 · 체력단련실 트레이너 · 온천 때밀이 · 오락실 잼민이 · 대련실 심판
// - 하는 일(전부 화면에서 보이게):
//   · 제자리에서 일 반복: 망치질(불꽃) · 진료판 적기 · 물 주기 · 곡괭이질(돌가루) · 솥 젓기 · 호루라기/팔벌려뛰기 · 때밀이 손풀기 · 오락기 연타 · 팔짱 끼고 지켜보기
//   · 반응: 의사는 누운 길드원에게 가서 청진기 · 때밀이는 탕에 있는 길드원 등 밀기 · 요리사는 밥 먹으러 온 길드원에게 손 흔들기
//           심판은 대련 시작·끝에 팔 번쩍 · 잼민이는 이기면 만세, 지면 삐짐 · 트레이너는 운동하는 길드원에게 박수
//   · 몬스터 습격 중에는 그 자리에서 머리를 감싸고 웅크린다
// - 대사는 staff.json의 고정 문장만 쓴다(실행 중 네트워크·AI 호출 없음). 말풍선은 드물게(전체에서 몇 초에 한 번).
// - 클릭하면 반응 동작 + 한마디. 시험용: GUILD.staff = { list, get(room), say(room, text), react(room) }
const G = () => window.GUILD;
const DIR = '/assets/guild/px/staff/';
const PAPER = '#f9f4e6';
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
const isNight = () => { try { return !!G()?.daynight?.isNight?.(); } catch { return false; } };
const waveOn = () => { try { return !!G()?.play?.wave; } catch { return false; } };

let META = null, IMG = null;
const FR = {};
let loading = false, ready = false, built = false;
const KEEPERS = [];
async function load() {
  loading = true;
  try {
    META = await fetch(DIR + 'staff.json').then((r) => r.json());
    META.frames.forEach((n, i) => { FR[n] = i; });
    IMG = await loadImg(DIR + META.img);
    ready = true;
  } catch (err) {
    console.warn('담당자 스프라이트를 불러오지 못했어요', err);
  }
}

// ── 역할별 일 반복(프레임, ms) ─────────────────────────────────────────
const ROLE = {
  smith: { seqs: [[['work1', 420], ['work2', 90], ['work3', 120], ['work4', 280]]], burst: [5000, 9000], rest: [2500, 4500], hit: 'work3', fx: 'spark' },
  doctor: { seqs: [[['work1', 420], ['work2', 420]], [['work3', 1500], ['work4', 600]]], burst: [4000, 8000], rest: [2500, 5000] },
  gardener: { seqs: [[['work1', 600], ['work2', 380], ['work3', 380], ['work2', 380], ['work3', 380]]], burst: [5000, 9000], rest: [2500, 5000] },
  miner: { seqs: [[['work1', 440], ['work2', 100], ['work3', 130], ['work4', 330]]], burst: [5000, 9000], rest: [2500, 4500], hit: 'work3', fx: 'chips' },
  cook: { seqs: [[['work1', 200], ['work2', 200], ['work3', 200], ['work4', 200]], [['extra1', 1400], ['extra2', 900]]], burst: [6000, 11000], rest: [1500, 3000] },
  trainer: { seqs: [[['work1', 520], ['work2', 340]], [['work3', 260], ['work4', 260]]], burst: [4000, 7000], rest: [2000, 4000] },
  scrubber: { seqs: [[['work1', 170], ['work2', 170], ['work3', 170], ['work4', 170]]], burst: [3500, 6500], rest: [3000, 6000] },
  kid: { seqs: [[['work1', 85], ['work2', 85]], [['work3', 90], ['work4', 90]]], burst: [4500, 8000], rest: [800, 1500], back: true },
  referee: { seqs: [[['work1', 2400], ['work2', 140]]], burst: [6000, 12000], rest: [1500, 3000] }
};
const CLICK = {
  kid: [['extra2', 500], ['extra1', 700], ['down', 600]],
  referee: [['react2', 1400]],
  cook: [['react1', 300], ['react2', 300], ['react1', 300], ['react2', 300]],
  doctor: [['react2', 1300]],
  scrubber: [['react1', 1300]]
};
const DEF_CLICK = [['react1', 700], ['react2', 700]];

// ── 말풍선 빈도: 전체에서 몇 초에 한 번만 ─────────────────────────────
let lastChat = 0;
function say(K, text, nowMs, ms = 2600, force = false) {
  if (!text) return false;
  if (!force && nowMs - lastChat < 3500) return false;
  lastChat = nowMs;
  K.bubble = { text, until: nowMs + ms };
  return true;
}
const line = (K, kind) => pickOne(K.info[kind] || K.info.idle || ['…']);

// ── 제자리 찾기 ──────────────────────────────────────────────────────
function floorZ(W, gx, gy) {
  for (const r of W.raised || []) if (gx >= r.x0 && gx < r.x1 && gy >= r.y0 && gy < r.y1) return r.z;
  return 0;
}
function busyTiles(W) {
  const busy = new Set();
  for (const s of [...(W.spots || []), ...(W.seats || []), ...(W.stands || [])]) {
    if (s && s.tx != null) busy.add(s.tx + ',' + s.ty);
    if (s?.at) busy.add(s.at[0] + ',' + s.at[1]);
  }
  for (const d of W.doors || []) for (const p of [d.in, d.out]) {
    if (!p) continue;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) busy.add((p[0] + dx) + ',' + (p[1] + dy));
  }
  for (const K of KEEPERS) if (K.post) busy.add(K.post.tx + ',' + K.post.ty);
  return busy;
}
function hiddenArea(W, x, y) {
  try {
    const CS = G().CS;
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
}
const TARGET_KIND = { nap: ['nap'], bath: ['soak'], garden: ['garden'], mine: ['mine'], cafeteria: ['eat'], gym: ['gym'], arcade: ['game'], training: ['train'] };
function flipFor(K, tx, ty, gx, gy) {
  const sxd = (gx - tx) - (gy - ty);
  if (Math.abs(sxd) < 0.3) return false;
  return K.tool === 'L' ? sxd > 0 : sxd < 0; // 연장 쪽이 일하는 곳을 향하게
}
function findPost(W, K) {
  const room = K.room;
  // 대장간: 맵에 모루 옆 자리가 있으면 그대로 쓴다
  const sm = room === 'training' ? W.training?.smith : null;
  if (sm && sm.tx != null) {
    const flip = sm.dir === 'right' || sm.face === 'right' ? K.tool === 'L' : sm.dir === 'left' || sm.face === 'left' ? K.tool === 'R' : false;
    return { tx: sm.tx, ty: sm.ty, flip, from: 'map' };
  }
  const tiles = W.roomTiles?.(room) || [];
  if (!tiles.length) return null;
  const busy = busyTiles(W);
  let ok = tiles.filter(([x, y]) => !busy.has(x + ',' + y));
  if (!ok.length) return null;
  // 대련실 심판: 링 뒤쪽 가운데
  if (room === 'spar' && W.spar?.ring) {
    const r = W.spar.ring, cx = r.tx + Math.floor(r.n / 2);
    const want = ok.find(([x, y]) => x === cx && y === r.ty) || ok.find(([x, y]) => x >= r.tx && x < r.tx + r.n && y === r.ty);
    if (want) return { tx: want[0], ty: want[1], flip: false, from: 'ring' };
  }
  // 잼민이: 바로 위(뒤)가 막힌 오락기 칸 앞, 위를 보고 선다
  if (room === 'arcade') {
    const cab = ok.filter(([x, y]) => !W.walkable(x, y - 1) && W.roomOf(x + 0.5, y - 0.5)?.id === 'arcade');
    if (cab.length) ok = cab;
  }
  const kinds = TARGET_KIND[room];
  const tg = [...(W.seats || []), ...(W.stands || [])].filter((s) => s.room === room && (!kinds || kinds.includes(s.kind)));
  let cx, cy;
  if (tg.length) { cx = tg.reduce((a, s) => a + s.tx, 0) / tg.length; cy = tg.reduce((a, s) => a + s.ty, 0) / tg.length; }
  else { cx = tiles.reduce((a, t) => a + t[0], 0) / tiles.length; cy = tiles.reduce((a, t) => a + t[1], 0) / tiles.length; }
  const near = ([x, y]) => (tg.length ? Math.min(...tg.map((s) => Math.hypot(x - s.tx, y - s.ty))) : Math.hypot(x - cx, y - cy));
  const score = new Map(ok.map((t) => [t, Math.abs(near(t) - 1.4) + Math.hypot(t[0] - cx, t[1] - cy) * 0.15 + hiddenArea(W, t[0], t[1]) / 150]));
  ok.sort((a, b) => score.get(a) - score.get(b));
  const [tx, ty] = ok[0];
  return { tx, ty, flip: room === 'arcade' ? false : flipFor(K, tx, ty, cx, cy), from: 'auto' };
}

// ── 담당자 한 명 ──────────────────────────────────────────────────────
function makeKeeper(def) {
  const K = {
    key: def.key, room: def.room, row: def.row, tool: def.tool, info: def.info, role: ROLE[def.key] || ROLE.referee,
    gx: 0, gy: 0, x: 0, y: 0, z: 0, path: [], face: 'down', flip: false, sideUp: false,
    state: 'post', post: null, phase: Math.random() * 10, blinkAt: 0, bubble: null, hover: false,
    mode: 'rest', modeUntil: 0, seq: null, si: 0, frameUntil: 0, frame: 'down',
    act: null, nextLine: 0, nextReact: 0, job: null, duck: false, lastResult: null
  };
  K.draw = (t, nowMs) => drawKeeper(K, t, nowMs);
  return K;
}
function syncXY(K) {
  const W = G().WORLD;
  const [x, y] = W.toScreen(K.gx, K.gy);
  K.x = x; K.y = y; K.z = floorZ(W, K.gx, K.gy);
}
function atPost(K) { return K.post && Math.floor(K.gx) === K.post.tx && Math.floor(K.gy) === K.post.ty && !K.path.length; }
function postPose(K) { K.face = K.role.back ? 'up' : 'down'; K.flip = K.post.flip; }

// 짧은 동작: frames = [[frame, ms], ...]을 한 번(또는 ms 동안 반복) 재생
function play(K, frames, nowMs, loopMs = 0, then = null) {
  const total = frames.reduce((a, f) => a + f[1], 0);
  K.act = { frames, start: nowMs, until: nowMs + Math.max(total, loopMs), total, then };
}
function actFrame(K, nowMs) {
  const a = K.act;
  let el = (nowMs - a.start) % a.total;
  for (const [f, ms] of a.frames) { if (el < ms) return f; el -= ms; }
  return a.frames[a.frames.length - 1][0];
}

function setPath(K, tx, ty, max = 18) {
  const W = G().WORLD;
  const sx = Math.floor(K.gx), sy = Math.floor(K.gy);
  if (sx === tx && sy === ty) { K.path = [{ gx: tx + 0.5, gy: ty + 0.5 }]; return true; }
  const p = W.findPath(sx, sy, tx, ty);
  if (!p || p.length > max) return false;
  K.path = p.slice(1).map(([x, y]) => ({ gx: x + 0.5, gy: y + 0.5 }));
  return true;
}
function goHome(K) {
  K.job = null;
  if (setPath(K, K.post.tx, K.post.ty, 30)) K.state = 'return';
  else { K.gx = K.post.tx + 0.5; K.gy = K.post.ty + 0.5; syncXY(K); K.state = 'post'; postPose(K); }
}
function step(K, dt) {
  const st = K.path[0];
  const dx = st.gx - K.gx, dy = st.gy - K.gy;
  const d = Math.hypot(dx, dy);
  const sp = 1.35 * dt;
  const sxd = dx - dy, syd = dx + dy;
  if (Math.abs(sxd) > 0.01) K.flip = sxd < 0;
  if (Math.abs(sxd) * 32 > Math.abs(syd) * 16 * 0.5) { K.face = 'side'; K.sideUp = syd < 0; }
  else if (Math.abs(syd) > 0.01) K.face = syd < 0 ? 'up' : 'down';
  if (d <= sp) { K.gx = st.gx; K.gy = st.gy; K.path.shift(); }
  else { K.gx += (dx / d) * sp; K.gy += (dy / d) * sp; }
  syncXY(K);
}
function faceToward(K, gx, gy) {
  const sxd = (gx - K.gx) - (gy - K.gy);
  K.face = 'down';
  K.flip = K.tool === 'L' ? sxd > 0 : sxd < 0;
}

// 길드원 바로 옆 빈 칸(같은 방)으로 가는 길
function besideMember(K, m) {
  const W = G().WORLD;
  const mx = Math.floor(m.gx), my = Math.floor(m.gy);
  const busy = busyTiles(W);
  const cand = [[0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1], [0, -1], [1, -1], [-1, -1]]
    .map(([dx, dy]) => [mx + dx, my + dy])
    .filter(([x, y]) => W.walkable(x, y) && W.roomOf(x + 0.5, y + 0.5)?.id === K.room && !busy.has(x + ',' + y));
  for (const [x, y] of cand) if (setPath(K, x, y)) return true;
  return false;
}
const spotIs = (m, k) => m.spot?.act === k || m.spot?.kind === k; // 맵 자리는 kind='leisure' + act='eat' 식으로도 온다
const membersIn = (room, test) => [...(G().members?.values?.() || [])].filter((m) => m.gx != null && m.atSpot && m.spot?.room === room && (!test || test(m)));

// ── 반응(역할별) ──────────────────────────────────────────────────────
const checked = new Map(); // 의사·때밀이가 최근에 돌본 길드원 id → 시각
const eaters = new Map();  // 요리사가 인사한 (길드원 id + 자리)
const gamers = new Map();  // 잼민이가 말 건 길드원
let sparPrev = null;

function goJob(K, m, kind, nowMs) {
  if (!besideMember(K, m)) return false;
  K.state = 'go'; K.job = { m, kind }; K.act = null;
  checked.set(m.id, nowMs);
  return true;
}
function reactions(K, nowMs) {
  const g = G();
  switch (K.key) {
    case 'doctor': {
      if (nowMs < K.nextReact) return;
      K.nextReact = nowMs + 2000;
      const inj = (m) => { try { return g.play?.injured?.(m); } catch { return false; } };
      const list = [...(g.members?.values?.() || [])].filter((m) => m.gx != null && ((inj(m)?.state === 'bed') || (m.atSpot && spotIs(m, 'nap') && m.spot?.room === 'nap')));
      const fresh = list.filter((m) => nowMs - (checked.get(m.id) || -1e9) > 45000);
      const hurt = fresh.find((m) => inj(m)?.state === 'bed');
      const m = hurt || (Math.random() < 0.12 ? pickOne(fresh) : null);
      if (m && goJob(K, m, 'check', nowMs)) K.nextReact = nowMs + rnd(9000, 16000);
      return;
    }
    case 'scrubber': {
      if (nowMs < K.nextReact) return;
      K.nextReact = nowMs + 2500;
      const list = membersIn('bath', (m) => (m.spot?.pose === 'soak' || spotIs(m, 'soak')) && nowMs - (checked.get(m.id) || -1e9) > 50000);
      if (list.length && Math.random() < 0.35 && goJob(K, pickOne(list), 'scrub', nowMs)) K.nextReact = nowMs + rnd(16000, 28000);
      return;
    }
    case 'cook': {
      for (const m of membersIn('cafeteria', (m) => spotIs(m, 'eat'))) {
        const k = m.id + '|' + m.spot.id;
        if (eaters.has(k) && nowMs - eaters.get(k) < 90000) continue;
        eaters.set(k, nowMs);
        if (K.act) return;
        play(K, [['react1', 280], ['react2', 280]], nowMs, 1700);
        if (Math.random() < 0.6) say(K, line(K, 'react'), nowMs, 2200);
        return;
      }
      return;
    }
    case 'referee': {
      const st = g.spar?.state?.() || null;
      const ph = st?.phase || null;
      if (ph !== sparPrev) {
        if (ph === 'bout') { play(K, [['react1', 1800]], nowMs); say(K, line(K, 'start'), nowMs, 2200, true); }
        else if (ph === 'end' && sparPrev === 'bout') { play(K, [['react1', 1600], ['react2', 1000]], nowMs); say(K, line(K, 'end'), nowMs, 2400, true); }
        else if (ph === 'gather') { play(K, [['work3', 700], ['work4', 700]], nowMs); }
        sparPrev = ph;
      }
      K.watching = ph === 'bout';
      return;
    }
    case 'kid': {
      for (const m of membersIn('arcade', (m) => spotIs(m, 'game'))) {
        if (gamers.has(m.id) && nowMs - gamers.get(m.id) < 120000) continue;
        gamers.set(m.id, nowMs);
        if (K.act || nowMs < K.nextReact) return;
        K.nextReact = nowMs + 30000;
        play(K, [['down', 2200]], nowMs);
        say(K, line(K, 'react'), nowMs, 2400);
        return;
      }
      return;
    }
    case 'trainer': case 'gardener': case 'smith': case 'miner': {
      if (nowMs < K.nextReact || K.act) return;
      K.nextReact = nowMs + rnd(22000, 40000);
      const near = membersIn(K.room);
      if (K.key === 'trainer' && near.length) {
        play(K, [['react1', 240], ['work4', 240], ['react1', 240], ['work4', 240], ['react1', 240], ['react2', 900]], nowMs);
        say(K, line(K, 'react'), nowMs, 2000);
      } else if (K.key === 'gardener') {
        if (near.length) { play(K, [['react1', 1600]], nowMs); say(K, line(K, 'react'), nowMs, 2000); }
        else play(K, [['react2', 1800]], nowMs);
      } else if (K.key === 'miner') {
        play(K, [['react2', 1900]], nowMs);
        say(K, near.length && Math.random() < 0.5 ? '같이 캐자고!' : '광석 나왔다!', nowMs, 2000);
      } else if (K.key === 'smith') {
        if (near.length) { play(K, [['react2', 1600]], nowMs); say(K, line(K, 'react'), nowMs, 2000); }
        else play(K, [['react1', 1500]], nowMs);
      }
      return;
    }
  }
}

// 제자리 일 반복
function workLoop(K, nowMs) {
  const R = K.role;
  if (K.key === 'referee' && K.watching) {
    if (K.seq !== 'watch') { K.seq = 'watch'; K.wseq = [['work3', 900], ['work1', 500], ['work4', 900], ['work1', 500]]; K.si = 0; K.frameUntil = 0; K.mode = 'work'; K.modeUntil = nowMs + 1e9; }
  } else if (K.seq === 'watch') { K.seq = null; K.mode = 'rest'; K.modeUntil = 0; }
  if (nowMs > K.modeUntil) {
    if (K.mode === 'work') {
      K.mode = 'rest'; K.modeUntil = nowMs + rnd(...R.rest);
      if (K.key === 'kid') { // 한 판 끝: 이기거나 지거나
        const r = Math.random();
        if (r < 0.45) { play(K, [['extra1', 260], ['extra2', 260]], nowMs, 2100); if (Math.random() < 0.5) say(K, line(K, 'win'), nowMs, 2000); K.lastResult = 'win'; }
        else if (r < 0.9) { play(K, [['react1', 700], ['react2', 500]], nowMs, 2400); if (Math.random() < 0.55) say(K, line(K, 'lose'), nowMs, 2200); K.lastResult = 'lose'; }
      }
    } else {
      K.mode = 'work'; K.modeUntil = nowMs + rnd(...R.burst);
      K.wseq = R.seqs.length > 1 && Math.random() < 0.3 ? R.seqs[1] : R.seqs[0];
      K.si = 0; K.frameUntil = 0; K.seq = null;
    }
  }
  if (K.mode === 'work') {
    if (nowMs >= K.frameUntil) {
      K.si = K.frameUntil ? (K.si + 1) % K.wseq.length : 0;
      const [f, ms] = K.wseq[K.si];
      K.frame = f; K.frameUntil = nowMs + ms * rnd(0.9, 1.1);
      if (R.hit && f === R.hit) impact(K);
    }
  } else K.frame = null;
}

// 망치 불꽃 · 곡괭이 돌가루 (스프라이트 안 위치를 월드로)
function impact(K) {
  const g = G(), CS = g.CS;
  const [fx, fy] = META.foot;
  const px = K.key === 'smith' ? 4 : 3, py = K.key === 'smith' ? 26 : 27; // 프레임 안 좌표(연장 끝)
  const dx = (px - fx) * CS * (K.flip ? -1 : 1);
  const x = K.x + dx, y = K.y - K.z + (py - fy) * CS;
  const n = K.key === 'smith' ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const c = K.key === 'smith' ? pickOne(['#ffe08a', '#ff8a3d', '#fff6cf']) : pickOne(['#a7adb5', '#727a86', '#c9c3b5']);
    g.spawn({ x, y, vx: rnd(-40, 40), vy: rnd(-60, -20), g: 140, life: rnd(0.25, 0.5), max: 0.5, c, s: 2 });
  }
}

function update(K, dt, nowMs) {
  const W = G().WORLD;
  if (!K.post) {
    K.post = findPost(W, K);
    if (!K.post) return;
    K.gx = K.post.tx + 0.5; K.gy = K.post.ty + 0.5; syncXY(K); postPose(K);
    K.nextLine = nowMs + rnd(20000, 60000); K.nextReact = nowMs + rnd(4000, 12000); K.modeUntil = nowMs + rnd(300, 2500);
    try { G().reserved?.set?.(`ov_${K.post.tx}_${K.post.ty}`, 'staff_' + K.key); } catch {}
    G().ACTORS.add(K);
  }
  // 몬스터 습격: 그 자리에 웅크린다
  if (waveOn()) {
    if (!K.duck) {
      K.duck = true; K.path = []; K.act = null; K.job = null; K.face = 'down'; K.flip = false; K.state = 'post';
      if (Math.random() < 0.35) say(K, line(K, 'wave'), nowMs, 2400);
    }
    return;
  }
  if (K.duck) { K.duck = false; if (!atPost(K)) goHome(K); else postPose(K); }

  if (K.act && nowMs > K.act.until) { const then = K.act.then; K.act = null; if (then) then(); }

  switch (K.state) {
    case 'post': {
      reactions(K, nowMs);
      if (K.state !== 'post') break;
      if (!K.act) workLoop(K, nowMs);
      if (!K.act && !K.bubble && nowMs > K.nextLine) {
        K.nextLine = nowMs + rnd(45000, 95000);
        if (Math.random() < 0.6) say(K, line(K, isNight() && Math.random() < 0.6 ? 'night' : 'idle'), nowMs, 2400);
      }
      break;
    }
    case 'go': {
      const m = K.job?.m;
      if (!m || !G().members.has(m.id) || !m.atSpot) { goHome(K); break; }
      if (K.path.length) { step(K, dt); break; }
      K.state = 'job';
      faceToward(K, m.gx, m.gy);
      if (K.job.kind === 'check') {
        play(K, [['react1', 1700], ['work1', 380], ['work2', 380], ['work1', 380], ['react2', 1200]], nowMs, 0, () => goHome(K));
        say(K, line(K, 'react'), nowMs, 2400, true);
        const g = G();
        for (let k = 0; k < 6; k++) g.spawn({ x: m.x + rnd(-10, 10), y: m.y - rnd(10, 26), vx: rnd(-8, 8), vy: rnd(-26, -12), g: 0, life: 1.1, max: 1.1, c: k % 2 ? '#4cc35a' : '#e6fbff', s: 2 });
      } else {
        play(K, [['work1', 170], ['work2', 170], ['work3', 170], ['work4', 170]], nowMs, 4200, () => goHome(K));
        say(K, line(K, 'react'), nowMs, 2400, true);
      }
      break;
    }
    case 'job': {
      const m = K.job?.m;
      if (K.job?.kind === 'scrub' && m && nowMs % 400 < 20) {
        G().spawn({ x: m.x + rnd(-8, 8), y: m.y - rnd(12, 22), vx: rnd(-6, 6), vy: rnd(-22, -10), g: 0, life: 0.9, max: 0.9, c: '#eef6ff', s: 2 });
      }
      if (!K.act) goHome(K);
      break;
    }
    case 'return':
      if (K.path.length) step(K, dt);
      else { K.state = 'post'; postPose(K); }
      break;
  }
}

// ── 그리기 ───────────────────────────────────────────────────────────
function frameOf(K, t, nowMs) {
  const tt = t + K.phase;
  if (K.duck) return 'duck';
  if (K.path.length && !K.act) {
    const k = Math.floor(tt * 6) % 4;
    if (K.face === 'side') return K.sideUp ? `side_up_walk${k + 1}` : `side_walk${k + 1}`;
    return K.face === 'up' ? ['up_walk1', 'up', 'up_walk2', 'up'][k] : ['down_walk1', 'down', 'down_walk2', 'down'][k];
  }
  if (K.act) return actFrame(K, nowMs);
  if (K.state === 'post' && K.frame) return K.frame;
  const blink = nowMs > K.blinkAt;
  if (nowMs > K.blinkAt + 150) K.blinkAt = nowMs + 2800 + Math.random() * 3500;
  if (K.face === 'up') return 'up';
  if (K.face === 'side') return K.sideUp ? 'side_up' : blink ? 'side_blink' : 'side';
  if (blink) return 'down_blink';
  return Math.floor(tt / 1.6) % 2 ? 'idle2' : 'down';
}

function drawKeeper(K, t, nowMs) {
  if (!ready) return;
  const gg = G(), ctx = gg.ctx, CS = gg.CS;
  const fw = META.frameW, fh = META.frameH, [fxp, fyp] = META.foot;
  const fi = FR[frameOf(K, t, nowMs)] ?? 0;
  const X = Math.round(K.x), Y = Math.round(K.y - K.z);
  const sy = K.row * fh;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(30,15,10,.25)';
  ctx.fillRect(X - 5 * CS, Y - 1, 10 * CS, 2); ctx.fillRect(X - 4 * CS, Y - 2, 8 * CS, 3 + CS);
  if (K.flip) { ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(IMG, fi * fw, sy, fw, fh, X - (fw - fxp) * CS, Y - fyp * CS, fw * CS, fh * CS); }
  else ctx.drawImage(IMG, fi * fw, sy, fw, fh, X - fxp * CS, Y - fyp * CS, fw * CS, fh * CS);
  ctx.restore();
}

// 광부 이마 등불: 밤에는 작은 빛 웅덩이(2px 계단, 흐림 없음). 낮·밤 그림자판 위에 얹힌다.
function drawLamp(K) {
  const g = G();
  let n = 0;
  try { n = 1 - (g.daynight?.light?.() ?? 1); } catch {}
  if (n < 0.05 || K.duck) return;
  const ctx = g.ctx, CS = g.CS;
  const [, fyp] = META.foot;
  const lx = Math.round(K.x), ly = Math.round(K.y - K.z + (8 - fyp) * CS);
  ctx.save();
  for (const [r, a] of [[14, 0.10], [10, 0.13], [6, 0.18]]) {
    ctx.fillStyle = `rgba(255,214,130,${(a * n).toFixed(3)})`;
    const s = r * CS;
    ctx.fillRect(lx - s, ly - Math.round(s / 2), s * 2, s);
    ctx.fillRect(lx - Math.round(s / 2), ly - s, s, s * 2);
  }
  ctx.fillStyle = `rgba(255,240,190,${(0.8 * n).toFixed(3)})`;
  ctx.fillRect(lx - CS, ly - CS, 2 * CS, 2 * CS);
  ctx.restore();
}

// 말풍선(집사·손님과 같은 종이 말풍선)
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
function drawSay(K) {
  const gg = G(), ctx = gg.ctx, dpr = gg.dpr, CS = gg.CS;
  const u = Math.max(1, Math.round(dpr)), b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr), pad = Math.round(5 * dpr);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  ctx.textBaseline = 'top';
  const tw = Math.ceil(ctx.measureText(K.bubble.text).width);
  const w = b * 2 + pad * 2 + tw, h = b * 2 + fs + Math.round(2 * dpr) + pad;
  const top = K.key === 'cook' ? 34 : K.key === 'kid' ? 22 : 26;
  const hp = gg.screenOf(K.x, K.y - K.z - top * CS);
  const x = Math.round(hp.x - w / 2), y = Math.round(hp.y - h - 6 * u);
  pixelBox(ctx, x, y, w, h, PAPER, '#2c2d38', b);
  tail(ctx, hp.x, y + h - b, u, b, PAPER, '#2c2d38');
  ctx.fillStyle = '#2a2420';
  ctx.fillText(K.bubble.text, x + b + pad, Math.round(y + (h - fs) / 2));
}

function hitKeeper(wx, wy) {
  if (!ready) return null;
  const CS = G().CS;
  let best = null;
  for (const K of KEEPERS) {
    if (!K.post) continue;
    const y = K.y - K.z;
    if (wx >= K.x - 8 * CS && wx <= K.x + 8 * CS && wy >= y - 26 * CS && wy <= y + 3 && (!best || K.y > best.y)) best = K;
  }
  return best;
}

const style = document.createElement('style');
style.textContent = 'canvas.staff-hit{cursor:pointer}';
document.head.appendChild(style);

function build() {
  built = true;
  for (const def of META.keepers) {
    const K = makeKeeper(def);
    KEEPERS.push(K);
  }
}

let press = null, hoverOn = false;
const plugin = {
  name: 'staff',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!ready) { if (!loading) load(); return; }
    if (!built) build();
    const d = Math.min(dt, 0.1);
    for (const K of KEEPERS) update(K, d, nowMs);
  },
  drawWorld() {
    if (!ready) return;
    for (const K of KEEPERS) if (K.key === 'miner' && K.post) drawLamp(K);
  },
  drawUI(t, nowMs) {
    if (!ready) return;
    for (const K of KEEPERS) if (K.bubble && nowMs < K.bubble.until) drawSay(K);
  },
  pointerdown(e, pos) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return false;
    const K = hitKeeper(pos.world.x, pos.world.y);
    if (!K) return false;
    try { if (G().hitTest(pos.x, pos.y)) return false; } catch {} // 길드원이 앞에 있으면 양보
    press = { x: e.clientX, y: e.clientY, K };
    return true;
  },
  pointermove() {},
  pointerup(e) {
    const pr = press; press = null;
    if (!pr || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 12) return;
    const K = pr.K, nowMs = performance.now();
    if (K.duck || K.state === 'go') return;
    play(K, CLICK[K.key] || DEF_CLICK, nowMs);
    say(K, line(K, 'click'), nowMs, 2400, true);
  },
  pointerhover(e, pos) {
    const over = !!hitKeeper(pos.world.x, pos.world.y);
    if (over !== hoverOn) { hoverOn = over; G().cv.classList.toggle('staff-hit', over); }
  },
  onState() {}
};

const info = (K) => K && ({
  key: K.key, room: K.room, label: K.info.label, name: K.info.name,
  tx: K.post?.tx ?? null, ty: K.post?.ty ?? null, gx: K.gx, gy: K.gy, postFrom: K.post?.from || null,
  inRoom: K.post ? G().WORLD.roomOf(K.post.tx + 0.5, K.post.ty + 0.5)?.id === K.room : false,
  state: K.duck ? 'duck' : K.state, frame: K.act ? 'act' : K.frame, bubble: K.bubble && performance.now() < K.bubble.until ? K.bubble.text : null
});
function expose() {
  const g = G();
  if (!g) return;
  g.staff = {
    get list() { return KEEPERS.map(info); },
    get: (room) => info(KEEPERS.find((K) => K.room === room || K.key === room)),
    say: (room, text) => { const K = KEEPERS.find((x) => x.room === room || x.key === room); return K ? say(K, String(text), performance.now(), 2600, true) : false; },
    react: (room) => { const K = KEEPERS.find((x) => x.room === room || x.key === room); if (!K) return false; play(K, CLICK[K.key] || DEF_CLICK, performance.now()); return true; },
    // 시험용: 의사·때밀이를 그 방 길드원에게 바로 보낸다(대상 없음/길 없음이면 이유 문자열)
    visit: (room) => {
      const K = KEEPERS.find((x) => x.room === room || x.key === room);
      if (!K || !K.post) return 'no keeper';
      const list = membersIn(K.room);
      if (!list.length) return 'no member';
      return goJob(K, list[0], K.key === 'doctor' ? 'check' : 'scrub', performance.now()) ? 'go' : 'no path';
    },
    actors: KEEPERS,
    get ready() { return ready && KEEPERS.every((K) => !!K.post); }
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

export default plugin;
