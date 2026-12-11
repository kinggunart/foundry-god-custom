// 고밀도 960x540 (타일 64x32, 1도트=1px) 정통 2:1 아이소메트릭 픽셀 아트 아틀라스
// 모든 벽·가구·소품이 바닥의 2:1 사선 각도(±26.565°)에 100% 일치하도록 isoBox 픽셀 프리즘으로 제작!

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// 2:1 정수 아이소메트릭 3D 픽셀 박스 빌더 (정확히 1px 단위로 사선 각도 일치!)
// (ox, oy) = 하단 앞쪽 꼭짓점 기준, u = 우상(+x,-y), v = 좌상(-x,-y), h = 위로(-y)
function drawIsoBox(g, ox, oy, uLen, vLen, h, pal) {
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
      const col = isOutline ? pal.outline : (z === h - 2 ? pal.leftLight : (v % 4 === 0 && z % 5 === 0 ? pal.leftDark : pal.left));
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
      const col = isOutline ? pal.outline : (z === h - 2 ? pal.rightLight : (u % 4 === 0 && z % 5 === 0 ? pal.rightDark : pal.right));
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
      const col = isEdge ? pal.outline : isBevel ? pal.topLight : ((u + v) % 2 === 0 ? pal.top : pal.topAlt);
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

// 카이로소프트식 얇고 세련된 사선 벽 (64 x (32+h), 방별 재질 지원!)
function buildSlimWall(h, pal) {
  const { c, g } = makeCanvas(64, 32 + h);
  drawIsoBox(g, 32, 31 + h, 15, 15, h, pal);
  return c;
}

export function createPixelAtlas() {
  // ── 1. 64x32 고밀도 2:1 아이소메트릭 바닥 타일 5종 ──
  const tiles = {
    // 👑 대표실: 황금 체크 대리석 + 자수 디테일
    ceo: buildHighResTile((x, y, edge) => {
      if (edge) return '#9c6214';
      const sub = (Math.floor((x + y * 2) / 16) + Math.floor((x - y * 2 + 128) / 16)) % 2 === 0;
      if ((x + y) % 8 === 0 && x > 10 && x < 54 && y > 5 && y < 27) return '#fff1a8';
      return sub ? '#f4c03e' : '#e0a224';
    }),
    // 💻 개발 사무실: 고밀도 원목 마루 플랭크 (사선 방향 결!)
    office: buildHighResTile((x, y, edge) => {
      if (edge) return '#a87d52';
      const u = x + y * 2;
      const v = x - y * 2 + 128;
      if (u % 10 === 0) return '#b5885c';
      if (v % 22 === 0 && (Math.floor(u / 10) % 2 === 0)) return '#b88c60';
      if (u % 10 === 1) return '#edd0a8';
      return (Math.floor(u / 10) % 2 === 0) ? '#e2be92' : '#d9b384';
    }),
    // ☕ 스낵바: 크림 & 로즈 대각선 카페 체크
    snackbar: buildHighResTile((x, y, edge) => {
      if (edge) return '#944a60';
      const u = Math.floor((x + y * 2) / 12);
      const v = Math.floor((x - y * 2 + 128) / 12);
      return (u + v) % 2 === 0 ? '#f7e4df' : '#df8f9e';
    }),
    // 🚻 화장실: 민트 & 화이트 고밀도 세라믹 타일
    restroom: buildHighResTile((x, y, edge) => {
      if (edge) return '#5c9c98';
      const u = Math.floor((x + y * 2) / 10);
      const v = Math.floor((x - y * 2 + 128) / 10);
      if ((x + y * 2) % 10 === 0 || (x - y * 2 + 128) % 10 === 0) return '#8ec7c2';
      return (u + v) % 2 === 0 ? '#f0fbf9' : '#c4ebe5';
    }),
    // 🚪 회사 로비: 고급 슬레이트 석재 타일
    lobby: buildHighResTile((x, y, edge) => {
      if (edge) return '#2f2942';
      if ((x * 3 + y * 7) % 29 === 0) return '#7b7499';
      const u = Math.floor((x + y * 2) / 16);
      const v = Math.floor((x - y * 2 + 128) / 16);
      return (u + v) % 2 === 0 ? '#5c5578' : '#504a6b';
    }),
    // 출입구 레드 카펫 매트
    gate: buildHighResTile((x, y, edge) => {
      if (edge) return '#ffe4e6';
      return (x + y) % 4 < 2 ? '#e11d48' : '#be123c';
    })
  };

  // ── 2. 방별 테마 입체 벽돌 벽 (64px 고밀도, 5개 섹션 컬러 밸런스!) ──
  const wallPalettes = {
    default: {
      outline: '#1a1329', top: '#7f70a6', topAlt: '#76679c', topLight: '#a99bd1',
      left: '#4a3d6b', leftDark: '#362b52', leftLight: '#66568f',
      right: '#605087', rightDark: '#483a6b', rightLight: '#7c6aa8', edge: '#9584c2'
    },
    ceo: {
      outline: '#3b2106', top: '#f5c542', topAlt: '#e5b230', topLight: '#fff0a6',
      left: '#b87a14', leftDark: '#8f5b0b', leftLight: '#db9c2c',
      right: '#d99a26', rightDark: '#ab7415', rightLight: '#f7c954', edge: '#ffe680'
    },
    snackbar: {
      outline: '#3d1522', top: '#f0b8c4', topAlt: '#e3a3b1', topLight: '#ffe4ea',
      left: '#a65167', leftDark: '#823b4e', leftLight: '#c46c83',
      right: '#c76e85', rightDark: '#a35167', rightLight: '#e38da3', edge: '#f5b3c3'
    },
    restroom: {
      outline: '#0d3b38', top: '#99e6de', topAlt: '#82d9d0', topLight: '#d5faf6',
      left: '#2b8a84', leftDark: '#1c6b66', leftLight: '#45a8a1',
      right: '#45a8a1', rightDark: '#2b8a84', rightLight: '#6cc7c0', edge: '#a6f0e8'
    }
  };
  const walls = {
    outer: buildSlimWall(24, wallPalettes.default),
    inner: buildSlimWall(18, wallPalettes.default),
    front: buildSlimWall(7, wallPalettes.default),
    ceoInner: buildSlimWall(18, wallPalettes.ceo),
    snackInner: buildSlimWall(18, wallPalettes.snackbar),
    restInner: buildSlimWall(18, wallPalettes.restroom)
  };

  // ── 3. 100% 2:1 사선 각도 일치 아이소메트릭 픽셀 가구들! ──
  const props = {};

  // (A) 사선 오피스 워크 데스크 + 듀얼 모니터 (바닥 사선 각도에 100% 정렬!)
  const makeIsoDesk = (screenOn) => {
    const { c, g } = makeCanvas(64, 54);
    // 책상 다리 (좌/우)
    drawIsoBox(g, 20, 44, 2, 2, 11, { outline: '#1c1526', top: '#64748b', topAlt: '#64748b', topLight: '#94a3b8', left: '#334155', leftDark: '#1e293b', leftLight: '#475569', right: '#475569', rightDark: '#334155', rightLight: '#64748b' });
    drawIsoBox(g, 42, 33, 2, 2, 11, { outline: '#1c1526', top: '#64748b', topAlt: '#64748b', topLight: '#94a3b8', left: '#334155', leftDark: '#1e293b', leftLight: '#475569', right: '#475569', rightDark: '#334155', rightLight: '#64748b' });
    // 책상 상판 (u=14, v=8 사선 평행사변형!)
    drawIsoBox(g, 28, 38, 13, 7, 4, {
      outline: '#2b1b10', top: '#d9a066', topAlt: '#cf955b', topLight: '#f2c48d',
      left: '#8c5a32', leftDark: '#6b4222', leftLight: '#ab7446',
      right: '#a87040', rightDark: '#87562e', rightLight: '#c48956', edge: '#e0ab74'
    });
    // 사선 모니터 본체 (u=7, v=2, h=11)
    drawIsoBox(g, 26, 26, 7, 2, 11, {
      outline: '#111827', top: '#334155', topAlt: '#334155', topLight: '#64748b',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: screenOn ? '#38bdf8' : '#334155', rightDark: screenOn ? '#0284c7' : '#1e293b', rightLight: screenOn ? '#bae6fd' : '#475569'
    });
    // 화면 코드 라인 디테일
    if (screenOn) {
      g.fillStyle = '#e0f2fe';
      g.fillRect(30, 18, 4, 1);
      g.fillRect(32, 20, 6, 1);
      g.fillStyle = '#4ade80';
      g.fillRect(31, 22, 5, 1);
    }
    // 사선 키보드
    drawIsoBox(g, 33, 32, 4, 2, 2, {
      outline: '#1e293b', top: '#e2e8f0', topAlt: '#cbd5e1', topLight: '#ffffff',
      left: '#64748b', leftDark: '#475569', leftLight: '#94a3b8',
      right: '#94a3b8', rightDark: '#64748b', rightLight: '#cbd5e1'
    });
    return c;
  };
  props.desk_on = makeIsoDesk(true);
  props.desk_off = makeIsoDesk(false);

  // (B) 사선 대표실 황금 책상 + 메인프레임 서버랙
  {
    const { c, g } = makeCanvas(64, 60);
    drawIsoBox(g, 30, 48, 12, 7, 15, {
      outline: '#2b1605', top: '#f5c542', topAlt: '#e5b230', topLight: '#fff0a6',
      left: '#8c4b14', leftDark: '#6b350b', leftLight: '#b36622',
      right: '#b86c1c', rightDark: '#8f4f0e', rightLight: '#de8d33', edge: '#f7c954'
    });
    drawIsoBox(g, 28, 30, 6, 2, 10, {
      outline: '#111827', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#facc15', rightDark: '#ca8a04', rightLight: '#fef08a'
    });
    props.ceo_desk = c;
  }

  {
    const { c, g } = makeCanvas(44, 58);
    drawIsoBox(g, 22, 50, 7, 7, 30, {
      outline: '#0f172a', top: '#475569', topAlt: '#334155', topLight: '#94a3b8',
      left: '#1e293b', leftDark: '#0f172a', leftLight: '#334155',
      right: '#334155', rightDark: '#1e293b', rightLight: '#475569', edge: '#64748b'
    });
    // 서버 LED (2:1 사선 따라 점등!)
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

  // (C) 사선 스낵바 카운터 & 사선 빨간 음료 자판기
  {
    const { c, g } = makeCanvas(64, 54);
    drawIsoBox(g, 28, 44, 14, 6, 15, {
      outline: '#2b160a', top: '#fef3c7', topAlt: '#fde68a', topLight: '#ffffff',
      left: '#92400e', leftDark: '#78350f', leftLight: '#b45309',
      right: '#b45309', rightDark: '#92400e', rightLight: '#d97706', edge: '#f59e0b'
    });
    // 카운터 위 사선 커피머신
    drawIsoBox(g, 28, 28, 4, 4, 9, {
      outline: '#1e293b', top: '#cbd5e1', topAlt: '#94a3b8', topLight: '#ffffff',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#64748b', rightDark: '#475569', rightLight: '#94a3b8'
    });
    props.snack_bar = c;
  }

  {
    const { c, g } = makeCanvas(44, 58);
    drawIsoBox(g, 22, 50, 7, 6, 28, {
      outline: '#2b0912', top: '#fb7185', topAlt: '#f43f5e', topLight: '#fecdd3',
      left: '#9f1239', leftDark: '#881337', leftLight: '#be123c',
      right: '#e11d48', rightDark: '#be123c', rightLight: '#fb7185', edge: '#fda4af'
    });
    // 자판기 진열창 (사선)
    drawIsoBox(g, 24, 34, 5, 1, 12, {
      outline: '#1e293b', top: '#38bdf8', topAlt: '#38bdf8', topLight: '#bae6fd',
      left: '#0f172a', leftDark: '#0f172a', leftLight: '#1e293b',
      right: '#bae6fd', rightDark: '#7dd3fc', rightLight: '#ffffff'
    });
    props.vending = c;
  }

  // (D) 사선 화장실 민트 부스 & 사선 세면대
  {
    const { c, g } = makeCanvas(48, 56);
    drawIsoBox(g, 24, 48, 8, 8, 24, {
      outline: '#134e4a', top: '#f0fdfa', topAlt: '#ccfbf1', topLight: '#ffffff',
      left: '#14b8a6', leftDark: '#0f766e', leftLight: '#2dd4bf',
      right: '#5eead4', rightDark: '#2dd4bf', rightLight: '#99f6e4', edge: '#ccfbf1'
    });
    // 부스 문 손잡이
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
    // 물빛 세면볼
    drawIsoBox(g, 22, 26, 4, 3, 2, {
      outline: '#0284c7', top: '#38bdf8', topAlt: '#7dd3fc', topLight: '#e0f2fe',
      left: '#0284c7', leftDark: '#0369a1', leftLight: '#38bdf8',
      right: '#38bdf8', rightDark: '#0284c7', rightLight: '#7dd3fc'
    });
    props.sink = c;
  }

  // (E) 사선 트랩 3종 (감전 패드, 슬로우 화분, 에스프레소 미니바)
  {
    const { c, g } = makeCanvas(48, 36);
    drawIsoBox(g, 24, 30, 7, 7, 4, {
      outline: '#1e293b', top: '#facc15', topAlt: '#eab308', topLight: '#fef08a',
      left: '#475569', leftDark: '#334155', leftLight: '#64748b',
      right: '#64748b', rightDark: '#475569', rightLight: '#94a3b8'
    });
    props.shock_trap = c;
  }

  {
    const { c, g } = makeCanvas(44, 48);
    // 사선 화분통
    drawIsoBox(g, 22, 42, 5, 5, 9, {
      outline: '#3b1d0c', top: '#92400e', topAlt: '#78350f', topLight: '#b45309',
      left: '#9a3412', leftDark: '#7c2d12', leftLight: '#c2410c',
      right: '#c2410c', rightDark: '#9a3412', rightLight: '#ea580c'
    });
    // 풍성한 2D 픽셀 잎사귀
    drawIsoBox(g, 22, 30, 6, 6, 12, {
      outline: '#064e3b', top: '#4ade80', topAlt: '#22c55e', topLight: '#86efac',
      left: '#15803d', leftDark: '#166534', leftLight: '#22c55e',
      right: '#22c55e', rightDark: '#15803d', rightLight: '#4ade80'
    });
    props.plant_trap = c;
  }

  {
    const { c, g } = makeCanvas(48, 48);
    drawIsoBox(g, 24, 42, 7, 5, 14, {
      outline: '#2b160a', top: '#fde68a', topAlt: '#fcd34d', topLight: '#ffffff',
      left: '#78350f', leftDark: '#451a03', leftLight: '#92400e',
      right: '#b45309', rightDark: '#92400e', rightLight: '#d97706'
    });
    props.coffee_bar = c;
  }

  // ── 4. 고밀도 픽셀 침공 몬스터 (32x32 2배 정교화!) ──
  const makeMonster = (bodyCol, darkCol, accentCol, isBoss = false) => {
    const { c, g } = makeCanvas(36, 40);
    const sz = isBoss ? 8 : 6;
    const h = isBoss ? 18 : 13;
    drawIsoBox(g, 18, 34, sz, sz, h, {
      outline: '#180c1c', top: accentCol, topAlt: bodyCol, topLight: '#ffffff',
      left: darkCol, leftDark: '#1c1124', leftLight: bodyCol,
      right: bodyCol, rightDark: darkCol, rightLight: accentCol, edge: accentCol
    });
    // 눈 (우측/정면)
    g.fillStyle = '#ffffff';
    g.fillRect(14, 34 - h + 4, 3, 4);
    g.fillRect(21, 34 - h + 4, 3, 4);
    g.fillStyle = '#180c1c';
    g.fillRect(15, 34 - h + 5, 2, 3);
    g.fillRect(22, 34 - h + 5, 2, 3);
    if (isBoss) {
      // 황금 보스 왕관
      drawIsoBox(g, 18, 34 - h - 1, 5, 5, 5, {
        outline: '#422006', top: '#fef08a', topAlt: '#facc15', topLight: '#ffffff',
        left: '#ca8a04', leftDark: '#854d0e', leftLight: '#eab308',
        right: '#facc15', rightDark: '#ca8a04', rightLight: '#fef08a'
      });
    }
    return c;
  };

  const invaders = {
    bug_goblin: makeMonster('#ef4444', '#991b1b', '#fca5a5', false),
    qa_knight: makeMonster('#3b82f6', '#1d4ed8', '#93c5fd', false),
    client_mage: makeMonster('#a855f7', '#6b21a8', '#e9d5ff', false),
    deadline_boss: makeMonster('#e11d48', '#881337', '#fda4af', true)
  };

  return { tiles, walls, props, invaders };
}
