# 길드 UI 픽셀 아이콘·테두리 (엔터 더 건전식 HUD 원칙: 검은 바탕 + 밝은 1칸 테두리, 외곽선 아이콘)
# 모든 칸을 손으로 찍는다. 사용: python build-ui-gungeon.py OUT_DIR [--preview FILE]
import sys, os
from PIL import Image, ImageColor

PAL = {
 'o':'#09090d','W':'#ffffff','L':'#e9e4d6','l':'#9e9a90','k':'#2e2c36','F':'#111117','f':'#1c1b23',
 'M':'#c7cfdb','m':'#7d8799','Y':'#f6c650','y':'#b07a24','4':'#ffe08a','r':'#6b4330','R':'#4a2c22',
 'X':'#e0463c','x':'#9a2a2f','E':'#6fd36a','e':'#2f8a3a','B':'#4fa3e0','b':'#2a5f9e','U':'#a8d8ff',
 'g':'#5d5a66',
}

ICONS = {
 # 의뢰 수행 중: 세운 검
 'ico_work': [
  "....oo....",
  "...oWMo...",
  "...oWmo...",
  "...oWmo...",
  "...oWmo...",
  "...oWmo...",
  ".ooyYYyoo.",
  ".oY44YYyo.",
  ".ooo rooo.".replace(' ', 'R'),
  "...orRo...",
  "...oY4o...",
  "....oo....",
 ],
 # 확인 필요: 노란 말풍선 + 느낌표
 'ico_alert': [
  ".ooooooooo.",
  "oY44YoYYY4o",
  "oY4YYoYYYyo",
  "oYYYYoYYYyo",
  "oYYYYYYYYyo",
  "oYYYYoYYYyo",
  "oyyyyyyyyyo",
  ".ooyyoooooo",
  "..oyo......",
  "..oo.......",
 ],
 # 오늘 완료: 체크가 새겨진 금화
 'ico_done': [
  "...ooooo...",
  "..o44YYYo..",
  ".o4YYYYYyo.",
  "o4YYYYYYRyo",
  "o4YYYYYRYyo",
  "o4YRYYRYYyo",
  "oYYYRRYYYyo",
  ".oYYYYYYyo.",
  "..oyyyyyo..",
  "...ooooo...",
 ],
 # 길드 문장: 빨간 방패 + 금 십자
 'ico_crest': [
  "ooooooooooo",
  "oMWMMMMMMmo",
  "oMXXXXXXxmo",
  "oMXXX4XXxmo",
  "oMXX444Xxmo",
  "oMXXXYXXxmo",
  "oMXXXYXXxmo",
  ".oMXXXXxmo.",
  "..oMXXxmo..",
  "...oMxmo...",
  "....omo....",
  ".....o.....",
 ],
 # 길드원: 투구
 'ico_members': [
  "...ooooo...",
  "..oMWMMmo..",
  ".oMWMMMMmo.",
  ".oMMMMMMmo.",
  "oMoooooooMo",
  "oMoUUoUUoMo",
  "oMoooooooMo",
  ".omMMMMMmo.",
  "..ooooooo..",
 ],
 # 확대경
 'ico_zoom': [
  "..oooo....",
  ".oMMMMo...",
  "oMUWBBMo..",
  "oMWBBBMo..",
  "oMBBBBMo..",
  "oMBBBbMo..",
  ".oMMMMooo.",
  "..ooooRro.",
  "......oRro",
  ".......ooo",
 ],
 # 연결 상태
 'ico_sig_ok': [
  ".......ooo",
  ".......oEo",
  "....ooooEo",
  "....oEoEeo",
  ".oooEeoEeo",
  ".oEoEeoEeo",
  "ooEeoEeoEo",
  "oEeoEeoEeo",
  "oooooooooo",
 ],
 'ico_sig_demo': [
  ".......ooo",
  ".......oYo",
  "....ooooYo",
  "....oYoYyo",
  ".oooYyoYyo",
  ".oYoYyoYyo",
  "ooYyoYyoYo",
  "oYyoYyoYyo",
  "oooooooooo",
 ],
 'ico_sig_bad': [
  "oo.....ooo",
  "oXo...ogo.",
  ".oXooogoo.",
  "..oXXoko..",
  "...oXXo...",
  "..oXooXo..",
  ".oXo..oXo.",
  "oXo....oXo",
  "oo......oo",
 ],
}

# 9칸 테두리 (슬라이스 3칸): 모서리 1칸 깎음, 검은 외곽 + 밝은 테두리 + 어두운 안쪽 선 + 검은 바탕
def frame(border, inner='k', fill='F'):
    b, i, f = border, inner, fill
    return [".ooooooo.",
            "o" + b * 7 + "o",
            "o" + b + i * 5 + b + "o",
            "o" + b + i + f * 3 + i + b + "o",
            "o" + b + i + f * 3 + i + b + "o",
            "o" + b + i + f * 3 + i + b + "o",
            "o" + b + i * 5 + b + "o",
            "o" + b * 7 + "o",
            ".ooooooo."]
FRAMES = {
 'frame': frame('L'),
 'frame_gold': frame('Y', 'y'),
 'frame_red': frame('X', 'x'),
 'btn': frame('l', 'f', 'f'),
 'btn_on': frame('Y', 'y', 'y'),
}

def render(rows):
    w = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, len(rows)), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.': im.putpixel((x, y), ImageColor.getrgb(PAL[c]) + (255,))
    return im

def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    allim = {}
    for name, rows in {**ICONS, **FRAMES}.items():
        im = render(rows)
        im.save(os.path.join(out, name + '.png'))
        allim[name] = im
    if '--preview' in sys.argv:
        pv = sys.argv[sys.argv.index('--preview') + 1]
        S = 8
        W = sum(im.width * S + 16 for im in allim.values())
        P = Image.new('RGBA', (W, 12 * S + 16), (40, 38, 46, 255))
        x = 8
        for im in allim.values():
            P.alpha_composite(im.resize((im.width * S, im.height * S), Image.NEAREST), (x, 8))
            x += im.width * S + 16
        P.save(pv)

main()
