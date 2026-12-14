import { recordActivity, growthFor } from './character-growth.js';
import { icon, hydrateIcons } from './ui-icons.js';
import { loadAllAssets } from './sprites.js';
import { createPixelAtlas } from './pixelArt.js';
import { createExteriorAtlas, rugTile } from './exteriorArt.js';
import { createChibiCharacterAtlas, loadHQCharacterSprites } from './pixelCharacters.js';
import { sfx, setAudioMuffled } from './pixelAudio.js';
import { WORK_LINES, INVASION_LINES, GRAB_LINES, DROP_LINES, pickRandom, pickZoneLine } from './dialogues.js';
import {
  MAP_ITEMS,
  INVADER_TYPES,
  statusOf,
  atDesk,
  rosterFrom,
  currentRoster,
  route,
  safeText
} from './simulation-state.js';

const $ = (id) => document.getElementById(id);
hydrateIcons();

function setIcon(el, name, size) {
  if (el && el.dataset.current !== name) { el.innerHTML = icon(name, size); el.dataset.current = name; }
}
const canvas = $('office-canvas');
const ctx = canvas.getContext('2d');

// 초대형 24x24 7섹션 회사 캠퍼스 (1536x840 논리 좌표 -> DPR 2x 1패스 직렌더로 픽셀 찢어짐 0%!)
const PW = 1536;
const PH = 840;
const DPR = 2;
const W = Math.round(PW * DPR);
const H = Math.round(PH * DPR);
canvas.width = W;
canvas.height = H;
ctx.imageSmoothingEnabled = false;

const MAP_SIZE = 24;
const TILE_W = 64;
const TILE_H = 32;
const ORIGIN_X = 768;
const ORIGIN_Y = 38;
const STORAGE_KEY = 'foundry_pixel_company_v7';
const DEMO_MODE = new URLSearchParams(location.search).get('demo');
const GROWTH_KEY = DEMO_MODE ? 'foundry_demo_growth_v1' : 'foundry_character_growth_v1';
let growthRecords = {};
try { growthRecords = JSON.parse(localStorage.getItem(GROWTH_KEY) || '{}') || {}; } catch {}
const AUTO_INVASION = new URLSearchParams(location.search).get('invasion') === '1';
const INVASION_INTERVAL = 38;
const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;

const STATUS_COLORS = {
  working: '#4ade80',
  waiting: '#fbbf24',
  error: '#fb7185',
  rest: '#94a3b8'
};

function toIso(gx, gy) {
  return {
    x: Math.round(ORIGIN_X + (gx - gy) * (TILE_W / 2)),
    y: Math.round(ORIGIN_Y + (gx + gy) * (TILE_H / 2))
  };
}

function fromIso(px, py) {
  const dx = px - ORIGIN_X;
  const dy = py - ORIGIN_Y;
  const gx = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
  const gy = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
  return { gx: Math.round(gx), gy: Math.round(gy) };
}

// 24x24 초대형 7섹션 회사 캠퍼스 평면도:
// 좌측 라인(1..6): 대표실(1..6) / 스낵바(8..13) / 휴게실(15..18) / 화장실(20..22)
// 중앙 라인(8..17): 개발 사무실(1..14, 오와 열 12석!) / 회의실(16..22, 대형 회의 테이블+스크린!)
// 우측 라인(19..22): 회사 로비(1..22, 3칸 리셉션+대기 소파+출입구)
function tileType(gx, gy) {
  if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) return 'void';
  if (gx === 0 || gy === 0 || gx === MAP_SIZE - 1 || gy === MAP_SIZE - 1) {
    if (gx === MAP_SIZE - 1 && (gy === 18 || gy === 19)) return 'gate';
    return 'wall';
  }
  // 내부 구획 파티션 (넓은 2타일 출입문 개방)
  if (gx === 7 && gy !== 3 && gy !== 4 && gy !== 10 && gy !== 11 && gy !== 16 && gy !== 17 && gy !== 21) return 'wall';
  if (gy === 7 && gx >= 1 && gx <= 6 && gx !== 3 && gx !== 4) return 'wall';
  if (gy === 14 && gx >= 1 && gx <= 6 && gx !== 3 && gx !== 4) return 'wall';
  if (gy === 19 && gx >= 1 && gx <= 6 && gx !== 3 && gx !== 4) return 'wall';
  // 개발 사무실 <-> 회의실 구획 벽 (gy = 15)
  if (gy === 15 && gx >= 8 && gx <= 17 && gx !== 12 && gx !== 13) return 'wall';
  // 중앙 <-> 회사 로비 구획 벽 (gx = 18)
  if (gx === 18 && gy !== 5 && gy !== 6 && gy !== 12 && gy !== 13 && gy !== 18 && gy !== 19) return 'wall';

  if (gx <= 6 && gy <= 6) return 'ceo';
  if (gx <= 6 && gy >= 8 && gy <= 13) return 'snackbar';
  if (gx <= 6 && gy >= 15 && gy <= 18) return 'lounge';
  if (gx <= 6 && gy >= 20) return 'restroom';
  if (gx >= 19) return 'lobby';
  if (gy >= 16) return 'meeting';
  return 'office';
}

// 멀티타일 & 주요 사물 점유 타일 — 이동 경로 및 트랩 설치 겹침 방지!
const STATIC_OCCUPIED = new Set([
  // 대표실 2x2 집무 세트 & 2x1 서버 뱅크
  '3,3', '4,3', '3,4', '4,4', '2,1', '3,1', '5,1', '6,1',
  // 스낵바 3x1 카운터
  '2,9', '3,9', '4,9',
  // 휴게실 2x1 소파
  '2,16', '3,16', '4,17', '5,17',
  // 화장실 양변기 3대 & 샤워부스 2대 & 거울 세면대
  '1,20', '1,21', '1,22', '5,20', '5,21',
  // 개발 사무실 오와 열 12개 개인 책상 (사원은 바로 앞 gy+1 좌석에 착석!)
  '9,2', '12,2', '15,2',
  '9,5', '12,5', '15,5',
  '9,8', '12,8', '15,8',
  '9,11', '12,11', '15,11',
  // 2칸 책상 오른쪽 칸 (2026-12-13 워크스테이션 2x1 확장)
  '10,2', '13,2', '16,2', '10,5', '13,5', '16,5',
  '10,8', '13,8', '16,8', '10,11', '13,11', '16,11',
  // 회의실 2x2 대형 회의 테이블 + 휴식 소파
  '12,18', '13,18', '12,19', '13,19', '16,20', '16,21',
  // 회사 로비 3x1 리셉션 & 2x1 소파
  '20,5', '20,6', '20,7', '20,12', '20,13',
  // 로비 추가 소파·화분·정수기 (2026-12-13)
  '22,10', '22,11', '22,14', '22,21', '19,21'
]);

function canPlaceAt(gx, gy) {
  const t = tileType(gx, gy);
  return (t === 'office' || t === 'lobby' || t === 'meeting') && !STATIC_OCCUPIED.has(`${gx},${gy}`);
}

const NAV_GRID = Array.from({ length: MAP_SIZE }, (_, gy) =>
  Array.from({ length: MAP_SIZE }, (_, gx) => (tileType(gx, gy) === 'wall' || STATIC_OCCUPIED.has(`${gx},${gy}`) ? 1 : 0))
);

const INVASION_PATH = [
  { gx: 22.8, gy: 18.5 },
  { gx: 20.5, gy: 18.5 },
  { gx: 20.5, gy: 12.5 },
  { gx: 16.5, gy: 12.5 },
  { gx: 16.5, gy: 6.5 },
  { gx: 10.5, gy: 6.5 },
  { gx: 10.5, gy: 3.5 },
  { gx: 3.5, gy: 3.5 }
];

// 💻 개발 사무실: 오와 열 딱 맞춘 3열 × 4행 = 12개 개인 워크스테이션!
const OFFICE_DESKS = [
  { gx: 9, gy: 2 }, { gx: 12, gy: 2 }, { gx: 15, gy: 2 },
  { gx: 9, gy: 5 }, { gx: 12, gy: 5 }, { gx: 15, gy: 5 },
  { gx: 9, gy: 8 }, { gx: 12, gy: 8 }, { gx: 15, gy: 8 },
  { gx: 9, gy: 11 }, { gx: 12, gy: 11 }, { gx: 15, gy: 11 }
];

// 좌석: 책상 바로 뒤(대각선 위) 칸. 캐릭터는 카메라를 보고 앉고, 책상이 다리를 가린다.
const SEAT_BACK = 0.8;
const SIT_SINK = 12;
const seatOf = (desk) => ({ gx: desk.gx + 0.5 - SEAT_BACK, gy: desk.gy - SEAT_BACK });

// 2칸 책상으로 바뀌면서 책상 바로 앞을 막던 예전 기본 배치를 옮긴다.
const LEGACY_PLACED_MOVES = { 'coffee@16,9': { gx: 11, gy: 13 }, 'bookshelf@10,6': { gx: 8, gy: 13 } };
const relocateLegacyPlaced = (item) => {
  const to = LEGACY_PLACED_MOVES[`${item.key}@${item.gx},${item.gy}`];
  return to ? { ...item, ...to } : item;
};

const DEFAULT_PLACED = [
  { gx: 20, gy: 16, key: 'shock_trap' },
  { gx: 20, gy: 14, key: 'plant_trap' },
  { gx: 11, gy: 13, key: 'coffee' },
  { gx: 8, gy: 13, key: 'bookshelf' }
];

let assets = null;
let pixelAtlas = null;
let exteriorAtlas = null;
let chibiAtlas = null;
let cc0Assets = {};
let state = {};
let all = [];
let residents = [];
let filter = 'recent';
let selected = null;
let buildMode = false;
let selectedBuildKey = 'shock_trap';
let hoverCell = null;
let stream = null;
let frameId = 0;
let time = 0;
let lastTs = 0;
let lastListMarkup = '';
let lastSourceMarkup = '';
let floorCache = null;

// game-feel 트라우마 쉐이크 + 0.25 단위 정수 스냅 카메라 줌/팬 (기본 1.5× -> DPR 2×에서 정확히 3px 정수 배율!)
const ZOOM_STEPS = [1.0, 1.25, 1.5, 2.0, 2.5, 3.0];
const DEFAULT_ZOOM = 1.5;
let trauma = 0;
let lastShakeX = 0;
let lastShakeY = 0;
let camZoom = DEFAULT_ZOOM;
let targetZoom = DEFAULT_ZOOM;
let camX = 768;
let camY = 415;
let targetCamX = 768;
let targetCamY = 415;
let isDragging = false;
let dragMoved = false;
let grabbedActor = null;
let grabOrigin = null;
let dragStartX = 0;
let dragStartY = 0;
let dragCamStartX = 0;
let dragCamStartY = 0;

function updateZoomLabel() {
  const btn = $('cam-reset');
  if (btn) btn.textContent = targetZoom > 1.1 ? '전체' : `${DEFAULT_ZOOM}×`;
}

function stepZoom(dir) {
  let idx = ZOOM_STEPS.findIndex((z) => z >= targetZoom - 0.001);
  if (idx === -1) idx = ZOOM_STEPS.length - 1;
  idx = dir > 0
    ? Math.min(ZOOM_STEPS.length - 1, idx + 1)
    : Math.max(0, idx - 1);
  targetZoom = ZOOM_STEPS[idx];
  clampCamera();
  updateZoomLabel();
}

function clampCamera() {
  const halfW = (PW / 2) / camZoom;
  const halfH = (PH / 2) / camZoom;
  const minX = Math.min(PW / 2, halfW);
  const maxX = Math.max(PW / 2, PW - halfW);
  const minY = Math.min(PH / 2, halfH);
  const maxY = Math.max(PH / 2, PH - halfH);
  targetCamX = Math.max(minX, Math.min(maxX, targetCamX));
  targetCamY = Math.max(minY, Math.min(maxY, targetCamY));
  camX = Math.max(minX, Math.min(maxX, camX));
  camY = Math.max(minY, Math.min(maxY, camY));
}

function addTrauma(amount) {
  if (REDUCED_MOTION) return;
  trauma = Math.min(1, trauma + amount);
}

function loadProgress() {
  const defaults = {
    clears: 0,
    gold: 160,
    placed: DEFAULT_PLACED.map((p) => ({ ...p }))
  };
  if (DEMO_MODE) return defaults;
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      clears: Math.max(0, Number(raw.clears) || 0),
      gold: Number.isFinite(raw.gold) ? Math.max(0, raw.gold) : 160,
      placed: Array.isArray(raw.placed) ? raw.placed.map(relocateLegacyPlaced) : defaults.placed
    };
  } catch {
    return defaults;
  }
}

const progress = loadProgress();
let mode = 'peaceful';
let nextInvasionIn = INVASION_INTERVAL;
let eventNumber = 0;
let eventTitle = '';
let coreHp = 100;
const coreMaxHp = 100;
let waveTotal = 0;
let waveSpawned = 0;
let waveKilled = 0;
let waveBreached = 0;
let spawnTimer = 0;
let bannerHideAt = 0;

const actors = new Map();
const invaders = [];
const projectiles = [];
const particles = [];
const floaters = [];
const trapCooldowns = new Map();

const pets = [
  { id: 'claudio', gx: 3.5, gy: 10.5, tgx: 5.0, tgy: 11.2, dir: 'right', wait: 2 },
  { id: 'gitcat', gx: 10.8, gy: 8.5, tgx: 11.8, tgy: 9.8, dir: 'left', wait: 3 }
];

function saveProgress() {
  if (DEMO_MODE) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      clears: progress.clears,
      gold: Math.floor(progress.gold),
      placed: progress.placed
    }));
  } catch {}
}

function hash(s) {
  let h = 7;
  for (const ch of String(s || '')) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return h;
}

function setActorGoal(a, gx, gy) {
  a.tgx = gx;
  a.tgy = gy;
  const start = { x: Math.max(1, Math.min(MAP_SIZE - 2, Math.round(a.gx))), y: Math.max(1, Math.min(MAP_SIZE - 2, Math.round(a.gy))) };
  const goal = { x: Math.max(1, Math.min(MAP_SIZE - 2, Math.round(gx))), y: Math.max(1, Math.min(MAP_SIZE - 2, Math.round(gy))) };
  a.path = route(NAV_GRID, start, goal);
}

function zoneNameAt(gx, gy) {
  const t = tileType(Math.round(gx), Math.round(gy));
  if (t === 'restroom') return '온천';
  if (t === 'lounge') return '휴게실';
  if (t === 'snackbar') return '주점';
  if (t === 'meeting') return '작전실';
  if (t === 'lobby') return '입구 홀';
  if (t === 'ceo') return '길드장실';
  return '의뢰 홀';
}

function portraitFor(agent) {
  return chibiAtlas?.[agent.profile.stickerKey]?.portrait || '';
}

function restSpotFor(id, salt = 0) {
  const spots = [
    { gx: 2.5, gy: 10.5, zone: 'snackbar' },
    { gx: 4.4, gy: 11.2, zone: 'snackbar' },
    { gx: 3.5, gy: 16.8, zone: 'lounge' },
    { gx: 1.8, gy: 17.2, zone: 'lounge' },
    { gx: 3.5, gy: 21.5, zone: 'restroom' },
    { gx: 4.4, gy: 21.2, zone: 'restroom' },
    { gx: 10.5, gy: 18.8, zone: 'meeting' },
    { gx: 21.2, gy: 10.5, zone: 'lobby' }
  ];
  const pick = spots[hash(`${id}:${salt}`) % spots.length];
  return { gx: pick.gx, gy: pick.gy, mood: pickZoneLine(pick.zone) };
}

function showEventBanner(kicker, title, duration = 2.4) {
  $('clear-kicker').textContent = kicker;
  $('clear-title').textContent = title;
  $('clear-banner').hidden = false;
  bannerHideAt = time + duration;
}

function startInvasionEvent() {
  if (mode === 'invasion') return;
  mode = 'invasion';
  eventNumber += 1;
  const isBossEvent = eventNumber % 3 === 0;
  eventTitle = isBossEvent ? '🔥 마감 대용사 보스 침공!' : '🚨 버그 & QA 침공단 습격!';
  invaders.length = 0;
  projectiles.length = 0;
  waveTotal = isBossEvent ? 5 : 4 + Math.min(4, eventNumber);
  waveSpawned = 0;
  waveKilled = 0;
  waveBreached = 0;
  coreHp = coreMaxHp;
  spawnTimer = 0.4;
  addTrauma(0.45);
  showEventBanner(isBossEvent ? 'BOSS INVASION!' : 'INVASION ALERT!', eventTitle, 2.2);
  updateHUD();
  renderDialogue();
}

function endInvasionEvent(defended) {
  mode = 'peaceful';
  invaders.length = 0;
  projectiles.length = 0;
  nextInvasionIn = INVASION_INTERVAL;
  if (defended) {
    progress.clears += 1;
    progress.gold += 45;
    saveProgress();
    for (const a of actors.values()) a.cheerUntil = time + 2.4;
    showEventBanner('DEFENSE CLEAR!', '침공 격퇴 완료! +45G · 일상 업무 복귀', 2.4);
  } else {
    showEventBanner('RECOVERED', '길드 본부 복구 완료 · 다시 의뢰 수행으로!', 2.2);
  }
  updateHUD();
  renderDialogue();
}

function spawnInvader() {
  waveSpawned += 1;
  const isBossEvent = eventNumber % 3 === 0;
  const isBossUnit = isBossEvent && waveSpawned === waveTotal;
  const pool = INVADER_TYPES.filter((t) => !t.isBoss);
  const spec = isBossUnit
    ? INVADER_TYPES.find((t) => t.isBoss)
    : pool[(waveSpawned + eventNumber) % pool.length];

  const scaleHp = 1 + Math.min(1.5, eventNumber * 0.14);
  const maxHp = Math.round(spec.hp * scaleHp);
  invaders.push({
    id: `inv-${Date.now()}-${waveSpawned}`,
    spec,
    gx: INVASION_PATH[0].gx,
    gy: INVASION_PATH[0].gy + (Math.random() - 0.5) * 0.3,
    wp: 1,
    hp: maxHp,
    maxHp,
    poise: spec.poise || 30,
    maxPoise: spec.poise || 30,
    brokenUntil: 0,
    slowUntil: 0,
    hitFlash: 0,
    hitStop: 0,
    dir: 'left'
  });
}

function synchronizeActors() {
  const wanted = new Set(residents.map((a) => a.id));
  for (const [id] of actors) {
    if (!wanted.has(id)) actors.delete(id);
  }

  residents.filter(atDesk).forEach((data, idx) => {
    const desk = OFFICE_DESKS[idx % OFFICE_DESKS.length];
    let a = actors.get(data.id);
    if (!a) {
      a = {
        data,
        gx: seatOf(desk).gx,
        gy: seatOf(desk).gy,
        tgx: seatOf(desk).gx,
        tgy: seatOf(desk).gy,
        path: [],
        dir: 'right',
        variant: hash(data.id) % 3,
        cooldown: 0.5 + (hash(data.id) % 6) * 0.12,
        workTick: 2 + (hash(data.id) % 4),
        recoil: 0,
        hitStop: 0,
        ultCharge: 0,
        kills: 0,
        cheerUntil: 0,
        wanderWait: 4,
        mood: '',
        moodUntil: 0
      };
      actors.set(data.id, a);
    }
    a.data = data;
    a.seat = seatOf(desk);
    if (Math.hypot(a.tgx - a.seat.gx, a.tgy - a.seat.gy) > 0.25) {
      setActorGoal(a, a.seat.gx, a.seat.gy);
    }
  });

  residents.filter((d) => !atDesk(d)).forEach((data) => {
    const spot = restSpotFor(data.id, 1);
    let a = actors.get(data.id);
    if (!a) {
      a = {
        data,
        gx: spot.gx,
        gy: spot.gy,
        tgx: spot.gx,
        tgy: spot.gy,
        path: [],
        dir: 'right',
        variant: hash(data.id) % 3,
        cooldown: 1.5,
        workTick: 5,
        recoil: 0,
        hitStop: 0,
        ultCharge: 0,
        kills: 0,
        cheerUntil: 0,
        wanderWait: 3 + (hash(data.id) % 5),
        mood: spot.mood,
        moodUntil: time + 3.0
      };
      actors.set(data.id, a);
    }
    a.data = data;
  });
}

// 활성 종족 시너지 계산 (같은 종족 2명 이상 출근 시 자동 발동!)
function getActiveSynergies() {
  const counts = { claude: 0, gemini: 0, codex: 0 };
  for (const r of residents) {
    const k = r.profile?.race?.key;
    if (k && counts[k] !== undefined) counts[k] += 1;
  }
  return {
    claude: counts.claude >= 2,
    gemini: counts.gemini >= 2,
    codex: counts.codex >= 2,
    counts
  };
}

// ── HUD 렌더링 ──
function updateHUD() {
  const syn = getActiveSynergies();
  const synEl = $('synergy-pills');
  if (synEl) {
    const tags = [];
    if (syn.claude) tags.push('<span class="synergy-pill" title="클로드족 2+: 치명타율 +15% · 치명타 피해 +25%">🦊 치명타+</span>');
    if (syn.gemini) tags.push('<span class="synergy-pill" title="제미나이족 2+: 별빛 체인 스플래시 +50%">✨ 체인+</span>');
    if (syn.codex) tags.push('<span class="synergy-pill" title="코덱스족 2+: 트랩 피해 +35% · 공속 +15%">🤖 트랩·공속+</span>');
    synEl.innerHTML = tags.join('');
  }
  const banner = $('stage-banner');
  banner.classList.toggle('boss', mode === 'invasion');

  if (mode === 'invasion') {
    const resolved = waveKilled + waveBreached;
    const pct = Math.min(100, Math.round((resolved / Math.max(1, waveTotal)) * 100));
    $('stage-chip').textContent = '침공 경보';
    $('stage-name').textContent = eventTitle;
    $('stage-bar-fill').style.width = `${pct}%`;
    $('stage-hp-text').textContent = waveBreached > 0
      ? `처치 ${waveKilled} · 돌파 ${waveBreached}/${waveTotal}`
      : `처치 ${waveKilled} / ${waveTotal}`;
    setIcon($('mission-icon'), 'shield', 24);
    $('mission-pill').classList.add('boss');
    $('mission-label').textContent = '길드 본부 내구도';
    $('mission-count').textContent = `${Math.max(0, Math.floor(coreHp))} / ${coreMaxHp}`;
  } else {
    const pct = Math.min(100, Math.round(((INVASION_INTERVAL - nextInvasionIn) / INVASION_INTERVAL) * 100));
    const workingCount = residents.filter((a) => statusOf(a).key === 'working').length;
    $('stage-chip').textContent = '일상 업무';
    $('stage-name').textContent = workingCount > 0 ? `모험가 길드 · ${workingCount}명 의뢰 수행 중` : '모험가 길드 · 평화로운 휴식';
    $('stage-bar-fill').style.width = `${pct}%`;
    $('stage-hp-text').textContent = `다음 이벤트 ${Math.ceil(nextInvasionIn)}초`;
    setIcon($('mission-icon'), 'briefcase', 24);
    $('mission-pill').classList.remove('boss');
    $('mission-label').textContent = '길드 운영 상태';
    $('mission-count').textContent = workingCount > 0 ? '의뢰 수행 중' : '주점에서 휴식 중';
  }

  $('company-level').textContent = String(1 + Math.floor(progress.clears / 2));
  $('company-rank').textContent = `방어 성공 ${progress.clears}회`;
  $('gold-amount').textContent = String(Math.floor(progress.gold));
}

function renderBuildBar() {
  $('build-bar').hidden = !buildMode;
  $('build-toggle').setAttribute('aria-pressed', String(buildMode));
  $('build-items').innerHTML = MAP_ITEMS.map((item) => `
    <button class="build-item-btn ${selectedBuildKey === item.key ? 'active' : ''}" data-build="${item.key}" title="${safeText(item.desc)}">
      <span>${item.icon} ${safeText(item.name)}</span>
      ${item.cost > 0 ? `<small>🪙${item.cost}</small>` : ''}
    </button>
  `).join('');
}

function renderDialogue() {
  const chosen = residents.find((a) => a.id === selected)
    || residents.find((a) => statusOf(a).key === 'working')
    || residents[0];
  const box = $('dialogue-bubble');
  if (!chosen) { box.hidden = true; return; }
  box.hidden = false;
  $('dialogue-avatar').src = portraitFor(chosen);
  $('dialogue-name').textContent = chosen.displayName || chosen.shortName;
  $('dialogue-class').textContent = `${chosen.profile.race.shortRace} · ${chosen.profile.cls.name}`;
  const chosenActor = actors.get(chosen.id);
  const line = mode === 'invasion'
    ? `"${INVASION_LINES[hash(`${chosen.id}:${eventNumber}`) % INVASION_LINES.length]}"`
    : atDesk(chosen)
      ? `"${chosenActor?.mood || WORK_LINES[hash(chosen.id) % WORK_LINES.length]}"`
      : `"${chosenActor?.mood || '잠깐 쉬니까 살 것 같아~'}"`;
  $('dialogue-text').textContent = line;
}

function renderSources() {
  const entries = Object.entries(state.sources || {});
  const markup = '<p>이 PC에서 읽어올 AI 작업 기록</p>' + entries.map(([key, s]) => (
    `<button data-source="${safeText(key)}" data-enabled="${Boolean(s.enabled)}" aria-pressed="${Boolean(s.enabled)}">` +
    `${safeText(s.label || key)} · ${!s.enabled ? '꺼짐' : s.detected ? '연결됨' : '기록 없음'}</button>`
  )).join('');
  if (markup !== lastSourceMarkup) {
    $('sources').innerHTML = markup;
    lastSourceMarkup = markup;
  }
}

function renderUI() {
  const counts = { working: 0, waiting: 0, error: 0, rest: 0 };
  residents.forEach((a) => counts[statusOf(a).key]++);
  $('summary').innerHTML =
    `<span class="sum-working" title="근무 중"><i></i><em class="sum-label">근무</em><b>${counts.working}</b></span>` +
    `<span class="sum-waiting" title="확인 필요"><i></i><em class="sum-label">확인</em><b>${counts.waiting + counts.error}</b></span>` +
    `<span class="sum-rest" title="휴식 중"><i></i><em class="sum-label">휴식</em><b>${counts.rest}</b></span>`;

  const list = filter === 'all' ? all : residents;
  $('team-count').textContent = `${list.length}명`;
  $('list-note').textContent = filter === 'all'
    ? '이전 세션 포함 전체 기록'
    : '작업 중 · 최근 8시간 활동';

  const markup = list.map((a, idx) => {
    const s = statusOf(a);
    const name = a.displayName || a.shortName;
    const { race, cls } = a.profile;
    const growth = growthFor(growthRecords, a.id);
    const evidence = `관측 동작 ${growth.steps}건 · 완료 ${growth.completed}건 · ${growth.xp} XP. 다음 레벨까지 ${growth.remaining} XP. 이 브라우저에 저장됩니다.`;
    return `
      <button class="squad-card ${selected === a.id ? 'selected' : ''}" data-id="${safeText(a.id)}" data-race="${safeText(race.key)}" aria-pressed="${selected === a.id}">
        ${idx < 9 ? `<span class="hotkey-num" title="단축키 ${idx + 1}">${idx + 1}</span>` : ''}
        <div class="card-top">
          <div class="portrait-wrap">
            <img class="portrait" src="${portraitFor(a)}" alt="">
            <span class="lv-badge" title="${safeText(evidence)}"><small>Lv</small>${growth.level}</span>
          </div>
          <div class="card-meta">
            <span class="card-name">${safeText(name)}</span>
            <span class="card-role">${safeText(cls.name)}${a.isSubagent ? ' · 서브' : ''}</span>
          </div>
          <span class="character-status ${s.key}">${safeText(s.label)}</span>
        </div>
        <div class="card-quest">
          <span class="card-project" title="${safeText(a.project || '')}">${icon('folder', 12)}${safeText(a.project || '프로젝트 미지정')}</span>
          <strong class="card-task" title="${safeText(a.title || '')}">${safeText(a.title || '작업명 없음')}</strong>
          <span class="card-action">${safeText(a.activity?.label || s.label)}${a.activity?.detail ? ` · ${safeText(a.activity.detail)}` : ''}</span>
        </div>
        <div class="character-skills">${growth.skills.length ? growth.skills.slice(0, 3).map(skill => `<span title="해당 동작에서 ${skill.xp} XP 관측">${safeText(skill.name)}<b>${skill.level}</b></span>`).join('') : '<span class="skill-empty">스킬 기록 수집 중</span>'}</div>
        <div class="exp-bar" title="${safeText(evidence)}"><div class="exp-fill" style="width:${growth.percent}%"></div><span class="exp-text"><span>EXP ${growth.xp}</span><span>다음 Lv까지 ${growth.remaining}</span></span></div>
      </button>
    `;
  }).join('') || '<p class="empty-squad">아직 출근한 AI 사원이 없어요. Claude · Codex · Gemini에서 작업을 시작하면 바로 출근합니다!</p>';

  if (markup !== lastListMarkup) {
    $('agent-list').innerHTML = markup;
    lastListMarkup = markup;
  }

  const chosen = all.find((a) => a.id === selected);
  const detail = $('detail');
  detail.hidden = !chosen;
  if (chosen) {
    const s = statusOf(chosen);
    const { race, cls } = chosen.profile;
    detail.innerHTML = `
      <div class="detail-top">
        <h3>${safeText(chosen.displayName || chosen.shortName)} · ${safeText(s.label)}</h3>
        <button class="detail-close" id="detail-close" aria-label="닫기">✕</button>
      </div>
      <div class="detail-tags">
        <span class="detail-tag">${safeText(race.raceName)}</span>
        <span class="detail-tag">${safeText(cls.name)} · ${safeText(cls.role)}</span>
      </div>
      <dl>
        <dt>숙련도</dt><dd>Lv.${growthFor(growthRecords, chosen.id).level} · ${growthFor(growthRecords, chosen.id).xp} XP (관측 동작 기반)</dd>
        <dt>작업</dt><dd>${safeText(chosen.title || '이름 없는 작업')}</dd>
        <dt>프로젝트</dt><dd>${safeText(chosen.project || '—')}</dd>
        <dt>최근 동작</dt><dd>${safeText(chosen.activity?.label || '—')}</dd>
        ${chosen.activity?.detail ? `<dt>상세</dt><dd>${safeText(chosen.activity.detail)}</dd>` : ''}
      </dl>
    `;
    $('detail-close')?.addEventListener('click', () => choose(null));
  }

  updateHUD();
  renderDialogue();
  renderSources();
}

function applyState(next) {
  state = next;
  all = rosterFrom(next);
  if (recordActivity(growthRecords, all)) {
    try { localStorage.setItem(GROWTH_KEY, JSON.stringify(growthRecords)); } catch {}
  }
  residents = currentRoster(all);
  synchronizeActors();
  renderUI();
}

// ── 24x24 오프스크린 바닥 캐시 (투명 배경 -> 동적 파스텔 하늘·구름 위에 착 붙음!) ──
function buildIsoFloorCache() {
  const off = document.createElement('canvas');
  off.width = PW;
  off.height = PH;
  const g = off.getContext('2d');
  g.imageSmoothingEnabled = false;

  const bg = g.createRadialGradient(PW / 2, PH * 0.45, 140, PW / 2, PH * 0.5, 860);
  bg.addColorStop(0, '#1f4a46');
  bg.addColorStop(1, '#0c1f22');
  g.fillStyle = bg;
  g.fillRect(0, 0, PW, PH);

  // 건물 바깥 정원·보도·진입로 (캔버스에 보이는 칸만)
  for (let gy = -16; gy < MAP_SIZE + 18; gy++) {
    for (let gx = -16; gx < MAP_SIZE + 18; gx++) {
      if (gx >= 0 && gy >= 0 && gx < MAP_SIZE && gy < MAP_SIZE) continue;
      const p = toIso(gx, gy);
      if (p.x < -40 || p.x > PW + 40 || p.y < -24 || p.y > PH + 24) continue;
      g.drawImage(exteriorTileAt(gx, gy), p.x - 32, p.y - 16);
    }
  }

  for (let gy = 0; gy < MAP_SIZE; gy++) {
    for (let gx = 0; gx < MAP_SIZE; gx++) {
      const t = tileType(gx, gy);
      const p = toIso(gx, gy);
      const isCeoCarpet = false;
      const alt = (gx + gy) % 2 === 1 ? pixelAtlas.tiles[`${t}_b`] : null;
      const tileImg = isCeoCarpet ? pixelAtlas.tiles.carpet : (alt || pixelAtlas.tiles[t] || pixelAtlas.tiles.lobby);
      g.drawImage(tileImg, p.x - 32, p.y - 16);

      // 벽 바로 아래 바닥 접지 그림자(Ambient Occlusion) — 마왕성 스토리 깊이감!
      if (t !== 'wall' && t !== 'void') {
        if (tileType(gx - 1, gy) === 'wall') {
          g.fillStyle = '#140d2042';
          g.beginPath();
          g.moveTo(p.x, p.y - 16);
          g.lineTo(p.x - 32, p.y);
          g.lineTo(p.x - 20, p.y + 6);
          g.lineTo(p.x + 12, p.y - 10);
          g.closePath();
          g.fill();
        }
        if (tileType(gx, gy - 1) === 'wall') {
          g.fillStyle = '#140d2038';
          g.beginPath();
          g.moveTo(p.x, p.y - 16);
          g.lineTo(p.x + 32, p.y);
          g.lineTo(p.x + 20, p.y + 6);
          g.lineTo(p.x - 12, p.y - 10);
          g.closePath();
          g.fill();
        }
      }
    }
  }

  // 러그 (바닥 위 평면이라 이동·배치에 영향 없음)
  for (const rug of RUGS) {
    for (let gy = rug.gy; gy < rug.gy + rug.h; gy++) {
      for (let gx = rug.gx; gx < rug.gx + rug.w; gx++) {
        const sides = { ul: gx === rug.gx, lr: gx === rug.gx + rug.w - 1, ur: gy === rug.gy, ll: gy === rug.gy + rug.h - 1 };
        const p = toIso(gx, gy);
        g.drawImage(rugTile(rug.pal, sides), p.x - 32, p.y - 16);
      }
    }
  }

  return off;
}

const RUGS = [
  // 길드장실 왕좌 앞 붉은 카펫
  { gx: 2, gy: 2, w: 3, h: 3, pal: { border: '#e0a92e', stripe: '#7a1424', field: '#b81f35', fieldAlt: '#a51a2f' } },
  // 의뢰 홀 아래쪽 통로 문양 러그
  { gx: 10, gy: 13, w: 5, h: 2, pal: { border: '#7a3b1c', stripe: '#e0a92e', field: '#c2573a', fieldAlt: '#b04c31' } },
  // 작전실 원탁 아래 지도 러그
  { gx: 11, gy: 17, w: 4, h: 4, pal: { border: '#2c4a72', stripe: '#e0a92e', field: '#3f6496', fieldAlt: '#385a88' } },
  // 입구 홀: 성문에서 안쪽으로 이어지는 붉은 카펫
  { gx: 19, gy: 18, w: 4, h: 2, pal: { border: '#e0a92e', stripe: '#7a1424', field: '#b81f35', fieldAlt: '#a51a2f' } },
  // 입구 홀 대기 공간
  { gx: 21, gy: 9, w: 2, h: 3, pal: { border: '#7a3b1c', stripe: '#e0a92e', field: '#c2573a', fieldAlt: '#b04c31' } }
];

// ── 건물 바깥: 정면 입구 광장·진입로, 좌측 앞 소공원, 뒤편 숲 ──
// 출입구(gate)는 gx 23, gy 18~19. 보도는 건물을 1칸 두께로 둘러쌉니다.
function exteriorTileAt(gx, gy) {
  const t = exteriorAtlas.tiles;
  const pick = (list, salt) => list[hash(`${gx},${gy},${salt}`) % list.length];
  if (gx >= 24 && gx <= 26 && gy >= 17 && gy <= 20) return t.plaza;
  if (gx >= 24 && (gy === 18 || gy === 19)) return t.path;
  if (gx >= 10 && gx <= 14 && gy >= 28 && gy <= 31) return t.plaza;
  if ((gx === 11 || gx === 12) && gy >= 24 && gy <= 27) return t.path;
  if (gx >= -1 && gx <= MAP_SIZE && gy >= -1 && gy <= MAP_SIZE) return t.sidewalk;
  if (hash(`${gx}:${gy}:flower`) % 100 < 7) return pick(t.flowers, 'f');
  return pick(t.grass, 'g');
}

const EXTERIOR_PROPS = [
  // 정면 입구: 간판, 진입로 가로등, 화단, 우체통
  ['company_sign', 27.6, 15.9, 44, 47],
  ['lamp_post', 25.0, 16.6, 12, 68], ['lamp_post', 25.0, 21.4, 12, 68],
  ['lamp_post', 29.0, 17.4, 12, 68], ['lamp_post', 29.0, 20.6, 12, 68],
  ['lamp_post', 33.0, 17.4, 12, 68], ['lamp_post', 33.0, 20.6, 12, 68],
  ['flower_bed', 27.5, 21.8, 32, 25], ['flower_bed', 31.0, 21.8, 32, 25], ['flower_bed', 31.0, 16.2, 32, 25],
  ['mailbox', 26.4, 22.4, 12, 36],
  // 오른쪽 외벽을 따라 낮은 덤불
  ['bush', 25.6, 1.5, 22, 25], ['bush', 25.6, 5.0, 22, 25], ['bush', 25.6, 8.5, 22, 25],
  ['bush', 25.6, 12.0, 22, 25], ['bush', 25.6, 23.6, 22, 25],
  ['tree_round', 28.0, 4.0, 32, 86], ['tree_round_warm', 31.5, 9.0, 32, 86], ['tree_pine', 28.5, 11.0, 24, 90],
  ['tree_round', 34.5, 13.5, 32, 86], ['tree_pine', 33.0, 5.5, 24, 90],
  ['tree_round_warm', 28.5, 24.5, 32, 86], ['tree_round', 31.5, 23.8, 32, 86],
  // 좌측 앞 소공원: 원형 광장, 벤치, 가로등, 나무
  ['bush', 2.5, 25.6, 22, 25], ['bush', 6.0, 25.6, 22, 25], ['bush', 16.5, 25.6, 22, 25],
  ['bush', 20.0, 25.6, 22, 25], ['bush', 23.5, 25.6, 22, 25],
  ['lamp_post', 10.2, 26.4, 12, 68], ['lamp_post', 13.8, 26.4, 12, 68],
  ['park_bench', 15.4, 29.6, 29, 31], ['park_bench', 12.4, 32.4, 29, 31],
  ['flower_bed', 9.0, 29.5, 32, 25], ['flower_bed', 12.0, 29.5, 32, 25],
  ['tree_round', 6.5, 28.0, 32, 86], ['tree_round_warm', 17.5, 27.0, 32, 86], ['tree_pine', 8.0, 32.5, 24, 90],
  ['tree_round', 18.5, 31.5, 32, 86], ['tree_round_warm', 4.0, 31.0, 32, 86], ['tree_pine', 21.5, 28.0, 24, 90],
  ['tree_round', 11.5, 35.0, 32, 86], ['tree_round', 15.5, 34.5, 32, 86],
  // 뒤편 숲: 벽 너머로 윗부분만 보입니다
  ['tree_round', -2.2, 3.5, 32, 86], ['tree_pine', -2.6, 8.0, 24, 90], ['tree_round_warm', -2.2, 12.5, 32, 86],
  ['tree_pine', -2.6, 17.0, 24, 90], ['tree_round', -2.4, 21.0, 32, 86],
  ['tree_round_warm', 3.5, -2.2, 32, 86], ['tree_pine', 8.0, -2.6, 24, 90], ['tree_round', 12.5, -2.2, 32, 86],
  ['tree_pine', 17.0, -2.6, 24, 90], ['tree_round_warm', 21.0, -2.4, 32, 86]
];

// ── 24x24 7섹션 회사 캠퍼스 사물 배치 (오와 열 사무실·회의실·휴게실·진짜 화장실!) ──
function getStaticProps() {
  const items = [
    // 👑 대표실: [2x2] 황금 집무 세트 + [2x1] 서버 뱅크 + 황금 배너 + CC0 보물금고
    { gx: 2.6, gy: 1.5, draw: (p) => ctx.drawImage(pixelAtlas.props.crystal_pillar, p.x - 24, p.y - 70) },
    { gx: 5.0, gy: 1.5, draw: (p) => ctx.drawImage(pixelAtlas.props.crystal_pillar, p.x - 24, p.y - 70) },
    { gx: 1.3, gy: 3.6, draw: (p) => ctx.drawImage(pixelAtlas.props.ceo_banner, p.x - 24, p.y - 30) },
    { gx: 5.7, gy: 3.6, draw: (p) => ctx.drawImage(pixelAtlas.props.ceo_banner, p.x - 24, p.y - 30) },
    { gx: 3.5, gy: 3.6, draw: (p) => ctx.drawImage(pixelAtlas.props.ceo_suite_2x2, p.x - 64, p.y - 74) },
    { gx: 5.2, gy: 5.4, draw: (p) => cc0Assets.chest && ctx.drawImage(cc0Assets.chest, p.x - 16, p.y - 28, 32, 32) },
    { gx: 1.8, gy: 5.4, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 1.4, gy: 1.5, draw: (p) => ctx.drawImage(pixelAtlas.props.floor_lamp, p.x - 16, p.y - 44) },
    { gx: 6.2, gy: 2.1, draw: (p) => ctx.drawImage(pixelAtlas.props.floor_lamp, p.x - 16, p.y - 44) },

    // ☕ 스낵바: [3x1] 대형 카페 바 카운터 + 자판기 2대 + 카페 원탁 + CC0 에너지 드링크
    { gx: 2.8, gy: 9.4, draw: (p) => ctx.drawImage(pixelAtlas.props.snack_counter_3x1, p.x - 76, p.y - 78) },
    { gx: 5.8, gy: 8.7, draw: (p) => ctx.drawImage(pixelAtlas.props.barrel_stack, p.x - 32, p.y - 50) },
    { gx: 5.8, gy: 12.6, draw: (p) => ctx.drawImage(pixelAtlas.props.barrel_stack, p.x - 32, p.y - 50) },
    { gx: 3.4, gy: 12.1, draw: (p) => ctx.drawImage(pixelAtlas.props.cafe_table, p.x - 24, p.y - 18) },
    { gx: 1.8, gy: 12.0, draw: (p) => ctx.drawImage(pixelAtlas.props.coffee_bar, p.x - 24, p.y - 24) },
    { gx: 4.6, gy: 12.4, draw: (p) => cc0Assets.energyGreen && ctx.drawImage(cc0Assets.energyGreen, p.x - 10, p.y - 20, 20, 20) },

    // 🛋️ 휴게실: [2x1] 편안한 라운지 소파 2대 + 원목 티 테이블 + 책장 + 레트로 아케이드 게임기 + 화분
    { gx: 1.4, gy: 15.6, draw: (p) => ctx.drawImage(pixelAtlas.props.arcade_machine, p.x - 23, p.y - 50) },
    { gx: 2.6, gy: 16.3, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_sofa_2x1, p.x - 48, p.y - 54) },
    { gx: 5.1, gy: 17.4, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_sofa_2x1, p.x - 48, p.y - 54) },
    { gx: 3.6, gy: 17.2, draw: (p) => ctx.drawImage(pixelAtlas.props.cafe_table, p.x - 24, p.y - 18) },
    { gx: 5.5, gy: 15.4, draw: (p) => ctx.drawImage(pixelAtlas.props.bookshelf, p.x - 24, p.y - 24) },
    { gx: 1.4, gy: 18.0, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },

    // 🚻 화장실: 좌측 벽면 2:1 사선 양변기 부스 3대 + 우측 유리 샤워 캐빈 2대 + 중앙 [2x1] LED 거울 세면대!
    { gx: 1.5, gy: 20.3, draw: (p) => ctx.drawImage(pixelAtlas.props.toilet_wc, p.x - 32, p.y - 48) },
    { gx: 1.5, gy: 21.3, draw: (p) => ctx.drawImage(pixelAtlas.props.toilet_wc, p.x - 32, p.y - 48) },
    { gx: 1.5, gy: 22.3, draw: (p) => ctx.drawImage(pixelAtlas.props.toilet_wc, p.x - 32, p.y - 48) },
    { gx: 5.6, gy: 20.4, draw: (p) => ctx.drawImage(pixelAtlas.props.shower_booth, p.x - 34, p.y - 62) },
    { gx: 5.6, gy: 21.8, draw: (p) => ctx.drawImage(pixelAtlas.props.shower_booth, p.x - 34, p.y - 62) },
    { gx: 3.4, gy: 22.2, draw: (p) => ctx.drawImage(pixelAtlas.props.mirror_sink_2x1, p.x - 48, p.y - 70) },

    // 💻 개발 사무실 뒤쪽 벽면 화이트보드 2대 + 냉온 정수기 + 대형 복합기 프린터
    { gx: 16.8, gy: 3.3, draw: (p) => ctx.drawImage(pixelAtlas.props.barrel_stack, p.x - 32, p.y - 50) },
    { gx: 17.0, gy: 13.2, draw: (p) => ctx.drawImage(pixelAtlas.props.crystal_pillar, p.x - 24, p.y - 70) },

    // 📊 회의실: 좌측 벽면 [2x1] 프레젠테이션 스크린 + 중앙 [3x2] 컨퍼런스 테이블 + 코너 화분 (유리문 통로 완전 개방!)
    { gx: 8.4, gy: 19.4, draw: (p) => ctx.drawImage(pixelAtlas.props.crystal_pillar, p.x - 24, p.y - 70) },
    { gx: 12.8, gy: 19.4, draw: (p) => ctx.drawImage(pixelAtlas.props.meeting_table_2x2, p.x - 90, p.y - 92) },
    { gx: 9.0, gy: 16.4, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 16.5, gy: 21.4, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 16.6, gy: 20.6, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_sofa_2x1, p.x - 48, p.y - 54) },
    { gx: 15.2, gy: 21.0, draw: (p) => ctx.drawImage(pixelAtlas.props.cafe_table, p.x - 24, p.y - 18) },
    { gx: 16.7, gy: 16.4, draw: (p) => ctx.drawImage(pixelAtlas.props.barrel_stack, p.x - 32, p.y - 50) },
    { gx: 8.5, gy: 22.2, draw: (p) => ctx.drawImage(pixelAtlas.props.bookshelf, p.x - 24, p.y - 24) },

    // 🚪 각 방 출입문 아치 프레임 (벽 축 u / v 방향별 정확 정렬!)
    { gx: 7.0, gy: 3.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_gold_u, p.x - 48, p.y - 48) },
    { gx: 3.5, gy: 7.0, draw: (p) => ctx.drawImage(pixelAtlas.props.door_gold_v, p.x - 48, p.y - 48) },
    { gx: 7.0, gy: 10.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_u, p.x - 48, p.y - 48) },
    { gx: 3.5, gy: 14.0, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_v, p.x - 48, p.y - 48) },
    { gx: 7.0, gy: 16.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_u, p.x - 48, p.y - 48) },
    { gx: 3.5, gy: 19.0, draw: (p) => ctx.drawImage(pixelAtlas.props.door_rest_v, p.x - 48, p.y - 48) },
    { gx: 12.5, gy: 15.0, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_v, p.x - 48, p.y - 48) },
    { gx: 18.0, gy: 5.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_u, p.x - 48, p.y - 48) },
    { gx: 18.0, gy: 12.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_u, p.x - 48, p.y - 48) },
    { gx: 18.0, gy: 18.5, draw: (p) => ctx.drawImage(pixelAtlas.props.door_wood_u, p.x - 48, p.y - 48) },

    // 🚪 회사 로비: [3x1] 대형 리셉션 카운터 + [2x1] 방문객 대기 소파 + 대형 화분
    { gx: 20.6, gy: 6.0, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_reception_3x1, p.x - 76, p.y - 78) },
    { gx: 20.6, gy: 12.8, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_sofa_2x1, p.x - 48, p.y - 54) },
    { gx: 21.0, gy: 2.0, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 21.0, gy: 9.6, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 22.2, gy: 10.4, draw: (p) => ctx.drawImage(pixelAtlas.props.lobby_sofa_2x1, p.x - 48, p.y - 54) },
    { gx: 22.2, gy: 14.4, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 22.2, gy: 21.8, draw: (p) => ctx.drawImage(pixelAtlas.props.plant_trap, p.x - 24, p.y - 30) },
    { gx: 19.4, gy: 21.8, draw: (p) => ctx.drawImage(pixelAtlas.props.barrel_stack, p.x - 32, p.y - 50) },
    ...EXTERIOR_PROPS.map(([key, gx, gy, ax, ay]) => ({
      gx, gy, draw: (p) => ctx.drawImage(exteriorAtlas.props[key], p.x - ax, p.y - ay)
    }))
  ];

  // 💻 개발 사무실: 오와 열 딱 맞춘 3열 × 4행 = 12개 개인 워크스테이션 (책상+컴퓨터+의자+파티션!)
  const workingCount = residents.filter(atDesk).length;
  OFFICE_DESKS.forEach((d, idx) => {
    const active = idx < workingCount;
    const seat = seatOf(d);
    items.push({ gx: seat.gx, gy: seat.gy, draw: (p) => ctx.drawImage(pixelAtlas.props.office_chair, p.x - 24, p.y - 44) });
    items.push({
      gx: d.gx,
      gy: d.gy,
      draw: (p) => ctx.drawImage(active ? pixelAtlas.props.workstation_on : pixelAtlas.props.workstation_off, p.x - 48, p.y - 62)
    });
  });

  return items;
}

function drawPlacedItemPixel(item) {
  const p = toIso(item.gx, item.gy);
  const sprite = item.key === 'shock_trap' ? pixelAtlas.props.shock_trap
    : item.key === 'plant_trap' ? pixelAtlas.props.plant_trap
      : item.key === 'coffee' ? pixelAtlas.props.coffee_bar
        : item.key === 'bookshelf' ? pixelAtlas.props.bookshelf
          : pixelAtlas.props.desk_on;
  ctx.drawImage(sprite, p.x - Math.round(sprite.width / 2), p.y - sprite.height + 8);
}

function drawInvaderPixel(inv) {
  const { spec } = inv;
  const sp = toIso(inv.gx, inv.gy);
  const broken = time < inv.brokenUntil;
  const hop = broken || inv.hitStop > 0 ? 0 : Math.round(Math.abs(Math.sin(time * 9 + inv.gx * 2)) * 4);
  const shakeX = inv.hitStop > 0 ? (Math.floor(time * 60) % 2 === 0 ? -2 : 2) : 0;
  const x = sp.x + shakeX;
  const y = sp.y - hop;

  ctx.fillStyle = '#140d2066';
  ctx.fillRect(sp.x - 12, sp.y + 1, 24, 5);

  const spr = pixelAtlas.invaders[spec.key] || pixelAtlas.invaders.bug_goblin;
  ctx.save();
  if (inv.hitFlash > 0) ctx.filter = 'brightness(2.3)';
  else if (broken) ctx.filter = 'sepia(0.8) saturate(2.5)';
  else if (time < inv.slowUntil) ctx.filter = 'hue-rotate(170deg) saturate(1.4)';
  ctx.drawImage(spr, x - Math.round(spr.width / 2), y - spr.height + 6);
  ctx.restore();

  // HP 바
  const barW = spec.isBoss ? 40 : 28;
  const barX = x - Math.round(barW / 2);
  const barY = y - spr.height - 3;
  const ratio = Math.max(0, inv.hp / inv.maxHp);
  ctx.fillStyle = '#140d20';
  ctx.fillRect(barX, barY, barW, 4);
  ctx.fillStyle = spec.isBoss ? '#fb7185' : '#ff9f43';
  ctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * ratio), 2);

  // @bobddadoo 포이즈(Poise) 게이지 바 (탱커 & 보스 전용)
  if (spec.isBoss || spec.role === 'tank') {
    const pRatio = broken ? 0 : Math.max(0, inv.poise / inv.maxPoise);
    ctx.fillStyle = '#140d20';
    ctx.fillRect(barX, barY + 5, barW, 3);
    ctx.fillStyle = broken ? '#38bdf8' : '#facc15';
    ctx.fillRect(barX + 1, barY + 6, Math.round((barW - 2) * pRatio), 1);
  }
}

// 새로 제작한 24x28 SD 치비 2D 픽셀 캐릭터 렌더 (1패스 직렌더로 픽셀 찢어짐 제거!)
function drawActorPixel(a) {
  const s = statusOf(a.data);
  const busy = s.key === 'working';
  const moving = (a.path && a.path.length > 0) || Math.hypot(a.tgx - a.gx, a.tgy - a.gy) > 0.08;
  const cheering = time < a.cheerUntil;
  const lifted = a === grabbedActor && dragMoved;
  const { race, stickerKey } = a.data.profile;

  const sp = toIso(a.gx, a.gy);
  const hop = lifted
    ? 18 + Math.round(Math.sin(time * 18) * 2)
    : cheering
      ? Math.round(Math.abs(Math.sin(time * 12 + a.variant)) * 9)
      : moving
        ? Math.round(Math.abs(Math.sin(time * 10 + a.variant)) * 3)
        : 0;

  const x = Math.round(sp.x + (a.recoil > 0 ? Math.sin(a.recoil * Math.PI) * 5 : 0));
  // 자리에 앉아 있으면 의자 높이만큼 내려 책상 뒤에 앉은 것처럼 보이게 한다.
  const seated = !lifted && !moving && !cheering && a.seat && atDesk(a.data)
    && Math.hypot(a.gx - a.seat.gx, a.gy - a.seat.gy) < 0.12;
  const y = sp.y - hop + (seated ? SIT_SINK : 0);

  // 발밑 선택/종족/착지 링 + 접지 그림자
  ctx.fillStyle = lifted ? '#ffe066dd' : (a.data.id === selected ? '#ffd15c' : `${race.color}aa`);
  ctx.fillRect(sp.x - (lifted ? 14 : 12), sp.y + 1, lifted ? 28 : 24, 5);
  ctx.fillStyle = '#140d2088';
  ctx.fillRect(sp.x - 10, sp.y + 2, 20, 3);

  const entry = chibiAtlas?.[stickerKey];
  if (entry) {
    const dirSet = a.dir === 'left' ? entry.left : entry.right;
    const blinkCycle = (time + a.variant * 1.37) % 3.6;
    const isBlinking = blinkCycle > 3.44;
    const resting = !atDesk(a.data) && !moving && mode === 'peaceful';
    const walkFrames = ['walk1', 'walk2', 'walk3', 'walk4'];

    const frameKey = lifted
      ? walkFrames[Math.floor(time * 16) % 4] // 들리면 다리 바둥바둥!
      : cheering
        ? 'cheer'
        : a.recoil > 0.15
        ? 'attack'
        : moving
          ? walkFrames[Math.floor(time * 9 + a.variant) % 4]
          : (busy && mode === 'peaceful')
            ? (isBlinking ? 'blink' : (Math.floor(time * 4 + a.variant) % 2 === 0 ? 'work1' : 'work2'))
            : resting
              ? (blinkCycle > 2.4 ? 'rest' : (isBlinking ? 'blink' : 'idle'))
              : (isBlinking ? 'blink' : 'idle');

    const img = dirSet[frameKey] || dirSet.idle;
    ctx.drawImage(img, x - Math.round(img.width / 2), y - img.height + 6);
  }
}

function drawPetPixel(p) {
  const petAsset = assets?.pets?.[p.id];
  if (!petAsset) return;
  const sp = toIso(p.gx, p.gy);
  const moving = Math.hypot(p.tgx - p.gx, p.tgy - p.gy) > 0.08;
  const col = moving ? Math.floor(time * 6) % 3 : 0;
  ctx.fillStyle = '#140d2066';
  ctx.fillRect(sp.x - 8, sp.y + 1, 16, 4);
  if (p.dir === 'left') ctx.drawImage(petAsset.leftRow, col * 32, 0, 32, 32, sp.x - 16, sp.y - 26, 32, 32);
  else ctx.drawImage(petAsset.img, col * 32, 64, 32, 32, sp.x - 16, sp.y - 26, 32, 32);
}

// ── 고선명 오버레이 (카메라 줌/팬 + DPR 완벽 동기화!) ──
function drawHighResOverlays(shakeX, shakeY) {
  ctx.save();
  const s = DPR * camZoom;
  const tx = Math.round((PW / 2 - camX * camZoom + shakeX) * DPR);
  const ty = Math.round((PH / 2 - camY * camZoom + shakeY) * DPR);
  ctx.setTransform(s, 0, 0, s, tx, ty);

  for (const a of actors.values()) {
    const s = statusOf(a.data);
    const { race } = a.data.profile;
    const sp = toIso(a.gx, a.gy);
    const label = a.data.displayName || a.data.shortName;

    // 아담하고 깔끔한 이름표 & 자연스러운 말풍선!
    ctx.font = '700 9px Galmuri11, Pretendard, sans-serif';
    const tw = Math.ceil(ctx.measureText(label).width) + 14;
    ctx.fillStyle = '#12262add';
    ctx.fillRect(Math.round(sp.x - tw / 2), sp.y + 5, tw, 15);
    ctx.strokeStyle = race.color;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(Math.round(sp.x - tw / 2), sp.y + 5, tw, 15);

    ctx.fillStyle = STATUS_COLORS[s.key];
    ctx.fillRect(Math.round(sp.x - tw / 2 + 4), sp.y + 10.5, 4, 4);
    ctx.fillStyle = '#fff8ed';
    ctx.fillText(label, Math.round(sp.x - tw / 2 + 11), sp.y + 15.5);

    if (time < a.moodUntil && a.mood && mode === 'peaceful') {
      ctx.font = '600 8.5px Pretendard, Galmuri11, sans-serif';
      const mw = Math.ceil(ctx.measureText(a.mood).width) + 14;
      const bx = Math.round(sp.x - mw / 2);
      const by = sp.y - 72;
      ctx.fillStyle = '#fffdfaf4';
      ctx.beginPath();
      ctx.roundRect(bx, by, mw, 18, 6);
      ctx.fill();
      ctx.strokeStyle = '#3d6b63';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = '#fffdfaf4';
      ctx.beginPath();
      ctx.moveTo(sp.x - 3, by + 17);
      ctx.lineTo(sp.x + 3, by + 17);
      ctx.lineTo(sp.x, by + 21);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1f2e30';
      ctx.textAlign = 'center';
      ctx.fillText(a.mood, sp.x, by + 12);
      ctx.textAlign = 'left';
    }
  }

  // 방 이름표: UI와 같은 잉크 외곽선 리본 + 외곽선 흰 글씨
  const drawTag = (gx, gy, label, bgCol) => {
    const sp = toIso(gx, gy);
    ctx.font = '700 10px Galmuri11, Pretendard, sans-serif';
    const w = Math.ceil(ctx.measureText(label).width) + 18;
    const x = Math.round(sp.x - w / 2);
    const y = sp.y - 42;
    ctx.fillStyle = '#1b2b2e';
    ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, 22, 7); ctx.fill();
    ctx.fillStyle = bgCol;
    ctx.beginPath(); ctx.roundRect(x, y, w, 17, 6); ctx.fill();
    ctx.fillStyle = '#ffffff40';
    ctx.fillRect(x + 4, y + 2, w - 8, 2);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1b2b2e';
    ctx.strokeText(label, sp.x, y + 12.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sp.x, y + 12.5);
    ctx.textAlign = 'left';
  };
  drawTag(3.0, 0.9, '길드장실', '#c4532a');
  drawTag(3.0, 7.8, '주점', '#d9822b');
  drawTag(3.0, 14.8, '휴게실', '#3aa0d8');
  drawTag(3.0, 19.8, '온천', '#1f9e8f');
  drawTag(12.5, 0.9, '의뢰 홀', '#4a8cff');
  drawTag(12.5, 15.8, '작전실', '#3f6496');
  drawTag(20.6, 1.4, '입구 홀', '#7a6a5a');
  if (mode === 'invasion') drawTag(22.6, 19.2, '성문', '#e0344a');

  for (const fl of floaters) {
    ctx.globalAlpha = Math.min(1, (fl.life / fl.maxLife) * 1.6);
    ctx.font = `700 ${fl.size}px Galmuri11, Pretendard, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = fl.stroke;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.restore();
}

// ── FX & 전투/업무 로직 ──
function spawnFloater(px, py, text, color = '#ffffff', stroke = '#1c1124', size = 16) {
  floaters.push({ x: px, y: py, text, color, stroke, size, life: 0.9, maxLife: 0.9 });
}

function burstParticles(px, py, color, count = 6) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 28 + Math.random() * 68;
    particles.push({
      x: px, y: py,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 18,
      color: i % 2 ? '#ffe066' : color,
      life: 0.45 + Math.random() * 0.25
    });
  }
}

function damageInvader(inv, rawDmg, color, isCrit = false, opts = {}) {
  const { attacker = null, poiseDmg = 14, knockback = 0.12 } = opts;
  const broken = time < inv.brokenUntil;
  const armorMult = broken ? 1.5 : (1 - (inv.spec.armor || 0));
  const dmg = Math.max(1, Math.round(rawDmg * armorMult));

  inv.hp -= dmg;
  inv.hitFlash = 0.12;
  sfx.hit(isCrit);
  addTrauma(isCrit ? 0.32 : 0.10);

  // @bobddadoo 히트스톱 3원칙: 무게에 맞는 짧은 길이 · 때린 자와 맞은 자 둘만 · 타격당 1회
  const stopDur = inv.spec.isBoss ? 0.055 : (isCrit ? 0.045 : 0.03);
  if (!REDUCED_MOTION) {
    inv.hitStop = Math.max(inv.hitStop, stopDur);
    if (attacker) attacker.hitStop = Math.max(attacker.hitStop || 0, stopDur * 0.7);
  }

  const sp = toIso(inv.gx, inv.gy);
  spawnFloater(sp.x, sp.y - 24, isCrit ? `⚡${dmg}!` : `${dmg}`, isCrit ? '#ffe066' : '#ffffff', isCrit ? '#991b1b' : '#1c1124', isCrit ? 20 : 15);
  burstParticles(sp.x, sp.y - 10, color, isCrit ? 9 : 4);

  // @bobddadoo 포이즈(Poise) 누적 & 브레이크 + 공격자 밀어내기 방향 월 바운스(Wall Bounce)!
  let justBroke = false;
  if (!broken) {
    inv.poise -= poiseDmg * (isCrit ? 1.4 : 1);
    if (inv.poise <= 0) {
      inv.brokenUntil = time + (inv.spec.isBoss ? 1.6 : 1.1);
      inv.poise = inv.maxPoise;
      justBroke = true;
      sfx.poiseBreak();
      addTrauma(0.45);
      spawnFloater(sp.x, sp.y - 44, '💥 BREAK!', '#38bdf8', '#0c1e38', 17);
      burstParticles(sp.x, sp.y - 14, '#38bdf8', 10);
    }
  }

  // 넉백 & 벽 충돌(Wall Bounce) 추가 피해 (방금 브레이크된 타격 포함!)
  if ((broken || justBroke || (!inv.spec.isBoss && inv.spec.role !== 'tank')) && knockback > 0) {
    const pushFrom = attacker || INVASION_PATH[Math.min(INVASION_PATH.length - 1, inv.wp)];
    if (pushFrom) {
      const kdx = inv.gx - pushFrom.gx;
      const kdy = inv.gy - pushFrom.gy;
      const kdist = Math.hypot(kdx, kdy) || 1;
      const nx = inv.gx + (kdx / kdist) * knockback;
      const ny = inv.gy + (kdy / kdist) * knockback;
      if (tileType(Math.round(nx), Math.round(ny)) === 'wall') {
        inv.hp -= 8;
        sfx.wallBounce();
        spawnFloater(sp.x, sp.y - 38, 'WALL! -8', '#fb7185', '#2a0510', 13);
        burstParticles(sp.x, sp.y - 8, '#cbd5e1', 6);
      } else if (!STATIC_OCCUPIED.has(`${Math.round(nx)},${Math.round(ny)}`)) {
        inv.gx = nx;
        inv.gy = ny;
      }
    }
  }

  if (inv.hp <= 0) {
    const idx = invaders.indexOf(inv);
    if (idx !== -1) invaders.splice(idx, 1);
    if (attacker) attacker.kills = (attacker.kills || 0) + 1;
    waveKilled += 1;
    progress.gold += inv.spec.reward;
    sfx.gold();
    saveProgress();
    if (inv.spec.isBoss) addTrauma(0.75);
    spawnFloater(sp.x, sp.y - 42, `+${inv.spec.reward}G`, '#ffe066', '#6b4200', 14);
    burstParticles(sp.x, sp.y - 12, '#ffd15c', 12);
    updateHUD();
    if (waveKilled + waveBreached >= waveTotal && invaders.length === 0) {
      endInvasionEvent(coreHp > 0 && waveKilled >= Math.ceil(waveTotal / 2));
    }
  }
}

function update(dt) {
  // 트라우마 쉐이크 감쇠 & 카메라 부드러운 줌/팬 보간 (도달 시 정확한 스텝 값으로 스냅!)
  if (trauma > 0) trauma = Math.max(0, trauma - dt * 1.4);
  camZoom += (targetZoom - camZoom) * Math.min(1, dt * 12);
  if (Math.abs(targetZoom - camZoom) < 0.002) camZoom = targetZoom;
  camX += (targetCamX - camX) * Math.min(1, dt * 8);
  camY += (targetCamY - camY) * Math.min(1, dt * 8);
  if (Math.abs(targetCamX - camX) < 0.1) camX = targetCamX;
  if (Math.abs(targetCamY - camY) < 0.1) camY = targetCamY;
  clampCamera();

  time += dt;
  if (bannerHideAt > 0 && time >= bannerHideAt) {
    $('clear-banner').hidden = true;
    bannerHideAt = 0;
  }

  if (mode === 'peaceful') {
    nextInvasionIn -= dt;
    if (nextInvasionIn <= 0) startInvasionEvent();
    else if (Math.floor(time * 2) !== Math.floor((time - dt) * 2)) updateHUD();
  } else {
    if (waveSpawned < waveTotal) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnInvader();
        spawnTimer = 1.65;
      }
    }

    for (let i = invaders.length - 1; i >= 0; i--) {
      const inv = invaders[i];
      if (inv.hitFlash > 0) inv.hitFlash = Math.max(0, inv.hitFlash - dt);
      if (inv.hitStop > 0) {
        inv.hitStop = Math.max(0, inv.hitStop - dt);
        continue;
      }

      // 트랩 2패스: 설치 순서와 무관하게 슬로우 먼저 적용 -> 감전 콤보 일관성 보장!
      for (const p of progress.placed) {
        const spec = MAP_ITEMS.find((m) => m.key === p.key);
        if (!spec || spec.kind !== 'slow') continue;
        if (Math.hypot(inv.gx - p.gx, inv.gy - p.gy) < 0.95) {
          const slowDur = 1.4 * (1 - (inv.spec.slowResist || 0));
          inv.slowUntil = Math.max(inv.slowUntil, time + slowDur);
        }
      }
      for (const p of progress.placed) {
        const spec = MAP_ITEMS.find((m) => m.key === p.key);
        if (!spec || spec.kind !== 'damage') continue;
        if (Math.hypot(inv.gx - p.gx, inv.gy - p.gy) < 0.95) {
          const cdKey = `${p.gx},${p.gy}`;
          if ((trapCooldowns.get(cdKey) || 0) <= time) {
            trapCooldowns.set(cdKey, time + 1.15);
            const syn = getActiveSynergies();
            const isSlowed = time < inv.slowUntil;
            const trapBase = Math.round(18 * (syn.codex ? 1.35 : 1) * (isSlowed ? 2 : 1));
            if (isSlowed) {
              const sp = toIso(inv.gx, inv.gy);
              spawnFloater(sp.x, sp.y - 44, '⚡ COMBO ×2!', '#38bdf8', '#0c1e38', 15);
            }
            damageInvader(inv, trapBase, '#facc15', true, { poiseDmg: isSlowed ? 36 : 22, knockback: 0.18 });
            if (inv.hp <= 0) break;
          }
        }
      }
      if (inv.hp <= 0) continue;
      if (time < inv.brokenUntil) continue; // 포이즈 브레이크 대경직 중!

      const target = INVASION_PATH[inv.wp];
      if (!target) continue;
      const dx = target.gx - inv.gx;
      const dy = target.gy - inv.gy;
      const dist = Math.hypot(dx, dy);
      const slowFactor = time < inv.slowUntil ? (inv.spec.slowResist ? 0.72 : 0.45) : 1;
      const spd = (inv.spec.speed / 28) * slowFactor;

      if (dist <= spd * dt + 0.06) {
        inv.gx = target.gx;
        inv.gy = target.gy;
        inv.wp += 1;
        if (inv.wp >= INVASION_PATH.length) {
          const dmg = inv.spec.isBoss ? 40 : 20;
          coreHp = Math.max(0, coreHp - dmg);
          addTrauma(0.5);
          const cp = toIso(3.4, 3.5);
          spawnFloater(cp.x, cp.y - 26, `HQ -${dmg}`, '#fb7185', '#2a0510', 16);
          invaders.splice(i, 1);
          waveBreached += 1;
          updateHUD();
          if (coreHp <= 0) { endInvasionEvent(false); return; }
          if (waveKilled + waveBreached >= waveTotal && invaders.length === 0) {
            endInvasionEvent(coreHp > 0 && waveKilled >= Math.ceil(waveTotal / 2));
          }
        }
      } else {
        inv.gx += (dx / dist) * spd * dt;
        inv.gy += (dy / dist) * spd * dt;
        inv.dir = dx - dy >= 0 ? 'right' : 'left';
      }
    }
  }

  for (const a of actors.values()) {
    if (a === grabbedActor && dragMoved) continue; // 들고 드래그 중인 사원은 AI 이동 정지!
    if (a.hitStop > 0) {
      a.hitStop = Math.max(0, a.hitStop - dt);
      continue;
    }
    if (a.recoil > 0) a.recoil = Math.max(0, a.recoil - dt * 3.0);
    const nearCoffees = progress.placed.filter((p) => p.key === 'coffee' && Math.hypot(p.gx - a.gx, p.gy - a.gy) <= 3.0).length;
    const coffeeSpeed = 1 + nearCoffees * 0.20;

    const nextNode = a.path && a.path.length ? a.path[0] : null;
    const goalX = nextNode ? nextNode.x : a.tgx;
    const goalY = nextNode ? nextNode.y : a.tgy;
    const dx = goalX - a.gx;
    const dy = goalY - a.gy;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.08) {
      const step = Math.min(dist, (atDesk(a.data) ? 3.2 : 1.8) * dt);
      a.gx += (dx / dist) * step;
      a.gy += (dy / dist) * step;
      a.dir = dx - dy >= 0 ? 'right' : 'left';
      if (nextNode && Math.hypot(nextNode.x - a.gx, nextNode.y - a.gy) <= 0.12) a.path.shift();
    } else if (nextNode) {
      a.path.shift();
    } else if (atDesk(a.data)) {
      a.dir = 'right';
      if (mode === 'peaceful') {
        a.workTick -= dt * coffeeSpeed;
        if (a.workTick <= 0) {
          a.workTick = 4.5 + Math.random() * 3.5;
          progress.gold += 3;
          saveProgress();
          const sp = toIso(a.gx, a.gy);
          spawnFloater(sp.x, sp.y - 38, '+3G', '#ffe066', '#5c3a00', 13);
          a.mood = WORK_LINES[Math.floor(Math.random() * WORK_LINES.length)];
          a.moodUntil = time + 3.2;
          renderDialogue();
          updateHUD();
        }
      }
    } else if (mode === 'peaceful') {
      a.wanderWait -= dt;
      if (a.wanderWait <= 0) {
        a.wanderWait = 4.5 + Math.random() * 5.5;
        const nextSpot = restSpotFor(a.data.id, Math.floor(time));
        setActorGoal(a, nextSpot.gx, nextSpot.gy);
        a.mood = nextSpot.mood;
        a.moodUntil = time + 3.0;
        renderUI();
      }
    }

    if (mode === 'invasion' && invaders.length > 0) {
      const range = atDesk(a.data) ? 10.5 : 7.0;
      const target = invaders
        .filter((inv) => Math.hypot(inv.gx - a.gx, inv.gy - a.gy) <= range)
        .sort((u, v) => v.wp - u.wp || Math.hypot(u.gx - a.gx, u.gy - a.gy) - Math.hypot(v.gx - a.gx, v.gy - a.gy))[0];

      if (target) {
        const nearDesks = progress.placed.filter((p) => p.key === 'desk' && Math.hypot(p.gx - a.gx, p.gy - a.gy) <= 3.0).length;
        const deskBuff = 1 + nearDesks * 0.20;
        const syn = getActiveSynergies();
        const raceKey = a.data.profile.race.key;
        const codexSpd = syn.codex ? 1.15 : 1;
        a.dir = (target.gx - target.gy) >= (a.gx - a.gy) ? 'right' : 'left';
        a.cooldown -= dt * coffeeSpeed * codexSpd;
        if (a.cooldown <= 0) {
          const clsKey = a.data.profile.cls.key;
          const isBreaker = clsKey === 'knight' || clsKey === 'guardian';
          a.cooldown = (atDesk(a.data) ? 0.85 : 1.55) + Math.random() * 0.35;
          a.recoil = 1;
          a.ultCharge = (a.ultCharge || 0) + 1;
          const isUlt = a.ultCharge >= 5;
          if (isUlt) a.ultCharge = 0;

          const critChance = 0.24 + (syn.claude ? 0.15 : 0);
          const isCrit = isUlt || Math.random() < critChance;
          const critMult = syn.claude ? 2.05 : 1.8;
          const base = atDesk(a.data) ? 14 : 10;
          const dmg = Math.round(base * deskBuff * (isCrit ? critMult : 1) * (isUlt ? 1.35 : 1));
          const sp = toIso(a.gx, a.gy);
          sfx.shoot();
          burstParticles(sp.x + (a.dir === 'right' ? 12 : -12), sp.y - 26, a.data.profile.cls.color, isUlt ? 8 : 3);
          if (isUlt) {
            const ultLabel = raceKey === 'claude' ? '🔥 아키텍처 브레이크!' : raceKey === 'gemini' ? '✦ 스타라이트 레인!' : '⚡ 오버클럭 배러지!';
            spawnFloater(sp.x, sp.y - 52, ultLabel, '#ffe066', '#241300', 14);
            addTrauma(0.38);
          }
          projectiles.push({
            x: sp.x, y: sp.y - 26,
            attacker: a,
            target,
            raceKey,
            color: isUlt ? '#ffe066' : a.data.profile.cls.color,
            dmg, isCrit, isUlt,
            chainSplash: syn.gemini || (isUlt && raceKey === 'gemini'),
            poiseDmg: (isBreaker ? 32 : 14) * (isUlt ? 1.8 : 1),
            knockback: (isBreaker ? 0.25 : 0.1) * (isUlt ? 1.6 : 1),
            t: 0, speed: 4.0
          });
          // 코덱스 필살기: 추가 연사!
          if (isUlt && raceKey === 'codex') {
            projectiles.push({
              x: sp.x, y: sp.y - 30, attacker: a, target, raceKey,
              color: '#4ade80', dmg: Math.round(dmg * 0.6), isCrit: false, isUlt: false,
              poiseDmg: 16, knockback: 0.08, t: -0.18, speed: 4.5
            });
          }
        }
      }
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.t += dt * pr.speed;
    if (pr.t >= 1) {
      let hitTarget = invaders.includes(pr.target) ? pr.target : null;
      // 필살기 대상이 먼저 처치/이탈했을 경우 가장 가까운 생존 침공자에게 자동 리다이렉트!
      if (!hitTarget && pr.isUlt && invaders.length > 0) {
        hitTarget = invaders.slice().sort((u, v) => Math.hypot(u.gx - pr.target.gx, u.gy - pr.target.gy) - Math.hypot(v.gx - pr.target.gx, v.gy - pr.target.gy))[0];
      }
      if (hitTarget) {
        damageInvader(hitTarget, pr.dmg, pr.color, pr.isCrit, {
          attacker: pr.attacker,
          poiseDmg: pr.poiseDmg,
          knockback: pr.knockback
        });
        if (pr.chainSplash) {
          const others = invaders
            .filter((o) => o !== hitTarget && Math.hypot(o.gx - hitTarget.gx, o.gy - hitTarget.gy) <= 3.2)
            .slice(0, pr.isUlt ? 2 : 1);
          for (const o of others) {
            damageInvader(o, Math.round(pr.dmg * 0.5), '#7dd3fc', false, { attacker: pr.attacker, poiseDmg: 10, knockback: 0.05 });
          }
        }
      }
      projectiles.splice(i, 1);
    }
  }

  for (const p of pets) {
    const dx = p.tgx - p.gx;
    const dy = p.tgy - p.gy;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.08) {
      p.gx += (dx / dist) * 1.3 * dt;
      p.gy += (dy / dist) * 1.3 * dt;
      p.dir = dx - dy >= 0 ? 'right' : 'left';
    } else if ((p.wait -= dt) <= 0) {
      p.wait = 3 + Math.random() * 5;
      p.tgx = 8.5 + Math.random() * 5.0;
      p.tgy = 3.0 + Math.random() * 11.0;
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  for (let i = floaters.length - 1; i >= 0; i--) {
    const fl = floaters[i];
    fl.y -= 24 * dt;
    fl.life -= dt;
    if (fl.life <= 0) floaters.splice(i, 1);
  }
}

function render(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  if (!document.hidden) update(dt);

  if (!floorCache) floorCache = buildIsoFloorCache();

  // trauma^2 부드러운 사인합 카메라 쉐이크 (game-feel)
  const shake = trauma * trauma * 7;
  const shakeX = shake > 0.05 ? Math.sin(ts * 0.051) * shake : 0;
  const shakeY = shake > 0.05 ? Math.sin(ts * 0.069) * shake : 0;
  lastShakeX = shakeX;
  lastShakeY = shakeY;

  // 메인 DPR 2x 캔버스에 카메라 줌/팬 1패스 직렌더 (이중 리샘플링 & 비정수 픽셀 찢어짐 완전 제거!)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0c1f22';
  ctx.fillRect(0, 0, W, H);

  const s = DPR * camZoom;
  const tx = Math.round((PW / 2 - camX * camZoom + shakeX) * DPR);
  const ty = Math.round((PH / 2 - camY * camZoom + shakeY) * DPR);
  ctx.save();
  ctx.setTransform(s, 0, 0, s, tx, ty);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(floorCache, 0, 0);

  // 침공 이벤트 중 바닥 침공 경로 점선 가이드 (마왕성 스토리 가시성!)
  if (mode === 'invasion') {
    ctx.save();
    ctx.strokeStyle = '#fb7185aa';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    INVASION_PATH.forEach((pt, idx) => {
      const sp = toIso(pt.gx, pt.gy);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  // 스낵바 커피 머신 픽셀 김 애니메이션 FX
  {
    const steamBase = toIso(2.0, 9.3);
    for (let i = 0; i < 3; i++) {
      const phase = (time * 1.4 + i * 0.33) % 1;
      const sx = Math.round(steamBase.x - 14 + Math.sin(phase * 6 + i) * 3);
      const sy = Math.round(steamBase.y - 36 - phase * 16);
      ctx.fillStyle = phase < 0.7 ? '#ffffff99' : '#ffffff44';
      ctx.fillRect(sx, sy, 3, 3);
    }
  }

  // 맵 꾸미기 모드: 정확한 2:1 사선 마름모 하이라이트!
  if (buildMode) {
    const drawIsoDiamond = (cx, cy, fill, stroke = null) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 28, cy);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 28, cy);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };
    for (let gy = 1; gy < MAP_SIZE - 1; gy++) {
      for (let gx = 1; gx < MAP_SIZE - 1; gx++) {
        if (canPlaceAt(gx, gy)) {
          const p = toIso(gx, gy);
          drawIsoDiamond(p.x, p.y, '#ffd15c1e');
        }
      }
    }
    if (hoverCell) {
      const valid = canPlaceAt(hoverCell.gx, hoverCell.gy);
      const p = toIso(hoverCell.gx, hoverCell.gy);
      drawIsoDiamond(
        p.x, p.y,
        !valid ? '#ef444455' : selectedBuildKey === 'erase' ? '#fb718577' : '#ffd15c77',
        !valid ? '#ef4444' : '#fff3b0'
      );
    }
  }

  const drawables = [];
  for (let gy = 0; gy < MAP_SIZE; gy++) {
    for (let gx = 0; gx < MAP_SIZE; gx++) {
      if (tileType(gx, gy) === 'wall') {
        const isOuter = gx === 0 || gy === 0 || gx === MAP_SIZE - 1 || gy === MAP_SIZE - 1;
        const isFrontEdge = gx === MAP_SIZE - 1 || gy === MAP_SIZE - 1;
        const isCeoWall = (gx === 7 && gy <= 7) || (gy === 7 && gx <= 7);
        const isSnackWall = (gx === 7 && gy > 7 && gy <= 14) || (gy === 14 && gx <= 7);
        const isRestWall = (gy === 19 && gx <= 7) || (gx === 7 && gy >= 19);
        const isMeetingGlass = (gy === 15 && gx >= 8 && gx <= 17) || (gx === 18 && gy >= 15 && gy <= 22);
        const wallImg = isFrontEdge ? pixelAtlas.walls.front
          : isMeetingGlass ? pixelAtlas.walls.glassWall
            : isCeoWall ? pixelAtlas.walls.ceoInner
              : isRestWall ? pixelAtlas.walls.restInner
                : isSnackWall ? pixelAtlas.walls.snackInner
                  : isOuter ? pixelAtlas.walls.outer : pixelAtlas.walls.inner;
        const p = toIso(gx, gy);
        drawables.push({
          depth: gx + gy + 0.1,
          draw: () => ctx.drawImage(wallImg, p.x - 32, p.y + 16 - wallImg.height)
        });
      }
    }
  }

  for (const prop of getStaticProps()) {
    const p = toIso(prop.gx, prop.gy);
    drawables.push({ depth: prop.gx + prop.gy + 0.14, draw: () => prop.draw(p) });
  }
  for (const item of progress.placed) {
    drawables.push({ depth: item.gx + item.gy + 0.15, draw: () => drawPlacedItemPixel(item) });
  }
  for (const p of pets) drawables.push({ depth: p.gx + p.gy + 0.2, draw: () => drawPetPixel(p) });
  for (const a of actors.values()) drawables.push({ depth: a.gx + a.gy + 0.25, draw: () => drawActorPixel(a) });
  for (const inv of invaders) drawables.push({ depth: inv.gx + inv.gy + 0.25, draw: () => drawInvaderPixel(inv) });

  drawables.sort((u, v) => u.depth - v.depth);
  for (const d of drawables) d.draw();

  for (const pr of projectiles) {
    if (pr.t < 0) continue;
    const tp = toIso(pr.target.gx, pr.target.gy);
    // 비행 픽셀 잔상 2단계 (@bobddadoo 3박자 손맛!)
    for (let s = 2; s >= 1; s--) {
      const pt = Math.max(0, pr.t - s * 0.08);
      const tx = Math.round(pr.x + (tp.x - pr.x) * pt);
      const ty = Math.round(pr.y + (tp.y - 16 - pr.y) * pt - Math.sin(pt * Math.PI) * 20);
      ctx.fillStyle = s === 2 ? `${pr.color}66` : `${pr.color}bb`;
      ctx.fillRect(tx - (3 - s), ty - (3 - s), 5 - s, 5 - s);
    }
    const x = Math.round(pr.x + (tp.x - pr.x) * pr.t);
    const y = Math.round(pr.y + (tp.y - 16 - pr.y) * pr.t - Math.sin(pr.t * Math.PI) * 20);
    ctx.fillStyle = '#1c1124';
    ctx.fillRect(x - 3, y - 3, 7, 7);
    ctx.fillStyle = pr.color;
    ctx.fillRect(x - 2, y - 2, 5, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
  }

  // 카툰 렌더링 감성 따뜻한 대각선 햇살 라이팅 오버레이 (화사하고 입체적인 분위기!)
  const sun = ctx.createLinearGradient(0, 0, PW, PH);
  sun.addColorStop(0, 'rgba(255, 244, 214, 0.12)');
  sun.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  sun.addColorStop(1, 'rgba(42, 30, 74, 0.14)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, PW, PH);
  ctx.restore();

  drawHighResOverlays(shakeX, shakeY);
  frameId = requestAnimationFrame(render);
}

function choose(id) {
  selected = selected === id ? null : id;
  setAudioMuffled(buildMode || Boolean(selected));
  if (selected) {
    const a = actors.get(selected);
    if (a) {
      const sp = toIso(a.gx, a.gy);
      targetCamX = sp.x;
      targetCamY = sp.y - 16;
      if (targetZoom < 2.0) targetZoom = 2.0;
      clampCamera();
      updateZoomLabel();
    }
  }
  renderUI();
}

function pixelPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.max(rect.width / PW, rect.height / PH); // object-fit: cover
  const offsetX = (rect.width - PW * scale) / 2;
  const offsetY = (rect.height - PH * scale) / 2;
  const screenX = (e.clientX - rect.left - offsetX) / scale;
  const screenY = (e.clientY - rect.top - offsetY) / scale;
  return {
    x: (screenX - PW / 2 - lastShakeX) / camZoom + camX,
    y: (screenY - PH / 2 - lastShakeY) / camZoom + camY
  };
}

// 마우스 휠 확대/축소 (1.0 / 1.25 / 1.5 / 2.0 / 2.5 / 3.0 깔끔한 스텝 스냅!)
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  stepZoom(e.deltaY < 0 ? 1 : -1);
}, { passive: false });

// 마우스 드래그: 캐릭터 위면 '들어서 이동(Pick & Drop)', 빈 바닥이면 '카메라 팬 이동'!
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 && e.button !== 1) return;
  isDragging = true;
  dragMoved = false;
  grabbedActor = null;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragCamStartX = targetCamX;
  dragCamStartY = targetCamY;

  if (!buildMode && e.button === 0) {
    const { x, y } = pixelPoint(e);
    const hit = [...actors.values()]
      .sort((a, b) => (b.gx + b.gy) - (a.gx + a.gy))
      .find((a) => {
        const sp = toIso(a.gx, a.gy);
        return Math.abs(x - sp.x) < 26 && y > sp.y - 62 && y < sp.y + 12;
      });
    if (hit) {
      grabbedActor = hit;
      grabOrigin = { gx: hit.gx, gy: hit.gy, tgx: hit.tgx, tgy: hit.tgy };
    }
  }
  canvas.classList.add('dragging');
});

window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  if (Math.hypot(dx, dy) > 6) dragMoved = true;
  if (!dragMoved) return;

  if (grabbedActor) {
    const { x, y } = pixelPoint(e);
    const cell = fromIso(x, y);
    grabbedActor.gx = Math.max(1, Math.min(MAP_SIZE - 2, cell.gx));
    grabbedActor.gy = Math.max(1, Math.min(MAP_SIZE - 2, cell.gy));
    grabbedActor.path = [];
    if (!grabbedActor.grabLine) grabbedActor.grabLine = pickRandom(GRAB_LINES);
    grabbedActor.mood = grabbedActor.grabLine;
    grabbedActor.moodUntil = time + 1.5;
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const scale = Math.max(rect.width / PW, rect.height / PH); // object-fit: cover
  targetCamX = dragCamStartX - dx / (scale * camZoom);
  targetCamY = dragCamStartY - dy / (scale * camZoom);
  clampCamera();
});

window.addEventListener('mouseup', () => {
  if (grabbedActor && dragMoved) {
    const gx = Math.round(grabbedActor.gx);
    const gy = Math.round(grabbedActor.gy);
    const t = tileType(gx, gy);
    if (t !== 'wall' && t !== 'void') {
      grabbedActor.gx = gx;
      grabbedActor.gy = gy;
      grabbedActor.tgx = gx;
      grabbedActor.tgy = gy;
      grabbedActor.path = [];
      grabbedActor.wanderWait = 6;
      grabbedActor.grabLine = '';
      const zoneKey = tileType(gx, gy);
      grabbedActor.mood = Math.random() < 0.5 ? pickRandom(DROP_LINES) : pickZoneLine(zoneKey);
      grabbedActor.moodUntil = time + 3.2;
      const sp = toIso(gx, gy);
      sfx.build();
      burstParticles(sp.x, sp.y, '#ffe066', 6);
      renderUI();
    } else if (grabOrigin) {
      grabbedActor.gx = grabOrigin.gx;
      grabbedActor.gy = grabOrigin.gy;
      grabbedActor.tgx = grabOrigin.tgx;
      grabbedActor.tgy = grabOrigin.tgy;
    }
  }
  grabbedActor = null;
  grabOrigin = null;
  isDragging = false;
  canvas.classList.remove('dragging');
});

$('cam-zoom-in')?.addEventListener('click', () => stepZoom(1));
$('cam-zoom-out')?.addEventListener('click', () => stepZoom(-1));
$('cam-reset')?.addEventListener('click', () => {
  if (targetZoom > 1.1) {
    targetZoom = 1.0;
    targetCamX = PW / 2;
    targetCamY = PH / 2;
  } else {
    targetZoom = DEFAULT_ZOOM;
    targetCamX = 768;
    targetCamY = 415;
  }
  clampCamera();
  updateZoomLabel();
});

canvas.addEventListener('mousemove', (e) => {
  if (!buildMode) { hoverCell = null; return; }
  const { x, y } = pixelPoint(e);
  hoverCell = fromIso(x, y);
});

canvas.addEventListener('click', (e) => {
  if (dragMoved) { dragMoved = false; return; }
  const { x, y } = pixelPoint(e);

  if (buildMode) {
    const { gx, gy } = fromIso(x, y);
    if (!canPlaceAt(gx, gy)) return;
    const p = toIso(gx, gy);
    const existingIdx = progress.placed.findIndex((item) => item.gx === gx && item.gy === gy);
    if (selectedBuildKey === 'erase') {
      if (existingIdx !== -1) {
        progress.placed.splice(existingIdx, 1);
        saveProgress();
        spawnFloater(p.x, p.y - 12, '철거 완료', '#fb7185', '#1c1124', 14);
      }
      return;
    }
    const spec = MAP_ITEMS.find((m) => m.key === selectedBuildKey);
    if (!spec) return;
    if (progress.gold < spec.cost) {
      spawnFloater(p.x, p.y - 12, '골드 부족!', '#fb7185', '#1c1124', 14);
      return;
    }
    if (existingIdx !== -1) progress.placed.splice(existingIdx, 1);
    progress.placed.push({ gx, gy, key: spec.key });
    progress.gold -= spec.cost;
    saveProgress();
    sfx.build();
    updateHUD();
    spawnFloater(p.x, p.y - 12, `${spec.icon} 설치!`, '#ffe066', '#1c1124', 15);
    burstParticles(p.x, p.y, spec.color, 7);
    return;
  }

  if (mode === 'invasion') {
    const hitInv = invaders.find((inv) => {
      const sp = toIso(inv.gx, inv.gy);
      return Math.hypot(x - sp.x, y - (sp.y - 16)) < 28;
    });
    if (hitInv) { damageInvader(hitInv, 14, '#ffd15c', true); return; }
  }

  const hit = [...actors.values()]
    .sort((a, b) => (b.gx + b.gy) - (a.gx + a.gy))
    .find((a) => {
      const sp = toIso(a.gx, a.gy);
      return Math.abs(x - sp.x) < 24 && y > sp.y - 54 && y < sp.y + 12;
    });
  choose(hit?.data.id || null);
});

// 키보드 단축키 (1~9 스쿼드 선택, B 맵 꾸미기, Escape 닫기 — game-ui-ux)
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key >= '1' && e.key <= '9') {
    const list = filter === 'all' ? all : residents;
    const target = list[Number(e.key) - 1];
    if (target) choose(target.id);
  } else if (e.key.toLowerCase() === 'b') {
    buildMode = !buildMode;
    setAudioMuffled(buildMode || Boolean(selected));
    renderBuildBar();
  } else if (e.key === 'Escape') {
    if (selected) choose(null);
    else if (buildMode) { buildMode = false; setAudioMuffled(false); renderBuildBar(); }
  }
});

$('trigger-invasion').addEventListener('click', () => { sfx.alarm(); startInvasionEvent(); });
$('build-toggle').addEventListener('click', () => { buildMode = !buildMode; setAudioMuffled(buildMode || Boolean(selected)); renderBuildBar(); });
$('build-items').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-build]');
  if (!btn) return;
  selectedBuildKey = btn.dataset.build;
  renderBuildBar();
});
$('agent-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-id]');
  if (btn) choose(btn.dataset.id);
});
document.querySelectorAll('[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    renderUI();
  });
});
$('sources-button').addEventListener('click', () => {
  $('sources').hidden = !$('sources').hidden;
  $('sources-button').setAttribute('aria-expanded', String(!$('sources').hidden));
});
$('sources').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-source]');
  if (!btn) return;
  btn.disabled = true;
  try {
    const r = await fetch(`/api/sources?key=${encodeURIComponent(btn.dataset.source)}&enabled=${btn.dataset.enabled === 'true' ? 0 : 1}`, { method: 'POST' });
    if (!r.ok) throw Error('설정을 저장하지 못했습니다.');
    state.sources = (await r.json()).sources;
    lastSourceMarkup = '';
    renderSources();
  } catch (err) {
    let p = $('sources').querySelector('.source-error');
    if (!p) { p = document.createElement('p'); p.className = 'source-error'; $('sources').append(p); }
    p.textContent = err.message;
    btn.disabled = false;
  }
});
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('viewport').requestFullscreen();
  } catch {}
});

function setConnection(on) {
  const el = $('connection');
  el.textContent = on ? '실시간 연결' : '재연결 중';
  el.className = `connection ${on ? 'online' : 'offline'}`;
}

async function loadCC0Image(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function start() {
  try {
    pixelAtlas = createPixelAtlas();
    exteriorAtlas = createExteriorAtlas();
    chibiAtlas = createChibiCharacterAtlas();
    await loadHQCharacterSprites(chibiAtlas);
    const [chest, energyGreen, energyRed, energyBlue] = await Promise.all([
      loadCC0Image('./assets/cc0/treasure_chest.png'),
      loadCC0Image('./assets/cc0/energy_green.png'),
      loadCC0Image('./assets/cc0/energy_red.png'),
      loadCC0Image('./assets/cc0/energy_blue.png')
    ]);
    cc0Assets = { chest, energyGreen, energyRed, energyBlue };
    assets = await loadAllAssets();
    await document.fonts.ready;
    $('loading').hidden = true;
    renderBuildBar();
    updateZoomLabel();
    updateHUD();
    frameId = requestAnimationFrame(render);

    if (DEMO_MODE) {
      const { buildFixtureState } = await import('./demoFixtures.js');
      let tick = 0;
      applyState(buildFixtureState(tick, DEMO_MODE));
      $('connection').textContent = '테스트 데이터';
      if (AUTO_INVASION) startInvasionEvent();
      setInterval(() => applyState(buildFixtureState(++tick, DEMO_MODE)), 6500);
      return;
    }

    try {
      const r = await fetch('/api/state');
      if (!r.ok) throw Error('상태 읽기 실패');
      applyState(await r.json());
      setConnection(true);
    } catch { setConnection(false); }

    stream = new EventSource('/api/stream');
    stream.onopen = () => setConnection(true);
    stream.onmessage = (e) => {
      try { applyState(JSON.parse(e.data)); setConnection(true); }
      catch (err) { console.error('작업 상태 반영 실패', err); setConnection(false); }
    };
    stream.onerror = () => setConnection(false);
  } catch (err) {
    $('loading').textContent = '2D 픽셀 오피스를 불러오지 못했습니다. 새로고침해 주세요.';
    console.error(err);
  }
}

window.addEventListener('pagehide', () => { stream?.close(); cancelAnimationFrame(frameId); });
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

start();
