// K2: what is true of this mountain on any day. All of it from the satellites and from written accounts: nothing here is measured from film.
// What each part means is in game/defaults.js, and so is everything that is left out
import bargiel2018 from './bargiel2018.js';

export default {
  k: 'k2',
  name: 'K2',
  about: 'The second highest, and steeper, by the line of the first ski descent.',
  stage: 'Early access',
  cover: { from: 160, away: 8500, up: -1500, at: -1300, wide: 34 },
  descents: [bargiel2018],
  lat: 35.8825,
  lon: 76.5133,
  top: { x: -5, z: 115, alt: 8611 },
  wind: [0.94, 0.34], // from the west
  thaw: { warm: 6400, cold: 4200 }, // eight degrees further north than Everest, but with hot, dry summers
  peaks: [{ n: 'Broad Peak', alt: 8051, x: 4790, z: 7780 }],
  glacier: {
    flow: { broken: [-0.45, 0.89], smooth: [-0.72, 0.69] }, // the Godwin-Austen Glacier runs down to Concordia in the south-west
  },
  rock: {
    // gneiss: grey-brown, darker low down
    base: [0.19, 0.17, 0.155],
    layers: [
      { colour: [0.31, 0.275, 0.235], from: [6600, 7400], much: 0.75, patchy: true },
      { colour: [0.24, 0.2, 0.17], from: [6000, 5200], much: 0.7 },
    ],
  },
  camps: [
    {
      // Camp 4, on the Shoulder
      at: 'shoulder',
      beside: [22, 10],
      tents: [
        [-5, -2, 0xe8a21c, 0.4],
        [1, 3, 0xe06a1e, 1.3],
        [7, -1, 0xe8a21c, 2.1],
        [3, -8, 0xd8dee2, 0.8],
      ],
    },
  ],
  download: 8.4e6,
  credits:
    'Terrain: Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA, and HMA 8 m DEM © D. Shean, NASA NSIDC DAAC. Snow and rock: modified Copernicus Sentinel data 2018. Inspired by the 2018 ski descent by Andrzej Bargiel, and not connected with him.',
};
