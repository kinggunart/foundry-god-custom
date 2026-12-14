// 맵 바깥 정원·진입로 아틀라스 (2026-12-13)
// 실내 소품과 같은 1도트=1px 밀도, 짙은 외곽선, 3단 셰이딩 규칙을 따릅니다.
import { drawIsoBox, buildHighResTile } from './pixelArt.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// 정수 좌표 해시: 타일마다 같은 결과가 나와야 잔디 무늬가 깜빡이지 않습니다.
function h2(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function disc(g, cx, cy, rx, ry, col, out) {
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) {
    for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      else if (out && d <= 1.3) { g.fillStyle = out; g.fillRect(x, y, 1, 1); }
    }
  }
}

function groundShadow(g, cx, cy, rx, ry) {
  g.fillStyle = '#0d2a1c38';
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2));
    g.fillRect(cx - w, cy + y, w * 2, 1);
  }
}

const GRASS = ['#93d48a', '#88cb80', '#7dbf76', '#a8e29c', '#6aae66'];

function grassTile(seed) {
  return buildHighResTile((x, y) => {
    const r = h2(x, y, seed);
    // 사선 결을 살짝 넣어 넓은 잔디도 평면처럼 보이지 않게 합니다.
    const band = ((x + y * 2 + seed * 7) >> 3) % 2 === 0;
    if (r > 0.985) return GRASS[3];
    if (r < 0.03) return GRASS[4];
    if (r < 0.1) return GRASS[2];
    return band ? GRASS[0] : GRASS[1];
  });
}

function flowerGrassTile(seed, petal) {
  const base = grassTile(seed);
  const g = base.getContext('2d');
  for (let i = 0; i < 7; i++) {
    const x = 18 + Math.floor(h2(i, seed, 3) * 28);
    const y = 9 + Math.floor(h2(i, seed, 5) * 14);
    g.fillStyle = '#3f8a45'; g.fillRect(x, y + 1, 1, 2);
    g.fillStyle = petal; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3);
    g.fillStyle = '#fff6b0'; g.fillRect(x, y, 1, 1);
  }
  return base;
}

function paverTile({ a, b, grout, edge, size = 12 }) {
  return buildHighResTile((x, y, isEdge) => {
    if (isEdge && edge) return edge;
    const u = x + y * 2;
    const v = x - y * 2 + 128;
    if (u % size === 0 || v % size === 0) return grout;
    const cell = (Math.floor(u / size) + Math.floor(v / size)) % 2;
    if (h2(Math.floor(u / size), Math.floor(v / size), 9) > 0.86) return '#e9e1d0';
    return cell ? a : b;
  });
}

export function createExteriorAtlas() {
  const tiles = {
    grass: [grassTile(1), grassTile(2), grassTile(3)],
    flowers: [flowerGrassTile(4, '#ff9fb8'), flowerGrassTile(5, '#ffffff'), flowerGrassTile(6, '#ffd84d')],
    sidewalk: paverTile({ a: '#e7ddcb', b: '#ddd2bd', grout: '#bcae95', edge: '#a99a80', size: 16 }),
    path: paverTile({ a: '#d8c6a6', b: '#ccb995', grout: '#a8916c', size: 10 }),
    plaza: buildHighResTile((x, y, isEdge) => {
      if (isEdge) return '#b49a72';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d > 12.5) return '#e3d2b2';
      if (d > 11) return '#c9a979';
      const u = x + y * 2;
      const v = x - y * 2 + 128;
      if (u % 8 === 0 || v % 8 === 0) return '#bfa47c';
      return (Math.floor(u / 8) + Math.floor(v / 8)) % 2 ? '#ecdcbc' : '#e2cfac';
    })
  };

  const props = {};

  // 둥근 활엽수 (64x92, 바닥 중앙 기준)
  const makeRoundTree = (leaf) => {
    const { c, g } = makeCanvas(64, 92);
    groundShadow(g, 32, 86, 20, 5);
    // 줄기
    g.fillStyle = '#3a2414'; g.fillRect(27, 58, 10, 29);
    g.fillStyle = '#8a5a34'; g.fillRect(28, 58, 8, 28);
    g.fillStyle = '#6b4226'; g.fillRect(28, 58, 3, 28);
    g.fillStyle = '#a8744a'; g.fillRect(34, 62, 1, 20);
    g.fillStyle = '#6b4226'; g.fillRect(25, 84, 4, 2); g.fillRect(35, 84, 4, 2);
    // 잎 덩어리: 어두운 바깥 → 밝은 윗면
    disc(g, 32, 42, 25, 21, leaf[0], '#1d4a2c');
    disc(g, 18, 46, 11, 10, leaf[0], '#1d4a2c');
    disc(g, 46, 46, 11, 10, leaf[1], '#1d4a2c');
    disc(g, 32, 50, 18, 10, leaf[0]);
    disc(g, 30, 36, 19, 15, leaf[1]);
    disc(g, 36, 30, 13, 10, leaf[2]);
    disc(g, 24, 30, 9, 7, leaf[2]);
    disc(g, 34, 25, 7, 5, leaf[3]);
    disc(g, 23, 27, 4, 3, leaf[3]);
    // 잎 틈 사이 작은 그림자 점
    for (let i = 0; i < 26; i++) {
      const x = 12 + Math.floor(h2(i, leaf.length, 1) * 40);
      const y = 26 + Math.floor(h2(i, leaf.length, 2) * 30);
      const p = g.getImageData(x, y, 1, 1).data;
      if (p[3] > 0) { g.fillStyle = leaf[0]; g.fillRect(x, y, 2, 1); }
    }
    return c;
  };
  props.tree_round = makeRoundTree(['#3f9a4e', '#55b562', '#72cc76', '#b6f0a8']);
  props.tree_round_warm = makeRoundTree(['#5e9a3a', '#7cb648', '#a3d15a', '#e2f5a0']);

  // 침엽수 (48x96)
  {
    const { c, g } = makeCanvas(48, 96);
    groundShadow(g, 24, 90, 14, 4);
    g.fillStyle = '#3a2414'; g.fillRect(20, 74, 8, 17);
    g.fillStyle = '#7a4c2c'; g.fillRect(21, 74, 6, 16);
    const tiers = [[60, 80, 20], [44, 66, 16], [28, 50, 12], [12, 34, 8]];
    for (const [top, bottom, half] of tiers) {
      for (let y = top; y <= bottom; y++) {
        const w = Math.round(half * (y - top) / (bottom - top)) + 1;
        g.fillStyle = '#163a26'; g.fillRect(24 - w - 1, y, w * 2 + 2, 1);
        g.fillStyle = '#2f7a46'; g.fillRect(24 - w, y, w, 1);
        g.fillStyle = '#3f9a58'; g.fillRect(24, y, w, 1);
        if (y === bottom) { g.fillStyle = '#163a26'; g.fillRect(24 - w - 1, y, w * 2 + 2, 1); }
        else if ((y - top) % 5 === 1) { g.fillStyle = '#5fbf72'; g.fillRect(24 + 1, y, Math.max(1, w - 3), 1); }
      }
    }
    g.fillStyle = '#163a26'; g.fillRect(23, 10, 2, 2);
    g.fillStyle = '#ffe066'; g.fillRect(23, 8, 2, 2);
    props.tree_pine = c;
  }

  // 낮은 덤불 (44x30)
  {
    const { c, g } = makeCanvas(44, 30);
    groundShadow(g, 22, 25, 18, 4);
    disc(g, 14, 18, 9, 7, '#3f9a4e', '#1d4a2c');
    disc(g, 30, 18, 9, 7, '#47a353', '#1d4a2c');
    disc(g, 22, 14, 10, 8, '#55b562', '#1d4a2c');
    disc(g, 22, 13, 6, 4, '#72cc76');
    disc(g, 19, 11, 2, 1.5, '#b6f0a8');
    g.fillStyle = '#ff9fb8'; g.fillRect(12, 15, 2, 2); g.fillRect(31, 13, 2, 2); g.fillRect(25, 19, 2, 2);
    props.bush = c;
  }

  // 가로등 (24x72)
  {
    const { c, g } = makeCanvas(24, 72);
    groundShadow(g, 12, 68, 7, 2);
    drawIsoBox(g, 12, 70, 4, 4, 4, {
      outline: '#16262a', top: '#5b7378', topAlt: '#526a6f', topLight: '#7e979b',
      left: '#2e4246', leftDark: '#223337', leftLight: '#3d5357',
      right: '#3d5357', rightDark: '#2e4246', rightLight: '#526a6f'
    });
    g.fillStyle = '#16262a'; g.fillRect(10, 16, 4, 50);
    g.fillStyle = '#3d5357'; g.fillRect(11, 16, 2, 50);
    g.fillStyle = '#6f8a8f'; g.fillRect(12, 18, 1, 46);
    // 등갓과 전구
    g.fillStyle = '#16262a'; g.fillRect(5, 4, 14, 14);
    g.fillStyle = '#2e4246'; g.fillRect(6, 4, 12, 3);
    g.fillStyle = '#fff1b0'; g.fillRect(7, 7, 10, 9);
    g.fillStyle = '#ffd66b'; g.fillRect(7, 12, 10, 4);
    g.fillStyle = '#ffffff'; g.fillRect(8, 8, 3, 3);
    g.fillStyle = '#16262a'; g.fillRect(11, 7, 2, 9); g.fillRect(4, 2, 16, 3);
    g.fillStyle = '#526a6f'; g.fillRect(5, 2, 14, 1);
    g.fillRect(11, 0, 2, 2);
    props.lamp_post = c;
  }

  // 공원 벤치 (56x40, u 방향)
  {
    const { c, g } = makeCanvas(56, 40);
    groundShadow(g, 28, 33, 22, 4);
    const wood = {
      outline: '#4a2a14', top: '#d99a5b', topAlt: '#c98a4b', topLight: '#f2c08a',
      left: '#8a5430', leftDark: '#6b3e20', leftLight: '#a8683c',
      right: '#b07444', rightDark: '#8a5430', rightLight: '#d99a5b'
    };
    const iron = {
      outline: '#16262a', top: '#4b5f63', topAlt: '#43575b', topLight: '#6d8488',
      left: '#2e4246', leftDark: '#223337', leftLight: '#3d5357',
      right: '#3d5357', rightDark: '#2e4246', rightLight: '#4b5f63'
    };
    // 등받이 → 다리 → 좌판 순서로 겹쳐 그립니다.
    drawIsoBox(g, 14, 27, 16, 1, 14, wood);
    drawIsoBox(g, 18, 34, 2, 2, 7, iron);
    drawIsoBox(g, 40, 23, 2, 2, 7, iron);
    drawIsoBox(g, 18, 29, 16, 5, 3, wood);
    props.park_bench = c;
  }

  // 회사 간판 모뉴먼트 (72x60)
  {
    const { c, g } = makeCanvas(72, 60);
    groundShadow(g, 36, 54, 30, 5);
    drawIsoBox(g, 36, 57, 14, 6, 6, {
      outline: '#3a2c1c', top: '#d8c6a6', topAlt: '#ccb995', topLight: '#efe3cb',
      left: '#9c8664', leftDark: '#806b4c', leftLight: '#b29c78',
      right: '#b8a27c', rightDark: '#9c8664', rightLight: '#d8c6a6'
    });
    // 간판 면 (u 방향 사선 패널)
    for (let i = 0; i < 26; i++) {
      const x = 36 + i;
      const yb = 45 - Math.floor(i / 2);
      g.fillStyle = '#1b2b2e'; g.fillRect(x, yb - 26, 1, 27);
      if (i > 0 && i < 25) {
        g.fillStyle = '#ffd23f'; g.fillRect(x, yb - 25, 1, 25);
        g.fillStyle = '#ffe98a'; g.fillRect(x, yb - 25, 1, 3);
        g.fillStyle = '#e3900f'; g.fillRect(x, yb - 3, 1, 3);
      }
    }
    // 측면 두께
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i === 0 ? '#1b2b2e' : '#c47a10';
      g.fillRect(35 - i, 46 - 26 + Math.floor(i / 2), 1, 27);
    }
    // 로고: 파란 빌딩 + 글자 막대
    const lx = 40;
    g.fillStyle = '#1b2b2e'; g.fillRect(lx, 25, 7, 13);
    g.fillStyle = '#4aa8ff'; g.fillRect(lx + 1, 26, 5, 11);
    g.fillStyle = '#fff3a6'; g.fillRect(lx + 2, 28, 1, 1); g.fillRect(lx + 4, 28, 1, 1); g.fillRect(lx + 2, 31, 1, 1); g.fillRect(lx + 4, 31, 1, 1);
    g.fillStyle = '#1b2b2e';
    for (let i = 0; i < 10; i++) {
      const x = 49 + i;
      const yb = 45 - Math.floor((x - 36) / 2);
      if (i !== 4) g.fillRect(x, yb - 20, 1, 3);
      if (i < 7) g.fillRect(x, yb - 14, 1, 2);
    }
    props.company_sign = c;
  }

  // 화단 (64x40, 1칸 박스)
  {
    const { c, g } = makeCanvas(64, 40);
    drawIsoBox(g, 32, 38, 13, 13, 5, {
      outline: '#4a2a14', top: '#7a4c2c', topAlt: '#6b4226', topLight: '#a8744a',
      left: '#8a5a34', leftDark: '#6b4226', leftLight: '#a8744a',
      right: '#a8744a', rightDark: '#8a5a34', rightLight: '#c48c5c'
    });
    const colors = ['#ff9fb8', '#ffffff', '#ffd84d', '#c58bff', '#ff7a6b'];
    for (let i = 0; i < 34; i++) {
      const x = 14 + Math.floor(h2(i, 7, 1) * 36);
      const y = 13 + Math.floor(h2(i, 7, 2) * 12);
      const inside = Math.abs(x - 32) / 2 + Math.abs(y - 19) < 11;
      if (!inside) continue;
      g.fillStyle = '#3f8a45'; g.fillRect(x, y, 2, 3);
      g.fillStyle = colors[i % colors.length]; g.fillRect(x - 1, y - 2, 3, 2);
      g.fillStyle = '#5fbf72'; g.fillRect(x + 1, y + 1, 1, 1);
    }
    props.flower_bed = c;
  }

  // 우체통 (24x40)
  {
    const { c, g } = makeCanvas(24, 40);
    groundShadow(g, 12, 36, 7, 2);
    g.fillStyle = '#16262a'; g.fillRect(10, 22, 4, 15);
    g.fillStyle = '#3d5357'; g.fillRect(11, 22, 2, 14);
    drawIsoBox(g, 12, 25, 5, 4, 12, {
      outline: '#5a0f1a', top: '#ff7a6b', topAlt: '#f26658', topLight: '#ffb3a8',
      left: '#c22c3e', leftDark: '#9a1f30', leftLight: '#e04250',
      right: '#e04250', rightDark: '#c22c3e', rightLight: '#ff7a6b'
    });
    g.fillStyle = '#1b2b2e'; g.fillRect(14, 14, 4, 1);
    props.mailbox = c;
  }

  return { tiles, props };
}

// 여러 칸에 걸친 러그: 바깥 변에만 테두리를 그려 이어 붙입니다.
const rugCache = new Map();
export function rugTile(pal, sides) {
  const key = JSON.stringify([pal, sides]);
  if (rugCache.has(key)) return rugCache.get(key);
  const tile = buildHighResTile((x, y) => {
    const fx = (x - 31.5) / 32 + (y - 15.5) / 16;
    const fy = (y - 15.5) / 16 - (x - 31.5) / 32;
    const out = Math.max(sides.ul ? -fx : -9, sides.lr ? fx : -9, sides.ur ? -fy : -9, sides.ll ? fy : -9);
    if (out > 0.78) return pal.border;
    if (out > 0.56 && out < 0.66) return pal.stripe;
    const m = Math.abs(fx) + Math.abs(fy);
    if (m < 0.34) return m < 0.16 ? pal.border : pal.stripe;
    return ((Math.round(x / 2) + y) % 8 === 0) ? pal.fieldAlt : pal.field;
  });
  rugCache.set(key, tile);
  return tile;
}
