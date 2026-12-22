import numpy as np,rasterio
from rasterio.merge import merge
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
src=[rasterio.open(p) for p in ['data/N27_00_E086.tif','data/N28_00_E086.tif','data/N27_00_E087.tif','data/N28_00_E087.tif']]
m,t=merge(src,bounds=(86.2,27.4,87.7,28.6))
def rp(l,top,n,res,rs):
    o=np.zeros((n,n),'f4'); reproject(m[0],o,src_transform=t,src_crs=src[0].crs,dst_transform=from_origin(l,top,res,res),dst_crs='EPSG:32645',resampling=rs); return o
near=rp(482500,3104884,2048,8,Resampling.cubic_spline)
# exact interpolation variant keeps peaks
near2=rp(482500,3104884,2048,8,Resampling.cubic)
far=rp(490692-49152,3096692+49152,1536,64,Resampling.average)
print(near.max(),near2.max(),far.min(),far.max(),(far<=0).mean())
np.save('data/near.npy',near2);np.save('data/far.npy',far)
i=np.unravel_index(near2.argmax(),near2.shape);print('peak E,N',482500+8*i[1]+4,3104884-8*i[0]-4)
