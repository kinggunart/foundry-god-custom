// 길드 성장 플러그인: 길드 레벨 · 길드원 성장(칭호) · 업적(배지) · 해금 목록.
// guild.js는 건드리지 않고 window.GUILD 핸들과 다른 플러그인 공개 핸들(play·pets·shop·social·train)만 읽는다.
// 저장: localStorage 'guild.progress'. 시험: 주소에 ?progress=debug → 경험치가 빨리 오르고 시험 버튼이 생긴다.
// 다른 플러그인용: GUILD.progress.unlocked(id) · register([{ id, lv, kind, name, desc }]) · shopTier() · decorTier()
//                   memberLevel(m) · memberInfo(m) · title(m) · level() · open(tab)
// 그림 규칙: 배지·아이콘·깃발은 전부 도트 격자(1글자 = 1픽셀)로 직접 찍은 것. 이모지 없음, 보라색 없음.
import { levelFor } from '/character-growth.js';

const G = () => window.GUILD;
const Q = new URLSearchParams(location.search);
const DEBUG = Q.get('progress') === 'debug';
const KEY = 'guild.progress';

if (!document.querySelector('link[data-progress-css]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/guild/progress.css'; l.dataset.progressCss = '1';
  document.head.appendChild(l);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayStr = () => new Date().toLocaleDateString('sv-SE');
const fmtDay = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}.${d.getDate()}`; };

// ── 도트 ─────────────────────────────────────────────────────────────
const INK = '#2a2420';
function pix(rows, pal) {
  const c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const BASE_PAL = {
  k: INK, w: '#f9f4e6', y: '#f2c14e', Y: '#c9932b', h: '#fff3a8', r: '#e8574a', R: '#b3302a',
  g: '#6cc04a', G: '#3f8a3a', s: '#c7ced9', S: '#8d96a6', b: '#a0703f', B: '#5a3a22',
  c: '#9fe3f0', C: '#4aa3b8', p: '#f4a3b4', P: '#d0607a'
};
// 배지 테두리(16×16): k 외곽선 · h/l 밝은 쪽 · b 금속 · d 그늘 · f 바탕(분류 색) · r 리본 · w 종이
const FRAMES = {
  shield: { o: [4, 3], rows: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.khhhhhhhhhhhbk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.klffffffffffdk.',
    '..kbffffffffdk..',
    '..kbffffffffdk..',
    '...kbffffffdk...',
    '....kbbffddk....',
    '.....kkddkk.....',
    '.......kk.......'] },
  round: { o: [4, 4], rows: [
    '.....kkkkkk.....',
    '...kkhhhhhbkk...',
    '..khhffffffbdk..',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    'khffffffffffffdk',
    'khffffffffffffdk',
    'khffffffffffffdk',
    'khffffffffffffdk',
    'klffffffffffffdk',
    'klffffffffffffdk',
    '.klffffffffffdk.',
    '.kbffffffffffdk.',
    '..kbdffffffddk..',
    '...kkddddddkk...',
    '.....kkkkkk.....'] },
  hex: { o: [4, 4], rows: [
    '.......kk.......',
    '.....kkhhkk.....',
    '...kkhhffhbkk...',
    '.kkhhffffffbdkk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.klffffffffffdk.',
    '.klffffffffffdk.',
    '.klffffffffffdk.',
    '.kkbdffffffddkk.',
    '...kkbdffddkk...',
    '.....kkddkk.....',
    '.......kk.......'] },
  rosette: { o: [4, 2], rows: [
    '.....kkkkkk.....',
    '...kkhhhhhbkk...',
    '..khhffffffbdk..',
    '..khffffffffdk..',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.klffffffffffdk.',
    '..klffffffffdk..',
    '..kbdffffffddk..',
    '...kkrddddrkk...',
    '...krrkkkkrrk...',
    '..krrk....krrk..',
    '..krrk....krrk..',
    '.krrrk....krrrk.',
    '.kk.kk....kk.kk.'] },
  book: { o: [4, 4], rows: [
    '................',
    '..kkkkkkkkkkkk..',
    '.khhhhhhhhhhhbk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.khffffffffffdk.',
    '.klffffffffffdk.',
    '.kbdddddddddddk.',
    '.kwwwwwwwwwwwwk.',
    '..kkkkkkkkkkkk..'] }
};
const TIER = {
  b: { name: '동', coin: 5, pal: { d: '#6e4424', b: '#a8683a', l: '#d9995c', h: '#f2c79a' } },
  s: { name: '은', coin: 12, pal: { d: '#5b6270', b: '#8d96a6', l: '#c3cad4', h: '#eef1f4' } },
  g: { name: '금', coin: 30, pal: { d: '#8a5f12', b: '#c9932b', l: '#f2c14e', h: '#fff3a8' } }
};
// 분류: 테두리 모양 · 바탕 색 · 리본 색
const CAT = {
  work: { name: '업무', frame: 'shield', f: '#a83a2e', r: '#7a2219' },
  combat: { name: '토벌', frame: 'round', f: '#3b4150', r: '#262a33' },
  mine: { name: '채굴', frame: 'hex', f: '#6b4a2a', r: '#4a321b' },
  pet: { name: '펫', frame: 'rosette', f: '#3d6e68', r: '#b3302a' },
  social: { name: '동료', frame: 'rosette', f: '#8e2f45', r: '#5e1d2d' },
  dex: { name: '도감', frame: 'book', f: '#2f3a4a', r: '#1f2733' },
  event: { name: '이벤트', frame: 'round', f: '#b3302a', r: '#7a2219' },
  growth: { name: '성장', frame: 'shield', f: '#2a2420', r: '#111' }
};
// 문양(8×8)
const EMB = {
  check: ['........', '......ww', '.....ww.', 'w...ww..', 'ww.ww...', '.www....', '..w.....', '........'],
  scroll: ['bwwwwwb.', '.wkkkkw.', '.wwwwww.', '.wkkkww.', '.wwwwww.', '.wkkkkw.', 'bwwwwwb.', '........'],
  moon: ['..www.y.', '.ww.....', 'ww......', 'ww......', 'ww.....w', '.ww...ww', '..wwwww.', '........'],
  team: ['.ww..ww.', '.ww..ww.', '........', 'wwww.www', 'wwww.www', 'wwww.www', '........', '........'],
  clock: ['..wwww..', '.wwkwww.', 'wwwkwwww', 'wwwkkkww', 'wwwwwwww', '.wwwwww.', '..wwww..', '........'],
  sword: ['......ss', '.....sss', '....sss.', 'y..sss..', '.yyss...', '..yy....', '.b.yy...', 'b.......'],
  slime: ['........', '...gg...', '..gggg..', '.gwgggg.', '.gkggkg.', 'gggggggg', 'GGGGGGGG', '........'],
  bat: ['........', 's..ss..s', 'ss.ss.ss', 'ssssssss', 'ssrssrss', '.ss..ss.', 's......s', '........'],
  golem: ['..SSSS..', '.SssssS.', 'SsyssssS', 'SssssysS', 'SsssssSS', '.SSSSSS.', '........', '........'],
  swords: ['s......s', 'ss....ss', '.ss..ss.', '..ssss..', '..ssss..', '.yy..yy.', 'bb....bb', 'b......b'],
  pick: ['.sssss..', 's...bss.', '....b.s.', '...b...s', '..b.....', '.b......', 'b.......', '........'],
  gem: ['..cccc..', '.cwccCc.', 'cwccccCc', 'cccccccC', '.cccccC.', '..ccCC..', '...CC...', '........'],
  paw: ['..w..w..', '.ww..ww.', '........', 'w.wwww.w', '..wwww..', '.wwwwww.', '.ww..ww.', '........'],
  bone: ['ww......', 'www.....', '.www....', '..ww....', '...ww...', '....www.', '.....www', '......ww'],
  heart: ['.pp..pp.', 'pwpppppp', 'pppppppp', 'ppppppPp', '.ppppPp.', '..pppP..', '...pP...', '........'],
  lens: ['.www....', 'wcccw...', 'wcwcw...', 'wcccw...', '.wwwb...', '....bb..', '.....bb.', '......b.'],
  star: ['...yy...', '...yy...', 'yyyyyyyy', '.yyyyyy.', '..yyyy..', '.yy..yy.', 'yy....yy', '........'],
  cake: ['...y....', '...w....', '.wwwwww.', '.wrwwrw.', '.bbbbbb.', '.rrrrrr.', '.bbbbbb.', '........'],
  coin: ['..yyyy..', '.yhyyyY.', 'yhyYYyyY', 'yyyYyyyY', 'yyyYyyyY', 'yyYYYyyY', '.yyyyyY.', '..YYYY..'],
  crown: ['........', 'y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'yryyyyry', 'yyyyyyyy', 'YYYYYYYY', '........'],
  bolt: ['....yy..', '...yy...', '..yy....', '.yyyyyy.', '....yy..', '...yy...', '..yy....', '.y......'],
  chevron: ['y......y', 'yy....yy', '.yy..yy.', '..yyyy..', 'y..yy..y', 'yy....yy', '.yy..yy.', '..yyyy..'],
  // 해금 아이콘
  plant: ['..g.gg..', '.gggg.g.', 'g.ggggg.', '..gGgg..', '...b....', '.bbbbbb.', '..bbbb..', '..bbbb..'],
  stall: ['rwrwrwrw', 'rwrwrwrw', '.r.w.r.w', '........', '.bbbbbb.', '.b....b.', '.b.yy.b.', '.bbbbbb.'],
  flag: ['b.......', 'brrrrr..', 'brrrrrr.', 'brrrrr..', 'b.......', 'b.......', 'b.......', 'b.......'],
  key: ['..yyy...', '.y...y..', '.y...y..', '..yyy...', '...y....', '...yy...', '...y....', '...yy...']
};
const embCache = {};
const emblem = (name) => (embCache[name] ||= pix(EMB[name], BASE_PAL));
const badgeCache = {};
function badgeCanvas(cat, tier, emb, locked) {
  const k = `${cat}|${tier}|${emb}|${locked ? 1 : 0}`;
  if (badgeCache[k]) return badgeCache[k];
  const C = CAT[cat], F = FRAMES[C.frame];
  const pal = locked
    ? { k: '#4a443d', d: '#7d766c', b: '#9a948a', l: '#b5afa4', h: '#cbc5ba', f: '#6b6157', r: '#5b544c', w: '#cbc5ba' }
    : { k: INK, ...TIER[tier].pal, f: C.f, r: C.r, w: '#f9f4e6' };
  const c = pix(F.rows, pal);
  const e = emblem(emb);
  const x = c.getContext('2d');
  if (locked) { // 잠긴 배지: 문양은 그림자 실루엣만
    const t = document.createElement('canvas'); t.width = 8; t.height = 8;
    const tx = t.getContext('2d'); tx.drawImage(e, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#4a443d'; tx.fillRect(0, 0, 8, 8);
    x.drawImage(t, F.o[0], F.o[1]);
  } else x.drawImage(e, F.o[0], F.o[1]);
  return (badgeCache[k] = c);
}
const urlCache = new WeakMap();
const toUrl = (c) => { if (!urlCache.has(c)) urlCache.set(c, c.toDataURL()); return urlCache.get(c); };
const imgTag = (c, s, cls = '') => `<img class="pix ${cls}" src="${toUrl(c)}" width="${c.width * s}" height="${c.height * s}" alt="">`;

// 로비 벽 깃발(12×25, 기울이기 전). c/C/H 천 · t 장식 줄 · 가운데 8×8에 문양
const PENNANT = [
  'yBBBBBBBBBBy', '.kkkkkkkkkk.', '.kHccccccCk.', '.kttttttttk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.',
  '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.',
  '.kHccccccCk.', '.kHccccccCk.', '.kttttttttk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccccccCk.', '.kHccCCccCk.',
  '.kHcCkkCcCk.', '.kHCk..kCCk.', '.kCk....kCk.', '.kk......kk.'
];
const BANNERS = {
  'banner.crest': { emb: 'star', c: '#b3302a', C: '#7a2219', H: '#d9574a', t: '#f2c14e' },
  'banner.pick': { emb: 'pick', c: '#3b4150', C: '#262a33', H: '#566072', t: '#c7ced9' },
  'banner.paw': { emb: 'paw', c: '#3d6e68', C: '#284a46', H: '#5a908a', t: '#f9f4e6' },
  'banner.heart': { emb: 'heart', c: '#efe4c8', C: '#cbbd98', H: '#fbf6ea', t: '#b3302a' },
  'banner.crown': { emb: 'crown', c: '#2a2420', C: '#16120f', H: '#4a413a', t: '#f2c14e' }
};
const bannerCanvas = {};
function pennant(id) {
  if (bannerCanvas[id]) return bannerCanvas[id];
  const b = BANNERS[id];
  const c = pix(PENNANT, { k: INK, y: '#f2c14e', B: '#5a3a22', c: b.c, C: b.C, H: b.H, t: b.t });
  c.getContext('2d').drawImage(emblem(b.emb), 2, 6);
  return (bannerCanvas[id] = c);
}

// ── 데이터: 해금 · 칭호 · 업적 ───────────────────────────────────────
// 길드 레벨별 해금. kind: decor(decor.js 소품) · shop(상점 진열 단계) · banner(로비 벽 깃발) · room(보너스 방)
const UNLOCKS = [
  { lv: 2, id: 'banner.crest', kind: 'banner', name: '길드 문장 깃발', desc: '로비 벽에 빨간 깃발이 걸린다' },
  { lv: 3, id: 'decor.t1', kind: 'decor', name: '꾸미기 1단계', desc: '화분·조명 같은 작은 소품' },
  { lv: 4, id: 'shop.t2', kind: 'shop', name: '상점 2단계 진열', desc: '진열대에 새 물건이 들어온다' },
  { lv: 5, id: 'banner.pick', kind: 'banner', name: '광부 깃발', desc: '광산 일꾼을 기리는 깃발' },
  { lv: 6, id: 'decor.t2', kind: 'decor', name: '꾸미기 2단계', desc: '가구·장식장' },
  { lv: 7, id: 'shop.t3', kind: 'shop', name: '상점 3단계 진열', desc: '희귀한 물건' },
  { lv: 8, id: 'banner.paw', kind: 'banner', name: '펫 깃발', desc: '길드 펫들의 발자국' },
  { lv: 9, id: 'decor.t3', kind: 'decor', name: '꾸미기 3단계', desc: '분수·큰 장식' },
  { lv: 10, id: 'room.vault', kind: 'room', name: '비밀 금고실', desc: '잠긴 보너스 방이 열린다' },
  { lv: 11, id: 'banner.heart', kind: 'banner', name: '동료애 깃발', desc: '친한 동료가 많은 길드의 증표' },
  { lv: 12, id: 'shop.t4', kind: 'shop', name: '상점 4단계 진열', desc: '전설 등급 물건' },
  { lv: 13, id: 'decor.t4', kind: 'decor', name: '꾸미기 4단계', desc: '길드 상징 조형물' },
  { lv: 15, id: 'banner.crown', kind: 'banner', name: '전설의 깃발', desc: '왕관 문양의 검은 깃발' }
];
const KIND = { decor: ['꾸미기', 'plant'], shop: ['상점', 'stall'], banner: ['깃발', 'flag'], room: ['방', 'key'] };
const extraUnlocks = []; // decor.js 등이 register()로 넣는 항목
// 로비 벽(wall1_h19_15) 깃발 자리: 벽 그림 안 x 좌표(FLEXUS 간판 양옆)
const BANNER_SLOTS = [18, 36, 54, 336, 354];
const BANNER_ORDER = ['banner.crest', 'banner.pick', 'banner.paw', 'banner.heart', 'banner.crown'];

// 길드원 칭호: 직업별 5단계(견습 → 정식 → 베테랑 → 마스터 → 전설)
const TIER_LV = [1, 3, 6, 10, 15];
const TITLES = {
  architect: ['견습 설계사', '정식 설계사', '베테랑 설계사', '수석 설계사', '전설의 설계사'],
  knight: ['견습 기사', '정식 기사', '베테랑 기사', '기사단장', '전설의 기사'],
  scholar: ['견습 학자', '정식 학자', '베테랑 학자', '대학자', '전설의 현자'],
  mage: ['견습 마법사', '정식 마법사', '베테랑 마법사', '대마법사', '전설의 마법사'],
  ranger: ['견습 레인저', '정식 레인저', '베테랑 레인저', '레인저 대장', '전설의 명궁'],
  alchemist: ['견습 연금술사', '정식 연금술사', '베테랑 연금술사', '연금술 명인', '전설의 연금술사'],
  guardian: ['견습 수호자', '정식 수호자', '베테랑 수호자', '철벽 수호자', '전설의 수호자'],
  gunner: ['견습 총잡이', '정식 총잡이', '베테랑 총잡이', '명사수', '전설의 총잡이'],
  mechanic: ['견습 정비공', '정식 정비공', '베테랑 정비공', '정비 반장', '전설의 정비공']
};
const TIER_NAME = ['견습', '정식', '베테랑', '마스터', '전설'];

// 업적: val(S)가 goal 이상이면 달성. S = 매초 모으는 통계
const ACH = [
  { id: 'first_done', cat: 'work', tier: 'b', emb: 'check', name: '첫 의뢰 완료', desc: '의뢰를 하나 끝낸다', goal: 1, val: (S) => S.done },
  { id: 'done_10', cat: 'work', tier: 's', emb: 'scroll', name: '의뢰 10건', desc: '의뢰 10건 완료', goal: 10, val: (S) => S.done },
  { id: 'done_50', cat: 'work', tier: 'g', emb: 'scroll', name: '의뢰 50건', desc: '의뢰 50건 완료', goal: 50, val: (S) => S.done },
  { id: 'day_5', cat: 'work', tier: 's', emb: 'bolt', name: '하루 5건', desc: '하루에 의뢰 5건 완료', goal: 5, val: (S) => S.doneToday },
  { id: 'night_owl', cat: 'work', tier: 's', emb: 'moon', name: '밤샘 야근', desc: '자정~새벽 5시에 일하는 길드원', goal: 1, val: (S) => S.night },
  { id: 'full_house', cat: 'work', tier: 's', emb: 'team', name: '전원 출근', desc: '3명 이상 모두 동시에 근무', goal: 1, val: (S) => S.fullHouse },
  { id: 'work_10h', cat: 'work', tier: 'g', emb: 'clock', name: '누적 근무 10시간', desc: '길드원 근무 시간 합계', goal: 600, unit: '분', val: (S) => Math.floor(S.workSec / 60) },
  { id: 'first_kill', cat: 'combat', tier: 'b', emb: 'sword', name: '첫 토벌', desc: '몬스터 한 마리 처치', goal: 1, val: (S) => S.kills.total },
  { id: 'slime_100', cat: 'combat', tier: 'g', emb: 'slime', name: '슬라임 100마리', desc: '슬라임 100마리 처치', goal: 100, val: (S) => S.kills.slime },
  { id: 'bat_30', cat: 'combat', tier: 's', emb: 'bat', name: '박쥐 30마리', desc: '박쥐 30마리 처치', goal: 30, val: (S) => S.kills.bat },
  { id: 'golem_10', cat: 'combat', tier: 's', emb: 'golem', name: '골렘 10마리', desc: '광석 골렘 10마리 처치', goal: 10, val: (S) => S.kills.golem },
  { id: 'wave_win', cat: 'combat', tier: 'b', emb: 'swords', name: '침략 격퇴', desc: '몬스터 침략을 막아 낸다', goal: 1, val: (S) => S.ev.win },
  { id: 'ore_1', cat: 'mine', tier: 'b', emb: 'pick', name: '첫 광석', desc: '광석 하나 캐기', goal: 1, val: (S) => S.ore },
  { id: 'ore_100', cat: 'mine', tier: 's', emb: 'gem', name: '광석 100개', desc: '광석 100개 캐기', goal: 100, val: (S) => S.ore },
  { id: 'ore_1000', cat: 'mine', tier: 'g', emb: 'gem', name: '광석 1000개', desc: '광석 1000개 캐기', goal: 1000, val: (S) => S.ore },
  { id: 'bonus_vein', cat: 'mine', tier: 'b', emb: 'coin', name: '풍년 광맥', desc: '풍년 광맥 이벤트를 만난다', goal: 1, val: (S) => S.ev.ore },
  { id: 'pet_10', cat: 'pet', tier: 'b', emb: 'bone', name: '펫 보물 10개', desc: '펫이 아이템 10개를 주워 온다', goal: 10, val: (S) => S.petItems },
  { id: 'pet_100', cat: 'pet', tier: 'g', emb: 'bone', name: '펫 수집왕', desc: '펫 아이템 100개', goal: 100, val: (S) => S.petItems },
  { id: 'pet_all', cat: 'pet', tier: 's', emb: 'paw', name: '모두 쓰다듬기', desc: '모든 펫을 한 번씩 쓰다듬는다', goal: 1, val: (S) => S.petAll },
  { id: 'friend_1', cat: 'social', tier: 'b', emb: 'heart', name: '친해진 동료', desc: '친밀도 10 이상인 동료 한 쌍', goal: 1, val: (S) => S.pairs10 },
  { id: 'friend_3', cat: 'social', tier: 's', emb: 'heart', name: '친한 동료 3쌍', desc: '친밀도 10 이상인 쌍 3개', goal: 3, val: (S) => S.pairs10 },
  { id: 'best_buddy', cat: 'social', tier: 'g', emb: 'heart', name: '평생 단짝', desc: '한 쌍의 친밀도 50', goal: 50, val: (S) => S.maxFriend },
  { id: 'dex_mon_half', cat: 'dex', tier: 'b', emb: 'lens', name: '도감 몬스터 절반', desc: '몬스터 도감 50%', goal: 50, unit: '%', val: (S) => S.dex.mon },
  { id: 'dex_50', cat: 'dex', tier: 's', emb: 'lens', name: '도감 절반', desc: '전체 도감 50%', goal: 50, unit: '%', val: (S) => S.dex.all },
  { id: 'dex_75', cat: 'dex', tier: 's', emb: 'lens', name: '도감 75%', desc: '전체 도감 75%', goal: 75, unit: '%', val: (S) => S.dex.all },
  { id: 'dex_100', cat: 'dex', tier: 'g', emb: 'star', name: '도감 완성', desc: '전체 도감 100%', goal: 100, unit: '%', val: (S) => S.dex.all },
  { id: 'bday', cat: 'event', tier: 'b', emb: 'cake', name: '생일 파티', desc: '길드원 생일을 축하한다', goal: 1, val: (S) => S.ev.bday },
  { id: 'merchant', cat: 'event', tier: 'b', emb: 'coin', name: '떠돌이 상인', desc: '떠돌이 상인을 만난다', goal: 1, val: (S) => S.ev.shop },
  { id: 'events_10', cat: 'event', tier: 's', emb: 'bolt', name: '사건 사고 10번', desc: '이벤트 10번 겪기', goal: 10, val: (S) => S.ev.total },
  { id: 'guild_5', cat: 'growth', tier: 's', emb: 'crown', name: '길드 Lv5', desc: '길드 레벨 5 달성', goal: 5, val: (S) => S.guildLv },
  { id: 'guild_10', cat: 'growth', tier: 'g', emb: 'crown', name: '길드 Lv10', desc: '길드 레벨 10 달성', goal: 10, val: (S) => S.guildLv },
  { id: 'member_vet', cat: 'growth', tier: 's', emb: 'chevron', name: '베테랑 탄생', desc: '길드원 한 명이 Lv6', goal: 6, val: (S) => S.maxMemberLv },
  { id: 'member_legend', cat: 'growth', tier: 'g', emb: 'star', name: '전설의 길드원', desc: '길드원 한 명이 Lv15', goal: 15, val: (S) => S.maxMemberLv }
];
// 길드 경험치: 의뢰 완료 30 · 몬스터 3~8 · 광석 1 · 이벤트 15 · 침략 격퇴 20
const GXP = { done: 30, kill: { slime: 3, bat: 4, golem: 8 }, ore: 1, event: 15, win: 20 };
// 길드원 경험치(기존 character-growth 경험치에 더함): 근무 15초당 1 · 훈련 10초당 1 · 처치 6(골렘 12) · 훈련 레벨업 15
const MXP = { workSec: 15, gymSec: 10, kill: 6, golem: 12, trainUp: 15 };
const needFor = (L) => 50 + 30 * (L - 1); // L → L+1

// ── 저장 ─────────────────────────────────────────────────────────────
function freshStore() {
  return { v: 1, gxp: 0, glv: 1, mxp: {}, mlog: {}, ach: {}, doneKeys: [], day: { date: todayStr(), n: 0 },
    st: { done: 0, workSec: 0, night: 0, fullHouse: 0, kills: { slime: 0, bat: 0, golem: 0 }, ore: 0, ev: { bday: 0, ore: 0, shop: 0, win: 0, raid: 0, total: 0 } },
    coins: 0, seenAch: 0, titles: {} };
}
const store = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && v.v === 1) {
      const f = freshStore();
      return { ...f, ...v, st: { ...f.st, ...v.st, kills: { ...f.st.kills, ...v.st?.kills }, ev: { ...f.st.ev, ...v.st?.ev } }, day: v.day || f.day };
    }
  } catch {}
  const f = freshStore(); f.fresh = true; return f;
})();
let dirty = false, savedAt = 0;
const mark = () => { dirty = true; };
function save(force) {
  const now = performance.now();
  if (!dirty || (!force && now - savedAt < 2000)) return;
  dirty = false; savedAt = now;
  const out = { ...store }; delete out.fresh;
  try { localStorage.setItem(KEY, JSON.stringify(out)); } catch {}
}
addEventListener('pagehide', () => save(true));

// ── 길드 레벨 ────────────────────────────────────────────────────────
function guildInfo() {
  let L = 1, rest = store.gxp;
  while (rest >= needFor(L) && L < 99) { rest -= needFor(L); L++; }
  const need = needFor(L);
  return { level: L, xp: store.gxp, into: rest, need, pct: Math.floor((rest / need) * 100) };
}
const allUnlocks = () => {
  const ids = new Set(UNLOCKS.map((u) => u.id));
  return [...UNLOCKS, ...extraUnlocks.filter((u) => !ids.has(u.id))].sort((a, b) => a.lv - b.lv);
};
function roomReady(u) {
  const rooms = G()?.WORLD?.rooms || [];
  return rooms.some((r) => r.id === 'vault' || r.id === u.room || r.locked);
}
function unlocked(id) {
  const u = allUnlocks().find((x) => x.id === id);
  if (!u) return true; // 모르는 id는 막지 않는다
  return guildInfo().level >= u.lv;
}
const tierCount = (prefix) => UNLOCKS.filter((u) => u.id.startsWith(prefix) && unlocked(u.id)).length;

function addGuildXP(n, why) {
  if (!(n > 0)) return;
  const before = guildInfo().level;
  store.gxp += Math.round(n);
  mark();
  const after = guildInfo().level;
  if (after > before) levelUp(before, after);
  chipDirty = true;
  if (why) recentGain = { n: Math.round(n), why, at: performance.now() };
}

// ── 길드원 성장 ──────────────────────────────────────────────────────
const idOf = (m) => (typeof m === 'string' ? m : m?.id);
function memberXP(m) {
  const id = idOf(m);
  const base = G()?.growth?.()?.[id]?.xp || 0;
  return base + (store.mxp[id] || 0);
}
function classOf(m) {
  const mm = typeof m === 'string' ? G()?.members.get(m) : m;
  return String(mm?.key || '').split('_')[1] || '';
}
const tierOf = (lv) => { let t = 0; TIER_LV.forEach((x, i) => { if (lv >= x) t = i; }); return t; };
function memberInfo(m) {
  const xp = memberXP(m);
  const g = levelFor(xp);
  const t = tierOf(g.level);
  const cls = classOf(m);
  const label = G()?.CLASS_LABEL?.[cls] || '길드원';
  const title = TITLES[cls]?.[t] || `${TIER_NAME[t]} ${label}`;
  return { ...g, xp, tier: t, tierName: TIER_NAME[t], title };
}
function addMemberXP(m, n, why) {
  const id = idOf(m);
  if (!id || !(n > 0)) return;
  const mm = G()?.members.get(id);
  const before = mm ? memberInfo(mm).tier : 0;
  store.mxp[id] = (store.mxp[id] || 0) + n;
  const lg = (store.mlog[id] ||= { work: 0, train: 0, fight: 0 });
  if (why) lg[why] = (lg[why] || 0) + n;
  mark();
  if (mm) {
    const info = memberInfo(mm);
    if (info.tier > before && store.titles[id] !== info.title) {
      store.titles[id] = info.title;
      try { G().toast('promo', mm.data, `승급! ${info.title}`, `Lv${info.level} 달성`); } catch {}
      memberConfetti(mm);
    }
  }
}

// ── 통계 수집 ────────────────────────────────────────────────────────
const prevDone = new Map();
let trackMon = new Set();
let lastOre = null;
let evObserved = null;
const lastTrain = new Map();
let workAcc = new Map(), gymAcc = new Map();
function onStateDone(list) {
  const today = todayStr();
  if (store.day.date !== today) store.day = { date: today, n: 0 };
  for (const a of list) {
    const done = a.runStatus === 'completed' || a.state === 'celebrating';
    const was = prevDone.get(a.id);
    prevDone.set(a.id, done);
    if (!done || was !== false) continue;
    const key = `${a.id}:${a.liveStepId || a.updatedAt || ''}`;
    if (store.doneKeys.includes(key)) continue;
    store.doneKeys.push(key); store.doneKeys = store.doneKeys.slice(-300);
    store.st.done++; store.day.n++;
    addGuildXP(GXP.done, '의뢰 완료');
    mark();
  }
}
function trackKills() {
  const P = G()?.play;
  if (!P?.monsters) return;
  for (const mon of trackMon) {
    if (mon.state !== 'dead') continue;
    trackMon.delete(mon);
    if (!(mon.hp <= 0)) continue; // 도망
    const kind = store.st.kills[mon.kind] !== undefined ? mon.kind : 'slime';
    store.st.kills[kind]++;
    addGuildXP(GXP.kill[kind] || 3, '몬스터 처치');
    // 근처에서 싸운 길드원이 경험치를 나눠 받는다
    for (const m of G().members.values()) {
      if (m.leaving) continue;
      if (Math.hypot(m.gx - mon.gx, m.gy - mon.gy) <= 3) addMemberXP(m, kind === 'golem' ? MXP.golem : MXP.kill, 'fight');
    }
    mark();
  }
  try { for (const mon of P.monsters()) trackMon.add(mon); } catch {}
}
function trackOre() {
  const b = G()?.play?.bank;
  if (!b) return;
  if (lastOre === null) { lastOre = b.ore; return; }
  if (b.ore > lastOre) { const d = b.ore - lastOre; store.st.ore += d; addGuildXP(GXP.ore * d, '광석'); mark(); }
  lastOre = b.ore;
}
// play.js 이벤트 알림(#playEvents의 .pev.k-종류)을 보고 이벤트를 센다
function watchEvents() {
  const box = document.getElementById('playEvents');
  if (!box || evObserved === box) return;
  evObserved = box;
  const seen = new WeakSet();
  new MutationObserver((recs) => {
    for (const r of recs) for (const n of r.addedNodes) {
      if (!(n instanceof HTMLElement) || seen.has(n) || !n.classList.contains('pev')) continue;
      seen.add(n);
      const k = [...n.classList].find((c) => c.startsWith('k-'))?.slice(2);
      const ev = store.st.ev;
      if (k === 'bday' || k === 'ore' || k === 'shop' || k === 'raid') { ev[k]++; ev.total++; addGuildXP(GXP.event, '이벤트'); }
      else if (k === 'win') { ev.win++; addGuildXP(GXP.win, '침략 격퇴'); }
      mark();
    }
  }).observe(box, { childList: true });
}
function trackMembers(dt) {
  const g = G();
  const hr = new Date().getHours();
  let working = 0, total = 0;
  for (const m of g.members.values()) {
    if (m.leaving || m.data?.isSubagent) continue;
    total++;
    if (m.status === 'working') {
      working++;
      store.st.workSec += dt;
      const a = (workAcc.get(m.id) || 0) + dt;
      if (a >= MXP.workSec) { workAcc.set(m.id, a - MXP.workSec); addMemberXP(m, 1, 'work'); } else workAcc.set(m.id, a);
      if (hr < 5) store.st.night = 1;
    } else if (m.atSpot && m.spot?.act === 'gym') {
      const a = (gymAcc.get(m.id) || 0) + dt;
      if (a >= MXP.gymSec) { gymAcc.set(m.id, a - MXP.gymSec); addMemberXP(m, 1, 'train'); } else gymAcc.set(m.id, a);
    }
    // train.js가 레벨을 알려 주면 오를 때마다 보너스
    const T = g.train;
    if (T) {
      let tl = null;
      try { tl = typeof T.level === 'function' ? T.level(m) ?? T.level(m.id) : null; } catch {}
      if (typeof tl === 'object' && tl) tl = tl.level;
      if (Number.isFinite(tl)) {
        const p = lastTrain.get(m.id);
        if (p !== undefined && tl > p) addMemberXP(m, MXP.trainUp * (tl - p), 'train');
        lastTrain.set(m.id, tl);
      }
    }
  }
  if (total >= 3 && working === total) store.st.fullHouse = 1;
  mark();
}
function readSocial() {
  try {
    const v = JSON.parse(localStorage.getItem('guild.social') || 'null');
    const vals = Object.values(v?.pairs || {}).map(Number).filter(Number.isFinite);
    return { pairs10: vals.filter((n) => n >= 10).length, max: vals.length ? Math.max(...vals) : 0 };
  } catch { return { pairs10: 0, max: 0 }; }
}
let S = null;
function stats() {
  const g = G();
  const st = store.st;
  let dexKills = {}, dexC = { mon: 0, all: 0 }, petAll = 0, petItems = 0;
  try { const d = g.shop?.dex?.data; if (d?.mon) for (const [k, r] of Object.entries(d.mon)) dexKills[k] = r?.kills | 0; } catch {}
  try { const c = g.shop?.dex?.completion?.(); if (c) dexC = c; } catch {}
  try { petItems = g.pets?.stats?.().total | 0; } catch {}
  try {
    const list = g.pets?.list || [];
    const dp = g.shop?.dex?.data?.pet || {};
    if (list.length && list.every((p) => (dp[p.id]?.taps | 0) > 0)) petAll = 1;
  } catch {}
  const kills = {};
  for (const k of ['slime', 'bat', 'golem']) kills[k] = Math.max(st.kills[k] | 0, dexKills[k] | 0);
  kills.total = kills.slime + kills.bat + kills.golem;
  const soc = readSocial();
  let maxMemberLv = 1;
  for (const m of g.members.values()) maxMemberLv = Math.max(maxMemberLv, memberInfo(m).level);
  const today = todayStr();
  S = {
    done: st.done, doneToday: store.day.date === today ? store.day.n : 0, workSec: st.workSec, night: st.night, fullHouse: st.fullHouse,
    kills, ore: st.ore, ev: st.ev, petItems, petAll, pairs10: soc.pairs10, maxFriend: soc.max,
    dex: { mon: dexC.mon | 0, all: dexC.all | 0 }, guildLv: guildInfo().level, maxMemberLv
  };
  return S;
}
function checkAchievements(silent) {
  const s = stats();
  for (const a of ACH) {
    if (store.ach[a.id]) continue;
    let v = 0;
    try { v = a.val(s) || 0; } catch {}
    if (v < a.goal) continue;
    store.ach[a.id] = Date.now();
    const coin = TIER[a.tier].coin;
    if (!silent) {
      payCoins(coin);
      queueToast(() => achToast(a, coin));
      window.dispatchEvent(new CustomEvent('guild:achievement', { detail: { id: a.id } }));
    }
    mark();
  }
  renderBtnCount();
}
function payCoins(n) {
  store.coins += n;
  const P = G()?.play;
  if (P?.addCoin) P.addCoin(n);
  else { try { const k = 'guild.coin'; localStorage.setItem(k, String((parseInt(localStorage.getItem(k) || '0', 10) || 0) + n)); } catch {} }
}

// ── 알림 · 축하 ──────────────────────────────────────────────────────
const toastQ = [];
let toastAt = 0;
function queueToast(fn) { toastQ.push(fn); }
function pumpToasts(now) {
  if (!toastQ.length || now < toastAt) return;
  toastAt = now + 1300;
  try { toastQ.shift()(); } catch (err) { console.error(err); }
}
function pushToast(html, cls) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `plate toast prg-toast ${cls || ''}`;
  el.innerHTML = html;
  el.addEventListener('click', () => openPop(cls === 'lvup' ? 'guild' : 'ach'));
  box.prepend(el);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4800);
}
function achToast(a, coin) {
  pushToast(`${imgTag(badgeCanvas(a.cat, a.tier, a.emb), 2, 'bdg')}
    <div><b>업적 달성! ${esc(a.name)}</b><span class="prg-sub">${esc(a.desc)} · <em>금화 +${coin}</em></span></div>`, 'ach');
}
function levelUp(from, to) {
  const opened = allUnlocks().filter((u) => u.lv > from && u.lv <= to);
  const names = opened.map((u) => (u.kind === 'room' && !roomReady(u) ? `${u.name}(예정)` : u.name));
  queueToast(() => pushToast(`<span class="prg-lvbox"><small>Lv</small>${to}</span>
    <div><b>길드 레벨 업!</b><span class="prg-sub">${names.length ? '해금: ' + esc(names.join(' · ')) : '길드가 한층 커졌다'}</span></div>`, 'lvup'));
  confetti();
  for (const m of G()?.members.values() || []) if (!m.leaving && m.fade >= 1) memberConfetti(m);
  chipBump = true;
  for (const u of opened) window.dispatchEvent(new CustomEvent('guild:unlock', { detail: { id: u.id, kind: u.kind, level: u.lv } }));
  window.dispatchEvent(new CustomEvent('guild:levelup', { detail: { level: to, unlocks: opened.map((u) => u.id) } }));
  renderPopIfOpen();
}
const CONF_COLS = ['#f2c14e', '#e8574a', '#f9f4e6', '#c7ced9', '#b3302a', '#fff3a8'];
const conf = [];
function confetti() {
  const g = G(); if (!g) return;
  const r = chip?.getBoundingClientRect();
  const dpr = g.dpr;
  const ox = r ? (r.left + r.width / 2) * dpr : g.cv.width / 2, oy = r ? r.bottom * dpr : 80 * dpr;
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (180 + Math.random() * 260) * dpr;
    conf.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, life: 2.4 + Math.random(), s: Math.round((2 + Math.random() * 2) * dpr), c: CONF_COLS[i % CONF_COLS.length], w: Math.random() * 6 });
  }
}
function memberConfetti(m) {
  const g = G(); if (!g) return;
  for (let i = 0; i < 18; i++) g.spawn({ x: m.x + (Math.random() - 0.5) * 16, y: g.headTop(m) - 4, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, g: 120, life: 1.5, max: 1.5, c: CONF_COLS[i % CONF_COLS.length], s: 2 });
}

// ── 화면: 길드 레벨 칩 · 아이콘 버튼 · 팝업 ───────────────────────────
let chip = null, chipDirty = true, chipBump = false, recentGain = null;
let popTab = 'guild', achCat = 'all';
const BTN_ICON = () => badgeCanvas('event', 'g', 'star');
function mountChip() {
  const plate = document.querySelector('.guild-plate');
  const host = plate?.parentElement || document.querySelector('.hud-top') || document.getElementById('stage');
  if (!host) return;
  if (!chip) {
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'plate prg-chip';
    chip.title = '길드 레벨 · 눌러서 성장 보기';
    chip.addEventListener('click', () => openPop('guild'));
  }
  if (chip.parentElement !== host || (plate && chip.previousElementSibling !== plate)) {
    if (plate) plate.after(chip); else host.prepend(chip);
    chipDirty = true;
  }
}
function renderChip() {
  if (!chip || !chipDirty) return;
  chipDirty = false;
  const gi = guildInfo();
  chip.innerHTML = `<span class="prg-ck">길드</span><span class="prg-cl"><small>Lv</small>${gi.level}</span>
    <span class="prg-cbar"><span class="prg-ctrk"><i style="width:${gi.pct}%"></i></span><small>${gi.into}/${gi.need}</small></span>`;
  if (chipBump) { chipBump = false; chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
}
// 아이콘 버튼·팝업: shop.js의 공용 UI(GUILD.ui.addIconButton · popup)를 써서 상점·강화·도감과 같은 모양으로 붙는다.
let iconH = null, popH = null;
function mountBtn() {
  if (iconH) return;
  const g = G();
  const add = (ui) => {
    if (iconH || !ui?.addIconButton) return;
    iconH = ui.addIconButton({ id: 'progress', title: '업적 · 길드 성장', icon: BTN_ICON(), order: 110,
      onClick: () => { if (popH?.open) popH.close('toggle'); else openPop('ach'); } });
    renderBtnCount();
  };
  if (g.ui?.addIconButton) add(g.ui);
  else if (!mountBtn.queued) {
    mountBtn.queued = true;
    (g.uiQueue ||= []).push(add);
    addEventListener('guild:ui', (e) => add(e.detail || G().ui), { once: true });
  }
}
function renderBtnCount() {
  if (!iconH) return;
  const n = Object.keys(store.ach).length;
  iconH.setBadge(Math.max(0, n - (store.seenAch || 0)));
  iconH.setTitle(`업적 ${n}/${ACH.length} · 길드 Lv${guildInfo().level}`);
}

function openPop(tab) {
  if (tab) popTab = tab;
  const ui = G()?.ui;
  if (!ui?.popup) return;
  if (popH?.open) { renderPop(); return; }
  popH = ui.popup({
    title: '길드 성장', icon: BTN_ICON(), width: 600, iconId: iconH ? 'progress' : undefined,
    content: (body) => {
      body.classList.add('prg-pop');
      body.innerHTML = `<div class="prg-tabs" role="tablist">
          <button type="button" data-tab="guild">길드</button><button type="button" data-tab="ach">업적</button><button type="button" data-tab="mem">길드원</button>
        </div><div class="prg-body"></div>`;
      body.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tab]');
        if (t) { popTab = t.dataset.tab; renderPop(); return; }
        const c = e.target.closest('[data-cat]');
        if (c) { achCat = c.dataset.cat; renderPop(); return; }
        const d = e.target.closest('[data-dbg]');
        if (d) debugAct(d.dataset.dbg);
      });
    },
    onClose: () => { popH = null; iconH?.setActive?.(false); }
  });
  iconH?.setActive?.(true);
  renderPop();
}
function closePop() { popH?.close('close'); }
const popOpen = () => !!popH?.open;
function renderPopIfOpen() { if (popOpen()) renderPop(); }
let popRenderedAt = 0;
function renderPop() {
  if (!popOpen()) return;
  popRenderedAt = performance.now();
  const root = popH.body;
  root.querySelectorAll('.prg-tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === popTab); b.setAttribute('aria-selected', String(b.dataset.tab === popTab)); });
  const body = root.querySelector('.prg-body');
  const scroll = body.scrollTop;
  body.innerHTML = popTab === 'guild' ? guildView() : popTab === 'mem' ? memView() : achView();
  body.scrollTop = scroll;
  if (popTab === 'ach') { store.seenAch = Object.keys(store.ach).length; mark(); renderBtnCount(); }
}
function guildView() {
  const gi = guildInfo();
  const rows = allUnlocks().map((u) => {
    const open = gi.level >= u.lv;
    const future = u.kind === 'room' && !roomReady(u);
    const [kname, ico] = KIND[u.kind] || ['기타', 'star'];
    const state = future ? (open ? '<span class="prg-st fut">맵에 방 없음 · 예정</span>' : '<span class="prg-st fut">예정</span>')
      : open ? '<span class="prg-st on">열림</span>' : `<span class="prg-st">Lv${u.lv} 필요</span>`;
    return `<li class="${open ? 'open' : 'lock'}${future ? ' fut' : ''}">
      <span class="prg-ulv">Lv<b>${u.lv}</b></span>
      <span class="prg-uic">${imgTag(emblem(ico), 2)}</span>
      <span class="prg-utx"><b>${esc(u.name)}</b><small>${esc(kname)} · ${esc(u.desc || '')}</small></span>${state}</li>`;
  }).join('');
  const dbg = DEBUG ? `<div class="prg-dbg"><b>시험</b><button type="button" data-dbg="xp">길드 +100 XP</button><button type="button" data-dbg="lv">레벨 업</button><button type="button" data-dbg="mxp">길드원 +200 XP</button><button type="button" data-dbg="ach">업적 하나</button><button type="button" data-dbg="reset">초기화</button></div>` : '';
  return `<div class="prg-lv">
      <div class="prg-lvbig"><small>길드 Lv</small><b>${gi.level}</b></div>
      <div class="prg-lvinfo">
        <div class="prg-trk big"><i style="width:${gi.pct}%"></i></div>
        <div class="prg-lvnum"><b>${gi.into}</b> / ${gi.need} XP · 다음 레벨까지 <b>${gi.need - gi.into}</b></div>
        <div class="prg-src">의뢰 완료 <b>+${GXP.done}</b> · 몬스터 <b>+3~8</b> · 광석 <b>+1</b> · 이벤트 <b>+${GXP.event}</b></div>
      </div>
    </div>
    <div class="prg-h">레벨 보상</div>
    <ul class="prg-road">${rows}</ul>${dbg}`;
}
function achView() {
  const s = S || stats();
  const n = Object.keys(store.ach).length;
  const cats = ['all', ...Object.keys(CAT)];
  const chips = cats.map((c) => {
    const list = ACH.filter((a) => c === 'all' || a.cat === c);
    const got = list.filter((a) => store.ach[a.id]).length;
    return `<button type="button" data-cat="${c}" class="${achCat === c ? 'on' : ''}">${c === 'all' ? '전체' : CAT[c].name}<i>${got}/${list.length}</i></button>`;
  }).join('');
  const cards = ACH.filter((a) => achCat === 'all' || a.cat === achCat).map((a) => {
    const done = store.ach[a.id];
    let v = 0; try { v = a.val(s) || 0; } catch {}
    const p = Math.max(0, Math.min(100, Math.floor((v / a.goal) * 100)));
    const unit = a.unit || '';
    const prog = done ? `<span class="prg-done">달성 ${fmtDay(done)}</span>`
      : `<span class="prg-trk"><i style="width:${p}%"></i></span><small>${Math.min(v, a.goal)}${unit}/${a.goal}${unit}</small>`;
    return `<li class="prg-ach ${done ? 'got' : 'lock'} t-${a.tier}">
      <span class="prg-bdg">${imgTag(badgeCanvas(a.cat, a.tier, a.emb, !done), 3)}</span>
      <span class="prg-atx"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small><span class="prg-ap">${prog}</span></span>
      <span class="prg-rw" title="보상">${TIER[a.tier].name}<b>+${TIER[a.tier].coin}</b></span></li>`;
  }).join('');
  return `<div class="prg-sum"><span>업적 <b>${n}</b> / ${ACH.length}</span><span>받은 금화 <b>${store.coins}</b></span></div>
    <div class="prg-cats">${chips}</div><ul class="prg-achs">${cards}</ul>`;
}
function memView() {
  const g = G();
  const list = [...g.members.values()].filter((m) => !m.leaving).map((m) => ({ m, i: memberInfo(m) })).sort((a, b) => b.i.xp - a.i.xp);
  if (!list.length) return '<p class="prg-empty">길드원이 없어요</p>';
  const rows = list.map(({ m, i }) => {
    const lg = store.mlog[m.id] || {};
    const nxt = TIER_LV[i.tier + 1];
    return `<li>
      <div class="portrait r-${m.race}" style="${g.portraitStyle(m.key, 40, 1)}"></div>
      <div class="prg-mtx">
        <div class="prg-mtop"><b class="prg-mn">${esc(g.charName(m.data))}</b><span class="prg-tt t${i.tier}">${esc(i.title)}</span><span class="prg-mlv"><small>Lv</small>${i.level}</span></div>
        <div class="prg-mbar"><span class="prg-trk"><i style="width:${i.percent}%"></i></span><small>${nxt ? `Lv${nxt}에 ${TIER_NAME[i.tier + 1]}` : '최고 칭호'}</small></div>
        <div class="prg-msrc">근무 +${lg.work | 0} · 훈련 +${lg.train | 0} · 토벌 +${lg.fight | 0}</div>
      </div></li>`;
  }).join('');
  return `<div class="prg-h">칭호: ${TIER_NAME.map((t, k) => `${t} Lv${TIER_LV[k]}`).join(' → ')}</div><ul class="prg-mems">${rows}</ul>`;
}

// ── 시험(?progress=debug) ────────────────────────────────────────────
function debugAct(k) {
  const g = G();
  if (k === 'xp') addGuildXP(100, '시험');
  else if (k === 'lv') { const gi = guildInfo(); addGuildXP(gi.need - gi.into, '시험'); }
  else if (k === 'mxp') for (const m of g.members.values()) addMemberXP(m, 200, 'work');
  else if (k === 'ach') {
    const a = ACH.find((x) => !store.ach[x.id]);
    if (a) { store.ach[a.id] = Date.now(); payCoins(TIER[a.tier].coin); queueToast(() => achToast(a, TIER[a.tier].coin)); mark(); renderBtnCount(); }
  } else if (k === 'reset') { Object.assign(store, freshStore()); mark(); save(true); chipDirty = true; }
  renderPopIfOpen();
}

// ── 로비 벽 깃발(깊이 정렬되는 액터) ─────────────────────────────────
let bannerActors = [];
function setupBanners() {
  const g = G(), W = g?.WORLD;
  if (!W || bannerActors.length) return;
  const i = W.staticIndex?.get('wall1_h19_15');
  if (i === undefined) return;
  const wall = W.statics[i];
  const gx0 = wall.fp[0], gy = wall.fp[3];
  BANNER_SLOTS.forEach((bx, k) => {
    const id = BANNER_ORDER[k];
    const cx = bx + 6;
    const a = {
      id, gx: gx0 + cx / 32, gy: gy + 0.02,
      x: wall.x + cx, y: wall.y + Math.round(cx / 2) + 78,
      draw() {
        if (!unlocked(id)) return;
        const c = pennant(id), ctx = g.ctx;
        ctx.save(); ctx.imageSmoothingEnabled = false;
        const top = wall.y + 8;
        for (let col = 0; col < c.width; col++) { // 벽 기울기(2px에 1px)에 맞춰 세로줄마다 내린다
          const sx = bx + col;
          ctx.drawImage(c, col, 0, 1, c.height, wall.x + sx, top + Math.floor(sx / 2), 1, c.height);
        }
        ctx.restore();
      }
    };
    bannerActors.push(a);
    g.ACTORS.add(a);
  });
}

// ── 공개 핸들 ────────────────────────────────────────────────────────
function expose() {
  const g = G();
  if (!g) return;
  g.progress = {
    level: () => guildInfo().level,
    info: () => guildInfo(),
    addXP: (n, why) => addGuildXP(n, why),
    unlocked,
    unlocks: () => allUnlocks().map((u) => ({ ...u, open: unlocked(u.id), future: u.kind === 'room' && !roomReady(u) })),
    // decor.js 등이 자기 항목을 해금 목록에 올린다: register([{ id, lv, kind: 'decor', name, desc }])
    register: (items) => { for (const u of [].concat(items || [])) if (u?.id && Number.isFinite(+u.lv)) { const i = extraUnlocks.findIndex((x) => x.id === u.id); const v = { kind: 'decor', ...u, lv: +u.lv }; if (i >= 0) extraUnlocks[i] = v; else extraUnlocks.push(v); } renderPopIfOpen(); },
    shopTier: () => 1 + tierCount('shop.t'),
    decorTier: () => tierCount('decor.t'),
    banners: () => BANNER_ORDER.filter(unlocked),
    memberLevel: (m) => memberInfo(m).level,
    memberInfo: (m) => memberInfo(m),
    title: (m) => memberInfo(m).title,
    addMemberXP: (m, n, why) => addMemberXP(m, n, why),
    achievements: () => ACH.map((a) => ({ id: a.id, cat: a.cat, tier: a.tier, name: a.name, done: !!store.ach[a.id], at: store.ach[a.id] || null })),
    stats: () => stats(),
    open: (tab) => openPop(tab),
    close: closePop
  };
  if (DEBUG) g.progress.debug = { act: debugAct, store };
}
expose();

// ── 플러그인 ─────────────────────────────────────────────────────────
let tick = 0, booted = false, lastMount = 0;
const plugin = {
  name: 'progress',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!g.progress) expose();
    if (!booted) {
      booted = true;
      setupBanners();
      // 처음 쓰는 저장소면 이미 채운 조건은 조용히 달성 처리(보상 폭탄 방지)
      checkAchievements(!!store.fresh);
      for (const m of g.members.values()) store.titles[m.id] ||= memberInfo(m).title;
      delete store.fresh;
      mark();
    }
    if (nowMs - lastMount > 500) { lastMount = nowMs; mountChip(); mountBtn(); watchEvents(); }
    trackKills();
    trackMembers(dt);
    if (DEBUG) {
      addGuildXP(dt * 25);
      for (const m of g.members.values()) if (!m.leaving) addMemberXP(m, dt * 20, 'work');
    }
    tick += dt;
    if (tick >= 1) {
      tick = 0;
      trackOre();
      checkAchievements(false);
      if (popOpen() && nowMs - popRenderedAt > 2000 && popTab !== 'ach') renderPop();
    }
    pumpToasts(nowMs);
    renderChip();
    save(false);
    // 화면 꽃가루
    for (let i = conf.length - 1; i >= 0; i--) {
      const p = conf[i];
      p.life -= dt;
      if (p.life <= 0) { conf.splice(i, 1); continue; }
      p.vy += 520 * g.dpr * dt; p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 0.6 * dt;
      p.x += (p.vx + Math.sin(nowMs / 160 + p.w) * 30 * g.dpr) * dt; p.y += p.vy * dt;
    }
  },
  drawUI() {
    if (!conf.length) return;
    const ctx = G().ctx;
    for (const p of conf) {
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
    }
    ctx.globalAlpha = 1;
  },
  onState(roster) {
    onStateDone(roster || []);
    if (S === null) chipDirty = true;
  }
};
export default plugin;
