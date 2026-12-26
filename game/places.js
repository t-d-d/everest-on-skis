// The places on the way down, and when he was at each. They belong to the descent.
import { DAY, MOUNTAIN } from './day.js';
import { G } from './state.js';
import { lerp, clamp } from './math.js';
import { T, along, progress } from './core.js';

const ALL = [...DAY.places, ...(DAY.more ?? [])];
export let PLACES = DAY.places; // on the way he is on. With marked pistes that changes as he skis
export let END = PLACES.at(-1);
export const ENDS = [DAY.places.at(-1), ...(DAY.more ?? []).filter(p => p.end)];
export const place = k => ALL.find(p => p.k === k);
export const ROPE = PLACES.find(p => p.rope);
const clockOf = o => Object.entries(o || {}).map(([k, h]) => [place(k), h]);
export const MORNING = DAY.morning || {};
const CLOCK = { day: clockOf(DAY.times), morning: clockOf(MORNING) }; // when he is where, that day and the morning after
export const START = Object.fromEntries(ALL.filter(p => p.grade).map(p => [p.k, MORNING[p.k] ?? DAY.times[p.k]])); // where one can start, and at what time
const OPEN = MOUNTAIN.pistes; // a start is then a run of its own, down to a lift
export const GRADES = OPEN
  ? { green: 'Green', blue: 'Blue', red: 'Red', black: 'Black', off: 'Off piste' }
  : { green: 'Easiest', red: 'Hard', black: 'Very hard' };
export const STARTS = ALL.filter(p => START[p.k]);
// A start is a stage, which ends at the next start down. From the top he goes all the way
export const stageEnd = p => (OPEN || p === STARTS[0] ? END : (STARTS[STARTS.indexOf(p) + 1] ?? END));
// what to offer when he is down: the next stage, and after the last one the whole run
export const nextStage = (from, to) => (OPEN || from === STARTS[0] ? null : to === END ? STARTS[0] : to);
const HARD = Object.keys(GRADES);
export const EASIEST = STARTS.reduce((a, b) => (HARD.indexOf(b.grade) < HARD.indexOf(a.grade) ? b : a)); // where the start screen suggests he begins
export const nameOf = p => (ENDS.includes(p) ? (p.done ?? DAY.done) : p.n.split(',')[0]).replace(/^The /, 'the '); // in the middle of a sentence
// what time it is d metres down the line
export function clockFor(d) {
  if (OPEN) return START[(G.from ?? STARTS[0]).k] + d / 25000;
  const L = G.morning ? CLOCK.morning : CLOCK.day;
  let h = L[0][1];
  for (let i = 0; i < L.length - 1; i++)
    if (d >= L[i][0].d) h = lerp(L[i][1], L[i + 1][1], clamp((d - L[i][0].d) / (L[i + 1][0].d - L[i][0].d), 0, 1));
  return h;
}
// once the ground is there, and whenever his way changes: which places are on it, and how far down each is
export function measurePlaces() {
  if (T.way) {
    const on = p => p.on.some(k => T.way.some(w => w.p.k === k));
    END = ENDS.find(on);
    PLACES = [...ALL.filter(p => (p.grade ? p === (G.from ?? STARTS[0]) : p !== END) && on(p)), END];
  }
  for (const p of PLACES) p.d = progress(p.x, p.z).d;
  if (!T.way) return;
  PLACES.sort((a, b) => a.d - b.d);
  // he stops just past the end of the line, whichever way he comes in to it
  const [x, z] = along(T.line.len - 20),
    l = Math.hypot(END.tx - x, END.tz - z);
  if (l) [END.ux, END.uz] = [(END.tx - x) / l, (END.tz - z) / l];
}
