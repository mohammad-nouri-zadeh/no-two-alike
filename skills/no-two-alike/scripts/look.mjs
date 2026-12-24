#!/usr/bin/env node
// The eyes: opens a finished page in a real browser, photographs it and measures what cannot be seen in the code.
// `node look.mjs --help` explains everything. The part that runs inside the page is look-inside.js.
// Needs Playwright: npm i -D playwright && npx playwright install chromium
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { basename, dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const HELP = `look.mjs opens a finished page in a real browser, photographs it and measures it.
Open the pictures afterwards: a clean report does not mean that the page is good.

  node look.mjs index.html                       everything
  node look.mjs index.html --quick               pictures, film and main checks, for the rounds in between
  node look.mjs "index.html?state=empty" --out look-empty          one run for each state that matters
  node look.mjs index.html --do "click text=Menu" --out look-menu  the same for a state without an address
  node look.mjs index.html --film 20-45          only a finer film of that part of the scroll
  node look.mjs index.html --share share.jpg     only a 1200x630 picture for links. If the first screen does not fit into that
                                                 size, make a small share.html with the thing and the name, and give that
  node look.mjs --compare a.html b.html c.html   only the first screens next to each other
A page is a file, a folder with an index.html, or an address such as http://localhost:3000.

Options
  --mode persuade    what the page is for: persuade, operate (a tool), read, experience. Decides what counts as a fault
  --out look         folder for the pictures and look.json
  --plan plan.json   checks that each entry of its "facts" list is on the page. A plan.json next to the page is found
  --do "a; b; c"     steps before the pictures. Each target is a CSS selector or text=Words; quote one with spaces
                       click <target>        hover <target>          type <target> <words>
                       press <key> [times]   wait <milliseconds>     drag <target> <pixels right> <pixels down>
                       scroll 40%            scroll <target>
  --sizes 1024x768,820x1180   more screens, for example a tablet on a wall
  --wait 1200        least time after loading, in milliseconds
  --steps 5          number of full-size pictures on the way down
  --chromium-args    replaces the start options of the browser

In the folder
  film.png, film-phone.png   the page at 11 scroll positions on one sheet (over time when it fits one screen)
  desktop.png, phone.png     the first screen       desktop-step-1.png ...  full-size views on the way down
  desktop-full.png ...       the whole page. Fixed bars sit in the middle and pinned scenes look empty: that is normal
  mute.png                   the first screen without its words
  squint.png                 the first screen small, grey and out of focus
  do.png, do-phone.png       one picture after each step of --do
  look.json                  all measurements, also those that are not printed

In the report
  [fix]  is wrong: repair it.     [look]  may be right: open the picture and decide.
  The exit code is 1 when there is a [fix].`;

// ------------------------------------------------------------------ command line

const FLAGS = ['help', 'quick', 'compare'];
const VALUES = ['mode', 'out', 'plan', 'do', 'film', 'share', 'sizes', 'wait', 'steps', 'chromium-args'];
const MODES = ['persuade', 'operate', 'read', 'experience'];
const die = (message) => { console.error(message); process.exit(1); };

function readArguments(argv) {
  const o = { pages: [] };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].startsWith('--') ? argv[i].slice(2) : null;
    if (key === null) o.pages.push(argv[i]);
    else if (FLAGS.includes(key)) o[key] = true;
    else if (!VALUES.includes(key)) die(`There is no option --${key}. Try --help.`);
    else if (argv[i + 1] === undefined) die(`--${key} needs a value. Try --help.`);
    else if (key === 'do' && o.do) o.do += '; ' + argv[++i];
    else o[key] = argv[++i];
  }
  return o;
}

const o = readArguments(process.argv.slice(2));
if (o.help) { console.log(HELP); process.exit(0); }
if (!o.pages.length) die('Give an HTML file or a local address. Try --help.');
if (o.mode && !MODES.includes(o.mode)) die(`--mode is one of ${MODES.join(', ')}.`);
const out = resolve(o.out || 'look');
const began = Date.now();
const DESKTOP = { name: 'desktop', w: 1440, h: 900 }, PHONE = { name: 'phone', w: 390, h: 844, phone: true };

// ------------------------------------------------------------------ pages from files

const TYPES = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json',
  webmanifest: 'application/manifest+json', txt: 'text/plain', vtt: 'text/vtt', wasm: 'application/wasm',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json',
};
const servers = [];

// Gives a page an address: starts a small server in its folder, or returns the address as it is.
async function address(target) {
  if (/^https?:/.test(target)) {
    return { url: target, folder: null, local: /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|[^/]+\.(local|test)\b)/.test(target) };
  }
  const [path, ...query] = target.split('?');
  let file = resolve(path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) die(`No such file: ${file}`);
  const root = dirname(file);
  const server = createServer(async (q, r) => {
    try {
      const asked = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[\\/])+/, '');
      // "../img/a.webp" arrives here as "/img/a.webp", so look one and two folders higher as well.
      const wanted = [root, dirname(root), dirname(dirname(root))].map((r) => join(r, asked)).find((f) => existsSync(f)) || join(root, asked);
      const body = await readFile(wanted), type = TYPES[extname(wanted).slice(1).toLowerCase()] || 'application/octet-stream';
      const part = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); // without this a video stays on its first picture
      if (part) {
        const from = +part[1], to = Math.min(part[2] ? +part[2] : Infinity, body.length - 1);
        r.writeHead(206, { 'content-type': type, 'content-range': `bytes ${from}-${to}/${body.length}`, 'accept-ranges': 'bytes' });
        return r.end(body.subarray(from, to + 1));
      }
      const zip = /^(text|application\/(json|manifest))|svg|gltf\+json/.test(type); // as a real server would send it
      r.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', ...(zip ? { 'content-encoding': 'gzip' } : {}) });
      r.end(zip ? gzipSync(body) : body);
    } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  servers.push(server);
  const search = query.length ? '?' + query.join('?') : '';
  return { url: `http://127.0.0.1:${server.address().port}/${encodeURIComponent(basename(file))}${search}`, folder: root, local: true };
}

// ------------------------------------------------------------------ the browser

function findPlaywright() {
  const node = dirname(process.execPath), extra = (process.env.NODE_PATH || '/usr/lib/node_modules').split(process.platform === 'win32' ? ';' : ':');
  const places = [process.cwd() + '/x.js', import.meta.url, ...extra.map((p) => p + '/x.js'), join(node, '../lib/node_modules/x.js'), join(node, 'node_modules/x.js')];
  for (const place of places) try { return createRequire(place)('playwright'); } catch { /* try the next place */ }
  return die('Playwright is missing. Run: npm i -D playwright && npx playwright install chromium');
}

const INSIDE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'look-inside.js'), 'utf8');
// Without a graphics card, WebGL has to be drawn by the processor. It is slow, but it is there.
const START = o['chromium-args']?.split(' ') || ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let browser;

async function startBrowser() {
  const { chromium } = findPlaywright();
  let why;
  for (const channel of [undefined, 'chrome', 'msedge']) try { return await chromium.launch({ args: START, channel }); } catch (e) { why ??= e; }
  return die(`No browser starts here. Run: npx playwright install chromium\n${why.message.split('\n')[0]}`);
}

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ask = (page, name, arg) => page.evaluate(([n, a]) => window.__look[n](a), [name, arg]);
// Waits until the screen is at rest. Returns false when it never comes to rest.
const settle = (page, times) => ask(page, 'settle', times).catch(() => false);
const jpeg = async (page) => 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
const write = (file, dataUrl) => writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

// What the browser says about its own software drawing, or repeats about files that are reported anyway.
const CHATTER = /GL Driver Message|GPU stall|swiftshader|software WebGL|WebGL.*deprecated|favicon|^Failed to load resource|preloaded (using link preload|intentionally)|DevTools/i;

function newContext({ w, h, phone = false, calm = false, script = true, sharp = 1 }) {
  return browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: sharp, isMobile: phone, hasTouch: phone, javaScriptEnabled: script,
    reducedMotion: calm ? 'reduce' : 'no-preference', bypassCSP: true, ignoreHTTPSErrors: !!process.env.HTTPS_PROXY,
  });
}

// Opens the page in a fresh browser profile, waits until it has loaded and is at rest.
async function visit(url, size) {
  const { w, h, script = true, safe = false } = size, ctx = await newContext(size);
  if (script) await ctx.addInitScript(`${INSIDE}\nif (window.__look) Object.assign(window.__look, { w: ${w}, h: ${h} });`);
  const page = await ctx.newPage(), log = { errors: new Set(), warnings: new Set(), files: new Map(), sent: false };
  // While buttons are tried out, nothing may be sent, ordered or deleted.
  if (safe) await ctx.route('**/*', (r) => {
    if (/^(GET|HEAD|OPTIONS)$/.test(r.request().method())) return r.continue();
    log.sent = true;
    return r.abort();
  });
  const line = (s) => s.split('\n')[0].slice(0, 140);
  const short = (u) => { try { u = decodeURI(u); } catch { /* keep it as it is */ } return u.replace(new URL(url).origin, '').slice(0, 100); };
  page.on('pageerror', (e) => log.errors.add(`Error in the page: ${line(e.message)}`));
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) log.errors.add(`Not found (${r.status()}): ${short(r.url())}`); });
  page.on('requestfailed', (r) => { if (!/ABORTED/.test(r.failure()?.errorText || '')) log.errors.add(`Could not load ${short(r.url())}`); });
  page.on('requestfinished', (r) => r.sizes().then((s) => log.files.set(short(r.url()), s.responseBodySize), () => {}));
  page.on('console', (m) => {
    if (CHATTER.test(m.text())) return;
    if (m.type() === 'error') log.errors.add(`Error in the console: ${line(m.text())}`);
    if (m.type() === 'warning') log.warnings.add(line(m.text()));
  });
  try { await page.goto(url, { waitUntil: 'commit', timeout: 20000 }); } catch { throw new Error(`Cannot open ${url}. Is the server running?`); }
  await page.waitForLoadState('load', { timeout: 20000 }).catch(() => log.errors.add('The page is still loading after 20 seconds'));
  if (script) {
    await page.evaluate(() => Promise.race([document.fonts.ready.then(() => 0), new Promise((ok) => setTimeout(ok, 5000))]));
    await settle(page, { least: Number(o.wait || 1200), limit: 5000 });
  }
  return { ctx, page, log };
}

// ------------------------------------------------------------------ steps of --do

function readSteps(text) {
  const bare = (s) => s.trim().replace(/^"([\s\S]*)"$/, '$1');
  return (text.match(/(?:"[^"]*"|[^;"])+/g) || []).map((s) => s.trim()).filter(Boolean).map((raw) => {
    const [, verb, rest = ''] = raw.match(/^(\w+)\s*([\s\S]*)$/) || [];
    const bad = (hint) => die(`--do does not understand "${raw}". Write it like this: ${hint}`);
    if (verb === 'click' || verb === 'hover') return rest ? { raw, verb, target: bare(rest) } : bad(`${verb} .button`);
    if (verb === 'wait') return +rest > 0 ? { raw, verb, ms: +rest } : bad('wait 500');
    if (verb === 'scroll') {
      if (!rest) return bad('scroll 40%');
      return /^\d+%$/.test(rest) ? { raw, verb, percent: parseInt(rest, 10) } : { raw, verb, target: bare(rest) };
    }
    if (verb === 'press') {
      const m = rest.match(/^(\S+)(?:\s+(\d+))?$/);
      return m ? { raw, verb, key: m[1], times: +(m[2] || 1) } : bad('press ArrowRight 5');
    }
    if (verb === 'drag') {
      const m = rest.match(/^([\s\S]+?)\s+(-?\d+)\s+(-?\d+)$/);
      return m ? { raw, verb, target: bare(m[1]), dx: +m[2], dy: +m[3] } : bad('drag .head 0 -120');
    }
    if (verb === 'type') {
      const m = rest.match(/^("[^"]+"|\S+)\s+([\s\S]+)$/);
      return m ? { raw, verb, target: bare(m[1]), words: bare(m[2]) } : bad('type #name Elena');
    }
    return die(`--do does not know "${verb || raw}". It knows click, hover, type, press, drag, scroll and wait.`);
  });
}

// How alike two names are, 0 to 1, by the pairs of letters they share.
function alike(a, b) {
  const pairs = (s) => { const t = s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return new Set([...t].slice(1).map((c, i) => t[i] + c)); };
  const p = pairs(a), q = pairs(b);
  return p.size + q.size ? (2 * [...p].filter((x) => q.has(x)).length) / (p.size + q.size) : 0;
}

async function findTarget(page, target) {
  const words = /^[a-z]+$/i.test(target) || /[^\w\s#.:[\]="'>*(),~+^$|-]/.test(target);
  let hidden = false;
  for (const q of words ? [target, `text=${target}`] : [target]) {
    const all = page.locator(q), first = all.locator('visible=true').first();
    try { await first.waitFor({ state: 'visible', timeout: 1200 }); return first; } catch { hidden ||= (await all.count().catch(() => 0)) > 0; }
  }
  if (hidden) throw new Error(`"${target}" is on the page but cannot be seen`);
  const names = await page.evaluate(() => [...document.querySelectorAll('a,button,input,select,textarea,label,summary,[id],[class]')].flatMap((e) => {
    const say = e.matches('a,button,input,select,textarea,label,summary') ? (e.innerText || e.getAttribute('aria-label') || e.placeholder || '').replace(/\s+/g, ' ').trim() : '';
    return [...(say && say.length < 60 ? [`text=${say}`] : []), ...(e.id ? [`#${e.id}`] : []), ...[...e.classList].map((c) => `.${c}`)];
  }));
  const bare = (n) => n.replace(/^text=/, ''), same = (n) => (/^text=/.test(target) === /^text=/.test(n) ? 0.1 : 0);
  const best = [...new Set(names)].map((n) => [alike(bare(target), bare(n)) + same(n), n]).sort((a, b) => b[0] - a[0]).slice(0, 5);
  throw new Error(`nothing on the page matches "${target}". Closest: ${best.map(([, n]) => n).join('   ') || 'nothing has a name'}`);
}

// Carries out the steps and photographs the page after each. Returns the pictures and what went wrong.
async function perform(page, steps, phone) {
  const frames = [{ src: await jpeg(page), label: 'before' }];
  for (const [i, s] of steps.entries()) {
    const label = `${i + 1}. ${s.raw}`;
    if (phone && s.verb === 'hover') continue; // a finger cannot hover
    try {
      const thing = s.target ? await findTarget(page, s.target) : null;
      if (s.verb === 'click') await thing.click({ timeout: 3000 });
      if (s.verb === 'hover') await thing.hover({ timeout: 3000 });
      if (s.verb === 'wait') await pause(s.ms);
      if (s.verb === 'press') for (let n = 0; n < s.times; n++) await page.keyboard.press(s.key);
      if (s.verb === 'type') await ((await thing.evaluate((e) => e.tagName === 'SELECT')) ? thing.selectOption(s.words) : thing.fill(s.words));
      if (s.verb === 'scroll' && thing) await thing.scrollIntoViewIfNeeded();
      if (s.verb === 'scroll' && !thing) { const { total } = await ask(page, 'page'); await ask(page, 'go', (total * s.percent) / 100); }
      if (s.verb === 'drag') {
        await thing.scrollIntoViewIfNeeded();
        const b = await thing.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y); await page.mouse.down();
        for (let n = 1; n <= 12; n++) {
          await page.mouse.move(x + (s.dx * n) / 12, y + (s.dy * n) / 12); await pause(25);
          if (n === 6) frames.push({ src: await jpeg(page), label: `${label} (half way)` });
        }
        await page.mouse.up();
      }
    } catch (e) {
      const covered = /intercepts pointer events/.test(e.message);
      const why = covered ? 'something else lies on top of it' : e.message.split('\n')[0].replace(/^[\w.]+: /, '').slice(0, 300);
      return { frames, failed: `Step ${i + 1} of --do, "${s.raw}", did not work: ${why}` };
    }
    await settle(page, { least: 200, limit: 2500 });
    frames.push({ src: await jpeg(page), label });
  }
  return { frames };
}

// ------------------------------------------------------------------ pictures made of pictures

const safe = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// Puts pictures on one sheet with a label over each, and a note in the last place.
async function sheet(file, frames, { cols, width = 1600, note = '' }) {
  const gap = 12, w = Math.floor((width - gap * (cols + 1)) / cols), ctx = await newContext({ w: width, h: 800 }), page = await ctx.newPage();
  const cell = (f) => `<div><p>${safe(f.label)}</p>${[f.src].flat().map((s) => `<img src="${s}">`).join('')}</div>`;
  await page.setContent(`<style>body{margin:0;background:#3b3b3b;color:#fff;font:600 17px/1.35 Arial,Helvetica,sans-serif}
    main{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:${gap}px;padding:${gap}px;align-items:start}
    img{display:block;width:100%}img+img{width:45%;margin-top:${gap}px}
    p{margin:0 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}aside{align-self:end;font-weight:400;color:#ddd}</style>
    <main>${frames.map(cell).join('')}${note ? `<aside>${note}</aside>` : ''}</main>`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  await page.locator('main').screenshot({ path: join(out, file) });
  await ctx.close();
}
const columns = (n, phone) => (phone ? Math.min(6, Math.max(3, n + 1)) : n < 4 ? 2 : 3);

let darkroom; // a page of its own in which pictures are measured
async function dark(what, ...args) {
  darkroom ??= (async () => { const p = await (await newContext({ w: 800, h: 600 })).newPage(); await p.evaluate(INSIDE); return p; })();
  return (await darkroom).evaluate(([n, a]) => window.__look.darkroom[n](...a), [what, args]);
}

// ------------------------------------------------------------------ the looks

// Desktop, phone and further sizes: pictures, film, movement, and everything that can be read from the page.
async function photograph(url, { name, w, h, phone = false, film = true, steps = null, facts = false }) {
  const { ctx, page, log } = await visit(url, { w, h, phone }), r = { log };
  const save = (file, options = {}) => page.screenshot({ path: join(out, file), ...options });
  if (steps) {
    const done = await perform(page, steps, phone);
    r.failed = done.failed;
    const note = `${name}, ${w} x ${h}. One picture after each step.`;
    await sheet(phone ? 'do-phone.png' : 'do.png', done.frames, { cols: columns(done.frames.length, phone), note });
  }
  const { total, high, screens, inside, gl, y } = await ask(page, 'page');
  Object.assign(r, { screens, inside, gl });
  const front = await jpeg(page);
  if (phone) { // twice as sharp, so that small text can be read
    const cdp = await ctx.newCDPSession(page), clip = { x: 0, y: inside ? 0 : y, width: w, height: h, scale: 2 };
    writeFileSync(join(out, `${name}.png`), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip })).data, 'base64'));
  } else await save(`${name}.png`);
  Object.assign(r, await ask(page, 'first'));
  if (name === 'desktop') {
    Object.assign(r, await dark('portrait', front));
    write(join(out, 'squint.png'), await dark('squint', front));
  }
  r.loading = await ask(page, 'calm');

  // On the way down: the film, the full-size pictures, and samples of everything that can move.
  const parts = total <= high * 0.15 ? 0 : [10, 5, 4].find((n) => total / n >= high * 0.2) || 2;
  const pictures = total > 40 ? Math.min(+(o.steps || 5), 12) : 0;
  const wanted = new Map([[0, {}]]), at = (p) => wanted.get(p) || wanted.set(p, {}).get(p);
  if (film) for (let i = 0; i <= parts; i++) at(parts ? +(i / parts).toFixed(4) : 0).film = true;
  for (let i = 1; i <= pictures; i++) at(+(i / pictures).toFixed(4)).step = i;
  const frames = [], over = new Set(), pale = new Map();
  let last = -Infinity;
  for (const [p, { film: shoot, step }] of [...wanted].sort((a, b) => a[0] - b[0])) {
    // Pass by what lies between two stops, as a visitor would.
    for (let hop = Math.max(last, 0) + high * 0.8; hop < total * p - high * 0.3; hop += high * 0.8) { await ask(page, 'go', hop); await pause(70); }
    await ask(page, 'go', total * p);
    const rest = await settle(page, { least: 220, limit: gl ? 3000 : 1600 }), stop = await ask(page, 'stop');
    const src = shoot || stop.onPictures.length ? await jpeg(page) : null;
    if (step) await save(`${name}-step-${step}.png`);
    await pause(rest ? 60 : 160);
    await ask(page, 'later');
    for (const x of stop.overlaps) over.add(x);
    if (shoot && Math.abs(stop.y - last) > 2) frames.push({ src, label: `${total ? Math.round((100 * stop.y) / total) : 0}%` });
    if (stop.onPictures.length) {
      const ratios = await dark('readable', src, stop.onPictures.map(({ colour, lines }) => ({ colour, lines })));
      stop.onPictures.forEach((x, i) => { if (!(pale.get(x.t)?.ratio >= ratios[i])) pale.set(x.t, { ratio: ratios[i], big: x.big }); });
    }
    last = stop.y;
  }
  r.overlaps = [...over];
  r.pale = [...pale].filter(([, x]) => x.ratio < (x.big ? 2 : 3)).map(([t, x]) => `${t} ${x.ratio}:1`);
  r.moves = await ask(page, 'moves');
  r.moves.unseen = await reallyUnseen(page, r.moves.unseen, high);
  await ask(page, 'go', 0);
  await settle(page, { least: 200, limit: 1200 });
  await save(`${name}-full.png`, { fullPage: true });
  Object.assign(r, await ask(page, 'check', { phone, mode: o.mode }));
  r.scrolling = await ask(page, 'calm', r.loading.now);
  if (name === 'desktop') {
    r.head = await ask(page, 'head');
    const shares = await Promise.all(frames.map((f) => dark('covers', f.src, r.facts.ground)));
    r.groundShare = shares.reduce((a, b) => a + b, 0) / (shares.length || 1);
  }
  if (facts) r.said = await ask(page, 'words');
  r.legible = await ask(page, 'legible');
  if (name === 'desktop') { // last, because it changes the page
    await ask(page, 'go', 0);
    await ask(page, 'mute');
    await settle(page, { least: 200, limit: 1200 });
    const mute = await jpeg(page);
    write(join(out, 'mute.png'), mute);
    r.shape = await dark('shape', mute);
  }
  await ctx.close();
  if (!film) return r;

  const file = phone ? 'film-phone.png' : 'film.png', title = `${name}, ${w} x ${h}`;
  if (parts) {
    const same = await Promise.all(frames.slice(1).map((f, i) => dark('differ', frames[i].src, f.src).then((n) => n < w * h * 0.002)));
    r.film = { stops: frames.length, same: same.filter(Boolean).length };
    const note = `${title}<br>${screens} screens long${inside ? `, scrolls inside ${safe(inside)}` : ''}<br>Finer: --film 20-45`;
    await sheet(file, frames, { cols: columns(frames.length, phone), note });
  } else if (!steps) r.time = await filmTime(url, { w, h, phone, file, title });
  return r;
}

// Text that was invisible at every stop may only show between two of them. Look again, more slowly.
async function reallyUnseen(page, list, high) {
  const still = [];
  for (const { quote, y } of list.slice(0, 6)) {
    for (const part of [0.8, 0.5, 0.2]) {
      await ask(page, 'go', Math.max(0, y - high * part));
      await settle(page, { least: 250, limit: 900 });
      await ask(page, 'stop');
    }
    if ((await ask(page, 'moves')).unseen.some((x) => x.quote === quote)) still.push(quote);
  }
  return still;
}

// A page that fits one screen has no scroll to film: film the first seconds, then the mouse wheel in case it listens.
async function filmTime(url, { w, h, phone, file, title }) {
  const ctx = await newContext({ w, h, phone }), page = await ctx.newPage(), frames = [];
  const differs = async (src, part) => !frames.length || (await dark('differ', frames.at(-1).src, src)) > w * h * part;
  await page.goto(url, { waitUntil: 'commit' });
  const start = Date.now();
  for (const s of [0.2, 0.5, 0.9, 1.4, 2, 3, 4, 5]) {
    await pause(Math.max(0, start + s * 1000 - Date.now()));
    const src = await jpeg(page), seconds = (Date.now() - start) / 1000;
    if (await differs(src, 0.0005)) frames.push({ src, label: `${seconds.toFixed(1)} s after opening` });
  }
  const moments = frames.length;
  if (!phone) {
    await page.mouse.move(w / 2, h / 2);
    for (let i = 1; i <= 4; i++) {
      await page.mouse.wheel(0, 500); await pause(500);
      const src = await jpeg(page);
      if (!(await differs(src, 0.002))) break;
      frames.push({ src, label: `after ${i} turn${i > 1 ? 's' : ''} of the wheel` });
    }
  }
  await ctx.close();
  const note = `${title}<br>The page fits one screen, so this is time and not scroll.<br>Moments that look the same are left out.`;
  await sheet(file, frames, { cols: columns(frames.length, phone), note });
  return { moments, wheel: frames.length - moments };
}

// A visitor with a mouse and a keyboard: waits, points, tabs, presses. In a profile of its own, because it changes the page.
async function handle(url, local, r) {
  const { ctx, page, log } = await visit(url, { ...DESKTOP, safe: true }), { w, h } = DESKTOP;
  const { total, gl } = await ask(page, 'page'), wait = (ms) => settle(page, { least: ms, limit: gl ? 2500 : 900 });

  // 1. Hands off for two seconds.
  await ask(page, 'remember'); await ask(page, 'stop'); await pause(2000); await ask(page, 'later'); await ask(page, 'changed', true);
  const itself = (await ask(page, 'moves')).itself;
  r.canPause = await ask(page, 'pause');

  // 2. Does the wheel move a page that is longer than the screen?
  await page.mouse.move(w / 2, h / 2);
  if (total > 40) {
    await ask(page, 'mark'); await page.mouse.wheel(0, 400); await pause(500);
    r.stuck = (await ask(page, 'page')).y < 5 && !(await ask(page, 'since')).any;
    await ask(page, 'go', 0); await wait(200);
  }

  // 3. The pointer.
  await page.mouse.move(3, 3); await wait(150); await ask(page, 'mark');
  await page.mouse.move(w - 4, h * 0.6, { steps: 3 }); await wait(200);
  const pointer = { follows: await ask(page, 'followers'), tried: [], dead: [] };
  for (const [i, t] of (await ask(page, 'things', 'point')).entries()) {
    await page.mouse.move(3, 3);
    const p = await ask(page, 'reach', i);
    if (!p) continue;
    await wait(130); await ask(page, 'mark');
    await page.mouse.move(p.x, p.y, { steps: 2 });
    if (t.picture) { await pause(150); await page.mouse.move(p.x + 160, p.y + 60, { steps: 4 }); }
    await pause(gl ? 500 : 230);
    const s = await ask(page, 'since', i);
    if (t.picture) { pointer.picture = { name: t.name, answers: s.any }; continue; }
    pointer.tried.push(t.name);
    if (!s.own) pointer.dead.push(t.name);
  }
  r.pointer = pointer;

  // 4. The keyboard. Pictures decide whether a mark can be seen: a style may be there and still be invisible.
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}' });
  await ask(page, 'go', 0); await page.mouse.move(3, 3); await wait(100);
  r.keys = await tabThrough(page, w, h);

  // What still moves now, long after the start, moves for ever.
  await ask(page, 'blur'); await ask(page, 'go', 0); await wait(200); await ask(page, 'stop'); await pause(700); await ask(page, 'later');
  const later = (await ask(page, 'moves')).itself.map((x) => x.name);
  r.itself = itself.map((x) => ({ ...x, forever: x.kinds.includes('animation') || later.includes(x.name) }));

  // 5. The buttons: only on this computer, and nothing is sent (see `safe` in visit).
  if (local) r.presses = await pressAll(url, page, log, wait);
  await ctx.close();
}

async function tabThrough(page, w, h) {
  const keys = { unmarked: [], hidden: [], jumps: [], order: [], stuck: null, reached: 0 }, seen = [];
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab'); await pause(50);
    const f = await ask(page, 'focused'), before = seen.at(-1);
    if (!f || f.frame) break;
    seen.push(f); keys.reached++;
    if (f.again) {
      if (seen.length > 2 && seen.slice(-3).every((x) => x.order === f.order)) { keys.stuck = f.label; break; }
      continue;
    }
    const x = Math.max(0, f.x - 14), y = Math.max(0, f.y - 14);
    const clip = { x, y, width: Math.min(w, f.x + f.w + 14) - x, height: Math.min(h, f.y + f.h + 14) - y };
    const shot = async () => 'data:image/png;base64,' + (await page.screenshot({ clip })).toString('base64');
    let marked = false;
    if (clip.width > 4 && clip.height > 4) {
      const on = await shot(); await ask(page, 'blur'); await pause(40);
      const off = await shot(); await ask(page, 'refocus');
      marked = (await dark('differ', on, off)) >= 24;
    }
    if (!marked && !f.field) (f.hidden ? keys.hidden : keys.unmarked).push(f.label);
    // Up the page is a jump, unless it is the top of the next column.
    const up = before && f.top < before.top - 260 && f.left < before.left + 60;
    if (up && !f.pinned && !before.pinned && !f.dialog) keys.jumps.push(`${before.label} to ${f.label}`);
    if (f.positive) keys.order.push(f.label);
  }
  const last = seen.slice(-6).map((x) => x.order); // round and round between two or three things
  if (seen.length > 9 && new Set(last).size <= 3 && !seen.at(-1).dialog) keys.stuck ??= seen.at(-1).label;
  return keys;
}

async function pressAll(url, page, log, wait) {
  const answers = [], start = page.url().split('#')[0], silent = [], alive = new Set(), nothing = [];
  page.on('dialog', (d) => { answers.push('asks'); d.dismiss().catch(() => {}); });
  page.on('popup', (p) => { answers.push('opens'); p.close().catch(() => {}); });
  for (const event of ['request', 'download', 'filechooser', 'framenavigated']) page.on(event, () => answers.push(event));
  const press = async (i, patience) => { // null: it could not be pressed
    const p = await ask(page, 'reach', i).catch(() => null);
    if (!p) return null;
    await page.mouse.move(p.x, p.y); await wait(120);
    await ask(page, 'remember'); answers.length = 0; log.sent = false;
    await page.mouse.click(p.x, p.y); await pause(patience);
    const c = await ask(page, 'changed').catch(() => ({ changes: 1, events: [] })); // the page itself is gone: it went somewhere
    return { alive: c.changes > 0 || c.events.length > 0 || answers.length > 0 || log.sent, jumped: c.jumped };
  };
  const again = async () => {
    await page.goto(url, { waitUntil: 'load' }).catch(() => {});
    await settle(page, { least: 900, limit: 4000 }); await ask(page, 'page');
    return ask(page, 'things', 'press');
  };
  const all = await ask(page, 'things', 'press');
  for (const [i, t] of all.entries()) {
    if (alive.has(t.kind)) continue; // one of a kind that works is enough
    let a = await press(i, 330).catch(() => null);
    if (!a) { await page.keyboard.press('Escape').catch(() => {}); await pause(200); a = await press(i, 330).catch(() => null); } // an open panel covers it
    if (a && (a.alive || (a.jumped && !t.empty))) alive.add(t.kind); else if (a) silent.push(t);
    if (page.url().split('#')[0] !== start) await again();
  }
  // Many pages ignore a second press right after the first. A silent button gets a fresh page and more time.
  for (const t of silent.filter((x) => !alive.has(x.kind)).slice(0, 5)) {
    const i = (await again()).findIndex((x) => x.label === t.label && x.name === t.name), a = i < 0 ? null : await press(i, 900).catch(() => null);
    if (a && !a.alive && (t.empty || !a.jumped)) nothing.push(t);
  }
  return { tried: all.length, nothing: nothing.filter((t) => !t.empty).map((t) => t.label), empty: nothing.filter((t) => t.empty).map((t) => t.label) };
}

// With reduced motion: is everything still there, and does anything still travel?
async function withoutMotion(url, r) {
  const { ctx, page } = await visit(url, { ...DESKTOP, calm: true }), { total, high } = await ask(page, 'page');
  const parts = total > 40 ? Math.min(8, Math.ceil(total / high)) : 0;
  for (let i = 0; i <= parts; i++) {
    await ask(page, 'go', parts ? (total * i) / parts : 0);
    await settle(page, { least: 150, limit: 700 }); await ask(page, 'stop'); await pause(i ? 60 : 1000); await ask(page, 'later');
  }
  const m = await ask(page, 'moves');
  r.itself = m.itself.filter((x) => x.travels || x.kinds.some((k) => /pixels|animation/.test(k)));
  r.travels = [...m.scroll.filter((x) => x.travels && !x.bar).map((x) => x.name),
    ...m.entrances.filter((e) => e.effect !== 'fade' && e.sections > 1).map((e) => `${e.effect} on ${e.sections} sections`)];
  r.unseen = await reallyUnseen(page, m.unseen, high);
  await ctx.close();
}

// With JavaScript switched off: how much is there to read?
async function withoutScript(url, r) {
  const { ctx, page } = await visit(url, { ...DESKTOP, script: false });
  await pause(300);
  await page.evaluate(INSIDE);
  r.legible = await ask(page, 'legible', true);
  await ctx.close();
}

// ------------------------------------------------------------------ facts of the plan

const DIGITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const UNITS = {
  g: 'g|gr|grams?|grammes?', kg: 'kg|kilos?|kilograms?', cm: 'cm|centimet(?:re|er)s?', mm: 'mm|millimet(?:re|er)s?', m: 'm|met(?:re|er)s?',
  km: 'km|kilomet(?:re|er)s?', l: 'l|lit(?:re|er)s?', ml: 'ml|millilit(?:re|er)s?', h: 'h|hrs?|hours?', min: 'min|mins|minutes?', s: 's|secs?|seconds?',
  k: 'k|kelvin', '°': '°|degrees?', '%': '%|percent|per cent',
};

// One spelling for everything that means the same: 24 cm, 24cm, 24 centimetres; €140, 140 €, 140 euros; 8:30–18:30, 8:30 to 18:30.
function plain(text) {
  let t = ` ${text} `.normalize('NFKC').toLowerCase().replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '');
  t = t.replace(/[’‘`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-');
  t = t.replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[- ](${DIGITS.slice(1, 10).join('|')}))?\\b`, 'g'), (_, a, b) => TENS[a] + (b ? DIGITS.indexOf(b) : 0));
  t = t.replace(new RegExp(`\\b(${DIGITS.slice(1).join('|')})\\b`, 'g'), (w) => DIGITS.indexOf(w));
  t = t.replace(/(\d)[.,' ](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.').replace(/\b0(\d:\d\d)/g, '$1');
  t = t.replace(/(\d)\s*(?:-|to|until|till)\s*(?=\d)/g, '$1-');
  t = t.replace(/\b(euros?|eur)\b/g, '€').replace(/\b(dollars?|usd)\b/g, '$').replace(/\b(pounds?|gbp)\b/g, '£');
  t = t.replace(/([€$£])\s*(\d+(?:\.\d+)?)/g, '$2$1').replace(/(\d)\s+(?=[€$£])/g, '$1');
  for (const [unit, names] of Object.entries(UNITS)) t = t.replace(new RegExp(`(\\d)\\s*(?:${names})(?![\\p{L}\\d])`, 'gu'), `$1${unit}`);
  return t.replace(/\s+/g, ' ');
}

// Sorts the facts: on the page, only in a closed panel, not word for word, or missing.
function checkFacts(facts, { open, closed }) {
  const exact = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const inside = (text, s) => new RegExp(/^\d|\d$/.test(s) ? `(?<![\\d.])${exact(s)}(?!\\d|\\.\\d)` : exact(s)).test(text);
  const forms = (t) => { const a = plain(t); return { a: a.replace(/\s*\|[\s|]*/g, ' '), b: a.replace(/\s/g, '') }; };
  const has = (text, fact) => {
    const f = plain(fact).trim(), tight = f.replace(/\s/g, '');
    if (inside(text.a, f)) return true;
    if (/^\+?[\d-]{7,}$/.test(tight)) return text.b.replace(/[^\d|]/g, '').includes(tight.replace(/\D/g, '').replace(/^0/, '')); // a phone number, also as +39 ...
    return tight.length > 3 && inside(text.b, tight); // words split into pieces
  };
  const seen = forms(open), all = forms(`${open} | ${closed}`), result = { found: [], closed: [], close: [], missing: [] };
  for (const fact of facts.map(String)) {
    if (has(seen, fact)) { result.found.push(fact); continue; }
    if (has(all, fact)) { result.closed.push(fact); continue; }
    const parts = plain(fact).match(/\d[\d.:-]*[a-z€$£%°]*|\p{L}{4,}/gu) || [], there = parts.filter((p) => (/\d/.test(p) ? inside(all.a, p) : all.a.includes(p)));
    const near = parts.length > 1 && parts.every((p) => !/\d/.test(p) || there.includes(p)) && there.length >= parts.length * 0.6;
    (near ? result.close : result.missing).push(fact);
  }
  return result;
}

// ------------------------------------------------------------------ judging

const few = (a, n = 4) => a.slice(0, n).join(', ') + (a.length > n ? ` and ${a.length - n} more` : '');
const weigh = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);
const DULL = /^(document|untitled|index|home|test|title|vite|react|next\.?js|create next app|my (site|page|app|website))\b/i;

// Most important first. Findings are printed in this order.
const ORDER = ['error', 'stuck', 'overlap', 'unseen', 'sideways', 'broken-picture', 'facts', 'no-script', 'contrast', 'contrast-picture', 'keyboard', 'nowhere',
  'mute', 'lost-links', 'silent', 'forever', 'calm', 'targets', 'alt', 'font-missing', 'filler', 'head', 'share', 'still', 'same-entrance', 'dead-scroll', 'pointer',
  'jump', 'weight', 'soft', 'empty-canvas', 'font-default', 'font-local', 'tiny', 'small', 'scraps', 'caps', 'kicker', 'dots', 'gradient-text'];

function judge(r, mode, folder) {
  const found = [], add = (level, id, what, examples = []) => found.push({ level, id, what, examples: examples.slice(0, 5), where: '' });
  mergeSizes(r, found);
  const sizes = Object.values(r).filter((x) => x?.findings);
  for (const e of new Set(sizes.flatMap((x) => [...x.log.errors]))) add('fix', 'error', e);
  const warnings = [...new Set(sizes.flatMap((x) => [...x.log.warnings]))];
  if (warnings.length) add('look', 'error', 'The console warns', warnings.slice(0, 2));
  const quoted = (a) => a.map((x) => `"${x}"`);
  if (r.facts?.missing.length) add('fix', 'facts', 'Facts that are not on the page', quoted(r.facts.missing));
  if (r.facts?.close.length) add('look', 'facts', 'Facts that are not there word for word. Check by eye', quoted(r.facts.close));
  if (r.facts?.closed.length) add('look', 'facts', 'Facts that only stand in a closed or hidden part', quoted(r.facts.closed));
  judgeHead(r.desktop.head, mode, folder, add);
  judgeMovement(r, mode, add);
  judgeWeight(r, add);
  const shape = r.desktop.shape;
  if (shape && (shape.empty || (shape.straight > 0.75 && shape.drawn < 0.17))) {
    add('look', 'mute', `Without its words the first screen is ${shape.empty ? 'empty' : 'only boxes and lines'} (mute.png). The idea is not in the picture yet`);
  }
  if (r.desktop.groundShare > 0.3) { // only when it can really be seen
    const [x, y, z] = r.desktop.facts.ground.map((v) => v / 255), max = Math.max(x, y, z), min = Math.min(x, y, z), light = (max + min) / 2;
    const cream = light > 0.86 && light < 0.985 && x >= y && y > z && max - min > 0.015 && max - min < 0.12;
    if (cream) add('look', 'ground', 'The page ground is cream. Is there a cream thing in the subject?');
    if (light < 0.09) add('look', 'ground', 'The page ground is near-black. Does the subject live in the dark?');
  }
  const rank = (f) => (f.level === 'fix' ? 0 : 1000) + (ORDER.indexOf(f.id) + 1 || 500);
  return found.sort((a, b) => rank(a) - rank(b));
}

// What was measured in the page, at every size. The same finding at two sizes is one finding.
function mergeSizes(r, found) {
  const sizes = Object.entries(r).filter(([, x]) => x?.findings);
  for (const [name, x] of sizes) {
    const all = [...x.findings], n = x.overlaps.length;
    if (n) all.push({ level: 'fix', id: 'overlap', what: `${n === 1 ? 'One place' : n + ' places'} where two texts lie on top of each other`, examples: x.overlaps });
    if (x.pale.length) all.push({ level: 'look', id: 'contrast-picture', what: 'Text on a picture that is hard to read there', examples: x.pale });
    if (x.moves.unseen.length) all.push({ level: 'fix', id: 'unseen', what: 'Text that stays invisible when you scroll to it', examples: x.moves.unseen });
    const [when, worst] = x.loading.jump >= x.scrolling.jump ? ['while it loads', x.loading] : ['while scrolling', x.scrolling];
    if (worst.jump > 0.1) all.push({ level: worst.jump > 0.25 ? 'fix' : 'look', id: 'jump', what: `The layout jumps ${when} (${worst.jump.toFixed(2)}; good is under 0.1)`, examples: worst.moved });
    for (const f of all) {
      const same = found.find((g) => g.id === f.id);
      if (same) same.sizes.push(name); else found.push({ ...f, sizes: [name] });
    }
  }
  for (const f of found) f.where = f.sizes.length === sizes.length ? '' : f.sizes.join(', ');
}

// The first look of a stranger: search results, tabs, shared links.
function judgeHead(m, mode, folder, add) {
  const open = mode !== 'operate', gaps = [];
  if (!m.title || DULL.test(m.title)) gaps.push(m.title ? `a real title (now "${m.title}")` : 'title');
  if (!m.lang) gaps.push('lang on <html>');
  if (!/width=device-width/.test(m.viewport)) gaps.push('viewport');
  if (!m.icon) gaps.push('icon');
  const wanted = [['description', m.description], ['og:title', m.ogTitle], ['og:description', m.ogDescription], ['og:image', m.ogImage]];
  if (open) for (const [name, value] of wanted) if (!value) gaps.push(name);
  if (gaps.length) add('fix', 'head', `Missing in the head: ${gaps.join(', ')}${m.theme || !open ? '' : ' (theme-color would be nice too)'}${m.ogImage || !open ? '' : '. --share makes the picture'}`);
  if (!m.ogImage || !folder) return;
  const own = !/^https?:/.test(m.ogImage), path = join(folder, decodeURIComponent(new URL(m.ogImage, m.base).pathname));
  if (existsSync(path)) {
    const { w, h, bytes } = pictureSize(readFileSync(path));
    if (w && (w < 1200 || h < 630)) add('fix', 'share', `The share picture is ${w}x${h}. It needs 1200x630 or more`);
    if (bytes > 1e6) add('look', 'share', `The share picture weighs ${weigh(bytes)}. Keep it under 300 KB`);
  } else if (own) add('fix', 'share', `og:image points to a file that is not there: ${m.ogImage}`);
  if (own) add('look', 'share', 'og:image needs the full address (https://...) once the page has one');
}

function judgeMovement({ desktop: d, hands, calm, bare }, mode, add) {
  const s = d.moves.scroll, big = s.filter((x) => !x.bar && (x.share >= 0.08 || x.count > 5)), same = d.moves.entrances.filter((e) => e.sections > 3);
  const shows = mode === 'persuade' || mode === 'experience', reads = mode === 'persuade' || mode === 'read';
  for (const e of same) add('look', 'same-entrance', `The same ${e.effect} runs on ${e.sections} sections (${e.pieces} pieces). It is the most common generated effect`, e.names);
  if (d.screens > 1.5 && shows && !big.length) {
    const little = [...s.map((x) => x.name), ...same.map((e) => e.effect)];
    add('look', 'still', `${little.length ? `Hardly anything changes while scrolling (${few(little, 3)})` : 'Nothing changes while scrolling'}: the page is a stack of still pictures`);
  }
  if (d.film?.same > 2) add('look', 'dead-scroll', `${d.film.same} of ${d.film.stops} stops in film.png look the same as the stop before: scrolling does nothing there`);
  if (hands) {
    const on = (hands.itself || []).filter((x) => x.forever && x.besideText && x.kinds.some((k) => /place|size|turn|pixels|animation|opacity/.test(k)));
    if (on.length && !hands.canPause) add(mode === 'experience' ? 'look' : 'fix', 'forever', 'Something moves by itself for ever next to text and cannot be paused', on.map((x) => x.name));
    if (hands.stuck) add('fix', 'stuck', `The page is ${d.screens} screens long, but the mouse wheel does not move it`);
    const { keys: k, presses: b, pointer: t } = hands;
    if (k?.stuck) add('fix', 'keyboard', `The Tab key gets caught at ${k.stuck}`);
    if (k?.unmarked.length) add('fix', 'keyboard', `No visible mark when the Tab key reaches ${k.unmarked.length} of the first ${k.reached} things`, k.unmarked);
    if (k?.hidden.length) add('fix', 'keyboard', 'The Tab key goes to things that cannot be seen', k.hidden);
    if (k?.jumps.length) add('look', 'keyboard', 'The Tab key jumps up the page', k.jumps);
    if (k?.order.length) add('look', 'keyboard', 'tabindex above 0 changes the order of the Tab key for the whole page', k.order);
    if (b?.empty.length) add('fix', 'nowhere', 'Links that go nowhere', b.empty);
    if (b?.nothing.length) add('look', 'silent', 'Buttons that do nothing when pressed', b.nothing);
    if (mode !== 'operate' && t?.tried.length > 1 && t.dead.length === t.tried.length) add('look', 'pointer', 'No button or link changes when the mouse is over it', t.dead);
  }
  if (calm?.unseen?.length) add('fix', 'calm', 'With reduced motion this text never appears', calm.unseen);
  if (calm?.itself?.length) add('fix', 'calm', 'With reduced motion this still moves by itself', calm.itself.map((x) => x.name));
  if (calm?.travels?.length) add('look', 'calm', 'With reduced motion this still travels while scrolling', calm.travels);
  if (!Number.isFinite(bare?.legible)) return;
  const share = bare.legible / Math.max(1, d.legible), text = `Without JavaScript only ${Math.round(share * 100)}% of the text can be seen`;
  if (share < 0.3 && reads) add('fix', 'no-script', text); else if (share < 0.7 && mode !== 'operate') add('look', 'no-script', text);
}

function judgeWeight(r, add) {
  const { desktop: d, phone: p } = r, files = [...d.log.files].sort((a, b) => b[1] - a[1]), sum = files.reduce((n, f) => n + f[1], 0);
  r.weight = { bytes: sum, requests: files.length, largest: files.slice(0, 3).map(([f, b]) => `${f} ${weigh(b)}`) };
  if (sum > 4e6 || files.length > 200) add(sum > 12e6 ? 'fix' : 'look', 'weight', `The page loads ${weigh(sum)} in ${files.length} files. Largest`, r.weight.largest);
  else if (files[0]?.[1] > 1e6) add('look', 'weight', 'One file weighs more than a megabyte', r.weight.largest.slice(0, 1));
  const small = (i) => i && i.scale < 0.45, about = (i) => `${i.file} ${i.width}px wide, shown at ${i.shown}px, ${weigh(i.bytes)}`;
  const large = d.pictures.filter((i) => small(i) && i.bytes > 6e4 && small(p.pictures.find((x) => x.file === i.file) || i));
  if (large.length) add('look', 'weight', 'Pictures more than twice as large as shown', large.map(about));
  const soft = d.pictures.filter((i) => i.scale > 1.25 && i.shown > 300);
  if (soft.length) add('look', 'soft', 'Pictures drawn larger than they are, so they look soft', soft.map(about));
  if (d.loading.largest?.lazy) add('look', 'weight', 'The largest thing on the first screen loads late (loading="lazy")', [d.loading.largest.name]);
  if (d.loading.blocked > 1500 && !d.gl) add('look', 'weight', `Scripts hold the page up for ${(d.loading.blocked / 1000).toFixed(1)} s while it loads`);
}

// Width and height of a PNG, JPEG or WebP file.
function pictureSize(b) {
  const size = { bytes: b.length };
  if (b.length < 32) return size;
  if (b.readUInt32BE(0) === 0x89504e47) return { ...size, w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.toString('latin1', 8, 16) === 'WEBPVP8X') return { ...size, w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  if (b.toString('latin1', 8, 16) === 'WEBPVP8 ') return { ...size, w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i < b.length - 9; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return { ...size, w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
  }
  return size;
}

// ------------------------------------------------------------------ report

function movementLines({ desktop: d, hands }) {
  const kinds = (x) => x.kinds.map((k) => (k === 'pinned' ? `pinned for ${x.screens} screens` : k)).join(', ');
  const say = (x) => `${x.name}${x.count > 1 ? ` x${x.count}` : ''} (${kinds(x)})`;
  const scroll = [...d.moves.entrances.map((e) => `${e.effect} on ${e.sections} section${e.sections > 1 ? 's' : ''}`), ...d.moves.scroll.map(say)];
  const itself = hands?.itself || d.moves.itself, lines = [];
  if (d.time) {
    const more = d.time.wheel ? ' It answers the mouse wheel.' : d.time.moments === 1 ? ' Nothing changes in the first 5 seconds.' : '';
    lines.push(`The page fits one screen: film.png shows time, not scroll.${more}`);
  } else lines.push(`With the scroll: ${scroll.length ? few(scroll) : 'nothing'}.`);
  lines.push(`By itself: ${itself.length ? few(itself.map(say)) : 'nothing'}.`);
  if (hands?.pointer) {
    const { tried, dead, picture, follows } = hands.pointer, some = dead.length && dead.length < tried.length;
    const answer = tried.length ? `${tried.length - dead.length} of ${tried.length} buttons and links tried${some ? ` (not ${few(dead, 3)})` : ''}` : 'there are no buttons or links';
    const large = picture ? `; the largest picture, ${picture.name}, ${picture.answers ? 'does' : 'does not'}` : '';
    lines.push(`Answers the pointer: ${answer}${large}${follows.length ? `; ${few(follows, 2)} follows it` : ''}.`);
  }
  return lines;
}

function report(r, findings) {
  const { desktop: d, phone: p, sizes } = r, print = (s) => console.log(s);
  for (const [name, x] of Object.entries({ desktop: d, phone: p, ...sizes })) {
    const facts = `fonts ${x.facts.fonts.join(', ')}; sizes ${x.facts.sizes.join(' ')}`;
    print(`${name.toUpperCase()}  ${x.screens} screens long${x.inside ? ` (scrolls inside ${x.inside})` : ''}, ${x.words} words on the first screen; ${facts}`);
    if (name !== 'desktop') continue;
    print(`  Colours: ${x.palette.map((c) => `${c.hex} ${Math.round(c.share * 100)}%`).join(', ')}`);
    print(`  Places: ${Object.entries(x.positions).map(([k, v]) => `${k} ${v ?? 'none'}`).join(', ')}`);
  }
  print('MOVEMENT');
  for (const l of movementLines(r)) print('  ' + l);
  print('');
  for (const [name, x] of [['desktop', d], ['phone', p]]) if (x.failed) print(`Only on ${name}: ${x.failed}`);
  const show = (level, most) => {
    const all = findings.filter((f) => f.level === level);
    for (const f of all.slice(0, most)) {
      let line = `[${level}] ${f.what}${f.where ? ` (${f.where})` : ''}`;
      for (const [i, e] of f.examples.entries()) {
        if (i > 2 || line.length + e.length > 230) { line += ' ...'; break; }
        line += `${i ? '; ' : ': '}${e}`;
      }
      print(line);
    }
    if (all.length > most) print(`       and ${all.length - most} more [${level}] in look.json`);
  };
  show('fix', 14); show('look', 12);
  if (!findings.length) print('Nothing measured is wrong.');
  for (const n of r.unfinished) print(`Not checked: ${n}`);
  print(`\nOPEN THESE in ${out} (${Math.round((Date.now() - began) / 1000)} s). The report cannot see whether the page is good:`);
  if (r.steps) print('  do.png           Did every step do what you meant?');
  print(`  film.png         ${d.time ? 'Does the page arrive well, and does anything happen?' : 'Is every stop composed? Does anything carry on from one screen to the next? What happens?'}
  desktop.png      Clear in two seconds what this is? What would a visitor tell a friend about?
  mute.png         The first screen without its words. Could a stranger still tell whose page it is?
  squint.png       One clear subject, or an even grey spread?
  film-phone.png   Made for the phone, or squeezed into it?`);
}

// ledger.mjs reads `positions` and `fingerprint` to compare this build with earlier ones.
function saveJson(r, findings, mode) {
  const { desktop: d, phone: p, hands, calm, bare, facts, weight, unfinished, sizes } = r, t = hands?.pointer;
  const moves = [
    ...d.moves.entrances.map((e) => `scroll: ${e.effect}`), ...d.moves.scroll.map((x) => `scroll: ${x.name}`),
    ...(hands?.itself || d.moves.itself).map((x) => `itself: ${x.name}`), ...(t?.picture?.answers ? [`pointer: ${t.picture.name}`] : []),
    ...(t?.tried || []).filter((n) => !t.dead.includes(n)).map((n) => `pointer: ${n}`),
  ];
  const size = (x) => ({
    facts: { ...x.facts, words: x.words, screens: x.screens }, positions: x.positions, findings: x.findings, film: x.film,
    moves: x.moves, loading: x.loading, scrolling: x.scrolling, pictures: x.pictures,
  });
  const json = JSON.stringify({
    mode, positions: d.positions, fingerprint: { thumb: d.thumb, palette: d.palette, fonts: d.facts.fontList, moves: [...new Set(moves)].slice(0, 8) },
    findings, desktop: size(d), phone: size(p), sizes: Object.fromEntries(Object.entries(sizes).map(([n, x]) => [n, size(x)])),
    hands, reducedMotion: calm, withoutScript: bare, facts, weight, unfinished,
    errors: findings.filter((f) => f.id === 'error' && f.level === 'fix').map((f) => f.what),
  }, null, 2);
  const oneLine = json.replace(/\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)*)\s+\]/g, (_, n) => `[${n.replace(/\s+/g, ' ')}]`);
  writeFileSync(join(out, 'look.json'), oneLine);
}

// ------------------------------------------------------------------ what to run

// Runs a check with a time limit. What it has found by then is kept.
async function timed(name, seconds, r, key, run) {
  const result = (r[key] = {});
  let timer;
  const late = new Promise((ok) => { timer = setTimeout(() => { r.unfinished.push(`${name}, not finished after ${seconds} s`); ok(); }, seconds * 1000); });
  const work = run(result).catch((e) => { if (!/has been closed/.test(e.message)) r.unfinished.push(`${name} (${e.message.split('\n')[0].slice(0, 120)})`); });
  await Promise.race([work, late]);
  clearTimeout(timer);
}

function readPlan(folder) {
  const beside = folder && join(folder, 'plan.json'), file = o.plan ? resolve(o.plan) : beside && existsSync(beside) ? beside : null;
  if (!file) return {};
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return die(`Cannot read ${file}: ${e.message}`); }
}

async function lookAt(target) {
  const steps = o.do ? readSteps(o.do) : null, { url, folder, local } = await address(target), plan = readPlan(folder);
  const mode = (o.mode ??= MODES.includes(plan.mode) ? plan.mode : 'persuade'), facts = Array.isArray(plan.facts) ? plan.facts : null;
  const more = (o.sizes || '').split(',').map((s) => s.match(/^(\d+)x(\d+)$/)).filter(Boolean);
  const r = { unfinished: [], steps }, sizes = {};
  await Promise.all([
    photograph(url, { ...DESKTOP, steps, facts: !!facts }).then((x) => { r.desktop = x; }),
    photograph(url, { ...PHONE, steps }).then((x) => { r.phone = x; }),
    ...more.map((m) => photograph(url, { name: m[0], w: +m[1], h: +m[2], film: false, steps }).then((x) => { sizes[m[0]] = x; })),
    ...(o.quick || steps ? [] : [
      timed('pointer, keyboard and buttons', 60, r, 'hands', (x) => handle(url, local, x)),
      timed('reduced motion', 45, r, 'calm', (x) => withoutMotion(url, x)),
      timed('without JavaScript', 25, r, 'bare', (x) => withoutScript(url, x)),
    ]),
  ]);
  if (r.desktop.failed && r.phone.failed) die(r.desktop.failed);
  if (facts) r.facts = checkFacts(facts, r.desktop.said);
  const all = Object.assign(r, sizes), findings = judge(all, mode, folder);
  r.sizes = sizes;
  saveJson(r, findings, mode);
  report(r, findings);
  return findings.some((f) => f.level === 'fix') ? 1 : 0;
}

// --film 20-45: eleven stops in a part of the scroll, at both sizes.
async function filmPart(target, range) {
  const m = range.match(/^(\d+)\s*-\s*(\d+)%?$/), from = +m?.[1], to = Math.min(100, +m?.[2]);
  if (!m || from >= to) die('--film needs a part of the scroll in percent, for example --film 20-45.');
  const { url } = await address(target);
  await Promise.all([DESKTOP, PHONE].map(async (size) => {
    const { ctx, page } = await visit(url, size), { total, gl } = await ask(page, 'page'), frames = [];
    if (total < 40) return console.log(`The page fits one ${size.name} screen: there is no scroll to film.`);
    for (let i = 0; i <= 10; i++) {
      const p = from + ((to - from) * i) / 10;
      await ask(page, 'go', (total * p) / 100);
      await settle(page, { least: 250, limit: gl ? 3000 : 1600 });
      frames.push({ src: await jpeg(page), label: `${+p.toFixed(1)}%` });
    }
    await ctx.close();
    const file = `film${size.phone ? '-phone' : ''}-${from}-${to}.png`;
    await sheet(file, frames, { cols: columns(11, size.phone), note: `${size.name}, ${size.w} x ${size.h}<br>${from}% to ${to}% of the scroll` });
    return console.log(`Open ${join(out, file)}`);
  }));
}

// --share: the page or a card made for it as a picture for shared links.
async function sharePicture(target, file) {
  const { url } = await address(target), { ctx, page, log } = await visit(url, { w: 1200, h: 630, sharp: 2 });
  const src = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
  await ctx.close();
  const small = await dark('shrink', src, 1200, 630, 290000);
  write(resolve(file), small);
  for (const e of log.errors) console.log(`[fix] ${e}`);
  console.log(`${resolve(file)}  1200x630, ${weigh(statSync(resolve(file)).size)}. Open it: can you read it at the size of a stamp? Then add
<meta property="og:image" content="https://.../${basename(file)}"> with the full address.`);
}

// --compare: the first screens of several pages next to each other.
async function compare(targets) {
  const frames = await Promise.all(targets.map(async (target) => {
    const { url } = await address(target);
    const src = await Promise.all([DESKTOP, PHONE].map(async (size) => {
      const { ctx, page } = await visit(url, size), picture = await jpeg(page);
      await ctx.close();
      return picture;
    }));
    return { src, label: target.split(/[\\/]/).slice(-2).join('/') };
  }));
  await sheet('compare.png', frames, { cols: frames.length, width: Math.min(2000, frames.length * 640) });
  console.log(`Open ${join(out, 'compare.png')} and ask: which one has one clear subject, which one would you still remember tomorrow, which one could belong to anybody?`);
}

let code = 0;
try {
  if (!o.share) mkdirSync(out, { recursive: true });
  browser = await startBrowser();
  if (o.compare) await compare(o.pages);
  else if (o.share) await sharePicture(o.pages[0], o.share);
  else if (o.film) await filmPart(o.pages[0], o.film);
  else code = await lookAt(o.pages[0]);
} catch (e) {
  console.error(e.message.startsWith('Cannot open') ? e.message : e.stack);
  code = 1;
} finally {
  await browser?.close().catch(() => {});
  for (const s of servers) s.close();
}
process.exit(code);
