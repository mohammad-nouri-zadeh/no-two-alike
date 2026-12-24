# Layout: stop putting everything in the same place

A model's page has a fixed skeleton: name top left, links top right, headline left, picture right, three cards, a coloured band, a footer. Changing the colours does not hide it. People recognise the skeleton first.

## From cards to a composition

The cards say *what* goes where. The subject says *why*. Before any code, draw each main screen as a small text sketch, for desktop and for phone. Draw two different versions of the first screen and keep the better one. If you cannot say what is better about it, draw a third.

```
desktop                                   phone
┌────────────────────────────────────┐    ┌──────────────┐
│                      ┌─────────────┤    │  (picture    │
│   big empty field    │ the thing,  │    │   cut by     │
│                      │ cut by two  │    │   the edge)  │
│                      │ edges       │    │              │
│ one sentence, low    │             │    │ one sentence │
│ Mon to Sat, 8 to 6   └─────────────┤    │ call button  │
└────────────────────────────────────┘    └──────────────┘
```

## Things that make a composition

- **The headline is not always first.** High on the left is the usual place, and so is a line across the top. It can stand low, on the thing, beside it, behind it, or come after the picture has said the first thing. If it has to be at the top, something else on the screen must be bigger.
- **One dominant.** Something takes at least half of the attention. Check it in the squint picture.
- **The subject stands somewhere.** It stands on an edge, hangs from the top, lies on a surface, leans, comes in from outside. A thing that floats whole in the middle with equal space all round is what a generated picture looks like.
- **Use the edges.** Let the frame cut the subject. What is outside makes it bigger.
- **Depth.** Something in front, something behind. Large letters can stand between the wall and the object.
- **Unequal on purpose.** Sizes follow importance. Three opening times are equal; three services almost never are.
- **Real contrast in size.** The biggest thing on a screen is often ten times the smallest, not twice.
- **Empty space has a job.** It isolates something or gives the eye a direction. Space left over because the content ran out looks unfinished, and a nearly empty page without one strong thing is bare, not calm.
- **Alignment you can feel.** Pick two or three vertical lines and hang everything on them. An odd layout needs a stricter grid than a normal one, or it only looks wrong.
- **Overlap needs a reason:** this is in front, this belongs to that. Never let something cross text that people must read.
- **Groups before boxes.** Space and alignment group things. A border, a shadow and a background on the same box say the same thing three times. Boxes inside boxes almost always mean the grouping is wrong.

## The whole way down

The page is one composition too. Look at it in `film.png`.

- **No two neighbours with the same skeleton.** If one screen has words left and picture right, the next one does something else, and not just the mirror image.
- **Rhythm.** Something big, something dense, something quiet. If every section has the same height and the same structure, the page has no middle.
- **The lower half is as good as the first screen.** Most generated pages get weaker as they go down, because the effort went into the top. Cut a section rather than leave a weak one.
- **Borders are decisions.** A straight line between two background colours is the default. Let the thing cross it, let the colour turn, let one shape become the next, or leave a pause.
- **Facts together.** Address, hours, sizes and terms belong in one dense, well-set block where people can find them.

## Screens for getting things done

Do not chase novelty in the controls. People look for search, save and back where they usually are. Variety comes from:

- **What the main view is.** Ask what the user compares or decides, then pick the form: a table, a day line, a floor plan, a queue, a map, a calendar, one sentence. "Four number tiles and two charts" is a habit, not an answer.
- **The first line.** Often a sentence with the answer ("Six orders are late, two of them today") does more than a row of tiles.
- **Distance and hands.** Read from two metres, or held in one hand? With gloves, in the sun, at four in the morning? That decides sizes, contrast and how many things fit.
- **Density.** Someone who uses it all day wants more per screen and less scrolling. Someone who comes once a month wants one step at a time.
- **State.** Empty, loading, error, late, too many, very long names, all done. These are the screens people remember, and "all done" is the one that nobody designs.
- **The same care.** A tool also has a subject, a voice and a picture: the oven, the ship, the ward. Quiet does not mean grey boxes.

## Phone

Start from the thumb and the first question. Reorder; do not only stack. A table can become one line per item with the number people came for at the end. A wide picture needs its own crop. Check 320px too.

## Tests

- Cover the logo. Whose page is it?
- Turn off colour. Is it still arranged differently from your last build?
- Read only the biggest things in order. Do they tell the story?
- Point at each box. What would be lost without it?
- Take any section out and put it into another site. If it fits there, it is filler.
