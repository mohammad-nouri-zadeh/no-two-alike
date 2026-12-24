const JOBS = {
  puncture: ['Puncture', 9], brakes: ['Brake adjustment', 15], gears: ['Gear adjustment', 18],
  wheel: ['Wheel truing', 20], service: ['Full service', 65],
};
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const chosen = new Set();

// Shop time, wherever the visitor is.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function shopNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: DAYS.indexOf(p.weekday), min: +p.hour * 60 + +p.minute };
}
const works = (d) => d >= 2 && d <= 6;
const nextDay = (d) => { let n = 1; while (!works((d + n) % 7)) n++; return n === 1 ? 'tomorrow' : 'on ' + DAYS[(d + n) % 7]; };

function openLine() {
  const { day, min } = shopNow();
  if (works(day) && min >= 510 && min < 1110) return 'Open today until 18:30.';
  if (works(day) && min < 510) return 'Closed now. Open today from 8:30.';
  return `Closed now. Open ${nextDay(day)} from 8:30.`;
}
function whenLine() {
  if (chosen.has('service')) return 'A full service takes two days. We are closed on Sunday and Monday.';
  if (!chosen.size) return 'Leave it before 10:00 and small repairs are ready the same evening. A full service takes two days.';
  const { day, min } = shopNow();
  if (works(day) && min < 600) return 'Leave it today before 10:00 and it is ready this evening.';
  return `Leave it ${nextDay(day)} before 10:00 and it is ready the same evening.`;
}

const odo = $$('.odo');
odo.forEach((o) => { o.firstChild.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9'; });

function show() {
  const list = Object.keys(JOBS).filter((k) => chosen.has(k));
  const sum = list.reduce((a, k) => a + JOBS[k][1], 0), names = list.map((k) => JOBS[k][0]);
  $$('[data-id]').forEach((b) => b.setAttribute('aria-pressed', chosen.has(b.dataset.id)));
  $$('[data-for]').forEach((s) => s.classList.toggle('on', chosen.has(s.dataset.for)));
  $$('.note [type=checkbox]').forEach((c) => { c.checked = chosen.has(c.value); });
  $('.ask').hidden = !!sum; $('.sum').hidden = !sum; $('.act .press').hidden = !sum;
  const text = names.map((n, i) => (i ? n.toLowerCase() : n)).join(', ');
  if (sum) {
    $('.names').textContent = text;
    const d = String(sum).padStart(2, '0');
    odo.forEach((o, i) => { o.firstChild.style.transform = `translateY(-${+d[i] * 10}%)`; });
    odo[0].classList.toggle('off', sum < 10);
  }
  $('.when').textContent = whenLine();
  $('#agreed').textContent = sum ? `That is €${sum}. Parts are extra.` : 'Parts are extra.';
  $('#done').textContent = text;
  $('#say').textContent = sum ? `${text}: ${sum} euros, parts extra. ${whenLine()}` : '';
}
function toggle(id) {
  if (chosen.has(id)) chosen.delete(id);
  else {
    // A full service is quoted on its own, not on top of the small repairs.
    if (id === 'service') chosen.clear(); else chosen.delete('service');
    chosen.add(id);
  }
  show();
}
$('.tags').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  b.classList.remove('swing'); void b.offsetWidth; b.classList.add('swing');
  toggle(b.dataset.id);
});
$('.note').addEventListener('change', (e) => { if (e.target.type === 'checkbox') toggle(e.target.value); });
$('.note').addEventListener('submit', (e) => { e.preventDefault(); window.print(); });
$('#open').textContent = openLine();
show();
