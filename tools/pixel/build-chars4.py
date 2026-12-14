# v4 길드원 스프라이트: 정면 기준(영상 Characters & Costumes 구간 비율) 손도트.
# 머리·몸은 왼쪽 절반(10칸)만 그리고 오른쪽은 거울 복사 + 오른쪽 바깥 그늘.
# 소품(무기·책·꼬리)은 좌우 비대칭이라 절대 좌표로 찍는다.
# 사용: python build-chars4.py OUT_DIR [--preview PREVIEW_DIR]
import sys, os, json
from PIL import Image, ImageColor

PAL = {
 'o':'#120d14',
 # 여우 털 / 크림
 'F':'#ec7c2c','f':'#fbae55','G':'#b5501f','g':'#5a2a1e','h':'#3a1d18','p':'#f3b4a2',
 'S':'#fdedd6','s':'#efcfa8','t':'#c99a74','e':'#1b1626','n':'#2c1a20',
 # 엘프 피부 / 머리
 'J':'#fde2c8','j':'#efc19c','l':'#c98d6a','v':'#1f4f7a',
 'H':'#86dcc8','h2':'#000000','i':'#d2f7ec','w':'#2c6b66','K':'#4fa79a',
 # 금속
 'M':'#d3dbe6','m':'#8f9aab','k':'#58617a','W':'#ffffff',
 # 천
 'B':'#3f72d6','b':'#2a4c9e','D':'#1b2f68',
 'N':'#4aa86a','n2':'#000000','q':'#1d4a32','u':'#2e7449',
 'X':'#d6453c','x':'#9c2b2f',
 'T':'#33909b','d':'#226670',
 'Z':'#4a5fd0','z':'#2f3f96',
 '1':'#f0922e','2':'#b8621c',
 '5':'#f4f1e8','6':'#c9c3b5',
 # 가죽 / 금 / 나무
 'r':'#6b4330','R':'#4a2c22','Y':'#f6c650','y':'#b07a24','O':'#a0673a','Q':'#6e4424',
 # 로봇
 'A':'#a9bdd0','a':'#71879d','c':'#465a70','V':'#16222f','L':'#7cf2ff',
 # 기타
 'U':'#8cc2f5','E':'#7fe08a','P':'#e6fbff','3':'#ff8a3d','4':'#ffe08a',
}
# 머리카락 그늘(h)은 엘프 전용 글자 'K'로 쓴다(여우 h와 충돌 방지).

ALWAYS = {'f':'F','W':'M','i':'H'}
OUTER = {'F':'G','S':'s','s':'t','M':'m','m':'k','B':'b','b':'D','G':'g','g':'h','r':'R',
         'J':'j','j':'l','H':'K','K':'w','A':'a','a':'c','N':'u','u':'q','X':'x','T':'d',
         'Z':'z','Y':'y','1':'2','O':'Q','U':'U','5':'6'}

def mirror_rows(L, y0, body):
    out = []
    for yy, l in enumerate(L):
        assert len(l) == 10, (y0 + yy, l)
        y = y0 + yy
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

# ───────── 몸 (15~24행) ─────────
# 23행 = 다리, 24행 = 발 외곽선. 걷기·앉기 변형이 이 두 줄을 쓴다.
BODY = {
 'claude_knight': {
  'front': ["...oMMMoBB","..oMWMMoBB","..ommmoBMW","..oGgoBBMM","..oggobBmm",
            "...ooorrrY",".....oBBBb",".....obBBb",".....oggo.",".....oooo."],
  'back':  ["...oMMMoxx","..oMWMMoXX","..ommmoXXX","..oGgoXXXX","..oggoXXXX",
            "...oooXXXX",".....oXXXX",".....oxxxx",".....oggo.",".....oooo."],
 },
 'claude_architect': {
  'front': ["...oNNNN55","..oNNNNNN5","..ouuoNNN5","..oGgoNNN5","..oggouNN5",
            "...ooorrrY",".....oNNNN",".....ouNNu",".....oRRo.",".....oooo."],
  'back':  ["...oNNNNNN","..oNNNNNNN","..ouuoNNNN","..oGgoNNNN","..oggouNNN",
            "...ooorrrr",".....oNNNN",".....ouNNu",".....oRRo.",".....oooo."],
 },
 'claude_scholar': {
  'front': ["...oTTTTTY","..oTTTTTTY","..oddoTTTY","..oGgoTTTY","..oggoTTTY",
            "...oooTTTY","....oTTTTY","....odTTTY",".....oggo.",".....oooo."],
  'back':  ["...oTTTTTT","..oTTTTTTT","..oddoTTTT","..oGgoTTTT","..oggoTTTT",
            "...oooTTTT","....oTTTTT","....odTTTT",".....oggo.",".....oooo."],
 },
 'gemini_mage': {
  'front': ["...oZZZZZY","..oZZZZZZY","..ozzoZZZY","..oJjoZZZY","..ojjoZZZY",
            "...oooYYYY","....oZZZZZ","....ozZZZZ",".....oQQo.",".....oooo."],
  'back':  ["...oZZZZZZ","..oZZZZZZZ","..ozzoZZZZ","..oJjoZZZZ","..ojjoZZZZ",
            "...oooYYYY","....oZZZZZ","....ozZZZZ",".....oQQo.",".....oooo."],
 },
 'gemini_ranger': {
  'front': ["...oNNNorr","..oNNNNorr","..ouuuorrr","..oJjorrrr","..ojjorrRr",
            "...oooQQQY",".....oNNNN",".....ouNNN",".....oQQo.",".....oooo."],
  'back':  ["...oNNNNNN","..oNNNNNNN","..ouuoNNNN","..oJjoNNNN","..ojjouNNN",
            "...ooouuuu",".....oNNNN",".....ouNNN",".....oQQo.",".....oooo."],
 },
 'gemini_alchemist': {
  'front': ["...oTTTo55","..oTTTTo55","..oddoo555","..oJjo5555","..ojjo55r5",
            "...ooo5555",".....o5555",".....o6666",".....oRRo.",".....oooo."],
  'back':  ["...oTTTTTT","..oTTTTT5T","..oddoTT5T","..oJjoTT5T","..ojjoTT5T",
            "...ooo5555",".....oQQQQ",".....oQQQQ",".....oRRo.",".....oooo."],
 },
 'codex_guardian': {
  'front': ["...oAAAocc","..oAWAAoAA","..oaaaoAAL","..oAaoAAAA","..oaaoaAAa",
            "...oooYYYY",".....oaaaa",".....occcc",".....oaao.",".....oooo."],
  'back':  ["...oAAAoAA","..oAWAAoAA","..oaaaoccc","..oAaocLcc","..oaaocccc",
            "...oooYYYY",".....oaaaa",".....occcc",".....oaao.",".....oooo."],
 },
 'codex_gunner': {
  'front': ["...oXXXocc","..oXXXXoAA","..oxxxoAAA","..oAaoAAAA","..oaaoaAAa",
            "...ooorrrr",".....oaaaa",".....occcc",".....oaao.",".....oooo."],
  'back':  ["...oXXXoAA","..oXXXXoAA","..oxxxoAAA","..oAaoAAAA","..oaaoaAAa",
            "...ooorrrr",".....oaaaa",".....occcc",".....oaao.",".....oooo."],
 },
 'codex_mechanic': {
  'front': ["...oAAAocc","..oAWAAo1A","..oaaao111","..oAao1111","..oaao1121",
            "...ooo1111",".....o1111",".....o2222",".....oQQo.",".....oooo."],
  'back':  ["...oAAAoAA","..oAWAAo1A","..oaaaoA1A","..oAao1111","..oaao1111",
            "...ooo1111",".....o1111",".....o2222",".....oQQo.",".....oooo."],
 },
}

# ───────── 머리 위 덧그림 (왼쪽 절반, '.' = 그대로, '_' = 지우기) ─────────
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

# ───────── 소품 (절대 좌표: (행, 시작열, 문자열), '.' = 건너뜀) ─────────
SWORD = [(20,1,"ooyoo"),(21,1,"oYYyo"),(22,2,"oWo"),(23,2,"oMo"),(24,3,"o")]
ROLL  = [(18,0,"oo"),(19,0,"o5UUUUo"),(20,0,"o5uuuuo"),(21,0,"ooooooo")]
BOOK  = [(18,0,"oo"),(19,0,"oxXXo"),(20,0,"oxXYo"),(21,0,"oxXXo"),(22,0,"ooooo")]
STAFF = [(9,-1,"o"),(10,-2,"oLo"),(11,-2,"oLo"),(12,-2,"oYo")] + \
        [(y,-2,"oOo") for y in range(13,24)] + [(24,-2,"ooo")]
BOW   = [(13,-2,"...o."),(14,-2,"..oO."),(15,-2,".oO6."),(16,-2,"oO.6."),(17,-2,"oO.6."),
         (18,-2,"oO.6."),(19,-2,"oO.6."),(20,-2,"oO.6."),(21,-2,".oO6."),(22,-2,"..oO."),(23,-2,"...o.")]
QUIVER_B = [(12,12,"oXo"),(13,11,"oXXXo"),(14,11,"oOOOo"),(15,11,"oQOQo"),(16,11,"oQOQo"),
            (17,11,"oQOQo"),(18,11,"oQOQo"),(19,11,"ooooo")]
FLASK = [(20,2,"oPo"),(21,1,"oPEEo"),(22,1,"oEEEo"),(23,2,"ooo")]
SHIELD= [(15,-2,".ooooo."),(16,-2,"oMXXXmo"),(17,-2,"oXXXXxo"),(18,-2,"oXXYXxo"),(19,-2,"oXYWYxo"),
         (20,-2,"oXXYXxo"),(21,-2,"oXXXXxo"),(22,-2,".oxxxo."),(23,-2,"..ooo..")]
BLASTER=[(20,1,"okkko"),(21,1,"omkko"),(22,2,"oko"),(23,2,"o3o"),(24,3,"o")]
BANDO = [(16,7,"r"),(17,8,"Y"),(18,9,"r"),(19,10,"Y"),(20,11,"r")]
WRENCH= [(20,2,"omo"),(21,2,"omo"),(22,1,"oMmMo"),(23,1,"oo.oo")]
TAIL_F= [(20,16,"oo"),(21,15,"oFGo"),(22,15,"FFGo"),(23,15,"SSso"),(24,15,"ooo")]
TAIL_B= [(19,8,"oFFo"),(20,7,"oFfFGo"),(21,7,"oFFFGo"),(22,7,"oFFGGo"),(23,8,"oSso"),(24,8,"oooo")]

ITEMS = {
 'claude_knight':    {'front': SWORD},
 'claude_architect': {'front': ROLL},
 'claude_scholar':   {'front': BOOK},
 'gemini_mage':      {'front': STAFF},
 'gemini_ranger':    {'front': BOW, 'back_extra': QUIVER_B},
 'gemini_alchemist': {'front': FLASK},
 'codex_guardian':   {'front': SHIELD},
 'codex_gunner':     {'front': BLASTER + BANDO, 'back_skip': BANDO},
 'codex_mechanic':   {'front': WRENCH},
}

CLASSES = [
 ('claude_architect','fox','설계사'),('claude_knight','fox','기사'),('claude_scholar','fox','학자'),
 ('gemini_mage','elf','마법사'),('gemini_ranger','elf','레인저'),('gemini_alchemist','elf','연금술사'),
 ('codex_guardian','bot','수호자'),('codex_gunner','bot','총잡이'),('codex_mechanic','bot','정비사'),
]
FRAMES = ["down","down_walk1","down_walk2","down_blink","down_sit","up","up_walk1","up_walk2","up_sit","down_sit_blink"]
FW, FH, OX, OY = 24, 32, 2, 4          # 캐릭터 20칸을 (2,4)에 놓는다
FOOT = [12, 24 + OY]                   # 발 외곽선 행
LEGS = [(5 + OX, 9 + OX), (11 + OX, 15 + OX)]
LEG_ROW = 23 + OY

def blank():
    return [['.'] * FW for _ in range(FH)]

def put(G, x, y, c):
    X, Y = x + OX, y + OY
    if 0 <= X < FW and 0 <= Y < FH:
        G[Y][X] = c

def stamp_rows(G, rows, y0):
    for yy, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == '.': continue
            put(G, x, y0 + yy, '.' if c == '_' else c)

def stamp_items(G, items, flip=False, skip=()):
    for (y, x0, s) in items:
        if (y, x0, s) in skip: continue
        for i, c in enumerate(s):
            if c == '.': continue
            x = x0 + i
            if flip: x = 19 - x
            put(G, x, y, c)

def compose(key, race, view, blink=False):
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
    stamp_rows(G, head, 0)
    stamp_rows(G, mirror_rows(BODY[key][view], 15, True), 15)
    for (y0, L) in OVER.get(key, {}).get(view, []):
        stamp_rows(G, mirror_rows(L, y0, False), y0)
    it = ITEMS.get(key, {})
    if view == 'front':
        if race == 'fox': stamp_items(G, TAIL_F)
        stamp_items(G, it.get('front', []))
    else:
        stamp_items(G, it.get('back_extra', []))
        if race == 'fox': stamp_items(G, TAIL_B)
        skip = set(it.get('back_skip', []))
        stamp_items(G, it.get('front', []), flip=True, skip=skip)
    return G

def shift(G, dy):
    N = blank()
    for y in range(FH):
        sy = y - dy
        if 0 <= sy < FH: N[y] = list(G[sy])
    return N

def walk(G, fwd):
    """몸 1칸 들썩 + 한쪽 다리는 내딛고(길게) 다른 쪽은 들림."""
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
            N[LEG_ROW + 1][x] = 'o' if G[LEG_ROW + 1][x] == 'o' else N[LEG_ROW + 1][x]
            N[LEG_ROW + 2][x] = '.'
    return N

def frames_for(key, race):
    df = compose(key, race, 'front'); db = compose(key, race, 'front', blink=True)
    bk = compose(key, race, 'back')
    return {
     'down': df, 'down_walk1': walk(df, 0), 'down_walk2': walk(df, 1), 'down_blink': db,
     'down_sit': sit(df), 'up': bk, 'up_walk1': walk(bk, 1), 'up_walk2': walk(bk, 0),
     'up_sit': sit(bk), 'down_sit_blink': sit(db),
    }

def to_img(G):
    im = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for y, r in enumerate(G):
        for x, c in enumerate(r):
            if c != '.': im.putpixel((x, y), ImageColor.getrgb(PAL[c]) + (255,))
    return im

def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    meta = {'frameW': FW, 'frameH': FH, 'foot': FOOT, 'frames': FRAMES, 'classes': {}}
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
        S = 6
        # 정면·뒷모습 라인업
        for fi, tag in [(0, 'front'), (5, 'back')]:
            L = Image.new('RGBA', (FW * 9 * S, FH * S), bg)
            for i, (key, _, _) in enumerate(CLASSES):
                fr = sheets[key].crop((fi * FW, 0, fi * FW + FW, FH)).resize((FW * S, FH * S), Image.NEAREST)
                L.alpha_composite(fr, (i * FW * S, 0))
            L.save(os.path.join(pv, f'lineup_{tag}.png'))
        # 전체 프레임 시트
        A = Image.new('RGBA', (FW * len(FRAMES) * 4, FH * 9 * 4), bg)
        for i, (key, _, _) in enumerate(CLASSES):
            A.alpha_composite(sheets[key].resize((FW * len(FRAMES) * 4, FH * 4), Image.NEAREST), (0, i * FH * 4))
        A.save(os.path.join(pv, 'all_frames.png'))

main()
