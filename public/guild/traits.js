// 성격 플러그인: 길드원마다 성격 하나(칭호처럼 카드에 붙는다)와 나이·성별이 id 해시로 고정된다. (AI·네트워크 호출 없음, 정해진 대사만)
// 공개: GUILD.traits = { of(m), list, profile(m), tagHTML(m), pickSpot(m, options), lines(m, base), chatMul, stayMul, speedMul, healMul, raidBonus, sparIndex }
// 성격은 "조금 더 그렇게 하는" 정도의 쏠림일 뿐 억지로 시키지 않는다. 새로고침해도 같다(id 해시).
const G = () => window.GUILD;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const idOf = (m) => (typeof m === 'string' ? m : m?.id);

// share = 쉴 자리를 고를 때 이 성격이 좋아하는 곳으로 먼저 기우는 확률(0.2~0.3). act/room은 좋아하는 자리.
// raid = 습격 때 먼저 나서는 정도(+ 앞장 / - 뒤로), heal = 부상 회복 배율, stay = 한 자리에 머무는 시간 배율,
// speed = 걸음 배율, chat = 말 거는 간격 배율(작을수록 자주), spar = 대련 구경 가중치
const TRAITS = [
  { id: 'fierce', name: '호전적', hint: '대련 구경을 즐기고 습격에 먼저 달려간다', act: ['spar'], share: 0.3, raid: 3.5, spar: 2.6,
    lines: ['한판 붙을 사람?', '몸이 근질거리는데', '습격 안 오나?', '내가 먼저 간다'], fear: null },
  { id: 'sunny', name: '낙천적', hint: '말이 밝고 다쳐도 조금 빨리 낫는다', room: ['garden', 'lobby'], act: ['garden', 'game'], share: 0.22, heal: 1.25,
    lines: ['어떻게든 되겠지!', '오늘도 좋은 날이야', '하하, 괜찮아 괜찮아', '다 잘될 거야'] },
  { id: 'dogged', name: '집요함', hint: '광석 캐기·운동을 한번 잡으면 오래 한다', act: ['mine', 'gym'], share: 0.28, stay: 1.7,
    lines: ['조금만 더…', '끝을 봐야지', '이거 안 되면 안 돼', '한 번만 더 해보자'] },
  { id: 'steady', name: '우직함', hint: '걸음은 느려도 한 자리를 묵묵히 지킨다', act: ['guard', 'mine'], share: 0.22, stay: 1.45, speed: 0.9,
    lines: ['묵묵히 가자', '말은 필요 없지', '한 걸음씩', '맡은 건 끝까지'] },
  { id: 'timid', name: '겁쟁이', hint: '습격이 오면 뒤로 물러나 몸을 사린다', act: ['nap', 'relax'], room: ['nap'], share: 0.25, raid: -5,
    lines: ['조, 조용히 하자…', '아무 일 없겠지…', '문은 잠갔나?'],
    fear: ['히익!', '으아, 몬스터다!', '나, 난 안 나가!', '숨어야 해…'] },
  { id: 'chatty', name: '수다쟁이', hint: '말을 걸고 떠드는 횟수가 많다', act: ['chat', 'drink'], share: 0.3, chat: 0.5,
    lines: ['있잖아, 내 말 좀 들어봐', '그래서 말인데~', '아 그거 알아? 그거!', '다들 어디 가?'] },
  { id: 'lazy', name: '느긋함', hint: '쉬는 곳에 오래 눌러앉고 서두르지 않는다', act: ['nap', 'relax', 'soak'], share: 0.25, stay: 1.5, speed: 0.94, chat: 1.5,
    lines: ['서두를 거 없잖아', '천천히 해도 돼', '급할 것 없지', '느긋하게 가자'] },
  { id: 'neat', name: '깔끔함', hint: '온천과 씻는 곳을 자주 찾는다', act: ['wash', 'soak'], room: ['bath'], share: 0.32,
    lines: ['먼지 좀 털고 올게', '손부터 씻자', '정리정돈이 먼저지', '반듯한 게 좋아'] },
  { id: 'glutton', name: '먹보', hint: '식당을 가장 자주 찾는다', act: ['eat'], room: ['cafeteria'], share: 0.34,
    lines: ['배고프다…', '오늘 메뉴가 뭐더라', '한 그릇만 더!', '간식 없나?'] },
  { id: 'rival', name: '승부욕', hint: '오락실과 대련장을 기웃거린다', act: ['game', 'spar'], room: ['arcade'], share: 0.28, raid: 1.5, spar: 2.0,
    lines: ['한 판 더, 이번엔 이긴다', '지는 건 싫어', '다시 붙자!', '기록 깨고 만다'] }
];
const BY_ID = Object.fromEntries(TRAITS.map((t) => [t.id, t]));

const cache = new Map();
const of = (m) => { const id = idOf(m); if (!id) return null; if (!cache.has(id)) cache.set(id, TRAITS[hash('trait:' + id) % TRAITS.length]); return cache.get(id); };

// ── 나이·성별: 겉모습(스프라이트)에 맞춘다. 뚜렷하지 않은 종족은 성별을 비워 둔다. ──
const AGE = { // [최소, 최대] 단위는 종족마다
  fox: [17, 42, '세'], otter: [15, 38, '세'], rabbit: [14, 36, '세'],
  elf: [90, 360, '세'], dwarf: [48, 170, '세'], bot: [1, 9, '년차']
};
const GENDER_OF = { // 스프라이트에서 확실한 것만: 수염 난 드워프 = 남, 긴 머리 엘프(마법사·연금술사) = 여, 기계 = 무성
  dwarf: '남', bot: '무성', mage: '여', alchemist: '여'
};
const profCache = new Map();
function profile(m) {
  const id = idOf(m);
  if (!id) return null;
  if (profCache.has(id)) return profCache.get(id);
  const g = G(), mem = typeof m === 'string' ? g?.members.get(m) : m;
  const tribe = g?.tribeOf?.(mem)?.id || 'fox';
  const cls = String(mem?.key || '').split('_')[1] || '';
  const [lo, hi, unit] = AGE[tribe] || AGE.fox;
  const n = lo + (hash('age:' + id) % (hi - lo + 1));
  const gender = GENDER_OF[cls] || GENDER_OF[tribe] || '';
  const age = unit === '년차' ? `제조 ${n}년차` : `${n}세`;
  const p = { age, ageN: n, gender, text: gender ? `${age} · ${gender}` : age };
  if (mem?.key) profCache.set(id, p); // 스프라이트가 정해진 뒤에만 저장
  return p;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tagHTML = (m) => {
  const t = of(m);
  if (!t) return '';
  const p = profile(m);
  return `<span class="trait" title="성격: ${t.name} — ${esc(t.hint)}"><b class="tr-tag">${t.name}</b>${p ? `<i class="tr-prof">${esc(p.text)}</i>` : ''}</span>`;
};

// ── 행동 쏠림 (guild.js · play.js · spar.js가 부른다. 없으면 기본 동작) ──
function pickSpot(m, options) {
  const t = of(m);
  if (!t || !t.share || Math.random() >= t.share) return null;
  const hit = options.filter((s) => (t.act && t.act.includes(s.act)) || (t.room && t.room.includes(s.room)));
  return hit.length ? hit[Math.floor(Math.random() * hit.length)] : null;
}
// 쉴 때 말풍선: 성격 대사를 가끔(약 30%) 섞는다
function lines(m, base) {
  const t = of(m);
  return t && t.lines && Math.random() < 0.3 ? t.lines : base;
}
const mul = (key) => (m) => of(m)?.[key] ?? 1;
const raidBonus = (m) => of(m)?.raid || 0;
function sparIndex(list) { // 구경꾼 후보 중 호전적·승부욕을 더 자주 고른다
  const w = list.map((m) => of(m)?.spar || 1), sum = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return 0;
}

// ── 습격 중 겁쟁이는 몸을 사린다 / 호전적은 큰소리친다 (쉬는 팀원 말풍선만, 행동은 건드리지 않는다) ──
const BRAVE = ['덤벼라!', '다 쓸어주지!', '내 차례다!'];
let nextAt = 0;
function update(dt, now) {
  const g = G();
  if (now < nextAt || !g?.play?.waveActive?.()) return;
  nextAt = now + 1800;
  for (const m of g.members.values()) {
    const t = of(m);
    if (!t || (t.id !== 'timid' && t.id !== 'fierce') || m.leaving || m.status !== 'rest' || m.spot?.kind === 'fight') continue;
    if ((m.chatter && now < m.chatter.until) || Math.random() > 0.25) continue;
    const src = t.id === 'timid' ? t.fear : BRAVE;
    m.chatter = { text: src[Math.floor(Math.random() * src.length)], until: now + 2400 };
    m.nextChat = now + 6000;
  }
}

// ── 선택했을 때 뜨는 쪽지(.ia-pop)에 성격 줄 ──
let popAt = 0;
function popupUpdate(now) {
  if (now < popAt) return;
  popAt = now + 300;
  const pop = document.querySelector('.ia-pop');
  if (!pop || pop.hidden) return;
  const g = G(), nm = pop.querySelector('.ia-name')?.textContent;
  let m = null;
  for (const o of g.members.values()) if (g.charName(o.data) === nm) { m = o; break; }
  let box = pop.querySelector('.ia-trait');
  if (!box) { box = document.createElement('div'); box.className = 'ia-trait'; (pop.querySelector('.ia-title') || pop.querySelector('.ia-meta'))?.after(box); }
  const html = m ? `<span class="k">성격</span>${tagHTML(m)}` : '';
  if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
}

if (!document.querySelector('style[data-traits-css]')) {
  const st = document.createElement('style');
  st.dataset.traitsCss = '1';
  st.textContent = `
.trait { display: inline-flex; flex: none; align-items: stretch; font-size: 11px; line-height: 1; border: 1px solid #1b5c58; background: #fdf8ea; color: #2a2420; white-space: nowrap; }
.trait .tr-tag { font-weight: 400; background: #1f5f63; color: #ffe6a4; padding: 2px 4px; }
.trait .tr-prof { font-style: normal; padding: 2px 4px; color: #836347; }
#members .top .name { flex: none; }
#members .top .team-source { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#members .top .trait { margin-left: 4px; align-self: center; min-width: 0; }
.ia-trait { display: flex; align-items: center; gap: 3px; margin-top: 3px; }
.ia-trait .k { font-size: 11px; color: var(--ink-soft, #6b6254); margin-right: 2px; }
`;
  document.head.appendChild(st);
}

const plugin = { name: 'traits', update: (dt, now) => { update(dt, now); popupUpdate(now); } };
function expose() {
  const g = G();
  if (!g) return;
  g.traits = {
    of, list: TRAITS, profile, tagHTML, pickSpot, lines, sparIndex, raidBonus,
    chatMul: mul('chat'), stayMul: mul('stay'), speedMul: mul('speed'), healMul: mul('heal'), TRAITS, BY_ID
  };
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });
export default plugin;
