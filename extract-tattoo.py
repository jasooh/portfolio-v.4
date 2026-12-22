import sys, numpy as np
from PIL import Image, ImageFilter
im=Image.open(sys.argv[1]).convert('RGB')
S=5
crops={'arc':(168,48,425,378),'drop':(258,312,332,522),'left':(30,280,232,488),'hook':(100,556,172,698)}
def smooth(a,lo,hi):
    t=np.clip((a-lo)/(hi-lo),0,1); return t*t*(3-2*t)
for n,b in crops.items():
    c=im.crop(b); c=c.resize((c.width*S,c.height*S),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6))
    a=np.asarray(c).astype(float)
    red=np.clip((a[...,0]-a[...,1:].mean(2))/255,0,1)
    dark=1-a.max(2)/255
    ink=smooth(dark,.24,.44)*(1-smooth(red,.12,.25))
    r=smooth(red,.16,.34)
    if n=='arc':   # drop the scale bracket on the right edge
        r[:, int(250*S):]=0
    def save(mask,rgb,name):
        o=np.zeros(mask.shape+(4,),np.uint8); o[...,:3]=rgb; o[...,3]=(mask*255).astype(np.uint8)
        Image.fromarray(o).save(f'mockup/assets/{name}.png',optimize=True)
    save(ink,(0,0,0),n+'-ink')
    if r.sum()>500: save(r,(200,16,46),n+'-lily')
# single lilies, natural tone kept
for n,b in {'lily-a':(358,138,404,184),'lily-b':(80,326,124,370)}.items():
    c=im.crop(b); c=c.resize((c.width*8,c.height*8),Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.8))
    a=np.asarray(c).astype(float); red=np.clip((a[...,0]-a[...,1:].mean(2))/255,0,1)
    o=np.dstack([a,smooth(red,.14,.3)*255]).astype(np.uint8); Image.fromarray(o).save(f'mockup/assets/{n}.png',optimize=True)
# contact sheet
import glob
fs=sorted(glob.glob('mockup/assets/*.png')); W=Image.new('RGB',(1500,1000),(236,237,239)); x=y=0
for f in fs:
    i=Image.open(f); i.thumbnail((370,480)); W.paste(i,(x,y),i); x+=375
    if x>=1500: x=0;y+=500
W.save(sys.argv[2])
