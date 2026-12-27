"""The ground he skis on, from laser heights: the same mountain under a winter's snow (tools/winter.py).
    python tools/wyddfa/run.py        after paths.py, walls.py, water.py, and before rail.py and tools/build.py wyddfa ground. Two minutes
    python tools/wyddfa/run.py west   only what lies west of the ridge, for the Snowdon Ranger path. It is worked out by itself, in seconds
The path to Llanberis keeps every roll and bank it has. The way down Crib Goch goes along the crest first. That is left as it is: it goes up and down over the rocks, and he walks it with his skis on his back. The snow is packed from the top at its east end.
The railway (rail.py) is cleared of snow, all the way up, so that trains can run. In a real winter it is not. The one in the valley is the same, but near the ground all the way.
Against the dry stone walls in the fields (walls.py) the snow has drifted: deep behind them, out of the wind, and less in front. The streams (water.py) run open through it."""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter as G, gaussian_filter1d, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mountain import Mountain, ss
from winter import slope, winter, write_parts

MORE = 2, .6  # how much bigger the lips and rolls are than they really are: on the open hill down to Llanberis, which is gentle, and on Crib Goch, which needs no help
OVER = 1500, 2100  # going east, where the one gives way to the other
# name, corner x and z, squares wide and high, metres a square. The first two are painted in full detail
PARTS = [('goch', 2360, -60, 1300, 860, 1), ('top', 380, -740, 1080, 2080, 1), ('under', -560, -2230, 160, 160, 1), ('foot', -2280, -4240, 1640, 1820, 2), ('pyg', 3660, -240, 1200, 640, 1)]
WEST = [('cloggy', -1340, -290, 1780, 780, 1), ('fields', -3640, -190, 2300, 980, 1)]
ORDER = ['cloggy', 'fields', 'goch', 'top', 'under', 'foot', 'pyg']  # what lies further up counts where two meet
RANGER, LLANBERIS, GOCH = 'snowdonranger', 'llanberis', 'cribgoch'
ON = dict(cloggy=RANGER, fields=RANGER, goch=[LLANBERIS, GOCH], under=LLANBERIS, foot=LLANBERIS, pyg=GOCH)  # each is loaded only for the ways down it can be seen from up close
WIND = .8, -.6  # where it blows to, as in mountain.js
LEE, FRONT = (.62, 5.5), (.3, 1.8)  # a drift behind a wall and one in front: how much of what stands out it buries, and how many metres off it is down to a third
EAST = 2638, 266  # the top at the end of the crest, where he puts his skis on
RIDGE = 200  # metres down the east ridge that are packed narrow
BACK = 4  # and as many behind that top
SHELF = 370, 430, 800, 860  # where the path and the railway run level across Bwlch Glas, above the cliffs


def laser(m):
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject
    b = m.build['run']
    o = np.full((b['h'] + 1, b['w'] + 1), np.nan, 'f4')
    with rasterio.open(m.data / 'run.tif') as d:
        reproject(rasterio.band(d, 1), o, dst_transform=from_origin(m.E + b['x'] - .5, m.N - b['z'] + .5, 1, 1), dst_crs=m.crs, src_nodata=np.nan, dst_nodata=np.nan, resampling=Resampling.bilinear)
    assert np.isfinite(o).all(), 'the box in build.json reaches past the squares fetch.py keeps at 1 m'
    return o


def dense(p):
    """a place every metre"""
    p = np.array(p, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    q = np.arange(0, d[-1], 1.)
    return np.c_[np.interp(q, d, p[:, 0]), np.interp(q, d, p[:, 1])]


def pack(m, s, rock, p, fall, wide, keep=None):
    """A strip of snow along p, level from side to side for the first of wide (metres) and as it was from the second. It never climbs, and falls at least so many degrees. keep: how much of it to do at each metre"""
    b = m.build['run']
    x, z = p[:, 0] - b['x'], p[:, 1] - b['z']
    h = gaussian_filter1d(map_coordinates(s, [z, x], order=1), 6, mode='nearest')
    f = np.tan(np.radians(fall))
    cut, fill = h.copy(), h.copy()
    for i in range(1, len(h)):
        cut[i] = min(cut[i], cut[i - 1] - f)
    for i in range(len(h) - 2, -1, -1):
        fill[i] = max(fill[i], fill[i + 1] + f)
    n = gaussian_filter1d((cut + fill) / 2, 5, mode='nearest')
    k = np.ones(s.shape, bool)
    k[z.astype(int), x.astype(int)] = False
    d, (j, i) = distance_transform_edt(k, return_indices=True)
    at = np.zeros(s.shape, int)
    at[z.astype(int), x.astype(int)] = np.arange(len(p))
    at = at[j, i]
    keep = None if keep is None else np.broadcast_to(keep, h.shape)
    w = ss(wide[1], wide[0], d) * (1 if keep is None else keep[at])
    print(f'  packed {len(p)} m, moving at most {np.abs((n - h) * (1 if keep is None else keep)).max():.1f} m of snow')
    return s * (1 - w) + G(n[at], 1.2) * w, rock * (1 - ss(wide[1], wide[0], d) * (1 if keep is None else keep[at]))


def nearest(shape, x, z):
    """how far each square is from a line, and which of its places is the nearest"""
    far, near = np.full(shape, 99.), np.zeros(shape, int)
    j, i = z.round().astype(int), x.round().astype(int)
    q = np.s_[max(0, j.min() - 40):j.max() + 41, max(0, i.min() - 40):i.max() + 41]
    k, at = np.ones(far[q].shape, bool), np.zeros(far[q].shape, int)
    j, i = j - q[0].start, i - q[1].start
    k[j, i], at[j, i] = False, np.arange(len(x))
    far[q], (j, i) = distance_transform_edt(k, return_indices=True)
    near[q] = at[j, i]
    # that is from one square to another. Measured to the line itself, or a bank beside it would have steps in it
    v, u = np.nonzero(far < 30)
    a, best = near[v, u], np.full(len(v), 99.)
    for e in (a - 1, a):
        e = np.clip(e, 0, len(x) - 2)
        dx, dz = x[e + 1] - x[e], z[e + 1] - z[e]
        on = np.clip(((u - x[e]) * dx + (v - z[e]) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1)
        best = np.minimum(best, np.hypot(x[e] + dx * on - u, z[e] + dz * on - v))
    far[v, u] = best
    return far, near


def rails(m, z, s, rock, path, laid, under=True):
    """the bed of the railway: level from side to side and clear of snow, with a bank on each side. Where the ground is far below the rails there is a bridge, and where the path goes through under one there is no snow to speak of"""
    b = m.build['run']
    lay = lambda q: map_coordinates(z, [q[:, 1] - b['z'], q[:, 0] - b['x']], order=1, mode='nearest')
    p, spans, side = laid
    second = [np.c_[q, np.interp(np.linspace(a, e, len(q)), np.arange(len(p)), p[:, 2])] for a, e, q in side]
    held = np.ones(len(p))
    for a, e, _ in spans:  # carried from where the ground falls away
        low = np.flatnonzero(lay(p[a - 3:e + 4]) < p[a - 3:e + 4, 2] - 1) + a - 3
        if len(low):
            held[low[0]:low[-1] + 1] = 0
    # and where the path goes through. At one of the two the laser saw the bridge and not the way under it
    from scipy.spatial import cKDTree
    d, j = cKDTree(p[:, :2]).query(path)
    crossed = [c for c in np.flatnonzero((d[1:-1] < .8) & (d[1:-1] <= d[:-2]) & (d[1:-1] <= d[2:])) + 1 if under and any(a - 3 < j[c] < e + 3 for a, e, _ in spans)]
    for c in crossed:
        held[j[c] - 4:j[c] + 5] = 0
    for q, k in ((p, gaussian_filter1d(held, 1)), *((q, np.ones(len(q))) for q in second)):
        d, at = nearest(s.shape, q[:, 0] - b['x'], q[:, 1] - b['z'])
        bank = np.abs(G(s, 2) - q[at, 2])
        w = ss(1.9 + np.clip(1.5 * bank, 2, 7), 1.9, d) * k[at]  # the higher the bank, the wider
        s = s * (1 - w) + (q[at, 2] - .14) * w
        rock = rock * (1 - w)
        w = (d < 4) & (k[at] < .5)
        s[w] = np.minimum(s[w], np.maximum(q[at, 2] - 1.2, z)[w])
    for q in (*second, p):  # nothing lies on any of the tracks, where two of them join either
        d, at = nearest(s.shape, q[:, 0] - b['x'], q[:, 1] - b['z'])
        s = np.where(d < 7, np.minimum(s, q[at, 2] - .14 + 1.1 * np.maximum(d - 2.4, 0)), s)  # and the snow slopes up beside it. An upright edge has teeth, as wide as the squares of the map
    d, at = nearest(s.shape, path[:, 0] - b['x'], path[:, 1] - b['z'])
    for c in crossed:
        i = np.arange(len(path))
        h, far = lay(path), np.abs(i - c)
        h = gaussian_filter1d(np.interp(i, i[far > 4], h[far > 4]), 2)
        w = ss(4.6, 3, d) * ss(18, 8, far)[at]  # wider than it is, for somebody on skis
        s = s * (1 - w) + (h[at] + .1) * w
        rock = rock * (1 - w)
        print(f'  under the railway {c} m down the path, at {path[c].round().astype(int)}, the rails {p[j[c], 2] - h[c] - .1:.1f} m above the snow')
    return s, rock


def drifts(m, z, s):
    """the snow the wind has left against the walls"""
    b = m.build['run']
    top, far = np.full(s.shape, -9., 'f4'), np.ones(s.shape, bool)
    for q in json.loads((HERE / 'walls.json').read_text()):
        q = np.array(q)
        n = np.arange(0, len(q) - 1, .15)
        x, y, h = (np.interp(n, np.arange(len(q)), q[:, k]) for k in (0, 1, 3))
        i, j = np.round(x - b['x']).astype(int), np.round(y - b['z']).astype(int)
        k = (i >= 0) & (j >= 0) & (i < s.shape[1]) & (j < s.shape[0])
        top[j[k], i[k]] = np.maximum(top[j[k], i[k]], h[k])
        far[j[k], i[k]] = False
    d, (j, i) = distance_transform_edt(far, return_indices=True)
    y, x = np.mgrid[:s.shape[0], :s.shape[1]]
    lee = ((x - i) * WIND[0] + (y - j) * WIND[1]) / np.maximum(d, 1)  # 1: straight behind it, -1: in front
    out = np.clip(top[j, i] - G(s, 1.5)[j, i], 0, 2)  # how far it stands out there
    k = ss(-.5, .5, lee)
    much, long = (a * (1 - k) + c * k for a, c in zip(FRONT, LEE))
    add = out * much * np.exp(-(d / long) ** 1.4) * (d < 25)
    print(f'  drifts up to {add.max():.1f} m deep against the walls')
    return s + G(add, .8)


def west(m):
    """the way the Snowdon Ranger path goes: under the edge of Clogwyn Du'r Arddu, over the open moor and down through the fields to the railway in the valley"""
    from rail import VALLEY, track, valley_ground
    b = m.build['run'] = m.build['west']
    z = laser(m)
    s, rock = winter(z, 1, MORE[0])
    bare = G(ss(39, 50, slope(G(z, 1), 1)) * ss(-.9, .5, z - G(z, 7)), .7)
    s = s * (1 - bare) + (G(z, .7) + .15) * bare
    rock = np.maximum(rock, bare)
    s = drifts(m, z, s)
    laid = track(m, valley_ground(m), VALLEY)
    d, _ = nearest(s.shape, *inside(b, laid[0], 45).T)
    w = ss(24, 11, d)
    s, rock = s * (1 - w) + (G(z, 1.6) + .7) * w, rock * (1 - w)
    q = dense(m.tweaks.lines(m, None)[RANGER])
    q = q[(q[:, 0] < b['x'] + b['w'] - 4) & (np.arange(len(q)) > 800)]
    s, rock = flooded(m, z, s, rock)
    s, rock = pack(m, s, rock, q, 2, (2.5, 9), .75)
    p = laid[0]
    k = (p[:, 0] > b['x'] + 45) & (p[:, 1] < b['z'] + b['h'] - 45)
    a, e = np.flatnonzero(k)[[0, -1]]
    return rails(m, z, s, rock, q, (p[a:e + 1], [(i - a, j - a, n) for i, j, n in laid[1] if i > a and j < e], []), under=False)


def flooded(m, z, s, rock):
    """the beds of the streams cut down through the snow, and the lake (water.py). The game lays the water in them, as high as is written down here in `laid`: in a gully the snow can lie lower than the ground did, because winter() makes hollows deeper"""
    from PIL import Image, ImageDraw
    b = m.build['run']
    w = json.loads((HERE / 'water.json').read_text())
    w['laid'] = []
    for q in w['streams']:
        q = np.array(q)
        q[:, 2] = np.minimum.accumulate(np.minimum(q[:, 2], map_coordinates(s, [q[:, 1] - b['z'], q[:, 0] - b['x']], order=1) + .05))
        w['laid'].append(np.round(q, 2).tolist())
        n = np.arange(0, len(q) - 1, .4)
        x, y, h, wide = (np.interp(n, np.arange(len(q)), q[:, k]) for k in range(4))
        for r in np.split(np.arange(len(n)), np.flatnonzero(np.diff((wide > .3).astype(int))) + 1):
            if wide[r[0]] <= .3 or len(r) < 3:
                continue
            d, at = nearest(s.shape, x[r] - b['x'], y[r] - b['z'])
            half = np.maximum(wide[r][at] / 2, .45)
            k = ss(half + 1.3, half + .2, d)
            s = s * (1 - k) + np.minimum(s, h[r][at] - .2) * k
            rock = rock * (1 - k)
    for l in w['lakes']:
        im = Image.new('L', (s.shape[1], s.shape[0]))
        ImageDraw.Draw(im).polygon([(x - b['x'], y - b['z']) for x, y in np.array(l['at']).reshape(-1, 2)], fill=1)
        d = distance_transform_edt(np.array(im)) - distance_transform_edt(np.array(im) == 0)  # metres out from the shore
        s = np.where((d < 1) & (d > -5), np.maximum(s, l['y'] + .12 + .1 * np.clip(-d, 0, 3)), s)  # the bank ends at the water
        k = ss(0, 4, d)
        s = s * (1 - k) + np.minimum(s, l['y'] - .9) * k
    (HERE / 'water.json').write_text(json.dumps(w))
    return s, rock


def inside(b, p, edge):
    """the places of a line that are in the box, counted from its corner"""
    q = p[:, :2] - [b['x'], b['z']]
    return q[(q > edge).all(1) & (q[:, 0] < b['w'] - edge) & (q[:, 1] < b['h'] - edge)]


def surface(m):
    z = z0 = laser(m)
    s, rock = winter(z, 1, MORE[0] + (MORE[1] - MORE[0]) * ss(*OVER, m.build['run']['x'] + np.arange(z.shape[1])))
    bare = ss(39, 50, slope(G(z, 1), 1)) * ss(-.9, .5, z - G(z, 7))  # the ribs and towers stand out of the snow as they are, and it lies between them
    bare = G(bare, .7)
    s = s * (1 - bare) + (G(z, .7) + .15) * bare
    rock = np.maximum(rock, bare)
    # beside the railway the ground is as it is, or its own bank would count as a roll and be made bigger
    from rail import ground, track
    b = m.build['run']
    laid = track(m, ground(m, z))
    d, _ = nearest(s.shape, laid[0][:, 0] - b['x'], laid[0][:, 1] - b['z'])
    w = ss(24, 11, d)
    s, rock = s * (1 - w) + (G(z, 1.6) + .7) * w, rock * (1 - w)
    P = {k: dense(p) for k, p in m.tweaks.lines(m, None).items()}
    q = P['cribgoch']
    q = q[np.argmin(np.hypot(*(q - EAST).T)) - BACK:]
    far = np.arange(len(q)) - BACK
    s, rock = pack(m, s, rock, q, 1.5, (1.2, 3.6), ss(RIDGE, RIDGE - 60, far))  # the ridge
    s, rock = pack(m, s, rock, q, 2, (2, 8), ss(RIDGE - 60, RIDGE + 40, far))  # and the path below it
    b = m.build['run']
    x, z = np.meshgrid(b['x'] + np.arange(s.shape[1]), b['z'] + np.arange(s.shape[0]))
    top = ss(10, 5, np.hypot(x - EAST[0], z - EAST[1]))  # the top he sets off from is rounded, or its edge hides his skis from the camera behind him
    s = s * (1 - top) + G(s, 3) * top
    q = P['llanberis']
    far = np.arange(len(q))
    s, rock = pack(m, s, rock, q, 2, (6, 15), ss(SHELF[0], SHELF[1], far) * ss(SHELF[3], SHELF[2], far))
    s, rock = pack(m, s, rock, q, 3, (3, 11), .5 * ss(3300, 3900, far))  # low down it crosses walls and becks: there it is half trodden flat
    r = P[RANGER]
    r = r[(r[:, 0] > b['x'] + 4)]
    far = np.arange(len(r))
    s, rock = pack(m, s, rock, r, 2, (2.5, 9), .75 * ss(720, 800, far) * ss(1600, 1500, far))  # where it leaves the other; the rest is in west()
    k = np.ones(s.shape, bool)
    k[np.round(q[:, 1] - b['z']).astype(int), np.round(q[:, 0] - b['x']).astype(int)] = False
    return rails(m, z0, s, rock * ss(3, 10, distance_transform_edt(k)), q, laid)


if __name__ == '__main__':
    m = Mountain('wyddfa')
    east = {k: (x, z, w * e, h * e) for k, x, z, w, h, e in PARTS}
    if 'west' not in sys.argv:
        s, rock = surface(m)
        write_parts(m, m.build['run'], s, rock, PARTS, ON, order=ORDER)
    s, rock = west(m)
    write_parts(m, m.build['west'], s, rock, WEST, ON, [east['top']], ORDER)
