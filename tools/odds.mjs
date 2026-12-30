// Measures how fast is too fast, for the colour of his speed, and writes game/odds.js: node tools/odds.mjs
// For each steepness and each roughness it skis thousands of 100 m on made-up hills, faster and faster, and finds the speeds at which he falls in 1 of 100 and in 5 of 100. Takes some minutes. Run it again when what throws him or how he keeps his balance has changed: test/risk.mjs says when
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { risk } from '../test/risk.mjs';
import { SET, MOUNTAIN } from '../game/day.js';

export const CHANCE = [0.01, 0.05];
const SLOPES = [5, 20, 35, 45, 55],
  ROUGH = [0.3, 0.6, 1, 1.5, 2],
  // how he takes to the air is different on a mountain to play on
  KINDS = { serious: { chatter: 9.7, wild: 22.5 }, freestyle: { chatter: 13, wild: 42 } },
  // and the ground rolls more there: see test/hill.mjs
  WAVES = { serious: 1, freestyle: 2 },
  // patches of ice 30 m long, and bare stones
  ice = { rough: 0.65, slick: d => Math.max(0, Math.min(1, ((((d % 60) + 60) % 60) - 28) / 3, (60 - (((d % 60) + 60) % 60)) / 3)) },
  rock = { rough: 1.8, rock: 0.8 };
// the speeds for one kind of ground, km/h: a line through the log of the risk against the log of the speed, by how likely it makes what was seen
function speeds(slope, snow, from, n = 200) {
  const seen = [];
  for (let k = from; k < 230; k *= 1.18) {
    const { share } = risk({ slope, snow, kmh: Math.round(k), n, seed: 5, waves: WAVES[kind] });
    seen.push([Math.log(k), share, n]);
    if (share > 0.3) break;
  }
  let best = [-Infinity];
  for (let m = 1.5; m < 16; m += 0.1)
    for (let at = Math.log(8); at < Math.log(400); at += 0.01) {
      const l = seen.reduce((a, [x, s, n]) => {
        const p = Math.min(1 - 1e-6, Math.max(1e-6, 1 - Math.exp(-0.05 * Math.exp(m * (x - at)))));
        return a + n * (s * Math.log(p) + (1 - s) * Math.log(1 - p));
      }, 0);
      if (l > best[0]) best = [l, m, at];
    }
  const [, m, at] = best;
  return CHANCE.map(c => Math.round(Math.exp(at + Math.log(-Math.log(1 - c) / 0.05) / m)));
}
const [kind, what] = process.argv.slice(2);
if (kind) {
  Object.assign(SET.speed, KINDS[kind]);
  MOUNTAIN.freestyle = kind === 'freestyle';
  const snow = what === 'ice' ? ice : what === 'rock' ? rock : { rough: +what };
  console.log(JSON.stringify(SLOPES.map(s => speeds(s, snow, +what ? 36 : 16))));
  process.exit(0);
}
const jobs = Object.keys(KINDS).flatMap(k => [...ROUGH, 'ice', 'rock'].map(w => [k, w])),
  got = {};
const work = async () => {
  for (let j; (j = jobs.shift());)
    await new Promise(done => {
      let text = '';
      const p = spawn(process.execPath, [process.argv[1], j[0], String(j[1])], { stdio: ['ignore', 'pipe', 'inherit'] });
      p.stdout.on('data', d => (text += d));
      p.on('close', () => (((got[j[0]] ??= {})[j[1]] = JSON.parse(text)), console.log(...j, text.trim()), done()));
    });
};
await Promise.all([1, 2, 3, 4].map(work));
// steeper or rougher is never safer: where chance has it so, the two are evened out
const falling = l => {
  const q = l.map(v => [v, 1]);
  for (let i = 1; i < q.length; i++)
    while (i && q[i][0] > q[i - 1][0]) {
      const [a, b] = q.splice(i - 1, 2);
      q.splice(i - 1, 0, [(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1]]);
      i--;
    }
  return q.flatMap(([v, n]) => Array(n).fill(Math.round(v)));
};
for (const k in got)
  for (const c of [0, 1]) {
    for (const w in got[k]) falling(got[k][w].map(q => q[c])).forEach((v, i) => (got[k][w][i][c] = v));
    SLOPES.forEach((_, i) => falling(ROUGH.map(w => got[k][w][i][c])).forEach((v, j) => (got[k][ROUGH[j]][i][c] = v)));
  }
const row = l => '[' + l.map(q => `[${q.join(', ')}]`).join(', ') + ']',
  out = Object.keys(KINDS)
    .map(
      k =>
        `  ${k}: {\n    snow: [\n${ROUGH.map(w => `      ${row(got[k][w])}, // ${w}`).join('\n')}\n    ],\n    ice: ${row(got[k].ice)},\n    rock: ${row(got[k].rock)},\n  },`,
    )
    .join('\n');
writeFileSync(
  new URL('../game/odds.js', import.meta.url),
  `// Written by tools/odds.mjs: do not change it here.
// How fast is too fast: the speeds, km/h, at which he falls in 1 of 100 and in 5 of 100 times in the next 100 m, making easy turns. One pair for each steepness, on snow of each roughness, over patches of ice, and on bare stones
export const SLOPES = [${SLOPES.join(', ')}];
export const ROUGH = [${ROUGH.join(', ')}];
export const ODDS = {
${out}
};
`,
);
