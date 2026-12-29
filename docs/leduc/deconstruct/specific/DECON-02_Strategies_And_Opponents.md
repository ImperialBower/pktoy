# DECON-02: Strategies And Opponents

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- A **plan** says what to do in every situation. For Leduc that is 288 rows, one for each
  **decision**, and each row says how often to take each action.
- One plan covers both seats, so it can play against you from either side.
- This slice has two ready-made plans:
  - **Random** picks every legal action equally often and never looks at its cards;
  - **Beats random** wins the most that anyone can win against Random.
- A third kind comes from training ([DECON-04](DECON-04_Learning_By_Self_Play.md)). It arrives as text, and this slice checks it before use.
- To act, the opponent looks up its row and lets a random number choose.
- The strategy grid on the trainer page is just these rows, laid out as a table.

## Context

This slice covers what a plan is, the two plans that need no training, and how a plan
turns into an action. The trainer page plays against these plans, and the math page scores
them.

This epic does **not** cover:

- how good a plan is ([DECON-03](DECON-03_Scoring_Strategies.md));
- how a plan is learned ([DECON-04](DECON-04_Learning_By_Self_Play.md));
- the panels and the grid on screen ([DECON-06](DECON-06_Trainer_Panels_And_Training.md)).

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

1. **Plan.** A plan has one row for each of the 288 decisions ([DECON-01](DECON-01_Game_Rules_And_Tree.md), rule 13). A row has one
   chance for each legal action, in the order of [DECON-01](DECON-01_Game_Rules_And_Tree.md), rule 7. No chance is below 0, and each
   row adds up to 1 within 0.000000001.
2. **Random.** Every legal action has the same chance: 1/2 each, or 1/3 each.
3. **Beats random.** For each seat, its rows are the best reply ([DECON-03](DECON-03_Scoring_Strategies.md), rule 2) to a Random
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
| Decision | All 288, with the player and the legal actions | [`decisions.json`](vectors/strategies/decisions.json) |
| Beats random | What it plays at all 288, and what each action is worth there | [`beats-random.json`](vectors/strategies/beats-random.json) |
| Choice | 3 plans at 8 positions with 9 draws each | [`choosing.json`](vectors/strategies/choosing.json) |
| Block | All 16 blocks of one uneven plan | [`grid.json`](vectors/strategies/grid.json) |
| Loading | 15 texts, accepted or refused | [`loading.json`](vectors/strategies/loading.json) |
| Refusal | Requests with no player to act, and bad blocks | [`refusals.json`](vectors/strategies/refusals.json) |

Notes on the vector fields:

- `equal_best` lists the actions within 0.000000001 of the best one. It always has one entry.
- `values` in [`beats-random.json`](vectors/strategies/beats-random.json) is what each action earns the player against
  Random, if the player goes on with best replies.
- `uneven` and the plan in [`grid.json`](vectors/strategies/grid.json) are the same made-up plan. All its chances are
  quarters, so its numbers are exact. Its full rows are in [`action-values.json`](vectors/scoring/action-values.json), under
  `uneven play`.
- `message` is informative ([SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02)).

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
habits can win more than 3 from it ([DECON-03](DECON-03_Scoring_Strategies.md)).

**Why loading is strict.** A trained plan crosses from one part of the program to another as
text. A missing row would stop a hand in the middle. Checking once, at the door, means that
play never has to.

## How pktoy-leduc does it

**1. Random is built by walking the game** ([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L278-L302)). Every
decision that the walk meets gets an even row. This walk is also what "all 288 decisions"
means later, when a loaded plan is checked:

```rust
Turn::Player(player) => {
    let actions = game.legal_actions(&state);
    let count = u32::try_from(actions.len()).map_err(|_| PKError::InvalidLength)?;
    if count == 0 {
        return Err(PKError::InvalidAction);
    }
    profile.set(
        game.info_set(&state, player)?,
        vec![1.0 / f64::from(count); actions.len()],
    )?;
    for action in actions {
        pending.push(game.apply(&state, action)?);
    }
```

**2. Beats random is two best replies glued together** ([`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L163-L173)):

```rust
fn build_beats_random() -> Result<Self, ShimError> {
    let LeducOpponent { game, profile: random } = Self::build_random()?;
    // Each reply holds one seat's rows, so the two together fill both seats.
    let mut profile = TabularProfile::default();
    for player in 0..2 {
        for (info_set, probs) in BestResponse::strategy(&game, &random, player)?.iter() {
            profile.set(info_set.clone(), probs.to_vec())?;
        }
    }
    Ok(LeducOpponent { game, profile })
}
```

**3. The best reply decides the latest decisions first**
([`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L734-L751)). A new action must be strictly better, so the first
of two equal ones would win. Against Random that never happens:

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

**4. The odds come from the player's own view** ([`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L229-L249)). The hand holds both
cards, but the row is looked up by what the player to act can see:

```rust
let state = HandText::parse(private, public, history)?.state(&self.game)?;
let Turn::Player(player) = self.game.turn(&state) else {
    return Err(ShimError::NotAPlayersTurn);
};
let info_set = self.game.info_set(&state, player)?;
let actions = self.game.legal_actions(&state);
let probs = self
    .profile
    .get(&info_set)
    .filter(|probs| probs.len() == actions.len())
    .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))?;
```

**5. A draw picks an action** ([`src/sampler.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/sampler.rs#L6-L23)). The same few lines deal the cards. `last`
is what makes a draw of 1 safe:

```rust
pub fn pick(weights: impl IntoIterator<Item = f64>, rand: f64) -> Option<usize> {
    let mut sum = 0.0;
    let mut last = None;
    for (index, weight) in weights.into_iter().enumerate() {
        if weight > 0.0 {
            sum += weight;
            last = Some(index);
            if rand < sum {
                break;
            }
        }
    }
    last
}
```

**6. Loading compares with Random** ([`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L175-L191)). Random has exactly the right rows,
so it serves as the checklist:

```rust
fn build_from_json(text: &str) -> Result<Self, ShimError> {
    let rows: Vec<ProfileRow> = serde_json::from_str(text).map_err(|error| ShimError::Rows(error.to_string()))?;
    let LeducOpponent { game, profile: random } = Self::build_random()?;
    let mut profile = TabularProfile::default();
    for row in rows {
        let info_set = HandText::info_set(&row.card, &row.public, &row.history)?;
        if random.get(&info_set).map(<[f64]>::len) != Some(row.probs.len()) {
            return Err(ShimError::Rows(format!("bad row for {info_set}")));
        }
        profile.set(info_set, row.probs)?;
    }
    if profile.len() != random.len() {
        return Err(ShimError::Rows(format!("{} rows, not {}", profile.len(), random.len())));
    }
    Ok(LeducOpponent { game, profile })
}
```

Things to notice:

- The rows go into a map, so a row that comes twice replaces the first one without a word
  ([SD-04](#sd-04)).
- The grid's order falls out of a sorted map with the key "player, length, betting"
  ([`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L197-L227)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Face any plan, and read all of it | See the opponent's card through this slice | The odds at a position do not depend on the hidden card |
| Page author | Build, load, read and ask a plan | Use a plan with a missing or broken row | Every plan in use is complete |

God-mode, Administrative, Learner and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Plans

- [ ] **0a.** List the 288 decisions, and build Random. Proves: [`decisions.json`](vectors/strategies/decisions.json).
- [ ] **0b.** Odds and choices from a draw. Proves: [`choosing.json`](vectors/strategies/choosing.json), `random` and `uneven`.

### Phase 1 — The second opponent

- [ ] **1a.** Beats random. Proves: [`beats-random.json`](vectors/strategies/beats-random.json), [`choosing.json`](vectors/strategies/choosing.json).

### Phase 2 — Reading and loading

- [ ] **2a.** Blocks. Proves: [`grid.json`](vectors/strategies/grid.json).
- [ ] **2b.** Load and refuse. Proves: [`loading.json`](vectors/strategies/loading.json), [`refusals.json`](vectors/strategies/refusals.json).

## Test Plan

- **Given** Random facing a bet, **when** the draw is 0.5, **then** it calls.
  ([`choosing.json`](vectors/strategies/choosing.json))
- **Given** Beats random with a Queen in P0's seat, **when** the hand opens, **then** it always
  checks. ([`choosing.json`](vectors/strategies/choosing.json))
- **Given** a plan's rows in reverse order, **when** they are loaded, **then** they are
  accepted; with one row missing they are refused. ([`loading.json`](vectors/strategies/loading.json))
- **Given** a hand where the public card is next, **when** the odds are asked for, **then** the
  request is refused. ([`refusals.json`](vectors/strategies/refusals.json))

## Not specified (implementer's choice)

- How a plan is stored, and what its text looks like.
- Whether Beats random is computed at start, on demand or in advance.
- Which action a best reply takes when two are equally good. No vector depends on it.
- What a draw below 0 does.

## Spec decisions

> <a id="sd-03"></a>**Spec decision SD-03:** How random must play be?
> **Options:** pin the random source / pin only the step from a draw to its
> result. **Chosen:** pin only the step. Any fair source of draws will do. A draw
> within 0.000000001 of a step boundary may fall on either side, for deals too:
> the original adds up thirtieths, and rounding moves its boundaries by a hair.

> <a id="sd-04"></a>**Spec decision SD-04:** May a loaded plan have the same decision twice?
> **Options:** refuse it / let the last row win, as the original does.
> **Chosen:** either. The original never says that it allows this. No page ever
> sends such a text. The case `one row twice` in [`loading.json`](vectors/strategies/loading.json) is
> informative.

## Verification

Any implementation must reproduce every file under `vectors/strategies/`, within [SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02) to [SD-04](#sd-04):

1. [`decisions.json`](vectors/strategies/decisions.json): 288 decisions with players and actions. Their order is free.
2. [`beats-random.json`](vectors/strategies/beats-random.json): 288 choices, and all the values within [SD-06](DECON-03_Scoring_Strategies.md#sd-06).
3. [`choosing.json`](vectors/strategies/choosing.json): 216 choices.
4. [`grid.json`](vectors/strategies/grid.json): 16 blocks, spots and cards in order.
5. [`loading.json`](vectors/strategies/loading.json) and [`refusals.json`](vectors/strategies/refusals.json): accepted or refused as shown.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md). **Blocks:** [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-05](DECON-05_Trainer_Hand_Flow.md), [DECON-06](DECON-06_Trainer_Panels_And_Training.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- The two built-in plans: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L157-L173). Loading: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L175-L191).
- Odds and choice: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L229-L259), [`src/sampler.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/sampler.rs#L6-L23).
- Blocks: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L197-L227).
- Rows as text: [`src/opponent.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/opponent.rs#L33-L54).
- Engine: even rows [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L278-L302), row check
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L406-L422), best reply
  [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L566-L580) and [`pkcore src/games/extensive.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/games/extensive.rs#L734-L751).
- Tests: [`src/trainer.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/trainer.rs#L71-L78), [`tests/grid.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/grid.spec.ts).
