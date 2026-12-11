// 고밀도 1280x720 (타일 64x32, 1도트=1px) 정통 2:1 아이소메트릭 픽셀 아트 아틀라스
// 마왕성 스토리 + 밥따뚜(@bobddadoo Tiny Questers) 픽셀 디자인 원칙:
// - 짙은 보라-잉크 외곽선(#1c1328), 휴 시프팅 3~4단계 클러스터 셰이딩, No Mixels(1:1 밀도 통일)
// - 몬스터·화분·트랩은 네모 박스가 아닌 수제 픽셀 실루엣으로 제작!

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// 1px 헬퍼
function makePainter(g, w, h) {
  const px = (x, y, col) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (rx < 0 || ry < 0 || rx >= w || ry >= h) return;
    g.fillStyle = col;
    g.fillRect(rx, ry, 1, 1);
  };
  const rect = (x, y, rw, rh, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
  };
  const disc = (cx, cy, rx, ry, col, outline = null) => {
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1) px(x, y, col);
        else if (outline && d <= 1.32) px(x, y, outline);
      }
    }
  };
  return { px, rect, disc };
}

// 2:1 정수 아이소메트릭 3D 픽셀 박스 빌더 (깔끔한 베벨 + 걸레받이 + 벽돌 패턴)
function drawIsoBox(g, ox, oy, uLen, vLen, h, pal, opts = {}) {
  const { brick = false, baseboard = false } = opts;
  const px = (x, y, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  // 좌측 면 (v 방향: 좌상으로 2:1)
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

  // 우측 면 (u 방향: 우상으로 2:1)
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

  // 앞쪽 중앙 수직 모서리 하이라이트
  for (let z = 1; z < h - 1; z++) {
    px(ox, oy - z, pal.edge || pal.rightLight);
  }

  // 상단 사선 평행사변형 면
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

// 카이로소프트/마왕성 스토리식 깔끔한 건축 벽체 (걸레받이 + 벽돌 질감)
function buildArchWall(h, pal, brick = true) {
  const { c, g } = makeCanvas(64, 32 + h);
  drawIsoBox(g, 32, 31 + h, 15, 15, h, pal, { brick, baseboard: h >= 12 });
  return c;
}

export function createPixelAtlas() {
  // ── 1. 64x32 고밀도 2:1 아이소메트릭 바닥 타일 6종 (휴 시프팅 + 깔끔한 클러스터) ──
  const tiles = {
    // 👑 대표실: 황금 대리석 + 다이아 인레이
    ceo: buildHighResTile((x, y, edge) => {
      if (edge) return '#b5741c';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d < 4.5) return '#fff3b0';
      if (d < 6.2) return '#d98f1e';
      const sub = (Math.floor((x + y * 2) / 16) + Math.floor((x - y * 2 + 128) / 16)) % 2 === 0;
      return sub ? '#f7ca4f' : '#ebaf34';
    }),
    // 💻 개발 사무실: 따뜻한 오크 우드 마루 (깔끔한 3톤 클러스터)
    office: buildHighResTile((x, y, edge) => {
      if (edge) return '#b88b5e';
      const u = x + y * 2;
      const v = x - y * 2 + 128;
      if (u % 12 === 0) return '#c29467';
      if (v % 26 === 0 && (Math.floor(u / 12) % 2 === 0)) return '#c29467';
      if (u % 12 === 1) return '#f5dbb8';
      return (Math.floor(u / 12) % 2 === 0) ? '#ebd0a7' : '#e3c396';
    }),
    // ☕ 스낵바: 크림 & 로즈 대각선 카페 타일
    snackbar: buildHighResTile((x, y, edge) => {
      if (edge) return '#a85a6f';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#fcf0ec' : '#e69aa9';
    }),
    // 🚻 화장실: 청량한 민트 & 화이트 세라믹 타일
    restroom: buildHighResTile((x, y, edge) => {
      if (edge) return '#6ba8a4';
      const u = Math.floor((x + y * 2) / 12);
      const v = Math.floor((x - y * 2 + 128) / 12);
      if ((x + y * 2) % 12 === 0 || (x - y * 2 + 128) % 12 === 0) return '#9cd1cc';
      return (u + v) % 2 === 0 ? '#f2fcfb' : '#c9eee8';
    }),
    // 🚪 회사 로비: 고급 슬레이트 대리석 (미세한 광택)
    lobby: buildHighResTile((x, y, edge) => {
      if (edge) return '#3a3352';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      if ((x + y) % 15 === 0 && x > 14 && x < 50 && y > 7 && y < 25) return '#787096';
      return (u + v) % 2 === 0 ? '#625a80' : '#554e70';
    }),
    // 출입구 레드 카펫 매트 (황금 테두리)
    gate: buildHighResTile((x, y, edge) => {
      if (edge) return '#ffd15c';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d > 11 && d < 13) return '#f59e0b';
      return (x + y) % 6 < 3 ? '#e11d48' : '#be123c';
    }),
    // 대표실 레드-골드 카펫 오버레이 타일
    carpet: buildHighResTile((x, y, edge) => {
      if (edge) return '#fcd34d';
      const d = Math.abs(x - 32) / 2 + Math.abs(y - 16);
      if (d < 4) return '#fde047';
      return '#b91c1c';
    })
  };

  // ── 2. 방별 테마 건축 벽체 (높이 최적화: 외벽 20px / 내부 파티션 슬림 13px / 앞벽 컷어웨이 6px) ──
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

  // ── 3. 100% 2:1 사선 가구 & 수제 픽셀 트랩/소품 ──
  const props = {};

  // (A) 사선 오피스 워크 데스크 + 듀얼 모니터 + 의자 + 머그컵
  const makeIsoDesk = (screenOn) => {
    const { c, g } = makeCanvas(64, 56);
    const { px, rect } = makePainter(g, 64, 56);
    // 책상 다리 (좌/우)
    drawIsoBox(g, 19, 46, 2, 2, 11, { outline: '#1c1328', top: '#64748b', topAlt: '#64748b', topLight: '#94a3b8', left: '#334155', leftDark: '#1e293b', leftLight: '#475569', right: '#475569', rightDark: '#334155', rightLight: '#64748b' });
    drawIsoBox(g, 41, 35, 2, 2, 11, { outline: '#1c1328', top: '#64748b', topAlt: '#64748b', topLight: '#94a3b8', left: '#334155', leftDark: '#1e293b', leftLight: '#475569', right: '#475569', rightDark: '#334155', rightLight: '#64748b' });
    // 책상 상판 (따뜻한 오크 + 밝은 베벨)
    drawIsoBox(g, 28, 40, 13, 7, 4, {
      outline: '#2b180e', top: '#e3ac72', topAlt: '#d99e62', topLight: '#fae0b8',
      left: '#8f5b34', leftDark: '#6b4022', leftLight: '#b0764a',
      right: '#ad7242', rightDark: '#87542c', rightLight: '#c98c59', edge: '#f0bc86'
    });
    // 모니터 스탠드 & 와이드 모니터
    drawIsoBox(g, 25, 28, 8, 2, 11, {
      outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: screenOn ? '#38bdf8' : '#334155', rightDark: screenOn ? '#0284c7' : '#1e293b', rightLight: screenOn ? '#bae6fd' : '#475569'
    });
    if (screenOn) {
      // 화면 코드 + 터미널 컬러 라인
      rect(29, 20, 5, 1, '#f0f9ff');
      rect(31, 22, 6, 1, '#4ade80');
      rect(30, 24, 5, 1, '#fde047');
    }
    // 키보드
    drawIsoBox(g, 33, 34, 4, 2, 2, {
      outline: '#1e293b', top: '#f1f5f9', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#94a3b8', rightDark: '#64748b', rightLight: '#cbd5e1'
    });
    // 책상 위 작은 머그컵 (디테일!)
    rect(19, 28, 4, 5, '#1c1328');
    rect(20, 29, 2, 3, '#fb7185');
    px(20, 29, '#ffe4e6');
    return c;
  };
  props.desk_on = makeIsoDesk(true);
  props.desk_off = makeIsoDesk(false);

  // (B) 대표실 황금 책상 + 레드 벨벳 왕좌 의자
  {
    const { c, g } = makeCanvas(64, 62);
    // 뒤쪽 레드-골드 왕좌 의자
    drawIsoBox(g, 22, 34, 6, 3, 18, {
      outline: '#2b0d14', top: '#fcd34d', topAlt: '#f59e0b', topLight: '#fef08a',
      left: '#9f1239', leftDark: '#700a26', leftLight: '#be123c',
      right: '#e11d48', rightDark: '#be123c', rightLight: '#fb7185', edge: '#fde047'
    });
    // 황금 대표 책상
    drawIsoBox(g, 31, 50, 13, 7, 14, {
      outline: '#2b1605', top: '#f7ca4f', topAlt: '#e8b635', topLight: '#fff3ad',
      left: '#8c4b14', leftDark: '#6b350b', leftLight: '#b36622',
      right: '#b86c1c', rightDark: '#8f4f0e', rightLight: '#de8d33', edge: '#f7c954'
    });
    // 골드 메인 모니터
    drawIsoBox(g, 29, 32, 7, 2, 10, {
      outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#facc15', rightDark: '#ca8a04', rightLight: '#fef08a'
    });
    props.ceo_desk = c;
  }

  // 서버랙 (사선 LED + 통풍구)
  {
    const { c, g } = makeCanvas(44, 58);
    drawIsoBox(g, 22, 50, 7, 7, 30, {
      outline: '#0f1426', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#334155', rightDark: '#1e293b', rightLight: '#475569', edge: '#64748b'
    });
    for (let row = 0; row < 4; row++) {
      const y = 26 + row * 6;
      g.fillStyle = row % 2 === 0 ? '#4ade80' : '#38bdf8';
      g.fillRect(25, y, 2, 2);
      g.fillStyle = '#facc15';
      g.fillRect(29, y - 2, 2, 2);
      g.fillStyle = '#4ade80';
      g.fillRect(33, y - 4, 2, 2);
    }
    props.server_rack = c;
  }

  // (C) 사선 스낵바 카운터 + 에스프레소 머신 + 도넛 진열
  {
    const { c, g } = makeCanvas(64, 56);
    const { rect } = makePainter(g, 64, 56);
    drawIsoBox(g, 28, 46, 14, 6, 15, {
      outline: '#2b160a', top: '#fffbeb', topAlt: '#fef3c7', topLight: '#ffffff',
      left: '#92400e', leftDark: '#78350f', leftLight: '#b45309',
      right: '#b45309', rightDark: '#92400e', rightLight: '#d97706', edge: '#f59e0b'
    });
    drawIsoBox(g, 26, 29, 4, 4, 9, {
      outline: '#1e293b', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#64748b', rightDark: '#475569', rightLight: '#94a3b8'
    });
    // 진열된 핑크/초코 도넛 픽셀
    rect(37, 25, 4, 3, '#1c1328');
    rect(38, 26, 2, 1, '#f472b6');
    rect(42, 23, 4, 3, '#1c1328');
    rect(43, 24, 2, 1, '#facc15');
    props.snack_bar = c;
  }

  // 빨간 음료 자판기 (음료 캔 컬러 디테일)
  {
    const { c, g } = makeCanvas(44, 58);
    const { rect } = makePainter(g, 44, 58);
    drawIsoBox(g, 22, 50, 7, 6, 28, {
      outline: '#2b0912', top: '#fb7185', topAlt: '#f43f5e', topLight: '#fecdd3',
      left: '#9f1239', leftDark: '#881337', leftLight: '#be123c',
      right: '#e11d48', rightDark: '#be123c', rightLight: '#fb7185', edge: '#fda4af'
    });
    drawIsoBox(g, 24, 34, 5, 1, 13, {
      outline: '#1e293b', top: '#38bdf8', topAlt: '#38bdf8', topLight: '#bae6fd',
      left: '#0f172a', leftDark: '#0f172a', leftLight: '#1e293b',
      right: '#e0f2fe', rightDark: '#bae6fd', rightLight: '#ffffff'
    });
    // 진열 캔 3색
    rect(26, 24, 2, 3, '#ef4444');
    rect(29, 23, 2, 3, '#4ade80');
    rect(32, 21, 2, 3, '#facc15');
    props.vending = c;
  }

  // (D) 화장실 민트 부스 & 세면대
  {
    const { c, g } = makeCanvas(48, 56);
    drawIsoBox(g, 24, 48, 8, 8, 24, {
      outline: '#134e4a', top: '#f0fdfa', topAlt: '#ccfbf1', topLight: '#ffffff',
      left: '#14b8a6', leftDark: '#0f766e', leftLight: '#2dd4bf',
      right: '#5eead4', rightDark: '#2dd4bf', rightLight: '#99f6e4', edge: '#ccfbf1'
    });
    g.fillStyle = '#0f172a';
    g.fillRect(30, 34, 2, 4);
    props.toilet_booth = c;
  }

  {
    const { c, g } = makeCanvas(44, 46);
    drawIsoBox(g, 22, 38, 7, 5, 12, {
      outline: '#1e293b', top: '#ffffff', topAlt: '#e0f2fe', topLight: '#ffffff',
      left: '#94a3b8', leftDark: '#64748b', leftLight: '#cbd5e1',
      right: '#cbd5e1', rightDark: '#94a3b8', rightLight: '#f1f5f9', edge: '#ffffff'
    });
    drawIsoBox(g, 22, 26, 4, 3, 2, {
      outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
      left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
    });
    props.sink = c;
  }

  // (E) 수제 픽셀 트랩 & 시설 4종 (네모 박스 탈피!)
  // 1) 서버 감전 트랩: 금속 코일 패드 + 번개 코어 + 4모서리 절연체
  {
    const { c, g } = makeCanvas(52, 36);
    const { px, rect, disc } = makePainter(g, 52, 36);
    drawIsoBox(g, 26, 31, 8, 8, 3, {
      outline: '#141124', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#334155', rightDark: '#1e293b', rightLight: '#64748b'
    });
    // 중앙 빛나는 전기 코어 (픽셀 마름모)
    disc(26, 20, 9, 4.5, '#facc15', '#92400e');
    disc(26, 19, 5, 2.5, '#fef08a');
    // 번개 마크
    rect(25, 17, 2, 2, '#ffffff');
    px(24, 19, '#ffffff');
    px(27, 20, '#ffffff');
    // 4모서리 구리 절연 코일
    for (const [cx, cy] of [[15, 20], [37, 20], [26, 14], [26, 25]]) {
      rect(cx - 2, cy - 2, 4, 4, '#141124');
      rect(cx - 1, cy - 1, 2, 2, '#38bdf8');
    }
    props.shock_trap = c;
  }

  // 2) 슬로우 화분: 테라코타 화분 + 둥근 수제 픽셀 잎사귀 클러스터 5겹!
  {
    const { c, g } = makeCanvas(48, 52);
    const { px, rect, disc } = makePainter(g, 48, 52);
    // 테라코타 화분통 (사다리꼴 수제 픽셀)
    rect(16, 35, 16, 11, '#2b1208');
    rect(17, 36, 14, 9, '#c2410c');
    rect(17, 36, 5, 9, '#9a3412');
    rect(26, 36, 5, 9, '#ea580c');
    // 화분 림(테두리)
    rect(14, 32, 20, 5, '#2b1208');
    rect(15, 33, 18, 3, '#ea580c');
    rect(16, 33, 16, 1, '#fdba74');
    // 줄기
    rect(23, 24, 2, 9, '#14532d');
    // 풍성한 둥근 픽셀 잎사귀 클러스터 (휴 시프팅: 짙은 청록 -> 에메랄드 -> 연두)
    disc(24, 22, 12, 9, '#15803d', '#0b2e1d');
    disc(17, 23, 7, 6, '#16a34a', '#0b2e1d');
    disc(31, 23, 7, 6, '#22c55e', '#0b2e1d');
    disc(24, 15, 9, 7, '#22c55e', '#0b2e1d');
    disc(25, 13, 6, 4, '#4ade80');
    disc(21, 19, 4, 3, '#4ade80');
    // 잎 반짝임 하이라이트
    rect(23, 11, 3, 2, '#bbf7d0');
    px(17, 20, '#86efac');
    px(31, 19, '#86efac');
    props.plant_trap = c;
  }

  // 3) 에스프레소 미니바 (원목 카운터 + 크롬 머신 + 컵)
  {
    const { c, g } = makeCanvas(48, 48);
    const { rect } = makePainter(g, 48, 48);
    drawIsoBox(g, 24, 42, 7, 5, 14, {
      outline: '#2b160a', top: '#fef3c7', topAlt: '#fde68a', topLight: '#ffffff',
      left: '#78350f', leftDark: '#451a03', leftLight: '#92400e',
      right: '#b45309', rightDark: '#92400e', rightLight: '#d97706'
    });
    // 미니 에스프레소 머신
    rect(19, 17, 10, 9, '#1c1328');
    rect(20, 18, 8, 7, '#cbd5e1');
    rect(21, 18, 6, 2, '#f8fafc');
    rect(22, 22, 4, 3, '#334155');
    rect(23, 23, 2, 2, '#f59e0b');
    props.coffee_bar = c;
  }

  // 4) 문서 바리케이드 (사선 책장 + 형형색색 픽셀 책등!)
  {
    const { c, g } = makeCanvas(52, 56);
    const { rect } = makePainter(g, 52, 56);
    drawIsoBox(g, 26, 48, 9, 5, 24, {
      outline: '#2b160a', top: '#d97706', topAlt: '#b45309', topLight: '#fcd34d',
      left: '#78350f', leftDark: '#451a03', leftLight: '#92400e',
      right: '#92400e', rightDark: '#78350f', rightLight: '#b45309'
    });
    // 책꽂이 2단 컬러 책등 (사선 따라 배치)
    const bookCols = ['#ef4444', '#38bdf8', '#facc15', '#4ade80', '#c084fc'];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 5; i++) {
        rect(28 + i * 3, 35 - row * 9 - Math.floor(i * 1.5), 2, 6, bookCols[(i + row * 2) % bookCols.length]);
      }
    }
    props.bookshelf = c;
  }

  // 5) 대표실 황금 배너 기둥 (마왕성 스토리 왕좌방 분위기!)
  {
    const { c, g } = makeCanvas(32, 44);
    const { rect } = makePainter(g, 32, 44);
    // 기둥대
    rect(14, 8, 4, 32, '#1c1328');
    rect(15, 9, 2, 30, '#f59e0b');
    rect(11, 37, 10, 4, '#1c1328');
    rect(12, 38, 8, 2, '#fcd34d');
    // 붉은 황금 테두리 깃발
    rect(8, 10, 16, 20, '#1c1328');
    rect(9, 11, 14, 18, '#b91c1c');
    rect(10, 12, 12, 16, '#dc2626');
    rect(10, 12, 12, 2, '#facc15');
    rect(14, 16, 4, 6, '#fde047');
    rect(13, 18, 6, 2, '#fde047');
    props.ceo_banner = c;
  }

  // 6) 개발 사무실 사선 화이트보드 (포스트잇 & 아키텍처 다이어그램!)
  {
    const { c, g } = makeCanvas(56, 48);
    const { rect } = makePainter(g, 56, 48);
    drawIsoBox(g, 18, 42, 12, 2, 22, {
      outline: '#1e293b', top: '#cbd5e1', topAlt: '#94a3b8', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#f8fafc', rightDark: '#e2e8f0', rightLight: '#ffffff'
    });
    // 포스트잇 & 그래프 선
    rect(23, 24, 4, 4, '#facc15');
    rect(29, 21, 4, 4, '#fb7185');
    rect(35, 18, 4, 4, '#38bdf8');
    rect(24, 31, 8, 1, '#64748b');
    rect(28, 29, 9, 1, '#22c55e');
    props.whiteboard = c;
  }

  // 7) 회사 로비 안내 데스크 (다크 슬레이트 + 골드 네온 로고)
  {
    const { c, g } = makeCanvas(64, 52);
    const { rect } = makePainter(g, 64, 52);
    drawIsoBox(g, 28, 44, 14, 6, 15, {
      outline: '#141124', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#312e81', leftDark: '#1e1b4b', leftLight: '#4338ca',
      right: '#4338ca', rightDark: '#312e81', rightLight: '#6366f1', edge: '#818cf8'
    });
    rect(35, 31, 10, 3, '#fde047');
    props.lobby_desk = c;
  }

  // 8) 스낵바 원목 카페 테이블
  {
    const { c, g } = makeCanvas(44, 42);
    const { rect, disc } = makePainter(g, 44, 42);
    rect(20, 26, 4, 12, '#1c1328');
    rect(21, 27, 2, 10, '#64748b');
    rect(16, 36, 12, 4, '#1c1328');
    rect(17, 37, 10, 2, '#94a3b8');
    disc(22, 22, 14, 7, '#f5d0a9', '#2b160a');
    disc(22, 21, 12, 5.5, '#fae1c3');
    // 커피잔 2개
    rect(16, 19, 4, 4, '#1c1328');
    rect(17, 20, 2, 2, '#ffffff');
    rect(25, 20, 4, 4, '#1c1328');
    rect(26, 21, 2, 2, '#f472b6');
    props.cafe_table = c;
  }

  // ── 4. 수제 픽셀 침공 몬스터 4종 (네모 박스 완전 폐기! Tiny Questers / 마왕성 스토리 스타일) ──
  const invaders = {};

  // (1) bug_goblin — 돌격형 루비 버그 슬라임 (탱글한 물방울 + 더듬이 + 반짝임)
  {
    const { c, g } = makeCanvas(40, 42);
    const { px, rect, disc } = makePainter(g, 40, 42);
    // 더듬이
    rect(14, 9, 2, 7, '#1c1328');
    rect(24, 9, 2, 7, '#1c1328');
    rect(13, 8, 3, 3, '#fde047');
    rect(24, 8, 3, 3, '#fde047');
    // 탱글한 슬라임 몸체 (외곽선 + 3톤 휴시프팅)
    disc(20, 27, 13, 11, '#dc2626', '#1c1328');
    disc(20, 25, 11, 8, '#ef4444');
    disc(20, 31, 11, 5, '#991b1b');
    // 광택 하이라이트
    disc(15, 20, 3.5, 2, '#fca5a5');
    px(14, 19, '#ffffff');
    // 사나운 흰 눈 + 동공
    rect(13, 24, 5, 5, '#1c1328');
    rect(14, 25, 3, 3, '#ffffff');
    rect(15, 26, 2, 2, '#1c1328');
    rect(22, 24, 5, 5, '#1c1328');
    rect(23, 25, 3, 3, '#ffffff');
    rect(24, 26, 2, 2, '#1c1328');
    // 작은 송곳니 입
    rect(17, 30, 6, 2, '#1c1328');
    px(18, 30, '#ffffff');
    px(21, 30, '#ffffff');
    invaders.bug_goblin = c;
  }

  // (2) qa_knight — 탱커형 QA 갑옷 기사 (은색 투구 + 붉은 깃털 + 대형 방패 + 검)
  {
    const { c, g } = makeCanvas(44, 48);
    const { px, rect, disc } = makePainter(g, 44, 48);
    // 붉은 투구 깃털
    disc(22, 9, 5, 4, '#ef4444', '#1c1328');
    rect(21, 7, 3, 2, '#fca5a5');
    // 파란 망토
    rect(13, 26, 18, 13, '#1c1328');
    rect(14, 27, 16, 11, '#1d4ed8');
    // 은색 갑옷 몸통 + 다리
    rect(15, 25, 14, 15, '#1c1328');
    rect(16, 26, 12, 10, '#94a3b8');
    rect(17, 26, 4, 8, '#e2e8f0');
    rect(16, 36, 4, 5, '#475569');
    rect(24, 36, 4, 5, '#475569');
    // 은색 투구 머리
    disc(22, 18, 8, 7, '#cbd5e1', '#1c1328');
    rect(18, 13, 6, 2, '#ffffff');
    // 바이저 슬릿 (빛나는 눈)
    rect(16, 18, 12, 3, '#1c1328');
    rect(18, 19, 2, 1, '#38bdf8');
    rect(24, 19, 2, 1, '#38bdf8');
    // 좌측 대형 방패 (탱커 아이덴티티!)
    rect(7, 22, 10, 14, '#1c1328');
    rect(8, 23, 8, 12, '#3b82f6');
    rect(9, 24, 6, 10, '#60a5fa');
    rect(11, 25, 2, 8, '#fde047');
    rect(9, 28, 6, 2, '#fde047');
    // 우측 검
    rect(32, 16, 3, 14, '#1c1328');
    rect(33, 17, 1, 11, '#f8fafc');
    rect(30, 28, 7, 3, '#f59e0b');
    px(33, 17, '#ffffff');
    invaders.qa_knight = c;
  }

  // (3) client_mage — 교란형 수정요청 마도사 (뾰족한 보라 모자 + 로브 + 크리스탈 지팡이)
  {
    const { c, g } = makeCanvas(44, 48);
    const { rect, disc } = makePainter(g, 44, 48);
    // 보라 로브 몸통
    rect(14, 24, 16, 18, '#1c1328');
    rect(15, 25, 14, 16, '#7e22ce');
    rect(17, 25, 5, 15, '#a855f7');
    rect(20, 26, 4, 15, '#fde047'); // 중앙 금색 장식 띠
    // 어두운 얼굴 그림자 + 빛나는 노란 눈
    disc(22, 20, 7, 5, '#1e1033', '#1c1328');
    rect(18, 19, 2, 2, '#fde047');
    rect(24, 19, 2, 2, '#fde047');
    // 뾰족한 마법사 모자 챙 & 고깔
    disc(22, 16, 12, 3.5, '#6b21a8', '#1c1328');
    for (let i = 0; i < 11; i++) {
      const w = Math.max(2, 12 - i);
      rect(22 - Math.floor(w / 2) + Math.floor(i / 4), 14 - i, w, 2, i === 1 ? '#facc15' : '#9333ea');
    }
    // 우측 빛나는 크리스탈 지팡이
    rect(33, 16, 3, 24, '#1c1328');
    rect(34, 17, 1, 22, '#b45309');
    disc(34, 14, 4, 4, '#38bdf8', '#1c1328');
    rect(33, 12, 2, 2, '#ffffff');
    invaders.client_mage = c;
  }

  // (4) deadline_boss — 대형 56x56 마감 대용사 드래곤 보스 (날개 + 뿔 + 황금 왕관 + 불꽃 눈!)
  {
    const { c, g } = makeCanvas(56, 56);
    const { rect, disc } = makePainter(g, 56, 56);
    // 양옆 박쥐/드래곤 날개
    disc(11, 28, 8, 11, '#881337', '#1c1328');
    disc(45, 28, 8, 11, '#881337', '#1c1328');
    disc(12, 26, 5, 7, '#e11d48');
    disc(44, 26, 5, 7, '#e11d48');
    // 거대한 드래곤 몸체 & 황금 배갑
    disc(28, 34, 15, 14, '#be123c', '#1c1328');
    disc(28, 32, 13, 11, '#e11d48');
    disc(28, 38, 8, 7, '#fcd34d', '#78350f');
    rect(24, 36, 8, 1, '#b45309');
    rect(24, 39, 8, 1, '#b45309');
    // 드래곤 머리
    disc(28, 20, 12, 9, '#e11d48', '#1c1328');
    disc(28, 18, 9, 5, '#fb7185');
    // 양쪽 뿔
    rect(15, 8, 4, 8, '#1c1328');
    rect(16, 9, 2, 6, '#fef3c7');
    rect(37, 8, 4, 8, '#1c1328');
    rect(38, 9, 2, 6, '#fef3c7');
    // 황금 보스 왕관
    rect(21, 7, 14, 6, '#1c1328');
    rect(22, 8, 12, 4, '#facc15');
    rect(22, 6, 3, 3, '#fde047');
    rect(27, 5, 3, 4, '#fef08a');
    rect(31, 6, 3, 3, '#fde047');
    // 불타는 노란 눈
    rect(20, 18, 6, 5, '#1c1328');
    rect(21, 19, 4, 3, '#fde047');
    rect(23, 20, 2, 2, '#991b1b');
    rect(30, 18, 6, 5, '#1c1328');
    rect(31, 19, 4, 3, '#fde047');
    rect(31, 20, 2, 2, '#991b1b');
    // 송곳니 입
    rect(22, 25, 12, 3, '#1c1328');
    rect(24, 25, 2, 2, '#ffffff');
    rect(30, 25, 2, 2, '#ffffff');
    invaders.deadline_boss = c;
  }

  return { tiles, walls, props, invaders };
}
