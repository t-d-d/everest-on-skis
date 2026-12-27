"""The steep slope below High Camp and the top, as finely as satellites have measured them: every 2 m.
    python tools/vinson/run.py        after fetch.py fine and tools/build.py vinson
These heights come from pairs of pictures, matched to each other. Edges, crests and rock are right to a step or two, but on plain snow there is little to match, and it comes out covered in small worms that are not there. So plain snow is smoothed, and what stands out from it is kept."""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, maximum_filter

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from mountain import HALF, RES, Mountain, read_heights, ss
from winter import slope, write_parts

PARTS = [('slope', -1500, -3640, 1060, 600), ('summit', 2350, 40, 430, 340)]  # name, corner, squares wide and high


def measured(m):
    """the heights of the box called run, brought level with the big map"""
    import rasterio
    b = m.build['run']
    with rasterio.open(m.data / 'fine.tif') as d:
        z = d.read(1).astype('f4')
    # the middle of its first square is 39 m outside the corner of the box; ours stand on the corner itself
    j, i = np.mgrid[:b['h'] // 2, :b['w'] // 2].astype('f4')
    z = map_coordinates(z, [j + 19.5, i + 19.5], order=1)
    at = [(b['z'] + j * 2 + HALF) / RES - .5, (b['x'] + i * 2 + HALF) / RES - .5]
    near = map_coordinates(read_heights(m.ground / 'near_h.webp', m.store), at, order=1)
    up = np.median(near - z)
    print(f'  raised by {up:.1f} m to meet the big map')
    mask = np.asarray(Image.open(m.ground / 'near_m.webp').convert('RGB'))[..., 0] / 255.
    z = z + up
    z = z + G(near - z, 20)  # and where the big map was bent to meet a surveyed height, such as the top, bend with it
    return z, np.clip(map_coordinates(mask, at, order=1), 0, 1)


def run(m):
    z, seen = measured(m)
    even = G(z, 3.5)
    out = np.abs(G(z, .8) - even)  # how far it stands out from the snow around it
    keep = np.clip(ss(.35, .9, maximum_filter(G(out, 1.), 3)) + ss(.25, .5, seen), 0, 1)
    keep = G(keep, 1.5)
    s = even + (G(z, .6) - even) * keep
    rock = np.clip(seen * (.55 + .9 * ss(32, 50, slope(G(s, 1.), 2))), 0, 1)  # the picture says where, the steepness how sharply it ends
    print(f'  kept as measured on {100 * keep.mean():.0f}%')
    write_parts(m, m.build['run'], s, rock, PARTS)


if __name__ == '__main__':
    run(Mountain('vinson'))
