// What the snow is like at each place on a mountain. These are the general rules: they know about wind, height, steepness and shelter, and nothing about any one mountain, whose own numbers come in as M (everest.js).
// The answer is one map, a number from 0 to 255 for each square of ground: 0 bare ice, FIRM firm wind-packed snow, 255 deep soft snow. It is one scale so that ice and soft snow can never lie on the same spot, and there is always some firm between them.
// It is both drawn and skied from this map. Nothing here touches the page or the game, so it also runs by itself (test/snow.mjs).
export const FIRM = 128;
export const softOf = k => Math.max(0, (k * 255 - FIRM) / (255 - FIRM)), iceOf = k => Math.max(0, (FIRM - k * 255) / FIRM); // from a map value, 0 to 1
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lim = (x, a, b) => Math.max(a, Math.min(b, x));
export const along = (P, y) => { let i = 1; while (i < P.length - 1 && P[i][0] < y) i++; const [a, u] = P[i - 1], [b, v] = P[i]; return u + (v - u) * lim((y - a) / (b - a), 0, 1); }; // reads a list of [height, amount]

// G is the ground: n squares a side, each res metres, the first corner at (x0, x0); h heights; vn(x, y) smooth noise 0 to 1; and, for a square k at (x, z), 0 to 1: rock(k), broken(x, z) shattered glacier, flat(x, z) smooth glacier.
// seen(x, z): how sure the satellite is that ice shows there; line(k): metres from the way down.
// fine, if there is one: a measured patch { x, z, w, h } with weight(x, z), height(x, z), hollow(x, z)
export function snowMap(G, M) {
  const { n, h } = G, near = box(h, n, 3), soft = softSnow(G, M, near), ice = iceOn(G, M, near, soft), edge = box(most(ice, n), n, 1), out = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) out[k] = ice[k] > .02 ? FIRM * (1 - ice[k]) : FIRM + .5 + (255 - FIRM) * soft[k] * (1 - ss(0, .33, edge[k])); return out; // soft snow thins out towards the ice
}
function most(a, n) { // the highest of each square and the eight round it
  const b = a.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const v = a[j * n + i]; if (v > 0) for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = (j + q) * n + i + p; if (b[k] < v) b[k] = v; } } return b;
}
function box(a, n, r) { // average over a square, 2r+1 wide
  const b = new Float32Array(n * n), c = new Float32Array(n * n), w = 1 / (2 * r + 1), at = i => i < 0 ? 0 : i > n - 1 ? n - 1 : i;
  for (let j = 0; j < n; j++) { const o = j * n; let s = 0; for (let i = -r; i <= r; i++) s += a[o + at(i)]; for (let i = 0; i < n; i++) { b[o + i] = s * w; s += a[o + at(i + r + 1)] - a[o + at(i - r)]; } }
  const s = new Float64Array(n); for (let j = -r; j <= r; j++) { const o = at(j) * n; for (let i = 0; i < n; i++) s[i] += b[o + i]; }
  for (let j = 0; j < n; j++) { const o = j * n, u = at(j + r + 1) * n, v = at(j - r) * n; for (let i = 0; i < n; i++) { c[o + i] = s[i] * w; s[i] += b[u + i] - b[v + i]; } } return c;
}
// How deep the soft snow lies, 0 to 1. The wind strips ridges and bulges, and fills hollows and the sheltered side; the steepest ground sheds it. It changes only as fast as the shape of the ground does: there are no edges
function softSnow({ n, res, x0, h, vn, rock, broken, flat, fine }, { wind: W, from, soft: S }, near) {
  const wide = box(h, n, 11), d = new Float32Array(n * n), mid = x0 + res / 2;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i, y = h[k]; if (y < from) continue; const rk = rock(k); if (rk > .549) continue; const gx = (near[k + 1] - near[k - 1]) / (2 * res), gz = (near[k + n] - near[k - n]) / (2 * res), s2 = gx * gx + gz * gz, st = Math.sqrt(s2); if (st > 1.75) continue;
    let cap = 0; for (const q of S.stripped) if (y > q[0]) { cap = q[1]; break; }
    let v = along(S.heights, y) + lim((near[k] - y) * .16, -cap, .5) + lim((wide[k] - y) * .022, -.4, .4) - (gx * W[0] + gz * W[1]) / Math.sqrt(1 + s2) * .38; if (v < -.47) continue; // too little for the noise to make up
    const x = i * res + mid, z = j * res + mid, a = x * W[0] + z * W[1], b = z * W[0] - x * W[1]; v += (vn(a / 210 + 31, b / 90) - .5) * .75 + (vn(a / 64, b / 34 + 8) - .5) * .38; if (v < .096) continue;
    d[k] = lim(v * 1.25 - .12, 0, 1) * (1 - ss(1.15, 1.75, st)) * (1 - ss(.294, .549, rk)) * (1 - .8 * broken(x, z)) * (1 - .35 * flat(x, z));
  }
  if (fine && S.fine) { const C = fine.height, F = S.fine, i0 = q => Math.ceil((q - mid) / res) + 1; for (let j = i0(fine.z); j < (fine.z + fine.h - mid) / res - 2; j++) for (let i = i0(fine.x); i < (fine.x + fine.w - mid) / res - 2; i++) {
    const x = i * res + mid, z = j * res + mid, w = fine.weight(x, z); if (!(w > 0)) continue; const y = C(x, z), st = Math.hypot(C(x + 5, z) - C(x - 5, z), C(x, z + 5) - C(x, z - 5)) / 10, a = x * W[0] + z * W[1], b = z * W[0] - x * W[1];
    const v = F.deep + lim(fine.hollow(x, z) * .5, -.2, .25) + (vn(a / 70 + 31, b / 40) - .5) * .7, k = j * n + i; d[k] = d[k] * (1 - w) + w * lim(v, 0, 1) * (1 - .8 * ss(.95, 1.7, st)) * (1 - (1 - ss(F.thin[0], F.thin[1], y)) * F.thin[2]); } }
  return box(d, n, 1);
}
// Where bare ice shows, 0 to 1. Wind bares it on bulges and on the side it blows at; steep glacier holds little snow; lower down the sun melts the surface and the night freezes it. How likely it is comes first, and noise then breaks that up into patches, drawn out along the wind
function iceOn({ n, res, x0, h, vn, rock, broken, seen, line, fine }, { wind: W, from, ice: S }, near, soft) {
  const d = new Float32Array(n * n), mid = x0 + res / 2; if (!S) return d;
  const box4 = fine && [fine.x, fine.z, fine.x + fine.w, fine.z + fine.h];
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { // the cheap sums come first, and most squares go no further
    const k = j * n + i, y = h[k]; if (y < from) continue; const rk = rock(k); if (rk > .45) continue; const x = i * res + mid, z = j * res + mid; if (box4 && x > box4[0] && z > box4[1] && x < box4[2] && z < box4[3] && fine.weight(x, z) > .5) continue;
    const gx = (near[k + 1] - near[k - 1]) / (2 * res), gz = (near[k + n] - near[k - n]) / (2 * res), s2 = gx * gx + gz * gz, st = Math.sqrt(s2), q = Math.sqrt(1 + s2), old = ss(S.glaze[0], S.glaze[1], y), sn = seen(x, z);
    let v = along(S.heights, y) + S.seen * sn - .55 * soft[k] * (1 - sn); if (old > 0) v += old * (lim((y - near[k]) * .10, -.3, .3) + (gx * W[0] + gz * W[1]) / q * .25 + .22 * ss(.45, .9, st)); if (old < 1) v -= (1 - old) * (gx * S.melts.faces[0] + gz * S.melts.faces[1]) / q * S.melts.by * 2;
    if (v <= 0) continue; v *= (1 - ss(1.4, 2, st)) * (1 - ss(.2, .45, rk)) * (1 - .6 * broken(x, z)); if (line) v *= S.line.keep + (1 - S.line.keep) * ss(S.line.near * .5, S.line.near * 1.5, line(k));
    const hang = ss(.4, .85, st), t = .86 - .56 * Math.min(1, v), low = t - .07 - .06 * hang, a = x * W[0] + z * W[1], b = z * W[0] - x * W[1], drift = (vn(a / 330 + 3, b / 240 + 40) - .5) * .30; let p = 0; if (1 + drift < low) continue;
    if (hang < 1) { const g = vn(a / 74 + 5, b / 36 + 60) * .62; if (hang > 0 || g + .38 + drift > low) p = (1 - hang) * (g + vn(a / 24 + 17, b / 15) * .38); }
    if (hang > 0) { const m = gx * gx / (s2 + 1e-6), run = u => vn(u / 34 + 7, y / 190) * .6 + vn(u / 13, y / 75 + 9) * .4, f = (m > .03 ? m * run(z) : m * .5) + (m < .97 ? (1 - m) * run(x) : (1 - m) * .5); p += hang * (.5 + (f - .5) * (1 + 1.2 * m * (1 - m))); } // on steep ground it hangs in streaks down the slope
    d[k] = ss(low, t + .10 + .08 * hang, p + drift);
  }
  return d;
}
