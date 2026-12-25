// he may only stand still with his skis across the hill, or where it is nearly flat. On rock the skis hold on steeper ground

import { start } from './helpers.js';

export default async function (g) {
  const c = await import('/game/core.js');
  await g.begin(start('balcony'));
  g.busy = true;
  g.radio.on = false;
  const s = g.skier,
    o = [],
    wr = a => Math.atan2(Math.sin(a), Math.cos(a)),
    deg = 57.3,
    none = { steer: 0, go: false, back: 0, stop: false };
  const down = () => Math.atan2(s.n.x, -s.n.z),
    tilt = () => {
      const a = wr(s.yaw + s.yo - down());
      return Math.atan(Math.tan(s.slope / deg) * Math.cos(a)) * deg;
    }; // how steeply the skis themselves point, + down
  const ski = (t, i = none) => {
      for (let k = 0; k < t / 0.011; k++) s.step(0.011, i);
    },
    hold = () => (s.stony > 0.95 ? 23.5 : s.stony < 0.05 ? 4 : null);
  const put = (a, off) => {
    s.place(a[0], a[1], 0);
    s.sit = s.brace = 0;
    ski(0.03);
    s.fresh = false;
    s.yaw = down() + off;
    s.yo = 0;
    s.aim = null;
    s.swing = false;
    s.held = true;
    s.v.set(0, 0, 0);
    s.speed = 0;
  };
  const find = (lo, hi, rock, n) => {
    const L = [];
    if (rock) {
      for (let x = -6000; x < 4000 && L.length < n; x += 53)
        for (let z = -1000; z < 6000 && L.length < n; z += 71) {
          if (c.rockAt(x, z) < 0.7) continue;
          s.place(x, z, 0);
          ski(0.03);
          if (s.lost || s.stony < 0.97 || s.slope < lo || s.slope > hi) continue;
          L.push([x, z]);
          z += 900;
        }
      return L;
    }
    for (let d = 40; d < 10800 && L.length < n; d += 17)
      for (const e of [0, 35, -35, 80, -80]) {
        const a = g.along(d),
          q = [a[0] + e, a[1] + e];
        if (c.rockAt(q[0], q[1]) > 0.75 !== rock || (!rock && c.rockAt(q[0], q[1]) > 0.15)) continue;
        s.place(q[0], q[1], 0);
        ski(0.03);
        if (s.lost || s.slope < lo || s.slope > hi || c.out.carve > 0.1) continue;
        L.push(q);
        break;
      }
    return L;
  };
  for (const [n, lo, hi, rock] of [
    ['nearly flat', 0.3, 2.2, false],
    ['gentle', 6, 10, false],
    ['slope', 18, 25, false],
    ['steep', 34, 42, false],
    ['easy rock', 6, 14, true],
    ['steep rock', 30, 40, true],
  ]) {
    const L = find(lo, hi, rock, 6);
    let bad = 0,
      slid = 0,
      stay = 0,
      all = 0,
      ex = '';
    for (const a of L)
      for (let k = 0; k < 12; k++) {
        put(a, (k * Math.PI) / 6);
        const t0 = tilt(),
          p = s.p.clone();
        ski(1.5);
        if (s.lost || s.fall) {
          slid++;
          all++;
          continue;
        }
        all++;
        const mv = Math.hypot(s.p.x - p.x, s.p.z - p.z) > 0.15,
          h = hold();
        if (mv) slid++;
        else {
          stay++;
          if (h && Math.abs(tilt()) > h) {
            bad++;
            ex = ex || `skis tilt ${tilt().toFixed(0)}, slope ${s.slope.toFixed(0)}`;
          }
        }
      }
    o.push(`${n}: ${L.length} spots, moved ${slid}, stayed ${stay}, WRONGLY still ${bad} of ${all} ${ex}`);
  }
  // put back after a crash, and at every start: across the hill, sitting where it is steep, and there he stays
  {
    let n = 0,
      sat = 0,
      steep = 0,
      far = 0,
      worst = 0,
      go = 0,
      ex = '';
    for (const [lo, hi] of [
      [2, 12],
      [15, 30],
      [30, 45],
    ])
      for (const a of find(lo, hi, false, 8)) {
        n++;
        s.place(a[0], a[1], 0);
        ski(0.05);
        s.safe = [{ x: a[0], z: a[1], yaw: down() + 0.3 * ((n % 5) - 2), mark: { seg: 0, path: 0 } }];
        s.recover();
        const p = s.p.clone();
        ski(0.05);
        if (s.slope > 13) {
          steep++;
          if (s.sit > 0.95) sat++;
        }
        ski(8);
        far = Math.max(far, Math.hypot(s.p.x - p.x, s.p.z - p.z));
        worst = Math.max(worst, Math.abs(tilt()));
        ski(4, { ...none, go: true });
        if (s.speed > 1.5 || s.fall) go++;
        else ex += ` [slope ${s.slope.toFixed(1)} speed ${s.speed.toFixed(1)} lost ${s.lost} held ${s.held}]`;
      }
    o.push(
      `after a crash: ${n} spots, sitting ${sat} of ${steep} steep ones, drifted ${far.toFixed(2)} m in 8 s, skis tilt at most ${worst.toFixed(1)} deg, then off with Go ${go} of ${n}${ex}`,
    );
  }
  for (const k of ['summit', 'ssummit', 'balcony', 'col', 'camp2', 'camp1']) {
    const P = g.PLACES.find(z => z.k === k),
      a = g.along(P.d + (k === 'summit' ? 1 : 0)),
      b = g.along(P.d + 14);
    s.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    const p = s.p.clone();
    ski(6);
    const m = Math.hypot(s.p.x - p.x, s.p.z - p.z),
      t = tilt();
    ski(3, { ...none, go: true });
    const e = wr(Math.atan2(b[0] - a[0], -(b[1] - a[1])) - s.yaw) * deg;
    o.push(
      `start ${k}: slope ${s.slope.toFixed(0)}, moved ${m.toFixed(2)} m by himself, skis tilt ${t.toFixed(1)}, after 3 s of Go ${(s.speed * 3.6).toFixed(0)} km/h, heading ${e.toFixed(0)} deg off the way down`,
    );
  }
  // a short press of Stop, or of back on gentle ground, ends still and across; turning down from there sets him off; pausing a climb does not slide
  {
    const r = [];
    for (const [lo, hi] of [
      [4, 7],
      [8, 13],
      [18, 25],
      [32, 40],
    ]) {
      let n = 0,
        ok = 0,
        off = 0;
      for (const a of find(lo, hi, false, 6)) {
        n++;
        put(a, 0.2);
        s.held = false;
        s.v.set(Math.sin(s.yaw) * 3, 0, -Math.cos(s.yaw) * 3);
        s.speed = 3;
        let i = 0;
        while (!s.held && !s.fall && i++ < 900) s.step(0.011, { ...none, stop: true });
        ski(1.5);
        const p = s.p.clone();
        ski(3);
        if (s.held && Math.abs(tilt()) < 4 && Math.hypot(s.p.x - p.x, s.p.z - p.z) < 0.1) ok++;
        const d = Math.sign(wr(down() - s.yaw)) || 1;
        ski(0.7, { ...none, steer: d });
        ski(1.5);
        if (s.speed > 0.6 || s.fall) off++;
      }
      r.push(`${lo}-${hi} deg: stopped ${ok}/${n}, off again on turning down ${off}/${n}`);
    }
    o.push('Stop: ' + r.join('; '));
  }
  {
    const r = [];
    for (const [lo, hi] of [
      [4, 8],
      [12, 20],
      [25, 35],
    ]) {
      let n = 0,
        ok = 0,
        up = 0;
      for (const a of find(lo, hi, false, 6)) {
        n++;
        put(a, Math.PI / 2);
        for (let i = 0; i < 90; i++) s.step(0.011, { ...none, steer: 1, go: i > 20 });
        const y = s.p.y;
        ski(4, { ...none, go: true });
        if (s.p.y > y + 0.4) up++;
        ski(4);
        const p = s.p.clone();
        ski(3);
        if (Math.hypot(s.p.x - p.x, s.p.z - p.z) < 0.3 && Math.abs(tilt()) < 4) ok++;
        else
          r.push(
            `[slope ${s.slope.toFixed(1)} tilt ${tilt().toFixed(1)} moved ${Math.hypot(s.p.x - p.x, s.p.z - p.z).toFixed(1)} held ${s.held}]`,
          );
      }
      r.push(`${lo}-${hi} deg: climbed ${up}/${n}, stayed when let go ${ok}/${n}`);
    }
    o.push('Climb: ' + r.join('; '));
  }
  {
    const r = [];
    for (const [lo, hi] of [
      [6, 10],
      [18, 25],
      [34, 42],
    ]) {
      let n = 0,
        ok = 0;
      for (const a of find(lo, hi, false, 6)) {
        n++;
        put(a, Math.PI - 0.2);
        s.held = false;
        const f = [Math.sin(s.yaw), -Math.cos(s.yaw)];
        s.v.set(f[0] * 4, Math.tan(s.slope / deg) * 4, f[1] * 4).setLength(4);
        s.speed = 4;
        ski(5);
        if (s.v.x * f[0] + s.v.z * f[1] < -0.5 || s.speed > 2 || s.fall || s.lost) ok++;
        else r.push(`[slope ${s.slope.toFixed(1)} speed ${s.speed.toFixed(1)} held ${s.held} tilt ${tilt().toFixed(1)}]`);
      }
      r.push(`${lo}-${hi} deg ${ok}/${n}`);
    }
    o.push('Runs out of speed going up, then slides back: ' + r.join(', '));
  }
  return o;
}
