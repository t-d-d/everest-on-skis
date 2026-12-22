import json,sys,urllib.request,concurrent.futures as cf,numpy as np,rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
def q(pt):
    b=json.dumps({"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":pt},"datetime":"2025-10-05T00:00:00Z/2025-11-15T00:00:00Z","limit":60}).encode()
    return json.load(urllib.request.urlopen(urllib.request.Request("https://earth-search.aws.element84.com/v1/search",b,{'content-type':'application/json'}),timeout=40))['features']
fs={}
for pt in ([86.9,27.97],[86.6,28.4],[87.4,28.4],[87.4,27.7]):
    for f in q(pt): fs[f['id']]=f
for i,f in sorted(fs.items()): 
    p=f['properties']; print(i,round(p['eo:cloud_cover'],1),p.get('s2:snow_ice_percentage'))
json.dump(fs,open('data/s2f.json','w'))
f=fs['S2C_45RVM_20251013_1_L2A']; print(f['assets']['red']['href'], f['properties'].get('view:sun_azimuth'),f['properties'].get('view:sun_elevation'),f['properties'].get('earthsearch:boa_offset_applied'))
B=(482500,3088500,498884,3104884)
def rd(b):
    with rasterio.open(f['assets'][b]['href']) as d:
        w=from_bounds(*B,d.transform); return b,d.bounds,d.read(1,window=w,out_shape=(1638,1638),boundless=True,fill_value=0,resampling=Resampling.bilinear)
with cf.ThreadPoolExecutor(5) as p:
    r=list(p.map(rd,['red','green','blue','nir','swir16']))
print(r[0][1]); np.savez_compressed('data/near_s2.npz',**{b:a for b,_,a in r})
for b,_,a in r: print(b,np.percentile(a,[1,25,50,75,99]),(a==0).mean())
