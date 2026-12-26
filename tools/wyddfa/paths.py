"""The ways down Yr Wyddfa: the paths people walk, as OpenStreetMap has them ((c) OpenStreetMap contributors, ODbL). Writes tools/wyddfa/paths.json.
    python tools/wyddfa/paths.py
Each is its pieces joined end to end, top first, with the points where it begins and ends. Snow hides the short zigzags, so they are evened out."""
import json, pathlib, sys
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import osm
from mountain import Mountain
from winter import smooth_way

PATHS = {
    'llanberis': dict(top=(1087, 1169), ways=['1550779486', '152280669', '26819108', '691073240', '691073241'], foot=(-1899, -3864), by=10),
    'cribgoch': dict(top=(2638, 266), ways=['531038424', '168426583', '1111478730', '168426574', '140115388', '372419761'], foot=(4715, -115), by=4),
}

if __name__ == '__main__':
    m = Mountain('wyddfa')
    paths = osm.load(m)[1]
    out = {}
    for k, w in PATHS.items():
        p = [np.array(w['top'], float)]
        for i in w['ways']:
            q = [np.array((a - m.E, m.N - b)) for a, b in paths[i][1]]
            far = lambda a: np.hypot(*(a - (p[-1] if len(p) > 1 or i != w['ways'][0] else q[0])))
            if (np.hypot(*(q[-1] - p[-1])) < np.hypot(*(q[0] - p[-1]))) if len(p) > 1 else (np.hypot(*(q[-1] - np.array(w['foot']))) > np.hypot(*(q[0] - np.array(w['foot'])))):
                q = q[::-1]
            if len(p) == 1:  # from the first place on this piece that is beyond the top
                j = int(np.argmin([np.hypot(*(a - p[0])) for a in q]))
                q = q[j + 1:]
            p += q
        if np.hypot(*(p[-1] - np.array(w['foot']))) > 5:
            p.append(np.array(w['foot'], float))
        s = smooth_way(p, 1., w['by'])
        s = np.r_[s[::15], s[-1:]]
        out[k] = np.round(s, 1).tolist()
        print(k, len(s), 'points,', round(np.hypot(*np.diff(s, axis=0).T).sum()), 'm')
    (HERE / 'paths.json').write_text(json.dumps(out))
