// 길드원 캐릭터 도트 원본. 문자 1개 = 1px. 왼쪽 절반만 쓴 부위는 mirror로 펼친다.
// 공통 키: o 외곽선 · S/s/t 피부(밝음/기본/그늘) · k 속눈썹 · w 눈 하이라이트 · e 눈동자 · E 눈 반사
//          r 볼터치 · m 입 · i 귀 안쪽 · H/A/B/C/D 머리·털 램프(가장 밝음→가장 어두움)
//          1/2/3 옷 램프 · 4/5/6 장식 램프 · L/l 부츠 · M/N/P 금속 램프 · W 꼬리 끝·흰 털 · g 발광

export const BASE_PAL = {
  o: '#2a1a22', S: '#ffe9d4', s: '#f7caa6', t: '#d99b80', k: '#2a1a22', w: '#ffffff',
  r: '#f49a8c', m: '#9c3b3b', i: '#ffd2bd', L: '#7a4b33', l: '#4e2f23', W: '#fff7ea',
  M: '#eef3f6', N: '#a9b7c4', P: '#66748a'
};

// ── 여우족(클로드) ─────────────────────────────────────────
export const FOX_HEAD_FRONT = [
  '...oo.........',
  '..oAAo........',
  '..oAiBo.......',
  '..oAiiBo...ooo',
  '.oAiiiBo.ooAAA',
  '.oAiiiBooAAAAA',
  '.oAiiBBAAAHHAA',
  '.oABBBAAAAAAAA',
  '.oBBBBBBAAAAAA',
  'oBBBBBBBBBBBBB',
  'oBBBBBBBBBBBBB',
  'oBCBBBBBCBBBBB',
  'oCBCBBBCSCBBBC',
  'oCBSCBCSSSCBCS',
  'oCBSSCSSSSSCSS',
  'oCBSSkkkkSSSSS',
  'oCBSSSweeSSSSS',
  'oCBSSSeEeSSSSS',
  'oCBsSSeeeSSSSS',
  'oCBsSrrSSSSSSS',
  '.oCtsssSSSSSSm',
  '..ottsssssssss',
  '...oottttttttt',
  '.....ooooooooo'
];
export const FOX_HEAD_BACK = [
  '...oo.........',
  '..oAAo........',
  '..oABBo.......',
  '..oABBBo...ooo',
  '.oABBBBo.ooAAA',
  '.oABBBBooAAAAA',
  '.oABBBBAAAHHAA',
  '.oABBBAAAAAAAA',
  '.oBBBBBBAAAAAA',
  'oBBBBBBBBBBBBB',
  'oBBBBBBBBBBBBB',
  'oBBBBBBBBBBBBB',
  'oBBBBBBBBBBBBB',
  'oCBBBBBBBBBBBB',
  'oCBBBBBBBBBBBB',
  'oCBBBBBBBBBBBB',
  'oCCBBBBBBBBBBB',
  'oCCBBBBBBBBBBB',
  'oCCBBBBBBBBBBB',
  'oDCCBBBBBBBBBB',
  '.oDCCBBBBBBBBB',
  '..oDCCCCCCCCCC',
  '...ooDDDDDDDDD',
  '.....ooooooooo'
];

// 몸통(공통 실루엣). 3열은 팔과 몸통 사이 주름.
export const BODY_FRONT = [
  '....oooo44',
  '...o111144',
  '..o1131124',
  '.o11312224',
  '.o12312224',
  '.o12322224',
  '.o22355555',
  '.osso55555',
  '.ostso2222',
  '..oo.o2223',
  '.....o2233',
  '.....ooooo'
];
export const BODY_BACK = [
  '....oooooo',
  '...o111111',
  '..o1131111',
  '.o11312222',
  '.o12312222',
  '.o12322222',
  '.o22355555',
  '.osso55555',
  '.ostso2222',
  '..oo.o2222',
  '.....o2233',
  '.....ooooo'
];
// 다리: 왼쪽 절반(왼다리). 걷기 프레임은 한쪽 다리를 1px 들어 만든다.
export const LEGS = [
  '......oLLo',
  '......oLLo',
  '......olLo',
  '.....olllo',
  '.....ooooo'
];

export const FOX_TAIL = [
  '.......ooo..',
  '.....ooWWWo.',
  '....oWWWWWWo',
  '...oBWWWWWWo',
  '...oBBWWWWo.',
  '..oCBBBAWo..',
  '..oCBBBAAo..',
  '.oCCBBBAAo..',
  '.oCCBBBAo...',
  '.oDCCBBAo...',
  '..oDCCBo....',
  '...oDCo.....',
  '....oo......'
];

// ── 별빛 엘프(제미나이): 긴 머리 + 옆으로 뾰족한 귀. 반폭 17열 ──────────
export const ELF_HEAD_FRONT = [
  '.............oooo',
  '...........ooAAAA',
  '..........oAAAHHH',
  '.........oAAAAAAA',
  '........oAAAAAAAA',
  '.......oBAAAAAAAA',
  '.....ooBBAAAAAAAA',
  '....oBBBBAAAAAAAA',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  '...oBCBBBBBCBBBBB',
  '...oCBCBBBCSCBBBC',
  'ooooCBSCBCSSSCBCS',
  'oSSSCBSSCSSSSSCSS',
  '.otsCBSSkkkkSSSSS',
  '..ooCBSSSweeSSSSS',
  '...oCBSSSeEeSSSSS',
  '...oCBsSSeeeSSSSS',
  '...oCBsSrrSSSSSSS',
  '..oBBCtsssSSSSSSm',
  '..oBCottsssssssss',
  '..oBCCoottttttttt',
  '..oBCCooooooooooo',
  '..oBCo...........',
  '..oBCo...........',
  '..oCDo...........',
  '...oo............'
];
export const ELF_HEAD_BACK = [
  '.............oooo',
  '...........ooAAAA',
  '..........oAAAHHH',
  '.........oAAAAAAA',
  '........oAAAAAAAA',
  '.......oBAAAAAAAA',
  '.....ooBBAAAAAAAA',
  '....oBBBBAAAAAAAA',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  '...oBBBBBBBBBBBBB',
  'ooooCBBBBBBBBBBBB',
  'oSSSCBBBBBBBBBBBB',
  '.otsCBBBBBBBBBBBB',
  '..ooCBBBBBBBBBBBB',
  '...oCBBBBBBBBBBBB',
  '...oCCBBBBBBBBBBB',
  '...oCCBBBBBBBBBBB',
  '..oBCCBBBBBBBBBBB',
  '..oBCCBBBBBBBBBBB',
  '..oBCCCBBBBBBBBBB',
  '..oBCCCCBBBBBBBBB',
  '..oBCCCCCCCCCCCCC',
  '..oBCCDDDDDDDDDDD',
  '..oCDooooooooooooo'.slice(0, 17),
  '...oo............'
];

// ── 에메랄드 기계족(코덱스): 투구 + 바이저. 반폭 14열 ──────────
export const MECH_HEAD_FRONT = [
  '.............o',
  '............og',
  '............oN',
  '........oooooN',
  '......ooAAAAAA',
  '.....oAAAHHAAA',
  '....oAAAAAAAAA',
  '...oAAABBBBBBB',
  '..oABBBBBBBBBB',
  '..oBBBBBBBBBBB',
  '.oBBBBBBBBBBBB',
  '.oBBBBBBBBBBBB',
  '.oBCoooooooooo',
  'oNBCovvvvvvvvv',
  'oNBCovgggvvvvv',
  'oPBCovgGgvvvvv',
  'oPBCovvvvvvvvv',
  '.oBCoooooooooo',
  '.oBBBBBBBBBBBB',
  '.oCBBBBBBBNNBB',
  '..oCBBBBBBNPBB',
  '..oCCBBBBBBBBB',
  '...ooCCCCCCCCC',
  '.....ooooooooo'
];
export const MECH_HEAD_BACK = [
  '.............o',
  '............og',
  '............oN',
  '........oooooN',
  '......ooAAAAAA',
  '.....oAAAHHAAA',
  '....oAAAAAAAAA',
  '...oAAABBBBBBB',
  '..oABBBBBBBBBB',
  '..oBBBBBBBBBBB',
  '.oBBBBBBBBBBBB',
  '.oBBBBBBBBBBBB',
  '.oBCBBBBBBBBBB',
  'oNBCBBBBNNNNBB',
  'oNBCBBBNPPPPNB',
  'oPBCBBBNPggPNB',
  'oPBCBBBBNNNNBB',
  '.oBCBBBBBBBBBB',
  '.oBBBBBBBBBBBB',
  '.oCBBBBBBBBBBB',
  '..oCBBBBBBBBBB',
  '..oCCBBBBBBBBB',
  '...ooCCCCCCCCC',
  '.....ooooooooo'
];

// ── 클래스 소지품 (앞모습 기준, 캔버스 좌표 at) ──────────────
// p 종이 · q 종이 그늘 · x 나무 · y 나무 그늘 · z 활시위 · g/G/H 빛나는 재질
export const ITEMS = {
  scroll: { at: [28, 28], rows: ['.oo.', 'o12o', 'o12o', 'o12o', 'o12o', 'osso', 'osto', 'o12o', 'o22o', '.oo.'] },
  sword: { at: [27, 22], rows: ['..oo..', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', '.oMNo.', 'o4554o', '.osso.', '.osto.', '..oo..'] },
  book: { at: [27, 29], rows: ['oooooo', 'o5555o', 'o5445o', 'o5555o', 'o6ss6o', 'o6st6o', 'o6666o', 'oooooo'] },
  staff: { at: [27, 12], rows: ['..oo..', '.oggo.', 'oHgggo', 'oggGGo', '.oGGo.', '..oo..', '.o44o.', '.o45o.',
    ...Array(13).fill('.oxyo.'), '.osso.', '.osto.', ...Array(5).fill('.oxyo.'), '..oo..'] },
  bow: { at: [29, 23], rows: ['oo.....', 'zoxo...', 'z.oxo..', 'z..oxo.', 'z..oxyo', 'z..oxyo', 'z...oxo', 'z...oxo', 'z...oxo', 'z...oxo',
    'z..osso', 'z..osto', 'z...oxo', 'z...oxo', 'z...oxo', 'z...oxo', 'z..oxyo', 'z..oxyo', 'z..oxo.', 'z.oxo..', 'zoxo...', 'oo.....'] },
  flask: { at: [27, 27], rows: ['.oooo.', '.oxyo.', '.oMNo.', 'oMggGo', 'oggGGo', 'oGGGGo', '.osso.', '.osto.', '..oo..'] },
  shield: { at: [25, 27], rows: ['oooooooooo', 'oMNNNNNNPo', 'oN444455Po', 'oN445555Po', 'oN45MM55Po', 'oN45MM56Po', 'oN455556Po', '.oN5556Po.', '.oN5566Po.', '..oN66Po..', '...oNPo...', '....oo....'] },
  rifle: { at: [28, 20], rows: ['.oo.', ...Array(10).fill('oNPo'), 'o55o', 'oxyo', 'osso', 'osto', 'oxyo', 'oxyo', 'oxyo', 'oyyo', '.oo.'] },
  wrench: { at: [27, 26], rows: ['oo..oo', 'oNooNo', 'oNNNNo', '.oNPo.', '.oNPo.', '.oNPo.', '.oNPo.', '.osso.', '.osto.', '.o55o.', '.o56o.', '..oo..'] }
};
