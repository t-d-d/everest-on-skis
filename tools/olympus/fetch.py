"""Fetches what the ground of Olympus Mons is made from: 20 m heights and pictures measured from pairs of photographs by NASA's CTX camera, cut and controlled by the USGS (public domain).
    python tools/olympus/fetch.py
Each pair is cut to the box in build.json and kept in data/olympus/ctx/, so it is only asked for once."""
import json, pathlib, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import Window

ROOT = pathlib.Path(__file__).resolve().parents[2]
B = json.loads((ROOT / 'mountains/olympus/build.json').read_text())
OUT = ROOT / 'data/olympus/ctx'
CRS = rasterio.crs.CRS.from_proj4(B['proj'])


def cut(job):
    name, url, pixel = job
    f = OUT / f'{name}.tif'
    if f.exists():
        return f'{name}: have it'
    try:
        with rasterio.open('/vsicurl/' + url) as d:
            half = B['cut']
            w = d.window(*transform_bounds(CRS, d.crs, -half, -half, half, half)).round_offsets().round_lengths()
            w = w.intersection(Window(0, 0, d.width, d.height))
            q = max(1, round(pixel / d.res[0]))
            a = d.read(1, window=w, out_shape=(max(1, round(w.height / q)), max(1, round(w.width / q))), resampling=rasterio.enums.Resampling.average if q > 1 else rasterio.enums.Resampling.nearest)
            t = d.window_transform(w) * rasterio.Affine.scale(w.width / a.shape[1], w.height / a.shape[0])
            with rasterio.open(str(f) + '.part', 'w', driver='GTiff', height=a.shape[0], width=a.shape[1], count=1, dtype=a.dtype, crs=d.crs, transform=t, nodata=d.nodata, compress='deflate') as o:
                o.write(a, 1)
        pathlib.Path(str(f) + '.part').rename(f)
        return f'{name}: {a.shape}'
    except Exception as e:
        return f'{name}: {e!r}'[:200]


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    half = B['cut']
    w, s, e, n = transform_bounds(CRS, rasterio.crs.CRS.from_proj4('+proj=longlat +R=3396190 +no_defs'), -half, -half, half, half)
    q = f'https://stac.astrogeology.usgs.gov/api/collections/mro_ctx_controlled_usgs_dtms/items?bbox={w},{s},{e},{n}&limit=100'
    items = json.load(urllib.request.urlopen(q, timeout=60))['features']
    jobs = [(f['id'] + k, f['assets'][a]['href'], px) for f in items for k, a, px in (('_z', 'geoid_adjusted_dem', 1), ('_im', 'orthoimage', 1)) if a in f['assets']]
    print(len(items), 'pairs', flush=True)
    with ThreadPoolExecutor(int((sys.argv + [8])[1])) as p:
        for r in p.map(cut, jobs):
            print(r, flush=True)
