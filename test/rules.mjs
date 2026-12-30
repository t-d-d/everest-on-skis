// What keeps the parts apart, checked by reading the files. No browser, about a second: node test/rules.mjs
// 1. The game knows no mountain. Only game/day.js reads mountains/, and no other file has a mountain's name, a camp's or a person's in it
// 2. The tools know no mountain, except in the folder that is named after it
// 3. The pages of the website say what the mountains say
// 4. Every mountain and descent is whole: its maps, its line, its places in order, and a radio clip that says what the file says
// 5. The crew on the radio are on the mountain with him. They talk about skiing, snow and the way down, and never about the controls, the screen or the game. What they say may hint at which way to push, and no more. The plain words for it are looked for here, and Claude has read every line for the rest (heard.mjs)
// 6. Two mistakes that drew patterns on the ground are not made again, and somebody has looked at the ground of every descent since it was last changed
// 7. All luck comes from game/chance.js, and nothing in a step of the run goes by the camera, the clock on the wall or how he is drawn (steps.mjs), so that a run can be had again
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MOUNTAINS from '../mountains/index.js';
import { pages } from '../tools/pages.mjs';
import { drawn, LOOKED } from './drawn.mjs';
import { steps, readFrom } from './steps.mjs';
import { heard, lines, STILL } from './heard.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  at = (...p) => path.join(root, ...p),
  read = (...p) => fs.readFileSync(at(...p), 'utf8'),
  json = (...p) => JSON.parse(read(...p)),
  bad = [];

// names that belong to one mountain or one descent. Comments are left out: an example there does no harm
const NAMES = new RegExp(
  '\\b(' +
    [
      ...new Set([
        ...MOUNTAINS.flatMap(m => [
          m.name,
          ...(m.k.length > 3 ? [m.k] : []),
          ...(m.peaks ?? []).map(p => p.n),
          ...m.descents.flatMap(d => [d.k, ...d.line.split(/[^A-Za-zÀ-ž]+/).filter(w => /^[A-ZÀ-Ž].{4}/.test(w))]),
        ]),
        ...[
          'Dawa',
          'Khumbu',
          'Cwm',
          'cwm',
          'Icefall',
          'Hillary',
          'Balcony',
          'Hornbein',
          'Kangshung',
          'Khumbutse',
          'Yellow Band',
          'Base Camp',
          'camp1',
          'camp2',
        ],
      ]),
    ].join('|') +
    ')\\b',
);
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
for (const f of fs.readdirSync(at('game'))) {
  const s = bare(read('game', f));
  s.split('\n').forEach((l, i) => NAMES.test(l) && bad.push(`game/${f}:${i + 1} names ${l.match(NAMES)[0]}: ${l.trim().slice(0, 100)}`));
  s.split('\n').forEach((l, i) => {
    // a place is thousands of metres from the middle of the map, too large a number to tell two pixels apart by: it came out as a woven grid. Take the place as seen from the camera
    if (/(dFd[xy]|fwidth)\((vW|w)\b/.test(l)) bad.push(`game/${f}:${i + 1} takes the change from pixel to pixel of a place on the map`);
    // laid along east or north, whichever is nearer, a slope between the two comes out as herringbone. Turn it to the slope, as ruv in shaders.js is
    if (/(abs\((\w+)\.x\)\s*>\s*abs\(\2\.z\)|\baw\.x\s*>\s*aw\.z)\s*\?\s*vec2/.test(l))
      bad.push(`game/${f}:${i + 1} lays a pattern along one of only two ways`);
  });
  if (f !== 'chance.js' && /Math\.random/.test(s)) bad.push(`game/${f} rolls dice nobody can roll again. Ask chance.js for some`);
  if (f !== 'day.js' && /from '[^']*mountains\//.test(s)) bad.push(`game/${f} reads a mountain itself. Ask day.js`);
}
bad.push(...steps(fs.readdirSync(at('game')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)), readFrom(at('game')))); // prettier-ignore
for (const f of fs.readdirSync(at('tools')).filter(f => f.endsWith('.py'))) {
  const s = read('tools', f)
    .replace(/"""[\s\S]*?"""/g, '')
    .replace(/#.*$/gm, '');
  s.split('\n').forEach((l, i) => NAMES.test(l) && bad.push(`tools/${f}:${i + 1} names ${l.match(NAMES)[0]}`));
}

const looked = fs.existsSync(LOOKED) ? JSON.parse(fs.readFileSync(LOOKED, 'utf8')) : {};
for (const { k } of MOUNTAINS.flatMap(m => m.descents))
  if (looked[k] !== drawn(k))
    bad.push(
      `nobody has looked at the ground of ${k} since it changed. Run node test/look.js sheets/ ${k}, look at it, then node test/look.js looked ${k}`,
    );
for (const [f, want] of Object.entries(pages()))
  if (!fs.existsSync(at(f)) || read(f) !== want) bad.push(`${f} is not what the mountains say now. Run node tools/pages.mjs`);
// what nobody on a mountain would say to a skier. How the controls work is for the screen to show, never for the crew
const GAME = new RegExp(
  '\\b(' +
    [
      'thumbs?|fingers?|tap(s|ped|ping)?|swip(e|es|ed|ing)|drag(s|ged|ging)?|press(es|ed|ing)?|pinch|scroll|click(s|ed|ing)?', // what his hands do
      'buttons?|keys?|keyboard|arrows?|space ?bar|joystick|mouse|controls?|touch ?screen', // on what
      'screen|phone|menu|settings|icons?|captions?|badge', // what is on the screen
      'game|players?|score|respawn|checkpoint|dots', // and that it is a game at all
      '(pull|push)(ed|ing)? (it )?(up|down|back|forwards?)|(lean|sit)(ting|ing)? back|hold (it )?(up|down|still)|up to go', // which way to push, said outright. The crew may only hint at it, in words that are true on skis: back off, lean into it
    ].join('|') +
    ')\\b',
  'i',
);
for (const [words, wrong] of [
  ['Thumb up to go.', true],
  ['Press and hold to stop.', true],
  ['Tap Hop at the edge.', true],
  ['Pull back to slow down.', true],
  ['Sit back, and let it slip.', true],
  ['Back off, shed some speed.', false],
  ['Lean into it. Let them run.', false],
  ['Lose some height. Drift it left and right.', false],
  ['A touch left. Eleven o’clock.', false],
  ['Good. Hold that line.', false],
  ['Hop off the edge of it, if you like.', false],
])
  if (GAME.test(words) !== wrong) bad.push(`the rule for the radio ${wrong ? 'lets through' : 'forbids'}: ${words}`);
const general = json('assets', 'radio.json'),
  phrases = json('tools', 'phrases.json'),
  same = (ix, k, words, from) => {
    const [said] = words.match(GAME) ?? [];
    if (said && STILL[k] !== said)
      bad.push(`${from}: in ${k} the radio says "${said}". The crew never talk about the controls or the game`);
    if (!ix[k]) bad.push(`${from}: nothing recorded for ${k}. Run tools/say.py`);
    else if (ix[k][2] !== words) bad.push(`${from}: ${k} was recorded with other words. Run tools/say.py`);
  };
for (const k in phrases) same(general, k, phrases[k], 'tools/phrases.json');
const known = heard();
for (const l of lines())
  if (!known.has(l)) bad.push(`nobody has checked that the crew could say this on a mountain: "${l}". Run node test/heard.mjs`);
const seen = {};
for (const m of MOUNTAINS) {
  const home = `mountains/${m.k}`;
  if (!m.credits) bad.push(`${home}/mountain.js: credits must say where the ground comes from`);
  for (const f of ['cover.webp', 'share.jpg', 'icon-180.png', 'icon-192.png', 'icon-512.png'])
    if (!fs.existsSync(at(home, f))) bad.push(`${home}/${f} is missing. Run node test/cover.js ${m.k}`);
  for (const f of ['near_h.webp', 'far_h.webp', 'near_m.webp', 'far_m.webp', 'near_c.png', 'near_i.webp', 'routes.json'])
    if (!fs.existsSync(at(home, 'ground', f))) bad.push(`${home}/ground/${f} is missing. Run tools/build.py ${m.k}`);
  if (m.measured?.patches)
    for (const p of json(home, 'ground/low.json'))
      if (!fs.existsSync(at(home, 'ground', p.f))) bad.push(`${home}/ground/${p.f} is missing, and low.json asks for it`);
  if (!!m.built !== fs.existsSync(at(home, 'ground/built.json')))
    bad.push(`${home}: built in mountain.js and ground/built.json go together`);
  for (const f of ['trees.json', 'trees.bin'])
    if (!!m.woods !== fs.existsSync(at(home, 'ground', f))) bad.push(`${home}: woods in mountain.js and ground/${f} go together`);
  if (m.woods && !m.built) bad.push(`${home}: woods need built as well, for their shadows and to run into`);
  const lines = json(home, 'ground/routes.json'),
    radio = json(home, 'radio.json');
  for (const k in m.phrases) same(radio, k, m.phrases[k], `${home}/mountain.js`);
  if (Math.abs(Math.hypot(...m.wind) - 1) > 0.02) bad.push(`${home}: wind must have length 1`);
  const net = m.pistes ? json(home, 'ground/pistes.json') : null;
  for (const p of net ?? []) {
    if (!lines.some(l => l.name === p.k)) bad.push(`${home}: the piste ${p.k} has no line in routes.json`);
    for (const k of p.next) {
      const [a, b] = [p.k, k].map(n => lines.find(l => l.name === n)?.pts);
      if (!a || !b || Math.hypot(a.at(-1)[0] - b[0][0], a.at(-1)[1] - b[0][1]) > 2)
        bad.push(`${home}: ${k} does not begin where ${p.k} ends`);
    }
    if ((p.grade === 'off') !== p.shown > 0) bad.push(`${home}: ${p.k} needs both the grade off and shown, or neither`);
    if (p.next.length > 2) bad.push(`${home}: more than two ways on from ${p.k}`);
  }
  for (const d of m.descents) {
    const from = `${home}/${d.k}.js`,
      say = t => bad.push(`${from}: ${t}`);
    if (seen[d.k]) say(`there is already a descent called ${d.k}, on ${seen[d.k]}`);
    seen[d.k] = m.k;
    const line = lines.find(l => l.name === d.road);
    if (!line) {
      say(`no line called ${d.road} in routes.json`);
      continue;
    }
    // how far down the line the nearest point to a place is
    const down = p => {
      let best = [0, 1e9];
      line.pts.forEach(([x, z], i) => {
        const r = Math.hypot(x - p.x, z - p.z);
        if (r < best[1]) best = [i, r];
      });
      return best;
    };
    let last = -1;
    for (const p of d.places) {
      const [i, off] = down(p);
      if (off > 120) say(`${p.k} is ${Math.round(off)} m from the line`);
      if (i <= last) say(`${p.k} is out of order down the line`);
      last = i;
      if (!p.radio) say(`${p.k} has nothing for the radio to say`);
      else same(radio, `${d.k}.${p.k}`, p.radio, from);
      if (!((d.times?.[p.k] ?? d.morning?.[p.k]) >= 0)) say(`${p.k} has no time`);
      if (p.rope && !d.places.some(q => q.k === p.rope.to)) say(`the rope at ${p.k} goes to ${p.rope.to}, which is not a place`);
    }
    if (net)
      for (const p of [...d.places, ...(d.more ?? [])]) {
        const near = k => Math.min(...(lines.find(l => l.name === k)?.pts ?? []).map(([x, z]) => Math.hypot(x - p.x, z - p.z)));
        if (!p.on?.length) say(`${p.k} is on no piste`);
        for (const k of [...(p.on ?? []), ...(p.way ?? [])]) if (!(near(k) < 40)) say(`${p.k} is not beside the piste ${k}`);
        if (!!p.grade !== !!p.way) say(`${p.k} needs both a grade and a way, or neither`);
        if (!p.radio) say(`${p.k} has nothing for the radio to say`);
        else same(radio, `${d.k}.${p.k}`, p.radio, from);
        if (!(d.times?.[p.k] >= 0)) say(`${p.k} has no time`);
      }
    if (!d.places[0].grade) say('the first place needs a grade, or nobody can start there');
    for (const [what, list] of [['when', d.snow.when], ...['soft', 'ice', 'crust'].map(k => [k, d.snow[k]?.heights])])
      if (list?.some((q, i) => i && q[0] <= list[i - 1][0])) say(`snow.${what} must run from low to high`);
  }
}
// trains: never two on the same stretch, never faster than they say, and one at each platform
{
  const { timetable } = await import('../game/timetable.js'),
    stops = [30, 1760, 3620, 5430, 7446],
    t = timetable({ stops, speed: 2.2 }),
    station = s => stops.findIndex(q => Math.abs(q - s) < 48);
  for (let s = 0, was; s < t.all; s += 5) {
    const all = Array.from({ length: t.trains }, (_, k) => t.at(k, s));
    all.forEach((a, i) => {
      if (was && Math.abs(a.s - was[i].s) > 2.2 * 5 + 0.01) say(`train ${i} jumps from ${was[i].s} to ${a.s}`);
      if (a.s < stops[0] || a.s > stops.at(-1)) say(`train ${i} is off the end of the line`);
      for (const b of all.slice(i + 1)) {
        if (Math.abs(a.s - b.s) < 25 && (station(a.s) < 0 || station(b.s) < 0))
          say(`two trains meet at ${Math.round(a.s)} m, ${Math.round(s)} s`);
        if (a.v === 0 && b.v === 0 && a.stop === b.stop && [0, stops.length - 1].includes(a.stop) && a.k % 2 === b.k % 2)
          say(`two trains at one platform, stop ${a.stop}`);
      }
    });
    was = all;
  }
}
console.log(
  bad.length
    ? bad.join('\n') + `\n${bad.length} to put right`
    : `nothing out of place: ${MOUNTAINS.map(m => `${m.name}, ${m.descents.length} descent${m.descents.length > 1 ? 's' : ''}`).join('; ')}`,
);
process.exit(bad.length ? 1 : 0);
