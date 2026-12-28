# DECON-02: Strategies And Opponents

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice covers what a plan is, the two plans that need no training, and how a plan
turns into an action. The trainer page plays against these plans, and the math page scores
them.

This epic does **not** cover:

- how good a plan is (DECON-03);
- how a plan is learned (DECON-04);
- the panels and the grid on screen (DECON-06).

## Status

| Component | Status |
|---|---|
| Plans: 288 rows for both seats | Planned |
| Random and Beats random | Planned |
| Choosing an action from a draw | Planned |
| One block of the plan as a grid | Planned |
| Loading a plan from text | Planned |

## Goals

- A plan is **complete**: it has an answer for every decision, so play never gets stuck.
- The opponent plays **from what it may know**. The other card never changes its odds.
- A damaged plan is **refused** when it is loaded, not found out in the middle of a hand.

## Scope

1. **Plan.** A plan has one row for each of the 288 decisions (DECON-01, rule 13). A row has one
   chance for each legal action, in the order of DECON-01, rule 7. No chance is below 0, and each
   row adds up to 1 within 0.000000001.
2. **Random.** Every legal action has the same chance: 1/2 each, or 1/3 each.
3. **Beats random.** For each seat, its rows are the best reply (DECON-03, rule 2) to a Random
   player in the other seat. In every row one action has chance 1. Against Random no two
   actions are ever equally good, so there is exactly one such plan.
4. **Odds.** At a player's turn, a plan gives the chance of each legal action to the player
   whose turn it is. The odds depend only on that player's card, the public card and the
   betting.
5. **Choosing.** A draw `r` with 0 ≤ r < 1 picks an action from the odds:
   - go through the actions in order, and add up their chances;
   - the first action where `r` is below the sum so far is the choice;
   - an action with chance 0 is never chosen;
   - a draw of 1 or more picks the last action that has a chance.
6. **Block.** A plan can be read in 16 blocks. One block is round one. The other 15 are a
   public card with one of the five ways round one can go on.
7. **Spots of a block.** Each block has 6 spots with 3 cards each. P0's spots come first, and
   shorter betting comes first:
   - P0: at the start; after `Check, Bet`; after `Bet, Raise`;
   - P1: after `Check`; after `Bet`; after `Check, Bet, Raise`.

   Within a spot the cards go J, Q, K.
8. **Loading.** A plan can be written as text and loaded again, in any row order. Loading is
   refused unless:
   - all 288 decisions are there;
   - every row belongs to a real decision and has the right number of chances;
   - every row keeps rule 1.
9. **Refusals.** Also refused:
   - odds or a choice when no player is to act: before the deal, when the public card is
     next, or after the end;
   - odds or a choice in an impossible hand;
   - a round-two block without a finished round one, and a round-one block with one.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Decision | All 288, with the player and the legal actions | `vectors/strategies/decisions.json` |
| Beats random | What it plays at all 288, and what each action is worth there | `vectors/strategies/beats-random.json` |
| Choice | 3 plans at 8 positions with 9 draws each | `vectors/strategies/choosing.json` |
| Block | All 16 blocks of one uneven plan | `vectors/strategies/grid.json` |
| Loading | 15 texts, accepted or refused | `vectors/strategies/loading.json` |
| Refusal | Requests with no player to act, and bad blocks | `vectors/strategies/refusals.json` |

Notes on the vector fields:

- `equal_best` lists the actions within 0.000000001 of the best one. It always has one entry.
- `values` in `vectors/strategies/beats-random.json` is what each action earns the player against
  Random, if the player goes on with best replies.
- `uneven` and the plan in `vectors/strategies/grid.json` are the same made-up plan. All its chances are
  quarters, so its numbers are exact. Its full rows are in `vectors/scoring/action-values.json`, under
  `uneven play`.
- `message` is informative (SD-02).

## Design

```
plan = 288 rows
   card · public card · round one · round two  ->  chance of each legal action

position ──► whose turn? ──► that player's decision ──► row ──► odds
                                                              draw ─► action

draw 0.3 in [Fold 0.25, Call 0.25, Raise 0.50]
   0.3 < 0.25  no      0.3 < 0.50  yes ─► Call
```

**Why one plan holds both seats.** The user can change seats, and the learner plays itself.
With both halves in one plan, neither case needs another kind of plan, and a score can ask
how each half does against the other.

**Why Beats random is worth having.** It shows the difference between winning the most and
being safe. It takes more than 2 chips a hand from Random, but a player who learns its
habits can win more than 3 from it (DECON-03).

**Why loading is strict.** A trained plan crosses from one part of the program to another as
text. A missing row would stop a hand in the middle. Checking once, at the door, means that
play never has to.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Face any plan, and read all of it | See the opponent's card through this slice | The odds at a position do not depend on the hidden card |
| Page author | Build, load, read and ask a plan | Use a plan with a missing or broken row | Every plan in use is complete |

God-mode, Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Plans

- [ ] **0a.** List the 288 decisions, and build Random. Proves: `vectors/strategies/decisions.json`.
- [ ] **0b.** Odds and choices from a draw. Proves: `vectors/strategies/choosing.json`, `random` and `uneven`.

### Phase 1 — The second opponent

- [ ] **1a.** Beats random. Proves: `vectors/strategies/beats-random.json`, `vectors/strategies/choosing.json`.

### Phase 2 — Reading and loading

- [ ] **2a.** Blocks. Proves: `vectors/strategies/grid.json`.
- [ ] **2b.** Load and refuse. Proves: `vectors/strategies/loading.json`, `vectors/strategies/refusals.json`.

## Test Plan

- **Given** Random facing a bet, **when** the draw is 0.5, **then** it calls.
  (`vectors/strategies/choosing.json`)
- **Given** Beats random with a Queen in P0's seat, **when** the hand opens, **then** it always
  checks. (`vectors/strategies/choosing.json`)
- **Given** a plan's rows in reverse order, **when** they are loaded, **then** they are
  accepted; with one row missing they are refused. (`vectors/strategies/loading.json`)
- **Given** a hand where the public card is next, **when** the odds are asked for, **then** the
  request is refused. (`vectors/strategies/refusals.json`)

## Not specified (implementer's choice)

- How a plan is stored, and what its text looks like.
- Whether Beats random is computed at start, on demand or in advance.
- Which action a best reply takes when two are equally good. No vector depends on it.
- What a draw below 0 does.

## Spec decisions

> **Spec decision SD-03:** How random must play be?
> **Options:** pin the random source / pin only the step from a draw to its
> result. **Chosen:** pin only the step. Any fair source of draws will do. A draw
> within 0.000000001 of a step boundary may fall on either side, for deals too:
> the original adds up thirtieths, and rounding moves its boundaries by a hair.

> **Spec decision SD-04:** May a loaded plan have the same decision twice?
> **Options:** refuse it / let the last row win, as the original does.
> **Chosen:** either. The original never says that it allows this. No page ever
> sends such a text. The case `one row twice` in `vectors/strategies/loading.json` is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/strategies/`, within SD-02 to SD-04:

1. `vectors/strategies/decisions.json`: 288 decisions with players and actions. Their order is free.
2. `vectors/strategies/beats-random.json`: 288 choices, and all the values within SD-06.
3. `vectors/strategies/choosing.json`: 216 choices.
4. `vectors/strategies/grid.json`: 16 blocks, spots and cards in order.
5. `vectors/strategies/loading.json` and `vectors/strategies/refusals.json`: accepted or refused as shown.

## Dependencies

**Builds on:** DECON-01. **Blocks:** DECON-03, DECON-04, DECON-05, DECON-06.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- The two built-in plans: `src/opponent.rs:157-173`. Loading: `src/opponent.rs:175-191`.
- Odds and choice: `src/opponent.rs:229-259`, `src/sampler.rs:6-23`.
- Blocks: `src/opponent.rs:197-227`.
- Rows as text: `src/opponent.rs:33-54`.
- Engine: even rows `pkcore 0.27.1 src/games/extensive.rs:278-302`, row check
  `pkcore 0.27.1 src/games/extensive.rs:406-422`, best reply
  `pkcore 0.27.1 src/games/extensive.rs:566-580` and `pkcore 0.27.1 src/games/extensive.rs:734-751`.
- Tests: `src/trainer.rs:71-78`, `tests/grid.spec.ts`.
