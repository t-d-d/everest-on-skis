// How fast the run was drawn: the average, the slowest few seconds and where they were, and whether it slowed down on the way, as a phone does that gets hot. One small record for each run.
import { G } from './state.js';

const PART = 3, // seconds. The run is kept in parts as long as this
  MINUTE = 60 / PART,
  AWAY = 1000; // a picture that took longer than this, in ms: he was in another app
const part = () => ({ n: 0, ms: 0 }),
  fps = p => {
    const n = p.reduce((a, q) => a + q.n, 0),
      ms = p.reduce((a, q) => a + q.ms, 0);
    return (1000 * n) / ms;
  };
let run, // whose figures these are: every run has its own
  parts = [],
  now = part();
// ms: since the picture before
export function drew(ms) {
  if (G.state !== 'play' || G.busy || ms > AWAY) return;
  if (run !== G.stats) {
    run = G.stats;
    parts = [];
    now = part();
  }
  now.n++;
  now.ms += ms;
  if (now.ms < PART * 1000) return;
  const { x, y, z } = G.skier.p;
  parts.push({ ...now, x, z, alt: y, size: G.scale, cam: G.cam });
  now = part();
}
// secs: how long after he set off. first, last: the first minute and the last, if there was time for both
export function howFast() {
  if (!parts.length) return null;
  const i = parts.reduce((m, p, k) => (fps([p]) < fps([parts[m]]) ? k : m), 0),
    { x, z, alt } = parts[i],
    long = parts.length >= MINUTE * 2;
  return {
    average: fps(parts),
    slowest: { fps: fps([parts[i]]), alt, x, z, secs: parts.slice(0, i).reduce((a, p) => a + p.ms, 0) / 1000 },
    first: long ? fps(parts.slice(0, MINUTE)) : null,
    last: long ? fps(parts.slice(-MINUTE)) : null,
    smallest: Math.min(...parts.map(p => p.size)),
    secs: parts.reduce((a, p) => a + p.ms, 0) / 1000,
  };
}
// how long he has been going, in seconds
export const time = () => [...parts, now].reduce((a, p) => a + p.ms, 0) / 1000;
// the whole run in a list that is never long: so many parts are put together
export function stretches(most = 60) {
  const k = Math.ceil(parts.length / most),
    out = [];
  let t = 0;
  for (let i = 0; i < parts.length; i += k) {
    const p = parts.slice(i, i + k),
      { alt, x, z, cam } = p.at(-1);
    out.push([
      Math.round(t),
      Math.round(fps(p)),
      Math.round(Math.min(...p.map(q => fps([q])))),
      Math.round(alt),
      Math.round(x),
      Math.round(z),
      Math.round(100 * Math.min(...p.map(q => q.size))),
      cam,
    ]);
    t += p.reduce((a, q) => a + q.ms, 0) / 1000;
  }
  return out;
}
export function inWords(h = howFast()) {
  if (!h) return '';
  const { slowest: s } = h,
    when = s.secs < 3 ? 'right at the start' : s.secs < 90 ? `${Math.round(s.secs)} seconds in` : `${Math.round(s.secs / 60)} minutes in`;
  return [
    `The last run: ${h.average.toFixed(0)} pictures a second on average.`,
    `Slowest: ${s.fps.toFixed(0)}, at ${Math.round(s.alt).toLocaleString('en-GB')} m, ${when}.`,
    h.first && `First minute ${h.first.toFixed(0)}, last minute ${h.last.toFixed(0)}.`,
    `Smallest size ${Math.round(h.smallest * 100)}%.`,
  ]
    .filter(Boolean)
    .join(' ');
}
