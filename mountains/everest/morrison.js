// Jim Morrison, 15 October 2025, by the north face and the Hornbein Couloir. What each part means is in NEW-MOUNTAIN.md
export default {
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
};
