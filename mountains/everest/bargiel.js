// Andrzej Bargiel, 22 September 2025, by the South Col and the Khumbu Icefall. What each part means is in NEW-MOUNTAIN.md
export default {
  k: 'bargiel',
  route: 'South side',
  line: 'Andrzej Bargiel’s line',
  road: 'couloir', // which line in ground/routes.json
  blurb: 'Summit to Base Camp, 3,500 metres down. Nobody marks the piste. Find the way.',
  done: 'Base Camp',
  view: { from: -2.0, menu: [-300, 6900, 900], map: [-1500, 6300, 1000], far: 9800, hours: 15.9 }, // the start screen and the map: which way round they look from, what at, how far off, and the time of day
  places: [
    {
      k: 'summit',
      radio: 'Radio check. I have you on the summit. Follow the crest south east. Cornices on your left, so stay off the edge.',
      n: 'Summit',
      alt: 8849,
      x: 1948.6,
      z: 800.6,
      fly: [[0, -60, 0.44, 22]],
      say: 'Stay on the crest, heading south-east. The Kangshung Face drops away on your left, the Southwest Face on your right.',
      grade: 'black',
      shot: { turn: -165, far: 1700, up: 1, look: [1953, 8849, 810] },
    },
    {
      k: 'step',
      radio: "Hillary Step below you. It's narrow. Side-slip it, nice and slow.",
      n: 'Hillary Step',
      alt: 8790,
      x: 1967,
      z: 965,
      minor: 1,
      fly: [
        [-60, -18, 0.3, 11],
        [50, -10, 0.36, 30],
      ],
      say: 'Narrow, steep and buried in snow. Side-slip it.',
    },
    {
      k: 'ssummit',
      radio: 'South Summit. The ridge bends left from here. Follow it down to the Balcony.',
      n: 'South Summit',
      quiet: 1,
      alt: 8749,
      x: 1996,
      z: 1151,
      fly: [[0, 18, 0.2, 20]],
      say: 'The ridge bends left here, down to the Balcony. Straight on is the Southwest Face, which ends in rock.',
      grade: 'black',
      shot: { turn: -120, far: 1300, up: 2, look: [1953, 8830, 810] },
    },
    {
      k: 'balcony',
      radio: "That's the Balcony. Leave the ridge here. Turn right, and drop down the snow face to the Col.",
      n: 'The Balcony',
      quiet: 1,
      alt: 8400,
      x: 2328,
      z: 1444,
      fly: [
        [0, 12, 0.24, 32],
        [560, 34, 0.14, 24],
      ],
      say: 'Leave the ridge. Turn right and drop south, down the snow face to the South Col.',
      grade: 'red',
      shot: { turn: 150, far: 1100, up: 10, look: [1953, 8800, 810] },
    },
    {
      k: 'col',
      radio: "South Col. We want the couloir on the west side. Skier's right of the Geneva Spur.",
      n: 'South Col, Camp 4',
      alt: 7906,
      x: 2452,
      z: 2420,
      fly: [
        [0, 36, 0.12, 16],
        [220, -8, 0.2, 46],
        [800, -24, 0.14, 16],
        [1250, 15, 0.24, 55],
      ],
      say: 'The usual way goes left, over the Geneva Spur and down the Lhotse Face. The film line drops west from the tents, straight down the couloir.',
      grade: 'red',
      shot: { turn: -140, far: 1400, up: 12, look: [1953, 8600, 810] },
    },
    {
      k: 'schrund',
      radio: "Bergschrund below, at the foot of the couloir. There's one good snow bridge. I'll talk you onto it.",
      n: 'Bergschrund',
      alt: 6730,
      x: 790,
      z: 2560,
      minor: 1,
      fly: [
        [0, 25, 0.2, 22],
        [900, 60, 0.1, 30],
      ],
      say: 'A long crack runs along the foot of the face. Cross where the snow bridges it.',
    },
    {
      k: 'camp2',
      radio: "Morning. It froze hard overnight. Let's go, before the sun gets to work on it.",
      n: 'Camp 2',
      alt: 6400,
      x: -611,
      z: 1528,
      fly: [
        [40, 0, 0.1, 14],
        [700, -72, 0.1, 34],
        [1350, 14, 0.22, 22],
      ],
      asStart: 'Camp 2, morning',
      night: { n: 'Camp 2, next morning', text: 'Dark falls at Camp 2. The Icefall is only safe in the cold of the morning, so you wait.' }, // coming down in the afternoon he stops here until morning
      say: 'The Western Cwm. Long, gentle and crossed by crevasses. Keep your speed and read the shadows.',
      grade: 'green',
      shot: { turn: 120, far: 1100, up: 22, look: [1953, 8300, 1400] },
    },
    {
      k: 'camp1',
      radio:
        'Stop, and listen. The way we planned has collapsed. Start down the right side, then work across left, to the rock under Nuptse.',
      n: 'Camp 1',
      alt: 6060,
      x: -2835,
      z: 989,
      fly: [[0, 8, 0.34, 32]],
      rumble: true, // ice falling somewhere as he comes to it
      say: 'Top of the Khumbu Icefall. Start down the right side, under the West Shoulder, then work across left to the rock below Nuptse.',
      grade: 'black',
      shot: { turn: 160, far: 900, up: 24, look: [-3700, 5600, -200] },
    },
    {
      k: 'buttress',
      radio: 'Rock wall on your left. Cross the snow shelf at its foot, then drop onto the avalanche slope.',
      n: 'The rock buttress',
      alt: 5740,
      x: -3600,
      z: -100,
      minor: 1,
      fly: [
        [0, 12, 0.26, 24],
        [1400, 28, 0.1, 20],
      ],
      say: 'Cross the snow shelf at the foot of the rock wall, then drop onto the avalanche slope beyond it.',
    },
    {
      k: 'bc',
      radio: "That's it. You're down. You're actually down.",
      n: 'Base Camp',
      alt: 5364,
      x: -5461,
      z: -447,
      say: '',
      stop: [-5428, -422],
    },
  ],
  date: [2025, 9, 22],
  zone: 5.75, // Nepal time
  basis: 'Matched to film of that day', // or: 'Worked out from satellite data and weather records'
  film: { name: 'I Skied Down Mount Everest', by: 'Red Bull', at: 'https://www.youtube.com/watch?v=cjZvFY6__qw' },
  // clock times on the way down, as reported: on top at 15:17, below Camp 4 by 17:20, dark at Camp 2, off again at 7, Base Camp at 8:45
  times: { summit: 15.3, step: 15.45, ssummit: 15.7, balcony: 16.35, col: 17.33, schrund: 17.75, camp2: 18.05 },
  morning: { camp2: 7, camp1: 7.6, buttress: 8.1, bc: 8.75 },
  weather: {
    ridge: 0.9,
    top: 7930,
    until: [330, 640],
    band: 0.35,
    between: ['col', 'schrund'],
    passing: 0.72,
    morning: 0.28,
    sea: [6350, 5350],
  }, // cloud, 0 to 1: just below the summit ridge (up to the height top, and gone by so many metres down the line), between two places, drifting through, and the next morning; then the top of the cloud in the valleys, afternoon and morning
  snow: {
    when: [
      [5250, 8.75],
      [5740, 8.1],
      [6060, 7.6],
      [6400, 7],
      [6500, 18],
      [6900, 17.75],
      [7906, 17.33],
      [8400, 16.35],
      [8849, 15.3],
    ], // the time he is at each height, for how much sun the snow has had
    soft: {
      // deep soft snow. 0 is none, 1 is as deep as it gets. Lists of [height, amount] are joined with straight lines
      heights: [
        [4900, -0.6],
        [5380, -0.6],
        [5480, 0.12],
        [5900, 0.22],
        [6350, 0.42],
        [6800, 0.42],
        [7300, 0.4],
        [7820, 0.28],
        [7950, 0.02],
        [8080, 0.24],
        [8250, 0.5],
        [8420, 0.66],
        [8600, 0.84],
        [8760, 0.8],
        [8850, 0.72],
      ], // as filmed: most on the summit ridge and around the Balcony, blown off at the South Col, trodden firm at Base Camp
      stripped: [
        [8480, 0.06],
        [8150, 0.25],
        [0, 0.5],
      ], // above each height, the most that the wind takes off a bulge. On film the high crest keeps its snow
      fine: { deep: 0.66, thin: [8500, 8560, 0.2] }, // the summit ridge, which has its own measured shape: deep all along, a little less below the South Summit
    },
    ice: {
      // bare ice. 0 is none, 1 is nearly all ice
      heights: [
        [5300, -0.6],
        [5450, 0.34],
        [5900, 0.4],
        [6050, 0.28],
        [6450, 0.26],
        [6750, 0.3],
        [7300, 0.3],
        [7750, 0.26],
        [7930, 0.42],
        [8060, 0.3],
        [8250, 0.1],
        [8420, -0.4],
        [8850, -0.6],
      ], // most on the wind-blown South Col and the Lhotse Face, none on the summit ridge or around the Balcony
      seen: 0.75, // how far to trust the satellite (ground/near_i.webp)
      line: { near: 25, keep: 0.62 }, // within so many metres of the way down there is less, so that there is always a way round
    },
    crust: {
      // a thin hard skin over soft snow, that breaks under a hard turn. 0 is none, 1 is nearly all. A guess: it can not be told from firm snow on the film
      heights: [
        [5300, 0],
        [5700, 0.1],
        [6300, 0.16],
        [6700, 0.42],
        [7300, 0.5],
        [7800, 0.4],
        [8050, 0.46],
        [8300, 0.52],
        [8480, 0.4],
        [8560, -0.4],
        [8850, -0.6],
      ], // beside the Balcony and on the Lhotse Face. None on the summit ridge, where he sinks in
      line: { near: 25, keep: 0.75 },
    },
  },
};
