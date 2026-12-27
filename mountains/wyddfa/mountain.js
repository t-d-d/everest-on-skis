// Yr Wyddfa, the highest mountain in Wales, white from the summit to Llanberis. The ground is real, measured by laser from the air. That much snow is not.
// What each part means is in game/defaults.js, and so is everything that is left out
import llanberis from './llanberis.js';
import snowdonranger from './snowdonranger.js';
import cribgoch from './cribgoch.js';

const NEVER = [2e4, 3e4], // higher than anything here
  CLEAR = [-3e4, -2e4]; // lower than anything here

export default {
  k: 'wyddfa',
  name: 'Yr Wyddfa',
  about: 'Snow down to the valley, steam trains, dry stone walls, and a knife edge on foot.',
  stage: 'Early access',
  cover: { from: 60, away: 2500, up: 50, at: -420, wide: 40 },
  descents: [llanberis, snowdonranger, cribgoch],
  lat: 53.0685,
  lon: -4.0763,
  top: { x: 1087, z: 1169, alt: 1085 },
  store: [7, -100],
  freestyle: true,
  lips: true,
  built: true, // the railways, what stands beside them, and the walls in the fields
  float: 0.85,
  surveyed: [
    [0, 0],
    [1000, 1000],
  ],
  wind: [0.8, -0.6], // from the south-west, off the sea
  thaw: { warm: 3500, cold: 900 },
  peaks: [
    { n: 'Garnedd Ugain', alt: 1065, x: 1170, z: 385 },
    { n: 'Crib Goch', alt: 923, x: 2512, z: 345, on: 'llanberis' },
    { n: 'Yr Wyddfa', alt: 1085, x: 1087, z: 1169, on: 'cribgoch' },
    { n: 'Y Lliwedd', alt: 898, x: 2359, z: 2188 },
    { n: 'Glyder Fawr', alt: 1001, x: 4298, z: -2455 },
    { n: 'Moel Eilio', alt: 726, x: -4367, z: -2095 },
  ],
  measured: { patches: true, exact: true },
  rock: {
    base: [0.15, 0.15, 0.155], // old volcanic rock, grey, with moss and lichen
    beds: 0.45,
    layers: [
      { colour: [0.13, 0.135, 0.105], from: [600, 300], much: 0.6, patchy: true },
      { colour: [0.012, 0.035, 0.055], from: [55, 45] }, // the sea: all that is not white so low down (tools/wyddfa/tweaks.py)
    ],
  },
  heights: {
    wisps: [500, 1000],
    drift: [500, 1000],
    howl: NEVER,
    flakes: NEVER,
    plumes: { least: 800, often: [900, 1100], long: [900, 1400] },
    frost: NEVER,
    glare: NEVER,
  },
  tint: { haze: CLEAR, low: CLEAR, walls: CLEAR },
  trees: NEVER, // none so close together that the ground is painted as forest
  woods: { on: 'snowdonranger' }, // but those that stand in the valley are there one by one
  flags: [0xf2f2ee, 0x1f8a48, 0xc8202a], // white, green and red, as the flag of Wales
  settings: {
    soft: { patches: [0.35, 0.22], tips: { lean: 0.5, brake: 0.4, run: 0.45 } },
    speed: { chatter: 13, hop: 23, wild: 42 },
  },
  phrases: { steep: 'It steepens below you. Pick your line.', roll: 'Rollover below. Hop off the edge of it, if you like.' },
  download: 10e6,
  credits:
    'Terrain: 1 m LiDAR 2020 to 2023, Welsh Government. Contains public sector information licensed under the Open Government Licence v3.0. Further off: Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA. Paths, railways, buildings, water, woods and names: © OpenStreetMap contributors.',
};
