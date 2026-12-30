// His balance. Seen from above, his weight is a point, his skis are in the middle, and around them is an oval in which he can still put it right. Whatever knocks him gives that point some speed. He feels it a moment later and pulls himself back over his skis. Past the oval he can not, and he goes over.
// It is a stick stood on its end, with somebody holding it up. What knocks him, and how hard, is up to the snow and his skis in skier.js, and nothing in here knows about them. There are no other rules for falling
// fore, side: how far he can put his weight along his skis and across them, m: the length of his boots and a little of his skis, and how wide he stands. reacts: s before he feels it, which is about what it takes anyone who is pushed. pulls: how far past it he leans to get back, as a part of how far he is out: 1 would only hold him there
// swings: how fast he brings his skis back under him in the air, 1/s. gone: how far out he is down, in ovals: the way from the edge of what he can save to the ground
export const BALANCE = { fore: 0.36, side: 0.23, reacts: 0.12, pulls: 2.5, gone: 1.7, swings: 1 };

// out: how near he is to where he can not save it, 1. down: he is over. why: what did most of it
export class Balance {
  constructor() {
    this.at = [0, 0]; // along his skis and to his right, m
    this.v = [0, 0]; // m/s
    this.unfelt = [0, 0]; // what of it he has not felt yet
    this.did = {};
    this.w = 3.3;
    this.out = 0;
    this.down = false;
  }
  clear() {
    Object.assign(this, new Balance());
  }
  // his weight is given this much speed, m/s
  push(fore, side, why) {
    this.v[0] += fore;
    this.v[1] += side;
    this.unfelt[0] += fore / this.w;
    this.unfelt[1] += side / this.w;
    this.did[why] = (this.did[why] ?? 0) + Math.hypot(fore / BALANCE.fore, side / BALANCE.side);
  }
  // his skis turn under him by so much, rad, + to his right. He does not turn with them
  turn(by) {
    const [c, s] = [Math.cos(by), Math.sin(by)];
    for (const q of ['at', 'v', 'unfelt']) {
      const [f, r] = this[q];
      this[q] = [f * c + r * s, r * c - f * s];
    }
  }
  // where he puts his weight to get back: no further than he can
  puts() {
    const u = this.at.map((x, i) => BALANCE.pulls * (x + this.v[i] / this.w - this.unfelt[i])),
      far = Math.hypot(u[0] / BALANCE.fore, u[1] / BALANCE.side);
    return far > 1 ? u.map(x => x / far) : u;
  }
  // no further out than this part of what he can save
  ease(to) {
    const k = Math.min(1, to / (this.reach() || 1));
    for (const q of [this.at, this.v, this.unfelt]) for (const i of [0, 1]) q[i] *= k;
    this.reach();
  }
  reach() {
    const { at, v, w } = this;
    return (this.out = Math.hypot((at[0] + v[0] / w) / BALANCE.fore, (at[1] + v[1] / w) / BALANCE.side));
  }
  // high: how high his weight is over the snow, m. load: what presses him on it, m/s2, nothing in the air. grip: the most the snow can push him, along his skis and across them, m/s2
  step(dt, { high, load, grip }) {
    if (load > 0.5) {
      const w2 = load / high,
        w = (this.w = Math.sqrt(w2)),
        u = this.puts();
      for (const i of [0, 1]) {
        const most = grip[i] / w2,
          x = Math.max(this.at[i] - most, Math.min(this.at[i] + most, u[i])),
          // where he is heading grows, and where he came from dies away: both exactly, however long the step
          to = x + (this.at[i] + this.v[i] / w - x) * Math.exp(w * dt),
          from = x + (this.at[i] - this.v[i] / w - x) * Math.exp(-w * dt);
        this.at[i] = (to + from) / 2;
        this.v[i] = ((to - from) / 2) * w;
        this.unfelt[i] *= Math.exp((w - 1 / BALANCE.reacts) * dt);
      }
    } else
      for (const i of [0, 1]) {
        // nothing holds him up there, but he can swing his skis back under his weight: not fast
        const k = Math.exp(-dt * BALANCE.swings);
        this.at[i] = (this.at[i] + this.v[i] * dt) * k;
        this.v[i] *= k;
        this.unfelt[i] *= Math.exp(-dt / BALANCE.reacts);
      }
    for (const k in this.did) this.did[k] *= Math.exp(-dt * 1.5);
    this.reach();
    const { at } = this;
    if (Math.hypot(at[0] / BALANCE.fore, at[1] / BALANCE.side) > BALANCE.gone) this.down = true;
  }
  get why() {
    return Object.entries(this.did).reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0])[0];
  }
}
