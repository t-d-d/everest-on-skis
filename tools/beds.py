"""Takes the rhythm out of the sounds that never stop, and writes them into assets/beds.mp3.

    python tools/beds.py <folder with the beds.mp3, hits.mp3 and sound.json they are cut from>

A recording of skis has the skier's own strokes in it, and under a skier who runs straight they sounded like somebody shovelling snow. Evening out how loud
it is only halved that. So each sound is made again from very short pieces of itself, each taken from anywhere in it and put down at a chance moment: the
same snow, with nothing left of when anything happened. test/inside/heard.js measures what is left.
The recordings themselves are in the history: git show 8dd633d:assets/beds.mp3, and the same for hits.mp3 and sound.json. Needs numpy and ffmpeg."""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE, HERE = 44100, Path(__file__).parent.parent / 'assets'
rng = np.random.default_rng(7)


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').reshape(-1, 2)


def even(a, secs):
    """The same sound with its slow surges taken out, in each band of pitch by itself. What is quicker than secs stays. It is taken as a loop."""
    n, hop = 2048, 512
    k = len(a) // hop
    a = a[: k * hop]
    w = np.hanning(n + 1)[:-1]
    at = (np.arange(k)[:, None] * hop + np.arange(n)) % len(a)
    f = np.fft.rfftfreq(n, 1 / RATE)
    edges = np.concatenate([[0], np.geomspace(90, 20000, 22), [30000]])
    t = np.minimum(np.arange(k), k - np.arange(k)) * hop / RATE
    near = np.exp(-0.5 * (t / secs) ** 2)
    near /= near.sum()
    out = []
    for c in range(a.shape[1]):
        spec = np.fft.rfft(a[at, c] * w, axis=1)
        mid, gain = [], []
        for lo, hi in zip(edges, edges[1:]):
            band = (f >= lo) & (f < hi)
            if band.any():
                p = (np.abs(spec[:, band]) ** 2).mean(1)
                q = np.fft.irfft(np.fft.rfft(p) * np.fft.rfft(near), k)
                mid.append((lo * hi) ** 0.5 or 45)
                gain.append(np.sqrt(p.mean() / np.maximum(q, p.mean() * 1e-3)))
        gain = np.array(gain)
        g = np.stack([np.interp(np.log(f + 1), np.log(np.array(mid) + 1), gain[:, j]) for j in range(k)])
        y, ws = np.zeros(len(a)), np.zeros(len(a))
        for i, piece in zip(at, np.fft.irfft(spec * g, axis=1) * w):
            y[i] += piece
            ws[i] += w**2
        out.append(y / np.maximum(ws, 1e-3))
    return np.stack(out, 1)


def shuffle(a, secs, piece=0.07, gap=0.004):
    a = even(a, 0.1)
    n, m = int(piece * RATE), int(secs * RATE) // 512 * 512
    y, w, t = np.zeros((m, 2)), np.hanning(n)[:, None], 0.0
    while t < secs:
        p = rng.integers(0, len(a) - n)
        y[(int(t * RATE) + np.arange(n)) % m] += a[p : p + n] * w * rng.uniform(0.85, 1.15)
        t += rng.exponential(gap) * 0.6 + gap * 0.4
    y = even(y, 0.1)
    return y * np.sqrt((a**2).mean() / (y**2).mean())


def main():
    src = Path(sys.argv[1])
    ix = json.loads((src / 'sound.json').read_text())
    files = [read(src / f) for f in ('hits.mp3', 'beds.mp3')]

    def cut(k, i=0):
        b, at, d = ix[k][i]
        return files[b][int(at * RATE) : int((at + d) * RATE)]

    new = {
        'storm': [cut('storm')],
        'rush': [even(cut('storm')[: 12 * RATE], 0.2)],  # the wind of his own speed: no gusts in it
        'ski': [shuffle(cut('ski'), 12)],
        'skid': [shuffle(cut('skid'), 7)],
        'grind': [shuffle(cut('grind'), 7, 0.12)],
        'ice': [cut('ice', i) for i in range(len(ix['ice']))],
        'fall': [cut('fall')],
    }
    # before and after each one goes a little of its other end, so that a loop has no seam where the file is packed
    pad = int(0.15 * RATE)
    out, at = [np.zeros((pad, 2))], pad
    for k, takes in new.items():
        ix[k] = []
        for y in takes:
            y = np.clip(y, -0.99, 0.99)
            loop = k not in ('ice', 'fall')
            out += [y[-pad:] if loop else np.zeros((pad, 2)), y, y[:pad] if loop else np.zeros((pad, 2)), np.zeros((pad, 2))]
            ix[k].append([1, round((at + pad) / RATE, 4), round(len(y) / RATE, 4)])
            at += len(y) + 3 * pad
    pcm = np.concatenate(out).astype('f4').tobytes()
    enc = ['-c:a', 'libmp3lame', '-b:a', '112k', str(HERE / 'beds.mp3')]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', *enc], input=pcm, check=True)
    # the skid and the grind were the last in hits.mp3: cut off without packing the rest again
    end = max(a + d for k, v in ix.items() for b, a, d in v if b == 0) + 0.1
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(src / 'hits.mp3'), '-t', f'{end:.3f}', '-c', 'copy', str(HERE / 'hits.mp3')], check=True)
    (HERE / 'sound.json').write_text(json.dumps(ix, separators=(',', ':')))
    a, b = files[0], read(HERE / 'hits.mp3')
    print('hits.mp3 is as it was:', abs(a[: 60 * RATE] - b[: 60 * RATE]).max() < 1e-3, f'{len(b) / RATE:.1f} s; beds.mp3 {at / RATE:.1f} s')


main()
