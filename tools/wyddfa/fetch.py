"""Fetches the ground of Yr Wyddfa as Wales measured it by laser from the air: 1 m LiDAR of 2020 to 2023, Welsh Government, Open Government Licence 3.0. Nothing needs a login.
    python tools/wyddfa/fetch.py        laser4.tif: 4 m heights for the whole near map; run.tif: 1 m heights for the squares he skis in (FINE); and the 30 m Copernicus heights for the land beyond
Each square kilometre is a file of about 3 MB, and there are some 300. What has been fetched is kept, so it can be run again after a break."""
import json, pathlib, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import fetch as common
from mountain import HALF, Mountain

CRS = 'EPSG:27700'
LIST = 'https://datamap.gov.wales/geoserver/wfs?'
FINE = (256, 353, 266, 361)  # the kilometre squares kept at 1 m: west, south, east, north


def ask(url, tries=5):
    for k in range(tries):
        try:
            return urllib.request.urlopen(url, timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
        except OSError:
            pass
        time.sleep(2 + 3 * k)
    raise SystemExit(f'no answer: {url}')


def listed(m, box):
    f = m.data / 'tiles.json'
    if not f.exists():
        q = dict(service='WFS', version='1.1.0', request='GetFeature', typeName='geonode:welsh_government_lidar_tile_catalogue_2020_2023', outputFormat='application/json', srsName=CRS, bbox=','.join(map(str, box)) + ',' + CRS)
        f.write_bytes(ask(LIST + urllib.parse.urlencode(q)))
    return [q['properties'] for q in json.loads(f.read_text())['features']]


def square(m, url):
    """one file: its 4 m means, and the whole of it if it is one he skis in"""
    f = m.data / 'squares' / (url.rsplit('/', 1)[-1][:-4] + '.npz')
    if not f.exists():
        d = ask('https://' + url)
        if d is None:
            return None
        with MemoryFile(d) as q, q.open() as t:
            a = t.read(1).astype('f4')
            w, n = round(t.transform.c), round(t.transform.f)
            assert t.res == (1, 1), (url, t.res)
            a[(a == t.nodata) | (a < -50) | (a > 1200)] = np.nan
        whole = np.full((1000, 1000), np.nan, 'f4')
        W, N = w // 1000, -(-n // 1000)
        r, c = N * 1000 - n, w - W * 1000
        a = a[:1000 - r, :1000 - c]
        whole[r:r + a.shape[0], c:c + a.shape[1]] = a
        with np.errstate(all='ignore'):
            four = np.nanmean(whole.reshape(250, 4, 250, 4), (1, 3))
        fine = FINE[0] <= W < FINE[2] and FINE[1] < N <= FINE[3]
        np.savez_compressed(f, at=(W, N), four=four, one=whole if fine else np.zeros(0))
    return np.load(f)


def write(f, a, w, n, step):
    with rasterio.open(f, 'w', driver='GTiff', height=a.shape[0], width=a.shape[1], count=1, dtype='float32', crs=CRS, transform=from_origin(w, n, step, step), nodata=np.nan, compress='deflate', predictor=3, tiled=True) as o:
        o.write(a, 1)
    print(f'{f.name}: {a.shape}, {100 * np.isfinite(a).mean():.0f}% of it measured, {np.nanmin(a):.0f} to {np.nanmax(a):.0f} m')


if __name__ == '__main__':
    m = Mountain('wyddfa')
    (m.data / 'squares').mkdir(exist_ok=True)
    w, s, e, n = transform_bounds(m.crs, CRS, *m.box(HALF + 200))
    w, s, e, n = int(w // 1000), int(s // 1000), int(-(-e // 1000)), int(-(-n // 1000))
    urls = sorted({q['dtm_link'] for q in listed(m, (w * 1000, s * 1000, e * 1000, n * 1000))})
    print(len(urls), 'files for', (e - w) * (n - s), 'squares', flush=True)
    a = np.full(((n - s) * 250, (e - w) * 250), np.nan, 'f4')
    b = np.full(((FINE[3] - FINE[1]) * 1000, (FINE[2] - FINE[0]) * 1000), np.nan, 'f4')
    with ThreadPoolExecutor(5) as p:
        for k, q in enumerate(p.map(lambda u: square(m, u), urls)):
            if q is None:
                print('missing', urls[k])
                continue
            (W, N), four, one = q['at'], q['four'], q['one']
            if w <= W < e and s < N <= n:
                c = a[(n - N) * 250:(n - N + 1) * 250, (W - w) * 250:(W - w + 1) * 250]
                c[:] = np.where(np.isfinite(four), four, c)
            if one.size:
                c = b[(FINE[3] - N) * 1000:(FINE[3] - N + 1) * 1000, (W - FINE[0]) * 1000:(W - FINE[0] + 1) * 1000]
                c[:] = np.where(np.isfinite(one), one, c)
            if k % 40 == 0:
                print(k, flush=True)
    write(m.data / 'laser4.tif', a, w * 1000, n * 1000, 4)
    write(m.data / 'run.tif', b, FINE[0] * 1000, FINE[3] * 1000, 1)
    for t in common.tiles(m):  # some are nothing but sea, and there is no file for those
        f = m.data / (t + '.tif')
        if not f.exists():
            d = ask(common.DEM.format(f'Copernicus_DSM_COG_10_{t}_00_DEM'))
            print(t, 'sea' if d is None else f'{len(d) / 1e6:.0f} MB')
            if d:
                f.write_bytes(d)
