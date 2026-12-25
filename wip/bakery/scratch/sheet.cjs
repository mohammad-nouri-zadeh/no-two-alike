// one browser, many moments, one sheet: node sheet.cjs out.png scale "1280x800@05:12" ...
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = '/srv/run3/pushed/bakery/page', type = { html:'text/html', css:'text/css', js:'text/javascript', webp:'image/webp', woff2:'font/woff2', svg:'image/svg+xml', png:'image/png', webmanifest:'application/manifest+json' };
(async () => {
  const [,, out, scale, ...jobs] = process.argv;
  const srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { console.log('404', q.url); r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[p.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(0);
  const port = srv.address().port, b = await chromium.launch(), shots = [];
  for (const j of jobs) {
    const [size, rest] = j.split('@'), [w, h] = size.split('x').map(Number), [q, full] = rest.split('!');
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await c.newPage();
    p.on('pageerror', e => console.log(j, 'ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(j, m.text()));
    await p.goto(`http://localhost:${port}/${q ? '?now=' + q : ''}`, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    const bad = await p.evaluate(() => { const o = []; const vw = innerWidth; if (document.documentElement.scrollWidth > vw) o.push('sideways ' + document.documentElement.scrollWidth);
      const R = [...document.querySelectorAll('.say, .press:not([hidden]), .undo:not([hidden]), .rye, .order, .hour, .over h2')].filter(e => e.offsetParent).map(e => [e, e.getBoundingClientRect()]);
      for (let i = 0; i < R.length; i++) for (let k = i + 1; k < R.length; k++) { const [a, A] = R[i], [c, C] = R[k]; if (a.contains(c) || c.contains(a)) continue; const x = Math.min(A.right, C.right) - Math.max(A.left, C.left), y = Math.min(A.bottom, C.bottom) - Math.max(A.top, C.top); if (x > 3 && y > 3) o.push(`${a.className}#${a.closest('.bake')?.id || ''} x ${c.className}#${c.closest('.bake')?.id || ''} ${Math.round(x)}x${Math.round(y)}`); }
      if (matchMedia('(min-width:900px) and (min-height:560px) and (min-aspect-ratio:6/5)').matches) for (const [e, r] of R) if (r.right > vw + 1 || r.bottom > innerHeight + 1 || r.top < -1) o.push('off screen ' + e.className + '#' + (e.closest('.bake')?.id || ''));
      return o; });
    if (bad.length) console.log(j, '|', bad.join(' | '));
    shots.push([j, await p.screenshot({ fullPage: !!full })]); await c.close();
  }
  const c = await b.newContext({ viewport: { width: 1900, height: 900 } }), p = await c.newPage();
  await p.setContent(`<body style="margin:0;background:#555;color:#fff;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:12px;padding:10px;align-items:flex-start">` + shots.map(([n, s]) => `<div>${n}<br><img src="data:image/png;base64,${s.toString('base64')}" style="zoom:${scale}"></div>`).join(''));
  await p.waitForTimeout(200); await p.screenshot({ path: out, fullPage: true }); await b.close(); srv.close();
})();
