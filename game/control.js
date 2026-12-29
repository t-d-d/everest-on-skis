// What he tries to do with his skis: from the thumb to him. It only ever asks. What comes of it is up to the snow, his skis and his body, in skier.js, and that knows nothing of thumbs.
// A help to the player goes in here too, as something he does himself because he is good at it. With PLAY.eases off he does exactly as he is told, and falls if it can not be done: so the skiing is tested without help (test/slopes.mjs)
import { clamp, ss } from './math.js';
import { PLAY } from './gameplay.js';
import { FEEL } from './feel.js';

const SLIP = PLAY.slip,
  around = (v, m, d) => ss(m - d, m + d, v);

// s: the skier. inp: the thumb. steer: that, a little late in deep snow. Gives back
// tip: how far he tips his skis, -1 (left) to 1. twist: how hard he twists them across his way, 0 to 1. slip: how far it is a side-slip, 0 to 1. sink: how fast he lets himself slip down the hill then, m/s. edges: whether he turns on his edges alone. stop: to a halt
export function asks(s, inp, steer) {
  const back = inp.stop ? 0 : inp.back || 0,
    eased = PLAY.eases && !s.thrown && !inp.stop ? 1 - ss(...PLAY.eases, s.strained) : 1; // he feels it come and lets his skis run. Once he has thrown his weight over he can not
  return {
    tip: steer * eased,
    twist: back * eased,
    slip: back && around(back, FEEL.back, SLIP.back) * (1 - around(s.speed, FEEL.under, SLIP.under)) * ss(...SLIP.steep, s.slope),
    sink: clamp((s.slope - SLIP.steep[0]) * SLIP.pace, 0, SLIP.most) * (1 - 0.5 * s.pack.deep),
    edges: !!inp.go,
    stop: !!inp.stop,
  };
}
