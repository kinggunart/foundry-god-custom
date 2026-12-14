// HUD 플러그인: 파티 명부 접기 · 효과음/배경음악(WebAudio로 직접 합성, 외부 소리 파일 없음) · 설정 팝업 · 저장 내보내기/불러오기/초기화.
// guild.js는 고치지 않는다. window.GUILD 핸들과 화면 DOM만 읽는다. 다른 모듈은 GUILD.sound.play(이름)으로 소리를 낼 수 있다.
// 소리는 처음엔 꺼져 있다. 사용자가 스피커(또는 설정)에서 켜야 나고, 켜 둔 사람은 다음 방문 때 첫 클릭/키 입력에서 다시 살아난다.
// 그림 규칙: 손으로 찍은 도트 격자를 1배 캔버스에 그린 뒤 정수 배율로만 키운다. 이모지·보라색·나무틀 없음.
//
// localStorage
//   guild.hud         설정 { sound, vol, bgm, bgmVol, motion, ledger }
//   guild.hud.ledger  데스크톱 명부 마지막 상태 'open' | 'mini' | 'hidden'
// 저장 파일에 담는 키: 'guild.' · 'guild_'로 시작하는 모든 키 + 길드원 레벨(foundry_character_growth_v1, foundry_demo_growth_v1).
//   코드에서 찾은 키: guild.ore · guild.coin · guild.gear · guild.inv · guild.dex · guild.petItems · guild.affection · guild.social
//   · guild_class_v1 · guild_done_v1 · guild_names_v1 (+ demo_ 판) · guild.hud · guild.hud.ledger. 새 모듈 키도 접두어로 자동 포함.

const G = () => window.GUILD;
const $id = (id) => document.getElementById(id);
const MOBILE = () => innerWidth <= 760;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

if (!document.querySelector('link[data-hud-css]')) {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = '/guild/hud.css'; l.dataset.hudCss = '1';
  document.head.appendChild(l);
}

// ── 설정 ─────────────────────────────────────────────────────────────
const SET_KEY = 'guild.hud', LEDGER_KEY = 'guild.hud.ledger';
const GROWTH_KEYS = ['foundry_character_growth_v1', 'foundry_demo_growth_v1'];
const DEF = { sound: false, vol: 6, bgm: true, bgmVol: 4, motion: 'auto', ledger: 'remember' };
const S = (() => {
  try { const v = JSON.parse(localStorage.getItem(SET_KEY) || 'null'); if (v && typeof v === 'object') return { ...DEF, ...v }; } catch {}
  return { ...DEF };
})();
S.vol = clamp(S.vol | 0, 0, 10); S.bgmVol = clamp(S.bgmVol | 0, 0, 10);
const saveSet = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(S)); } catch {} };

// ── 도트 아이콘 ──────────────────────────────────────────────────────
const PAL = { k: '#2a2420', g: '#9aa3b2', G: '#646b7a', h: '#d7dde6', w: '#f9f4e6', r: '#b3302a', y: '#f2c14e', s: '#f1e9d4' };
function pix(rows, pal = PAL) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length)); c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return { url: c.toDataURL(), w: c.width, h: c.height, cv: c };
}
const img = (ic, s = 2) => `<img src="${ic.url}" width="${ic.w * s}" height="${ic.h * s}" alt="">`;
const ICON = {
  gear: pix([
    '.....kkk.....',
    '..k..khk..k..',
    '.khk.khk.kgk.',
    '..khkkhgkgk..',
    '...khhgggk...',
    'kkkhgkkkgGkkk',
    'khhggk.kgGGGk',
    'kkkggkkkGGkkk',
    '...kgggGGk...',
    '..kgkkGkkGk..',
    '.kgk.kGk.kGk.',
    '..k..kGk..k..',
    '.....kkk.....'
  ]),
  spkOn: pix([
    '....kk......',
    '...khk......',
    'kkkhgk...k..',
    'khhggk.k..k.',
    'khgggk..k.k.',
    'khgggk..k.k.',
    'kGGggk.k..k.',
    'kkkGgk...k..',
    '...kGk......',
    '....kk......'
  ]),
  spkOff: pix([
    '....kk......',
    '...khk......',
    'kkkhgk......',
    'khhggk.r..r.',
    'khgggk..rr..',
    'khgggk..rr..',
    'kGGggk.r..r.',
    'kkkGgk......',
    '...kGk......',
    '....kk......'
  ]),
  chevL: pix(['...kk', '..kk.', '.kk..', 'kk...', '.kk..', '..kk.', '...kk']),
  chevR: pix(['kk...', '.kk..', '..kk.', '...kk', '..kk.', '.kk..', 'kk...']),
  x: pix([
    'kk.....kk',
    'kkk...kkk',
    '.kkk.kkk.',
    '..kkkkk..',
    '...kkk...',
    '..kkkkk..',
    '.kkk.kkk.',
    'kkk...kkk',
    'kk.....kk'
  ]),
  down: pix([
    '...kkk...',
    '...kwk...',
    '...kwk...',
    'kkkkwkkkk',
    '.kwwwwwk.',
    '..kwwwk..',
    '...kwk...',
    'k...k...k',
    'k.......k',
    'kkkkkkkkk'
  ]),
  up: pix([
    '....k....',
    '...kwk...',
    '..kwwwk..',
    '.kwwwwwk.',
    'kkkkwkkkk',
    '...kwk...',
    '...kwk...',
    'k..kkk..k',
    'k.......k',
    'kkkkkkkkk'
  ])
};

// ── 소리: WebAudio 합성 ──────────────────────────────────────────────
const A = { ctx: null, master: null, sfx: null, bgm: null, noise: null, last: {} };
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
function ensureCtx() {
  if (A.ctx) return A.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const c = new AC();
  const master = c.createGain(); master.gain.value = 0;
  // 귀가 편하게: 높은 소리를 살짝 깎고(저역 통과), 겹쳐도 튀지 않게 눌러 준다
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.Q.value = 0.4;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.25;
  const sfx = c.createGain(), bgm = c.createGain(); bgm.gain.value = 0;
  sfx.connect(lp); bgm.connect(lp); lp.connect(comp); comp.connect(master); master.connect(c.destination);
  const nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  Object.assign(A, { ctx: c, master, sfx, bgm, noise: nb });
  return c;
}
const curve = (v) => (v / 10) ** 1.6;
function applyVolumes() {
  if (!A.ctx) return;
  const t = A.ctx.currentTime;
  A.master.gain.setTargetAtTime(S.sound ? curve(S.vol) * 0.8 : 0, t, 0.05);
  A.bgm.gain.setTargetAtTime(S.sound && S.bgm ? curve(S.bgmVol) * 0.6 : 0, t, 0.4);
}
function tone(t, { f, f2, dur = 0.12, type = 'triangle', vol = 0.1, a = 0.004, dest }) {
  const c = A.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.9);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || A.sfx);
  o.start(t); o.stop(t + dur + 0.03);
}
function hiss(t, { dur = 0.06, vol = 0.08, f = 1500, f2, q = 0.8, type = 'bandpass', dest }) {
  const c = A.ctx, s = c.createBufferSource(), bf = c.createBiquadFilter(), g = c.createGain();
  s.buffer = A.noise;
  bf.type = type; bf.Q.value = q; bf.frequency.setValueAtTime(f, t);
  if (f2) bf.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bf); bf.connect(g); g.connect(dest || A.sfx);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}
const arp = (t, notes, step, o) => notes.forEach((n, i) => tone(t + i * step, { ...o, f: midi(n) }));

// 효과음 목록. 각 [최소 간격(ms), 합성]
const SFX = {
  click: [35, (t) => tone(t, { f: 1320, f2: 990, dur: 0.045, vol: 0.09 })],
  toggle: [60, (t) => { tone(t, { f: midi(76), dur: 0.05, vol: 0.08 }); tone(t + 0.05, { f: midi(83), dur: 0.07, vol: 0.08 }); }],
  open: [80, (t) => { tone(t, { f: midi(72), dur: 0.07, vol: 0.09 }); tone(t + 0.06, { f: midi(79), dur: 0.11, vol: 0.09 }); }],
  close: [80, (t) => { tone(t, { f: midi(79), dur: 0.06, vol: 0.08 }); tone(t + 0.05, { f: midi(72), dur: 0.1, vol: 0.08 }); }],
  coin: [80, (t) => {
    tone(t, { f: midi(83), dur: 0.07, type: 'square', vol: 0.035 }); tone(t, { f: midi(83), dur: 0.07, vol: 0.05 });
    tone(t + 0.07, { f: midi(88), dur: 0.24, type: 'square', vol: 0.035 }); tone(t + 0.07, { f: midi(88), dur: 0.26, vol: 0.05 });
  }],
  ore: [90, (t) => { tone(t, { f: midi(76), f2: midi(73), dur: 0.07, vol: 0.08 }); hiss(t, { dur: 0.03, vol: 0.035, f: 3200, type: 'highpass' }); }],
  hit: [45, (t) => { hiss(t, { dur: 0.09, vol: 0.13, f: 900, f2: 300 }); tone(t, { f: 220, f2: 110, dur: 0.1, vol: 0.1 }); }],
  pop: [60, (t) => {
    tone(t, { f: 330, f2: 990, dur: 0.12, type: 'sine', vol: 0.12 });
    tone(t + 0.09, { f: midi(84), dur: 0.08, vol: 0.05 }); tone(t + 0.15, { f: midi(91), dur: 0.12, vol: 0.04 });
  }],
  levelup: [600, (t) => {
    arp(t, [72, 76, 79, 84], 0.075, { dur: 0.14, vol: 0.09 });
    tone(t + 0.3, { f: midi(88), dur: 0.5, vol: 0.08 }); tone(t + 0.3, { f: midi(76), dur: 0.5, type: 'sine', vol: 0.05 });
    tone(t, { f: midi(48), dur: 0.6, type: 'sine', vol: 0.06 });
  }],
  achieve: [700, (t) => {
    [[84, 0], [88, 0.12], [91, 0.24], [96, 0.36]].forEach(([n, d], i) => {
      tone(t + d, { f: midi(n), dur: i === 3 ? 0.9 : 0.5, type: 'sine', vol: 0.08 });
      tone(t + d, { f: midi(n + 12), dur: 0.25, type: 'sine', vol: 0.015 });
    });
  }],
  door: [900, (t) => {
    [0, 0.15].forEach((d, i) => { hiss(t + d, { dur: 0.1, vol: i ? 0.1 : 0.14, f: 420, type: 'lowpass' }); tone(t + d, { f: 130, f2: 85, dur: 0.09, type: 'sine', vol: 0.09 }); });
  }],
  step: [90, (t) => hiss(t, { dur: 0.04, vol: 0.05, f: 650, type: 'lowpass' })],
  squeak: [250, (t) => { tone(t, { f: 1400, f2: 2100, dur: 0.07, type: 'sine', vol: 0.07 }); tone(t + 0.08, { f: 1900, f2: 1500, dur: 0.08, type: 'sine', vol: 0.06 }); }],
  fanfare: [900, (t) => {
    const mel = [[72, 0, 0.1], [76, 0.1, 0.1], [79, 0.2, 0.1], [84, 0.3, 0.22], [79, 0.55, 0.1], [84, 0.66, 0.5]];
    mel.forEach(([n, d, len]) => { tone(t + d, { f: midi(n), dur: len + 0.05, vol: 0.085 }); tone(t + d, { f: midi(n - 12), dur: len, type: 'square', vol: 0.018 }); });
    [[48, 0], [55, 0.3], [60, 0.66]].forEach(([n, d]) => tone(t + d, { f: midi(n), dur: 0.3, type: 'sine', vol: 0.08 }));
  }],
  error: [400, (t) => {
    tone(t, { f: midi(64), dur: 0.09, type: 'square', vol: 0.03 }); tone(t, { f: midi(64), dur: 0.09, vol: 0.06 });
    tone(t + 0.11, { f: midi(59), dur: 0.18, type: 'square', vol: 0.03 }); tone(t + 0.11, { f: midi(59), dur: 0.18, vol: 0.06 });
  }],
  notify: [400, (t) => { tone(t, { f: midi(81), dur: 0.14, type: 'sine', vol: 0.07 }); tone(t + 0.1, { f: midi(86), dur: 0.3, type: 'sine', vol: 0.06 }); }],
  wave: [1500, (t) => {
    hiss(t, { dur: 0.16, vol: 0.1, f: 300, type: 'lowpass' });
    tone(t, { f: midi(55), dur: 0.2, vol: 0.08 }); tone(t + 0.18, { f: midi(60), dur: 0.36, vol: 0.08 });
  }],
  enhance: [300, (t) => { arp(t, [79, 84, 88], 0.06, { dur: 0.12, vol: 0.08 }); tone(t + 0.18, { f: midi(91), dur: 0.35, type: 'sine', vol: 0.07 }); }],
  fail: [300, (t) => tone(t, { f: midi(67), f2: midi(55), dur: 0.32, vol: 0.08 })]
};
let voices = 0;
function play(name) {
  if (!S.sound || !A.ctx || A.ctx.state !== 'running') return false;
  const def = SFX[name];
  if (!def) return false;
  const now = performance.now();
  if (now - (A.last[name] || 0) < def[0]) return false;
  if (voices > 14) return false;
  A.last[name] = now; voices++;
  setTimeout(() => { voices--; }, 300);
  try { def[1](A.ctx.currentTime + 0.01); } catch (err) { console.warn('효과음 오류', name, err); }
  return true;
}
function unlock() {
  if (!S.sound) return;
  const c = ensureCtx();
  if (!c) return;
  if (c.state === 'suspended' && !document.hidden) c.resume().then(() => { applyVolumes(); syncBgm(); }).catch(() => {});
  applyVolumes(); syncBgm();
}

// ── 배경음악: 낮은 밝은 오르골, 밤은 느린 사인파. 4마디 화음 진행 위에 4마디 선율을 만들어 두 번 반복 ──
const MOODS = {
  day: { bpm: 92, chords: [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M']], scale: [0, 2, 4, 7, 9], leadBase: 72, lead: 'triangle', leadP: 0.5, len: 1.6 },
  night: { bpm: 64, chords: [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], scale: [0, 2, 4, 7, 9], leadBase: 69, lead: 'sine', leadP: 0.3, len: 3 }
};
const TONES = { M: [0, 4, 7], m: [0, 3, 7] };
const B = { timer: 0, next: 0, step: 0, mood: 'day', phrase: [], playing: false };
function isNight() {
  try { const v = G()?.daynight?.isNight?.(); if (typeof v === 'boolean') return v; } catch {}
  const h = new Date().getHours();
  return h >= 19 || h < 6;
}
function scaleNotes(M) {
  const out = [];
  for (let o = -12; o <= 12; o += 12) for (const p of M.scale) out.push(M.leadBase - (M.leadBase % 12) + p + o);
  return out.filter((n) => n >= M.leadBase - 7 && n <= M.leadBase + 12).sort((a, b) => a - b);
}
function makePhrase(M) {
  const notes = scaleNotes(M);
  let idx = Math.floor(notes.length / 2);
  const ph = [];
  for (let i = 0; i < 32; i++) {
    const s = i % 8, strong = s === 0 || s === 4;
    const p = strong ? M.leadP + 0.3 : (s % 2 ? M.leadP * 0.5 : M.leadP);
    if (Math.random() > p || (M === MOODS.night && s % 2)) { ph.push(null); continue; }
    idx = clamp(idx + Math.round((Math.random() - 0.5) * 3.2), 0, notes.length - 1);
    let n = notes[idx];
    if (strong) { // 센박은 화음 음에 붙인다
      const [root, q] = M.chords[Math.floor(i / 8) % 4];
      const ok = TONES[q].map((x) => (root + x) % 12);
      let best = n, bd = 99;
      for (const c of notes) { if (ok.includes(c % 12) && Math.abs(c - n) < bd) { bd = Math.abs(c - n); best = c; } }
      n = best; idx = notes.indexOf(n);
    }
    ph.push(n);
  }
  // 마지막 마디는 으뜸음으로 맺는다
  ph[24] = M.chords[3][0] + 24 + 7; ph[28] = ph[30] = null;
  ph[31] = null;
  return ph;
}
function bgmStep(i, t) {
  const M = MOODS[B.mood], sd = 60 / M.bpm / 2, s = i % 8, bar = Math.floor(i / 8);
  if (s === 0 && bar % 8 === 0) B.phrase = makePhrase(M);
  const [root, q] = M.chords[bar % 4], tn = TONES[q], out = A.bgm;
  if (B.mood === 'day') {
    if (s === 0) tone(t, { f: midi(root), dur: sd * 3, vol: 0.09, dest: out });
    if (s === 4) tone(t, { f: midi(root + 7), dur: sd * 2, vol: 0.07, dest: out });
    if (s === 6) tone(t, { f: midi(root + 12), dur: sd * 1.5, vol: 0.05, dest: out });
    const an = root + 24 + tn[s % 3] + (s >= 3 && s < 6 ? 12 : 0);
    tone(t, { f: midi(an), dur: sd * 1.4, vol: 0.022, dest: out });
    if (s === 0) tone(t, { f: 120, f2: 50, dur: 0.12, type: 'sine', vol: 0.06, dest: out });
    if (s % 2) hiss(t, { dur: 0.03, vol: 0.01, f: 7000, type: 'highpass', dest: out });
  } else {
    if (s === 0) tone(t, { f: midi(root), dur: sd * 7, type: 'sine', vol: 0.08, a: 0.06, dest: out });
    if (s === 4) tone(t, { f: midi(root + 7), dur: sd * 3.5, type: 'sine', vol: 0.045, a: 0.05, dest: out });
    if (s % 4 === 0) for (const x of tn) tone(t, { f: midi(root + 24 + x), dur: sd * 4.5, type: 'sine', vol: 0.016, a: 0.18, dest: out });
    if (Math.random() < 0.07) tone(t, { f: midi(96 + M.scale[Math.floor(Math.random() * 5)]), dur: 0.6, type: 'sine', vol: 0.01, dest: out });
  }
  const n = B.phrase[(bar % 4) * 8 + s];
  if (n != null) {
    const v = bar % 8 >= 4 && s === 7 ? null : n; // 두 번째 반복은 끝을 살짝 비운다
    if (v != null) tone(t, { f: midi(v), dur: sd * M.len, type: M.lead, vol: B.mood === 'day' ? 0.045 : 0.04, a: B.mood === 'day' ? 0.006 : 0.03, dest: out });
  }
}
function bgmTick() {
  const c = A.ctx;
  if (!c || c.state !== 'running') return;
  while (B.next < c.currentTime + 0.25) {
    if (B.step % 8 === 0) { // 마디 첫 박에서 낮/밤 분위기 확인
      const want = isNight() ? 'night' : 'day';
      if (want !== B.mood) { B.mood = want; B.step = 0; updateMoodNote(); }
    }
    bgmStep(B.step, B.next);
    B.next += 60 / MOODS[B.mood].bpm / 2;
    B.step++;
  }
}
function syncBgm() {
  const want = !!(S.sound && S.bgm && S.bgmVol > 0 && A.ctx && A.ctx.state === 'running' && !document.hidden);
  if (want && !B.playing) {
    B.playing = true; B.mood = isNight() ? 'night' : 'day'; B.step = 0; B.next = A.ctx.currentTime + 0.15;
    B.timer = setInterval(bgmTick, 60);
  } else if (!want && B.playing) {
    B.playing = false; clearInterval(B.timer);
  }
  applyVolumes();
  updateMoodNote();
}
document.addEventListener('visibilitychange', () => {
  if (!A.ctx) return;
  if (document.hidden) { syncBgm(); A.ctx.suspend().catch(() => {}); }
  else if (S.sound) A.ctx.resume().then(syncBgm).catch(() => {});
});
// 소리를 켜 둔 사람: 브라우저가 몸짓을 요구하므로 첫 클릭/키 입력에서 깨운다
addEventListener('pointerdown', unlock, true);
addEventListener('keydown', unlock, true);
// 화면 버튼 클릭음(내 버튼은 data-nosfx로 따로 낸다)
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button');
  if (!b || b.closest('[data-nosfx]') || b.disabled) return;
  play('click');
}, true);

function setSound(on) {
  S.sound = !!on; saveSet();
  if (S.sound) { ensureCtx(); unlock(); }
  applyVolumes(); syncBgm(); renderBtns(); renderPop();
  if (S.sound) setTimeout(() => play('toggle'), 30);
}

// ── 사건 엿보기: 남의 파일을 고치지 않고 값의 변화를 보고 소리를 낸다 ──
const W = { bank: null, mons: new Map(), wave: null, levels: new Map(), rosterN: null, petCard: new WeakMap(), at: 0 };
const levelOf = (xp) => 1 + Math.floor(Math.sqrt((xp || 0) / 20));
function watch(nowMs) {
  if (nowMs - W.at < 90) return;
  W.at = nowMs;
  const g = G(), p = g?.play;
  if (p) {
    const b = p.bank;
    if (b && W.bank) {
      if (b.coin > W.bank.coin) play('coin');
      else if (b.ore > W.bank.ore) play('ore');
    }
    if (b) W.bank = { coin: b.coin, ore: b.ore };
    const live = p.monsters?.() || [];
    const seen = new Set();
    for (const m of live) {
      seen.add(m);
      const prev = W.mons.get(m);
      if (prev != null && m.hp < prev) play('hit');
      W.mons.set(m, m.hp);
    }
    for (const m of W.mons.keys()) if (!seen.has(m)) { W.mons.delete(m); play('pop'); }
    const wv = p.wave;
    if (typeof wv === 'number') { if (W.wave != null && wv > W.wave) play('wave'); W.wave = wv; }
  }
  const pets = g?.pets?.list;
  if (Array.isArray(pets)) for (const pt of pets) {
    const c = pt.card || 0, prev = W.petCard.get(pt);
    if (prev != null && c > prev + 500) play('squeak');
    W.petCard.set(pt, c);
  }
}
function watchState(roster) {
  const g = G();
  const recs = g?.growth?.() || {};
  let up = false;
  for (const a of roster || []) {
    const lv = levelOf(recs[a.id]?.xp);
    const prev = W.levels.get(a.id);
    if (prev != null && lv > prev) up = true;
    W.levels.set(a.id, lv);
  }
  if (up) play('levelup');
  const n = (roster || []).length;
  if (W.rosterN != null && n !== W.rosterN) play('door');
  W.rosterN = n;
}
// 알림 쪽지(의뢰 완료·오류·확인 요청)와 상점 도감 등록·강화 도장
function observeDom() {
  const toasts = $id('toasts');
  if (toasts) new MutationObserver((list) => {
    for (const r of list) for (const n of r.addedNodes) {
      if (!(n instanceof Element) || !n.classList.contains('toast')) continue;
      if (n.classList.contains('done')) play('fanfare');
      else if (n.classList.contains('error')) play('error');
      else if (n.classList.contains('waiting')) play('notify');
    }
  }).observe(toasts, { childList: true });
  const stage = $id('stage');
  if (stage) new MutationObserver((list) => {
    for (const r of list) {
      const el = r.target;
      if (!(el instanceof Element) || !el.classList.contains('in')) continue;
      if (el.classList.contains('shp-dxt')) play('achieve');
      else if (el.classList.contains('shp-stamp')) play(el.classList.contains('fail') ? 'fail' : 'enhance');
    }
  }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
}

// ── 파티 명부 접기 ───────────────────────────────────────────────────
const L = { state: 'open', mob: null, faces: '', strip: '' };
function ledgerStart() {
  const d = S.ledger === 'remember' ? localStorage.getItem(LEDGER_KEY) : S.ledger;
  L.state = ['open', 'mini', 'hidden'].includes(d) ? d : 'open';
  const panel = $id('panel');
  if (!panel) return;
  $id('ledgerHandle')?.setAttribute('data-nosfx', '');
  $id('ledgerFold')?.setAttribute('data-nosfx', '');
  $id('panelToggle')?.setAttribute('data-nosfx', '');
  if ($id('ledgerHandle')) $id('ledgerHandle').onclick = () => setLedger(L.state === 'open' ? 'mini' : 'open');
  if ($id('ledgerFold')) $id('ledgerFold').onclick = () => (MOBILE() ? mobileLedger(false) : setLedger('mini'));
  // guild.js의 토글을 대신한다(모바일 시트 열기/닫기 + 바탕 + 소리)
  if ($id('panelToggle')) $id('panelToggle').onclick = () => mobileLedger(panel.classList.contains('closed'));
  if ($id('ledgerScrim')) $id('ledgerScrim').onclick = () => mobileLedger(false);
  $id('ledgerStrip')?.addEventListener('click', (e) => {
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
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && MOBILE() && !panel.classList.contains('closed') && !pop.open) mobileLedger(false); });
  addEventListener('resize', applyLedger);
  if (MOBILE()) panel.classList.add('closed');
  applyLedger();
}
function setLedger(st) {
  L.state = st;
  try { localStorage.setItem(LEDGER_KEY, st); } catch {}
  play(st === 'open' ? 'open' : 'close');
  applyLedger();
}
function mobileLedger(open) {
  const panel = $id('panel');
  panel.classList.toggle('closed', !open);
  $id('panelToggle')?.setAttribute('aria-expanded', String(open));
  play(open ? 'open' : 'close');
  applyLedger();
}
function applyLedger() {
  const panel = $id('panel');
  if (!panel) return;
  const mob = MOBILE();
  if (L.mob !== null && mob && !L.mob) panel.classList.add('closed'); // 넓은 화면 → 좁은 화면: 접어서 시작
  L.mob = mob;
  const mini = !mob && L.state === 'mini', hid = !mob && L.state === 'hidden';
  panel.classList.toggle('ledger-mini', mini); panel.classList.toggle('ledger-hidden', hid);
  document.body.classList.toggle('ledger-mini', mini); document.body.classList.toggle('ledger-hidden', hid);
  const h = $id('ledgerHandle');
  if (h) {
    const open = L.state === 'open';
    h.setAttribute('aria-expanded', String(open));
    h.title = h.ariaLabel = open ? '파티 명부 접기' : '파티 명부 펼치기';
    const ic = open ? ICON.chevR : ICON.chevL;
    if (h.dataset.ic !== (open ? 'r' : 'l')) { h.querySelector('.lh-ico').innerHTML = img(ic, 2); h.dataset.ic = open ? 'r' : 'l'; }
  }
  const f = $id('ledgerFold');
  if (f && f.dataset.ic !== (mob ? 'x' : 'r')) {
    f.querySelector('.lh-ico').innerHTML = mob ? img(ICON.x, 2) : img(ICON.chevR, 2);
    f.title = mob ? '닫기' : '접기'; f.setAttribute('aria-label', mob ? '파티 명부 닫기' : '파티 명부 접기');
    f.dataset.ic = mob ? 'x' : 'r';
  }
  const sc = $id('ledgerScrim');
  if (sc) sc.hidden = !(mob && !panel.classList.contains('closed'));
  $id('panelToggle')?.setAttribute('aria-expanded', String(!panel.classList.contains('closed')));
  renderStrip();
  placeBtns();
}
const RANK = { error: 0, waiting: 1, working: 2, rest: 3 };
function renderStrip(force) {
  const g = G();
  if (!g?.members) return;
  const recs = g.growth?.() || {};
  const list = (g.roster?.() || []).map((a) => ({ a, m: g.members.get(a.id) })).filter((x) => x.m && !x.m.leaving);
  const mob = MOBILE();
  if (!mob && L.state === 'mini') {
    const fid = document.querySelector('#members .card.focus')?.dataset.id;
    const html = `<div class="ls-head" title="파티 명부 펼치기">명부<b>${list.length}</b></div>` + list.map(({ a, m }) => {
      const chip = g.STATUS_CHIP?.[g.chipKey?.(m)]?.[1] || '';
      const name = g.charName ? g.charName(a) : a.id;
      return `<button type="button" class="ls-mem st-${esc(m.status)}${fid === a.id ? ' focus' : ''}" data-id="${esc(a.id)}" title="${esc(name)} · ${esc(chip)}" aria-label="${esc(name)} ${esc(chip)}"><span class="portrait r-${esc(m.race)}" style="${g.portraitStyle?.(m.key, 44) || ''}"></span><i class="ls-st ${esc(m.status)}"></i><b class="ls-lv">${levelOf(recs[a.id]?.xp)}</b></button>`;
    }).join('');
    if (force || html !== L.strip) { $id('ledgerStrip').innerHTML = html; L.strip = html; }
  }
  if (mob) {
    const top = [...list].sort((x, y) => (RANK[x.m.status] ?? 3) - (RANK[y.m.status] ?? 3)).slice(0, 4);
    const html = top.map(({ m }) => `<span class="portrait r-${esc(m.race)}" style="${g.portraitStyle?.(m.key, 20) || ''}"></span>`).join('');
    if (html !== L.faces) { $id('ledgerTabFaces').innerHTML = html; L.faces = html; }
  }
}

// ── 네모 버튼: 소리 · 설정 ───────────────────────────────────────────
// 기본은 shop.js의 공용 아이콘 줄(GUILD.ui.addIconButton)에 붙인다. 상점 모듈이 없을 때만 아래 자체 버튼을 쓴다.
let mode = null; // 'ui' | 'own'
const UIH = {};
function useUi(ui) {
  if (mode === 'ui' || !ui?.addIconButton) return;
  mode = 'ui';
  btns.remove();
  UIH.mute = ui.addIconButton({ id: 'hud-sound', title: '소리 켜기', icon: ICON.spkOff.cv, order: 100, onClick: () => setSound(!S.sound) });
  UIH.gear = ui.addIconButton({ id: 'hud-gear', title: '설정', icon: ICON.gear.cv, order: 110, onClick: () => openPop(true) });
  UIH.mute.el.dataset.nosfx = ''; UIH.gear.el.dataset.nosfx = '';
  renderBtns();
}
const btns = document.createElement('div');
btns.className = 'hud-ibtns';
btns.dataset.nosfx = '';
btns.innerHTML = `<button type="button" class="hud-ib" data-hud="mute"></button><button type="button" class="hud-ib" data-hud="gear" aria-haspopup="dialog" title="설정" aria-label="설정">${img(ICON.gear, 2)}</button>`;
btns.addEventListener('pointerdown', (e) => e.stopPropagation());
btns.addEventListener('click', (e) => {
  const b = e.target.closest('[data-hud]');
  if (!b) return;
  if (b.dataset.hud === 'mute') setSound(!S.sound);
  else openPop(!pop.open);
});
function renderBtns() {
  const label = S.sound ? '소리 끄기' : '소리 켜기';
  const ic = S.sound ? ICON.spkOn : ICON.spkOff;
  if (mode === 'ui') {
    if (UIH.mute.el.dataset.on !== String(S.sound)) { UIH.mute.setIcon(ic.cv).setTitle(label); UIH.mute.el.dataset.on = String(S.sound); }
    UIH.mute.el.setAttribute('aria-pressed', String(S.sound));
    return;
  }
  const m = btns.querySelector('[data-hud="mute"]');
  m.innerHTML = img(ic, 2);
  m.title = label; m.setAttribute('aria-label', label); m.setAttribute('aria-pressed', String(S.sound));
}
function setGearActive(on) {
  if (mode === 'ui') { UIH.gear.setActive(on); UIH.gear.el.setAttribute('aria-expanded', String(on)); return; }
  const gb = btns.querySelector('[data-hud="gear"]');
  gb.classList.toggle('on', on); gb.setAttribute('aria-expanded', String(on));
}
function placeBtns() {
  if (mode !== 'own') return;
  const mob = MOBILE();
  const host = mob ? $id('stage') : document.querySelector('.hud-bottom');
  if (!host) return;
  btns.classList.toggle('mob', mob);
  if (btns.parentElement !== host) host.appendChild(btns);
}

// ── 설정 팝업 ────────────────────────────────────────────────────────
// 설정 내용(box)은 GUILD.ui.popup 안에 넣는다. 상점 모듈이 없으면 자체 껍데기(shell)에 넣는다.
const pop = { open: false, pending: null, h: null };
const scrim = document.createElement('div');
scrim.className = 'hud-scrim'; scrim.hidden = true;
const shell = document.createElement('section');
shell.className = 'plate hud-pop'; shell.hidden = true; shell.dataset.nosfx = '';
shell.setAttribute('role', 'dialog'); shell.setAttribute('aria-modal', 'true'); shell.setAttribute('aria-label', '설정');
shell.innerHTML = `<div class="hud-pop-head"><h2>${img(ICON.gear, 2)}설정</h2><button type="button" class="hud-x" data-act="close" aria-label="닫기">${img(ICON.x, 2)}</button></div>`;
shell.addEventListener('click', (e) => { if (e.target.closest('.hud-x')) openPop(false); });
const box = document.createElement('div');
box.className = 'hud-set'; box.dataset.nosfx = '';
const cells = (k) => `<div class="hud-cells" data-cells="${k}">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-v="${i + 1}" aria-label="${i + 1}"></button>`).join('')}<small></small></div>`;
box.innerHTML = `
  <div class="hud-sec"><div class="ph">소리</div>
    <div class="hud-row"><span class="k">소리</span><div class="hud-seg" data-seg="sound"><button type="button" data-v="1">켬</button><button type="button" data-v="0">끔</button></div></div>
    <div class="hud-row"><span class="k">음량</span>${cells('vol')}</div>
    <div class="hud-row"><span class="k">배경음악</span><div class="hud-seg" data-seg="bgm"><button type="button" data-v="1">켬</button><button type="button" data-v="0">끔</button></div><span class="note" data-mood></span></div>
    <div class="hud-row"><span class="k">음악 크기</span>${cells('bgmVol')}</div>
  </div>
  <div class="hud-sec"><div class="ph">화면</div>
    <div class="hud-row"><span class="k">움직임</span><div class="hud-seg" data-seg="motion"><button type="button" data-v="auto">기기 설정</button><button type="button" data-v="normal">보통</button><button type="button" data-v="reduce">줄이기</button></div></div>
    <div class="hud-row"><span class="k">명부 시작</span><div class="hud-seg" data-seg="ledger"><button type="button" data-v="remember">마지막</button><button type="button" data-v="open">펼침</button><button type="button" data-v="mini">좁게</button><button type="button" data-v="hidden">숨김</button></div></div>
  </div>
  <div class="hud-sec"><div class="ph">저장</div>
    <div class="hud-btns">
      <button type="button" class="hud-btn" data-act="export">${img(ICON.down, 2)}저장 파일 받기</button>
      <button type="button" class="hud-btn" data-act="import">${img(ICON.up, 2)}불러오기</button>
      <button type="button" class="hud-btn danger" data-act="reset">진행 초기화</button>
    </div>
    <input type="file" accept="application/json,.json" hidden>
    <div class="hud-confirm" hidden></div>
    <div class="hud-msg" aria-live="polite"></div>
  </div>`;
const fileIn = box.querySelector('input[type=file]');
shell.addEventListener('pointerdown', (e) => e.stopPropagation());
scrim.addEventListener('pointerdown', (e) => e.stopPropagation());
scrim.addEventListener('click', () => openPop(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop.open) openPop(false); });
box.addEventListener('click', (e) => {
  const seg = e.target.closest('[data-seg] button');
  if (seg) {
    const k = seg.parentElement.dataset.seg, v = seg.dataset.v;
    if (k === 'sound') { setSound(v === '1'); return; }
    if (k === 'bgm') { S.bgm = v === '1'; saveSet(); syncBgm(); }
    if (k === 'motion') { S.motion = v; saveSet(); applyMotion(); }
    if (k === 'ledger') {
      S.ledger = v; saveSet();
      if (v !== 'remember' && !MOBILE()) { L.state = v; try { localStorage.setItem(LEDGER_KEY, v); } catch {} applyLedger(); }
    }
    play('toggle'); renderPop(); return;
  }
  const cell = e.target.closest('[data-cells] button');
  if (cell) {
    const k = cell.parentElement.dataset.cells;
    S[k] = +cell.dataset.v === S[k] && S[k] === 1 ? 0 : +cell.dataset.v; // 1칸을 다시 누르면 0
    saveSet(); applyVolumes(); if (k === 'bgmVol') syncBgm();
    renderPop(); play('click'); return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'export') { play('click'); exportSave(); }
  else if (act === 'import') { play('click'); fileIn.value = ''; fileIn.click(); }
  else if (act === 'reset') { play('click'); askReset(); }
  else if (act === 'cancel') { pop.pending = null; showConfirm(''); play('close'); }
  else if (act === 'confirm') confirmPending();
});
fileIn.addEventListener('change', () => { const f = fileIn.files?.[0]; if (f) readImport(f); });
function popClosed() {
  pop.open = false; pop.h = null; pop.pending = null; showConfirm(''); msg('');
  setGearActive(false);
  play('close');
}
function openPop(open) {
  if (!!open === pop.open) return;
  const ui = mode === 'ui' ? G()?.ui : null;
  if (ui?.popup) {
    if (!open) { pop.h?.close('close'); return; }
    pop.h = ui.popup({ title: '설정', icon: ICON.gear.cv, content: box, width: 400, iconId: 'hud-gear', onClose: popClosed });
    if (!pop.h) return;
    pop.open = true; renderPop(); setGearActive(true); play('open');
    return;
  }
  if (open) {
    const stage = $id('stage') || document.body;
    if (!shell.isConnected) { stage.appendChild(scrim); stage.appendChild(shell); }
    if (box.parentElement !== shell) shell.appendChild(box);
    pop.open = true; scrim.hidden = shell.hidden = false;
    renderPop(); setGearActive(true); play('open');
    shell.querySelector('.hud-x').focus({ preventScroll: true });
  } else {
    scrim.hidden = shell.hidden = true;
    popClosed();
  }
}
function renderPop() {
  if (!box.isConnected) return;
  const segVal = { sound: S.sound ? '1' : '0', bgm: S.bgm ? '1' : '0', motion: S.motion, ledger: S.ledger };
  box.querySelectorAll('[data-seg]').forEach((s) => s.querySelectorAll('button').forEach((b) => {
    const on = b.dataset.v === segVal[s.dataset.seg];
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  }));
  box.querySelectorAll('[data-cells]').forEach((c) => {
    const v = S[c.dataset.cells];
    c.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i < v));
    c.querySelector('small').textContent = `${v * 10}%`;
    c.classList.toggle('off', !S.sound || (c.dataset.cells === 'bgmVol' && !S.bgm));
  });
  updateMoodNote();
}
function updateMoodNote() {
  const n = box.querySelector('[data-mood]');
  if (!n) return;
  n.textContent = !S.sound ? '소리가 꺼져 있어요' : !S.bgm ? '' : `지금: ${(B.playing ? B.mood : isNight() ? 'night' : 'day') === 'night' ? '밤 곡' : '낮 곡'}`;
}
function msg(t, bad) { const m = box.querySelector('.hud-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } }
function showConfirm(html, danger) {
  const c = box.querySelector('.hud-confirm');
  c.innerHTML = html; c.hidden = !html; c.classList.toggle('danger', !!danger);
  if (html) c.scrollIntoView({ block: 'nearest' });
}

// ── 움직임 줄이기 ────────────────────────────────────────────────────
const prefersReduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const reducedMotion = () => S.motion === 'reduce' || (S.motion === 'auto' && prefersReduce());
function applyMotion() {
  document.documentElement.classList.toggle('hud-reduce', reducedMotion());
  dispatchEvent(new CustomEvent('guild:settings', { detail: { reducedMotion: reducedMotion() } }));
}

// ── 저장 내보내기 · 불러오기 · 초기화 ─────────────────────────────────
const isSaveKey = (k) => /^guild[._]/.test(k) || GROWTH_KEYS.includes(k);
const keepOnReset = (k) => /^guild\.hud/.test(k) || /^guild_(demo_)?(names|class)_v1$/.test(k);
function saveKeys() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && isSaveKey(k)) out.push(k); }
  return out.sort();
}
const stamp = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
function exportSave() {
  const keys = {};
  for (const k of saveKeys()) keys[k] = localStorage.getItem(k);
  const data = { format: 'guild-save', version: 1, exportedAt: new Date().toISOString(), keys };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = `guild-save-${stamp()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  msg(`저장 파일을 받았어요 (${Object.keys(keys).length}개 항목).`);
}
function readImport(file) {
  if (file.size > 5e6) { msg('파일이 너무 커요. 길드 저장 파일이 맞는지 확인해 주세요.', true); play('error'); return; }
  const r = new FileReader();
  r.onload = () => {
    let data;
    try { data = JSON.parse(String(r.result)); } catch { msg('읽을 수 없는 파일이에요(JSON 아님).', true); play('error'); return; }
    const keys = data?.keys;
    if (data?.format !== 'guild-save' || !keys || typeof keys !== 'object') { msg('길드 저장 파일이 아니에요.', true); play('error'); return; }
    const ok = Object.entries(keys).filter(([k, v]) => isSaveKey(k) && typeof v === 'string');
    if (!ok.length) { msg('저장 파일에 불러올 항목이 없어요.', true); play('error'); return; }
    pop.pending = { kind: 'import', entries: ok };
    const when = data.exportedAt ? new Date(data.exportedAt) : null;
    const whenTxt = when && !isNaN(when) ? `${when.getMonth() + 1}월 ${when.getDate()}일 ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` : '알 수 없음';
    showConfirm(`<b>이 저장 파일로 덮어쓸까요?</b>저장 시각 ${esc(whenTxt)} · ${ok.length}개 항목<br>지금 진행(광석·금화·장비·도감·레벨 등)은 이 파일 내용으로 바뀌고 화면을 새로 불러옵니다.
      <div class="hud-btns"><button type="button" class="hud-btn danger solid" data-act="confirm">불러오기</button><button type="button" class="hud-btn" data-act="cancel">취소</button></div>`);
    play('notify');
  };
  r.onerror = () => { msg('파일을 읽지 못했어요.', true); play('error'); };
  r.readAsText(file);
}
function askReset() {
  const del = saveKeys().filter((k) => !keepOnReset(k));
  if (!del.length) { msg('지울 진행 기록이 없어요.'); return; }
  pop.pending = { kind: 'reset', keys: del };
  showConfirm(`<b>진행을 처음부터 다시 시작할까요?</b>광석·금화·장비·도감·펫·친밀도·레벨·오늘 완료 기록을 지웁니다. 길드원 이름과 설정은 남깁니다. 되돌릴 수 없으니 먼저 '저장 파일 받기'를 권해요.
    <ul>${del.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>
    <div class="hud-btns"><button type="button" class="hud-btn danger solid" data-act="confirm">초기화</button><button type="button" class="hud-btn" data-act="cancel">취소</button></div>`, true);
  play('notify');
}
function confirmPending() {
  const p = pop.pending;
  if (!p) return;
  let op;
  if (p.kind === 'import') {
    op = () => { for (const k of saveKeys()) localStorage.removeItem(k); for (const [k, v] of p.entries) localStorage.setItem(k, v); };
  } else {
    op = () => { for (const k of p.keys) localStorage.removeItem(k); };
  }
  try { op(); } catch (err) { msg('저장소에 쓰지 못했어요: ' + err.message, true); play('error'); return; }
  // 다른 모듈의 타이머가 새로고침 직전에 옛 값을 다시 쓰지 않도록, 페이지를 떠나는 순간 한 번 더 적용
  addEventListener('pagehide', () => { try { op(); } catch {} });
  msg(p.kind === 'import' ? '불러왔어요. 화면을 새로 불러옵니다…' : '초기화했어요. 화면을 새로 불러옵니다…');
  pop.pending = null;
  setTimeout(() => location.reload(), 250);
}

// ── 공개 핸들 ────────────────────────────────────────────────────────
function expose() {
  const g = G();
  if (!g) return;
  g.sound = {
    play,
    names: Object.keys(SFX),
    get enabled() { return S.sound; },
    setEnabled: setSound,
    get volume() { return S.vol; },
    setVolume: (v) => { S.vol = clamp(Math.round(v), 0, 10); saveSet(); applyVolumes(); renderPop(); },
    get bgm() { return { on: S.bgm, playing: B.playing, mood: B.mood }; }
  };
  g.settings = {
    get: (k) => S[k],
    get reducedMotion() { return reducedMotion(); },
    openPanel: () => openPop(true),
    saveKeys
  };
  g.hud = { ledger: (st) => (st ? setLedger(st) : L.state), exportSave };
}

let started = false;
function start() {
  if (started) return;
  started = true;
  expose();
  applyMotion();
  ledgerStart();
  observeDom();
  const g = G();
  if (g?.ui?.addIconButton) useUi(g.ui);
  else if (g) {
    (g.uiQueue ||= []).push((ui) => useUi(ui));
    addEventListener('guild:ui', (e) => useUi(e.detail || G()?.ui), { once: true });
  }
  // 상점 모듈(공용 아이콘 줄)이 없으면 자체 버튼을 아래 줄에 둔다
  setTimeout(() => { if (!mode) { mode = 'own'; renderBtns(); placeBtns(); } }, 4000);
  setInterval(() => renderStrip(), 2500);
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start, { once: true }); else start();

export default {
  name: 'hud',
  update(dt, nowMs) { watch(nowMs ?? performance.now()); },
  onState(roster) { watchState(roster); renderStrip(); }
};
