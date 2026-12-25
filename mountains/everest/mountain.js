// Everest: what is true of this mountain on any day. What belongs to one day on it is in the file of that descent, and the general rules are in game/snow.js and game/sun.js. NEW-MOUNTAIN.md says how to find each number.
// Heights are in metres. x is metres east and z metres south of the middle of the map
import bargiel from './bargiel.js';
import morrison from './morrison.js';

export default {
  k: 'everest',
  name: 'Everest',
  descents: [bargiel, morrison],
  lat: 27.988,
  lon: 86.92,
  wind: [0.8, 0.6], // the way it usually blows, as x and z: here from the west-north-west
  thaw: { warm: 6600, cold: 5200 }, // how high the sun melts the surface on a fine afternoon, in the warmest and the coldest week of the year
  from: 4800, // no snow map below this height
};
