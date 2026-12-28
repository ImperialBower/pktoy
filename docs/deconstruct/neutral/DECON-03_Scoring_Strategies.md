# DECON-03: Scoring Strategies

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice puts numbers on plans: averages, best replies, and the worth of one action. It
also makes changed copies of a plan. Lessons 2 to 6 and the trainer's exploitability all
come from here.

This epic does **not** cover:

- where a good plan comes from (DECON-04);
- the sentences and charts built on these numbers (DECON-06, DECON-07, DECON-08).

## Status

| Component | Status |
|---|---|
| Value and best replies | Planned |
| Gap, half gap and the range of the game's value | Planned |
| Worth of each action at a decision | Planned |
| Changed copies: one row, six leaks, nobody bets | Planned |
| Refusals | Planned |

## Goals

- Every number is an **exact average** over all deals and cards, not a sample.
- What a player **wins** and what a player **could win** stay two separate numbers.
- Changing a plan makes a **new** plan. The old one can still be compared with it.

## Scope

1. **Value.** The value of a plan is P0's average payoff per hand when both players follow it,
   over all deals and public cards. P1's average is the same number with the other sign.
2. **Best reply.** For each seat, the best reply value is the highest average payoff that a
   player in that seat can get, while the other seat follows the plan. The player must do the
   same thing wherever they see the same thing: one action for each decision.
3. **Gap.** The gap is P0's best reply value plus P1's. It is 0 at perfect play and never below.
4. **Half gap.** The half gap is half of the gap. The trainer calls it exploitability (SD-05).
5. **Range.** The value of the game under perfect play is never below minus P1's best reply value,
   and never above P0's best reply value. The distance between the two ends is the gap.
6. **Missing.** What a player is missing is their best reply value minus what they earn now. The two
   missing amounts add up to the gap.
7. **Worth of an action.** At one decision, the worth of an action is the average payoff to the
   player who acts, if they take that action now and both players follow the plan afterwards:
   - the average is over the hidden card, and over the public card if it is still to come;
   - each possibility counts by its chance in the deal times the chance that the **other** player's
     choices led there;
   - the player's own earlier choices do not count, so a decision they avoid still has a worth.
8. **No worth.** If the other player's choices never lead to a decision, its actions have no worth,
   and the answer says so.
9. **Nobody bets.** This plan always checks, and calls if it faces a bet.
10. **One row changed.** A copy of a plan can have one row replaced. The new row must keep DECON-02,
    rule 1.
11. **Leaks.** A copy of a plan can have one of six bad habits in **one** seat. The other seat plays
    as before. What the habit does not mention stays as it was:
    - **never folds**: the chance to fold moves to the call;
    - **never raises**: the chance to raise moves to the call. Bets stay;
    - **Jack never bluffs**: with a Jack in round one, the chance to bet moves to the check, and the
      chance to raise moves to the call;
    - **King always bets**: with a King in round one, it bets, raises a bet, and calls a raise;
    - **folds without a pair**: in round two with no pair, it folds to every bet and raise;
    - **flips a coin**: every legal action is equally likely.
12. **Refusals.** These requests are refused, and no plan changes:
    - a new row with the wrong number of chances, a chance below 0, a chance that is not a number, or
      a sum that is not 1;
    - a decision that does not exist, or where no player is to act;
    - an unknown leak, or a seat other than 0 and 1.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Score | Value, best replies, gap, half gap and range for 10 plans | `vectors/scoring/scores.json` |
| Worth | Every action at all 288 decisions, for 3 plans | `vectors/scoring/action-values.json` |
| Leak | Changed rows and new score, for 6 leaks in 2 seats | `vectors/scoring/leaks.json` |
| Changed row | 3 good rows with their scores, 9 refused ones | `vectors/scoring/changed-rows.json` |
| Refusal | Bad decisions, leaks and seats | `vectors/scoring/refusals.json` |

Notes on the vector fields:

- `best_response` is `[P0, P1]`. `value_range` is `[lowest, highest]` for P0.
- `reachable` is false when rule 8 applies, and then each entry of `values` is `null`.
- In `vectors/scoring/action-values.json`, the plan where nobody bets has no worth at 246 of the 288 decisions.
- The names of leaks and seats are the original's. Only the habits matter.
- `message` is informative (SD-02).

## Design

```
                      plan
        ┌──────────────┼───────────────────┐
  both follow it   P0 best reply      P1 best reply
        │              │                   │
      value v         b0                  b1
                       └─── gap = b0 + b1 ─┘
   P0 is missing b0 − v        P1 is missing b1 + v
   perfect value is between −b1 and b0

  Random:   v = −0.0781   b0 = 2.0875   b1 = 2.6597   gap = 4.7472
```

**Why the best reply may not look at the hidden card.** A reply that chose with both cards in view
would win far more, and the number would mean nothing: no player can play that way. So the choice
is made once for each decision, with all the hidden cards weighed together.

**Why the player's own choices are left out of an action's worth.** The question is "what if I am
here?" and not "how often am I here?". Counting the player's own choices would give no answer at
the decisions they avoid, and those are the ones a learner most needs to judge (DECON-04).

**Why a leak can cost nothing.** Value compares the plans as they are now. The gap compares each
half with its best answer. A player with a leak can keep the same value and still open a large
gap. Lesson 6 is built on that difference (DECON-08).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | See how far a plan is from perfect | Mistake the half gap for the gap: the two pages say which one they show | One plan always gets the same score |
| Learner | Compare what a player earns with what they could earn | — | A score never changes the plan |
| Page author | Score, value, change and spoil plans | Get a score for a plan that breaks the rules | A bad row is refused, never repaired |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Scores

- [ ] **0a.** Value of a plan. Proves: `vectors/scoring/scores.json`, `value`.
- [ ] **0b.** Best replies, gap, half gap and range. Proves: `vectors/scoring/scores.json`, all fields.

### Phase 1 — One decision

- [ ] **1a.** Worth of each action, and "no worth". Proves: `vectors/scoring/action-values.json`.

### Phase 2 — Changed plans

- [ ] **2a.** Replace one row. Proves: `vectors/scoring/changed-rows.json`.
- [ ] **2b.** Six leaks. Proves: `vectors/scoring/leaks.json`.
- [ ] **2c.** Refusals. Proves: `vectors/scoring/refusals.json`.

## Test Plan

- **Given** Random in both seats, **when** it is scored, **then** the value is −0.078125 and the gap is
  4.7472. (`vectors/scoring/scores.json`)
- **Given** Beats random as P1 against Random, **when** it is scored, **then** P1 earns 2.6597, which is
  exactly P1's best reply. (`vectors/scoring/scores.json`)
- **Given** Random, **when** P1 holds a King and faces a bet, **then** a fold is worth −1, a call 1.5917
  and a raise 2.5042. (`vectors/scoring/action-values.json`)
- **Given** a plan where nobody bets, **when** a decision after a bet is asked for, **then** it has no
  worth. (`vectors/scoring/action-values.json`)
- **Given** the King leak in P0's seat, **when** the rows are compared, **then** only P0's King rows of
  round one changed. (`vectors/scoring/leaks.json`)

## Not specified (implementer's choice)

- How the averages are computed: walking the tree, sums over tables, or anything exact.
- Whether scores are kept for the next time.
- The names of the leaks in requests.
- Which best reply is used when several earn the same. The scores do not depend on it.

## Spec decisions

> **Spec decision SD-05:** Which number is "the distance from perfect play"?
> **Options:** one number everywhere / keep both. **Chosen:** keep both, under
> clear names. The trainer shows the half gap as "exploitability". The math page
> shows the whole gap. Both pages say so in their text, and the Kuhn trainer
> shows the whole gap under the first name. A rebuild must keep the two apart.

> **Spec decision SD-06:** How exact must the numbers be?
> **Options:** exact bits / a tolerance. **Chosen:** every number within
> 0.000000001, unless it comes from a long training run (SD-07). Text on screen
> must match exactly, except when the number behind it is within that distance
> of a rounding boundary. An independent rebuild, made for this pack from the
> rules alone, matched every number of this epic within 0.00000000000001.

## Verification

Any implementation must reproduce every file under `vectors/scoring/`, within SD-02 and SD-06:

1. `vectors/scoring/scores.json`: 10 plans.
2. `vectors/scoring/action-values.json`: 3 plans at 288 decisions each.
3. `vectors/scoring/leaks.json`: 12 changed plans, with exactly the rows that changed.
4. `vectors/scoring/changed-rows.json`: 3 accepted, 9 refused.
5. `vectors/scoring/refusals.json`: every request is refused.

## Dependencies

**Builds on:** DECON-01, DECON-02. **Blocks:** DECON-04, DECON-06, DECON-07, DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Leaks: `src/math.rs:90-145`, `src/math.rs:398-410`.
- Changed rows and "nobody bets": `src/math.rs:356-396`.
- Score and worth: `src/math.rs:412-451`. Trainer's numbers: `src/opponent.rs:56-74`.
- Engine: gap `pkcore 0.27.1 src/games/extensive.rs:446-475`, best reply
  `pkcore 0.27.1 src/games/extensive.rs:734-751`, value and worth
  `pkcore 0.27.1 src/games/extensive.rs:793-860`.
- Tests: `src/math.rs:699-908`.
