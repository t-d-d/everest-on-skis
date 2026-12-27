"""The ways down Yr Wyddfa: the paths people walk, as OpenStreetMap has them ((c) OpenStreetMap contributors, ODbL). Writes tools/wyddfa/paths.json.
    python tools/wyddfa/paths.py        after fetch.py
Each is its pieces joined end to end, top first, with the points where it begins and ends. Snow hides the short zigzags, so they are evened out, and where there are long ones `cut` goes straight down from the one place to the other.
Crib Goch begins with its crest. People walk a little below it on the south side, holding on to it. Under snow the top of it is the way, so that comes from the laser heights."""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import osm
from mountain import Mountain
from run import laser
from winter import smooth_way

PATHS = {
    'llanberis': dict(top=(1087, 1169), ways=['1550779486', '152280669', '26819108', '691073240', '691073241'], foot=(-1899, -3864), by=10),
    'snowdonranger': dict(top=(1087, 1169), ways=['1550779486', '152280669', '140108490', '140108492', '694362787', '694362786', '1372239074', '1372239073', '140108485', '140108489', '1083709174', '478160802', '477102646'], foot=(-3431, 479), by=10, cut=[((-2890, 251), (-3190, 352))]),
    'cribgoch': dict(top=(2638, 266), ways=['531038424', '168426583', '1111478730', '168426574', '140115388', '372419761'], foot=(4715, -115), by=4),
}
CREST = (2510, 345), (2632, 268)  # from its highest point to where the path takes over
WIDE = 20  # metres to look on both sides of the straight line between them


def crest(m, a, b):
    """along the very top from a to b, one place every metre: the highest way there is that does not jump from side to side"""
    box, h = m.build['run'], gaussian_filter(laser(m), .7)
    a, b = np.array(a, float), np.array(b, float)
    n = int(np.hypot(*(b - a)))
    u = (b - a) / np.hypot(*(b - a))
    side = np.arange(-WIDE, WIDE + .1, .5)
    p = a + u * np.arange(n + 1)[:, None, None] + np.array([-u[1], u[0]]) * side[:, None]
    H = map_coordinates(h, [p[..., 1] - box['z'], p[..., 0] - box['x']], order=1)
    mid = len(side) // 2
    best, back = np.full(len(side), -1e9), []
    best[mid] = 0
    step = .25 * (side[:, None] - side) ** 2
    step[np.abs(side[:, None] - side) > 1.5] = 1e9
    for row in H:
        k = (best - step).argmax(1)
        best = (best - step).max(1) + row
        back.append(k)
    j, way = mid, []
    for k, q in zip(back[::-1], p[::-1]):
        way.append(q[j])
        j = k[j]
    return np.array(way[::-1])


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
        for a, b in w.get('cut', []):
            i, j = (int(np.argmin([np.hypot(*(q - c)) for q in p])) for c in (np.array(a), np.array(b)))
            p = p[:i + 1] + p[j:]
        s = smooth_way(p, 1., w['by'])
        s = np.r_[s[::15], s[-1:]]
        if k == 'cribgoch':
            s = np.r_[smooth_way(crest(m, *CREST), 1., 1.5)[::3], s]
        out[k] = np.round(s, 1).tolist()
        print(k, len(s), 'points,', round(np.hypot(*np.diff(s, axis=0).T).sum()), 'm')
    (HERE / 'paths.json').write_text(json.dumps(out))
