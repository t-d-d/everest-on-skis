"""The lifts and buildings, where they stand and how high: python tools/brevent/lifts.py, after points.py. Writes mountains/brevent/ground/built.json. A minute.
A pylon is where IGN mapped it. How high its arms are, how it leans and how far apart the cables run is measured from the laser hits, and so is how much the cables sag.
A building is the outline of its roof, as mapped, and the heights of the roof, every metre."""
import json, pathlib, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from rasterio.warp import transform
from scipy.ndimage import map_coordinates, median_filter
from scipy.spatial import cKDTree
from shapely.geometry import Point, Polygon

sys.path[:0] = [str(pathlib.Path(__file__).parent), str(pathlib.Path(__file__).resolve().parents[1])]  # its own fetch.py before the general one
from fetch import tile
from mountain import Mountain
from points import lines

GROUND = 2  # the kind of a hit on the ground
# what each building, or part of one, looks like, from photographs: a spot in it, its look, and how near the middle must be. The others are plain huts
LOOKS = [
    (-1667, -4268, 'barrel', 9), (-1654, -4257, 'concrete', 4), (-1592, -4274, 'timber', 3), (-1603, -4280, 'timber', 3), (-1613, -4306, 'metal', 4), (-1636, -4366, 'metal', 4),
    (-1623, -4224, 'concrete', 22), (-1576, -4227, 'concrete', 12), (-1611, -4234, 'concrete', 6), (-1577, -4305, 'chalet', 16), (-1798, -4498, 'chalet', 14), (-1789, -4507, 'timber', 3),
    (-2825, -4052, 'stone', 4), (-2844, -4051, 'metal', 4), (-1067, -4992, 'cover', 6), (-1084, -4977, 'garage', 16), (-1914, -4577, 'cover', 9), (-1930, -4567, 'garage', 5),
    (-956, -5165, 'cover', 16), (-1342, -6271, 'cover', 6), (-1056, -4981, 'concrete', 4), (-1335, -6280, 'concrete', 4),
]
EAVES = {'chalet': .9, 'timber': .4, 'hut': .4, 'barrel': .8}  # how far the roof stands out over the walls
CUT = [(-1067, -4982, -4981.9)]  # one roof over two things: [a spot in it, x and z, and the z it is cut along]. Here the station, and the garage of its chairs
STEEL = [(-2823, -4017), (-2815, -4017), (-2819, -4017), (-2820, -4023), (-1587, -4220)]  # the frames of the cable car's stations, which game/lifts.js builds itself


def measure(p, hits):
    """each pylon of a line of [x, z, mapped height]: how high its arms are, and how far its foot is from under them. And for the whole line, how far left and right of the middle the cables run"""
    a, d = p[0, :2], p[-1, :2] - p[0, :2]
    long = np.hypot(*d)
    d /= long
    side = np.array([-d[1], d[0]])
    q = hits[:, [0, 2]] - a
    s, o = q @ d, q @ side
    near = (np.abs(o) < 11) & (s > -45) & (s < long + 45)
    s, o, y, kind = s[near], o[near], hits[near, 1], hits[near, 3]
    g = kind == GROUND
    at = (p[:, :2] - a) @ d
    if g.sum() < 500:
        return at, p[:, 2] - 1.4, np.zeros(len(p)), None, long, d, side, None
    ground = cKDTree(np.c_[s[g], o[g]])
    far, i = ground.query(np.c_[s, o], k=4)
    high = y - y[g][i].mean(1)
    up = (high > 2.5) & (far[:, 0] < 8) & ~g
    tops, leans = [], []
    for x, old in zip(at, p[:, 2]):
        w = up & (np.abs(s - x) < 7) & (np.abs(o) < 5.5) & (np.abs(y - old) < 45)
        here = g & (np.abs(s - x) < 5) & (np.abs(o) < 4)
        if w.sum() < 25 or not here.any():
            tops.append(np.nan)
            leans.append(0)
            continue
        wide = [(np.sum(w & (y >= b) & (y < b + 1) & (np.abs(o) > 1.6) & (high > 4)), b) for b in np.arange(y[w].min(), y[w].max() + .5, .5)]
        b = max(wide)[1]
        tops.append(b + .5)
        arm, leg = w & (np.abs(y - b - .5) < 1.2), w & (high > 2.5) & (high < 6) & (np.abs(o) < 1.6)
        leans.append(float(np.median(s[leg]) - np.median(s[arm])) if leg.sum() > 5 and high[arm].mean() > 9 else 0)
    tops = np.array(tops)
    ok = np.isfinite(tops)
    tops[~ok] = p[~ok, 2] + (np.median(tops[ok] - p[ok, 2]) if ok.any() else -1.4)  # where the laser saw none, the mapped height is out by about as much as the others were
    air = up & (high > 5) & (np.abs(s[:, None] - at[None]).min(1) > 9)  # chairs and cables between the pylons
    cable = [float(np.median(o[air & (np.abs(o + k * 2.7) < 1.6)])) for k in (1, -1)] if (air & (np.abs(o) < 4.3)).sum() > 60 else None
    # a pylon the map leaves out: hits of its arms, both sides and the middle, where no other is near
    masts = up & (kind == 64) & (high > 4)
    for x in np.arange(at[0] + 20, at[-1] - 20, 2.):
        w = masts & (np.abs(s - x) < 1.5)
        if np.abs(at - x).min() > 12 and all((w & (np.abs(o - c) < .8)).sum() > 5 for c in (-2.4, 0, 2.4)):
            i = np.searchsorted(at, x)
            x, y1 = float(np.median(s[w])), float(np.percentile(y[w], 60))
            leg = up & (np.abs(s - x) < 7) & (high < 6) & (np.abs(o) < 1) & (kind == 64)
            at, tops, leans = np.insert(at, i, x), np.insert(tops, i, y1), np.insert(np.array(leans, float), i, np.median(s[leg]) - x if leg.sum() > 5 else 0)
            print(f'    a pylon not on the map at {x:.0f} m')
    return at, tops, np.array(leans), cable, long, d, side, (s[air], o[air], y[air])


def sag(at, tops, cable, air):
    """how far a cable hangs below the straight line between two pylons, over the square of the distance. The highest hits are the cable itself"""
    if air is None or cable is None:
        return None
    s, o, y = air
    out = []
    for a, b, ya, yb in zip(at, at[1:], tops, tops[1:]):
        if b - a < 60:
            continue
        for c in cable:
            w = (np.abs(s - (a + b) / 2) < (b - a) * .25) & (np.abs(o - c) < .8)
            t = (s[w] - a) / (b - a)
            low = (ya + (yb - ya) * t - y[w]) / (4 * t * (1 - t))
            part = (t * 24).astype(int)
            top = [low[part == k].min() for k in np.unique(part)]  # the highest hit in each part of the span: the rest are chairs, or trees below
            if len(top) > 4:
                out.append(np.percentile(top, 12) / (b - a)**2)
    return float(np.median(out)) if out else None


def solid(m, snow):
    """where nobody can ski: 1 on the ground picture of the run where a building or a pylon stands, and a little round it"""
    from PIL import Image, ImageDraw
    b, up = m.build['run'], m.json('built.json')
    im = Image.new('L', snow.shape[::-1])
    d = ImageDraw.Draw(im)
    at = lambda q: (q[0] - b['x'], q[1] - b['z'])
    for h in up['houses']:
        p = [at(q) for q in h['roof']]
        d.polygon(p, fill=255)
        d.line([*p, p[0]], fill=255, width=9)
    for l in up['lifts']:
        for q in l['at']:
            x, z = at(q)
            d.ellipse([x - 5, z - 5, x + 5, z + 5], fill=255)
    return np.array(im) / 255


def heights(m, poly):
    """[x, z, y] of the roof, every metre"""
    from shapely import contains_xy
    x0, z0, x1, z1 = Polygon(poly).bounds
    X, Z = (a.ravel() for a in np.meshgrid(np.arange(x0 + .5, x1), np.arange(z0 + .5, z1)))
    has = contains_xy(Polygon(poly).buffer(-.7), X, Z)
    X, Z = X[has], Z[has]
    if len(X) < 5:
        return np.zeros((0, 3))
    lx, ly = (np.array(q) for q in transform(m.crs, 'EPSG:2154', m.E + X, m.N - Z))
    w, t = np.floor(lx.min()) - 3, np.ceil(ly.max()) + 3
    size = int(max(lx.max() - w, t - ly.min())) + 4
    y = median_filter(tile(w, t, size, size * 2, 'IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'), 3)
    return np.c_[X, Z, map_coordinates(y, [(t - ly) * 2 - .5, (lx - w) * 2 - .5], order=1, mode='nearest')]


def shape(q, u):
    """the simplest roof through these heights: flat, or bent along one line (a ridge), or curved. It is a profile across the direction u, [place, height], which may tilt along it. And how far out it is"""
    best = None
    for u in (u, np.array([-u[1], u[0]])):
        c, e = q[:, :2] @ np.array([-u[1], u[0]]), q[:, :2] @ u
        lo, hi, mid = c.min() - .8, c.max() + .8, e.mean()
        for nodes in ([lo, hi], *([lo, lo + (hi - lo) * k, hi] for k in np.arange(.2, .81, .05)), np.linspace(lo, hi, 7)):
            if len(q) < 3 * len(nodes):
                continue
            M = np.c_[np.array([np.interp(c, nodes, one) for one in np.eye(len(nodes))]).T, e - mid]
            w = np.ones(len(q))
            for _ in range(6):  # chimneys and the like count for little
                k = np.linalg.lstsq(M * w[:, None], q[:, 2] * w, rcond=None)[0]
                off = np.abs(q[:, 2] - M @ k)
                w = 1 / np.sqrt(1 + (off / .25)**2)
            cost = np.minimum(off, 1.5).mean() + .03 * len(nodes)
            if np.abs(k[-1]) < .8 and (best is None or cost < best[0]):
                best = cost, dict(u=[round(float(v), 4) for v in u], mid=round(float(mid), 1), tilt=round(float(k[-1]), 3), at=[[round(float(a), 1), round(float(b), 2)] for a, b in zip(nodes, k)])
    return best


def parts(q, poly, u, deep=2):
    """a building of several heights is cut into plain ones, where that fits the laser much better"""
    from shapely.affinity import affine_transform
    whole = shape(q, u)
    if whole is None:
        return []
    from shapely.geometry import box
    for x, z, at in CUT:
        if poly.contains(Point(x, z)):
            a = q[:, 1] < at
            return [(shape(k, u), max(c.geoms, key=lambda g: g.area) if hasattr(c, 'geoms') else c) for k, c in ((q[a], poly.intersection(box(-1e4, -1e4, 1e4, at))), (q[~a], poly.intersection(box(-1e4, at, 1e4, 1e4))))]
    if deep == 0 or whole[0] < .3 or len(q) < 60:
        return [(whole, poly)]
    best = None
    for d in (u, np.array([-u[1], u[0]])):
        k = q[:, :2] @ d
        for at in np.arange(k.min() + 3, k.max() - 2.9, 1.):
            a, b = q[k < at], q[k >= at]
            if min(len(a), len(b)) < 20:
                continue
            f, g = shape(a, u), shape(b, u)
            cost = (f[0] * len(a) + g[0] * len(b)) / len(q)
            if best is None or cost < best[0]:
                best = cost, d, at, a, b
    if best is None or best[0] > whole[0] - .12:
        return [(whole, poly)]
    _, d, at, a, b = best
    half = affine_transform(box(0, -2e4, 2e4, 2e4), [d[0], -d[1], d[1], d[0], d[0] * at, d[1] * at])
    big = lambda g: max(g.geoms, key=lambda p: p.area) if hasattr(g, 'geoms') else g
    one, two = big(poly.difference(half)), big(poly.intersection(half))
    if min(one.area, two.area) < 15:
        return [(whole, poly)]
    return parts(a, one, u, deep - 1) + parts(b, two, u, deep - 1)


if __name__ == '__main__':
    m = Mountain('brevent')
    b = m.build['lifts']
    hits = np.load(m.data / 'points.npy')
    out = dict(lifts=[], houses=[])
    for l in b['lines']:
        p = lines(m)[l['map']]
        if p[0, 2] > p[-1, 2]:
            p = p[::-1]  # they are listed from the bottom up
        at, tops, leans, cable, long, d, side, air = measure(p, hits)
        cable = l.get('cables', cable)  # over the deep drop there were too few hits to find these two by rule, so they were read off by hand, and the sag too
        k = l.get('sag') or sag(at, tops, cable, air)
        k = k if k and k > 1 / 40000 else 1 / 25000 if l['kind'] == 'tram' else 1 / 6000  # as on lifts of the kind, where it was not measured
        mid, half = (0, {'chair4': 1.9, 'tow': 1.3}.get(l['kind'], 2.7)) if cable is None else (sum(cable) / 2, (cable[1] - cable[0]) / 2)
        a = p[0, :2] + side * mid
        # a pylon stands across its cable: it leans with the slope. Where that was not measured, as much as the others
        if 'ends' in l:
            tops[[0, -1]] = l['ends']
            at = at + np.r_[-l['back'][0], np.zeros(len(at) - 2), l['back'][1]]  # to the middle of its station, which stands back from where the map ends the line
        slope = np.gradient(tops, at)
        good = (leans * slope > 0) & (np.abs(leans) < 11 * np.abs(slope) + 1)
        with np.errstate(divide='ignore', invalid='ignore'):
            much = np.median((leans / slope)[good]) if good.any() else 5
        leans = np.where(good, leans, much * slope)
        out['lifts'].append(dict(kind=l['kind'], speed=l['speed'], every=l.get('every', 0), half=round(half, 2), sag=round(k, 7),
                                 at=[[round(float(v), 1) for v in (*(a + d * s), y, t)] for s, y, t in zip(at, tops, leans)]))
        print(f"  {l['map']}: {long:.0f} m, {len(at) - 2} pylons, cables {2 * half:.1f} m apart, the middle {mid:.1f} m off the mapped line, sag 1/{1 / k:.0f}")
        print('    height of the arms:', np.round(tops).astype(int).tolist(), 'lean:', np.round(leans, 1).tolist())
    low = b['measured']
    jobs = []
    for f in json.loads((m.data / 'houses_map.json').read_text()):
        q = f['properties']
        poly = [(c[0] - m.E, m.N - c[1]) for c in f['geometry']['coordinates'][0][0]][:-1]
        x, z = np.mean(poly, 0)
        if (q['altitude_minimale_sol'] or 0) < 1700 or not (low[0] < x < low[2] and low[1] < z < low[3]) or any(np.hypot(x - a, z - c) < 2.5 for a, c in STEEL):
            continue
        jobs.append((poly, q['altitude_minimale_sol'], q['hauteur']))

    def one(job):
        poly, low, tall = job
        p = np.array(poly)
        e = np.diff(np.vstack([p, p[:1]]), axis=0)
        u = e[np.hypot(*e.T).argmax()]
        full, made = Polygon(poly), []
        q = heights(m, poly)
        if len(q) and tall and np.median(q[:, 2]) < low + 2.2:  # built after the laser flew over: as high as the map says, and flat
            q[:, 2] = low + tall
        for (off, roof), q in parts(q, full, u / np.hypot(*u)):
            x, z = np.array(q.centroid.coords[0])
            look = min(LOOKS, key=lambda l: np.hypot(l[0] - x, l[1] - z))
            look = look[2] if np.hypot(look[0] - x, look[1] - z) < look[3] else 'hut'
            walls = full.buffer(-EAVES.get(look, .15), join_style=2).intersection(q)
            if walls.area < 3:
                continue
            walls = max(walls.geoms, key=lambda g: g.area) if hasattr(walls, 'geoms') else walls
            ring = lambda g: [[round(float(v), 1) for v in p] for p in g.simplify(.15).exterior.coords[:-1]]
            made.append(dict(look=look, roof=ring(q), walls=ring(walls), **roof))
            print(f"  {look:9} {x:6.0f} {z:6.0f}  {q.area:4.0f} m2  roof {min(k[1] for k in roof['at']):.1f} to {max(k[1] for k in roof['at']):.1f}, bent {len(roof['at']) - 2} times, {off - .03 * len(roof['at']):.2f} m out")
        return made
    with ThreadPoolExecutor(6) as pool:
        out['houses'] = [h for r in pool.map(one, jobs) for h in r]
    # the cable runs into a station under its roof
    for l in out['lifts']:
        for e in (l['at'][0], l['at'][-1]):
            for h in out['houses']:
                if Polygon(h['roof']).buffer(1).contains(Point(e[0], e[1])):
                    e[1 + 1] = round(min(e[2], max(k[1] for k in h['at']) - 2.3), 1)
    f = m.json('built.json', out)
    print(f"  {len(out['houses'])} buildings, {(m.ground / 'built.json').stat().st_size // 1000} kB")
