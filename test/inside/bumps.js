// how much of the snow's up and down reaches his hips and his head, and what a landing does to him. Heights are measured square to the slope, against their own average over .7 s, taken twice so that a steady curve does not count; jolts are up and down speeding up, 1 g = 9.81

export default async function (g) {
  {
    const c = g.T.nc;
    for (let k = 3; k < c.length; k += 4) c[k] = 0;
  } // no crust: that has its own test
  const P = g.PLACES,
    s = g.skier,
    o = [],
    wr = a => Math.atan2(Math.sin(a), Math.cos(a)),
    inp = { steer: 0, go: true, back: 0, stop: false },
    V = new s.p.constructor(),
    dt = 1 / 60;
  let sum = 0,
    kn = [180, 0],
    gap = 0,
    shin = 0,
    hc = 0;
  const ax = m => new V.constructor(0, 1, 0).applyQuaternion(m.quaternion),
    chk = () => {
      s.legs.forEach((l, i) => {
        const k = 180 - ax(l[0]).angleTo(ax(l[1])) * 57.3;
        kn = [Math.min(kn[0], k), Math.max(kn[1], k)];
        const f = new V.constructor(0, 0.28, 0.045).applyEuler(s.skis[i].rotation).add(s.skis[i].position);
        gap = Math.max(gap, l[1].position.clone().addScaledVector(ax(l[1]), 0.17).distanceTo(f));
        shin = Math.max(shin, ax(l[1]).angleTo(new V.constructor(0, -1, 0).applyEuler(s.skis[i].rotation)) * 57.3);
      });
      s.head.getWorldPosition(V);
      hc = Math.max(hc, s.headPos().distanceTo(V));
    };
  const flat = q =>
      q.slice(20, -20).map((y, i) => {
        let t = 0;
        for (let j = 0; j < 41; j++) t += q[i + j];
        return y - t / 41;
      }),
    rms = q => {
      const f = flat(flat(q));
      return f.length > 9 ? Math.sqrt(f.reduce((a, b) => a + b * b, 0) / f.length) * 100 : 0;
    },
    jolt = q => {
      let m = 0;
      for (let i = 1; i < q.length - 1; i++) m += ((q[i + 1] - 2 * q[i] + q[i - 1]) * 3600) ** 2;
      return Math.sqrt(m / (q.length - 2)) / 9.81;
    };
  for (const [n, D] of [
    ['South Summit', P[2].d],
    ['Balcony', P[3].d + 20],
    ['Lhotse Face', P[5].d - 1200],
    ['Camp 2', P[6].d + 20],
  ])
    for (const v0 of [8, 14, 19]) {
      window.__seed(77);
      inp.steer = inp.back = 0;
      const y = [],
        hy = [],
        hd = [],
        pit = [];
      let air = 0,
        N = 0,
        jerk = 0,
        lh = 0,
        land = [],
        was = 0;
      const a = g.along(D),
        b = g.along(D + 14);
      s.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
      s.held = false;
      s.v.set(Math.sin(s.yaw) * v0, 0, -Math.cos(s.yaw) * v0);
      s.speed = v0;
      for (let i = 0; i < 480; i++) {
        const pr = g.progress(s.p.x, s.p.z),
          c = g.along(pr.d + 14 + s.speed);
        inp.steer += (Math.max(-1, Math.min(1, wr(Math.atan2(c[0] - s.p.x, -(c[1] - s.p.z)) - s.yaw) * 1.2)) - inp.steer) * 0.1;
        inp.go = false;
        inp.back += (Math.max(0, Math.min(0.8, (s.speed - v0) * 0.5)) - inp.back) * 0.1;
        if (s.speed < v0 && !s.air) s.v.multiplyScalar(1.004);
        for (let k = 0; k < 2; k++) if (!s.rag && !s.lost) s.step(dt / 2, inp);
        if (s.rag || s.lost) break;
        s.pose();
        N++;
        air += s.air > 0.05;
        s.hip.getWorldPosition(V);
        y.push(s.p.y);
        hy.push(V.y);
        s.head.getWorldPosition(V);
        hd.push(V.y);
        chk();
        if (was > 0.05 && !s.air) land.push(s.landed);
        was = s.air;
      }
      sum += s.p.x + s.p.z;
      o.push(
        `${n} ${(v0 * 3.6) | 0} km/h: skis ${rms(y).toFixed(1)} cm, hips ${rms(hy).toFixed(1)}, head ${rms(hd).toFixed(1)} | jolts: skis ${jolt(y).toFixed(2)} g, head ${jolt(hd).toFixed(2)} | in the air ${((air / N) * 100).toFixed(0)}%, landings ${land.length}, ran ${(N / 60).toFixed(1)} s`,
      );
    }
  // one landing, watched: dropped onto a slope at Camp 2
  for (const h of [0.1, 0.4, 1.2, 2.5]) {
    const a = g.along(P[6].d + 60),
      b = g.along(P[6].d + 74);
    s.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    s.held = false;
    for (let i = 0; i < 60; i++) {
      s.held = false;
      s.v.set(Math.sin(s.yaw) * 9, 0, -Math.cos(s.yaw) * 9);
      s.step(1 / 60, { steer: 0, go: false, back: 0, stop: false });
      s.pose();
    }
    const q = () => {
      s.pose();
      const w = s.hip.position.y;
      s.torso.updateMatrix();
      V.set(0, 1, 0).applyQuaternion(s.torso.quaternion);
      const k = s.legs[0].knee,
        H = s.hip.position;
      return [w, Math.atan2(-V.z, V.y) * 57.3, s.arms.map(a => a[2].position.y - H.y).reduce((x, y) => x + y) / 2];
    };
    const r = q();
    chk();
    s.p.y += h;
    s.v.y = 0;
    s.air = dt;
    let hitV = 0,
      lo = 9,
      lt = 0,
      be = -99,
      bt = 0,
      ha = -9,
      back = 0,
      t = 0,
      ld = 0,
      step = 0,
      pw = 0;
    for (let i = 0; i < 150 && !s.rag; i++) {
      s.step(dt, { steer: 0, go: false, back: 0, stop: false });
      if (s.rag) break;
      const w = q();
      chk();
      if (!ld && !s.air) {
        ld = 1;
        hitV = s.landed;
        t = 0;
        pw = w[0];
      }
      if (ld) {
        t += dt;
        step = Math.max(step, Math.abs(w[0] - pw));
        pw = w[0];
        if (w[0] < lo) {
          lo = w[0];
          lt = t;
        }
        if (w[1] > be) {
          be = w[1];
          bt = t;
        }
        ha = Math.max(ha, w[2] - r[2]);
        if (Math.abs(w[0] - r[0]) > 0.04 || Math.abs(w[1] - r[1]) > 4) back = t;
      }
    }
    o.push(
      s.rag
        ? `dropped ${h} m: fell`
        : `dropped ${h} m, landing at ${hitV.toFixed(1)} m/s: hips ${((r[0] - lo) * 100).toFixed(0)} cm lower after ${lt.toFixed(2)} s, at most ${(step * 100).toFixed(0)} cm in one frame; back bends ${(be - r[1]).toFixed(0)} deg more after ${bt.toFixed(2)} s, hands up ${(ha * 100).toFixed(0)} cm, settled after ${back.toFixed(2)} s`,
    );
  }
  o.push(
    `knees ${kn.map(x => x.toFixed(0)).join('-')} deg, boots off the shins by ${(gap * 100).toFixed(1)} cm, shins at most ${shin.toFixed(0)} deg from square to the skis, helmet camera within ${(hc * 100).toFixed(0)} cm of his head`,
  );
  o.push('where he ended up, for comparing versions: ' + sum.toFixed(6));
  return o.join('\n');
}
