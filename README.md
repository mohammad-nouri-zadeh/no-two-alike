# No two alike

A design skill for coding agents. It makes web pages that look made for one subject, and that do not look like the last page the agent made.

AI pages look alike because every free choice falls to the most likely option: the most likely font, the headline at the top left, three equal cards, a small grey label over each heading. A list of forbidden things does not fix that, because the second most likely option is just as common. This skill does something else:

1. **It takes ideas from the subject.** Ten concrete things from that world come before any layout, and then one moment: something that happens on the page and that a visitor would show to a friend.
2. **It uses real chance.** A script deals cards for the opening, menu, headline position, main button, page flow, ground, type, pictures and ending. It leaves out the usual habits and what your last builds used, and it refuses a headline at the top on more than one page in three.
3. **It measures the rendered page.** A second script opens the page in a browser and reports small filler text, labels above headings, equal boxes, weak contrast, sideways scrolling, what moves and what does not. It also photographs the first screen without its words: if only boxes are left, the idea is not in the picture yet.

## With and without

The same three briefs with a plain request: *"Make the web page described in brief.md."* Nobody asked for good design. The pages on the left were made without the skill. The pages on the right were built with version 2 of it. The bakery got its share picture and tags afterwards. The shops and the lamp are made up.

| Without the skill | With the skill |
|---|---|
| **A bicycle repair shop** ([brief](examples/briefs/bike.md)) | |
| [![Cream page, headline top left, a price table and boxes](pictures/everyday-bike-without.webp)](examples/everyday/bike/without) | [![A whole bicycle at a blue rail, with the price of each repair on the part it mends](pictures/everyday-bike-with.webp)](examples/everyday/bike/with) |
| **A screen for two bakers at 4 in the morning** ([brief](examples/briefs/bakery.md)) | |
| [![Dark dashboard with rounded panels](pictures/everyday-bakery-without.webp)](examples/everyday/bakery/without) | [![Two ovens with the bread drawn in them, browning as the minutes pass, above the whole morning as two lanes](pictures/everyday-bakery-with.webp)](examples/everyday/bakery/with) |
| **A small table lamp** ([brief](examples/briefs/lamp.md)) | |
| [![Dark page, serif headline on the left, lamp in a panel on the right](pictures/everyday-lamp-without.webp)](examples/everyday/lamp/without) | [![Full-screen evening scene with a lamp that you drag to tilt its light](pictures/everyday-lamp-with.webp)](examples/everyday/lamp/with) |

Click a picture for the page's code. To use the pages, download the repository, run `npx serve examples` in it and open the address it prints. For the bakery at half past four in the morning, add `?now=04:30` to the page with the skill and load the ovens yourself. For the one without, add `?time=05:24`. Phone pictures are in [pictures](pictures).

The skill costs time. With version 1 the bicycle and bakery pages used about 120,000 tokens, against about 80,000 without it. The lamp used 160,000 and took 33 minutes, against about one minute without, because the skill sent the agent to Blender to model it. Version 2 looks more often and was not measured, so expect it to cost more.

The lamp is what the extra looking was for. In version 1 it came out with a flat dome, although the brief asks for a round glass head. Now it is round.

**What is still wrong with them.** All three pages have their headline at the top, which is the habit this skill is meant to break. On a tool like the bakery screen that can be right. On the other two it is not. The script now allows it on one page in three at most, but these pages were made before it did. Nothing moves while you scroll the bicycle and lamp pages, and the bakery still has more rounded boxes than it needs.

### When you already push for quality

This comparison was made with version 1 and has not been repeated. We ran the same briefs with a stronger model and a stronger request: *"Make it as well designed as you can."* The message also mentioned that Blender was installed. Here the pages without the skill were very good too, and the two bicycle pages even came to the same idea.

| Without the skill | With the skill |
|---|---|
| [![](pictures/pushed-bike-without.webp)](examples/pushed/bike/without) | [![](pictures/pushed-bike-with.webp)](examples/pushed/bike/with) |
| [![](pictures/pushed-bakery-without.webp)](examples/pushed/bakery/without) | [![](pictures/pushed-bakery-with.webp)](examples/pushed/bakery/with) |
| [![](pictures/pushed-lamp-without.webp)](examples/pushed/lamp/without) | [![](pictures/pushed-lamp-with.webp)](examples/pushed/lamp/with) |

So the skill matters most for everyday requests. With a strong model and a careful request it changes the layout and the habits more than the level. The bicycle pair is why step 1 now asks for two more ideas after the first clever one.

Three briefs are a demonstration and not a study. Judge with your own eyes, and on your own brief.

## Install

With the [skills](https://www.npmjs.com/package/skills) command, for Claude Code, Codex, Cursor and others:

```sh
npx skills add mohammad-nouri-zadeh/no-two-alike
```

As a Claude Code plugin:

```
/plugin marketplace add mohammad-nouri-zadeh/no-two-alike
/plugin install no-two-alike@momo-skills
```

Or copy `skills/no-two-alike` into your agent's skills folder. Then ask for a page as usual, or say "use no-two-alike".

It needs Node 20 or newer. The page check needs Playwright (`npm i -D playwright && npx playwright install chromium`). Modelling objects needs Blender, or `pip install bpy pillow`. The last pass on pictures needs `pip install pillow numpy`. Everything else works without them. It was tested on Linux.

## What is inside

| File | What it answers |
|---|---|
| [SKILL.md](skills/no-two-alike/SKILL.md) | The twelve steps |
| [moment.md](skills/no-two-alike/references/moment.md) | How to find the one thing that happens on the page, and what runs through it |
| [layout.md](skills/no-two-alike/references/layout.md) | How to stop putting things in the same place |
| [type.md](skills/no-two-alike/references/type.md) | How to choose a font: describe the voice, search, set the real headline in several, look, choose |
| [words.md](skills/no-two-alike/references/words.md) | Which text to delete, and why most small text goes |
| [media.md](skills/no-two-alike/references/media.md) | When to use a photo, a download, code, Blender, a generated image or live 3D, and how to do each |
| [3d.md](skills/no-two-alike/references/3d.md) | Objects, surfaces, light and camera, still or live |
| [motion.md](skills/no-two-alike/references/motion.md) | What may move, and when nothing should |
| [jury.md](skills/no-two-alike/references/jury.md) | How to judge the page as if somebody else had made it |
| [finish.md](skills/no-two-alike/references/finish.md) | The last pass: every state, every size, the share picture |
| [feedback.md](skills/no-two-alike/references/feedback.md) | What people mean by "it feels cheap" or "too much" |

These scripts do what a model cannot do in its head:

```sh
node scripts/ledger.mjs deal --mode persuade     # three random hands, without your habits
node scripts/fonts.mjs find --class "Slab/Humanist" --feel "Rugged,Sincere"
node scripts/look.mjs index.html                  # photographs and measures the page
python my_object.py                               # uses scripts/blender/studio.py, no Blender window
python scripts/blender/treat.py grade *.webp      # one light and one grain for pictures from different places
```

`scripts/page/motion.js` is a small file for your page: scroll, springs, dials and rendered frames, without a build step.

The ledger of past builds is one file on your computer, `~/.no-two-alike/ledger.json`. Nothing is sent anywhere.

## Limits

- It cannot make a weak idea good. It makes the easy, common one harder to reach.
- The page check finds measurable problems. A clean report does not mean the page is beautiful.
- Pages take longer and use more tokens.
- The Blender studio made the lamp above. It has not been tried on many machines yet.
- People, hands, cloth and animals still need a photo, a scan or an artist.

## Credits and licence

MIT. The ideas this builds on, with their authors, are in [CREDITS.md](CREDITS.md). Fonts in the examples are under the SIL Open Font License, with the licence next to each font.
