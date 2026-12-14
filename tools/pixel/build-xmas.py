# 로비 크리스마스 트리 (손도트 1배 격자 → 아틀라스)
# 원본: tools/pixel/xmas/tree.source.json (글자 1개 = 픽셀 1개, 손으로 찍은 격자. 여기서 고친다)
# 출력: public/assets/guild/px/xmas/tree.png (반짝임 3프레임 + 발광 마스크, 가로 한 줄) · tree.json
# 반짝임 프레임끼리는 전구 픽셀(5·6·7)만 바뀐다 → 실루엣·피벗 동일.
# 사용: python -I tools/pixel/build-xmas.py [--preview 미리보기.png]
import sys, os, json
from PIL import Image, ImageColor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(HERE, 'xmas', 'tree.source.json')
OUT = os.path.join(ROOT, 'public', 'assets', 'guild', 'px', 'xmas')


def rgba(h):
    r, g, b = ImageColor.getrgb(h)[:3]
    return (r, g, b, 255)


def render(src, on_groups=None, glow=False):
    w, h = src['size']
    grid = src['grid']
    assert len(grid) == h and all(len(r) == w for r in grid), 'grid size mismatch'
    pal, lights, emis = src['palette'], src['lights'], set(src['emissive'])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(grid):
        for x, c in enumerate(row):
            if c == '.':
                continue
            if glow:
                if c not in emis:
                    continue
                col = lights[c]['on'] if c in lights else pal[c]
            elif c in lights:
                col = lights[c]['on'] if c in on_groups else lights[c]['off']
            else:
                if c not in pal:
                    raise KeyError(f'unknown char {c!r} at {x},{y}')
                col = pal[c]
            px[x, y] = rgba(col)
    return im


def build():
    src = json.load(open(SRC, encoding='utf-8'))
    w, h = src['size']
    frames = [render(src, set(f['on'])) for f in src['frames']]
    glow = render(src, glow=True)
    sheet = Image.new('RGBA', (w * (len(frames) + 1), h), (0, 0, 0, 0))
    for i, f in enumerate(frames + [glow]):
        sheet.paste(f, (i * w, 0))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, 'tree.png'))
    fx, fy = src['foot']
    names = [f['name'] for f in src['frames']] + ['glow']
    meta = {
        'image': 'tree.png',
        'frameW': w, 'frameH': h,
        'frames': names,
        'frameRects': {n: [i * w, 0, w, h] for i, n in enumerate(names)},
        'anim': {'twinkle': names[:-1], 'fps': 3, 'loop': True},
        'glowFrame': 'glow',
        'glowNote': '발광 마스크: 별·전구 픽셀만 불투명(색 그대로), 나머지 투명. 밤에 additive로 겹쳐 쓴다.',
        'foot': [fx, fy],
        'footNote': '트리 밑동 가운데(2×2 발자국의 가운데 꼭짓점)가 놓이는 프레임 픽셀 좌표',
        'anchor': [fx, fy - 32],
        'anchorNote': 'map3 소품 규칙: 원점 칸(발자국 왼쪽 위 칸) 마름모 위 꼭짓점이 놓이는 픽셀 = foot − (0, 32)',
        'footprint': src['footprint'],
        'tile': [64, 32],
        'blocking': True,
    }
    json.dump(meta, open(os.path.join(OUT, 'tree.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    return src, frames, glow


def preview(path, src, frames, glow):
    w, h = src['size']
    fx, fy = src['foot']
    px_root = os.path.join(ROOT, 'public', 'assets', 'guild', 'px')
    light, dark = (226, 222, 210, 255), (34, 36, 44, 255)
    tree = frames[0]

    def on(bg, im, s=1):
        c = Image.new('RGBA', (im.width * s + 8, im.height * s + 8), bg)
        c.alpha_composite(im.resize((im.width * s, im.height * s), Image.NEAREST), (4, 4))
        return c

    tiles = [on(light, tree), on(dark, tree)] + [on(dark, f) for f in frames[1:]] + [on((0, 0, 0, 255), glow)]
    big = [on(light, tree, 3), on(dark, tree, 3)]
    # 로비 바닥 위 1배 합성 + 길드원 하나
    bg = Image.open(os.path.join(px_root, 'map_v3', 'bg.png')).convert('RGBA')
    m = json.load(open(os.path.join(px_root, 'map_v3', 'map.json'), encoding='utf-8'))
    gx, gy = 21, 24  # 로비 가운데 근처 꼭짓점
    sx, sy = m['ox'] + 32 * (gx - gy), m['oy'] + 16 * (gx + gy)
    cw, ch = 200, 140
    scene = bg.crop((sx - cw // 2, sy - ch // 2 - 30, sx + cw // 2, sy + ch // 2 - 30))
    fx0, fy0 = cw // 2, ch // 2 + 30
    cm = json.load(open(os.path.join(px_root, 'chars_v5', 'chars.json'), encoding='utf-8'))
    ch_img = Image.open(os.path.join(px_root, 'chars_v5', 'claude_knight.png')).convert('RGBA').crop((0, 0, cm['frameW'], cm['frameH']))
    scene.alpha_composite(tree, (fx0 - fx, fy0 - fy))
    scene.alpha_composite(ch_img, (fx0 + 52 - cm['foot'][0], fy0 + 10 - cm['foot'][1]))
    scene2 = scene.resize((cw * 2, ch * 2), Image.NEAREST)

    pad = 8
    row1_w = sum(t.width for t in tiles) + pad * (len(tiles) - 1)
    row2_w = sum(t.width for t in big) + pad + cw + pad + cw * 2
    W = max(row1_w, row2_w) + pad * 2
    H = pad + max(t.height for t in tiles) + pad + max(big[0].height, ch * 2) + pad
    out = Image.new('RGBA', (W, H), (90, 90, 96, 255))
    x = pad
    for t in tiles:
        out.alpha_composite(t, (x, pad)); x += t.width + pad
    y2 = pad + max(t.height for t in tiles) + pad
    x = pad
    for t in big:
        out.alpha_composite(t, (x, y2)); x += t.width + pad
    out.alpha_composite(scene, (x, y2)); x += cw + pad
    out.alpha_composite(scene2, (x, y2))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.save(path)


if __name__ == '__main__':
    src, frames, glow = build()
    if '--preview' in sys.argv:
        preview(sys.argv[sys.argv.index('--preview') + 1], src, frames, glow)
    print('ok', OUT)
