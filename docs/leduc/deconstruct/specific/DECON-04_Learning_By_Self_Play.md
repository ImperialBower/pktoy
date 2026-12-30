# DECON-04: Learning By Self Play

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- Nobody can solve Leduc by hand, so the computer **learns** a good plan. It knows only the rules.
- It plays every deal against itself, and asks at each decision: "how much more would I have earned
  with that action?" The running total of the answers is the **regret**.
- Next time it plays the actions with positive regret more often.
- The method is **CFR**, counterfactual regret minimization. There are two kinds here:
  - **plain CFR**, the first one that was published;
  - **CFR+**, the same idea with three small changes, and much faster.
- The surprise: the plan it plays right now stays bad in plain CFR, but the **average** of all its plans
  gets close to perfect.
- There is no luck in it. The same steps always give the same plan.
- One warning for a rebuild: after about 100 steps of CFR+, tiny rounding differences grow until you can
  see them. This epic says how much difference is allowed.

## Context

This slice turns the rules into a plan, step by step. The trainer page saves the plan after
10, 100 and 400 steps to play against. The math page trains a plan to 1,000 steps, and
lesson 7 shows the learning itself.

This epic does **not** cover:

- how a plan is scored ([DECON-03](DECON-03_Scoring_Strategies.md));
- the training panel, its pace and its buttons ([DECON-06](DECON-06_Trainer_Panels_And_Training.md));
- lesson 7's charts ([DECON-08](DECON-08_Lessons_4_To_7.md));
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
   - the gap of the average plan, and the gap of the next plan ([DECON-03](DECON-03_Scoring_Strategies.md), rule 3);
   - for each of the 18 decisions of round one: regret, next plan and average plan for each action.
9. **Trainer's report.** For the trainer, the plus learner reports the steps so far with the gap, the
   half gap and the range of the average plan ([DECON-03](DECON-03_Scoring_Strategies.md), rules 3 to 5). It can also hand over the whole
   average plan, all 288 rows, for loading ([DECON-02](DECON-02_Strategies_And_Opponents.md), rule 8).
10. **One learner, two uses.** The trainer's learner and the lesson's plus learner give the same numbers.
11. **First step.** After one step both average plans still play every action equally often, because the
    first plan did. The gap is still 4.7472.
12. **Refusal.** A request for a way to learn that does not exist is refused.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Trainer progress | Gap, half gap and range at 18 points from 0 to 1,000 steps | [`trainer-progress.json`](vectors/learning/trainer-progress.json) |
| Trained plan | All 288 rows after 1, 10, 100 and 400 steps | [`trainer-plans.json`](vectors/learning/trainer-plans.json) |
| Plain learner | Full report after 0, 1, 2, 3, 10, 100 and 1,000 steps | [`plain-learner.json`](vectors/learning/plain-learner.json) |
| Plus learner | The same for the plus learner | [`plus-learner.json`](vectors/learning/plus-learner.json) |
| Agreement | Batches, the two uses of the plus learner, the refusal | [`agreements.json`](vectors/learning/agreements.json) |

Notes on the vector fields:

- `average_gap` and `next_gap` are whole gaps.
- `next` and `average` are chances, in the order of `actions`.
- Rows of the long runs have a wider tolerance ([SD-07](#sd-07)).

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

## How pktoy-leduc does it

Both learners are the same solver in the engine with different settings.

**1. The settings are the whole difference** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L512-L528)). The trainer uses the second pair
([`src/trainer.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/trainer.rs#L46-L55)):

```rust
let config = match method {
    "cfr" => CfrConfig {
        variant: CfrVariant::Vanilla,
        order: UpdateOrder::Simultaneous,
    },
    "cfr_plus" => CfrConfig {
        variant: CfrVariant::CfrPlus,
        order: UpdateOrder::Alternating,
    },
    _ => return Err(ShimError::Method(method.to_string())),
};
```

**2. Regret matching** ([`pkcore src/analysis/tabular/info_table.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/info_table.rs#L86-L118)). `normalise` is also what makes
the average plan, from the other row of totals. That is rules 2 and 3:

```rust
pub fn current_strategy(&self) -> Vec<f64> {
    Self::normalise(self.regret.iter().map(|value| value.max(0.0)).collect())
}
// …
fn normalise(mut weights: Vec<f64>) -> Vec<f64> {
    let total: f64 = weights.iter().sum();
    if total > 0.0 {
        for weight in &mut weights {
            *weight /= total;
        }
    } else {
        // A game has a handful of actions, so the cast is exact.
        #[allow(clippy::cast_precision_loss)]
        let uniform = 1.0 / weights.len() as f64;
        weights.fill(uniform);
    }
    weights
}
```

**3. The plan is read once, before the pass** ([`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L156-L196)). The first
line is rule 4's frozen plan. The floor comes after the pass is over:

```rust
fn walk_and_settle(&mut self, updates: [bool; 2]) {
    let strategies: Vec<Vec<f64>> = self.table.nodes.iter().map(InfoNode::current_strategy).collect();
        // …
        CfrVariant::CfrPlus => {
            for node in self.table.owned_by(updates) {
                for regret in &mut node.regret {
                    *regret = regret.max(0.0);
                }
            }
        }
```

**4. A plus step is two passes** ([`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L221-L233)):

```rust
for _ in 0..iterations {
    self.iteration += 1;
    match self.config.order {
        UpdateOrder::Simultaneous => self.walk_and_settle([true, true]),
        UpdateOrder::Alternating => {
            self.walk_and_settle([true, false]);
            self.walk_and_settle([false, true]);
        }
    }
}
```

**5. The two totals grow at every spot** ([`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L272-L312)). `others` holds
the cards and the other player, `own` holds the step weight and the player. The values are P0's, so
`sign` turns them around for P1:

```rust
let sign = if *player == 0 { 1.0 } else { -1.0 };
let others = sign * chance * reach[1 - player];
let own = self.weight * reach[*player];
let node = &mut self.table[*info];
for (regret, value) in node.regret.iter_mut().zip(values) {
    *regret += others * (value - node_value);
}
for (sum, prob) in node.strategy_sum.iter_mut().zip(strategy) {
    *sum += own * prob;
}
```

**6. The report rebuilds the next plan to score it** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L530-L564)). It sends only round one to
the page, but scores all 288 rows:

```rust
let average = self.solver.average_profile();
let mut current = TabularProfile::default();
let mut rows = vec![];
for (info_set, average_row) in average.iter() {
    let node = self
        .solver
        .table()
        .node(info_set)
        .ok_or_else(|| ShimError::NoStrategy(info_set.to_string()))?;
    let now = node.current_strategy();
    if info_set.public.is_none() {
    // …
    current.set(info_set.clone(), now)?;
}
Ok(LearnerResult {
    iteration: self.solver.iteration(),
    nash_conv: BestResponse::nash_gap(&game, &average)?.nash_conv,
    current_nash_conv: BestResponse::nash_gap(&game, &current)?.nash_conv,
    rows,
})
```

Things to notice:

- The lesson pays for its report: each one scores two plans. The trainer scores one.
- The engine promises the same bits for the same steps, and it keeps that promise. The numbers can still
  differ in a rebuild that adds up in another order ([SD-07](#sd-07)).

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
  [`plain-learner.json`](vectors/learning/plain-learner.json).

### Phase 1 — Two learners

- [ ] **1a.** The plain step. Proves: [`plain-learner.json`](vectors/learning/plain-learner.json).
- [ ] **1b.** The plus step. Proves: [`plus-learner.json`](vectors/learning/plus-learner.json).

### Phase 2 — Reports

- [ ] **2a.** Trainer progress and whole plans. Proves: [`trainer-progress.json`](vectors/learning/trainer-progress.json),
  [`trainer-plans.json`](vectors/learning/trainer-plans.json).
- [ ] **2b.** Batches and the refusal. Proves: [`agreements.json`](vectors/learning/agreements.json).

## Test Plan

- **Given** a new plain learner, **when** it runs 1 step, **then** P1's King facing a bet has regrets of
  −0.3387 for a fold, 0.0933 for a call and 0.2454 for a raise, and raises 72% of the time next.
  ([`plain-learner.json`](vectors/learning/plain-learner.json))
- **Given** a plus learner, **when** it runs 1 step, **then** no regret is below 0.
  ([`plus-learner.json`](vectors/learning/plus-learner.json))
- **Given** 10 steps of the trainer, **when** the plan is scored, **then** its half gap is 0.6104.
  ([`trainer-progress.json`](vectors/learning/trainer-progress.json))
- **Given** 100 steps or more, **when** the range is read, **then** it holds the published value,
  −0.085606. ([`trainer-progress.json`](vectors/learning/trainer-progress.json))

## Not specified (implementer's choice)

- How the totals are stored, and the order in which hands are visited.
- Whether equal cards are handled one by one or together with a weight.
- Whether the learner works in the background. The trainer needs that ([DECON-06](DECON-06_Trainer_Panels_And_Training.md)), but the numbers do not.
- Whether weights are kept as they grow or scaled, as long as the average is the same.

## Spec decisions

> <a id="sd-07"></a>**Spec decision SD-07:** How closely must a long training run match?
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
  its number is that close to a limit ([DECON-08](DECON-08_Lessons_4_To_7.md)).
- A long plus run must still keep rule 3 of [DECON-03](DECON-03_Scoring_Strategies.md): the range holds the published value, and the gap after
  1,000 steps is below 0.001.

## Verification

Any implementation must reproduce every file under `vectors/learning/`, within [SD-07](#sd-07):

1. [`plain-learner.json`](vectors/learning/plain-learner.json) and [`plus-learner.json`](vectors/learning/plus-learner.json): 7 reports each, with 18 decisions.
2. [`trainer-progress.json`](vectors/learning/trainer-progress.json): 18 points.
3. [`trainer-plans.json`](vectors/learning/trainer-plans.json): 4 plans with 288 rows.
4. [`agreements.json`](vectors/learning/agreements.json): all true, and the refusal.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Strategies_And_Opponents.md), [DECON-03](DECON-03_Scoring_Strategies.md). **Blocks:** [DECON-06](DECON-06_Trainer_Panels_And_Training.md), [DECON-08](DECON-08_Lessons_4_To_7.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Trainer: [`src/trainer.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/trainer.rs#L22-L64). Lesson learner: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L454-L565).
- Engine: the method in words [`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L1-L17), one pass
  [`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L156-L196) and [`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L272-L312), steps
  [`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/cfr.rs#L221-L233), next and average plan
  [`pkcore src/analysis/tabular/info_table.rs`](https://github.com/ImperialBower/pkcore/blob/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b/src/analysis/tabular/info_table.rs#L86-L118).
- Tests: [`src/trainer.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/trainer.rs#L66-L96), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L958-L1069).
