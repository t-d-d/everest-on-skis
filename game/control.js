// What he tries to do with his skis: from the thumb to him. It only ever asks. What comes of it is up to the snow, his skis and his body, in skier.js, and that knows nothing of thumbs.
// A help to the player goes in here too, as something he does himself because he is good at it. With PLAY.eases off he does exactly as he is told, and falls if it can not be done: so the skiing is tested without help (test/slopes.mjs)
import { clamp, ss } from './math.js';
import { PLAY } from './gameplay.js';
import { FEEL } from './feel.js';

const TO = 57.3; // degrees in a radian
// the thumb from all the way forward (1) to right back (-1), as one even way. What only knows forward and back, such as the tests, is one end or the other
const fore = inp => inp.fore ?? (inp.go ? 1 : -(inp.back || 0));

// s: the skier. inp: the thumb. steer: that, a little late in deep snow. Gives back
// tip: how far he tips his skis on edge, -1 (left) to 1. across: how far he turns them across his path, to the side he tips them, rad: nothing with the thumb forward, and evenly more to right back. With nothing to the side they lie flat and point where he goes. stop: to a halt
export function asks(s, inp, steer) {
  const eased = PLAY.eases && !s.thrown && !inp.stop ? 1 - ss(...PLAY.eases, s.strained) : 1; // he feels it come and lets his skis run. Once he has thrown his weight over he can not
  return {
    tip: steer * eased,
    across: inp.stop ? 0 : (clamp((FEEL.carve - fore(inp)) / (FEEL.carve + 1), 0, 1) * FEEL.across * clamp((steer * eased) / 0.25, -1, 1)) / TO,
    stop: !!inp.stop,
  };
}
