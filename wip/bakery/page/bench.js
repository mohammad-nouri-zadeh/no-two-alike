/* The floured bench: what goes in next, what is in the ovens, what is out.
   Everything on the screen follows from two things: the plan below and the presses of the two bakers. */
(() => {
  'use strict'

  // ---------- today

  const OVEN = { 1: 240, 2: 180 }
  const OPENS = 7 * 60
  const BAKES = [
    { id: 'loaf', n: 40, what: 'country loaves', name: 'Loaves', oven: 1, at: 270, min: 45 },
    { id: 'baguette', n: 60, what: 'baguettes', name: 'Baguettes', oven: 1, at: 300, min: 22 },
    { id: 'croissant', n: 80, what: 'croissants', name: 'Croissants', oven: 2, at: 310, min: 18 },
    { id: 'focaccia', n: 6, what: 'trays of focaccia', name: 'Focaccia', is: true, oven: 1, at: 335, min: 20 },
    { id: 'brioche', n: 48, what: 'brioche', name: 'Brioche', oven: 2, at: 345, min: 16 },
    { id: 'tart', n: 5, what: 'apple tarts', name: 'Tarts', oven: 2, at: 375, min: 40 },
  ]
  // The lines of the orders are in the page itself: data-from is the bake they are taken from, data-n how many, data-by the time.

  // ---------- the clock

  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const query = new URLSearchParams(location.search)
  const asked = /^(\d{1,2}):?(\d{2})$/.exec(query.get('now') || '')
  const pretend = asked && +asked[1] < 24 && +asked[2] < 60 ? +asked[1] * 60 + +asked[2] : null
  const opened = performance.now()
  const now = () => {
    if (pretend !== null) return (pretend + (performance.now() - opened) / 6e4) % 1440
    const d = new Date()
    return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60
  }
  const clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') }
  const span = (m) => { m = Math.round(m); return m < 60 ? m + '\u00a0min' : Math.floor(m / 60) + '\u00a0h' + (m % 60 ? ' ' + (m % 60) + '\u00a0min' : '') }

  // ---------- what has been pressed

  // log: every press on a bake, in order, so that each one can be taken back. aside: the order lines that are ticked.
  let state = { log: [], aside: {} }
  const today = new Date()
  const key = 'bench ' + [today.getFullYear(), today.getMonth() + 1, today.getDate()].join('-')
  const keep = () => { if (pretend === null) try { localStorage.setItem(key, JSON.stringify(state)) } catch (e) { /* private window: it still works until it is closed */ } }
  const recall = () => { try { const s = JSON.parse(localStorage.getItem(key)); if (s && s.log && s.aside) state = s } catch (e) { /* nothing kept yet */ } }

  /** For ?now=05:12: the presses that the bakers would have made by then if everything went to plan. */
  function asPlanned(t) {
    const log = [], free = { 1: 0, 2: 0 }
    for (const b of BAKES) {
      const start = Math.max(b.at, free[b.oven]), end = start + b.min
      free[b.oven] = end
      if (start < t) log.push({ t: start, id: b.id, to: 'in' })
      if (end < t) log.push({ t: end, id: b.id, to: 'out' })
    }
    log.sort((a, b) => a.t - b.t || (a.to === 'out' ? -1 : 1))
    const out = Object.fromEntries(log.filter((l) => l.to === 'out').map((l) => [l.id, l.t]))
    const aside = {}
    for (const el of $$('.line')) if (out[el.dataset.from] + 5 <= t && !(el.dataset.by > '08:00' && t < 540)) aside[el.id] = true
    return { log: log.map((l) => ({ ...l, planned: true })), aside }
  }

  // ---------- from the presses to the state of every bake

  function read(t) {
    const by = {}
    for (const b of BAKES) by[b.id] = { b, in: null, out: null }
    for (const l of state.log) by[l.id][l.to] = l.t
    // Nobody has pressed anything and the morning is long over, or has not begun: show the plan as it is, not a day of delays.
    const idle = !state.log.length && (t > BAKES[0].at + 120 || t < 150)
    const from = idle ? 0 : t
    const free = { 1: 0, 2: 0 }, last = {}, full = {}
    for (const b of BAKES) {
      const s = by[b.id]
      if (s.out !== null) { s.state = 'done'; if (s.out > free[b.oven]) { free[b.oven] = s.out; last[b.oven] = b } }
      else if (s.in !== null) {
        s.state = 'in'; s.end = s.in + b.min; s.left = s.end - t
        s.share = Math.min(1, Math.max(0, (t - s.in) / b.min))
        free[b.oven] = Math.max(s.end, t); last[b.oven] = b; full[b.oven] = s
      }
    }
    for (const b of BAKES) {
      const s = by[b.id]
      if (s.state) continue
      s.state = 'later'
      s.after = free[b.oven] > b.at ? last[b.oven] : null
      s.start = Math.max(b.at, free[b.oven])
      s.late = from - s.start
      s.begin = Math.max(s.start, from)
      free[b.oven] = s.begin + b.min; last[b.oven] = b
      s.full = full[b.oven] || null
    }
    const all = BAKES.map((b) => by[b.id])
    const next = all.filter((s) => s.state === 'later').sort((a, b) => a.begin - b.begin)[0]
    if (next) next.state = 'next'
    const lead = next || all.filter((s) => s.state === 'in').sort((a, b) => a.end - b.end)[0] || null
    return { by, all, lead, idle }
  }

  // ---------- words

  const set = (el, text) => { if (el && el.textContent !== text) el.textContent = text }
  const html = (el, text) => { if (el && el._was !== text) { el.innerHTML = text; el._was = text } }
  const attr = (el, name, value) => { if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value) }
  const SOON = 5 // minutes before its time a thing can be moved without a second thought

  function words(s, lead, undo) {
    const { b } = s, oven = 'oven\u00a0' + b.oven, heat = OVEN[b.oven] + '°'
    const w = { left: '', unit: '', when: '', why: '', how: `${b.min}\u00a0min at\u00a0${heat}`, press: '', kind: '', hot: false }
    if (s.state === 'in') {
      const m = Math.ceil(s.left - .001), over = Math.floor(-s.left)
      w.left = m > 0 ? String(m) : over > 0 ? String(over) : 'now'
      w.unit = m > 0 ? 'min' : over > 0 ? 'min over' : ''
      w.hot = m <= 0
      w.when = `out at <b>${clock(s.end)}</b>`
      w.how = `${oven} at\u00a0${heat}, ${b.min}\u00a0min`
      w.press = m <= 0 ? 'Take out now' : 'Take out'
      w.kind = w.hot ? 'hot' : s.left <= SOON ? 'ready' : 'quiet'
    } else if (s.state === 'done') {
      w.when = `out at <b>${clock(s.out)}</b>`
      w.how = ''
    } else {
      const late = Math.floor(s.late + .001), soon = s.start - s.late < s.start + .001 && s.late > -1
      w.when = late >= 1 ? `<b>now</b> in ${oven}, ${span(late)} late` : soon ? `<b>now</b> in ${oven}` : `<b>${clock(s.start)}</b> in ${oven}`
      w.hot = late >= 1
      if (late < 1 && Math.round(s.start) !== b.at) {
        const them = s.after ? `when the ${s.after.name.toLowerCase()} ${s.after.is ? 'is' : 'are'} out, ` : ''
        w.why = (s === lead ? them : '') + `not\u00a0${clock(b.at)}`
      }
      if (s === lead) {
        const o = s.full
        if (!o) { w.press = `Put in ${oven}`; w.kind = w.hot ? 'hot' : 'ready' }
        else if (o.left <= SOON) { w.press = `${o.b.name} out, ${b.name.toLowerCase()} in`; w.kind = 'ready' }
        else { w.press = `Oven\u00a0${b.oven} is full until ${clock(o.end)}`; w.kind = 'wait' }
      }
    }
    if (undo) w.undo = true
    return w
  }

  // ---------- drawing it

  const list = $('.bakes'), items = Object.fromEntries(BAKES.map((b) => [b.id, document.getElementById(b.id)]))

  function draw() {
    const t = now(), day = read(t), { all, lead } = day
    const inside = all.filter((s) => s.state === 'in' && s !== lead).sort((a, b) => a.b.oven - b.b.oven)
    const rest = all.filter((s) => s !== lead && s.state !== 'in').sort((a, b) => (a.in ?? a.begin) - (b.in ?? b.begin))
    const last = [...state.log].reverse().find((l) => !l.planned)

    attr(list, 'data-slots', inside.length)
    attr(list, 'data-rest', rest.length)
    attr(list, 'data-lead', lead ? lead.b.id : 'none')
    attr($('.bench'), 'data-day', lead ? 'on' : 'over')

    for (const s of all) {
      const li = items[s.b.id], w = words(s, lead, last && last.id === s.b.id)
      attr(li, 'data-state', s.state)
      li.toggleAttribute('data-lead', s === lead)
      li.style.setProperty('--at', s === lead ? 0 : s.state === 'in' ? inside.indexOf(s) + 1 : rest.indexOf(s) + 1)
      if (s.state === 'in') li.style.setProperty('--share', s.share.toFixed(4))
      li.style.setProperty('--burn', s.state === 'in' && s.left < 0 ? Math.min(1, -s.left / 8).toFixed(3) : 0)
      li.toggleAttribute('data-hot', w.hot)
      set($('.left', li), w.left); set($('.unit', li), w.unit)
      $('.time', li).hidden = !w.left
      html($('.when', li), w.when); set($('.why', li), w.why); set($('.how', li), w.how)
      const press = $('.press', li), undo = $('.undo', li)
      press.hidden = !w.press; undo.hidden = !w.undo
      if (w.press) {
        set(press, w.press); attr(press, 'data-kind', w.kind); press.disabled = w.kind === 'wait'
        const label = `${w.press}: ${s.b.n} ${s.b.what}`
        attr(press, 'aria-label', label)
      }
      if (w.undo) attr(undo, 'aria-label', `Undo the last press: ${s.b.what} ${last.to}`)
    }

    // what is left for the shop once the orders are out of the way
    const over = $('.over')
    if (!lead) {
      over.hidden = false
      set($('.over h2'), t < OPENS ? 'Everything is out.' : 'Everything is out, the shop is open.')
    } else over.hidden = true

    set($('.now'), clock(Math.floor(t)))
    set($('.until'), day.idle ? 'The shop opens at 7:00.' : t < OPENS ? `The shop opens at 7:00, in\u00a0${span(Math.ceil(OPENS - t))}.` : 'The shop has been open since\u00a07:00.')

    for (const el of $$('.line')) {
      const ticked = !!state.aside[el.id], from = day.by[el.dataset.from]
      const [h, m] = el.dataset.by.split(':'), due = h * 60 + +m
      attr(el, 'aria-pressed', ticked)
      el.toggleAttribute('data-ready', from.state === 'done' && !ticked)
      el.toggleAttribute('data-hot', !ticked && !day.idle && from.state === 'done' && t > due - 15)
    }
    return day
  }

  // ---------- pressing

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const say = (text) => { $('.say-aloud').textContent = text }
  let deaf = 0 // a floury finger often lands twice; the second one must not load the next batch

  function change(fn) {
    keepScroll(() => { fn(); keep() })
  }
  function keepScroll(fn) {
    if (!document.startViewTransition || calm.matches || document.hidden) { fn(); draw(); return }
    const go = document.startViewTransition(() => { fn(); draw() })
    go.finished.catch(() => {})
    go.ready.catch(() => {})
  }

  function move(id) {
    const t = now(), day = read(t), s = day.by[id], stamp = Math.floor(t)
    if (s.state === 'in') {
      state.log.push({ t: stamp, id, to: 'out' })
      items[id].classList.add('fresh')
      say(`${s.b.name} out at ${clock(stamp)}.`)
    } else if (s.state === 'next' && (!s.full || s.full.left <= SOON)) {
      const group = Date.now()
      if (s.full) { state.log.push({ t: stamp, id: s.full.b.id, to: 'out', group }); items[s.full.b.id].classList.add('fresh') }
      state.log.push({ t: stamp, id, to: 'in', group })
      say(`${s.b.name} in oven ${s.b.oven}, out at ${clock(stamp + s.b.min)}.`)
    }
  }
  function back() {
    const l = state.log.at(-1)
    if (!l || l.planned) return
    state.log.pop()
    if (l.group) while (state.log.length && state.log.at(-1).group === l.group) state.log.pop()
    say('Taken back.')
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('button')
    if (!el || performance.now() < deaf) return
    deaf = performance.now() + 700
    if (el.matches('.line')) {
      state.aside[el.id] = !state.aside[el.id]
      if (!state.aside[el.id]) delete state.aside[el.id]
      keep(); draw()
      return
    }
    const id = el.closest('.bake').id
    const undo = el.matches('.undo')
    change(() => undo ? back() : move(id))
    // the keyboard goes on from the thing that is next
    setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) $('[data-lead] .press:not([hidden]):not([disabled])')?.focus({ preventScroll: true }) }, 60)
  })

  // ---------- go

  if (pretend !== null) state = asPlanned(pretend)
  else { recall(); addEventListener('storage', (e) => { if (e.key === key) { recall(); draw() } }) }
  document.documentElement.classList.add('live')
  draw()
  setInterval(draw, 1000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); awake() } })

  // A screen on the wall must not go to sleep.
  let lock = null
  async function awake() { try { lock = lock && !lock.released ? lock : await navigator.wakeLock.request('screen') } catch (e) { /* the device decides */ } }
  awake()
})()
