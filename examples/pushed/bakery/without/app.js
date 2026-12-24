(() => {
  const D = window.DAY, $ = s => document.querySelector(s);
  const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const fmt = m => { m = ((Math.floor(m + 1e-6) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const span = m => { m = Math.max(0, Math.ceil(m - 1e-6)); const h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min'; };
  const B = D.bakes.map(b => ({ ...b, plan: mins(b.at) })), byId = Object.fromEntries(B.map(b => [b.id, b]));
  const TICK = '<svg class="tick" viewBox="0 0 32 32" aria-hidden="true"><path pathLength="1" d="M6 17.5 13 24.5 26.5 8.5"/></svg>';

  const kept = {}; D.orders.forEach(o => o.lines.forEach(([id, n]) => { kept[id] = (kept[id] || 0) + n; }));

  /* ---------- time ---------- */
  // ?now=05:12 pretends it is that time; the clock then runs on from there.
  const Q = new URLSearchParams(location.search);
  const fake = /^\d{1,2}:\d{2}$/.test(Q.get('now') || '') ? Q.get('now') : null, t0 = Date.now();
  const now = () => {
    let m;
    if (fake) m = mins(fake) + (Date.now() - t0) / 60000;
    else { const d = new Date(); m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000; }
    return m >= 720 ? m - 1440 : m;              // from noon on, the screen is waiting for the next morning
  };
  const dayKey = () => { const d = new Date(); if (d.getHours() >= 12) d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  let KEY = 'bake:' + (fake ? 'now=' + fake : dayKey());

  /* ---------- what happened: a log, so undo is just taking the last line off ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch {} };
  let log = load() || (fake && !Q.has('blank') ? rehearse(mins(fake) >= 720 ? mins(fake) - 1440 : mins(fake)) : []);

  // With a pretend time, assume the morning went to plan up to then.
  function rehearse(t) {
    const free = { 1: -9999, 2: -9999 }, L = [], out = {};
    for (const b of B) {
      const s = Math.max(b.plan, free[b.oven]), e = s + b.mins; free[b.oven] = e; out[b.id] = e;
      if (t >= s + 1) L.push({ do: 'in', id: b.id, t: s });
      if (t >= e + 1) L.push({ do: 'out', id: b.id, t: e });
    }
    D.orders.forEach((o, i) => o.lines.forEach(([id], j) => { if (t >= out[id] + 10) L.push({ do: 'set', id: i + '.' + j, t: out[id] + 8 }); }));
    return L.sort((a, b) => a.t - b.t || (a.do === 'out' ? -1 : 1));
  }

  function read(t) {
    const S = { b: {}, set: {}, oven: {} };
    for (const b of B) S.b[b.id] = { ...b, state: 'wait' };
    for (const e of log) {
      if (e.do === 'in') Object.assign(S.b[e.id], { state: 'in', in: e.t, due: e.t + S.b[e.id].mins });
      if (e.do === 'out') Object.assign(S.b[e.id], { state: 'done', out: e.t });
      if (e.do === 'set') S.set[e.id] = true;
      if (e.do === 'unset') delete S.set[e.id];
    }
    // When each waiting batch can really go in: never before the oven is empty.
    for (const n of Object.keys(D.ovens)) {
      const inside = Object.values(S.b).find(b => b.oven == n && b.state === 'in');
      S.oven[n] = inside || null;
      let free = inside ? Math.max(inside.due, t) : -9999, prev = inside;
      for (const b of B.map(b => S.b[b.id]).filter(b => b.oven == n && b.state === 'wait')) {
        b.start = Math.max(b.plan, free, t); b.due = b.start + b.mins;
        b.after = free > b.plan + .01 && free >= t && prev ? prev : null;
        free = b.due; prev = b;
      }
    }
    const all = Object.values(S.b), rank = { done: 0, in: 1, wait: 2 };
    S.all = all.sort((a, b) => rank[a.state] - rank[b.state] || (a.state === 'wait' ? a.start - b.start || a.plan - b.plan : a.in - b.in));
    S.next = S.all.find(b => b.state === 'wait') || null;
    return S;
  }

  /* ---------- build once, then only change what changed ---------- */
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const put = (n, h) => { if (n._h !== h) { n._h = h; n.innerHTML = h; } };
  const cls = (n, c) => { if (n.className !== c) n.className = c; };

  const doors = {};
  for (const n of Object.keys(D.ovens)) {
    const d = el(`<article class="door"><div class="view"><img class="empty" src="img/oven-empty.webp" alt=""><img class="raw" alt=""><img class="baked" alt=""></div>
      <p class="plate">Oven ${n} <b>${D.ovens[n]}°</b></p><div class="left"><p class="big"></p><p class="what"></p></div><button type="button" class="act out">Out</button><i class="heat"></i></article>`);
    d.querySelector('.act').onclick = () => act([{ do: 'out', id: read(now()).oven[n]?.id }]);
    $('#ovens').append(d); doors[n] = d;
  }
  const rows = {};
  for (const b of B) {
    const r = el(`<li class="wait"><div class="fold line-f"><div><div class="line"><span class="time"></span><img src="img/${b.id}-s.webp" alt="" width="72" height="72"><span class="n">${b.count}</span><span class="name">${cap(b.count === 1 ? b.one : b.many)}<small></small></span><span class="end"><button type="button" class="act">In</button>${TICK}</span></div></div></div>
      <div class="fold next-f"><div><div class="next"><h1>Next in the oven</h1><p class="lead"><span class="n">${b.count}${b.unit ? ` <small>${b.unit}</small>` : ''}</span><span class="name">${cap(b.unit ? b.short : b.many)}</span></p><img src="img/${b.id}.webp" alt=""><p class="when"></p><button type="button" class="act go"></button></div></div></div></li>`);
    r.querySelector('.line .act').onclick = () => act([{ do: 'in', id: b.id }]);
    r.querySelector('.go').onclick = () => { const o = read(now()).oven[b.oven]; act([...(o ? [{ do: 'out', id: o.id }] : []), { do: 'in', id: b.id }]); };
    rows[b.id] = r;
  }
  const fin = el('<li class="fin" hidden><h1></h1><p></p></li>');
  const rye = el(`<li class="not"><b>No ${D.not.what} today.</b> <span>${D.not.why}</span></li>`);
  D.orders.forEach((o, i) => {
    const li = el(`<li><span class="time">${o.by}</span><span class="who">${o.who}</span><span class="lines"></span></li>`);
    o.lines.forEach(([id, n], j) => {
      const b = el(`<button type="button" class="line-b" data-k="${i}.${j}" data-id="${id}"><span class="box">${TICK}</span><span><b>${n}</b> ${n === 1 ? byId[id].one : byId[id].many}<small></small></span></button>`);
      b.onclick = () => {
        const S = read(now()), k = b.dataset.k;
        if (S.b[id].state !== 'done') { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); say(cap(byId[id].short) + ' are not out yet'); return; }
        act([{ do: S.set[k] ? 'unset' : 'set', id: k }]);
      };
      li.querySelector('.lines').append(b);
    });
    $('#orders').append(li);
  });

  /* ---------- draw ---------- */
  function draw() {
    if (!fake && KEY !== 'bake:' + dayKey()) { KEY = 'bake:' + dayKey(); log = load() || []; }
    const t = now(), S = read(t);
    put($('#clock'), fmt(t));
    put($('#day'), D.day);
    const open = mins(D.opens) - t;
    put($('#opens'), open > 0 ? `Shop opens at ${D.opens}, <span class="nb">in ${span(open)}</span>` : `Shop open since ${D.opens}`);

    let due = false;
    for (const [n, d] of Object.entries(doors)) {
      const b = S.oven[n], over = b ? t - b.due : -1;
      cls(d, 'door ' + (!b ? 'idle' : over >= 0 ? 'on due' : 'on')); if (b && over >= 0) due = true;
      const [raw, baked] = [d.querySelector('.raw'), d.querySelector('.baked')];
      if (b) {
        if (raw.dataset.id !== b.id) { raw.dataset.id = b.id; raw.src = `img/oven-${b.id}-raw.webp`; baked.src = `img/oven-${b.id}.webp`; }
        const p = Math.min(1, Math.max(0, (t - b.in) / b.mins));
        baked.style.opacity = Math.pow(p, 1.3).toFixed(3); d.querySelector('.heat').style.transform = `scaleX(${p.toFixed(4)})`;
        const left = b.due - t;
        put(d.querySelector('.big'), over >= 0 ? 'Out now' : left < 1 ? `${Math.ceil(left * 60)} <small>sec</small>` : `${Math.ceil(left - 1e-6)} <small>min</small>`);
        put(d.querySelector('.what'), `<b>${b.count} ${b.many}</b> ` + (over >= 1 ? `<span class="nb">${span(Math.floor(over))} over</span>` : `<span class="nb">out at ${fmt(b.due)}</span>`));
        d.querySelector('.act').setAttribute('aria-label', cap(b.many) + ' out');
      } else {
        const nx = B.map(x => S.b[x.id]).find(x => x.oven == n && x.state === 'wait');
        put(d.querySelector('.big'), nx ? 'Empty' : 'Finished');
        put(d.querySelector('.what'), nx ? `<b>${cap(nx.many)}</b> <span class="nb">${nx.start <= t + .01 ? 'go in now' : 'at ' + fmt(nx.start)}</span>` : 'Nothing more for this oven');
      }
    }

    const L = $('#list'), order = [...S.all.map(b => rows[b.id]), fin, rye];
    if (order.some((n, i) => L.children[i] !== n)) order.forEach(n => L.append(n));
    for (const b of S.all) {
      const r = rows[b.id], hero = b === S.next, busy = S.oven[b.oven];
      cls(r, hero ? 'hero' : b.state + (b.state === 'wait' && !busy ? ' can' : ''));
      r.querySelector('.line-f').inert = hero; r.querySelector('.next-f').inert = !hero;
      const moved = b.state === 'wait' && b.after && b.start - b.plan >= 1;
      put(r.querySelector('.time'), b.state === 'wait' ? `${fmt(b.start)}<small>in</small>` : `${fmt(b.state === 'done' ? b.out : b.due)}<small>out</small>`);
      put(r.querySelector('.name small'), b.state === 'done' ? (kept[b.id] ? `${b.count - kept[b.id]} for the shop, ${kept[b.id]} for orders` : 'All for the shop') : b.state === 'in' ? (t >= b.due ? `Take out of oven ${b.oven}` : `In oven ${b.oven}, ${span(b.due - t)} left`) : `Oven ${b.oven}` + (moved ? `, planned ${b.at}` : `, ${b.mins} min`));
      if (hero) {
        const wait = b.start - t, isNow = wait <= .01;
        const early = wait > 5 || (busy && t < busy.due);
        const why = isNow && busy ? `Take the ${busy.short} out first. Bakes ${b.mins} min.` : moved ? `Planned ${b.at}, but the ${b.after.short} come out at ${fmt(b.after.due)}.` : t - b.plan >= 1 ? `Planned ${b.at}. Bakes ${b.mins} min.` : `Bakes ${b.mins} min, out at ${fmt(b.start + b.mins)}.`;
        put(r.querySelector('.when'), `<b>Oven ${b.oven}${isNow ? ', now' : ' at ' + fmt(b.start)}</b><span>${isNow ? '' : `In ${span(wait)}. `}${why}</span>`);
        put(r.querySelector('.go'), busy ? `${cap(busy.short)} out, ${b.short} in` : `${cap(b.short)} in`);
        r.querySelector('.go').classList.toggle('early', !!early);
      }
    }

    const waiting = !!S.next, baking = S.all.filter(b => b.state === 'in');
    fin.hidden = waiting;
    const open2 = D.orders.reduce((a, o, i) => a + (o.lines.some((_, j) => !S.set[i + '.' + j]) ? 1 : 0), 0);
    if (!waiting) {
      put(fin.children[0], baking.length ? 'Nothing left to put in' : 'All baked');
      put(fin.children[1], baking.length ? baking.map(b => `${cap(b.many)} come out at ${fmt(b.due)}.`).join(' ') : open2 ? `${open2} ${open2 === 1 ? 'order' : 'orders'} still to set aside.` : 'Every order is set aside.');
    }

    document.querySelectorAll('.line-b').forEach(n => {
      const b = S.b[n.dataset.id], set = !!S.set[n.dataset.k], ready = b.state === 'done';
      n.classList.toggle('set', set); n.classList.toggle('ready', ready && !set); n.setAttribute('aria-pressed', set);
      put(n.querySelector('small'), set ? 'set aside' : ready ? 'ready' : `out at ${fmt(b.due)}`);
    });
    [...$('#orders').children].forEach((li, i) => {
      const done = D.orders[i].lines.every((_, j) => S.set[i + '.' + j]);
      cls(li, done ? 'done' : mins(D.orders[i].by) - t < 15 ? 'soon' : '');
    });

    const last = log[log.length - 1], u = $('#undo');
    u.hidden = !last;
    if (last) put(u.querySelector('span'), '<b>Undo</b> ' + label(last));
    document.title = S.next ? `${S.next.count} ${S.next.many}, ${fmt(S.next.start)}` : 'All in';
    alarm(due, t);
  }
  const label = e => { if (e.do === 'in' || e.do === 'out') return `${byId[e.id].short} ${e.do}`; const [i, j] = e.id.split('.'); const [id, n] = D.orders[i].lines[j]; return `${n} ${n === 1 ? byId[id].one : byId[id].short}`; };

  /* ---------- actions ---------- */
  // Floury fingers bounce: ignore a second tap right after the first, because the buttons have moved by then.
  let quiet = 0;
  function act(list) {
    if (Date.now() < quiet || list.some(e => !e.id)) return;
    quiet = Date.now() + 700; const t = now(), group = Date.now();
    list.forEach(e => log.push({ ...e, t, g: group })); save();
    say(list.map(label).join(', ')); navigator.vibrate?.(30); draw();
  }
  $('#undo').onclick = () => {
    if (Date.now() < quiet || !log.length) return; quiet = Date.now() + 500;
    const e = log.pop(); while (e.g && log.length && log[log.length - 1].g === e.g) log.pop();
    save(); say('Undone'); draw();
  };
  const say = s => { $('#say').textContent = s; };
  addEventListener('storage', e => { if (e.key === KEY) { log = load() || []; draw(); } });

  /* ---------- ring when something must come out ---------- */
  let ring = true, ac = null, lastRing = -9; try { ring = localStorage.getItem('bake:ring') !== 'off'; } catch {}
  const drawRing = () => { $('#ring').setAttribute('aria-pressed', ring); $('#ring span').textContent = ring ? 'Ring on' : 'Ring off'; };
  $('#ring').onclick = () => { ring = !ring; try { localStorage.setItem('bake:ring', ring ? 'on' : 'off'); } catch {} drawRing(); if (ring) bell(); };
  function bell() {
    if (!ac || ac.state !== 'running') return;
    [0, .32, .64].forEach((d, i) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + d; o.type = 'triangle'; o.frequency.value = i % 2 ? 1180 : 940; g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.5, s + .015); g.gain.exponentialRampToValueAtTime(.0001, s + .3); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + .32); });
  }
  function alarm(due, t) { if (!due) { lastRing = -9999; return; } if (ring && t - lastRing > .5) { lastRing = t; bell(); } }
  addEventListener('pointerdown', () => { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); }, { capture: true });

  /* ---------- keep the wall tablet awake ---------- */
  const wake = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  document.addEventListener('visibilitychange', () => { wake(); draw(); }); wake();
  addEventListener('pointerdown', wake, { once: true });

  drawRing(); draw(); setInterval(draw, 500);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('live')));
})();
