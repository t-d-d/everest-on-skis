"""What is changed by hand on Vinson, on top of what the satellites give."""
import numpy as np
from scipy.ndimage import gaussian_filter as G
from mountain import ss


def rock(m, g):
    """the rock that lay in the shade
    When the picture was taken the sun was in the east-north-east and the whole west face was in shadow, where the usual measures see only something dark. But shaded snow is blue, and rock is not: so rock is what is redder than most ground as bright as it"""
    red, blue = (g.bands[k].astype('f4') for k in ('red', 'blue'))
    q = red / np.maximum(blue, 1)
    edges = np.percentile(blue, np.linspace(0, 100, 41))
    k = np.clip(np.digitize(blue, edges) - 1, 0, 39)
    usual = np.array([np.percentile(q[k == i], 35) for i in range(40)])
    more = q - np.interp(blue, (edges[1:] + edges[:-1]) / 2, usual)
    r = ss(.05, .15, more) * ss(11500, 9000, blue) * ss(20, 32, g.steep)
    was = g.rock.mean()
    g.rock = np.maximum(g.rock, r * (1 - np.clip(g.broken + g.smooth, 0, 1) * ss(35, 25, g.steep)))
    wall = np.s_[850:1080, 960:1090]
    print(f'  bare rock on {100 * was:.0f}% before, {100 * g.rock.mean():.0f}% now; on the west face {100 * g.rock[wall].mean():.0f}%')
