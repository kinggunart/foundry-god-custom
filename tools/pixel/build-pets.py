# 사무실 펫 스프라이트 (손도트)
# - 길드원(chars_v5)과 같은 외곽선 #120d14, 왼쪽 위 빛, 1px 눈
# - 부위(머리·몸·꼬리·다리 띠)를 손으로 찍고, 프레임마다 정해진 위치에 겹쳐 찍는다(번짐·필터 없음)
# 사용: python build-pets.py OUT_DIR [--preview DIR]
import sys, os, json
from PIL import Image, ImageColor

FW, FH = 24, 22
FOOT = [12, 21]

O = '#120d14'
COMMON = {'o': O, 'e': '#1b1626', 'W': '#ffffff'}


def blank():
    return [['.'] * FW for _ in range(FH)]


def stamp(c, rows, x, y):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == '.':
                continue
            X, Y = x + i, y + j
            if 0 <= X < FW and 0 <= Y < FH:
                c[Y][X] = ' ' if ch == '_' else ch   # '_' = 지우기(투명)
    return c


def compose(*parts):
    c = blank()
    for rows, x, y in parts:
        stamp(c, rows, x, y)
    return [''.join(r).replace(' ', '.') for r in c]


def swap(rows, m):
    return [''.join(m.get(ch, ch) for ch in r) for r in rows]


def shift(rows, dx, dy):
    c = blank()
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != '.' and 0 <= i + dx < FW and 0 <= j + dy < FH:
                c[j + dy][i + dx] = ch
    return [''.join(r) for r in c]


# ═════════════════════════ 시바 ═════════════════════════
SHIBA_PAL = {
    'F': '#e5873a', 'f': '#f7b261', 'G': '#b55a26', 'g': '#7f3a1c',
    'S': '#fdedd6', 's': '#e6c59c', 'p': '#f09a8c', 'n': '#2c1a20',
    'R': '#d6453c', 'r': '#9c2b2f', 'Y': '#f6c650', 't': '#e8707a',
}
SH = {}
SH['head'] = [
    ".o.......o.",
    "ofo.....oFo",
    "oFpooooopFo",
    "oFfFFFFFFFo",
    "oFFSFFFSFFo",
    "oFFeFFFeFFo",
    "oFSSSnSSSFo",
    ".oSSoSoSSo.",
    "..osSSSso..",
    "...ooooo...",
]
SH['tail'] = [
    "..ooo..",
    ".offFo.",
    "ofFSSFo",
    "oFSoSFo",
    ".oFFFo.",
]
SH['body'] = [
    "..oooooooooo..",
    ".offfffffffFo.",
    "oFfFFFFFFFFFGo",
    "oFFFFFFFFFFFGo",
    "oGFFFFFFFFFGGo",
    ".oGSSSSSSSSGo.",
    "..oooooooooo..",
]

# 다리 한 개(2px 굵기): 위 1줄은 몸 밑 외곽선과 이어지는 줄
LEG = {
    'st': ["oFFo", "oFFo", "oSSo", "oooo"],
    'lg': ["oFFo", "oFFo", "oFFo", "oSSo", "oooo"],        # 한 줄 긴 다리(몸이 한 칸 올라갈 때)
    'fw': ["oFFo.", "oFFo.", ".oSSo", ".oooo"],             # 앞으로 뻗기
    'bk': [".oFFo", ".oFFo", "oSSo.", "oooo."],             # 뒤로 차기
    'up': ["oFFo", "oSSo", "oooo"],                          # 들어 올린 발(짧게)
}
FAR = {'F': 'G', 'S': 's', 'f': 'G'}


def legs(kind_nb, kind_fb, kind_nf, kind_ff, y=18, xs=(5, 7, 11, 13), leg=None):
    """y = 몸 밑 외곽선 줄. 몸을 찍은 뒤에 찍어 외곽선을 다리로 잇는다.
    먼 다리 먼저, 가까운 다리 나중(가까운 다리가 덮는다). 'bk'는 한 칸 왼쪽 시작"""
    L = leg or LEG
    out = []
    for k, x, far in ((kind_fb, xs[1], True), (kind_ff, xs[3], True), (kind_nb, xs[0], False), (kind_nf, xs[2], False)):
        rows = L[k]
        if far:
            rows = swap(rows, FAR)
        dx = -1 if k == 'bk' else 0
        out.append((rows, x + dx, y))
    return out


SH['tail2'] = [
    "...ooo.",
    "..offFo",
    ".ofSSFo",
    ".oSoSFo",
    "..oFFo.",
]
SH['tailup'] = [
    ".ooo...",
    "offFo..",
    "oFSSFo.",
    "oFSoSFo",
    ".oFFFFo",
]
# 옆모습 머리: 3/4 방향, 주둥이가 오른쪽으로 나온다(고양이는 납작한 얼굴이라 개와 실루엣이 갈린다)
SH['head34'] = [
    ".o.......o...",
    "ofo.....ofo..",
    "oFpooooopFo..",
    "oFfFFFFFFFFo.",
    "oFFFSFFFSFFo.",
    "oFFFeFFFeFFo.",
    "oFFSSSFFSSSSn",
    ".oFSSSSSSSso.",
    "..oFsssssoo..",
    "...ooooooo...",
]
LEG.update({
    'fw': ["oFFo..", ".oFFo.", "..oSSo", "..oooo"],
    'bk': ["..oFFo", ".oFFo.", "oSSo..", "oooo.."],
})


def face(head, kind, eyes=(3, 7)):
    h = [list(r) for r in head]
    ey = next(i for i, r in enumerate(h) if 'e' in r)
    for x in eyes:
        base = h[ey][x - 1] if h[ey][x - 1] not in 'oe' else 'F'
        if kind == 'blink':
            h[ey][x] = 'G'
        elif kind == 'sleep':
            h[ey][x] = 'g'; h[ey][x - 1] = 'G' if h[ey][x - 1] != 'o' else 'o'
        elif kind == 'happy':      # ^ 눈
            h[ey - 1][x] = 'o'; h[ey][x] = base; h[ey][x - 1] = 'o'; h[ey][x + 1] = 'o'
    if kind == 'happy':            # 벌린 입·혀
        my = ey + 2
        mx = [i for i, c in enumerate(h[my]) if c == 'S']
        if mx:
            c = mx[len(mx) // 2 + 1] if len(mx) > 4 else mx[len(mx) // 2]
            h[my][c] = 't'; h[my + 1][c] = 't' if h[my + 1][c] != 'o' else 'o'
    return [''.join(r) for r in h]


SH['sitbody'] = [
    ".....ooooo...",
    "...oofffffo..",
    "..ofFFFFFFGo.",
    ".ofFFFFFFFGo.",
    ".oFFFFFFFoSSo",
    "oFFFFFFFoFSSo",
    "oFFFFFFoFFSo.",
    "oGFFFFoSoFSo.",
    "oGGGGoSSoSSo.",
    ".oooooooooo..",
]
SH['lie'] = [
    "....oooooo....",
    "..oofffffFoo..",
    ".offFFFFFFFFo.",
    "ofFFFFFFFFFFGo",
    "oFFFFFFFFFFFGo",
    "oGFFFFFFFFFGGo",
    ".oooooooooooo.",
]
SH['lie2'] = [
    "...oooooooo...",
    ".oofffffffFoo.",
    "offFFFFFFFFFGo",
    "oFFFFFFFFFFFGo",
    "oFFFFFFFFFFFGo",
    "oGFFFFFFFFFGGo",
    ".oooooooooooo.",
]
SH['taillie'] = [
    ".ooo..",
    "ofFFo.",
    "oFSoFo",
    "oFSSFo",
    ".oooo.",
]
SH['paws'] = ["oSSoSo", "oooooo"]
SH['headback'] = [
    ".o.......o.",
    "ofo.....ofo",
    "oFFooooofFo",
    "oFfFFFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    ".oFFFFFFGo.",
    "..oGGGGGo..",
    "...ooooo...",
]
SH['front'] = [
    "..ooooooo..",
    ".oFSSSSSGo.",
    "..oSSSSSo..",
    "..oFFoFFo..",
    ".ooFFoFFoo.",
    "oGoSSoSSoGo",
    "ooooooooooo",
]
SH['frontL'] = [   # 앞모습 걷기: 왼발 들기
    "..ooooooo..",
    ".oFSSSSSGo.",
    "..oSSSSSo..",
    "..oFFoFFo..",
    ".ooSSoFFoo.",
    "oGoooooSSGo",
    "ooo..oooooo",
]
SH['back'] = [
    "..ooooooo..",
    ".oFFFFFFGo.",
    ".oFFFFFFGo.",
    "..oFFFFGo..",
    "..oFFoFGo..",
    ".ooSSoSSoo.",
    "..ooooooo..",
]
SH['backL'] = [
    "..ooooooo..",
    ".oFFFFFFGo.",
    ".oFFFFFFGo.",
    "..oFFFFGo..",
    "..oSSoFGo..",
    ".ooooosSoo.",
    "......ooo..",
]
SH['tailback'] = [
    ".ooo.",
    "oFfFo",
    "oSoFo",
    "oSSGo",
    ".ooo.",
]
SH['collar'] = ["oRRo", "oRYo"]


def mirror(rows):
    return [r[::-1] for r in rows]


def dog_frames(P, legset=None, body_y=12, leg_y=18, head_xy=(11, 6), tail_xy=(2, 8), sit_head=(10, 5), collar_xy=(11, 14)):
    """개 공통 리그: 부위만 바꿔 시바·코기를 만든다"""
    f = {}
    H, H4 = P['head'], P['head34']
    E4 = P.get('eyes34', (4, 8))
    E = P.get('eyes', (3, 7))
    hx, hy = head_xy
    tx, ty = tail_xy
    cx, cy = collar_xy
    toff = P.get('tailoff', {})
    def side(head=H4, tail='tail', dy=0, hdy=0, lg=('st', 'st', 'st', 'st')):
        ox, oy = toff.get(tail, (0, 0))
        return compose((P[tail], tx + ox, ty + dy + oy), (P['body'], 3, body_y + dy), *legs(*lg, y=leg_y + dy, leg=legset, xs=P.get('legx', (5, 7, 11, 13))),
                       (P['collar'], cx, cy + dy), (head, hx, hy + dy + hdy))
    f['side'] = side()
    f['side_idle2'] = side(tail='tail2')
    f['side_blink'] = side(head=face(H4, 'blink', E4))
    f['side_walk1'] = side(lg=('bk', 'fw', 'fw', 'bk'))
    f['side_walk2'] = side(tail='tail2', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['side_walk3'] = side(lg=('fw', 'bk', 'bk', 'fw'))
    f['side_walk4'] = side(tail='tail2', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    sx, sy = sit_head
    st = P.get('sit_tail', (2, 11))
    sb = P.get('sitbody_xy', (4, 12))
    f['sit'] = compose((P['tail'], *st), (P['sitbody'], *sb), (H4, sx, sy))
    f['sit_blink'] = compose((P['tail'], *st), (P['sitbody'], *sb), (face(H4, 'blink', E4), sx, sy))
    lh = P.get('lie_head', (10, 12))
    f['sleep1'] = compose((P['taillie'], 1, 17), (P['lie'], 3, 15), (face(H4, 'sleep', E4), *lh), (P['paws'], 17, 20))
    f['sleep2'] = compose((P['taillie'], 1, 17), (P['lie2'], 3, 15), (face(H4, 'sleep', E4), *lh), (P['paws'], 17, 20))
    f['happy'] = side(head=face(H4, 'happy', E4), tail='tailup', dy=-1, hdy=-1, lg=('lg', 'lg', 'up', 'up'))
    fy = P.get('front_y', 15)
    fh = P.get('front_head_y', 6)
    hx2 = P.get('front_head_x', 7)
    f['down'] = compose((P['front'], 7, fy), (H, hx2, fh))
    f['down_blink'] = compose((P['front'], 7, fy), (face(H, 'blink', E), hx2, fh))
    f['down_walk1'] = compose((P['frontL'], 7, fy), (H, hx2, fh))
    f['down_walk2'] = compose((mirror(P['frontL']), 7, fy), (H, hx2, fh))
    tb = P.get('tailback_xy', (10, 14))
    HB = P['headback']
    f['up'] = compose((P['back'], 7, fy), (HB, hx2, fh), (P['tailback'], *tb))
    f['up_walk1'] = compose((P['backL'], 7, fy), (HB, hx2, fh), (P['tailback'], *tb))
    f['up_walk2'] = compose((mirror(P['backL']), 7, fy), (HB, hx2, fh), (P['tailback'], *tb))
    return f


def shiba_frames():
    return dog_frames(SH)


# ═════════════════════════ 코기 ═════════════════════════
CORGI_PAL = {
    'F': '#eda04a', 'f': '#ffcf7e', 'G': '#bb6a2c', 'g': '#7d3d1a',
    'S': '#fbf7ee', 's': '#d9cfbf', 'p': '#f09a8c', 'n': '#2c1a20',
    'R': '#3f72d6', 'r': '#2a4c9e', 'Y': '#f6c650', 't': '#e8707a',
}
CG = {}
CG['head34'] = [
    ".o.......o...",
    "ofo.....ofo..",
    "oFpo...opFo..",
    "oFppoooppFo..",
    "oFfFFSFFFFFo.",
    "oFFFeSSFeFFo.",
    "oFFSSSSSSSSSn",
    ".oFSSSSSSSso.",
    "..ossssssoo..",
    "...ooooooo...",
]
CG['head'] = [
    ".o.......o.",
    "ofo.....ofo",
    "oFpo...opFo",
    "oFppoooppFo",
    "oFfFFSFFFFo",
    "oFFeFSFeFFo",
    "oFSSSnSSSFo",
    ".oSSoSoSSo.",
    "..osssssso.",
    "...ooooooo.",
]
CG['head'][8] = "..osssso..."[:11]
CG['head'] = [
    ".o.......o.",
    "ofo.....ofo",
    "oFpo...opFo",
    "oFppoooppFo",
    "oFfFFSFFFFo",
    "oFFeFSFeFFo",
    "oFSSSnSSSFo",
    ".oSSoSoSSo.",
    "..osSSSso..",
    "...ooooo...",
]
CG['headback'] = [
    ".o.......o.",
    "ofo.....ofo",
    "oFFo...oFFo",
    "oFFFoooFFFo",
    "oFfFFFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    ".oFFFFFFGo.",
    "..oGGGGGo..",
    "...ooooo...",
]
CG['body'] = [
    "..ooooooooooo..",
    ".offffffffffFo.",
    "oFfFFFFFFFFFFGo",
    "oFFFFFFFFFFFFGo",
    "oFFFFFFFFFFFGGo",
    ".oSSSSSSSSSSSo.",
    "..ooooooooooo..",
]
# 꼬리 대신 엉덩이 털뭉치(흰 털)
CG['tail'] = [".oo", "oSS", "osS", ".oo"]
CG['tail2'] = [".oo", "oSS", "oSs", ".oo"]
CG['tailup'] = [".oo", "oSS", "oSS", "osS", ".oo"]
CG['taillie'] = []
CG['collar'] = ["oRRo", "oRYo"]
CORGI_LEG = {
    'st': ["oFFo", "oSSo", "oooo"],
    'lg': ["oFFo", "oFFo", "oSSo", "oooo"],
    'fw': ["oFFo.", ".oSSo", ".oooo"],
    'bk': [".oFFo", "oSSo.", "oooo."],
    'up': ["oSSo", "oooo"],
}
CG['sitbody'] = [
    "......ooooo..",
    "....oofffffo.",
    "..offFFFFFFGo",
    ".ofFFFFFFFoSo",
    ".oFFFFFFFoSSo",
    "oFFFFFFFoSSSo",
    "oGFFFFFoSSSo.",
    "oSSGGGoSSoSo.",
    ".ooooooooooo.",
]
CG['lie'] = [
    "....oooooooo...",
    "..oofffffffFoo.",
    ".offFFFFFFFFFGo",
    "oFFFFFFFFFFFFGo",
    "oSSSSSSSSSSSSSo",
    ".ooooooooooooo.",
]
CG['lie2'] = [
    "...ooooooooo...",
    ".oofffffffffFo.",
    "offFFFFFFFFFFGo",
    "oFFFFFFFFFFFFGo",
    "oSSSSSSSSSSSSSo",
    ".ooooooooooooo.",
]
CG['paws'] = ["oSSoSo", "oooooo"]
CG['front'] = [
    "..ooooooo..",
    ".oFSSSSSGo.",
    ".oFSSSSSGo.",
    "..oSSoSSo..",
    "oGoSSoSSoGo",
    "ooooooooooo",
]
CG['frontL'] = [
    "..ooooooo..",
    ".oFSSSSSGo.",
    ".oFSSSSSGo.",
    "..oSSoSSo..",
    "oGooooSSoGo",
    "ooo..oooooo",
]
CG['back'] = [
    ".ooooooooo.",
    "oFFFFoFFFGo",
    "oFfSSoSSFGo",
    ".oSSSoSSSo.",
    ".oSSoooSSo.",
    ".oooo.oooo.",
]
CG['backL'] = [
    ".ooooooooo.",
    "oFFFFoFFFGo",
    "oFfSSoSSFGo",
    ".oSSSoSSSo.",
    ".ooooooSSo.",
    "......oooo.",
]
CG['tailback'] = []
CG['legx'] = (5, 7, 13, 15)
CG['front_y'] = 16
CG['front_head_y'] = 7
CG['sit_tail'] = (3, 15)
CG['sitbody_xy'] = (4, 13)
CG['lie_head'] = (10, 12)


def corgi_frames():
    return dog_frames(CG, legset=CORGI_LEG, body_y=13, leg_y=19, head_xy=(11, 7), tail_xy=(1, 14), sit_head=(10, 6), collar_xy=(11, 15))


# ═════════════════════════ 고양이(치즈 태비·턱시도 검은 고양이) ═════════════════════════
# 같은 격자에 팔레트만 다르게: G = 줄무늬/그늘, S = 주둥이·가슴, P = 발
TABBY_PAL = {
    'F': '#f2a24c', 'f': '#ffd08a', 'G': '#c8692a', 'g': '#8a4320',
    'S': '#fdf0dc', 's': '#e6c8a0', 'P': '#fdf0dc', 'p': '#f3a0a0', 'n': '#e0707a', 't': '#e8707a',
    'R': '#3fae5a', 'Y': '#f6c650',
}
TUX_PAL = {
    'F': '#34323a', 'f': '#55525c', 'G': '#26242a', 'g': '#1a181d',
    'S': '#f6f3ea', 's': '#cfc8bb', 'P': '#f6f3ea', 'p': '#e89a9a', 'n': '#f0a0a8', 't': '#e8707a',
    'e': '#e9dc4a', 'R': '#d6453c', 'Y': '#f6c650',
}
CT = {}
CT['head'] = [
    ".o.......o.",
    "oFo.....oFo",
    "opFoooooFpo",
    "oFFFGFGFFFo",
    "oFfFGFGFFFo",
    "oFFeFFFeFFo",
    "oSSFFnFFSSo",
    ".oSSSSSSSo.",
    "..ooooooo..",
]
CT['headback'] = [
    ".o.......o.",
    "oFo.....oFo",
    "oFFoooooFFo",
    "oFfFGFGFFFo",
    "oFFFGFGFFFo",
    "oFFFFFFFFGo",
    "oFFFFFFFFGo",
    ".oGFFFFFGo.",
    "..ooooooo..",
]
CT['body'] = [
    "..oooooooo..",
    ".ofGffGffGfo",
    "oFGFFGFFGFGo",
    "oFFFFFFFFFGo",
    ".oSSSSSSSSo.",
    "..oooooooo..",
]
# 꼬리는 몸 다음에 찍는다: 마지막 두 줄이 엉덩이 모서리 외곽선을 덮어 이어진다
CT['tail'] = [
    "..oo.",
    ".oFfo",
    ".oGFo",
    "oFFo.",
    "oFGo.",
    "oFFo.",
    ".oFFo",
    ".oFF.",
]
CT['tail2'] = [
    ".oo..",
    "oFfo.",
    "oGFo.",
    ".oFFo",
    ".oGFo",
    ".oFFo",
    ".oFFo",
    ".oFF.",
]
CT['tailup'] = [
    "..oo.",
    ".oFfo",
    ".oGFo",
    ".oFFo",
    ".oGFo",
    ".oFFo",
    ".oFFo",
    ".oFF.",
]
CAT_LEG = {
    'st': ["oFFo", "oPPo", "oooo"],
    'lg': ["oFFo", "oFFo", "oPPo", "oooo"],
    'fw': ["oFFo.", ".oPPo", ".oooo"],
    'bk': [".oFFo", "oPPo.", "oooo."],
    'up': ["oPPo", "oooo"],
}
# 앉기: 엉덩이·뒷다리 둥글게, 앞다리 곧게, 꼬리는 바닥을 따라 앞으로 감는다 (머리는 x9..19, y6..14)
CT['sit'] = [
    "....ooooooo....",
    "...oFFFFFSSo...",
    "..oFGFFFFSSo...",
    "..oFFGFFoSSo...",
    ".oFFFFGFoSSo...",
    ".oFGFFFFoFFo...",
    "oFFFFFFoFoFFo..",
    "oGFFFFoPPoPPo..",
    "oGGoooooooooooo",
    ".oFGFGFFGFGFFGo",
    "..oooooooooooo.",
]
CT['lie'] = [
    "...oooooooo..",
    ".oofGffGffoo.",
    "oFFGFFGFFGFGo",
    "oFFFFFFFFFFGo",
    "oGFFFFFFFFGGo",
    ".ooooooooooo.",
]
CT['lie2'] = [
    "..ooooooooo..",
    ".ofGffGffGfo.",
    "oFFGFFGFFGFGo",
    "oFFFFFFFFFFGo",
    "oGFFFFFFFFGGo",
    ".ooooooooooo.",
]
CT['lietail'] = ["oooooooo..", "oFGFGFFGoo", ".ooooooooo"]
CT['front'] = [
    "..ooooooo..",
    ".oFFSSSFFo.",
    ".oFoSSSoGo.",
    "..oFFoFFo..",
    ".ooPPoPPoo.",
    ".ooooooooo.",
]
CT['frontL'] = [
    "..ooooooo..",
    ".oFFSSSFFo.",
    ".oFoSSSoGo.",
    "..oPPoFFo..",
    ".oooooPPoo.",
    ".....oooo..",
]
CT['back'] = [
    "..ooooooo..",
    ".oFGFFFGFo.",
    ".oFFFFFFGo.",
    "..oFFoFGo..",
    ".ooPPoPPoo.",
    ".ooooooooo.",
]
CT['backL'] = [
    "..ooooooo..",
    ".oFGFFFGFo.",
    ".oFFFFFFGo.",
    "..oPPoFGo..",
    ".oooooPPoo.",
    "......ooo..",
]
CT['tailback'] = [
    ".oo.",
    "oFfo",
    "oFFo",
    ".oFo",
    ".oFo",
    ".oFo",
]
CT['tailfront'] = [
    ".oo.",
    "oFfo",
    "oGFo",
    "oFFo",
    "oFo.",
    "oFo.",
]


def cat_frames():
    P = CT
    f = {}
    H = P['head']
    E = (3, 7)
    def side(head=H, tail='tail', dy=0, hdy=0, lg=('st', 'st', 'st', 'st')):
        return compose((P['body'], 3, 14 + dy), (P[tail], 1, 8 + dy), *legs(*lg, y=19 + dy, leg=CAT_LEG, xs=(4, 6, 10, 12)),
                       (head, 11, 8 + dy + hdy))
    f['side'] = side()
    f['side_idle2'] = side(tail='tail2')
    f['side_blink'] = side(head=face(H, 'blink', E))
    f['side_walk1'] = side(lg=('bk', 'fw', 'fw', 'bk'))
    f['side_walk2'] = side(tail='tail2', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['side_walk3'] = side(lg=('fw', 'bk', 'bk', 'fw'))
    f['side_walk4'] = side(tail='tail2', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['sit'] = compose((P['sit'], 5, 11), (H, 9, 5))
    f['sit_blink'] = compose((P['sit'], 5, 11), (face(H, 'blink', E), 9, 5))
    f['sleep1'] = compose((P['lie'], 4, 16), (face(H, 'sleep', E), 12, 13), (P['lietail'], 6, 19))
    f['sleep2'] = compose((P['lie2'], 4, 16), (face(H, 'sleep', E), 12, 13), (P['lietail'], 6, 19))
    f['happy'] = side(head=face(H, 'happy', E), tail='tailup', dy=-1, hdy=-1, lg=('lg', 'lg', 'up', 'up'))
    f['down'] = compose((P['tailfront'], 15, 11), (P['front'], 6, 16), (H, 6, 8))
    f['down_blink'] = compose((P['tailfront'], 15, 11), (P['front'], 6, 16), (face(H, 'blink', E), 6, 8))
    f['down_walk1'] = compose((P['tailfront'], 15, 11), (P['frontL'], 6, 16), (H, 6, 8))
    f['down_walk2'] = compose((P['tailfront'], 15, 11), (mirror(P['frontL']), 6, 16), (H, 6, 8))
    f['up'] = compose((P['back'], 6, 16), (P['headback'], 6, 8), (P['tailback'], 10, 12))
    f['up_walk1'] = compose((P['backL'], 6, 16), (P['headback'], 6, 8), (P['tailback'], 10, 12))
    f['up_walk2'] = compose((mirror(P['backL']), 6, 16), (P['headback'], 6, 8), (P['tailback'], 10, 12))
    return f


# ═════════════════════════ 햄스터 ═════════════════════════
HAM_PAL = {
    'F': '#f0b45c', 'f': '#ffd890', 'G': '#c47f3a', 'g': '#8a5426',
    'S': '#fff5e6', 's': '#e8d6be', 'p': '#f3a0a0', 'P': '#f5a5a0', 'n': '#e0707a', 't': '#e8707a',
    'k': '#4a4448', 'K': '#efe8da',
}
HM = {}
HM['side'] = [
    ".......oo...",
    "....ooopfo..",
    "..ooffFFFFo.",
    ".ofFFFFFFeFo",
    "oFFFFFFFSSSn",
    "oFFFFFFSSSSo",
    "oGFFFSSSSSo.",
    ".ooPoooPPo..",
]
HM['side_b'] = [   # 걷기: 발 바꾸기
    ".......oo...",
    "....ooopfo..",
    "..ooffFFFFo.",
    ".ofFFFFFFeFo",
    "oFFFFFFFSSSn",
    "oFFFFFFSSSSo",
    "oGFFFSSSSSo.",
    ".oPPooooPo..",
]
HM['side_up'] = [  # 걷기: 한 칸 들썩(발이 아래로)
    ".......oo...",
    "....ooopfo..",
    "..ooffFFFFo.",
    ".ofFFFFFFeFo",
    "oFFFFFFFSSSn",
    "oFFFFFFSSSSo",
    "oGFFFSSSSSo.",
    ".oooooooooo.",
    "..oP...oP...",
]
HM['idle2'] = [    # 코 씰룩 + 볼 부풀기
    ".......oo...",
    "....ooopfo..",
    "..ooffFFFFo.",
    ".ofFFFFFFeFo",
    "oFFFFFFFSSSSn",
    "oFFFFFFSSSSSo",
    "oGFFFSSSSSo..",
    ".ooPoooPPo...",
]
HM['front'] = [
    ".oo.....oo.",
    "opfooooofpo",
    "oFfFFFFFFFo",
    "oFFeFFFeFFo",
    "oSSSSnSSSSo",
    "oFSSSSSSSGo",
    ".oFSSSSSGo.",
    "..oPoooPo..",
]
HM['frontL'] = [
    ".oo.....oo.",
    "opfooooofpo",
    "oFfFFFFFFFo",
    "oFFeFFFeFFo",
    "oSSSSnSSSSo",
    "oFSSSSSSSGo",
    ".oFSSSSSGo.",
    "..oooooPo..",
]
HM['back'] = [
    ".oo.....oo.",
    "oFfooooofFo",
    "oFfFFFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    "oGFFFFFFFGo",
    ".oGFFFFFGo.",
    "..oPoooPo..",
]
HM['backL'] = [
    ".oo.....oo.",
    "oFfooooofFo",
    "oFfFFFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    "oGFFFFFFFGo",
    ".oGFFFFFGo.",
    "..oooooPo..",
]
HM['eat'] = [      # 서서 해바라기씨 먹기
    ".oo.....oo.",
    "opfooooofpo",
    "oFfFFFFFFFo",
    "oFFeFFFeFFo",
    "oSSSSnSSSSo",
    "oFSSSSSSSFo",
    "oFSSPKkPSFo",
    "oGSSSkKSSGo",
    ".oGSSSSSGo.",
    "..oPoooPo..",
]
HM['curl'] = [
    "....oooooo..",
    "..ooffFFFFo.",
    ".ofFFFFFFFFo",
    "oFFFFFFGGFFo",
    "oFFFFFFFSSSn",
    "oGFFFFSSSSSo",
    ".ooooooooooo",
]
HM['curl2'] = [
    "............",
    "...ooooooo..",
    ".oofFFFFFFo.",
    "oFFFFFFGGFFo",
    "oFFFFFFFSSSn",
    "oGFFFFSSSSSo",
    ".ooooooooooo",
]


def ham_frames():
    P = HM
    f = {}
    x, y = 6, 14
    f['side'] = compose((P['side'], x, y))
    f['side_idle2'] = compose((P['idle2'], x, y))
    f['side_blink'] = compose((swap(P['side'], {'e': 'G'}), x, y))
    f['side_walk1'] = compose((P['side'], x, y))
    f['side_walk2'] = compose((P['side_up'], x, y - 1))
    f['side_walk3'] = compose((P['side_b'], x, y))
    f['side_walk4'] = compose((P['side_up'], x, y - 1))
    f['sit'] = compose((P['eat'], 7, 12))
    f['sit_blink'] = compose((face(P['eat'], 'blink'), 7, 12))
    f['sleep1'] = compose((P['curl'], x, 15))
    f['sleep2'] = compose((P['curl2'], x, 15))
    hap = face(P['front'], 'happy')
    f['happy'] = compose((hap, 7, 12), (["o", "P", "o"], 6, 15), (["o", "P", "o"], 18, 15))
    f['down'] = compose((P['front'], 7, 14))
    f['down_blink'] = compose((face(P['front'], 'blink'), 7, 14))
    f['down_walk1'] = compose((P['frontL'], 7, 14))
    f['down_walk2'] = compose((mirror(P['frontL']), 7, 14))
    f['up'] = compose((P['back'], 7, 14))
    f['up_walk1'] = compose((P['backL'], 7, 14))
    f['up_walk2'] = compose((mirror(P['backL']), 7, 14))
    return f


# ═════════════════════════ 로봇청소기 ═════════════════════════
VAC_PAL = {
    'W': '#f2f5f8', 'M': '#c9d2dc', 'm': '#97a3b0', 'k': '#3a4150', 'K': '#232833',
    'L': '#7cf2ff', 'l': '#2f7f8c', 'g': '#7fe08a', 'h': '#ff7a93', 'H': '#ffd1da', 'b': '#9aa3b2',
}
VC = {}
# 위판(흰색) + 라이다 탑(어두운 원, 청록 불빛) + 앞 범퍼(어두운 띠)에 1px 눈 두 개
VC['base'] = [
    "......oooo......",
    "...oooKllKooo...",
    "..oWWWoKKoWWWo..",
    ".oWWWWWWWWWWWWo.",
    "oWWWWWWWWWWWWWMo",
    "oMMWWWWWWWWWMMmo",
    "okkkkkkkkkkkkkko",
    ".oooooooooooooo.",
]


def vac_frames():
    P = VC
    f = {}
    x, y = 4, 14
    def v(eyes=(5, 10), eye='L', lidar='l', top=(), extra=()):
        b = [list(r) for r in P['base']]
        for i in eyes:
            b[6][i] = eye
        b[1][7] = b[1][8] = lidar
        for (i, j, c) in top:
            b[j][i] = c
        return compose(([''.join(r) for r in b], x, y), *extra)
    side_eyes = (8, 13)      # 옆으로 갈 때는 눈이 진행 방향(오른쪽)으로 쏠린다
    dust = lambda k: ([['b..', '.b.', '..b', '.b.'][k]], 1, 20)   # 뒤에 날리는 먼지 한 톨
    f['side'] = v(side_eyes)
    f['side_idle2'] = v(side_eyes, lidar='L')
    f['side_blink'] = v(side_eyes, eye='k')
    f['side_walk1'] = v(side_eyes, lidar='L', extra=[dust(0)])
    f['side_walk2'] = v(side_eyes, lidar='l', extra=[dust(1)])
    f['side_walk3'] = v(side_eyes, lidar='L', extra=[dust(2)])
    f['side_walk4'] = v(side_eyes, lidar='l', extra=[dust(3)])
    f['sit'] = v()
    f['sit_blink'] = v(eye='k')
    # 충전 중(잠): 눈은 가는 선, 라이다 꺼지고 초록 충전 불
    f['sleep1'] = v(eyes=(4, 5, 10, 11), eye='l', lidar='K', top=[(7, 1, 'g')])
    f['sleep2'] = v(eyes=(4, 5, 10, 11), eye='l', lidar='K', top=[(8, 1, 'g')])
    # 기쁨: 분홍 눈 + 위판에 하트 불빛
    f['happy'] = v(eye='h', lidar='h', top=[(6, 3, 'h'), (9, 3, 'h'), (6, 4, 'h'), (7, 4, 'H'), (8, 4, 'h'), (9, 4, 'h'), (7, 5, 'h'), (8, 5, 'h')])
    f['down'] = v()
    f['down_blink'] = v(eye='k')
    f['down_walk1'] = v(lidar='L')
    f['down_walk2'] = v(lidar='l')
    f['up'] = v(eyes=(), lidar='l')
    f['up_walk1'] = v(eyes=(), lidar='L')
    f['up_walk2'] = v(eyes=(), lidar='l')
    return f


# ═════════════════════════ 새 펫 10종 (2026-12-14) ═════════════════════════
# 기존 펫과 같은 규칙: 외곽선 o, 왼쪽 위 밝은 면 f, 오른쪽·아래 그늘 G/g, 1px 눈 e.
# 특수 동작은 sp1~sp4 칸에 넣고 PETS[key]['anims'] 로 이름을 붙인다(pets.js 가 읽는다).


def chk(name, rows):
    if len({len(r) for r in rows}) > 1:
        raise ValueError(f'{name}: 줄 길이가 다름 {[len(r) for r in rows]}')
    return rows


def lean(rows, dx, upto):
    """뒤뚱 걸음: 위쪽 upto 줄만 dx 칸 기울인다(새·펭귄)"""
    out = []
    for j, r in enumerate(rows):
        if j < upto and dx > 0:
            r = '.' * dx + r[:-dx]
        elif j < upto and dx < 0:
            r = r[-dx:] + '.' * (-dx)
        out.append(r)
    return out


# 물결(카피바라·오리 헤엄): w 물빛, c 물결 그늘
WATER = {'w': '#bff4f4', 'c': '#7fd0d8'}
WAVE1 = chk('wave1', ["cwwWwwwwcwwwWwwwwcww", ".c...c.....c....c..."])
WAVE2 = chk('wave2', ["wwcwwwWwwwwcwwwwWwwc", "...c.....c....c....c"])


# ───────────── 골든 리트리버 (버터): 개 리그, 늘어진 귀·깃털 꼬리 ─────────────
GOLD_PAL = {
    'F': '#e8ae55', 'f': '#ffd88a', 'G': '#b97d36', 'g': '#7d5226',
    'S': '#fbe7c0', 's': '#e3c48e', 'p': '#d99060', 'n': '#2c1a20',
    'R': '#3fae5a', 'r': '#2a7a40', 'Y': '#f6c650', 't': '#e8707a',
}
GR = {}
GR['head34'] = chk('gr head34', [
    "...oooooo.....",
    "..offfffFo....",
    ".ofFFFFFFFo...",
    "oGoFFFFFFFFo..",
    "oGGoFeFFFeFFo.",
    "oGGoFFFFFFSSSo",
    "oGgoFFFFSSSSSn",
    ".oGooFFSSSsso.",
    "..oo.ooSssoo..",
    "......oooo....",
])
GR['eyes34'] = (5, 9)
GR['head'] = chk('gr head', [
    "...ooooooo...",
    "..offffffFo..",
    ".ofFFFFFFFFo.",
    "oGoFFFFFFFoGo",
    "oGoFeFFFeFoGo",
    "oGoFFSSSFFoGo",
    "oGgoSSnSSogGo",
    ".oGoSSSSSoGo.",
    "..o.oSSSo.o..",
    ".....ooo.....",
])
GR['eyes'] = (4, 8)
GR['headback'] = chk('gr headback', [
    "...ooooooo...",
    "..offfffFFo..",
    ".ofFFFFFFFFo.",
    "oGoFFFFFFFoGo",
    "oGoFFFFFFFoGo",
    "oGoFFFFFFGoGo",
    "oGgoFFFFGogGo",
    ".oGooGGGooGo.",
    "..o..ooo..o..",
])
GR['body'] = chk('gr body', [
    "..ooooooooooo..",
    ".offfffffffffo.",
    "oFfFFFFFFFFFFGo",
    "oFFFFFFFFFFFFGo",
    "oFFFFFFFFFFFFGo",
    "oGFFFFFFFFFFGGo",
    ".oGSSSSSSSSSGo.",
    "..ooooooooooo..",
])
GR['tail'] = chk('gr tail', ["....oo", "..ooFo", ".oFFFo", "oFSSo.", "oSSo..", ".oo..."])
GR['tail2'] = chk('gr tail2', ["..oooo", ".oFFFo", "oFSSFo", "oSSoo.", ".oo...", "......"])
GR['tailup'] = chk('gr tailup', ["oo....", "oSo...", "oSFo..", ".oFFoo", "..oFFo", "...ooo"])
GR['tailoff'] = {'tailup': (0, -4)}
for k in ('taillie', 'sitbody', 'lie', 'lie2', 'paws', 'front', 'frontL', 'back', 'backL'):
    GR[k] = SH[k]
GR['tailback'] = chk('gr tailback', [".oo.", "oFfo", "oFFo", "oSFo", ".oo."])
GR['collar'] = ["oRRo", "oRYo"]
GR['legx'] = (5, 7, 12, 14)
GR['front_head_x'] = 6
GR['sit_tail'] = (1, 13)
GR['lie_head'] = (9, 12)
GR['tailback_xy'] = (10, 13)


def golden_frames():
    return dog_frames(GR, body_y=11, leg_y=18, head_xy=(10, 5), tail_xy=(0, 12), sit_head=(9, 4), collar_xy=(13, 14))


# ───────────── 퍼그 (호빵): 검은 마스크·납작한 얼굴, 짧은 다리, 낮잠 콧방울 ─────────────
PUG_PAL = {
    'F': '#e8c48a', 'f': '#f9e0b0', 'G': '#c39a5c', 'g': '#8d6a3c',
    'S': '#f6e4c2', 's': '#dcc296', 'k': '#3a2e28', 'K': '#6b5442', 'n': '#120d14',
    'R': '#5fa8e8', 'r': '#3b6fb0', 'Y': '#f6c650', 't': '#e8707a', 'p': '#e8a08a',
    'B': '#d8f3fb', 'b': '#8fd0e6',
}
PG = {}
PG['head'] = chk('pug head', [
    "...oooooo...",
    ".ooffffffoo.",
    "okkFFFFFFkko",
    "okFFGFFGFFko",
    "oFFeFFFFeFFo",
    "oFFFkKKkFFFo",
    "oFFkKnnKkFFo",
    ".oFkkSSkkFo.",
    "..oFkkkkFo..",
    "...oooooo...",
])
PG['eyes'] = (3, 8)
PG['head34'] = PG['head']
PG['eyes34'] = (3, 8)
PG['headback'] = chk('pug headback', [
    "...oooooo...",
    ".ooffffffoo.",
    "okkFFFFFFkko",
    "okFFFFFFFFko",
    "oFFFFFFFFFFo",
    "oFFFFFFFFFGo",
    "oFFFFFFFFFGo",
    ".oGFFFFFFGo.",
    "..oGGGGGGo..",
    "...oooooo...",
])
PG['body'] = chk('pug body', [
    "..ooooooooo.",
    ".offfffffffo",
    "oFfFFFFFFFGo",
    "oFFFFFFFFFGo",
    ".oSSSSSSSGo.",
    "..ooooooooo.",
])
PG['tail'] = chk('pug tail', [".ooo.", "ofFFo", "oFoFo", ".ooFo"])
PG['tail2'] = chk('pug tail2', [".ooo.", "oFfFo", "oFoFo", "oFoo."])
PG['tailup'] = PG['tail2']
PG['taillie'] = []
for k in ('sitbody', 'lie', 'lie2', 'paws', 'front', 'frontL', 'back', 'backL'):
    PG[k] = CG[k]
PG['tailback'] = chk('pug tailback', [".ooo.", "oFfFo", "oFoFo", ".ooo."])
PG['collar'] = ["oRRo", "oRYo"]
PG['legx'] = (4, 6, 9, 11)
PG['front_y'] = 16
PG['front_head_x'] = 6
PG['front_head_y'] = 7
PG['sit_tail'] = (1, 13)
PG['sitbody_xy'] = (4, 13)
PG['lie_head'] = (9, 11)
PG['tailback_xy'] = (10, 15)
SNORE = [chk('snore1', [".bb", "bBb", ".b."]), chk('snore2', [".bbb.", "bBWBb", "bBBBb", ".bbb."])]


def pug_frames():
    f = dog_frames(PG, legset=CORGI_LEG, body_y=14, leg_y=19, head_xy=(11, 7), tail_xy=(2, 11), sit_head=(9, 4), collar_xy=(12, 15))
    # 잘 때 콧방울이 부풀었다 줄었다(드르렁)
    f['sleep1'] = compose((f['sleep1'], 0, 0), (SNORE[0], 21, 16))
    f['sleep2'] = compose((f['sleep2'], 0, 0), (SNORE[1], 20, 14))
    return f


# ───────────── 흰 토끼 (솜이): 깡충 뛰기 ─────────────
RAB_PAL = {
    'F': '#f8f4ec', 'f': '#ffffff', 'G': '#d9cec1', 'g': '#ad9f90',
    'p': '#f3a3ab', 'n': '#e88a96', 't': '#e8707a', 'e': '#c0404f',
}
RB = {}
RB['head'] = chk('rab head', [
    "..oooo...",
    ".offFFo..",
    "ofFFFFFo.",
    "oFFFFeFFo",
    "oFFFFFFFn",
    "oGFFFFFpo",
    ".oGFFFGo.",
    "..ooooo..",
])
RB['ears'] = chk('rab ears', [
    ".oo.oo.",
    "oGGooFo",
    "oGGoFpo",
    "oGGoFpo",
    "oGGoFpo",
    ".oGoFpo",
    ".oo.oFo",
])
RB['ears2'] = chk('rab ears2', [
    "....oo.",
    ".oo.oFo",
    "oGGoFpo",
    "oGGoFpo",
    "oGGoFpo",
    ".oGoFpo",
    ".oo.oFo",
])
RB['earsback'] = chk('rab earsback', [
    "oooo....",
    "oGGGooo.",
    "ooFFFFFo",
    "oFpppFFo",
    ".oooooo.",
])
RB['earsflat'] = chk('rab earsflat', [
    ".oooooo..",
    "oFpppFFoo",
    ".ooooooo.",
])
RB['body'] = chk('rab body', [
    "...oooooo.....",
    ".oofffffFoo...",
    "ofFFFFFFFFFo..",
    "ofFFFFFFFFFFo.",
    "oFFFFFFFFFFFFo",
    "oFFFFFFFFFFFGo",
    "oGGFFFFFFFFGGo",
    ".oooooooooooo.",
])
RB['bodyS'] = chk('rab bodyS', [
    ".....ooooooo....",
    "...oofffffffoo..",
    ".oofFFFFFFFFFFo.",
    "ofFFFFFFFFFFFFFo",
    "oFFFFFFFFFFFFFGo",
    ".oGGFFFFFFFFGGo.",
    "..oooooooooooo..",
])
RB['hind'] = chk('rab hind', ["..ooo", "ooFFo", "oFFo.", "ooo.."])
RB['tuck'] = chk('rab tuck', ["ooo", "oFo", "oo."])
RB['fore'] = chk('rab fore', ["oo.", "oFo", ".oo"])
RB['paw'] = chk('rab paw', ["oFFo", "oooo"])
RB['front'] = chk('rab front', [
    "..oo...oo..",
    ".oFpo.opFo.",
    ".oFpo.opFo.",
    ".oFpo.opFo.",
    "..oFoooFo..",
    ".ofFFFFFFo.",
    "ofFFFFFFFFo",
    "oFFeFFFeFFo",
    "oFFFFnFFFFo",
    ".oGFFFFFGo.",
    ".ofFFFFFFo.",
    "oFFFFFFFFGo",
    "oFFFFFFFFGo",
    "oGFFFFFFGGo",
    ".oFFoooFFo.",
    ".ooo...ooo.",
])
RB['frontL'] = RB['front'][:14] + [".ooooooFFo.", "......oooo."]
RB['back'] = chk('rab back', [
    "..oo...oo..",
    ".oFGo.oFGo.",
    ".oFGo.oFGo.",
    ".oFGo.oFGo.",
    "..oFoooFo..",
    ".ofFFFFFFo.",
    "ofFFFFFFFFo",
    "oFFFFFFFFGo",
    "oFFFFFFFFGo",
    ".oFFFFFFGo.",
    ".ofFFFFFFo.",
    "oFFFFFFFFGo",
    "oFFFoooFFGo",
    "oGFofffoGGo",
    ".oFFoooFFo.",
    ".ooo...ooo.",
])
RB['backL'] = RB['back'][:14] + [".ooooooFFo.", "......oooo."]


def rabbit_frames():
    P = RB
    f = {}
    H = P['head']
    def loaf(ears='ears', head=H, dy=0):
        return compose((P[ears], 11, 3 + dy), (P['body'], 2, 14 + dy), (P['paw'], 13, 20 + dy), (head, 11, 9 + dy))
    def hop(dy, hind='hind', hxy=(0, 18), fxy=(17, 18), head=H):
        return compose((P['earsback'], 7, 8 + dy), (P[hind], hxy[0], hxy[1] + dy), (P['bodyS'], 2, 13 + dy),
                       (P['fore'], fxy[0], fxy[1] + dy), (head, 13, 9 + dy))
    f['side'] = loaf()
    f['side_idle2'] = loaf('ears2')
    f['side_blink'] = loaf(head=swap(H, {'e': 'G'}))
    f['side_walk1'] = loaf()                                             # 웅크림
    f['side_walk2'] = hop(-1)                                            # 뒷발 박차기
    f['side_walk3'] = hop(-4, hind='tuck', hxy=(1, 16), fxy=(17, 17))    # 공중
    f['side_walk4'] = hop(-1, hind='tuck', hxy=(1, 16), fxy=(17, 19))    # 앞발 착지
    f['sit'] = loaf('ears2')
    f['sit_blink'] = loaf('ears2', head=swap(H, {'e': 'G'}))
    sh = swap(H, {'e': 'g'})
    f['sleep1'] = compose((P['body'], 2, 14), (P['earsflat'], 5, 12), (sh, 11, 11))
    f['sleep2'] = compose((P['body'], 2, 14), (P['earsflat'], 5, 13), (sh, 11, 12))
    hh = [list(r) for r in H]
    hh[3][5] = 'F'; hh[2][5] = 'o'; hh[3][4] = 'o'; hh[3][6] = 'o'; hh[5][7] = 't'
    hh = [''.join(r) for r in hh]
    f['happy'] = compose((P['ears2'], 11, 0), (P['tuck'], 1, 13), (P['bodyS'], 2, 10), (P['fore'], 17, 14), (hh, 13, 6))
    f['down'] = compose((P['front'], 7, 6))
    f['down_blink'] = compose((swap(P['front'], {'e': 'G'}), 7, 6))
    f['down_walk1'] = compose((P['frontL'], 7, 6))
    f['down_walk2'] = compose((mirror(P['frontL']), 7, 6))
    f['up'] = compose((P['back'], 7, 6))
    f['up_walk1'] = compose((P['backL'], 7, 6))
    f['up_walk2'] = compose((mirror(P['backL']), 7, 6))
    return f


# ───────────── 앵무새 (망고): 짧게 날아 가구 위에 앉고, 도트 말풍선으로 수다 ─────────────
PAR_PAL = {
    'F': '#5cbf4a', 'f': '#93e06a', 'G': '#3b8c3a', 'g': '#26602c',
    'Y': '#f8c84a', 'V': '#fff0a0', 'y': '#e0a030', 'O': '#ee6a2c',
    'K': '#f2ead8', 'k': '#b5a990', 'B': '#3f8fd6', 'b': '#2a62a8', 'p': '#9c8f88',
}
PR = {}
PR['head'] = chk('par head', [
    "..oooo.....",
    ".oVVYYo....",
    "oVYYYYYoo..",
    "oYYYWeYoKo.",
    "oYYYYYYoKKo",
    "oOOYYYYokko",
    ".oOOYYyooo.",
])
PR['headT'] = chk('par headT', [      # 부리 벌림(수다)
    "..oooo.....",
    ".oVVYYo....",
    "oVYYYYYoo..",
    "oYYYWeYoKo.",
    "oYYYYYYoKKo",
    "oOOYYYYo...",
    ".oOOYYyoko.",
])
PR['body'] = chk('par body', [
    ".oFyyyyFo..",
    "ofFFFFFFFo.",
    "oGfFFFFFFFo",
    "oGGfFFFFFFo",
    "oBGGGFFFFGo",
    "oBBGGGFFGo.",
    ".oooooooo..",
])
PR['tail'] = chk('par tail', ["...oo", "..oBo", ".oBbo", "oBbo.", "ooo.."])
PR['feet'] = chk('par feet', ["opo.opo", "ooo.ooo"])
PR['feet2'] = chk('par feet2', ["opo..opo", "ooo..ooo"])
PR['wing'] = chk('par wing', ["oo....", "oBoo..", "obBGo.", ".obGFo", "..oGFo", "...ooo"])
PR['bodyF'] = chk('par bodyF', [
    "...ooooooo..",
    ".ooFFFFFFFFo",
    "oBGGFFFFFFFo",
    "obBGGFFFFFGo",
    ".oooGGGGGGo.",
    "....oooooo..",
])
PR['tailF'] = chk('par tailF', ["ooo...", "oBbooo", ".obBBo", "..oooo"])
PR['wingU'] = chk('par wingU', ["oo.....", "oBoo...", "obBGo..", ".obGFo.", "..oGFFo", "...oooo"])
PR['wingD'] = chk('par wingD', ["...oooo", "..oGFFo", ".obGFo.", "obBGo..", "ooo...."])
PR['front'] = chk('par front', [
    "...ooooo...",
    "..oVYYYYo..",
    ".oYYYYYYYo.",
    ".oYeYYYeYo.",
    ".oOYoKoYOo.",
    ".oOOokoOOo.",
    "..oyyoyyo..",
    ".oFFFFFFFo.",
    "oGFFfFFFFGo",
    "oGFFFFFFFGo",
    "oBGFFFFFGBo",
    "oBGFFFFFGBo",
    ".oBGFFFGBo.",
    "..opoBopo..",
    "..ooobooo..",
])
PR['frontL'] = PR['front'][:13] + ["..ooobopo..", "....obooo.."]
PR['back'] = chk('par back', [
    "...ooooo...",
    "..oVYYYYo..",
    ".oYYYYYYYo.",
    ".oYYYYYYYo.",
    ".oOYYYYYOo.",
    "..oyyyyyo..",
    ".oFFFFFFFo.",
    "oGFFfFFFFGo",
    "oGGFFFFFGGo",
    "oBGGFFFGGBo",
    "oBBGGFGGBBo",
    ".oBBoBoBBo.",
    "..opoBopo..",
    "..oooBooo..",
    "....obo....",
])
PR['backL'] = PR['back'][:12] + ["..ooobopo..", "....oBooo..", "....obo...."]


def parrot_frames():
    P = PR
    f = {}
    def stand(head=P['head'], feet='feet', fx=10, dy=0, hdx=0, hdy=0, extra=()):
        return compose((P['tail'], 4, 17 + dy), (P['body'], 8, 13 + dy), (P[feet], fx, 20), *extra,
                       (head, 9 + hdx, 7 + dy + hdy))
    blink = swap(P['head'], {'e': 'y', 'W': 'Y'})
    shut = swap(P['head'], {'e': 'y', 'W': 'y'})
    f['side'] = stand()
    f['side_idle2'] = stand(hdx=1)
    f['side_blink'] = stand(head=blink)
    f['side_walk1'] = stand(feet='feet2', fx=9)
    f['side_walk2'] = stand(dy=-1, hdx=1)
    f['side_walk3'] = stand(feet='feet2', fx=10)
    f['side_walk4'] = stand(dy=-1)
    f['sit'] = stand(hdy=1)
    f['sit_blink'] = stand(head=blink, hdy=1)
    f['sleep1'] = stand(head=shut, hdy=2)
    f['sleep2'] = stand(head=shut, hdy=1)
    f['happy'] = stand(head=P['headT'], dy=-1, extra=[(P['wing'], 5, 9)])
    f['down'] = compose((P['front'], 7, 7))
    f['down_blink'] = compose((swap(P['front'], {'e': 'Y'}), 7, 7))
    f['down_walk1'] = compose((P['frontL'], 7, 7))
    f['down_walk2'] = compose((mirror(P['frontL']), 7, 7))
    f['up'] = compose((P['back'], 7, 7))
    f['up_walk1'] = compose((P['backL'], 7, 7))
    f['up_walk2'] = compose((mirror(P['backL']), 7, 7))
    # 비행: 몸을 눕히고 날개 위/아래
    f['sp1'] = compose((P['tailF'], 0, 11), (P['bodyF'], 4, 9), (P['wingU'], 5, 4), (P['head'], 12, 4))
    f['sp2'] = compose((P['tailF'], 0, 11), (P['bodyF'], 4, 9), (P['head'], 12, 4), (P['wingD'], 6, 12))
    f['sp3'] = stand(head=P['headT'])     # 수다(부리 벌림)
    return f


# ───────────── 거북이 (느림보): 아주 느리게, 탭하면 등껍질 속으로 ─────────────
TUR_PAL = {
    'F': '#6fae4e', 'f': '#a2d46e', 'G': '#467d36', 'g': '#2f5428',
    'Y': '#e2c25a', 'y': '#b8963a', 'S': '#b9cf6e', 's': '#8da64c', 't': '#e8707a',
}
TU = {}
TU['shell'] = chk('tur shell', [
    ".....ooooo.....",
    "...oofffffoo...",
    "..ofFfGGGfFFo..",
    ".ofFFGFFFGFFFo.",
    ".oFGGGFFFGGGFo.",
    "oFFGFFGGGFFGFGo",
    "oYYYYYYYYYYYYyo",
    ".ooooooooooooo.",
])
TU['head'] = chk('tur head', [
    ".oooo..",
    "oSSSSo.",
    "oSSSeSo",
    "osSSSSo",
    ".osssoo",
    "..ooo..",
])
TU['neck'] = chk('tur neck', ["oooo", "sSSo", "oooo"])
TU['tail'] = chk('tur tail', ["oo..", "osSo", ".ooo"])
TUR_LEG = {
    'st': ["oSSo", "oSSo", "oooo"],
    'lg': ["oSSo", "oSSo", "oSSo", "oooo"],
    'fw': ["oSSo.", ".oSSo", ".oooo"],
    'bk': [".oSSo", "oSSo.", "oooo."],
    'up': ["oSSo", "oooo"],
}
TU['peek'] = chk('tur peek', ["ooo", "eSo", "ooo"])
TU['front'] = chk('tur front', [
    "...ooooooo...",
    ".oofFfffFFoo.",
    "ofFFGFFFGFFGo",
    "oFGGGGGGGGGGo",
    "oYYYoSSSoYYyo",
    "ooooSeSeSoooo",
    "oSSoSSSSSoSSo",
    "oSSooSSSooSSo",
    "ooo..ooo..ooo",
])
TU['frontL'] = TU['front'][:7] + ["oooooSSSooSSo", ".....ooo..ooo"]
TU['back'] = chk('tur back', [
    "...ooooooo...",
    ".oofFfffFFoo.",
    "ofFFGFFFGFFGo",
    "oFGGFFGFFGGGo",
    "oFFGFFGFFGFGo",
    "oYYYYYYYYYYyo",
    "oSSoooooooSSo",
    "oSSo.oso.oSSo",
    "ooo...o...ooo",
])
TU['backL'] = TU['back'][:7] + ["ooooooso.oSSo", "......o...ooo"]


def turtle_frames():
    P = TU
    f = {}
    def side(head=P['head'], hdx=0, hdy=0, dy=0, lg=('st', 'st', 'st', 'st')):
        return compose((P['tail'], 1, 17 + dy), (P['neck'], 15 + hdx, 15 + dy),
                       *legs(*lg, y=19, leg=TUR_LEG, xs=(4, 6, 12, 14)),
                       (P['shell'], 3, 12 + dy), (head, 17 + hdx, 12 + dy + hdy))
    blink = swap(P['head'], {'e': 's'})
    f['side'] = side()
    f['side_idle2'] = side(hdx=1)
    f['side_blink'] = side(head=blink)
    f['side_walk1'] = side(lg=('bk', 'fw', 'fw', 'bk'))
    f['side_walk2'] = side(hdx=1)
    f['side_walk3'] = side(lg=('fw', 'bk', 'bk', 'fw'))
    f['side_walk4'] = side(hdx=1)
    f['sit'] = side(hdy=1)
    f['sit_blink'] = side(head=blink, hdy=1)
    f['sleep1'] = side(head=blink, hdx=-2, hdy=2)
    f['sleep2'] = side(head=blink, hdx=-2, hdy=2, dy=1)
    hh = [list(r) for r in P['head']]
    hh[2][4] = 'S'; hh[1][4] = 'o'; hh[4][3] = 't'
    f['happy'] = side(head=[''.join(r) for r in hh], hdx=1, hdy=-2)
    f['down'] = compose((P['front'], 5, 13))
    f['down_blink'] = compose((swap(P['front'], {'e': 's'}), 5, 13))
    f['down_walk1'] = compose((P['frontL'], 5, 13))
    f['down_walk2'] = compose((mirror(P['frontL']), 5, 13))
    f['up'] = compose((P['back'], 5, 13))
    f['up_walk1'] = compose((P['backL'], 5, 13))
    f['up_walk2'] = compose((mirror(P['backL']), 5, 13))
    f['sp1'] = compose((P['shell'], 3, 14))                        # 쏙 숨기
    f['sp2'] = compose((P['shell'], 3, 14), (P['peek'], 16, 18))   # 빼꼼
    return f


# ───────────── 고슴도치 (밤송이): 놀라면 동그랗게 말린다 ─────────────
HOG_PAL = {
    'F': '#a98463', 'f': '#e3d0ad', 'G': '#7a5a40', 'g': '#4a3426',
    'S': '#f1dcc0', 's': '#cdb08a', 'p': '#f0a0a0', 'P': '#f0a8a0', 'n': '#2c1a20', 't': '#e8707a',
}
HG = {}
HG['dome'] = chk('hog dome', [
    "....ooooooo....",
    "..oofGGfGGfoo..",
    ".ofGGfGGfGGfGo.",
    "oGGfGGfGGfGGgGo",
    "oGfGGfGGfGGgGgo",
    "ofGGfGGfGGgGggo",
    "ogggggggggggggo",
    ".ooooooooooooo.",
])
HG['face'] = chk('hog face', [
    ".oo......",
    "opoo.....",
    "oSSSoo...",
    "oSSSeSoo.",
    "oSSSSSSSn",
    ".osSSSSo.",
    "..ooooo..",
])
HG['foot'] = chk('hog foot', ["oPPo", "oooo"])
HG['ball'] = chk('hog ball', [
    "....ooooo....",
    "..ooGfGGfoo..",
    ".oGfGGfGGfGo.",
    ".oGGfGGfGGgo.",
    "oGfGGfGGfGgGo",
    "oGGfGGfGGgGgo",
    "ofGGfGGfGgGgo",
    "oGGfGGfGgGggo",
    ".oGGfGGgGggo.",
    ".oGgGgGgGggo.",
    "..ooggggggo..",
    "....ooooo....",
])
HG['front'] = chk('hog front', [
    "...ooooooo...",
    ".ooGfGGfGGoo.",
    "oGfGopSpoGfGo",
    "oGGoSSSSSoGGo",
    "oGoSeSSSeSoGo",
    "oGoSSSnSSSoGo",
    "ogGosSSSsoGgo",
    ".ooooooooooo.",
    "..oPo...oPo..",
    "..ooo...ooo..",
])
HG['frontL'] = HG['front'][:8] + ["..ooo...oPo..", "........ooo.."]
HG['back'] = chk('hog back', [
    "...ooooooo...",
    ".ooGfGGfGGoo.",
    "oGfGGfGGfGGGo",
    "oGGfGGfGGfGgo",
    "ofGGfGGfGGgGo",
    "oGGfGGfGGgGgo",
    "oGfGGfGGgGggo",
    ".ooooooooooo.",
    "..oPo...oPo..",
    "..ooo...ooo..",
])
HG['backL'] = HG['back'][:8] + ["..ooo...oPo..", "........ooo.."]


def hog_frames():
    P = HG
    f = {}
    def side(face=P['face'], dy=0, fdx=0, feet=(5, 8, 12, 15)):
        fs = [(P['foot'], x, 20) for x in feet]
        return compose(*fs, (P['dome'], 2, 13 + dy), (face, 13 + fdx, 14 + dy))
    blink = swap(P['face'], {'e': 's'})
    f['side'] = side()
    f['side_idle2'] = side(fdx=1)
    f['side_blink'] = side(face=blink)
    f['side_walk1'] = side(feet=(4, 8, 13, 15))
    f['side_walk2'] = side(dy=-1, feet=(5, 7, 12, 14))
    f['side_walk3'] = side(feet=(6, 7, 11, 16))
    f['side_walk4'] = side(dy=-1, feet=(5, 7, 12, 14))
    f['sit'] = side(dy=1, feet=())
    f['sit_blink'] = side(face=blink, dy=1, feet=())
    f['sleep1'] = compose((P['dome'], 2, 14), (blink, 12, 15))
    f['sleep2'] = compose((P['dome'], 2, 14), (blink, 12, 16))
    hh = [list(r) for r in P['face']]
    hh[3][4] = 'S'; hh[2][4] = 'o'; hh[5][5] = 't'
    f['happy'] = side(face=[''.join(r) for r in hh], dy=-1)
    f['down'] = compose((P['front'], 5, 12))
    f['down_blink'] = compose((swap(P['front'], {'e': 's'}), 5, 12))
    f['down_walk1'] = compose((P['frontL'], 5, 12))
    f['down_walk2'] = compose((mirror(P['frontL']), 5, 12))
    f['up'] = compose((P['back'], 5, 12))
    f['up_walk1'] = compose((P['backL'], 5, 12))
    f['up_walk2'] = compose((mirror(P['backL']), 5, 12))
    f['sp1'] = compose((P['ball'], 6, 10))
    f['sp2'] = compose((mirror(P['ball']), 6, 10))
    return f


# ───────────── 카피바라 (카피): 온천에 몸을 담그고 유자를 얹는다 ─────────────
CAPY_PAL = {
    'F': '#b07a4c', 'f': '#cf9d6a', 'G': '#83583a', 'g': '#5a3b26',
    'S': '#6b4a32', 's': '#4e3524', 'k': '#3a2a20', 't': '#e8707a',
    'Y': '#f6c650', 'V': '#fff0a0', 'y': '#c9932b', 'l': '#3fae5a', **WATER,
}
CP = {}
CP['head'] = chk('capy head', [
    ".oo........",
    "oGgoooooo..",
    "oGFfffffFo.",
    "oFFFeFFFFFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFko",
    "oGFFFFFFFGo",
    ".oGGGGGGGo.",
    "..ooooooo..",
])
CP['body'] = chk('capy body', [
    "...ooooooooo...",
    ".oofffffffffoo.",
    "ofFFFFFFFFFFFFo",
    "oFFFFFFFFFFFFFo",
    "oFFFFFFFFFFFFFo",
    "oFFFFFFFFFFFFGo",
    "oGGFFFFFFFFFGGo",
    ".ooooooooooooo.",
])
CP['yuzu'] = chk('yuzu', [".ol.", "oYVo", "oYyo", ".oo."])
CP['front'] = chk('capy front', [
    ".oo.....oo.",
    "oGgooooogGo",
    "oFfffffffFo",
    "oFeFFFFFeFo",
    "oFFFFFFFFFo",
    ".oFFFFFFFo.",
    ".oFFkFkFFo.",
    ".oGFFFFFGo.",
    "oFoGGGGGoFo",
    "oFFoooooFFo",
    "oFFFFFFFFGo",
    "oSSoFFFoSSo",
    "ooooooooooo",
])
CP['frontL'] = CP['front'][:11] + ["oSSoFFFoooo", "ooooooo...."]
CP['back'] = chk('capy back', [
    ".oo.....oo.",
    "oGgooooogGo",
    "oFfffffffFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    ".oGFFFFFGo.",
    "oFoGGGGGoFo",
    "oFFFFFFFFFo",
    "oFFFFFFFFGo",
    "oFFFFFFFFGo",
    "oGFFFFFFGGo",
    "oSSoGGGoSSo",
    "ooooooooooo",
])
CP['backL'] = CP['back'][:11] + ["oSSoGGGoooo", "ooooooo...."]


def capy_frames():
    P = CP
    f = {}
    def side(head=P['head'], dy=0, hdy=0, lg=('st', 'st', 'st', 'st')):
        return compose((P['body'], 2, 12 + dy), *legs(*lg, y=19 + dy, leg=CORGI_LEG, xs=(4, 6, 11, 13)),
                       (head, 13, 8 + dy + hdy))
    blink = swap(P['head'], {'e': 'G'})
    shut = swap(P['head'], {'e': 'g'})
    f['side'] = side()
    f['side_idle2'] = side(hdy=1)
    f['side_blink'] = side(head=blink)
    f['side_walk1'] = side(lg=('bk', 'fw', 'fw', 'bk'))
    f['side_walk2'] = side(dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['side_walk3'] = side(lg=('fw', 'bk', 'bk', 'fw'))
    f['side_walk4'] = side(dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['sit'] = compose((P['body'], 2, 14), (P['head'], 13, 10))
    f['sit_blink'] = compose((P['body'], 2, 14), (blink, 13, 10))
    f['sleep1'] = compose((P['body'], 2, 14), (shut, 13, 11))
    f['sleep2'] = compose((P['body'], 2, 14), (shut, 13, 12))
    f['happy'] = compose((P['body'], 2, 14), (shut, 13, 10), (P['yuzu'], 16, 6))
    f['down'] = compose((P['front'], 7, 9))
    f['down_blink'] = compose((swap(P['front'], {'e': 'G'}), 7, 9))
    f['down_walk1'] = compose((P['frontL'], 7, 9))
    f['down_walk2'] = compose((mirror(P['frontL']), 7, 9))
    f['up'] = compose((P['back'], 7, 9))
    f['up_walk1'] = compose((P['backL'], 7, 9))
    f['up_walk2'] = compose((mirror(P['backL']), 7, 9))
    # 반신욕: 등과 머리만 물 위, 머리에 유자
    f['sp1'] = compose((P['body'][:5], 2, 13), (shut, 13, 9), (P['yuzu'], 16, 5), (WAVE1, 1, 17))
    f['sp2'] = compose((P['body'][:5], 2, 13), (shut, 13, 10), (P['yuzu'], 16, 6), (WAVE2, 1, 17))
    return f


# ───────────── 오리 (꽥이): 뒤뚱뒤뚱, 정원 연못에서 헤엄 ─────────────
DUCK_PAL = {
    'F': '#fbf8f0', 'f': '#ffffff', 'G': '#dcd3c2', 'g': '#b3a690',
    'O': '#f39a2b', 'y': '#c9701a', 't': '#e8707a', **WATER,
}
DK = {}
DK['side'] = chk('duck side', [
    "......oooo....",
    ".....offFFo...",
    ".....oFFFeoo..",
    ".....oFFFFOOOo",
    ".....oGFFoyyo.",
    "......oFFo....",
    "..o...oFFFo...",
    ".ofo.ofFFFFo..",
    ".oFFooFFFFFFo.",
    "oFFFFFFFFFFFo.",
    "oGFFFFFGGFFGo.",
    ".oGFFFFFGGGo..",
    "..oGGGGGGGo...",
    "...oooooooo...",
])
DK['open'] = DK['side'][:3] + [".....oFFFFOOOo", ".....oGFFo...o", "......oFFoyyo."] + DK['side'][6:]
DK['feetA'] = chk('duck feetA', [".....oO.oO....", "....oOOooOOo.."])
DK['feetB'] = chk('duck feetB', [".....oO..oO...", "...oOOo..oOOo."])
DK['feetC'] = chk('duck feetC', [".....oOoO.....", "....oOOOOo...."])
DK['front'] = chk('duck front', [
    "..oooooo..",
    ".offFFFFo.",
    ".oFeFFeFo.",
    ".oFOOOOFo.",
    "..oyyyyo..",
    "..oFFFFo..",
    ".ofFFFFFo.",
    "ofFFFFFFFo",
    "oFFFFFFFFo",
    "oGFFFFFFGo",
    "oGFFFFFFGo",
    ".oGFFFFGo.",
    "..oGGGGo..",
    "...oooo...",
    "..oO..Oo..",
    ".oOOooOOo.",
])
DK['frontL'] = DK['front'][:14] + ["..oO.ooo..", ".oOOo....."]
DK['back'] = chk('duck back', [
    "..oooooo..",
    ".offFFFFo.",
    ".oFFFFFFo.",
    ".oFFFFFGo.",
    "..oGGGGo..",
    "..oFFFFo..",
    ".ofFFFFFo.",
    "ofFFFFFFFo",
    "oFFFFFFFFo",
    "oGFFFFFFGo",
    "oGFFFFFFGo",
    ".oGFooFGo.",
    "..oGffGo..",
    "...oooo...",
    "..oO..Oo..",
    ".oOOooOOo.",
])
DK['backL'] = DK['back'][:14] + ["..oO.ooo..", ".oOOo....."]


def duck_frames():
    P = DK
    f = {}
    def d(body=P['side'], feet='feetA', dx=0, dy=0, x=5):
        return compose((lean(body, dx, 6), x, 6 + dy), (P[feet], x, 20))
    blink = swap(P['side'], {'e': 'G'})
    sl = swap(P['side'], {'e': 'g'})
    f['side'] = d()
    f['side_idle2'] = d(dx=1)
    f['side_blink'] = d(body=blink)
    f['side_walk1'] = d(feet='feetB', dx=-1)
    f['side_walk2'] = d(feet='feetC', dy=-1)
    f['side_walk3'] = d(feet='feetB', dx=1)
    f['side_walk4'] = d(feet='feetC', dy=-1)
    f['sit'] = compose((P['side'], 5, 8))
    f['sit_blink'] = compose((blink, 5, 8))
    f['sleep1'] = compose((sl, 5, 8))
    f['sleep2'] = compose((lean(sl, -1, 5), 5, 9))
    f['happy'] = d(body=P['open'], feet='feetC', dy=-2)
    f['down'] = compose((P['front'], 7, 6))
    f['down_blink'] = compose((swap(P['front'], {'e': 'G'}), 7, 6))
    f['down_walk1'] = compose((lean(P['frontL'], -1, 14), 7, 6))
    f['down_walk2'] = compose((lean(mirror(P['frontL']), 1, 14), 7, 6))
    f['up'] = compose((P['back'], 7, 6))
    f['up_walk1'] = compose((lean(P['backL'], -1, 14), 7, 6))
    f['up_walk2'] = compose((lean(mirror(P['backL']), 1, 14), 7, 6))
    # 헤엄: 물 아래는 지우고 물결만
    f['sp1'] = compose((P['side'], 5, 6), (WAVE1, 2, 18))[:20] + ['.' * FW] * 2
    f['sp2'] = compose((P['side'], 5, 7), (WAVE2, 2, 18))[:20] + ['.' * FW] * 2
    return f


# ───────────── 페럿 (쪼르): 빠르게 쪼르르, 탭하면 깡총 춤 ─────────────
FER_PAL = {
    'F': '#d8bd92', 'f': '#efdcb8', 'G': '#a9875e', 'g': '#6e5038',
    'S': '#f8efdc', 's': '#e0cfb0', 'n': '#e88a96', 't': '#e8707a', 'e': '#120d14',
}
FR_ = {}
FR_['body'] = chk('fer body', [
    "...oooooooooo...",
    ".oofffffffffffo.",
    "oGGFFFFFFFFFFFFo",
    "ogGGFFFFFFFFFFGo",
    ".oggGGFFFFFFGGo.",
    "..oooooooooooo..",
])
FR_['arch'] = chk('fer arch', [
    ".....oooooo.....",
    "...oofffffffoo..",
    ".oofFFFFFFFFFFo.",
    "oGGFFFFFFFFFFFGo",
    "oggGGFFFFFFGGGo.",
    ".oooooooooooooo.",
])
FR_['head'] = chk('fer head', [
    ".oo.....",
    "oSgoooo.",
    "oSSSSSSo",
    "ogggegSo",
    "oSSSSSSn",
    ".oSSsoo.",
    "..ooo...",
])
FR_['tail'] = chk('fer tail', ["..ooooo", "oogggGo", ".oooooo"])
FER_LEG = {
    'st': ["ogGo", "ogGo", "oooo"],
    'lg': ["ogGo", "ogGo", "ogGo", "oooo"],
    'fw': ["ogGo.", ".ogGo", ".oooo"],
    'bk': [".ogGo", "ogGo.", "oooo."],
    'up': ["ogGo", "oooo"],
}
FR_['front'] = chk('fer front', [
    ".oo...oo.",
    "oSoooooSo",
    "oSSSSSSSo",
    "ogeSSSego",
    "oSSSnSSSo",
    ".oSSSSSo.",
    ".oFFFFFo.",
    "oFFFFFFFo",
    "oGFFFFFGo",
    "ogoGGGogo",
    "ooo...ooo",
])
FR_['frontL'] = FR_['front'][:9] + ["ogoGGGooo", "ooo......"]
FR_['back'] = chk('fer back', [
    ".oo...oo.",
    "oFoooooFo",
    "oFFFFFFFo",
    "oFFFFFFGo",
    "oGFFFFFGo",
    ".oFFFFFo.",
    ".oFFFFFo.",
    "oFFFFFFFo",
    "oGGFFFGGo",
    "ogoGGGogo",
    "oooogoooo",
])
FR_['backL'] = FR_['back'][:9] + ["ogoGGGooo", "ooooo...."]


def ferret_frames():
    P = FR_
    f = {}
    def side(body='body', head=P['head'], dy=0, hdy=0, lg=('st', 'st', 'st', 'st')):
        return compose((P['tail'], 0, 15 + dy), (P[body], 2, 14 + dy), *legs(*lg, y=19 + dy, leg=FER_LEG, xs=(3, 5, 13, 15)),
                       (head, 16, 11 + dy + hdy))
    blink = swap(P['head'], {'e': 'g'})
    f['side'] = side()
    f['side_idle2'] = side(hdy=-1)
    f['side_blink'] = side(head=blink)
    f['side_walk1'] = side(lg=('bk', 'bk', 'fw', 'fw'))
    f['side_walk2'] = side(body='arch', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['side_walk3'] = side(lg=('fw', 'fw', 'bk', 'bk'))
    f['side_walk4'] = side(body='arch', dy=-1, lg=('lg', 'lg', 'lg', 'lg'))
    f['sit'] = compose((P['tail'], 0, 17), (P['body'], 2, 16), (P['head'], 16, 13))
    f['sit_blink'] = compose((P['tail'], 0, 17), (P['body'], 2, 16), (blink, 16, 13))
    f['sleep1'] = compose((P['tail'], 0, 17), (P['body'], 2, 16), (blink, 14, 15))
    f['sleep2'] = compose((P['tail'], 0, 17), (P['arch'], 2, 16), (blink, 14, 15))
    hh = [list(r) for r in P['head']]
    hh[3][4] = 'g'; hh[2][4] = 'o'; hh[5][4] = 't'
    hh = [''.join(r) for r in hh]
    f['happy'] = side(body='arch', head=hh, dy=-3, lg=('lg', 'lg', 'lg', 'lg'))
    f['down'] = compose((P['front'], 8, 11))
    f['down_blink'] = compose((swap(P['front'], {'e': 'g'}), 8, 11))
    f['down_walk1'] = compose((P['frontL'], 8, 11))
    f['down_walk2'] = compose((mirror(P['frontL']), 8, 11))
    f['up'] = compose((P['back'], 8, 11))
    f['up_walk1'] = compose((P['backL'], 8, 11))
    f['up_walk2'] = compose((mirror(P['backL']), 8, 11))
    f['sp1'] = side(body='arch', head=hh, dy=-3, lg=('lg', 'lg', 'lg', 'lg'))   # 깡총 춤: 공중
    f['sp2'] = side(body='arch', head=hh)
    return f


# ───────────── 펭귄 (펭): 뒤뚱, 긴 길은 배로 미끄럼 ─────────────
PEN_PAL = {
    'F': '#2f3640', 'f': '#4d5866', 'G': '#20252c', 'g': '#161a1f',
    'S': '#f6f3ea', 's': '#d6d0c2', 'O': '#f39a2b', 'y': '#c9701a', 'e': '#120d14', 't': '#e8707a',
}
PN = {}
PN['side'] = chk('pen side', [
    "...oooo....",
    "..offFFo...",
    ".ofFFFFFo..",
    ".oFFFFWeoo.",
    ".oFFFFFFOOo",
    ".oFFFFFSoo.",
    ".oFFFFSSSo.",
    "oFFFFSSSSSo",
    "oFGFFSSSSSo",
    "oFGGFSSSSSo",
    "oFGGFSSSSSo",
    "oFFGoSSSSso",
    ".oFoSSSSsso",
    ".oFFSSSsso.",
])
PN['feetA'] = chk('pen feetA', ["..oooooooo.", "...oOOoOOo."])
PN['feetB'] = chk('pen feetB', ["..oooooooo.", "..oOOo.oOOo"])
PN['flap'] = chk('pen flap', ["oo..", "oFo.", "oGFo", ".oGo", "..oo"])
PN['slide'] = chk('pen slide', [
    "...........ooooo....",
    "....oooooooofFFFFo..",
    "..ooGGFFFFFFFFFFWeo.",
    "oOOoGGGFFFFFFFFFFOOo",
    "oooSSSSSSSSSSSSSSoo.",
    "..oooooooooooooooo..",
])
PN['front'] = chk('pen front', [
    "...ooooo...",
    "..offFFFo..",
    ".oFFFFFFFo.",
    ".oWeFFFeWo.",
    ".oFFFOFFFo.",
    ".oFSSOSSFo.",
    "oFoSSSSSoFo",
    "oFoSSSSSoFo",
    "oGoSSSSSoGo",
    "oGoSSSSSoGo",
    ".ooSSSSSoo.",
    "..oSSSSSo..",
    "..oSSSSso..",
    "..ossssso..",
    "...ooooo...",
    "..oOOoOOo..",
])
PN['back'] = chk('pen back', [
    "...ooooo...",
    "..offFFFo..",
    ".oFFFFFFFo.",
    ".oFFFFFFFo.",
    ".oFFFFFFGo.",
    ".oFFFFFFGo.",
    "oFoFFFFFoFo",
    "oFoFFFFFoGo",
    "oGoFFFFGoGo",
    "oGoFFFFGoGo",
    ".ooFFFFGoo.",
    "..oFFFFGo..",
    "..oGFFGGo..",
    "..ooGGGoo..",
    "...ooooo...",
    "..oOOoOOo..",
])


def penguin_frames():
    P = PN
    f = {}
    def p(body=P['side'], feet='feetA', dx=0, dy=0, extra=()):
        return compose((lean(body, dx, 13), 6, 6 + dy), *extra, (P[feet], 6, 20))
    blink = swap(P['side'], {'e': 'F'})
    sl = swap(P['side'], {'e': 'g', 'W': 'F'})
    f['side'] = p()
    f['side_idle2'] = p(dx=1)
    f['side_blink'] = p(body=blink)
    f['side_walk1'] = p(feet='feetB', dx=-1)
    f['side_walk2'] = p(dy=-1)
    f['side_walk3'] = p(feet='feetB', dx=1)
    f['side_walk4'] = p(dy=-1)
    f['sit'] = p(body=lean(P['side'], 1, 3))
    f['sit_blink'] = p(body=lean(blink, 1, 3))
    f['sleep1'] = p(body=lean(sl, 1, 6))
    f['sleep2'] = p(body=lean(sl, 1, 6), dy=1)
    f['happy'] = p(dy=-2, extra=[(P['flap'], 3, 11)])
    def front(rows, dx=0, feet=None):
        r = lean(rows, dx, 14)
        if feet:
            r = r[:15] + [feet]
        return compose((r, 6, 6))
    f['down'] = front(P['front'])
    f['down_blink'] = front(swap(P['front'], {'e': 'F'}))
    f['down_walk1'] = front(P['front'], -1, "..oOOo.ooo.")
    f['down_walk2'] = front(P['front'], 1, ".ooo.oOOo..")
    f['up'] = front(P['back'])
    f['up_walk1'] = front(P['back'], -1, "..oOOo.ooo.")
    f['up_walk2'] = front(P['back'], 1, ".ooo.oOOo..")
    f['sp1'] = compose((P['slide'], 2, 15))                                 # 배 미끄럼
    f['sp2'] = compose((P['slide'], 3, 15), (["s.s", ".s."], 0, 17))
    f['sp3'] = p(extra=[(P['flap'], 3, 11)])                                # 파닥
    return f


PETS_MORE = {
    'golden': {'pal': GOLD_PAL, 'build': golden_frames, 'label': '골든 리트리버'},
    'pug': {'pal': PUG_PAL, 'build': pug_frames, 'label': '퍼그'},
    'rabbit': {'pal': RAB_PAL, 'build': rabbit_frames, 'label': '흰 토끼'},
    'parrot': {'pal': PAR_PAL, 'build': parrot_frames, 'label': '앵무새', 'anims': {'fly': ['sp1', 'sp2'], 'talk': ['sp3', 'side']}},
    'turtle': {'pal': TUR_PAL, 'build': turtle_frames, 'label': '거북이', 'anims': {'hide': ['sp1'], 'peek': ['sp2', 'sp1']}},
    'hedgehog': {'pal': HOG_PAL, 'build': hog_frames, 'label': '고슴도치', 'anims': {'ball': ['sp1', 'sp2']}},
    'capy': {'pal': CAPY_PAL, 'build': capy_frames, 'label': '카피바라', 'anims': {'swim': ['sp1', 'sp2']}},
    'duck': {'pal': DUCK_PAL, 'build': duck_frames, 'label': '오리', 'anims': {'swim': ['sp1', 'sp2']}},
    'ferret': {'pal': FER_PAL, 'build': ferret_frames, 'label': '페럿', 'anims': {'dance': ['sp1', 'sp2']}},
    'penguin': {'pal': PEN_PAL, 'build': penguin_frames, 'label': '펭귄', 'anims': {'slide': ['sp1', 'sp2'], 'flap': ['sp3', 'side']}},
}


# ═════════════════════════ 아이템 ═════════════════════════
IW, IH = 12, 12
ITEM_PAL = {
    'o': O, 'W': '#fbf7ee', 'w': '#d9cfbf', 'Y': '#f6c650', 'y': '#c9932b', 'V': '#fff3a8',
    'X': '#d6453c', 'x': '#9c2b2f', 'B': '#5fa8e8', 'b': '#3b6fb0', 'c': '#a9d8ff',
    'T': '#d8ec5a', 't': '#a2b83a', 'k': '#3a3436', 'K': '#e9e4d8', 'e': '#1b1626',
    'h': '#ff6f8e', 'H': '#ffd1da', 'r': '#c2405e', 'L': '#ffffff', 'g': '#7fe08a', 'G': '#3fae5a',
}
ITEMS = {
    'bone': [
        "............",
        "............",
        "............",
        "............",
        "............",
        ".oo......oo.",
        "oWWo....oWWo",
        "oWWWooooWWwo",
        ".oWWWWWWWwo.",
        "oWwwoooowwwo",
        "owwo....owwo",
        ".oo......oo.",
    ],
    'ball': [
        "............",
        "............",
        "............",
        "............",
        "....oooo....",
        "...oTWTTo...",
        "..oTTWTTto..",
        "..oWTTWTto..",
        "..oTTTTWto..",
        "..ottTTWto..",
        "...ottttto..",
        "....oooo....",
    ],
    'fish': [
        "............",
        "............",
        "............",
        "............",
        "............",
        "......oooo..",
        "o...ooccBBo.",
        "oBooBcBBBeBo",
        "obBBBBBBBBBo",
        "oboobBbbbbo.",
        "o...oooooo..",
        "............",
    ],
    'seed': [
        "............",
        "............",
        "............",
        "............",
        "............",
        ".....oo.....",
        "....okKo....",
        "....okKo....",
        "...okKkKo...",
        "...okKkKo...",
        "....okko....",
        ".....oo.....",
    ],
    'coin': [
        "............",
        "............",
        "............",
        "............",
        "....oooo....",
        "...oYYYYo...",
        "..oYVYYyYo..",
        "..oYVYYyYo..",
        "..oYYYYyYo..",
        "..oYYyyYyo..",
        "...oyyyyo...",
        "....oooo....",
    ],
    'gift': [
        "............",
        "............",
        "...oo..oo...",
        "..oYYooYYo..",
        "...ooYYoo...",
        ".oooooYooooo",
        ".oXXXXYXXXxo",
        ".oxxxxYxxxxo",
        "..oXXXYXXxo.",
        "..oXXXYXXxo.",
        "..oxXXYXxxo.",
        "..ooooooooo.",
    ],
    'star': [
        "............",
        "............",
        ".....oo.....",
        "....oVYo....",
        "....oYYo....",
        "oooooYYyoooo",
        "oYVYYYYYYyyo",
        ".ooYYYYYyoo.",
        "..oYYYYYyo..",
        "..oYYooyyo..",
        ".oYyo..oyyo.",
        ".ooo....ooo.",
    ],
}
# 작은 UI 도트(말풍선·입자): 하트, 느낌표, 반짝, z
GLYPHS = {
    'heart': [".oo.oo.", "ohHohho", "ohhhhho", ".ohhho.", "..oho..", "...o..."],
    'heart_s': ["h.h", "hhh", ".h."],
    'excl': ["oo", "LL", "LL", "LL", "oo", "LL", "oo"],
    'spark': ["..L..", "..L..", "LLLLL", "..L..", "..L.."],
    'spark_s': [".L.", "LLL", ".L."],
    'z': ["LLL", "..L", ".L.", "LLL"],
    # 앵무새 수다 말풍선 안에 넣는 작은 도트
    'note': ["..ooo", "..o.o", "..o..", "ooo..", "ooo.."],
    'dots': ["o.o.o"],
    'q': [".ooo.", "o...o", "...o.", "..o..", ".....", "..o.."],
}


PETS = {
    'shiba': {'pal': SHIBA_PAL, 'build': shiba_frames, 'label': '시바'},
    'corgi': {'pal': CORGI_PAL, 'build': corgi_frames, 'label': '코기'},
    'tabby': {'pal': TABBY_PAL, 'build': cat_frames, 'label': '치즈 고양이'},
    'tux': {'pal': TUX_PAL, 'build': cat_frames, 'label': '턱시도 고양이'},
    'hamster': {'pal': HAM_PAL, 'build': ham_frames, 'label': '햄스터'},
    'robovac': {'pal': VAC_PAL, 'build': vac_frames, 'label': '로봇청소기'},
}
PETS.update(PETS_MORE)

# 사무실에 풀어 둔 펫 명단(pets.js·도감이 함께 읽는다). 이름은 길드원 이름(NAME_POOL)과 겹치지 않게.
ROSTER = [
    {'id': 'kong', 'name': '콩이', 'kind': 'shiba'},
    {'id': 'dubu', 'name': '두부', 'kind': 'shiba'},
    {'id': 'sikppang', 'name': '식빵', 'kind': 'corgi'},
    {'id': 'nabi', 'name': '나비', 'kind': 'tabby'},
    {'id': 'kkami', 'name': '까미', 'kind': 'tux'},
    {'id': 'cookie', 'name': '쿠키', 'kind': 'hamster'},
    {'id': 'robo', 'name': '로보', 'kind': 'robovac'},
    {'id': 'butter', 'name': '버터', 'kind': 'golden'},
    {'id': 'hoppang', 'name': '호빵', 'kind': 'pug'},
    {'id': 'somi', 'name': '솜이', 'kind': 'rabbit'},
    {'id': 'mango', 'name': '망고', 'kind': 'parrot'},
    {'id': 'neurimbo', 'name': '느림보', 'kind': 'turtle'},
    {'id': 'bamsong', 'name': '밤송이', 'kind': 'hedgehog'},
    {'id': 'capy', 'name': '카피', 'kind': 'capy'},
    {'id': 'kkwaek', 'name': '꽥이', 'kind': 'duck'},
    {'id': 'jjoreu', 'name': '쪼르', 'kind': 'ferret'},
    {'id': 'peng', 'name': '펭', 'kind': 'penguin'},
]


def render(rows, pal):
    im = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    P = {**COMMON, **pal}
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == '.':
                continue
            im.putpixel((x, y), ImageColor.getrgb(P[ch]) + (255,))
    return im


FRAMES = ['side', 'side_idle2', 'side_blink', 'side_walk1', 'side_walk2', 'side_walk3', 'side_walk4',
          'sit', 'sit_blink', 'sleep1', 'sleep2', 'happy',
          'down', 'down_blink', 'down_walk1', 'down_walk2', 'up', 'up_walk1', 'up_walk2',
          'sp1', 'sp2', 'sp3', 'sp4']   # sp* = 종마다 다른 특수 동작(pets.json pets[key].anims 에 이름이 붙는다)
ANIMS = {
    'idle': ['side', 'side_idle2'],
    'walk': ['side_walk1', 'side_walk2', 'side_walk3', 'side_walk4'],
    'down_walk': ['down_walk1', 'down', 'down_walk2', 'down'],
    'up_walk': ['up_walk1', 'up', 'up_walk2', 'up'],
    'sit': ['sit'],
    'sleep': ['sleep1', 'sleep2'],
    'happy': ['happy'],
}


def main():
    out = sys.argv[1]
    prev = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None
    os.makedirs(out, exist_ok=True)
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES, 'anims': ANIMS, 'pets': {}}
    for key, d in PETS.items():
        fr = d['build']()
        sheet = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
        for i, n in enumerate(FRAMES):
            rows = fr.get(n) or fr['side']
            assert all(len(r) == FW for r in rows) and len(rows) == FH, (key, n)
            sheet.alpha_composite(render(rows, d['pal']), (i * FW, 0))
        sheet.save(os.path.join(out, key + '.png'))
        meta['pets'][key] = {k: v for k, v in d.items() if k not in ('pal', 'build')}
        meta['pets'][key]['missing'] = [n for n in FRAMES if n not in fr and not n.startswith('sp')]
    # 아이템 시트
    names = list(ITEMS)
    isheet = Image.new('RGBA', (IW * len(names), IH), (0, 0, 0, 0))
    for i, n in enumerate(names):
        rows = ITEMS[n]
        assert len(rows) == IH and all(len(r) == IW for r in rows), n
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch != '.':
                    isheet.putpixel((i * IW + x, y), ImageColor.getrgb(ITEM_PAL[ch]) + (255,))
    isheet.save(os.path.join(out, 'items.png'))
    meta['items'] = {'frameW': IW, 'frameH': IH, 'foot': [6, 11], 'frames': names}
    meta['glyphs'] = {k: {'rows': v} for k, v in GLYPHS.items()}
    meta['roster'] = ROSTER
    meta['glyphPalette'] = {k: ITEM_PAL[k] for k in 'oLhH'}
    with open(os.path.join(out, 'pets.json'), 'w', encoding='utf-8') as fp:
        json.dump(meta, fp, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
