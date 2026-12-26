"""The mountain railway from Llanberis to the summit, where it really runs: python tools/wyddfa/rail.py, after fetch.py. Then run.py, which levels the snow for it. Writes mountains/wyddfa/ground/built.json. A few seconds.
The line, its passing places, bridges and stations are OpenStreetMap's ((c) OpenStreetMap contributors, ODbL). How high the rails lie is the laser's, straight across where a bridge is, as the laser saw through those.
What the buildings look like comes from photographs, and how high they are is a guess at so many floors."""
import pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import osm
from mountain import Mountain

# its pieces, from the top down
WAYS = ['208429175', '26819776', '29093693', '26819738', '111686319', '111686313', '171786879', '171786881', '340453943', '1536018938', '75473167', '111686315', '35767834', '35767833', '831781550', '831781549', '4714722']
ENDS = (1054, 1186), (-1735, -4205)
ARCHES = {'35767833': 14, '111686315': 4}  # the two viaducts, of stone
LOOPS = ['111686297', '111686317', '111686303']  # where trains pass each other: Hebron, Halfway, Clogwyn
TOP = '245127634'  # and the second platform at the top
TOPS = (-150, -70), (0, 9)  # by the summit station the map is further out: metres from the end, and how far to the side the laser has the platform
FIRST = 120  # metres of second platform at the bottom
STEP = 4  # metres from one place to the next
SPEED = 8 / 3.6
# way: look, how high the eaves are over the highest ground beside it, how much higher the ridge is
HOUSES = {
    '68433335': ('granite', .8, .9),  # Hafod Eryri, dug into the slope: low, long and round, of the mountain's own granite
    '111686299': ('stone', 2.5, 1.1), '478169772': ('hut', 2.3, .9), '111686304': ('stone', 2.7, 2.2), '111686306': ('stone', 2.3, 1), '111686316': ('stone', 2.6, 1.8),
    '111686311': ('station', 3, 2.2), '368227967': ('station', 2.7, 1.6), '368227969': ('station', 4.6, 2), '219492532': ('timber', 3, .8), '219492493': ('station', 2.8, 1.6), '368227970': ('station', 2.8, 1.6), '219492468': ('metal', 4, 1), '894801393': ('metal', 4.5, 1.2),
}
EAVES = {'hut': .3, 'stone': .3, 'granite': .15, 'metal': .15}  # how far the roof stands out over the walls


def even(p, by=4, step=1.):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    n = int(round(d[-1] / step))
    q = np.linspace(0, d[-1], n + 1)
    a = np.c_[[np.interp(q, d, p[:, k]) for k in (0, 1)]].T
    s = np.c_[[gaussian_filter1d(a[:, k], by / step, mode='nearest') for k in (0, 1)]].T
    w = np.clip(np.minimum(q, d[-1] - q) / (3 * by), 0, 1)[:, None]  # its ends stay where they are
    return s * w + a * (1 - w)


def shelf(p, height, spans):
    """how far to the right of the mapped line the track really is, at each metre: the map is up to 6 m out, and the laser shows the level bed it lies on"""
    t = np.gradient(gaussian_filter1d(p, 3, axis=0), axis=0)
    t /= np.hypot(*t.T)[:, None]
    n = np.c_[-t[:, 1], t[:, 0]]
    o = np.arange(-14, 14.1, .5)
    guess = np.interp(np.arange(len(p)) - len(p), *TOPS)[:, None]
    H = height((p[:, None] + n[:, None] * o[:, None]).reshape(-1, 2)).reshape(len(p), len(o))
    H = gaussian_filter1d(H, 3, axis=0)
    rough = np.full(H.shape, 9.)
    rough[:, 3:-3] = np.minimum(np.abs(H[:, 3:-3] - H[:, :-6]) + np.abs(H[:, 3:-3] - H[:, 6:]) + 2 * np.abs(H[:, 3:-3] - (H[:, 1:-5] + H[:, 5:-1]) / 2), 2.5)
    cost = rough + .07 * np.abs(o - guess)
    for a, b, _ in spans:  # over a bridge there is no bed to see
        cost[max(0, a - 4):b + 5] = .3 * np.abs(o)
    cost[0] = 50 * np.abs(o)
    move = 1.6 * np.abs(o[:, None] - o)
    move[np.abs(o[:, None] - o) > .6] = 1e9
    best, back = cost[0], []
    for c in cost[1:]:
        k = (best[None] + move).argmin(1)
        best = (best[None] + move).min(1) + c
        back.append(k)
    j = int(best.argmin())
    way = [j]
    for k in back[::-1]:
        way.append(k[way[-1]])
    return gaussian_filter1d(o[way[::-1]], 6, mode='nearest'), n


def track(m, height):
    """the line from the bottom up, a place every metre, [x, z, height], and its bridges, passing places and second platforms. height: gives that of the ground at places"""
    paths = osm.load(m)[1]
    way = lambda i: np.array([(x - m.E, m.N - y) for x, y in paths[i][1]])
    line, over = [np.array(ENDS[0], float)], []
    for i in WAYS:
        q = way(i)
        if np.hypot(*(q[-1] - line[-1])) < np.hypot(*(q[0] - line[-1])):
            q = q[::-1]
        assert np.hypot(*(q[0] - line[-1])) < 3, i
        if 'bridge' in paths[i][0]:
            over.append((q[-1], q[0], ARCHES.get(i, 0)))
        line += list(q[1:])
    p = even(np.array(line[::-1]))
    near = lambda q: int(np.argmin(np.hypot(*(p - q).T)))
    spans = [(near(a), near(b), n) for a, b, n in over][::-1]
    out, right = shelf(p, height, spans)
    mapped, p = p, p + right * out[:, None]
    h, s = height(p), np.arange(len(p))
    for a, b, _ in spans:
        h[a - 2:b + 3] = np.interp(s[a - 2:b + 3], [a - 3, b + 3], h[[a - 3, b + 3]])
    y = gaussian_filter1d(h, 12, mode='nearest')
    # the bottom station has two platforms as well. The map has its yard, which is not here, so this one is drawn beside the first
    n = np.arange(FIRST + 1)
    side = [(0, FIRST, p[n] + right[n] * (3.3 * np.clip((FIRST - n) / 40, 0, 1) ** 2 * (3 - 2 * np.clip((FIRST - n) / 40, 0, 1)))[:, None])]
    for i in (*LOOPS, TOP):
        q = even(way(i), 2)
        k = np.array([int(np.argmin(np.hypot(*(mapped - r).T))) for r in q])
        if k[0] > k[-1]:
            q, k = q[::-1], k[::-1]
        side.append((int(k[0]), int(k[-1]) if i != TOP else len(p) - 1, q + (right * out[:, None])[k]))
    print(f'  the map was up to {np.abs(out).max():.1f} m out, half of it less than {np.median(np.abs(out)):.1f} m')
    return np.c_[p, y], spans, side


def house(poly, look, up, ridge, height):
    """a gabled house over an outline: how the game wants it (tools/brevent/lifts.py)"""
    from shapely.geometry import Polygon
    from shapely.geometry.polygon import orient
    full = orient(Polygon(poly))
    e = np.diff(np.vstack([poly, poly[:1]]), axis=0)
    u = e[np.hypot(*e.T).argmax()]
    u = u / np.hypot(*u)
    c = poly @ np.array([-u[1], u[0]])
    along = poly @ u
    if np.ptp(c) > np.ptp(along) * 1.15:  # the ridge runs the long way
        u = np.array([-u[1], u[0]])
        c, along = poly @ np.array([-u[1], u[0]]), poly @ u
    out = EAVES.get(look, .4)
    roof = full.buffer(out, join_style=2)
    ring = lambda g: [[round(float(v), 1) for v in q] for q in g.simplify(.15).exterior.coords[:-1]]
    y = height(poly).max() + up
    lo, hi = c.min() - out - .1, c.max() + out + .1
    return dict(look=look, roof=ring(roof), walls=ring(full), u=[round(float(v), 4) for v in u], mid=round(float(along.mean()), 1), tilt=0,
                at=[[round(float(a), 1), round(float(b), 2)] for a, b in ((lo, y), ((lo + hi) / 2, y + ridge), (hi, y))])


def ground(m, z=None):
    from run import laser
    b, z = m.build['run'], laser(m) if z is None else z
    return lambda q: map_coordinates(z, [q[:, 1] - b['z'], q[:, 0] - b['x']], order=1, mode='nearest')


if __name__ == '__main__':
    m = Mountain('wyddfa')
    height = ground(m)
    p, spans, side = track(m, height)
    flat = lambda q: [round(float(v), 2) for r in q for v in r]
    at = np.minimum(np.arange(0, len(p) - 1 + STEP, STEP), len(p) - 1)
    # the second track is as high as the first beside it
    sides = []
    for a, b, q in side:
        t = np.linspace(0, len(q) - 1, max(3, round((b - a) / STEP) + 1))
        x, z = (np.interp(t, np.arange(len(q)), q[:, k]) for k in (0, 1))
        sides.append(dict(a=a, b=b, at=flat(np.c_[x, z, np.interp(np.linspace(a, b, len(t)), np.arange(len(p)), p[:, 2])])))
    paths = osm.load(m)[1]
    houses = [house(np.array([(x - m.E, m.N - y) for x, y in paths[i][1]])[:-1], *how, height) for i, how in HOUSES.items()]
    m.json('built.json', dict(lifts=[], houses=houses, rail=dict(speed=round(SPEED, 2), step=STEP, long=len(p) - 1, at=flat(p[at]), over=[[a, b, n] for a, b, n in spans], side=sides)))
    g = np.gradient(p[:, 2])
    print(f'  {len(p) - 1} m of track, from {p[0, 2]:.0f} to {p[-1, 2]:.0f} m, at most 1 in {1 / g.max():.1f}, bridges {spans}, passing places {[(a, b) for a, b, _ in side]}')
    print(f"  {len(houses)} buildings, {(m.ground / 'built.json').stat().st_size // 1000} kB")
