// His legs, and how hard he presses on the snow. Seen from the side his body is a weight, his skis follow the ground, and his legs push the two apart. He looks ahead and wants his body to go along the average of the snow and not over each bump, so he lets his legs bend over the top of one and stretch down behind it.
// It takes force to send his body up or down, and that comes on top of his weight: in a hollow he presses harder on the snow, over a crest less. Legs can not pull, so the least is nothing. Stretched as far as they go, with the snow still falling away, he is in the air. Bent as far as they go, the ground hits him.
// What is under him and where it goes is in skier.js, and nothing in here knows about it. Everything is square to the slope, in m, m/s and m/s2
// follows: how fast he brings his body to where he wants it, 1/s, and steadies: how much of that is held back, so that he does not bounce: 1 is not at all. most: the hardest his legs can push for a moment, m/s2, three and a half times his weight. rises: how fast he stands up again out of a deep bend, m/s. jumps: how hard he pushes when he jumps, m/s2, and quick: how fast his legs stretch when they have nothing left to push with, m/s. hangs: how far his skis may be from the snow before it counts as air
// Throwing his weight over he lets himself fall over his skis. catches: how fast he stops that, 1/s, gets: how fast he stands up again after it, 1/s, and deep: how much of the bend he has left he lets it take
export const LEGS = { follows: 9, steadies: 0.8, most: 34, rises: 0.7, jumps: 26, quick: 5, hangs: 0.05, catches: 8, gets: 4, deep: 0.7 };

const FINE = 1 / 120; // s: the longest step it takes at once
export class Legs {
  constructor() {
    this.rest();
  }
  rest() {
    this.fresh = true; // just put down on the snow: nothing has moved under him yet
    this.flex = 0; // how far his body is above (+) or below (-) where he would hold it on smooth snow
    this.v = 0; // how fast that grows: his body against his skis
    this.press = 1; // how hard he presses on the snow, against what he does standing still on this slope
    this.was = null; // where he wanted to be a step ago
    this.drop = this.falls = 0; // how far he has let himself fall over his skis, m, and how fast
  }
  // he comes down on his skis: they stop, and he does not
  land(hit) {
    this.v = -hit;
    this.was = null;
  }
  // in the air there is nothing to push on
  hang(dt, to) {
    this.flex += (to - this.flex) * (1 - Math.exp(-dt * 9));
    this.v = this.press = 0;
    this.was = null;
  }
  // want: where his body should be, as flex. top, under: how far his legs can still stretch and bend. weighs: what gravity presses him on this slope with. kick: how much faster upwards his skis go than a step ago, m/s, and shift: how much higher the snow has put them besides. lets: how much of what holds him up he lets go of, throwing his weight over, m/s2: he is that much lighter, and when it stops he has to catch himself and is heavier. dips: he is about to jump, and lets himself drop into his legs. jumps: he pushes himself off. Gives back what his legs could not take, bent as far as they go: how hard the ground hits him, m/s, and how far over them it lifted his skis, m
  step(dt, { want, top, under, weighs, kick, shift, lets = 0, jumps = false, dips = false }) {
    const n = Math.max(1, Math.ceil(dt / FINE - 1e-6)),
      h = dt / n,
      K = LEGS.follows ** 2,
      C = 2 * LEGS.steadies * LEGS.follows;
    if (lets && this.drop < under * LEGS.deep) {
      this.falls += lets * dt;
      this.drop += this.falls * dt;
    } else {
      lets = 0;
      this.falls *= Math.exp(-dt * LEGS.catches);
      this.drop = (this.drop + this.falls * dt) * Math.exp(-dt * LEGS.gets);
    }
    const pace = (this.was === null ? 0 : Math.max(-4, Math.min(4, (want - this.was) / dt))) - this.falls; // how fast that moves
    this.was = want;
    this.fresh = false;
    want -= this.drop;
    let sum = 0,
      hit = 0,
      over = 0;
    for (let i = 0; i < n; i++) {
      const to = want - pace * (dt - (i + 1) * h),
        rel = this.v - shift / dt;
      let N = weighs - lets + K * (to - this.flex) + C * (pace - rel);
      // what it takes to stop his body before his legs are bent to the end. He waits until that is half of all he has, and then he gives it
      const need = this.v < 0 ? this.v ** 2 / 2 / Math.max(0.01, this.flex + under) : 0;
      if (need > (LEGS.most - weighs) / 2) N = Math.max(N, weighs + need);
      if (jumps)
        N = LEGS.jumps * Math.max(0, 1 - this.v / LEGS.quick); // the more they are bent, the longer he can push, and the higher he goes
      else if (dips)
        N = 0; // he lets himself drop
      else if (this.v > LEGS.rises) N = Math.min(N, weighs); // he does not spring up out of a deep bend
      N = Math.max(0, Math.min(LEGS.most, N));
      if (this.flex >= top) N = 0;
      this.v += (N - weighs) * h - kick / n;
      this.flex += this.v * h - shift / n;
      if (this.flex < -under) {
        hit = Math.max(hit, -this.v);
        over += Math.min(Math.max(0, shift / n), -under - this.flex);
        this.flex = -under;
        this.v = Math.max(0, this.v, Math.min(shift / dt, 3)); // from here on his body goes where his skis go
        N = LEGS.most;
      }
      sum += N;
    }
    this.press = sum / n / weighs;
    return { hit, over };
  }
}
