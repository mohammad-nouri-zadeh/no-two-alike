#!/usr/bin/env node
// Remembers what you have built, deals starting points you have not used, and says when a plan or a picture repeats one.
//
//   ledger.mjs deal  --mode persuade|operate|read|experience [--hands 3] [--seed n]
//   ledger.mjs check plan.json [--look look/look.json]   compares with earlier builds; a plan that passes is reserved
//   ledger.mjs add   plan.json [--look look/look.json]   stores the finished build
//   ledger.mjs draw  "idea one" "idea two" "idea three"     lets chance choose between ideas that all pass your tests
//   ledger.mjs list
//   ledger.mjs drop  "name of a build"
//
// The ledger is one local JSON file: $NTA_LEDGER, or ~/.no-two-alike/ledger.json. Nothing is sent anywhere.
import { readFileSync, writeFileSync, mkdirSync, rmSync, renameSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';

const deck = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../data/cards.json'), 'utf8'));
const fields = Object.keys(deck);
const file = process.env.NTA_LEDGER || join(homedir(), '.no-two-alike', 'ledger.json');

const PLANS = 6; // a new plan must differ from this many earlier builds
const needed = (plan) => (plan.mode === 'operate' ? 5 : 7); // ... in at least this many of the ten fields. Controls may stay where hands expect them
const FONTS = 12; // fonts are remembered for longer, because people notice them first
const PAIRS = [['opening', 'ground'], ['movement', 'media'], ['opening', 'movement']]; // together these are most of what one sees
const HIGH = 2; // the headline may be at the top when it was not there in this many earlier builds: at most one page in three
const ALIKE = 13; // average colour distance per cell below which two first screens look alike at a glance

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf('--' + name);
  return i < 0 ? fallback : rest[i + 1];
};
const die = (msg) => { console.error(msg); process.exit(1); };
const norm = (s) => String(s ?? '').toLowerCase().trim();
const DAY = 864e5;

// ---------- the file

function load() {
  const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  // A plan that was reserved but never finished stops counting after two days.
  return all.filter((b) => !b.planned || Date.now() - Date.parse(b.planned) < 2 * DAY);
}

// Several builds can run at the same time, so read, change and write under a lock.
function update(change) {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  const lock = file + '.lock';
  for (let tries = 0; ; tries++) {
    try { mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (tries > 60) rmSync(lock, { recursive: true, force: true }); // left behind by a crash
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try {
    const all = change(load());
    writeFileSync(file + '.new', JSON.stringify(all, null, 1) + '\n');
    renameSync(file + '.new', file);
    return all;
  } finally { rmSync(lock, { recursive: true, force: true }); }
}

// The same folder is the same build. Two builds may share a name.
const isSame = (a, b) => (a.where && b.where ? a.where === b.where : norm(a.name) === norm(b.name));

// ---------- plans

function readPlan(path) {
  if (!path || path.startsWith('--')) die('Give the path of plan.json.');
  const plan = JSON.parse(readFileSync(path, 'utf8'));
  const bad = [];
  for (const f of fields) {
    if (!plan[f]) bad.push(`${f}: missing`);
    else if (!deck[f].cards.some((c) => c.id === plan[f]) && !String(plan[f]).startsWith('own:'))
      bad.push(`${f}: "${plan[f]}" is not a card. Use a card id, or "own: a short description".`);
  }
  if (!plan.name) bad.push('name: missing');
  if (!plan.moment && !plan.signature) bad.push('moment: missing. One sentence: what happens, who makes it happen, what it shows');
  if (!Array.isArray(plan.fonts) || !plan.fonts.length) bad.push('fonts: give a list of family names');
  if (bad.length) die('The plan is incomplete:\n  ' + bad.join('\n  '));
  plan.where = dirname(resolve(path));
  return plan;
}

// Things in a plan that are allowed but usually mean the idea is still thin.
function doubts(plan) {
  const out = [];
  const effect = norm(plan.moment).match(/\b(fades?|slides?|floats?|parallax|zooms?|scales?|reveals?|morphs?|glows?|pulses?|particles?|animates?|appears?)\b/);
  if (effect) out.push(`The moment says "${effect[0]}". That is what software does. Say what the subject itself does, with its own verb.`);
  if (plan.moment && !plan.thread && plan.movement !== 'state-answers') out.push('No thread: what is there on the first screen, still there on the last, and changed on the way?');
  if (!plan.facts?.length) out.push('No facts: list the exact things from the brief that must be on the page ("24 cm", "€140"), so that look.mjs can check them.');
  const worn = fields.filter((f) => deck[f].cards.find((c) => c.id === plan[f])?.worn);
  const own = fields.filter((f) => norm(plan[f]).startsWith('own:'));
  if (own.length > 3 && plan.mode !== 'operate') out.push(`${own.length} of the ten cards are your own (${own.join(', ')}). The deal is there to break your habits: swap three at most.`);
  if (worn.length) out.push(`${worn.map((f) => plan[f]).join(', ')}: a good idea that many generated pages now have. Keep it if the visitor would really hold that thing in their hand.`);
  return out;
}

// The headline's place is what people recognise first, and the top is where a model puts it when it does not think.
const namesTop = (s) => /^top-|^own:.*\b(top|above|upper)\b/.test(norm(s).replace(/\bon top of\b/g, 'over'));
const isHigh = (b) => (b.positions?.headline ? /^top\b/.test(b.positions.headline) : namesTop(b.headline));
// Tools are left out: on a screen for getting things done, the state belongs where the eye starts.
const highBefore = (plan) => load().filter((b) => !isSame(b, plan) && b.mode !== 'operate').slice(-HIGH).filter(isHigh).map((b) => `"${b.name}"`);

function headlinePlan(plan) {
  if (plan.mode === 'operate' || !namesTop(plan.headline)) return true;
  if (norm(plan.headline).startsWith('own:')) {
    console.log(`TOO USUAL  headline (${plan.headline}): the top is the usual place, not an idea of your own. Take the card that was dealt. If the brief asks for the top, write "top-left".`);
    return false;
  }
  const before = highBefore(plan);
  if (before.length) console.log(`TOO CLOSE  the headline is at the top again, as in ${before.join(' and ')}. At most one page in three.`);
  return !before.length;
}

function compare(plan) {
  const past = load().filter((b) => !isSame(b, plan));
  let ok = headlinePlan(plan);
  for (const b of past.slice(-PLANS)) {
    const same = fields.filter((f) => b[f] && norm(b[f]) === norm(plan[f]));
    const pair = PAIRS.find(([x, y]) => same.includes(x) && same.includes(y));
    const fail = fields.length - same.length < needed(plan) || pair;
    if (fail) ok = false;
    if (same.length) console.log(`${fail ? 'TOO CLOSE' : 'ok       '}  ${b.name}${b.planned ? ' (being built now)' : ''}: same ${same.map((f) => `${f} (${plan[f]})`).join(', ')}`);
  }
  for (const b of past.slice(-FONTS)) {
    const font = plan.fonts.filter((x) => (b.fonts || []).map(norm).includes(norm(x)));
    if (font.length) { ok = false; console.log(`TOO CLOSE  ${b.name}: same font ${font.join(', ')}`); }
  }
  const habits = fields.filter((f) => deck[f].cards.find((c) => c.id === plan[f])?.habit);
  if (habits.length) console.log(`Habits in this plan: ${habits.map((f) => `${f}=${plan[f]}`).join(', ')}. Keep one only if the brief asked for it.`);
  if (habits.length > 2) ok = false;
  for (const d of doubts(plan)) console.log(`think      ${d}`);
  if (!past.length) console.log('No earlier builds to compare with.');
  return ok;
}

// ---------- pictures: two plans can differ in every word and still look the same

function distance(a, b, mirrored) {
  let sum = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = (y * a.w + x) * 3, j = (y * a.w + (mirrored ? a.w - 1 - x : x)) * 3;
    sum += Math.hypot(a.lab[i] - b.lab[j], a.lab[i + 1] - b.lab[j + 1], a.lab[i + 2] - b.lab[j + 2]);
  }
  return sum / (a.w * a.h);
}

function comparePictures(plan, look) {
  let ok = true;
  // What the browser measured counts more than what the plan says.
  if (plan.mode !== 'operate' && isHigh({ positions: look.positions })) {
    const before = highBefore(plan);
    if (before.length) { ok = false; console.log(`LOOKS ALIKE  the headline came out at the ${look.positions.headline}, and it is at the top in ${before.join(' and ')} too. At most one page in three.`); }
    else if (!namesTop(plan.headline)) console.log(`think        the plan says headline "${plan.headline}", but it came out at the ${look.positions.headline}. Is that what you meant?`);
  }
  const mine = look.fingerprint?.thumb;
  for (const b of load().filter((x) => !isSame(x, plan) && !x.planned).slice(-FONTS)) {
    const theirs = b.fingerprint?.thumb;
    if (mine && theirs && mine.w === theirs.w && mine.h === theirs.h) {
      const d = Math.min(distance(mine, theirs, false), distance(mine, theirs, true));
      if (d < ALIKE) { ok = false; console.log(`LOOKS ALIKE  ${b.name}: the first screens have the same large areas in the same colours (distance ${d.toFixed(0)}, want over ${ALIKE}).`); }
    }
    if (b.positions && look.positions) {
      const keys = Object.keys(look.positions).filter((k) => look.positions[k] && look.positions[k] === b.positions[k]);
      if (keys.length > 2) console.log(`think        ${keys.join(', ')} sit in the same places as in "${b.name}".`);
    }
  }
  return ok;
}

// Pairs can all differ and the whole row can still be alike: six dark pages with the headline low on the left.
function habits(builds) {
  const last = builds.filter((b) => !b.planned).slice(-PLANS);
  if (last.length < 3) return [];
  const say = {};
  const count = (what) => { say[what] = (say[what] || 0) + 1; };
  for (const b of last) {
    const lab = b.fingerprint?.thumb?.lab;
    if (lab) {
      const light = lab.filter((_, i) => i % 3 === 0).reduce((a, x) => a + x, 0) / (lab.length / 3);
      if (light < 38) count('a dark first screen');
      if (light > 85) count('a white or nearly white first screen');
    }
    for (const [k, v] of Object.entries(b.positions || {})) if (v && k !== 'align') count(`${k} at the ${v}`);
    if (b.media) count(`pictures: ${b.media}`);
  }
  return Object.entries(say).filter(([, n]) => n >= Math.max(3, last.length * 0.6)).map(([what, n]) => `${what} (${n} of ${last.length})`);
}

// ---------- dealing

function deal() {
  const mode = opt('mode', 'persuade');
  if (!['persuade', 'operate', 'read', 'experience'].includes(mode)) die('--mode is persuade, operate, read or experience.');
  const hands = Math.max(1, Number(opt('hands', 3)));
  const seed = opt('seed');
  let state = seed === undefined ? null : Number(seed) >>> 0;
  const chance = (n) => {
    if (state === null) return randomInt(n);
    state = (state + 0x6d2b79f5) >>> 0; // a seed makes the deal repeatable, for tests
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const recent = load().slice(-3);
  const used = Object.fromEntries(fields.map((f) => [f, new Set(recent.map((b) => b[f]))]));
  console.log(`Mode: ${mode}. No habits, and nothing from your last ${recent.length} build(s).\n`);
  for (let h = 1; h <= hands; h++) {
    console.log(`Hand ${h}`);
    for (const f of fields) {
      const fit = deck[f].cards.filter((c) => c.modes.includes(mode) && !c.habit);
      let pool = fit.filter((c) => !used[f].has(c.id));
      if (!pool.length) pool = fit;
      // Cards that many pages already have (worn) are dealt half as often.
      const tickets = pool.flatMap((c) => (c.worn ? [c] : [c, c]));
      const card = tickets[chance(tickets.length)];
      used[f].add(card.id);
      console.log(`  ${f.padEnd(9)} ${card.id.padEnd(20)} ${card.is}`);
    }
    console.log('');
  }
  if (hands > 1) console.log(`Chance picked hand ${chance(hands) + 1}. Say how this subject would look with it before you judge it.`);
  console.log('Take another hand only for a reason that comes from the brief. Then swap up to three cards, each for such a reason.');
  const mine = habits(load());
  if (mine.length) console.log(`Your own habits lately: ${mine.join('; ')}. Break at least one of them.`);
}

// ---------- commands

if (cmd === 'deal') deal();
else if (cmd === 'check') {
  const plan = readPlan(rest[0]);
  const look = opt('look');
  let ok = compare(plan);
  if (look) ok = comparePictures(plan, JSON.parse(readFileSync(look, 'utf8'))) && ok;
  if (ok) {
    update((all) => {
      const mine = all.find((b) => isSame(b, plan));
      if (mine && !mine.planned) return all; // already stored as finished
      return [...all.filter((b) => !isSame(b, plan)), { ...plan, planned: new Date().toISOString() }];
    });
    console.log(look ? 'Different enough, in the plan and in the picture.' : `Different enough. "${plan.name}" is reserved, so a build running next to yours will avoid it.`);
  } else console.log('Change the plan, not the wording.');
  process.exit(ok ? 0 : 1);
} else if (cmd === 'add') {
  const plan = readPlan(rest[0]);
  const look = opt('look');
  if (look) {
    const seen = JSON.parse(readFileSync(look, 'utf8'));
    plan.positions = seen.positions;
    plan.fingerprint = seen.fingerprint;
    comparePictures(plan, seen);
  }
  plan.date = new Date().toISOString().slice(0, 10);
  const all = update((old) => [...old.filter((b) => !isSame(b, plan)), plan]);
  console.log(`Added "${plan.name}" to ${file} (${all.length} build(s)).`);
} else if (cmd === 'draw') {
  if (rest.length < 2) die('Give two or more ideas in quotes.');
  console.log(`Chance picked: ${rest[randomInt(rest.length)]}`);
} else if (cmd === 'list') {
  for (const b of load()) {
    console.log(`${b.date || 'planned   '}  ${b.name}\n    ${fields.map((f) => b[f]).filter(Boolean).join(' | ')}\n    fonts: ${(b.fonts || []).join(', ')}   moment: ${b.moment || b.signature}`);
  }
} else if (cmd === 'drop') {
  if (!rest[0]) die('Give the name of the build to forget.');
  const before = load().length;
  const all = update((old) => old.filter((b) => norm(b.name) !== norm(rest[0])));
  console.log(`Forgot ${before - all.length} build(s).`);
} else die('Commands: deal, check, add, draw, list, drop. See the top of this file.');
