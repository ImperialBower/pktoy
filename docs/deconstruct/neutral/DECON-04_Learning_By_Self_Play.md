# DECON-04: Learning By Self Play

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice finds an equilibrium of the game of DECON-01 by self-play. The original has
two learners with different update rules, and people can see the numbers of both.

This epic does **not** cover:

- the panel or the lesson that shows the numbers (DECON-06, DECON-08);
- other learning methods, such as sampling or discounted regret.

## Status

| Component | Status |
|---|---|
| Shared rules: regrets, next plan, average plan | Planned |
| Trainer learner (updates after each deal) | Planned |
| Lesson learner (updates after all six deals) | Planned |
| Learned alpha and the matching equilibrium | Planned |

## Goals

- Reach an equilibrium **from the rules alone**.
- Give **repeatable** numbers: there is no randomness anywhere.
- Let the lesson learner **show its working**: every regret, the next plan and the
  average plan.

## Scope

**Both learners**

1. **Memory.** For each of the 12 decisions, keep two running totals for each action:
   a **regret** and a **weight**. All start at 0.
2. **Next plan.** At a decision, set negative regrets to 0 and share the play in
   proportion to what is left. If nothing is left, play each action half the time.
3. **One round.** Play all 6 deals, in the order of DECON-01. In each deal, walk every
   betting line, for both players at once.
4. **Update at a decision,** after the lines below it have been valued. Let `mine`
   and `theirs` be the chance that the acting player's own actions, and the other
   player's actions, lead here in this deal. Let `v(a)` be the value of action `a` to
   the acting player, and `v` the value of the whole plan there. For each action:
   - `regret(a) += c × theirs × (v(a) − v)`, where `c` differs by learner;
   - `weight(a) += mine × chance of a in this round's plan`.
5. **Average plan.** The share of each action in the weights. If they are all 0, half
   and half.
6. **Never reset.** Regrets may go below 0 and stay there. Every round counts the
   same.
7. **Zero rounds** is valid and gives a coin flip everywhere.

**Trainer learner**

8. Here `c = 1`, and the plan is worked out **again for each deal** from the current
   regrets. Later deals in a round already see the updates of earlier deals.
9. Each request starts from nothing and runs the number of rounds asked for.
10. It reports the gap of the average plan (DECON-03) as "exploitability" (SD-05).
11. **Learned alpha.** This is the average plan's chance that P0 opens a Jack with a
    bet, limited to the range 0 to 1/3. The report pairs the average plan with the
    equilibrium at that alpha.

**Lesson learner**

12. Here `c = 1/6`, the chance of one deal, and the plan is **frozen for the whole
    round**. All six deals use the plan from the start of the round.
13. It keeps its place. It can run any number of rounds more, and running 0 rounds
    only reports.
14. Running 10 rounds and then 90 gives the same result as running 100.
15. It reports the rounds so far, both regrets of all 12 decisions, the next plan, the
    average plan, and the gap of each of those two plans.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Trainer learner | Gap, learned alpha, average plan and matching equilibrium after 0 to 100,000 rounds | `vectors/learning/trainer-learner.json` |
| Lesson learner | Regrets, both plans and both gaps after 0 to 10,000 rounds | `vectors/learning/lesson-learner.json` |
| Batches | 10, then 0, then 90 rounds | `vectors/learning/split-runs.json` |

Notes on the vector fields:

- Plans use the 12-number order of DECON-03.
- `regrets` holds `[passive, active]` for each decision, in that same order.
- `next` is the plan the coming round will play.

## Design

```
one round, trainer learner            one round, lesson learner
  deal 1: plan from regrets             plan from regrets, once
          walk, update                  deal 1: walk, update
  deal 2: plan from regrets again       deal 2: walk, update   (same plan)
          walk, update                  …
  …                                     deal 6: walk, update
```

**Why the average and not the last plan.** Each plan is a reaction to the last
mistake, so it overshoots. The overshoots cancel in the average. After 1,000 rounds
of the lesson learner, the average plan's gap is 0.0145 while the next plan's gap is
still 0.4301.

**Why `mine` is in the weight but not in the regret.** Regret asks what an action
would have earned if the player had come here on purpose. The average plan must count
how often the player really came.

**Why the learned alpha matters.** The game has many equilibria, and a learner
settles on one of them, near α = 0.22 for the trainer learner. Compared with a fixed
α = 1/3, a good result would look like a miss.

**Landmarks:**

| Rounds | Trainer learner gap | Lesson learner gap |
|---|---|---|
| 0 | 0.9167 | 0.9167 |
| 1 | 0.6667 | 0.9167 |
| 10 | 0.1823 | 0.1924 |
| 100 | 0.0466 | 0.0513 |
| 1,000 | 0.0130 | 0.0145 |
| 10,000 | 0.0030 | 0.0046 |

The gap falls as a trend, not at every step. The trainer learner's gap rises from
0.6667 to 0.6979 between rounds 1 and 2.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Run rounds and read every total | Change a regret or a plan | The learner knows only the rules |
| Page author | Start a learner, run it and read its report | — | Asking for a report never changes the state |
| Performant *(lens)* | — | — | Informative: time grows with the number of rounds, about 7 ms for 1,000 rounds of the lesson learner |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Shared rules

- [ ] **0a.** Totals, next plan and average plan at zero rounds. Proves: the first
  entries of `vectors/learning/trainer-learner.json` and `vectors/learning/lesson-learner.json`.

### Phase 1 — Two learners

- [ ] **1a.** Lesson learner, one round at a time. Proves: `vectors/learning/lesson-learner.json`.
- [ ] **1b.** Batches. Proves: `vectors/learning/split-runs.json`.
- [ ] **1c.** Trainer learner with learned alpha. Proves: `vectors/learning/trainer-learner.json`.

## Test Plan

- **Given** a new lesson learner, **when** it runs 1 round, **then** P1's King facing
  a bet has regrets −1/4 and +1/4. (`vectors/learning/lesson-learner.json`)
- **Given** 1 round of each learner, **when** the average plans are compared, **then**
  the lesson learner still flips coins and the trainer learner does not.
  (`vectors/learning/lesson-learner.json`, `vectors/learning/trainer-learner.json`)
- **Given** a lesson learner after 10 rounds, **when** it runs 0 and then 90 more,
  **then** it equals 100 rounds at once. (`vectors/learning/split-runs.json`)
- **Given** 0 rounds, **when** the trainer learner reports, **then** its learned alpha
  is 1/3, not 1/2. (`vectors/learning/trainer-learner.json`)

## Not specified (implementer's choice)

- How totals are stored, and whether the betting lines are walked by recursion.
- Whether long runs are split up, moved off the main thread, or reported as they go.
- A limit on the number of rounds.
- Whether the trainer learner reuses earlier work, if the numbers stay the same.

## Spec decisions

> **Spec decision SD-08:** Two learners give different numbers. What binds a rebuild?
> **Options:** pin both / pin the lesson learner only / pin only the properties.
> **Chosen:** pin both. People see both sets of numbers, and each algorithm is stated
> exactly in Scope. An independent port written from these rules matched every
> learning vector bit for bit, up to 100,000 rounds.

## Verification

Any implementation must reproduce every file under `vectors/learning/`, within
SD-07:

1. `vectors/learning/trainer-learner.json`: gap, alpha, average plan and equilibrium at every count.
2. `vectors/learning/lesson-learner.json`: every regret, both plans and both gaps at every count.
3. `vectors/learning/split-runs.json`: the last report equals the report after 100 rounds in
   `vectors/learning/lesson-learner.json`.

## Dependencies

**Builds on:** DECON-01, DECON-02, DECON-03. **Blocks:** DECON-06, DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Trainer requests: `src/lib.rs:423-488`. Learned alpha:
  `src/lib.rs:167-183`.
- Lesson learner: `src/math.rs:260-347`.
- Engine: trainer learner `pkcore 0.27.0 src/games/kuhn.rs:880-1102`, lesson learner
  `pkcore 0.27.0 src/analysis/tabular/cfr.rs:157-312`.
- Tests: `src/lib.rs:516-533`, `src/math.rs:549-671`.
- Design history: `docs/EPIC-WEB-03_CFR_Convergence_Panel.md` compared against a
  fixed alpha of 1/3; `docs/EPIC-WEB-05_Learn_The_Math.md:44-46` changed that.
