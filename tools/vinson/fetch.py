"""Fetches the finest free heights of Antarctica for Vinson: REMA, 2 m, measured from pairs of satellite pictures. No login.
    python tools/vinson/fetch.py          data/vinson/rema8.tif: means over 8 m squares, for the whole near map
    python tools/vinson/fetch.py fine     data/vinson/fine.tif: every 2 m square of the box called run in build.json
Howat, I. and others (2022), The Reference Elevation Model of Antarctica: Mosaics, Version 2, doi:10.7910/DVN/EBW8UC. CC BY 4.0"""
import concurrent.futures as cf, pathlib, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from mountain import HALF, Mountain

AT = 'https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/rema/mosaics/v2.0/2m/{r}_{c}/{r}_{c}_{a}_{b}_2m_v2.0_dem.tif'


def get(m, box, step, name):
    """the heights in a box (west, south, east, north on our grid), a mean over each square of step metres. They are above the ellipsoid, not above the sea: tools/ground.py puts that right"""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT
    from rasterio.warp import transform_bounds
    w, s, e, n = box
    how = dict(crs=m.crs, transform=from_origin(w, n, step, step), width=round((e - w) / step), height=round((n - s) / step))
    x0, y0, x1, y1 = transform_bounds(m.crs, 'EPSG:3031', *box)
    five = lambda v: range(int((v[0] + 3e6) // 5e4), int((v[1] + 3e6) // 5e4) + 1)  # files 50 km across, four to a square of 100 km
    urls = [AT.format(r=j // 2 + 1, c=i // 2 + 1, a=j % 2 + 1, b=i % 2 + 1) for j in five((y0, y1)) for i in five((x0, x1))]

    def one(u):
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(u) as d, WarpedVRT(d, resampling=Resampling.average if step > 2 else Resampling.cubic, nodata=-9999, **how) as v:
            return v.read(1)
    out = np.full((how['height'], how['width']), -9999, 'f4')
    with cf.ThreadPoolExecutor(4) as p:
        for a in p.map(one, urls):
            out = np.where(out < -900, a, out)
    with rasterio.open(m.data / name, 'w', driver='GTiff', count=1, dtype='float32', nodata=-9999, compress='deflate', predictor=3, tiled=True, **how) as o:
        o.write(out, 1)
    print(f'  {name}  {(m.data / name).stat().st_size / 1e6:.0f} MB from {len(urls)} files, empty: {100 * (out < -900).mean():.2f}%, {out[out > -900].min():.0f} to {out.max():.0f} m')


if __name__ == '__main__':
    m = Mountain('vinson')
    if 'fine' in sys.argv:
        b = m.build['run']
        get(m, (m.E + b['x'] - 40, m.N - b['z'] - b['h'] - 40, m.E + b['x'] + b['w'] + 40, m.N - b['z'] + 40), 2, 'fine.tif')
    else:
        get(m, m.box(HALF + 200), 8, 'rema8.tif')
