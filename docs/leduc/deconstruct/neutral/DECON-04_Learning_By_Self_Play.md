# DECON-04: Learning By Self Play

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice turns the rules into a plan, step by step. The trainer page saves the plan after
10, 100 and 400 steps to play against. The math page trains a plan to 1,000 steps, and
lesson 7 shows the learning itself.

This epic does **not** cover:

- how a plan is scored (DECON-03);
- the training panel, its pace and its buttons (DECON-06);
- lesson 7's charts (DECON-08);
- other ways to learn, such as sampling, linear or discounted methods.

## Status

| Component | Status |
|---|---|
| Regrets and the next plan | Planned |
| The average plan | Planned |
| Plain learner | Planned |
| Plus learner | Planned |
| Reports, and the whole average plan | Planned |

## Goals

- The learner starts from **the rules only**. Nothing about good play is built in.
- The run is **repeatable**: no random numbers, and the same steps give the same plan.
- A run can be **split** in any way, and the result stays the same.

## Scope

1. **Two learners.** There is a **plain** learner and a **plus** learner. Each keeps two running totals
   for every action at every one of the 288 decisions: a **regret** and a **weight**. All start at 0.
2. **Next plan.** At each decision, the next plan plays the actions with regret above 0 in proportion
   to their regret. If no regret is above 0, it plays every action equally often.
3. **Average plan.** At each decision, the average plan plays the actions in proportion to their
   weight. If all weights are 0, it plays every action equally often.
4. **A pass.** A pass goes through every deal, every public card and every line of betting. Its plan is
   the next plan as it was **before** the pass, for both players and for the whole pass. At each spot
   where an updated player acts, for each action:
   - the regret grows by *(chance of the cards) × (chance that the other player's choices led here) ×
     (what the action earns − what the plan earns here)*, in the acting player's chips;
   - the weight grows by *(step weight) × (chance that the player's own choices led here) × (chance of
     the action in the plan)*.
5. **Plain step.** One pass updates both players. The step weight is 1. Regrets may go below 0 and stay
   there.
6. **Plus step.** Step number *t*, counted from 1, has two passes:
   - the first updates P0 only, and then P0's regrets below 0 are set to 0;
   - the second does the same for P1, and it already uses P0's new plan;
   - the step weight is *t*, so later plans count more.
7. **Batches.** Running 3, 0 and 7 steps gives the same result as running 10. Running 0 steps only
   reports.
8. **Learner's report.** For the lesson, a learner reports:
   - the steps so far;
   - the gap of the average plan, and the gap of the next plan (DECON-03, rule 3);
   - for each of the 18 decisions of round one: regret, next plan and average plan for each action.
9. **Trainer's report.** For the trainer, the plus learner reports the steps so far with the gap, the
   half gap and the range of the average plan (DECON-03, rules 3 to 5). It can also hand over the whole
   average plan, all 288 rows, for loading (DECON-02, rule 8).
10. **One learner, two uses.** The trainer's learner and the lesson's plus learner give the same numbers.
11. **First step.** After one step both average plans still play every action equally often, because the
    first plan did. The gap is still 4.7472.
12. **Refusal.** A request for a way to learn that does not exist is refused.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Trainer progress | Gap, half gap and range at 18 points from 0 to 1,000 steps | `vectors/learning/trainer-progress.json` |
| Trained plan | All 288 rows after 1, 10, 100 and 400 steps | `vectors/learning/trainer-plans.json` |
| Plain learner | Full report after 0, 1, 2, 3, 10, 100 and 1,000 steps | `vectors/learning/plain-learner.json` |
| Plus learner | The same for the plus learner | `vectors/learning/plus-learner.json` |
| Agreement | Batches, the two uses of the plus learner, the refusal | `vectors/learning/agreements.json` |

Notes on the vector fields:

- `average_gap` and `next_gap` are whole gaps.
- `next` and `average` are chances, in the order of `actions`.
- Rows of the long runs have a wider tolerance (SD-07).

## Design

```
            ┌──────────── next plan (from positive regrets)
            ▼
     play every hand against itself ──► regrets  += how much better each action was
            │                      └──► weights  += how often the plan played it
            └── again, step after step
                                         average plan (from weights) = the answer

  gap after      1 step   10 steps   100 steps   1,000 steps
  plus           4.7472    1.2209     0.0268      0.0005
```

**Why the average and not the last plan.** Each new plan answers the mistakes of the one before, so a
plain learner keeps swinging. After 1,000 steps its next plan still has a gap of 2.66, while its
average has 0.08. The swings cancel out in the average.

**Why the plan is frozen during a pass.** Many hands lead to the same decision. If the plan changed
between them, the result would depend on the order of the hands, and a player would act differently in
spots that look the same.

**Why plus learns faster.** A plain learner must first pay back a large negative regret before it
tries an action again. Plus forgets the debt at once. It also trusts late plans more than early ones.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Run steps, and see regrets, the next plan and the average | Change what the learner has written down | The report never changes the run |
| Player | Play against a plan that was learned | — | A saved plan does not change when training goes on |
| Page author | Choose a learner, run it in batches, take the average plan | Give it hints about good play | It learns from the rules alone |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Totals

- [ ] **0a.** Regrets, weights, next plan and average plan at 0 steps. Proves: the first entry of
  `vectors/learning/plain-learner.json`.

### Phase 1 — Two learners

- [ ] **1a.** The plain step. Proves: `vectors/learning/plain-learner.json`.
- [ ] **1b.** The plus step. Proves: `vectors/learning/plus-learner.json`.

### Phase 2 — Reports

- [ ] **2a.** Trainer progress and whole plans. Proves: `vectors/learning/trainer-progress.json`,
  `vectors/learning/trainer-plans.json`.
- [ ] **2b.** Batches and the refusal. Proves: `vectors/learning/agreements.json`.

## Test Plan

- **Given** a new plain learner, **when** it runs 1 step, **then** P1's King facing a bet has regrets of
  −0.3387 for a fold, 0.0933 for a call and 0.2454 for a raise, and raises 72% of the time next.
  (`vectors/learning/plain-learner.json`)
- **Given** a plus learner, **when** it runs 1 step, **then** no regret is below 0.
  (`vectors/learning/plus-learner.json`)
- **Given** 10 steps of the trainer, **when** the plan is scored, **then** its half gap is 0.6104.
  (`vectors/learning/trainer-progress.json`)
- **Given** 100 steps or more, **when** the range is read, **then** it holds the published value,
  −0.085606. (`vectors/learning/trainer-progress.json`)

## Not specified (implementer's choice)

- How the totals are stored, and the order in which hands are visited.
- Whether equal cards are handled one by one or together with a weight.
- Whether the learner works in the background. The trainer needs that (DECON-06), but the numbers do not.
- Whether weights are kept as they grow or scaled, as long as the average is the same.

## Spec decisions

> **Spec decision SD-07:** How closely must a long training run match?
> **Options:** exact numbers / a tolerance that grows with the run. **Chosen:**
> the growing tolerance in the table below. Adding the same numbers in another
> order changes the last digits, and the plus learner makes such differences
> grow. Ten runs that differed only by rounding noise agreed within 0.00000002
> after 100 steps. They began to part at about 150 steps. After that they were
> all equally good, but no longer equal.

| Run | Number | May differ by |
|---|---|---|
| Plus, up to 100 steps; plain, up to 400 | everything | 0.000001 |
| Plus, over 100 steps | gap, half gap and range of the average plan | 0.0005 |
| Plus, over 100 steps | average plan in round one | 0.02 |
| Plus, over 100 steps | average plan in round two | 0.1 |
| Plus, over 100 steps | regrets in round one | 0.05 |
| Plus, over 100 steps | gap of the next plan | 0.1 |
| Plus, over 100 steps | chances of the next plan | not pinned |
| Plus, over 100 steps | worth of an action in round one, with the average plan | 0.01 |
| Plus, over 100 steps | scores of the average plan with a leak | 0.02 |
| Plain, over 400 steps | gap and range of the average plan | 0.00001 |
| Plain, over 400 steps | average plan in round one | 0.0001 |
| Plain, over 400 steps | next plan: chances and gap | 0.001 |
| Plain, over 400 steps | regrets in round one | 0.01 |

What follows from the table:

- The limits are the measured spread, rounded up.
- Text on screen that shows such a number may differ by the same amount. A sentence may change when
  its number is that close to a limit (DECON-08).
- A long plus run must still keep rule 3 of DECON-03: the range holds the published value, and the gap after
  1,000 steps is below 0.001.

## Verification

Any implementation must reproduce every file under `vectors/learning/`, within SD-07:

1. `vectors/learning/plain-learner.json` and `vectors/learning/plus-learner.json`: 7 reports each, with 18 decisions.
2. `vectors/learning/trainer-progress.json`: 18 points.
3. `vectors/learning/trainer-plans.json`: 4 plans with 288 rows.
4. `vectors/learning/agreements.json`: all true, and the refusal.

## Dependencies

**Builds on:** DECON-01, DECON-02, DECON-03. **Blocks:** DECON-06, DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Trainer: `src/trainer.rs:22-64`. Lesson learner: `src/math.rs:454-565`.
- Engine: the method in words `pkcore 0.27.1 src/analysis/tabular/cfr.rs:1-17`, one pass
  `pkcore 0.27.1 src/analysis/tabular/cfr.rs:156-196` and `pkcore 0.27.1 src/analysis/tabular/cfr.rs:272-312`, steps
  `pkcore 0.27.1 src/analysis/tabular/cfr.rs:221-233`, next and average plan
  `pkcore 0.27.1 src/analysis/tabular/info_table.rs:86-118`.
- Tests: `src/trainer.rs:66-96`, `src/math.rs:958-1069`.
