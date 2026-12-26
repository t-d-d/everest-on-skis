// Down the Llanberis path, from the summit to the edge of the village. What each part means is in NEW-MOUNTAIN.md
export default {
  k: 'llanberis',
  route: 'Llanberis path',
  line: 'The Llanberis path',
  stage: 'Early access', // shown beside it on the start screen
  road: 'llanberis',
  date: [2026, 3, 4], // only for how high the sun stands
  when: 'a white winter',
  zone: 0,
  basis: 'The ground is a laser survey, to the metre. This much snow is made up, and in a real winter no train gets to the top',
  blurb:
    'Snow all the way from the highest top in Wales to Llanberis, six and a half kilometres down the walkers’ path, with steam trains on the railway beside it.',
  done: 'Llanberis',
  view: { from: -2.2, menu: [700, 60, 200], map: [-200, 500, -1300], far: 4300, hours: 14.4 },
  places: [
    {
      k: 'summit',
      radio: "Radio check. You're on the top of Yr Wyddfa, the highest point in Wales. Follow the ridge north, down to the saddle.",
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
      radio: 'Bwlch Glas. Bear left here, below the next top. The slope on your left runs out over cliffs, so stay up on the path.',
      n: 'Bwlch Glas',
      alt: 998,
      x: 868,
      z: 699,
      fly: [
        [0, 28, 0.2, 30],
        [500, 40, 0.16, 36],
      ],
      say: 'Round to the left, below the next top. Stay up on the path: the slope on your left ends in cliffs.',
    },
    {
      k: 'clogwyn',
      radio: "This is Clogwyn. Go under the railway bridge. Then it's the steepest part of the path, and after that it's wide open.",
      n: 'Clogwyn',
      alt: 778,
      x: 876,
      z: -482,
      fly: [
        [0, 30, 0.18, 32],
        [700, 45, 0.12, 38],
      ],
      say: 'Under the railway bridge, then the steepest part of the path.',
      grade: 'red',
    },
    {
      k: 'halfway',
      radio: 'Halfway House. Easy from here. Let them run, and hop off anything you like. Lower down you go back under the railway.',
      n: 'Halfway House',
      alt: 480,
      x: -240,
      z: -1838,
      fly: [
        [0, 35, 0.14, 34],
        [900, 50, 0.1, 40],
        [1900, 25, 0.18, 30],
      ],
      say: 'Easy from here. Let them run.',
      grade: 'green',
    },
    {
      k: 'gate',
      minor: 1,
      radio: 'The open hill ends here. The last bit is the lane, and the lane is steep. Watch your speed.',
      n: 'The lane',
      alt: 330,
      x: -1431,
      z: -2939,
      say: 'The last bit is the lane, and it is steep.',
    },
    {
      k: 'foot',
      radio: "That's Llanberis. All the way down on skis. Time for a mug of tea.",
      n: 'Llanberis',
      alt: 118,
      x: -1899,
      z: -3864,
      say: '',
    },
  ],
  times: { summit: 14, glas: 14.1, clogwyn: 14.3, halfway: 14.6, gate: 14.9, foot: 15 },
  weather: { ridge: 0, band: 0, passing: 0, morning: 0, sea: [-2e4, -2e4] },
  snow: {
    // fresh snow on everything, deeper higher up
    when: [
      [100, 15],
      [1085, 14],
    ],
    soft: {
      heights: [
        [100, 0.26],
        [600, 0.33],
        [1085, 0.4],
      ],
    },
  },
};
