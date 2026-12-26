// The way drawn on the snow: there while he skis, gone from the moment he falls until he is up again, and never for someone who finds his own way
import { ribbon } from '/game/path.js';
import { go } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    o = [],
    say = (text, good) => o.push(`${good ? 'ok  ' : 'BAD '} ${text}`),
    frames = n => {
      for (let i = 0; i < n; i++) {
        g.busy = false;
        g.frame(1 / 30);
      }
    };
  g.show = true;
  for (const hard of [false, true]) {
    const what = hard ? 'a hard fall' : 'a small fall';
    go(900, false, 1, 0);
    g.scale = 0.1;
    g.resize();
    frames(4);
    say(`before ${what} it is there`, ribbon.visible);
    s.crash('You fell', hard);
    let shown = 0,
      n = 0;
    for (; n < 240 && (s.fall || s.lost); n++) {
      frames(1);
      if ((s.fall || s.lost) && ribbon.visible) shown++;
    }
    say(`in ${what} it is gone: drawn in ${shown} of ${n} pictures`, n > 5 && !shown);
  }
  go(900, false, 1, 0);
  frames(4);
  say('it is back once he is on his feet', ribbon.visible);
  g.show = false;
  frames(2);
  say('and gone if he finds his own way', !ribbon.visible);
  return o.join('\n') + (o.some(l => l.startsWith('BAD')) ? '\nFAILED' : '');
}
