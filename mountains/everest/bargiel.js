// Andrzej Bargiel, 22 September 2025, by the South Col and the Khumbu Icefall. What each part means is in NEW-MOUNTAIN.md
export default {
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
};
