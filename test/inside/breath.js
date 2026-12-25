// his breathing: comes up as the opening shot closes in, stops in a fall, comes back when he is put back or gets up
import { face, start } from './helpers.js';

export default async function (g) {
  const sl = ms => new Promise(r => setTimeout(r, ms)),
    A = g.radio.snd,
    s = g.skier,
    o = {};
  let n = 0;
  const p0 = A.play.bind(A);
  A.play = (k, q) => {
    const l = p0(k, q);
    if (l && (k === 'bin' || k === 'bout')) n++;
    return l;
  };
  const lv = () => +A.br.toFixed(2),
    d = new Float32Array(2048);
  let an,
    an0,
    pk = 0;
  const hear = () => {
      if (an0 !== A.lungs) {
        an0 = A.lungs;
        an = A.c.createAnalyser();
        an.fftSize = 2048;
        A.lungs.connect(an);
      }
      an.getFloatTimeDomainData(d);
      for (const x of d) pk = Math.max(pk, Math.abs(x));
    },
    loud = () => {
      const q = pk.toFixed(3);
      pk = 0;
      return q;
    };
  const live = async ms => {
    const e = performance.now() + ms;
    let q = performance.now();
    do {
      await sl(40);
      const w = performance.now();
      g.frame(Math.min(0.25, (w - q) / 1000));
      hear();
      q = w;
    } while (performance.now() < e);
  }; // the game does not run by itself in these tests
  g.shots = true;
  g.cam = 0;
  const pr = g.begin(start('ssummit'));
  while (g.state !== 'intro') await sl(20);
  const L = [];
  n = 0;
  while (g.state === 'intro') {
    L.push(g.shot().t.toFixed(1) + ' s: ' + lv() + ', heard ' + loud() + ', breaths ' + n);
    await live(700);
  }
  await pr;
  g.shots = undefined;
  o.opening = L;
  await live(1500);
  o['playing'] = lv() + ', heard ' + loud();
  const fall = async bad => {
    const R = [];
    s.held = false;
    s.v.set(Math.sin(s.yaw) * 6, 0, -Math.cos(s.yaw) * 6);
    s.speed = 6;
    n = 0;
    const t0 = performance.now();
    s.crash('You fell', bad);
    let c = 0,
      back = 0;
    while (performance.now() - t0 < 16000) {
      const T = ((performance.now() - t0) / 1000).toFixed(1),
        st = s.lost ? 'lost' : s.fall ? (s.downT ? 'lying' : 'falling') : 'up';
      if (!R.length || R[R.length - 1].st !== st) {
        loud();
        R.push({ st, T, late: 0 });
      }
      const e = R[R.length - 1];
      e.now = lv();
      {
        const w = pk;
        if (+T - e.T > 0.8) e.late = Math.max(e.late, w);
        pk = 0;
      }
      R[R.length - 1].breaths = n;
      if (st === 'up') {
        if (!back) back = performance.now();
        if (performance.now() - back > 2500) break;
      }
      await live(60);
    }
    return R.map(
      r => `${r.st} from ${r.T} s: ends at ${r.now}, heard after the first 0.8 s ${r.late.toFixed(3)}, ${r.breaths} breaths so far`,
    );
  };
  o['bad fall'] = await fall(true);
  g.busy = false;
  const a = g.along(9000),
    b = g.along(9014);
  face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  await live(1500);
  o['small fall'] = await fall(false);
  return o;
}
