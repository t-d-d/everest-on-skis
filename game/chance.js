// Luck. Every part of the game that leaves something to chance has dice of its own, all dealt from one number, the seed. So the same seed gives the same run again, and one flake of snow or one sound more changes nothing about how he falls.
const all = new Map(); // name: { n }, where its dice have got to
export let seed;
// a number for a name, that has nothing to do with the number for any other
const from = name => {
  let h = seed ^ 0x9e3779b9;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 13);
  return h | 0;
};
// dice(name): roll them with name() for a number from 0 up to 1. Two that ask for the same name share the dice
export function dice(name) {
  if (!all.has(name)) all.set(name, { n: from(name) });
  const s = all.get(name);
  return () => {
    let t = (s.n = (s.n + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// from one number to another
export const range = roll => (a, b) => a + roll() * (b - a);
// everybody's dice afresh, at the start of a run. With no number of its own the run gets one nobody could guess
export function deal(n = Math.floor(Math.random() * 2 ** 31)) {
  seed = n;
  for (const [name, s] of all) s.n = from(name);
  return seed;
}
deal();
