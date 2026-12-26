// The super rare surprises: how rare, that each one comes, that none of them ever hurts him, and that he skis on afterwards
import { go } from './helpers.js';
export default async function (g, values) {
  const { bring, now, throwDice, ODDS, KINDS } = await import(new URL('/game/surprise.js', location.href).href),
    { NOISES } = await import(new URL('/game/noises.js', location.href).href),
    s = g.skier,
    out = [];
  const ok = (what, good, more = '') => out.push(`${good ? 'ok  ' : 'FAILED '} ${what} ${more}`),
    end = g.PLACES.at(-1).d;
  g.tilt.step = () => {};
  g.scale = 0.1;
  g.resize();
  g.radio.on = false;
  // the dice: a steady stream of numbers, so the answer is the same each time
  {
    let n = 7;
    const r = () => (n = (n * 48271) % 2147483647) / 2147483647,
      c = {};
    for (let i = 0; i < 200000; i++) {
      const k = throwDice(r);
      if (k) c[k] = (c[k] || 0) + 1;
    }
    const all = Object.values(c).reduce((a, b) => a + b, 0);
    ok('about once in 500 jumps', ODDS === 500 && all > 330 && all < 470 && KINDS.every(k => c[k] > 60), JSON.stringify(c));
  }
  for (const k in NOISES) {
    const d = NOISES[k](22050);
    let m = 0,
      e = 0;
    for (const x of d) {
      m = Math.max(m, Math.abs(x));
      e += x * x;
    }
    ok(`the sound of ${k}`, m > 0.4 && m <= 1 && e / d.length > 1e-4 && d.every(Number.isFinite), `${(d.length / 22050).toFixed(1)} s`);
  }
  const cams = [0, 3, 1, 2],
    kinds = values.kind ? [values.kind] : KINDS;
  for (const kind of kinds) {
    const got = { came: 0, tried: 0, fell: 0, lost: 0, hot: 0, longest: 0, highest: 0, far: 0, near: 99, on: 0 },
      bad = [];
    for (let i = 0; i < (values.n || 14); i++) {
      const d = end * (0.03 + (0.9 * i) / (values.n || 14));
      go(d, false, cams[i % 4], 0);
      s.trick.reset();
      for (const k in g.K) g.K[k] = 0;
      g.K.arrowup = 1;
      got.tried++;
      let came = false,
        up = 0,
        x = 0,
        z = 0;
      bring(kind);
      for (let j = 0; j < 60 * 26; j++) {
        g.busy = false;
        if (s.lost || s.fall) {
          if (came) bad.push(`${Math.round(d)}: ${s.why || s.lost} ${s.taken?.kind}`);
          break;
        }
        if (g.home || g.there) break;
        if (!came && j > 60 * 6) break;
        g.K.arrowup = s.speed < 9 ? 1 : 0;
        if (!came && j % 50 === 30 && !s.air) s.hop();
        g.sim(1 / 60);
        if (j % 6 === 0) {
          s.pose(false);
          if (![s.p.x, s.p.y, s.v.x, s.g.quaternion.x, g.cam3.position.x].every(Number.isFinite)) {
            bad.push('not a number');
            break;
          }
        }
        const n = now(),
          is = kind === 'fart' ? n.cloud : n[kind];
        if (is && !came) {
          came = true;
          x = s.p.x;
          z = s.p.z;
        }
        if (n.boarder) {
          got.sky = (got.sky || 0) + (n.boarder.sky ? 1 : 0);
          got.all = (got.all || 0) + 1;
        }
        if (kind === 'boarder' && n.boarder) got.near = Math.min(got.near, n.boarder.p.distanceTo(s.p));
        if (came) {
          if (s.taken || s.air) {
            up += 1 / 60;
            got.highest = Math.max(got.highest, s.p.y - g.height(s.p.x, s.p.z, 1));
            got.far = Math.max(got.far, Math.hypot(s.p.x - x, s.p.z - z));
          } else if (kind !== 'boarder' && up > 0.3) {
            up += 100;
            break;
          }
          if (kind === 'boarder' && !n.boarder) break;
        }
      }
      if (came) {
        got.came++;
        got.longest = Math.max(got.longest, up % 100);
        let still = 0;
        for (let j = 0; j < 45; j++) {
          g.busy = false;
          g.sim(1 / 60);
          if (s.fall || s.lost) {
            bad.push(`${Math.round(d)}: just after, ${s.why || s.lost}`);
            break;
          }
          still++;
        }
        if (still === 45) got.on++;
      }
      bring('');
    }
    const r = x => +x.toFixed(1);
    ok(`${kind} comes`, got.came >= got.tried * 0.4, `${got.came} of ${got.tried}`);
    if (kind !== 'boarder') ok('and he skis on', got.on === got.came, `${got.on}, ${bad.join('; ')}`);
    if (kind === 'boarder')
      ok(
        'close, but never into him',
        got.near > 2.5 && got.near < 12,
        `${r(got.near)} m, in the air ${Math.round((got.sky / got.all) * 100)}% of the time`,
      );
    else ok('off the ground', got.highest > 3, `${r(got.longest)} s, ${r(got.highest)} m up, ${r(got.far)} m along`);
  }
  return out.join('\n');
}
