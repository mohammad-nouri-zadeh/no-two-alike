// Runs inside the browser, in every page look.mjs opens, before the page's own scripts (so that it can watch a canvas
// from its first frame). It reads the page and does not change it (only mute() does, as the last step). look.mjs calls it through window.__look.
//   1 helpers   2 waiting   3 what moves   4 what is wrong   5 pointer, keys and buttons   6 darkroom
(() => {
  'use strict';
  if (window !== window.top || window.__look) return;
  // look.mjs sets w and h: a phone browser reports a wider innerWidth when the page overflows.
  const look = (window.__look = { w: innerWidth, h: innerHeight });

  // ---------------------------------------------------------------- 1 helpers

  const squeeze = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const quote = (s) => { const t = squeeze(s); return `"${t.length > 46 ? t.slice(0, 45) + '…' : t}"`; };
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const styleOf = (el, pseudo) => getComputedStyle(el, pseudo);
  const parentOf = (el) => el.parentElement || el.getRootNode().host || null;
  const ownText = (el) => squeeze([...el.childNodes].map((n) => (n.nodeType === 3 ? n.data : '')).join(' '));
  const allText = (el) => squeeze(el.innerText ?? el.textContent);
  const labelOf = (el) => allText(el) || el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.title || name(el);

  const NOT_DRAWN = new RegExp('^(script|style|link|meta|title|base|noscript|template|br|wbr|source|track|param|option|' +
    'optgroup|defs|symbol|clippath|mask|lineargradient|radialgradient|stop|filter|fe[a-z]+|animate[a-z]*|desc|metadata)$', 'i');

  // Every element that can be drawn, in document order, open shadow roots included.
  function elements(root = document.body) {
    const out = [];
    const walk = (parent) => {
      for (const el of parent.children) {
        if (out.length >= 5000) return;
        if (NOT_DRAWN.test(el.tagName)) continue;
        out.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
        walk(el);
      }
    };
    if (root) walk(root);
    return out;
  }

  // A short name that can be found in the code of the page: an id, a class, or the tag inside something with a name.
  function name(el) {
    if (!el || el === document.body || el === document.documentElement) return 'the page';
    const tag = el.tagName.toLowerCase();
    const telling = /^(img|canvas|video|svg|button|a|input|select|h1|h2|h3)$/.test(tag) ? tag : '';
    if (el.id) return `${telling}#${el.id}`;
    const cls = [...el.classList].find((c) => /^[a-z][\w-]{1,30}$/i.test(c));
    if (cls) return `${telling}.${cls}`;
    if (el.currentSrc && !el.currentSrc.startsWith('data:')) return `${tag} ${decodeURI(el.currentSrc).split(/[?#]/)[0].split('/').pop()}`;
    let up = parentOf(el);
    while (up && !up.id && !up.classList.length) up = parentOf(up);
    return up ? `${name(up)} ${tag}` : tag;
  }

  // Any CSS colour, also oklch() and color-mix(), as [red, green, blue, alpha].
  const dot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const colours = new Map();
  function rgba(css) {
    if (!colours.has(css)) {
      const m = css.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
      if (m) colours.set(css, [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]]);
      else {
        dot.clearRect(0, 0, 1, 1); dot.fillStyle = 'transparent'; dot.fillStyle = css; dot.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
        colours.set(css, [r, g, b, a / 255]);
      }
    }
    return colours.get(css);
  }
  const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const luminance = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }
  function hsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    if (!d) return [0, 0, l];
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
  }

  // How much of an element reaches the eye, 0 to 1: its opacity times that of its parents, 0 when a parent cuts it away.
  let strengths = new WeakMap();
  function strength(el) {
    if (!el || el === document.documentElement) return 1;
    if (strengths.has(el)) return strengths.get(el);
    const s = styleOf(el);
    let v = +s.opacity * strength(parentOf(el));
    const inset = s.clipPath.match(/^inset\((\d+)/);
    if (s.display === 'none' || (inset && +inset[1] >= 50) || /^rect\([01](px)?, [01](px)?, [01]/.test(s.clip)) v = 0;
    else if (s.overflow !== 'visible' && s.display !== 'inline' && el !== document.body && (el.offsetWidth <= 2 || el.offsetHeight <= 2)) v = 0;
    strengths.set(el, v);
    return v;
  }
  function shown(el) {
    if (strength(el) <= 0.05 || styleOf(el).visibility !== 'visible' || el.checkVisibility?.() === false) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.right + scrollX > 0 && r.bottom + scrollY > 0;
  }
  const spoken = (el) => !el.closest('[aria-hidden=true]');

  // Text inside a scaled drawing or box: how much larger or smaller than its font size it is drawn.
  let scales = new WeakMap();
  function scaleOf(el) {
    if (el.ownerSVGElement) {
      const m = el.getScreenCTM?.();
      return m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1;
    }
    if (!el || el === document.documentElement) return 1;
    if (!scales.has(el)) {
      const s = styleOf(el), p = pose(s.transform);
      scales.set(el, p.size * (parseFloat(s.scale) || 1) * scaleOf(parentOf(el) || document.documentElement));
    }
    return scales.get(el);
  }

  // Every piece of text the visitor can see, with the size it is really drawn at.
  function texts() {
    strengths = new WeakMap(); scales = new WeakMap();
    const list = [], range = document.createRange();
    for (const el of [document.body, ...elements()]) {
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.data.trim() || !(shown(el) || (everSeen.has(el) && el.getClientRects().length))) continue;
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const s = styleOf(el);
        list.push({ t: squeeze(node.data), el, node, r, s, size: Math.round(parseFloat(s.fontSize) * scaleOf(el) * 10) / 10 });
      }
    }
    return list;
  }

  // ---------------------------------------------------------------- 2 waiting

  // The picture on a WebGL canvas is gone once it has been shown. So a small copy is made right after the page has drawn.
  const COLS = 32, ROWS = 20;
  const canvases = new Map(); // canvas -> { gl, small, pixels, draws, drawn: time, changed: time }
  const paper = () => {
    const c = new OffscreenCanvas(COLS, ROWS).getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'medium';
    return c;
  };
  function follow(canvas, gl) {
    if (!canvases.has(canvas)) canvases.set(canvas, { gl, small: paper(), pixels: null, draws: 0, drawn: 0, changed: 0 });
    return canvases.get(canvas);
  }
  function copy(canvas) {
    const c = follow(canvas, false);
    try {
      c.small.clearRect(0, 0, COLS, ROWS);
      c.small.drawImage(canvas, 0, 0, COLS, ROWS);
      const pixels = c.small.getImageData(0, 0, COLS, ROWS).data;
      if (!c.pixels || unlike(c.pixels, pixels)) c.changed = performance.now();
      c.pixels = pixels;
    } catch { /* holds a picture from another site: the browser does not let us read it */ }
    return c.pixels;
  }
  // Two small copies: is one cell clearly different, or all of them a little?
  function unlike(p, q) {
    let sum = 0, most = 0;
    for (let i = 0; i < p.length; i += 4) {
      const d = Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) + Math.abs(p[i + 3] - q[i + 3]);
      sum += d; if (d > most) most = d;
    }
    return most > 24 || sum / (p.length / 4) > 3;
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
    const ctx = getContext.call(this, kind, ...more);
    if (!ctx || !/webgl/.test(kind) || canvases.has(this)) return ctx;
    const canvas = this, c = follow(canvas, true);
    let waiting = false;
    for (const draw of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      const real = ctx[draw];
      if (real) ctx[draw] = function (...args) {
        if (!waiting) {
          waiting = true;
          queueMicrotask(() => { waiting = false; c.draws++; c.drawn = performance.now(); if (canvas.isConnected) copy(canvas); });
        }
        return real.apply(ctx, args);
      };
    }
    return ctx;
  };
  // The current small copy of a canvas or video.
  const pixelsOf = (el) => (canvases.get(el)?.gl ? canvases.get(el).pixels : copy(el));

  // What scrolls: the document, or one large box inside it.
  let box = null;
  look.page = () => {
    const doc = document.scrollingElement || document.documentElement;
    box = doc;
    if (doc.scrollHeight - look.h <= 40) {
      const inner = elements().filter((el) => /auto|scroll/.test(styleOf(el).overflowY) && el.scrollHeight - el.clientHeight > 40 &&
        el.clientWidth * el.clientHeight > look.w * look.h * 0.4);
      box = inner.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || doc;
    }
    const high = box === doc ? look.h : box.clientHeight;
    return {
      total: Math.max(0, box.scrollHeight - high), screens: +(box.scrollHeight / high).toFixed(1), high, y: box.scrollTop,
      inside: box === doc ? null : name(box), gl: [...canvases].some(([c, x]) => x.gl && c.isConnected),
    };
  };
  look.go = (y) => { box.scrollTo({ top: y, behavior: 'instant' }); };

  const inView = (r) => r.bottom > 0 && r.top < look.h && r.right > 0 && r.left < look.w && r.width > 0 && r.height > 0;
  const restless = new Set(); // things that never come to rest: they must not hold up the waiting

  function runsForEver(a) {
    const t = a.effect?.getComputedTiming();
    return a.playState === 'running' && a.timeline === document.timeline && t && t.endTime === Infinity;
  }

  // One line for each thing on the screen. Two equal glances mean that nothing has moved in between.
  function glance() {
    const out = new Map();
    const walk = (parent) => {
      for (const el of parent.children) {
        if (restless.has(el) || NOT_DRAWN.test(el.tagName) || out.size > 1500) continue;
        const r = el.getBoundingClientRect();
        if (inView(r)) {
          const s = styleOf(el);
          out.set(el, `${r.left | 0} ${r.top | 0} ${r.width | 0} ${r.height | 0} ${(+s.opacity).toFixed(2)} ${s.transform} ${el.currentSrc || ''}`);
          if (el.tagName === 'CANVAS' && !canvases.get(el)?.gl) copy(el);
        }
        if (el.shadowRoot) walk(el.shadowRoot);
        walk(el);
      }
    };
    walk(document.body);
    return out;
  }

  // Resolves with true when the screen has been at rest for a moment, with false when the limit came first. What was
  // still moving then counts as restless from there on. A slow WebGL page gets `patience` until its first picture.
  look.settle = ({ least = 250, limit = 1500, patience = 20000 } = {}) => new Promise((done) => {
    const start = performance.now(), before = new Map([...canvases].map(([c, x]) => [c, x.draws]));
    let last = null, moved = start, moving = [], first = 0, helped = false;
    const tick = () => {
      const now = performance.now();
      if (!helped && now - start > 60) { // a page may offer a way to its goal, for slow drawing: one call, one picture
        helped = true;
        try { window.__settle?.(); } catch { /* then it has to take its time */ }
      }
      const view = glance();
      if (last) {
        const different = [...view].filter(([el, v]) => last.has(el) && last.get(el) !== v).map(([el]) => el);
        if (different.length || last.size !== view.size) { moved = now; moving = different; }
      }
      last = view;
      const drawn = [...canvases].filter(([c]) => c.isConnected && inView(c.getBoundingClientRect()));
      const blank = drawn.some(([, x]) => x.gl && !x.draws);
      if (!blank && !first) first = now;
      const fresh = drawn.every(([c, x]) => {
        if (x.gl && x.draws - (before.get(c) || 0) < 2 && now - start < 900) return false; // give the scene time to answer
        return restless.has(c) || now - x.changed > 300;
      });
      const busy = document.getAnimations().some((a) => a.playState === 'running' && a.timeline === document.timeline &&
        a.effect?.target && !runsForEver(a) && inView(a.effect.target.getBoundingClientRect()));
      const loading = [...document.images].some((i) => !i.complete && (i.currentSrc || i.src) && inView(i.getBoundingClientRect()));
      const time = now - start;
      if (time >= least && now - moved >= 150 && fresh && !busy && !loading) return done(true);
      if (blank ? time > patience : now - (first || start) > limit) {
        if (!loading) {
          for (const el of moving) restless.add(el);
          for (const [c, x] of drawn) if (now - x.changed <= 300) restless.add(c);
        }
        return done(false);
      }
      setTimeout(tick, 70);
    };
    for (const a of document.getAnimations()) if (runsForEver(a) && a.effect.target) restless.add(a.effect.target);
    tick();
  });

  // ---------------------------------------------------------------- 3 what moves

  const everSeen = new WeakSet(); // text that was visible at one of the stops at least
  const passedUnseen = new Map(); // text that was on the screen, but could not be seen

  // A transform as numbers: how far, how large, how much turned.
  function pose(css) {
    const n = css === 'none' ? null : css.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
    if (!n) return { x: 0, y: 0, size: 1, turn: 0, tilt: 0 };
    if (n.length > 6) n.shift(); // the 3 of matrix3d
    const deep = n.length === 16, [a, b, x, y] = deep ? [n[0], n[1], n[12], n[13]] : [n[0], n[1], n[4], n[5]];
    return { x, y, size: Math.hypot(a, b, deep ? n[2] : 0) || 0, turn: (Math.atan2(b, a) * 180) / Math.PI, tilt: deep ? n[2] * 90 + n[6] * 90 : 0 };
  }

  const SHAPES = ['d', 'points', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height'];
  // Everything about one element (or its ::before, ::after) that a visitor could see changing.
  function read(el, pseudo) {
    const s = styleOf(el, pseudo), svg = el.ownerSVGElement, r = el.getBoundingClientRect(), words = pseudo ? s.content : ownText(el);
    return {
      gone: s.display === 'none' || s.visibility !== 'visible' || (!pseudo && !el.getClientRects().length),
      top: r.top, left: r.left, x: r.left + box.scrollLeft, y: r.top + box.scrollTop, w: r.width, h: r.height,
      pinned: s.position === 'fixed' || s.position === 'sticky', fixed: s.position === 'fixed', css: el.getAttribute('style'),
      opacity: +s.opacity, transform: s.transform, shift: s.translate + s.offsetDistance + s.backgroundPosition + s.objectPosition,
      size: s.scale + s.backgroundSize + (pseudo ? s.width + s.height : ''), turn: s.rotate,
      colour: (words ? s.color : '') + s.backgroundColor + (svg ? s.fill + s.stroke : ''),
      shape: s.clipPath + s.borderRadius + s.strokeDashoffset + s.maskPosition + (svg ? SHAPES.map((a) => el.getAttribute(a)).join() : ''),
      filter: s.filter + s.backdropFilter, picture: (el.currentSrc || '') + s.backgroundImage, words,
      line: s.textDecoration + s.textUnderlineOffset + s.border + s.outline, shadow: s.boxShadow + s.textShadow,
      letters: s.fontWeight + s.fontStretch + s.fontVariationSettings + s.letterSpacing,
    };
  }
  const SAME = ['colour', 'shape', 'filter', 'picture', 'words', 'line', 'shadow', 'letters']; // compared as they are
  const withBefore = new WeakMap();

  // The state of the whole page at this moment.
  function sample() {
    const at = new Map(), more = new Map(), pixels = new Map();
    for (const el of elements()) {
      at.set(el, read(el));
      if (!withBefore.has(el)) withBefore.set(el, ['::before', '::after'].filter((p) => !/^(none|normal)$/.test(styleOf(el, p).content)));
      for (const p of withBefore.get(el)) more.set(el, [...(more.get(el) || []), read(el, p)]);
      if (/^(CANVAS|VIDEO)$/.test(el.tagName) && inView(el.getBoundingClientRect())) pixels.set(el, pixelsOf(el));
    }
    return { y: box.scrollTop, at, more, pixels };
  }

  // What is different in one element between two samples, as a set of kinds. What only rides along with a parent is left out.
  function kindsOf(el, A, B, animated) {
    const a = A.at.get(el), b = B.at.get(el), kinds = new Set();
    if (!a || !b || (a.gone && b.gone)) return kinds;
    if (a.gone !== b.gone) {
      const pa = A.at.get(parentOf(el)), pb = B.at.get(parentOf(el));
      if (!pa || !pb || pa.gone === pb.gone) kinds.add('appears');
      return kinds;
    }
    const compare = (p, q) => {
      if (Math.abs(p.opacity - q.opacity) > 0.04) kinds.add('opacity');
      if (p.transform !== q.transform) {
        const m = pose(p.transform), n = pose(q.transform);
        if (Math.hypot(m.x - n.x, m.y - n.y) > 1.5) kinds.add('place');
        if (Math.abs(m.size - n.size) > 0.008) kinds.add('size');
        if (Math.abs(m.turn - n.turn) > 0.4 || Math.abs(m.tilt - n.tilt) > 0.5) kinds.add('turn');
      }
      if (p.shift !== q.shift) kinds.add('place');
      if (p.size !== q.size) kinds.add('size');
      if (p.turn !== q.turn) kinds.add('turn');
      for (const k of SAME) if (p[k] !== q[k]) kinds.add(k);
    };
    compare(a, b);
    (B.more.get(el) || []).forEach((q, i) => { const p = A.more.get(el)?.[i]; if (p) compare(p, q); });
    // Place and size set by a script or an animation. Without either, the layout has moved it: that is a jump, not a movement.
    if (a.css !== b.css || animated.has(el)) {
      if (away(el, A, B) > 2 && !b.pinned) kinds.add('place');
      if ((Math.abs(a.w - b.w) > 2 || Math.abs(a.h - b.h) > 2) && !kinds.has('turn')) kinds.add('size');
    }
    if (A.pixels.has(el) && B.pixels.has(el)) {
      const p = A.pixels.get(el), q = B.pixels.get(el);
      if (p && q && unlike(p, q)) kinds.add('pixels');
    }
    return kinds;
  }
  // How far an element went on the page, without the way its parent went.
  function away(el, A, B) {
    const a = A.at.get(el), b = B.at.get(el), up = parentOf(el), pa = A.at.get(up), pb = B.at.get(up);
    if (!a || !b) return 0;
    return Math.hypot(b.x - a.x - (pa && pb ? pb.x - pa.x : 0), b.y - a.y - (pa && pb ? pb.y - pa.y : 0));
  }
  function share(a) { // of the screen that an element covers
    const w = Math.min(a.left + a.w, look.w) - Math.max(a.left, 0), h = Math.min(a.top + a.h, look.h) - Math.max(a.top, 0);
    return w > 0 && h > 0 ? (w * h) / (look.w * look.h) : 0;
  }
  const targets = () => new Set(document.getAnimations().map((a) => a.effect?.target).filter(Boolean));

  const stops = []; // [sample at rest, sample a moment later]
  // At one scroll position, at rest: remember the state, and return what can only be judged here.
  look.stop = () => {
    strengths = new WeakMap(); scales = new WeakMap();
    stops.push([sample()]);
    for (const el of elements()) {
      if (!ownText(el)) continue;
      const r = el.getBoundingClientRect(), middle = r.top + r.height / 2;
      if (!r.width || middle < 0 || middle > look.h || r.right < 0 || r.left > look.w) continue;
      if (shown(el)) { if (strength(el) > 0.5) everSeen.add(el); } else if (spoken(el)) passedUnseen.set(el, (passedUnseen.get(el) || 0) + 1);
    }
    return { y: box.scrollTop, overlaps: overlaps(), onPictures: onPictures() };
  };
  look.later = () => { stops.at(-1).push(sample()); }; // call it a moment after stop(): what differs moves by itself

  // Puts all stops together: what the scroll moves, what moves by itself, and entrances that are the same everywhere.
  look.moves = () => {
    const animated = targets(), alone = new Map(), driven = new Map();
    const note = (map, el, kinds) => { if (kinds.size) map.set(el, new Set([...(map.get(el) || []), ...kinds])); };
    for (const [A, B] of stops) if (B) for (const el of B.at.keys()) note(alone, el, kindsOf(el, A, B, animated));
    for (let i = 1; i < stops.length; i++) {
      const A = stops[i - 1].at(-1), B = stops[i][0];
      for (const [el, b] of B.at) {
        const kinds = kindsOf(el, A, B, animated), a = A.at.get(el);
        for (const k of alone.get(el) || []) kinds.delete(k); // it does that without the scroll too
        if (a && b.pinned && Math.abs(b.y - a.y) > 30) kinds.add('pinned');
        else if (a && B.y - A.y > 30 && Math.abs(b.top - a.top) < 2 && a.css !== b.css && inView(b)) kinds.add('pinned'); // by script
        note(driven, el, kinds);
      }
    }
    for (const a of document.getAnimations()) {
      const el = a.effect?.target;
      if (el && runsForEver(a) && shown(el)) note(alone, el, new Set(['animation']));
    }
    const entrances = findEntrances(driven);
    const describe = (map) => {
      const list = [];
      for (const [el, kinds] of map) {
        const seen = stops.map(([s]) => s.at.get(el)).filter((r) => r && !r.gone);
        if (!seen.length || !kinds.size) continue;
        const ys = seen.map((r) => r.y), part = Math.max(...seen.map(share));
        const bar = kinds.has('pinned') && (seen.at(-1).h < look.h * 0.25 || part < 0.08);
        if (kinds.has('pinned') && kinds.has('place')) kinds.delete('place');
        if (bar) kinds.delete('pinned');
        const up = map.get(parentOf(el)); // letters and layers of one thing: name the thing once
        if (!kinds.size || (up && [...kinds].every((k) => up.has(k)) && !kinds.has('pixels'))) continue;
        list.push({ name: name(el), kinds: [...kinds], share: +part.toFixed(2), bar,
          screens: kinds.has('pinned') ? +((Math.max(...ys) - Math.min(...ys)) / look.h).toFixed(1) : 0,
          travels: ['place', 'size', 'turn'].some((k) => kinds.has(k)), besideText: beside(el) });
      }
      const groups = new Map(); // .tag, .tag and .tag are one line
      for (const x of list) {
        const key = x.name + x.kinds.sort().join();
        if (groups.has(key)) { const g = groups.get(key); g.count++; g.share = Math.max(g.share, x.share); } else groups.set(key, { ...x, count: 1 });
      }
      return [...groups.values()].sort((p, q) => q.share * q.count - p.share * p.count);
    };
    for (const e of entrances) for (const el of e.pieces) driven.delete(el);
    return {
      scroll: describe(driven), itself: describe(alone),
      entrances: entrances.map((e) => ({ effect: e.effect, sections: e.sections, pieces: e.pieces.length, names: [...new Set(e.pieces.map(name))].slice(0, 5) })),
      timelines: document.getAnimations().filter((a) => a.timeline && a.timeline !== document.timeline).length,
      unseen: neverSeen(),
    };
  };
  // Is there something to read on the same screen?
  function beside(el) {
    const r = el.getBoundingClientRect(), from = r.top - look.h / 2, to = r.bottom + look.h / 2;
    let n = 0;
    for (const x of texts()) if (!el.contains(x.el) && x.r.bottom > from && x.r.top < to) n += x.t.length;
    return n > 40;
  }

  // An entrance: hidden or shifted while it is still below the screen, at rest once it has come in.
  function findEntrances(driven) {
    const effects = new Map();
    for (const el of driven.keys()) {
      const path = stops.map(([s]) => ({ y: s.y, r: s.at.get(el) })).filter((p) => p.r && !p.r.gone);
      const start = path.findLast((p) => p.r.top > look.h * 0.85), end = path.find((p) => p.r.top < look.h * 0.75 && p.r.top + p.r.h > 0);
      if (!start || !end) continue;
      const a = start.r, b = end.r, p = pose(a.transform), q = pose(b.transform);
      const dy = p.y - q.y + shiftOf(a, b, 1), dx = p.x - q.x + shiftOf(a, b, 0), fade = a.opacity < 0.4 && b.opacity > 0.85;
      if (!fade && Math.hypot(dx, dy) < 12 && a.shape === b.shape) continue;
      if (!fade && a.shape === b.shape && Math.abs(q.y) + Math.abs(q.x) > 2) continue; // still on its way: tied to the scroll
      let way = '';
      if (Math.abs(dy) >= 4 && Math.abs(dy) >= Math.abs(dx)) way = dy > 0 ? 'up' : 'down';
      else if (Math.abs(dx) >= 4) way = dx > 0 ? 'in from the right' : 'in from the left';
      else if (Math.abs(p.size - q.size) > 0.02) way = p.size < q.size ? 'and grow' : 'and shrink';
      const effect = fade ? `fade${way.startsWith('and') || way.startsWith('in') ? ' ' : way ? '-' : ''}${way}` : a.shape !== b.shape ? 'wipe' : `slide ${way}`;
      if (!effects.has(effect)) effects.set(effect, []);
      effects.get(effect).push(el);
    }
    return [...effects].map(([effect, pieces]) => ({ effect, pieces, sections: new Set(pieces.map(sectionOf)).size })).sort((p, q) => q.sections - p.sections);
  }
  const shiftOf = (a, b, i) => { // the same for the separate `translate` property
    const at = (r) => parseFloat((r.shift.match(/^(none|[^%]*?px(?: [^%]*?px)?)/)?.[1] || '0').split(' ')[i]) || 0;
    return at(a) - at(b);
  };
  function sectionOf(el) {
    const own = el.closest('section,article,header,footer,aside');
    if (own) return own;
    let up = el;
    while (parentOf(up) && !/^(BODY|MAIN)$/.test(parentOf(up).tagName)) up = parentOf(up);
    return up;
  }

  // Text that lies in the flow of the page, was scrolled to, and never became visible: an entrance that did not start.
  function neverSeen() {
    const out = [];
    for (const [el] of passedUnseen) {
      if (everSeen.has(el) || !el.isConnected || allText(el).length < 12) continue;
      let loose = false; // menus, tips and slides that wait for a hand are taken out of the flow
      for (let e = el; e && e !== document.body; e = parentOf(e)) {
        const s = styleOf(e);
        if (/absolute|fixed/.test(s.position) || s.pointerEvents === 'none' || s.visibility !== 'visible') loose = true;
      }
      if (!loose) out.push(el);
    }
    return out.filter((el) => !out.includes(parentOf(el))).map((el) => ({ quote: quote(allText(el)), y: el.getBoundingClientRect().top + box.scrollTop }));
  }

  // ---------------------------------------------------------------- 4 what is wrong

  // Two texts drawn over each other with nothing solid between them.
  function overlaps() {
    const list = [], range = document.createRange();
    for (const el of elements()) {
      if (!ownText(el) || el.ownerSVGElement || !spoken(el) || !shown(el)) continue;
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.data.trim()) continue;
        range.selectNodeContents(node);
        for (const q of range.getClientRects()) {
          const c = q.height * 0.22; // a line box is taller than its letters: take the middle part
          const r = { left: q.left, right: q.right, top: q.top + c, bottom: q.bottom - c };
          if (q.width > 8 && r.bottom > 0 && r.top < look.h) list.push({ el, r, t: squeeze(node.data).slice(0, 30) });
        }
      }
    }
    const solid = (e) => { const s = styleOf(e); return s.backgroundImage !== 'none' || rgba(s.backgroundColor)[3] > 0.9; };
    const hits = new Set();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x0 = Math.max(a.r.left, b.r.left), x1 = Math.min(a.r.right, b.r.right);
      const y0 = Math.max(a.r.top, b.r.top), y1 = Math.min(a.r.bottom, b.r.bottom);
      if (x1 - x0 < 6 || y1 - y0 < Math.min(a.r.bottom - a.r.top, b.r.bottom - b.r.top) * 0.35) continue;
      const stack = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2), p = stack.indexOf(a.el), q = stack.indexOf(b.el);
      if (p < 0 || q < 0 || stack.slice(Math.min(p, q), Math.max(p, q)).some(solid)) continue;
      hits.add(`"${a.t}" and "${b.t}"`);
    }
    return [...hits];
  }

  // The plain colour behind an element, or null when it lies on a picture, a gradient or something it does not belong to.
  function plainBehind(el) {
    for (let e = el; e; e = parentOf(e)) {
      const s = styleOf(e), c = rgba(s.backgroundColor);
      if (s.backgroundImage !== 'none' || /^(IMG|CANVAS|VIDEO|svg)$/.test(e.tagName) || s.mixBlendMode !== 'normal') return null;
      if (c[3] > 0.98) return c;
      if (c[3] > 0.02 || s.position === 'absolute' || s.position === 'fixed') return null;
    }
    return ground();
  }
  function ground() {
    for (const e of [document.body, document.documentElement]) { const c = rgba(styleOf(e).backgroundColor); if (c[3] > 0.5) return c.slice(0, 3); }
    return [255, 255, 255];
  }

  // Text whose background can only be judged from a photograph. look.mjs measures it there.
  const judged = new Map();
  function onPictures() {
    const out = [], range = document.createRange();
    for (const { t, el, node, s, size } of texts()) {
      if (t.length < 3 || (judged.get(el) || 0) > 1 || strength(el) < 0.9 || !spoken(el) || el.closest('option,select')) continue;
      if (plainBehind(el)) continue;
      let blended = false;
      for (let e = el; e; e = parentOf(e)) if (styleOf(e).mixBlendMode !== 'normal') blended = true;
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()].filter((r) => r.width > 6 && r.top > 4 && r.bottom < look.h - 4 && r.left > 4 && r.right < look.w - 4).slice(0, 4);
      if (blended || !lines.length) continue;
      const m = lines[0], top = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2);
      if (top && top !== el && !el.contains(top) && !top.contains(el) && rgba(styleOf(top).backgroundColor)[3] > 0.5) continue; // covered now
      judged.set(el, (judged.get(el) || 0) + 1);
      const c = rgba(el.ownerSVGElement ? s.fill : s.color);
      out.push({ t: quote(t), colour: [c[0], c[1], c[2], c[3] * strength(el)], big: size >= 24 || (size >= 18.6 && +s.fontWeight >= 700),
        lines: lines.map((r) => [r.left, r.top, r.width, r.height].map(Math.round)) });
      if (out.length >= 40) break;
    }
    return out;
  }

  const ACTS = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=slider]';

  // Where the main things sit on the first screen. ledger.mjs compares this with earlier builds.
  look.first = () => {
    const list = texts().filter((x) => spoken(x.el)), W = look.w, H = look.h;
    const zone = (e) => {
      if (!e) return null;
      const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2 / W, y = (r.top + r.bottom) / 2 / H;
      if (y > 1 || y < 0) return 'below the first screen';
      const side = r.width > W * 0.8 ? 'full width' : x < 0.38 ? 'left' : x < 0.62 ? 'centre' : 'right';
      return `${y < 0.33 ? 'top' : y < 0.67 ? 'middle' : 'bottom'} ${side}`;
    };
    const visible = (q) => [...document.querySelectorAll(q)].filter((e) => shown(e) && spoken(e));
    const area = (e) => { const r = e.getBoundingClientRect(); return r.top < H && r.bottom > 0 ? r.width * r.height : 0; };
    const filled = (e) => {
      const s = styleOf(e);
      return rgba(s.backgroundColor)[3] > 0.5 || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) >= 1;
    };
    const heads = visible('h1,h2,h3'), head = heads.find((h) => h.tagName === 'H1') || heads[0];
    const act = visible('a,button').filter((e) => !e.closest('nav') && filled(e) && area(e) > 0).sort((a, b) => area(b) - area(a))[0];
    const bar = (e) => /^(HEADER|FOOTER)$/.test(e.tagName) || /fixed|sticky/.test(styleOf(e).position);
    const leads = 'a[href^="#"],a[href]:not([href^="tel:"]):not([href^="mailto:"])';
    const menu = visible('nav,[role=navigation]')[0] || elements().find((e) => shown(e) && bar(e) && area(e) > 0 && [...e.querySelectorAll(leads)].filter(shown).length > 1);
    return {
      positions: { headline: zone(head), menu: zone(menu), action: zone(act), align: head ? styleOf(head).textAlign : null },
      words: list.filter((x) => x.r.top < H && x.r.bottom > 0).reduce((n, x) => n + x.t.split(' ').length, 0),
    };
  };

  const GENERIC = /^(system-ui|ui-[a-z-]+|-apple-system|blinkmacsystemfont|sans-serif|serif|monospace|cursive|fantasy|math|emoji|inherit)$/i;
  const familyOf = (s) => s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
  function onThisComputer(family) { // a font that is missing takes the width of whatever stands behind it
    return ['monospace', 'serif'].some((base) => {
      const width = (f) => { dot.font = `72px ${f}`; return dot.measureText('mmmwwwlli1W@').width; };
      return width(`"${family}", ${base}`) !== width(base);
    });
  }

  // The element whose ::before or ::after makes the page too wide. It has no box that could be measured, so take each away in turn.
  function drawnBeside(list, W, wide) {
    const rule = document.createElement('style');
    rule.textContent = '[data-look-off]::before,[data-look-off]::after{display:none!important}';
    document.head.append(rule);
    const found = list.filter((e) => ['::before', '::after'].some((p) => !/^(none|normal)$/.test(styleOf(e, p).content))).find((e) => {
      e.setAttribute('data-look-off', '');
      const better = document.documentElement.scrollWidth - W < wide;
      e.removeAttribute('data-look-off');
      return better;
    });
    rule.remove();
    return found;
  }

  // Makes all words invisible. What is left shows whether the idea is in the picture or only in the text.
  look.mute = () => {
    const rule = document.createElement('style');
    rule.textContent = `*,*::before,*::after,::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;
      -webkit-text-stroke-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;transition:none!important}
      svg text,svg tspan,svg textPath{fill:transparent!important;stroke:transparent!important}`;
    document.head.append(rule);
  };

  // Everything that can be judged from the page itself. Call it after the scroll, so that late text counts too.
  look.check = ({ phone, mode }) => {
    const found = [], W = look.w, H = look.h;
    const add = (level, id, what, items = []) => found.push({ id, level, what, examples: [...new Set(items)].slice(0, 5) });
    const list = texts().filter((x) => spoken(x.el)), chars = list.reduce((n, x) => n + x.t.length, 0) || 1;
    const all = elements().filter((e) => shown(e) && spoken(e));
    const heads = all.filter((e) => /^H[123]$/.test(e.tagName)), acts = all.filter((e) => e.matches(ACTS));
    const sized = (x) => `${quote(x.t)} ${x.size}px`, quoted = (x) => quote(x.t);
    const wordsIn = (el) => allText(el).split(' ').length;

    // Broken
    const wide = document.documentElement.scrollWidth - W;
    if (wide > 1) {
      const clipped = (e) => { for (e = parentOf(e); e && e !== document.body; e = parentOf(e)) if (styleOf(e).overflowX !== 'visible') return true; return false; };
      const out = all.filter((e) => !e.ownerSVGElement && e.getBoundingClientRect().right + scrollX > W + 1 && !clipped(e));
      const drawn = out.length ? null : drawnBeside(all, W, wide);
      add('fix', 'sideways', `The page scrolls sideways by ${wide}px`, drawn ? [`${name(drawn)}::before or ::after`] : out.filter((e) => !out.includes(parentOf(e))).map(name));
    }
    const pictures = [...document.images];
    const broken = pictures.filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth);
    if (broken.length) add('fix', 'broken-picture', `${many(broken.length, 'picture')} did not load`, broken.map((i) => i.getAttribute('src')));
    const cutOff = list.filter(({ el, s }) => s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2);
    if (cutOff.length) add('look', 'cut', `${many(cutOff.length, 'piece')} of text cut off by the box around it`, cutOff.map(quoted));

    // Reading
    const tiny = list.filter((x) => x.size < 12), small = list.filter((x) => x.size < 14);
    if (tiny.length) add('fix', 'tiny', `${many(tiny.length, 'piece')} of text smaller than 12px`, tiny.map(sized));
    const part = small.filter((x) => !x.el.closest('table')).reduce((n, x) => n + x.t.length, 0) / chars;
    if (part > 0.12) add('fix', 'small', `${Math.round(part * 100)}% of all text is smaller than 14px`, small.map(sized));
    const faint = list.filter((x) => {
      const front = rgba(x.s.color), back = x.el.ownerSVGElement ? null : plainBehind(x.el);
      if (!back || strength(x.el) < 0.98) return false;
      const mixed = front.slice(0, 3).map((v, i) => v * front[3] + back[i] * (1 - front[3]));
      x.ratio = contrast(mixed, back);
      return x.ratio < (x.size >= 24 || (x.size >= 18.6 && +x.s.fontWeight >= 700) ? 3 : 4.5) && !x.el.closest(':disabled,[aria-disabled=true]');
    });
    if (faint.length) add('fix', 'contrast', `${many(faint.length, 'piece')} of text with too little contrast`, faint.map((x) => `${quote(x.t)} ${x.ratio.toFixed(1)}:1`));
    const long = list.filter((x) => x.t.length > 200 && x.r.width / x.size > 44);
    if (long.length) add('look', 'long-lines', `${many(long.length, 'paragraph')} with very long lines`, long.map(quoted));

    const empty = [...canvases].filter(([c, x]) => c.isConnected && shown(c) && x.pixels?.every((v, i) => v === x.pixels[i % 4]));
    if (empty.length) add('look', 'empty-canvas', `${many(empty.length, 'canvas', 'canvases')} with nothing drawn on it`, empty.map(([c]) => name(c)));

    // Use
    const noAlt = pictures.filter((i) => !i.hasAttribute('alt') && spoken(i));
    if (noAlt.length) add('fix', 'alt', `${many(noAlt.length, 'picture')} without alt text`, noAlt.map((i) => i.src.split('/').pop().slice(0, 40)));
    if (phone) {
      const inSentence = (e) => e.tagName === 'A' && styleOf(e).display === 'inline';
      const area = (e) => (e.matches('[type=checkbox],[type=radio]') && e.labels?.[0] ? e.labels[0] : e).getBoundingClientRect();
      const boxes = acts.filter((e) => e.type !== 'range').map((e) => ({ e, r: area(e) }));
      const thin = boxes.filter(({ e, r }) => Math.min(r.width, r.height) < 24 && !inSentence(e));
      const crowded = thin.filter(({ e, r }) => boxes.some((b) => b.e !== e && !b.e.contains(e) && !e.contains(b.e) &&
        Math.abs(b.r.left + b.r.width / 2 - r.left - r.width / 2) < 12 + b.r.width / 2 && Math.abs(b.r.top + b.r.height / 2 - r.top - r.height / 2) < 12 + b.r.height / 2));
      const alone = thin.filter((b) => !crowded.includes(b) && Math.min(b.r.width, b.r.height) < 20);
      if (crowded.length) add('fix', 'targets', `${many(crowded.length, 'thing')} to tap smaller than 24px, with others close by`, crowded.map(({ e }) => quote(labelOf(e))));
      if (alone.length) add('look', 'targets', `${many(alone.length, 'thing')} to tap lower or narrower than 20px`, alone.map(({ e }) => quote(labelOf(e))));
    }
    const lost = [...document.querySelectorAll('a[href^="#"]')].filter((a) => {
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      return id && !/^([!/]|top$|:~:)/i.test(id) && !document.getElementById(id) && !document.getElementsByName(id).length;
    });
    if (lost.length) add('fix', 'lost-links', `${many(lost.length, 'link')} to a place that is not on the page`, lost.map((a) => `${quote(labelOf(a))} ${a.getAttribute('href')}`));

    // Type
    const family = {}, faces = [...document.fonts].map((f) => [f.family.replace(/["']/g, ''), f.status]);
    for (const x of list) family[familyOf(x.s)] = (family[familyOf(x.s)] || 0) + x.t.length;
    const names = Object.keys(family).sort((a, b) => family[b] - family[a]);
    const waiting = names.filter((f) => faces.some(([n]) => n === f) && !faces.some(([n, s]) => n === f && s === 'loaded'));
    if (waiting.length) add('fix', 'font-missing', `Font declared but not loaded: ${waiting.join(', ')}`);
    const absent = names.filter((f) => !GENERIC.test(f) && !faces.some(([n]) => n === f));
    if (absent.length) add('look', 'font-local', `The page asks for ${absent.join(', ')} but does not bring it: visitors without it see another font`);
    if (mode !== 'operate' && names.length && names.every((f) => GENERIC.test(f))) add('look', 'font-default', `No font was chosen: all text is in ${names[0]}`);
    const sizes = [...new Set(list.map((x) => Math.round(x.size)))].sort((a, b) => a - b);
    const steps = sizes.reduce((g, n) => { const last = g.at(-1); if (last && n / last.at(-1) < 1.09) last.push(n); else g.push([n]); return g; }, []);
    const close = steps.filter((g) => g.length > 2);
    if (close.length > 1 || close.some((g) => g.length > 3)) add('look', 'sizes', `Text sizes so close together that they look like mistakes: ${close.map((g) => g.join('/')).join(', ')}px`);

    // Signs of a page that nobody has gone over
    const scraps = small.filter((x) => wordsIn(x.el) <= 6 && !x.el.closest('button,a,label,table,nav,input,select,figure,[role=img]'));
    if (scraps.length > 3) add('fix', 'scraps', `${many(scraps.length, 'small loose scrap')} of text`, scraps.map(quoted));
    const caps = list.filter((x) => x.size < 20 && parseFloat(x.s.letterSpacing) > 0.3 && x.t.length > 3 && /[A-Za-z]/.test(x.t) && !x.el.closest('a,button,nav,th') &&
      (x.s.textTransform === 'uppercase' || (x.t === x.t.toUpperCase() && x.t.length > 5 && /[A-Z]{4}/.test(x.t))));
    if (caps.length) add(caps.length > 1 ? 'fix' : 'look', 'caps', `${many(caps.length, 'small label')} in letter-spaced capitals`, caps.map(quoted));
    const labelled = heads.filter((h) => {
      const p = h.previousElementSibling;
      return p && shown(p) && !/^(H\d|IMG|FIGURE|HEADER|NAV|UL|OL|TABLE)$/.test(p.tagName) && allText(p) && wordsIn(p) <= 6 &&
        parseFloat(styleOf(p).fontSize) < parseFloat(styleOf(h).fontSize) * 0.6;
    });
    if (labelled.length) add(labelled.length > 1 ? 'fix' : 'look', 'kicker', `${many(labelled.length, 'heading')} with a little label above`, labelled.map((h) => `${quote(allText(h.previousElementSibling))} over ${quote(allText(h))}`));
    const dotted = list.filter((x) => / [·•|] /.test(x.t));
    if (dotted.length > 1) add('fix', 'dots', `${dotted.length} lines joined with dots or bars`, dotted.map(quoted));
    const arrows = list.filter((x) => /[→↗➔⟶»]\s*$/.test(x.t) && x.el.closest('a,button'));
    if (arrows.length) add('look', 'arrows', `${many(arrows.length, 'link')} ending in an arrow`, arrows.map(quoted));
    const numbers = list.filter((x) => /^(0\d|\d\d?\s*\/\s*\d\d?)\.?$/.test(x.t) && !x.el.closest('time,td'));
    if (numbers.length > 1) add('look', 'numbers', `${numbers.length} decorative numbers such as 01, 02. Keep them only if the order matters`, numbers.map(quoted));
    const rounded = (e, radius) => { const s = styleOf(e); return parseFloat(s.borderTopLeftRadius) >= radius && (s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0 || (radius < 8 && rgba(s.backgroundColor)[3] > 0.02)); };
    const rows = new Map();
    for (const e of all) {
      const r = e.getBoundingClientRect();
      if (!e.matches('div,li,article,section,a') || r.width < 140 || r.height < 90 || !rounded(e, 6)) continue;
      const row = rows.get(parentOf(e)) || rows.set(parentOf(e), {}).get(parentOf(e));
      (row[Math.round(r.width / 8)] ??= []).push(e);
    }
    const trios = [...rows.values()].flatMap((r) => Object.values(r)).filter((g) => g.length > 2);
    if (trios.length) add('look', 'boxes', `${many(trios.length, 'row')} of identical rounded boxes`, trios.map((g) => `${g.length} x ${quote(allText(g[0]))}`));
    const nested = all.filter((e) => e.matches('div,li,article,section') && parentOf(e)?.matches?.('div,li,article,section') && rounded(e, 8) && rounded(parentOf(e), 8));
    if (nested.length) add('look', 'box-in-box', `${many(nested.length, 'box', 'boxes')} inside a box`, nested.map((e) => quote(allText(e))));
    const lines = list.filter((x) => x.t.length > 25), middle = lines.filter((x) => x.s.textAlign === 'center');
    if (lines.length > 4 && middle.length > lines.length / 2) add('look', 'centred', `${Math.round((100 * middle.length) / lines.length)}% of the text is centred`);
    const shiny = all.filter((e) => { const s = styleOf(e); return /text/.test(s.webkitBackgroundClip || s.backgroundClip) && /gradient/.test(s.backgroundImage); });
    if (shiny.length) add('fix', 'gradient-text', `${many(shiny.length, 'piece')} of gradient text`, shiny.map((e) => quote(allText(e))));
    const violet = all.filter((e) => {
      const s = styleOf(e), r = e.getBoundingClientRect(), cs = [s.backgroundColor, ...(s.backgroundImage.match(/(rgba?|oklch|hsla?|color)\([^)]+\)|#[\da-f]{3,8}/gi) || [])].map(rgba);
      return r.width * r.height > 1500 && cs.some((c) => { const [h, sat, l] = hsl(c); return c[3] > 0.3 && h > 238 && h < 292 && sat > 0.45 && l > 0.3 && l < 0.8; });
    });
    if (violet.length) add('look', 'violet', `${many(violet.length, 'area')} in the indigo-violet range`, violet.map(name));
    const filler = list.filter((x) => /lorem ipsum|dolor sit amet|\bTODO[:( ]|^TODO$|\bFIXME\b|\bTBD\b|\{\{|\$\{|\[object Object\]|^(undefined|null|NaN)$|\bNaN\b|\b(your|insert) (name|text|title|company|headline|image|logo|tagline) here\b/i.test(x.t) ||
      /\bplaceholder\b/i.test(x.t) || /\b(john|jane) doe\b|\bacme\b|(?<!\d)555[- ]\d{4}\b|\bexample\.(com|org)\b/i.test(x.t));
    if (filler.length) add('fix', 'filler', `${many(filler.length, 'piece')} of placeholder text`, filler.map(quoted));

    // Pictures that are too large for their place, or drawn larger than they are
    const plain = pictures.filter((i) => i.naturalWidth && !i.srcset && !i.closest('picture')?.querySelector('source') && !/\.svg|^data:image\/svg/.test(i.currentSrc) && i.offsetWidth > 20 && styleOf(i).imageRendering !== 'pixelated');
    const weights = plain.map((i) => {
      const w = i.offsetWidth / i.naturalWidth, h = i.offsetHeight / i.naturalHeight, fit = styleOf(i).objectFit;
      const bytes = performance.getEntriesByName(i.currentSrc)[0]?.encodedBodySize || 0;
      return { file: i.currentSrc.split('/').pop().slice(0, 40), bytes, scale: /contain|scale-down/.test(fit) ? Math.min(w, h) : Math.max(w, h), width: i.naturalWidth, shown: i.offsetWidth };
    });

    return {
      findings: found, pictures: weights,
      facts: {
        ground: ground(), sizes, screens: look.page().screens,
        fonts: names.slice(0, 4).map((f) => `${f}${absent.includes(f) && !onThisComputer(f) ? ' (missing here)' : ''} ${Math.round((100 * family[f]) / chars)}%`),
        fontList: fontsByArea(list),
      },
    };
  };
  // The fonts, the one drawn over the largest area first.
  function fontsByArea(list) {
    const area = {};
    for (const x of list) area[familyOf(x.s)] = (area[familyOf(x.s)] || 0) + x.r.width * x.r.height;
    return Object.keys(area).sort((a, b) => area[b] - area[a]);
  }

  // What the head of the document says about the page, for search results, tabs and shared links.
  look.head = () => {
    const meta = (k) => squeeze(document.querySelector(`meta[name="${k}" i],meta[property="${k}" i]`)?.content);
    return {
      title: squeeze(document.title), lang: document.documentElement.lang.trim(), description: meta('description'), viewport: meta('viewport'),
      icon: !!document.querySelector('link[rel~="icon" i]'), theme: meta('theme-color'),
      ogTitle: meta('og:title'), ogDescription: meta('og:description'), ogImage: meta('og:image') || meta('twitter:image'), base: document.baseURI,
    };
  };

  // All words of the page for the check of the facts: what can be seen, and what waits in closed panels.
  look.words = () => {
    strengths = new WeakMap();
    let open = '', closed = '', lastBlock = null;
    const blockOf = (el) => { while (el && /^(inline|inline-block|inline-flex|contents|none)$/.test(styleOf(el).display) && parentOf(el)) el = parentOf(el); return el; };
    for (const el of [document.body, ...elements()]) {
      const visible = shown(el) || everSeen.has(el);
      const say = (t, gap) => { if (visible) open += gap + t; else closed += gap + t; };
      for (const a of ['aria-label', 'alt', 'title', 'placeholder']) if (el.getAttribute(a)) say(el.getAttribute(a), ' | ');
      if (el.matches('input,textarea') && el.value) say(el.value, ' | ');
      if (el.tagName === 'A' && /^tel:/.test(el.getAttribute('href') || '')) say(el.getAttribute('href').slice(4), ' | ');
      for (const p of ['::before', '::after']) { const c = styleOf(el, p).content; if (/^"/.test(c)) say(c.slice(1, -1), ' '); }
    }
    // Text nodes in reading order. Words that are split into inline spans stay together, blocks are kept apart.
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement;
      if (!el || el.closest('script,style,noscript,template')) continue;
      const block = blockOf(el), gap = block === lastBlock ? '' : ' | ';
      lastBlock = block;
      if (shown(el) || everSeen.has(el)) open += gap + walk.currentNode.data; else closed += gap + walk.currentNode.data;
    }
    return { open, closed };
  };
  // How many characters can be seen right now, anywhere on the page. Works with JavaScript switched off.
  // A <noscript> is only drawn in that case, and then it counts: it can hold the whole content as plain text.
  look.legible = (scriptOff) => texts().reduce((n, x) => n + x.t.length, 0) +
    (scriptOff ? [...document.querySelectorAll('noscript')].reduce((n, el) => n + (el.getClientRects().length ? allText(el).length : 0), 0) : 0);

  // What the browser itself has measured. `from` is a time: only what happened after it counts.
  const entries = {};
  for (const type of ['layout-shift', 'largest-contentful-paint', 'longtask']) {
    entries[type] = [];
    try { new PerformanceObserver((l) => entries[type].push(...l.getEntries())).observe({ type, buffered: true }); } catch { /* not in this browser */ }
  }
  look.calm = (from = 0) => {
    const shifts = entries['layout-shift'].filter((e) => !e.hadRecentInput && e.startTime >= from);
    let jump = 0, run = 0, begin = 0, last = -1e9; // the worst group of shifts, as browsers report it
    for (const e of shifts) {
      if (e.startTime - last > 1000 || e.startTime - begin > 5000) { run = 0; begin = e.startTime; }
      run += e.value; last = e.startTime; jump = Math.max(jump, run);
    }
    const moved = shifts.sort((a, b) => b.value - a.value).slice(0, 3).flatMap((e) => (e.sources || []).slice(0, 2).map((s) => s.node && name(s.node.nodeType === 1 ? s.node : s.node.parentElement))).filter(Boolean);
    const paint = entries['largest-contentful-paint'].at(-1), tasks = entries.longtask.map((e) => e.duration);
    return {
      now: performance.now(), jump: +jump.toFixed(3), moved: [...new Set(moved)].slice(0, 3),
      largest: paint && { name: name(paint.element), ms: Math.round(paint.startTime), lazy: paint.element?.loading === 'lazy' },
      blocked: Math.round(tasks.reduce((n, d) => n + Math.max(0, d - 50), 0)), longest: Math.round(Math.max(0, ...tasks)),
    };
  };

  // ---------------------------------------------------------------- 5 pointer, keys and buttons

  let mark = null, followers = new Set();
  look.mark = () => { mark = sample(); };
  // What is different since mark(): the thing itself (and what belongs to it), or something elsewhere.
  look.since = (i) => {
    const now = sample(), animated = targets(), el = things[i], changed = [];
    for (const e of now.at.keys()) {
      if (restless.has(e) || followers.has(e)) continue;
      const kinds = kindsOf(e, mark, now, animated);
      if (kinds.size) changed.push([e, kinds]);
    }
    return {
      own: !!el && changed.some(([e]) => el.contains(e) || e.contains(el) || parentOf(e) === parentOf(el)),
      any: changed.length > 0, names: [...new Set(changed.map(([e]) => name(e)))].slice(0, 5),
    };
  };
  // Things that follow the pointer wherever it goes would make every button look alive. Call it after an empty move.
  look.followers = () => {
    const now = sample(), animated = targets(), names = [];
    for (const e of now.at.keys()) if (!restless.has(e) && kindsOf(e, mark, now, animated).size) { followers.add(e); names.push(name(e)); }
    return [...new Set(names)].slice(0, 3);
  };

  let things = [];
  const kindOf = (el) => `${el.tagName} ${el.className?.baseVal ?? el.className} in ${parentOf(el)?.tagName} ${parentOf(el)?.className?.baseVal ?? parentOf(el)?.className}`;
  // The things a visitor can press, one of each kind first. what: 'point' for the pointer, 'press' for buttons only.
  look.things = (what, most = what === 'point' ? 10 : 14) => {
    strengths = new WeakMap();
    const query = what === 'point' ? 'a[href],button,summary,[role=button],[role=tab],label' : 'button,[role=button],input[type=button],input[type=submit],summary,a[href="#"],a[href=""],a[href^="javascript:"]';
    const taken = (e) => e.matches(':disabled,[aria-disabled=true]') || (what === 'press' && e.matches('[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]),.active,.selected,.current,.is-active'));
    const fits = [...document.querySelectorAll(query)].filter((e) => shown(e) && !taken(e) && !(e.tagName === 'LABEL' && !e.querySelector('input:not([type=text])')));
    const groups = new Map();
    for (const e of fits) groups.set(kindOf(e), [...(groups.get(kindOf(e)) || []), e]);
    things = [];
    for (let round = 0; round < 3; round++) for (const g of groups.values()) if (g[round] && things.length < most) things.push(g[round]);
    if (what === 'point') { // and the largest picture near the top
      const size = (e) => { const r = e.getBoundingClientRect(); return r.top + box.scrollTop < look.h * 1.5 ? r.width * r.height : 0; };
      const picture = elements().filter((e) => /^(IMG|CANVAS|VIDEO|svg)$/i.test(e.tagName) && shown(e) && size(e) > look.w * look.h * 0.1).sort((a, b) => size(b) - size(a))[0];
      if (picture) things.push(picture);
      return things.map((e) => ({ name: name(e), label: quote(labelOf(e)), kind: kindOf(e), picture: e === picture }));
    }
    return things.map((e) => ({ name: name(e), label: quote(labelOf(e)), kind: kindOf(e), empty: e.tagName === 'A' }));
  };
  // Brings a thing onto the screen and returns a point on it that is not covered, or null.
  look.reach = (i) => {
    const el = things[i];
    if (!el?.isConnected) return null;
    if (!inView(el.getBoundingClientRect()) || el.getBoundingClientRect().bottom > look.h) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75], [0.1, 0.1]]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy, hit = document.elementFromPoint(x, y);
      if (hit && (el.contains(hit) || hit.contains(el) && !canvases.has(el))) return { x, y };
      if (hit && /^(IMG|CANVAS|VIDEO|svg)$/i.test(el.tagName)) return { x, y }; // a picture may have a layer over it that listens
    }
    return null;
  };

  // The page as text, one line for each place in the tree: whatever a press changes shows up here.
  function state() {
    const out = new Map();
    const walk = (el, path) => {
      if (NOT_DRAWN.test(el.tagName) && el.tagName !== 'OPTION') return;
      const attributes = [...el.attributes].map((a) => `${a.name}=${a.value}`).join(' ');
      out.set(path, [el.tagName, attributes, el.value, el.checked, el.open, ownText(el), el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }), el.paused].join('|'));
      let i = 0;
      for (const child of el.children) walk(child, `${path}.${i++}`);
    };
    walk(document.body, '0');
    for (const el of document.querySelectorAll('canvas')) if (!restless.has(el)) out.set(`canvas ${name(el)}`, el);
    out.set('title', document.title); out.set('address', location.href);
    return out;
  }
  const noise = new Set();
  let before = null, inks = new Map();
  look.remember = () => { before = state(); inks = new Map([...document.querySelectorAll('canvas')].map((c) => [c, pixelsOf(c)])); before.y = box.scrollTop; events.length = 0; };
  // The places in the tree that have changed since remember(). With `idle` they are noted as noise: a clock, a counter.
  look.changed = (idle) => {
    const now = state(), out = [];
    for (const key of new Set([...before.keys(), ...now.keys()])) if (key !== 'address' && before.get(key) !== now.get(key) && !noise.has(key)) out.push(key);
    for (const [c, p] of inks) { const q = pixelsOf(c); if (!restless.has(c) && p && q && unlike(p, q)) out.push(`canvas ${name(c)}`); }
    if (idle) for (const key of out) noise.add(key);
    const jumped = Math.abs(box.scrollTop - before.y) > 2;
    return { changes: out.length, events: [...events], jumped, toTop: jumped && box.scrollTop < 2, address: before.get('address') !== now.get('address') };
  };
  // Answers that leave no trace in the page.
  const events = [];
  addEventListener('invalid', () => events.push('asks for a missing answer'), true);
  window.print = () => { events.push('prints'); };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { events.push('plays'); return play.call(this); };
  const buffer = window.AudioScheduledSourceNode?.prototype.start;
  if (buffer) window.AudioScheduledSourceNode.prototype.start = function (...a) { events.push('sounds'); return buffer.apply(this, a); };
  const copyText = window.Clipboard?.prototype.writeText;
  if (copyText) window.Clipboard.prototype.writeText = function (t) { events.push('copies'); return copyText.call(this, t); };

  // Where the keyboard is now. The region is where a visitor would look for the mark: around the label of a hidden input.
  let focus = null;
  look.focused = () => {
    strengths = new WeakMap();
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const again = el === focus;
    focus = el;
    let place = el;
    if (!shown(el) || el.offsetWidth < 8) place = el.labels?.[0] || parentOf(el) || el;
    while (place && place !== document.body && (place.getBoundingClientRect().width < 8 || place.getBoundingClientRect().height < 8)) place = parentOf(place);
    const r = place.getBoundingClientRect(), pinned = (() => { for (let e = el; e; e = parentOf(e)) if (/fixed|sticky/.test(styleOf(e).position)) return true; return false; })();
    return {
      name: name(el), label: quote(labelOf(el)), again, frame: el.tagName === 'IFRAME', field: el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit]),textarea'),
      hidden: !shown(el) || !inView(r), pinned, x: r.left, y: r.top, w: r.width, h: r.height, top: r.top + box.scrollTop, left: r.left,
      dialog: !!el.closest('dialog,[role=dialog],[aria-modal=true]'), order: [...document.querySelectorAll('*')].indexOf(el), positive: el.tabIndex > 0,
    };
  };
  look.blur = () => { focus?.blur(); };
  look.refocus = () => { focus?.focus({ preventScroll: true, focusVisible: true }); };
  // A button that stops what moves by itself.
  look.pause = () => elements().some((e) => shown(e) && (e.matches('video[controls]') || (e.matches('button,[role=button],[role=switch],label,input') &&
    /\b(pause|stop|play|still|freeze|motion|animations?|pausa|ferma|parar|detener|arr[eê]ter|anhalten|stopp)\b/i.test(labelOf(e)))));

  // ---------------------------------------------------------------- 6 darkroom: these run in a page of their own

  const load = async (src) => createImageBitmap(await (await fetch(src)).blob());
  async function develop(src, w, h, smooth = true) {
    const img = await load(src), c = new OffscreenCanvas(w || img.width, h || img.height).getContext('2d', { willReadFrequently: true });
    c.imageSmoothingEnabled = smooth; c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, c.canvas.width, c.canvas.height);
    return c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  }
  function lab(r, g, b) { // CIE Lab, D65
    const [R, G, B] = [linear(r), linear(g), linear(b)], f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  look.darkroom = {
    // A screen as a small picture in numbers, and its five main colours.
    async portrait(src, cols = 24, rows = 15) {
      const small = (await develop(src, cols, rows)).data, thumb = [];
      for (let i = 0; i < small.length; i += 4) thumb.push(...lab(small[i], small[i + 1], small[i + 2]).map(Math.round));
      const dots = (await develop(src, 160, 100, false)).data, bins = new Map(), total = dots.length / 4;
      for (let i = 0; i < dots.length; i += 4) {
        const c = [dots[i], dots[i + 1], dots[i + 2]], key = c.map((v) => v >> 4).join();
        const bin = bins.get(key) || bins.set(key, { n: 0, sum: [0, 0, 0] }).get(key);
        bin.n++; c.forEach((v, k) => { bin.sum[k] += v; });
      }
      const groups = [];
      for (const bin of [...bins.values()].sort((a, b) => b.n - a.n)) {
        const c = lab(...bin.sum.map((v) => v / bin.n)), near = groups.find((g) => far(g.lab, c) < 16);
        if (near) { near.n += bin.n; bin.sum.forEach((v, k) => { near.sum[k] += v; }); } else groups.push({ lab: c, n: bin.n, sum: [...bin.sum] });
      }
      const palette = groups.sort((a, b) => b.n - a.n).slice(0, 5).map((g) => ({
        hex: '#' + g.sum.map((v) => Math.round(v / g.n).toString(16).padStart(2, '0')).join(''), share: +(g.n / total).toFixed(2),
      }));
      return { thumb: { w: cols, h: rows, lab: thumb }, palette: palette.filter((p) => p.share >= 0.02) };
    },
    // How much of a picture has this colour (0 to 1).
    async covers(src, colour) {
      const d = (await develop(src, 96, 60, false)).data, c = lab(...colour);
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (far(lab(d[i], d[i + 1], d[i + 2]), c) < 6) n++;
      return n / (d.length / 4);
    },
    // How many pixels differ clearly between two pictures of the same size.
    async differ(a, b) {
      const [p, q] = [(await develop(a)).data, (await develop(b)).data];
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 24) n++;
      return n;
    },
    // Contrast of text on a photograph: against the picture right around its lines, where no letter is. A quarter of that
    // edge may be worse than the number returned.
    async readable(src, items) {
      const { data, width, height } = await develop(src);
      return items.map(({ colour, lines }) => {
        const ratios = [];
        const probe = (x, y) => {
          x |= 0; y |= 0;
          if (x < 0 || y < 0 || x >= width || y >= height) return;
          const i = (y * width + x) * 4, back = [data[i], data[i + 1], data[i + 2]];
          ratios.push(contrast(colour.slice(0, 3).map((v, k) => v * colour[3] + back[k] * (1 - colour[3])), back));
        };
        for (const [x, y, w, h] of lines) {
          for (let s = 0; s <= 1; s += 0.02) { probe(x + w * s, y - 1); probe(x + w * s, y + h * 0.05); probe(x + w * s, y + h + 1); }
          for (let s = 0.1; s < 1; s += 0.1) { probe(x - 3, y + h * s); probe(x + w + 3, y + h * s); }
        }
        ratios.sort((a, b) => a - b);
        return +(ratios[Math.floor(ratios.length / 4)] ?? 21).toFixed(1);
      });
    },
    // A picture made smaller, as a JPEG that weighs less than `most` bytes.
    async shrink(src, w, h, most) {
      const img = await load(src), c = new OffscreenCanvas(w, h).getContext('2d');
      c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, w, h);
      for (let quality = 0.9; ; quality -= 0.1) {
        const blob = await c.canvas.convertToBlob({ type: 'image/jpeg', quality });
        if (blob.size < most || quality < 0.45) return blobToUrl(blob);
      }
    },
    // Which part of the edges in a picture is only level or upright, and which part of the screen has any other shape in it.
    async shape(src) {
      const w = 720, h = 450, { data } = await develop(src, w, h), g = new Float32Array(w * h), cells = new Uint16Array(160);
      for (let i = 0; i < g.length; i++) g[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
      let edges = 0, straight = 0;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x, up = i - w, down = i + w;
          const gx = g[up + 1] + 2 * g[i + 1] + g[down + 1] - g[up - 1] - 2 * g[i - 1] - g[down - 1], gy = g[down - 1] + 2 * g[down] + g[down + 1] - g[up - 1] - 2 * g[up] - g[up + 1];
          if (Math.hypot(gx, gy) < 60) continue;
          const a = Math.abs(Math.atan2(gy, gx)) % (Math.PI / 2);
          edges++;
          if (Math.min(a, Math.PI / 2 - a) < 0.1) straight++; else cells[Math.floor(y / 45) * 16 + Math.floor(x / 45)]++;
        }
      }
      return { straight: +(straight / (edges || 1)).toFixed(2), drawn: +(cells.filter((n) => n > 12).length / 160).toFixed(2), empty: edges < 0.004 * g.length };
    },
    // The first screen in grey and out of focus: what is left when you squint.
    async squint(src) {
      const img = await load(src), w = 360, h = Math.round((360 * img.height) / img.width), c = new OffscreenCanvas(w, h).getContext('2d');
      c.filter = 'grayscale(1) blur(1px)'; c.drawImage(img, 0, 0, w, h);
      return blobToUrl(await c.canvas.convertToBlob());
    },
  };
  const blobToUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
})();
