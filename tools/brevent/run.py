"""The ground he skis on, from laser heights: what lies under the snow in summer, made into winter.
    python tools/brevent/run.py        after pistes.py and tools/build.py brevent
1. Snow fills the dips and buries the boulders. It lies deepest where the ground is hollow, as the wind leaves it there, and blown edges stay thin.
2. The shapes 6 to 40 m long that are left, the lips, rolls and gullies, are made bigger by `more`: this mountain is for jumping. They are where they really are, and nothing is added where there is nothing.
3. What is too steep or sticks out too sharply for snow is rock."""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter as G, gaussian_filter1d, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mountain import Mountain, ss
from winter import slope, smooth_way, winter, write_parts

ROUGH = 1  # metres


def laser(m):
    """the measured ground of the box in build.json, every step metres, x along and z down"""
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject
    b = m.build['run']
    n = lambda k: round(b[k] / b['step']) + 1
    o = np.full((n('h'), n('w')), np.nan, 'f4')
    c = o.copy()
    for f, a in (('run.tif', o), ('crag.tif', c)):
        with rasterio.open(m.data / f) as d:
            reproject(rasterio.band(d, 1), a, dst_transform=from_origin(m.E + b['x'] - b['step'] / 2, m.N - b['z'] + b['step'] / 2, b['step'], b['step']), dst_crs=m.crs, resampling=Resampling.average)
    return crag(b, o, c)


def crag(b, z, top):
    """The rock of the summit, which is missing from the bare ground (fetch.py). The hut on it is taken off again, and under the cable car's station it stays below the platform"""
    X, Z = np.meshgrid(b['x'] + np.arange(z.shape[1]) * b['step'], b['z'] + np.arange(z.shape[0]) * b['step'])
    top = np.where(np.hypot(X + 2825, Z + 4052) < 7, np.minimum(top, 2521.6), top)
    top = np.where(Z > -4034, np.minimum(top - 1, 2510.5 - 1.2 * np.maximum(0, X + 2822)), top)
    w = ss(-2870, -2862, X) * ss(-2796, -2804, X) * ss(-4072, -4064, Z) * ss(-4008, -4016, Z)
    return z + np.where(np.isfinite(top), w * np.maximum(0, top - z), 0)


def dig(m, s):
    """The hut on the summit stands in a hollow that the wind keeps clear, or the snow would reach its roof and he could ski through it"""
    import shapely
    b = m.build['run']
    hut = next(h for h in m.json('built.json')['houses'] if h['look'] == 'stone' and np.hypot(h['walls'][0][0] + 2825, h['walls'][0][1] + 4052) < 12)
    X, Z = np.meshgrid(b['x'] + np.arange(s.shape[1]) * b['step'], b['z'] + np.arange(s.shape[0]) * b['step'])
    near = np.hypot(X + 2825, Z + 4052) < 25
    d = shapely.distance(shapely.Polygon(hut['walls']), shapely.points(X[near], Z[near]))
    o = s.copy()
    o[near] = np.minimum(s[near], min(a[1] for a in hut['at']) - 3.6 + .95 * np.maximum(0, d - 2))
    w = np.zeros(s.shape)
    w[near] = ss(9, 6, d)
    return s + (G(o, .8) - s) * w


def dig_lifts(m, s):
    """The ends of the lifts are dug out, so that the chairs clear the snow"""
    b = m.build['run']
    o = s.copy()
    for x, z, y in ((q[0] - b['x'], q[1] - b['z'], q[2]) for l in m.json('built.json')['lifts'] if l['kind'] != 'tram' for q in l['at']):
        if not (30 < x < s.shape[1] - 30 and 30 < z < s.shape[0] - 30):
            continue
        c = np.s_[int(z) - 28:int(z) + 29, int(x) - 28:int(x) + 29]
        j, i = np.mgrid[c]
        d = np.hypot(i - x, j - z)
        deep = np.median(s[c][d < 3]) - (y - 3.2)
        if deep > 0:
            print(f'  dug out {deep:.1f} m round the lift at {x + b["x"]:.0f}, {z + b["z"]:.0f}')
            o[c] -= deep * ss(20, 7, d)
    return o


def rough(s, on):
    """the sharpest bend in the snow from one metre to the next, where on"""
    return max(np.abs(np.diff(s, 2, axis=0))[on[1:-1]].max(), np.abs(np.diff(s, 2, axis=1))[on[:, 1:-1]].max())


def groom(m, s, rock):
    """The pistes on his way that are rolled in winter: along the ridge, through the gate and across Planpraz"""
    s = dig(m, s)
    for points in m.build['run']['groomed']:
        s, rock = roll(m, s, rock, smooth_way(points))
    return s, rock


def roll(m, s, rock, p, fall=6.5, wide=(7, 24), spare=None):
    """Level from side to side, and always a little downhill (fall, in degrees), so that he can keep his speed. No more snow is moved than that needs. p: a place every metre. wide: level up to the first, as it was from the second. spare: how much of each place to roll, 0 to 1"""
    b = m.build['run']
    x, z = p[:, 0] - b['x'], p[:, 1] - b['z']
    h = gaussian_filter1d(map_coordinates(s, [z, x], order=1), 12, mode='nearest')
    fall = np.tan(np.radians(fall))
    cut, fill = h.copy(), h.copy()
    for i in range(1, len(h)):
        cut[i] = min(cut[i], cut[i - 1] - fall)
    for i in range(len(h) - 2, -1, -1):
        fill[i] = max(fill[i], fill[i + 1] + fall)
    n = gaussian_filter1d((cut + fill) / 2, 6, mode='nearest')
    print(f'  groomed {len(p)} m, moving at most {np.abs(n - h).max():.1f} m of snow')
    k = np.ones(s.shape, bool)
    k[z.astype(int), x.astype(int)] = False
    d, (j, i) = distance_transform_edt(k, return_indices=True)
    at = np.full(s.shape, 0, int)
    at[z.astype(int), x.astype(int)] = np.arange(len(p))
    at = at[j, i]
    ends = ss(0, 30, at) * ss(len(p) - 1, len(p) - 31, at)
    w = ss(wide[1], wide[0], d) * G(ends, 4)  # the nearest point jumps along the line from one place to the next, and unsmoothed that made steps in the snow
    if spare is not None:
        w = w * spare
    s = s * (1 - w) + G(n[at], 3) * w
    bend = rough(s, (d < wide[1] / 2) & (G(rock, 2) < .1))
    print(f'  its roughest place turns up or down by {bend:.2f} m within 2 m' + ('. LOOK: that is a step' if bend > ROUGH else ''))
    return s, rock * (1 - w)


# the marked pistes besides his first way (pistes.py), each rolled in one go: its pieces, the least it falls in degrees, and how wide
ROLLED = [(('blanchots',), 5, (7, 20)), (('cornu', 'meet', 'lifts'), 5, (8, 24)), (('charlanon', 'charlanon2', 'charlanon3', 'sources'), 5, (8, 24)), (('bouquetins',), 6, (5, 18)), (('vioz_down', 'nants'), 4, (4, 11))]


def pistes(m, s, rock):
    """rolls them, but leaves the lips and rolls on his first way as they are"""
    b = m.build['run']
    mark = lambda p: (np.round(p[:, 1] - b['z']).astype(int), np.round(p[:, 0] - b['x']).astype(int))
    far = np.ones(s.shape, bool)
    far[mark(smooth_way(json.loads((HERE / 'line.json').read_text())))] = False
    spare = ss(5, 22, distance_transform_edt(far))
    P = json.loads((HERE / 'pistes.json').read_text())
    for pieces, fall, wide in ROLLED:
        print('  ' + ', '.join(pieces))
        s, rock = roll(m, s, rock, smooth_way([q for k in pieces for q in P[k][k != pieces[0]:]]), fall, wide, spare)
    k = np.ones(s.shape, bool)
    for p in (p for q, p in P.items() if q != 'bellin'):  # nobody clears that one
        k[mark(smooth_way(p))] = False
    return s, rock * ss(7, 17, distance_transform_edt(k))  # no stones on any of them


def surface(m):
    """the snow he skis on and the rock in it, for the whole box"""
    s, rock = pistes(m, *groom(m, *winter(laser(m), m.build['run']['step'])))
    return dig_lifts(m, s), rock


PARTS = [('top', -3000, -4960, 1051, 1161), ('combe', -2310, -5450, 1571, 1161), ('cornu', -1700, -6450, 1060, 1130), ('nants', -1010, -5290, 760, 2330), ('bowl', -2360, -3800, 1352, 850)]  # name, corner x and z, how many metres wide and high. Where both have a place, the first counts


if __name__ == '__main__':
    m = Mountain('brevent')
    b = m.build['run']
    s, rock = surface(m)
    write_parts(m, b, s, rock, PARTS)
