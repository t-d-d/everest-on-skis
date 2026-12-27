"""Trees from laser heights, for any mountain that has them (tools/brevent/trees.py, tools/wyddfa/trees.py): find them, and write them down for game/trees.js.
trees.bin: for each square of `cell` metres how many trees it has (2 bytes each), then 4 bytes a tree: x and z in 256ths of the square, height in fifths of a metre, and half its width in tenths of a metre with its kind in the top 2 bits"""
import numpy as np
from scipy.ndimage import gaussian_filter as G, maximum_filter
from scipy.spatial import cKDTree

SPRUCE, LARCH, BROAD = 0, 1, 2
CELL = 128  # metres


def tops(tall, least):
    """each top among the crowns, as row, column and height. tall: how high things stand over the bare ground, one square a metre"""
    s = G(tall, .8)
    j, i = np.nonzero((s == maximum_filter(s, 5)) & (s > least))
    return j, i, maximum_filter(tall, 3)[j, i]


def widths(x, z, h, k, broad=(.16, .32), other=(.10, .19)):
    """half of how wide each is: by how close the next ones stand, and no thinner or fatter than such a tree is"""
    n = cKDTree(np.c_[x, z]).query(np.c_[x, z], k=4)[0][:, 1:].mean(1)
    return np.clip(.62 * n, *np.where(k == BROAD, *(np.array(q)[:, None] for q in (broad, other))) * h)


def write(m, box, x, z, h, k, wide, **more):
    x0, z0, x1, z1 = box
    nx, nz = -(-(x1 - x0) // CELL), -(-(z1 - z0) // CELL)
    cx, cz = ((x - x0) // CELL).astype(int), ((z - z0) // CELL).astype(int)
    c = cz * nx + cx
    o = np.lexsort((-h, c))
    q = lambda v, top: np.clip(np.round(v), 0, top).astype('u1')
    t = np.c_[q(((x - x0) / CELL - cx) * 256, 255), q(((z - z0) / CELL - cz) * 256, 255), q(h * 5, 255), q(wide * 10, 63) | k.astype('u1') << 6][o]
    (m.ground / 'trees.bin').write_bytes(np.bincount(c, minlength=nx * nz).astype('<u2').tobytes() + t.tobytes())
    m.json('trees.json', {'x': x0, 'z': z0, 'cell': CELL, 'nx': nx, 'nz': nz} | more)
    print(f'{len(x)} trees, {np.median(h):.0f} m tall in the middle, {h.max():.0f} m at most; spruce, larch, broad-leaved: {np.bincount(k, minlength=3)}; {(m.ground / "trees.bin").stat().st_size / 1e3:.0f} kB; at most {np.bincount(c).max()} in a square')
