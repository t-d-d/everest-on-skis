// Which mountain and which descent this is: its name is in the page address after a #, or after a ? for the second thread.
// The only file of the game that reads the mountains' folder. Everything else asks this one
import MOUNTAINS from '../mountains/index.js';
import { thawLine } from './sun.js';

const asked = globalThis.location ? location.search + location.hash : '';
export const MOUNTAIN = MOUNTAINS.find(m => m.descents.some(d => asked.includes(d.k))) ?? MOUNTAINS[0];
export const DESCENTS = MOUNTAIN.descents,
  DAY = DESCENTS.find(d => asked.includes(d.k)) ?? DESCENTS[0],
  WHERE = { ...MOUNTAIN, zone: DAY.zone };
export const GROUND = new URL(`../mountains/${MOUNTAIN.k}/ground/`, import.meta.url).href; // the folder with its maps

const thaw = DAY.thaw ?? thawLine(MOUNTAIN, DAY.date);
export const SNOW = { ...MOUNTAIN, glaze: [thaw, thaw + 600], ...DAY.snow }; // below the first height ice is a thin glaze, melted by day and frozen by night; above the second it is old blue glacier ice, blown bare
export const dateText = d =>
  `${d[2]} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d[1] - 1]} ${d[0]}`;
