# Version 2, where it stands

Stopped on 24 December 2026, 21:34 (Rome). This branch is unfinished work. `main` still holds version 1 and is untouched.

## Finished here
- The skill itself: texts, movement cards, memory, font search, page checker, movement script, Blender studio, last pass for pictures.
- Three plain examples, built with the new version: `examples/everyday/*/with/`.
- First blind vote, plain bike page: new version 7.1, version 1 6.8, without the skill 5.3 (one judge, 70% sure of the first place).

## Unfinished
| Showpiece | State | Next step |
|---|---|---|
| Bike shop | `wip/bike/page`: all sections written, light on the wall works, bikes and night scene drawn | final renders, the end of the page, one check, store in the ledger |
| Bakery | `wip/bakery/page`: markup and script written, no pictures in the page yet, breads rendered | place the pictures (`sprites.py`, `pack.py`, `build.sh`), one check, store in the ledger |
| Lamp | no page yet, only the plan, type proofs and the first final light passes (`final.py`) | render the remaining passes, then build the page |

Plans: `plan.json` and `notes.md` in each `wip/*/scratch`. The rendered pictures and masks are too large for the repository and are kept elsewhere.

## Then
1. Blind judging: plain bakery and plain lamp (both votes were stopped half way), then the three showpieces.
2. Repair what the judges find.
3. Clean local paths in `examples/everyday/lamp/with/src`, new pictures, README with the blind scores, credits, version number 2.0.0.
4. Run `look.mjs` on every example, validate the plugin, try the install, merge into `main`, delete `wip/` and this file.

The human figure behind the rider's shadow is MakeHuman's base mesh. Check its asset licence and credit it before release.
