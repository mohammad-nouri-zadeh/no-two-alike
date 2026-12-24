---
name: no-two-alike
description: Design and build web pages, landing pages, portfolios, product pages, dashboards, app screens, scroll stories and 3D web scenes that look made for one subject instead of AI-generated. Use it whenever you create, restyle, animate or critique anything visual on the web, even if the user only says "make a site for X", and always when they say it looks like AI slop, generic, templated, flat, boring, "the same as the others", or ask for something premium, creative, award-winning or polished. Covers finding one strong idea, movement and scroll, choosing fonts, varying layout, cutting small filler text, deciding between photos, downloaded assets, code-drawn art, Blender models and live 3D, and judging the result honestly.
license: MIT
---

# No two alike

AI pages look alike because every free choice falls to the most likely option: the most likely font, the headline at the top left, three equal cards, a small grey label over each heading. Avoiding a list of these does not help, because the second most likely option is just as common. The purple gradient became the cream page with a serif headline, one word in italics and a clay accent. That became the near-black page with one orange light, and that became the ticket, the receipt and the blueprint with tiny monospace labels. None of them is wrong. Wrong is giving the same answer to different subjects: cream and orange are right for cork.

They also feel dead, because they are planned as a stack of sections and nobody looks at what happens between them.

So this skill takes its idea from the subject, uses real chance to break your habits, makes one thing happen that is worth showing to a friend, and judges the rendered page instead of the plan.

The user's own words always win, including when they ask for something this skill warns about.

`<skill>` below is the folder that holds this file. Scripts need Node 20+. If a script cannot run, do its step by hand and say so. Read each reference when you reach its step, not all at the start.

## How far to go

| | Everyday | Showpiece |
|---|---|---|
| When | A normal request for a page or a screen, or a restyle | They say premium, creative, award, launch, portfolio, experience, or "as good as you can" |
| The moment (step 3) | One, with the cheapest technique that does it justice | One large one, and a thread through the whole page. If the subject has a body: a rendered scene, a sequence or live 3D |
| First screens | Two, sketched as text | Three, built roughly and compared as pictures |
| Critic (step 10) | One round, and fix the three worst things | At least two rounds, until nothing expensive is left |

A showpiece does not have more sections. It has four to six screens, and every one of them is finished.

---

## Think

### 1. Know the subject

Write down, in a few lines:

- **Who comes here, and what do they need to leave with?** One sentence.
- **The mode.** *Persuade* (they decide), *operate* (they get a task done), *read* (they understand something), *experience* (they are here for the thing itself). An app screen that behaves like a poster has failed, however good it looks.
- **The facts.** Every number, name, time and condition in the brief. All of them will be on the page.
- **Ten concrete things from this subject's world:** materials, tools, papers, signs, sounds, light, gestures, words only insiders use. "Craft" and "quality" are not things. "The chalk mark on a frame that is waiting for parts" is.
- **Five verbs** for what the thing does or what is done to it: proofs, tilts, docks, trues, dries.
- **The page everyone makes for this,** and its obvious opposite. Both are out.
- **Your first clever idea.** It came first because it is the likely one, and another designer with the same facts gets it too. Find two more from other lines of your list. Go back to the first only if it still wins against them.

If the project already has a design system, a brand or a DESIGN.md, that is the starting point. Changing one screen is not permission to redesign the rest.

### 2. Deal, then choose

You cannot be random on purpose: asked for something unusual, a model gives the same unusual thing each time. So let the script deal:

```sh
node <skill>/scripts/ledger.mjs deal --mode persuade
```

It gives three hands of ten cards (opening, menu, headline position, main action, movement, page flow, ground, type voice, pictures, ending), without the usual habits and without what you used in your last builds. Chance also names one hand: work out how this subject would look with it before you judge it. Swap up to three cards (all of them are in [data/cards.json](data/cards.json)) when the brief gives a reason. "It feels safer" is not one. The headline is the card you will want to swap for the top left without noticing, and it is the one people recognise first. Outside *operate* screens at most one page in three has it at the top, and the script checks that in the plan and in the picture. For *operate* screens, keep controls where people expect them and spend the freedom on how the main information is shown.

Read [references/layout.md](references/layout.md) for how to compose from the cards.

### 3. Find the moment and the thread

Read [references/moment.md](references/moment.md). Write two sentences:

- **The moment:** what happens, who makes it happen, and what the visitor knows afterwards. The verb must belong to the subject.
- **The thread:** what is there on the first screen, still there on the last, and changed on the way.

Then draw the storyboard: one line per screen, for desktop and phone. Everything else on the page stays quiet around the moment.

On an *operate* screen the moment is the one thing this screen shows better than any other tool could: draw the real things in their present state instead of writing it into cards. It moves only when something has changed.

### 4. Write the words

Read [references/words.md](references/words.md). Write the real text before the layout, then delete every line that nobody would miss. Most slop is small text: labels above headings, captions that repeat the picture, chips, version numbers, coordinates, "scroll" hints. If a line matters, set it at a readable size. If it does not, remove it. There is no third option where it becomes 11px grey.

## Decide

### 5. Choose type by looking

Read [references/type.md](references/type.md). Describe the voice, let the script find candidates, set the real headline in six of them, open the picture, choose.

```sh
node <skill>/scripts/fonts.mjs find  --class "Sans/Grotesque" --feel "Rugged,Sincere"
node <skill>/scripts/fonts.mjs proof --words "The real headline" --fonts "A,B,C,D,E,F"
node <skill>/scripts/fonts.mjs get   --fonts "C"        # woff2 files, CSS and licence into fonts/
```

### 6. Decide what the pictures are

Read [references/media.md](references/media.md) before you draw, download, model or import anything. The order is: what the user supplied, a licensed photo, code, a Blender model, a generated image. If it will be 3D, still or live, read [references/3d.md](references/3d.md).

A page about a physical thing must show the thing. Do not stand in for it with gradients, icons or an empty grey box.

### 7. Write the plan down, and test it

Save `plan.json` next to the work (put it in `.gitignore` if the user does not want it):

```json
{
  "name": "short name of this build", "mode": "persuade",
  "opening": "mid-action", "nav": "along-the-thread", "headline": "both-sides", "action": "plain-contact",
  "movement": "put-right", "flow": "one-scene", "ground": "mid-tone", "voice": "slab", "media": "drawing", "ending": "practical-facts",
  "fonts": ["Family One"],
  "moment": "one sentence", "thread": "one sentence",
  "facts": ["€140", "24 cm", "0382 000 000"]
}
```

A value is a card id, or `"own: …"` for your own idea, in three fields at most. Then:

```sh
node <skill>/scripts/ledger.mjs check plan.json
```

If it says TOO CLOSE or TOO USUAL, change the plan, not the wording. Then ask yourself: with the logo swapped, could this page belong to a competitor? If yes, the idea is still too thin.

## Make

### 8. Build the hardest part first

- **Start with the moment,** alone, with the real object and rough light: first its stops as still pictures, then the movement between them. If it does not work now, no amount of layout will save it, and you still have time for another idea. For movement read [references/motion.md](references/motion.md); `scripts/page/` has the plumbing for scroll, springs, dials, rendered frames and moving letters, so spend your time on the picture. For objects and light read [references/3d.md](references/3d.md).
- **For a showpiece, build three first screens** that differ in kind, not in colour. Rough is fine, but use the real headline, the real font and a real picture. Put them side by side (`look.mjs --compare a.html b.html c.html`) and keep the one that you would still remember tomorrow.
- Set colours, sizes and spacing as tokens before components. Take colours from the subject's materials and light. Give each strong colour one job.
- Use few text sizes, far apart. Body text 16px or more, nothing under 14px except legal text and dense tables, and never under 12px.
- Decide by meaning what is big. Two neighbours of equal size say "these matter equally". Is that true?
- Design the phone version as its own composition, not as the desktop in one column.
- Real names, prices and dates come from the user. Mark invented ones as samples in your reply, and never invent reviews, client logos, awards or numbers that prove something.
- Keyboard use, visible focus, contrast, alt text and reduced motion are part of the build, not a later pass.

### 9. Look, for real

```sh
node <skill>/scripts/look.mjs index.html --plan plan.json --out look
```

It photographs desktop, phone and the whole way down the page, and measures small text, loose scraps, equal boxes, contrast, sideways scrolling, missing fonts, missing facts, what moves, and what is unfinished. Fix every `[fix]`. Judge every `[look]`. Photograph each state that matters as well (`--do "click text=Order"`, or `index.html?state=empty`).

Then **open the pictures**. The script cannot see ugly. Ask in this order:

1. `mute.png`: the first screen without its words. Could a stranger still tell whose page this is? If only boxes and lines are left, the idea lives in the text, and the page will look like all others. Go back to step 3 and put the thing itself there.
2. `squint.png`: is there one clear subject, or an even grey spread?
3. The first screen: does it say what this is, without reading small text?
4. `film.png`: at every stop, is this a picture you would keep? Does something carry on from each screen to the next? Does something *happen*? Which screens are only filler?
5. `film-phone.png`: designed, or squeezed?
6. At full size, and once more after pressing the main controls (`--do`): overlaps, cut words, something pushed out of the screen, a bump in a curve, an object floating over its shadow, a control you cannot read on its background, a picture that looks raw?
7. The brief again, next to the pictures: is every fact there, and does the thing look the way it was described? If the brief says a round glass ball, a handsome dome is wrong.

Run `node <skill>/scripts/ledger.mjs check plan.json --look look/look.json` after the first round, while the layout can still move: it compares what the browser measured with your earlier builds.

Repeat until a round finds nothing serious. Expect two or three rounds.

## Judge

### 10. Cold eyes

Read [references/jury.md](references/jury.md). Get four scores and the three things that cost the most points: from another agent that sees only the brief and the pictures, or from yourself with the code closed. Fix the most expensive one first, properly, and look again. If something expensive is left that you cannot fix, tell the user what and why.

### 11. Finish

Read [references/finish.md](references/finish.md) and go through it: the first second, every state, every size, the share picture, the page without scripts and without movement. This is the difference between a good design and a finished site.

### 12. Remember it, and tell the user

```sh
node <skill>/scripts/ledger.mjs check plan.json --look look/look.json   # once more, with the finished page
node <skill>/scripts/ledger.mjs add   plan.json --look look/look.json
```

This stores the plan, the measured positions and a tiny thumbnail in one local file (`~/.no-two-alike/ledger.json`), so the next build starts somewhere else. Skip it if the user says no, or for small edits to an existing page.

Tell the user in a few plain sentences: the idea and where it came from, what is invented or a placeholder, what you could not test, and where outside assets came from with their licences.

When the user comments on a design, read [references/feedback.md](references/feedback.md) first.
