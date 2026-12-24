/* One day on a wall.
   The page is the shop's wall, from the painted sign down to the street. Scrolling is the clock: 8:30 at the top,
   8:30 the next morning at the end. Every section owns a canvas that holds only light and shadow and is multiplied
   over the painted wall, so the words stand in the same light as the plaster. No library, nothing is loaded from elsewhere. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
  const keys = (v, list) => { if (v <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (v <= list[i][0]) return mix(list[i - 1][1], list[i][1], (v - list[i - 1][0]) / (list[i][0] - list[i - 1][0])); return list.at(-1)[1]; };
  const part = (v, a, b) => ease(clamp((v - a) / (b - a)));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------------------------------------------------------------- the sun, by the hour

  // hour, sunlight, light of the sky (linear red, green, blue)
  const HOURS = [
    [4.5, [0, 0, 0], [.040, .055, .115]],
    [5.6, [0, 0, 0], [.105, .110, .185]],
    [6.4, [.10, .04, .02], [.190, .165, .215]],
    [7.3, [.52, .31, .17], [.225, .220, .270]],
    [8.5, [.67, .535, .375], [.235, .245, .300]],
    [10, [.68, .585, .450], [.245, .260, .315]],
    [13, [.66, .610, .520], [.265, .285, .330]],
    [16, [.69, .570, .410], [.250, .255, .305]],
    [17.5, [.74, .475, .235], [.235, .220, .275]],
    [18.5, [.72, .355, .135], [.220, .185, .245]],
    [19.6, [.10, .03, .01], [.190, .155, .235]],
    [20.4, [0, 0, 0], [.110, .115, .205]],
    [21.6, [0, 0, 0], [.050, .066, .135]],
    [28.5, [0, 0, 0], [.040, .055, .115]],
  ];
  function lightAt(hour) {
    const t = ((hour - 4.5) % 24 + 24) % 24 + 4.5;
    let i = 1; while (i < HOURS.length - 1 && HOURS[i][0] < t) i++;
    const [a, b] = [HOURS[i - 1], HOURS[i]], p = clamp((t - a[0]) / (b[0] - a[0])), blend = (x, y) => x.map((v, k) => mix(v, y[k], p));
    const noon = clamp(t, 5.8, 20.2) - 13; // the shadow lies left in the morning, under the wheel at one, right in the evening
    return { k: [-2.634 * Math.tan(.115 * noon), Math.max(.16, 1.15 - .6 * (noon / 4.5) ** 2)], sun: blend(a[1], b[1]), sky: blend(a[2], b[2]) };
  }

  // ---------------------------------------------------------------- the light, worked out for each point of the wall

  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const WALL = `#version 300 es
precision highp float;
uniform vec2 uSize, uMix;             // canvas in css pixels; between these heights light A turns into light B
uniform float uDpr, uTop;             // pixels for each css pixel; where the canvas starts on the wall
uniform vec2 uKa, uKb;                // how far a shadow travels, sideways and down, for each pixel between thing and wall
uniform vec3 uSunA, uSunB, uSkyA, uSkyB;
uniform vec4 uWheel;                  // middle x, y; distance from the wall; radius
uniform float uSpin, uSoft;
uniform vec4 uEdge;                   // the straight shade that climbs in the evening: height, left end of the row of bikes, its width, on
uniform vec4 uLamp; uniform vec3 uGlow; // street lamp: x, y, distance, on
uniform sampler2D uSlope, uSpokes, uBikes;
uniform float uBikesTall;
out vec4 o;

float side(float x){ return abs(x) < .03 ? (x < 0. ? -.03 : .03) : x; }
// The wheel hangs at a right angle to the wall, like any shop sign, so its shadow is a slanted oval.
float wheel(vec2 q, vec2 k){
  float den = side(k.x);
  float s = (uWheel.x - q.x) / den;                       // distance from the wall at which this ray meets the wheel
  if (s <= 0.) return 0.;
  vec2 a = vec2(s - uWheel.z, q.y - k.y * s - uWheel.y) / uWheel.w;
  float r = length(a);
  if (r > 1.3) return 0.;
  float w = max(s * uSoft / uWheel.w * .5, .0014);
  // The tyre is a tube: it keeps its thickness when the light comes along the wheel.
  vec3 l = normalize(vec3(den, -k.y, 1.)); vec2 e = a / max(r, 1e-4);
  float along = dot(vec2(l.z, l.y), vec2(-e.y, e.x));
  float d = abs(r - .954) * abs(l.x) / sqrt(max(1. - along * along, .02));
  float tyre = 1. - smoothstep(.046 - w, .046 + w, d);
  float c = cos(uSpin), n = sin(uSpin);
  float px = s * uSoft * float(textureSize(uSpokes, 0).x) / (2.08 * uWheel.w);
  float spokes = r < .93 ? textureLod(uSpokes, mat2(c, -n, n, c) * a / 2.08 + .5, clamp(log2(max(px, 1.)), 0., 7.)).r : 0.;
  return max(tyre, spokes);
}
// Seven looks at the disc of the sun. The further the thing is from the wall, the softer its shadow.
float wheelShade(vec2 q, vec2 k){
  float s = max((uWheel.x - q.x) / side(k.x), 0.), sum = 0.;
  vec2 a = vec2(s - uWheel.z, q.y - k.y * s - uWheel.y) / uWheel.w;
  if (dot(a, a) > 2.) return 0.;
  for (int i = 0; i < 7; i++) { float t = float(i) * 2.39996, r = sqrt((float(i) + .5) / 7.) * s * uSoft * .75; sum += wheel(q + vec2(cos(t), sin(t)) * r, k); }
  return sum / 7.;
}
float bikes(vec2 q){
  float w = 3.5;
  float shade = smoothstep(uEdge.x - w, uEdge.x + w, q.y);
  float high = uEdge.z * uBikesTall;
  if (q.y < uEdge.x + 6. && q.y > uEdge.x - high) {
    vec2 m = vec2((q.x - uEdge.y) / uEdge.z, 1. - (uEdge.x - q.y) / high);
    if (m.x > 0. && m.x < 1.) {
      float lod = log2(max(float(textureSize(uBikes, 0).x) / uEdge.z * 1.7, 1.)), t = 0.;
      vec2 e = 1.5 / vec2(uEdge.z, high);
      t += textureLod(uBikes, m + e * vec2(1., .4), lod).r + textureLod(uBikes, m + e * vec2(-.4, 1.), lod).r;
      t += textureLod(uBikes, m - e * vec2(1., .4), lod).r + textureLod(uBikes, m - e * vec2(-.4, 1.), lod).r;
      shade = max(shade, t * .25);
    }
  }
  return shade;
}
void main(){
  vec2 q = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr, w = vec2(q.x, q.y + uTop);
  float m = smoothstep(uMix.x, uMix.y, q.y);
  vec2 k = mix(uKa, uKb, m); vec3 sun = mix(uSunA, uSunB, m), sky = mix(uSkyA, uSkyB, m);
  vec3 near = texture(uSlope, w / 1024.).rgb;
  vec2 h = (near.rg - .50196) * 1.7 + (texture(uSlope, w / 3100. + .37).rg - .50196) * 1.25;
  float dirt = near.b - .5;
  float lit = 1. + (-h.x * k.x + h.y * k.y) * .9;
  lit = lit < 1. ? 1. - (1. - lit) / (1. + (1. - lit) * .55) : 1. + (lit - 1.) / (1. + (lit - 1.) * 1.6);
  float open = 1.;
  if (uWheel.w > 0.) open -= wheelShade(q, k);
  if (uEdge.w > 0.) open *= 1. - bikes(q);
  vec3 light = sky * (1. + dirt * .45 - h.y * .22) + sun * lit * open;
  if (uLamp.w > 0.) {
    vec2 d = vec2(uLamp.x - q.x, q.y - uLamp.y) / uLamp.z;
    float rel = max(1. + (-h.x * d.x + h.y * d.y) * .8, 0.), r2 = dot(d, d);
    light += uGlow * uLamp.w * rel * pow(1. + r2, -1.5);
  }
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  o = vec4(pow(clamp(light, 0., 1.), vec3(1. / 2.2)) + grain / 200., 1.);
}`;

  // A wheel seen along its axle: 36 spokes, crossed three times, high flange hub, valve.
  function drawSpokes(size) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), k = size / 2.08, T = Math.PI / 180, full = Math.PI * 2;
    c.width = c.height = size;
    g.fillRect(0, 0, size, size); g.setTransform(k, 0, 0, k, size / 2, size / 2);
    const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)], rim = .873;
    const ring = (a, b) => { g.beginPath(); g.arc(0, 0, a, 0, full); g.closePath(); g.moveTo(b, 0); g.arc(0, 0, b, 0, full, true); g.closePath(); g.fill('evenodd'); };
    const line = (a, b, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    g.fillStyle = g.strokeStyle = '#fff';
    ring(.93, rim);
    for (let i = 0; i < 36; i++) {
      const side = i % 2, n = i >> 1, hub = (n * 20 + side * 10) * T, end = hub + (n % 2 ? -60 : 60) * T;
      const a = at(.083, hub), b = at(rim + .004, end), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      line(a, b, .0072); line([b[0] - u[0] * .036, b[1] - u[1] * .036], b, .0135);
    }
    ring(.112, .06); g.beginPath(); g.arc(0, 0, .064, 0, full); g.fill();
    g.fillStyle = '#000'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(...at(.087, (i * 40 + 5) * T), .0135, 0, full); g.fill(); }
    line(at(rim - .118, -52 * T), at(rim, -52 * T), .015); line(at(rim - .128, -52 * T), at(rim - .098, -52 * T), .023);
    return c;
  }

  const picture = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };

  async function makeLight() {
    const own = document.createElement('canvas');
    const gl = own.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; };
    const build = (text) => {
      const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, text));
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join());
      const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name, type } = gl.getActiveUniform(p, i); at[name] = [gl.getUniformLocation(p, name), type]; }
      return { p, set(values) {
        for (const [name, v] of Object.entries(values)) {
          const [where, type] = at[name] || []; if (!where) continue;
          if (type === gl.SAMPLER_2D) gl.uniform1i(where, v); else if (type === gl.FLOAT) gl.uniform1f(where, v); else gl['uniform' + v.length + 'fv'](where, v);
        }
      } };
    };
    const wall = build(WALL);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const texture = (unit, source, repeat) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    };
    const [slope, row] = await Promise.all([picture('img/plaster.webp'), picture('img/bikes.webp')]);
    texture(0, slope, true); texture(1, drawSpokes(Math.min(innerWidth, 900) * devicePixelRatio > 800 ? 2048 : 1024)); texture(2, row);
    return (canvas, values) => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const dense = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(2.2e6 / (w * h))), W = Math.round(w * dense), H = Math.round(h * dense);
      if (own.width !== W || own.height !== H) { own.width = W; own.height = H; }
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.useProgram(wall.p);
      wall.set({ uSize: [w, h], uDpr: dense, uSlope: 0, uSpokes: 1, uBikes: 2, uBikesTall: row.height / row.width, uSoft: .013, ...values });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.getContext('2d').drawImage(own, 0, 0);
    };
  }

  // ---------------------------------------------------------------- where things are, and what time it is there

  const parts = $$('[data-light]').map((el) => ({ el, name: el.dataset.light, canvas: $('canvas.light', el) }));
  const by = Object.fromEntries(parts.map((p) => [p.name, p]));
  let view, stops;

  function measure() {
    const W = document.documentElement.clientWidth, H = innerHeight, end = document.documentElement.scrollHeight - H;
    for (const p of parts) { p.top = p.el.getBoundingClientRect().top + scrollY; p.high = p.el.offsetHeight; }
    const tall = W < H * .9;
    // Where the reader stops: the middle of a section, or its whole length if it is taller than the screen.
    const rest = (p) => { const extra = p.high - H; return extra > 0 ? [p.top, p.top + extra] : [p.top + extra / 2, p.top + extra / 2]; };
    const [p0, p1] = rest(by.prices), [l0, l1] = rest(by.lend), [c0, c1] = rest(by.closed);
    stops = [[0, 8.5], [H * .08, 8.55], [p0, 9.7], [p1, 9.95], [l0 - H * .06, 17.1], [l1 + H * .06, 17.7], [c0, 21.7], [c1, 22.4], [end - H * .22, 32.1], [end, 32.5]]
      .map(([y, t], i, all) => [clamp(y, i ? all[i - 1][0] : 0, end), t]);
    // The sign: a wheel on a bracket. It is fixed to the wall, but the wall is long, so it goes down with the reader as far as the prices.
    const first = tall ? [W * 1.0, H * .10, H * .36, H * .30] : [W * 1.0, H * .02, H * .52, H * .47];
    const second = tall ? [W * .98, p0 + H * .05, H * .30, H * .25] : [W * .60, p0 + H * .13, H * .44, H * .36];
    view = { W, H, end, tall, first, second, prices: p0, lean: tall ? .58 : 1 };
  }
  const hourAt = (y) => { let i = 1; while (i < stops.length - 1 && stops[i][0] < y) i++; const [a, b] = [stops[i - 1], stops[i]]; return mix(a[1], b[1], b[0] > a[0] ? ease(clamp((y - a[0]) / (b[0] - a[0]))) : 1); };
  const wheelAt = (y) => { const p = part(y, view.H * .05, view.prices), a = view.first, b = view.second; return a.map((v, i) => mix(v, b[i], p)); };

  const shade = (hour) => {
    const { W, H, tall } = view, s = by.lend, rise = keys(hour, [[13, 1.25], [16.3, .80], [17.4, .60], [18.5, .34], [19.4, -.25], [20.2, -1.6]]);
    const wide = tall ? W * 2.5 : W * 1.02, x = tall ? keys(hour, [[16.4, -W * 1.55], [17.4, -W * .75], [18.4, W * .02]]) : keys(hour, [[16.4, -W * .09], [17.4, -W * .01], [18.4, W * .07]]);
    return { y: hour > 24 || hour < 12 ? s.top + s.high * 2 : s.top + s.high * rise, x, wide };
  };

  /** Everything the program needs to light one section. from and to: the hours at its upper and lower edge. */
  function values(p, from, to, wheelY, spin) {
    const a = lightAt(from), b = from === to ? a : lightAt(to), lean = (k) => [k[0] * view.lean, k[1]];
    const w = wheelAt(wheelY), seen = p.name === 'sign' || p.name === 'prices';
    const v = {
      uTop: p.top, uMix: [p.high * .35, p.high * 1.05], uKa: lean(a.k), uKb: lean(b.k), uSunA: a.sun, uSunB: b.sun, uSkyA: a.sky, uSkyB: b.sky,
      uWheel: seen ? [w[0], w[1] - p.top, w[2], w[3]] : [0, 0, 0, 0], uSpin: spin, uEdge: [0, 0, 1, 0], uLamp: [0, 0, 1, 0], uGlow: [0, 0, 0],
    };
    // In the evening the far side of the street throws a straight shade, and the four loan bikes stand on its edge.
    const edge = shade((from + to) / 2);
    v.uEdge = [edge.y - p.top, edge.x, edge.wide, 1];
    return v;
  }

  // ---------------------------------------------------------------- drawing

  let draw, clock = 8.5, spin = .3, whirl = 0, run = null, asked = 0, last = 0, jump = false;
  const onScreen = (p) => p.top < scrollY + innerHeight && p.top + p.high > scrollY;
  const still = { sign: [8.5, 8.7], prices: [9.7, 13.5], lend: [16.6, 18.6], closed: [20.9, 22.4], street: [29, 32.5] };
  const restY = { sign: () => 0, prices: () => view.prices, lend: () => view.prices, closed: () => view.prices, street: () => view.prices };
  function paint(p) { draw(p.canvas, values(p, clock, clock, scrollY, spin)); p.live = true; }
  function settle(p) { const [a, b] = still[p.name]; draw(p.canvas, values(p, a, b, restY[p.name](), .3)); p.live = false; }

  function frame(now) {
    asked = 0; if (!draw) return;
    const dt = jump || !last ? 1 / 60 : Math.min((now - last) / 1000, .1); last = now;
    let goal = hourAt(scrollY), busy = false;
    if (run) { goal = run.step(now); busy = !run.over; clock = goal; }
    else { const way = goal - clock; if (jump || Math.abs(way) < .002) clock = goal; else { clock += way * (1 - Math.exp(-dt * 7)); busy = true; } }
    if (Math.abs(whirl) > .004 && !jump) { spin += whirl * dt; whirl *= Math.exp(-dt * 1.1); busy = true; } else whirl = 0;
    for (const p of parts) if (onScreen(p)) paint(p); else if (p.live) settle(p);
    if (busy) ask(); else last = 0;
  }
  const ask = () => { asked ||= requestAnimationFrame(frame); };

  // ---------------------------------------------------------------- press a repair: the day runs for as long as the work takes

  const list = $('.tariff'), said = $('[role=status]'), count = $('.count'), rows = $$('.jobs button');
  const EVENING = 18.4;
  // Daylight takes its time, nights go by quickly. path: hour -> share of the way.
  function journey(from, to) {
    const speed = (h) => { const t = ((h % 24) + 24) % 24; return t > 20.3 || t < 5.7 ? 6.5 : t > 19 || t < 7.5 ? 2.6 : 1; };
    const points = [[0, from]]; let at = 0;
    for (let h = from; h < to; h += .1) { at += .1 / speed(h); points.push([at, Math.min(to, h + .1)]); }
    return { long: at, hour(p) { const x = p * at; let lo = 0, hi = points.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (points[m][0] < x) lo = m; else hi = m; } return mix(points[lo][1], points[hi][1], clamp((x - points[lo][0]) / (points[hi][0] - points[lo][0] || 1))); } };
  }
  function start(button) {
    const days = button.dataset.run === 'days', from = 9.8, way = journey(from, days ? from + 48 : EVENING);
    rows.forEach((b) => b.setAttribute('aria-pressed', b === button));
    list.dataset.run = button.dataset.run;
    const [price, name] = [$('b', button).textContent, $('span', button).textContent];
    said.textContent = days ? `${name}, ${price}: two days.` : `${name}, ${price}: here before 10:00, ready the same evening.`;
    const t0 = performance.now(), time = calm.matches ? 0 : way.long * 330;
    run = { over: false, step(now) {
      const p = time ? clamp((now - t0) / time) : 1, hour = way.hour(p < 1 ? mix(p, ease(p), .75) : 1);
      if (days) count.textContent = hour < from + 24 && p < 1 ? 'One day' : 'Two days.';
      if (p === 1 || jump) { this.over = true; count.textContent = 'Two days.'; return days ? from : EVENING; }
      return hour;
    } };
    whirl += 1.6; ask();
  }
  function calmDown() { run = null; delete list.dataset.run; rows.forEach((b) => b.removeAttribute('aria-pressed')); count.textContent = 'Two days.'; }
  rows.forEach((b) => b.addEventListener('click', () => start(b)));

  let before = 0;
  addEventListener('scroll', () => { whirl = clamp(whirl + (scrollY - before) * .012, -9, 9); before = scrollY; if (run?.over) calmDown(); ask(); }, { passive: true });
  window.__hour = (h) => { run = { over: true, step: () => h }; jump = true; frame(performance.now()); jump = false; };

  (window.__settlers ??= {}).scene = async () => { await ready; jump = true; cancelAnimationFrame(asked); asked = 0; frame(performance.now()); jump = false; };
  window.__settle ??= async () => { for (const k of Object.keys(window.__settlers)) await window.__settlers[k](); };

  const ready = (async () => {
    await document.fonts.ready; measure();
    draw = await makeLight(); if (!draw) return;
    before = scrollY; clock = hourAt(scrollY); frame(performance.now());
    for (const p of parts) if (!onScreen(p)) settle(p);
    new ResizeObserver(() => { measure(); parts.forEach((p) => { if (!onScreen(p)) settle(p); }); ask(); }).observe(document.body);
  })();
  ready.then(() => { document.documentElement.classList.add('lit'); }, (e) => console.warn(e));
})();
