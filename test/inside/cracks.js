// The glacier as it is drawn from further off, in squares of 2, 4 and 8 m: a crevasse stays a line and does not break up into a row of dents, and the long rolls stay long where broken ice meets smooth
const ALONE = 0.3,
  MEET = 0.22; // drawn too sharp for the squares it was 45 to 51%, and with the rolls laid along a mix of two ways 0.24 to 0.30
export default async g => {
  const { iceAt, cwmAt } = await import('/game/cover.js'),
    { out } = await import('/game/ground.js'),
    { iceShape, smooth } = await import('/game/glacier.js'),
    { MOUNTAIN } = await import('/game/day.js');
  const T = MOUNTAIN.top,
    say = [],
    open = (x, z, q) => (g.height(x, z, q), out.carve > 0.25),
    spots = [];
  for (let i = 0; i < 60000 && spots.length < 260; i++) {
    const x = T.x + (((i * 0.7548777) % 1) - 0.5) * 11000,
      z = T.z + (((i * 0.5698403) % 1) - 0.5) * 11000;
    if (iceAt(x, z) > 0.3 || cwmAt(x, z) > 0.3) spots.push([x, z]);
  }
  if (spots.length < 100) return 'no glacier to speak of';
  for (const q of [2, 4, 8]) {
    let all = 0,
      alone = 0;
    for (const [X, Z] of spots) {
      const n = 24,
        o = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o.push(open(X + i * q, Z + j * q, q));
      for (let j = 1; j < n - 1; j++)
        for (let i = 1; i < n - 1; i++) {
          const k = j * n + i;
          if (!o[k]) continue;
          all++;
          let by = 0;
          for (const d of [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1]) by += o[k + d];
          if (by < 2) alone++;
        }
    }
    if (all > 50)
      say.push(
        `${alone / all > ALONE ? 'FAILED ' : ''}${q} m squares: ${((alone / all) * 100).toFixed(1)}% of the open ones stand alone or at an end, of ${all} (at most ${ALONE * 100}%)`,
      );
  }
  // the same rolls where only one kind of ice is and where the two meet: how steep they are, for as much ice
  const both = (x, z) => {
      const up = smooth(g.height(x, z, 30)),
        i = iceAt(x, z);
      return [i * (1 - 0.9 * up), Math.max(cwmAt(x, z), i * up)];
    },
    add = (x, z) => iceShape(x, z, ...both(x, z)).add,
    steep = [0, 0],
    count = [0, 0],
    e = 3;
  for (let i = 0; i < 400000 && Math.min(...count) < 400; i++) {
    const x = T.x + (((i * 0.7548777) % 1) - 0.5) * 11000,
      z = T.z + (((i * 0.5698403) % 1) - 0.5) * 11000,
      [ic, cw] = both(x, z);
    if (ic + cw < 0.3) continue;
    const m = Math.min(ic, cw) / (ic + cw) > 0.2 ? 1 : 0;
    if (count[m] > 1500) continue;
    steep[m] += Math.hypot(add(x + e, z) - add(x - e, z), add(x, z + e) - add(x, z - e)) / (2 * e) / (ic + cw);
    count[m]++;
  }
  if (count[1] > 60) {
    const [one, two] = steep.map((v, k) => v / count[k]);
    say.push(
      `${two > MEET ? 'FAILED ' : ''}rolls: steepness ${one.toFixed(3)} in one kind of ice, ${two.toFixed(3)} where two meet, of ${count[1]} (at most ${MEET})`,
    );
  }
  return say;
};
