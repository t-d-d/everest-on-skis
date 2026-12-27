"""Yr Wyddfa, by hand. It is hardly ever white from top to bottom, so no satellite picture will do for the snow: `make` takes the place of those steps. The heights are the real ones, and rock shows where it is too steep for snow to lie.
The ground he skis on is in run.py; this is the 8 m map round it, and the land and the sea beyond."""
import json, pathlib, types
import numpy as np
from scipy.ndimage import gaussian_filter as G, maximum_filter
import ground
from mountain import FN, FRES, N, RES, ss

SEA = 1.5  # metres: lower than this, far off, is water


def steepness(z, res):
    gy, gx = np.gradient(z, res)
    return np.degrees(np.arctan(np.hypot(gx, gy)))


def make(m):
    """heights by laser, and rock where it is too steep for snow"""
    g = types.SimpleNamespace()
    g.X, g.Z = ground.grid()
    ground.heights(m, g)
    # the bed of a lake that is open water (water.py) lies below it
    from PIL import Image, ImageDraw
    f = pathlib.Path(__file__).parent / 'water.json'
    for l in json.loads(f.read_text())['lakes'] if f.exists() else []:
        im = Image.new('L', (N, N))
        ImageDraw.Draw(im).polygon([((x - g.X[0, 0]) / RES, (z - g.Z[0, 0]) / RES) for x, z in np.array(l['at']).reshape(-1, 2)], fill=1)
        g.z = np.where(G(np.array(im, 'f4'), .7) > .6, np.minimum(g.z, l['y'] - 2.5), g.z)
    st = steepness(G(g.z, .6), RES)
    stand = g.z - G(g.z, 4)  # ribs and crests are blown bare before the gullies between them
    g.rock = np.clip(ss(37, 52, st + np.clip(stand, -4, 5)), 0, 1)
    print('  bare rock on %.0f%%' % (100 * g.rock.mean()))
    g.loc = np.ones((N, N), 'f4')
    g.lum, g.broken, g.smooth = g.loc, g.loc * 0, g.loc * 0
    g.L = np.array([-.5, -.5, .7])  # only for the picture in data/
    return g


def lines(m, g):
    """the paths people walk: paths.py"""
    return {k: np.array(p, float) for k, p in json.loads((pathlib.Path(__file__).parent / 'paths.json').read_text()).items()}


def far_map(m, g):
    """the land further off, white as well, and the sea, which is kept as rock and painted as water by its height"""
    st = steepness(g.far, FRES)
    sea = G((maximum_filter(g.far, 3) < SEA).astype('f4'), .7)
    sky = np.clip(1 - np.clip((G(g.far, 3) - g.far) * .0025, -.05, .4) - np.clip((G(g.far, 12) - g.far) * .0008, 0, .3), .3, 1)
    return np.dstack([np.maximum(ss(27, 42, st) * .8, sea), np.maximum(sky, sea), sky * 0])


def finish(m):
    """no old ice on it"""
    from PIL import Image
    Image.fromarray(np.zeros((N // 2, N // 2, 3), 'uint8')).save(m.ground / 'near_i.webp', quality=70)
