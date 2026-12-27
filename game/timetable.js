// When each train is where: a single line with places to pass on the way. Plain sums, with no game attached.
// Trains set off from both ends at even strokes of the clock and meet at the passing places, as on the real ones. So every leg between two stations takes one stroke, the wait included.
const RAMP = 12; // seconds to get up to speed, and to stop

// o: stops, metres along the line, from the bottom station up, speed in m/s, stay: how many strokes a train stands at each end
// trains: how many there are, if fewer than would fit
export function timetable({ stops, speed, stay = 2, wait = 20, trains: some }) {
  const legs = stops.length - 1,
    longest = Math.max(...stops.slice(1).map((s, i) => s - stops[i])),
    stroke = longest / speed + RAMP + wait, // one leg and the shortest wait
    trains = some || legs + stay, // one every other stroke
    all = (legs + stay) * 2 * stroke; // up, a stay, down, a stay
  // how far along a leg of so many metres, after t seconds: it gathers speed, runs, and slows down again
  const far = (l, t) => {
    const T = l / speed + RAMP,
      a = Math.max(0, Math.min(t, T));
    if (a < RAMP) return { d: (speed * a * a) / 2 / RAMP, v: (speed * a) / RAMP };
    if (a > T - RAMP) return { d: l - (speed * (T - a) ** 2) / 2 / RAMP, v: (speed * (T - a)) / RAMP };
    return { d: speed * (a - RAMP / 2), v: speed };
  };
  // s: metres from the start of the line, v: m/s, up: which way it goes, or went last; stop: which station it is in, or -1; soon: seconds until it sets off again; k: its number
  const at = (k, time) => {
    const t = (((time - k * 2 * stroke) % all) + all) % all,
      n = Math.floor(t / stroke),
      into = t - n * stroke;
    if (n < legs || (n >= legs + stay && n < 2 * legs + stay)) {
      const up = n < legs,
        i = up ? n : 2 * legs + stay - n,
        j = up ? i + 1 : i - 1,
        l = Math.abs(stops[j] - stops[i]),
        q = far(l, into);
      return { k, s: stops[i] + (up ? q.d : -q.d), v: q.v, up, stop: q.v > 0 ? -1 : into > RAMP ? j : i, soon: stroke - into };
    }
    const top = n < legs + stay,
      end = (top ? legs + stay : 2 * (legs + stay)) * stroke;
    return { k, s: stops[top ? legs : 0], v: 0, up: top, stop: top ? legs : 0, soon: end - t };
  };
  return { trains, stroke, all, at };
}
