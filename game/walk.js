// On foot, with his skis on his back: over rock, along a crest, and up what is too steep for skis. He puts them on again where there is snow to ski.
// skier.js keeps who he is and where. This is how he moves and stands meanwhile.
import * as THREE from 'three';
import { floor, out, ss } from './core.js';
import { clamp, wrap } from './math.js';
import { SET } from './day.js';
import { overWall } from './walls.js';

const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion,
  { walk: WALK, air: AIR } = SET;

// steeper than this and he slips, in degrees. Rock has steps in it, ice has nothing
export const stands = s => WALK.stands.snow + s.stony * WALK.stands.rock - s.slick * WALK.stands.ice;
// where his boots are: on the ground, or on a wall he climbs over
const tread = (x, z, y) => overWall(x, z, floor(x, z, y));
// takes his skis off, or puts them on again. Says whether he could
export function swap(s) {
  if (s.fall || s.lost || s.air || s.taken || s.over) return false;
  if (!s.foot && !s.held) return false;
  if (!s.foot && s.slope > stands(s) - 4) {
    s.said = 'Too steep to take your skis off here';
    return false;
  }
  if (s.foot && s.p.y > floor(s.p.x, s.p.z, s.p.y) + 0.12) {
    s.said = 'Not on top of the wall';
    return false;
  }
  if (!s.foot && !s.kit) {
    s.yaw = wrap(s.yaw + s.yo); // he faces where his skis did
    s.yo = 0;
  }
  s.foot = !s.foot;
  s.held = true;
  s.climb = '';
  s.v.set(0, 0, 0);
  s.speed = s.slide = 0;
  s.fx.push(['clack', 0.6]);
  s.said = s.foot ? 'On foot, skis on your back' : 'Skis on';
  return true;
}
// one step of the clock on foot, or while he is changing. down: which way the hill falls
export function walk(s, dt, inp, down) {
  const { p, v, n } = s;
  s.sit = Math.max(0, s.sit - dt * 2.5);
  s.brace = Math.max(0, s.brace - dt * 2.5);
  s.heldT = 0;
  s.rattle = s.wobble = s.slip = s.edge = 0;
  const was = s.kit;
  s.kit = clamp(s.kit + ((s.foot ? 1 : -1) * dt) / WALK.change, 0, 1);
  const rest = () => {
    v.set(0, 0, 0);
    s.speed = 0;
    s.held = true;
    s.climb = '';
    s.stride *= Math.exp(-dt * 8);
    s.exert *= Math.exp(-dt * 0.12);
    s.poseVars(dt, 0, 0, inp);
    s.keepSafe(dt);
  };
  if (s.kit < 1 || !s.foot) {
    if (was && !s.kit) {
      // on again: he stands across the hill, and turns to where he was facing when he sets off
      s.fx.push(['clack', 1]);
      s.fresh = true;
      s.aim = null;
      if (!s.holds(down) && Math.abs(wrap(s.yaw - down)) < 1.5) {
        s.aim = s.yaw;
        s.swing = true;
      }
    }
    p.y = floor(p.x, p.z, p.y);
    return rest();
  }
  s.yaw = wrap(s.yaw + inp.steer * (s.held ? 2.2 : 1.7) * dt);
  const f = new V3(Math.sin(s.yaw), 0, -Math.cos(s.yaw));
  f.addScaledVector(n, -f.dot(n)).normalize();
  const grade = Math.asin(clamp(f.y, -1, 1)) * 57.3,
    thin = 1 - AIR.slows * clamp((p.y - AIR.from) / (AIR.to - AIR.from), 0, 1),
    going = inp.go && !inp.stop && !(inp.back > 0.2);
  let want = going
    ? WALK.pace *
      (1 - clamp(grade, 0, 60) * 0.011) *
      (1 - clamp(-grade, 0, 60) * 0.008) *
      (1 - s.soft * 0.45) *
      (1 - s.stony * 0.15) *
      thin *
      (1 - s.exert * 0.2)
    : 0;
  // over a wall he goes hand over hand
  const up = tread(p.x + f.x * 0.3, p.z + f.z * 0.3, p.y) - tread(p.x - f.x * 0.1, p.z - f.z * 0.1, p.y) - f.y * 0.4,
    over = tread(p.x, p.z, p.y) - floor(p.x, p.z, p.y) > 0.05 || up > 0.2;
  s.clamber += ((over ? 1 : 0) - s.clamber) * (1 - Math.exp(-dt * 6));
  if (over) want *= up > 0.05 ? 0.3 : 0.45;
  // what he will not walk into
  if (going) {
    floor(p.x + f.x * 1.2, p.z + f.z * 1.2, p.y + 0.7);
    const no = out.roof < p.y + 2 ? 'Overhanging snow. Find a way round' : out.carve > 0.3 ? 'Crevasse. Find a way round' : '';
    if (no) {
      want = 0;
      if (!s.nag) {
        s.said = no;
        s.nag = 5;
      }
    }
  }
  s.pace += (want - s.pace) * (1 - Math.exp(-dt * 9));
  if (s.pace < 0.04 && !want) s.pace = 0;
  // too steep to stand: his boots go from under him, slowly at first
  const steep = s.slope - stands(s);
  s.slide = steep > 0 ? s.slide + dt * (0.5 + steep * 0.22) : Math.max(0, s.slide - dt * 4);
  if (s.slide > 0.2 && steep > 0 && !s.nag) {
    s.said = 'Too steep. You are slipping';
    s.nag = 5;
    s.fx.push(['stone', 0.7]);
  }
  if (s.slide > 2.6) return s.crash('You slipped');
  if (!s.pace && !s.slide) {
    p.y = tread(p.x, p.z, p.y);
    return rest();
  }
  v.copy(f).multiplyScalar(s.pace);
  if (s.slide) v.add(new V3(n.x * n.y, n.y * n.y - 1, n.z * n.y).normalize().multiplyScalar(s.slide));
  const y = tread(p.x + v.x * dt, p.z + v.z * dt, p.y);
  if (y < p.y - 1.2) return s.crash('You stepped over the edge', true);
  p.set(p.x + v.x * dt, y, p.z + v.z * dt);
  s.speed = v.length();
  s.held = false;
  s.fresh = false;
  s.climb = 'foot';
  s.stride += ((s.pace ? 1 : 0) - s.stride) * (1 - Math.exp(-dt * 8));
  const foot = Math.floor(s.gait);
  s.gait += (s.pace * dt) / long(s);
  if (Math.floor(s.gait) !== foot) {
    s.fx.push(s.stony > 0.5 ? ['stone', 0.12] : ['step', 0.2]);
    s.print = 1 + (Math.floor(s.gait) % 2); // for the footprints: 1 left, 2 right
  }
  s.exert = clamp(s.exert + dt * (0.006 + clamp(grade, -10, 50) * 0.0008), 0, 1);
  s.keepSafe(dt);
  s.poseVars(dt, 0, 0, inp);
}
const long = s => 0.36 + 0.2 * s.pace; // metres from one foot to the other

// ---- how he looks. Everything is in his own frame: x right, y off the snow, -z ahead ----
// his feet, once skier.js has put them under him: each goes back under him on the ground, then swings forward through the air
export function feet(s, i, foot) {
  const x = (((s.gait + 1 + i) % 2) + 2) % 2, // 0 to 1 on the ground, then in the air
    L = long(s) * s.stride,
    q = foot.position;
  q.x += (i ? -1 : 1) * 0.045; // closer together than on skis
  foot.rotation.set(0, (i ? -1 : 1) * 0.12, foot.rotation.z);
  if (x < 1) q.z += L * (x - 0.5);
  else {
    const u = x - 1,
      e = u * u * (3 - 2 * u);
    q.z += L * (0.5 - e);
    q.y += Math.sin(u * Math.PI) * (0.1 + s.sink * 0.7) * s.stride;
    foot.rotation.x = (-0.5 * Math.sin(Math.min(1, u * 1.6) * Math.PI) + 0.25 * Math.max(0, u - 0.6)) * s.stride;
  }
  // each on the ground where it is: a crest falls away on both sides, and rock goes up and down
  const w = q.clone().applyQuaternion(s.g.quaternion).add(s.g.position),
    lift = tread(w.x, w.z, s.p.y + 0.4) - s.sink - (w.y - (q.y - 0.015) * s.n.y);
  q.y += clamp(lift, -0.22, 0.3);
}
export const swing = s => Math.cos((((s.gait % 2) + 2) % 2) * Math.PI) * s.stride; // 1: his left foot is in front
// from under his feet up onto his pack, one after the other. i: 0 left, 1 right
const AT = new V3(),
  TURN = new Q4(),
  UPRIGHT = [-1, 1].map(d =>
    new Q4()
      .setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))
      .premultiply(new Q4().setFromEuler(new THREE.Euler(-0.06, d * 1.45, d * 0.05, 'ZXY'))),
  );
export function carry(s, i, ski, foot) {
  const k = ss(0.12 + 0.22 * i, 0.72 + 0.22 * i, s.kit),
    d = i ? 1 : -1;
  AT.set(d * 0.185, 0.4, 0.27).applyMatrix4(s.torso.matrix);
  TURN.copy(s.torso.quaternion).multiply(UPRIGHT[i]);
  ski.position.copy(foot.position).lerp(AT, k);
  ski.position.x += d * Math.sin(k * Math.PI) * 0.4; // round his side and not through him
  ski.quaternion.copy(foot.quaternion).slerp(TURN, k);
}
