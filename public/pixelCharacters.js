// 24x28 고밀도 SD 치비 2D 픽셀 캐릭터 생성기 (팀파이트 매니저 / 카이로소프트 스타일)
// 3대 종족(클로드 여우족 · 제미나이 별정령족 · 지피티 메카족) × 3클래스 × 4프레임(idle, walk1, walk2, attack)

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
    outline: '#241418',
    skin: '#ffdfc4', skinShade: '#efb896', blush: '#ff9b8a',
    hair: '#e06c3e', hairLight: '#ff9b6b', hairDark: '#9e3c1e',
    suit: '#e87048', suitLight: '#ff9670', suitDark: '#a63e20',
    shirt: '#fff7f0', pants: '#3a2d36', shoe: '#261a20',
    eye: '#4a1d14', accent: '#ffd15c'
  },
  gemini: {
    outline: '#171936',
    skin: '#fff0e6', skinShade: '#e8c7be', blush: '#f9a8d4',
    hair: '#5a9eff', hairLight: '#a6d4ff', hairDark: '#2c5bc4',
    suit: '#4b68d8', suitLight: '#7a98ff', suitDark: '#2a3a8f',
    shirt: '#f4f8ff', pants: '#272c54', shoe: '#191d3b',
    eye: '#1d3b8a', accent: '#c4b5fd'
  },
  codex: {
    outline: '#0d211d',
    skin: '#f8e3d0', skinShade: '#ddb89b', blush: '#f9a8a8',
    hair: '#22c55e', hairLight: '#86efac', hairDark: '#127a3b',
    suit: '#16a34a', suitLight: '#4ade80', suitDark: '#0b5e2b',
    shirt: '#ecfdf5', pants: '#1f2d2a', shoe: '#111a18',
    eye: '#064e3b', accent: '#5eead4'
  }
};

function drawChibiFrame(raceKey, clsKey, frameName) {
  const p = RACE_PALETTES[raceKey] || RACE_PALETTES.codex;
  const { c, g } = makeCanvas(24, 28);
  const px = (x, y, col) => {
    if (x < 0 || y < 0 || x >= 24 || y >= 28) return;
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  };
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };

  const bob = frameName === 'walk1' ? -1 : frameName === 'walk2' ? 0 : 0;
  const lunge = frameName === 'attack' ? 2 : 0;
  const legL = frameName === 'walk1' ? -1 : frameName === 'walk2' ? 1 : 0;
  const legR = -legL;

  // ── 1. 클로드족 풍성한 여우 꼬리 (뒤 레이어) ──
  if (raceKey === 'claude') {
    const ty = 19 + bob + (frameName === 'walk1' ? -1 : 0);
    rect(2, ty - 1, 6, 5, p.outline);
    rect(3, ty, 4, 3, p.hair);
    rect(3, ty, 2, 2, p.shirt); // 흰 꼬리 끝
  }

  // ── 2. 다리 & 신발 (SD 2.5등신) ──
  rect(8 + lunge, 22 + legL, 3, 4, p.outline);
  rect(9 + lunge, 22 + legL, 1, 3, p.pants);
  rect(8 + lunge, 25 + legL, 3, 2, p.shoe);

  rect(13 + lunge, 22 + legR, 3, 4, p.outline);
  rect(14 + lunge, 22 + legR, 1, 3, p.pants);
  rect(13 + lunge, 25 + legR, 3, 2, p.shoe);

  // ── 3. 오피스 정장 몸통 + 셔츠 + 사원증 ──
  const by = 15 + bob;
  rect(7 + lunge, by, 10, 8, p.outline);
  rect(8 + lunge, by + 1, 8, 6, p.suit);
  rect(8 + lunge, by + 1, 8, 1, p.suitLight);
  rect(8 + lunge, by + 6, 8, 1, p.suitDark);
  // 셔츠 V넥 & 사원증
  rect(11 + lunge, by + 1, 2, 4, p.shirt);
  px(14 + lunge, by + 3, '#ffffff');
  px(14 + lunge, by + 4, '#38bdf8');

  // 왼팔 / 오른팔
  const armSwing = frameName === 'attack' ? -2 : (frameName === 'walk1' ? 1 : 0);
  rect(6 + lunge, by + 2 + armSwing, 2, 4, p.outline);
  px(6 + lunge, by + 3 + armSwing, p.suitLight);
  rect(16 + lunge, by + 2 - armSwing, 2, 4, p.outline);
  px(17 + lunge, by + 3 - armSwing, p.suitLight);

  // ── 4. 큰 SD 머리 + 굵은 1px 다크 아웃라인 ──
  const hy = 4 + bob;
  rect(6 + lunge, hy, 12, 11, p.outline);
  rect(5 + lunge, hy + 2, 14, 8, p.outline);
  // 얼굴 피부
  rect(7 + lunge, hy + 4, 10, 6, p.skin);
  rect(7 + lunge, hy + 9, 10, 1, p.skinShade);
  // 볼터치
  px(7 + lunge, hy + 8, p.blush);
  px(16 + lunge, hy + 8, p.blush);

  // 초롱초롱한 2x2 SD 눈 (흰 하이라이트!)
  rect(8 + lunge, hy + 6, 2, 2, p.eye);
  px(8 + lunge, hy + 6, '#ffffff');
  rect(14 + lunge, hy + 6, 2, 2, p.eye);
  px(14 + lunge, hy + 6, '#ffffff');
  // 입 (공격 시 힘찬 표정, 평소 미소)
  if (frameName === 'attack') {
    rect(11 + lunge, hy + 8, 2, 2, '#b91c1c');
  } else {
    px(11 + lunge, hy + 8, '#a15a4a');
    px(12 + lunge, hy + 8, '#a15a4a');
  }

  // 풍성한 머리카락 + 앞머리 + 하이라이트
  rect(6 + lunge, hy + 1, 12, 4, p.hair);
  rect(7 + lunge, hy + 1, 10, 1, p.hairLight);
  rect(6 + lunge, hy + 4, 2, 3, p.hairDark);
  rect(16 + lunge, hy + 4, 2, 3, p.hairDark);
  // 앞머리 텍스처
  px(9 + lunge, hy + 4, p.hair);
  px(12 + lunge, hy + 4, p.hair);
  px(14 + lunge, hy + 4, p.hair);

  // ── 5. 종족별 시그니처 머리 디테일 ──
  if (raceKey === 'claude') {
    // 뾰족한 테라코타 여우 귀 (1px 아웃라인 + 안쪽 크림)
    rect(5 + lunge, hy - 2, 4, 4, p.outline);
    rect(6 + lunge, hy - 1, 2, 2, p.hair);
    px(7 + lunge, hy, p.shirt);
    rect(15 + lunge, hy - 2, 4, 4, p.outline);
    rect(16 + lunge, hy - 1, 2, 2, p.hair);
    px(16 + lunge, hy, p.shirt);
  } else if (raceKey === 'gemini') {
    // 빛나는 4각 별빛 헤일로
    rect(8 + lunge, hy - 3, 8, 2, p.outline);
    rect(9 + lunge, hy - 3, 6, 1, p.hairLight);
    rect(11 + lunge, hy - 4, 2, 3, '#ffffff');
  } else {
    // 에메랄드 메카 안테나 + 사이버 바이저
    rect(11 + lunge, hy - 3, 2, 4, p.outline);
    px(11 + lunge, hy - 3, '#86efac');
    px(12 + lunge, hy - 3, '#ffffff');
    // 네온 바이저 글로우
    rect(8 + lunge, hy + 5, 8, 1, '#4ade80');
  }

  // ── 6. 클래스별 전용 2D 픽셀 무기/소품 ──
  const wx = 18 + lunge;
  const wy = by - 1 + (frameName === 'attack' ? -3 : 0);
  if (clsKey === 'architect') {
    // 황금 만년필 & 파란 설계도
    rect(wx, wy, 2, 7, p.outline);
    rect(wx, wy + 1, 1, 5, '#ffd15c');
    px(wx, wy, '#ffffff');
    rect(3 + lunge, by + 2, 3, 5, '#38bdf8');
  } else if (clsKey === 'knight') {
    // 기계식 키보드 대검 & 커피 방패
    rect(wx, wy - 2, 3, 9, p.outline);
    rect(wx + 1, wy - 1, 1, 6, '#e2e8f0');
    px(wx + 1, wy + 1, '#fb7185');
    px(wx + 1, wy + 3, '#38bdf8');
    rect(3 + lunge, by + 1, 4, 5, '#92400e');
    rect(4 + lunge, by + 2, 2, 3, '#fde68a');
  } else if (clsKey === 'scholar') {
    // 안경 + 문서책
    rect(7 + lunge, hy + 6, 10, 1, '#ffd15c');
    rect(wx, wy + 1, 4, 5, p.outline);
    rect(wx + 1, wy + 2, 2, 3, '#fef3c7');
  } else if (clsKey === 'mage') {
    // 별빛 프리즘 지팡이
    rect(wx, wy - 2, 3, 9, p.outline);
    rect(wx + 1, wy + 1, 1, 6, '#8b5cf6');
    rect(wx, wy - 2, 3, 3, '#38bdf8');
    px(wx + 1, wy - 1, '#ffffff');
  } else if (clsKey === 'ranger') {
    // 시안 레이저 활
    rect(wx, wy - 1, 3, 7, '#38bdf8');
    rect(wx, wy + 1, 1, 3, '#ffffff');
  } else if (clsKey === 'alchemist') {
    // 보라 베레모 + 거대 붓
    rect(6 + lunge, hy - 1, 12, 2, '#a855f7');
    rect(wx, wy - 1, 3, 8, p.outline);
    rect(wx + 1, wy, 1, 6, '#f59e0b');
    rect(wx, wy - 2, 3, 2, '#f472b6');
  } else if (clsKey === 'gunner') {
    // 에메랄드 코드 블래스터
    rect(wx - 1, wy + 2, 5, 3, p.outline);
    rect(wx, wy + 3, 3, 1, '#4ade80');
    if (frameName === 'attack') rect(wx + 3, wy + 2, 2, 3, '#fef08a');
  } else if (clsKey === 'guardian') {
    // 민트 서버 방패
    rect(wx - 1, wy, 4, 7, p.outline);
    rect(wx, wy + 1, 2, 5, '#14b8a6');
    px(wx, wy + 2, '#ccfbf1');
    px(wx + 1, wy + 4, '#4ade80');
  } else {
    // 빌드 메카닉 렌치
    rect(wx, wy, 3, 7, p.outline);
    rect(wx + 1, wy + 1, 1, 5, '#cbd5e1');
    rect(wx, wy, 3, 2, '#84cc16');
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
        const right = drawChibiFrame(race, cls, f);
        atlas[key].right[f] = right;
        atlas[key].left[f] = flipCanvas(right);
      }
      // 48x48 고선명 픽셀 초상화(2x 정수 확대)
      const { c, g } = makeCanvas(48, 48);
      g.drawImage(atlas[key].right.idle, 0, 0, 24, 24, 0, 2, 48, 48);
      atlas[key].portrait = c.toDataURL();
    }
  }
  return atlas;
}
