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

function serve(root = ROOT) {
  const server = http.createServer((q, r) => {
    const file = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html'));
    fs.readFile(file, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      r.end(d);
    });
  }).listen(0);
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

const browser = () => chromium.launch({ args: GL });

// use the local three.js, and never wait for the web fonts
async function offline(page) {
  if (process.env.THREE_JS) await page.route('**/three.module.js', r => r.fulfill({ path: process.env.THREE_JS, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.route('**/fonts.g*/**', r => r.abort());
}

const ready = page => page.waitForFunction(() => window.__g?.ready, null, { timeout: 90000 });

module.exports = { ROOT, serve, browser, offline, ready };
