// The camps on Everest, and who is there. game/camps.js and game/people.js say what each part means
const RED = [0xc8261c, 0xd4301f, 0xb8231b],
  YELLOW = 0xe8a21c,
  ORANGE = 0xe06a1e,
  WHITE = 0xd8dee2,
  BLUE = 0x2f74b8;

export const camps = [
  {
    // Camp 4
    at: 'col',
    beside: [26, 12],
    tents: [
      [-4, -1, RED[0], 0.4],
      [1, 3, RED[1], 1.2],
      [6, -2, RED[2], 2],
    ],
  },
  {
    at: 'camp2',
    tents: [
      [12.0, -24, 0xd5dde2, 0, 1.8],
      [18.5, -24, 0xe2a81f, 1, 1],
      [25.0, -24, 0xe2a81f, 2, 1],
      [12.0, -31, 0xe2a81f, 3, 1],
      [18.5, -31, 0xd5dde2, 4, 1.8],
      [25.0, -31, 0xe2a81f, 5, 1],
      [12.0, -38, 0xe2a81f, 6, 1],
      [18.5, -38, 0xe2a81f, 7, 1],
      [25.0, -38, 0xd5dde2, 8, 1.8],
    ],
    mess: [18, -23, 0.5],
    flags: [[[11, -28], [26, -10], 2.4, 34]],
  },
  {
    // Base Camp
    at: [-5505, -470],
    village: { tents: 34, colours: [YELLOW, YELLOW, ORANGE, WHITE, BLUE] },
    flags: [
      [[15, -10], [35, 40], 3.4, 60],
      [[15, -10], [-25, 30], 3.4, 60],
    ],
  },
  {
    at: 'camp1',
    beside: [34, 10],
    tents: [
      [-6, -4, YELLOW, 0.3],
      [0, -5, YELLOW, 0.9],
      [6, -1, ORANGE, 1.7],
      [-2, 7, YELLOW, 2.4],
      [7, 7, WHITE, 0],
    ],
  },
  {
    // Camp 3, dug into the Lhotse Face
    at: [1224, 2934],
    tents: [
      [0, 0, ORANGE, 0.2, 0.95],
      [5, 4, ORANGE, 0.9, 0.95],
      [-6, 3, ORANGE, 1.4, 0.95],
    ],
  },
  {
    // the summit
    at: [1951.2, 797.6],
    flags: [
      [[0, 0], [-5.8, -0.8], 0.7, 16],
      [[0, 0], [0.1, -5], 0.7, 14],
    ],
  },
];

export const people = {
  trail: ['col', -20], // boot prints in the snow from the summit to the tents
  who: [
    // afternoon: the summit has emptied. Dawa follows the skier down on foot; two stragglers are on their way to the tents; a pair head for Camp 3
    {
      suit: 'gold',
      when: 'day',
      from: ['summit', 0],
      pace: 0.55,
      to: ['col', -25],
      follows: ['col', 400],
      said: { clip: 'dawa', above: 8300 },
    },
    { suit: 'dark', when: 'day', from: ['balcony', 330], pace: 0.42, to: ['col', -18], inTrail: true },
    { suit: 'orange', when: 'day', from: ['balcony', 372], pace: 0.42, to: ['col', -14], inTrail: true },
    { suit: 'red', when: 'day', from: ['col', 420], pace: 0.5 },
    { suit: 'blue', when: 'day', from: ['col', 455], pace: 0.5 },
    { at: 'col', suit: 'red', when: 'day', x: -7, z: 2, face: 2.2 },
    { at: 'col', suit: 'red', when: 'day', x: -9, z: -3, face: 1.2 },
    { at: 'col', suit: 'orange', when: 'day', x: -2, z: 5, face: -0.6, pack: true },
    { at: 'col', suit: 'red', when: 'day', x: 2, z: -2, face: 3 },
    { at: 'col', suit: 'dark', when: 'day', x: -1, z: -6, face: 2.4, job: 'work' },
    { at: 'col', suit: 'red', when: 'day', x: 7, z: 2, face: -2 },
    // morning: loads went up through the icefall in the dark, so those teams are now arriving at Camp 1 and in the Cwm; others are on the way down
    { suit: 'orange', when: 'morning', from: ['camp2', 210], pace: 0.8 },
    { suit: 'red', when: 'morning', from: ['camp1', -330], pace: -0.6, to: ['camp2', -40] },
    { suit: 'yellow', when: 'morning', from: ['camp1', -345], pace: -0.6, to: ['camp2', -40] },
    { suit: 'blue', when: 'morning', from: ['camp1', -372], pace: -0.6, to: ['camp2', -40] },
    { suit: 'dark', when: 'morning', from: ['camp1', 130], pace: -0.45, to: ['camp2', -40] },
    { suit: 'red', when: 'morning', from: ['camp1', 152], pace: -0.45, to: ['camp2', -40] },
    { suit: 'orange', when: 'morning', from: ['camp1', 640], pace: 0.5 },
    { suit: 'blue', when: 'morning', from: ['camp1', 668], pace: 0.5 },
    { suit: 'yellow', when: 'morning', from: ['bc', -420], pace: 0.7 },
    { at: 'camp2', suit: 'orange', x: 15, z: -14, face: 2.6 },
    { at: 'camp2', suit: 'red', x: 18, z: -17, face: -1.2, sit: true },
    { at: 'camp2', suit: 'blue', x: 11, z: -18, face: 1.4 },
    { at: 'camp2', suit: 'dark', x: 22, z: -9, face: 0.4, job: 'work' },
    { at: 'camp1', suit: 'yellow', when: 'morning', x: -3, z: -1, face: 2 },
    { at: 'camp1', suit: 'red', when: 'morning', x: 1, z: 4, face: -1, job: 'work' },
  ],
};
