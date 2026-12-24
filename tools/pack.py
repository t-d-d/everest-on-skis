"""Squeeze the height pictures for the web. Run after anything that changes the .png files in assets/:  python tools/pack.py
The .png files are the masters. The game loads the .webp files made here, which hold exactly the same numbers in about half the space:
big grids are stored as how far each height is from a guess made from its neighbours (undone in unpack() in core.js)."""
import io,os,sys
import numpy as np
from PIL import Image
GRID=['near_h','far_h','ice']; PLAIN=['fall','up','ridge','east','face','wall','horn']
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','')

def pack(h):
    p=np.zeros_like(h); p[1:,1:]=h[:-1,1:]+h[1:,:-1]-h[:-1,:-1]; p[0,1:]=h[0,:-1]; p[1:,0]=h[:-1,0]
    r=(h-p+32768)%65536-32768; z=np.where(r>=0,2*r,-2*r-1); return np.stack([z>>8,z&255,z*0],2)
def unpack(a):
    z=a[...,0].astype(int)*256+a[...,1]; r=np.where(z&1,-(z+1)//2,z//2); return np.cumsum(np.cumsum(r,0),1)%65536
if __name__=='__main__':
    a0=a1=0
    for n in GRID+PLAIN:
        a=np.asarray(Image.open(A+n+'.png').convert('RGB')).astype(int); x=pack(a[...,0]*256+a[...,1]) if n in GRID else a
        b=io.BytesIO(); Image.fromarray(x.astype('uint8')).save(b,'WEBP',lossless=True,quality=100,method=6); y=np.asarray(Image.open(b).convert('RGB')).astype(int)
        assert (unpack(y)==a[...,0]*256+a[...,1]).all() if n in GRID else (y==a).all(), n
        open(A+n+'.webp','wb').write(b.getvalue()); s=os.path.getsize(A+n+'.png'); a0+=s; a1+=b.tell(); print(f'{n:7s} {s:8d} -> {b.tell():8d}')
    print('all',a0,'->',a1)
