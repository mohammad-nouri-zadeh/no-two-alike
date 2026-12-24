# Choosing type

A font is chosen for what it does with these words, at these sizes, in these languages. Its name tells you nothing, so look at it.

## 1. Say what the voice is

Use the ten things from the subject. What lettering already lives there? A bakery has price signs and flour sacks. A ferry has timetables and hull numbers. A law office has numbered paragraphs. You are looking for the *kind* of letter, not a costume: a boat page does not need a nautical font.

Then write three words for how it speaks, such as "dry, exact, a bit old", and one for what it must not be.

## 2. List the hard demands

They remove most candidates before taste comes in:

- **Languages.** Every accent and script the content uses. "Perché", "Škoda", "Nguyễn", or Persian, need real glyphs, not a fallback in the middle of a word. For two scripts, find a family that has both, or two with the same colour and apparent size on the page.
- **Figures.** Prices, times and tables need tabular figures (`font-variant-numeric: tabular-nums`). Check that 1, 7 and 0 look right large.
- **Smallest real size.** Small text wants a tall x-height, open shapes, low contrast and loose spacing. If I, l and 1 look alike, do not use it for codes.
- **Range.** Do you need width, optical size or italics? One variable font with a width axis can do the job of two families.
- **Weight on the wire.** Usually one or two files, under about 150 KB in total.

## 3. Find candidates

```sh
node <skill>/scripts/fonts.mjs classes
node <skill>/scripts/fonts.mjs find --class "Slab/Humanist" --feel "Rugged,Sincere" --not "Childlike"
node <skill>/scripts/fonts.mjs find --class "Sans/Grotesque" --feel "Loud" --axis wdth
node <skill>/scripts/fonts.mjs find --feel "Calm" --script persian
```

It uses the scores Google Fonts publishes for feeling, class and drawing quality. It skips badly drawn fonts, the ones models always reach for, and the ones in your last twelve builds. From the fonts that fit well it draws a few by chance, so that the same subject does not always get the same font. A score is a hint, not a verdict. Run it again if nothing speaks to you, and try a second class: the right voice is often next to the one you first thought of.

Other good places: Fontshare, Velvetyne, Collletttivo, The League of Moveable Type, and foundries' free cuts. Read each licence: free to download does not always mean free to use on a client's site.

From voice card to class (always add `--feel` too, or the list is hardly ranked):

| Card | Ask for |
|---|---|
| plain-grotesque | `Sans/Grotesque`, `Sans/Neo Grotesque` |
| humanist-sans | `Sans/Humanist` |
| condensed, wide | `Sans/Grotesque` with `--axis wdth` |
| slab | `Slab/Clarendon`, `Slab/Humanist`, `Slab/Geometric` |
| book-serif | `Serif/Old Style Garalde`, `Serif/Transitional`, `Serif/Scotch`, `Serif/Humanist Venetian` |
| rounded | `Sans/Rounded` |
| superellipse | `Sans/Superellipse` |
| glyphic | `Sans/Glyphic` |
| lettering | `Script/Informal`, `Script/Upright Script`, `Theme/Brush` |

## 4. Look at the real words

```sh
node <skill>/scripts/fonts.mjs proof --words "The real headline" --text "A real sentence with €19.50 and 07:30" --fonts "A,B,C,D,E,F" --out proof.png
```

Each block shows the headline in normal and bold, in its narrowest and widest cut if it has one, and the sentence at 18 and 14px. If normal and bold look the same, the family has only one weight. Judge the picture, not the name:

- Is the word shape good? Some headlines are ugly in a good font because of two letters in them. Try another font, or another word.
- Does one letter carry character (a, g, R, y, 2)? Then set it large and leave everything else plain.
- Is the texture of the paragraph even? Dark spots and holes tire the reader.
- Could you tell it from the default sans at arm's length? If not, and it was meant to have a voice, keep looking.

## 5. Pair, or don't

One family is often enough. Add a second only when it has a different job, such as signs and reading. Then make them clearly different in structure but close in x-height. Two similar sans-serifs look like a mistake. A headline in a thin elegant serif over a neutral sans is the most used pairing in generated pages; use it only if the brief points there.

A monospace is for code and for columns that must line up. It does not make something look technical.

## 6. Set it well

- Three or four sizes on a normal page, at least 1.3 times apart. Large type gets tighter line spacing (0.95 to 1.1) and slightly tighter letters; small type gets more of both.
- Lines of 45 to 75 characters. `text-wrap: balance` for headings, `pretty` for paragraphs.
- Weight before size, size before colour. If you need all three, the hierarchy is unclear.
- Do not set one word of a headline in another colour or in italics for effect. Do not letter-space capitals as labels.
- Break a headline where a person would breathe, and check the break at every width.
- Very large type is a picture. Set it by eye: tighten it, check the pairs that gape (To, Av, r,), let a comma or a quote hang outside the edge.
- Bring it home with `fonts.mjs get --fonts "Name"`. It saves the `woff2` files, the licence and a `fonts.css` with a stand-in of the same measure, so that the page does not jump while the font loads. Ask only for the weights you use (`--weights 400,700`), or for the range of a variable font.

## When a plain font is right

For a tool that people use all day, the system font or a quiet sans-serif is a good choice, not a failure. Apple's SF is licensed for use on Apple's platforms: call it with `-apple-system` or `system-ui`, never ship the file. If the user wants that feeling elsewhere, a neutral grotesque is the honest substitute. Then put the character somewhere else: the data, the icons, one gesture.
