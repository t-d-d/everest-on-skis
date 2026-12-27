// Sounds nobody recorded: worked out sample by sample, each once, the first time it is wanted. Plain sums, with no game attached
const TAU = Math.PI * 2;
// a filter that rings at one pitch
const ring = (f, q, rate) => {
  const w = (TAU * f) / rate,
    r = Math.exp(-w / 2 / q),
    a = 2 * r * Math.cos(w),
    b = -r * r,
    g = 1 - r;
  let y1 = 0,
    y2 = 0;
  return x => {
    const y = g * x + a * y1 + b * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
};
const loudest = (d, to) => {
  let m = 1e-6;
  for (const x of d) m = Math.max(m, Math.abs(x));
  for (let i = 0; i < d.length; i++) d[i] *= to / m;
  return d;
};
const at = (list, t) => {
  let i = 1;
  while (i < list.length - 1 && t > list[i][0]) i++;
  const [a, x] = list[i - 1],
    [b, y] = list[i];
  return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a)));
}; // a line through [time, value] points
// Let go in one great blast, with a flutter at the end of it. A small phone plays nothing below 200 Hz, so most of it is above that
function fart(rate, long, echo) {
  const n = Math.floor(rate * (long + (echo ? 2 : 0.05))),
    d = new Float32Array(n),
    rs = [ring(210, 3, rate), ring(430, 4, rate), ring(820, 5, rate), ring(1500, 4, rate)],
    ws = [0.7, 1.6, 1.8, 1.1],
    pitch = [
      [0, 62],
      [0.12, 118],
      [0.4, 96],
      [0.72, 74],
      [1, 40],
    ],
    loud = [
      [0, 0],
      [0.02, 1],
      [0.5, 0.85],
      [0.8, 0.6],
      [0.97, 0.4],
      [1, 0],
    ];
  let ph = 1,
    shut = 0.5,
    low = 0,
    f = 60;
  for (let i = 0; i < Math.floor(long * rate); i++) {
    const t = i / rate / long;
    if (ph >= 1) {
      ph -= 1;
      f = at(pitch, t) * (0.8 + Math.random() * 0.4);
      shut = t > 0.6 && Math.random() < 0.28 ? 0.06 : 0.75 + Math.random() * 0.5; // it splutters as it runs out
    }
    ph += f / rate;
    const flap = Math.exp(-ph * 5) * Math.min(1, ph * 30) * shut,
      x = (flap * (1 + 0.7 * (Math.random() * 2 - 1)) - 0.12 * shut) * at(loud, t);
    let y = 0;
    rs.forEach((r, k) => (y += r(x) * ws[k]));
    low += (y - low) * ((TAU * 330) / rate);
    d[i] = Math.tanh((y - low * 0.92) * 16);
  }
  // and the mountains say it again, duller each time
  if (echo)
    for (const [s, v] of [
      [0.62, 0.3],
      [1.25, 0.13],
    ]) {
      const o = Math.floor(s * rate),
        src = d.slice(0, Math.floor(long * rate));
      let lo = 0;
      for (let i = 0; i < src.length && i + o < n; i++) d[i + o] += (lo += (src[i] - lo) * 0.12) * v * 2;
    }
  return loudest(d, 0.95);
}
// a big bird: two falling, rasping whistles
function scream(rate) {
  const d = new Float32Array(Math.floor(rate * 1.5));
  let ph = 0,
    n = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / rate,
      k = t < 0.5 ? t / 0.5 : (t - 0.55) / 0.9;
    if (k < 0 || k > 1) continue;
    ph += (2900 - 1300 * k * k + 160 * Math.sin(t * TAU * 27) * k) / rate;
    n += (Math.random() * 2 - 1 - n) * 0.5;
    d[i] = (Math.sin(ph * TAU) + 0.4 * Math.sin(ph * 2 * TAU) + n * 0.5) * Math.min(1, k * 14) * (1 - k) ** 0.7;
  }
  return loudest(d, 0.6);
}
// air pushed aside: a wing beat, or a board going by
function whoosh(rate, long, low, high) {
  const d = new Float32Array(Math.floor(rate * long));
  let a = 0,
    b = 0;
  for (let i = 0; i < d.length; i++) {
    const k = i / d.length,
      s = Math.sin(k * Math.PI),
      w = Math.random() * 2 - 1,
      f = low + (high - low) * s;
    a += (w - a) * Math.min(1, (TAU * f) / rate);
    b += (a - b) * Math.min(1, (TAU * low) / 2 / rate);
    d[i] = (a - b) * s * s;
  }
  return loudest(d, 0.8);
}
// going into water: a slap, the spray, and a few bubbles
function splash(rate) {
  const d = new Float32Array(Math.floor(rate * 0.95)),
    lo = ring(240, 1.2, rate),
    hi = ring(1500, 0.8, rate),
    drops = Array.from({ length: 12 }, () => [0.12 + Math.random() * 0.65, 380 + Math.random() * 900, 0.3 + Math.random() * 0.7]);
  for (let i = 0; i < d.length; i++) {
    const t = i / rate,
      w = Math.random() * 2 - 1;
    d[i] = lo(w) * 5 * Math.exp(-t * 13) + hi(w) * 3 * Math.min(1, t * 25) * Math.exp(-t * 5.5);
    for (const [a, f, v] of drops)
      if (t > a && t < a + 0.06) d[i] += 0.12 * v * Math.sin(TAU * f * (1 + (t - a) * 6) * (t - a)) * Math.sin(((t - a) / 0.06) * Math.PI);
  }
  return loudest(d, 0.85);
}
// a small stream over stones: a low murmur, and bubbles of every size. The end runs on into the beginning, so it can go round for ever
function brook(rate, long = 7) {
  const n = Math.floor(rate * long),
    d = new Float32Array(n),
    m = Math.floor(rate * 0.3),
    lo = ring(420, 0.7, rate),
    hi = ring(1300, 0.6, rate),
    hush = new Float32Array(n + m);
  for (let i = 0; i < n + m; i++) {
    const w = Math.random() * 2 - 1;
    hush[i] = lo(w) * 1.6 + hi(w) * 0.7;
  }
  for (let i = 0; i < n; i++) d[i] = i < m ? hush[i] * Math.sqrt(i / m) + hush[n + i] * Math.sqrt(1 - i / m) : hush[i];
  loudest(d, 0.3);
  for (let k = 0; k < long * 75; k++) {
    const f = 330 * 2 ** (Math.random() ** 1.3 * 2.6),
      l = Math.floor(rate * (0.012 + (9 / f) * (0.6 + Math.random()))),
      from = Math.floor(Math.random() * n),
      v = 0.05 + 0.2 * Math.random() ** 3,
      up = 0.1 + Math.random() * 0.5;
    let a = 0;
    for (let i = 0; i < l; i++) {
      const t = i / l;
      a += (TAU * f * (1 + up * t)) / rate; // a bubble's note rises as it closes
      d[(from + i) % n] += v * Math.sin(a) * Math.min(1, t * 12) * (1 - t) ** 2;
    }
  }
  return loudest(d, 0.8);
}
// an umbrella opening: a snap, then taut cloth
function pop(rate) {
  const d = new Float32Array(Math.floor(rate * 0.35)),
    r = ring(170, 6, rate),
    c = ring(1100, 2, rate);
  for (let i = 0; i < d.length; i++) {
    const t = i / rate,
      x = (Math.random() * 2 - 1) * (Math.exp(-t * 90) + 0.12 * Math.exp(-t * 14));
    d[i] = r(x) * 3 + c(x) * 6;
  }
  return loudest(d, 0.9);
}
// a steam whistle: three pipes that wind up to their note, with the hiss of the steam in them
function whistle(rate) {
  const d = new Float32Array(Math.floor(rate * 2.4)),
    pipes = [622, 784, 932],
    ph = [0, 0.3, 0.6];
  let lo = 0,
    hi = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / rate,
      long = t < 0.42 ? t / 0.36 : (t - 0.5) / 1.1, // a short one and a long one
      k = Math.max(0, Math.min(1, long)),
      l = long > 0 && long < 1 ? Math.min(1, k * 9) * Math.min(1, (1 - k) * 7) : 0,
      w = Math.random() * 2 - 1;
    lo += (w - lo) * 0.45;
    hi += (lo - hi) * 0.12;
    let y = (lo - hi) * 0.5;
    pipes.forEach((f, j) => {
      ph[j] += (f * (0.955 + 0.045 * Math.min(1, k * 8)) * (1 + 0.004 * Math.sin(t * 41 + j))) / rate;
      y += (Math.sin(ph[j] * TAU) + 0.35 * Math.sin(ph[j] * 2 * TAU) + 0.12 * Math.sin(ph[j] * 3 * TAU)) * 0.5;
    });
    d[i] = y * l;
  }
  for (const [s, v] of [
    [0.41, 0.22],
    [0.83, 0.1],
  ])
    for (let i = d.length - 1, o = Math.floor(s * rate); i >= o; i--) d[i] += d[i - o] * v; // off the hill
  return loudest(d, 0.8);
}
// one beat of a small steam engine
function chuff(rate, long, low) {
  const d = new Float32Array(Math.floor(rate * long)),
    r = ring(low, 1.4, rate),
    s = ring(low * 3.1, 1.2, rate);
  let a = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / rate,
      w = Math.random() * 2 - 1;
    a += (w - a) * 0.5;
    d[i] = (r(a) * 4 + s(a) * 3 + a * 0.25) * Math.min(1, t * 70) * Math.exp((-t * 7) / long) * (1 - i / d.length);
  }
  return loudest(d, 0.8);
}
export const NOISES = {
  whistle,
  chuff: r => chuff(r, 0.38, 260),
  hiss: r => whoosh(r, 0.9, 1800, 5200),
  fart: r => fart(r, 1.7, true),
  toot: r => fart(r, 0.28, false),
  scream,
  flap: r => whoosh(r, 0.34, 120, 900),
  swish: r => whoosh(r, 1.1, 500, 5200),
  pop,
  splash,
  brook,
};
