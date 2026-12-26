"""Olympus Mons is on Mars, so none of the satellites used for the other mountains has seen it. `make` takes the place of tools/ground.py's first steps: heights and rock from NASA's CTX photographs (tools/olympus/fetch.py), and the far ground from the 200 m map made from ESA's HRSC and NASA's MOLA.
Heights are the real ones, in metres above the zero level of Mars, and some are below it."""
import types
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.ndimage import gaussian_filter as G
import ground
from mountain import FHALF, FN, FRES, HALF, N, RES, ss

FAR = '/vsicurl/https://planetarymaps.usgs.gov/mosaic/Mars/HRSC_MOLA_Blend/Mars_HRSC_MOLA_BlendDEM_Global_200mp_v2.tif'


def coarse(m):
    """the 200 m heights around here, kept in data/"""
    import rasterio
    from rasterio.warp import transform_bounds
    f = m.data / 'far.tif'
    if not f.exists():
        with rasterio.open(FAR) as d:
            w = d.window(*transform_bounds(m.crs, d.crs, *m.box(FHALF + 3000))).round_offsets().round_lengths()
            a = d.read(1, window=w)
            with rasterio.open(f, 'w', driver='GTiff', height=a.shape[0], width=a.shape[1], count=1, dtype=a.dtype, crs=d.crs, transform=d.window_transform(w), nodata=d.nodata) as o:
                o.write(a, 1)
    return f


def onto(m, f, half, n, res, how):
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import reproject
    with rasterio.open(f) as d:
        a = d.read(1).astype('f4')
        a[(a == d.nodata) | (a < -3e4) | (str(f).endswith('_im.tif') & (a <= 0))] = np.nan
        o = np.full((n, n), np.nan, 'f4')
        reproject(a, o, src_transform=d.transform, src_crs=d.crs, src_nodata=np.nan, dst_nodata=np.nan, dst_transform=from_origin(m.E - half, m.N + half, res, res), dst_crs=m.crs, resampling=how)
    return o


def soft(a, v, s):
    """a smoothed over the places in v, and carried on beyond them"""
    k = G(v.astype('f4'), s)
    return G(np.where(v, np.nan_to_num(a), 0).astype('f4'), s) / (k + 1e-4), k


def mosaic(parts, multiply):
    """many pictures as one. The first decides; each of the others is first brought to its level, bit by bit, and then fills what is still missing"""
    out = parts[0].copy()
    for a in parts[1:]:
        have, both = np.isfinite(out), np.isfinite(out) & np.isfinite(a)
        if have.mean() > .9995:
            break
        if both.sum() < 20000 or (~have & np.isfinite(a)).sum() < 500:
            continue
        d = a / np.maximum(out, 1e-6) if multiply else a - out
        mid = np.median(d[both])
        both &= np.abs(d - mid) < (.4 if multiply else 90)
        if both.sum() < 20000:
            continue
        off, k = soft(d - mid, both, 40)
        off = off * np.clip(k * 20, 0, 1) + mid
        a = a / off if multiply else a - off
        w = np.clip(G(have.astype('f4'), 6) * 2 - 1, 0, 1)  # joined over some 100 m, inside what is there already
        out = np.where(have & np.isfinite(a), out * w + np.nan_to_num(a) * (1 - w) if not multiply else np.nan_to_num(out) * w + np.nan_to_num(a) * (1 - w), np.where(have, out, a))
    return out


def make(m):
    """heights and rock from pairs of photographs taken from orbit"""
    from rasterio.warp import Resampling as R
    g = types.SimpleNamespace()
    g.X, g.Z = ground.grid()
    far = coarse(m)
    g.far = onto(m, far, FHALF, FN, FRES, R.cubic_spline)
    low = onto(m, far, HALF, N, RES, R.cubic_spline)
    first = m.build['first']
    files = sorted((m.data / 'ctx').glob('*_z.tif'), key=lambda f: (first not in f.name, -f.stat().st_size))[:7]  # the biggest few fill all there is to fill
    with ThreadPoolExecutor(4) as p:
        zs = list(p.map(lambda f: onto(m, f, HALF, N, RES, R.cubic_spline), files))
        im = list(p.map(lambda f: onto(m, f, HALF, N, RES, R.cubic), [f.with_name(f.name.replace('_z.', '_im.')) for f in files if f.with_name(f.name.replace('_z.', '_im.')).exists()]))
    print('  heights from the best pair: %.1f%%' % (100 * np.isfinite(zs[0]).mean()))
    z = mosaic(zs, False)
    print('  with the others: %.1f%%' % (100 * np.isfinite(z).mean()))
    z = ground.blend(low, z, 900)
    pic = mosaic(im, True)
    pic = np.where(np.isfinite(pic), pic, np.nanmedian(pic))
    # where the sun stood in the photograph: whatever explains its light and dark best
    gy, gx = np.gradient(G(z, 2), RES)
    s = np.sqrt(1 + gx**2 + gy**2)
    n = np.stack([-gx / s, gy / s, 1 / s], -1)[::4, ::4].reshape(-1, 3)
    g.L = np.linalg.lstsq(n, pic[::4, ::4].ravel(), rcond=None)[0]
    g.L /= np.linalg.norm(g.L)
    print('  the sun was', np.round(g.L, 2))
    lit = np.clip((-gx * g.L[0] + gy * g.L[1] + g.L[2]) / s, 0, 1)
    g.lum = pic / np.median(pic) * .5
    A = g.lum / (.25 + .9 * lit)
    # bare rock is finely ribbed, and dust lies smooth
    fine = np.sqrt(G((np.log(np.maximum(g.lum, .02)) - G(np.log(np.maximum(g.lum, .02)), 4)) ** 2, 5))
    steep = np.degrees(np.arctan(np.hypot(gx, gy)))
    g.fine, g.steep = fine, steep
    stand = z - G(z, 9)  # ribs stand above the gullies between them
    g.rock = np.clip(ss(.036, .085, fine) * ss(18, 29, steep) * (.62 + .38 * ss(-3, 4, stand)) + ss(41, 50, steep) * .6, 0, 1)
    print('  bare rock on %.0f%%' % (100 * g.rock.mean()))
    dusty = 1 - ss(.05, .3, G(g.rock, 2))
    g.z = z * (1 - dusty) + G(z, 3.2) * dusty  # what is left on smooth dust is mostly noise of the measurement
    g.loc = np.clip(1 + (A / G(A, 60) - 1) * .7, .7, 1.3)
    g.broken = g.smooth = np.zeros((N, N), 'f4')
    ground.roughness(m, g)
    return g


def far_map(m, g):
    """the ground further off: steep is rock"""
    gy, gx = np.gradient(g.far, FRES)
    st = np.degrees(np.arctan(np.hypot(gx, gy)))
    sky = np.clip(1 - np.clip((G(g.far, 3) - g.far) * .0025, -.05, .4), .3, 1)
    return np.dstack([ss(17, 30, st) * .75, sky, sky * 0])


def finish(m):
    """no ice on it"""
    from PIL import Image
    Image.fromarray(np.zeros((N // 2, N // 2, 3), 'uint8')).save(m.ground / 'near_i.webp', quality=70)
