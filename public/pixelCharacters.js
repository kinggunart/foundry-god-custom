// 16x18 정교한 찐 손도트 픽셀 캐릭터 엔진 (pixel-art-studio researcher / ranger / adventurer 스타일!)
// - 굵고 깔끔한 1px 플럼-다크 외곽선(#2b1f38)
// - 1x1 미니멀 도트 눈, 2~3톤 휴 시프팅 클러스터 셰이딩, 군더더기 없는 귀여운 비율
// - 3대 종족(클로드 여우족 / 제미나이 정령족 / 코덱스 메카족) x 각 3클래스 = 9종 고유 헤어·모자·의상·무기
// - 4방향(front, back, right, left) + 4프레임(idle, walk1, walk2, attack) -> 3배 정수(48x54) 선명 출력!

const W = 16;
const H = 18;
const SCALE = 3; // 16x18 -> 48x54 (선명한 정수 픽셀!)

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

// 1px 자동 플럼-다크 실루엣 외곽선 (researcher/adventurer 핵심 스타일!)
function renderGrid(grid, pal, outlineHex = '#2a1f36') {
  const { c, g } = makeCanvas(W, H);
  const filled = (x, y) => {
    if (y < 0 || y >= H || x < 0 || x >= W) return false;
    const ch = grid[y]?.[x];
    return ch && ch !== '.';
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = grid[y]?.[x] || '.';
      if (ch !== '.') {
        const col = pal[ch];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      } else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        g.fillStyle = outlineHex;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

// 문자열 행 배열을 편집 가능한 2D 문자 배열로 변환
function toGrid(rows) {
  return rows.map((r) => r.padEnd(W, '.').slice(0, W).split(''));
}

function setPx(grid, x, y, ch) {
  if (y >= 0 && y < H && x >= 0 && x < W) grid[y][x] = ch;
}

// ── 9종 클래스별 팔레트 (휴 시프팅 3톤 + 짙은 플럼 외곽선) ──
const CLASS_PALETTES = {
  // 🦊 클로드족 (테라코타 여우 수인)
  claude_architect: {
    o: '#2a1c2b', // 외곽선/눈
    H: '#ffad78', h: '#e36e3b', d: '#9c3b1e', // 헤어 (하이라이트/메인/섀도우)
    S: '#ffe0c4', s: '#dfa785', // 피부 (밝음/음영)
    w: '#ffffff', // 흰자/셔츠/귀안
    C: '#4a6499', c: '#334873', k: '#222f4d', // 네이비 블레이저
    a: '#ef4444', // 빨간 넥타이
    P: '#3c3147', p: '#292133', // 바지/신발
    g: '#ffd15c', b: '#38bdf8' // 황금 만년필 / 설계도
  },
  claude_knight: {
    o: '#2a1c2b',
    H: '#ff9e66', h: '#d9572b', d: '#8f2d16',
    S: '#ffe0c4', s: '#dfa785',
    w: '#fff3e6',
    C: '#e85d4a', c: '#b8352a', k: '#7d1e1c', // 전사 붉은 갑옷/망토
    a: '#cbd5e1', // 은색 흉갑/검
    P: '#473642', p: '#2b1e29',
    g: '#facc15', b: '#f8fafc'
  },
  claude_scholar: {
    o: '#2a1c2b',
    H: '#ffb685', h: '#e07a47', d: '#a14623',
    S: '#ffe4cc', s: '#e0ad8b',
    w: '#fff9f0',
    C: '#e8c499', c: '#c99c6b', k: '#8f653c', // 베이지 학자 코트
    a: '#4a6b8a', // 안경테/리본
    P: '#4a3a3e', p: '#2e2228',
    g: '#f59e0b', b: '#fef3c7'
  },

  // ✨ 제미나이족 (스타라이트 정령)
  gemini_mage: {
    o: '#1f1c36',
    H: '#a8d5ff', h: '#528eff', d: '#2c53b8',
    S: '#ffefe6', s: '#dbb4b4',
    w: '#ffffff',
    C: '#7485ff', c: '#4854bd', k: '#2c3282', // 별자리 마법 로브
    a: '#c4b5fd', // 라벤더 장식
    P: '#2c2e5c', p: '#1b1d3d',
    g: '#7dd3fc', b: '#e0f2fe'
  },
  gemini_ranger: {
    o: '#1f1c36',
    H: '#8ee6ff', h: '#38bdf8', d: '#1d76b8',
    S: '#ffefe6', s: '#dbb4b4',
    w: '#f0f9ff',
    C: '#4ade80', c: '#299c62', k: '#1a6646', // 레인저 튜닉 (ranger 오마주!)
    a: '#38bdf8', // 시안 스카프
    P: '#3b4a5e', p: '#232c3d',
    g: '#fde047', b: '#bae6fd'
  },
  gemini_alchemist: {
    o: '#1f1c36',
    H: '#c4b5fd', h: '#8b5cf6', d: '#5b21b6',
    S: '#ffefe6', s: '#dbb4b4',
    w: '#fff5fa',
    C: '#f472b6', c: '#db2777', k: '#9d174d', // 크리에이터 코트
    a: '#fde047', // 골드 단추/리본
    P: '#3b2b54', p: '#241838',
    g: '#ec4899', b: '#a855f7'
  },

  // 🤖 코덱스족 (에메랄드 메카)
  codex_gunner: {
    o: '#152424',
    H: '#86efac', h: '#22c55e', d: '#127a3d',
    S: '#f7e0cc', s: '#cfa488',
    w: '#ecfdf5',
    C: '#334155', c: '#1e293b', k: '#0f172a', // 다크 테크웨어
    a: '#4ade80', // 네온 바이저 & 라인
    P: '#26343d', p: '#161f26',
    g: '#4ade80', b: '#fef08a'
  },
  codex_guardian: {
    o: '#152424',
    H: '#99f6e4', h: '#14b8a6', d: '#0f766e',
    S: '#f7e0cc', s: '#cfa488',
    w: '#f0fdfa',
    C: '#5eead4', c: '#14b8a6', k: '#0d6e66', // 민트 중장갑 아머
    a: '#facc15', // 코어 라이트
    P: '#2c3d42', p: '#182429',
    g: '#38bdf8', b: '#99f6e4'
  },
  codex_mechanic: {
    o: '#152424',
    H: '#bef264', h: '#65a30d', d: '#3f6212',
    S: '#f7e0cc', s: '#cfa488',
    w: '#f7fee7',
    C: '#475569', c: '#334155', k: '#1e293b', // 작업복
    a: '#facc15', // 노란 멜빵
    P: '#3d332c', p: '#241d18',
    g: '#38bdf8', b: '#cbd5e1' // 이마 고글 / 렌치
  }
};

// ── 16x18 정면/우측/후면 베이스 템플릿 (researcher & adventurer 비율 100% 기반!) ──
function buildSprite(raceKey, clsKey, view, frame) {
  const key = `${raceKey}_${clsKey}`;
  const pal = CLASS_PALETTES[key] || CLASS_PALETTES.codex_gunner;
  const bob = frame === 'walk1' ? -1 : 0;

  // 기본 16x18 그리드 (행 0~1: 귀/헤일로/안테나, 행 2~9: 머리/얼굴, 행 10~14: 몸통/팔, 행 15~16: 다리)
  let base;
  if (view === 'right') {
    base = toGrid([
      '................',
      '................',
      '.....HHHHH......',
      '....Hhhhhhh.....',
      '....hhhhhSS.....',
      '....hhhSSoS.....',
      '....hhhSSSs.....',
      '....ddhssss.....',
      '.....d..ss......',
      '....dCCCCCC.....',
      '....CCCCCCCC....',
      '....CCCcCCCS....',
      '....cCCccCC.....',
      '.....kkkkkk.....',
      '.....PP..PP.....',
      '.....pp..pp.....',
      '................',
      '................'
    ]);
  } else if (view === 'back') {
    base = toGrid([
      '................',
      '................',
      '.....HHHHHH.....',
      '....HhhhhhhH....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....ddhhhhdd....',
      '.....dddddd.....',
      '....CCCCCCCC....',
      '...SCCCCCCCCS...',
      '...SCCCCCCCCS...',
      '....cCCCCCCc....',
      '.....kkkkkk.....',
      '.....PP..PP.....',
      '.....pp..pp.....',
      '................',
      '................'
    ]);
  } else {
    // front (researcher / ranger 정면 감성!)
    base = toGrid([
      '................',
      '................',
      '.....HHHHHH.....',
      '....HhhhhhhH....',
      '....hhHhhHhh....',
      '....hSSooSSh....', // 눈 위치 아래에서 덮어씀
      '....hSSSSSSh....',
      '....dsSSSSsd....',
      '.....dssssd.....',
      '....CCCCCCCC....',
      '...SCCCCCCCCS...',
      '...SCCCCCCCCS...',
      '....cCCCCCCc....',
      '.....kkkkkk.....',
      '.....PP..PP.....',
      '.....pp..pp.....',
      '................',
      '................'
    ]);
    // 정면 눈: 깔끔한 1x1 도트 눈 2개!
    setPx(base, 5, 5, 'S');
    setPx(base, 6, 5, 'o');
    setPx(base, 7, 5, 'S');
    setPx(base, 8, 5, 'S');
    setPx(base, 9, 5, 'o');
    setPx(base, 10, 5, 'S');
  }

  // ── 1. 종족 시그니처 (머리 위 2px 여유 공간에 또렷하게!) ──
  if (raceKey === 'claude') {
    // 뾰족한 여우 귀 좌/우 (2x2)
    setPx(base, 4, 1, 'h'); setPx(base, 5, 1, 'H'); setPx(base, 4, 2, 'w');
    setPx(base, 10, 1, 'H'); setPx(base, 11, 1, 'h'); setPx(base, 11, 2, 'w');
    if (view === 'right') {
      // 측면 여우 꼬리
      setPx(base, 2, 12, 'h'); setPx(base, 3, 12, 'h');
      setPx(base, 1, 11, 'w'); setPx(base, 2, 11, 'H');
    }
  } else if (raceKey === 'gemini') {
    // 머리 위 떠 있는 별빛 헤일로
    setPx(base, 6, 0, 'g'); setPx(base, 7, 0, 'w'); setPx(base, 8, 0, 'w'); setPx(base, 9, 0, 'g');
  } else {
    // 에메랄드 메카 안테나
    setPx(base, 7, 0, 'H'); setPx(base, 8, 0, 'w');
    setPx(base, 7, 1, 'd'); setPx(base, 8, 1, 'h');
  }

  // ── 2. 클래스별 고유 헤어·안경·모자·의상 디테일 ──
  if (clsKey === 'architect') {
    if (view === 'front') {
      setPx(base, 7, 9, 'w'); setPx(base, 8, 9, 'w');
      setPx(base, 7, 10, 'a'); setPx(base, 8, 10, 'w');
      setPx(base, 7, 11, 'a'); setPx(base, 8, 11, 'w');
    }
    // 황금 만년필 (우측 손)
    setPx(base, 12, 9, 'w'); setPx(base, 12, 10, 'g'); setPx(base, 12, 11, 'g'); setPx(base, 12, 12, 'g');
  } else if (clsKey === 'knight') {
    // 은색 흉갑 + 대검
    if (view === 'front') {
      setPx(base, 6, 10, 'a'); setPx(base, 7, 10, 'b'); setPx(base, 8, 10, 'b'); setPx(base, 9, 10, 'a');
      setPx(base, 7, 11, 'g'); setPx(base, 8, 11, 'g');
    }
    // 우측 대검
    setPx(base, 13, 7, 'b'); setPx(base, 13, 8, 'b'); setPx(base, 13, 9, 'a');
    setPx(base, 12, 10, 'g'); setPx(base, 13, 10, 'g'); setPx(base, 14, 10, 'g');
    setPx(base, 13, 11, 'k');
  } else if (clsKey === 'scholar') {
    // researcher 스타일 가로 안경 + 긴 옆머리
    if (view === 'front') {
      setPx(base, 5, 5, 'w'); setPx(base, 6, 5, 'o'); setPx(base, 7, 5, 'a');
      setPx(base, 8, 5, 'a'); setPx(base, 9, 5, 'o'); setPx(base, 10, 5, 'w');
      setPx(base, 7, 10, 'w'); setPx(base, 8, 10, 'w');
      setPx(base, 7, 11, 'w'); setPx(base, 8, 11, 'w');
    }
    // 긴 옆머리
    setPx(base, 4, 8, 'd'); setPx(base, 11, 8, 'd');
    // 고서
    setPx(base, 12, 10, 'g'); setPx(base, 13, 10, 'b');
    setPx(base, 12, 11, 'g'); setPx(base, 13, 11, 'b');
  } else if (clsKey === 'mage') {
    // 긴 은하수 생머리 + 프리즘 지팡이
    setPx(base, 3, 6, 'h'); setPx(base, 3, 7, 'd'); setPx(base, 3, 8, 'd');
    setPx(base, 12, 6, 'h'); setPx(base, 12, 7, 'd'); setPx(base, 12, 8, 'd');
    if (view === 'front') {
      setPx(base, 7, 10, 'a'); setPx(base, 8, 10, 'a'); setPx(base, 7, 11, 'w'); setPx(base, 8, 11, 'w');
    }
    setPx(base, 13, 7, 'b'); setPx(base, 13, 8, 'g'); setPx(base, 13, 9, 'a');
    setPx(base, 13, 10, 'k'); setPx(base, 13, 11, 'k'); setPx(base, 13, 12, 'k');
  } else if (clsKey === 'ranger') {
    // ranger 스타일 캡 모자 챙 + 시안 스카프 + 포니테일
    setPx(base, 4, 3, 'a'); setPx(base, 11, 3, 'a');
    if (view === 'right') {
      setPx(base, 11, 3, 'a'); setPx(base, 12, 3, 'a'); // 캡 챙
      setPx(base, 2, 5, 'h'); setPx(base, 2, 6, 'd'); setPx(base, 3, 6, 'h'); // 포니테일
    }
    for (let x = 5; x <= 10; x++) setPx(base, x, 9, 'a'); // 시안 스카프
    setPx(base, 13, 8, 'g'); setPx(base, 13, 9, 'a'); setPx(base, 13, 10, 'a'); setPx(base, 13, 11, 'g');
  } else if (clsKey === 'alchemist') {
    // 보라 화가 베레모 + 앞치마 + 핑크 붓
    for (let x = 4; x <= 11; x++) setPx(base, x, 2, 'b');
    for (let x = 5; x <= 10; x++) setPx(base, x, 1, 'H');
    if (view === 'front') {
      setPx(base, 6, 10, 'w'); setPx(base, 7, 10, 'w'); setPx(base, 8, 10, 'w'); setPx(base, 9, 10, 'w');
      setPx(base, 6, 11, 'w'); setPx(base, 7, 11, 'a'); setPx(base, 8, 11, 'a'); setPx(base, 9, 11, 'w');
    }
    setPx(base, 13, 8, 'g'); setPx(base, 13, 9, 'g'); setPx(base, 13, 10, 'a'); setPx(base, 13, 11, 'k');
  } else if (clsKey === 'gunner') {
    // 네온 바이저(1px 깔끔한 고글 선!) + 블래스터
    if (view === 'front') {
      for (let x = 5; x <= 10; x++) setPx(base, x, 5, x === 6 ? 'w' : 'a');
    } else if (view === 'right') {
      setPx(base, 9, 5, 'a'); setPx(base, 10, 5, 'w');
    }
    if (view === 'front') {
      setPx(base, 7, 10, 'a'); setPx(base, 8, 10, 'a');
    }
    setPx(base, 12, 10, 'g'); setPx(base, 13, 10, 'g'); setPx(base, 14, 10, 'w');
    setPx(base, 12, 11, 'k');
  } else if (clsKey === 'guardian') {
    // 중장갑 어깨 + 대형 서버 방패
    setPx(base, 4, 9, 'C'); setPx(base, 11, 9, 'C');
    if (view === 'front') {
      setPx(base, 7, 10, 'a'); setPx(base, 8, 10, 'a');
    }
    // 우측 대형 방패
    setPx(base, 12, 9, 'C'); setPx(base, 13, 9, 'b');
    setPx(base, 12, 10, 'c'); setPx(base, 13, 10, 'g');
    setPx(base, 12, 11, 'c'); setPx(base, 13, 11, 'a');
    setPx(base, 12, 12, 'k'); setPx(base, 13, 12, 'c');
  } else {
    // 빌드 메카닉: 이마 파란 고글 + 노란 멜빵 + 대형 렌치
    if (view === 'front') {
      setPx(base, 5, 3, 'g'); setPx(base, 6, 3, 'w'); setPx(base, 9, 3, 'g'); setPx(base, 10, 3, 'w');
      setPx(base, 6, 10, 'a'); setPx(base, 9, 10, 'a');
      setPx(base, 6, 11, 'a'); setPx(base, 9, 11, 'a');
    }
    setPx(base, 12, 8, 'H'); setPx(base, 13, 8, 'b'); setPx(base, 14, 8, 'H');
    setPx(base, 13, 9, 'b'); setPx(base, 13, 10, 'b'); setPx(base, 13, 11, 'b');
  }

  // ── 3. 걷기 & 공격 프레임 모션 (1px 정교한 스텝!) ──
  if (frame === 'walk1') {
    // 왼발 들기
    setPx(base, 5, 15, '.'); setPx(base, 6, 15, '.');
    setPx(base, 5, 14, 'p'); setPx(base, 6, 14, 'p');
  } else if (frame === 'walk2') {
    // 오른발 들기
    setPx(base, 9, 15, '.'); setPx(base, 10, 15, '.');
    setPx(base, 9, 14, 'p'); setPx(base, 10, 14, 'p');
  } else if (frame === 'attack') {
    // 무기 반짝임/전진 스파크
    setPx(base, 14, 9, 'g');
    setPx(base, 15, 9, 'w');
    setPx(base, 14, 10, 'w');
  }

  // bob(-1px) 적용 시 전체 1px 위로 이동
  if (bob === -1) {
    base.shift();
    base.push(Array(W).fill('.'));
  }

  const raw = renderGrid(base, pal, pal.o);
  return scaleCanvas(raw, SCALE); // 48x54 선명한 정수 픽셀!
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
        const front = buildSprite(race, cls, 'front', f);
        const back = buildSprite(race, cls, 'back', f);
        const right = buildSprite(race, cls, 'right', f);
        // 맵 위에서는 기본 정면(front)이 가장 귀엽고 잘 읽히므로 right/left에 정면-측면 조합 제공
        atlas[key].front[f] = front;
        atlas[key].back[f] = back;
        atlas[key].right[f] = f === 'idle' ? front : right;
        atlas[key].left[f] = f === 'idle' ? flipCanvas(front) : flipCanvas(right);
      }
      // 48x48 초상화 (정면 idle 깔끔하게 크롭!)
      const { c, g } = makeCanvas(48, 48);
      g.drawImage(atlas[key].front.idle, 0, 0, 48, 48, 0, 0, 48, 48);
      atlas[key].portrait = c.toDataURL();
    }
  }
  return atlas;
}
