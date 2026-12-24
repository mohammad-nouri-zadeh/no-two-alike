---
name: no-two-alike
description: Design and build web pages, landing pages, portfolios, product pages, dashboards, app screens and 3D web scenes that look made for one subject instead of AI-generated. Use it whenever you create, restyle or critique anything visual on the web, even if the user only says "make a site for X", and always when they say it looks like AI slop, generic, templated, boring, "the same as the others", or ask for something premium, creative or polished. Covers choosing fonts, varying layout, cutting small filler text, and deciding between photos, downloaded assets, code-drawn art, Blender models and live 3D.
license: MIT
---

# No two alike

AI pages look alike for one reason: every free choice falls to the most likely option. The most likely font, the headline at the top left, three equal cards, a small grey label over each heading. Each choice is fine alone. Together, on every page, they are the look people call slop.

Avoiding a list of bad things does not fix it, because the second most likely option is just as common. So this skill does three things: it takes ideas from the subject, it uses real chance to break your habits, and it checks the rendered page instead of trusting the plan.

The user's own words always win, including when they ask for something this skill warns about.

`<skill>` below is the folder that holds this file. Scripts need Node 20+. If a script cannot run, do its step by hand and say so.

## 1. Know the subject

Write down, in a few lines:

- **Who comes here, and what do they need to leave with?** One sentence.
- **The mode.** *Persuade* (they decide), *operate* (they get a task done), *read* (they understand something), *experience* (they are here for the thing itself). An app screen that behaves like a poster has failed, however good it looks.
- **Ten concrete things from this subject's world:** materials, tools, papers, signs, sounds, light, gestures, words only insiders use. "Craft" and "quality" are not things. "The chalk mark on a frame that is waiting for parts" is.
- **The page everyone makes for this,** and its obvious opposite. Both are out.
- **Your first clever idea.** Write it down too. It came first because it is the likely one, and another designer with the same facts gets it as well. Find two more from other lines of your list. Go back to the first only if it still wins against them.

If the project already has a design system, a brand or a DESIGN.md, that is the starting point. Changing one screen is not permission to redesign the rest.

## 2. Deal, then choose

You cannot be random on purpose: asked for something unusual, a model gives the same unusual thing each time. So let the script deal:

```sh
node <skill>/scripts/ledger.mjs deal --mode persuade
```

It gives three hands of nine cards (opening, menu, headline position, main action, page flow, ground, type voice, pictures, ending). It leaves out the usual habits and what you used in your last builds. Take the hand that suits the subject best. Swap up to three cards (all of them are in [data/cards.json](data/cards.json)) when the brief gives a reason; "it feels safer" is not one. For *operate* screens, keep controls where people expect them and spend the freedom on how the main information is shown.

Then name **one signature**: the thing a visitor would describe to a friend. It must come from your ten things and must not work for another business. Everything else stays quiet around it.

Read [references/layout.md](references/layout.md) for how to compose from the cards.

## 3. Choose type by looking

Read [references/type.md](references/type.md). In short: describe the voice, let the script find candidates, set the real headline in five or six of them, look at the picture, choose.

```sh
node <skill>/scripts/fonts.mjs find  --class "Sans/Grotesque" --feel "Rugged,Sincere"
node <skill>/scripts/fonts.mjs proof --words "The real headline" --fonts "A,B,C,D"
```

## 4. Decide what the pictures are

Read [references/media.md](references/media.md) before you draw, download, model or import anything. The order is: what the user supplied, a licensed photo, code, a Blender model, a generated image. Use live 3D only when turning, opening or changing the object tells the visitor something a picture cannot.

A page about a physical thing must show the thing. Do not stand in for it with gradients, icons or an empty grey box.

## 5. Write the words first

Read [references/words.md](references/words.md). Write the real text before the layout, then delete every line that nobody would miss. Most slop is small text: labels above headings, captions that repeat the picture, status chips, version numbers, coordinates, "scroll" hints. If a line matters, set it at a readable size. If it does not, remove it. There is no third option where it becomes 11px grey.

## 6. Plan, and test the plan

Save `plan.json` next to the work (put it in `.gitignore` if the user does not want it):

```json
{
  "name": "short name of this build",
  "opening": "trade-document", "nav": "at-the-end", "headline": "on-the-thing", "action": "in-each-row",
  "flow": "day-order", "ground": "mid-tone", "voice": "slab", "media": "drawing", "ending": "practical-facts",
  "fonts": ["Family One"],
  "signature": "one sentence"
}
```

A value is a card id, or `"own: …"` for your own idea. Then:

```sh
node <skill>/scripts/ledger.mjs check plan.json
```

If it says TOO CLOSE, change the plan, not the wording. Then ask yourself: with the logo swapped, could this page belong to a competitor? If yes, the idea is still too thin.

## 7. Build

- Set colours, sizes and spacing as tokens before components. Take colours from the subject's materials and light. Give each strong colour one job.
- Use few text sizes, far apart. Body text 16px or more, nothing under 14px except legal text and dense tables, and never under 12px.
- Decide by meaning what is big. Two neighbours of equal size say "these matter equally". Is that true?
- Design the phone version as its own composition, not as the desktop in one column.
- For movement, read [references/motion.md](references/motion.md). One moment that means something, and answers to what people do. No fade-up on every section.
- Real names, prices and dates come from the user. Mark invented ones as samples in your reply, and never invent reviews, client logos, awards or numbers that prove something.
- Keyboard use, visible focus, contrast, alt text and reduced motion are part of the build, not a later pass.

## 8. Look, for real

```sh
node <skill>/scripts/look.mjs index.html --out look
```

It photographs desktop, phone and scrolled views and measures small text, loose scraps, labels above headings, equal boxes, contrast, sideways scrolling, missing fonts and more. Fix every `[fix]`. Judge every `[look]`. A page with states needs a run for each one that matters (`index.html?state=empty`, busy, error, finished), and `--sizes 1024x768,820x1180` for screens that live on a tablet. In `desktop-full.png` a fixed bar shows in the middle of the page and pinned sections look empty; that is how full-page pictures work, not a bug. The step pictures show where it really sits.

Then **open the pictures**. The script cannot see ugly. Ask in this order:

1. `squint.png`: is there one clear subject, or an even grey spread?
2. Does the first screen say what this is, without reading small text?
3. What would the user pin a note on and call "AI slop"? Name three things honestly, and fix them.
4. Is anything broken: overlaps, cut words, a bump in a curve, an object floating over its shadow, a control you cannot read on its background?
5. Does the phone view look designed?
6. Read the brief again next to the pictures. Is every fact there, and does the thing look the way it was described?

Repeat until a round finds nothing serious. Expect two or three rounds.

## 9. Remember it

```sh
node <skill>/scripts/ledger.mjs add plan.json --look look/look.json
```

This stores the plan and the measured positions in one local file (`~/.no-two-alike/ledger.json`), so the next build starts somewhere else. Skip it if the user says no, or for small edits to an existing page.

When the user comments on a design, read [references/feedback.md](references/feedback.md) first.

## Tell the user

A few plain sentences: the idea and where it came from, what is invented or placeholder, what you could not test, and where outside assets came from with their licences.
