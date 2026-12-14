// 상점·강화 플러그인: 화면 아래 가운데 패널. [강화] 길드원 장비 +0~+10, [상점] 보호권·행운 부적·고급 간식·정문 포탑·환전.
// guild.js는 고치지 않는다. window.GUILD 핸들만 쓰고, 재화는 GUILD.play.addOre/addCoin으로 써서 광석 계수기도 함께 움직이게 한다.
// 그림 규칙: 손으로 찍은 도트 격자를 1배 캔버스에 그린 뒤 정수 배율로만 키운다(보간 끔). 이모지·보라색 없음.
// 다른 플러그인이 읽는 것: GUILD.shop.gearOf(id) · bonus(id) → { dmg, mine } · open(tab), 그리고 길드원 객체의 m.gearLv.

const G = () => window.GUILD;
const DEBUG = (() => { try { return new URLSearchParams(location.search).has('debug'); } catch { return false; } })();
const GEAR_KEY = 'guild.gear', INV_KEY = 'guild.inv', ORE_KEY = 'guild.ore', COIN_KEY = 'guild.coin';
const MAX_LV = 10;
// lv → lv+1 로 올릴 때: 성공 확률(%) · [광석, 금화]
const RATE = [100, 95, 90, 80, 70, 60, 50, 40, 30, 20];
const COST = [[3, 2], [5, 3], [8, 5], [12, 7], [16, 10], [22, 14], [30, 18], [40, 24], [52, 32], [66, 40]];
const DROP_FROM = 5;            // +5 이상에서 실패하면 한 단계 내려간다(파괴는 없음)
const LUCK_BONUS = 10;
const PRICE = {
  protect: { coin: 15 },
  luck: { coin: 10, ore: 4 },
  snack: { coin: 6 },
  turret: { ore: 25, coin: 12 },
  turretUp: [null, { ore: 30, coin: 20 }, { ore: 45, coin: 32 }], // 1→2, 2→3
  sell: { ore: 5, gets: 2 },    // 광석 5 → 금화 2
  buy: { coin: 3, gets: 5 }     // 금화 3 → 광석 5
};
const MAX_TURRETS = 3, TURRET_MAX_LV = 3;

// ── CSS ──────────────────────────────────────────────────────────────
if (!document.querySelector('link[data-shop-css]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/guild/shop.css'; l.dataset.shopCss = '1';
  document.head.appendChild(l);
}

// ── 작은 도구 ────────────────────────────────────────────────────────
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loadJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const loadNum = (k) => { const n = parseInt(localStorage.getItem(k) || '0', 10); return Number.isFinite(n) && n > 0 ? n : 0; };

// ── 도트 그림 ────────────────────────────────────────────────────────
const INK = '#2a2420';
function pixCanvas(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
const urlCache = new WeakMap();
const pixImg = (c, s = 2, cls = '') => {
  let u = urlCache.get(c);
  if (!u) { u = c.toDataURL(); urlCache.set(c, u); }
  return `<img class="pix ${cls}" src="${u}" width="${c.width * s}" height="${c.height * s}" alt="">`;
};
const P = {
  k: INK, g: '#9aa3b2', G: '#646b7a', d: '#4a505c', h: '#d7dde6', s: '#9aa3b2', S: '#646b7a',
  y: '#f2c14e', Y: '#c9932b', l: '#ffe27a', L: '#fff3a8', w: '#f9f4e6', W: '#ffffff',
  r: '#e8574a', R: '#b3302a', b: '#c9932b', B: '#8a5f1c', o: '#a0703f', O: '#6e4a28', c: '#8a5a3a'
};
const ICON = {
  ore: pixCanvas(['..kkkk..', '.kggwgk.', 'kgyggGgk', 'kggyygGk', 'kgGgggyk', 'kGgyGgGk', '.kGGGGk.', '..kkkk..'],
    { k: INK, g: '#9aa3b2', G: '#646b7a', y: '#f2c14e', w: '#ffffff' }),
  coin: pixCanvas(['..kkkk..', '.kyyyyk.', 'kywyyYYk', 'kyyYYyYk', 'kyyYYyYk', 'kyyyyYYk', '.kYYYYk.', '..kkkk..'],
    { k: INK, y: '#f2c14e', Y: '#c9932b', w: '#fff3a8' }),
  // 강화 보호권: 금테 방패 + 빨간 십자
  protect: pixCanvas([
    '.kkkkkkkkk.',
    'kyyyyyyyyyk',
    'kyhhhrhSSyk',
    'kyhhrrrSSyk',
    'kyhhhrhSSyk',
    'kyhhhrhSSyk',
    '.kyhhhSSyk.',
    '.kyhhhSSyk.',
    '..kyhhSyk..',
    '...kyhSk...',
    '....kyk....',
    '.....k.....'
  ], { k: INK, y: '#f2c14e', h: '#d7dde6', S: '#9aa3b2', r: '#b3302a' }),
  // 행운 부적: 노란 종이 + 빨간 글씨
  luck: pixCanvas([
    'kkkkkkkkk',
    'klllllllk',
    'klRRRRRlk',
    'klllRlllk',
    'klRRRRRlk',
    'kllRlRllk',
    'klllRlllk',
    'klRRlRRlk',
    'klllRlllk',
    'kllRRRllk',
    'klllllllk',
    'kYYYYYYYk',
    'kkkkkkkkk'
  ], { k: INK, l: '#ffe27a', Y: '#c9932b', R: '#b3302a' }),
  // 고급 간식: 버찌 얹은 푸딩
  snack: pixCanvas([
    '.....kk.....',
    '....krrk....',
    '...kkrWkk...',
    '..kcccccck..',
    '.kcllllllck.',
    '.kllllllllk.',
    'kllLllllllYk',
    'klllllllllYk',
    'kllllllllYYk',
    'kkkkkkkkkkkk',
    '.kwwwwwwwwk.',
    '..kkkkkkkk..'
  ], { k: INK, r: '#e8574a', W: '#ffd8c8', c: '#8a5a3a', l: '#ffe27a', L: '#fff3a8', Y: '#c9932b', w: '#f9f4e6' }),
  heart: pixCanvas(['.kk.kk.', 'kwrkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'], { k: INK, r: '#e8574a', w: '#ffd8c8' }),
  cloud: pixCanvas([
    '...kkk.....',
    '.kkSSSkkk..',
    'kSSSSSSSSk.',
    'kSSSSSSSSSk',
    '.kkkkkkkkk.',
    '..h..h..h..',
    '.h..h..h...'
  ], { k: INK, S: '#8d96a6', h: '#d7dde6' }),
  // 머리줄의 작은 망치
  hammer: pixCanvas([
    'kkkkk.....',
    'khhhk.....',
    'kSSSkkkkkk',
    'kSSSkoooOk',
    'kSSSkkkkkk',
    'kkkkk.....'
  ], { k: INK, h: '#d7dde6', S: '#9aa3b2', o: '#c98a52', O: '#a0703f' })
};
// 환전 아이콘: 광석과 금화를 겹쳐 찍는다
ICON.trade = (() => {
  const c = document.createElement('canvas'); c.width = 14; c.height = 14;
  const x = c.getContext('2d');
  x.drawImage(ICON.ore, 0, 0); x.drawImage(ICON.coin, 6, 6);
  return c;
})();
// 도감 아이콘: 빨간 표지 + 금박 띠, 오른쪽·아래로 종이 결
ICON.book = pixCanvas([
  'kkkkkkkkkk..',
  'kRRRRRRRRkk.',
  'kRyyyyyyRkwk',
  'kRyRRRRyRkwk',
  'kRyyyyyyRkwk',
  'kRRRRRRRRkwk',
  'kRRRyyRRRkwk',
  'kRRyRRyRRkwk',
  'kRRRRRRRRkwk',
  'kkkkkkkkkkwk',
  '.kwwwwwwwwwk',
  '..kkkkkkkkkk'
], { k: INK, R: '#b3302a', y: '#f2c14e', w: '#f9f4e6' });

// 상점 아이콘: 금화 문양 찍힌 자루 + 빨간 끈
ICON.bag = pixCanvas([
  '....kkkkkk....',
  '....kLLLmk....',
  '.....kRRk.....',
  '....kLLLmk....',
  '...kLLLLLmk...',
  '..kLLkkkkLmk..',
  '.kLLkyWyykLmk.',
  '.kLLkyyyYkmmk.',
  '.kLLkyYYYkmmk.',
  '.kLLLkkkkLmmk.',
  '.kLLLLLLLmmmk.',
  '..kLLLLLmmmk..',
  '...kkkkkkkk...'
], { k: INK, L: '#d9b77a', m: '#a07a45', R: '#b3302a', y: '#f2c14e', W: '#fff3a8', Y: '#c9932b' });
// 강화 아이콘: 불똥 튀는 모루
ICON.anvil = pixCanvas([
  '....y..W..y...',
  '.....y.y.y....',
  '..............',
  '..kkkkkkkkkkkk',
  'kkhhhhhhhhhhhk',
  '.kSShhhhhhhhSk',
  '....kkSSSSSkk.',
  '......kSSSk...',
  '......kSSSk...',
  '.....kSSSSdk..',
  '...kkSSSSSddkk',
  '...kdddddddddk',
  '...kkkkkkkkkkk'
], { k: INK, h: '#d7dde6', S: '#9aa3b2', d: '#646b7a', y: '#f2c14e', W: '#fff3a8' });

// ── 정문 포탑 도트(18×22, 오른쪽을 겨눈 모습) ──────────────────────
const TUR_BASE = [
  'kkkk.kkkk.kkkk',
  'khsk.khsk.khsk',
  'kssskkssskkssk',
  'kSSSSSSSSSSSSk',
  'kshssSkshssSsk',
  'kssSkssssSksSk',
  'kSSSSSSSSSSSSk',
  'kshsSksshsSksk',
  'kssssSkssssSsk',
  'kSSSSSSSSSSSSk',
  'kddddddddddddk',
  '.kkkkkkkkkkkk.'
];
const TUR_HEAD = [
  '......kkkkkkk.kk',
  '.....kyyyyyyykyk',
  '..kkkbbbbbbbbkbk',
  '.kbbbBBBBBBBBkBk',
  '.kBBBkkkkkkkk.kk',
  '..kkkwwwwwwk....',
  '....kWWWWWWk....',
  '....kkkkkkkk....'
];
const TUR_FLAG = ['kk...', 'kfkk.', 'kfffk', 'kffk.', 'kk...', 'k....', 'k....', 'k....', 'k....'];
const TUR_PAL = { k: INK, h: '#d7dde6', s: '#9aa3b2', S: '#646b7a', d: '#4a505c', y: '#fff3a8', b: '#c9932b', B: '#8a5f1c', w: '#a0703f', W: '#6e4a28' };
const turretCache = new Map();
function turretSprite(lv, recoil) {
  const key = lv * 10 + (recoil ? 1 : 0);
  if (turretCache.has(key)) return turretCache.get(key);
  const base = TUR_BASE.map((r, j) => (lv >= 3 && (j === 3 || j === 9) ? r.replace(/S/g, 'b') : r));
  const c = document.createElement('canvas'); c.width = 18; c.height = 22;
  const x = c.getContext('2d');
  if (lv >= 2) x.drawImage(pixCanvas(TUR_FLAG, { k: INK, f: lv >= 3 ? '#f2c14e' : '#b3302a' }), 0, 0);
  x.drawImage(pixCanvas(base, TUR_PAL), 2, 10);
  x.drawImage(pixCanvas(TUR_HEAD, TUR_PAL), 1 - (recoil ? 1 : 0), 3);
  turretCache.set(key, c);
  return c;
}
ICON.turret = turretSprite(1, false);

// ── 저장 ─────────────────────────────────────────────────────────────
const gear = loadJSON(GEAR_KEY, {});
const inv = Object.assign({ protect: 0, luck: 0, snack: 0, turrets: [] }, loadJSON(INV_KEY, {}));
if (!Array.isArray(inv.turrets)) inv.turrets = [];
inv.turrets = inv.turrets.map((v) => clamp(v | 0, 1, TURRET_MAX_LV)).slice(0, MAX_TURRETS);
const saveGear = () => saveJSON(GEAR_KEY, gear);
const saveInv = () => saveJSON(INV_KEY, inv);
const gearOf = (id) => clamp((gear[id] | 0), 0, MAX_LV);

// 재화: GUILD.play가 있으면 그쪽(계수기도 같이 갱신), 없으면 localStorage 직접
function bank() {
  const p = G()?.play;
  if (p?.bank) { const b = p.bank; return { ore: b.ore | 0, coin: b.coin | 0 }; }
  return { ore: loadNum(ORE_KEY), coin: loadNum(COIN_KEY) };
}
function pay(ore = 0, coin = 0) {
  const p = G()?.play;
  if (p?.addOre && p?.addCoin) { if (ore) p.addOre(-ore); if (coin) p.addCoin(-coin); return; }
  try {
    localStorage.setItem(ORE_KEY, String(Math.max(0, loadNum(ORE_KEY) - ore)));
    localStorage.setItem(COIN_KEY, String(Math.max(0, loadNum(COIN_KEY) - coin)));
  } catch {}
}
const gain = (ore = 0, coin = 0) => pay(-ore, -coin);
// 부족한 양: { ore, coin } (0이면 충분)
function lack(price) {
  const b = bank();
  return { ore: Math.max(0, (price.ore || 0) - b.ore), coin: Math.max(0, (price.coin || 0) - b.coin) };
}
const affordable = (price) => { const l = lack(price); return !l.ore && !l.coin; };
const priceHTML = (price, l) => [
  price.ore ? `${pixImg(ICON.ore, 2)}<span class="${l?.ore ? 'no' : ''}">${price.ore}</span>` : '',
  price.coin ? `${pixImg(ICON.coin, 2)}<span class="${l?.coin ? 'no' : ''}">${price.coin}</span>` : ''
].join('');
const lackText = (l) => [l.ore ? `광석 ${l.ore}` : '', l.coin ? `금화 ${l.coin}` : ''].filter(Boolean).join(' · ') + ' 부족';

// ── 숫자 올라가기/내려가기 ────────────────────────────────────────────
const ticking = new Set();
function tickTo(el, v, fmt = (n) => String(n)) {
  if (!el) return;
  if (el._v === undefined || el._v === v) { el._v = v; el._fmt = fmt; el.textContent = fmt(v); return; }
  const from = el._shown ?? el._v;
  el._from = from; el._v = v; el._fmt = fmt; el._t0 = performance.now();
  el._dur = clamp(160 + Math.abs(v - from) * 45, 200, 700);
  el.classList.remove('shp-up', 'shp-down'); void el.offsetWidth;
  el.classList.add(v > from ? 'shp-up' : 'shp-down');
  clearTimeout(el._clr); el._clr = setTimeout(() => el.classList.remove('shp-up', 'shp-down'), el._dur + 380);
  ticking.add(el);
}
function stepTicks(now) {
  for (const el of ticking) {
    const k = clamp((now - el._t0) / el._dur, 0, 1);
    const n = Math.round(el._from + (el._v - el._from) * k);
    el._shown = n;
    el.textContent = el._fmt(n);
    if (k >= 1) { el._shown = undefined; ticking.delete(el); }
  }
}

// ── 패널 DOM ─────────────────────────────────────────────────────────
// 평소에는 화면 아래 네모 아이콘 줄만 보인다(상점·강화·도감 + 다른 모듈이 GUILD.ui.addIconButton으로 붙이는 것).
// 아이콘을 누르면 가운데 팝업이 뜬다. 팝업은 한 번에 하나: 상점 팝업(root) 또는 GUILD.ui.popup()으로 연 공용 팝업.
// ui.folded = 상점 팝업이 닫혀 있음
const ui = { tab: 'enh', folded: true, mobile: false, sel: null, lastFocus: undefined, useProtect: true, useLuck: true, stripKey: '' };
const TAB_NAME = { shop: '상점', enh: '강화', dex: '도감' };
const TAB_ICON = () => ({ shop: ICON.bag, enh: ICON.anvil, dex: ICON.book });
const root = document.createElement('section');
root.id = 'shopPanel';
root.className = 'plate shp pop';
root.hidden = true;
root.setAttribute('role', 'dialog');
root.setAttribute('aria-modal', 'true');
root.setAttribute('aria-label', '상점, 강화, 도감');
root.innerHTML = `
  <div class="shp-head">
    <span class="shp-title"></span>
    <div class="shp-tabs" role="tablist">
      <button type="button" data-tab="shop" role="tab">상점</button>
      <button type="button" data-tab="enh" role="tab">강화</button>
      <button type="button" data-tab="dex" role="tab">도감</button>
    </div>
    <div class="shp-bank">
      <span title="광석">${pixImg(ICON.ore, 2)}<b data-bank="ore">0</b></span>
      <span title="금화">${pixImg(ICON.coin, 2)}<b data-bank="coin">0</b></span>
    </div>
    <button type="button" class="shp-fold" aria-label="닫기">닫기</button>
  </div>
  <div class="shp-body">
    <div class="shp-view shp-enh" data-view="enh">
      <div class="shp-forge">
        <canvas width="64" height="42"></canvas>
        <span class="shp-say"></span>
        <div class="shp-stamp" hidden></div>
      </div>
      <div class="shp-strip" aria-label="강화할 길드원"></div>
      <div class="shp-lvl"></div>
      <div class="shp-rt"></div>
      <div class="shp-act">
        <div class="shp-cost"></div>
        <div class="shp-togs">
          <button type="button" class="shp-tog" data-tog="protect" title="실패해도 단계가 내려가지 않아요(+5 이상에서 실패할 때만 씁니다)">${pixImg(ICON.protect, 2)}<span></span></button>
          <button type="button" class="shp-tog" data-tog="luck" title="다음 강화 성공 확률 +10%">${pixImg(ICON.luck, 2)}<span></span></button>
        </div>
        <button type="button" class="shp-go">강화!</button>
      </div>
    </div>
    <div class="shp-view shp-shop" data-view="shop"></div>
    <div class="shp-view shp-dex" data-view="dex"></div>
  </div>`;
// 팝업 바탕(빈 곳을 누르면 닫힘). 상점 팝업과 공용 팝업이 모두 여기 들어간다
const modal = document.createElement('div');
modal.className = 'shp-modal';
modal.hidden = true;
modal.appendChild(root);
// 아이콘 줄(공용)
const dock = document.createElement('nav');
dock.className = 'shp-dock';
dock.setAttribute('aria-label', '길드 메뉴');

const $ = (s) => root.querySelector(s);
const forgeCv = $('.shp-forge canvas');
const forgeCtx = forgeCv.getContext('2d');
let mounted = false;
function mount() {
  if (mounted) return true;
  const stage = document.getElementById('stage');
  if (!stage) return false;
  stage.appendChild(dock);
  stage.appendChild(modal);
  mounted = true;
  ui.mobile = isMobile();
  root.classList.toggle('mob', ui.mobile);
  setTab(ui.tab);
  applyFold();
  renderAll();
  layout();
  return true;
}
const isMobile = () => matchMedia('(max-width: 760px)').matches;

// ── 공용 아이콘 버튼 ─────────────────────────────────────────────────
// icon: 캔버스(도트 그림) | 이미지 주소 | '<svg…>' 같은 HTML 문자열 | <img>/<canvas> 요소
function iconHTML(icon, box = 28) {
  if (!icon) return '';
  if (icon instanceof HTMLCanvasElement) {
    const s = Math.max(1, Math.floor(box / Math.max(icon.width, icon.height, 1)));
    if (Object.values(ICON).includes(icon)) return pixImg(icon, s);
    return `<img class="pix" src="${icon.toDataURL()}" width="${icon.width * s}" height="${icon.height * s}" alt="">`;
  }
  if (icon instanceof HTMLImageElement) icon = icon.src;
  if (typeof icon !== 'string') return '';
  if (icon.trim().startsWith('<')) return icon;
  return `<img class="pix ic-src" src="${esc(icon)}" alt="">`;
}
const iconBtns = new Map(); // id → { el, opts, h }
let dockSeq = 0, clickingId = null;
function setBtnBadge(el, v) {
  const bd = el.querySelector('.bd');
  let text = '', tone = 'red';
  if (v && typeof v === 'object') {
    text = v.text == null ? '' : String(v.text);
    tone = v.tone || (text ? 'red' : 'yellow');
    if (!text && !v.dot && !v.tone) { bd.hidden = true; return; }
  } else if (v === true) tone = 'yellow';
  else if (typeof v === 'number') { if (!(v > 0)) { bd.hidden = true; return; } text = v > 99 ? '99+' : String(Math.floor(v)); }
  else if (typeof v === 'string' && v) text = v;
  else { bd.hidden = true; return; }
  if (bd.textContent !== text) bd.textContent = text;
  const cls = `bd${text ? '' : ' dot'}${tone === 'yellow' ? ' y' : ''}`;
  if (bd.className !== cls) bd.className = cls;
  bd.hidden = false;
}
function addIconButton(opts = {}) {
  const { id, title = '', icon, badge, order } = opts;
  if (!id) throw new Error('GUILD.ui.addIconButton: id가 필요해요');
  removeIconButton(id);
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'shp-dk';
  el.dataset.ib = id;
  el.title = title; el.setAttribute('aria-label', title || id);
  el.innerHTML = `${iconHTML(icon)}<span class="bd" hidden></span>`;
  el.style.order = String(order ?? 100 + dockSeq++);
  const h = {
    id, el,
    setBadge: (v) => { setBtnBadge(el, v); return h; },
    setTitle: (t) => { if (el.title !== (t || '')) { el.title = t || ''; el.setAttribute('aria-label', t || id); } return h; },
    setIcon: (ic) => { const bd = el.querySelector('.bd'); el.innerHTML = iconHTML(ic); el.appendChild(bd); return h; },
    setActive: (on) => { el.classList.toggle('on', !!on); return h; },
    remove: () => removeIconButton(id)
  };
  iconBtns.set(id, { el, opts, h });
  dock.appendChild(el);
  if (badge !== undefined) setBtnBadge(el, badge);
  if (mounted) layout();
  return h;
}
function removeIconButton(id) {
  const rec = iconBtns.get(id);
  if (!rec) return false;
  rec.el.remove();
  iconBtns.delete(id);
  if (mounted) layout();
  return true;
}
dock.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ib]');
  const rec = b && iconBtns.get(b.dataset.ib);
  if (!rec) return;
  if (gen && gen.iconId === rec.h.id) { gen.close('toggle'); return; } // 같은 아이콘을 다시 누르면 닫힘
  clickingId = rec.h.id;
  try { rec.opts.onClick?.(e, rec.h); } catch (err) { console.error('아이콘 버튼 오류', rec.h.id, err); } finally { clickingId = null; }
});
// 상점·강화·도감도 같은 공용 버튼으로 붙인다(맨 앞)
for (const [t, order] of [['shop', 10], ['enh', 20], ['dex', 30]]) {
  addIconButton({ id: t, title: TAB_NAME[t], icon: TAB_ICON()[t], order,
    onClick: () => { if (!ui.folded && ui.tab === t) closePop(); else openPop(t); } });
}

// ── 공용 팝업 ────────────────────────────────────────────────────────
// content: HTML 문자열 | DOM 노드 | (body, handle) => void
let gen = null; // 지금 떠 있는 공용 팝업 핸들
function popup(opts = {}) {
  const { title = '', icon, content, onClose, width } = opts;
  if (!mount()) return null;
  if (gen) gen.close('replace');
  if (!ui.folded) { ui.folded = true; applyFold(); }
  const el = document.createElement('section');
  el.className = 'plate shp pop gpop';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="shp-head"><span class="shp-title"></span><button type="button" class="shp-fold" aria-label="닫기">닫기</button></div><div class="gp-body"></div>`;
  const body = el.querySelector('.gp-body');
  if (width) el.style.width = `min(${typeof width === 'number' ? width + 'px' : width}, 100%)`;
  const h = {
    el, body, open: true, iconId: opts.iconId ?? clickingId,
    setTitle(t, ic = icon) { el.querySelector('.shp-title').innerHTML = `${iconHTML(ic, 24)}${esc(t)}`; el.setAttribute('aria-label', String(t)); return h; },
    close(reason = 'close') {
      if (!h.open) return;
      h.open = false;
      el.remove();
      if (gen === h) gen = null;
      modal.hidden = ui.folded && !gen;
      renderMini();
      if (!gen && ui.folded) { const back = h.iconId && iconBtns.get(h.iconId)?.el; try { back?.focus({ preventScroll: true }); } catch {} }
      try { onClose?.(reason); } catch (err) { console.error('팝업 onClose 오류', err); }
    }
  };
  h.setTitle(title, icon);
  el.querySelector('.shp-fold').addEventListener('click', () => h.close('close'));
  if (typeof content === 'function') { try { content(body, h); } catch (err) { console.error('팝업 내용 오류', err); } }
  else if (content instanceof Node) body.appendChild(content);
  else if (content != null) body.innerHTML = String(content);
  modal.appendChild(el);
  gen = h;
  modal.hidden = false;
  renderMini();
  el.querySelector('.shp-fold').focus({ preventScroll: true });
  return h;
}

for (const el of [modal, dock]) {
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
}
modal.addEventListener('click', (e) => { if (e.target === modal) closePop(); });
root.addEventListener('click', (e) => {
  const tabB = e.target.closest('[data-tab]');
  if (tabB) { setTab(tabB.dataset.tab); return; }
  if (e.target.closest('.shp-fold')) { closePop(); return; }
  const dx = e.target.closest('[data-dx]');
  if (dx) { openDexSec(dx.dataset.dx); renderDex(true); const gr = $('.dx-grid'); if (gr) gr.scrollTop = 0; return; }
  const mem = e.target.closest('.shp-mem');
  if (mem) { select(mem.dataset.id, true); return; }
  const tog = e.target.closest('[data-tog]');
  if (tog) { const k = tog.dataset.tog; if (k === 'protect') ui.useProtect = !ui.useProtect; else ui.useLuck = !ui.useLuck; renderEnh(); return; }
  if (e.target.closest('.shp-go')) { attempt(); return; }
  const buy = e.target.closest('[data-buy]');
  if (buy && !buy.disabled) { doBuy(buy.dataset.buy, buy); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && (gen || !ui.folded)) { e.stopPropagation(); closePop(); } }, true);

let lastOpener = null;
function openPop(tab) {
  if (!mount()) return;
  if (gen) gen.close('replace');
  if (tab) setTab(tab);
  if (!ui.folded) return;
  lastOpener = document.activeElement;
  ui.folded = false;
  applyFold();
  root.scrollTop = 0;
  root.querySelector('.shp-fold')?.focus({ preventScroll: true });
}
function closePop() {
  if (gen) { gen.close('close'); return; }
  if (ui.folded) return;
  ui.folded = true;
  applyFold();
  const back = iconBtns.get(ui.tab)?.el || lastOpener;
  try { back?.focus({ preventScroll: true }); } catch {}
}

function setTab(t) {
  ui.tab = t === 'shop' || t === 'dex' ? t : 'enh';
  root.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === ui.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  root.querySelectorAll('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== ui.tab; });
  $('.shp-title').innerHTML = `${pixImg(TAB_ICON()[ui.tab], 2)}${TAB_NAME[ui.tab]}`;
  if (ui.tab === 'shop') renderShop();
  else if (ui.tab === 'dex') { dexNew = 0; openDexSec(ui.dxSec); renderDex(true); }
  else renderEnh();
  renderMini();
}
function applyFold() {
  root.hidden = ui.folded;
  modal.hidden = ui.folded && !gen;
  if (!ui.folded && ui.tab === 'dex') dexNew = 0;
  renderMini();
  layout();
}

// ── 위치: 아이콘 줄은 확대 버튼(왼쪽 아래) 오른쪽, 폰에서는 광석 계수기 오른쪽 ──
// 자리가 모자라면 그 위로 올리고 여러 줄로 감싼다.
function rectOf(sel) {
  const el = document.querySelector(sel);
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  return r.width || r.height ? r : null;
}
function layout() {
  if (!mounted) return;
  const vw = innerWidth, vh = innerHeight;
  const mob = isMobile();
  if (mob !== ui.mobile) { ui.mobile = mob; root.classList.toggle('mob', mob); }
  modal.classList.toggle('mob', mob);
  dock.classList.toggle('mob', mob);
  const hud = rectOf('.hud-bottom'), ph = rectOf('.play-hud'), panel = rectOf('#panel');
  const s = dock.style;
  s.maxWidth = 'none';
  const dw = dock.offsetWidth || 160, dh = dock.offsetHeight || 44;
  const rightLimit = panel && panel.left > vw / 2 ? panel.left - 10 : vw - 10;
  const base = mob ? ph : hud; // 옆에 붙을 기준
  let left, bottom;
  if (base && base.right + 8 + dw <= rightLimit) {
    left = base.right + (mob ? 8 : 12);
    bottom = vh - base.bottom - Math.max(0, (dh - base.height) / 2);
  } else {
    const tops = [hud?.top, ph?.top].filter((v) => v != null);
    left = mob ? (ph ? ph.left : 10) : (hud ? hud.left : 12);
    bottom = vh - (tops.length ? Math.min(...tops) : vh - 12) + 8;
  }
  s.maxWidth = Math.max(60, Math.floor(rightLimit - left)) + 'px';
  s.left = Math.round(left) + 'px'; s.bottom = Math.round(Math.max(4, bottom)) + 'px';
  if (toastBusy) placeToast();
}
addEventListener('resize', () => layout());

// ── 길드원 고르기 ────────────────────────────────────────────────────
const memberList = () => [...(G()?.members?.values() || [])].filter((m) => !m.leaving);
function selMember() {
  const ms = G()?.members;
  if (!ms) return null;
  if (ui.sel && ms.has(ui.sel)) return ms.get(ui.sel);
  const first = memberList()[0];
  ui.sel = first?.id || null;
  return first || null;
}
function select(id, fromStrip) {
  if (!id || forge.busy) return;
  ui.sel = id;
  if (fromStrip) { try { G().focusMember(id, false); } catch {} ui.lastFocus = id; }
  renderStrip(true); renderEnh(); renderMini();
}
const raceCls = (m) => (m.race === 'gemini' ? 'gemini' : m.race === 'codex' || m.race === 'gpt' ? 'codex' : 'claude');
const nameOf = (m) => { try { return G().charName(m.data); } catch { return m.id; } };

function renderStrip(force) {
  const list = memberList();
  const key = list.map((m) => `${m.id}:${shownLv(m.id)}`).join('|') + '#' + ui.sel + (forge.busy ? '#b' : '');
  if (!force && key === ui.stripKey) return;
  ui.stripKey = key;
  const g = G();
  $('.shp-strip').innerHTML = list.map((m) => {
    const lv = shownLv(m.id);
    return `<button type="button" class="shp-mem r-${raceCls(m)} ${m.id === ui.sel ? 'on' : ''}" data-id="${esc(m.id)}" title="${esc(nameOf(m))} +${lv}" ${forge.busy && m.id !== ui.sel ? 'disabled' : ''}>
      <span class="pt" style="${g.portraitStyle ? g.portraitStyle(m.key, 28) : ''}"></span>
      <span class="gl ${lv >= 7 ? 'hi' : ''}">+${lv}</span></button>`;
  }).join('') || '<span>길드원이 아직 없어요</span>';
}

// ── 강화 화면 ────────────────────────────────────────────────────────
// 대장간 연출 중에는 결과가 나오기 전 레벨을 보여 준다(저장은 이미 끝났다 → 새로고침으로 되돌릴 수 없음)
function shownLv(id) { return forge.busy && !forge.revealed && forge.res?.id === id ? forge.res.from : gearOf(id); }
function chanceOf(lv) {
  if (lv >= MAX_LV) return 0;
  const base = RATE[lv];
  const luckOn = ui.useLuck && inv.luck > 0 && base < 100;
  return { base, luck: luckOn ? Math.min(LUCK_BONUS, 100 - base) : 0, total: Math.min(100, base + (luckOn ? LUCK_BONUS : 0)) };
}
function renderEnh() {
  const m = selMember();
  const lvEl = $('.shp-lvl'), rt = $('.shp-rt'), cost = $('.shp-cost'), go = $('.shp-go');
  if (!m) { lvEl.innerHTML = '<span class="nm">길드원을 기다리는 중</span>'; rt.innerHTML = ''; cost.innerHTML = ''; go.disabled = true; return; }
  const lv = shownLv(m.id);
  const nm = esc(nameOf(m));
  if (lv >= MAX_LV) {
    lvEl.innerHTML = `<span class="nm m-${raceCls(m)}">${nm}</span><span class="big nx" data-k="lv">+${lv}</span><span class="maxed">최고 단계!</span>`;
  } else {
    const c = chanceOf(lv);
    lvEl.innerHTML = `<span class="nm m-${raceCls(m)}">${nm}</span><span class="big" data-k="lv">+${lv}</span><span class="arr">→</span><span class="big nx">+${lv + 1}</span>
      <span class="rate">성공 <span class="big">${c.total}%</span>${c.luck ? `<span class="bonus">부적 +${c.luck}</span>` : ''}</span>`;
  }
  rt.innerHTML = RATE.map((r, i) => `<i class="${i < lv ? 'done' : i === lv ? 'cur' : ''} ${i >= DROP_FROM ? 'risk' : ''}" title="+${i}→+${i + 1} 성공 ${r}% · 광석 ${COST[i][0]} 금화 ${COST[i][1]}${i >= DROP_FROM ? ' · 실패 시 -1' : ''}">+${i + 1}<b>${r}</b></i>`).join('')
    + `<span class="lg"><em>밑줄</em> 실패 시 -1<br>파괴는 없음</span>`;
  // 아이템 사용 칸
  const tp = $('[data-tog="protect"]'), tl = $('[data-tog="luck"]');
  tp.classList.toggle('on', ui.useProtect && inv.protect > 0); tp.disabled = inv.protect <= 0 || forge.busy;
  tl.classList.toggle('on', ui.useLuck && inv.luck > 0); tl.disabled = inv.luck <= 0 || forge.busy;
  tp.querySelector('span').textContent = `보호권 ${inv.protect}`;
  tl.querySelector('span').textContent = `부적 ${inv.luck}`;
  if (lv >= MAX_LV) { cost.innerHTML = '<span class="k">더 올릴 수 없어요</span>'; go.disabled = true; go.innerHTML = '최고 단계'; return; }
  const price = { ore: COST[lv][0], coin: COST[lv][1] };
  const l = lack(price);
  cost.innerHTML = `<span class="k">비용</span>${priceHTML(price, l)}`;
  if (forge.busy) { go.disabled = true; go.innerHTML = '두드리는 중…'; }
  else if (l.ore || l.coin) { go.disabled = true; go.innerHTML = `강화 불가<b>${lackText(l)}</b>`; }
  else { go.disabled = false; go.textContent = '강화!'; }
}
// 아이콘 줄: 툴팁·배지·눌린 상태(강화 = 지금 고른 길드원을 올릴 돈이 있으면 노란 점, 도감 = 새로 등록된 수)
function renderMini() {
  if (!iconBtns.size) return;
  const t = dexTotal();
  const m = selMember();
  let enhTip = '강화', enhDot = false;
  if (m) {
    const lv = shownLv(m.id);
    enhTip = lv >= MAX_LV ? `강화 · ${nameOf(m)} +${lv} 최고 단계` : `강화 · ${nameOf(m)} +${lv} → 다음 성공 ${chanceOf(lv).total}%`;
    enhDot = lv < MAX_LV && !forge.busy && affordable({ ore: COST[lv][0], coin: COST[lv][1] });
  }
  iconBtns.get('shop')?.h.setTitle('상점');
  iconBtns.get('enh')?.h.setTitle(enhTip).setBadge(enhDot);
  iconBtns.get('dex')?.h.setTitle(`도감 · 완성 ${pct(t)}% (${t.got}/${t.all})`).setBadge(dexNew);
  for (const [id, rec] of iconBtns) rec.el.classList.toggle('on', gen ? gen.iconId === id : !ui.folded && ui.tab === id);
}

// ── 상점 화면 ────────────────────────────────────────────────────────
function buyBtn(id, price, label, extra = '') {
  const l = lack(price);
  const ok = !l.ore && !l.coin;
  return `<button type="button" class="shp-buy" data-buy="${id}" ${ok && !extra ? '' : 'disabled'}>${label ? `<span>${label}</span>` : ''}${priceHTML(price)}${ok ? '' : `<span class="lack">${l.ore ? `-${l.ore}` : ''}${l.ore && l.coin ? '/' : ''}${l.coin ? `-${l.coin}` : ''}</span>`}${extra}</button>`;
}
function renderShop() {
  const tur = inv.turrets;
  const upIdx = tur.length ? tur.indexOf(Math.min(...tur)) : -1;
  const upLv = upIdx >= 0 ? tur[upIdx] : 0;
  const upPrice = upLv && upLv < TURRET_MAX_LV ? PRICE.turretUp[upLv] : null;
  const m = selMember();
  const who = m ? esc(nameOf(m)) : '';
  const lackSay = (p) => { const l = lack(p); return l.ore || l.coin ? lackText(l) : ''; };
  const card = (id, icon, s, name, own, desc, btns, oneLine) => `
    <div class="shp-card" data-card="${id}">
      <div class="top"><span class="ic">${pixImg(icon, s)}</span><span class="tt"><b>${name}</b><span class="own">${own}</span></span></div>
      <div class="ds ${oneLine ? 'one' : ''}">${desc}</div>
      <div class="bt">${btns}</div>
    </div>`;
  $('[data-view="shop"]').innerHTML = [
    card('protect', ICON.protect, 2, '강화 보호권', `보유 <b data-own="protect">${inv.protect}</b>`,
      '다음 실패 때 단계가 내려가지 않아요', buyBtn('protect', PRICE.protect, '구매')),
    card('luck', ICON.luck, 2, '행운 부적', `보유 <b data-own="luck">${inv.luck}</b>`,
      '다음 강화 성공 확률 +10%', buyBtn('luck', PRICE.luck, '구매')),
    card('snack', ICON.snack, 2, '고급 간식', `보유 <b data-own="snack">${inv.snack}</b>`,
      who ? `${who}에게 주기` : '길드원에게 주기',
      buyBtn('snack', PRICE.snack, '구매') + `<button type="button" class="shp-buy" data-buy="feed" ${inv.snack > 0 && m ? '' : 'disabled'}><span>${who ? who + '에게 ' : ''}주기</span></button>`, true),
    card('turret', ICON.turret, 1, '정문 포탑', `설치 <b data-own="turret">${tur.length}</b>/${MAX_TURRETS}`,
      tur.length ? `Lv ${tur.join(' · ')}` : '몬스터 자동 사격',
      (tur.length < MAX_TURRETS ? buyBtn('turret', PRICE.turret, '설치') : `<button type="button" class="shp-buy" disabled><span>설치 끝(${MAX_TURRETS}대)</span></button>`)
      + (upPrice ? buyBtn('turretUp', upPrice, `Lv${upLv + 1}`) : `<button type="button" class="shp-buy" disabled><span>${tur.length ? '모두 최고 Lv' : '먼저 설치'}</span></button>`), true),
    card('trade', ICON.trade, 2, '환전소', '광석 ↔ 금화', '',
      `<button type="button" class="shp-buy" data-buy="sell" ${affordable({ ore: PRICE.sell.ore }) ? '' : 'disabled'} title="${esc(lackSay({ ore: PRICE.sell.ore }))}">${pixImg(ICON.ore, 2)}${PRICE.sell.ore}<span class="v">→</span>${pixImg(ICON.coin, 2)}${PRICE.sell.gets}</button>`
      + `<button type="button" class="shp-buy" data-buy="buy" ${affordable({ coin: PRICE.buy.coin }) ? '' : 'disabled'} title="${esc(lackSay({ coin: PRICE.buy.coin }))}">${pixImg(ICON.coin, 2)}${PRICE.buy.coin}<span class="v">→</span>${pixImg(ICON.ore, 2)}${PRICE.buy.gets}</button>`, true)
  ].join('');
  layout();
}
function flashCard(id) { const c = root.querySelector(`[data-card="${id}"]`); if (c) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); } }
function doBuy(id, btn) {
  const own = (k, v) => { renderShop(); const el = root.querySelector(`[data-own="${k}"]`); if (el && v != null) { el._v = v.from; tickTo(el, v.to); } flashCard(k === 'turret' ? 'turret' : k); };
  if (id === 'protect' || id === 'luck' || id === 'snack') {
    const p = PRICE[id];
    if (!affordable(p)) return;
    pay(p.ore, p.coin);
    const from = inv[id];
    inv[id]++; saveInv();
    dexBuy(id);
    own(id, { from, to: inv[id] });
  } else if (id === 'feed') {
    const m = selMember();
    if (!m || inv.snack <= 0) return;
    inv.snack--; saveInv();
    feedPremium(m, btn);
    own('snack', { from: inv.snack + 1, to: inv.snack });
  } else if (id === 'turret') {
    if (inv.turrets.length >= MAX_TURRETS || !affordable(PRICE.turret)) return;
    pay(PRICE.turret.ore, PRICE.turret.coin);
    inv.turrets.push(1); saveInv();
    dexBuy('turret');
    syncTurrets(true);
    own('turret', { from: inv.turrets.length - 1, to: inv.turrets.length });
  } else if (id === 'turretUp') {
    const t = inv.turrets;
    if (!t.length) return;
    const i = t.indexOf(Math.min(...t));
    const p = PRICE.turretUp[t[i]];
    if (!p || !affordable(p)) return;
    pay(p.ore, p.coin);
    t[i]++; saveInv();
    syncTurrets(true, i);
    own('turret', null);
  } else if (id === 'sell') {
    if (!affordable({ ore: PRICE.sell.ore })) return;
    pay(PRICE.sell.ore, 0); gain(0, PRICE.sell.gets);
    renderShop(); flashCard('trade');
  } else if (id === 'buy') {
    if (!affordable({ coin: PRICE.buy.coin })) return;
    pay(0, PRICE.buy.coin); gain(PRICE.buy.gets, 0);
    renderShop(); flashCard('trade');
  }
  renderEnh();
}

// ── 고급 간식: interact.js가 있으면 그쪽 간식 연출, 없으면 하트만 ──────
const hearts = []; // 월드 좌표 하트 { m, ox, y0, t0, delay }
function feedPremium(m, btn) {
  const ia = G()?.interact;
  const now = performance.now();
  try {
    if (ia?.giveSnack) { ia.giveSnack(m, btn, { premium: true }); return; }
    if (ia?.premiumSnack) { ia.premiumSnack(m, btn); return; }
  } catch (err) { console.warn('간식 주기 실패', err); }
  for (let i = 0; i < 5; i++) hearts.push({ m, ox: (i - 2) * 9, t0: now, delay: i * 120 });
  react(m, 'cheer', pick(['고급 간식이다!', '이거 비싼 거지?', '최고의 간식!']), 1500);
}
function drawHearts(nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    const age = (nowMs - h.t0 - h.delay) / 1000;
    if (age < 0) continue;
    if (age > 1.5 || !g.members.has(h.m.id)) { hearts.splice(i, 1); continue; }
    const top = g.headTop(h.m);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1.5 - age) * 2.5);
    ctx.drawImage(ICON.heart, Math.round(h.m.x + h.ox + Math.sin(age * 6 + i) * 3 - 3.5 * u), Math.round(top - 6 * u - age * 26), 7 * u, 6 * u);
    ctx.restore();
  }
}

// ── 맵 위 반응: 환호·시무룩 + 말풍선 + 떠오르는 글자 ────────────────
const pops = [];   // { m, text, col, t0 }
const clouds = []; // { m, t0 }
const says = new Map(); // id → { text, until } : core가 다른 말풍선(작업 중·확인 필요)을 띄울 때 그 위에 한 칸 더
function react(m, anim, text, ms = 1500) {
  const now = performance.now();
  if (!m.held) { m.forceAnim = anim; m._shopAnim = anim; m._shopAnimUntil = now + ms; }
  if (text) { m.chatter = { text, until: now + 2500 }; says.set(m.id, { text, until: now + 2500 }); }
}
const coreBubble = (m, nowMs) => nowMs < (m.celebrateUntil || 0) || m.status === 'waiting' || m.status === 'error' || (m.status === 'working' && m.atSpot);
function clearReactions(nowMs) {
  for (const m of G().members.values()) {
    if (m._shopAnimUntil && nowMs > m._shopAnimUntil) {
      if (m.forceAnim === m._shopAnim && !m.held) delete m.forceAnim;
      delete m._shopAnim; delete m._shopAnimUntil;
    }
  }
}
function drawMapFx(nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i];
    const age = (nowMs - c.t0) / 1000;
    if (age > 2.2 || !g.members.has(c.m.id)) { clouds.splice(i, 1); continue; }
    const top = g.headTop(c.m);
    ctx.save();
    ctx.globalAlpha = Math.min(1, age * 4, (2.2 - age) * 3);
    const im = ICON.cloud;
    const drip = Math.floor(age * 6) % 2;
    // 머리 옆(말풍선과 겹치지 않게)에 작은 비구름
    const cx = Math.round(c.m.x + 9 * u), cy = Math.round(top + 1 * u + Math.sin(age * 4) * u);
    ctx.drawImage(im, 0, 0, im.width, 5, cx, cy, im.width * u, 5 * u);
    ctx.drawImage(im, 0, 5 + drip, im.width, 1, cx, cy + 5 * u, im.width * u, u);
    ctx.drawImage(im, 0, 5 + (1 - drip), im.width, 1, cx, cy + 7 * u, im.width * u, u);
    ctx.restore();
  }
  drawHearts(nowMs);
}
function drawPops(nowMs) {
  const g = G(), ctx = g.ctx, dpr = g.dpr;
  for (const [id, s] of says) {
    const m = g.members.get(id);
    if (!m || nowMs > s.until) { says.delete(id); continue; }
    if (!coreBubble(m, nowMs) || m.fade < 0.5) continue;
    const p = g.screenOf(m.x, g.headTop(m));
    g.drawBubble(p.x, p.y - Math.round(26 * dpr), s.text, 'chat');
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    const age = (nowMs - p.t0) / 1000;
    if (age > 1.8 || !g.members.has(p.m.id)) { pops.splice(i, 1); continue; }
    const s = g.screenOf(p.m.x, g.headTop(p.m));
    const y = Math.round(s.y - (coreBubble(p.m, nowMs) || says.has(p.m.id) ? 60 : 34) * dpr - Math.min(age, 0.4) * 40 * dpr);
    ctx.save();
    ctx.globalAlpha = age > 1.3 ? Math.max(0, 1 - (age - 1.3) * 2) : 1;
    ctx.font = `700 ${Math.round(24 * dpr)}px Galmuri11, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const x = Math.round(s.x);
    ctx.lineWidth = Math.max(2, Math.round(4 * dpr)); ctx.lineJoin = 'miter';
    ctx.strokeStyle = INK; ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.col; ctx.fillText(p.text, x, y);
    ctx.restore();
  }
}
function burstAt(m, ok) {
  const g = G(), u = g.CS;
  const top = g.headTop(m);
  if (ok) {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      g.spawn({ x: m.x + Math.cos(a) * 6, y: (top + m.y) / 2 + Math.sin(a) * 4, vx: Math.cos(a) * rnd(40, 80), vy: Math.sin(a) * rnd(30, 60) - 30, g: 90, life: 0.9, max: 0.9, c: pick(['#fff3a8', '#f2c14e', '#ffffff', '#ffe27a']), s: 2 });
    }
  } else {
    for (let i = 0; i < 6; i++) g.spawn({ x: m.x + rnd(-8, 8), y: top + 4 * u, vx: rnd(-6, 6), vy: rnd(-16, -8), g: 0, life: 1.2, max: 1.2, c: 'rgba(120,116,110,A)', s: 3, fadeIn: true });
  }
}

// ── 강화 시도 ────────────────────────────────────────────────────────
let forceNext = null; // 시험용: true/false로 다음 결과 고정
function attempt() {
  if (forge.busy) return;
  const m = selMember();
  if (!m) return;
  const lv = gearOf(m.id);
  if (lv >= MAX_LV) return;
  const price = { ore: COST[lv][0], coin: COST[lv][1] };
  if (!affordable(price)) { renderEnh(); return; }
  const c = chanceOf(lv);
  pay(price.ore, price.coin);
  let usedLuck = false, usedProtect = false;
  if (c.luck) { inv.luck--; usedLuck = true; }
  const ok = forceNext != null ? forceNext : Math.random() * 100 < c.total;
  forceNext = null;
  let to = lv;
  if (ok) to = lv + 1;
  else if (lv >= DROP_FROM) {
    if (ui.useProtect && inv.protect > 0) { inv.protect--; usedProtect = true; }
    else to = lv - 1;
  }
  gear[m.id] = to; saveGear(); saveInv();
  startForge({ id: m.id, m, ok, from: lv, to, usedLuck, usedProtect, chance: c.total });
  renderStrip(true); renderEnh(); renderMini();
  if (ui.tab === 'shop') renderShop();
}

// ── 대장간 연출(64×42 도트, 3배) ────────────────────────────────────
const FW = 64, FH = 42, FS = 3;
const fbuf = document.createElement('canvas'); fbuf.width = FW; fbuf.height = FH;
const fx = fbuf.getContext('2d');
forgeCv.width = FW * FS; forgeCv.height = FH * FS;
const ANVIL = pixCanvas([
  '...kkkkkkkkkkkkkkkkkkkkkkkk.',
  'kkkhhhhhhhhhhhhhhhhhhhhhhhhk',
  '.kssssssssssssssssssssssssSk',
  '..kkkkSsssssssssssssssSSSkk.',
  '......kkSsssssssssssSSkk....',
  '........kSssssssssSSk.......',
  '........kSssssssssSSk.......',
  '.......kSSssssssssSSSk......',
  '......kSSsssssssssssSSk.....',
  '.....kkkkkkkkkkkkkkkkkkk....',
  '....kSSSSSSSSSSSSSSSSSSSk...',
  '....kdddddddddddddddddddk...',
  '....kkkkkkkkkkkkkkkkkkkkk...'
], { k: '#0d0e11', h: '#c7ced9', s: '#8d96a6', S: '#5b6170', d: '#3a3d44' });
const HAMMER = [
  'kkkkkk..........',
  'khhhhk..........',
  'kSSSSkkkkkkkkkkk',
  'kSSSSkoooooooooO',
  'kSSSSkkkkkkkkkkk',
  'kddddk..........',
  'kkkkkk..........'
];
const HAM_PAL = { k: '#0d0e11', h: '#e4e8ee', S: '#9aa3b2', d: '#5b6170', o: '#c98a52', O: '#8a5a3a' };
const AX = 18, AY = 27;            // 모루 왼쪽 위
const PIV = { x: 45, y: 21 };      // 망치 손잡이 끝(회전 중심)
const HAM_PIVOT = { x: 15, y: 3 }; // 망치 그림 안의 회전 중심
const IMPACTS = [300, 680, 1060, 2150];
const KEYS = [[0, 0.35], [180, 1.25], [300, 0], [380, 0.06], [560, 1.25], [680, 0], [760, 0.06], [940, 1.25], [1060, 0], [1180, 0.1], [1560, 1.5], [2000, 1.55], [2150, 0], [2500, 0], [3100, 0.35]];
const REVEAL = 2150, DONE = 3500;
const forge = { slow: 1, busy: false, t0: 0, res: null, sparks: [], smoke: [], fired: 0, flashUntil: 0, shakeUntil: 0, sayText: '', revealed: false, stampTimer: 0 };

function startForge(res) {
  forge.busy = true; forge.t0 = performance.now(); forge.res = res; forge.fired = 0; forge.revealed = false; forge.stamped = false;
  forge.sparks.length = 0; forge.smoke.length = 0;
  const st = $('.shp-stamp');
  st.hidden = true; st.className = 'shp-stamp';
  forge.stampOut = 0;
  if (ui.folded || ui.tab !== 'enh') openPop('enh');
  say(res.usedLuck ? '부적의 기운이…' : '깡!');
}
function say(t) { if (forge.sayText !== t) { forge.sayText = t; $('.shp-say').textContent = t; } }
function hammerAngle(ms) {
  if (!forge.busy) return 0.35 + Math.sin(ms / 600) * 0.03;
  for (let i = 1; i < KEYS.length; i++) {
    const [t1, a1] = KEYS[i];
    if (ms <= t1) {
      const [t0, a0] = KEYS[i - 1];
      let k = (ms - t0) / (t1 - t0);
      k = a1 < a0 ? k * k * k : 1 - (1 - k) * (1 - k); // 내려칠 때는 점점 빠르게, 들 때는 점점 느리게
      let a = a0 + (a1 - a0) * k;
      if (ms > 1560 && ms < 2000) a += Math.sin(ms / 18) * 0.035; // 들고 떨기
      return a;
    }
  }
  return 0.35;
}
function onImpact(i, final) {
  const n = final ? 0 : 10;
  for (let j = 0; j < n; j++) forge.sparks.push({ x: rnd(28, 36), y: 24, vx: rnd(-30, 30), vy: rnd(-46, -16), life: rnd(0.3, 0.6), c: pick(['#ffffff', '#fff3a8', '#ffe27a', '#f2c14e']) });
  forge.flashUntil = performance.now() + 70;
  forge.shakeUntil = performance.now() + (final ? 260 : 90);
  if (!final) say(['깡!', '깡! 깡!', '깡! 깡! 깡!'][i] || '깡!');
}
function reveal() {
  const r = forge.res;
  forge.revealed = true;
  const now = performance.now();
  if (r.ok) {
    for (let j = 0; j < 60; j++) { const a = rnd(Math.PI * 1.08, Math.PI * 1.92); const v = rnd(30, 85); forge.sparks.push({ x: rnd(26, 38), y: 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.5, 1.1), c: pick(['#ffffff', '#fff3a8', '#ffe27a', '#f2c14e', '#c9932b']) }); }
    forge.ring = now;
    say(`+${r.to} 달성!`);
  } else {
    for (let j = 0; j < 7; j++) forge.smoke.push({ x: rnd(24, 40), y: rnd(20, 25), vx: rnd(-4, 4), vy: rnd(-9, -4), life: rnd(1, 1.6), max: 1.6, s: pick([2, 3]) });
    for (let j = 0; j < 3; j++) forge.sparks.push({ x: rnd(30, 34), y: 24, vx: rnd(-10, 10), vy: rnd(-14, -6), life: 0.3, c: '#9aa3b2' });
    say(r.to < r.from ? `+${r.from} → +${r.to} 하락…` : r.usedProtect ? '보호권이 막아 줬다' : '휴… 그대로');
  }
  // 맵 반응
  const m = G().members.get(r.id);
  if (m) {
    if (r.ok) {
      react(m, 'cheer', r.to >= 7 ? pick([`+${r.to}! 전설이 된다!`, `+${r.to}!! 믿기지 않아!`]) : pick([`+${r.to} 성공이다!`, '번쩍번쩍!', '강해졌어!', '이 맛에 강화하지!']), 1500);
      pops.push({ m, text: `+${r.to}`, col: '#ffe27a', t0: now });
    } else {
      const line = r.to < r.from ? pick([`+${r.to}로 떨어졌어…`, '으앙… 내 장비…', '다음엔 꼭…']) : r.usedProtect ? pick(['보호권 덕분에 살았다', '휴, 보호권 최고']) : pick(['아깝다…', '다음엔 꼭…', '흑…']);
      react(m, 'sleep', line, 1500);
      clouds.push({ m, t0: now });
      if (r.to < r.from) pops.push({ m, text: `+${r.to}`, col: '#e8574a', t0: now });
    }
    burstAt(m, r.ok);
  }
  // 숫자 갱신(레벨 글자가 오르거나 내려간다)
  renderStrip(true); renderMini(); renderEnh();
  const lvEl = root.querySelector('[data-k="lv"]');
  if (lvEl) { lvEl._v = r.from; tickTo(lvEl, r.to, (n) => `+${n}`); }
}
// 도장: 불꽃이 먼저 튀고 한 박자 뒤에 쾅
function showStamp() {
  const r = forge.res;
  forge.stamped = true;
  const st = $('.shp-stamp');
  const sub = r.ok || r.to < r.from ? `+${r.from} → +${r.to}` : r.usedProtect ? '보호권 사용 · 유지' : `+${r.from} 유지`;
  st.innerHTML = `${r.ok ? '성공!' : '실패…'}<small>${sub}</small>`;
  st.className = `shp-stamp ${r.ok ? '' : 'fail'} in`;
  st.hidden = false;
  root.classList.remove('shp-hit'); void root.offsetWidth; root.classList.add('shp-hit');
  forge.stampOut = performance.now() + 2300; // update()가 시간이 되면 지운다(느린 재생이면 같이 늦춰진다)
}
function finishForge() {
  forge.busy = false;
  say('');
  renderStrip(true); renderEnh(); renderMini();
  if (ui.tab === 'shop') renderShop();
}

function bladeColors(lv, heat, now) {
  if (forge.busy && forge.revealed && !forge.res.ok) return ['#6b6157', '#4a4540', '#34363d'];
  if (heat > 0) {
    const f = 0.5 + Math.sin(now / 90) * 0.5 * Math.min(1, heat);
    return f > 0.5 ? ['#fff3a8', '#ffb35a', '#e8742a'] : ['#ffe27a', '#e8742a', '#b3302a'];
  }
  if (lv >= 9) return ['#ffffff', '#ffe27a', '#c9932b'];
  if (lv >= 6) return ['#fff3a8', '#f2c14e', '#8a5f1c'];
  if (lv >= 3) return ['#ffffff', '#d7dde6', '#8d96a6'];
  return ['#d7dde6', '#9aa3b2', '#646b7a'];
}
function fpx(x, y, c) { fx.fillStyle = c; fx.fillRect(Math.round(x), Math.round(y), 1, 1); }
function frect(x, y, w, h, c) { fx.fillStyle = c; fx.fillRect(x, y, w, h); }
function drawForge(nowMs, dt) {
  // 시험용 느린 재생(GUILD.shop._slow(k)): 연출 시계와 불꽃을 k배 속도로
  if (forge.busy && forge.slow !== 1) { const lag = (dt * 1000) * (1 - forge.slow); forge.t0 += lag; if (forge.stampOut) forge.stampOut += lag; if (forge.ring) forge.ring += lag; dt *= forge.slow; }
  const ms = forge.busy ? nowMs - forge.t0 : nowMs;
  // 사건(망치가 닿는 순간 · 결과)
  if (forge.busy) {
    while (forge.fired < IMPACTS.length && ms >= IMPACTS[forge.fired]) { const i = forge.fired++; onImpact(i, i === IMPACTS.length - 1); }
    if (ms > 1180 && ms < REVEAL) say(ms < 1600 ? '두근…' : '두근… 두근…');
    if (!forge.revealed && ms >= REVEAL) reveal();
    if (forge.revealed && !forge.stamped && ms >= REVEAL + 200) showStamp();
    if (ms >= DONE) finishForge();
  }
  const m = selMember();
  const lv = m ? shownLv(m.id) : 0;
  const suspense = forge.busy && ms > 1180 && ms < REVEAL;
  // 배경: 어두운 벽돌 + 화로
  frect(0, 0, FW, FH, '#1b1a20');
  fx.fillStyle = '#23222a';
  for (let y = 3; y < 36; y += 5) { fx.fillRect(0, y, FW, 1); for (let x = (y / 5) % 2 ? 4 : 9; x < FW; x += 10) fx.fillRect(x, y - 4, 1, 4); }
  // 화로(왼쪽 뒤)
  frect(1, 9, 15, 27, '#0d0e11'); frect(2, 10, 13, 25, '#4a505c'); frect(2, 10, 13, 2, '#646b7a');
  frect(4, 17, 9, 15, '#120c0a');
  const fl = Math.floor(nowMs / 110);
  for (let i = 0; i < 9; i++) {
    const h = 3 + ((fl * 7 + i * 13) % 5) + (suspense ? 2 : 0);
    for (let j = 0; j < h; j++) fpx(4 + i, 31 - j, j > h - 2 ? '#fff3a8' : j > h - 4 ? '#ffb35a' : '#e8742a');
  }
  // 바닥 + 화로 불빛
  frect(0, 39, FW, 3, '#2a2420'); frect(0, 39, FW, 1, '#3a3028');
  // 화로 불빛: 바닥에 성기게 찍은 도트(깜빡임)
  const fl2 = Math.floor(nowMs / 160) % 2;
  for (let y = 39; y < 42; y++) for (let x = 1; x < 24 - (y - 39) * 3; x++) if ((x + y + fl2) % 2 === 0 && x < 18 + ((x * 7) % 5)) fpx(x, y, y === 39 ? '#6e4a28' : '#4a3426');
  // 긴장: 가장자리를 더 어둡게
  if (suspense) { fx.globalAlpha = 0.35; frect(0, 0, FW, 6, '#000'); frect(0, 0, 4, FH, '#000'); frect(FW - 4, 0, 4, FH, '#000'); fx.globalAlpha = 1; }
  // 흔들림(도트 단위)
  const shake = nowMs < forge.shakeUntil ? (Math.floor(nowMs / 40) % 2 ? 1 : -1) : suspense && ms > 1700 ? (Math.floor(nowMs / 60) % 2) : 0;
  fx.save(); fx.translate(shake, 0);
  fx.drawImage(ANVIL, AX, AY);
  // 칼(모루 위에 눕힌 칼날)
  const heat = forge.busy && !forge.revealed ? 1 : forge.busy && forge.res.ok ? Math.max(0, 1 - (ms - REVEAL) / 900) : 0;
  const flash = nowMs < forge.flashUntil;
  const [c0, c1, c2] = flash ? ['#ffffff', '#ffffff', '#fff3a8'] : bladeColors(lv, heat, nowMs);
  frect(23, 25, 14, 1, c0); frect(22, 26, 15, 1, c1); fpx(21, 26, c2); frect(23, 26, 13, 1, c1); frect(24, 26, 12, 1, c2 === '#34363d' ? c2 : c1);
  fpx(22, 25, c2);
  frect(37, 23, 2, 5, '#5a3a26'); frect(37, 23, 1, 5, '#8a5a3a');   // 코등이
  frect(39, 25, 5, 2, '#5a3a26'); frect(39, 25, 5, 1, '#a0703f');   // 손잡이
  frect(44, 24, 2, 3, '#c9932b');                                     // 끝장식
  if (forge.busy && forge.revealed && !forge.res.ok && forge.res.to < forge.res.from) { fpx(28, 25, '#0d0e11'); fpx(29, 26, '#0d0e11'); fpx(30, 25, '#0d0e11'); } // 금 간 자국
  // 성공 후 반짝임이 칼날을 훑고 지나간다
  if (forge.busy && forge.revealed && forge.res.ok) {
    const sx = 21 + Math.floor(((ms - REVEAL) / 30) % 40);
    if (sx < 38) { fpx(sx, 25, '#ffffff'); fpx(sx + 1, 26, '#ffffff'); }
  }
  // 레벨 표시가 높으면 평소에도 가끔 반짝
  if (!forge.busy && lv >= 6 && Math.floor(nowMs / 140) % 14 === 0) { fpx(30, 24, '#ffffff'); fpx(29, 23, '#fff3a8'); fpx(31, 23, '#fff3a8'); }
  // 망치(도트를 회전 샘플링 → 어느 각도든 깨끗한 도트)
  drawHammer(hammerAngle(ms));
  fx.restore();
  // 성공 고리
  if (forge.ring && nowMs - forge.ring < 600) {
    const r = 2 + (nowMs - forge.ring) / 600 * 22;
    fx.globalAlpha = 1 - (nowMs - forge.ring) / 600;
    for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; fpx(31 + Math.cos(t) * r, 25 + Math.sin(t) * r * 0.6, '#fff3a8'); }
    fx.globalAlpha = 1;
  }
  // 불꽃·연기
  const d = Math.min(0.05, dt);
  for (let i = forge.sparks.length - 1; i >= 0; i--) {
    const s = forge.sparks[i];
    s.life -= d; if (s.life <= 0) { forge.sparks.splice(i, 1); continue; }
    s.vy += 90 * d; s.x += s.vx * d; s.y += s.vy * d;
    if (s.y > 38) { s.y = 38; s.vy *= -0.3; s.vx *= 0.6; }
    fpx(s.x, s.y, s.c);
  }
  for (let i = forge.smoke.length - 1; i >= 0; i--) {
    const s = forge.smoke[i];
    s.life -= d; if (s.life <= 0) { forge.smoke.splice(i, 1); continue; }
    s.x += s.vx * d; s.y += s.vy * d;
    fx.globalAlpha = Math.min(0.8, s.life / s.max);
    const z = s.s + (s.life < s.max * 0.5 ? 1 : 0);
    frect(Math.round(s.x), Math.round(s.y), z, z, '#6b6157');
    fx.globalAlpha = 1;
  }
  if (flash) { fx.globalAlpha = 0.18; frect(0, 0, FW, FH, '#fff3a8'); fx.globalAlpha = 1; }
  // 3배로 키워서 화면에
  forgeCtx.imageSmoothingEnabled = false;
  forgeCtx.drawImage(fbuf, 0, 0, FW * FS, FH * FS);
}
const hamCv = pixCanvas(HAMMER, HAM_PAL);
const hamData = hamCv.getContext('2d').getImageData(0, 0, hamCv.width, hamCv.height).data;
function drawHammer(theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const R = 17;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const lx = Math.round(c * x + s * y + HAM_PIVOT.x);
    const ly = Math.round(-s * x + c * y + HAM_PIVOT.y);
    if (lx < 0 || ly < 0 || lx >= hamCv.width || ly >= hamCv.height) continue;
    const o = (ly * hamCv.width + lx) * 4;
    if (hamData[o + 3] < 128) continue;
    fx.fillStyle = `rgb(${hamData[o]},${hamData[o + 1]},${hamData[o + 2]})`;
    fx.fillRect(PIV.x + x, PIV.y + y, 1, 1);
  }
}

// ── 정문 포탑 ────────────────────────────────────────────────────────
const turrets = [];   // 액터 { gx, gy, x, y, lv, face, nextShot, recoilUntil, flashUntil, draw }
const shots = [];     // { tur, mon, x0, y0, t0, dur, dmg }
let turretSpots = null;
const ptOf = (p) => (Array.isArray(p) ? [p[0], p[1]] : p && (p.tx ?? p.x) != null ? [p.tx ?? p.x, p.ty ?? p.y] : null);
function findTurretSpots() {
  const W = G()?.WORLD;
  if (!W) return [];
  // 정문 안쪽 칸(gateDoor) → 없으면 길드원이 들어오는 칸(spawn)
  let anchor = null, out = null;
  const a = ptOf(W.gateDoor?.from), b = ptOf(W.gateDoor?.to);
  if (a && b) {
    const yardAt = (p) => W.roomOf?.(p[0] + 0.5, p[1] + 0.5)?.id === 'yard';
    if (yardAt(a) && !yardAt(b)) { anchor = b; out = a; } else { anchor = a; out = b; }
    if (yardAt(anchor)) [anchor, out] = [out, anchor];
  } else if (W.spawn) {
    anchor = [W.spawn.tx, W.spawn.ty];
    out = W.spawn.exit ? [W.spawn.exit[0] - 0.5, W.spawn.exit[1] - 0.5] : [anchor[0] + 1, anchor[1]];
  }
  if (!anchor) return [];
  const room = W.roomOf?.(anchor[0] + 0.5, anchor[1] + 0.5)?.id || 'gate';
  let tiles = W.roomTiles?.(room) || [];
  if (tiles.length < 4 && W.roomTiles) tiles = W.roomTiles('gate') || tiles;
  const spotSet = new Set((W.spots || []).map((s) => `${s.tx},${s.ty}`));
  const ld = [out[0] - anchor[0], out[1] - anchor[1]];
  const ll = Math.hypot(ld[0], ld[1]) || 1;
  const cand = tiles.filter(([x, y]) => !spotSet.has(`${x},${y}`) && !(x === anchor[0] && y === anchor[1]) && (!W.walkable || W.walkable(x, y)))
    .map(([x, y]) => {
      const dx = x - anchor[0], dy = y - anchor[1];
      const along = (dx * ld[0] + dy * ld[1]) / ll;          // 문 바깥쪽(+) / 안쪽(-)
      const side = (ld[0] * dy - ld[1] * dx) / ll;             // 통로 왼쪽/오른쪽
      return { x, y, d: Math.hypot(dx, dy), side, along };
    })
    .filter((c) => Math.abs(c.side) >= 0.9 && c.d >= 1.3);    // 드나드는 통로는 비워 둔다
  cand.sort((p, q) => p.d - q.d);
  const picked = [];
  const sides = [1, -1, 1];
  for (const sd of sides) {
    const c = cand.find((c) => Math.sign(c.side) === sd && picked.every((p) => Math.hypot(p.x - c.x, p.y - c.y) >= 2)) || cand.find((c) => picked.every((p) => Math.hypot(p.x - c.x, p.y - c.y) >= 2));
    if (c) picked.push(c);
  }
  return picked.map((c) => ({ tx: c.x, ty: c.y }));
}
function syncTurrets(announce, upgradedIdx) {
  const g = G();
  if (!g?.WORLD) return;
  if (!turretSpots || !turretSpots.length) turretSpots = findTurretSpots();
  while (turrets.length > inv.turrets.length) g.ACTORS.delete(turrets.pop());
  inv.turrets.forEach((lv, i) => {
    const sp = turretSpots[i];
    if (!sp) return;
    let t = turrets[i];
    if (!t) {
      const [x, y] = g.WORLD.toScreen(sp.tx + 0.5, sp.ty + 0.5);
      t = { gx: sp.tx + 0.5, gy: sp.ty + 0.5, x, y, lv, face: sp.tx < (g.WORLD.gw / 2) ? 1 : -1, nextShot: 0, recoilUntil: 0, flashUntil: 0, builtAt: performance.now(), draw(tt, nowMs) { drawTurret(this, nowMs); } };
      turrets[i] = t;
      g.ACTORS.add(t);
      if (announce) dust(t);
    }
    if (t.lv !== lv) { t.lv = lv; if (announce && upgradedIdx === i) { t.builtAt = performance.now(); dust(t, true); } }
  });
}
function dust(t, gold) {
  const g = G();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.spawn({ x: t.x + Math.cos(a) * 8, y: t.y + Math.sin(a) * 4, vx: Math.cos(a) * rnd(18, 34), vy: Math.sin(a) * rnd(8, 14) - 8, g: -4, life: 0.8, max: 0.8, c: gold ? '#ffe27a' : 'rgba(220,207,177,A)', s: gold ? 2 : 3 });
  }
}
function drawTurret(t, nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  const age = (nowMs - t.builtAt) / 1000;
  const drop = age < 0.25 ? Math.round((1 - age / 0.25) * 18) : 0; // 설치할 때 쿵 하고 내려앉는다
  const spr = turretSprite(t.lv, nowMs < t.recoilUntil);
  const X = Math.round(t.x), Y = Math.round(t.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(20,10,8,.3)';
  ctx.fillRect(X - 7 * u, Y - u, 14 * u, 2 * u);
  ctx.translate(X, Y - drop);
  if (t.face < 0) ctx.scale(-1, 1);
  ctx.drawImage(spr, -9 * u, -21 * u, 18 * u, 22 * u);
  if (nowMs < t.flashUntil) {
    ctx.fillStyle = '#fff3a8'; ctx.fillRect(17 * u - 9 * u, -17 * u, 3 * u, 3 * u);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(18 * u - 9 * u, -16 * u, u, u);
  }
  ctx.restore();
}
const muzzleOf = (t) => { const u = G().CS; return { x: t.x + t.face * 8 * u, y: t.y - 16 * u }; };
function liveMonsters() {
  const p = G()?.play;
  if (!p) return [];
  let list;
  try { list = typeof p.monsters === 'function' ? p.monsters() : p.monsters; } catch { list = null; }
  return Array.isArray(list) ? list : [];
}
const TUR_RANGE = [0, 5.5, 6.5, 7.5], TUR_CD = [0, 1500, 1150, 850], TUR_DMG = [0, 0.5, 0.75, 1];
function hostile(mon) {
  if (!mon || mon.hp <= 0 || (mon.fade ?? 1) < 0.9) return false;
  if (mon.state === 'dead' || mon.state === 'leaving' || mon.state === 'retreat') return false;
  if (mon.roam && mon.state !== 'chase' && mon.state !== 'attack') return false; // 마당을 어슬렁거리기만 하는 녀석은 두고 본다
  return true;
}
function updateTurrets(dt, nowMs) {
  if (!turrets.length) return;
  const p = G()?.play;
  const canShoot = typeof p?.damage === 'function';
  const mons = liveMonsters().filter(hostile);
  for (const t of turrets) {
    let best = null, bd = Infinity;
    for (const mon of mons) {
      const d = Math.hypot(mon.gx - t.gx, mon.gy - t.gy);
      if (d <= TUR_RANGE[t.lv] && d < bd) { bd = d; best = mon; }
    }
    if (!best) continue;
    t.face = best.x >= t.x ? 1 : -1;
    if (!canShoot || nowMs < t.nextShot || nowMs - t.builtAt < 400) continue;
    t.nextShot = nowMs + TUR_CD[t.lv];
    t.recoilUntil = nowMs + 120; t.flashUntil = nowMs + 70;
    const mz = muzzleOf(t);
    shots.push({ t, mon: best, x0: mz.x, y0: mz.y, t0: nowMs, dur: 240 + bd * 45, dmg: TUR_DMG[t.lv] });
    const g = G();
    for (let i = 0; i < 4; i++) g.spawn({ x: mz.x, y: mz.y, vx: t.face * rnd(20, 50), vy: rnd(-20, 5), g: 0, life: 0.25, max: 0.25, c: 'rgba(230,224,210,A)', s: 2 });
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if ((nowMs - s.t0) >= s.dur) {
      shots.splice(i, 1);
      if (s.mon.hp > 0 && s.mon.state !== 'dead' && liveMonsters().includes(s.mon)) {
        try { p.damage(s.mon, s.dmg); } catch (err) { console.warn('포탑 피해 실패', err); }
        const tg = shotTarget(s), g = G();
        for (let j = 0; j < 6; j++) g.spawn({ x: tg.x, y: tg.y, vx: rnd(-60, 60), vy: rnd(-70, -10), g: 160, life: 0.3, max: 0.3, c: j % 2 ? 'rgba(255,243,168,A)' : 'rgba(230,224,210,A)', s: 2 });
      }
    }
  }
}
function shotTarget(s) { const u = G().CS; return { x: s.mon.x, y: s.mon.y - 8 * u }; }
function drawShots(nowMs) {
  const g = G(), ctx = g.ctx, u = g.CS;
  for (const s of shots) {
    const k = clamp((nowMs - s.t0) / s.dur, 0, 1);
    const tg = shotTarget(s);
    const at = (kk) => { kk = Math.max(0, kk); return [s.x0 + (tg.x - s.x0) * kk, s.y0 + (tg.y - s.y0) * kk - Math.sin(Math.PI * kk) * 14]; };
    // 연기 꼬리: 지나온 자리에 옅은 점 세 개
    [[0.24, 'rgba(230,224,210,.35)'], [0.16, 'rgba(240,234,220,.55)'], [0.08, 'rgba(255,243,168,.8)']].forEach(([back, c]) => {
      if (k - back <= 0) return;
      const [tx, ty] = at(k - back);
      ctx.fillStyle = c; ctx.fillRect(Math.round(tx) - u, Math.round(ty) - u, 2 * u, 2 * u);
    });
    // 포탄: 잉크 테두리 3x3 + 밝은 몸통 + 흰 하이라이트
    const [x, y] = at(k), bx = Math.round(x) - Math.round(1.5 * u), by = Math.round(y) - Math.round(1.5 * u);
    ctx.fillStyle = INK; ctx.fillRect(bx - u, by - u, 5 * u, 5 * u);
    ctx.fillStyle = '#c9d0da'; ctx.fillRect(bx, by, 3 * u, 3 * u);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, u, u);
  }
}

// ── 지갑·보유 수 갱신(다른 플러그인이 재화를 바꿔도 따라간다) ──────────
let lastBank = '';
function renderBank(force) {
  const b = bank();
  const key = `${b.ore}/${b.coin}`;
  if (!force && key === lastBank) return false;
  lastBank = key;
  tickTo(root.querySelector('[data-bank="ore"]'), b.ore);
  tickTo(root.querySelector('[data-bank="coin"]'), b.coin);
  return true;
}
function renderAll() {
  renderBank(true); renderStrip(true); renderEnh(); renderMini();
  if (ui.tab === 'shop') renderShop();
  if (ui.tab === 'dex') renderDex(true);
}

// ── 도감 ─────────────────────────────────────────────────────────────
// 몬스터·펫·아이템·길드원을 한 번 보면 등록된다. 저장: localStorage 'guild.dex'
// { mon: {kind: {seen, kills}}, pet: {id: {seen, taps, name, kind}}, item: {id: {seen, n}}, mem: {id: {name, race, key, tribe, seen, maxLv}} }
// 목록은 하드코딩하지 않는다: monsters.json·pets.json·items2.json과 GUILD(RACE, pets.list, tribeOf)에서 그때그때 읽는다.
const DEX_KEY = 'guild.dex';
const dex = (() => {
  const v = loadJSON(DEX_KEY, {});
  for (const k of ['mon', 'pet', 'item', 'mem']) if (!v[k] || typeof v[k] !== 'object') v[k] = {};
  return v;
})();
let dexDirty = false, dexSavedAt = 0, dexVer = 0, dexSilentUntil = Infinity, dexNew = 0;
const markDex = () => { dexDirty = true; dexVer++; };
const fmtDay = (ts) => { const d = new Date(ts); return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const txt = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' ? String(v.name || v.label || '') : v == null ? '' : String(v));

const DEX_SEC = [
  { id: 'mon', name: '몬스터' }, { id: 'pet', name: '펫' }, { id: 'item', name: '아이템' }, { id: 'mem', name: '길드원' }, { id: 'guest', name: '손님' }
];
// JSON에 desc가 아직 없을 때만 쓰는 손글씨 소개
const MON_FL = {
  slime: { name: '동굴 슬라임', fl: '말랑말랑. 밟으면 신발 한 짝이 사라진다는 소문.', hint: '동굴 쪽에서 철퍽철퍽 소리가 난다…' },
  bat: { name: '광산 박쥐', fl: '거꾸로 매달려 의뢰 게시판을 몰래 읽는다.', hint: '천장에서 날갯짓 소리가 난다…' },
  golem: { name: '광석 골렘', fl: '온몸이 광석. 쓰러지면 광석을 흘리고 간다.', hint: '땅이 쿵, 쿵 울린다…' }
};
const PET_FL = {
  kong: '로비 담당. 꼬리로 먼저 인사한다.', dubu: '콩이의 단짝. 간식 냄새를 제일 먼저 맡는다.', sikppang: '짧은 다리로 사무실을 순찰한다.',
  nabi: '서재 책 더미 위가 제일 따뜻한 자리.', kkami: '늘 정장 차림. 회의는 빠지지 않는다.', cookie: '볼 주머니에 해바라기씨를 비축 중.',
  robo: '먼지와 전쟁 중. 가끔 고양이를 태워 준다.'
};
// pets.js가 아직 안 떴을 때 잠깐 보여 줄 명단(뜨면 GUILD.pets.list로 바뀐다)
const PET_BOOT = [['kong', '콩이', 'shiba'], ['sikppang', '식빵', 'corgi'], ['nabi', '나비', 'tabby'], ['kkami', '까미', 'tux'], ['cookie', '쿠키', 'hamster'], ['robo', '로보', 'robovac'], ['dubu', '두부', 'shiba']];
const PET_ITEM_NAME = { bone: '뼈다귀', ball: '공', fish: '생선', seed: '해바라기씨', coin: '동전', gift: '선물', star: '별' };
const PET_ITEM_FL = {
  bone: '강아지들의 보물 1호.', ball: '던지면 두 마리가 동시에 뛴다.', fish: '고양이 앞에 두면 3초 만에 사라진다.', seed: '쿠키 전용 비상식량.',
  coin: '바닥에서 반짝이던 작은 동전.', gift: '열면 꽃가루가 펑 하고 터진다.', star: '어디서 떨어졌는지 아무도 모른다.'
};
const SHOP_ITEMS = [
  { id: 's:protect', name: '강화 보호권', fl: '대장장이 서명이 든 든든한 종이.', src: 'shop', k: 'protect' },
  { id: 's:luck', name: '행운 부적', fl: '붉은 글씨로 대성공이라 적혀 있다.', src: 'shop', k: 'luck' },
  { id: 's:snack', name: '고급 간식', fl: '길드원이 줄을 서는 푸딩.', src: 'shop', k: 'snack' },
  { id: 's:turret', name: '정문 포탑', fl: '현관을 지키는 작은 청동 대포.', src: 'shop', k: 'turret' },
  { id: 'r:ore', name: '광석', fl: '광산에서 캐 온 반짝이는 돌.', src: 'res', k: 'ore' },
  { id: 'r:coin', name: '금화', fl: '의뢰 보수이자 강화의 연료.', src: 'res', k: 'coin' }
];
const RACE_FALLBACK = {
  claude: { name: '여우족', classes: [['architect', '설계사'], ['knight', '기사'], ['scholar', '학자']] },
  gemini: { name: '별빛 엘프', classes: [['mage', '마법사'], ['ranger', '레인저'], ['alchemist', '연금술사']] },
  codex: { name: '에메랄드 기계족', classes: [['guardian', '수호자'], ['gunner', '총잡이'], ['mechanic', '정비공']] }
};
const CLASS_FL = {
  architect: '설계도 없이는 한 줄도 쓰지 않는다.', knight: '버그 앞에서 물러서지 않는다.', scholar: '문서를 끝까지 읽는 희귀종.',
  mage: '주문 한 줄로 화면을 바꾼다.', ranger: '멀리 숨은 로그도 한눈에 찾는다.', alchemist: '데이터를 섞어 금을 만든다.',
  guardian: '테스트가 통과할 때까지 문을 지킨다.', gunner: '빌드를 연사로 돌린다.', mechanic: '고장 난 파이프라인 전문.',
  scribe: '회의록은 늘 수달 손글씨.', bard: '배포 성공을 노래로 알린다.', navigator: '복잡한 저장소에서도 길을 잃지 않는다.',
  photographer: '버그 순간을 정확히 찍어 온다.', courier: '메시지는 누구보다 빨리 전달.', astronomer: '밤하늘처럼 넓은 로그를 읽는다.',
  smith: '낡은 코드도 두드려 새로 만든다.', miner: '깊은 곳에 묻힌 원인을 캐낸다.', engineer: '돌아가는 구조부터 설계한다.'
};
const KNOWN_RACE = new Set(['claude', 'gemini', 'codex']);
const raceKey = (r) => (r === 'gpt' ? 'codex' : r || '');

// ── 데이터 읽기(도감을 열 때마다 다시 읽어 새 항목이 바로 보이게) ──────
const MON_DIR = '/assets/guild/px/monsters/', PET_DIR = '/assets/guild/px/pets/', I2_DIR = '/assets/guild/px/items2/';
const GUEST_DIR = '/assets/guild/px/guests/';
const DEXJ = { mon: null, pet: null, i2: null, i2tried: false, guest: null };
const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
let dexLoading = null, dexLoadedAt = 0;
function loadDexData(force) {
  if (dexLoading) return dexLoading;
  if (dexLoadedAt && (!force || performance.now() - dexLoadedAt < 15000)) return Promise.resolve();
  dexLoading = (async () => {
    const [mj, pj, gj] = await Promise.all([getJSON(MON_DIR + 'monsters.json'), getJSON(PET_DIR + 'pets.json'), getJSON(GUEST_DIR + 'guests.json')]);
    if (gj) DEXJ.guest = gj;
    if (mj) DEXJ.mon = mj;
    if (pj) DEXJ.pet = pj;
    items2FromApi(); loadItems2();
    dexLoadedAt = performance.now();
    markDex();
    loadDexArt();
  })().finally(() => { dexLoading = null; });
  return dexLoading;
}
// items2: GUILD에 목록이 있으면 그걸 쓰고, 없으면 아이템 칸을 처음 열 때 JSON을 한 번 읽는다
function items2FromApi() {
  const a = G()?.items2;
  if (!a) return false;
  const j = typeof a !== 'object' ? null : a.catalog || a.meta || a.json || (Array.isArray(a) || a.items || a.frames ? a : null);
  if (j && j !== DEXJ.i2) { DEXJ.i2 = j; markDex(); loadDexArt(); }
  return !!j;
}
// 파일이 아직 없을 때 404(콘솔 오류)를 내지 않도록, 신호가 있을 때만 읽는다:
// GUILD.items2가 있거나(true·주소 문자열도 됨), pets.json에 "items2" 항목이 있거나, GUILD.shop.dex.reload(true)를 불렀을 때
async function loadItems2(force) {
  if (items2FromApi() || DEXJ.i2tried) return;
  const sig = G()?.items2 || DEXJ.pet?.items2;
  if (!sig && !force) return;
  DEXJ.i2tried = true;
  const j = await getJSON(typeof sig === 'string' ? sig : I2_DIR + 'items2.json');
  if (j) { DEXJ.i2 = j; DEXJ.i2file = true; markDex(); loadDexArt(); }
}

// ── 목록 만들기 ───────────────────────────────────────────────────────
function monEntries() {
  const mj = DEXJ.mon?.monsters || {};
  const ids = Object.keys(mj);
  if (!DEXJ.mon) ids.push(...Object.keys(MON_FL));
  const add = (k) => { if (k && !ids.includes(k)) ids.push(k); };
  for (const k of Object.keys(dex.mon)) add(k);
  for (const mon of liveMonsters()) add(mon.kind);
  return ids.map((id) => {
    const j = mj[id] || {}, f = MON_FL[id] || {};
    return { id, j, name: txt(j.name || j.label) || f.name || id, fl: txt(j.desc || j.description) || f.fl || '', hint: txt(j.hint) || f.hint || '어딘가에서 낯선 기척이 느껴진다…' };
  });
}
function petKinds() { return DEXJ.pet?.pets || {}; }
function petEntries() {
  const kinds = petKinds();
  const out = [], ids = new Set(), haveKind = new Set();
  const add = (p) => {
    const id = p?.id || p?.key;
    if (!id || ids.has(id)) return;
    ids.add(id);
    const kind = p.kind || p.type || dex.pet[id]?.kind || '';
    if (kind) haveKind.add(kind);
    const km = kinds[kind] || {};
    out.push({ id, kind, name: txt(p.name) || dex.pet[id]?.name || id, label: txt(km.label || km.name) || kind,
      fl: txt(p.desc) || txt(km.desc || km.description) || PET_FL[id] || '' });
  };
  const live = G()?.pets?.list;
  if (Array.isArray(live)) live.forEach(add);
  const roster = DEXJ.pet?.roster;
  if (Array.isArray(roster)) roster.forEach(add);
  else if (roster && typeof roster === 'object') Object.entries(roster).forEach(([id, v]) => add({ id, ...(typeof v === 'string' ? { name: v } : v) }));
  for (const [id, r] of Object.entries(dex.pet)) if (!id.startsWith('kind:')) add({ id, name: r.name, kind: r.kind });
  if (!Array.isArray(live)) PET_BOOT.forEach(([id, name, kind]) => add({ id, name, kind }));
  // 아직 길드에 한 마리도 없는 종류는 종류 카드로(그 종류 펫이 들어오면 그 펫 카드로 바뀐다)
  for (const [kind, km] of Object.entries(kinds)) {
    if (haveKind.has(kind)) continue;
    out.push({ id: 'kind:' + kind, kind, species: true, name: txt(km.label || km.name) || kind, label: '', fl: txt(km.desc || km.description) || '' });
  }
  return out;
}
function items2List() {
  const j = DEXJ.i2;
  if (!j) return [];
  const order = Array.isArray(j.frames) ? j.frames.map((f) => (typeof f === 'string' ? f : f?.id)) : null;
  let raw;
  if (Array.isArray(j)) raw = j;
  else if (Array.isArray(j.items)) raw = j.items;
  else if (j.items && typeof j.items === 'object') raw = Object.entries(j.items).map(([id, v]) => ({ id, ...(typeof v === 'string' ? { name: v } : v) }));
  else if (Array.isArray(j.frames)) raw = j.frames.map((f) => (typeof f === 'string' ? { id: f } : f));
  else raw = [];
  return raw.map((v, i) => {
    if (typeof v === 'string') v = { id: v };
    const id = String(v?.id ?? v?.key ?? v?.name ?? i);
    let idx = v.frame ?? v.index ?? v.i;
    if (typeof idx === 'string') idx = order ? order.indexOf(idx) : -1;
    if (idx == null || idx < 0) idx = order && order.includes(id) ? order.indexOf(id) : i;
    return { id: 'i2:' + id, k: id, src: 'i2', idx, v,
      name: txt(v.name || v.label) || txt(j.names?.[id]) || PET_ITEM_NAME[id] || id,
      fl: txt(v.desc || v.description) || txt(j.desc?.[id]) || '' };
  });
}
function itemEntries() {
  const it = DEXJ.pet?.items || {};
  const frames = Array.isArray(it.frames) ? it.frames.map((f) => (typeof f === 'string' ? f : f?.id)).filter(Boolean) : Object.keys(PET_ITEM_NAME);
  const meta = (k) => (it.items && !Array.isArray(it.items) ? it.items[k] : null) || it.meta?.[k] || {};
  const out = frames.map((k) => ({ id: 'p:' + k, k, src: 'pet',
    name: txt(meta(k).name || meta(k).label) || txt(it.names?.[k]) || PET_ITEM_NAME[k] || k,
    fl: txt(meta(k).desc) || txt(it.desc?.[k]) || PET_ITEM_FL[k] || '' }));
  const seenIds = new Set(out.map((e) => e.id));
  for (const e of items2List()) if (!seenIds.has(e.id)) { seenIds.add(e.id); out.push(e); }
  for (const e of SHOP_ITEMS) out.push(e);
  return out;
}
function raceList() {
  const R = G()?.RACE || RACE_FALLBACK;
  return Array.isArray(R) ? R.map((r) => [r?.id || r?.key, r]).filter(([k]) => k) : Object.entries(R);
}
function dexClasses() {
  return raceList().flatMap(([race, r]) => {
    const cl = r?.classes || [];
    const arr = Array.isArray(cl) ? cl : Object.entries(cl).map(([k, v]) => [k, v]);
    return arr.map((c) => {
      let k, label, desc;
      if (Array.isArray(c)) { [k, label] = c; if (label && typeof label === 'object') { desc = label.desc; label = label.label || label.name; } }
      else if (c && typeof c === 'object') { k = c.key || c.id; label = c.label || c.name; desc = c.desc; }
      else k = c;
      return k ? { key: `${race}_${k}`, race, k, label: txt(label) || k, desc: txt(desc) || CLASS_FL[k] || '', raceName: txt(window.GUILD?.tribeOfKey?.(`${race}_${k}`)?.name || r?.name || r?.label) || race } : null;
    }).filter(Boolean);
  });
}
const classOfKey = (key) => dexClasses().find((c) => c.key === key);
function tribeName(m) {
  try { const t = G()?.tribeOf?.(m); return txt(t); } catch { return ''; }
}
// 손님: guests.json의 종류 목록 + 방문 기록(GUILD.guests.stats() 또는 localStorage 'guild.guests')
function guestEntries() {
  const gj = DEXJ.guest?.guests || {};
  return Object.entries(gj).map(([id, j]) => ({ id, name: txt(j.name), label: txt(j.label), fl: txt(j.desc), img: j.img || id + '.png' }));
}
function guestVisits() {
  try { const v = G()?.guests?.stats?.(); if (v) return v; } catch {}
  return loadJSON('guild.guests', {});
}
const dexList = (sec) => (sec === 'guest' ? guestEntries() : sec === 'mon' ? monEntries() : sec === 'pet' ? petEntries() : itemEntries());

// ── 도감 그림: 스프라이트 시트에서 한 칸을 잘라 내용만 남기고 정수배로 키운다 ──
const dexArt = {};
const artTried = new Set();
function trimScale(img, sx, sy, w, h, box) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = Math.max(1, Math.floor(Math.min(box / bw, box / bh)));
  const o = document.createElement('canvas'); o.width = bw * s; o.height = bh * s;
  const ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(c, x0, y0, bw, bh, 0, 0, bw * s, bh * s);
  return { src: o.toDataURL(), w: o.width, h: o.height };
}
const imgCache = new Map();
const loadImage = (src) => {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(src)); i.src = src; }));
  return imgCache.get(src);
};
function artJob(key, fn) {
  if (artTried.has(key)) return;
  artTried.add(key);
  fn().then((a) => { if (a) { dexArt[key] = a; markDex(); } }).catch(() => {});
}
// 파일이 있다고 JSON에 적힌 것만 읽는다(없는 파일을 찔러 404를 내지 않게)
function loadDexArt() {
  const mj = DEXJ.mon;
  if (mj?.monsters) {
    for (const [id, j] of Object.entries(mj.monsters)) {
      const fw = j.frameW || mj.frameW || 36, fh = j.frameH || mj.frameH || 36;
      artJob('mon:' + id, async () => trimScale(await loadImage(MON_DIR + (j.sheet || j.image || id + '.png')), 0, 0, fw, fh, 44));
    }
  }
  const gj = DEXJ.guest;
  if (gj?.guests) {
    for (const e of guestEntries()) artJob('guest:' + e.id, async () => trimScale(await loadImage(GUEST_DIR + e.img), 0, 0, gj.frameW || 36, gj.frameH || 36, 44));
  }
  const pj = DEXJ.pet;
  if (pj?.pets) {
    const fw = pj.frameW || 24, fh = pj.frameH || 22;
    const fi = Math.max(0, (pj.frames || []).indexOf('sit'));
    for (const [kind, km] of Object.entries(pj.pets)) {
      artJob('petk:' + kind, async () => {
        const im = await loadImage(PET_DIR + (km.sheet || km.image || kind + '.png'));
        return trimScale(im, fi * fw, 0, fw, fh, 44) || trimScale(im, 0, 0, fw, fh, 44);
      });
    }
  }
  if (pj) {
    const it = pj.items || { frameW: 12, frameH: 12, frames: Object.keys(PET_ITEM_NAME) };
    const frames = (it.frames || []).map((f) => (typeof f === 'string' ? f : f?.id));
    frames.forEach((n, i) => artJob('item:p:' + n, async () => trimScale(await loadImage(PET_DIR + (it.image || it.sheet || 'items.png')), i * (it.frameW || 12), 0, it.frameW || 12, it.frameH || 12, 32)));
  }
  const j2 = DEXJ.i2;
  if (j2) {
    const fw = j2.frameW || j2.size || 16, fh = j2.frameH || j2.size || fw;
    const sheet = I2_DIR + (j2.image || j2.sheet || 'items2.png');
    for (const e of items2List()) {
      const v = e.v || {};
      artJob('item:' + e.id, async () => {
        if (v.image || v.file) { const im = await loadImage(I2_DIR + (v.image || v.file)); return trimScale(im, 0, 0, im.width, im.height, 32); }
        if (!DEXJ.i2file && !j2.image && !j2.sheet) return null; // GUILD.items2로 받은 목록이 그림 시트를 안 알려 주면 그림 없이
        const im = await loadImage(sheet);
        const w = v.w || fw, h = v.h || fh;
        if (v.x != null && v.y != null) return trimScale(im, v.x, v.y, w, h, 32);
        const cols = j2.cols || Math.max(1, Math.floor(im.width / fw));
        return trimScale(im, (e.idx % cols) * fw, Math.floor(e.idx / cols) * fh, w, h, 32);
      });
    }
  }
}
const artImg = (a, cls = '') => (a ? `<img class="pix ${cls}" src="${a.src}" width="${a.w}" height="${a.h}" alt="">` : '');
const fitIcon = (c, box = 32) => pixImg(c, Math.max(1, Math.floor(box / Math.max(c.width, c.height))));
function itemArt(e, box = 32) {
  if (e.src === 'pet' || e.src === 'i2') return artImg(dexArt['item:' + e.id]) || (e.src === 'i2' ? '' : '');
  if (e.src === 'shop') return fitIcon(e.k === 'turret' ? turretSprite(1, false) : ICON[e.k], box);
  return fitIcon(ICON[e.k], box);
}

// ── 등록 ──────────────────────────────────────────────────────────────
function dexSee(sec, id, data) {
  const book = dex[sec];
  if (book[id]) return false;
  book[id] = Object.assign({ seen: Date.now() }, data || {});
  markDex();
  if (performance.now() > dexSilentUntil) {
    if (ui.folded || ui.tab !== 'dex') dexNew++;
    dexToast(sec, id);
  }
  return true;
}
function dexBuy(id) {
  dexSee('item', 's:' + id, { n: 0 });
  const r = dex.item['s:' + id];
  r.n = (r.n | 0) + 1;
  markDex();
}

// 관찰: 몬스터는 매 프레임(사라질 때 hp가 0 이하면 퇴치), 나머지는 0.5초마다
const monTrack = new Set();
function watchMonsters() {
  const list = liveMonsters();
  const cur = new Set(list);
  for (const mon of monTrack) {
    if (cur.has(mon)) continue;
    monTrack.delete(mon);
    if (mon.kind && mon.hp <= 0) {
      dexSee('mon', mon.kind, { kills: 0 });
      dex.mon[mon.kind].kills = (dex.mon[mon.kind].kills | 0) + 1;
      markDex();
    }
  }
  for (const mon of list) if (!monTrack.has(mon)) { monTrack.add(mon); if (mon.kind) dexSee('mon', mon.kind, { kills: 0 }); }
}
function petStats() {
  try { const s = G()?.pets?.stats?.(); if (s && typeof s === 'object') return { total: s.total | 0, pets: s.pets || {} }; } catch {}
  const v = loadJSON('guild.petItems', {});
  return { total: v.total | 0, pets: v.pets || {} };
}
// 아이템별 모은 수: 펫이 주운 것 + items2 보관함(localStorage 'guild.items2' 또는 GUILD.items2)
function itemCounts() {
  const got = {};
  const put = (k, n) => { n = typeof n === 'number' ? n : n ? 1 : 0; if (k && n > 0) got[k] = Math.max(got[k] || 0, n); };
  const ps = petStats();
  const sum = {};
  for (const rec of Object.values(ps.pets)) for (const [k, n] of Object.entries(rec || {})) sum[k] = (sum[k] || 0) + (n | 0);
  for (const [k, n] of Object.entries(sum)) put(k, n);
  const merge = (v) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { for (const x of v) { if (typeof x === 'string') put(x, 1); else if (x) put(x.id || x.key, x.n ?? x.count ?? 1); } return; }
    const inner = v.owned || v.counts || v.inv || v.items;
    if (inner && typeof inner === 'object' && inner !== v) return merge(inner);
    for (const [k, n] of Object.entries(v)) put(k, n);
  };
  merge(loadJSON('guild.items2', null));
  const a = G()?.items2;
  if (a && typeof a === 'object') { try { merge(typeof a.stats === 'function' ? a.stats() : a.owned || a.counts || a.inv); } catch {} }
  return got;
}
const petCards = new Map();
function watchWorld() {
  const g = G();
  items2FromApi();
  // 펫: 쓰다듬었거나(pets.js가 카드를 띄운 순간) 아이템을 주웠으면 등록. 탭을 알 수 없으면 맵에 있는 펫은 본 것으로
  const ps = petStats();
  const list = Array.isArray(g?.pets?.list) ? g.pets.list : [];
  const info = (id) => { const p = list.find((q) => q.id === id); return p ? { name: p.name, kind: p.kind } : {}; };
  for (const [id, rec] of Object.entries(ps.pets)) {
    if (rec && Object.values(rec).some((n) => n > 0)) dexSee('pet', id, { taps: 0, ...info(id) });
  }
  const canTap = list.some((p) => 'card' in p);
  for (const p of list) {
    if (!p?.id) continue;
    const r0 = dex.pet[p.id];
    if (r0 && (r0.name !== p.name || r0.kind !== p.kind)) { r0.name = p.name; r0.kind = p.kind; markDex(); }
    if (!canTap) { dexSee('pet', p.id, { taps: 0, name: p.name, kind: p.kind }); continue; }
    const c = p.card || 0, last = petCards.get(p.id);
    petCards.set(p.id, c);
    if (last !== undefined && c !== last && c > performance.now()) {
      dexSee('pet', p.id, { taps: 0, name: p.name, kind: p.kind });
      dex.pet[p.id].taps = (dex.pet[p.id].taps | 0) + 1;
      markDex();
    }
  }
  // 아이템: 펫이 주운 것·items2, 상점에서 산 것(지금 갖고 있는 것 포함), 광석·금화
  const got = itemCounts();
  for (const e of itemEntries()) {
    if ((e.src === 'pet' || e.src === 'i2') && got[e.k] > 0) dexSee('item', e.id);
    if (e.src === 'shop' && (e.k === 'turret' ? inv.turrets.length : inv[e.k]) > 0) dexSee('item', e.id, { n: 0 });
  }
  const b = bank();
  if (b.ore > 0) dexSee('item', 'r:ore');
  if (b.coin > 0) dexSee('item', 'r:coin');
  // 길드원: 한 번이라도 본 사람은 다 남긴다(최고 강화 단계·종족도)
  for (const m of g?.members?.values() || []) {
    const lv = gearOf(m.id);
    const was = dex.mem[m.id];
    const nm = nameOf(m), tribe = tribeName(m);
    if (!dexSee('mem', m.id, { name: nm, race: m.race, key: m.key, tribe, maxLv: lv }) && was) {
      if (was.name !== nm || was.key !== m.key || (tribe && was.tribe !== tribe) || (was.maxLv | 0) < lv) {
        was.name = nm; was.key = m.key; was.race = m.race; if (tribe) was.tribe = tribe; was.maxLv = Math.max(was.maxLv | 0, lv); markDex();
      }
    }
  }
}

// ── 완성도(전부 지금 목록 기준으로 센다) ─────────────────────────────
function dexCount(sec) {
  if (sec === 'guest') { const v = guestVisits(), l = guestEntries(); return { got: l.filter((e) => (v[e.id]?.visits | 0) > 0).length, all: l.length }; }
  if (sec === 'mem') {
    const keys = new Set(Object.values(dex.mem).map((r) => r.key));
    const cls = dexClasses();
    return { got: cls.filter((c) => keys.has(c.key)).length, all: cls.length };
  }
  const l = dexList(sec);
  return { got: l.filter((e) => dex[sec][e.id]).length, all: l.length };
}
const pct = (c) => (c.all ? Math.floor((c.got / c.all) * 100) : 0);
function dexTotal() {
  let got = 0, all = 0;
  for (const s of DEX_SEC) { const c = dexCount(s.id); got += c.got; all += c.all; }
  return { got, all };
}

// ── 화면 ──────────────────────────────────────────────────────────────
ui.dxSec = 'mon';
let dexDrawn = '';
function dexCard({ no, on, art, name, fl, stats, cls = '', badge = '', logo = '' }) {
  return `<div class="dx-card ${on ? '' : 'unk'} ${cls}">
    <span class="dx-art">${art || ''}${badge}</span>
    <span class="dx-tx">
      <span class="dx-nm">${logo}<b>${on ? name : '???'}</b><em>No.${String(no).padStart(2, '0')}</em></span>
      <span class="dx-fl" title="${on ? esc(String(fl).replace(/<[^>]+>/g, '')) : ''}">${fl}</span>
      <span class="dx-st">${stats}</span>
    </span>
  </div>`;
}
const raceBg = (race) => { const r = raceKey(race); return KNOWN_RACE.has(r) ? 'r-' + r : 'r-x'; };
const raceLogo = (race, px) => { const r = raceKey(race), g = G(); return KNOWN_RACE.has(r) && g?.iconSVG ? g.iconSVG(r, px) : ''; };
function dexCards(sec) {
  const g = G();
  if (sec === 'guest') {
    const v = guestVisits();
    return guestEntries().map((e, i) => {
      const n = v[e.id]?.visits | 0, on = n > 0;
      return dexCard({ no: i + 1, on, art: artImg(dexArt['guest:' + e.id], on ? '' : 'sil'), name: esc(e.name) + (on && e.label ? '<small>' + esc(e.label) + '</small>' : ''),
        fl: on ? esc(e.fl) : '???', stats: on ? '방문 <b>' + n + '</b>회' + (n >= 3 ? ' · 단골' : '') : '아직 찾아온 적 없음' });
    }).join('');
  }
  if (sec === 'mon') {
    return monEntries().map((e, i) => {
      const r = dex.mon[e.id];
      return dexCard({ no: i + 1, on: !!r, art: artImg(dexArt['mon:' + e.id], r ? '' : 'sil'), name: esc(e.name),
        fl: esc(r ? e.fl : e.hint), stats: r ? `퇴치 <b>${r.kills | 0}</b> · 첫 발견 ${fmtDay(r.seen)}` : '아직 마주친 적 없음' });
    }).join('');
  }
  if (sec === 'pet') {
    const ps = petStats();
    const items = itemEntries();
    const nameOfItem = (k) => items.find((e) => e.k === k)?.name || PET_ITEM_NAME[k] || k;
    return petEntries().map((e, i) => {
      const r = dex.pet[e.id];
      const rec = ps.pets[e.id] || {};
      const n = Object.values(rec).reduce((a, b) => a + (b | 0), 0);
      const top = Object.entries(rec).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${esc(nameOfItem(k))} ${v}`).join(' · ');
      if (e.species) {
        return dexCard({ no: i + 1, on: false, art: artImg(dexArt['petk:' + e.kind], 'sil'), name: esc(e.name),
          fl: '아직 길드에 오지 않은 친구예요', stats: esc(e.name) });
      }
      return dexCard({ no: i + 1, on: !!r, art: artImg(dexArt['petk:' + e.kind], r ? '' : 'sil'), name: `${esc(e.name)}${e.label ? `<small>${esc(e.label)}</small>` : ''}`,
        fl: r ? esc(e.fl) : '쓰다듬거나 아이템을 주우면 등록돼요', stats: r ? `모은 아이템 <b>${n}</b>${top ? ` · ${top}` : ''}` : '아직 친해지지 않았어요' });
    }).join('');
  }
  if (sec === 'item') {
    const got = itemCounts();
    const b = bank();
    return itemEntries().map((e, i) => {
      const r = dex.item[e.id];
      let st;
      if (e.src === 'pet') st = `펫이 모은 수 <b>${got[e.k] | 0}</b>`;
      else if (e.src === 'i2') st = `모은 수 <b>${got[e.k] | 0}</b>`;
      else if (e.src === 'shop') st = `산 수 <b>${r?.n | 0}</b> · ${e.k === 'turret' ? `설치 ${inv.turrets.length}` : `보유 ${inv[e.k] | 0}`}`;
      else st = `보유 <b>${e.k === 'ore' ? b.ore : b.coin}</b>`;
      const hint = e.src === 'pet' ? '펫이 주워 오면 등록돼요' : e.src === 'i2' ? '손에 넣으면 등록돼요' : e.src === 'shop' ? '상점에서 사면 등록돼요' : '모으면 등록돼요';
      const art = itemArt(e);
      return dexCard({ no: i + 1, on: !!r, art: r ? art : `<span class="sil">${art}</span>`, name: esc(e.name), fl: r ? esc(e.fl) : hint, stats: r ? st : '???' });
    }).join('');
  }
  // 길드원: 본 사람 전부 + 아직 못 만난 직업은 그림자 카드
  const seen = Object.entries(dex.mem).sort((a, b) => a[1].seen - b[1].seen);
  const keys = new Set(seen.map(([, r]) => r.key));
  const cards = seen.map(([id, r], i) => {
    const c = classOfKey(r.key);
    const live = g?.members?.get(id);
    const lv = gearOf(id), max = Math.max(r.maxLv | 0, lv);
    const race = r.race || c?.race || '';
    const tribe = (live && tribeName(live)) || r.tribe || c?.raceName || '';
    const fl = [tribe, c?.label, c?.desc].filter(Boolean).map(esc).join(' · ');
    return dexCard({ no: i + 1, on: true, cls: `mem ${raceBg(race)}`,
      art: `<span class="pt" style="${g?.portraitStyle ? g.portraitStyle(r.key, 40) : ''}"></span>`,
      badge: `<span class="gl ${lv >= 7 ? 'hi' : ''}">+${lv}</span>`,
      logo: raceLogo(race, 14),
      name: esc(r.name || id), fl,
      stats: `최고 <b>+${max}</b> · ${live ? '길드에 있음' : '외출 중'} · ${fmtDay(r.seen)}` });
  });
  const unk = dexClasses().filter((c) => !keys.has(c.key)).map((c, i) => dexCard({ no: seen.length + i + 1, on: false, cls: `mem ${raceBg(c.race)}`,
    art: `<span class="pt sil" style="${g?.portraitStyle ? g.portraitStyle(c.key, 40) : ''}"></span>`,
    fl: `${esc(c.raceName)} · 아직 만나지 못한 직업`, stats: '???' }));
  return cards.concat(unk).join('');
}
function renderDex(force) {
  const view = $('[data-view="dex"]');
  if (!view || ui.tab !== 'dex') return;
  const b = bank();
  const key = `${dexVer}|${ui.dxSec}|${b.ore}/${b.coin}|${inv.protect},${inv.luck},${inv.snack},${inv.turrets.length}|${[...(G()?.members?.keys() || [])].map((id) => id + gearOf(id)).join(',')}|${(G()?.pets?.list || []).length}|${Object.values(guestVisits()).map((r) => r.visits | 0).join(',')}`;
  if (!force && key === dexDrawn) return;
  dexDrawn = key;
  const tot = dexTotal(), tp = pct(tot);
  const scroll = view.querySelector('.dx-grid')?.scrollTop || 0;
  const popScroll = root.scrollTop;
  view.innerHTML = `
    <div class="dx-head">
      <div class="dx-subs" role="tablist">${DEX_SEC.map((s) => { const c = dexCount(s.id); return `<button type="button" data-dx="${s.id}" class="${s.id === ui.dxSec ? 'on' : ''} ${c.all && c.got === c.all ? 'full' : ''}" role="tab" aria-selected="${s.id === ui.dxSec}" title="${c.got}/${c.all}">${s.name}<i>${pct(c)}%</i></button>`; }).join('')}</div>
      <div class="dx-all" title="${tot.got}/${tot.all}">${pixImg(ICON.book, 2)}<span>완성</span><b>${tp}%</b><span class="dx-bar"><i style="width:${tp}%"></i></span><small>${tot.got}/${tot.all}</small></div>
    </div>
    <div class="dx-grid">${dexCards(ui.dxSec)}</div>`;
  const grid = view.querySelector('.dx-grid');
  if (grid) grid.scrollTop = scroll;
  root.scrollTop = popScroll;
  renderMini();
}
function openDexSec(sec) {
  ui.dxSec = sec;
  if (sec === 'item') loadItems2();
  loadDexData(true);
}

// "도감 등록!" 쪽지: 팝업이 닫혀 있으면 아이콘 줄 위, 열려 있으면 팝업 위
const dxToast = document.createElement('div');
dxToast.className = 'shp-dxt';
dxToast.hidden = true;
const toastQ = [];
let toastBusy = false;
function dexToast(sec, id) {
  toastQ.push({ sec, id });
  if (!toastBusy) nextToast();
}
function toastBody(sec, id) {
  const g = G();
  if (sec === 'mon') { const e = monEntries().find((x) => x.id === id); return { art: artImg(dexArt['mon:' + id]), name: e?.name || id, sub: '몬스터 도감' }; }
  if (sec === 'pet') { const e = petEntries().find((x) => x.id === id); return { art: e ? artImg(dexArt['petk:' + e.kind]) : '', name: e?.name || id, sub: '펫 도감' }; }
  if (sec === 'item') { const e = itemEntries().find((x) => x.id === id); return { art: e ? itemArt(e, 28) : '', name: e?.name || id, sub: '아이템 도감' }; }
  const r = dex.mem[id];
  return { art: `<span class="pt ${raceBg(r?.race)}" style="${g?.portraitStyle && r ? g.portraitStyle(r.key, 32) : ''}"></span>`, name: r?.name || id, sub: '길드원 도감' };
}
function nextToast() {
  const t = toastQ.shift();
  if (!t) { toastBusy = false; dxToast.hidden = true; return; }
  toastBusy = true;
  if (!dxToast.isConnected) (document.getElementById('stage') || document.body).appendChild(dxToast);
  const b = toastBody(t.sec, t.id);
  const c = dexCount(t.sec);
  dxToast.dataset.sec = t.sec;
  dxToast.innerHTML = `<span class="tg">${pixImg(ICON.book, 2)}도감 등록!</span><span class="ar">${b.art}</span><span class="tx"><b>${esc(b.name)}</b><small>${b.sub} ${c.got}/${c.all}</small></span>`;
  dxToast.hidden = false;
  placeToast();
  renderMini();
  dxToast.classList.remove('in', 'out'); void dxToast.offsetWidth; dxToast.classList.add('in');
  setTimeout(() => { dxToast.classList.add('out'); setTimeout(nextToast, 320); }, 2400);
}
function placeToast() {
  if (dxToast.hidden) return;
  const s = dxToast.style;
  const w = dxToast.offsetWidth || 240, h = dxToast.offsetHeight || 46;
  const anchor = !ui.folded ? root.getBoundingClientRect() : dock.isConnected ? dock.getBoundingClientRect() : null;
  let cx = innerWidth / 2, top = innerHeight - 160;
  if (anchor && anchor.width) {
    cx = anchor.left + anchor.width / 2;
    top = anchor.top - h - 8;
    if (top < 8) top = ui.folded ? anchor.bottom + 8 : anchor.top + 8; // 위에 자리가 없으면 팝업 안쪽 위에 겹쳐서
  }
  cx = clamp(cx, w / 2 + 6, innerWidth - w / 2 - 6);
  s.left = Math.round(cx) + 'px'; s.top = Math.round(Math.max(6, top)) + 'px'; s.bottom = 'auto';
}
dxToast.addEventListener('pointerdown', (e) => e.stopPropagation());
dxToast.addEventListener('click', () => { const sec = dxToast.dataset.sec; if (sec) { openDexSec(sec); openPop('dex'); renderDex(true); } });

function dexTick(nowMs) {
  if (dexSilentUntil === Infinity) dexSilentUntil = nowMs + 2500; // 처음 훑을 때(이미 있던 것들)는 조용히 등록
  watchMonsters();
  if (nowMs - (dexTick.at || 0) > 500) { dexTick.at = nowMs; watchWorld(); }
  if (dexDirty && nowMs - dexSavedAt > 1000) { dexSavedAt = nowMs; dexDirty = false; saveJSON(DEX_KEY, dex); }
  if (toastBusy) placeToast();
}

// ── 바깥에 내놓는 손잡이 ─────────────────────────────────────────────
// GUILD.ui: 아이콘 줄·팝업 공용 API(다른 모듈용). shop.js보다 먼저 뜬 모듈은
//   (GUILD.uiQueue ||= []).push((ui) => ui.addIconButton({...}))
// 로 미리 넣어 두면 여기서 차례로 실행한다. 준비되면 window에 'guild:ui' 이벤트도 쏜다.
const uiApi = {
  version: 1,
  addIconButton: (o) => addIconButton(o),
  removeIconButton: (id) => removeIconButton(id),
  setBadge: (id, v) => { iconBtns.get(id)?.h.setBadge(v); },
  iconButton: (id) => iconBtns.get(id)?.h || null,
  popup: (o) => popup(o),
  closePopup: () => closePop(),
  get current() { return gen ? { kind: 'popup', iconId: gen.iconId, handle: gen } : !ui.folded ? { kind: 'shop', tab: ui.tab } : null; },
  get dock() { return dock; }
};
function runUiQueue(g) {
  const q = g.uiQueue;
  const run = (fn) => { try { typeof fn === 'function' && fn(uiApi); } catch (err) { console.error('GUILD.uiQueue 오류', err); } };
  g.uiQueue = { push: (...fns) => { fns.forEach(run); return 0; } };
  if (Array.isArray(q)) q.forEach(run);
}
let uiAnnounced = false;
function expose() {
  const g = G();
  if (!g) return;
  g.ui = uiApi;
  if (!g.uiQueue || Array.isArray(g.uiQueue)) runUiQueue(g);
  if (!uiAnnounced) { uiAnnounced = true; try { dispatchEvent(new CustomEvent('guild:ui', { detail: g.ui })); } catch {} }
  g.shop = {
    gearOf: (id) => gearOf(id),
    bonus: (id) => { const lv = gearOf(id); return { dmg: 1 + 0.25 * lv, mine: 1 + 0.1 * lv }; },
    open: (tab) => openPop(tab),
    close: () => closePop(),
    get inv() { return JSON.parse(JSON.stringify(inv)); },
    get turrets() { return turrets; },
    dex: {
      get data() { return JSON.parse(JSON.stringify(dex)); },
      completion: () => Object.fromEntries([...DEX_SEC.map((s) => [s.id, pct(dexCount(s.id))]), ['all', pct(dexTotal())]]),
      counts: () => Object.fromEntries([...DEX_SEC.map((s) => [s.id, dexCount(s.id)]), ['all', dexTotal()]]),
      reload: (withItems2) => { DEXJ.i2tried = false; dexLoadedAt = 0; return loadDexData(true).then(() => loadItems2(!!withItems2)); }
    }
  };
  // 시험용 손잡이는 주소에 ?debug 가 있을 때만
  if (DEBUG) Object.assign(g.shop, {
    _force: (ok) => { forceNext = ok == null ? null : !!ok; },   // 다음 강화 결과 고정(true = 성공, false = 실패)
    _slow: (k) => { forge.slow = clamp(+k || 1, 0.02, 1); },
    _ms: () => (forge.busy ? Math.round(performance.now() - forge.t0) : -1),
    _setGear: (id, lv) => { gear[id] = clamp(lv | 0, 0, MAX_LV); saveGear(); renderAll(); },
    _dexForget: (sec, id) => { if (dex[sec]) { if (id) delete dex[sec][id]; else dex[sec] = {}; markDex(); saveJSON(DEX_KEY, dex); renderDex(true); } },
    _dexToast: (sec, id) => dexToast(sec, id)
  });
}
expose();
if (!window.GUILD) addEventListener('load', expose, { once: true });

// ── 플러그인 ─────────────────────────────────────────────────────────
let lastLayoutAt = 0, lastRenderAt = 0;
const plugin = {
  name: 'shop',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!g.shop || g.ui !== uiApi) expose();
    if (!mounted) { mount(); loadDexData(); }
    // 길드원 객체에 장비 단계 표시(core 이름표 "+N", play.js 전투·채굴 보너스)
    for (const m of g.members.values()) m.gearLv = shownLv(m.id);
    clearReactions(nowMs);
    if (inv.turrets.length !== turrets.length || (inv.turrets.length && !turrets.length)) syncTurrets(false);
    updateTurrets(dt, nowMs);
    dexTick(nowMs);
    stepTicks(nowMs);
    // 맵에서 길드원을 누르면(명부 카드 강조) 강화 대상도 따라간다
    const fc = document.querySelector('.card.focus')?.dataset.id || null;
    if (fc !== ui.lastFocus) { ui.lastFocus = fc; if (fc && fc !== ui.sel && !forge.busy && g.members.has(fc)) select(fc, false); }
    if (nowMs - lastRenderAt > 250) {
      lastRenderAt = nowMs;
      if (renderBank()) { if (ui.tab === 'shop') renderShop(); renderEnh(); }
      renderStrip(false);
      if (ui.tab === 'dex' && !ui.folded) renderDex(false);
      renderMini();
    }
    if (nowMs - lastLayoutAt > 700) { lastLayoutAt = nowMs; layout(); }
    if (!ui.folded && ui.tab === 'enh' || forge.busy) drawForge(nowMs, dt);
    if (forge.stampOut && nowMs > forge.stampOut) {
      forge.stampOut = 0;
      const st = $('.shp-stamp');
      st.classList.add('out');
      setTimeout(() => { if (st.classList.contains('out')) st.hidden = true; }, 420);
    }
  },
  drawWorld(t, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    g.ctx.imageSmoothingEnabled = false;
    drawShots(nowMs);
    drawMapFx(nowMs);
  },
  drawUI(t, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    drawPops(nowMs);
  },
  pointerdown() { return false; },
  onState() {
    if (!mounted) return;
    try { watchWorld(); } catch {}
    if (!selMember()) return;
    renderStrip(false); renderEnh(); renderMini();
  }
};

export default plugin;
