# Motion

First ask how often someone will see it. A hundred times a day: none. Several times a day: under 200ms, hardly there. Once: it may tell a story.

Then ask what it explains. Good answers: where this came from, what changed, that the press was heard, that these belong together. "It looks nice" is a good answer only once per page.

**Movement answers people.** These replace decoration with a response, and they are worth more than any entrance effect:

- Digits roll to the new number instead of swapping.
- A dragged row lifts, its shadow grows, and the others make room.
- A deleted row folds away and the list closes the gap.
- A tick draws itself when something is done.
- A swiped row shows its actions stretching behind it. Always add a button that does the same.
- A pile of messages opens where it was tapped.
- In a set of cards, the middle one is sharp and the others step back.
- A theme change spreads from the switch that caused it.
- A menu grows out of the button that opened it.

Use one or two of these where they fit the task. All of them at once is a demo reel.

**How it moves**

- Press feedback 80 to 150ms. Small menus 150 to 200. Panels 200 to 350. Longer only for a once-per-visit moment.
- Enter with a strong ease-out, for example `cubic-bezier(.2, .8, .2, 1)`. Leave faster than you came.
- Move `transform` and `opacity`. Animate nothing that makes the page lay itself out again.
- It can be interrupted. A second tap goes to the right place from wherever things are now.
- Things have weight. A heavy object does not bounce.

**Scroll.** The page always scrolls at the visitor's own speed. Tie movement to scroll only when the scroll *is* the movement: turning, travelling, opening, passing time. Everything must also be visible without it. If content waits at `opacity: 0` for a script, a broken script means an empty page.

**Leave out:** fade-up on every section, cards that grow on hover, cursor followers, endless marquees, pulsing dots, floating objects, text that types itself, loaders that cover a page which is already there.

**Reduced motion:** with `prefers-reduced-motion: reduce`, show the end state or a short fade. Test it.
