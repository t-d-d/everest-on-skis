"""The trees of the Brévent, each where it stands and as tall as it is: python tools/brevent/trees.py, after points.py and pistes.py. Writes mountains/brevent/ground/trees.bin and trees.json. A minute.
Heights: LiDAR HD, IGN, Licence Ouverte 2.0. What stands on the ground, less the ground, is how tall a thing is, and each top among the crowns is a tree.
Kinds: BD Forêt, IGN, under the same licence: which woods are spruce, larch or broad-leaved.
Left out: cliffs, whatever is a building or hangs from a lift, and what stands in the middle of a piste.
trees.bin: for each square of `cell` metres how many trees it has (2 bytes each), then 4 bytes a tree: x and z in 256ths of the square, height in fifths of a metre, and half its width in tenths of a metre with its kind in the top 2 bits"""
import json, pathlib, sys
import numpy as np
import rasterio, shapely
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter as G, maximum_filter
from scipy.spatial import cKDTree
from shapely.geometry import shape

sys.path[:0] = [str(pathlib.Path(__file__).parent), str(pathlib.Path(__file__).resolve().parents[1])]
from fetch import LAYER, get
from mountain import Mountain
from points import ask

BOX = (-2712, -5500, 600, -2600)  # x and z from, x and z to
CELL, LEAST = 128, 3.5  # metres
SPRUCE, LARCH, BROAD = 0, 1, 2


def kinds(m, x, z):
    f = m.data / 'woods.json'
    if not f.exists():
        f.write_text(json.dumps(ask(m, 'LANDCOVER.FORESTINVENTORY.V2:formation_vegetale', BOX)))
    rng, k = np.random.default_rng(5), np.zeros(len(x), int)
    at = shapely.points(x + m.E, m.N - z)
    k[:] = np.where(rng.random(len(x)) < .12, LARCH, SPRUCE)  # single trees outside any mapped wood
    for w in json.loads(f.read_text()):
        on = shapely.contains(shape(w['geometry']), at)
        p = w['properties']
        name = ' '.join(str(p.get(q) or '') for q in ('essence', 'tfv', 'tfv_g11')).lower()
        print(f'    {on.sum():6d} trees in', p.get('essence'), '|', p.get('tfv'))
        larch, broad = (.9, 0) if 'mélèze' in name else (.05, .95) if 'feuillu' in name and 'conif' not in name else (.1, .35) if 'mixte' in name else (.15, 0)
        r = rng.random(len(x))
        k[on] = np.where(r < larch, LARCH, np.where(r < larch + broad, BROAD, SPRUCE))[on]
    return k


if __name__ == '__main__':
    m = Mountain('brevent')
    x0, z0, x1, z1 = BOX
    box = (m.E + x0, m.N - z1, m.E + x1, m.N - z0)
    get(m, box, 1, 'bare.tif')
    get(m, box, 1, 'all.tif', layer=LAYER.replace('MNT', 'MNS'))
    with rasterio.open(m.data / 'bare.tif') as a, rasterio.open(m.data / 'all.tif') as b:
        bare, T = a.read(1), a.transform
        tall = np.nan_to_num(b.read(1) - bare)
    s = G(tall, .8)
    j, i = np.nonzero((s == maximum_filter(s, 5)) & (s > LEAST))
    h = maximum_filter(tall, 3)[j, i]
    x, y = map(np.array, transform('EPSG:2154', m.crs, T.c + T.a * (i + .5), T.f + T.e * (j + .5)))
    x, z = x - m.E, m.N - y
    ok = (x > x0) & (x < x1) & (z > z0) & (z < z1) & (h < 48)
    # the edge of a cliff looks as tall as a tree from the air
    dz, dx = np.gradient(G(np.nan_to_num(bare), 2))
    cliff = (np.hypot(dx, dz)[j, i] > np.tan(np.radians(50))) | (bare[j, i] > 2150)
    print(f'  {(ok & cliff).sum()} left out as cliffs, {(ok & (bare[j, i] > 2150)).sum()} of them above the last trees')
    ok &= ~cliff
    here = shapely.points(x, z)
    up = m.json('built.json')
    walls = [shapely.transform(shape(q['geometry']), lambda p: np.c_[p[:, 0] - m.E, m.N - p[:, 1]]) for q in json.loads((m.data / 'houses_map.json').read_text())] + [shapely.Polygon(q['walls']) for q in up['houses']]
    near = lambda things, r: shapely.STRtree(things).query(here, 'dwithin', r)[0]
    lines = [shapely.LineString([q[:2] for q in l['at']]) for l in up['lifts']]
    P = [shapely.LineString(p) for p in json.loads((pathlib.Path(__file__).parent / 'pistes.json').read_text()).values()]
    for what, bad in (('buildings', near(walls, 2.5)), ('lifts', near(lines, 9)), ('pistes', near(P, 5))):
        print(f'  {len(np.intersect1d(np.nonzero(ok)[0], bad))} left out as {what}')
        ok[bad] = False
    x, z, h = x[ok], z[ok], h[ok]
    n = cKDTree(np.c_[x, z]).query(np.c_[x, z], k=4)[0][:, 1:].mean(1)
    k = kinds(m, x, z)
    wide = np.clip(.62 * n, *np.where(k == BROAD, [[.16], [.32]], [[.10], [.19]]) * h)
    nx, nz = -(-(x1 - x0) // CELL), -(-(z1 - z0) // CELL)
    cx, cz = ((x - x0) // CELL).astype(int), ((z - z0) // CELL).astype(int)
    c = cz * nx + cx
    o = np.lexsort((-h, c))
    q = lambda v, top: np.clip(np.round(v), 0, top).astype('u1')
    t = np.c_[q(((x - x0) / CELL - cx) * 256, 255), q(((z - z0) / CELL - cz) * 256, 255), q(h * 5, 255), q(wide * 10, 63) | k.astype('u1') << 6][o]
    (m.ground / 'trees.bin').write_bytes(np.bincount(c, minlength=nx * nz).astype('<u2').tobytes() + t.tobytes())
    m.json('trees.json', {'x': x0, 'z': z0, 'cell': CELL, 'nx': nx, 'nz': nz})
    print(f'{len(x)} trees, {np.median(h):.0f} m tall in the middle, {h.max():.0f} m at most; spruce, larch, broad-leaved: {np.bincount(k, minlength=3)}; {(m.ground / "trees.bin").stat().st_size / 1e3:.0f} kB; at most {np.bincount(c).max()} in a square')
