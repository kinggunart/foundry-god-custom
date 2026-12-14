export const NAMES = {
  claude: '클로드',
  codex: '코덱스',
  gemini: '제미나이',
  hermes: '헤르메스'
};

// 3대 AI 종족(인종) × 각 3클래스 정의
export const RACES = {
  claude: {
    key: 'claude',
    raceName: '테라코타 여우족',
    shortRace: '클로드족',
    color: '#ff7d4d',
    accent: '#ffd0b8',
    dark: '#6e2812',
    projectile: 'spark',
    classes: [
      { key: 'architect', name: '아키텍트', role: '설계 마도사', icon: '📐', color: '#ff7d4d', badge: 'ARC' },
      { key: 'knight', name: '코드 나이트', role: '디버그 전사', icon: '⚔️', color: '#f25c54', badge: 'KNT' },
      { key: 'scholar', name: '리서처', role: '문서 학자', icon: '📜', color: '#f5a65b', badge: 'SCH' }
    ]
  },
  gemini: {
    key: 'gemini',
    raceName: '스타라이트 정령족',
    shortRace: '제미나이족',
    color: '#5aa7ff',
    accent: '#d9ecff',
    dark: '#19356e',
    projectile: 'star',
    classes: [
      { key: 'mage', name: '비전 메이지', role: '멀티모달 마법사', icon: '✦', color: '#5aa7ff', badge: 'MAG' },
      { key: 'ranger', name: '스타 레인저', role: '탐색 궁수', icon: '🏹', color: '#38d9f5', badge: 'RNG' },
      { key: 'alchemist', name: '크리에이터', role: '아트 연금술사', icon: '🎨', color: '#a78bfa', badge: 'CRT' }
    ]
  },
  codex: {
    key: 'codex',
    raceName: '에메랄드 메카족',
    shortRace: '지피티족',
    color: '#22c55e',
    accent: '#bbf7d0',
    dark: '#094423',
    projectile: 'bolt',
    classes: [
      { key: 'gunner', name: '터미널 거너', role: 'CLI 슈터', icon: '🔫', color: '#22c55e', badge: 'GUN' },
      { key: 'guardian', name: '시스템 가디언', role: '인프라 탱커', icon: '🛡️', color: '#14b8a6', badge: 'GRD' },
      { key: 'mechanic', name: '빌드 메카닉', role: '자동화 공병', icon: '🔧', color: '#84cc16', badge: 'MEC' }
    ]
  }
};

// 마왕성 스토리식 오피스 맵 꾸미기 시설/트랩 카탈로그
export const MAP_ITEMS = [
  { key: 'desk', name: '워크 데스크', icon: '🖥️', cost: 20, desc: '주변 아군 공격력 +20%', kind: 'buff', color: '#60a5fa', furn: 'DESK_FRONT' },
  { key: 'coffee', name: '에스프레소 바', icon: '☕', cost: 25, desc: '주변 아군 작업속도 업', kind: 'buff', color: '#f59e0b', furn: 'COFFEE_TABLE' },
  { key: 'plant_trap', name: '슬로우 화분', icon: '🪴', cost: 15, desc: '지나가는 침공자 감속', kind: 'slow', color: '#4ade80', furn: 'LARGE_PLANT' },
  { key: 'shock_trap', name: '서버 감전 트랩', icon: '⚡', cost: 35, desc: '밟은 침공자에게 전기 데미지', kind: 'damage', color: '#facc15', furn: 'PC_ON_1' },
  { key: 'bookshelf', name: '문서 바리케이드', icon: '📚', cost: 20, desc: '침공자 진격 지연', kind: 'slow', color: '#c084fc', furn: 'BOOKSHELF' },
  { key: 'erase', name: '철거', icon: '🧹', cost: 0, desc: '설치한 시설 제거', kind: 'erase', color: '#fb7185', furn: null }
];

// 침공자(모험가/감사단) 타입 — @bobddadoo 역할 분화 & 포이즈(Poise) 설계
export const INVADER_TYPES = [
  { key: 'bug_goblin', name: '버그 슬라임', role: 'rusher', hp: 40, speed: 52, poise: 24, reward: 12, color: '#ef4444', icon: '🐞', size: 1.0 },
  { key: 'qa_knight', name: 'QA 갑옷 기사', role: 'tank', hp: 86, speed: 30, poise: 95, armor: 0.2, reward: 22, color: '#3b82f6', icon: '🛡️', size: 1.12 },
  { key: 'client_mage', name: '수정요청 마도사', role: 'disruptor', hp: 56, speed: 40, poise: 42, slowResist: 0.5, reward: 18, color: '#a855f7', icon: '🧙', size: 1.05 },
  { key: 'deadline_boss', name: '마감 드래곤 보스', role: 'boss', hp: 240, speed: 22, poise: 160, armor: 0.15, reward: 70, color: '#e11d48', icon: '👑', size: 1.42, isBoss: true }
];

// 사무실/회사 스테이지 테마 (3웨이브 = 1층, 3번째 웨이브는 마감 보스 침공!)
export const STAGES = [
  {
    world: 1,
    name: '스타트업 차고 오피스',
    subtitle: 'Startup Garage',
    floorIdx: 1,
    floorTint: '#e8cfa6',
    loungeTint: '#d8be92',
    wallTop: '#566474',
    wallMid: '#7c8b9c',
    skyTop: '#7cc7ff',
    skyBottom: '#d8f1ff',
    targetName: '초기 버그 슬라임',
    bossName: '투자자 데모 마감 보스',
    targetColor: '#ff6b6b',
    bossColor: '#ff4757'
  },
  {
    world: 2,
    name: '오픈플랜 개발팀',
    subtitle: 'Open-Plan Dev Floor',
    floorIdx: 3,
    floorTint: '#cde0d7',
    loungeTint: '#e6d8b5',
    wallTop: '#3e5c5c',
    wallMid: '#648583',
    skyTop: '#60b8f0',
    skyBottom: '#c9ecff',
    targetName: '밀린 PR 서류 더미',
    bossName: '금요일 6시 핫픽스 보스',
    targetColor: '#f59e0b',
    bossColor: '#ea580c'
  },
  {
    world: 3,
    name: '프로덕트 디자인 스튜디오',
    subtitle: 'Design & Craft Studio',
    floorIdx: 0,
    floorTint: '#f0dfd1',
    loungeTint: '#e3d5f5',
    wallTop: '#5c4b6e',
    wallMid: '#846e9b',
    skyTop: '#ff9d76',
    skyBottom: '#ffe3b3',
    targetName: '픽셀 어긋남 요괴',
    bossName: '최종_진짜최종_v99 보스',
    targetColor: '#c084fc',
    bossColor: '#9333ea'
  },
  {
    world: 4,
    name: '코어 엔지니어링 랩',
    subtitle: 'Core Engineering Lab',
    floorIdx: 5,
    floorTint: '#b8cadb',
    loungeTint: '#c5d6cc',
    wallTop: '#263850',
    wallMid: '#435b7a',
    skyTop: '#3b5998',
    skyBottom: '#89a8d8',
    targetName: '메모리 누수 코어',
    bossName: '프로덕션 서버 과부하 보스',
    targetColor: '#38bdf8',
    bossColor: '#2563eb'
  },
  {
    world: 5,
    name: '본사 임원층 HQ',
    subtitle: 'Executive Tower HQ',
    floorIdx: 2,
    floorTint: '#d7e3c8',
    loungeTint: '#f2dfb3',
    wallTop: '#244038',
    wallMid: '#3f685b',
    skyTop: '#253159',
    skyBottom: '#f2a365',
    targetName: '분기 보고서 골렘',
    bossName: '글로벌 런칭 마스터 보스',
    targetColor: '#eab308',
    bossColor: '#d97706'
  }
];

function hashStr(s) {
  let h = 7;
  for (const ch of String(s || '')) {
    h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  }
  return h;
}

export function statusOf(a) {
  if (a.state === 'error') return { key: 'error', label: '오류 확인' };
  if (a.state === 'waiting_user') return { key: 'waiting', label: '확인 필요' };
  if (a.isBusy || a.state === 'working' || a.state === 'delegating') {
    return { key: 'working', label: '작업 중' };
  }
  return { key: 'rest', label: a.state === 'celebrating' ? '작업 완료' : '휴식 중' };
}

export const atDesk = (a) => statusOf(a).key !== 'rest';

export function classifyAgent(a) {
  const providerKey = RACES[a.provider] ? a.provider : 'codex';
  const race = RACES[providerKey];
  const hint = `${a.phase || ''} ${a.activity?.action || ''} ${a.title || ''} ${a.activity?.label || ''}`.toLowerCase();

  let clsIdx = hashStr(a.id || a.shortName || providerKey) % race.classes.length;
  if (providerKey === 'claude') {
    if (/debug|error|fix|test|버그|오류|테스트/.test(hint)) clsIdx = 1;
    else if (/doc|search|think|read|문서|분석|리서치|검토/.test(hint)) clsIdx = 2;
    else if (/code|api|arch|refactor|설계|코드|리팩/.test(hint)) clsIdx = 0;
  } else if (providerKey === 'gemini') {
    if (/search|web|find|검색|리서치|탐색/.test(hint)) clsIdx = 1;
    else if (/3d|art|design|image|ui|렌더|디자인|이미지/.test(hint)) clsIdx = 2;
    else if (/tool|code|vision|분석|도구/.test(hint)) clsIdx = 0;
  } else {
    if (/deploy|ship|git|infra|배포|서버|릴리스/.test(hint)) clsIdx = 1;
    else if (/test|build|script|auto|빌드|테스트|자동/.test(hint)) clsIdx = 2;
    else if (/terminal|exec|cli|run|명령|실행/.test(hint)) clsIdx = 0;
  }

  const cls = race.classes[clsIdx];
  return {
    providerKey,
    race,
    cls,
    stickerKey: `${providerKey}_${cls.key}`
  };
}

export function stageInfo(stageNumber = 1) {
  const num = Math.max(1, Math.floor(Number(stageNumber) || 1));
  const worldIdx = Math.floor((num - 1) / 3);
  const wave = ((num - 1) % 3) + 1;
  const theme = STAGES[worldIdx % STAGES.length];
  const loop = Math.floor(worldIdx / STAGES.length) + 1;
  const isBoss = wave === 3;
  const maxHp = Math.round((isBoss ? 220 : 120) * (1 + (num - 1) * 0.22));
  return {
    stageNumber: num,
    worldNumber: worldIdx + 1,
    wave,
    code: `${worldIdx + 1}-${wave}`,
    loop,
    isBoss,
    theme,
    targetLabel: isBoss ? theme.bossName : theme.targetName,
    maxHp
  };
}

export function rosterFrom(state) {
  const byId = new Map();
  for (const a of [...(state.agents || []), ...(state.subagents || [])]) {
    if (a.id) byId.set(a.id, a);
  }
  const counts = {};
  return [...byId.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => {
      const profile = classifyAgent(a);
      const shortName = `${NAMES[a.provider] || '에이전트'} ${(counts[a.provider] = (counts[a.provider] || 0) + 1)}`;
      return { ...a, shortName, profile };
    });
}

// 쉬는 상주 길드원(세션이 아예 없는 종족용): 늘 휴식 상태, id는 고정이라 성격·좋아하는 곳도 그대로 유지된다
const RESIDENT_TASKS = ['오늘은 비번', '휴가 중', '쉬는 날', '대기 근무'];
function residentAgent(provider, n) {
  const a = {
    id: `resident:${provider}:${n}`, resident: true, provider, model: NAMES[provider] || provider,
    title: RESIDENT_TASKS[(n - 1) % RESIDENT_TASKS.length], project: '상주 길드원', projectId: null,
    state: 'ready', phase: 'idle', isBusy: false, sessionStatus: 'ready', runStatus: 'idle', isSubagent: false,
    activeSubagentCount: 0, activity: { action: 'rest', icon: '', label: '휴식 중', detail: '' }, updatedAt: null, ageSec: 1e9
  };
  return { ...a, shortName: `${NAMES[provider] || '에이전트'} ${n}`, profile: classifyAgent(a) };
}

// minCount: 최근 8시간 안의 세션이 이보다 적으면, 그다음으로 최근인 세션으로 채운다(쉬는 상주 인원)
// minPer: 종족별 최소 인원 { codex: 3, gemini: 3 } — 모자라면 그 종족의 예전 세션, 그래도 모자라면 상주 길드원으로 채운다(늘 휴식)
// maxCount: 전체 상한 — 종족별로 채운 자리는 남겨 두고 나머지를 자른다
export function currentRoster(all, { minCount = 0, minPer = null, maxCount = Infinity } = {}) {
  const order = (a, b) => Number(atDesk(b)) - Number(atDesk(a)) || (a.ageSec ?? Infinity) - (b.ageSec ?? Infinity);
  const recent = (a) => atDesk(a) || (Number.isFinite(a.ageSec) && a.ageSec <= 8 * 3600);
  let filtered = all.filter(recent).sort(order);
  if (filtered.length < minCount) filtered.push(...all.filter((a) => !recent(a)).sort(order).slice(0, minCount - filtered.length));
  if (minPer) {
    const have = new Set(filtered.map((a) => a.id)), extra = [];
    for (const [prov, need] of Object.entries(minPer)) {
      let n = filtered.filter((a) => a.provider === prov).length;
      for (const a of all.filter((q) => q.provider === prov && !have.has(q.id)).sort(order)) { if (n >= need) break; extra.push(a); have.add(a.id); n++; }
      for (let i = 1; n < need; i++) { const r = residentAgent(prov, i); if (!have.has(r.id)) { extra.push(r); have.add(r.id); n++; } }
    }
    // 종족별로 보장한 인원 중 이미 filtered에 있던 사람도 자르지 않도록, 상한은 extra를 뺀 나머지에서만 줄인다
    const keepBase = Math.max(0, maxCount - extra.length);
    if (filtered.length > keepBase) {
      const quota = { ...minPer }, kept = [], rest = [];
      for (const a of filtered) { if (quota[a.provider] > 0) { quota[a.provider]--; kept.push(a); } else rest.push(a); }
      filtered = [...kept, ...rest].slice(0, keepBase).sort(order);
    }
    filtered = [...filtered, ...extra];
  } else if (filtered.length > maxCount) filtered = filtered.slice(0, maxCount);

  // 현재 작업실 목록에서는 클로드 1, 코덱스 1, 코덱스 2처럼 연속 번호로 보기 좋게 재정렬
  const visibleCounts = {};
  return filtered.map((a) => {
    const num = (visibleCounts[a.provider] = (visibleCounts[a.provider] || 0) + 1);
    return { ...a, displayName: `${NAMES[a.provider] || '에이전트'} ${num}` };
  });
}

export function safeText(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

export function route(grid, start, goal) {
  const width = grid[0].length;
  const height = grid.length;
  const key = (x, y) => y * width + x;
  if (!start || !goal || !grid[goal.y] || grid[goal.y][goal.x] !== 0) return [];
  const queue = [start];
  const prev = new Map([[key(start.x, start.y), null]]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (p.x === goal.x && p.y === goal.y) {
      const result = [];
      let n = p;
      while (prev.get(key(n.x, n.y))) {
        result.unshift(n);
        n = prev.get(key(n.x, n.y));
      }
      return result;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx;
      const y = p.y + dy;
      const k = key(x, y);
      if (x < 0 || x >= width || y < 0 || y >= height || grid[y][x] || prev.has(k)) continue;
      prev.set(k, p);
      queue.push({ x, y });
    }
  }
  return [];
}


// 실무 활동 데이터 기반 캐릭터 레벨(Lv.1~50) · 4대 능력치 · 참여 프로젝트 이력 산출!
export function computeAgentStats(agent, allSessions = []) {
  const raceKey = agent?.profile?.race?.key || 'codex';
  const clsKey = agent?.profile?.cls?.key || 'gunner';
  const s = statusOf(agent);

  const sameToolSessions = allSessions.filter((x) => (x.tool || x.provider) === (agent.tool || agent.provider));
  const projectSet = new Set();
  if (agent.project) projectSet.add(agent.project);
  for (const x of sameToolSessions) {
    if (x.project) projectSet.add(x.project);
  }
  const projects = [...projectSet].slice(0, 8);

  const ageMin = agent.updatedAt ? Math.max(0, (Date.now() - Number(agent.updatedAt)) / 60000) : 30;
  const recencyBonus = ageMin < 5 ? 6 : ageMin < 30 ? 4 : ageMin < 180 ? 2 : 0;
  const activeBonus = s.key === 'working' ? 5 : s.key === 'waiting' ? 2 : 0;
  const sessionExp = Math.min(24, sameToolSessions.length * 3 + projects.length * 4);
  const hashSeed = String(agent.id || agent.title || '').split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 97, 7);
  const level = Math.max(1, Math.min(50, 5 + sessionExp + recencyBonus + activeBonus + (hashSeed % 5)));

  const base = {
    architect: { atk: 74, int: 92, poise: 68, spd: 76 },
    knight: { atk: 88, int: 66, poise: 90, spd: 72 },
    scholar: { atk: 68, int: 95, poise: 74, spd: 78 },
    mage: { atk: 86, int: 90, poise: 62, spd: 80 },
    ranger: { atk: 80, int: 78, poise: 64, spd: 94 },
    alchemist: { atk: 76, int: 88, poise: 70, spd: 84 },
    gunner: { atk: 90, int: 74, poise: 66, spd: 88 },
    guardian: { atk: 72, int: 76, poise: 96, spd: 68 },
    mechanic: { atk: 78, int: 82, poise: 84, spd: 86 }
  }[clsKey] || { atk: 75, int: 75, poise: 75, spd: 75 };

  const lvGain = Math.round((level - 1) * 0.65);
  const workBoost = s.key === 'working' ? 6 : 0;
  const atk = Math.min(99, base.atk + lvGain + workBoost);
  const int = Math.min(99, base.int + lvGain + (raceKey === 'claude' ? 4 : 0));
  const poise = Math.min(99, base.poise + lvGain + (raceKey === 'codex' ? 4 : 0));
  const spd = Math.min(99, base.spd + lvGain + (raceKey === 'gemini' ? 4 : 0));
  const power = Math.round((atk + int + poise + spd) * (1 + level * 0.04));

  return { level, atk, int, poise, spd, power, projects, sessionCount: Math.max(1, sameToolSessions.length) };
}
