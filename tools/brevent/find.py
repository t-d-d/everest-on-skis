"""Looks for the way down the Brévent with the best jumps, and writes it to line.json: python tools/brevent/find.py, after lifts.py. Half a minute.
Thousands of made-up skiers set off together, steer roughly along the points below, and wander. Each long flight with a soft landing scores. Every second and a bit those who did well are copied and those who did badly are dropped, so the last ones left have found the good take-offs."""
import json, math, pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
HERE = pathlib.Path(__file__).parent
sys.path[:0] = [str(HERE.parent), str(HERE)]
from lifts import solid
from mountain import Mountain
from run import groom, laser, smooth_way, winter

BOWL = [[-2745, -4386], [-2650, -4345], [-2560, -4370], [-2440, -4480], [-2320, -4490]]
ROLLS = [[-1700, -4562], [-1640, -4625], [-1540, -4655], [-1470, -4712], [-1405, -4775], [-1350, -4840], [-1300, -4888], [-1250, -4910], [-1195, -4920], [-1150, -4945], [-1112, -4975], [-1096, -5006]]
G, FLOAT = 9.81, .75
DT = 1 / 40
TOP = [-2823, -4063]  # the highest snow, in front of the hut. The rolled piste begins below it, so that the top keeps its shape


def look(a, x, z):
    return map_coordinates(a, [z, x], order=1, mode='nearest')


def find(snow, rock, points, speed, seed, width, n=3000):
    """points: in metres on these pictures. width: how far from them he may go. Gives back where the best one went, a place for each step"""
    rng = np.random.default_rng(seed)
    pts = np.array(points, float)
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    q = np.arange(0, along[-1], 2.)
    way = np.c_[np.interp(q, along, pts[:, 0]), np.interp(q, along, pts[:, 1])]
    x, z = pts[0][:, None] + rng.normal(0, 2, (2, n))
    p = np.stack([x, look(snow, x, z), z])
    head = np.full(n, np.arctan2(*(way[8] - way[0])[::-1]))
    v = np.stack([np.cos(head) * speed, 0 * head, np.sin(head) * speed])
    air, score, wander = np.zeros((3, n))
    at = np.zeros(n, int)
    live, done = np.ones(n, bool), np.zeros(n, bool)
    been, copied = [], []
    for i in range(int(110 / DT)):
        x, y, z = p
        e = .8
        nx, nz = -(look(snow, x + e, z) - look(snow, x - e, z)) / 2 / e, -(look(snow, x, z + e) - look(snow, x, z - e)) / 2 / e
        k = 1 / np.sqrt(1 + nx * nx + nz * nz)
        up = np.stack([nx * k, k, nz * k])
        fast = np.sqrt((v**2).sum(0))
        fly = air > 0
        if i % 4 == 0:  # how far along he is
            w = np.clip(at[:, None] + np.arange(-5, 30)[None], 0, len(way) - 1)
            off = np.hypot(way[w, 0] - x[:, None], way[w, 1] - z[:, None])
            at = w[np.arange(n), off.argmin(1)]
            live &= off.min(1) < width
            done = at >= len(way) - 6
        to = way[np.clip(at + 14, 0, len(way) - 1)]
        wander = wander * .985 + rng.normal(0, .11, n)
        turn = (np.arctan2(to[:, 1] - z, to[:, 0] - x) + np.clip(wander, -1.1, 1.1) - head + np.pi) % (2 * np.pi) - np.pi
        head += np.where(fly, 0, np.clip(turn, -DT, DT))
        f = np.stack([np.cos(head), 0 * head, np.sin(head)])
        f -= up * (f * up).sum(0)
        f /= np.sqrt((f**2).sum(0))
        run = np.maximum(1., (v * f).sum(0) + (-G * f[1] - .7 - .0042 * fast**2 - (fast > 22) * (fast - 22) * 2) * DT)
        v = np.where(fly, v, f * run)
        v[1] -= np.where(fly, G * FLOAT * DT, 0)
        p2 = p + v * DT * (live & ~done)
        h = look(snow, p2[0], p2[2])
        land = fly & (p2[1] <= h) & live
        if land.any():
            hit = np.maximum(0, -(v * up).sum(0))
            score += np.where(land & (hit < 8), np.clip(air - .45, 0, 1.8) * np.where(hit < 6, 1, .6) * (1 + (air > 1.1) * 1.2), 0)
            live &= ~(land & (hit > 9.5))
            v += np.where(land, up * hit, 0)
            air = np.where(land, 0, air)
        lip = ~fly & (p2[1] - G * FLOAT * DT * DT > h) & (fast > 5)
        if lip.any():  # only if the snow really falls away in front of him
            t = .25
            a = p + v * t
            lip &= a[1] - .5 * G * FLOAT * t * t - look(snow, a[0], a[2]) > .12
        air = np.where(lip, DT, np.where(air > 0, air + DT, 0))
        p2[1] = np.where(air > 0, np.maximum(p2[1], h), h)
        p = p2
        live &= ((look(rock, p[0], p[2]) < .3) | (air > 0)) & ~((fast < 2.5) & (i > 80))
        been.append(p[[0, 2]].copy())
        copied.append(None)
        if i % 50 == 49 and not done.all():
            good = score + at * 2 / 90 - 40 * ~live
            chance = np.exp((good - good.max()) / .9)
            pick = rng.choice(n, n, p=chance / chance.sum())
            p, v = p[:, pick], v[:, pick]
            head, air, score, wander, at, live, done = (a[pick] for a in (head, air, score, wander, at, live, done))
            copied[-1] = pick
        if done.mean() > .95:
            break
    if not done.any():
        sys.exit('nobody got to the end: move the points')
    j = int(np.argmax(np.where(done, score, -99)))
    print(f'  {len(been) * DT:.0f} s down, score {score[j]:.1f}')
    path = []
    for w, c in zip(been[::-1], copied[::-1]):
        if c is not None:
            j = c[j]
        path.append(w[:, j])
    return np.array(path[::-1])


if __name__ == '__main__':
    m = Mountain('brevent')
    b = m.build['run']
    zero = np.array([b['x'], b['z']])
    snow, rock = groom(m, *winter(laser(m), b['step']))
    rock = np.maximum(gaussian_filter(rock, 3), solid(m, snow))
    bowl = find(snow, rock, BOWL - zero, 11, 1, 75) + zero
    rolls = find(snow, rock, ROLLS - zero, 13, 2, 38) + zero
    ridge, flat = (smooth_way(p) for p in b['groomed'])
    line = np.r_[np.linspace(TOP, ridge[0], 25)[:-1], ridge[:-22], bowl[::6], flat[25:-55], rolls[::6]]
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    q = np.arange(0, d[-1])
    line = np.c_[[gaussian_filter1d(np.interp(q, d, line[:, k]), 5, mode='nearest') for k in (0, 1)]].T
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    q = np.arange(0, d[-1], 15.)
    line = np.c_[np.interp(q, d, line[:, 0]), np.interp(q, d, line[:, 1])]
    (HERE / 'line.json').write_text(json.dumps(line.round().astype(int).tolist()))
    print(f'  {len(line)} points, {d[-1]:.0f} m')
