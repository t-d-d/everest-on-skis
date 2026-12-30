// His speed is heard: skiing straight, every 10 km/h more is louder, from standing to flat out, and at one speed what is heard does not come and go at the pace of a stroke or a stride. Worked out by the game's own sound code without playing it, so it takes no time and is the same every time
const RATE = 44100,
  base = {
    gust: 0.4,
    scrapes: 0,
    air: false,
    rock: 0,
    high: 0.3,
    hard: 0,
    exert: 0.2,
    cloud: 0,
    held: false,
    reveal: 0.3,
    inside: true,
    breath: 0,
  };

export default async function (g) {
  const { Sound } = await import('/game/audio.js'),
    { snd } = g.radio,
    o = [],
    ok = (good, t) => o.push((good ? 'ok   ' : 'FAILED ') + t),
    own = Math.random;
  while (!snd.bk && !snd.failed) await new Promise(r => setTimeout(r, 50));
  const play = async (secs, of) => {
    let n = 777;
    Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const c = new OfflineAudioContext(1, RATE * secs, RATE),
      s = new Sound();
    Object.defineProperty(c, 'state', { get: () => 'running' });
    Object.assign(s, { ix: snd.ix, bk: snd.bk, music: 0 });
    s.start(c);
    s.beds();
    for (let t = 0; t < secs; t += 1 / 30)
      c.suspend(t).then(() => {
        s.update({ ...base, ...of });
        OfflineAudioContext.prototype.resume.call(c);
      });
    const a = (await c.startRendering()).getChannelData(0).slice(RATE);
    Math.random = own;
    // what an ear makes of it: the lowest is hardly heard
    for (let i = a.length - 1; i > 0; i--) a[i] -= 0.95 * a[i - 1];
    return a;
  };
  const power = (a, i = 0, n = a.length) => {
    let q = 0;
    for (let k = i; k < i + n; k++) q += a[k] * a[k];
    return q / n;
  };
  const V = [10, 20, 30, 40, 50, 60, 70, 80, 95],
    L = [];
  let peak = 0;
  for (const v of V) {
    const a = await play(4, { speed: v / 3.6 });
    peak = a.reduce((m, x) => Math.max(m, Math.abs(x)), peak);
    L.push(10 * Math.log10(power(a)));
  }
  const least = Math.min(...L.slice(1).map((l, i) => l - L[i]));
  ok(
    least > 0.8,
    `louder with every 10 km/h: ${L.map((l, i) => `${V[i]}: ${l.toFixed(1)}`).join(', ')} dB, at least ${least.toFixed(1)} more each time`,
  );
  ok(peak < 0.99, `and never so loud that it breaks up: ${peak.toFixed(2)}`);
  for (const [what, of] of [
    ['on snow', { speed: 14 }],
    ['skidding', { speed: 12, scrapes: 0.7 }],
    ['over rock', { speed: 6, rock: 1 }],
  ]) {
    const a = await play(13, of),
      n = RATE / 20,
      e = [];
    for (let i = 0; i + n <= a.length; i += n) e.push(Math.sqrt(power(a, i, n)));
    const m = e.reduce((x, y) => x + y) / e.length;
    // how much of it swings 0.4 to 2.5 times a second
    let q = 0,
      w2 = 0;
    const w = e.map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / e.length));
    w.forEach(x => (w2 += x * x));
    for (let f = Math.ceil(0.4 * e.length * 0.05); f <= 2.5 * e.length * 0.05; f++) {
      let c = 0,
        s = 0;
      e.forEach((x, i) => {
        c += (x / m - 1) * w[i] * Math.cos((2 * Math.PI * f * i) / e.length);
        s += (x / m - 1) * w[i] * Math.sin((2 * Math.PI * f * i) / e.length);
      });
      q += c * c + s * s;
    }
    const pace = 100 * Math.sqrt((2 * q) / w2 / e.length);
    ok(pace < 8, `${what}, at one speed, it swings ${pace.toFixed(1)}% at the pace of a stroke. Plain noise does 3`);
  }
  return o;
}
