// A mountain with marked pistes is not one line but a net of them. Each piece runs from where two pistes meet or part to the next such spot, and says what may come after it.
// His way (T.line, which everything else asks about) is the piece he is on and what follows it, down to a lift or the valley. Ski onto another piste and the way becomes that one.
import { T } from './map.js';
import { measure, progress } from './lines.js';

export const TONE = { green: 0x1f9d4a, blue: 0x1668d8, red: 0xe0261c, black: 0x14161c, off: 0xf08a1c }; // what the poles, the way on the snow and the map show them in
const AHEAD = 260, // metres before a fork that its other branch is shown
  PAST = 70; // and how far beyond it, if he has not taken it
export const SURE = 60; // metres down a way that nobody marks, before it is taken to be his

// Some of the pieces are no pistes, but known ways down that nobody marks: no poles and no signs. The way is drawn all along them, or with `shown` only for so many metres, to where he drops in
export const wild = p => p.grade === 'off';
export const NEAR = p => (wild(p) ? 140 : 60); // metres to the side within which he is still on it
export const piece = k => T.pistes.find(p => p.k === k);
const first = ks => {
  const c = ks.map(piece);
  while (c.at(-1).next.length) c.push(piece(c.at(-1).next[0]));
  return c;
};
// make this his way: the pieces named, and then whatever comes first after each
export function take(ks) {
  const c = first(ks),
    pts = [],
    at = [];
  for (const p of c) {
    at.push(Math.max(0, pts.length - 1));
    pts.push(...(pts.length ? p.pts.slice(1) : p.pts));
  }
  T.line = { name: T.road, pts };
  measure(T.line);
  T.way = c.map((p, i) => ({ p, d: T.line.d[at[i]] }));
}
export const marked = () => T.pistes.filter(p => !wild(p));
// the piece d metres down his way
export const on = d => T.way.findLast(w => w.d <= d + 0.01) ?? T.way[0];
// where he has come to. Gives the piece he has turned into, if it is not on his way
export function turned(x, z) {
  const { off, d } = progress(x, z);
  let m = Math.min(45, off - 7),
    to = null;
  if (m <= 0) return null;
  for (const p of T.pistes) {
    if (T.way.some(w => w.p === p)) continue;
    const o = progress(x, z, p);
    if (o.off < m && o.d > (wild(p) ? SURE : 8)) {
      m = o.off;
      to = p;
    }
  }
  if (!to) return null;
  const from = T.way.findLast(w => w.d <= d + 30 && w.p.next.includes(to.k));
  take(from ? [from.p.k, to.k] : [to.k]);
  return to;
}
// the fork he can see from d metres down his way: where it is, the piece he is led to, and the other one
export function fork(d) {
  const i = T.way.findIndex((w, i) => i && w.d > d - PAST && w.d < d + AHEAD && T.way[i - 1].p.next.length > 1);
  if (i < 0) return null;
  const { p, d: at } = T.way[i];
  return { at, main: p, other: piece(T.way[i - 1].p.next.find(k => k !== p.k)) };
}
