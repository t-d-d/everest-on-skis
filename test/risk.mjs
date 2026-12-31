// How likely he is to fall in the next 100 m, by how fast he goes and how steep it is.
// node test/risk.mjs: what must be true of it. node test/risk.mjs [snow] [rough] [runs for each] [slopes] [speeds, km/h]: a table of it
// He makes easy, linked turns and is held at that speed, each time on another piece of the hill. Prints the share of runs in which he falls, in %
import { spawn } from 'node:child_process';
import { ski, PLAY, LUMPS, SNOW } from './ski.mjs';
import { BALANCE } from '../game/balance.js';
import { limits, Risky } from '../game/risky.js';
PLAY.eases = false;
const dice = seed => () => ((seed = (seed + 0x6d2b79f5) | 0), (Math.imul(seed ^ (seed >>> 15), 1 | seed) >>> 0) / 4294967296);
// how: what his thumb does, by t. Gives back how many of n runs end in a fall, and why
export function risk({ slope, snow = {}, kmh, n = 200, waves = 1, hard = [0.25, 0.6], seed = 1, seen }) {
  const R = dice(seed * 1009 + slope * 31 + kmh),
    v = kmh / 3.6,
    why = {};
  let fell = 0;
  for (let i = 0; i < n; i++) {
    const ph = R() * 6.3,
      w = 0.9 + R() * 0.6,
      am = hard[0] + R() * (hard[1] - hard[0]);
    const r = ski(
      {
        slope,
        snow: { waves, ...snow },
        v,
        off: R() * 20 - 10,
        from: [R() * 4000, R() * 4000],
        thumb: t => [Math.sin(t * w + ph) * am, 0],
        secs: 100 / v,
      },
      { hz: 90, seen: o => (seen?.(o, i), !o.s.fall && o.s.speed > 1 && o.s.v.setLength(v)) },
    );
    fell += r.fell;
    if (r.fell) why[r.why] = (why[r.why] ?? 0) + 1;
  }
  return { share: fell / n, why };
}

let failed = 0;
const say = (good, text) => {
    if (!good) failed++;
    console.log((good ? 'ok   ' : 'FAIL ') + text);
  },
  pc = l => l.map(v => (v * 100).toFixed(v < 0.1 ? 1 : 0)).join(', ') + '%',
  up = (l, slack = 0) => l.every((v, i) => !i || v >= l[i - 1] - slack),
  at = (q, l, key = 'kmh') => l.map(v => risk({ slope: 25, snow: { rough: 1 }, ...q, [key]: v }).share);
// Each of these takes a while, so they run side by side
const PARTS = {
  // little by little, and not all at once: what the colours of his speed are to go by
  speed() {
    const V = [30, 40, 50, 60, 70, 80, 90, 100],
      l = at({ n: 400 }, V);
    say(up(l, 0.01) && l[7] > 0.4, `the faster, the likelier he falls in the next 100 m. At 30 to 100 km/h: ${pc(l)}`);
    say(l[0] < 0.005 && l[1] < 0.01, 'at 30 and 40 km/h hardly ever');
    say(l[3] > 0.01 && l[3] < 0.12 && l[4] < 0.25, 'at 60 and 70 now and then');
    const step = Math.max(...l.slice(1).map((v, i) => v - l[i]));
    say(step < 0.4, `there is no speed where it is suddenly too much: 10 km/h more is at most ${pc([step])} more`);
  },
  steep() {
    const l = at({ kmh: 70, n: 500 }, [10, 25, 40, 50], 'slope');
    say(up(l, 0.03) && l[3] > l[0] * 1.3, `the steeper, the likelier, just as fast. At 70 km/h on 10, 25, 40 and 50°: ${pc(l)}`);
    const none = [0, 0.5, 1].map(soft => risk({ slope: 25, snow: { soft, rough: 0 }, kmh: 50, n: 60 }).share);
    say(!Math.max(...none), 'on snow without a bump in it, in easy turns at 50 km/h, never');
  },
  rough() {
    const l = [0.2, 0.6, 1, 1.5].map(rough => risk({ slope: 25, snow: { rough }, kmh: 65, n: 400 }).share);
    say(up(l, 0.01) && l[3] > l[1] * 2, `the rougher, the likelier. At 65 km/h on snow of 0.2, 0.6, 1 and 1.5: ${pc(l)}`);
    const h = [
      [0, 0.01],
      [0.25, 0.5],
      [0.95, 1],
    ].map(hard => risk({ slope: 25, snow: { rough: 1 }, kmh: 65, n: 400, hard }).share);
    say(h[2] > h[0] * 1.3 && h[2] > h[1], `and the harder he turns: straight on, in easy turns and in hard ones ${pc(h)}`);
  },
  coming() {
    // a fall can be seen coming, and most of what looks bad comes right again
    const gone = [],
      best = [];
    let near = 0,
      saved = 0;
    const runs = {};
    risk({
      slope: 25,
      snow: { rough: 1 },
      kmh: 70,
      n: 500,
      seen: ({ t, s }, i) => {
        const r = (runs[i] ??= { t0: 0, near: 0, fell: 0 });
        if (s.fall) return ((r.fell = 1), gone.push(t - (r.t0 || t)));
        if (s.balance.out > 0.6) r.near = 1;
        r.t0 = s.balance.out > 0.6 ? r.t0 || t : 0;
      },
    });
    for (const r of Object.values(runs)) ((near += r.near), (saved += r.near && !r.fell));
    gone.sort((a, b) => a - b);
    say(
      gone.length > 15 && gone[gone.length >> 1] > 0.5,
      `before he falls he is off balance for ${gone[gone.length >> 1].toFixed(2)} s, in one of ten less than ${gone[Math.floor(gone.length / 10)].toFixed(2)}`,
    );
    say(saved / near > 0.4, `of ${near} runs in which it looked bad he saved it in ${pc([saved / near])}`);
  },
  same() {
    // luck, but his own: the same line meets the same bumps
    const q = {
        slope: 15,
        snow: { rough: 1 },
        v: 20,
        off: 3,
        thumb: [
          [0, 0.2, 0],
          [2, -0.2, 0],
        ],
        secs: 5,
      },
      runs = [...Array(60)].map((_, i) => ({ ...q, from: [i * 53, i * 31] })),
      l = runs.map(r => ski(r)),
      m = runs.map(r => ski(r));
    say(
      l.every((a, i) => a.fell === m[i].fell && a.t === m[i].t),
      'the same line over the same snow ends the same way, every time',
    );
    const f = l.reduce((a, r) => a + r.fell, 0);
    say(f > 3 && f < 57, `and another line another way: he falls on ${f} of 60`);
    const hz = [60, 120, 240].map(hz => runs.reduce((a, r) => a + ski(r, { hz }).fell, 0));
    say(Math.max(...hz) - Math.min(...hz) <= 15, `as often on a slow phone: ${hz.join(', ')} of 60 at 60, 120 and 240 steps a second`);
  },
  // the colour of his speed says what it should: skied at the very speeds where it changes, on ground that is not in the table
  colours() {
    const R = dice(77),
      all = [0, 1].map(c => {
        let share = 0;
        const worst = [1, 0];
        for (let i = 0; i < 14; i++) {
          const slope = 8 + R() * 44,
            rough = 0.45 + R() * 1.4,
            p = risk({ slope, snow: { rough }, kmh: limits(slope, rough)[c] * 3.6, n: 220, seed: i + 50 }).share;
          share += p / 14;
          worst[0] = Math.min(worst[0], p);
          worst[1] = Math.max(worst[1], p);
        }
        return [share, worst];
      });
    say(
      all[0][0] > 0.002 && all[0][0] < 0.02 && all[0][1][1] < 0.05,
      `where it turns amber he falls in ${pc([all[0][0]])}, and on one kind of ground or another ${pc(all[0][1])}. It is meant to be 1%. If not: node tools/odds.mjs`,
    );
    say(
      all[1][0] > 0.03 && all[1][0] < 0.08 && all[1][1][0] > 0.01,
      `where it turns red in ${pc([all[1][0]])}, ${pc(all[1][1])}. It is meant to be 5%`,
    );
    // it does not flicker, and is off when he is not skiing
    const r = new Risky(),
      s = { slope: 25, bump: 1, slick: 0, stony: 0 },
      at = v => r.step(0.12, Object.assign(s, { speed: v })),
      [amber, red] = limits(25, 1);
    say(
      at(amber * 0.97) === 0 && at(amber * 1.02) === 1 && at(amber * 0.97) === 1 && at(amber * 0.9) === 0,
      'just at the line it stays as it is',
    );
    say(at(red * 1.02) === 2 && at(red * 0.97) === 2 && at(red * 0.9) === 1, 'and so with red');
    say(
      [{ fall: 1 }, { held: true }, { kit: 1 }].every(q => (at(red * 1.1), new Risky().step(0.12, { ...s, ...q })) === 0),
      'down, standing and on foot it has none',
    );
    const flat = [10, 30, 50].map(a => limits(a, 1)[0]),
      bumpy = [0.4, 1, 1.8].map(b => limits(25, b)[0]);
    say(up(flat.map(v => -v)) && up(bumpy.map(v => -v)), 'the steeper and the rougher, the sooner it turns');
    say(
      limits(25, 1, 1)[0] < amber * 0.6 && limits(25, 1, 1)[1] === red,
      'over ice amber comes much sooner, and red does not: straight on he is safe there',
    );
  },
  // no number in it is so touchy that a little more or less of it makes another game
  touchy() {
    const base = risk({ slope: 25, snow: { rough: 1 }, kmh: 65, n: 300 }).share,
      out = [];
    for (const [o, k] of [
      [BALANCE, 'fore'],
      [BALANCE, 'side'],
      [BALANCE, 'reacts'],
      [BALANCE, 'pulls'],
      [LUMPS.snow, 'high'],
    ]) {
      const was = o[k],
        l = [0.85, 1.15].map(m => ((o[k] = was * m), risk({ slope: 25, snow: { rough: 1 }, kmh: 65, n: 300 }).share));
      o[k] = was;
      out.push([k, l]);
    }
    say(
      out.every(([, l]) => l.every(v => v < base * 3.5 + 0.02)),
      `at 65 km/h it is ${pc([base])}. With 15% less and more of each number: ${out.map(([k, l]) => `${k} ${pc(l)}`).join('; ')}`,
    );
  },
};
if (process.argv[1].endsWith('risk.mjs')) {
  const [part, ...rest] = process.argv.slice(2);
  if (PARTS[part]) {
    PARTS[part]();
    process.exit(failed ? 1 : 0);
  } else if (part) {
    const [rough = 1, n = 200, slopes = '15,25,35,45', speeds = '30,40,50,60,70,80,90,100'] = rest,
      V = speeds.split(',').map(Number),
      all = {};
    console.log(`${part}, rough ${rough}   ${V.map(v => String(v).padStart(5)).join('')} km/h`);
    for (const slope of slopes.split(',').map(Number)) {
      const l = V.map(kmh => {
        const r = risk({ slope, snow: { ...SNOW[part], rough: +rough }, kmh, n: +n });
        for (const k in r.why) all[k] = (all[k] ?? 0) + r.why[k];
        return (r.share * 100).toFixed(r.share < 0.1 ? 1 : 0).padStart(5);
      });
      console.log(`  ${slope}°`.padEnd(part.length + 11 + String(rough).length) + l.join(''));
    }
    console.log('  ' + JSON.stringify(all));
  } else {
    const ends = await Promise.all(
      Object.keys(PARTS).map(
        k =>
          new Promise(done => {
            let text = '';
            const p = spawn(process.execPath, [process.argv[1], k], { stdio: ['ignore', 'pipe', 'inherit'] });
            p.stdout.on('data', d => (text += d));
            p.on('close', code => (process.stdout.write(text), done(code)));
          }),
      ),
    );
    console.log(ends.some(Boolean) ? '\nFAILED' : '\nall hold');
    process.exit(ends.some(Boolean) ? 1 : 0);
  }
}
