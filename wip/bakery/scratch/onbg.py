import sys
from PIL import Image
bg=sys.argv[1]; out=sys.argv[2]; files=sys.argv[3:]
ims=[Image.open(f).convert('RGBA') for f in files]
h=max(i.height for i in ims); w=sum(i.width for i in ims)
c=Image.new('RGBA',(w,h),bg); x=0
for i in ims: c.alpha_composite(i,(x,0)); x+=i.width
c.convert('RGB').save(out)
