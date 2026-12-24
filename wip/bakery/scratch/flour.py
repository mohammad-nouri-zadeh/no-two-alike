"""Test: does sifted flour on a dark bench look real when it is computed from one density map?"""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0,'blend')
from field import lin, smooth, mix
W,H=1440,900
rng=np.random.default_rng(3)
def noise(lo,hi,beta=1.4,seed=0,ax=1,ay=1):
    r=np.random.default_rng(seed); w=np.fft.rfft2(r.standard_normal((H,W)))
    fx=np.fft.rfftfreq(W)[None]*ax; fy=np.fft.fftfreq(H)[:,None]*ay; f=np.hypot(fx,fy)
    a=1/np.maximum(f,1e-6)**beta/(1+(1/(np.maximum(f,1e-9)*hi))**6)/(1+(f*lo)**6)
    o=np.fft.irfft2(w*a,s=(H,W)); return ((o-o.mean())/o.std()).astype(np.float32)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
D=np.ones((H,W),np.float32)
# the flour thins out towards the front edge of the bench and towards the right
D*=1-smooth(-40,46,yy-690-16*noise(120,600,1.5,1)[...]) 
D*=1-smooth(-34,40,xx-1300-14*noise(120,600,1.5,2))
def hole(path,cx,cy,w,rot=0,grow=0):
    im=Image.open(path).convert('RGBA'); a=np.asarray(im).astype(np.float32)/255
    solid=((a[...,3]>.97)&(a[...,:3].max(-1)>.16)).astype(np.float32)
    solid=ndi.binary_fill_holes(ndi.binary_opening(solid>0,iterations=1)).astype(np.float32)
    k=w/im.width; m=Image.fromarray((solid*255).astype(np.uint8)).resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
    if rot: m=m.rotate(rot,resample=Image.BICUBIC,expand=True)
    m=np.asarray(m).astype(np.float32)/255
    out=np.zeros((H,W),np.float32); y0,x0=int(cy-m.shape[0]/2),int(cx-m.shape[1]/2)
    ys,xs=max(0,-y0),max(0,-x0); ye,xe=min(m.shape[0],H-y0),min(m.shape[1],W-x0)
    out[y0+ys:y0+ye,x0+xs:x0+xe]=m[ys:ye,xs:xe]; return out
holes=np.maximum(hole('r/loaf-raw.png',140,300,300),hole('r/croissant-raw.png',370,300,250))
holes=np.maximum(holes,hole('r/croissant-raw.png',372,200,250)*0)
soft=ndi.gaussian_filter(holes,1.6); near=ndi.gaussian_filter(holes,13)
D=D*(1-soft)+.34*near*(1-soft)*D     # a dusted dough leaves a little bank of flour round itself
grain=noise(1.0,3.0,.3,11); fine=noise(1.0,8,.8,12); clump=noise(5,26,1.0,13); drift=noise(60,420,1.6,14); streak=noise(6,240,1.3,15,ax=.25)
h=D*(1+.16*drift+.07*clump+.05*streak)+(.055*fine+.05*grain)*smooth(0,.5,D)
speck=smooth(1.9,3.0,noise(1.2,3.5,.4,21)+.9*smooth(.02,.5,D+.3*near+.12*drift))
cover=smooth(.16,.62,h+.12*grain+.10*fine)
cover=np.maximum(cover,.8*speck)
hh=ndi.gaussian_filter(h*6+.55*clump*D+.30*fine*D,.8)
gy,gx=np.gradient(hh); shade=np.clip(1+.30*(gx+gy)*1.0,.62,1.16)
bench=lin(sys.argv[1] if len(sys.argv)>1 else '#16302b'); b=np.ones((H,W,3),np.float32)*bench
gran=noise(2,9,.8,31); b=b*(1+.16*gran+.10*noise(20,200,1.4,32))[...,None]
b+= (smooth(2.1,3.0,noise(1.6,4,.4,33))*.035)[...,None]*lin('#d9c79a')
f=lin(sys.argv[2] if len(sys.argv)>2 else '#e9e7e0')*(shade*(1+.018*drift+.012*fine))[...,None]
thin=np.clip(cover,0,1)[...,None]
rgb=b*(1-thin)+f*thin
s=np.where(rgb<=.0031308,rgb*12.92,1.055*np.clip(rgb,0,1)**(1/2.4)-.055)
im=Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)); im.save('r/flour-test.png')
im.crop((0,120,720,520)).save('r/flour-crop.png')
