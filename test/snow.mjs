// The snow rules on a mountain that does not exist, without the game:  node test/snow.mjs [picture.pgm]
// A plain cone, 2,000 to 4,000 m, wind from the west. Shows that snow.js needs nothing from Everest, and is the quickest way to try out a new settings file.
import { snowMap, softOf, iceOf, FIRM } from '../snow.js';
import { writeFileSync } from 'fs';
const n = 512, res = 8, x0 = -n * res / 2, h = new Float32Array(n * n), at = i => (i + .5) * res + x0;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = Math.max(2000, 4000 - Math.hypot(at(i), at(j)) * 1.05);
const rnd = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j); return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - v) + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * v; };
const M = { wind: [1, 0], from: 2100, soft: { heights: [[2000, .1], [4000, .5]], stripped: [[0, .5]] }, ice: { heights: [[2000, .2], [4000, .5]], seen: .75, glaze: [2400, 2800], melts: { faces: [-.5, .86], by: .3 }, line: { near: 25, keep: .5 } } };
const none = () => 0, rocky = k => Math.floor(k / n) < 200 && k % n > 250 && k % n < 262 ? 1 : 0, G = { n, res, x0, h, vn, rock: rocky, broken: none, flat: none, seen: none, line: () => 99 }, t = performance.now(), m = snowMap(G, M), ms = performance.now() - t;
const side = f => { let s = 0, i = 0, c = 0, r = 0; for (let k = 0; k < n * n; k++) { const x = at(k % n), z = at(Math.floor(k / n)); if (h[k] < 2150 || !f(x, z) || rocky(k)) continue; c++; s += softOf(m[k] / 255); i += iceOf(m[k] / 255) > .5; } return { soft: s / c, ice: i / c }; };
const lee = side((x, z) => x > Math.abs(z) * 1.5), windward = side((x, z) => x < -Math.abs(z) * 1.5); let rockIce = 0, both = 0, jump = 0; for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (rocky(k) && m[k] < FIRM) rockIce++; if (m[k] < FIRM - 40 && m[k + 1] > FIRM + 60 || m[k] > FIRM + 60 && m[k + 1] < FIRM - 40) jump++; }
const plain = snowMap({ ...G, fine: null }, { ...M, ice: null }); const bad = [];
if (!(lee.soft > windward.soft + .1)) bad.push('soft snow should gather on the sheltered side'); if (!(windward.ice > lee.ice * 1.3 && windward.ice > .05)) bad.push('ice should show on the side the wind blows at'); if (rockIce) bad.push('ice on rock'); if (jump) bad.push('ice next to deep snow, ' + jump); if (plain.some(v => v < FIRM)) bad.push('ice with none asked for');
console.log(`sheltered side: soft ${lee.soft.toFixed(2)}, ice ${(lee.ice * 100).toFixed(0)}%. Windy side: soft ${windward.soft.toFixed(2)}, ice ${(windward.ice * 100).toFixed(0)}%. ${ms.toFixed(0)} ms`); console.log(bad.length ? 'FAILED: ' + bad.join('; ') : 'snow rules passed');
if (process.argv[2]) writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5 ${n} ${n} 255\n`), Buffer.from(m)])); process.exit(bad.length ? 1 : 0);
