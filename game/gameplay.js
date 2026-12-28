// What is there to make a good game of it, and is not how skiing works. Each rule is here with its reason, and skier.js reads it from here by name, so that what is left in there is the snow, the skis and what a body can do.
// A new rule belongs here if the skiing would be truer without it. Before adding one, see whether the physics does not give it already
export const PLAY = {
  // With the thumb not forward he keeps his speed in hand: above this, m/s, he brakes by himself, harder the faster (per second). Forward, there is nothing to stop him but the air and the snow
  steady: { over: 13, by: 0.55 },
  // A turn held on carries him up the hill, but never quite straight up it: so far past across it, rad (1.57 is straight up)
  round: { top: 1.05 },
  // Pulled right back and slow, his skis go across the hill and he slips down it sideways at an even speed, instead of coming to a halt: from this far back, below this speed. The second of each is for staying in it. steep: from this many degrees. pace: m/s for each degree more, up to most. along: how fast he can move to either side as he does
  slip: { back: [0.6, 0.4], under: [3.2, 6], steep: 12, pace: 0.09, most: 2.6, along: 2.6 },
  // Setting off he turns by himself: to the way he should go, or until his skis run. rad/s
  start: { aim: 2.4, drop: 1.1 },
  // Up let go while he was pushing uphill: he sets his skis and stands, and does not slide back. And with up held while he slides back he digs in, m/s2
  uphill: { sets: true, digs: 7 },
  // A fall on ground no steeper than this, slower than this, is a small one: he slides, and gets up by himself
  small: { slope: 34, speed: 13, soft: 3 },
  // Skis thrown sideways only make him fall after so long, s. Longer on the mountains with jumps and tricks
  catches: { after: 0.35, tricks: 0.8 },
  // After a small hop he landed on purpose, rough snow upsets him only so much. After a trick, never enough to fall
  hop: { wobble: 0.4, trick: 0.8 },
};
