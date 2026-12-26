"""What every tool needs to know about a mountain, and the file formats of its maps. The tools take the name of its folder: python tools/build.py everest

Places are x metres east and z metres south of the middle of the map, as in the game. The near map is 2048 squares of 8 m, the far one 1536 of 64 m.
mountains/<name>/build.json says where the mountain is and where its data comes from. Downloads and working files go in data/<name>/, which is not kept in git."""
import importlib.util, io, json, math, os, pathlib, types
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ROOT = pathlib.Path(__file__).resolve().parents[1]
N, RES, HALF = 2048, 8, 8192        # the near map: squares, metres a square, half its width
FN, FRES, FHALF = 1536, 64, 49152   # the far map


def ss(a, b, x):
    """0 at a, 1 at b, smooth between. a may be the larger"""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Mountain:
    def __init__(self, k, out=None):
        self.k, self.home = k, ROOT / 'mountains' / k
        self.data = ROOT / 'data' / k
        self.data.mkdir(parents=True, exist_ok=True)
        self.ground = pathlib.Path(out) if out else self.home / 'ground'  # where the maps go
        self.ground.mkdir(parents=True, exist_ok=True)
        self.build = json.loads((self.home / 'build.json').read_text())
        self.E, self.N = self.build['centre']  # the middle of the map, on the grid named by epsg
        self.crs = self.build.get('proj') or f"EPSG:{self.build['epsg']}"  # proj: a grid of its own, for a mountain that is not on Earth
        self.store = self.build.get('store', [7, 0])  # how heights are kept: so many steps a metre, counted from this height
        self.tweaks = self._tweaks()

    def _tweaks(self):
        """tools/<name>/tweaks.py: what is changed by hand on this one mountain, on top of what is worked out. Each function in it is called at the step it is named after"""
        f = ROOT / 'tools' / self.k / 'tweaks.py'
        if not f.exists():
            return types.SimpleNamespace()
        s = importlib.util.spec_from_file_location('tweaks', f)
        m = importlib.util.module_from_spec(s)
        s.loader.exec_module(m)
        return m

    def tweak(self, step, *a):
        f = getattr(self.tweaks, step, None)
        if f:
            print('  by hand:', step.replace('_', ' '), '-', (f.__doc__ or '').split('\n')[0])
            return f(self, *a)

    # --- places
    def box(self, half):
        """west, south, east, north on the map's own grid"""
        return self.E - half, self.N - half, self.E + half, self.N + half

    def lonlat(self, x, z):
        from rasterio.warp import transform
        a, b = transform(self.crs, 'EPSG:4326', np.atleast_1d(self.E + np.asarray(x, float)), np.atleast_1d(self.N - np.asarray(z, float)))
        return np.array(a), np.array(b)

    def bounds(self, half=FHALF, margin=.02):
        """west, south, east, north in degrees"""
        e = np.linspace(-half, half, 9)
        lon, lat = self.lonlat(*np.concatenate([[e, e * 0 - half], [e, e * 0 + half], [e * 0 - half, e], [e * 0 + half, e]], 1))
        return lon.min() - margin, lat.min() - margin, lon.max() + margin, lat.max() + margin

    # --- working files
    def heights(self):
        """the near heights in metres, not rounded: what build.py ground worked out"""
        return np.load(self.data / 'z.npy')

    def json(self, name, value=None):
        f = self.ground / name
        if value is None:
            return json.loads(f.read_text())
        f.write_text(json.dumps(value, separators=(',', ':')))


def at(a, x, z, order=1):
    """the value of a near map at places"""
    return map_coordinates(a, [(np.asarray(z, float) + HALF) / RES - .5, (np.asarray(x, float) + HALF) / RES - .5], order=order, mode='nearest')


def square(x, z):
    """row and column of the square a place is in"""
    return int((z + HALF) / RES), int((x + HALF) / RES)


# --- pictures that hold numbers. Two bytes a number, high byte in red and low byte in green
def save(path, a, **how):
    Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).save(path, **how)


def lossless(path, a):
    b = io.BytesIO()
    Image.fromarray(a.astype('uint8')).save(b, 'WEBP', lossless=True, quality=100, method=6)
    assert (np.asarray(Image.open(b).convert('RGB')) == a).all(), path
    pathlib.Path(path).write_bytes(b.getvalue())
    print(f'  {pathlib.Path(path).name}  {b.tell() / 1e6:.2f} MB')


def pack(h):
    """Big grids are stored as how far each number is from a guess made from its neighbours: half the size, and exactly the same numbers (undone in unpack() in game/load.js)"""
    p = np.zeros_like(h)
    p[1:, 1:] = h[:-1, 1:] + h[1:, :-1] - h[:-1, :-1]
    p[0, 1:] = h[0, :-1]
    p[1:, 0] = h[:-1, 0]
    r = (h - p + 32768) % 65536 - 32768
    z = np.where(r >= 0, 2 * r, -2 * r - 1)
    return np.stack([z >> 8, z & 255, z * 0], 2)


def unpack(a):
    z = a[..., 0].astype(int) * 256 + a[..., 1]
    return np.cumsum(np.cumsum(np.where(z & 1, -(z + 1) // 2, z // 2), 0), 1) % 65536


def write_grid(path, numbers):
    lossless(path, pack(numbers.astype(int)))


def write_heights(path, z, store=(7, 0)):
    a = (z - store[1]) * store[0]
    if a.min() < 0 or a.max() > 65535:
        print(f'  LOOK: heights from {z.min():.0f} to {z.max():.0f} m do not fit. Change store in build.json')
    write_grid(path, np.uint32(np.clip(a, 0, 65535)))


def read_heights(path, store=(7, 0)):
    """metres, as the game sees them"""
    return unpack(np.asarray(Image.open(path).convert('RGB'))) / store[0] + store[1]
