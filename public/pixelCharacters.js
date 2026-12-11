// 네이티브 48x64 (픽셀 수 가로 2배 x 세로 2배 = 4배 고밀도!) 파스텔 모찌 픽셀 캐릭터 엔진
// - 부드러운 컬러드 아웃라인(selout) + 4단계 파스텔 휴 시프팅 셰이딩
// - 촘촘한 48x64 1도트=1px: 4x5 투톤 보석 눈(캐치라이트 2개), 5가닥 곡선 앞머리, 엔젤링 하이라이트
// - 입체적인 3/4 측면(옆모습): 수직 반갈라짐 없이 둥근 뒤통수·볼선·귀 앞 S자 옆머리·입체 어깨 구현!

const W = 48;
const H = 64;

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

// 4방향(상하좌우) 1px 깔끔한 다크-코코아 외곽선 패스 (뭉개짐 없이 선명한 도트 실루엣!)
function addBoldOutline(srcCanvas, outlineHex = '#322024') {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const { c, g } = makeCanvas(w, h);
  const srcData = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = g.createImageData(w, h);
  const d = out.data;

  const or = parseInt(outlineHex.slice(1, 3), 16);
  const og = parseInt(outlineHex.slice(3, 5), 16);
  const ob = parseInt(outlineHex.slice(5, 7), 16);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (srcData[idx + 3] > 128) {
        d[idx] = srcData[idx];
        d[idx + 1] = srcData[idx + 1];
        d[idx + 2] = srcData[idx + 2];
        d[idx + 3] = srcData[idx + 3];
      } else {
        let hit = false;
        for (const [dx, dy] of dirs) {
          const nx = x + dx; const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && srcData[(ny * w + nx) * 4 + 3] > 128) {
            hit = true;
            break;
          }
        }
        if (hit) {
          d[idx] = or;
          d[idx + 1] = og;
          d[idx + 2] = ob;
          d[idx + 3] = 255;
        }
      }
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

// 부드러운 컬러드 아웃라인 (Selout: 인접 색상을 따뜻하게 톤다운)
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
              nr += srcData[nIdx]; ng += srcData[nIdx + 1]; nb += srcData[nIdx + 2]; cnt += 1;
            }
          }
        }
        if (cnt > 0) {
          d[idx] = Math.round((nr / cnt) * 0.36 + fr * 0.36);
          d[idx + 1] = Math.round((ng / cnt) * 0.32 + fg * 0.34);
          d[idx + 2] = Math.round((nb / cnt) * 0.36 + fb * 0.36);
          d[idx + 3] = 255;
        }
      }
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

const PASTEL_PALETTES = {
  claude_architect: {
    o: '#5e3c38',
    H: '#ffe0b5', h: '#f5a96b', m: '#de814b', d: '#b85b37',
    S: '#ffedd9', s: '#f0ccb3', b: '#f7a8a3', w: '#fffbf5',
    eTop: '#8f3029', eMid: '#c95742', eBot: '#f0946c',
    C: '#6d86bd', c: '#4d6399', k: '#354573', a: '#f06c6c',
    P: '#52445e', p: '#392e42', g: '#ffd873', t: '#7dd3fc'
  },
  claude_knight: {
    o: '#5e393b',
    H: '#ffebd1', h: '#f7c88e', m: '#e0a265', d: '#ba7845',
    S: '#ffedd9', s: '#f0ccb3', b: '#f7a8a3', w: '#fffaf2',
    eTop: '#9c2d38', eMid: '#d4505e', eBot: '#f58c96',
    C: '#f28078', c: '#d65a5a', k: '#9e3842', a: '#e2e8f0',
    P: '#5c4654', p: '#402f3b', g: '#ffe280', t: '#ffffff'
  },
  claude_scholar: {
    o: '#573c36',
    H: '#e0ae8b', h: '#ba8060', m: '#995f44', d: '#734332',
    S: '#ffefe0', s: '#f0ccb3', b: '#f7a8a3', w: '#fffdf7',
    eTop: '#336e3b', eMid: '#59a359', eBot: '#94db84',
    C: '#f2d7b6', c: '#d6b289', k: '#a8845e', a: '#6e4f3a',
    P: '#594847', p: '#3d3030', g: '#f5bc54', t: '#fff3d6'
  },
  gemini_mage: {
    o: '#423c63',
    H: '#c2f0ff', h: '#7ccaff', m: '#56a1eb', d: '#3d75bf',
    S: '#fff1e8', s: '#edd0c7', b: '#f7abc0', w: '#ffffff',
    eTop: '#6c32ab', eMid: '#9f5ce0', eBot: '#d99eff',
    C: '#8fa2ff', c: '#677be3', k: '#4755ad', a: '#e5d6ff',
    P: '#474775', p: '#313157', g: '#a6e3ff', t: '#ffffff'
  },
  gemini_ranger: {
    o: '#3c4d66',
    H: '#dcfbff', h: '#99e6f7', m: '#6ec6e3', d: '#4d9bbd',
    S: '#fff1e8', s: '#edd0c7', b: '#f7abc0', w: '#f5fcff',
    eTop: '#2c6ead', eMid: '#54a2eb', eBot: '#99d9ff',
    C: '#7cdca9', c: '#54ba88', k: '#3a8c67', a: '#8ce0ff',
    P: '#4d5d73', p: '#344154', g: '#ffe885', t: '#d6f5ff'
  },
  gemini_alchemist: {
    o: '#593b5c',
    H: '#ffd1e8', h: '#ff99cc', m: '#e870ab', d: '#bd4d87',
    S: '#fff1e8', s: '#edd0c7', b: '#f7abc0', w: '#fff7fb',
    eTop: '#a33160', eMid: '#de5b8d', eBot: '#ff9ec2',
    C: '#cca9fa', c: '#a67ee3', k: '#7a55b8', a: '#ffe680',
    P: '#54416e', p: '#3a2b4f', g: '#ff85b3', t: '#e8d4ff'
  },
  codex_gunner: {
    o: '#2f4a45',
    H: '#bdf5e1', h: '#75d6bb', m: '#50b59b', d: '#368a78',
    S: '#fce9da', s: '#e8c7b3', b: '#f5a7a7', w: '#f5fffc',
    eTop: '#23616b', eMid: '#439ead', eBot: '#7ee0ed',
    C: '#546478', c: '#3b485c', k: '#262f3d', a: '#7ef2b8',
    P: '#3c4a57', p: '#27323d', g: '#7ef2b8', t: '#fff2a6'
  },
  codex_guardian: {
    o: '#2f4a42',
    H: '#a3deb9', h: '#65b088', m: '#468c6a', d: '#2f694f',
    S: '#f5ddc9', s: '#deb99e', b: '#f2a49b', w: '#f2fff9',
    eTop: '#a6432b', eMid: '#de7349', eBot: '#ffb37d',
    C: '#82e3cb', c: '#54bca6', k: '#368c7d', a: '#ffe27a',
    P: '#3e5257', p: '#29383d', g: '#7dd3fc', t: '#ccf7ed'
  },
  codex_mechanic: {
    o: '#3d4d32',
    H: '#daf59a', h: '#a2db6b', m: '#7cba4d', d: '#558f34',
    S: '#fae7d6', s: '#e6c5ad', b: '#f5a7a7', w: '#fafff2',
    eTop: '#336630', eMid: '#5ba350', eBot: '#99e082',
    C: '#66788d', c: '#4a596e', k: '#313c4d', a: '#ffe070',
    P: '#574a42', p: '#3d332d', g: '#7dd3fc', t: '#e2e8f0'
  }
};

function drawHiResCuteChibi(raceKey, clsKey, view, frame) {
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
  // 뾰족한 머리카락 가닥 (위에서 아래로 가늘어지는 곡선 픽셀!)
  const strand = (x, y, w, len, tilt, col, tipCol) => {
    for (let i = 0; i < len; i++) {
      const cw = Math.max(1, Math.round(w * (1 - i / (len + 1))));
      const cxOff = Math.round((i / len) * tilt);
      rect(x + cxOff - Math.floor(cw / 2), y + i, cw, 1, i >= len - 2 ? tipCol : col);
    }
  };

  const bob = frame === 'cheer' ? -2 : (frame === 'walk1' || frame === 'walk3' ? -1 : (frame === 'work1' ? 1 : 0));
  const legL = frame === 'walk1' ? -2 : frame === 'walk2' ? 1 : frame === 'walk3' ? 2 : frame === 'walk4' ? -1 : (frame === 'cheer' ? -1 : 0);
  const legR = frame === 'cheer' ? -1 : -legL;
  const armS = frame === 'cheer' ? -5 : frame === 'attack' ? -3 : frame === 'work1' ? -2 : frame === 'work2' ? 1 : (frame === 'walk1' ? 2 : frame === 'walk3' ? -2 : 0);
  const isBlinking = frame === 'blink' || frame === 'rest';
  const isCheering = frame === 'cheer';

  const cx = 23;
  const hy = 23 + bob; // 머리 중심 Y
  const by = 37 + bob; // 상체 시작 Y

  // ── 1. 뒷레이어: 폭신한 뒷머리(웨이브/트윈테일) & 꼬리 & 망토 ──
  if (raceKey === 'claude') {
    const tx = view === 'right' ? cx - 12 : cx - 10;
    disc(tx, 46 + bob, 5.5, 3.8, p.h);
    disc(tx - 2, 45 + bob, 3.2, 2.5, p.w);
    px(tx - 3, 44 + bob, '#ffffff');
  }

  if (clsKey === 'mage' || clsKey === 'alchemist' || clsKey === 'scholar') {
    // 풍성한 웨이브 뒷머리 (좌우 곡선 퍼짐!)
    const shift = view === 'right' ? -3 : 0;
    disc(cx + shift, hy + 8, 13.5, 11.5, p.m);
    disc(cx + shift - 8, hy + 13, 5.0, 5.5, p.h);
    disc(cx + shift + 8, hy + 13, 5.0, 5.5, p.h);
    disc(cx + shift - 9, hy + 16, 3.5, 3.5, p.d);
    disc(cx + shift + 9, hy + 16, 3.5, 3.5, p.d);
  } else if (clsKey === 'ranger') {
    // 찰랑이는 양갈래 트윈테일 + 노란 리본!
    const drawTail = (tx, dir) => {
      disc(tx, hy + 7, 4.5, 5.5, p.h);
      disc(tx + dir * 2, hy + 13, 4.0, 5.5, p.m);
      disc(tx + dir * 3, hy + 17, 2.5, 2.5, p.d);
      rect(tx - dir, hy + 3, 3, 3, p.g);
    };
    if (view === 'right') {
      drawTail(cx - 12, -1);
      drawTail(cx - 6, -1);
    } else {
      drawTail(cx - 12, -1);
      drawTail(cx + 12, 1);
    }
  }

  if (clsKey === 'knight' || clsKey === 'mage') {
    const shift = view === 'right' ? -2 : 0;
    disc(cx + shift, by + 10, 9.5, 9.0, p.k);
    disc(cx + shift, by + 9, 8.2, 7.8, p.c);
  }

  // ── 2. 아담하고 날씬한 다리 & 구두 (전신 레퍼런스 비율!) ──
  const lx = view === 'right' ? cx - 3 : cx - 4;
  const rx = view === 'right' ? cx + 2 : cx + 3;
  // 왼다리
  rect(lx - 1, 49 + legL, 4, 8, p.P);
  rect(lx - 1, 55 + legL, 4, 3, p.p);
  px(lx, 55 + legL, p.w);
  // 오른다리
  rect(rx - 1, 49 + legR, 4, 8, p.P);
  rect(rx - 1, 55 + legR, 4, 3, p.p);
  px(rx, 55 + legR, p.w);

  // ── 3. 아담하고 세련된 상체 의상 (머리보다 좁은 귀여운 치비 몸통!) ──
  // 뒤쪽 팔 (측면일 때 몸통 뒤로!)
  if (view === 'right') {
    rect(cx + 4, by + 3 - armS, 3, 8, p.k);
    disc(cx + 5, by + 11 - armS, 2.0, 2.0, p.s);
  }

  // 상체 튜닉/자켓/원피스
  disc(cx, by + 6, 7.5, 6.8, p.c);
  rect(cx - 6, by + 3, 13, 10, p.c);
  rect(cx - 5, by + 1, 11, 3, p.C);
  rect(cx - 7, by + 11, 15, 2, p.k); // 살짝 퍼지는 밑단 주름!
  rect(cx - 5, by + 11, 11, 1, p.C);

  // 클래스별 의상 디테일
  if (clsKey === 'architect') {
    if (view !== 'back') {
      const fx = view === 'right' ? cx + 1 : cx;
      rect(fx - 2, by + 1, 5, 9, p.w);
      rect(fx, by + 2, 1, 7, p.a);
      rect(fx + 3, by + 5, 2, 3, p.t);
    }
  } else if (clsKey === 'knight' || clsKey === 'guardian') {
    rect(cx - 5, by + 2, 11, 7, p.a);
    rect(cx - 4, by + 2, 9, 2, p.w);
    rect(cx - 1, by + 4, 3, 4, p.g);
  } else if (clsKey === 'alchemist' || clsKey === 'scholar') {
    if (view !== 'back') {
      const fx = view === 'right' ? cx + 1 : cx;
      rect(fx - 3, by + 2, 7, 9, p.w);
      rect(fx - 2, by + 1, 5, 2, p.a);
    }
  } else if (clsKey === 'ranger') {
    rect(cx - 6, by + 1, 13, 3, p.a);
    rect(cx - 2, by + 3, 5, 4, p.a);
  } else if (clsKey === 'mechanic') {
    if (view !== 'back') {
      rect(cx - 3, by + 1, 2, 9, p.a);
      rect(cx + 2, by + 1, 2, 9, p.a);
      rect(cx - 6, by + 9, 13, 2, '#925a38');
      rect(cx - 1, by + 9, 3, 2, '#ffe070');
    }
  } else if (clsKey === 'gunner') {
    if (view !== 'back') {
      const fx = view === 'right' ? cx + 1 : cx;
      rect(fx - 1, by + 2, 3, 8, p.a);
      rect(fx, by + 2, 1, 8, p.k);
    }
  }

  // 앞쪽 팔 & 작은 손
  if (view === 'right') {
    rect(cx - 5, by + 3 + armS, 4, 8, p.C);
    disc(cx - 3, by + 11 + armS, 2.2, 2.0, p.S);
  } else {
    rect(cx - 9, by + 3 + armS, 3, 8, p.c);
    disc(cx - 8, by + 11 + armS, 2.2, 2.0, p.S);
    rect(cx + 7, by + 3 - armS, 3, 8, p.c);
    disc(cx + 8, by + 11 - armS, 2.2, 2.0, p.S);
  }

  // ── 4. 촘촘한 48x64 모찌 얼굴 & 입체 헤어 (정면 / 입체 3/4 측면 / 후면!) ──
  const drawJewelEye = (ex, ey) => {
    // 4x5 초롱초롱한 3톤 보석 눈 + 2개 캐치라이트!
    rect(ex, ey, 4, 2, p.eTop);
    rect(ex, ey + 2, 4, 2, p.eMid);
    rect(ex + 1, ey + 4, 2, 1, p.eBot);
    rect(ex, ey, 2, 2, '#ffffff');
    px(ex + 3, ey + 3, '#ffffff');
  };

  if (view === 'back') {
    // 풍성한 둥근 뒤통수 + 레이어드 뒷머리 결!
    disc(cx, hy, 12.5, 11.2, p.h);
    disc(cx, hy - 3, 10.5, 6.5, p.H);
    disc(cx, hy + 5, 11.8, 6.5, p.h);
    rect(cx - 9, hy + 9, 19, 3, p.m);
    strand(cx - 7, hy + 7, 4, 6, -1, p.m, p.d);
    strand(cx, hy + 8, 5, 6, 0, p.m, p.d);
    strand(cx + 7, hy + 7, 4, 6, 1, p.m, p.d);
  } else if (view === 'right') {
    // ★ 입체 3/4 측면(옆모습): 수직 반갈라짐 완전 폐기!
    // 1) 뒤통수 풍성한 둥근 볼륨
    disc(cx - 3, hy - 1, 11.5, 10.5, p.h);
    disc(cx - 5, hy + 4, 9.5, 7.5, p.m);
    // 2) 앞쪽으로 살짝 나온 둥근 볼·얼굴 윤곽 (이마->볼->턱선 곡선!)
    disc(cx + 3, hy + 3, 8.8, 8.2, p.S);
    disc(cx + 6, hy + 5, 5.2, 4.5, p.S); // 귀여운 볼살 돌출!
    disc(cx + 2, hy + 10, 7.2, 2.2, p.s); // 부드러운 턱 음영
    // 3) 입체 3/4 눈 (앞쪽 큰 눈 + 반대편 살짝 보이는 작은 눈!)
    drawJewelEye(cx + 4, hy + 2);
    rect(cx + 10, hy + 3, 2, 4, p.eTop);
    px(cx + 10, hy + 3, '#ffffff');
    px(cx + 11, hy + 6, p.eBot);
    // 복숭아 볼 홍조
    rect(cx + 2, hy + 7, 3, 2, p.b);
    // 4) 윗머리 크라운 + 엔젤링 하이라이트 + 이마 위로 흐르는 입체 앞머리!
    disc(cx - 1, hy - 5, 12.2, 6.8, p.h);
    disc(cx - 2, hy - 7, 9.5, 4.2, p.H);
    // 엔젤링 반짝임 아치
    rect(cx - 7, hy - 7, 5, 2, p.H);
    rect(cx + 1, hy - 8, 5, 2, p.H);
    // 이마 앞쪽으로 자연스럽게 갈라져 내리는 앞머리 가닥들
    strand(cx + 3, hy - 4, 5, 7, 2, p.h, p.m);
    strand(cx + 8, hy - 3, 4, 6, 3, p.h, p.m);
    // 5) 귀 앞쪽으로 S자 곡선으로 흐르는 입체 옆머리 (얼굴과 뒤통수를 자연스럽게 연결!)
    disc(cx - 2, hy + 3, 4.2, 6.5, p.h);
    strand(cx - 1, hy + 4, 5, 10, 2, p.h, p.m);
    strand(cx - 6, hy + 5, 5, 9, -2, p.m, p.d);
    // 귀 살짝 보이기
    disc(cx - 3, hy + 5, 1.8, 2.2, p.s);
  } else {
    // ★ 정면: 동글동글 파스텔 모찌 얼굴 (입 생략 + 4x5 투톤 보석 눈 + 5가닥 곡선 앞머리!)
    disc(cx, hy + 3, 11.2, 9.2, p.S);
    disc(cx, hy + 10.5, 8.8, 2.2, p.s); // 부드러운 턱 그림자
    disc(cx, hy + 2, 10.4, 8.2, p.S);
    // 귀
    disc(cx - 11, hy + 4, 2.0, 2.5, p.s);
    disc(cx + 11, hy + 4, 2.0, 2.5, p.s);
    // 양볼 복숭아 홍조
    rect(cx - 9, hy + 7, 3, 2, p.b);
    rect(cx + 7, hy + 7, 3, 2, p.b);
    // 4x5 투톤 보석 눈 좌/우 (눈 깜빡임 / 휴식 / 환호 시 표정 변화!)
    if (isCheering) {
      px(cx - 8, hy + 5, p.eTop); rect(cx - 7, hy + 4, 2, 1, p.eTop); px(cx - 5, hy + 5, p.eTop);
      px(cx + 4, hy + 5, p.eTop); rect(cx + 5, hy + 4, 2, 1, p.eTop); px(cx + 7, hy + 5, p.eTop);
    } else if (isBlinking) {
      rect(cx - 7, hy + 5, 4, 1, p.eTop);
      px(cx - 8, hy + 4, p.eTop);
      rect(cx + 4, hy + 5, 4, 1, p.eTop);
      px(cx + 8, hy + 4, p.eTop);
    } else if (frame === 'attack') {
      rect(cx - 7, hy + 3, 4, 2, p.eTop); rect(cx - 7, hy + 5, 4, 2, p.eBot); rect(cx - 7, hy + 3, 2, 2, '#ffffff');
      rect(cx + 4, hy + 3, 4, 2, p.eTop); rect(cx + 4, hy + 5, 4, 2, p.eBot); rect(cx + 4, hy + 3, 2, 2, '#ffffff');
    } else {
      drawJewelEye(cx - 7, hy + 2);
      drawJewelEye(cx + 4, hy + 2);
    }

    // 폭신한 윗머리 크라운 + 엔젤링 하이라이트 밴드
    disc(cx, hy - 5, 12.8, 7.2, p.h);
    disc(cx, hy - 7, 10.5, 4.5, p.H);
    rect(cx - 8, hy - 7, 5, 2, p.H);
    rect(cx - 1, hy - 8, 5, 2, p.H);
    rect(cx + 5, hy - 7, 4, 2, p.H);
    // 정수리 귀여운 바보털
    strand(cx, hy - 14, 2, 4, 2, p.H, p.h);
    // 얼굴을 폭신하게 감싸는 좌우 옆머리 곡선
    strand(cx - 11, hy - 2, 5, 14, -1, p.h, p.m);
    strand(cx + 11, hy - 2, 5, 14, 1, p.h, p.m);
    // 뾰족 5가닥 곡선 앞머리 (레퍼런스 시트 특유의 정교한 뱅!)
    strand(cx - 8, hy - 3, 4, 7, -1, p.h, p.m);
    strand(cx - 4, hy - 3, 4, 6, 0, p.h, p.m);
    strand(cx, hy - 3, 5, 8, 0, p.h, p.m);
    strand(cx + 4, hy - 3, 4, 6, 0, p.h, p.m);
    strand(cx + 8, hy - 3, 4, 7, 1, p.h, p.m);
  }

  // ── 5. 종족·클래스별 초귀여운 머리 장식 ──
  const earShift = view === 'right' ? -1 : 0;
  if (raceKey === 'claude') {
    // 둥글고 폭신한 여우 귀 좌/우
    const drawFoxEar = (ex, flip) => {
      for (let i = 0; i < 8; i++) {
        const w = Math.max(2, 8 - i);
        rect(ex + (flip ? i * 0.4 : -w + 2), hy - 9 - i, w, 1, i > 5 ? p.H : p.h);
        if (i >= 1 && i <= 4) rect(ex + (flip ? i * 0.4 + 1 : -w + 4), hy - 9 - i, Math.max(1, w - 4), 1, p.w);
      }
    };
    drawFoxEar(cx - 6 + earShift, false);
    drawFoxEar(cx + 6 + earShift, true);
  } else if (raceKey === 'gemini') {
    if (clsKey === 'alchemist') {
      // 귀여운 토끼 귀 머리띠
      disc(cx - 4 + earShift, hy - 14, 2.5, 5.5, p.w);
      disc(cx - 4 + earShift, hy - 14, 1.2, 3.5, p.h);
      disc(cx + 4 + earShift, hy - 14, 2.5, 5.5, p.w);
      disc(cx + 4 + earShift, hy - 14, 1.2, 3.5, p.h);
    } else if (clsKey === 'mage') {
      // 작은 황금 티아라 + 보석
      rect(cx - 5 + earShift, hy - 12, 11, 3, '#ffe07d');
      rect(cx - 1 + earShift, hy - 15, 3, 4, '#fff6c2');
      px(cx + earShift, hy - 13, '#7dd3fc');
    } else {
      // 상단 코랄 리본
      disc(cx - 3 + earShift, hy - 12, 3.2, 2.2, '#f06c7a');
      disc(cx + 3 + earShift, hy - 12, 3.2, 2.2, '#f06c7a');
      rect(cx - 1 + earShift, hy - 13, 3, 2, '#ffd670');
    }
  } else {
    if (clsKey === 'gunner') {
      // 비스듬한 미니 탑햇 + 민트 리본
      rect(cx + 1 + earShift, hy - 17, 9, 6, '#3c4a57');
      rect(cx - 1 + earShift, hy - 12, 13, 2, '#546478');
      rect(cx + 1 + earShift, hy - 13, 9, 2, '#7ef2b8');
    } else if (clsKey === 'guardian') {
      // 포레스트 캣-메카 귀
      disc(cx - 9 + earShift, hy - 10, 3.8, 3.8, p.h);
      disc(cx - 9 + earShift, hy - 10, 1.8, 2.0, p.a);
      disc(cx + 9 + earShift, hy - 10, 3.8, 3.8, p.h);
      disc(cx + 9 + earShift, hy - 10, 1.8, 2.0, p.a);
    } else {
      // 이마 파스텔 하늘 고글
      disc(cx - 5 + earShift, hy - 5, 3.2, 2.5, p.g);
      px(cx - 6 + earShift, hy - 6, '#ffffff');
      disc(cx + 5 + earShift, hy - 5, 3.2, 2.5, p.g);
      px(cx + 4 + earShift, hy - 6, '#ffffff');
      rect(cx - 2 + earShift, hy - 5, 5, 1, p.a);
    }
  }

  // 리서처 동그란 안경
  if (clsKey === 'scholar' && view === 'front') {
    rect(cx - 8, hy + 1, 6, 1, p.a); rect(cx - 8, hy + 7, 6, 1, p.a);
    rect(cx - 8, hy + 2, 1, 5, p.a); rect(cx - 3, hy + 2, 1, 5, p.a);
    rect(cx + 3, hy + 1, 6, 1, p.a); rect(cx + 3, hy + 7, 6, 1, p.a);
    rect(cx + 3, hy + 2, 1, 5, p.a); rect(cx + 8, hy + 2, 1, 5, p.a);
    rect(cx - 2, hy + 4, 5, 1, p.a);
  }

  // ── 6. 클래스별 소품/무기 ──
  const wx = view === 'right' ? cx + 9 : cx + 11;
  const wy = by + (frame === 'attack' ? -5 : 0);
  if (clsKey === 'architect') {
    rect(wx, wy - 2, 3, 13, p.g); rect(wx, wy - 5, 3, 3, '#ffffff');
  } else if (clsKey === 'knight') {
    rect(wx, wy - 9, 3, 17, '#f8fafc'); rect(wx - 2, wy + 5, 7, 3, p.g);
  } else if (clsKey === 'scholar') {
    rect(wx - 2, wy + 2, 7, 9, p.g); rect(wx - 1, wy + 3, 5, 7, p.t);
  } else if (clsKey === 'mage') {
    rect(wx, wy - 2, 3, 17, '#9b7be8'); disc(wx + 1, wy - 5, 3.8, 3.8, p.g); disc(wx + 1, wy - 6, 1.8, 1.8, '#ffffff');
  } else if (clsKey === 'ranger') {
    rect(wx, wy - 6, 3, 15, p.a);
    if (frame === 'attack') rect(wx + 3, wy + 1, 6, 2, p.g);
  } else if (clsKey === 'alchemist') {
    rect(wx, wy - 2, 3, 15, '#d99e62'); disc(wx + 1, wy - 5, 3.2, 3.5, p.g);
  } else if (clsKey === 'gunner') {
    rect(wx - 2, wy + 4, 8, 5, p.c); rect(wx - 1, wy + 5, 6, 2, p.a);
  } else if (clsKey === 'guardian') {
    rect(wx - 2, wy, 7, 13, p.c); rect(wx, wy + 3, 3, 5, p.a);
  } else {
    rect(wx, wy - 2, 3, 13, p.t); disc(wx + 1, wy - 4, 3.8, 3.0, p.H);
  }

  return addBoldOutline(applySoftOutline(c, p.o), '#322024');
}

export function createChibiCharacterAtlas() {
  const atlas = {};
  const specs = {
    claude: ['architect', 'knight', 'scholar'],
    gemini: ['mage', 'ranger', 'alchemist'],
    codex: ['gunner', 'guardian', 'mechanic']
  };
  const frames = ['idle', 'blink', 'rest', 'walk1', 'walk2', 'walk3', 'walk4', 'work1', 'work2', 'attack', 'cheer'];

  for (const [race, classes] of Object.entries(specs)) {
    for (const cls of classes) {
      const key = `${race}_${cls}`;
      atlas[key] = { front: {}, back: {}, right: {}, left: {}, portrait: '' };
      for (const f of frames) {
        const front = drawHiResCuteChibi(race, cls, 'front', f);
        const back = drawHiResCuteChibi(race, cls, 'back', f);
        const right = drawHiResCuteChibi(race, cls, 'right', f);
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

// HQ 64x64 스프라이트에서 실제 피부색 & 양쪽 눈 영역 자동 감지 (캐릭터별 완벽 매칭!)
function detectFaceAndEyes(srcCanvas) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const data = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const getPx = (x, y) => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };

  // 1) 볼/코 중앙(x=26..40, y=32..36)에서 실제 피부색 샘플링 (중앙값 사용)
  const rs = [];
  const gs = [];
  const bs = [];
  for (let y = 32; y <= 36; y++) {
    for (let x = 26; x <= 40; x++) {
      const [r, g, b, a] = getPx(x, y);
      if (a > 200 && r >= 195 && g >= 160 && b >= 125 && r >= g && g >= b - 18) {
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
  }
  const median = (arr, fallback) => {
    if (!arr.length) return fallback;
    arr.sort((a, b) => a - b);
    return arr[Math.floor(arr.length / 2)];
  };
  const skinR = median(rs, 253);
  const skinG = median(gs, 228);
  const skinB = median(bs, 200);

  // 2) 피부색과 유사한 픽셀 분포로 얼굴 가로 중심(faceCenterX) 산출
  let faceMinX = w;
  let faceMaxX = 0;
  for (let y = 27; y <= 35; y++) {
    for (let x = 18; x <= 48; x++) {
      const [r, g, b, a] = getPx(x, y);
      if (a > 200) {
        const dist = Math.abs(r - skinR) + Math.abs(g - skinG) + Math.abs(b - skinB);
        if (dist < 65) {
          if (x < faceMinX) faceMinX = x;
          if (x > faceMaxX) faceMaxX = x;
        }
      }
    }
  }
  if (faceMinX >= faceMaxX) {
    faceMinX = 24;
    faceMaxX = 42;
  }
  const faceCenterX = Math.round((faceMinX + faceMaxX) / 2);

  const isOuterEdge = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || data[(ny * w + nx) * 4 + 3] < 128) {
          return true;
        }
      }
    }
    return false;
  };

  // 3) 좌/우 눈 영역에서 어두운 눈동자·속눈썹 픽셀 클러스터 감지
  const findEyeBox = (xStart, xEnd, fallbackX) => {
    const pts = [];
    for (let y = 25; y <= 32; y++) {
      for (let x = Math.max(16, xStart); x <= Math.min(49, xEnd); x++) {
        const [r, g, b, a] = getPx(x, y);
        if (a <= 200 || isOuterEdge(x, y)) continue;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const dist = Math.abs(r - skinR) + Math.abs(g - skinG) + Math.abs(b - skinB);
        if (lum < 120 && dist > 65) {
          pts.push({ x, y });
        }
      }
    }
    if (!pts.length) {
      return { x0: fallbackX, x1: fallbackX + 4, y0: 27, y1: 31 };
    }
    const medX = median(pts.map((p) => p.x), fallbackX + 2);
    const medY = median(pts.map((p) => p.y), 29);
    const tight = pts.filter((p) => Math.abs(p.x - medX) <= 3 && Math.abs(p.y - medY) <= 3);
    const srcPts = tight.length ? tight : pts;
    let x0 = w; let x1 = 0; let y0 = h; let y1 = 0;
    for (const p of srcPts) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    // 홍채 하단까지 자연스럽게 덮되 볼 홍조(y>=33)는 보존
    return {
      x0: Math.max(16, x0),
      x1: Math.min(49, Math.max(x0 + 3, Math.min(x0 + 5, x1))),
      y0: Math.max(25, y0),
      y1: Math.min(32, Math.max(y0 + 3, y1 + 2))
    };
  };

  const leftEye = findEyeBox(faceMinX - 1, faceCenterX - 2, faceCenterX - 8);
  const rightEye = findEyeBox(faceCenterX + 2, faceMaxX + 1, faceCenterX + 3);

  return { skinR, skinG, skinB, leftEye, rightEye };
}

// 두 다리 사이의 정확한 X 분할선 자동 감지 (발 잘림 방지!)
function detectLegSplitX(srcCanvas) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const data = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  let bestX = 32;
  let bestScore = Infinity;
  for (let x = 27; x <= 36; x++) {
    let count = 0;
    for (let y = 54; y <= 61; y++) {
      if (data[(y * w + x) * 4 + 3] > 128) count += 1;
    }
    const score = count * 10 + Math.abs(x - 32) * 0.1;
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
    }
  }
  return bestX;
}

// 초고퀄리티 커스텀 픽셀 PNG(/assets/sprites_hq/{race}_{cls}.png) 자동 핫스왑 로더!
export async function loadHQCharacterSprites(atlas) {
  const keys = Object.keys(atlas);
  await Promise.all(keys.map((key) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const base = makeCanvas(64, 64);
      base.g.imageSmoothingEnabled = false;
      base.g.drawImage(img, 0, 0, 64, 64);
      // 4방향 1px 깔끔한 다크-코코아 외곽선 보강 (도트 뭉개짐 없이 선명!)
      const outlined = addBoldOutline(base.c, '#322024');
      const left = flipCanvas(outlined);

      // 픽셀 회전 0%! 오직 정수 픽셀 이동(Math.round)만으로 선명한 다중 모션 합성
      const makeMotionFrame = (src, splitX, upperDx, upperDy, leftDx, leftDy, rightDx, rightDy) => {
        const { c, g } = makeCanvas(64, 64);
        const legY = 50;
        const legH = 64 - legY;
        const sx = Math.round(splitX);
        const uDx = Math.round(upperDx);
        const uDy = Math.round(upperDy);
        const lDx = Math.round(leftDx);
        const lDy = Math.round(leftDy);
        const rDx = Math.round(rightDx);
        const rDy = Math.round(rightDy);

        // 왼다리 (정수 좌표)
        g.drawImage(src, 0, legY, sx, legH, lDx, legY + lDy, sx, legH);
        // 오른다리 (정수 좌표)
        g.drawImage(src, sx, legY, 64 - sx, legH, sx + rDx, legY + rDy, 64 - sx, legH);
        // 상체 (머리 + 몸통 + 팔: 하단 2px 오버랩으로 점프/바운스 시 이음새 틈새 방지)
        g.drawImage(src, 0, 0, 64, legY + 2, uDx, uDy, 64, legY + 2);
        return c;
      };

      // 자동 피부색 매칭 + 감은 눈(blink) / 웃는 눈(cheer) 합성
      const makeEyeExpressionFrame = (src, style = 'blink') => {
        const { c, g } = makeCanvas(64, 64);
        g.drawImage(src, 0, 0);
        const { skinR, skinG, skinB, leftEye, rightEye } = detectFaceAndEyes(src);
        const skinHex = `rgb(${skinR}, ${skinG}, ${skinB})`;
        const lidShade = `rgb(${Math.round(skinR * 0.88)}, ${Math.round(skinG * 0.84)}, ${Math.round(skinB * 0.82)})`;
        const lashHex = '#4a2e2b';

        const drawEye = (eye, isLeft) => {
          const ew = eye.x1 - eye.x0 + 1;
          const eh = eye.y1 - eye.y0 + 1;
          // 감지된 눈 영역을 실제 샘플링된 피부색으로 자연스럽게 덮기
          g.fillStyle = skinHex;
          g.fillRect(eye.x0, eye.y0, ew, eh);

          const lineY = Math.min(31, Math.max(eye.y0 + 2, eye.y1 - 1));
          if (style === 'cheer') {
            // 기쁜 반달 웃는 눈 (^ ^)
            g.fillStyle = lashHex;
            g.fillRect(eye.x0, lineY, 1, 1);
            g.fillRect(eye.x0 + 1, lineY - 1, Math.max(1, ew - 2), 1);
            g.fillRect(eye.x1, lineY, 1, 1);
            g.fillStyle = lidShade;
            g.fillRect(eye.x0 + 1, lineY, Math.max(1, ew - 2), 1);
          } else {
            // 부드러운 감은 눈 라인 (︶) + 바깥쪽 속눈썹 포인트
            g.fillStyle = lidShade;
            g.fillRect(eye.x0 + 1, lineY - 1, Math.max(1, ew - 2), 1);
            g.fillStyle = lashHex;
            g.fillRect(eye.x0, lineY, ew, 1);
            const wingX = isLeft ? eye.x0 : eye.x1;
            g.fillRect(wingX, lineY - 1, 1, 1);
          }
        };

        drawEye(leftEye, true);
        drawEye(rightEye, false);
        return c;
      };

      // 역동적 공격 모션: 회전 없이 정수 전진 + 깔끔한 픽셀 슬래시 아크 & 스파크
      const makeAttackFrame = (src, splitX, dirSign) => {
        const c = makeMotionFrame(
          src,
          splitX,
          dirSign * 3, -1, // 상체 정수 전진 + 살짝 도약
          -dirSign * 2, 0, // 뒷발 지지
          dirSign * 3, -1  // 앞발 전진 스텝
        );
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;

        // 깔끔한 계단형 픽셀 슬래시 아크 + 십자 스파크 (전부 정수 fillRect)
        const baseX = dirSign > 0 ? 50 : 12;
        const d = dirSign;

        // 1) 황금빛 슬래시 초승달 궤적
        g.fillStyle = '#fde047';
        g.fillRect(Math.round(baseX + d * 2), 18, 2, 3);
        g.fillRect(Math.round(baseX + d * 4), 21, 2, 4);
        g.fillRect(Math.round(baseX + d * 5), 25, 2, 6);
        g.fillRect(Math.round(baseX + d * 4), 31, 2, 4);
        g.fillRect(Math.round(baseX + d * 2), 35, 2, 3);

        // 2) 슬래시 안쪽 백색 코어 하이라이트
        g.fillStyle = '#ffffff';
        g.fillRect(Math.round(baseX + d * 3), 21, 1, 4);
        g.fillRect(Math.round(baseX + d * 4), 25, 2, 6);
        g.fillRect(Math.round(baseX + d * 3), 31, 1, 4);

        // 3) 타격 지점 십자 픽셀 스파크
        const spX = Math.round(dirSign > 0 ? 54 : 5);
        const spY = 27;
        g.fillStyle = '#fef08a';
        g.fillRect(spX - 2, spY, 5, 1);
        g.fillRect(spX, spY - 2, 1, 5);
        g.fillStyle = '#ffffff';
        g.fillRect(spX, spY, 1, 1);

        // 4) 보조 미니 스파크 도트
        g.fillStyle = '#fde047';
        g.fillRect(Math.round(spX - d * 3), 20, 1, 1);
        g.fillRect(Math.round(spX - d * 2), 36, 1, 1);
        return c;
      };

      // 신나는 환호 모션: 웃는 눈 + 정수 점프 + 머리 양옆 픽셀 별 스파크
      const makeCheerFrame = (src, splitX) => {
        const happy = makeEyeExpressionFrame(src, 'cheer');
        const c = makeMotionFrame(happy, splitX, 0, -3, 1, -2, -1, -2);
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;

        const drawStar = (x, y, col) => {
          const rx = Math.round(x);
          const ry = Math.round(y);
          g.fillStyle = col;
          g.fillRect(rx - 1, ry, 3, 1);
          g.fillRect(rx, ry - 1, 1, 3);
          g.fillStyle = '#ffffff';
          g.fillRect(rx, ry, 1, 1);
        };
        drawStar(10, 14, '#fde047');
        drawStar(54, 12, '#fef08a');
        g.fillStyle = '#fde047';
        g.fillRect(14, 9, 1, 1);
        g.fillRect(50, 18, 1, 1);
        return c;
      };

      const buildSet = (src, dirSign) => {
        const splitX = detectLegSplitX(src);
        const blink = makeEyeExpressionFrame(src, 'blink');
        return {
          idle: src,
          blink,
          rest: makeMotionFrame(blink, splitX, 0, 1, 0, 0, 0, 0),
          // 4단계 실제 다리 교차 걷기 사이클 (회전 0%, 순수 정수 이동!)
          walk1: makeMotionFrame(src, splitX, dirSign * 1, -2, dirSign * 2, -2, -dirSign * 2, 0),
          walk2: makeMotionFrame(src, splitX, 0, 0, 0, 0, 0, 0),
          walk3: makeMotionFrame(src, splitX, dirSign * 1, -2, -dirSign * 2, 0, dirSign * 2, -2),
          walk4: makeMotionFrame(src, splitX, 0, 1, 0, 0, 0, 0),
          // 책상 업무 타이핑 모션 (다리 고정, 상체만 정수 톡톡!)
          work1: makeMotionFrame(src, splitX, dirSign * 1, 1, 0, 0, 0, 0),
          work2: makeMotionFrame(src, splitX, 0, -1, 0, 0, 0, 0),
          // 역동적 공격 모션 (정수 전진 + 픽셀 슬래시 스파크!)
          attack: makeAttackFrame(src, splitX, dirSign),
          // 환호 모션 (웃는 눈 + 점프 + 픽셀 반짝이!)
          cheer: makeCheerFrame(src, splitX)
        };
      };

      atlas[key].right = buildSet(outlined, 1);
      atlas[key].left = buildSet(left, -1);
      atlas[key].front = atlas[key].right;
      // 상반신 48x48 고퀄리티 초상화 자동 생성!
      const p = makeCanvas(48, 48);
      p.g.drawImage(outlined, 6, 2, 52, 52, 0, 0, 48, 48);
      atlas[key].portrait = p.c.toDataURL();
      resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = `./assets/sprites_hq/${key}.png`;
  })));
  return atlas;
}
