// What is going on: which screen is up, which camera, what time it is, how the run is going. One object that every part of the game reads. It is also on the window as __g, for the tests.
import { Centre, Tilt, Drone } from './view.js';

export const G = (window.__g = {
  state: 'load',
  cam: 1,
  scale: 1,
  steps: 20,
  hours: 15,
  night: false,
  bank: 0,
  bankT: 0,
  stats: {},
  manual: false,
  wands: true,
  opt: { lean: false, half: true, samples: 0 },
});
export const dbg = location.hash === '#debug';
// the three things that decide which way the view points (view.js)
export const centre = (G.centre = new Centre());
export const tilt = (G.tilt = new Tilt());
export const drone = (G.drone = new Drone());
