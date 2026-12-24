// Everest: what is true of this mountain on any day. What belongs to one day on it is in descents.js, and the general rules are in snow.js and sun.js. NEW-MOUNTAIN.md says how to find each number.
// Heights are in metres. x is metres east and z metres south of the middle of the map
export const MOUNTAIN = {
  lat: 27.988, lon: 86.92,
  wind: [.8, .6], // the way it usually blows, as x and z: here from the west-north-west
  thaw: { warm: 6600, cold: 5200 }, // how high the sun melts the surface on a fine afternoon, in the warmest and the coldest week of the year
  from: 4800, // no snow map below this height
};
