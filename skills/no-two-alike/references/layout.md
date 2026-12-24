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

- **One dominant.** Something takes at least half of the attention. Check it in the squint picture.
- **Use the edges.** Let the subject be cut by the frame. A thing that floats whole in the middle with equal space all round looks like a stock icon.
- **Unequal on purpose.** Sizes follow importance. Three opening times are equal; three services almost never are.
- **Empty space has a job.** It isolates something or gives the eye a direction. Space left over because the content ran out looks unfinished.
- **Alignment you can feel.** Pick two or three vertical lines and hang everything on them. An odd layout needs a stricter grid than a normal one, or it only looks wrong.
- **Overlap needs a reason:** this is in front, this belongs to that. Never let something cross text.
- **Groups before boxes.** Space and alignment group things. A border, a shadow and a background on the same box is saying the same thing three times. Boxes inside boxes almost always mean the grouping is wrong.
- **Rhythm.** Something big, something dense, something quiet. If each section has the same height and structure, the page has no middle.

## Screens for getting things done

Do not chase novelty in the controls. People look for search, save and back where they usually are. Variety comes from:

- **What the main view is.** Ask what the user compares or decides, then pick the form: a table, a day line, a floor plan, a queue, a map, a calendar, one sentence. "Four number tiles and two charts" is a habit, not an answer.
- **The first line.** Often a sentence with the answer ("Six orders are late, two of them today") does more than a row of tiles.
- **Density.** Someone who uses it all day wants more per screen and less scrolling. Someone who comes once a month wants one step at a time.
- **State.** Empty, loading, error, too many, very long names. These are the screens people remember.

## Phone

Start from the thumb and the first question. Reorder; do not only stack. A table can become one line per item with the number people came for at the end. A wide picture needs its own crop. Check 320px too.

## Tests

- Cover the logo. Whose page is it?
- Turn off colour. Is it still arranged differently from your last build?
- Read only the biggest things in order. Do they tell the story?
- Point at each box. What would be lost without it?
