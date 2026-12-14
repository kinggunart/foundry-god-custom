// 도트 타일 길드 맵: map.json(배경·정적 스프라이트·길찾기·자리)을 읽어 좌표 변환과 A* 길찾기를 제공한다.
// 좌표: 타일 (gx, gy) 실수. 화면(맵 px): x = ox + 32(gx − gy), y = oy + 16(gx + gy).
export const BASE = '/assets/guild/px/map_v3/'; // v3: 회사별 길드 방(gpt·claude·gemini) + 공용 로비 (v2는 /map_v2/, v1은 /map/)

export async function loadWorld() {
  const map = await fetch(BASE + 'map.json').then((r) => r.json());
  const W = { ...map };
  W.toScreen = (gx, gy, z = 0) => [map.ox + 32 * (gx - gy), map.oy + 16 * (gx + gy) - z];
  const blocked = (x, y) => x < 0 || y < 0 || x >= map.gw || y >= map.gh || map.nav.block[y][x] === '1';
  // 칸 사이 벽: e[y][x] = (x,y)↔(x+1,y), s[y][x] = (x,y)↔(x,y+1)
  const wallBetween = (x, y, nx, ny) => {
    if (nx === x + 1) return map.nav.e[y][x] === '1';
    if (nx === x - 1) return map.nav.e[y][nx] === '1';
    if (ny === y + 1) return map.nav.s[y][x] === '1';
    if (ny === y - 1) return map.nav.s[ny][x] === '1';
    return false;
  };
  W.walkable = (x, y) => !blocked(x, y);
  // v3: roomGrid(칸마다 rooms 번호, '.' = 바닥 없음)로 방을 정한다. 없으면 v2 사각형 규칙.
  W.roomOf = map.roomGrid
    ? (gx, gy) => {
      const x = Math.floor(gx), y = Math.floor(gy);
      if (x < 0 || y < 0 || x >= map.gw || y >= map.gh) return undefined;
      const ch = map.roomGrid[y]?.[x];
      if (!ch || ch === '.') return undefined;
      return map.rooms[parseInt(ch, 36)];
    }
    : (gx, gy) => map.rooms.find((r) => gx >= r.x0 && gx < r.x1 && gy >= r.y0 && gy < r.y1);
  // 방 안의 걸을 수 있는 바닥 칸 [x, y] 목록(빈자리 없을 때 서 있을 곳)
  const tileCache = new Map();
  W.roomTiles = (id) => {
    if (!tileCache.has(id)) {
      const out = [];
      for (let y = 0; y < map.gh; y++) for (let x = 0; x < map.gw; x++)
        if (!blocked(x, y) && W.roomOf(x + 0.5, y + 0.5)?.id === id) out.push([x, y]);
      tileCache.set(id, out);
    }
    return tileCache.get(id);
  };

  // A*: 출발·도착 칸은 막혀 있어도 된다(의자·탕 안). 대각선은 양옆이 모두 열려 있을 때만.
  W.findPath = (sx, sy, tx, ty) => {
    const key = (x, y) => y * map.gw + x;
    const ok = (x, y) => !blocked(x, y) || (x === tx && y === ty) || (x === sx && y === sy);
    const open = [[sx, sy]];
    const g = new Map([[key(sx, sy), 0]]);
    const from = new Map();
    const h = (x, y) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const f = new Map([[key(sx, sy), h(sx, sy)]]);
    const closed = new Set();
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f.get(key(...open[i])) < f.get(key(...open[bi]))) bi = i;
      const [x, y] = open.splice(bi, 1)[0];
      const k = key(x, y);
      if (x === tx && y === ty) {
        const path = [[x, y]];
        let c = k;
        while (from.has(c)) { c = from.get(c); path.unshift([c % map.gw, Math.floor(c / map.gw)]); }
        return path;
      }
      closed.add(k);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= map.gw || ny >= map.gh || !ok(nx, ny)) continue;
        const nk = key(nx, ny);
        if (closed.has(nk)) continue;
        if (dx && dy) {
          if (blocked(x + dx, y) || blocked(x, y + dy)) continue;
          if (wallBetween(x, y, x + dx, y) || wallBetween(x, y, x, y + dy) || wallBetween(x + dx, y, nx, ny) || wallBetween(x, y + dy, nx, ny)) continue;
        } else if (wallBetween(x, y, nx, ny)) continue;
        const ng = g.get(k) + (dx && dy ? 1.414 : 1);
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng); f.set(nk, ng + h(nx, ny)); from.set(nk, k);
          if (!open.some(([ox, oy]) => ox === nx && oy === ny)) open.push([nx, ny]);
        }
      }
    }
    return null;
  };

  // 자리: 의자·의자형(앉기), 서서 하는 자리
  const ACT = { bar: 'drink', table: 'chat', sofa: 'relax', bench: 'relax', soak: 'soak', throne: 'throne', browse: 'read', quest: 'board', map: 'plan', shower: 'wash', guard: 'guard', bartender: 'serve', mine: 'mine',
    eat: 'eat', gym: 'gym', nap: 'nap', game: 'game', garden: 'garden', tree_watch: 'tree', spar: 'spar' };
  const spot = (s, pose) => {
    const gx = s.tx + 0.5, gy = s.ty + 0.5;
    const kind = s.kind === 'work' ? 'desk' : s.kind === 'coop' ? 'coop' : 'leisure';
    // 대련 링 자리(spar_a/b)와 양호실 대기 자리는 아무나 쉬러 가지 않게 따로 둔다
    const reserved = s.kind === 'heal_wait' || (s.kind === 'spar' && /^spar_[ab]$/.test(s.spar || ''));
    return {
      id: s.kind === 'throne' ? 'throne' : s.id, kind: reserved ? 'reserved' : kind, tx: s.tx, ty: s.ty, gx, gy,
      pose, face: s.face, dir: s.dir, lift: s.lift || 0, after: s.after || null,
      room: s.room, act: kind === 'leisure' ? ACT[s.kind] : null,
      heal: !!s.heal, type: s.type || null, spar: s.spar || null, pond: s.pond || null, // 맵의 추가 표시(양호실·대련·연못)
      orb: kind === 'desk' ? W.toScreen(gx + 0.3, gy + 0.9, 26) : null
    };
  };
  W.spots = [
    ...map.seats.map((s) => spot(s, s.pose === 'soak' ? 'soak' : 'sit')),
    ...map.stands.map((s) => spot(s, 'stand'))
  ];
  W.staticIndex = new Map(map.statics.map((s, i) => [s.id, i]));
  return W;
}
