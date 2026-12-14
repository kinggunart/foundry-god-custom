import sys
from PIL import Image, ImageColor
PAL={'o':'#120d14','F':'#ec7c2c','f':'#fbae55','G':'#b5501f','g':'#5a2a1e','h':'#3a1d18',
 'S':'#fdedd6','s':'#efcfa8','t':'#c99a74','e':'#1b1626','n':'#2c1a20','p':'#f3b4a2',
 'M':'#d3dbe6','m':'#8f9aab','k':'#58617a','W':'#ffffff',
 'B':'#3f72d6','b':'#2a4c9e','D':'#1b2f68','r':'#6b4330','R':'#4a2c22','Y':'#f6c650','y':'#b07a24'}
# left halves (cols 0-9); right half mirrored with shading
L=[
"...oo.....",
"..ogfo....",
"..oFpfo...",
"..oFpfFooo",
"..oFFfffff",
".oFFffffff",
".oFFFfffFF",
".oFFFFFFFF",
".oFFFFFFFF",
".oSFFFFFFF",
".oSSFFeFFF",
".oSSSSSSFn",
"oSSSSSSSSt",
".osSSSSSSS",
"...oootttt",
# body
"...oMMMoBB",
"..oMWMMoBB",
"..ommmoBMW",
"..oGgoBBMM",
"..oggobBmm",
"...ooorrrY",
".....oBBBb",
".....obBBb",
".....oggo.",
".....oooo.",
]
ALWAYS={'f':'F','W':'M'}
OUTER={'F':'G','S':'s','s':'t','M':'m','m':'k','B':'b','G':'g','g':'h','r':'R'}
rows=[]
for y,l in enumerate(L):
    assert len(l)==10,(y,l)
    right=[]
    for i,c in enumerate(reversed(l)):
        x=10+i
        c=ALWAYS.get(c,c)
        if x>=15 or (x>=13 and y>=15): c=OUTER.get(c,c)
        right.append(c)
    rows.append(list(l)+right)
H=len(rows)
for _ in range(3): rows.append(['.']*20)
def put(x,y,c): rows[y][x]=c
# tail peeking on the right, behind the body
for y,seg in [(20,{16:'o',17:'o'}),(21,{15:'o',16:'F',17:'G',18:'o'}),(22,{15:'F',16:'F',17:'G',18:'o'}),
              (23,{15:'S',16:'S',17:'s',18:'o'}),(24,{15:'o',16:'o',17:'o'})]:
    for x,c in seg.items(): put(x,y,c)
# sword in the left-side paw, point down
for y,seg in [(20,{3:'y'}),(21,{1:'o',2:'Y',3:'Y',4:'y',5:'o'}),(22,{2:'o',3:'W',4:'o'}),(23,{2:'o',3:'M',4:'o'}),
              (24,{2:'o',3:'M',4:'o'}),(25,{2:'o',3:'m',4:'o'}),(26,{3:'o'})]:
    for x,c in seg.items(): put(x,y,c)
# crossguard outline above/below
put(1,20,'o'); put(2,20,'o'); put(4,20,'o'); put(5,20,'o')
im=Image.new('RGBA',(20,len(rows)),(0,0,0,0))
for y,r in enumerate(rows):
    for x,c in enumerate(r):
        if c!='.': im.putpixel((x,y),ImageColor.getrgb(PAL[c])+(255,))
im.save(sys.argv[1]); print(im.size)
print('\n'.join(''.join(r) for r in rows))
