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
export const NOISES = {
  fart: r => fart(r, 1.7, true),
  toot: r => fart(r, 0.28, false),
  scream,
  flap: r => whoosh(r, 0.34, 120, 900),
  swish: r => whoosh(r, 1.1, 500, 5200),
  pop,
};
