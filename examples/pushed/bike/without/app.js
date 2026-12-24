(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const JOBS = {
    puncture: { name: 'puncture', eur: 9 },
    brakes: { name: 'brake adjustment', eur: 15 },
    gears: { name: 'gear adjustment', eur: 18 },
    truing: { name: 'wheel truing', eur: 20 },
    service: { name: 'full service', eur: 65 }
  };
  const picked = new Set();
  const cap = s => s[0].toUpperCase() + s.slice(1);

  /* Shop clock. ?now=2026-12-22T09:12 previews another moment. */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const OPEN = 510, TEN = 600, SHUT = 1110;
  const isOpenDay = d => d >= 2 && d <= 6;
  function clock() {
    const q = /[?&]now=(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/.exec(location.search);
    if (q) return { d: new Date(q[1] + 'T12:00:00Z').getUTCDay(), t: +q[2] * 60 + +q[3] };
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return { d: DAYS.indexOf(p.weekday), t: +p.hour * 60 + +p.minute };
  }
  function nextDay(d) { let n = 1; while (!isOpenDay((d + n) % 7)) n++; return n === 1 ? 'tomorrow' : 'on ' + DAYS[(d + n) % 7]; }
  function tick() {
    const { d, t } = clock(), work = isOpenDay(d), open = work && t >= OPEN && t < SHUT;
    let head, rest;
    if (open) {
      head = 'Open now, until 18:30.';
      rest = t < TEN ? 'You can still make it before 10:00 today.' : `For a same-evening repair, come ${nextDay(d)} before 10:00.`;
    } else {
      head = `Closed now, open ${work && t < OPEN ? 'today' : nextDay(d)} from 8:30.`;
      rest = 'You can still leave the bike: <a href="#leave">lock it to the blue rail</a>.';
    }
    $('#status').innerHTML = `<strong>${head}</strong> ${rest}`;
    document.documentElement.classList.toggle('is-closed', !open);
    const now = $('#now');
    now.hidden = !open;
    if (open) { now.style.setProperty('--t', (t - OPEN) / (SHUT - OPEN)); now.textContent = 'Now'; }
    $$('#week tr').forEach(r => r.classList.toggle('today', +r.dataset.d === d));
  }
  tick(); setInterval(tick, 30000);

  /* Bike motion */
  const bike = $('#bike'), W = { rear: $('.rear', bike), front: $('.front', bike) };
  const ease = 'cubic-bezier(.15,.6,.25,1)';
  const spin = (el, deg, ms, e = ease) => el.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${deg}deg)` }], { duration: ms, easing: e });
  const act = {
    puncture() {
      const r = $('.roll', bike), o = { transformOrigin: '22.6% 96.5%' };
      r.animate([{ ...o, transform: 'rotate(0)' }, { ...o, transform: 'rotate(.75deg)', offset: .22 }, { ...o, transform: 'rotate(.75deg)', offset: .4 }, { ...o, transform: 'rotate(.4deg)', offset: .5 }, { ...o, transform: 'rotate(.45deg)', offset: .6 }, { ...o, transform: 'rotate(.12deg)', offset: .72 }, { ...o, transform: 'rotate(.17deg)', offset: .84 }, { ...o, transform: 'rotate(0)' }], { duration: 1500, easing: 'ease-in-out' });
    },
    brakes() { spin(W.front, 400, 900, 'cubic-bezier(.3,.55,.45,1)'); },
    gears() { spin(W.rear, 1080, 2000); $$('.crank', bike).forEach(c => spin(c, 360, 2000)); },
    truing() {
      const k = []; for (let i = 0; i <= 24; i++) { const f = i / 24, a = (1 - f) ** 1.6; k.push({ transform: `perspective(900px) rotateY(${(Math.sin(i * 1.9) * 13 * a).toFixed(2)}deg) rotate(${(900 * (1 - (1 - f) ** 2.2)).toFixed(1)}deg)` }); }
      W.rear.animate(k, { duration: 2200 });
    },
    service() { spin(W.front, 720, 2200); this.gears(); }
  };

  /* One selection, shown on the bike, in the list, on the ticket and on the note */
  let lastAuto = '';
  function show() {
    const list = Object.keys(JOBS).filter(k => picked.has(k));
    const sum = list.reduce((n, k) => n + JOBS[k].eur, 0), names = list.map(k => JOBS[k].name);
    const text = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0] || '';
    $$('.tags button').forEach(b => b.setAttribute('aria-pressed', picked.has(b.dataset.job)));
    $$('#list input').forEach(i => i.checked = picked.has(i.value));
    Object.keys(JOBS).forEach(k => bike.classList.toggle('on-' + k, picked.has(k)));
    bike.classList.toggle('picking', !!list.length);
    $('.t-empty').hidden = !!list.length; $('.t-full').hidden = !list.length;
    $$('[data-total]').forEach(e => e.textContent = '€' + sum);
    const when = picked.has('service') ? 'Ready in two days.' : 'Leave it before 10:00 and it is ready the same evening.';
    $$('[data-jobs]').forEach(e => e.textContent = list.length ? cap(text) + (e.closest('.total') ? ', plus parts.' : '') : 'Tick a repair to add it up.');
    $$('[data-when]').forEach(e => e.textContent = list.length ? when : '');
    $('[data-agreed]').textContent = list.length ? ` than €${sum} plus parts` : ' than agreed';
    const box = $('#n-what'), auto = list.length ? cap(text) : '';
    if (box.value === lastAuto) box.value = auto;
    lastAuto = auto;
  }
  function toggle(k, on) {
    if (on) { if (k === 'service') picked.clear(); else picked.delete('service'); picked.add(k); if (!calm) act[k](); }
    else picked.delete(k);
    show();
  }
  $$('.tags button').forEach(b => {
    b.addEventListener('click', () => toggle(b.dataset.job, !picked.has(b.dataset.job)));
    const hot = on => $$(`.leads [data-for=${b.dataset.job}]`).forEach(l => l.classList.toggle('hot', on));
    b.addEventListener('pointerenter', () => hot(true)); b.addEventListener('pointerleave', () => hot(false));
  });
  $('#list').reset();
  $$('#list input').forEach(i => i.addEventListener('change', () => toggle(i.value, i.checked)));
  show();

  /* Note */
  $('#print').addEventListener('click', () => print());
  $('#copy').addEventListener('click', async e => {
    const v = id => $(id).value.trim(), b = e.currentTarget;
    const txt = ['For Elena and Karim, Officina Ruota', 'My name: ' + v('#n-name'), 'My phone: ' + v('#n-tel'), 'My bike: ' + v('#n-bike'), 'Please do: ' + v('#n-what'), $('.p-end').textContent].join('\n');
    try { await navigator.clipboard.writeText(txt); b.textContent = 'Copied'; }
    catch { b.textContent = 'Could not copy'; }
    setTimeout(() => b.textContent = 'Copy the text', 2000);
  });

  /* Scenes that move once, when they come into view */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: .35 });
  $$('.box, .four').forEach(e => io.observe(e));
})();
