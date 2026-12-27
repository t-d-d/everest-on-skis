"""The dry stone walls in the fields above Llyn Cwellyn, each where it really stands and as high as it really is: python tools/wyddfa/walls.py, after fetch.py and paths.py. Writes tools/wyddfa/walls.json, which rail.py puts in the game and run.py drifts the snow against. A minute the first time.
Maps have only some of them. The laser has them all: it was flown twice over, once for the ground and once for the top of everything on it, and between the two stand walls, trees and houses. A wall is what is narrow, long and no higher than a man (1 m LiDAR, Welsh Government, Open Government Licence 3.0)."""
import json, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.merge import merge
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter1d, grey_opening, map_coordinates, maximum_filter, uniform_filter
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mountain import Mountain
from winter import smooth_way
sys.path.insert(0, str(HERE))
from fetch import CRS, ask  # the one beside this

SQUARES = 256, 354, 259, 357  # kilometres: west, south, east, north
LOW, TALL = .35, 2.3  # metres: lower than this is grass and rushes, higher is a tree or a house
LONG = 30  # metres: shorter pieces are heaps of stones, or sheep
STEP = 2.5  # metres from one place on a wall to the next
SEEN = 800  # metres from the way down: further off they are left out
GATE = 2.6  # metres on each side of it that are open, where it goes through one


def tops(m, k):
    """the heights of the squares, k: dsm with everything that stands on the ground, or dtm without"""
    f = m.data / 'top' / f'{k}.npy'
    if not f.exists():
        f.parent.mkdir(exist_ok=True)
        w, s, e, n = SQUARES
        want = {f'SH{x % 100:02}{y % 100:02}' for x in range(w, e) for y in range(s, n)}
        urls = [q['properties'][k + '_link'] for q in json.loads((m.data / 'tiles.json').read_text())['features'] if q['properties']['british_gr'] in want]
        with ThreadPoolExecutor(5) as p:
            files = [MemoryFile(d) for d in p.map(lambda u: ask('https://' + u), urls) if d]
        a, t = merge([q.open() for q in files], bounds=(w * 1000, s * 1000, e * 1000, n * 1000), nodata=-999)
        assert t.a == 1 and (t.c, t.f) == (w * 1000, n * 1000)
        a = a[0].astype('f4')
        a[(a < -50) | (a > 1200)] = np.nan
        np.save(f, a)
    return np.load(f)


def along(up, half=7, ways=16):
    """how much of a line there is through each square: the best of so many ways it could run"""
    def one(a):
        k = np.zeros((2 * half + 1,) * 2, 'f4')
        for t in np.arange(-half, half + .1, .5):
            k[half + round(t * np.sin(a)), half + round(t * np.cos(a))] = 1
        return fftconvolve(up, k / k.sum(), mode='same')
    with ThreadPoolExecutor(3) as p:
        return np.maximum.reduce(list(p.map(one, np.arange(ways) * np.pi / ways)))


def threads(on):
    """the lines of a drawing one square thick, each a list of squares from end to end or from fork to fork"""
    P = {tuple(p) for p in np.argwhere(on)}
    near = lambda p: [q for d in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)) if (q := (p[0] + d[0], p[1] + d[1])) in P]
    ends = [p for p in P if len(near(p)) != 2]
    done, out = set(), []
    for e in ends:
        for q in near(e):
            if (e, q) in done:
                continue
            line = [e, q]
            while len(near(line[-1])) == 2:
                nxt = [r for r in near(line[-1]) if r != line[-2]]
                if not nxt or nxt[0] == e:
                    break
                line.append(nxt[0])
            done |= {(line[0], line[1]), (line[-1], line[-2])}
            out.append(line)
    return out


def joined(lines, reach=9):
    """pieces that go on from one another across a gap, a tree or a fork, made one"""
    at = np.array([q[k] for q in lines for k in (0, -1)], float)  # both ends of each, and which way it points there
    out = np.array([np.subtract(q[k], q[min(len(q), 12) - 1 if k == 0 else -min(len(q), 12)]) for q in lines for k in (0, -1)], float)
    out /= np.hypot(*out.T)[:, None] + 1e-9
    fits = []
    for a, b in cKDTree(at).query_pairs(reach):
        g = at[b] - at[a]
        l = np.hypot(*g)
        straight = -(out[a] @ out[b])
        if a // 2 != b // 2 and straight > .75 and (l < 2 or out[a] @ g / l > .75):
            fits.append((l - 5 * straight, a, b))
    mate = {}
    for _, a, b in sorted(fits):
        if a not in mate and b not in mate:
            mate[a], mate[b] = b, a
    left, done = set(range(len(lines))), []
    ends = [e for e in range(2 * len(lines)) if e not in mate] + list(range(2 * len(lines)))  # rings last
    for e in ends:
        if e // 2 not in left:
            continue
        way = []
        while e is not None and e // 2 in left:
            left.discard(e // 2)
            way += lines[e // 2][::-1 if e % 2 else 1]
            e = mate.get(e ^ 1)
        done.append(way)
    return done


def trace(m):
    from skimage.morphology import remove_small_objects, skeletonize
    s, g = tops(m, 'dsm'), tops(m, 'dtm')
    s = np.where(np.isfinite(s), s, g)
    g = np.nan_to_num(g, nan=float(np.nanmin(g)))
    s = np.nan_to_num(s, nan=float(np.nanmin(g)))
    base = grey_opening(np.minimum(s, g + .5), 9)  # some of the walls are in the ground as well
    up = s - base
    up = np.where(s - g > .12, up, 0)
    tree = maximum_filter(s - g > TALL, 3)
    e = np.where(tree, 0, np.clip(up, 0, 1.6))
    line = along(e)
    wide = uniform_filter(e, 7)  # heather and brash are rough all over
    on = (maximum_filter(e, 3) > LOW) & (line > .3) & (line > 1.75 * wide)
    lines = threads(skeletonize(remove_small_objects(on, max_size=12)))
    lines = [q for q in joined(lines) if np.hypot(*np.diff(np.array(q, float), axis=0).T).sum() > LONG]
    top = maximum_filter(np.where(tree, 0, up), 3)
    out = []
    for q in lines:
        q = np.array(q, float)
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        t = np.linspace(0, d[-1], max(2, round(d[-1] / STEP)) + 1)
        p = np.c_[[gaussian_filter1d(np.interp(np.arange(0, d[-1] + .5, .5), d, q[:, k]), 5, mode='nearest') for k in (0, 1)]].T
        p = np.c_[[np.interp(t, np.arange(len(p)) * .5, p[:, k]) for k in (0, 1)]].T
        h = map_coordinates(top, p.T, order=0)
        hid = map_coordinates(tree.astype('f4'), p.T, order=0) > 0
        if (~hid).sum() < 3:
            continue
        h[hid] = np.interp(t[hid], t[~hid], h[~hid])  # under a tree it goes on as beside it
        x, z = transform(CRS, m.crs, SQUARES[0] * 1000 + p[:, 1] + .5, SQUARES[3] * 1000 - p[:, 0] - .5)
        h = np.clip(h, 0, 1.9)
        y = h + gaussian_filter1d(map_coordinates(base, p.T, order=1), 1, mode='nearest')
        out.append(np.c_[np.array(x) - m.E, m.N - np.array(z), h, y])  # how high it is, and how high its top lies
    return out


if __name__ == '__main__':
    m = Mountain('wyddfa')
    way = cKDTree(smooth_way(json.loads((HERE / 'paths.json').read_text())['snowdonranger'], .5, .5))
    w = []
    for q in trace(m):
        d = way.query(q[:, :2])[0]
        if d.min() > SEEN:
            continue
        fine = np.linspace(0, len(q) - 1, (len(q) - 1) * 10 + 1)
        a = np.c_[[np.interp(fine, np.arange(len(q)), q[:, k]) for k in range(4)]].T
        shut = way.query(a[:, :2])[0] > GATE
        for r in np.split(np.arange(len(a)), np.flatnonzero(np.diff(shut.astype(int))) + 1):
            if shut[r[0]] and len(r) > 10:
                w.append(a[np.unique(np.r_[r[::10], r[-1]])])
    (HERE / 'walls.json').write_text(json.dumps([np.round(q, 2).tolist() for q in w]))
    long = [np.hypot(*np.diff(q[:, :2], axis=0).T).sum() for q in w]
    print(len(w), 'walls,', round(sum(long)), 'm, of which the higher half stand', np.median(np.concatenate(w)[:, 2]).round(2), 'm and more')
