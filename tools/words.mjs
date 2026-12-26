// What the radio says at each place, from the descent files, for tools/say.py: { mountain: { descent.place: words } }
import MOUNTAINS from '../mountains/index.js';
const words = m => Object.assign({ ...m.phrases }, Object.fromEntries(m.descents.flatMap(d => [...d.places, ...(d.more ?? [])].filter(p => p.radio).map(p => [`${d.k}.${p.k}`, p.radio]))));
console.log(JSON.stringify(Object.fromEntries(MOUNTAINS.map(m => [m.k, words(m)]))));
