# DECON-03: Scoring Strategies

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice scores any pair of plans for the game of DECON-01: what they earn, what
each player could earn instead, and what each action is worth at one decision.

This epic does **not** cover:

- where a plan comes from (DECON-02, DECON-04);
- advice in words, or any display (DECON-07, DECON-08).

## Status

| Component | Status |
|---|---|
| The 12-number plan and its checks | Planned |
| Value of a plan | Planned |
| Best replies and the gap | Planned |
| Value of each action at one decision | Planned |

## Goals

- Score **any** plan, not only good ones.
- Make "nobody can do better" a **number** that reaches zero.
- Refuse a bad plan instead of repairing it, so the score always belongs to the
  plan on screen.

## Scope

1. **The plan.** A plan is 12 numbers from 0 to 1, each the chance of the active
   action. The order is: P0 opens; P1 after `Check`; P1 after `Bet`; P0 after
   `Check, Bet`; with J, Q, K in each. Places 0–2 and 9–11 belong to P0. Places 3–8
   belong to P1.
2. **Bad plans.** Refuse a plan that has more or fewer than 12 numbers, or any
   number that is below 0, above 1 or not a number. Never clamp.
3. **Value.** The value is P0's average payoff over the 6 equally likely deals, when
   both follow the plan. P1's value is its negative.
4. **Best reply.** A player's best reply is the plan for their own 6 decisions that
   earns the most while the other player keeps their part of the plan.
   - It makes one choice per decision, not per deal: it cannot use the hidden card.
   - It is always pure: each chance is 0 or 1.
   - The other player's 6 places are empty in the answer.
5. **Best-reply value.** For each player, what the best reply earns, in that
   player's own chips.
6. **The gap.** `gap = best-reply value of P0 + best-reply value of P1`. It is never
   negative, and it is 0 exactly at an equilibrium. Half of it is reported beside
   it (SD-05).
7. **Value of a decision.** For a card and a history, give the value of each action,
   passive first, in the acting player's own chips:
   - take the deals the player cannot tell apart, which are the two that fit their
     card;
   - weight each by the chance that the *other* player's actions lead here;
   - average the value of the action over those weights, with both players following
     the plan afterwards.
8. **Own choices do not count.** The player's own earlier chances play no part in
   rule 7. A spot that you avoid yourself still has a value.
9. **Unreachable.** If every weight in rule 7 is zero, the decision is marked not
   reachable and both values are empty. It is not an error.
10. **Refused decisions.** Refuse an unknown card, an unknown action, or a history
    where nobody decides.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Score | Value, both best-reply values, gap, half gap and both best replies for 13 plans | `vectors/scoring/scores.json` |
| Value of a decision | All 12 decisions of the same 13 plans | `vectors/scoring/spots.json` |
| Refusal | Bad plans and bad decisions | `vectors/scoring/refusals.json` (`plans`, `spots`) |

Notes on the vector fields:

- `best_response` is the best-reply value of `[P0, P1]`.
- `best_replies` holds P0's reply, then P1's. A place of the other player is
  `null`. A place where either action is allowed says `"either"` (SD-06).
- In `vectors/scoring/spots.json`, `value` is `null` when `reachable` is false.

## Design

```
12 numbers ──► check ──┬──► value (both follow the plan)
                       ├──► best reply of P0 ─┐
                       ├──► best reply of P1 ─┴─► gap
                       └──► value of each action at one decision
```

A best reply can be found by trying all 64 pure plans of one player. It can also be
found by settling the player's later decisions first, then the earlier ones, using
the weights of rule 7. Both give the same value.

**Why weights ignore the player's own choices.** The question is "what is each action
worth if I am here?". How often the player chooses to come here cannot change that
answer. It would also make a spot the player avoids impossible to price, and those
are the spots a learner most wants to ask about.

**Why the gap and not today's loss.** A leak can cost nothing today, because the
other player has not noticed it. The gap measures what a player *could* win, so it
finds the leak anyway.

**Landmarks a rebuild can check by hand:**

- every equilibrium: value −1/18, gap 0;
- a coin flip every time: value 1/8, best replies 1/2 and 5/12, gap 11/12;
- P1's Queen never calls: P0 could earn 1/9, gap 1/6.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Score any valid plan | Get a score for a plan that was quietly changed | The score belongs to the plan that was given |
| Page author | Ask for scores and decision values | — | A best reply never uses the hidden card |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Value

- [ ] **0a.** Read and check a plan. Proves: `vectors/scoring/refusals.json` (`plans`).
- [ ] **0b.** Value of a plan. Proves: `vectors/scoring/scores.json` (`value`).

### Phase 1 — Replies and prices

- [ ] **1a.** Best replies and the gap. Proves: `vectors/scoring/scores.json`.
- [ ] **1b.** Value of each action at one decision. Proves: `vectors/scoring/spots.json`, `vectors/scoring/refusals.json`
  (`spots`).

## Test Plan

- **Given** any equilibrium, **when** it is scored, **then** the value is −1/18 and
  the gap is 0. (`vectors/scoring/scores.json`)
- **Given** a coin flip every time, **when** each player switches to their best
  reply, **then** they earn exactly the best-reply value. (`vectors/scoring/scores.json`)
- **Given** the equilibrium at α = 0, **when** P1's Queen facing a bet is priced,
  **then** it is not reachable. (`vectors/scoring/spots.json`)
- **Given** a plan of 11 numbers, **when** it is scored, **then** it is refused.
  (`vectors/scoring/refusals.json`)

## Not specified (implementer's choice)

- How the best reply is found: trying every pure plan, or working backwards.
- How a plan is stored, as long as requests use the order of rule 1.
- Which of two equal actions a best reply names (SD-06).
- The order of the additions, within SD-07.

## Spec decisions

> **Spec decision SD-05:** "Exploitability" names two different numbers. Which one is
> right? **Options:** use one meaning everywhere / keep both, named clearly.
> **Chosen:** keep both. The trainer's learning panel shows the whole gap under that
> name, and the scorer reports half of it. For a coin flip these are 0.9167 and
> 0.4583. This pack always says **gap** for the whole and **half gap** for the half.

> **Spec decision SD-06:** What does a best reply say when both actions earn the same?
> **Options:** pin the original's pick / allow either. **Chosen:** allow either. The
> original's pick depends on rounding noise. The vectors mark these places
> `"either"`: the two values are within 1e-9, or play never gets there. Best-reply
> *values* are not affected and stay binding.

> **Spec decision SD-07:** How close must numbers be? **Options:** bit for bit / within a
> tolerance. **Chosen:** within 1e-9 for every number in the engine vectors
> (DECON-01 to DECON-04). Text on screen must match exactly, with one exception: where
> the true value lies on a rounding boundary, either neighbor passes.

## Verification

Any implementation must reproduce every file under `vectors/scoring/`, within
SD-02, SD-06 and SD-07:

1. `vectors/scoring/scores.json`: every number, and every best-reply place that is not `"either"`.
2. `vectors/scoring/spots.json`: all 156 decisions, including which are not reachable.
3. `vectors/scoring/refusals.json`: every request is refused.

## Dependencies

**Builds on:** DECON-01, DECON-02. **Blocks:** DECON-04, DECON-07, DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Plan order and checks: `src/math.rs:19-59`. Score: `src/math.rs:193-195`,
  `src/math.rs:218-231`. One decision: `src/math.rs:205-207`,
  `src/math.rs:233-257`.
- Engine: best reply `pkcore 0.27.0 src/games/extensive.rs:538-580`, gap
  `pkcore 0.27.0 src/games/extensive.rs:424-475`, values
  `pkcore 0.27.0 src/games/extensive.rs:846-955`.
- Tests: `src/math.rs:433-547`.
- Two meanings of one name: `www/math.html:332-334`.
