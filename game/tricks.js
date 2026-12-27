// Tricks in the air. A flick turns him that way: sideways spins him, up or down flips him over, and a corner does both. Held, it goes round again.
// Only what he looks like turns. Where he goes does not, so a trick never costs speed, and a bad landing is no fall. Plain sums, with no game attached
const TAU = Math.PI * 2;
// How many seconds each takes is about what it takes a good skier, so he needs a real drop
export const KINDS = {
  spin: { flip: 0, turn: 0.5, time: 0.65, points: 100 }, // half a turn, so he can also land backwards
  flip: { flip: 1, turn: 0, time: 1.1, points: 500 },
  cork: { flip: 1, turn: 1, time: 1.25, points: 900 },
};
const CHANCE = 0.85, // how much of the time a trick takes he must have, to try it
  NEAR = 0.12, // how much of a turn may be missing when he touches down
  ROUND = [0.24, 0.3], // turning forwards again is easier: a hop will do. With at least this many seconds in the air, he takes no less than that many
  TOP = 10; // the multiplier goes no higher
const TIMES = ['', '', 'Double ', 'Triple ', 'Quadruple '];
export class Tricks {
  constructor() {
    this.reset();
  }
  reset() {
    this.total = 0;
    this.combo = 0;
    this.best = 0;
    this.news = null; // what to tell the player: { good, name, points, times }
    this.stop();
  }
  stop() {
    this.rear = false; // skiing backwards
    this.rest();
  }
  // how he stands on the snow
  rest() {
    this.flip = 0; // how far round he is, in turns. Front flips and turns to his right are above 0
    this.turn = this.rear ? 0.5 : 0;
    this.now = this.next = null;
    this.did = [];
    this.easing = 0;
    this.easy = false; // only coming round to face forwards again
  }
  get on() {
    return !!(this.now || this.did.length);
  }
  // for the camera: he needs room round him
  get busy() {
    return !this.easy && (this.on || this.easing > 0);
  }
  // x: right, y: down, as on the screen. left: seconds until he comes down
  flick(x, y, left) {
    const l = Math.hypot(x, y) || 1,
      q = { x: Math.abs(x / l) > 0.42 ? Math.sign(x) : 0, y: Math.abs(y / l) > 0.42 ? Math.sign(y) : 0, k: 0, rear: this.rear },
      n = this.now;
    if (n && n.k * n.time < 0.13 && !(q.x && q.y) && !(n.x && n.y) && !!n.x !== !!q.x) {
      Object.assign(q, { x: n.x || q.x, y: n.y || q.y, k: (n.k * n.time) / KINDS.cork.time });
      this.now = null;
    } // two keys, one just after the other, are a corner
    q.kind = q.x && q.y ? 'cork' : q.y ? 'flip' : 'spin';
    q.time = KINDS[q.kind].time;
    if (this.now) {
      this.next = q;
      return true;
    }
    const easy = this.rear && q.kind === 'spin' && left < q.time * CHANCE;
    if (easy && left > ROUND[0]) q.time = Math.max(ROUND[1], left * 0.9);
    else if (left < q.time * CHANCE) return false; // no chance
    this.easy = easy;
    this.easing = 0;
    this.now = q;
    return true;
  }
  step(dt, hold) {
    const n = this.now;
    if (n) {
      if (this.easy) hold = false;
      const K = KINDS[n.kind],
        k = Math.min(1, n.k + dt / n.time),
        d = k - n.k;
      n.k = k;
      this.flip -= n.y * K.flip * d;
      this.turn += n.x * K.turn * d;
      if (k === 1) {
        this.did.push(n);
        this.now = this.next || (hold ? { ...n, k: 0 } : null);
        this.next = null;
      }
    } else if (this.easing > 0) {
      const k = Math.min(1, dt / this.easing);
      this.flip += (this.to[0] - this.flip) * k;
      this.turn += (this.to[1] - this.turn) * k;
      if ((this.easing -= dt) <= 0) this.rest();
    }
  }
  // he touches down. Says whether it was a trick at all
  land() {
    let n = this.now;
    const K = n && KINDS[n.kind];
    if (n && n.k * Math.max(K.flip, K.turn) < NEAR && (this.did.length || n.k < 0.2)) n = null; // hardly begun
    if (n && (1 - n.k) * Math.max(K.flip, K.turn) < NEAR) {
      this.did.push(n);
      n = null;
    }
    const all = this.did,
      was = this.on;
    this.now = this.next = null;
    this.did = [];
    if (!was) return false;
    if (this.easy) {
      this.about(0.25);
      return true;
    }
    // he skis on the way he landed, or after a bad one the way he was
    const side = this.rear ? 0.5 : 0,
      half = Math.round(this.turn * 2);
    this.to = [Math.round(this.flip), n ? Math.round(this.turn - side) + side : half / 2];
    if (!n) this.rear = half % 2 !== 0;
    this.easing = 0.4;
    if (n) {
      this.combo = 0;
      this.news = { good: false };
    } else if (all.length) {
      this.combo = Math.min(TOP, this.combo + 1);
      this.best = Math.max(this.best, this.combo);
      const points = Math.round(all.reduce((s, q) => s + KINDS[q.kind].points, 0) * (1 + 0.5 * (all.length - 1)));
      this.total += points * this.combo;
      this.news = { good: true, name: name(all), points, times: this.combo };
    }
    return true;
  }
  // he comes round to face forwards, on the snow
  about(secs) {
    this.now = this.next = null;
    this.did = [];
    this.rear = false;
    this.easy = true;
    this.to = [Math.round(this.flip), Math.round(this.turn + (this.turn % 1 > 0 ? 0.01 : -0.01))];
    this.easing = secs;
  }
  // a fall ends the run of good landings
  lose() {
    this.combo = 0;
    this.stop();
  }
  // as angles, for the figure
  get angles() {
    return [this.flip * TAU, this.turn * TAU];
  }
}
// what he did, in the order he did it: "360 + Double backflip"
export function name(all) {
  const L = [];
  for (const q of all) {
    const l = L.at(-1);
    if (l && l.kind === q.kind && l.y === q.y && l.x === q.x) l.n++;
    else L.push({ ...q, n: 1 });
  }
  return L.map(q =>
    q.kind === 'spin' // skiing backwards, what flips him over on to his back is a front flip
      ? `${q.n * 180}`
      : (TIMES[q.n] ?? q.n + ' × ') +
        (q.kind === 'flip' ? (q.y > 0 !== !!q.rear ? 'backflip' : 'front flip') : q.y > 0 !== !!q.rear ? 'cork' : 'misty'),
  )
    .join(' + ')
    .replace(/^./, c => c.toUpperCase());
}
