"""The marked pistes of the Brévent as one net: pieces that end where two pistes meet or part. (c) OpenStreetMap contributors, ODbL.
    python tools/brevent/pistes.py        pistes.json here: where each piece runs. mountains/brevent/ground/pistes.json: its name, its colour, and what comes after it
The first piece named under next is the way he is led if he does not choose. Fetched once, and kept in data/brevent/pistes_map.json. A few seconds. line.json: his first way, from the summit to the lifts.
Two are no pistes: the Couloir Bellin and the face below the Col du Brévent (offpiste.py), which have no poles and no signs.
Left out: the nursery slopes of Planpraz, and what only leads to the cable car to Flégère."""
import json, pathlib, sys, urllib.request
import xml.etree.ElementTree as ET
import numpy as np
from rasterio.warp import transform
from scipy.ndimage import gaussian_filter1d

HERE = pathlib.Path(__file__).parent
sys.path[:0] = [str(HERE.parent), str(HERE)]
from mountain import Mountain

WAYS = dict(bozon=217804671, verte=463223839, vioz0=463223843, vioz=217804691, variante=1481136983, blanchots=240670200, cornu=217314842, charlanon=22876848, bouquetins=240670204, sources=320042774, sources2=1415966445, sources3=1415966444, down=441750428, nants=531493702)
TOP, PLANPRAZ, LIFTS = [-2823, -4067], [-1900, -4532], [-1106, -4995]  # the summit, from where he skis onto the piste, where Charles Bozon ends and the blue ones begin, and the foot of the lifts
STEP = 15
SHOWN = dict(bellin=115)  # this one is shown only for so many metres, to where he drops in
CLEAR = 12  # metres to the nearest wall or pylon


def fetched(m):
    f = m.data / 'pistes_map.json'
    out = json.loads(f.read_text()) if f.exists() else {}
    if WAYS.keys() - out.keys():
        for k in WAYS.keys() - out.keys():
            i = WAYS[k]
            ask = urllib.request.Request(f'https://api.openstreetmap.org/api/0.6/way/{i}/full', headers={'User-Agent': 'ski-game-tools'})
            r = ET.fromstring(urllib.request.urlopen(ask, timeout=60).read())
            at = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in r.findall('node')}
            p = [at[q.get('ref')] for q in r.find('way').findall('nd')]
            x, y = transform('EPSG:4326', m.crs, *zip(*p))
            out[k] = [[round(a - m.E, 1), round(m.N - b, 1)] for a, b in zip(x, y)]
        f.write_text(json.dumps(out))
    return json.loads(f.read_text())


def near(line, q):
    return int(np.hypot(*(np.array(line) - q).T).argmin())


def part(line, a=None, b=None):
    """from the point nearest a to the one nearest b"""
    return line[near(line, a) if a else 0:near(line, b) + 1 if b else None]


def even(m, p):
    """rounded, and clear of what stands there. A point every STEP metres, and both ends where they were"""
    p = np.array(p, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    q = np.linspace(0, d[-1], int(d[-1]) + 1)
    x = np.c_[np.interp(q, d, p[:, 0]), np.interp(q, d, p[:, 1])]
    s = gaussian_filter1d(x, 7, axis=0, mode='nearest')
    far = np.minimum(q, d[-1] - q)[:, None]
    s = x + (s - x) * np.clip(far / 25, 0, 1)
    s = round_them(m, s)
    return s[np.linspace(0, len(s) - 1, max(2, round(d[-1] / STEP) + 1)).round().astype(int)]


def round_them(m, p):
    """pushed away from what stands in the way, a little at a time. A place every metre"""
    import shapely
    up = m.json('built.json')
    them = shapely.unary_union([shapely.Polygon(h['walls']).buffer(0) for h in up['houses']] + [shapely.Point(q[0], q[1]).buffer(1) for l in up['lifts'] for q in l['at']])
    if shapely.distance(them, shapely.LineString(p)) >= CLEAR - 1:
        return p
    p, far = p.copy(), np.minimum(np.arange(len(p)), np.arange(len(p))[::-1])[:, None]
    here = gaussian_filter1d((shapely.distance(them, shapely.points(p)) < CLEAR + 3).astype(float), 12)[:, None]  # the rest stays where it is
    here = np.clip(here * 4, 0, 1)
    for _ in range(120):
        at = shapely.points(p)
        near = shapely.get_coordinates(shapely.shortest_line(them, at)).reshape(-1, 2, 2)[:, 0]
        away = p - near
        d = np.hypot(*away.T)[:, None]
        push = np.clip(CLEAR + 1 - d, 0, 1) * away / np.maximum(d, .1)
        p += push * np.clip(far / 10, 0, 1)
        p += (gaussian_filter1d(p, 5, axis=0, mode='nearest') - p) * np.clip(far / 25, 0, 1) * .5 * here
    print(f'    pushed to {shapely.distance(them, shapely.points(p[8:-8])).min():.1f} m from the nearest wall or pylon')
    return p


def net(m):
    w, P, L, V = fetched(m), PLANPRAZ, LIFTS, [-1230, -4939]
    F, R, B, J = [-1185, -6290], [-959, -5986], [-1376, -5150], [-1141, -5077]
    top = [-1333, -6296]  # by the top of the Cornu chairlift, where both red ones begin
    wild = json.loads((HERE / 'offpiste.json').read_text())
    return dict(
        bozon=('Charles Bozon', 'black', [TOP, [-2844, -4070]] + part(w['bozon'], [-2865, -4072], [-1918, -4529]) + [P], ['vioz', 'blanchots']),
        vioz=('Combe Vioz', 'blue', [P] + w['verte'][:-1] + w['vioz0'] + part(w['vioz'], [-1555, -4610], V), ['vioz_lifts', 'vioz_down']),
        vioz_lifts=('Variante Vioz', 'red', part(w['variante'], None, [-1124, -5022]) + [L], [], 'The lifts'),
        vioz_down=('Combe Vioz', 'blue', [V] + part(w['vioz'], [-1226, -4962], J), ['nants', 'lifts'], 'Nants'),
        blanchots=('Blanchots', 'blue', [P, [-1886, -4545]] + part(w['blanchots'], [-1875, -4568], B), ['meet']),
        meet=('Blanchots', 'blue', part(w['blanchots'], B, J), ['lifts', 'nants']),
        cornu=('Col Cornu', 'red', [top] + part(w['cornu'], [-1321, -6270], B), ['meet']),
        charlanon=('Charlanon', 'red', [top, [-1330, -6330]] + part(w['charlanon'], [-1309, -6403], F), ['charlanon2', 'bouquetins']),
        charlanon2=('Charlanon', 'red', part(w['charlanon'], F, R), ['charlanon3']),
        bouquetins=('Bouquetins', 'black', part(w['bouquetins'], F, R), ['charlanon3']),
        charlanon3=('Charlanon', 'red', part(w['charlanon'], R), ['sources']),
        sources=('Sources', 'blue', [w['charlanon'][-1]] + w['sources'][1:] + w['sources2'][1:] + w['sources3'][1:], ['lifts', 'nants']),
        lifts=('Sources', 'blue', [J] + part(w['blanchots'], [-1119, -5049], [-1100, -5027]) + [L], [], 'The lifts'),
        nants=('Nants', 'black', part(w['vioz'], J)[:-3] + w['down'][1:4] + w['nants'], []),
        bellin=('Couloir Bellin', 'off', wild['bellin'], []),
        col=('Col du Brévent', 'off', wild['col'][:-1] + [V], ['vioz_lifts', 'vioz_down']),
    )


if __name__ == '__main__':
    m = Mountain('brevent')
    n = net(m)
    pts = {k: np.array(e[2]) if e[1] == 'off' else even(m, e[2]) for k, e in n.items()}
    for k, e in n.items():
        for q in e[3]:  # they meet to the metre
            if e[1] == 'off':
                pts[k][-1] = pts[q][0]
            else:
                pts[q][0] = pts[k][-1]
    (HERE / 'pistes.json').write_text(json.dumps({k: p.round(1).tolist() for k, p in pts.items()}))
    (HERE / 'line.json').write_text(json.dumps(np.concatenate([pts['bozon'], pts['vioz'][1:], pts['vioz_lifts'][1:]]).round(1).tolist()))
    m.json('pistes.json', [dict(k=k, n=e[0], grade=e[1], next=e[3], **({'to': e[4]} if len(e) > 4 else {}), **({'shown': SHOWN[k]} if k in SHOWN else {})) for k, e in n.items()])
    for k, p in pts.items():
        print(f'  {k:11} {n[k][0]:14} {n[k][1]:6} {np.hypot(*np.diff(p, axis=0).T).sum():5.0f} m  from {p[0].round()} to {p[-1].round()}')
