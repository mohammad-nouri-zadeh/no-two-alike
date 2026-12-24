# Motion

The big movement of the page is planned in [moment.md](moment.md). This file is about everything that moves, large or small.

First ask how often someone will see it. A hundred times a day: none. Several times a day: under 200ms, hardly there. Once: it may tell a story.

Then ask what it explains. Good answers: where this came from, what changed, that the press was heard, that these belong together. "It looks nice" is a good answer only once per page.

## Movement answers people

These replace decoration with a response, and they are worth more than any entrance effect:

- Digits roll to the new number instead of swapping.
- A dragged row lifts, its shadow grows, and the others make room.
- A deleted row folds away and the list closes the gap.
- A tick draws itself when something is done.
- A swiped row shows its actions stretching behind it. Always add a button that does the same.
- A pile of messages opens where it was tapped.
- A theme change spreads from the switch that caused it.
- A menu grows out of the button that opened it.

Use one or two of these where they fit the task. All of them at once is a demo reel.

## How it moves

- **It behaves like its material.** A heavy base hardly moves, paper lags and settles, a switch snaps, water never stops at once. Decide the weight of each thing before you choose a curve. One bounce for everything is a signature that people recognise from other pages.
- **Cause first, then effect.** What was pressed answers at once; what it changes follows 30 to 80ms later, nearest thing first.
- Press feedback 80 to 150ms. Small menus 150 to 200. Panels 200 to 350. Longer only for the moment itself. When in doubt, shorter.
- Enter with a strong ease-out, for example `cubic-bezier(.2, .8, .2, 1)`. Leave faster than you came.
- Move `transform` and `opacity`. Animate nothing that makes the page lay itself out again.
- It can be interrupted. A second tap goes to the right place from wherever things are now.
- **It comes to rest.** Something that never stops is noise, costs battery, and must have a pause button if it runs longer than five seconds.

## Scroll

The page always scrolls at the visitor's own speed. Never smooth, slow or capture it. Tie movement to scroll only when the scroll *is* the movement: turning, travelling, opening, passing time.

Everything must also be visible without it. If content waits at `opacity: 0` for a script, a broken script means an empty page.

## Leave out

Fade-up on every section, cards that grow on hover, a glow or a dot that follows the pointer, endless tickers, pulsing dots, floating objects, text that types itself, a loader or a counter in front of a page which is already there.

## Reduced motion

With `prefers-reduced-motion: reduce`, show the stops as still pictures or use a short fade. All the words and choices stay. Test it.

## motion.js

`scripts/page/motion.js` holds the parts that are easy to get wrong: interruption, keyboard, reduced motion, slow phones, leaving the screen. It has no look of its own. Copy it next to the page.

| You want | Use |
|---|---|
| A value that follows the scroll | `track('.scene', p => …)`, 0 to 1, also written on the element as `--p` for CSS. `smooth` lets heavy things lag |
| A scene that stays while the page scrolls | A tall wrapper with a `position: sticky` box in it, and `track(wrapper, draw, { start: 'top top', end: 'bottom bottom' })` |
| Several movements inside one progress | `part(p, .2, .5)` gives 0 to 1 for that stretch; `keys(p, [[0, 10], [.4, 80], [1, 30]])` goes through stops; `mix(a, b, t)` |
| Something with weight | `const s = spring(0, draw); s.to(1)`. It can be sent elsewhere at any time |
| A thing the visitor turns, tilts or pulls | `dial(el, { min, max, step, label, text, axis }, draw)`: drag, arrow keys, focus and a spoken value |
| Rendered frames | `const f = frames(canvas, { count, src: i => `turn/${i}.webp` }); f.draw(p)` |
| Letters or lines that move | `split('h1', 'chars')`; each piece has `--i`, and the sentence is still read aloud as one |
| Things that change place | `flip('.list', () => reorder())`, or `swap(() => change())` for the browser's own transition |
| A light answer to the pointer | `pointer(el, (x, y) => …)` |
| Something that runs only while it is seen | `loop(el, dt => …)`, `once(el, start)` |

Read the comment above a function before you use it. When the page is opened from the disk, browsers refuse `type="module"`, so put everything into one ordinary file: `npx esbuild page.js --bundle --minify --outfile=page.min.js`, and load it with `<script defer>`.

Work out the stops first, as still pictures you like. Then the way from one to the next. Give the page time to rest at each stop: a stretch of scroll in which nothing moves is what makes the next movement count.
