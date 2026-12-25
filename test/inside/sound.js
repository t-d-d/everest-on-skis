// every sound loads, and is heard when it should be: counts what is played on a real run, and how loud each kind of moment is

import { start } from './helpers.js';

export default async function (g) {
  const sleep = ms => new Promise(r => setTimeout(r, ms)),
    S = g.radio.snd;
  await g.begin(start('ssummit'));
  const N = {},
    p0 = S.play.bind(S);
  S.play = (k, o) => {
    const l = p0(k, o);
    if (l) N[k] = (N[k] || 0) + 1;
    return l;
  };
  const c = S.c,
    an = c.createAnalyser();
  an.fftSize = 8192;
  S.fx.connect(an);
  S.blow.connect(an);
  const d = new Float32Array(8192),
    lv = () => {
      an.getFloatTimeDomainData(d);
      let s = 0,
        m = 0;
      for (const x of d) {
        s += x * x;
        m = Math.max(m, Math.abs(x));
      }
      return [s / 8192, m];
    };
  const base = {
      gust: 0.5,
      speed: 0,
      slip: 0,
      edge: 0,
      air: false,
      rock: 0,
      alt: 8700,
      high: 1,
      exert: 0.3,
      cloud: 0,
      held: false,
      reveal: 0.3,
      inside: false,
      ice: false,
    },
    R = {};
  g.radio.on = false;
  g.manual = true;
  const say = async (n, ms, o, hits = []) => {
    for (const k in N) delete N[k];
    const t0 = performance.now();
    let a = 0,
      m = 0,
      q = 0;
    while (performance.now() - t0 < ms) {
      const t = performance.now() - t0;
      S.update({ ...base, ...(typeof o === 'function' ? o(t / 1000) : o) });
      while (hits.length && hits[0][0] < t) {
        const h = hits.shift();
        S.hit(h[1], h[2]);
      }
      await sleep(30);
      const [x, y] = lv();
      a += x;
      m = Math.max(m, y);
      q++;
    }
    R[n] =
      Math.round(10 * Math.log10(a / q + 1e-12)) +
      ' dB, peak ' +
      m.toFixed(2) +
      ', ' +
      Object.entries(N)
        .map(e => e.join(' '))
        .join(', ');
  };
  await say('standing', 4500, { held: true });
  await say('skiing', 3000, { speed: 12 });
  await say('turns', 4000, t => ({ speed: 14, slip: t % 2 < 0.7 ? 4 : 0, edge: t % 2 < 0.7 ? 1.5 : 0 }));
  await say('hard stop', 2500, t => ({ stop: true, speed: Math.max(0, 14 - t * 8), slip: t < 1.6 ? 6 : 0, edge: t < 1.6 ? 3 : 0 }));
  await say('over rock', 2500, { speed: 6, rock: 1 }, [
    [200, 'stone', 0.5],
    [600, 'chatter', 0.6],
    [900, 'stone', 0.9],
  ]);
  await say('crust that holds', 3000, { speed: 12, crust: 1 }, [
    [1200, 'creak', 0.35],
    [1900, 'creak', 0.75],
  ]);
  await say('crust that breaks', 3000, { speed: 9, soft: 0.6, slip: 2 }, [
    [200, 'crust', 0.9],
    [900, 'plate', 0.7],
    [1300, 'plate', 0.7],
    [1700, 'plate', 0.7],
  ]);
  await say('a fall', 4000, { held: true, exert: 1 }, [
    [100, 'thud', 0.9],
    [500, 'clack', 1],
    [900, 'snap', 1],
    [1000, 'rock', 1],
    [1200, 'crunch', 1],
    [2400, 'thud', 0.3],
  ]);
  await say('low and slow', 3500, { alt: 5300, high: 0, held: true, exert: 0 });
  S.next.ice = 0;
  await say('icefall', 3000, { alt: 5700, high: 0, held: true, ice: true, exert: 0 });
  S.rumble();
  await say('avalanche', 4000, { alt: 6000, high: 0, held: true, exert: 0 });
  let M = 0;
  const n0 = S.note.bind(S);
  S.note = (b, t, v, r) => {
    M++;
    n0(b, t, v, r);
  };
  const m0 = S.ch;
  S.nextM = S.nextP = 0;
  await say('music', 2600, { alt: 5300, high: 0, held: true, exert: 0, reveal: 0.6 });
  const score = {
    chords: S.ch - m0,
    notes: M,
    singles: S.notes?.length,
    kept: [...S.tunes.keys()],
    secs: S.tune(S.ch)?.map(b => +b.duration.toFixed(1)),
  };
  return { score, failed: !!S.failed, state: c.state, beds: Object.keys(S.bed || {}), ...R };
}
