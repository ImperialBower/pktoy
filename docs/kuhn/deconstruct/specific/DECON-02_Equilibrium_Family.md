# DECON-02: Equilibrium Family

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- A **plan** (or **strategy**) says how often to bet or call with each card at
  each moment.
- A pair of plans is a **Nash equilibrium** when neither player can do better by
  changing alone. The site calls that "perfect play".
- Kuhn poker has more than one. P1 has a single perfect plan. P0 has a whole
  family, set by one number called **alpha**.
- Alpha is how often P0 bets a Jack when opening. That bet is a bluff. Alpha can
  be anything from 0 to 1/3.
- Raise alpha, and P0's King must bet more, and P0's Queen must call more.
- Whatever alpha is, P0 loses 1/18 of a chip per hand on average. Acting first
  costs something.
- To play such a plan, the AI needs chance: it takes a random number and picks an
  action with the right odds.
- [DECON-05](DECON-05_Trainer_Hand_Flow.md) uses this to play the AI's hands. [DECON-06](DECON-06_Trainer_Study_Panels.md) shows it on screen.

## Context

This slice knows perfect play. Given alpha, it gives the odds of each action at
each of the 12 decisions, and it can turn those odds and one random number into
an action.

This epic does **not** cover:

- proving that a plan is perfect, or scoring any other plan ([DECON-03](DECON-03_Scoring_Strategies.md));
- finding such a plan by learning ([DECON-04](DECON-04_Learning_By_Self_Play.md));
- the slider and the panels that show it ([DECON-06](DECON-06_Trainer_Study_Panels.md)).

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
4. **Value.** At every α, P0 earns −1/18 per hand ([DECON-03](DECON-03_Scoring_Strategies.md)).
5. **Table order.** The full table has 12 rows: the four moments in the order
   above, with J, Q, K in each. Each row names the player, the history, the card,
   and both actions with their odds, passive action first.
6. **Alpha out of range.** The requests that serve the trainer (odds, choice and
   table) move α to the nearest end of the range. The request for a 12-number
   plan refuses it instead ([SD-04](#sd-04)).
7. **Choosing an action.** Given a draw `r` with 0 ≤ r < 1, take the passive action
   if `r` is less than its chance, else the active one.
8. **Refusals.** Refuse an unknown card, an unknown action in the history, and any
   history where nobody has a decision. Refuse an alpha that is not a number.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Equilibrium table | 12 rows of odds, in order, at six alphas | [`table.json`](vectors/equilibrium/table.json) |
| Out-of-range alpha, trainer requests | Same as the nearest end | [`clamped-alpha.json`](vectors/equilibrium/clamped-alpha.json) |
| 12-number plan | The active chances in table order; refused out of range | [`plans.json`](vectors/equilibrium/plans.json) (`accepted`, `refused`) |
| Choice | Odds and a draw give one action | [`sampling.json`](vectors/equilibrium/sampling.json) |
| Refusal | No odds where there is no decision | [`refusals.json`](vectors/equilibrium/refusals.json) |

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
action would play just as well but fail every scripted hand in [DECON-05](DECON-05_Trainer_Hand_Flow.md).

## How pktoy-kuhn does it

The odds come from the `pkcore` engine. This repo adds the clamping, the sampling
and the JSON.

**1. The family is written down, not solved**
([`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L703-L768)). Rule 2, for P0's opening:

```rust
for (card, bet_prob) in [
    (KuhnCard::Jack, alpha),
    (KuhnCard::Queen, 0.0),
    (KuhnCard::King, 3.0 * alpha),
] {
    table.insert(
        KuhnInfoSet::new(card, empty.clone()),
        vec![(KuhnAction::Check, 1.0 - bet_prob), (KuhnAction::Bet, bet_prob)],
    );
}
```

**2. A draw picks an action** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L70-L80)). Rule 7 is a running total
over the odds. The last line only matters for a draw of 1 or a rounding gap:

```rust
fn sample_action(probs: &[(KuhnAction, f64)], rand: f64) -> KuhnAction {
    let mut cumulative = 0.0;
    for (action, prob) in probs {
        cumulative += prob;
        if rand < cumulative {
            return *action;
        }
    }
    // Fallback for floating-point edge cases (e.g. rand ≈ 1.0).
    probs.last().map(|(a, _)| *a).unwrap_or(KuhnAction::Check)
}
```

**3. The trainer's requests clamp alpha** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L291-L327)). The same first
line opens all three functions of rule 6:

```rust
pub fn gto_action(p1_card: &str, history: &str, alpha: f64, rand: f64) -> String {
    let alpha = alpha.clamp(0.0, 1.0 / 3.0);
```

**4. The table fixes the row order** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L377-L413)). The four moments are
listed by hand, and the same list drives the learning panel ([DECON-06](DECON-06_Trainer_Study_Panels.md)):

```rust
// Four info-set groups in display order.
let groups: &[(u8, &str)] = &[
    (0, ""),
    (1, "Check"),
    (1, "Bet"),
    (0, "Check,Bet"),
];
let cards = [KuhnCard::Jack, KuhnCard::Queen, KuhnCard::King];
```

**5. The math page's request does not clamp** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L177-L183)). It passes
alpha straight to the engine, which refuses anything outside the range:

```rust
pub fn equilibrium(alpha: f64) -> String {
    Self::json(
        KuhnStrategy::gto(alpha)
            .map_err(|e| format!("Invalid alpha: {e}"))
            .map(|strategy| MixResult { mix: Mix::of(&TabularProfile::from(&strategy)) }),
    )
}
```

Things to notice:

- The function that serves the hint is named for P0, but the page calls it for
  either seat ([`www/index.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/index.html#L1244-L1248)).
- The refusal says "not a P1 decision point" even when the question was about P0.
- An older evaluation, [`docs/demo-evaluation.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/demo-evaluation.md#L34-L40), says alpha 1/3 is
  *the* equilibrium and that a low alpha can be exploited. Both are wrong.
  [`docs/EPIC-WEB-05_Learn_The_Math.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-05_Learn_The_Math.md#L31-L46) records the correction.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Choose alpha | Choose odds that are not an equilibrium | The AI always plays some equilibrium |
| Learner | Read any row of the table | — | Showing the odds never changes them |
| Page author | Ask for odds, a table, a plan or a choice | — | The AI's choice depends only on its own card, the history, alpha and the draw |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — The odds

- [ ] **0a.** The family of rule 2. Proves: [`table.json`](vectors/equilibrium/table.json).
- [ ] **0b.** Range handling. Proves: [`clamped-alpha.json`](vectors/equilibrium/clamped-alpha.json), [`plans.json`](vectors/equilibrium/plans.json).

### Phase 1 — Playing them

- [ ] **1a.** Choose an action from a draw. Proves: [`sampling.json`](vectors/equilibrium/sampling.json).
- [ ] **1b.** Refusals. Proves: [`refusals.json`](vectors/equilibrium/refusals.json).

## Test Plan

- **Given** α = 0.2, **when** the table is asked for, **then** the opening King bets
  0.6 and P0's Queen calls 0.5333 after `Check, Bet`. ([`table.json`](vectors/equilibrium/table.json))
- **Given** α = 0.9, **when** the table is asked for, **then** it equals the table at
  1/3. ([`clamped-alpha.json`](vectors/equilibrium/clamped-alpha.json))
- **Given** α = 0.34, **when** a plan is asked for, **then** it is refused.
  ([`plans.json`](vectors/equilibrium/plans.json))
- **Given** P1's Queen facing a bet, **when** the draw is 0.5, **then** it folds; at
  0.7 it calls. ([`sampling.json`](vectors/equilibrium/sampling.json))

## Not specified (implementer's choice)

- Whether the odds are computed or stored.
- The random source, its seed, and its quality beyond being uniform ([SD-03](#sd-03)).
- Names and shapes of the requests.
- What a draw outside 0 ≤ r < 1 does.

## Spec decisions

> <a id="sd-03"></a>**Spec decision SD-03:** Is the random source part of the contract?
> **Options:** pin a generator / pin only the step from draw to result.
> **Chosen:** pin only the step. The original uses the browser's unseeded random
> numbers, so no two sessions match. Given the draws, deals and choices are
> exact.

> <a id="sd-04"></a>**Spec decision SD-04:** What happens to an alpha outside 0 to 1/3?
> **Options:** always clamp / always refuse / keep both. **Chosen:** keep both. The
> trainer's requests clamp, because a slider rounding slightly high should still
> play. The plan request refuses, so that the math page never scores a plan other
> than the one on screen.

## Verification

Any implementation must reproduce every file under `vectors/equilibrium/`, within
[SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02) and the number tolerance of [SD-07](DECON-03_Scoring_Strategies.md#sd-07):

1. [`table.json`](vectors/equilibrium/table.json) and [`clamped-alpha.json`](vectors/equilibrium/clamped-alpha.json): every row and its order.
2. [`plans.json`](vectors/equilibrium/plans.json): the accepted plans match and the others are refused.
3. [`sampling.json`](vectors/equilibrium/sampling.json): every choice.
4. [`refusals.json`](vectors/equilibrium/refusals.json): every request is refused.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md). **Blocks:** [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-05](DECON-05_Trainer_Hand_Flow.md), [DECON-06](DECON-06_Trainer_Study_Panels.md), [DECON-07](DECON-07_Lessons_1_To_5.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- The family: [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L703-L768). Unknown decisions:
  [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L693-L695).
- Choice from a draw: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L70-L80). AI choice: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L291-L327).
- Odds without a choice: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L336-L370). Table: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L377-L413).
- 12-number plan: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L177-L183).
- Tests: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L421-L447), [`tests/strategy-table.spec.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/strategy-table.spec.ts#L58-L263).
