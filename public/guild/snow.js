// 눈 내리는 크리스마스 밤 플러그인.
// - 밤(노을·새벽엔 서서히)에만 눈이 내린다. 마당·바깥에만: 실내(방 바닥·벽면) 위에서는 그리지 않는다(실내 가림판).
// - 눈송이는 월드 1~2px 정사각형, 세 가지 크기·속도, 살짝 바람에 흔들린다. 풀(pool)은 한 번만 만들고 매 프레임 재사용.
// - 밤 동안 마당 바닥에 눈 얼룩(도트)이 조금씩 쌓이고, 낮이 되면 녹는다. 화면 밖 캔버스에 쌓아 두고 한 장만 얹는다.
// - 눈이 안 올 때(낮·꺼짐)는 아무것도 하지 않는다. prefers-reduced-motion이면 눈송이를 줄이고 느리게.
// - 다른 모듈용: GUILD.snow = { on, level, force(true|false|null), settle(0..1) }
// guild.js는 건드리지 않고 window.GUILD 핸들만 쓴다.

const G = () => window.GUILD;
const LS = 2;                 // 가림판·눈 얼룩 1칸 = 월드 2px
const WALL_H = 86;            // daynight.js와 같은 벽 높이
const MAX_FLAKES = 420;
const AREA_PER_FLAKE = 1300;  // 월드 px² 당 눈송이 1개
const RM = matchMedia('(prefers-reduced-motion: reduce)');

let forced = null;            // null=밤 따라가기, true=항상, false=끔
let level = 0;                // 지금 눈 세기 0..1(부드럽게 따라감)
let accum = 0;                // 쌓인 눈 0..1
let ready = false;
let mask = null, maskW = 0, maskH = 0;     // 실내 가림판(1=실내)
let spk = null;                            // 눈 얼룩 점: {x,y,thr} 정렬됨
let spkCv = null, spkCtx = null, drawnIdx = 0, drawnStep = -1;
let mapW = 0, mapH = 0;
let flakes = [];

// 결정적 난수(같은 눈 모양)
let seed = 20261225;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

function indoorPath(g, W) {
  const rows = W.roomGrid, s = 1 / LS;
  g.beginPath();
  for (let ty = 0; ty < W.gh; ty++) for (let tx = 0; tx < W.gw; tx++) {
    let room;
    if (rows) { const ch = rows[ty]?.[tx]; if (!ch || ch === '.') continue; room = W.rooms[parseInt(ch, 36)]; }
    else room = W.roomOf(tx + 0.5, ty + 0.5);
    if (!room || room.outdoor || /^(yard|outside|out)/.test(room.id)) continue;
    const [ax, ay] = W.toScreen(tx, ty), [bx, by] = W.toScreen(tx + 1, ty), [cx, cy] = W.toScreen(tx + 1, ty + 1), [dx, dy] = W.toScreen(tx, ty + 1);
    g.moveTo(ax * s, (ay - WALL_H) * s); g.lineTo(bx * s, (by - WALL_H) * s); g.lineTo(bx * s, by * s);
    g.lineTo(cx * s, cy * s); g.lineTo(dx * s, dy * s); g.lineTo(dx * s, (dy - WALL_H) * s); g.closePath();
  }
}

function build() {
  const W = G().WORLD;
  mapW = W.width; mapH = W.height;
  maskW = Math.ceil(mapW / LS); maskH = Math.ceil(mapH / LS);
  const c = document.createElement('canvas'); c.width = maskW; c.height = maskH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; indoorPath(g, W); g.fill();
  const d = g.getImageData(0, 0, maskW, maskH).data;
  mask = new Uint8Array(maskW * maskH);
  for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0;

  // 가구·건물 밑 칸은 얼룩을 두지 않는다
  const covered = new Set();
  for (const s of W.statics) {
    if (!s.fp || s.h < 20) continue;
    for (let y = Math.floor(s.fp[2]); y < Math.ceil(s.fp[3]); y++) for (let x = Math.floor(s.fp[0]); x < Math.ceil(s.fp[1]); x++) covered.add(y * 1000 + x);
  }
  const pts = [];
  for (let ty = 0; ty < W.gh; ty++) for (let tx = 0; tx < W.gw; tx++) {
    const r = W.roomOf(tx + 0.5, ty + 0.5);
    if (!r || !r.outdoor || covered.has(ty * 1000 + tx)) continue;
    for (let k = 0; k < 4; k++) {
      const [x, y] = W.toScreen(tx + 0.1 + rnd() * 0.8, ty + 0.1 + rnd() * 0.8);
      const cx = Math.round(x / LS), cy = Math.round(y / LS);
      if (mask[cy * maskW + cx]) continue;
      pts.push({ x: cx, y: cy, thr: rnd(), c: rnd() < 0.3 ? 1 : 0 });
    }
  }
  pts.sort((a, b) => a.thr - b.thr);
  spk = pts;
  spkCv = document.createElement('canvas'); spkCv.width = maskW; spkCv.height = maskH;
  spkCtx = spkCv.getContext('2d');

  flakes = Array.from({ length: MAX_FLAKES }, (_, i) => {
    const kind = i % 4 === 3 ? 2 : i % 4 === 1 ? 1 : 0; // 0=작고 느림, 1=중간, 2=크고 빠름
    return {
      bx: rnd(), by: rnd(), kind,
      sp: [16, 26, 40][kind] * (0.85 + rnd() * 0.3),
      sz: kind === 2 ? 2 : 1, amp: [3, 5, 7][kind] * (0.6 + rnd() * 0.8), f: 0.5 + rnd() * 1.1, ph: rnd() * 6.28,
      a: [0.55, 0.8, 1][kind]
    };
  });
  ready = true;
}

const mod = (a, n) => ((a % n) + n) % n;

function paintSpeckle() {
  const step = Math.round(accum * 24);
  if (step === drawnStep) return;
  const want = Math.floor(spk.length * step / 24);
  if (step < drawnStep || want < drawnIdx) { spkCtx.clearRect(0, 0, maskW, maskH); drawnIdx = 0; }
  drawnStep = step;
  for (let i = drawnIdx; i < want; i++) {
    const p = spk[i];
    spkCtx.fillStyle = p.c ? '#c4d6e4' : '#eef5fa';
    spkCtx.fillRect(p.x, p.y, 1, 1);
    if (p.c === 0 && (i & 3) === 0) spkCtx.fillRect(p.x + 1, p.y, 1, 1); // 가끔 가로 두 칸
  }
  drawnIdx = want;
}

const api = {
  get on() { return level > 0.01; },
  get level() { return level; },
  get accum() { return accum; },
  force(v) { forced = v === true || v === false ? v : null; return forced; },
  settle(v) { accum = Math.max(0, Math.min(1, +v || 0)); }
};
if (window.GUILD) window.GUILD.snow = api;

function target() {
  if (forced !== null) return forced ? 1 : 0;
  const d = G().daynight;
  return d ? Math.max(0, Math.min(1, 1 - d.light())) : 0;
}

const plugin = {
  name: 'snow',
  update(dt) {
    const g = G();
    if (!g?.WORLD) return;
    if (!g.snow) g.snow = api;
    if (!ready) build();
    const tg = target();
    level += (tg - level) * Math.min(1, dt * 1.5);
    if (Math.abs(tg - level) < 0.004) level = tg;
    // 쌓기·녹이기: 눈이 올 때 90초에 걸쳐 쌓이고, 낮(눈 0)에는 25초에 녹는다
    if (tg > 0.5) accum = Math.min(1, accum + dt / 90 * tg);
    else if (tg < 0.1) accum = Math.max(0, accum - dt / 25);
  },
  drawWorld(t) {
    if (!ready || (level <= 0.003 && accum <= 0.003)) return;
    const g = G(), ctx = g.ctx;
    const a = g.toWorld(0, 0), b = g.toWorld(g.cv.clientWidth, g.cv.clientHeight);
    const x0 = Math.floor(a.x) - 4, y0 = Math.floor(a.y) - 4, x1 = Math.ceil(b.x) + 4, y1 = Math.ceil(b.y) + 4;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    // 쌓인 눈
    if (accum > 0.003) {
      paintSpeckle();
      const sx = Math.max(0, Math.floor(x0 / LS)), sy = Math.max(0, Math.floor(y0 / LS));
      const ex = Math.min(maskW, Math.ceil(x1 / LS)), ey = Math.min(maskH, Math.ceil(y1 / LS));
      if (ex > sx && ey > sy) ctx.drawImage(spkCv, sx, sy, ex - sx, ey - sy, sx * LS, sy * LS, (ex - sx) * LS, (ey - sy) * LS);
    }
    // 내리는 눈
    if (level > 0.003) {
      const reduce = RM.matches;
      const PW = x1 - x0, PH = y1 - y0;
      const n = Math.min(MAX_FLAKES, Math.max(60, Math.round(PW * PH / AREA_PER_FLAKE)));
      const act = Math.ceil(n * level * (reduce ? 0.3 : 1));
      const spd = reduce ? 0.4 : 1;
      ctx.fillStyle = '#f4f9fc';
      let last = 1;
      for (let i = 0; i < act; i++) {
        const f = flakes[i];
        const x = Math.floor(x0 + mod(f.bx * PW + Math.sin(t * f.f * spd + f.ph) * f.amp + t * 5 * spd * (1 + f.kind * 0.4) - x0, PW));
        const y = Math.floor(y0 + mod(f.by * PH + t * f.sp * spd - y0, PH));
        if (x < 0 || y < 0 || x >= mapW || y >= mapH) { if (x >= -300 && x < mapW + 300 && y >= -300 && y < mapH + 300) { /* 맵 밖 하늘에도 내린다 */ } else continue; }
        else if (mask[(y >> 1) * maskW + (x >> 1)]) continue;
        const al = f.a * Math.min(1, level * 1.4);
        if (al !== last) { ctx.globalAlpha = al; last = al; }
        ctx.fillRect(x, y, f.sz, f.sz);
      }
    }
    ctx.restore();
  }
};

export default plugin;
