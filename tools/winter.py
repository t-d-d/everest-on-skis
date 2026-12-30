"""Makes winter out of ground that was measured in summer, finely enough to ski on, and writes it as the game's patches of finer ground. For any mountain with laser heights: tools/<name>/run.py uses it."""
import json
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter as G, gaussian_filter1d, grey_closing, map_coordinates
from mountain import HALF, RES, lossless, read_heights, ss


def slope(z, c):
    dz, dx = np.gradient(z, c)
    return np.degrees(np.arctan(np.hypot(dx, dz)))


def winter(z, c, more=0.):
    """the snow surface, and where bare rock shows, 0 to 1. c: metres between the heights. more: how much bigger to make the lips, rolls and gullies than they are: not at all, unless somebody decides otherwise"""
    steep = slope(G(z, 2 / c), c)
    holds = 1 - ss(44, 56, steep)  # snow lies here
    lid = grey_closing(G(z, .8 / c), size=round(7 / c) | 1)  # a stiff sheet laid over the boulders
    lid = G(lid, 1.6 / c)
    fill = np.clip(G(z, 9 / c) - z, 0, 3.2) * .5  # and drifts in the hollows
    s = z + holds * np.clip(np.maximum(lid - z, fill), 0, 3.5) + .8 * holds
    s = G(s, 1.5 / c) * holds + s * (1 - holds)
    band = G(s, 2.2 / c) - G(s, 13 / c)
    band = 2.6 * np.tanh(band / 2.6)
    soft = 1 - ss(38, 50, slope(G(s, 5 / c), c))
    s = s + band * more * G(soft, 4 / c)
    rock = np.clip(ss(46, 56, slope(G(s, 1.2 / c), c)) + ss(1.2, 2.6, G(z, 1 / c) + .8 - s), 0, 1)
    return s, G(rock, .8 / c)


def smooth_way(points, step=1., by=9):
    """a rounded line through points, one place every step metres"""
    p = np.array(points, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    q = np.arange(0, d[-1], step)
    return np.c_[[gaussian_filter1d(np.interp(q, d, p[:, k]), by / step, mode='nearest') for k in (0, 1)]].T


def write_parts(m, b, s, rock, parts, on={}, beside=(), order=None):
    """The patches, and the list of them. b: where the box is: x, z and step. s: its snow. parts: name, corner x and z, how many squares wide and high, and metres a square if that is not b's. Where two have a place, the first counts. on: which ways down need a patch, by its name, if not all of them. beside: corners x, z and metres wide and high of others that go on from these, so that they do not fade out there. order: the names of all there are, first the ones that count, if these are only some of them"""
    # what the 8 m map has there, read as the game reads it: these pictures say how much to add to that
    near = read_heights(m.ground / 'near_h.webp', m.store)
    c = b['step']
    X, Z = np.meshgrid(b['x'] + np.arange(s.shape[1]) * c, b['z'] + np.arange(s.shape[0]) * c)
    under = map_coordinates(near, [(Z + HALF) / RES - .5, (X + HALF) / RES - .5], order=3, prefilter=False, mode='nearest')  # rounded off, as game/map.js does it
    has = np.zeros((s.shape[0] + 2, s.shape[1] + 2), bool)
    at = lambda x, z: (round((x - b['x']) / c), round((z - b['z']) / c))
    parts = [(*p, c)[:6] for p in parts]
    for _, x, z, w, h, e in parts:
        i, j = at(x, z)
        k = round(e / c)
        has[j + 1:j + h * k + 1, i + 1:i + w * k + 1] = True
    for x, z, w, h in beside:
        i, j = at(x, z)
        has[max(0, j + 1):max(0, j + 1 + round(h / c)), max(0, i + 1):max(0, i + 1 + round(w / c))] = True
    own = ss(1.5 / c, 34 / c, distance_transform_edt(has)[1:-1, 1:-1])  # fades out at the outer edge of them all together, not where they meet
    low = []
    for name, x, z, w, h, e in parts:
        i, j = at(x, z)
        k = round(e / c)
        q = np.s_[j:j + h * k:k, i:i + w * k:k]
        even = (lambda a: G(a, k / 2.5)) if k > 1 else (lambda a: a)
        add = np.clip(np.round((even((s - under) * own)[q] + 160) * 200), 0, 65535).astype(int)
        im = np.zeros((2 * h, w, 3), 'uint8')
        im[:h, :, 0], im[:h, :, 1], im[:h, :, 2] = add >> 8, add & 255, np.round(even(rock)[q] * 255 / 5) * 5
        im[h:, :, 0] = np.round(own[q] * 255)
        lossless(m.ground / f'{name}.webp', im)
        low.append({'f': f'{name}.webp', 'x': x, 'z': z, 'w': w, 'h': h, 'step': e, **({'on': on[name]} if name in on else {})})
    if order:
        mine = {q['f'] for q in low}
        low = sorted(low + [q for q in json.loads((m.ground / 'low.json').read_text()) if q['f'] not in mine], key=lambda q: order.index(q['f'][:-5]))
    m.json('low.json', low)
    print(f'  added to the 8 m map: {np.percentile((s - under)[own > .9], [0, 1, 50, 99, 100]).round(1)} m, rock on {100 * rock.mean():.0f}%')
