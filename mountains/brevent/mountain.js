// The Brévent, above Chamonix, with Mont Blanc across the valley: a mountain to play on. The ground is real, measured by laser from the air, and then its lips and rolls were made bigger.
// What each part means is in game/defaults.js, and so is everything that is left out
import brevent from './brevent.js';

const NEVER = [2e4, 3e4], // higher than anything here
  CLEAR = [-3e4, -2e4]; // lower than anything here

export default {
  k: 'brevent',
  name: 'Brévent',
  about: 'Fresh snow above Chamonix: pistes, trees, big jumps and tricks.',
  stage: 'Early access',
  cover: { from: 345, away: 1500, up: 300, at: -50, wide: 45 },
  descents: [brevent],
  lat: 45.9339,
  lon: 6.8378,
  top: { x: -2823, z: -4067, alt: 2525 },
  from: 1300,
  freestyle: true,
  lips: true,
  float: 0.75,
  surveyed: [
    [0, 0],
    [1000, 1000],
  ],
  wind: [0.8, 0.6], // from the north-west, as after fresh snow
  thaw: { warm: 4600, cold: 1900 },
  peaks: [
    { n: 'Mont Blanc', alt: 4806, x: -999, z: 7235 },
    { n: 'Aiguille du Midi', alt: 3842, x: 860, z: 2171 },
    { n: 'Aiguille Verte', alt: 4122, x: 7452, z: -3895 },
  ],
  measured: { patches: true, exact: true },
  rock: {
    base: [0.2, 0.175, 0.155], // gneiss, brown with lichen
    layers: [{ colour: [0.03, 0.042, 0.032], from: [2050, 1800] }], // the forest, dark from up here
  },
  heights: {
    wisps: [1700, 2700],
    drift: [1700, 2700],
    howl: NEVER,
    flakes: NEVER,
    plumes: { least: 3300, often: [3500, 4800], long: [3500, 4800] },
    frost: NEVER,
    glare: NEVER,
  },
  tint: { haze: CLEAR, low: CLEAR, walls: CLEAR },
  trees: [1750, 2150],
  pistes: true,
  woods: { painted: [-2712, -5500, 600, -2600] }, // from x and z, to x and z
  built: true, // the lifts, and the restaurants and huts along them
  flags: [0xc8202a, 0xf2f2ee], // red and white, as Savoy's
  settings: {
    soft: { patches: [0.3, 0.2], tips: { lean: 0.5, brake: 0.4, run: 0.45 } }, // forgiving powder
    speed: { chatter: 13, hop: 23, wild: 42 },
  },
  phrases: { steep: 'It steepens below you. Good landing down there.', roll: 'Rollover below. Hop off the edge of it, if you like.' },
  download: 12.6e6,
  credits:
    'Terrain: LiDAR HD © IGN, Licence Ouverte 2.0, made bumpier here. Lifts and buildings: BD TOPO © IGN, Licence Ouverte 2.0. Trees: LiDAR HD and BD Forêt © IGN, Licence Ouverte 2.0. Copernicus DEM © DLR/Airbus, provided under Copernicus by the EU and ESA. Snow and rock: modified Copernicus Sentinel data 2024. Pistes and places: © OpenStreetMap contributors.',
};
