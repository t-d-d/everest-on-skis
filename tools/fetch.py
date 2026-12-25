"""Download what the ground is made from: heights (Copernicus, 30 m) and satellite pictures (Sentinel-2, 10 m). Both are free to use and need no login. Finer heights do need one: see finer.
    python tools/fetch.py k2          heights and pictures
    python tools/fetch.py k2 finer    FIRST: which finer heights NASA has here. They need a login, so ask the owner for them before building
    python tools/fetch.py k2 cut a.tif b.tif    cut the big files down to what the map needs, to keep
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


def finer(m):
    """the 8 m heights NASA has for the near map (High Mountain Asia only), with where to get them. Anyone may ask what there is; the files need a login"""
    e = np.linspace(-HALF, HALF, 5)
    lon, lat = (a.ravel() for a in m.lonlat(*(g.ravel() for g in np.meshgrid(e, e))))
    found = {}
    for x, y in zip(lon, lat):
        url = f'https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HMA_DEM8m_MOS&point={x:.4f},{y:.4f}'
        for i in json.load(urllib.request.urlopen(url, timeout=60))['feed']['entry']:
            links = [k['href'] for k in i['links'] if k['href'].startswith('http')]
            found.setdefault(i['title'], dict(mb=float(i['granule_size']), file=next(k for k in links if k.endswith('.tif')), see=next((k for k in links if k.endswith('.png')), ''), on=0))['on'] += 1
    return found


def say_finer(m):
    got = finer(m)
    if not got:
        return print('NASA has no 8 m heights here. Look for a national survey (Alps, US, Norway, New Zealand and others).\nTell the owner what there is before building.')
    print('NASA has 8 m heights here. ASK THE OWNER TO DOWNLOAD THEM before building: they need a free Earthdata login.')
    for k, i in got.items():
        print(f"  {k}  {i['mb']:.0f} MB, covers {100 * i['on'] // 25}% of the near map\n    file: {i['file']}\n    small picture, open to all: {i['see']}")
    print(f"Then: python tools/fetch.py {m.k} cut <the files>, and name the small ones in build.json:\n  \"finer\": {json.dumps({'files': [k[:-4] + '_cut.tif' for k in got]})}")


def cut(m, files):
    """the part of each big file that the near map needs, a few MB in place of hundreds, with not a number changed"""
    import rasterio
    from rasterio.warp import transform
    from rasterio.windows import Window
    e = np.linspace(-HALF - 200, HALF + 200, 60)
    x, z = (a.ravel() for a in np.meshgrid(e, e))
    for f in files:
        with rasterio.open(f) as d:
            px, py = transform(m.crs, d.crs, m.E + x, m.N - z)
            col, row = ~d.transform * (np.array(px), np.array(py))
            c0, c1 = np.clip([col.min(), col.max() + 1], 0, d.width).astype(int)
            r0, r1 = np.clip([row.min(), row.max() + 1], 0, d.height).astype(int)
            if c1 <= c0 or r1 <= r0:
                print(f'  {f} does not reach this map')
                continue
            w = Window(c0, r0, c1 - c0, r1 - r0)
            how = {**d.profile, 'width': w.width, 'height': w.height, 'transform': d.window_transform(w), 'compress': 'deflate', 'predictor': 3 if d.dtypes[0].startswith('float') else 2, 'tiled': True, 'blockxsize': 256, 'blockysize': 256}
            to = m.data / (f.rsplit('/', 1)[-1].rsplit('.', 1)[0] + '_cut.tif')
            with rasterio.open(to, 'w', **how) as o:
                o.write(d.read(1, window=w), 1)
        print(f'  {to}  {to.stat().st_size / 1e6:.1f} MB')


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
    if 'finer' in sys.argv:
        say_finer(m)
    elif 'cut' in sys.argv:
        cut(m, sys.argv[3:])
    elif 'look' in sys.argv:
        look(m)
    elif 'list' in sys.argv:
        for s in scenes(m):
            print(f"{s['id']:28s} cloud {s['cloud']:5.1f}%   sun {s['sun'][0]:.1f} at {s['sun'][1]:.1f}   {[round(float(v), 2) for v in s['box']]}")
    else:
        heights(m)
        pictures(m)
