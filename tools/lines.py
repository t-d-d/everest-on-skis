"""Finds the lines down a mountain: the easiest way over snow through the points it must pass, not too steep, and always down.
In build.json, lines: [{ "name": "north", "via": [["summit", x, z], ["foot", x, z], ...] }]. The points are read off a map, a picture, or a description, and only have to be roughly right."""
import heapq
import numpy as np
from scipy.ndimage import gaussian_filter1d
from mountain import HALF, RES, at, square

STEPS = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1), (1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]


def way(z, rock, a, b, room=90):
    """squares from place a to place b. room: how many squares it may stray outside the box between them"""
    (j0, i0), (j1, i1) = square(*a), square(*b)
    lo, hi = (min(j0, j1) - room, min(i0, i1) - room), (max(j0, j1) + room, max(i0, i1) + room)
    best, came, q = {(j0, i0): 0.}, {}, [(0., j0, i0)]
    while q:
        d, j, i = heapq.heappop(q)
        if (j, i) == (j1, i1):
            break
        if d > best[(j, i)]:
            continue
        for dj, di in STEPS:
            v, u = j + dj, i + di
            if not (lo[0] < v < hi[0] and lo[1] < u < hi[1]):
                continue
            long = RES * np.hypot(dj, di)
            up = z[v, u] - z[j, i]
            slope = np.hypot((z[v, u + 1] - z[v, u - 1]) / 16, (z[v + 1, u] - z[v - 1, u]) / 16)
            n = d + long * (1 + 14 * rock[v, u] ** 1.5 + 6 * max(0, slope - 1.05) + (9 * up / long if up > 0 else 0))
            if n < best.get((v, u), 1e18):
                best[(v, u)], came[(v, u)] = n, (j, i)
                heapq.heappush(q, (n, v, u))
    p = [(j1, i1)]
    while p[-1] != (j0, i0):
        p.append(came[p[-1]])
    return [((i + .5) * RES - HALF, (j + .5) * RES - HALF) for j, i in p[::-1]]


def length(p):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


def find(z, rock, via):
    """a smooth line with a point every 20 m"""
    pts = []
    for a, b in zip(via, via[1:]):
        pts += way(z, rock, a[1:], b[1:])[(1 if pts else 0):]
    p = np.array(pts)
    p[0] = via[0][1:]
    d = length(p)
    q = np.arange(0, d[-1], 4)
    x, y = (np.interp(q, d, p[:, k]) for k in (0, 1))
    x, y = (np.r_[a[0], gaussian_filter1d(a, 5, mode='nearest')[1:]] for a in (x, y))
    d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    q = np.arange(0, d[-1], 20)
    return np.c_[np.interp(q, d, x), np.interp(q, d, y)]


def report(z, rock, line, via):
    d, h = length(line), at(z, *line.T)
    s = np.degrees(np.arctan(-np.diff(h) / 20))
    r = np.array([rock[square(*p)] for p in line])
    print(f'  {len(line)} points, {d[-1]:.0f} m long, {h[0]:.0f} to {h[-1]:.0f} m')
    for n, x, zz in via:
        i = int(np.argmin(np.hypot(line[:, 0] - x, line[:, 1] - zz)))
        print(f'  {n:12s} at {d[i]:6.0f} m   height {h[i]:.0f}   steepest in the next 800 m {s[i:i + 40].max() if i < len(s) else 0:.0f}   on rock {100 * np.mean(r[i:i + 40] > .4):.0f}%')
    for i in np.flatnonzero(s < 1.5):
        if i and s[i - 1] < 1.5:
            continue  # said already
        n = next((k for k, v in enumerate(s[i:]) if v >= 1.5), len(s) - i) * 20
        if h[i] - h[-1] > 60:
            print(f'  LOOK: level or uphill for {n} m from {d[i]:.0f} m, near x {line[i, 0]:.0f}, z {line[i, 1]:.0f}. He may stop there: put a point lower down in via')
