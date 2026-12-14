// 칭호 플러그인: 일한 기록·훈련·사교 등으로 길드원에게 칭호가 붙는다. (AI·네트워크 호출 없음, 전부 로컬 계산)
// 공개: GUILD.titles = { record(id, stat, n=1, kind?), of(m), list(m), all(), stat(m, key), tagHTML(m) }
//   record(): 다른 모듈이 통계를 알릴 때 쓴다. 지원 stat:
//     kill(+ kind 예: 'goblin'), boss_kill, injured, healed, spar_win, guest_served  → n만큼 더함
//     spar_streak → 지금 연승 수를 n으로 알리면 최고 기록만 남김
//     'kill:goblin' 처럼 kind를 붙여 직접 불러도 됨
//   of(m) = 보여줄 칭호(가장 높은 등급 중 가장 최근) · list(m) = 얻은 칭호 전부
// 저장: localStorage 'guild.titles' (?demo= 일 때는 'guild.titles.demo')
const G = () => window.GUILD;
const DEMO = new URLSearchParams(location.search).get('demo');
const KEY = DEMO ? 'guild.titles.demo' : 'guild.titles';
const LONG_MS = 30 * 60 * 1000;
const INK = '#1b1820';
const TIER_COL = { 1: '#efe6d2', 2: '#3aa6a0', 3: '#f2c14e' };

// ── 칭호 목록 (t = 등급 1 흔함 / 2 희귀 / 3 전설) ─────────────────────
const sumKind = (s, re) => Object.keys(s).reduce((a, k) => a + (k.startsWith('kill:') && re.test(k) ? s[k] : 0), 0);
const TITLES = [
  { id: 'first', t: 1, name: '첫 의뢰 완수', hint: '의뢰 1건 완수', ok: (s) => s.tasks >= 1 },
  { id: 'worker', t: 1, name: '성실한 일꾼', hint: '의뢰 10건 완수', ok: (s) => s.tasks >= 10 },
  { id: 'master', t: 2, name: '의뢰 장인', hint: '의뢰 25건 완수', ok: (s) => s.tasks >= 25 },
  { id: 'legend', t: 3, name: '전설의 일꾼', hint: '의뢰 100건 완수', ok: (s) => s.tasks >= 100 },
  { id: 'night', t: 2, name: '밤샘 장인', hint: '밤에 의뢰 5건 완수', ok: (s) => s.night >= 5 },
  { id: 'clean', t: 2, name: '무결점', hint: '오류 없이 10연속 완수', ok: (s) => s.best >= 10 },
  { id: 'bug', t: 2, name: '버그와 씨름한 자', hint: '오류 10번', ok: (s) => s.errors >= 10 },
  { id: 'stumble', t: 1, name: '넘어져도 일어나는 자', hint: '오류 3번', ok: (s) => s.errors >= 3 },
  { id: 'long', t: 2, name: '장거리 주자', hint: '30분 넘는 의뢰 3건', ok: (s) => s.long >= 3 },
  { id: 'iron', t: 3, name: '불굴의 철인', hint: '30분 넘는 의뢰 10건', ok: (s) => s.long >= 10 },
  { id: 'ask', t: 1, name: '확인 요청 단골', hint: '확인 필요 5번', ok: (s) => s.waits >= 5 },
  { id: 'ask2', t: 2, name: '질문왕', hint: '확인 필요 20번', ok: (s) => s.waits >= 20 },
  { id: 'body', t: 1, name: '단련된 몸', hint: '근력 Lv.5', ok: (s) => s.train >= 5 },
  { id: 'steel', t: 2, name: '강철 근육', hint: '근력 Lv.10', ok: (s) => s.train >= 10 },
  { id: 'titan', t: 3, name: '전설의 근육', hint: '근력 Lv.15', ok: (s) => s.train >= 15 },
  { id: 'hunt1', t: 1, name: '첫 사냥', hint: '몬스터 1마리 처치', ok: (s) => s.kill >= 1 },
  { id: 'goblin', t: 2, name: '고블린 사냥꾼', hint: '고블린 10마리 처치', ok: (s) => sumKind(s, /goblin|고블린/i) >= 10 },
  { id: 'vet', t: 2, name: '백전노장', hint: '몬스터 50마리 처치', ok: (s) => s.kill >= 50 },
  { id: 'boss', t: 3, name: '보스 슬레이어', hint: '보스 처치', ok: (s) => s.boss_kill >= 1 },
  { id: 'infirm', t: 1, name: '양호실 단골', hint: '부상 5번', ok: (s) => s.injured >= 5 },
  { id: 'heal', t: 1, name: '회복의 달인', hint: '치유 3번', ok: (s) => s.healed >= 3 },
  { id: 'spar', t: 1, name: '대련 입문', hint: '대련 3승', ok: (s) => s.spar_win >= 3 },
  { id: 'spar5', t: 2, name: '대련 5연승', hint: '대련 5연승', ok: (s) => s.spar_streak >= 5 },
  { id: 'champ', t: 3, name: '대련 챔피언', hint: '대련 토너먼트 우승', ok: (s) => s.tourney_win >= 1 },
  { id: 'host', t: 2, name: '접객의 달인', hint: '손님 10명 응대', ok: (s) => s.guest_served >= 10 },
  { id: 'pair', t: 1, name: '단짝', hint: '단짝 친구 생김', ok: (s) => s.friend >= 5 },
  { id: 'soul', t: 2, name: '영혼의 단짝', hint: '단짝과 우정 20', ok: (s) => s.friend >= 20 },
  { id: 'quest1', t: 1, name: '첫 외근', hint: '게시판 의뢰 1건 완수', ok: (s) => s.quest >= 1 },
  { id: 'quest10', t: 2, name: '게시판 단골', hint: '게시판 의뢰 10건 완수', ok: (s) => s.quest >= 10 },
  { id: 'questS', t: 3, name: 'S급 해결사', hint: 'S급 의뢰 완수', ok: (s) => s.quest_s >= 1 }
];
const BY_ID = Object.fromEntries(TITLES.map((t) => [t.id, t]));

// ── 저장 ─────────────────────────────────────────────────────────────
const store = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
let dirty = 0;
const persist = () => { dirty = 0; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const touch = () => { if (!dirty) dirty = setTimeout(persist, 1500); };
const idOf = (m) => (typeof m === 'string' ? m : m?.id);
const rec = (id) => (store[id] || (store[id] = { s: {}, e: {} }));

function statsOf(id) {
  const g = G(), r = store[id] || { s: {}, e: {} };
  const s = Object.assign({ tasks: 0, errors: 0, long: 0, night: 0, waits: 0, streak: 0, best: 0, kill: 0, boss_kill: 0, injured: 0, healed: 0, spar_win: 0, spar_streak: 0, tourney_win: 0, guest_served: 0, quest: 0, quest_s: 0 }, r.s);
  const m = g?.members.get(id);
  s.train = m ? g.train?.level?.(m) || 0 : 0;
  s.friend = g?.social?.bestFriend?.(id)?.points || 0;
  return s;
}

// ── 판정·획득 ────────────────────────────────────────────────────────
const seen = new Set();
const queue = [];
function evaluate(id, silent) {
  const s = statsOf(id), r = rec(id);
  for (const t of TITLES) {
    if (r.e[t.id] || !t.ok(s)) continue;
    r.e[t.id] = Date.now() + (silent ? 0 : 0);
    touch();
    if (!silent) queue.push({ id, tid: t.id });
  }
}
function record(memberId, stat, n = 1, kind) {
  const id = idOf(memberId);
  if (!id || !stat) return;
  const s = rec(id).s;
  n = +n || 0;
  if (stat === 'spar_streak') s.spar_streak = Math.max(s.spar_streak || 0, n);
  else {
    s[stat] = (s[stat] || 0) + n;
    if (stat === 'kill' && kind) s['kill:' + kind] = (s['kill:' + kind] || 0) + n;
    else if (stat.startsWith('kill:')) s.kill = (s.kill || 0) + n;
  }
  touch();
  evaluate(id, !seen.has(id));
}
const earned = (m) => {
  const r = store[idOf(m)];
  return r ? Object.keys(r.e).filter((k) => BY_ID[k]).map((k) => ({ ...BY_ID[k], at: r.e[k] })) : [];
};
const list = (m) => earned(m).sort((a, b) => b.t - a.t || b.at - a.at);
const of = (m) => list(m)[0] || null;
const tagHTML = (m) => { const t = of(m); return t ? `<span class="tt t${t.t}" title="칭호: ${t.name} (${t.hint})">${t.name}</span>` : ''; };

// ── 작업 기록(onState 비교) ──────────────────────────────────────────
const prev = new Map(); // id → { c, start }
const cls = (m) => {
  const a = m.data || {};
  if (m.status === 'error') return 'error';
  if (m.status === 'waiting' || /^waiting/.test(a.runStatus || '')) return 'waiting';
  if (m.status === 'working') return 'working';
  return 'rest';
};
const isDone = (a) => a.runStatus === 'completed' || a.state === 'celebrating';
function demoSeed(id, i) {
  if (store[id]) return;
  const r = rec(id), k = i % 3;
  r.s = k === 0 ? { tasks: 27, night: 5, best: 11, streak: 3, errors: 2 } : k === 1 ? { tasks: 6, errors: 11, waits: 6 } : { tasks: 1 };
  touch();
}
function onState(roster) {
  const g = G();
  if (!g) return;
  (roster || []).forEach((a, i) => {
    const m = g.members.get(a.id);
    if (!m) return;
    if (DEMO) demoSeed(a.id, i);
    const c = cls(m), p = prev.get(a.id), r = rec(a.id), s = r.s;
    const start = Date.parse(a.runStartedAt || a.startedAt || '') || (p && p.c !== 'rest' ? p.start : Date.now());
    if (p) {
      if (p.c !== 'rest' && p.c !== 'error' && c === 'rest' && isDone(a)) {
        s.tasks = (s.tasks || 0) + 1;
        s.streak = (s.streak || 0) + 1; s.best = Math.max(s.best || 0, s.streak);
        if (g.daynight?.isNight?.()) s.night = (s.night || 0) + 1;
        if (Date.now() - p.start > LONG_MS) s.long = (s.long || 0) + 1;
        touch();
      }
      if (p.c !== 'waiting' && c === 'waiting') { s.waits = (s.waits || 0) + 1; touch(); }
      if (p.c !== 'error' && c === 'error') { s.errors = (s.errors || 0) + 1; s.streak = 0; touch(); }
    }
    prev.set(a.id, { c, start });
    evaluate(a.id, !seen.has(a.id)); // 처음 보는 길드원의 기존 칭호는 조용히 붙인다
    seen.add(a.id);
  });
}

// ── 화면: 획득 배너 + 반짝이 ─────────────────────────────────────────
const banners = [];
let nextAt = 0;
function update(dt, now) {
  if (queue.length && now > nextAt && banners.length < 3) {
    const q = queue.shift(), m = G().members.get(q.id), t = BY_ID[q.tid];
    if (m && t) {
      banners.push({ m, t, t0: now });
      nextAt = now + 1200;
      G().feed?.push({ text: `${G().charName(m.data)} 칭호 획득: ${t.name}`, kind: 'level', memberId: q.id, notable: t.t === 3 });
    }
  }
  popupUpdate(now);
}
function spark(ctx, x, y, u, col) { // 십자 반짝이
  ctx.fillStyle = col;
  ctx.fillRect(x - u, y, 3 * u, u); ctx.fillRect(x, y - u, u, 3 * u);
}
function drawUI(t, now) {
  const g = G();
  if (!banners.length) return;
  const ctx = g.ctx, u = Math.max(1, Math.round(g.dpr));
  ctx.textBaseline = 'top';
  for (let i = banners.length - 1; i >= 0; i--) {
    const b = banners[i], age = (now - b.t0) / 1000, life = 3.6;
    if (age > life || !b.m.id) { banners.splice(i, 1); continue; }
    const col = TIER_COL[b.t.t];
    const text = `칭호 획득: ${b.t.name}`;
    ctx.font = g.tagFont(12);
    const tw = Math.ceil(ctx.measureText(text).width), pad = 4 * u, w = tw + pad * 2, h = 12 * u + pad * 2;
    const p = g.screenOf(b.m.x, g.headTop(b.m) - 4);
    const rise = Math.min(1, age / 0.3), x = Math.round(p.x - w / 2), y = Math.round(p.y - 30 * g.dpr - h - (1 - rise) * -8 * u - Math.min(age, 2) * 3 * u);
    ctx.globalAlpha = age > life - 0.4 ? Math.max(0, (life - age) / 0.4) : 1;
    ctx.fillStyle = col; ctx.fillRect(x - u, y - u, w + 2 * u, h + 2 * u); // 1px 테두리
    ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col; ctx.fillRect(x + u, y + u, w - 2 * u, u); // 윗줄 하이라이트
    ctx.fillText(text, x + pad, y + pad);
    const cx = x + w / 2, cy = y + h / 2;
    for (let k = 0; k < 5; k++) { // 둘레를 도는 반짝이
      const ph = age * 2.2 + k * 1.26, on = Math.floor(ph * 3 + k) % 3 !== 0;
      if (!on) continue;
      spark(ctx, Math.round(cx + Math.cos(ph) * (w / 2 + 3 * u)), Math.round(cy + Math.sin(ph) * (h / 2 + 3 * u)), u, k % 2 ? '#fff6d0' : '#f2c14e');
    }
  }
  ctx.globalAlpha = 1;
}

// ── 정보 쪽지(interact.js의 .ia-pop)에 칭호 줄 덧붙이기 ───────────────
let popAt = 0;
function popupUpdate(now) {
  if (now < popAt) return;
  popAt = now + 300;
  const pop = document.querySelector('.ia-pop');
  if (!pop || pop.hidden) return;
  const g = G(), nm = pop.querySelector('.ia-name')?.textContent;
  let m = null;
  for (const o of g.members.values()) if (g.charName(o.data) === nm) { m = o; break; }
  let box = pop.querySelector('.ia-title');
  if (!box) { box = document.createElement('div'); box.className = 'ia-title'; pop.querySelector('.ia-meta')?.after(box); }
  if (!m) { box.innerHTML = ''; return; }
  const have = list(m), got = new Set(have.map((t) => t.id));
  const hidden = TITLES.filter((t) => !got.has(t.id));
  const html = have.length
    ? `<span class="k">칭호</span>` + have.map((t) => `<span class="tt t${t.t}" title="${t.hint}">${t.name}</span>`).join('') + (hidden.length ? `<span class="tt t0" title="아직 모르는 칭호 ${hidden.length}개">??? ×${hidden.length}</span>` : '')
    : `<span class="k">칭호</span><span class="tt t0">아직 없음 · ??? ×${hidden.length}</span>`;
  if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
}

// ── 스타일(작게 1px 테두리 도트 풍) ──────────────────────────────────
if (!document.querySelector('style[data-titles-css]')) {
  const st = document.createElement('style');
  st.dataset.titlesCss = '1';
  st.textContent = `
.tt { display: inline-block; flex: none; font-size: 11px; line-height: 1; padding: 2px 4px; border: 1px solid #2a2420; border-radius: 0; white-space: nowrap; font-weight: 400; letter-spacing: 0; }
.tt.t1 { background: #efe6d2; color: #2a2420; }
.tt.t2 { background: #3aa6a0; color: #fdf8ea; border-color: #1b5c58; }
.tt.t3 { background: #f2c14e; color: #2a2420; border-color: #8a5a14; box-shadow: 0 0 0 1px #fff0b8 inset; }
.tt.t0 { background: transparent; color: #a79d8c; border-style: dashed; border-color: #a79d8c; }
.top .tt { margin-left: 4px; align-self: center; max-width: 9em; overflow: hidden; text-overflow: ellipsis; }
.ia-title { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; margin-top: 3px; }
.ia-title .k { font-size: 11px; color: var(--ink-soft, #6b6254); margin-right: 2px; }
`;
  document.head.appendChild(st);
}

const plugin = { name: 'titles', onState, update, drawUI };
function expose() {
  const g = G();
  if (!g) return;
  g.titles = { record, of, list, all: () => TITLES.map(({ ok, ...t }) => t), stat: (m, k) => statsOf(idOf(m))[k], tagHTML, TITLES };
}
addEventListener('pagehide', persist);
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });
export default plugin;
