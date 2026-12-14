# -*- coding: utf-8 -*-
"""광산(채석장) 소품 도트 스프라이트 생성기.

실행: python tools/pixel/build-mine-props.py [--preview-dir DIR]
출력: public/assets/guild/px/mine_props/*.png + mine_props.json

좌표계는 tools/pixel/iso.mjs 와 같다.
  월드 단위: X(화면 오른쪽 아래), Y(왼쪽 아래), Z(위). 타일 1칸 = 16단위.
  화면: sx = ax + 2(X - Y), sy = ay + (X + Y) - Z. 바닥 타일 = 64x32 마름모.
  면 이름: top(윗면, 가장 밝음) / left(+Y를 보는 면, 중간) / right(+X를 보는 면, 어두움). 빛은 왼쪽 위.

모든 형태는 손으로 정한 좌표·그리드로 그린다. 노이즈·필터·축소 없음.
화면 픽셀 중심에서 거꾸로 월드 좌표를 구해 면을 채우므로(iso.mjs와 같은 방식) 계단이 2px씩 일정하다.
"""
import json
import math
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '../../public/assets/guild/px/mine_props'))
T = 16

# ───────────────────────── 팔레트 (재질별 램프, 어두움→밝음) ─────────────────────────
LINE = '#100c12'  # 맵 공용 외곽선(LINE2)
ROCK = ['#14161c', '#1f242d', '#2c333e', '#3b4451', '#4c5666', '#5f6b7d', '#768397', '#93a0b2', '#b9c4d1']
SAND = ['#17140f', '#26211a', '#3a3226', '#4f4533', '#665a42', '#7e7052', '#978865', '#b0a17b', '#c9bc96']
SOIL = ['#16100c', '#241a13', '#33261b', '#433225', '#55402f', '#6a513c', '#80654b']
WOOD = ['#1f140d', '#352215', '#4d321f', '#66432a', '#825738', '#a06f46', '#bf8d5a', '#d9ad76']
IRON = ['#121419', '#1f232b', '#323844', '#4a5260', '#67717f', '#8c96a3', '#b8c1cb', '#e3e8ee']
RUST = ['#2a130c', '#45200f', '#5f2e17', '#7e3f24', '#a2582f', '#c7774a', '#e09a68']
TEAL = ['#0b2c33', '#0f4a55', '#16707e', '#2fb8d0', '#7ff6ff', '#e8ffff']
GOLD = ['#3d2508', '#6e4710', '#a8701a', '#d9a32e', '#ffd36a', '#fff4b0']
RED = ['#2e0c0c', '#5a1716', '#8f2621', '#c8402f', '#ff6a5a', '#ffd0c8']
LAMP = ['#6a3010', '#b0561c', '#e08a2e', '#f8b048', '#ffd36a', '#fff4b0', '#fffbe6']
DARK = ['#050405', '#0a0908', '#110e0c', '#191512', '#221c18', '#2c241e']
ROPE = ['#3a2a18', '#5e4528', '#8a6a3e', '#b8925a', '#d8b47a']
CLOTH = ['#2e2417', '#4a3c28', '#6b5a3e', '#8e7a56', '#b09a70', '#cfba8e']
GROUND = ['#1f1813', '#2a2019', '#352920', '#3f3227', '#493a2d', '#534333', '#5f4d3b', '#6d5944']
PATHC = ['#2c2119', '#3d2e22', '#4f3c2b', '#5f4934', '#6e563e', '#7e6447', '#8f7352']
HAZ = ['#5a4008', '#b08a10', '#f2c230', '#ffe27a']  # 안전 노랑
ORANGE = ['#4a1c08', '#8a3412', '#d4591c', '#ff8a3a', '#ffc08a']  # 안전모·조끼 주황
WHITE = ['#6e7480', '#a9b0ba', '#d8dde3', '#f4f6f8']
GREEN = ['#0e2a1c', '#1d5a38', '#2f8f58', '#5fd08a', '#b6f5cc']  # 안전 표지 초록(비상구)
BLUE = ['#0c1a33', '#1c3a6a', '#2f63b0', '#5a9ae8', '#a8d0ff']


def hx(c):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


# ───────────────────────── 스프라이트 캔버스 (깊이 버퍼) ─────────────────────────
class Spr:
    """ax, ay = 월드 원점 (0,0,0) 의 캔버스 픽셀 위치(앵커)."""

    def __init__(self, W, H, ax, ay):
        self.W, self.H, self.ax, self.ay = W, H, ax, ay
        n = W * H
        self.c = [None] * n      # 색 문자열
        self.d = [-1e9] * n      # 깊이: X + Y + 2Z (클수록 앞)
        self.o = [0] * n         # 물체 id (다른 물체 경계에 구분선)
        self.ln = [None] * n     # 이 픽셀이 뒤에 깔릴 때 쓸 구분선 색(재질의 가장 어두운 색)
        self.f = [0] * n         # 플래그: 1=외곽선 제외, 2=구분선 제외

    def put(self, x, y, col, d, obj, ln=None, flag=0):
        if isinstance(col, tuple):
            col, flag = col
        if col is None or x < 0 or y < 0 or x >= self.W or y >= self.H:
            return
        k = y * self.W + x
        if d >= self.d[k]:
            self.c[k], self.d[k], self.o[k], self.ln[k], self.f[k] = col, d, obj, ln, flag

    def scr(self, X, Y, Z=0):
        return (self.ax + 2 * (X - Y), self.ay + X + Y - Z)

    def bbox(self, pts):
        xs = [self.scr(*p)[0] for p in pts]
        ys = [self.scr(*p)[1] for p in pts]
        return (max(0, int(math.floor(min(xs))) - 1), min(self.W - 1, int(math.ceil(max(xs))) + 1),
                max(0, int(math.floor(min(ys))) - 1), min(self.H - 1, int(math.ceil(max(ys))) + 1))

    def uv(self, px, py):
        return ((px + 0.5 - self.ax) / 2.0, py + 0.5 - self.ay)

    # ── 면 그리기 ──
    def face_left(self, y, x0, x1, z0, z1, shade, obj, ln=None, flag=0):
        """평면 Y=y (왼쪽 아래를 봄). shade(i, z, X, Z): i = 면의 화면 왼쪽 끝부터 픽셀 열, z = 높이 정수."""
        ztop = z1 if callable(z1) else (lambda X, _z=z1: _z)
        zmax = max(ztop(x0), ztop(x1 - 0.01)) if callable(z1) else z1
        bx0, bx1, by0, by1 = self.bbox([(x0, y, z0), (x1, y, z0), (x0, y, zmax), (x1, y, zmax)])
        for py in range(by0, by1 + 1):
            for px in range(bx0, bx1 + 1):
                u, v = self.uv(px, py)
                X = u + y
                Z = X + y - v
                if x0 <= X < x1 and z0 <= Z < ztop(X):
                    col = shade(int(math.floor(2 * (X - x0))), int(math.floor(Z)), X, Z)
                    self.put(px, py, col, X + y + 2 * Z, obj, ln, flag)

    def face_right(self, x, y0, y1, z0, z1, shade, obj, ln=None, flag=0):
        """평면 X=x (오른쪽 아래를 봄). i = 화면 왼쪽(Y=y1)부터 픽셀 열."""
        ztop = z1 if callable(z1) else (lambda Y, _z=z1: _z)
        zmax = max(ztop(y0), ztop(y1 - 0.01)) if callable(z1) else z1
        bx0, bx1, by0, by1 = self.bbox([(x, y0, z0), (x, y1, z0), (x, y0, zmax), (x, y1, zmax)])
        for py in range(by0, by1 + 1):
            for px in range(bx0, bx1 + 1):
                u, v = self.uv(px, py)
                Y = x - u
                Z = x + Y - v
                if y0 <= Y < y1 and z0 <= Z < ztop(Y):
                    col = shade(int(math.floor(2 * (y1 - Y))), int(math.floor(Z)), Y, Z)
                    self.put(px, py, col, x + Y + 2 * Z, obj, ln, flag)

    def face_top(self, z, x0, x1, y0, y1, shade, obj, ln=None, flag=0):
        """평면 Z=z. shade(X, Y) 실수 좌표."""
        bx0, bx1, by0, by1 = self.bbox([(x0, y0, z), (x1, y0, z), (x0, y1, z), (x1, y1, z)])
        for py in range(by0, by1 + 1):
            for px in range(bx0, bx1 + 1):
                u, v = self.uv(px, py)
                X = (u + v + z) / 2.0
                Y = (v + z - u) / 2.0
                if x0 <= X < x1 and y0 <= Y < y1:
                    self.put(px, py, shade(X, Y), X + Y + 2 * z, obj, ln, flag)

    def slope(self, a, b, c, x0, x1, y0, y1, shade, obj, ln=None, flag=0):
        """기울어진 윗면 Z = a + bX + cY (직사각형 x0..x1, y0..y1 위)."""
        zs = [a + b * X + c * Y for X in (x0, x1) for Y in (y0, y1)]
        bx0, bx1, by0, by1 = self.bbox([(X, Y, a + b * X + c * Y) for X in (x0, x1) for Y in (y0, y1)])
        for py in range(by0, by1 + 1):
            for px in range(bx0, bx1 + 1):
                u, v = self.uv(px, py)
                X = (v + a + (1 - c) * u) / (2 - b - c)
                Y = X - u
                if x0 <= X < x1 and y0 <= Y < y1:
                    Z = a + b * X + c * Y
                    self.put(px, py, shade(X, Y, Z), X + Y + 2 * Z, obj, ln, flag)
        return zs

    def box(self, x0, x1, y0, y1, z0, z1, mat, obj, top=None, left=None, right=None, ln=None, flag=0):
        """재질 램프 상자. mat = dict(top, left, right, hi, edge, line) 또는 shade 함수로 덮어쓰기."""
        m = mat
        ln = ln or m.get('line')

        def dtop(X, Y):
            if top:
                r = top(X, Y)
                if r:
                    return r
            if X >= x1 - 1 or Y >= y1 - 1:
                return m.get('hi', m['top'])
            return m['top']

        def dleft(i, z, X, Z):
            if left:
                r = left(i, z, X, Z)
                if r:
                    return r
            if X >= x1 - 0.5:
                return m.get('edge', m['left'])
            return m['left']

        def dright(i, z, Y, Z):
            if right:
                r = right(i, z, Y, Z)
                if r:
                    return r
            return m['right']

        self.face_top(z1, x0, x1, y0, y1, dtop, obj, ln, flag)
        self.face_left(y1, x0, x1, z0, z1, dleft, obj, ln, flag)
        self.face_right(x1, y0, y1, z0, z1, dright, obj, ln, flag)

    def cyl(self, cx, cy, r, z0, z1, shade, obj, ln=None, cap=None, flag=0):
        """세운 원기둥. r(z) 또는 상수. shade(theta_deg, z, X, Y, Z): theta 0 = +X 방향, 90 = +Y 방향."""
        rf = r if callable(r) else (lambda z, _r=r: _r)
        rmax = max(rf(z0), rf(z1), rf((z0 + z1) / 2))
        bx0, bx1, by0, by1 = self.bbox([(cx + dx, cy + dy, zz) for dx in (-rmax, rmax) for dy in (-rmax, rmax) for zz in (z0, z1)])
        for py in range(by0, by1 + 1):
            for px in range(bx0, bx1 + 1):
                u, v = self.uv(px, py)
                # 윗면 뚜껑
                if cap:
                    X = (u + v + z1) / 2.0
                    Y = (v + z1 - u) / 2.0
                    rr = rf(z1)
                    if (X - cx) ** 2 + (Y - cy) ** 2 <= rr * rr:
                        self.put(px, py, cap(X - cx, Y - cy, rr), X + Y + 2 * z1, obj, ln, flag)
                        continue
                # 옆면: 시선 Y=s, X=s+u, Z=2s+u-v. 반지름이 z에 따라 바뀌므로 두 번 다듬는다
                zg = (z0 + z1) / 2.0
                hit = None
                for _ in range(3):
                    rr = rf(min(max(zg, z0), z1))
                    A, B, C = 2.0, 2.0 * (u - cx - cy), (u - cx) ** 2 + cy ** 2 - rr * rr
                    disc = B * B - 4 * A * C
                    if disc < 0:
                        hit = None
                        break
                    s = (-B + math.sqrt(disc)) / (2 * A)
                    zg = 2 * s + u - v
                    hit = s
                if hit is None:
                    continue
                s = hit
                X, Y, Z = s + u, s, 2 * s + u - v
                if z0 <= Z < z1:
                    th = math.degrees(math.atan2(Y - cy, X - cx))
                    self.put(px, py, shade(th, int(math.floor(Z)), X, Y, Z), X + Y + 2 * Z, obj, ln, flag)

    def stamp(self, rows, pal, sx, sy, d, obj, ln=None, flag=0):
        """화면 공간 손그림 그리드. (sx, sy) = 그리드 왼쪽 위의 캔버스 픽셀. '.' 투명."""
        for j, r in enumerate(rows):
            for i, k in enumerate(r):
                if k in '. ':
                    continue
                if k not in pal:
                    raise KeyError('palette key %r missing (row %d: %s)' % (k, j, r))
                self.put(sx + i, sy + j, pal[k], d, obj, ln, flag)

    def stamp_at(self, rows, pal, X, Y, Z, hx_, hy_, obj, ln=None, flag=0, dz=0.0):
        """월드 점 (X,Y,Z)에 그리드의 기준점(hx_, hy_)을 맞춰 찍는다. 깊이는 그 점 기준(+dz)."""
        sx, sy = self.scr(X, Y, Z)
        self.stamp(rows, pal, int(round(sx)) - hx_, int(round(sy)) - hy_, X + Y + 2 * Z + dz, obj, ln, flag)

    def pix(self, x, y):
        if 0 <= x < self.W and 0 <= y < self.H:
            return self.c[y * self.W + x]
        return None

    # ── 마무리: 물체 사이 구분선 + 바깥 외곽선 ──
    def finish(self, outline=True, sep=True, line=LINE):
        W, H = self.W, self.H
        if sep:
            mark = []
            for y in range(H):
                for x in range(W):
                    k = y * W + x
                    if self.c[k] is None or self.ln[k] is None or self.f[k] & 2:
                        continue
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        q = (y + dy) * W + (x + dx)
                        if 0 <= x + dx < W and 0 <= y + dy < H and self.c[q] is not None and self.o[q] != self.o[k] \
                                and self.d[q] > self.d[k] + 1.5 and not (self.f[q] & 2):
                            mark.append(k)
                            break
            for k in mark:
                self.c[k] = self.ln[k]
        if outline:
            mark = []
            for y in range(H):
                for x in range(W):
                    k = y * W + x
                    if self.c[k] is None or self.f[k] & 1:
                        continue
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        xx, yy = x + dx, y + dy
                        if not (0 <= xx < W and 0 <= yy < H) or self.c[yy * W + xx] is None:
                            mark.append(k)
                            break
            for k in mark:
                self.c[k] = line
        return self

    def image(self):
        im = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0))
        px = im.load()
        for y in range(self.H):
            for x in range(self.W):
                c = self.c[y * self.W + x]
                if c:
                    px[x, y] = hx(c)
        return im


def trimmed(spr):
    """투명 여백을 잘라 (이미지, 앵커) 반환."""
    im = spr.image()
    bb = im.getbbox()
    if not bb:
        return im, (spr.ax, spr.ay)
    return im.crop(bb), (spr.ax - bb[0], spr.ay - bb[1])


def canvas_for(fx, fy, height, pad=4):
    """fx×fy 타일 발판 + 높이용 캔버스. 앵커 = 발판 원점 타일 마름모의 위 꼭짓점."""
    W = (fx + fy) * T * 2 + pad * 2
    H = (fx + fy) * T + height + pad * 2
    return Spr(W, H, fy * T * 2 + pad, height + pad)


def mat(R, top, left, right, hi=None, edge=None, line=None):
    return {'top': R[top], 'left': R[left], 'right': R[right], 'hi': R[hi if hi is not None else top],
            'edge': R[edge if edge is not None else left], 'line': R[line if line is not None else 0]}


# ───────────────────────── 절벽: 지층 면 설계 ─────────────────────────
# 면 공간 = (열 i, 높이 z). 열 32개가 타일 1칸 길이. 면에 가로로 그린 선은 화면에서 2:1 아이소 선이 된다.
# 수준(level): 0 깊은 틈, 1 그늘, 2 바탕, 3 밝은 턱, 4 반짝 모서리
CLIFF_H = 64
LV_LIT = {ROCK[0]: None}
FACE_RAMP = {  # (재질, 면) → 수준 0..4 의 램프 색
    ('rock', 'L'): [ROCK[1], ROCK[3], ROCK[4], ROCK[6], ROCK[7]],
    ('rock', 'R'): [ROCK[0], ROCK[1], ROCK[2], ROCK[4], ROCK[5]],
    ('sand', 'L'): [SAND[1], SAND[3], SAND[4], SAND[6], SAND[7]],
    ('sand', 'R'): [SAND[0], SAND[1], SAND[2], SAND[4], SAND[5]],
    ('slate', 'L'): [ROCK[1], ROCK[3], ROCK[5], ROCK[6], ROCK[8]],
    ('slate', 'R'): [ROCK[0], ROCK[2], ROCK[3], ROCK[4], ROCK[6]],
    ('soil', 'L'): [SOIL[0], SOIL[2], SOIL[3], SOIL[5], SOIL[6]],
    ('soil', 'R'): [SOIL[0], SOIL[1], SOIL[2], SOIL[4], SOIL[5]],
}
# 띠: (z0, z1, 재질, 종류). rock = 덩어리 바위, lam = 얇은 사암 결, cap = 흙 갓
BANDS = [(0, 6, 'rock', 'rock'), (6, 22, 'rock', 'rock'), (22, 31, 'sand', 'rock'), (31, 47, 'rock', 'rock'),
         (47, 61, 'slate', 'rock'), (61, 64, 'soil', 'cap')]
# 변형별 금(이음매): (열, 꺾임[(띠 바닥에서 높이, 열 이동)]) — 비스듬히 꺾여 내려가는 자연 균열.
# 규칙: 첫 금 열 >= 4, 마지막 금 열 <= 25 → 타일 경계 열은 늘 바탕색이라 어떤 변형끼리 붙여도 이음매가 없다.
JOINTS = {
    'a': [[(7, []), (16, []), (23, [])], [(8, [(6, 1), (12, 1)]), (20, [(9, -1)])], [(15, [(4, 1)])], [(6, [(6, 1), (12, 1)]), (17, [(9, -1)])], [(13, [(7, -1)])], []],
    'b': [[(6, []), (12, []), (19, [])], [(13, [(6, -1), (12, -1)]), (24, [])], [(5, []), (18, [(5, 1)])], [(12, [(8, 1)]), (24, [(5, -1), (11, -1)])], [(20, [(9, 1)])], []],
    'c': [[(5, []), (14, []), (25, [])], [(5, [(7, 1)]), (17, [(4, 1), (10, 1)])], [(10, [(3, -1)]), (22, [])], [(9, [(10, -1)]), (21, [(6, 1)])], [(7, [(5, 1), (10, 1)])], []],
    'd': [[(9, []), (15, []), (21, [])], [(11, [(9, -1)]), (25, [(5, -1)])], [(16, [(4, -1)])], [(4, [(7, 1)]), (15, [(5, 1), (12, 1)])], [(17, [(6, 1)])], []],
}
# 안쪽 블록(첫 금과 둘째 금 사이)의 윗변 높이 조정 (띠 번호 → -1/-2 = 낮춤)
BLOCK_TOP = {'a': {1: -1, 4: -2}, 'b': {3: -2, 2: -1}, 'c': {1: -2, 3: -1, 2: -1}, 'd': {3: -1, 4: -2}}
LAMS = {'a': [(2, 18, 29)], 'b': [(2, 7, 16)], 'c': [(2, 12, 20)], 'd': [(2, 2, 12)]}


def strata_levels(variants, H=CLIFF_H):
    """variants: 타일마다 변형 이름 목록. 반환 lv[z][i] = (재질, 수준 0..4)."""
    n = len(variants) * 32
    lv = [[None] * n for _ in range(H)]
    for bi, (z0, z1, m, kind_b) in enumerate(BANDS):
        if z0 >= H:
            continue
        z1 = min(z1, H)
        joints, lams, tops = [], [], {}
        for t, vn in enumerate(variants):
            js = JOINTS[vn][bi]
            for (j, zig) in js:
                joints.append((t * 32 + j, zig))
            if len(js) >= 2 and bi in BLOCK_TOP[vn]:
                tops[t * 32 + js[0][0]] = BLOCK_TOP[vn][bi]
            for (b_, i0, i1) in LAMS.get(vn, []):
                if b_ == bi or (bi == 4 and b_ == 2):
                    lams.append((t * 32 + i0, t * 32 + i1))
        joints.sort()

        def jcol(j, zig, z):
            c = j
            for (zr, dc) in zig:
                if z - z0 >= zr:
                    c += dc
            return c
        for z in range(z0, z1):
            cols = [(jcol(j, zig, z), j) for (j, zig) in joints]
            for i in range(n):
                if kind_b == 'cap':
                    lv[z][i] = ('soil', 0 if z == z0 else 3 if z == z1 - 1 else 2)
                    continue
                left = [c for c in cols if c[0] <= i]
                right = [c for c in cols if c[0] > i]
                lc, lj = left[-1] if left else (None, None)
                rc = right[0][0] if right else None
                dl = i - lc if lc is not None else 99
                dr = rc - i if rc is not None else 99
                top = z1 - 1 + (tops.get(lj, 0) if lj is not None else 0)
                if kind_b == 'lam':
                    if z == z0 or dl == 0:
                        L = 0
                    elif z == top:
                        L = 4 if dl <= 2 else 3
                    elif z == z0 + 2 and any(a <= i < b for a, b in lams):
                        L = 1
                    elif z == z0 + 1 or dr == 1:
                        L = 1
                    else:
                        L = 2
                    lv[z][i] = (m, L)
                    continue
                if z == z0 or dl == 0 or z > top:
                    L = 0
                elif m == 'sand' and z == z0 + 4 and dl > 1 and dr > 1 and not any(a <= i < b for a, b in lams):
                    L = 1  # 사암 층리(끊긴 곳 = lams 구간)
                elif m == 'sand' and z == z0 + 5 and dl > 1 and dr > 1 and not any(a <= i < b for a, b in lams):
                    L = 3
                elif m == 'slate' and (z - z0) in (4, 9) and dl > 1 and dr > 1 and not any(a <= i < b for a, b in lams if (z - z0) == 4) and not any(a <= i < b for a, b in [(c - 3, c + 4) for c, _ in cols] if (z - z0) == 9 and False):
                    L = 1  # 점판암 결
                elif m == 'slate' and (z - z0) in (5, 10) and dl > 1 and dr > 2:
                    L = 3 if (dl <= 6) else 2
                elif z == top:
                    L = 1 if dl == 1 else 0 if dr == 1 else 4 if dl <= 4 else 3
                elif z == top - 1:
                    L = 3 if dl <= 7 and dr > 1 else 1 if dr == 1 else 2
                elif dr == 1:
                    L = 0 if z == z0 + 1 else 1
                elif dl <= 2:
                    L = 3
                elif dr == 2 or z == z0 + 1:
                    L = 1
                else:
                    L = 2
                lv[z][i] = (m, L)
    for i in range(n):  # 바닥과 닿는 두 줄은 그늘
        for z in range(0, 2):
            mm, LL = lv[z][i]
            lv[z][i] = (mm, min(LL, 1))
    return lv


# ── 바위 덩어리 면 (v2): 손으로 그은 틈(crevice)·금(crack) 선 → 국소 규칙으로 덩어리마다 빛/그늘 ──
# 덩어리 = 틈으로 갈린 영역. 빛은 왼쪽 위: 윗변 반짝, 왼변 밝음, 오른변·아랫변 그늘, 왼쪽 위 삼각 면이 밝은 면.
BANDS = [(0, 24, 'rock', 'rock'), (24, 44, 'sand', 'rock'), (44, 61, 'slate', 'rock'), (61, 64, 'soil', 'cap')]
BAND_FRONT = [16, 13.5, 11, 11]   # 띠마다 앞면 위치. 위로 갈수록 물러나 채석장 계단(벤치)이 된다
for _m, _c in (('rock', ROCK[5]), ('sand', SAND[5]), ('slate', ROCK[5])):
    FACE_RAMP[('chip' + _m, 'L')] = [_c] * 5
    FACE_RAMP[('chip' + _m, 'R')] = [_c] * 5
# 띠마다 모든 변형이 같은 '경계 틈' (타일 경계를 비스듬히 건넌다) → 어떤 변형끼리 붙여도 이음매 없음
SHARED = {
    0: [('C', [(31, -1), (31, 8), (33, 12), (33, 25)])],
    1: [('C', [(29, -1), (29, 9)]), ('C', [(24, 9), (29, 10), (37, 11)]), ('C', [(36, 11), (36, 21)])],
    2: [('C', [(33, -1), (33, 7), (31, 11), (31, 18)])],
}
# 변형별 틈(C)·금(k): 띠 바닥 기준 (열, 높이) 꺾은선. 열 4..26 안에서만.
ROCKPATHS = {
    'a': {0: [('C', [(14, -1), (14, 6), (12, 10), (12, 25)]), ('C', [(12, 13), (19, 15), (25, 15)]),
              ('k', [(19, 4), (23, 6)]), ('k', [(4, 17), (7, 18)])],
          1: [('C', [(4, 7), (26, 9)]), ('C', [(8, 14), (24, 15)]), ('C', [(16, 9), (16, 14)]), ('C', [(11, -1), (11, 7)]), ('k', [(18, 3), (23, 4)])],
          2: [('C', [(17, -1), (17, 5), (19, 9), (19, 18)]), ('C', [(5, 7), (11, 9), (17, 9)]), ('k', [(22, 9), (25, 11)])]},
    'b': {0: [('C', [(9, -1), (9, 9), (11, 13), (11, 25)]), ('C', [(20, -1), (20, 4), (22, 8), (22, 25)]), ('C', [(11, 15), (16, 16), (22, 16)]),
              ('k', [(4, 4), (6, 5)]), ('k', [(14, 6), (16, 7)])],
          1: [('C', [(3, 5), (22, 7)]), ('C', [(10, 12), (27, 14)]), ('C', [(20, 7), (19, 12)]), ('k', [(5, 15), (9, 16)])],
          2: [('C', [(11, -1), (11, 6), (9, 10), (9, 18)]), ('C', [(22, -1), (22, 8), (24, 12), (24, 18)]), ('k', [(14, 6), (18, 8)])]},
    'c': {0: [('C', [(18, -1), (18, 8), (16, 12), (16, 25)]), ('C', [(4, 11), (10, 12), (16, 14)]), ('k', [(22, 12), (25, 14)]), ('k', [(9, 3), (12, 4)])],
          1: [('C', [(6, 9), (25, 11)]), ('C', [(4, 15), (15, 16)]), ('C', [(14, -1), (14, 9)]), ('k', [(17, 4), (22, 5)])],
          2: [('C', [(14, -1), (14, 7), (16, 11), (16, 18)]), ('C', [(16, 6), (23, 8), (26, 8)]), ('k', [(5, 9), (8, 10)])]},
    'd': {0: [('C', [(11, -1), (11, 5), (13, 9), (13, 25)]), ('C', [(13, 12), (18, 13), (24, 15)]), ('C', [(24, -1), (24, 15)]),
              ('k', [(5, 14), (8, 15)])],
          1: [('C', [(5, 6), (18, 8)]), ('C', [(12, 13), (26, 15)]), ('C', [(18, 8), (18, 13)]), ('k', [(4, 16), (9, 17)])],
          2: [('C', [(8, -1), (8, 9), (10, 13), (10, 18)]), ('C', [(21, -1), (21, 5), (23, 9), (23, 18)]), ('k', [(13, 8), (17, 10)])]},
}
ROOTS = {'a': [(6, 3), (21, 2)], 'b': [(13, 2), (25, 3)], 'c': [(9, 2), (19, 3)], 'd': [(4, 3), (16, 2)]}  # (열, 길이)


def _line(p0, p1):
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    out = []
    while True:
        out.append((x0, y0))
        if x0 == x1 and y0 == y1:
            return out
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def rock_levels(variants, H=CLIFF_H):
    """variants: 타일마다 변형 이름. 반환 lv[z][i] = (재질, 수준 0..4).
    양옆에 같은 변형을 한 칸씩 덧대 계산(경계 틈 덕분에 이웃 변형과 무관 — check_tiling 으로 검증)."""
    vv = [variants[0]] + list(variants) + [variants[-1]]
    n = len(vv) * 32
    lv = [[None] * n for _ in range(H)]
    for bi, (z0, z1, m, kb) in enumerate(BANDS):
        hgt = z1 - z0
        if kb == 'cap':
            for z in range(z0, min(z1, H)):
                for i in range(n):
                    lv[z][i] = ('soil', 0 if z == z0 else 3 if z == z1 - 1 else 2)
            continue
        kind = [[None] * n for _ in range(hgt)]   # None 단단함, 'C' 틈, 'k' 금
        for t, vn in enumerate(vv):
            for (tp, pts) in SHARED[bi] + ROCKPATHS[vn][bi]:
                for k in range(len(pts) - 1):
                    for (i, zr) in _line(pts[k], pts[k + 1]):
                        ii = i + t * 32
                        if 0 <= zr < hgt and 0 <= ii < n:
                            if kind[zr][ii] != 'C':
                                kind[zr][ii] = tp

        def solid(i, zr):
            return 0 <= zr < hgt and 0 <= i < n and kind[zr][i] != 'C'

        def run(i, zr, di, dz, cap):
            k = 0
            while k < cap and solid(i + di * (k + 1), zr + dz * (k + 1)):
                k += 1
            return k
        for zr in range(hgt):
            for i in range(n):
                kd = kind[zr][i]
                if kd == 'C':
                    lv[z0 + zr][i] = (m, 0)
                    continue
                if kd == 'k':
                    lv[z0 + zr][i] = (m, 1)
                    continue
                up, dn = not solid(i, zr + 1), not solid(i, zr - 1)
                lf, rt = not solid(i - 1, zr), not solid(i + 1, zr)
                du, dd = run(i, zr, 0, 1, 6), run(i, zr, 0, -1, 6)
                dl, dr = run(i, zr, -1, 0, 5), run(i, zr, 1, 0, 3)
                if up and zr == hgt - 1 and (lf or rt) and bi < len(BANDS) - 2:
                    lv[z0 + zr][i] = ('chip' + m, 0)    # 덩어리 위 모서리를 깎아 둥글게(선반 색)
                    continue
                if up:
                    L = 1 if rt else 4 if dl <= 5 and not (dr <= 1) else 3
                elif dn:
                    L = 1 if zr > 0 else 1
                elif rt:
                    L = 1
                elif lf:
                    L = 3
                elif du == 1:
                    L = 3 if dr >= 2 else 2
                elif du + dl <= 5:
                    L = 3
                elif dd + dr <= 2:
                    L = 1
                else:
                    L = 2
                # 재질 결: 사암은 가는 층리, 점판암은 촘촘한 결 (덩어리 안쪽만)
                if L == 2 and m == 'sand' and zr in (6, 13) and dl >= 3 and dr >= 2:
                    L = 1
                if L == 2 and m == 'sand' and zr in (7, 14) and dl >= 3 and dr >= 2:
                    L = 3
                if L == 2 and m == 'slate' and zr in (5, 10) and dl >= 2 and dr >= 2 and ((i % 32) // 7) % 3 != 1:
                    L = 1
                lv[z0 + zr][i] = (m, L)
    # 흙 갓 아래로 늘어진 뿌리
    zc = BANDS[-1][0]
    for t, vn in enumerate(vv):
        for (ci, ln_) in ROOTS.get(vn, []):
            for k in range(1, ln_ + 1):
                i = t * 32 + ci + (1 if k == ln_ and ln_ > 2 else 0)
                if 0 <= zc - k < H:
                    lv[zc - k][i] = ('soil', 1)
    for i in range(n):  # 바닥과 닿는 두 줄은 그늘
        for z in range(0, 2):
            mm, LL = lv[z][i]
            if not mm.startswith('chip'):
                lv[z][i] = (mm, min(LL, 1))
    return [row[32:-32] for row in lv]


def check_tiling():
    vs = list(ROCKPATHS)
    single = {v: rock_levels([v]) for v in vs}
    bad = []
    for v1 in vs:
        for v2 in vs:
            pair = rock_levels([v1, v2])
            for z in range(CLIFF_H):
                if pair[z][:32] != single[v1][z] or pair[z][32:] != single[v2][z]:
                    bad.append((v1, v2, z))
                    break
    return bad


strata_levels = rock_levels


def lv_paint(lv, edits):
    """손으로 찍는 면 그림: edits = [(i, z, rows, legend)], rows 는 위→아래. legend: 문자 → (재질, 수준) 또는 색."""
    out = {}
    for (i0, z0, rows, legend) in edits:
        h = len(rows)
        for j, r in enumerate(rows):
            for k, ch in enumerate(r):
                if ch in '. ':
                    continue
                out[(i0 + k, z0 + (h - 1 - j))] = legend[ch]
    return out


# 절벽 윗면(흙 고원): 손으로 놓은 돌·흙 덩이. 마름모 안쪽에만 두어 이음매가 없다.
PEB = {  # 화면 공간 작은 돌
    's1': ['.ab.', 'abbc', '.cd.'],
    's2': ['.aab.', 'abbbc', '.cdd.'],
    's3': ['ab', 'cd'],
    'clod': ['.ee.', 'efff', '.ff.'],
}
PEB_PAL = {'a': ROCK[7], 'b': ROCK[6], 'c': ROCK[4], 'd': ROCK[2], 'e': SOIL[5], 'f': SOIL[2]}
TOP_DECOR = {  # (화면 dx, dy: 타일 위 꼭짓점 기준, 이름)
    'a': [(-14, 9, 's2'), (6, 14, 's3'), (-4, 20, 'clod'), (14, 8, 's1')],
    'b': [(-20, 13, 's1'), (2, 7, 'clod'), (10, 17, 's2')],
    'c': [(-8, 10, 's1'), (12, 13, 'clod'), (-2, 19, 's3'), (-18, 14, 's3')],
    'd': [(4, 9, 's2'), (-12, 16, 's3'), (16, 15, 's1')],
}


SHELF = {  # 선반 윗면 색 (재질별: 앞 끝 밝은 줄, 안쪽)
    'rock': (ROCK[6], ROCK[5]), 'sand': (SAND[6], SAND[5]), 'slate': (ROCK[7], ROCK[5]), 'soil': (SOIL[5], SOIL[4]),
}
TUFT = {  # 마른 풀(손그림, 화면 공간). 앵커 = 뿌리 가운데 아래
    't1': ['a...a.', 'b.a.b.', '.bbb.a', 'cbbbbc'],
    't2': ['..a..', 'a.b.a', '.bbb.', 'cbbbc'],
    't3': ['.a.', 'aba', 'cbc'],
}
TUFT_PAL = {'a': SAND[8], 'b': SAND[6], 'c': SOIL[2]}
# 고원 장식: (X, Y 월드 단위, 그림) — 변형별. 타일 가장자리 2단위 안쪽에만
PLATEAU = {
    'a': [(4, 4, 's2'), (10, 7, 't1'), (7, 2, 's3')],
    'b': [(11, 3, 's1'), (5, 6, 't2'), (3, 3, 'clod')],
    'c': [(6, 5, 't3'), (12, 4, 's2'), (9, 9, 's3')],
    'd': [(9, 5, 'clod'), (4, 8, 't1'), (12, 8, 's1')],
}
ROOTS = {'a': [(5, 3), (22, 2)], 'b': [(13, 2), (27, 3)], 'c': [(9, 2)], 'd': [(4, 3), (18, 2), (25, 2)]}  # (열, 길이)


# 절벽 광맥 그림(면 공간 32열 x 64행, 아래→위 z). 이음매(열 0..3, 28..31)는 비워 둔다.
VEIN_GOLD = [  # 금맥: 바위 틈을 따라 위로 갈라지는 굵은 줄기 + 덩이(면 공간, 위→아래)
    '..........gg.......',
    '.........gGd.......',
    '.........gGd....gg.',
    '........gGGd...gGd.',
    '........gGd...gGd..',
    '.......gGGd..gGd...',
    '.......gGd..gGd....',
    '......gGGdggGd.....',
    '......gGGGGGd......',
    '.....gGGWGGd.......',
    '.....gGGGGd........',
    '....gGGd...........',
    '....gGd............',
    '...gGGd............',
    '...gGd.............',
    '..gGd..............',
    '..gd...............',
]
RED_CHUNK = ['.rr.', 'rRRr', 'rRrd', '.dd.']
TEAL_FLECK = ['.T', 'tT', 'td']


def cliff_ore_paint(kind):
    """광맥 면 그림: {(면, 열, z): 색}. 왼(L) 면은 밝게, 오른(R) 면은 한 단 어둡게."""
    def put(out, rows, i0, z0, legend):
        h = len(rows)
        for j, r in enumerate(rows):
            for k, ch in enumerate(r):
                if ch in '. ':
                    continue
                for face in ('L', 'R'):
                    out[(face, i0 + k, z0 + (h - 1 - j))] = legend[ch][0 if face == 'L' else 1]
    out = {}
    G = {'g': (GOLD[2], GOLD[1]), 'G': (GOLD[4], GOLD[3]), 'W': (GOLD[5], GOLD[4]), 'd': (ROCK[1], ROCK[0])}
    put(out, VEIN_GOLD, 6, 3, G)
    put(out, RED_CHUNK, 20, 30, {'r': (RED[2], RED[1]), 'R': (RED[4], RED[3]), 'd': (SAND[1], SAND[0])})
    put(out, TEAL_FLECK, 10, 48, {'t': (TEAL[2], TEAL[1]), 'T': (TEAL[5], TEAL[4]), 'd': (ROCK[1], ROCK[0])})
    return out


def cliff_crystal(s, kind, H=CLIFF_H):
    """바위 띠에 박힌 빛나는 결정 무더기 + 빛 점."""
    glows = []
    spots = {'x': [(8.5, 16.0)], 'y': [(16.0, 7.5)], 'outer': [(16.0, 6.0)], 'inner': []}[kind]
    for (X, Y) in spots:
        s.stamp_at(CRYSTAL_BIG, TEAL_PAL, X, Y, 1, 7, 14, 90, dz=40)
        glows.append({'gx': round(X / 16, 3), 'gy': round(Y / 16, 3), 'z': 8, 'r': 28, 'c': '127,246,255'})
    # 위 점판암 띠의 작은 결정
    sm = {'x': [(4.0, 11.0)], 'y': [(11.0, 12.0)], 'outer': [(4.0, 11.0)], 'inner': [(13.5, 11.0)]}[kind]
    for (X, Y) in sm:
        s.stamp_at(CRYSTAL_SMALL, TEAL_PAL, X, Y, 46, 3, 6, 91, dz=40)
        glows.append({'gx': round(X / 16, 3), 'gy': round(Y / 16, 3), 'z': 49, 'r': 12, 'c': '127,246,255'})
    s.glows = glows
    return s


def cliff_variant(kind, name):
    """name: 'a','b' 맨 바위 / 'ore' 광맥(c 바탕) / 'crystal' 결정 무더기(d 바탕)."""
    if name == 'ore':
        s = cliff_piece(kind, 'c', extra=lambda v: cliff_ore_paint(kind))
        s.glows = []
        return s
    if name == 'crystal':
        return cliff_crystal(cliff_piece(kind, 'd'), kind)
    s = cliff_piece(kind, name)
    s.glows = []
    return s


def cliff_piece(kind, variant='a', H=CLIFF_H, extra=None, n=1):
    """kind: 'x' (X축으로 이어짐, +Y 면 노출), 'y' (Y축, +X 면 노출),
    'outer' (+X, +Y 모두 노출: 볼록 모서리/줄 끝), 'inner' (오목 모서리: 대각선에만 바닥)."""
    s = canvas_for(1, 1, H + 24)
    OBJ = 1
    lv = strata_levels([variant], H)
    paint = extra(variant) if extra else {}
    bands = BANDS

    def col_L(X):
        return min(31, max(0, int(math.floor(2 * X))))

    def col_R(Y):
        return min(31, max(0, int(math.floor(2 * (16 - Y)))))

    def face_sh(face, seam_lo, seam_hi, corner=False):
        def sh(_i, z, a, Z):
            i = col_L(a) if face == 'L' else col_R(a)
            v = paint.get((face, i, z), paint.get((i, z)))
            if v is None:
                m, L = lv[z][i]
                if corner and L == 2 and ((face == 'L' and i >= 30) or (face == 'R' and i <= 1)):
                    L = 3 if face == 'L' else 1
                v = FACE_RAMP[(m, face)][L]
            elif isinstance(v, tuple):
                v = FACE_RAMP[(v[0], face)][v[1]]
            flag = 1 if (seam_lo(a) or seam_hi(a)) and z > 0 else 0
            return (v, flag)
        return sh
    no = lambda a: False
    for bi, (z0, z1, m, kb) in enumerate(bands):
        f = BAND_FRONT[bi]
        fn = BAND_FRONT[bi + 1] if bi + 1 < len(bands) else 0
        lnc = ROCK[1] if m != 'soil' else SOIL[1]
        if kind == 'x':
            s.face_left(f, 0, 16, z0, z1, face_sh('L', lambda a: a < 0.5, lambda a: a >= 15.5), OBJ, lnc)
        elif kind == 'y':
            s.face_right(f, 0, 16, z0, z1, face_sh('R', lambda a: a < 0.5, lambda a: a >= 15.5), OBJ, lnc)
        elif kind == 'outer':
            s.face_left(f, 0, f, z0, z1, face_sh('L', lambda a: a < 0.5, no, True), OBJ, lnc)
            s.face_right(f, 0, f, z0, z1, face_sh('R', lambda a: a < 0.5, no, True), OBJ, lnc)
        else:  # inner: L자 띠. 앞면 조각은 (f..16) 구간만
            if f < 16:
                s.face_left(f, f, 16, z0, z1, face_sh('L', no, lambda a: a >= 15.5), OBJ, lnc)
                s.face_right(f, f, 16, z0, z1, face_sh('R', no, lambda a: a >= 15.5), OBJ, lnc)
        # 선반(이 띠의 윗면 중 다음 띠보다 앞으로 나온 부분)
        if bi + 1 < len(bands) and fn < f:
            hi, base = SHELF[m]

            def shelf(X, Y, f=f, hi=hi, base=base):
                front = (kind in ('x', 'outer', 'inner') and Y >= f - 1) or (kind in ('y', 'outer', 'inner') and X >= f - 1)
                return (hi if front else base, 1)
            if kind == 'x':
                s.face_top(z1, 0, 16, fn, f, shelf, OBJ, lnc, 1)
            elif kind == 'y':
                s.face_top(z1, fn, f, 0, 16, shelf, OBJ, lnc, 1)
            elif kind == 'outer':
                s.face_top(z1, 0, f, fn, f, shelf, OBJ, lnc, 1)
                s.face_top(z1, fn, f, 0, fn, shelf, OBJ, lnc, 1)
            else:
                s.face_top(z1, fn, 16, fn, f, shelf, OBJ, lnc, 1)
                s.face_top(z1, fn, f, f, 16, shelf, OBJ, lnc, 1)
    # 고원 윗면(흙)
    fT = BAND_FRONT[len(bands) - 1]

    def plateau(X, Y):
        flag = 0
        if kind == 'x' and (X < 1 or X >= 15):
            flag = 1
        if kind == 'y' and (Y < 1 or Y >= 15):
            flag = 1
        if kind == 'outer' and (X < 1 or Y < 1):
            flag = 1
        if kind == 'inner' and (X >= 15 or Y >= 15):
            flag = 1
        lip = (kind in ('x', 'outer') and Y >= fT - 1) or (kind in ('y', 'outer') and X >= fT - 1)
        return (SOIL[5] if lip else SOIL[4], flag)
    if kind == 'x':
        s.face_top(H, 0, 16, 0, fT, plateau, OBJ, SOIL[1])
    elif kind == 'y':
        s.face_top(H, 0, fT, 0, 16, plateau, OBJ, SOIL[1])
    elif kind == 'outer':
        s.face_top(H, 0, fT, 0, fT, plateau, OBJ, SOIL[1])
    else:
        s.face_top(H, 0, 16, 0, fT, plateau, OBJ, SOIL[1])
        s.face_top(H, 0, fT, fT, 16, plateau, OBJ, SOIL[1])
    # 흙 갓에서 늘어진 뿌리(면 위 1px 줄)
    for (ci, ln_) in ROOTS.get(variant, []):
        for face in (('L',) if kind == 'x' else ('R',) if kind == 'y' else ('L', 'R') if kind == 'outer' else ()):
            pass
    # 고원 장식
    for (X, Y, nm) in PLATEAU.get(variant, []):
        if kind in ('x', 'outer') and Y > fT - 3:
            continue
        if kind in ('y', 'outer') and X > fT - 3:
            continue
        rows = PEB.get(nm) or TUFT[nm]
        pal = PEB_PAL if nm in PEB else TUFT_PAL
        s.stamp_at(rows, pal, X, Y, H, len(rows[0]) // 2, len(rows) - 1, OBJ, flag=2, dz=0.5)
    return s


# ───────────────────────── 방향 대리자: 한 번 설계해 두 축으로 ─────────────────────────
class Ori:
    """설계 좌표 (a = 길이 방향, b = 깊이(앞쪽이 큼), z).
    swap=False: X=a, Y=b → 앞면 = +Y 면(밝은 left 면). swap=True: X=b, Y=a → 앞면 = +X 면(어두운 right 면, 화면 좌우 반전)."""

    def __init__(self, spr, swap):
        self.s, self.sw = spr, swap

    def front_lit(self):
        return 'R' if self.sw else 'L'

    def side_lit(self):
        return 'L' if self.sw else 'R'

    def front(self, b, a0, a1, z0, z1, shade, obj, ln=None, flag=0):
        """shade(a, z, face) : face = 'L' 또는 'R' (실제 조명)."""
        if not self.sw:
            self.s.face_left(b, a0, a1, z0, z1, lambda i, z, X, Z: shade(X, z, 'L'), obj, ln, flag)
        else:
            self.s.face_right(b, a0, a1, z0, z1, lambda i, z, Y, Z: shade(Y, z, 'R'), obj, ln, flag)

    def side(self, a, b0, b1, z0, z1, shade, obj, ln=None, flag=0):
        """길이 방향 +a 를 보는 면. shade(b, z, face)."""
        if not self.sw:
            self.s.face_right(a, b0, b1, z0, z1, lambda i, z, Y, Z: shade(Y, z, 'R'), obj, ln, flag)
        else:
            self.s.face_left(a, b0, b1, z0, z1, lambda i, z, X, Z: shade(X, z, 'L'), obj, ln, flag)

    def top(self, z, a0, a1, b0, b1, shade, obj, ln=None, flag=0):
        """shade(a, b)."""
        if not self.sw:
            self.s.face_top(z, a0, a1, b0, b1, lambda X, Y: shade(X, Y), obj, ln, flag)
        else:
            self.s.face_top(z, b0, b1, a0, a1, lambda X, Y: shade(Y, X), obj, ln, flag)

    def box(self, a0, a1, b0, b1, z0, z1, m, obj, front=None, side=None, top=None, ln=None, flag=0, notop=False):
        """m: dict top/front/side/hi/edge (이미 조명이 정해진 색) 대신 램프 R과 인덱스를 받는다: m = (R, top, lit, shade, hi)."""
        R, it, il, ish, ihi = m
        lnc = ln or R[0]

        def ft(a, z, face):
            if front:
                r = front(a, z, face)
                if r:
                    return r
            # 앞쪽 세로 모서리 하이라이트는 밝은 면의 오른쪽 끝(설계상 a1 쪽, 반전 시 a0 쪽)
            lit = face == 'L'
            base = R[il] if lit else R[ish]
            edge_a = a >= a1 - 0.5 if not self.sw else False
            return R[min(il + 1, len(R) - 1)] if (lit and edge_a) else base

        def sd(bb, z, face):
            if side:
                r = side(bb, z, face)
                if r:
                    return r
            lit = face == 'L'
            edge_b = bb >= b1 - 0.5 if self.sw else False
            return R[min(il + 1, len(R) - 1)] if (lit and edge_b) else (R[il] if lit else R[ish])

        def tp(a, bb):
            if top:
                r = top(a, bb)
                if r:
                    return r
            if bb >= b1 - 1 or a >= a1 - 1:
                return R[ihi]
            return R[it]
        if not notop:
            self.top(z1, a0, a1, b0, b1, tp, obj, lnc, flag)
        self.front(b1, a0, a1, z0, z1, ft, obj, lnc, flag)
        self.side(a1, b0, b1, z0, z1, sd, obj, lnc, flag)

    def stamp_at(self, rows, pal, a, b, z, hx_, hy_, obj, ln=None, flag=0, dz=0.0):
        X, Y = (b, a) if self.sw else (a, b)
        self.s.stamp_at(rows, pal, X, Y, z, hx_, hy_, obj, ln, flag, dz)

    def cyl(self, ca, cb, r, z0, z1, shade, obj, ln=None, cap=None, flag=0):
        X, Y = (cb, ca) if self.sw else (ca, cb)
        self.s.cyl(X, Y, r, z0, z1, shade, obj, ln, cap, flag)


def in_poly(x, y, pts):
    ins = False
    n = len(pts)
    for k in range(n):
        x1, y1 = pts[k]
        x2, y2 = pts[(k + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            ins = not ins
    return ins


def grid_lookup(rows, i, j):
    """rows 위→아래 그리드에서 (열 i, 행 j) 문자. 밖이면 None."""
    if 0 <= j < len(rows) and 0 <= i < len(rows[j]):
        ch = rows[j][i]
        return None if ch in '. ' else ch
    return None


# ───────────────────────── 공용 손그림 조각 ─────────────────────────
WOODR = (WOOD, 5, 4, 2, 6)        # Ori.box 용 (램프, 윗면, 밝은 면, 그늘 면, 하이라이트)
WOODDK = (WOOD, 4, 3, 1, 5)
IRONR = (IRON, 5, 4, 2, 6)
ROCKR = (ROCK, 6, 4, 2, 7)
LANTERN = [  # 매단 등불 7x13 (o 외곽, I 쇠, W 심지 빛, Y 노랑, A 호박, h 쇠 하이라이트)
    '...o...',
    '..oho..',
    '...o...',
    '.ooooo.',
    'oIhhIIo',
    '.oWYAo.',
    '.oWYAo.',
    '.oYYAo.',
    '.oAAAo.',
    'oIhIIIo',
    '.ooooo.',
    '...o...',
]
LANTERN_PAL = {'o': LINE, 'I': IRON[3], 'h': IRON[5], 'W': LAMP[6], 'Y': LAMP[4], 'A': LAMP[2]}
WARN_SIGN = [  # 노란 삼각 경고판 11x10
    '.....o.....',
    '....oho....',
    '....ohyo...',
    '...ohykyo..',
    '...ohkkyo..',
    '..ohykkyyo.',
    '..ohykkyyo.',
    '.ohyyyyyyyo',
    '.ohyykkyyyo',
    'ooooooooooo',
]
WARN_PAL = {'o': LINE, 'h': HAZ[3], 'y': HAZ[2], 'k': '#241c10'}
CRYSTAL_BIG = [  # 빛나는 청록 결정 무더기 15x16 (o 외곽, w 반짝, h 밝은 면, c 본색, C 그늘, D 깊은 그늘)
    '.......o.......',
    '......owo......',
    '......ohCo.....',
    '..o...ohCo.....',
    '.owo..ohcCo..o.',
    '.ohCo.ohcCo.owo',
    '.ohcCoohcCo.ohC',
    '.ohcCohwcCDoohC',
    'ohccCohccCDohcC',
    'ohccCohccCDohcC',
    'ohccCDhccCDohcD',
    'occCCDhcCCDocCD',
    '.ocCDDccCDDocDo',
    '.oCCDDcCCDDoDDo',
    '..oooooooooooo.',
]
CRYSTAL_SMALL = [
    '..o....',
    '.owo.o.',
    '.ohCowo',
    'ohcCohC',
    'ohcCDcC',
    'occDocD',
    '.ooooo.',
]
TEAL_PAL = {'o': LINE, 'w': TEAL[5], 'h': TEAL[4], 'c': TEAL[3], 'C': TEAL[2], 'D': TEAL[1]}
GOLD_PAL = {'o': LINE, 'w': GOLD[5], 'h': GOLD[4], 'c': GOLD[3], 'C': GOLD[2], 'D': GOLD[1]}
RED_PAL = {'o': LINE, 'w': RED[5], 'h': RED[4], 'c': RED[3], 'C': RED[2], 'D': RED[1]}
PICK_SIGN = [  # 간판 그림: 엇갈린 곡괭이 + 보석 (판 앞면에 붙음, 열=a, 행 위→아래)
    '.ii..........ii.',
    'iIIi........iIIi',
    '.iIIi......iIIi.',
    '...iIi....iIi...',
    '....wwi..iww....',
    '.....ww..ww.....',
    '......wwww......',
    '......wwww......',
    '.....ww..ww.....',
    '....ww....ww....',
]
PICK_SIGN_PAL = {'i': IRON[2], 'I': IRON[6], 'w': WOOD[6]}
GEM_ICON = [  # 간판 보석 13x10
    '...ooooooo...',
    '..ohhwccCCo..',
    '.ohhwwccCCDo.',
    'ohhhwccccCCDo',
    'oDDDDDDDDDDDo',
    '.ohhcccCCDDo.',
    '..ohhccCCDo..',
    '...ohcCCDo...',
    '....ohcDo....',
    '.....oDo.....',
]


def fade_idx(b, stops=(12, 9, 6, 3)):
    """터널 깊이 단계: 0(입구) .. 4(완전 어둠)."""
    for k, t in enumerate(stops):
        if b >= t:
            return k
    return 4


def portal(swap=False):
    """광산 입구 4칸(길이) x 1칸(깊이). 설계: a = 길이, b = 깊이(16이 앞).
    입구 가운데 = a 40 (3번째 타일 가운데) → 그 타일 열에 레일 조각(축 방향)을 이어 놓으면 된다."""
    H = CLIFF_H
    s = canvas_for(1, 4, H + 64) if swap else canvas_for(4, 1, H + 64)
    o = Ori(s, swap)
    V = ['a', 'c', 'b', 'd']
    LV = [strata_levels([v], H) for v in V]
    OA0, OA1, ZT = 30, 50, 54          # 터널 구멍
    RAILS = (36, 43)                  # 레일 a 위치(타일 2 안 4, 11)
    ROCK_O, FRAME_O, LINTEL_O, IN_O, DECO_O = 1, 2, 3, 4, 5

    def col(a):
        t = min(3, max(0, int(a // 16)))
        la = a - 16 * t
        c = int(math.floor(2 * (16 - la))) if swap else int(math.floor(2 * la))
        return t, min(31, max(0, c))

    glow_px = {}  # 결정 광맥(면 위): (타일, 열, z)
    for (t, c, z, k) in [(0, 18, 27, 'c'), (0, 19, 27, 'h'), (0, 20, 26, 'c'), (0, 16, 28, 'C'), (0, 22, 25, 'C'), (0, 23, 24, 'c'),
                         (0, 12, 33, 'C'), (0, 13, 34, 'c'), (0, 25, 23, 'C')]:
        glow_px[(t, c if not swap else 31 - c, z)] = k

    def rock_front(a, z, face, z_from=0):
        if OA0 <= a < OA1 and z < ZT:
            return None
        t, c = col(a)
        k = glow_px.get((t, c, z))
        if k:
            return {'c': TEAL[3], 'h': TEAL[4], 'C': TEAL[2]}[k]
        m, L = LV[t][z][c]
        return FACE_RAMP[(m, face)][L]
    # 바위 띠 + 선반. 맨 아래 띠는 입구 둘레(a 22..58)만 13.5 로 파여 들어가 나무 틀이 앞으로 나온다
    RA0, RA1, RB = 22, 58, BAND_FRONT[1]
    for bi, (z0, z1, m, kb) in enumerate(BANDS):
        f = BAND_FRONT[bi]
        fn = BAND_FRONT[bi + 1] if bi + 1 < len(BANDS) else 0
        lnc = ROCK[1] if m != 'soil' else SOIL[1]
        sh = lambda a, z, face: (rock_front(a, z, face), 1 if (a < 0.5 or a >= 63.5) and z > 0 else 0)
        if bi == 0:
            o.front(f, 0, RA0, z0, z1, sh, ROCK_O, lnc)
            o.front(f, RA1, 64, z0, z1, sh, ROCK_O, lnc)
            o.front(RB, RA0, RA1, z0, z1, sh, ROCK_O, lnc)

            def wall(bb, z, face):
                c = int(2 * (16 - bb)) + 26 if not swap else int(2 * bb) - 6
                mm, L = LV[1][z][max(0, min(31, c))]
                return FACE_RAMP[(mm, face)][min(L, 2)]
            o.side(RA0, RB, f, z0, z1, wall, ROCK_O, lnc)
            hi, base = SHELF[m]
            for (sa0, sa1) in ((0, RA0), (RA1, 64)):
                o.top(z1, sa0, sa1, fn, f, lambda a, b, f=f, hi=hi, base=base: (hi if b >= f - 1 else base, 1), ROCK_O, lnc, 1)
            continue
        o.front(f, 0, 64, z0, z1, sh, ROCK_O, lnc)
        if bi + 1 < len(BANDS) and fn < f:
            hi, base = SHELF[m]
            o.top(z1, 0, 64, fn, f, lambda a, b, f=f, hi=hi, base=base, z1=z1: None if (OA0 <= a < OA1 and z1 < ZT) else (hi if b >= f - 1 else base, 1), ROCK_O, lnc, 1)
    # 언덕(입구 위로 솟은 바위 둔덕): 두 층. 앞면은 절벽 바위 무늬를 다시 씀
    TIERS = [(16, 60, 1, 10, 64, 78, 26)]
    for (a0, a1, b0, b1, z0, z1, lz) in TIERS:
        def tf(a, z, face, z0=z0, lz=lz):
            t, c = col(a)
            m, L = LV[t][min(H - 1, z - z0 + lz)][c]
            if z == z0:
                L = 0
            return FACE_RAMP[(m if m != 'soil' else 'rock', face)][L]

        def ts(bb, z, face, z0=z0, lz=lz):
            c = int(2 * bb) % 32
            m, L = LV[1][min(H - 1, z - z0 + lz)][c]
            return FACE_RAMP[(m if m != 'soil' else 'rock', face)][max(0, L - 1) if face == 'L' else L]
        o.front(b1, a0, a1, z0, z1, tf, ROCK_O, ROCK[1])
        o.side(a1, b0, b1, z0, z1, ts, ROCK_O, ROCK[0])
        o.top(z1, a0, a1, b0, b1, lambda a, b, b1=b1, a1=a1: SOIL[5] if (b >= b1 - 1 or a >= a1 - 1) else SOIL[4], ROCK_O, SOIL[1])
    # 언덕 아래 고원(언덕이 없는 양 끝)
    fT = BAND_FRONT[-1]
    o.top(H, 0, 64, 0, fT, lambda a, b: (SOIL[5] if b >= fT - 1 else SOIL[4], 1 if (a < 1 or a >= 63) else 0), ROCK_O, SOIL[1])

    # ── 터널 안 ──
    FLOOR_F = [GROUND[3], GROUND[2], DARK[5], DARK[3], DARK[1]]
    WALL_F_R = [ROCK[2], ROCK[1], DARK[4], DARK[2], DARK[0]]
    WALL_F_L = [ROCK[3], ROCK[2], DARK[5], DARK[3], DARK[0]]

    def tfloor(a, b):
        k = fade_idx(b)
        # 안쪽 등불 아래 따뜻한 빛 웅덩이
        if (a - 40) ** 2 + ((b - 8) * 2) ** 2 < 30 and k <= 2:
            return PATHC[3] if k <= 1 else PATHC[2]
        tie = (b % 4) < 1.5 and 33.5 <= a < 46.5
        if tie:
            return [WOOD[2], WOOD[1], DARK[5], DARK[3], DARK[1]][k]
        return FLOOR_F[k]
    o.top(0, OA0, OA1, 0, 16, tfloor, IN_O, DARK[1], 2)
    o.side(OA0, 0, 16, 0, ZT, lambda b, z, face: (WALL_F_L if face == 'L' else WALL_F_R)[fade_idx(b)] if not (z % 9 == 0 and fade_idx(b) < 2) else (ROCK[1] if face == 'R' else ROCK[2]), IN_O, DARK[0], 2)
    o.front(0.01, OA0, OA1, 0, ZT, lambda a, z, face: DARK[0], IN_O, DARK[0], 2)
    # 레일(안→밖으로 이어짐)
    for ra in RAILS:
        def rtop(a, b):
            return [IRON[6], IRON[4], IRON[3], DARK[4], DARK[1]][fade_idx(b)]

        def rside(b, z, face):
            return [IRON[3], IRON[2], DARK[4], DARK[2], DARK[0]][fade_idx(b)]
        o.top(1.5, ra, ra + 1, 0, 16, rtop, IN_O + 10, DARK[0], 2)
        o.side(ra + 1, 0, 16, 0, 1.5, rside, IN_O + 10, DARK[0], 2)
        o.front(16, ra, ra + 1, 0, 1.5, lambda a, z, face: IRON[4], IN_O + 10, DARK[0], 2)
    # 안쪽 받침틀 2벌(깊을수록 어둡게)
    for bset in (9.5, 4.5):
        k = fade_idx(bset)
        R = WOOD
        sh = max(0, 4 - k * 1)

        def wd(a=None, z=None, face=None, k=k):
            return [WOOD[4], WOOD[2], DARK[5], DARK[3], DARK[1]][k] if face == 'L' else [WOOD[2], WOOD[1], DARK[4], DARK[2], DARK[0]][k]
        for (pa0, pa1) in ((OA0, OA0 + 2), (OA1 - 2, OA1)):
            o.front(bset, pa0, pa1, 0, ZT - 4, lambda a, z, face: wd(face=face), IN_O + 1, DARK[0], 2)
            o.side(pa1, bset - 1.5, bset, 0, ZT - 4, lambda b, z, face: wd(face='R' if face == 'L' else 'R'), IN_O + 1, DARK[0], 2)
        o.front(bset, OA0, OA1, ZT - 6, ZT - 2, lambda a, z, face: wd(face=face) if z != ZT - 6 else [WOOD[1], WOOD[0], DARK[2], DARK[1], DARK[0]][k], IN_O + 1, DARK[0], 2)
    # 터널 안 작은 등불(첫 받침틀에 매달림)
    o.stamp_at(['.o.', 'oho', 'oWo', 'oAo', '.o.'], {'o': LINE, 'h': IRON[4], 'W': LAMP[6], 'A': LAMP[3]}, 40, 9.4, ZT - 7, 1, 0, IN_O + 2, flag=2)

    # ── 나무 틀 ──
    def post_front(a, z, face, a0=None):
        return None

    def grain_front(a0):
        def f(a, z, face):
            c = int(2 * (a - a0)) if not swap else int(2 * (a0 + 4 - a))
            if c == 2 and (5 <= z < 18 or 26 <= z < 44):
                return WOOD[3] if face == 'L' else WOOD[1]
            if c == 5 and 12 <= z < 30:
                return WOOD[3] if face == 'L' else WOOD[1]
            if z in (2, 3) and face:  # 밑동 쇠띠
                return IRON[4] if face == 'L' else IRON[2]
            return None
        return f
    for (pa0, pa1) in ((26, 30), (50, 54)):
        o.box(pa0, pa1, 12, 16, 0, ZT, WOODR, FRAME_O, front=grain_front(pa0))
        o.box(pa0 - 1, pa1 + 1, 11.5, 16, 0, 3, ROCKR, FRAME_O + 20)   # 받침돌
    # 버팀대(무릎 가새): 앞 평면 위 사다리꼴
    for (pts, lit) in (([(30, 38), (30, 43.5), (35, 54), (38.5, 54)], True), ([(50, 38), (50, 43.5), (45, 54), (41.5, 54)], False)):
        def brace(a, z, face, pts=pts):
            if not in_poly(a, z + 0.5, pts):
                return None
            # 윗변(빛 받는 쪽) 한 줄 밝게
            if not in_poly(a, z + 1.5, pts):
                return WOOD[6] if face == 'L' else WOOD[4]
            if not in_poly(a, z - 0.5, pts):
                return WOOD[2] if face == 'L' else WOOD[1]
            return WOOD[4] if face == 'L' else WOOD[2]
        o.front(15, 30, 50, 38, ZT, brace, FRAME_O + 5, WOOD[1])
    # 인방(가로보) + 안전 줄무늬 + 덧판
    def lintel_front(a, z, face):
        if z <= ZT + 3:   # 노랑·검정 안전 줄무늬(화면에서 45도)
            c = int(2 * a) if not swap else int(2 * (64 - a))
            on = (c // 4) % 2 == 0
            if face == 'L':
                return (HAZ[3] if z == ZT + 3 else HAZ[2]) if on else '#2a2218'
            return (HAZ[2] if z == ZT + 3 else HAZ[1]) if on else '#1e1812'
        if z == ZT + 5 and 25 <= a < 55 and int(a) % 7 != 3:
            return WOOD[3] if face == 'L' else WOOD[1]
        return None

    def lintel_side(b, z, face):  # 나뭇결 마구리(나이테)
        if 12.5 <= b < 14.5 and ZT + 2 <= z < ZT + 5:
            return WOOD[2] if face == 'R' else WOOD[3]
        return WOOD[5] if face == 'L' else WOOD[3]
    o.box(23, 57, 11, 16, ZT, ZT + 7, WOODR, LINTEL_O, front=lintel_front, side=lintel_side)
    o.box(21, 59, 10.5, 15, ZT + 7, ZT + 10, WOODDK, LINTEL_O + 1)
    # 쇠 볼트(인방·기둥 만나는 곳)
    for ba in (27.5, 51.5):
        o.stamp_at(['ab', 'bc'], {'a': IRON[7], 'b': IRON[4], 'c': IRON[2]}, ba + 0.5, 16, ZT + 4, 0, 1, LINTEL_O, flag=2, dz=1)
    # 간판(언덕 앞면에 못질)
    def sign_front(a, z, face):
        i = int(2 * (a - 31)) if not swap else int(2 * (49 - a))
        j = 77 - z            # 위→아래 행 (판 z 66..78)
        lit = face == 'L'
        if j == 0:
            return WOOD[6] if lit else WOOD[4]
        if j == 11:
            return WOOD[2] if lit else WOOD[1]
        if i <= 0:
            return WOOD[6] if lit else WOOD[4]
        if i >= 35:
            return WOOD[3] if lit else WOOD[1]
        if j == 6 and not (9 <= i < 26):
            return WOOD[4] if lit else WOOD[2]   # 판자 이음
        return WOOD[5] if lit else WOOD[3]
    o.box(31, 49, 11.5, 13, 66, 78, WOODR, DECO_O, front=sign_front)
    o.stamp_at(GEM_ICON, dict(TEAL_PAL, o=WOOD[1]), 40, 13, 72, 6, 5, DECO_O, flag=2, dz=20)
    for na in (32, 48):
        o.stamp_at(['a'], {'a': IRON[6]}, na + 0.25, 13, 76.5, 0, 0, DECO_O, flag=2, dz=1)
        o.stamp_at(['a'], {'a': IRON[6]}, na + 0.25, 13, 67.5, 0, 0, DECO_O, flag=2, dz=1)
    # 매단 등불: 인방 오른쪽 끝 쇠 팔
    o.box(55, 58, 14.5, 15.5, ZT - 1, ZT, IRONR, DECO_O + 1)
    o.stamp_at(LANTERN, LANTERN_PAL, 57.5, 15.5, ZT - 1, 3, 0, DECO_O + 2, flag=0, dz=4)
    # 안전 경고판(왼쪽, 짧은 기둥 위)
    o.stamp_at(WARN_SIGN, WARN_PAL, 15, 16, 30, 5, 9, DECO_O + 4, dz=2)
    # 바위에 박힌 빛나는 결정 무더기
    o.stamp_at(CRYSTAL_BIG, TEAL_PAL, 9, 16, 22, 7, 14, DECO_O + 5, dz=1)
    o.stamp_at(CRYSTAL_SMALL, TEAL_PAL, 4, 14.5, 40, 3, 6, DECO_O + 6, dz=1)
    # 언덕 꼭대기 깃발(재미)
    o.box(52, 53, 4, 5, 78, 96, IRONR, DECO_O + 7)
    o.stamp_at(['oooooo..', 'otttttoo', 'otTTTTto', 'otttto..', 'ooo.....'], {'o': LINE, 't': TEAL[3], 'T': GOLD[4]}, 53, 5, 95, 0, 0, DECO_O + 8, dz=1)
    s.glows = [glow_at(o, 57.5, 15.5, ZT - 7, 10, '255,240,190'), glow_at(o, 57.5, 15.5, ZT - 8, 36, '255,160,70'),
               glow_at(o, 40, 9.4, ZT - 9, 22, '255,190,110'),
               glow_at(o, 9, 16.5, 28, 26, '127,246,255'), glow_at(o, 4, 15, 43, 12, '127,246,255')]
    return s


# ───────────────────────── 다면체(깎인 바위·결정) ─────────────────────────
LIGHT = (0.35, 0.6, 1.0)
_LN = math.sqrt(sum(c * c for c in LIGHT))
LIGHT = tuple(c / _LN for c in LIGHT)


def _sub(p, q):
    return (p[0] - q[0], p[1] - q[1], p[2] - q[2])


def _cross(p, q):
    return (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])


def _dot(p, q):
    return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]


def hull_faces(pts):
    """볼록 껍질 면: [(법선(단위), d, 꼭짓점 목록(볼록 다각형 순서))]."""
    n = len(pts)
    planes = []
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                nv = _cross(_sub(pts[j], pts[i]), _sub(pts[k], pts[i]))
                ln = math.sqrt(_dot(nv, nv))
                if ln < 1e-6:
                    continue
                nv = (nv[0] / ln, nv[1] / ln, nv[2] / ln)
                d = _dot(nv, pts[i])
                side = [_dot(nv, p) - d for p in pts]
                if all(v <= 1e-6 for v in side):
                    pass
                elif all(v >= -1e-6 for v in side):
                    nv, d = (-nv[0], -nv[1], -nv[2]), -d
                else:
                    continue
                if any(abs(_dot(nv, q[0]) - 1) < 1e-6 and abs(d - q[1]) < 1e-6 for q in planes):
                    continue
                on = [p for p in pts if abs(_dot(nv, p) - d) < 1e-6]
                cx = sum(p[0] for p in on) / len(on)
                cy = sum(p[1] for p in on) / len(on)
                cz = sum(p[2] for p in on) / len(on)
                e1 = _sub(on[0], (cx, cy, cz))
                l1 = math.sqrt(_dot(e1, e1)) or 1
                e1 = (e1[0] / l1, e1[1] / l1, e1[2] / l1)
                e2 = _cross(nv, e1)
                on.sort(key=lambda p: math.atan2(_dot(_sub(p, (cx, cy, cz)), e2), _dot(_sub(p, (cx, cy, cz)), e1)))
                planes.append((nv, d, on))
    return planes


def poly_render(spr, pts, shade, obj, ln=None, flag=0):
    """볼록 다면체를 면마다 평평하게 칠한다. shade(밝기 0..1, X, Y, Z, 면 번호, 법선) → 색."""
    for fi, (nv, d, on) in enumerate(hull_faces(pts)):
        den = nv[0] + nv[1] + 2 * nv[2]
        if den <= 1e-4:
            continue
        sp = [spr.scr(*p) for p in on]
        bx0, bx1 = int(math.floor(min(q[0] for q in sp))) - 1, int(math.ceil(max(q[0] for q in sp))) + 1
        by0, by1 = int(math.floor(min(q[1] for q in sp))) - 1, int(math.ceil(max(q[1] for q in sp))) + 1
        I = max(0.0, _dot(nv, LIGHT))
        for py in range(max(0, by0), min(spr.H, by1 + 1)):
            for px in range(max(0, bx0), min(spr.W, bx1 + 1)):
                if not in_poly(px + 0.5, py + 0.5, sp):
                    continue
                u, v = spr.uv(px, py)
                s_ = (d - nv[0] * u - nv[2] * (u - v)) / den
                X, Y, Z = s_ + u, s_, 2 * s_ + u - v
                spr.put(px, py, shade(I, X, Y, Z, fi, nv), X + Y + 2 * Z, obj, ln, flag)


def lvl(I, cuts=(0.3, 0.45, 0.62, 0.8)):
    k = 0
    for c in cuts:
        if I >= c:
            k += 1
    return k


def crystal_pts(base, axis, length, r, sides=6, tip=0.45, twist=0.0):
    """뾰족한 결정 기둥 꼭짓점: base(밑 가운데), axis(방향), 길이, 반지름."""
    al = math.sqrt(_dot(axis, axis))
    ax_ = (axis[0] / al, axis[1] / al, axis[2] / al)
    tmp = (0, 0, 1) if abs(ax_[2]) < 0.9 else (1, 0, 0)
    e1 = _cross(ax_, tmp)
    l1 = math.sqrt(_dot(e1, e1))
    e1 = (e1[0] / l1, e1[1] / l1, e1[2] / l1)
    e2 = _cross(ax_, e1)
    pts = []
    body = length * (1 - tip)
    for k in range(sides):
        t = 2 * math.pi * k / sides + twist
        off = (e1[0] * math.cos(t) * r + e2[0] * math.sin(t) * r, e1[1] * math.cos(t) * r + e2[1] * math.sin(t) * r,
               e1[2] * math.cos(t) * r + e2[2] * math.sin(t) * r)
        pts.append((base[0] + off[0], base[1] + off[1], base[2] + off[2]))
        pts.append((base[0] + off[0] + ax_[0] * body, base[1] + off[1] + ax_[1] * body, base[2] + off[2] + ax_[2] * body))
    pts.append((base[0] + ax_[0] * length, base[1] + ax_[1] * length, base[2] + ax_[2] * length))
    return pts


def ramp_shade(R, idx):
    """밝기 수준(0..4) → 램프 색 인덱스 표."""
    def f(I, X, Y, Z, fi, nv):
        return R[idx[lvl(I)]]
    return f


ROCK_SH = ramp_shade(ROCK, [2, 3, 4, 5, 7])
ROCK_SH_WARM = ramp_shade(SAND, [2, 3, 4, 6, 7])
TEAL_SH = ramp_shade(TEAL, [1, 2, 3, 4, 5])
GOLD_SH = ramp_shade(GOLD, [1, 2, 3, 4, 5])
RED_SH = ramp_shade(RED, [1, 2, 3, 4, 5])


def boulder_pts(cx, cy, rx, ry, h, seed_rot=0.0, squash=(1.0, 0.85, 0.55)):
    """둥글게 깎인 바위 꼭짓점(손으로 잡은 비율). 바닥 고리, 허리 고리, 어깨 고리, 꼭대기 면."""
    pts = []
    rings = [(0.0, 1.0, 8, 0.0), (0.45, squash[0] * 1.02, 7, 0.4), (0.8, squash[1] * 0.78, 6, 0.9), (1.0, squash[2] * 0.6, 4, 0.3)]
    jit = [1.0, 0.86, 1.08, 0.93, 1.04, 0.9, 1.1, 0.95]
    for (zf, rf, n, ph) in rings:
        for k in range(n):
            t = 2 * math.pi * k / n + ph + seed_rot
            j = jit[(k + int(seed_rot * 7)) % len(jit)]
            pts.append((cx + math.cos(t) * rx * rf * j, cy + math.sin(t) * ry * rf * j, h * zf))
    return pts


# ───────────────────────── 광석 바위 3종 ─────────────────────────
def ore_rock(kind):
    s = canvas_for(1, 1, 48)
    rot = {'teal': 0.2, 'gold': 0.9, 'red': 1.6}[kind]
    H_ = {'teal': 12, 'gold': 17, 'red': 15}[kind]
    rock = boulder_pts(8, 8.2, 5.4, 5.0, H_, seed_rot=rot, squash=(1.0, 0.92, 0.75))
    RSH = ramp_shade(ROCK, [1, 3, 4, 5, 6])
    if kind == 'gold':
        def sh(I, X, Y, Z, fi, nv):
            c = 12.0 + (1.0 if X + Y > 17 else 0) + (1.0 if X + Y > 20.5 else 0)
            if abs(0.6 * X - 0.5 * Y + Z - c) < 0.55:
                return GOLD[[2, 2, 3, 4, 5][lvl(I)]]
            return RSH(I, X, Y, Z, fi, nv)
        poly_render(s, rock, sh, 1, ROCK[1])
        for k, (cx, cy, cz, r) in enumerate([(9.0, 12.4, 5.0, 1.9), (12.2, 9.6, 8.5, 1.7), (9.4, 9.6, 15.0, 1.8), (12.6, 6.4, 4.0, 1.4), (6.0, 11.6, 11.0, 1.4), (11.4, 11.8, 1.2, 1.2)]):
            nug = [(x, y, z + cz - r * 0.5) for (x, y, z) in boulder_pts(cx, cy, r, r * 0.9, r * 1.4, seed_rot=k * 0.7, squash=(1, 0.85, 0.6))]
            poly_render(s, nug, GOLD_SH, 10 + k, GOLD[1])
    else:
        poly_render(s, rock, RSH, 1, ROCK[1])
    CUT = (0.12, 0.3, 0.45, 0.62)
    if kind == 'teal':
        sh = lambda I, X, Y, Z, fi, nv: TEAL[[1, 2, 3, 4, 5][lvl(I, CUT)]]
        for k, (b, ax_, ln_, r) in enumerate([((6.6, 6.8, 7.0), (-0.1, -0.12, 1), 11, 1.0), ((8.0, 8.0, 7.0), (0.0, 0.04, 1), 25, 1.75),
                                              ((6.2, 9.4, 6.0), (-0.14, 0.05, 1), 16, 1.3), ((10.4, 7.4, 6.0), (0.14, -0.04, 1), 14, 1.2),
                                              ((9.4, 10.0, 7.5), (0.06, 0.1, 1), 8, 1.0)]):
            poly_render(s, crystal_pts(b, ax_, ln_, r, sides=6, tip=0.33, twist=k * 0.5), sh, 10 + k, TEAL[0])
    if kind == 'red':
        sh = lambda I, X, Y, Z, fi, nv: RED[[1, 2, 3, 4, 5][lvl(I, CUT)]]
        for k, (b, ax_, ln_, r) in enumerate([((8.2, 9.2, 10.0), (0.08, 0.2, 1), 13, 2.2), ((11.0, 7.8, 8.0), (0.35, 0.05, 1), 9.5, 1.7),
                                              ((5.8, 10.4, 7.5), (-0.2, 0.3, 1), 9, 1.6), ((9.8, 12.0, 5.0), (0.15, 0.5, 1), 6.5, 1.3)]):
            poly_render(s, crystal_pts(b, ax_, ln_, r, sides=4, tip=0.28, twist=0.4 + k * 0.3), sh, 10 + k, RED[0])
    return s


ORE_GLOW = {'teal': [(0.55, 0.6, 14, 22, '127,246,255')], 'gold': [(0.55, 0.55, 8, 14, '255,211,106')],
            'red': [(0.55, 0.6, 11, 16, '255,106,90')]}


# ───────────────────────── 레일 ─────────────────────────
# 궤간: 레일 가운데가 타일 안 4.5 와 11.5 (길이 방향 축과 직각). 침목은 4단위 간격.
RAIL_B = ((4.0, 5.0), (11.0, 12.0))
TIE = (WOOD[2], WOOD[1], WOOD[3])      # 침목 윗면, 옆, 밝은 모서리


def _tie_top(a, b):
    return WOOD[3] if b >= 13 else WOOD[2]


def rail_straight(swap=False):
    s = canvas_for(1, 1, 8)
    o = Ori(s, swap)
    for k in range(4):
        a0 = k * 4 + 1
        o.box(a0, a0 + 2, 2.5, 13.5, 0, 1, (WOOD, 2, 2, 1, 3), 2 + k, flag=2)
    for (b0, b1) in RAIL_B:
        o.top(2, 0, 16, b0, b1, lambda a, b: (IRON[6] if b < (b0 + b1) / 2 + 0.01 else IRON[5], 1 if a < 0.5 or a >= 15.5 else 0), 1, IRON[1], 2)
        o.front(b1, 0, 16, 0, 2, lambda a, z, face: (IRON[3] if z == 1 else IRON[2], 1 if a < 0.5 or a >= 15.5 else 0), 1, IRON[1], 2)
    return s


def _arc_shade(cx, cy, rings, col_fn):
    def f(X, Y):
        r = math.hypot(X - cx, Y - cy)
        for (r0, r1) in rings:
            if r0 <= r < r1:
                return col_fn(r, r0, r1, X, Y)
        return None
    return f


def rail_curve(corner):
    """corner = (cx, cy) ∈ {(0,0),(16,0),(0,16),(16,16)}: 그 모서리를 중심으로 도는 1/4 원 — X=cx 변과 Y=cy 변을 잇는다."""
    cx, cy = corner
    s = canvas_for(1, 1, 8)
    # 침목(부채꼴로 놓인 판)
    for k in range(5):
        th = (k + 0.5) * (math.pi / 2) / 5

        def tie(X, Y, th=th):
            dx, dy = abs(X - cx), abs(Y - cy)
            r = math.hypot(dx, dy)
            if not (2.5 <= r < 13.5):
                return None
            ang = math.atan2(dy, dx)
            if abs(ang - th) * r < 1.0:
                return WOOD[3] if abs(ang - th) * r > 0.5 and r > 12.5 else WOOD[2]
            return None
        s.face_top(1, 0, 16, 0, 16, tie, 2 + k, WOOD[1], 2)
        s.face_top(0.5, 0, 16, 0, 16, lambda X, Y, tie=tie: WOOD[1] if tie(X, Y) else None, 2 + k, WOOD[0], 2)
    rings = [(4.0, 5.0), (11.0, 12.0)]

    def rtop(X, Y):
        r = math.hypot(X - cx, Y - cy)
        for (r0, r1) in rings:
            if r0 <= r < r1:
                edge = X < 0.5 or X >= 15.5 or Y < 0.5 or Y >= 15.5
                return (IRON[6] if r < (r0 + r1) / 2 else IRON[5], 1 if edge else 0)
        return None

    def rside(X, Y):
        r = math.hypot(X - cx, Y - cy)
        for (r0, r1) in rings:
            if r0 - 0.3 <= r < r1 + 0.3:
                edge = X < 0.5 or X >= 15.5 or Y < 0.5 or Y >= 15.5
                return (IRON[3], 1 if edge else 0)
        return None
    s.face_top(1, 0, 16, 0, 16, rside, 1, IRON[1], 2)
    s.face_top(2, 0, 16, 0, 16, rtop, 1, IRON[1], 2)
    return s


def _curve_into(s, corner, obj=40):
    cx, cy = corner
    rings = [(4.0, 5.0), (11.0, 12.0)]

    def edge(X, Y):
        return X < 0.5 or X >= 15.5 or Y < 0.5 or Y >= 15.5

    def rtop(X, Y):
        r = math.hypot(X - cx, Y - cy)
        for (r0, r1) in rings:
            if r0 <= r < r1:
                return (IRON[6] if r < (r0 + r1) / 2 else IRON[5], 1 if edge(X, Y) else 0)
        return None

    def rside(X, Y):
        r = math.hypot(X - cx, Y - cy)
        for (r0, r1) in rings:
            if r0 - 0.3 <= r < r1 + 0.3:
                return (IRON[3], 1 if edge(X, Y) else 0)
        return None
    s.face_top(1, 0, 16, 0, 16, rside, obj, IRON[1], 2)
    s.face_top(2, 0, 16, 0, 16, rtop, obj, IRON[1], 2)


def rail_switch(swap=False):
    """곧은 선로(길이 방향) + 1/4 곡선 갈림(rail_curve 와 같은 모양) + 전철기 손잡이.
    swap=False: X 방향 직선 + X=0 변 → Y=16 변 곡선(corner (0,16)). swap=True: Y 방향 직선 + Y=0 변 → X=16 변 곡선(corner (16,0))."""
    s = canvas_for(1, 1, 22)
    o = Ori(s, swap)
    for k in range(4):
        a0 = k * 4 + 1
        o.box(a0, a0 + 2, 2.5, 13.5, 0, 1, (WOOD, 2, 2, 1, 3), 2 + k, flag=2)
    for (b0, b1) in RAIL_B:
        o.top(2, 0, 16, b0, b1, lambda a, b: (IRON[6] if b < (b0 + b1) / 2 + 0.01 else IRON[5], 1 if a < 0.5 or a >= 15.5 else 0), 1, IRON[1], 2)
        o.front(b1, 0, 16, 0, 2, lambda a, z, face: (IRON[3] if z == 1 else IRON[2], 1 if a < 0.5 or a >= 15.5 else 0), 1, IRON[1], 2)
    _curve_into(s, (16, 0) if swap else (0, 16))
    # 전철기 손잡이(뒤쪽 끝, a 12..15 / b 0..2)
    o.box(12, 15, 0.3, 2.2, 0, 3, (IRON, 4, 3, 2, 5), 8)
    o.box(13.2, 13.8, 1.0, 1.5, 3, 13, (IRON, 5, 4, 2, 6), 9)
    o.stamp_at(['.rr.', 'rRRr', 'rRrr', '.rr.'], {'r': RED[2], 'R': RED[4]}, 13.5, 1.25, 14, 2, 2, 9, dz=2)
    o.stamp_at(['hy', 'yk'], {'h': HAZ[3], 'y': HAZ[2], 'k': HAZ[0]}, 15, 2.2, 2, 0, 1, 8, flag=2, dz=1)
    return s


# ───────────────────────── 광차(광석 실은 수레) ─────────────────────────
def ore_heap(o, a0, a1, b0, b1, z, obj):
    """수레·상자 위 광석 더미: 바위 조각 + 세 가지 광석. 손으로 놓은 자리."""
    ca, cb = (a0 + a1) / 2, (b0 + b1) / 2
    wa, wb = (a1 - a0) / 2, (b1 - b0) / 2
    RSH = ramp_shade(ROCK, [2, 3, 4, 5, 6])
    lumps = [(-0.6, -0.45, 0.4, ROCK), (0.55, -0.45, 0.4, ROCK), (-0.55, 0.45, 0.38, ROCK), (0.55, 0.45, 0.38, ROCK),
             (0.0, -0.5, 0.36, GOLD), (-0.35, 0.0, 0.42, TEAL), (0.35, 0.05, 0.4, RED), (0.0, 0.55, 0.34, GOLD),
             (0.65, 0.0, 0.32, TEAL), (-0.7, 0.0, 0.3, GOLD), (0.0, 0.0, 0.36, ROCK), (-0.15, -0.2, 0.3, GOLD), (0.2, 0.3, 0.28, TEAL)]
    for k, (fa, fb, fr, R) in enumerate(lumps):
        r = fr * min(wa, wb) * 1.45
        pa, pb = ca + fa * wa * 0.85, cb + fb * wb * 0.85
        h = r * (1.3 if R is ROCK else 1.6) + (2.2 if abs(fa) < 0.4 and abs(fb) < 0.4 else 0) + (0.8 if k >= 11 else 0)
        pts = boulder_pts(0, 0, r, r * 0.9, h, seed_rot=k * 0.83, squash=(1, 0.8, 0.55))
        pts = [((pb + y, pa + x) if o.sw else (pa + x, pb + y)) + (z + zz - r * 0.3,) for (x, y, zz) in pts]
        if R is ROCK:
            poly_render(o.s, pts, RSH, obj + k, ROCK[1])
        else:
            sh = (lambda I, X, Y, Z, fi, nv, R=R: R[[1, 2, 3, 3, 4][lvl(I, (0.18, 0.36, 0.55, 0.8))]])
            poly_render(o.s, pts, sh, obj + k, R[0])


def minecart(swap=False):
    s = canvas_for(1, 1, 36)
    o = Ori(s, swap)
    Y_ = (HAZ[0], HAZ[1], HAZ[2], HAZ[3])
    # 바퀴(앞면 평면 위 원): 두 쌍 — 앞쪽 바퀴만 보인다
    for (ac) in (4.5, 11.5):
        def wheel(a, z, face, ac=ac):
            d2 = (a - ac) ** 2 + (z + 0.5 - 3.0) ** 2
            if d2 > 2.9 ** 2:
                return None
            if d2 <= 0.55 ** 2:
                return IRON[6]
            if d2 <= 1.3 ** 2:
                return IRON[2]
            if d2 >= 2.2 ** 2:
                return IRON[4] if (z >= 3 and a < ac) else IRON[2]
            return IRON[1]
        o.front(12.6, ac - 3, ac + 3, 0, 6, wheel, 20 + int(ac), IRON[0])
    # 차대(검은 쇠)
    o.box(2.5, 13.5, 4.5, 11.5, 2.5, 5, (IRON, 3, 2, 1, 4), 2)
    # 몸통(안전 노랑 칠): 아래가 좁고 위가 넓은 통 — 두 단
    def body_front(a, z, face):
        lit = face == 'L'
        if z <= 6:
            return Y_[1] if lit else Y_[0]
        if abs(a - 5.5) < 0.5 or abs(a - 10.5) < 0.5:       # 세로 보강대
            return Y_[1] if lit else Y_[0]
        if z == 12:
            return Y_[3] if lit else Y_[2]
        return None
    o.box(2, 14, 4, 12, 5, 8, (HAZ, 2, 2, 1, 3), 3, front=body_front)
    o.box(1.5, 14.5, 3.5, 12.5, 8, 13, (HAZ, 3, 2, 1, 3), 4, front=body_front, notop=True,
          side=lambda b, z, face: ('#2a2218' if (int(2 * b) + z) // 3 % 2 else (HAZ[2] if face == 'L' else HAZ[1])) if 9 <= z <= 11 else None)
    # 테 (짙은 쇠) — 윗면은 테두리만
    o.top(13, 1.2, 14.8, 3.2, 12.8, lambda a, b: (IRON[6] if (b >= 12.0 or a >= 14.0) else IRON[4]) if (a < 2.2 or a >= 13.8 or b < 4.2 or b >= 11.8) else None, 5, IRON[1])
    o.front(12.8, 1.2, 14.8, 12, 13, lambda a, z, face: IRON[4] if face == 'L' else IRON[2], 5, IRON[1])
    o.side(14.8, 3.2, 12.8, 12, 13, lambda b, z, face: IRON[4] if face == 'L' else IRON[2], 5, IRON[1])
    # 리벳
    for ra in (3, 8, 13):
        o.stamp_at(['h'], {'h': HAZ[3]}, ra, 12.5, 10.5, 0, 0, 3, flag=2, dz=1)
    # 안쪽 바닥(어두움) + 광석 더미
    o.top(10.5, 2.2, 13.8, 4.2, 11.8, lambda a, b: DARK[4], 6, DARK[1])
    ore_heap(o, 2.2, 13.8, 4.2, 11.8, 12.2, 30)
    # 전조등(LED) — 진행 방향 앞 끝판
    o.stamp_at(['oooo', 'owWo', 'oWYo', 'oooo'], {'o': IRON[1], 'w': '#ffffff', 'W': LAMP[6], 'Y': LAMP[4]}, 14.6, 8, 9.5, 2, 2, 50, dz=3)
    # 연결 고리
    o.box(14.5, 16, 7.4, 8.6, 3.5, 4.5, (IRON, 4, 3, 2, 5), 7)
    s.glows = [glow_at(o, 15.5, 8, 9.5, 12, '255,240,190'), glow_at(o, 8, 8, 16, 12, '127,246,255')]
    return s


# ───────────────────────── 줄·전구 공용 ─────────────────────────
def draw_line3(spr, p0, p1, col, obj, ln=None, flag=2, sag=0.0, steps=None, dz=0.0):
    """3D 선(밧줄·전선). sag > 0 이면 가운데가 처진다. 화면 1px 굵기."""
    (x0, y0, z0), (x1, y1, z1) = p0, p1
    sx0, sy0 = spr.scr(x0, y0, z0)
    sx1, sy1 = spr.scr(x1, y1, z1)
    n = steps or int(max(abs(sx1 - sx0), abs(sy1 - sy0) + sag) * 2) + 2
    pts = []
    for k in range(n + 1):
        t = k / n
        X, Y, Z = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - sag * 4 * t * (1 - t)
        px, py = spr.scr(X, Y, Z)
        pts.append((int(math.floor(px)), int(math.floor(py)), X + Y + 2 * Z + dz, t))
    for (px, py, d, t) in pts:
        spr.put(px, py, col(t) if callable(col) else col, d, obj, ln, flag)
    return pts


BULB_COLS = [(LAMP[5], LAMP[3]), (TEAL[4], TEAL[3]), (ORANGE[4], ORANGE[3]), (GOLD[5], GOLD[4])]


def string_lights(spr, p0, p1, sag, n_bulbs, obj, glows, gx0=0.0, gy0=0.0, phase=0):
    """처진 전선 + 전구(2px). glows 리스트에 빛 점을 더한다(발판 원점 기준 타일 단위)."""
    draw_line3(spr, p0, p1, IRON[1], obj, flag=2, sag=sag)
    (x0, y0, z0), (x1, y1, z1) = p0, p1
    for k in range(n_bulbs):
        t = (k + 0.5) / n_bulbs
        X, Y, Z = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - sag * 4 * t * (1 - t)
        hi, lo = BULB_COLS[(k + phase) % len(BULB_COLS)]
        spr.stamp_at(['.k', 'Hh', 'hl'], {'k': IRON[1], 'H': '#ffffff' if k % 4 == 0 else hi, 'h': hi, 'l': lo}, X, Y, Z, 1, 0, obj, flag=2, dz=0.5)
        if k % 2 == 0:
            r, g, b = hx(hi)[:3]
            glows.append({'gx': round(X / 16, 3), 'gy': round(Y / 16, 3), 'z': round(Z - 1.5, 1), 'r': 7, 'c': '%d,%d,%d' % (r, g, b)})


def plank_face(R, lit_i, shade_i, every=3, hi_i=None, vertical=True, seam_i=None):
    """판자 면 색 함수(front/side 공용): 세로 판자 이음 줄 + 모서리 밝은 줄."""
    def f(t, z, face):
        lit = face == 'L'
        c = int(math.floor(2 * t))
        if vertical and c % (2 * every) == 0:
            return R[(seam_i if seam_i is not None else max(0, (lit_i if lit else shade_i) - 1))]
        return None
    return f


# ───────────────────────── 나무 비계 + 도르래 기중기 (2x2) ─────────────────────────
def crane(swap=False):
    s = canvas_for(2, 2, 78) if True else None
    o = Ori(s, swap)
    glows = []
    P0, P1, Z1 = 3, 17, 40          # 탑 기둥 바깥 a/b 범위, 높이
    PW = 2                          # 기둥 굵기
    WR = (WOOD, 5, 4, 2, 6)
    # 기둥 4개 (뒤 → 앞 순서 상관없음: 깊이 버퍼)
    for (pa, pb) in ((P0, P0), (P1 - PW, P0), (P0, P1 - PW), (P1 - PW, P1 - PW)):
        o.box(pa, pa + PW, pb, pb + PW, 0, Z1, WR, 2 + pa * 3 + pb)
    # 가로대: 앞면(b=P1)과 옆면(a=P1) 의 z 14, 27, 40 (마지막은 발판 테두리)
    for zb in (12, 25):
        o.box(P0, P1, P1 - 1.2, P1, zb, zb + 1.5, (WOOD, 4, 4, 2, 5), 60 + zb)
        o.box(P1 - 1.2, P1, P0, P1, zb, zb + 1.5, (WOOD, 4, 4, 2, 5), 61 + zb)
    # 대각 버팀대(면마다 층마다 하나, 방향을 엇갈려)
    def brace(t0, t1, z0, z1, up):
        def f(t, z, face):
            u = (t - t0) / (t1 - t0)
            w = (z + 0.5 - z0) / (z1 - z0)
            if not (0 <= u <= 1 and 0 <= w <= 1):
                return None
            dd = (u - w) if up else (1 - u - w)
            k = dd * (t1 - t0)
            if abs(k) < 1.2:
                lit = face == 'L'
                if k > 0.55 or k < -0.85:
                    return WOOD[3] if lit else WOOD[1]
                return WOOD[5] if lit else WOOD[3]
            return None
        return f
    A0, A1 = P0 + PW, P1 - PW

    def brace1(t, z, face):   # 바닥 → 발판 한 줄 긴 버팀대(외곽선 없이 자체 그늘선)
        r = brace(A0, A1, 0, Z1, True)(t, z, face)
        return (r, 1) if r else None

    def brace2(t, z, face):
        r = brace(A0, A1, 0, Z1, False)(t, z, face)
        return (r, 1) if r else None
    o.front(P1 - 0.4, A0, A1, 0, Z1, brace1, 80, WOOD[1])
    o.side(P1 - 0.4, A0, A1, 0, Z1, brace2, 81, WOOD[1])
    # 발판(널빤지 윗면 + 두께)
    def deck(a, b):
        c = int(math.floor(2 * a))
        if b >= P1 + 0.5 or a >= P1 + 0.5:
            return WOOD[6]
        return WOOD[3] if c % 5 == 0 else WOOD[5]
    o.box(P0 - 1, P1 + 1, P0 - 1, P1 + 1, Z1, Z1 + 1.5, (WOOD, 5, 4, 2, 6), 90, top=deck)
    # 난간(뒤 두 변은 낮은 기둥 + 가로대)
    for (pa, pb) in ((P0 - 1, P0 - 1), (P1, P0 - 1), (P0 - 1, P1), (P1, P1)):
        o.box(pa, pa + 1, pb, pb + 1, Z1 + 1.5, Z1 + 9, (WOOD, 4, 4, 2, 5), 91 + pa + pb)
    o.box(P0 - 1, P1 + 1, P1, P1 + 1, Z1 + 7.5, Z1 + 8.5, (WOOD, 5, 4, 2, 6), 96)
    o.box(P1, P1 + 1, P0 - 1, P1 + 1, Z1 + 7.5, Z1 + 8.5, (WOOD, 5, 4, 2, 6), 97)
    o.box(P0 - 1, P1 + 1, P0 - 1, P0, Z1 + 7.5, Z1 + 8.5, (WOOD, 4, 3, 2, 5), 98)
    # 돛대 + 팔(지브): 탑 뒤쪽 모서리에서 +a 로 뻗는다
    MA = P0 + 2.5
    o.box(MA, MA + 2, MA - 1.5, MA + 0.5, Z1 + 1.5, Z1 + 26, WR, 100)
    o.box(MA - 1, 30.5, MA - 1.3, MA + 0.3, Z1 + 22, Z1 + 25, (WOOD, 5, 4, 2, 6), 101)
    # 버팀줄(돛대 꼭대기 → 팔 끝)
    draw_line3(s if not swap else s, *([((MA + 1, MA - 0.5, Z1 + 26), (30, MA - 0.5, Z1 + 25))] if not swap else [((MA - 0.5, MA + 1, Z1 + 26), (MA - 0.5, 30, Z1 + 25))])[0], col=ROPE[1], obj=102)
    # 도르래(팔 끝 아래) + 밧줄 + 양동이
    PA, PB = 28.5, MA - 0.5
    o.stamp_at(['.ooo.', 'oiIio', 'oIwIo', 'oiIio', '.ooo.'], {'o': LINE, 'i': IRON[3], 'I': IRON[5], 'w': IRON[7]}, PA, PB, Z1 + 21, 2, 2, 103, dz=2)
    BZ0, BZ1 = 9, 15
    rope = [((PA, PB, Z1 + 19), (PA, PB, BZ1 + 3.5))]
    for (p0, p1) in rope:
        if swap:
            p0, p1 = (p0[1], p0[0], p0[2]), (p1[1], p1[0], p1[2])
        draw_line3(s, p0, p1, lambda t: ROPE[3] if int(t * 40) % 3 else ROPE[2], 104, flag=0)
    # 양동이 손잡이 + 몸통
    bx, by = (PB, PA) if swap else (PA, PB)
    for (dx_, dy_) in ((-2.0, 0), (2.0, 0)):
        p0 = (bx + (dx_ if not swap else 0), by + (dx_ if swap else 0), BZ1)
        draw_line3(s, p0, (bx, by, BZ1 + 3.5), IRON[3], 105, flag=0)
    def bucket(th, z, X, Y, Z):
        c = math.cos(math.radians(th - 70))
        R = IRON
        if z in (BZ0 + 1, BZ1 - 2):
            return RUST[2] if c < 0.2 else RUST[4]
        return R[6] if c > 0.75 else R[5] if c > 0.3 else R[4] if c > -0.2 else R[3]
    s.cyl(bx, by, lambda z: 2.2 + 0.25 * (z - BZ0) / (BZ1 - BZ0), BZ0, BZ1, bucket, 106, IRON[1],
          cap=lambda dx, dy, r: (GOLD[4] if dx + dy < -0.6 else TEAL[3] if dx > 0.6 else ROCK[5]) if dx * dx + dy * dy < (r - 0.6) ** 2 else IRON[5])
    # 아래 광석 무더기(양동이 밑, 땅)
    # 줄전구: 난간 위를 따라, 그리고 돛대 → 팔 끝
    def L3(a, b, z):
        return (b, a, z) if swap else (a, b, z)
    string_lights(s, L3(P0 - 0.5, P1 + 0.5, Z1 + 9), L3(P1 + 0.5, P1 + 0.5, Z1 + 9), 2.2, 6, 140, glows)
    string_lights(s, L3(P1 + 0.5, P1 + 0.5, Z1 + 9), L3(P1 + 0.5, P0 - 0.5, Z1 + 9), 2.2, 6, 141, glows, phase=2)
    string_lights(s, L3(MA + 1, MA + 0.5, Z1 + 21.5), L3(29.5, MA + 0.5, Z1 + 21.5), 4.0, 8, 142, glows, phase=1)
    # 작업등(발판 모서리 위)
    o.stamp_at(['.oo.', 'oWWo', 'oYYo', '.oo.'], {'o': IRON[1], 'W': LAMP[6], 'Y': LAMP[4]}, P1 + 0.5, P1 + 0.5, Z1 + 11, 2, 3, 143, dz=2)
    glows.append({'gx': round(L3(P1 + 0.5, P1 + 0.5, 0)[0] / 16, 3), 'gy': round(L3(P1 + 0.5, P1 + 0.5, 0)[1] / 16, 3), 'z': Z1 + 10, 'r': 26, 'c': '255,214,140'})
    s.glows = glows
    return s


# ───────────────────────── 공구 창고 (2x2) ─────────────────────────
def shed(swap=False):
    s = canvas_for(2, 2, 50)
    o = Ori(s, swap)
    glows = []
    A0, A1, B0, B1 = 4, 27, 7, 26        # 벽
    ZF, ZB = 24, 35                      # 앞 처마 높이, 뒤 높이 (외쪽 지붕)
    RA0, RA1, RB0, RB1 = 3, 28.2, 5.5, 27.6

    def roofz(b):
        return ZB + (ZF - ZB) * (b - RB0) / (RB1 - RB0)

    def wallz(b):
        return roofz(b) - 0.5
    lit_w = lambda face: face == 'L'

    def planks(t, z, face, door=None, top=None):
        lit = lit_w(face)
        c = int(math.floor(2 * t))
        if c % 6 == 0:
            return WOOD[3] if lit else WOOD[1]
        if c % 6 == 1:
            return WOOD[5] if lit else WOOD[3]
        if z == 1:
            return WOOD[3] if lit else WOOD[1]
        return WOOD[4] if lit else WOOD[2]
    DA0, DA1, DZ = 8, 15, 17             # 문 구멍

    def front_wall(a, z, face):
        if DA0 <= a < DA1 and z < DZ:
            # 문 안 어둠: 위가 더 어둡고, 바닥 쪽에 들어오는 빛 한 조각
            if z < 2 and a < DA0 + 3:
                return DARK[5]
            return DARK[1] if z > 9 else DARK[2] if z > 4 else DARK[3]
        if (DA0 - 1 <= a < DA0 or DA1 <= a < DA1 + 1) and z < DZ + 1:
            return WOOD[6] if lit_w(face) else WOOD[4]     # 문틀
        if DA0 - 1 <= a < DA1 + 1 and DZ <= z < DZ + 1:
            return WOOD[6] if lit_w(face) else WOOD[4]
        return planks(a, z, face)
    o.front(B1, A0, A1, 0, ZF - 0.5, front_wall, 1, WOOD[1])

    def side_wall(b, z, face):
        lit = lit_w(face)
        # 창문(따뜻한 불빛)
        if 13 <= b < 20 and 10 <= z < 17:
            if b < 13.5 or b >= 19.5 or z == 10 or z == 16 or abs(b - 16.5) < 0.3 or z == 13:
                return WOOD[6] if lit else WOOD[4]
            return LAMP[5] if (z >= 14 and b < 16.5) else LAMP[4] if z >= 14 else LAMP[3]
        return planks(b, z, face)
    o.side(A1, B0, B1, 0, wallz, side_wall, 2, WOOD[1])
    # 문짝(바깥으로 열림): 경첩 a=DA1, 앞으로 4단위
    def door_leaf(b, z, face):
        lit = lit_w(face)
        if z in (2, 12):
            return WOOD[3] if lit else WOOD[1]
        if int(2 * b) % 3 == 0:
            return WOOD[3] if lit else WOOD[1]
        return WOOD[5] if lit else WOOD[3]
    o.box(DA1 - 0.6, DA1, B1, B1 + 4.5, 0, DZ - 0.5, (WOOD, 5, 4, 2, 6), 3, side=door_leaf)
    o.stamp_at(['h'], {'h': GOLD[4]}, DA1, B1 + 3.8, 7, 0, 0, 3, flag=2, dz=1)
    # 지붕: 골함석(세로 골) + 녹 얼룩 + 앞 처마 테
    def roof(a, b, z):
        c = int(math.floor(2 * a))
        rust = (19.5 <= a < 20.5 and b > 20.5) or (21 <= a < 22 and b > 23.5) or (22.5 <= a < 23.5 and b > 22)
        if b >= RB1 - 0.8:
            return IRON[6]
        if rust:
            return RUST[4] if c % 3 == 0 else RUST[3]
        return IRON[5] if c % 3 == 0 else IRON[4] if c % 3 == 1 else IRON[3]
    if not swap:
        s.slope(ZB - (ZF - ZB) * RB0 / (RB1 - RB0), 0, (ZF - ZB) / (RB1 - RB0), RA0, RA1, RB0, RB1, roof, 4, IRON[1])
    else:
        s.slope(ZB - (ZF - ZB) * RB0 / (RB1 - RB0), (ZF - ZB) / (RB1 - RB0), 0, RB0, RB1, RA0, RA1, lambda X, Y, Z: roof(Y, X, Z), 4, IRON[1])
    # 지붕 두께(앞 처마, 옆 끝)
    o.front(RB1, RA0, RA1, ZF - 1.5, ZF, lambda a, z, face: IRON[4] if face == 'L' else IRON[2], 5, IRON[1])
    o.side(RA1, RB0, RB1, ZF - 2, roofz, lambda b, z, face: (IRON[4] if face == 'L' else IRON[3]) if z >= roofz(b) - 2 else None, 5, IRON[1])
    # 지붕 위 환기 굴뚝
    vx, vy = (9, 14) if not swap else (9, 14)
    vX, vY = ((vy, vx) if swap else (vx, vy))
    zb_ = roofz(vy if not swap else vy) - 1
    s.cyl(vX, vY, 1.3, zb_, zb_ + 7, lambda th, z, X, Y, Z: IRON[6] if math.cos(math.radians(th - 60)) > 0.5 else IRON[4] if math.cos(math.radians(th - 60)) > -0.3 else IRON[3],
          6, IRON[1], cap=lambda dx, dy, r: DARK[2] if dx * dx + dy * dy < (r - 0.5) ** 2 else IRON[6])
    # 문 위 작은 등
    o.box(DA0 + 2.5, DA0 + 4.5, B1, B1 + 1.2, DZ + 2, DZ + 3, (IRON, 4, 3, 2, 5), 7)
    o.stamp_at(['oo', 'Wo'], {'o': IRON[2], 'W': LAMP[6]}, DA0 + 3.5, B1 + 1.2, DZ + 2, 1, 0, 7, flag=2, dz=1)
    L3 = (lambda a, b, z: (b, a, z)) if swap else (lambda a, b, z: (a, b, z))
    g = L3(DA0 + 3.5, B1 + 1.5, DZ + 1)
    glows.append({'gx': round(g[0] / 16, 3), 'gy': round(g[1] / 16, 3), 'z': g[2], 'r': 22, 'c': '255,214,140'})
    g = L3(A1 + 0.5, 16.5, 13)
    glows.append({'gx': round(g[0] / 16, 3), 'gy': round(g[1] / 16, 3), 'z': g[2], 'r': 18, 'c': '255,190,110'})
    # 벽에 기대 둔 삽 + 곡괭이(옆벽 앞)
    o.stamp_at(SHOVEL, TOOL_PAL, A1 + 0.5, 23.5, 0, 2, 17, 8, dz=1)
    o.stamp_at(PICK_LEAN, TOOL_PAL, A1 + 0.5, 9.0, 0, 4, 15, 9, dz=1)
    s.glows = glows
    return s


SHOVEL = [
    '.o..',
    'owo.',
    'owo.',
    '.ow.',
    '.ow.',
    '.ow.',
    '.ow.',
    '.ow.',
    '.ow.',
    '.ow.',
    '.ow.',
    'oiio',
    'oIio',
    'oIio',
    'oiio',
    '.oo.',
    '.o..',
    '....',
]
PICK_LEAN = [
    'oo.......',
    'oIoo.....',
    '.oIIoo...',
    '..oiIwo..',
    '...ooww.o',
    '....ow.oo',
    '....ow...',
    '....ow...',
    '....ow...',
    '....ow...',
    '....ow...',
    '....ow...',
    '....ow...',
    '....ow...',
    '....oo...',
    '.........',
]
TOOL_PAL = {'o': LINE, 'w': WOOD[5], 'i': IRON[4], 'I': IRON[6]}


# ───────────────────────── 작은 소품 ─────────────────────────
def glow_at(o, a, b, z, r, c):
    X, Y = (b, a) if o.sw else (a, b)
    return {'gx': round(X / 16, 3), 'gy': round(Y / 16, 3), 'z': z, 'r': r, 'c': c}


def lantern_post(swap=False):
    s = canvas_for(1, 1, 48)
    o = Ori(s, swap)
    o.box(4.5, 6, 6.5, 8, 0, 34, (WOOD, 5, 4, 2, 6), 1, front=lambda a, z, face: (WOOD[3] if face == 'L' else WOOD[1]) if z in (8, 9, 20) else None)
    o.box(3.8, 6.7, 5.8, 8.7, 0, 3, (ROCK, 6, 4, 2, 7), 2)              # 받침돌
    o.box(5, 13, 6.75, 7.75, 31, 32.5, (WOOD, 5, 4, 2, 6), 3)          # 팔
    o.box(5, 6, 6.75, 7.75, 26, 31, (WOOD, 4, 4, 2, 5), 4)
    draw_line3(s, *(((6, 7.25, 27), (10, 7.25, 31.5)) if not swap else ((7.25, 6, 27), (7.25, 10, 31.5))), col=WOOD[4], obj=4, flag=0)
    o.stamp_at(LANTERN, LANTERN_PAL, 12, 7.25, 31, 3, 0, 5, dz=3)
    s.glows = [glow_at(o, 12, 7.25, 25, 9, '255,240,190'), glow_at(o, 12, 7.25, 24, 34, '255,160,70')]
    return s


def ore_crate():
    s = canvas_for(1, 1, 30)
    o = Ori(s, False)
    def plank(t, z, face):
        lit = face == 'L'
        if z in (3, 6):
            return WOOD[3] if lit else WOOD[1]
        if t < 0.8 + 3 or t > 12.2:
            pass
        return None
    def corner(t, z, face):
        lit = face == 'L'
        if t >= 12.6 or t < 3.4:
            return IRON[5] if lit else IRON[3]
        return plank(t, z, face)
    o.box(3, 13, 3, 13, 0, 9, (WOOD, 5, 4, 2, 6), 1, front=corner, side=corner, notop=True)
    o.top(9, 3, 13, 3, 13, lambda a, b: (WOOD[6] if (b >= 12 or a >= 12) else WOOD[5]) if (a < 4 or a >= 12 or b < 4 or b >= 12) else None, 2, WOOD[1])
    o.top(7.5, 4, 12, 4, 12, lambda a, b: DARK[4], 3, DARK[1])
    ore_heap(o, 3.8, 12.2, 3.8, 12.2, 8.6, 10)
    s.glows = [glow_at(o, 8, 8, 12, 12, '127,246,255')]
    return s


def barrel():
    s = canvas_for(1, 1, 30)
    def sh(th, z, X, Y, Z):
        c = math.cos(math.radians(th - 70))
        if z in (2, 3, 12, 13):
            return IRON[5] if c > 0.6 else IRON[4] if c > 0.0 else IRON[3] if c > -0.5 else IRON[2]
        stave = int((th + 360) / 24) % 2
        if c > 0.75:
            return WOOD[6]
        if c > 0.3:
            return WOOD[5] if stave else WOOD[4]
        if c > -0.3:
            return WOOD[4] if stave else WOOD[3]
        return WOOD[3] if stave else WOOD[2]
    s.cyl(8, 8, lambda z: 3.4 + 0.5 * math.sin(math.pi * min(max(z, 0), 16) / 16), 0, 16, sh, 1, WOOD[1],
          cap=lambda dx, dy, r: IRON[4] if dx * dx + dy * dy > (r - 0.6) ** 2 else WOOD[6] if (dx + dy < -1.0) else WOOD[5] if int(dx - dy + 9) % 3 else WOOD[4])
    return s


def pick_rock():
    s = canvas_for(1, 1, 30)
    rock = boulder_pts(7.5, 8, 4.2, 3.8, 6, seed_rot=2.3, squash=(1, 0.85, 0.6))
    poly_render(s, rock, ramp_shade(ROCK, [1, 3, 4, 5, 6]), 1, ROCK[1])
    s.stamp_at(PICK_BIG, TOOL_PAL, 9.5, 12.5, 0, 6, 18, 2, dz=40)
    return s


PICK_BIG = [
    '.ooo...........',
    'oIIIoo.........',
    '.oiIIIoo.......',
    '..ooiiIwoo.....',
    '....oowwIIoo...',
    '.....owo.ooIIo.',
    '.....owo...oo..',
    '....owo........',
    '....owo........',
    '....owo........',
    '...owo.........',
    '...owo.........',
    '...owo.........',
    '..owo..........',
    '..owo..........',
    '..owo..........',
    '.owo...........',
    '.owo...........',
    '.oo............',
    '...............',
]


SACK = [
    '.....oo.oo.....',
    '....oRRoRRo....',
    '.....oRRRo.....',
    '....occcccco...',
    '...oCccccchco..',
    '..oCcccccchhco.',
    '..oCccTtcchhco.',
    '.oCccTtwtcchhco',
    '.oCcccTtccchhco',
    '.oCccccccccchco',
    '.oCCccccccccc o',
    '.oCCCccccccccco',
    '..oCCCcccccCco.',
    '...ooCCCCCCoo..',
    '.....ooooooo...',
]
SACK_PAL = {'o': LINE, 'c': CLOTH[3], 'C': CLOTH[2], 'h': CLOTH[4], 'R': ROPE[2], 'T': TEAL[3], 't': TEAL[4], 'w': TEAL[5], ' ': CLOTH[3]}


def ore_sack():
    s = canvas_for(1, 1, 24)
    rows = [r.replace(' ', 'c') for r in SACK]
    s.stamp_at(rows, SACK_PAL, 8, 8, 0, 7, 13, 1)
    s.stamp_at(['..o.', '.owo', 'ohwo', 'ohco', '.oo.'], {'o': LINE, 'w': TEAL[5], 'h': TEAL[4], 'c': TEAL[3]}, 8, 8, 11, 1, 4, 2, dz=2)
    return s


def fence(swap=False):
    s = canvas_for(1, 1, 22)
    o = Ori(s, swap)
    for k, pa in enumerate((1.2, 8.0, 14.8)):
        o.box(pa - 0.75, pa + 0.75, 7.25, 8.75, 0, 13, (WOOD, 5, 4, 2, 6), 1 + k)
    for (z0, z1) in ((5, 6.5), (9.5, 11)):
        o.box(0, 16, 7.5, 8.5, z0, z1, (WOOD, 5, 4, 2, 6), 10 + int(z0), flag=0,
              front=lambda a, z, face: ((WOOD[4] if face == 'L' else WOOD[2]), 1) if (a < 0.5 or a >= 15.5) else None)
    return s


HARDHAT = [   # 안전모 7x5 (k 앞챙 그늘)
    '..ooo..',
    '.ohhco.',
    'ohcccCo',
    'oooooooo',
]


def hardhat_rack():
    s = canvas_for(1, 1, 34)
    o = Ori(s, False)
    for pa in (3, 13):
        o.box(pa - 0.75, pa + 0.75, 7.25, 8.75, 0, 20, (WOOD, 5, 4, 2, 6), 1 + pa)
    o.box(1.5, 14.5, 7.25, 8.75, 18, 19.5, (WOOD, 5, 4, 2, 6), 20)
    o.box(1.5, 14.5, 7.25, 8.75, 6, 7, (WOOD, 4, 4, 2, 5), 21)
    HAT = ['...ooo...', '..ohhco..', '.ohhcccо.'.replace('о', 'o'), '.ohccccCo', 'oooooooooo'[:9], 'okkkkkkko']
    for k, (pa, R) in enumerate(((4.2, ORANGE), (8.0, HAZ), (11.8, WHITE))):
        pal = {'o': LINE, 'h': R[-1], 'c': R[-2], 'C': R[-3], 'k': R[-4]}
        o.stamp_at(HAT, pal, pa, 8, 19.5, 4, 5, 40 + k, dz=4)
        if k == 0:   # 헤드램프 달린 안전모
            o.stamp_at(['W'], {'W': LAMP[6]}, pa, 8, 19.5, 0, 3, 50, flag=2, dz=6)
    # 아래: 노란 장화 한 켤레
    o.stamp_at(['.oo.oo.', 'oYYoYYo', 'oYyoYyo', 'oYyoYyo', 'oYYYoYYYo'[:7] + 'o', 'oooooooo'], {'o': LINE, 'Y': HAZ[2], 'y': HAZ[1]}, 8.5, 11, 0, 3, 5, 60, dz=3)
    s.glows = [glow_at(o, 4.2, 8, 21, 8, '255,240,190')]
    return s


def coffee_crate():
    s = canvas_for(1, 1, 30)
    o = Ori(s, False)
    def cr(t, z, face):
        lit = face == 'L'
        if z == 4:
            return WOOD[3] if lit else WOOD[1]
        if t < 4.6 or t >= 11.4:
            return WOOD[5] if lit else WOOD[3]
        return None
    o.box(4, 12, 4, 12, 0, 8, (WOOD, 5, 4, 2, 6), 1, front=cr, side=cr)
    # 보온병(빨강) + 컵 뚜껑
    s.cyl(7, 8, 1.35, 8, 15, lambda th, z, X, Y, Z: (IRON[6] if math.cos(math.radians(th - 70)) > 0.4 else IRON[4]) if z >= 13 else
          (RED[4] if math.cos(math.radians(th - 70)) > 0.55 else RED[3] if math.cos(math.radians(th - 70)) > -0.1 else RED[2]), 2, RED[0],
          cap=lambda dx, dy, r: IRON[6])
    # 머그잔 + 김
    s.cyl(10, 9.5, 1.1, 8, 11, lambda th, z, X, Y, Z: WHITE[3] if math.cos(math.radians(th - 70)) > 0.3 else WHITE[2] if math.cos(math.radians(th - 70)) > -0.3 else WHITE[1], 3, WHITE[0],
          cap=lambda dx, dy, r: WOOD[1] if dx * dx + dy * dy < (r - 0.4) ** 2 else WHITE[3])
    s.stamp_at(['o.', 'ow', 'o.'], {'o': WHITE[1], 'w': WHITE[2]}, 11.2, 10.4, 10, 0, 1, 3, flag=2, dz=2)   # 손잡이
    s.stamp_at(['.w', 'w.', '.w'], {'w': WHITE[2]}, 10, 9.5, 15.5, 0, 2, 4, flag=3, dz=3)               # 김
    # 도넛 한 개(재미)
    s.stamp_at(['.ooo.', 'opPpo', 'oP.Po', '.ooo.'], {'o': WOOD[2], 'p': '#ff8fb0', 'P': '#e86a90'}, 6.5, 11.5, 8, 2, 2, 5, dz=1)
    return s


WARN_BIG = [
    '.......o.......',
    '......ohh......',
    '......ohyo.....',
    '.....ohyyyo....',
    '.....ohykyo....',
    '....ohyykyyo...',
    '....ohyykyyo...',
    '...ohyyykyyyo..',
    '...ohyyyyyyyo..',
    '..ohyyykkyyyyo.',
    '..ohyyyyyyyyyo.',
    '.ooooooooooooooo',
]


def safety_sign():
    s = canvas_for(1, 1, 34)
    o = Ori(s, False)
    o.box(7.4, 8.6, 7.4, 8.6, 0, 18, (IRON, 5, 4, 2, 6), 1, front=lambda a, z, face: (HAZ[2] if face == 'L' else HAZ[1]) if (z // 2) % 2 == 0 and z < 8 else None)
    o.box(6.2, 9.8, 6.2, 9.8, 0, 1.5, (ROCK, 5, 4, 2, 6), 2)
    o.stamp_at([r.ljust(16, '.') for r in WARN_BIG], WARN_PAL, 8.6, 8.6, 17, 7, 11, 3, dz=4)
    return s


def cone():
    s = canvas_for(1, 1, 20)
    def sh(th, z, X, Y, Z):
        c = math.cos(math.radians(th - 70))
        if 5 <= z < 8:
            return WHITE[3] if c > 0.4 else WHITE[2] if c > -0.2 else WHITE[1]
        return ORANGE[4] if c > 0.6 else ORANGE[3] if c > 0.1 else ORANGE[2] if c > -0.4 else ORANGE[1]
    o = Ori(s, False)
    o.box(5.6, 10.4, 5.6, 10.4, 0, 1, (ORANGE, 2, 2, 1, 3), 1)
    s.cyl(8, 8, lambda z: 2.3 - 1.9 * (z - 1) / 12, 1, 13, sh, 2, ORANGE[0], cap=lambda dx, dy, r: ORANGE[3])
    return s


# ───────────────────────── 바닥 타일 (64x32 마름모, 3x3 반복 이음매 없음) ─────────────────────────
# 마름모 격자 이동: (32,16), (-32,16). 손으로 놓은 무늬를 격자 이동마다 같이 찍어 가장자리를 넘어도 이어진다.
G_ST = {
    'st1': ['.hm..', 'hmmsd', '.ssd.'],
    'st2': ['hm.', 'msd'],
    'st3': ['..hhm..', '.hmmms.', 'hmmmmsd', '.sssdd.'],
    'st4': ['.hm.', 'hmsd', '.dd.'],
    'flat': ['...hhhm...', '.hhmmmmms.', 'hmmmmmmmssd', '.ssssssdd..'],
    'gr': ['h.....', '..m.h.', 'm.....', '...s..'],   # 잔자갈
}
G_PAL = {'h': ROCK[5], 'm': ROCK[4], 's': ROCK[3], 'd': GROUND[2]}
G_CR = {  # 금(어두운 줄 k, 아래쪽 밝은 테 e)
    'cr1': ['kk.......', '.ekk.....', '...ekk.k.', '.....ekk.', '.......e.'],
    'cr2': ['.....kk', '...kke.', '.kke...', 'ke.....'],
    'cr3': ['kkk....', '..ekk..', '....ekk', '......e'],
}
G_CR_PAL = {'k': GROUND[1], 'e': GROUND[6]}
G_PATCH = {  # 넓은 흙 얼룩(납작한 2:1 덩어리)
    'pd': ['...pppp.....', '.pppppppppp.', 'pppppppppppp', '..pppppppp..', '.....pp.....'],
    'pd2': ['..pppp..', 'pppppppp', '.pppppp.'],
    'pl': ['..qqq...', '.qqqqqq.', 'qqqqqqqq', '..qqqq..'],
}
G_PATCH_PAL = {'p': GROUND[3], 'q': GROUND[5]}
GROUND_TILES = {  # (그림 이름, dx, dy: 마름모 왼쪽 위 기준). 돌은 타일당 1~2개만: 반복 격자가 안 보이게
    'ground_a': [('pd', 8, 9), ('st2', 41, 17), ('cr1', 24, 16)],
    'ground_b': [('pl', 30, 7), ('st1', 15, 14), ('gr', 40, 19)],
    'ground_c': [('pd2', 38, 15), ('flat', 13, 11), ('cr2', 44, 5)],
}
PATH_MARKS = [('pr', 0, 0)]


def diamond_mask(px, py):
    u, v = (px + 0.5 - 32) / 2.0, py + 0.5
    X, Y = (u + v) / 2.0, (v - u) / 2.0
    return 0 <= X < 16 and 0 <= Y < 16, X, Y


def periodic_stamp(buf, rows, pal, dx, dy):
    for (lx, ly) in ((0, 0), (32, 16), (-32, 16), (32, -16), (-32, -16), (64, 0), (-64, 0), (0, 32), (0, -32)):
        for j, r in enumerate(rows):
            for i, k in enumerate(r):
                if k in '. ':
                    continue
                x, y = dx + i + lx, dy + j + ly
                if 0 <= x < 64 and 0 <= y < 32:
                    buf[y][x] = pal[k]


def ground_tile(name):
    buf = [[GROUND[4]] * 64 for _ in range(32)]
    lib = [(G_PATCH, G_PATCH_PAL), (G_CR, G_CR_PAL), (G_ST, G_PAL)]
    order = sorted(GROUND_TILES[name], key=lambda t: 0 if t[0] in G_PATCH else 1 if t[0] in G_CR else 2)
    for nm, dx, dy in order:
        for L, P in lib:
            if nm in L:
                periodic_stamp(buf, L[nm], P, dx, dy)
    return buf_to_img(buf)


def buf_to_img(buf):
    im = Image.new('RGBA', (64, 32), (0, 0, 0, 0))
    px = im.load()
    for y in range(32):
        for x in range(64):
            ok, _, _ = diamond_mask(x, y)
            if ok and buf[y][x]:
                px[x, y] = hx(buf[y][x])
    return im


# 흙길: 밟혀 다져진 밝은 흙 + 두 줄 바퀴 자국. 열린 변(이웃이 길이 아님)은 채석장 흙이 물결 모양으로 파고든다.
EDGE_PROFILE = [1.5, 1.5, 2.0, 2.5, 2.5, 2.0, 1.5, 1.0, 1.0, 1.5, 2.0, 2.0, 1.5, 1.0, 1.0, 1.5]  # 변을 따라 16칸, 주기적


def path_tile(open_sides, axis='x'):
    """open_sides: 길이 아닌 이웃 쪽 집합 ('-x','+x','-y','+y'). axis: 바퀴 자국 방향."""
    buf = [[None] * 64 for _ in range(32)]
    for y in range(32):
        for x in range(64):
            ok, X, Y = diamond_mask(x, y)
            if not ok:
                continue
            c = PATHC[4]
            a = Y if axis == 'x' else X if axis == 'y' else None     # 자국은 이 좌표가 일정한 선
            if a is not None and (4.5 <= a < 5.5 or 10.5 <= a < 11.5):
                c = PATHC[3]
            elif a is not None and (5.5 <= a < 6.0 or 11.5 <= a < 12.0):
                c = PATHC[5]
            # 열린 변: 흙이 파고드는 테두리
            for side, dist, along in (('-x', X, Y), ('+x', 16 - X, Y), ('-y', Y, X), ('+y', 16 - Y, X)):
                if side in open_sides:
                    lim = EDGE_PROFILE[int(along) % 16]
                    if dist < lim:
                        c = GROUND[4]
                    elif dist < lim + 0.75:
                        c = PATHC[2]
            buf[y][x] = c
    # 손으로 놓은 작은 돌 몇 개(가운데 쪽, 이음매 안 닿게)
    for nm, dx, dy in (('st2', 20, 12), ('st4', 38, 18)):
        rows = G_ST[nm]
        for j, r in enumerate(rows):
            for i, k in enumerate(r):
                if k not in '. ':
                    buf[dy + j][dx + i] = {'h': ROCK[6], 'm': ROCK[5], 's': ROCK[3], 'd': PATHC[2]}[k]
    return buf_to_img(buf)


def path_by_mask(N):
    """N = 이웃 중 길인 쪽 비트: 1 = -X, 2 = +X, 4 = -Y, 8 = +Y. 나머지 변은 흙이 파고드는 테두리."""
    sides = [('-x', 1), ('+x', 2), ('-y', 4), ('+y', 8)]
    open_s = {nm for nm, bit in sides if not (N & bit)}
    xs, ys = bool(N & 3), bool(N & 12)
    axis = 'x' if xs and not ys else 'y' if ys and not xs else None
    return path_tile(open_s, axis)


def tile_3x3(imgs, scale=3, bg=(20, 18, 22, 255)):
    """imgs: 3x3 리스트(행 = gy, 열 = gx)."""
    W, H = 64 * 3 + 64, 32 * 3 + 64
    im = Image.new('RGBA', (W, H), bg)
    for gy in range(3):
        for gx in range(3):
            im.alpha_composite(imgs[gy][gx], (W // 2 - 32 + 32 * (gx - gy), 16 + 16 * (gx + gy)))
    return im.resize((W * scale, H * scale), Image.NEAREST)


def preview_run(sprs_with_pos, W, H, scale=4, bg=(28, 26, 30, 255), path=None):
    im = Image.new('RGBA', (W, H), bg)
    for spr, gx, gy, ox, oy in sprs_with_pos:
        img, (ax, ay) = trimmed(spr)
        im.alpha_composite(img, (ox + 32 * (gx - gy) - ax, oy + 16 * (gx + gy) - ay))
    im = im.resize((W * scale, H * scale), Image.NEAREST)
    if path:
        im.save(path)
    return im


# ───────────────────────── 내보내기: PNG + mine_props.json ─────────────────────────
def with_glows(spr, glows):
    spr.glows = glows
    return spr


def ore_rock_g(kind):
    return with_glows(ore_rock(kind), [{'gx': g[0], 'gy': g[1], 'z': g[2], 'r': g[3], 'c': g[4]} for g in ORE_GLOW[kind]])


CURVES = {  # 이름 → (모서리, 잇는 변)
    'rail_curve_mx_my': ((0, 0), ['-x', '-y']),
    'rail_curve_px_my': ((16, 0), ['+x', '-y']),
    'rail_curve_mx_py': ((0, 16), ['-x', '+y']),
    'rail_curve_px_py': ((16, 16), ['+x', '+y']),
}


def catalog():
    """이름 → dict(make, fp, blocks, layer, extra). make() 는 finish 전 Spr."""
    C = {}

    def add(name, make, fp=(1, 1), blocks=True, layer='static', **extra):
        C[name] = dict(make=make, fp=list(fp), blocks=blocks, layer=layer, extra=extra)
    add('portal_x', lambda: portal(False), (4, 1), entrance=[2, 0], note='front faces +Y; tunnel at footprint tile (2,0); rails run along Y into it')
    add('portal_y', lambda: portal(True), (1, 4), entrance=[0, 2], note='front faces +X; tunnel at footprint tile (0,2); rails run along X into it')
    for kind in ('x', 'y', 'outer', 'inner'):
        for v in ('a', 'b', 'ore', 'crystal'):
            if kind == 'inner' and v == 'ore':
                continue
            add('cliff_%s_%s' % (kind, v), (lambda k=kind, vv=v: cliff_variant(k, vv)), kind=kind, height=CLIFF_H)
    for k in ('teal', 'gold', 'red'):
        add('ore_' + k, (lambda k=k: ore_rock_g(k)))
    add('rail_x', lambda: rail_straight(False), blocks=False, layer='ground', connects=['-x', '+x'])
    add('rail_y', lambda: rail_straight(True), blocks=False, layer='ground', connects=['-y', '+y'])
    for nm, (corner, con) in CURVES.items():
        add(nm, (lambda c=corner: rail_curve(c)), blocks=False, layer='ground', connects=con)
    add('rail_switch_x', lambda: rail_switch(False), blocks=False, layer='ground', connects=['-x', '+x', '+y'], note='lever on -Y edge')
    add('rail_switch_y', lambda: rail_switch(True), blocks=False, layer='ground', connects=['-y', '+y', '+x'], note='lever on -X edge')
    add('minecart_x', lambda: minecart(False), note='sits on rail_x; headlamp faces +X')
    add('minecart_y', lambda: minecart(True), note='sits on rail_y; headlamp faces +Y')
    add('crane_x', lambda: crane(False), (2, 2))
    add('crane_y', lambda: crane(True), (2, 2))
    add('shed_x', lambda: shed(False), (2, 2), note='door on +Y face')
    add('shed_y', lambda: shed(True), (2, 2), note='door on +X face')
    add('lantern_post_x', lambda: lantern_post(False))
    add('lantern_post_y', lambda: lantern_post(True))
    add('ore_crate', ore_crate)
    add('barrel', lambda: with_glows(barrel(), []))
    add('pick_rock', lambda: with_glows(pick_rock(), []))
    add('ore_sack', lambda: with_glows(ore_sack(), []), blocks=False)
    add('fence_x', lambda: with_glows(fence(False), []))
    add('fence_y', lambda: with_glows(fence(True), []))
    add('hardhat_rack', hardhat_rack)
    add('coffee_crate', lambda: with_glows(coffee_crate(), []))
    add('safety_sign', lambda: with_glows(safety_sign(), []))
    add('cone', lambda: with_glows(cone(), []), blocks=False)
    return C


def ground_catalog():
    G = {}
    for nm in GROUND_TILES:
        G[nm] = (lambda nm=nm: ground_tile(nm), {})
    for N in range(16):
        G['path_%02d' % N] = (lambda N=N: path_by_mask(N), {'mask': N})
    return G


def build(out_dir=OUT):
    os.makedirs(out_dir, exist_ok=True)
    meta = {
        'version': 1,
        'convention': {
            'anchor': '[ax, ay] = pixel in the PNG where world (0,0,0) lands = TOP vertex of the footprint-origin tile diamond (tile gx,gy).',
            'place': 'drawX = OX + 32*(gx-gy) - ax ; drawY = OY + 16*(gx+gy) - ay  (1x, no scaling).',
            'fp': '[w, d] tiles along +X (gx) and +Y (gy); occupies gx..gx+w-1, gy..gy+d-1.',
            'glows': 'gx, gy in tiles relative to the footprint origin (add the placed gx/gy); z = world height units (16 = one tile); r = radius px; c = "r,g,b".',
            'layer': 'ground = flat, bake into the floor layer under everything; static = depth-sorted object.',
            'ground_tiles': 'ground_* / path_* are 64x32 diamonds, anchor [32,0]. path_NN: NN = bitmask of neighbours that are also path: 1=-X(gx-1) 2=+X(gx+1) 4=-Y(gy-1) 8=+Y(gy+1).',
            'cliff': 'cliff_x_*: floor only at +Y; cliff_y_*: floor only at +X; cliff_outer_*: floor at +X and +Y (also run end-caps); cliff_inner_*: floor only diagonal (+X,+Y). Height 64 world units.',
        },
        'sprites': {},
    }
    for name, e in catalog().items():
        spr = e['make']()
        glows = getattr(spr, 'glows', []) or []
        img, (ax, ay) = trimmed(spr.finish())
        img.save(os.path.join(out_dir, name + '.png'))
        d = {'file': name + '.png', 'w': img.width, 'h': img.height, 'anchor': [ax, ay], 'fp': e['fp'],
             'blocks': e['blocks'], 'layer': e['layer'], 'glows': glows}
        d.update(e['extra'])
        meta['sprites'][name] = d
    for name, (make, extra) in ground_catalog().items():
        img = make()
        img.save(os.path.join(out_dir, name + '.png'))
        d = {'file': name + '.png', 'w': 64, 'h': 32, 'anchor': [32, 0], 'fp': [1, 1], 'blocks': False, 'layer': 'ground', 'glows': []}
        d.update(extra)
        meta['sprites'][name] = d
    with open(os.path.join(out_dir, 'mine_props.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    return meta


# ───────────────────────── 미리보기: 14x14 채석장 장면 ─────────────────────────
PX = os.path.normpath(os.path.join(HERE, '../../public/assets/guild/px'))


def char_frame(name, frame='down'):
    cj = json.load(open(os.path.join(PX, 'chars_v5/chars.json'), encoding='utf-8'))
    k = cj['frames'].index(frame)
    sheet = Image.open(os.path.join(PX, 'chars_v5', name + '.png')).convert('RGBA')
    fw, fh = cj['frameW'], cj['frameH']
    return sheet.crop((k * fw, 0, k * fw + fw, fh)), cj['foot']


def scene_layout():
    """(이름, gx, gy) 목록 + 길 타일 집합."""
    N = 14
    P = []
    path = {(7, y) for y in range(8, 14)} | {(x, 11) for x in range(8, 13)} | {(x, 8) for x in range(3, 7)}
    # 뒤 절벽: gy=0 줄(X 방향) + gx=0 줄(Y 방향), (0,0) 안쪽 모서리. 입구 4칸 = gx 5..8
    CX = {1: 'a', 2: 'ore', 3: 'b', 4: 'crystal', 9: 'a', 10: 'b', 11: 'ore', 12: 'a', 13: 'crystal'}
    CY = ['a', 'b', 'a', 'crystal', 'b', 'a', 'ore', 'b', 'a', 'b', 'crystal', 'a']
    P.append(('cliff_inner_crystal', 0, 0))
    for gx, v in CX.items():
        P.append(('cliff_x_' + v, gx, 0))
    P.append(('portal_x', 5, 0))
    for gy in range(1, N - 1):
        P.append(('cliff_y_' + CY[gy - 1], 0, gy))
    P.append(('cliff_outer_b', 0, N - 1))
    # 레일: 입구(7,0) 앞으로 Y 방향, (7,4) 분기 → +X → (10,4) 굽어 +Y
    for gy in (1, 2, 3, 5, 6, 7):
        P.append(('rail_y', 7, gy))
    P.append(('rail_switch_y', 7, 4))
    P.append(('rail_x', 8, 4))
    P.append(('rail_x', 9, 4))
    P.append(('rail_curve_mx_py', 10, 4))
    P.append(('rail_y', 10, 5))
    P.append(('rail_y', 10, 6))
    P.append(('minecart_y', 7, 2))
    P.append(('minecart_x', 9, 4))
    P += [('crane_y', 11, 1), ('shed_x', 2, 2), ('hardhat_rack', 4, 2), ('coffee_crate', 4, 3),
          ('lantern_post_x', 5, 4), ('lantern_post_y', 9, 9), ('lantern_post_x', 2, 12),
          ('ore_teal', 12, 6), ('ore_gold', 2, 6), ('ore_red', 11, 9), ('ore_teal', 1, 9),
          ('ore_crate', 8, 1), ('barrel', 4, 1), ('barrel', 9, 1), ('pick_rock', 3, 5), ('ore_sack', 4, 5),
          ('safety_sign', 6, 3), ('cone', 8, 5), ('cone', 6, 6), ('cone', 13, 10)]
    for gx in range(1, 6):
        P.append(('fence_x', gx, 13 - 0))
    for gy in range(4, 9):
        P.append(('fence_y', 13, gy))
    return P, path


def compose(meta, out_dir=OUT, scale_list=(1, 2), save_dir=None):
    N = 14
    OXs, OYs = 32 * N + 40, 150
    W, H = 64 * N + 80, 32 * N + 150 + 60
    im = Image.new('RGBA', (W, H), (24, 22, 26, 255))
    S = meta['sprites']
    cache = {}

    def get(nm):
        if nm not in cache:
            cache[nm] = Image.open(os.path.join(out_dir, S[nm]['file'])).convert('RGBA')
        return cache[nm]
    P, path = scene_layout()

    def put(nm, gx, gy):
        e = S[nm]
        im.alpha_composite(get(nm), (OXs + 32 * (gx - gy) - e['anchor'][0], OYs + 16 * (gx + gy) - e['anchor'][1]))
    # 1) 바닥
    order = ['ground_a', 'ground_a', 'ground_a', 'ground_b', 'ground_b', 'ground_c']   # 권장 비율 a 3 : b 2 : c 1
    for gy in range(N):
        for gx in range(N):
            if (gx, gy) in path:
                m = (1 if (gx - 1, gy) in path else 0) | (2 if (gx + 1, gy) in path else 0) | \
                    (4 if (gx, gy - 1) in path else 0) | (8 if (gx, gy + 1) in path else 0)
                put('path_%02d' % m, gx, gy)
            else:
                put(order[((gx * 73856093) ^ (gy * 19349663)) % 97 % len(order)], gx, gy)
    # 2) 바닥층(레일)
    for nm, gx, gy in P:
        if S[nm]['layer'] == 'ground':
            put(nm, gx, gy)
    # 3) 물체 + 캐릭터 깊이 정렬(발판 앞 꼭짓점 합)
    items = []
    for nm, gx, gy in P:
        e = S[nm]
        if e['layer'] != 'static':
            continue
        w, d = e['fp']
        items.append((gx + w + gy + d, 0, ('spr', nm, gx, gy)))
    chars = [('codex_mechanic', 8.5, 8.0, 'down'), ('claude_knight', 5.5, 7.0, 'side'), ('gemini_alchemist', 12.0, 12.5, 'down')]
    for cn, gx, gy, fr in chars:
        items.append((gx + gy + 1.0, 1, ('chr', cn, gx, gy, fr)))
    items.append((9.6 + 11.5 + 1.0, 1, ('slime', 9.6, 11.5)))
    items.sort(key=lambda t: (t[0], t[1]))
    glows = []
    for _, _, it in items:
        if it[0] == 'spr':
            _, nm, gx, gy = it
            put(nm, gx, gy)
            for g in S[nm]['glows']:
                glows.append((gx + g['gx'], gy + g['gy'], g['z'], g['r'], g['c']))
        elif it[0] == 'chr':
            _, cn, gx, gy, fr = it
            fimg, foot = char_frame(cn, fr)
            fimg = fimg.resize((fimg.width * 2, fimg.height * 2), Image.NEAREST)
            x = OXs + 32 * (gx - gy) - foot[0] * 2
            y = OYs + 16 * (gx + gy) - foot[1] * 2
            im.alpha_composite(fimg, (int(round(x)), int(round(y))))
        else:
            _, gx, gy = it
            sl = Image.open(os.path.join(PX, 'monsters/slime.png')).convert('RGBA').crop((0, 0, 36, 36))
            sl = sl.resize((72, 72), Image.NEAREST)
            im.alpha_composite(sl, (int(OXs + 32 * (gx - gy) - 36), int(OYs + 16 * (gx + gy) - 58)))
    base = im.copy()
    # 4) 빛(가산 방사형) — 클라이언트와 같은 의미의 간이 재현
    lit = add_glows(base, glows, OXs, OYs)
    outs = []
    for sc in scale_list:
        for tag, img in (('', lit),):
            o = img if sc == 1 else img.resize((img.width * sc, img.height * sc), Image.NEAREST)
            pth = os.path.join(save_dir, 'mine_scene_%dx%s.png' % (sc, tag))
            o.save(pth)
            outs.append(pth)
    return outs


def add_glows(img, glows, OXs, OYs, strength=0.55):
    W, H = img.size
    acc = [[0.0, 0.0, 0.0] for _ in range(W * H)]
    for gx, gy, z, r, c in glows:
        cr, cg, cb = [int(v) for v in c.split(',')]
        cx = OXs + 32 * (gx - gy)
        cy = OYs + 16 * (gx + gy) - z
        x0, x1, y0, y1 = int(cx - r), int(cx + r) + 1, int(cy - r), int(cy + r) + 1
        for y in range(max(0, y0), min(H, y1)):
            for x in range(max(0, x0), min(W, x1)):
                dd = math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
                if dd >= 1:
                    continue
                k = strength * (1 - dd) ** 2
                a = acc[y * W + x]
                a[0] += cr * k; a[1] += cg * k; a[2] += cb * k
    out = img.copy()
    px = out.load()
    for y in range(H):
        for x in range(W):
            a = acc[y * W + x]
            if a[0] or a[1] or a[2]:
                r, g, b, al = px[x, y]
                px[x, y] = (min(255, int(r + a[0] * 0.45)), min(255, int(g + a[1] * 0.45)), min(255, int(b + a[2] * 0.45)), al)
    return out


def contact_sheet(meta, out_dir=OUT, save_path=None, scale=2):
    from PIL import ImageDraw
    S = meta['sprites']
    names = list(S.keys())
    cells = []
    for nm in names:
        cells.append((nm, Image.open(os.path.join(out_dir, S[nm]['file'])).convert('RGBA')))
    cols = 8
    cw = max(i.width for _, i in cells if i.width < 200)
    cw = max(cw, 90) + 12
    rows_ = []
    row = []
    for c in cells:
        row.append(c)
        if len(row) == cols:
            rows_.append(row); row = []
    if row:
        rows_.append(row)
    # 넓은 그림(입구 등)은 칸 폭이 커질 수 있어 행별 너비 계산
    pad, lab = 8, 12
    widths = [sum(max(cw, i.width + 12) for _, i in r) for r in rows_]
    heights = [max(i.height for _, i in r) + lab + pad * 2 for r in rows_]
    W, H = max(widths) + pad * 2, sum(heights) + pad
    sheet = Image.new('RGBA', (W, H), (40, 36, 34, 255))
    dr = ImageDraw.Draw(sheet)
    y = pad
    for r, hgt in zip(rows_, heights):
        x = pad
        for nm, img in r:
            w = max(cw, img.width + 12)
            dr.rectangle([x, y, x + w - 4, y + hgt - pad], fill=(64, 56, 48, 255))
            ix = x + (w - 4 - img.width) // 2
            iy = y + hgt - pad - 4 - img.height
            sheet.alpha_composite(img, (ix, iy))
            a = S[nm]['anchor']
            sheet.putpixel((ix + a[0], iy + a[1]), (255, 60, 200, 255)) if 0 <= ix + a[0] < W and 0 <= iy + a[1] < H else None
            dr.text((x + 3, y + 2), nm, fill=(235, 225, 205, 255))
            x += w
        y += hgt
    sheet = sheet.resize((W * scale, H * scale), Image.NEAREST)
    sheet.save(save_path)
    return save_path


if __name__ == '__main__' and '--build' in sys.argv:
    meta = build()
    pv = sys.argv[sys.argv.index('--preview-dir') + 1] if '--preview-dir' in sys.argv else None
    print('sprites:', len(meta['sprites']))
    if pv:
        os.makedirs(pv, exist_ok=True)
        print(compose(meta, save_dir=pv))
        print(contact_sheet(meta, save_path=os.path.join(pv, 'mine_contact.png')))


if __name__ == '__main__' and '--zoom-cliff' in sys.argv:
    tmp = sys.argv[sys.argv.index('--zoom-cliff') + 1]
    parts = [(cliff_piece('x', v).finish(), k, 0, 40, 100) for k, v in enumerate('abcd')]
    preview_run(parts, 240, 170, 4, path=tmp)

if __name__ == '__main__' and '--test-cliff' in sys.argv:
    tmp = sys.argv[sys.argv.index('--test-cliff') + 1]
    parts = []
    for k, v in enumerate('abcd'):
        sp = cliff_piece('x', v).finish()
        parts.append((sp, k + 1, 0, 160, 110))
    for k, v in enumerate('abcd'):
        sp = cliff_piece('y', v).finish()
        parts.append((sp, 0, k + 1, 160, 110))
    parts.append((cliff_piece('inner', 'a').finish(), 0, 0, 160, 110))
    parts.append((cliff_piece('outer', 'b').finish(), 5, 1, 160, 110))
    parts.sort(key=lambda p: p[1] + p[2])
    preview_run(parts, 330, 300, 3, path=tmp)


if __name__ == '__main__' and '--test-ground' in sys.argv:
    d = sys.argv[sys.argv.index('--test-ground') + 1]
    ims = []
    for nm in GROUND_TILES:
        g = ground_tile(nm)
        ims.append(tile_3x3([[g] * 3] * 3, 3))
    mix = [ground_tile(n) for n in GROUND_TILES]
    ims.append(tile_3x3([[mix[0], mix[1], mix[2]], [mix[2], mix[0], mix[1]], [mix[1], mix[2], mix[0]]], 3))
    P = lambda N: path_by_mask(N)
    ims.append(tile_3x3([[mix[0], P(8), mix[1]], [P(2), P(1 | 4 | 8), P(1)], [mix[1], P(4), mix[2]]], 3))
    W = sum(i.width for i in ims[:3]); out = Image.new('RGBA', (W, ims[0].height * 2), (0, 0, 0, 255))
    x = 0
    for k, i in enumerate(ims):
        out.paste(i, ((k % 3) * ims[0].width, (k // 3) * ims[0].height))
    out.save(d)


if __name__ == '__main__' and '--test-portal' in sys.argv:
    d = sys.argv[sys.argv.index('--test-portal') + 1]
    out = Image.new('RGBA', (560, 240), (30, 28, 34, 255))
    x = 4
    for sw in (False, True):
        img, anc = trimmed(portal(sw).finish())
        out.alpha_composite(img, (x, 4)); x += img.width + 10
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save(d)
