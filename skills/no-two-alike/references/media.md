# Pictures and where they come from

## Does it need a picture at all?

Ask what the visitor must **see** to decide or understand. Answer with one of these:

- *What it looks like* → a photo, or a rendered model.
- *How it works or fits* → a drawing, a cutaway, or 3D they can move.
- *How much, how many, when* → the data itself, drawn.
- *Nothing; the words are enough* → no picture. Set the type well, and let the letters move if something has to happen.

If a picture could be swapped for another without changing the text, it is decoration. Remove it.

## Where it comes from

Go down this list and stop at the first that works.

**1. Supplied by the user.** Ask once if they have photos, a logo file, CAD or a product to photograph. Real beats perfect.

**2. Download**, when the thing is ordinary, must look real, and is not the hero's identity: wood, concrete, plaster, sky and studio light, plants, furniture, tools, food, streets.

| Source | Good for | Licence |
|---|---|---|
| Poly Haven | Light (HDRI), textures, some models | CC0 |
| ambientCG | Textures | CC0 |
| Kenney, Quaternius | Simple game-style models | CC0 on most packs; check the pack |
| Smithsonian Open Access, The Met, Rijksmuseum | Scans, art, old prints | CC0 only where the item says so |
| Wikimedia Commons, Openverse | Specific real things and places | Different for each file |
| Unsplash, Pexels | General photos | Own licences: free use, no credit needed, not for resale |
| Sketchfab | Specific models | Different for each model: CC0 or CC-BY are usable, NC is not for business |

Rules: open the page of the exact item and read its licence. Save the source, author and licence in `CREDITS.md` as you download. Keep the file in the project; do not link to someone else's server. Never take images from a search result or another company's site. Do not show a stock room as the client's own room, or a stock face as their staff.

**3. Make it in code**, when the shape comes from rules or from data: diagrams, maps, patterns, charts, letters, simple solids, anything that must recolour, resize or react. SVG for lines and flat shapes, CSS for layers and simple light, canvas for many small things, Three.js geometry for regular solids. Stop when you notice you are drawing an organic thing (a face, a hand, an animal, a shoe) out of circles. That always looks like clip art.

**4. Model it in Blender**, when it is a specific object that has to look real, and it is made of turned, cut, bent or moulded parts: a lamp, a cup, a bottle, a tool, a device, packaging, furniture, a small building, bread. `scripts/blender/studio.py` does this without opening Blender. See [3d.md](3d.md).

**5. Generate an image or a model with AI**, when you have such a tool, the user is fine with it, and it is mood, texture or background, or a rough base to clean up. Not for the real product, real people, or anything shown as fact. Check hands, text, repeated patterns and symmetry. Generated models need cleaning in Blender before use.

**If none of them works,** change the design. A strong typographic page beats a weak picture.

## One world

Photos, line drawings and glossy 3D on the same page look like three websites. Give everything the same light direction and the same last pass. The last pass is what turns a picture that a program made into a picture that somebody made:

- **Grade** it: a tint in the shadows, another in the light, the contrast you want, a little grain. Do this to every picture, with the same settings.
- **Or print** it: halftone, two inks, dither, engraving, cut paper, blueprint. A treatment suits a page when the subject has a history with it (a fishmonger's price list, a railway poster, a lab report), when the pictures come from different sources, or when a model is good but not good enough to look real.

`scripts/blender/treat.py` does both, for renders and for photos. The inks and the paper come from the page's own colours:

```sh
python treat.py grade *.webp --to pictures --shadows "#16302c" --lights "#ffe7c2" --contrast 0.2
python treat.py print *.webp --to pictures --inks "#1d3f73,#f0533a" --paper "#f3ecdc" --screen dots --size 6
```

`--like other.webp` borrows the colours of another picture. The screens are dots (newspaper), lines (engraving), grain (stone print) and pixels. Halftone has itself become a habit of generated pages: use it when the subject was really printed that way.

## Icons

One set, one weight, drawn by a professional, in the text colour: Phosphor, Tabler, Lucide, Ionicons, Remix. Most lists are better without icons. Icons in coloured rounded squares above card headings are one of the clearest signs of a generated page. Draw your own only when the whole family belongs to the brand and you check it at real size.
