// The coloured signs and the badge: one of each kind where it should be, before he gets there and not all the time, and none for someone who finds his own way
import { go } from './helpers.js';
export default async function (g) {
  const { slickAt, crustAt, softAt, rockAt } = await import(new URL('/game/core.js', location.href).href),
    { under, ahead, KINDS } = await import(new URL('/game/signs.js', location.href).href),
    $ = id => document.getElementById(id),
    out = [];
  let bad = 0;
  const ok = (what, good, more = '') => {
    if (!good) bad++;
    out.push(`${good ? 'ok  ' : 'BAD '} ${what} ${more}`);
  };
  const s = g.skier,
    sign = () => (/(^| )on /.test($('sign').className) ? $('sign').className.replace('on ', '') : ''),
    end = g.PLACES.at(-1).d;
  g.tilt.step = () => {};
  g.talk = g.show = true;
  g.radio.on = false;
  // all the way down at 30 km/h: what shows, how long before he is on it, and how much of the time
  const up = {},
    on = {},
    warned = {},
    unwarned = {};
  let n = 0,
    lit = 0,
    last = '',
    seen = {},
    wrong = 0;
  for (let d = 60; d < end - 260; d += end / 60) {
    go(d, false, 1, 0);
    for (const k in g.K) g.K[k] = 0;
    last = '';
    seen = {};
    wrong = 0;
    for (let i = 0; i < 240; i++) {
      g.busy = false;
      g.K.arrowup = s.speed < 8 ? 1 : 0;
      g.sim(1 / 30);
      if (s.fall || s.lost || g.home || g.there) break;
      n++;
      const k = sign(),
        b = $('snow').className;
      if (k) {
        lit++;
        up[k] = (up[k] || 0) + 1;
        seen[k] = i;
      }
      on[b] = (on[b] || 0) + 1;
      wrong = s.air || b === under(s) ? 0 : wrong + 1;
      if (wrong > 12) {
        ok('the badge says what he is on', false, `${b}, but it is ${under(s)}`);
        break;
      }
      if (last && b !== last && b !== 'firm' && s.speed > 4 && i > 60)
        (i - (seen[b] ?? -99) < 170 ? warned : unwarned)[b] = ((i - (seen[b] ?? -99) < 170 ? warned : unwarned)[b] || 0) + 1;
      last = b;
    }
  }
  const pc = o =>
    Object.entries(o)
      .map(([k, v]) => `${k} ${Math.round((v / n) * 100)}%`)
      .join(', ');
  ok('a sign is up', lit / n < 0.4, `${Math.round((lit / n) * 100)}% of the time: ${pc(up)}`);
  out.push('     under him: ' + pc(on));
  out.push(`     on to it after a sign: ${JSON.stringify(warned)}, without: ${JSON.stringify(unwarned)}`);
  for (const o of [warned, unwarned]) delete o.soft; // deep snow comes on little by little, and then there is no edge to warn of
  ok(
    'nearly always a sign first',
    Object.values(unwarned).reduce((a, b) => a + b, 0) <= 1 + Object.values(warned).reduce((a, b) => a + b, 0) * 0.35,
  );
  // the radio and the sign agree, and then there is no caption
  go(end * 0.3, false, 1, 0);
  g.radio.on = true;
  g.radio.ix ??= {};
  const clip = { ice: 'ice', crust: 'crust', soft: 'soft', crev: 'crevasse', rock: 'rock' };
  for (const c in clip) {
    g.radio.stop();
    g.radio.say([c], true);
    ok(
      `the radio's ${c} puts up the sign`,
      sign() === clip[c] && !$('cap').textContent && $('sign').innerText.includes(KINDS[clip[c]][1]),
      $('sign').innerText.replace(/\n/g, ': '),
    );
  }
  g.radio.stop();
  g.radio.say(['dn'], true);
  ok('other calls keep their caption', $('cap').textContent.length > 5);
  g.radio.stop();
  g.radio.on = false;
  g.talk = g.show = false;
  g.K.arrowup = 1;
  for (let i = 0; i < 90; i++) {
    g.busy = false;
    g.sim(1 / 30);
    if (sign()) break;
  }
  ok('none for someone who finds his own way', !sign() && !!$('snow').className);
  return out.join('\n') + (bad ? '\nFAILED' : '\nall good');
}
