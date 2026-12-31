// The skier: simple physics on the real terrain plus a posed figure built from primitives.
import { wet } from './water.js';
import * as THREE from 'three';
import { T, floor, floorNormal, rockAt, iceAt, bumpAt, softAt, slickAt, crustAt, DEEP, vn, out, ss } from './core.js';
import { figure } from './figure.js';
import { Ragdoll } from './ragdoll.js';
import { clamp, lerp, wrap } from './math.js';
import { SET, MOUNTAIN } from './day.js';
import { Tricks } from './tricks.js';
import { Turns } from './turns.js';
import { PLAY } from './gameplay.js';
import { FEEL } from './feel.js';
import { packed } from './pack.js';
import { moved, ploughed, NONE } from './moved.js';
import { asks } from './control.js';
import { Balance, BALANCE } from './balance.js';
import { dice } from './chance.js';
import { Legs, LEGS } from './legs.js';
import { swap, walk, feet, swing, carry } from './walk.js';
// This file is the model: the hill, the snow, the skis, and what a body can do on them. The same everywhere: steep, ice and slow should come out of the sums, not have cases of their own. A few limits in here still do (how steep he can climb, where pushing with his poles ends) and are to be looked at.
// What is there only to make a good game is a rule in gameplay.js, and used here as PLAY.something, so that the two can be told apart.

// ---- the hill, the snow and the air
// speeds in m/s on ordinary snow (bumpiness 1): the skis start to chatter, start to leave the ground, and leave it at every bump
const LIMIT = SET.speed,
  CRUST = SET.crust,
  HEAVY = SET.soft.heavy,
  AIR = SET.air;
// ---- the game's own rules, see gameplay.js
const SLIP = PLAY.slip;
// ---- his body
// What he can stand against. The snow pushes on his skis and the push goes through his legs into him: he bends down and leans away from it, as far as it takes, and it does him no harm. Only what is more than that tips him over his skis.
// takes: the most he can hold across his skis, m/s2, about 1.3 times his weight, with his hip nearly on the snow. legs: the most his legs can press against the snow in all, whichever way, m/s2: twice his weight. back: what his back takes up by folding when his legs are bent to the end, m/s
const BODY = { takes: 13, legs: 20, back: 2.5 };
// What knocks him off his balance. All of it goes to balance.js, and whether he falls is settled there.
// uneven: how hard the bumps of ordinary snow knock him, for each m/s he goes. Each bump has its own size and its own way to push, always the same in the same place. Most are small and a few are several times as big, so there is no speed at which he is safe and none at which he is sure to fall. across: how much of that goes to the side
// trips: how much of his speed a step in the snow higher than his legs can bend throws him over it with, for each m it is too high. stones: how hard loose stones knock him, for each m/s. tips: how hard his tips pull him over once they are caught under broken crust, m/s2 for each (m/s)2. braced: how much of the stop as the crust breaks still catches him out. folds: how much of a landing too hard for his legs throws him, once his back has folded over them and taken its share
export const KNOCK = { uneven: 0.0047, tail: 1.2, across: 0.7, every: 2.2, trips: 1, stones: 0.012, tips: 0.045, braced: 0.4, folds: 0.5 };
const WHY = {
  bump: 'You lost control',
  land: 'You fell',
  step: 'You fell',
  edge: 'You caught an edge',
  ice: 'Your skis slid out on the ice',
  crust: 'The crust broke under you',
  rock: 'The rocks threw you',
  snow: 'Your skis stopped and you did not',
};
// ---- how low he is
// He goes lower as it gets steep, fast or rough and as he turns, and stands up again when it eases. crouch says how far: 0 is standing tall, 1 is as low as he skis. All of it is in m
// eyes: how much lower that takes his eyes, and ahead how far forward over his skis. hips: how far it bends his legs, and travel: how far they can bend in all. What he has bent he can stretch again, and only what is left can he still bend: going over a bump he bends over the top of it and stretches down behind it, so he takes the most of it from the middle, and on rough snow that is where he goes
// weight: how high his weight is standing tall, and drops: how much of the way his eyes go it goes down with them. usual: how low he is at speed, when it matters. BODY.takes is for him as he is then: standing taller he takes less, and he never takes much more
const LOW = { eyes: 0.46, ahead: 0.16, hips: 0.22, travel: 0.46, spare: 0.03, bump: 0.3, weight: 1.05, drops: 0.72, usual: 0.44 };
const POLE = 1.07; // m from his hand to the point
const luck = dice('run'); // for all that decides where he goes and whether he falls, and nothing else
const REAR = 1.3; // backwards, rough snow is as hard as it is this much faster
const HOP = { lasts: 0.35, room: 0.13 }; // lasts: he pushes with his legs until they are stretched, and for no longer than this, s. room: bent less than this, m, there is nothing to push with, and he bends them that far first
const { gravity: G, hold: HOLD, air: THICK } = MOUNTAIN.world,
  V3 = THREE.Vector3,
  // What the air does to him: half its density at sea level (1.225 kg/m3), times how much of him it meets (m2, with his pack: standing tall, what being low takes off that, and what leaning forward with his arms in front of him does), over what he weighs with it all (kg). thin: how much is left of it at each height, by the standard atmosphere. At 4,800 m it is 61%, at 8,850 m 39%
  [DRAG, LOWER, TUCKED] = [0.64, 0.1, 0.13].map(area => ((0.5 * 1.225 * area) / 90) * THICK),
  thin = y => Math.max(0.05, 1 - 2.2558e-5 * Math.max(0, y)) ** 4.256,
  LONGEST = (4 * 9.81) / G; // seconds in the air to look ahead

// ---- his skis, and how he turns them
// The tightest curve he can ski, m, and how much of that pulling back takes off. skate: how fast he turns as he pushes along on the flat, and step: on the spot, in small steps, radians a second
// up: how far round from straight down he can get stepping up a hill, rad: nearly straight up it (3.14) and never past, as his skis lie across it all the while. hill: from how steep, degrees
const TURN = { tight: 3, twist: 0.45, skate: 0.45, step: 0.6, up: 2.9, hill: 9 };
// Weight forward on good snow, he carves: he only tips his skis, and never twists them. hard: how much of what the snow will hold he uses, all the way over. tight: the tightest such curve, m
const CARVE = { hard: 0.94, tight: 6 };
// An edge that runs in the groove it cuts holds this much more than one that slides, and slides from the first of these to the second: how fast it goes sideways, for each m/s he goes. With it a carved turn presses him down with up to 1.7 times his weight, as measured on good skiers
const GROOVE = { holds: 1.4, slides: [0.06, 0.2] };
// His weight thrown over: he goes light and his skis swing round, the further the harder he threw it, and the swing dies away. How far and for how long is in feel.js, with how fast sideways they catch.
// The hill helps: hill is how hard it swings him as he falls over his skis, like a pendulum of 1 / hill metres, and falls how much of what holds him up he lets go of as he does, for each m/s2 of it. So his skis are light while they swing, and when their edges take hold he has to catch himself and presses hard: see legs.js. He comes well round on a steep slope and half way on the flat, with no rule for steep ground.
// in: s before it has got to his skis. hold: how much harder than his edges alone he can push then, as his legs and his pole take part of his way over. slow: landing on his edges takes off what the hill has added, m/s2. bite: how far past straight down his edges take hold of the hill on the other side, rad, and bites: how fast that stops the swing, a second
const THROW = { hill: 1.9, falls: 0.35, in: 0.05, hold: 0.9, slow: 9, bite: [0.95, 1.35], bites: 14 };
// His skis across the way he goes, scraping. hold: what that takes off him, as a part of what presses him on the snow, which is less the steeper it is. ledge: slow, his edges cut a ledge to stand on as well, all of it below the first speed, m/s, and none above the second
const SCRAPE = { hold: 0.95, ledge: 0.8, slow: [2, 7] };
const REACH = 1.3; // how far he goes on one push of his poles, m
export class Skier {
  constructor(scene) {
    this.p = new V3();
    this.v = new V3();
    this.n = new V3(0, 1, 0);
    this.rocks = null;
    this.fx = [];
    this.puts = 0; // how often he has been put somewhere
    this.balance = new Balance();
    this.support = new Legs();
    this.trick = new Tricks();
    this.turns = new Turns();
    this.rag = null;
    this.afresh();
    figure(this, scene);
  }
  // as he is before he has skied a metre: at the start of every run, so that nothing of the last one goes into it. place() then puts him somewhere
  afresh() {
    this.yaw = 0;
    this.held = true;
    this.air = 0;
    this.fall = 0;
    this.lost = null;
    this.rock = 0;
    this.slip = 0;
    this.moved = NONE;
    this.speed = 0;
    this.slope = 0;
    this.edge = 0;
    this.lean = 0;
    this.thrown = null; // his weight is on its way over, see THROW
    this.rate = 0; // how fast he is turning, rad/s
    this.crouch = 0.1;
    this.tuck = 0; // leaning forward to go faster, with his arms in front of him, out of the wind
    this.still = 1;
    this.exert = 0;
    this.safe = [];
    this.safeT = 0;
    this.mark = { seg: 0, path: 0 };
    this.fallT = 0;
    this.phase = 0;
    this.sit = 0;
    this.brace = 0;
    this.heldT = 0;
    this.fresh = true;
    this.climb = '';
    this.yo = 0;
    this.slipping = false;
    this.slips = 0;
    this.round = 0; // the way of a turn he holds on past across the hill, -1 or 1
    this.comes = false; // he has stopped with his tips up the hill, and brings his skis across
    this.steps = false; // he turns where he stands, in small steps
    this.heads = null; // which way he was climbing as he stopped for breath, with his skis across the hill: up again, and he goes on that way
    this.nag = 0;
    this.shake = 0;
    this.small = this.lie = this.pull = this.pulled = 0;
    this.hs = 1;
    this.glance = this.shoulder = 0; // how far his shoulders are turned to look behind him, and to which side
    this.judder = this.gap = this.stony = 0;
    this.rattle = this.wobble = this.run = this.went = 0;
    this.slow = 0;
    this.downT = 0;
    this.clock = 0;
    this.bump = 1;
    this.chips = this.puff = this.wetT = 0;
    this.slowed = false;
    this.flex = 0; // how his legs are bent for the snow under him: see absorb
    this.kick = this.shift = 0; // what the ground did to his skis in this step, square to the slope: how much faster upwards they go, m/s, and how much higher they are besides, m
    this.spared = this.spares = 0; // s after a landing the game goes easy on, and how much of what he can save it leaves him then
    this.felt = null; // what he has the snow under him down as: how it was a moment ago
    this.taken = null; // something else has hold of him in the air: see surprise.js
    this.hopped = this.again = this.dips = false;
    // hopped: he jumped by himself. again: he was standing when he did, and stands again after it. jumps: s for which he is still pushing himself off. dips: he bends his legs for it
    this.jumps = 0;
    this.clamber = 0; // 1: he is climbing over a wall
    this.foot = false; // on foot. kit: 0 with his skis on, 1 with them on his back. The rest is walk.js's
    this.kit = this.pace = this.slide = this.gait = this.stride = this.print = 0;
    this.oar = { a: 0, on: false, pole: false, k: 0, u: 0, leg: 0 }; // how he pushes himself along: see drive()
    this.soft =
      this.sink =
      this.dive =
      this.tip =
      this.late =
      this.slick =
      this.crust =
      this.strain =
      this.through =
      this.eased =
      this.gone =
      this.plates =
        0;
    this.balance.clear();
    this.support.rest();
    this.trick.reset();
    this.turns.reset();
  }
  // yaw: the way he should go. On a slope he is put across it, on that side, and turns to yaw when he sets off. foot: with his skis on his back
  place(x, z, yaw, foot = false) {
    this.puts++;
    this.endFall();
    this.trick.stop();
    this.turns.reset();
    this.taken = null;
    this.hopped = this.again = false;
    this.jumps = this.spared = 0;
    this.dips = false;
    this.neck = null;
    this.calm();
    this.hit = this.dive = this.tip = this.late = this.strain = this.through = this.eased = this.gone = 0;
    this.p.set(x, floor(x, z), z);
    this.depth();
    this.over = this.landed = 0;
    this.foot = foot;
    this.kit = +foot;
    this.pace = this.slide = this.stride = 0;
    this.v.set(0, 0, 0);
    this.yaw = yaw;
    this.held = true;
    this.fresh = true;
    this.heldT = 0;
    this.sit = this.brace = 0;
    this.climb = '';
    this.yo = 0;
    this.thrown = null;
    this.air = 0;
    this.fall = 0;
    this.rattle = this.wobble = this.run = this.went = 0;
    this.lost = null;
    this.balance.clear();
    this.felt = null;
    this.fallT = 0;
    this.track = null;
    this.safe = [{ x, z, yaw, foot, mark: this.mark }];
    const n = floorNormal(x, z, 1.3, this.p.y);
    this.n.set(n.x, n.y, n.z);
    this.slope = Math.acos(clamp(n.y, -1, 1)) * 57.3;
    this.stony = ss(0.25, 0.6, rockAt(x, z));
    this.speed = 0;
    this.swing = this.up = this.comes = this.steps = false;
    this.heads = null;
    this.round = 0;
    this.aim = null;
    const down = Math.atan2(n.x, -n.z);
    if (!foot && !this.holds(down)) {
      this.yaw = wrap(yaw + this.across(down));
      if (Math.abs(wrap(yaw - down)) < 1.5) this.aim = yaw;
    }
  }
  // how far he stands in the snow
  depth() {
    const { x, z } = this.p;
    this.crust = crustAt(x, z);
    this.soft = softAt(x, z) * (1 - this.crust);
    this.slick = slickAt(x, z);
    this.strained = this.jolt = 0;
    this.groove = GROOVE.holds; // how much more than a sliding edge his hold now
    this.pack = packed(this, iceAt(x, z), HEAVY);
    this.sink = this.soft * DEEP * 0.6;
  }
  // Standing still: skis that point down the hill, or back down it, run. They only hold across it, or where it is nearly flat; on rock there is more to hold them
  holds(down) {
    return Math.abs(Math.tan(this.slope / 57.3) * Math.cos(this.yaw + this.yo - down)) < 0.058 + this.stony * 0.36 + this.soft * 0.09;
  }
  // stepping up, he turns by so much, rad. On a hill he gets to the other side only by way of straight down it
  stepRound(by, down) {
    const a = wrap(this.yaw - down),
      most = Math.max(TURN.up, Math.abs(a));
    this.yaw = wrap(down + (this.slope > TURN.hill ? clamp(a + by, -most, most) : a + by));
  }
  along() {
    return this.v.x * Math.sin(this.yaw) - this.v.z * Math.cos(this.yaw);
  } // how fast he goes the way his skis point: below 0, backwards
  // How fast he turns, radians a second. Skis turn as they run, along a curve no tighter than TURN.tight, so with no speed they do not turn at all. Pulling back he can twist them round in less.
  // Held on past straight across the hill, a turn carries him up it only as long as his speed lasts: with enough of it right over the top, and with less it runs out, and he slides away backwards: back round the same curve, as he is still on the same edges. Turned up it from where he stands it is the same, and he does not get far.
  // The other way, as he slides, it swings him down the hill again. On gentle ground he can go right round
  turnRate(steer, down, most, back, going) {
    const a = wrap(this.yaw - down),
      way = Math.abs(steer) > 0.3 ? Math.sign(steer) : 0,
      over = Math.abs(a) - Math.PI / 2,
      v = this.along(),
      hill = ss(6, 12, this.slope),
      tight = TURN.tight * (1 - TURN.twist * back);
    if (!way || way !== this.round) this.round = 0;
    if (way && way === Math.sign(a) && over > 0 && (v > 0 || hill > 0.5)) this.round = way;
    if (this.air) return steer * most;
    // stuck fast, he steps round as he does where he stands
    const stood = this.round ? 0 : TURN.step * (1 - ss(0.1, 0.25, this.speed)) * (way === Math.sign(a) && over > -0.1 ? 1 - hill : 1),
      rate = Math.min(most, Math.max(this.speed / tight, stood, going ? TURN.skate * (1 - hill) : 0)); // pushing along on the flat, he can step round a little as he skates
    if (this.round && v < 0) return (steer * Math.max(-most, v / tight)) / 2;
    return steer * rate;
  }
  // the most a sliding edge can hold, m/s2: the harder he presses on it, the more
  bite() {
    return HOLD * this.pack.hold * this.support.press;
  }
  // how much his skis take off his speed when they lie across his way, m/s2. The hill pulls at him all the while, so on a slope of about 40 degrees the two are even, and any steeper he only stops if he is slow already. Deep snow piles up in front of them
  // He never lets them take more than he can stand against: he flattens them
  scrape(v, soft) {
    return Math.min(
      BODY.takes * this.support.press,
      this.bite() * (SCRAPE.hold * this.n.y * (1 + soft * 0.5) + SCRAPE.ledge * (1 - ss(...SCRAPE.slow, v))),
    );
  }
  // How hard the snow shoves his skis when they go sideways through it, m/s2: they plough, so it grows with the square of how fast, and with how much there is in their way
  shoved(vs) {
    return BODY.takes * (vs / FEEL.catches) ** 2 * this.pack.weight;
  }
  // What the snow does to his skis that he was not ready for throws his weight past them, along them and to his right, m/s2. He leans for what he feels under him, so he takes any turn he makes by himself, and is caught out when the snow changes under him: on to ice his skis slide away from under him, and into soft snow they stop and he does not. More than he can stand against is always too much, however well he knew
  thrownBy(dt, vs, along, across, more) {
    const takes = BODY.takes * this.steady(),
      shoved = this.shoved(vs);
    this.strained = shoved / takes; // how near it is to that, 1 is all he can take
    // pressing harder on the snow he is shoved harder, and can stand as much more against it
    this.balance.push(0, Math.sign(vs) * Math.max(0, shoved - takes) * this.support.press * dt, 'edge');
    this.balance.push(0, across * dt, this.slick > 0.3 ? 'ice' : 'edge');
    this.balance.push(along * dt, 0, this.through ? 'crust' : this.stony > 0.2 ? 'rock' : 'snow');
    if (more) this.balance.push(more * dt, 0, 'crust');
  }
  // how high his weight is over the snow, m
  high() {
    return Math.max(0.35, LOW.weight - LOW.drops * this.low() + this.flex);
  }
  // How big the bump is that he is going over: 1 on average, and one in twenty is three times that. turned: which way it pushes him, rad
  bumped(x, z) {
    const of = k => {
      const q = Math.sin(Math.floor(x / KNOCK.every) * 127.1 + Math.floor(z / KNOCK.every) * 311.7 + k * 74.7) * 43758.5453;
      return q - Math.floor(q);
    };
    return { size: (-Math.log(1 - 0.9999 * of(0))) ** KNOCK.tail, turned: of(1) * 2 * Math.PI };
  }
  // How fast he can turn when he only tips his skis, radians a second. He is good at it: he asks no more of his edges than they will hold, so he does not skid, and once they slide he eases off until they bite again. Turning up the hill they have the hill to hold as well, so the curve opens. On ice or on a steep slope there is little left to turn with, and it comes out wide and fast with no rule for that here
  carveRate(steer, going) {
    const { n } = this,
      up = (this.along() < 0 ? 1 : -1) * Math.sign(steer) * (n.x * Math.cos(this.yaw) + n.z * Math.sin(this.yaw)), // how steeply it rises on the side he turns to
      flat = (1 - (n.x * Math.sin(this.yaw) - n.z * Math.cos(this.yaw)) ** 2) / n.y, // yaw is counted on the map, and he turns on the slope: pointing down it, a little on the map is more there
      v = Math.max(1, this.speed);
    return Math.max(
      going,
      Math.min(v / CARVE.tight, (flat * Math.max(0, CARVE.hard * this.groove * this.bite() - Math.max(0, up) * G)) / v),
    );
  }
  // way: which way he threw it. much: how hard, 0 to 1. w: how fast his skis swing round from it, rad/s, and more: what is still on its way to them. t: how long ago it began, and v: how fast he went then
  throwing(inp, down, dt) {
    const q = inp.throw;
    inp.throw = 0;
    if (q && !this.held && !this.air && this.speed > 0.5) {
      const way = Math.sign(q);
      if (this.thrown?.way !== way) this.thrown = { way, much: 0, w: this.thrown?.w ?? 0, more: 0, t: 0, v: this.speed }; // thrown back again, it first has to stop the other
      this.thrown.much = Math.min(1, this.thrown.much + Math.abs(q));
      this.thrown.more += (q * FEEL.swing) / (FEEL.takes / 2);
    }
    const w = this.thrown;
    if (!w) return;
    w.t += dt;
    const steep = Math.hypot(this.n.x, this.n.z),
      load = this.n.y * this.support.press, // how much of his weight is on his skis: a steep hill carries less of it, and less still while he falls over them. The lighter they are, the less they rub as they swing
      k = w.more * (1 - Math.exp(-dt / THROW.in)),
      a = (w.a = wrap(this.yaw + this.yo - down) * w.way);
    const was = w.w;
    w.more -= k;
    w.w += k;
    // His edges held him against the hill. As far as he has let go of them, it pulls him over his skis: round to straight down, the harder the steeper it is, and past that it holds him back
    w.w -= w.way * THROW.hill * w.much * steep * G * Math.sin(a) * dt;
    w.w *= Math.exp(
      -dt *
        ((2 * load) / FEEL.takes + THROW.bites * this.support.press * ss(...THROW.bite, a) * (1 - ss(2, 2.3, a)) * ss(4, 12, this.slope)),
    );
    w.mean = (was + w.w) / 2; // over this step, so that long steps swing them as far as short ones
    if (this.air || inp.stop || (w.t > 0.15 && w.w * w.way < 0.25)) this.thrown = null;
  }
  across(down) {
    const a = wrap(down + Math.PI / 2 - this.yaw),
      b = wrap(down - Math.PI / 2 - this.yaw);
    return Math.abs(a) < Math.abs(b) ? a : b;
  } // the shortest turn that puts him across the hill
  // how far below standing tall his eyes are, m
  low() {
    return this.crouch * LOW.eyes + this.deep;
  }
  // What the air takes off him, for each (m/s)2 at sea level: the lower he is, the less of him it meets
  drag() {
    return DRAG - LOWER * Math.min(1, this.low() / LOW.eyes) ** 2 - TUCKED * this.tuck;
  }
  // How hard a push it takes to tip him over, against how hard it mostly is. His weight has to be lifted over his skis, and the lower it is the further that is
  steady() {
    const high = low => LOW.weight - LOW.drops * low;
    return Math.sqrt(high(LOW.usual) / this.high());
  }
  // How much of a bump his legs can not take up, as a part of it: size is how high it is, m, and bent how far they are bent already. Over the top he runs out of bend, and behind it out of stretch
  missed(size, bent = clamp(this.crouch * LOW.hips + this.deep - this.flex, 0, LOW.travel)) {
    const over = x => 0.05 * Math.log(1 + Math.exp(x / 0.05));
    return (over(size - LOW.spare - bent) + over(size - LOW.travel + bent)) / size;
  }
  // small bumps at speed: rattle and lost grip first, then hops. Each knocks him off his balance a little, and a few of them a lot
  rough(dt, sp, n) {
    const b = (this.bump = bumpAt(this.p.x, this.p.z)),
      rear = this.trick.rear;
    if (rear) sp *= REAR; // he feels it as if he went faster
    this.rattle = clamp((sp - LIMIT.chatter) / (LIMIT.wild - LIMIT.chatter), 0, 1.5) * b;
    this.went += (rear ? sp / REAR : sp) * dt;
    if (b && this.went > KNOCK.every) {
      this.went = 0;
      const { size, turned } = this.bumped(this.p.x, this.p.z),
        k = KNOCK.uneven * sp * b * size * (1 + this.missed(LOW.bump * b) - this.missed(LOW.bump * b, LOW.travel / 2));
      this.balance.push(k * Math.cos(turned), k * KNOCK.across * Math.sin(turned), 'bump');
    }
    this.run += (rear ? sp / REAR : sp) * dt;
    if (this.run < 2.2 || !this.rattle) return;
    this.run = 0;
    const s = clamp((vn(this.p.x / 2.3 + 40, this.p.z / 2.3) - 0.35) / 0.5, 0, 1);
    this.fx.push(['chatter', Math.min(1, this.rattle * (0.35 + s * 0.65))]); // the same bump is always in the same place
  }
  // His body on its legs. He reads the snow from a little behind his skis to a little ahead, and his legs bend and stretch so that his hips go along the average of it and not over each bump.
  // Only what the legs cannot take up, and the blow of a landing, reaches his back, arms and head. In m: flex is how far his hips are above (+) or below (-) where he would hold them on smooth snow:
  // reach is the part he does himself, give the part that is forced on him. fold is how far his back is thrown forward, lift his hands, sway to one side.
  // Of this only deep is felt, as it is part of how low he is. The rest is only looked at
  calm() {
    this.jumps = 0;
    this.dips = false;
    this.support.rest();
    this.flex = this.fold = this.foldV = this.lift = this.liftV = this.sway = this.swayV = this.push = this.deep = this.busy = 0;
    this.was = null;
  }
  absorb(dt) {
    if (this.fall || this.lost || !dt || this.kit) return this.calm();
    const { p, v, n, support: legs } = this,
      sp = Math.hypot(v.x, v.z),
      off = this.air > 0,
      bent = this.crouch * LOW.hips,
      weighs = G * n.y;
    let push = 0;
    if (off) {
      // in the air he draws his skis up a little, then reaches for the snow
      const h = p.y - floor(p.x, p.z, p.y);
      legs.hang(dt, this.air < 0.1 ? this.flex : v.y < 0 && h < -v.y * 0.2 ? 0.02 : -0.12);
    } else {
      let want = 0;
      if (sp > 1) {
        const k = clamp(sp * 0.34, 1.2, 8) / sp / 4,
          y = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => floor(p.x + v.x * k * i, p.z + v.z * k * i, p.y + 1));
        want = ((y.reduce((a, b) => a + b) - (y[0] + y[8]) / 2) / 8 - y[4]) * n.y * ss(1, 4, sp);
        if (Math.abs(want) > 1.5) want = 0; // an edge, not a bump
      }
      this.busy += (Math.min(0.2, Math.abs(want)) - this.busy) * Math.min(1, dt * 1.2);
      // on rough snow he goes to the middle of what his legs can do, so that they can stretch as well as bend
      const rough = Math.max(ss(0, 0.07, this.busy), Math.min(1, this.rattle));
      this.deep += (Math.max(0, LOW.travel / 2 - bent) * rough - this.deep) * Math.min(1, dt * 2);
      if (this.dips) {
        if (this.stretch() - legs.flex > HOP.room) [this.dips, this.jumps] = [false, HOP.lasts];
      }
      if (this.landed) legs.land(this.landed);
      // throwing his weight over on a slope he falls over his skis until their edges take hold on the other side, and there he catches himself: that is what makes them light, and then bite
      const w = this.thrown,
        lets = w && w.a < THROW.bite[0] ? THROW.falls * w.much * Math.hypot(n.x, n.z) * G : 0;
      const { hit, over } = legs.step(dt, {
        want,
        top: this.stretch(),
        under: LOW.travel - bent - this.deep + this.soft * DEEP,
        weighs,
        lets,
        jumps: this.jumps > 0,
        dips: this.dips,
        kick: this.kick,
        shift: this.shift,
      });
      if (hit) {
        this.balance.push(Math.max(0, hit - BODY.back) * KNOCK.folds, 0, 'land'); // his legs are bent as far as they go: the rest folds him forward
        this.hit = Math.max(this.hit, hit);
      }
      if (over) this.balance.push(sp * over * KNOCK.trips, 0, 'step'); // a step in the snow stops his skis, and he goes on
      push = (legs.press - 1) * weighs;
    }
    // the game's own: a hop he meant to make upsets him only so much, and a trick that goes wrong is no fall
    if (off) this.dips = false;
    this.jumps = off ? 0 : Math.max(0, this.jumps - dt);
    this.spared = Math.max(0, this.spared - dt);
    if (this.spared && !off) this.balance.ease(this.spares);
    this.flex = clamp(legs.flex, -0.44, this.stretch());
    this.push += (push - this.push) * Math.min(1, dt * 30); // what sends his body up or down, m/s2
    const hard = Math.sign(this.push) * Math.max(0, Math.abs(this.push) - 6) * dt; // he holds himself steady against the small ones
    this.pulled += (this.pull - this.pulled) * (1 - Math.exp(-dt * 2)); // into deeper snow his skis slow down before he does: he tips forward, and is back over them in a moment
    this.foldV += (this.pull - this.pulled) * 5 * dt + hard * 1.6 - (this.fold * 80 + this.foldV * 10) * dt;
    this.fold = clamp(this.fold + this.foldV * dt, -0.14, 0.8);
    this.liftV += -hard * 0.45 + ((off && this.air > 0.12 ? 14 : 0) - this.lift * 95 - this.liftV * 8) * dt;
    this.lift = clamp(this.lift + this.liftV * dt, -0.13, 0.24);
    this.swayV += hard * (vn(p.x / 3.1 + 9, p.z / 3.1) - 0.5) * 1.6 - (this.sway * 70 + this.swayV * 8) * dt;
    this.sway = clamp(this.sway + this.swayV * dt, -0.22, 0.22); // a big one never comes in quite square
  }
  // how much further his legs can stretch, m
  stretch() {
    return LOW.spare + this.crouch * LOW.hips + this.deep;
  }
  // skis on bare rock: they knock from stone to stone, catch, and get kicked off line
  stones(dt, sp, n) {
    const k = this.stony;
    this.judder += (k * Math.min(1, 0.25 + sp / 5) * (sp > 0.15 ? 1 : 0) - this.judder) * Math.min(1, dt * 12);
    if (k < 0.05 || sp < 0.15) return;
    this.gap -= sp * dt;
    if (this.gap > 0) return;
    this.gap = 0.18 + luck() * 0.5 + sp * 0.05;
    const f = k * clamp(0.25 + sp * 0.09 + luck() * 0.35, 0, 1);
    this.fx.push(['stone', f]);
    this.shake = Math.max(this.shake, f * 0.55);
    this.chips = Math.round(f * 3 * luck());
    this.yaw += (luck() - 0.5) * 0.22 * f;
    this.v.multiplyScalar(1 - f * luck() * 0.3);
    const { size, turned } = this.bumped(this.p.x + 7, this.p.z),
      hard = k * KNOCK.stones * sp * size;
    this.balance.push(hard * Math.abs(Math.cos(turned)), hard * KNOCK.across * Math.sin(turned), 'rock'); // stones hold his skis back, so it is always forward
  }
  // Deep snow. Slow, his skis plough along well under it, and he bogs down on gentle ground. Fast, they rise and run near the top with their tips showing. A hard turn or a brake presses them back in.
  // Going straight into it only slows him: what it takes off him along his skis is far less than he can stand against. What it does to skis that go sideways is in holds and shoved.
  // dive: how far his tips have gone under broken crust. They catch if he goes on forcing it, and at 1 he goes over the front. Easing off lets them come up again
  deepen(dt, inp) {
    const { soft, speed: sp } = this,
      on = !this.fall && !this.lost,
      back = inp.back || 0,
      stop = inp.stop || this.held,
      up = ss(3, 17, sp),
      load = Math.min(1, Math.abs(inp.steer) * ss(3, 10, sp) * 0.8 + back * 0.5 * ss(2, 8, sp) + (inp.stop ? 0.6 : 0)),
      k = 1 - Math.exp(-dt * 5);
    if (on && !this.air && soft > 0.02 && !stop && !this.climb) {
      const cat =
        this.through && this.crust > 0.5
          ? (ss(0.5, 0.95, Math.abs(inp.steer)) * ss(6, 13, sp) + ss(0.6, 1, back) * ss(9, 15, sp)) * CRUST.tips
          : 0;
      this.dive += (cat - (this.dive > 0 ? CRUST.rise[0] + Math.min(0.6, back) * CRUST.rise[1] : 0)) * dt;
    } else this.dive -= dt * (stop ? 4 : 1.2);
    this.dive = Math.max(0, this.dive);
    const want =
      this.air || this.fall
        ? 0
        : soft * DEEP * (this.kit ? 0.85 : this.held || this.climb ? 0.6 : 0.74 - 0.54 * up + 0.22 * load + 0.3 * Math.min(1, this.dive));
    this.sink += (want - this.sink) * (this.air ? Math.min(1, dt * 9) : k);
    this.tip +=
      ((this.air || this.fall || this.held ? 0 : soft * (0.02 + 0.11 * up + Math.min(0.4, back) * 0.12) - Math.min(1, this.dive) * 0.2) -
        this.tip) *
      k;
  }
  // Breakable crust: a hard skin over soft snow. It carries him while he runs straight or turns gently. A hard turn, a hard brake or a landing strains it: it creaks, and then he is through, and in the soft snow under it.
  // strain: 0 to 1, how near it is to breaking. through: 0 on top, 1 down under it. Once he has eased off for half a second he rides up onto it again; if he goes on forcing it at speed, his tips catch and he goes over (dive).
  // There is no luck in it: the same turn at the same speed always takes the same time to break it.
  crusty(dt, inp) {
    const { p, speed: sp } = this,
      c = crustAt(p.x, p.z),
      u = softAt(p.x, p.z),
      back = inp.back || 0,
      on = c > 0.5 && !this.fall && !this.lost,
      stop = inp.stop || this.held;
    this.crust = c;
    const turn = ss(0.5, 0.95, Math.abs(inp.steer)) * ss(3.5, 11, sp),
      jam = ss(0.4, 0.9, back) * ss(2.5, 9, sp),
      force = inp.stop ? CRUST.strain.stop * ss(0.5, 3, sp) : stop ? 0 : turn * CRUST.strain.turn + jam * CRUST.strain.brake,
      felt = this.strain;
    if (this.fall || this.lost) this.strain = this.through = 0;
    else if (this.through < 0.5) {
      this.strain = Math.max(
        0,
        this.strain +
          (on ? force * dt + (this.landed > 1 ? this.landed * CRUST.strain.landing : 0) : 0) -
          (force > 0.1 && on ? 0 : dt * CRUST.mend),
      );
      if (!on) this.strain = Math.min(this.strain, 0.4);
      for (const q of [0.35, 0.75])
        if (felt < q && this.strain >= q && on) {
          this.fx.push(['creak', q]);
          this.shake = Math.max(this.shake, 0.06);
        }
      if (this.strain >= 1) {
        const j = ss(2, 15, sp);
        this.through = 1;
        this.eased = 0;
        this.fx.push(['crust', 0.4 + 0.6 * j]);
        this.shake = Math.max(this.shake, 0.12 + 0.3 * j);
        this.plates = Math.round(8 + 20 * j);
        this.puff = Math.max(this.puff || 0, 1 + 2 * j);
        if (!stop) {
          this.jolt = 0.24 * j * sp;
          this.support.flex -= 0.05 + 0.1 * j;
          this.dive = Math.max(this.dive, 0.36 * j);
        }
      }
    } else {
      this.eased = (stop && sp > 0.5) || force > 0.25 || this.air ? 0 : this.eased + dt;
      if (c < 0.2 || (this.eased > CRUST.up && !this.held)) {
        this.through = 0;
        this.strain = 0.3;
      } // up again
      if (!stop && !this.air && sp > 3 && luck() < dt * sp * 0.5) this.plates = 2 + Math.round(luck() * 3);
      this.run2 = (this.run2 || 0) + sp * dt;
      if (this.run2 > 2.4 && sp > 1.5 && !this.air) {
        this.run2 = 0;
        this.fx.push(['plate', ss(1, 12, sp)]);
      }
    }
    this.gone += (this.through - this.gone) * (1 - Math.exp(-dt * (this.through ? 16 : 5)));
    const g = this.gone,
      at = (k, s) => s * (1 - k) + k * g * Math.max(s, 0.6);
    this.soft = at(c, u);
  }
  step(dt, inp) {
    this.moved = NONE; // what his skis do to the snow, for as long as they are on it
    this.clock += dt;
    this.trick.step(dt, inp.hold);
    // slow, pushing or stopping, he comes round to face forwards
    if (
      this.trick.rear &&
      !this.air &&
      !this.trick.on &&
      (this.held || inp.stop || this.slipping || this.climb || this.kit || this.oar.on || this.speed < 2.5)
    )
      this.trick.about(0.7);
    if (!this.air) {
      this.crusty(dt, inp);
      this.slick += (slickAt(this.p.x, this.p.z, this.p.y) - this.slick) * (1 - Math.exp(-dt * 20));
    }
    this.deepen(dt, inp);
    this.kick = this.shift = 0;
    const faced = this.yaw + this.yo;
    this.room = null;
    this.ride(dt, inp);
    this.keeps(dt, wrap(this.yaw + this.yo - faced));
    this.absorb(dt);
    this.turning(dt, inp);
  }
  // whether he stays on his feet
  keeps(dt, turned) {
    const { balance: b } = this;
    if (this.fall || this.lost || this.held || this.climb || this.kit) {
      if (b.out) b.clear();
      this.felt = null;
      return (this.wobble = 0);
    }
    b.turn(turned);
    b.step(dt, { high: this.high(), load: this.air ? 0 : G * this.n.y * this.support.press, grip: this.room ?? [Infinity, this.bite()] });
    this.wobble = Math.min(1.5, b.out);
    if (b.down) this.crash(WHY[b.why] ?? 'You fell', b.why === 'rock' && this.speed > 9);
  }
  // his poles, and how he stands in a turn
  turning(dt, inp) {
    const { turns, p, n, yaw } = this,
      at = turns.at;
    if (at && at !== this.planted) this.fx.push(['pole', turns.steep * 0.6 + this.slick * 2]);
    this.planted = at;
    turns.step(dt, {
      thrown: this.thrown?.much ?? 0,
      since: this.thrown?.t ?? 0,
      steer: inp.steer,
      off: wrap(Math.atan2(n.x, -n.z) - yaw),
      speed: this.speed,
      slope: this.slope,
      exert: this.exert,
      passed: at ? (p.x - at.x) * Math.sin(yaw) - (p.z - at.z) * Math.cos(yaw) : 0,
      free: !(this.air || this.fold > 0.2 || this.held || this.fall || this.lost || this.climb || this.kit || ((this.slipping || inp.back) && !this.thrown) || this.taken || this.oar.on || inp.stop || this.trick.rear || this.trick.on), // prettier-ignore
    });
  }
  ride(dt, inp) {
    const p = this.p,
      v = this.v,
      nn = floorNormal(p.x, p.z, 1.3, p.y);
    this.n.lerp(new V3(nn.x, nn.y, nn.z), Math.min(1, dt * 14)).normalize();
    const n = this.n,
      gnd = floor(p.x, p.z, p.y),
      carve = out.carve,
      over = out.over,
      row = out.row;
    this.rock = rockAt(p.x, p.z);
    this.stony = ss(0.25, 0.6, this.rock);
    if (!this.fall) this.shake *= Math.exp(-dt * 10);
    if (this.held || this.air) this.judder *= Math.exp(-dt * 10);
    const fallLine = new V3(n.x, 0, n.z),
      steep = Math.hypot(n.x, n.z);
    this.slope = Math.acos(clamp(n.y, -1, 1)) * 57.3;
    if (steep > 1e-3) fallLine.divideScalar(steep);
    const down = Math.atan2(fallLine.x, -fallLine.z); // yaw of the fall line; yaw 0 = north (-z), clockwise
    if (this.lost) return;
    if (this.fall > 0) return this.tumble(dt, gnd);
    // out over the drop on overhanging snow: it may hold, or crack and go
    this.over = over && p.y < gnd + 0.4 ? over : 0;
    if (T.corn) {
      if (!this.over) T.corn.ease(dt);
      else {
        const k = T.corn.load(dt, row, over, this.landed || 0);
        if (k === 'cracked') {
          this.fx.push(['crack', 1]);
          this.shake = 0.3;
          this.said = 'The snow is cracking. Get back from the edge';
        }
        if (k === 'broke') {
          this.fx.push(['cornice', 1]);
          this.said = 'The cornice gave way';
          this.shake = 1;
          v.y -= 1;
          return this.crash('The cornice gave way', true);
        }
      }
    }
    this.landed = 0;
    if (this.held && this.yo) {
      this.yaw = wrap(this.yaw + this.yo);
      this.yo = 0;
    } // standing, he faces the way his skis point
    const upAng = Math.abs(wrap(this.yaw - down));
    this.nag = Math.max(0, this.nag - dt); // upAng: 0 = skis point down the hill, pi = straight up it
    // crevasse
    if (carve > 0.45 && !this.taken && p.y < gnd + 1.2 && this.speed < 60) {
      this.lost = 'You went into a crevasse';
      return;
    }
    const into = this.taken ? '' : wet(p.x, p.y, p.z);
    if (into === 'lake') {
      this.lost = 'You went into the lake';
      this.fx.push(['splash', 1]);
      return;
    }
    if (into === 'trickle') {
      if (!this.wetT) this.fx.push(['splash', 0.15]);
      this.wetT = 1.5;
    } else this.wetT = Math.max(0, (this.wetT || 0) - dt);
    if (into === 'stream') {
      // up to his knees in a stream: it takes hold of his skis
      if (!this.nag) {
        this.said = 'Into the stream. Out on the other side';
        this.nag = 6;
        this.fx.push(['splash', 0.6]);
      }
      if (this.speed > 2) v.multiplyScalar(Math.exp(-dt * 1.6));
    }
    if (this.rocks && !this.held && !this.taken)
      for (const b of this.rocks.near(p, 1)) {
        if (b.wall && this.foot) continue; // he climbs over it
        const dx = p.x - b.x,
          dz = p.z - b.z,
          l = Math.hypot(dx, dz) || 1,
          R = b.r + 0.3;
        if (Math.hypot(dx, b.y - p.y - 0.4, dz) > R) continue;
        const into = -(v.x * dx + v.z * dz) / l;
        if (into > 7 || (into > 3.5 && this.canGetUp())) return this.crash(b.name ?? 'You hit a rock', into > 10);
        if (b.wall && !this.nag) {
          this.said = 'A wall. Stop, skis off, and climb over';
          this.nag = 6;
        }
        p.x = b.x + (dx / l) * R;
        p.z = b.z + (dz / l) * R;
        if (into > 0) {
          v.x += (dx / l) * into;
          v.z += (dz / l) * into;
        }
      } // a slow bump only pushes him round it
    if (this.foot || this.kit) return walk(this, dt, inp, down);
    const so = this.air ? 0 : this.soft,
      sp = this.speed;
    if (!this.held) this.comes = this.steps = false;
    this.late = so > 0.02 ? this.late + (inp.steer - this.late) * (1 - Math.exp(-dt * (22 - 17 * so))) : inp.steer;
    const steer = this.held ? inp.steer : this.late,
      back = inp.stop ? 0 : inp.back || 0;
    if (this.held) {
      // how to wait depends on the hill: stand on the flat, sit into the slope when it is steep, brace on an edge when it is too steep to sit
      const busy = inp.go || Math.abs(steer) > 0.3;
      this.heldT = busy ? 0 : this.heldT + dt;
      const rest = !this.fresh && !busy && this.heldT > 5;
      if (rest) this.heads = null; // rested, he is simply standing across the hill
      this.sit = clamp(this.sit + (rest && this.slope > 13 && this.slope < 50 ? dt / 1.1 : -dt / 0.5), 0, 1);
      this.brace = clamp(this.brace + (rest && this.slope >= 50 ? dt / 0.7 : -dt / 0.4), 0, 1);
      this.climb = '';
      if (Math.abs(steer) > 0.3) {
        if (this.holds(down)) this.swing = false;
        this.aim = null;
        this.fresh = false;
        if (!inp.go) this.heads = steer * wrap(this.yaw - down) > 0 && upAng > 1.5 ? (this.heads ?? this.yaw) : null; // turned up the hill, up takes him that way. Turned down it, he goes down
      }
      if (inp.stop && !this.comes && this.slope > 8 && Math.abs(this.across(down)) > 0.25) this.swing = this.comes = true; // Stop puts his skis across the hill also when he stands already
      if (this.swing) {
        const t = this.across(down),
          most = this.comes || upAng <= 1.75 ? 3.2 : 1.6;
        this.yaw = wrap(this.yaw + clamp(t * 9, -most, most) * dt);
        if (Math.abs(t) < 0.04) this.swing = this.comes = false;
      } // he has just stopped: finish bringing the skis across
      if (inp.go && this.sit < 0.3) {
        this.held = false;
        this.fresh = false;
        if (this.heads !== null) {
          this.yo = wrap(this.yaw - this.heads);
          this.yaw = this.heads;
        }
      } else if (!this.swing && !inp.stop && this.sit < 0.3 && !this.brace && !this.holds(down)) {
        this.held = false;
        this.fresh = false;
        this.aim = this.heads = null;
      }
      if (rest && this.slope > 13) this.yaw = wrap(this.yaw + clamp(this.across(down) * 3, -1.6, 1.6) * dt); // skis across the hill
      if (this.held && this.holds(down)) this.yaw += steer * TURN.step * dt; // once they run he can not step them round
      const q = Math.floor((this.phase * 2) / Math.PI);
      this.steps = Math.abs(steer) > 0.3;
      if (this.steps) this.phase += dt * 4;
      if (Math.floor((this.phase * 2) / Math.PI) !== q && this.steps) this.fx.push(['step', 0.2]);
      v.set(0, 0, 0);
      p.y = gnd;
      if (this.jumps && this.support.flex - this.stretch() > LEGS.hangs) {
        // he has pushed himself off, straight up
        this.again = this.hopped = true;
        this.held = false;
        this.jumps = 0;
        v.y = Math.max(0, this.support.v);
        this.air = dt;
      }
      this.speed = 0;
      this.rattle = this.wobble = 0;
      this.slip *= 0.9;
      this.exert *= Math.exp(-dt * (0.12 + this.sit * 0.1));
      this.poseVars(dt, 0, 0, inp);
      this.keepSafe(dt);
      return;
    }
    if (
      inp.go &&
      !inp.stop &&
      !back &&
      !this.air &&
      this.slope > 4 &&
      sp < 2.2 &&
      upAng > (this.climb || this.heads !== null || steer * wrap(this.yaw - down) > 0.3 ? 1.5 : 1.75)
    )
      // to go up, he faces up or turns that way
      return this.climbStep(dt, steer, down, inp);
    if (this.climb) {
      this.climb = '';
      if (!inp.go) {
        this.heads = this.yaw;
        this.held = this.swing = true;
        v.set(0, 0, 0);
        this.speed = 0;
        return;
      }
    }
    // Twisted, his skis skid through the turn: he still goes where he steers (yaw), with the skis turned off that line (yo) and scraping.
    // The slower that has made him, the more of a side-slip it is: slip, 0 to 1. Stop is separate: it takes the skis over and brings him to a halt.
    if (sp > 1 || upAng < 1.5) this.heads = null;
    const snow = (this.pack = packed(this, iceAt(p.x, p.z), HEAVY)),
      ask = asks(this, inp, steer),
      { tip } = ask;
    this.throwing(inp, down, dt);
    const toss = this.thrown,
      light = toss ? Math.min(1, Math.abs(toss.w) / 1.5) : 0,
      // Down in deep snow his skis have snow on both sides and will not be twisted: they go round on their edges, whatever he does, until he is a long way back and pushes it all in front of him. Only while he throws his weight over are they light enough to swing
      stuck = snow.deep * (1 - light),
      twist = lerp(ask.twist, ask.twist ** 4 * 0.65, stuck),
      slip = (this.slips = ask.slip),
      carves = ask.edges ? 1 : stuck * (1 - twist), // how far his skis go round on their edges alone, in the groove they cut. Twisted as well, they cut none
      turn = this.air > 0 ? 0.35 : 1;
    this.slipping = slip > 0.5;
    let turned = 0;
    const faced = this.yaw;
    if (inp.stop) {
      this.yaw += this.yo;
      this.yo = 0;
      if (this.slope > 3) this.yaw += clamp(this.across(down) * 5, -3.2, 3.2) * dt * turn; // swing the skis across the hill
    } else {
      const a = wrap(down - this.yaw),
        side = Math.abs(tip) > 0.25 ? Math.sign(tip) : toss ? toss.way : Math.abs(this.yo) > 0.1 ? Math.sign(this.yo) : -Math.sign(a) || 1,
        over = this.yo * (1 - Math.exp(-dt * 12 * slip)); // side-slipping he goes no way of his own, so the skis he sees are the way he faces
      this.yo +=
        (side * twist * 1.15 * (1 - slip) - this.yo) * (1 - Math.exp((-dt * (back ? 6 : 5)) / clamp(this.support.press, 0.4, 2.5))) - over; // the lighter they are, the quicker they twist
      this.yaw += over;
      const quick = (sp > 12 ? 1.15 : 1.75) * (1 - 0.45 * this.stony) * (1 - so * (0.42 - 0.22 * ss(4, 15, sp))) * turn,
        skate = inp.go ? TURN.skate * (1 - ss(6, 12, this.slope)) : 0,
        rate = this.turnRate(tip, down, lerp(quick, Math.min(quick, this.carveRate(tip, skate)), this.air ? 0 : carves), twist, inp.go),
        // across the hill, on the side he is on, with the tips a little down as his weight goes forward along them, and the tails as it goes back
        lies = wrap(down + (Math.PI / 2) * (wrap(this.yaw - down) < 0 ? -1 : 1) - SLIP.dips * tip - this.yaw),
        holds = slip * Math.abs(Math.sin(this.yaw - down)); // his edges hold him there as far as his skis lie across it. Swung to point down it, they turn as they always do
      turned = rate * (1 - holds) + (toss ? toss.mean * turn : 0);
      this.yaw += (turned + clamp(lies * 5, -3.2, 3.2) * holds * (1 - light) * turn) * dt;
    }
    this.rate = turned;
    if (this.aim !== null) {
      const t = wrap(this.aim - this.yaw);
      if (!inp.go || inp.stop || back || Math.abs(steer) > 0.15 || Math.abs(t) < 0.05 || sp > 6) this.aim = null;
      else this.yaw += clamp(t * 6, -PLAY.start.aim, PLAY.start.aim) * dt;
    } // setting off from where he was put: turn to the way he should go
    else if (inp.go && !inp.stop && !back && sp < 2.5 && this.slope > 13 && Math.abs(steer) < 0.15) {
      const t = wrap(down - this.yaw);
      if (Math.abs(t) > 0.95 && upAng < 1.75) this.yaw += Math.sign(t) * PLAY.start.drop * dt;
    } // setting off: let the tips drop until the skis run
    this.yaw = wrap(this.yaw);
    this.sit = Math.max(0, this.sit - dt * 2.5);
    this.brace = 0;
    this.heldT = 0;
    const f = new V3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    const s = new V3().crossVectors(f, n).normalize(); // skier's right
    if (this.air > 0 || p.y > gnd + 0.35) {
      // airborne
      const ride = this.taken;
      if (Math.hypot(v.x, v.z) > 3)
        this.yaw +=
          clamp(wrap(Math.atan2(v.x - n.x * v.dot(n), n.z * v.dot(n) - v.z) - this.yaw), -1, 1) * (1 - Math.exp(-dt * (ride ? 8 : 3))); // he brings his skis round to the way he will slide when he lands on the slope below, and sooner when something has dropped him
      if (inp.flick && !ride?.move) {
        this.trick.flick(inp.flick.x, inp.flick.y, this.airLeft());
        inp.flick = null;
      }
      if (ride?.move) ride.move(dt, this);
      else {
        v.y -= G * dt;
        const l = v.length();
        v.multiplyScalar(1 - Math.min(0.5, this.drag() * thin(p.y) * l * dt));
      }
      p.addScaledVector(v, dt);
      this.air += dt;
      const h = floor(p.x, p.z, p.y);
      if (p.y <= h) {
        const hit = Math.max(0, -v.dot(n));
        /* a hop can meet rising snow while still going up */ if (out.carve > 0.45) {
          this.lost = 'You went into a crevasse';
          return;
        }
        p.y = h;
        this.air = 0;
        const tried = this.trick.land();
        this.landed = hit;
        this.hit = hit;
        this.taken = null;
        if (ride) this.hit = Math.min(hit, 5);
        this.run = -3.5;
        this.spared = 0;
        if (tried || ride) {
          this.spared = 0.5;
          this.spares = PLAY.trick;
        }
        this.hopped = false;
        v.addScaledVector(n, hit);
        this.puff = hit;
        if (this.again) {
          this.again = false;
          this.held = true;
          v.set(0, 0, 0);
        }
      }
      this.speed = v.length();
      this.poseVars(dt, 0, steer, inp);
      return;
    }
    this.rough(dt, sp, n);
    this.stones(dt, sp, n);
    const lifts = -v.dot(n); // the snow turns up under him, or away
    this.kick = this.support.fresh ? 0 : lifts;
    v.addScaledVector(n, lifts);
    v.x += G * n.y * n.x * dt;
    v.y += G * (n.y * n.y - 1) * dt;
    v.z += G * n.y * n.z * dt;
    let vf = v.dot(f),
      vs = v.dot(s),
      caught = 0; // what held his skis back that he could not know of, m/s2
    const sl = this.slick,
      { press } = this.support,
      weighs = G * n.y * press, // how hard he presses on the snow just now, m/s2. All that the snow does to his skis goes with it
      stopping = inp.stop || this.slipping,
      mu = snow.glide + (this.sink / DEEP) * 0.22 + this.dive * snow.deep * 0.16;
    const drag = (this.drag() * thin(p.y) + so * 0.0034) * vf * Math.abs(vf);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), mu * weighs * dt) + drag * dt;
    this.pull = Math.sign(vf) * mu * weighs + drag; // what the snow and the air take off him along his skis, m/s2
    this.groove = lerp(1, GROOVE.holds, carves * (1 - ss(...GROOVE.slides, Math.abs(vs) / Math.max(2, sp))));
    // His edges, and what is in front of them. All they can do is hold him back: nothing in here ever pushes him along
    const lie = inp.stop ? 1 : Math.sin(this.yaw - down),
      scraped = inp.stop ? 1 : slip * Math.abs(lie), // his skis scrape as far as they lie across the hill. Pointing down it, they run
      edge = 1.02 * this.bite() * Math.max(this.groove, 1 + (toss ? THROW.hold * toss.much : 0)),
      halfway = Math.max(0, Math.abs(vs) - (this.shoved(vs) * press * dt) / 2), // the snow slows them all the while, so what counts is how fast they go in the middle of this step
      shove = press * (stopping ? Math.min(BODY.takes, this.shoved(halfway)) : this.shoved(halfway)), // holding his skis flat enough to slide, he takes no more than he can stand
      grip = Math.max(edge, shove) * dt,
      rub = this.scrape(Math.hypot(vf, vs), snow.deep) * dt;
    const slid = vs,
      came = vf;
    let [ef, es] = [vf, vs]; // on his edges
    es += clamp(-vs, -grip, grip);
    const { felt } = this,
      holds = this.bite() * Math.max(this.groove, 1), // what he leans on, and what he thinks he does
      asked = Math.min(Math.abs(vs) / dt, Math.abs(turned) * sp + G * Math.abs(s.y)), // how hard he has his skis on edge: for the turn he is making, and to hold himself on the hill
      ready = felt ? Math.min(asked, felt.holds * press) - Math.min(asked, holds) : 0, // he sees the bumps come, and not the ice
      along = felt ? (mu - felt.mu) * weighs * Math.sign(vf) : 0,
      used = Math.min(1, Math.abs(es - vs) / Math.max(grip, 1e-6));
    if (felt) {
      const k = 1 - Math.exp(-dt / BALANCE.reacts);
      if (press > 0.05) felt.holds += (holds / press - felt.holds) * k;
      felt.mu += (mu - felt.mu) * k;
    } else this.felt = { holds: holds / Math.max(0.05, press), mu };
    this.room = [Infinity, holds * Math.sqrt(1 - Math.min(0.94, used) ** 2)]; // what his edges have left, to push himself back with
    // his edges push him straight across his skis all the while they turn, and not across where they point in the end: that would take speed off him that no snow took, and more on a slow phone
    ef += ((es - vs) * wrap(this.yaw - faced) * n.y) / (1 - (n.x * Math.sin(this.yaw) - n.z * Math.cos(this.yaw)) ** 2) / 2;
    const l = Math.hypot(ef, es),
      c = twist && l ? Math.max(0, 1 - (rub * Math.abs(Math.sin(this.yo))) / l) : 1; // the further his skis are twisted across his way, the more they scrape
    ef *= c;
    es *= c;
    // scraping down sideways, he lets the hill take him so fast and no faster. Along his skis it takes him by itself as he drops their tips or their tails: a falling leaf
    const beyond = (v, want) => (v * want > 0 ? Math.sign(v) * Math.max(0, Math.abs(v) - Math.abs(want)) : v), // what is more than he wants of it
      df = beyond(vf, ask.stop ? 0 : tip * SLIP.along * lie), // right is always his right as he looks down the hill
      ds = beyond(vs, ask.stop ? 0 : -ask.sink * lie),
      far = Math.hypot(df, ds),
      k = far && Math.min(0.5, rub / far);
    vf = ef + (vf - df * k - ef) * scraped;
    vs = es + (vs - ds * k - es) * scraped;
    if (toss) {
      if (wrap(this.yaw - down) * toss.way > 0.3 && vf > toss.v) vf = Math.max(toss.v, vf - THROW.slow * toss.much * (1 - sl) * dt);
    }
    if (this.jolt) {
      const most = Math.min(this.jolt, BODY.takes * dt); // broken through, the snow under the crust stops his skis as hard as his legs can bear, for as long as it lasts
      this.jolt -= most;
      vf -= clamp(vf, -most, most);
      caught += (most * KNOCK.braced) / dt; // it creaked before it went, so he has leaned back for some of it
    }
    // all of that goes through his legs, and so does what he presses on the snow with. More than they can bear he does not press; only the snow itself can shove harder
    const bears =
      (Math.max(Math.min(BODY.legs, Math.sqrt(Math.max(0, LEGS.most ** 2 - weighs ** 2))), shove) * dt) /
      (Math.hypot(vf - came, vs - slid) || 1);
    if (bears < 1) {
      vf = came + (vf - came) * bears;
      vs = slid + (vs - slid) * bears;
    }
    if (inp.go && !stopping && vf < 0) vf = Math.min(0, vf + PLAY.uphill.digs * snow.hold * dt); // sliding back: dig in, then climb
    const push = this.slope < 28 ? 1 : ss(1.2, 1.5, upAng), // on steep ground the hill does it, unless he points across
      going = inp.go && !stopping && !back,
      beat = this.drive(dt, going && push > 0, vf, f.y);
    if (going && push && vf < 4.8)
      vf +=
        push *
        ((this.stony > 0.05 && vf < 1.3 ? mu * G * n.y : 0) + // enough to hold him against the rock and the hill, and on top of that each push
          (f.y > 0.02 ? f.y * G : 0) * (1 - sl * 0.5) * (1 - ss(0.12, 0.3, f.y)) + // up a steep hill his poles are not enough: it slows him until he climbs
          (f.y > 0.02 ? Math.max(1.0, 3.1 - f.y * 3) : 2.3) * (1 - sl * 0.5) * (1 - ss(2.6, 4.8, vf)) * beat) *
        dt;
    v.copy(f).multiplyScalar(vf).addScaledVector(s, vs);
    {
      const [c, q] = [Math.cos(this.yo), Math.sin(this.yo)]; // his skis are turned off the way he faces by that much
      this.moved = moved({
        along: vf * c + vs * q,
        across: vs * c - vf * q,
        press: Math.hypot(n.y * press, Math.hypot(vf - came, vs - slid) / dt / G),
        sink: this.sink,
        slick: sl,
      });
    }
    this.slip = vs - Math.sin(this.yo) * vf * 0.22;
    this.edge = lerp(Math.abs(slid) + back * Math.min(6, Math.abs(vf)) * 0.2, Math.abs(ds) + Math.abs(vs), scraped);
    const oy = p.y;
    p.addScaledVector(v, dt);
    let g2 = floor(p.x, p.z, p.y);
    const c2 = out.carve;
    if (out.roof < p.y + 1.6 && p.y > oy) {
      p.addScaledVector(v, -dt);
      v.multiplyScalar(0.3);
      g2 = floor(p.x, p.z, p.y);
    } // up against the underside of the overhang
    // the snow falls away from under him. His legs stretch after it, and when they can no more he is in the air
    const gap = (p.y - g2) * n.y + this.support.flex - this.stretch();
    if (gap > LEGS.hangs) {
      this.hopped = this.leaps;
      this.jumps = 0;
      v.addScaledVector(n, Math.max(0, this.support.v));
      p.y = g2 + gap / n.y;
      this.air = dt;
      this.kick = 0;
    } else {
      this.shift = (g2 - p.y) * n.y;
      p.y = g2;
    }
    if (c2 > 0.45 && p.y < g2 + 1) {
      this.lost = 'You went into a crevasse';
      return;
    }
    this.speed = v.length();
    if (sl > 0.1) this.shake = Math.max(this.shake, sl * 0.07 * ss(3, 16, sp)); // ice chatters under the skis
    this.thrownBy(
      dt,
      stopping ? 0 : (slid + vs) / 2,
      along + caught,
      stopping ? 0 : Math.sign(vs) * ready,
      KNOCK.tips * this.dive ** 4 * sp ** 2,
    );
    if ((stopping || back > 0.2) && this.speed < 0.35 && (inp.stop || this.slope < 14)) {
      this.held = this.swing = true;
      this.comes = !!inp.stop;
    }
    this.up = (inp.go && upAng > 1.75) || (this.up && upAng > 1.5 && sp < 6);
    if (PLAY.uphill.sets && this.up && !inp.go && vf < 0.1) {
      this.heads = this.yaw;
      this.held = this.swing = true;
      this.up = false;
    } // he was pushing uphill and let go: he sets his skis, and does not slide back
    if (!inp.go && this.speed < 0.12 && this.holds(down)) this.held = true; // run out, where the skis hold. If he is still turning, he steps on round
    this.exert = clamp(this.exert + dt * (0.012 + so * 0.012 + this.edge * 0.01 + (inp.go && vf < 4 ? 0.05 : 0) - 0.01), 0, 1);
    this.keepSafe(dt);
    this.poseVars(dt, vf, steer, inp);
  }
  // On flat ground he has to push. Slowly, or a little uphill, he skates: skis in a V, off one and on to the other, with a push of both poles to every two steps. Once he glides he double-poles: both poles go in, he folds over them, and stands up again as he runs on.
  // Gives back how hard he pushes just now, 1 on average, so that he goes in surges and not like a car
  drive(dt, on, vf, rise) {
    const o = this.oar,
      flat = on && rise > -0.15 && vf < (o.on ? 5 : 4.5);
    if (flat && !o.on && o.a < 0.1) {
      o.u = o.leg = 0;
      o.pole = false;
    }
    o.on = flat;
    o.a += ((flat ? 1 : 0) - o.a) * (1 - Math.exp(-dt * (flat ? 7 : 5)));
    if (!flat) return 1;
    o.pole = this.slope > 10 || (rise < (o.pole ? 0.05 : 0.03) && vf > (o.pole ? 1.7 : 2.4));
    o.k += ((o.pole ? 1 : 0) - o.k) * (1 - Math.exp(-dt * 5));
    const pushT = REACH / Math.max(vf, 1.5),
      step = 0.58 + Math.max(0, rise) * 0.8, // seconds on each ski
      was = o.leg;
    o.leg = (o.leg + dt / step) % 2;
    if (o.u < 1) o.u += dt / pushT;
    else if (o.u < 2) o.u = Math.min(2, o.u + dt / 0.66);
    if (o.u === 2 && (o.pole || o.leg < was)) {
      o.u = 0;
      this.fx.push(['step', -0.8]);
    }
    const hump = x => 1.5 * (1 - (2 * x - 1) ** 2),
      poles = o.u < 1 ? (hump(o.u) * (pushT + 0.66)) / pushT : 0,
      legs = 0.3 + 0.7 * hump(o.leg % 1);
    return legs + (poles - legs) * o.k;
  }
  // going up: walk on gentle ground, side-step when it is steeper, and not at all when it is too steep
  climbStep(dt, steer, down, inp) {
    const { p, v, n } = this;
    this.stepRound(steer * TURN.step * 1.4 * dt, down);
    const f = new V3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    const no = why => {
      v.set(0, 0, 0);
      this.speed = 0;
      this.heads = this.yaw;
      this.held = this.swing = true;
      this.climb = '';
      if (!this.nag) {
        this.said = why;
        this.nag = 5;
      }
      this.poseVars(dt, 0, 0, inp);
    };
    if (this.slope > (this.climb ? 42 : 40)) return no('Too steep to climb. Traverse to easier ground');
    const grade = Math.asin(clamp(f.y, -1, 1)) * 57.3;
    this.climb = grade > (this.climb === 'side' ? 9 : 11) ? 'side' : 'walk';
    const side = this.climb === 'side';
    const thin = 1 - AIR.slows * clamp((p.y - AIR.from) / (AIR.to - AIR.from), 0, 1),
      rate = (side ? 1.75 - this.slope * 0.014 : 2.5 - grade * 0.07) * thin * (1 - this.exert * 0.25) * (1 - this.soft * 0.38),
      sp = rate * (1 + 0.45 * Math.sin(this.phase * 2)); // slower with height and effort
    const x = p.x + f.x * sp * dt,
      z = p.z + f.z * sp * dt,
      ax = p.x + f.x * 1.3,
      az = p.z + f.z * 1.3;
    floor(ax, az, p.y + 0.7);
    if (out.roof < p.y + 2) return no('Overhanging snow. Find a way round');
    if (out.carve > 0.3) return no('Crevasse. Find a way round');
    if (rockAt(ax, az) > 0.6 && this.slope > 25) return no('Rock. Find a way round');
    this.stones(dt, sp, n);
    p.set(x, floor(x, z, p.y), z);
    v.copy(f).multiplyScalar(sp);
    this.speed = sp;
    this.slip = 0;
    this.edge = side ? 0.5 : 0.2;
    this.exert = clamp(this.exert + dt * (side ? 0.045 : 0.03), 0, 1);
    const a = wrap(down + Math.PI / 2 - this.yaw),
      b = wrap(down - Math.PI / 2 - this.yaw),
      t = side ? (Math.abs(this.yo) > 0.2 ? (this.yo > 0 ? Math.max(a, b) : Math.min(a, b)) : Math.abs(a) < Math.abs(b) ? a : b) : 0;
    this.yo += (t - this.yo) * Math.min(1, dt * 4); // skis turn across the hill while he still heads up it
    this.keepSafe(dt);
    this.poseVars(dt, 0, 0, inp);
    const foot = q => Math.floor((q * 2) / Math.PI + 0.5),
      q0 = this.phase;
    this.phase += dt * (side ? 2.2 : 3);
    if (foot(this.phase) !== foot(q0)) this.fx.push(['step', side ? 1 : 0.6]);
  }
  keepSafe(dt) {
    this.safeT += dt;
    if (this.safeT > 3) {
      this.safeT = 0;
      const l = this.safe[this.safe.length - 1];
      if (
        this.speed < 14 &&
        this.slope < 46 &&
        (this.rock < 0.4 || this.foot) &&
        !this.air &&
        !this.slide &&
        (!this.climb || this.foot) &&
        !this.over &&
        (!l || Math.hypot(l.x - this.p.x, l.z - this.p.z) > 15)
      ) {
        this.safe.push({ x: this.p.x, z: this.p.z, yaw: this.yaw, foot: this.foot, mark: this.mark });
        if (this.safe.length > 40) this.safe.splice(1, 1);
      }
    }
  }
  recover() {
    const k = Math.max(0, this.safe.length - (this.foot ? 1 : 4)),
      s = this.safe[k];
    const keep = this.safe.slice(0, k + 1);
    this.place(s.x, s.z, s.yaw, s.foot);
    this.safe = keep;
    if (this.slope > 13 && !this.foot) {
      this.fresh = false;
      this.heldT = 9;
      if (this.slope < 50) this.sit = 1;
      else this.brace = 1;
    }
    return s.mark;
  } // on a steep slope he starts sitting down
  // two kinds of fall. On gentler ground at a modest speed he goes down on his hip and gets up again; anything worse takes his skis off and he does not
  // skis off or on. Says whether he could
  swap() {
    return swap(this);
  }
  // he jumps, standing or skiing. Says whether he could
  hop() {
    if (
      !MOUNTAIN.freestyle ||
      this.air ||
      this.leaps ||
      this.fall ||
      this.lost ||
      this.climb ||
      this.kit ||
      this.sit > 0.3 ||
      this.brace > 0.3 ||
      this.trick.easing > 0.25
    )
      return false;
    this.dips = true; // how high it takes him is up to his legs and the snow: just before an edge, with his legs bent, a lot, and past it, stretched already, not much
    this.liftV += 2.5;
    this.fx.push(['step', 0.6]);
    return true;
  }
  // he is about to be off the snow, by himself
  get leaps() {
    return this.jumps > 0 || this.dips;
  }
  // seconds until he comes down, going on as he is
  airLeft() {
    const p = this.p.clone(),
      v = this.v.clone(),
      dt = 0.04;
    for (let t = dt; t < LONGEST; t += dt) {
      v.y -= G * dt;
      p.addScaledVector(v, dt);
      if (p.y <= floor(p.x, p.z, p.y)) return t;
    }
    return LONGEST;
  }
  canGetUp() {
    return this.slope < PLAY.small.slope && this.speed < PLAY.small.speed + this.soft * PLAY.small.soft;
  }
  crash(why, hard) {
    this.taken = this.thrown = null;
    if (this.trick.turn) this.yaw = wrap(this.yaw + this.trick.angles[1]); // he falls the way he was facing
    this.trick.lose();
    this.turns.reset();
    this.balance.clear();
    this.hopped = this.again = false;
    this.jumps = 0;
    this.sink = this.tip = 0;
    this.dive = this.strain = this.through = this.gone = 0;
    this.fall = 1;
    this.fallT = this.downT = 0;
    this.why = why || 'You fell';
    this.brace = 0;
    this.climb = '';
    this.held = false;
    this.air = 0;
    this.slip = 0;
    this.rattle = this.wobble = 0;
    this.puff = 9;
    if (!hard && this.canGetUp()) {
      const down = Math.atan2(this.n.x, -this.n.z),
        a = wrap(down + Math.PI / 2 - this.yaw),
        b = wrap(down - Math.PI / 2 - this.yaw);
      this.small = Math.abs(a) < Math.abs(b) ? 1 : -1;
      this.hs = this.small;
      this.thump = false;
      return;
    } // skis swing across the hill, hip on the uphill side
    this.small = 0;
    this.sit = this.lie = 0;
    this.rag = new Ragdoll(this, this.rocks, this.drag() * thin(this.p.y));
    this.slowed = false;
  }
  slideDown(dt) {
    const { p, v, n } = this;
    this.fallT += dt;
    this.shake *= Math.exp(-dt * 7);
    if (!this.downT) {
      this.sit = Math.min(1, this.sit + dt / 0.32);
      this.lie = Math.min(1, this.lie + dt / 0.4);
    }
    if (!this.thump && this.sit > 0.8) {
      this.thump = true;
      this.fx.push(['thud', 0.5]);
      this.shake = 0.35;
      this.puff = 7;
    }
    v.y -= G * dt;
    p.addScaledVector(v, dt);
    const y = floor(p.x, p.z, p.y);
    if (out.carve > 0.45 && p.y < y + 1.2) {
      this.lost = 'You went into a crevasse';
      return;
    }
    const touch = p.y < y + 0.12;
    if (touch) {
      p.y = y;
      v.addScaledVector(n, -v.dot(n));
      const s = v.length(),
        f = Math.min(s, (0.45 + 0.52 * this.lie) * G * n.y * dt);
      v.multiplyScalar(1 - f / (s + 1e-6));
    }
    this.speed = v.length();
    this.edge = touch ? Math.min(2.5, this.speed * 0.4) : 0;
    if (touch) this.moved = ploughed(this.speed, this.soft, this.slick);
    this.exert = Math.min(1, this.exert + dt * 0.15);
    const t = wrap(Math.atan2(n.x, -n.z) + (this.small * Math.PI) / 2 - this.yaw);
    this.yaw = wrap(this.yaw + clamp(t * 4, -3, 3) * dt * Math.min(1, this.speed));
    if (this.speed > 15) return this.crash(this.why, true); // it has got away from him
    for (const b of this.rocks ? this.rocks.near(p, 1) : []) {
      const dx = p.x - b.x,
        dz = p.z - b.z,
        l = Math.hypot(dx, dz) || 1,
        R = b.r + 0.5;
      if (Math.hypot(dx, b.y - p.y - 0.3, dz) > R) continue;
      const into = -(v.x * dx + v.z * dz) / l;
      if (into > 9) return this.crash(b.name ?? 'You hit a rock', true);
      p.x = b.x + (dx / l) * R;
      p.z = b.z + (dz / l) * R;
      if (into > 0) {
        v.x += (dx / l) * into;
        v.z += (dz / l) * into;
        if (into > 2) {
          this.fx.push(['rock', into / 14]);
          this.shake = 0.4;
        }
      }
    }
    if (this.downT || (this.speed < 0.4 && this.lie === 1)) {
      this.downT += dt;
      v.set(0, 0, 0);
      this.speed = this.edge = 0;
      const u = clamp((this.downT - 0.7) / 1.5, 0, 1);
      this.lie = 1 - clamp(u * 1.9, 0, 1);
      this.sit = 1 - clamp(u * 1.6 - 0.6, 0, 1); // a moment to breathe, sit up, push up
      if (u === 1) {
        this.endFall();
        this.held = this.swing = true;
        this.fresh = false;
        this.heldT = 0;
        this.said = this.why + '. Back on your feet';
      }
    }
  }
  tumble(dt) {
    if (!this.rag) return this.slideDown(dt);
    const r = this.rag,
      y = floor(this.p.x, this.p.z, this.p.y);
    this.fallT += dt;
    this.ragStep(dt);
    if (out.carve > 0.45 && this.p.y < y - 0.3) {
      this.lost = 'You went into a crevasse';
      return;
    }
    if (r.still > 0.3) this.downT += dt;
    const say = () => {
      this.lost = this.why;
    };
    if (this.downT > 1.5) return say();
    if (this.fallT > (r.hurt.size ? 7.5 : 9) || this.speed > 46) say();
  }
  ragStep(dt) {
    // also runs after he is lost, so the body does not freeze while the picture fades
    const r = this.rag;
    if (this.lost) {
      const o = floorNormal(this.p.x, this.p.z, 1.3, this.p.y);
      this.n.lerp(new V3(o.x, o.y, o.z), Math.min(1, dt * 14)).normalize();
    }
    r.step(dt);
    this.exert = 1;
    this.edge = r.touch ? 1.5 : 0;
    if (r.touch) this.moved = ploughed(this.speed, this.soft, this.slick);
    this.shake *= Math.exp(-dt * 7);
    if (r.touch) this.yaw = Math.atan2(this.v.x, -this.v.z);
    for (const [k, f] of r.fx) {
      this.fx.push([k, f]);
      if (k === 'thud' || k === 'rock') {
        this.puff = Math.max(this.puff || 0, f * 9);
        this.shake = Math.max(this.shake, f);
        if (k === 'rock') this.chips = Math.round(6 + f * 22);
      }
      if (k === 'snap' && !this.slowed) {
        this.slowed = true;
        this.slow = 0.8;
      }
    }
    r.fx.length = 0;
  }
  endFall() {
    if (this.rag) this.rag.end();
    this.rag = null;
    this.fall = 0;
    this.small = this.sit = this.lie = 0;
    this.shake = this.slow = this.downT = 0;
    if (this.fx) this.fx.length = 0;
  }
  poseVars(dt, vf, steer, inp) {
    const k = 1 - Math.exp(-dt * 7),
      sp = this.speed;
    // he leans into a turn as far as his speed and the curve ask, no more than the snow can hold. Light on his feet, less
    const pull = this.held || this.climb || this.air || this.fall ? 0 : clamp(this.rate * sp, -this.bite(), this.bite());
    this.lean += (Math.atan(pull / G) * (1 - 0.6 * this.turns.steep) - this.lean) * k;
    if (this.held || this.climb || this.air || this.fall) {
      this.oar.on = false;
      this.oar.a *= Math.exp(-dt * 5);
    }
    this.still += (((this.held && !this.climb) || this.foot ? 1 : 0) - this.still) * k * 0.5;
    // tall and easy on gentle ground; lower as it gets steep, fast, rough or he turns hard. crouch: 0 stands tall, 1 is a deep tuck
    const steep = ss(13, 42, this.slope),
      want =
        this.held && !this.climb
          ? steep * 0.22
          : this.foot
            ? 0.05 + steep * 0.12
            : this.climb || this.oar.on
              ? 0.14
              : 0.05 +
                steep * 0.42 +
                ss(4, 20, sp) * 0.5 +
                Math.min(0.16, (this.rattle + this.judder) * 0.16) +
                Math.abs(this.lean) * 0.3 + // down in the turn, and up again between two
                (inp.back || 0) * ss(1, 8, sp) * 0.14 +
                (inp.go ? ss(11, 23, sp) * 0.24 : 0) +
                Math.min(0.5, this.hit * 0.07) +
                (this.trick.now ? 0.45 : 0);
    this.hit *= Math.exp(-dt * 2.2);
    // backwards he looks over one shoulder: the one down the hill, and he does not change it for a little
    const over = Math.sin(this.yaw - Math.atan2(this.n.x, -this.n.z)) * steep;
    if (Math.abs(over) > 0.3 || !this.shoulder) this.shoulder = over > 0 ? 1 : -1;
    this.glance +=
      (((this.trick.rear && !this.trick.on) || (this.speed > 0.8 && this.along() < -0.8 && !this.air && !this.fall)
        ? this.shoulder * 0.95
        : 0) -
        this.glance) *
      (1 - Math.exp(-dt * 6));
    this.crouch += ((want > 0.6 ? 0.6 + 0.4 * Math.tanh((want - 0.6) / 0.4) : want) - this.crouch) * k * 0.6;
    this.tuck += ((inp.go && !this.held && !this.climb && !this.foot ? ss(4, 12, sp) : 0) - this.tuck) * k * 0.6;
    this.phase += dt * 1.5;
  }

  // ---- figure ------------------------------------------------------------
  limb(a, b, l1, l2, hint, m1, m2) {
    const d = b.clone().sub(a);
    let L = d.length();
    const mx = (l1 + l2) * 0.995;
    if (L > mx) {
      d.multiplyScalar(mx / L);
      L = mx;
      b = a.clone().add(d);
    }
    d.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
      q = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(),
      k = a.clone().addScaledVector(d, x).addScaledVector(q, h);
    for (const [m, u, w] of [
      [m1, a, k],
      [m2, k, b],
    ]) {
      m.position.copy(u).add(w).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, w.clone().sub(u).normalize());
    }
    return b;
  }
  pose(first) {
    // called once per rendered frame
    const { snowed } = this;
    if (this.rag) {
      snowed.lies.value = 0; // it is measured from where he last stood, and further down the slope all of him would be under it
      return this.rag.draw();
    }
    const { n, g } = this,
      spin = this.trick.angles[1],
      ways = Math.cos(spin), // 1 facing the way he goes, -1 backwards. Then what leans to his left was to his right
      lean = this.lean * ways,
      dive = this.tip * ways,
      turns = this.turns,
      yw = this.yaw + this.yo + spin + turns.lead,
      f = new V3(Math.sin(yw), 0, -Math.cos(yw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    const r = new V3().crossVectors(f, n).normalize();
    g.position.copy(this.p).addScaledVector(n, turns.lift - this.sink * (1 - 0.6 * Math.min(1, this.sit)));
    snowed.foot.value.copy(this.p);
    snowed.up.value.copy(n);
    snowed.lies.value = this.air ? 0 : (0.01 + 0.05 * Math.min(1, this.soft * 1.6)) * (1 - this.slick) * (1 - this.stony);
    if (dive) f.multiplyScalar(Math.cos(dive)).addScaledVector(n, Math.sin(dive)).normalize();
    const nn = dive ? new V3().crossVectors(r, f).normalize() : n;
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, nn, f.clone().negate()));
    // everything below is in the skis' frame: +x right, +y off the snow, -z forward
    const inv = g.quaternion.clone().invert(),
      up = new V3(0, 1, 0).applyQuaternion(inv);
    const jit = (this.rattle + this.judder * 1.6) * (this.air ? 0.3 : 1),
      T = this.phase * 9 + this.run * 4,
      up1 = 1 - Math.min(1, this.sit * 1.5),
      fold = (this.fold + clamp(this.balance.at[0], -0.15, 0.6) * 0.8 + Math.min(1, this.dive) * 0.42 * ss(0, 0.5, this.dive)) * up1,
      flex = this.flex * up1,
      lift = this.lift * up1,
      sway = clamp(this.balance.at[1] * 3.2, -1.2, 1.2) * up1 + this.sway * up1 * 2;
    // across the slope he stands upright, not square to the hill: hips in towards it, bent at the waist so the shoulders stay out over the lower ski. In a turn he leans in as well. Along the skis, sliding, he does stand square to the slope
    const across = Math.atan2(up.x, Math.hypot(up.y, up.z)),
      hang = Math.sin(across),
      commit = (turns.reach[1] - turns.reach[0]) * Math.max(0, ways), // he leans down the hill to plant
      square = turns.square * Math.max(0, ways) * (this.eyes ? 0.25 : 1), // less through his own eyes: they look where he goes, and his arm would be across them
      into = clamp(across + hang * (0.12 + 0.1 * square) + lean * (0.75 + 0.2 * square) + commit * 0.16, -0.9, 0.9), // his hips go into the turn,
      over = clamp(across - hang * (0.1 + 0.1 * square) + lean * (0.52 - 0.3 * square) + commit * 0.3, -1.05, 1.05), // and his shoulders stay over the lower ski
      lev = this.flat ? this.flat.clone().applyQuaternion(inv) : null,
      off = this.kit > 0, // his skis are off his feet
      stoop = Math.sin(this.kit * Math.PI), // down to take them off, or put them on
      nod = lev ? clamp(lev.z / lev.y, -0.35, 0.35) * (1 - this.still) : 0,
      uz = up.z - nod,
      fore =
        (off ? clamp(up.z / Math.max(0.3, up.y), -1.2, 1.2) * (up.z > 0 ? 0.8 : 0.95) : uz * (0.34 + this.still * 0.4)) +
        nod /* nod: a bump tips his skis, and he does not tip with them */,
      tilt = (a, x) => {
        const q = Math.tan(a) + x;
        return new V3(q, 1, fore).normalize();
      };
    const body = tilt(into, sway * 0.28),
      chest = tilt(over, sway * 0.28);
    const ease = x => x * x * (3 - 2 * x),
      st = ease(this.sit),
      br = ease(this.brace),
      hs = this.small ? this.hs : up.x < 0 ? -1 : 1,
      L = ease(this.lie); // hs: which side is uphill
    if (st || br) for (const b of [body, chest]) b.lerp(new V3(up.x + hs * 0.1 * st, up.y, up.z), Math.max(st, br * 0.5)).normalize();
    // pushing along. row: how far through a push of the poles his arms and body are, 0 reaching forward, 1 folded over with his hands behind him
    const o = this.oar,
      oa = o.a * (1 - st) * (1 - L),
      vee = oa * (1 - o.k),
      row = o.u < 1 ? o.u * (0.5 + 0.5 * o.u * (3 - 2 * o.u)) : 1 - ss(0.12, 0.92, o.u - 1),
      dig = oa * row * (0.55 + 0.45 * o.k),
      foot = i => {
        const x = (o.leg - i + 2) % 2;
        return x < 1 ? { out: ss(0, 1, x), lift: 0, on: x } : { out: 1 - ss(0, 1, x - 1), lift: Math.sin((x - 1) * Math.PI), on: 0 };
      }; // one ski: pushed out while he stands on it, then picked up and brought back in
    const cr = Math.min(1, this.crouch + turns.low * (1 - 0.5 * this.crouch)) + dig * 0.26 - oa * (1 - row) * 0.06 + stoop * 0.6,
      hipH = 1.045 - cr * 0.2 - cr * cr * 0.055,
      hip = body.clone().multiplyScalar(hipH);
    hip.z += 0.01 + cr * 0.27 - cr * cr * 0.05 + sway * 0.05;
    hip.y += Math.sin(T * 5) * 0.006 * jit;
    {
      const y = Math.max(0.56 - hipH, flex - this.deep);
      hip.addScaledVector(body, y);
      hip.z += Math.max(0, -y) * 0.62;
    }
    if (st) {
      hip.lerp(new V3(hs * 0.47, 0.19, 0.1), st);
      hip.y += Math.sin(st * Math.PI) * 0.1;
    }
    if (L) {
      chest.lerp(new V3(hs * 0.93, 0.3, 0.1), L).normalize();
      hip.lerp(new V3(hs * 0.57, 0.17, 0.13), L);
    } // flat out on his side
    const cs = this.climb === 'side' ? Math.sin(this.phase * 2) : 0,
      cw = this.climb === 'walk' ? Math.sin(this.phase * 2) : 0;
    const ct = this.steps && this.held ? Math.sin(this.phase * 2) : 0; // one ski, then the other
    if (cs) hip.x += Math.sign(up.x) * 0.04;
    hip.x -= vee * 0.1 * Math.cos(Math.PI * o.leg); // his weight goes over the ski he glides on
    const sk = cw,
      side = clamp(up.x * 1.2, -0.6, 0.6),
      roll = clamp(into * (0.8 - 0.3 * Math.min(1, Math.abs(this.slip) / (this.speed + 1))) * (1 - st * 0.6), -0.68, 0.68),
      sink = Math.abs(Math.sin(roll)) * 0.022; // uphill ski leads; the skis tip onto their edges along with his legs
    // on foot his boots carry him, and his skis go on his back once that is in its place
    if (this.boots[0].parent !== (off ? this.fig : this.skis[0]))
      this.boots.forEach((b, i) => {
        (off ? this.fig : this.skis[i]).add(b);
        b.position.set(0, 0, 0);
        b.rotation.set(0, 0, 0);
      });
    const under = off ? this.boots : this.skis;
    under.forEach((s, i) => {
      const F = foot(i),
        sd = i ? 1 : -1;
      const lead = -sd * Math.sign(side) * Math.min(0.12, Math.abs(side) * 0.2);
      s.position.set(
        sd * (0.17 + cr * 0.02 - st * 0.05 + vee * F.out * 0.24) +
          (this.climb === 'side' ? sd * (0.09 + 0.09 * cs * Math.sign(up.x || 1)) : 0),
        0.015 +
          sink +
          st * 0.075 +
          vee * F.lift * 0.09 +
          Math.max(0, sk * sd, ct * sd) * 0.05 +
          Math.max(0, cs * sd * Math.sign(up.x || 1)) * 0.1,
        -0.05 + lead + sk * sd * 0.22 + vee * (F.out * 0.3 - 0.13),
      );
      s.rotation.set(0, -sd * (0.27 * vee + 0.12 * Math.max(0, ct * sd)), -roll + sd * 0.2 * vee * F.on);
    });
    if (off) under.forEach((b, i) => feet(this, i, b));
    // where the boots end and the thighs begin. If a leg would not reach, he comes down along his legs until it does, with the lower knee still a little bent
    const pel = into * 0.55 * (1 - st),
      // his chest stays down the hill and his legs turn under it, his hips about half way between
      chestTo = square * clamp(-wrap(Math.atan2(n.x, -n.z) - yw) * 0.62, -1.05, 1.05),
      hipTo = chestTo * 0.4 * (1 - st),
      ankles = under.map(k => new V3(0, 0.28, 0.045).applyEuler(k.rotation).add(k.position)),
      tops = [-1, 1].map(
        s =>
          new V3(
            s * 0.1 * (1 - st) * Math.cos(pel) * Math.cos(hipTo),
            -0.03 - s * 0.1 * (1 - st) * Math.sin(pel),
            -s * (hs * 0.11 * st + 0.1 * Math.sin(hipTo)),
          ),
      );
    let down = 0;
    ankles.forEach((q, i) => {
      const w = hip.clone().add(tops[i]).sub(q),
        R = 0.748,
        b = w.dot(body),
        c = w.lengthSq() - R * R;
      if (c > 0) down = Math.max(down, b * b > c ? b - Math.sqrt(b * b - c) : b);
    });
    hip.addScaledVector(body, -down);
    this.hip.position.copy(hip);
    this.legs.forEach((l, i) => {
      const s = i ? 1 : -1,
        foot = ankles[i];
      const top = hip.clone().add(tops[i]);
      this.limb(top, foot, 0.43, 0.34, new V3(s * 0.15, 0.1, -1).lerp(new V3(-hs * 0.25, 1, -s * hs * 0.25), st), l[0], l[1]);
      l.knee = l[1].position.clone().lerp(l[0].position, 0.5);
    });
    this.hip.rotation.set(0, (st * Math.PI) / 2 + hipTo, Math.PI / 2 - pel, 'YXZ');
    const bend =
        (0.17 +
          cr * 0.74 -
          clamp(uz * 0.75, -0.15, 0.42) * (1 - this.still * 0.8) +
          stoop * 0.75 +
          (off ? 0.05 + Math.max(0, up.z) * 0.4 : 0) +
          Math.max(0, -flex) * 0.45 +
          fold +
          dig * 0.46 +
          oa * (0.05 + 0.1 * (1 - row))) *
          (1 - st) +
        (0.3 + Math.sin(this.phase * 0.9) * 0.02) * st,
      tw =
        (off
          ? -0.1 * swing(this)
          : (clamp(side * 1.0 + lean * -0.3, -0.7, 0.7) * (1 - square) + chestTo) * (1 - 0.6 * Math.abs(this.glance)) + this.glance) *
          (1 - st) +
        hs * 1.15 * st * (1 - L * 0.6); // shoulders turn down the hill
    this.torso.position.copy(hip).addScaledVector(chest, 0.06);
    this.torso.quaternion
      .setFromUnitVectors(UP, chest)
      .multiply(
        new THREE.Quaternion()
          .setFromEuler(new THREE.Euler(-bend, tw, 0, 'XYZ'))
          .slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-bend, tw, 0, 'YXZ')), st),
      ); // bent forward along the skis, whichever way the shoulders turn
    this.head.rotation.set((bend - fold) * 0.72 + fold * 0.3 - 0.12, tw * 0.55, 0);
    this.gazeAt(1 - L, fold);
    this.torso.updateMatrix();
    const TM = this.torso.matrix,
      reach = off ? swing(this) : 0;
    if (off) this.skis.forEach((k, i) => carry(this, i, k, this.boots[i]));
    const fw = new V3(0, 0, -1).applyQuaternion(this.torso.quaternion),
      faces = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-fw.x, -fw.z)), // the way his chest faces, however far he is bent over
      back = faces.clone().invert(),
      snow = 0.01 + this.sink * 0.8; // how high the snow is round his boots
    const poled = this.tuck * ss(11, 23, this.speed), // fast, his poles lie along under his arms as well
      low = ss(0.35, 0.9, cr); // his back bends as he goes low, and he keeps his hands up and in front of him all the same
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1,
        sh = new V3(s * 0.215, 0.45, 0).applyMatrix4(TM),
        sw = Math.sin(this.phase * 0.7 + i * 2) * 0.012;
      const hand = new V3(
        s * (0.31 - cr * 0.04 + this.still * 0.03),
        0.13 + cr * 0.1 + low * 0.17 - this.still * 0.07 + Math.abs(this.lean) * 0.05 + lift + fold * 0.22,
        -0.31 - 0.05 * square - cr * 0.07 - low * 0.08 + sw - s * reach * 0.17,
      )
        .add(new V3(s * 0.3, 0.2 + s * sway * 0.25, 0.12).multiplyScalar(Math.min(1, this.wobble * 1.3 + Math.abs(fold) * 0.7)))
        .applyMatrix4(TM);
      if (this.eyes)
        hand.add(
          new V3(-s * 0.05, 0.16, -0.13)
            .multiplyScalar((1 - st) * (1 - this.still * 0.6) * (1 - oa))
            .applyQuaternion(this.torso.quaternion),
        ); // seen from inside his goggles he carries his hands higher, where they are in sight
      if (oa > 0.01)
        hand.lerp(
          new V3(
            s * (0.22 + 0.05 * row + Math.sin(Math.PI * row) * 0.07),
            0.14 + (this.eyes ? 0.34 * (1 - row) : 0) - 0.18 * row - Math.sin(Math.PI * row) * 0.05,
            -0.49 + 0.68 * row,
          ).applyMatrix4(TM),
          oa,
        );
      if (st) hand.lerp(this.legs[i].knee.clone().add(new V3(0, 0.1, -0.02)), st);
      if (br && s === hs) hand.lerp(new V3(hs * 0.62, 0.1 + Math.abs(up.x) * 0.1, -0.25), br); // hands on knees; or uphill hand on the snow
      if (L) hand.lerp(s === hs ? sh.clone().add(new V3(hs * 0.3, -0.36, -0.3)) : sh.clone().add(new V3(-hs * 0.12, 0.34, -0.3)), L); // one arm down on the snow, the other thrown up
      // planting a pole: his arm comes forward, and once the point is in the snow his hand goes past over it
      const pk = ss(0, 1, turns.reach[i]) * (1 - st) * (1 - L) * (1 - oa),
        sg = turns.swing[i] * (1 - st) * (1 - L) * (1 - oa),
        plant = turns.on && s === turns.side,
        spot = plant && pk && turns.at ? new V3(turns.at.x, turns.at.y, turns.at.z).sub(g.position).applyQuaternion(inv) : null;
      if (pk > 0.01) {
        const drop = clamp(sh.y - snow - (this.eyes ? 0.96 : 0.86), 0.18, 0.44), // low enough for the pole to reach well ahead
          out = this.eyes ? -0.08 : 0.12,
          to = new V3(s * out, 0, -Math.sqrt(0.54 ** 2 - drop * drop - out * out)).applyQuaternion(faces).add(sh);
        to.y = sh.y - drop + 0.06 * Math.sin(Math.PI * sg) * (1 - turns.loose[i]);
        const free = to.clone();
        if (spot)
          to.sub(spot)
            .setLength(Math.max(to.length(), POLE - 0.06))
            .clampLength(0, POLE)
            .add(spot); // the point goes a little deeper as he comes over it
        if (spot) turns.slip[i] = to.clone().sub(free);
        else if (turns.slip[i]) to.addScaledVector(turns.slip[i], turns.loose[i]);
        hand.lerp(to, pk);
      }
      if (this.taken?.hands) this.taken.hands(hand, sh, s, up);
      const h = this.limb(sh, hand, 0.29, 0.27, new V3(s * 0.8, -0.7, 0.5), a[0], a[1]);
      a[2].position.copy(h);
      const po = this.poles[i];
      po.position.copy(h);
      const tip = new V3(s * 0.15, -0.92, 0.4 - sw)
        .lerp(new V3(s * 0.06, 0.05, 1), poled * (1 - sg))
        .lerp(new V3(s * 0.07, -1, 0.02).addScaledVector(up, -0.25).setY(-1), this.still * (1 - st));
      if (oa > 0.01)
        tip.lerp(
          o.u < 1
            ? new V3(s * 0.1, -2, 0.02) // in the snow: below, it is laid back until its point is on it
            : new V3(s * 0.12, -1, 1.05 - 0.85 * ss(0.1, 1, o.u - 1) + Math.sin(Math.PI * (o.u - 1)) * 0.3).normalize(), // carried forward, clear of it
          oa,
        );
      if (st) {
        po.position.lerp(new V3(hs * (0.3 + i * 0.09), 0.035, -0.42 - i * 0.05), st);
        tip.normalize().lerp(new V3(-hs * 0.1 * i, 0, -1), st);
      }
      if (!st) {
        if (s !== hs) tip.x -= up.x * 0.75 * (1 - oa) * (1 - poled);
        else tip.z += Math.abs(up.x) * 0.45;
        tip.normalize();
        const y = Math.min(0, snow - h.y) / POLE;
        if (tip.y < y) {
          const x = clamp(tip.x, -0.6, 0.6);
          tip.set(x, y, Math.sqrt(Math.max(0, 1 - y * y - x * x)));
        }
        if (spot) {
          tip.copy(spot).sub(h);
          turns.stretch = tip.length() - POLE;
          tip.normalize();
          turns.last[i] = tip.clone().applyQuaternion(back);
          if (turns.down && turns.stretch > 0.04) turns.end(); // out of reach: he lets go of it there and then
        } else if (sg > 0.01 || turns.loose[i] > 0.01) {
          // from behind him the point swings round outside his boot to well ahead, the way his chest faces, clear of the snow until he lowers it. And back the same way
          const clear = -clamp((h.y + turns.lift - snow - (plant ? 0.1 * (1 - turns.touch) : 0.1)) / POLE, 0.4, 0.985),
            low = lerp(Math.max(y, -0.985), clear, Math.min(1, ss(0, 0.35, sg) + turns.loose[i])),
            round = 0.35 + 2.7 * ss(0, 1, sg),
            flat = Math.sqrt(1 - low * low),
            way = new V3(s * Math.sin(round) * flat, low, Math.cos(round) * flat).applyQuaternion(faces);
          tip.lerp(way, ss(0, 0.35, sg));
          if (turns.loose[i] > 0.01) tip.normalize().lerp(turns.last[i].clone().applyQuaternion(faces), ss(0, 1, turns.loose[i])); // he has just let go
          tip.normalize();
          if (tip.y < low) {
            const wide = Math.sqrt(1 - low * low) / Math.max(1e-3, Math.hypot(tip.x, tip.z)),
              k = turns.loose[i];
            tip.set(tip.x * lerp(wide, 1, k), lerp(low, tip.y, k), tip.z * lerp(wide, 1, k)).normalize();
          }
          if (plant && turns.down) {
            const a = (turns.at = tip.clone().multiplyScalar(POLE).add(h).applyQuaternion(g.quaternion).add(g.position)), // from here on it stays there
              snowAt = floor(a.x, a.z, this.p.y + 0.4) - 0.03;
            if (snowAt < a.y - 0.22 || snowAt > a.y + 0.6) turns.end(); // there is no snow in reach: over an edge, or beside a rock
            a.y = snowAt;
          }
        }
      }
      /* the lower pole hangs clear of his legs, the upper one trails on the snow and not through it */ po.quaternion.setFromUnitVectors(
        UP,
        tip.normalize().negate(),
      );
    }); // poles laid on the snow
    this.fig.rotation.set(0, 0, 0);
    this.fig.position.set(0, 0, 0);
    this.head.visible = this.torso.visible = this.hip.visible = !first;
    this.legs.forEach(l => l.forEach(m => (m.visible = !first || st > 0.4 || off)));
    this.arms.forEach(a => (a[0].visible = !first));
    this.spun();
    this.g.updateMatrixWorld(true);
  }
  // in a trick he is turned about his middle, on top of however he stands
  spun() {
    const t = this.trick,
      hang = this.taken?.hang || 0; // he swings under what holds him
    if (!t.flip && !hang) return;
    const [flip, turn] = [t.angles[0] + hang, t.angles[1]],
      g = this.g,
      q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0).applyAxisAngle(UP, turn), -flip), // over the way he flies, whichever way he faces: that he is turned is in g already
      mid = new V3(0, 0.95, 0);
    g.position.add(mid.clone().sub(mid.clone().applyQuaternion(q)).applyQuaternion(g.quaternion));
    g.quaternion.multiply(q);
  }
  // His head points where he looks (gaze: [compass direction, how far up], set with the view), and stays there while his body turns, sits down or gets up under it, as far as a neck goes.
  // w: how much of it, none when he lies on the snow. A hard landing still nods it
  gazeAt(w, fold) {
    if (!this.gaze || w <= 0) {
      this.neck = null;
      return;
    }
    const inv = this.g.quaternion.clone().multiply(this.torso.quaternion).invert(),
      pitch = clamp(this.gaze[1], -1.1, 1) - fold * 0.4,
      rel = y =>
        new THREE.Euler().setFromQuaternion(
          inv.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, -y, 0, 'YXZ'))),
          'YXZ',
        );
    let e = rel(this.gaze[0]),
      y = e.y;
    const N = this.neck,
      t = this.clock;
    if (N && Math.abs(y) > 2.4 && y * N.y < 0) y = N.y; // something right behind him: he does not whip round to the other shoulder
    y = clamp(y, -1.35, 1.35);
    let to = this.gaze[0] + wrap(e.y - y);
    if (N) to = N.to + clamp(wrap(to - N.to), (N.t - t) * 4, (t - N.t) * 4);
    this.neck = { y, to, t }; // nor turns faster than a head can
    e = rel(to);
    e.set(clamp(e.x, -1, 0.95), clamp(e.y, -1.7, 1.7), clamp(e.z, -0.5, 0.5));
    this.head.quaternion.slerp(new THREE.Quaternion().setFromEuler(e), w);
  }
  headPos() {
    const k = this.sit * this.sit * (3 - 2 * this.sit),
      h = Math.hypot(this.n.x, this.n.z) + 1e-4,
      back = (-0.44 * k * this.n.y) / h,
      yw = this.yaw + this.yo,
      a = (this.n.x * Math.cos(yw) + this.n.z * Math.sin(yw)) * 0.35 * (1 - k),
      dip = (this.flex - this.deep) * (1 - k) - (Math.max(0, -this.flex) * 0.1 + this.fold * 0.36) * (1 - k),
      fw = (this.fold * 0.3 + this.crouch * LOW.ahead) * (1 - k) * Math.cos(this.trick.angles[1]); // across the slope he is upright, so his head is over his feet. Seated: lower, and back into the hill
    return new V3(
      this.p.x + this.n.x * (0.35 + back) - Math.cos(yw) * a + Math.sin(yw) * fw,
      this.p.y +
        dip -
        this.sink * (1 - 0.6 * k) -
        Math.min(1, this.dive) * 0.1 +
        (1.74 - this.crouch * LOW.eyes) * (1 - k) +
        (0.98 + h * 0.5 - this.lie * 0.55) * k,
      this.p.z + this.n.z * (0.35 + back) - Math.sin(yw) * a - Math.cos(yw) * fw,
    );
  }
}
const UP = new V3(0, 1, 0);
