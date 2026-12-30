// How he is drawn between two steps. The run goes on in steps of its own (run.js), and a picture is seldom due just as one ends. So he is drawn somewhere between the last two, and is that much behind: at most one step, 1/120 s.
// It is his numbers that are blended, where he is, how he leans, where each knee is in a fall, and then he is drawn once. He has the blended ones only while the picture is made, and gets his own back before the next step: the run must never go on from them
const TAU = 2 * Math.PI;
const PLAIN = 'sink tip dive sit brace lie lean crouch tuck still phase fold flex deep lift sway wobble rattle judder shake slip speed slope stony soft slick glance clock kit pace stride gait'.split(' '); // prettier-ignore
const XYZ = ['x', 'y', 'z'];
// Shows f all there is to blend, always in the same order: f(what, name, turn). turn: how much is once round, for what goes round
function each(s, f) {
  const { turns: t, oar: o, trick, rag } = s;
  for (const v of [s.p, s.v, s.n, s.flat]) if (v) for (const k of XYZ) f(v, k);
  for (const k of PLAIN) f(s, k);
  f(s, 'yaw', TAU);
  f(s, 'yo', TAU);
  f(s.balance.at, 0);
  f(s.balance.at, 1);
  for (const k of ['low', 'lift', 'lead', 'square', 'touch']) f(t, k);
  for (const l of [t.reach, t.swing, t.loose]) (f(l, 0), f(l, 1));
  f(trick, 'flip', 1);
  f(trick, 'turn', 1);
  f(o, 'a');
  f(o, 'k');
  f(o, 'u', 2);
  f(o, 'leg', 2);
  if (s.taken?.hang !== undefined) f(s.taken, 'hang');
  if (!rag) return;
  for (const { p } of rag.P) for (const k of XYZ) f(p, k);
  for (const { free } of rag.gear)
    if (free) {
      for (const k of XYZ) f(free.p, k);
      for (const k of ['x', 'y', 'z', 'w']) f(free.q, k);
    }
}
// all of it by name, for the test
export const blended = s => {
  const l = [];
  each(s, (o, k) => l.push([k, o[k]]));
  return l;
};
export const others = []; // whatever else moves along with him, as places: see surprise.js
const was = { n: 0, at: [] }, // as he was before the last step
  now = [], // his own, while he has the blended ones
  lent = []; // and those
let away = false;
// a fall, being picked up or put somewhere else changes everything at once, and there is nothing in between
const same = s => was.rag === s.rag && was.taken === s.taken && was.puts === s.puts && was.fall === !!s.fall;
// before each step
export function remember(s) {
  let i = 0;
  each(s, (o, k) => (was.at[i++] = o[k]));
  was.n = i;
  Object.assign(was, { rag: s.rag, taken: s.taken, puts: s.puts, fall: !!s.fall });
  others.forEach(p => (p.was ??= p.clone()).copy(p));
}
// for a picture: k from 0, as he was before the last step, to 1, as he is now
export function blend(s, k) {
  unblend(s);
  let n = 0;
  each(s, () => n++);
  if (k >= 1 || n !== was.n || !same(s)) return;
  let i = 0;
  each(s, (o, name, turn) => {
    const a = was.at[i],
      b = (now[i++] = o[name]);
    let d = b - a;
    if (turn) d -= turn * Math.round(d / turn); // the short way round
    o[name] = lent[i - 1] = a + d * k;
  });
  for (const p of others) {
    (p.now ??= p.clone()).copy(p);
    if (p.was?.distanceTo(p) < 2) p.lerpVectors(p.was, p.now, k);
  }
  away = true;
}
// and he has his own back
export function unblend(s) {
  if (!away) return;
  away = false;
  let i = 0;
  each(s, (o, name) => {
    if (o[name] === lent[i]) o[name] = now[i]; // unless drawing him changed it for good: a pole he had to let go of
    i++;
  });
  others.forEach(p => p.copy(p.now));
}
