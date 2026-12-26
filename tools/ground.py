"""The generated mountain: works out heights, bare rock, open sky, trees and glaciers for the whole map from satellite data alone. Nothing in here is about one mountain.
What is known better goes on top: a few numbers in build.json, and tools/<name>/tweaks.py.
Run it through tools/build.py. The parts, in order: heights, light, rock, glaciers, roughness, (the lines,) save."""
import types
import numpy as np
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter as G, label, map_coordinates, median_filter
from mountain import HALF, FHALF, N, FN, RES, FRES, save, ss, write_heights


def grid():
    """x and z of the middle of every square of the near map"""
    row, col = np.mgrid[0:N, 0:N]
    return (col + .5) * RES - HALF, (row + .5) * RES - HALF


def join(files, box):
    """neighbouring files as one, and where it lies. The box (west, south, east, north) is widened to whole squares of the files' own grid: anything else moves the whole map by up to a square"""
    from rasterio.merge import merge
    t, (w, s, e, n) = files[0].transform, box
    (c0, r0), (c1, r1) = ~t * (w, n), ~t * (e, s)
    (w, n), (e, s) = t * (np.floor(c0 + 1e-6), np.floor(r0 + 1e-6)), t * (np.ceil(c1 - 1e-6), np.ceil(r1 - 1e-6))
    a, t = merge(files, bounds=(w, s, e, n), nodata=files[0].nodata)
    return a[0], t


def heights(m, g):
    """Copernicus heights on our two grids, then finer heights where there are any, then the peaks put at their surveyed heights"""
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject
    from fetch import tiles
    src = [rasterio.open(f) for f in (m.data / (t + '.tif') for t in tiles(m)) if f.exists()]  # there is none where all of it is sea
    a, t = join(src, m.build.get('box') or m.bounds())
    for lat in range(int(np.ceil(t.f + a.shape[0] * t.e)), int(np.floor(t.f)) + 1):  # two rows go wrong where one tile meets the next
        r0 = int(round((t.f - lat) / -t.e))
        if 2 < r0 < len(a) - 2:
            for k, r in enumerate(range(r0 - 1, r0 + 1)):
                a[r] = a[r0 - 2] + (a[r0 + 1] - a[r0 - 2]) * (k + 1) / 3

    def onto(half, n, res, how):
        o = np.zeros((n, n), 'f4')
        reproject(a, o, src_transform=t, src_crs=src[0].crs, dst_transform=from_origin(m.E - half, m.N + half, res, res), dst_crs=m.crs, resampling=how)
        return o
    z, g.far = onto(HALF, N, RES, Resampling.cubic), onto(FHALF, FN, FRES, Resampling.average)
    fine = m.build.get('finer')
    if fine:
        o = finer(m, fine['files'])
        z = blend(z, o + (fine['add'] if 'add' in fine else apart(z, o)), fine.get('low', 500))
    g.base = z.copy()
    for k, (x, zz, h) in enumerate(m.build['peaks']):  # the first is the top of the mountain
        d = np.hypot(g.X - x, g.Z - zz)
        top = z[d < 45].max()
        need = h - top if h - top < 60 else 0
        i = np.argmax(np.where(d < 120, z, 0))
        print(f'  peak {h}: was {top:.0f}' + (f'. LOOK: the ground is highest at x {g.X.flat[i]:.0f}, z {g.Z.flat[i]:.0f}, so give that as the place of the peak' if k == 0 and z.flat[i] > top + 5 else ''))
        z = z + np.clip(need, -60, 90) * np.exp(-d * d / (2 * (45 + abs(need)) ** 2))
    g.z = z
    m.tweak('heights', g)


def finer(m, files):
    """the finer heights on the near map, nothing where there are none. Files on the same grid are joined before they are turned onto ours, so there is no seam; of others, the first that has a place decides it"""
    import rasterio
    from rasterio.transform import from_origin
    from rasterio.warp import Resampling, reproject, transform_bounds
    alike = {}
    for f in files:
        d = rasterio.open(m.data / f)
        alike.setdefault((d.crs.to_wkt(), d.res), []).append(d)
    o = np.full((N, N), np.nan, 'f4')
    for ds in alike.values():
        a, t = join(ds, transform_bounds(m.crs, ds[0].crs, *m.box(HALF + 200)))
        one = np.full((N, N), np.nan, 'f4')
        reproject(a, one, src_transform=t, src_crs=ds[0].crs, src_nodata=ds[0].nodata, dst_nodata=np.nan, dst_transform=from_origin(m.E - HALF, m.N + HALF, RES, RES), dst_crs=m.crs, resampling=Resampling.bilinear)
        o = np.where(np.isfinite(o), o, one)
    print('  finer heights cover %.0f%%' % (100 * np.isfinite(o).mean()))
    return o


def apart(z, o):
    """how much to add to the finer heights so that they start from the same sea level as the coarse ones. The two are measured from different ones, some tens of metres apart. Taken on gentle ground, where neither is far wrong"""
    dy, dx = np.gradient(G(z, 2), RES)
    ok = np.isfinite(o) & (np.hypot(dx, dy) < .3)
    add = float(np.median((z - o)[ok]))
    print(f'  finer heights raised by {add:.1f} m to meet the others')
    return add


def blend(z, o, low):
    """finer heights o where they can be trusted, and in their gaps the shape of the coarse ones, raised or lowered to meet them all round the edge. Anything more than low metres under the coarse heights is thrown out"""
    dif = o - z
    whole = np.where(np.isfinite(o), o, z + across(dif, np.isfinite(o)))
    spike = np.abs(whole - median_filter(whole, 9)) > 35
    v = binary_erosion(np.isfinite(o) & (dif > -low) & ~spike, iterations=1, border_value=1)
    n, _ = label(v)
    v &= np.bincount(n.ravel())[n] > 60  # crumbs in the middle of a gap are mostly wrong
    print('  finer heights used on %.0f%%' % (100 * v.mean()))
    out = np.where(v, np.nan_to_num(o), z + across(dif, v))
    edge = np.clip(G((v ^ binary_erosion(v, iterations=2, border_value=1)).astype('f4'), 1.5) * 2, 0, 1)
    return out * (1 - edge) + G(out, 1.5) * edge


def across(a, v):
    """a stretched over the gaps in v like a skin: the same as a at the edges, and smooth between"""
    def rough(a, w):  # from a grid half as fine, and that from one half as fine again
        if min(a.shape) <= 2:
            return np.full_like(a, a.sum() / max(w.sum(), 1e-6))
        four = lambda q: q.reshape(q.shape[0] // 2, 2, q.shape[1] // 2, 2).sum((1, 3))
        aa, ww = four(a), four(w)
        k = np.minimum(1, ww) / np.maximum(ww, 1e-6)
        b = np.kron(rough(aa * k, ww * k), np.ones((2, 2), 'f4'))
        return a + G(b, 1) * (1 - np.minimum(w, 1))
    s = np.where(v, np.nan_to_num(a), 0).astype('f4')
    s = np.where(v, s, rough(s, v.astype('f4')))
    q = np.argwhere(~v)
    if not len(q):
        return s
    r, c = q.T
    n = [(np.clip(r + y, 0, len(s) - 1), np.clip(c + x, 0, s.shape[1] - 1)) for y, x in ((0, 1), (0, -1), (1, 0), (-1, 0))]
    for _ in range(300):
        s[r, c] = sum(s[p] for p in n) / 4
    return s


def picture(m, bands):
    """the near picture. It may be two passes side by side (a_ and s_), which are joined softly"""
    s = np.load(m.data / 'near_s2.npz')
    if 'red' in s:
        return {b: s[b].astype('f4') for b in bands}
    w = np.clip(G((s['a_red'] == 0).astype('f4'), 6) * 2, 0, 1)
    return {b: s['a_' + b] * (1 - w) + s['s_' + b] * w for b in bands}


def sun(m, name='near'):
    """where the sun stood in the picture: compass direction and height in degrees"""
    import json
    return m.build['picture'].get('sun') or json.loads((m.data / f'{name}_sun.json').read_text())


def light(m, g):
    """takes the sun and shade out of the picture. A: how bright the ground itself is, snowy: 1 for snow, loc: brighter or darker than what is around it"""
    b = g.bands = picture(m, ['red', 'green', 'blue', 'swir16'])
    g.lum = (b['red'] + b['green'] + b['blue']) / 3 / 10000
    az, el = np.radians(sun(m))
    g.L = np.array([np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)])
    gy, gx = np.gradient(G(g.base, 1.5), RES)
    lit = np.clip((-gx * g.L[0] + gy * g.L[1] + g.L[2]) / np.sqrt(1 + gx**2 + gy**2), 0, 1)
    g.A = g.lum / (0.22 + 0.95 * lit)
    g.snowy = np.clip((b['green'] - b['swir16']) / (b['green'] + b['swir16'] + 1), -1, 1)
    g.loc = g.lum / (G(g.lum, 14) + .05)
    g.steep = np.degrees(np.arctan(np.hypot(gx, gy)))


def rock(m, g):
    A, snowy, loc, steep = g.A, g.snowy, g.loc, g.steep
    r = np.maximum(ss(.80, .45, snowy), ss(.62, .34, A) * ss(1.02, .72, loc) * ss(22, 36, steep))
    r = np.maximum(r, ss(.72, .3, A) * ss(.9, .7, snowy))
    g.rock = np.maximum(r, ss(50, 61, steep) * ss(1.25, .95, loc) * .95)  # too steep to hold snow
    print('  bare rock on %.0f%%' % (100 * g.rock.mean()))


def area(corners, soft):
    """1 inside a shape given by its corners [x, z], with a soft edge"""
    from skimage.draw import polygon
    k = np.zeros((N, N), 'f4')
    p = np.array(corners, float)
    rr, cc = polygon((p[:, 1] + HALF) / RES, (p[:, 0] + HALF) / RES, k.shape)
    k[rr, cc] = 1
    return G(k, soft)


def find_glaciers(m, g):
    """Where nobody has drawn them. Smooth glacier: wide, gentle, and joined up. Broken: the steeper steps in between, where the ice is torn into blocks"""
    big = G(g.base, 6)
    gy, gx = np.gradient(big, RES)
    slope = np.degrees(np.arctan(np.hypot(gx, gy)))
    ice = (G(ss(.35, .6, g.snowy), 3) > .5) | (slope < 7)  # low down it is covered in stones, but still gentle

    def wide(a, least):
        lab, n = label(a)
        size = np.bincount(lab.ravel())
        size[0] = 0
        return (size * RES * RES > least)[lab]
    smooth = wide(ice & (slope < 13) & (G((slope < 13).astype('f4'), 8) > .6), 6e5)
    # a step: 13 to 30 degrees, with glacier within 300 m both above and below it, and rough
    far, (i, j) = distance_transform_edt(~smooth, return_indices=True)
    near = far * RES < 300
    above = G(np.where(smooth, big, 0), 30) / (G(smooth.astype('f4'), 30) + 1e-3)
    rough = G(np.abs(g.lum / (G(g.lum, 3) + .02) - 1), 5)
    broken = wide(ice & near & (slope > 11) & (slope < 30) & (rough > np.percentile(rough[smooth], 70)) & (np.abs(above - big) < 120), 1.2e5)
    print('  glacier found: smooth on %.1f%%, broken on %.1f%%' % (100 * smooth.mean(), 100 * broken.mean()))
    return G(broken.astype('f4'), 6), G((smooth & ~broken).astype('f4'), 8)


def glaciers(m, g):
    z = m.build.get('glaciers')
    if z:
        g.broken, g.smooth = (sum(area(p, 8) for p in z[k]) if z[k] else np.zeros((N, N), 'f4') for k in ('broken', 'smooth'))
    else:
        g.broken, g.smooth = find_glaciers(m, g)
    m.tweak('glaciers', g)
    g.rock *= 1 - np.clip(g.broken * 1.2 + g.smooth * .9, 0, 1)
    m.tweak('rock', g)
    hp = np.clip(g.lum / (G(g.lum, 5) + .02) - 1, -.25, .25)  # the light and dark of blocks and cracks, read as height
    hp = G(hp, .6)
    g.z = g.z + G(hp, .5) * (g.broken * 12 + g.smooth * 5)


def roughness(m, g):
    """ribs and gullies on bare rock, which the satellite is too coarse to see"""
    rng, r = np.random.default_rng(3), np.zeros((N, N))
    for k in range(4):
        q = 64 * 2**k
        a = rng.standard_normal((q + 3, q + 3))
        c = np.linspace(1, q + 1, N, endpoint=False)
        r += map_coordinates(a, np.meshgrid(c, c, indexing='ij'), order=3) / 2 ** (k * .9)
    g.z = g.z + G(g.rock, 1) * ((1 - np.abs(r) * 1.2) * 2.5 - .6)


def near_line(lines):
    """metres from the nearest of the lines"""
    k = np.ones((N, N), bool)
    for p in lines:
        k[((p[:, 1] + HALF) / RES).astype(int), ((p[:, 0] + HALF) / RES).astype(int)] = 0
    return distance_transform_edt(k) * RES if len(lines) else np.full((N, N), 1e4)


def open_sky(z, scales, most):
    """1 in the open, less in hollows"""
    a = np.ones(z.shape)
    for s, k in scales:
        a -= np.clip((G(z, s) - z) * k, -.05, most)
    return np.clip(a, .3, 1)


def far_map(m, g):
    s, f = np.load(m.data / 'far_s2.npz'), g.far
    r, gr, b, nir, sw = (s[k].astype(float) for k in ('red', 'green', 'blue', 'nir', 'swir16'))
    snowy = (gr - sw) / (gr + sw + 1)
    bare = np.clip(np.maximum(ss(.55, .05, snowy), 0), 0, 1)
    low, high = m.build['trees']
    trees = np.clip((nir - r) / (nir + r + 1), 0, 1) * bare * ss(high, low, f)
    sky = np.clip(1 - np.clip((G(f, 3) - f) * .0025, -.05, .4) - np.clip((G(f, 12) - f) * .0008, 0, .3), .3, 1)
    return np.dstack([bare, sky, trees])


def write(m, g, lines):
    d = near_line(lines)
    g.rock *= ss(12, 46, d) * .9 + .1  # the way down is over snow, though the picture may blur rock onto it
    sky = open_sky(g.z, ((4, .018), (12, .007), (40, .0028)), .32)
    out = m.ground
    write_heights(out / 'near_h.webp', g.z, m.store)
    write_heights(out / 'far_h.webp', g.far, m.store)
    np.save(m.data / 'z.npy', g.z)
    save(out / 'near_m.webp', np.dstack([g.rock, sky, np.clip(.5 + (g.loc - 1) * .9, 0, 1)]), quality=82, method=6)
    save(out / 'near_c.png', np.dstack([g.broken, g.smooth, np.clip(d / 250, 0, 1)])[::4, ::4], optimize=True)
    own = m.tweak('far_map', g)
    save(out / 'far_m.webp', far_map(m, g) if own is None else own, quality=84, method=6)
    preview(m, g, sky, lines)


def preview(m, g, sky, lines):
    """data/<name>/preview.png: the near map from above, with the lines"""
    from PIL import Image, ImageDraw
    k = np.dstack([g.rock] * 3)
    im = k * [.25, .22, .2] + (1 - k) * [.95, .97, 1]
    im = im * (1 - .25 * g.broken[..., None] * [1, .4, 0]) * (1 - .15 * g.smooth[..., None] * [1, .4, 0])
    gy, gx = np.gradient(g.z, RES)
    lit = np.clip((-gx * g.L[0] + gy * g.L[1] + g.L[2]) / np.sqrt(1 + gx**2 + gy**2), 0, 1) * .9 + .2
    im = Image.fromarray(np.uint8(np.clip(im * lit[..., None] * sky[..., None], 0, 1) * 255))
    for p, c in zip(lines, [(255, 0, 60), (255, 120, 0), (0, 90, 255)] * 9):
        ImageDraw.Draw(im).line([((x + HALF) / RES, (z + HALF) / RES) for x, z in p], fill=c, width=2)
    im.save(m.data / 'preview.png')


def make(m):
    own = m.tweak('make')
    if own:  # a mountain the usual satellites have not seen
        return own
    g = types.SimpleNamespace()
    g.X, g.Z = grid()
    for step in (heights, light, rock, glaciers, roughness):
        print(step.__name__)
        step(m, g)
    return g
