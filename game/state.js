// What is going on: which screen is up, which camera, what time it is, how the run is going. One object that every part of the game reads. It is also on the window as __g, for the tests.
import { Centre, Tilt, Drone } from './view.js';

export const G = (window.__g = {
  state: 'load',
  cam: 0,
  keysT: 0, // seconds for which what the keys do is still shown
  downT: 0, // how long he has been falling, by the player's clock and not in slow motion
  scale: 1,
  steps: 20,
  hours: 15,
  night: false,
  bank: 0,
  bankT: 0,
  stats: {},
  manual: false, // a test or a film says when each picture comes, and not the screen
  rare: true, // the super rare surprises may come. Not in most tests
  smooth: null, // is he drawn between two steps? Left empty: yes, but not by the clock of a test
  behind: 0, // seconds of the run by which the picture is behind the last step
  wands: true,
  opt: { lean: false, half: true, samples: 0, eye: false }, // eye: his eye gets used to the light even in the tests, where every picture is otherwise the same each time
});
// the pictures that look at the mountain from far away, not at him: the opening flight, the start screen, the map, the figures at the end
export const afar = () => ['wait', 'fly', 'menu', 'map', 'done'].includes(G.state);
const asked = k => location.hash.slice(1).split('&').includes(k);
export const dbg = asked('debug'),
  timed = asked('speed'); // speedtest.js
// the three things that decide which way the view points (view.js)
export const centre = (G.centre = new Centre());
export const tilt = (G.tilt = new Tilt());
export const drone = (G.drone = new Drone());
