// The normal route, as climbers go up it: from the summit down the glacier behind the west face to High Camp, down the slope of the fixed ropes, and out to Low Camp. What each part means is in NEW-MOUNTAIN.md
// The way is OpenStreetMap's. No account of anybody skiing it has been used, so the snow is a guess: hard and carved by the wind
export default {
  k: 'branscomb',
  route: 'Branscomb Glacier',
  line: 'The normal route',
  road: 'branscomb',
  date: [2026, 11, 20],
  when: 'a summer evening',
  zone: -3, // the camps keep Chile's time. The sun never sets from November to January, and is lowest at a quarter to three at night. At this hour it stands in the west, and there is not a shadow on the way down: later the whole upper half lies in the shade
  basis:
    'The ground is a satellite survey, finest on the steep slope and the top, and the way down is the climbers’ normal route. The snow is a guess: hard, and carved by the wind',
  blurb: 'Summit to Low Camp, 2,100 metres down, late in the evening, in full sun.',
  done: 'Low Camp',
  crowd: 'small',
  view: { from: -1.95, menu: [900, 3700, -1300], map: [700, 3700, -1200], far: 7500, hours: 23 },
  places: [
    {
      k: 'summit',
      n: 'Summit',
      alt: 4892,
      x: 2692,
      z: 380,
      radio:
        "You're on top of Antarctica. It's half past eight at night, and the sun isn't going anywhere. Follow the ridge east, then turn down to the left.",
      say: 'East along the ridge, then left, down onto the glacier.',
      grade: 'red',
      fly: [
        [0, 30, 0.2, 24],
        [700, 45, 0.14, 40],
      ],
    },
    {
      k: 'bowl',
      n: 'The upper glacier',
      alt: 4240,
      x: 1972,
      z: -907,
      minor: 1,
      radio: 'Lovely and open here. Let them run.',
      say: 'Open and easy. Let them run.',
      fly: [[0, 70, 0.1, 30]],
    },
    {
      k: 'highcamp',
      n: 'High Camp',
      alt: 3870,
      x: 620,
      z: -2880,
      radio: 'High Camp. The edge is just ahead. A thousand metres of slope below it, down the side of the west face.',
      say: 'Over the edge ahead: a thousand metres of slope beside the west face.',
      grade: 'black',
      fly: [
        [0, -30, 0.16, 36],
        [500, 20, 0.22, 44],
      ],
    },
    {
      k: 'foot',
      n: 'Foot of the slope',
      alt: 3230,
      x: -768,
      z: -3331,
      minor: 1,
      radio: 'The steep part is over. Look left: that is the west face.',
      say: 'The steep part is over. The west face is on your left.',
      fly: [[0, 40, 0.12, 40]],
    },
    { k: 'lowcamp', n: 'Low Camp', alt: 2790, x: -1767, z: -2572, radio: "That's Low Camp. Soup's on. Mind the sunburn.", say: '' },
  ],
  times: { summit: 20.5, bowl: 20.8, highcamp: 21.2, foot: 21.7, lowcamp: 22 },
  weather: { ridge: 0, top: 4600, until: [500, 900], band: 0, between: ['bowl', 'highcamp'], passing: 0, morning: 0, sea: [0, 0] },
  snow: {
    when: [
      [2790, 22],
      [3230, 21.7],
      [3870, 21.2],
      [4240, 20.8],
      [4892, 20.5],
    ],
    soft: {
      heights: [
        [2700, 0.3],
        [3300, 0.4],
        [3800, 0.2],
        [4300, 0.12],
        [4892, 0.05],
      ],
      stripped: [
        [4892, 0.6],
        [0, 0.5],
      ],
    },
    ice: {
      heights: [
        [2700, 0.1],
        [3300, 0.12],
        [3900, 0.2],
        [4300, 0.12],
        [4892, 0.2],
      ],
      seen: 0.75,
      line: { near: 24, keep: 0.3 },
    },
  },
};
