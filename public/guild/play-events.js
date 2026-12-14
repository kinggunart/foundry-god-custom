// 길드 이벤트 묶음: 예전 4가지(생일 · 침략 · 풍년 광맥 · 떠돌이 상인) + 새 30가지 + 짧고 굵은 12가지(비둘기 떼 · 정전 · 지진 · 쥐 소동 · 와이파이 · 수도관 · 유성우 · 비행선 · 감사관 · 나비 · 택배 · 불꽃놀이).
// play.js가 도구 묶음(P)을 넘겨 만든다. 한 번에 하나만, 끝나면 45~70초 쉬었다가 다음(?events=fast 면 빨리). 몬스터 말고는 15초 안에 끝난다.
// 자리는 방 id(WORLD.rooms · roomTiles)로만 고른다. 새 그림은 도트 격자를 직접 찍는다(이모지 없음).
// 기록: localStorage 'guild.events' = { 이름: { count, seen, last } }

const HIST_KEY = 'guild.events';
const FEST = ['#f2c14e', '#e8574a', '#5fae4a', '#4aa3d9', '#ffffff'];
const BOW = ['#e8574a', '#e88a3a', '#f2c14e', '#5fae4a', '#4aa3d9']; // 무지개 5색(보라 없음)

export function createEvents(P) {
  const { G, rnd, pickOne } = P;
  const PAL = {
    k: P.INK, w: '#ffffff', y: '#f2c14e', Y: '#fff3a8', r: '#e8574a', R: '#8e1f17', g: '#5fae4a', G: '#2f6b2a',
    b: '#4aa3d9', B: '#2a5a8a', o: '#e88a3a', n: '#a0703f', N: '#6b4a2a', s: '#d7dde6', S: '#8d96a6', c: '#ece6da', d: '#5b6170'
  };
  const pc = (rows) => P.pixCanvas(rows, PAL);
  // ── 도트 아이콘 ──
  const IC = {
    grill: pc(['...c..c.....', '..c..c..c...', '.kkkkkkkkkk.', '.kSrSnSrSnk.', '.kkkkkkkkkk.', '..kdddddddk.', '...kdddddk..', '....kkkkk...', '....k...k...', '...kk...kk..']),
    pizza: pc(['kkkkkkkkkk', 'knnnnnnnnk', 'knyyyyyynk', 'knyryyrynk', 'knyyyryynk', 'knyryyyynk', 'knyyyyyynk', 'kkkkkkkkkk']),
    pizzaHalf: pc(['kkkkkkkkkk', 'knnnnnnnnk', 'knnnnyyynk', 'knnnnyrynk', 'knnnnryynk', 'knnnnyyynk', 'knnnnnnnnk', 'kkkkkkkkkk']),
    box: pc(['kkkkkkkkkk', 'knnnnnnnnk', 'knNnnnnNnk', 'knnnnnnnnk', 'knnnNnnnnk', 'knnnnnnNnk', 'knnnnnnnnk', 'kkkkkkkkkk']),
    star: pc(['....k....', '...kyk...', '...kyk...', 'kkkkyYkkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '.kyykyyk.', '.kyk.kyk.', '.kk...kk.']),
    board: pc(['kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwbbbwwrrwwk', 'kwwwwwwwwwwk', 'kwgggwwbbbwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', '..k......k..', '..k......k..', '.kk......kk.']),
    trophy: pc(['kkkkkkkkk', 'kyYyyyyyk', 'kyYyyyyyk', '.kyyyyyk.', '..kyyyk..', '...kyk...', '...kyk...', '..kkkkk..', '..knnnk..', '..kkkkk..']),
    cone: pc(['...k...', '..kok..', '..kwk..', '.kwwwk.', '.kooook'.slice(0, 7), 'koooook', 'kkkkkkk']),
    umbrella: pc(['....kkk....', '..kkrrrkk..', '.krrbbbrrk.', 'krrbbbbbrrk', 'kkkkkkkkkkk', '.....k.....', '.....k.....', '.....k.....', '.....k.....', '...k.k.....', '....k......']),
    snowman: pc(['..kkkkk..', '..kkkkk..', '.kkkkkkk.', '..kwwwk..', '.kwkwkwk.', '.kwwowwk.', '..kwwwk..', '.kwwrwwk.', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..']),
    pot: pc(['.yYy.yYy.', 'kkkkkkkkk', '.kdddddk.', 'kdddddddk', 'kddSdddSk'.slice(0, 9), 'kdddddddk', '.kdddddk.', '..kkkkk..']),
    moon: pc(['...kkkk...', '..kYYYYk..', '.kYYYYyYk.', 'kYYyYYYYYk', 'kYYYYYYyYk', 'kYYYYYYYYk', 'kYyYYYyYYk', '.kYYYYYYk.', '..kYYYYk..', '...kkkk...']),
    chest: pc(['.kkkkkkkkkk.', 'kNnnnnnnnnNk', 'knnnnnnnnnnk', 'kkkkkkkkkkkk', 'kNnnnyynnnNk', 'knnnnkyknnnk', 'knnnnnnnnnnk', 'kNnnnnnnnnNk', 'kkkkkkkkkkkk']),
    chestOpen: pc(['kkkkkkkkkkkk', 'kNnnnnnnnnNk', 'kkkkkkkkkkkk', '.kYyYyYyYyk.', 'kyYyYyYyYyYk', 'kkkkkkkkkkkk', 'knnnnnnnnnnk', 'kNnnnnnnnnNk', 'kkkkkkkkkkkk']),
    geode: pc(['...b.b...', '..kbkbk..', '.kbBbBbk.', 'kSbbbbbSk', 'kSSbbbSSk', '.kSSSSSk.', '..kkkkk..']),
    stall: pc(['kkkkkkkkkkkkkk', 'krrwwrrwwrrwwk', 'krrwwrrwwrrwwk', 'kkkkkkkkkkkkkk', '.k..........k.', '.k..........k.', '.k..........k.', 'kkkkkkkkkkkkkk', 'knnnnnnnnnnnnk', 'knyyknbbknggnk', 'knnnnnnnnnnnnk', 'kNNNNNNNNNNNNk', 'kkkkkkkkkkkkkk']),
    taxbox: pc(['kkkkkkkkkk', 'kcccccccck', 'kcckkkkcck', 'kcccccccck', 'kcrrrrrrck', 'kcrwwwwrck', 'kcrrrrrrck', 'kcccccccck', 'kkkkkkkkkk']),
    ticket: pc(['kkkkkkkkkk', 'kyyykyyyyk', '.yYykyrryk', '.yyykyrryk', 'kyyykyyyyk', 'kkkkkkkkkk']),
    pennant: pc(['kk......', 'krrk....', 'krrrrk..', 'krrrrrrk', 'krrrrk..', 'krrk....', 'kk......', 'k.......', 'k.......', 'k.......', 'k.......', 'kk......']),
    plate: pc(['.kk.kkkk..', '.kbkbbbbk.', '.kk.kkkk..', 'kkkkkkkkkk', '.kcccccck.', '..kkkkkk..']),
    plateEmpty: pc(['..........', '..........', '..........', 'kkkkkkkkkk', '.kcccccck.', '..kkkkkk..']),
    mic: pc(['.kkk.', 'kSsSk', 'kSsSk', '.kkk.', '..k..', '..k..', '..k..', '..k..', '.kkk.', 'kkkkk']),
    note: pc(['..kk.', '..kyk', '..k.k', '..k..', 'kkk..', 'kyk..', 'kkk..']),
    zz: pc(['kkkkkkk', 'kwwwwwk', 'kkkkwkk', '..kwk..', 'kkwkkkk', 'kwwwwwk', 'kkkkkkk']),
    camera: pc(['...kkk......', 'kkkkkkkkkkk.', 'kSSSkkkSSSk.', 'kSSkwwwkSSk.', 'kSSkwbwkSSk.', 'kSSkwwwkSSk.', 'kkkkkkkkkkk.', '.....k......', '....k.k.....', '...k...k....']),
    crown: pc(['k...k...k', 'kyk.y.kyk', 'kyykykyyk', 'kyyyyyyyk', 'kyryyyryk', 'kkkkkkkkk']),
    bolt: pc(['...kkk', '..kyyk', '.kyyk.', 'kyyyyk', 'kkkyk.', '..kyk.', '..kk..']),
    gift: pc(['.k.k.k..', 'kykrkyk.', 'kkkrkkk.', 'kgggrggk', 'kgggrggk', 'kgggrggk', 'kkkkkkkk'])
  };
  P.ICON.crown = IC.crown;

  // ── 작은 도구 ──
  const now = () => performance.now();
  const W = () => G().WORLD;
  const hasRoom = (id) => !!W()?.rooms?.some((r) => r.id === id);
  const firstRoom = (...ids) => ids.find(hasRoom) || null;
  const roomName = (id) => W().rooms.find((r) => r.id === id)?.name || '로비';
  const tilesOf = (id) => (id && W()?.roomTiles ? W().roomTiles(id) : []);
  const toS = (gx, gy) => W().toScreen(gx, gy);
  const nameOf = (m) => G().charName(m.data);
  const pets = () => (G().pets?.list || []).filter((p) => p && Number.isFinite(p.gx));
  const busyTiles = () => {
    const g = G(), s = new Set();
    for (const m of g.members.values()) s.add(Math.floor(m.gx) + ',' + Math.floor(m.gy));
    for (const sp of W().spots || []) if (g.reserved.has(sp.id)) s.add(sp.tx + ',' + sp.ty);
    if (cur) for (const a of cur.props) s.add(Math.floor(a.gx) + ',' + Math.floor(a.gy));
    return s;
  };
  const okMember = (m) => !m.leaving && !m.held && m.fade >= 1 && !P.isDefender(m.id);
  const restMembers = () => [...G().members.values()].filter((m) => okMember(m) && m.status === 'rest' && m.spot?.kind !== 'exit');
  const allMembers = () => [...G().members.values()].filter((m) => !m.leaving && m.fade >= 1);
  const nearest = (list, c, n) => list.map((m) => ({ m, d: Math.hypot(m.gx - c[0], m.gy - c[1]) + rnd(0, 2) })).sort((a, b) => a.d - b.d).slice(0, n).map((o) => o.m);
  function say(m, text, ms = 2600, delay = 0) {
    const f = () => { if (!G().members.has(m.id)) return; const t = now(); m.chatter = { text, until: t + ms }; m.nextChat = t + ms + 4000; };
    if (delay) setTimeout(f, delay); else f();
  }
  const sayMany = (list, lines, spread = 1600) => list.forEach((m, i) => say(m, pickOne(lines), 2600, 300 + i * 420 + Math.random() * spread * 0.3));
  // 방 가운데 가까운 빈 칸
  function centerTile(roomId, jitter = 0) {
    const ts = tilesOf(roomId);
    if (!ts.length) return null;
    const busy = busyTiles();
    const cx = ts.reduce((a, t) => a + t[0], 0) / ts.length, cy = ts.reduce((a, t) => a + t[1], 0) / ts.length;
    const free = ts.filter(([x, y]) => !busy.has(x + ',' + y));
    return (free.length ? free : ts).map((t) => ({ t, d: Math.hypot(t[0] - cx, t[1] - cy) + rnd(0, jitter) })).sort((a, b) => a.d - b.d)[0].t;
  }
  // c 둘레(minD~maxD)의 빈 칸 n개, 가까운 순
  function ringTiles(roomId, n, c, minD = 1, maxD = 3.2, taken = []) {
    const busy = busyTiles();
    for (const [x, y] of taken) busy.add(x + ',' + y);
    const ts = tilesOf(roomId).filter(([x, y]) => !busy.has(x + ',' + y)).map((t) => ({ t, d: Math.hypot(t[0] + 0.5 - c[0], t[1] + 0.5 - c[1]) }))
      .filter((o) => o.d >= minD && o.d <= maxD).map((o) => ({ ...o, r: o.d + rnd(0, 0.8) })).sort((a, b) => a.r - b.r);
    return ts.slice(0, n).map((o) => o.t);
  }
  const anyTiles = (roomId, n) => { const busy = busyTiles(); return tilesOf(roomId).filter(([x, y]) => !busy.has(x + ',' + y)).sort(() => Math.random() - 0.5).slice(0, n); };

  // ── 길드원 모으기(이벤트 자리 · 예약 · holdUntil · 도착하면 동작) ──
  function placeSpot(st, m, tx, ty, faceTo, tag = '') {
    const ft = faceTo || [tx + 0.5, ty + 1.5];
    const ddx = ft[0] - tx - 0.5, ddy = ft[1] - ty - 0.5;
    return { id: `ev_${st.name}${tag}_${m.id}`, kind: 'event', tx, ty, gx: tx + 0.5, gy: ty + 0.5, pose: 'stand', face: ddx + ddy < -0.3 ? 'up' : 'down', dir: ddx - ddy < 0 ? 'left' : 'right', lift: 0, room: W().roomOf(tx + 0.5, ty + 0.5)?.id };
  }
  function sendSpot(st, m, spot, anim, e) {
    const g = G();
    if (m.spot && g.reserved.get(m.spot.id) === m.id) g.reserved.delete(m.spot.id);
    g.reserved.set(spot.id, m.id);
    g.sendTo(m, spot);
    m.holdUntil = st.until + 3000;
    if (e) { if (g.reserved.get(e.spot.id) === m.id && e.spot.id !== spot.id) g.reserved.delete(e.spot.id); e.spot = spot; e.anim = anim; e.here = false; return e; }
    const ne = { m, spot, anim, here: false, cheerUntil: 0, forced: null };
    st.gang.push(ne);
    return ne;
  }
  function gather(st, list, tiles, anim = 'idle', faceTo) {
    list.forEach((m, i) => { const t = tiles[i]; if (t) sendSpot(st, m, placeSpot(st, m, t[0], t[1], faceTo), anim); });
    return st.gang.length;
  }
  function animOf(e, t) { if (!e.here) return null; if (t < e.cheerUntil) return 'cheer'; return e.anim || null; }
  function tickGang(st, t) {
    const g = G();
    for (let i = st.gang.length - 1; i >= 0; i--) {
      const e = st.gang[i], m = e.m;
      if (!g.members.has(m.id) || m.leaving || m.spot !== e.spot) { st.gang.splice(i, 1); continue; } // 다른 일(싸움 등)로 떠났다
      if (m.status !== 'rest' && !e.keepBusy) { releaseOne(e); st.gang.splice(i, 1); continue; } // 일이 생기면 보낸다
      e.here = m.atSpot && !m.path.length;
      const want = animOf(e, t);
      if (want) { if (m.forceAnim !== want) m.forceAnim = want; e.forced = want; }
      else if (e.forced && m.forceAnim === e.forced) { delete m.forceAnim; e.forced = null; }
    }
  }
  function releaseOne(e) {
    const g = G(), m = e.m;
    if (g.reserved.get(e.spot.id) === m.id) g.reserved.delete(e.spot.id);
    if (e.forced && m.forceAnim === e.forced) delete m.forceAnim;
    if (m.spot === e.spot) { m.spot = null; m.wanderAt = 0; m.holdUntil = 0; }
  }
  function releaseAll(st) {
    if (!st.gang.length) return;
    for (const e of st.gang) releaseOne(e);
    st.gang = [];
    try { G().assignSpots(now()); } catch {}
  }
  const hereList = (st) => st.gang.filter((e) => e.here);
  function pulse(st, t, dt, rate = 0.8) { if (Math.random() < dt * rate) { const e = pickOne(hereList(st)); if (e) e.cheerUntil = t + 1500; } }
  function chatter(st, dt, rate, lines) { if (Math.random() < dt * rate) { const e = pickOne(hereList(st)); if (e) say(e.m, pickOne(lines), 2200); } }

  // ── 소품(깊이 정렬되는 ACTORS) ──
  function blitIcon(ic, X, Y, u, alpha = 1, shadow = true) {
    const ctx = G().ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    const x0 = Math.round(X - Math.floor(ic.width / 2) * u);
    if (shadow) { ctx.fillStyle = 'rgba(30,15,10,.25)'; ctx.fillRect(x0 + u, Math.round(Y) - 1, (ic.width - 2) * u, 2); }
    ctx.drawImage(ic, x0, Math.round(Y - ic.height * u), ic.width * u, ic.height * u);
    ctx.restore();
  }
  function prop(st, gx, gy, icon, fx) {
    const a = { ev: st.name, gx, gy, x: 0, y: 0, icon, alpha: 1, lift: 0, draw(t, n) {
      const u = G().CS;
      if (this.icon) blitIcon(this.icon, this.x, this.y - this.lift * u, u, this.alpha, !this.lift);
      fx?.(this, t, n);
    } };
    const [x, y] = toS(gx, gy); a.x = x; a.y = y;
    G().ACTORS.add(a); st.props.push(a);
    return a;
  }
  // 소품 머리 위 연기·불꽃 등(맵 px)
  function emit(gx, gy, h, cols, o = {}) {
    const g = G(), [x, y] = toS(gx, gy);
    const n = o.n || 1;
    for (let i = 0; i < n; i++) g.spawn({ x: x + rnd(-(o.w ?? 4), o.w ?? 4), y: y - h * g.CS, vx: o.vx ?? rnd(-8, 8), vy: o.vy ?? rnd(-30, -15), g: o.g ?? -4, life: o.life ?? 1.2, max: o.life ?? 1.2, c: pickOne(cols), s: o.s ?? 3 });
  }
  function confettiAt(x, y, n = 18) { const g = G(); for (let i = 0; i < n; i++) g.spawn({ x: x + rnd(-10, 10), y, vx: rnd(-60, 60), vy: rnd(-110, -50), g: 130, life: 1.5, max: 1.5, c: pickOne(FEST), s: 2 }); }
  const confettiM = (m, n) => confettiAt(m.x, G().headTop(m) - 6, n);
  function sparkleM(m, n = 8, cols = ['#fff3a8', '#f2c14e']) { const g = G(); for (let i = 0; i < n; i++) g.spawn({ x: m.x + rnd(-10, 10), y: g.headTop(m) + rnd(-6, 10), vx: rnd(-10, 10), vy: rnd(-30, -10), g: 0, life: 0.9, max: 0.9, c: pickOne(cols), s: 2 }); }
  const pop = (wx, wy, text, col = '#fff3a8') => P.pops.push({ wx, wy, text, col, t0: now() });
  const popM = (m, text, col) => pop(m.x, G().headTop(m) - 6, text, col);
  const head = (st, m, icon, ms) => st.heads.set(m.id, { icon, until: ms ? now() + ms : 0, ph: Math.random() * 6 });

  // ── 화면 효과(장치 px, drawWorld 안: 이름표·말풍선 아래) ──
  function screen(fn) {
    const g = G(), ctx = g.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    fn(ctx, g.cv.width, g.cv.height, Math.max(1, Math.round(g.dpr)));
    ctx.restore();
  }
  const fadeK = (st, n, inMs = 1200, outMs = 1500) => Math.max(0, Math.min(1, (n - st.t0) / inMs, (st.until - n) / outMs));
  function tint(st, n, col, a) { screen((ctx, w, h) => { ctx.globalAlpha = a * fadeK(st, n); ctx.fillStyle = col; ctx.fillRect(0, 0, w, h); }); }
  // 비 · 눈 · 금화: 화면을 덮는 작은 입자
  function weather(st, dt, kind, density) {
    const g = G(), w = g.cv.width, h = g.cv.height, u = Math.max(1, Math.round(g.dpr));
    const P2 = st.parts;
    const want = Math.round((w * h) / (density * u * u));
    while (P2.length < want) P2.push({ x: Math.random() * w, y: Math.random() * h - h * (P2.length > want / 2 ? 1 : 0), ph: Math.random() * 6, s: Math.random() < 0.3 ? 2 : 1 });
    for (const p of P2) {
      if (kind === 'rain') { p.x -= 60 * u * dt; p.y += 520 * u * dt; }
      else if (kind === 'snow') { p.x += Math.sin(now() / 700 + p.ph) * 18 * u * dt; p.y += (40 + p.s * 18) * u * dt; }
      else { p.y += (110 + p.s * 40) * u * dt; }
      if (p.y > h + 10) { p.y = -10 - Math.random() * 40; p.x = Math.random() * w; }
      if (p.x < -10) p.x += w + 20;
    }
  }
  function drawWeather(st, n, kind) {
    const k = fadeK(st, n);
    screen((ctx, w, h, u) => {
      for (const p of st.parts) {
        const X = Math.round(p.x / u) * u, Y = Math.round(p.y / u) * u;
        if (kind === 'rain') { ctx.globalAlpha = 0.5 * k; ctx.fillStyle = '#b7cde0'; ctx.fillRect(X, Y, u, 7 * u); ctx.fillRect(X - u, Y + 7 * u, u, 3 * u); }
        else if (kind === 'snow') { ctx.globalAlpha = 0.85 * k; ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, (p.s + 1) * u, (p.s + 1) * u); }
        else { ctx.globalAlpha = k; const c = P.ICON.coin, s = 2 * u; ctx.drawImage(c, X, Y, c.width * s, c.height * s); }
      }
    });
  }

  // ── 이벤트 목록 ──
  const EV = {};
  const def = (name, d) => { EV[name] = d; };
  // 첫 알림 제목 = 이벤트 이름(active().label, 자동 카메라용)
  const banner = (o) => { if (cur && !cur.label && o?.head) cur.label = o.head; return P.banner(o); };

  // 예전 4가지
  def('birthday', { cat: 'members', w: 3, ms: 30000, can: () => allMembers().length > 0, start: (st, arg) => P.birthday(arg) });
  def('invasion', { cat: 'monsters', w: 3, ms: 180000, can: () => !P.waveActive() && P.monstersReady(), start: () => P.startWave(),
    tick: (st, dt, t) => { if (!P.waveActive() && t - st.t0 > 1500) st.until = 0; } });
  def('bonus', { cat: 'economy', w: 2, ms: 60000, can: () => hasRoom('mine'), start: () => P.bonus() });
  def('merchant', { cat: 'economy', w: 2, ms: 20000, start: () => P.merchant() });

  // ── 사무실 ──
  def('dinner', { cat: 'office', w: 1.2, ms: 32000, can: () => restMembers().length >= 3 && !!firstRoom('cafeteria', 'lobby'),
    start(st) {
      const room = firstRoom('cafeteria', 'lobby'), c = centerTile(room, 1.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0], st.c[1], IC.grill);
      const list = nearest(restMembers(), st.c, 6);
      if (gather(st, list, ringTiles(room, list.length, st.c, 1, 2.6), 'idle', st.c) < 2) return false;
      sayMany(list, ['회식이다!', '고기 굽자', '오늘은 법카다', '건배 준비!']);
      banner({ kind: 'bday', icon: IC.grill, head: '오늘은 회식!', body: `${roomName(room)}에서 다 같이 고기를 굽는다`, ms: 6000 });
    },
    tick(st, dt, t) {
      if (Math.random() < dt * 8) emit(st.c[0], st.c[1], 9, ['rgba(201,193,176,A)', 'rgba(236,230,218,A)']);
      if (Math.random() < dt * 3) emit(st.c[0], st.c[1], 7, ['#f2c14e', '#e8574a'], { s: 2, life: 0.4, vy: rnd(-40, -20), g: 60 });
      pulse(st, t, dt, 0.9);
      chatter(st, dt, 0.5, ['건배!', '맛있다', '한 점 더!', '짠!', '여기 고기 추가요']);
    } });
  def('pizza', { cat: 'office', w: 1, ms: 30000, can: () => allMembers().some((m) => m.status !== 'rest' && m.spot?.room) || restMembers().length >= 2,
    start(st) {
      const g = G();
      const workers = allMembers().filter((m) => m.status !== 'rest' && m.spot?.room);
      const cnt = {};
      for (const m of workers) cnt[m.spot.room] = (cnt[m.spot.room] || 0) + 1;
      const room = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).find((r) => tilesOf(r).length) || firstRoom('lobby', 'cafeteria');
      const c = centerTile(room, 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.box = prop(st, st.c[0], st.c[1], IC.pizza);
      for (const m of workers.filter((m) => m.spot.room === room)) head(st, m, IC.pizzaHalf, 9000);
      const list = nearest(restMembers(), st.c, 3);
      gather(st, list, ringTiles(room, list.length, st.c, 1, 2.4), 'idle', st.c);
      sayMany(list, ['피자 왔다!', '야근엔 피자지', '한 조각만…']);
      banner({ kind: 'office', icon: IC.pizza, head: '야근 피자 도착', body: `${roomName(room)}에서 일하는 동료들 몫까지`, ms: 6000 });
      void g;
    },
    tick(st, dt, t) {
      const f = (t - st.t0) / (st.until - st.t0);
      st.box.icon = f < 0.45 ? IC.pizza : f < 0.8 ? IC.pizzaHalf : IC.box;
      if (f < 0.8 && Math.random() < dt * 3) emit(st.c[0], st.c[1], 8, ['rgba(236,230,218,A)'], { s: 2, life: 0.9 });
      pulse(st, t, dt, 0.5);
      chatter(st, dt, 0.35, ['치즈 늘어난다', '페퍼로니 최고', '배부르다']);
    } });
  // 커피머신: 커피 자리(act/id에 coffee) 또는 커피 소품 발밑
  function coffeeSpot() {
    const sp = (W().spots || []).filter((s) => /coffee|cafe/i.test(`${s.act || ''} ${s.id || ''}`));
    if (sp.length) { const s = pickOne(sp); return { gx: s.gx, gy: s.gy, room: s.room || W().roomOf(s.gx, s.gy)?.id }; }
    const st = (W().statics || []).filter((s) => /coffee/i.test(s.img || '') && Array.isArray(s.fp) && s.fp.length === 4);
    if (!st.length) return null;
    const s = st[0], gx = (s.fp[0] + s.fp[1]) / 2, gy = (s.fp[2] + s.fp[3]) / 2;
    return { gx, gy, room: W().roomOf(gx, gy)?.id };
  }
  def('coffeeBroken', { cat: 'office', w: 1, ms: 26000, can: () => !!coffeeSpot(),
    start(st) {
      const c = coffeeSpot();
      if (!c) return false;
      st.c = [c.gx, c.gy];
      const room = c.room || firstRoom('lobby');
      const t = ringTiles(room, 3, st.c, 0.8, 2.5);
      if (t[0]) prop(st, t[0][0] + 0.5, t[0][1] + 0.5, IC.cone);
      const list = nearest(restMembers(), st.c, 2);
      gather(st, list, t.slice(1), 'act', st.c);
      sayMany(list, ['커피가 안 나와!', '이거 왜 이래', '내가 고쳐 볼게']);
      banner({ kind: 'office', icon: IC.bolt, head: '커피머신 고장', body: '연기가 난다 · 손재주 있는 동료가 고치는 중', ms: 6000 });
    },
    tick(st, dt) {
      if (Math.random() < dt * 6) emit(st.c[0], st.c[1], 22, ['rgba(91,97,112,A)', 'rgba(141,150,166,A)'], { s: 4, life: 1.6, g: -6 });
      if (Math.random() < dt * 4) emit(st.c[0], st.c[1], 16, ['#fff3a8', '#f2c14e'], { s: 2, life: 0.35, vx: rnd(-60, 60), vy: rnd(-60, -20), g: 160 });
    },
    end(st) { for (const e of st.gang) { say(e.m, '고쳤다!', 2400); sparkleM(e.m); } } });
  def('praise', { cat: 'office', w: 1.2, ms: 20000, can: () => allMembers().length > 0,
    start(st) {
      const list = allMembers();
      const m = pickOne(list.filter((x) => x.status !== 'rest').concat(list.filter((x) => x.status !== 'rest').length ? [] : list));
      if (!m) return false;
      st.m = m;
      head(st, m, IC.star);
      sparkleM(m, 14);
      P.addCoin(2);
      popM(m, '금화 +2', '#f2c14e');
      sayMany(restMembers().filter((o) => o !== m).slice(0, 4), ['최고야!', '역시!', '멋지다', '박수!']);
      if (m.status === 'rest') say(m, '헤헤, 고마워', 2600, 600);
      banner({ kind: 'bday', icon: IC.star, head: `${nameOf(m)} 깜짝 칭찬!`, body: '일 잘한다고 금화 2개 보너스', ms: 6000 });
    },
    tick(st, dt) { if (Math.random() < dt * 2 && G().members.has(st.m.id)) sparkleM(st.m, 2); } });
  def('newbie', { cat: 'office', w: 1, ms: 28000, can: () => restMembers().length >= 2 && hasRoom('lobby'),
    start(st) {
      const g = G(), gr = g.growth?.() || {};
      const list = allMembers();
      const nb = list.slice().sort((a, b) => (gr[a.id]?.xp || 0) - (gr[b.id]?.xp || 0))[0];
      if (!nb) return false;
      st.nb = nb;
      const c = centerTile('lobby', 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0] - 0.6, st.c[1] - 0.6, IC.pennant);
      head(st, nb, IC.star);
      const crowd = nearest(restMembers().filter((m) => m !== nb), st.c, 5);
      const tiles = ringTiles('lobby', crowd.length + 1, st.c, 0, 2.6);
      if (nb.status === 'rest' && okMember(nb)) gather(st, [nb], [tiles.shift()], 'idle', [st.c[0], st.c[1] + 2]);
      gather(st, crowd, tiles, 'idle', st.c);
      sayMany(crowd, ['환영해요!', '잘 부탁해!', '반가워!', '어서 와!']);
      banner({ kind: 'bday', icon: IC.pennant, head: '신입 환영회', body: `${nameOf(nb)}을(를) 다 같이 환영하자`, ms: 6000 });
    },
    tick(st, dt, t) {
      if (Math.random() < dt * 0.8 && G().members.has(st.nb.id)) confettiM(st.nb, 12);
      pulse(st, t, dt, 1);
    } });
  def('codeReview', { cat: 'office', w: 1, ms: 30000, can: () => restMembers().length >= 2,
    start(st) {
      const meet = (W().spots || []).find((s) => /meet/i.test(`${s.act || ''} ${s.id || ''}`));
      const room = meet?.room || firstRoom('lobby', 'gpt', 'claude', 'gemini');
      const c = centerTile(room, 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0], st.c[1], IC.board);
      const list = nearest(restMembers(), st.c, 4);
      if (gather(st, list, ringTiles(room, list.length, st.c, 1, 2.6), 'act', st.c) < 2) return false;
      sayMany(list, ['이 코드 누가 짰어?', '변수 이름 좋다', '테스트는?', '리팩터링 하자']);
      banner({ kind: 'office', icon: IC.board, head: '코드 리뷰 대회', body: `${roomName(room)} 화이트보드 앞 · 가장 날카로운 리뷰어에게 트로피`, ms: 6000 });
    },
    tick(st, dt, t) {
      chatter(st, dt, 0.5, ['여기 버그!', '좋은 지적', '이건 왜 이래?', '승인!']);
      if (!st.won && t - st.t0 > (st.until - st.t0) * 0.65) {
        st.won = true;
        const e = pickOne(hereList(st)) || st.gang[0];
        if (!e) return;
        head(st, e.m, IC.trophy);
        e.anim = 'cheer';
        confettiM(e.m, 20);
        P.addCoin(3);
        popM(e.m, '우승 · 금화 +3', '#f2c14e');
        banner({ kind: 'win', icon: IC.trophy, head: `${nameOf(e.m)} 리뷰왕!`, body: '날카로운 리뷰로 트로피와 금화 3개', ms: 5000 });
      }
    } });
  def('maintenance', { cat: 'office', w: 0.9, ms: 30000, can: () => hasRoom('server'),
    start(st) {
      const c = centerTile('server', 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.cones = ringTiles('server', 2, st.c, 1.5, 4).map(([x, y]) => prop(st, x + 0.5, y + 0.5, IC.cone, (a, t, n) => {
        if (Math.floor(n / 300) % 2) { const ctx = G().ctx, u = G().CS; ctx.fillStyle = '#e88a3a'; ctx.fillRect(Math.round(a.x) - u, Math.round(a.y) - 9 * u, 2 * u, u); }
      }));
      const list = nearest(restMembers(), st.c, 2);
      gather(st, list, ringTiles('server', list.length, st.c, 0, 2.2), 'act', st.c);
      sayMany(list, ['점검 들어갑니다', '재부팅 중…', '케이블 확인']);
      banner({ kind: 'office', icon: IC.cone, head: '서버 점검 중', body: '서버실 출입 주의 · 잠시만 기다려 주세요', ms: 6000 });
    },
    tick(st, dt) { if (Math.random() < dt * 5) emit(st.c[0] + rnd(-1, 1), st.c[1] + rnd(-1, 1), rnd(8, 20), ['#e88a3a', '#f2c14e', '#5fae4a'], { s: 2, life: 0.5, g: 0, vy: -6 }); },
    world(st, t, n) { tint(st, n, '#e88a3a', Math.floor(n / 500) % 2 ? 0.04 : 0); },
    end(st) { for (const e of st.gang) say(e.m, '점검 끝!', 2200); } });
  def('fireDrill', { cat: 'office', w: 0.8, ms: 26000, can: () => restMembers().length >= 2 && !!firstRoom('yard', 'lobby'),
    start(st) {
      const room = firstRoom('yard', 'lobby');
      const gate = W().gateDoor;
      let c = Array.isArray(gate) ? gate : null;
      // 정문 바깥 마당 쪽 집합 장소(없으면 방 가운데)
      const ts = tilesOf(room);
      if (c && ts.length) { const near = ts.map((t) => ({ t, d: Math.hypot(t[0] - c[0], t[1] - c[1]) })).sort((a, b) => a.d - b.d)[Math.min(4, ts.length - 1)].t; c = near; }
      else c = centerTile(room, 0.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0], st.c[1], IC.pennant);
      const list = nearest(restMembers(), st.c, 8);
      if (gather(st, list, ringTiles(room, list.length, st.c, 1, 3.5), 'idle', st.c) < 2) return false;
      sayMany(list, ['불이야?!', '훈련이래', '계단으로!', '침착하게']);
      banner({ kind: 'raid', icon: IC.bolt, head: '소방 훈련', body: '사이렌이 울리면 정문 밖 집합 장소로', ms: 6000 });
    },
    tick(st, dt, t) { pulse(st, t, dt, 0.3); },
    world(st, t, n) { if (n - st.t0 < 9000) tint(st, n, '#e8574a', Math.floor(n / 400) % 2 ? 0.1 : 0.02); },
    end(st) {
      const k = st.gang.filter((e) => e.here).length;
      if (k) { P.addCoin(1); banner({ kind: 'win', icon: IC.pennant, head: '대피 완료', body: `${k}명 집합 · 훈련 수당 금화 1개`, ms: 4000 }); }
    } });

  // ── 날씨 · 시간 ──
  def('rain', { cat: 'weather', w: 1.2, ms: 40000,
    start(st) {
      const room = firstRoom('yard', 'garden', 'lobby');
      const c = centerTile(room, 3);
      if (c) {
        st.c = [c[0] + 0.5, c[1] + 0.5];
        prop(st, st.c[0], st.c[1], IC.umbrella);
        const list = nearest(restMembers(), st.c, 2);
        gather(st, list, ringTiles(room, list.length, st.c, 0.9, 1.5), 'idle', st.c);
      }
      sayMany(restMembers().slice(0, 3), ['비 온다!', '우산 챙겼어?', '빨래 걷어!']);
      banner({ kind: 'weather', icon: IC.umbrella, head: '소나기', body: '갑자기 비가 쏟아진다 · 마당은 물웅덩이', ms: 5500 });
    },
    tick(st, dt) {
      weather(st, dt, 'rain', 2600);
      const Y = P.yard();
      if (Y && Math.random() < dt * 14) { const [x, y] = pickOne(Y.tiles); emit(x + rnd(0, 1), y + rnd(0, 1), 0, ['#b7cde0', '#ffffff'], { s: 2, life: 0.3, vy: rnd(-40, -20), vx: rnd(-20, 20), g: 200, w: 1 }); }
    },
    world(st, t, n) { tint(st, n, '#2a4a6a', 0.16); drawWeather(st, n, 'rain'); } });
  def('snow', { cat: 'weather', w: 1, ms: 40000,
    start(st) {
      const room = firstRoom('yard', 'garden', 'lobby');
      const c = centerTile(room, 3);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.man = prop(st, st.c[0], st.c[1], null, (a, t, n) => {
        // 눈사람을 아래부터 조금씩 쌓는다
        const f = Math.min(1, (n - st.t0) / ((st.until - st.t0) * 0.6));
        const ic = IC.snowman, rows = Math.max(2, Math.ceil(ic.height * f)), u = G().CS, ctx = G().ctx;
        ctx.save(); ctx.imageSmoothingEnabled = false;
        const x0 = Math.round(a.x - Math.floor(ic.width / 2) * u), y0 = Math.round(a.y - rows * u);
        ctx.fillStyle = 'rgba(30,15,10,.25)'; ctx.fillRect(x0 + u, Math.round(a.y) - 1, (ic.width - 2) * u, 2);
        ctx.drawImage(ic, 0, ic.height - rows, ic.width, rows, x0, y0, ic.width * u, rows * u);
        ctx.restore();
      });
      const list = nearest(restMembers(), st.c, 3);
      gather(st, list, ringTiles(room, list.length, st.c, 0.9, 1.8), 'act', st.c);
      sayMany(list, ['첫눈이다!', '눈사람 만들자', '손 시려']);
      banner({ kind: 'weather', icon: IC.snowman, head: '첫눈', body: '하얀 눈이 내린다 · 다 같이 눈사람 만들기', ms: 5500 });
    },
    tick(st, dt, t) {
      weather(st, dt, 'snow', 5200);
      if (!st.done && t - st.t0 > (st.until - st.t0) * 0.6) { st.done = true; for (const e of st.gang) { e.anim = 'cheer'; say(e.m, '완성!', 2000); } }
    },
    world(st, t, n) { tint(st, n, '#dfeaf5', 0.1); drawWeather(st, n, 'snow'); } });
  def('rainbow', { cat: 'weather', w: 1, ms: 25000, can: () => !P.isNight(),
    start(st) {
      const room = firstRoom('garden', 'yard', 'lobby');
      const ts = anyTiles(room, 1);
      if (!ts.length) return false;
      st.c = [ts[0][0] + 0.5, ts[0][1] + 0.5];
      st.pot = prop(st, st.c[0], st.c[1], IC.pot);
      const list = nearest(restMembers(), st.c, 1);
      gather(st, list, ringTiles(room, 1, st.c, 0.8, 1.6), 'act', st.c);
      st.n = Math.floor(rnd(4, 8));
      banner({ kind: 'ore', icon: IC.pot, head: '무지개가 떴다', body: `무지개 끝에 광석 단지 · 먼저 가 보자`, ms: 5500 });
    },
    tick(st, dt) {
      if (Math.random() < dt * 4) emit(st.c[0], st.c[1], 8, ['#fff3a8', '#f2c14e'], { s: 2, life: 0.8, g: 0 });
      if (!st.paid && hereList(st).length) { st.paid = true; P.addOre(st.n); pop(st.pot.x, st.pot.y - 30, `광석 +${st.n}`, '#d7dde6'); say(hereList(st)[0].m, '광석 단지다!', 2400); }
    },
    world(st, t, n) {
      const k = fadeK(st, n, 2000, 2500);
      screen((ctx, w, h, u) => {
        const p = 4 * u, cx = w * 0.5, cy = h * 0.95, R = Math.min(w, h * 1.6) * 0.5;
        ctx.globalAlpha = 0.3 * k;
        BOW.forEach((col, i) => {
          ctx.fillStyle = col;
          const r = R - i * p, steps = Math.ceil((Math.PI * r) / p);
          for (let j = 0; j <= steps; j++) {
            const a = Math.PI + (j / steps) * Math.PI;
            ctx.fillRect(Math.round((cx + Math.cos(a) * r) / p) * p, Math.round((cy + Math.sin(a) * r) / p) * p, p, p);
          }
        });
      });
    },
    end(st) { if (!st.paid) { P.addOre(st.n); pop(st.pot.x, st.pot.y - 30, `광석 +${st.n}`, '#d7dde6'); } } });
  // 정전(blackout)은 아래 '짧고 굵은 이벤트' 묶음으로 옮겼다(더 극적으로).
  def('fullmoon', { cat: 'weather', w: 0.9, night: true, ms: 40000,
    start(st) {
      const Y = P.yard();
      st.stars = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random() * 0.45, ph: Math.random() * 6 }));
      if (Y && P.monstersReady()) {
        const wolf = Object.keys(P.SPEC).find((k) => P.SPEC[k].behavior === 'pack' && P.SPEC[k].spawn !== false);
        if (wolf) { const ms = P.spawnRoamer(Y, true, wolf); if (ms[0]?.pack) setTimeout(() => P.howl(ms[0].pack), 2500); }
        else if (P.SPEC.bat) for (let i = 0; i < 3; i++) P.spawnRoamer(Y, true, 'bat');
      }
      sayMany(restMembers().slice(0, 3), ['보름달이다', '늑대 소리 들려?', '달 진짜 크다']);
      banner({ kind: 'weather', icon: IC.moon, head: '보름달 밤', body: '마당에 밤짐승들이 모여든다', ms: 5500 });
    },
    world(st, t, n) {
      const k = fadeK(st, n, 2000, 2000);
      tint(st, n, '#14204a', 0.24);
      screen((ctx, w, h, u) => {
        ctx.globalAlpha = k;
        for (const s of st.stars) { if (Math.sin(n / 400 + s.ph) < -0.6) continue; ctx.fillStyle = '#fff3a8'; ctx.fillRect(Math.round(s.x * w / u) * u, Math.round(s.y * h / u) * u, u * (s.ph > 4 ? 2 : 1), u * (s.ph > 4 ? 2 : 1)); }
        const m = IC.moon, sc = 4 * u;
        ctx.drawImage(m, Math.round(w * 0.72 / u) * u, Math.round(h * 0.18 / u) * u, m.width * sc, m.height * sc);
      });
    } });

  // ── 몬스터 ──
  def('boss', { cat: 'monsters', w: 0.8, ms: 180000, can: () => !P.waveActive() && P.monstersReady(), start: () => P.boss(),
    tick: (st, dt, t) => { if (!P.waveActive() && t - st.t0 > 1500) st.until = 0; } });
  // 밤의 습격: 밤이 될 때 play.js가 직접 부른다(무작위로는 안 뽑힌다). 시험: GUILD.play.event('nightraid')
  def('nightraid', { cat: 'monsters', w: 0, ms: 180000, can: () => false, start: () => (P.nightRaid ? P.nightRaid() : false),
    tick: (st, dt, t) => { if (!P.waveActive() && t - st.t0 > 1500) st.until = 0; } });
  def('migration', { cat: 'monsters', w: 1, ms: 22000, can: () => !!P.yard() && P.monstersReady(), start: () => P.migration() });
  def('goldSlime', { cat: 'monsters', w: 0.8, ms: 27000, can: () => !!P.yard() && !!P.SPEC.slime,
    start(st) { st.mon = P.goldSlime(); return !!st.mon; },
    tick(st, dt, t) { if (st.mon.dead && t - st.t0 > 1000) st.until = Math.min(st.until, t + 1500); } });
  def('wolfPack', { cat: 'monsters', w: 1, night: true, ms: 180000, can: () => !P.waveActive() && P.hasPack(), start: () => P.wolfPack(),
    tick: (st, dt, t) => { if (!P.waveActive() && t - st.t0 > 1500) st.until = 0; } });
  def('chest', { cat: 'monsters', w: 1, ms: 30000, can: () => !!firstRoom('lobby', 'garden'),
    start(st) {
      const room = firstRoom('lobby', 'garden');
      const ts = anyTiles(room, 6).filter(([x, y]) => P.inMap(x, y));
      if (!ts.length) return false;
      st.t = ts[0];
      st.c = [st.t[0] + 0.5, st.t[1] + 0.5];
      st.box = prop(st, st.c[0], st.c[1], IC.chest);
      st.openAt = 0;
      const list = nearest(restMembers(), st.c, 1);
      gather(st, list, ringTiles(room, 1, st.c, 0.9, 1.5), 'act', st.c);
      banner({ kind: 'office', icon: IC.chest, head: '수상한 상자', body: `${roomName(room)}에 상자가 놓였다 · 눌러서 열어 보자`, ms: 6000 });
    },
    tick(st, dt, t) {
      if (st.opened) return;
      if (Math.random() < dt * 3) emit(st.c[0], st.c[1], 10, ['#fff3a8', '#f2c14e'], { s: 2, life: 0.7, g: 0, w: 8 });
      st.box.lift = Math.floor(t / 900) % 4 === 0 ? (Math.floor(t / 90) % 2) : 0; // 가끔 들썩
      const e = hereList(st)[0];
      if (e && !st.openAt) st.openAt = t + 2500;
      if ((st.openAt && t > st.openAt) || t > st.until - 1500) openChest(st, e?.m);
    },
    tap(st, pos) {
      if (st.opened) return false;
      const u = G().CS, a = st.box;
      if (Math.abs(pos.world.x - a.x) <= 8 * u && pos.world.y <= a.y + 2 * u && pos.world.y >= a.y - 12 * u) { openChest(st, null); return true; }
      return false;
    } });
  function openChest(st, m) {
    st.opened = true;
    st.box.icon = IC.chestOpen; st.box.lift = 0;
    const [tx, ty] = st.t, now0 = now();
    const mimic = Math.random() < 0.4 && !P.waveActive() && P.monstersReady();
    if (mimic) {
      const ks = Object.keys(P.SPEC).filter((k) => P.SPEC[k].spawn !== false && !/_small$/.test(k) && P.SPEC[k].behavior !== 'pack' && P.SPEC[k].behavior !== 'explode');
      const queue = Array.from({ length: Math.floor(rnd(2, 4)) }, () => ({ kind: pickOne(ks) }));
      if (P.startWave(0, { queue, at: [tx, ty], head: '미믹이었다!', body: '상자에서 몬스터가 튀어나왔다 · 눌러서 물리치자' })) {
        if (m) say(m, '으악!', 2000);
        st.until = now0 + 2500;
        return;
      }
    }
    const coins = Math.floor(rnd(3, 6)), ore = Math.floor(rnd(1, 3));
    for (let i = 0; i < coins + ore; i++) setTimeout(() => P.addDrop(st.c[0] + rnd(-0.6, 0.6), st.c[1] + rnd(-0.6, 0.6), i < coins ? 'coin' : 'ore'), i * 110);
    confettiAt(st.box.x, st.box.y - 10 * G().CS, 14);
    if (m) say(m, '보물이다!', 2200);
    pop(st.box.x, st.box.y - 30, '보물 상자!', '#f2c14e');
    st.until = now0 + 3000;
  }

  // ── 경제 · 상점 ──
  def('oreJackpot', { cat: 'economy', w: 1, ms: 20000, can: () => hasRoom('mine'),
    start(st) {
      const c = centerTile('mine', 1.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0], st.c[1], IC.geode);
      const n = Math.floor(rnd(8, 15));
      P.addOre(n);
      pop(...toS(st.c[0], st.c[1] - 1), `광석 +${n}`, '#d7dde6');
      const list = nearest(restMembers(), st.c, 2);
      gather(st, list, ringTiles('mine', list.length, st.c, 0.9, 2), 'cheer', st.c);
      sayMany(allMembers().filter((m) => m.status === 'rest').slice(0, 3), ['광석 대박!', '노다지다!', '부자 됐다']);
      banner({ kind: 'ore', icon: IC.geode, head: '광석 대박!', body: `광산에서 큰 정동을 찾았다 · 광석 ${n}개`, ms: 6000 });
    },
    tick(st, dt) {
      for (const s of W().spots || []) if (s.act === 'mine' && Math.random() < dt * 3) emit(s.gx, s.gy, rnd(4, 26), ['#fff3a8', '#f2c14e'], { s: 2, life: 0.9, g: 0, vy: -8, w: 14 });
      if (Math.random() < dt * 4) emit(st.c[0], st.c[1], 6, ['#4aa3d9', '#d7dde6'], { s: 2, life: 0.8, g: 0, w: 6 });
    } });
  def('flashSale', { cat: 'economy', w: 1, ms: 25000, can: () => hasRoom('lobby'),
    start(st) {
      const c = centerTile('lobby', 2);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      prop(st, st.c[0], st.c[1], IC.stall);
      const list = nearest(restMembers(), st.c, 2);
      gather(st, list, ringTiles('lobby', list.length, st.c, 1, 2), 'idle', st.c);
      const T = { ore: 3, coin: 2 };
      banner({
        kind: 'shop', icon: IC.stall, iconScale: 2, head: '반짝 세일', body: `25초 동안만 광석 ${T.ore}개 → 금화 ${T.coin}개`, ms: 25000,
        button: { label: `광석 ${T.ore} → 금화 ${T.coin}`, enabled: () => P.bank.ore >= T.ore, run: () => {
          if (P.bank.ore < T.ore) return;
          P.addOre(-T.ore); P.addCoin(T.coin); P.sfx('coin');
          pop(...toS(st.c[0], st.c[1] - 1), `금화 +${T.coin}`, '#f2c14e');
        } }
      });
    },
    tick(st, dt, t) { pulse(st, t, dt, 0.3); chatter(st, dt, 0.3, ['싸다 싸!', '이 가격 실화?', '하나 더!']); } });
  def('tax', { cat: 'economy', w: 0.7, ms: 15000, can: () => hasRoom('lobby'),
    start(st) {
      const c = centerTile('lobby', 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.box = prop(st, st.c[0], st.c[1], IC.taxbox);
      const n = P.bank.coin > 0 ? Math.max(1, Math.floor(P.bank.coin * 0.1)) : 0;
      st.n = n;
      if (n) { P.addCoin(-n); pop(st.box.x, st.box.y - 30, `세금 금화 -${n}`, '#e8574a'); }
      sayMany(allMembers().filter((m) => m.status === 'rest').slice(0, 3), n ? ['세금이라니…', '내 금화…', '꼬박꼬박 내야지'] : ['낼 금화가 없네', '다행이다']);
      banner({ kind: 'office', icon: IC.taxbox, head: '세금 고지서', body: n ? `금고의 10% · 금화 ${n}개를 냈다` : '금고가 비어 이번엔 면제', ms: 5500 });
    },
    tick(st, dt) { if (st.n && Math.random() < dt * 4) { const g = G(); g.spawn({ x: st.box.x + rnd(-4, 4), y: st.box.y - 26 * g.CS, vx: 0, vy: 40, g: 120, life: 0.4, max: 0.4, c: '#f2c14e', s: 3 }); } } });
  def('lottery', { cat: 'economy', w: 1, ms: 16000, can: () => allMembers().length >= 2,
    start(st) {
      st.who = allMembers().sort(() => Math.random() - 0.5).slice(0, 3);
      for (const m of st.who) head(st, m, IC.ticket);
      sayMany(st.who.filter((m) => m.status === 'rest'), ['제발 당첨!', '이번엔 된다', '두근두근']);
      banner({ kind: 'shop', icon: IC.ticket, head: '복권 추첨', body: `${st.who.length}명이 복권을 샀다 · 곧 발표`, ms: 5000 });
    },
    tick(st, dt, t) {
      if (st.drawn || t - st.t0 < 8000) return;
      st.drawn = true;
      const live = st.who.filter((m) => G().members.has(m.id));
      if (!live.length) return;
      const win = pickOne(live), prize = P.weighted([1, 3, 10], (v) => (v === 1 ? 5 : v === 3 ? 3 : 1));
      for (const m of live) { if (m === win) continue; st.heads.delete(m.id); say(m, '꽝…', 2200); }
      head(st, win, IC.trophy);
      P.addCoin(prize);
      popM(win, `금화 +${prize}`, '#f2c14e');
      confettiM(win, 24);
      if (win.status === 'rest') say(win, prize >= 10 ? '대박!!' : '당첨이다!', 2600);
      banner({ kind: 'win', icon: IC.ticket, head: '복권 당첨!', body: `${nameOf(win)} · 금화 ${prize}개`, ms: 5000 });
    } });
  def('coinRain', { cat: 'economy', w: 0.8, ms: 18000,
    start(st) {
      st.room = firstRoom('yard', 'lobby', 'garden');
      st.left = Math.floor(rnd(8, 13));
      st.next = now() + 1500;
      sayMany(restMembers().slice(0, 3), ['돈이 하늘에서!', '금화 비다!', '주워!']);
      banner({ kind: 'ore', icon: P.ICON.coin, iconScale: 4, head: '금화 비', body: '하늘에서 금화가 쏟아진다', ms: 5000 });
    },
    tick(st, dt, t) {
      weather(st, dt, 'coin', 26000);
      if (st.left > 0 && t > st.next && st.room) {
        st.next = t + rnd(500, 1100);
        const tl = pickOne(tilesOf(st.room));
        if (tl) { P.addDrop(tl[0] + 0.5, tl[1] + 0.5, 'coin'); st.left--; }
      }
    },
    world(st, t, n) { drawWeather(st, n, 'coin'); } });

  // ── 펫 ──
  const petRoom = (p) => W().roomOf(p.gx, p.gy)?.id || firstRoom('garden', 'lobby');
  def('petSports', { cat: 'pets', w: 1, ms: 30000, can: () => pets().length > 0 && !!G().pets?.dropItem,
    start(st) {
      const p = pickOne(pets());
      st.room = petRoom(p);
      st.c = [p.gx, p.gy];
      const tf = ringTiles(st.room, 1, st.c, 1.5, 3.5);
      if (tf[0]) prop(st, tf[0][0] + 0.5, tf[0][1] + 0.5, IC.pennant);
      const list = nearest(restMembers(), st.c, 3);
      gather(st, list, ringTiles(st.room, list.length, st.c, 2, 4), 'idle', st.c);
      st.balls = 0; st.next = now() + 500;
      sayMany(list, ['달려라!', '가자 가자!', '공 던진다!']);
      banner({ kind: 'pet', icon: IC.pennant, head: '펫 운동회', body: `${roomName(st.room)}에서 공 쫓기 시합`, ms: 5500 });
    },
    tick(st, dt, t) {
      pulse(st, t, dt, 0.9);
      if (st.balls < 4 && t > st.next) {
        st.next = t + rnd(5000, 7000); st.balls++;
        const tl = ringTiles(st.room, 1, st.c, 1, 3)[0];
        if (tl) try { G().pets.dropItem('ball', tl[0] + 0.5, tl[1] + 0.5); } catch {}
      }
    } });
  def('petBirthday', { cat: 'pets', w: 1, ms: 28000, can: () => pets().length > 0,
    start(st) {
      const p = pickOne(pets());
      st.p = p;
      st.room = petRoom(p);
      st.c = [p.gx, p.gy];
      const list = nearest(restMembers(), st.c, 4);
      gather(st, list, ringTiles(st.room, list.length, st.c, 1, 2.6), 'idle', st.c);
      const drop = (k, ms) => setTimeout(() => { try { G().pets?.dropItem?.(k, st.p.gx + rnd(-0.5, 0.5), st.p.gy + rnd(-0.5, 0.5)); } catch {} }, ms);
      drop('gift', 800); drop('star', 5000);
      sayMany(list, [`${p.name || '우리 펫'} 생일 축하해!`, '케이크는 못 먹지만…', '선물이야!']);
      banner({ kind: 'bday', icon: IC.gift, head: `${p.name || '펫'} 생일`, body: '고깔모자 쓰고 선물 받는 날', ms: 5500 });
    },
    tick(st, dt, t) {
      pulse(st, t, dt, 1.1);
      if (Math.random() < dt * 0.7) { const [x, y] = toS(st.p.gx, st.p.gy); confettiAt(x, y - 16 * G().CS, 10); }
    },
    world(st, t, n) {
      const p = st.p;
      if (!Number.isFinite(p.x)) return;
      const u = G().CS, hgt = { hamster: 7, robovac: 6, tabby: 12, tux: 12 }[p.kind] ?? 14;
      blitIcon(P.ICON.hat, Math.round(p.x) + u, Math.round(p.y) - hgt * u, u, 1, false);
    } });
  def('snackThief', { cat: 'pets', w: 1, ms: 25000, can: () => pets().some((p) => /tabby|tux|cat/.test(p.kind)) && !!firstRoom('cafeteria', 'lobby'),
    start(st) {
      const cat = pickOne(pets().filter((p) => /tabby|tux|cat/.test(p.kind)));
      const room = firstRoom('cafeteria', 'lobby');
      const c = centerTile(room, 1.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.plate = prop(st, st.c[0], st.c[1], IC.plate);
      st.cat = cat;
      setTimeout(() => { try { G().pets?.dropItem?.('fish', st.c[0] + 0.6, st.c[1] + 0.2); } catch {} }, 1500);
      banner({ kind: 'pet', icon: IC.plate, head: '간식 도둑 고양이', body: `${cat.name || '고양이'}이(가) ${roomName(room)} 생선을 노린다`, ms: 5500 });
    },
    tick(st, dt, t) {
      if (!st.gone && (Math.hypot(st.cat.gx - st.c[0], st.cat.gy - st.c[1]) < 1.2 || t - st.t0 > (st.until - st.t0) * 0.6)) {
        st.gone = true;
        st.plate.icon = IC.plateEmpty;
        pop(st.plate.x, st.plate.y - 24, '생선이 사라졌다', '#e8574a');
        sayMany(allMembers().filter((m) => m.status === 'rest').slice(0, 3), ['내 생선!', '범인은 고양이다', '귀여우니까 봐준다']);
      }
    } });

  // ── 길드원 ──
  def('race', { cat: 'members', w: 1, ms: 32000, minMs: 24000, can: () => restMembers().length >= 2 && !!firstRoom('yard', 'lobby'),
    start(st) {
      const room = firstRoom('yard', 'lobby'), ts = tilesOf(room);
      if (ts.length < 8) return false;
      // 서로 먼 두 칸: 출발선 · 결승선(길로 이어진 곳)
      let best = null;
      for (let i = 0; i < 24; i++) {
        const a = pickOne(ts), b = pickOne(ts), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d < 4 || d > 12 || (best && d <= best.d)) continue;
        if (W().findPath(a[0], a[1], b[0], b[1])) best = { a, b, d };
      }
      if (!best) return false;
      st.room = room; st.A = [best.a[0] + 0.5, best.a[1] + 0.5]; st.B = [best.b[0] + 0.5, best.b[1] + 0.5];
      prop(st, st.B[0], st.B[1], IC.pennant);
      const list = nearest(restMembers(), st.A, 4);
      if (gather(st, list, ringTiles(room, list.length, st.A, 0, 1.6), 'idle', st.B) < 2) return false;
      st.phase = 'line'; st.lineAt = now();
      sayMany(list, ['내가 1등!', '준비됐어', '봐주기 없기']);
      banner({ kind: 'win', icon: IC.pennant, head: '달리기 시합', body: `${roomName(room)} 끝에서 끝까지 · 1등은 금화 1개`, ms: 5500 });
    },
    tick(st, dt, t) {
      if (st.phase === 'line') {
        if (hereList(st).length >= Math.min(st.gang.length, 2) && (hereList(st).length === st.gang.length || t - st.lineAt > 9000)) { st.phase = 'count'; st.cnt = t; }
        else if (t - st.lineAt > 14000) st.until = 0;
      } else if (st.phase === 'count') {
        const k = Math.floor((t - st.cnt) / 800);
        if (k !== st.k) { st.k = k; pop(...toS(st.A[0], st.A[1] - 1.5), ['3', '2', '1', '출발!'][Math.min(3, k)], k >= 3 ? '#f2c14e' : '#ffffff'); }
        if (k >= 3) {
          st.phase = 'run';
          const fin = ringTiles(st.room, st.gang.length, st.B, 0, 1.8);
          st.gang.slice().forEach((e, i) => { if (fin[i]) sendSpot(st, e.m, placeSpot(st, e.m, fin[i][0], fin[i][1], st.A, '_f'), 'cheer', e); });
          st.until = Math.max(st.until, t + 15000);
        }
      } else if (st.phase === 'run' && !st.win) {
        const e = hereList(st)[0];
        if (e) {
          st.win = e.m;
          st.heads.set(e.m.id, { icon: IC.trophy, until: 0, ph: 0 });
          confettiM(e.m, 22);
          P.addCoin(1);
          popM(e.m, '1등!', '#f2c14e');
          banner({ kind: 'win', icon: IC.trophy, head: `${nameOf(e.m)} 1등!`, body: '달리기 시합 우승 · 금화 1개', ms: 4500 });
          st.until = Math.min(st.until, t + 6000);
        }
      }
    } });
  def('groupPhoto', { cat: 'members', w: 1, ms: 24000, can: () => restMembers().length >= 3 && hasRoom('lobby'),
    start(st) {
      const c = centerTile('lobby', 0.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      // 사진기는 아래(앞)쪽, 길드원은 사진기 뒤로 두 줄
      st.cam = prop(st, st.c[0] + 1, st.c[1] + 1, IC.camera);
      const list = nearest(restMembers(), st.c, 8);
      const tiles = ringTiles('lobby', list.length, [st.c[0] - 0.8, st.c[1] - 0.8], 0, 2.4);
      if (gather(st, list, tiles, 'idle', [st.c[0] + 1, st.c[1] + 1]) < 3) return false;
      sayMany(list, ['다 모여!', '나 어디 서?', '키 큰 사람 뒤로']);
      banner({ kind: 'bday', icon: IC.camera, head: '단체 사진', body: '로비에 모여 다 같이 찰칵', ms: 5000 });
    },
    tick(st, dt, t) {
      const ready = hereList(st).length;
      if (!st.cnt && (ready >= Math.max(3, st.gang.length - 1) || t - st.t0 > 11000) && ready >= 2) st.cnt = t;
      if (st.cnt && !st.shot) {
        const k = Math.floor((t - st.cnt) / 800);
        if (k !== st.k && k < 3) { st.k = k; pop(st.cam.x, st.cam.y - 26, String(3 - k), '#ffffff'); }
        if (k >= 3) {
          st.shot = t;
          for (const e of st.gang) e.anim = 'cheer';
          banner({ kind: 'bday', icon: IC.camera, head: '찰칵!', body: `${ready}명이 함께 찍었다`, ms: 4000 });
          st.until = Math.min(st.until, t + 5000);
        }
      }
    },
    world(st, t, n) { if (st.shot && n - st.shot < 400) screen((ctx, w, h) => { ctx.globalAlpha = 0.85 * (1 - (n - st.shot) / 400); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }); } });
  def('karaoke', { cat: 'members', w: 1, ms: 30000, can: () => restMembers().length >= 2,
    start(st) {
      const room = firstRoom('arcade', 'lobby', 'cafeteria');
      const c = centerTile(room, 1);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.room = room;
      prop(st, st.c[0], st.c[1], IC.mic);
      const list = nearest(restMembers(), st.c, 5);
      const singer = list.shift();
      const ts = ringTiles(room, 1, st.c, 0.9, 1.3);
      if (!singer || !ts.length) return false;
      st.singer = sendSpot(st, singer, placeSpot(st, singer, ts[0][0], ts[0][1], [st.c[0], st.c[1] + 3]), 'cheer');
      gather(st, list, ringTiles(room, list.length, st.c, 2, 3.4, ts), 'idle', st.c);
      st.notes = [];
      say(singer, '한 곡 뽑겠습니다', 2600);
      banner({ kind: 'bday', icon: IC.mic, head: '노래방 타임', body: `${nameOf(singer)}의 무대 · ${roomName(room)}`, ms: 5500 });
    },
    tick(st, dt, t) {
      pulse(st, t, dt, 1);
      const s = st.singer?.m;
      if (s && st.singer.here && Math.random() < dt * 2.5) st.notes.push({ x: s.x + rnd(-6, 6), y: G().headTop(s) - 4, t0: t, vx: rnd(-14, 14) });
      st.notes = st.notes.filter((o) => t - o.t0 < 1600);
      if (s && st.singer.here && Math.random() < dt * 0.3) say(s, pickOne(['라라라~', '이 노래 알아?', '다 같이!']), 2000);
    },
    world(st, t, n) {
      const g = G(), ctx = g.ctx, u = g.CS;
      // 바닥 조명(빨 · 노 · 초 · 파) 빙글빙글
      ctx.save(); ctx.imageSmoothingEnabled = false;
      const k = fadeK(st, n, 800, 800);
      for (let i = 0; i < 4; i++) {
        const a = n / 900 + i * (Math.PI / 2), [x, y] = toS(st.c[0] + Math.cos(a) * 1.6, st.c[1] + Math.sin(a) * 1.6);
        ctx.globalAlpha = 0.22 * k; ctx.fillStyle = BOW[[0, 2, 3, 4][i]];
        ctx.fillRect(Math.round(x) - 8 * u, Math.round(y) - 2 * u, 16 * u, 4 * u); ctx.fillRect(Math.round(x) - 5 * u, Math.round(y) - 4 * u, 10 * u, 8 * u);
      }
      ctx.globalAlpha = 1;
      for (const o of st.notes) { const age = (n - o.t0) / 1000; ctx.globalAlpha = Math.max(0, 1 - age / 1.6); ctx.drawImage(IC.note, Math.round(o.x + o.vx * age), Math.round(o.y - age * 26), IC.note.width * u, IC.note.height * u); }
      ctx.restore();
    } });
  def('nap', { cat: 'members', w: 1, ms: 30000, can: () => restMembers().length >= 2,
    start(st) {
      const room = firstRoom('nap', 'lobby');
      const list = restMembers().slice(0, 5);
      const g = G();
      // 낮잠방의 빈 자리(침대 등)부터, 모자라면 빈 바닥
      const free = (W().spots || []).filter((s) => s.room === room && !g.reserved.has(s.id) && s.kind !== 'exit');
      const c = centerTile(room, 1) || [0, 0];
      list.forEach((m, i) => {
        const s = free[i];
        if (s) sendSpot(st, m, s, 'sleep');
        else { const t = ringTiles(room, 1, [c[0] + 0.5, c[1] + 0.5], 0, 3.5)[0]; if (t) sendSpot(st, m, placeSpot(st, m, t[0], t[1]), 'sleep'); }
      });
      if (!st.gang.length) return false;
      st.z = [];
      banner({ kind: 'weather', icon: IC.zz, head: '낮잠 시간', body: `${roomName(room)}에서 다 같이 15분만…`, ms: 5000 });
    },
    tick(st, dt, t) {
      for (const e of hereList(st)) if (Math.random() < dt * 0.7) st.z.push({ m: e.m, t0: t, ox: rnd(-2, 4) });
      st.z = st.z.filter((o) => t - o.t0 < 2200);
    },
    world(st, t, n) {
      const g = G(), ctx = g.ctx, u = g.CS;
      ctx.save(); ctx.imageSmoothingEnabled = false;
      for (const o of st.z) {
        if (!g.members.has(o.m.id)) continue;
        const age = (n - o.t0) / 1000;
        ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
        ctx.drawImage(IC.zz, Math.round(o.m.x + (o.ox + age * 6) * u), Math.round(g.headTop(o.m) - (4 + age * 10) * u), IC.zz.width * u, IC.zz.height * u);
      }
      ctx.restore();
    },
    end(st) { for (const e of st.gang) if (e.m.status === 'rest') say(e.m, pickOne(['잘 잤다', '개운하다', '벌써?']), 2200); } });

  // ════════ 짧고 굵은 이벤트: 5~10초 · 한 장면 · 시작과 끝이 또렷하게 ════════
  // 그림은 모두 손으로 찍은 도트(정수 배율, 보간 끔). 이모지 · 보라 없음.
  const PAL2 = { ...PAL, t: '#3f8f7a', f: '#e9b98c', h: '#9fd6ff', m: '#c9c1b0' };
  const pc2 = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return P.pixCanvas(rows.map((r) => r.padEnd(w, '.')), PAL2); };
  const swap = (rows, map) => rows.map((r) => [...r].map((ch) => map[ch] || ch).join(''));
  // 비둘기(오른쪽 보기) · 땅: 서기 / 쪼기 · 하늘: 날갯짓 3장
  const PG = {
    stand: ['................', '..........kkk...', '.........kSSSk..', '.........kSkSkcc', '.........kSSSk..', '.........kttk...', '..kk....kttSk...', '.kSSk..kttSSk...', 'kSSSSkkSSSSSSk..', 'kddSSSSdSdSSSk..', '.kddSSSdSdSSk...', '..kkddddSSSk....', '....kkkkkkk.....', '.....o...o......'],
    peck: ['................', '................', '................', '................', '................', '..kk............', '.kSSk...........', 'kSSSSkkkkkkk....', 'kddSSSSSSSSSkk..', 'kddSSSdSdSSttSk.', '.kddSSdSdSStkSkk', '..kkddddSSSkSSkc', '....kkkkkkk.kk..', '.....o...o......'],
    f1: ['k..............k', 'Sk............kS', '.Sk..........kS.', '..Sk........kS..', '...Sk..kk..kS...', '....SkkSSkkS....', '.....kSSSSk.....', '......kSSk......', '......kddk......', '.......kk.......'],
    f2: ['................', '................', '................', '................', '.......kk.......', 'kkkkkkkSSkkkkkkk', '.SSSSSSSSSSSSSS.', '..ddkk.SS.kkdd..', '......kddk......', '.......kk.......'],
    f3: ['................', '................', '................', '................', '.......kk.......', '......kSSk......', '....kkSSSSkk....', '..kkSSkddkSSkk..', '.kSSk.kddk.kSSk.', 'kSk....kk....kSk']
  };
  const pigeonSet = (map) => Object.fromEntries(Object.entries(PG).map(([k, r]) => [k, pc2(map ? swap(r, map) : r)]));
  const PIGEON = [pigeonSet(null), pigeonSet(null), pigeonSet({ S: 's', d: 'S' })]; // 회색 둘 · 흰색 하나 비율
  const BFLY = { open: ['kk...kk', 'kyk.kyk', 'kyykyyk', '.kykyk.', 'kyk.kyk', '.k...k.'], shut: ['..k.k..', '..kyk..', '..kyk..', '...k...', '..kyk..', '...k...'] };
  const BUTTER = ['y', 'w', 'o', 'b'].map((c) => ({ open: pc2(swap(BFLY.open, { y: c })), shut: pc2(swap(BFLY.shut, { y: c })) }));
  const MOUSE = [
    pc2(['.......kk..', '..kkkkkSSk.', 'kkSSSSSSkSr', '..kSSSSSSk.', '...k.k.k.k.']),
    pc2(['.......kk..', '..kkkkkSSk.', 'kkSSSSSSkSr', '..kSSSSSSk.', '..k.k.k.k..'])
  ];
  const INSP_TOP = ['....kkkkk.....', '...kNNNNNk....', '...kNNNNNk....', '..kkkkkkkkk...', '...kfffffk....', '...kfkfkfk....', '...kfffffk....', '...kfNNNfk....', '....kkkkk.....', '...kdwrwdk....', '..kddwrwddkkk.', '.kdddwrwddkcck', '.kddddrdddkcck', '.kddddddddkcck', '.kfkddddddkfkk', '..kkdddddkk...', '...kdddddk....', '...kdddddk....'];
  const INSP = [
    pc2([...INSP_TOP, '...kdkkkdk....', '...kdk.kdk....', '...kdk.kdk....', '..kkkk.kkkk...']),
    pc2([...INSP_TOP, '...kdkkdk.....', '..kdk..kdk...', '.kkkk..kdk...', '.......kkkk..'])
  ];
  const IC2 = {
    bang: pc2(['kkk', 'kyk', 'kyk', 'kyk', 'kkk', 'kyk', 'kkk']),
    sweat: pc2(['..k..', '.khk.', 'khhhk', 'khwhk', '.kkk.']),
    nosig: pc2(['rr...rr...', '.rr.rr....', '..rrr...kk', '.rr.rr.kwk', 'rr...rrkwk', '....kk.kwk', '....kw.kwk', '.kk.kw.kwk', '.kw.kw.kwk', 'kkkkkkkkkk']),
    router: pc2(['.k......k.', '.k......k.', '.k......k.', 'kkkkkkkkkk', 'kddddddddk', 'kd......dk', 'kkkkkkkkkk']),
    valve: pc2(['..kkkk..', '..krrk..', '...kk...', 'kkkkkkkk', 'kSSSSSSk', 'kssssssk', 'kkkkkkkk']),
    drop: pc2(['...k...', '..khk..', '.khhhk.', 'khhwhhk', 'khhhhhk', '.khhhk.', '..kkk..']),
    hole: pc2(['..kkkk..', '.knnnnk.', 'knkkkknk', 'knkkkknk', 'kkkkkkkk']),
    clip: pc2(['..kkk...', 'kkkSkkk.', 'kccccck.', 'kckkkck.', 'kccccck.', 'kckkkck.', 'kccccck.', 'kkkkkkk.']),
    quake: pc2(['kkkkkkkkk', 'knnnnnnnk', 'knnkknnnk', 'knnnknnnk', 'knnnkknnk', 'knnnnknnk', 'kkkkkkkkk']),
    star: pc2(['.......kk', '......kYk', '.....kYk.', '....kYk..', 'kk.kYk...', 'kYkYk....', '.kYk.....', 'kYkYk....', 'kk.kk....']),
    rocket: pc2(['..k..', '.krk.', '.krk.', '.kwk.', '.krk.', 'kkrkk', '..o..', '..y..']),
    ship: pc2(['........kkkkkkkkkkkkkk........', '.....kkkccccccccccccccckkk..kk', '...kkccccoccccoccccocccccckkck', '..kcccccoccccoccccocccccccccck', '.kccccccoccccoccccoccccccccckk', '..kcccccoccccoccccocccccccccck', '...kkcccoccccoccccocccccckkkck', '.....kkkkkkkkkkkkkkkkkkkk..kk.', '...........kNnnnnNk...........', '...........knwnwnnk...........', '............kkkkkk............'])
  };

  // 성격 · 방 담당자(없을 수도 있다) · 제자리 반응 동작
  const traitOf = (m) => { try { return G().traits?.of?.(m)?.id || null; } catch { return null; } };
  const staffSay = (room, text) => { try { G().staff?.say?.(room, text); } catch {} };
  const staffReact = (room) => { try { G().staff?.react?.(room); } catch {} };
  const roomAt = (m) => W().roomOf(m.gx, m.gy)?.id || null;
  const calm = () => !P.waveActive();
  // 제자리에 서 있고 다른 모듈이 동작을 잡고 있지 않은 길드원만 건드린다
  const still = (m) => !m.leaving && !m.held && m.fade >= 1 && !P.isDefender(m.id) && m.atSpot && !m.path?.length && (!m.forceAnim || cur?.forced.get(m.id));
  function force(st, m, anim) {
    if (!m) return;
    let r = st.forced.get(m.id);
    if (!r) { r = { m, flip: m.flip, anim: null, next: 0 }; st.forced.set(m.id, r); }
    if (r.anim && m.forceAnim === r.anim && !anim) delete m.forceAnim;
    r.anim = anim || null;
    if (anim) m.forceAnim = anim;
  }
  function unforce(st, m) {
    const r = st.forced.get(m.id);
    if (!r) return;
    if (r.anim && m.forceAnim === r.anim) delete m.forceAnim;
    if (m.atSpot) m.flip = r.flip;
    st.forced.delete(m.id);
  }
  function unforceAll(st) { for (const r of [...(st.forced?.values() || [])]) unforce(st, r.m); }
  const sayList = (list, lines, ms = 2400) => list.forEach((m, i) => say(m, pickOne(lines), ms, 150 + i * 380 + Math.random() * 300));
  // 화면 위쪽 끝(월드 y) · 보이는 범위
  const view = () => { const g = G(), w = g.cv.width / g.dpr, h = g.cv.height / g.dpr, a = g.toWorld(0, 0), b = g.toWorld(w, h); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; };
  // 월드 좌표에 도트 그림(보간 끔 · 정수 배율)
  function blit(ic, X, Y, u, alpha = 1, flip = false) {
    const ctx = G().ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    const x0 = Math.round(X - Math.floor(ic.width / 2) * u), y0 = Math.round(Y - ic.height * u);
    if (flip) { ctx.translate(x0 * 2 + ic.width * u, 0); ctx.scale(-1, 1); }
    ctx.drawImage(ic, x0, y0, ic.width * u, ic.height * u);
    ctx.restore();
  }
  // 바닥 물웅덩이 · 그림자: 2:1 납작한 계단 타원
  function flatBlob(ctx, X, Y, rx, u, col) {
    const ry = Math.max(1, Math.round(rx / 2));
    ctx.fillStyle = col;
    for (let j = -ry; j <= ry; j++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2))); if (hw > 0) ctx.fillRect(Math.round(X) - hw * u, Math.round(Y) + j * u, 2 * hw * u, u); }
  }
  // 정문 바깥 칸(비둘기 · 불꽃놀이 자리)
  function frontYard(minD, maxD, n) {
    const gd = W().gateDoor, o = gd?.from || gd?.out;
    if (!o || !hasRoom('yard')) return [];
    const busy = busyTiles();
    return tilesOf('yard').filter(([x, y]) => !busy.has(x + ',' + y) && W().walkable(x, y)).map((t) => ({ t, d: Math.hypot(t[0] - o[0], t[1] - o[1]) }))
      .filter((q) => q.d >= minD && q.d <= maxD).sort(() => Math.random() - 0.5).slice(0, n).map((q) => q.t);
  }

  // ── 비둘기 떼: 하늘에서 내려와 쪼다가, 누가 다가오면(또는 끝나면) 푸드덕 ──
  def('pigeons', { cat: 'weather', w: 1.6, ms: 10000, can: () => calm() && !P.isNight() && (hasRoom('yard') || hasRoom('garden')),
    start(st) {
      let ts = Math.random() < 0.7 ? frontYard(1.2, 4.6, 10) : [];
      let room = 'yard';
      if (ts.length < 4) { room = firstRoom('garden', 'lobby'); ts = anyTiles(room, 10); }
      if (ts.length < 3) return false;
      st.room = room;
      const g = G(), u = g.CS, top = view().y0, side = Math.random() < 0.5 ? -1 : 1, n = Math.floor(rnd(8, 16));
      st.birds = Array.from({ length: n }, (_, i) => {
        const [tx, ty] = ts[i % ts.length], gx = tx + 0.5 + rnd(-0.35, 0.35), gy = ty + 0.5 + rnd(-0.35, 0.35), [x, y] = toS(gx, gy);
        const H = Math.max(160, y - top + 40 + rnd(0, 80));
        return { gx, gy, x, y, tx: x, sx: x + side * rnd(140, 320), H, h: H, t0: st.t0 + i * rnd(60, 140), dur: rnd(1700, 2400), state: 'in', flip: side > 0, next: 0, peck: 0, vx: 0, vh: 0, set: pickOne(PIGEON), ph: Math.random() * 4 };
      });
      st.focus = () => { const b = st.birds.filter((q) => q.state !== 'gone'); return b.length ? [b.reduce((a, q) => a + q.gx, 0) / b.length, b.reduce((a, q) => a + q.gy, 0) / b.length] : null; };
      st.c = [ts[0][0] + 0.5, ts[0][1] + 0.5];
      void u;
      banner({ kind: 'weather', icon: PIGEON[0].f1, iconScale: 3, head: '비둘기 떼', body: `${n}마리가 ${roomName(room)}에 내려앉는다`, ms: 8000 });
    },
    tick(st, dt, t) {
      const g = G(), top = view().y0;
      const scatter = (b, awayX) => {
        if (b.state === 'out' || b.state === 'gone') return;
        b.state = 'out'; b.vx = (awayX ?? (Math.random() < 0.5 ? -1 : 1)) * rnd(110, 190); b.vh = rnd(150, 230); b.flip = b.vx > 0;
        if (Math.random() < 0.5) g.spawn({ x: b.x, y: b.y - 6 * g.CS, vx: rnd(-30, 30), vy: rnd(-40, -10), g: 60, life: 0.9, max: 0.9, c: pickOne(['#d7dde6', '#8d96a6']), s: 2 });
      };
      for (const b of st.birds) {
        if (b.state === 'in') {
          const f = Math.max(0, Math.min(1, (t - b.t0) / b.dur)), e = 1 - (1 - f) * (1 - f);
          b.x = b.sx + (b.tx - b.sx) * e; b.h = b.H * (1 - e);
          if (f >= 1) { b.state = 'ground'; b.h = 0; b.next = t + rnd(200, 700); }
        } else if (b.state === 'ground') {
          if (t > b.next) {
            const r = Math.random();
            if (r < 0.5) b.peck = t + 280;
            else if (r < 0.8) { const dx = rnd(-7, 7); b.x += dx; b.flip = dx > 0; }
            else b.flip = !b.flip;
            b.next = t + rnd(320, 1000);
          }
        } else if (b.state === 'out') {
          b.x += b.vx * dt; b.h += b.vh * dt; b.vh += 160 * dt;
          if (b.y - b.h < top - 60) b.state = 'gone';
        }
      }
      // 길드원이 다가오면 그 근처 무리가 함께 날아오른다
      const landed = st.birds.filter((b) => b.state === 'ground');
      if (landed.length) {
        for (const m of g.members.values()) {
          if (m.fade < 1 || (m.atSpot && !m.path?.length)) continue; // 서 있는 사람 옆에는 내려앉아도 된다 · 걸어오면 날아간다
          const hit = landed.find((b) => Math.hypot(b.gx - m.gx, b.gy - m.gy) < 1.1);
          if (!hit) continue;
          for (const b of landed) if (Math.hypot(b.gx - hit.gx, b.gy - hit.gy) < 1.8) scatter(b, b.x < m.x ? -1 : 1);
          if (!st.spooked) { st.spooked = true; say(m, pickOne(['앗 미안!', '푸드덕!', '놀랐어?']), 2000); }
          break;
        }
      }
      // 착지하면 한마디 · 조금 뒤 한 명이 슬쩍 다가간다 · 끝나기 전엔 전부 날아간다
      if (!st.landed && landed.length >= st.birds.length * 0.6) {
        st.landed = true;
        const c = st.focus() || st.c;
        sayList(nearest(restMembers(), c, 3), ['비둘기다!', '구구구~', '빵 부스러기 줄까', '어디서 왔지?', '엄청 많다']);
        if (st.room === 'garden') staffSay('garden', '씨앗 먹으면 안 돼~');
        st.walkAt = t + 1800;
      }
      if (st.walkAt && t > st.walkAt && !st.walker) {
        st.walker = true;
        const c = st.focus();
        const m = c && nearest(restMembers(), c, 1)[0];
        if (m && Math.hypot(m.gx - c[0], m.gy - c[1]) < 12) {
          const tl = ringTiles(W().roomOf(c[0], c[1])?.id || st.room, 1, c, 0, 1.2)[0];
          if (tl) { sendSpot(st, m, placeSpot(st, m, tl[0], tl[1], c), 'idle'); say(m, '구구~ 이리 와', 2000); }
        }
      }
      if (t > st.until - 2600) for (const b of st.birds) if (b.state === 'ground' || b.state === 'in') scatter(b);
      if (st.birds.every((b) => b.state === 'gone') && t - st.t0 > 3000) st.until = Math.min(st.until, t + 300);
    },
    world(st, t, n) {
      const g = G(), ctx = g.ctx, u = g.CS;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const flap = ['f1', 'f2', 'f3', 'f2'];
      for (const b of st.birds) {
        if (b.state === 'gone' || n < b.t0) continue;
        // 그림자(높을수록 작고 옅게)
        const k = Math.max(0, 1 - b.h / 260);
        if (k > 0) { ctx.globalAlpha = 0.25 * k + 0.05; ctx.fillStyle = '#1e0f0a'; const sw = Math.max(2, Math.round(5 + 4 * k)); ctx.fillRect(Math.round(b.x) - sw * u / 2, Math.round(b.y) - u, sw * u, u); }
        ctx.globalAlpha = 1;
        let ic;
        if (b.state === 'ground') ic = n < b.peck ? b.set.peck : b.set.stand;
        else if (b.state === 'in' && b.h < 24) ic = b.set.f1; // 내려앉기 직전 날개 펴고 브레이크
        else ic = b.set[flap[Math.floor(n / 85 + b.ph) % 4]];
        const x0 = Math.round(b.x - Math.floor(ic.width / 2) * u), y0 = Math.round(b.y - b.h - ic.height * u);
        if (b.flip) { ctx.save(); ctx.translate(x0 * 2 + ic.width * u, 0); ctx.scale(-1, 1); ctx.drawImage(ic, x0, y0, ic.width * u, ic.height * u); ctx.restore(); }
        else ctx.drawImage(ic, x0, y0, ic.width * u, ic.height * u);
      }
      ctx.restore();
    } });

  // ── 정전: 화면이 꺼지고, 다들 멈춰 두리번, 손전등 몇 개, 불이 깜빡이며 돌아온다 ──
  def('blackout', { cat: 'weather', w: 1.1, ms: 9000, can: calm,
    start(st) {
      st.focus = null;
      const g = G();
      st.lights = [];
      for (const o of W().glows || []) { const [x, y] = W().toScreen(o.gx, o.gy, o.z || 0); st.lights.push({ x, y, r: o.r || 24 }); }
      for (const l of P.yard()?.lamps || []) { const [x, y] = toS(l.gx, l.gy); st.lights.push({ x, y: y - 20 * g.CS, r: 40 }); }
      const ms = allMembers().filter(still);
      for (const m of ms) { force(st, m, 'idle'); st.forced.get(m.id).next = now() + rnd(300, 900); }
      const rest = ms.filter((m) => m.status === 'rest');
      st.torch = rest.filter((m) => traitOf(m) !== 'timid').sort(() => Math.random() - 0.5).slice(0, 3).map((m) => ({ m, ph: Math.random() * 6 }));
      for (const m of rest.filter((m) => traitOf(m) === 'timid')) { head(st, m, IC2.bang, 3000); say(m, pickOne(['히익! 깜깜해!', '누, 누구 있어?', '무서워…']), 2600, 400); }
      sayList(ms.filter((m) => traitOf(m) !== 'timid').slice(0, 4), ['앗 불 꺼졌다', '저장했어?!', '아무것도 안 보여', '손전등 켰다', '서버 괜찮아?!']);
      staffSay('cafeteria', '냉장고 녹는다!');
      banner({ kind: 'weather', icon: IC.bolt, head: '정전!', body: '길드가 깜깜해졌다 · 손전등 불빛만', ms: 7000 });
    },
    tick(st, dt, t) {
      for (const r of st.forced.values()) if (r.anim && t > r.next) { r.m.flip = !r.m.flip; r.next = t + rnd(500, 1200); } // 두리번
      if (!st.back && t > st.until - 1200) {
        st.back = true;
        const ms = [...st.forced.values()].map((r) => r.m);
        unforceAll(st);
        sayList(ms.slice(0, 3), ['불 들어왔다!', '휴, 살았다', '저장 안 한 사람?']);
      }
    },
    world(st, t, n) {
      const g = G(), cv = g.cv, z = g.cam.z, e = n - st.t0, T = st.until - st.t0;
      // 어둠 세기: 처음 0.3초 깜빡 → 깜깜 → 끝나기 2.6초 전부터 깜빡깜빡 → 켜짐
      let D = 0.9, on = false;
      if (e < 320) D = Math.floor(e / 80) % 2 ? 0.9 : 0.15;
      else if (e > T - 2600 && e < T - 1200) { const k = Math.floor((e - (T - 2600)) / 160); on = [1, 0, 0, 1, 0, 1, 1, 0, 1][k % 9] === 1; D = on ? 0.35 : 0.9; }
      else if (e >= T - 1200) { D = Math.max(0, 0.3 * (1 - (e - (T - 1200)) / 600)); on = true; }
      if (D <= 0.01) return;
      if (!st.off || st.off.width !== cv.width || st.off.height !== cv.height) { st.off = document.createElement('canvas'); st.off.width = cv.width; st.off.height = cv.height; }
      const o = st.off, x = o.getContext('2d');
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
      x.clearRect(0, 0, o.width, o.height);
      x.fillStyle = `rgba(6,8,14,${D.toFixed(3)})`;
      x.fillRect(0, 0, o.width, o.height);
      x.globalCompositeOperation = 'destination-out';
      const hole = (sx, sy, r, a = 1) => { for (const [f, al] of [[1, 0.3], [0.7, 0.6], [0.42, 1]]) { x.globalAlpha = al * a; x.beginPath(); x.arc(Math.round(sx), Math.round(sy), Math.max(1, Math.round(r * f)), 0, Math.PI * 2); x.fill(); } };
      // 다들 희미하게(두리번거리는 게 보이게)
      for (const m of g.members.values()) { if (m.fade < 0.5) continue; const p = g.screenOf(m.x, m.y - 12 * g.CS); hole(p.x, p.y, 16 * z, 0.45); }
      // 깜빡이며 돌아오는 불: 조명 · 모니터 · 가로등
      if (on) for (const l of st.lights) { const p = g.screenOf(l.x, l.y); hole(p.x, p.y, l.r * z * 1.4, 0.9); }
      // 손전등: 도트 블록으로 찍은 빛 원뿔
      const b = Math.max(2, Math.round(4 * z)), beams = [];
      for (const q of st.torch) {
        const m = q.m;
        if (!g.members.has(m.id) || m.fade < 0.5) continue;
        const dir = (m.flip ? Math.PI : 0) + Math.sin(n / 520 + q.ph) * 0.55 + 0.25;
        const p = g.screenOf(m.x + (m.flip ? -5 : 5) * g.CS, m.y - 13 * g.CS);
        const cx = Math.cos(dir), cy = Math.sin(dir) * 0.6, L = 120 * z;
        const cells = [];
        for (let d = 2 * b; d < L; d += b) {
          const half = d * 0.38;
          for (let s = -half; s <= half; s += b) cells.push([Math.floor((p.x + cx * d - cy * s) / b) * b, Math.floor((p.y + cy * d + cx * s) / b) * b, 1 - d / L]);
        }
        x.globalAlpha = 0.85;
        for (const [X, Y] of cells) x.fillRect(X, Y, b, b);
        beams.push(cells);
      }
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
      screen((ctx) => {
        ctx.drawImage(o, 0, 0);
        // 손전등 빛 색(따뜻한 노랑, 멀수록 옅게)
        ctx.fillStyle = '#fff3a8';
        for (const cells of beams) for (const [X, Y, k] of cells) { ctx.globalAlpha = 0.16 * k; ctx.fillRect(X, Y, b, b); }
      });
    },
    end(st) { if (!st.back) sayList([...st.forced.values()].map((r) => r.m).slice(0, 2), ['불 들어왔다!', '휴, 살았다']); } });

  // ── 지진: 화면이 흔들리고 천장에서 먼지, 다들 몸을 낮춘다(겁쟁이는 납작) ──
  def('quake', { cat: 'weather', w: 1, ms: 7000, can: calm,
    start(st) {
      st.focus = null;
      const g = G();
      st.cv = g.cv; st.prevT = st.cv.style.transform || '';
      st.offs.push(() => { st.cv.style.transform = st.prevT; });
      const ms = allMembers().filter(still);
      for (const m of ms) { const timid = traitOf(m) === 'timid'; force(st, m, timid ? 'sleep' : 'act'); head(st, m, IC2.bang, timid ? 5500 : 3500); }
      const timid = ms.filter((m) => traitOf(m) === 'timid');
      sayList(timid, ['으아아 무너진다!', '살려 줘!', '엄마아!'], 2600);
      sayList(ms.filter((m) => !timid.includes(m) && m.status === 'rest').slice(0, 4), ['지진이다!', '책상 밑으로!', '모니터 잡아!', '흔들린다!']);
      st.dust = W().rooms.filter((r) => r.id !== 'yard').flatMap((r) => tilesOf(r.id)).sort(() => Math.random() - 0.5).slice(0, 220);
      for (const r of ['cafeteria', 'gym', 'bath', 'training']) if (Math.random() < 0.5) staffSay(r, pickOne(['다들 괜찮아요?!', '몸 낮춰요!', '가스 잠가!']));
      P.sfx?.('hit');
      banner({ kind: 'raid', icon: IC2.quake, head: '지진!', body: '길드 전체가 흔들린다 · 다들 몸을 낮춰', ms: 6000 });
    },
    tick(st, dt, t) {
      const e = t - st.t0;
      const amp = e < 3200 ? 6 : e < 4600 ? 2 : 0;
      if (amp && (!st.nx || t > st.nx)) { st.nx = t + 45; st.cv.style.transform = `translate(${Math.round(rnd(-amp, amp))}px, ${Math.round(rnd(-amp, amp) * 0.6)}px)`; }
      if (!amp && !st.still) { st.still = true; st.cv.style.transform = st.prevT; }
      if (e < 4200 && st.dust.length) {
        const k = Math.random() < dt * 40 ? (e < 3200 ? 2 : 1) : 0;
        for (let i = 0; i < k; i++) { const [x, y] = pickOne(st.dust); emit(x + rnd(0, 1), y + rnd(0, 1), rnd(40, 60), ['#c9c1b0', '#a0703f', '#8d96a6', '#ece6da'], { s: Math.random() < 0.3 ? 4 : 2, vy: rnd(10, 40), vx: rnd(-6, 6), g: 220, life: 1.1, w: 10 }); }
      }
      if (e > 5000 && !st.after) {
        st.after = true;
        const ms = [...st.forced.values()].map((r) => r.m);
        unforceAll(st);
        sayList(ms.filter((m) => m.status === 'rest').slice(0, 3), ['멈췄다…', '휴, 다들 괜찮아?', '심장 떨어지는 줄']);
      }
    } });

  // ── 쥐 소동: 식당을 쥐가 쏜살같이 가로지르고, 먹보부터 쫓아간다 ──
  def('mouse', { cat: 'pets', w: 1.2, ms: 9000, can: () => calm() && !!firstRoom('cafeteria', 'lobby'),
    start(st) {
      const room = firstRoom('cafeteria', 'lobby');
      const ts = tilesOf(room).filter(([x, y]) => W().walkable(x, y));
      if (ts.length < 6) return false;
      st.room = room;
      const cx = ts.reduce((a, q) => a + q[0], 0) / ts.length, cy = ts.reduce((a, q) => a + q[1], 0) / ts.length;
      const hole = ts.slice().sort((a, b) => Math.hypot(b[0] - cx, b[1] - cy) - Math.hypot(a[0] - cx, a[1] - cy))[0];
      const way = [];
      for (let i = 0; i < 6; i++) { const q = pickOne(ts); way.push([q[0] + 0.5 + rnd(-0.3, 0.3), q[1] + 0.5 + rnd(-0.3, 0.3)]); }
      way.push([hole[0] + 0.5, hole[1] + 0.5]);
      st.way = way; st.wi = 1; st.pos = way[0].slice(); st.hole = way[way.length - 1];
      prop(st, st.hole[0], st.hole[1] - 0.05, IC2.hole);
      st.mouse = prop(st, st.pos[0], st.pos[1], null, (a, t, n) => { if (!st.inHole) blit(MOUSE[Math.floor(n / 70) % 2], a.x, a.y, G().CS, 1, st.mflip); });
      st.focus = () => st.pos;
      // 먹보 먼저, 그다음 가까운 순으로 셋
      const rest = restMembers();
      const glut = rest.filter((m) => traitOf(m) === 'glutton');
      st.chasers = [...new Set([...nearest(glut, st.pos, 2), ...nearest(rest, st.pos, 3)])].slice(0, 3);
      st.resend = 0;
      for (const m of st.chasers) say(m, traitOf(m) === 'glutton' ? pickOne(['내 간식 노리지 마!', '거기 서!']) : pickOne(['쥐다!', '잡아라!', '으악 발 밑!']), 2200, rnd(100, 600));
      const cat = pets().find((p) => /tabby|tux|cat/.test(p.kind));
      if (cat) try { G().pets?.tap?.(cat.name || cat.id); } catch {}
      staffSay('cafeteria', '쥐다! 음식 덮어요!'); staffReact('cafeteria');
      banner({ kind: 'pet', icon: MOUSE[0], iconScale: 3, head: '쥐 소동', body: `${roomName(room)}에 쥐가 나타났다 · 다들 잡아라`, ms: 7000 });
    },
    tick(st, dt, t) {
      const g = G();
      if (!st.inHole) {
        if (t > st.until - 3000) st.wi = st.way.length - 1; // 끝나기 전엔 구멍으로
        const w = st.way[st.wi], dx = w[0] - st.pos[0], dy = w[1] - st.pos[1], d = Math.hypot(dx, dy), sp = 4.2 * dt;
        if (d <= sp) { st.pos = w.slice(); if (st.wi >= st.way.length - 1) { st.inHole = true; pop(st.mouse.x, st.mouse.y - 20, '쏙!', '#ffffff'); sayList(st.chasers.filter((m) => g.members.has(m.id)).slice(0, 2), ['놓쳤다…', '구멍으로 쏙 들어갔어', '다음엔 잡는다']); st.until = Math.min(st.until, t + 2200); } else st.wi++; }
        else { st.pos[0] += (dx / d) * sp; st.pos[1] += (dy / d) * sp; }
        const a = st.mouse; a.gx = st.pos[0]; a.gy = st.pos[1]; [a.x, a.y] = toS(a.gx, a.gy);
        if (Math.abs(dx - dy) > 0.01) st.mflip = dx - dy < 0;
        if (Math.random() < dt * 10) emit(st.pos[0], st.pos[1], 1, ['rgba(201,193,176,A)'], { s: 2, life: 0.4, g: 0, vy: -10, w: 3 });
      }
      // 쫓는 사람들은 쥐가 있는 칸으로 계속 다시 간다
      if (!st.inHole && t > st.resend) {
        st.resend = t + 1100;
        const taken = [];
        for (const m of st.chasers) {
          if (!g.members.has(m.id) || m.status !== 'rest' || m.leaving) continue;
          const tl = ringTiles(st.room, 1, st.pos, 0, 1.6, taken)[0];
          if (!tl) continue;
          taken.push(tl);
          const e = st.gang.find((q) => q.m === m);
          sendSpot(st, m, placeSpot(st, m, tl[0], tl[1], st.pos, '_' + Math.floor(t / 1100)), 'act', e);
        }
      }
    } });

  // ── 와이파이 끊김: 사무실이 손을 번쩍, 한 명이 공유기를 껐다 켠다 ──
  const OFFICES = ['gpt', 'claude', 'gemini'];
  def('wifi', { cat: 'office', w: 1.3, ms: 9000, can: () => calm() && OFFICES.some(hasRoom),
    start(st) {
      const offs = OFFICES.filter(hasRoom), cnt = {};
      for (const m of allMembers()) { const r = roomAt(m); if (offs.includes(r)) cnt[r] = (cnt[r] || 0) + 1; }
      const room = offs.slice().sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0))[0];
      const c = centerTile(room, 1.5);
      if (!c) return false;
      st.room = room; st.c = [c[0] + 0.5, c[1] + 0.5];
      st.router = prop(st, st.c[0], st.c[1], IC2.router, (a, t, n) => {
        const ctx = G().ctx, u = G().CS, x0 = Math.round(a.x - 5 * u), y0 = Math.round(a.y - 2 * u);
        const lit = st.fixed ? '#5fae4a' : Math.floor(n / 220) % 2 ? '#e8574a' : '#5b6170';
        ctx.fillStyle = lit;
        for (const i of [2, 4, 6]) ctx.fillRect(x0 + i * u, y0, u, u);
      });
      const ms = allMembers().filter((m) => offs.includes(roomAt(m)));
      for (const m of ms) { head(st, m, IC2.nosig, 4200); if (still(m)) force(st, m, 'cheer'); }
      sayList(ms.slice(0, 5), ['와이파이 끊겼다!', '응답이 안 와!', '토큰 날아간다…', '핫스팟 켜 줘!', '재시도… 재시도…']);
      const fixer = nearest(restMembers(), st.c, 1)[0];
      if (fixer) { const tl = ringTiles(room, 1, st.c, 0.8, 1.6)[0]; if (tl) { sendSpot(st, fixer, placeSpot(st, fixer, tl[0], tl[1], st.c), 'act'); say(fixer, '내가 재부팅할게', 2200, 900); } }
      st.fixer = fixer;
      banner({ kind: 'office', icon: IC2.nosig, iconScale: 3, head: '와이파이 끊김', body: `${roomName(room)} 공유기가 먹통 · 누가 껐다 켜 줘`, ms: 7000 });
    },
    tick(st, dt, t) {
      const e = t - st.t0;
      if (e > 3600 && !st.down) { st.down = true; unforceAll(st); }
      if (!st.fixed && (e > 6400 || (e > 4200 && hereList(st).length))) {
        st.fixed = true;
        for (const id of [...st.heads.keys()]) st.heads.delete(id);
        const g = G();
        for (let i = 0; i < 12; i++) g.spawn({ x: st.router.x + rnd(-12, 12), y: st.router.y - 14 * g.CS + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-40, -10), g: 0, life: 0.9, max: 0.9, c: pickOne(['#5fae4a', '#fff3a8']), s: 2 });
        pop(st.router.x, st.router.y - 30, '연결됨', '#5fae4a');
        const f = st.fixer && G().members.has(st.fixer.id) ? st.fixer : null;
        if (f) say(f, '껐다 켰더니 된다!', 2400);
        for (const q of st.gang) q.cheerUntil = t + 1500;
        sayList(allMembers().filter((m) => OFFICES.includes(roomAt(m)) && m !== f).slice(0, 3), ['살았다!', '다시 돌아간다', '역시 재부팅']);
      }
    },
    world(st, t, n) {
      if (st.fixed || Math.floor(n / 300) % 3 === 2) return;
      const u = G().CS;
      blit(IC2.nosig, st.router.x, st.router.y - 12 * u, 2 * u);
    } });

  // ── 수도관 터짐: 온천 배관에서 물줄기가 솟고 웅덩이가 번진다 ──
  def('pipeBurst', { cat: 'office', w: 1, ms: 8000, can: () => calm() && hasRoom('bath'),
    start(st) {
      const c = centerTile('bath', 2);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.pr = 0;
      prop(st, st.c[0], st.c[1] - 0.02, null, (a) => {
        const ctx = G().ctx, u = G().CS;
        ctx.save(); ctx.globalAlpha = 0.6;
        flatBlob(ctx, a.x, a.y, Math.round(4 + 22 * st.pr), u, '#4aa3d9');
        ctx.globalAlpha = 0.5;
        flatBlob(ctx, a.x - 3 * u, a.y - u, Math.round(2 + 9 * st.pr), u, '#9fd6ff');
        ctx.restore();
      });
      st.valve = prop(st, st.c[0], st.c[1], IC2.valve);
      const inBath = allMembers().filter((m) => roomAt(m) === 'bath');
      for (const m of inBath) if (still(m)) force(st, m, 'cheer');
      sayList(inBath.slice(0, 4), ['앗 차가워!', '물난리다!', '수건 줘!']);
      for (const m of inBath.filter((m) => traitOf(m) === 'neat')) say(m, '옷 다 젖는다!!', 2400, 300);
      const fixer = nearest(restMembers().filter((m) => !inBath.includes(m)), st.c, 1)[0] || nearest(restMembers(), st.c, 1)[0];
      if (fixer) { const tl = ringTiles('bath', 1, st.c, 0.8, 1.8)[0]; if (tl) sendSpot(st, fixer, placeSpot(st, fixer, tl[0], tl[1], st.c), 'act'); }
      st.fixer = fixer;
      staffSay('bath', '밸브 잠가요!'); staffReact('bath');
      banner({ kind: 'weather', icon: IC2.drop, iconScale: 3, head: '수도관 터짐', body: '온천 배관에서 물이 뿜어져 나온다', ms: 6500 });
    },
    tick(st, dt, t) {
      const g = G(), e = t - st.t0;
      st.pr = Math.min(1, e / 5000);
      if (!st.fixed) {
        const k = Math.round(dt * 60);
        for (let i = 0; i < k; i++) g.spawn({ x: st.valve.x + rnd(-2, 2), y: st.valve.y - 7 * g.CS, vx: rnd(-80, 80), vy: rnd(-230, -140), g: 460, life: 0.9, max: 0.9, c: pickOne(['#9fd6ff', '#ffffff', '#4aa3d9']), s: Math.random() < 0.3 ? 4 : 2 });
        if (e > 5600) {
          st.fixed = true;
          unforceAll(st);
          const f = st.fixer && g.members.has(st.fixer.id) ? st.fixer : null;
          if (f) { say(f, '잠갔다!', 2200); sparkleM(f, 10, ['#9fd6ff', '#ffffff']); }
          pop(st.valve.x, st.valve.y - 30, '꽉 잠금', '#9fd6ff');
          staffSay('bath', '휴, 바닥은 제가 닦을게요');
        }
      }
    } });

  // ── 유성우(밤): 별똥별이 쏟아지고 다들 소원을 빈다 ──
  def('meteor', { cat: 'weather', w: 1.2, ms: 9000, can: () => calm() && P.isNight(),
    start(st) {
      st.focus = null;
      st.met = []; st.next = 0;
      const ms = allMembers().filter((m) => m.status === 'rest' && still(m));
      for (const m of ms.slice(0, 6)) { force(st, m, 'cheer'); }
      sayList(ms.slice(0, 4), ['별똥별이다!', '소원 빌어!', '하나 더 떨어진다', '우와 진짜 많다']);
      const out = nearest(restMembers().filter((m) => !st.forced.has(m.id)), (frontYard(0, 2, 1)[0] || [0, 0]), 2);
      const tiles = frontYard(1, 4, out.length);
      gather(st, out, tiles, 'cheer', null);
      banner({ kind: 'weather', icon: IC2.star, iconScale: 3, head: '유성우', body: '밤하늘에 별똥별이 쏟아진다 · 소원을 빌자', ms: 8000 });
    },
    tick(st, dt, t) {
      if (t > st.next && t < st.until - 1500) { st.next = t + rnd(140, 420); st.met.push({ x: rnd(0.15, 1.15), y: rnd(-0.05, 0.4), t0: t, life: rnd(550, 900), len: Math.floor(rnd(8, 16)) }); }
      st.met = st.met.filter((o) => t - o.t0 < o.life);
    },
    world(st, t, n) {
      tint(st, n, '#0c1830', 0.2);
      screen((ctx, w, h, u) => {
        const b = 2 * u, k = fadeK(st, n, 600, 900);
        for (const o of st.met) {
          const f = (n - o.t0) / o.life, hx = o.x * w - f * w * 0.45, hy = o.y * h + f * w * 0.25;
          for (let i = 0; i < o.len; i++) {
            ctx.globalAlpha = k * (1 - i / o.len) * (1 - Math.max(0, f - 0.7) / 0.3);
            ctx.fillStyle = i < 2 ? '#ffffff' : i < 5 ? '#fff3a8' : '#f2c14e';
            ctx.fillRect(Math.round((hx + i * b * 1.6) / b) * b, Math.round((hy - i * b * 0.9) / b) * b, b, b);
          }
        }
      });
    } });

  // ── 비행선 그림자: 커다란 그림자가 길드 위를 천천히 지나간다 ──
  def('airship', { cat: 'weather', w: 1, ms: 9000, can: () => calm() && !P.isNight(),
    start(st) {
      st.focus = null;
      const v = view();
      st.y = v.y0 + (v.y1 - v.y0) * rnd(0.4, 0.62);
      st.x0 = v.x0 - 420; st.x1 = v.x1 + 420;
      st.waved = new Set();
      banner({ kind: 'weather', icon: IC2.ship, iconScale: 2, head: '비행선이 지나간다', body: '커다란 그림자가 길드 위를 덮는다', ms: 8000 });
    },
    tick(st, dt, t) {
      const f = Math.min(1, (t - st.t0) / (st.until - st.t0));
      st.x = st.x0 + (st.x1 - st.x0) * f;
      // 그림자 아래를 지나는 길드원은 올려다보며 손을 흔든다
      for (const m of G().members.values()) {
        if (st.waved.has(m.id) || m.fade < 1) continue;
        if (Math.abs(m.x - st.x) < 220 && Math.abs(m.y - st.y) < 130) {
          st.waved.add(m.id);
          if (still(m)) { force(st, m, 'cheer'); setTimeout(() => { if (cur === st) unforce(st, m); }, 2200); }
          if (Math.random() < 0.6) say(m, pickOne(['우와 크다!', '안녕~!', '어디 가는 걸까', '해가 가려졌다']), 2000);
        }
      }
    },
    world(st, t, n) {
      if (st.x === undefined) return;
      const g = G(), ctx = g.ctx, u = 2 * g.CS, k = fadeK(st, n, 600, 600);
      ctx.save();
      ctx.globalAlpha = 0.3 * k;
      flatBlob(ctx, st.x, st.y, 52, u, '#0a1020');
      ctx.fillRect(Math.round(st.x) - 64 * u, Math.round(st.y) - 6 * u, 14 * u, 4 * u); // 꼬리 날개 그림자
      ctx.fillRect(Math.round(st.x) - 62 * u, Math.round(st.y) + 3 * u, 10 * u, 3 * u);
      ctx.restore();
      // 하늘(화면 위쪽)에 비행선 본체
      const p = g.screenOf(st.x, st.y);
      screen((sctx, w, h, su) => {
        const ic = IC2.ship, s = 4 * su;
        sctx.globalAlpha = k;
        const X = Math.round((p.x - ic.width * s / 2) / su) * su, Y = Math.round(h * 0.07 / su) * su;
        sctx.drawImage(ic, X, Y, ic.width * s, ic.height * s);
        sctx.fillStyle = '#2a2420';
        if (Math.floor(n / 90) % 2) sctx.fillRect(X + ic.width * s, Y + 2 * s, s, 4 * s); else sctx.fillRect(X + ic.width * s - s, Y + 3 * s, 3 * s, s); // 프로펠러
      });
    } });

  // ── 감사관 방문: 서류철 든 감사관이 로비를 가로지르고, 다들 바쁜 척 ──
  def('inspector', { cat: 'office', w: 1.1, ms: 10000, can: () => calm() && hasRoom('lobby'),
    start(st) {
      const gd = W().gateDoor, inn = gd?.to || gd?.inn;
      const lob = tilesOf('lobby').filter(([x, y]) => W().walkable(x, y));
      if (lob.length < 6) return false;
      const s = inn && W().walkable(inn[0], inn[1]) ? inn : pickOne(lob);
      let path = null;
      for (const q of lob.slice().sort((a, b) => Math.hypot(b[0] - s[0], b[1] - s[1]) - Math.hypot(a[0] - s[0], a[1] - s[1]))) {
        const p = W().findPath(s[0], s[1], q[0], q[1]);
        if (p && p.length >= 5 && p.length <= 14) { path = p; break; }
      }
      if (!path) return false;
      st.path = path.map(([x, y]) => [x + 0.5, y + 0.5]); st.pi = 1; st.pos = st.path[0].slice();
      st.npc = prop(st, st.pos[0], st.pos[1], null, (a, t, n) => {
        const moving = st.pi < st.path.length, u = G().CS;
        const al = Math.min(1, (n - st.t0) / 500, (st.until - n) / 600);
        blit(INSP[moving ? Math.floor(n / 220) % 2 : 0], a.x, a.y, u, Math.max(0, al), st.nflip);
      });
      st.focus = () => st.pos;
      st.busy = new Set(); st.checkAt = st.t0 + 1500;
      banner({ kind: 'office', icon: IC2.clip, iconScale: 3, head: '감사관 방문', body: '서류철 든 감사관이 둘러본다 · 다들 바쁜 척!', ms: 8000 });
    },
    tick(st, dt, t) {
      if (st.pi < st.path.length) {
        const w = st.path[st.pi], dx = w[0] - st.pos[0], dy = w[1] - st.pos[1], d = Math.hypot(dx, dy), sp = 1.5 * dt;
        if (d <= sp) { st.pos = w.slice(); st.pi++; } else { st.pos[0] += (dx / d) * sp; st.pos[1] += (dy / d) * sp; }
        if (Math.abs(dx - dy) > 0.01) st.nflip = dx - dy < 0;
        const a = st.npc; a.gx = st.pos[0]; a.gy = st.pos[1]; [a.x, a.y] = toS(a.gx, a.gy);
      }
      // 가까운 길드원은 갑자기 바쁜 척
      for (const m of G().members.values()) {
        if (st.busy.has(m.id) || m.status !== 'rest' || Math.hypot(m.gx - st.pos[0], m.gy - st.pos[1]) > 5.5 || !still(m)) continue;
        st.busy.add(m.id);
        force(st, m, 'act');
        head(st, m, IC2.sweat, 3500);
        if (st.busy.size <= 4) say(m, pickOne(['일하는 척!', '바쁘다 바빠', '서류 어디 갔지', '네! 열심히 합니다!', '(진지한 표정)']), 2200, rnd(0, 400));
      }
      if (t > st.checkAt && t < st.until - 1500) { st.checkAt = t + rnd(1400, 2000); pop(st.npc.x, st.npc.y - 60, pickOne(['체크', '흠…', '메모']), '#ffffff'); }
      if (!st.ok && t > st.until - 1800) { st.ok = true; pop(st.npc.x, st.npc.y - 66, '이상 무!', '#5fae4a'); const ms = [...st.forced.values()].map((r) => r.m); unforceAll(st); sayList(ms.slice(0, 2), ['휴…', '갔다!', '들킬 뻔했다']); }
    } });

  // ── 나비 떼(낮): 정원에 나비가 몰려와 맴돌다 떠난다 ──
  def('butterflies', { cat: 'pets', w: 1, ms: 8000, can: () => calm() && !P.isNight() && !!firstRoom('garden', 'yard'),
    start(st) {
      const room = firstRoom('garden', 'yard');
      const ts = room === 'garden' ? tilesOf(room) : frontYard(1, 5, 12);
      if (ts.length < 3) return false;
      const c = room === 'garden' ? centerTile(room, 0.5) : ts[0];
      st.c = [c[0] + 0.5, c[1] + 0.5];
      st.flies = Array.from({ length: 11 }, () => { const q = pickOne(ts); const [x, y] = toS(q[0] + 0.5, q[1] + 0.5); return { x, y, ph: Math.random() * 6, r: rnd(10, 26), sp: rnd(1.4, 2.6), h: rnd(16, 44), set: pickOne(BUTTER), side: Math.random() < 0.5 ? -1 : 1, d: rnd(0, 500) }; });
      const ms = allMembers().filter((m) => roomAt(m) === room && still(m));
      for (const m of ms) force(st, m, 'cheer');
      sayList(ms.slice(0, 3).concat(nearest(restMembers().filter((m) => !ms.includes(m)), st.c, 1)), ['나비다!', '잡아 볼까', '봄이 왔나 봐', '노란 나비!']);
      if (room === 'garden') staffSay('garden', '꽃가루 옮겨 줘서 고마워~');
      banner({ kind: 'pet', icon: BUTTER[0].open, iconScale: 4, head: '나비 떼', body: `${roomName(room)}에 나비가 가득 날아든다`, ms: 7000 });
    },
    tick(st, dt, t) { if (!st.calm && t > st.until - 2200) { st.calm = true; unforceAll(st); } },
    world(st, t, n) {
      const g = G(), ctx = g.ctx, u = g.CS, e = n - st.t0, T = st.until - st.t0;
      ctx.save(); ctx.imageSmoothingEnabled = false;
      for (const f of st.flies) {
        const a = f.ph + (n / 1000) * f.sp;
        const inK = Math.max(0, 1 - (e - f.d) / 1500), outK = Math.max(0, (e - (T - 1800)) / 1800);
        if (e < f.d) continue;
        const X = f.x + Math.cos(a) * f.r + f.side * (inK * inK * 260 + outK * outK * 200);
        const Y = f.y + Math.sin(a * 1.3) * f.r * 0.5 - f.h - inK * inK * 220 - outK * outK * 320 - Math.abs(Math.sin(n / 160 + f.ph)) * 3 * u;
        const ic = Math.floor(n / 110 + f.ph) % 2 ? f.set.open : f.set.shut;
        ctx.globalAlpha = 1;
        ctx.drawImage(ic, Math.round(X - 3 * u), Math.round(Y), ic.width * u, ic.height * u);
      }
      ctx.restore();
    } });

  // ── 택배 폭탄: 로비에 상자가 우르르 떨어져 쌓이고, 다들 하나씩 들고 간다 ──
  def('parcels', { cat: 'economy', w: 1, ms: 9000, can: () => calm() && hasRoom('lobby'),
    start(st) {
      const c = centerTile('lobby', 1.5);
      if (!c) return false;
      st.c = [c[0] + 0.5, c[1] + 0.5];
      const SLOT = [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0], [-1, 1], [0, 1], [1, 1], [-0.5, 2], [0.5, 2]];
      const top = view().y0;
      st.boxes = SLOT.map(([sx, lv], i) => ({ sx, lv, t0: st.t0 + i * 230 + rnd(0, 80), taken: false, landed: false }));
      st.pile = prop(st, st.c[0], st.c[1], null, (a, t, n) => {
        const u = G().CS, H0 = Math.max(200, a.y - top + 40);
        for (const b of st.boxes) {
          if (b.taken || n < b.t0) continue;
          const f = (n - b.t0) / 480;
          let off = 0;
          if (f < 1) off = H0 * (1 - f * f);
          else if (f < 1.35) off = Math.sin(((f - 1) / 0.35) * Math.PI) * 3 * u;
          if (f >= 1 && !b.landed) { b.landed = true; emit(st.c[0], st.c[1], b.lv * 7, ['rgba(201,193,176,A)'], { n: 3, s: 3, life: 0.5, g: 0, vy: -12, w: 14 }); }
          blitIcon(IC.box, a.x + b.sx * 9 * u, a.y - b.lv * 7 * u - off, u, 1, b.lv === 0 && f >= 1);
        }
      });
      const list = nearest(restMembers(), st.c, 3);
      gather(st, list, ringTiles('lobby', list.length, st.c, 1.2, 2.6), 'act', st.c);
      st.takeAt = 0;
      sayList(nearest(restMembers(), st.c, 3), ['택배 왔다!', '누가 이렇게 시켰어?', '내 키보드다!', '이거 다 뭐야']);
      banner({ kind: 'shop', icon: IC.box, iconScale: 3, head: '택배 폭탄', body: '로비에 택배가 한가득 쏟아졌다 · 하나씩 나르자', ms: 8000 });
    },
    tick(st, dt, t) {
      const e = t - st.t0;
      // 도착한 사람이 맨 위 상자부터 하나씩 머리에 이고 간다
      if (e > 2600 && t > st.takeAt) {
        const who = hereList(st).find((q) => !st.heads.has(q.m.id));
        const b = st.boxes.filter((q) => q.landed && !q.taken).sort((x, y) => y.lv - x.lv)[0];
        if (who && b) {
          b.taken = true; st.takeAt = t + 500;
          head(st, who.m, IC.box);
          popM(who.m, '+1', '#ffffff');
          if (Math.random() < 0.6) say(who.m, pickOne(['무겁다…', '영차!', '이건 내 거']), 1800);
        }
      }
      // 마지막: 남은 상자는 한꺼번에 정리
      if (!st.swept && e > (st.until - st.t0) - 1600) {
        st.swept = true;
        for (const b of st.boxes) if (!b.taken && b.landed) { b.taken = true; emit(st.c[0] + b.sx * 0.3, st.c[1], b.lv * 7 + 4, ['rgba(201,193,176,A)', 'rgba(236,230,218,A)'], { n: 3, s: 3, life: 0.6, g: 0, vy: -20, w: 10 }); }
        pop(st.pile.x, st.pile.y - 40, '정리 끝!', '#f2c14e');
      }
    } });

  // ── 불꽃놀이(밤): 마당에서 폭죽이 솟아 하늘에서 터진다 ──
  def('fireworks', { cat: 'weather', w: 1.2, ms: 9000, can: () => calm() && P.isNight() && hasRoom('yard'),
    start(st) {
      const pads = frontYard(2, 6, 3);
      if (!pads.length) return false;
      st.pads = pads.map(([x, y]) => [x + 0.5, y + 0.5]);
      st.c = st.pads[0];
      st.rk = []; st.bursts = []; st.next = st.t0 + 400;
      const list = nearest(restMembers(), st.c, 4);
      gather(st, list, frontYard(0.5, 2.5, list.length), 'cheer', st.c);
      const ms = allMembers().filter((m) => m.status === 'rest' && still(m) && !list.includes(m)).slice(0, 4);
      for (const m of ms) force(st, m, 'cheer');
      sayList(list.concat(ms).slice(0, 4), ['불꽃놀이다!', '우와아', '하나 더!', '예쁘다…']);
      banner({ kind: 'bday', icon: IC2.rocket, iconScale: 3, head: '불꽃놀이', body: '밤하늘에 불꽃이 펑펑 터진다', ms: 8000 });
    },
    tick(st, dt, t) {
      const g = G();
      if (t > st.next && t < st.until - 2200) {
        st.next = t + rnd(450, 850);
        const [gx, gy] = pickOne(st.pads), [x, y] = toS(gx, gy);
        st.rk.push({ x: x + rnd(-10, 10), y, h: 0, vh: rnd(420, 520), peak: rnd(260, 380), col: pickOne(['#f2c14e', '#e8574a', '#5fae4a', '#4aa3d9', '#e88a3a']) });
        P.sfx?.('pop');
      }
      for (const r of st.rk) {
        r.h += r.vh * dt;
        if (Math.random() < 0.7) g.spawn({ x: r.x + rnd(-1, 1), y: r.y - r.h + 6, vx: 0, vy: 20, g: 40, life: 0.35, max: 0.35, c: '#fff3a8', s: 2 });
        if (r.h >= r.peak) {
          r.done = true;
          st.bursts.push({ x: r.x, y: r.y - r.h, t0: t, R: rnd(80, 120), col: r.col, rays: Math.floor(rnd(14, 20)), ph: Math.random() });
        }
      }
      st.rk = st.rk.filter((r) => !r.done);
      st.bursts = st.bursts.filter((b) => t - b.t0 < 1400);
      if (!st.calm && t > st.until - 1500) { st.calm = true; unforceAll(st); }
    },
    world(st, t, n) {
      tint(st, n, '#0c1830', 0.14);
      const g = G(), ctx = g.ctx, u = g.CS;
      ctx.save();
      // 터진 불꽃: 굵은 도트 빛줄기가 퍼지며 처지고 사라진다
      const B = 2 * u;
      for (const b of st.bursts) {
        const f = (n - b.t0) / 1400;
        if (f < 0 || f > 1) continue;
        const ease = 1 - (1 - Math.min(1, f * 1.6)) ** 3, droop = f * f * 40;
        for (let i = 0; i < b.rays; i++) {
          const a = ((i + b.ph) / b.rays) * Math.PI * 2;
          for (let j = 0; j < 4; j++) {
            const rr = b.R * ease - j * B * 1.5;
            if (rr <= 0) continue;
            ctx.globalAlpha = (1 - f) * (1 - j * 0.22);
            ctx.fillStyle = j === 0 && f < 0.5 ? '#ffffff' : j < 2 ? b.col : '#fff3a8';
            ctx.fillRect(Math.round((b.x + Math.cos(a) * rr) / B) * B, Math.round((b.y + Math.sin(a) * rr * 0.85 + droop) / B) * B, B, B);
          }
        }
        if (f < 0.12) { ctx.globalAlpha = 1 - f / 0.12; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x) - 2 * B, Math.round(b.y) - 2 * B, 4 * B, 4 * B); }
      }
      ctx.globalAlpha = 1;
      for (const r of st.rk) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(r.x) - u, Math.round(r.y - r.h) - 2 * u, 2 * u, 4 * u); ctx.fillStyle = r.col; ctx.fillRect(Math.round(r.x) - u, Math.round(r.y - r.h) + 2 * u, 2 * u, 2 * u); }
      ctx.restore();
    } });

  // ── 진행 ──
  const LABEL = { birthday: '생일', invasion: '몬스터 습격', bonus: '풍년 광맥', merchant: '떠돌이 상인', boss: '보스 출현', nightraid: '밤의 습격', migration: '몬스터 대이동', goldSlime: '황금 슬라임', wolfPack: '늑대 무리' };
  function focusOf(st) {
    let f;
    try { f = typeof st.focus === 'function' ? st.focus() : st.focus !== undefined ? st.focus : st.c || null; } catch { f = null; }
    if (!f) return null;
    const gx = Array.isArray(f) ? f[0] : f.gx, gy = Array.isArray(f) ? f[1] : f.gy;
    return Number.isFinite(gx) && Number.isFinite(gy) ? { gx: Math.round(gx * 100) / 100, gy: Math.round(gy * 100) / 100 } : null;
  }
  let cur = null, nextAt = 0;
  const recent = [];
  const hist = P.loadJSON(HIST_KEY, {});
  const can = (n) => { try { return !EV[n].can || !!EV[n].can(); } catch { return false; } };
  function cleanup(st) {
    releaseAll(st);
    unforceAll(st);
    for (const f of st.offs.splice(0)) { try { f(); } catch {} }
    for (const a of st.props) G().ACTORS.delete(a);
    st.props = [];
    st.heads.clear();
  }
  function stop() {
    const st = cur;
    if (!st) return false;
    cur = null;
    try { st.def.end?.(st); } catch (err) { console.error('이벤트 정리 오류', st.name, err); }
    cleanup(st);
    nextAt = now() + (P.FAST ? rnd(3000, 5000) : rnd(45000, 70000)); // 대략 1분에 한 번(끝난 뒤부터 잰다)
    return true;
  }
  function fire(name, arg) {
    const d = EV[name];
    if (!d || !G()?.WORLD) return false;
    if (cur) stop();
    const t = now();
    // 짧고 굵게: 몬스터 이벤트 말고는 15초를 넘기지 않는다(minMs가 있으면 그만큼)
    const ms = P.FAST ? Math.min(d.ms, Math.max(14000, d.minMs || 0)) : d.cat === 'monsters' ? d.ms : Math.min(d.ms, Math.max(15000, d.minMs || 0));
    const st = { name, def: d, t0: t, until: t + ms, gang: [], props: [], heads: new Map(), parts: [], forced: new Map(), offs: [], label: null };
    cur = st;
    let ok;
    try { ok = d.start(st, arg); } catch (err) { console.error('이벤트 오류', name, err); ok = false; }
    if (ok === false || ok === null) { cleanup(st); cur = null; nextAt = t + (P.FAST ? 1500 : 15000); return false; } // 조건이 안 맞으면 없던 일로
    P.sfx('eventStart');
    const h = hist[name] || (hist[name] = { count: 0, seen: Date.now() });
    h.count++; h.last = Date.now();
    P.saveJSON(HIST_KEY, hist);
    recent.push(name); while (recent.length > 5) recent.shift();
    return true;
  }
  function update(dt, t) {
    const g = G();
    if (!g?.WORLD) return;
    if (cur) {
      const st = cur;
      tickGang(st, t);
      try { st.def.tick?.(st, dt, t); } catch (err) { console.error('이벤트 오류', st.name, err); st.until = 0; }
      if (cur === st && t > st.until) stop();
      return;
    }
    if (!g.members.size || t < nextAt) return;
    const night = P.isNight();
    let pool = Object.keys(EV).filter((n) => !recent.includes(n) && can(n));
    if (!pool.length) pool = Object.keys(EV).filter((n) => n !== recent[recent.length - 1] && can(n));
    // 최근에 본 이벤트는 덜, 한 번도 못 본 이벤트는 더 자주
    const fresh = (n) => { const h = hist[n]; if (!h?.last) return 1.8; return Math.max(0.35, Math.min(1.6, (Date.now() - h.last) / (20 * 60e3))); };
    const name = P.weighted(pool, (n) => (EV[n].w ?? 1) * fresh(n) * (n === 'invasion' && night ? 2 : 1) * (EV[n].night ? (night ? 2.5 : 0.4) : 1));
    if (!name || !fire(name)) nextAt = t + (P.FAST ? 2000 : 20000);
  }
  function drawWorld(t, n) {
    const st = cur;
    if (!st) return;
    try {
      st.def.world?.(st, t, n);
      if (st.heads.size) {
        const g = G(), ctx = g.ctx, u = g.CS;
        ctx.save(); ctx.imageSmoothingEnabled = false;
        for (const [id, h] of st.heads) {
          const m = g.members.get(id);
          if (h.until && n > h.until) { st.heads.delete(id); continue; }
          if (!m || m.fade < 0.5) continue;
          const ic = h.icon, bob = (Math.floor(n / 300 + h.ph) % 2) * u;
          ctx.globalAlpha = m.fade;
          ctx.drawImage(ic, Math.round(m.x) - Math.floor(ic.width / 2) * u, g.headTop(m) - (ic.height + 3) * u - bob, ic.width * u, ic.height * u);
        }
        ctx.restore();
      }
    } catch (err) { console.error('이벤트 그리기 오류', st.name, err); st.def = { ...st.def, world: null }; }
  }
  function drawUI(t, n) { try { cur?.def.ui?.(cur, t, n); } catch (err) { console.error(err); } }
  return {
    begin: (t) => { nextAt = t + (P.FAST ? 5000 : rnd(20000, 35000)); },
    update: (dt, t) => update(dt, t),
    drawWorld, drawUI,
    fire, stop,
    pointerdown: (pos) => { try { return !!cur?.def.tap?.(cur, pos); } catch { return false; } },
    hover: (pos) => {
      if (cur?.name !== 'chest' || cur.opened || !cur.box) return false;
      const u = G().CS, a = cur.box;
      return Math.abs(pos.world.x - a.x) <= 8 * u && pos.world.y <= a.y + 2 * u && pos.world.y >= a.y - 12 * u;
    },
    names: () => Object.keys(EV),
    history: () => JSON.parse(JSON.stringify(hist)),
    // focus = 지금 볼 곳(격자 {gx, gy}, 움직일 수 있음 · 화면 전체 효과면 null), label = 알림 제목
    active: () => (cur ? { name: cur.name, cat: cur.def.cat, leftMs: Math.round(cur.until - now()), gang: cur.gang.length, props: cur.props.length, focus: focusOf(cur), label: cur.label || LABEL[cur.name] || null, held: [...cur.forced.keys(), ...cur.gang.map((e) => e.m.id)] } : null),
    nextIn: () => Math.round(nextAt - now())
  };
}
