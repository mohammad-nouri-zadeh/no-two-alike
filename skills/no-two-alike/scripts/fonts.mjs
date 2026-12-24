#!/usr/bin/env node
// Finds typefaces by character, sets your real words in them so you can choose by eye, and brings the chosen one home.
//
//   fonts.mjs find  --class "Sans/Humanist" --feel "Calm,Sincere" [--not "Playful"] [--script persian] [--axis wdth] [--count 8]
//   fonts.mjs proof --words "Your real headline" --fonts "A,B,C" [--text "A real sentence"] [--out proof.png]
//   fonts.mjs get   --fonts "A" [--weights 400,700 | 300..800] [--width 75..125] [--italic] [--script persian] [--out fonts]
//   fonts.mjs classes          (every class and feeling you can ask for)
//
// Data: the tag scores that Google Fonts publishes at github.com/google/fonts, fetched when you run it.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
const run = promisify(execFile);

const RAW = 'https://raw.githubusercontent.com/google/fonts/main/';
const CSS = 'https://fonts.googleapis.com/css2?family=';
const [cmd, ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1]; };
const has = (n) => rest.includes('--' + n);
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);
const die = (m) => { console.error(m); process.exit(1); };

// The first ones a model reaches for. Good faces, but every generated page has them. Allowed when the brief names them.
const REFLEX = ['Inter', 'Inter Tight', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Raleway', 'Nunito', 'Nunito Sans',
  'Work Sans', 'DM Sans', 'DM Serif Display', 'DM Serif Text', 'DM Mono', 'Space Grotesk', 'Space Mono', 'Playfair Display', 'Playfair',
  'Instrument Serif', 'Instrument Sans', 'Fraunces', 'Cormorant', 'Cormorant Garamond', 'Geist', 'Geist Mono', 'JetBrains Mono',
  'IBM Plex Mono', 'IBM Plex Sans', 'Manrope', 'Plus Jakarta Sans', 'Outfit', 'Sora', 'Syne', 'Bebas Neue', 'Oswald', 'Newsreader',
  'Bricolage Grotesque', 'Archivo Black', 'Anton', 'Unbounded'];
// The ones it reaches for when told to avoid the first ones. Still found, but rarely.
const SECOND = ['Archivo', 'Archivo Narrow', 'Barlow', 'Barlow Condensed', 'Barlow Semi Condensed', 'Big Shoulders', 'Saira', 'Saira Condensed',
  'Hanken Grotesk', 'Familjen Grotesk', 'Schibsted Grotesk', 'Host Grotesk', 'Funnel Display', 'Figtree', 'Onest', 'Karla', 'Public Sans',
  'Libre Franklin', 'Libre Baskerville', 'EB Garamond', 'Lora', 'Spectral', 'Source Serif 4', 'Crimson Pro', 'Literata', 'Young Serif',
  'Gloock', 'Zilla Slab', 'Roboto Slab', 'Alfa Slab One', 'Special Elite', 'Courier Prime', 'Martian Mono', 'Caveat', 'Red Hat Display',
  'Epilogue', 'Chivo', 'Rubik', 'Quicksand', 'Fredoka', 'Jost', 'League Gothic', 'League Spartan', 'Urbanist', 'Lexend', 'Albert Sans', 'Syncopate'];

async function get(url, binary, again = true) {
  // Node's fetch ignores HTTPS_PROXY by default, so fall back to curl where there is a proxy.
  const agent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36'; // asks for woff2
  try {
    if (!process.env.HTTPS_PROXY && !process.env.https_proxy) {
      const r = await fetch(url, { headers: { 'user-agent': agent } });
      return !r.ok ? null : binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
    }
    return (await run('curl', ['-sfL', '--max-time', '30', '-A', agent, url], { encoding: binary ? 'buffer' : 'utf8', maxBuffer: 64e6 })).stdout;
  } catch (e) {
    return again && e.code !== 22 ? get(url, binary, false) : null; // 22 is curl's word for "not found"; anything else may be a hiccup
  }
}

// family name -> { '/Sans/Humanist': 80, '/Expressive/Calm': 65, '/Quality/Drawing': 90, ... }
async function tags() {
  const cache = join(tmpdir(), 'no-two-alike-font-tags.csv');
  let csv = existsSync(cache) && Date.now() - statSync(cache).mtimeMs < 7 * 864e5 ? readFileSync(cache, 'utf8') : null;
  if (!csv) {
    csv = await get(RAW + 'tags/all/families.csv');
    if (!csv) die('Could not reach raw.githubusercontent.com. Choose with the questions in references/type.md instead.');
    writeFileSync(cache, csv);
  }
  const fam = new Map();
  for (const line of csv.split('\n')) {
    const m = line.match(/^(.*?),(?:"[^"]*"|[^,]*),(\/.+),([\d.]+)\s*$/);
    if (!m) continue;
    const name = m[1].replace(/^"|"$/g, '');
    if (!fam.has(name)) fam.set(name, {});
    const t = fam.get(name);
    t[m[2]] = Math.max(t[m[2]] || 0, Number(m[3]));
  }
  return fam;
}

async function meta(name) {
  const dir = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const lic of ['ofl', 'apache', 'ufl']) {
    const t = await get(`${RAW}${lic}/${dir}/METADATA.pb`);
    if (!t) continue;
    return {
      licence: { ofl: 'OFL', apache: 'Apache 2.0', ufl: 'UFL' }[lic],
      licenceUrl: `${RAW}${lic}/${dir}/${{ ofl: 'OFL.txt', apache: 'LICENSE.txt', ufl: 'UFL.txt' }[lic]}`,
      scripts: [...t.matchAll(/^subsets: "([^"]+)"/gm)].map((x) => x[1]).filter((s) => s !== 'menu'),
      axes: [...t.matchAll(/axes \{\s*tag: "([^"]+)"\s*min_value: ([\d.-]+)\s*max_value: ([\d.-]+)/g)].map((x) => ({ tag: x[1], min: +x[2], max: +x[3] })),
      weights: [...new Set([...t.matchAll(/^\s+weight: (\d+)/gm)].map((x) => +x[1]))].sort((a, b) => a - b),
      italic: /style: "italic"/.test(t),
      designer: (t.match(/^designer: "([^"]+)"/m)?.[1] ?? 'unknown').split(', ').slice(0, 2).join(', '),
      copyright: t.match(/copyright: "([^"]+)"/)?.[1],
    };
  }
  return null;
}

function usedBefore() {
  const f = process.env.NTA_LEDGER || join(homedir(), '.no-two-alike', 'ledger.json');
  return existsSync(f) ? new Set(JSON.parse(readFileSync(f, 'utf8')).slice(-12).flatMap((b) => b.fonts || [])) : new Set();
}

async function find() {
  const classes = list(opt('class')), feel = list(opt('feel')), not = list(opt('not'));
  if (!classes.length && !feel.length) die('Give --class, --feel or both. "fonts.mjs classes" lists them.');
  const script = opt('script'), axis = opt('axis'), count = Number(opt('count', 8));
  const used = usedBefore();
  const scored = [];
  for (const [name, t] of await tags()) {
    if (REFLEX.includes(name) || used.has(name)) continue;
    if (/^Playwrite |^Edu |^Anek (?!Latin)|^Bpmf |^Baloo \w+ 2$/.test(name)) continue; // school handwriting models, and copies of one design per script
    if (!script && /^(Noto (Sans|Serif|Kufi|Naskh|Nastaliq|Rashi|Music|Znamenny|Traditional)|IBM Plex Sans) ?\S/.test(name) && !/Display$|Condensed$/.test(name)) continue; // made for another script
    const cls = classes.length ? Math.max(...classes.map((c) => t['/' + c.replace(/^\//, '')] || 0)) : 60;
    if (cls < 40) continue;
    if (/\bMono\b|\bCode\b/.test(name) && !classes.some((c) => /mono/i.test(c))) continue; // typewriter spacing only when asked for
    const q = (k) => t['/Quality/' + k] ?? 0;
    if (q('Drawing') < (script ? 1 : 65)) continue; // badly drawn (many non-Latin fonts have no full score)
    const quality = (q('Drawing') * 2 + q('Spacing') + q('Concept')) / 4;
    const f = feel.length ? feel.reduce((s, k) => s + (t['/Expressive/' + k] || 0), 0) / feel.length : 50;
    const n = not.length ? Math.max(...not.map((k) => t['/Expressive/' + k] || 0)) : 0;
    scored.push({ name, score: f * 1.2 + quality * 0.7 + cls * 0.3 - n * 0.8, feel: feel.length ? Math.round(f) : null, quality: Math.round(quality) });
  }
  if (!scored.length) die('Nothing fits all of that. Loosen the feeling first, then the class.');

  // A lottery with better chances for better scores. The same question must not always give the same font.
  const best = scored.map((s) => s.score).sort((a, b) => b - a)[Math.min(2, scored.length - 1)]; // the third best, so that one freak score does not empty the pot
  for (const s of scored) s.ticket = Math.log(Math.random()) / (Math.exp(Math.min(0, s.score - best) / 12) * (SECOND.includes(s.name) ? 0.2 : 1));
  scored.sort((a, b) => b.ticket - a.ticket);

  const out = [];
  for (let i = 0; i < Math.min(scored.length, script || axis ? 900 : 90) && out.length < count; i += 24) {
    const batch = scored.slice(i, i + 24);
    const metas = await Promise.all(batch.map((s) => meta(s.name)));
    batch.forEach((s, j) => {
      const m = metas[j];
      if (!m || out.length >= count) return;
      if (s.score < best - 40 && out.length >= 4) return; // better a short list than a weak one
      if (script && !m.scripts.some((x) => x === script || (script === 'persian' && x === 'arabic'))) return;
      if (!script && !m.scripts.includes('latin-ext')) return; // needed for most European names
      if (axis && !m.axes.some((a) => a.tag === axis)) return;
      if (out.some((o) => o.name.split(' ')[0] === s.name.split(' ')[0])) return; // one member per family of designs
      out.push({ ...s, ...m });
    });
  }
  if (!out.length) die('Nothing fits all of that. Loosen the feeling first, then the class.');
  for (const o of out) {
    const w = o.axes.length ? o.axes.map((a) => `${a.tag} ${a.min}-${a.max}`).join(', ') : `weights ${o.weights.join('/')}`;
    console.log(`${o.name}  (${o.feel === null ? '' : `feel ${o.feel}, `}quality ${o.quality})\n    ${w}${o.italic ? ', italic' : ''} | ${o.scripts.slice(0, 8).join(', ')}${o.scripts.length > 8 ? ', …' : ''} | ${o.licence} | ${o.designer}`);
  }
  if (!feel.length) console.log('\nNo --feel given, so only the class and the drawing quality count. Add two feelings for a useful list.');
  console.log(`\nDrawn by chance from ${scored.filter((s) => s.score > best - 40).length} that fit well, so the order means nothing. Run it again for others.`);
  console.log(`Left out: the usual defaults${used.size ? ` and fonts from your last builds (${[...used].join(', ')})` : ''}.`);
  console.log(`Now look at them:\n  node fonts.mjs proof --words "Your real headline" --fonts "${out.slice(0, 6).map((o) => o.name).join(',')}"`);
}

// The address that Google Fonts accepts for this family, with as much of its range as it serves.
async function address(name, { weights, width, italic, text } = {}) {
  const m = await meta(name);
  const wg = m?.axes.find((a) => a.tag === 'wght'), wd = m?.axes.find((a) => a.tag === 'wdth');
  const axes = [];
  if (italic && m?.italic) axes.push(['ital', ['0', '1']]);
  if (wd && width !== false) axes.push(['wdth', [width || `${wd.min}..${wd.max}`]]);
  if (wg) axes.push(['wght', weights ? weights.split(',') : [`${wg.min}..${wg.max}`]]);
  else if (m && m.weights.length > 1) axes.push(['wght', weights ? weights.split(',').filter((w) => m.weights.includes(+w)) : m.weights.map(String)]);
  let combos = [[]];
  for (const [, values] of axes) combos = combos.flatMap((c) => values.map((v) => [...c, v]));
  const id = name.replace(/ /g, '+'), tail = (text ? `&text=${encodeURIComponent(text)}` : '') + '&display=swap';
  const full = axes.length && combos[0].length ? `${CSS}${id}:${axes.map((a) => a[0]).join(',')}@${combos.map((c) => c.join(',')).join(';')}${tail}` : CSS + id + tail;
  // Google sometimes serves fewer weights than the font file has, and then refuses the whole request.
  const css = await get(full);
  if (css) return { url: full, css, meta: m, wide: wd };
  const plain = CSS + id + tail, plainCss = await get(plain);
  return { url: plain, css: plainCss, meta: m, wide: wd, narrowed: !!plainCss };
}

function playwright() {
  const bases = [process.cwd() + '/', import.meta.url];
  try { bases.push(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' }).trim(), '/')); } catch { /* no npm */ }
  for (const b of bases) { try { return createRequire(b)('playwright'); } catch { /* try the next place */ } }
  return null;
}

// Playwright's own browser, or the Chrome or Edge that is already installed. Null when there is none.
async function startBrowser() {
  const pw = playwright();
  if (!pw) return null;
  for (const channel of [undefined, 'chrome', 'msedge']) try { return await pw.chromium.launch({ channel }); } catch { /* try the next one */ }
  return null;
}

async function proof() {
  const words = opt('words') || die('--words is your real headline. Placeholder words hide the problems.');
  const text = opt('text', 'The quick test: 1,284 items, €19.50, 07:30 to 18:45. Perché no? Il1 O0 rn m.');
  const fonts = list(opt('fonts')); if (!fonts.length) die('Give --fonts "A,B,C".');
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const found = await Promise.all(fonts.map((f) => address(f)));
  found.forEach((a, i) => { if (!a.css) console.log(`${fonts[i]}: Google Fonts does not serve this name, so the proof shows a fallback font.`); });
  const line = (style) => `<p class="d" style="${style}">${esc(words)}</p>`;
  const rows = fonts.map((f, i) => {
    const wd = found[i].wide, wide = wd ? [wd.min, wd.max].map((w) => line(`font-weight:700;font-stretch:${w}%`)).join('') : '';
    return `<section style="font-family:'${esc(f)}',serif"><p class="n">${esc(f)}</p>${line('')}${line('font-weight:700')}${wide}<p class="t">${esc(text)}</p><p class="s">${esc(text)}</p></section>`;
  });
  const png = resolve(opt('out', 'proof.png')).replace(/\.html$/, '.png'), html = png.replace(/\.png$/, '') + '.html';
  writeFileSync(html, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Type proof</title>${found.map((a) => `<link rel="stylesheet" href="${a.url.replace(/&/g, '&amp;')}">`).join('')}
<style>body{margin:0;font-synthesis:none;background:#fff;color:#111;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}section{padding:28px 32px;border:1px solid #ddd;margin:-1px 0 0 -1px;overflow:hidden}p{margin:0 0 14px}.n{font:16px/1.4 sans-serif;color:#555}.d{font-size:64px;line-height:1.02;text-wrap:balance}.t{font-size:18px;line-height:1.5;max-width:60ch}.s{font-size:14px;line-height:1.5}</style>${rows.join('\n')}</html>\n`);
  const browser = await startBrowser();
  if (!browser) { console.log(`Wrote ${html}. Take a screenshot of it and choose with your eyes.`); return; }
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 }, ignoreHTTPSErrors: !!process.env.HTTPS_PROXY })).newPage();
    await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await page.evaluate(async () => { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 8000))]); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: png, fullPage: true });
  } finally { await browser.close(); }
  console.log(`Open ${png} and choose with your eyes, not by the names. (The same page: ${html})`);
}

// Which characters a file holds, so that only the needed ones are downloaded.
const SUBSETS = { persian: 'arabic', urdu: 'arabic', european: 'latin-ext' };

async function bring() {
  const fonts = list(opt('fonts')); if (!fonts.length) die('Give --fonts "A".');
  const out = opt('out', 'fonts'), script = opt('script');
  const wanted = ['latin', 'latin-ext', ...(script ? [SUBSETS[script] || script] : [])];
  mkdirSync(out, { recursive: true });
  let sheet = '', total = 0;
  for (const name of fonts) {
    const a = await address(name, { weights: opt('weights'), width: opt('width') || (opt('weights') ? false : undefined), italic: has('italic') });
    if (!a.css) { console.log(`${name}: Google Fonts does not serve this name. Look for typing mistakes.`); continue; }
    if (a.narrowed) console.log(`${name}: Google refused that range, so you get one weight. Check the weights with "find".`);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blocks = [...a.css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[^}]+\})/g)].filter((b) => wanted.includes(b[1]));
    const saved = new Map(); // several weights of a variable font share one file
    for (const [, subset, face] of blocks) {
      const url = face.match(/url\(([^)]+)\)/)[1];
      if (!saved.has(url)) {
        const data = await get(url, true);
        if (!data) die(`Could not download ${url}`);
        const italic = /font-style: italic/.test(face) ? '-italic' : '';
        const weight = a.meta?.axes.length ? '' : '-' + face.match(/font-weight: (\d+)/)[1];
        const fileName = `${slug}${italic}-${subset}${weight}.woff2`;
        writeFileSync(join(out, fileName), data);
        saved.set(url, fileName);
        total += data.length;
      }
      sheet += face.replace(url, saved.get(url)) + '\n';
    }
    let licence = a.meta && (await get(a.meta.licenceUrl));
    if (!licence && a.meta?.licence === 'OFL' && a.meta.copyright) { // some folders have no copy: take the same text from another font
      const same = await get(`${RAW}ofl/inter/OFL.txt`);
      if (same) licence = same.replace(/^.*\n/, a.meta.copyright + '\n');
    }
    if (licence) writeFileSync(join(out, `${slug}-licence.txt`), licence);
    else console.log(`${name}: could not fetch the licence text. Add it by hand; ${a.meta?.licence || 'the licence'} asks for it.`);
    console.log(`${name}: ${saved.size} file(s), ${a.meta?.licence || 'licence unknown'}, by ${a.meta?.designer || 'unknown'}`);
  }
  if (!sheet) die('Nothing was downloaded.');
  const css = join(out, 'fonts.css');
  writeFileSync(css, sheet);
  const stand = await standIns(fonts, css);
  if (stand) writeFileSync(css, sheet + stand);
  console.log(`Wrote ${css} and ${Math.round(total / 1024)} KB of fonts. A visitor only loads the parts whose characters the page uses.`);
  if (stand) console.log(`It also has a stand-in of the same size, so that the page does not jump while the font loads: font-family: "${fonts[0]}", "${fonts[0]} stand-in", sans-serif`);
  console.log('Preload the one file that the first screen needs: <link rel="preload" as="font" type="font/woff2" crossorigin href="…">');
}

// A system font stretched to the measure of the web font. Text keeps its place when the real one arrives.
async function standIns(fonts, css) {
  const browser = await startBrowser();
  if (!browser) return '';
  const all = await tags();
  const serif = Object.fromEntries(fonts.map((f) => [f, Object.keys(all.get(f) || {}).some((k) => /^\/(Serif|Slab)\//.test(k))]));
  try {
    const page = await browser.newPage();
    const html = join(css, '..', '.measure.html');
    writeFileSync(html, '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><canvas></canvas>');
    await page.goto(pathToFileURL(resolve(html)).href);
    const found = await page.evaluate(async ({ fonts, serif }) => {
      const c = document.querySelector('canvas').getContext('2d');
      const text = 'The quick brown fox jumps over the lazy dog, and then it pays 1284 euros for a small round lamp.';
      const out = [];
      for (const f of fonts) {
        await document.fonts.load(`100px "${f}"`, text).catch(() => {});
        if (!document.fonts.check(`100px "${f}"`, text)) continue;
        const local = serif[f] ? 'Times New Roman' : 'Arial';
        c.font = `100px "${f}"`; const a = c.measureText(text);
        c.font = `100px "${local}"`; const b = c.measureText(text);
        const size = a.width / b.width;
        const pc = (v) => (v * 100).toFixed(1) + '%';
        out.push(`@font-face {\n  font-family: '${f} stand-in';\n  src: local('${local}');\n  size-adjust: ${pc(size)};\n  ascent-override: ${pc(a.fontBoundingBoxAscent / 100 / size)};\n  descent-override: ${pc(a.fontBoundingBoxDescent / 100 / size)};\n  line-gap-override: 0%;\n}\n`);
      }
      return out.join('');
    }, { fonts, serif });
    rmSync(html);
    return found;
  } catch { return ''; } finally { await browser.close(); }
}

async function classes() {
  const all = new Set();
  for (const t of (await tags()).values()) for (const k of Object.keys(t)) all.add(k);
  const by = {};
  for (const k of all) { const [, a, b] = k.split('/'); if (a !== 'Quality' && a !== 'Special use') (by[a] ??= []).push(b); }
  for (const [a, b] of Object.entries(by)) console.log(`${a}: ${b.sort().join(', ')}`);
}

const commands = { find, proof, get: bring, classes };
if (!commands[cmd]) die('Commands: find, proof, get, classes. See the top of this file.');
await commands[cmd]();
