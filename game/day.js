// Which mountain and which descent this is: its name is in the page address after a #, or after a ? for the second thread.
// The only file of the game that reads the mountains' folder. Everything else asks this one, and knows nothing of any mountain by name (test/rules.mjs sees to that)
import MOUNTAINS from '../mountains/index.js';
import { defaults } from './defaults.js';
import { SETTINGS, tuned, filled } from './settings.js';
import { thawLine } from './sun.js';

const asked = (globalThis.location ? location.search + location.hash : '').split(/\W+/);
const found = MOUNTAINS.find(m => m.descents.some(d => asked.includes(d.k))) ?? MOUNTAINS[0];

export const MOUNTAIN = filled(defaults(found), found);
export const DESCENTS = MOUNTAIN.descents;
export const DAY = DESCENTS.find(d => asked.includes(d.k)) ?? DESCENTS[0];
export const CHOICE = MOUNTAINS.flatMap(m =>
  m.descents.map(d => ({ k: d.k, mountain: m.name, route: d.route, year: d.when ?? d.date[0], stage: d.stage })),
); // everything there is to ski, for the start screen
export const WHERE = { lat: MOUNTAIN.lat, lon: MOUNTAIN.lon, zone: DAY.zone };
export const GROUND = new URL(`../mountains/${MOUNTAIN.k}/ground/`, import.meta.url).href; // the folder with its maps
export const SET = tuned(SETTINGS, MOUNTAIN.settings, DAY.settings);

const thaw = DAY.thaw ?? thawLine(MOUNTAIN, DAY.date);
// everything snow.js asks for. glaze: below the first height ice is a thin glaze, melted by day and frozen by night; above the second it is old blue glacier ice, blown bare
export const SNOW = { wind: MOUNTAIN.wind, from: MOUNTAIN.from, glaze: [thaw, thaw + 600], set: SET, ...DAY.snow };

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
export const dateText = ([y, m, d]) => `${d} ${MONTHS[m - 1]} ${y}`;
