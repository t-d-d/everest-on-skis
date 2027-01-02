// Where the view points while he skis, and looking around by moving the phone. Plain sums, so test/view.mjs can run them without a page.
import { clamp, wrap } from './math.js';
const ss = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  ease = (dt, secs) => 1 - Math.exp(-dt / secs);

// The middle of the view is a rolling average of where he is going. The turns of a run cancel out, which leaves the fall line; a traverse pulls it round to where he is heading.
// Three things on top: it comes back to the fall line faster than it leaves; it always leans a little downhill, so the slope below stays in sight; and in a wide turn it gives way enough that he can see where he is about to be.
export const VIEW_T = { away: 2.0, back: 0.9, still: 0.48, lean: 0.3 };
export class Centre {
  yaw = 0;
  avg = 0;
  // head: which way he is going. fall: straight down the ground around him, and tilt: how steep that is (rise over run). most: the most it may lean downhill, less on a narrow screen. see: how far from the middle he can head and still see the way
  step(dt, head, moving, fall, tilt, most, see, cut) {
    const k = ss(0.12, 0.35, tilt);
    if (cut) this.avg = head;
    const off = wrap(this.avg - fall),
      home = k > 0.5 && Math.abs(wrap(head - fall)) < Math.abs(off) && Math.sign(wrap(head - this.avg)) !== Math.sign(off);
    this.avg = wrap(this.avg + wrap(head - this.avg) * ease(dt, !moving ? VIEW_T.still : home ? VIEW_T.back : VIEW_T.away));
    const d = wrap(this.avg - fall);
    let to = wrap(this.avg - clamp(d * VIEW_T.lean, -most, most) * k * (1 - ss(1.8, 2.4, Math.abs(d)))); // not when he climbs
    const m = wrap(head - to),
      over = Math.abs(m) - see;
    if (moving && over > 0) to += Math.sign(m) * over * 0.85 * (1 - ss(1.6, 2.6, Math.abs(m)));
    this.yaw = cut ? to : wrap(this.yaw + wrap(to - this.yaw) * ease(dt, 0.4));
    return this.yaw;
  }
}

// How far down he looks, in radians. It hangs on the level and not on the hill, so steep ground drops away out of the bottom of the picture as it does for a real skier, and gentle ground fills it.
// usual: on the flat. fall: how steep the ground falls away that way, less than 0 uphill. half: from the middle of the picture to its bottom edge. sits: he has sat down, and looks straight out over the valley
export const lookDown = (usual, fall, half, sits) => {
  const down = fall < 0 ? usual + fall * 0.75 : Math.max(usual, fall - half * 0.5); // the snow ahead of him always has the lowest quarter
  return down * (1 - sits);
};

// The phone turns his head: turn it left or right, or tip it up or down, and he looks that way. Turning it like a steering wheel does nothing, because people do that without meaning to when they steer.
// Straight ahead is however the phone has been held. A glance and back ends exactly straight. If it is held there, his head comes back to the front by itself, and that way of holding it is the new straight ahead;
// Up and down is another matter: he looks as far down as the phone is tipped, for as long as it is held so, because how steep a slope is only shows from the level. Level is how it was held as he set off.
// The old straight ahead is remembered for a while, so taking the phone back to it does not make him look the wrong way. Slow turning, as when someone walks about or shifts in a seat, is let through.
export const HEAD = { x: 1.22, up: 0.8, down: 0.7, gain: 1.7, tip: 1.5, dead: 0.05, hold: 2, holdStill: 6, slow: 0.2, keep: 10 };
const quat = (a, b, g) => {
  const r = Math.PI / 360,
    [x, y, z] = [b * r, g * r, a * r],
    [cx, cy, cz, sx, sy, sz] = [Math.cos(x), Math.cos(y), Math.cos(z), Math.sin(x), Math.sin(y), Math.sin(z)];
  return [cx * cy * cz - sx * sy * sz, sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz + sx * sy * cz];
};
// How far the picture tips to the side he leans, 0 to 1. It stays level in any turn he can hold, and tips as the snow comes to push his skis harder than he can lean against: tipped means he is about to go over.
// nears: from how much of what he can take it begins, and where it is all the way. up, back: how fast it goes there and comes back, 1/s. leans: how far he has to lean for it to be sure of the side, rad
export const TIPS = { nears: [0.6, 1.1], up: 12, back: 3, leans: 0.2 };
export class Tips {
  constructor() {
    this.by = 0;
  }
  // strained: how much of what he can take the snow pushes, 1 is all of it. lean: how far he leans, + to his right, rad
  step(dt, strained, lean) {
    const to = ss(...TIPS.nears, strained) * clamp(lean / TIPS.leans, -1, 1);
    this.by += (to - this.by) * (1 - Math.exp(-dt * (Math.abs(to) > Math.abs(this.by) ? TIPS.up : TIPS.back)));
    return this.by;
  }
}
export class Tilt {
  x = 0;
  y = 0;
  on = true;
  seen = false;
  rx = 0;
  #tip = 0; // how far down the back of the phone points, by its weight
  #level = null;
  #q = null;
  #t = 0;
  #a = 0;
  #b = 0;
  #was = 0;
  #fast = 0;
  #held = 0;
  #kept = 0;
  #home = 0; // from a to b, about each axis, is straight ahead: usually one spot
  // one reading of how the phone is held (degrees, as a deviceorientation event gives them); turned: how far the picture is turned on it; t: seconds
  read(a, b, g, turned, t) {
    if (a === null || b === null || g === null || a === undefined) return;
    this.seen = true;
    this.#tip = Math.asin(clamp(Math.cos((b * Math.PI) / 180) * Math.cos((g * Math.PI) / 180), -1, 1));
    this.#level ??= this.#tip;
    const q = quat(a, b, g),
      p = this.#q,
      gap = t - this.#t;
    this.#q = q;
    this.#t = t;
    if (!p || gap > 0.4) return;
    let w = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3],
      x = p[0] * q[1] - p[1] * q[0] - p[2] * q[3] + p[3] * q[2],
      y = p[0] * q[2] + p[1] * q[3] - p[2] * q[0] - p[3] * q[1];
    if (w < 0) {
      x = -x;
      y = -y;
    }
    x *= 2;
    y *= 2;
    if (Math.hypot(x, y) > 0.6) return; // a jump, not a hand
    const c = Math.cos((turned * Math.PI) / 180),
      s = Math.sin((turned * Math.PI) / 180);
    this.rx -= x * s + y * c; // about the upright of the picture
  }
  zero() {
    this.x = this.y = this.rx = this.#a = this.#b = this.#was = this.#fast = this.#held = this.#kept = this.#home = 0;
    this.#level = null;
  }
  step(dt, moving) {
    const r = this.rx,
      v = (r - this.#was) * ease(dt, 0.1);
    this.#was += v;
    this.#fast += (Math.abs(v) / Math.max(dt, 0.004) - this.#fast) * ease(dt, 0.12); // how fast it is really turning, without the shake of a hand
    const off = () => (r < this.#a ? r - this.#a : r > this.#b ? r - this.#b : 0),
      o = Math.abs(off());
    if (this.#fast < HEAD.slow && o < 0.14 && !this.#held) {
      const d = off() * ease(dt, 0.35);
      if (!this.#kept || d > 0) this.#b += d;
      if (!this.#kept || d < 0) this.#a += d;
    }
    // how long he has been looking away. It counts slowly while the phone is still being moved about
    this.#held = o > (this.#held ? HEAD.dead : 0.14) ? this.#held + dt * (this.#fast < 0.5 ? 1 : 0.3) : 0;
    if (this.#held > (moving ? HEAD.hold : HEAD.holdStill)) {
      if (r > this.#b) {
        this.#b = r;
        this.#a = Math.max(this.#a, r - 1.1);
      } else if (r < this.#a) {
        this.#a = r;
        this.#b = Math.min(this.#b, r + 1.1);
      }
      this.#held = 0;
      this.#kept = HEAD.keep;
      this.#home = 1.4;
    } else if ((this.#kept && !(this.#kept = Math.max(0, this.#kept - dt))) || !this.#kept) {
      const c = clamp(r, this.#a, this.#b),
        k = ease(dt, 0.8);
      this.#a += (c - this.#a) * k;
      this.#b += (c - this.#b) * k;
    } // forget the old way of holding it
    this.#home = Math.max(0, this.#home - dt);
    const one = (v, m, gain) => (this.on ? m * Math.tanh((Math.sign(v) * Math.max(0, Math.abs(v) - HEAD.dead) * gain) / m) : 0),
      y = this.#tip - (this.#level ?? this.#tip);
    this.x += (one(off(), HEAD.x, HEAD.gain) - this.x) * ease(dt, this.#home ? 0.4 : 0.07);
    this.y += (one(y, y < 0 ? HEAD.up : HEAD.down, HEAD.tip) - this.y) * ease(dt, 0.1);
  }
}

// Which way the mountain takes him: the direction of the line down, evened out over a few hundred metres, so that no single bend swings the drone round. line: [[x, z] …], step: metres from one to the next
export class Course {
  constructor(line, step, wide = 90) {
    let a = [],
      w = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const h = Math.atan2(line[i + 1][0] - line[i][0], -(line[i + 1][1] - line[i][1]));
      w = i ? w + wrap(h - w) : h;
      a.push(w);
    }
    const r = Math.round(wide / step);
    for (let n = 0; n < 3; n++) {
      const b = a.slice();
      for (let i = 0; i < a.length; i++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += b[clamp(i + k, 0, a.length - 1)];
        a[i] = s / (2 * r + 1);
      }
    }
    this.a = a;
    this.step = step;
  }
  at(d) {
    const q = clamp(d / this.step, 0, this.a.length - 1.001),
      i = Math.floor(q);
    return wrap(this.a[i] + (this.a[i + 1] - this.a[i]) * (q - i));
  }
}

// The drone. It flies itself, and keeps its place beside him on his way down. Each part of the way has a planned shot; the player can put it somewhere else (which side of him, how high, how far), and then it stays there until it is sent back.
// side: round him, 0 is behind. high: 0 is along the snow, 1 straight above. far: metres. climb: how fast it may rise over ground that hides him, radians a second
export const DRONE = { side: 0.45, high: 0.24, far: 18, near: 5, most: 80, climb: 0.4 };
export class Drone {
  side = DRONE.side;
  high = DRONE.high;
  far = DRONE.far;
  moved = false;
  auto = true;
  #shot = null;
  #glide = null;
  #calm = 0;
  #late = 0;
  #s = DRONE.side;
  #h = DRONE.high;
  #f = DRONE.far;
  #yaw = 0;
  #spin = 0;
  #up = 0;
  #lift = 0;
  #low = 0;
  #t = 0;
  #c = { x: 0, y: 0, z: 0 };
  #u = { x: 0, y: 0, z: 0 };
  turn(x, y) {
    this.side += x;
    this.high = clamp(this.high + y, 0, 1);
    this.#take();
  }
  zoom(f) {
    this.far = clamp(this.far * f, DRONE.near, DRONE.most);
    this.#take();
  }
  #take() {
    this.moved = true;
    this.auto = false;
    this.#glide = null;
  } // his from now on
  home() {
    if (this.auto) return;
    this.auto = true;
    this.#go(this.#shot ?? DRONE, 1);
  } // back to the planned shots, from wherever it is
  #go(q, soon) {
    const by = wrap(q.side - this.side),
      way = Math.abs(by) + Math.abs(Math.log(q.far / this.far)) * 0.7 + Math.abs(q.high - this.high);
    this.#glide = {
      q,
      t: 0,
      T: soon ? clamp(2.5 + way * 1.7, 3, 9) : clamp(4 + way * 3.2, 5, 14),
      side: this.side,
      by,
      high: this.high,
      far: this.far,
    };
  } // the short way round
  // The planned shot for where he is, or null for the usual place. It waits for him to finish his turn, though not for ever, and then glides there. Runs all the time, seen or not. now: be there already
  plan(dt, shot, steer, now) {
    const q = shot ?? DRONE;
    if (now) {
      this.auto = true;
      this.#glide = null;
      this.#shot = q;
      this.side = q.side;
      this.high = q.high;
      this.far = q.far;
      return;
    }
    this.#calm = Math.abs(steer) < 0.3 ? this.#calm + dt : 0;
    if (q === this.#shot) this.#late = 0;
    else {
      this.#late += dt;
      if (!this.auto || this.#calm > 0.5 || this.#late > 6) {
        this.#shot = q;
        if (this.auto) this.#go(q);
      }
    }
    const g = this.#glide;
    if (!g) return;
    g.t += dt;
    const u = Math.min(1, g.t / g.T),
      k = u * u * (3 - 2 * u);
    this.side = g.side + g.by * k;
    this.high = g.high + (g.q.high - g.high) * k;
    this.far = g.far * Math.pow(g.q.far / g.far, k);
    if (u === 1) this.#glide = null;
  }
  get sky() {
    return 1 - clamp((this.#h - 0.45) / 0.45, 0, 1);
  } // how much to look up past him: not at all from overhead
  // It points one way and stays there, whichever way he faces or turns: he moves about a little in the picture, and the mountain behind him keeps still.
  // p: him. way: which way the mountain takes him here (Course), never where he is heading. v: how he moves. rise(yaw): how the ground climbs that way (rise over run). ground(x, z): its height. Gives back where the drone should be, and the spot it looks at
  step(dt, him, way, rise, ground, cut, v = null) {
    const c = this.#c,
      u = this.#u,
      w = v ?? { x: 0, y: 0, z: 0 };
    this.#t += dt;
    if (cut) {
      this.#yaw = way;
      this.#s = this.side;
      this.#h = this.high;
      this.#f = this.far;
      this.#lift = this.#spin = 0;
      for (const k of ['x', 'y', 'z']) {
        c[k] = him[k];
        u[k] = w[k];
      }
    }
    this.#spin += (clamp(wrap(way - this.#yaw) / 3, -0.12, 0.12) - this.#spin) * ease(dt, 1);
    this.#yaw = wrap(this.#yaw + this.#spin * dt);
    const e = ease(dt, 0.14);
    this.#s += (this.side - this.#s) * e;
    this.#h += (this.high - this.#h) * e;
    this.#f *= Math.exp(Math.log(this.far / this.#f) * e);
    const off = Math.hypot(him.x - c.x, him.y - c.y, him.z - c.z) / (0.4 + this.#f * 0.05),
      pull = ease(dt, 1.6 / (1 + off * off * 5));
    for (const k of ['x', 'y', 'z']) {
      u[k] += (w[k] - u[k]) * ease(dt, 1.1);
      c[k] += u[k] * dt;
      c[k] += (him[k] - c[k]) * pull;
    }
    const p = c; // it flies along the middle of his turns, and he may stray from it by a few hundredths of the distance
    const t = this.#t,
      D = this.#f * (1 + 0.02 * Math.sin(t * 0.31)),
      a = this.#yaw + this.#s + 0.015 * Math.sin(t * 0.19) + Math.PI,
      sx = Math.sin(a),
      sz = -Math.cos(a),
      top = 1.5,
      lo = Math.atan(rise(a)),
      low = (this.#low = cut ? lo : this.#low + (lo - this.#low) * ease(dt, 1.2)); // from him towards the drone
    const want = low + (top - low) * clamp(this.#h + 0.012 * Math.sin(t * 0.27), 0.03, 1);
    const R = D * Math.cos(clamp(want + this.#lift, -1.2, top)),
      over = (X, Y, Z) => {
        let n = -2;
        for (let i = 1; i <= 14; i++) {
          const r = Math.max(1.5, (R * i) / 10),
            h = ground(X + sx * r, Z + sz * r) + 0.5 + r * 0.035;
          n = Math.max(n, Math.atan((h - Y) / r));
        }
        return n;
      },
      Y = p.y + 1; // over any ground between them, so that he stays in sight, and early over what comes next
    let need = over(p.x, Y, p.z);
    for (const s of [0.5, 1.1]) {
      const X = p.x + u.x * s,
        Z = p.z + u.z * s;
      need = Math.max(need, over(X, Math.min(Y, ground(X, Z) + 1), Z));
    } // and where he will be in a moment, below the next step
    const up = clamp(need - want, 0, top - Math.min(want, top)),
      lift = (this.#up = cut ? up : this.#up + (up - this.#up) * ease(dt, 0.25));
    this.#lift = cut ? lift : this.#lift + Math.min((lift - this.#lift) * ease(dt, lift > this.#lift ? 0.4 : 1.8), DRONE.climb * dt);
    const k = Math.min(top, want + this.#lift);
    return { x: p.x + sx * D * Math.cos(k), y: Y + D * Math.sin(k), z: p.z + sz * D * Math.cos(k), at: { x: p.x, y: Y, z: p.z } };
  }
}
