#!/usr/bin/env node
// Opens the finished page in a real browser, takes pictures and measures what is on it.
//   look.mjs <file.html[?state=x] | http://localhost:...> [--out look] [--wait 1200] [--steps 5] [--sizes 1024x768,820x1180]
// Run it once for each state that matters (empty, busy, error, finished), each with its own --out.
// Writes: desktop.png, phone.png, desktop-full.png, phone-full.png, step-1..n.png (scrolled views),
//         squint.png (small and grey), look.json (measurements), and prints a report.
// Needs Playwright: npm i -D playwright && npx playwright install chromium
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join, dirname, extname, normalize, sep } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const [target, ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1]; };
if (!target) { console.error('Give an HTML file or a local address.'); process.exit(1); }
let pw;
for (const base of [process.cwd() + '/x.js', import.meta.url, (process.env.NODE_PATH || '/usr/lib/node_modules').split(':')[0] + '/x.js',
  join(dirname(process.execPath), '../lib/node_modules/x.js')]) {
  try { pw = createRequire(base)('playwright'); break; } catch { /* try the next place */ }
}
if (!pw) { console.error('Playwright is missing. Run: npm i -D playwright && npx playwright install chromium'); process.exit(1); }

const out = resolve(opt('out', 'look')); mkdirSync(out, { recursive: true });
const wait = Number(opt('wait', 1200));
let url = target, server;
const [filePath, query] = /^https?:/.test(target) ? [target, ''] : [target.split('?')[0], target.includes('?') ? '?' + target.split('?').slice(1).join('?') : ''];
if (!/^https?:/.test(target)) {
  if (!existsSync(filePath)) { console.error('No such file: ' + filePath); process.exit(1); }
  const file = resolve(filePath), root = dirname(file);
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
  server = createServer(async (q, r) => {
    const p = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    try {
      if (p !== root && !p.startsWith(root + sep)) throw 0;
      const body = await readFile(p); r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(body);
    } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/${encodeURIComponent(file.slice(root.length + 1))}${query}`;
}

// Runs inside the page.
function measure([W, H]) { // the size we asked for: a phone browser widens innerWidth when the page overflows
  const seen = (el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && r.width > 2 && r.height > 2 && !el.closest('[aria-hidden=true]'); };
  const rgb = (c) => { const m = c.match(/[\d.]+/g); if (!m || !/^rgba?\(/.test(c)) return null; return m.map(Number); };
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); const h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; };
  const lum = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const quote = (s) => '"' + s.replace(/\s+/g, ' ').trim().slice(0, 46) + '"';
  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, t = n.textContent.replace(/\s+/g, ' ').trim(), el = n.parentElement;
    if (!t || !el || el.closest('script,style,noscript,svg title') || !seen(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(el);
    texts.push({ t, el, r, size: parseFloat(s.fontSize), s });
  }
  const chars = texts.reduce((a, x) => a + x.t.length, 0) || 1;
  const F = []; // findings: [level, what, examples]
  const add = (level, what, items = []) => F.push({ level, what, examples: [...new Set(items)].slice(0, 5) });

  const tiny = texts.filter((x) => x.size < 12), small = texts.filter((x) => x.size < 14);
  if (tiny.length) add('fix', `${tiny.length} piece(s) of text under 12px`, tiny.map((x) => `${quote(x.t)} ${x.size}px`));
  const share = small.reduce((a, x) => a + x.t.length, 0) / chars;
  if (share > 0.12) add('fix', `${Math.round(share * 100)}% of all text is under 14px`, small.map((x) => `${quote(x.t)} ${x.size}px`));
  const blockText = (el) => (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const scraps = small.filter((x) => x.t.split(' ').length <= 6 && !x.el.closest('button,a,label,table,nav,input,select,figure,[role=img]') && blockText(x.el).split(' ').length <= 6);
  if (scraps.length > 3) add('fix', `${scraps.length} small loose scraps of text`, scraps.map((x) => quote(x.t)));
  const caps = texts.filter((x) => x.t.length > 3 && /[A-Za-z]/.test(x.t) && (x.s.textTransform === 'uppercase' || (x.t === x.t.toUpperCase() && x.t.length > 5 && /[A-Z]{4}/.test(x.t))) && x.size < 20 && parseFloat(x.s.letterSpacing) > 0.3);
  if (caps.length) add('fix', `${caps.length} small letter-spaced capital label(s)`, caps.map((x) => quote(x.t)));
  const heads = [...document.querySelectorAll('h1,h2,h3')].filter(seen);
  const brow = heads.filter((h) => { const p = h.previousElementSibling; return p && seen(p) && !/^H\d|IMG|FIGURE|HEADER|NAV|UL|TABLE/.test(p.tagName) && blockText(p).length > 0 && blockText(p).split(' ').length <= 6 && parseFloat(getComputedStyle(p).fontSize) < parseFloat(getComputedStyle(h).fontSize) * 0.6; });
  if (brow.length) add(brow.length > 1 ? 'fix' : 'look', `${brow.length} heading(s) with a little label above`, brow.map((h) => `${quote(blockText(h.previousElementSibling))} over ${quote(blockText(h))}`));
  const dots = texts.filter((x) => (x.t.match(/ [·•|] /g) || []).length >= 1);
  if (dots.length > 1) add('fix', `${dots.length} line(s) joined with dots or bars`, dots.map((x) => quote(x.t)));
  const arrows = texts.filter((x) => /[→↗➔⟶»]\s*$/.test(x.t) && x.el.closest('a,button'));
  if (arrows.length) add('look', `${arrows.length} link(s) ending in an arrow`, arrows.map((x) => quote(x.t)));
  const nums = texts.filter((x) => /^(0\d|\d\d?\s*\/\s*\d\d?)\.?$/.test(x.t));
  if (nums.length > 1) add('look', `${nums.length} decorative number(s) such as 01, 02. Keep them only if order matters`, nums.map((x) => quote(x.t)));

  const sizes = [...new Set(texts.map((x) => Math.round(x.size)))].sort((a, b) => a - b);
  if (sizes.length > 9) add('look', `${sizes.length} different text sizes: ${sizes.join(', ')}`);
  const long = texts.filter((x) => x.t.length > 200 && x.r.width / x.size > 44);
  if (long.length) add('look', `${long.length} paragraph(s) with very long lines`, long.map((x) => quote(x.t)));

  const cards = {};
  for (const el of document.querySelectorAll('div,li,article,section,a')) {
    if (!seen(el) || !el.parentElement) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect(); if (r.width < 140 || r.height < 90) continue;
    const boxed = parseFloat(s.borderRadius) >= 6 && (s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0 || (rgb(s.backgroundColor)?.[3] ?? 1) > 0.02);
    if (!boxed) continue;
    (cards[[...document.querySelectorAll('*')].indexOf(el.parentElement) + '|' + Math.round(r.width / 8)] ??= []).push(el);
  }
  const trios = Object.values(cards).filter((g) => g.length >= 3);
  if (trios.length) add('look', `${trios.length} row(s) of identical rounded boxes`, trios.map((g) => `${g.length} x ${quote(blockText(g[0]))}`));
  const nested = [...document.querySelectorAll('div,li,article,section')].filter((el) => { const b = (e) => { const s = getComputedStyle(e); return parseFloat(s.borderRadius) >= 8 && (s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0); }; return seen(el) && b(el) && el.parentElement?.closest('div,li,article,section') && b(el.parentElement); });
  if (nested.length) add('look', `${nested.length} box(es) inside a box`, nested.map((e) => quote(blockText(e))));
  const paras = texts.filter((x) => x.t.length > 25);
  const mid = paras.filter((x) => x.s.textAlign === 'center');
  if (paras.length > 4 && mid.length / paras.length > 0.5) add('look', `${Math.round(100 * mid.length / paras.length)}% of the text is centred`);

  const all = [...document.querySelectorAll('body *')].filter(seen);
  const clip = all.filter((e) => { const s = getComputedStyle(e); return /text/.test(s.webkitBackgroundClip || s.backgroundClip) && /gradient/.test(s.backgroundImage); });
  if (clip.length) add('fix', `${clip.length} piece(s) of gradient text`, clip.map((e) => quote(blockText(e))));
  const purple = all.filter((e) => { const s = getComputedStyle(e); const cs = [s.backgroundColor, ...(s.backgroundImage.match(/rgba?\([^)]+\)/g) || [])].map(rgb).filter((c) => c && (c[3] ?? 1) > 0.3); const r = e.getBoundingClientRect(); return r.width * r.height > 1500 && cs.some((c) => { const [h, S, l] = hsl(c); return h > 238 && h < 292 && S > 0.45 && l > 0.3 && l < 0.8; }); });
  if (purple.length) add('look', `${purple.length} area(s) in the indigo-violet range`);
  let ground = null; for (const e of [document.body, document.documentElement]) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && (c[3] ?? 1) > 0.5) { ground = c.slice(0, 3); break; } }
  ground ??= [255, 255, 255];
  { const [h, S, l] = hsl(ground); if (h > 25 && h < 62 && S > 0.12 && l > 0.88 && l < 0.985) add('look', 'The page ground is cream. Is there a cream thing in the subject?'); if (l < 0.09) add('look', 'The page ground is near-black. Does the subject live in the dark?'); }

  const solidBehind = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none' || /^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) return null; const c = rgb(s.backgroundColor); if (!c) return null; const a = c[3] ?? 1; if (a > 0.98) return c; if (a > 0.02) return null; if (s.position === 'absolute' || s.position === 'fixed') return null; } return ground; };
  const low = texts.filter((x) => { const f = rgb(x.s.color), b = solidBehind(x.el); if (!f || !b || (f[3] ?? 1) < 0.98) return false; const [p, q] = [lum(f), lum(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05) < (x.size >= 24 || (x.size >= 18.6 && +x.s.fontWeight >= 700) ? 3 : 4.5); });
  if (low.length) add('fix', `${low.length} piece(s) of text with too little contrast`, low.map((x) => quote(x.t)));
  if (document.documentElement.scrollWidth > W + 1) { const wide = all.filter((e) => e.getBoundingClientRect().right > W + 1).slice(-3); add('fix', `The page scrolls sideways by ${document.documentElement.scrollWidth - W}px`, wide.map((e) => `<${e.tagName.toLowerCase()} class="${e.className?.baseVal ?? e.className}">`)); }
  const noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')); if (noAlt.length) add('fix', `${noAlt.length} image(s) without alt text`, noAlt.map((i) => i.src.split('/').pop()));
  const broken = [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth && i.loading !== 'lazy'); if (broken.length) add('fix', `${broken.length} image(s) did not load`, broken.map((i) => i.src));
  const cut = texts.filter((x) => { const e = x.el, s = x.s; return (s.overflow === 'hidden' || s.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 2 && s.textOverflow !== 'ellipsis'; });
  if (cut.length) add('look', `${cut.length} piece(s) of text cut off by their box`, cut.map((x) => quote(x.t)));
  const acts = [...document.querySelectorAll('a,button,input,select,[role=button]')].filter(seen);
  if (W < 500) { const s = acts.filter((e) => { const r = e.getBoundingClientRect(); return (r.height < 24 || r.width < 24) && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline') && e.type !== 'range'; }); if (s.length) add('fix', `${s.length} touch target(s) under 24px`, s.map((e) => quote(blockText(e) || e.getAttribute('aria-label') || e.tagName))); }

  const fam = {}; for (const x of texts) { const f = x.s.fontFamily.split(',')[0].replace(/["']/g, '').trim(); fam[f] = (fam[f] || 0) + x.t.length; }
  const loaded = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')));
  const declared = new Set([...document.fonts].map((f) => f.family.replace(/["']/g, '')));
  const missing = Object.keys(fam).filter((f) => declared.has(f) && !loaded.has(f)); if (missing.length) add('fix', `Font declared but not loaded: ${missing.join(', ')}`);

  const zone = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const x = (r.left + r.right) / 2 / W, y = (r.top + r.bottom) / 2 / H; if (y > 1 || y < 0) return 'below the first screen'; const wide = r.width > W * 0.8; return `${y < 0.33 ? 'top' : y < 0.67 ? 'middle' : 'bottom'} ${wide ? 'full width' : x < 0.38 ? 'left' : x < 0.62 ? 'centre' : 'right'}`; };
  const isButton = (e) => { const s = getComputedStyle(e), c = rgb(s.backgroundColor); return (c && (c[3] ?? 1) > 0.5) || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) >= 1; };
  const area = (e) => { const r = e.getBoundingClientRect(); return r.top < H && r.bottom > 0 ? r.width * r.height : 0; };
  const firstAct = acts.filter((e) => /^(A|BUTTON)$/.test(e.tagName) && !e.closest('nav') && isButton(e) && area(e) > 0).sort((a, b) => area(b) - area(a))[0] || null;
  const bar = (e) => /^(HEADER|FOOTER)$/.test(e.tagName) || /fixed|sticky/.test(getComputedStyle(e).position);
  const menu = [...document.querySelectorAll('nav,[role=navigation]')].find(seen) || all.find((e) => bar(e) && area(e) > 0 && [...e.querySelectorAll('a[href^="#"],a[href]:not([href^="tel:"]):not([href^="mailto:"])')].filter(seen).length > 1) || null;
  const first = texts.filter((x) => x.r.top < H && x.r.bottom > 0);
  return {
    findings: F,
    positions: { headline: zone(heads.find((h) => h.tagName === 'H1') || heads[0]), menu: zone(menu), action: zone(firstAct), align: heads[0] ? getComputedStyle(heads[0]).textAlign : null },
    facts: { ground: `rgb(${ground.join(' ')})`, fonts: Object.entries(fam).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f, n]) => `${f} ${Math.round(100 * n / chars)}%`), sizes, wordsOnFirstScreen: first.reduce((a, x) => a + x.t.split(' ').length, 0), pageScreens: +(document.documentElement.scrollHeight / H).toFixed(1) },
  };
}

// Also runs inside the page, at every scroll position: two texts drawn over each other with nothing solid between them.
function collisions() {
  const list = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement; if (!n.textContent.trim() || !el || el.closest('script,style,noscript,svg,[aria-hidden=true]')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    // A line box is taller than its letters, so take the middle part.
    for (const q of range.getClientRects()) { const c = q.height * 0.22, r = { left: q.left, right: q.right, top: q.top + c, bottom: q.bottom - c, width: q.width, height: q.height - 2 * c }; if (r.width > 8 && r.bottom > 0 && r.top < innerHeight && el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false) list.push({ el, r, t: n.textContent.trim().slice(0, 30) }); }
  }
  const solid = (e) => { const s = getComputedStyle(e), m = s.backgroundColor.match(/[\d.]+/g)?.map(Number) || []; return s.backgroundImage !== 'none' || (m.length === 3 ? true : (m[3] ?? 0) > 0.9); };
  const hits = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const x0 = Math.max(a.r.left, b.r.left), x1 = Math.min(a.r.right, b.r.right), y0 = Math.max(a.r.top, b.r.top), y1 = Math.min(a.r.bottom, b.r.bottom);
    if (x1 - x0 < 6 || y1 - y0 < Math.min(a.r.height, b.r.height) * 0.35) continue;
    const stack = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2), p = stack.indexOf(a.el), q = stack.indexOf(b.el);
    if (p < 0 || q < 0 || stack.slice(Math.min(p, q), Math.max(p, q)).some(solid)) continue;
    hits.add(`"${a.t}" and "${b.t}"`);
  }
  return [...hits];
}

const args = opt('chromium-args') ? opt('chromium-args').split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await pw.chromium.launch({ args });
const report = {}; const errors = [];
try {
  const extra = (opt('sizes') || '').split(',').map((x) => x.match(/^(\d+)x(\d+)$/)).filter(Boolean).map((m) => [m[0], +m[1], +m[2]]);
  for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 844], ...extra]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: name === 'phone', isMobile: name === 'phone', ignoreHTTPSErrors: !!process.env.HTTPS_PROXY });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`${name}: ${r.status()} ${r.url()}`); });
    page.on('requestfailed', (r) => errors.push(`${name}: could not load ${r.url()}`));
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]));
    await page.waitForTimeout(wait);
    await page.screenshot({ path: join(out, `${name}.png`) });
    report[name] = await page.evaluate(measure, [w, h]);
    const over = new Set(await page.evaluate(collisions));
    const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const steps = total > 40 ? Math.min(Number(opt('steps', 5)), 12) : 0;
    for (let i = 1; i <= steps; i++) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), (total * i) / steps);
      await page.waitForTimeout(450);
      await page.screenshot({ path: join(out, `${name}-step-${i}.png`) });
      for (const x of await page.evaluate(collisions)) over.add(x);
    }
    if (over.size) report[name].findings.push({ level: 'fix', what: `${over.size} place(s) where two texts lie on top of each other, some only while scrolling`, examples: [...over].slice(0, 5) });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(out, `${name}-full.png`), fullPage: true });
    if (name === 'desktop') {
      const b = await ctx.newPage(); await b.setViewportSize({ width: 360, height: 225 });
      const png = (await readFile(join(out, 'desktop.png'))).toString('base64');
      await b.setContent(`<body style="margin:0"><img style="width:360px;filter:grayscale(1) blur(1px)" src="data:image/png;base64,${png}">`);
      await b.screenshot({ path: join(out, 'squint.png') });
      // The colour that really covers most of the first screen, whatever the CSS says.
      report.desktop.facts.mostly = await b.evaluate(() => { const i = document.images[0], c = document.createElement('canvas'); c.width = 120; c.height = 75; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 120, 75); const d = x.getImageData(0, 0, 120, 75).data, n = {}; for (let k = 0; k < d.length; k += 4) { const q = [d[k], d[k + 1], d[k + 2]].map((v) => Math.min(255, Math.round(v / 24) * 24)).join(' '); n[q] = (n[q] || 0) + 1; } const [a, m] = Object.entries(n).sort((p, q) => q[1] - p[1])[0]; return `rgb(${a}) on ${Math.round(m / 90)}%`; });
    }
    await ctx.close();
  }
} finally { await browser.close(); server?.close(); }

function extraNames() { return Object.keys(report).filter((n) => n !== 'desktop' && n !== 'phone'); }
writeFileSync(join(out, 'look.json'), JSON.stringify({ positions: report.desktop.positions, desktop: report.desktop, phone: report.phone, sizes: Object.fromEntries(extraNames().map((n) => [n, report[n]])), errors }, null, 2));
for (const [n, r] of Object.entries(report)) {
  console.log(`\n${n.toUpperCase()}  ground ${r.facts.ground}${r.facts.mostly ? `, first screen mostly ${r.facts.mostly}` : ''}; fonts ${r.facts.fonts.join(', ')}; sizes ${r.facts.sizes.join(' ')}; ${r.facts.wordsOnFirstScreen} words on the first screen; ${r.facts.pageScreens} screens long`);
  console.log('  Places: ' + Object.entries(r.positions).map(([k, v]) => `${k} ${v ?? 'none'}`).join(', '));
  if (!r.findings.length) console.log('  Nothing measured looks wrong.');
  for (const f of r.findings) { console.log(`  [${f.level}] ${f.what}`); for (const e of f.examples) console.log(`          ${e}`); }
}
if (errors.length) { console.log('\nERRORS'); for (const e of [...new Set(errors)]) console.log('  ' + e); }
console.log(`\nPictures are in ${out}. Open them: a clean report says nothing about whether it looks good.`);
const fixes = Object.values(report).flatMap((r) => r.findings).filter((f) => f.level === 'fix').length + errors.length;
process.exit(fixes ? 1 : 0);
