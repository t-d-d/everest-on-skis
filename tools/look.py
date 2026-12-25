"""A map to read places off: the satellite picture with contours, x and z, heights, and the lines there are already.
    python tools/look.py k2 -1500 -300 2500 5000          from x, z to x, z (west, north, east, south): data/k2/map.png
    python tools/look.py k2 -1500 -300 2500 5000 2        the same at 2 m to a dot (4 if left out)
Orange contours are 100 m apart and red ones 500 m. The blue squares are 500 m. x is metres east and z metres south of the middle of the map."""
import sys
import numpy as np
from PIL import Image, ImageDraw
from mountain import Mountain, at


def draw(m, x0, z0, x1, z1, g=4.):
    w, h = int((x1 - x0) / g), int((z1 - z0) / g)
    X, Z = np.meshgrid(x0 + np.arange(w) * g, z0 + np.arange(h) * g)
    s = np.load(m.data / 'near_s2.npz')
    im = np.dstack([at((s[b] if b in s else np.where(s['a_' + b] > 0, s['a_' + b], s['s_' + b])).astype('f4'), X, Z) for b in ('red', 'green', 'blue')])
    im = np.clip(im / 11000, 0, 1) ** .75 * 235
    high = at(m.heights(), X, Z)
    for step, colour in ((100, (230, 120, 0)), (500, (200, 0, 0))):
        k = np.floor(high / step)
        edge = (k != np.roll(k, 1, 0)) | (k != np.roll(k, 1, 1))
        im[edge] = im[edge] * .35 + np.array(colour) * .65
    im = Image.fromarray(np.uint8(np.clip(im, 0, 255)))
    d = ImageDraw.Draw(im)
    for a in np.arange(np.ceil(x0 / 500) * 500, x1, 500):
        d.line([((a - x0) / g, 0), ((a - x0) / g, h)], fill=(0, 90, 255))
        d.text(((a - x0) / g + 2, 2), f'x {a:.0f}', fill=(0, 0, 255))
    for a in np.arange(np.ceil(z0 / 500) * 500, z1, 500):
        d.line([(0, (a - z0) / g), (w, (a - z0) / g)], fill=(0, 90, 255))
        d.text((2, (a - z0) / g + 2), f'z {a:.0f}', fill=(0, 0, 255))
    if (m.ground / 'routes.json').exists():
        for r in m.json('routes.json'):
            d.line([((x - x0) / g, (z - z0) / g) for x, z in r['pts']], fill=(255, 0, 200), width=2)
    for a in range(30, h, 60):
        for b in range(40, w, 80):
            d.text((b, a), str(int(high[a, b])), fill=(0, 0, 0))
    f = m.data / 'map.png'
    im.save(f)
    return f


if __name__ == '__main__':
    print(draw(Mountain(sys.argv[1]), *map(float, sys.argv[2:])))
