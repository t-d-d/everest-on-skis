// How he moves through a turn: the way a ski mountaineer does, with his chest down the hill and his hands quiet. At each change of direction he sinks, reaches down the hill with the pole on the inside of the new turn, touches it in beside his boot, and rises to let the skis go.
// On steep ground each turn is short and on its own: a firm plant well down the hill, and a small lift that brings both skis round. Tired, he is slower about it and leans on the pole for longer.
// It is only looked at, never felt: nothing here changes where he goes. Plain sums, with no game attached
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
const FULL = 0.3, // how far the thumb is over before it is a turn
  REACH = 0.15, // seconds until the point is in the snow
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
    this.k = 0; // how much of his arm is in it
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
  step(dt, { steer, off, speed, slope, exert, free, passed = 0 }) {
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
        this.side = d;
        this.t = 0;
        this.k = 0;
        this.down = false;
        this.at = null;
        this.stretch = 0;
        this.on = true;
        this.steep = ss(...STEEP, slope) * (1 - ss(9, 13, speed));
      }
    } else if (!d && Math.abs(steer) < 0.1 && this.t > 1.2) this.dir = 0; // he has run straight: the next turn starts from there
    const slow = this.slow,
      touch = REACH * slow * (1 + 0.35 * this.steep);
    if (this.on) {
      if (!this.down && d !== this.side) this.end(); // he has thought better of it
      this.k = Math.min(1, this.k + dt / touch);
      if (!this.down && this.t >= touch) {
        this.down = true;
        this.held = 0;
      }
      if (this.down) {
        this.held += dt;
        if (passed > 0.22 || this.stretch > 0.04 || this.held > (0.24 + 0.2 * this.steep) * slow) this.end();
      }
    }
    if (!this.on) this.k *= Math.exp(-dt * (7 / slow));
    // down as he reaches, up as the skis change edges, and down again into the turn
    const u = this.t / slow,
      sink = ss(0, 0.13, u) * (1 - ss(0.13, 0.26, u)),
      rise = ss(0.14, 0.3, u) * (1 - ss(0.32, 0.75, u)),
      press = free ? Math.abs(steer) * ss(0.45, 1.1, u) * ss(2, 9, speed) : 0,
      live = free || u < 0.5 ? 1 : 0;
    this.low += (live * (sink * 0.3 - rise * (0.26 - 0.08 * this.steep) + press * 0.2) - this.low) * ease(16);
    const hop = (u - 0.17) / 0.34;
    this.lift = hop > 0 && hop < 1 && this.steep ? Math.sin(hop * Math.PI) * 0.13 * this.steep : 0;
    this.lead = this.steep ? this.side * 0.55 * this.steep * ss(0.17, 0.4, u) * (1 - ss(0.45, 1, u)) : 0;
  }
  end() {
    this.on = this.down = false;
    this.at = null;
    if (this.k > 0.999) this.k = 0.999;
  }
}
