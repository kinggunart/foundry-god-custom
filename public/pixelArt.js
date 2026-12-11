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
  // ── 1. 64x32 소프트 파스텔 고밀도 아이소메트릭 바닥 타일 8종 (캐릭터·가구가 확 살아나는 밸런스!) ──
  const tiles = {
    // 👑 대표실: 고급 소프트 골드 대리석 + 은은한 인레이
    ceo: buildHighResTile((x, y, edge) => {
      if (edge) return '#c9933b';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d < 3.5) return '#fff6cc';
      const sub = (Math.floor((x + y * 2) / 16) + Math.floor((x - y * 2 + 128) / 16)) % 2 === 0;
      return sub ? '#f5d278' : '#ecc15e';
    }),
    // 💻 개발 사무실: 따뜻한 내추럴 라이트 오크 마루 (부드러운 결)
    office: buildHighResTile((x, y, edge) => {
      if (edge) return '#cfa982';
      const u = x + y * 2;
      const v = x - y * 2 + 128;
      if (u % 14 === 0) return '#d4b08a';
      if (v % 28 === 0 && (Math.floor(u / 14) % 2 === 0)) return '#d4b08a';
      if (u % 14 === 1) return '#f7e5cc';
      return (Math.floor(u / 14) % 2 === 0) ? '#f0d9b9' : '#ead0ac';
    }),
    // ☕ 스낵바: 부드러운 크림 & 파스텔 피치-로즈 카페 타일
    snackbar: buildHighResTile((x, y, edge) => {
      if (edge) return '#c98b99';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#fdf3f0' : '#f0bcc6';
    }),
    // 🚻 화장실: 호텔식 아쿠아-화이트 모자이크 세라믹 타일 (은은한 광택)
    restroom: buildHighResTile((x, y, edge) => {
      if (edge) return '#8ec2c4';
      const u = Math.floor((x + y * 2) / 12);
      const v = Math.floor((x - y * 2 + 128) / 12);
      if ((x + y * 2) % 12 === 0 || (x - y * 2 + 128) % 12 === 0) return '#b5dede';
      return (u + v) % 2 === 0 ? '#f5fdfd' : '#dcf2f2';
    }),
    // 🚪 회사 로비: 모던 소프트 슬레이트 대리석
    lobby: buildHighResTile((x, y, edge) => {
      if (edge) return '#4b4563';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      if ((x + y) % 17 === 0 && x > 14 && x < 50 && y > 7 && y < 25) return '#827b9e';
      return (u + v) % 2 === 0 ? '#6e678a' : '#635c7d';
    }),
    // 출입구 레드 카펫 매트 (황금 테두리)
    gate: buildHighResTile((x, y, edge) => {
      if (edge) return '#ffd873';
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
    // 📊 회의실 전용 모던 미드나잇 블루 카펫 타일
    meeting: buildHighResTile((x, y, edge) => {
      if (edge) return '#374866';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#4d6082' : '#445675';
    }),
    // 🛋️ 휴게실 전용 포근한 파스텔 라벤더 카펫
    lounge: buildHighResTile((x, y, edge) => {
      if (edge) return '#9c86b8';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#e6daf5' : '#dacbe8';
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
    restInner: buildArchWall(13, wallPalettes.restroom, false),
    // 회의실 전용 세련된 반투명 유리 파티션 벽 (슬림 알루미늄 프레임 + 대각 유리 광택!)
    glassWall: (() => {
      const { c, g } = makeCanvas(64, 32 + 15);
      drawIsoBox(g, 32, 31 + 15, 15, 15, 15, {
        outline: '#1e3a5f', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
        left: '#7dd3fc', leftDark: '#1e3a5f', leftLight: '#e0f2fe',
        right: '#bae6fd', rightDark: '#38bdf8', rightLight: '#ffffff', edge: '#ffffff'
      }, { brick: false, baseboard: true });
      // 유리 패널 대각선 하이라이트 반사광
      g.fillStyle = '#ffffffcc';
      g.fillRect(14, 24, 2, 7);
      g.fillRect(18, 26, 2, 7);
      g.fillRect(42, 26, 2, 7);
      g.fillRect(46, 24, 2, 7);
      return c;
    })()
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

  // [6칸 3x2] 회의실 초대형 컨퍼런스 테이블 (의자 6개 + 노트북 3대 + 프로젝션 문서!)
  {
    const { c, g } = makeCanvas(180, 120);
    const chairPal = {
      outline: '#1e293b', top: '#60a5fa', topAlt: '#3b82f6', topLight: '#bae6fd',
      left: '#1d4ed8', leftDark: '#1e3a8a', leftLight: '#3b82f6',
      right: '#3b82f6', rightDark: '#1d4ed8', rightLight: '#60a5fa'
    };
    // 뒤쪽 의자 3개
    for (const [cx, cy] of [[60, 62], [86, 49], [112, 36]]) {
      drawIsoBox(g, cx, cy, 4, 4, 13, chairPal);
    }
    // 테이블 다리 2개
    drawIsoBox(g, 74, 96, 4, 4, 13, slatePal);
    drawIsoBox(g, 114, 76, 4, 4, 13, slatePal);
    // 3x2 초대형 원목 컨퍼런스 상판
    drawIsoBox(g, 88, 92, 34, 18, 5, woodPal);
    // 중앙 회의용 설계도 & 노트북 3대
    drawIsoBox(g, 86, 68, 12, 7, 1, {
      outline: '#0284c7', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
      left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
    });
    for (const [lx, ly] of [[66, 78], [98, 60], [122, 50]]) {
      drawIsoBox(g, lx, ly, 4, 3, 5, slatePal);
    }
    // 앞쪽 의자 3개
    for (const [cx, cy] of [[86, 108], [112, 95], [138, 82]]) {
      drawIsoBox(g, cx, cy, 4, 4, 11, chairPal);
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

  // [화장실 고밀도 사선 1] 100% 2:1 사선 입체 도자기 양변기 + 칸막이 벽 + 휴지걸이!
  {
    const { c, g } = makeCanvas(64, 62);
    const ceramic = {
      outline: '#334155', top: '#ffffff', topAlt: '#f1f5f9', topLight: '#ffffff',
      left: '#cbd5e1', leftDark: '#94a3b8', leftLight: '#e2e8f0',
      right: '#e2e8f0', rightDark: '#cbd5e1', rightLight: '#f8fafc', edge: '#ffffff'
    };
    const stallWall = {
      outline: '#134e4a', top: '#99f6e4', topAlt: '#5eead4', topLight: '#ccfbf1',
      left: '#14b8a6', leftDark: '#0f766e', leftLight: '#2dd4bf',
      right: '#2dd4bf', rightDark: '#14b8a6', rightLight: '#5eead4'
    };
    // 좌측 사선 프라이버시 칸막이 파티션
    drawIsoBox(g, 18, 44, 2, 11, 24, stallWall);
    // 뒤쪽 도자기 물탱크 + 은색 물내림 레버
    drawIsoBox(g, 28, 36, 7, 3, 14, ceramic);
    g.fillStyle = '#64748b'; g.fillRect(36, 23, 3, 2);
    // 하단 변기 받침대 & 도자기 시트 + 파란 물
    drawIsoBox(g, 33, 47, 6, 6, 6, ceramic);
    drawIsoBox(g, 33, 41, 7, 7, 3, ceramic);
    drawIsoBox(g, 33, 38, 4, 4, 1, {
      outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
      left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
    });
    // 칸막이 벽에 걸린 두루마리 휴지!
    drawIsoBox(g, 19, 34, 2, 2, 4, ceramic);
    props.toilet_wc = c;
  }

  // [화장실 고밀도 사선 2] 100% 2:1 사선 입체 유리 샤워 캐빈 (샤워기 헤드 + 크롬 파이프 + 물줄기 + 유리 프레임 + 배수구!)
  {
    const { c, g } = makeCanvas(68, 76);
    const glassFrame = {
      outline: '#0f4c5c', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
      left: '#38bdf8', leftDark: '#0284c7', leftLight: '#7dd3fc',
      right: '#7dd3fc', rightDark: '#38bdf8', rightLight: '#e0f2fe'
    };
    // 바닥 흰색 사선 샤워 트레이 + 배수구
    drawIsoBox(g, 34, 68, 13, 13, 4, {
      outline: '#334155', top: '#f8fafc', topAlt: '#e2e8f0', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f1f5f9'
    });
    g.fillStyle = '#475569'; g.fillRect(32, 54, 4, 2);
    // 뒤쪽 유리벽 (좌/우 2면)
    drawIsoBox(g, 20, 56, 12, 1, 34, glassFrame);
    drawIsoBox(g, 48, 56, 1, 12, 34, glassFrame);
    // 크롬 샤워기 수직 파이프 + 샤워 헤드 + 온/냉 밸브
    g.fillStyle = '#475569'; g.fillRect(30, 22, 3, 24);
    g.fillStyle = '#f8fafc'; g.fillRect(31, 22, 1, 23);
    g.fillStyle = '#ef4444'; g.fillRect(28, 36, 2, 2); // 온수
    g.fillStyle = '#38bdf8'; g.fillRect(34, 36, 2, 2); // 냉수
    drawIsoBox(g, 35, 25, 4, 3, 2, {
      outline: '#1e293b', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#94a3b8', rightDark: '#64748b', rightLight: '#e2e8f0'
    });
    // 떨어지는 반짝이는 픽셀 물줄기!
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#38bdf8';
      g.fillRect(33 + (i % 3) * 2, 27 + i * 4, 1, 3);
      g.fillRect(36 - (i % 2) * 2, 29 + i * 4, 1, 3);
    }
    // 앞쪽 투명 유리 프레임 기둥 (입체감!)
    g.fillStyle = '#0284c7'; g.fillRect(10, 24, 2, 34);
    g.fillStyle = '#0284c7'; g.fillRect(56, 24, 2, 34);
    g.fillStyle = '#ffffffaa'; g.fillRect(16, 30, 2, 16);
    props.shower_booth = c;
  }

  // [화장실 고밀도 사선 3] [2칸 2x1] LED 백라이트 대형 거울 + 대리석 듀얼 세면대 + 비누 디스펜서
  {
    const { c, g } = makeCanvas(96, 86);
    // LED 백라이트 대형 거울
    drawIsoBox(g, 34, 49, 18, 2, 20, {
      outline: '#1e293b', top: '#fef08a', topAlt: '#fde047', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#e0f2fe', rightDark: '#bae6fd', rightLight: '#ffffff'
    });
    g.fillStyle = '#ffffff';
    g.fillRect(42, 32, 2, 12);
    g.fillRect(58, 24, 2, 12);
    // 하단 대리석 듀얼 세면대 카운터
    drawIsoBox(g, 38, 74, 18, 6, 14, {
      outline: '#1e293b', top: '#ffffff', topAlt: '#f1f5f9', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f8fafc', edge: '#ffffff'
    });
    for (const [sx, sy] of [[44, 60], [58, 53]]) {
      drawIsoBox(g, sx, sy, 4, 3, 2, {
        outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
        left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
        right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
      });
      // 크롬 수도꼭지 & 핑크 비누 디스펜서
      g.fillStyle = '#475569'; g.fillRect(sx - 2, sy - 5, 2, 4);
      g.fillStyle = '#f472b6'; g.fillRect(sx + 6, sy - 4, 2, 3);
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

  // [맵 디테일 1] 사무실 냉온 정수기 (투명 파란 물통 + 냉/온수 버튼)
  {
    const { c, g } = makeCanvas(40, 56);
    drawIsoBox(g, 20, 48, 6, 6, 20, {
      outline: '#1e293b', top: '#f8fafc', topAlt: '#e2e8f0', topLight: '#ffffff',
      left: '#cbd5e1', leftDark: '#94a3b8', leftLight: '#e2e8f0',
      right: '#e2e8f0', rightDark: '#cbd5e1', rightLight: '#ffffff'
    });
    // 상단 파란 생수통
    drawIsoBox(g, 20, 27, 5, 5, 11, {
      outline: '#0369a1', top: '#bae6fd', topAlt: '#7dd3fc', topLight: '#ffffff',
      left: '#38bdf8', leftDark: '#0284c7', leftLight: '#7dd3fc',
      right: '#7dd3fc', rightDark: '#38bdf8', rightLight: '#e0f2fe'
    });
    g.fillStyle = '#ef4444'; g.fillRect(22, 34, 2, 2);
    g.fillStyle = '#38bdf8'; g.fillRect(26, 32, 2, 2);
    props.water_cooler = c;
  }

  // [맵 디테일 2] 사무실 대형 복합기 프린터 (출력 트레이 + 용지함)
  {
    const { c, g } = makeCanvas(56, 54);
    drawIsoBox(g, 28, 46, 10, 8, 16, {
      outline: '#1e293b', top: '#f1f5f9', topAlt: '#e2e8f0', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f8fafc'
    });
    drawIsoBox(g, 28, 29, 9, 7, 4, slatePal);
    g.fillStyle = '#ffffff'; g.fillRect(32, 29, 7, 3); // 출력 중인 종이!
    g.fillStyle = '#4ade80'; g.fillRect(22, 32, 2, 2);
    props.printer_station = c;
  }

  // [맵 디테일 3] 휴게실 레트로 아케이드 게임기 (빛나는 화면 + 조이스틱!)
  {
    const { c, g } = makeCanvas(46, 62);
    drawIsoBox(g, 23, 54, 7, 7, 32, {
      outline: '#1e1033', top: '#a855f7', topAlt: '#9333ea', topLight: '#e9d5ff',
      left: '#581c87', leftDark: '#3b0764', leftLight: '#7e22ce',
      right: '#7e22ce', rightDark: '#581c87', rightLight: '#a855f7'
    });
    // 빛나는 게임 화면
    drawIsoBox(g, 25, 36, 5, 1, 10, {
      outline: '#0f172a', top: '#38bdf8', topAlt: '#38bdf8', topLight: '#e0f2fe',
      left: '#0f172a', leftDark: '#0f172a', leftLight: '#1e293b',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#bae6fd'
    });
    g.fillStyle = '#facc15'; g.fillRect(27, 29, 3, 2);
    g.fillStyle = '#fb7185'; g.fillRect(25, 38, 2, 2); // 조이스틱!
    props.arcade_machine = c;
  }

  // [맵 디테일 4] 대표실 황금 스탠드 조명 (따뜻한 램프 갓!)
  {
    const { c, g } = makeCanvas(32, 56);
    g.fillStyle = '#78350f'; g.fillRect(15, 22, 2, 26);
    g.fillStyle = '#facc15'; g.fillRect(12, 46, 8, 3);
    drawIsoBox(g, 16, 24, 5, 5, 9, {
      outline: '#78350f', top: '#fef9c3', topAlt: '#fef08a', topLight: '#ffffff',
      left: '#f59e0b', leftDark: '#d97706', leftLight: '#fcd34d',
      right: '#fde047', rightDark: '#facc15', rightLight: '#fef9c3'
    });
    props.floor_lamp = c;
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

  // ── [고밀도 업그레이드] 캐릭터와 동일한 1도트=1px 파스텔 셰이딩 소품 & 벽 방향별(u/v) 출입문 아치 프레임! ──
  const makeDoorFrame = (pal, accentCol, axis = 'u') => {
    const { c, g } = makeCanvas(96, 76);
    if (axis === 'u') {
      // gx = const 벽(/ 방향, 2타일 출입구) 좌하-우상 기둥 + 상단 인방
      drawIsoBox(g, 22, 65, 4, 4, 26, pal);
      drawIsoBox(g, 74, 39, 4, 4, 26, pal);
      drawIsoBox(g, 22, 41, 30, 4, 5, pal);
      for (let i = 0; i < 10; i++) {
        const ax = 22 + (10 + i) * 2;
        const ay = 41 - (10 + i) - 2;
        g.fillStyle = accentCol;
        g.fillRect(ax, ay - 1, 2, 3);
        if (i >= 2 && i <= 7) {
          g.fillStyle = '#ffffff';
          g.fillRect(ax, ay, 2, 1);
        }
      }
    } else {
      // gy = const 벽(\ 방향, 2타일 출입구) 우하-좌상 기둥 + 상단 인방
      drawIsoBox(g, 74, 65, 4, 4, 26, pal);
      drawIsoBox(g, 22, 39, 4, 4, 26, pal);
      drawIsoBox(g, 74, 41, 4, 30, 5, pal);
      for (let i = 0; i < 10; i++) {
        const ax = 74 - (10 + i) * 2 - 1;
        const ay = 41 - (10 + i) - 2;
        g.fillStyle = accentCol;
        g.fillRect(ax, ay - 1, 2, 3);
        if (i >= 2 && i <= 7) {
          g.fillStyle = '#ffffff';
          g.fillRect(ax, ay, 2, 1);
        }
      }
    }
    return c;
  };
  const glassDoorPal = {
    outline: '#1e3a5f', top: '#bae6fd', topAlt: '#7dd3fc', topLight: '#ffffff',
    left: '#38bdf8', leftDark: '#0284c7', leftLight: '#7dd3fc',
    right: '#7dd3fc', rightDark: '#38bdf8', rightLight: '#e0f2fe'
  };
  props.door_gold_u = makeDoorFrame(wallPalettes.ceo, '#fde047', 'u');
  props.door_gold_v = makeDoorFrame(wallPalettes.ceo, '#fde047', 'v');
  props.door_glass_u = makeDoorFrame(glassDoorPal, '#38bdf8', 'u');
  props.door_glass_v = makeDoorFrame(glassDoorPal, '#38bdf8', 'v');
  props.door_wood_u = makeDoorFrame(woodPal, '#fb7185', 'u');
  props.door_wood_v = makeDoorFrame(woodPal, '#fb7185', 'v');
  props.door_rest_u = makeDoorFrame(wallPalettes.restroom, '#5eead4', 'u');
  props.door_rest_v = makeDoorFrame(wallPalettes.restroom, '#5eead4', 'v');
  // 하위 호환 별칭
  props.door_gold = props.door_gold_u;
  props.door_glass = props.door_glass_u;
  props.door_wood = props.door_wood_u;
  props.door_rest = props.door_rest_u;

  // 1칸 배치용 고밀도 소품 (캐릭터와 동일한 1도트=1px 소프트 파스텔 퀄리티!)
  props.desk_on = makeWorkstation(true);

  // 고밀도 사선 빨간 음료 자판기 (입체 섀도우 + 유리 반사 + 컬러 음료 캔 3단!)
  {
    const { c, g } = makeCanvas(48, 62);
    drawIsoBox(g, 24, 54, 8, 7, 30, {
      outline: '#4a1525', top: '#fda4af', topAlt: '#fb7185', topLight: '#ffe4e6',
      left: '#be123c', leftDark: '#881337', leftLight: '#e11d48',
      right: '#f43f5e', rightDark: '#be123c', rightLight: '#fda4af', edge: '#fecdd3'
    });
    drawIsoBox(g, 26, 36, 6, 1, 15, {
      outline: '#1e293b', top: '#e0f2fe', topAlt: '#bae6fd', topLight: '#ffffff',
      left: '#0f172a', leftDark: '#0f172a', leftLight: '#1e293b',
      right: '#e0f2fe', rightDark: '#bae6fd', rightLight: '#ffffff'
    });
    const cans = ['#fb7185', '#4ade80', '#facc15', '#38bdf8'];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = cans[(i + r) % 4];
        g.fillRect(28 + i * 3, 24 + r * 5 - Math.floor(i * 1.4), 2, 3);
      }
    }
    props.vending = c;
  }

  // 고밀도 테라코타 화분 & 풍성한 7겹 둥근 잎 클러스터 (1도트=1px!)
  {
    const { c, g } = makeCanvas(48, 54);
    const disc = (cx, cy, rx, ry, col, out) => {
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
          if (d <= 1) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
          else if (out && d <= 1.28) { g.fillStyle = out; g.fillRect(x, y, 1, 1); }
        }
      }
    };
    // 사선 테라코타 화분
    drawIsoBox(g, 24, 48, 6, 6, 11, {
      outline: '#4a2112', top: '#fb923c', topAlt: '#ea580c', topLight: '#fed7aa',
      left: '#9a3412', leftDark: '#7c2d12', leftLight: '#c2410c',
      right: '#ea580c', rightDark: '#c2410c', rightLight: '#fb923c'
    });
    // 7겹 입체 잎 클러스터
    disc(24, 24, 13, 10, '#16a34a', '#143824');
    disc(16, 25, 7, 6, '#15803d', '#143824');
    disc(32, 25, 7, 6, '#22c55e', '#143824');
    disc(24, 17, 10, 7, '#22c55e', '#143824');
    disc(21, 15, 6, 4, '#4ade80');
    disc(28, 20, 5, 4, '#4ade80');
    disc(22, 13, 3, 2, '#bbf7d0');
    props.plant_trap = c;
  }

  // 고밀도 감전 코일 패드
  {
    const { c, g } = makeCanvas(52, 36);
    drawIsoBox(g, 26, 31, 8, 8, 3, slatePal);
    g.fillStyle = '#facc15'; g.fillRect(19, 17, 14, 6);
    g.fillStyle = '#fef08a'; g.fillRect(22, 18, 8, 4);
    g.fillStyle = '#ffffff'; g.fillRect(25, 17, 2, 5);
    for (const [cx, cy] of [[15, 20], [37, 20], [26, 14], [26, 25]]) {
      g.fillStyle = '#141124'; g.fillRect(cx - 2, cy - 2, 4, 4);
      g.fillStyle = '#38bdf8'; g.fillRect(cx - 1, cy - 1, 2, 2);
    }
    props.shock_trap = c;
  }

  // 고밀도 사선 에스프레소 미니바
  {
    const { c, g } = makeCanvas(52, 52);
    drawIsoBox(g, 26, 44, 8, 6, 14, woodPal);
    drawIsoBox(g, 26, 29, 5, 4, 10, {
      outline: '#1e293b', top: '#f1f5f9', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#64748b', rightDark: '#475569', rightLight: '#94a3b8'
    });
    g.fillStyle = '#f59e0b'; g.fillRect(29, 25, 3, 3);
    props.coffee_bar = c;
  }

  // 고밀도 사선 원목 책장 (3단 컬러 책등!)
  {
    const { c, g } = makeCanvas(56, 60);
    drawIsoBox(g, 28, 52, 10, 5, 26, woodPal);
    const cols = ['#fb7185', '#38bdf8', '#facc15', '#4ade80', '#c084fc'];
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = cols[(i + r * 2) % cols.length];
        g.fillRect(30 + i * 3, 41 - r * 7 - Math.floor(i * 1.4), 2, 5);
      }
    }
    props.bookshelf = c;
  }

  // 고밀도 대표실 황금 배너
  {
    const { c, g } = makeCanvas(36, 48);
    g.fillStyle = '#422006'; g.fillRect(16, 8, 4, 34);
    g.fillStyle = '#facc15'; g.fillRect(17, 9, 2, 32);
    g.fillStyle = '#422006'; g.fillRect(10, 10, 16, 22);
    g.fillStyle = '#dc2626'; g.fillRect(11, 11, 14, 20);
    g.fillStyle = '#fde047'; g.fillRect(11, 11, 14, 2);
    g.fillStyle = '#fef08a'; g.fillRect(16, 16, 4, 7); g.fillRect(14, 18, 8, 3);
    props.ceo_banner = c;
  }

  // 고밀도 사선 화이트보드
  {
    const { c, g } = makeCanvas(56, 48);
    drawIsoBox(g, 18, 42, 12, 2, 22, {
      outline: '#1e293b', top: '#cbd5e1', topAlt: '#94a3b8', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#f8fafc', rightDark: '#e2e8f0', rightLight: '#ffffff'
    });
    g.fillStyle = '#facc15'; g.fillRect(23, 24, 4, 4);
    g.fillStyle = '#fb7185'; g.fillRect(29, 21, 4, 4);
    g.fillStyle = '#38bdf8'; g.fillRect(35, 18, 4, 4);
    g.fillStyle = '#22c55e'; g.fillRect(26, 30, 10, 2);
    props.whiteboard = c;
  }

  // 고밀도 원목 카페 테이블 (커피잔 + 케이크)
  {
    const { c, g } = makeCanvas(48, 46);
    drawIsoBox(g, 24, 40, 2, 2, 11, slatePal);
    drawIsoBox(g, 24, 30, 8, 8, 3, woodPal);
    g.fillStyle = '#ffffff'; g.fillRect(20, 20, 4, 4);
    g.fillStyle = '#f472b6'; g.fillRect(26, 18, 4, 4);
    props.cafe_table = c;
  }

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
