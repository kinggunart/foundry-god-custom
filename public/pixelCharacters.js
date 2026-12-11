// 파스텔 소프트 모찌 픽셀 캐릭터 엔진 (사용자 첨부 레퍼런스 100% 반영!)
// 핵심 귀염 포인트 5가지:
// 1. 부드러운 컬러드 아웃라인(selout): 피부=#6e4945, 헤어=각 헤어색의 따뜻한 딥톤 (순수 검정/짙은 보라 X!)
// 2. 입 생략 + 동글동글 모찌 볼살 + 양볼 복숭아 홍조(#f7b2ad) + 아래쪽에 모인 2x2 투톤 보석 눈!
// 3. 뾰족 M자 앞머리 3가닥 + 양옆 폭신한 웨이브/트윈테일/단발/여우귀/베레모/미니햇/동그란 안경!
// 4. 부드러운 파스텔 휴 시프팅 팔레트 (살구-오렌지 / 스카이-라벤더 / 민트-에메랄드)
// 5. 24x32 고밀도 (SCALE=2 -> 48x64) 선명 정수 출력!

const W = 24;
const H = 32;
const SCALE = 2; // 48x64 선명 픽셀!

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

// 부드러운 컬러드 아웃라인 (인접 픽셀의 밝기/색상을 어둡고 따뜻하게 톤다운 -> 레퍼런스 특유의 말랑한 감성!)
function applySoftOutline(srcCanvas, fallbackHex = '#593d42') {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const { c, g } = makeCanvas(w, h);
  const srcData = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = g.createImageData(w, h);
  const d = out.data;

  const fr = parseInt(fallbackHex.slice(1, 3), 16);
  const fg = parseInt(fallbackHex.slice(3, 5), 16);
  const fb = parseInt(fallbackHex.slice(5, 7), 16);

  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (srcData[idx + 3] > 20) {
        d[idx] = srcData[idx];
        d[idx + 1] = srcData[idx + 1];
        d[idx + 2] = srcData[idx + 2];
        d[idx + 3] = srcData[idx + 3];
      } else {
        let nr = 0; let ng = 0; let nb = 0; let cnt = 0;
        for (const [dx, dy] of dirs) {
          const nx = x + dx; const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
            const nIdx = (ny * w + nx) * 4;
            if (srcData[nIdx + 3] > 20) {
              nr += srcData[nIdx];
              ng += srcData[nIdx + 1];
              nb += srcData[nIdx + 2];
              cnt += 1;
            }
          }
        }
        if (cnt > 0) {
          // 인접 색을 42%로 낮추고 따뜻한 코코아 톤과 블렌드 (Selout!)
          const ar = nr / cnt; const ag = ng / cnt; const ab = nb / cnt;
          d[idx] = Math.round(ar * 0.36 + fr * 0.38);
          d[idx + 1] = Math.round(ag * 0.32 + fg * 0.35);
          d[idx + 2] = Math.round(ab * 0.36 + fb * 0.38);
          d[idx + 3] = 255;
        }
      }
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

// 파스텔 소프트 9종 팔레트 (레퍼런스 시트 색감 그대로!)
const PASTEL_PALETTES = {
  // 🦊 클로드족 (따뜻한 살구·여우·크림 파스텔!)
  claude_architect: {
    o: '#5e3c38',
    H: '#ffd8a8', h: '#f2a266', m: '#db7d48', d: '#b55936', // 레퍼런스 4행4열 주황 여우 컬러!
    S: '#ffebd6', s: '#f0cbb0', b: '#f7aba6', w: '#fffaf5',
    eTop: '#9c362e', eBot: '#e37754', // 보석 같은 투톤 호박 눈!
    C: '#6b82b8', c: '#4d6296', k: '#364673', a: '#f06c6c',
    P: '#52445e', p: '#3b3045', g: '#ffd670', t: '#7dd3fc'
  },
  claude_knight: {
    o: '#5e393b',
    H: '#ffe6c7', h: '#f7c58b', m: '#de9f62', d: '#b87644', // 레퍼런스 1행1열 크림 여우 컬러!
    S: '#ffebd6', s: '#f0cbb0', b: '#f7aba6', w: '#fff9f2',
    eTop: '#a6333d', eBot: '#eb6e78', // 루비 투톤 눈!
    C: '#f07c74', c: '#d45858', k: '#9e3842', a: '#e2e8f0',
    P: '#5c4654', p: '#402f3b', g: '#ffe07d', t: '#ffffff'
  },
  claude_scholar: {
    o: '#573c36',
    H: '#d9a482', h: '#b57b5c', m: '#945b42', d: '#6e4030', // 레퍼런스 5행2열 안경 브라운 컬러!
    S: '#ffedd9', s: '#f0ccb3', b: '#f7aba6', w: '#fffdf7',
    eTop: '#3e7844', eBot: '#7ac771', // 에메랄드 안경 눈!
    C: '#f0d4b1', c: '#d4b087', k: '#a6825d', a: '#6e4f3a',
    P: '#594847', p: '#3d3030', g: '#f5b951', t: '#fff3d6'
  },

  // ✨ 제미나이족 (파스텔 스카이·라벤더·코튼캔디!)
  gemini_mage: {
    o: '#423c63',
    H: '#b8ecff', h: '#78c6ff', m: '#549ee8', d: '#3d74bd', // 레퍼런스 1행4열 스카이 단발 컬러!
    S: '#fff0e6', s: '#edd0c7', b: '#f7adc0', w: '#ffffff',
    eTop: '#7a3eb8', eBot: '#c77dff', // 보라 보석 눈!
    C: '#8b9eff', c: '#6578e0', k: '#4755ad', a: '#e2d4ff',
    P: '#474775', p: '#313157', g: '#a6e3ff', t: '#ffffff'
  },
  gemini_ranger: {
    o: '#3c4d66',
    H: '#d6f9ff', h: '#96e4f7', m: '#6cc4e0', d: '#4c99ba', // 레퍼런스 3행5열 파스텔 트윈테일 민트-스카이!
    S: '#fff0e6', s: '#edd0c7', b: '#f7adc0', w: '#f5fcff',
    eTop: '#357ab8', eBot: '#7cc7ff',
    C: '#78d9a6', c: '#52b886', k: '#3a8c67', a: '#8ce0ff',
    P: '#4d5d73', p: '#344154', g: '#ffe885', t: '#d6f5ff'
  },
  gemini_alchemist: {
    o: '#593b5c',
    H: '#ffc7e2', h: '#ff94c8', m: '#e66ca8', d: '#ba4b84', // 레퍼런스 2행4열 핑크 웨이브 컬러!
    S: '#fff0e6', s: '#edd0c7', b: '#f7adc0', w: '#fff7fb',
    eTop: '#b03a68', eBot: '#ff80ab',
    C: '#c9a6f7', c: '#a47ce0', k: '#7a55b8', a: '#ffe680',
    P: '#54416e', p: '#3a2b4f', g: '#ff85b3', t: '#e8d4ff'
  },

  // 🤖 코덱스족 (파스텔 민트·세이지·포레스트!)
  codex_gunner: {
    o: '#2f4a45',
    H: '#b3f2dc', h: '#72d4b8', m: '#4eb399', d: '#368776', // 레퍼런스 4행3열 민트 보브컷+미니햇!
    S: '#fce8d9', s: '#e8c7b3', b: '#f5a9a9', w: '#f5fffc',
    eTop: '#2b6e78', eBot: '#5cc7d6',
    C: '#526175', c: '#3a4659', k: '#262f3d', a: '#7ef2b8',
    P: '#3c4a57', p: '#27323d', g: '#7ef2b8', t: '#fff2a6'
  },
  codex_guardian: {
    o: '#2f4a42',
    H: '#99d9b4', h: '#62ad85', m: '#458a68', d: '#2f664d', // 레퍼런스 3행3열 포레스트 캣이어!
    S: '#f5dcc8', s: '#deb99e', b: '#f2a49b', w: '#f2fff9',
    eTop: '#b34d34', eBot: '#f08c5b',
    C: '#7ee0c8', c: '#52baa4', k: '#368c7d', a: '#ffe27a',
    P: '#3e5257', p: '#29383d', g: '#7dd3fc', t: '#ccf7ed'
  },
  codex_mechanic: {
    o: '#3d4d32',
    H: '#d4f291', h: '#9fd968', m: '#79b84b', d: '#548c34', // 레퍼런스 4행1열 연두 숏컷!
    S: '#fae6d4', s: '#e6c5ad', b: '#f5a9a9', w: '#fafff2',
    eTop: '#3e733b', eBot: '#7ed16b',
    C: '#64758a', c: '#48576b', k: '#313c4d', a: '#ffe070',
    P: '#574a42', p: '#3d332d', g: '#7dd3fc', t: '#e2e8f0'
  }
};

function drawPastelCuteChibi(raceKey, clsKey, view, frame) {
  const p = PASTEL_PALETTES[`${raceKey}_${clsKey}`] || PASTEL_PALETTES.codex_gunner;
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
  const legL = frame === 'walk1' ? -1 : frame === 'walk2' ? 1 : 0;
  const legR = -legL;
  const armS = frame === 'attack' ? -2 : (frame === 'walk1' ? 1 : 0);

  const cx = 11; // 중앙
  const hy = 7 + bob; // 동글동글 모찌 머리 (행 7..17)
  const by = 19 + bob; // 아담하고 귀여운 상체 (행 19..25)

  // ── 1. 뒷레이어: 폭신한 뒷머리(트윈테일/장발/웨이브) & 여우 꼬리 ──
  if (raceKey === 'claude') {
    rect(view === 'right' ? 3 : 4, 22 + bob, 4, 3, p.h);
    rect(view === 'right' ? 2 : 3, 21 + bob, 2, 2, p.w);
  }
  if (clsKey === 'mage' || clsKey === 'alchemist' || clsKey === 'scholar') {
    // 폭신한 웨이브/장발 뒷머리
    rect(cx - 6, hy + 4, 13, 10, p.m);
    rect(cx - 7, hy + 7, 2, 6, p.h);
    rect(cx + 6, hy + 7, 2, 6, p.h);
    px(cx - 7, hy + 12, p.d);
    px(cx + 7, hy + 12, p.d);
  } else if (clsKey === 'ranger') {
    // 레퍼런스 3행5열 스타일 양갈래 트윈테일!
    rect(cx - 8, hy + 7, 3, 5, p.h);
    rect(cx - 9, hy + 10, 2, 3, p.m);
    px(cx - 7, hy + 7, p.g); // 노란 머리끈!
    rect(cx + 6, hy + 7, 3, 5, p.h);
    rect(cx + 8, hy + 10, 2, 3, p.m);
    px(cx + 7, hy + 7, p.g);
  }

  // ── 2. 슬림하고 귀여운 다리 & 구두 ──
  rect(cx - 3, 25 + legL, 3, 4, p.P);
  rect(cx - 3, 28 + legL, 3, 2, p.p);
  rect(cx + 1, 25 + legR, 3, 4, p.P);
  rect(cx + 1, 28 + legR, 3, 2, p.p);

  // ── 3. 아담하고 세련된 상체 의상 (폭 8px 슬림!) ──
  rect(cx - 4, by, 9, 7, p.c);
  rect(cx - 3, by, 7, 2, p.C);
  rect(cx - 4, by + 6, 9, 1, p.k);

  if (clsKey === 'architect') {
    if (view !== 'back') {
      rect(cx - 1, by, 3, 5, p.w);
      rect(cx, by + 1, 1, 4, p.a);
    }
  } else if (clsKey === 'knight' || clsKey === 'guardian') {
    rect(cx - 3, by + 1, 7, 4, p.a);
    rect(cx - 2, by + 1, 5, 1, p.w);
    px(cx, by + 2, p.g);
  } else if (clsKey === 'alchemist' || clsKey === 'scholar') {
    if (view !== 'back') {
      rect(cx - 2, by + 1, 5, 5, p.w);
      rect(cx - 1, by, 3, 2, p.a);
    }
  } else if (clsKey === 'ranger') {
    rect(cx - 4, by, 9, 2, p.a);
  } else if (clsKey === 'mechanic') {
    if (view !== 'back') {
      rect(cx - 2, by, 1, 5, p.a);
      rect(cx + 2, by, 1, 5, p.a);
      rect(cx - 4, by + 5, 9, 1, '#925a38');
    }
  } else if (clsKey === 'gunner') {
    if (view !== 'back') rect(cx, by + 1, 1, 5, p.a);
  }

  // 귀여운 팔 & 작은 손
  rect(cx - 6, by + 1 + armS, 2, 4, p.c);
  rect(cx - 6, by + 5 + armS, 2, 2, p.S);
  rect(cx + 5, by + 1 - armS, 2, 4, p.c);
  rect(cx + 5, by + 5 - armS, 2, 2, p.S);

  // ── 4. 레퍼런스 핵심: 동글동글 파스텔 모찌 머리 (입 생략 + 2x2 투톤 보석 눈 + 볼 홍조!) ──
  if (view === 'back') {
    rect(cx - 5, hy + 1, 11, 10, p.h);
    rect(cx - 4, hy, 9, 2, p.H);
    rect(cx - 5, hy + 9, 11, 2, p.m);
  } else if (view === 'right') {
    rect(cx - 4, hy + 3, 9, 8, p.S);
    rect(cx - 3, hy + 10, 7, 1, p.s);
    // 측면 2x2 투톤 보석 눈
    px(cx + 2, hy + 7, p.eTop); px(cx + 3, hy + 7, p.eTop);
    px(cx + 2, hy + 8, p.eBot); px(cx + 3, hy + 8, p.eBot);
    px(cx + 1, hy + 9, p.b);
    // 폭신한 측면 헤어
    rect(cx - 6, hy + 1, 11, 5, p.h);
    rect(cx - 4, hy, 8, 2, p.H);
    rect(cx - 6, hy + 5, 6, 6, p.h);
    rect(cx - 6, hy + 9, 5, 2, p.m);
    px(cx + 4, hy + 5, p.h);
  } else {
    // 모찌 얼굴 윤곽 (가로 10px, 둥글게 모서리 1px 컷!)
    rect(cx - 5, hy + 3, 11, 7, p.S);
    rect(cx - 4, hy + 10, 9, 1, p.S);
    rect(cx - 3, hy + 10, 7, 1, p.s); // 부드러운 턱 그림자
    // 귀
    px(cx - 6, hy + 7, p.s);
    px(cx + 6, hy + 7, p.s);
    // 양볼 1x1 복숭아 홍조 (레퍼런스 감성!)
    px(cx - 4, hy + 9, p.b);
    px(cx + 4, hy + 9, p.b);

    // 2x2 투톤 보석 눈 (입 없음! 아래쪽에 모여 있어 극강 귀여움!)
    if (frame === 'attack') {
      // 공격 시 반짝이는 `> <` 또는 힘준 눈!
      rect(cx - 3, hy + 7, 2, 1, p.eTop); px(cx - 3, hy + 8, p.eBot); px(cx - 2, hy + 8, '#ffffff');
      rect(cx + 2, hy + 7, 2, 1, p.eTop); px(cx + 2, hy + 8, '#ffffff'); px(cx + 3, hy + 8, p.eBot);
    } else {
      px(cx - 3, hy + 7, p.eTop); px(cx - 2, hy + 7, p.eTop);
      px(cx - 3, hy + 8, p.eBot); px(cx - 2, hy + 8, p.eBot);
      px(cx + 2, hy + 7, p.eTop); px(cx + 3, hy + 7, p.eTop);
      px(cx + 2, hy + 8, p.eBot); px(cx + 3, hy + 8, p.eBot);
    }

    // 폭신한 윗머리 크라운 + 부드러운 파스텔 하이라이트 + 뾰족 M자 앞머리 3가닥!
    rect(cx - 6, hy + 2, 13, 4, p.h);
    rect(cx - 5, hy + 1, 11, 2, p.h);
    rect(cx - 4, hy, 9, 2, p.H);
    rect(cx - 3, hy + 2, 3, 1, p.H);
    rect(cx + 1, hy + 2, 3, 1, p.H);
    // 정수리 귀여운 바보털
    px(cx, hy - 1, p.H);
    // 폭신하게 얼굴을 감싸는 옆머리 (끝이 살짝 안으로 말림!)
    rect(cx - 6, hy + 5, 2, 5, p.h);
    px(cx - 5, hy + 10, p.m);
    rect(cx + 5, hy + 5, 2, 5, p.h);
    px(cx + 5, hy + 10, p.m);
    // 뾰족 앞머리 3가닥 (레퍼런스 시트 특유의 M자 뱅!)
    px(cx - 4, hy + 6, p.m);
    rect(cx - 1, hy + 5, 3, 2, p.h);
    px(cx, hy + 7, p.m);
    px(cx + 4, hy + 6, p.m);
  }

  // ── 5. 종족·클래스별 초귀여운 머리 장식 (레퍼런스 시트 오마주!) ──
  if (raceKey === 'claude') {
    // 1행1열 / 4행4열 스타일 둥글고 폭신한 여우/고양이 귀!
    rect(cx - 6, hy - 1, 4, 3, p.h);
    rect(cx - 5, hy - 2, 2, 2, p.H);
    px(cx - 5, hy, p.w);
    rect(cx + 3, hy - 1, 4, 3, p.h);
    rect(cx + 4, hy - 2, 2, 2, p.H);
    px(cx + 5, hy, p.w);
  } else if (raceKey === 'gemini') {
    if (clsKey === 'alchemist') {
      // 2행4열 스타일 토끼 귀 머리띠/리본!
      rect(cx - 3, hy - 3, 2, 4, p.w); px(cx - 2, hy - 2, p.h);
      rect(cx + 2, hy - 3, 2, 4, p.w); px(cx + 2, hy - 2, p.h);
    } else if (clsKey === 'mage') {
      // 2행1열 스타일 작은 황금 티아라 + 별빛!
      rect(cx - 2, hy - 2, 5, 2, '#ffe07d');
      px(cx, hy - 3, '#ffffff');
    } else {
      // 1행4열 스타일 상단 빨간 리본/핀!
      rect(cx - 2, hy - 2, 5, 2, '#f06c7a');
      px(cx, hy - 1, '#ffd670');
    }
  } else {
    if (clsKey === 'gunner') {
      // 4행3열 스타일 비스듬한 미니 탑햇!
      rect(cx + 1, hy - 3, 5, 3, '#3c4a57');
      rect(cx, hy - 1, 7, 1, '#7ef2b8');
    } else if (clsKey === 'guardian') {
      // 3행3열 스타일 폭신한 캣-메카 귀!
      rect(cx - 6, hy - 1, 3, 3, p.h); px(cx - 5, hy, p.a);
      rect(cx + 4, hy - 1, 3, 3, p.h); px(cx + 5, hy, p.a);
    } else {
      // 이마에 얹은 파스텔 하늘 고글!
      rect(cx - 4, hy + 2, 3, 2, p.g); px(cx - 3, hy + 2, '#ffffff');
      rect(cx + 2, hy + 2, 3, 2, p.g); px(cx + 3, hy + 2, '#ffffff');
    }
  }

  // 리서처 동그란 안경 (5행2열 스타일!)
  if (clsKey === 'scholar' && view === 'front') {
    rect(cx - 4, hy + 6, 4, 1, p.a); rect(cx - 4, hy + 9, 4, 1, p.a);
    rect(cx + 1, hy + 6, 4, 1, p.a); rect(cx + 1, hy + 9, 4, 1, p.a);
    px(cx, hy + 7, p.a);
  }

  // ── 6. 클래스별 귀여운 소품/무기 ──
  const wx = cx + 7;
  const wy = by + (frame === 'attack' ? -3 : 0);
  if (clsKey === 'architect') {
    rect(wx, wy - 1, 2, 7, p.g); px(wx, wy - 2, '#ffffff');
  } else if (clsKey === 'knight') {
    rect(wx, wy - 5, 2, 10, '#f8fafc'); rect(wx - 1, wy + 3, 4, 2, p.g);
  } else if (clsKey === 'scholar') {
    rect(wx - 1, wy + 1, 4, 5, p.g); rect(wx, wy + 2, 2, 3, p.t);
  } else if (clsKey === 'mage') {
    rect(wx, wy - 1, 2, 10, '#9b7be8'); rect(wx - 1, wy - 4, 4, 3, p.g); px(wx, wy - 3, '#ffffff');
  } else if (clsKey === 'ranger') {
    rect(wx, wy - 3, 2, 9, p.a);
    if (frame === 'attack') rect(wx + 2, wy + 1, 4, 1, p.g);
  } else if (clsKey === 'alchemist') {
    rect(wx, wy - 1, 2, 9, '#d99e62'); rect(wx - 1, wy - 3, 3, 3, p.g);
  } else if (clsKey === 'gunner') {
    rect(wx - 1, wy + 2, 5, 3, p.c); rect(wx, wy + 2, 4, 1, p.a);
  } else if (clsKey === 'guardian') {
    rect(wx - 1, wy, 4, 8, p.c); rect(wx, wy + 2, 2, 3, p.a);
  } else {
    rect(wx, wy - 1, 2, 8, p.t); rect(wx - 1, wy - 3, 4, 3, p.H);
  }

  const outlined = applySoftOutline(c, p.o);
  return scaleCanvas(outlined, SCALE); // 48x64 초귀여운 파스텔 픽셀!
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
        const front = drawPastelCuteChibi(race, cls, 'front', f);
        const back = drawPastelCuteChibi(race, cls, 'back', f);
        const right = drawPastelCuteChibi(race, cls, 'right', f);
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
