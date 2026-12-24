"""Where bare ice shows in the satellite picture. Works for any mountain:  python tools/ice.py
Reads data/near_s2.npz (bands red, green, blue, nir, swir16, from tools/s2.py and tools/fars2.py) and data/z.npy (heights, from tools/bake.py), both the same square of ground.
Writes assets/near_i.webp: 0 no sign of ice, 255 sure. It is a hint, not a map: snow.js decides where ice goes, and leans on this.
How: ice soaks up near infrared, and snow throws it back nearly as strongly as it does red and green. Old coarse snow is in between, so each place is compared with the snow around it.
In shade the light is blue and the test fails, so shade and rock, and a strip round each, are left at 0."""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, minimum_filter
RES=8                        # metres a square
SUN=(156.35,51.)             # where the sun was in the picture: compass direction and height in degrees. tools/s2.py prints both
DROP=(.035,.085)             # how far the near infrared must fall below the snow around it: from no sign, to sure
s=np.load('data/near_s2.npz'); z=np.load('data/z.npy').astype('f4'); n=len(z)
g={b:s[b].astype('f4') for b in ['red','green','blue','nir','swir16']} if 'red' in s else None
if g is None: # two passes side by side, joined softly
    w=np.clip(G((s['a_red']==0).astype('f4'),6)*2,0,1); g={b:s['a_'+b]*(1-w)+s['s_'+b]*w for b in ['red','green','blue','nir','swir16']}
az,el=np.radians(SUN); L=(np.sin(az)*np.cos(el),np.cos(az)*np.cos(el),np.sin(el)); gy,gx=np.gradient(G(z,1.5),RES)
lit=(-gx*L[0]+gy*L[1]+L[2])/np.sqrt(1+gx**2+gy**2); vis=(g['red']+g['green'])/2; r=g['nir']/(vis+1); snow=(g['green']-g['swir16'])/(g['green']+g['swir16']+1)
ok=(snow>.78)&(lit>.35)&(vis>5200*np.clip(lit,.35,1)); ok=minimum_filter(ok,3)
f=ok.astype('f4'); around=G(np.where(ok,r,0),40)/(G(f,40)+1e-3); usual=np.maximum(around,np.median(r[ok])-.02) # where ice is all around, compare with ordinary snow instead
i=np.where(ok,np.clip((usual-r-DROP[0])/(DROP[1]-DROP[0]),0,1),0); i=G(i,.7); print('usual snow %.3f, ice on %.1f%% of what could be judged, which is %.0f%% of the map'%(np.median(r[ok]),100*(i[ok]>.5).mean(),100*ok.mean()))
a=i[:n//2*2,:n//2*2].reshape(n//2,2,n//2,2).mean((1,3)); Image.fromarray(np.uint8(a*255)).convert('RGB').save('assets/near_i.webp',quality=70,method=6)
