// 길드원 캐릭터 v3 — 저해상도·굵은 실루엣 방향 (2026-12-13)
// 원칙: 원본 16×20 안팎, 검정에 가까운 1px 외곽선, 1px 점눈, 2~3톤 + 하이라이트 1줄, 직업은 모자·소지품 실루엣으로 구분.
// 좌표: 캐릭터 그리드 20×24 (몸 중심 열 9.5). 머리 16폭은 (2,4)에, 몸은 (2,17)에 놓는다.
// 키: o 외곽선 · S s t 피부 · e 눈 · A B C D 머리털 · i 귀 안 · W 흰털
//     1 2 3 주색 · 4 주색 진함 · 5 셔츠 · p q z 바지 · l j 신발 · M N O 금속 · Y y u 금 · g G 발광 · v 바이저

export const BASE_PAL = {
  o: '#120d14', e: '#1d1730', S: '#ffd9b0', s: '#eba878', t: '#b86a52',
  W: '#fff6e6', V: '#d8c8c0', 5: '#f4efe6', 6: '#c9bfc9',
  l: '#6b3d2e', j: '#3e2430', M: '#f4f7fb', N: '#aab6c8', O: '#6a7392',
  Y: '#ffe27a', y: '#e8a630', u: '#a0602a', g: '#eafff9', G: '#38e0c8', v: '#191c2c', x: '#2c3350'
};

// ── 머리 16×13 ──────────────────────────────────────────
const FOX_F = [
  '.oo..........oo.',
  '.oAo........oCo.',
  '.oAio......oiCo.',
  '.oAiioooooooiCo.',
  'oAAABBBBBBBBBBCo',
  'oAABBBBBBBBBBBCo',
  'oABBBBBBBBBBBCCo',
  'oBBSsBBBBssBBCDo',
  'oBsSsssssssssCDo',
  'oBsSsessssestCDo',
  'oBsSssssssssttDo',
  '.ottssssssstDo..',
  '..oottttttttoo..'
];
const FOX_B = [
  '.oo..........oo.',
  '.oAo........oCo.',
  '.oABo......oBCo.',
  '.oABBoooooooBCo.',
  'oAAABBBBBBBBBBCo',
  'oAABBBBBBBBBBBCo',
  'oABBBBBBBBBBBCCo',
  'oBBBBBBBBBBBBCDo',
  'oBBBBBBBBBBBCCDo',
  'oBCBBBBBBBBBCDDo',
  'oCCBBCBBBCBCCDDo',
  '.oCCCCDCCCCCDDo.',
  '..oooooooooooo..'
];
const ELF_F = [
  '................',
  '................',
  '................',
  '....oooooooo....',
  '..ooAAABBBBBoo..',
  '.oAAABBBBBBBBCo.',
  'oAABBBBBBBBBBCCo',
  'oBBSsBBBBssBBCDo',
  'oBsSsssssssssCDo',
  'oBsSsessssestCDo',
  'oBsSssssssssttDo',
  'oBotssssssstoCDo',
  'oCooottttttooDDo'
];
const ELF_B = [
  '................',
  '................',
  '................',
  '....oooooooo....',
  '..ooAAABBBBBoo..',
  '.oAAABBBBBBBBCo.',
  'oAABBBBBBBBBBCCo',
  'oBBBBBBBBBBBBCDo',
  'oBBBBBBBBBBBCCDo',
  'oBBBBBBBBBBBCDDo',
  'oBCBBBBBBBBCCDDo',
  'oBCBBCBBBCBCCDDo',
  'oCCBCCBBCCCCDDDo'
];
// 엘프 긴 머리 끝(몸 위로 늘어짐) — 그리드 (2,17)
const ELF_LOCKS_F = ['oBo..........oDo', 'oCo..........oDo', '.o............o.'];
const ELF_LOCKS_B = ['oCCBCCBBBCCCCDDo', '.oCCCCDCCCCDCDo.', '..oDDoCDDoDDo...', '...oo.oo.oo.....'];
const BOT_F = [
  '................',
  '................',
  '................',
  '...oooooooooo...',
  '..o1111111122o..',
  '.o111112222223o.',
  '.o1oooooooooo3o.',
  'o12ovvvvvvvvo33o',
  'o12ovgvvvvgvo34o',
  'o12ovvvvvvvvo34o',
  'o22oooooooooo34o',
  '.o233333333344o.',
  '..oo44444444oo..'
];
const BOT_B = [
  '................',
  '................',
  '................',
  '...oooooooooo...',
  '..o1111111122o..',
  '.o111112222223o.',
  '.o122222222233o.',
  'o12222222222334o',
  'o1222oNNNNo2334o',
  'o1222oNgGNo2334o',
  'o2222oooooo2334o',
  '.o233333333344o.',
  '..oo44444444oo..'
];
export const HEADS = {
  fox: { front: FOX_F, back: FOX_B, eyes: [[5, 9], [10, 9]] },
  elf: { front: ELF_F, back: ELF_B, eyes: [[5, 9], [10, 9]], locksF: ELF_LOCKS_F, locksB: ELF_LOCKS_B },
  bot: { front: BOT_F, back: BOT_B, eyes: [[5, 8], [10, 8]], bot: true }
};
// 엘프 귀 — 그리드 좌표에 직접 덮는다
export const ELF_EARS = [[0, 11, 'oo'], [0, 12, 'oSo'], [1, 13, 'oo'], [18, 11, 'oo'], [17, 12, 'oto'], [17, 13, 'oo']];

// ── 몸 16×7 (그리드 (2,17)) ─────────────────────────────
// 옷 키 1 2 3 = 밝음·기본·그늘, 4 = 진함/트림
export const BODY = {
  tunic: {
    front: [
      '....o115522o....',
      '..o1o115522o3o..',
      '..o1o111y22o3o..',
      '..osollYllloto..',
      '...oo122223oo...',
      '....opqooqzo....',
      '....oljooljo....'
    ],
    back: [
      '....o111122o....',
      '..o1o111222o3o..',
      '..o1o112222o3o..',
      '..osolllllloto..',
      '...oo122333oo...',
      '....opqooqzo....',
      '....oljooljo....'
    ]
  },
  robe: {
    front: [
      '....o115522o....',
      '..o1o115522o3o..',
      '..o1o111222o3o..',
      '..osoY44444oto..',
      '...o11122223o...',
      '...o11222233o...',
      '...o44444444o...'
    ],
    back: [
      '....o111122o....',
      '..o1o111222o3o..',
      '..o1o111222o3o..',
      '..oso444444oto..',
      '...o11222233o...',
      '...o12222333o...',
      '...o44444444o...'
    ]
  },
  bot: {
    front: [
      '....o112222o....',
      '..oNo1oGo22oOo..',
      '..oNo11o222oOo..',
      '..oMoONNNNOoOo..',
      '...oo122223oo...',
      '....oNOooNOo....',
      '....o44oo44o....'
    ],
    back: [
      '....o111222o....',
      '..oNo111222oOo..',
      '..oNo112223oOo..',
      '..oMoONNNNOoOo..',
      '...oo122333oo...',
      '....oNOooNOo....',
      '....o44oo44o....'
    ]
  }
};
// 발밑 줄(그리드 행 24는 없음) — 몸 마지막 행 아래 외곽선
export const FEET_LINE = { tunic: '....ooo..ooo....', robe: '...oooooooooo...', bot: '....ooo..ooo....' };
