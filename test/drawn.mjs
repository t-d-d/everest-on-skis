// What the look of a descent's ground depends on, as one short number. rules.mjs compares it with what it was when somebody last looked at the sheet from look.js
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import MOUNTAINS from '../mountains/index.js';

const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.join(here, '..');
export const LOOKED = path.join(here, 'looked.json');
const CODE = ['shaders.js', 'tiles.js', 'glacier.js', 'ground.js', 'maps.js', 'track.js', 'trodden.js'];
export function drawn(k) {
  const m = MOUNTAINS.find(m => m.descents.some(d => d.k === k)),
    ground = path.join(root, 'mountains', m.k, 'ground'),
    h = createHash('sha256');
  h.update(JSON.stringify([m.rock, m.heights, m.tint, m.woods]));
  for (const f of CODE) h.update(fs.readFileSync(path.join(root, 'game', f)));
  for (const f of fs.readdirSync(ground).sort()) if (/\.(webp|png)$/.test(f)) h.update(f).update(fs.readFileSync(path.join(ground, f)));
  return h.digest('hex').slice(0, 12);
}
