// 네이티브 48x56 (1도트 = 1px, 확대/믹셀 0%!) 고밀도 2D 픽셀 캐릭터 생성기
// 배경 타일(64x32), 가구(64x54), 몬스터(44x48)와 100% 동일한 픽셀 밀도를 공유!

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

const RACE_PALETTES = {
  claude: {
    outline: '#211217',
    skin: '#ffe1c6', skinMid: '#f4c5a3', skinShade: '#dfa17d', blush: '#ff9687',
    hair: '#e06c3e', hairHi: '#ffa275', hairDark: '#99381c',
    suit: '#e86f46', suitHi: '#ff9872', suitDark: '#a33c1e',
    shirt: '#fff9f2', shirtShade: '#e8dcd2',
    tie: '#c23623', pants: '#382b36', pantsHi: '#4f3e4d', shoe: '#24181e',
    eye: '#421912', eyeHi: '#ffffff', accent: '#ffd15c'
  },
  gemini: {
    outline: '#141733',
    skin: '#fff0e6', skinMid: '#f2d3c6', skinShade: '#d9b1a5', blush: '#f9a8d4',
    hair: '#4f96ff', hairHi: '#a6d4ff', hairDark: '#2652b8',
    suit: '#4663d6', suitHi: '#7896ff', suitDark: '#25358a',
    shirt: '#f4f8ff', shirtShade: '#d9e3f5',
    tie: '#7c3aed', pants: '#252a52', pantsHi: '#394075', shoe: '#161a36',
    eye: '#1b3885', eyeHi: '#ffffff', accent: '#c4b5fd'
  },
  codex: {
    outline: '#0b1f1b',
    skin: '#f9e3d0', skinMid: '#e6c3a8', skinShade: '#cca082', blush: '#f8a5a5',
    hair: '#22c55e', hairHi: '#86efac', hairDark: '#12783a',
    suit: '#159947', suitHi: '#4ade80', suitDark: '#0a5727',
    shirt: '#ecfdf5', shirtShade: '#cfe8dc',
    tie: '#0d9488', pants: '#1d2b28', pantsHi: '#2f4540', shoe: '#0e1715',
    eye: '#064e3b', eyeHi: '#ffffff', accent: '#5eead4'
  }
};

function drawNativeChibi(raceKey, clsKey, frameName) {
  const p = RACE_PALETTES[raceKey] || RACE_PALETTES.codex;
  const { c, g } = makeCanvas(48, 56);
  const px = (x, y, col) => {
    if (x < 0 || y < 0 || x >= 48 || y >= 56) return;
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  };
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // 1px 다크 아웃라인이 포함된 부드러운 라운드 픽셀 박스 (Tiny Questers 스타일 2px 코너 컷!)
  const box = (x, y, w, h, fill, hi = null, shade = null) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    if (rw >= 8 && rh >= 8) {
      rect(rx + 2, ry, rw - 4, rh, p.outline);
      rect(rx + 1, ry + 1, rw - 2, rh - 2, p.outline);
      rect(rx, ry + 2, rw, rh - 4, p.outline);
      rect(rx + 2, ry + 1, rw - 4, rh - 2, fill);
      rect(rx + 1, ry + 2, rw - 2, rh - 4, fill);
      if (hi && rh > 4) rect(rx + 3, ry + 1, rw - 6, 1, hi);
      if (shade && rh > 4) rect(rx + 3, ry + rh - 2, rw - 6, 1, shade);
    } else {
      rect(rx + 1, ry, rw - 2, rh, p.outline);
      rect(rx, ry + 1, rw, rh - 2, p.outline);
      rect(rx + 1, ry + 1, rw - 2, rh - 2, fill);
      if (hi && rh > 3) rect(rx + 2, ry + 1, rw - 4, 1, hi);
      if (shade && rh > 3) rect(rx + 2, ry + rh - 2, rw - 4, 1, shade);
    }
  };

  const bob = frameName === 'walk1' ? -1 : 0;
  const lunge = frameName === 'attack' ? 3 : 0;
  const legL = frameName === 'walk1' ? -2 : frameName === 'walk2' ? 1 : 0;
  const legR = -legL;

  // ── 1. 클로드족 풍성한 여우 꼬리 (48x56 네이티브 1px 곡선) ──
  if (raceKey === 'claude') {
    const ty = 37 + bob + (frameName === 'walk1' ? -1 : 0);
    box(5, ty - 1, 13, 9, p.hair, p.hairHi, p.hairDark);
    rect(6, ty, 5, 5, p.shirt);
    rect(7, ty + 4, 4, 2, p.shirtShade);
  }

  // ── 2. 다리 & 구두 (1px 정교한 셰이딩) ──
  box(16 + lunge, 43 + legL, 6, 9, p.pants, p.pantsHi, p.outline);
  box(15 + lunge, 50 + legL, 7, 4, p.shoe, '#4b3b44', p.outline);

  box(25 + lunge, 43 + legR, 6, 9, p.pants, p.pantsHi, p.outline);
  box(25 + lunge, 50 + legR, 7, 4, p.shoe, '#4b3b44', p.outline);

  // ── 3. 오피스 정장 몸통 (라펠, 셔츠, 넥타이, 사원증 1px 디테일!) ──
  const by = 29 + bob;
  box(14 + lunge, by, 19, 16, p.suit, p.suitHi, p.suitDark);
  // 셔츠 V넥
  rect(20 + lunge, by + 1, 7, 9, p.shirt);
  rect(21 + lunge, by + 9, 5, 2, p.shirtShade);
  // 넥타이
  rect(23 + lunge, by + 2, 1, 7, p.tie);
  px(22 + lunge, by + 3, p.tie);
  px(24 + lunge, by + 3, p.tie);
  // 정장 칼라(라펠) 음영
  rect(19 + lunge, by + 2, 1, 7, p.suitDark);
  rect(27 + lunge, by + 2, 1, 7, p.suitDark);
  // 사원증(ID 배지)
  rect(28 + lunge, by + 5, 4, 5, p.outline);
  rect(29 + lunge, by + 6, 2, 3, '#ffffff');
  px(29 + lunge, by + 6, '#38bdf8');

  // 왼팔 & 오른팔 (손 포함)
  const armSwing = frameName === 'attack' ? -3 : (frameName === 'walk1' ? 2 : 0);
  box(10 + lunge, by + 3 + armSwing, 5, 10, p.suit, p.suitHi, p.suitDark);
  rect(11 + lunge, by + 11 + armSwing, 3, 2, p.skin);

  box(32 + lunge, by + 3 - armSwing, 5, 10, p.suit, p.suitHi, p.suitDark);
  rect(33 + lunge, by + 11 - armSwing, 3, 2, p.skin);

  // ── 4. 고밀도 SD 머리 (24x22 1px 정교한 얼굴·눈·헤어 레이어!) ──
  const hy = 8 + bob;
  box(12 + lunge, hy + 2, 23, 20, p.skin, p.skin, p.skinShade);
  // 턱선 부드러운 음영
  rect(14 + lunge, hy + 20, 19, 1, p.skinShade);
  // 귀
  rect(11 + lunge, hy + 12, 2, 4, p.skinMid);
  rect(34 + lunge, hy + 12, 2, 4, p.skinMid);

  // 볼터치 (2x1 부드러운 분홍)
  rect(14 + lunge, hy + 16, 3, 2, p.blush);
  rect(30 + lunge, hy + 16, 3, 2, p.blush);

  // 초롱초롱한 4x4 고밀도 픽셀 눈 (캐치라이트 2개!)
  rect(16 + lunge, hy + 12, 4, 4, p.eye);
  rect(16 + lunge, hy + 12, 2, 2, p.eyeHi);
  px(19 + lunge, hy + 15, p.accent);

  rect(27 + lunge, hy + 12, 4, 4, p.eye);
  rect(27 + lunge, hy + 12, 2, 2, p.eyeHi);
  px(30 + lunge, hy + 15, p.accent);

  // 입 표정
  if (frameName === 'attack') {
    rect(21 + lunge, hy + 17, 5, 3, p.outline);
    rect(22 + lunge, hy + 18, 3, 1, '#fb7185');
  } else {
    rect(22 + lunge, hy + 18, 3, 1, '#9c5244');
    px(21 + lunge, hy + 17, '#9c5244');
    px(25 + lunge, hy + 17, '#9c5244');
  }

  // 풍성한 머리카락 볼륨 + 하이라이트 밴드 + 앞머리 컷!
  box(11 + lunge, hy, 25, 11, p.hair, p.hairHi, p.hairDark);
  // 하이라이트 반사광 밴드 (카이로소프트/팀파이트 매니저 스타일!)
  rect(14 + lunge, hy + 3, 5, 2, p.hairHi);
  rect(22 + lunge, hy + 2, 6, 2, p.hairHi);
  rect(30 + lunge, hy + 3, 3, 2, p.hairHi);
  // 옆머리 내려오기
  rect(11 + lunge, hy + 9, 4, 9, p.hair);
  rect(11 + lunge, hy + 10, 1, 8, p.outline);
  rect(14 + lunge, hy + 10, 1, 7, p.hairDark);
  rect(32 + lunge, hy + 9, 4, 9, p.hair);
  rect(35 + lunge, hy + 10, 1, 8, p.outline);
  rect(32 + lunge, hy + 10, 1, 7, p.hairDark);
  // 앞머리 갈라짐 디테일
  rect(15 + lunge, hy + 10, 3, 2, p.hair);
  rect(21 + lunge, hy + 10, 4, 3, p.hair);
  rect(28 + lunge, hy + 10, 3, 2, p.hair);

  // ── 5. 종족별 고밀도 시그니처 디테일 ──
  if (raceKey === 'claude') {
    // 뾰족한 삼각형 여우 귀 좌/우 (네모 박스 탈피!)
    for (let i = 0; i < 7; i++) {
      const w = 7 - i;
      rect(10 + lunge, hy + 2 - i, w, 1, p.outline);
      if (w > 2) rect(11 + lunge, hy + 2 - i, w - 2, 1, i > 4 ? p.hairHi : p.hair);
      if (i >= 1 && i <= 3) rect(12 + lunge, hy + 2 - i, Math.max(1, w - 4), 1, p.shirt);
      rect(37 - w + lunge, hy + 2 - i, w, 1, p.outline);
      if (w > 2) rect(38 - w + lunge, hy + 2 - i, w - 2, 1, i > 4 ? p.hairHi : p.hair);
      if (i >= 1 && i <= 3) rect(37 - w + 2 + lunge, hy + 2 - i, Math.max(1, w - 4), 1, p.shirt);
    }
  } else if (raceKey === 'gemini') {
    // 빛나는 4각 별빛 헤일로 + 반짝임
    rect(16 + lunge, hy - 5, 15, 3, p.outline);
    rect(17 + lunge, hy - 4, 13, 1, p.hairHi);
    rect(22 + lunge, hy - 7, 3, 7, '#ffffff');
    rect(21 + lunge, hy - 5, 5, 3, '#a6d4ff');
    px(23 + lunge, hy - 4, '#ffffff');
  } else {
    // 에메랄드 메카 안테나 + 네온 바이저
    rect(22 + lunge, hy - 6, 3, 7, p.outline);
    rect(23 + lunge, hy - 5, 1, 5, '#4ade80');
    box(21 + lunge, hy - 8, 5, 4, '#86efac', '#ffffff', '#22c55e');
    // 네온 사이버 바이저
    rect(15 + lunge, hy + 10, 17, 2, '#4ade80');
    rect(17 + lunge, hy + 10, 4, 1, '#dcfce7');
  }

  // ── 6. 클래스별 고밀도 1:1 픽셀 무기/장비 ──
  const wx = 36 + lunge;
  const wy = by - 2 + (frameName === 'attack' ? -5 : 0);
  if (clsKey === 'architect') {
    // 황금 만년필 & 파란 설계도
    box(wx, wy, 5, 14, '#ffd15c', '#fff0a6', '#b57614');
    rect(wx + 1, wy - 2, 3, 3, '#ffffff');
    box(6 + lunge, by + 3, 6, 10, '#38bdf8', '#bae6fd', '#0284c7');
  } else if (clsKey === 'knight') {
    // 기계식 키보드 대검 & 커피 방패
    box(wx, wy - 5, 6, 19, '#e2e8f0', '#ffffff', '#94a3b8');
    rect(wx + 2, wy - 2, 2, 2, '#fb7185');
    rect(wx + 2, wy + 2, 2, 2, '#38bdf8');
    rect(wx + 2, wy + 6, 2, 2, '#facc15');
    box(5 + lunge, by + 2, 8, 10, '#92400e', '#fde68a', '#451a03');
  } else if (clsKey === 'scholar') {
    // 금테 안경 + 문서책
    rect(15 + lunge, hy + 11, 6, 1, '#ffd15c');
    rect(26 + lunge, hy + 11, 6, 1, '#ffd15c');
    rect(21 + lunge, hy + 13, 5, 1, '#ffd15c');
    box(wx - 1, wy + 2, 8, 10, '#fef3c7', '#ffffff', '#d97706');
  } else if (clsKey === 'mage') {
    // 별빛 프리즘 지팡이
    box(wx + 1, wy + 2, 3, 14, '#8b5cf6', '#c4b5fd', '#4c1d95');
    box(wx - 1, wy - 4, 7, 7, '#38bdf8', '#ffffff', '#0284c7');
  } else if (clsKey === 'ranger') {
    // 시안 레이저 활
    box(wx, wy - 2, 5, 15, '#38bdf8', '#e0f2fe', '#0369a1');
    rect(wx + 1, wy + 1, 1, 9, '#ffffff');
  } else if (clsKey === 'alchemist') {
    // 보라 베레모 + 거대 스타일러스 붓
    box(11 + lunge, hy - 3, 24, 5, '#a855f7', '#e9d5ff', '#6b21a8');
    box(wx + 1, wy, 4, 15, '#f59e0b', '#fde68a', '#92400e');
    box(wx, wy - 4, 6, 5, '#f472b6', '#fbcfe8', '#be185d');
  } else if (clsKey === 'gunner') {
    // 에메랄드 코드 블래스터
    box(wx - 2, wy + 4, 10, 6, '#22c55e', '#86efac', '#14532d');
    if (frameName === 'attack') box(wx + 7, wy + 3, 5, 7, '#fef08a', '#ffffff', '#f59e0b');
  } else if (clsKey === 'guardian') {
    // 민트 서버 방패
    box(wx - 2, wy, 8, 14, '#14b8a6', '#99f6e4', '#0f766e');
    rect(wx, wy + 3, 4, 2, '#4ade80');
    rect(wx, wy + 7, 4, 2, '#38bdf8');
  } else {
    // 빌드 메카닉 렌치
    box(wx, wy, 6, 14, '#cbd5e1', '#ffffff', '#64748b');
    box(wx - 1, wy - 2, 8, 5, '#84cc16', '#d9f99d', '#3f6212');
  }

  return c;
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
      atlas[key] = { right: {}, left: {}, portrait: '' };
      for (const f of frames) {
        const right = drawNativeChibi(race, cls, f);
        atlas[key].right[f] = right;
        atlas[key].left[f] = flipCanvas(right);
      }
      // 48x48 상반신 네이티브 초상화 (1:1 크롭!)
      const { c, g } = makeCanvas(48, 48);
      g.drawImage(atlas[key].right.idle, 0, 2, 48, 48, 0, 0, 48, 48);
      atlas[key].portrait = c.toDataURL();
    }
  }
  return atlas;
}
