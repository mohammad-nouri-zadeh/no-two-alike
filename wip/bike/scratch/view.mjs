// node view.mjs out.png [--w 1440 --h 900 --dpr 1] [--y "0,900,50%"] [--full] [--do "js"] [--wait ms]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const a = process.argv.slice(2), out = a[0], opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const dir = opt('dir', '/srv/run3/pushed/bike/page');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const srv = createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const b = await readFile(join(dir, f)); r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, ok));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: +opt('w', 1440), height: +opt('h', 900) }, deviceScaleFactor: +opt('dpr', 1), ignoreHTTPSErrors: true, reducedMotion: a.includes('--calm') ? 'reduce' : 'no-preference', javaScriptEnabled: !a.includes('--nojs'), hasTouch: a.includes('--touch'), timezoneId: 'Europe/Rome' });
const p = await c.newPage(); p.on('console', (m) => { if (!/GL Driver|GPU stall/.test(m.text())) console.log('log:', m.text()); }); p.on('pageerror', (e) => console.log('ERR', e.message));
if (opt('time')) await p.clock.setFixedTime(new Date(opt('time')));
await p.goto(`http://localhost:${srv.address().port}/${opt('page', '')}`, { waitUntil: 'load' });
if (!a.includes('--nojs')) await p.waitForFunction(() => document.documentElement.classList.contains('lit') || !window.__settlers, null, { timeout: 60000 }).catch(() => console.log('not lit'));
const list = opt('y', '0').split(','); let i = 0;
for (const y of list) {
  if (!a.includes('--nojs')) await p.evaluate(async (y) => { const max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, y.startsWith('#') ? document.querySelector(y).offsetTop : y.endsWith('%') ? parseFloat(y) / 100 * max : +y); await new Promise((ok) => setTimeout(ok, 60)); await window.__settle?.(); }, y);
  if (opt('do')) { const r = await p.evaluate(opt('do')); if (r !== undefined) console.log(JSON.stringify(r)); }
  if (opt('wait')) await p.waitForTimeout(+opt('wait'));
  const f = list.length > 1 ? out.replace(/(\.\w+)$/, `-${i++}$1`) : out;
  await p.screenshot({ path: f, fullPage: a.includes('--full') });
}
if (a.includes('--info')) console.log(JSON.stringify(await p.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, parts: [...document.querySelectorAll('[data-light]')].map((e) => [e.id, e.offsetTop, e.offsetHeight]) }))));
await b.close(); srv.close();
