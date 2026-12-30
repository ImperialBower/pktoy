# Goal

**A reader can open one page and learn five ways a computer solves Leduc: CFR, CFR+, DCFR, Fictitious Play and external-sampling MCCFR. Each has its own section, with a toy that runs the real method.**

Why: today one lesson (Leduc lesson 7) covers CFR and CFR+ together. The other
three methods have no toy on the site. pkcore 0.27.1 already has all five.

Set: 2026-12-29

Decided: all five sections go on one new Leduc page.

## Deliverables

Each Run step starts with `make serve`. "The page" is
`http://localhost:8080/leduc/methods.html` (new). "Gap" is the gap of the
average plan, both seats added, as in lesson 7.

| ID | Deliverable | Show | Status |
|---|---|---|---|
| D-1 | The page opens from the Leduc lessons, with a **CFR** section | Run (new): on `/leduc/math.html`, follow the link to the page. In "CFR", run 100 steps.<br>See: gap `0.3461`, and a table of regret, next plan and average for one decision | shown 2026-12-29 22bce44 |
| D-2 | A **CFR+** section that shows what the three changes do | Run (new): in "CFR+", run 100 steps.<br>See: gap `0.0268`, and no regret below 0 in the table | shown 2026-12-29 e4b5a70 |
| D-3 | A **DCFR** section that shows old steps fade | Run (new): in "DCFR", run 100 steps.<br>See: gap `0.0155`, and the three discount settings 1.5, 0 and 2 | shown 2026-12-29 a08c028 |
| D-4 | A **Fictitious Play** section: each player answers the other's average | Run (new): in "Fictitious Play", run 100 steps.<br>See: gap `0.5850`, and the latest best answer beside the average plan. No regret column | shown 2026-12-29 3344b08 |
| D-5 | An **external-sampling MCCFR** section: each step plays a small random part of the game | Run (new): in "External sampling", run 10,000 steps with seed 7.<br>See: gap `0.2540`, and `429,067` states visited, next to 9,451 for one step of plain CFR | shown 2026-12-29 uncommitted |

Status is `todo`, `doing`, or `shown <YYYY-MM-DD> <short commit>`.

The numbers were measured on 2026-12-29 with pkcore 0.27.1. CFR updates both
players at once. CFR+ and DCFR take turns. Fictitious Play and external
sampling use pkcore's plain form (not linear). The D-5 numbers are
from a browser: the same seed gives other numbers in `cargo test`. If the pkcore pin moves,
measure again.

## Not goals

- No solver code in this repo. pkcore solves, the shim passes, the page draws.
- No other sampling method (chance, outcome, public chance). That is EPIC-170, and it waits for pkcore EPIC-141.
- No race or ranking of the five methods.
- No sections for Kuhn or the cycle, and no hold'em.
- No rewrite of Leduc lesson 7 or the trainer.
- No new dependency, and no threads in the browser build.

## Assumptions

- EPIC-170 proposes no lesson for external sampling. This goal gives it a section here; EPIC-170 stays as it is.

## For agents

1. Before you start a task, name the deliverable it serves (`D-n`). If it
   serves none, say so and ask before you do it.
2. Unless told otherwise, work on the first deliverable that is not `shown`.
3. A deliverable is done only when its Run step gives its See result. Check
   it with `/showme D-n`. Passing tests are not enough.
4. Do not do things in "Not goals". If one of them blocks you, stop and say so.
5. Do not edit the Goal, the Deliverables text, or Not goals. Propose the
   change to the developer.
