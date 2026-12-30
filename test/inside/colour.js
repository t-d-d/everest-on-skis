// The colour of his speed, down the real mountain: skied gently it stays white, pushed it turns amber and red, it does not flicker, and it goes when he is down.
import { go } from './helpers.js';
export default async function (g) {
  const s = g.skier,
    o = [],
    bad = [],
    end = g.T.line.len,
    el = document.getElementById('spd'),
    part = [];
  g.radio.on = false;
  g.scale = 0.1;
  g.resize();
  for (const [name, v, tries] of [
    ['gently', 7, 9],
    ['fast', 22, 9],
  ]) {
    const n = { '': 0, amber: 0, red: 0 };
    let changes = 0,
      was = '';
    for (let k = 0; k < tries; k++) {
      go(100 + ((end - 500) * k) / tries, false, 1, 0);
      s.held = false;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.speed = v;
      for (let i = 0; i < 60 * 6 && !s.fall && !s.lost; i++) {
        for (const q in g.K) g.K[q] = 0;
        g.K[Math.sin(i / 40) > 0 ? 'arrowleft' : 'arrowright'] = 1;
        g.K.arrowdown = +(s.speed > v);
        g.busy = false;
        g.sim(1 / 60);
        if (i < 12) continue;
        const c = el.dataset.risk ?? '';
        n[c]++;
        if (c !== was) changes++;
        was = c;
      }
    }
    const all = n[''] + n.amber + n.red,
      every = all / 60 / (changes || 1);
    part.push(1 - n[''] / all);
    o.push(
      `${name}, ${Math.round(v * 3.6)} km/h at most: ${Object.entries(n)
        .map(([c, t]) => `${c || 'white'} ${Math.round((t / all) * 100)}%`)
        .join(', ')}, a change every ${every.toFixed(1)} s`,
    );
    if (every < 1.5) bad.push('it flickers');
  }
  if (part[0] > 0.15) bad.push('skied gently it should stay white');
  if (part[1] < 0.3) bad.push('that fast it should warn him'); // on a smooth piste it is safe for longer
  s.crash('test');
  for (let i = 0; i < 12; i++) g.sim(1 / 60);
  if (el.dataset.risk) bad.push('he is down, and it still has a colour');
  if (bad.length) throw new Error(bad.join('; ') + ' ' + o.join(' | '));
  return o;
}
