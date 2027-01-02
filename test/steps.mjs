// What may be in a step of the run, checked by reading the files. A part of rules.mjs.
// A run has to come out the same each time (README.md, "Steps and luck"). So nothing in a step may go by the camera, the clock on the wall, the page, or how he was drawn.
import fs from 'node:fs';

// Files that are nothing but the run. They may ask only each other and the ground
const RUN =
    'skier ragdoll balance across legs turns tricks walk pack moved control gameplay cornice timetable risky odds steps chance between'.split(' '),
  GROUND = 'core map math ground surface cover measured lines glacier pistes places settings defaults snow'.split(' '),
  // and these few more: what he looks like, the numbers to try out, and what is built on the mountain, for he runs into it
  ALSO = {
    skier: ['day', 'figure', 'feel', 'water'],
    ragdoll: ['day', 'lifts', 'rockshade'],
    walk: ['day', 'walls'],
    control: ['feel'],
    risky: ['day'],
  };
// Files that do other things as well: which of their functions are in a step. What those call in the same file is looked at too
const STEP = {
  run: ['step'],
  input: ['readInput', 'letGo'],
  people: ['go'],
  surprise: ['surpriseStep'],
  railway: ['railwayGo', 'go'],
  snowfall: ['sprayStep', 'throwUp'],
  sluff: ['sluffStep'],
  track: ['trackAdd'],
  signs: ['signStep'],
  radio: ['update'],
};
// Called from a step, but only to show or sound something, or to end the run: nothing of it comes back. Before a name goes in here, make sure of that
const SHOWS = {
  run: ['standing', 'kit', 'homeView'],
  surprise: ['swish'],
  railway: ['loud', 'pan', 'whistle', 'sounds'],
  flow: ['lost', 'night', 'abseil', 'finish', 'homeOff', 'newWay'],
  hud: ['fade', 'toast', 'note'],
  voice: ['arrive'],
  forks: ['pisteShow'],
  dom: ['$'],
};
// Dice that decide where he goes and whether he falls belong to one file, or somebody else's roll would change the run
const DICE = { run: ['skier', 'ragdoll'], cornice: ['cornice'], walkers: ['people'], surprise: ['surprise'] };

const NOT = [
  [
    /\bperformance\b|\bnew Date\(\)|\bDate\.now|\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b|\bawait\b/,
    'goes by the clock on the wall',
  ],
  [/\bcam\b(?!\s*:)|\bcam3\b|\bcamWas\b|\bdrone\.|\btilt\.|\blook\.[xyt]\b|\.dc\b/, 'goes by the camera'],
  [/\buTime\b|\bG\.(behind|smooth|manual|raw)\b|\bbetween\(\)/, 'goes by how it is drawn'],
  [/\bMath\.random\b/, 'rolls dice nobody can roll again'],
  [/\blocalStorage\b|\binnerWidth\b|\bmatchMedia\b|\.checked\b|classList\.contains|hasAttribute/, 'goes by the page'],
];

// comments and the insides of plain strings say nothing
const bare = s =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ''))
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
    .replace(/'[^'\n]*'/g, "''");
// every function of a file by name: [first line, last line]. Prettier has laid them out, so one ends where a line with the same indent closes it
export function functions(text) {
  const lines = text.split('\n'),
    out = Object.create(null);
  lines.forEach((l, i) => {
    const m =
      /^(\s*)(?:export )?(?:async )?function (\w+)\(/.exec(l) ||
      /^(\s*)(?:export )?(?:const |let )?(\w+) = (?:async )?(?:\([^=]*\)|\w+) =>/.exec(l) ||
      (/^\s*(?:if|for|while|switch|catch|return)\b/.test(l) ? null : /^(\s*)(?:async |get |static )?(\w+)\([^;]*\) \{$/.exec(l));
    if (!m) return;
    let end = i;
    if (!/[;,]$/.test(l)) {
      const deep = m[1].length;
      for (end = i + 1; end < lines.length; end++) if (lines[end].trim() && lines[end].search(/\S/) <= deep) break;
      if (end < lines.length && !/^\s*[})\]]/.test(lines[end])) end--;
    }
    (out[m[2]] ??= []).push([i, end]);
  });
  return out;
}
// everything wrong with the files of a folder. read(name): the text of one, or nothing
export function steps(names, read) {
  const bad = [],
    say = (f, i, why, l) => bad.push(`game/${f}.js:${i + 1} is in a step of the run and ${why}: ${l.trim().slice(0, 100)}`),
    look = (f, lines, a, b) => {
      for (let i = a; i <= b; i++)
        for (const [re, why] of NOT) if (re.test(lines[i]) && !(f === 'chance' && /Math\.random/.test(lines[i]))) say(f, i, why, lines[i]);
    };
  for (const f of [...RUN, ...GROUND]) {
    const text = read(f);
    if (text === undefined) bad.push(`test/steps.mjs speaks of game/${f}.js, and there is none`);
    else {
      const lines = bare(text).split('\n');
      look(f, lines, 0, lines.length - 1);
      if (RUN.includes(f)) {
        lines.forEach((l, i) => /\bdocument\b|\bwindow\b/.test(l) && say(f, i, 'goes by the page', l));
        for (const [, from] of text.matchAll(/from '\.\/(\w+)\.js'/g))
          if (![...RUN, ...GROUND, ...(ALSO[f] ?? [])].includes(from))
            bad.push(`game/${f}.js is nothing but the run and asks ${from}.js. See test/steps.mjs`);
      }
    }
  }
  for (const [f, first] of Object.entries(STEP)) {
    const text = read(f);
    if (text === undefined) {
      bad.push(`test/steps.mjs speaks of game/${f}.js, and there is none`);
      continue;
    }
    const code = bare(text),
      lines = code.split('\n'),
      all = functions(code),
      from = {}; // which file a name comes from
    for (const [, l, file] of text.matchAll(/import \{([^}]*)\} from '\.\/(\w+)\.js'/g))
      for (const n of l.split(',')) from[n.trim().split(' as ').pop()] = file;
    const done = new Set(),
      left = [...first];
    for (const n of first) if (!all[n]) bad.push(`test/steps.mjs speaks of ${n} in game/${f}.js, and there is none`);
    while (left.length) {
      const n = left.pop();
      if (done.has(n)) continue;
      done.add(n);
      for (const [a, b] of all[n] ?? []) {
        look(f, lines, a, b);
        const body = lines.slice(a, b + 1).join('\n');
        for (const [, dot, call] of body.matchAll(/(\bthis\.|\.)?([\w$]+)\(/g)) {
          if (dot && dot !== 'this.') continue;
          if (SHOWS[f]?.includes(call)) continue;
          if (all[call]) left.push(call);
          else if (
            !dot &&
            from[call] &&
            call !== 'V3' &&
            ![...RUN, ...GROUND, 'day', 'lifts', 'walls', 'water'].includes(from[call]) &&
            !STEP[from[call]]?.includes(call) &&
            !SHOWS[from[call]]?.includes(call)
          )
            bad.push(
              `game/${f}.js: ${n} is in a step of the run and calls ${call} of ${from[call]}.js. Say in test/steps.mjs whether that is in the step too or is only seen or heard`,
            );
        }
      }
    }
  }
  for (const f of names)
    for (const [, name] of (read(f) ?? '').matchAll(/\bdice\('([^']*)'\)/g))
      if (DICE[name] && !DICE[name].includes(f))
        bad.push(`game/${f}.js rolls the dice '${name}', which are ${DICE[name].join(' and ')}'s alone`);
  return [...new Set(bad)];
}
export const readFrom = dir => f => (fs.existsSync(`${dir}/${f}.js`) ? fs.readFileSync(`${dir}/${f}.js`, 'utf8') : undefined);
