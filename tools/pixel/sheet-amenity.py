# 편의시설 소품 라벨 시트: build-amenity-props.mjs --preview 가 남긴 sheet_src.json을 읽어 방별로 줄을 묶는다.
# 실행: python tools/pixel/sheet-amenity.py <preview 폴더> [방 이름...]
# 출력: sheet_1x.png, sheet_2x.png (방 이름을 주면 sheet_<방>_4x.png 확대 점검판도)
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

d = sys.argv[1]
only = sys.argv[2:]
items = json.load(open(os.path.join(d, 'sheet_src.json'), encoding='utf-8'))
try:
    font = ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf', 11)
except Exception:
    font = ImageFont.load_default()
ROOMS = ['cafeteria', 'gym', 'spring', 'nap', 'arcade', 'garden']
NAMES = {'cafeteria': '식당', 'gym': '체력단련실', 'spring': '온천', 'nap': '수면실', 'arcade': '오락실', 'garden': '정원'}


def sheet(rooms, scale, maxw=1400):
    rows = []
    for room in rooms:
        its = [i for i in items if i['room'] == room]
        if not its:
            continue
        ims = [(i['key'], Image.open(i['file']).convert('RGBA')) for i in its]
        line, x, lines = [], 0, []
        for k, im in ims:
            cw = max(im.width, 70, int(font.getlength(k)) + 2) + 12
            if x + cw > maxw and line:
                lines.append(line); line, x = [], 0
            line.append((k, im)); x += cw
        if line:
            lines.append(line)
        rows.append((room, lines))
    W = maxw + 24
    Hh = 0
    for room, lines in rows:
        Hh += 22 + sum(max(im.height for _, im in l) + 30 for l in lines)
    out = Image.new('RGBA', (W, Hh + 10), (24, 26, 34, 255))
    dr = ImageDraw.Draw(out)
    y = 6
    for room, lines in rows:
        dr.text((10, y), NAMES.get(room, room) + ' (' + room + ')', font=font, fill=(255, 211, 106, 255))
        y += 22
        for l in lines:
            lh = max(im.height for _, im in l)
            x = 12
            for k, im in l:
                cw = max(im.width, 70, int(font.getlength(k)) + 2)
                bx = x + (cw - im.width) // 2
                dr.rectangle([x - 2, y - 2, x + cw + 1, y + lh + 1], fill=(48, 52, 64, 255))
                out.alpha_composite(im, (bx, y + lh - im.height))
                dr.text((x, y + lh + 4), k, font=font, fill=(220, 226, 232, 255))
                x += cw + 12
            y += lh + 30
    if scale > 1:
        out = out.resize((out.width * scale, out.height * scale), Image.NEAREST)
    return out


if only:
    sheet(only, 4, 700).save(os.path.join(d, 'sheet_' + '_'.join(only) + '_4x.png'))
else:
    sheet(ROOMS, 1).save(os.path.join(d, 'sheet_1x.png'))
    sheet(ROOMS, 2).save(os.path.join(d, 'sheet_2x.png'))
print('ok')
