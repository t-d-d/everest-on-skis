// Along the knife edge of Crib Goch on foot, then down its east ridge on skis, and out along the Pyg track. What each part means is in NEW-MOUNTAIN.md
export default {
  k: 'cribgoch',
  route: 'Crib Goch',
  line: 'Crib Goch and the Pyg track',
  road: 'cribgoch',
  date: [2026, 3, 4], // only for how high the sun stands
  when: 'a white winter',
  zone: 0,
  basis: 'The ground is a laser survey, to the metre. The snow on it is made up. The crest is too rocky to ski, so he walks it',
  blurb:
    'Along the knife edge on foot, with a drop on both sides. Then skis on, straight down the ridge, and out along the walkers’ path to the pass.',
  done: 'Pen-y-Pass',
  cover: { from: 85, away: 900, up: 120, at: -120, wide: 42 }, // where its picture is taken from, and where the opening flight begins
  view: { over: { x: 2638, z: 266, alt: 921 }, from: 1.3, menu: [2350, 330, 450], map: [3400, 550, 150], far: 2700, hours: 11 },
  places: [
    {
      k: 'crest',
      radio:
        "You're on Crib Goch, with your skis on your back. This part you walk. Keep to the very top of the crest, all the way to the far end. It's a long way down on both sides.",
      n: 'Crib Goch',
      alt: 922,
      x: 2512,
      z: 343,
      foot: true, // he starts with his skis on his back
      fly: [[0, 60, 0.3, 22]],
      say: 'Walk along the very top of the crest to the far end. It is a long way down on both sides.',
      grade: 'black',
    },
    {
      k: 'east',
      radio: 'This is the east top. Skis on here. The way down is the ridge in front. Short turns, and stay on the snow between the rocks.',
      n: 'East top',
      alt: 921,
      x: 2638,
      z: 266,
      fly: [
        [0, 40, 0.14, 20],
        [170, 25, 0.2, 30],
      ],
      say: 'Skis on here. Then straight down the ridge. Short turns, on the snow between the rocks.',
      grade: 'black',
    },
    {
      k: 'moch',
      radio: "You're down on the pass. The hard part is over. Follow the Pyg track along the side of the hill, all the way round.",
      n: 'Bwlch y Moch',
      alt: 570,
      x: 3406,
      z: 266,
      fly: [
        [0, 30, 0.18, 30],
        [700, 45, 0.12, 34],
      ],
      say: 'The hard part is over. Follow the track along the hillside.',
      grade: 'green',
    },
    {
      k: 'foot',
      radio: "That's Pen-y-Pass. Down Crib Goch on skis. I would not have done that.",
      n: 'Pen-y-Pass',
      alt: 368,
      x: 4715,
      z: -115,
      say: '',
    },
  ],
  times: { crest: 10.6, east: 10.7, moch: 10.9, foot: 11.2 },
  weather: { ridge: 0, band: 0, passing: 0, morning: 0, sea: [-2e4, -2e4] },
  snow: {
    // fresh snow on everything, less where the wind blows over the crest
    when: [
      [350, 11.2],
      [923, 10.6],
    ],
    soft: {
      heights: [
        [350, 0.3],
        [700, 0.36],
        [923, 0.3],
      ],
    },
  },
};
