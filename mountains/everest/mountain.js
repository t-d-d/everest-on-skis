// Everest: what is true of this mountain on any day. What belongs to one day on it is in the file of that descent.
// Anything left out here falls back to game/defaults.js, which also says what each part means. NEW-MOUNTAIN.md says how to find the numbers.
// Heights are in metres above the sea. x is metres east and z metres south of the middle of the map
import bargiel from './bargiel.js';
import morrison from './morrison.js';
import { camps, people } from './camps.js';

export default {
  k: 'everest',
  name: 'Everest',
  about: 'From the summit to Base Camp, or straight down the north face.',
  cover: { from: 250, away: 7000, up: -600, at: -700, wide: 34 },
  descents: [bargiel, morrison],
  lat: 27.988,
  lon: 86.92,
  top: { x: 1950, z: 800, alt: 8849 },
  wind: [0.8, 0.6], // from the west-north-west
  thaw: { warm: 6600, cold: 5200 },
  from: 4800,

  // the satellite model lies below the surveyed heights low on the mountain: [height in the game, surveyed height] at the camps
  surveyed: [
    [5200, 5305],
    [5259, 5364],
    [6052, 6060],
    [6393, 6400],
    [7894, 7906],
  ],
  peaks: [
    { n: 'Lhotse', alt: 8516, x: 2669, z: 3699 },
    { n: 'Nuptse', alt: 7864, x: -1810, z: 3099 },
    { n: 'Changtse', alt: 7543, x: 824, z: -3220, on: 'morrison' },
  ],
  map: { x: [-6500, 3500], z: [-2500, 4500] },
  plume: { x: 1953, z: 810, along: [0.15, 1], length: 260 },

  // measured from film: made by the scripts in tools/everest, laid over the satellite's ground
  measured: { ridge: true, walls: ['wall', 'face', 'east'], patches: true },

  glacier: {
    flow: { broken: [-0.785, -0.62], smooth: [-0.958, -0.287] }, // the Khumbu Icefall, and the Western Cwm
    broken: [5905, 5975], // the icefall ends here
    walls: [5930, 6000],
    ribs: { x: -3300, z: 200, w: 330, h: 200 }, // the floor of the Cwm above the icefall
    schrunds: [
      // under the couloir and the Lhotse Face
      [
        [558, 1992],
        [650, 2290],
        [790, 2600],
        [850, 2870],
        [1010, 3140],
        [1208, 3392],
      ],
    ],
    creaks: [5420, 6060],
  },

  // the valley the cloud leaves clear: the Cwm and the Khumbu
  valley: { x: 300, z: 900, clear: [3300, 9500], cloud: 4500, onMap: 4300 },

  rock: {
    // grey limestone at the summit, the Yellow Band, dark schist, pale granite lower down
    base: [0.165, 0.15, 0.14],
    beds: 0.8,
    layers: [
      { colour: [0.3, 0.27, 0.24], from: [7900, 7000], much: 0.8, patchy: true },
      { colour: [0.4, 0.315, 0.205], from: [8140, 8230], to: [8440, 8530], much: 0.85 },
      { colour: [0.175, 0.16, 0.155], above: [[0.18, 0.18, 0.165], 8050, 8250], from: [7400, 7600], on: 'first patch' }, // on film the rock beside the ridge is dark slate
      { colour: [0.36, 0.315, 0.27], from: [6000, 5800], on: 'patches' },
      { colour: [0.29, 0.255, 0.215], much: 0.85, on: 'low walls' },
      { colour: [0.225, 0.225, 0.235], from: [8500, 8600] },
      { colour: [0.25, 0.232, 0.208], on: 'ridge' },
      { colour: [0.33, 0.28, 0.22], from: [5600, 4600], much: 0.8 },
    ],
  },

  climb: { line: 'classic', places: 'bargiel' }, // the usual climbing route, and the descent whose places are its camps
  camps,
  people,
  download: 7.35e6,
  credits:
    'Terrain: High Mountain Asia 8 m DEM (D. Shean, NASA NSIDC DAAC) and Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA. Snow and rock: modified Copernicus Sentinel data 2025. Climbing route: © OpenStreetMap contributors.',
};
