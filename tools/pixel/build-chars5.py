# v5 길드원 스프라이트 (v4 얼굴·모자 그대로, 몸·소품·모션 손도트)
# - 머리/모자: v4와 동일 (사용자 승인 상태 유지)
# - 몸: 왼쪽 절반(10칸) + 거울 복사 + 바깥 그늘, 기사 수준 재질 분리(외곽선·하이라이트·그늘·벨트)
# - 소품: 절대 좌표, 쥔 손은 소품 위에 다시 찍는다
# - 모션: 클래스별 작업 4프레임 + 대기 2 + 환호 2 + 졸기 2
# 사용: python build-chars5.py OUT_DIR [--preview PREVIEW_DIR]
import sys, os, json
from PIL import Image, ImageColor

PAL = {
 'o':'#120d14',
 'F':'#ec7c2c','f':'#fbae55','G':'#b5501f','g':'#5a2a1e','h':'#3a1d18','p':'#f3b4a2',
 'S':'#fdedd6','s':'#efcfa8','t':'#c99a74','e':'#1b1626','n':'#2c1a20',
 'J':'#fde2c8','j':'#efc19c','l':'#c98d6a','v':'#1f4f7a',
 'H':'#86dcc8','i':'#d2f7ec','w':'#2c6b66','K':'#4fa79a',
 'M':'#d3dbe6','m':'#8f9aab','k':'#58617a','W':'#ffffff',
 'B':'#3f72d6','b':'#2a4c9e','D':'#1b2f68',
 'N':'#4aa86a','q':'#1d4a32','u':'#2e7449','7':'#7fd08f',
 'X':'#d6453c','x':'#9c2b2f',
 'T':'#33909b','d':'#226670','9':'#5fc0c6',
 'Z':'#4a5fd0','z':'#2f3f96','!':'#1f2a66','?':'#7d8ff0',
 '1':'#f0922e','2':'#b8621c',
 '5':'#f4f1e8','6':'#c9c3b5','=':'#a39d8f',
 'r':'#6b4330','R':'#4a2c22','+':'#8e5d3e','Y':'#f6c650','y':'#b07a24','O':'#a0673a','Q':'#6e4424',
 'A':'#a9bdd0','a':'#71879d','c':'#465a70','#':'#d7e4f0','V':'#16222f','L':'#7cf2ff',
 'U':'#8cc2f5','E':'#7fe08a','%':'#3fae5a','P':'#e6fbff','3':'#ff8a3d','4':'#ffe08a',
 '8':'#b07fe0','0':'#7a4fb8',
}

ALWAYS = {'f':'F','W':'M','i':'H','7':'N','9':'T','?':'Z','#':'A','+':'r'}
OUTER = {'F':'G','S':'s','s':'t','M':'m','m':'k','B':'b','b':'D','G':'g','g':'h','r':'R',
         'J':'j','j':'l','H':'K','K':'w','A':'a','a':'c','N':'u','u':'q','X':'x','T':'d',
         'Z':'z','z':'!','Y':'y','1':'2','O':'Q','U':'U','5':'6','6':'='}

def mirror_rows(L, y0, body):
    out = []
    for yy, l in enumerate(L):
        if len(l) == 20:
            out.append(list(l)); continue
        assert len(l) == 10, (y0 + yy, l)
        right = []
        for i, c in enumerate(reversed(l)):
            x = 10 + i
            c = ALWAYS.get(c, c)
            if x >= 15 or (body and x >= 13):
                c = OUTER.get(c, c)
            right.append(c)
        out.append(list(l) + right)
    return out

# ───────── 머리 (0~14행) ─────────
HEAD = {
 'fox': {
  'front': [
   "...oo.....","..ogfo....","..oFpfo...","..oFpfFooo","..oFFfffff",
   ".oFFffffff",".oFFFfffFF",".oFFFFFFFF",".oFFFFFFFF",".oSFFFFFFF",
   ".oSSFFeFFF",".oSSSSSSFn","oSSSSSSSSt",".osSSSSSSS","...oootttt"],
  'back': [
   "...oo.....","..ogfo....","..oFFfo...","..oFFfFooo","..oFFfffff",
   ".oFFffffff",".oFFFfffFF",".oFFFFFFFF",".oFFFFFFFF",".oFFFFFFFF",
   ".oFFFFFFFF",".oGFFFFFFF","oSGFFFFFFF",".oGGFFFFFF","...oooGGGG"],
  'blink': {'e':'G'},
 },
 'elf': {
  'front': [
   "..........","..........","..........","......oooo","....ooiiiH",
   "...oiiHHHH","..oiHHHHHH","o.oHHHHHHH","oJoHHKJJJJ",".oJHKJJJJJ",
   "..oHJJvJJJ","..oHJJJJJJ","..oHjJJJJl","..oHKjJJJJ","..oKoooooo"],
  'back': [
   "..........","..........","..........","......oooo","....ooiiiH",
   "...oiiHHHH","..oiHHHHHH","o.oHHHHHHH","oJoHHHHHHH",".oJHHHHHHH",
   "..oHHHHHHH","..oHHHHHHH","..oHKHHHHH","..oKHKHHHH","...oKKKKKK"],
  'blink': {'v':'j'},
 },
 'bot': {
  'front': [
   ".........o","........oR",".........k",".....ooooo","...ooAAWAA",
   "..oAAWAAAA","..oAAAAAAA",".oaAAAAAAA",".oaccccccc",".oacVVVVVV",
   "ocacVVLVVV",".oacVVLVVV",".oacVVVVVV",".oaacccccc","...ooocccc"],
  'back': [
   ".........o","........oR",".........k",".....ooooo","...ooAAWAA",
   "..oAAWAAAA","..oAAAAAAA",".oaAAAAAAA",".oaAAAAAAA",".oaAAAAAAA",
   "ocaAAAcccc",".oaAAAAAAA",".oaAAAcccc",".oaaAAAAAA","...ooocccc"],
  'blink': {'L':'V'}, 'blink_rows': [10],
 },
}


# ───────── 몸 (15~24행, 왼쪽 절반) ─────────
# 18~19행 2~5열 = 손, 20행 = 허리, 23행 = 다리, 24행 = 발 외곽선
BODY = {
 'claude_knight': {
  'front': ["...oMMMoBB","..oMWMMoBB","..ommmoBMW","..oGgoBBMM","..oggobBmm",
            "...ooorrrY",".....oBBBb",".....obBBb",".....oggo.",".....oooo."],
  'back':  ["...oMMMoxx","..oMWMMoXX","..ommmoXXX","..oGgoXXXX","..oggoXXXX",
            "...oooXXXX",".....oXXXX",".....oxxxx",".....oggo.",".....oooo."],
 },
 'claude_architect': {   # 초록 작업 재킷 + 셔츠·빨간 넥타이 + 공구 벨트 + 청바지
  'front': ["...o7NNo5X","..o7NNNo5X","..ouuuoN5x","..oGgoNNux","..oggouNNu",
            "...ooor+rY",".....oNubB",".....oubbb",".....oRRo.",".....oooo."],
  'back':  ["...o7NNNNN","..o7NNNNNN","..ouuuoNNN","..oGgoNNNu","..oggouNNu",
            "...ooor+rr",".....oNNNN",".....obbbb",".....oRRo.",".....oooo."],
 },
 'claude_scholar': {     # 청록 로브 + 금 V넥 트림 + 빨간 띠, 밑단 아래 발끝
  'front': ["...o9TToY5","..o9TTTdY5","..odddoTdY","..oGgoTTdY","..oggoTTdY",
            "...oooxXXX","....o9TTdY","...o9TTTdY","...oooggoo",".....oooo."],
  'back':  ["...o9TTTTT","..o9TTTTTT","..odddoTTT","..oGgoTTTd","..oggoTTTd",
            "...oooxXXX","....o9TTTd","...o9TTTTd","...oooggoo",".....oooo."],
 },
 'gemini_mage': {        # 종 모양 소매 + 금 소맷단 + 금 밑단
  'front': ["...o?ZZoYJ","..o?ZZzoYZ",".oYYYYyoYZ","..oJjoZzYZ","..ojjoZzYZ",
            "...oooyYY4","....o?ZzZZ","...oyYYYYY","...oooQQoo",".....oooo."],
  'back':  ["...o?ZZZZZ","..o?ZZzZZZ",".oYYYYyoZZ","..oJjoZzZZ","..ojjoZzZZ",
            "...oooyYYY","....o?ZzZZ","...oyYYYYY","...oooQQoo",".....oooo."],
 },
 'gemini_ranger': {      # 망토 어깨걸이 + 금 브로치 + 가죽 조끼(끈) + 벨트
  'front': ["...o7NNNuY","..o7NNNNuu","..ouuuuo+r","..oJjo+rr5","..ojjo+rrr",
            "...oooRRRY",".....ouNNu",".....oquuq",".....oRRo.",".....oooo."],
  'back':  ["...o7NNNNN","..o7NNNNNN","..ouuuoNNN","..oJjoNNNN","..ojjouNNN",
            "...ooouNNu",".....ouuuu",".....oqqqq",".....oRRo.",".....oooo."],
 },
 'gemini_alchemist': {   # 빨간 셔츠 + 크림 앞치마(멜빵) + 갈색 바지
  'front': ["...oXXXr55","..oXXXXr55","..oxxxor55","..oJjor555","..ojjo5555",
            "...oooR555",".....o5555",".....o6666",".....oRRo.",".....oooo."],
  'back':  ["...oXXXXXX","..oXXXXrXX","..oxxxoXrX","..oJjoXXXr","..ojjoXXXX",
            "...oooRR55",".....oQQQQ",".....oQQQQ",".....oRRo.",".....oooo."],
 },
 'codex_guardian': {     # 큰 어깨 돔 + 가슴 코어 + 금 벨트
  'front': [".oo##AAoAA","o#AAAAaoA#","occcccoAAc","..oAaoAacL","..oaaoaAcL",
            "...oooyYYY",".....oaAAa",".....occca",".....oaao.",".....oooo."],
  'back':  [".oo##AAoAA","o#AAAAaoAA","occcccoAAA","..oAaoAcca","..oaaoAcca",
            "...oooyYYY",".....oaAAa",".....occca",".....oaao.",".....oooo."],
 },
 'codex_gunner': {       # 가벼운 장갑 + 탄띠·스카프(소품) + 벨트
  'front': ["...oAAAoaA","..o#AAAoAA","..oaaaoaAA","..oAaoaAAA","..oaaoaaAa",
            "...ooorrrY",".....occca",".....oaccc",".....oaao.",".....oooo."],
  'back':  ["...oAAAoaA","..o#AAAoAA","..oaaaoaAA","..oAaoaAAA","..oaaoaaAa",
            "...oooYrYr",".....occca",".....oaccc",".....oaao.",".....oooo."],
 },
 'codex_mechanic': {     # 주황 멜빵바지 + 단추
  'front': ["...oAAAo1A","..o#AAAo1A","..oaaao1Y1","..oAao1111","..oaao1111",
            "...ooo1111",".....o1111",".....o1222",".....oQQo.",".....oooo."],
  'back':  ["...oAAAo1A","..o#AAAo1A","..oaaaoA1A","..oAao1111","..oaao1111",
            "...ooo1111",".....o1111",".....o1222",".....oQQo.",".....oooo."],
 },
}

# ───────── 모자 (v4 그대로) ─────────
HARDHAT = ["______oooo","____ooYYYY","___oYYWYYY","..oYYWYYYY","..oYYYYYYY",".oyyyyyyyy",".ooooooooo"]
WIZHAT  = [".........o","........oZ",".......oZZ","......oZZZ",".....oZZZZ","....oYYYYY",".oozzzzzzz","..oooooooo"]
GLASSES = [".....MMM..",".....M.MMM",".....MMM.."]
GOGGLE_F= [".....oo...","..oRoLLoRR",".....oo..."]
GOGGLE_B= ["..oRRRRRRR"]
HOOD_F  = ["......oooo","....ooNNNN","...oNNNNNN","..oNNNNNNN","o.oNNNNNNN",
           "...Nu.....","...Nu.....","...N......","...N......","...N......","...Nu.....","...u......"]
CAP     = ["__________","__________","__________",".....ooooo","...oo11111","..o1111111",".o22222222",".ooooooooo"]

OVER = {
 'claude_architect': {'front': [(0, HARDHAT)], 'back': [(0, HARDHAT)]},
 'claude_scholar':   {'front': [(9, GLASSES)]},
 'gemini_mage':      {'front': [(0, WIZHAT)], 'back': [(0, WIZHAT)]},
 'gemini_ranger':    {'front': [(3, HOOD_F)], 'hood_back': True},
 'gemini_alchemist': {'front': [(5, GOGGLE_F)], 'back': [(6, GOGGLE_B)]},
 'codex_mechanic':   {'front': [(0, CAP)], 'back': [(0, CAP)]},
}

# ───────── 소품 ─────────
# (행, 시작열, 문자열): '.' 건너뜀, '_' 지움
def sword_down(hx, hy):
    return [(hy+2,hx-2,"ooyoo"),(hy+3,hx-2,"oYYyo"),(hy+4,hx-1,"oWo"),(hy+5,hx-1,"oMo"),(hy+6,hx,"o")]
def sword_up(hx, hy):
    return [(hy-1,hx-2,"ooyoo"),(hy-2,hx-2,"oYYyo"),(hy-3,hx-1,"oWo"),(hy-4,hx-1,"oMo"),(hy-5,hx-1,"oWo"),(hy-6,hx,"o")]
def sword_left(hx, hy):
    return [(hy-2,hx-2,"o"),(hy-1,hx-7,".ooooYo"),(hy,hx-8,"oWWMMmYy"),(hy+1,hx-7,".ooooyo"),(hy+2,hx-2,"o")]

def roll_down(hx, hy):    # 둘둘 만 설계도(파랑+흰 선), 손 아래로
    return [(hy+2,hx-1,"oUPo"),(hy+3,hx-1,"oUUo"),(hy+4,hx-1,"oPUo"),(hy+5,hx-1,"oUUo"),(hy+6,hx-1,"obbo"),(hy+7,hx,"oo")]
TAPE = [(19,12,"ooo"),(20,12,"oYy"),(21,12,"ooo")]

def book_side(hx, hy):    # 옆구리에 든 책(왼쪽 가장자리 = 책장)
    x = hx - 4
    return [(hy,x,"oooooo"),(hy+1,x,"o5xXXo"),(hy+2,x,"o5xYXo"),(hy+3,x,"o5xXXo"),(hy+4,x,"o5xXXo"),(hy+5,x,"oooooo")]
SASH_KNOT = [(20,12,"oXo"),(21,12,"oxo"),(22,13,"o")]

def staff(sx, top, bottom, gem='L', core='P'):
    s = [(top,sx,"o"),(top+1,sx-1,"o"+gem+"o"),(top+2,sx-2,"o"+gem+core+gem+"o"),(top+3,sx-1,"o"+gem+"o"),
         (top+4,sx-2,"oyYyo")]
    s += [(y,sx-1,"oOo") for y in range(top+5, bottom)]
    s += [(bottom,sx-1,"ooo")]
    return s

def flask(hx, hy, liq='E', dark='%'):
    L, D = liq, dark
    return [(hy+2,hx-1,"oPo"),(hy+3,hx-2,"oP"+L+"Po"),(hy+4,hx-3,"oP"+L+"4"+L+L+"o"),(hy+5,hx-3,"o"+L*5+"o"),
            (hy+6,hx-3,"o"+D+L*3+D+"o"),(hy+7,hx-2,"ooooo")]
POCKET_TUBE = [(17,12,"oPo"),(18,12,"oXo"),(19,11,"o=6=o"),(20,11,"o666o"),(21,11,"ooooo")]

def shield(x, y, rim='M', field='X'):
    r = rim
    return [(y,x,".ooooo."),(y+1,x,"o"+r*4+"mo"),(y+2,x,"o"+r+field*3+"xo"),(y+3,x,"o"+r+field+"Y"+field+"xo"),
            (y+4,x,"o"+r+"YWYxo"),(y+5,x,"o"+r+field+"Y"+field+"xo"),(y+6,x,"o"+r+field*3+"xo"),
            (y+7,x,".omxmo."),(y+8,x,"..omo.."),(y+9,x,"...o...")]

def blaster_down(hx, hy):
    return [(hy+2,hx-2,"oMkko"),(hy+3,hx-2,"oMLko"),(hy+4,hx-2,"okkko"),(hy+5,hx-1,"oVo"),(hy+6,hx-1,"o3o"),(hy+7,hx,"o")]
def blaster_left(hx, hy):
    return [(hy-2,hx-5,"ooooo"),(hy-1,hx-7,"ooMMMMko"),(hy,hx-8,"oVkkkLkk"),(hy+1,hx-7,"ookkkkko"),(hy+2,hx-3,"okko"),(hy+3,hx-3,"oooo")]
def blaster_up(hx, hy):
    return [(hy-6,hx,"o"),(hy-5,hx-1,"oVo"),(hy-4,hx-1,"oko"),(hy-3,hx-2,"oMko"),(hy-2,hx-2,"oMkko"),(hy-1,hx-1,"okko")]
SCARF = [(15,8,"XXXX"),(16,8,"xXXx"),(17,7,"oXo"),(18,7,"oXo"),(19,7,"oxo"),(20,8,"o")]
BANDO = [(16,12,"rr"),(17,11,"rY"),(18,10,"rY"),(19,9,"rY"),(20,8,"r")]

def wrench_down(hx, hy):
    return [(hy+2,hx-1,"oMo"),(hy+3,hx-1,"omo"),(hy+4,hx-1,"omo"),(hy+5,hx-2,"oMmMo"),(hy+6,hx-2,"oMoMo"),(hy+7,hx-2,"oo.oo")]
def wrench_up(hx, hy):
    return [(hy-1,hx-1,"oMo"),(hy-2,hx-1,"omo"),(hy-3,hx-1,"omo"),(hy-4,hx-2,"oMmMo"),(hy-5,hx-2,"oMoMo"),(hy-6,hx-2,"oo.oo")]
def wrench_left(hx, hy):
    return [(hy-2,hx-7,"oo"),(hy-1,hx-8,"oMooooo"),(hy,hx-8,"..mmmmM"),(hy+1,hx-8,"oMooooo"),(hy+2,hx-7,"oo")]
SCREWDRIVER = [(16,12,"oXo"),(17,12,"oxo"),(18,11,"o222o"),(19,11,"o121o"),(20,11,"ooooo")]

TAIL_F= [(20,16,"oo"),(21,15,"oFGo"),(22,15,"FFGo"),(23,15,"SSso"),(24,15,"ooo")]
TAIL_B= [(19,8,"oFFo"),(20,7,"oFfFGo"),(21,7,"oFFFGo"),(22,7,"oFFGGo"),(23,8,"oSso"),(24,8,"oooo")]
QUIVER_F = [(11,18,"oo"),(12,18,"Xo"),(13,18,"xo"),(14,18,"Oo"),(15,18,"Qo"),(16,18,"o")]
QUIVER_B = [(10,12,"ooo"),(11,11,"oXxXo"),(12,11,"oXxXo"),(13,11,"oOOQo"),(14,11,"oOQQo"),(15,11,"oYYyo"),
            (16,11,"oOQQo"),(17,11,"oOQQo"),(18,11,"ooooo")]

# 클래스별 기본 소품. lhand = 왼손을 몸에서 떼어 다른 자리로 (소품 쥔 위치)
SPEC = {
 'claude_knight':    {'items': sword_down(3,18), 'grip': True},
 'claude_architect': {'items': roll_down(3,18) + TAPE, 'grip': True},
 'claude_scholar':   {'items': book_side(3,18) + SASH_KNOT, 'grip': True},
 'gemini_mage':      {'items': staff(-1, 5, 24), 'lhand': (-1, 18)},
 'gemini_ranger':    {'items': QUIVER_F, 'bow': True, 'lhand': (-3, 17), 'back_extra': QUIVER_B, 'back_skip': QUIVER_F},
 'gemini_alchemist': {'items': flask(3,18) + POCKET_TUBE, 'grip': True, 'back_skip': POCKET_TUBE},
 'codex_guardian':   {'items': shield(-2, 15)},
 'codex_gunner':     {'items': SCARF + BANDO + blaster_down(3,18), 'grip': True, 'back_skip': SCARF + BANDO},
 'codex_mechanic':   {'items': SCREWDRIVER + wrench_down(3,18), 'grip': True, 'back_skip': SCREWDRIVER},
}

CLASSES = [
 ('claude_architect','fox','설계사'),('claude_knight','fox','기사'),('claude_scholar','fox','학자'),
 ('gemini_mage','elf','마법사'),('gemini_ranger','elf','레인저'),('gemini_alchemist','elf','연금술사'),
 ('codex_guardian','bot','수호자'),('codex_gunner','bot','총잡이'),('codex_mechanic','bot','정비사'),
]
FRAMES = ["down","down_walk1","down_walk2","down_blink","down_sit","up","up_walk1","up_walk2","up_sit","down_sit_blink",
          "idle1","idle2","act1","act2","act3","act4","cheer1","cheer2","sleep1","sleep2",
          "side","side_blink","side_walk1","side_walk2","side_walk3","side_walk4",
          "side_up","side_up_walk1","side_up_walk2","side_up_walk3","side_up_walk4"]
FW, FH, OX, OY = 36, 36, 8, 5
FOOT = [OX + 10, 24 + OY]
LEGS = [(5 + OX, 9 + OX), (11 + OX, 15 + OX)]
LEG_ROW = 23 + OY
HANDC = {'fox': ('G','g','h'), 'elf': ('J','j','l'), 'bot': ('A','a','c')}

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

def stamp_items(G, items, flip=False, skip=(), dy=0):
    skip = list(skip)
    for it in items:
        if it in skip: continue
        y, x0, s = it
        for i, c in enumerate(s):
            if c == '.': continue
            x = x0 + i
            if flip: x = 19 - x
            put(G, x, y + dy, '.' if c == '_' else c)

def hand(G, x, y, race, right=False, top=True):
    c1, c2, c3 = HANDC[race]
    inner = [[c2, c3], [c3, c3]] if right else [[c1, c2], [c2, c2]]
    ring = [(x-1,y),(x-1,y+1),(x+2,y),(x+2,y+1),(x,y+2),(x+1,y+2)]
    if top: ring += [(x,y-1),(x+1,y-1)]
    for p in ring: put(G, p[0], p[1], 'o')
    for j in range(2):
        for i in range(2): put(G, x+i, y+j, inner[j][i])

def grip(G, race, dy=0, x=3):
    """소품 위에 기본 자리 왼손을 다시 찍는다 (쥔 모양)."""
    c1, c2, _ = HANDC[race]
    for (px, py, c) in [(x-1,18,'o'),(x-1,19,'o'),(x+2,18,'o'),(x+2,19,'o'),(x,18,c1),(x+1,18,c2),(x,19,c2),(x+1,19,c2)]:
        put(G, px, py + dy, c)

def remove_hand(G, side, dy=0):
    xs = range(0, 5) if side == 'L' else range(15, 20)
    for x in xs:
        above = get(G, x, 17 + dy)
        put(G, x, 18 + dy, 'o' if above not in '.o' else '.')
        put(G, x, 19 + dy, '.')
        if get(G, x, 21 + dy) == '.' and get(G, x, 20 + dy) == 'o': put(G, x, 20 + dy, '.')
    # 몸통 옆 외곽선 보강
    cx = 5 if side == 'L' else 14
    for y in (18, 19):
        if get(G, cx, y + dy) == '.': put(G, cx, y + dy, 'o')

def outlined(rows):
    h, w = len(rows), max(len(r) for r in rows)
    g = [['.'] * (w + 2) for _ in range(h + 2)]
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.': g[y+1][x+1] = c
    out = [row[:] for row in g]
    for y in range(h + 2):
        for x in range(w + 2):
            if g[y][x] != '.': continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h + 2 and 0 <= xx < w + 2 and g[yy][xx] not in '.o':
                        if abs(dx) + abs(dy) == 1: out[y][x] = 'o'
    return [''.join(r) for r in out]

def spr(G, x, y, rows, outline=False):
    if outline: rows = outlined(rows); x -= 1; y -= 1
    for j, r in enumerate(rows):
        for i, c in enumerate(r):
            if c == '.': continue
            put(G, x + i, y + j, '.' if c == '_' else c)

def pix(G, pts, c):
    for (x, y) in pts: put(G, x, y, c)

def line(x0, y0, x1, y1):
    pts = []
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        pts.append((x0, y0))
        if x0 == x1 and y0 == y1: break
        e2 = 2 * err
        if e2 >= dy: err += dy; x0 += sx
        if e2 <= dx: err += dx; y0 += sy
    return pts

# 활: 위·아래 끝(행), 손잡이 열, 시위가 당겨지는 점(없으면 곧은 시위)
BOW_BULGE = [0,1,1,2,2,3,3,3,3,3,2,2,1,1,0]   # 15행 기준 활대 휨
def bow(G, top, gx, pull=None):
    n = len(BOW_BULGE)
    limb = [(gx + 3 - BOW_BULGE[i], top + i) for i in range(n)]
    for (x, y) in limb:
        put(G, x - 1, y, 'o')
    tip_t, tip_b = (gx + 3, top - 1), (gx + 3, top + n)
    if pull is None:
        pix(G, [(gx + 3, y) for y in range(top, top + n)], '6')
    else:
        pix(G, line(gx + 3, top, pull[0], pull[1]), '6')
        pix(G, line(gx + 3, top + n - 1, pull[0], pull[1]), '6')
    for i, (x, y) in enumerate(limb):
        put(G, x, y, 'O' if i < n // 2 else 'Q')
        if get(G, x + 1, y) == '.': put(G, x + 1, y, 'o')
    put(G, *tip_t, 'o'); put(G, *tip_b, 'o')

STAR_S = [".P.","PWP",".P."]
STAR_L = ["..P..","..P..","PPWPP","..P..","..P.."]
STAR_Y = [".4.","4W4",".4."]
ZZ_S = ["PPP","..P",".P.","PPP"]
ZZ_L = ["PPPP","...P","..P.",".P..","PPPP"]
BANG = ["Y","Y","Y",".","Y"]

def compose(key, race, view, blink=False, bob=0, items=True, remove=(), dx=0, tail=True):
    G = blank()
    head = [list(r) for r in mirror_rows(HEAD[race][view], 0, False)]
    if blink:
        rows = HEAD[race].get('blink_rows')
        for y, r in enumerate(head):
            if rows and y not in rows: continue
            for x, c in enumerate(r):
                if c in HEAD[race]['blink']: r[x] = HEAD[race]['blink'][c]
    if view == 'back' and OVER.get(key, {}).get('hood_back'):
        hmap = {'H':'N','K':'u','i':'N','w':'q'}
        head = [[hmap.get(c, c) if y >= 3 else c for c in r] for y, r in enumerate(head)]
    body = mirror_rows(BODY[key][view], 15, True)
    sp = SPEC.get(key, {})
    stamp_rows(G, body[6:], 21)
    stamp_rows(G, body[:6], 15 + bob)
    stamp_rows(G, head, bob)
    for (y0, L) in OVER.get(key, {}).get(view, []):
        stamp_rows(G, mirror_rows(L, y0, False), y0 + bob)
    if view == 'back': stamp_items(G, sp.get('back_extra', []), dy=bob)
    if race == 'fox' and tail:
        stamp_items(G, TAIL_F if view == 'front' else TAIL_B)
    flip = view == 'back'
    for side in remove:
        remove_hand(G, side if not flip else {'L':'R','R':'L'}[side], bob)
    if items:
        lh = sp.get('lhand') if (not flip or not sp.get('bow')) else None
        if lh:
            remove_hand(G, 'R' if flip else 'L', bob)
        if sp.get('bow') and not flip:
            bow(G, 11 + bob, -2)
        stamp_items(G, sp.get('items', []), flip=flip, skip=sp.get('back_skip', []) if flip else (), dy=bob)
        if lh:
            hx = lh[0] if not flip else 18 - lh[0]
            hand(G, hx, lh[1] + bob, race, right=flip)
        elif sp.get('grip'):
            grip(G, race, bob, x=3 if not flip else 15)
    return G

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
    outl  = {i: [G[LEG_ROW + 1][x] for x in range(a, b)] for i, (a, b) in enumerate(LEGS)}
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

def jump(G, h):
    """몸 전체를 h칸 띄우고 발밑 그림자 자리는 비운다."""
    return shift(G, -h)

# ───────── 클래스별 작업 모션 (4프레임) ─────────
def C(key, race, **kw):
    kw.setdefault('items', False)
    return compose(key, race, 'front', **kw)

def act_knight(k, r):
    A = []
    g = C(k, r, remove=('L',)); hand(g, -3, 11, r); stamp_items(g, sword_up(-3, 11)); A.append(g)   # 치켜들기
    g = C(k, r, remove=('L',))                                                                    # 베기 + 궤적
    pix(g, [(0,4),(-1,5),(-2,6),(-3,7),(-4,8),(-5,9),(-6,10),(-6,11),(-7,12),(-7,13),(-7,14),(-7,15)], 'W')
    pix(g, [(0,5),(-1,6),(-2,7),(-3,8),(-4,9),(-5,10),(-5,11),(-6,12),(-6,13),(-6,14),(-6,15)], 'U')
    stamp_items(g, sword_left(0, 17)); hand(g, 0, 17, r); A.append(g)
    g = C(k, r, remove=('L',), bob=1)                                                             # 내려 벤 뒤
    pix(g, [(-7,17),(-6,19),(-5,21)], 'U'); pix(g, [(-6,17),(-5,19)], 'P')
    hand(g, 1, 20, r); stamp_items(g, sword_down(1, 20)); hand(g, 1, 20, r); A.append(g)
    g = C(k, r, items=True); spr(g, -2, 21, STAR_S, outline=True); A.append(g)                   # 자세 복귀 + 칼날 반짝
    return A

PLAN = ["PPPPPPPPPPPPPPPP","PUUUUPUUUUUUUUUP","PUUUUUUUUUPPUPPP","PPPPPPPPPPPPPPPP"]
def sheet(g):
    spr(g, 0, 15, ["oooooooooooooooooooo","obbbbbbbbbbbbbbbbbbo"] + ["oU" + p + "Uo" for p in PLAN] +
                  ["obbbbbbbbbbbbbbbbbbo","oooooooooooooooooooo"])

def act_architect(k, r):
    A = []
    g = C(k, r, remove=('L','R'))                                                                 # 말린 도면을 가슴 앞에
    spr(g, 0, 17, [".oooooooooooooooooo.","obUPUUUUUUUUUUUUPUbo","obUUUUUUUUUUUUUUUUbo",".oooooooooooooooooo."])
    hand(g, 3, 18, r); hand(g, 15, 18, r, right=True); A.append(g)
    g = C(k, r, remove=('L','R')); sheet(g); hand(g, -1, 16, r); hand(g, 19, 16, r, right=True); A.append(g)   # 펼치기
    g = C(k, r, remove=('L','R')); sheet(g)                                                       # 빨간 펜으로 표시
    pix(g, [(5,19),(6,19),(7,19),(8,19)], 'X')
    hand(g, -1, 16, r)
    spr(g, 9, 16, ["..Y","3Y."], outline=True); hand(g, 11, 14, r, right=True); A.append(g)
    g = C(k, r, remove=('L','R')); sheet(g)                                                       # 체크 + 반짝
    pix(g, [(5,19),(6,19),(7,19),(8,19)], 'X')
    pix(g, [(11,18),(12,19),(13,18),(14,17)], 'E'); pix(g, [(12,20)], '%')
    hand(g, -1, 16, r); hand(g, 19, 16, r, right=True)
    spr(g, 20, 3, STAR_Y, outline=True); A.append(g)
    return A

BOOK_OPEN = [".oooooooooooooo.","o555556oo655555o","o5====6oo6====5o","o555556oo655555o",
             "o5===56oo65===5o","oXXXXXXooXXXXXXo",".oooooooooooooo."]
def act_scholar(k, r):
    A = []
    def base():
        g = C(k, r, remove=('L','R')); spr(g, 2, 17, BOOK_OPEN); return g
    g = base(); hand(g, 0, 19, r); hand(g, 18, 19, r, right=True); A.append(g)                  # 펼쳐 읽기
    g = base(); spr(g, 10, 13, ["..oooo","..o556o",".o5556o","o5556o.","o56o..."])            # 오른쪽 장 넘김
    spr(g, 11, 18, ["555555","5====5"]); hand(g, 0, 19, r); hand(g, 18, 18, r, right=True); A.append(g)
    g = base(); spr(g, 4, 13, ["oooo..","o655o..","o6555o.",".o6555o","...o65o"])               # 왼쪽으로 넘어감
    spr(g, 3, 18, ["555555","5====5"]); hand(g, 0, 18, r); hand(g, 18, 19, r, right=True); A.append(g)
    g = base(); hand(g, 0, 19, r); hand(g, 18, 19, r, right=True)                               # 깨달음
    spr(g, 21, -4, BANG, outline=True); spr(g, 17, -2, [".4.","4W4",".4."]); A.append(g)
    return A

def act_mage(k, r):
    A = []
    g = C(k, r, remove=('L',)); stamp_items(g, staff(-1, -3, 17, gem='P', core='W')); hand(g, -1, 11, r)   # 지팡이 들기
    pix(g, [(-4,-2),(2,-2),(-1,-5)], 'L'); A.append(g)
    g = C(k, r, remove=('L','R')); stamp_items(g, staff(-1, -3, 17, gem='P', core='W')); hand(g, -1, 11, r)  # 오른손 마력 구슬
    hand(g, 18, 15, r, right=True); spr(g, 20, 11, [".LL.","LPWL","LPPL",".LL."], outline=True)
    pix(g, [(-4,-2),(2,-2)], 'L'); A.append(g)
    g = C(k, r, remove=('L','R')); stamp_items(g, staff(-1, -3, 17, gem='W', core='W')); hand(g, -1, 11, r)  # 터지는 별
    hand(g, 18, 13, r, right=True)
    spr(g, -6, -4, STAR_L); spr(g, 22, 6, STAR_L); spr(g, 23, 15, STAR_S); spr(g, 14, -4, STAR_S); spr(g, -7, 7, STAR_S)
    A.append(g)
    g = C(k, r, items=True, bob=1); pix(g, [(23,9),(-6,3),(20,-1)], 'L'); pix(g, [(22,14),(-5,9)], 'P'); A.append(g)
    return A

def act_ranger(k, r):
    A = []
    def aim(pull, arrow):
        g = C(k, r, remove=('L','R')); stamp_items(g, QUIVER_F)
        bow(g, 11, -3, pull)
        if arrow:
            ax = pull[0]
            pix(g, [(x, 18) for x in range(-3, ax)], 'O'); pix(g, [(-4,18)], 'M'); pix(g, [(-5,18)], 'o')
            pix(g, [(-4,17),(-4,19)], 'o'); pix(g, [(ax-2,17),(ax-2,19),(ax-1,17),(ax-1,19)], 'X')
        hand(g, -4, 17, r)
        return g
    g = aim((6, 18), True); hand(g, 6, 18, r, right=True); A.append(g)          # 시위 걸기
    g = aim((10, 18), True); hand(g, 10, 18, r, right=True); A.append(g)        # 끝까지 당김
    g = aim(None, False); hand(g, 14, 12, r, right=True)                         # 발사
    pix(g, [(-8,18),(-7,18)], 'W'); pix(g, [(-8,16),(-8,20)], 'P'); pix(g, [(2,15),(2,21)], 'P'); A.append(g)
    g = C(k, r, items=True, bob=1); A.append(g)                                   # 복귀
    return A

def act_alchemist(k, r):
    A = []
    g = C(k, r, remove=('L',)); stamp_items(g, POCKET_TUBE); stamp_items(g, flask(-3, 9)); hand(g, -3, 9, r)
    pix(g, [(0,8),(1,6)], 'E'); A.append(g)                                       # 들어 올리기
    g = C(k, r, remove=('L',)); stamp_items(g, POCKET_TUBE); stamp_items(g, flask(-2, 8)); hand(g, -2, 8, r)
    pix(g, [(-6,11),(-6,13),(3,11),(3,13)], 'P'); spr(g, 1, 4, ["E"], outline=True); spr(g, -1, 1, ["EE","EE"], outline=True)
    A.append(g)                                                                    # 흔들기 + 거품
    g = C(k, r, remove=('L',)); stamp_items(g, POCKET_TUBE); stamp_items(g, flask(-3, 9, liq='8', dark='0')); hand(g, -3, 9, r)
    spr(g, -1, 2, ["8"], outline=True); spr(g, 2, 5, ["88","88"], outline=True); pix(g, [(-7,10),(2,9)], '4')
    A.append(g)                                                                    # 색 변화
    g = C(k, r, items=True)
    spr(g, -7, 9, [".55..","5665.","566655","=6665=",".====."], outline=True); A.append(g)   # 펑
    return A

def act_guardian(k, r):
    A = []
    g = C(k, r, remove=('L',)); stamp_items(g, shield(6, 14)); A.append(g)                       # 방패 앞으로
    g = C(k, r, remove=('L',), bob=1); stamp_items(g, shield(6, 15))
    pix(g, [(4,16),(3,15),(15,16),(16,15),(4,22),(15,22)], '4'); pix(g, [(2,14),(17,14),(3,23),(16,23)], 'W'); A.append(g)   # 막기
    g = C(k, r, remove=('L',)); stamp_items(g, shield(6, 14, rim='L'))
    pix(g, [(4,y) for y in (16,18,20)] + [(14,y) for y in (17,19,21)] + [(6,24),(9,25),(12,24)], 'L'); A.append(g)   # 방어막
    g = C(k, r, items=True, bob=1); spr(g, -5, 13, STAR_S); A.append(g)
    return A

def act_gunner(k, r):
    A = []
    def aim(hx, hy):
        g = C(k, r, remove=('L',)); stamp_items(g, SCARF + BANDO); stamp_items(g, blaster_left(hx, hy)); hand(g, hx, hy, r); return g
    g = aim(2, 16); A.append(g)                                                                   # 조준
    g = aim(2, 16); spr(g, -8, 13, ["..4..",".434.","4WW3.",".434.","..4.."]); A.append(g)   # 발사
    g = aim(3, 15); spr(g, -6, 11, [".6.","6=6"], outline=True); pix(g, [(-1,21)], 'Y'); pix(g, [(0,23)], 'y'); A.append(g)   # 반동
    g = C(k, r, remove=('L',)); stamp_items(g, SCARF + BANDO); stamp_items(g, blaster_up(-1, 13)); hand(g, -1, 13, r)
    pix(g, [(0,5),(1,4),(0,3)], '6'); A.append(g)                                                 # 총구 위로
    return A

def act_mechanic(k, r):
    A = []
    g = C(k, r, remove=('L',)); stamp_items(g, SCREWDRIVER); stamp_items(g, wrench_up(-2, 10)); hand(g, -2, 10, r); A.append(g)
    g = C(k, r, remove=('L',), bob=1); stamp_items(g, SCREWDRIVER); stamp_items(g, wrench_left(1, 19)); hand(g, 1, 19, r)
    pix(g, [(-7,16),(-5,22)], '4'); pix(g, [(-8,15),(-4,23),(-8,21)], 'W'); pix(g, [(-6,22)], 'Y'); A.append(g)
    g = C(k, r, items=True); pix(g, [(-2,22),(-2,24),(6,22),(6,24)], 'P'); pix(g, [(-1,26),(5,26)], 'P'); A.append(g)
    g = C(k, r, items=True, bob=1); spr(g, -3, 21, STAR_Y, outline=True); A.append(g)
    return A

ACTIONS = {
 'claude_knight': act_knight, 'claude_architect': act_architect, 'claude_scholar': act_scholar,
 'gemini_mage': act_mage, 'gemini_ranger': act_ranger, 'gemini_alchemist': act_alchemist,
 'codex_guardian': act_guardian, 'codex_gunner': act_gunner, 'codex_mechanic': act_mechanic,
}


def common_frames(key, race):
    sp = SPEC.get(key, {})
    fr = {}
    fr['idle1'] = compose(key, race, 'front')
    fr['idle2'] = compose(key, race, 'front', bob=1)
    # 환호: 빈 오른손 번쩍 + 점프
    c1 = compose(key, race, 'front', remove=('R',))
    hand(c1, 18, 9, race)
    spr(c1, 21, 5, STAR_Y, outline=True)
    fr['cheer1'] = jump(c1, 2)
    c2 = compose(key, race, 'front', bob=1, remove=('R',))
    hand(c2, 18, 12, race)
    fr['cheer2'] = c2
    # 졸기: 눈 감고 숨쉬기 + Z
    s1 = compose(key, race, 'front', blink=True)
    spr(s1, 20, -1, ZZ_S, outline=True)
    s2 = compose(key, race, 'front', blink=True, bob=1)
    spr(s2, 21, -5, ZZ_L, outline=True)
    spr(s2, 19, 1, ZZ_S, outline=True)
    fr['sleep1'], fr['sleep2'] = s1, s2
    return fr

# ───────── 옆모습 (오른쪽 보기, 왼쪽은 게임에서 뒤집기) ─────────
# 얼굴 규칙은 앞모습과 같다: 눈 1칸, 같은 팔레트·외곽선. 머리 0~14행, 몸 15~20행, 다리 21~24행.
SIDE_HEAD = {
 'fox': [
  "........oo...........",
  ".......ogfo..........",
  "......oFpffo.........",
  ".....oFFpfFFoooo.....",
  "....oFFFFfffffffoo...",
  "...oGFFFFfffffffFFo..",
  "...oGFFFFFfffFFFFFFo.",
  "..oGFFFFFFFFFFFFFFFo.",
  "..oGFFFFFFFFFFFFFFFFo",
  "..oGGFFFFFFFFFFFFFFFo",
  "..oGGFFFFFFFFFeFFFFFFoo",
  "..oGGGFFFFFSSSSSSSSSSSno",
  "...oGGFFSSSSSSSSSSSSSoo.",
  "....ohGsSSSSSSSSSSsoo...",
  "......ooootttttoo.......",
 ],
 'elf': [
  "....................",
  "....................",
  "....................",
  "........oooooo......",
  "......ooiiiiHHoo....",
  ".....oiiHHHHHHHHo...",
  "....oiHHHHHHHHHHHo..",
  "...oiHHHHHHHHHHHHHo.",
  "...oHHHHHHHHHHHHHKo.",
  "..oHHHHHHHHHHKJJJJo.",
  "..oHHHHHHHHHKJJJvJo.",
  "..oHHHHHHHHHKJJJJJjo",
  "..oKHHHHHHHHKjJJJJo.",
  "..oKKHHHHHHHKojJJo..",
  "...oKKKKKKKKoooooo..",
 ],
 'bot': [
  ".........oo.........",
  "........oRRo........",
  ".........kk.........",
  "......oooooooo......",
  "....ooAAWWAAAAoo....",
  "...oAAWAAAAAAAAAo...",
  "..oAAWAAAAAAAAAAAo..",
  "..oaAAAAAAAAAAAAAAo.",
  ".oaAAAAAAAAAAcccccco",
  ".oaAAAAAAAAAacVVVVVco",
  "ocaAAccccAAAacVVVLVco",
  ".oaAAAAAAAAAacVVVLVco",
  ".oaAAccccAAAacVVVVVco",
  ".oaaAAAAAAAAaaccccccoo",
  "...oooccccccccoooooo..",
 ],
}
SIDE_BLINK = {'fox': {'e': 'G'}, 'elf': {'v': 'j'}, 'bot': {'L': 'V'}}

S_HARDHAT = ["____oooooo_______", "__ooYYYYYYoo_____", "_oYYWWYYYYYYo____", "oYYWYYYYYYYYYo___",
             "oYYYYYYYYYYYYYo__", "oyyyyyyyyyyyyyyyyo", "ooooooooooooooooooo"]
S_WIZHAT = ["........o..........", ".......oZo.........", "........oZZo.......", "........oZZZo......",
            ".......oZZZZZo.....", "......oYYYYYYYo....", "..oozzzzzzzzzzzzzoo", "...ooooooooooooooo."]
S_GLASS  = [(9, 13, "MMM"), (10, 9, "mmmmM"), (10, 15, "M"), (11, 13, "MMM")]
S_GOGGLE = [(5, 15, "oo"), (6, 3, "oRRRRRRRRRRRoLLo"), (7, 15, "oo")]
S_CAP    = ["__________________", "__________________", "__________________", "......oooooooo____",
            "....oo11111111oo__", "...o111111111111o_", "..o2222222222222222o", "..ooooooooooooooooo"]

SIDE_HAT = {
 'claude_architect': (1, S_HARDHAT, 1), 'gemini_mage': (0, S_WIZHAT, 1), 'codex_mechanic': (0, S_CAP, 0),
}

# 몸통 15~20행 (4열부터, 외곽선 포함 11칸). 앞 = 오른쪽.
SIDE_TORSO = {
 'claude_knight':    ["obBBBMMWMMo","obBBMMWMMmo","obBBMMMMMmo","obBBBMMMmmo","obbBBBBBBbo","orrrrrrrYyo"],
 'claude_architect': ["ou7NNNNN5Xo","ou7NNNNN5Xo","ouNNNNNN5Xo","ouNNNNNNNxo","ouuNNNNNNNo","or+rrrrrrYo"],
 'claude_scholar':   ["odT9TTTTTYo","odTTTTTTTYo","odTTTTTTTYo","odTTTTTTTYo","oxXXXXXXXXo","odTTTTTTTYo"],
 'gemini_mage':      ["ozZ?ZZZZZZo","ozZZZZZZZZo","ozZZZZZZZZo","ozZZZZZZZZo","ozzZZZZZZZo","oyYYYYYY4Yo"],
 'gemini_ranger':    ["ouN7NNNNNNo","ouuNNNNNNuo","oRrr+rrr5ro","oRrr+rrr5ro","oRrrr+rrrro","oRRRRRRRYyo"],
 'gemini_alchemist': ["oxXXXXXX55o","oxXXXXXr55o","oxXXXXr555o","oxXXXXr555o","oxXXXXr556o","oRRRRRR556o"],
 'codex_guardian':   ["ocaAAAAAA#o","ocaAAAAAALo","ocaAAAAAALo","ocaaAAAAAAo","occaaAAAAao","oyYYYYYYYyo"],
 'codex_gunner':     ["oaAAAAXXXXo","oaAAAAAYrAo","oaAAAAYrAAo","oaAAAYrAAao","oaaAYraaaao","orrrrrrrYyo"],
 'codex_mechanic':   ["oaAAAAAA1Ao","oaAAAAA11Yo","o221111111o","o221111111o","o222111111o","o222111111o"],
}
SIDE_COL = {
 'claude_knight':    dict(p=('B','b'), b=('g','h'), s=('M','m','m')),
 'claude_architect': dict(p=('b','D'), b=('R','h'), s=('N','u','u')),
 'claude_scholar':   dict(robe=('T','d','Y'), b=('g','h'), s=('T','d','Y')),
 'gemini_mage':      dict(robe=('Z','z','Y'), b=('Q','R'), s=('Z','z','Y')),
 'gemini_ranger':    dict(p=('N','u'), b=('R','h'), s=('N','u','u')),
 'gemini_alchemist': dict(p=('Q','R'), b=('R','h'), s=('X','x','x')),
 'codex_guardian':   dict(p=('A','c'), b=('a','c'), s=('A','a','a')),
 'codex_gunner':     dict(p=('c','V'), b=('a','c'), s=('A','a','a')),
 'codex_mechanic':   dict(p=('1','2'), b=('Q','R'), s=('A','a','a')),
}

S_EAR = ["J...", "JJ..", ".JJj", "..jJj", "....l"]   # 엘프 귀: 뒤쪽 위로 뾰족
S_TAIL = [".FFF.", "FFFFG", "SFFGG", "SsG.."]
S_QUIVER = [(10, 2, "oXo"), (11, 1, "oXxXo"), (12, 1, "oOOQo"), (13, 1, "oOQQo"), (14, 1, "oYYyo"),
            (15, 1, "oOQQo"), (16, 1, "oOQQo"), (17, 1, "ooooo")]
S_SCARF_TAIL = [(15, 3, "XX"), (16, 2, "xX")]
# 허리·등에 다는 소품 (걷는 다리를 가리지 않게). 몸통 위, 팔 아래에 찍는다.
S_BACK_ITEMS = {
 'claude_knight':    [(18, 5, "oYo"), (19, 3, "oyYYyo"), (20, 3, "oooooo"), (21, 3, "obo"), (22, 2, "obo"), (23, 1, "obo"), (24, 1, "oo")],
 'claude_architect': [(17, 2, "oooooooooooo"), (18, 1, "obUPUUUUUPUbo"), (19, 2, "oooooooooooo")],
 'claude_scholar':   [(16, 5, "oooooo"), (17, 5, "o55xXo"), (18, 5, "o55xYo"), (19, 5, "o55xXo"), (20, 5, "o55xXo"), (21, 5, "oooooo")],
 'gemini_alchemist': [(18, 3, "oPo"), (19, 2, "oPEPo"), (20, 2, "oE4Eo"), (21, 2, "o%E%o"), (22, 3, "ooo")],
 'codex_gunner':     [(19, 2, "ooooo"), (20, 2, "oMkko"), (21, 2, "orrko"), (22, 2, "orRro"), (23, 3, "ooo")],
 'codex_mechanic':   [(16, 2, "oo.oo"), (17, 2, "oMoMo"), (18, 2, "oMmMo"), (19, 3, "omo"), (20, 3, "omo"), (21, 3, "oXo"), (22, 3, "ooo")],
}

# 팔: (모양, 왼쪽 위 기준 열, 손 좌상단)
ARMS = {
 'stand': (["112", "112", "332", ".hk", ".kk"], 8, (9, 18)),
 'fwd':   (["112.", ".112", "..hk", "..kk"], 8, (10, 17)),
 'back':  ([".112", "112.", "hk..", "kk.."], 6, (6, 17)),
}

def side_arm(G, key, race, kind, dy=0):
    rows, x0, (hx, hy) = ARMS[kind]
    s1, s2, s3 = SIDE_COL[key]['s']
    h1, h2, _ = HANDC[race]
    m = {'1': s1, '2': s2, '3': s3, 'h': h1, 'k': h2}
    spr(G, x0, 15 + dy, [''.join(m.get(c, c) for c in r) for r in rows], outline=True)
    return hx, hy + dy

def side_legs(G, key, pose):
    c = SIDE_COL[key]
    b1, b2 = c['b']
    up = pose == 'P'
    if 'robe' in c:
        r1, r2, rt = c['robe']
        hem = rt if key == 'gemini_mage' else r1
        edge = hem if key == 'gemini_mage' else rt
        feet = {'stand': [(8, b1, 4)], 'A': [(3, b2, 3), (11, b1, 4)], 'B': [(11, b2, 3), (3, b1, 4)], 'P': [(7, b1, 4)]}[pose]
        for (x, col, w) in feet:
            spr(G, x, 23, [col * w], outline=True)
        if up: spr(G, 5, 20, [r2 + r1 * 7 + rt], outline=True)
        if pose in ('A', 'B'):
            spr(G, 5, 21, [r2 + r1 * 7 + rt], outline=True)
            spr(G, 4, 22, [r2 + hem * 9 + edge], outline=True)
        else:
            spr(G, 5, 21, [r2 + r1 * 7 + rt, r2 + hem * 7 + edge], outline=True)
        return
    p1, p2 = c['p']
    hips = p2 + p1 * 7 + p2
    if pose == 'stand':
        spr(G, 5, 21, [hips, ".." + p1 * 4 + p2, ".." + b1 * 5 + b2], outline=True)
        return
    if pose == 'P':
        spr(G, 4, 22, [b2 * 2], outline=True)                                    # 먼 발: 뒤로 들림
        spr(G, 5, 20, [hips, hips, ".." + p1 * 3 + p2, ".." + b1 * 4 + b2], outline=True)
        return
    if pose == 'B':                                                              # 가까운 다리 뒤, 먼 다리 앞
        spr(G, 11, 22, [p2 * 2, b2 * 4], outline=True)
        spr(G, 5, 21, [hips], outline=True)
        spr(G, 3, 22, [".." + p1 + p2, b1 * 3], outline=True)
    else:                                                                        # A: 가까운 다리 앞
        spr(G, 3, 22, [".." + p2 * 2, b2 * 3], outline=True)
        spr(G, 5, 21, [hips], outline=True)
        spr(G, 11, 22, [p1 + p2, b1 * 3 + b2], outline=True)

def compose_side(key, race, pose='stand', blink=False):
    """pose: stand | A(가까운 다리 앞) | P(지나가기) | B(가까운 다리 뒤)"""
    lower, upper = blank(), blank()
    dy = -1 if pose == 'P' else 0                     # 다리가 모이는 프레임에서 몸이 한 칸 올라간다
    if key == 'gemini_ranger': stamp_items(upper, S_QUIVER)
    if race == 'fox': spr(upper, 1, 17, S_TAIL, outline=True)
    side_legs(lower, key, pose)
    stamp_rows(upper, SIDE_TORSO[key], 15, dx=4)
    if key == 'codex_gunner': stamp_items(upper, S_SCARF_TAIL)
    head = [list(r) for r in SIDE_HEAD[race]]
    if blink:
        head = [[SIDE_BLINK[race].get(c, c) for c in r] for r in head]
    if key == 'gemini_ranger':
        hood = {'H': 'N', 'i': '7', 'K': 'u', 'w': 'q'}
        for y, r in enumerate(head):
            for x, ch in enumerate(r):
                r[x] = hood.get(ch, ch)
    stamp_rows(upper, head, 0)
    if race == 'elf' and key != 'gemini_ranger': spr(upper, 3, 7, S_EAR, outline=True)
    if key == 'claude_scholar': stamp_items(upper, S_GLASS)
    if key == 'gemini_alchemist': stamp_items(upper, S_GOGGLE)
    if key in SIDE_HAT:
        y0, rows, dx = SIDE_HAT[key]
        stamp_rows(upper, rows, y0 - (1 if key == 'claude_architect' else 0), dx=dx)
    # 팔 + 소품
    if key == 'codex_guardian':
        side_arm(upper, key, race, 'stand')
        stamp_items(upper, shield(6, 14))
    elif key == 'gemini_mage':
        stamp_items(upper, staff(13, 3, 24))
        side_arm(upper, key, race, 'fwd')
        hand(upper, 12, 17, race)
    else:
        stamp_items(upper, S_BACK_ITEMS.get(key, []))
        arm = {'stand': 'stand', 'P': 'stand', 'A': 'back', 'B': 'fwd'}[pose]
        side_arm(upper, key, race, arm)
    G = lower
    for y in range(FH):
        sy = y - dy
        if 0 <= sy < FH:
            for x in range(FW):
                if upper[sy][x] != '.': G[y][x] = upper[sy][x]
    return G

# ───────── 3/4 방향 (엔터 더 건전 방식: 완전 옆얼굴 없음) ─────────
# fr = 앞 3/4(오른쪽 아래를 봄), br = 뒤 3/4(오른쪽 위를 봄). 왼쪽은 게임에서 뒤집는다.
# 얼굴 규칙은 앞모습과 같다(눈 1칸). 얼굴이 가는 쪽으로 돌고, 먼 쪽 볼·그늘은 좁아진다.
TQ_HEAD = {
 'fox': {
  'fr': [
   "...oo..........oo...",
   "..ogfo........oGho..",
   "..oFpfo......oFpGo..",
   "..oFpfFooooooFFpGo..",
   "..oFFFfffffFFFFGGo..",
   ".oFFFffffffFFFFFGGo.",
   ".oFFFFfffFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGso.",
   ".oFFSSFFeFFFFFeGsso.",
   ".oFSSSSSSSSFnnFSsso.",
   "oFSSSSSSSSSSSttSssso",
   ".osSSSSSSSSSSSSssto.",
   "...ooottttttttooo...",
  ],
  'br': [
   "...oo..........oo...",
   "..ogfo........oGho..",
   "..oFFfo......oFpGo..",
   "..oFFfFooooooFFpGo..",
   "..oFfffffFFFFFFGGo..",
   ".oFffffffFFFFFFFGGo.",
   ".oFFfffFFFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGGo.",
   ".oFFFFFFFFFFFFFFGSo.",
   ".oFFFFFFFFFFFFFGSSo.",
   ".oGFFFFFFFFFFFFGSSo.",
   ".oGFFFFFFFFFFFFGSSso",
   ".oGGFFFFFFFFFFFGsso.",
   "...oooGGGGGGGGtoo...",
  ],
 },
 'elf': {
  'fr': [
   "....................",
   "....................",
   "....................",
   "......oooooooo......",
   "....ooiiiiHHHHoo....",
   "...oiiiHHHHHHHHKo...",
   "..oiHHHHHHHHHHHHKo..",
   "o.oHHHHHHHHHHHHHKo.o",
   "oJoHHHHKJJJJJJJKKojo",
   ".oJHHKJJJJJJJJJwKjo.",
   "..oHHJJJvJJJJJvjKo..",
   "..oHHJJJJJJJJJJjKo..",
   "..oHHjJJJJJllJJlKo..",
   "..oHHjJJJJJJJJjwKo..",
   "..oKoooooooooooowo..",
  ],
  'br': [
   "....................",
   "....................",
   "....................",
   "......oooooooo......",
   "....ooiiiHHHHHoo....",
   "...oiiHHHHHHHHHKo...",
   "..oiHHHHHHHHHHHKKo..",
   "..oHHHHHHHHHHHHHKo.o",
   "..oHHHHHHHHHHHHKJojo",
   "..oHHHHHHHHHHHHKJjo.",
   "..oHHHHHHHHHHHHKJo..",
   "..oHHHHHHHHHHHHKJo..",
   "..oHKHHHHHHHHHHKjo..",
   "..oKHKHHHHHHHHKwjo..",
   "...oKKKKKKKKKKKwo...",
  ],
 },
 'bot': {
  'fr': [
   "..........oo........",
   ".........oRRo.......",
   "..........kk........",
   ".....oooooooooo.....",
   "...ooAAWAAAAAMAoo...",
   "..oAAWAAAAAAAAAMao..",
   "..oAAAAAAAAAAAAAao..",
   ".oaAAAAAAAAAAAAAaco.",
   ".oaAAccccccccccccco.",
   ".oaAcVVVVVVVVVVVVco.",
   "ocaAcVVVLVVVVVLVVco.",
   ".oaAcVVVLVVVVVLVVco.",
   ".oaAcVVVVVVVVVVVVco.",
   ".oaaAccccccccccccco.",
   "...oooccccccccooo...",
  ],
  'br': [
   "........oo..........",
   ".......oRRo.........",
   "........kk..........",
   ".....oooooooooo.....",
   "...ooAWAAAAMAAAoo...",
   "..oAWAAAAAAAAMAaao..",
   "..oAAAAAAAAAAAAaao..",
   ".oaAAAAAAAAAAAAaaco.",
   ".oaAAAAAAAAAAAAAcco.",
   ".oaAAAAAAAAAAAAacVo.",
   ".oaAAccccccccAaacVco",
   ".oaAAAAAAAAAAAAacVo.",
   ".oaAAccccccccAaacVo.",
   ".oaaAAAAAAAAAAAacco.",
   "...oooccccccccooo...",
  ],
 },
}
TQ_BLINK = {'fox': {'e': 'G'}, 'elf': {'v': 'j'}, 'bot': {'L': 'V'}}

# 모자·안경·고글 3/4판 (행, 시작열, 문자열). 모자 몸통은 대칭이라 앞모습 그대로 쓰고 바뀌는 곳만 덮는다.
TQ_OVER = {
 'claude_scholar': {'fr': [(9, 7, "MMM"), (9, 14, "MM"), (10, 7, "M.MMMMM.M"), (11, 7, "MMM"), (11, 14, "MM")]},
 'gemini_alchemist': {'fr': [(5, 6, "oo"), (5, 14, "oo"), (6, 3, "RRoLLoRRRRoLLoo"), (7, 6, "oo"), (7, 14, "oo")],
                      'br': [(6, 3, "RRRRRRRRRRRRRL")]},
}

def tq_shift_row(G, y, a, b, d):
    """y행의 a~b열을 d칸 민다. 비는 칸은 원래 a(또는 b) 값을 그대로 둔다."""
    row = [get(G, x, y) for x in range(-8, 28)]
    src = {x: row[x + 8] for x in range(a, b + 1)}
    for x in range(a, b + 1):
        put(G, x + d, y, src[x])

def tq_head(key, race, view, blink):
    head = [list(r) for r in TQ_HEAD[race][view]]
    if blink:
        head = [[TQ_BLINK[race].get(c, c) for c in r] for r in head]
    if key == 'gemini_ranger':
        for y, r in enumerate(head):
            for x, c in enumerate(r):
                if y < 8:
                    r[x] = {'H': 'N', 'i': 'N', 'K': 'u', 'w': 'q'}.get(c, c)
                elif c in 'HK':
                    if x <= 4: r[x] = 'N' if x == 3 else 'u'
                    elif x >= 14: r[x] = 'u' if c == 'K' else 'N'
                elif c == 'w': r[x] = 'q'
    return head

def tq_feet(G, key, pose, near):
    """발. near='L'이면 왼발이 가까운 발(밝게). 앞으로 내딛는 발은 오른쪽."""
    b1, b2 = SIDE_COL[key]['b']
    c = SIDE_COL[key]
    p1, p2 = c['p'] if 'p' in c else c['robe'][:2]
    xn, xf = {'stand': (6, 12), 'A': (4, 13), 'P': (7, 11), 'B': (12, 5)}[pose]
    if near == 'R':
        xn, xf = {'stand': (12, 6), 'A': (13, 4), 'P': (11, 7), 'B': (5, 12)}[pose]
    if pose == 'P':
        for i in range(3): put(G, (6 if near == 'L' else 11) + i, 22, p1)   # 디딘 다리
        for i in range(3): put(G, xf + i, 22, b2)                           # 먼 발: 들림
        for i in range(3): put(G, xn + i, 23, b1 if i < 2 else b2)
        return
    # 먼 발 먼저, 가까운 발이 위에
    for i in range(3): put(G, xf + i, 23, b2)
    for i in range(3): put(G, xn + i, 23, b1 if i < 2 else b2)

def tq_outline(G, y0, y1):
    """y0~y1행에서 색 칸에 붙은 빈 칸을 외곽선으로 채운다."""
    add = []
    for y in range(y0, y1 + 1):
        for x in range(-6, 26):
            if get(G, x, y) != '.': continue
            for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                c = get(G, x + dx, y + dy)
                if c not in '.o':
                    add.append((x, y)); break
    for (x, y) in add: put(G, x, y, 'o')

def compose_tq(key, race, view, pose='stand', blink=False):
    """view: fr | br, pose: stand | A | P | B"""
    base = 'front' if view == 'fr' else 'back'
    full = compose(key, race, base, tail=False)
    body = compose(key, race, base, items=False, tail=False)
    d = 1 if view == 'fr' else -1
    # 1) 몸통 장식 1칸 돌리기 (먼 팔은 몸 뒤로 조금 숨는다)
    for G in (full, body):
        for y in range(15, 20):
            if d > 0: tq_shift_row(G, y, 8, 12, 1)
            else:     tq_shift_row(G, y, 7, 11, -1)
        if d > 0: tq_shift_row(G, 20, 6, 13, 1)
        else:     tq_shift_row(G, 20, 6, 13, -1)
    # 2) 소품 칸 = full과 body가 다른 칸
    items = []
    for y in range(21, FH - OY):
        for x in range(-OX, FW - OX):
            if get(full, x, y) != get(body, x, y): items.append((x, y, get(full, x, y)))
    G = full
    # 3) 머리 갈아 끼우기 (0~14행)
    for y in range(15):
        for x in range(0, 20): put(G, x, y, '.')
    stamp_rows(G, tq_head(key, race, view, blink), 0)
    ov = OVER.get(key, {})
    if base in ov and key not in ('gemini_ranger', 'claude_scholar', 'gemini_alchemist'):
        for (y0, L) in ov[base]:
            rows = [r[:] for r in mirror_rows(L, y0, False)]
            if key == 'codex_mechanic':
                rows[6] = ['.', '.'] + rows[6]          # 모자 챙이 보는 쪽으로 나온다
            stamp_rows(G, rows, y0)
    for (y, x0, s) in TQ_OVER.get(key, {}).get(view, []):
        for i, c in enumerate(s):
            if c != '.': put(G, x0 + i, y, c)
    # 5) 지나가는 발 프레임은 몸이 한 칸 위로 (발은 땅에)
    lift = 1 if pose == 'P' else 0
    if lift:
        G = shift(G, -1)
        items = [(x, y - 1, c) for (x, y, c) in items]
    # 6) 발을 다시 찍는다
    for y in range(22 if lift else 23, 25):
        for x in range(3, 17): put(G, x, y, '.')
    near = 'L' if view == 'fr' else 'R'
    tq_feet(G, key, pose, near)
    tq_outline(G, 20, 24)
    for (x, y, c) in items: put(G, x, y, c)
    # 7) 꼬리: 앞 3/4는 몸 뒤(왼쪽), 뒤 3/4는 등 쪽에서 왼쪽으로
    if race == 'fox':
        T = blank()
        if view == 'fr': stamp_items(T, TAIL_F, flip=True, dy=-lift)
        else:            stamp_items(T, [(y, x - 2, s) for (y, x, s) in TAIL_B], dy=-lift)
        for y in range(FH):
            for x in range(FW):
                if T[y][x] == '.': continue
                if view == 'fr' and G[y][x] != '.': continue
                G[y][x] = T[y][x]
    if key == 'gemini_ranger' and view == 'br':
        stamp_items(G, [(y, x - 1, s) for (y, x, s) in QUIVER_B], dy=-lift)
    tq_outline(G, 20, 25)
    return G


def frames_for(key, race):
    df = compose(key, race, 'front'); db = compose(key, race, 'front', blink=True)
    bk = compose(key, race, 'back')
    fr = {
     'down': df, 'down_walk1': walk(df, 0), 'down_walk2': walk(df, 1), 'down_blink': db,
     'down_sit': sit(df), 'up': bk, 'up_walk1': walk(bk, 1), 'up_walk2': walk(bk, 0),
     'up_sit': sit(bk), 'down_sit_blink': sit(db),
    }
    fr.update(common_frames(key, race))
    # 3/4 방향: side = 앞 3/4, side_up = 뒤 3/4 (오른쪽 기준, 왼쪽은 뒤집기)
    fr['side'] = compose_tq(key, race, 'fr', 'stand')
    fr['side_blink'] = compose_tq(key, race, 'fr', 'stand', blink=True)
    fr['side_up'] = compose_tq(key, race, 'br', 'stand')
    for i, p in enumerate(['A', 'P', 'B', 'P']):
        fr['side_walk%d' % (i + 1)] = compose_tq(key, race, 'fr', p)
        fr['side_up_walk%d' % (i + 1)] = compose_tq(key, race, 'br', p)
    acts = ACTIONS[key](key, race)
    for i, g in enumerate(acts): fr['act%d' % (i + 1)] = g
    return fr

def to_img(G):
    im = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for y, r in enumerate(G):
        for x, c in enumerate(r):
            if c != '.': im.putpixel((x, y), ImageColor.getrgb(PAL[c]) + (255,))
    return im

def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES,
            'anims': {'idle': ['idle1','idle2'], 'act': ['act1','act2','act3','act4'],
                      'cheer': ['cheer1','cheer2'], 'sleep': ['sleep1','sleep2'],
                      'side_walk': ['side_walk1','side_walk2','side_walk3','side_walk4'],
                      'side_up_walk': ['side_up_walk1','side_up_walk2','side_up_walk3','side_up_walk4']},
            'classes': {}}
    sheets = {}
    for key, race, label in CLASSES:
        fr = frames_for(key, race)
        sh = Image.new('RGBA', (FW * len(FRAMES), FH), (0, 0, 0, 0))
        for i, name in enumerate(FRAMES):
            sh.paste(to_img(fr[name]), (i * FW, 0))
        sh.save(os.path.join(out, key + '.png'))
        sheets[key] = sh
        meta['classes'][key] = {'race': {'fox': 'claude', 'elf': 'gemini', 'bot': 'codex'}[race], 'label': label}
    with open(os.path.join(out, 'chars.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(pv, exist_ok=True)
        bg = (34, 30, 40, 255)
        S = 5
        for fi, tag in [(0, 'front'), (5, 'back')]:
            L = Image.new('RGBA', (FW * 9 * S, FH * S), bg)
            for i, (key, _, _) in enumerate(CLASSES):
                fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * S, FH * S), Image.NEAREST)
                L.alpha_composite(fr, (i * FW * S, 0))
            L.save(os.path.join(pv, f'lineup_{tag}.png'))
        for part, names in [('base', FRAMES[:10]), ('motion', FRAMES[10:20]), ('side', FRAMES[20:])]:
            idx = [FRAMES.index(n) for n in names]
            A = Image.new('RGBA', (FW * len(idx) * 3, FH * 9 * 3), bg)
            for i, (key, _, _) in enumerate(CLASSES):
                for j, fi in enumerate(idx):
                    fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * 3, FH * 3), Image.NEAREST)
                    A.alpha_composite(fr, (j * FW * 3, i * FH * 3))
            A.save(os.path.join(pv, f'frames_{part}.png'))
        for key, _, _ in CLASSES:
            idx = [FRAMES.index(n) for n in FRAMES[10:]]
            A = Image.new('RGBA', (FW * len(idx) * 5, FH * 5), bg)
            for j, fi in enumerate(idx):
                fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * 5, FH * 5), Image.NEAREST)
                A.alpha_composite(fr, (j * FW * 5, 0))
            A.save(os.path.join(pv, f'motion_{key}.png'))

main()

