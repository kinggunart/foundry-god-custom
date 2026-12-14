// 파티 명부 접기 플러그인. guild.js는 고치지 않고 window.GUILD와 화면 DOM만 쓴다.
// 데스크톱: 펼침 · 좁게(얼굴 띠) · 숨김 + 도트 손잡이. 모바일: 기본 접힘, 아래 시트로 열림(바깥 누르기·Esc로 닫힘).
// localStorage 'guild.hud.ledger' = 'open' | 'mini' | 'hidden' (데스크톱 마지막 상태)
const G = () => window.GUILD;
const $id = (id) => document.getElementById(id);
const MOBILE = () => innerWidth <= 760;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'guild.hud.ledger';

// 손으로 찍은 도트 아이콘(1배 캔버스 → 정수 배율)
function pix(rows) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d'); x.fillStyle = '#2a2420';
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'k') x.fillRect(i, j, 1, 1); }));
  return { url: c.toDataURL(), w: c.width, h: c.height };
}
const img = (ic, s = 2) => `<img src="${ic.url}" width="${ic.w * s}" height="${ic.h * s}" alt="">`;
const ICON = {
  chevL: pix(['...kk', '..kk.', '.kk..', 'kk...', '.kk..', '..kk.', '...kk']),
  chevR: pix(['kk...', '.kk..', '..kk.', '...kk', '..kk.', '.kk..', 'kk...']),
  x: pix(['kk.....kk', 'kkk...kkk', '.kkk.kkk.', '..kkkkk..', '...kkk...', '..kkkkk..', '.kkk.kkk.', 'kkk...kkk', 'kk.....kk'])
};
const levelOf = (xp) => 1 + Math.floor(Math.sqrt((xp || 0) / 20));
const RANK = { error: 0, waiting: 1, working: 2, rest: 3 };

const L = { state: 'open', mob: null, faces: '', strip: '' };
let started = false;

function start() {
  const panel = $id('panel');
  if (started || !panel) return;
  started = true;
  let d = null; try { d = localStorage.getItem(KEY); } catch {}
  L.state = ['open', 'mini', 'hidden'].includes(d) ? d : 'open';
  $id('ledgerHandle').onclick = () => setLedger(L.state === 'open' ? 'mini' : 'open');
  $id('ledgerFold').onclick = () => (MOBILE() ? mobileLedger(false) : setLedger('mini'));
  // guild.js의 토글을 대신한다(모바일 시트 열기/닫기 + 바탕)
  $id('panelToggle').onclick = () => mobileLedger(panel.classList.contains('closed'));
  $id('ledgerScrim').onclick = () => mobileLedger(false);
  $id('ledgerStrip').addEventListener('click', (e) => {
    const b = e.target.closest('.ls-mem');
    if (b) { try { G()?.focusMember(b.dataset.id, true); } catch {} renderStrip(true); return; }
    if (e.target.closest('.ls-head')) setLedger('open');
  });
  // 모바일: 시트 머리를 아래로 밀면 닫힌다
  const head = panel.querySelector('.panel-head');
  let sw = null;
  head?.addEventListener('pointerdown', (e) => { if (MOBILE()) sw = { y: e.clientY, id: e.pointerId }; });
  head?.addEventListener('pointermove', (e) => { if (sw && e.pointerId === sw.id && e.clientY - sw.y > 56) { sw = null; mobileLedger(false); } });
  const endSw = () => { sw = null; };
  head?.addEventListener('pointerup', endSw); head?.addEventListener('pointercancel', endSw);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && MOBILE() && !panel.classList.contains('closed')) mobileLedger(false); });
  addEventListener('resize', applyLedger);
  if (MOBILE()) panel.classList.add('closed');
  applyLedger();
  setInterval(() => renderStrip(), 2500);
}
function setLedger(st) {
  L.state = st;
  try { localStorage.setItem(KEY, st); } catch {}
  applyLedger();
}
function mobileLedger(open) {
  $id('panel').classList.toggle('closed', !open);
  applyLedger();
}
function applyLedger() {
  const panel = $id('panel');
  const mob = MOBILE();
  if (L.mob !== null && mob && !L.mob) panel.classList.add('closed'); // 넓은 화면 → 좁은 화면: 접어서 시작
  L.mob = mob;
  const mini = !mob && L.state === 'mini', hid = !mob && L.state === 'hidden';
  panel.classList.toggle('ledger-mini', mini); panel.classList.toggle('ledger-hidden', hid);
  document.body.classList.toggle('ledger-mini', mini); document.body.classList.toggle('ledger-hidden', hid);
  const h = $id('ledgerHandle'), open = L.state === 'open';
  h.setAttribute('aria-expanded', String(open));
  h.title = open ? '파티 명부 접기' : '파티 명부 펼치기'; h.setAttribute('aria-label', h.title);
  if (h.dataset.ic !== (open ? 'r' : 'l')) { h.querySelector('.lh-ico').innerHTML = img(open ? ICON.chevR : ICON.chevL); h.dataset.ic = open ? 'r' : 'l'; }
  const f = $id('ledgerFold');
  if (f.dataset.ic !== (mob ? 'x' : 'r')) {
    f.querySelector('.lh-ico').innerHTML = img(mob ? ICON.x : ICON.chevR);
    f.title = mob ? '닫기' : '접기'; f.setAttribute('aria-label', mob ? '파티 명부 닫기' : '파티 명부 접기');
    f.dataset.ic = mob ? 'x' : 'r';
  }
  $id('ledgerScrim').hidden = !(mob && !panel.classList.contains('closed'));
  $id('panelToggle').setAttribute('aria-expanded', String(!panel.classList.contains('closed')));
  renderStrip();
}
function renderStrip(force) {
  const g = G();
  if (!g?.members || !started) return;
  const recs = g.growth?.() || {};
  const list = (g.roster?.() || []).map((a) => ({ a, m: g.members.get(a.id) })).filter((x) => x.m && !x.m.leaving);
  if (!MOBILE() && L.state === 'mini') {
    const fid = document.querySelector('#members .card.focus')?.dataset.id;
    const html = `<div class="ls-head" title="파티 명부 펼치기">명부<b>${list.length}</b></div>` + list.map(({ a, m }) => {
      const chip = g.STATUS_CHIP?.[g.chipKey?.(m)]?.[1] || '';
      const name = g.charName ? g.charName(a) : a.id;
      return `<button type="button" class="ls-mem st-${esc(m.status)}${fid === a.id ? ' focus' : ''}" data-id="${esc(a.id)}" title="${esc(name)} · ${esc(chip)}" aria-label="${esc(name)} ${esc(chip)}"><span class="portrait r-${esc(m.race)}" style="${g.portraitStyle?.(m.key, 44) || ''}"></span><i class="ls-st ${esc(m.status)}"></i><b class="ls-lv">${levelOf(recs[a.id]?.xp)}</b></button>`;
    }).join('');
    if (force || html !== L.strip) { $id('ledgerStrip').innerHTML = html; L.strip = html; }
  }
  if (MOBILE()) {
    const top = [...list].sort((x, y) => (RANK[x.m.status] ?? 3) - (RANK[y.m.status] ?? 3)).slice(0, 4);
    const html = top.map(({ m }) => `<span class="portrait r-${esc(m.race)}" style="${g.portraitStyle?.(m.key, 20) || ''}"></span>`).join('');
    if (html !== L.faces) { $id('ledgerTabFaces').innerHTML = html; L.faces = html; }
  }
}

if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start, { once: true }); else start();

export default {
  name: 'ledger',
  onState() { renderStrip(); }
};
