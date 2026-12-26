"""What OpenStreetMap knows about a mountain: names, camps and climbing routes.
    python tools/osm.py k2                                  lists the named places and the paths, with where they are on our map
    python tools/osm.py everest 518618562 1576804926 ...    joins those paths into one line, top first, and prints it as metres east and north (tools/everest/climbers.json is six of them)
Fetched once, 9 km round the middle of the map, and kept in data/<name>/osm.xml. (c) OpenStreetMap contributors, ODbL: say so in the credits if any of it is used."""
import json, sys, urllib.error, urllib.request
import xml.etree.ElementTree as ET
import numpy as np
from mountain import Mountain

API = 'https://api.openstreetmap.org/api/0.6/map?bbox={:.4f},{:.4f},{:.4f},{:.4f}'
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}


def ask(w, s, e, n):
    """everything in a box. Where there is too much for one answer it is asked for in quarters, one after another"""
    q = urllib.request.Request(API.format(w, s, e, n), headers={'User-Agent': 'ski-game-tools'})
    try:
        return urllib.request.urlopen(q, timeout=100).read()
    except urllib.error.HTTPError as r:
        if r.code != 400 or e - w < .01:
            raise
    x, y = (w + e) / 2, (s + n) / 2
    all, have = ET.Element('osm'), set()
    for part in (ask(w, s, x, y), ask(x, s, e, y), ask(w, y, x, n), ask(x, y, e, n)):
        for i in ET.fromstring(part):
            if i.get('id') and (i.tag, i.get('id')) not in have:
                have.add((i.tag, i.get('id')))
                all.append(i)
    return ET.tostring(all)


def load(m):
    f = m.data / 'osm.xml'
    if not f.exists():
        f.write_bytes(ask(*m.bounds(half=4500, margin=0)))
    from rasterio.warp import transform
    root = ET.parse(f).getroot()
    nodes = root.findall('node')
    x, y = transform('EPSG:4326', m.crs, [float(n.get('lon')) for n in nodes], [float(n.get('lat')) for n in nodes])
    where = {n.get('id'): (a, b) for n, a, b in zip(nodes, x, y)}
    paths = {w.get('id'): (tags(w), [where[k.get('ref')] for k in w.findall('nd') if k.get('ref') in where]) for w in root.findall('way')}
    return [(tags(n), where[n.get('id')]) for n in nodes], paths


def join(paths, ids):
    line = []
    for i in ids:
        p = [(round(a), round(b)) for a, b in paths[i][1]][::-1]
        if line and np.hypot(p[0][0] - line[-1][0], p[0][1] - line[-1][1]) > 60:
            p = p[::-1]
        line += p
    return line


if __name__ == '__main__':
    m = Mountain(sys.argv[1])
    places, paths = load(m)
    if sys.argv[2:]:
        print(json.dumps([[float(a), float(b)] for a, b in join(paths, sys.argv[2:])]))
        sys.exit()
    here = lambda p: f'x {p[0] - m.E:6.0f}  z {m.N - p[1]:6.0f}'
    for t, p in places:
        if t.get('name:en') or t.get('name'):
            print(here(p), t.get('ele', '').rjust(5), t.get('natural') or t.get('tourism') or t.get('place') or '-', t.get('name:en') or t['name'])
    for i, (t, p) in paths.items():
        if p and any(k in t for k in ('highway', 'climbing', 'route', 'piste:type')):
            print(f"path {i}: {t.get('name', '-')} ({t.get('sac_scale', t.get('highway', ''))}), {len(p)} points, from {here(p[0])} to {here(p[-1])}")
