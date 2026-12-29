# DECON-04: Learning By Self Play

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- A computer can find perfect play knowing only the rules. It plays itself, looks at
  its mistakes, and adjusts.
- The method is **counterfactual regret minimization**, or **CFR**.
- **Regret** is a running total for each action: "how much more would I have earned
  if I had always done this here?"
- Each round, it plays actions with positive regret more often. With no positive
  regret, it flips a coin.
- The plan it plays next keeps jumping about. The **average** of all its plans is
  what settles near perfect play.
- This site has **two** such learners, and they are not the same:
  - the trainer's learner updates its regrets after every deal;
  - the lesson's learner plays all six deals first, then updates.
- Both reach perfect play. They get there by different paths, so the same number of
  rounds gives different numbers.
- [DECON-06](DECON-06_Trainer_Study_Panels.md) shows the first one. [DECON-08](DECON-08_Lessons_6_To_7.md) shows the second one.

## Context

This slice finds an equilibrium of the game of [DECON-01](DECON-01_Game_Rules_And_Tree.md) by self-play. The original has
two learners with different update rules, and people can see the numbers of both.

This epic does **not** cover:

- the panel or the lesson that shows the numbers ([DECON-06](DECON-06_Trainer_Study_Panels.md), [DECON-08](DECON-08_Lessons_6_To_7.md));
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
3. **One round.** Play all 6 deals, in the order of [DECON-01](DECON-01_Game_Rules_And_Tree.md). In each deal, walk every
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
10. It reports the gap of the average plan ([DECON-03](DECON-03_Scoring_Strategies.md)) as "exploitability" ([SD-05](DECON-03_Scoring_Strategies.md#sd-05)).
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
| Trainer learner | Gap, learned alpha, average plan and matching equilibrium after 0 to 100,000 rounds | [`trainer-learner.json`](vectors/learning/trainer-learner.json) |
| Lesson learner | Regrets, both plans and both gaps after 0 to 10,000 rounds | [`lesson-learner.json`](vectors/learning/lesson-learner.json) |
| Batches | 10, then 0, then 90 rounds | [`split-runs.json`](vectors/learning/split-runs.json) |

Notes on the vector fields:

- Plans use the 12-number order of [DECON-03](DECON-03_Scoring_Strategies.md).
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

## How pktoy-kuhn does it

Both learners live in `pkcore`, in different modules. This repo picks one for the
trainer and the other for lesson 7.

**1. The trainer learner reads live regrets**
([`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L880-L888), [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L978-L1028)).
Each deal is its own walk, and the plan is read at the moment of the visit. That is
rule 8:

```rust
pub fn train(&mut self, iterations: u32) -> Result<(), PKError> {
    for _ in 0..iterations {
        for &(c0, c1) in &DEALS {
            let state = KuhnState::new(c0, c1)?;
            self.cfr(&state, 1.0, 1.0)?;
        }
    }
    Ok(())
}
```

```rust
let strategy = self.current_strategy(&info_set, n);
// …
let opp_reach = if player == 0 { p1 } else { p0 };
let my_reach = if player == 0 { p0 } else { p1 };

let regrets = self.regret_sum.entry(info_set.clone()).or_insert_with(|| vec![0.0; n]);
for i in 0..n {
    regrets[i] += opp_reach * (action_utils[i] - node_util);
}

let strat = self.strategy_sum.entry(info_set).or_insert_with(|| vec![0.0; n]);
for i in 0..n {
    strat[i] += my_reach * strategy[i];
}
```

**2. Regrets become a plan** ([`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L1031-L1055)). This is rule
2, with the coin flip when nothing is positive.

**3. The lesson learner freezes the plan first**
([`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/analysis/tabular/cfr.rs#L157-L171)). `strategies` is filled before the
walk starts, so every deal sees the same one:

```rust
fn walk_and_settle(&mut self, updates: [bool; 2]) {
    let strategies: Vec<Vec<f64>> = self.table.nodes.iter().map(InfoNode::current_strategy).collect();
    let mut walk = Walk {
        tree: &self.tree.nodes,
        strategies: &strategies,
        table: &mut self.table.nodes,
        updates,
    // …
    walk.visit(self.tree.root, [1.0, 1.0], 1.0);
```

**4. Its update includes the chance of the deal**
([`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/analysis/tabular/cfr.rs#L296-L307)). `chance` is 1/6 here, which is the
`c` of rule 12:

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

**5. The trainer finds the alpha it learned** ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L170-L183)):

```rust
fn of(strategy: &KuhnStrategy) -> f64 {
    let opening_jack = KuhnInfoSet::new(KuhnCard::Jack, KuhnHistory::new());
    strategy
        .action_probs(&opening_jack)
        .iter()
        .find(|(action, _)| *action == KuhnAction::Bet)
        .map_or(0.0, |(_, prob)| prob.clamp(0.0, 1.0 / 3.0))
}
```

**6. The lesson learner reports its working** ([`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L322-L346)). It fills the
12 rows, then scores both plans:

```rust
for info_set in Mix::info_sets() {
    let node = self.solver.table().node(&info_set).ok_or(PKError::Misaligned)?;
    let [now, average] = [node.current_strategy(), node.average_strategy()];
    rows.push(LearnerRow {
        // …
        regret: node.regret().to_vec(),
        current: *now.get(1).ok_or(PKError::InvalidLength)?,
        average: *average.get(1).ok_or(PKError::InvalidLength)?,
    });
// …
Ok(LearnerResult {
    iteration: self.solver.iteration(),
    nash_conv: BestResponse::nash_gap(&KuhnGame, &self.solver.average_profile())?.nash_conv,
    current_nash_conv: BestResponse::nash_gap(&KuhnGame, &current)?.nash_conv,
    rows,
})
```

Things to notice:

- Both are described as "vanilla CFR" in comments ([`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L413-L414),
  [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L284-L287)). They are not the same algorithm ([SD-08](#sd-08)).
- The engine's own comment says the gap "decreases monotonically". It does not.
- The factor 1/6 does not change any plan. It does change the regrets that lesson 7
  prints, so a rebuild must keep it.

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
  entries of [`trainer-learner.json`](vectors/learning/trainer-learner.json) and [`lesson-learner.json`](vectors/learning/lesson-learner.json).

### Phase 1 — Two learners

- [ ] **1a.** Lesson learner, one round at a time. Proves: [`lesson-learner.json`](vectors/learning/lesson-learner.json).
- [ ] **1b.** Batches. Proves: [`split-runs.json`](vectors/learning/split-runs.json).
- [ ] **1c.** Trainer learner with learned alpha. Proves: [`trainer-learner.json`](vectors/learning/trainer-learner.json).

## Test Plan

- **Given** a new lesson learner, **when** it runs 1 round, **then** P1's King facing
  a bet has regrets −1/4 and +1/4. ([`lesson-learner.json`](vectors/learning/lesson-learner.json))
- **Given** 1 round of each learner, **when** the average plans are compared, **then**
  the lesson learner still flips coins and the trainer learner does not.
  ([`lesson-learner.json`](vectors/learning/lesson-learner.json), [`trainer-learner.json`](vectors/learning/trainer-learner.json))
- **Given** a lesson learner after 10 rounds, **when** it runs 0 and then 90 more,
  **then** it equals 100 rounds at once. ([`split-runs.json`](vectors/learning/split-runs.json))
- **Given** 0 rounds, **when** the trainer learner reports, **then** its learned alpha
  is 1/3, not 1/2. ([`trainer-learner.json`](vectors/learning/trainer-learner.json))

## Not specified (implementer's choice)

- How totals are stored, and whether the betting lines are walked by recursion.
- Whether long runs are split up, moved off the main thread, or reported as they go.
- A limit on the number of rounds.
- Whether the trainer learner reuses earlier work, if the numbers stay the same.

## Spec decisions

> <a id="sd-08"></a>**Spec decision SD-08:** Two learners give different numbers. What binds a rebuild?
> **Options:** pin both / pin the lesson learner only / pin only the properties.
> **Chosen:** pin both. People see both sets of numbers, and each algorithm is stated
> exactly in Scope. An independent port written from these rules matched every
> learning vector bit for bit, up to 100,000 rounds.

## Verification

Any implementation must reproduce every file under `vectors/learning/`, within
[SD-07](DECON-03_Scoring_Strategies.md#sd-07):

1. [`trainer-learner.json`](vectors/learning/trainer-learner.json): gap, alpha, average plan and equilibrium at every count.
2. [`lesson-learner.json`](vectors/learning/lesson-learner.json): every regret, both plans and both gaps at every count.
3. [`split-runs.json`](vectors/learning/split-runs.json): the last report equals the report after 100 rounds in
   [`lesson-learner.json`](vectors/learning/lesson-learner.json).

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Equilibrium_Family.md), [DECON-03](DECON-03_Scoring_Strategies.md). **Blocks:** [DECON-06](DECON-06_Trainer_Study_Panels.md), [DECON-08](DECON-08_Lessons_6_To_7.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Trainer requests: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L423-L488). Learned alpha:
  [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L167-L183).
- Lesson learner: [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L260-L347).
- Engine: trainer learner [`pkcore src/games/kuhn.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/games/kuhn.rs#L880-L1102), lesson learner
  [`pkcore src/analysis/tabular/cfr.rs`](https://github.com/ImperialBower/pkcore/blob/2e7c0ae013e72e12a23883848c01b6350aea5081/src/analysis/tabular/cfr.rs#L157-L312).
- Tests: [`src/lib.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/lib.rs#L516-L533), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/src/math.rs#L549-L671).
- Design history: [`docs/EPIC-WEB-03_CFR_Convergence_Panel.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-03_CFR_Convergence_Panel.md) compared against a
  fixed alpha of 1/3; [`docs/EPIC-WEB-05_Learn_The_Math.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-05_Learn_The_Math.md#L44-L46) changed that.
