# 로비 집사 스프라이트 (손도트 문자 격자 원본)
# - 손님 파이프라인(build-guests.py)의 틀·도우미를 그대로 쓴다: 36×36 프레임, 발 [18,29], 같은 외곽선색·거울 규칙
#   (build-guests.py는 고치지 않고, 그 원본에서 마지막 main() 호출만 빼고 불러온다)
# - 검은 연미복 + 흰 셔츠 + 검은 나비넥타이 + 흰 장갑 + 단정히 넘긴 회색 머리·콧수염 / 보라색 없음
# - 프레임: 서기·걷기(앞/뒤/옆) + 두 손 모으기(post) + 인사(bow1·bow2) + 회중시계(watch1·watch2) + 안내 손짓(usher)
# 사용: python build-butler.py OUT_DIR [--preview DIR]
import sys, os, json

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'build-guests.py'), encoding='utf-8').read()
src = src[:src.rstrip().rfind('\nmain()')]
_argv = sys.argv
NS = {'__name__': 'guests_lib'}
exec(compile(src, 'build-guests.py', 'exec'), NS)
globals().update({k: v for k, v in NS.items() if not k.startswith('__')})
from PIL import Image

# ───────── 집사 정의 ─────────
PAL = {
 'J': '#f6d9c2', 'j': '#e3b598', 'l': '#b98468',
 'i': '#f1f3f6', 'H': '#c4cad3', 'K': '#8d95a2', 'w': '#5e6572',      # 회색 머리
 'A': '#525566', 'B': '#2c2d38', 'b': '#1f2029', 'D': '#15161c',      # 연미복
 'T': '#363744', 't': '#24252e',                                      # 바지
 'Q': '#1a1a20', 'q': '#0e0e12',                                      # 구두
 'X': '#16161c', 'x': '#2c2d38',                                      # 나비넥타이
}
TAIL_F = [('a', 21, 3, ["oB", "ob", ".o"]), ('a', 21, 15, ["bo", "bo", "o."])]   # 앞에서 다리 옆으로 보이는 연미복 꼬리
BUTLER = dict(
  key='butler', head='human', dy=0, hand=('W', '5', '6'), grip=False, lhand=None, items=[], back_items=None,
  pal=PAL,
  body={'front': ["...oBBBo55", "..oABBBoXx", "..obbboB55", "..oW5oBBB5", "..o56obBBk",
                  "...ooobBBB", ".....oTTTt", ".....oTTTt", ".....oQQo.", ".....oooo."],
        'back': ["...oBBBBBB", "..oABBBBBB", "..obbboBBB", "..oW5oBBBB", "..o56obBBB",
                 "...ooobBBB", "....oBBBBo", "....obBBbo", ".....oQQo.", ".....oooo."]},
  behind={'front': TAIL_F, 'fr': TAIL_F, 'back': []},
  over={
   # 단정히 뒤로 넘긴 머리(이마 드러냄, 가르마) + 회색 눈썹 + 콧수염
   'front': [('a', 8, 4, ["HHJJJJJJJJHH"]), ('a', 7, 5, ["iH"]), ('a', 9, 5, ["KK"]), ('a', 9, 13, ["KK"]),
             ('a', 12, 7, ["KwwwwK"])],
   'fr': [('a', 8, 5, ["HJJJJJJJJJK"]), ('a', 9, 7, ["KK"]), ('a', 9, 14, ["KK"]),
          ('a', 12, 10, ["KwwwK"])],
   'back': [('a', 6, 9, ["ii"])], 'br': []},
  feet=(('Q', 'q'), ('T', 't')))
g = BUTLER


def clasp(G, dy=0):
    """두 손을 배 앞에 모은다(흰 장갑)"""
    remove_hand(G, 'L', dy); remove_hand(G, 'R', dy)
    hand(G, g, 7, 19 + dy, top=False)
    hand(G, g, 10, 19 + dy, right=True, top=False)
    # 소매 끝
    pix(G, [(6, 18 + dy), (7, 18 + dy)], 'b'); pix(G, [(12, 18 + dy), (13, 18 + dy)], 'b')


def bowed(depth, chest=False):
    """머리를 숙인 인사: 머리를 depth칸 내리고 눈을 감는다"""
    g['dy'] = depth
    G = compose(g, 'front', blink=True, items=False)
    g['dy'] = 0
    if chest:
        remove_hand(G, 'R')
        hand(G, g, 11, 17 + max(0, depth - 3), right=True, top=False)
        remove_hand(G, 'L'); hand(G, g, 3, 19)
    else:
        clasp(G)
    # 머리가 내려가며 생긴 위쪽 빈칸 위로는 아무것도 없게(외곽선 유지)
    return G


def watch(k):
    G = compose(g, 'front', items=False)
    remove_hand(G, 'R')
    # 회중시계: 금색 원 + 사슬
    spr(G, 10, 16 + k, [".YY.", "YWYy", "YYyy", ".yy."], outline=True)
    hand(G, g, 12, 18 + k, right=True, top=False)
    pix(G, [(9, 19), (8, 20)], 'Y')
    return G


def usher():
    G = compose(g, 'front', items=False)
    remove_hand(G, 'R')
    spr(G, 14, 16, ["BBBB", "bbbb"], outline=True)
    hand(G, g, 18, 16, right=True)
    return G


FRAMES = ["down", "down_blink", "down_walk1", "down_walk2", "up", "up_walk1", "up_walk2",
          "post", "post_blink", "post2", "bow1", "bow2", "watch1", "watch2", "usher",
          "side", "side_blink", "side_walk1", "side_walk2", "side_walk3", "side_walk4",
          "side_up", "side_up_walk1", "side_up_walk2", "side_up_walk3", "side_up_walk4"]


def frames():
    df = compose(g, 'front', items=False); db = compose(g, 'front', blink=True, items=False); bk = compose(g, 'back', items=False)
    pst = compose(g, 'front', items=False); clasp(pst)
    psb = compose(g, 'front', blink=True, items=False); clasp(psb)
    ps2 = compose(g, 'front', items=False, bob=1); clasp(ps2, 1)
    fr = {'down': df, 'down_blink': db, 'down_walk1': walk(df, 0), 'down_walk2': walk(df, 1),
          'up': bk, 'up_walk1': walk(bk, 1), 'up_walk2': walk(bk, 0),
          'post': pst, 'post_blink': psb, 'post2': ps2,
          'bow1': bowed(2), 'bow2': bowed(4, chest=True),
          'watch1': watch(0), 'watch2': watch(1), 'usher': usher()}
    fr['side'] = compose_tq(g, 'fr'); fr['side_blink'] = compose_tq(g, 'fr', blink=True); fr['side_up'] = compose_tq(g, 'br')
    for i, p in enumerate(['A', 'P', 'B', 'P']):
        fr['side_walk%d' % (i + 1)] = compose_tq(g, 'fr', p)
        fr['side_up_walk%d' % (i + 1)] = compose_tq(g, 'br', p)
    return fr


INFO = dict(name='세바스찬', label='로비 집사',
            desc='길드 로비를 지키는 집사. 정문 옆 제자리에서 손님을 맞고, 가끔 로비를 한 바퀴 둘러본다.',
            greet=['어서 오십시오', '환영합니다', '편히 둘러보십시오', '잘 오셨습니다'],
            farewell=['살펴 가십시오', '또 들러 주십시오', '안녕히 가십시오'],
            member=['수고 많으십니다', '오늘도 힘내십시오', '차 한 잔 준비할까요'],
            idle=['로비 이상 없습니다', '오늘도 평온하군요', '시간이 벌써…', '먼지 하나 없군요'],
            night=['밤이 깊었습니다', '문단속은 제가 하지요'],
            wave=['모두 안으로 드십시오!', '로비는 제가 지키겠습니다'],
            click=['부르셨습니까', '분부만 내리십시오', '무엇을 도와드릴까요'])


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    pal = dict(BASE_PAL); pal.update(PAL)
    fr = frames()
    sh = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
    for i, name in enumerate(FRAMES):
        sh.paste(to_img(fr[name], pal), (i * FW, 0))
    sh.save(os.path.join(out, 'butler.png'))
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES, 'img': 'butler.png',
            'anims': {'side_walk': ['side_walk1', 'side_walk2', 'side_walk3', 'side_walk4'],
                      'side_up_walk': ['side_up_walk1', 'side_up_walk2', 'side_up_walk3', 'side_up_walk4']},
            'info': INFO}
    with open(os.path.join(out, 'butler.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(pv, exist_ok=True)
        S = 6
        refs = []
        for p in sys.argv[sys.argv.index('--preview') + 2:]:
            if p.endswith('.png') and os.path.exists(p): refs.append(Image.open(p).convert('RGBA').crop((0, 0, FW, FH)))
        cells = refs + [sh.crop((i * FW, 0, i * FW + FW, FH)) for i in range(len(FRAMES))]
        cols = 9
        rows = (len(cells) + cols - 1) // cols
        im = Image.new('RGBA', (cols * FW * S, rows * FH * S), (236, 230, 214, 255))
        for k, c in enumerate(cells):
            im.alpha_composite(c.resize((FW * S, FH * S), Image.NEAREST), ((k % cols) * FW * S, (k // cols) * FH * S))
        im.save(os.path.join(pv, 'butler_contact.png'))


main()
