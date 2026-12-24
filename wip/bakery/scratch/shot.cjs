const { chromium } = require('playwright');
(async () => {
  const [,, url, out, w='1400', h='900', wait='900', dpr='1'] = process.argv;
  const b = await chromium.launch(); const c = await b.newContext({ viewport:{width:+w,height:+h}, ignoreHTTPSErrors:true, deviceScaleFactor:+dpr });
  const p = await c.newPage(); p.on('console', m => console.log(m.type(), m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url.startsWith('http') ? url : 'file://' + url, { waitUntil:'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(+wait);
  await p.screenshot({ path: out }); await b.close();
})();
