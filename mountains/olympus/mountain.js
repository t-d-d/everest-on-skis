// Olympus Mons, on Mars: the cliffs at the north-west edge of the biggest volcano there is. The ground is real, measured from orbit. What the dust is like to ski is made up.
// What each part means is in game/defaults.js, and so is everything that is left out
import olympus from './olympus.js';

const NEVER = [2e5, 3e5]; // higher than anything here

export default {
  k: 'olympus',
  name: 'Olympus Mons',
  descents: [olympus],
  lat: 21.8163,
  lon: -137.5909,
  top: { x: 5700, z: 4640, alt: 6141 }, // the edge of the cliffs. The summit is 300 km further on, and as good as level from here
  from: -5000,
  store: [5, -3000],
  world: {
    gravity: 3.71,
    hold: 6.8, // a little better than it should be, so that he can still turn
    air: 0.15,
    dust: [0.44, 0.226, 0.142],
    sky: { up: [0.26, 0.17, 0.115], edge: [0.62, 0.43, 0.3], low: [0.42, 0.55, 0.72], sun: [1, 0.86, 0.7], haze: 1.5 },
    suit: true,
  },
  freestyle: true,
  surveyed: [[0, 0]],
  wind: [0.8, 0.6],
  thaw: { warm: -2e4, cold: -2e4 },
  rock: {
    base: [0.12, 0.068, 0.052],
    layers: [
      { colour: [0.2, 0.095, 0.062], from: [3800, 5600], much: 0.8, patchy: true },
      { colour: [0.09, 0.062, 0.052], from: [3000, 1500], much: 0.6, patchy: true },
    ],
  },
  heights: {
    wisps: [-6000, 5000],
    drift: [-6000, 5000],
    howl: NEVER,
    flakes: NEVER,
    plumes: { least: 1e5, often: NEVER, long: NEVER },
    frost: NEVER,
    glare: NEVER,
  },
  tint: { haze: [-3e4, -2e4], low: [-3e4, -2e4], walls: [-3e4, -2e4] },
  trees: NEVER,
  settings: {
    soft: { patches: [0.45, 0.25], tips: { lean: 1.3, brake: 1, run: 1.3 } },
    air: { from: 1e5, to: 2e5 },
  },
  phrases: {
    soft: 'Deeper dust ahead of you. Keep your speed down.',
    rest: 'Check your air. Go when you are ready.',
  },
  download: 4.2e6,
  credits:
    'Terrain: height models from the Context Camera on Mars Reconnaissance Orbiter, NASA/JPL/MSSS and USGS, and further off the HRSC and MOLA blend, ESA/DLR/FU Berlin, NASA and USGS.',
};
