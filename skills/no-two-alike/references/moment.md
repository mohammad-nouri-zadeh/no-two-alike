# The moment

A page that is only well arranged is a good poster: people nod and forget it. What they remember, and show to someone else, is one thing that *happens*. Plan it before the sections, because the sections grow out of it.

It does not have to be heavy. Of the Awwwards winners of December 2026, those with 3D scored on average the same as those without. What the best ones share is that the visitor does the subject's own act: draws a zero for a school without grades, drags across a building plan and sees its mistakes, turns the hours of a clock that lights the room.

## Find it

Answer these with the subject's own verbs:

- **What does the thing do, or what is done to it?** Dough rises. A piano is tuned. A ferry crosses. A lock clicks. A queue gets shorter.
- **Which act of this trade could a visitor do with one finger?** Wind, pour, sign, weigh, stamp, tune, draw, tear off. This is the strongest question of the five.
- **What can nobody see?** The inside, the very slow, the very fast, the tiny, the far, what does not exist yet.
- **What would the visitor do with it before deciding?** Turn it, open it, try it on, see it at night, see it next to a hand.
- **Which change matters?** Shut and open, broken and mended, raw and baked, empty and full, January and July.

Write six moments from different verbs, one sentence each: *what happens, who makes it happen, what one knows afterwards.* Strike out the one that every other designer would give. Test the rest:

- **Verb.** "The two strings stop beating against each other" belongs to the subject. "Fades in", "reveals", "floats" belong to software. If the verb is software's, it is an effect, not a moment.
- **Swap.** Put another business's object in. If it still works, it is an effect.
- **Half.** It changes at least half of the screen, and it starts on the first screen or the second.
- **Payoff.** Afterwards the visitor understands or can do something new: the tilt, the size, the time, the price.
- **Rest.** If they do nothing, the page is still complete and good to look at.

You will want to keep the first one you wrote. So for an everyday page take three that pass and let chance decide (`ledger.mjs draw "…" "…" "…"`); draw again only because of a fact in the brief, not because another one feels safer. For a showpiece build the best two or three roughly and decide by looking.

Who drives it: the *scroll* (they go through it), the *hand* (they handle it), a *choice* (they change it) or *time* (it is true right now). One driver is enough. Time is the cheapest and the least used: the visitor's own clock already knows whether the shop is open, whether it is dark outside, and what the baker is doing.

## The thread

A page of good sections is still a pile of slabs if nothing connects them. Name one thing that is there on the first screen, still there on the last, and changed on the way: the object, a light, a line, a place, a day. Give it a rule, so that it always means the same: the red line is only ever a mistake in the plan, the lamp is only ever where the reader is. Then look at every border between two screens and say what crosses it: the thing itself, a line, a colour that turns, a shape that becomes another shape, or an empty pause that you chose. A hard cut that nobody chose is what makes a page feel stacked.

**The join test.** Put a word between the main sentences of two neighbouring screens. If "so", "but" or "then" fits, the page is going somewhere. If only "also" fits, it is a list.

**Fewer screens, all finished.** Four to six screens that each have a composition of their own beat ten of which three are good. Put the remaining facts together in one dense, well-set block instead of giving each a section.

## On a screen for work

Somebody looks at it a hundred times, with one question each time. It needs no entrance and no show, but it needs a picture too: the real things in their present state, in their true number and place. The words and the buttons sit on them.

> **A harbour office.** The usual answer is six equal cards, each with a big number, a grey line and a button: "Berths taken: 9". Better: the quay itself, drawn from above and as wide as the screen, twelve berths, nine boats at their real lengths. The one that has to leave next already points out to sea. Press a boat and it goes, and the gap says the rest.

If the screen is cards, you have designed the software and not the work. Ask where these things stand in the real room, draw that, and let a finished thing move to where it now is. Then check that it stays quick: the next step readable from across the room, one press for each act, and a way back.

## Storyboard

Draw the page as frames before you write code, on desktop and on phone. One line per frame: what fills the screen, where the subject is and at what size, the one thing that leads and what stays still, what has changed since the last frame, the words (rarely more than 25), what crosses into the next frame. Start each frame where the eye was left by the one before.

> **A piano tuner.** Verb: two strings are pulled together until they stop beating.
> 1. Two thin lines run across the whole screen and tremble against each other. Low on the left: "Your piano has moved since winter."
> 2. Scrolling turns the pin. The trembling slows down. The words name what you would hear.
> 3. The lines are one line. Silence: an empty screen, and the price beside the line.
> 4. The line becomes the edge of the keyboard. Months hang on it: when to call, and why.
> 5. The line underlines the phone number.
>
> No photo, no 3D: some SVG and one number that goes from 1 to 0. It could not belong to anybody else.

Then build the hardest frame first. If it fails, you want to know before the other five exist. Build every stop as a still picture and judge it as a picture. Only then add the movement that leads to it. Movement cannot save a weak frame.

## Between the stops

Visitors spend most of their time *between* your compositions. Stop the film anywhere: is it still a picture you would keep?

- Let it rest at each stop. A third of the scroll distance can be stillness; that is when people read.
- Words arrive when the picture has settled, and stay until they are read. Never tie the reading speed to the scroll.
- Things leave faster than they arrive, and the next picture is loaded before it is needed.
- Something new for every screen of scrolling. A pinned scene of 300% height needs three things worth seeing.
- Change more than one thing at once, together: position, light, ground, number. That is the difference between a slider and a scene.
- Show that it can be moved with the thing itself (a handle, a small first movement that stops), not with a "scroll" label.

## How to build each kind

Use the cheapest technique that does the idea justice: CSS and one variable, then SVG, then canvas, then rendered frames, then live 3D. `scripts/page/motion.js` gives the scroll progress, springs, dials and frame player; see [motion.md](motion.md). For objects see [3d.md](3d.md).

| Card | Build | Fails when |
|---|---|---|
| camera-visits | One huge still moved with `transform`, or 3 to 5 stills of one scene, or live shots. Leave the empty side of each shot for its words. Frame each stop again for the tall phone screen | It is the only idea: a camera flight alone is common by now. Or it never rests, or only the distance changes and not the angle |
| comes-apart | Each part moves along the way a hand would take it off, one after another. Labels only at rest. On a phone, open it upwards | Everything flies at once and nobody learns what a part does |
| time-passes | One progress value sets light, shadow, ground, state and the clock. Pick four to six real states by hand; dusk is not the middle of day and night | Only the background colour changes |
| one-thing-travels | One fixed layer. Mark a landing place in every section and move between the measured places. The thing changes when it lands | It covers text, or arrives before its section |
| makes-itself | The true order of the work, one visible result per step, one sentence each | It feels like a progress bar |
| put-right | An error amount that goes from 1 to 0, next to something straight that one can compare it with. Start clearly wrong, on the first screen | The error is so small that it looks like a bug |
| answers-the-hand | A `dial` on the real part, a spring for its weight, and light, words and numbers that follow the value. Buttons and arrow keys do the same | Only the picture turns and nothing else on the page notices |
| letters-do-it | Width, weight or place of each letter or word follows the meaning. Readable at every moment | A wave runs through the letters for no reason |
| piles-up | One item is one real unit. Fall and settle once, then sleep. The sum stands beside it in words | It is confetti |
| cut-through | Two pictures of exactly the same view, outside and inside, and a moving `clip-path`. The edge is something: a saw, a water line, a beam | It is a before-and-after slider without a reason |
| near-and-far | Equal scrolling means equal *ratio*: `scale = a * (b / a) ** p`. Each picture sits in the middle of the last one, ten times closer | It zooms linearly and seems to speed up |
| hand-over | Choose the pairs of shapes first. The last frame of one screen and the first of the next share an edge or a circle in the same place | It is a wipe |
| two-things-meet | They start at opposite edges and arrive exactly where the visitor decides | They meet and nothing follows |
| turns-over | The hinge is where the real thing has it, with thickness and a shadow. The back answers the front | It hides something people need |
| same-scene-changed | Same camera and light for each option, loaded in advance, crossfaded in place. The choice stays in the address | The page jumps, or the change is too small to see |
| one-live-thing | Real clock or real data, everything else truly still. Say when it was last true. If it moves for more than five seconds, it can be paused | The liveness is fake |
| state-answers | The row travels to where it now belongs, the number rolls, undo is beside it for a while | The change happens somewhere the person is not looking |

**Phone.** The moment has to work with a thumb, on a tall screen, with a bar at the bottom that comes and goes. Give it its own framing, and make it simpler rather than smaller. If an idea needs a mouse, it is half an idea.

**Reduced motion.** Show the stops as still pictures, one after another, with all their words. Design that version; do not only switch the movement off.

**Sound.** You cannot hear it, so leave it out unless someone gives you the recording. Never on by itself.
