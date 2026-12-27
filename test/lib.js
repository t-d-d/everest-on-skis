// What every browser test needs: a small web server for the game's folder, a browser, and a page with the game in it.
// env: THREE_JS a local three.module.js, if the CDN is out of reach; ROOT another copy of the game to test
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
};
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// pages: other addresses to answer, { '/before': 'some text' }
// at('morrison&debug'): the address of a descent, and what else goes after the #
function serve(root = ROOT, pages = {}) {
  const server = http.createServer((q, r) => {
    if (pages[q.url]) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(pages[q.url]); }
    const u = q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html'), file = u.startsWith('/test/') ? path.join(__dirname, u.slice(5)) : path.join(root, u); // the tests are always these, whichever copy of the game is tested
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      r.end(d);
    });
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/`;
  return { url, at: (after = '') => url + pageOf(after.split('&')[0], root) + (after && '#' + after), close: () => server.close() };
}
// the page a descent is on. An older copy of the game has one page for all of them
function pageOf(day, root) {
  const k = fs.readdirSync(path.join(root, 'mountains')).find(m => fs.existsSync(path.join(root, 'mountains', m, day + '.js'))) ?? 'everest';
  return fs.existsSync(path.join(root, k, 'index.html')) ? k + '/' : '';
}

const browser = (...more) => chromium.launch({ args: [...GL, ...more] });

// use the local three.js, and never wait for the web fonts
async function offline(page) {
  if (process.env.THREE_JS) await page.route('**/three.module.js', r => r.fulfill({ path: process.env.THREE_JS, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.addInitScript(() => { sessionStorage.setItem('chosen', '1'); localStorage.help ??= 'radio'; }); // with the radio alone, and straight to the start screen, without the opening flight
  await page.route('**/fonts.g*/**', r => r.abort());
}

const ready = page => page.waitForFunction(() => window.__g?.ready, null, { timeout: 90000 });

module.exports = { ROOT, serve, browser, offline, ready };
