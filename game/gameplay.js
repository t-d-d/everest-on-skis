// What is there to make a good game of it, and is not how skiing works. Each rule is here with its reason, and skier.js reads it from here by name, so that what is left in there is the snow, the skis and what a body can do.
// A new rule belongs here if the skiing would be truer without it. Before adding one, see whether the physics does not give it already
export const PLAY = {
  // A help, in control.js: turning hard he feels it when the snow begins to push harder than he can stand, and lets his skis run a little, from the first part of that to the second. The turn comes out wider and he keeps his speed. false: he does as he is told
  // Off, while the skiing is tried out as it is. It was [0.45, 0.9]
  eases: false,
  // His thumb quickly across throws his weight over: he goes light and swings his skis round by force (throwing, in skier.js). It turns him without any push from the snow, and has a dozen numbers of its own. Off, while the skiing is tried out as it is
  throws: false,
  // Getting about where skis do not run: how fast he steps round on the spot, skates round on the flat, and turns in the air, rad/s
  about: { step: 0.6, skate: 0.45, air: 0.5 },
  // Backwards, rough snow is as hard as it is this much faster
  rear: 1.3,
  // Holding still stops him. It does what a skier does, with his edges and the angle of his skis, in control.js: all the way on edge, and his skis across his path to the side that is nearest to across the hill. The snow does the rest.
  // across: how far, degrees. up: no further than this past straight across the hill, or his tips would point up it. leaves: he knows how fast his skis can go sideways before they throw him, and goes no nearer to it than this part
  stop: { across: 85, up: 60, leaves: 0.85 },
  // Setting off he turns by himself: to the way he should go, or until his skis run. rad/s
  start: { aim: 2.4, drop: 1.1 },
  // Up let go while he was pushing uphill: he sets his skis and stands, and does not slide back. And with up held while he slides back he digs in, m/s2
  uphill: { sets: true, digs: 7 },
  // A fall on ground no steeper than this, slower than this, is a small one: he slides, and gets up by himself
  small: { slope: 34, speed: 13, soft: 3 },
  // After a trick he is never so far off balance that he falls of it: he still has something left for the snow he lands on
  trick: 0.6,
};
