// 고밀도 슬림 24x34 (SCALE=2 -> 48x68, 픽셀 수 3배 증가!) 프로 픽셀 캐릭터 엔진
// - 통통한 비율 완전 폐기 -> 날씬한 2.6등신 (머리 12x11, 목 4x1, 슬림 몸통 8x10, 늘씬한 다리 7px!)
// - 1px 플럼-다크 유기적 실루엣 외곽선 + 3~4톤 휴 시프팅 클러스터 셰이딩
// - 3종족 x 3클래스 = 9명 전부 고유 헤어·의상·무기 + 4방향/4프레임

const W = 24;
const H = 34;
const SCALE = 2; // 24x34 -> 48x68 선명 정수 출력!

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function flipCanvas(src) {
  const { c, g } = makeCanvas(src.width, src.height);
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

function scaleCanvas(src, factor) {
  const { c, g } = makeCanvas(src.width * factor, src.height * factor);
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, src.width, src.height, 0, 0, src.width * factor, src.height * factor);
  return c;
}

function applyOutline(srcCanvas, outlineHex) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const { c, g } = makeCanvas(w, h);
  const srcData = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = g.createImageData(w, h);
  const d = out.data;

  const or = parseInt(outlineHex.slice(1, 3), 16);
  const og = parseInt(outlineHex.slice(3, 5), 16);
  const ob = parseInt(outlineHex.slice(5, 7), 16);

  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && srcData[(y * w + x) * 4 + 3] > 20;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (srcData[idx + 3] > 20) {
        d[idx] = srcData[idx];
        d[idx + 1] = srcData[idx + 1];
        d[idx + 2] = srcData[idx + 2];
        d[idx + 3] = srcData[idx + 3];
      } else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
        d[idx] = or;
        d[idx + 1] = og;
        d[idx + 2] = ob;
        d[idx + 3] = 255;
      }
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

const PALETTES = {
  claude_architect: {
    o: '#241522', H: '#ffb380', h: '#e36e3b', m: '#c24e24', d: '#8a2f18',
    S: '#ffe3cc', s: '#e0a988', b: '#ff968a', w: '#ffffff',
    C: '#486399', c: '#2f436e', k: '#1e2b4a', a: '#ef4444',
    P: '#342b42', p: '#20192b', e: '#3b1814', g: '#ffd15c', t: '#38bdf8'
  },
  claude_knight: {
    o: '#241522', H: '#ffa36b', h: '#d9572b', m: '#b33b1b', d: '#7d2414',
    S: '#ffe3cc', s: '#e0a988', b: '#ff968a', w: '#fff5eb',
    C: '#e85d4a', c: '#b8352a', k: '#781d1c', a: '#cbd5e1',
    P: '#3d2e3b', p: '#241924', e: '#3b1814', g: '#facc15', t: '#f8fafc'
  },
  claude_scholar: {
    o: '#241522', H: '#ffbc8f', h: '#e07a47', m: '#bd5a2b', d: '#8a391c',
    S: '#ffe6d1', s: '#e0ad8b', b: '#ff9e94', w: '#fffaf2',
    C: '#e8c499', c: '#c79765', k: '#8c6138', a: '#4a6b8a',
    P: '#45363d', p: '#291e24', e: '#3b1814', g: '#f59e0b', t: '#fef3c7'
  },
  gemini_mage: {
    o: '#18162e', H: '#add8ff', h: '#4f8eff', m: '#316be0', d: '#1e3a8a',
    S: '#fff0e8', s: '#dab3b5', b: '#f48fb1', w: '#ffffff',
    C: '#6e7eff', c: '#4450bd', k: '#282f7d', a: '#c4b5fd',
    P: '#282a54', p: '#171938', e: '#182c70', g: '#7dd3fc', t: '#e0f2fe'
  },
  gemini_ranger: {
    o: '#18162e', H: '#94ebff', h: '#38bdf8', m: '#1f8ed1', d: '#145a96',
    S: '#fff0e8', s: '#dab3b5', b: '#f48fb1', w: '#f0f9ff',
    C: '#4ade80', c: '#279960', k: '#166343', a: '#38bdf8',
    P: '#344357', p: '#1f2838', e: '#182c70', g: '#fde047', t: '#bae6fd'
  },
  gemini_alchemist: {
    o: '#18162e', H: '#cbbcff', h: '#8b5cf6', m: '#6d36db', d: '#4c1d95',
    S: '#fff0e8', s: '#dab3b5', b: '#f48fb1', w: '#fff5fa',
    C: '#f472b6', c: '#d92677', k: '#96154c', a: '#fde047',
    P: '#37284f', p: '#201533', e: '#2d1866', g: '#ec4899', t: '#a855f7'
  },
  codex_gunner: {
    o: '#102020', H: '#8cf2b0', h: '#22c55e', m: '#169646', d: '#0d5e2e',
    S: '#f9e2cf', s: '#cfa488', b: '#f29494', w: '#ecfdf5',
    C: '#38475c', c: '#222d3d', k: '#111824', a: '#4ade80',
    P: '#23313b', p: '#131b21', e: '#084735', g: '#4ade80', t: '#fef08a'
  },
  codex_guardian: {
    o: '#102020', H: '#9ef7e6', h: '#14b8a6', m: '#0e8c7f', d: '#0a5c56',
    S: '#f9e2cf', s: '#cfa488', b: '#f29494', w: '#f0fdfa',
    C: '#5eead4', c: '#14b8a6', k: '#0c6b64', a: '#facc15',
    P: '#28383d', p: '#152126', e: '#084735', g: '#38bdf8', t: '#99f6e4'
  },
  codex_mechanic: {
    o: '#102020', H: '#c5f56e', h: '#65a30d', m: '#4c7d0b', d: '#34570a',
    S: '#f9e2cf', s: '#cfa488', b: '#f29494', w: '#f7fee7',
    C: '#4c5c70', c: '#334155', k: '#1c2633', a: '#facc15',
    P: '#3a3029', p: '#211b16', e: '#084735', g: '#38bdf8', t: '#cbd5e1'
  }
};

function drawSlimHiRes(raceKey, clsKey, view, frame) {
  const p = PALETTES[`${raceKey}_${clsKey}`] || PALETTES.codex_gunner;
  const { c, g } = makeCanvas(W, H);
  const px = (x, y, col) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (rx < 1 || ry < 1 || rx >= W - 1 || ry >= H - 1) return;
    g.fillStyle = col;
    g.fillRect(rx, ry, 1, 1);
  };
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const bob = frame === 'walk1' ? -1 : 0;
  const legL = frame === 'walk1' ? -2 : frame === 'walk2' ? 1 : 0;
  const legR = -legL;
  const armS = frame === 'attack' ? -2 : (frame === 'walk1' ? 1 : 0);

  const cx = 11; // 24px 중앙
  const hy = 6 + bob; // 머리 시작 (행 6..16)
  const by = 18 + bob; // 몸통 시작 (행 18..25)

  // ── 1. 뒷레이어: 꼬리 / 장발 / 망토 ──
  if (raceKey === 'claude') {
    if (view === 'right') {
      rect(3, 22 + bob, 4, 3, p.h);
      rect(2, 21 + bob, 2, 2, p.w);
      px(3, 21 + bob, p.H);
    } else {
      rect(5, 22 + bob, 3, 3, p.h);
      rect(4, 22 + bob, 2, 2, p.w);
    }
  }
  if (clsKey === 'scholar' || clsKey === 'mage') {
    rect(cx - 5, hy + 5, 11, 11, p.d);
    rect(cx - 4, hy + 5, 9, 9, p.m);
  }
  if (clsKey === 'ranger' && view === 'right') {
    rect(cx - 7, hy + 3, 3, 6, p.m);
    rect(cx - 8, hy + 5, 2, 4, p.h);
    px(cx - 5, hy + 3, p.a);
  }
  if (clsKey === 'knight' || clsKey === 'mage') {
    rect(cx - 5, by + 1, 11, 8, p.k);
    rect(cx - 4, by + 1, 9, 7, p.c);
  }

  // ── 2. 늘씬한 다리 & 구두 (7px 길이, 슬림 폭 2px!) ──
  // 왼다리
  rect(cx - 3, 25 + legL, 3, 5, p.P);
  rect(cx - 3, 25 + legL, 1, 4, p.p);
  rect(cx - 3, 29 + legL, 3, 2, p.p);
  px(cx - 2, 29 + legL, '#64748b');
  // 오른다리
  rect(cx + 1, 25 + legR, 3, 5, p.P);
  rect(cx + 3, 25 + legR, 1, 4, p.p);
  rect(cx + 1, 29 + legR, 3, 2, p.p);
  px(cx + 2, 29 + legR, '#64748b');

  // ── 3. 슬림 몸통 (폭 8px, 허리 라인 들어가게!) ──
  // 목
  rect(cx - 1, hy + 11, 3, 2, p.s);
  // 상체 재킷/튜닉
  rect(cx - 4, by, 9, 8, p.c);
  rect(cx - 3, by, 7, 2, p.C);
  rect(cx - 4, by + 7, 9, 1, p.k);
  // 허리 잘록하게 1px 음영
  px(cx - 4, by + 5, p.k);
  px(cx + 4, by + 5, p.k);

  // 클래스별 의상 디테일 (고밀도!)
  if (clsKey === 'architect') {
    if (view !== 'back') {
      rect(cx - 1, by, 3, 6, p.w);
      rect(cx, by + 1, 1, 5, p.a);
      px(cx + 2, by + 3, p.t);
    }
  } else if (clsKey === 'knight' || clsKey === 'guardian') {
    rect(cx - 3, by + 1, 7, 4, '#cbd5e1');
    rect(cx - 2, by + 1, 5, 1, '#ffffff');
    rect(cx, by + 2, 1, 3, p.g);
    rect(cx - 5, by, 2, 3, p.C);
    rect(cx + 4, by, 2, 3, p.C);
  } else if (clsKey === 'scholar' || clsKey === 'mage') {
    if (view !== 'back') {
      rect(cx - 1, by, 3, 7, p.w);
      rect(cx, by + 1, 1, 6, p.a);
    }
  } else if (clsKey === 'ranger') {
    rect(cx - 4, by, 9, 2, p.a);
    if (view !== 'back') rect(cx - 2, by + 2, 5, 5, p.C);
  } else if (clsKey === 'alchemist') {
    if (view !== 'back') {
      rect(cx - 3, by + 2, 7, 5, p.w);
      rect(cx - 1, by + 1, 3, 2, p.a);
    }
  } else if (clsKey === 'mechanic') {
    if (view !== 'back') {
      rect(cx - 2, by, 1, 6, p.a);
      rect(cx + 2, by, 1, 6, p.a);
      rect(cx - 4, by + 6, 9, 1, '#92400e');
      px(cx, by + 6, '#fde047');
    }
  } else if (clsKey === 'gunner') {
    if (view !== 'back') {
      rect(cx - 1, by + 1, 3, 5, p.a);
      rect(cx, by + 1, 1, 5, p.k);
    }
  }

  // 슬림 팔 & 손 (폭 2px!)
  rect(cx - 6, by + 1 + armS, 2, 5, p.c);
  rect(cx - 6, by + 6 + armS, 2, 2, p.S);
  rect(cx + 5, by + 1 - armS, 2, 5, p.c);
  rect(cx + 5, by + 6 - armS, 2, 2, p.S);

  // ── 4. 슬림 둥근 머리 & 고밀도 얼굴 (폭 10px, 높이 10px!) ──
  if (view === 'back') {
    rect(cx - 5, hy + 1, 11, 9, p.h);
    rect(cx - 4, hy, 9, 2, p.H);
    rect(cx - 5, hy + 8, 11, 2, p.d);
  } else if (view === 'right') {
    // 측면 얼굴
    rect(cx - 4, hy + 2, 9, 9, p.S);
    rect(cx - 3, hy + 10, 7, 1, p.s);
    // 측면 눈 (2x3)
    rect(cx + 2, hy + 5, 2, 3, p.e);
    px(cx + 2, hy + 5, '#ffffff');
    px(cx + 3, hy + 8, p.b);
    // 측면 헤어
    rect(cx - 5, hy + 1, 10, 4, p.h);
    rect(cx - 4, hy, 8, 2, p.H);
    rect(cx - 5, hy + 4, 5, 6, p.h);
    rect(cx - 5, hy + 8, 4, 2, p.d);
  } else {
    // 정면 얼굴 (턱선 1px 컷으로 갸름하고 예쁘게!)
    rect(cx - 4, hy + 2, 9, 8, p.S);
    rect(cx - 3, hy + 10, 7, 1, p.s);
    // 볼터치
    rect(cx - 4, hy + 8, 2, 1, p.b);
    rect(cx + 3, hy + 8, 2, 1, p.b);
    // 2x3 또렷하고 초롱초롱한 픽셀 눈!
    rect(cx - 3, hy + 5, 2, 3, p.e);
    px(cx - 3, hy + 5, '#ffffff');
    rect(cx + 2, hy + 5, 2, 3, p.e);
    px(cx + 2, hy + 5, '#ffffff');
    // 입
    if (frame === 'attack') {
      rect(cx - 1, hy + 9, 3, 1, '#b91c1c');
    } else {
      px(cx, hy + 9, '#b56d5e');
    }
    // 풍성한 윗머리 + 앞머리 결 + 하이라이트 아치
    rect(cx - 5, hy + 1, 11, 4, p.h);
    rect(cx - 4, hy, 9, 2, p.H);
    rect(cx - 3, hy + 2, 3, 1, p.H);
    rect(cx + 1, hy + 2, 3, 1, p.H);
    // 옆머리 내려오기 (갸름한 윤곽!)
    rect(cx - 5, hy + 4, 2, 6, p.h);
    px(cx - 5, hy + 9, p.d);
    rect(cx + 4, hy + 4, 2, 6, p.h);
    px(cx + 5, hy + 9, p.d);
    // 앞머리 갈래
    px(cx - 2, hy + 4, p.m);
    rect(cx, hy + 4, 2, 1, p.h);
    px(cx + 3, hy + 4, p.m);
  }

  // ── 5. 종족 시그니처 (여우 귀 / 별빛 헤일로 / 에메랄드 안테나) ──
  if (raceKey === 'claude') {
    for (let i = 0; i < 4; i++) {
      rect(cx - 5, hy - i, 4 - i, 1, i > 2 ? p.H : p.h);
      if (i === 1 || i === 2) px(cx - 4, hy - i, p.w);
      rect(cx + 2 + i, hy - i, 4 - i, 1, i > 2 ? p.H : p.h);
      if (i === 1 || i === 2) px(cx + 4, hy - i, p.w);
    }
  } else if (raceKey === 'gemini') {
    rect(cx - 3, hy - 3, 7, 1, p.g);
    rect(cx - 2, hy - 3, 5, 1, '#ffffff');
    rect(cx, hy - 5, 1, 4, '#ffffff');
    rect(cx - 1, hy - 4, 3, 1, p.g);
  } else {
    rect(cx, hy - 4, 1, 4, p.d);
    rect(cx - 1, hy - 5, 3, 2, p.H);
    px(cx, hy - 5, '#ffffff');
  }

  // ── 6. 클래스별 고유 액세서리 & 무기 ──
  const wx = cx + 7;
  const wy = by + (frame === 'attack' ? -3 : 0);

  if (clsKey === 'architect') {
    rect(wx, wy - 2, 2, 9, p.g);
    rect(wx, wy - 4, 2, 2, '#ffffff');
    rect(cx - 8, by + 2, 3, 6, p.t);
  } else if (clsKey === 'knight') {
    rect(wx, wy - 7, 2, 12, '#f8fafc');
    rect(wx - 1, wy + 3, 4, 2, p.g);
    rect(cx - 8, by + 2, 4, 6, '#b45309');
    rect(cx - 7, by + 3, 2, 4, p.g);
  } else if (clsKey === 'scholar') {
    if (view === 'front') {
      rect(cx - 4, hy + 5, 4, 1, p.g);
      rect(cx + 1, hy + 5, 4, 1, p.g);
      px(cx, hy + 6, p.g);
    }
    rect(wx - 1, wy + 2, 4, 5, p.g);
    rect(wx, wy + 3, 2, 3, p.t);
  } else if (clsKey === 'mage') {
    rect(wx, wy - 2, 2, 12, '#7c3aed');
    rect(wx - 1, wy - 5, 4, 4, p.g);
    rect(wx, wy - 4, 2, 2, '#ffffff');
  } else if (clsKey === 'ranger') {
    if (view === 'right') rect(cx + 3, hy + 2, 4, 1, p.a);
    rect(wx, wy - 4, 2, 11, p.a);
    px(wx - 1, wy - 3, p.t); px(wx - 1, wy + 5, p.t);
    if (frame === 'attack') rect(wx + 2, wy + 1, 4, 1, p.g);
  } else if (clsKey === 'alchemist') {
    rect(cx - 5, hy - 2, 11, 3, '#9333ea');
    rect(cx - 4, hy - 3, 9, 2, '#c084fc');
    rect(wx, wy - 2, 2, 11, '#d97706');
    rect(wx - 1, wy - 4, 3, 3, p.g);
  } else if (clsKey === 'gunner') {
    if (view !== 'back') {
      rect(cx - 4, hy + 5, 9, 2, p.a);
      rect(cx - 3, hy + 5, 3, 1, '#ffffff');
    }
    rect(wx - 1, wy + 2, 5, 3, p.d);
    rect(wx, wy + 2, 4, 1, p.a);
    if (frame === 'attack') rect(wx + 4, wy + 1, 2, 3, p.t);
  } else if (clsKey === 'guardian') {
    rect(wx - 1, wy, 4, 9, p.c);
    rect(wx, wy + 1, 2, 2, p.t);
    rect(wx, wy + 5, 2, 2, p.a);
  } else {
    if (view === 'front') {
      rect(cx - 4, hy + 2, 3, 2, p.g);
      rect(cx + 2, hy + 2, 3, 2, p.g);
      px(cx - 3, hy + 2, '#ffffff');
      px(cx + 3, hy + 2, '#ffffff');
    }
    rect(wx, wy - 2, 2, 10, p.t);
    rect(wx - 1, wy - 4, 4, 3, p.H);
  }

  const outlined = applyOutline(c, p.o);
  return scaleCanvas(outlined, SCALE); // 48x68 선명 슬림 픽셀!
}

export function createChibiCharacterAtlas() {
  const atlas = {};
  const specs = {
    claude: ['architect', 'knight', 'scholar'],
    gemini: ['mage', 'ranger', 'alchemist'],
    codex: ['gunner', 'guardian', 'mechanic']
  };
  const frames = ['idle', 'walk1', 'walk2', 'attack'];

  for (const [race, classes] of Object.entries(specs)) {
    for (const cls of classes) {
      const key = `${race}_${cls}`;
      atlas[key] = { front: {}, back: {}, right: {}, left: {}, portrait: '' };
      for (const f of frames) {
        const front = drawSlimHiRes(race, cls, 'front', f);
        const back = drawSlimHiRes(race, cls, 'back', f);
        const right = drawSlimHiRes(race, cls, 'right', f);
        atlas[key].front[f] = front;
        atlas[key].back[f] = back;
        atlas[key].right[f] = f === 'idle' ? front : right;
        atlas[key].left[f] = f === 'idle' ? flipCanvas(front) : flipCanvas(right);
      }
      // 48x48 상반신 초상화 (얼굴 중심 깔끔하게 크롭!)
      const { c, g } = makeCanvas(48, 48);
      g.drawImage(atlas[key].front.idle, 0, 2, 48, 48, 0, 0, 48, 48);
      atlas[key].portrait = c.toDataURL();
    }
  }
  return atlas;
}
