// 모험가 길드 본부 월드 데이터 — 좌표는 모두 /assets/guild/map.png (1344×756) 픽셀 기준.
// 캐릭터는 노드 사이 직선으로만 걷는다. 문(portal)은 아치 앞에서 사라졌다 다른 방 아치 앞에 나타난다.

export const MAP = { src: '/assets/guild/map.png', w: 1344, h: 756 };

export const ROOMS = {
  hall: '의뢰 홀',
  throne: '길드장실',
  tavern: '주점',
  bath: '온천',
  war: '작전실',
  gate: '입구 홀',
  library: '서고'
};

// 이름표 위치 (방 뒤쪽 벽 위)
export const ROOM_LABELS = [
  { room: 'throne', x: 470, y: 58 },
  { room: 'hall', x: 790, y: 112 },
  { room: 'tavern', x: 170, y: 232 },
  { room: 'bath', x: 330, y: 452 },
  { room: 'war', x: 760, y: 450 },
  { room: 'gate', x: 1090, y: 336 }
];

// ── 이동 노드 ───────────────────────────────────────────────────────────
// [id, x, y, room]
const NODE_LIST = [
  // 의뢰 홀
  ['h_stairs', 572, 300, 'hall'], ['h_n1', 655, 294, 'hall'], ['h_n2', 708, 318, 'hall'],
  ['h_n3', 786, 352, 'hall'], ['h_n4', 848, 296, 'hall'], ['h_n5', 905, 330, 'hall'],
  ['h_n6', 600, 402, 'hall'], ['h_n7', 790, 405, 'hall'], ['h_se', 850, 392, 'hall'],
  ['h_sw', 578, 440, 'hall'], ['h_w', 548, 350, 'hall'], ['h_board', 878, 300, 'hall'],
  ['h_mid', 640, 440, 'hall'], ['h_m1', 832, 278, 'hall'],
  // 길드장실
  ['th_stairs', 556, 254, 'throne'], ['th_front', 520, 232, 'throne'], ['th_left', 392, 232, 'throne'],
  ['th_mid', 455, 246, 'throne'],
  // 주점
  ['t_door', 392, 374, 'tavern'], ['t_a', 360, 372, 'tavern'], ['t_b', 300, 374, 'tavern'],
  ['t_c', 262, 404, 'tavern'], ['t_d', 186, 412, 'tavern'], ['t_e', 168, 448, 'tavern'],
  ['t_f', 390, 410, 'tavern'],
  // 온천
  ['b_door', 516, 548, 'bath'], ['b_c1', 470, 562, 'bath'], ['b_c2', 432, 598, 'bath'],
  ['b_c3', 372, 632, 'bath'], ['b_c4', 480, 600, 'bath'],
  // 작전실
  ['w_door', 702, 588, 'war'], ['w_c1', 720, 630, 'war'], ['w_c2', 800, 668, 'war'], ['w_c3', 900, 630, 'war'],
  // 입구 홀
  ['e_door', 912, 474, 'gate'], ['e_a', 962, 506, 'gate'], ['e_b', 1050, 522, 'gate'],
  ['e_c', 1128, 470, 'gate'], ['e_gate', 1148, 446, 'gate'], ['e_d', 1180, 532, 'gate'],
  ['e_e', 1004, 586, 'gate']
];

export const NODES = Object.fromEntries(NODE_LIST.map(([id, x, y, room]) => [id, { id, x, y, room }]));

// 걸어서 잇는 길
const WALK = [
  ['h_stairs', 'h_n1'], ['h_n1', 'h_n2'], ['h_n2', 'h_n3'], ['h_stairs', 'h_w'], ['h_w', 'h_n6'],
  ['h_w', 'h_sw'], ['h_n3', 'h_n4'], ['h_n4', 'h_board'], ['h_board', 'h_n5'], ['h_n4', 'h_n5'],
  ['h_n4', 'h_m1'], ['h_n3', 'h_n7'], ['h_n3', 'h_se'], ['h_n5', 'h_se'], ['h_n7', 'h_se'],
  ['h_n6', 'h_mid'], ['h_n6', 'h_sw'], ['h_mid', 'h_sw'],
  ['th_stairs', 'h_stairs'], ['th_stairs', 'th_front'], ['th_front', 'th_mid'], ['th_mid', 'th_left'],
  ['t_door', 't_a'], ['t_a', 't_b'], ['t_b', 't_c'], ['t_c', 't_d'], ['t_d', 't_e'], ['t_a', 't_f'],
  ['t_f', 't_c'], ['t_c', 't_e'],
  ['b_door', 'b_c1'], ['b_c1', 'b_c2'], ['b_c2', 'b_c3'], ['b_c1', 'b_c4'], ['b_c4', 'b_c2'],
  ['w_door', 'w_c1'], ['w_c1', 'w_c2'], ['w_c2', 'w_c3'],
  ['e_door', 'e_a'], ['e_a', 'e_b'], ['e_b', 'e_c'], ['e_c', 'e_gate'],
  ['e_b', 'e_d'], ['e_c', 'e_d'], ['e_a', 'e_e'], ['e_e', 'e_b']
];
// 문: 아치 앞에서 사라졌다가 반대편에 나타난다
const PORTALS = [
  ['t_door', 'h_sw'], ['b_door', 'h_sw'], ['w_door', 'h_mid'], ['e_door', 'h_se']
];

export const EDGES = {};
for (const id of Object.keys(NODES)) EDGES[id] = [];
for (const [a, b] of WALK) { EDGES[a].push({ to: b, portal: false }); EDGES[b].push({ to: a, portal: false }); }
for (const [a, b] of PORTALS) { EDGES[a].push({ to: b, portal: true }); EDGES[b].push({ to: a, portal: true }); }

// ── 자리(스팟) ──────────────────────────────────────────────────────────
// pose: stand | sit(다리 가림) | soak(탕 속) | throne
// orb: 작업 중일 때 빛나는 책상 위 수정구 위치
export const DESKS = [
  { id: 'D1', x: 703, y: 309, node: 'h_n2', orb: { x: 728, y: 245 } },
  { id: 'D2', x: 769, y: 352, node: 'h_n3', orb: { x: 794, y: 279 } },
  { id: 'D3', x: 835, y: 390, node: 'h_se', orb: { x: 860, y: 313 } },
  { id: 'D4', x: 585, y: 381, node: 'h_n6', orb: { x: 611, y: 303 } },
  { id: 'D5', x: 653, y: 417, node: 'h_mid', orb: { x: 676, y: 337 } },
  { id: 'D6', x: 716, y: 448, node: 'h_mid', orb: { x: 742, y: 375 } },
  { id: 'M1', x: 800, y: 266, node: 'h_m1', orb: null, label: '지도 책상' },
  { id: 'M2', x: 858, y: 288, node: 'h_n4', orb: null, label: '지도 책상' }
].map((d) => ({ ...d, room: 'hall', pose: 'stand', kind: 'desk' }));

// 서브에이전트 협업 테이블 (작전실 원탁)
export const COOP = [
  { id: 'W1', x: 748, y: 640, node: 'w_c1' },
  { id: 'W2', x: 858, y: 642, node: 'w_c3' },
  { id: 'W3', x: 732, y: 586, node: 'w_c1' },
  { id: 'W4', x: 880, y: 586, node: 'w_c3' }
].map((d) => ({ ...d, room: 'war', pose: 'stand', kind: 'coop' }));

// 휴식 자리
export const LEISURE = [
  // 주점 바 의자
  { id: 'bar1', x: 242, y: 378, node: 't_c', pose: 'sit', room: 'tavern', act: 'drink' },
  { id: 'bar2', x: 270, y: 370, node: 't_b', pose: 'sit', room: 'tavern', act: 'drink' },
  { id: 'bar3', x: 298, y: 358, node: 't_b', pose: 'sit', room: 'tavern', act: 'drink' },
  { id: 'bar4', x: 326, y: 346, node: 't_a', pose: 'sit', room: 'tavern', act: 'drink' },
  // 주점 테이블
  { id: 'tab1', x: 300, y: 402, node: 't_b', pose: 'sit', room: 'tavern', act: 'chat' },
  { id: 'tab2', x: 364, y: 402, node: 't_f', pose: 'sit', room: 'tavern', act: 'chat' },
  { id: 'tab3', x: 206, y: 442, node: 't_d', pose: 'sit', room: 'tavern', act: 'chat' },
  { id: 'tab4', x: 264, y: 458, node: 't_c', pose: 'sit', room: 'tavern', act: 'chat' },
  // 온천
  { id: 'soak1', x: 306, y: 590, node: 'b_c3', pose: 'soak', room: 'bath', act: 'soak' },
  { id: 'soak2', x: 350, y: 594, node: 'b_c3', pose: 'soak', room: 'bath', act: 'soak' },
  { id: 'soak3', x: 378, y: 572, node: 'b_c2', pose: 'soak', room: 'bath', act: 'soak' },
  { id: 'sofa1', x: 560, y: 586, node: 'b_c1', pose: 'sit', room: 'bath', act: 'relax' },
  { id: 'sofa2', x: 522, y: 632, node: 'b_c4', pose: 'sit', room: 'bath', act: 'relax' },
  { id: 'sofa3', x: 462, y: 646, node: 'b_c2', pose: 'sit', room: 'bath', act: 'relax' },
  // 서고·게시판
  { id: 'read2', x: 946, y: 334, node: 'h_n5', pose: 'stand', room: 'hall', act: 'read' },
  { id: 'board', x: 905, y: 305, node: 'h_board', pose: 'stand', room: 'hall', act: 'board' },
  // 작전실 구경
  { id: 'map1', x: 800, y: 660, node: 'w_c2', pose: 'stand', room: 'war', act: 'plan' },
  // 입구 홀
  { id: 'bench1', x: 1036, y: 566, node: 'e_e', pose: 'sit', room: 'gate', act: 'relax' },
  { id: 'bench2', x: 1062, y: 558, node: 'e_b', pose: 'sit', room: 'gate', act: 'relax' },
  { id: 'guard', x: 1104, y: 458, node: 'e_c', pose: 'stand', room: 'gate', act: 'guard' },
  // 길드장실 (레벨이 가장 높은 길드원 전용)
  { id: 'throne', x: 424, y: 200, node: 'th_left', pose: 'throne', room: 'throne', act: 'throne', reserved: 'top' },
  { id: 'crystal', x: 520, y: 228, node: 'th_front', pose: 'stand', room: 'throne', act: 'pray' }
].map((s) => ({ ...s, kind: 'leisure' }));

export const GATE_NODE = 'e_gate';

// 캐릭터 앞을 가리는 가구 (배경 이미지를 이 다각형 모양대로 캐릭터 위에 다시 그린다)
// base: 이 y보다 위(뒤)에 발이 있는 캐릭터만 가린다
export const OCCLUDERS = [
  { id: 'throneDesk', base: 238, poly: [[412, 200], [470, 178], [508, 196], [508, 222], [452, 246], [412, 226]] }
];

// 은은하게 빛나는 장식 (수정, 등불)
export const GLOWS = [
  { x: 352, y: 192, r: 22, c: '120,200,255' }, { x: 495, y: 122, r: 24, c: '120,200,255' },
  { x: 607, y: 172, r: 22, c: '120,200,255' }, { x: 536, y: 98, r: 10, c: '255,190,90' },
  { x: 604, y: 132, r: 10, c: '255,190,90' }, { x: 838, y: 178, r: 10, c: '255,190,90' },
  { x: 930, y: 222, r: 10, c: '255,190,90' }, { x: 345, y: 285, r: 10, c: '255,190,90' },
  { x: 418, y: 318, r: 10, c: '255,190,90' }, { x: 476, y: 462, r: 10, c: '255,190,90' },
  { x: 549, y: 500, r: 10, c: '255,190,90' }, { x: 877, y: 420, r: 10, c: '255,190,90' },
  { x: 951, y: 378, r: 10, c: '255,190,90' }, { x: 1098, y: 386, r: 10, c: '255,190,90' },
  { x: 1186, y: 430, r: 10, c: '255,190,90' }, { x: 804, y: 572, r: 30, c: '110,220,255' }
];

// 온천 김
export const STEAM = [{ x: 300, y: 560 }, { x: 345, y: 566 }, { x: 390, y: 552 }];

export function findPath(from, to) {
  if (from === to) return [from];
  const dist = { [from]: 0 };
  const prev = {};
  const open = new Set([from]);
  const done = new Set();
  while (open.size) {
    let cur = null;
    for (const id of open) if (cur === null || dist[id] < dist[cur]) cur = id;
    open.delete(cur);
    done.add(cur);
    if (cur === to) break;
    for (const e of EDGES[cur] || []) {
      if (done.has(e.to)) continue;
      const a = NODES[cur], b = NODES[e.to];
      const d = dist[cur] + (e.portal ? 40 : Math.hypot(a.x - b.x, a.y - b.y));
      if (dist[e.to] === undefined || d < dist[e.to]) { dist[e.to] = d; prev[e.to] = { id: cur, portal: e.portal }; open.add(e.to); }
    }
  }
  if (dist[to] === undefined) return null;
  const path = [];
  let n = to;
  while (n !== from) { path.unshift({ id: n, portal: prev[n].portal }); n = prev[n].id; }
  return path;
}

export function nearestNode(x, y) {
  let best = null, bd = Infinity;
  for (const n of Object.values(NODES)) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) { bd = d; best = n.id; }
  }
  return best;
}
