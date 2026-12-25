// the browser takes the sound away in every way we know of: does it come back by itself, and how soon? A pause must still be silent

import { start } from './helpers.js';

export default async function (g) {
  const sleep = ms => new Promise(r => setTimeout(r, ms)),
    S = g.radio.snd,
    R = {};
  await g.begin(start('ssummit'));
  g.manual = false;
  g.radio.on = false;
  await sleep(1500);
  const heard = async () => {
    const c = S.c;
    if (c.state !== 'running') {
      await sleep(100);
      return false;
    }
    const an = c.createAnalyser(),
      d = new Float32Array(2048);
    an.fftSize = 2048;
    const o = S.lim || S.master;
    o.connect(an);
    const t = c.currentTime;
    await sleep(180);
    an.getFloatTimeDomainData(d);
    o.disconnect(an);
    return (
      S.c === c &&
      Object.getOwnPropertyDescriptor(c, 'currentTime') === undefined &&
      c.currentTime > t &&
      d.every(Number.isFinite) &&
      d.some(x => Math.abs(x) > 1e-6)
    );
  };
  R.before = await heard();
  const lose = async (n, f, max = 9000) => {
    const c = S.c;
    S.wait = 5;
    f(c);
    await sleep(150);
    const gone = !(await heard()),
      t0 = performance.now();
    while (performance.now() - t0 < max)
      if (await heard()) {
        R[n] =
          (gone ? 'lost, ' : 'NOT LOST, ') +
          'back after ' +
          ((performance.now() - t0) / 1000).toFixed(1) +
          ' s, ' +
          (S.c === c ? 'same way out' : 'new way out');
        return await sleep(300);
      }
    R[n] = 'STILL SILENT after ' + max / 1000 + ' s';
  };
  await lose('stopped by the browser', c => c.suspend());
  await lose('stopped, and will not start again', c => {
    c.suspend();
    c.resume = () => new Promise(() => {});
  });
  await lose('says it runs, but its clock stands', c => {
    c.suspend();
    Object.defineProperty(c, 'state', { value: 'running' });
    Object.defineProperty(c, 'currentTime', { value: c.currentTime });
  });
  await lose('closed', c => c.close());
  await lose('broken numbers', c => {
    const b = c.createBuffer(1, 4410, 44100),
      s = c.createBufferSource();
    b.getChannelData(0).fill(NaN);
    s.buffer = b;
    s.loop = true;
    s.connect(S.lim || S.master);
    s.start();
  });
  await lose('nothing comes out', c => {
    S.master.gain.cancelScheduledValues(0);
    S.master.disconnect();
  });
  document.getElementById('bpause').click();
  await sleep(1500);
  R.paused = S.c.state;
  const c0 = S.c;
  document.getElementById('resume').click();
  await sleep(700);
  R['after a pause'] = [await heard(), S.c !== c0, c0.state];
  g.radio.on = true;
  g.radio.say(['c12'], true);
  await sleep(60);
  const v = S.c.createAnalyser(),
    vd = new Float32Array(2048);
  S.vox.connect(v);
  let m = 0;
  for (let i = 0; i < 20; i++) {
    await sleep(50);
    v.getFloatTimeDomainData(vd);
    m = Math.max(m, ...vd);
  }
  R['radio on the new way out'] = +m.toFixed(2);
  let news = 0,
    a0 = S.again.bind(S);
  S.again = () => {
    news++;
    a0();
  };
  g.radio.on = false;
  await sleep(9000);
  R['needless new ones in 9 s'] = news;
  const t0 = performance.now();
  a0();
  R['a new one takes ms'] = Math.round(performance.now() - t0);
  return R;
}
