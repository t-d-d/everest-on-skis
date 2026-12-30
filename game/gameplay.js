// What is there to make a good game of it, and is not how skiing works. Each rule is here with its reason, and skier.js reads it from here by name, so that what is left in there is the snow, the skis and what a body can do.
// A new rule belongs here if the skiing would be truer without it. Before adding one, see whether the physics does not give it already
export const PLAY = {
  // Pulled back and slow, his skis go across the hill and he slips down it sideways at an even speed, instead of coming to a halt. It comes on little by little: the further back, the slower and the steeper, the more of a side-slip and the less of a skid. back, under, steep: how far either side of the middle it begins and is whole, of the thumb's way, in m/s, and from and to which degrees. The middles are in feel.js.
  // pace: m/s for each degree more than the first, up to most. along: how fast his weight, moved to one side, takes him that way, with his skis as they are: a falling leaf. dips: how far their tips or tails drop as he does, rad
  slip: { back: 0.25, under: 2, steep: [9, 15], pace: 0.09, most: 2.6, along: 2.6, dips: 0.5 },
  // A help, in control.js: turning hard he feels it when the snow begins to push harder than he can stand, and lets his skis run a little, from the first part of that to the second. The turn comes out wider and he keeps his speed. false: he does as he is told
  eases: [0.45, 0.9],
  // Setting off he turns by himself: to the way he should go, or until his skis run. rad/s
  start: { aim: 2.4, drop: 1.1 },
  // Up let go while he was pushing uphill: he sets his skis and stands, and does not slide back. And with up held while he slides back he digs in, m/s2
  uphill: { sets: true, digs: 7 },
  // On a mountain for tricks he is out to fly: where the snow is about to fall away he does not reach after it with his legs, as he does everywhere else, but springs off it, this fast, m/s. Pulling back he stays down
  springs: 0.3,
  // A fall on ground no steeper than this, slower than this, is a small one: he slides, and gets up by himself
  small: { slope: 34, speed: 13, soft: 3 },
  // After a small hop he landed on purpose, rough snow upsets him only so much. After a trick a little more, and never enough to fall: he still has something left for the snow he lands on
  hop: { wobble: 0.4, trick: 0.6 },
};
