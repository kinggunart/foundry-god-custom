// 혼잣말 플러그인: 일하는 길드원이 "실제 작업 내용"을 넣은 한 줄을 가끔 중얼거린다. 전부 손으로 쓴 한국어 템플릿(AI·네트워크 호출 없음).
// - 주제: m.data.activity.label을 짧게 다듬은 것(경로·긴 해시/키처럼 보이는 문자열은 버리고, 없으면 제목 → '이 의뢰').
// - 단계: 시작 / 중간 / 방금 끝남(done) / 오류 / 확인 요청. 끝남·오류·확인 요청은 GUILD.feed에도 남긴다.
// - 한 길드원당 25~40초에 한 번, 화면 위 작업 말풍선은 동시에 2개까지. 이미 말풍선이 떠 있으면 건드리지 않는다.
// - 시험용: ?talk=fast (간격 1/8), 공개: GUILD.talk = { say(m, phase?), topicOf(m), clean(text) }

const G = () => window.GUILD;
const FAST = new URLSearchParams(location.search).get('talk') === 'fast';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const GAP = () => (FAST ? rnd(3000, 5000) : rnd(25000, 40000));
const SHOW_MS = FAST ? 3600 : 3400;
const MAX_ON_SCREEN = 2;

// ── 템플릿 ({t} = 주제). 주제 뒤에 조사를 붙이지 않도록 늘 띄어 쓴다. ──
const T = {
  start: ['{t}… 어디부터 보지', '좋아, {t} 시작!', '{t} 한번 볼까', '자, {t} 들어간다', '{t}부터 차근차근', '일단 {t} 파악부터', '{t}, 가볍게 시작해 볼까', '오늘의 첫 일감, {t}'],
  mid: ['{t} 거의 다 왔다', '흠, {t} 이 부분 수상한데', '{t} 슬슬 감이 온다', '{t} 이거 생각보다 깊네', '조금만 더, {t}', '{t} 여기 꼬였네… 풀어 보자', '{t} 순조롭다', '{t} 한 줄만 더 확인하고'],
  done: ['{t} 끝! 한숨 돌리자', '{t} 마무리! 수고했다 나', '{t} 완료~ 커피 한잔 해야지', '해냈다, {t} 끝!', '{t} 통과! 이제 좀 쉬자', '후우, {t} 겨우 끝냈네', '{t} 깔끔하게 끝났다', '{t} 처리 완료, 퇴근 각이다'],
  error: ['으악, {t} 터졌다…', '{t} 왜 이러는 거야', '아니 {t} 갑자기 왜…', '{t} 에러다… 침착하자', '{t} 망했다 다시 보자', '앗, {t} 또 터졌어', '{t} 이거 누가 건드렸지', '{t} 빨간 불 들어왔다'],
  wait: ['{t} 확인 좀 해주세요~', '{t} 여기서 멈췄어요, 봐주세요', '{t} 결정이 필요해요', '{t} 승인만 주시면 바로 갈게요', '저기요, {t} 한 번만 봐주세요', '{t} 답을 기다리는 중…', '{t} 이 방향 맞나요?', '{t} 확인 부탁드려요!']
};
// 직업·종족 말투. 키 = 직업 키 또는 종족 키(직업이 먼저). 한 길드원이 해당하면 35% 확률로 이쪽에서 고른다.
const FLAVOR = {
  knight: { start: ['{t}, 임무를 개시한다', '{t}, 성실히 임하겠습니다'], mid: ['{t}, 방심은 금물이다', '{t}, 절반은 넘었습니다'], done: ['{t} 임무 완수!', '{t} 완료했습니다, 길드장님'], error: ['면목없습니다, {t} 실패입니다…', '{t}, 불찰이었습니다'], wait: ['{t} 승인을 청하옵니다', '{t}, 명령을 기다립니다'] },
  bard: { start: ['♪ {t} 시작한다~', '{t}, 신나게 가보자!'], mid: ['{t} 흥얼흥얼~ 거의 끝!', '라라라~ {t} 순항 중'], done: ['{t} 끝났다, 한 곡 뽑자!', '짠! {t} 완성~'], error: ['으아악 {t}! 음이 나갔어…', '{t} 불협화음이다…'], wait: ['{t} 박자 좀 맞춰주세요~', '{t}, 관객 반응이 필요해요!'] },
  dwarf: { start: ['{t}? 어디 한번 두들겨 보자', '흥, {t} 해치우지'], mid: ['{t} 아직 멀었나, 쯧', '{t} 단단하구먼'], done: ['{t} 끝났다. 술 한 잔!', '{t} 해치웠다, 허허'], error: ['쯧, {t} 부서졌군', '{t} 이놈이 또 말썽이야'], wait: ['{t} 얼른 봐주쇼', '{t}, 확인이나 해주쇼'] },
  bot: { start: ['{t} 처리 시작', '{t} 연산 개시'], mid: ['{t} 진행률 계산 중', '{t} 이상 징후 감지'], done: ['{t} 처리 완료', '{t} 종료. 대기 모드'], error: ['{t} 오류 코드 발생', '{t} 비상! 재시도 필요'], wait: ['{t} 입력 대기 중', '{t} 사용자 확인 요청'] },
  elf: { start: ['{t}, 별빛이 길을 비추네', '{t} 천천히 시작해 볼까'], mid: ['{t}, 실마리가 보여', '{t} 바람결이 좋아'], done: ['{t} 끝났어, 별이 예쁘네', '{t} 무사히 마쳤다'], error: ['어머, {t} 엉켰네…', '{t} 마력이 흐트러졌어'], wait: ['{t}, 의견을 들려줄래?', '{t} 확인해 줄래요?'] },
  scholar: { start: ['{t}, 문헌부터 살펴보자', '{t} 가설을 세워 보자'], mid: ['{t} 흥미로운 점이 있군', '{t} 근거를 더 모아야겠어'], done: ['{t} 결론 도출!', '{t} 정리 완료'], error: ['{t} 가설이 틀렸나…', '{t} 예상 밖이군'], wait: ['{t} 검토를 부탁드립니다', '{t} 의견을 구합니다'] }
};
const CLASS_FLAVOR = { knight: 'knight', guardian: 'knight', bard: 'bard', scholar: 'scholar', astronomer: 'scholar', mage: 'elf' };
const TRIBE_FLAVOR = { dwarf: 'dwarf', bot: 'bot', elf: 'elf' };
const PHASE_KO = { start: '시작', mid: '진행', done: '완료', error: '오류', wait: '확인 요청' };

// ── 주제 다듬기 ──────────────────────────────────────────────────────
const SECRET = /^(?:[A-Fa-f0-9]{12,}|[A-Za-z0-9+/_=-]{20,}|(?:sk|pk|ghp|gho|xox[a-z]|AKIA|AIza)[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9._-]{10,})$/;
const PATHY = /[\\/]|^[A-Za-z]:|^~|\.[A-Za-z0-9]{1,5}$|^https?:|^www\./;
function clean(text) {
  let s = String(text ?? '').replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, ' ');
  const words = s.split(/\s+/).filter(Boolean).filter((w) => !PATHY.test(w) && !SECRET.test(w) && !/^(?:[A-Za-z0-9_-]{3,}\.)+[A-Za-z0-9_-]+$/.test(w));
  s = words.join(' ').replace(/[`"'<>{}()[\]|\\/:;,*#@&^%$=+~_\-–—…·•→]+/g, ' ').replace(/[.!?]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const hangul = /[가-힣]/.test(s), max = hangul ? 10 : 14;
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp >= Math.floor(max / 2) ? cut.slice(0, sp) : cut).trim();
}
function topicOf(m) {
  const a = m?.data || {};
  const g = G();
  // "작업 중", "대기 중" 같은 상태 문구만 있는 라벨은 주제가 못 되니 제목으로 넘어간다
  const gen = /^(?:작업|대기|휴식|실행|처리|진행)\s*중$|^(?:working|idle|running|thinking)$/i;
  for (const raw of [a.activity?.label, a.activity?.detail, a.title]) {
    const c = clean(raw);
    if (c.length >= 2 && !gen.test(c)) return c;
  }
  return g?.ACT_LABEL?.[m?.spot?.act] && m?.status === 'rest' ? clean(g.ACT_LABEL[m.spot.act]) : '이 의뢰';
}

// ── 한 줄 만들기 ──────────────────────────────────────────────────────
function flavorKey(m) {
  const g = G();
  const cls = String(m.key || '').split('_')[1];
  return CLASS_FLAVOR[cls] || TRIBE_FLAVOR[g.tribeOf?.(m)?.id] || null;
}
function lineFor(m, phase) {
  const topic = topicOf(m);
  const fk = flavorKey(m);
  const pool = fk && FLAVOR[fk]?.[phase] && Math.random() < 0.35 ? FLAVOR[fk][phase] : T[phase];
  const line = pick(pool).replace(/\{t\}/g, topic);
  return line.length > 30 ? line.slice(0, 29) + '…' : line;
}

// ── 상태 추적 ─────────────────────────────────────────────────────────
const track = new Map(); // id → { status, label, startedAt, nextAt, pending }
const bubbles = new Map(); // id → { text, until, phase }

function onScreenCount(now) { let n = 0; for (const b of bubbles.values()) if (now < b.until) n++; return n; }
function busyWithBubble(m, now) {
  const g = G();
  if (m.chatter && now < m.chatter.until) return true;
  if (g.social?.saying?.(m.id)) return true;
  if (m._social && g.social?.scenes?.some((s) => s.id === m._social && s.phase === 'play')) return true;
  return false;
}
function show(m, phase, now, force = false) {
  if (bubbles.has(m.id) && now < bubbles.get(m.id).until) return false;
  if (!force && (onScreenCount(now) >= MAX_ON_SCREEN || busyWithBubble(m, now))) return false;
  if (force && onScreenCount(now) >= MAX_ON_SCREEN + 1) return false;
  const text = lineFor(m, phase);
  bubbles.set(m.id, { text, until: now + SHOW_MS, phase });
  const t = track.get(m.id);
  if (t) t.nextAt = now + GAP();
  const feedKind = { done: 'done', error: 'error', wait: 'waiting' }[phase];
  if (feedKind) G().feed?.push({ text: `${G().charName(m.data)}: ${text}`, kind: feedKind, memberId: m.id });
  return true;
}

export default {
  name: 'talk',
  update(dt, nowMs) {
    const g = G();
    for (const [id, b] of bubbles) if (nowMs > b.until || !g.members.has(id)) bubbles.delete(id);
    for (const m of g.members.values()) {
      if (m.leaving || m.fade < 1) continue;
      let t = track.get(m.id);
      const label = String(m.data.activity?.label || '');
      if (!t) { t = { status: m.status, label, startedAt: nowMs, nextAt: nowMs + (FAST ? 1500 : rnd(4000, 12000)), pending: null }; track.set(m.id, t); }
      if (m.status !== t.status) {
        const prev = t.status;
        t.status = m.status; t.label = label; t.startedAt = nowMs;
        if (m.status === 'working') t.nextAt = nowMs + (FAST ? 1200 : rnd(2500, 7000));
        const ph = m.status === 'error' ? 'error' : m.status === 'waiting' ? 'wait' : (m.status === 'rest' && prev === 'working') ? 'done' : null;
        if (ph) t.pending = { ph, at: nowMs + 400, until: nowMs + 6000 }; // 상태 변화 대사는 잠깐 뒤 우선 시도(최대 6초)
      } else if (m.status === 'working' && label !== t.label) {
        t.label = label; t.startedAt = nowMs; t.nextAt = Math.min(t.nextAt, nowMs + (FAST ? 1200 : rnd(3000, 8000)));
      }
      if (t.pending) {
        if (nowMs > t.pending.until) t.pending = null;
        else if (nowMs >= t.pending.at && show(m, t.pending.ph, nowMs, true)) t.pending = null;
        continue;
      }
      if (m.status === 'working' && m.atSpot && nowMs >= t.nextAt) {
        const age = nowMs - t.startedAt;
        const phase = age < (FAST ? 6000 : 45000) ? 'start' : 'mid';
        if (!show(m, phase, nowMs)) t.nextAt = nowMs + rnd(2000, 5000); // 자리가 없으면 곧 다시 시도
      }
    }
    for (const id of [...track.keys()]) if (!g.members.has(id)) track.delete(id);
  },
  drawUI(t, nowMs) {
    const g = G();
    const scale = g.scale;
    for (const [id, b] of bubbles) {
      const m = g.members.get(id);
      if (!m || m.fade < 0.5 || nowMs > b.until) continue;
      if (scale < 1) continue; // 많이 멀리서 보면 글자가 뭉개져 생략
      const p = g.screenOf(m.x, g.headTop(m));
      // 이미 떠 있는 "작업 중/확인 필요" 핵심 말풍선 위로 한 칸 올려서 겹치지 않게
      const core = nowMs < m.celebrateUntil || m.status === 'waiting' || m.status === 'error' || (m.status === 'working' && m.atSpot);
      const off = core ? Math.round(26 * g.dpr) : 0;
      g.drawBubble(p.x, p.y - off, b.text, b.phase === 'error' ? 'error' : b.phase === 'wait' ? 'waiting' : 'chat');
    }
  },
  onState() {}
};

// 시험·다른 모듈용 핸들 (모듈이 불러와질 때 GUILD가 이미 있다)
if (window.GUILD) window.GUILD.talk = {
  clean, topicOf,
  say(m, phase = 'mid') { const x = typeof m === 'string' ? G().members.get(m) : m; return x ? show(x, phase, G().now(), true) : false; },
  lineFor, bubbles, phases: PHASE_KO
};
