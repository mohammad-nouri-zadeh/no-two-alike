// node shot.mjs <folder> <out.png> <query> [w h dpr]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const [dir, out, query = '', w = 1440, h = 900, dpr = 1] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const srv = createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const b = await readFile(join(dir, f)); r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, ok));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, ignoreHTTPSErrors: true });
const p = await c.newPage(); p.on('console', (m) => { if (!/GL Driver|GPU stall/.test(m.text())) console.log(m.text()); }); p.on('pageerror', (e) => console.log('ERR', e.message));
const qs = query.split('|'); let i = 0;
for (const one of qs) {
  await p.goto(`http://localhost:${srv.address().port}/${one.includes('.html') ? one : 'index.html?' + one}`);
  await p.waitForFunction(() => document.title.startsWith('ready'), null, { timeout: 60000 }).catch(() => console.log('not ready'));
  const f = qs.length > 1 ? out.replace(/(\.\w+)$/, `-${i++}$1`) : out;
  await p.screenshot({ path: f }); console.log(f, await p.title());
}
await b.close(); srv.close();
