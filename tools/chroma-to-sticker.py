#!/usr/bin/env python3
"""
크로마키 그린(#00FF00) 이미지를 투명 배경 + 흰색 2D 스티커 레이어 PNG로 변환.
사용법:
  python tools/chroma-to-sticker.py input.png public/assets/stickers/claude_architect.png
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

def chroma_to_sticker(src_path: str, dst_path: str, border_px: int = 5):
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    # 1. 크로마키 그린 제거 + 그린 스필 억제
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            max_rb = max(r, b)
            greenness = g - max_rb
            if g > 140 and greenness > 45:
                px[x, y] = (0, 0, 0, 0)
            elif g > 100 and greenness > 20:
                matte = max(0.0, min(1.0, 1.0 - (greenness - 20) / 30.0))
                alpha = int(a * matte)
                new_g = min(g, max_rb + 10)
                px[x, y] = (r, new_g, b, alpha)

    # 2. 투명 여백 자동 크롭
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    # 3. 2D 흰색 스티커 외곽선 합성
    pad = border_px + 4
    nw, nh = img.size[0] + pad * 2, img.size[1] + pad * 2
    canvas = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
    canvas.paste(img, (pad, pad))

    alpha = canvas.split()[3]
    dilated = alpha.filter(ImageFilter.MaxFilter(border_px * 2 + 1))
    outline = Image.new("RGBA", (nw, nh), (255, 255, 255, 255))
    outline.putalpha(dilated)

    result = Image.alpha_composite(outline, canvas)
    out = Path(dst_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    result.save(out, "PNG")
    print(f"SAVED: {out} ({result.size[0]}x{result.size[1]})")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python tools/chroma-to-sticker.py <input> <output.png>")
        sys.exit(1)
    chroma_to_sticker(sys.argv[1], sys.argv[2])
