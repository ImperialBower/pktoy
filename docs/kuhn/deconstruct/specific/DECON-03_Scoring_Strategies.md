# DECON-03: Scoring Strategies

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- This slice is the calculator. Give it a **plan** for both players, and it says
  how good the plan is.
- A plan is 12 numbers. Each one is the chance to bet or call with one card at one
  moment.
- The **value** is what P0 wins per hand, on average, if both follow the plan.
- The **best reply** is the plan a player would pick if they knew exactly what the
  other one does.
- What a player is **missing** is the best reply's earnings minus today's earnings.
- Add both players' missing chips and you get the **gap**. A gap of 0 means nobody
  can improve: a Nash equilibrium.
- It can also price one moment: "with a Queen, facing a bet, a call is worth −0.67
  and a fold is worth −1".
- Sometimes a moment has no price, because the other player never lets you get
  there.
- The lessons ([DECON-07](DECON-07_Lessons_1_To_5.md), [DECON-08](DECON-08_Lessons_6_To_7.md)) are built on these answers.

## Context

This slice scores any pair of plans for the game of [DECON-01](DECON-01_Game_Rules_And_Tree.md): what they earn, what
each player could earn instead, and what each action is worth at one decision.

This epic does **not** cover:

- where a plan comes from ([DECON-02](DECON-02_Equilibrium_Family.md), [DECON-04](DECON-04_Learning_By_Self_Play.md));
- advice in words, or any display ([DECON-07](DECON-07_Lessons_1_To_5.md), [DECON-08](DECON-08_Lessons_6_To_7.md)).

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
   it ([SD-05](#sd-05)).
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
| Score | Value, both best-reply values, gap, half gap and both best replies for 13 plans | [`scores.json`](vectors/scoring/scores.json) |
| Value of a decision | All 12 decisions of the same 13 plans | [`spots.json`](vectors/scoring/spots.json) |
| Refusal | Bad plans and bad decisions | [`refusals.json`](vectors/scoring/refusals.json) (`plans`, `spots`) |

Notes on the vector fields:

- `best_response` is the best-reply value of `[P0, P1]`.
- `best_replies` holds P0's reply, then P1's. A place of the other player is
  `null`. A place where either action is allowed says `"either"` ([SD-06](#sd-06)).
- In [`spots.json`](vectors/scoring/spots.json), `value` is `null` when `reachable` is false.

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

## How pktoy-kuhn does it

[`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs) turns 12 numbers into a strategy and hands it to the `pkcore`
engine, which does the sums.

**1. The plan is checked, then stored as pairs** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L37-L51)). This is
rule 2. The test also fails for a value that is not a number:

```rust
fn profile(mix: &[f64]) -> Result<TabularProfile<KuhnInfoSet>, String> {
    if mix.len() != Self::LEN {
        return Err(format!("Expected {} numbers, got {}", Self::LEN, mix.len()));
    }
    let mut profile = TabularProfile::default();
    for (info_set, &chance) in Self::info_sets().zip(mix) {
        if !(0.0..=1.0).contains(&chance) {
            return Err(format!("The chance at {info_set} must be from 0 to 1, got {chance}"));
        }
        profile
            .set(info_set, vec![1.0 - chance, chance])
            .map_err(|e| e.to_string())?;
    }
    Ok(profile)
}
```

**2. One request gathers the whole score** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L218-L231)):

```rust
fn scored(profile: &TabularProfile<KuhnInfoSet>) -> Result<ScoreResult, PKError> {
    let [value, _] = ProfileValue::of(&KuhnGame, profile)?;
    let NashGap { best_response, nash_conv, exploitability } = BestResponse::nash_gap(&KuhnGame, profile)?;
    Ok(ScoreResult {
        value,
        // …
        replies: [
            Mix::of(&BestResponse::strategy(&KuhnGame, profile, 0)?),
            Mix::of(&BestResponse::strategy(&KuhnGame, profile, 1)?),
        ],
    })
}
```

**3. The best reply settles later decisions first**
([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L732-L762)). `reach` is chance times the other
player's part, as in rule 7. The strict `>` keeps the first action on a tie:

```rust
fn choices(&self) -> Vec<usize> {
    let mut choices = vec![0; self.sets.len()];
    for (index, set) in self.sets.iter().enumerate().rev() {
        let mut best = f64::NEG_INFINITY;
        for action in 0..set.actions {
            let value: f64 = set
                .states
                .iter()
                .map(|(children, reach)| reach * self.value(children[action], &choices))
                .sum();
            if value > best {
                best = value;
                choices[index] = action;
            }
        }
    }
    choices
}
```

**4. The gap has two names** ([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L466-L474)):

```rust
pub fn new(best_response: [f64; 2]) -> Self {
    let nash_conv = best_response[0] + best_response[1];
    NashGap {
        best_response,
        nash_conv,
        exploitability: nash_conv / 2.0,
    }
}
```

**5. One decision is a weighted average**
([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L846-L859)). A total weight of zero is the
unreachable case of rule 9:

```rust
let mut walk = ValueWalk::new(game, profile, Some(info_set));
walk.visit(&game.root(), 1.0, [1.0, 1.0], false)?;
let spot = walk.spot.ok_or(PKError::Misaligned)?;
if spot.weight > 0.0 {
    Ok(Some(spot.sums.iter().map(|sum| sum / spot.weight).collect()))
} else {
    Ok(None)
}
```

Things to notice:

- At an equilibrium many actions tie, and rounding noise near 1e-17 picks the
  winner. That is why [`scores.json`](vectors/scoring/scores.json) says `"either"` there ([SD-06](#sd-06)).
- The gap can come out as ±1e-16 instead of 0.
- The trainer's panel calls the whole gap "Exploitability". This request gives that
  name to half of it ([SD-05](#sd-05)). Lesson 6 explains the difference to readers
  ([`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html#L332-L334)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Score any valid plan | Get a score for a plan that was quietly changed | The score belongs to the plan that was given |
| Page author | Ask for scores and decision values | — | A best reply never uses the hidden card |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Value

- [ ] **0a.** Read and check a plan. Proves: [`refusals.json`](vectors/scoring/refusals.json) (`plans`).
- [ ] **0b.** Value of a plan. Proves: [`scores.json`](vectors/scoring/scores.json) (`value`).

### Phase 1 — Replies and prices

- [ ] **1a.** Best replies and the gap. Proves: [`scores.json`](vectors/scoring/scores.json).
- [ ] **1b.** Value of each action at one decision. Proves: [`spots.json`](vectors/scoring/spots.json), [`refusals.json`](vectors/scoring/refusals.json)
  (`spots`).

## Test Plan

- **Given** any equilibrium, **when** it is scored, **then** the value is −1/18 and
  the gap is 0. ([`scores.json`](vectors/scoring/scores.json))
- **Given** a coin flip every time, **when** each player switches to their best
  reply, **then** they earn exactly the best-reply value. ([`scores.json`](vectors/scoring/scores.json))
- **Given** the equilibrium at α = 0, **when** P1's Queen facing a bet is priced,
  **then** it is not reachable. ([`spots.json`](vectors/scoring/spots.json))
- **Given** a plan of 11 numbers, **when** it is scored, **then** it is refused.
  ([`refusals.json`](vectors/scoring/refusals.json))

## Not specified (implementer's choice)

- How the best reply is found: trying every pure plan, or working backwards.
- How a plan is stored, as long as requests use the order of rule 1.
- Which of two equal actions a best reply names ([SD-06](#sd-06)).
- The order of the additions, within [SD-07](#sd-07).

## Spec decisions

> <a id="sd-05"></a>**Spec decision SD-05:** "Exploitability" names two different numbers. Which one is
> right? **Options:** use one meaning everywhere / keep both, named clearly.
> **Chosen:** keep both. The trainer's learning panel shows the whole gap under that
> name, and the scorer reports half of it. For a coin flip these are 0.9167 and
> 0.4583. This pack always says **gap** for the whole and **half gap** for the half.

> <a id="sd-06"></a>**Spec decision SD-06:** What does a best reply say when both actions earn the same?
> **Options:** pin the original's pick / allow either. **Chosen:** allow either. The
> original's pick depends on rounding noise. The vectors mark these places
> `"either"`: the two values are within 1e-9, or play never gets there. Best-reply
> *values* are not affected and stay binding.

> <a id="sd-07"></a>**Spec decision SD-07:** How close must numbers be? **Options:** bit for bit / within a
> tolerance. **Chosen:** within 1e-9 for every number in the engine vectors
> ([DECON-01](DECON-01_Game_Rules_And_Tree.md) to [DECON-04](DECON-04_Learning_By_Self_Play.md)). Text on screen must match exactly, with one exception: where
> the true value lies on a rounding boundary, either neighbor passes.

## Verification

Any implementation must reproduce every file under `vectors/scoring/`, within
[SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02), [SD-06](#sd-06) and [SD-07](#sd-07):

1. [`scores.json`](vectors/scoring/scores.json): every number, and every best-reply place that is not `"either"`.
2. [`spots.json`](vectors/scoring/spots.json): all 156 decisions, including which are not reachable.
3. [`refusals.json`](vectors/scoring/refusals.json): every request is refused.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Equilibrium_Family.md). **Blocks:** [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-07](DECON-07_Lessons_1_To_5.md), [DECON-08](DECON-08_Lessons_6_To_7.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Plan order and checks: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L19-L59). Score: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L193-L195),
  [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L218-L231). One decision: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L205-L207),
  [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L233-L257).
- Engine: best reply [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L538-L580), gap
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L424-L475), values
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/extensive.rs#L846-L955).
- Tests: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L433-L547).
- Two meanings of one name: [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html#L332-L334).
