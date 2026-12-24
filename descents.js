// The descents to choose from. Each is a real day on the mountain: who, which way, when, and what the light, the weather and the snow were like, fitted to whatever footage there is.
// Only the numbers here are about that day. Away from the line, or at another hour, the general rules (snow.js, sun.js) work out something reasonable from the same date.
import { MOUNTAIN } from './everest.js';
import { thawLine } from './sun.js';
export const DESCENTS = [{
  k: 'bargiel', route: 'South side', line: 'Andrzej Bargiel’s line', date: [2025, 9, 22], zone: 5.75, // Nepal time
  basis: 'Matched to film of that day', // or: 'Worked out from satellite data and weather records'
  // clock times on the way down, as reported: on top at 15:17, below Camp 4 by 17:20, dark at Camp 2, off again at 7, Base Camp at 8:45
  times: { summit: 15.3, step: 15.45, ssummit: 15.7, balcony: 16.35, col: 17.33, schrund: 17.75, camp2: 18.05 }, morning: { camp2: 7, camp1: 7.6, buttress: 8.1, bc: 8.75 },
  weather: { ridge: .9, band: .35, passing: .72, morning: .28, sea: [6350, 5350] }, // cloud, 0 to 1: just below the summit ridge, from the South Col to the bergschrund, drifting through, and the next morning; then the top of the cloud in the valleys, afternoon and morning
  snow: {
    when: [[5250, 8.75], [5740, 8.1], [6060, 7.6], [6400, 7], [6500, 18], [6900, 17.75], [7906, 17.33], [8400, 16.35], [8849, 15.3]], // the time he is at each height, for how much sun the snow has had
    soft: { // deep soft snow. 0 is none, 1 is as deep as it gets. Lists of [height, amount] are joined with straight lines
      heights: [[4900, -.6], [5380, -.6], [5480, .12], [5900, .22], [6350, .42], [6800, .42], [7300, .40], [7820, .28], [7950, .02], [8080, .24], [8250, .50], [8420, .66], [8600, .84], [8760, .80], [8850, .72]], // as filmed: most on the summit ridge and around the Balcony, blown off at the South Col, trodden firm at Base Camp
      stripped: [[8480, .06], [8150, .25], [0, .5]], // above each height, the most that the wind takes off a bulge. On film the high crest keeps its snow
      fine: { deep: .66, thin: [8500, 8560, .2] }, // the summit ridge, which has its own measured shape: deep all along, a little less below the South Summit
    },
    ice: { // bare ice. 0 is none, 1 is nearly all ice
      heights: [[5300, -.6], [5450, .34], [5900, .40], [6050, .28], [6450, .26], [6750, .30], [7300, .30], [7750, .26], [7930, .42], [8060, .30], [8250, .10], [8420, -.4], [8850, -.6]], // most on the wind-blown South Col and the Lhotse Face, none on the summit ridge or around the Balcony
      seen: .75, // how far to trust the satellite (assets/near_i.webp)
      line: { near: 25, keep: .62 }, // within so many metres of the way down there is less, so that there is always a way round
    },
  },
}];
export const DAY = DESCENTS[0], WHERE = { ...MOUNTAIN, zone: DAY.zone };
const thaw = DAY.thaw ?? thawLine(MOUNTAIN, DAY.date);
export const SNOW = { ...MOUNTAIN, glaze: [thaw, thaw + 600], ...DAY.snow }; // below the first height ice is a thin glaze, melted by day and frozen by night; above the second it is old blue glacier ice, blown bare
export const dateText = d => `${d[2]} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d[1] - 1]} ${d[0]}`;
