// @bobddadoo 오디오 디자인 원칙:
// 1. 창(맵 꾸미기 / 사원 상세)이 열리면 Low-pass 필터로 먹먹하게 (800Hz)
// 2. 중요 효과음(포이즈 브레이크 / 침공 경보 / 보스 처치) 시 마스터 덕킹(Ducking)
// 3. 별도 오디오 파일 없이 가벼운 8-bit 픽셀 Web Audio 신스

let ctx = null;
let master = null;
let filter = null;
let muted = false;

function ensureAudio() {
  if (muted) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 18000;
    master = ctx.createGain();
    master.gain.value = 0.14;
    filter.connect(master);
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setAudioMuffled(on) {
  if (!ctx || !filter) return;
  const now = ctx.currentTime;
  filter.frequency.cancelScheduledValues(now);
  filter.frequency.setTargetAtTime(on ? 820 : 18000, now, 0.06);
}

function duckMaster(duration = 0.25) {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(0.06, now);
  master.gain.exponentialRampToValueAtTime(0.14, now + duration);
}

function tone(freq, endFreq, dur, type = 'square', vol = 0.28, bypassFilter = false) {
  const c = ensureAudio();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(bypassFilter ? master : filter);
  osc.start(now);
  osc.stop(now + dur + 0.01);
}

export const sfx = {
  shoot() { tone(660, 260, 0.06, 'square', 0.14); },
  hit(isCrit = false) {
    tone(isCrit ? 220 : 160, 70, isCrit ? 0.11 : 0.07, 'triangle', isCrit ? 0.34 : 0.2);
    if (isCrit) tone(880, 1320, 0.08, 'square', 0.14);
  },
  poiseBreak() {
    duckMaster(0.35);
    tone(140, 48, 0.22, 'sawtooth', 0.4, true);
    tone(520, 1040, 0.16, 'square', 0.22, true);
  },
  wallBounce() { tone(190, 95, 0.09, 'sawtooth', 0.25); },
  gold() {
    tone(987, 987, 0.05, 'square', 0.16);
    setTimeout(() => tone(1318, 1318, 0.08, 'square', 0.16), 55);
  },
  build() { tone(440, 660, 0.09, 'triangle', 0.22, true); },
  alarm() {
    duckMaster(0.45);
    tone(520, 740, 0.18, 'sawtooth', 0.26, true);
    setTimeout(() => tone(740, 520, 0.18, 'sawtooth', 0.24, true), 190);
  }
};
