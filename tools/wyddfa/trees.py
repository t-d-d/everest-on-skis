"""The trees round the foot of the Snowdon Ranger path, each where it stands and as tall as it is: python tools/wyddfa/trees.py, after paths.py, water.py and rail.py. Writes mountains/wyddfa/ground/trees.bin and trees.json. A minute the first time.
There are few: sheep graze the hill bare. They follow the becks and walls where sheep cannot get at them, stand round the farms, and there is a small wood by the lake and a plantation across it.
Heights: 1 m LiDAR, Welsh Government, Open Government Licence 3.0. What stands on the ground, less the ground, is how tall a thing is.
Kinds: OpenStreetMap ((c) OpenStreetMap contributors, ODbL) says of some woods whether they have needles or leaves. For the rest it is a guess: broad-leaved, as nearly all are there, and a conifer now and then among the tallest."""
import json, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import shapely
from rasterio.io import MemoryFile
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter as G, uniform_filter
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import osm
from fetch import CRS, ask
from mountain import Mountain
from winter import smooth_way
from woods import BROAD, SPRUCE, tops, widths, write

SQUARES = 254, 353, 259, 358  # kilometres: west, south, east, north
LEAST = 2.6  # metres
HIGH = 420  # metres above the sea: over this what stands up is rock


def tall(m):
    """how high things stand over the bare ground, and how high and how steep that is"""
    f = m.data / 'top' / 'trees.npz'
    if not f.exists():
        w, s, e, n = SQUARES
        link = {q['properties']['british_gr']: q['properties'] for q in json.loads((m.data / 'tiles.json').read_text())['features']}
        out = {k: np.full(((n - s) * 1000, (e - w) * 1000), np.nan, 'f4') for k in ('dsm', 'dtm')}

        def one(a):
            x, y, k = a
            q = link.get(f'SH{x % 100:02}{y % 100:02}')
            d = q and ask('https://' + q[k + '_link'])
            if d:
                with MemoryFile(d) as g, g.open() as g:
                    assert g.shape == (1000, 1000) and g.transform.c == x * 1000
                    h = g.read(1)
                    out[k][(n - y - 1) * 1000:(n - y) * 1000, (x - w) * 1000:(x - w + 1) * 1000] = np.where((h < -50) | (h > 1200), np.nan, h)
        with ThreadPoolExecutor(6) as p:
            list(p.map(one, [(x, y, k) for x in range(w, e) for y in range(s, n) for k in out]))
        f.parent.mkdir(exist_ok=True)
        np.savez(f, up=np.nan_to_num(out['dsm'] - out['dtm']).astype('f2'), bare=np.nan_to_num(out['dtm']))
    f = np.load(f)
    dz, dx = np.gradient(G(f['bare'], 2))
    return f['up'].astype('f4'), f['bare'], np.degrees(np.arctan(np.hypot(dx, dz)))


if __name__ == '__main__':
    m = Mountain('wyddfa')
    up, bare, steep = tall(m)
    j, i, h = tops(up, LEAST)
    crown = uniform_filter((up > 1.5).astype('f4'), 5)[j, i]  # a pole or a wire has none
    x, y = map(np.array, transform(CRS, m.crs, SQUARES[0] * 1000 + i + .5, SQUARES[3] * 1000 - j - .5))
    x, z = x - m.E, m.N - y
    here = shapely.points(x, z)
    names, paths = osm.load(m)
    local = {k: (t, np.array([(a - m.E, m.N - b) for a, b in p])) for k, (t, p) in paths.items() if len(p) > 1}
    woods = [(t.get('leaf_type'), shapely.Polygon(p).buffer(0)) for t, p in local.values() if len(p) > 3 and (t.get('natural') == 'wood' or t.get('landuse') == 'forest')]
    k, mapped = np.full(len(x), BROAD), np.zeros(len(x), bool)
    rng = np.random.default_rng(6)
    k[(h > 19) & (rng.random(len(x)) < .4)] = SPRUCE
    for leaf, w in woods:
        on = shapely.contains(w, here)
        mapped |= on
        if leaf:
            k[on] = SPRUCE if leaf == 'needleleaved' else BROAD
    ok = (h < 45) & (crown > .22) & (bare[j, i] < HIGH) & ((steep[j, i] < 44) | mapped)
    built = m.json('built.json')
    near = lambda things, r: shapely.STRtree(things).query(here, 'dwithin', r)[0]
    way = smooth_way(json.loads((HERE / 'paths.json').read_text())['snowdonranger'], 1, 1)
    for what, bad in (
        ('buildings', near([shapely.Polygon(p) for t, p in local.values() if 'building' in t and len(p) > 3] + [shapely.Polygon(q['walls']) for q in built['houses']], 2.5)),
        ('wires', near([shapely.LineString(p) for t, p in local.values() if t.get('power') in ('line', 'minor_line')], 3.5)),
        ('railway', near([shapely.LineString(np.array(r['at']).reshape(-1, 3)[:, :2]) for r in built['rails']], 3.6)),
        ('water', near([shapely.Polygon(np.array(l['at']).reshape(-1, 2)) for l in built['water']['lakes']], .5)),
        ('the way down', np.flatnonzero(cKDTree(way).query(np.c_[x, z])[0] < 3.4)),
    ):
        print(f'  {len(np.intersect1d(np.flatnonzero(ok), bad))} left out as {what}')
        ok[bad] = False
    x, z, h, k = x[ok], z[ok], h[ok], k[ok]
    box = (int(x.min()) - 5, int(z.min()) - 5, int(x.max()) + 5, int(z.max()) + 5)
    d = cKDTree(way).query(np.c_[x, z])[0]
    print('  from the way down:', {r: int((d < r).sum()) for r in (30, 100, 400, 800, 1600, 9999)}, 'in', box)
    write(m, box, x, z, h, k, widths(x, z, h, k, broad=(.2, .4)), on='snowdonranger')
