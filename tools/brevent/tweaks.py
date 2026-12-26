"""The Brévent, by hand. The ground he skis on is in run.py; this is only for the 8 m map round it."""
import json, pathlib


def lines(m, g):
    """the way down is not the easiest one but the one with the best jumps: find.py looked for it"""
    import numpy as np
    return {'brevent': np.array(json.loads((pathlib.Path(__file__).parent / 'line.json').read_text()), float)}
