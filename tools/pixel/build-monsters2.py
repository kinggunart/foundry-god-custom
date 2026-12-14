# 몬스터 10종 추가 (손으로 찍은 격자) → public/assets/guild/px/monsters/<key>.png + monsters.json 병합
# - build-monsters.py와 같은 규격: 칸 36×36, 발 (18, 29), 가로 한 줄 스트립(frames 순서)
# - 외곽선 #100c12, 왼쪽 위 빛, 1px 눈. 기본 방향은 왼쪽 아래(게임이 좌우 뒤집어 씀)
# - 모든 픽셀은 아래 문자 격자에 직접 찍은 것. 부위(머리·몸·다리)를 정해진 자리에 겹쳐 찍고,
#   hurt는 '한 칸 밀림 + 한 단계 밝은 톤', ghost fade는 정해진 체커 패턴으로 픽셀을 빼는 것뿐(흐림·필터·축소 없음)
# - 기존 slime/bat/golem png와 monsters.json의 기존 3종 항목은 건드리지 않는다
# 사용: python build-monsters2.py [PREVIEW_DIR]
import json, os, sys
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/guild/px/monsters')
O = '#100c12'
FW = FH = 36
FOOT = (18, 29)


def hx(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def norm(rows, tag=''):
    w = max([len(r) for r in rows] or [0])
    return [r + '.' * (w - len(r)) for r in rows]


def blank():
    return [['.'] * FW for _ in range(FH)]


def stamp(c, rows, x, y):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == '.':
                continue
            X, Y = x + i, y + j
            if 0 <= X < FW and 0 <= Y < FH:
                c[Y][X] = '.' if ch == '_' else ch   # '_' = 지우기
    return c


def F(*parts):
    """parts: (rows, x, y) 프레임 좌표. 뒤에 온 것이 앞을 덮는다."""
    c = blank()
    for rows, x, y in parts:
        stamp(c, norm(rows), x, y)
    return [''.join(r) for r in c]


def at(rows, dx=0, dy=0, cx=None):
    """가운데 정렬 + 밑줄을 발(29)에 맞춘 위치"""
    rows = norm(rows)
    w, h = len(rows[0]), len(rows)
    x = FOOT[0] - w // 2 if cx is None else cx
    return (rows, x + dx, FOOT[1] + 1 - h + dy)


def swap(rows, m):
    return [''.join(m.get(ch, ch) for ch in r) for r in rows]


def shift(rows, dx, dy):
    c = blank()
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != '.' and 0 <= i + dx < FW and 0 <= j + dy < FH:
                c[j + dy][i + dx] = ch
    return [''.join(r) for r in c]


def hurt(rows, light, dx=1):
    """맞은 프레임: 한 칸 뒤로(오른쪽) 밀리고 몸 톤이 한 단계 밝아진다"""
    return shift(swap(rows, light), dx, 0)


# 유령 페이드용 정해진 순서 디더(4×4 Bayer). level 0~16 = 남길 칸 수
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def dither(rows, level, keep=''):
    out = []
    for j, r in enumerate(rows):
        s = ''
        for i, ch in enumerate(r):
            if ch == '.' or ch in keep or BAYER[j % 4][i % 4] < level:
                s += ch
            else:
                s += '.'
        out.append(s)
    return out


SPECIES = {}   # key → dict(frames=OrderedDict, pal, meta)


def add(key, pal, frames, **meta):
    for k, rows in frames.items():
        assert len(rows) == FH and all(len(r) == FW for r in rows), (key, k)
        bad = {ch for r in rows for ch in r if ch != '.' and ch not in pal}
        if bad:
            sys.exit(f'{key}.{k}: 팔레트에 없는 문자 {bad}')
    SPECIES[key] = dict(frames=frames, pal=pal, meta=meta)


# ═══════════════════════════ 독버섯 mushroom ═══════════════════════════
MU_PAL = {'o': O, 'e': O, '1': '#6e1d2b', '2': '#b02f38', '3': '#e2493d', '4': '#ff8656',
          's': '#fff3df', 'S': '#f0cfb0', 'c': '#fbe8c6', 'C': '#e3c093', 'd': '#b8895e',
          'p': '#ff9a86', 'm': '#5a1a1a',
          'G': '#5f8f1e', 'g': '#b6dd3c', 'y': '#efffa0'}
MU_LIGHT = {'1': '2', '2': '3', '3': '4', '4': 's', 'C': 'c', 'd': 'C', 'S': 's'}
MU_CAP = [
    "......oooooo......",
    "....oo443333oo....",
    "...o4ss33333s3o...",
    "..o4ssss333sss2o..",
    ".o34sss33333ss22o.",
    ".o333s3333s33322o.",
    "o3333333sss333221o",
    "o2233333sSs322211o",
    "o1122222222221111o",
    ".oooo........oooo.",
]
MU_STEM = {
    'idle':  ["oddddddddo", "oceccecCCo", "opcmmcpCCo", "occccccCdo"],
    'shut':  ["oddddddddo", "oeeceecCCo", "opcmmcpCCo", "occccccCdo"],
    'open':  ["oddddddddo", "oceccecCCo", "opmmmmpCCo", "occmmccCdo"],
}
MU_FEET = {
    'idle': ["...ocCdooocCdo....", "...ooooo.ooooo...."],
    'w1':   ["..ocCdooooCdoo....", "..ooooo..oooo....."],
    'w2':   ["....oCdoooocCdo...", "....oooo..ooooo..."],
}
MU_PUFF_L = ["..GGG...", ".GyyggG.", "GyygggGG", "GygggggG", "GgggggGG", ".GGGGGG."]
MU_PUFF_M = [".GGG.", "GyggG", "GgggG", ".GGG."]
MU_PUFF_S = [".GG.", "GygG", "GggG", ".GG."]


def mush(stem='idle', feet='idle', capdy=0, capdx=0, bodydx=0):
    x, y = 9 + bodydx, 15
    return F((MU_STEM[stem], x + 4, y + 9), (MU_FEET[feet], x, y + 13), (MU_CAP, x + capdx, y + capdy))


MU = {}
MU['idle1'] = mush()
MU['idle2'] = mush(capdy=1)
MU['walk1'] = mush(feet='w1')
MU['walk2'] = mush(feet='w2', capdy=1)
MU['attack'] = mush(stem='open', capdx=-1, capdy=1, feet='w1')
MU['puff'] = F(*[(r, x, y) for r, x, y in [
    (mush(stem='shut', capdy=1), 0, 0),
    (MU_PUFF_L, 3, 14), (MU_PUFF_L, 25, 12), (MU_PUFF_M, 15, 8), (MU_PUFF_M, 21, 9), (MU_PUFF_S, 9, 10), (MU_PUFF_S, 29, 19)]])
MU['hurt'] = hurt(mush(stem='shut', capdx=1), MU_LIGHT)
MU['die'] = F(at([
    "....oooooooooo....",
    "..oo44ss333s33oo..",
    ".o34sss3333ss322o.",
    "o3333s33333s33221o",
    "o1122222222221111o",
    ".oooOeeceecCdooo..".replace('O', 'o'),
    "....oooooooooo....",
]))
add('mushroom', MU_PAL, MU, hp=4, speed=0.7, name='독버섯', behavior='poison',
    cloudRadius=1, cloudDps=1, cloudSec=3,
    desc='살짝만 건드려도 뿌연 포자를 뿜는다. 회의실 공기청정기의 숙적.')


# ═══════════════════════════ 고블린 도둑 goblin ═══════════════════════════
GO_PAL = {'o': O, 'e': O, '1': '#4a5520', '2': '#7d8a2c', '3': '#aab842', '4': '#d4dd78', 'w': '#fffbe8',
          'H': '#e8574a', 'h': '#b0323a', 'T': '#8f6640', 't': '#6b4a2e', 'b': '#4a3020',
          'B': '#3a2a22', 'g': '#ffd84a', 'G': '#d8962a', 'n': '#d9b87a', 'N': '#a8854e', 'M': '#6e5230',
          'm': '#dfe8f0', 'k': '#8c9bb0'}
GO_LIGHT = {'1': '2', '2': '3', '3': '4', 't': 'T', 'b': 't', 'h': 'H', 'N': 'n', 'M': 'N'}
GO_HEAD = [
    ".....oooooo.....",
    "....oHHhhhho....",
    "o..oHhhhhhhho.oo",
    "o3oo43333332oohb",
    "o33o3e33e332o33o",
    ".oo333oo33223o..",
    "...o233w3222o...",
    "....o122221o....",
    ".....oooooo.....",
]
GO_HEAD_SHUT = [r if i != 4 else "o33o3ee3ee32o3oo"[:4] + "ee3ee332" + "o33o" for i, r in enumerate(GO_HEAD)]
GO_HEAD_SHUT[4] = "o33oee3ee332o33o"
GO_HEAD_SHUT[5] = ".oo333oo33223o.."
GO_TORSO = [
    "...oo......oo...",
    "..o3oTTTTttbo...",
    "..o3oTTTTttbo...",
    "..o4oBBgBBBBo...",
    "..ooooooooooo...",
]
GO_TORSO_ATK = [   # 앞(왼쪽)으로 손을 뻗어 낚아챔 + 작은 칼
    "...oo......oo...",
    "oooooTTTTttbo...",
    "mmk34oTTTttbo...",
    "ooooooBgBBBBo...",
    "....ooooooooo...",
]
GO_LEGS = {
    'idle': ["....o22o22o.....", "...obbbobbbo....", "...ooooooooo...."],
    'w1':   ["...o22oo22o.....", "..obbbooobbo....", "..ooooo.oooo...."],
    'w2':   [".....o22oo22o...", "....obbo.obbbo..", "....oooo.ooooo.."],
}
GO_SACK = ["..oo..", ".oNNo.", "onnNMo", "onnNMo", ".oooo."]
GO_BIGSACK = [
    "...ooo....",
    "..oNNMo...",
    "...oMo....",
    ".oonnNNoo.",
    "onnnnnNNMo",
    "onngnnnNMo",
    "onggnnnNMo",
    "onnnnnNMMo",
    ".onnnNNMo.",
    "..oooooo..",
]
GO_COIN = [".oo.", "oggo", "oGgo", ".oo."]


def gob(head=GO_HEAD, torso=GO_TORSO, legs='idle', dy=0, hdx=0, sack=True):
    x, y = 10, 14 + dy
    parts = []
    if sack:
        parts.append((GO_SACK, x + 11, y + 9))
    parts += [(torso, x, y + 8), (GO_LEGS[legs], x, y + 13 - dy), (head, x + hdx, y)]
    return F(*parts)


GO = {}
GO['idle1'] = gob()
GO['idle2'] = gob(dy=1)
GO['walk1'] = gob(legs='w1', dy=-1)
GO['walk2'] = gob(legs='w2')
GO['attack'] = gob(torso=GO_TORSO_ATK, legs='w1', hdx=-1)
GO['carry'] = F((GO_BIGSACK, 19, 10), *[(r, x, y) for r, x, y in [(gob(legs='w1', dy=-1, sack=False), 0, 0)]],
                ([".o", "ot", "ot"], 22, 22))
GO['hurt'] = hurt(gob(head=GO_HEAD_SHUT), GO_LIGHT)
GO['die'] = F((GO_COIN, 4, 26), (GO_COIN, 30, 26), (GO_COIN, 27, 23), (GO_SACK, 22, 24),
              (GO_TORSO, 10, 24), (["..ooo......", ".obbbooooo.", ".obbb1111o.", "ooooooooooo", "obbb22222o.", "oooooooooo."], 4, 24), (GO_HEAD_SHUT, 10, 16))
add('goblin', GO_PAL, GO, hp=3, speed=1.5, name='고블린 도둑', behavior='thief',
    stealAmt=5, fleeSpeed=1.9,
    desc='금고 냄새를 귀신같이 맡는다. 잡히면 "그냥 구경만 했는데요."')


# ═══════════════════════════ 해골 병사 skeleton ═══════════════════════════
SK_PAL = {'o': O, 'e': '#241a1e', 'r': '#ff7a3a', '1': '#8a8068', '2': '#c4b994', '3': '#ece3c4', '4': '#fffbea',
          's': '#4f7fb8', 'S': '#33578a', 't': '#9cc4f0', 'g': '#f2c14e', 'G': '#b9822a',
          'm': '#e4ecf4', 'M': '#8c9bb0', 'b': '#6b4a2e'}
SK_LIGHT = {'1': '2', '2': '3', '3': '4', 'S': 's', 's': 't', 'G': 'g', 'M': 'm'}
SK_SKULL = [
    "...oooooo...",
    ".oo433333oo.",
    "o4433333332o",
    "o3ee33ee322o",
    "o3er33er321o",
    "o33333o3221o",
    ".o3o4o4o21o.",
    "..oooooooo..",
]
SK_SKULL_SHUT = SK_SKULL[:3] + ["o3333333322o", "oeee3eee321o"] + SK_SKULL[5:]
SK_BODY = [
    ".....o3o....",
    "...oo4333oo.",
    "..o3o4332o2o",
    "..o3oo3ooo2o",
    "..o4o332oo2o",
    "..oooo3o.ooo",
    "...o33322o..",
    "...oo2oo2o..",
]
SK_LEGS = {
    'idle': ["....o3oo2o..", "...o33oo22o.", "...ooo.oooo."],
    'w1':   ["...o3o.o2o..", "..o33o.o22o.", "..ooo..oooo."],
    'w2':   ["....o3o.o2o.", "...o33o.o22o", "...ooo..oooo"],
}
SK_SHIELD = ["oooooo", "otsssSo", "osgGsSo", "osGGsSo", ".osssSo", "..oSSo", "...oo."]
SK_SWORD = ["..o..", ".omo.", ".omo.", ".omo.", ".oMo.", "oGGGo", ".obo.", "..o.."]


def skel(skull=SK_SKULL, legs='idle', dy=0, sx=0, sy=0, wx=0, wy=0, sword=SK_SWORD, sdx=0):
    x, y = 12, 13 + dy
    return F((sword, x + 9 + wx, y + 6 + wy), (SK_BODY, x, y + 8), (SK_LEGS[legs], x, y + 14 - dy),
             (skull, x + sdx, y), (SK_SHIELD, x - 2 + sx, y + 9 + sy))


SK_SWORD_SWING = ["oooo.....", "ommmooooo", "oMMMmmmmo", "oooooGooo", "....obo..", ".....o..."]
SK = {}
SK['idle1'] = skel()
SK['idle2'] = skel(dy=1)
SK['walk1'] = skel(legs='w1', dy=-1)
SK['walk2'] = skel(legs='w2')
SK['attack'] = F(*[(r, 0, 0) for r in [skel(sword=[], sdx=-1, sx=1)]], (SK_SWORD_SWING[::-1], 4, 22))
SK['hurt'] = hurt(skel(skull=SK_SKULL_SHUT), SK_LIGHT)
SK_PILE = [
    "....oooooo.......",
    "..oo433333oo.....",
    ".o4433333332o....",
    ".o3ee33ee322o.ooo",
    "oo3er33er321oo4o2o",
    "o3o3333o3221o3oo2o",
    "o33oo4o4o21o33o2o.",
    ".oo3oooooooo2ooo..",
    "..oooo....ooo.....",
]
SK['bones'] = F(at(["ooooo...........", "otssSo.ooooo....", "osgsSoo43332o..", "ossSSoo3o2o2o.", ".oooo..ooooo...."], dx=-3),
                at(SK_PILE, dx=3))
SK['rise'] = F(at(SK_PILE[:0] + [
    "...oooooo...",
    ".oo433333oo.",
    "o4433333332o",
    "o3ee33ee322o",
    "o3er33er321o",
    "o33333o3221o",
    ".o3o4o4o21o.",
    "..oooooooo..",
    "...oo4333oo.",
    "..o3o4332o2o",
    "..o3oo3ooo2o",
    "..oooooooooo",
    ".o33oooo22o.",
    ".oooo..oooo.",
], dx=0), (SK_SHIELD, 8, 22))
SK['die'] = F(at(["ooooo...........", "otssSo.ooooo....", "osgsSoo43332o..", "ossSSoo3o2o2o.", ".oooo..ooooo...."], dx=-4),
              at(SK_PILE, dx=3))
add('skeleton', SK_PAL, SK, hp=4, speed=0.9, name='해골 병사', behavior='revive',
    reviveSec=2.5, reviveHp=2, revives=1,
    desc='쓰러져도 한 번은 뼈를 주섬주섬 맞춘다. 연차는 없는 듯.')


# ═══════════════════════════ 장난 유령 ghost ═══════════════════════════
# 물방울 모양(둥근 머리 → 오른쪽으로 꼬리가 휘어 감김). 보라 금지: 흰색 + 옅은 청록 그림자
GH_PAL = {'o': '#1a2a33', 'e': '#1a2a33', 'w': '#ffffff', '4': '#f4fcff', '3': '#d6eff6', '2': '#a5d8e6',
          '1': '#6aaec4', 'p': '#ffb6c3', 'm': '#1a2a33', 'r': '#ff7d93'}
GH_LIGHT = {'1': '2', '2': '3', '3': '4'}
GH_BODY = [
    "....oooooo......",
    "..oo4w4433oo....",
    ".o4444443333o...",
    "o444444433332o..",
    "o44e44e333322o..",
    "o44e44e333322o..",
    "o4p4mm4p33322o..",
    "o444444433221o..",
    ".o44443333221o..",
    ".o3443333221o...",
    "..o33332221o....",
    "...o3322211o....",
    "....o32211111oo.",
    ".....oo2211oo1o.",
    ".......oooo..oo.",
]
GH_TAIL2 = [
    "...o3322211o....",
    "....o3221111o...",
    ".....o221111o.o.",
    "......oo2111o1o.",
    "........ooooo...",
]
GH_ARM_L = ["oo.", "o4o", ".oo"]
GH_ARM_R = [".oo", "o2o", "oo."]


def ghost(body=GH_BODY, tail=None, dy=0, dx=0, arms=True):
    rows = list(body)
    if tail:
        rows = rows[:11] + tail
    x, y = 11 + dx, 12 + dy
    p = [(rows, x, y)]
    if arms:
        p += [(GH_ARM_L, x - 1, y + 7), (GH_ARM_R, x + 12, y + 7)]
    return F(*p)


GH = {}
GH['idle1'] = ghost()
GH['idle2'] = ghost(tail=GH_TAIL2, dy=-1)
GH['walk1'] = ghost(tail=GH_TAIL2, dx=-1)
GH['walk2'] = ghost(dy=-1)
GH_BOO = list(GH_BODY)
GH_BOO[6] = "o4p4oo4p33322o.."
GH_BOO[7] = "o444orro33221o.."
GH_BOO[8] = ".o444oo333221o.."
GH['attack'] = F((GH_BOO, 10, 12), (["oo..", "o4oo", "o44o", ".oo."], 7, 15), ([".oo", "o2o", "oo."], 22, 18))
GH['fade1'] = dither(GH['idle1'], 8, keep='oem')
GH['fade2'] = dither(GH['idle2'], 5, keep='e')
GH_SHUT = list(GH_BODY)
GH_SHUT[4] = "o4444444333 22o..".replace(' ', '')
GH_SHUT[5] = "o4ee4ee333322o.."
GH['hurt'] = hurt(ghost(body=GH_SHUT), GH_LIGHT)
GH['die'] = dither(shift(swap(GH['hurt'], {}), -1, -4), 6, keep='e')
add('ghost', GH_PAL, GH, hp=3, speed=1.1, name='장난 유령', behavior='phase',
    phaseSec=1.6, visibleSec=2.2,
    desc='있다가 없다가 한다. 야근하는 사람한테만 보인다는 소문.')


# ═══════════════════════════ 돌진 멧돼지 boar ═══════════════════════════
BO_PAL = {'o': O, 'e': O, '1': '#4a2a1e', '2': '#7a4429', '3': '#a8643a', '4': '#cf8c55',
          'M': '#5a3424', 'm': '#3a2018', 'n': '#f2a890', 'N': '#c87a68', 'w': '#fff6df', 'W': '#d8cba8',
          'd': '#efe3c6', 'D': '#c9b48e', 'k': '#2a1812'}
BO_LIGHT = {'1': '2', '2': '3', '3': '4', 'M': '3', 'm': 'M', 'N': 'n', 'W': 'w'}
BO_BODY = [
    "....o.o.o.o.....",
    "...omomomomo....",
    ".ooMMMMMMMMMoo..",
    "oMMmMMmMMmMMMMo.",
    "o4333333333322o.",
    "o3333333333322o.",
    "o3333333333221o.",
    "o2333333332211o.",
    ".o22222222211o..",
    "..ooooooooooo...",
]
BO_TAIL = [".oo", "o1o", "oo.", "o.."]
BO_HEAD = [
    "......oo..",
    ".....oMMo.",
    "...oooMMo.",
    "..o44333Mo",
    "..o4oo3332",
    "..o3e33332",
    "oooo333332",
    "onnNo33322",
    "ok NowW322".replace(' ', 'N'),
    "ooooowW221",
    "....oooooo",
]
BO_HEAD_SHUT = BO_HEAD[:4] + ["..o4333332", "..oee33332"] + BO_HEAD[6:]
BO_LEGS = {
    'idle': [".o2oo2o..o2oo2o.", ".okoooko..okoko.".replace('ooko', 'oko').ljust(16, '.'), ".oooooo..oooooo."],
    'w1':   ["o2o.o2o.o2o.o2o.", "oko.oko.oko.oko.", "ooo.ooo.ooo.ooo."],
    'w2':   [".o2oo2o...o2oo2o", ".okooko...okooko", ".oooooo...oooooo"],
    'dash': ["oo2o.......o2oo.", "kko.........okk.", "oo...........oo."],
}
BO_LEGS['idle'][1] = ".okooko..okooko."


def boar(head=BO_HEAD, legs='idle', dy=0, hdx=0, hdy=0, bdx=0):
    bx, by = 13 + bdx, 18 + dy
    return F((BO_TAIL, bx + 14, by + 2), (BO_BODY, bx, by), (BO_LEGS[legs], bx, by + 9 - dy),
             (head, bx - 6 + hdx, by - 1 + hdy))


BO = {}
BO['idle1'] = boar()
BO['idle2'] = boar(dy=1, hdy=0)
BO['walk1'] = boar(legs='w1', dy=-1)
BO['walk2'] = boar(legs='w2')
BO['attack'] = boar(legs='w1', hdx=-2, hdy=2)
BO['dash'] = F(*[(boar(legs='dash', hdx=-1, hdy=2, dy=1), 0, 0)],
               ([".dd.", "dDDd", ".dd."], 30, 26), (["dd", "dD"], 33, 23),
               (["oooo"], 31, 20), (["ooo"], 32, 23))
BO['hurt'] = hurt(boar(head=BO_HEAD_SHUT), BO_LIGHT)
BO_DIE = [
    "........o2oo2o..o2oo2o.",
    "........okoko...okooko.".replace('okoko.', 'okooko'),
    "......oooo2ooo2oooo2oo2oo",
]
BO['die'] = F(at([
    ".......okooko..okooko..",
    ".......o2oo2o..o2oo2o..",
    ".....ooo22ooo22o22oo2oo",
    "..oo.o4nnnnnnnnnnnnn2o.",
    ".oMMoo333333333333332o.",
    "o44M33333333333333321o.",
    "oee3333oMMMMMMMMMMMMo..",
    "onNo332ooooooooooooo...",
    "okNoww2o...............",
    ".oooooo................",
]))
add('boar', BO_PAL, BO, hp=5, speed=0.8, name='돌진 멧돼지', behavior='charge',
    dashSpeed=3.0, chargeRange=5, chargeCooldown=4,
    desc='브레이크가 없다. 마감 직전의 PM과 같은 속도로 달려온다.')


# ═══════════════════════════ 불꼬마 임프 imp ═══════════════════════════
IM_PAL = {'o': O, 'e': O, '1': '#6b1d14', '2': '#a82a1e', '3': '#d8442a', '4': '#f2774a',
          'h': '#8a6a5e', 'H': '#3e2a2a', 'y': '#ffe14a', 'w': '#fffbea',
          'W': '#fffbe0', 'f': '#ffd23a', 'F': '#ff8a1e', 'R': '#c8321e'}
IM_LIGHT = {'1': '2', '2': '3', '3': '4', 'H': 'h'}
IM_HEAD = [
    ".o.....f..o.",
    "oho...oFoohHo",
    "oHo..oFfoHo",
    ".oooooooooo.",
    ".o44433332o.",
    "o4ey33ey332o",
    "o3ey33ey322o",
    "o333oo33221o",
    ".o22w22221o.",
    "..oooooooo..",
]
IM_HEAD[1] = "oho..oFFo.oho"[:12]
IM_HEAD[1] = "oho..oFo.oho"
IM_HEAD[2] = "oHo.oFfFooHo"
IM_HEAD_SHUT = IM_HEAD[:5] + ["o4ee33ee332o", "o3333333322o"] + IM_HEAD[7:]
IM_BODY = [
    ".o3o4332o2o.",
    ".o4o3332o2o.",
    ".ooo2221oooo",
    "...o2222o...",
]
IM_BODY_ATK = [
    "o4ooo332o2o.",
    "o4433332o2o.",
    "oooo2221oooo",
    "...o2222o...",
]
IM_BODY_THROW = [
    ".ooo4332o2o.",
    "...o3332o2o.",
    "...o2221oooo",
    "...o2222o...",
]
IM_ARM_UP = ["oo.", "o4o", "o3o", "o3o"]
IM_LEGS = {
    'idle': ["...o2oo2o...", "..oo1oo1oo..", "..ooo..ooo.."],
    'w1':   ["..o2o.o2o...", ".oo1o.o1oo..", ".ooo..ooo..."],
    'w2':   ["...o2o.o2o..", "..oo1o.o1oo.", "..ooo..ooo.."],
}
IM_TAIL = ["...oo.", "..ofFo", "..o2o.", ".o2o..", "o2o...", "oo...."]
IM_FIRE = ["...RRR....", ".RRFFFRR..", "RFfyyfFFRR", "RFyWWyfFFR", "RFfyyfFFRR", ".RRFFFRR..", "...RRR...."]
IM_FIRE2 = ["..RRR.....", ".RFFFRRR..", "RFfyyfFFRR.", "RFyWWyffFFR", "RFfyyfFFRR.", ".RFFFRRR..", "..RRR....."]
IM_FIRE_S = [".RR.", "RfyR", "RyWR", ".RR."]


def imp(head=IM_HEAD, body=IM_BODY, legs='idle', dy=0, hdx=0, extra=()):
    x, y = 12, 14 + dy
    return F((IM_TAIL, x + 10, y + 7), (body, x, y + 10), (IM_LEGS[legs], x, y + 13 - dy),
             (head, x + hdx, y), *extra)


IM = {}
IM['idle1'] = imp()
IM['idle2'] = imp(dy=1)
IM['walk1'] = imp(legs='w1', dy=-1)
IM['walk2'] = imp(legs='w2')
IM['attack'] = imp(body=IM_BODY_ATK, hdx=-1, legs='w1', extra=[(IM_FIRE_S, 8, 24)])
IM['throw'] = imp(body=IM_BODY_THROW, extra=[(IM_ARM_UP, 11, 21), (IM_FIRE, 7, 13)])
IM['hurt'] = hurt(imp(head=IM_HEAD_SHUT), IM_LIGHT)
IM['die'] = F((IM_TAIL[2:], 22, 24), (IM_BODY, 12, 25), (IM_HEAD_SHUT, 12, 16),
              ([".oo......", "o11oooo..", "o1122222o", "ooooooooo"], 5, 26))
IM['fireball'] = F((IM_FIRE, 13, 15))
IM['fireball2'] = F((IM_FIRE2, 13, 15))
add('imp', IM_PAL, IM, hp=3, speed=1.0, name='불꼬마 임프', behavior='ranged',
    range=4, fireCooldown=2.5, fireDmg=1, projectileSpeed=3.5, projectile='fireball', projectileCenter=[18, 18],
    desc='멀찍이서 불덩이를 던진다. 본인은 "업무 협조 요청"이라고 부른다.')


# ═══════════════════════════ 폭탄 슬라임 bomber ═══════════════════════════
BM_PAL = {'o': O, 'w': '#fffbea', '1': '#1c2433', '2': '#2e3b52', '3': '#46597a', '4': '#7f97b8',
          'b': '#f0b848', 'B': '#a8742a', 'f': '#d9c29a', 'p': '#ff8a9a',
          'y': '#ffe14a', 'W': '#ffffff', 'r': '#ff5a3a', 'R': '#c8321e', 'F': '#ff8a1e',
          's': '#5a4f4a', 'S': '#3a3432',
          '5': '#5a1414', '6': '#a8241e', '7': '#e0402e', '8': '#ff8a6a'}
BM_TORED = {'1': '5', '2': '6', '3': '7', '4': '8'}
BM_RED = {'1': '#5a1414', '2': '#a8241e', '3': '#e0402e', '4': '#ff8a6a'}
BM_BODY = [
    ".....oooo.....",
    "....obbbBo....",
    "...ooBBBBoo...",
    "..oo443333oo..",
    ".o4w43333322o.",
    "o44443333322 2o".replace(' ', ''),
    "o43w33w333221o",
    "o43w33w333221o",
    "o3p3333p32211o",
    "o233333332211o",
    ".o2222222211o.",
    "o122211111111o",
    ".oooooooooooo.",
]
BM_BODY[5] = "o4444333332 2o".replace(' ', '2')[:14]
BM_BODY_SQ = BM_BODY[:9] + BM_BODY[10:]
BM_FUSE = {
    'off': ["....", "..o.", ".ofo", "ofo."],
    'lit': ["..y.", ".yro", ".ofo", "ofo."],
    'big': ["y.W.y", ".yWy.", "yWrWy", ".ofy.", "ofo.."],
}
BM_SHUT = list(BM_BODY)
BM_SHUT[6] = "o43333333 3221o".replace(' ', '')
BM_SHUT[7] = "o4ww3ww333221o"


def bomb(body=BM_BODY, fuse='lit', dy=0, dx=0):
    x, y = 11 + dx, 17 + dy + (13 - len(body))
    fx = x + 8
    return F((body, x, y), (BM_FUSE[fuse], fx - (1 if fuse == 'big' else 0), y - 3 - (1 if fuse == 'big' else 0)))


BM = {}
BM['idle1'] = bomb()
BM['idle2'] = bomb(body=BM_BODY_SQ, fuse='off')
BM['walk1'] = bomb(dy=-1)
BM['walk2'] = bomb(body=BM_BODY_SQ, fuse='off')
BM_ATK = list(BM_BODY)
BM_ATK[8] = "o3p3oo3p2211o."[:14]
BM_ATK[8] = "o3p3oo3p32211o"
BM['attack'] = bomb(body=BM_ATK, dx=-1)
BM['fuse1'] = swap(bomb(body=swap(BM_BODY, BM_TORED), fuse='lit'), {})
BM['fuse2'] = bomb(body=BM_SHUT, fuse='big')
BM['boom'] = F(at([
    "..........r...........",
    "...r.....rFr.....r....",
    "...rr...rFyFr...rr....",
    "....rFrrFyyyFrrFr.....",
    "....rFFyyyWyyyFFr.....",
    "...rFFyyWWWWWyyFFr....",
    "rrrFyyyWWWWWWWyyyFrrr.",
    ".rFFyyWWWWWWWWWyyFFr..",
    "..rFyyWWWWWWWWWWyyFr..",
    "...rFyyWWWWWWWWyyFr...",
    "..rFFyyyWWWWWWyyyFFr..",
    ".rrFFFyyyWWWyyyFFFrr..",
    "....rFFFyyyyyyFFFr....",
    "..srFr.rFFyyFFr.rFrs..",
    ".sSrr.ssrFFFFrss.rrSs.",
    "sSSs..sSSrrrrSSs..sSSs",
    ".ss....ssSSSSss....ss.",
], dy=0))
BM['hurt'] = hurt(bomb(body=BM_SHUT, fuse='off'), {'1': '2', '2': '3', '3': '4', 'B': 'b'})
BM['die'] = F(at([
    "....ss..sSs.....",
    "...sSSssSSSs.s..",
    "....sssSSss.sSs.",
    "..oooooooooooo..",
    ".o2222222222211o",
    "o12221111111111o",
    ".oooooooooooooo.",
]))
add('bomber', BM_PAL, BM, hp=2, speed=1.0, name='폭탄 슬라임', behavior='explode',
    blastRadius=1.5, blastDmg=3, fuseSec=1.2,
    desc='문 앞까지 와서 펑. 퇴사 통보도 이렇게 요란하진 않다.')


# ═══════════════════════════ 분열 젤리 jelly ═══════════════════════════
# 말랑한 네모 젤리(위 면이 밝게 보이는 3/4 시점). 슬라임(둥근 돔)과 실루엣이 갈린다
JE_PAL = {'o': O, 'e': O, 'w': '#ffffff', '1': '#a3324a', '2': '#e0556a', '3': '#ff8a96', '4': '#ffc2c4',
          'p': '#ff5a74', 'm': '#6a1a2a'}
JE_LIGHT = {'1': '2', '2': '3', '3': '4'}
JE_BODY = [
    "..oooooooooo..",
    ".o4w44444443o.",
    "o444444444433o",
    "o333333333322o",
    "ow3e33e333322o",
    "o33e33e333322o",
    "op3mm3p333322o",
    "o333333333322o",
    "o233333333221o",
    "o222222222211o",
    ".oooooooooooo.",
]
JE_SHUT = JE_BODY[:4] + ["ow33333333322o", "o3ee3ee333322o"] + JE_BODY[6:]
JE_OPEN = JE_BODY[:6] + ["op3mm3p333322o", "o33mm33333322o"] + JE_BODY[8:]
JE_SQ = [JE_BODY[0][:1] + "." + JE_BODY[0][1:]] if False else None
JE_WIDE = [
    "...oooooooooo...",
    "..o4w44444443o..",
    ".o444444444433o.",
    ".o3e33e3333322o.",
    ".o3e33e3333322o.",
    "op33mm3p3333322o",
    "o23333333333221o",
    "o22222222222211o",
    ".oooooooooooooo.",
]
JE_TALL = JE_BODY[:3] + [JE_BODY[3]] + JE_BODY[3:]

JE = {}
JE['idle1'] = F(at(JE_BODY))
JE['idle2'] = F(at(JE_WIDE))
JE['walk1'] = F(at(JE_TALL, dy=-2))
JE['walk2'] = F(at(JE_WIDE))
JE['attack'] = F(at(JE_OPEN, dx=-2))
JE['hurt'] = hurt(F(at(JE_SHUT)), JE_LIGHT)
JE['die'] = F(at([
    "....oooooooo....",
    "..oo4w4444443o..",
    ".o3ee33ee333322o",
    "o233333333332211o",
    ".oooooooooooooo.",
]))
add('jelly', JE_PAL, JE, hp=4, speed=0.8, name='분열 젤리', behavior='split',
    splitInto='jelly_small', splitCount=2,
    desc='때리면 둘이 된다. 회의를 쪼개면 회의가 늘어나는 원리와 같다.')

JS_BODY = [
    ".ooooooo.",
    "o4w44443o",
    "o3e3e332o",
    "op3m3p32o",
    "o2333321o",
    "o2222211o",
    ".ooooooo.",
]
JS_WIDE = [
    "..ooooooo..",
    ".o4w44443o.",
    "o33e3e3322o",
    "o2p3m3p321o",
    "o222222211o",
    ".ooooooooo.",
]
JS_TALL = JS_BODY[:2] + [JS_BODY[1]] + JS_BODY[2:]
JS = {}
JS['idle1'] = F(at(JS_BODY))
JS['idle2'] = F(at(JS_WIDE))
JS['walk1'] = F(at(JS_TALL, dy=-2))
JS['walk2'] = F(at(JS_WIDE))
JS['attack'] = F(at(JS_BODY[:3] + ["op3mm332o", "o23mm321o"] + JS_BODY[5:], dx=-2))
JS['hurt'] = hurt(F(at(JS_BODY[:2] + ["o3ee3e32o".replace('3e32', 'ee32')] + JS_BODY[3:])), JE_LIGHT)
JS['die'] = F(at([
    "..oooooo...",
    ".o4ee4e3o..",
    "o23333322o.",
    ".ooooooooo.",
]))
add('jelly_small', JE_PAL, JS, hp=1, speed=1.2, name='꼬마 젤리', behavior='split', spawn=False,
    desc='분열 젤리의 반쪽. 반쪽이라 그런지 두 배로 빠르다.')


# ═══════════════════════════ 꼬마 나무정령 treant ═══════════════════════════
TR_PAL = {'o': O, 'e': '#1e140e', '1': '#3e2a1c', '2': '#6b4a2e', '3': '#946a40', '4': '#bd925e',
          'r': '#e8c890', 'R': '#c9a46a', 'p': '#e89a7a',
          'a': '#245a2e', 'b': '#3f8a3a', 'c': '#6fc050', 'd': '#b4e87a', 'g': '#d8ffb0', 'W': '#ffffff'}
TR_LIGHT = {'1': '2', '2': '3', '3': '4', 'a': 'b', 'b': 'c', 'c': 'd', 'R': 'r'}
TR_CROWN = [
    "....ooo...ooo.....",
    "..oodcco.odcbo....",
    ".odcccbboocccbbo..",
    "odccbbbaocccbbbao.",
    "obbbbaao.obbbaao..",
    ".oaaaoo...oaaao...",
]
TR_CROWN2 = [
    ".....ooo...ooo....",
    "...oodcco.odcbo...",
    "..odcccbboocccbbo.",
    ".odccbbbaocccbbbao",
    ".obbbbaao.obbbaao.",
    "..oaaaoo...oaaao..",
]
TR_STUMP = [
    "...oooooooooo...",
    ".oorrrrrrrrrroo.",
    "o4orrRRRRRRrro2o",
    "o43oooooooooo32o",
    "o43333333333221o",
    "o43e333e3332221o",
    "o43e333e3332221o",
    "o4p3eee3p332221o",
    "o43323333322221o",
    "o33323332332221o",
    "o23322333322211o",
]
TR_STUMP_SHUT = TR_STUMP[:5] + ["o43333333332221o", "o4ee33ee3332221o"] + TR_STUMP[7:]
TR_FEET = {
    'idle': ["oo2221o22221o221oo", "o1ooo1oooooo1ooo1o", ".oo..oo....oo..oo."],
    'w1':   [".o2221o22221o221oo", "oo1oo1oooooo1ooo1o", "ooo.oo.....oo..oo."],
    'w2':   ["oo2221o22221o221o.", "o1ooo1oooooo1oo1oo", ".oo..oo.....oo.ooo"],
}
TR_ARM_L = ["oo..", "obo.", "o3oo", ".o3o", "..oo"]
TR_ARM_R = ["..oo", ".obo", "oo2o", "o2o.", "oo.."]
TR_ARM_LUP = [".oo.", "obbo", "o3o.", "o3o.", ".o3o"]
TR_ARM_RUP = [".oo.", "obbo", ".o2o", ".o2o", "o2o."]
TR_SPARK = ["..g..", ".gWg.", "..g.."]
TR_SPARK_S = [".g.", "gWg", ".g."]


def treant(stump=TR_STUMP, crown=TR_CROWN, feet='idle', dy=0, arms='down', extra=()):
    x, y = 10, 16 + dy
    al, ar = (TR_ARM_L, TR_ARM_R) if arms == 'down' else (TR_ARM_LUP, TR_ARM_RUP)
    ay = y + 3 if arms == 'down' else y - 1
    return F((stump, x + 1, y), (TR_FEET[feet], x, y + 11 - dy), (crown, x, y - 5),
             (al, x - 2, ay), (ar, x + 16, ay), *extra)


TR = {}
TR['idle1'] = treant()
TR['idle2'] = treant(crown=TR_CROWN2, dy=1)
TR['walk1'] = treant(feet='w1', dy=-1)
TR['walk2'] = treant(feet='w2', crown=TR_CROWN2)
TR['attack'] = F(*[(treant(arms='up', crown=TR_CROWN2), 0, 0)])
TR['heal'] = treant(arms='up', extra=[(TR_SPARK, 4, 8), (TR_SPARK_S, 27, 6), (TR_SPARK, 26, 15),
                                      (TR_SPARK_S, 6, 17), (TR_SPARK_S, 16, 4)])
TR['hurt'] = hurt(treant(stump=TR_STUMP_SHUT), TR_LIGHT)
TR['die'] = F(at([
    "......ooo..ooo......",
    "....oodcboodbbo.....",
    "...oooooooooooooo...",
    "..oorrrrrrrrrrrroo..",
    ".o4orrRRRRRRRrrro2o.",
    "o43ooooooooooooo32o.",
    "o4ee333ee333322221o.",
    "o4333eee3332222211oo",
    "oo2221o222221o2221oo",
    ".oooooooooooooooooo.",
]))
add('treant', TR_PAL, TR, hp=9, speed=0.5, name='꼬마 나무정령', behavior='healer',
    healAmt=1, healRadius=2, healCooldown=3,
    desc='느릿느릿 단단하다. 옆 몬스터에게 잎사귀 연고를 발라 준다.')


# ═══════════════════════════ 그림자 늑대 wolf ═══════════════════════════
WO_PAL = {'o': O, 'e': O, '1': '#1c2027', '2': '#2f3540', '3': '#48515f', '4': '#6c7787',
          'c': '#a9b3bf', 'C': '#7e8896', 'y': '#ffd84a', 'w': '#fffbea'}
WO_LIGHT = {'1': '2', '2': '3', '3': '4', 'C': 'c'}
WO_HEAD = [
    "...o..o...",
    "..o4oo3o..",
    "..o43o32o.",
    ".o44333332",
    ".o3yo33332",
    "oo3333332.",
    "e43333cc2.",
    "ooooocCC2.",
    "....occo..",
]
WO_HEAD_SHUT = WO_HEAD[:4] + [".o3oo33332"] + WO_HEAD[5:]
WO_HEAD_ATK = WO_HEAD[:6] + ["e4333ccC2.", "owwooocC2.", "oo..oco..."]
WO_HOWL = [
    ".eo.......",
    "o44o......",
    "oc43o.oo..",
    ".oc33o43o.",
    "..oc3y332o",
    "..oc333332",
    "...o333332",
    "...occ3332",
    "....occCC2",
]
WO_BODY = [
    "...ooooooooooo..",
    ".oo44333333332o.",
    "occ33333333332o.",
    "occC3333333221o.",
    ".oC2222222211o..",
    "..oooooooooooo..",
]
WO_TAIL = ["..ooo", ".o43o", "o432o", "o32o.", "o2o..", ".o..."]
WO_LEGS = {
    'idle': ["..o3oo3o...o3oo3o", "..o3oo3o...o3oo3o", "..oooooo...oooooo"],
    'w1':   [".o3o..o3o.o3o..o3o", "o3o....o3oo3o...o3o".replace('o3oo3o', 'o3o.o3o')[:18], "ooo....oooooo...ooo"[:18]],
    'w2':   ["...o3oo3o...o3oo3o", "...o3oo3o...o3oo3o", "...oooooo...oooooo"],
}
WO_LEGS['w1'] = [".o3o..o3o.o3o..o3o", "o3o....o3oo3o...o3o", "ooo....ooooo....ooo"]


def wolf(head=WO_HEAD, legs='idle', dy=0, hdx=0, hdy=0):
    bx, by = 12, 22 + dy
    return F((WO_TAIL, bx + 13, by - 3), (WO_BODY, bx, by), (WO_LEGS[legs], bx - 1, by + 5 - dy),
             (head, bx - 6 + hdx, by - 5 + hdy))


WO = {}
WO['idle1'] = wolf()
WO['idle2'] = wolf(dy=1)
WO['walk1'] = wolf(legs='w1', dy=-1)
WO['walk2'] = wolf(legs='w2')
WO['attack'] = wolf(head=WO_HEAD_ATK, legs='w1', hdx=-2, hdy=1)
WO['howl'] = wolf(head=WO_HOWL, hdy=-3, hdx=0)
WO['hurt'] = hurt(wolf(head=WO_HEAD_SHUT), WO_LIGHT)
WO['die'] = F(at([
    "....o..o.................",
    "...o4oo3o.........ooo....",
    "..o43o332oooooooooo43o...",
    ".o4433333333333333332o...",
    "oo3oo33ccC3333333221oo...",
    "e43333cc22222222211oo2o..",
    "oooooooooooooooooooo.oo..",
]))
add('wolf', WO_PAL, WO, hp=3, speed=1.7, name='그림자 늑대', behavior='pack',
    packSize=3, packSpread=1,
    desc='꼭 셋이 같이 다닌다. 점심 메뉴도 셋이 정한다.')


# ═══════════════════════════ 미리보기/출력 ═══════════════════════════
def render(key):
    s = SPECIES[key]
    keys = list(s['frames'])
    im = Image.new('RGBA', (FW * len(keys), FH), (0, 0, 0, 0))
    pal = {k: hx(v) for k, v in s['pal'].items()}
    for fi, k in enumerate(keys):
        for j, r in enumerate(s['frames'][k]):
            for i, ch in enumerate(r):
                if ch != '.':
                    im.putpixel((fi * FW + i, j), pal[ch])
    return im, keys


if __name__ == '__main__':
    only = os.environ.get('ONLY')
    prev = sys.argv[1] if len(sys.argv) > 1 else None
    meta_path = os.path.join(OUT, 'monsters.json')
    meta = json.load(open(meta_path, encoding='utf-8'))
    for key in SPECIES:
        if key in ('slime', 'bat', 'golem'):
            sys.exit('기존 3종은 덮어쓰지 않는다')
        im, keys = render(key)
        m = {'frames': keys}
        m.update(SPECIES[key]['meta'])
        meta['monsters'][key] = m
        if prev:
            os.makedirs(prev, exist_ok=True)
            im.save(os.path.join(prev, key + '.png'))
        else:
            im.save(os.path.join(OUT, key + '.png'))
    dst = os.path.join(prev, 'monsters.json') if prev else meta_path
    json.dump(meta, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('ok', {k: list(v['frames']) for k, v in SPECIES.items()})
