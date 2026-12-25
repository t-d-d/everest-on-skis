"""What is changed by hand on Everest, on top of what tools/ground.py works out from the satellite. Each function is called at the step it is named after.
The finely measured shapes (summit ridge, walls, patches, the Hornbein Couloir) are laid over the ground by the game itself, and have scripts of their own beside this one."""
import json, pathlib
import numpy as np
from PIL import Image
from scipy.interpolate import splev, splprep
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d, map_coordinates
from skimage.graph import route_through_array
from ground import area
from mountain import HALF, N, RES, ss

HERE = pathlib.Path(__file__).parent
from_squares = lambda q: [(a * RES - HALF, b * RES - HALF) for a, b in q]


def glaciers(m, g):
    """the rock buttress that stands in the icefall"""
    g.buttress = area(from_squares([(487, 958), (500, 951), (520, 952), (529, 962), (524, 985), (515, 999), (500, 998), (486, 985)]), 1.5)
    g.broken *= 1 - g.buttress


def rock(m, g):
    """the buttress is bare, and stands 4 m out"""
    g.rock = np.maximum(g.rock, g.buttress * .8 * (g.loc < 1.12))
    g.z = g.z + g.buttress * 4


# ---- the lines. couloir: the way he skied in 2025. classic: the usual climbing route, from OpenStreetMap (climbers.json)
def steps(l, st):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))]
    q = np.arange(0, d[-1], st)
    return np.c_[np.interp(q, d, l[:, 0]), np.interp(q, d, l[:, 1])]


def lines(m, g):
    """couloir and classic, a path eased into the ground at Base Camp, and a skiable bench along the summit ridge"""
    E0, N0 = m.E - HALF, m.N + HALF
    EE, NN = g.X + m.E, m.N - g.Z
    z = g.z
    f = lambda a, E, N_: map_coordinates(a, [(N0 - np.asarray(N_)) / RES - .5, (np.asarray(E) - E0) / RES - .5], order=1)
    sq = lambda E, N_: (int((N0 - N_) / RES), int((E - E0) / RES))
    back = lambda i: np.c_[E0 + (i[:, 1] + .5) * RES, N0 - (i[:, 0] + .5) * RES]
    r0 = np.array(json.loads((HERE / 'climbers.json').read_text()))
    # from the South Col to the foot of the couloir: the easiest way
    gy, gx = np.gradient(G(z, 2), RES)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    cost = 1 + np.exp((slope - 40) / 6) + G(g.rock, 2) * 40
    i, _ = route_through_array(cost, sq(493110, 3094345), sq(491500, 3094040), fully_connected=True, geometric=True)
    c = G(back(np.array(i[::4] + [i[-1]])), (1.5, 0), mode='nearest')
    k1, k2, k3 = (np.argmin(np.hypot(*(r0 - p).T)) for p in ([493151, 3094400], c[-1], [487981, 3095381]))
    # through the icefall, read off the satellite picture
    fl = [(676, 1172), (662, 1150), (650, 1125), (636, 1100), (622, 1072), (609, 1044), (597, 1019), (581, 996), (562, 977), (545, 960), (525, 945), (500, 940), (480, 948), (464, 968), (440, 983), (410, 985), (375, 975), (341, 968)]
    tk, _ = splprep(np.array([(E0 + a * RES, N0 - b * RES) for a, b in fl], float).T, s=0)
    line = np.r_[r0[:k1], c, r0[k2 + 1:k3], np.array(splev(np.linspace(0, 1, 140), tk)).T]
    line = steps(G(steps(line, 20), (1.6, 0), mode='nearest'), 20)
    # keep the ridge section on the crest itself
    tn = np.gradient(line[:44], axis=0)
    tn /= np.hypot(*tn.T)[:, None]
    kk = np.arange(-32, 33, 4)
    pr = np.array([f(z, line[:44, 0] - tn[:, 1] * k, line[:44, 1] + tn[:, 0] * k) - abs(k) * .12 for k in kk])
    mv = G(kk[pr.argmax(0)].astype(float), 1.5) * ss(43, 36, np.arange(44))
    line[:44] += np.c_[-tn[:, 1] * mv, tn[:, 0] * mv]
    line = steps(np.r_[[(492645, 3095882)], line], 20)
    # below the icefall, the lowest way through the humps to Base Camp, and then ease what is left
    i0, zq = len(line) - 52, G(z, 1)
    low = 1 + np.clip(zq - G(z, 12) + 3, 0, 30) * .35 + np.clip(np.hypot(*np.gradient(zq, RES)) - .2, 0, 1) * 12
    i, _ = route_through_array(low, sq(*line[i0]), sq(*line[-1]), fully_connected=True, geometric=True)
    line = steps(np.r_[line[:i0], G(back(np.array(i)), (4, 0), mode='nearest')], 20)
    line = steps(G(line, (1, 0), mode='nearest'), 20)
    hh = f(z, line[:, 0], line[:, 1])
    want, tl = hh.copy(), hh[-60:] + .15 * np.arange(60)
    want[-60:] = (np.minimum.accumulate(tl) + np.maximum.accumulate(tl[::-1])[::-1]) / 2 - .15 * np.arange(60)  # half fill, half cut
    lw = steps(line[-70:], 5)
    dl, cut = np.full((N, N), 1e9), np.zeros((N, N))
    for (E, N_), h in zip(lw, np.interp(np.arange(0, len(lw)), np.linspace(0, len(lw) - 1, 70), (want - hh)[-70:])):
        a, b = sq(E, N_)
        q = np.s_[a - 12:a + 13, b - 12:b + 13]
        d = np.hypot(EE[q] - E, NN[q] - N_)
        near = d < dl[q]
        dl[q], cut[q] = np.where(near, d, dl[q]), np.where(near, h, cut[q])
    z = z + cut * ss(90, 15, dl) * (dl < 1e8)
    classic = G(steps(r0, 20), (1, 0), mode='nearest')
    # upper ridge: a bench a few metres wide along the crest
    top = line[:55]
    zz, sub = G(f(z, top[:, 0], top[:, 1]), 1.2), np.s_[1050:1300, 1180:1420]
    dd = np.hypot(EE[sub][..., None] - top[:, 0], NN[sub][..., None] - top[:, 1])
    ww = 1 / (dd**2 + 30)
    zi = (ww**2 * zz).sum(-1) / (ww**2).sum(-1)
    q = ss(34, 7, dd.min(-1)) * .85 * ss(54, 46, dd.argmin(-1))
    z[sub] = z[sub] * (1 - q) + zi * q
    g.z = z
    return {k: np.c_[l[:, 0] - m.E, m.N - l[:, 1]] for k, l in (('couloir', line), ('classic', classic))}


# ---- after the maps are written
def finish(m):
    """what film showed: bare rock on five faces, the skier's own way through the icefall, and the summit ridge's real footpath"""
    # film_rock.npz: at these squares of near_m.webp keep so much of the satellite's rock and add so much
    f = m.ground / 'near_m.webp'
    a, d = np.array(Image.open(f).convert('RGB')).astype('f8'), np.load(HERE / 'film_rock.npz')
    r = a[..., 0].ravel()
    r[d['cell']] = r[d['cell']] * d['keep'] + d['add']
    a[..., 0] = r.reshape(N, N)
    Image.fromarray(np.clip(a, 0, 255).round().astype('u1')).save(f, quality=86, method=6)
    J = {l['name']: l['pts'] for l in m.json('routes.json')}
    J['couloir'] = through_icefall(np.array(J['couloir']), np.array(J['classic']))
    path = json.loads((m.home / 'ground/ridge.json').read_text())['path']
    J['couloir'] = along_ridge([[1950, 800.6], [1950, 805.5], [1950, 811.5]] + J['couloir'], path, -2.6)  # both begin at the very top, and he skis just below the path
    J['classic'] = along_ridge([[1950, 799.6], [1950, 805.5], [1950, 811.5]] + J['classic'], path, 0)
    m.json('routes.json', [{'name': k, 'pts': v} for k, v in J.items()])


# where the skier was, measured from film
ICEFALL = [[-2914, 82], [-2974, 47], [-3019, 28], [-3075, -14], [-3112, -55], [-3129, -80], [-3160, -96], [-3187, -130], [-3260, -150], [-3340, -142], [-3420, -112], [-3498, -81], [-3567, -91], [-3591, -106], [-3615, -121], [-3642, -134], [-3668, -149], [-3692, -168], [-3710, -190], [-3721, -216], [-3738, -300]]
def through_icefall(A, B):
    """follows the climbers' line above and between, then leaves it for the buttress"""
    M = np.array(ICEFALL, 'f8')
    k = np.argmin(np.hypot(*(A - [-2860, 1074]).T))
    P = np.concatenate([A[:k - 3], B[431:494], M, A[474:]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    u = np.arange(0, s[-1], 5)
    Q = np.c_[np.interp(u, s, P[:, 0]), np.interp(u, s, P[:, 1])]
    i0, i1 = int(s[k - 6] / 5), int(s[k - 3 + 63 + len(M) + 3] / 5)
    w = np.clip(np.minimum(np.arange(len(Q)) - i0, i1 - np.arange(len(Q))) / 8, 0, 1)[:, None]
    Q = Q * (1 - w) + gaussian_filter1d(Q, 5, axis=0, mode='nearest') * w
    j0, j1 = (int(np.argmin(np.hypot(*(A - Q[i]).T))) for i in (i0, i1))
    return [[round(float(x), 1), round(float(z), 1)] for x, z in np.concatenate([A[:j0], steps(Q[i0:i1], 20), A[j1:]])]


def along_ridge(pts, path, off):
    """along the summit ridge both lines follow the footpath that was measured. off: metres to the side of it"""
    x, z = np.array(path).T
    sm, end, last, out = (lambda a, b, v: float(ss(a, b, v))), z[-1], 0, []
    for i, (a, b) in enumerate(pts):
        if not 1900 <= a <= 2080 or b > 1262:
            return out + [list(p) for p in pts[i:]]
        if b <= end:
            i = next((i for i in range(1, len(z) - 1) if z[i] >= b), len(z) - 1)  # the path doubles back in places, so take the first stretch that reaches this far
            to = x[i - 1] + (x[i] - x[i - 1]) * min(1, max(0, (b - z[i - 1]) / (z[i] - z[i - 1] or 1))) + off * (.62 + .38 * sm(800, 815, b) + sm(1075, 1095, b) * .9)
            last, a = to - a, to
        else:
            a += last * (1 - sm(end, 1260, b))
        out.append([a, b])
    return out
