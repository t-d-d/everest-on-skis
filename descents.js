// The descents to choose from. Each is a real day on the mountain: who, which way, when, and what the light, the weather and the snow were like, fitted to whatever footage there is.
// Only the numbers here are about that day. Away from the line, or at another hour, the general rules (snow.js, sun.js) work out something reasonable from the same date.
import { MOUNTAIN } from './everest.js';
import { thawLine } from './sun.js';
// Places: k its name in the code, x and z metres from the middle of the map, minor: passed without a stop; quiet: no name on the map; map: another name there; grade: you can start there, and how hard it is (by slope, ice and crevasses on the way to the next start);
// shot: the opening shot there: how far round it swings in degrees, how far away it begins in metres, degrees above him, and what it shows first. The last place is the finish, and stop is where he pulls up;
// fly: where the drone films him from, from there on. Each is: metres on from this place, degrees round him (0 is behind, 90 off his left, -90 off his right, 180 in front, counted from the way the route runs there, not from where he is facing), how high (0 along the snow, 1 straight above) and how many metres away.
// Never from in front: left is always his own left, so there it would look the wrong way round. From the side he is harder to steer, so behind him on hard ground
export const DESCENTS = [{
  k: 'bargiel', route: 'South side', line: 'Andrzej Bargiel’s line', short: 'Bargiel, Sept 2025', road: 'couloir', // which line in assets/routes.json
  blurb: 'Summit to Base Camp, 3,500 metres down. Nobody marks the piste. Find the way.', done: 'Base Camp',
  view: { from: -2.0, menu: [-300, 6900, 900], map: [-1500, 6300, 1000], far: 9800, hours: 15.9 }, // the start screen and the map: which way round they look from, what at, how far off, and the time of day
  places: [
    { k: 'summit', n: 'Summit', alt: 8849, x: 1948.6, z: 800.6, fly: [[0, -60, .44, 22]], say: 'Stay on the crest, heading south-east. The Kangshung Face drops away on your left, the Southwest Face on your right.',
    grade: 'black', shot: { turn: -165, far: 1700, up: 1, look: [1953, 8849, 810] } },
    { k: 'step', n: 'Hillary Step', alt: 8790, x: 1967, z: 965, minor: 1, fly: [[-60, -18, .3, 11], [50, -10, .36, 30]], say: 'Narrow, steep and buried in snow. Side-slip it.' },
    { k: 'ssummit', n: 'South Summit', quiet: 1, alt: 8749, x: 1996, z: 1151, fly: [[0, 18, .2, 20]], say: 'The ridge bends left here, down to the Balcony. Straight on is the Southwest Face, which ends in rock.',
    grade: 'black', shot: { turn: -120, far: 1300, up: 2, look: [1953, 8830, 810] } },
    { k: 'balcony', n: 'The Balcony', quiet: 1, alt: 8400, x: 2328, z: 1444, fly: [[0, 12, .24, 32], [560, 34, .14, 24]], say: 'Leave the ridge. Turn right and drop south, down the snow face to the South Col.',
    grade: 'red', shot: { turn: 150, far: 1100, up: 10, look: [1953, 8800, 810] } },
    { k: 'col', n: 'South Col, Camp 4', alt: 7906, x: 2452, z: 2420, fly: [[0, 36, .12, 16], [220, -8, .2, 46], [800, -24, .14, 16], [1250, 15, .24, 55]], say: 'The usual way goes left, over the Geneva Spur and down the Lhotse Face. The film line drops west from the tents, straight down the couloir.',
    grade: 'red', shot: { turn: -140, far: 1400, up: 12, look: [1953, 8600, 810] } },
    { k: 'schrund', n: 'Bergschrund', alt: 6900, x: 790, z: 2560, minor: 1, fly: [[0, 25, .2, 22], [900, 60, .1, 30]], say: 'A long crack runs along the foot of the face. Cross where the snow bridges it.' },
    { k: 'camp2', n: 'Camp 2', alt: 6400, x: -611, z: 1528, fly: [[40, 0, .1, 14], [700, -72, .1, 34], [1350, 14, .22, 22]], say: 'The Western Cwm. Long, gentle and crossed by crevasses. Keep your speed and read the shadows.',
    grade: 'green', shot: { turn: 120, far: 1100, up: 22, look: [1953, 8300, 1400] } },
    { k: 'camp1', n: 'Camp 1', alt: 6060, x: -2835, z: 989, fly: [[0, 8, .34, 32]], say: 'Top of the Khumbu Icefall. Start down the right side, under the West Shoulder, then work across left to the rock below Nuptse.',
    grade: 'black', shot: { turn: 160, far: 900, up: 24, look: [-3700, 5600, -200] } },
    { k: 'buttress', n: 'The rock buttress', alt: 5740, x: -3600, z: -100, minor: 1, fly: [[0, 12, .26, 24], [1400, 28, .1, 20]], say: 'Cross the snow shelf at the foot of the rock wall, then drop onto the avalanche slope beyond it.' },
    { k: 'bc', n: 'Base Camp', alt: 5364, x: -5461, z: -447, say: '', stop: [-5428, -422] }],
  date: [2025, 9, 22], zone: 5.75, // Nepal time
  basis: 'Matched to film of that day', // or: 'Worked out from satellite data and weather records'
  // clock times on the way down, as reported: on top at 15:17, below Camp 4 by 17:20, dark at Camp 2, off again at 7, Base Camp at 8:45
  times: { summit: 15.3, step: 15.45, ssummit: 15.7, balcony: 16.35, col: 17.33, schrund: 17.75, camp2: 18.05 }, morning: { camp2: 7, camp1: 7.6, buttress: 8.1, bc: 8.75 },
  weather: { ridge: .9, band: .35, between: ['col', 'schrund'], passing: .72, morning: .28, sea: [6350, 5350] }, // cloud, 0 to 1: just below the summit ridge, between two places, drifting through, and the next morning; then the top of the cloud in the valleys, afternoon and morning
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
    crust: { // a thin hard skin over soft snow, that breaks under a hard turn. 0 is none, 1 is nearly all. A guess: it can not be told from firm snow on the film
      heights: [[5300, 0], [5700, .10], [6300, .16], [6700, .42], [7300, .50], [7800, .40], [8050, .46], [8300, .52], [8480, .40], [8560, -.4], [8850, -.6]], // beside the Balcony and on the Lhotse Face. None on the summit ridge, where he sinks in
      line: { near: 25, keep: .75 },
    },
  },
}, {
  k: 'morrison', route: 'North face', line: 'Jim Morrison’s line', short: 'Morrison, Oct 2025', road: 'north', date: [2025, 10, 15], zone: 5.75, // the expedition's reported times are Nepal's, as far as anyone says
  basis: 'Worked out from satellite data and reports. No film matched yet',
  blurb: 'Summit to the Rongbuk Glacier, 2,760 metres down, by the Hornbein Couloir. Steep all the way.', done: 'Camp 1',
  view: { from: -2.75, menu: [700, 7300, -500], map: [600, 7100, -700], far: 7600, hours: 16.4 },
  places: [
    { k: 'summit', id: 'nsummit', n: 'Summit', alt: 8849, x: 1949, z: 800, fly: [[0, 28, .18, 20], [200, 10, .22, 26]], say: 'Leave the top on the north side. Follow the snow down to your left, to the high snowfield.',
      grade: 'black', shot: { turn: 165, far: 1700, up: 1, look: [1953, 8849, 810] } },
    { k: 'nfield', n: 'The high snowfield', alt: 8600, x: 1806, z: 569, minor: 1, say: 'The couloir starts at the bottom left corner. Everywhere else ends in cliffs.' },
    { k: 'nrope', n: 'Hornbein Couloir', alt: 8520, x: 1737, z: 528, minor: 1, fly: [[0, 30, .22, 14]], say: 'Two hundred metres of bare rock.', rope: { to: 'nfoot', text: 'Two hundred metres of bare rock. You take your skis off and go down on the rope.' } },
    { k: 'nfoot', n: 'Below the rock', map: 'Hornbein Couloir', alt: 8250, x: 1571, z: 336, fly: [[0, 0, .26, 28]], say: 'The couloir. Narrow, icy and about 48 degrees. Side-slip where you cannot turn.',
      grade: 'black', shot: { turn: -90, far: 900, up: 55, look: [1953, 8800, 810] } },
    { k: 'nmouth', n: 'Couloir mouth', quiet: 1, alt: 8000, x: 1440, z: 201, fly: [[0, -20, .24, 48], [420, 26, .12, 16]], say: 'Out of the couloir. Straight down the open face, with the rock band on your right.',
      grade: 'black', shot: { turn: -130, far: 1300, up: 12, look: [1700, 8300, 480] } },
    { k: 'nface', n: 'The open face', alt: 7370, x: 1292, z: -613, minor: 1, fly: [[0, 5, .26, 38]], say: 'Two cliffs below you. The way goes between them.' },
    { k: 'njap', n: 'Japanese Couloir', alt: 7130, x: 1297, z: -953, say: 'The gully between the two cliffs. It is the only way through to the glacier.',
      grade: 'black', shot: { turn: 140, far: 1200, up: 14, look: [1953, 8500, 700] } },
    { k: 'nschrund', n: 'Bergschrund', alt: 6530, x: 1098, z: -1573, minor: 1, fly: [[0, 25, .16, 20], [560, 36, .08, 12], [1150, -65, .1, 28]], say: 'The bottom of the face. Straight over, then let them run.' },
    { k: 'ncamp1', n: 'Camp 1', alt: 6088, x: -447, z: -1882, say: '', stop: [-480, -1890] }],
  // Set off just before 14:00, and at Camp 1 four hours and five minutes later: those two were reported. The times between are shared out by height, with an hour or so for the rope
  times: { summit: 13.92, nfield: 14.15, nrope: 14.35, nfoot: 15.2, nmouth: 15.75, nface: 16.4, njap: 16.65, nschrund: 17.35, ncamp1: 18.08 },
  weather: { ridge: 0, band: 0, passing: .3, morning: 0, sea: [5500, 5500] }, // calm and clear, after a week of wind
  snow: {
    when: [[6088, 18.08], [6530, 17.35], [7130, 16.65], [7370, 16.4], [8000, 15.75], [8250, 15.2], [8480, 14.35], [8849, 13.92]],
    soft: { // he called it abominable: scoured by a week of wind, icy, with frozen ruts up high, and better lower down. The amounts are a guess from that
      heights: [[5900, .12], [6150, .16], [6500, .34], [7100, .38], [7500, .26], [7900, .12], [8100, .04], [8450, .02], [8620, .16], [8850, .08]],
      stripped: [[8480, .3], [8000, .45], [0, .5]],
      fine: { deep: .18, thin: [8500, 8560, .1] },
    },
    ice: {
      heights: [[5900, -.5], [6300, .02], [6700, .10], [7300, .14], [7800, .20], [8020, .34], [8450, .36], [8600, .18], [8780, .06], [8850, -.1]],
      seen: .75, line: { near: 14, keep: .6 },
    },
    crust: { // more of it: a week of wind, and he found frozen ruts and breakable snow. Where exactly is a guess
      heights: [[5900, .3], [6300, .62], [6800, .74], [7080, .36], [7240, .36], [7400, .74], [7900, .70], [8100, .5], [8480, .45], [8650, .55], [8800, .2], [8850, -.1]],
      line: { near: 16, keep: .66 },
    },
  },
}];
// Which one: its name is in the page address after a #, or after a ? for the second thread
const asked = globalThis.location ? location.search + location.hash : '';
export const DAY = DESCENTS.find(d => asked.includes(d.k)) ?? DESCENTS[0], WHERE = { ...MOUNTAIN, zone: DAY.zone };
const thaw = DAY.thaw ?? thawLine(MOUNTAIN, DAY.date);
export const SNOW = { ...MOUNTAIN, glaze: [thaw, thaw + 600], ...DAY.snow }; // below the first height ice is a thin glaze, melted by day and frozen by night; above the second it is old blue glacier ice, blown bare
export const dateText = d => `${d[2]} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d[1] - 1]} ${d[0]}`;
