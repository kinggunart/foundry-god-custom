// 고밀도 1280x720 (타일 64x32) 2:1 아이소메트릭 픽셀 아트 아틀라스
// 1. 캐릭터(pixelCharacters.js)와 100% 동일한 16x18~22x22 찐 손도트(SCALE=3) 몬스터 4종!
// 2. 1칸 단조 배치 탈피 -> 2칸(2x1), 3칸(3x1), 4칸(2x2) 멀티타일 대형 회사 사물 세트!
// 3. 짙은 플럼-다크 외곽선(#261b33) + 휴 시프팅 클러스터 셰이딩 통일!

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function scaleCanvas(src, factor) {
  const { c, g } = makeCanvas(src.width * factor, src.height * factor);
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, src.width, src.height, 0, 0, src.width * factor, src.height * factor);
  return c;
}

// 캐릭터와 동일한 1px 자동 플럼-다크 실루엣 외곽선 그리드 렌더러 (SCALE=3)
function renderSpriteGrid(rows, pal, outlineHex = '#261b33', scale = 3) {
  const h = rows.length;
  const w = rows[0].length;
  const { c, g } = makeCanvas(w, h);
  const filled = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== '.';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch !== '.') {
        if (pal[ch]) {
          g.fillStyle = pal[ch];
          g.fillRect(x, y, 1, 1);
        }
      } else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        g.fillStyle = outlineHex;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return scaleCanvas(c, scale);
}

// 2:1 정수 아이소메트릭 3D 픽셀 박스 빌더 (깔끔한 베벨 + 걸레받이 + 벽돌 패턴)
// dotSize=2 지원으로 캐릭터·몬스터와 시각적 픽셀 밀도 균형!
function drawIsoBox(g, ox, oy, uLen, vLen, h, pal, opts = {}) {
  const { brick = false, baseboard = false } = opts;
  const px = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  for (let v = 0; v < vLen; v++) {
    const bx = ox - v * 2;
    const by = oy - v;
    for (let z = 0; z < h; z++) {
      const isOutline = z === 0 || z === h - 1 || v === vLen - 1;
      let col = pal.left;
      if (isOutline) col = pal.outline;
      else if (baseboard && z <= 2) col = pal.leftDark;
      else if (z === h - 2) col = pal.leftLight;
      else if (brick && (z % 5 === 0 || ((v + Math.floor(z / 5) * 3) % 6 === 0))) col = pal.leftDark;
      px(bx, by - z, col);
      px(bx - 1, by - z, isOutline ? pal.outline : col);
    }
  }

  for (let u = 0; u < uLen; u++) {
    const bx = ox + u * 2;
    const by = oy - u;
    for (let z = 0; z < h; z++) {
      const isOutline = z === 0 || z === h - 1 || u === uLen - 1;
      let col = pal.right;
      if (isOutline) col = pal.outline;
      else if (baseboard && z <= 2) col = pal.rightDark;
      else if (z === h - 2) col = pal.rightLight;
      else if (brick && (z % 5 === 0 || ((u + Math.floor(z / 5) * 3) % 6 === 0))) col = pal.rightDark;
      px(bx, by - z, col);
      px(bx + 1, by - z, isOutline ? pal.outline : col);
    }
  }

  for (let z = 1; z < h - 1; z++) {
    px(ox, oy - z, pal.edge || pal.rightLight);
  }

  for (let u = 0; u < uLen; u++) {
    for (let v = 0; v < vLen; v++) {
      const tx = ox + (u - v) * 2;
      const ty = oy - (u + v) - h;
      const isEdge = u === 0 || v === 0 || u === uLen - 1 || v === vLen - 1;
      const isBevel = (u === uLen - 2 || v === vLen - 2) && !isEdge;
      const col = isEdge ? pal.outline : isBevel ? pal.topLight : ((u + v) % 4 === 0 ? pal.topAlt : pal.top);
      px(tx, ty, col);
      px(tx + 1, ty, isEdge ? pal.outline : col);
    }
  }
}

// 64x32 고밀도 2:1 아이소메트릭 바닥 타일
function buildHighResTile(pixelFn) {
  const { c, g } = makeCanvas(64, 32);
  for (let y = 0; y < 32; y++) {
    const half = y < 16 ? (y + 1) * 2 : (32 - y) * 2;
    const x0 = 32 - half;
    const x1 = 32 + half - 1;
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x0 + 1 || x === x1 || x === x1 - 1;
      const col = pixelFn(x, y, edge);
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

function buildArchWall(h, pal, brick = true) {
  const { c, g } = makeCanvas(64, 32 + h);
  drawIsoBox(g, 32, 31 + h, 15, 15, h, pal, { brick, baseboard: h >= 12 });
  return c;
}

export function createPixelAtlas() {
  // ── 1. 64x32 아이소메트릭 바닥 타일 7종 ──
  const tiles = {
    ceo: buildHighResTile((x, y, edge) => {
      if (edge) return '#b5741c';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d < 4.5) return '#fff3b0';
      if (d < 6.2) return '#d98f1e';
      const sub = (Math.floor((x + y * 2) / 16) + Math.floor((x - y * 2 + 128) / 16)) % 2 === 0;
      return sub ? '#f7ca4f' : '#ebaf34';
    }),
    office: buildHighResTile((x, y, edge) => {
      if (edge) return '#b88b5e';
      const u = x + y * 2;
      const v = x - y * 2 + 128;
      if (u % 12 === 0) return '#c29467';
      if (v % 26 === 0 && (Math.floor(u / 12) % 2 === 0)) return '#c29467';
      if (u % 12 === 1) return '#f5dbb8';
      return (Math.floor(u / 12) % 2 === 0) ? '#ebd0a7' : '#e3c396';
    }),
    snackbar: buildHighResTile((x, y, edge) => {
      if (edge) return '#a85a6f';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#fcf0ec' : '#e69aa9';
    }),
    restroom: buildHighResTile((x, y, edge) => {
      if (edge) return '#6ba8a4';
      const u = Math.floor((x + y * 2) / 12);
      const v = Math.floor((x - y * 2 + 128) / 12);
      if ((x + y * 2) % 12 === 0 || (x - y * 2 + 128) % 12 === 0) return '#9cd1cc';
      return (u + v) % 2 === 0 ? '#f2fcfb' : '#c9eee8';
    }),
    lobby: buildHighResTile((x, y, edge) => {
      if (edge) return '#3a3352';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      if ((x + y) % 15 === 0 && x > 14 && x < 50 && y > 7 && y < 25) return '#787096';
      return (u + v) % 2 === 0 ? '#625a80' : '#554e70';
    }),
    gate: buildHighResTile((x, y, edge) => {
      if (edge) return '#ffd15c';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d > 11 && d < 13) return '#f59e0b';
      return (x + y) % 6 < 3 ? '#e11d48' : '#be123c';
    }),
    carpet: buildHighResTile((x, y, edge) => {
      if (edge) return '#fcd34d';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d < 4) return '#fde047';
      return '#b91c1c';
    }),
    // 📊 회의실 전용 모던 네이비-슬레이트 카펫 타일
    meeting: buildHighResTile((x, y, edge) => {
      if (edge) return '#27354d';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#3b4e6e' : '#324361';
    }),
    // 🛋️ 휴게실 전용 따뜻한 라벤더-베이지 라운지 카펫
    lounge: buildHighResTile((x, y, edge) => {
      if (edge) return '#7c649c';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#d8c8eb' : '#cbb7e3';
    })
  };

  // ── 2. 방별 테마 건축 벽체 ──
  const wallPalettes = {
    default: {
      outline: '#1c1328', top: '#8c7db5', topAlt: '#8273ab', topLight: '#bdb0e0',
      left: '#4f4173', leftDark: '#392d57', leftLight: '#6c5c96',
      right: '#675791', rightDark: '#4f4173', rightLight: '#8574b3', edge: '#a696cf'
    },
    ceo: {
      outline: '#361d06', top: '#f7c948', topAlt: '#e8b635', topLight: '#fff3ad',
      left: '#b87a16', leftDark: '#8c590c', leftLight: '#db9b2c',
      right: '#d99a28', rightDark: '#ab7316', rightLight: '#f7ca59', edge: '#ffe88a'
    },
    snackbar: {
      outline: '#381320', top: '#f2bec9', topAlt: '#e6aab8', topLight: '#ffe8ee',
      left: '#a65167', leftDark: '#803a4c', leftLight: '#c46c83',
      right: '#c97188', rightDark: '#a35167', rightLight: '#e691a7', edge: '#f7bac9'
    },
    restroom: {
      outline: '#0d3835', top: '#a2ebe3', topAlt: '#8be0d7', topLight: '#dbfffb',
      left: '#2b8a84', leftDark: '#1c6b66', leftLight: '#45a8a1',
      right: '#45a8a1', rightDark: '#2b8a84', rightLight: '#6cc7c0', edge: '#b0f5ee'
    }
  };
  const walls = {
    outer: buildArchWall(20, wallPalettes.default, true),
    inner: buildArchWall(13, wallPalettes.default, false),
    front: buildArchWall(6, wallPalettes.default, false),
    ceoInner: buildArchWall(13, wallPalettes.ceo, false),
    snackInner: buildArchWall(13, wallPalettes.snackbar, false),
    restInner: buildArchWall(13, wallPalettes.restroom, false)
  };

  // ── 3. 멀티타일 대형 사물 (2칸·3칸·4칸) + 1칸 트랩/소품! ──
  const props = {};

  const woodPal = {
    outline: '#2b180e', top: '#e3ac72', topAlt: '#d99e62', topLight: '#fae0b8',
    left: '#8f5b34', leftDark: '#6b4022', leftLight: '#b0764a',
    right: '#ad7242', rightDark: '#87542c', rightLight: '#c98c59', edge: '#f0bc86'
  };
  const slatePal = {
    outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
    left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
    right: '#334155', rightDark: '#1e293b', rightLight: '#475569', edge: '#64748b'
  };

  // [4칸 2x2] 대표실 대형 황금 집무 세트 (왕좌 의자 + 넓은 황금 책상 + 듀얼 골드 모니터)
  {
    const { c, g } = makeCanvas(128, 96);
    // 뒤쪽 레드-골드 왕좌 의자
    drawIsoBox(g, 52, 46, 9, 5, 22, {
      outline: '#2b0d14', top: '#fcd34d', topAlt: '#f59e0b', topLight: '#fef08a',
      left: '#9f1239', leftDark: '#700a26', leftLight: '#be123c',
      right: '#e11d48', rightDark: '#be123c', rightLight: '#fb7185', edge: '#fde047'
    });
    // 2x2 대형 황금 집무 책상
    drawIsoBox(g, 64, 82, 24, 14, 15, {
      outline: '#2b1605', top: '#f7ca4f', topAlt: '#e8b635', topLight: '#fff3ad',
      left: '#8c4b14', leftDark: '#6b350b', leftLight: '#b36622',
      right: '#b86c1c', rightDark: '#8f4f0e', rightLight: '#de8d33', edge: '#f7c954'
    });
    // 앞면 붉은 금장 패브릭 인레이
    drawIsoBox(g, 66, 77, 16, 1, 9, {
      outline: '#450a0a', top: '#e11d48', topAlt: '#be123c', topLight: '#fb7185',
      left: '#9f1239', leftDark: '#881337', leftLight: '#be123c',
      right: '#be123c', rightDark: '#9f1239', rightLight: '#fb7185'
    });
    // 듀얼 골드 와이드 모니터 2대
    for (const [mx, my] of [[52, 55], [70, 46]]) {
      drawIsoBox(g, mx, my, 8, 2, 11, {
        outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
        left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
        right: '#facc15', rightDark: '#ca8a04', rightLight: '#fef08a'
      });
    }
    props.ceo_suite_2x2 = c;
  }

  // [2칸 2x1] 대형 메인프레임 서버 뱅크 (트윈 타워 + 다중 LED)
  {
    const { c, g } = makeCanvas(96, 84);
    drawIsoBox(g, 48, 76, 18, 8, 34, slatePal);
    for (let col = 0; col < 2; col++) {
      const bx = 52 + col * 14;
      const by = 46 - col * 7;
      for (let row = 0; row < 5; row++) {
        g.fillStyle = (row + col) % 2 === 0 ? '#4ade80' : '#38bdf8';
        g.fillRect(bx, by + row * 5, 3, 2);
        g.fillStyle = '#facc15';
        g.fillRect(bx + 5, by - 2 + row * 5, 3, 2);
      }
    }
    props.server_bank_2x1 = c;
  }

  // [2칸 2x1] 개발 사무실 2인 연결 워크스테이션 포드 (긴 책상 + 듀얼 모니터 2세트 + 파티션!)
  const makeDevPod2x1 = (screenOn) => {
    const { c, g } = makeCanvas(120, 82);
    // 다리 3개
    for (const [lx, ly] of [[34, 70], [64, 55], [92, 41]]) {
      drawIsoBox(g, lx, ly, 2, 2, 12, slatePal);
    }
    // 2칸 길이 긴 원목 상판
    drawIsoBox(g, 46, 66, 26, 9, 4, woodPal);
    // 뒤쪽 사선 파티션 칸막이
    drawIsoBox(g, 30, 54, 26, 2, 10, {
      outline: '#1e293b', top: '#60a5fa', topAlt: '#3b82f6', topLight: '#bae6fd',
      left: '#1e3a8a', leftDark: '#172554', leftLight: '#2563eb',
      right: '#3b82f6', rightDark: '#2563eb', rightLight: '#93c5fd'
    });
    // 모니터 2세트 + 키보드 2세트
    for (const [mx, my] of [[44, 52], [70, 39]]) {
      drawIsoBox(g, mx, my, 8, 2, 11, {
        outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
        left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
        right: screenOn ? '#38bdf8' : '#334155', rightDark: screenOn ? '#0284c7' : '#1e293b', rightLight: screenOn ? '#bae6fd' : '#475569'
      });
      if (screenOn) {
        g.fillStyle = '#f0f9ff'; g.fillRect(mx + 4, my - 8, 5, 1);
        g.fillStyle = '#4ade80'; g.fillRect(mx + 6, my - 6, 6, 1);
        g.fillStyle = '#fde047'; g.fillRect(mx + 5, my - 4, 5, 1);
      }
      drawIsoBox(g, mx + 8, my + 6, 4, 2, 2, {
        outline: '#1e293b', top: '#f1f5f9', topAlt: '#cbd5e1', topLight: '#ffffff',
        left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
        right: '#94a3b8', rightDark: '#64748b', rightLight: '#cbd5e1'
      });
    }
    return c;
  };
  props.dev_pod_on = makeDevPod2x1(true);
  props.dev_pod_off = makeDevPod2x1(false);

  // [4칸 2x2] 개발 사무실 대형 회의 테이블 (4칸 우드 테이블 + 노트북 2대 + 설계 문서 + 의자 4개!)
  {
    const { c, g } = makeCanvas(128, 92);
    // 뒤쪽 의자 2개
    for (const [cx, cy] of [[44, 48], [68, 36]]) {
      drawIsoBox(g, cx, cy, 4, 4, 12, {
        outline: '#1e293b', top: '#60a5fa', topAlt: '#3b82f6', topLight: '#bae6fd',
        left: '#1d4ed8', leftDark: '#1e3a8a', leftLight: '#3b82f6',
        right: '#3b82f6', rightDark: '#1d4ed8', rightLight: '#60a5fa'
      });
    }
    // 테이블 다리
    drawIsoBox(g, 64, 78, 4, 4, 12, slatePal);
    // 2x2 대형 원목 회의 상판
    drawIsoBox(g, 64, 72, 22, 14, 4, woodPal);
    // 테이블 위 설계도 & 노트북 2대
    drawIsoBox(g, 62, 54, 8, 6, 1, {
      outline: '#0284c7', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
      left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
    });
    for (const [lx, ly] of [[48, 60], [76, 46]]) {
      drawIsoBox(g, lx, ly, 4, 3, 5, slatePal);
    }
    props.meeting_table_2x2 = c;
  }

  // [3칸 3x1] 스낵바 대형 카페 바 카운터 (3칸 길이 + 에스프레소 머신 + 디저트 쇼케이스!)
  {
    const { c, g } = makeCanvas(156, 98);
    drawIsoBox(g, 52, 86, 36, 8, 16, {
      outline: '#2b160a', top: '#fffbeb', topAlt: '#fef3c7', topLight: '#ffffff',
      left: '#92400e', leftDark: '#78350f', leftLight: '#b45309',
      right: '#b45309', rightDark: '#92400e', rightLight: '#d97706', edge: '#f59e0b'
    });
    // 에스프레소 머신 (좌측)
    drawIsoBox(g, 58, 64, 6, 5, 11, {
      outline: '#1e293b', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#64748b', rightDark: '#475569', rightLight: '#94a3b8'
    });
    // 유리 디저트 쇼케이스 (우측)
    drawIsoBox(g, 92, 47, 10, 5, 10, {
      outline: '#1e293b', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
      left: '#38bdf8', leftDark: '#0284c7', leftLight: '#7dd3fc',
      right: '#bae6fd', rightDark: '#7dd3fc', rightLight: '#ffffff'
    });
    g.fillStyle = '#f472b6'; g.fillRect(96, 40, 4, 3);
    g.fillStyle = '#facc15'; g.fillRect(102, 37, 4, 3);
    props.snack_counter_3x1 = c;
  }

  // [3칸 3x1] 회사 로비 대형 리셉션 카운터 (3칸 슬레이트-골드 안내 데스크!)
  {
    const { c, g } = makeCanvas(156, 98);
    drawIsoBox(g, 52, 86, 34, 8, 16, {
      outline: '#141124', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#312e81', leftDark: '#1e1b4b', leftLight: '#4338ca',
      right: '#4338ca', rightDark: '#312e81', rightLight: '#6366f1', edge: '#818cf8'
    });
    // 황금 네온 로고 바
    drawIsoBox(g, 74, 72, 16, 1, 4, {
      outline: '#78350f', top: '#fef08a', topAlt: '#facc15', topLight: '#ffffff',
      left: '#ca8a04', leftDark: '#854d0e', leftLight: '#eab308',
      right: '#facc15', rightDark: '#ca8a04', rightLight: '#fef08a'
    });
    props.lobby_reception_3x1 = c;
  }

  // [1칸] 오와 열 맞춘 개인 워크스테이션 (사선 책상 + 듀얼 모니터 + 키보드 + 오피스 회전의자 + 파티션!)
  const makeWorkstation = (screenOn) => {
    const { c, g } = makeCanvas(72, 64);
    // 뒤쪽 낮은 블루 파티션 칸막이
    drawIsoBox(g, 24, 42, 13, 2, 14, {
      outline: '#1e293b', top: '#60a5fa', topAlt: '#3b82f6', topLight: '#bae6fd',
      left: '#1e3a8a', leftDark: '#172554', leftLight: '#2563eb',
      right: '#3b82f6', rightDark: '#2563eb', rightLight: '#93c5fd'
    });
    // 책상 다리
    drawIsoBox(g, 22, 50, 2, 2, 11, slatePal);
    drawIsoBox(g, 44, 39, 2, 2, 11, slatePal);
    // 사선 개인 책상 상판
    drawIsoBox(g, 30, 44, 13, 7, 4, woodPal);
    // 와이드 듀얼 모니터
    drawIsoBox(g, 27, 32, 9, 2, 11, {
      outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: screenOn ? '#38bdf8' : '#334155', rightDark: screenOn ? '#0284c7' : '#1e293b', rightLight: screenOn ? '#bae6fd' : '#475569'
    });
    if (screenOn) {
      g.fillStyle = '#f0f9ff'; g.fillRect(31, 24, 6, 1);
      g.fillStyle = '#4ade80'; g.fillRect(33, 26, 7, 1);
      g.fillStyle = '#fde047'; g.fillRect(32, 28, 5, 1);
    }
    // 키보드 & 마우스
    drawIsoBox(g, 35, 38, 4, 2, 2, {
      outline: '#1e293b', top: '#f1f5f9', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#94a3b8', rightDark: '#64748b', rightLight: '#cbd5e1'
    });
    // 앞쪽 오피스 회전의자 (등받이 + 시트 + 바퀴다리)
    drawIsoBox(g, 45, 57, 2, 2, 6, slatePal);
    drawIsoBox(g, 45, 51, 5, 5, 3, {
      outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#334155', rightDark: '#1e293b', rightLight: '#475569'
    });
    drawIsoBox(g, 49, 49, 2, 5, 10, {
      outline: '#141124', top: '#60a5fa', topAlt: '#3b82f6', topLight: '#bae6fd',
      left: '#1e3a8a', leftDark: '#172554', leftLight: '#2563eb',
      right: '#2563eb', rightDark: '#1d4ed8', rightLight: '#60a5fa'
    });
    return c;
  };
  props.workstation_on = makeWorkstation(true);
  props.workstation_off = makeWorkstation(false);

  // [화장실 전용 1] 흰색 도자기 양변기 (물탱크 + 변기 시트 + 파란 물 + 옆 칸막이!)
  props.toilet_wc = renderSpriteGrid([
    '....WWWWWW......',
    '...WwwwwwwW.....',
    '...WwwsswwW.....',
    '...WwwwwwwW.....',
    '...WddddddW.....',
    '..WWWWWWWWWW....',
    '..WwBBBBBBwW....',
    '..WwbBBBBbwW....',
    '..WwBBBBBBwW....',
    '...WwwwwwwW.....',
    '....WddddW......',
    '....WwwwwW......',
    '...WWddddWW.....'
  ], { W: '#f8fafc', w: '#e2e8f0', s: '#94a3b8', d: '#cbd5e1', B: '#38bdf8', b: '#bae6fd' }, '#1f2937', 3);

  // [화장실 전용 2] 유리 샤워부스 (은색 샤워기 헤드 + 떨어지는 물줄기 + 배수구!)
  props.shower_booth = renderSpriteGrid([
    '..GGGGGGGGGG....',
    '.GggSSSSSSggG...',
    '.GggSssssSggG...',
    '.Ggg..bb..ggG...',
    '.Ggg.b..b.ggG...',
    '.Ggg..bb..ggG...',
    '.Ggg.b..b.ggG...',
    '.Ggg..bb..ggG...',
    '.Ggg.b..b.ggG...',
    '.Ggg......ggG...',
    '.Ggg..dd..ggG...',
    '.GWWWWWWWWWWG...',
    '..wwwwwwwwww....'
  ], { G: '#67e8f9', g: '#cffafe', S: '#cbd5e1', s: '#64748b', b: '#38bdf8', d: '#475569', W: '#f8fafc', w: '#94a3b8' }, '#134e4a', 3);

  // [화장실 전용 3] [2칸 2x1] 대형 거울 + 듀얼 세면대 + 비누 디스펜서
  {
    const { c, g } = makeCanvas(96, 82);
    // 뒤쪽 벽걸이 대형 거울 (반짝이는 대각선 광택)
    drawIsoBox(g, 34, 48, 18, 2, 18, {
      outline: '#1e293b', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#bae6fd', rightDark: '#7dd3fc', rightLight: '#f0f9ff'
    });
    g.fillStyle = '#ffffff';
    g.fillRect(42, 34, 2, 10);
    g.fillRect(58, 26, 2, 10);
    // 하단 듀얼 세면대 카운터
    drawIsoBox(g, 38, 72, 18, 6, 13, {
      outline: '#1e293b', top: '#ffffff', topAlt: '#e0f2fe', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f1f5f9', edge: '#ffffff'
    });
    for (const [sx, sy] of [[44, 58], [58, 51]]) {
      drawIsoBox(g, sx, sy, 4, 3, 2, {
        outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
        left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
        right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
      });
    }
    props.mirror_sink_2x1 = c;
  }

  // [회의실 전용] [2칸 2x1] 대형 프레젠테이션 스크린/차트 보드
  {
    const { c, g } = makeCanvas(96, 76);
    drawIsoBox(g, 36, 66, 20, 2, 24, {
      outline: '#1e293b', top: '#cbd5e1', topAlt: '#94a3b8', topLight: '#ffffff',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#f8fafc', rightDark: '#e2e8f0', rightLight: '#ffffff'
    });
    // 컬러 막대 그래프 & 로드맵 차트
    g.fillStyle = '#38bdf8'; g.fillRect(42, 48, 3, 9);
    g.fillStyle = '#4ade80'; g.fillRect(47, 43, 3, 12);
    g.fillStyle = '#facc15'; g.fillRect(52, 44, 3, 9);
    g.fillStyle = '#fb7185'; g.fillRect(57, 36, 3, 15);
    props.presentation_board_2x1 = c;
  }

  // [로비 전용] [2칸 2x1] 방문객 대기 소파
  {
    const { c, g } = makeCanvas(96, 70);
    drawIsoBox(g, 38, 60, 18, 7, 10, {
      outline: '#1e1b4b', top: '#818cf8', topAlt: '#6366f1', topLight: '#c7d2fe',
      left: '#3730a3', leftDark: '#312e81', leftLight: '#4f46e5',
      right: '#4f46e5', rightDark: '#3730a3', rightLight: '#818cf8'
    });
    drawIsoBox(g, 32, 48, 18, 3, 11, {
      outline: '#1e1b4b', top: '#a5b4fc', topAlt: '#818cf8', topLight: '#e0e7ff',
      left: '#312e81', leftDark: '#1e1b4b', leftLight: '#4338ca',
      right: '#6366f1', rightDark: '#4f46e5', rightLight: '#a5b4fc'
    });
    props.lobby_sofa_2x1 = c;
  }

  // [3칸 3x1] 화장실 3연결 민트 부스 & [2칸 2x1] 듀얼 세면대
  {
    const { c, g } = makeCanvas(144, 100);
    drawIsoBox(g, 48, 88, 32, 8, 24, {
      outline: '#134e4a', top: '#f0fdfa', topAlt: '#ccfbf1', topLight: '#ffffff',
      left: '#14b8a6', leftDark: '#0f766e', leftLight: '#2dd4bf',
      right: '#5eead4', rightDark: '#2dd4bf', rightLight: '#99f6e4', edge: '#ccfbf1'
    });
    // 부스 3칸 문선 & 손잡이
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#0f766e';
      g.fillRect(58 + i * 20, 62 - i * 10, 2, 20);
      g.fillStyle = '#0f172a';
      g.fillRect(54 + i * 20, 72 - i * 10, 2, 4);
    }
    props.restroom_stalls_3x1 = c;
  }

  {
    const { c, g } = makeCanvas(96, 70);
    drawIsoBox(g, 38, 60, 18, 6, 13, {
      outline: '#1e293b', top: '#ffffff', topAlt: '#e0f2fe', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f1f5f9', edge: '#ffffff'
    });
    for (const [sx, sy] of [[44, 46], [58, 39]]) {
      drawIsoBox(g, sx, sy, 4, 3, 2, {
        outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
        left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
        right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
      });
    }
    props.sink_counter_2x1 = c;
  }

  // 1칸 배치용 가구·트랩 (맵 꾸미기 & 장식용, 캐릭터와 동일한 찐 손도트!)
  props.desk_on = makeDevPod2x1(true); // 배치형 워크 데스크도 업그레이드!
  props.vending = renderSpriteGrid([
    '....RRRRRR......',
    '...RrrrrrrR.....',
    '...RbbbbbbR.....',
    '...Rb1b2b3R.....',
    '...RbbbbbbR.....',
    '...Rb3b1b2R.....',
    '...RbbbbbbR.....',
    '...RrrrrrrR.....',
    '...RrddddrR.....',
    '...RddddddR.....',
    '...RrrrrrrR.....',
    '....dd..dd......'
  ], { R: '#fb7185', r: '#e11d48', d: '#881337', b: '#bae6fd', 1: '#ef4444', 2: '#4ade80', 3: '#facc15' }, '#261b33', 3);

  props.plant_trap = renderSpriteGrid([
    '.....LLLL.......',
    '...LLllllLL.....',
    '..LllGggGllL....',
    '..LlGggggGlL....',
    '...GGggggGG.....',
    '....GggggG......',
    '.....dddd.......',
    '...TTTTTTTT.....',
    '....TttttT......',
    '....TttttT......',
    '.....tttt.......'
  ], { L: '#86efac', l: '#4ade80', G: '#22c55e', g: '#15803d', d: '#14532d', T: '#ea580c', t: '#9a3412' }, '#1f152b', 3);

  props.shock_trap = renderSpriteGrid([
    '....SSSSSS......',
    '..SScYYYYcSS....',
    '.SssYYwwYYssS...',
    '.SssYwwwwYssS...',
    '..SScYYYYcSS....',
    '....SSSSSS......'
  ], { S: '#94a3b8', s: '#475569', c: '#38bdf8', Y: '#facc15', w: '#ffffff' }, '#1f152b', 3);

  props.coffee_bar = renderSpriteGrid([
    '....WWWWWW......',
    '...WmmmmmmW.....',
    '...WmddddmW.....',
    '...WmdYYdmW.....',
    '..BBBBBBBBBB....',
    '..BbbbbbbbbB....',
    '..BbbbbbbbbB....',
    '..BddddddddB....',
    '...dd....dd.....'
  ], { W: '#f8fafc', m: '#cbd5e1', d: '#475569', Y: '#f59e0b', B: '#d97706', b: '#92400e' }, '#261b33', 3);

  props.bookshelf = renderSpriteGrid([
    '..BBBBBBBBBB....',
    '..B12341234B....',
    '..B12341234B....',
    '..BbbbbbbbbB....',
    '..B34123412B....',
    '..B34123412B....',
    '..BbbbbbbbbB....',
    '..BddddddddB....',
    '...dd....dd.....'
  ], { B: '#d97706', b: '#92400e', d: '#451a03', 1: '#ef4444', 2: '#38bdf8', 3: '#facc15', 4: '#4ade80' }, '#261b33', 3);

  props.ceo_banner = renderSpriteGrid([
    '.....GGGG.......',
    '...GGRRRRGG.....',
    '...GRrYYrRG.....',
    '...GRYYYYRG.....',
    '...GRrYYrRG.....',
    '...GRrrrrRG.....',
    '....GRrrRG......',
    '.....GrrG.......',
    '......GG........',
    '......GG........',
    '....GGGGGG......'
  ], { G: '#facc15', R: '#ef4444', r: '#b91c1c', Y: '#fef08a' }, '#261b33', 3);

  props.whiteboard = renderSpriteGrid([
    '..SSSSSSSSSSSS..',
    '.SWWWWWWWWWWWWS.',
    '.SWYYWWPPWWBBWS.',
    '.SWYYWWPPWWBBWS.',
    '.SWWWWWWWWWWWWS.',
    '.SWggggWWbbbbWS.',
    '.SWWWWWWWWWWWWS.',
    '..SSSSSSSSSSSS..',
    '....SS....SS....',
    '....SS....SS....'
  ], { S: '#64748b', W: '#f8fafc', Y: '#facc15', P: '#fb7185', B: '#38bdf8', g: '#22c55e', b: '#94a3b8' }, '#1f152b', 3);

  props.cafe_table = renderSpriteGrid([
    '....WW..PP......',
    '...TTTTTTTT.....',
    '..TttttttttT....',
    '...dddddddd.....',
    '......ss........',
    '......ss........',
    '....ssssss......'
  ], { W: '#ffffff', P: '#f472b6', T: '#fae1c3', t: '#d9a066', d: '#8f5b34', s: '#64748b' }, '#261b33', 3);

  // ── 4. 캐릭터와 100% 동일한 찐 손도트 몬스터 4종 (SCALE=3!) ──
  const invaders = {
    // (1) 돌격형 루비 버그 슬라임 (16x16 -> 48x48)
    bug_goblin: renderSpriteGrid([
      '................',
      '....Y......Y....',
      '.....d....d.....',
      '.....RRRRRR.....',
      '...RRHhhhhhRR...',
      '..RHHhhhhhhhRR..',
      '..RhhhhhhhhhhR..',
      '..RhwohhwohhhR..',
      '..RhwohhwohhhR..',
      '..RhhhhhhhhhhR..',
      '..RhhhwddwhhhR..',
      '..RddddddddddR..',
      '...dddddddddd...',
      '....dd....dd....',
      '................',
      '................'
    ], { Y: '#fde047', R: '#dc2626', H: '#fca5a5', h: '#ef4444', d: '#991b1b', w: '#ffffff', o: '#261b33' }, '#261b33', 3),

    // (2) 탱커형 QA 갑옷 기사 (16x18 -> 48x54)
    qa_knight: renderSpriteGrid([
      '......RRRR......',
      '.....RrrrrR.....',
      '....SSSSSSSS....',
      '...SWWsssssSS...',
      '...SssssssssS...',
      '...SooBoBoosS...',
      '...SssssssssS...',
      '..BBssssssssS.W.',
      '.BbbBccccccS..W.',
      '.BbYBccccccS..W.',
      '.BbYBccccccS.GYG',
      '.BbbBccccccS..k.',
      '..BBdddddddd....',
      '....dd....dd....',
      '....kk....kk....',
      '................'
    ], { R: '#fb7185', r: '#e11d48', S: '#cbd5e1', W: '#ffffff', s: '#94a3b8', o: '#1e293b', B: '#3b82f6', b: '#60a5fa', Y: '#fde047', c: '#64748b', d: '#475569', k: '#1e293b', G: '#f59e0b' }, '#261b33', 3),

    // (3) 교란형 수정요청 마도사 (16x18 -> 48x54)
    client_mage: renderSpriteGrid([
      '.......PP.......',
      '......PppP......',
      '.....PppppP.....',
      '....PppppppP....',
      '...YYYYYYYYYY...',
      '..PPppppppppPP..',
      '....oooooooo....',
      '....ooYooYoo..B.',
      '....oooooooo.BwB',
      '....PPpYYpPP..B.',
      '...PppPYYPppP.k.',
      '...PppPYYPppP.k.',
      '...PppPYYPppP.k.',
      '...dddPYYPddd.k.',
      '....dd....dd....',
      '................'
    ], { P: '#a855f7', p: '#7e22ce', Y: '#fde047', o: '#1e1033', d: '#4c1d95', B: '#38bdf8', w: '#ffffff', k: '#92400e' }, '#261b33', 3),

    // (4) 대형 마감 드래곤 보스 (22x20 -> 66x60!)
    deadline_boss: renderSpriteGrid([
      '........Y..Y..Y.......',
      '....W...YYYYYYY...W...',
      '...WW..YYYYYYYYY..WW..',
      '....W.RRRRRRRRRRR.W...',
      '.....RRHhhhhhhhHRR....',
      '..DD.RhhhhhhhhhhhR.DD.',
      '.DrrDRhYYoohYYoohRDrrD',
      '.DrrDRhYYoohYYoohRDrrD',
      '.DrrDRhhhhhhhhhhhRDrrD',
      '..DD.RhhWooooWohhR.DD.',
      '....RRhhhhhhhhhhhRR...',
      '...RhhRYYYYYYYYYRhhR..',
      '...RhhRYyyyyyyyYRhhR..',
      '...RhhRYYYYYYYYYRhhR..',
      '...RddRYyyyyyyyYRddR..',
      '....ddRddddddddDRdd...',
      '.....ddd......ddd.....',
      '....WWWW......WWWW....'
    ], { Y: '#facc15', y: '#ca8a04', W: '#fef3c7', R: '#e11d48', H: '#fda4af', h: '#be123c', D: '#881337', r: '#fb7185', o: '#261b33', d: '#700a26' }, '#261b33', 3)
  };

  return { tiles, walls, props, invaders };
}
