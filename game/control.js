// What he tries to do with his skis: from the thumb to him. It only ever asks. What comes of it is up to the snow, his skis and his body, in skier.js, and that knows nothing of thumbs.
// A help to the player goes in here too, as something he does himself because he is good at it. With PLAY.eases off he does exactly as he is told, and falls if it can not be done: so the skiing is tested without help (test/slopes.mjs)
import { clamp, ss, wrap } from './math.js';
import { PLAY } from './gameplay.js';
import { FEEL } from './feel.js';

const TO = 57.3; // degrees in a radian
// the thumb from all the way forward (1) to right back (-1), as one even way. What only knows forward and back, such as the tests, is one end or the other
const fore = inp => inp.fore ?? (inp.go ? 1 : -(inp.back || 0));

// The two controls when he is to stop. Fast, he can not have his skis all the way across without being thrown, so he brings them further across as he slows. And he goes over on to that edge no quicker than it can catch him
function stops(s, down) {
  const { across, up, leaves, over } = PLAY.stop,
    a = wrap(s.yaw - down), // how far round from straight down he is going
    way = (s.slope > 3 && Math.sign(a)) || Math.sign(s.yo) || 1,
    past = s.slope > 3 ? Math.PI / 2 + up / TO - Math.abs(a) : Infinity,
    most = Math.asin(Math.min(1, s.slides(leaves) / Math.max(0.1, s.speed)));
  return { tip: clamp(way, s.body.at - over, s.body.at + over), across: clamp(Math.min(across / TO, past, most), 0, across / TO) };
}

// s: the skier. inp: the thumb. steer: how far that is to the side. down: which way the hill goes down. Gives back
// tip: how far out over his skis he wants to be, and so how far on edge they are, -1 (left) to 1. He takes a moment to get there: see across.js. across: how far he turns them across his path, to the side he is on, rad: nothing with the thumb forward, and evenly more to right back. Flat, they point where he goes
export function asks(s, inp, steer, down) {
  if (inp.stop) return stops(s, down);
  const eased = PLAY.eases ? 1 - ss(...PLAY.eases, s.strained) : 1; // he feels it come and lets his skis run.
  return {
    tip: steer * eased,
    across: (clamp((FEEL.carve - fore(inp)) / (FEEL.carve + 1), 0, 1) * FEEL.across) / TO,
  };
}
