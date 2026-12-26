// every start, and where he is put after a fall: he stands on trodden snow with his skis in sight, at the end of the tracks that brought him, and the snow that is drawn there is the snow he stands on
import { T, height, softAt } from '/game/core.js';
import { tread } from '/game/trodden.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    ok = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    starts = g.STARTS;
  const steep = (x, z) => Math.hypot(height(x + 2, z, 1) - height(x - 2, z, 1), height(x, z + 2, 1) - height(x, z - 2, 1)) / 4;
  // how far the surfaces laid over the ground (ridge.js) are above what he skis on, at their points within r metres of a place, on ground gentle enough to stand on
  const over = (x, z, r) => {
    let most = 0;
    for (const w of T.walls)
      for (let k = 0; k < w.w * w.h; k++) {
        const X = w.p[k * 3],
          Z = w.p[k * 3 + 2];
        if (!w.on[k] || Math.abs(X - x) > r || Math.abs(Z - z) > r) continue;
        if (steep(X, Z) > 0.7) continue;
        const d = w.p[k * 3 + 1] - height(X, Z, 1);
        if (Math.abs(d) > Math.abs(most) && d < 3 && d > -3) most = d;
      }
    return most;
  };
  const soft = (x, z) => {
      const was = T.trod;
      T.trod = null;
      const v = softAt(x, z);
      T.trod = was;
      return v;
    },
    stands = n => {
      const { x, z } = s.p;
      ok(
        s.sink < 0.02 && Math.abs(over(x, z, 3)) < 0.1,
        `${n}: snow ${soft(x, z).toFixed(2)} deep, he is ${s.sink.toFixed(2)} m down in it, drawn ${over(x, z, 3).toFixed(2)} m above it`,
      );
    };
  for (const [i, p] of starts.entries()) {
    await g.begin(p.k);
    stands(p.n);
    const a = g.track.g.attributes.position.array,
      n = g.track.all;
    let near = 99,
      up = 0;
    for (let k = 0; k < n; k++) {
      const q = k * g.track.v * 3;
      near = Math.min(near, Math.hypot(a[q] - s.p.x, a[q + 2] - s.p.z));
      up = Math.max(up, a[q + 1] - s.p.y);
    }
    const roped = g.PLACES.some(q => q.rope?.to === p.k);
    if (i && !roped && p.d > 10)
      // at the very beginning of his way nobody has come down before him
      ok(
        n === 0 ? soft(s.p.x, s.p.z) < 0.05 : near < 3 && n > 60,
        `  ${(n * 0.6).toFixed(0)} m of tracks, from ${up.toFixed(0)} m above, to ${near.toFixed(1)} m from him`,
      );
    // off he goes: out of the trodden snow without a stumble
    s.v.set(0, 0, 0);
    let deepest = 0,
      dive = 0;
    g.K.arrowup = 1;
    for (let t = 0; t < 2.5 && !s.fall; t += 0.033) {
      g.sim(0.033);
      deepest = Math.max(deepest, s.sink);
      dive = Math.max(dive, s.dive);
    }
    g.K.arrowup = 0;
    ok(!s.fall && dive < 0.3, `  sets off: ${(s.speed * 3.6).toFixed(0)} km/h after 2.5 s, up to ${deepest.toFixed(2)} m deep`);
    if (s.fall || s.rag) continue;
    s.recover();
    tread();
    stands('  put back');
    // Go gets him moving whichever way across the hill he points, a little up it too
    const stuck = [];
    for (const side of [-1, 1])
      for (const a of [1.3, 1.45, 1.55, 1.62, 1.7]) {
        s.place(s.p.x, s.p.z, s.yaw);
        s.aim = null;
        s.held = false;
        s.yaw = Math.atan2(s.n.x, -s.n.z) + side * a;
        const { x, z } = s.p;
        g.K.arrowup = 1;
        const y = s.yaw;
        for (let t = 0; t < 3 && !s.fall; t += 0.033) {
          s.yaw = y; // the player steers to keep it so
          g.sim(0.033);
        }
        g.K.arrowup = 0;
        if (Math.hypot(s.p.x - x, s.p.z - z) < 1) stuck.push((side * a).toFixed(2));
        if (s.fall || s.rag) s.recover();
        s.place(x, z, s.yaw);
      }
    ok(
      !stuck.length,
      `  slope ${s.slope.toFixed(0)}, Go moves him${stuck.length ? ', but not when he points ' + stuck.join(' ') + ' from straight down' : ''}`,
    );
  }
  if (T.walls.length) {
    let n = 0,
      off = 0;
    for (const w of T.walls)
      for (let k = 0; k < w.w * w.h; k++) {
        const x = w.p[k * 3],
          z = w.p[k * 3 + 2];
        if (!w.on[k] || steep(x, z) > 0.7 || g.progress(x, z).off > 15) continue;
        n++;
        off += Math.abs(w.p[k * 3 + 1] - height(x, z, 1)) > 0.2;
      }
    ok(off <= n * 0.01, `along the ridge, ${off} of ${n} points of the drawn snow are out of place`);
  }
  return o.join('\n');
}
