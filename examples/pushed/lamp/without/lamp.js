(() => {
'use strict';
const $ = s => document.querySelector(s);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const NAMES = { aluminium: 'raw aluminium', green: 'dark green', red: 'brick red' };

/* ---------- the lamp on stage ----------
   Every frame holds two renders: the scene lit only by the lamp, and only by the dusk.
   The shader adds them, so dimming is real light, and paints the wall and the
   lettering before the light falls on them. */
const SW = 1280, SH = 800, U = 208.4;            // scene pixels, and pixels per 10 cm
const JX = 567.1, JY = 470.9, WALL = 693;        // ball joint, and where wall meets table
const STEP = 10, LAST = 90;
const LOOK = {                                    // wall paint, letter paint (linear multipliers)
  red:       { wall: [.85, 1.0, 1.15], ink: [.95, .16, .085] },
  green:     { wall: [1.26, .85, .74],  ink: [.075, .30, .19] },
  aluminium: { wall: [.36, .62, .98],   ink: [1.45, 1.42, 1.32] }
};
const hero = $('#top'), cv = $('#stage'), grab = $('#grab'), base = $('#base'), tiltIn = $('#tilt'), dimIn = $('#dim');
const S = { tilt: 0, want: 0, on: false, level: 1, gain: 0, finish: 'red', swap: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
let gl, U_ = {}, letters, visible = true, running = false, intro = null;

const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D A,B,MA,MB,T;
uniform vec2 res,off;uniform float scl,ta,tb,t,f,gain,amb;uniform vec3 wall,ink;
out vec4 o;
const vec2 J=vec2(${JX},${JY}),SZ=vec2(${SW}.,${SH}.);const float U=${U};
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 dec(vec3 v){return (exp2(max(v,0.)*log2(257.))-1.)/64.;}
vec2 rot(vec2 p,float d){float c=cos(d),s=sin(d);p-=J;return J+vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float head(vec2 p,float a){vec2 d=p-J,x=vec2(sin(a),-cos(a));float u=dot(d,x),w=abs(dot(d,vec2(x.y,-x.x)));
  float c=length(vec2(u-.58*U,w))-mix(.483,.4615,smoothstep(-1.,1.,u-.342*U))*U;vec2 b=abs(vec2(u-.13*U,w))-vec2(.085*U,.125*U);
  return min(c,max(b.x,b.y));}
void rd(sampler2D X,sampler2D M,vec2 p,float n,out vec3 l,out vec3 a,out float m){
  p.y=abs(p.y);vec2 q=clamp(p/SZ,vec2(.002),vec2(.998));
  l=dec(texture(X,vec2(q.x,q.y*.5)).rgb+n);a=dec(texture(X,vec2(q.x,q.y*.5+.5)).rgb+n);m=texture(M,q).r;}
vec3 tone(vec3 x){float l=dot(x,vec3(.2126,.7152,.0722));float k=pow(clamp((l-1.2)/8.,0.,1.),.6)*.75;
  x=mix(x,vec3(l),k);vec3 y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(y,0.,1.),vec3(1./2.2));}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),p=(fc-off)/scl;
  float n=(hash(gl_FragCoord.xy)-.5)*.008;
  vec3 l1,a1,l2,a2;float m1,m2;
  rd(A,MA,p,n,l1,a1,m1);rd(B,MB,p,n,l2,a2,m2);
  float w1=(1.-f)*(smoothstep(1.5,28.,head(p,ta))+.001)+1e-7,w2=f*(smoothstep(1.5,28.,head(p,tb))+.001)+1e-7;
  float k=w2/(w1+w2);
  vec3 l=mix(l1,l2,k),a=mix(a1,a2,k);float m=mix(m1,m2,k);
  float h=1.-smoothstep(-.6,.9,head(p,t));
  if(h>0.){vec2 q1=rot(p,ta-t),q2=rot(p,tb-t);
    rd(A,MA,q1,n,l1,a1,m1);rd(B,MB,q2,n,l2,a2,m2);
    l=mix(l,mix(l1,l2,f),h);a=mix(a,mix(a1,a2,f),h);m=mix(m,mix(m1,m2,f),h);}
  float tx=texture(T,fc/res).r;
  vec3 paint=mix(vec3(1.),mix(wall,ink,tx),1.-m);
  vec3 c=(l*gain*vec3(1.85,1.46,1.05)+a*amb*vec3(.92,1.,1.12))*paint;
  vec2 ax=vec2(sin(t),-cos(t));float d=length(p-J-ax*.58*U)/U;
  c+=vec3(1.,.62,.28)*gain*.085*exp(-max(d-.46,0.)*2.6)*(1.-h);
  c*=1.-.34*smoothstep(600.,330.,p.x)*smoothstep(520.,240.,p.y);      // the wall falls off a little behind the text
  c*=1.-.28*smoothstep(110.,10.,fc.y/scl);
  o=vec4(tone(c*1.12)+(hash(gl_FragCoord.yx+7.)-.5)/255.,1.);
}`;

const imgs = {};            // url -> Promise<HTMLImageElement>
const pool = new Map();     // url -> {tex, used}
let clock = 0;
const POOL = innerWidth < 800 ? 8 : 24;
const url = (f, t) => `frames/${f}-${t}.webp`;
function fetchImg(u) {
  return imgs[u] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { i.ready = true; ok(i); }); i.onerror = no; i.src = u; imgs['_' + u] = i; });
}
const ready = u => imgs['_' + u] && imgs['_' + u].ready;
function tex(u) {
  let e = pool.get(u);
  if (!e) {
    if (!ready(u)) return null;
    let t;
    if (pool.size >= POOL) { let k, m = 1 / 0; for (const [a, b] of pool) if (b.used < m) { m = b.used; k = a; } t = pool.get(k).tex; pool.delete(k); }
    else t = newTex();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgs['_' + u]);
    pool.set(u, e = { tex: t });
  }
  e.used = ++clock;
  return e.tex;
}
function newTex() {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  return t;
}
function initGL() {
  gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  const pr = gl.createProgram();
  for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return false; }
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  for (const n of ['A', 'B', 'MA', 'MB', 'T', 'res', 'off', 'scl', 'ta', 'tb', 't', 'f', 'gain', 'amb', 'wall', 'ink']) U_[n] = gl.getUniformLocation(pr, n);
  ['A', 'B', 'MA', 'MB', 'T'].forEach((n, i) => gl.uniform1i(U_[n], i));
  letters = newTex();
  return true;
}

/* the lamp stands in for the i of its own name */
function paintLetters(w, h, d) {
  const c = document.createElement('canvas'); c.width = w * d; c.height = h * d;
  const x = c.getContext('2d'); x.scale(d, d);
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
  const jx = S.ox + JX * S.s, by = S.oy + WALL * S.s, m = w < 760 ? 14 : clamp(w * .032, 20, 56);
  const F = e => `500 ${e}px Jost`;
  x.font = F(100);
  const a = x.measureText('Ch'), b = x.measureText('cco');
  const inkA = (a.actualBoundingBoxLeft + a.actualBoundingBoxRight) / 100, inkB = (b.actualBoundingBoxLeft + b.actualBoundingBoxRight) / 100;
  const gap = .075, st = 11.5 * S.s;
  const e = Math.min((jx - st - m) / (inkA + gap), (w - jx - st - m) / (inkB + gap), 430 * S.s);
  x.font = F(e); x.textBaseline = 'alphabetic';
  const A = x.measureText('Ch'), B = x.measureText('cco');
  x.fillText('Ch', jx - st - gap * e - A.actualBoundingBoxRight, by);
  x.fillText('cco', jx + st + gap * e + B.actualBoundingBoxLeft, by);
  gl.bindTexture(gl.TEXTURE_2D, letters);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
}

function layout() {
  const w = hero.clientWidth, small = w <= 760, h = cv.clientHeight;
  const d = S.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  S.s = small ? Math.max(Math.min(h / SH, w / 396), w / SW) : Math.max(w / SW, h / SH * .94);
  S.ox = clamp((small ? w * .455 : w * .443) - JX * S.s, w - SW * S.s, 0);
  S.oy = h - SH * S.s;
  if (gl) paintLetters(w, h, d);
  // arc and its labels
  const jx = S.ox + JX * S.s, jy = S.oy + JY * S.s, r = S.r = Math.min(1.27 * U * S.s, w - jx - 32);
  S.jx = jx; S.jy = jy;
  $('#arcPath').setAttribute('d', `M${jx} ${jy - r}A${r} ${r} 0 0 1 ${jx + r} ${jy}`);
  let tk = '';
  for (let a = 0; a <= 90; a += 15) { const q = a * Math.PI / 180, k = a % 45 ? 7 : 14; tk += `<line x1="${jx + Math.sin(q) * r}" y1="${jy - Math.cos(q) * r}" x2="${jx + Math.sin(q) * (r + k)}" y2="${jy - Math.cos(q) * (r + k)}"/>`; }
  $('#arcTicks').innerHTML = tk;
  const up = $('#arcUp'), si = $('#arcSide');
  up.setAttribute('x', jx - 44); up.setAttribute('y', jy - r + 6);
  si.setAttribute('x', jx + r + 40); si.setAttribute('y', jy + 6);
  const g = 1.2 * U * S.s; grab.style.width = grab.style.height = g + 'px'; S.g = g;
  const bw = 232 * S.s, bh = 100 * S.s;
  Object.assign(base.style, { left: jx - bw / 2 + 'px', top: S.oy + 684 * S.s + 'px', width: bw + 'px', height: bh + 'px' });
  const hint = $('#hint');
  const hl = Math.max(20, S.ox + 262 * S.s);
  hint.style.cssText = small ? '' : `left:${hl}px;width:${Math.min(180 * S.s, jx - bw / 2 - hl - 8)}px;top:${S.oy + 712 * S.s}px`;
  place();
}
function place() {
  const a = S.tilt * Math.PI / 180, x = S.jx + Math.sin(a) * .58 * U * S.s, y = S.jy - Math.cos(a) * .58 * U * S.s;
  grab.style.transform = `translate(${x - S.g / 2}px,${y - S.g / 2}px)`;
  const k = S.r - .58 * U * S.s;
  $('#knob').style.transform = `translate(${Math.sin(a) * k}px,${-Math.cos(a) * k}px)`;
  $('#deg').textContent = Math.round(S.tilt) + '°';
}

function pair() {
  let a = Math.min(LAST - STEP, Math.floor(S.tilt / STEP) * STEP), b = a + STEP;
  const has = t => ready(url(S.finish, t)) && ready(url('m', t));
  // while frames are still arriving, fall back to the nearest ones in hand
  while (a > 0 && !has(a)) a -= STEP;
  while (b < LAST && !has(b)) b += STEP;
  if (!has(a) && !has(b)) return null;
  if (!has(a)) a = b; if (!has(b)) b = a;
  return [a, b];
}
function draw() {
  const pr = pair(); if (!pr) return false;
  const [a, b] = pr, L = LOOK[S.finish], R = Math.PI / 180;
  const tx = [tex(url(S.finish, a)), tex(url(S.finish, b)), tex(url('m', a)), tex(url('m', b)), letters];
  tx.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  gl.activeTexture(gl.TEXTURE0 + 7);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U_.res, cv.width, cv.height); gl.uniform2f(U_.off, S.ox * S.dpr, S.oy * S.dpr);
  gl.uniform1f(U_.scl, S.s * S.dpr); gl.uniform1f(U_.ta, a * R); gl.uniform1f(U_.tb, b * R); gl.uniform1f(U_.t, S.tilt * R);
  gl.uniform1f(U_.f, a === b ? 0 : clamp((S.tilt - a) / (b - a), 0, 1));
  gl.uniform1f(U_.gain, S.gain * S.swap); gl.uniform1f(U_.amb, (1.35 - .75 * S.gain) * (.25 + .75 * S.swap));
  gl.uniform3fv(U_.wall, L.wall); gl.uniform3fv(U_.ink, L.ink);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  root.classList.add('gl');
  // writing on the wall goes dark where the light falls on it
  const lit = S.gain * S.swap > .3, alu = S.finish === 'aluminium';
  hero.classList.toggle('lit', lit && !alu);
  hero.classList.toggle('dark-type', lit && S.tilt < (alu ? 45 : 78));
  $('#arcUp').classList.toggle('ink', lit && (!alu || S.tilt < 25));
  $('#arcSide').classList.toggle('ink', lit && S.tilt > (alu ? 48 : 30));
  return true;
}

let last = 0, holding = null, swapTo = null;
const target = () => S.on ? .1 + .9 * S.level * S.level : 0;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  let busy = false;
  if (intro) { S.want = intro(now); busy = true; }
  if (holding && holding.dim) {
    S.level += holding.dir * dt * .55;
    if (S.level <= 0) { S.level = 0; holding.dir = 1; } else if (S.level >= 1) { S.level = 1; holding.dir = -1; }
    say(); busy = true;
  }
  const k = calm ? 1 : 1 - Math.exp(-dt * (intro ? 30 : 14));
  const dT = S.want - S.tilt; if (Math.abs(dT) > .02) { S.tilt += dT * k; busy = true; place(); } else if (dT) { S.tilt = S.want; place(); }
  const g = target(), dG = g - S.gain; if (Math.abs(dG) > .002) { S.gain += dG * (calm ? 1 : 1 - Math.exp(-dt * 9)); busy = true; } else S.gain = g;
  if (swapTo) {
    S.swap = Math.max(0, S.swap - dt / .22); busy = true;
    if (!S.swap && ready(url(swapTo, near()))) { S.finish = swapTo; swapTo = null; }
  } else if (S.swap < 1) { S.swap = Math.min(1, S.swap + dt / .4); busy = true; }
  if (visible) draw();
  if (busy && visible) requestAnimationFrame(tick); else running = false;
}
const near = () => Math.round(S.want / STEP) * STEP;
function wake() { if (gl && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

function setTilt(d) { S.want = clamp(d, 0, 90); tiltIn.value = Math.round(S.want); tiltIn.setAttribute('aria-valuetext', Math.round(S.want) + ' degrees'); wake(); }
function say() {
  const s = $('#hintState'), t = $('#hintText');
  let a, b;
  if (!S.on) { a = 'Off'; b = 'Touch the base for light.'; }
  else if (S.level > .98) { a = 'On full, 8 hours'; b = 'Touch the base for off. Hold it to dim.'; }
  else if (S.level < .02) { a = 'On low, 30 hours'; b = 'Hold the base to bring it back up.'; }
  else { a = 'Dimmed'; b = 'Keep holding for lower or higher.'; }
  if (s.textContent !== a) { s.textContent = a; t.textContent = b; }
  base.setAttribute('aria-pressed', S.on);
  dimIn.value = Math.round(S.level * 100);
}

/* tilt by hand */
let drag = null;
const angle = e => { const r = hero.getBoundingClientRect(); let a = Math.atan2(e.clientX - r.left - S.jx, -(e.clientY - r.top - S.jy)) * 180 / Math.PI; return a < -90 ? 90 : a; };
grab.addEventListener('pointerdown', e => { if (e.button) return; intro = null; drag = angle(e) - S.tilt; if (Math.abs(drag) > 40) drag = 0; grab.setPointerCapture(e.pointerId); grab.classList.add('on'); e.preventDefault(); });
grab.addEventListener('pointermove', e => { if (drag !== null) setTilt(angle(e) - drag); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) grab.addEventListener(n, () => { drag = null; grab.classList.remove('on'); });
tiltIn.addEventListener('input', () => { intro = null; setTilt(+tiltIn.value); });
tiltIn.addEventListener('focus', () => hero.classList.toggle('kbd-tilt', tiltIn.matches(':focus-visible')));
tiltIn.addEventListener('blur', () => hero.classList.remove('kbd-tilt'));

/* touch the base, or hold it */
base.addEventListener('pointerdown', e => {
  if (e.button) return; base.setPointerCapture(e.pointerId);
  const h = holding = { dim: false, dir: S.level > .5 ? -1 : 1 };
  h.timer = setTimeout(() => { h.dim = true; if (!S.on) { S.on = true; S.level = 0; h.dir = 1; } say(); wake(); }, 380);
});
const release = () => { if (!holding) return; clearTimeout(holding.timer); const was = holding.dim; holding = null; if (!was) { S.on = !S.on; } say(); wake(); };
base.addEventListener('pointerup', release);
base.addEventListener('pointercancel', () => { if (holding) { clearTimeout(holding.timer); holding = null; } });
base.addEventListener('contextmenu', e => e.preventDefault());
base.addEventListener('click', e => { if (e.detail === 0) { S.on = !S.on; say(); wake(); } });   // keyboard and assistive tech
dimIn.addEventListener('input', () => { S.on = true; S.level = dimIn.value / 100; say(); wake(); });
dimIn.addEventListener('focus', () => hero.classList.toggle('kbd-dim', dimIn.matches(':focus-visible')));
dimIn.addEventListener('blur', () => hero.classList.remove('kbd-dim'));

function loadSet(f, first) {
  const all = []; for (let t = 0; t <= LAST; t += STEP) all.push(t);
  all.sort((a, b) => Math.abs(a - first) - Math.abs(b - first));
  const get = t => Promise.all([fetchImg(url('m', t)), fetchImg(url(f, t))]);
  const head = get(all[0]).then(wake);
  return { head, rest: head.then(() => Promise.all(all.slice(1).map(get))).then(wake) };
}
async function start() {
  if (!initGL()) { gl = null; root.classList.add('nogl'); return; }
  try { await document.fonts.load('500 100px Jost', 'Chico'); } catch (e) {}
  layout();
  S.tilt = S.want = calm ? 50 : 0; place();
  try {
    const { head, rest } = loadSet(S.finish, near());
    await head;
    await new Promise(r => setTimeout(r, calm ? 0 : 500));
    S.on = true; say(); wake();
    await rest;
    if (!calm && drag === null && S.want === 0) {
      const t0 = performance.now() + 350, io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      intro = n => { const t = (n - t0) / 1000; if (t < 0) return 0; if (t < 1.9) return 90 * io(t / 1.9); if (t < 2.25) return 90; if (t < 3.5) return 90 - 40 * io((t - 2.25) / 1.25); intro = null; tiltIn.value = 50; return 50; };
      wake();
    }
  } catch (e) { if (!root.classList.contains('gl')) root.classList.add('nogl'); }
}
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(hero);
let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (gl) { layout(); wake(); } }); });
cv.addEventListener('webglcontextlost', () => { root.classList.remove('gl'); root.classList.add('nogl'); gl = null; });
start();

/* ---------- finish, shared by hero and shop ---------- */
function setFinish(f) {
  root.dataset.finish = f; $('#buyName').textContent = NAMES[f];
  if (!gl) return;
  if (f === S.finish) { swapTo = null; wake(); return; }
  swapTo = f; loadSet(f, near()).rest.catch(() => { if (swapTo === f && !ready(url(f, near()))) { swapTo = null; wake(); } }); wake();
}
document.querySelectorAll('[name=finish]').forEach(r => { r.addEventListener('change', () => setFinish(r.value)); if (r.checked && r.value !== 'red') setFinish(r.value); });

/* ---------- page ---------- */
new IntersectionObserver(([e]) => { $('#bar').classList.toggle('solid', !e.isIntersecting); $('.bar-name').tabIndex = e.isIntersecting ? -1 : 0; }, { rootMargin: '-70px 0px 0px' }).observe(hero);
const seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target); const t = e.target; if (t.dataset.a) t.querySelector('.g-head').style.transform = `rotate(${t.dataset.a}deg)`; else t.classList.add('seen'); }), { threshold: .4 });
document.querySelectorAll('.glyph,.hours').forEach(n => seen.observe(n));

/* ---------- bag ---------- */
const bag = {}, dlg = $('#bag'), HEX = { aluminium: '#7f8b92', green: '#1d5a40', red: '#b5402b' };
function renderBag() {
  const n = Object.values(bag).reduce((a, b) => a + b, 0);
  $('#bagCount').textContent = n; $('#bagOpen').hidden = !n && !dlg.open;
  $('#bagTotal').textContent = '€' + n * 140; $('#checkout').disabled = !n;
  $('#bagList').innerHTML = n ? Object.keys(bag).filter(f => bag[f]).map(f => `<li><svg viewBox="0 0 120 130" style="color:${HEX[f]}" aria-hidden="true"><use href="#g-body"/><use href="#g-head"/></svg><div><b>Chicco, ${NAMES[f]}</b><br>€140</div><div class="qty"><button type="button" data-f="${f}" data-d="-1" aria-label="One ${NAMES[f]} fewer">−</button><span>${bag[f]}</span><button type="button" data-f="${f}" data-d="1" aria-label="One more ${NAMES[f]}">+</button></div></li>`).join('') : '<li style="display:block">Nothing in here. Pick a finish and add a lamp.</li>';
}
const NOTE = $('#bagNote').textContent;
function openBag() { $('#bagNote').textContent = NOTE; dlg.showModal(); renderBag(); }
$('#buyForm').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target).get('finish'); bag[f] = (bag[f] || 0) + 1; openBag(); });
$('#bagOpen').addEventListener('click', openBag);
$('#bagClose').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); const b = e.target.closest('[data-f]'); if (b) { const { f, d } = b.dataset; bag[f] += +d; renderBag(); const s = $(`[data-f=${f}][data-d="${d}"]`) || $('#bagClose'); s.focus(); } });
dlg.addEventListener('close', renderBag);
$('#checkout').addEventListener('click', () => { $('#bagNote').textContent = 'Checkout is not connected in this preview, so nothing has been ordered.'; });
})();
