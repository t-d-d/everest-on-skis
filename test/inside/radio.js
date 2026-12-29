export default async function (g) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await g.begin('summit');
  const R = g.radio,
    S = R.snd,
    c = S.c;
  const mk = n => {
      const a = c.createAnalyser();
      a.fftSize = 16384;
      n.connect(a);
      return a;
    },
    V = mk(S.vox),
    B = mk(S.master);
  const lv = a => {
    const d = new Float32Array(16384);
    a.getFloatTimeDomainData(d);
    let s = 0;
    for (const x of d) s += x * x;
    return s / 16384;
  };
  const dB = x => Math.round(10 * Math.log10(x + 1e-12));
  const run2 = async (ms, speed) => {
    let v = 0,
      b = 0,
      n = 0,
      t0 = performance.now(),
      last = t0;
    while (performance.now() - t0 < ms) {
      await sleep(40);
      const t = performance.now();
      R.tick((t - last) / 1000);
      last = t;
      S.update({
        speed,
        slip: speed ? 2 : 0,
        edge: 1,
        air: false,
        rock: 0,
        alt: 8800,
        high: 1,
        exert: 0.6,
        cloud: 0.5,
        held: !speed,
        reveal: 0.8,
        inside: true,
      });
      v += lv(V);
      b += lv(B);
      n++;
    }
    return { voice: dB(v / n), rest: dB(b / n) };
  };
  const tell = () => {
    const x = R.direction(g.skier);
    R.say([x.c, x.dist], true);
  };
  const out = { buf: !!R.buf, failed: !!R.failed, first: await run2(5000, 0) };
  R.stop();
  out.quiet = await run2(2500, 0);
  tell();
  out.still = await run2(3500, 0);
  R.stop();
  await run2(1500, 22);
  out.fastQuiet = await run2(2000, 22);
  tell();
  out.fast = await run2(3500, 22);
  out.pass = [out.first, out.still, out.fast].every(x => x.voice > x.rest + 8);
  return out;
}
