"""The way down the Couloir Bellin, which nobody marks: python tools/brevent/offpiste.py, after trees.py. Writes offpiste.json, which pistes.py takes in. Half a minute. Then trees.py once more, which leaves out the few trees that still stand in the way.
Where he gets in and where he comes out is known. Between those it looks for the easiest skiing on the winter snow: along the bed of the gully, not too steep, never uphill, and round the trees.
In: through the gap that Charles Bozon goes through, then right, close under the rock face, to the top of the gully. That is how guides describe it. Out: across to the left at the bottom, to the cable car."""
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
    p = np.array(IN[:-1] + p + q[1:], float)
    smooth = run.smooth_way(p, by=4)
    smooth[0], smooth[-1] = p[0], p[-1]
    h = snow(*smooth.T)
    clear = np.array([np.hypot(wood[0] - x, wood[1] - z).min() for x, z in smooth[::3]])
    fall = np.degrees(np.arctan((h[:-20] - h[20:]) / 20))
    print(f'{len(smooth)} m long, {h[0]:.0f} to {h[-1]:.0f} m high. Over 20 m it falls {fall.min():.0f} to {fall.max():.0f} degrees. Nearest tree {clear.min():.1f} m, nearest rock on it {map_coordinates(rock, (smooth[:2000, ::-1] - [b["z"], b["x"]]).T, order=1).max():.1f}')
    (HERE / 'offpiste.json').write_text(json.dumps({'bellin': smooth[::12].round(1).tolist() + [smooth[-1].round(1).tolist()]}))
