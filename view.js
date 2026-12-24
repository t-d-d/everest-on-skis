// Where the view points while he skis, and looking around by moving the phone. Plain sums, so test/view.mjs can run them without a page.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = (dt, secs) => 1 - Math.exp(-dt / secs);

// The middle of the view is a rolling average of where he is going. The turns of a run cancel out, which leaves the fall line; a traverse pulls it round to where he is heading.
// Three things on top: it comes back to the fall line faster than it leaves; it always leans a little downhill, so the slope below stays in sight; and in a wide turn it gives way enough that he can see where he is about to be.
export const VIEW_T = { away: 2.0, back: .9, still: .48, lean: .3 };
export class Centre {
  yaw = 0; avg = 0;
  // head: which way he is going. fall: straight down the ground around him, and tilt: how steep that is (rise over run). most: the most it may lean downhill, less on a narrow screen. see: how far from the middle he can head and still see the way
  step(dt, head, moving, fall, tilt, most, see, cut) {
    const k = ss(.12, .35, tilt); if (cut) this.avg = head;
    const off = wrap(this.avg - fall), home = k > .5 && Math.abs(wrap(head - fall)) < Math.abs(off) && Math.sign(wrap(head - this.avg)) !== Math.sign(off);
    this.avg = wrap(this.avg + wrap(head - this.avg) * ease(dt, !moving ? VIEW_T.still : home ? VIEW_T.back : VIEW_T.away));
    const d = wrap(this.avg - fall); let to = wrap(this.avg - clamp(d * VIEW_T.lean, -most, most) * k * (1 - ss(1.8, 2.4, Math.abs(d)))); // not when he climbs
    const m = wrap(head - to), over = Math.abs(m) - see; if (moving && over > 0) to += Math.sign(m) * over * .85 * (1 - ss(1.6, 2.6, Math.abs(m)));
    this.yaw = cut ? to : wrap(this.yaw + wrap(to - this.yaw) * ease(dt, .4)); return this.yaw;
  }
}

// The phone turns his head: turn it left or right, or tip it up or down, and he looks that way. Turning it like a steering wheel does nothing, because people do that without meaning to when they steer.
// Straight ahead is however the phone has been held. A glance and back ends exactly straight. If it is held there, his head comes back to the front by itself, and that way of holding it is the new straight ahead;
// the old one is remembered for a while, so taking the phone back to it does not make him look the wrong way. Slow turning, as when someone walks about or shifts in a seat, is let through.
export const HEAD = { x: 1.22, up: .8, down: .7, gain: 1.7, dead: .05, hold: 2, holdStill: 6, slow: .2, keep: 10 };
const quat = (a, b, g) => { const r = Math.PI / 360, [x, y, z] = [b * r, g * r, a * r], [cx, cy, cz, sx, sy, sz] = [Math.cos(x), Math.cos(y), Math.cos(z), Math.sin(x), Math.sin(y), Math.sin(z)]; return [cx * cy * cz - sx * sy * sz, sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz + sx * sy * cz]; };
export class Tilt {
  x = 0; y = 0; on = true; seen = false; rx = 0; ry = 0; #q = null; #t = 0; #a = [0, 0]; #b = [0, 0]; #was = [0, 0]; #fast = 0; #held = 0; #kept = 0; #home = 0; // from a to b, about each axis, is straight ahead: usually one spot
  // one reading of how the phone is held (degrees, as a deviceorientation event gives them); turned: how far the picture is turned on it; t: seconds
  read(a, b, g, turned, t) {
    if (a === null || b === null || g === null || a === undefined) return; this.seen = true; const q = quat(a, b, g), p = this.#q, gap = t - this.#t; this.#q = q; this.#t = t; if (!p || gap > .4) return;
    let w = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3], x = p[0] * q[1] - p[1] * q[0] - p[2] * q[3] + p[3] * q[2], y = p[0] * q[2] + p[1] * q[3] - p[2] * q[0] - p[3] * q[1]; if (w < 0) { x = -x; y = -y; } x *= 2; y *= 2; if (Math.hypot(x, y) > .6) return; // a jump, not a hand
    const c = Math.cos(turned * Math.PI / 180), s = Math.sin(turned * Math.PI / 180); this.rx -= x * s + y * c; this.ry -= x * c - y * s; // about the upright of the picture, and about its width
  }
  zero() { this.x = this.y = this.rx = this.ry = this.#fast = this.#held = this.#kept = this.#home = 0; this.#a = [0, 0]; this.#b = [0, 0]; this.#was = [0, 0]; }
  step(dt, moving) {
    const r = [this.rx, this.ry], a = this.#a, b = this.#b, w = this.#was; const v = [0, 1].map(i => (r[i] - w[i]) * ease(dt, .1)); w[0] += v[0]; w[1] += v[1]; this.#fast += (Math.hypot(...v) / Math.max(dt, .004) - this.#fast) * ease(dt, .12); // how fast it is really turning, without the shake of a hand
    const off = i => r[i] < a[i] ? r[i] - a[i] : r[i] > b[i] ? r[i] - b[i] : 0, o = Math.hypot(off(0), off(1)), slow = this.#fast < HEAD.slow;
    if (slow && o < .14 && !this.#held) for (const i of [0, 1]) { const d = off(i) * ease(dt, .35); if (!this.#kept || d > 0) b[i] += d; if (!this.#kept || d < 0) a[i] += d; }
    // how long he has been looking away. It counts slowly while the phone is still being moved about
    this.#held = o > (this.#held ? HEAD.dead : .14) ? this.#held + dt * (this.#fast < .5 ? 1 : .3) : 0;
    if (this.#held > (moving ? HEAD.hold : HEAD.holdStill)) { for (const i of [0, 1]) { if (r[i] > b[i]) { b[i] = r[i]; a[i] = Math.max(a[i], b[i] - 1.1); } else if (r[i] < a[i]) { a[i] = r[i]; b[i] = Math.min(b[i], a[i] + 1.1); } } this.#held = 0; this.#kept = HEAD.keep; this.#home = 1.4; }
    else if (this.#kept && !(this.#kept = Math.max(0, this.#kept - dt)) || !this.#kept) for (const i of [0, 1]) { const c = clamp(r[i], a[i], b[i]), k = ease(dt, .8); a[i] += (c - a[i]) * k; b[i] += (c - b[i]) * k; } // forget the old way of holding it
    this.#home = Math.max(0, this.#home - dt); const e = ease(dt, this.#home ? .4 : .07), one = (v, m) => this.on ? m * Math.tanh(Math.sign(v) * Math.max(0, Math.abs(v) - HEAD.dead) * HEAD.gain / m) : 0, y = off(1);
    this.x += (one(off(0), HEAD.x) - this.x) * e; this.y += (one(y, y < 0 ? HEAD.up : HEAD.down) - this.y) * e;
  }
}

// The drone. The player says where it should be (which side of him, how high, how far) and it flies itself: it holds that place on his way down until it is moved.
// side: round him, 0 is behind. high: 0 is along the snow, 1 straight above. far: metres
export const DRONE = { side: .45, high: .24, far: 18, near: 5, most: 80 };
export class Drone {
  side = DRONE.side; high = DRONE.high; far = DRONE.far; moved = false; #s = DRONE.side; #h = DRONE.high; #f = DRONE.far; #yaw = 0; #spin = 0; #lift = 0; #t = 0; #on = false;
  turn(x, y) { this.side += x; this.high = clamp(this.high + y, 0, 1); this.moved = true; }
  zoom(f) { this.far = clamp(this.far * f, DRONE.near, DRONE.most); this.moved = true; }
  home() { this.side = this.#s + wrap(DRONE.side - this.#s); this.high = DRONE.high; this.far = DRONE.far; } // the short way round
  // p: him. way: the direction of his way down. pace: 0 when he stands, and it hangs where it is however he turns, 1 when he skis. rise(yaw): how the ground climbs that way (rise over run). ground(x, z): its height. Gives back where the drone should be
  step(dt, p, way, rise, ground, cut, pace = 1) {
    this.#t += dt; if (cut) { this.#yaw = way; this.#s = this.side; this.#h = this.high; this.#f = this.far; this.#lift = this.#spin = 0; }
    this.#spin += (clamp(wrap(way - this.#yaw) / (1.6 + this.#f * .02), -.6, .6) * pace - this.#spin) * ease(dt, .35); this.#yaw = wrap(this.#yaw + this.#spin * dt); const e = ease(dt, .14); this.#s += (this.side - this.#s) * e; this.#h += (this.high - this.#h) * e; this.#f *= Math.exp(Math.log(this.far / this.#f) * e);
    const t = this.#t, D = this.#f * (1 + .02 * Math.sin(t * .31)), a = this.#yaw + this.#s + .045 * Math.sin(t * .19) + Math.PI, sx = Math.sin(a), sz = -Math.cos(a), top = 1.5, low = Math.atan(rise(a)); // from him towards the drone. It drifts a little, as they do
    const want = low + (top - low) * clamp(this.#h + .012 * Math.sin(t * .27), .03, 1); let need = -2; const R = D * Math.cos(clamp(want + this.#lift, -1.2, top)), Y = p.y + 1;
    for (let i = 1; i <= 14; i++) { const r = Math.max(1.5, R * i / 10), h = ground(p.x + sx * r, p.z + sz * r) + .5 + r * .035; need = Math.max(need, Math.atan((h - Y) / r)); } // over any ground between them, so that he stays in sight, and early over what comes next
    const lift = clamp(need - want, 0, top - Math.min(want, top)); this.#lift = cut ? lift : this.#lift + (lift - this.#lift) * ease(dt, lift > this.#lift ? .25 : 1.6); const k = Math.min(top, want + this.#lift);
    return { x: p.x + sx * D * Math.cos(k), y: Y + D * Math.sin(k), z: p.z + sz * D * Math.cos(k) };
  }
}
