// Writes the pages of the website: the front page, which lists the mountains, and one for each of them, with the file its home screen icon needs.
// They are made from tools/pages/ and from what each mountain says about itself. After a change to either: node tools/pages.mjs. test/rules.mjs says when that was forgotten
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MOUNTAINS, { SITE } from '../mountains/index.js';

const here = path.dirname(fileURLToPath(import.meta.url)),
  WHAT = 'A 3D skiing and route-finding game in the browser, on a real mountain made from elevation data.';
const from = f => fs.readFileSync(path.join(here, 'pages', f), 'utf8'),
  fill = (s, words) =>
    s.replace(/\{\{(\w+)\}\}/g, (_, w) => {
      if (words[w] === undefined) throw new Error(`the page asks for ${w}, and there is none`);
      return words[w];
    });

// { the file: what is in it }
export function pages() {
  const all = {},
    page = from('mountain.html'),
    stage = m => (m.stage ? ` <em class="stage">${m.stage}</em>` : '');
  for (const m of MOUNTAINS) {
    if (!m.about) throw new Error(`${m.k} says nothing about itself`);
    const title = m.name + ' on skis',
      icon = (n, more) => ({ src: `../mountains/${m.k}/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', ...more });
    all[m.k + '/index.html'] = fill(page, { k: m.k, name: m.name, title, about: m.about, stage: stage(m), what: WHAT, site: SITE, others: m.descents.slice(1).map(d => d.k).join(' ') });
    all[m.k + '/manifest.webmanifest'] =
      JSON.stringify(
        {
          name: title,
          short_name: m.name,
          description: m.about,
          start_url: './',
          scope: './',
          display: 'fullscreen',
          background_color: '#071a3a',
          theme_color: '#071a3a',
          categories: ['games'],
          icons: [icon(192), icon(512), icon(512, { purpose: 'maskable' })],
        },
        null,
        2,
      ) + '\n';
  }
  all['index.html'] = fill(from('front.html'), {
    site: SITE,
    first: MOUNTAINS[0].k,
    cards: MOUNTAINS.filter(m => !m.hidden)
      .map(
        m =>
          `<a class="m" href="${m.k}/"><img src="mountains/${m.k}/cover.webp" alt=""><span><b>${m.name}</b>${stage(m)}<i>${m.about}</i></span></a>`,
      )
      .join('\n'),
    days: JSON.stringify(Object.fromEntries(MOUNTAINS.flatMap(m => m.descents.map(d => [d.k, m.k])))),
  });
  return all;
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  for (const [f, s] of Object.entries(pages())) {
    const to = path.join(here, '..', f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, s);
    console.log(f);
  }
