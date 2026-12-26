"""The ground he skis on, from laser heights: the same mountain under a winter's snow (tools/winter.py).
    python tools/wyddfa/run.py        after paths.py, rail.py and tools/build.py wyddfa ground
The path to Llanberis keeps every roll and bank it has. The way down Crib Goch goes along the crest first. That is left as it is: it goes up and down over the rocks, and he walks it with his skis on his back. The snow is packed from the top at its east end.
The railway (rail.py) is cleared of snow, all the way up, so that trains can run. In a real winter it is not."""
import pathlib, sys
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
    return far, near


def rails(m, z, s, rock, path, laid):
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
    crossed = [c for c in np.flatnonzero((d[1:-1] < .8) & (d[1:-1] <= d[:-2]) & (d[1:-1] <= d[2:])) + 1 if any(a - 3 < j[c] < e + 3 for a, e, _ in spans)]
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
        s = np.where(d < 2.8, np.minimum(s, q[at, 2] - .14), s)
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
    k = np.ones(s.shape, bool)
    k[np.round(q[:, 1] - b['z']).astype(int), np.round(q[:, 0] - b['x']).astype(int)] = False
    return rails(m, z0, s, rock * ss(3, 10, distance_transform_edt(k)), q, laid)


if __name__ == '__main__':
    m = Mountain('wyddfa')
    s, rock = surface(m)
    write_parts(m, m.build['run'], s, rock, PARTS)
