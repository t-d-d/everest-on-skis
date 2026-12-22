import json,numpy as np,rasterio,concurrent.futures as cf
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
fs=json.load(open('data/s2f.json'))
c=(490692,3096692);H=49152;B=(c[0]-H,c[1]-H,c[0]+H,c[1]+H)
def rd(a):
    i,b=a
    with rasterio.open(fs[i]['assets'][b]['href']) as d:
        return a,d.read(1,window=from_bounds(*B,d.transform),out_shape=(1536,1536),boundless=True,fill_value=0,resampling=Resampling.average)
ids=['S2C_45RVM_20251112_0_L2A','S2C_45RVL_20251112_0_L2A','S2C_45RWM_20251112_0_L2A','S2C_45RWL_20251112_0_L2A']
B4=['red','green','blue','nir','swir16']
out={b:np.zeros((1536,1536),'f4') for b in B4}
with cf.ThreadPoolExecutor(10) as p: R=dict(p.map(rd,[(i,b) for i in ids for b in B4]))
for b in B4:
    for i in ids: a=R[(i,b)]; o=out[b]; o[o==0]=a[o==0]
    print(b,(out[b]==0).mean(),np.percentile(out[b],[5,50,95]))
np.savez_compressed('data/far_s2.npz',**{b:a.astype('u2') for b,a in out.items()})
# fill southern strip of near
B=(482500,3088500,498884,3104884)
def rn(b):
    with rasterio.open(fs['S2C_45RVL_20251112_0_L2A']['assets'][b]['href']) as d:
        return b,d.read(1,window=from_bounds(*B,d.transform),out_shape=(2048,2048),boundless=True,fill_value=0,resampling=Resampling.bilinear)
def rn0(b):
    with rasterio.open(fs['S2C_45RVM_20251013_1_L2A']['assets'][b]['href']) as d:
        return b,d.read(1,window=from_bounds(*B,d.transform),out_shape=(2048,2048),boundless=True,fill_value=0,resampling=Resampling.cubic)
with cf.ThreadPoolExecutor(10) as p: s=dict(p.map(rn,B4)); n=dict(p.map(rn0,B4))
np.savez_compressed('data/near_s2.npz',**{'a_'+b:n[b] for b in B4},**{'s_'+b:s[b] for b in B4})
