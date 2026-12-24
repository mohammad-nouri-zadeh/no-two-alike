// motion.js: movement that answers the visitor. No dependencies, no build step and no look of its own.
// Copy it next to your page and load it before your own script. This also works when the page is opened from the disk:
//   <script src="motion.js" defer></script>
//   <script src="page.js" defer></script>      const { track, part, mix } = motion
// With a bundler:  import './motion.js'  and then the same line.
//
// Promises: the page always scrolls by itself, never through this file. Nothing here hides content, so a
// broken script leaves a readable page. Visitors who ask for reduced motion get still states, not travel.
// Where an element is asked for, a selector works too. What keeps running gives back a function that stops it.

globalThis.motion = (() => {
'use strict'
const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const on = (el, types, fn, how) => types.split(' ').forEach((type) => el.addEventListener(type, fn, how))
const all = (x) => typeof x === 'string' ? [...document.querySelectorAll(x)] : x?.addEventListener ? [x] : [...x || []]
const one = (x) => all(x)[0] || fail(`nothing on the page matches ${x}`)
const fail = (text) => { throw new Error('motion.js: ' + text) }
const unnamed = (el) => el.matches('[aria-label],[aria-labelledby],[aria-hidden=true]') || console.warn('motion.js: this needs an aria-label', el)

/** Does the visitor ask for reduced motion right now? */
const reduced = () => calm.matches
/** Calls cb(true or false) now and whenever the answer changes. */
const onReduced = (cb) => { const stop = new AbortController(); cb(calm.matches); on(calm, 'change', () => cb(calm.matches), stop); return () => stop.abort() }

// One frame loop for everything. A job gets the seconds since the last frame and returns true to go on.
const jobs = new Set()
let asked = 0, last = 0, jump = false
const run = (job) => { if (job) jobs.add(job); asked ||= requestAnimationFrame(frame) }
const frame = (now) => {
  const dt = last ? clamp((now - last) / 1000) : 1 / 60 // real time, so that a slow phone catches up as fast as a quick one
  asked = 0; last = now
  for (const job of [...jobs]) if (!job(dt)) jobs.delete(job)
  if (jobs.size) run(); else last = 0
}
const catchUp = (dt, time) => jump || !(time > 0) ? 1 : 1 - Math.exp(-3 * dt / time) // share of the remaining way to go in this frame

// For tools that photograph the page: window.__settle() makes everything that is still on its way arrive at once and
// resolves when it is drawn. A 3D scene of yours can join: window.__settlers.scene = async () => { jump there and draw }.
const waiting = window.__settlers ??= {}
const settle = window.__settle ??= async () => { for (const name of Object.keys(waiting).sort()) await waiting[name]() }
waiting.motion = async () => {
  document.getAnimations().forEach((a) => a.id === 'flip' && a.finish())
  jump = true
  try { if (tracks.size) jobs.add(follow); for (const job of [...jobs]) if (!job(0)) jobs.delete(job) } finally { jump = false }
  if (!waiting.scene) await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)))
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
/** Between a and b: numbers, arrays, CSS colours, and texts with the same numbers in them ('10px 4deg'). */
const mix = (a, b, t) => {
  if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], t))
  if (typeof a !== 'string') return a + (b - a) * t
  if (/^(#|[a-z]+$|rgb|hsl|hwb|lab|lch|ok|color)/i.test(a)) return `color-mix(in oklab, ${b} ${clamp(t) * 100}%, ${a})`
  const to = b.match(/-?[\d.]+/g)
  return a.replace(/-?[\d.]+/g, (v) => +mix(+v, +to.shift(), t).toFixed(4))
}
/** Plain curves for part() and keys(). Write your own when the thing you show has a weight of its own. */
const ease = { in: (p) => p ** 3, out: (p) => 1 - (1 - p) ** 3, both: (p) => p < .5 ? 4 * p ** 3 : 1 - 4 * (1 - p) ** 3 }
/** The piece of p between a and b, as 0..1:  part(p, .2, .5)  is 0 until .2 and 1 from .5 on. */
const part = (p, a, b, curve = (x) => x) => curve(b > a ? clamp((p - a) / (b - a)) : +(p >= a))
/** A value at p from stops:  keys(p, [[0, 10], [.4, 80], [1, 0]]).  Takes everything that mix takes. */
const keys = (p, stops, curve) => {
  const i = stops.findIndex((stop) => stop[0] >= p)
  return i < 1 ? stops.at(i)[1] : mix(stops[i - 1][1], stops[i][1], part(p, stops[i - 1][0], stops[i][0], curve))
}

// ---- scroll

const tracks = new Set()
let sizes
const follow = (dt) => {
  // First read everything, then write: reading after writing makes the browser lay out the page each time.
  tracks.forEach((t) => t.read())
  return [...tracks].filter((t) => t.write(dt)).length > 0
}
const look = () => run(follow)
// Place on the page without the effect of transforms, so that a tracked thing may move itself.
const pageTop = (el) => { if (!('offsetTop' in el)) return el.getBoundingClientRect().top + scrollY; let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y }
const spot = (word, size) => (({ top: 0, center: .5, bottom: 1 })[word] ?? parseFloat(word) / (word.endsWith('px') ? size : 100)) * size
const scrolls = (el, how = getComputedStyle(el).overflowY) => /auto|scroll/.test(how) && el.scrollHeight > el.clientHeight + 1 && (el !== document.body || getComputedStyle(root).overflowY !== 'visible')

/** The way of an element through the screen as 0..1. Use it when scrolling IS the movement: turning, opening, travelling.
 *  start and end say where: 'top bottom' is the moment its top meets the bottom of the screen; '30% 80%' works too.
 *  For a pinned scene, track the tall wrapper around the sticky box with start 'top top' and end 'bottom bottom'.
 *  smooth: seconds the picture takes to catch up with the scroll. rest: the still states for reduced motion, as places
 *  or as a number of equal steps. The value is also written on the element as the CSS variable --p. */
const track = (target, cb = () => {}, { start = 'top bottom', end = 'bottom top', smooth = 0, rest = 3, name = '--p' } = {}) => {
  const edges = [start, end].map((words) => words.trim().split(/\s+/))
  if (edges.flat().some((word) => Number.isNaN(spot(word, 1))) || edges.flat().length !== 4) fail(`track cannot read "${start}" or "${end}"`)
  const stills = Array.isArray(rest) ? rest : Array.from({ length: rest }, (_, i) => i / (rest - 1 || 1))
  if (!sizes) {
    sizes = new ResizeObserver(look)
    sizes.observe(document.body)
    on(window, 'scroll load', look, { passive: true, capture: true }) // capture: also pictures that load late, and inner scrollers
    on(window, 'resize pageshow', look); on(calm, 'change', look)
    document.fonts.ready.then(look)
  }
  one(target)
  const mine = all(target).map((el) => {
    let p, shown, box, view, wide
    const t = {
      read() {
        if (wide !== innerWidth) {
          wide = innerWidth
          box = getComputedStyle(el).position === 'sticky' ? el.parentElement : el // a stuck box does not travel
          for (view = box.parentElement; view && view !== root && !scrolls(view);) view = view.parentElement
          view ||= root
        }
        const inner = view !== root, high = box.offsetHeight ?? box.getBoundingClientRect().height
        const top = pageTop(box) - (inner ? pageTop(view) + view.clientTop : 0)
        const max = Math.max(0, view.scrollHeight - (inner ? view.clientHeight : innerHeight))
        // Only the part that can be reached by scrolling counts, so 0 and 1 are always reached.
        const [from, to] = edges.map(([a, b]) => clamp(top + spot(a, high) - spot(b, view.clientHeight), 0, max)).sort((a, b) => a - b)
        p = part(inner ? view.scrollTop : scrollY, from, to > from ? to : from + 1e-3)
        if (calm.matches) p = stills.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a)
      },
      write(dt) {
        const v = shown === undefined || calm.matches || jump || Math.abs(p - shown) < 5e-4 ? p : mix(shown, p, catchUp(dt, smooth))
        if (v !== shown) { shown = v; el.style.setProperty(name, +v.toFixed(4)); cb(v, el) }
        return v !== p
      },
    }
    tracks.add(t); sizes.observe(el)
    return t
  })
  look()
  return () => mine.forEach((t) => tracks.delete(t))
}

/** Calls cb(el) the first time an element comes into view, or at once if the visitor is already past it.
 *  For starting something that is worth seeing from its beginning. Text must never wait invisible for it. */
const once = (target, cb, { at = .3 } = {}) => {
  const seer = new IntersectionObserver((list) => list.forEach((e) => {
    if (e.intersectionRatio >= at || e.intersectionRect.height >= at * innerHeight || e.boundingClientRect.bottom < 0) { seer.unobserve(e.target); cb(e.target) }
  }), { threshold: [0, .02, .05, .1, .2, .4, .6, .8, 1, at] })
  all(target).forEach((el) => seer.observe(el))
  return () => seer.disconnect()
}

/** cb(dt, seconds) on every frame while the element is on screen and the tab is open. With reduced motion it draws one still frame. */
const loop = (target, cb) => {
  let seen = false, time = 0
  const step = (dt) => { if (!seen || calm.matches) return false; cb(dt = Math.min(dt, .1), time += dt); return true }
  const go = () => { if (seen) calm.matches ? cb(0, time) : run(step) }
  const seer = new IntersectionObserver((list) => { seen = list.at(-1).isIntersecting; go() }), stop = new AbortController()
  seer.observe(one(target)); on(calm, 'change', go, stop)
  return () => { seen = false; seer.disconnect(); stop.abort() }
}

// ---- hand

/** A value with weight:  const s = spring(0, draw); s.to(1)  can be sent somewhere else at any moment. Numbers or arrays.
 *  Less damping lets it swing past the goal; heavy things should not. s.set(v) jumps. Reduced motion always jumps. */
const spring = (value, cb, { stiffness = 170, damping = 26, mass = 1 } = {}) => {
  let x = [value].flat(), goal = x, speed = x.map(() => 0), tiny
  const now = () => Array.isArray(value) ? [...x] : x[0]
  const step = (dt) => {
    const n = jump ? 0 : Math.ceil(dt / .004), h = dt / n
    if (jump) x = goal
    for (let k = n; k--;) x = x.map((v, i) => v + (speed[i] += ((goal[i] - v) * stiffness - speed[i] * damping) / mass * h) * h)
    const moving = !jump && x.some((v, i) => Math.abs(goal[i] - v) > tiny || Math.abs(speed[i]) > tiny * 10)
    if (!moving) { x = goal; speed.fill(0) }
    cb(now()); return moving
  }
  const set = (v) => { jobs.delete(step); x = goal = [v].flat(); speed.fill(0); cb(now()) }
  cb(value)
  return {
    set, stop: () => jobs.delete(step), get value() { return now() },
    to(v) {
      if (calm.matches) return set(v)
      goal = [v].flat(); tiny = Math.max(1e-6, ...x.map((a, i) => Math.abs(goal[i] - a) / 1000)); run(step)
    },
  }
}

/** cb(x, y) with the pointer inside the element from -1 to 1, eased, back to 0, 0 when it leaves. It never blocks scrolling.
 *  Only for a light response such as leaning or lighting: keyboards have no pointer, so nothing may depend on it. */
const pointer = (target, cb, { smooth = .3 } = {}) => {
  const el = one(target), stop = new AbortController(); let at = [0, 0], goal = at
  const step = (dt) => { at = jump || Math.hypot(goal[0] - at[0], goal[1] - at[1]) < 1e-3 ? goal : mix(at, goal, catchUp(dt, smooth)); cb(...at); return at !== goal }
  const to = (e) => {
    const r = el.getBoundingClientRect(), side = (v) => clamp(v * 2 - 1, -1)
    goal = calm.matches || /leave|cancel/.test(e.type) ? [0, 0] : [side((e.clientX - r.left) / r.width), side((e.clientY - r.top) / r.height)]
    run(step)
  }
  on(el, 'pointermove pointerdown pointerleave pointercancel', to, { passive: true, signal: stop.signal })
  cb(0, 0)
  return () => { stop.abort(); jobs.delete(step) }
}

/** Turns your own drawing (a knob, a lid, a lamp head, a whole canvas) into a real control: drag, arrow keys, Home, End,
 *  Page Up and Down, focus, and a spoken label and value. You draw the state in cb(value, by).
 *  axis: 'x', 'y' (up is more) or 'round' (around its middle, `turn` degrees from min to max).
 *  size: pixels of dragging from min to max. text: (value) => 'half open'. Style [data-held] and :focus-visible. */
const dial = (target, { min = 0, max = 100, step = 1, value = min, label, text, axis = 'x', size, turn = 270 } = {}, cb = () => {}) => {
  const el = one(target), say = (what, v) => el.setAttribute('aria-' + what, v)
  let raw, shown, held
  const show = (v, by) => {
    raw = clamp(v, min, max); v = step ? +clamp(min + Math.round((raw - min) / step) * step, min, max).toFixed(8) : raw
    if (v === shown) return
    shown = v; say('valuenow', +v.toFixed(4)); if (text) say('valuetext', text(v)); cb(v, by)
  }
  el.setAttribute('role', 'slider'); el.tabIndex = 0
  say('valuemin', min); say('valuemax', max); say('orientation', axis === 'y' ? 'vertical' : 'horizontal')
  if (label) say('label', label); else unnamed(el)
  el.style.touchAction = { x: 'pan-y', y: 'pan-x', round: 'none' }[axis]; el.style.webkitUserSelect = el.style.userSelect = 'none'
  on(el, 'pointerdown', (e) => { if (!e.button) { e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); held = e; el.dataset.held = '' } })
  on(el, 'pointermove', (e) => {
    if (!held) return
    const r = el.getBoundingClientRect(), arc = (p) => Math.atan2(p.clientY - r.top - r.height / 2, p.clientX - r.left - r.width / 2) / Math.PI * 180
    const way = size || Math.max(200, axis === 'y' ? r.height : r.width), round = arc(e) - arc(held)
    const by = { x: (e.clientX - held.clientX) / way, y: (held.clientY - e.clientY) / way, round: (round - Math.round(round / 360) * 360) / turn }[axis]
    held = e; show(raw + by * (max - min), 'drag')
  })
  on(el, 'pointerup pointercancel lostpointercapture', () => { held = null; delete el.dataset.held })
  on(el, 'dragstart', (e) => e.preventDefault())
  on(el, 'keydown', (e) => {
    const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -1e9, End: 1e9 }[e.key]
    if (n && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); show(shown + n * (step || (max - min) / 50), 'key') }
  })
  show(value, 'start')
  return { get value() { return shown }, set: (v) => show(v, 'set') }
}

// ---- pictures

/** Plays rendered pictures (a turn, an opening) on a canvas:  const f = frames(canvas, { count: 48, src: (i) => `turn/${i}.webp` })
 *  then f.draw(p) with p from 0 to 1, for example from track. It loads one picture first, then every 8th, 4th, 2nd, then all,
 *  and shows the nearest one it has. fit: 'cover' or 'contain'; focus: the point [x, y] of the picture that must stay visible.
 *  first: which picture to load first. Put the same picture behind the canvas as an <img>, so there is something without a script. */
const frames = (target, { count, src, fit = 'cover', focus = [.5, .5], first = 0 }) => {
  const canvas = one(target), ink = canvas.getContext('2d'), files = new Map(), pics = new Map()
  const room = innerWidth < 700 ? 16 : 32 // all files stay in memory, but only this many unpacked pictures: a phone cannot hold 48 large ones
  const order = [first, ...[8, 4, 2, 1].flatMap((n) => Array.from({ length: Math.ceil(count / n) }, (_, i) => i * n))]
  let want = first, drawn = -1, busy = 0, close, begin
  const ready = new Promise((ok) => { begin = ok }), far = (i) => Math.abs(i - want), nearest = (a, b) => far(a) - far(b)
  const load = async (i) => {
    const url = new URL(src(i), document.baseURI).href
    if (url.startsWith('file:')) { const img = new Image(); img.src = url; await img.decode(); return img } // opened from disk, where fetch is blocked
    const answer = await fetch(url)
    return answer.ok ? answer.blob() : fail(`${url} answered ${answer.status}`)
  }
  const next = async () => {
    if (busy > 3) return
    // First unpack what is needed around the current place, then fetch more files.
    const packed = [...files.keys()].filter((k) => files.get(k) && !pics.has(k) && far(k) < room / 2).sort(nearest)[0]
    const i = packed ?? (close || !files.size ? order.find((k) => !files.has(k)) : undefined)
    if (i === undefined) return
    busy++; (packed === undefined ? files : pics).set(i, null); next()
    try {
      if (packed === undefined) files.set(i, await load(i))
      else {
        pics.set(i, await createImageBitmap(files.get(i)))
        for (const k of [...pics.keys()].sort(nearest).slice(room)) if (k !== drawn) { pics.get(k)?.close(); pics.delete(k) }
        paint()
      }
    } catch (e) { console.error(e) }
    busy--; next()
  }
  const paint = (again) => {
    const i = [...pics.keys()].filter((k) => pics.get(k)).sort(nearest)[0], pic = pics.get(i)
    if (!pic || !canvas.clientWidth || (i === drawn && !again)) return
    // As sharp as the screen, up to 2 pixels per point, but never more pixels than the picture has.
    const box = [canvas.clientWidth, canvas.clientHeight], own = [pic.width, pic.height]
    const fits = (fit === 'cover' ? Math.max : Math.min)(box[0] / own[0], box[1] / own[1]), dense = Math.min(devicePixelRatio, 2, 1 / fits)
    const [w, h] = box.map((v) => Math.round(v * dense)), [pw, ph] = own.map((v) => v * fits * dense)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const put = (room, size, f) => size > room ? clamp(room / 2 - f * size, room - size, 0) : (room - size) * f
    ink.clearRect(0, 0, w, h); ink.imageSmoothingQuality = 'high'
    ink.drawImage(pic, put(w, pw, focus[0]), put(h, ph, focus[1]), pw, ph)
    drawn = i; begin()
  }
  unnamed(canvas)
  new ResizeObserver(() => paint(true)).observe(canvas)
  new IntersectionObserver((list) => { close = list.at(-1).isIntersecting; next() }, { rootMargin: '150%' }).observe(canvas)
  next()
  return { ready, get at() { return drawn }, draw(p) { want = Math.round(clamp(p) * (count - 1)); paint(); next() } }
}

// ---- text and lists

const undos = new WeakMap()
const span = (css, text = '') => { const s = document.createElement('span'); s.style.cssText = css; s.textContent = text; return s }
const cut = (text, granularity) => [...new Intl.Segmenter(root.lang || undefined, { granularity }).segment(text)].map((s) => s.segment)

/** Cuts a text into 'words', 'chars' or 'lines' that you can move, and returns the pieces. Each has --i (its number) and the
 *  text has --n (how many). Screen readers get the whole sentence once. The pieces stay visible: moving them is your job.
 *  Lines are cut again when the width changes, and the same array is filled again. pieces.undo() puts the original back.
 *  Letters keep their spacing; scripts with joined letters (Arabic, Hindi) are cut into words instead. */
const split = (target, by = 'words') => {
  const el = one(target); undos.get(el)?.()
  const original = [...el.childNodes], pieces = [], wide = () => el.getBoundingClientRect().width
  const back = getComputedStyle(el).direction === 'rtl', place = (r) => back ? -r.right : r.left
  let width
  const make = () => {
    const say = span('position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;user-select:none'), body = span('')
    body.append(...original.map((n) => n.cloneNode(true)))
    say.innerHTML = body.innerHTML.replace(/<br\b[^>]*>/gi, ' '); say.textContent = say.textContent.replace(/\s+/g, ' ').trim()
    el.replaceChildren(body)
    // Links inside must stay reachable, so then the text is left as it is for screen readers.
    if (!body.querySelector('a,button,input,select,textarea,[tabindex]')) { body.ariaHidden = 'true'; el.prepend(say) }
    if (by === 'chars') body.style.fontVariantLigatures = 'none' // a joined "fi" cannot be cut
    const walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), nodes = [], range = document.createRange()
    while (walk.nextNode()) nodes.push(walk.currentNode)
    const words = nodes.flatMap((node) => {
      let at = 0
      // Words end at spaces and after hyphens; a no-break space stays inside its word. Thai, Chinese and Japanese have no spaces.
      return node.data.split(/([ \t\n\r\f]+)/).flatMap((bit) => /[\u0e00-\u0eff\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff]/.test(bit) ? cut(bit, 'word') : bit.split(/(?<=\S[-\u2010\u2013\u2014/])(?=\S)/)).map((bit) => {
        const letters = by === 'chars' && !/[\u0600-\u08ff\u0900-\u0dff\ufb50-\ufeff]/.test(bit) ? cut(bit, 'grapheme') : [bit]
        const was = letters.map((c) => { range.setStart(node, at); range.setEnd(node, at += c.length); return place(range.getBoundingClientRect()) })
        return { node, bit, letters, was }
      })
    }).filter(({ node, bit, letters }, i, list) => {
      if (!bit.trim()) return node.before(bit)
      const word = list[i].word = span('display:inline-block;white-space:nowrap')
      word.append(...list[i].pieces = letters.map((c) => span('display:inline-block;white-space:pre', c)))
      node.before(word); return true
    })
    nodes.forEach((n) => n.remove())
    // Every letter now stands in its own box, which loses the kerning. Put it back as a margin.
    const fixes = words.flatMap(({ pieces, was }) => {
      const now = pieces.map((s) => place(s.getBoundingClientRect()))
      return pieces.map((s, i) => [s, i && (was[i] - was[i - 1] - now[i] + now[i - 1]) / parseFloat(getComputedStyle(s).fontSize)])
    })
    for (const [s, gap] of fixes) if (Math.abs(gap) > .001 && Math.abs(gap) < .5) s.style.marginInlineStart = gap + 'em'
    let made = by === 'chars' ? words.flatMap((w) => w.pieces) : words.map((w) => w.word)
    if (by === 'lines') {
      const lines = []; let floor = -Infinity
      for (const w of made) { const r = w.getBoundingClientRect(); if (r.top + r.height / 2 > floor) lines.push([w]); lines.at(-1)[1] = w; floor = r.bottom }
      made = lines.map(([a, b]) => { const line = span('display:block;white-space:nowrap'); range.setStartBefore(a); range.setEndAfter(b); line.append(range.extractContents()); range.insertNode(line); return line })
      body.querySelectorAll('br').forEach((br) => br.remove())
    }
    pieces.splice(0, pieces.length, ...made); pieces.forEach((s, i) => s.style.setProperty('--i', i))
    el.style.setProperty('--n', pieces.length); width = wide()
  }
  make()
  const seer = new ResizeObserver(() => { if (by === 'lines' && Math.abs(wide() - width) > .5) make() })
  seer.observe(el)
  if (document.fonts.status === 'loading') document.fonts.ready.then(() => pieces.length && make())
  undos.set(el, pieces.undo = () => { seer.disconnect(); el.replaceChildren(...original); pieces.length = 0; undos.delete(el) })
  return pieces
}

/** Moves things from their old places to their new ones:  flip('.list', () => list.append(...sorted))
 *  For sorting, filtering, and a small thing that grows into a panel. The first argument is the container, or an array with
 *  the items. change() must alter the page at once. If it makes new elements, give them the same id or data-key as before.
 *  each: seconds of delay per item. A second call takes over from wherever things are now. */
const flip = (list, change, { time = .45, ease = 'ease-in-out', each = 0 } = {}) => {
  const items = () => Array.isArray(list) ? list : [...one(list).children], key = (el) => el.dataset.key || el.id || el
  const old = new Map(items().map((el) => [key(el), el.getBoundingClientRect()])), focus = document.activeElement
  change()
  if (focus?.isConnected && focus !== document.activeElement) focus.focus({ preventScroll: true }) // moving an element drops its focus
  if (calm.matches) return Promise.resolve()
  const now = items(), seen = (r) => r && r.bottom > -99 && r.top < innerHeight + 99
  now.forEach((el) => el.getAnimations().forEach((a) => a.id === 'flip' && a.cancel()))
  const moves = now.map((el) => [el, old.get(key(el)), el.getBoundingClientRect()]).filter(([, a, b]) => b.width && (seen(a) || seen(b)) &&
    !(a && Math.hypot(a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height) < .5))
  return Promise.allSettled(moves.map(([el, a, b], i) => {
    const from = a ? { translate: `${a.left + a.width / 2 - b.left - b.width / 2}px ${a.top + a.height / 2 - b.top - b.height / 2}px`, scale: `${a.width / b.width} ${a.height / b.height}` } : { opacity: 0 }
    return el.animate([from, a ? { translate: '0 0', scale: '1 1' } : {}], { id: 'flip', duration: time * 1000, delay: i * each * 1000, easing: ease, fill: 'backwards' }).finished
  }))
}

/** Changes the page through the browser's own view transition, or plainly where there is none. Name what should travel
 *  with the CSS property view-transition-name. */
const swap = (change) => {
  if (!document.startViewTransition || calm.matches) return Promise.resolve(change())
  const t = document.startViewTransition(change)
  t.ready.catch(() => {})
  return t.finished
}

return { reduced, onReduced, settle, clamp, mix, ease, part, keys, track, once, loop, spring, pointer, dial, frames, split, flip, swap }
})()
