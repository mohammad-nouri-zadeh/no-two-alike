# No two alike

A design skill for coding agents. It makes web pages that look made for one subject, and that do not look like the last page the agent made.

AI pages look alike because every free choice falls to the most likely option: the most likely font, the headline at the top left, three equal cards, a small grey label over each heading. A list of forbidden things does not fix that, because the second most likely option is just as common. This skill does something else:

1. **It takes ideas from the subject.** Ten concrete things from that world come before any layout.
2. **It uses real chance.** A script deals cards for the opening, menu, headline position, main button, page flow, ground, type, pictures and ending. It leaves out the usual habits and what your last builds used.
3. **It measures the rendered page.** A second script opens the page in a browser and reports small filler text, labels above headings, equal boxes, weak contrast, sideways scrolling and more.

## With and without

Same brief, same model, same plain request: *"Make the web page described in brief.md."* Nobody asked for good design. The only difference is whether the skill was there. Each page is the first and only try, and none was edited by hand. The shops and the lamp are made up.

| Without the skill | With the skill |
|---|---|
| **A bicycle repair shop** ([brief](examples/briefs/bike.md)) | |
| [![Cream page, headline top left, a price table and boxes](pictures/everyday-bike-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/bike/without/) | [![A drawn bicycle with a repair tag tied to its handlebar, where you tick what is broken](pictures/everyday-bike-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/bike/with/) |
| **A screen for two bakers at 4 in the morning** ([brief](examples/briefs/bakery.md)) | |
| [![Dark dashboard with rounded panels](pictures/everyday-bakery-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/bakery/without/?time=05:24) | [![Two oven shapes that empty as the bake runs out, with very large numbers](pictures/everyday-bakery-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/bakery/with/?now=05:24&demo=mid) |
| **A small table lamp** ([brief](examples/briefs/lamp.md)) | |
| [![Dark page, serif headline on the left, lamp in a panel on the right](pictures/everyday-lamp-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/lamp/without/) | [![Full-screen evening scene with the lamp, a slider that tilts it, and the headline at the bottom right](pictures/everyday-lamp-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/everyday/lamp/with/) |

Click a picture to open the working page. Phone pictures are in [pictures](pictures).

The skill costs time. The bicycle and bakery pages used about 120,000 tokens with it and about 80,000 without, and took 4 to 8 minutes instead of half a minute to 4. The lamp took 160,000 tokens and 33 minutes, against 81,000 and about one minute, because the skill sent the agent to Blender to model it. It is also the weakest of the three: the brief asks for a round glass head and the model has a flat dome. The skill now tells the agent to hold the first test picture against the brief.

### When you already push for quality

We also ran the same briefs with a stronger model and a stronger request: *"Make it as well designed as you can."* The message also mentioned that Blender was installed. Here the pages without the skill were very good too, and the two bicycle pages even came to the same idea.

| Without the skill | With the skill |
|---|---|
| [![](pictures/pushed-bike-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/bike/without/) | [![](pictures/pushed-bike-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/bike/with/) |
| [![](pictures/pushed-bakery-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/bakery/without/) | [![](pictures/pushed-bakery-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/bakery/with/?now=04:20) |
| [![](pictures/pushed-lamp-without.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/lamp/without/) | [![](pictures/pushed-lamp-with.webp)](https://mohammad-nouri-zadeh.github.io/no-two-alike/examples/pushed/lamp/with/) |

So the skill matters most for everyday requests. With a strong model and a careful request it changes the layout and the habits more than the level. The bicycle pair is why step 1 now asks for two more ideas after the first clever one.

Three briefs, one try each, is a demonstration and not a study. Judge with your own eyes, and on your own brief.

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

It needs Node 20 or newer. The page check needs Playwright (`npm i -D playwright && npx playwright install chromium`). Modelling objects needs Blender, or `pip install bpy`. Everything else works without them. It was tested on Linux.

## What is inside

| File | What it answers |
|---|---|
| [SKILL.md](skills/no-two-alike/SKILL.md) | The nine steps |
| [layout.md](skills/no-two-alike/references/layout.md) | How to stop putting things in the same place |
| [type.md](skills/no-two-alike/references/type.md) | How to choose a font: describe the voice, search, set the real headline in several, look, choose |
| [words.md](skills/no-two-alike/references/words.md) | Which text to delete, and why most small text goes |
| [media.md](skills/no-two-alike/references/media.md) | When to use a photo, a download, code, Blender, a generated image or live 3D, and how to do each |
| [motion.md](skills/no-two-alike/references/motion.md) | What may move, and when nothing should |
| [feedback.md](skills/no-two-alike/references/feedback.md) | What people mean by "it feels cheap" or "too much" |

Four scripts do what a model cannot do in its head:

```sh
node scripts/ledger.mjs deal --mode persuade     # three random hands, without your habits
node scripts/fonts.mjs find --class "Slab/Humanist" --feel "Rugged,Sincere"
node scripts/look.mjs index.html                  # photographs and measures the page
python my_object.py                               # uses scripts/blender/studio.py, no Blender window
```

The ledger of past builds is one file on your computer, `~/.no-two-alike/ledger.json`. Nothing is sent anywhere.

## Limits

- It cannot make a weak idea good. It makes the easy, common one harder to reach.
- The page check finds measurable problems. A clean report does not mean the page is beautiful.
- Pages take longer and use more tokens.
- People, hands, cloth and animals still need a photo, a scan or an artist.

## Credits and licence

MIT. The ideas this builds on, with their authors, are in [CREDITS.md](CREDITS.md). Fonts in the examples are under the SIL Open Font License, with the licence next to each font.
