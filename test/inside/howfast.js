// what is written down of how fast a run was drawn: the average, the slowest few seconds and where they were, and whether it slowed down as it went on
import { howFast, inWords } from '/game/howfast.js';
import { start } from './helpers.js';

export default async function (g) {
  const o = [],
    say = (good, what) => o.push((good ? '' : 'FAILED ') + what);
  const ride = async (secs, ms, each = () => {}) => {
    await g.begin(start('camp2'));
    g.state = 'play';
    g.busy = false;
    for (let t = 0; t < secs;) {
      each(t);
      const raw = ms(t);
      g.clock(raw);
      t += raw / 1000;
    }
    return howFast();
  };
  // five minutes at 20 ms, but 40 ms for ten seconds after two minutes, at 7000 m
  const low = t => t > 120 && t < 130,
    a = await ride(
      300,
      t => (low(t) ? 40 : 20),
      t => ((g.skier.p.y = low(t) ? 7000 : 7500), (g.scale = low(t) ? 0.75 : 1)),
    );
  say(Math.abs(a.average - 49.2) < 0.5, `average ${a.average.toFixed(1)} a second, by the time it took and not picture by picture`);
  say(
    Math.abs(a.slowest.fps - 25) < 0.5 && Math.abs(a.slowest.alt - 7000) < 1,
    `slowest ${a.slowest.fps.toFixed(1)} at ${a.slowest.alt.toFixed(0)} m`,
  );
  say(a.slowest.secs > 118 && a.slowest.secs < 131, `${a.slowest.secs.toFixed(0)} s after he set off`);
  say(
    Math.abs(a.first - 50) < 0.5 && Math.abs(a.last - 50) < 0.5 && a.smallest === 0.75,
    'as fast at the end as at the start, and 75% the smallest size',
  );
  o.push(inWords());
  // a phone that gets hot
  const b = await ride(300, t => 17 + t / 20);
  say(b.first > 50 && b.last < 34, `a hot phone: the first minute ${b.first.toFixed(0)}, the last ${b.last.toFixed(0)}`);
  // he looks at another app for a while, and rests on the pause screen
  const c = await ride(60, t => (t > 30 && t < 30.02 ? 9000 : 20));
  say(Math.abs(c.average - 50) < 0.5, 'time away from the game does not count');
  g.state = 'pause';
  for (let i = 0; i < 300; i++) g.clock(50);
  say(howFast().average === c.average, 'nor does the pause screen');
  g.state = 'menu';
  g.clock(16);
  say(howFast().average === c.average, 'it is still there on the start screen');
  const d = await ride(1, () => 20);
  say(d === null && inWords() === '', 'a new run starts afresh, and says nothing before there is something to say');
  return o.join('\n');
}
