# DECON-02: Equilibrium Family

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice knows perfect play. Given alpha, it gives the odds of each action at
each of the 12 decisions, and it can turn those odds and one random number into
an action.

This epic does **not** cover:

- proving that a plan is perfect, or scoring any other plan (DECON-03);
- finding such a plan by learning (DECON-04);
- the slider and the panels that show it (DECON-06).

## Status

| Component | Status |
|---|---|
| The equilibrium family by alpha | Planned |
| Full 12-row table | Planned |
| Sampling an action from the odds | Planned |
| Refusals | Planned |

## Goals

- Give the **exact** odds of perfect play for every alpha from 0 to 1/3.
- Make the AI's choices **repeatable**: the same odds and the same draw give the
  same action.
- Never invent odds for a moment that is not a decision.

## Scope

1. **Alpha.** Alpha (α) is the chance that P0 bets a Jack when opening. Every α
   with 0 ≤ α ≤ 1/3 gives an equilibrium.
2. **The family.** The chance of the active action (`Bet` or `Call`):

   | Moment | J | Q | K |
   |---|---|---|---|
   | P0 opens | α | 0 | 3α |
   | P1 after `Check` | 1/3 | 0 | 1 |
   | P1 after `Bet` | 0 | 1/3 | 1 |
   | P0 after `Check, Bet` | 0 | α + 1/3 | 1 |

   The passive action has the rest.
3. **P1 ignores alpha.** Only P0's odds change with it.
4. **Value.** At every α, P0 earns −1/18 per hand (DECON-03).
5. **Table order.** The full table has 12 rows: the four moments in the order
   above, with J, Q, K in each. Each row names the player, the history, the card,
   and both actions with their odds, passive action first.
6. **Alpha out of range.** The requests that serve the trainer (odds, choice and
   table) move α to the nearest end of the range. The request for a 12-number
   plan refuses it instead (SD-04).
7. **Choosing an action.** Given a draw `r` with 0 ≤ r < 1, take the passive action
   if `r` is less than its chance, else the active one.
8. **Refusals.** Refuse an unknown card, an unknown action in the history, and any
   history where nobody has a decision. Refuse an alpha that is not a number.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Equilibrium table | 12 rows of odds, in order, at six alphas | `vectors/equilibrium/table.json` |
| Out-of-range alpha, trainer requests | Same as the nearest end | `vectors/equilibrium/clamped-alpha.json` |
| 12-number plan | The active chances in table order; refused out of range | `vectors/equilibrium/plans.json` (`accepted`, `refused`) |
| Choice | Odds and a draw give one action | `vectors/equilibrium/sampling.json` |
| Refusal | No odds where there is no decision | `vectors/equilibrium/refusals.json` |

## Design

```
alpha ──► 12 rows of odds ──┬──► table, hint, 12-number plan
                            └──► + one draw ──► the AI's action
```

**Why the King bets three times as often as the Jack.** Facing a bet, P1's Queen
wins a call against the Jack and loses it against the King. A call breaks even when
one bet in four is a bluff. That needs three King bets for each Jack bet, so the
King bets 3α, and α cannot pass 1/3.

**Why the Queen's calls rise with alpha.** When the King bets more, a check by P0
means a weaker hand. P1's Jack could then bluff for free. P0's Queen calls more,
at α + 1/3, to stop that.

**Why the passive action takes the low draws.** A test, or a replay, can then force
an action by choosing the draw. A rebuild that gave the low draws to the active
action would play just as well but fail every scripted hand in DECON-05.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose alpha | Choose odds that are not an equilibrium | The AI always plays some equilibrium |
| Learner | Read any row of the table | — | Showing the odds never changes them |
| Page author | Ask for odds, a table, a plan or a choice | — | The AI's choice depends only on its own card, the history, alpha and the draw |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — The odds

- [ ] **0a.** The family of rule 2. Proves: `vectors/equilibrium/table.json`.
- [ ] **0b.** Range handling. Proves: `vectors/equilibrium/clamped-alpha.json`, `vectors/equilibrium/plans.json`.

### Phase 1 — Playing them

- [ ] **1a.** Choose an action from a draw. Proves: `vectors/equilibrium/sampling.json`.
- [ ] **1b.** Refusals. Proves: `vectors/equilibrium/refusals.json`.

## Test Plan

- **Given** α = 0.2, **when** the table is asked for, **then** the opening King bets
  0.6 and P0's Queen calls 0.5333 after `Check, Bet`. (`vectors/equilibrium/table.json`)
- **Given** α = 0.9, **when** the table is asked for, **then** it equals the table at
  1/3. (`vectors/equilibrium/clamped-alpha.json`)
- **Given** α = 0.34, **when** a plan is asked for, **then** it is refused.
  (`vectors/equilibrium/plans.json`)
- **Given** P1's Queen facing a bet, **when** the draw is 0.5, **then** it folds; at
  0.7 it calls. (`vectors/equilibrium/sampling.json`)

## Not specified (implementer's choice)

- Whether the odds are computed or stored.
- The random source, its seed, and its quality beyond being uniform (SD-03).
- Names and shapes of the requests.
- What a draw outside 0 ≤ r < 1 does.

## Spec decisions

> **Spec decision SD-03:** Is the random source part of the contract?
> **Options:** pin a generator / pin only the step from draw to result.
> **Chosen:** pin only the step. The original uses the browser's unseeded random
> numbers, so no two sessions match. Given the draws, deals and choices are
> exact.

> **Spec decision SD-04:** What happens to an alpha outside 0 to 1/3?
> **Options:** always clamp / always refuse / keep both. **Chosen:** keep both. The
> trainer's requests clamp, because a slider rounding slightly high should still
> play. The plan request refuses, so that the math page never scores a plan other
> than the one on screen.

## Verification

Any implementation must reproduce every file under `vectors/equilibrium/`, within
SD-02 and the number tolerance of SD-07:

1. `vectors/equilibrium/table.json` and `vectors/equilibrium/clamped-alpha.json`: every row and its order.
2. `vectors/equilibrium/plans.json`: the accepted plans match and the others are refused.
3. `vectors/equilibrium/sampling.json`: every choice.
4. `vectors/equilibrium/refusals.json`: every request is refused.

## Dependencies

**Builds on:** DECON-01. **Blocks:** DECON-03, DECON-04, DECON-05, DECON-06, DECON-07.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- The family: `pkcore 0.27.0 src/games/kuhn.rs:703-768`. Unknown decisions:
  `pkcore 0.27.0 src/games/kuhn.rs:693-695`.
- Choice from a draw: `src/lib.rs:70-80`. AI choice: `src/lib.rs:291-327`.
- Odds without a choice: `src/lib.rs:336-370`. Table: `src/lib.rs:377-413`.
- 12-number plan: `src/math.rs:177-183`.
- Tests: `src/math.rs:421-447`, `tests/strategy-table.spec.ts:58-263`.
