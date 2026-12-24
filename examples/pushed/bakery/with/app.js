import { symbols, tone, batch } from './bread.js';
import { DAY } from './today.js';

const $ = (id) => document.getElementById(id);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = (m) => { const r = Math.floor(((m % 1440) + 1440) % 1440 + 1e-6); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };
const span = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const bakes = DAY.bakes.map((b) => ({ ...b, plan: toMin(b.at) }));
const byId = Object.fromEntries(bakes.map((b) => [b.id, b]));
const lots = (b) => (b.unit ? `${b.n} ${b.unit} of ${b.name}` : `${b.n} ${b.name}`);
const isAre = (b) => (b.single ? 'is' : 'are');

/* The time. ?now=05:12 pretends, and then keeps running from there. */
const params = new URLSearchParams(location.search);
const pretend = /^\d{1,2}:\d{2}$/.test(params.get('now') || '') ? toMin(params.get('now')) : null;
const born = Date.now();
const now = () => {
  if (pretend !== null) return pretend + (Date.now() - born) / 6e4;
  const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};

/* What has been ticked. Kept on this device, one record per day, so tomorrow starts clean. */
const KEY = 'bakery-board ' + (pretend !== null ? `pretend ${params.get('now')}` : new Date().toLocaleDateString('sv'));
let log = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* private mode: works until closed */ } }
addEventListener('storage', (e) => { if (e.key === KEY) { log = load() || []; render(); } });

// log: [{ k: 'in' | 'out', id, t }, { k: 'aside', id: 'order.item', t }]
const when = (k, id) => log.find((e) => e.k === k && e.id === id)?.t;

function schedule(t) {
  const free = {}; const out = {}; const all = {};
  for (const o in DAY.ovens) free[o] = 0;
  for (const b of bakes) {
    const i = when('in', b.id), x = when('out', b.id);
    all[b.id] = { b, state: x !== undefined ? 'done' : i !== undefined ? 'baking' : 'waiting', start: i, end: x ?? (i !== undefined ? i + b.min : undefined) };
  }
  for (const o in DAY.ovens) {
    const inside = bakes.map((b) => all[b.id]).find((s) => s.b.oven == o && s.state === 'baking');
    const done = bakes.map((b) => all[b.id]).filter((s) => s.b.oven == o && s.state === 'done');
    free[o] = inside ? Math.max(inside.end, Math.floor(t)) : Math.max(0, ...done.map((s) => s.end));
    let before = inside || null;
    for (const b of bakes.filter((b) => b.oven == o)) {
      const s = all[b.id]; if (s.state !== 'waiting') continue;
      s.start = Math.ceil(Math.max(b.plan, free[o]) - 1e-6); s.after = free[o] > b.plan ? before : null; s.blocked = inside;
      s.end = Math.max(s.start, inside || before ? s.start : Math.floor(t)) + b.min; free[o] = s.end; before = s;
    }
    out[o] = inside;
  }
  return { all, inside: out };
}

// With a pretend time and nothing ticked yet, the board is shown as if the morning went to plan. ?ticks=none leaves it untouched.
if (!log) {
  log = [];
  if (pretend !== null && params.get('ticks') !== 'none') {
    const s = Object.values(schedule(0).all);
    for (const { b, start, end } of s) {
      if (start < pretend) log.push({ k: 'in', id: b.id, t: start });
      if (end < pretend) log.push({ k: 'out', id: b.id, t: end });
    }
    DAY.orders.forEach((o, i) => o.items.forEach(([id], j) => {
      if (toMin(o.by) <= pretend && when('out', id) !== undefined) log.push({ k: 'aside', id: `${i}.${j}`, t: toMin(o.by) });
    }));
    log.sort((a, b) => a.t - b.t || (a.k === 'out' ? -1 : 1));
  }
}

/* Drawing the screen */
const board = matchMedia('(min-width: 960px) and (min-height: 600px) and (orientation: landscape)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M4 13L9.500 18.5L20 6.5"/></svg>';
const glyph = (id, baked) => `<svg class="glyph" viewBox="0 0 48 48" aria-hidden="true" style="${tone(id, baked)}"><use href="#${id}" x="${id === 'baguette' ? 20 : 2}" y="2" width="${id === 'baguette' ? 8 : 44}" height="44"${id === 'baguette' ? ' transform="rotate(42 24 24)"' : ''}/></svg>`;
let fresh = null;   // the thing ticked a moment ago; its tick draws itself
const seen = {};
function put(el, html) {
  if (seen[el.id] === html) return false;
  const key = el.contains(document.activeElement) && document.activeElement.dataset.do;
  el.innerHTML = seen[el.id] = html;
  if (key) (el.querySelector(`[data-do="${key}"]`) || el.querySelector('button'))?.focus({ preventScroll: true });
  return true;
}
const undoName = (e) => {
  if (e.k === 'aside') { const [i, j] = e.id.split('.'); const [id, n] = DAY.orders[i].items[j]; return `${n} ${n === 1 ? byId[id].one : byId[id].name}`; }
  return `${byId[e.id].short} ${e.k}`;
};

function render() {
  const t = now(), m = Math.floor(t + 1e-6), { all, inside } = schedule(t);
  const list = Object.values(all).sort((a, b) => a.start - b.start || a.b.plan - b.b.plan);
  const next = list.find((s) => s.state === 'waiting');
  const last = log[log.length - 1];

  put($('top'), `<p class="time"><time>${clock(t)}</time> <span>${DAY.weekday}</span></p>` +
    (last ? `<button class="undo" data-do="undo"><b>Undo</b> ${undoName(last)}</button>` : ''));

  /* The next batch: the answer the board is there for */
  let hero;
  if (next) {
    const { b, start } = next, wait = start - m, jam = next.blocked && next.blocked.end <= t;
    const lead = jam ? `when the ${next.blocked.b.short} ${isAre(next.blocked.b)} out`
      : wait > 0 ? `in ${span(wait)}` : wait < -90 ? `planned for ${b.at}` : `now${wait < 0 ? `, ${span(-wait)} late` : ''}`;
    const why = start > b.plan && next.after ? ` The plan says ${b.at}, but the ${next.after.b.short} ${next.after.state === 'done' ? 'came' : next.after.b.single ? 'comes' : 'come'} out at ${clock(next.after.end)}.` : '';
    hero = `<div class="hero" style="view-transition-name:row-${b.id}"><h1><b>${b.n}</b> <span>${b.unit ? `${b.unit} of ` : ''}${b.name}</span> <strong><i>next into oven ${b.oven}</i> <i>${lead}</i></strong></h1>` +
      `<div class="raw" data-batch="${b.id}" style="view-transition-name:batch-${b.id}"></div>` +
      `<p>At ${clock(start)}, for ${b.min} minutes at ${DAY.ovens[b.oven]}°.${why}</p></div>`;
  } else {
    const busy = list.filter((s) => s.state === 'baking');
    const o = DAY.orders.flatMap((o, i) => o.items.map(([id, n], j) => ({ k: `${i}.${j}`, who: o.who, what: `${n} ${n === 1 ? byId[id].one : byId[id].name}` }))).filter((x) => when('aside', x.k) === undefined);
    hero = `<div class="hero end" style="view-transition-name:row-end"><h1><span>${busy.length ? 'Nothing more goes in' : 'Everything is baked'}</span> <strong>${busy.length ? `${lots(busy[0].b)} still to come out` : o.length ? (o.length === 1 ? `Now set aside ${o[0].what} for ${o[0].who}` : `${o.length} things still to set aside`) : 'Every order is set aside'}</strong></h1></div>`;
  }

  const rows = list.filter((s) => s !== next).map((s) => row(s, t));
  const at = next ? list.indexOf(next) : rows.length;
  if (board.matches) { rows.splice(at, 0, hero); put($('next'), ''); } else put($('next'), hero);
  put($('day'), rows.join('') + `<div class="row opens"><time>${DAY.opens}</time><span class="what">The shop opens</span></div><p class="note">${DAY.note}</p>`);

  document.body.classList.toggle('baked', list.every((s) => s.state === 'done'));
  const allOut = list.every((s) => s.state === 'done');
  // When the last batch is out, the ovens give way to the whole morning's bread on the rack.
  put($('ovens'), allOut ? `<div class="rack" role="img" aria-label="Everything baked today">${list.map((s) => `<div data-batch="${s.b.id}"></div>`).join('')}</div>` : Object.keys(DAY.ovens).map((o) => oven(o, inside[o], list.find((s) => s.state === 'waiting' && s.b.oven == o), t, m)).join(''));
  put($('orders'), orders(all, t));

  document.querySelectorAll('[data-batch]').forEach((el) => {
    const size = `${el.clientWidth}x${el.clientHeight}`;
    if (el.dataset.size === size && el.firstChild) return;
    const pad = getComputedStyle(el);
    el.dataset.size = size; el.innerHTML = batch(el.dataset.batch, byId[el.dataset.batch].n, el.clientWidth - 2 * parseFloat(pad.paddingLeft), el.clientHeight - 2 * parseFloat(pad.paddingTop), el.className === 'raw' ? 'xMinYMid' : 'xMidYMid');
  });
  // The crust: pale until the oven springs, then gold, then brown on the last minutes.
  document.querySelectorAll('[data-tone]').forEach((g) => {
    const s = all[g.dataset.tone], p = s.state === 'baking' ? Math.min(1, (t - s.start) / s.b.min) : s.state === 'done' ? 1 : 0;
    g.style.cssText = tone(g.dataset.tone, p <= 0 ? 0 : p * 0.96 + (0.04 + p * 0.05) * g.dataset.shift);
  });
}

function row({ b, state, start, end, after }, t) {
  const side = state === 'done' ? `<span class="out">${TICK} out</span>`
    : state === 'baking' ? (end <= t ? `<b>take out now</b>` : `<b>in oven ${b.oven}</b><small>out at ${clock(end)}</small>`)
      : `oven ${b.oven}${after ? `<small>planned for ${b.at}</small>` : ''}`;
  return `<div class="row ${state}${fresh === b.id ? ' fresh' : ''}" style="view-transition-name:row-${b.id}"><time>${clock(start)}</time>` +
    `<i${state === 'done' ? ` style="view-transition-name:batch-${b.id}"` : ''}>${glyph(b.id, state === 'done' ? 1 : state === 'baking' ? 0.55 : 0)}</i>` +
    `<span class="what"><b>${b.n}</b> ${b.unit ? `${b.unit} of ` : ''}${b.name}</span><span class="side">${side}</span></div>`;
}

function oven(o, s, wait, t, m) {
  const head = `<h2>Oven ${o} <span>${DAY.ovens[o]}°</span></h2>`;
  if (s) {
    const left = Math.ceil(s.end - t - 1e-6), ready = left <= 0, over = m - Math.floor(s.end);
    return `<article class="oven ${ready ? 'ready' : 'lit'}"><div class="window" role="img" aria-label="${lots(s.b)} in oven ${o}"><div class="deck" data-batch="${s.b.id}" style="view-transition-name:batch-${s.b.id}"></div></div>` +
      `<div class="panel">${head}<p class="left"><b>${ready ? 'Take out' : span(left)}</b><span>${ready ? (over > 0 ? `${span(over)} over` : 'ready now') : `out at ${clock(s.end)}`}</span></p>` +
      `<button class="press${left <= 1 ? ' now' : ''}" data-do="out ${s.b.id}">${cap(s.b.short)} ${isAre(s.b)} out</button></div></article>`;
  }
  if (wait) {
    const d = wait.start - m;
    return `<article class="oven"><div class="window" role="img" aria-label="Oven ${o} is empty"><div class="deck ghost" data-batch="${wait.b.id}"></div></div><div class="panel">${head}<p class="left"><b>Empty</b><span>${wait.b.short} ${d > 0 ? `at ${clock(wait.start)}` : 'can go in'}</span></p>` +
      `<button class="press${d <= 5 ? ' now' : ''}" data-do="in ${wait.b.id}">${cap(wait.b.short)} ${isAre(wait.b)} in</button></div></article>`;
  }
  return `<article class="oven off"><div class="panel">${head}<p>Finished for today</p></div></article>`;
}

function orders(all, t) {
  return `<h2 id="orders-h">Set aside for orders</h2>` + DAY.orders.map((o, i) => {
    const by = toMin(o.by);
    return `<div class="order"><h3><b>${o.who}</b> <span>${o.collects ? 'collects at' : 'by'} <time>${o.by}</time></span></h3><div class="things">${o.items.map(([id, n], j) => {
      const s = all[id], k = `${i}.${j}`, done = when('aside', k) !== undefined, what = `<b>${n}</b> ${n === 1 ? byId[id].one : byId[id].name}`;
      if (done || s.state === 'done')
        return `<button class="set${done ? ' done' : ''}${fresh === k ? ' fresh' : ''}" role="checkbox" aria-checked="${done}" data-do="aside ${k}"><span class="box">${done ? TICK : ''}</span><span>${what}</span></button>`;
      return `<p class="soon"><span>${what}</span><small${s.end > by ? ' class="late"' : ''}>${s.state === 'baking' && s.end <= t ? 'ready to come out' : `${s.end > by ? 'late, ' : ''}out at ${clock(s.end)}`}</small></p>`;
    }).join('')}</div></div>`;
  }).join('');
}

/* Pressing */
function act(change, id) {
  const go = () => { change(); fresh = id; save(); render(); };
  if (document.startViewTransition && !still.matches) document.startViewTransition(go); else go();
  stayAwake();
}
document.addEventListener('click', (e) => {
  const key = e.target.closest('[data-do]')?.dataset.do; if (!key) return;
  const [k, id] = key.split(' '), t = now();
  if (k === 'undo') { const gone = log[log.length - 1]; if (gone) { act(() => log.pop(), null); $('say').textContent = `Undone: ${undoName(gone)}`; } return; }
  if (k === 'aside' && when(k, id) !== undefined) return act(() => { log = log.filter((x) => !(x.k === k && x.id === id)); }, null);
  if (when(k, id) !== undefined) return;
  const entry = { k, id, t: k === 'aside' ? t : Math.floor(t) };
  act(() => log.push(entry), id);
  $('say').textContent = `${cap(undoName(entry))}${k === 'aside' ? ' set aside' : ''}`;
});

// The screen on the wall must not go to sleep.
let lock;
async function stayAwake() {
  if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { render(); stayAwake(); } });

$('defs').innerHTML = `<svg width="0" height="0">${symbols()}</svg>`;
$('defs').hidden = false;
render(); stayAwake();
document.fonts?.ready.then(render);
setInterval(render, 1000);
addEventListener('resize', render); board.addEventListener('change', render);
