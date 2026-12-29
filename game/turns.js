// How he moves through a turn: the way a ski mountaineer does, with his chest down the hill and his hands quiet. As a turn comes to its end the arm down the hill swings its pole forward, ready. At the change of direction he sinks and lowers the point into the snow well ahead of him, goes past it, and rises to let the skis go.
// On steep ground each turn is short and on its own: a firm plant well down the hill, and a small lift that brings both skis round. Tired, he is slower about it and leans on the pole for longer.
// It is only looked at, never felt: nothing here changes where he goes. Plain sums, with no game attached
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
const FULL = 0.3, // how far the thumb is over before it is a turn
  LOWER = 0.12, // seconds to put the point in, once it is forward
  SWING = 0.16, // and more to bring it forward, if he had no time to make ready
  AGAIN = 0.55, // seconds before he can plant another
  STEEP = [36, 43]; // degrees where he begins to lift his skis round
export class Turns {
  constructor() {
    this.reset();
  }
  reset() {
    this.dir = 0; // which way he is turning, 1 his right
    this.side = 0; // the pole he plants with, or used last
    this.t = 9; // seconds since he began to reach
    this.reach = [0, 0]; // how far each arm is forward, his left and his right
    this.swing = [0, 0]; // and the point of its pole: 0 trailing, 1 ahead of his hand
    this.last = [null, null]; // the way each pole leaned when he let go of the snow,
    this.slip = [null, null]; // where his hand was then, against where it would be,
    this.loose = [0, 0]; // and how much of both is left
    this.touch = 0; // how far it is lowered to the snow
    this.need = LOWER;
    this.on = false; // he is at it, from the reach until the point comes out
    this.down = false; // the point is in the snow
    this.at = null; // where. Set when he is next drawn, for that depends on his arm
    this.stretch = 0; // m his hand is too far from the point to keep it there
    this.steep = this.pace = 0;
    this.low = 0; // how far he has sunk (+) or risen (-)
    this.lift = 0; // his skis off the snow, m
    this.lead = 0; // his skis ahead of the turn, rad
    this.square = 0; // how much of him turns down the hill
    this.held = 0; // for how long the point has been in
  }
  get slow() {
    return 1 + 0.45 * this.pace;
  }
  // steer: -1 to 1. off: how far to his right the fall line is, rad. free: he is skiing, on the snow, and not braking or pushing. passed: how far behind him the point is, m.
  step(dt, { steer, off, speed, slope, exert, free, passed = 0, thrown = 0, since = 0 }) {
    const ease = r => 1 - Math.exp(-dt * r);
    this.t += dt;
    this.pace = exert;
    this.square += ((free ? ss(1.5, 5, speed) * ss(5, 22, slope) : 0) - this.square) * ease(free ? 5 : 8);
    const d = Math.abs(steer) > FULL ? Math.sign(steer) : 0;
    if (!free) {
      if (!d) this.dir = 0; // off a bump and down again, it is still the same turn
      if (!this.down || this.held > 0.1) this.end();
    } else if (d && d !== this.dir) {
      this.dir = d;
      // towards the fall line, or across it: turning on away from it he has done so already
      if (off * d > -0.35 && this.t > AGAIN && speed > 1.2 && slope > 4) {
        if (this.on) this.end(); // the other pole may still be in the snow, if he changes his mind
        this.side = d;
        this.t = 0;
        this.touch = 0;
        this.need = (LOWER + SWING * (1 - this.swing[d > 0 ? 1 : 0])) * this.slow * (1 + 0.35 * ss(...STEEP, slope));
        this.down = false;
        this.at = null;
        this.stretch = 0;
        this.on = true;
        this.steep = ss(...STEEP, slope) * (1 - ss(9, 13, speed));
      }
    } else if (!d && Math.abs(steer) < 0.1 && this.t > 1.2) this.dir = 0; // he has run straight: the next turn starts from there
    const slow = this.slow;
    if (this.on) {
      if (!this.down && d !== this.side) this.end(); // he has thought better of it
      this.touch = Math.min(1, this.touch + dt / this.need);
      if (!this.down && this.t >= this.need) {
        this.down = true;
        this.held = 0;
      }
      if (this.down) {
        this.held += dt;
        if (passed > 0.35 || this.stretch > 0.04 || this.held > (0.34 + 0.2 * this.steep) * slow) this.end();
      }
    }
    // the arm down the hill makes ready as he comes round across it: the next turn will be to that side
    const past = -off * this.dir,
      ready =
        free && this.dir && this.t > 0.3 ? ss(0.05, 0.65, past) * (1 - ss(1.7, 2.2, past)) * ss(1.5, 3.5, speed) * ss(4, 10, slope) : 0;
    for (const i of [0, 1]) {
      this.loose[i] *= Math.exp((-dt * 9) / slow);
      const s = i ? 1 : -1;
      if (this.on && s === this.side) {
        const r = Math.min(1, dt / Math.max(dt, this.need - this.t));
        this.reach[i] += (1 - this.reach[i]) * r;
        if (!this.down) this.swing[i] += (1 - this.swing[i]) * r;
      } else {
        const to = s === -this.dir ? ready * 0.9 : 0,
          r = ease((to ? 5.5 : 5) / slow);
        this.reach[i] += (to - this.reach[i]) * r;
        this.swing[i] += (to - this.swing[i]) * r;
      }
    }
    // down as he reaches, up as the skis change edges, and down again into the turn
    const u = Math.max(0, this.t - this.need + LOWER) / slow,
      sink = ss(0, 0.13, u) * (1 - ss(0.13, 0.26, u)),
      rise = ss(0.14, 0.3, u) * (1 - ss(0.32, 0.75, u)),
      press = free ? Math.abs(steer) * ss(0.45, 1.1, u) * ss(2, 9, speed) : 0,
      live = free || u < 0.5 ? 1 : 0;
    this.low += (live * (sink * 0.3 - rise * (0.26 - 0.08 * this.steep) + press * 0.2) - this.low) * ease(16);
    const hop = (u - 0.17) / 0.34;
    // his weight thrown over lifts them by itself, the more the harder. thrown: how much of it, since: s ago
    this.lift = Math.max(
      thrown * Math.sin(Math.min(1, since / 0.5) * Math.PI) * 0.14,
      hop > 0 && hop < 1 ? Math.sin(hop * Math.PI) * 0.13 * this.steep * (1 - thrown) : 0,
    );
    this.lead = this.side * 0.55 * this.steep * (1 - thrown) * ss(0.17, 0.4, u) * (1 - ss(0.45, 1, u));
  }
  end() {
    const i = this.side > 0 ? 1 : 0;
    if (this.on && this.at && this.last[i]) {
      this.loose[i] = 1;
      this.swing[i] = 0.5; // the point is about under his hand, and swings back from there
    }
    this.on = this.down = false;
    this.at = null;
  }
}
