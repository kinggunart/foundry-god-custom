// 10x10 픽셀 UI 아이콘. 이모지 대신 게임 화면과 같은 도트 밀도로 그립니다.
// 문자 하나가 1픽셀이며 '.'은 투명입니다.
const PALETTE = {
  k: '#1b2b2e', // 외곽선
  w: '#ffffff',
  W: '#e4e9f5',
  y: '#ffd23f',
  Y: '#fff3a6',
  o: '#e08a12',
  b: '#4aa8ff',
  B: '#9ad2ff',
  d: '#2a6fd6',
  g: '#6fd34a',
  G: '#3a9a27',
  r: '#ff5a5a',
  R: '#ffb0b0',
  s: '#c9d3e6',
  n: '#b0703a',
  N: '#7a4520',
  p: '#c58bff'
};

const ICONS = {
  coin: [
    '..kkkkkk..',
    '.kyyyyyyk.',
    'kyYYyyyyok',
    'kyYyyoyyok',
    'kyYyyoyyok',
    'kyyyyoyyok',
    'kyyyyoyyok',
    'kyyyyyyook',
    '.kooooook.',
    '..kkkkkk..'
  ],
  building: [
    '.kkkkkkkk.',
    '.kbbbbbbk.',
    '.kbYbbYbk.',
    '.kbbbbbbk.',
    '.kbYbbYbk.',
    '.kbbbbbbk.',
    '.kbYbbYbk.',
    '.kbbkkbbk.',
    '.kbbkykbk.',
    'kkkkkkkkkk'
  ],
  brush: [
    '.......kkk',
    '......knnk',
    '.....knNk.',
    '....knNk..',
    '...kssk...',
    '..kWsk....',
    '.kbbk.....',
    'kBbbk.....',
    'kbbk......',
    'kkk.......'
  ],
  robot: [
    '....kk....',
    '....kr....',
    '..kkkkkk..',
    '.kwwwwwwk.',
    'kkwkwwkwkk',
    'kkwkwwkwkk',
    '.kwwwwwwk.',
    '.kwwkkwwk.',
    '..kkkkkk..',
    '..........'
  ],
  expand: [
    'kkkk..kkkk',
    'kwwk..kwwk',
    'kwk....kwk',
    'kk......kk',
    '..........',
    '..........',
    'kk......kk',
    'kwk....kwk',
    'kwwk..kwwk',
    'kkkk..kkkk'
  ],
  folder: [
    '.kkkk.....',
    'kyyyykkkk.',
    'kyyyyyyyyk',
    'kkkkkkkkkk',
    'kYYYYYYYYk',
    'kyyyyyyyyk',
    'kyyyyyyyyk',
    'kyyyyyyyok',
    'kkkkkkkkkk',
    '..........'
  ],
  briefcase: [
    '...kkkk...',
    '...k..k...',
    'kkkkkkkkkk',
    'knnnnnnnnk',
    'knnnnnnnnk',
    'kkkkyykkkk',
    'kNNkyykNNk',
    'kNNNNNNNNk',
    'kkkkkkkkkk',
    '..........'
  ],
  shield: [
    'kkkkkkkkkk',
    'kwBBBBBBdk',
    'kBBBBBBBdk',
    'kBBBBBBBdk',
    'kBBBBBBddk',
    '.kBBBBddk.',
    '.kBBBBddk.',
    '..kBBddk..',
    '...kddk...',
    '....kk....'
  ],
  siren: [
    '....kk....',
    '...krrk...',
    '..krRrrk..',
    '..krRrrk..',
    '.krRrrrrk.',
    '.krrrrrrk.',
    'kkkkkkkkkk',
    'ksssssssk.',
    'kkkkkkkkkk',
    '..........'
  ],
  clock: [
    '..kkkkkk..',
    '.kwwwwwwk.',
    'kwwwkwwwWk',
    'kwwwkwwwWk',
    'kwwwkkkwWk',
    'kwwwwwwwWk',
    'kwwwwwwwWk',
    '.kWwwwwWk.',
    '..kkkkkk..',
    '..........'
  ],
  star: [
    '....kk....',
    '...kyyk...',
    'kkkkyykkkk',
    'kYYyyyyyok',
    '.kyyyyyok.',
    '..kyyyok..',
    '.kyyokyyk.',
    '.kyok.kok.',
    'kkk....kkk',
    '..........'
  ]
};

const cache = new Map();

export function icon(name, size = 20) {
  const key = `${name}:${size}`;
  if (cache.has(key)) return cache.get(key);
  const rows = ICONS[name];
  if (!rows) return '';
  let rects = '';
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (PALETTE[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PALETTE[ch]}"/>`;
    });
  });
  const svg = `<svg class="px-icon" width="${size}" height="${size}" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  cache.set(key, svg);
  return svg;
}

// 정적 HTML의 <i data-icon="coin"></i> 자리에 아이콘을 채웁니다.
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const size = Number(el.dataset.iconSize) || 20;
    el.innerHTML = icon(el.dataset.icon, size);
  });
}
