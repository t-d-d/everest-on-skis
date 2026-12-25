"""Makes the ground of a mountain.
    python tools/build.py k2                 everything
    python tools/build.py k2 ground          one part: fetch, ground (heights, rock, glaciers, lines), ice
    python tools/build.py everest --to DIR   into another folder, to compare with what is there
What it needs is in mountains/<name>/build.json. NEW-MOUNTAIN.md says how to fill that in."""
import argparse
import numpy as np
from PIL import Image
from mountain import Mountain


def rock_of(m):
    """the bare rock of the finished near map, 0 to 1"""
    return np.asarray(Image.open(m.ground / 'near_m.webp').convert('RGB'))[..., 0] / 255.


def decided(m):
    """Building without finer heights must be somebody's decision, not something nobody noticed"""
    fine = m.build.get('finer')
    if fine is None:
        raise SystemExit(f"STOP: build.json does not say anything about finer heights than 30 m.\nRun: python tools/fetch.py {m.k} finer\nThen tell the owner what there is and what is missing. If they say to go on without, put \"finer\": false in build.json")
    gone = [f for f in (fine or {}).get('files', []) if not (m.data / f).exists()]
    if gone:
        raise SystemExit(f"STOP: {', '.join(gone)} is not in data/{m.k}/. It needs a login, so ask the owner for it. Where from: python tools/fetch.py {m.k} finer")


def fetch(m):
    import fetch as f
    f.heights(m)
    f.pictures(m)


def ground(m):
    import ground as g_, lines as l_
    g = g_.make(m)
    print('lines')
    named = m.tweak('lines', g) or {}

    def find(q, rock):
        p = l_.find(g.z, rock, q['via'])
        l_.report(g.z, rock, p, q['via'])
        return p
    asked = m.build.get('lines', [])
    named |= {q['name']: find(q, g.rock) for q in asked if q.get('clear', True)}
    print('write')
    g_.write(m, g, list(named.values()))
    m.json('routes.json', [{'name': k, 'pts': np.round(p, 1).tolist()} for k, p in named.items()])
    m.tweak('finish')
    # clear: false in build.json. Such a line is found on the finished map, and leaves the rock beside it as it is
    last = {q['name']: find(q, rock_of(m)) for q in asked if not q.get('clear', True)}
    m.json('routes.json', m.json('routes.json') + [{'name': k, 'pts': np.round(p, 1).tolist()} for k, p in last.items()])


def ice(m):
    import ice as i
    i.make(m)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('mountain')
    a.add_argument('parts', nargs='*', default=['fetch', 'ground', 'ice'])
    a.add_argument('--to')
    a = a.parse_args()
    m = Mountain(a.mountain, a.to)
    decided(m)
    for p in a.parts:
        {'fetch': fetch, 'ground': ground, 'ice': ice}[p](m)
