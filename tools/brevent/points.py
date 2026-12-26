"""Fetches the single laser hits near the lifts, so that pylons and cables can be measured: LiDAR HD, IGN, Licence Ouverte 2.0.
    python tools/brevent/points.py        data/brevent/lifts_map.json, houses_map.json: the lifts and buildings as IGN mapped them; points.npy: x, height, z and kind of every hit within 14 m of a lift
The hits come in files of 100 MB, one a square kilometre, but sorted so that only the parts near a lift need fetching. The server allows one request a second. Six minutes. Needs: pip install "laspy[lazrs]" """
import json, pathlib, subprocess, sys, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from rasterio.warp import transform, transform_bounds

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from mountain import Mountain

LAMB, NEAR = 'EPSG:2154', 14


def ask(m, kind, box):
    """everything IGN has mapped of one kind in a box of x and z"""
    x0, z0, x1, z1 = box
    w, s, e, n = transform_bounds(m.crs, 'EPSG:4326', m.E + x0, m.N - z1, m.E + x1, m.N - z0)
    got = []
    while True:
        q = dict(SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature', TYPENAMES=kind, SRSNAME=m.crs, OUTPUTFORMAT='application/json', COUNT=1000, STARTINDEX=len(got), BBOX=f'{s},{w},{n},{e},urn:ogc:def:crs:EPSG::4326')
        f = json.loads(urllib.request.urlopen('https://data.geopf.fr/wfs/ows?' + urllib.parse.urlencode(q), timeout=60).read())['features']
        got += f
        if len(f) < 1000:
            return got


class Tile:
    """one square kilometre of hits, read a piece at a time"""
    gate, last = threading.Lock(), 0

    def __init__(self, url):
        self.url = url

    def part(self, a, b):
        for k in range(8):
            with Tile.gate:
                time.sleep(max(0, 1.05 - (time.time() - Tile.last)))
                Tile.last = time.time()
            r = subprocess.run(['curl', '-fsS', '-m', '60', '-r', f'{a}-{b - 1}', self.url], capture_output=True)
            if r.returncode == 0:
                return r.stdout
            time.sleep(2 + 2 * k)
        raise SystemExit(f'no answer: {r.stderr.decode()}')

    def hits(self, near, deepest=5):
        """[x, y, height, kind] of the hits where near(x, y, r) says something is within r metres"""
        import lazrs, laspy.copc as K
        c = K.CopcReader(Start(self.part(0, 1 << 16), self.part), close_fd=False)
        i, known, take, todo = c.copc_info, c.root_page.entries, [], [(0, 0, 0, 0)]
        lo = i.center - i.halfsize
        while todo:  # a tree of boxes, each half as big as the one above
            k = todo.pop()
            size = 2 * i.halfsize / 2**k[0]
            if k[0] > deepest or not near(*(np.array(lo[j] + (k[j + 1] + .5) * size) for j in (0, 1)), size * .71 + 8):
                continue
            key = K.VoxelKey()
            key.level, key.x, key.y, key.z = k
            e = known.get(key)
            if e is None:
                continue
            if e.point_count == -1:  # the rest of the list is elsewhere
                known.update(K.HierarchyPage.from_bytes(self.part(e.offset, e.offset + e.byte_size)).entries)
                todo.append(k)
                continue
            if e.point_count:
                take.append((e.offset, e.byte_size, e.point_count))
            todo += [(k[0] + 1, 2 * k[1] + a, 2 * k[2] + b, 2 * k[3] + d) for a in (0, 1) for b in (0, 1) for d in (0, 1)]
        runs = []
        for o, n, p in sorted(take):  # neighbours in one request
            if runs and o - runs[-1][1] < 250000 and o + n - runs[-1][0] < 6e6:
                runs[-1][1] = o + n
                runs[-1][2].append((o, n, p))
            else:
                runs.append([o, o + n, [(o, n, p)]])
        print(f'  {self.url[-34:-23]}: {sum(b - a for a, b, _ in runs) / 1e6:.0f} MB in {len(runs)} pieces', flush=True)

        def unpack(r):
            d, out = self.part(r[0], r[1]), []
            for o, n, p in r[2]:
                a = np.zeros(p * c.header.point_format.size, 'uint8')
                lazrs.decompress_points_with_chunk_table(d[o - r[0]:o - r[0] + n], c.laszip_vlr.record_data, a, [(p, n)], c.decompression_selection)
                q = K.PackedPointRecord.from_buffer(a, c.header.point_format)
                x, y, z = (np.array(q[v]) * c.header.scales[j] + c.header.offsets[j] for j, v in enumerate('XYZ'))
                w = near(x, y, NEAR)
                out.append(np.c_[x[w], y[w], z[w], np.array(q['classification'])[w]])
            return np.vstack(out)
        with ThreadPoolExecutor(4) as pool:
            return np.vstack([np.zeros((0, 4)), *pool.map(unpack, runs)])


class Start:
    """a file whose first 64 kB are here already"""
    def __init__(self, have, part):
        self.have, self.part, self.at = have, part, 0

    def seek(self, to, how=0):
        self.at = to + (self.at if how else 0)
        return self.at

    def tell(self):
        return self.at

    def read(self, n):
        a, b = self.at, self.at + n
        self.at = b
        return self.have[a:b] if b <= len(self.have) else self.part(a, b)


def lines(m):
    """the lifts as mapped: name and [x, z, height] of each bend"""
    f = json.loads((m.data / 'lifts_map.json').read_text())
    return {q['properties']['toponyme']: np.array([(c[0] - m.E, m.N - c[1], c[2]) for c in q['geometry']['coordinates']]) for q in f}


if __name__ == '__main__':
    m = Mountain('brevent')
    b = m.build['lifts']
    names = [l['map'] for l in b['lines']]
    all_ = [f for f in ask(m, 'BDTOPO_V3:transport_par_cable', b['box']) if f['properties']['toponyme'] in names]
    (m.data / 'lifts_map.json').write_text(json.dumps(all_))
    (m.data / 'houses_map.json').write_text(json.dumps(ask(m, 'BDTOPO_V3:batiment', b['box'])))
    way = []
    for p in lines(m).values():
        x, y = transform(m.crs, LAMB, m.E + p[:, 0], m.N - p[:, 1])
        p = np.c_[x, y]
        way += zip(p, p[1:])

    def near(x, y, r):
        w = np.zeros(np.shape(x), bool)
        for a, c in way:
            d = c - a
            l = np.hypot(*d)
            k = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / l / l, -12 / l, 1 + 12 / l)
            w |= np.hypot(x - a[0] - k * d[0], y - a[1] - k * d[1]) < r
        return w
    out = []
    for f in ask(m, 'IGNF_LIDAR-HD_METADONNEE:metadata', b['measured']):
        h = Tile(f['properties']['url_npl']).hits(near)
        x, y = transform(LAMB, m.crs, h[:, 0], h[:, 1])
        out.append(np.c_[np.array(x) - m.E, h[:, 2], m.N - np.array(y), h[:, 3]])
    out = np.vstack(out)
    np.save(m.data / 'points.npy', out.astype('f4'))
    print(f'  {len(out)} hits near the lifts')
