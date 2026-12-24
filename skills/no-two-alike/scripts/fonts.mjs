#!/usr/bin/env node
// Finds typefaces by character, then sets your real words in them so you can choose by eye.
//   fonts.mjs find  --class "Sans/Humanist" --feel "Calm,Sincere" [--not "Playful"] [--script persian] [--axis wdth] [--count 8]
//   fonts.mjs proof --words "Your real headline" [--text "A real sentence"] --fonts "A,B,C" [--out proof.html]
//   fonts.mjs classes          (every class and feeling you can ask for)
// Data: the tag scores that Google Fonts publishes at github.com/google/fonts, fetched when you run it.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

const RAW = 'https://raw.githubusercontent.com/google/fonts/main/';
const [cmd, ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf('--' + n); return i < 0 ? d : rest[i + 1]; };
const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []);
const die = (m) => { console.error(m); process.exit(1); };

// Good faces, but the ones a model reaches for without looking. Allowed when the brief names them.
const REFLEX = ['Inter', 'Inter Tight', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Raleway', 'Nunito', 'Nunito Sans',
  'Work Sans', 'DM Sans', 'DM Serif Display', 'DM Mono', 'Space Grotesk', 'Space Mono', 'Playfair Display', 'Instrument Serif',
  'Instrument Sans', 'Fraunces', 'Cormorant', 'Cormorant Garamond', 'Geist', 'Geist Mono', 'JetBrains Mono', 'IBM Plex Mono',
  'IBM Plex Sans', 'Manrope', 'Plus Jakarta Sans', 'Outfit', 'Sora', 'Syne', 'Bebas Neue', 'Oswald', 'Newsreader', 'Bricolage Grotesque'];

async function get(url) {
  // Node's fetch ignores HTTPS_PROXY by default, so fall back to curl where there is a proxy.
  try {
    if (!process.env.HTTPS_PROXY && !process.env.https_proxy) {
      const r = await fetch(url);
      return r.ok ? await r.text() : null;
    }
    return (await run('curl', ['-sfL', '--max-time', '30', url], { encoding: 'utf8', maxBuffer: 64e6 })).stdout;
  } catch { return null; }
}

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
      scripts: [...t.matchAll(/^subsets: "([^"]+)"/gm)].map((x) => x[1]).filter((s) => s !== 'menu'),
      axes: [...t.matchAll(/axes \{\s*tag: "([^"]+)"\s*min_value: ([\d.-]+)\s*max_value: ([\d.-]+)/g)].map((x) => ({ tag: x[1], min: +x[2], max: +x[3] })),
      weights: [...new Set([...t.matchAll(/^\s+weight: (\d+)/gm)].map((x) => +x[1]))],
      italic: /style: "italic"/.test(t),
      designer: t.match(/^designer: "([^"]+)"/m)?.[1] ?? 'unknown',
    };
  }
  return null;
}

function usedBefore() {
  const f = process.env.NTA_LEDGER || join(homedir(), '.no-two-alike', 'ledger.json');
  return existsSync(f) ? new Set(JSON.parse(readFileSync(f, 'utf8')).slice(-6).flatMap((b) => b.fonts || [])) : new Set();
}

if (cmd === 'classes') {
  const all = new Set();
  for (const t of (await tags()).values()) for (const k of Object.keys(t)) all.add(k);
  const by = {};
  for (const k of all) { const [, a, b] = k.split('/'); if (a !== 'Quality' && a !== 'Special use') (by[a] ??= []).push(b); }
  for (const [a, b] of Object.entries(by)) console.log(`${a}: ${b.sort().join(', ')}`);
} else if (cmd === 'find') {
  const classes = list(opt('class')), feel = list(opt('feel')), not = list(opt('not'));
  if (!classes.length && !feel.length) die('Give --class, --feel or both. "fonts.mjs classes" lists them.');
  const script = opt('script'), axis = opt('axis'), count = Number(opt('count', 8));
  const used = usedBefore();
  const scored = [];
  for (const [name, t] of await tags()) {
    if (REFLEX.includes(name) || used.has(name)) continue;
    if (/^Playwrite |^Anek (?!Latin)/.test(name)) continue; // school handwriting models, and script-specific copies of one design
    if (!script && /^Noto (Sans|Serif|Kufi|Naskh|Nastaliq|Rashi|Music|Znamenny|Traditional) ?\S/.test(name) && !/Display$/.test(name)) continue; // made for another script
    const cls = classes.length ? Math.max(...classes.map((c) => t['/' + c.replace(/^\//, '')] || 0)) : 60;
    if (cls < 40) continue;
    if (/\bMono\b|\bCode\b/.test(name) && !classes.some((c) => /mono/i.test(c))) continue; // typewriter spacing only when asked for
    const q = ['Drawing', 'Spacing', 'Wordspace'].map((k) => t['/Quality/' + k] ?? 0);
    const quality = q.reduce((a, b) => a + b, 0) / 3;
    if (quality < (script ? 1 : 55)) continue; // badly drawn or badly spaced (many non-Latin fonts have no full score)
    const jitter = Math.random() * 8; // near ties change order, so the same question does not always give the same font
    const f = feel.length ? feel.reduce((s, k) => s + (t['/Expressive/' + k] || 0), 0) / feel.length : 50;
    const n = not.length ? Math.max(...not.map((k) => t['/Expressive/' + k] || 0)) : 0;
    scored.push({ name, score: f * 1.2 + quality * 0.5 + cls * 0.3 - n * 0.8 + jitter, feel: feel.length ? Math.round(f) : null, quality: Math.round(quality) });
  }
  scored.sort((a, b) => b.score - a.score);
  const out = [];
  const depth = script || axis ? 900 : 60;
  for (let i = 0; i < Math.min(scored.length, depth) && out.length < count; i += 24) {
    const batch = scored.slice(i, i + 24);
    const metas = await Promise.all(batch.map((s) => meta(s.name)));
    batch.forEach((s, j) => {
      const m = metas[j];
      if (!m || out.length >= count) return;
      if (script && !m.scripts.some((x) => x === script || (script === 'persian' && x === 'arabic'))) return;
      if (!script && !m.scripts.includes('latin-ext')) return; // needed for most European names
      if (axis && !m.axes.some((a) => a.tag === axis)) return;
      out.push({ ...s, ...m });
    });
  }
  if (!out.length) die('Nothing fits all of that. Loosen the feeling first, then the class.');
  for (const o of out) {
    const w = o.axes.length ? o.axes.map((a) => `${a.tag} ${a.min}-${a.max}`).join(', ') : `weights ${o.weights.join('/')}`;
    console.log(`${o.name}  (${o.feel === null ? '' : `feel ${o.feel}, `}drawing and spacing ${o.quality})\n    ${w}${o.italic ? ', italic' : ''} | ${o.scripts.join(', ')} | ${o.licence} | ${o.designer}`);
  }
  if (!feel.length) console.log('\nNo --feel given, so these are only ordered by class and drawing quality. Add two feelings for a useful list.');
  console.log(`\nLeft out: the usual defaults${used.size ? ` and fonts from your last builds (${[...used].join(', ')})` : ''}.`);
  console.log(`Now look at them:\n  node fonts.mjs proof --words "Your real headline" --fonts "${out.slice(0, 6).map((o) => o.name).join(',')}"`);
} else if (cmd === 'proof') {
  const words = opt('words') || die('--words is your real headline. Placeholder words hide the problems.');
  const text = opt('text', 'The quick test: 1,284 items, €19.50, 07:30 to 18:45. Perché no? Il1 O0 rn m.');
  const fonts = list(opt('fonts')); if (!fonts.length) die('Give --fonts "A,B,C".');
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const links = [], widths = {};
  for (const f of fonts) {
    const m = await meta(f), id = f.replace(/ /g, '+');
    const wg = m?.axes.find((a) => a.tag === 'wght'), wd = m?.axes.find((a) => a.tag === 'wdth');
    if (wd) widths[f] = wd;
    const both = [wd && ['wdth', wd], wg && ['wght', wg]].filter(Boolean);
    const ranged = `https://fonts.googleapis.com/css2?family=${id}${both.length ? `:${both.map((b) => b[0]).join(',')}@${both.map((b) => `${b[1].min}..${b[1].max}`).join(',')}` : m && m.weights.length > 1 ? `:wght@${m.weights.sort((a, b) => a - b).join(';')}` : ''}&display=swap`;
    // Google sometimes serves fewer weights than the font file has, and then refuses the whole request.
    const ok = await get(ranged), plain = `https://fonts.googleapis.com/css2?family=${id}&display=swap`;
    if (!ok && !(await get(plain))) console.log(`${f}: Google Fonts does not serve this name, so the proof shows a fallback font.`);
    links.push(ok ? ranged : plain);
  }
  const rows = fonts.map((f) => `<section style="font-family:'${esc(f)}'"><p class="n">${esc(f)}</p><p class="d">${esc(words)}</p><p class="d b">${esc(words)}</p>${widths[f] ? [widths[f].min, widths[f].max].map((w) => `<p class="d b" style="font-stretch:${w}%">${esc(words)}</p>`).join('') : ''}<p class="t">${esc(text)}</p><p class="s">${esc(text)}</p></section>`);
  const out = opt('out', 'proof.html');
  writeFileSync(out, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Type proof</title>${links.map((l) => `<link rel="stylesheet" href="${l.replace(/&/g, '&amp;')}">`).join('')}
<style>body{margin:0;background:#fff;color:#111;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,620px),1fr))}section{padding:32px;border:1px solid #ddd;margin:-1px 0 0 -1px}p{margin:0 0 14px}.n{font:16px/1.4 sans-serif;color:#555}.d{font-size:56px;line-height:1.05;text-wrap:balance}.b{font-weight:700}.t{font-size:18px;line-height:1.5}.s{font-size:14px;line-height:1.5}</style>${rows.join('\n')}</html>\n`);
  console.log(`Wrote ${out}. Take a screenshot of it and choose with your eyes.`);
} else die('Commands: find, proof, classes. See the top of this file.');
