# 로비 바닥 타일 · FLEXUS 바닥 글자 시안 (라이브 맵은 건드리지 않는다)
# 실행: python -I tools/pixel/tile-mockups.py [출력폴더]
# 좌표: 2:1 아이소, 칸 = 64×32 마름모, 칸 (gx,gy)의 위 꼭짓점 = (OX+32(gx-gy), OY+16(gx+gy)).
# 화면 픽셀 (px,py) → 4분의1 월드 좌표 P=(px-OX)+2(py-OY)+1, Q=2(py-OY)-(px-OX). 한 칸 = 64×64 (P,Q).
#   P 줄(= X 일정)은 왼쪽 아래로, Q 줄(= Y 일정)은 오른쪽 아래로 가는 2:1 선. 폭 2(P 또는 Q)가 1px 두께 선.
# build-map3.mjs와 같은 샘플링(픽셀 중심)이라 나중에 그대로 옮겨 쓸 수 있다.
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
CHARS = os.path.join(ROOT, 'public', 'assets', 'guild', 'px', 'chars_v5')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'tile-mockups-out')
os.makedirs(os.path.join(OUT, 'src'), exist_ok=True)

BG = '#0e0e10'


def hx(s):
    return (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16))


def rows_to_pts(rows):
    return [(x, y, ch) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch != '.']


# ───────────────────────── 바닥 재질 ─────────────────────────
# 각 바닥: pal(키→색), key(P,Q)→키, unit(P,Q)→조각 id, body(키 묶음: 스탬프가 덮어도 되는 면), stamps(gx,gy)→[(dx,dy,rows,map)]
# 스탬프는 칸 위 꼭짓점 기준 화면 좌표로 손으로 찍은 작은 그리드.

# 1) 대형 포세린: 2×2칸 한 장, 차콜 토프, 위 두 변 밝게 · 아래 두 변 어둡게, 광택 줄 두 가닥
PORC = {
    'pal': {'j': '#3a3733', 'h': '#99948b', 'l': '#88847c', 'a': '#76726b', 'b': '#716d66',
            's': '#615d57', 'd': '#5a5650', 'g': '#817d75', 'G': '#8c877f',
            'faceL': '#4a4743', 'faceR': '#383532', 'faceE': '#88847c'},
}
PORC_TONE = [['a', 'b'], ['b', 'a']]


def porc_key(P, Q):
    sp, sq = P % 128, Q % 128
    if sp < 2 or sq < 2:
        return 'j'
    if sp < 4:
        return 'h'
    if sq < 4:
        return 'l'
    if sp >= 124:
        return 'd'
    if sq >= 124:
        return 's'
    return PORC_TONE[(Q // 128) % 2][(P // 128) % 2]


# 광택: 판 위쪽에 45° 짧은 빗금 두 줄(긴 것 + 짧은 것). 판마다 위치를 손으로 정한 표.
SHEEN = ['..........gg', '.........gg.', '........gG..', '.......gG...', '......gg....', '.....gg.....',
         '....gg......', '...gg.......', '..gg........', '.gg.........']
SHEEN2 = ['.....gg', '....gg.', '...gg..', '..gg...', '.gg....']
PORC_SHEEN = [(-14, 20), (4, 24), (-24, 28), (-2, 18)]


def porc_stamps(gx, gy):
    if gx % 2 or gy % 2:
        return []
    i = ((gx // 2) + 2 * (gy // 2)) % 4
    dx, dy = PORC_SHEEN[i]
    return [(dx, dy, SHEEN), (dx + 10, dy + 4, SHEEN2)]


PORC.update(key=porc_key, unit=lambda P, Q: (P // 128, Q // 128), body='ab', stamps=porc_stamps)

# 2) 테라조: 크림 바탕 + 세 길드 색 조각(테라코타·파랑·차콜·흰색), 2×2칸마다 황동 줄눈
TERR = {
    'pal': {'y': '#b8892f', 'Y': '#e6bd62', 'u': '#bdb5a7', 'a': '#d8d1c4', 'b': '#d3ccbe',
            't': '#b9694a', 'T': '#d98a68', 'k': '#5d5f64', 'w': '#f4f0e7', 'c': '#5a80bd', 'C': '#86a8dc',
            'n': '#9e9688',
            'faceL': '#a59e90', 'faceR': '#857e72', 'faceE': '#e4dfd4'},
}


def terr_key(P, Q):
    sp, sq = P % 128, Q % 128
    if sp < 2 or sq < 2:
        return 'y'
    if sp >= 126 or sq >= 126:
        return 'u'
    return 'a' if ((P // 128) + (Q // 128)) % 2 == 0 else 'b'


# 조각 모양(화면 픽셀)과 한 칸 배치 두 벌. 좌우 반전해서 네 벌로 쓴다.
CHIP = {
    'd': ['xx'],
    'v': ['x', 'x'],
    'r': ['xx.', '.xx'],
    'q': ['xx', 'xx'],
    'L': ['.xx', 'xxx'],
    'B': ['.xx.', 'xxxx', '.xx.'],
    'S': ['xxx.', '.xxx'],
}
LAY = [
    [(-4, 5, 'r', 'k'), (8, 9, 'L', 't'), (-16, 10, 'd', 'c'), (-6, 14, 'q', 'w'), (15, 15, 'S', 'k'),
     (-23, 15, 'd', 't'), (3, 18, 'r', 'c'), (-12, 20, 'L', 'k'), (10, 21, 'd', 'w'), (-1, 25, 'd', 't')],
    [(0, 4, 'd', 't'), (-11, 8, 'S', 'k'), (8, 9, 'q', 'c'), (18, 13, 'd', 'w'), (-20, 14, 'r', 't'),
     (-3, 14, 'L', 'w'), (10, 17, 'r', 'k'), (-12, 19, 'd', 'c'), (2, 22, 'q', 't'), (-5, 26, 'd', 'k')],
]
TERR_VAR = [[0, 1, 2, 3], [2, 3, 1, 0], [1, 0, 3, 2], [3, 2, 0, 1]]
HILITE = {'t': 'T', 'c': 'C'}


def terr_stamps(gx, gy):
    v = TERR_VAR[gy % 4][gx % 4]
    lay, flip = LAY[v % 2], v >= 2
    out = []
    for dx, dy, shape, col in lay:
        rows = CHIP[shape]
        w = len(rows[0])
        if flip:
            rows = [r[::-1] for r in rows]
            dx = -dx - w
        rows = [r.replace('x', col) for r in rows]
        # 큰 조각만 왼쪽 위 한 점 밝게
        if shape == 'B' and col in HILITE:
            r0 = list(rows[0])
            r0[1 if not flip else 2] = HILITE[col]
            rows[0] = ''.join(r0)
        out.append((dx, dy, rows))
    return out


TERR.update(key=terr_key, unit=lambda P, Q: (P // 64, Q // 64), body='ab', stamps=terr_stamps)

# 3) 헤링본 오크: 널 4×16(월드 단위), 가로·세로 널 색을 반 단계 다르게, 결 한 줄
HERR = {
    'pal': {'g': '#86613e', 'h': '#d6b082', 'v': '#c39b6c', 'a': '#bd9564', 'A': '#b68d5c', 'b': '#aa8255', 'B': '#a37b4f',
            'x': '#a98153', 'z': '#977049', 'o': '#7a5536',
            'faceL': '#7d5a38', 'faceR': '#5e4229', 'faceE': '#c79f71'},
}


def herr_plank(P, Q):
    x, y, pp, qq = P // 16, Q // 16, P % 16, Q % 16
    r = (x - y) % 8
    if r < 4:
        return 'H', (y, (x - y - r) // 8), r * 16 + pp, qq
    pos = 7 - r
    return 'V', (x, y - pos), pos * 16 + qq, pp


GRAIN = [(8, 10, 40), (10, 24, 58), (6, 6, 30), (12, 30, 56), (8, 18, 50)]


def herr_key(P, Q):
    o, pid, al, ac = herr_plank(P, Q)
    if ac < 2 or al < 2:
        return 'g'
    if ac < 4:
        return 'h' if o == 'H' else 'v'
    n = (pid[0] * 3 + pid[1] * 2) % 5
    base = ('a', 'A', 'a', 'A', 'a')[n] if o == 'H' else ('b', 'B', 'b', 'B', 'b')[(n + 1) % 5]
    ga, g0, g1 = GRAIN[n]
    if ac in (ga, ga + 1) and g0 <= al < g1:
        return 'x' if o == 'H' else 'z'
    return base


HERR.update(key=herr_key, unit=lambda P, Q: herr_plank(P, Q)[:2], body='aAbB', stamps=lambda gx, gy: [])

# 4) 슬레이트 + 황동 줄눈: 2×2칸 판넬마다 가는 황동선, 판넬 안 칸은 은은한 베벨만
SLATE = {
    'pal': {'y': '#b48a3a', 'Y': '#ecc469', 'u': '#1b1d21', 'j': '#2a2e34', 'h': '#4a5058', 'a': '#383d44', 'b': '#343940',
            'l': '#424850', 'k': '#2e3238',
            'faceL': '#2a2e34', 'faceR': '#1f2226', 'faceE': '#4a5058'},
}


def slate_key(P, Q):
    sp, sq = P % 128, Q % 128
    if sp < 2 or sq < 2:
        return 'y'
    if sp >= 126 or sq >= 126:
        return 'u'
    cp, cq = P % 64, Q % 64
    if cp < 2 or cq < 2:
        return 'j'
    if cp < 4 or cq < 4:
        return 'h'
    i, j = (P // 64) % 2, (Q // 64) % 2
    return 'a' if (i + j) % 2 == 0 else 'b'


CLEAVE = [
    [(-12, 12, ['ll......', '..llll..', '......kk'])],
    [(4, 18, ['..ll', 'll..']), (-14, 20, ['kk....', '..kkkk'])],
    [(-4, 9, ['llll..', '....ll'])],
    [(8, 13, ['..kk', 'kk..']), (-18, 17, ['ll..', '..ll'])],
]
SLATE_VAR = [[0, 2, 1, 3], [1, 3, 0, 2], [3, 0, 2, 1], [2, 1, 3, 0]]


def slate_stamps(gx, gy):
    return CLEAVE[SLATE_VAR[gy % 4][gx % 4]]


SLATE.update(key=slate_key, unit=lambda P, Q: (P // 64, Q // 64), body='ab', stamps=slate_stamps)

# 황동 리벳(판넬 꼭짓점): 마름모
STUD = ['..oo..', '.oYyo.', 'oYyyyo', '.oyyo.', '..oo..']


# ───────────────────────── 캔버스 ─────────────────────────
class Scene:
    def __init__(self, floor, ncx, ncy, pad=24, depth=10, top=8):
        self.f, self.ncx, self.ncy = floor, ncx, ncy
        self.OX = pad + 32 * ncy
        self.OY = pad + top
        self.W = self.OX + 32 * ncx + pad
        self.H = self.OY + 16 * (ncx + ncy) + depth + pad
        self.depth = depth
        self.key = [[None] * self.W for _ in range(self.H)]   # 바닥 키
        self.col = [[hx(BG)] * self.W for _ in range(self.H)]
        self.pal = {k: hx(v) for k, v in floor['pal'].items()}

    def pq(self, px, py):
        a, b = px - self.OX, py - self.OY
        return a + 2 * b + 1, 2 * b - a

    def inside(self, P, Q):
        return 0 <= P < 64 * self.ncx and 0 <= Q < 64 * self.ncy

    def top(self, gx, gy):
        return self.OX + 32 * (gx - gy), self.OY + 16 * (gx + gy)

    def draw_floor(self):
        f = self.f
        for py in range(self.H):
            for px in range(self.W):
                P, Q = self.pq(px, py)
                if self.inside(P, Q):
                    self.key[py][px] = f['key'](P, Q)
        # 손 스탬프
        for gy in range(self.ncy):
            for gx in range(self.ncx):
                sx, sy = self.top(gx, gy)
                anc = f['unit'](*self.pq(sx, sy + 16))
                for st in f['stamps'](gx, gy):
                    dx, dy, rows = st[:3]
                    for x, y, ch in rows_to_pts(rows):
                        X, Y = sx + dx + x, sy + dy + y
                        if not (0 <= X < self.W and 0 <= Y < self.H):
                            continue
                        P, Q = self.pq(X, Y)
                        if not self.inside(P, Q) or self.key[Y][X] not in f['body'] or f['unit'](P, Q) != anc:
                            continue
                        self.key[Y][X] = ch
        for py in range(self.H):
            for px in range(self.W):
                k = self.key[py][px]
                if k:
                    self.col[py][px] = self.pal[k]
        # 바닥 두께(앞 두 변)
        bx = self.OX + 32 * (self.ncx - self.ncy)
        for px in range(self.W):
            low = None
            for py in range(self.H - 1, -1, -1):
                if self.key[py][px]:
                    low = py
                    break
            if low is None:
                continue
            for d in range(1, self.depth + 1):
                c = self.pal['faceE'] if d == 1 else (self.pal['faceL'] if px < bx else self.pal['faceR'])
                if low + d < self.H:
                    self.col[low + d][px] = c

    def stamp_px(self, X, Y, rgb):
        if 0 <= X < self.W and 0 <= Y < self.H:
            self.col[Y][X] = rgb

    def studs(self, every=2, pal=None):
        pal = pal or {'o': '#1b1d21', 'Y': '#f6d27a', 'y': '#c49536'}
        P = {k: hx(v) for k, v in pal.items()}
        for gy in range(0, self.ncy + 1, every):
            for gx in range(0, self.ncx + 1, every):
                if gx in (0, self.ncx) or gy in (0, self.ncy):
                    continue
                sx, sy = self.top(gx, gy)
                for x, y, ch in rows_to_pts(STUD):
                    self.stamp_px(sx - 3 + x, sy - 2 + y, P[ch])

    def char(self, name, frame, gx, gy, fx=0.5, fy=0.5):
        im = Image.open(os.path.join(CHARS, name + '.png')).convert('RGBA')
        fr = im.crop((frame * 36, 0, frame * 36 + 36, 36)).resize((72, 72), Image.NEAREST)
        # 칸 안 (fx,fy) 위치 = 화면
        X = (gx + fx) * 16
        Y = (gy + fy) * 16
        cx = self.OX + round(2 * (X - Y))
        cy = self.OY + round(X + Y)
        ox, oy = cx - 36, cy - 58
        for y in range(72):
            for x in range(72):
                r, g, b, a = fr.getpixel((x, y))
                if a >= 128:
                    self.stamp_px(ox + x, oy + y, (r, g, b))

    def image(self):
        im = Image.new('RGB', (self.W, self.H))
        im.putdata([c for row in self.col for c in row])
        return im


# ───────────────────────── 글자 ─────────────────────────
# 글자 공간 (gu 진행 방향, gv 글자 아래 방향), 월드 단위. 줄기 두께 3 = 2:1선 6px.
# 45° 모따기는 화면에서 세로선 또는 가로선이 된다.
#  P형(gu+gv 일정)·M형(gv-gu 일정). 방향 B(지금 축): P→화면 가로(1px/단위), M→화면 세로(2px/단위)
#  방향 A(반대 축):  P→화면 세로, M→화면 가로.  화면 두께를 맞추려고 sP·sM을 방향마다 다르게 준다.
def glyphs(sP, sM, t=4, H=26, W1=14, W2=17, xw=(4.8, 3.3), orient='A'):
    """기하학 산세리프: 줄기 t, 바깥 모따기 c, 가운데 굽이 모따기 c2. 좌표는 손으로 정한 꼭짓점 목록."""
    c, c2 = 6, 5
    m0 = (H - t) // 2
    m1 = m0 + t
    W = W1
    G = {
        'F': (W, [[(0, 0), (W, 0), (W, t), (t, t), (t, m0), (W - 2, m0), (W - 2, m1), (t, m1), (t, H), (0, H)]]),
        'L': (W, [[(0, 0), (t, 0), (t, H - t), (W, H - t), (W, H), (0, H)]]),
        'E': (W, [[(0, 0), (W, 0), (W, t), (t, t), (t, m0), (W - 2, m0), (W - 2, m1), (t, m1), (t, H - t), (W, H - t), (W, H), (0, H)]]),
    }
    W = W2
    G['U'] = (W, [[(0, 0), (t, 0), (t, H - c - sM + t), (c + sM - t, H - t), (W - c - sP + t, H - t), (W - t, H - c - sP + t),
                   (W - t, 0), (W, 0), (W, H - c), (W - c, H), (c, H), (0, H - c)]])
    G['S'] = (W, [[(c, 0), (W, 0), (W, t), (c + sP - t, t), (t, c + sP - t), (t, m1 - c2 - sM + t), (c2 + sM - t, m0),
                   (W - c2, m0), (W, m0 + c2), (W, H - c), (W - c, H), (0, H), (0, H - t), (W - c - sP + t, H - t),
                   (W - t, H - c - sP + t), (W - t, m0 + c2 + sM - t), (W + t - c2 - sM, m1), (c2, m1), (0, m1 - c2), (0, c)]])
    # X: 1:3 기울기 두 획. 화면에서 한 획은 45°, 다른 획은 4:1 계단이 되어 둘 다 고른 도트 선이 된다.
    #    두께는 화면 기준으로 맞춘다(45° 획은 가늘게 잡아도 굵어 보이고, 4:1 획은 넓게 잡아야 한다).
    wb, wf = xw
    d = H / 3
    x1 = d + (wb - wf) / 2
    left = min(0, x1 - d)
    right = max(d + wb, x1 + wf)
    Wx = W1
    sh = (Wx - (right - left)) / 2 - left
    # 4:1 획 끝은 2:1 선으로 자르면 바늘처럼 뾰족해진다 → 획을 늘린 뒤 화면 세로선으로 뭉툭하게 자른다.
    e = 3
    bs = [(sh - e / 3, -e), (sh + wb - e / 3, -e), (sh + d + wb + e / 3, H + e), (sh + d + e / 3, H + e)]
    fs = [(sh + x1 + e / 3, -e), (sh + x1 + wf + e / 3, -e), (sh + x1 - d + wf - e / 3, H + e), (sh + x1 - d - e / 3, H + e)]
    if orient == 'A':   # "\" 획이 4:1, 화면 세로선 = gu+gv 일정
        bs = (bs, [(-1, -1, -(sh + wb / 2)), (1, 1, sh + d + wb / 2 + H)])
        fs = (fs, [(0, -1, 0), (0, 1, H)])
    else:               # "/" 획이 4:1, 화면 세로선 = gv-gu 일정
        fs = (fs, [(1, -1, sh + x1 + wf / 2), (-1, 1, H - (sh + x1 - d + wf / 2))])
        bs = (bs, [(0, -1, 0), (0, 1, H)])
    G['X'] = (Wx, [bs, fs])
    return G


def in_poly(x, y, poly):
    ins = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            xi = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < xi:
                ins = not ins
    return ins


def octagon(u0, u1, v0, v1, cP, cM):
    # TL·BR 모서리 = P형, TR·BL 모서리 = M형
    return [(u0 + cP, v0), (u1 - cM, v0), (u1, v0 + cM), (u1, v1 - cP), (u1 - cP, v1), (u0 + cM, v1), (u0, v1 - cM), (u0, v0 + cP)]


class Word:
    """orient 'A': 진행 = -Y(화면 오른쪽 위), 글자 아래 = +X.  'B': 진행 = +X, 아래 = +Y(지금 맵과 같은 축)."""

    def __init__(self, orient, X0, Y0, text='FLEXUS', gap=5, t=4, H=26, W1=14, W2=17):
        self.o, self.X0, self.Y0 = orient, X0, Y0
        # 화면 두께 맞춤: 화면 세로선이 되는 모따기는 단위당 2px, 가로선은 1px
        sv, sh = t * 7 / 8, t * 7 / 4
        sP, sM = (sv, sh) if orient == 'A' else (sh, sv)
        self.sP, self.sM = sP, sM
        w41, w45 = 1.2 * t, 0.83 * t
        G = glyphs(sP, sM, t, H, W1, W2, (w41, w45) if orient == 'A' else (w45, w41), orient)
        self.polys = []
        u = 0
        for ch in text:
            w, ps = G[ch]
            for poly in ps:
                hp = []
                if isinstance(poly, tuple):
                    poly, hp = poly
                    hp = [(a, b, c + a * u) for a, b, c in hp]
                self.polys.append(([(x + u, y) for x, y in poly], hp))
            u += w + gap
        self.length = u - gap

    def to_glyph(self, X, Y):
        if self.o == 'A':
            return self.Y0 - Y, X - self.X0
        return X - self.X0, Y - self.Y0

    def mask(self, sc, polys=None):
        polys = polys if polys is not None else self.polys
        boxes = []
        for poly in polys:
            poly, hp = poly if isinstance(poly, tuple) else (poly, [])
            us = [p[0] for p in poly]
            vs = [p[1] for p in poly]
            boxes.append((min(us), max(us), min(vs), max(vs), poly, hp))
        out = set()
        for py in range(sc.H):
            for px in range(sc.W):
                P, Q = sc.pq(px, py)
                X, Y = (P + 0.5) / 4 + 1e-4, (Q + 0.5) / 4 + 2e-4
                gu, gv = self.to_glyph(X, Y)
                for u0, u1, v0, v1, poly, hp in boxes:
                    if u0 <= gu <= u1 and v0 <= gv <= v1 and in_poly(gu, gv, poly) and all(a * gu + b * gv <= c for a, b, c in hp):
                        out.add((px, py))
                        break
        return out


BRASS = {'o': '#1e150a', 'L': '#f6d47a', 'M': '#cc962e', 'D': '#8c5f1c', 'W': '#fff3c4'}


def paint_brass(sc, m, pal=None, outline=True):
    C = {k: hx(v) for k, v in (pal or BRASS).items()}
    if outline:
        for (x, y) in m:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in m:
                    sc.stamp_px(q[0], q[1], C['o'])
    for (x, y) in m:
        if (x, y - 1) not in m or (x - 1, y) not in m:
            c = C['L']
        elif (x, y + 1) not in m or (x + 1, y) not in m:
            c = C['D']
        else:
            c = C['M']
        sc.stamp_px(x, y, c)


def clean_mask(m):
    """외톨이 픽셀 제거 + 1px 홈 메우기(가로 방향)."""
    m = set(m)
    changed = True
    while changed:
        changed = False
        for (x, y) in list(m):
            n4 = sum((x + dx, y + dy) in m for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if n4 <= 1:
                m.discard((x, y))
                changed = True
    return m


def apply_fix(m, ox, oy, add=(), rem=()):
    for x, y in add:
        m.add((ox + x, oy + y))
    for x, y in rem:
        m.discard((ox + x, oy + y))
    return m


def dump_mask(m, path):
    xs = [p[0] for p in m]
    ys = [p[1] for p in m]
    x0, y0 = min(xs), min(ys)
    rows = []
    for y in range(y0, max(ys) + 1):
        rows.append(''.join('#' if (x, y) in m else '.' for x in range(x0, max(xs) + 1)))
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump({'origin': [x0, y0], 'rows': rows}, fh, ensure_ascii=False, indent=0)
    return x0, y0, rows


def dump_floor_src(floor, name, ncx, ncy):
    sc = Scene(floor, ncx, ncy, pad=0, depth=0)
    sc.draw_floor()
    rows = [''.join(k or '.' for k in r) for r in sc.key]
    rows = [r for r in rows if r.strip('.')]
    with open(os.path.join(OUT, 'src', name + '.json'), 'w', encoding='utf-8') as fh:
        json.dump({'name': name, 'cells': [ncx, ncy], 'top_vertex': [sc.OX, sc.OY],
                   'palette': floor['pal'], 'rows': rows}, fh, ensure_ascii=False, indent=0)


def octagon_mask(sc, word, u0, u1, v0, v1, cP, cM):
    return word.mask(sc, [octagon(u0, u1, v0, v1, cP, cM)])


def ring(sc, word, box, c, t, sP, sM):
    """팔각 띠: 바깥 팔각 - 안쪽 팔각. 곧은 변 두께 t, 모따기 두께는 화면 기준 sP·sM."""
    u0, u1, v0, v1 = box
    outer = octagon_mask(sc, word, u0, u1, v0, v1, c, c)
    inner = octagon_mask(sc, word, u0 + t, u1 - t, v0 + t, v1 - t, c + sP - 2 * t, c + sM - 2 * t)
    return outer - inner, inner


def paint_flat(sc, m, top, mid, bot):
    T, M, B = hx(top), hx(mid), hx(bot)
    for (x, y) in m:
        if (x, y - 1) not in m or (x - 1, y) not in m:
            c = T
        elif (x, y + 1) not in m or (x + 1, y) not in m:
            c = B
        else:
            c = M
        sc.stamp_px(x, y, c)


def stray_report(m):
    bad = [(x, y) for (x, y) in m if sum((x + dx, y + dy) in m for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) < 2]
    return bad


# ───────────────────────── 시안 조립 ─────────────────────────
FLOORS = [
    ('1', '타일 1', PORC, '대형 포세린 · 2×2칸 한 장, 위 두 변 밝은 베벨 + 광택 빗금'),
    ('2', '타일 2', TERR, '테라조 · 크림 바탕에 세 길드 색 조각, 2×2칸마다 황동 줄눈'),
    ('3', '타일 3', HERR, '헤링본 오크 · 가로/세로 널 톤을 반 단계 달리해 지그재그'),
    ('4', '타일 4', SLATE, '슬레이트 + 황동선 · 2×2칸 판넬, 가는 황동 줄눈과 리벳'),
]
LETTER_FLOOR = PORC
FIELD = '#33312d'
LED = ('#d8fdff', '#6fe3f2', '#2fa9bf')


def tile_patch(fl):
    sc = Scene(fl, 8, 6)
    sc.draw_floor()
    if fl is SLATE:
        sc.studs(2)
    sc.char('claude_knight', 0, 4, 2)
    return sc


def letter_patch(opt):
    sc = Scene(LETTER_FLOOR, 9, 9)
    sc.draw_floor()
    info = {}
    if opt == 'A':
        w = Word('A', 59, 129)
        m = w.mask(sc)
        info['raw'] = stray_report(m)
        m = clean_mask(m)   # 45° 획 끝 외톨이 꼭짓점 정리
        info['bad'] = stray_report(m)
        paint_brass(sc, m)
        info['mask'] = m
        chars = [('gemini_mage', 0, 2, 6), ('claude_scholar', 0, 6, 1), ('codex_gunner', 0, 7, 6)]
    elif opt == 'B':
        w = Word('B', 15, 59)
        m = w.mask(sc)
        info['raw'] = stray_report(m)
        m = clean_mask(m)   # 45° 획 끝 외톨이 꼭짓점 정리
        info['bad'] = stray_report(m)
        paint_brass(sc, m)
        info['mask'] = m
        chars = [('gemini_mage', 0, 1, 6), ('claude_scholar', 0, 6, 1), ('codex_gunner', 0, 7, 7)]
    else:
        # 작은 글자(줄기 3) + 팔각 황동 프레임 + 안쪽 LED 선 + 양끝 마름모
        w = Word('A', 63, 118, gap=4, t=3, H=20, W1=11, W2=13)
        L = w.length
        box = (-17, L + 17, -9, 29)
        # 바탕(짙은 상감 면)
        fld = octagon_mask(sc, w, box[0], box[1], box[2], box[3], 10, 10)
        for (x, y) in fld:
            sc.stamp_px(x, y, hx(FIELD))
        band, inner = ring(sc, w, box, 10, 2, 2, 4)
        led, _ = ring(sc, w, (box[0] + 4, box[1] - 4, box[2] + 4, box[3] - 4), 8, 1, 1, 2)
        paint_brass(sc, band | set(), outline=True)
        # 바깥 테 아래쪽에 얇은 그림자 한 줄 대신 테 자체 베벨만 쓴다
        paint_flat(sc, led, *LED)
        m = w.mask(sc)
        info['raw'] = stray_report(m)
        m = clean_mask(m)
        # 글자 공간의 정사각형 = 화면의 마름모
        dia = w.mask(sc, [[(-10, 7.5), (-5, 7.5), (-5, 12.5), (-10, 12.5)], [(L + 5, 7.5), (L + 10, 7.5), (L + 10, 12.5), (L + 5, 12.5)]])
        info['bad'] = stray_report(m)
        paint_brass(sc, m | dia)
        info['mask'] = m
        chars = [('gemini_mage', 0, 1, 7), ('claude_scholar', 0, 7, 1), ('codex_gunner', 0, 7, 7)]
    for c in chars:
        sc.char(*c)
    return sc, info


def font(size, bold=True):
    f = 'C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf'
    return ImageFont.truetype(f, size)


def labelled(im, title, cap):
    pad_top = 80
    out = Image.new('RGB', (im.width, im.height + pad_top), hx(BG))
    out.paste(im, (0, pad_top))
    d = ImageDraw.Draw(out)
    d.fontmode = '1'   # 글자도 안티에일리어싱 없이
    d.text((16, 8), title, font=font(40), fill=hx('#f3cd6a'))
    d.text((16, 52), cap, font=font(17, False), fill=hx('#d8d4cc'))
    return out


def zoom(im, box, k):
    c = im.crop(box)
    return c.resize((c.width * k, c.height * k), Image.NEAREST)


def main():
    os.makedirs(os.path.join(OUT, 'crops'), exist_ok=True)
    panels = []
    for key, title, fl, cap in FLOORS:
        sc = tile_patch(fl)
        im = sc.image()
        im.save(os.path.join(OUT, f'tile_{key}.png'))
        zoom(im, (150, 40, 350, 170), 4).save(os.path.join(OUT, 'crops', f'tile_{key}_x4.png'))
        # 3×3 반복 검사: 한 칸 무늬를 3×3으로
        t3 = Scene(fl, 6, 6, pad=8, depth=0, top=0)   # 무늬 한 벌(2×2칸)을 3×3 반복
        t3.draw_floor()
        zoom(t3.image(), (0, 0, t3.W, t3.H), 4).save(os.path.join(OUT, 'crops', f'tile_{key}_3x3_x4.png'))
        dump_floor_src(fl, f'tile_{key}', 4, 4)
        panels.append(labelled(im, title, cap))
    lcaps = {
        'A': '반대 축 · 왼쪽 아래에서 오른쪽 위로 올라가며 왼→오 읽힘',
        'B': '지금 축 유지 · 아이소용 기하학 글꼴로 새로 그림',
        'C': '엠블럼 · 황동 팔각 테 + 안쪽 LED 선, 양끝 마름모',
    }
    lpanels = []
    for opt in 'ABC':
        sc, info = letter_patch(opt)
        im = sc.image()
        im.save(os.path.join(OUT, f'letter_{opt}.png'))
        zoom(im, (150, 80, 470, 260), 4).save(os.path.join(OUT, 'crops', f'letter_{opt}_x4.png'))
        dump_mask(info['mask'], os.path.join(OUT, 'src', f'letter_{opt}_mask.json'))
        print(opt, 'stray before', len(info['raw']), 'after', len(info['bad']))
        lpanels.append(labelled(im, '글자 ' + opt, lcaps[opt]))
    gap = 12
    row1w = sum(p.width for p in panels) + gap * 3
    row2w = sum(p.width for p in lpanels) + gap * 2
    W = max(row1w, row2w) + 32
    head = 70
    H = head + panels[0].height + gap * 2 + lpanels[0].height + 24
    sheet = Image.new('RGB', (W, H), hx(BG))
    d = ImageDraw.Draw(sheet)
    d.fontmode = '1'
    d.text((16, 12), '로비 바닥 · FLEXUS 글자 시안', font=font(36), fill=hx('#f6f2ea'))
    d.text((560, 26), '1배 원본 · 캐릭터는 맵과 같은 2배 · 글자 시안 바닥은 타일 1', font=font(16, False), fill=hx('#a8a39a'))
    x = 16
    for p in panels:
        sheet.paste(p, (x, head))
        x += p.width + gap
    x = 16
    y = head + panels[0].height + gap * 2
    for p in lpanels:
        sheet.paste(p, (x, y))
        x += p.width + gap
    sheet.save(os.path.join(OUT, 'contact_sheet_1x.png'))
    sheet.resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(OUT, 'contact_sheet_2x.png'))
    print('sheet', W, H)


if __name__ == '__main__':
    main()
