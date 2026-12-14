// 길드원 캐릭터 v2 도트 원본 (2026-12-13). 문자 1개 = 1px, '.' 투명.
// 몸통 그리드는 왼쪽 10칸 | 오른쪽 10칸을 따로 적어 열을 맞춘다(J).
// 공통 키
//   o 외곽선  k 속눈썹  w 눈 반사  e 눈동자  E 홍채(종족)  r 볼  m 입
//   S s t T 피부(밝음→그늘)   A B C D 머리·털 램프   i 귀 안쪽
//   1 2 3 4 주 옷/섀시 램프   5 6 속옷·셔츠(흰)   7 8 9 보조색(모자·망토·트림)
//   p q z 바지   L l j 가죽·나무   M N O Q 금속   Y y u 금장   g G 발광   v x 바이저
export const J = (pairs) => pairs.map(([a, b]) => {
  if (a.length !== 10 || b.length !== 10) throw Error(`J 길이 오류: "${a}" | "${b}"`);
  return a + b;
});

export const BASE_PAL = {
  o: '#2a1b26', k: '#2a1b26', w: '#ffffff', e: '#3a2440', r: '#f0918a', m: '#b0505a',
  S: '#ffe8d2', s: '#f6c6a0', t: '#d9967b', T: '#a8606a',
  5: '#f8f4ec', 6: '#cfc6d6',
  L: '#c08a5a', l: '#85523a', j: '#4e2e38',
  M: '#f4f7fb', N: '#bcc8d8', O: '#7f8aa8', Q: '#4e5474',
  Y: '#ffe48e', y: '#e2a83e', u: '#9a5f2a',
  g: '#d6fff8', G: '#4fd6d0', v: '#1a1d2c', x: '#323a56'
};

// ── 머리 (18×26, 프레임 x=11, y=5) ──────────────────────────
const FOX_F = [
  '.oo............oo.',
  '.oAo..........oCo.',
  '.oAAo........oBCo.',
  '.oAiAo......oBiCo.',
  '.oAiiAooooooBiiCo.',
  'oAAiiAAAAABBBBiiCo',
  'oAAAAABBBBBBBBBBCo',
  'oAABBBBBBBBBBBBBCo',
  'oABBBBCBBBBBCBBBCo',
  'oBBBBCsCBBBCsCBBCo',
  'oBBBCsSsCBCsssCBCo',
  'oBBCsSSssssssstCDo',
  'oBCsSkksssskkstCDo',
  'oBCsSwesssswestCDo',
  'oBCsSeEsssseEstCDo',
  'oBCsrrsssmssrrtCDo',
  'oBCCtsssssssssttDo',
  'oBCotsssssssstoCDo',
  'oBCoottttttttooCDo',
  '.oDo.oooooooo.oDo.',
  '..o............o..'
];
const FOX_B = [
  '.oo............oo.',
  '.oAo..........oCo.',
  '.oABo........oBCo.',
  '.oABBo......oBBCo.',
  '.oABBBooooooBBBCo.',
  'oAABBBAAAABBBBBBCo',
  'oAAAAABBBBBBBBBBCo',
  'oAABBBBBBBBBBBBBCo',
  'oABBBBBBBBBBBBBBCo',
  'oBBBBBBBBBBBBBBBCo',
  'oBBBBBBBBBBBBBBCCo',
  'oBBBBBBBBBBBBBBCDo',
  'oBBBBBBBBBBBBBCCDo',
  'oBCBBBBBBBBBBBCDDo',
  'oBCBBBCBBBBCBBCDDo',
  'oCCBBCCBBBBCCBCDDo',
  'oCCCBCCCBBCCCCDDDo',
  'oDCCCCDCCCCDCCCDDo',
  '.oDDCDDoDDCDDoDDo.',
  '..oooo.oooo..ooo..'
];
const ELF_TOP = [
  '..................',
  '..................',
  '..................',
  '..................',
  '......oooooo......',
  '....ooAAAABBoo....',
  '..ooAAAABBBBBBoo..',
  '.oAAABBBBBBBBBBCo.',
  'oAABBBCBBBBBCBBBCo',
  'oABBBCsCBBBCsCBBCo'
];
const ELF_F = [
  ...ELF_TOP,
  'oBBBCsSsCBCsssCBCo',
  'oBBCsSSssssssstCDo',
  'oBCsSkksssskkstCDo',
  'oBCsSwesssswestCDo',
  'oBCsSeEsssseEstCDo',
  'oBCsrrsssmssrrtCDo',
  'oBCCtsssssssssttDo',
  'oBCotsssssssstoCDo',
  'oBCoottttttttooCDo',
  'oBCo.oooooooo.oCDo',
  'oBCo..........oCDo',
  'oBCo..........oCDo',
  'oCCo..........oDDo',
  '.oo............oo.'
];
const ELF_B = [
  '..................',
  '..................',
  '..................',
  '..................',
  '......oooooo......',
  '....ooAAAABBoo....',
  '..ooAAAABBBBBBoo..',
  '.oAAABBBBBBBBBBCo.',
  'oAABBBBBBBBBBBBBCo',
  'oABBBBBBBBBBBBBBCo',
  'oBBBBBBBBBBBBBBCCo',
  'oBBBBBBBBBBBBBBCDo',
  'oBBBBBBBBBBBBBCCDo',
  'oBBBBBBBBBBBBBCCDo',
  'oBCBBBBBBBBBBBCDDo',
  'oBCBBBBBBBBBBCCDDo',
  'oBCBBBCBBBBCBBCDDo',
  'oCCBBBCBBBBCBCCDDo',
  'oCCBBCCBBBCCBCCDDo',
  'oCCBBCCBBBCCCCDDDo',
  'oCCCBCCBBCCCCCDDDo',
  'oDCCCCCBCCCCDCDDDo',
  'oDCCCDCCCCDCCCDDDo',
  '.oDDCDDoDDCDDoDDo.',
  '..oooo.oooo..ooo..'
];
// 엘프 귀: 머리 기준 (-5, 11) / (+17, 11)
const ELF_EAR_L = [
  'o.....',
  'oSo...',
  'otSoo.',
  '.otsSo',
  '..otso',
  '...ooo'
];
const ELF_EAR_R = [
  '.....o',
  '...oto',
  '.ooTto',
  'oTtto.',
  'otTo..',
  'ooo...'
];
const BOT_F = [
  '..................',
  '..................',
  '..................',
  '..................',
  '....oooooooooo....',
  '..oo1111111122oo..',
  '.o11111222222223o.',
  '.o12222222222233o.',
  'o1222222222222333o',
  'o12ooooooooooo233o',
  'o1ovvvvvvvvvvvo33o',
  'o1ovxggvvvvggxo34o',
  'o2ovxggvvvvggxo34o',
  'o2ovvvvvvvvvvvo34o',
  'o2ovvvvvGGvvvvo34o',
  'o23ooooooooooo344o',
  '.o23333333333344o.',
  '.o33ooo3333ooo44o.',
  '..oo..o4444o..oo..',
  '......oooooo......'
];
const BOT_B = [
  '..................',
  '..................',
  '..................',
  '..................',
  '....oooooooooo....',
  '..oo1111111122oo..',
  '.o11111222222223o.',
  '.o12222222222233o.',
  'o1222222222222333o',
  'o1222222222222333o',
  'o12222oooooo22333o',
  'o1222oxNNNNxo2334o',
  'o2222oxNOONxo2334o',
  'o2222oxNNNNxo3334o',
  'o22222oooooo23334o',
  'o23333333333333344o'.slice(0, 18),
  '.o23333333333344o.',
  '.o33ooo3333ooo44o.',
  '..oo..o4444o..oo..',
  '......oooooo......'
];
export const HEADS = {
  fox: { front: FOX_F, back: FOX_B, eyes: [[5, 12], [11, 12]] },
  elf: { front: ELF_F, back: ELF_B, eyes: [[5, 12], [11, 12]], ears: { L: ELF_EAR_L, R: ELF_EAR_R, at: [-5, 11], atR: [17, 11] } },
  bot: { front: BOT_F, back: BOT_B, eyes: null, visor: [[4, 11], [11, 11]] }
};

// ── 몸통 (20×12, 프레임 x=10, y=24) ─────────────────────────
export const TORSO = {
  tunic: {
    front: J([
      ['......oooo', 'oooo......'],
      ['....o11115', '52222o....'],
      ['..oo111115', '522223oo..'],
      ['.o11o11115', '52222o33o.'],
      ['.o12o1111y', '22223o33o.'],
      ['.o12o1111y', '22233o34o.'],
      ['.o12ollllY', 'Yllllo34o.'],
      ['.o22o1111y', '22233o34o.'],
      ['.oSso11112', '22233osto.'],
      ['.osto11122', '22333otto.'],
      ['..oo.o1122', '2333o.oo..'],
      ['.....ooooo', 'ooooo.....']
    ]),
    back: J([
      ['......oooo', 'oooo......'],
      ['....o11111', '12222o....'],
      ['..oo111111', '222223oo..'],
      ['.o11o11111', '22222o33o.'],
      ['.o12o11111', '22223o33o.'],
      ['.o12o11112', '22233o34o.'],
      ['.o12olllll', 'lllllo34o.'],
      ['.o22o11112', '22233o34o.'],
      ['.oSso11122', '22333osto.'],
      ['.osto11222', '23333otto.'],
      ['..oo.o1222', '3333o.oo..'],
      ['.....ooooo', 'ooooo.....']
    ])
  },
  robe: {
    front: J([
      ['......oooo', 'oooo......'],
      ['....o11155', '55222o....'],
      ['..oo111155', '552223oo..'],
      ['.o11o11115', '52222o33o.'],
      ['.o11o11116', '62222o33o.'],
      ['.o12o11111', '22223o33o.'],
      ['.o12o77777', '77778o34o.'],
      ['.o12o11111', '22233o34o.'],
      ['o112o11112', '22233o334o'],
      ['o122o11122', '22333o344o'],
      ['oo99o11122', '22333o99oo'],
      ['.osso11222', '23333osto.']
    ]),
    back: J([
      ['......oooo', 'oooo......'],
      ['....o11111', '12222o....'],
      ['..oo111111', '222223oo..'],
      ['.o11o11111', '22222o33o.'],
      ['.o11o11111', '22223o33o.'],
      ['.o12o11112', '22233o33o.'],
      ['.o12o77777', '77778o34o.'],
      ['.o12o11122', '22333o34o.'],
      ['o112o11122', '22333o334o'],
      ['o122o11222', '23333o344o'],
      ['oo99o11222', '23333o99oo'],
      ['.osso12222', '33333osto.']
    ])
  },
  bot: {
    front: J([
      ['......oooo', 'oooo......'],
      ['....o11111', '22222o....'],
      ['..oo111111', '222223oo..'],
      ['.oNNo11xxx', 'xxx23oOOo.'],
      ['.oNOo11xxg', 'Gxx23oOQo.'],
      ['.o12o11xxx', 'xxx33o34o.'],
      ['.oNOoONNNN', 'NNNOOoOQo.'],
      ['.o22o12222', '22333o34o.'],
      ['.oMNo12222', '22333oNOo.'],
      ['.oNOo11222', '23333oOQo.'],
      ['..oo.o1222', '3333o.oo..'],
      ['.....ooooo', 'ooooo.....']
    ]),
    back: J([
      ['......oooo', 'oooo......'],
      ['....o11111', '12222o....'],
      ['..oo111111', '222223oo..'],
      ['.oNNo1oooo', 'oooo3oOOo.'],
      ['.oNOo1oxgx', 'xgxo3oOQo.'],
      ['.o12o1oooo', 'oooo3o34o.'],
      ['.oNOoONNNN', 'NNNOOoOQo.'],
      ['.o22o12222', '22333o34o.'],
      ['.oMNo12222', '23333oNOo.'],
      ['.oNOo12222', '33333oOQo.'],
      ['..oo.o1222', '3333o.oo..'],
      ['.....ooooo', 'ooooo.....']
    ])
  }
};

// ── 하체 (프레임 y=35에서 시작, 바닥 y=44) ───────────────────
// 바지: 12×10 at x=14. 왼다리 열 0-5, 오른다리 6-11
export const PANTS = [
  '.oppqqqqqzo.',
  '.oppqqqqqzo.',
  '.opqqooqqzo.',
  '.opqqooqqzo.',
  '.opqzooqqzo.',
  '.opqzooqzzo.',
  '.oLllooLllo.',
  '.oLllooLllo.',
  'oLlljooLlljo',
  '.oooo..oooo.'
];
// 로브 치마: 14×10 at x=13. 걷기는 밑단을 1px 흔든다
export const ROBE = {
  stand: [
    '.o11122222333o',
    '.o11222222333o',
    '.o12222222333o',
    '.o12222223334o',
    'o112222222333o',
    'o122222223334o',
    'o122222223334o',
    'o122222233344o',
    'o99999999999o.',
    '..olj..olj....'
  ],
  walk1: [
    '.o11122222333o',
    '.o11222222333o',
    '.o12222222333o',
    '.o12222223334o',
    'o112222222333o',
    'o122222223334o',
    'o122222223334o',
    '.o12222233344o',
    '.o99999999999o',
    '..olj...........'.slice(0, 14)
  ],
  walk2: [
    '.o11122222333o',
    '.o11222222333o',
    '.o12222222333o',
    '.o12222223334o',
    'o112222222333o',
    'o122222223334o',
    'o122222223334o',
    'o1222222333444o'.slice(0, 14),
    'o99999999999o.',
    '.......olj....'
  ]
};
// 코트 자락(설계사): 바지 위에 덮는 16×6 at x=12, y=34
export const COAT_TAIL = [
  '.o11122o2233o...',
  '.o1122o.o233o...',
  'o1122o...o233o..',
  'o112o.....o34o..',
  'o99o.......o99o.',
  'ooo.........ooo.'
];

// ── 꼬리(여우) ──────────────────────────────────────────────
export const TAIL = {
  // 정면: 몸 뒤 오른쪽으로 말려 올라감. 프레임 (24, 27)
  front: [
    '.......ooo..',
    '......oWWWo.',
    '.....oWWWWWo',
    '.....oBWWWWo',
    '....oBBBWWo.',
    '...oABBBCo..',
    '..oABBBCCo..',
    '.oABBBCCo...',
    'oABBBCCo....',
    'oBBCCDo.....',
    'oCCDDo......',
    '.ooo........'
  ],
  // 뒷면: 엉덩이에서 아래로 늘어짐. 프레임 (15, 31)
  back: [
    '...oooooo...',
    '..oABBBBCo..',
    '.oABBBBBCCo.',
    '.oABBBBBCCo.',
    'oABBBBBBCCDo',
    'oABBBBBCCCDo',
    'oABBBBBCCDDo',
    '.oWWWWWWWWo.',
    '.oWWWWWWWVo.',
    '..oWWWWWVo..',
    '...oooooo...'
  ]
};
