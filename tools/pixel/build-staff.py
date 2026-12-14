# 방마다 상주하는 담당자 9명 스프라이트 (손도트 문자 격자 원본)
# - 손님·집사와 같은 틀: 36×36 프레임, 발 [18,29], 같은 외곽선색·거울 규칙
#   (build-guests.py는 고치지 않고, 그 원본에서 마지막 main() 호출만 빼고 불러온다)
# - 한 줄에 한 사람: 서기·걷기(앞/뒤/옆) + 일하기 4장 + 반응 2장 + 특별 2장 + 엎드리기(습격)
# - 보라색 없음, 정수 픽셀만
# 사용: python build-staff.py OUT_DIR [--preview DIR]
import sys, os, json

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'build-guests.py'), encoding='utf-8').read()
src = src[:src.rstrip().rfind('\nmain()')]
NS = {'__name__': 'guests_lib'}
exec(compile(src, 'build-guests.py', 'exec'), NS)
globals().update({k: v for k, v in NS.items() if not k.startswith('__')})
from PIL import Image

# 새 색 글자(거울 쪽 그늘 규칙 포함)
NS['OUTER'].update({'R': 'r', 'N': 'n', 'V': 'v'})
EXTRA_PAL = {'R': '#3b2f2a', 'r': '#271e1a',          # 가죽 장갑
             'N': '#4cc35a', 'n': '#2f8a3c',          # 이태리타월 초록
             'h': '#6fc6e8', 'e': '#ffffff'}          # 물방울·반짝


def keeper(**kw):
    kw.setdefault('head', 'human'); kw.setdefault('dy', 0); kw.setdefault('over', {})
    kw.setdefault('behind', {}); kw.setdefault('items', []); kw.setdefault('back_items', None)
    kw.setdefault('hand', ('J', 'j', 'l')); kw.setdefault('grip', False); kw.setdefault('lhand', None)
    kw.setdefault('feet', (('Q', 'q'), ('T', 't')))
    return kw


def items_of(x, y, rows):
    return [(y + j, x, r) for j, r in enumerate(rows)]


def F(g, **kw):
    """앞모습(소품 포함이 기본)"""
    kw.setdefault('items', True)
    return compose(g, 'front', **kw)


SPARK = ['4', 'W', '3']

# ═════════ 1 대장장이: 붉은 두건 + 검은 수염 + 가죽 앞치마 + 가죽 장갑 + 망치 ═════════
SMITH = keeper(
  key='smith', hand=('R', 'R', 'r'), grip=True,
  pal={'J': '#e9b48a', 'j': '#d0946a', 'l': '#a86d4a', 'i': '#4a3a30', 'H': '#2e241e', 'K': '#1f1814', 'w': '#120d0a',
       'X': '#c8453a', 'x': '#8e2c27', 'O': '#9a6438', 'U': '#64401f', 'T': '#4a4440', 't': '#322d2a',
       'Q': '#3a2a20', 'q': '#22180f', 'd': '#3a3a42'},
  body={'front': ["..oJJJJoUO", ".oJJJJJoOO", ".ojjjjjoOO", "..oRRoOOOO", "..orroOOOO",
                  "...oooUUUY", ".....oOOOU", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["..oJJJJdUd", ".oJJJJJddU", ".ojjjjjodd", "..oRRodddd", "..orrodddd",
                 "...oooUUUU", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 7, ["..oXXXXXXX"]), ('a', 7, -1, ["oxo"]), ('a', 8, -2, ["oxo"]),
                  ('m', 11, [".ojoHJJJJJ", "..ooHHwHHH", "...oHHHHHH", "....oHKHHK", ".....ooooo"])],
        'fr': [('m', 7, ["..oXXXXXXX"], 1), ('a', 11, 3, ["oH"]), ('a', 12, 4, ["oHHHwwHHHHHo"]), ('a', 13, 5, ["oHHHHHHHHo"]),
               ('a', 14, 6, ["oHKHHKHo"]), ('a', 15, 7, ["oooooo"])],
        'back': [('m', 7, ["..oXXXXXXX"]), ('a', 8, 8, ["oxxo"]), ('a', 9, 7, ["ox..xo"])],
        'br': [('m', 7, ["..oXXXXXXX"], -1), ('a', 8, 6, ["oxxo"]), ('a', 9, 5, ["ox..xo"])]},
  items=hammer_down(3, 18))


def smith_work(g):
    fr = {}
    G = F(g, items=False, remove=('L',)); stamp_items(G, hammer_up(-1, 9)); hand(G, g, -1, 9)
    fr['work1'] = G
    G = F(g, items=False, remove=('L',)); hand(G, g, -4, 13)
    stamp_items(G, [(10, -9, "oooo"), (11, -9, "oMMoooo"), (12, -9, "oMmOOOo"), (13, -9, "oooo")])
    fr['work2'] = G
    for k in (0, 1):
        G = F(g, items=False, remove=('L',), bob=1)
        stamp_items(G, [(20, -6, "oooooo"), (21, -6, "oMMMmo"), (22, -6, "oMmmmo"), (23, -6, "oooooo"), (19, -2, "oOo"), (18, -1, "oOo")])
        hand(G, g, -1, 17 + 1)
        if k == 0:
            pix(G, [(-8, 19), (-5, 18), (-9, 22)], '4'); pix(G, [(-7, 18), (-2, 21)], 'W'); pix(G, [(-4, 17)], '3')
        else:
            pix(G, [(-10, 17), (-3, 15), (-11, 21)], '4'); pix(G, [(-9, 16)], 'W'); pix(G, [(-6, 15), (0, 16)], '3')
        fr['work%d' % (3 + k)] = G
    # 반응: 이마 땀 닦기 / 망치 번쩍
    G = F(g, remove=('R',)); hand(G, g, 13, 9, right=True); pix(G, [(17, 8)], 'h'); pix(G, [(18, 10)], 'h')
    fr['react1'] = G
    G = F(g, items=False, remove=('L',)); stamp_items(G, hammer_up(-2, 7)); hand(G, g, -2, 7)
    spr(G, 20, 4, STAR_Y, outline=True); fr['react2'] = shift(G, -1)
    return fr


# ═════════ 2 의사: 흰 가운 + 이마 반사경 + 청진기 + 청록 수술복 + 진료판 ═════════
def clipboard(hx, hy):
    x = hx - 4
    return [(hy - 1, x + 1, "okko"), (hy, x, "oOkkOo"), (hy + 1, x, "oO55Oo"), (hy + 2, x, "oO==Oo"),
            (hy + 3, x, "oO55Oo"), (hy + 4, x, "oO==Oo"), (hy + 5, x, "oOOOOo"), (hy + 6, x, "oooooo")]


MIRROR_F = [('a', 5, 5, [".oooo.", "oMWWmo", "oMWMmo", "ommmmo", ".oooo."])]
DOCTOR = keeper(
  key='doctor', grip=True,
  pal={'i': '#7a5a40', 'H': '#4f3626', 'K': '#38251a', 'w': '#24170f',
       '5': '#f6f8fa', '6': '#cfd7df', '=': '#93a0ad', 'G': '#4fb3a6', 'Z': '#2f7f76',
       'Q': '#3a3f4a', 'q': '#252930', 'X': '#d6453c', 'O': '#a0673a', 'U': '#6e4424'},
  body={'front': ["...o555okG", "..o5555okG", "..o666o5MG", "..oJjo5X5G", "..ojjo555G",
                  "...ooo5556", ".....o556G", ".....oGGGZ", ".....oQQo.", ".....oooo."],
        'back': ["...o555555", "..o5555555", "..o666o555", "..oJjo5555", "..ojjo5555",
                 "...ooo5555", ".....o5556", ".....oGGGZ", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 7, ["..okkkkkkk"])] + MIRROR_F,
        'fr': [('m', 7, ["..okkkkkkk"], 1)] + [('a', 5, 6, [".oooo.", "oMWWmo", "oMWMmo", "ommmmo", ".oooo."])],
        'back': [('m', 7, ["..okkkkkkk"])], 'br': [('m', 7, ["..okkkkkkk"], -1)]},
  items=clipboard(3, 18), feet=(('Q', 'q'), ('G', 'Z')))


def doctor_work(g):
    fr = {}
    CLIP = ["kk.", "O55O", "O==O", "O55O", "OOOO"]
    for k in (0, 1):
        G = F(g, items=False, remove=('L', 'R'))
        spr(G, 6, 16, [".kk.", "O55O", "O==O", "O5=O", "OOOO"], outline=True)
        hand(G, g, 4, 19)
        px = 11 if k == 0 else 9
        spr(G, px + 1, 14, ["X", "X", "k"], outline=True)
        hand(G, g, px, 17, right=True)
        fr['work%d' % (1 + k)] = G
    G = F(g, remove=('R',)); hand(G, g, 13, 9, right=True); fr['work3'] = G
    G = F(g, bob=1); fr['work4'] = G
    # 반응: 몸을 숙여 청진기 대기 / 괜찮다는 손짓 + 초록 십자
    g['dy'] = 2
    G = F(g, remove=('R',), blink=False); g['dy'] = 0
    stamp_items(G, [(19, 16, "ooo"), (20, 16, "kko"), (21, 17, "o")]); spr(G, 19, 20, ["MM", "Mm"], outline=True)
    hand(G, g, 15, 18, right=True)
    fr['react1'] = G
    G = F(g, remove=('R',)); hand(G, g, 17, 11, right=True)
    spr(G, 20, 5, [".N.", "NeN", ".N."], outline=True)
    fr['react2'] = G
    return fr


# ═════════ 3 정원사: 넓은 밀짚모자 + 붉은 셔츠 + 초록 멜빵바지 + 물뿌리개 ═════════
STRAW = ["......oooo", "....ooEEEE", "...oEEFFFF", "...oFFFFFF", "..obbbbbbb", "ooEEEEEEEE", "offfffffff", ".ooooooooo"]
CAN_L = ["...ooooo..", "..o.....o.", "oo.oooooooo", "ohooGGGGGZo", ".ooGGGGGGZo", "..oGGWGGGZo", "..oZZZZZZZo", "..ooooooooo"]
GARDENER = keeper(
  key='gardener', dy=0,
  pal={'J': '#f3c79e', 'j': '#dca277', 'l': '#b37650', 'i': '#d8d2c8', 'H': '#b8b0a4', 'K': '#8f877c', 'w': '#5e574e',
       'E': '#fff1b0', 'F': '#ecc865', 'f': '#b8913a', 'g': '#7a5c22',
       'X': '#d0573f', 'x': '#963a2a', 'A': '#8fd07a', 'B': '#4e9a42', 'b': '#357030', 'D': '#22501f',
       'G': '#3f9fb8', 'Z': '#276f84', 'Q': '#6b4330', 'q': '#4a2c22'},
  body={'front': ["...oXXXoBX", "..oXXXXoBB", "..oxxxoBBB", "..oJjoBBBB", "..ojjoBYBB",
                  "...oooBBBB", ".....oBBBb", ".....oBBBb", ".....oQQo.", ".....oooo."],
        'back': ["...oXXXXBX", "..oXXXXXBX", "..oxxxoBBB", "..oJjoBBBB", "..ojjoBBBB",
                 "...oooBBBB", ".....oBBBb", ".....oBBBb", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 1, STRAW), ('m', 12, ["......oHHH"])],
        'fr': [('m', 1, STRAW, 1), ('a', 12, 8, ["oHHHHo"])],
        'back': [('m', 1, STRAW)], 'br': [('m', 1, STRAW, -1)]},
  items=items_of(-7, 17, CAN_L), feet=(('Q', 'q'), ('B', 'b')), grip=True)


def gardener_work(g):
    fr = {}
    CAN_R = ["..ooooo...", ".o.....o..", "ooooooooo.oo", "oGGGGGGGoooho", "oGGWGGGGGoo.", "oGGGGGGGZo..", "oZZZZZZZZo..", "oooooooooo.."]
    CAN_T = ["...ooooo...", "..o.....o..", ".ooooooooo..", "oGGGGGGGGoo.", "oGGWGGGGGGoo", "oGGGGGGGGZooo", "oZZZZZZZZZoho", "oooooooooo.o."]
    G = F(g, items=False, remove=('R',)); spr(G, 13, 14, CAN_R); hand(G, g, 15, 14, right=True); fr['work1'] = G
    drops = [[(24, 21), (23, 23), (25, 24)], [(24, 22), (23, 24), (25, 20), (24, 25)]]
    for k in (0, 1):
        G = F(g, items=False, remove=('R',), bob=k)
        spr(G, 13, 15, CAN_T); hand(G, g, 15, 14 + k, right=True)
        pix(G, drops[k], 'h'); pix(G, [(drops[k][0][0], drops[k][0][1] - 1)], 'e')
        fr['work%d' % (2 + k)] = G
    G = F(g, items=False, bob=1); fr['work4'] = G
    # 반응: 모자챙 잡고 인사 / 새싹 자랑
    G = F(g, remove=('R',)); hand(G, g, 16, 7, right=True); fr['react1'] = G
    G = F(g, remove=('R',)); hand(G, g, 15, 14, right=True)
    spr(G, 15, 9, [".A.A", "AAAA", ".bb.", "OOOO", "UUUU"], outline=True); spr(G, 21, 4, STAR_Y, outline=True)
    fr['react2'] = G
    return fr


# ═════════ 4 광부: 노란 안전모 + 이마 등불 + 남색 작업복 + 붉은 손수건 + 곡괭이 ═════════
def pick_up(hx, hy):
    head = ["..ooooooo..", ".oMMMMMMMo.", "oMmooOoomMo", "omo.oOo.omo", "oo..oOo..oo"]
    s = [(hy - 9 + i, hx - 4, r) for i, r in enumerate(head)]
    s += [(y, hx - 1, "oOo") for y in range(hy - 4, hy)]
    return s


HELMET = ["......oooo", "....ooEFFF", "...oEFFFFF", "..oEFFFFFF", ".offffffff", ".ooooooooo"]
LAMP = [('a', 2, 8, ["oooo", "o44o", "oWWo", "oooo"])]
MINER = keeper(
  key='miner', grip=True,
  pal={'J': '#e9b98f', 'j': '#d29a6f', 'l': '#a8714d', 'i': '#5a4030', 'H': '#3c2a1e', 'K': '#2a1d14', 'w': '#1a120c',
       'E': '#fff1a8', 'F': '#f2c838', 'f': '#c3901e', 'g': '#7d5a16',
       'A': '#6f93c8', 'B': '#3c5a8a', 'b': '#2a4066', 'D': '#1c2b47',
       'X': '#d6453c', 'x': '#9c2b2f', 'O': '#8a6040', 'U': '#5c3e26', 'Q': '#2e2620', 'q': '#1a1410'},
  body={'front': ["...oBBBoXX", "..oABBBoBx", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                  "...oooUUUY", ".....oOOOU", ".....oOOOU", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oJjoBBBB", "..ojjobBBB",
                 "...oooUUUU", ".....oOOOU", ".....oOOOU", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 2, HELMET)] + LAMP + [('a', 11, 5, ["l"]), ('m', 12, ["......oKKK"])],
        'fr': [('m', 2, HELMET, 1), ('a', 2, 9, ["oooo", "o44o", "oWWo", "oooo"]), ('a', 12, 8, ["oKKKKo"])],
        'back': [('m', 2, HELMET)], 'br': [('m', 2, HELMET, -1)]},
  items=[(y, 2, "oOo") for y in range(9, 18)] + items_of(-2, 5, ["..ooooooo..", ".oMMMMMMMo.", "oMmooOoomMo", "omo.oOo.omo", "oo..ooo..oo"]))


def miner_work(g):
    fr = {}
    G = F(g, items=False, remove=('L',)); stamp_items(G, pick_up(-1, 8)); hand(G, g, -1, 8); fr['work1'] = G
    G = F(g, items=False, remove=('L',)); hand(G, g, -3, 13)
    stamp_items(G, [(9, -11, "oo"), (10, -11, "oMo"), (11, -10, "oMooooooo"), (12, -10, "oMOOOOOOo"), (13, -11, "oMooooooo"), (14, -11, "oMo"), (15, -11, "oo")])
    fr['work2'] = G
    for k in (0, 1):
        G = F(g, items=False, remove=('L',), bob=1)
        stamp_items(G, [(15, -1, "oOo"), (16, -2, "oOo"), (17, -3, "oOo"), (18, -4, "oOo"),
                        (19, -8, "oo...oOo"), (20, -8, "oMoooOMo"), (21, -7, "oMMMMmo"), (22, -6, "ooooMo"), (23, -3, "oo")])
        hand(G, g, 0, 14)
        if k == 0:
            pix(G, [(-9, 21), (-7, 18), (-10, 23)], 'C'); pix(G, [(-8, 20)], 'c'); pix(G, [(-6, 17)], '4')
        else:
            pix(G, [(-11, 19), (-9, 16), (-12, 22)], 'C'); pix(G, [(-10, 18), (-5, 15)], 'c')
        fr['work%d' % (3 + k)] = G
    # 반응: 땀 닦기 / 반짝이는 광석 번쩍
    G = F(g, remove=('R',)); hand(G, g, 13, 10, right=True); pix(G, [(17, 9), (18, 11)], 'h'); fr['react1'] = G
    G = F(g, remove=('R',)); hand(G, g, 16, 10, right=True)
    spr(G, 16, 6, [".L.", "LPL", "LLL"], outline=True); spr(G, 20, 1, STAR_L); fr['react2'] = shift(G, -1)
    return fr


# ═════════ 5 요리사: 높은 토크 모자 + 흰 조리복 + 빨간 스카프 + 콧수염 + 국자·솥 ═════════
TOQUE = [".....ooooo", "...oo55555", "..o5555556", "..o5555555", "..o5655555", "...o555555", "...o666666", "...o555555", "...o666666", "..oooooooo"]
POT = ["MMMMMMMMMMMM", "mF3FFF3FF3Fm", "kkkkkkkkkkkk", "kMkkkkkkkkdk", "kkkkkkkkkkdk", ".dddddddddd."]


def pot(G, steam=0):
    spr(G, 4, 20, POT, outline=True)
    pix(G, [(2, 22), (17, 22)], 'k'); pix(G, [(2, 21), (17, 21), (2, 23), (17, 23)], 'o')
    if steam == 1: pix(G, [(6, 17), (7, 16), (12, 15)], 'P')
    elif steam == 2: pix(G, [(7, 15), (6, 14), (11, 16), (12, 17)], 'P')


COOK = keeper(
  key='cook',
  pal={'i': '#4a3022', 'H': '#33201a', 'K': '#241612', 'w': '#160c09',
       '5': '#f8f8f4', '6': '#d6d4cc', '=': '#a8a49a', 'X': '#d6453c', 'x': '#9c2b2f',
       'C': '#d8dce2', 'c': '#3a3e48', 'Q': '#2a2a30', 'q': '#17171c', 'k': '#4a4f5c', 'd': '#2e323c',
       'F': '#f0a63a', '3': '#d8732a', 'P': '#eef6ff'},
  body={'front': ["...o555o5X", "..o5555oXX", "..o666o5c5", "..oJjo5555", "..ojjo5c55",
                  "...ooo6666", ".....o5556", ".....oCcCc", ".....oQQo.", ".....oooo."],
        'back': ["...o555555", "..o5555555", "..o666o555", "..oJjo5555", "..ojjo5555",
                 "...oooX666", ".....o5556", ".....oCcCc", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', -5, TOQUE), ('m', 12, ["......oHHH"]), ('a', 11, 5, ["oHo"]), ('a', 11, 12, ["oHo"])],
        'fr': [('m', -5, TOQUE, 1), ('a', 12, 8, ["oHHHHHHo"]), ('a', 11, 15, ["oHo"])],
        'back': [('m', -5, TOQUE)], 'br': [('m', -5, TOQUE, -1)]},
  feet=(('Q', 'q'), ('C', 'c')), post_deco=lambda G: pot(G))


def cook_work(g):
    fr = {}
    spots = [(12, 16), (10, 17), (7, 16), (9, 15)]
    for k, (hx, hy) in enumerate(spots):
        G = F(g, remove=('R',))
        pot(G, steam=1 + (k % 2))
        lx = hx - 1
        stamp_items(G, [(hy + 2, lx, "oMo"), (hy + 3, lx, "oMo")])
        hand(G, g, hx, hy, right=True)
        fr['work%d' % (1 + k)] = G
    # 반응: 손 흔들기 2장
    for k in (0, 1):
        G = F(g, remove=('R',)); pot(G, steam=1)
        hand(G, g, 17 + k, 9 - k, right=True)
        pix(G, [(20 + k, 7), (21 + k, 9)] if k else [(20, 11), (21, 9)], 'W')
        fr['react%d' % (1 + k)] = G
    # 특별: 국자 맛보기 + 엄지
    G = F(g, remove=('R',)); pot(G, steam=2)
    spr(G, 9, 12, ["MMm", ".M."], outline=True); stamp_items(G, [(14, 11, "oMo")]); hand(G, g, 12, 14, right=True)
    fr['extra1'] = G
    G = F(g, remove=('R',), blink=True); pot(G, steam=1); hand(G, g, 16, 12, right=True)
    spr(G, 16, 9, ["Y"], outline=True); spr(G, 20, 4, STAR_Y, outline=True)
    fr['extra2'] = G
    return fr


# ═════════ 6 트레이너: 빨간 운동복(흰 줄) + 흰 머리띠 + 호루라기 ═════════
TRAINER = keeper(
  key='trainer',
  pal={'J': '#e3a57a', 'j': '#c9875e', 'l': '#9e6342', 'i': '#2a2226', 'H': '#18141a', 'K': '#0f0c10', 'w': '#08060a',
       'X': '#d6453c', 'x': '#9c2b2f', '5': '#f6f6f2', '6': '#cfcdc4', 'Y': '#f6c650', 'y': '#b07a24',
       'Q': '#f0f0ec', 'q': '#a8a8a2'},
  body={'front': ["...o5XXokX", "..o5XXXoXk", "..o5xxoXXY", "..oJjoXXX5", "..ojjoxXX5",
                  "...oooXXX5", ".....o5XXx", ".....o5XXx", ".....oQQo.", ".....oooo."],
        'back': ["...o5XXXXX", "..o5XXXXXX", "..o5xxoXXX", "..oJjoXXXX", "..ojjoxXXX",
                 "...oooXXXX", ".....o5XXx", ".....o5XXx", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 6, ["..o5555555"]), ('a', 3, 6, [".o..o..o"]), ('a', 4, 5, ["oHooHooHo"])],
        'fr': [('m', 6, ["..o5555555"], 1)],
        'back': [('m', 6, ["..o5555555"]), ('a', 7, 9, ["o55o"]), ('a', 8, 9, ["o5o"])],
        'br': [('m', 6, ["..o5555555"], -1)]},
  feet=(('Q', 'q'), ('X', 'x')))


def trainer_work(g):
    fr = {}
    G = F(g, remove=('R',)); hand(G, g, 12, 12, right=True); pix(G, [(10, 12), (11, 12)], 'Y'); fr['work1'] = G
    G = F(g, remove=('R',)); hand(G, g, 12, 12, right=True); pix(G, [(10, 12), (11, 12)], 'Y')
    pix(G, [(16, 9), (17, 8), (18, 7)], 'W'); pix(G, [(17, 11), (19, 11), (21, 11)], 'W'); pix(G, [(16, 13), (17, 14), (18, 15)], 'W')
    fr['work2'] = G
    G = F(g, remove=('L', 'R')); hand(G, g, 0, 9); hand(G, g, 18, 9, right=True); fr['work3'] = shift(G, -2)
    G = F(g, bob=1); fr['work4'] = G
    # 반응: 박수 / 주먹 불끈
    G = F(g, remove=('L', 'R')); hand(G, g, 8, 15); hand(G, g, 10, 15, right=True); pix(G, [(6, 12), (13, 12), (9, 11)], 'W'); fr['react1'] = G
    G = F(g, remove=('R',)); hand(G, g, 17, 8, right=True); spr(G, 20, 3, STAR_Y, outline=True); fr['react2'] = shift(G, -1)
    return fr


# ═════════ 7 때밀이: 민머리 + 흰 민소매 + 검정 반바지 + 맨다리 + 오른손 초록 이태리타월 + 어깨 수건 ═════════
def mitt(G, x, y):
    spr(G, x, y, ["NN", "Nn", "nN"], outline=True)


SCRUBBER = keeper(
  key='scrubber',
  pal={'J': '#f2c4a0', 'j': '#dca47e', 'l': '#b37a58', 'i': '#e8bc98', 'H': '#d4a684', 'K': '#a8805f', 'w': '#7d5a40',
       '5': '#f6f6f2', '6': '#cfcdc4', 'C': '#30333b', 'c': '#1f2127', 'G': '#3f7fd0', 'Z': '#2a5a9a',
       'X': '#d6453c'},
  body={'front': ["...oJJJo55", "..oJJJJo55", "..ojjjo555", "..oJjo5555", "..ojjo5555",
                  "...ooo5555", ".....oCCCc", ".....oJJJj", ".....oGGo.", ".....oooo."],
        'back': ["...oJJJo55", "..oJJJJ555", "..ojjjo555", "..oJjo5555", "..ojjo5555",
                 "...ooo5555", ".....oCCCc", ".....oJJJj", ".....oGGo.", ".....oooo."]},
  over={'front': [('m', 12, ["......oKKK"]), ('a', 13, 1, ["o5o", "o5X", "o5X", "o5o", "ooo"])],
        'fr': [('a', 12, 8, ["oKKKKo"]), ('a', 13, 2, ["o5o", "o5X", "o5X", "o5o", "ooo"])],
        'back': [('a', 13, 15, ["o5o", "X5o", "X5o", "o5o", "ooo"])], 'br': []},
  feet=(('G', 'Z'), ('J', 'j')),
  post_any=lambda G, flip: mitt(G, 15 if not flip else 3, 18))


def scrubber_work(g):
    fr = {}
    spots = [(12, 15), (15, 14), (16, 16), (13, 17)]
    bub = [[(10, 13), (18, 12)], [(11, 12), (19, 14), (14, 11)], [(18, 15), (12, 12)], [(10, 15), (17, 13), (15, 12)]]
    for k, (hx, hy) in enumerate(spots):
        G = F(g, remove=('R',), bob=k % 2)
        mitt(G, hx, hy)
        pix(G, bub[k], 'P')
        fr['work%d' % (1 + k)] = G
    # 반응: 알통 자랑 / 수건으로 땀 닦기
    G = F(g, remove=('R', 'L')); spr(G, 15, 11, ["JJ.", "JJJ", ".jJ"], outline=True); mitt(G, 17, 8)
    spr(G, -2, 11, ["JJ.", "JJJ", "Jj."], outline=True); hand(G, g, -2, 8)
    pix(G, [(20, 6), (-4, 6)], 'W')
    fr['react1'] = G
    G = F(g, remove=('L',), blink=True); hand(G, g, 5, 10); spr(G, 6, 10, ["55X"], outline=False); pix(G, [(17, 9)], 'h')
    fr['react2'] = G
    return fr


# ═════════ 8 잼민이: 작은 키 + 거꾸로 쓴 초록 모자 + 파랑·흰 줄무늬 티 + 막대사탕 ═════════
CAP_F = [".....ooooo", "....oBBBBB", "...oABBBBB", "..oABBBBBB", "..obbbbbbb", "..oooooooo"]
CAP_BRIM_B = [('a', 8, 5, ["oooooooooo"]), ('a', 9, 4, ["obbbbbbbbbbo"]), ('a', 10, 5, ["oooooooooo"])]
KID = keeper(
  key='kid', dy=2,
  pal={'J': '#f6cfa4', 'j': '#e2a97a', 'l': '#b97c55', 'i': '#4a3426', 'H': '#33231a', 'K': '#241812', 'w': '#160e0a',
       'A': '#8fe07a', 'B': '#3fae4a', 'b': '#2a7a34', 'D': '#1c5224',
       '5': '#f8f8f4', '6': '#cfcdc4', 'T': '#3f72d6', 't': '#2a4c9e', 'C': '#3c4a6a', 'c': '#283248',
       'X': '#e0523f', 'x': '#a3322a', 'Q': '#e0523f', 'q': '#a3322a', 'n': '#9c3b3b'},
  body={'front': ["...o555o55", "..oTTTToTT", "..o555o555", "..oJjoTTTT", "..ojjo5555",
                  "...oooTTTT", ".....oCCCc", ".....oJJJj", ".....oQQo.", ".....oooo."],
        'back': ["...o555555", "..oTTTTTTT", "..o555o555", "..oJjoTTTT", "..ojjo5555",
                 "...oooTTTT", ".....oCCCc", ".....oJJJj", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 2, CAP_F), ('a', 7, 9, ["5o"]), ('a', 12, 4, ["p"]), ('a', 12, 15, ["p"]), ('a', 12, 9, ["nn"])],
        'fr': [('m', 2, CAP_F, 1), ('a', 6, -1, ["ooo", "bbo", "ooo"]), ('a', 12, 9, ["nn"])],
        'back': [('m', 2, CAP_F)] + CAP_BRIM_B, 'br': [('m', 2, CAP_F, -1)] + [('a', 8, 3, ["oooooooooo"]), ('a', 9, 2, ["obbbbbbbbbbo"]), ('a', 10, 3, ["oooooooooo"])]},
  items=items_of(1, 12, [".oooo.", "oX55Xo", "o5XX5o", "oX55Xo", ".oo5o.", "..o5o."]), grip=True,
  feet=(('Q', 'q'), ('J', 'j')), short=2)


def kid_work(g):
    fr = {}
    # 오락기 앞(뒷모습): 팔꿈치를 들고 버튼 연타, 머리 까딱
    for k in range(4):
        G = compose(g, 'back', items=False, remove=('L', 'R'), bob=k % 2)
        a, b = (15, 17) if k % 2 == 0 else (17, 15)
        hand(G, g, 1, a, top=True); hand(G, g, 17, b, right=True, top=True)
        if k >= 2:
            pix(G, [(3 if k == 2 else 16, 9), (4 if k == 2 else 15, 8)], 'Y')
        fr['work%d' % (1 + k)] = G
    # 반응: 지면 삐짐(팔짱·고개 숙임) 2장
    for k in (0, 1):
        g['dy'] = 3
        G = F(g, items=False, blink=True, remove=('L', 'R'), bob=k); g['dy'] = 2
        hand(G, g, 6, 18 + k); hand(G, g, 12, 18 + k, right=True)
        pix(G, [(9, 15), (10, 15)], 'n')
        if k: pix(G, [(17, 8), (18, 7), (16, 7)], 'k')
        fr['react%d' % (1 + k)] = G
    # 특별: 이기면 만세 점프 2장
    G = F(g, items=False, remove=('L', 'R')); hand(G, g, 0, 10); hand(G, g, 18, 10, right=True)
    spr(G, 21, 4, STAR_Y, outline=True); spr(G, -5, 6, STAR_Y, outline=True); fr['extra1'] = shift(G, -4)
    G = F(g, items=False, remove=('L', 'R')); hand(G, g, 1, 11); hand(G, g, 17, 11, right=True); fr['extra2'] = shift(G, -1)
    return fr


# ═════════ 9 심판: 검정·흰 세로 줄무늬 셔츠 + 검정 모자 + 회색 콧수염 + 카드 ═════════
REF_CAP = [".....ooooo", "....oDDDDD", "...oDDDDDD", "..oDDDDDDD", "..okkkkkkk", ".ooooooooo"]
REFEREE = keeper(
  key='referee',
  pal={'i': '#b8bec6', 'H': '#9aa0a8', 'K': '#6f757e', 'w': '#4c5058',
       '5': '#f4f4f0', '6': '#cfcfc8', 'D': '#24262c', 'k': '#3a3d45', 'T': '#26282e', 't': '#17181c',
       'M': '#d3dbe6', 'm': '#8f9aab', 'Q': '#1c1c20', 'q': '#0f0f12', 'Y': '#f6c650', 'y': '#b07a24', 'X': '#d6453c', 'x': '#9c2b2f'},
  body={'front': ["...o5D5o5D", "..oD5D5o5D", "..oD5DoD5D", "..oJjo5D5D", "..ojjo5D5D",
                  "...ooottTM", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...o5D5D5D", "..oD5D5D5D", "..oD5DoD5D", "..oJjo5D5D", "..ojjo5D5D",
                 "...oooTTTT", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."]},
  over={'front': [('m', 2, REF_CAP), ('m', 12, [".....oHHHH"]), ('a', 13, 5, ["oH"]), ('a', 13, 13, ["Ho"])],
        'fr': [('m', 2, REF_CAP, 1), ('a', 7, 17, ["oo", "ko", "oo"]), ('a', 12, 7, ["oHHHHHHHo"])],
        'back': [('m', 2, REF_CAP)], 'br': [('m', 2, REF_CAP, -1)]})


def referee_work(g):
    fr = {}
    for k in (0, 1):
        G = F(g, remove=('L', 'R'), blink=bool(k))
        spr(G, 4, 17, ["D5D5D5D5D5D"], outline=True)
        hand(G, g, 13, 17, right=True); hand(G, g, 5, 17)
        fr['work%d' % (1 + k)] = G
    G = F(g, remove=('R',)); spr(G, 15, 15, ["5D5D"], outline=True); hand(G, g, 19, 15, right=True); fr['work3'] = G
    G = F(g, remove=('L',)); spr(G, 1, 15, ["D5D5"], outline=True); hand(G, g, -1, 15); fr['work4'] = G
    # 반응: 팔 번쩍(시작) / 노란 카드
    G = F(g, remove=('R',)); spr(G, 15, 9, ["5", "D", "5", "D", "5"], outline=True); hand(G, g, 15, 6, right=True)
    pix(G, [(19, 4), (20, 3)], 'W'); pix(G, [(19, 7), (21, 7)], 'W'); fr['react1'] = shift(G, -1)
    G = F(g, remove=('R',)); spr(G, 15, 9, ["5", "D", "5", "D"], outline=True); hand(G, g, 15, 7, right=True)
    spr(G, 15, 2, ["YY", "YY", "Yy"], outline=True); fr['react2'] = G
    return fr


ROSTER = [
 ('training', SMITH, smith_work, 'L', dict(name='쇠돌', label='대장장이',
   desc='대장간 화덕 옆을 지키는 대장장이. 하루 종일 모루를 두드리고, 불꽃이 튈 때마다 흐뭇해한다.',
   idle=['쇠는 뜨거울 때 쳐야지', '오늘 불 좋다', '땅! 땅! 땅!', '날 하나 세워 볼까'],
   react=['검 날 좀 세워 줄까?', '그 자세 좋네!', '팔 힘 좀 쓰는구먼'],
   click=['뭐 고칠 거 있어?', '망치 조심해!', '불꽃 구경 왔나'],
   night=['화덕 불은 안 꺼', '밤에도 쇠는 식지 않지'], wave=['불 지키고 있겠다!', '망치 들고 버틴다'])),
 ('nap', DOCTOR, doctor_work, 'L', dict(name='한 선생', label='의사',
   desc='양호실 의사. 진료판에 뭔가를 계속 적다가, 누워 있는 길드원이 있으면 가서 살펴본다.',
   idle=['다들 무리하지 마세요', '손 씻기 잊지 마세요', '물 많이 드세요', '오늘은 조용하네요'],
   react=['어디 봅시다…', '열은 없네요', '푹 자면 낫습니다', '움직이지 마세요'],
   click=['어디 아파요?', '진료는 줄 서서요', '혀 내밀어 보세요'],
   night=['야간 진료 중입니다', '졸리면 주무세요'], wave=['다치면 바로 오세요!', '붕대 준비!'])),
 ('garden', GARDENER, gardener_work, 'R', dict(name='초록 할배', label='정원사',
   desc='정원 화단을 돌보는 정원사. 밀짚모자를 눌러쓰고 물뿌리개로 꽃밭에 물을 준다.',
   idle=['물 듬뿍 먹어라', '오늘 잎 색 좋다', '잡초 녀석…', '곧 꽃 피겠네'],
   react=['꽃 밟지 마시게', '바람 좋지?', '새싹 났다네'],
   click=['허허, 물 줄 시간이야', '흙 냄새 좋지?', '모자 멋있지?'],
   night=['꽃도 잠자는 시간', '달빛에 물 주기'], wave=['꽃밭은 내가 지킨다', '아이고 내 꽃!'])),
 ('mine', MINER, miner_work, 'L', dict(name='곡괭이 박', label='광부',
   desc='광산 광부. 이마 등불을 켜고 곡괭이질을 하다가, 가끔 반짝이는 광석을 캐면 번쩍 들어 보인다.',
   idle=['캐도 캐도 끝이 없네', '어이쿠 허리야', '여기 맥이 좋아', '흙먼지 한가득'],
   react=['광석 나왔다!', '같이 캐자고!', '반짝이는 거 봤어?'],
   click=['헬멧 쓰고 들어와', '광맥 찾는 중이야', '등불 끄지 마'],
   night=['광산엔 낮밤이 없지', '등불 하나면 충분해'], wave=['갱도 지킨다!', '곡괭이는 못 놓지'])),
 ('cafeteria', COOK, cook_work, 'R', dict(name='셰프 마요', label='요리사',
   desc='식당 요리사. 솥을 저으며 간을 보고, 길드원이 밥을 먹으러 오면 손을 흔든다.',
   idle=['간이 딱 좋아', '불 조절이 생명', '오늘의 수프 완성!', '음~ 이 향기'],
   react=['맛있게 드세요!', '더 드려요?', '남기면 안 돼요~'],
   click=['배고파요?', '주방엔 들어오지 마요', '한 숟갈 맛볼래요?'],
   night=['야식 준비 중', '밤엔 국물이지'], wave=['솥은 내가 지킨다!', '국자로 막는다!'])),
 ('gym', TRAINER, trainer_work, 'R', dict(name='코치 강', label='트레이너',
   desc='체력단련실 트레이너. 호루라기를 불고 팔벌려뛰기를 하며, 운동하는 길드원에게 박수를 쳐 준다.',
   idle=['하나 둘! 하나 둘!', '쉬는 것도 훈련이다', '물 마셔!', '자세 똑바로!'],
   react=['하나 더!', '좋아 그거야!', '포기하지 마!'],
   click=['스쿼트 백 개!', '근육은 배신 안 해', '오늘 운동 했어?'],
   night=['야간 훈련 간다!', '잠도 훈련이다'], wave=['몸풀기 끝!', '실전이다!'])),
 ('bath', SCRUBBER, scrubber_work, 'R', dict(name='김 씨', label='때밀이',
   desc='온천 때밀이. 이태리타월을 끼고 손을 풀다가, 탕에 몸 담근 길드원이 있으면 가서 등을 밀어 준다.',
   idle=['등 밀 사람~', '시원~하게 밀어 드려요', '이태리타월 준비 완료', '때 빼고 광 내고!'],
   react=['등 대 보세요', '어이구 많이 나오네', '시원하쥬?'],
   click=['한 판 밀고 가요', '팔 들어 보세요', '물 온도 딱이죠'],
   night=['밤 목욕이 최고지', '오늘 마지막 손님?'], wave=['탕 밖으로 나오지 마요!', '수건 챙겨요!'])),
 ('arcade', KID, kid_work, 'R', dict(name='민준', label='잼민이',
   desc='오락실 단골 꼬마. 오락기 버튼을 연타하다가 이기면 만세를 부르고, 지면 팔짱을 끼고 삐진다.',
   idle=['한 판만 더!', '신기록 각!', '이거 고장난 거 아님?', '보스 나와라'],
   win=['이겼다!!', '꿀잼ㅋㅋ', '나 천재인 듯', '봤어요? 봤어요?'],
   lose=['아 렉걸렸잖아!', '이거 버그임', '방금 거 무효!', '아 진짜…'],
   react=['형 나랑 한판 해요', '누나 이거 해봤어요?', '나 이거 고수임'],
   click=['왜요?', '나 지금 바빠요', '형 동전 있어요?'],
   night=['엄마한테 혼나는데…', '5분만 더…'], wave=['으악 몬스터다!', '나 숨을래!'])),
 ('spar', REFEREE, referee_work, 'R', dict(name='오 심판', label='심판',
   desc='대련실 심판. 링 뒤편에서 팔짱을 끼고 지켜보다가, 대련이 시작되면 팔을 번쩍 들어 신호한다.',
   idle=['규칙은 규칙이다', '반칙은 안 봐준다', '공정하게!', '링 상태 양호'],
   start=['시작!', '파이트!', '준비… 시작!'], end=['승부 끝!', '그만!', '승자 결정!'],
   react=['좋은 경기였다', '깔끔하군'],
   click=['링 위에서는 내가 법이다', '박수는 경기 후에', '삑-! 비켜요'],
   night=['야간 경기는 없다', '링 정리 끝'], wave=['경기 중단!', '모두 대피!'])),
]

FRAMES = ["down", "down_blink", "idle2", "down_walk1", "down_walk2", "up", "up_walk1", "up_walk2",
          "work1", "work2", "work3", "work4", "react1", "react2", "extra1", "extra2", "duck",
          "side", "side_blink", "side_walk1", "side_walk2", "side_walk3", "side_walk4",
          "side_up", "side_up_walk1", "side_up_walk2", "side_up_walk3", "side_up_walk4"]
WALKS = {"down_walk1", "down_walk2", "up", "up_walk1", "up_walk2", "side", "side_blink", "side_up"} | {f for f in FRAMES if 'walk' in f}


def shorten(G, n):
    """다리 윗부분 n줄을 빼서 키를 줄인다(꼬마)"""
    if not n: return G
    N = blank()
    cut = 20 + OY
    for y in range(FH):
        if y >= cut + n: N[y] = G[y][:]
        elif y < cut:
            if y + n < FH: N[y + n] = G[y][:]
    return N


def duck(g):
    G = compose(g, 'front', blink=True, items=False, remove=('L', 'R'))
    G = sit(sit(G))
    hand(G, g, 4, 10 + g['dy']); hand(G, g, 14, 10 + g['dy'], right=True)
    pix(G, [(-2, 8), (-3, 10), (21, 8), (22, 10)], 'W')
    return G


def frames_for(g, work):
    df = compose(g, 'front'); db = compose(g, 'front', blink=True); bk = compose(g, 'back')
    fr = {'down': df, 'down_blink': db, 'idle2': compose(g, 'front', bob=1),
          'down_walk1': walk(df, 0), 'down_walk2': walk(df, 1), 'up': bk, 'up_walk1': walk(bk, 1), 'up_walk2': walk(bk, 0)}
    fr.update(work(g))
    fr.setdefault('extra1', fr['react1']); fr.setdefault('extra2', fr['react2'])
    fr['duck'] = duck(g)
    fr['side'] = compose_tq(g, 'fr'); fr['side_blink'] = compose_tq(g, 'fr', blink=True); fr['side_up'] = compose_tq(g, 'br')
    for i, p in enumerate(['A', 'P', 'B', 'P']):
        fr['side_walk%d' % (i + 1)] = compose_tq(g, 'fr', p)
        fr['side_up_walk%d' % (i + 1)] = compose_tq(g, 'br', p)
    deco = g.get('post_deco')
    if deco:
        for n in FRAMES:
            if n not in WALKS: deco(fr[n])
    anyd = g.get('post_any')
    if anyd:
        for n in FRAMES:
            if n.startswith('work') or n.startswith('react') or n.startswith('extra') or n == 'duck': continue
            anyd(fr[n], n.startswith('up') or n.startswith('side_up'))
    if g.get('short'):
        for n in FRAMES: fr[n] = shorten(fr[n], g['short'])
    return fr


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    sh = Image.new('RGBA', (FW * len(FRAMES), FH * len(ROSTER)), (0, 0, 0, 0))
    keepers = []
    for row, (room, g, work, tool, info) in enumerate(ROSTER):
        pal = dict(BASE_PAL); pal.update(EXTRA_PAL); pal.update(g['pal'])
        fr = frames_for(g, work)
        for i, name in enumerate(FRAMES):
            sh.paste(to_img(fr[name], pal), (i * FW, row * FH))
        keepers.append({'key': g['key'], 'room': room, 'row': row, 'tool': tool, 'info': info})
    sh.save(os.path.join(out, 'staff.png'))
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES, 'img': 'staff.png', 'keepers': keepers}
    with open(os.path.join(out, 'staff.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(pv, exist_ok=True)
        S = 4
        cols = ["down", "work1", "work2", "work3", "work4", "react1", "react2", "extra1", "extra2", "duck", "up", "side", "side_walk1"]
        im = Image.new('RGBA', (len(cols) * FW * S, len(ROSTER) * FH * S), (226, 220, 204, 255))
        for r in range(len(ROSTER)):
            for c, n in enumerate(cols):
                i = FRAMES.index(n)
                cell = sh.crop((i * FW, r * FH, i * FW + FW, r * FH + FH))
                im.alpha_composite(cell.resize((FW * S, FH * S), Image.NEAREST), (c * FW * S, r * FH * S))
        im.save(os.path.join(pv, 'staff_contact.png'))


main()
