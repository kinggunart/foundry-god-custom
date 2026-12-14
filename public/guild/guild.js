// 모험가 플렉서스 본부 — 실제 에이전트 작업 상태를 팀원 시뮬레이션으로 보여 주는 클라이언트.
// 맵·소품·캐릭터 모두 원본 해상도 도트(tools/pixel/*). 정수 배율로만 확대해서 도트가 뭉개지지 않게 그린다.
import { loadWorld, BASE } from './tileworld.js';
import { statusOf, rosterFrom, currentRoster, safeText } from '/simulation-state.js';
import { recordActivity, growthFor } from '/character-growth.js';

const $ = (id) => document.getElementById(id);
const DEMO = new URLSearchParams(location.search).get('demo');
const GROWTH_KEY = DEMO ? 'foundry_demo_growth_v1' : 'foundry_character_growth_v1';
const CLASS_KEY = DEMO ? 'guild_demo_class_v1' : 'guild_class_v1';
const DONE_KEY = DEMO ? 'guild_demo_done_v1' : 'guild_done_v1';
const MAX_VISIBLE = 16;
const MIN_RESIDENTS = 12;
const MIN_PER_RACE = { codex: 3, gemini: 3 }; // 지피티(코덱스)·제미나이 세션이 없어도 이만큼은 쉬는 길드원으로 둔다 // 기본으로 본부에서 생활하는 인원(최근 세션이 적으면 예전 세션으로 채움)
const SPEED = 1.6; // 타일/초
const MAX_Z = 6;

// 회사(길드)마다 종족 둘, 종족마다 직업 셋. classes = [직업 키, 직업 이름, 종족 키] (직업 키는 전체에서 하나뿐)
// name은 예전 코드 호환용(첫 종족 이름). 팀원 한 명의 종족 이름은 tribeOf(m).name을 쓴다.
const RACE = {
  claude: { name: '여우족', tribes: { fox: '여우족', otter: '수달족' }, classes: [
    ['architect', '설계사', 'fox'], ['knight', '기사', 'fox'], ['scholar', '학자', 'fox'],
    ['scribe', '서기', 'otter'], ['bard', '음유시인', 'otter'], ['navigator', '항해사', 'otter']] },
  gemini: { name: '별빛 엘프', tribes: { elf: '별빛 엘프', rabbit: '달토끼족' }, classes: [
    ['mage', '마법사', 'elf'], ['ranger', '레인저', 'elf'], ['alchemist', '연금술사', 'elf'],
    ['photographer', '사진사', 'rabbit'], ['courier', '전령', 'rabbit'], ['astronomer', '천문학자', 'rabbit']] },
  codex: { name: '에메랄드 기계족', tribes: { bot: '에메랄드 기계족', dwarf: '드워프 기술자' }, classes: [
    ['guardian', '수호자', 'bot'], ['gunner', '총잡이', 'bot'], ['mechanic', '정비공', 'bot'],
    ['smith', '대장장이', 'dwarf'], ['miner', '광부', 'dwarf'], ['engineer', '엔지니어', 'dwarf']] }
};
const CLASS_LABEL = Object.fromEntries(Object.values(RACE).flatMap((r) => r.classes.map(([k, l]) => [k, l])));
// 직업 키 → { id, name, race } (종족)
const CLASS_TRIBE = Object.fromEntries(Object.entries(RACE).flatMap(([race, r]) => r.classes.map(([k, , t]) => [k, { id: t, name: r.tribes[t], race }])));
// 스프라이트 키('claude_scribe') 또는 팀원 객체(m.key)로 종족 찾기
function tribeOfKey(key) { return CLASS_TRIBE[String(key || '').split('_')[1]] || null; }
function tribeOf(m) { return tribeOfKey(m?.key) || (m?.race && RACE[m.race] ? { id: Object.keys(RACE[m.race].tribes)[0], name: RACE[m.race].name, race: m.race } : null); }
// 희귀도(별): 처음 종족 = 1성, 새 종족 = 2성(희귀). 3성은 앞으로 나올 전설 종족 자리.
const TRIBE_STARS = { fox: 1, elf: 1, bot: 1, otter: 2, rabbit: 2, dwarf: 2 };
function starsOf(m) { return TRIBE_STARS[tribeOf(m)?.id] || 1; }
const starBadge = (n) => `<span class="rk star star-${n}" title="희귀도 ${n}성">${'<i></i>'.repeat(n)}</span>`;

const BUSY_ACTS = new Set(['mine', 'gym', 'game', 'garden']);
const ACT_LABEL = {
  drink: '한 잔 하는 중', chat: '수다 떠는 중', soak: '온천욕 중', wash: '씻는 중', serve: '바 지키는 중', relax: '쉬는 중', read: '책 읽는 중',
  board: '게시판 보는 중', plan: '작전 구경 중', guard: '경비 서는 중', throne: '왕좌에서 휴식', pray: '수정에 기도 중',
  mine: '광석 캐는 중', eat: '밥 먹는 중', gym: '운동하는 중', nap: '침대에서 쉬는 중', tree: '트리 구경 중', spar: '대련 구경 중', game: '오락하는 중', garden: '정원 가꾸는 중'
};
const CHATTER = {
  drink: ['한 잔 더!', '오늘 의뢰 고생했어', '캬~ 이 맛이지', '마스터, 여기 하나 더!'],
  chat: ['그 던전 들어봤어?', '다음 의뢰 뭐 받지', '하하하!', '어제 그 버그 말이야…'],
  soak: ['아 시원하다~', '피로가 풀린다…', '온천 최고', '조금만 더 있을래'],
  relax: ['잠깐 쉬자', '후아~', '졸려…', '오늘도 무사히'],
  read: ['이 마법서 흥미롭네', '음… 그렇군', '메모해 둬야지'],
  board: ['새 의뢰 없나?', '보상 좋은 거 없나', '이거 재밌겠다'],
  plan: ['다음 작전은…', '여기로 돌아가면', '흠, 좋아'],
  guard: ['이상 무!', '오늘도 평화롭군', '누구냐!'],
  throne: ['길드는 평화롭군', '모두 수고가 많다', '흠흠'],
  pray: ['수정의 가호를…', '반짝반짝', '좋은 기운이 느껴져'],
  mine: ['영차!', '오, 반짝인다', '광석 한 덩이 추가', '곡괭이가 무겁네'],
  eat: ['오늘 메뉴 좋다', '냠냠', '한 그릇 더!', '배부르다~'],
  gym: ['하나, 둘!', '근육이 자란다', '땀 난다', '한 세트 더!'],
  nap: ['쿨…', '5분만…', '음냐음냐'],
  game: ['신기록이다!', '한 판만 더', '으악 졌다', '이번엔 이긴다'],
  garden: ['꽃이 폈네', '물 줘야지', '향기 좋다'],
  wash: ['개운하다~', '흥얼흥얼♪', '물 따뜻하다'],
  serve: ['어서 와!', '오늘은 뭘로?', '한 잔 줄까?']
};
// 좋아하는 곳: 팀원 id 해시로 고정(새로고침해도 같음). 쉴 때 이 방 자리를 조금 더 자주 고른다.
const FAV_ROOMS = [['cafeteria', '식당'], ['gym', '체력단련실'], ['bath', '온천'], ['nap', '양호실'], ['arcade', '오락실'], ['garden', '정원'], ['lobby', '로비']];
const FAV_LINES = {
  cafeteria: ['역시 밥은 여기지', '오늘도 식당이 최고'], gym: ['역시 여기가 좋아', '운동은 여기서'], bath: ['온천 최고', '역시 여기가 좋아'],
  nap: ['여기가 제일 편해', '역시 침대가 최고'], arcade: ['역시 오락실이지', '여기가 내 자리'], garden: ['정원이 제일 좋아', '역시 여기가 좋아'], lobby: ['역시 로비가 좋아', '여기가 마음 편해']
};
const FAV_SHARE = 0.38; // 쉬는 자리 고를 때 좋아하는 방으로 먼저 기우는 확률(나머지는 기존 분산 규칙)
function favRoomOf(m) {
  if (!m._fav) {
    const have = FAV_ROOMS.filter(([id]) => WORLD?.rooms?.some((r) => r.id === id));
    m._fav = have.length ? have[hash('fav:' + m.id) % have.length] : [null, ''];
  }
  return m._fav;
}
const STATUS_CHIP = {
  working: ['working', '» 행동 중'], waiting: ['waiting', '! 확인 필요'], error: ['error', '✕ 오류'],
  rest: ['rest', 'z 휴식'], done: ['done', '✓ 완료']
};

// ── 저장 데이터 ───────────────────────────────────────────────────────
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const growth = load(GROWTH_KEY, {});
const classMap = load(CLASS_KEY, {});
const todayStr = () => new Date().toLocaleDateString('sv-SE');
let doneLog = load(DONE_KEY, { date: todayStr(), keys: [] });

// ── 캔버스·카메라 ──────────────────────────────────────────────────────
const cv = $('world');
const ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
let WORLD = null;
const MAP = { w: 1440, h: 830 };
const cam = { x: MAP.w / 2, y: MAP.h / 2, z: 1, tx: null, ty: null, userZoomed: false };
// ── 플러그인(몬스터·이벤트·상호작용 등 별도 모듈) ─────────────────────
// 훅: update(dt, nowMs, t) · drawWorld(t, nowMs)[월드 좌표, 정적 스프라이트 뒤] · drawUI(t, nowMs)[화면 좌표]
//     pointerdown(e, pos) → true면 카메라 드래그 대신 플러그인이 가져감 · pointermove(e, pos) · pointerup(e, pos) · onState(roster)
// actors: 깊이 정렬에 끼워 그릴 것 { gx, gy, x, y, draw(t, nowMs) } (x,y = 맵 px, 발 위치)
const PLUGINS = [];
const ACTORS = new Set();
const hook = (name, ...args) => { for (const p of PLUGINS) { try { p[name]?.(...args); } catch (err) { console.error(`플러그인 ${p.name || ''}.${name} 오류`, err); } } };
let fitZ = 1;
const LAND_W = 1600, LAND_H = 950; // 첫 화면에 들어올 맵 넓이(맵 px)

const isMobile = () => innerWidth <= 760;
function viewBox() {
  const side = isMobile() ? 0 : 328 + 20;
  const top = isMobile() ? 108 : 60;
  const bottom = isMobile() ? 48 : 10;
  return { cx: (W - side) / 2, cy: top + (H - top - bottom) / 2, w: W - side - 20, h: H - top - bottom - 20 };
}
function computeFit() {
  const v = viewBox();
  const f = Math.min((v.w * dpr) / MAP.w, (v.h * dpr) / MAP.h);
  // 0.8배 이상이면 1배로 그린다(가장자리 빈 공간만 살짝 잘림). 도트가 뭉개지지 않게 하기 위함.
  fitZ = f >= 1 ? Math.floor(f + 0.12) : f >= 0.8 ? 1 : Math.max(0.25, f);
}
// 첫 화면: 로비의 FLEXUS 글자(map.json landing, 없으면 로비 가운데)를 정수 배율로 크게. 나머지는 잘려도 된다.
function landView() {
  if (!WORLD) return { x: MAP.w / 2, y: MAP.h / 2, z: fitZ };
  let L = WORLD.landing;
  if (!L) { const r = WORLD.rooms.find((q) => q.id === 'lobby'); if (r) L = { gx: (r.x0 + r.x1) / 2, gy: (r.y0 + r.y1) / 2 }; }
  if (!L) return { x: MAP.w / 2, y: MAP.h / 2, z: fitZ };
  const [x, y] = WORLD.toScreen(L.gx, L.gy);
  const v = viewBox();
  // 평소 화면은 멀리서: 맵 약 LAND_W×LAND_H(맵 px)가 들어오는 배율. 정수배, 1배로도 좁으면 0.5배(2:1 축소)
  const f = Math.min((v.w * dpr) / LAND_W, (v.h * dpr) / LAND_H);
  const z = Math.max(fitZ, f >= 1 ? Math.floor(f) : f >= 0.8 ? 1 : 0.5);
  return { x, y, z };
}
function resize() {
  dpr = window.devicePixelRatio || 1;
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  computeFit();
  if (!cam.userZoomed) { const l = landView(); cam.z = l.z; cam.x = l.x; cam.y = l.y; }
  updateZoomLabel();
}
function origin() {
  const v = viewBox();
  return { ox: Math.round(v.cx * dpr - cam.x * cam.z), oy: Math.round(v.cy * dpr - cam.y * cam.z) };
}
function toWorld(cssX, cssY) {
  const { ox, oy } = origin();
  return { x: (cssX * dpr - ox) / cam.z, y: (cssY * dpr - oy) / cam.z };
}
function clampCam() {
  const O = WORLD?.outer;
  if (!O) { cam.x = Math.max(0, Math.min(MAP.w, cam.x)); cam.y = Math.max(0, Math.min(MAP.h, cam.y)); return; }
  // 맵 밖 바깥 땅(outer)이 있으면: 맵 끝에서 E만큼 더 갈 수 있고, 화면이 바깥 땅 그림 끝 너머는 보이지 않게
  const v = viewBox(), z = cam.z, E = 160;
  const fit = (c, lo, hi, a, b, max) => { const l = Math.max(lo + a, -E), h = Math.min(hi - b, max + E); return l <= h ? Math.max(l, Math.min(h, c)) : (lo + a + hi - b) / 2; };
  cam.x = fit(cam.x, O.x, O.x + O.w, (v.cx * dpr) / z, (cv.width - v.cx * dpr) / z, MAP.w);
  cam.y = fit(cam.y, O.y, O.y + O.h, (v.cy * dpr) / z, (cv.height - v.cy * dpr) / z, MAP.h);
}
function setZoom(z, anchorCss) {
  const nz = Math.max(Math.min(fitZ, 1), Math.min(MAX_Z, z));
  if (nz === cam.z) return;
  if (anchorCss) {
    const before = toWorld(anchorCss.x, anchorCss.y);
    cam.z = nz;
    const after = toWorld(anchorCss.x, anchorCss.y);
    cam.x += before.x - after.x; cam.y += before.y - after.y;
  } else cam.z = nz;
  cam.userZoomed = true;
  clampCam();
  updateZoomLabel();
}
const zoomStep = (dir) => {
  if (dir > 0) return cam.z < 1 ? 1 : Math.floor(cam.z) + 1;
  return cam.z > 1 ? Math.ceil(cam.z) - 1 : fitZ;
};
function updateZoomLabel() {
  const z = cam.z / dpr;
  $('zoomLabel').textContent = `×${z >= 1 ? +z.toFixed(z % 1 ? 1 : 0) : z.toFixed(2)}`;
}

// ── 이미지 ────────────────────────────────────────────────────────────
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; });
let bgImg = null;
const staticImg = {};
const sprites = {}; // 직업 키 → { img }
// 팀원 스프라이트: v5(36×36 프레임, 원본 도트 크기 그대로) — v1은 /assets/guild/px/chars/ 에 보존
const CHAR_DIR = '/assets/guild/px/chars_v5/';
const CS = Math.max(1, Math.min(3, +new URLSearchParams(location.search).get('cs') || 2)); // 캐릭터 배율(정수): 도트 1칸 = 맵 2칸
const HEAD_ROW = 5; // 프레임 안 머리 꼭대기 줄
let CH = { frameW: 36, frameH: 36, foot: [18, 29], frames: [], anims: {} };
const FR = {}; // 프레임 이름 → 번호

// ── 팀원 ────────────────────────────────────────────────────────────
const members = new Map(); // id → 팀원
let roster = [];
let initialized = false;
let throneId = null;
let hovered = null, focused = null;
const particles = [];
const reserved = new Map(); // spotId → memberId

function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const pick = (arr, seed) => arr[(seed ?? Math.floor(Math.random() * 1e9)) % arr.length];

function raceOf(a) { return RACE[a.provider] ? a.provider : 'codex'; }
// v3: 회사(종족)마다 자기 길드 방이 있다. 일하는 팀원은 자기 방에서만 일한다.
const GUILD_ROOM = { claude: 'claude', gemini: 'gemini', codex: 'gpt' };
function guildRoom(m) {
  const id = GUILD_ROOM[raceOf(m.data || m)];
  return WORLD?.rooms?.some((r) => r.id === id) ? id : null; // v2 맵(방 없음)이면 null → 예전 규칙
}
function classFor(a) {
  const race = raceOf(a);
  const saved = classMap[a.id];
  if (saved && saved.startsWith(`${race}_`) && sprites[saved]) return saved;
  // 저장된 직업은 그대로 둔다. 새 팀원만 종족 인원이 적은 쪽 → 그 안에서 직업 인원이 적은 쪽으로 (6직업 고르게)
  const all = RACE[race].classes.map(([k]) => `${race}_${k}`);
  const keys = all.some((k) => sprites[k]) ? all.filter((k) => sprites[k]) : all; // 시트가 아직 없는 직업은 빼고
  const used = Object.fromEntries(keys.map((k) => [k, 0]));
  const tribeN = {};
  for (const m of members.values()) if (m.key in used) { used[m.key]++; const t = tribeOfKey(m.key).id; tribeN[t] = (tribeN[t] || 0) + 1; }
  const h = hash(a.id);
  const order = keys.map((k, i) => ({ k, tn: tribeN[tribeOfKey(k).id] || 0, n: used[k], t: (i + h) % keys.length }))
    .sort((x, y) => x.tn - y.tn || x.n - y.n || x.t - y.t);
  classMap[a.id] = order[0].k;
  save(CLASS_KEY, classMap);
  return order[0].k;
}

// ── 팀원 이름·모델 표시 ─────────────────────────────────────────────
// 캐릭터 이름은 종족별 이름표에서 고르고(겹치지 않게) 저장한다. 어떤 AI인지는 모델 도장으로 따로 보여 준다.
const NAME_KEY = DEMO ? 'guild_demo_names_v1' : 'guild_names_v1';
const NAME_POOL = { // 종족별 이름표
  fox: ['루루', '모카', '호두', '단풍', '코코', '마루', '보리', '토토', '라떼', '밤톨'],
  otter: ['조약', '몽돌', '수수', '도토', '보노', '파도', '두부', '물결', '찰방', '오리'],
  elf: ['세린', '리엘', '아델', '루미', '엘라', '시엘', '노엘', '하린', '유나', '이솔'],
  rabbit: ['달래', '보름', '솜이', '하루', '토리', '설아', '은하', '초롱', '미리', '구름'],
  bot: ['볼트', '너트', '기어', '코일', '비트', '렌치', '피스톤', '칩', '스파크', '로터'],
  dwarf: ['바위', '무쇠', '돌쇠', '구리', '단단', '모루', '석탄', '곰보', '망치', '철수']
};
const MODEL_TAG = { claude: ['m-claude', 'CLAUDE', '#d9733f'], gemini: ['m-gemini', 'GEMINI', '#2f74c8'], codex: ['m-gpt', 'GPT', '#202123'] };
const nameMap = load(NAME_KEY, {});
function charName(a) {
  const key = members.get(a.id)?.key || classMap[a.id];
  const pool = NAME_POOL[tribeOfKey(key)?.id || Object.keys(RACE[raceOf(a)].tribes)[0]];
  if (nameMap[a.id] && pool.includes(nameMap[a.id])) return nameMap[a.id];
  const used = new Set(Object.values(nameMap));
  const h = hash(a.id);
  let nm = null;
  for (let i = 0; i < pool.length; i++) { const c = pool[(h + i) % pool.length]; if (!used.has(c)) { nm = c; break; } }
  if (!nm) nm = `${pool[h % pool.length]}${(h >> 4) % 9 + 2}`;
  nameMap[a.id] = nm;
  save(NAME_KEY, nameMap);
  return nm;
}
const modelOf = (a) => MODEL_TAG[raceOf(a)];
// 진영 아이콘: 실제 앱 로고(SVG 원본 모양 그대로). GPT = 검정 매듭, 클로드 = 주황 별(배경 없음), 제미나이 = 4색 별
const ICON_FILE = { claude: 'claude', gemini: 'gemini', codex: 'gpt' };
const iconImg = {};
for (const [race, f] of Object.entries(ICON_FILE)) { const im = new Image(); im.src = `/guild/icons/${f}.svg`; iconImg[race] = im; }
function iconSVG(race, px = 24) {
  return `<img class="picon" src="/guild/icons/${ICON_FILE[race]}.svg" width="${px}" height="${px}" alt="">`;
}
// 맵 캔버스: SVG를 장치 픽셀 크기로 한 번 그려 두고 재사용(벡터라 어느 배율에서도 매끈)
const iconCache = new Map();
function drawProviderIcon(race, x, y, size) {
  const im = iconImg[race];
  if (!im?.complete || !im.naturalWidth) return;
  const s = Math.round(size), key = race + s;
  let c = iconCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, s, s);
    iconCache.set(key, c);
  }
  ctx.drawImage(c, Math.round(x), Math.round(y));
}
// 의뢰 난이도: 컨텍스트 사용량·오류·협력 인원(하위 에이전트)으로 별 1~5개 → D/C/B/A/S급
const RANKS = ['D', 'C', 'B', 'A', 'S'];
const RANK_DIE = { D: 4, C: 6, B: 8, A: 12, S: 20 }; // 난이도 = 굴리는 주사위
function rankOf(a, m) {
  if (!m || m.status === 'rest') return null;
  const kids = roster.filter((r) => r.parentThreadId === a.id).length;
  let score = (Number(a.contextPct) || 0) / 25;
  if (m.status === 'error') score += 1;
  if (kids) score += Math.min(2, kids * 0.75);
  if (a.isSubagent) score -= 0.5;
  const stars = Math.max(1, Math.min(5, Math.round(score) + 1));
  return { stars, letter: RANKS[stars - 1] };
}

function statusKey(a) { return statusOf(a).key; }
function chipKey(m) {
  const s = m.status;
  if (s === 'rest' && (m.data.state === 'celebrating' || m.data.runStatus === 'completed')) return 'done';
  return s;
}

function createMember(a, spawnAtGate) {
  const key = classFor(a);
  const sp = WORLD.spawn;
  const m = {
    id: a.id, data: a, key, race: raceOf(a), status: statusKey(a),
    gx: spawnAtGate ? sp.exit[0] : sp.tx + 0.5, gy: spawnAtGate ? sp.exit[1] : sp.ty + 0.5, x: 0, y: 0,
    path: [], spot: null, atSpot: false,
    face: 'down', flip: false, fade: spawnAtGate ? 0 : 1,
    leaving: false, holdUntil: 0, wanderAt: 0, celebrateUntil: 0,
    chatter: null, nextChat: performance.now() + 4000 + Math.random() * 12000,
    phase: Math.random() * 10, blinkAt: performance.now() + 1500 + Math.random() * 4000
  };
  syncXY(m);
  members.set(a.id, m);
  return m;
}
function syncXY(m) { const [x, y] = WORLD.toScreen(m.gx, m.gy); m.x = x; m.y = y; }

// ── 자리 배정 ──────────────────────────────────────────────────────────
function wantOf(m) {
  if (m.leaving) return 'exit';
  if (m.status === 'rest') return throneId && m.id === throneId ? 'throne' : 'leisure';
  return m.data.isSubagent ? 'coop' : 'desk';
}
function spotFits(spot, want, m) {
  if (!spot) return false;
  if (want === 'desk' || want === 'coop') {
    const kindOk = spot.kind === 'desk' || spot.kind === 'coop' || spot.kind === 'overflow';
    const room = m ? guildRoom(m) : null;
    return kindOk && (!room || spot.room === room); // 다른 회사 방 자리는 안 된다
  }
  if (want === 'throne') return spot.id === 'throne';
  if (want === 'leisure') return spot.kind === 'leisure' && spot.id !== 'throne';
  return false;
}
const free = (spot, m) => !reserved.has(spot.id) || reserved.get(spot.id) === m.id;
let DESKS = [], COOP = [], LEISURE = [];
const HAS_THRONE = () => LEISURE.some((s) => s.id === 'throne');
function overflowSpot(m, roomId) {
  // 빈자리가 없을 때 서 있을 바닥 칸. v3: 지정한 방(일꾼 = 자기 길드 방, 휴식 = 로비)의 걸을 수 있는 칸
  const h = hash(m.id);
  const taken = (x, y) => reserved.has(`ov_${x}_${y}`) && reserved.get(`ov_${x}_${y}`) !== m.id;
  let cands = [];
  if (roomId && WORLD.roomTiles) {
    const spotTile = new Set(WORLD.spots.map((s) => `${s.tx},${s.ty}`));
    const sp = WORLD.spawn;
    cands = WORLD.roomTiles(roomId).filter(([x, y]) => !taken(x, y) && !spotTile.has(`${x},${y}`) && !(x === sp.tx && y === sp.ty));
  } else if (!WORLD.roomGrid) {
    // v2: 홀·로비의 빈 바닥 칸 중 하나
    for (const [rx0, rx1, ry0, ry1] of [[9, 17, 6, 8], [9, 17, 1, 3], [19, 23, 6, 9], [19, 23, 14, 17]])
      for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) if (WORLD.walkable(x, y) && !taken(x, y)) cands.push([x, y]);
  }
  const [x, y] = cands.length ? cands[h % cands.length] : [WORLD.spawn.tx, WORLD.spawn.ty];
  return { id: `ov_${x}_${y}`, tx: x, ty: y, gx: x + 0.5, gy: y + 0.5, pose: 'stand', face: 'down', dir: h % 2 ? 'left' : 'right', lift: 0, room: WORLD.roomOf(x, y)?.id, kind: 'overflow' };
}
function exitSpot(m) { const sp = WORLD.spawn; return { id: `exit_${m.id}`, tx: sp.tx, ty: sp.ty, gx: sp.exit[0], gy: sp.exit[1], pose: 'stand', face: 'down', dir: 'right', lift: 0, kind: 'exit' }; }
function chooseSpot(m, want) {
  if (want === 'throne') { const t = LEISURE.find((s) => s.id === 'throne'); if (t) return t; want = 'leisure'; }
  if (want === 'exit') return exitSpot(m);
  if (want === 'desk' || want === 'coop') {
    const room = guildRoom(m);
    const mine = (s) => free(s, m) && (!room || s.room === room); // 자기 길드 방 자리만
    const first = want === 'desk' ? DESKS : COOP;
    const second = want === 'desk' ? COOP : DESKS;
    return first.find(mine) || second.find(mine) || overflowSpot(m, room);
  }
  const options = LEISURE.filter((s) => s.id !== 'throne' && free(s, m) && s.id !== m.spot?.id);
  if (!options.length) return overflowSpot(m, WORLD.rooms.some((r) => r.id === 'lobby') ? 'lobby' : null);
  // 방마다 고르게 흩어지도록 사람이 적은 방을 조금 더 자주 고른다
  const roomCount = {};
  for (const [, id] of reserved) { const o = members.get(id); if (o?.spot) roomCount[o.spot.room] = (roomCount[o.spot.room] || 0) + 1; }
  const favId = favRoomOf(m)[0];
  const favOpts = favId ? options.filter((s) => s.room === favId) : [];
  if (favOpts.length && Math.random() < FAV_SHARE) return pick(favOpts);
  const trSpot = window.GUILD?.traits?.pickSpot?.(m, options); // 성격: 좋아하는 자리로 조금 기운다
  if (trSpot) return trSpot;
  const weighted = options.flatMap((s) => Array(Math.max(1, 4 - (roomCount[s.room] || 0))).fill(s));
  return pick(weighted);
}
function assignSpots(now) {
  // 가장 레벨 높은 쉬는 팀원이 길드장실 왕좌를 쓴다
  let best = null;
  for (const m of members.values()) {
    if (m.leaving || m.status !== 'rest' || m.data.isSubagent) continue;
    const xp = growth[m.id]?.xp || 0;
    if (!best || xp > best.xp || (xp === best.xp && m.id < best.id)) best = { id: m.id, xp };
  }
  throneId = HAS_THRONE() ? best?.id || null : null; // v3에는 왕좌가 없다

  const need = [];
  for (const m of members.values()) {
    const want = wantOf(m);
    const keep = now < m.holdUntil
      || (spotFits(m.spot, want, m) && !(want === 'leisure' && now > m.wanderAt) && (want !== 'exit'));
    if (keep && m.spot) reserved.set(m.spot.id, m.id);
    else if (want === 'exit' && m.spot?.kind === 'exit') { /* 이미 나가는 중 */ }
    else need.push([m, want]);
  }
  // 바쁜 팀원부터 자리를 고른다
  need.sort((a, b) => Number(b[1] === 'desk' || b[1] === 'coop') - Number(a[1] === 'desk' || a[1] === 'coop'));
  for (const [m, want] of need) {
    if (want === 'throne') {
      const holder = reserved.get('throne');
      if (holder && holder !== m.id) { const o = members.get(holder); if (o) { o.spot = null; reserved.delete('throne'); o.wanderAt = 0; } }
    }
    const spot = chooseSpot(m, want);
    if (m.spot && reserved.get(m.spot.id) === m.id) reserved.delete(m.spot.id);
    if (spot.kind !== 'exit') reserved.set(spot.id, m.id);
    sendTo(m, spot);
    m.wanderAt = now + (18000 + Math.random() * 22000) * (window.GUILD?.traits?.stayMul?.(m) || 1); // 쉬는 팀원은 20~40초마다 다른 곳으로 산책(성격에 따라 길게)
  }
  // 자리를 잃은(다른 팀원에게 밀린) 경우 다시 배정
  for (const m of members.values()) {
    if (!m.leaving && !m.spot) { const s = chooseSpot(m, wantOf(m)); reserved.set(s.id, m.id); sendTo(m, s); }
  }
}

function sendTo(m, spot) {
  m.spot = spot;
  if (!initialized || m.place) {
    m.place = false;
    m.gx = spot.gx; m.gy = spot.gy; m.path = []; m.atSpot = true; syncXY(m);
    faceSpot(m);
    return;
  }
  // 지금 서 있는 칸(이동 중이면 다음 칸)에서 출발
  const head = m.path[0];
  const sx = head ? head.tx : Math.max(0, Math.min(WORLD.gw - 1, Math.floor(m.gx)));
  const sy = head ? head.ty : Math.max(0, Math.min(WORLD.gh - 1, Math.floor(m.gy)));
  const steps = [];
  if (!head && (m.gx < 0 || m.gx >= WORLD.gw)) steps.push({ tx: sx, ty: sy, gx: sx + 0.5, gy: sy + 0.5 });
  if (head) steps.push(head);
  const route = WORLD.findPath(sx, sy, spot.tx, spot.ty);
  if (!route) { m.gx = spot.gx; m.gy = spot.gy; m.path = []; m.atSpot = true; syncXY(m); faceSpot(m); return; }
  for (const [x, y] of route.slice(1)) steps.push({ tx: x, ty: y, gx: x + 0.5, gy: y + 0.5 });
  steps.push({ tx: spot.tx, ty: spot.ty, gx: spot.gx, gy: spot.gy, final: true });
  m.path = steps;
  m.atSpot = false;
}
function faceSpot(m) {
  const s = m.spot;
  if (!s) return;
  m.face = s.face || 'down';
  m.flip = s.dir === 'left';
}

// ── 상태 반영 ─────────────────────────────────────────────────────────
let lastState = null;
function applyState(state) {
  lastState = state;
  const all = rosterFrom(state);
  const visible = currentRoster(all, { minCount: MIN_RESIDENTS, minPer: MIN_PER_RACE, maxCount: MAX_VISIBLE }).slice(0, MAX_VISIBLE);
  const now = performance.now();

  if (recordActivity(growth, all)) save(GROWTH_KEY, growth);
  noteCompletions(all);

  const seen = new Set();
  for (const a of visible) {
    seen.add(a.id);
    let m = members.get(a.id);
    const st = statusKey(a);
    if (!m) {
      m = createMember(a, initialized);
      if (!initialized) m.place = true;
      else toast('join', a, '파티 합류 · 새 의뢰', a.title || '새 팀원이 도착했어요');
    } else if (initialized) {
      const prev = m.status;
      const completed = (a.runStatus === 'completed' || a.state === 'celebrating')
        && m.data.runStatus !== 'completed' && m.data.state !== 'celebrating';
      if (st === 'rest' && completed) {
        m.celebrateUntil = now + 3200; m.holdUntil = now + 3200;
        burst(m, 'confetti');
        toast('done', a, '판정 성공! 의뢰 완료', a.title);
      }
      if (st === 'waiting' && prev !== 'waiting') toast('waiting', a, '확인 요청이 왔어요', a.title);
      if (st === 'error' && prev !== 'error') toast('error', a, '대실패! 오류 발생', a.activity?.detail || a.title);
    }
    m.data = a;
    m.status = st;
    m.leaving = false;
  }
  for (const m of members.values()) {
    if (!seen.has(m.id) && !m.leaving) {
      if (!initialized) { members.delete(m.id); continue; }
      m.leaving = true; m.holdUntil = 0;
      if (m.spot && reserved.get(m.spot.id) === m.id) reserved.delete(m.spot.id);
    }
  }
  roster = visible;
  assignSpots(now);
  initialized = true;
  renderCounters(all);
  renderPanel();
  hook('onState', roster);
}

function noteCompletions(all) {
  const today = todayStr();
  if (doneLog.date !== today) doneLog = { date: today, keys: [] };
  let changed = false;
  for (const a of all) {
    if (a.runStatus !== 'completed' || !a.updatedAt) continue;
    if (new Date(a.updatedAt).toLocaleDateString('sv-SE') !== today) continue;
    const k = `${a.id}:${a.liveStepId || a.updatedAt}`;
    if (!doneLog.keys.includes(k)) { doneLog.keys.push(k); changed = true; }
  }
  if (changed) { doneLog.keys = doneLog.keys.slice(-500); save(DONE_KEY, doneLog); }
}

// ── UI ───────────────────────────────────────────────────────────────
function renderCounters(all) {
  let work = 0, wait = 0;
  for (const a of all) {
    const s = statusKey(a);
    if (s === 'working') work++;
    else if (s === 'waiting' || s === 'error') wait++;
  }
  $('cWork').textContent = work;
  $('cWait').textContent = wait;
  $('cWait').closest('.counter').classList.toggle('on', wait > 0);
  $('cDone').textContent = doneLog.keys.length;
}

function portraitStyle(key, box, s = 2) {
  if (!sprites[key]) return '';
  s = Math.max(1, Math.round(box / 18)); // 얼굴·어깨가 칸을 채우는 정수 배율
  const fw = CH.frameW * s, sheetW = CH.frameW * CH.frames.length * s, h = CH.frameH * s;
  const x = Math.round((box - fw) / 2), y = -(HEAD_ROW - 1) * s;
  return `background-image:url(${CHAR_DIR}${key}.png);background-size:${sheetW}px ${h}px;background-position:${x}px ${y}px;background-repeat:no-repeat;image-rendering:pixelated`;
}
function actText(m) {
  const a = m.data;
  if (m.status === 'rest') {
    if (m.leaving) return '퇴근 중';
    if (!m.atSpot) return '이동 중';
    const rn = WORLD.rooms.find((r) => r.id === m.spot?.room)?.name;
    return m.spot?.act ? `${rn || '길드'} · ${ACT_LABEL[m.spot.act] || '쉬는 중'}` : '쉬는 중';
  }
  const label = a.activity?.label || '';
  const detail = String(a.activity?.detail || '').replace(/^mcp__([^_]+(?:_[^_]+)*)__/, '$1 · ');
  return [label, detail].filter(Boolean).join(' · ') || '작업 중';
}
let filter = 'all';
function renderPanel() {
  const list = roster.filter((a) => {
    const s = statusKey(a);
    return filter === 'all' || (filter === 'busy' ? s !== 'rest' : s === 'rest');
  });
  $('memberCount').textContent = roster.length;
  $('bookCount').textContent = roster.length + '명';
  const resting = roster.filter(a => statusKey(a) === 'rest').length;
  const counts = { all: roster.length, busy: roster.length - resting, rest: resting };
  for (const button of document.querySelectorAll('.filters [data-filter]')) {
    const key = button.dataset.filter;
    button.textContent = ({all:'전체',busy:'근무',rest:'휴식'})[key] + ' ' + counts[key];
    button.setAttribute('aria-selected', String(filter === key));
  }
  renderProjects();
  if (!list.length) {
    $('members').innerHTML = `<li class="empty">${filter === 'busy' ? '지금 의뢰 중인 팀원이 없어요' : '팀원이 없어요'}</li>`;
    return;
  }
  $('members').innerHTML = list.map((a) => {
    const m = members.get(a.id);
    if (!m) return '';
    const g = growthFor(growth, a.id);
    const [, chipLabel] = STATUS_CHIP[chipKey(m)];
    const [mCls] = modelOf(a);
    const job = CLASS_LABEL[m.key.split('_')[1]];
    const team = ({claude:'클로드',codex:'코덱스',gemini:'제미나이'})[m.race] || m.race;
    const action = ['waiting','error'].includes(m.status) ? chipLabel
      : m.status === 'working' ? a.activity?.label || '작업 중' : actText(m);
    const context = a.contextPct == null ? '' : ' · 컨텍스트 ' + a.contextPct + '%';
    const mShort = String(a.model || '').replace(/^(claude|gemini|openai|gpt|codex)[\s-]*/i, '').trim();
    const who = `${tribeOf(m)?.name || RACE[m.race].name} ${job}${mShort ? ' · ' + mShort : ''}`;
    const quest = a.title || '이름 없는 의뢰';
    const favName = favRoomOf(m)[1];
    const favTxt = favName ? '좋아하는 곳: ' + favName : '';
    return `<li class="card ${mCls} st-${m.status}${focused === m.id ? ' focus' : ''}" data-id="${safeText(a.id)}">
      <div class="pic" title="${safeText(who)}">
        <div class="portrait r-${m.race}" style="${portraitStyle(m.key, 60)}">
          <span class="lv" title="레벨 ${g.level}"><small>Lv</small>${g.level}</span>
        </div>
      </div>
      <div class="info">
        <div class="top"><span class="name">${safeText(charName(a))}</span><span class="team-source">${safeText(team)}</span>${window.GUILD?.traits?.tagHTML?.(m) || ''}</div>
        <div class="quest" title="${safeText(quest)}">${safeText(quest)}</div>
        <div class="meta" title="${safeText([a.project, action, favTxt].filter(Boolean).join(' · ') + context)}"><span class="act">${safeText(action)}</span>${favTxt && m.status === 'rest' ? '<span class="fav">' + safeText(favTxt) + '</span>' : ''}${a.project && a.project !== '프로젝트' && a.project !== quest ? '<span class="pj">'+safeText(a.project)+'</span>' : ''}</div>
        <div class="book-xp" title="경험치 ${g.percent}% · 다음 레벨까지 ${g.remaining} XP"><i style="width:${g.percent}%"></i></div>
      </div>
    </li>`;
  }).join('');
}

// 진행 중인 프로젝트: 프로젝트마다 몇 명이 붙어 있는지, 누구인지(모델 색 점)
function renderProjects() {
  const by = new Map();
  for (const a of roster) {
    const m = members.get(a.id);
    if (!m || m.status === 'rest') continue;
    const p = a.project || '개인 작업';
    if (!by.has(p)) by.set(p, []);
    by.get(p).push(a);
  }
  const rows = [...by.entries()].sort((x, y) => y[1].length - x[1].length).map(([p, list]) => {
    const dots = list.map((a) => `<i style="background:${modelOf(a)[2]}" title="${safeText(charName(a))}"></i>`).join('');
    return `<div class="proj-row"><span class="pname">${safeText(p)}</span><span class="pcount">${list.length}명</span><span class="pdots">${dots}</span><span class="pwho">${list.map((a) => safeText(charName(a))).join(', ')}</span></div>`;
  });
  $('projects').innerHTML = rows.length ? `<div class="ph">진행 중인 퀘스트</div>${rows.join('')}` : '';
}

function toast(kind, a, head, body) {
  const m = members.get(a.id);
  const key = m?.key || classFor(a);
  const el = document.createElement('div');
  el.className = `plate toast ${kind}`;
  const die = kind === 'done' ? '<span class="die d20"><span>20</span></span>' : kind === 'error' ? '<span class="die d20"><span>1</span></span>' : '';
  el.innerHTML = `${die}<div class="portrait r-${raceOf(a)}" style="${portraitStyle(key, 30, 1)}"></div>
    <div><b>${safeText(head)}</b>${iconSVG(raceOf(a), 16)} ${safeText(charName(a))} · ${safeText(String(body || '').slice(0, 28))}</div>`;
  const box = $('toasts');
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4200);
}

function setConn(kind, text) {
  const el = $('conn');
  el.className = `plate conn ${kind}`;
  el.querySelector('span').textContent = text;
}
function tickClock() {
  const d = new Date();
  const wd = '일월화수목금토'[d.getDay()];
  $('clock').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 (${wd}) ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ── 파티클 ────────────────────────────────────────────────────────────
function spawn(p) { if (particles.length < 600) particles.push(p); }
function burst(m, type) {
  if (type === 'confetti') {
    const cols = ['#f2c14e', '#e8574a', '#5fae4a', '#4aa3d9', '#ffffff'];
    for (let i = 0; i < 26; i++) {
      spawn({ x: m.x, y: m.y - 20 * CS, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 50, g: 120, life: 1.6, max: 1.6, c: pick(cols), s: 2 });
    }
  }
}
function updateParticles(dt, t) {
  // 온천 김
  for (const s of STEAM()) if (Math.random() < dt * 2.2) spawn({ x: s.x + (Math.random() - 0.5) * 30, y: s.y, vx: (Math.random() - 0.5) * 4, vy: -9, g: 0, life: 2.6, max: 2.6, c: 'rgba(255,255,255,A)', s: 3, fadeIn: true });
  for (const m of members.values()) {
    if (!m.atSpot) continue;
    if (m.status === 'working' && m.spot?.orb && Math.random() < dt * 3) {
      const o = { x: m.spot.orb[0], y: m.spot.orb[1] };
      spawn({ x: o.x + (Math.random() - 0.5) * 12, y: o.y - 4, vx: 0, vy: -14, g: 0, life: 1.1, max: 1.1, c: Math.random() < 0.5 ? '#bff4ff' : '#fff3a8', s: 1 });
    }
    if (m.status === 'error' && Math.random() < dt * 4) {
      spawn({ x: m.x + (Math.random() - 0.5) * 10, y: m.y - 26 * CS, vx: (Math.random() - 0.5) * 6, vy: -12, g: 0, life: 1.4, max: 1.4, c: 'rgba(70,64,60,A)', s: 3 });
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.vy += (p.g || 0) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawParticles() {
  for (const p of particles) {
    const k = p.life / p.max;
    const a = p.fadeIn ? Math.min(1, (1 - k) * 4) * k * 0.55 : Math.min(1, k * 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.c.includes('A') ? p.c.replace('A', a.toFixed(2)) : p.c;
    if (!p.c.includes('A')) ctx.globalAlpha = a;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  ctx.globalAlpha = 1;
}

// ── 이동 ─────────────────────────────────────────────────────────────
function updateMember(m, dt, now) {
  if (m.fade < 1 && !m.leaving) m.fade = Math.min(1, m.fade + dt * 2.5);
  const st = m.path[0];
  if (!st) {
    if (m.leaving && m.spot?.kind === 'exit') {
      m.fade -= dt * 2;
      if (m.fade <= 0) { members.delete(m.id); if (focused === m.id) focused = null; }
    }
    return;
  }
  m.atSpot = false;
  const dx = st.gx - m.gx, dy = st.gy - m.gy;
  const d = Math.hypot(dx, dy);
  const step = SPEED * dt * (window.GUILD?.traits?.speedMul?.(m) || 1);
  // 화면 방향: 오른쪽 = gx−gy 증가, 아래 = gx+gy 증가
  const sxd = dx - dy, syd = dx + dy;
  if (Math.abs(sxd) > 0.01) m.flip = sxd < 0;
  // 엔터 더 건전 방식: 대각선 이동은 3/4 모습(아래로 가면 앞 3/4, 위로 가면 뒤 3/4), 왼쪽은 뒤집기
  if (Math.abs(sxd) * 32 > Math.abs(syd) * 16 * 0.5) { m.face = 'side'; if (Math.abs(syd) > 0.01) m.sideUp = syd < 0; }
  else if (Math.abs(syd) > 0.01) m.face = syd < 0 ? 'up' : 'down';
  if (d <= step) {
    m.gx = st.gx; m.gy = st.gy;
    m.path.shift();
    if (st.final) {
      m.atSpot = true; faceSpot(m); m.nextChat = now + 3000 + Math.random() * 8000;
      // 좋아하는 방 자리에 도착하면 가끔(1/4, 쿨다운 60초) 한마디
      const fr = favRoomOf(m)[0];
      if (m.status === 'rest' && fr && m.spot?.room === fr && m.spot.kind === 'leisure' && now > (m.favCool || 0) && Math.random() < 0.25 && !(m.chatter && now < m.chatter.until)) {
        m.chatter = { text: pick(FAV_LINES[fr]), until: now + 3200 };
        m.favCool = now + 60000; m.nextChat = now + 12000 + Math.random() * 10000;
      }
    }
  } else { m.gx += (dx / d) * step; m.gy += (dy / d) * step; }
  syncXY(m);
}

// ── 그리기 ────────────────────────────────────────────────────────────
function poseOf(m) {
  if (m.path.length) return 'walk';
  if (!m.atSpot || !m.spot) return 'stand';
  return m.spot.pose || 'stand';
}
function frameOf(m, pose, t, nowMs) {
  const up = m.face === 'up';
  const side = m.face === 'side' && FR.side_walk1 !== undefined;
  if (pose === 'walk') {
    const k = Math.floor((t + m.phase) * 8) % 4;
    if (side) return (m.sideUp && CH.anims.side_up_walk ? CH.anims.side_up_walk : CH.anims.side_walk)[k];
    return up ? ['up_walk1', 'up', 'up_walk2', 'up'][k] : ['down_walk1', 'down', 'down_walk2', 'down'][k];
  }
  const blink = !up && nowMs > m.blinkAt;
  if (nowMs > m.blinkAt + 140) m.blinkAt = nowMs + 2500 + Math.random() * 4000;
  if (side && !m.atSpot) return m.sideUp && FR.side_up !== undefined ? 'side_up' : (blink ? 'side_blink' : 'side');
  if (pose === 'sit' && up && !(m.forceAnim && CH.anims?.[m.forceAnim])) return 'up_sit'; // 강제 동작이 도는 동안은 앉은 자세를 덮어쓴다
  const A = CH.anims || {};
  const tt = t + m.phase;
  // 플러그인이 잠깐 정한 동작(들려 있을 때·싸울 때·간식 먹을 때 등): m.forceAnim = 'cheer' | 'act' | 'idle' | 'sleep'
  if (m.forceAnim && A[m.forceAnim]) return A[m.forceAnim][Math.floor(tt * 6) % A[m.forceAnim].length];
  if (!up && pose !== 'soak') {
    // 낮잠: 바로 졸기
    if (m.atSpot && m.spot?.act === 'nap' && A.sleep) return A.sleep[Math.floor(tt * 1.5) % A.sleep.length];
    // 광산 곡괭이질·운동·오락·정원 일: 작업 동작을 쉬엄쉬엄
    if (m.atSpot && BUSY_ACTS.has(m.spot?.act) && A.act) {
      const c = (tt * 5) % 12;
      if (c < 8) return A.act[Math.floor(c) % A.act.length];
      return A.idle[Math.floor(tt * 2) % A.idle.length];
    }
    // 의뢰 완료: 환호
    if (nowMs < m.celebrateUntil && A.cheer) return A.cheer[Math.floor(tt * 5) % A.cheer.length];
    // 의뢰 수행 중: 직업별 작업 동작 4장(약 1.6초) + 숨 고르기(약 1.6초) 반복
    if (m.status === 'working' && m.atSpot && A.act) {
      const c = (tt * 5) % 16;
      if (c < 8) return A.act[Math.floor(c) % A.act.length];
      return A.idle[Math.floor(tt * 2) % A.idle.length];
    }
    // 휴식: 자리에서 숨 쉬다가 12초가 지나면 꾸벅꾸벅 졸기
    if (m.status === 'rest' && m.atSpot && A.idle) {
      if (m.arrivedAt && nowMs - m.arrivedAt > 12000 && A.sleep) return A.sleep[Math.floor(tt * 1.5) % A.sleep.length];
      return blink ? 'down_blink' : A.idle[Math.floor(tt * 1.5) % A.idle.length];
    }
    if ((m.status === 'waiting' || m.status === 'error') && A.idle) return blink ? 'down_blink' : A.idle[Math.floor(tt * 2.5) % A.idle.length];
  }
  if (pose === 'sit') return blink ? 'down_sit_blink' : 'down_sit';
  return up ? 'up' : blink ? 'down_blink' : 'down';
}
// 높인 바닥(map.json raised: 복싱 링·계단) 위 칸이면 그 높이(px)
function floorZ(gx, gy) {
  for (const r of WORLD.raised || []) if (gx >= r.x0 && gx < r.x1 && gy >= r.y0 && gy < r.y1) return r.z;
  return 0;
}
function drawMember(m, t, nowMs) {
  const sp = sprites[m.key];
  if (!sp) return;
  const pose = poseOf(m);
  if (m.atSpot && !m.arrivedAt) m.arrivedAt = nowMs;
  else if (!m.atSpot) m.arrivedAt = 0;
  const fw = CH.frameW, fh = CH.frameH, [fx, fy] = CH.foot;
  const tt = t + m.phase;
  let lift = 0; // 프레임 자체에 숨쉬기·점프가 들어 있어 앉은 작업 때만 들썩인다
  const fz = m.held ? 0 : floorZ(m.gx, m.gy);
  const seatLift = Math.max(m.atSpot && m.spot ? m.spot.lift || 0 : 0, fz);
  const X = Math.round(m.x), Y = Math.round(m.y);
  const fname = frameOf(m, pose, t, nowMs);
  const fi = FR[fname] ?? 0;
  // 앉은 자리에서 동작 프레임을 쓸 때는 앉은 프레임처럼 한 칸 내려 다리를 의자·책상 뒤로 숨긴다
  if (pose === 'sit' && !fname.includes('sit')) lift = -CS;
  else if (fname === 'up_sit' && m.status === 'working') lift = (Math.floor(tt * 3) % 2) * CS;
  ctx.globalAlpha = m.fade;
  if (pose !== 'soak' && pose !== 'sit' && !m.held) { // 들려 있을 때 그림자는 끌기 플러그인이 바닥에 그린다
    ctx.fillStyle = 'rgba(30,15,10,.25)';
    ctx.fillRect(X - 5 * CS, Y - fz - 1, 10 * CS, 2); ctx.fillRect(X - 4 * CS, Y - fz - 2, 8 * CS, 3 + CS);
  }
  const dy = Y - fy * CS - seatLift - lift;
  const flip = m.flip;
  // 원본 도트를 정수 배율 그대로 찍는다. 뒤집을 때는 발 기준선(fx)을 거울축으로 쓴다.
  const blit = (sy, sh, oy) => {
    if (flip) { ctx.save(); ctx.translate(X * 2, 0); ctx.scale(-1, 1); ctx.drawImage(sp.img, fi * fw, sy, fw, sh, X - (fw - fx) * CS, oy, fw * CS, sh * CS); ctx.restore(); }
    else ctx.drawImage(sp.img, fi * fw, sy, fw, sh, X - fx * CS, oy, fw * CS, sh * CS);
  };
  if (pose === 'soak') {
    const cut = 22, sink = 5 * CS; // 허리선까지만 보이게
    blit(0, cut, Y - fy * CS + sink);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#bff4f4';
    const wy = Y - fy * CS + sink + cut * CS - 1;
    ctx.fillRect(X - 9 * CS, wy, 18 * CS, 1);
    ctx.fillStyle = '#ffffff';
    const k = Math.floor(t * 3 + m.phase) % 3;
    ctx.fillRect(X - 8 * CS + k * 5 * CS, wy, 3 * CS, 1);
  } else blit(0, fh, dy);
  if (m.id === focused || m.id === hovered) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = m.id === focused ? '#f2c14e' : 'rgba(255,255,255,.85)';
    const top = headTop(m) - 7;
    const bob = Math.floor(t * 4) % 2;
    ctx.fillRect(X - 2, top + bob, 5, 1); ctx.fillRect(X - 1, top + 1 + bob, 3, 1); ctx.fillRect(X, top + 2 + bob, 1, 1);
  }
  ctx.globalAlpha = 1;
}
function headTop(m) {
  const pose = poseOf(m);
  let top = m.y - (CH.foot[1] - HEAD_ROW) * CS;
  if (pose === 'sit') top += CS - (m.spot?.lift || 0);
  if (pose === 'soak') top += 5 * CS;
  if (pose !== 'sit' && !m.held) top -= floorZ(m.gx, m.gy);
  if (now() < m.celebrateUntil) top -= 2 * CS;
  return Math.round(top);
}

// 정적 스프라이트(벽·소품)와 팀원 정렬: 팀원은 "앞에 있는" 정적 중 가장 뒤 순서 다음에 그린다.
function slotOf(m) {
  if (m.atSpot && m.spot?.after) return WORLD.staticIndex.get(m.spot.after);
  const x0 = m.x - 12 * CS, x1 = m.x + 12 * CS, y0 = m.y - 26 * CS, y1 = m.y + 2;
  let slot = -1;
  WORLD.statics.forEach((s, i) => {
    if (s.x >= x1 || s.x + s.w <= x0 || s.y >= y1 || s.y + s.h <= y0) return;
    if (m.gx >= s.fp[1] || m.gy >= s.fp[3]) slot = i;
  });
  return slot;
}
let steamCache = null;
const STEAM = () => { // 온천 김: 탕에 몸 담그는 자리마다
  if (!steamCache) steamCache = WORLD.spots.filter((s) => s.pose === 'soak').map((s) => { const [x, y] = WORLD.toScreen(s.gx, s.gy, 8); return { x, y }; });
  return steamCache;
};
let GLOWS = [];
function makeGlows() {
  const g = (gx, gy, z, r, c) => { const [x, y] = WORLD.toScreen(gx, gy, z); return { x, y, r, c }; };
  if (Array.isArray(WORLD.glows)) { GLOWS = WORLD.glows.map((o) => g(o.gx, o.gy, o.z || 0, o.r, o.c)); return; } // v3: map.json의 광원
  const T = '255,170,80', S = '110,220,255';
  GLOWS = [
    g(14, 17, 18, 40, '90,230,220'),                                          // 작전 홀로그램
    g(5.9, 0.1, 40, 30, T), g(17.4, 0.1, 62, 30, T), g(21.6, 0.1, 40, 30, T), // 뒷벽 횃불
    g(0.1, 6.4, 40, 30, T), g(0.1, 13.4, 40, 30, T), g(0.1, 17.1, 40, 30, T), // 옆벽 횃불
    g(0.1, 12.6, 38, 28, '255,190,90'),                                       // 주점 네온 간판
    g(6.9, 0.1, 36, 22, S), g(19, 0.1, 34, 22, S), g(22.6, 0.1, 34, 22, S), g(0.1, 1.6, 34, 22, S), // 벽면 화면
    g(15, 0.4, 30, 34, S),                                                    // 의뢰 칸반 화면
    g(12.5, 0.9, 34, 40, '90,255,190'), g(16.5, 0.9, 34, 24, '90,255,190')   // 서버랙
  ];
}
function drawGlows(t) {
  ctx.globalCompositeOperation = 'lighter';
  for (const g of GLOWS) {
    const k = 0.55 + 0.25 * Math.sin(t * 1.6 + g.x * 0.05);
    const gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
    gr.addColorStop(0, `rgba(${g.c},${(0.3 * k).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${g.c},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
  }
  for (const m of members.values()) {
    if (!m.atSpot || m.status !== 'working' || !m.spot?.orb) continue;
    const [ox, oy] = m.spot.orb;
    const r = 22, k = 0.75 + 0.25 * Math.sin(t * 4 + m.phase);
    const gr = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
    gr.addColorStop(0, `rgba(140,230,255,${(0.55 * k).toFixed(3)})`);
    gr.addColorStop(0.4, `rgba(90,190,255,${(0.2 * k).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(90,190,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(ox - r, oy - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
}

let vignette = null;
function drawVignette() {
  const w = cv.width, h = cv.height;
  if (!vignette || vignette.w !== w || vignette.h !== h) {
    const r = Math.hypot(w, h) / 2;
    const gr = ctx.createRadialGradient(w / 2, h / 2, r * 0.25, w / 2, h / 2, r);
    gr.addColorStop(0, 'rgba(4,3,6,0)');
    gr.addColorStop(0.45, 'rgba(4,3,6,0.18)');
    gr.addColorStop(1, 'rgba(4,3,6,0.72)');
    const lit = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r * 0.55);
    lit.addColorStop(0, 'rgba(255,226,180,0.07)');
    lit.addColorStop(1, 'rgba(255,226,180,0)');
    vignette = { w, h, gr, lit };
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = vignette.lit;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = vignette.gr;
  ctx.fillRect(0, 0, w, h);
}

// 화면 좌표(장치 픽셀) UI: 이름표·말풍선
function screenOf(wx, wy) {
  const { ox, oy } = origin();
  return { x: Math.round(wx * cam.z + ox), y: Math.round(wy * cam.z + oy) };
}
function pixelBox(x, y, w, h, fill, border, b) {
  ctx.fillStyle = border;
  ctx.fillRect(x + b, y, w - 2 * b, h);
  ctx.fillRect(x, y + b, w, h - 2 * b);
  ctx.fillStyle = fill;
  ctx.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
}
function drawBubble(sx, sy, text, kind, placed) {
  const b = Math.max(1, Math.round(dpr * 1.5));
  const fs = Math.round(12 * dpr);
  ctx.font = `${fs}px Galmuri11, sans-serif`;
  const pad = Math.round(5 * dpr);
  const tw = Math.ceil(ctx.measureText(text).width);
  const w = tw + pad * 2 + b * 2, h = fs + pad + b * 2 + Math.round(2 * dpr);
  const x = Math.round(sx - w / 2);
  let y = Math.round(sy - h - 5 * dpr);
  if (placed) y = placeTag(placed, x, y, w, h + Math.round(6 * dpr), -(h + Math.round(8 * dpr))); // 다른 말풍선과 겹치면 위로
  const fill = { waiting: '#ffe98a', error: '#ffc4b8', chat: '#f9f4e6', work: '#f9f4e6' }[kind] || '#f9f4e6';
  const border = { waiting: '#2a2420', error: '#8e1f17', chat: '#6b6157', work: '#2a2420' }[kind] || '#2a2420';
  pixelBox(x, y, w, h, fill, border, b);
  // 꼬리
  ctx.fillStyle = border;
  const tx = Math.round(sx - 3 * dpr), ty = y + h - b;
  const u = Math.max(1, Math.round(dpr));
  ctx.fillRect(tx, ty, 6 * u, 2 * u + b); ctx.fillRect(tx + u, ty + 2 * u, 4 * u, 2 * u + b); ctx.fillRect(tx + 2 * u, ty + 4 * u, 2 * u, 1 * u + b);
  ctx.fillStyle = fill;
  ctx.fillRect(tx + b, ty, 6 * u - 2 * b, 2 * u); ctx.fillRect(tx + u + b, ty + 2 * u, Math.max(u, 4 * u - 2 * b), 2 * u);
  ctx.fillStyle = kind === 'chat' ? '#6b6157' : kind === 'error' ? '#8e1f17' : '#2a2420';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x + b + pad, y + b + Math.round(pad / 2) + Math.round(dpr));
}
function drawIcon(sx, sy, kind, t) {
  const u = Math.max(2, Math.round(dpr * 2));
  const bob = (Math.floor(t * 3) % 2) * u;
  const s = 7 * u, x = Math.round(sx - s / 2), y = Math.round(sy - s - 4 * u) - bob;
  const fill = kind === 'error' ? '#e8574a' : kind === 'waiting' ? '#ffe98a' : '#f9f4e6';
  pixelBox(x, y, s, s, fill, '#2a2420', u);
  ctx.fillStyle = kind === 'error' ? '#fff' : '#2a2420';
  if (kind === 'working') {
    const k = Math.floor(t * 3) % 3;
    for (let i = 0; i < 3; i++) if (i <= k) ctx.fillRect(x + u + i * 2 * u, y + 3 * u, u, u);
  } else {
    ctx.fillRect(x + 3 * u, y + u + Math.round(u / 2), u, 3 * u);
    ctx.fillRect(x + 3 * u, y + 5 * u, u, u);
  }
}
// 이름표: [모델 도장] 캐릭터 이름 [난이도]. 다른 이름표와 겹치면 아래로 비켜 놓는다(placed = 이미 그린 칸).
document.fonts?.load('10px Galmuri9'); // 방 이름표용 작은 픽셀 폰트 미리 받기
const tagFont = (px) => `700 ${Math.round(px * dpr)}px Galmuri11, sans-serif`; // Galmuri11은 12px 배수에서 선명
function placeTag(placed, x, y, w, h, step) {
  for (let k = 0; k < 6; k++) {
    if (!placed.some((r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y)) break;
    y += step;
  }
  placed.push({ x, y, w, h });
  return y;
}
// 난이도 주사위: S=D20 육각(빨강), A=D12 오각, B=D8 마름모, C=D6 사각, D=D4 삼각. 칸(n×n 픽셀)을 한 줄씩 채운다
const DIE_HALF = {
  S: (t) => (t < 0.25 ? t * 2 : t > 0.75 ? (1 - t) * 2 : 0.5),
  A: (t) => (t < 0.38 ? 0.5 * t / 0.38 : 0.5 - (t - 0.38) / 0.62 * 0.19),
  B: (t) => 0.5 - Math.abs(t - 0.5),
  C: (t) => (t < 0.12 ? 0.38 + t : t > 0.88 ? 0.38 + (1 - t) : 0.5),
  D: (t) => 0.5 * t
};
function fillDie(letter, x, y, n, u, col) {
  for (let r = 0; r < n; r++) {
    const w = Math.max(1, Math.round(DIE_HALF[letter]((r + 0.5) / n) * 2 * n));
    const l = Math.floor((n - w) / 2);
    ctx.fillStyle = col; ctx.fillRect(x + l * u, y + r * u, w * u, u);
  }
}
function drawRankMark(letter, x, y, s, u) { // s = 칸 크기(정사각형)
  const n = Math.round(s / u);
  fillDie(letter, x, y, n, u, '#2a2420');
  fillDie(letter, x + u, y + (letter === 'D' ? 2 * u : u), n - 2 - (letter === 'D' ? 1 : 0), u, letter === 'S' ? '#b3302a' : '#f9f4e6');
  ctx.textBaseline = 'top'; ctx.font = tagFont(12);
  const tw = Math.ceil(ctx.measureText(letter).width);
  const tx = x + Math.round((s - tw) / 2);
  const ty = y + Math.round((s - Math.round(12 * dpr)) / 2) + u + (letter === 'D' ? 2 * u : letter === 'A' ? u : 0);
  ctx.fillStyle = letter === 'S' ? '#fff' : '#2a2420';
  ctx.fillText(letter, tx, ty);
}
function drawTag(m, sx, sy, compact, placed) {
  // 작고 간단한 이름표: 실제 로고(작게) + 이름. 모서리 1도트 깎아 살짝 둥글게. 랭크 표시 없음.
  const u = Math.max(1, Math.round(dpr));
  const name = charName(m.data);
  ctx.font = tagFont(12);
  ctx.textBaseline = 'alphabetic';
  const mt = ctx.measureText(name);
  const ic = Math.round(11 * dpr), gap = 3 * u, pl = 3 * u, pr = 4 * u;
  const nw = Math.ceil(mt.width);
  const gear = m.gearLv > 0 ? `+${m.gearLv}` : ''; // 강화 단계(상점 플러그인)
  const gw = gear ? Math.ceil(ctx.measureText(gear).width) + gap : 0;
  const h = Math.round(12 * dpr) + 4 * u;
  const w = pl + ic + gap + nw + gw + pr;
  const x = Math.round(sx - w / 2);
  const y = placeTag(placed, x, Math.round(sy + 2 * dpr), w, h, h + u);
  const round = (x0, y0, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x0 + u, y0, ww - 2 * u, hh); ctx.fillRect(x0, y0 + u, ww, hh - 2 * u); };
  round(x + u, y + u, w, h, 'rgba(0,0,0,.35)');                                   // 그림자
  round(x, y, w, h, '#2a2420');                                                    // 테두리
  round(x + u, y + u, w - 2 * u, h - 2 * u, m.status === 'rest' ? '#e4dcc8' : '#fbf6ea'); // 종이
  const cy = y + h / 2;
  drawProviderIcon(m.race, x + pl, Math.round(cy - ic / 2), ic);
  // 글자 실제 윗선·아랫선으로 세로 가운데 정렬
  const asc = mt.actualBoundingBoxAscent || 10 * dpr, desc = mt.actualBoundingBoxDescent || 0;
  ctx.fillStyle = '#2a2420';
  ctx.fillText(name, x + pl + ic + gap, Math.round(cy + (asc - desc) / 2));
  if (gear) { ctx.fillStyle = m.gearLv >= 7 ? '#c0392b' : '#b8862b'; ctx.fillText(gear, x + pl + ic + gap + nw + gap, Math.round(cy + (asc - desc) / 2)); }
  ctx.textBaseline = 'top';
}
// 방 이름: 어두운 회색 반투명 띠 + 흰 글씨, 모서리 살짝 둥글게. 길·바깥 마당은 이름 없음
function drawRoomLabels() {
  const fs = Math.round(10 * dpr), u = Math.max(1, Math.round(dpr));
  const bh = Math.round(12 * dpr) + 4 * u; // 띠 높이는 그대로, 글씨만 작게(Galmuri9 10px)
  ctx.font = `${fs}px Galmuri9, Galmuri11, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  for (const r of WORLD.rooms) {
    if (/^(path|yard)/.test(r.id)) continue;
    // 방이 붙어 있어 앞 모서리에 두면 이웃 방 위에 뜸 → 방 바닥 안쪽(가운데, 로비는 엠블럼을 피해 앞쪽)에 띠 중심을 둔다
    const lx = (r.x0 + r.x1) / 2, ly = r.id === 'lobby' ? r.y1 - 1.2 : (r.y0 + r.y1) / 2;
    const [wx, wy] = WORLD.toScreen(lx, ly);
    const p = screenOf(wx, wy); p.y -= Math.round(bh / 2);
    const mt = ctx.measureText(r.name);
    const tw = Math.ceil(mt.width);
    const pad = 5 * u;
    const w = tw + pad * 2, h = bh;
    const x = Math.round(p.x - w / 2), y = p.y;
    ctx.fillStyle = 'rgba(38,38,42,.78)';
    // 모서리 2단 깎기(반투명이라 겹치지 않게 줄 단위로)
    ctx.fillRect(x + 2 * u, y, w - 4 * u, u); ctx.fillRect(x + u, y + u, w - 2 * u, u);
    ctx.fillRect(x, y + 2 * u, w, h - 4 * u);
    ctx.fillRect(x + u, y + h - 2 * u, w - 2 * u, u); ctx.fillRect(x + 2 * u, y + h - u, w - 4 * u, u);
    const asc = mt.actualBoundingBoxAscent || 10 * dpr, desc = mt.actualBoundingBoxDescent || 0;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(r.name, x + pad, Math.round(y + h / 2 + (asc - desc) / 2));
  }
  ctx.textBaseline = 'top';
}

const now = () => performance.now();
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0);
  lastT = ts;
  const t = ts / 1000;
  const nowMs = ts;

  if (cam.tx !== null) {
    cam.x += (cam.tx - cam.x) * Math.min(1, dt * 6);
    cam.y += (cam.ty - cam.y) * Math.min(1, dt * 6);
    if (Math.hypot(cam.tx - cam.x, cam.ty - cam.y) < 0.5) cam.tx = cam.ty = null;
  }
  for (const m of [...members.values()]) if (!m.held) updateMember(m, dt, nowMs);
  updateParticles(dt, t);
  hook('update', dt, nowMs, t);
  for (const m of members.values()) {
    if (m.status === 'rest' && m.atSpot && !m.leaving && nowMs > m.nextChat) {
      const lines = window.GUILD?.traits?.lines?.(m, CHATTER[m.spot?.act] || CHATTER.relax) || CHATTER.relax;
      m.chatter = { text: pick(lines), until: nowMs + 3600 };
      m.nextChat = nowMs + (14000 + Math.random() * 22000) * (window.GUILD?.traits?.chatMul?.(m) || 1);
    }
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (WORLD.outer?.bg) { ctx.fillStyle = WORLD.outer.bg; ctx.fillRect(0, 0, cv.width, cv.height); } else ctx.clearRect(0, 0, cv.width, cv.height); // 바깥 땅 끝 색으로 화면 전체를 채움
  const { ox, oy } = origin();
  ctx.setTransform(cam.z, 0, 0, cam.z, ox, oy);
  ctx.imageSmoothingEnabled = cam.z < 1;
  for (const p of WORLD.outer?.parts || []) if (p.img) ctx.drawImage(p.img, p.x, p.y); // 맵 밖 바깥 땅(멀수록 어두워짐)
  hook('drawOuter', t, nowMs);
  ctx.drawImage(bgImg, 0, 0);
  drawGlows(t);

  // 정적 스프라이트 사이사이에 팀원 끼워 그리기
  const bySlot = new Map();
  for (const m of members.values()) {
    const k = slotOf(m);
    if (!bySlot.has(k)) bySlot.set(k, []);
    bySlot.get(k).push(m);
  }
  for (const a of ACTORS) {
    const k = slotOf(a);
    if (!bySlot.has(k)) bySlot.set(k, []);
    bySlot.get(k).push(a);
  }
  for (const list of bySlot.values()) list.sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
  const drawOne = (m) => (ACTORS.has(m) ? m.draw(t, nowMs) : drawMember(m, t, nowMs));
  (bySlot.get(-1) || []).forEach(drawOne);
  WORLD.statics.forEach((s, i) => {
    ctx.drawImage(staticImg[s.img], s.x, s.y);
    const list = bySlot.get(i);
    if (list) list.forEach(drawOne);
  });
  drawParticles();
  hook('drawWorld', t, nowMs);

  // 조명: 맵 가운데는 밝게, 화면 가장자리는 어둡게(비네트)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawVignette();

  // 화면 UI
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const scale = cam.z / dpr; // CSS px per world px
  if (scale <= 1.5) drawRoomLabels();
  const byY = [...members.values()].sort((a, b) => a.y - b.y);
  const placed = [];
  for (const m of byY) {
    if (m.fade < 0.5) continue;
    const show = scale >= 1.5 || m.status !== 'rest' || m.id === hovered || m.id === focused;
    if (show) { const p = screenOf(m.x, m.y); drawTag(m, p.x, p.y, scale < 0.6 && m.id !== hovered && m.id !== focused, placed); }
  }
  const bubbles = [];
  for (const m of [...byY].reverse()) { // 앞(아래)쪽 캐릭터 말풍선이 제자리, 뒤쪽이 위로 비킨다
    if (m.fade < 0.5) continue;
    const p = screenOf(m.x, headTop(m));
    const full = scale >= 1.5 || m.id === hovered || m.id === focused;
    if (nowMs < m.celebrateUntil) { drawBubble(p.x, p.y, '의뢰 완료!', 'waiting', bubbles); continue; }
    // 플러그인(office.js)이 줄 서서 말하는 동안(m.chipHideUntil)은 칩을 접고 말풍선만 보인다
    if (m.status === 'waiting' && !(nowMs < (m.chipHideUntil || 0))) full ? drawBubble(p.x, p.y, '! 확인 필요', 'waiting', bubbles) : drawIcon(p.x, p.y, 'waiting', t);
    else if (m.status === 'error') full ? drawBubble(p.x, p.y, '! 오류 확인', 'error', bubbles) : drawIcon(p.x, p.y, 'error', t);
    else if (m.status === 'working' && m.atSpot) {
      const label = String(m.data.activity?.label || '작업 중').slice(0, 16);
      full ? drawBubble(p.x, p.y, label, 'work', bubbles) : drawIcon(p.x, p.y, 'working', t);
    } else if (m.chatter && nowMs < m.chatter.until) drawBubble(p.x, p.y, m.chatter.text, 'chat', bubbles);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  hook('drawUI', t, nowMs);
  requestAnimationFrame(frame);
}

// ── 입력 ─────────────────────────────────────────────────────────────
function hitTest(cssX, cssY) {
  const p = toWorld(cssX, cssY);
  let best = null;
  for (const m of members.values()) {
    const top = headTop(m) - 2;
    if (p.x >= m.x - 10 * CS && p.x <= m.x + 10 * CS && p.y >= top && p.y <= m.y + 2 && (!best || m.y > best.y)) best = m;
  }
  return best;
}
function focusMember(id, moveCam) {
  focused = id;
  const m = members.get(id);
  if (m && moveCam) {
    if (cam.z / dpr < 2) setZoom(Math.max(cam.z, Math.round(2 * dpr)));
    cam.tx = m.x; cam.ty = m.y - 12 * CS;
  }
  renderPanel();
  const card = document.querySelector(`.card[data-id="${CSS.escape(id || '')}"]`);
  card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
let drag = null;
let pluginGrab = null;
const ptrPos = (e) => { const r = cv.getBoundingClientRect(); const css = { x: e.clientX - r.left, y: e.clientY - r.top }; return { ...css, world: toWorld(css.x, css.y) }; };
cv.addEventListener('pointerdown', (e) => {
  const pos = ptrPos(e);
  for (const p of PLUGINS) {
    let took = false;
    try { took = !!p.pointerdown?.(e, pos); } catch (err) { console.error(err); }
    if (took) { pluginGrab = p; cv.setPointerCapture(e.pointerId); return; }
  }
  drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, id: e.pointerId };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (pluginGrab) { try { pluginGrab.pointermove?.(e, ptrPos(e)); } catch (err) { console.error(err); } return; }
  hook('pointerhover', e, ptrPos(e));
  if (drag && drag.id === e.pointerId) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; cv.classList.add('dragging'); }
    if (drag.moved) {
      cam.tx = cam.ty = null;
      cam.x = drag.cx - (dx * dpr) / cam.z; cam.y = drag.cy - (dy * dpr) / cam.z;
      clampCam();
    }
    return;
  }
  const r = cv.getBoundingClientRect();
  hovered = hitTest(e.clientX - r.left, e.clientY - r.top)?.id || null;
  cv.style.cursor = hovered ? 'pointer' : '';
});
cv.addEventListener('pointerup', (e) => {
  if (pluginGrab) { const p = pluginGrab; pluginGrab = null; try { p.pointerup?.(e, ptrPos(e)); } catch (err) { console.error(err); } return; }
  if (drag && !drag.moved) {
    const r = cv.getBoundingClientRect();
    const m = hitTest(e.clientX - r.left, e.clientY - r.top);
    focusMember(m?.id || null, false);
  }
  drag = null;
  cv.classList.remove('dragging');
});
cv.addEventListener('pointercancel', (e) => {
  if (pluginGrab) { const p = pluginGrab; pluginGrab = null; try { p.pointerup?.(e, ptrPos(e)); } catch (err) { console.error(err); } }
  drag = null; cv.classList.remove('dragging');
});
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = cv.getBoundingClientRect();
  setZoom(zoomStep(e.deltaY < 0 ? 1 : -1), { x: e.clientX - r.left, y: e.clientY - r.top });
}, { passive: false });
$('zoomIn').onclick = () => setZoom(zoomStep(1));
$('zoomOut').onclick = () => setZoom(zoomStep(-1));
$('zoomFit').onclick = () => { cam.userZoomed = false; cam.tx = cam.ty = null; computeFit(); cam.z = fitZ; cam.x = MAP.w / 2; cam.y = MAP.h / 2; updateZoomLabel(); };
$('members').addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (card) focusMember(card.dataset.id, true);
});
document.querySelector('.filters').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-filter]');
  if (!b) return;
  filter = b.dataset.filter;
  document.querySelectorAll('.filters button').forEach((x) => x.classList.toggle('on', x === b));
  renderPanel();
});
$('panelToggle').onclick = () => {
  const p = $('panel');
  p.classList.toggle('closed');
  $('panelToggle').setAttribute('aria-expanded', String(!p.classList.contains('closed')));
};
addEventListener('resize', resize);

// 플러그인이 쓰는 공용 핸들. 값이 바뀌는 것(dpr, cam.z 등)은 getter로.
function exposeGuild() {
  window.GUILD = {
    get WORLD() { return WORLD; }, get dpr() { return dpr; }, get scale() { return cam.z / dpr; },
    members, ACTORS, PLUGINS, cam, ctx, cv, CS, CH, FR, sprites,
    reserved, growth: () => growth, roster: () => roster,
    toWorld, screenOf, hitTest, headTop, focusMember, sendTo, assignSpots, chooseSpot, wantOf,
    charName, raceOf, modelOf, iconSVG, drawProviderIcon, actText, rankOf, starsOf, guildRoom: typeof guildRoom === 'function' ? guildRoom : null,
    portraitStyle, spawn, toast, drawBubble, tagFont, now: () => performance.now(),
    STATUS_CHIP, chipKey, RACE, CLASS_LABEL, CHATTER, ACT_LABEL, drawMember, slotOf, tribeOf, tribeOfKey, items2: null
  };
  // 아이템·장신구 2차(16×16 아이콘). 상점 도감은 GUILD.items2가 있을 때만 읽는다.
  fetch('/assets/guild/px/items2/items2.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) window.GUILD.items2 = j; }).catch(() => {});
}

// ── 시작 ─────────────────────────────────────────────────────────────
let stream = null;
async function start() {
  try {
    resize();
    WORLD = await loadWorld();
    MAP.w = WORLD.width; MAP.h = WORLD.height;
    DESKS = WORLD.spots.filter((s) => s.kind === 'desk');
    COOP = WORLD.spots.filter((s) => s.kind === 'coop');
    LEISURE = WORLD.spots.filter((s) => s.kind === 'leisure');
    makeGlows();
    resize();
    CH = await fetch(CHAR_DIR + 'chars.json').then((r) => r.json());
    CH.frames.forEach((n, i) => { FR[n] = i; });
    const imgs = [...new Set(WORLD.statics.map((s) => s.img))];
    const [bg] = await Promise.all([
      loadImg(BASE + 'bg.png'),
      ...(WORLD.outer?.parts || []).map(async (p) => { p.img = await loadImg(BASE + p.file).catch(() => null); }),
      ...imgs.map(async (k) => { staticImg[k] = await loadImg(BASE + k + '.png'); }),
      ...Object.keys(CH.classes).map(async (k) => { sprites[k] = { img: await loadImg(`${CHAR_DIR}${k}.png`) }; })
    ]);
    bgImg = bg;
    await document.fonts.load(`11px Galmuri11`).catch(() => {});
    $('loading').hidden = true;
    if (isMobile()) $('panel').classList.add('closed');
    tickClock();
    setInterval(tickClock, 10000);
    setInterval(renderPanel, 2500);
    setInterval(() => { if (initialized) assignSpots(performance.now()); }, 3000); // 상태 변화가 없어도 산책 시간 확인
    exposeGuild();
    for (const mod of ['./play.js', './interact.js', './pets.js', './shop.js', './social.js', './talk.js', './train.js', './office.js', './daynight.js', './workfx.js', './guests.js', './ledger.js', './feed.js', './titles.js', './traits.js', './spar.js', './quest.js', './butler.js', './staff.js']) {
      import(mod).then((x) => x.default && PLUGINS.push(x.default)).catch((err) => console.warn('플러그인 없음/오류', mod, err.message));
    }
    requestAnimationFrame(frame);

    if (DEMO) {
      const { buildFixtureState } = await import('/demoFixtures.js');
      let tick = 0;
      applyState(buildFixtureState(tick, DEMO));
      setConn('demo', '테스트 데이터');
      setInterval(() => applyState(buildFixtureState(++tick, DEMO)), 6500);
      return;
    }
    try {
      const r = await fetch('/api/state');
      if (!r.ok) throw Error('상태 읽기 실패');
      applyState(await r.json());
      setConn('ok', '실시간 연결');
    } catch { setConn('bad', '연결 끊김'); }
    stream = new EventSource('/api/stream');
    stream.onopen = () => setConn('ok', '실시간 연결');
    stream.onmessage = (e) => {
      try { applyState(JSON.parse(e.data)); setConn('ok', '실시간 연결'); }
      catch (err) { console.error('상태 반영 실패', err); }
    };
    stream.onerror = () => setConn('bad', '다시 연결 중…');
  } catch (err) {
    $('loading').textContent = '플렉서스 본부를 불러오지 못했어요. 새로고침해 주세요.';
    console.error(err);
  }
}
addEventListener('pagehide', () => stream?.close());
start();
