# v6 길드원 스프라이트: 길드마다 두 번째 종족 + 직업 셋 (손도트)
# - build-chars5.py의 격자·합성 함수를 그대로 불러 쓰고(파일은 고치지 않음), 새 종족·직업 격자만 여기 둔다.
# - 얼굴 규칙은 v5와 같다: 20칸 머리, 눈 1칸(6열·13열, 10행), 가운데 2칸 코·입, 같은 외곽선·팔레트.
# - 기존 9종 PNG는 건드리지 않는다. 새로 그린 9종만 chars_v5/에 쓰고 chars.json에 항목을 덧붙인다.
#   (기존 9종은 메모리에서 다시 그려 파일과 바이트 단위로 같은지 확인만 한다.)
# 사용: python build-chars6.py OUT_DIR [--preview PREVIEW_DIR] [--dry]
import sys, os, json
from PIL import Image, ImageColor

HERE = os.path.dirname(os.path.abspath(__file__))
SRC5 = os.path.join(HERE, 'build-chars5.py')
_src = open(SRC5, encoding='utf-8').read()
_src = _src[:_src.rindex('\nmain()')]
V5 = {'__name__': 'chars5'}
exec(compile(_src, SRC5, 'exec'), V5)

PAL, ALWAYS, OUTER = V5['PAL'], V5['ALWAYS'], V5['OUTER']
HEAD, BODY, OVER, SPEC, HANDC = V5['HEAD'], V5['BODY'], V5['OVER'], V5['SPEC'], V5['HANDC']
TQ_HEAD, TQ_BLINK, TQ_OVER, SIDE_COL, ACTIONS = V5['TQ_HEAD'], V5['TQ_BLINK'], V5['TQ_OVER'], V5['SIDE_COL'], V5['ACTIONS']
FW, FH, OX, OY, FRAMES = V5['FW'], V5['FH'], V5['OX'], V5['OY'], V5['FRAMES']
blank, put, get = V5['blank'], V5['put'], V5['get']
stamp_rows, stamp_items, mirror_rows = V5['stamp_rows'], V5['stamp_items'], V5['mirror_rows']
hand, grip, remove_hand, spr, pix, shift = V5['hand'], V5['grip'], V5['remove_hand'], V5['spr'], V5['pix'], V5['shift']
tq_shift_row, tq_feet, tq_outline, line = V5['tq_shift_row'], V5['tq_feet'], V5['tq_outline'], V5['line']
STAR_S, STAR_L, STAR_Y = V5['STAR_S'], V5['STAR_L'], V5['STAR_Y']
compose_v5, compose_tq_v5 = V5['compose'], V5['compose_tq']

# ───────── 팔레트 (새 키만. 기존 스프라이트에 없는 문자라 v5 결과는 그대로) ─────────
NEW_PAL = {
 # 수달 털
 'C': '#9a5f38', '$': '#c0844e', '&': '#6b3b22', '*': '#47261a',
 # 달토끼 털
 'I': '#e4e9f1', '@': '#fbfcfe', '^': '#a9b5c8', '~': '#76839b', '<': '#e27f86',
 # 드워프 수염·코
 '[': '#9b4a28', '{': '#c4683a', ']': '#64301c', '(': '#e8957a',
}
for k, v in NEW_PAL.items():
    assert k not in PAL, k
    PAL[k] = v
ALWAYS.update({'$': 'C', '@': 'I', '{': '['})
OUTER.update({'C': '&', '&': '*', 'I': '^', '^': '~', '[': ']'})

NEW_RACES = ('otter', 'rabbit', 'dwarf')
HANDC.update({'otter': ('&', '*', 'h'), 'rabbit': ('I', '^', '~'), 'dwarf': ('J', 'j', 'l')})

# ───────── 머리 (왼쪽 절반 10칸, 거울 복사) ─────────
HEAD['otter'] = {
 'front': [
  "..........", "..........", "..........",
  "..ooo..ooo",
  ".o&*&ooo$$",
  ".o&&C$$$$$",
  ".oCCCC$$$C",
  ".oCCCCCCCC",
  ".oCCCCCCCC",
  ".oCCCCCCCC",
  ".o&CCCeCCC",
  ".o&CCSSSSn",
  "o&CSSSSSSs",
  ".o&sSSSSSS",
  "...oootttt"],
 'back': [
  "..........", "..........", "..........",
  "..ooo..ooo",
  ".o&C&ooo$$",
  ".o&&C$$$$$",
  ".oCCCC$$$C",
  ".oCCCCCCCC",
  ".oCCCCCCCC",
  ".oCCCCCCCC",
  ".o&CCCCCCC",
  ".o&CCCCCCC",
  "o&&CCCCCCC",
  ".o&&CCCCCC",
  "...ooo&&&&"],
 'blink': {'e': '&'},
}
HEAD['rabbit'] = {
 'y0': -3,
 'front': [
  "....oo....",
  "...o@Io...",
  "...o@po...",
  "...o@po...",
  "...o@po...",
  "...o@po...",
  "...oIpo...",
  "..oIIIoooo",
  ".oIII@@@@@",
  ".oII@@@@@@",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".o^IIIvIII",
  ".o^III@@@<",
  "o^III@@@@^",
  ".o^^IIIIII",
  "...ooo^^^^"],
 'back': [
  "....oo....",
  "...o@Io...",
  "...o@Io...",
  "...o@Io...",
  "...o@Io...",
  "...o@Io...",
  "...oIIo...",
  "..oIIIoooo",
  ".oIII@@@@@",
  ".oII@@@@@@",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".oIIIIIIII",
  ".o^IIIIIII",
  ".o^IIIIIII",
  "o^^IIIIIII",
  ".o^^IIIIII",
  "...ooo^^^^"],
 'blink': {'v': '^'},
}
HEAD['dwarf'] = {
 'front': [
  "..........", "..........", "..........",
  ".....ooooo",
  "...oo{{{{{",
  "..o{{[[[[[",
  ".o[{[[[[[[",
  ".o[[[[[[[[",
  ".o[[[JJJJJ",
  ".o[[JJJJJJ",
  ".o[[JJeJJJ",
  "o[[[JJJJJ(",
  "o[[[[[{{{{",
  "o][[[[[[[[",
  ".o][[[[[[["],
 'back': [
  "..........", "..........", "..........",
  ".....ooooo",
  "...oo{{{{{",
  "..o{{[[[[[",
  ".o[{[[[[[[",
  ".o[[[[[[[[",
  ".o[[[[[[[[",
  ".o[[[[[[[[",
  ".o[[[[[[[[",
  "o[[[[[[[[[",
  "o][[[[[[[[",
  "o]][[[[[[[",
  ".o]]]]]]]]"],
 'blink': {'e': 'j'},
}
# 드워프 수염 끝: 가슴 위로 내려온다 (앞모습만)
BEARD_F = [".....o][[[", "......o][[", ".......o][", "........oo"]   # 15~18행

# 3/4 머리 (20칸 전체). 앞 3/4는 얼굴이 오른쪽으로 한 칸씩 돈다: 눈 8·14열, 코 12~13열.
TQ_HEAD['otter'] = {
 'fr': [
  "....................", "....................", "....................",
  "...ooo..oooooo.ooo..",
  "..o&*&ooo$$$$oo&*o..",
  ".o&&CC$$$$$$CCC&&o..",
  ".oCCCCC$$$CCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".o&CCCCCeCCCCCe&&&o.",
  ".o&CCCCSSSSSnnSSs&o.",
  "o&CCSSSSSSSSssSSss&o",
  ".o&CsSSSSSSSSSSsss*o",
  "...ooottttttttooo..."],
 'br': [
  "....................", "....................", "....................",
  "...ooo..oooooo.ooo..",
  "..o&C&ooo$$$$oo&C*o.",
  ".o&&C$$$$$$CCCC&&*o.",
  ".oCC$$$$$CCCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".oCCCCCCCCCCCCCC&&o.",
  ".o&CCCCCCCCCCCCC&&o.",
  ".o&CCCCCCCCCCCCC&So.",
  "o&&CCCCCCCCCCCCC&SSo",
  ".o&&CCCCCCCCCCC&&so.",
  "...ooo&&&&&&&&ooo..."],
}
TQ_HEAD['rabbit'] = {
 'y0': -3,
 'fr': [
  ".....oo.......oo....",
  "....o@Io.....oI^o...",
  "....o@po.....oIp^o..",
  "....o@po.....oIp^o..",
  "....o@po.....oIp^o..",
  "....o@po.....oIp^o..",
  "....oIpo.....oIp^o..",
  "...oIIIoooooooII^o..",
  "..oIII@@@@@@IIII^o..",
  ".oII@@@@@@@IIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".o^IIIIIvIIIIIv^^^o.",
  ".o^IIII@@@@@<<@I^^o.",
  "o^IIII@@@@@@^^@@^^^o",
  ".o^^IIIIIIIIIIII^^~o",
  "...ooo^^^^^^^^ooo..."],
 'br': [
  "....oo.......oo.....",
  "...o@Io.....oI^o....",
  "...o@Io.....oI^^o...",
  "...o@Io.....oI^^o...",
  "...o@Io.....oI^^o...",
  "...o@Io.....oI^^o...",
  "...oIIo.....oI^^o...",
  "..oIIIoooooooII^o...",
  "..oII@@@@@@@III^^o..",
  ".oI@@@@@@@IIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".oIIIIIIIIIIIIII^^o.",
  ".o^IIIIIIIIIIIII^^o.",
  ".o^IIIIIIIIIIIII^Io.",
  "o^^IIIIIIIIIIIII^IIo",
  ".o^^IIIIIIIIIII^^Io.",
  "...ooo^^^^^^^^ooo..."],
}
TQ_HEAD['dwarf'] = {
 'fr': [
  "....................", "....................", "....................",
  ".....oooooooooo.....",
  "...oo{{{{{{{[[[oo...",
  "..o{{[[[[[[[[[[[]o..",
  ".o[{[[[[[[[[[[[[]]o.",
  ".o[[[[[[[[[[[[[[]]o.",
  ".o[[[[JJJJJJJJJJ[]o.",
  ".o[[[JJJJJJJJJJJj]o.",
  ".o[[[JJJeJJJJJeJj]o.",
  "o[[[[JJJJJJJ((Jj[]o.",
  "o[[[[[[[{{{{{{{{[]]o",
  "o][[[[[[[[[[[[[[[]]o",
  ".o][[[[[[[[[[[[[[]o."],
 'br': [
  "....................", "....................", "....................",
  ".....oooooooooo.....",
  "...oo{{{{{{{[[[oo...",
  "..o{{[[[[[[[[[[[]o..",
  ".o[{[[[[[[[[[[[[]]o.",
  ".o[[[[[[[[[[[[[[]]o.",
  ".o[[[[[[[[[[[[[[]]o.",
  ".o[[[[[[[[[[[[[[]]o.",
  ".o[[[[[[[[[[[[[[]Jo.",
  "o[[[[[[[[[[[[[[[]jo.",
  "o][[[[[[[[[[[[[[][]o",
  "o]][[[[[[[[[[[[[][]o",
  ".o]]]]]]]]]]]]]]]]o."],
}
BEARD_TQ = [(15, 6, "o][[[[[[[]o"), (16, 7, "o][[[[[]o"), (17, 8, "o][[[]o"), (18, 9, "ooooo")]
TQ_BLINK.update({'otter': {'e': '&'}, 'rabbit': {'v': '^'}, 'dwarf': {'e': 'j'}})

# 꼬리 (수달: 굵고 끝이 가늘다, 흰 끝 없음)
OTAIL_F = [(20, 16, "oo"), (21, 15, "oC&o"), (22, 15, "CC&o"), (23, 15, "&&*o"), (24, 15, "ooo")]
OTAIL_B = [(19, 8, "oCCo"), (20, 7, "oC$C&o"), (21, 7, "oCCC&o"), (22, 8, "oC&o"), (23, 8, "o&*o"), (24, 9, "oo")]

# ───────── 몸 (15~24행, 왼쪽 절반) ─────────
BODY.update({
 'claude_scribe': {     # 흰 셔츠 + 주황 니트 조끼 + 사원증 목걸이 + 갈색 바지
  'front': ["...o556oR5", "..o5556o1R", "..o666o11W", "..o&*o1115", "..o**o1111",
            "...ooorrrY", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
  'back':  ["...o556o55", "..o5556o11", "..o666o111", "..o&*o1111", "..o**o1111",
            "...ooorrrr", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
 },
 'claude_bard': {       # 줄무늬 셔츠 + 주황 스카프 + 갈색 바지
  'front': ["...o555o11", "..oDDDDoD1", "..o555o555", "..o&*oDDDD", "..o**o5555",
            "...ooorrrY", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
  'back':  ["...o555o11", "..oDDDDoDD", "..o555o555", "..o&*oDDDD", "..o**o5555",
            "...ooorrrr", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
 },
 'claude_navigator': {  # 가죽 코트(주황 깃) + 흰 셔츠 + 금 단추 + 남색 바지
  'front': ["...oOOOo15", "..oOOOOo15", "..oQQQoO15", "..o&*oOO1Y", "..o**oOO15",
            "...ooorrrY", "....oOQobb", "....oQQobb", ".....oRRo.", ".....oooo."],
  'back':  ["...oOOOo11", "..oOOOOoOO", "..oQQQoOOO", "..o&*oOOOO", "..o**oOOOO",
            "...ooorrrr", "....oOOOOO", "....oQQQQQ", ".....oRRo.", ".....oooo."],
 },
 'gemini_photographer': {  # 흰 티 + 파랑 조끼 + 카메라 끈 + 베이지 바지
  'front': ["...o556oD5", "..o5556oBD", "..o666oBBB", "..oI^oBBBB", "..o^^oBBBB",
            "...ooobbbY", ".....oOOOO", ".....oOOOO", ".....oRRo.", ".....oooo."],
  'back':  ["...o556o55", "..o5556oBB", "..o666oBBB", "..oI^oBBBB", "..o^^oBBBB",
            "...ooobbbb", ".....oOOOO", ".....oOOOO", ".....oRRo.", ".....oooo."],
 },
 'gemini_courier': {    # 파랑 재킷 + 흰 깃 + 남색 바지
  'front': ["...oBBBo55", "..oBBBBoBB", "..obbboBBB", "..oI^oBBBB", "..o^^oBBBB",
            "...ooobbbY", ".....oDDDD", ".....oDDDD", ".....oRRo.", ".....oooo."],
  'back':  ["...oBBBoBB", "..oBBBBoBB", "..obbboBBB", "..oI^oBBBB", "..o^^oBBBB",
            "...ooobbbb", ".....oDDDD", ".....oDDDD", ".....oRRo.", ".....oooo."],
 },
 'gemini_astronomer': { # 남색 긴 옷 + 금 가운데 단 + 금 별
  'front': ["...oBBBobY", "..oBBBBobY", "..obbbob4Y", "..oI^obbbY", "..o^^obbbY",
            "...oooyYYY", "....oBbbbY", "...oBbbbbY", "...oooRRoo", ".....oooo."],
  'back':  ["...oBBBobb", "..oBBBBobb", "..obbbobbb", "..oI^obbbb", "..o^^obbbb",
            "...oooyYYY", "....oBbbbb", "...oBbbbbb", "...oooRRoo", ".....oooo."],
 },
 'codex_smith': {       # 초록 셔츠 + 가죽 앞치마 + 회색 바지
  'front': ["...oNNNouu", "..oNNNNorr", "..ouuuorrr", "..oJjorrrr", "..ojjorrrr",
            "...ooorRrr", ".....orrrr", ".....occcc", ".....oRRo.", ".....oooo."],
  'back':  ["...oNNNoNN", "..oNNNNorN", "..ouuuoNrN", "..oJjoNNrN", "..ojjoNNrN",
            "...ooorrrr", ".....occcc", ".....occcc", ".....oRRo.", ".....oooo."],
 },
 'codex_miner': {       # 회청 셔츠 + 멜빵 + 갈색 바지
  'front': ["...occcorc", "..occccorc", "..oVVVocrc", "..oJjoccrc", "..ojjoccrc",
            "...ooorrrY", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
  'back':  ["...occcocr", "..occccocr", "..oVVVoccr", "..oJjocccr", "..ojjocccr",
            "...ooorrrr", ".....oQQQQ", ".....oQQQQ", ".....oRRo.", ".....oooo."],
 },
 'codex_engineer': {    # 짙은 후드티(초록 단) + 청바지 + 흰 운동화
  'front': ["...occcocc", "..occccocc", "..oVVVoccc", "..oJjocccc", "..ojjocccc",
            "...oooNNNN", ".....obbbb", ".....obbbb", ".....o55o.", ".....oooo."],
  'back':  ["...occcocc", "..occccocc", "..oVVVoccc", "..oJjocccc", "..ojjocccc",
            "...oooNNNN", ".....obbbb", ".....obbbb", ".....o55o.", ".....oooo."],
 },
})
SIDE_COL.update({
 'claude_scribe':       dict(p=('Q', 'R'), b=('R', 'h'), s=('5', '6', '6')),
 'claude_bard':         dict(p=('Q', 'R'), b=('R', 'h'), s=('5', 'D', 'D')),
 'claude_navigator':    dict(p=('b', 'D'), b=('R', 'h'), s=('O', 'Q', 'Q')),
 'gemini_photographer': dict(p=('O', 'Q'), b=('R', 'h'), s=('5', '6', '6')),
 'gemini_courier':      dict(p=('D', '!'), b=('R', 'h'), s=('B', 'b', 'b')),
 'gemini_astronomer':   dict(robe=('b', 'D', 'Y'), b=('R', 'h'), s=('B', 'b', 'b')),
 'codex_smith':         dict(p=('c', 'V'), b=('R', 'h'), s=('N', 'u', 'u')),
 'codex_miner':         dict(p=('Q', 'R'), b=('R', 'h'), s=('c', 'V', 'V')),
 'codex_engineer':      dict(p=('b', 'D'), b=('5', '6'), s=('c', 'V', 'V')),
})

NEW_CLASSES = [
 ('claude_scribe', 'otter', '서기'), ('claude_bard', 'otter', '음유시인'), ('claude_navigator', 'otter', '항해사'),
 ('gemini_photographer', 'rabbit', '사진사'), ('gemini_courier', 'rabbit', '전령'), ('gemini_astronomer', 'rabbit', '천문학자'),
 ('codex_smith', 'dwarf', '대장장이'), ('codex_miner', 'dwarf', '광부'), ('codex_engineer', 'dwarf', '엔지니어'),
]
TRIBE = {'fox': ('claude', '여우족'), 'elf': ('gemini', '별빛 엘프'), 'bot': ('codex', '에메랄드 기계족'),
         'otter': ('claude', '수달족'), 'rabbit': ('gemini', '달토끼족'), 'dwarf': ('codex', '드워프 기술자')}
OLD_CLASSES = V5['CLASSES']

# ───────── 모자·머리 장식 ─────────
# OVER: 대칭(왼쪽 절반 + 거울), EXTRA: 비대칭 절대 좌표 (행, 시작열, 문자열). EXTRA는 view마다 따로 둔다.
TRICORN = [".......ooo", "..oo..oDDD", ".oYDooDDDD", ".oYDDDDDDD", "..oYYYYYYY", "...ooooooo"]          # 1행부터
PHONES  = ["...ooooooo", "..okkkkkkk", ".okoo.....", "o11o......", "o12o......", "o12o......", ".oo......."]  # 1행부터
MINER   = ["______oooo", "____ooN7NN", "___oN7NNoo", "..oNNNNoY4", "..oNNNNoY4", ".ouuuuuuuu", ".ooooooooo"]  # 0행부터
SMITH_G = [".....oo...", "..oRoEEoRR", ".....oo..."]                                                    # 6행부터
DPHONES = ["....oooooo", "...okkkkkk", "..oko.....", ".oVVo.....", ".oVVo.....", ".oVVo.....", "..oo......"]  # 2행부터
OVER.update({
 'claude_navigator': {'front': [(1, TRICORN)], 'back': [(1, TRICORN)]},
 'claude_bard':      {'front': [(1, PHONES)], 'back': [(1, PHONES)]},
 'codex_miner':      {'front': [(0, MINER)], 'back': [(0, MINER[:3] + ["..oNNNNNNN", "..oNNNNNNN"] + MINER[5:])]},
 'codex_smith':      {'front': [(6, SMITH_G)], 'back': [(7, ["..oRRRRRRR"])]},
 'codex_engineer':   {'front': [(2, DPHONES)], 'back': [(2, DPHONES)]},
})
EXTRA = {
 'gemini_photographer': {
   'front': [(1, 8, "oooo"), (2, 7, "oBBBBo"), (3, 6, "oBBBBBBo"), (4, 6, "obbbbbbo"), (0, 10, "o"),   # 베레모
             (17, 7, "oooooo"), (18, 7, "oMMMMo"), (19, 7, "okVVko"), (20, 7, "okVLko"), (21, 7, "oooooo")],  # 카메라
   'back':  [(1, 8, "oooo"), (2, 7, "oBBBBo"), (3, 6, "oBBBBBBo"), (4, 6, "obbbbbbo"), (0, 9, "o")],
 },
 'gemini_courier': {
   'front': [(15, 12, "R"), (16, 11, "R"), (17, 10, "R"), (18, 9, "R"), (19, 8, "R"), (20, 7, "R"),       # 가방끈
             (20, 13, "oooooo"), (21, 13, "oBBBBo"), (22, 13, "obYbbo"), (23, 13, "orrrro"), (24, 13, "oooooo")],
   'back':  [(15, 7, "R"), (16, 8, "R"), (17, 9, "R"), (18, 10, "R"), (19, 11, "R"), (20, 12, "R")],
 },
}
# 종족 공통 장식 (드워프 수염 끝)
RACE_OVER = {'dwarf': {'front': [(15, BEARD_F)]}}
TQ_RACE = {'dwarf': {'fr': BEARD_TQ}}

# ───────── 소품 ─────────
def quill(sx, top):          # 깃펜: 흰 깃털 + 주황 깃대 + 펜촉
    return [(top, sx, "o"), (top+1, sx-1, "oWo"), (top+2, sx-2, "o5W6o"), (top+3, sx-2, "o516o"), (top+4, sx-2, "o516o"),
            (top+5, sx-2, "o516o"), (top+6, sx-2, "o516o"), (top+7, sx-1, "o1o"), (top+8, sx-1, "o1o"),
            (top+9, sx-1, "o2o"), (top+10, sx-1, "o2o"), (top+11, sx-1, "o2o"), (top+12, sx-1, "oko"), (top+13, sx, "o")]

def lute_down(hx, hy):        # 류트: 손에 목을 쥐고 몸통은 아래로
    return [(hy+2, hx-1, "oOQo"), (hy+3, hx-2, "oOOQQo"), (hy+4, hx-3, "oOOOQQQo"), (hy+5, hx-3, "oOOVVQQo"),
            (hy+6, hx-3, "oOOVVQQo"), (hy+7, hx-2, "oOQQQo"), (hy+8, hx-1, "oooo")]

def spyglass_down(hx, hy):    # 망원경(놋쇠)
    return [(hy+2, hx-1, "oYyo"), (hy+3, hx-1, "oYyo"), (hy+4, hx-2, "ooRRoo"), (hy+5, hx-2, "oYYyyo"),
            (hy+6, hx-2, "oYYyyo"), (hy+7, hx-2, "okVVko"), (hy+8, hx-1, "oooo")]

def letter_down(hx, hy):      # 편지 봉투(파란 봉인)
    return [(hy+2, hx-2, "oooooo"), (hy+3, hx-2, "o5WW5o"), (hy+4, hx-2, "o65B6o"), (hy+5, hx-2, "o6666o"), (hy+6, hx-2, "oooooo")]

def globe_down(hx, hy):       # 별 구슬(금 고리)
    return [(hy+2, hx-1, "oooo"), (hy+3, hx-2, "obUWbo"), (hy+4, hx-3, "oYYYYYYo"), (hy+5, hx-2, "obbUbo"), (hy+6, hx-1, "oooo")]

def hammer_down(hx, hy):      # 대장장이 망치: 머리가 아래
    return [(hy+2, hx, "O"), (hy+3, hx-3, "ooooooo"), (hy+4, hx-3, "oMMMmko"), (hy+5, hx-3, "omMmmko"), (hy+6, hx-3, "ooooooo")]

PICK = [".......Mm.", "......Mm..", ".....Mm...", "....Mm....", "...MmO....", "..Mm..O...",
        ".M.....O..", "........O.", ".........O"]   # (-7, 9)부터, 외곽선 자동
def pick_shoulder(G, dy=0):   # 곡괭이: 손(3,18)에서 왼쪽 위로, 머리는 어깨 위
    spr(G, -7, 9 + dy, PICK, outline=True)

def laptop_side(hx, hy):      # 닫은 노트북(은색 + 초록 표시등)
    x = hx - 3
    return [(hy, x, "oooooo"), (hy+1, x, "oMMMMo"), (hy+2, x, "oMMEMo"), (hy+3, x, "oMMMMo"), (hy+4, x, "ommmmo"), (hy+5, x, "oooooo")]

SPEC.update({
 'claude_scribe':       {'items': quill(-1, 8), 'lhand': (-1, 18)},
 'claude_bard':         {'items': lute_down(3, 18), 'grip': True},
 'claude_navigator':    {'items': spyglass_down(3, 18), 'grip': True},
 'gemini_photographer': {'items': []},
 'gemini_courier':      {'items': letter_down(3, 18), 'grip': True},
 'gemini_astronomer':   {'items': globe_down(3, 18), 'grip': True},
 'codex_smith':         {'items': hammer_down(3, 18), 'grip': True},
 'codex_miner':         {'items': [], 'grip': True, 'draw': pick_shoulder},
 'codex_engineer':      {'items': laptop_side(3, 18), 'grip': True},
})

# ───────── 합성 (새 종족만. 기존 종족은 v5 함수 그대로) ─────────
def stamp_abs(G, items, dy=0):
    for (y, x0, s) in items:
        for i, c in enumerate(s):
            if c == '.': continue
            put(G, x0 + i, y + dy, '.' if c == '_' else c)

def compose(key, race, view, blink=False, bob=0, items=True, remove=(), dx=0, tail=True, extras=True):
    if race not in NEW_RACES:
        return compose_v5(key, race, view, blink=blink, bob=bob, items=items, remove=remove, dx=dx, tail=tail)
    G = blank()
    H = HEAD[race]
    head = [list(r) for r in mirror_rows(H[view], 0, False)]
    if blink:
        for r in head:
            for x, c in enumerate(r):
                if c in H['blink']: r[x] = H['blink'][c]
    body = mirror_rows(BODY[key][view], 15, True)
    sp = SPEC.get(key, {})
    stamp_rows(G, body[6:], 21)
    stamp_rows(G, body[:6], 15 + bob)
    stamp_rows(G, head, H.get('y0', 0) + bob)
    for (y0, L) in RACE_OVER.get(race, {}).get(view, []):
        stamp_rows(G, mirror_rows(L, y0, False), y0 + bob)
    for (y0, L) in OVER.get(key, {}).get(view, []):
        stamp_rows(G, mirror_rows(L, y0, False), y0 + bob)
    if extras:
        stamp_abs(G, EXTRA.get(key, {}).get(view, []), bob)
    if race == 'otter' and tail:
        stamp_items(G, OTAIL_F if view == 'front' else OTAIL_B)
    flip = view == 'back'
    for side in remove:
        remove_hand(G, side if not flip else {'L': 'R', 'R': 'L'}[side], bob)
    if items:
        lh = sp.get('lhand')
        if lh:
            remove_hand(G, 'R' if flip else 'L', bob)
        stamp_items(G, sp.get('items', []), flip=flip, dy=bob)
        if sp.get('draw'):
            if flip:
                T = blank(); sp['draw'](T, bob)
                for y in range(FH):
                    for x in range(FW):
                        if T[y][x] != '.': put(G, 19 - (x - OX), y - OY, T[y][x])
            else:
                sp['draw'](G, bob)
        if lh:
            hx = lh[0] if not flip else 18 - lh[0]
            hand(G, hx, lh[1] + bob, race, right=flip)
        elif sp.get('grip'):
            grip(G, race, bob, x=3 if not flip else 15)
    return G

def compose_tq(key, race, view, pose='stand', blink=False):
    if race not in NEW_RACES:
        return compose_tq_v5(key, race, view, pose, blink)
    base = 'front' if view == 'fr' else 'back'
    full = compose(key, race, base, tail=False, extras=False)
    body = compose(key, race, base, items=False, tail=False, extras=False)
    d = 1 if view == 'fr' else -1
    for G in (full, body):
        for y in range(15, 20):
            if d > 0: tq_shift_row(G, y, 8, 12, 1)
            else:     tq_shift_row(G, y, 7, 11, -1)
        tq_shift_row(G, 20, 6, 13, d)
    items = []
    for y in range(21, FH - OY):
        for x in range(-OX, FW - OX):
            if get(full, x, y) != get(body, x, y): items.append((x, y, get(full, x, y)))
    G = full
    TH = TQ_HEAD[race]
    y0h = TH.get('y0', 0)
    for y in range(y0h, 15):
        for x in range(0, 20): put(G, x, y, '.')
    head = [list(r) for r in TH[view]]
    if blink:
        head = [[TQ_BLINK[race].get(c, c) for c in r] for r in head]
    stamp_rows(G, head, y0h)
    stamp_abs(G, TQ_RACE.get(race, {}).get(view, []))
    for (y0, L) in OVER.get(key, {}).get(base, []):
        if key in TQ_SKIP_OVER: break
        stamp_rows(G, mirror_rows(L, y0, False), y0)
    stamp_abs(G, TQ_EXTRA.get(key, {}).get(view, []))
    lift = 1 if pose == 'P' else 0
    if lift:
        G = shift(G, -1)
        items = [(x, y - 1, c) for (x, y, c) in items]
    for y in range(22 if lift else 23, 25):
        for x in range(3, 17): put(G, x, y, '.')
    tq_feet(G, key, pose, 'L' if view == 'fr' else 'R')
    tq_outline(G, 20, 24)
    for (x, y, c) in items: put(G, x, y, c)
    if race == 'otter':
        T = blank()
        if view == 'fr': stamp_items(T, OTAIL_F, flip=True, dy=-lift)
        else:            stamp_items(T, [(y, x - 2, s) for (y, x, s) in OTAIL_B], dy=-lift)
        for y in range(FH):
            for x in range(FW):
                if T[y][x] == '.': continue
                if view == 'fr' and G[y][x] != '.': continue
                G[y][x] = T[y][x]
    tq_outline(G, 20, 25)
    return G

TQ_SKIP_OVER = set()
# 3/4 장식: 앞 3/4는 보는 쪽(오른쪽)으로 한 칸, 뒤 3/4는 몸통 장식만 왼쪽으로 한 칸
TQ_EXTRA = {k: {'fr': [(y, x + 1, t) for (y, x, t) in v.get('front', [])],
                'br': [(y, x - (1 if y >= 15 else 0), t) for (y, x, t) in v.get('back', [])]}
            for k, v in EXTRA.items()}

V5['compose'] = compose
V5['compose_tq'] = compose_tq

# ───────── 작업 모션 (아래 ACT_NEW에서 채움) ─────────
def C(key, race, **kw):
    kw.setdefault('items', False)
    return compose(key, race, 'front', **kw)

ACT_NEW = {}
NOTE = ["..Y", "..Y", "YYY", "YY."]
CLIP = ["..oooo..", "oooYYooo", "or5555ro", "or5==5ro", "or5555ro", "or5==5ro", "or5555ro", "oooooooo"]
LUTE_H = [".oooo..........", "oOOOQoooooooooo", "oOVVQQQQQQQQQkk", "oOOOQoooooooooo", ".oooo.........."]
SPY_H = ["YYRYYYYk", "yyRyyyyV"]
TAB = ["oooooooo", "ok7NUUko", "okNNUYko", "okUU7Nko", "okkkkkko", "oooooooo"]
CAM_F = ["oooooooo", "oMMMMMMo", "okkVVkko", "okVLLVko", "okkVVkko", "oooooooo"]
PLANE = ["W....", "5W5..", ".555W", "..66."]
GLOBE = [".oooo.", "obUWbo", "YYYYYY", "obbUbo", ".oooo."]
HAM_UP = ["MMMmk", "mMmmk", "..O..", "..O.."]
PICK_UP = [".MMMMMm.", "M..O...m", "...O....", "...O...."]
PICK_DN = ["M.....", "Mm....", "mOO...", "m..OO.", "....OO"]
GEM = [".E.", "E%E", ".%."]
def laptop(code):
    return ["oooooooooo", "oVVVVVVVVo"] + ["oV" + c + "Vo" for c in code] + ["oooooooooo", "oMMMMMMMMo", "ommmmmmmmo", "oooooooooo"]

def act_scribe(k, r):
    A = []
    def base(): g = C(k, r, remove=('L', 'R')); spr(g, 6, 15, CLIP); hand(g, 5, 20, r); return g
    g = base(); spr(g, 13, 13, ["W", "5", "1"], outline=True); hand(g, 13, 16, r, right=True); A.append(g)
    g = base(); pix(g, [(8, 18), (9, 18), (10, 18)], '1'); spr(g, 11, 14, ["W", "5", "1"], outline=True); hand(g, 11, 17, r, right=True); A.append(g)
    g = base(); pix(g, [(8, 18), (9, 18), (10, 18), (8, 20), (9, 20)], '1'); spr(g, 10, 16, ["W", "5", "1"], outline=True); hand(g, 10, 19, r, right=True); A.append(g)
    g = C(k, r, items=True); spr(g, 20, 4, STAR_Y, outline=True); A.append(g)
    return A

def act_bard(k, r):
    A = []
    def base(dy=0):
        g = C(k, r, remove=('L', 'R'), bob=dy); spr(g, 1, 17 + dy, LUTE_H); hand(g, 3, 17 + dy, r); hand(g, 12, 16 + dy, r, right=True); return g
    A.append(base())
    g = base(1); spr(g, -4, 9, NOTE, outline=True); A.append(g)
    g = base(); spr(g, -6, 5, NOTE, outline=True); spr(g, 20, 8, NOTE, outline=True); A.append(g)
    g = C(k, r, items=True, bob=1); spr(g, 21, 3, NOTE, outline=True); A.append(g)
    return A

def act_navigator(k, r):
    A = []
    g = C(k, r, remove=('R',)); grip(g, r); stamp_items(g, spyglass_down(3, 18))
    spr(g, 12, 9, SPY_H, outline=True); hand(g, 15, 11, r, right=True); A.append(g)
    g = C(k, r, remove=('R',)); grip(g, r); stamp_items(g, spyglass_down(3, 18))
    spr(g, 12, 9, SPY_H, outline=True); hand(g, 15, 11, r, right=True); spr(g, 21, 5, STAR_S); A.append(g)
    g = C(k, r, remove=('L', 'R')); spr(g, 6, 16, TAB); hand(g, 4, 18, r); hand(g, 14, 18, r, right=True); A.append(g)
    g = C(k, r, remove=('L', 'R')); spr(g, 6, 16, TAB); hand(g, 4, 18, r); hand(g, 14, 18, r, right=True)
    spr(g, 11, 12, STAR_Y, outline=True); A.append(g)
    return A

BERET = EXTRA['gemini_photographer']['front'][:5]
def act_photographer(k, r):
    A = []
    def up(): g = C(k, r, remove=('L', 'R'), extras=False); stamp_abs(g, BERET); spr(g, 6, 8, CAM_F); hand(g, 4, 11, r); hand(g, 14, 11, r, right=True); return g
    A.append(up())
    g = up(); spr(g, 1, 1, STAR_L); pix(g, [(-1, 9), (21, 6), (20, 1)], 'P'); A.append(g)
    g = C(k, r); spr(g, 16, 13, STAR_S); A.append(g)
    g = C(k, r, bob=1); spr(g, 20, 4, STAR_Y, outline=True); A.append(g)
    return A

def act_courier(k, r):
    A = []
    g = C(k, r, remove=('L',)); spr(g, -4, 8, ["oooooo", "o5WW5o", "o65B6o", "oooooo"]); hand(g, -2, 12, r); A.append(g)
    g = C(k, r, remove=('L',)); spr(g, -5, 9, PLANE, outline=True); hand(g, -2, 12, r); A.append(g)
    g = C(k, r, bob=1); spr(g, -8, 2, PLANE, outline=True); pix(g, [(-2, 7), (0, 9), (2, 11)], '6'); A.append(g)
    g = C(k, r); spr(g, -7, -3, STAR_S); A.append(g)
    return A

def act_astronomer(k, r):
    A = []
    def base(): g = C(k, r, remove=('L', 'R')); spr(g, 7, 13, GLOBE); hand(g, 5, 15, r); hand(g, 13, 15, r, right=True); return g
    A.append(base())
    g = base(); spr(g, 1, 7, STAR_S); spr(g, 17, 9, STAR_S); A.append(g)
    g = base(); spr(g, -4, 2, STAR_L); spr(g, 19, 0, STAR_S); spr(g, 21, 12, STAR_Y, outline=True); A.append(g)
    g = C(k, r, items=True, bob=1); spr(g, 20, 3, STAR_Y, outline=True); A.append(g)
    return A

def act_smith(k, r):
    A = []
    g = C(k, r, remove=('L',)); spr(g, -4, 5, HAM_UP, outline=True); hand(g, -3, 9, r); A.append(g)
    g = C(k, r, remove=('L',), bob=1); stamp_items(g, hammer_down(1, 18)); hand(g, 1, 18, r)
    pix(g, [(-5, 21), (7, 20), (-4, 25)], '4'); pix(g, [(-6, 23), (8, 23)], '3'); pix(g, [(-3, 19)], 'W'); A.append(g)
    g = C(k, r, remove=('L',)); spr(g, -4, 5, HAM_UP, outline=True); hand(g, -3, 9, r); pix(g, [(-6, 22), (6, 22)], '4'); A.append(g)
    g = C(k, r, items=True); spr(g, -4, 19, STAR_Y, outline=True); A.append(g)
    return A

def act_miner(k, r):
    A = []
    g = C(k, r, remove=('L',)); spr(g, -5, 3, PICK_UP, outline=True); hand(g, -3, 7, r); A.append(g)
    g = C(k, r, remove=('L',), bob=1); spr(g, -6, 18, PICK_DN, outline=True); hand(g, 0, 21, r)
    pix(g, [(-8, 17), (-4, 25)], '4'); pix(g, [(-8, 21)], 'W'); A.append(g)
    g = C(k, r, items=True); spr(g, -6, 14, GEM, outline=True); pix(g, [(-8, 12), (-3, 13)], '4'); A.append(g)
    g = C(k, r, items=True, bob=1); spr(g, -6, 13, GEM, outline=True); spr(g, -8, 9, STAR_Y, outline=True); A.append(g)
    return A

def act_engineer(k, r):
    A = []
    codes = [["EEEVVV", "VEEEEV", "VVEEVV"], ["VEEEEV", "EEVVVV", "VEEEVV"], ["VVVV7V", "7VV7VV", "V77VVV"]]
    for i, c in enumerate(codes):
        g = C(k, r, remove=('L', 'R'), bob=1 if i == 1 else 0); spr(g, 5, 15, laptop(c))
        hand(g, 5 + (i == 1), 22, r); hand(g, 13 - (i == 0), 22, r, right=True)
        if i == 2: spr(g, 18, 9, STAR_Y, outline=True)
        A.append(g)
    g = C(k, r, items=True, bob=1); spr(g, 20, 4, STAR_Y, outline=True); A.append(g)
    return A

ACT_NEW.update({
 'claude_scribe': act_scribe, 'claude_bard': act_bard, 'claude_navigator': act_navigator,
 'gemini_photographer': act_photographer, 'gemini_courier': act_courier, 'gemini_astronomer': act_astronomer,
 'codex_smith': act_smith, 'codex_miner': act_miner, 'codex_engineer': act_engineer,
})

def frames_for(key, race):
    if key not in ACT_NEW:
        ACTIONS[key] = lambda k, r: [compose(k, r, 'front')] * 4
    else:
        ACTIONS[key] = ACT_NEW[key]
    return V5['frames_for'](key, race)

def to_img(G):
    im = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for y, r in enumerate(G):
        assert len(r) == FW
        for x, c in enumerate(r):
            if c != '.': im.putpixel((x, y), ImageColor.getrgb(PAL[c]) + (255,))
    return im

def sheet_for(key, race):
    fr = frames_for(key, race)
    sh = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
    for i, name in enumerate(FRAMES):
        sh.paste(to_img(fr[name]), (i * FW, 0))
    return sh

def check_rows():
    for race in NEW_RACES:
        for v in ('front', 'back'):
            for r in HEAD[race][v]: assert len(r) == 10, (race, v, r)
        for v in ('fr', 'br'):
            for r in TQ_HEAD[race][v]: assert len(r) == 20, (race, v, r)
    for key, _, _ in NEW_CLASSES:
        for v in ('front', 'back'):
            assert len(BODY[key][v]) == 10
            for r in BODY[key][v]: assert len(r) == 10, (key, v, r)

def main():
    out = sys.argv[1]
    dry = '--dry' in sys.argv
    check_rows()
    os.makedirs(out, exist_ok=True)
    # 1) 기존 9종: 메모리에서 다시 그려 원본과 같은지만 확인
    for key, race, _ in OLD_CLASSES:
        fr = V5['frames_for'](key, race)
        sh = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
        for i, name in enumerate(FRAMES): sh.paste(V5['to_img'](fr[name]), (i * FW, 0))
        p = os.path.join(out, key + '.png')
        if os.path.exists(p):
            old = Image.open(p).convert('RGBA')
            assert old.tobytes() == sh.tobytes(), '기존 스프라이트가 달라졌다: ' + key
    # 2) 새 9종
    sheets = {}
    for key, race, label in NEW_CLASSES:
        sheets[key] = sheet_for(key, race)
        if not dry: sheets[key].save(os.path.join(out, key + '.png'))
    # 3) chars.json: 기존 항목은 그대로 두고 tribe만 덧붙이고, 새 항목 추가
    jp = os.path.join(out, 'chars.json')
    meta = json.load(open(jp, encoding='utf-8')) if os.path.exists(jp) else None
    if meta is None:
        meta = {'frameW': FW, 'frameH': FH, 'foot': V5['FOOT'], 'frames': FRAMES, 'anims': {}, 'classes': {}}
    assert meta['frames'] == FRAMES
    for key, race, label in OLD_CLASSES + NEW_CLASSES:
        prov, tname = TRIBE[race]
        e = meta['classes'].setdefault(key, {'race': prov, 'label': label})
        e['tribe'] = race; e['tribeName'] = tname
    if not dry:
        with open(jp, 'w', encoding='utf-8') as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
    if '--preview' in sys.argv:
        preview(sys.argv[sys.argv.index('--preview') + 1], sheets)

def preview(pv, sheets):
    os.makedirs(pv, exist_ok=True)
    bg = (34, 30, 40, 255)
    keys = [k for k, _, _ in NEW_CLASSES]
    for part, names in [('base', FRAMES[:10]), ('motion', FRAMES[10:20]), ('side', FRAMES[20:])]:
        idx = [FRAMES.index(n) for n in names]
        A = Image.new('RGBA', (FW * len(idx) * 3, FH * len(keys) * 3), bg)
        for i, key in enumerate(keys):
            for j, fi in enumerate(idx):
                fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * 3, FH * 3), Image.NEAREST)
                A.alpha_composite(fr, (j * FW * 3, i * FH * 3))
        A.save(os.path.join(pv, f'new_frames_{part}.png'))
    for tag, fi in [('front', 0), ('back', 5), ('side', 20)]:
        L = Image.new('RGBA', (FW * 9 * 6, FH * 6), bg)
        for i, key in enumerate(keys):
            fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * 6, FH * 6), Image.NEAREST)
            L.alpha_composite(fr, (i * FW * 6, 0))
        L.save(os.path.join(pv, f'new_lineup_{tag}.png'))

if __name__ == '__main__':
    main()
