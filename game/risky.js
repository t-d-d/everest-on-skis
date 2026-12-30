// How risky his speed is just now, for the colour of the number: amber from where he would fall in 1 of 100 times in the next 100 m, and red from 5 of 100. That is for easy turns, on the snow he is on, as steep as it is here. The speeds are measured, by skiing it thousands of times: odds.js.
// Kept to amber all the way down a mountain he gets to the end of it about one time in three
import { MOUNTAIN } from './day.js';
import { clamp, lerp, ss } from './math.js';
import { ODDS, SLOPES, ROUGH } from './odds.js';

const T = MOUNTAIN.freestyle ? ODDS.freestyle : ODDS.serious,
  EASES = 0.94; // it goes back only when he is this much slower, so that it does not flicker
// where v is among the steps of l: which one, and how far to the next
const among = (l, v) => {
  let i = 0;
  while (i < l.length - 2 && v > l[i + 1]) i++;
  return [i, clamp((v - l[i]) / (l[i + 1] - l[i]), 0, 1)];
};
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// the two speeds, m/s, for ground of this steepness (degrees) and roughness, with this much ice and stone on it, 0 to 1
export function limits(slope, rough, slick = 0, stony = 0) {
  const [i, a] = among(SLOPES, slope),
    [j, b] = among(ROUGH, rough),
    row = r => mix(r[i], r[i + 1], a);
  let q = mix(row(T.snow[j]), row(T.snow[j + 1]), b);
  if (stony) q = mix(q, row(T.rock), stony);
  // straight over ice he is safe, and only turning on it is not: that is worth a warning, and no more
  if (slick) q = [Math.min(q[0], lerp(q[0], row(T.ice)[1], ss(0.1, 0.5, slick))), q[1]];
  return q.map(v => v / 3.6);
}
export class Risky {
  constructor() {
    this.at = null; // the two speeds, evened out, as the snow changes from one step to the next and the number should not
    this.level = 0; // 1 amber, 2 red
  }
  // s: the skier
  step(dt, s) {
    if (s.fall || s.lost || s.held || s.climb || s.kit) {
      this.at = null;
      return (this.level = 0);
    }
    if (s.air) return this.level;
    const now = limits(s.slope, s.bump ?? 1, s.slick, s.stony),
      k = 1 - Math.exp(-dt / 0.6);
    this.at = this.at ? mix(this.at, now, k) : now;
    const above = n => s.speed > this.at[n - 1] * (this.level >= n ? EASES : 1);
    return (this.level = above(2) ? 2 : above(1) ? 1 : 0);
  }
}
