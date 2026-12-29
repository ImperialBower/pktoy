# DECON-06: Trainer Panels And Training

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is everything around the table on the trainer page: the choice of opponent, two odds
panels, the strategy grid, and training.

This epic does **not** cover:

- the hand itself (DECON-05);
- the plans and the numbers behind the panels (DECON-02, DECON-03, DECON-04).

## Status

| Component | Status |
|---|---|
| Choice of opponent | Planned |
| Odds of the opponent, and the hint | Planned |
| Strategy grid | Planned |
| Training: run, pause, continue, reset | Planned |
| Training chart and saved plans | Planned |

## Goals

- The opponent has **no secrets** about its method: its plan can be read at any time.
- The hint **never plays for the user**. It comes after the choice.
- Training **never stops play**.

## Scope

**The opponent**

1. **Five choices.** `Random`, `Beats random`, and `Trained, 10 iterations`, `Trained, 100 iterations`,
   `Trained, 400 iterations`. The page starts with Random.
2. **Train first.** A trained choice that is not ready is off and says `(train it first)`.
3. **Next hand.** A new choice starts with the next deal. The hand in progress keeps its opponent.
4. **Note.** A note describes the chosen opponent. For a trained one it adds the exploitability with 4
   decimals. If the choice differs from the opponent of the hand in progress, the note ends with
   `Starts at the next hand.`

**The odds**

5. **Opponent's odds.** After each action of the opponent, a panel shows the chance of every action that was
   legal there, as a percentage with 1 decimal. It goes away when the user acts, deals or changes seats. For
   a trained opponent it also shows the exploitability.
6. **Hint.** After each action of the user, a panel shows what the most trained plan so far does in the
   position **before** that action. It names the plan and its exploitability:
   - it is there only if a plan has been trained;
   - it stays until the user's next action, and goes away on a deal, a change of seats or a reset.

**The grid**

7. **Which plan.** During a hand, the grid shows the plan of the hand's opponent. Between hands, it shows the
   chosen one. It names the plan and its exploitability.
8. **Which block.** Two controls choose the block (DECON-02, rule 6): the public card, or `Not yet`, and how
   round one went. The second control is off for `Not yet`.
9. **Following the hand.** Each time the table changes during a hand, the controls move to the block of the
   hand. The user can look elsewhere until the next change.
10. **Cells.** The 6 spots come in the order of DECON-02, rule 7. Each cell shows the chance of every legal
    action as a percentage with 1 decimal.
11. **Your place.** On the user's turn, if the grid shows the block of the hand, the cell of the user's card at
    the current spot is marked.

**Training**

12. **Run.** One button starts, pauses and goes on. It says `Train`, `Pause`, `Continue`, and at the end
    `Trained`, when it is off.
13. **Steps.** Training uses the plus learner (DECON-04) up to 400 steps. The page is updated after each of the
    first 10 steps, then after every 5 steps: 88 updates in all.
14. **Saved plans.** After 10, 100 and 400 steps the average plan is saved, a message says so, its choice under
    Opponent turns on, and a table lists it with its exploitability.
15. **Numbers.** The panel shows the steps, the exploitability with 4 decimals, and a sentence with the range
    of DECON-03, rule 5, and the published value, −0.0856.
16. **Chart.** The chart shows exploitability against steps:
    - steps go from 0 to 400 on an even scale;
    - exploitability goes from 0.001 to 10, and each line is ten times the next;
    - values outside are drawn at the edge;
    - pointing at the chart shows the steps and the exploitability of the nearest update.
17. **In the background.** The user can play and use every other control while training runs.
18. **Reset.** Reset stops training and forgets the steps, the chart and every saved plan. If a trained opponent
    was chosen, the choice goes back to Random. A hand in progress keeps its opponent. Reset is off until
    training has started.
19. **Failure.** If training cannot run, the panel says `Training stopped.` with a reason, and the button says
    `Train` again. Play goes on.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Panels in play | Odds, note and grid position on every screen of two hands, plus changes during a hand | `vectors/panels/panels-in-play.json` |
| Grid | Three blocks of two plans, and the choices of both controls | `vectors/panels/grid-views.json` |
| Training run | All 88 updates, the messages, the state before and after, the chart | `vectors/panels/training-run.json` |
| Training buttons | Train, pause, reset, train again, continue, and failure | `vectors/panels/training-controls.json` |
| Trained opponent | Five notes, and two hands with odds and hints | `vectors/panels/trained-play.json` |

Notes on the vector fields:

- `ai` and `hint` are the rows of the two odds panels, or `null` when the panel is not there.
- `grid.marked` is the marked cell: its spot and card.
- `choices` lists the opponents. `[off]` means that a choice cannot be made.
- In `vectors/panels/trained-play.json` the grid was closed, so `round_one` and `marked` say nothing.
- In that file the opponent plays the 400-step plan, so its odds fall under SD-07.

## Design

```
            ┌────────── the table ─────────────┐
 my action ─┤ hint: the position BEFORE it     │
            │ AI odds: hidden                  │
 AI action ─┤ AI odds: the row it just used    │
            └─────────┬────────────────────────┘
                      ▼ every change
             grid follows the hand, marks my cell

 Train ─► background: 1 2 … 10 | 15 20 … 100 | 105 … 400
                       save ▲           save ▲      save ▲
```

**Why the hint comes late.** A hint before the choice would turn the game into copying. After the choice, the
user can compare a decision that was really theirs.

**Why the first steps come one by one.** The plan changes most at the start. From step 1 to step 10 the
exploitability falls from 2.37 to 0.61. Later steps would look the same on the chart.

**Why training is in the background.** The numbers come quickly, but the page would still stop for a moment at
each update. A user in the middle of a hand should not notice that a plan is being trained.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose the opponent, read its whole plan, compare with a hint, train new plans | Change the opponent of a hand in progress | A hand has one opponent from the deal to the end |
| Learner | Watch exploitability fall as the plan is trained | — | What the chart shows is what was measured |
| Page author | Give the draws and the clock | — | Training uses no random numbers |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Opponents and odds

- [ ] **0a.** Choice of opponent, notes, and "next hand". Proves: `vectors/panels/panels-in-play.json`, last case.
- [ ] **0b.** The opponent's odds. Proves: `vectors/panels/panels-in-play.json`.

### Phase 1 — Grid

- [ ] **1a.** Blocks and cells. Proves: `vectors/panels/grid-views.json`.
- [ ] **1b.** Follow the hand and mark the cell. Proves: `vectors/panels/panels-in-play.json`.

### Phase 2 — Training

- [ ] **2a.** Run in the background, numbers, saved plans. Proves: `vectors/panels/training-run.json`.
- [ ] **2b.** Pause, continue, reset, failure. Proves: `vectors/panels/training-controls.json`.
- [ ] **2c.** Hints and trained opponents. Proves: `vectors/panels/trained-play.json`.

## Test Plan

- **Given** Beats random is playing a hand, **when** the user chooses Random, **then** the note ends with
  `Starts at the next hand.` and the grid still shows Beats random. (`vectors/panels/panels-in-play.json`)
- **Given** the user holds a Queen and it is their turn at the start of round one, **when** the grid shows round
  one, **then** the cell `P0 acts first`, Q is marked. (`vectors/panels/panels-in-play.json`)
- **Given** training is over, **when** the user checks a King at the start, **then** the hint says about 25% check and
  75% bet. (`vectors/panels/trained-play.json`)
- **Given** a plan saved after 10 steps, **when** the user presses Reset, **then** no plan is left and the opponent is
  Random. (`vectors/panels/training-controls.json`)
- **Given** training cannot load, **when** the user presses Train, **then** the panel says so and the button says
  `Train`. (`vectors/panels/training-controls.json`)

## Not specified (implementer's choice)

- How the panels look, which ones start open, and how bars are drawn.
- How work is moved to the background.
- Whether scores of plans are kept or computed again.
- What happens to the numbers on the panel after a failure.

## Spec decisions

> **Spec decision SD-10:** May the odds and the grid give away the opponent's card?
> **Options:** hide them until the hand is over / keep them. **Chosen:** keep
> them. Beats random always does the same thing with the same card, and at 55 of
> its 96 spots that depends on the card. In round one, for example, it answers a
> bet with a call only when it holds a King. A trained plan gives away less.
> Seeing the plan is the point of the trainer, and the page is not a fair
> contest. A rebuild may add a way to hide them.

> **Spec decision SD-11:** What is left after a training failure?
> **Options:** as in the original, where saved plans stay but cannot be reset /
> clear everything / keep both the plans and Reset. **Chosen:** any of them. The
> state is hard to reach, and the original does not describe it. No vector covers
> it. Playing on must still work.

> **Spec decision SD-12:** Does the pace of training bind?
> **Options:** 40 ms between updates / any pace. **Chosen:** any pace that lets a
> user see the numbers move. The 40 ms are there only for the eye. The order and
> the content of the 88 updates do bind.

## Verification

Any implementation must reproduce every file under `vectors/panels/`, within SD-06 and SD-07:

1. `vectors/panels/panels-in-play.json`: every screen of two hands, and the changes during a hand.
2. `vectors/panels/grid-views.json`: 6 views and the choices.
3. `vectors/panels/training-run.json`: 88 updates, 5 messages, before and after, and the chart's labels and tips.
4. `vectors/panels/training-controls.json`: every state of the buttons. Fields that are missing were moving when the
   picture was taken.
5. `vectors/panels/trained-play.json`: five notes and two hands. An opponent's action was forced by the draw, so any
   draw that gives the action shown will do.

## Dependencies

**Builds on:** DECON-02, DECON-03, DECON-04, DECON-05. **Blocks:** none.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Opponents and notes: `www/index.html:564-588`, `www/index.html:1073-1079`.
- Odds and hint: `www/index.html:718-756`. Grid: `www/index.html:758-823`.
- Chart: `www/index.html:825-879`. Training: `www/index.html:881-967`, `www/worker.js`.
- Texts about exploitability: `www/index.html:511-533`.
- Design: `EPIC-127a_Leduc_Web.md` in the pkcore repo, Phases 2 to 4.
- Tests: `tests/grid.spec.ts`, `tests/training.spec.ts`, `tests/controls.spec.ts`.
