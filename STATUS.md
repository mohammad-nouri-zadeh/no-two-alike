# What is left of version 2

Version 2.0.0 is published on `main` since 24 December 2026, 21:57 (Rome). This branch only keeps what is not in it. Work on it stopped the same evening.

## Unfinished showpieces
| Page | State | Next step |
|---|---|---|
| Bike shop | `wip/bike/page`: all sections written, light on the wall works, bikes and night scene drawn | final renders, the end of the page, one check, store in the ledger |
| Bakery | `wip/bakery/page`: markup and script written, no pictures in the page yet, breads rendered | place the pictures (`sprites.py`, `pack.py`, `build.sh`), one check, store in the ledger |
| Lamp | no page yet, only the plan, type proofs and the first final light passes (`final.py`) | render the remaining passes, then build the page |

Plans: `plan.json` and `notes.md` in each `wip/*/scratch`. The rendered pictures and masks are too large for the repository and are kept elsewhere.

## Blind judging
- Plain bike page, one judge: version 2 7.1, version 1 6.8, without the skill 5.3. The judge was 70% sure of the first place.
- Plain bakery and plain lamp: stopped half way, no votes.
- Showpieces: not started.

## To go on
1. Start from `main`. Its skill is newer than the one on this branch. Take only `wip/` from here.
2. Finish the three showpieces, judge the remaining five sets blind, repair what the judges find.
3. Replace `examples/pushed/*/with`, their pictures and the scores in the README.
4. The human figure behind the rider's shadow is MakeHuman's base mesh. Check its asset licence and credit it before release.
