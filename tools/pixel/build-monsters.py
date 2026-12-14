# 몬스터 도트 스프라이트(손으로 찍은 격자) → public/assets/guild/px/monsters/{slime,bat,golem}.png + monsters.json
# 칸 36×36, 발 위치 (18, 29): 길드원 시트(chars_v5)와 같은 규격. 눈은 1px.
import json, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/guild/px/monsters')
O = '#100c12'
def hx(s): s = s.lstrip('#'); return tuple(int(s[i:i+2], 16) for i in (0, 2, 4)) + (255,)

SLIME_PAL = {'o': O, 'e': O, '1': '#1f5e2a', '2': '#2f8a3c', '3': '#5cc04a', '4': '#9be36a', 'w': '#f2ffe0', 'm': '#5a1a1a'}
SLIME = {
 'idle1': [
  "......oooo......",
  "....oo3333oo....",
  "...o33444333o...",
  "..o3344w43332o..",
  "..o3344433332o..",
  ".o333333333322o.",
  ".o3e33333e3322o.",
  ".o333333333322o.",
  ".o233333333222o.",
  "..o2222222222o..",
  "...oooooooooo..."],
 'idle2': [
  ".....oooooo.....",
  "...oo333333oo...",
  "..o3344w433332o.",
  ".o333444333332o.",
  ".o3e33333e33322o",
  ".o33333333332 2o".replace(' ', '2'),
  "o2333333333322 o".replace(' ', '2'),
  "o2222222222222o.",
  ".oooooooooooooo."],
 'attack': [
  "......oooo......",
  "....oo3333oo....",
  "...o33444333o...",
  "..o3344w43332o..",
  "..o3e44433e32o..",
  ".o333ooooo3322o.",
  ".o333ommmo3322o.",
  ".o3333ooo33322o.",
  ".o233333333222o.",
  "..o2222222222o..",
  "...oooooooooo..."],
}
SLIME['hop'] = SLIME['idle1']

BAT_PAL = {'o': O, 'r': '#ff6a5a', '1': '#2a2e3b', '2': '#4c5268', '3': '#6f7894'}
BAT = {
 'up': [
  "o..................o",
  "oo................oo",
  "o3o.....o..o.....o3o",
  "o33o...o3oo3o...o33o",
  "o333o.o333333o.o333o",
  ".o333o32r33r23o333o.",
  "..o33332333323333o..",
  "...oo.o222222o.oo...",
  "......o.oooo.o......",
  "........o..o........"],
 'down': [
  ".......o.oo.o.......",
  "......o3o33o3o......",
  ".....o32r33r23o.....",
  "..ooo3333333333ooo..",
  ".o3333o222222o3333o.",
  "o3333o.o2222o.o3333o",
  "o333o...oooo...o333o",
  "o33o............o33o",
  "o3o..............o3o",
  "oo................oo"],
}

GOLEM_PAL = {'o': O, 'e': '#ffd36a', '1': '#454b5f', '2': '#5f677c', '3': '#838da3', '4': '#b3bbcb', 'c': '#7ff6ff', 'C': '#2fb8d0'}
G_TOP = [
  "......oooooo......",
  "....oo333344oo....",
  "...o33333334c4o...",
  "..o3333333334cCo..",
  "..o3e33333e333Co..",
  "..o22333333322Co..",
  ".oo222222222222oo.",
  "o33o1222222221o33o",
  "o333o11111111o333o",
  "o332o.o1111o.o233o",
  ".ooo..o2222o..ooo."]
GOLEM = {
 'idle': G_TOP + ["......o2oo2o......", ".....oo2oo2oo.....", ".....ooo..ooo....."],
 'walk1': G_TOP + [".....o2o..o2o.....", "....oo2o...o2o....", "....ooo....ooo...."],
 'walk2': G_TOP + ["......o2oo2o......", "......o2oo2oo.....", "......ooo.ooo....."],
 'attack': [
  "o33o..oooooo..o33o",
  "o333ooo333344oo33o",
  "o332o33333334c4o2o",
  ".oo3333333334cCoo.",
  "..o3e33333e333Co..",
  "..o22ooooo3322Co..",
  ".oo222222222222oo.",
  "..o1222222222221o.",
  "...o11111111111o..",
  "....o.o1111o.o....",
  "......o2222o......",
  "......o2oo2o......", ".....oo2oo2oo.....", ".....ooo..ooo....."],
}

def check(name, frames):
    for k, rows in frames.items():
        w = len(rows[0])
        for i, r in enumerate(rows):
            if len(r) != w: sys.exit(f'{name}.{k} row {i} width {len(r)} != {w}: {r!r}')

def sheet(name, frames, pal, lift=0):
    check(name, frames)
    keys = list(frames)
    im = Image.new('RGBA', (36 * len(keys), 36), (0, 0, 0, 0))
    for fi, k in enumerate(keys):
        rows = frames[k]
        h, w = len(rows), len(rows[0])
        x0 = fi * 36 + 18 - w // 2
        y0 = 30 - h - lift - (3 if k == 'hop' else 0)
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in pal: im.putpixel((x0 + i, y0 + j), hx(pal[ch]))
    im.save(os.path.join(OUT, name + '.png'))
    return keys

os.makedirs(OUT, exist_ok=True)
meta = {'frameW': 36, 'frameH': 36, 'foot': [18, 29], 'monsters': {}}
meta['monsters']['slime'] = {'frames': sheet('slime', SLIME, SLIME_PAL), 'hp': 3, 'speed': 0.9, 'name': '동굴 슬라임'}
meta['monsters']['bat'] = {'frames': sheet('bat', BAT, BAT_PAL, lift=10), 'hp': 2, 'speed': 1.6, 'fly': True, 'name': '광산 박쥐'}
meta['monsters']['golem'] = {'frames': sheet('golem', GOLEM, GOLEM_PAL), 'hp': 6, 'speed': 0.6, 'name': '광석 골렘'}
json.dump(meta, open(os.path.join(OUT, 'monsters.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
if len(sys.argv) > 1:  # 미리보기: 어두운 바닥 + 길드원 한 명과 나란히, 6배
    ref = Image.open(os.path.join(OUT, '../chars_v5/claude_knight.png')).convert('RGBA').crop((0, 0, 36, 36))
    parts = [ref] + [Image.open(os.path.join(OUT, n + '.png')).convert('RGBA') for n in ('slime', 'bat', 'golem')]
    W = sum(p.width for p in parts) + 8 * len(parts)
    pv = Image.new('RGBA', (W, 36), (59, 64, 82, 255)); x = 0
    for p in parts: pv.alpha_composite(p, (x, 0)); x += p.width + 8
    pv.resize((W * 5, 36 * 5), Image.NEAREST).save(sys.argv[1])
print('ok', {k: v['frames'] for k, v in meta['monsters'].items()})
