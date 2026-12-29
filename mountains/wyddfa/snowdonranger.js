// Down the Snowdon Ranger path, from the summit to the little station by Llyn Cwellyn. What each part means is in NEW-MOUNTAIN.md
export default {
  k: 'snowdonranger',
  route: 'Snowdon Ranger path',
  line: 'The Snowdon Ranger path',
  road: 'snowdonranger',
  date: [2026, 3, 4], // only for how high the sun stands
  when: 'a white winter',
  zone: 0,
  basis:
    'The ground, the walls and the buildings are a laser survey, to the metre. This much snow is made up, and in a real winter neither railway runs in it',
  blurb:
    'The quiet side. Down the long west shoulder above the cliffs, over the open moor, then through the fields between dry stone walls to a steam railway by the lake.',
  done: 'Llyn Cwellyn',
  cover: { from: 320, away: 2500, up: 0, at: -250, wide: 42 }, // where its picture is taken from, and where the opening flight begins
  view: { from: 1.1, menu: [-300, 300, 300], map: [-1200, 550, 350], far: 3900, hours: 15 },
  places: [
    {
      k: 'summit',
      radio: "Radio check. You're on the top of Yr Wyddfa. Follow the ridge north to the saddle, and take the way down on your left.",
      n: 'Yr Wyddfa',
      alt: 1085,
      x: 1087,
      z: 1169,
      fly: [
        [0, 30, 0.2, 24],
        [420, 45, 0.14, 32],
      ],
      say: 'North along the ridge to the saddle. The right side drops a long way.',
      grade: 'red',
    },
    {
      k: 'glas',
      minor: 1,
      radio: 'Bwlch Glas. The railway goes on ahead, and you leave it here. Turn down to the left, onto the big west shoulder.',
      n: 'Bwlch Glas',
      alt: 998,
      x: 864,
      z: 723,
      fly: [
        [0, 30, 0.2, 30],
        [500, 45, 0.14, 38],
      ],
      say: 'Down to the left, away from the railway, onto the broad shoulder.',
    },
    {
      k: 'arddu',
      radio:
        "The steep part starts here. Keep left. Over on your right are the cliffs of Clogwyn Du'r Arddu, and they drop two hundred metres.",
      n: "Clogwyn Du'r Arddu",
      alt: 788,
      x: 82,
      z: 106,
      fly: [
        [0, 32, 0.18, 32],
        [600, 45, 0.14, 40],
      ],
      say: 'The steepest part. Keep left: there are big cliffs on your right.',
      grade: 'red',
    },
    {
      k: 'brwynog',
      radio:
        "That's the steep part done. This is Bwlch Cwm Brwynog. It's nearly flat for a while now, so let them run and keep what speed you have.",
      n: 'Bwlch Cwm Brwynog',
      alt: 460,
      x: -1010,
      z: -134,
      fly: [
        [0, 35, 0.14, 36],
        [900, 45, 0.12, 40],
      ],
      say: 'Nearly flat from here. Let them run.',
      grade: 'green',
    },
    {
      k: 'fields',
      radio:
        "Walls ahead. There's a gap where the path goes through. If you miss it, look for a drift you can ski over, or stop, take your skis off and climb.",
      n: 'The fields',
      alt: 338,
      x: -2750,
      z: 287,
      fly: [
        [0, 32, 0.16, 32],
        [500, 25, 0.18, 26],
      ],
      say: 'Dry stone walls. Go through the gaps, or take your skis off and climb over.',
      grade: 'red',
    },
    {
      k: 'foot',
      radio: "Mind the train, that's the Welsh Highland Railway. And that's the station. All the way down on skis. Well done.",
      n: 'Snowdon Ranger station',
      alt: 157,
      x: -3431,
      z: 475,
      say: '',
    },
  ],
  times: { summit: 14.5, glas: 14.6, arddu: 14.8, brwynog: 15, fields: 15.3, foot: 15.5 },
  weather: { ridge: 0, band: 0, passing: 0, morning: 0, sea: [-2e4, -2e4] },
  snow: {
    // fresh snow on everything, deeper higher up, but blown hard on the open moor
    when: [
      [140, 15.5],
      [1085, 14.5],
    ],
    soft: {
      heights: [
        [140, 0.24],
        [330, 0.24],
        [380, 0.1],
        [480, 0.1],
        [560, 0.3],
        [1085, 0.4],
      ],
    },
  },
};
