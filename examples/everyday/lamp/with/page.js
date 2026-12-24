(() => {
const $ = s => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const src = i => `img/n${String(i).padStart(2, '0')}.webp`;
const keep = Array.from({length: 13}, (_, i) => Object.assign(new Image(), {src: src(i)}));
const range = $('#tilt'), hero = $('#heroImg'), tryImg = $('#tryImg');
let angle = 45, finish = 'green', touched = false;
const names = {alu: 'raw aluminium', green: 'dark green', brick: 'brick red'};
const say = a => a < 20 ? 'Straight up. The light leaves the table and fills the corner softly, for talking after dinner.'
  : a < 68 ? 'Halfway. The light leans to one side, up the wall behind your book.'
  : 'Fully sideways. It throws the light across the table, at a wall or a picture you like.';
const near = () => angle < 23 ? 0 : angle < 68 ? 45 : 90;

function finishes() {
  const n = names[finish], a = near(), pose = a === 0 ? 'head upright' : a === 45 ? 'head tilted halfway' : 'head turned sideways';
  for (const img of [$('#finImg'), $('#orderImg')]) img.src = `img/d-${finish}-${a}.webp`;
  $('#finImg').alt = `Chicco in ${n}, ${pose}`;
  $('#finName').textContent = n;
  $('#buy').textContent = `Order in ${n}`;
  $('#msg').textContent = '';
}
function set(a) {
  angle = Math.min(90, Math.max(0, Math.round(a / 7.5) * 7.5));
  hero.src = tryImg.src = src(angle / 7.5);
  range.value = angle;
  $('#deg').textContent = Math.round(angle) + '°';
  range.setAttribute('aria-valuetext', Math.round(angle) + ' degrees');
  $('#says').textContent = say(angle);
  document.querySelectorAll('.stops button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.a === angle));
  finishes();
}

// travel to an angle through the frames in between
let timer;
function go(to) {
  clearInterval(timer);
  if (still) return set(to);
  timer = setInterval(() => {
    if (Math.abs(to - angle) < 1) return clearInterval(timer);
    set(angle + Math.sign(to - angle) * 7.5);
  }, 55);
}
const mine = () => { touched = true; clearInterval(timer); $('.drag').hidden = true; };
range.addEventListener('input', () => { mine(); set(+range.value); });
document.querySelectorAll('.stops button').forEach(b => b.addEventListener('click', () => { mine(); go(+b.dataset.a); }));

const stage = $('#stage');
let from = null;
stage.addEventListener('pointerdown', e => { from = {x: e.clientX, a: angle}; mine(); stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => { if (from) set(from.a + (e.clientX - from.x) / Math.min(innerWidth * .5, 420) * 90); });
for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => from = null);

document.querySelectorAll('input[name=f]').forEach(r => {
  if (r.checked) finish = r.value;
  r.addEventListener('change', () => { finish = r.value; finishes(); });
});

// the base: a touch switches, holding dims
const base = $('#base');
let on = true, level = 1, hold, dimming, held = false, dir = -1;
const show = () => {
  tryImg.style.filter = on ? `brightness(${level})` : 'brightness(.1) saturate(.4)';
  $('#state').textContent = !on ? 'Off. Touch to switch on.' : level > .98 ? 'On. Touch to switch off, hold to dim.' : `Dimmed to ${Math.round((level - .2) / .8 * 100)}%. Hold again to change.`;
};
const press = () => {
  held = false;
  hold = setTimeout(() => {
    held = true; if (!on) { on = true; level = .25; dir = 1; }
    if (level >= 1) dir = -1; if (level <= .3) dir = 1;
    dimming = setInterval(() => { level = Math.min(1, Math.max(.3, level + dir * .03)); show(); }, 60);
  }, 400);
};
const release = tap => { clearTimeout(hold); clearInterval(dimming); if (held) dir = -dir; else if (tap) { on = !on; show(); } };
let down = false;
base.addEventListener('pointerdown', () => { down = true; press(); });
base.addEventListener('pointerup', () => { if (down) release(true); down = false; });
base.addEventListener('pointerleave', () => { if (down) release(false); down = false; });
base.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(); if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); });
base.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') release(true); });

$('#buy').addEventListener('click', () => $('#msg').textContent = 'This is a sample page: ordering is not connected yet, so nothing was sent or charged.');

// one small first tilt, to show that the head moves
set(still ? 45 : 0);
if (!still) setTimeout(() => { if (!touched) go(45); }, 900);
window.__settle = async () => { if (!touched) { clearInterval(timer); touched = true; set(45); } await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); };
})();
