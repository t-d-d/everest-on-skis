// Off the top of the Brévent, down Charles Bozon to Planpraz, and over the rolls of the Combe Vioz to the lifts. What each part means is in NEW-MOUNTAIN.md
export default {
  k: 'brevent',
  route: 'Freestyle',
  line: 'Charles Bozon and the Combe Vioz',
  stage: 'Early access', // shown beside it on the start screen
  road: 'brevent',
  date: [2025, 3, 4], // only for how high the sun stands
  when: 'a powder day',
  zone: 1,
  basis: 'The ground is a laser survey, to the metre. Its bumps are made bigger, and he floats a little',
  blurb: 'Fresh snow, Mont Blanc across the valley, and jumps all the way down. Hop off the lips, and flick in the air for tricks.',
  done: 'The lifts',
  view: { from: 2.8, menu: [-1900, 2150, -4500], map: [-1950, 2100, -4550], far: 1900, hours: 9.6 },
  places: [
    {
      k: 'summit',
      radio:
        "Morning. You're on top of the Brévent, and there's nobody else up here. Go left along the ridge, round the back, and drop in through the gap.",
      n: 'The Brévent',
      alt: 2525,
      x: -2822,
      z: -4080,
      fly: [[0, 25, 0.24, 22]],
      say: 'Along the ridge, round the back of it, then through the gap into the bowl.',
      grade: 'black',
    },
    {
      k: 'bozon',
      radio: 'This is Charles Bozon. Let them run, and watch for the lips on the left. Big landings under all of them.',
      n: 'Charles Bozon',
      alt: 2335,
      x: -2600,
      z: -4308,
      fly: [
        [0, 30, 0.12, 24],
        [330, 50, 0.1, 30],
      ],
      say: 'Wide open. The best take-offs are the edges at the bottom of the snowfield.',
      grade: 'red',
    },
    {
      k: 'planpraz',
      radio:
        'Planpraz. Keep your speed over the flat, because the Combe Vioz comes next, roll after roll of it. At the end, stay left of the gullies.',
      n: 'Planpraz',
      alt: 2077,
      x: -1950,
      z: -4505,
      fly: [
        [0, 25, 0.16, 26],
        [330, 38, 0.1, 22],
        [640, 24, 0.16, 28],
      ],
      say: 'Skis straight over the flat, then roll after roll. Stay left of the gullies at the end.',
      grade: 'green',
    },
    {
      k: 'foot',
      radio: "That's the lifts. Top to bottom. Want to go again?",
      n: 'The lifts',
      alt: 1809,
      x: -1090,
      z: -4953,
      say: '',
    },
  ],
  times: { summit: 9.5, bozon: 9.6, planpraz: 9.7, foot: 9.8 },
  weather: { ridge: 0, band: 0, passing: 0, morning: 0, sea: [1450, 1450] },
  snow: {
    // fresh snow on everything, and no ice or crust under it
    when: [
      [1800, 9.8],
      [2525, 9.5],
    ],
    soft: {
      heights: [
        [1300, 0.36],
        [2600, 0.42],
        [4800, 0.5],
      ],
    },
  },
};
