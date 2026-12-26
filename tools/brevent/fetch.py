"""Fetches the ground of the Brévent as France measured it by laser from the air: LiDAR HD, IGN, Licence Ouverte 2.0. Nothing needs a login.
    python tools/brevent/fetch.py        laser4.tif: 4 m heights for the whole near map; run.tif: half-metre heights for the box called run in build.json; crag.tif: the same for the very top, with what stands on it
It covers France only, so beyond the crest of Mont Blanc the 30 m heights stay."""
import pathlib, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from mountain import HALF, Mountain

CRS, LAYER = 'EPSG:2154', 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'


def tile(w, n, size, px, layer=LAYER):
    q = dict(SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', LAYERS=layer, STYLES='', CRS=CRS, BBOX=f'{w},{n - size},{w + size},{n}', WIDTH=px, HEIGHT=px, FORMAT='image/x-bil;bits=32')
    for k in range(5):
        try:
            d = urllib.request.urlopen('https://data.geopf.fr/wms-r/wms?' + urllib.parse.urlencode(q), timeout=60).read()
            if len(d) == px * px * 4:
                a = np.frombuffer(d, '<f4').reshape(px, px).copy()
                a[(a < -50) | (a > 5000)] = np.nan
                return a
        except OSError:
            pass
        time.sleep(2 + 2 * k)
    raise SystemExit(f'no answer for {w}, {n}')


def get(m, box, step, name, size=1000, mean=1, layer=LAYER):
    """heights in metres every step metres, each the mean of mean x mean measured ones"""
    f = m.data / name
    if f.exists():
        return print(f'{name}: have it')
    w, s, e, n = transform_bounds(m.crs, CRS, *box)
    w, s, e, n = (np.floor(w / size) * size, np.floor(s / size) * size, np.ceil(e / size) * size, np.ceil(n / size) * size)
    k = round(size / step)
    out = np.full((round((n - s) / size) * k, round((e - w) / size) * k), np.nan, 'f4')

    def one(a):
        i, j = a
        t = tile(w + j * size, n - i * size, size, k * mean, layer)
        out[i * k:i * k + k, j * k:j * k + k] = t.reshape(k, mean, k, mean).mean((1, 3))
    with ThreadPoolExecutor(8) as p:
        list(p.map(one, np.ndindex(out.shape[0] // k, out.shape[1] // k)))
    with rasterio.open(f, 'w', driver='GTiff', height=out.shape[0], width=out.shape[1], count=1, dtype='float32', crs=CRS, transform=from_origin(w, n, step, step), nodata=np.nan, compress='deflate', predictor=3, tiled=True) as o:
        o.write(out, 1)
    print(f'{name}: {out.shape}, {100 * np.isfinite(out).mean():.0f}% of it measured, {np.nanmin(out):.0f} to {np.nanmax(out):.0f} m')


if __name__ == '__main__':
    m = Mountain('brevent')
    r = m.build['run']
    get(m, (m.E + r['x'] - 60, m.N - r['z'] - r['h'] - 60, m.E + r['x'] + r['w'] + 60, m.N - r['z'] + 60), .5, 'run.tif')
    # the summit crag was taken for a building and left out of the bare ground, so its top comes from the heights of everything
    get(m, (m.E - 2870, m.N + 4000, m.E - 2795, m.N + 4075), .5, 'crag.tif', 100, layer=LAYER.replace('MNT', 'MNS'))
    get(m, m.box(HALF + 200), 4, 'laser4.tif', 2000, 2)
