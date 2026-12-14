// 활동 로그 · 관전 카메라 · 사건 뒤 반응 플러그인.
// - 활동 로그: 화면 아래 한 줄 티커(새 글이 오면 4초 보여 줌) ↔ 펼치면 최근 50개. 항목을 누르면 카메라가 그 자리로 부드럽게 간다.
// - 관전 카메라: 습격·보스·큰 이벤트 때 몬스터 무리로 천천히 이동, 끝나면 원래 화면으로 복귀. 아이콘 줄의 눈 버튼으로 끄고 켠다(localStorage 'guild.feed.director').
// - 사건 뒤 반응: 습격을 막아내면 쉬는 길드원이 로비에 모여 환호.
// 공개: GUILD.feed = { push({text, kind, memberId?, gx?, gy?}), list(), director: { on(), set(bool), busy() } }
const G = () => window.GUILD;
const KEY_DIR = 'guild.feed.director';
const MAX_KEEP = 120, MAX_SHOW = 50;
const TICK_HOLD = 4000, VISIT_GAP = 20000, USER_QUIET = 15000;
const DIR_MAX_Z = 2; // 관전 카메라가 스스로 당기는 최대 배율(습격·보스 포함)
const MAP_W = 1440, MAP_H = 830;
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

// ── 도트 아이콘(카테고리별 7×7) ──────────────────────────────────────
const GLYPH = {
  work: ['.......', '.kk....', '..kk...', '...kk..', '..kk...', '.kk....', '.......'],   // »
  done: ['.......', '......k', '.....k.', 'k...k..', '.k.k...', '..k....', '.......'],   // ✓
  alert: ['...k...', '...k...', '...k...', '...k...', '...k...', '.......', '...k...'],  // !
  idle: ['.......', '.kkkk..', '....k..', '...k...', '..k....', '.kkkk..', '.......'],    // z
  wave: ['k.....k', '.k...k.', '..k.k..', '...k...', '..k.k..', '.k...k.', 'k.....k'],   // x 칼날
  star: ['...k...', '...k...', 'kkkkkkk', '.kkkkk.', '..kkk..', '.kk.kk.', '.k...k.'],
  dot: ['.......', '..kkk..', '.kkkkk.', '.kkkkk.', '.kkkkk.', '..kkk..', '.......'],
  moon: ['..kkk..', '.kk....', 'kk.....', 'kk.....', 'kk.....', '.kk..k.', '..kkk..'],
  heart: ['.kk.kk.', 'kkkkkkk', 'kkkkkkk', '.kkkkk.', '..kkk..', '...k...', '.......']
};
const KINDS = {
  work: { c: '#8d96a6', g: 'work' }, done: { c: '#f2c14e', g: 'done' }, waiting: { c: '#ffe27a', g: 'alert' },
  error: { c: '#e8574a', g: 'alert' }, idle: { c: '#b9b0a0', g: 'idle' }, join: { c: '#9ad0a0', g: 'dot' },
  wave: { c: '#c8453b', g: 'wave' }, kill: { c: '#d98a6a', g: 'wave' }, boss: { c: '#f2c14e', g: 'star' },
  guest: { c: '#7fc7c0', g: 'dot' }, social: { c: '#f0a8bc', g: 'heart' }, level: { c: '#f2c14e', g: 'star' },
  time: { c: '#a7b4d6', g: 'moon' }, react: { c: '#f2c14e', g: 'heart' }, event: { c: '#f2c14e', g: 'star' }, info: { c: '#b9b0a0', g: 'dot' }
};
const iconCache = {};
function iconURL(kind) {
  const k = KINDS[kind] ? kind : 'info';
  if (iconCache[k]) return iconCache[k];
  const { c, g } = KINDS[k], rows = GLYPH[g];
  const cv = document.createElement('canvas'); cv.width = cv.height = 9;
  const x = cv.getContext('2d');
  x.fillStyle = '#2a2420'; x.fillRect(0, 0, 9, 9);
  x.fillStyle = c; x.fillRect(1, 1, 7, 7);
  x.fillStyle = '#2a2420';
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'k') x.fillRect(1 + i, 1 + j, 1, 1); }));
  return (iconCache[k] = cv.toDataURL());
}
function pixURL(rows, col = '#2a2420') {
  const cv = document.createElement('canvas'); cv.width = Math.max(...rows.map((r) => r.length)); cv.height = rows.length;
  const x = cv.getContext('2d'); x.fillStyle = col;
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'k') x.fillRect(i, j, 1, 1); }));
  return { url: cv.toDataURL(), w: cv.width, h: cv.height };
}
const CHEV_UP = pixURL(['...k...', '..kkk..', '.kk.kk.', 'kk...kk']);
const CHEV_DN = pixURL(['kk...kk', '.kk.kk.', '..kkk..', '...k...']);
const EYE_ON = pixURL(['..............', '....kkkkkk....', '..kk......kk..', '.k....kk....k.', 'k....kkkk....k', 'k....kkkk....k', '.k....kk....k.', '..kk......kk..', '....kkkkkk....', '..............']);
const EYE_OFF = pixURL(['..............', '....kkkkkk..kk', '..kk......kkk.', '.k....kk.kk.k.', 'k....kkkkk...k', 'k...kkkk.....k', '.k.kk.kk....k.', '.kkk......kk..', 'kk..kkkkkk....', '..............']);
const imgTag = (ic, s) => `<img class="pix" src="${ic.url}" width="${ic.w * s}" height="${ic.h * s}" alt="">`;
const eyeIcon = (on) => { const ic = on ? EYE_ON : EYE_OFF; return `<img class="pix" src="${ic.url}" width="${ic.w * 2}" height="${ic.h * 2}" alt="">`; };

// ── 로그 ─────────────────────────────────────────────────────────────
const entries = [];
let seq = 0, listeners = 0;
const memberTag = (m) => {
  const g = G();
  const a = m.data || m;
  let name = '', stars = 1, tribe = '', cls = '';
  try { name = g.charName(a); stars = g.starsOf(m); tribe = g.tribeOf(m)?.name || ''; cls = g.CLASS_LABEL?.[String(m.key || '').split('_')[1]] || ''; } catch {}
  return { name, stars, tribe, cls };
};
function push(o = {}) {
  if (!o.text) return null;
  const e = { n: ++seq, t: Date.now(), text: String(o.text), kind: KINDS[o.kind] ? o.kind : 'info', memberId: o.memberId || null, gx: o.gx ?? null, gy: o.gy ?? null, who: null, notable: !!o.notable };
  if (e.memberId) { const m = G()?.members.get(e.memberId); if (m) e.who = memberTag(m); }
  entries.unshift(e);
  if (entries.length > MAX_KEEP) entries.length = MAX_KEEP;
  uiAdd(e);
  if (e.notable) director.notable(e);
  return e;
}
const list = () => entries.slice(0, MAX_SHOW).map((e) => ({ ...e }));

// ── DOM ──────────────────────────────────────────────────────────────
let root, tick, tickBody, listBox, listOl, toggleBtn, countEl;
let expanded = false, tickTimer = 0, uiReady = false;
const isMob = () => innerWidth <= 760;
function whoHTML(e) {
  const w = e.who;
  if (!w) return '';
  const stars = `<span class="rk star star-${w.stars}"${w.stars ? '' : ''}>${'<i></i>'.repeat(w.stars)}</span>`;
  const label = [w.tribe, w.cls].filter(Boolean).join(' ');
  return `${stars}<span class="gf-tag">[${esc(label)}]</span> <b class="gf-nm">${esc(w.name)}</b> · `;
}
const rowHTML = (e, withTime) => `<img class="gf-ic" src="${iconURL(e.kind)}" width="18" height="18" alt="">${withTime ? `<time>${hhmm(e.t)}</time>` : ''}<span class="gf-tx">${whoHTML(e)}${esc(e.text)}</span>`;
function buildUI() {
  if (!document.querySelector('link[data-feed-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/guild/feed.css'; l.dataset.feedCss = '1'; document.head.appendChild(l); }
  const stage = document.getElementById('stage');
  if (!stage || uiReady) return;
  root = document.createElement('section');
  root.id = 'gfeed'; root.className = 'gfeed';
  root.setAttribute('aria-label', '활동 로그');
  root.innerHTML = `
    <div class="gf-panel plate" hidden>
      <div class="gf-head"><span>활동 로그</span><span class="gf-cnt"></span></div>
      <ol class="gf-list" aria-live="off"></ol>
    </div>
    <div class="gf-bar plate">
      <button type="button" class="gf-tick" aria-label="활동 로그 펼치기"><span class="gf-empty">본부가 조용해요</span></button>
      <button type="button" class="gf-tog" aria-label="활동 로그 펼치기/접기" aria-expanded="false"></button>
    </div>`;
  stage.appendChild(root);
  listBox = root.querySelector('.gf-panel');
  listOl = root.querySelector('.gf-list');
  tick = root.querySelector('.gf-tick');
  toggleBtn = root.querySelector('.gf-tog');
  countEl = root.querySelector('.gf-cnt');
  toggleBtn.innerHTML = imgTag(CHEV_UP, 2);
  const open = () => setExpanded(!expanded);
  tick.onclick = (ev) => {
    const e = entries[0];
    // 한 줄 티커를 누르면 펼친다. 이미 펼쳐 있으면 접는다
    void e; open();
  };
  toggleBtn.onclick = open;
  listOl.addEventListener('click', (ev) => {
    const li = ev.target.closest('li[data-n]');
    if (!li) return;
    const e = entries.find((q) => q.n === +li.dataset.n);
    if (e) jumpTo(e);
  });
  uiReady = true;
  renderList();
  for (const e of entries.slice(0, 1)) showTick(e, false);
  layout();
}
function setExpanded(v) {
  expanded = !!v;
  if (!uiReady) return;
  listBox.hidden = !expanded;
  root.classList.toggle('open', expanded);
  toggleBtn.setAttribute('aria-expanded', String(expanded));
  toggleBtn.innerHTML = imgTag(expanded ? CHEV_DN : CHEV_UP, 2);
  if (expanded) renderList();
  layout();
}
function showTick(e, animate = true) {
  if (!uiReady) return;
  tick.innerHTML = `<span class="gf-row">${rowHTML(e, true)}</span>`;
  tick.classList.remove('fresh'); tick.classList.remove('idle');
  if (animate) { void tick.offsetWidth; tick.classList.add('fresh'); }
  clearTimeout(tickTimer);
  tickTimer = setTimeout(() => tick.classList.add('idle'), TICK_HOLD);
}
function renderList() {
  if (!uiReady || !expanded) return;
  const shown = entries.slice(0, MAX_SHOW);
  countEl.textContent = `최근 ${shown.length}건`;
  listOl.innerHTML = shown.map((e) => `<li data-n="${e.n}" class="k-${e.kind}${e.memberId || e.gx != null ? ' go' : ''}">${rowHTML(e, true)}</li>`).join('');
}
function uiAdd(e) {
  if (!uiReady) return;
  showTick(e, true);
  if (expanded) {
    const li = document.createElement('li');
    li.dataset.n = e.n; li.className = `k-${e.kind}${e.memberId || e.gx != null ? ' go' : ''} new`;
    li.innerHTML = rowHTML(e, true);
    listOl.insertBefore(li, listOl.firstChild);
    while (listOl.children.length > MAX_SHOW) listOl.lastChild.remove();
    countEl.textContent = `최근 ${listOl.children.length}건`;
  }
}
// 위치: 데스크톱은 아래 가운데(왼쪽 아이콘 줄·오른쪽 명부를 피해서), 모바일은 한 줄을 명부 탭 바로 위에
function layout() {
  if (!uiReady) return;
  const mob = isMob();
  root.classList.toggle('mob', mob);
  const sh = document.querySelector('.shp-dock');
  const panel = document.getElementById('panel');
  const zoom = document.querySelector('.hud-bottom');
  const W = innerWidth;
  if (mob) {
    const dockTop = sh ? sh.getBoundingClientRect() : null;
    const zTop = zoom ? zoom.getBoundingClientRect() : null;
    let top = innerHeight;
    if (dockTop && dockTop.height) top = Math.min(top, dockTop.top);
    if (zTop && zTop.height) top = Math.min(top, zTop.top);
    const tab = document.getElementById('panelTab') || document.querySelector('.panel-tab');
    const tabTop = tab && tab.getBoundingClientRect().height ? tab.getBoundingClientRect().top : innerHeight - 40;
    top = Math.min(top, tabTop);
    root.style.left = '8px'; root.style.right = '8px';
    root.style.bottom = Math.round(innerHeight - top + 8) + 'px';
  } else {
    const dr = sh ? sh.getBoundingClientRect() : { right: 12 };
    const zr = zoom ? zoom.getBoundingClientRect() : { right: 12 };
    const left = Math.max(dr.right || 12, zr.right || 12) + 12;
    const pr = panel ? panel.getBoundingClientRect() : { left: W };
    const right = Math.max(12, W - (pr.width > 4 ? pr.left : W) + 14);
    const room = W - left - right;
    if (room >= 360) { root.style.left = left + 'px'; root.style.right = right + 'px'; root.style.bottom = '12px'; }
    else {
      // 왼쪽 아래 광석·금화 계수기와 겹치지 않게 그 오른쪽에서 시작한다
      const ph = document.querySelector('.play-hud'), phr = ph ? ph.getBoundingClientRect() : null;
      const l2 = phr && phr.width ? Math.round(phr.right + 8) : 12;
      root.style.left = l2 + 'px'; root.style.right = right + 'px'; root.style.bottom = Math.round((sh?.getBoundingClientRect().height || 44) + 24) + 'px';
    }
  }
  // 모바일에서 명부 시트가 열려 있으면 숨긴다(서로 겹치지 않게)
  const sheetOpen = mob && panel && !panel.classList.contains('closed');
  root.classList.toggle('hid', !!sheetOpen);
}

// ── 카메라 ───────────────────────────────────────────────────────────
let enabled = (() => { try { return localStorage.getItem(KEY_DIR) !== '0'; } catch { return true; } })();
let lastUser = -1e9;
const stampUser = () => { lastUser = performance.now(); };
const userRecent = (now) => now - lastUser < USER_QUIET;
let lastHL = null; // { id, until }

const director = {
  mode: 'idle',       // idle | follow | visit | return | goto
  saved: null, until: 0, lastVisit: -1e9, target: null, followFn: null, zoomHint: 0, endAt: 0,
  userAbort() { if (this.mode !== 'idle') { this.mode = 'idle'; this.saved = null; this.followFn = null; } },
  save() { if (!this.saved) this.saved = { x: cam().x, y: cam().y, z: cam().z, uz: cam().userZoomed }; },
  // 습격 따라가기
  startFollow(now, fn, zHint) {
    this.save(); this.mode = 'follow'; this.followFn = fn; this.zoomHint = zHint || 0; this.endAt = 0;
  },
  endFollow(now) { if (this.mode === 'follow') { this.endAt = now + 3500; } },
  visit(now, fn, ms = rnd(4000, 6000)) {
    this.save(); this.mode = 'visit'; this.followFn = fn; this.until = now + ms; this.lastVisit = now; this.zoomHint = 0;
  },
  goto(now, fn) { // 사용자가 항목을 눌렀을 때: 이동만 하고 돌아가지 않는다
    this.mode = 'goto'; this.followFn = fn; this.until = now + 2600; this.saved = null; this.zoomHint = 0;
  },
  notable(e) {
    const now = performance.now();
    if (!enabled || this.mode !== 'idle' || now - this.lastVisit < VISIT_GAP || userRecent(now) || G()?.play?.waveActive?.()) return;
    const fn = locFn(e);
    if (fn) this.visit(now, fn);
  },
  busy() { return this.mode !== 'idle'; }
};
const cam = () => G().cam;
function locFn(e) {
  const g = G();
  if (e.memberId) return () => { const m = g.members.get(e.memberId); return m ? { x: m.x, y: m.y - 12 * g.CS } : null; };
  if (e.gx != null && g.WORLD?.toScreen) { const [x, y] = g.WORLD.toScreen(e.gx, e.gy); return () => ({ x, y }); }
  return null;
}
function jumpTo(e) {
  const fn = locFn(e); if (!fn) return;
  const g = G(), now = performance.now();
  g.cam.tx = g.cam.ty = null;
  if (e.memberId) { lastHL = { id: e.memberId, until: now + 3200 }; }
  director.mode = 'goto'; director.followFn = fn; director.until = now + 2600; director.saved = null; director.zoomHint = 0; director.pan = 1;
  stampUser();
  if (isMob() && expanded) setExpanded(false);
}
// 무리 중심 + 퍼진 정도
function waveFocus() {
  const g = G(), P = g.play;
  const mons = (P?.monsters?.() || []).filter((m) => !m.dead && m.fade !== 0 && Number.isFinite(m.x));
  if (!mons.length) return null;
  let sx = 0, sy = 0, sw = 0, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const m of mons) {
    const w = m.boss ? 3 : 1;
    sx += m.x * w; sy += (m.y - 10 * g.CS) * w; sw += w;
    minX = Math.min(minX, m.x); maxX = Math.max(maxX, m.x); minY = Math.min(minY, m.y); maxY = Math.max(maxY, m.y);
  }
  return { x: sx / sw, y: sy / sw, w: maxX - minX + 260, h: maxY - minY + 220, boss: mons.some((m) => m.boss) };
}
const usable = () => {
  const panel = document.getElementById('panel');
  let w = innerWidth;
  if (!isMob() && panel && !panel.classList.contains('closed')) { const r = panel.getBoundingClientRect(); if (r.width > 4) w -= r.width + 26; }
  return { w: Math.max(240, w), h: Math.max(240, innerHeight - 120) };
};
let focusSmooth = null;
function driveCamera(dt, now) {
  const g = G(), c = g.cam, D = director;
  if (!g.WORLD) return;
  // 사용자가 직접 움직였다(드래그·줌·명부 카드 클릭으로 cam.tx가 생김)면 즉시 포기
  if (c.tx !== null && D.mode !== 'idle') { D.userAbort(); stampUser(); return; }
  if (D.mode === 'idle') { focusSmooth = null; return; }
  if (D.mode !== 'goto' && userRecent(now)) { D.userAbort(); return; }
  let tx, ty, tz = c.z;
  const dpr = g.dpr || 1;
  if (D.mode === 'return') {
    const s = D.saved;
    if (!s) { D.mode = 'idle'; return; }
    tx = s.x; ty = s.y; tz = s.z;
    // 화면 경계에 막혀 원래 자리에 못 닿는 경우가 있다: 거의 안 움직이면 거기서 복귀 끝
    const stuck = D.retPrev && Math.hypot(c.x - D.retPrev.x, c.y - D.retPrev.y) < 0.05 && Math.abs(tz - c.z) < 0.02;
    D.retPrev = { x: c.x, y: c.y };
    if (stuck || (Math.hypot(tx - c.x, ty - c.y) < 0.8 && Math.abs(tz - c.z) < 0.02)) { if (!stuck) { c.x = tx; c.y = ty; } c.z = tz; c.userZoomed = s.uz; D.mode = 'idle'; D.saved = null; D.retPrev = null; syncLabel(); return; }
  } else {
    D.retPrev = null;
    const f = D.followFn?.();
    if (D.mode === 'follow') {
      const wf = waveFocus();
      if (wf) {
        // 몬스터가 사라진 사이엔 마지막 위치에 머문다
        focusSmooth = focusSmooth ? { x: focusSmooth.x + (wf.x - focusSmooth.x) * Math.min(1, dt * 3), y: focusSmooth.y + (wf.y - focusSmooth.y) * Math.min(1, dt * 3), w: wf.w, h: wf.h, boss: wf.boss } : wf;
      }
      if (focusSmooth) {
        tx = focusSmooth.x; ty = focusSmooth.y;
        const u = usable();
        const zf = Math.min((u.w * dpr) / focusSmooth.w, (u.h * dpr) / focusSmooth.h);
        const zi = Math.max(1, Math.floor(Math.min(zf / dpr, DIR_MAX_Z))) * dpr; // 너무 당기지 않게: 무리가 다 들어오는 정수 배율, 최대 DIR_MAX_Z
        tz = Math.max(zi, D.saved ? D.saved.z : 0); // 사용자가 원래 더 크게 보고 있었으면 그 배율 유지
      } else { tx = c.x; ty = c.y; }
      if (D.endAt && now > D.endAt) { D.mode = 'return'; D.followFn = null; focusSmooth = null; return; }
    } else {
      if (!f) { D.mode = D.saved ? 'return' : 'idle'; return; }
      tx = f.x; ty = f.y;
      // 둘러보기: 확대하지 않고 지금 배율 그대로 옮겨 가기만. 직접 누른 항목(goto)만 2배까지
      tz = c.z;
      if (D.mode === 'goto' && c.z < 2 * dpr * 0.99) tz = Math.round(2 * dpr);
      if (now > D.until) { D.mode = D.saved ? 'return' : 'idle'; D.followFn = null; if (D.mode === 'idle') D.saved = null; return; }
    }
  }
  const k = 1 - Math.exp(-dt * (D.mode === 'return' ? 1.8 : 2.2));
  c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
  c.z += (tz - c.z) * k * 0.85;
  if (Math.abs(tz - c.z) < 0.004) c.z = tz;
  c.x = Math.max(0, Math.min(MAP_W, c.x)); c.y = Math.max(0, Math.min(MAP_H, c.y));
  if (D.mode !== 'return') c.userZoomed = true; // 크기 재계산(resize)이 보던 곳을 덮어쓰지 않게
  syncLabel();
}
function syncLabel() {
  const el = document.getElementById('zoomLabel'), g = G();
  if (!el) return;
  const z = g.cam.z / (g.dpr || 1);
  el.textContent = `×${z >= 1 ? +z.toFixed(z % 1 ? 1 : 0) : z.toFixed(2)}`;
}

// ── 관전 카메라 버튼 ─────────────────────────────────────────────────
let btn = null;
function mountButton() {
  const g = G();
  if (btn || !g?.ui?.addIconButton) return;
  btn = g.ui.addIconButton({
    id: 'director', title: enabled ? '관전 카메라 · 켜짐' : '관전 카메라 · 꺼짐', icon: eyeIcon(enabled), order: 100,
    onClick: () => setDirector(!enabled)
  });
  btn.setActive?.(enabled);
  layout();
}
function setDirector(v) {
  enabled = !!v;
  try { localStorage.setItem(KEY_DIR, enabled ? '1' : '0'); } catch {}
  if (btn) { btn.setIcon(eyeIcon(enabled)); btn.setTitle(enabled ? '관전 카메라 · 켜짐' : '관전 카메라 · 꺼짐'); btn.setActive(enabled); }
  if (!enabled && director.mode !== 'idle' && director.mode !== 'goto') {
    // 끄면 원래 화면으로 부드럽게 돌아간다
    director.mode = director.saved ? 'return' : 'idle'; director.followFn = null;
  }
  push({ text: enabled ? '관전 카메라를 켰습니다' : '관전 카메라를 껐습니다', kind: 'info' });
}

// ── 관찰: 길드원 상태 · 습격 · 손님 · 사회 · 훈련 · 낮밤 ───────────────
const prev = new Map(); // id → { status, done, act }
let stateSeen = false;
const dnLabel = { day: '낮', dusk: '노을', night: '밤', dawn: '새벽' };
function onState(roster) {
  const g = G();
  if (!g) return;
  const seen = new Set();
  for (const a of roster || []) {
    seen.add(a.id);
    const m = g.members.get(a.id);
    if (!m) continue;
    const st = m.status;
    const done = a.runStatus === 'completed' || a.state === 'celebrating';
    const p = prev.get(a.id);
    const act = clip(g.actText ? g.actText({ ...m, status: 'working', leaving: false }) : (a.activity?.label || ''), 44);
    if (!p) { if (stateSeen) push({ text: `파티에 합류: ${clip(a.title || '새 의뢰', 36)}`, kind: 'join', memberId: a.id, notable: true }); }
    else {
      if (st !== p.status) {
        if (st === 'working') push({ text: `작업 시작: ${act}`, kind: 'work', memberId: a.id });
        else if (st === 'waiting') push({ text: `확인 필요: ${clip(a.title || act, 40)}`, kind: 'waiting', memberId: a.id, notable: true });
        else if (st === 'error') push({ text: `오류 발생: ${clip(a.activity?.detail || a.title || '', 40)}`, kind: 'error', memberId: a.id, notable: true });
        else if (st === 'rest' && !(done && !p.done)) push({ text: `쉬는 중으로 전환${p.status === 'working' ? ' (작업 종료)' : ''}`, kind: 'idle', memberId: a.id });
      }
      if (done && !p.done && st === 'rest') push({ text: `작업 완료: ${clip(a.title || '의뢰', 40)}`, kind: 'done', memberId: a.id, notable: true });
      else if (st === 'working' && p.status === 'working' && act !== p.act && act && p.act) push({ text: `작업 변경: ${act}`, kind: 'work', memberId: a.id });
    }
    prev.set(a.id, { status: st, done, act });
  }
  for (const id of [...prev.keys()]) if (!seen.has(id)) { const w = prev.get(id); prev.delete(id); if (stateSeen && w) push({ text: '파티에서 떠남', kind: 'idle' }); }
  stateSeen = true;
}

let wasWave = false, lastWave = null, waveStartAt = 0, bossSeen = false, killsPrev = null, killAcc = null, killAt = 0;
let guestPrev = new Map(), guestInit = false;
let evCamAt = 0, evCamDone = true;
let phasePrev = null, evPrev = null, socPrev = new Set(), trainPrev = new Map(), pollAt = 0, trainAt = 0, bossBoot = 0;
const EV_LABEL = { birthday: '팀 생일', invasion: '대침공', bonus: '보너스 타임', merchant: '떠돌이 상인', rain: '비', boss: '보스 습격', wolfPack: '늑대 무리', goldSlime: '황금 슬라임', migration: '몬스터 이동' };
const speciesName = (k) => { try { return G().play.species().find((s) => s.key === k)?.name || k; } catch { return k; } };
function lobbyCenter() {
  const W = G().WORLD, r = W?.rooms?.find((q) => q.id === 'lobby');
  return r ? { gx: (r.x0 + r.x1) / 2, gy: (r.y0 + r.y1) / 2 } : null;
}
// 아무 일도 없을 때: AMBIENT_GAP마다 길드원 한 명이나 방 하나를 천천히 비췄다가 돌아온다(배율은 그대로)
const AMBIENT_GAP = 22000;
let ambientLast = null;
function ambientVisit(now) {
  const g = G(), D = director;
  if (!enabled || D.mode !== 'idle' || userRecent(now) || g.play?.waveActive?.()) return;
  if (now < 10000 || now - Math.max(D.lastVisit, lastUser) < AMBIENT_GAP) return;
  let fn = null;
  const ms = [...(g.members?.values?.() || [])].filter((m) => Number.isFinite(m.x) && m.id !== ambientLast);
  const rooms = (g.WORLD?.rooms || []).filter((r) => r.id !== ambientLast && r.id !== 'gate');
  if (ms.length && (Math.random() < 0.6 || !rooms.length)) {
    const m = ms[(Math.random() * ms.length) | 0]; ambientLast = m.id;
    fn = locFn({ memberId: m.id });
  } else if (rooms.length) {
    const r = rooms[(Math.random() * rooms.length) | 0]; ambientLast = r.id;
    fn = locFn({ gx: (r.x0 + r.x1) / 2, gy: (r.y0 + r.y1) / 2 });
  }
  if (fn) D.visit(now, fn, rnd(5000, 7000));
  else D.lastVisit = now;
}
function observe(now) {
  const g = G(), P = g.play;
  // 습격
  if (P?.waveActive) {
    const active = !!P.waveActive();
    if (active) lastWave = P.wave || lastWave;
    if (active && !wasWave) {
      wasWave = true; bossSeen = false; waveStartAt = now; killsPrev = { ...(P.kills?.() || {}) };
      const n = lastWave?.queue?.length;
      push({ text: `몬스터 습격 시작${n ? ` · ${n}마리 접근` : ''}`, kind: 'wave', notable: false, ...(lobbyCenter() || {}) });
      if (enabled && !userRecent(now) && director.mode !== 'goto') director.startFollow(now, null, 0);
      cancelReactions('습격');
    } else if (active && !bossSeen && now - waveStartAt > 300 && (P.monsters?.() || []).some((m) => m.boss)) {
      bossSeen = true;
      push({ text: '보스 몬스터 출현!', kind: 'boss' });
    } else if (!active && wasWave) {
      wasWave = false;
      const w = lastWave;
      const killed = w?.killed || 0, fled = w?.fled || 0;
      flushKills(true);
      push({ text: `습격 종료 · ${killed}마리 퇴치${fled ? ` · ${fled}마리 도망` : ''}`, kind: killed ? 'done' : 'wave' });
      director.endFollow(now);
      if (killed > 0) scheduleCheer(now + 1800, killed);
    }
    // 처치 기록(종별 누적 차이) → 2초 단위로 묶어서 한 줄
    if (wasWave && P.kills) {
      const k = P.kills();
      for (const key of Object.keys(k)) {
        const d = (k[key] || 0) - (killsPrev?.[key] || 0);
        if (d > 0) { (killAcc ||= {})[key] = (killAcc[key] || 0) + d; if (!killAt) killAt = now + 2000; }
      }
      killsPrev = { ...k };
      if (killAt && now > killAt) flushKills();
    }
    // 큰 이벤트(습격이 아닌 것)
    const ev = P.activeEvent?.();
    const evName = ev?.name || null;
    if (evName !== evPrev) {
      if (evName && !String(evName).match(/^(wave|invasion)$/)) {
        const f = ev.focus, loc = f && Number.isFinite(f.gx) ? { gx: f.gx, gy: f.gy } : lobbyCenter();
        push({ text: `이벤트: ${ev.label || EV_LABEL[evName] || evName}`, kind: 'event', ...(loc || {}) });
        evCamAt = now; evCamDone = false;
      }
      evPrev = evName;
    }
    // 이벤트가 벌어지는 곳(focus)을 비추고 끝날 때까지(최대 10초) 머문다 — 넋 놓고 보게. focus가 없으면(화면 전체 효과) 넓게 둔다
    if (evName && !evCamDone && !String(evName).match(/^(wave|invasion)$/) && now - evCamAt < 4000) {
      const f = ev.focus;
      if (f && Number.isFinite(f.gx) && enabled && !P.waveActive() && (director.mode === 'idle' || director.mode === 'visit') && !userRecent(now)) {
        evCamDone = true;
        const fn = () => {
          const a = G().play?.activeEvent?.(), q = a?.focus && Number.isFinite(a.focus.gx) ? a.focus : f;
          const [x, y] = G().WORLD.toScreen(q.gx, q.gy); return { x, y };
        };
        const hold = Math.max(4000, Math.min(10000, (ev.leftMs || 7000) - 300));
        if (director.mode === 'visit') { director.followFn = fn; director.until = now + hold; director.lastVisit = now; } // 구경 중이면 돌아갈 자리는 그대로 두고 이벤트로 바로 넘어간다
        else director.visit(now, fn, hold);
      }
    }
  }
  ambientVisit(now);
  if (now < pollAt) return;
  pollAt = now + 400;
  // 손님
  const gl = g.guests?.list;
  if (gl) {
    const cur = new Map(gl.map((o) => [o.key, o.info?.name || o.key]));
    if (guestInit) {
      for (const [k, nm] of cur) if (!guestPrev.has(k)) push({ text: `손님 도착: ${nm}`, kind: 'guest' });
      for (const [k, nm] of guestPrev) if (!cur.has(k)) push({ text: `손님 퇴장: ${nm}`, kind: 'guest' });
    }
    guestPrev = cur; guestInit = true;
  }
  // 낮밤
  const ph = g.daynight?.phase?.();
  if (ph) { if (phasePrev && ph !== phasePrev) push({ text: `시간대 변화: ${dnLabel[ph] || ph}`, kind: 'time' }); phasePrev = ph; }
  // 사회 활동
  const sc = g.social?.scenes;
  if (sc) {
    const ids = new Set();
    for (const s of sc) {
      ids.add(s.id);
      if (!socPrev.has(s.id)) {
        const ms = (s.members || []).filter(Boolean);
        const names = ms.map((m) => { try { return g.charName(m.data); } catch { return ''; } }).filter(Boolean).join(', ');
        push({ text: `${s.def?.label || '교류'}: ${names}`, kind: 'social', memberId: ms[0]?.id, notable: false });
      }
    }
    socPrev = ids;
  }
  // 훈련 레벨업
  if (g.train?.level && now > trainAt) {
    trainAt = now + 1500;
    for (const m of g.members.values()) {
      const lv = g.train.level(m), p = trainPrev.get(m.id);
      if (p != null && lv > p) push({ text: `근력 Lv.${lv} 달성`, kind: 'level', memberId: m.id, notable: true });
      trainPrev.set(m.id, lv);
    }
  }
}
function flushKills(force) {
  if (!killAcc) { killAt = 0; return; }
  const txt = Object.entries(killAcc).map(([k, n]) => `${speciesName(k)} ×${n}`).join(', ');
  push({ text: `처치: ${txt}`, kind: 'kill' });
  killAcc = null; killAt = 0;
}

// ── 사건 뒤 반응: 습격을 막아내면 쉬는 길드원이 로비에 모여 환호 ───────────
let cheer = null, cheerDue = 0, cheerKills = 0, cheerSeq = 0;
const CHEER_LINES = ['막아냈다!', '수고했어!', '해냈다!', '다들 고생했어!', '만세!'];
const idle = (m, now) => m.status === 'rest' && !G().play?.injured?.(m) && !m.leaving && !m.held && !m._social && !m.forceAnim && m.fade >= 1 && now >= (m.celebrateUntil || 0);
function scheduleCheer(at, killed) { cheerDue = at; cheerKills = killed; }
function lobbyTiles() {
  const g = G(), W = g.WORLD;
  const tiles = W.roomTiles?.('lobby') || [];
  const taken = new Set(W.spots.map((s) => `${s.tx},${s.ty}`));
  const sp = W.spawn;
  const C = lobbyCenter();
  const cx = C?.gx ?? 0, cy = C?.gy ?? 0;
  return tiles.filter(([x, y]) => !taken.has(`${x},${y}`) && !(sp && x === sp.tx && y === sp.ty) && !g.reserved.has(`ov_${x}_${y}`))
    .sort((a, b) => Math.hypot(a[0] + .5 - cx, a[1] + .5 - cy) - Math.hypot(b[0] + .5 - cx, b[1] + .5 - cy));
}
function startCheer(now) {
  const g = G();
  if (cheer || !g.WORLD) return;
  const crew = [...g.members.values()].filter((m) => idle(m, now)).slice(0, 8);
  if (!crew.length) { push({ text: '습격을 막아냈지만 환호할 여유가 있는 팀원이 없습니다', kind: 'react' }); return; }
  const tiles = lobbyTiles();
  if (!tiles.length) return;
  const id = ++cheerSeq;
  const members = [];
  const rm = g.WORLD.rooms.find((q) => q.id === 'lobby');
  crew.forEach((m, i) => {
    const t = tiles[i];
    if (!t) return;
    const spot = { id: `feed_cheer_${id}_${i}`, kind: 'social', tx: t[0], ty: t[1], gx: t[0] + .5, gy: t[1] + .5, pose: 'stand', face: 'down', dir: i % 2 ? 'left' : 'right', lift: 0, room: 'lobby', act: null, after: null };
    if (m.spot && g.reserved.get(m.spot.id) === m.id && m.spot.id !== spot.id) g.reserved.delete(m.spot.id);
    g.reserved.set(spot.id, m.id);
    m.holdUntil = now + 45000;
    m.nextChat = now + 60000;
    g.sendTo(m, spot);
    members.push({ m, spot, st: 'walk' });
  });
  cheer = { id, members, born: now, start: 0, end: 0 };
  const C = lobbyCenter();
  push({ text: `습격을 막아냈다! ${members.length}명이 로비로 모이는 중`, kind: 'react', ...(C || {}), notable: false });
}
function updateCheer(now) {
  const g = G(), c = cheer;
  if (!c) return;
  for (const o of c.members) {
    const m = o.m;
    // 작업이 들어오거나 사라지면 그 사람은 보내 준다
    if (!g.members.has(m.id) || m.status !== 'rest' || m.leaving || m.held) { releaseOne(o, now); }
  }
  c.members = c.members.filter((o) => !o.gone);
  if (!c.members.length) { cheer = null; return; }
  const arrived = c.members.filter((o) => o.m.atSpot && o.m.spot === o.spot).length;
  if (!c.start && (arrived >= Math.ceil(c.members.length * 0.7) || now - c.born > 14000)) {
    c.start = now; c.end = now + 4200;
    const C = lobbyCenter();
    push({ text: `로비에서 다 같이 환호! (${arrived}명)`, kind: 'react', ...(C || {}), notable: false });
    c.members.forEach((o, i) => {
      const m = o.m;
      if (m.atSpot && m.spot === o.spot) { m.forceAnim = 'cheer'; o.anim = true; m.face = 'down'; }
      if (i < 4) m.chatter = { text: CHEER_LINES[(i + Math.floor(Math.random() * 3)) % CHEER_LINES.length], until: now + 2600 + i * 200 };
    });
  }
  if (c.start) {
    // 늦게 도착한 사람도 동작을 시작하게
    for (const o of c.members) if (!o.anim && o.m.atSpot && o.m.spot === o.spot) { o.m.forceAnim = 'cheer'; o.anim = true; }
    if (now > c.end) { for (const o of c.members) releaseOne(o, now, true); cheer = null; g.assignSpots(now); }
  }
}
function releaseOne(o, now, soft) {
  const g = G(), m = o.m;
  o.gone = true;
  if (o.anim && m.forceAnim === 'cheer') delete m.forceAnim;
  if (g.reserved.get(o.spot.id) === m.id) g.reserved.delete(o.spot.id);
  if (m.spot === o.spot) { m.spot = null; m.atSpot = false; }
  m.holdUntil = 0; m.nextChat = now + 6000;
  if (!soft) g.assignSpots(now);
}
function cancelReactions() {
  if (!cheer) return;
  const now = performance.now();
  for (const o of cheer.members) releaseOne(o, now, true);
  cheer = null; cheerDue = 0;
  G().assignSpots(now);
}

// ── 하이라이트(항목을 눌러 이동했을 때 길드원 둘레에 깜빡이는 모서리) ──────
function drawHL(t, now) {
  if (!lastHL) return;
  if (now > lastHL.until) { lastHL = null; return; }
  const g = G(), m = g.members.get(lastHL.id);
  if (!m) return;
  const ctx = g.ctx, u = g.CS || 2;
  const top = g.headTop(m) - 4 * u, bot = m.y + 3 * u, l = m.x - 11 * u, r = m.x + 11 * u;
  const pulse = Math.floor(t * 6) % 2, o = pulse * u;
  const al = Math.min(1, (lastHL.until - now) / 500);
  ctx.save();
  ctx.globalAlpha = al;
  const arm = 5 * u;
  const brk = (x, y, dx, dy, col) => { ctx.fillStyle = col; ctx.fillRect(Math.min(x, x + dx * arm), y - (dy < 0 ? u : 0), arm, u); ctx.fillRect(x - (dx > 0 ? 0 : u), Math.min(y, y + dy * arm), u, arm); };
  for (const [col, off] of [['#2a2420', u], ['#ffe27a', 0]]) {
    const L = l - o - off, R = r + o + off, T = top - o - off, B = bot + o + off;
    ctx.fillStyle = col;
    ctx.fillRect(L, T, arm, u); ctx.fillRect(L, T, u, arm);
    ctx.fillRect(R - arm + u, T, arm, u); ctx.fillRect(R, T, u, arm);
    ctx.fillRect(L, B, arm, u); ctx.fillRect(L, B - arm + u, u, arm);
    ctx.fillRect(R - arm + u, B, arm, u); ctx.fillRect(R, B - arm + u, u, arm);
  }
  void brk;
  ctx.restore();
}

// ── 플러그인 ─────────────────────────────────────────────────────────
let inited = false, hooked = false, layoutAt = 0;
function hookExternal() {
  const g = G();
  if (hooked || !g) return;
  hooked = true;
  // 다른 모듈이 GUILD.toast를 부르면 로그에도 남긴다(작업 시작·완료·오류는 onState에서 따로 잡으므로 중복 제외)
  const orig = g.toast;
  if (typeof orig === 'function') {
    g.toast = function (kind, a, head, body) {
      try { if (!['done', 'error', 'waiting', 'join'].includes(kind)) push({ text: [head, body].filter(Boolean).join(' · '), kind: kind === 'promo' ? 'level' : 'info', memberId: a?.id, notable: kind === 'promo' }); } catch {}
      return orig.apply(this, arguments);
    };
  }
  const cv = g.cv;
  cv?.addEventListener('pointermove', (e) => { if (e.buttons) stampUser(); }, true);
  cv?.addEventListener('wheel', stampUser, { capture: true, passive: true });
  cv?.addEventListener('touchmove', stampUser, { capture: true, passive: true });
  for (const id of ['zoomIn', 'zoomOut', 'zoomFit']) document.getElementById(id)?.addEventListener('click', stampUser, true);
  addEventListener('resize', layout);
}
function expose() {
  const g = G();
  if (!g) return;
  g.feed = { push, list, director: { on: () => enabled, set: setDirector, busy: () => director.busy(), mode: () => director.mode }, toggle: (v) => setExpanded(v ?? !expanded), cheer: () => startCheer(performance.now()) };
}
const plugin = {
  name: 'feed',
  update(dt, nowMs) {
    const g = G();
    if (!g?.WORLD) return;
    if (!inited) { inited = true; expose(); hookExternal(); }
    if (!uiReady && document.getElementById('stage')) buildUI();
    if (!btn) mountButton();
    if (uiReady && nowMs > layoutAt) { layoutAt = nowMs + 600; layout(); }
    observe(nowMs);
    if (cheerDue && nowMs > cheerDue && !g.play?.waveActive?.()) { cheerDue = 0; startCheer(nowMs); }
    updateCheer(nowMs);
    driveCamera(dt, nowMs);
  },
  drawWorld(t, nowMs) { drawHL(t, nowMs); },
  onState(roster) { if (G()) onState(roster); }
};
if (typeof window !== 'undefined') {
  addEventListener('guild:ui', () => mountButton());
}
export default plugin;
