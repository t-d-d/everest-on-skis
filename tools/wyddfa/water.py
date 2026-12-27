"""The streams round the Snowdon Ranger path, and Llyn Cwellyn: python tools/wyddfa/water.py, after fetch.py and paths.py. Writes tools/wyddfa/water.json, which run.py cuts into the snow and rail.py puts in the game. A few seconds.
Which way they run is OpenStreetMap's ((c) OpenStreetMap contributors, ODbL). It is some metres out, so each is moved to the bottom of the bed the laser found beside it. How wide they are is a guess: a step across on the hill, a stride and a half where they come down to the lake. The becks are open, as running water is, with snow lying over them here and there, and a bridge of it wherever the path goes across. The lake lies too low to freeze. Llyn Ffynnon-y-gwas, three hundred metres higher, is left under its snow."""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import osm
from mountain import Mountain, ss
from winter import smooth_way

LAKES = {'4263087': 'Llyn Cwellyn'}
WIDE = .45, 1.5  # metres: at the top, and after LONG metres
LONG = 2500
SIDE = 14  # metres to look for the bed on either side
STEP = 2
BRIDGE = 6  # metres of snow over it on each side of the path
OVER = .38  # how much of the small ones the snow lies over elsewhere


def bed(p, height):
    """the line along the bottom of what it has cut, a place every metre"""
    t = np.gradient(gaussian_filter1d(p, 4, axis=0), axis=0)
    t /= np.hypot(*t.T)[:, None] + 1e-9
    n = np.c_[-t[:, 1], t[:, 0]]
    o = np.arange(-SIDE, SIDE + .1, .5)
    H = height((p[:, None] + n[:, None] * o[:, None]).reshape(-1, 2)).reshape(len(p), -1)
    H = gaussian_filter1d(H, 2, axis=0)
    cost = np.clip(H - np.median(H, 1)[:, None], -3, 3) + .05 * np.abs(o)
    move = .8 * np.abs(o[:, None] - o)
    move[np.abs(o[:, None] - o) > .6] = 1e9
    best, back = cost[0], []
    for c in cost[1:]:
        k = (best[None] + move).argmin(1)
        best = (best[None] + move).min(1) + c
        back.append(k)
    way = [int(best.argmin())]
    for k in back[::-1]:
        way.append(k[way[-1]])
    return p + n * gaussian_filter1d(o[way[::-1]], 2, mode='nearest')[:, None]


if __name__ == '__main__':
    from run import laser
    m = Mountain('wyddfa')
    b = m.build['run'] = m.build['west']
    z = laser(m)
    height = lambda q: map_coordinates(z, [q[:, 1] - b['z'], q[:, 0] - b['x']], order=1, mode='nearest')
    paths = osm.load(m)[1]
    here = lambda i: np.array([(x - m.E, m.N - y) for x, y in paths[i][1]])
    way = cKDTree(smooth_way(json.loads((HERE / 'paths.json').read_text())['snowdonranger'], 1, 1))
    lakes = []
    for i in LAKES:
        q = here(i)[:-1]
        k = (q[:, 0] > b['x'] + 5) & (q[:, 1] > b['z'] + 5) & (q[:, 1] < b['z'] + b['h'] - 5)
        lakes.append(dict(y=round(float(np.percentile(height(q[k]), 15)), 2), at=np.round(q, 1).ravel().tolist()))
    rng = np.random.default_rng(4)
    streams = []
    for i, (t, p) in paths.items():
        if t.get('waterway') != 'stream' or 'tunnel' in t or len(p) < 2:
            continue
        q = here(i)
        q = smooth_way(q, 1, 1)
        k = (q[:, 0] > b['x'] + 20) & (q[:, 0] < b['x'] + b['w'] - 20) & (q[:, 1] > b['z'] + 20) & (q[:, 1] < b['z'] + b['h'] - 20)
        for r in np.split(np.arange(len(q)), np.flatnonzero(np.diff(k.astype(int))) + 1):
            if not k[r[0]] or len(r) < 30:
                continue
            p = bed(q[r], height)
            h = height(p)
            if h[-1] > h[0]:
                p, h = p[::-1], h[::-1]
            y = np.minimum.accumulate(gaussian_filter1d(np.minimum.accumulate(h), 2, mode='nearest'))  # it never runs uphill
            for l in lakes:
                y = np.maximum(y, l['y'] - .2)
            wide = WIDE[0] + (WIDE[1] - WIDE[0]) * ss(0, LONG, np.arange(len(p)) + 700 * (h[0] < 330) + 900 * ('name' in t))  # the ones with a name are bigger
            lies = gaussian_filter1d(rng.standard_normal(len(p)), 7, mode='wrap')
            lies = ss(.25, -.25, (lies - np.quantile(lies, 1 - OVER)) / lies.std())  # 1: open
            lies = np.minimum(np.where(wide > 1.2, 1, lies), ss(BRIDGE, BRIDGE + 2, way.query(p)[0]))
            j = np.arange(0, len(p), STEP)
            streams.append(np.c_[p, y, wide * lies][j])
    streams = [s for s in streams if (s[:, 3] > .3).any()]
    (HERE / 'water.json').write_text(json.dumps(dict(lakes=lakes, streams=[np.round(s, 2).tolist() for s in streams])))
    print(len(streams), 'streams,', sum(len(s) for s in streams) * STEP, 'm, open for', round(100 * np.mean(np.concatenate(streams)[:, 3] > .3)), '%;', [(l['y'], len(l['at']) // 2) for l in lakes])
