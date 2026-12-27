// Mount Vinson: what is true of this mountain on any day. A LOOK TEST so far: is a white mountain under a sun that never sets worth building in full?
// What each part means is in game/defaults.js, and so is everything that is left out
import branscomb from './branscomb.js';

export default {
  k: 'vinson',
  name: 'Mount Vinson',
  about: 'The highest mountain in Antarctica, late in the evening, in the sun.',
  stage: 'Look test',
  hidden: true,
  cover: { from: 265, away: 5200, up: -700, at: -900, wide: 40 },
  descents: [branscomb],
  lat: -78.5254,
  lon: -85.6171,
  top: { x: 2692, z: 380, alt: 4892 },
  wind: [0.2, -0.98], // off the polar plateau, from the south
  thaw: { warm: -1500, cold: -2500 }, // nothing ever melts here
  peaks: [
    { n: 'Mount Shinn', alt: 4660, x: 367, z: -6128 },
    { n: 'Branscomb Peak', alt: 4520, x: 910, z: -1615 },
  ],
  halo: 1,
  ridges: 1,
  gold: 1,
  blue: 1,
  tint: { haze: [0, 1], low: [0, 1], walls: [0, 1] }, // none of the green of Everest's lower slopes
  heights: { glare: [1800, 2600], glareEnds: [31000, 30000] },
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
      beside: [26, 14],
      tents: [
        [-5, -2, 0xe8a21c, 0.4],
        [2, 4, 0xe06a1e, 1.3],
        [9, -1, 0xe8a21c, 2.1],
      ],
    },
    {
      at: 'lowcamp',
      beside: [18, 24],
      tents: [
        [-8, -2, 0xe8a21c, 0.4],
        [0, 3, 0xe06a1e, 1.3],
        [8, -2, 0xe8a21c, 2.1],
        [15, 5, 0xd02c2c, 0.8],
      ],
    },
  ],
  download: 5.4e6,
  credits:
    'Terrain: REMA, the Reference Elevation Model of Antarctica, by the Byrd Polar and Climate Research Center and the Polar Geospatial Center under NSF-OPP awards 1043681, 1542736, 1543501, 1559691, 1810976 and 2129685 (CC BY 4.0), and Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA. Snow and rock: modified Copernicus Sentinel data 2021. Route: © OpenStreetMap contributors.',
};
