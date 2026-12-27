// Mount Vinson: what is true of this mountain on any day. A white mountain under a sun that never sets
// What each part means is in game/defaults.js, and so is everything that is left out
import branscomb from './branscomb.js';

export default {
  k: 'vinson',
  name: 'Mount Vinson',
  about: 'The top of Antarctica, in the evening sun that never sets.',
  stage: 'Early access',
  cover: { from: 265, away: 5200, up: -700, at: -900, wide: 40 },
  descents: [branscomb],
  lat: -78.5254,
  lon: -85.6171,
  top: { x: 2706, z: 378, alt: 4892 },
  wind: [0.2, -0.98], // off the polar plateau, from the south
  thaw: { warm: -1500, cold: -2500 }, // nothing ever melts here
  peaks: [
    { n: 'Mount Shinn', alt: 4660, x: 367, z: -6128 },
    { n: 'Galicia Peak', alt: 4480, x: 910, z: -1615 },
  ],
  measured: { patches: true }, // tools/vinson/run.py
  quiet: 1,
  halo: 1,
  ridges: 1,
  gold: 1,
  blue: 1,
  tint: { haze: [0, 1], low: [0, 1], walls: [0, 1] }, // none of the green of Everest's lower slopes
  heights: { howl: [3500, 5300], glare: [1800, 2600], glareEnds: [31000, 30000] }, // still at the camps, a breeze on the top
  rock: {
    // quartzite, tan and brown, with greenish and red-brown beds, standing on edge
    base: [0.2, 0.158, 0.122],
    beds: 0.35,
    layers: [
      { colour: [0.27, 0.2, 0.14], from: [2400, 3400], much: 0.7, patchy: true },
      { colour: [0.15, 0.14, 0.11], from: [3900, 4400], much: 0.6 },
    ],
  },
  camps: [
    {
      at: 'highcamp',
      beside: [30, 21],
      walls: 0.95,
      sledges: [[-1, 9, 0.5]],
      tents: [
        [-5, -2, 0xe8a21c, 0.4],
        [2, 4, 0xe06a1e, 1.3],
        [9, -1, 0xe8a21c, 2.1],
      ],
    },
    {
      at: 'lowcamp', // clear of the way in, to the right of it
      walls: 0.95,
      sledges: [
        [-23, -4, 1.2],
        [-15, -5, 1.5],
        [-13.5, -4.4, 1.35],
      ],
      tents: [
        [-28, -15, 0xe8a21c, 0.4],
        [-20, -10, 0xe06a1e, 1.3],
        [-12, -16, 0xe8a21c, 2.1],
        [-6, -9, 0xd02c2c, 0.8],
      ],
    },
  ],
  flags: null, // no prayer flags here
  ropes: [{ from: ['highcamp', 130], to: ['foot', -40], beside: 16 }], // fixed up this slope every season since 2006
  people: {
    trail: null,
    who: [
      { suit: 'red', from: ['bowl', 500], pace: -0.4, to: ['summit', 90], beside: 7 },
      { suit: 'blue', from: ['bowl', 512], pace: -0.4, to: ['summit', 100], beside: 7 },
      { suit: 'yellow', from: ['highcamp', 620], pace: -0.3, to: ['highcamp', 40], beside: 16.6 },
      { suit: 'red', from: ['highcamp', 650], pace: -0.3, to: ['highcamp', 50], beside: 16.6 },
      { suit: 'orange', from: ['highcamp', 690], pace: -0.3, to: ['highcamp', 60], beside: 16.6 },
      { at: 'highcamp', suit: 'yellow', x: -1, z: -5, face: 2.6 },
      { at: 'highcamp', suit: 'blue', x: -3, z: -6.4, face: 1.1 },
      { at: 'highcamp', suit: 'dark', x: 6, z: -6, face: 0.4, job: 'work' },
      { at: 'lowcamp', suit: 'orange', x: -19, z: -17, face: 2.2 },
      { at: 'lowcamp', suit: 'red', x: -20.6, z: -18, face: 0.9 },
    ],
  },
  download: 5.8e6,
  credits:
    'Terrain: REMA, the Reference Elevation Model of Antarctica, by the Byrd Polar and Climate Research Center and the Polar Geospatial Center under NSF-OPP awards 1043681, 1542736, 1543501, 1559691, 1810976 and 2129685 (CC BY 4.0), and Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA. Snow and rock: modified Copernicus Sentinel data 2021. Route: © OpenStreetMap contributors.',
};
