# DECON-03: Scoring Strategies

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- This slice answers one question: **how good is this plan?**
- The **value** is what P0 wins per hand, on average, when both players follow the plan.
- The **best reply** is the most that a player could win if the other player's half of the plan
  never changed.
- The **gap** adds up what both players are missing. A gap of 0 is perfect play.
- The trainer shows **exploitability**, which is half of the gap. The math page shows the whole gap.
  Same plan, two numbers.
- It can also say what each action is worth at one decision.
- And it can spoil a plan on purpose, with a **leak** such as "never folds", to show what a bad habit
  costs.

## Context

This slice puts numbers on plans: averages, best replies, and the worth of one action. It
also makes changed copies of a plan. Lessons 2 to 6 and the trainer's exploitability all
come from here.

This epic does **not** cover:

- where a good plan comes from ([DECON-04](DECON-04_Learning_By_Self_Play.md));
- the sentences and charts built on these numbers ([DECON-06](DECON-06_Trainer_Panels_And_Training.md), [DECON-07](DECON-07_Lessons_1_To_3.md), [DECON-08](DECON-08_Lessons_4_To_7.md)).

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
4. **Half gap.** The half gap is half of the gap. The trainer calls it exploitability ([SD-05](#sd-05)).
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
10. **One row changed.** A copy of a plan can have one row replaced. The new row must keep [DECON-02](DECON-02_Strategies_And_Opponents.md),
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
| Score | Value, best replies, gap, half gap and range for 10 plans | [`scores.json`](vectors/scoring/scores.json) |
| Worth | Every action at all 288 decisions, for 3 plans | [`action-values.json`](vectors/scoring/action-values.json) |
| Leak | Changed rows and new score, for 6 leaks in 2 seats | [`leaks.json`](vectors/scoring/leaks.json) |
| Changed row | 3 good rows with their scores, 9 refused ones | [`changed-rows.json`](vectors/scoring/changed-rows.json) |
| Refusal | Bad decisions, leaks and seats | [`refusals.json`](vectors/scoring/refusals.json) |

Notes on the vector fields:

- `best_response` is `[P0, P1]`. `value_range` is `[lowest, highest]` for P0.
- `reachable` is false when rule 8 applies, and then each entry of `values` is `null`.
- In [`action-values.json`](vectors/scoring/action-values.json), the plan where nobody bets has no worth at 246 of the 288 decisions.
- The names of leaks and seats are the original's. Only the habits matter.
- `message` is informative ([SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02)).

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
the decisions they avoid, and those are the ones a learner most needs to judge ([DECON-04](DECON-04_Learning_By_Self_Play.md)).

**Why a leak can cost nothing.** Value compares the plans as they are now. The gap compares each
half with its best answer. A player with a leak can keep the same value and still open a large
gap. Lesson 6 is built on that difference ([DECON-08](DECON-08_Lessons_4_To_7.md)).

## How pktoy-leduc does it

The engine does all the sums. [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs) builds the plans that the lessons ask about.

**1. The gap is a sum, and exploitability is half of it**
([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L466-L474)). Both names live side by side:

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

**2. A score puts the three questions together** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L412-L425)):

```rust
fn scored(plan: &LeducOpponent) -> Result<ScoreResult, ShimError> {
    let [value, _] = ProfileValue::of(plan.game(), plan.profile())?;
    let NashGap {
        best_response,
        nash_conv,
        exploitability,
    } = BestResponse::nash_gap(plan.game(), plan.profile())?;
    Ok(ScoreResult {
        value,
        best_response,
        nash_conv,
        exploitability,
    })
}
```

**3. The trainer's range comes from the same two numbers** ([`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L65-L74)). This is
rule 5, with P1's number turned around:

```rust
impl From<NashGap> for GapView {
    fn from(gap: NashGap) -> Self {
        let [first, second] = gap.best_response;
        GapView {
            nash_conv: gap.nash_conv,
            exploitability: gap.exploitability,
            value_range: [-second, first],
        }
    }
}
```

**4. An action's worth divides by the weight** ([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L846-L859)). A weight
of 0 means that the other player never leads there. That is rule 8:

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

**5. A leak is a small edit to one row** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L128-L144)). `moved` does nothing when one of the
two actions is not legal, so a leak can be applied to every row without asking first:

```rust
fn spoil(self, info_set: &LeducInfoSet, row: Row) -> Vec<f64> {
    let round_one = info_set.public.is_none();
    let pair = info_set.public == Some(info_set.rank);
    let spoiled = match self {
        Leak::NeverFolds => row.moved(LeducAction::Fold, LeducAction::Call),
        Leak::NeverRaises => row.moved(LeducAction::Raise, LeducAction::Call),
        Leak::JackNeverBluffs if round_one && info_set.rank == LeducRank::Jack => row
            .moved(LeducAction::Bet, LeducAction::Check)
            .moved(LeducAction::Raise, LeducAction::Call),
        Leak::KingAlwaysBets if round_one && info_set.rank == LeducRank::King => row.all_on_the_strongest(),
        Leak::FoldsWithoutAPair if !round_one && !pair => row.all_on(LeducAction::Fold),
        Leak::FlipsACoin => row.even(),
        Leak::JackNeverBluffs | Leak::KingAlwaysBets | Leak::FoldsWithoutAPair => row,
    };
    spoiled.chances
}
```

**6. A new row is checked twice** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L382-L396)). This function checks the length, and the
engine's `set` checks that the chances add up:

```rust
let info_set = HandText::info_set(card, public, history)?;
if plan.profile().get(&info_set).map(<[f64]>::len) != Some(chances.len()) {
    return Err(ShimError::Rows(format!("bad row for {info_set}")));
}
let mut profile = plan.profile().clone();
profile.set(info_set, chances.to_vec())?;
Ok(LeducOpponent::from_profile(profile))
```

Things to notice:

- Nothing is clamped. A bad row is an error, so the page can never score a plan that is not the one on
  the screen ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L250-L257)).
- "Nobody bets" is Random with every row pushed onto Check, or onto Call ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L376-L380)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | See how far a plan is from perfect | Mistake the half gap for the gap: the two pages say which one they show | One plan always gets the same score |
| Learner | Compare what a player earns with what they could earn | — | A score never changes the plan |
| Page author | Score, value, change and spoil plans | Get a score for a plan that breaks the rules | A bad row is refused, never repaired |

God-mode, Administrative and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Scores

- [ ] **0a.** Value of a plan. Proves: [`scores.json`](vectors/scoring/scores.json), `value`.
- [ ] **0b.** Best replies, gap, half gap and range. Proves: [`scores.json`](vectors/scoring/scores.json), all fields.

### Phase 1 — One decision

- [ ] **1a.** Worth of each action, and "no worth". Proves: [`action-values.json`](vectors/scoring/action-values.json).

### Phase 2 — Changed plans

- [ ] **2a.** Replace one row. Proves: [`changed-rows.json`](vectors/scoring/changed-rows.json).
- [ ] **2b.** Six leaks. Proves: [`leaks.json`](vectors/scoring/leaks.json).
- [ ] **2c.** Refusals. Proves: [`refusals.json`](vectors/scoring/refusals.json).

## Test Plan

- **Given** Random in both seats, **when** it is scored, **then** the value is −0.078125 and the gap is
  4.7472. ([`scores.json`](vectors/scoring/scores.json))
- **Given** Beats random as P1 against Random, **when** it is scored, **then** P1 earns 2.6597, which is
  exactly P1's best reply. ([`scores.json`](vectors/scoring/scores.json))
- **Given** Random, **when** P1 holds a King and faces a bet, **then** a fold is worth −1, a call 1.5917
  and a raise 2.5042. ([`action-values.json`](vectors/scoring/action-values.json))
- **Given** a plan where nobody bets, **when** a decision after a bet is asked for, **then** it has no
  worth. ([`action-values.json`](vectors/scoring/action-values.json))
- **Given** the King leak in P0's seat, **when** the rows are compared, **then** only P0's King rows of
  round one changed. ([`leaks.json`](vectors/scoring/leaks.json))

## Not specified (implementer's choice)

- How the averages are computed: walking the tree, sums over tables, or anything exact.
- Whether scores are kept for the next time.
- The names of the leaks in requests.
- Which best reply is used when several earn the same. The scores do not depend on it.

## Spec decisions

> <a id="sd-05"></a>**Spec decision SD-05:** Which number is "the distance from perfect play"?
> **Options:** one number everywhere / keep both. **Chosen:** keep both, under
> clear names. The trainer shows the half gap as "exploitability". The math page
> shows the whole gap. Both pages say so in their text, and the Kuhn trainer
> shows the whole gap under the first name. A rebuild must keep the two apart.

> <a id="sd-06"></a>**Spec decision SD-06:** How exact must the numbers be?
> **Options:** exact bits / a tolerance. **Chosen:** every number within
> 0.000000001, unless it comes from a long training run ([SD-07](DECON-04_Learning_By_Self_Play.md#sd-07)). Text on screen
> must match exactly, except when the number behind it is within that distance
> of a rounding boundary. An independent rebuild, made for this pack from the
> rules alone, matched every number of this epic within 0.00000000000001.

## Verification

Any implementation must reproduce every file under `vectors/scoring/`, within [SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02) and [SD-06](#sd-06):

1. [`scores.json`](vectors/scoring/scores.json): 10 plans.
2. [`action-values.json`](vectors/scoring/action-values.json): 3 plans at 288 decisions each.
3. [`leaks.json`](vectors/scoring/leaks.json): 12 changed plans, with exactly the rows that changed.
4. [`changed-rows.json`](vectors/scoring/changed-rows.json): 3 accepted, 9 refused.
5. [`refusals.json`](vectors/scoring/refusals.json): every request is refused.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Strategies_And_Opponents.md). **Blocks:** [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-06](DECON-06_Trainer_Panels_And_Training.md), [DECON-07](DECON-07_Lessons_1_To_3.md), [DECON-08](DECON-08_Lessons_4_To_7.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Leaks: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L90-L145), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L398-L410).
- Changed rows and "nobody bets": [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L356-L396).
- Score and worth: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L412-L451). Trainer's numbers: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L56-L74).
- Engine: gap [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L446-L475), best reply
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L734-L751), value and worth
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L793-L860).
- Tests: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L699-L908).
