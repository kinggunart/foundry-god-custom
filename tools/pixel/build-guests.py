# 외부 손님 10종 스프라이트 (손도트 문자 격자 원본)
# - 길드원 v5(build-chars5.py)와 같은 틀: 36×36 프레임, 발 [18,29], 머리 0~14행·몸 15~24행, 눈 1칸, 같은 외곽선색
# - 머리: 사람·고양이 수인 2종(앞·뒤·앞3/4·뒤3/4 손도트) + 손님별 모자·수염·안경 부품
# - 몸: 왼쪽 절반(10칸) 손도트 → 거울 복사 + 바깥 그늘 (길드원과 같은 규칙)
# - 소품·즐기기 동작: 손님마다 손도트 격자 / 보라색 없음
# 사용: python build-guests.py OUT_DIR [--preview DIR] [--member PNG]
import sys, os, json
from PIL import Image, ImageColor

BASE_PAL = {
 'o': '#120d14', 'v': '#1b1626', 'p': '#f3a7a0', 'n': '#7a3b3b',
 'J': '#fde2c8', 'j': '#efc19c', 'l': '#c98d6a',
 'i': '#a8733f', 'H': '#7a4a2a', 'K': '#55301d', 'w': '#3a1f14',
 'A': '#9fe08a', 'B': '#5fae4a', 'b': '#3d7d36', 'D': '#245225',
 'E': '#fbe39a', 'F': '#e8b84a', 'f': '#b07a24', 'g': '#6e4a1c',
 'T': '#5a6a8a', 't': '#3c4864',
 'Q': '#6b4330', 'q': '#4a2c22',
 'M': '#d3dbe6', 'm': '#8f9aab', 'k': '#58617a', 'W': '#ffffff',
 'Y': '#f6c650', 'y': '#b07a24',
 'O': '#a0673a', 'U': '#6e4424',
 '5': '#f4f1e8', '6': '#c9c3b5', '=': '#a39d8f',
 'X': '#d6453c', 'x': '#9c2b2f',
 'G': '#33909b', 'Z': '#226670',
 'C': '#a7adb5', 'c': '#727a86', 'd': '#4c5260', 'S': '#f3ead8', 's': '#d4c6ad',
 'L': '#7cf2ff', '4': '#ffe08a', 'P': '#e6fbff', '3': '#ff8a3d', '%': '#3fae5a',
}
ALWAYS = {'i': 'H', 'A': 'B', 'E': 'F', 'W': 'M'}
OUTER = {'J': 'j', 'j': 'l', 'H': 'K', 'K': 'w', 'B': 'b', 'b': 'D', 'F': 'f', 'f': 'g', 'T': 't',
         'M': 'm', 'm': 'k', 'Y': 'y', 'O': 'U', '5': '6', '6': '=', 'X': 'x', 'Q': 'q', 'C': 'c', 'S': 's', 'G': 'Z'}

FW, FH, OX, OY = 36, 36, 8, 5
FOOT = [OX + 10, 24 + OY]
LEGS = [(5 + OX, 9 + OX), (11 + OX, 15 + OX)]
LEG_ROW = 23 + OY

# ───────── 머리 ─────────
HEADS = {
 'human': {
  'front': [
   "..........", "..........", "..........", "......oooo", "....ooiiiH",
   "...oiiHHHH", "..oiHHHHHH", "..oHHHHHHH", "..oHHKJJJJ", "..oHKJJJJJ",
   ".ojoJJvJJJ", ".ojoJJJJJJ", "..ooJJJJJl", "...ojJJJJJ", "....oooooo"],
  'back': [
   "..........", "..........", "..........", "......oooo", "....ooiiiH",
   "...oiiHHHH", "..oiHHHHHH", "..oHHHHHHH", "..oHHHHHHH", "..oHHHHHHH",
   ".ojoHHHHHH", ".ojoKHHHHH", "..ooKKHKHH", "...oKKKKKK", "....oojjjj"],
  'fr': [
   "....................", "....................", "....................",
   "......oooooooo......", "....ooiiiiHHHHoo....", "...oiiiHHHHHHHHKo...",
   "..oiHHHHHHHHHHHHKo..", "..oHHHHHHHHHHHHHKo..", "..oHHHHKJJJJJJJKKo..",
   "..oHHHKJJJJJJJJJjo..", "..oHHJJJvJJJJJvJjo..", "..oHjJJJJJJJJJJJjo..",
   "..oHjJJJJJJllJJjo...", "...ojJJJJJJJJJjo....", "....oooooooooooo...."],
  'br': [
   "....................", "....................", "....................",
   "......oooooooo......", "....ooiiiHHHHHoo....", "...oiiHHHHHHHHHKo...",
   "..oiHHHHHHHHHHHKKo..", "..oHHHHHHHHHHHHHKo..", "..oHHHHHHHHHHHHKKo..",
   "..oHHHHHHHHHHHHKJo..", "..oHHHHHHHHHHHKJJo..", "..oHHHHHHHHHHHKJjo..",
   "..oKHHHHHHHHHHKjo...", "...oKKHHHHHHHKjo....", "....ooKKKKKKKoo....."],
  'blink': {'v': 'j'},
 },
 'cat': {
  'front': [
   "..........", "..o.......", "..oo......", "..oCo.....", "..oCpooooo",
   ".oCCpCCCCC", ".oCCCCCCdC", ".oCCCCCdCd", ".oCCCCCCCC", ".oCCCCCCCC",
   ".oSSCCvCCC", ".oSSSSSSSn", "ooSSSSSSSS", ".osSSSSSSS", "...oooosss"],
  'back': [
   "..........", "..o.......", "..oo......", "..oCo.....", "..oCCooooo",
   ".oCCCCCCCC", ".oCCCCCCdC", ".oCCCCCdCd", ".oCCCCCCCC", ".oCCCCCCdC",
   ".oCCCCCdCd", ".oCCCCCCCC", "ooCCCCCCCC", ".ocCCCCCCC", "...oooocCC"],
  'fr': [
   "....................", "..o..............o..", "..oo............oo..",
   "..oCo..........oco..", "..oCpoooooooooopco..", ".oCCCCCCCCCCCCCCcco.",
   ".oCCCCCCdCCdCCCCcco.", ".oCCCCCCCdCCdCCCcco.", ".oCCCCCCCCCCCCCCcco.",
   ".oCCCCCCCCCCCCCCcso.", ".oCCSSCCvCCCCCvCsso.", ".oCSSSSSSSSnnSSSsso.",
   "oCSSSSSSSSSSSSSSsso.", ".osSSSSSSSSSSSSsso..", "...oooosssssssooo..."],
  'br': [
   "....................", "..o..............o..", "..oo............oo..",
   "..oCo..........oco..", "..oCCoooooooooocco..", ".oCCCCCCCCCCCCCCcco.",
   ".oCCCCCdCCdCCCCCcco.", ".oCCCCCCdCCdCCCCcco.", ".oCCCCCCCCCCCCCCcco.",
   ".oCCCCCCCCCCCCCCcSo.", ".oCCCCCCCCCCCCCcSSo.", ".ocCCCCCCCCCCCCcSso.",
   "oCcCCCCCCCCCCCcSsso.", ".occCCCCCCCCCcSso...", "...ooooccccccooo...."],
  'blink': {'v': 'c'},
 },
}

# ───────── 공용 그림 조각 ─────────
GLASSES_F = [".....kkk..", ".....k.kkk", ".....kkk.."]
GLASSES_FR = [(9, 7, "kkk"), (9, 13, "kkk"), (10, 7, "k.kkkkk.k"), (11, 7, "kkk"), (11, 13, "kkk")]
NOTE = [".YY", ".Y.", ".Y.", "YY.", "YY."]
STAR_S = [".P.", "PWP", ".P."]
STAR_Y = [".4.", "4W4", ".4."]
STAR_L = ["..P..", "..P..", "PPWPP", "..P..", "..P.."]
BANG = ["Y", "Y", "Y", ".", "Y"]
CUP = ["UUU", "WWW", "WWW"]


def mirror_rows(L, body):
    out = []
    for l in L:
        if len(l) == 20:
            out.append(list(l)); continue
        assert len(l) == 10, l
        right = []
        for i, c in enumerate(reversed(l)):
            x = 10 + i
            c = ALWAYS.get(c, c)
            if x >= 15 or (body and x >= 13):
                c = OUTER.get(c, c)
            right.append(c)
        out.append(list(l) + right)
    return out


def blank():
    return [['.'] * FW for _ in range(FH)]


def put(G, x, y, c):
    X, Y = x + OX, y + OY
    if 0 <= X < FW and 0 <= Y < FH:
        G[Y][X] = c


def get(G, x, y):
    X, Y = x + OX, y + OY
    if 0 <= X < FW and 0 <= Y < FH: return G[Y][X]
    return '.'


def stamp_rows(G, rows, y0, dx=0):
    for yy, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == '.': continue
            put(G, x + dx, y0 + yy, '.' if c == '_' else c)


def stamp_items(G, items, flip=False, dy=0):
    for (y, x0, s) in items:
        for i, c in enumerate(s):
            if c == '.': continue
            x = x0 + i
            if flip: x = 19 - x
            put(G, x, y + dy, '.' if c == '_' else c)


def outlined(rows):
    h, w = len(rows), max(len(r) for r in rows)
    g = [['.'] * (w + 2) for _ in range(h + 2)]
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.': g[y + 1][x + 1] = c
    out = [row[:] for row in g]
    for y in range(h + 2):
        for x in range(w + 2):
            if g[y][x] != '.': continue
            for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < h + 2 and 0 <= xx < w + 2 and g[yy][xx] not in '.o':
                    out[y][x] = 'o'
    return [''.join(r) for r in out]


def spr(G, x, y, rows, outline=False):
    if outline: rows = outlined(rows); x -= 1; y -= 1
    for j, r in enumerate(rows):
        for i, c in enumerate(r):
            if c == '.': continue
            put(G, x + i, y + j, '.' if c == '_' else c)


def pix(G, pts, c):
    for (x, y) in pts: put(G, x, y, c)


def hand(G, g, x, y, right=False, top=True):
    c1, c2, c3 = g['hand']
    inner = [[c2, c3], [c3, c3]] if right else [[c1, c2], [c2, c2]]
    ring = [(x - 1, y), (x - 1, y + 1), (x + 2, y), (x + 2, y + 1), (x, y + 2), (x + 1, y + 2)]
    if top: ring += [(x, y - 1), (x + 1, y - 1)]
    for p in ring: put(G, p[0], p[1], 'o')
    for j in range(2):
        for i in range(2): put(G, x + i, y + j, inner[j][i])


def grip(G, g, dy=0, x=3):
    c1, c2, _ = g['hand']
    for (px, py, c) in [(x - 1, 18, 'o'), (x - 1, 19, 'o'), (x + 2, 18, 'o'), (x + 2, 19, 'o'), (x, 18, c1), (x + 1, 18, c2), (x, 19, c2), (x + 1, 19, c2)]:
        put(G, px, py + dy, c)


def remove_hand(G, side, dy=0):
    xs = range(0, 5) if side == 'L' else range(15, 20)
    for x in xs:
        above = get(G, x, 17 + dy)
        put(G, x, 18 + dy, 'o' if above not in '.o' else '.')
        put(G, x, 19 + dy, '.')
        if get(G, x, 21 + dy) == '.' and get(G, x, 20 + dy) == 'o': put(G, x, 20 + dy, '.')
    cx = 5 if side == 'L' else 14
    for y in (18, 19):
        if get(G, cx, y + dy) == '.': put(G, cx, y + dy, 'o')


def shift(G, dy, dx=0):
    N = blank()
    for y in range(FH):
        sy = y - dy
        if 0 <= sy < FH:
            for x in range(FW):
                sx = x - dx
                if 0 <= sx < FW: N[y][x] = G[sy][sx]
    return N


def walk(G, fwd):
    inner = {i: [G[LEG_ROW][x] for x in range(a, b)] for i, (a, b) in enumerate(LEGS)}
    outl = {i: [G[LEG_ROW + 1][x] for x in range(a, b)] for i, (a, b) in enumerate(LEGS)}
    N = shift(G, -1)
    a, b = LEGS[fwd]
    for k, x in enumerate(range(a, b)):
        N[LEG_ROW][x] = inner[fwd][k]
        N[LEG_ROW + 1][x] = outl[fwd][k]
    return N


def sit(G):
    N = shift(G, 1)
    for (a, b) in LEGS:
        for x in range(a, b):
            if G[LEG_ROW + 1][x] == 'o': N[LEG_ROW + 1][x] = 'o'
            N[LEG_ROW + 2][x] = '.'
    return N


def tq_shift_row(G, y, a, b, d):
    src = {x: get(G, x, y) for x in range(a, b + 1)}
    for x in range(a, b + 1):
        put(G, x + d, y, src[x])


def tq_outline(G, y0, y1):
    add = []
    for y in range(y0, y1 + 1):
        for x in range(-6, 26):
            if get(G, x, y) != '.': continue
            for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if get(G, x + dx, y + dy) not in '.o':
                    add.append((x, y)); break
    for (x, y) in add: put(G, x, y, 'o')


def apply_over(G, lst, y0, flip=False):
    """('m', y, 반쪽행들[, dx]) 거울 복사 / ('a', y, x, 행들) 그대로. '.' 건너뜀, '_' 지움"""
    for it in lst:
        if it[0] == 'm':
            dx = it[3] if len(it) > 3 else 0
            stamp_rows(G, mirror_rows(it[2], False), y0 + it[1], dx=dx)
        else:
            _, y, x, rows = it
            for j, r in enumerate(rows):
                for i, c in enumerate(r):
                    if c == '.': continue
                    xx = x + i
                    if flip: xx = 19 - xx
                    put(G, xx, y0 + y + j, '.' if c == '_' else c)


# ───────── 소품 ─────────
def staff_like(sx, top, bottom, head):
    s = [(top + i, sx - (len(r) // 2), r) for i, r in enumerate(head)]
    s += [(y, sx - 1, "oOo") for y in range(top + len(head), bottom)]
    s += [(bottom, sx - 1, "ooo")]
    return s

NET_HEAD = ["ooooo", "oWWWWWo", "oWMmMWo", "oWmMmWo", ".oWWWo.", "oOo"]
def net(sx, top, bottom):
    rows = [".ooooo.", "oWWWWWo", "oWMmMWo", "oWmMmWo", ".oWWWo.", "..oOo.."]
    s = [(top + i, sx - 3, r) for i, r in enumerate(rows)]
    s += [(y, sx - 1, "oOo") for y in range(top + len(rows), bottom)]
    s += [(bottom, sx - 1, "ooo")]
    return s

def cane(sx, top, bottom):
    return [(top, sx - 1, "ooo"), (top + 1, sx - 1, "oYo")] + [(y, sx - 1, "oOo") for y in range(top + 2, bottom)] + [(bottom, sx - 1, "ooo")]

LUTE_SIDE = [(14, 3, "ooo"), (15, 3, "oUo"), (16, 3, "oUo"), (17, 3, "oUo"),
             (21, 0, ".oooo."), (22, -1, "oOOOOOo"), (23, -1, "oOOoOUo"), (24, -1, "oOOOOUo"), (25, 0, "oUUUo"), (26, 1, "ooo")]
LUTE_BACK = [(10, 13, "ooo"), (11, 12, "oUUo"), (12, 11, "oUUo"), (13, 10, "oUUo"), (14, 7, "ooooUUo"),
             (15, 6, "oOOOOOo"), (16, 5, "oOOOOOOo"), (17, 5, "oOOOOOUo"), (18, 5, "oUOOOUUo"), (19, 6, "oUUUUo"), (20, 7, "oooo")]

def bag(hx, hy):          # 배달 음식 봉투
    return [(hy + 2, hx - 1, "o..o"), (hy + 3, hx - 4, "oooooooo"), (hy + 4, hx - 4, "o555556o"), (hy + 5, hx - 4, "o5X5X56o"),
            (hy + 6, hx - 4, "o555556o"), (hy + 7, hx - 4, "oooooooo")]

def notebook_side(hx, hy, cov='G', dark='Z'):
    x = hx - 4
    return [(hy, x, "oooooo"), (hy + 1, x, "o5" + dark + cov * 2 + "o"), (hy + 2, x, "o5" + dark + "Y" + cov + "o"),
            (hy + 3, x, "o5" + dark + cov * 2 + "o"), (hy + 4, x, "oooooo")]

def hammer_down(hx, hy):
    return [(hy + 2, hx - 1, "oOo"), (hy + 3, hx - 1, "oOo"), (hy + 4, hx - 2, "oMMmo"), (hy + 5, hx - 2, "oMmmo"), (hy + 6, hx - 2, "ooooo")]
def hammer_up(hx, hy):
    return [(hy - 1, hx - 1, "oOo"), (hy - 2, hx - 1, "oOo"), (hy - 3, hx - 2, "ooooo"), (hy - 4, hx - 2, "oMMMo"), (hy - 5, hx - 2, "oMmmo"), (hy - 6, hx - 2, "ooooo")]

def pouch(hx, hy):
    return [(hy + 2, hx - 1, "oYo"), (hy + 3, hx - 2, "oFFFo"), (hy + 4, hx - 2, "oFYFo"), (hy + 5, hx - 2, "offfo"), (hy + 6, hx - 1, "ooo")]

def briefcase(hx, hy):
    return [(hy + 2, hx - 1, "o..o"), (hy + 3, hx - 4, "ooooooo"), (hy + 4, hx - 4, "oOOOOUo"), (hy + 5, hx - 4, "oOOYOUo"),
            (hy + 6, hx - 4, "oUUUUUo"), (hy + 7, hx - 4, "ooooooo")]

def wsword_down(hx, hy):  # 목검
    return [(hy + 2, hx - 2, "ooUoo"), (hy + 3, hx - 2, "oUUUo"), (hy + 4, hx - 1, "oOo"), (hy + 5, hx - 1, "oOo"), (hy + 6, hx - 1, "oOo"), (hy + 7, hx, "o")]
def wsword_up(hx, hy):
    return [(hy - 1, hx - 2, "ooUoo"), (hy - 2, hx - 2, "oUUUo"), (hy - 3, hx - 1, "oOo"), (hy - 4, hx - 1, "oOo"), (hy - 5, hx - 1, "oOo"), (hy - 6, hx - 1, "oOo"), (hy - 7, hx, "o")]
def wsword_left(hx, hy):
    return [(hy - 2, hx - 2, "o"), (hy - 1, hx - 8, "oooooUo"), (hy, hx - 9, "oOOOOOUUo"), (hy + 1, hx - 8, "oooooUo"), (hy + 2, hx - 2, "o")]


# ───────── 손님 정의 ─────────
GUESTS = []

def guest(**kw):
    kw.setdefault('head', 'human'); kw.setdefault('dy', 0); kw.setdefault('over', {})
    kw.setdefault('behind', {}); kw.setdefault('items', []); kw.setdefault('back_items', None)
    kw.setdefault('hand', ('J', 'j', 'l')); kw.setdefault('grip', False); kw.setdefault('lhand', None)
    GUESTS.append(kw)
    return kw

# 1 떠돌이 음유시인: 깃털 모자 + 류트
guest(key='bard', pal={'J': '#fbe0c6', 'j': '#eab996', 'l': '#c08462', 'i': '#c98a52', 'H': '#9a5f34', 'K': '#6c3e22', 'w': '#45261a',
                       'A': '#7fd6c4', 'B': '#2f9c8f', 'b': '#20706a', 'D': '#164c4a', 'T': '#8a5a3a', 't': '#603c27'},
  body={'front': ["...oBBBoB5", "..oABBBoBO", "..obbboBB5", "..oJjoBBBO", "..ojjobBBB",
                  "...oooUUUY", ".....oBBBb", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...oooUUUU", ".....oBBBb", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 2, ["......oooo", "....ooABBB", "...oABBBBB", "..oABBBBBB", ".obbbbbbbb", "..oooooooo"]),
                  ('a', -1, 14, ["...oo", "..oXXo", ".oXXxo", "oXxxo.", "oxo..."])],
        'back': [('m', 2, ["......oooo", "....ooABBB", "...oABBBBB", "..oABBBBBB", ".obbbbbbbb", "..oooooooo"]),
                 ('a', -1, 1, ["oo...", "oXXo..", "oxXXo.", ".oxxXo", "...oxo"])],
        'br': [('m', 2, ["......oooo", "....ooABBB", "...oABBBBB", "..oABBBBBB", ".obbbbbbbb", "..oooooooo"]),
               ('a', -1, 1, ["oo...", "oXXo..", "oxXXo.", ".oxxXo", "...oxo"])]},
  items=LUTE_SIDE, grip=True, back_items=LUTE_BACK, feet=(('Q', 'q'), ('T', 't')))

# 2 동네 꼬마 탐험가: 작은 키, 거꾸로 쓴 모자 + 잠자리채
guest(key='kid', dy=2, pal={'J': '#f6cfa4', 'j': '#e2a97a', 'l': '#b97c55', 'i': '#3b2a22', 'H': '#2a1d18', 'K': '#1d1411', 'w': '#140d0b',
                            'E': '#fff1a8', 'F': '#f2c838', 'f': '#c3901e', 'g': '#7d5a16', 'T': '#3f72d6', 't': '#2a4c9e',
                            'Q': '#e0523f', 'q': '#a3322a'},
  body={'front': ["...oFFFoFF", "..oEEEoEEE", "..offfoFFF", "..oJjoEEEE", "..ojjoFFFF",
                  "...oooTTTT", ".....oTTTt", ".....oJJJj", ".....oQQo.", ".....oooo."],
        'back': ["...oFFFFFF", "..oEEEEEEE", "..offfoFFF", "..oJjoEEEE", "..ojjoFFFF",
                 "...oooTTTT", ".....oTTTt", ".....oJJJj", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 3, [".....ooooo", "....oXXXXX", "...oXXWXXX", "..oXXXXXXX", "..oxxxxxxx", "..oooooooo"]),
                  ('a', 12, 4, ["p"]), ('a', 12, 15, ["p"])],
        'back': [('m', 3, [".....ooooo", "....oXXXXX", "...oXXWXXX", "..oXXXXXXX", "..oxxxxxxx", "..oooooooo"]),
                 ('a', 8, 5, ["oooooooooo", "oxxxxxxxxo", ".oooooooo."])],
        'fr': [('m', 3, [".....ooooo", "....oXXXXX", "...oXXWXXX", "..oXXXXXXX", "..oxxxxxxx", "..oooooooo"]),
               ('a', 8, 0, ["ooo", "xxo", "oo."])]},
  items=net(-1, -1, 22), lhand=(-1, 17), feet=(('Q', 'q'), ('J', 'j')))

# 3 은퇴한 노기사 할아버지: 흰 머리·콧수염 + 지팡이 + 낡은 초록 겉옷
guest(key='oldknight', pal={'J': '#f7d6c4', 'j': '#e0b19a', 'l': '#b9826c', 'i': '#ffffff', 'H': '#dfe5ec', 'K': '#aab4c2', 'w': '#77818f',
                            'A': '#7fbf6c', 'B': '#3f7a3a', 'b': '#2b5a2a', 'D': '#1b3c1c', 'T': '#6f7886', 't': '#4c5462'},
  body={'front': ["...oMMMoBB", "..oMWMMoBY", "..ommmoBBy", "..oJjoBBBB", "..ojjobBBB",
                  "...oooUUUY", ".....oBBBb", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oMMMoBB", "..oMWMMoBB", "..ommmoBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...oooUUUU", ".....oBBBb", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('a', 9, 4, ["WMM"]), ('a', 9, 13, ["MMW"]), ('a', 12, 5, ["oMMMMMMMMo"]), ('a', 13, 4, ["oMMm....mMMo"]), ('a', 14, 4, ["oo......oo"])],
        'fr': [('a', 9, 7, ["WMM"]), ('a', 9, 13, ["MMW"]), ('a', 12, 8, ["oMMMMMMMo"]), ('a', 13, 7, ["oMMm...mMMo"]), ('a', 14, 7, ["oo.....oo"])],
        'back': [], 'br': []},
  items=cane(-1, 16, 24), lhand=(-1, 18), feet=(('Q', 'q'), ('T', 't')))

# 4 배달 라이더: 헬멧 + 등에 보온 상자 + 음식 봉투
BOX_F = [('a', 8, -1, ["oooooooooooooooooooooo", "oGGGGGGGGGGGGGGGGGGGGo", "oGGGGGGGGGGGGGGGGGGGZo", "oGGGGGGGGGGGGGGGGGGGZo",
                       "oGGGGGGGGGGGGGGGGGGGZo", "oGGGGGGGGGGGGGGGGGGGZo", "oZZZZZZZZZZZZZZZZZZZZo", "oooooooooooooooooooooo"])]
guest(key='rider', pal={'J': '#e9b98f', 'j': '#d29a6f', 'l': '#a8714d', 'i': '#3a2a24', 'H': '#2a1e1a', 'K': '#1d1512', 'w': '#140e0c',
                        'A': '#a8f0d8', 'B': '#4cc9a4', 'b': '#2f9478', 'D': '#1f6553', 'G': '#56d1ad', 'Z': '#2f9478',
                        'T': '#3c4864', 't': '#2a3248', 'Q': '#2a2a33', 'q': '#17171d'},
  body={'front': ["...oBBBoBM", "..oABBBoBM", "..obbboBBk", "..oJjoBBBB", "..ojjobBBB",
                  "...oookkkY", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...oookkkk", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  behind={'front': BOX_F, 'fr': BOX_F,
          'back': [('a', 7, 1, ["oooooooooooooooooo", "oGGGGGGGGGGGGGGGGo", "oGGGGGGGGGGGGGGGZo", "oGGGGGGGGGGGGGGGZo",
                                "oGGGGGGGGGGGGGGGZo", "oGGGGGGGGGGGGGGGZo", "oGGGGGGoooGGGGGGZo", "oGGGGGo5Y5oGGGGGZo",
                                "oGGGGGo555oGGGGGZo", "oGGGGGGoooGGGGGGZo", "oGGGGGGGGGGGGGGGZo", "oGGGGGGGGGGGGGGGZo",
                                "oZZZZZZZZZZZZZZZZo", "oooooooooooooooooo"])]},
  over={'front': [('m', 2, ["......oooo", "....ooXXXX", "...oXWXXXX", "..oXXXXXXW", "..oXXXXXXX", "..oxxxxxxx", ".okkkkkkkk", ".ooooooooo"]),
                  ('m', 10, [".oxo......", ".oxo......", "..oo......"])],
        'back': [('m', 2, ["......oooo", "....ooXXXX", "...oXWXXXX", "..oXXXXXXW", "..oXXXXXXX", "..oXXXXXXX", ".oxxxxxxxx", ".ooooooooo"]),
                 ('m', 10, [".oxo......", ".oxo......", "..oo......"])],
        'fr': [('m', 2, ["......oooo", "....ooXXXX", "...oXWXXXX", "..oXXXXXXW", "..oXXXXXXX", "..oxxxxxxx", ".okkkkkkkk", ".ooooooooo"], 1),
               ('a', 10, 1, ["oxxo", "oxxo", ".oo."])],
        'br': [('m', 2, ["......oooo", "....ooXXXX", "...oXWXXXX", "..oXXXXXXW", "..oXXXXXXX", "..oXXXXXXX", ".oxxxxxxxx", ".ooooooooo"], -1)]},
  items=bag(3, 18), grip=True, feet=(('Q', 'q'), ('T', 't')))

# 5 여행 작가: 베레모 + 동그란 안경 + 트렌치코트 + 수첩, 뒤로 묶은 머리
guest(key='writer', pal={'J': '#fde4cc', 'j': '#efc3a0', 'l': '#c98f6c', 'i': '#6a4a36', 'H': '#4a3022', 'K': '#341f16', 'w': '#22130d',
                         'A': '#f0d6a0', 'B': '#d1ad6c', 'b': '#a5814a', 'D': '#6f5430', 'T': '#4f4a44', 't': '#36322e',
                         'G': '#c94a3c', 'Z': '#8e2f27'},
  body={'front': ["...oBBBoGb", "..oABBBoGG", "..obbboBGZ", "..oJjoBBbB", "..ojjoBBbB",
                  "...ooobUbY", ".....oBBbB", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjoBBBB",
                 "...ooobUUU", ".....oBBbB", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 1, [".........o", "......oooo", "....ooXXXX", "..ooXXXXXX", ".oxxXXXXXX", "..ooxxxxxx", "....oooooo"]),
                  ('m', 9, GLASSES_F)],
        'back': [('m', 1, [".........o", "......oooo", "....ooXXXX", "..ooXXXXXX", ".oxxXXXXXX", "..ooxxxxxx", "....oooooo"]),
                 ('a', 13, 8, ["oHHo", "oHKo", "oKKo", ".oo."])],
        'fr': [('m', 1, [".........o", "......oooo", "....ooXXXX", "..ooXXXXXX", ".oxxXXXXXX", "..ooxxxxxx", "....oooooo"], 1)] + [('a',) + (y, x, [s]) for (y, x, s) in GLASSES_FR],
        'br': [('m', 1, [".........o", "......oooo", "....ooXXXX", "..ooXXXXXX", ".oxxXXXXXX", "..ooxxxxxx", "....oooooo"], -1),
               ('a', 13, 4, ["oHHo", "oHKo", "oKKo", ".oo."])]},
  items=notebook_side(3, 18, cov='X', dark='x'), grip=True, feet=(('Q', 'q'), ('T', 't')))

# 6 수습 마법사 학생: 접힌 뾰족 모자(호박색) + 남색 교복 로브 + 큰 책
STU_HAT = ["........oo", ".......oFF", "......oFFF", ".....oFFFF", "....oYYYYY", ".oofffffff", "..oooooooo"]
guest(key='student', pal={'J': '#fde2c8', 'j': '#efc19c', 'l': '#c98d6a', 'i': '#e0b070', 'H': '#b8823e', 'K': '#8a5c28', 'w': '#5c3b18',
                          'A': '#6f8fd8', 'B': '#344f9a', 'b': '#24386f', 'D': '#18254b', 'E': '#f7c98a', 'F': '#e08a3a', 'f': '#a85f24', 'g': '#6e3d17',
                          'T': '#24386f', 't': '#18254b'},
  body={'front': ["...oBBBo5Y", "..oABBBo5Y", "..obbboBBy", "..oJjoBBBB", "..ojjobBBB",
                  "...oooBBBB", "....oBBBBb", "...oBBBBBb", "...oooQQoo", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...oooBBBB", "....oBBBBb", "...oBBBBBb", "...oooQQoo", ".....oooo."]},
  over={'front': [('m', 1, STU_HAT), ('a', 0, 9, ["__"]), ('a', -1, 10, ["oooo"]), ('a', 0, 10, ["oFFFFo"]), ('a', 1, 13, ["oo"])],
        'back': [('m', 1, STU_HAT), ('a', 0, 9, ["__"]), ('a', -1, 6, ["oooo"]), ('a', 0, 4, ["oFFFFo"]), ('a', 1, 5, ["oo"])]},
  items=notebook_side(3, 18, cov='G', dark='Z'), grip=True, feet=(('Q', 'q'), ('B', 'b')))

# 7 드워프 대장장이: 작고 단단한 몸, 뿔 투구, 큰 붉은 수염, 가죽 앞치마, 망치
DW_HELM = ["......oooo", "....oomMMM", "...omMWMMM", "..omMMMMMM", "..okkkkkkk", "..oooooooo"]
DW_BEARD = ["..oHJJJiiH", "..oHHHHHHH", "..oHHHKHHH", "..oKHHHHKH", "...oKHHHHH", "....oKHKHH", ".....oKKHK", "......oKKK", ".......ooo"]
DW_HORN = [('a', 1, -1, ["o", "o5", "o5o", ".o5o", "..o"]), ('a', 1, 20, ["o"]), ('a', 2, 19, ["5o"]), ('a', 3, 18, ["o5o"]), ('a', 4, 17, ["o5o"]), ('a', 5, 18, ["o"])]
guest(key='dwarf', dy=2, pal={'J': '#f4bf9c', 'j': '#de9a78', 'l': '#b06e52', 'i': '#f0a050', 'H': '#d0682a', 'K': '#9a461e', 'w': '#6a2c14',
                              'X': '#c8453a', 'x': '#8e2c27', 'O': '#9a6438', 'U': '#6a4022', 'T': '#5a4a3a', 't': '#3e3228'},
  body={'front': ["..oXXXXoOO", ".oXXXXXoOO", ".oxxxxxoOO", "..oJjoOOOO", "..ojjoOOOO",
                  "...oooUUUY", ".....oOOOU", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["..oXXXXXXX", ".oXXXXXXXX", ".oxxxxxoXX", "..oJjoXXXX", "..ojjoXXXX",
                 "...oooUUUU", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 2, DW_HELM), ('m', 11, DW_BEARD)] + DW_HORN,
        'back': [('m', 2, DW_HELM), ('a', 12, 4, ["oHHHHHHHHHHo"])] + DW_HORN,
        'fr': [('m', 2, DW_HELM), ('m', 11, DW_BEARD, 1)] + DW_HORN,
        'br': [('m', 2, DW_HELM)] + DW_HORN},
  items=hammer_down(3, 18), grip=True, feet=(('Q', 'q'), ('T', 't')))

# 8 행상 고양이 수인: 회색 줄무늬 고양이, 큰 봇짐, 겨자색 조끼, 청록 스카프, 돈주머니
PACK_F = [('a', 6, -2, ["oooooooooooooooooooooooo", "oOOOOOOOOOOOOOOOOOOOOOUo", "oOOOOOOOOOOOOOOOOOOOOOUo", "oOOOOOOOOOOOOOOOOOOOOOUo",
                        "oUOOOOOOOOOOOOOOOOOOOOUo", "oUOOOOOOOOOOOOOOOOOOOOUo", "oUUOOOOOOOOOOOOOOOOOOUUo", "oooooooooooooooooooooooo"]),
          ('a', 3, 6, ["oooooooo", "oXXXXXXo", "oooooooo"])]
guest(key='catmerchant', head='cat', hand=('S', 's', 'c'),
  pal={'A': '#fbe39a', 'B': '#e8b84a', 'T': '#7a5a3e', 't': '#55402c', 'G': '#33a89b', 'Z': '#22766e'},
  body={'front': ["...oEFFoGG", "..oEFFFoGZ", "..offfoFGF", "..oSsoFFFF", "..ossofFFF",
                  "...oooUUUY", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oEFFFFF", "..oEFFFFFF", "..offfoFFF", "..oSsoFFFF", "..ossofFFF",
                 "...oooUUUU", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  behind={'front': PACK_F, 'fr': PACK_F,
          'back': [('a', 3, 6, ["oooooooo", "oXXXXXXo", "oooooooo"]),
                   ('a', 6, 0, ["oooooooooooooooooooo", "oOOOOOOOOOOOOOOOOOUo", "oOOOOOOOOOOOOOOOOOUo", "oOOOOUUUUUUUUUOOOOUo",
                                "oOOOOUYYYYYYYUOOOOUo", "oOOOOUUUUUUUUUOOOOUo", "oOOOOOOOOOOOOOOOOOUo", "oUOOOOOOOOOOOOOOOOUo",
                                "oUOOOOOOOOOOOOOOOOUo", "oUOOMMMOOOOOOOOOOOUo", "oUOOMkMOOOOOOOOOOUUo", "oUUOMMMOOOOOOOOOUUUo",
                                "oUUUUUUUUUUUUUUUUUUo", "oooooooooooooooooooo"])]},
  items=pouch(3, 18), grip=True, feet=(('Q', 'q'), ('T', 't')))

# 9 기업 투자자: 남색 정장 + 빨간 넥타이 + 서류가방
guest(key='investor', pal={'J': '#a8704a', 'j': '#8a5638', 'l': '#6a3e26', 'i': '#3a3440', 'H': '#221e26', 'K': '#151218', 'w': '#0c0a0e',
                           'A': '#5a6f9a', 'B': '#2f3d63', 'b': '#212b47', 'D': '#151c30', 'Q': '#1c1c22', 'q': '#101014'},
  body={'front': ["...oBBBo5X", "..oABBBo5X", "..obbbobBx", "..oJjoBBBx", "..ojjobBBB",
                  "...ooobBBB", ".....oBBBb", ".....obBBb", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...ooobBBB", ".....oBBBb", ".....obBBb", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 3, ["......oooo", "....ooiiHH", "...oiHHHHH"]), ('a', 6, 6, ["i"])]},
  items=briefcase(3, 18), grip=True, feet=(('Q', 'q'), ('B', 'b')))

# 10 모험가 지망생: 삐죽 머리 + 빨간 머리띠 + 가죽 조끼 + 목검
SPIKE = [('a', 0, 4, [".o....o.....o."]), ('a', 1, 3, [".oHo..oHo..oHo."]), ('a', 2, 3, ["oiHHooiHHooHHHo"]), ('a', 3, 2, [".oiiHHiHHHHHHHo"])]
guest(key='aspirant', pal={'J': '#f3c79e', 'j': '#dca277', 'l': '#b37650', 'i': '#e07a48', 'H': '#b8502a', 'K': '#843518', 'w': '#5a210e',
                           'T': '#3d7d36', 't': '#245225'},
  body={'front': ["...o555oOO", "..o5555oO5", "..o666oOO5", "..oJjoOOO5", "..ojjoOOO5",
                  "...oooUUUY", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...o555OOO", "..o5555OOO", "..o666oOOO", "..oJjoOOOO", "..ojjoOOOO",
                 "...oooUUUU", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': SPIKE + [('m', 7, ["..oXXXXXXX"]), ('a', 7, -1, ["oxo"]), ('a', 8, -2, ["oxo"])],
        'back': SPIKE + [('m', 7, ["..oXXXXXXX"]), ('a', 8, 8, ["oxxo"]), ('a', 9, 7, ["ox..xo"])],
        'fr': SPIKE + [('m', 7, ["..oXXXXXXX"]), ('a', 7, -1, ["oxo"]), ('a', 8, -2, ["oxo"])]},
  items=wsword_down(3, 18), grip=True, feet=(('Q', 'q'), ('T', 't')))


# ───────── 합성 ─────────
def head_rows(g, view, blink):
    H = HEADS[g['head']]
    rows = H[view]
    rows = mirror_rows(rows, False) if view in ('front', 'back') else [list(r) for r in rows]
    if blink:
        rows = [[H['blink'].get(c, c) for c in r] for r in rows]
    return rows


def compose(g, view, head_view=None, blink=False, bob=0, items=True, remove=(), tq=0):
    hv = head_view or view
    G = blank()
    body = mirror_rows(g['body'][view], True)
    stamp_rows(G, body[6:], 21)
    stamp_rows(G, body[:6], 15 + bob)
    if tq:
        for y in range(15, 20):
            if tq > 0: tq_shift_row(G, y + bob, 8, 12, 1)
            else: tq_shift_row(G, y + bob, 7, 11, -1)
        tq_shift_row(G, 20 + bob, 6, 13, tq)
    beh = g['behind'].get(hv, g['behind'].get(view, [])) if hv in g['behind'] or view == 'front' or hv == 'fr' else g['behind'].get('back', [])
    if hv in ('back', 'br'):
        apply_over(G, [it for it in g['behind'].get('back', [])], bob)
    else:
        apply_over(G, g['behind'].get(hv, g['behind'].get('front', [])), bob)
    hy = g['dy'] + bob
    stamp_rows(G, head_rows(g, hv, blink), hy)
    ov = g['over']
    default = ov.get('front', []) if hv == 'fr' else ov.get('back', []) if hv == 'br' else []
    apply_over(G, ov.get(hv, default), hy)
    flip = view == 'back'
    for side in remove:
        remove_hand(G, side if not flip else {'L': 'R', 'R': 'L'}[side], bob)
    if items:
        lh = g['lhand']
        if lh: remove_hand(G, 'R' if flip else 'L', bob)
        its = g['back_items'] if (flip and g['back_items'] is not None) else g['items']
        stamp_items(G, its, flip=flip and g['back_items'] is None, dy=bob)
        if lh:
            hx = lh[0] if not flip else 18 - lh[0]
            hand(G, g, hx, lh[1] + bob, right=flip)
        elif g['grip']:
            grip(G, g, bob, x=3 if not flip else 15)
    return G


def tq_feet(G, g, pose, near):
    (b1, b2), (p1, p2) = g['feet']
    xn, xf = {'stand': (6, 12), 'A': (4, 13), 'P': (7, 11), 'B': (12, 5)}[pose]
    if near == 'R':
        xn, xf = {'stand': (12, 6), 'A': (13, 4), 'P': (11, 7), 'B': (5, 12)}[pose]
    if pose == 'P':
        for i in range(3): put(G, (6 if near == 'L' else 11) + i, 22, p1)
        for i in range(3): put(G, xf + i, 22, b2)
        for i in range(3): put(G, xn + i, 23, b1 if i < 2 else b2)
        return
    for i in range(3): put(G, xf + i, 23, b2)
    for i in range(3): put(G, xn + i, 23, b1 if i < 2 else b2)


def compose_tq(g, view, pose='stand', blink=False):
    base = 'front' if view == 'fr' else 'back'
    d = 1 if view == 'fr' else -1
    full = compose(g, base, head_view=view, blink=blink, tq=d)
    body = compose(g, base, head_view=view, blink=blink, tq=d, items=False)
    items = [(x, y, get(full, x, y)) for y in range(21, FH - OY) for x in range(-OX, FW - OX) if get(full, x, y) != get(body, x, y)]
    G = full
    lift = 1 if pose == 'P' else 0
    if lift:
        G = shift(G, -1)
        items = [(x, y - 1, c) for (x, y, c) in items]
    for y in range(22 if lift else 23, 25):
        for x in range(3, 17): put(G, x, y, '.')
    tq_feet(G, g, pose, 'L' if view == 'fr' else 'R')
    tq_outline(G, 20, 24)
    for (x, y, c) in items: put(G, x, y, c)
    tq_outline(G, 20, 25)
    return G


def C(g, **kw):
    kw.setdefault('items', False)
    return compose(g, 'front', **kw)


# ───────── 즐기기 동작 (손님별 2장) ─────────
def enjoy_bard(g):
    A = []
    LUTE = ["...........UU", "..........UU.", "..OOO....UU..", ".OOOOOOOUU...", "OOOoOOOO.....", "OOOOOOO......", ".OOOOO.......", "..OOO........"]
    for k in range(2):
        G = C(g, remove=('L', 'R'))
        spr(G, 2, 15, LUTE, outline=True)
        hand(G, g, 4, 19 + k, top=False)
        hand(G, g, 13, 16, right=True)
        spr(G, -3 if k == 0 else 20, 6 if k == 0 else 3, NOTE, outline=True)
        if k: spr(G, -4, 10, [".Y", "YY"], outline=True)
        A.append(G)
    return A

def enjoy_kid(g):
    G = C(g, items=False, remove=('L',)); stamp_items(G, net(-1, -5, 16)); hand(G, g, -1, 11 + g['dy'])
    spr(G, 20, 6, STAR_Y, outline=True); G = shift(G, -2)
    G2 = C(g, items=True, bob=1); spr(G2, -7, 0, ["Y.Y", ".k.", "Y.Y"], outline=True)
    return [G, G2]

def enjoy_oldknight(g):
    G = C(g, remove=('L', 'R')); stamp_items(G, cane(-1, 9, 17)); hand(G, g, -1, 12)
    hand(G, g, 18, 10, right=True); spr(G, 21, 5, STAR_Y, outline=True)
    G2 = C(g, items=True, bob=1); spr(G2, 20, 9, ["P", "P"], outline=False); spr(G2, -6, 12, STAR_S)
    return [G, G2]

def enjoy_rider(g):
    G = C(g, remove=('L', 'R'))
    spr(G, 5, 17, ["555556", "5X5X56", "555556", "555556"], outline=True)
    hand(G, g, 3, 18); hand(G, g, 15, 18, right=True)
    G2 = C(g, items=True, remove=('R',)); hand(G2, g, 18, 10 + g['dy'], right=True)
    spr(G2, 18, 7, ["k", "k"], outline=True); spr(G2, 21, 4, STAR_Y, outline=True)
    return [G, G2]

def enjoy_writer(g):
    A = []
    NB = ["5555565555", "5==556=5=5", "5555565555", "5=5556==55"]
    for k in range(2):
        G = C(g, remove=('L', 'R'))
        spr(G, 5, 17, NB, outline=True)
        hand(G, g, 3, 18)
        px = 13 if k == 0 else 10
        spr(G, px + 2, 13, ["X", "X", "k"], outline=True)
        hand(G, g, px + 1, 16, right=True)
        if k: pix(G, [(7, 19), (9, 19), (11, 19)], 'k')
        A.append(G)
    return A

def enjoy_student(g):
    G = C(g, items=True, remove=('R',)); hand(G, g, 18, 13, right=True)
    spr(G, 19, 9, ["Y", "O", "O"], outline=True); spr(G, 20, 5, STAR_S)
    G2 = C(g, items=True, remove=('R',)); hand(G2, g, 18, 11, right=True)
    spr(G2, 19, 7, ["Y", "O", "O"], outline=True); spr(G2, 18, 0, STAR_L); pix(G2, [(23, 6), (15, 4), (24, 10)], 'L')
    return [G, G2]

def enjoy_dwarf(g):
    G = C(g, remove=('L',)); stamp_items(G, hammer_up(-2, 11)); hand(G, g, -2, 11)
    G2 = C(g, remove=('L',), bob=1); stamp_items(G2, [(20, -6, "oooooo"), (21, -6, "oMMMmo"), (22, -6, "oMmmmo"), (23, -6, "oooooo"), (19, -1, "oOo")])
    hand(G2, g, -1, 18); pix(G2, [(-8, 19), (-5, 18), (-9, 22)], '4'); pix(G2, [(-7, 17), (-2, 22)], 'W'); pix(G2, [(-4, 17)], '3')
    return [G, G2]

def enjoy_cat(g):
    G = C(g, items=True, remove=('R',)); hand(G, g, 17, 12, right=True)
    spr(G, 17, 8, [".L.", "LPL", ".L."], outline=True)
    G2 = C(g, items=True, remove=('R',), bob=1); hand(G2, g, 17, 13, right=True)
    spr(G2, 17, 9, ["YY", "Yy"], outline=True); spr(G2, 20, 5, STAR_Y, outline=True)
    return [G, G2]

def enjoy_investor(g):
    A = []
    for k in range(2):
        G = C(g, items=True, remove=('R',), bob=k)
        spr(G, 11, 15 + k, ["kkkkk", "kLLLk", "kL%Lk", "kLLLk", "kkkkk"], outline=True)
        hand(G, g, 14, 19 + k, right=True)
        if k: spr(G, 19, 3, [".....%", "....%.", "%..%..", ".%%..."], outline=True)
        A.append(G)
    return A

def enjoy_aspirant(g):
    G = C(g, remove=('L',)); hand(G, g, -3, 11); stamp_items(G, wsword_up(-3, 11))
    G2 = C(g, remove=('L',), bob=1); stamp_items(G2, wsword_left(0, 17)); hand(G2, g, 0, 17)
    pix(G2, [(-7, 12), (-8, 13), (-9, 14), (-9, 15)], 'W'); pix(G2, [(-6, 12), (-7, 13), (-8, 14)], 'P')
    return [G, G2]

ENJOY = {'bard': enjoy_bard, 'kid': enjoy_kid, 'oldknight': enjoy_oldknight, 'rider': enjoy_rider, 'writer': enjoy_writer,
         'student': enjoy_student, 'dwarf': enjoy_dwarf, 'catmerchant': enjoy_cat, 'investor': enjoy_investor, 'aspirant': enjoy_aspirant}

FRAMES = ["down", "down_walk1", "down_walk2", "down_blink", "down_sit", "down_sit_blink", "up", "up_walk1", "up_walk2", "up_sit",
          "idle1", "idle2", "enjoy1", "enjoy2", "sip1", "sip2", "cheer1", "cheer2",
          "side", "side_blink", "side_walk1", "side_walk2", "side_walk3", "side_walk4",
          "side_up", "side_up_walk1", "side_up_walk2", "side_up_walk3", "side_up_walk4"]


def frames_for(g):
    df = compose(g, 'front'); db = compose(g, 'front', blink=True); bk = compose(g, 'back')
    fr = {'down': df, 'down_walk1': walk(df, 0), 'down_walk2': walk(df, 1), 'down_blink': db,
          'down_sit': sit(df), 'down_sit_blink': sit(db), 'up': bk, 'up_walk1': walk(bk, 1), 'up_walk2': walk(bk, 0), 'up_sit': sit(bk),
          'idle1': df, 'idle2': compose(g, 'front', bob=1)}
    e = ENJOY[g['key']](g)
    fr['enjoy1'], fr['enjoy2'] = e[0], e[1]
    dy = g['dy']
    s1 = compose(g, 'front', remove=('R',)); hand(s1, g, 13, 17, right=True); spr(s1, 13, 14, CUP, outline=True); pix(s1, [(16, 15)], 'o')
    s2 = compose(g, 'front', remove=('R',)); hand(s2, g, 12, 14 + dy, right=True); spr(s2, 11, 11 + dy, CUP, outline=True)
    fr['sip1'], fr['sip2'] = s1, s2
    c1 = compose(g, 'front', remove=('R',)); hand(c1, g, 18, 9 + dy); spr(c1, 21, 5 + dy, STAR_Y, outline=True)
    fr['cheer1'] = shift(c1, -2)
    c2 = compose(g, 'front', bob=1, remove=('R',)); hand(c2, g, 18, 12 + dy); fr['cheer2'] = c2
    fr['side'] = compose_tq(g, 'fr'); fr['side_blink'] = compose_tq(g, 'fr', blink=True); fr['side_up'] = compose_tq(g, 'br')
    for i, p in enumerate(['A', 'P', 'B', 'P']):
        fr['side_walk%d' % (i + 1)] = compose_tq(g, 'fr', p)
        fr['side_up_walk%d' % (i + 1)] = compose_tq(g, 'br', p)
    return fr


def to_img(G, pal):
    im = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for y, r in enumerate(G):
        for x, c in enumerate(r):
            if c != '.': im.putpixel((x, y), ImageColor.getrgb(pal[c]) + (255,))
    return im


# ───────── 메타(이름·설명·좋아하는 방·씀씀이) ─────────
INFO = {
 'bard': dict(name='페이', label='떠돌이 음유시인', likes=['lobby', 'garden', 'cafeteria'], spend=[1, 3], icon='note',
              desc='길에서 길로 노래를 싣고 다니는 음유시인. 로비 소파에 앉아 류트를 튕기면 길드원들 손이 빨라진다.',
              lines=['한 곡 들려줄까요?', '오늘의 노래는 길드 찬가', '박수는 금화로 받아요', '여기 울림이 좋네']),
 'kid': dict(name='준이', label='동네 꼬마 탐험가', likes=['arcade', 'pets', 'garden'], spend=[1, 2], icon='game',
             desc='잠자리채를 들고 온 동네를 탐험하는 꼬마. 오락실 최고 점수와 길드 강아지가 제일 좋다.',
             lines=['우와 여기 진짜 길드야?', '강아지다!', '한 판만 더!', '최고 점수 깰 거야']),
 'oldknight': dict(name='볼드윈 경', label='은퇴한 노기사', likes=['bath', 'training', 'gym', 'lobby'], spend=[2, 3], icon='steam',
                   desc='전설의 원정대 출신 할아버지. 온천에서 허리를 지지고, 훈련장에서 젊은이들 자세를 고쳐 준다.',
                   lines=['어허, 시원하다', '내가 왕년에 말이야', '자세가 그게 뭔가!', '허리가 안 좋아서 원']),
 'rider': dict(name='한결', label='배달 라이더', likes=['cafeteria'], spend=[1, 1], icon='food', brief=True,
               desc='길드 식당 단골 배달원. 잠깐 들러 음식을 놓고 물 한 잔 마시고 바로 다음 배달로.',
               lines=['배달 왔습니다!', '따끈할 때 드세요', '다음 콜 가야 해서요', '별점 다섯 개요!']),
 'writer': dict(name='서윤', label='여행 작가', likes=['lobby', 'cafeteria', 'garden'], spend=[2, 3], icon='book',
                desc='세계 길드 탐방기를 쓰는 작가. 로비 소파에서 커피를 마시며 길드원들을 관찰해 수첩에 적는다.',
                lines=['이 장면 메모해야지', 'AI 길드라니, 신기해', '커피 맛 좋네요', '다음 장 제목은…']),
 'student': dict(name='토비', label='수습 마법사 학생', likes=['claude', 'lobby', 'garden'], spend=[1, 2], icon='book',
                 desc='마법학교 과제로 길드 견학을 온 학생. 의뢰 게시판과 도감 앞에서 한참을 서 있는다.',
                 lines=['과제로 견학 왔어요', '이 주문 어떻게 해요?', '도감 사진 찍어도 돼요?', '반짝!']),
 'dwarf': dict(name='브룸', label='드워프 대장장이', likes=['mine', 'training', 'gym', 'cafeteria'], spend=[2, 4], icon='hammer',
               desc='산 너머 대장간 주인. 광석 상태를 보러 광산 울타리를 기웃거리고, 훈련장 무기를 손봐 준다.',
               lines=['좋은 광맥이군', '이 날은 내가 세웠지', '쇠는 뜨거울 때!', '맥주는 없나?']),
 'catmerchant': dict(name='미루', label='행상 고양이 수인', likes=['lobby', 'garden', 'arcade', 'cafeteria'], spend=[2, 4], icon='coin',
                     desc='큰 봇짐을 메고 다니는 고양이 행상. 떠돌이 상인과는 다른 사람이고, 구경하고 수다 떨다 꼭 뭔가 산다.',
                     lines=['좋은 물건 있다냥', '구경만 해도 된다냥', '이거 반짝인다냥!', '단골은 깎아준다냥']),
 'investor': dict(name='오 이사', label='기업 투자자', likes=['gpt', 'claude', 'gemini', 'lobby'], spend=[3, 4], icon='chart',
                  desc='길드에 투자를 검토 중인 정장 차림 손님. 작업실을 둘러보며 고개를 끄덕이고 태블릿에 점수를 매긴다.',
                  lines=['흠, 생산성이 좋군요', '분기 실적 기대합니다', '좋아요, 아주 좋아요', '회의는 짧게 하죠']),
 'aspirant': dict(name='레오', label='모험가 지망생', likes=['training', 'gym', 'lobby'], spend=[1, 2], icon='sword',
                  desc='길드 가입이 꿈인 소년. 허수아비를 상대로 목검을 휘두르고, 올 때마다 가입 신청서를 낸다.',
                  lines=['저도 길드 들어갈래요!', '하앗! 얍!', '오늘도 수련이다', '가입 시험 언제예요?']),
}


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES,
            'anims': {'idle': ['idle1', 'idle2'], 'enjoy': ['enjoy1', 'enjoy2'], 'sip': ['sip1', 'sip2'], 'cheer': ['cheer1', 'cheer2'],
                      'side_walk': ['side_walk1', 'side_walk2', 'side_walk3', 'side_walk4'],
                      'side_up_walk': ['side_up_walk1', 'side_up_walk2', 'side_up_walk3', 'side_up_walk4']},
            'guests': {}}
    sheets = {}
    for g in GUESTS:
        pal = dict(BASE_PAL); pal.update(g['pal'])
        fr = frames_for(g)
        sh = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
        for i, name in enumerate(FRAMES):
            sh.paste(to_img(fr[name], pal), (i * FW, 0))
        sh.save(os.path.join(out, g['key'] + '.png'))
        sheets[g['key']] = sh
        meta['guests'][g['key']] = dict(INFO[g['key']], img=g['key'] + '.png')
    with open(os.path.join(out, 'guests.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(pv, exist_ok=True)
        member = None
        if '--member' in sys.argv:
            member = Image.open(sys.argv[sys.argv.index('--member') + 1]).crop((0, 0, FW, FH))
        keyf = ['down', 'down_walk1', 'up', 'side', 'side_walk1', 'side_up', 'down_sit', 'enjoy1', 'enjoy2', 'sip2', 'cheer1']
        idx = [FRAMES.index(n) for n in keyf]
        n = len(GUESTS) + (1 if member else 0)
        for tag, bg in (('dark', (34, 30, 40, 255)), ('light', (236, 230, 214, 255))):
            S = 3
            W1 = FW * len(idx) * 1 + 8
            sheet = Image.new('RGBA', (W1 + FW * len(idx) * S, FH * S * n), bg)
            rows = ([('member', [member] * len(idx))] if member else []) + \
                   [(g['key'], [sheets[g['key']].crop((fi * FW, 0, fi * FW + FW, FH)) for fi in idx]) for g in GUESTS]
            for r, (key, frs) in enumerate(rows):
                for j, fr in enumerate(frs):
                    sheet.alpha_composite(fr, (j * FW, r * FH * S))
                    sheet.alpha_composite(fr.resize((FW * S, FH * S), Image.NEAREST), (W1 + j * FW * S, r * FH * S))
            sheet.save(os.path.join(pv, f'guests_contact_{tag}.png'))

main()
