# The finish

The last tenth is where a page stops looking generated. Go through this when the design stands. `look.mjs` finds many of these for you; the ones marked with an eye need your eyes. 

## The first second

- Something good is there at once: the ground colour, the headline, the still picture of the moment. No spinner in front of a page that has text.
- Nothing jumps when the font, the picture or the 3D arrives. Give pictures their size. `fonts.mjs get` writes a stand-in font of the same measure.
- The heavy things load after the words. The first view under about 1 MB, the whole page under 5 MB unless it is an experience.

## The pictures (eye)

- One light direction and one treatment on the whole page. Photos, drawings and renders from different worlds look like three websites.
- No picture straight out of a renderer. Give it a grade, a little grain, or a print treatment with `scripts/blender/treat.py` (see [media.md](media.md)).
- Edges of cut-outs at 100%: no halo, no grey fringe, no shadow that ends in a straight line.
- Large gradients show stripes. A little grain hides them.
- Sharp at double density, and not more than twice as large as shown.

## The type (eye)

- Read every line break at three widths. No single word alone on the last line of a headline, no break between a number and its unit (use a no-break space).
- Real quotes, apostrophes and multiplication signs. Tabular figures in columns.
- Large type is spaced by eye: tighter than the default, and check the pairs in the biggest word.
- Punctuation at the start or end of a big line may hang outside the edge.

## Every state

- Hover, pressed, focused, chosen, disabled, empty, busy, wrong, done. The focus ring belongs to the design; it is not removed and not the browser's blue by accident.
- Forms: labels, the right keyboard on a phone (`inputmode`, `autocomplete`), 16px or larger so that the phone does not zoom, errors that say what to do.
- What the visitor chose survives a reload, the back button and a shared link, if it matters.
- Real links: `tel:`, `mailto:`, a map. No `#`.

## Every size

- 320, 390, 820, 1440 and 2200 wide, and a phone on its side.
- Use `svh` and `dvh`, not `vh`, for full screens on a phone, and leave room for the bar at the bottom (`env(safe-area-inset-bottom)`).
- Things to press are 44px or more.

## When it is passed on

- A title that says what it is, a description of one sentence, `lang`, an icon that belongs to the page (SVG, plus a 180px PNG for phones), a theme colour.
- A share picture of 1200 by 630 with the subject and the name in it, made for that size: `look.mjs index.html --share share.jpg`. If the first screen is cut there, photograph a small `share.html` made for it. Set `og:title`, `og:description`, `og:image` (a full address) and `twitter:card`.
- Selected text, scrollbar and the area behind the page when it is pulled too far have a colour that fits.
- A page of facts (menu, prices, hours) prints on one sheet.

## Without

- Without JavaScript the words and the main picture are there.
- With reduced motion every stop is there as a picture.
- Without WebGL the still picture stays.
- With the keyboard alone one can reach and use everything, also the special thing.

## Kind extras

One or two small things that only the curious find, from the subject's world: what the page does on a public holiday, what the ferry does at night, what happens when the last item is ticked. Not more. They only count when everything above is right.
