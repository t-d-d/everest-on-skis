# The line down the north side: Hornbein Couloir, then the Japanese Couloir, to Camp 1 on the central Rongbuk glacier. Writes it into assets/routes.json as 'north'.
# Nobody has given its coordinates, so this finds the easiest way through the points below: over snow, not too steep, and always down. The points are read off the satellite pictures and the 8 m heights
import json, numpy as np, heapq
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates
z = np.load('data/z.npy').astype(float); m = np.array(Image.open('assets/near_m.webp').convert('RGBA'))[..., 0] / 255.; C = 8192
IDX = lambda x, zz: (int((zz + C) / 8), int((x + C) / 8)); at = lambda x, zz: map_coordinates(z, [[(zz + C) / 8 - .5], [(x + C) / 8 - .5]], order=1)[0]
VIA = [('summit', 1949, 800), ('snowfield', 1800, 560), ('abseil', 1716, 478), ('foot', 1592, 352), ('gully', 1537, 324), ('narrows', 1496, 276), ('mouth', 1440, 206), ('camp2', 1330, -330), ('japanese', 1290, -960), ('schrund', 1130, -1560), ('camp1', -470, -1890)]
def way(a, b):
    (j0, i0), (j1, i1) = IDX(*a), IDX(*b); D = {(j0, i0): 0.}; P = {}; Q = [(0., j0, i0)]; r = 90; lo = (min(j0, j1) - r, min(i0, i1) - r); hi = (max(j0, j1) + r, max(i0, i1) + r)
    while Q:
        d, j, i = heapq.heappop(Q)
        if (j, i) == (j1, i1): break
        if d > D[(j, i)]: continue
        for dj, di in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1), (1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)]:
            v, u = j + dj, i + di
            if not (lo[0] < v < hi[0] and lo[1] < u < hi[1]): continue
            L = 8 * np.hypot(dj, di); dz = z[v, u] - z[j, i]; gx = (z[v, u + 1] - z[v, u - 1]) / 16; gz = (z[v + 1, u] - z[v - 1, u]) / 16; s = np.hypot(gx, gz)
            c = L * (1 + 14 * m[v, u] ** 1.5 + 6 * max(0, s - 1.05) + (9 * dz / L if dz > 0 else 0)); n = d + c
            if n < D.get((v, u), 1e18): D[(v, u)] = n; P[(v, u)] = (j, i); heapq.heappush(Q, (n, v, u))
    p = [(j1, i1)]
    while p[-1] != (j0, i0): p.append(P[p[-1]])
    return [((i + .5) * 8 - C, (j + .5) * 8 - C) for j, i in p[::-1]]
if __name__ == '__main__':
    pts = [];
    for a, b in zip(VIA, VIA[1:]): pts += way(a[1:], b[1:])[(1 if pts else 0):]
    p = np.array(pts); p[0] = VIA[0][1:]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = np.arange(0, d[-1], 4); x, y = np.interp(q, d, p[:, 0]), np.interp(q, d, p[:, 1]); f = lambda a: np.r_[a[0], gaussian_filter1d(a, 5, mode='nearest')[1:]]; x, y = f(x), f(y)
    d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]; q = np.arange(0, d[-1], 20); L = np.c_[np.interp(q, d, x), np.interp(q, d, y)]
    r = [k for k in json.load(open('assets/routes.json')) if k['name'] != 'north'] + [{'name': 'north', 'pts': np.round(L, 1).tolist()}]; json.dump(r, open('assets/routes.json', 'w'), separators=(',', ':'))
    h = np.array([at(*k) for k in L]); s = np.degrees(np.arctan(-np.diff(h) / 20)); rk = [m[IDX(*k)] for k in L]; print(len(L), 'points,', round(q[-1]), 'm long,', round(h[0]), 'to', round(h[-1]))
    for n, a, b in VIA: i = np.argmin(np.hypot(L[:, 0] - a, L[:, 1] - b)); print(f'{n:10s} {q[i]:6.0f} m  height {h[i]:.0f}  steepest from here on {s[i:i + 40].max() if i < len(s) else 0:.0f}  rock {np.mean(np.array(rk[i:i + 40]) > .4):.2f}')
