// The places on the way down, and when he was at each. They belong to the descent.
import { DAY } from './day.js';
import { G } from './state.js';
import { lerp, clamp } from './math.js';
import { progress } from './core.js';

export const PLACES = DAY.places;
export const END = PLACES[PLACES.length - 1];
export const place = k => PLACES.find(p => p.k === k);
export const ROPE = PLACES.find(p => p.rope);
const clockOf = o => Object.entries(o || {}).map(([k, h]) => [place(k), h]);
export const MORNING = DAY.morning || {};
const CLOCK = { day: clockOf(DAY.times), morning: clockOf(MORNING) }; // when he is where, that day and the morning after
export const START = Object.fromEntries(PLACES.filter(p => p.grade).map(p => [p.k, MORNING[p.k] ?? DAY.times[p.k]])); // where one can start, and at what time
export const GRADES = { green: 'Easiest', red: 'Hard', black: 'Very hard' };
const STARTS = PLACES.filter(p => START[p.k]);
// A start is a stage, which ends at the next start down. From the top he goes all the way
export const stageEnd = p => (p === STARTS[0] ? END : (STARTS[STARTS.indexOf(p) + 1] ?? END));
// what to offer when he is down: the next stage, and after the last one the whole run
export const nextStage = (from, to) => (from === STARTS[0] ? null : to === END ? STARTS[0] : to);
const HARD = Object.keys(GRADES);
export const EASIEST = STARTS.reduce((a, b) => (HARD.indexOf(b.grade) < HARD.indexOf(a.grade) ? b : a)); // where the start screen suggests he begins
export const nameOf = p => (p === END ? DAY.done : p.n.split(',')[0]).replace(/^The /, 'the '); // in the middle of a sentence
// what time it is d metres down the line
export function clockFor(d) {
  const L = G.morning ? CLOCK.morning : CLOCK.day;
  let h = L[0][1];
  for (let i = 0; i < L.length - 1; i++)
    if (d >= L[i][0].d) h = lerp(L[i][1], L[i + 1][1], clamp((d - L[i][0].d) / (L[i + 1][0].d - L[i][0].d), 0, 1));
  return h;
}
// once the ground is there: how far down each place is
export function measurePlaces() {
  for (const p of PLACES) p.d = progress(p.x, p.z).d;
}
