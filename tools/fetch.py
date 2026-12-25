"""Download what the ground is made from: heights (Copernicus, 30 m) and satellite pictures (Sentinel-2, 10 m). Both are free to use and need no login.
    python tools/fetch.py k2          heights and pictures
    python tools/fetch.py k2 list     which pictures there are between the dates in build.json, clearest first
    python tools/fetch.py k2 look     the twelve clearest of the middle of the map, on one sheet: data/k2/look.png
In build.json, picture.near and picture.far may name the pictures to use, best first. Left out, the clearest ones are taken, but clear over the whole picture is not clear over the summit, so look. Snow is blue in the sheet, rock is brown and cloud is white: cloud comes out as rock. Fresh snow hides the rock, and low sun hides half the mountain."""
import concurrent.futures as cf, json, math, sys, urllib.request
import numpy as np
from mountain import Mountain, FHALF, HALF, N, FN

BANDS = ['red', 'green', 'blue', 'nir', 'swir16']
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif'


def tiles(m):
    w, s, e, n = m.build.get('box') or m.bounds()
    for lat in range(math.floor(s), math.floor(n) + 1):
        for lon in range(math.floor(w), math.floor(e) + 1):
            yield f"{'NS'[lat < 0]}{abs(lat):02d}_00_{'EW'[lon < 0]}{abs(lon):03d}"


def heights(m):
    def get(t):
        f = m.data / (t + '.tif')
        if not f.exists():
            url = DEM.format(f'Copernicus_DSM_COG_10_{t}_00_DEM')
            part = f.with_suffix('.part')
            urllib.request.urlretrieve(url, part)
            part.rename(f)
        return f'{t}  {f.stat().st_size / 1e6:.0f} MB'
    with cf.ThreadPoolExecutor(4) as p:
        for r in p.map(get, tiles(m)):
            print(' ', r)


def scenes(m):
    """every picture that touches the map, clearest first"""
    f = m.data / 'scenes.json'
    if f.exists():
        return json.loads(f.read_text())
    w, s, e, n = m.bounds()
    a, b = m.build['picture']['dates']
    q = {'collections': ['sentinel-2-l2a'], 'bbox': [w, s, e, n], 'datetime': f'{a}T00:00:00Z/{b}T23:59:59Z', 'limit': 200}
    r = urllib.request.Request('https://earth-search.aws.element84.com/v1/search', json.dumps(q).encode(), {'content-type': 'application/json'})
    out = [
        dict(id=i['id'], cloud=i['properties']['eo:cloud_cover'], sun=[i['properties']['view:sun_azimuth'], i['properties']['view:sun_elevation']], box=i['bbox'], epsg=i['properties'].get('proj:epsg') or int(i['properties']['proj:code'].split(':')[1]), url={k: i['assets'][k]['href'] for k in BANDS})
        for i in json.load(urllib.request.urlopen(r, timeout=60))['features']
    ]
    out.sort(key=lambda i: i['cloud'])
    f.write_text(json.dumps(out))
    return out


def read(m, half, n, use):
    """one mosaic of the map from several pictures: each fills what the ones before it left empty"""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.vrt import WarpedVRT
    from rasterio.transform import from_origin

    def one(a):
        s, b = a
        w, _, _, north = m.box(half)
        with rasterio.open(s['url'][b]) as d, WarpedVRT(d, crs=m.crs, transform=from_origin(w, north, 2 * half / n, 2 * half / n), width=n, height=n, resampling=Resampling.average if half > HALF else Resampling.cubic, nodata=0) as v:
            return v.read(1)
    out = {b: np.zeros((n, n), 'u2') for b in BANDS}
    with cf.ThreadPoolExecutor(8) as p:
        got = list(p.map(one, [(s, b) for s in use for b in BANDS]))
    for i, (s, b) in enumerate([(s, b) for s in use for b in BANDS]):
        o = out[b]
        o[o == 0] = got[i][o == 0]
    print('  empty: %.1f%%' % (100 * (out['red'] == 0).mean()))
    return out


def choose(m, half, ids):
    """the pictures named in build.json, or the clearest ones, taken until the map is covered"""
    all_ = scenes(m)
    if ids:
        return [next(s for s in all_ if s['id'] == i) for i in ids]
    e = np.linspace(-half, half, 25)
    lon, lat = (a.ravel() for a in m.lonlat(*(g.ravel() for g in np.meshgrid(e, e))))
    left, use = np.ones(len(lon), bool), []
    for s in all_:
        w, so, ea, no = s['box']
        k = left & (lon > w) & (lon < ea) & (lat > so) & (lat < no)
        if k.sum() > 6:
            use.append(s)
            left &= ~k
    return use


def pictures(m):
    p = m.build['picture']
    for name, half, n in (('near', HALF, N), ('far', FHALF, FN)):
        f = m.data / f'{name}_s2.npz'
        if f.exists():
            continue
        use = choose(m, half, p.get(name))
        print(f'  {name}:', ', '.join(f"{s['id']} (cloud {s['cloud']:.1f}%, sun {s['sun'][0]:.0f} at {s['sun'][1]:.0f})" for s in use))
        np.savez_compressed(f, **read(m, half, n, use))
        (m.data / f'{name}_sun.json').write_text(json.dumps(use[0]['sun']))


def look(m, half=5000, n=400):
    import rasterio
    from PIL import Image, ImageDraw
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT
    lon, lat = (v[0] for v in m.lonlat(0, 0))

    def one(s):
        o = []
        for b in ('swir16', 'nir', 'green'):
            with rasterio.open(s['url'][b]) as d, WarpedVRT(d, crs=m.crs, transform=from_origin(m.E - half, m.N + half, 2 * half / n, 2 * half / n), width=n, height=n) as v:
                o.append(v.read(1))
        im = Image.fromarray(np.uint8(np.clip(np.dstack(o) / 11000, 0, 1) ** .7 * 255))
        ImageDraw.Draw(im).text((5, 5), s['id'], fill=(255, 255, 0))
        return im
    use = [s for s in scenes(m) if s['box'][0] < lon < s['box'][2] and s['box'][1] < lat < s['box'][3]][:12]
    sheet = Image.new('RGB', (4 * n, 3 * n))
    with cf.ThreadPoolExecutor(8) as p:
        for i, im in enumerate(p.map(one, use)):
            sheet.paste(im, (i % 4 * n, i // 4 * n))
    sheet.save(m.data / 'look.png')


if __name__ == '__main__':
    m = Mountain(sys.argv[1])
    if 'look' in sys.argv:
        look(m)
    elif 'list' in sys.argv:
        for s in scenes(m):
            print(f"{s['id']:28s} cloud {s['cloud']:5.1f}%   sun {s['sun'][0]:.1f} at {s['sun'][1]:.1f}   {[round(float(v), 2) for v in s['box']]}")
    else:
        heights(m)
        pictures(m)
