"""The Brévent, by hand. The ground he skis on is in run.py; this is only for the 8 m map round it."""
import json, pathlib


def lines(m, g):
    """his first way and the marked pistes, all from the map: pistes.py"""
    import numpy as np
    read = lambda f: json.loads((pathlib.Path(__file__).parent / f).read_text())
    return {'brevent': np.array(read('line.json'), float)} | {k: np.array(p, float) for k, p in read('pistes.json').items()}
