# The Hornbein Couloir at 0.6 m. The 8 m heights blur it into a shallow dent, so its walls and floor are built here around the line from north.py.
# NOT measured: made from written descriptions (a gully of 45 to 50 degrees, narrow, with a step of bare rock) and the satellite rock map. Replace it with real shapes when there is film to measure (as tools/ridge.py does)
import json, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, gaussian_filter1d
z = np.load('data/z.npy').astype(float); m = np.array(Image.open('assets/near_m.webp').convert('RGBA'))[..., 0] / 255.; C = 8192; X0, Z0, ST, W, H = 1390., 170., .6, 700, 660
X, Z = np.meshgrid(X0 + np.arange(W) * ST, Z0 + np.arange(H) * ST); at = lambda a, x, y, o=3: map_coordinates(a, [(y + C) / 8 - .5, (x + C) / 8 - .5], order=o, mode='nearest')
B = at(z, X, Z); L = np.array([r for r in json.load(open('assets/routes.json')) if r['name'] == 'north'][0]['pts']); d = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]
k = lambda x, y: d[np.argmin(np.hypot(L[:, 0] - x, L[:, 1] - y))]; top, foot, mouth = k(1716, 478), k(1592, 352), k(1440, 206)
q = np.arange(top - 70, mouth + 60, 1.); x, y = np.interp(q, d, L[:, 0]), np.interp(q, d, L[:, 1]); h = at(z, x, y); h = gaussian_filter1d(np.minimum.accumulate(h), 9, mode='nearest'); f = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
rng = np.random.default_rng(7); wob = lambda s: gaussian_filter1d(rng.normal(size=len(q)), s) * np.sqrt(s * 3.5)
half = 7.5 + 2 * wob(14) - 3.4 * f(top - 30, top + 20, q) * (1 - f(foot - 40, foot + 15, q)) + 5 * f(mouth - 40, mouth + 30, q); half = np.clip(half, 3.6, 16) # half the width of the floor
near = np.full(X.shape, 1e9); I = np.zeros(X.shape, int)
for i in range(0, len(q), 2):
    a, b = int((x[i] - X0) / ST), int((y[i] - Z0) / ST); R = 110; s = np.s_[max(0, b - R):max(0, b + R), max(0, a - R):max(0, a + R)]
    g = np.hypot(X[s] - x[i], Z[s] - y[i]); u = g < near[s]; near[s] = np.where(u, g, near[s]); I[s] = np.where(u, i, I[s])
near = np.minimum(near, 66)
def noise(sx, sy, seed): r = np.random.default_rng(seed).normal(size=X.shape); a = gaussian_filter(r, (sy / ST, sx / ST), mode='wrap'); return a / a.std()
hh = gaussian_filter(h[I], 4); w = gaussian_filter(half[I], 5) + noise(4, 4, 1) * .9; e = near - w # metres outside the floor
y0 = (B + X * .10 + noise(16, 16, 2) * 2.5); n1 = np.random.default_rng(11); bed = np.cumsum(n1.uniform(4, 17, 110)) + 7700; jj = np.clip(np.searchsorted(bed, y0) - 1, 0, 108); fr = (y0 - bed[jj]) / (bed[jj + 1] - bed[jj]); hard = n1.uniform(.2, 1.7, 110)[jj]
strat = gaussian_filter((f(0, .22, fr) - fr) * hard, 1.4) * np.clip(1 + noise(14, 9, 12) * .7, 0, 2) # ledges and small cliffs of uneven height: the Yellow Band lies in nearly level layers
floor = hh + .012 * near ** 2 + noise(5, 5, 3) * .10; wall = np.maximum(B, hh + 2.5 - 1.25 * np.maximum(0, e - 5)) + 4.5 * f(0, 9, e) * (1 - f(16, 42, e)) * f(-14, 2, B - hh) + (strat * 1.7 + noise(2.2, 1.6, 4) * .30 + noise(7, 7, 5) * .8) * f(0, 5, e)
T = floor * (1 - f(-1.5, 6.5, e)) + wall * f(-1.5, 6.5, e)
s = q[I]; own = (1 - f(24, 46, e)) * f(q[0], q[0] + 40, s) * (1 - f(q[-1] - 45, q[-1], s)); edge = np.minimum(np.minimum(X - X0, X0 + W * ST - X), np.minimum(Z - Z0, Z0 + H * ST - Z)); own = gaussian_filter(own * f(0, 12, edge), 3)
gy, gx = np.gradient(T, ST); sl = np.hypot(gx, gy); sat = at(m, X, Z, 1)
rock = f(-.6, 2.2, e + noise(1.6, 1.2, 6) * .8) * np.clip(f(.75, 1.25, sl + strat * -.25) * .9 + sat * .5, 0, 1); step = f(top - 6, top + 10, s) * (1 - f(foot - 14, foot + 2, s)); rock = np.maximum(rock, step * f(-.9, .5, noise(3, 2.2, 8) + .35) * (1 - f(20, 40, e))); T += step * (noise(1.6, 1.2, 9) * .28 + strat * .35) * (1 - f(0, 4, e))
dl = (T - B) * own; v = np.clip(np.round((dl + 160) * 200), 0, 65535).astype(int); im = np.zeros((2 * H, W, 3), 'uint8'); im[:H, :, 0] = v >> 8; im[:H, :, 1] = v & 255; im[:H, :, 2] = np.round(np.clip(rock, 0, 1) * 255); im[H:, :, 0] = np.round(np.clip(own, 0, 1) * 255)
Image.fromarray(im).save('assets/horn.png'); Image.fromarray(im).save('assets/horn.webp', lossless=True, quality=100, method=6)
J = [l for l in json.load(open('assets/low.json')) if l['f'] != 'horn.png']; J[1]['on'] = 'bargiel'; J.append({'f': 'horn.png', 'x': X0, 'z': Z0, 'w': W, 'h': H, 'step': ST, 'on': 'morrison'}); json.dump(J, open('assets/low.json', 'w'))
c = np.degrees(np.arctan(-np.gradient(h))); print('change', dl.min().round(1), dl.max().round(1), 'floor width', (2 * half).min().round(1), (2 * half).max().round(1), 'steepness: rock step', c[(q > top) & (q < foot)].mean().round(), 'gully', c[(q > foot) & (q < mouth)].mean().round(), 'heights', h[[70, int(foot - q[0]), int(mouth - q[0])]].round())
