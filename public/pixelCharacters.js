// 네이티브 48x56 (1도트 = 1px, No Mixels!) 프로 픽셀 아트 캐릭터 생성기
// Tiny Questers(@bobddadoo) · 팀파이트 매니저 · 마왕성 스토리 디자인 원칙:
// 1. 유기적 곡선(타원·볼살·풍성한 헤어 클러스터) 먼저 채색 -> 마지막 1px 실루엣 자동 외곽선 패스!
// 2. 짙은 보라-잉크 외곽선(#1c1226) + 휴 시프팅 3~4단계 명암
// 3. 3대 종족(클로드 여우족 / 제미나이 정령족 / 코덱스 메카족) x 각 3클래스 = 9명 전부 고유 헤어·의상·무기!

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

// 1px 다크 아웃라인 자동 실루엣 패스 (Aseprite 정석 방식: 각진 사각형 없이 매끈한 유기적 외곽선!)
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

  const hasAlpha = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return srcData[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (srcData[idx + 3] > 20) {
        d[idx] = srcData[idx];
        d[idx + 1] = srcData[idx + 1];
        d[idx + 2] = srcData[idx + 2];
        d[idx + 3] = srcData[idx + 3];
      } else if (hasAlpha(x - 1, y) || hasAlpha(x + 1, y) || hasAlpha(x, y - 1) || hasAlpha(x, y + 1)) {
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

const RACE_PALETTES = {
  claude: {
    outline: '#24131c',
    skin: '#ffe3cc', skinMid: '#f7c8a8', skinShade: '#de9d7c', blush: '#ff8a80',
    hair: '#e86f3a', hairHi: '#ffab76', hairMid: '#c95024', hairDark: '#8c2d19',
    cloth: '#d95b38', clothHi: '#ff8c61', clothDark: '#8c2d1c',
    shirt: '#fff9f2', shirtShade: '#e8d8cc',
    pants: '#3a2b3d', pantsDark: '#261b29', shoe: '#2e1d24',
    eye: '#3b1512', eyeMid: '#7d291d', accent: '#ffd15c', cape: '#b91c1c', capeDark: '#7f1d1d'
  },
  gemini: {
    outline: '#161630',
    skin: '#fff0e8', skinMid: '#f2d5c9', skinShade: '#d6aeb0', blush: '#f48fb1',
    hair: '#4f8eff', hairHi: '#a8d5ff', hairMid: '#316be0', hairDark: '#1e3a8a',
    cloth: '#4358cc', clothHi: '#748cff', clothDark: '#263182',
    shirt: '#f2f7ff', shirtShade: '#d2dff5',
    pants: '#252854', pantsDark: '#17193b', shoe: '#1a1e42',
    eye: '#172e78', eyeMid: '#38bdf8', accent: '#c4b5fd', cape: '#6d28d9', capeDark: '#4c1d95'
  },
  codex: {
    outline: '#0d1f1c',
    skin: '#fae3d2', skinMid: '#e8c4aa', skinShade: '#c79c82', blush: '#f29494',
    hair: '#1eb854', hairHi: '#86efac', hairMid: '#15803d', hairDark: '#0b4f26',
    cloth: '#148544', clothHi: '#34d399', clothDark: '#0b4d2a',
    shirt: '#ecfdf5', shirtShade: '#c8e6d8',
    pants: '#1d2b30', pantsDark: '#111b1f', shoe: '#131f21',
    eye: '#064e3b', eyeMid: '#10b981', accent: '#5eead4', cape: '#0f766e', capeDark: '#115e59'
  }
};

function drawOrganicChibi(raceKey, clsKey, frameName) {
  const p = RACE_PALETTES[raceKey] || RACE_PALETTES.codex;
  const { c, g } = makeCanvas(48, 56);

  const px = (x, y, col) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (rx < 1 || ry < 1 || rx >= 47 || ry >= 55) return;
    g.fillStyle = col;
    g.fillRect(rx, ry, 1, 1);
  };
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const disc = (cx, cy, rx, ry, col) => {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(x, y, col);
      }
    }
  };

  const bob = frameName === 'walk1' ? -1 : 0;
  const lunge = frameName === 'attack' ? 2 : 0;
  const legL = frameName === 'walk1' ? -2 : frameName === 'walk2' ? 1 : 0;
  const legR = -legL;
  const armSwing = frameName === 'attack' ? -3 : (frameName === 'walk1' ? 2 : 0);

  const cx = 23 + lunge;
  const hy = 19 + bob; // 머리 중심 Y
  const by = 33 + bob; // 몸통 상단 Y

  // ── 1. 뒷레이어: 종족 꼬리 / 긴 뒷머리 / 클래스 망토 ──
  if (raceKey === 'claude') {
    // 풍성하고 둥글게 말린 여우 꼬리 + 크림색 끝부분
    const ty = 40 + bob + (frameName === 'walk1' ? -1 : 0);
    disc(cx - 11, ty, 6.5, 4.5, p.hairMid);
    disc(cx - 12, ty - 1, 5.5, 3.5, p.hair);
    disc(cx - 14, ty - 1, 3.2, 2.5, p.shirt);
    px(cx - 15, ty - 2, '#ffffff');
  }

  // 클래스별 뒷머리 (장발/포니테일)
  if (clsKey === 'scholar' || clsKey === 'mage') {
    disc(cx, hy + 8, 12.5, 11, p.hairDark);
    disc(cx, hy + 6, 11.5, 9.5, p.hairMid);
  } else if (clsKey === 'ranger') {
    // 옆으로 날리는 포니테일
    disc(cx - 12, hy + 2, 4.5, 7, p.hairMid);
    disc(cx - 13, hy + 1, 3.2, 5, p.hair);
    rect(cx - 11, hy - 2, 2, 3, '#38bdf8');
  }

  // 전사/메이지/가디언 등 뒤 망토
  if (clsKey === 'knight' || clsKey === 'mage') {
    rect(cx - 10, by + 1, 20, 14, p.capeDark);
    rect(cx - 8, by + 1, 16, 12, p.cape);
  }

  // ── 2. 다리 & 구두 (귀여운 2.2등신 SD 발걸음) ──
  // 왼다리
  rect(cx - 6, 44 + legL, 5, 6, p.pants);
  rect(cx - 6, 44 + legL, 2, 5, p.pantsDark);
  disc(cx - 4, 50 + legL, 3.5, 2.2, p.shoe);
  px(cx - 3, 49 + legL, '#64748b');
  // 오른다리
  rect(cx + 2, 44 + legR, 5, 6, p.pants);
  rect(cx + 5, 44 + legR, 2, 5, p.pantsDark);
  disc(cx + 4, 50 + legR, 3.5, 2.2, p.shoe);
  px(cx + 5, 49 + legR, '#64748b');

  // ── 3. 몸통 & 클래스별 고유 의상 (9명 전부 다른 실루엣!) ──
  const suitMain = clsKey === 'architect' ? '#2c3e66'
    : clsKey === 'scholar' ? '#d4a373'
      : clsKey === 'alchemist' ? '#6d28d9'
        : clsKey === 'mechanic' ? '#334155'
          : p.cloth;
  const suitHi = clsKey === 'architect' ? '#4a649c'
    : clsKey === 'scholar' ? '#f0c89c'
      : clsKey === 'alchemist' ? '#a78bfa'
        : clsKey === 'mechanic' ? '#64748b'
          : p.clothHi;
  const suitDark = clsKey === 'architect' ? '#1a2540'
    : clsKey === 'scholar' ? '#9c6b3b'
      : clsKey === 'alchemist' ? '#4c1d95'
        : clsKey === 'mechanic' ? '#1e293b'
          : p.clothDark;

  // 기본 상체 튜닉/자켓 (둥근 어깨)
  disc(cx, by + 6, 8.5, 7.2, suitMain);
  rect(cx - 7, by + 3, 14, 10, suitMain);
  rect(cx - 7, by + 11, 14, 2, suitDark);
  rect(cx - 5, by + 1, 10, 2, suitHi);

  // 클래스별 의상 디테일
  if (clsKey === 'architect' || clsKey === 'gunner') {
    // 셔츠 + 넥타이/스카프 + 사원증
    rect(cx - 3, by + 1, 6, 8, p.shirt);
    rect(cx - 1, by + 2, 2, 6, clsKey === 'architect' ? '#ef4444' : '#4ade80');
    rect(cx + 3, by + 5, 3, 4, '#ffffff');
    px(cx + 4, by + 6, '#38bdf8');
  } else if (clsKey === 'knight' || clsKey === 'guardian') {
    // 흉갑 + 어깨 아머 패드
    rect(cx - 5, by + 2, 10, 7, '#cbd5e1');
    rect(cx - 4, by + 3, 8, 2, '#ffffff');
    rect(cx - 1, by + 4, 2, 4, p.accent);
    disc(cx - 8, by + 3, 3.2, 2.5, '#94a3b8');
    disc(cx + 8, by + 3, 3.2, 2.5, '#94a3b8');
  } else if (clsKey === 'ranger' || clsKey === 'alchemist') {
    // 포인트 스카프 / 앞치마
    rect(cx - 6, by + 1, 12, 3, clsKey === 'ranger' ? '#38bdf8' : '#f472b6');
    rect(cx - 4, by + 4, 8, 8, p.shirt);
  } else if (clsKey === 'mechanic') {
    // 작업복 멜빵 + 공구 벨트
    rect(cx - 4, by + 1, 2, 9, '#facc15');
    rect(cx + 2, by + 1, 2, 9, '#facc15');
    rect(cx - 7, by + 9, 14, 2, '#92400e');
    rect(cx - 1, by + 9, 2, 2, '#fde047');
  } else {
    // 리서처 / 메이지 중앙 금장식 로브
    rect(cx - 2, by + 1, 4, 11, p.shirt);
    rect(cx - 1, by + 2, 2, 9, p.accent);
  }

  // 왼팔 & 오른팔 (부드러운 곡선 + 손)
  disc(cx - 9, by + 6 + armSwing, 2.8, 4.5, suitDark);
  disc(cx - 9, by + 5 + armSwing, 2.2, 3.5, suitMain);
  disc(cx - 9, by + 10 + armSwing, 2.0, 2.0, p.skin);

  disc(cx + 9, by + 6 - armSwing, 2.8, 4.5, suitDark);
  disc(cx + 9, by + 5 - armSwing, 2.2, 3.5, suitMain);
  disc(cx + 9, by + 10 - armSwing, 2.0, 2.0, p.skin);

  // ── 4. 둥글고 사랑스러운 SD 얼굴 (타원 볼살 + 큰 반짝이는 눈!) ──
  disc(cx, hy + 2, 10.5, 9.2, p.skin);
  // 턱 아래 부드러운 그림자
  disc(cx, hy + 8.5, 8.2, 2.2, p.skinShade);
  disc(cx, hy + 1, 9.6, 8.0, p.skin);
  // 귀
  disc(cx - 10, hy + 3, 1.8, 2.4, p.skinMid);
  disc(cx + 10, hy + 3, 1.8, 2.4, p.skinMid);

  // 분홍 볼터치 (2x2 부드러운 픽셀)
  rect(cx - 8, hy + 5, 3, 2, p.blush);
  rect(cx + 6, hy + 5, 3, 2, p.blush);

  // 큰 4x5 애니메이션 눈 (상단 다크 + 하단 컬러 홍채 + 2x2 흰 하이라이트!)
  const drawEye = (ex) => {
    rect(ex, hy + 1, 4, 5, p.eye);
    rect(ex, hy + 4, 4, 2, p.eyeMid);
    rect(ex, hy + 1, 2, 2, '#ffffff');
    px(ex + 3, hy + 4, '#ffffff');
  };
  drawEye(cx - 6);
  drawEye(cx + 3);

  // 입 표정
  if (frameName === 'attack') {
    rect(cx - 2, hy + 7, 5, 3, '#7f1d1d');
    rect(cx - 1, hy + 8, 3, 1, '#fb7185');
  } else {
    rect(cx - 1, hy + 7, 3, 1, '#a85a4c');
    px(cx - 2, hy + 6, '#c47b6c');
    px(cx + 2, hy + 6, '#c47b6c');
  }

  // ── 5. 풍성한 헤어스타일 & 휴 시프팅 광택 밴드 ──
  disc(cx, hy - 4, 11.8, 7.2, p.hair);
  disc(cx, hy - 6, 10.5, 5.2, p.hair);
  // 윗머리 광택 하이라이트 아치 (팀파이트 매니저/Tiny Questers 감성!)
  rect(cx - 7, hy - 8, 4, 2, p.hairHi);
  rect(cx - 1, hy - 9, 5, 2, p.hairHi);
  rect(cx + 6, hy - 8, 3, 2, p.hairHi);
  // 정수리 바보털(아호게) — 생동감!
  px(cx, hy - 12, p.hair);
  px(cx + 1, hy - 13, p.hairHi);

  // 옆머리 내려오기
  rect(cx - 11, hy - 3, 3, 10, p.hair);
  rect(cx - 9, hy - 2, 1, 8, p.hairMid);
  rect(cx + 9, hy - 3, 3, 10, p.hair);
  rect(cx + 9, hy - 2, 1, 8, p.hairMid);

  // 클래스별 앞머리 컷 (눈을 가리지 않고 초롱초롱하게 열어주는 프로 SD 비율!)
  rect(cx - 9, hy - 4, 4, 4, p.hair);
  rect(cx - 4, hy - 5, 6, 4, p.hair);
  rect(cx + 3, hy - 4, 5, 4, p.hair);
  px(cx - 2, hy - 1, p.hairMid);
  px(cx + 2, hy - 1, p.hairMid);

  // ── 6. 종족별 시그니처 (여우 귀 / 별빛 헤일로 / 에메랄드 안테나·바이저) ──
  if (raceKey === 'claude') {
    // 뾰족하고 복슬복슬한 여우 귀 좌/우
    for (let i = 0; i < 8; i++) {
      const w = Math.max(1, 7 - i);
      rect(cx - 12 + Math.floor(i * 0.3), hy - 7 - i, w, 1, i > 4 ? p.hairHi : p.hair);
      if (i >= 1 && i <= 4) rect(cx - 10 + Math.floor(i * 0.3), hy - 7 - i, Math.max(1, w - 3), 1, '#fff3e6');
      rect(cx + 13 - w - Math.floor(i * 0.3), hy - 7 - i, w, 1, i > 4 ? p.hairHi : p.hair);
      if (i >= 1 && i <= 4) rect(cx + 13 - w + 1 - Math.floor(i * 0.3), hy - 7 - i, Math.max(1, w - 3), 1, '#fff3e6');
    }
  } else if (raceKey === 'gemini') {
    // 떠 있는 황금-시안 별빛 헤일로
    rect(cx - 6, hy - 13, 13, 2, '#93c5fd');
    rect(cx - 4, hy - 13, 9, 1, '#ffffff');
    rect(cx - 1, hy - 16, 3, 7, '#e0f2fe');
    rect(cx - 3, hy - 14, 7, 3, '#7dd3fc');
    px(cx, hy - 13, '#ffffff');
  } else {
    // 에메랄드 메카 안테나 + 사이버 헤드셋
    rect(cx - 1, hy - 15, 2, 5, '#15803d');
    disc(cx, hy - 16, 2.5, 2.2, '#4ade80');
    px(cx, hy - 17, '#ffffff');
    // 귀 옆 사이버 헤드셋
    rect(cx - 12, hy + 1, 2, 5, '#334155');
    rect(cx - 12, hy + 2, 1, 3, '#4ade80');
    rect(cx + 11, hy + 1, 2, 5, '#334155');
    rect(cx + 12, hy + 2, 1, 3, '#4ade80');
  }

  // ── 7. 클래스별 고유 액세서리 & 무기 (실루엣 차별화!) ──
  const wx = cx + 12;
  const wy = by + 2 + (frameName === 'attack' ? -5 : 0);

  if (clsKey === 'architect') {
    // 황금 만년필 & 파란 설계도 두루마리
    rect(wx, wy - 4, 3, 14, '#f59e0b');
    rect(wx + 1, wy - 4, 1, 12, '#fef08a');
    rect(wx, wy - 7, 3, 3, '#e2e8f0');
    px(wx + 1, wy - 8, '#ffffff');
    rect(cx - 14, by + 3, 5, 9, '#0284c7');
    rect(cx - 13, by + 4, 3, 7, '#7dd3fc');
  } else if (clsKey === 'knight') {
    // 기계식 키보드 대검 & 방패
    rect(wx, wy - 10, 4, 18, '#cbd5e1');
    rect(wx + 1, wy - 10, 2, 16, '#f8fafc');
    px(wx + 1, wy - 6, '#fb7185');
    px(wx + 1, wy - 3, '#38bdf8');
    px(wx + 1, wy, '#facc15');
    rect(wx - 2, wy + 6, 8, 3, '#f59e0b');
    // 좌측 라운드 방패
    disc(cx - 12, by + 7, 4.2, 5.2, '#b45309');
    disc(cx - 12, by + 7, 2.5, 3.2, '#fde047');
  } else if (clsKey === 'scholar') {
    // 동그란 금테 안경 + 펼쳐진 고서
    rect(cx - 7, hy, 6, 1, '#facc15');
    rect(cx + 2, hy, 6, 1, '#facc15');
    rect(cx - 1, hy + 2, 3, 1, '#facc15');
    rect(wx - 2, wy + 1, 8, 9, '#d97706');
    rect(wx - 1, wy + 2, 6, 7, '#fffbeb');
    rect(wx, wy + 4, 4, 1, '#94a3b8');
    rect(wx, wy + 6, 4, 1, '#94a3b8');
  } else if (clsKey === 'mage') {
    // 별빛 프리즘 지팡이
    rect(wx + 1, wy - 2, 2, 18, '#7c3aed');
    disc(wx + 2, wy - 6, 4.2, 4.2, '#38bdf8');
    disc(wx + 2, wy - 7, 2.2, 2.2, '#ffffff');
  } else if (clsKey === 'ranger') {
    // 시안 에너지 롱보우
    rect(wx + 1, wy - 7, 2, 16, '#0284c7');
    rect(wx + 2, wy - 5, 2, 12, '#38bdf8');
    rect(wx, wy - 5, 1, 12, '#e0f2fe');
    if (frameName === 'attack') rect(wx + 2, wy, 7, 2, '#fef08a');
  } else if (clsKey === 'alchemist') {
    // 푹신한 보라 화가 베레모 + 대형 핑크 붓
    disc(cx - 1, hy - 10, 11, 4.2, '#9333ea');
    disc(cx - 2, hy - 11, 8, 2.5, '#c084fc');
    rect(wx + 1, wy - 3, 2, 16, '#d97706');
    disc(wx + 2, wy - 6, 3.5, 4, '#ec4899');
    px(wx + 2, wy - 8, '#fbcfe8');
  } else if (clsKey === 'gunner') {
    // 슬림 홀로그램 네온 바이저 + 에메랄드 블래스터
    rect(cx - 7, hy + 1, 15, 2, '#4ade80');
    rect(cx - 5, hy + 1, 4, 1, '#ffffff');
    rect(wx - 3, wy + 2, 10, 5, '#15803d');
    rect(wx - 2, wy + 3, 8, 2, '#4ade80');
    if (frameName === 'attack') disc(wx + 8, wy + 4, 3.2, 3.2, '#fef08a');
  } else if (clsKey === 'guardian') {
    // 대형 민트 서버 방패
    rect(wx - 2, wy - 2, 8, 14, '#0f766e');
    rect(wx - 1, wy - 1, 6, 12, '#14b8a6');
    rect(wx, wy + 1, 4, 2, '#86efac');
    rect(wx, wy + 5, 4, 2, '#7dd3fc');
    rect(wx, wy + 9, 4, 2, '#fde047');
  } else {
    // 이마 고글 + 대형 렌치
    rect(cx - 7, hy - 6, 6, 4, '#38bdf8');
    rect(cx + 2, hy - 6, 6, 4, '#38bdf8');
    rect(cx - 5, hy - 5, 2, 1, '#ffffff');
    rect(cx + 4, hy - 5, 2, 1, '#ffffff');
    rect(wx, wy - 3, 3, 15, '#94a3b8');
    rect(wx + 1, wy - 3, 1, 13, '#f8fafc');
    disc(wx + 1, wy - 5, 4, 3.2, '#84cc16');
    rect(wx, wy - 7, 2, 3, '#1e293b');
  }

  // 마지막 1px 유기적 실루엣 외곽선 패스!
  return applyOutline(c, p.outline);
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
        const right = drawOrganicChibi(race, cls, f);
        atlas[key].right[f] = right;
        atlas[key].left[f] = flipCanvas(right);
      }
      // 48x48 상반신 네이티브 초상화 (1:1 크롭!)
      const { c, g } = makeCanvas(48, 48);
      g.drawImage(atlas[key].right.idle, 0, 1, 48, 48, 0, 0, 48, 48);
      atlas[key].portrait = c.toDataURL();
    }
  }
  return atlas;
}
