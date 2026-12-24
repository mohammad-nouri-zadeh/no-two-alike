// Chicco: every angle of the head was rendered with real light. This file plays those pictures
// back under your hand, and mixes "lamp on" over "lamp off" to dim.
(() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAME = { aluminium: 'raw aluminium', green: 'dark green', red: 'brick red' }, PRICE = 140;
  const Label = (f) => NAME[f][0].toUpperCase() + NAME[f].slice(1);

  /* pictures, in the pixels of the 1440 x 684 render */
  const W = 1440, H = 684, STEP = 3.75, LAST = 24, KEYS = [0, 4, 8, 12, 16, 20, 24];
  const CROP = [684, 18, 414, 612], JOINT = [947, 279], ARM = 123.5, R = 94, BASE = [837, 455, 215, 112];
  const pics = new Map();
  const pad = (i) => String(i).padStart(2, '0');
  function load(name) {
    if (!pics.has(name)) {
      const e = { ok: false };
      e.done = new Promise((res) => {
        const im = new Image(); im.decoding = 'async'; e.im = im;
        const end = (ok) => { e.ok = ok; res(ok); if (ok) wake(); };
        im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => end(true));
        im.onerror = () => end(false);
        im.src = `img/seq/${name}.webp`;
      });
      pics.set(name, e);
    }
    return pics.get(name).done;
  }
  const get = (name) => { const e = pics.get(name); return e && e.ok ? e.im : null; };
  // the nearest angle that has arrived, so a slow connection still answers the hand
  function near(prefix, i) {
    for (let d = 0; d <= LAST; d++) for (const k of [i - d, i + d]) if (k >= 0 && k <= LAST) { const p = get(prefix + pad(k)); if (p) return p; }
    return null;
  }
  const order = [0, 24, 12, 6, 18, 3, 9, 15, 21]; for (let i = 0; i <= LAST; i++) if (!order.includes(i)) order.push(i);
  async function loadFinish(f) { await Promise.all(order.slice(0, 5).map((i) => load(f + '-' + pad(i)))); return Promise.all(order.map((i) => load(f + '-' + pad(i)))); }
  const loadOff = (f) => Promise.all([load('room-off'), ...order.filter((i) => i % 2 === 0).map((i) => load(f + '-off-' + pad(i)))]);

  /* state */
  const s = { tilt: 0, to: 0, level: 1, lit: 1, on: true, finish: 'red', was: 'red', mix: 1 };
  const LOW = 0.26;
  const stage = $('#stage'), cv = $('#room'), g = cv.getContext('2d'), range = $('#tilt'), grab = $('#grab'), touch = $('#touch'), dot = $('#dot'), wall = $('#wall');
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d');
  const Tp = document.createElement('canvas'); Tp.width = 48; Tp.height = 2; const t = Tp.getContext('2d');

  /* geometry: the picture always shows the whole lamp; spare width and height are filled by pulling out
     a strip of plain wall and table at the left and top edges */
  let k = 1, ox = 0, top = 0, vw = 0, vh = 0;
  function measure() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    const phone = vw <= 720 || vh > vw * 0.8; // tall: the name goes above the lamp
    top = phone ? Math.round(Math.min(vw * 0.23, vh * 0.2)) : 0;
    k = (vh - top) / H;
    if (!phone && W * k < vw * 0.62) k = vw * 0.62 / W;
    const iw = W * k;
    ox = iw >= vw ? Math.min(0, Math.max(vw - iw, vw * (phone ? 0.6 : 0.64) - 0.64 * W * k)) : vw - iw;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    // the name on the wall fills the space the head never reaches
    const m = parseFloat(getComputedStyle($('.under')).paddingLeft);
    const room = phone ? vw * 0.56 : ox + 678 * k - m;
    stage.style.setProperty('--wall', '100px');
    const size = Math.min(room / (wall.offsetWidth / 100), phone ? top * 0.86 : vh * 0.4);
    stage.style.setProperty('--wall', size + 'px');
    wall.style.top = (phone ? 16 : Math.max(18, (440 * k - size) * 0.42)) + 'px';
    const px = (x) => ox + x * k, py = (y) => top + y * k;
    Object.assign(touch.style, { left: px(BASE[0]) + 'px', top: py(BASE[1]) + 'px', width: BASE[2] * k + 'px', height: BASE[3] * k + 'px' });
    // the hint: an arc the glass can travel, drawn just outside it
    const r = (ARM + R + 20) * k, at = (d, q = r) => [px(JOINT[0]) - q * Math.sin(d * Math.PI / 180), py(JOINT[1]) - q * Math.cos(d * Math.PI / 180)];
    const p0 = at(16), p1 = at(84), h = 11;
    $('#cueline').setAttribute('d', `M${p0}A${r} ${r} 0 0 0 ${p1}`);
    const e1 = at(84 - 5, r - h), e2 = at(84 - 5, r + h), s1 = at(16 + 5, r - h), s2 = at(16 + 5, r + h);
    $('#cuea').setAttribute('d', `M${e1}L${p1}L${e2}`); $('#cueb').setAttribute('d', `M${s1}L${p0}L${s2}`);
    place();
  }
  const globe = (d) => { const t = d * Math.PI / 180; return [JOINT[0] - ARM * Math.sin(t), JOINT[1] - ARM * Math.cos(t)]; };
  function place() {
    const [x, y] = globe(s.tilt), r = (R + 16) * k;
    Object.assign(grab.style, { left: ox + x * k - r + 'px', top: top + y * k - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px' });
    dot.style.transform = `rotate(${-s.tilt}deg)`;
    dot.style.background = s.on ? '' : '#7f8a86';
  }

  function draw() {
    const dim = s.lit < 0.995, i = dim ? 2 * Math.round(s.tilt / STEP / 2) : Math.round(s.tilt / STEP), pos = s.tilt / STEP / 4, n = Math.min(5, Math.floor(pos)), f = pos - n;
    const r0 = get('room-' + pad(KEYS[n])), r1 = get('room-' + pad(KEYS[n + 1])), any = near('room-', KEYS[n]);
    const lamp = near(s.finish + '-', i) || near(s.was + '-', i);
    if (!any || !lamp) return false;
    b.globalAlpha = 1; b.drawImage(r0 || any, 0, 0);
    if (r1 && f > 0.01) { b.globalAlpha = f; b.drawImage(r1, 0, 0); }
    b.globalAlpha = 1;
    const old = s.mix < 1 && near(s.was + '-', i);
    if (old) b.drawImage(old, CROP[0], CROP[1]);
    b.globalAlpha = old ? s.mix : 1; b.drawImage(lamp, CROP[0], CROP[1]); b.globalAlpha = 1;
    let src = B;
    if (dim) {
      const dark = get('room-off'), dl = get(s.finish + '-off-' + pad(i));
      a.globalAlpha = 1;
      if (dark && dl) { a.drawImage(dark, 0, 0); a.drawImage(dl, CROP[0], CROP[1]); }
      else { a.fillStyle = '#0a1418'; a.fillRect(0, 0, W, H); a.globalAlpha = 0.16; a.drawImage(B, 0, 0); } // not here yet: a dark copy of the lit room
      a.globalAlpha = s.lit; a.drawImage(B, 0, 0);
      if (s.lit > 0.004) { // glass stays the brightest thing in the room, however low it is set
        const [x, y] = globe(s.tilt); a.save(); a.beginPath(); a.arc(x, y, R - 1, 0, 7); a.clip();
        a.globalAlpha = Math.min(1, 0.62 * Math.pow(s.lit, 0.3)); a.drawImage(B, 0, 0); a.restore();
      }
      src = A;
    }
    const z = cv.width / vw; g.setTransform(z, 0, 0, z, 0, 0); g.imageSmoothingQuality = 'high';
    g.drawImage(src, ox, top, W * k, H * k);
    if (ox > 0) g.drawImage(src, 0, 0, 36, H, 0, top, ox + 36 * k, H * k);
    if (top > 0) { t.drawImage(src, 0, 0, W, 8, 0, 0, 48, 2); g.drawImage(Tp, 0, 0, 48, 2, ox, 0, W * k, top + 1); } // softened, so its grain is not pulled into streaks
    return true;
  }

  /* one loop, asleep when nothing changes */
  let raf = 0, last = 0, auto = null, seen = true;
  function wake() { if (!raf && seen) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(t) {
    raf = 0; const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; let busy = false;
    if (auto) {
      const p = Math.min(1, (t - (auto.t0 ??= t)) / auto.ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      s.to = s.tilt = auto.from + (auto.goal - auto.from) * e; range.value = Math.round(s.tilt); say(); busy = p < 1; if (!busy) auto = null;
    } else if (Math.abs(s.to - s.tilt) > 0.05) { s.tilt += (s.to - s.tilt) * (still ? 1 : 1 - Math.exp(-dt * 16)); busy = true; } else s.tilt = s.to;
    if (hold.on) { s.level = Math.min(1, Math.max(LOW, s.level + hold.dir * dt * 0.55)); busy = true; }
    const goal = s.on ? s.level : 0;
    if (Math.abs(goal - s.lit) > 0.004) { s.lit += (goal - s.lit) * (still ? 1 : 1 - Math.exp(-dt * 14)); busy = true; } else s.lit = goal;
    if (s.mix < 1) { s.mix = still ? 1 : Math.min(1, s.mix + dt / 0.3); busy = true; }
    place(); draw();
    if (busy && !raf) raf = requestAnimationFrame(tick);
  }
  const say = () => { const v = +range.value; range.setAttribute('aria-valuetext', v < 3 ? 'Straight up' : v > 87 ? 'Fully sideways' : `Tipped ${v} degrees`); };
  const used = () => { stage.classList.add('used'); auto = null; s.touched = true; };
  function tip(v) { s.to = Math.max(0, Math.min(90, v)); range.value = Math.round(s.to); say(); wake(); }
  range.addEventListener('input', () => { used(); tip(+range.value); });

  /* take it by the glass */
  let off = null;
  const angle = (e) => { const r = stage.getBoundingClientRect(); return Math.atan2(ox + JOINT[0] * k - (e.clientX - r.left), top + JOINT[1] * k - (e.clientY - r.top)) * 180 / Math.PI; };
  grab.addEventListener('pointerdown', (e) => { used(); grab.setPointerCapture(e.pointerId); off = angle(e) - s.tilt; s.to = s.tilt; e.preventDefault(); });
  grab.addEventListener('pointermove', (e) => { if (off === null) return; let v = angle(e) - off; if (v < -120) v += 360; tip(v); });
  for (const n of ['pointerup', 'pointercancel']) grab.addEventListener(n, () => { off = null; });

  /* touch the base: on or off. hold it: dim, and the other way next time */
  const hold = { on: false, dir: -1, timer: 0, down: false };
  function press() {
    if (hold.down) return; hold.down = true; loadOff(s.finish);
    hold.timer = setTimeout(() => { if (!s.on) { s.on = true; s.level = LOW; hold.dir = 1; } else if (s.level <= LOW) hold.dir = 1; else if (s.level >= 1) hold.dir = -1; hold.on = true; wake(); }, 330);
  }
  function release(tap) {
    if (!hold.down) return; hold.down = false; clearTimeout(hold.timer);
    if (hold.on) { hold.on = false; hold.dir *= -1; } else if (tap) s.on = !s.on;
    touch.setAttribute('aria-pressed', s.on); wake();
  }
  touch.addEventListener('pointerdown', (e) => { if (e.button) return; touch.setPointerCapture(e.pointerId); press(); });
  touch.addEventListener('pointerup', () => release(true));
  touch.addEventListener('pointercancel', () => release(false));
  touch.addEventListener('contextmenu', (e) => e.preventDefault());
  touch.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(); } });
  touch.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(true); } });
  touch.addEventListener('blur', () => release(false));
  touch.addEventListener('click', (e) => { if (e.detail === 0 && !hold.down && e.isTrusted) { /* screen readers send a bare click */ if (performance.now() - (touch.k || 0) > 300) { loadOff(s.finish); s.on = !s.on; touch.setAttribute('aria-pressed', s.on); wake(); } } });
  touch.addEventListener('keyup', () => { touch.k = performance.now(); });

  /* finish, shared by the bar, the order form and the lamp above */
  let count = 1, asked = 0;
  async function finish(f) {
    document.body.dataset.finish = f;
    $$('.sw button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.f === f));
    $$('.pics img').forEach((x) => { x.classList.toggle('on', x.dataset.f === f); x.setAttribute('aria-hidden', x.dataset.f !== f); });
    $(`[name=finish][value=${f}]`).checked = true; $('#swname').textContent = Label(f); order_();
    const my = ++asked, i = Math.round(s.to / STEP);
    await Promise.all([load(f + '-' + pad(i)), s.lit < 1 ? loadOff(f) : 0]);
    if (my !== asked) return;
    if (f !== s.finish) { s.was = s.finish; s.finish = f; s.mix = 0; wake(); }
    loadFinish(f);
  }
  $$('.sw button').forEach((x) => { x.addEventListener('click', () => finish(x.dataset.f)); x.addEventListener('pointerenter', () => load(x.dataset.f + '-' + pad(Math.round(s.to / STEP)))); });
  $$('[name=finish]').forEach((x) => x.addEventListener('change', () => finish(x.value)));

  /* order */
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  function roll(n) {
    const str = String(n), el = $('#roll'); while (el.children.length > str.length + 1) el.firstChild.remove();
    while (el.children.length < str.length + 1) {
      const c = document.createElement('span');
      if (!el.children.length) { c.innerHTML = '<b>&nbsp;€</b>'; el.append(c); } else { c.innerHTML = [...'0123456789'].map((d) => `<b>${d}</b>`).join(''); el.prepend(c); }
    }
    // each digit takes its own width, so 1 does not stand in a wide gap
    const m = document.createElement('canvas').getContext('2d'); m.font = '100px "Faculty Glyphic"';
    requestAnimationFrame(() => [...str].forEach((d, i) => { const c = el.children[i]; c.style.width = m.measureText(d).width / 100 + 'em'; c.style.transform = `translateY(-${d}em)`; }));
  }
  function order_() {
    const f = document.body.dataset.finish; $('#n').textContent = count; $('#less').disabled = count < 2; $('#more').disabled = count > 8;
    $('#go').textContent = `Order ${words[count]} in ${NAME[f]}`; $('#totalsr').textContent = `${count * PRICE} euros`; roll(count * PRICE); $('#note').textContent = '';
  }
  $('#less').addEventListener('click', () => { count = Math.max(1, count - 1); order_(); });
  $('#more').addEventListener('click', () => { count = Math.min(9, count + 1); order_(); });
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault(); // connect the shop's checkout here: finish, count
    $('#note').textContent = `The checkout is not connected yet. This is where you would pay ${count * PRICE} € for ${words[count]} Chicco in ${NAME[document.body.dataset.finish]}.`;
  });

  /* thirty hours, four an evening */
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'];
  function week(el, hours, cols) {
    for (let d = 0; d < cols; d++) { const c = document.createElement('span'); for (let h = 3; h >= 0; h--) { const i = document.createElement('i'); if (d * 4 + h >= hours) i.className = 'off'; c.append(i); } c.append(days[d]); el.append(c); }
  }
  week($('#low'), 30, 8); week($('#full'), 8, 2);

  /* where the three lamps stand in their picture */
  const T = { aluminium: 0.1795, green: 0.4889, red: 0.8538 };
  $$('.names label').forEach((l) => { l.style.left = T[l.firstChild.value] * 100 + '%'; });

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(stage);
  new IntersectionObserver(([e]) => $('#bar').classList.toggle('away', e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -40px 0px' }).observe($('.buy'));
  new ResizeObserver(() => { measure(); if (!draw()) wake(); }).observe(stage);

  measure(); finish('red'); say();
  document.fonts?.ready.then(() => { measure(); order_(); wake(); });
  Promise.all([load('room-00'), load('red-00')]).then(wake);
  Promise.all(KEYS.map((i) => load('room-' + pad(i)))).then(() => loadFinish('red')).then(() => {
    // once per visit the lamp shows what it does, then it is yours
    if (!s.touched) { if (still) tip(45); else { auto = { from: 0, goal: 64, ms: 1900 }; wake(); } }
    (window.requestIdleCallback || setTimeout)(() => loadOff('red'));
  });
})();
