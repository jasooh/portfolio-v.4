"""Trace the tattoo drawing into clean SVG outlines (line layer plus three-tone lilies)."""
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw
src=Image.open(sys.argv[1]).convert('RGB'); S=6
X0,Y0,X1,Y1=26,44,428,524
im=src.crop((X0,Y0,X1,Y1)); W,H=im.size
def up(a,blur): 
    i=Image.fromarray(np.clip(a*255,0,255).astype(np.uint8)).resize((a.shape[1]*S,a.shape[0]*S),Image.LANCZOS)
    return np.asarray(i.filter(ImageFilter.GaussianBlur(blur))).astype(float)/255
a=np.asarray(im).astype(float)
red=np.clip((a[...,0]-a[...,1:].mean(2))/255,0,1); dark=1-a.max(2)/255
ink=dark*(red<.10)
# lift faint thin strokes relative to their surroundings
def boxmax(z,r): return np.asarray(Image.fromarray((z*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2*r+1))).astype(float)/255
norm=ink/np.maximum(boxmax(ink,3),.34)
# the pale, unfinished lower sleeve is left out; the left sprig uses a plain threshold there
m=Image.new('L',(W,H),255); d=ImageDraw.Draw(m)
sleeve=[(95,330),(100,300),(135,285),(200,275),(236,268),(262,300),(236,420),(200,480),(20,480),(20,452),(74,446),(84,400)]
pts=[(x-X0,y-Y0) for x,y in [(98,452),(112,400),(150,358),(200,340),(232,284),(262,284),(258,330),(236,440),(205,524),(26,524),(26,488),(96,488)]]
d.polygon(pts,fill=0); keep=np.asarray(m)/255.
br=np.zeros((H,W)); br[:, :]=1; br[:, 424-X0:]=0
left=np.zeros((H,W)); left[278-Y0:490-Y0, :232-X0]=1
line=np.where(left>0,np.clip(ink*1.9,0,1),norm*np.clip(ink*6,0,1))*keep*br
line[ink<.09]=0
def segs(z,t):
    """marching squares -> closed loops"""
    z=np.pad(z,1); b=z>t; nxt={}
    h,w=z.shape
    idx=b[:-1,:-1]*8+b[:-1,1:]*4+b[1:,1:]*2+b[1:,:-1]*1
    ys,xs=np.nonzero((idx>0)&(idx<15))
    f=lambda p,q:(t-p)/(q-p) if q!=p else .5
    T={1:[('L','B')],2:[('B','R')],3:[('L','R')],4:[('R','T')],5:[('L','T'),('R','B')],6:[('B','T')],7:[('L','T')],8:[('T','L')],9:[('T','B')],10:[('T','R'),('B','L')],11:[('T','R')],12:[('R','L')],13:[('R','B')],14:[('B','L')]}
    P={}
    for y,x in zip(ys,xs):
        for s,e in T[int(idx[y,x])]:
            def k(c): return {'T':('h',y,x),'B':('h',y+1,x),'L':('v',y,x),'R':('v',y,x+1)}[c]
            def pt(c):
                if c in'TB': yy=y+(c=='B'); return (x+f(z[yy,x],z[yy,x+1]),yy)
                xx=x+(c=='R'); return (xx,y+f(z[y,xx],z[y+1,xx]))
            nxt[k(s)]=k(e); P[k(s)]=pt(s); P[k(e)]=pt(e)
    out=[]
    while nxt:
        s,_=next(iter(nxt.items())); c=s; L=[]
        while c in nxt: L.append(P[c]); c=nxt.pop(c)
        if len(L)>8: out.append(np.array(L)-1)
    return out
def smooth(L,sig):
    n=len(L); r=int(sig*3); 
    if n<r*2+2: return L
    k=np.exp(-.5*(np.arange(-r,r+1)/sig)**2); k/=k.sum()
    E=np.vstack([L[-r:],L,L[:r]]); return np.stack([np.convolve(E[:,i],k,'valid') for i in (0,1)],1)
def rdp(L,eps):
    if len(L)<4: return L
    st=[(0,len(L)-1)]; keep=np.zeros(len(L),bool); keep[[0,-1]]=1
    while st:
        i,j=st.pop()
        if j-i<2: continue
        p,q=L[i],L[j]; v=q-p; n=np.hypot(*v); w=L[i+1:j]-p
        dd=np.abs(v[0]*w[:,1]-v[1]*w[:,0])/n if n>1e-9 else np.hypot(w[:,0],w[:,1])
        k=dd.argmax()
        if dd[k]>eps: k+=i+1; keep[k]=1; st+=[(i,k),(k,j)]
    return L[keep]
def path(z,t,sig=2.6,eps=.42,amin=170):
    out=[]
    for L in segs(z,t):
        x,y=L.T; A=abs(np.dot(x,np.roll(y,1))-np.dot(y,np.roll(x,1)))/2
        if A<amin: continue
        L=smooth(L,sig); L=np.vstack([L,L[:1]]); L=rdp(L,eps)[:-1]
        if len(L)<3: continue
        M=(L+np.roll(L,-1,0))/2; F=lambda p:f'{p[0]/S:.2f} {p[1]/S:.2f}'
        # smooth joins on gentle turns, true points on the barbs
        s=f'M{F(M[-1])}'
        for i,p in enumerate(L):
            u=p-L[i-1]; v=L[(i+1)%len(L)]-p; c=np.dot(u,v)/(np.hypot(*u)*np.hypot(*v)+1e-9)
            s+= f'L{F(p)}L{F(M[i])}' if c<.1 else f'Q{F(p)} {F(M[i])}'
        out.append(s+'Z')
    return ''.join(out),len(out)
lp,n=path(up(line,1.9),.45,2.6,.55)
sw=line.copy(); sw[:, :226]=0; sw[:, 308:]=0; sw[:274]=0
open('assets/sword.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="228 268 82 204"><path fill-rule="evenodd" d="'+path(up(sw,1.9),.45,2.6,.55)[0]+'"/></svg>')
def lilies(redz,darkz):
    r=up(redz,1.8); d=up(darkz,2.2)*(r>.05)
    return [path(r,.17,3)[0],path(d,.60,3)[0],path(d,.80,3)[0]]
tone=np.where(red>.10,1-a[...,1:].mean(2)/255,0)
rm=red.copy()*br; rm[keep<.5]=0; tone*=(keep>.5)*br
L3=lilies(rm,tone); C=['#c8283c','#a50f22','#6d0412']
V=f'viewBox="0 0 {W} {H}"'
open('assets/tattoo-line.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" {V}><path fill-rule="evenodd" d="{lp}"/></svg>')
open('assets/tattoo-lilies.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" {V}>'+''.join(f'<path fill="{c}" fill-rule="evenodd" d="{p}"/>' for c,p in zip(C,L3))+'</svg>')
bx=(78-X0,324-Y0,126-X0,372-Y0)
open('assets/lily.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bx[0]} {bx[1]} 48 48">'+''.join(f'<path fill="{c}" fill-rule="evenodd" d="{p}"/>' for c,p in zip(C,lilies(rm*(np.arange(W)<128-X0),tone*(np.arange(W)<128-X0))))+'</svg>')
print(n,'shapes')
