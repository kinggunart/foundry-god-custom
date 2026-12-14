# 확대 점검: python zoom-amenity.py OUT.png SCALE file1.png file2.png ...  (어두운·밝은 바탕 두 줄)
import sys
from PIL import Image
out, sc, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert('RGBA') for f in files]
W = sum(i.width for i in ims) + 6 * (len(ims) + 1); Hh = max(i.height for i in ims)
o = Image.new('RGBA', (W, Hh * 2 + 18), (40, 44, 56, 255))
o.paste((214, 208, 196, 255), (0, Hh + 12, W, Hh * 2 + 18))
x = 6
for i in ims:
    o.alpha_composite(i, (x, 6 + Hh - i.height)); o.alpha_composite(i, (x, Hh + 12 + Hh - i.height)); x += i.width + 6
o.resize((o.width * sc, o.height * sc), Image.NEAREST).save(out)
