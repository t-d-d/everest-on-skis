"""Where bare ice shows in the satellite picture. Writes ground/near_i.webp: 0 no sign of ice, 255 sure. It is a hint, not a map: game/snow.js decides where ice goes, and leans on this.
How: ice soaks up near infrared, and snow throws it back nearly as strongly as it does red and green. Old coarse snow is in between, so each place is compared with the snow around it.
In shade the light is blue and the test fails, so shade and rock, and a strip round each, are left at 0."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, minimum_filter
from ground import picture, sun
from mountain import RES

DROP = (.035, .085)  # how far the near infrared must fall below the snow around it: from no sign, to sure


def make(m):
    z = m.heights().astype('f4')
    n = len(z)
    g = picture(m, ['red', 'green', 'blue', 'nir', 'swir16'])
    az, el = np.radians(sun(m))
    L = (np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el))
    gy, gx = np.gradient(G(z, 1.5), RES)
    lit = (-gx * L[0] + gy * L[1] + L[2]) / np.sqrt(1 + gx**2 + gy**2)
    vis = (g['red'] + g['green']) / 2
    r = g['nir'] / (vis + 1)
    snow = (g['green'] - g['swir16']) / (g['green'] + g['swir16'] + 1)
    ok = minimum_filter((snow > .78) & (lit > .35) & (vis > 5200 * np.clip(lit, .35, 1)), 3)
    f = ok.astype('f4')
    around = G(np.where(ok, r, 0), 40) / (G(f, 40) + 1e-3)
    usual = np.maximum(around, np.median(r[ok]) - .02)  # where ice is all around, compare with ordinary snow instead
    i = G(np.where(ok, np.clip((usual - r - DROP[0]) / (DROP[1] - DROP[0]), 0, 1), 0), .7)
    print('  ice on %.1f%% of what could be judged, which is %.0f%% of the map' % (100 * (i[ok] > .5).mean(), 100 * ok.mean()))
    a = i.reshape(n // 2, 2, n // 2, 2).mean((1, 3))
    Image.fromarray(np.uint8(a * 255)).convert('RGB').save(m.ground / 'near_i.webp', quality=70, method=6)
