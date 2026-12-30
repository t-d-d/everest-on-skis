"""The ways down that nobody marks: python tools/brevent/offpiste.py, after trees.py. Writes offpiste.json, which pistes.py takes in. Half a minute. Then trees.py once more, which leaves out the few trees that still stand in the way.
Where he gets in and where he comes out is known. Between those it looks for the easiest skiing on the winter snow: along the bed of the gully, not too steep, never uphill, and round the trees.
The Couloir Bellin. In: through the gap that Charles Bozon goes through, then right, close under the rock face, to the top of the gully. That is how guides describe it. Out: across to the left at the bottom, to the cable car.
The Col du Brévent. Guides leave Charles Bozon where it turns sharply right, walk along the ridge to the col, and drop in on the right, back down to the pistes. He begins at the col. The face below it is open, so the way goes over the best of the rolls that are there, with a clean landing after each, and between the bands of rock."""
import heapq, json, pathlib, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter as G, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE)]
import run
from mountain import HALF, RES, Mountain, read_heights

IN = [[-2771, -4310], [-2773, -4295], [-2774, -4275], [-2774, -4250], [-2774, -4225], [-2774, -4205], [-2774, -4196]]  # along Charles Bozon, and straight on under the rock where it turns away, to where it drops
OUT = [-905, -3060]
MIDDLE = [-2198, -3794]  # the gully is over, and the bowl begins
# from the col down a gully to a bench, out onto the face between two bands of rock, over the piste Blanchots, and roll after roll to where Combe Vioz comes in
COL = [[-2356, -4892], [-2327, -4806], [-2325, -4786], [-2280, -4756], [-2279, -4728], [-2219, -4722], [-2203, -4702], [-2106, -4695], [-2084, -4698], [-1925, -4700], [-1878, -4708], [-1857, -4716], [-1716, -4690], [-1692, -4692], [-1626, -4740], [-1604, -4748], [-1584, -4733], [-1567, -4740], [-1365, -4862], [-1310, -4908], [-1230, -4939]]


def trees(m):
    """x and z of each of them"""
    t, b = m.json('trees.json'), (m.ground / 'trees.bin').read_bytes()
    k = t['nx'] * t['nz']
    n = np.frombuffer(b, '<u2', k)
    a = np.frombuffer(b, 'u1', offset=2 * k).reshape(-1, 4)
    c = np.repeat(np.arange(k), n)
    return t['x'] + (c % t['nx'] + a[:, 0] / 256) * t['cell'], t['z'] + (c // t['nx'] + a[:, 1] / 256) * t['cell']


def way(snow, wood, box, step, a, b, steep, hollow):
    """the cheapest way from a to b. steep: from which slope it gets harder, and where it is too much. hollow: how much it likes the bed of a gully"""
    x0, z0, x1, z1 = box
    X, Z = np.meshgrid(np.arange(x0, x1, step), np.arange(z0, z1, step))
    h = G(snow(X, Z), 1.5 / step)
    slope = run.slope(h, step)
    stands = np.ones(h.shape, bool)
    i, j = ((wood[0] - x0) / step).round().astype(int), ((wood[1] - z0) / step).round().astype(int)
    ok = (i >= 0) & (i < h.shape[1]) & (j >= 0) & (j < h.shape[0])
    stands[j[ok], i[ok]] = False
    clear = distance_transform_edt(stands) * step
    cost = 1 + 6 * np.clip((slope - steep[0]) / (steep[1] - steep[0]), 0, 3) + hollow * np.clip(h - G(h, 14 / step) + 1, 0, 4) + 2 * np.clip((14 - clear) / 7, 0, 2) + 6 * (clear < 5.5)
    at = lambda p: (round((p[1] - z0) / step), round((p[0] - x0) / step))
    a, b = at(a), at(b)
    H, C = h.tolist(), cost.tolist()
    best, came, todo = {a: 0}, {}, [(0, a)]
    moves = [(j, i, step * np.hypot(j, i)) for j in range(-2, 3) for i in range(-2, 3) if np.gcd(j, i) == 1]
    while todo:
        d, p = heapq.heappop(todo)
        if p == b:
            break
        if d > best[p]:
            continue
        for dj, di, l in moves:
            q = j, i = p[0] + dj, p[1] + di
            if 0 <= j < h.shape[0] and 0 <= i < h.shape[1]:
                e = d + l * (C[j][i] + 20 * max(0, (H[j][i] - H[p[0]][p[1]]) / l + .05))  # and always a little downhill
                if e < best.get(q, 1e18):
                    best[q], came[q] = e, p
                    heapq.heappush(todo, (e, q))
    o = [b]
    while o[-1] != a:
        o.append(came[o[-1]])
    return [[x0 + i * step, z0 + j * step] for j, i in o[::-1]]


if __name__ == '__main__':
    m = Mountain('brevent')
    b = m.build['run']
    s, rock = run.surface(m)
    near = read_heights(m.ground / 'near_h.webp', m.store)

    def snow(x, z):
        far = map_coordinates(near, [(z + HALF) / RES - .5, (x + HALF) / RES - .5], order=3)
        fine = map_coordinates(s, [z - b['z'], x - b['x']], order=1, mode='nearest')
        return np.where((x < b['x'] + b['w']) & (z < b['z'] + b['h']), fine, far)
    wood = trees(m)
    p = way(snow, wood, (-2830, -4200, -2100, -3650), 2, IN[-1], MIDDLE, (38, 46), 3)
    q = way(snow, wood, (-2240, -3860, -840, -2850), 3, MIDDLE, OUT, (34, 44), .5)

    def keep(k, p, by, every):
        p = np.array(p, float)
        smooth = run.smooth_way(p, by=by)
        smooth[0], smooth[-1] = p[0], p[-1]
        h = snow(*smooth.T)
        clear = np.array([np.hypot(wood[0] - x, wood[1] - z).min() for x, z in smooth[::3]])
        fall = np.degrees(np.arctan((h[:-20] - h[20:]) / 20))
        print(f'{k}: {len(smooth)} m long, {h[0]:.0f} to {h[-1]:.0f} m high. Over 20 m it falls {fall.min():.0f} to {fall.max():.0f} degrees, and climbs {np.maximum(0, np.diff(h)).sum():.0f} m in all. Nearest tree {clear.min():.1f} m, nearest rock on it {map_coordinates(rock, (smooth[:2000, ::-1] - [b["z"], b["x"]]).T, order=1).max():.1f}')
        return smooth[::every].round(1).tolist() + [smooth[-1].round(1).tolist()]
    c = [COL[0]]
    for u, v in zip(COL, COL[1:]):
        box = (min(u[0], v[0]) - 50, min(u[1], v[1]) - 50, max(u[0], v[0]) + 50, max(u[1], v[1]) + 50)
        c += way(snow, wood, box, 1, u, v, (36, 44), .5)[1:]
    (HERE / 'offpiste.json').write_text(json.dumps({'bellin': keep('bellin', IN[:-1] + p + q[1:], 4, 12), 'col': keep('col', c, 5, 6)}))
