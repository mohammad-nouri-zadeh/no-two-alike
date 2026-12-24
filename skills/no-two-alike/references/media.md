# Pictures, 3D and where they come from

## Does it need a picture at all?

Ask what the visitor must **see** to decide or understand. Answer with one of these:

- *What it looks like* → a photo, or a rendered model.
- *How it works or fits* → a drawing, a cutaway, or 3D they can move.
- *How much, how many, when* → the data itself, drawn.
- *Nothing; the words are enough* → no picture. Set the type well.

If a picture could be swapped for another without changing the text, it is decoration. Remove it.

## Should it be 3D?

Use 3D when at least one is true:

1. The object has sides, parts or movement that matter: it folds, tilts, opens, stacks, comes apart.
2. The visitor chooses something and should see it change: colour, size, layout.
3. The place or the scale is the message, and moving through it explains it.
4. The page is an experience (portfolio, launch, game), and the scene *is* the idea, not a backdrop.
5. There is no photo of the object, and it does not exist yet or cannot be photographed.

Do not use 3D for a spinning abstract shape, a glass blob, floating icons, a globe because the company is "global", or particles behind text. Skip it on screens where people work.

**Then choose still or live.** Live 3D must earn its cost: around 170 KB of compressed script for Three.js with a model loader, battery, loading, and a fallback to maintain.

| You need | Make |
|---|---|
| One or a few angles | Blender still, exported as WebP or AVIF |
| A turn or an opening that follows the scroll | 24 to 60 rendered frames, or a short video, if file size allows; otherwise live |
| The visitor turns it, opens it, changes it | Live 3D with a GLB or with code |
| Depth only (layers moving past each other) | CSS transforms on flat layers |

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

**4. Model it in Blender**, when it is a specific object that has to look real, and it is made of turned, cut, bent or moulded parts: a lamp, a cup, a bottle, a tool, a device, packaging, furniture, a small building. `scripts/blender/studio.py` does this without opening Blender. See below.

**5. Generate an image or a model with AI**, when you have such a tool, the user is fine with it, and it is mood, texture or background, or a rough base to clean up. Not for the real product, real people, or anything shown as fact. Check hands, text, repeated patterns and symmetry. Generated models need cleaning in Blender before use.

**If none of them works,** change the design. A strong typographic page beats a weak picture.

Keep one world. Photos, line drawings and glossy 3D on the same page look like three websites. Give everything the same light direction and colour treatment.

## Blender without the window

```sh
pip install bpy          # bpy 5.3 needs Python 3.13; or use an installed Blender: blender -b -P my_object.py
python my_object.py
```

`studio.py` has `material`, `lathe`, `block`, `tube`, `soften`, `light`, `lamp`, `floor`, `wall`, `frame`, `still` and `glb`. Read the notes at the top of the file.

What makes a model look real, in order:

1. **Proportions.** Find real dimensions first. Write them down. Most fake-looking models are simply too thick.
2. **Silhouette.** Render it black on white. Can you still tell what it is?
3. **Edges.** Every real edge is slightly round and catches light. Use a bevel, always.
4. **How it is made.** Seams, a screw, a cable entry, a foot, the gap between two parts. Three such details do more than any texture.
5. **Material.** Differences in roughness matter more than colour. Metal and glass need something to reflect.
6. **Light.** One main direction. Let part of the object fall into shadow.
7. **Contact.** The shadow touches the object. Nothing floats.
8. **Camera.** 70 to 100mm for products. Come down to the height a person would see it from, and crop in.

Look at a quick render (400px, 16 samples) after each change, and at 100% before the final one. Hold that quick picture next to the brief and go through it word by word: if the brief says a round glass ball, a handsome flat dome is wrong. Only then order more frames. Count the time before you commit to many frames or colours: on a normal processor a full-size render takes minutes. If the total passes ten minutes and nobody asked for it, use fewer angles, or tell the user first. For soft bodies, faces, hands and cloth, say that it needs an artist, a scan or a photo.

If the shadow in a transparent picture stops at the edge of the image, render wider or fade the edge with a CSS mask.

## Live 3D on the page

- **Bundle Three.js** with your build tool, or `npx esbuild scene.js --bundle --minify --format=esm --outfile=scene.min.js`. The npm package has no minified build any more (checked with 0.188).
- **Compress:** `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp`, and load it with `MeshoptDecoder`. Aim for under 1 MB for one object, under 5 MB for a scene. Procedural Blender materials do not export: bake them, or use plain values.
- **Light it.** Metal and glass without an environment map turn black. `RoomEnvironment` is a fine start; a real HDRI is better.
- **Never show the raw renderer look.** Tone mapping, one main light, a contact shadow, and a colour treatment that matches the page.
- **Text stays HTML,** on top of or beside the canvas, so that it can be read, selected and translated. Pin a label to a part of the object when the label is about that part.
- **Poster first.** Show a still render at once, load the 3D after the text, swap when ready. The same still is the fallback for no WebGL, data saver and errors.
- **Give buttons as well as dragging** ("Tilt up", "Open"), so that it works with a keyboard and without guessing. Never capture the page scroll.
- **Rest.** Limit pixel ratio to 1.5 or 2. Render only when something changes. Stop when it is off the screen.
- **Reduced motion:** no camera flights; jump between still positions.
- **Test** on a phone-sized screen and with 3D switched off. Say plainly if you tested only on software rendering.

## Icons

One set, one weight, drawn by a professional, in the text colour: Phosphor, Tabler, Lucide, Ionicons, Remix. Most lists are better without icons. Icons in coloured rounded squares above card headings are one of the clearest signs of a generated page. Draw your own only when the whole family belongs to the brand and you check it at real size.
