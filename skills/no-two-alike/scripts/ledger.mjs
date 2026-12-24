#!/usr/bin/env node
// Remembers what you have built and deals starting points you have not used.
//   ledger.mjs deal  --mode persuade|operate|read|experience [--hands 3] [--seed n]
//   ledger.mjs check plan.json
//   ledger.mjs add   plan.json [--look look.json]
//   ledger.mjs list
// The ledger is one local JSON file: $NTA_LEDGER, or ~/.no-two-alike/ledger.json. Nothing is sent anywhere.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const deck = JSON.parse(readFileSync(join(here, '../data/cards.json'), 'utf8'));
const file = process.env.NTA_LEDGER || join(homedir(), '.no-two-alike', 'ledger.json');
const fields = Object.keys(deck);
const RECENT = 6; // builds that a new one must differ from
const NEEDED = 6; // of the nine fields

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf('--' + name);
  return i < 0 ? fallback : rest[i + 1];
};
const load = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
const die = (msg) => { console.error(msg); process.exit(1); };
const norm = (s) => String(s).toLowerCase().trim();

function readPlan(path) {
  if (!path || path.startsWith('--')) die('Give the path of plan.json.');
  const plan = JSON.parse(readFileSync(path, 'utf8'));
  const bad = [];
  for (const f of fields) {
    if (!plan[f]) bad.push(`${f}: missing`);
    else if (!deck[f].cards.some((c) => c.id === plan[f]) && !String(plan[f]).startsWith('own:'))
      bad.push(`${f}: "${plan[f]}" is not a card. Use a card id, or "own: a short description".`);
  }
  for (const f of ['name', 'signature']) if (!plan[f]) bad.push(`${f}: missing`);
  if (!Array.isArray(plan.fonts) || !plan.fonts.length) bad.push('fonts: give a list of family names');
  if (bad.length) die('The plan is incomplete:\n  ' + bad.join('\n  '));
  return plan;
}

function deal() {
  const mode = opt('mode', 'persuade');
  if (!['persuade', 'operate', 'read', 'experience'].includes(mode)) die('--mode is persuade, operate, read or experience.');
  const hands = Number(opt('hands', 3));
  const seed = opt('seed');
  let state = seed === undefined ? null : Number(seed) >>> 0;
  const rnd = (n) => {
    if (state === null) return randomInt(n);
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const recent = load().slice(-3);
  console.log(`Mode: ${mode}. ${hands} hands, none using a habit or a card from your last ${recent.length} build(s).\n`);
  const used = Object.fromEntries(fields.map((f) => [f, new Set(recent.map((b) => b[f]))]));
  for (let h = 1; h <= hands; h++) {
    console.log(`Hand ${h}`);
    for (const f of fields) {
      const fit = deck[f].cards.filter((c) => c.modes.includes(mode) && !c.habit);
      let pool = fit.filter((c) => !used[f].has(c.id));
      if (!pool.length) pool = fit;
      const card = pool[rnd(pool.length)];
      used[f].add(card.id);
      console.log(`  ${f.padEnd(9)} ${card.id.padEnd(20)} ${card.is}`);
    }
    console.log('');
  }
  console.log('Pick the hand that suits the subject. Swap up to three cards, each for a reason that comes from the brief.');
}

function compare(plan) {
  const past = load().filter((b) => b.name !== plan.name).slice(-RECENT);
  let ok = true;
  for (const b of past) {
    const same = fields.filter((f) => norm(b[f]) === norm(plan[f]));
    const diff = fields.length - same.length;
    const font = plan.fonts.map(norm).filter((x) => (b.fonts || []).map(norm).includes(x));
    const fail = diff < NEEDED || font.length || (same.includes('opening') && same.includes('ground'));
    if (fail) ok = false;
    console.log(`${fail ? 'TOO CLOSE' : 'ok       '}  ${b.name}: ${diff} of ${fields.length} differ` +
      (same.length ? `; same ${same.join(', ')}` : '') + (font.length ? `; same font ${font.join(', ')}` : ''));
  }
  const habits = fields.filter((f) => deck[f].cards.find((c) => c.id === plan[f])?.habit);
  if (habits.length) console.log(`Habits in this plan: ${habits.map((f) => `${f}=${plan[f]}`).join(', ')}. Keep one only if the brief asked for it.`);
  if (habits.length > 2) ok = false;
  if (!past.length) console.log('No earlier builds to compare with.');
  return ok;
}

if (cmd === 'deal') deal();
else if (cmd === 'check') process.exit(compare(readPlan(rest[0])) ? 0 : 1);
else if (cmd === 'add') {
  const plan = readPlan(rest[0]);
  const look = opt('look');
  if (look) plan.positions = JSON.parse(readFileSync(look, 'utf8')).positions;
  plan.date = new Date().toISOString().slice(0, 10);
  const all = load().filter((b) => b.name !== plan.name);
  all.push(plan);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
  console.log(`Added "${plan.name}" to ${file} (${all.length} build(s)).`);
  // Two pages can have different plans and still put everything in the same place.
  const last = all.at(-2);
  if (last?.positions && plan.positions) {
    const keys = Object.keys(plan.positions).filter((k) => plan.positions[k] && plan.positions[k] === last.positions[k]);
    console.log(keys.length > 2 ? `Measured: ${keys.join(', ')} sit in the same places as in "${last.name}".` : `Measured positions differ from "${last.name}".`);
  }
} else if (cmd === 'list') {
  for (const b of load()) console.log(`${b.date}  ${b.name}\n    ${fields.map((f) => b[f]).join(' | ')}\n    fonts: ${b.fonts.join(', ')}   signature: ${b.signature}`);
} else die('Commands: deal, check, add, list. See the top of this file.');
