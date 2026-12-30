# DECON-08: Lessons 4 To 7

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- These lessons need a good plan, so the page trains one while you read. It takes a moment.
- **Lesson 4** asks why a good plan mixes. Answer: because the actions it mixes are worth the same.
- **Lesson 5** closes in on what the game is worth. P0, who acts first, loses about 0.086 chips a hand.
- **Lesson 6** breaks the plan on purpose. Some bad habits cost nothing today, and still leave a hole that the other
  player can use.
- **Lesson 7** lets you run the learner yourself, step by step, with plain CFR or CFR+.
- The plan that they use is very good, but it is not perfect. The page never says that it is.

## Context

This slice is the second half of the math page. Lessons 4, 5 and 6 share one plan, trained when the page opens. Lesson 7 runs its
own learners.

This epic does **not** cover:

- how the learners work ([DECON-04](DECON-04_Learning_By_Self_Play.md)), or how plans are scored and spoiled ([DECON-03](DECON-03_Scoring_Strategies.md));
- number formats, guesses and loading ([DECON-07](DECON-07_Lessons_1_To_3.md)).

## Status

| Component | Status |
|---|---|
| The trained plan for lessons 4 to 6 | Planned |
| Lesson 4: why a plan mixes | Planned |
| Lesson 5: what the game is worth | Planned |
| Lesson 6: bad habits | Planned |
| Lesson 7: the learner, step by step | Planned |

## Goals

- The reader sees that a finished plan mixes only between **equal** actions.
- The reader sees the difference between what a habit costs **today** and what it **could** cost.
- The reader **watches** a plan being learned, and sees why the average is the answer.

## Scope

**The plan**

1. **Training.** When the page opens, it trains one plan with the plus learner ([DECON-04](DECON-04_Learning_By_Self_Play.md)) to 1,000 steps. It keeps:
   - the whole plan after 10, 100 and 1,000 steps;
   - the gap and the range at 18 checkpoints: 1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200, 300, 500, 700, 1,000.
2. **Meanwhile.** The page can be used while it trains, and the waiting toys say how many of the 1,000 steps are done.

**Lesson 4**

3. **Choices.** The reader chooses a stage (10, 100 or 1,000 steps), a card, and one of the 6 spots of round one. It starts at
   1,000 steps, King, `P0 opens`.
4. **Rows.** For each legal action: how often the plan takes it, as a whole percentage, and what it is worth ([DECON-03](DECON-03_Scoring_Strategies.md), rule 7).
5. **Used.** An action counts as **used** if its chance is 0.005 or more.
6. **Verdict.** *Best* is the action worth the most of all. *Worst* is the used action worth the least:

   | Case | The toy says |
   |---|---|
   | best is worth at least 0.005 more than worst | the plan uses these actions, but best is worth so much more than worst. It is not finished |
   | otherwise, several are used | they are worth the same: less than 0.01 chips apart |
   | otherwise, one is used and another is within 0.005 | the plan always does one thing here, but it could mix |
   | otherwise | the plan always does one thing here, and by how much it is better than the next |

7. **No worth.** If the hand never gets there ([DECON-03](DECON-03_Scoring_Strategies.md), rule 8), the toy says so and shows no worth.

**Lesson 5**

8. **Slider.** The slider goes through the 18 checkpoints and starts at 10 steps.
9. **Two numbers.** For the chosen checkpoint, the toy shows both ends of the range ([DECON-03](DECON-03_Scoring_Strategies.md), rule 5) with 4 decimals, and the
   distance between them.
10. **Verdict.** While the distance is 0.001 or more, the value of the game is somewhere between the two, and so is the published
    value, −0.0856. Below 0.001, the two almost meet, and the game is worth about −0.086.
11. **Chart.** The chart shows both ends against the steps, with a line at the published value. Steps are on a log scale, so 1, 10, 100 and
    1,000 are evenly spaced. A press goes to the nearest checkpoint on that scale.

**Lesson 6**

12. **Choices.** The reader chooses who has the habit, at first P0, and one of the 6 leaks of [DECON-03](DECON-03_Scoring_Strategies.md), rule 11, or none, at first
    none. The leak is put into the plan after 1,000 steps.
13. **Table.** For both players: what they earn now, what they could earn with a best reply, and what they are missing, with 4 decimals. Below
    it is the gap.
14. **Verdict with a habit.** The sentence has two halves:
    - what the habit costs its owner today: nothing, if less than 0.00005; almost nothing, if less than 0.005; else the
      amount;
    - how much more the **other** player could win with a new plan.
15. **Verdict without a habit.** The plan is close to perfect, and neither player can win more than the larger missing amount.

**Lesson 7**

16. **Methods.** The reader chooses plain CFR, at first, or CFR+. Each method keeps its own run, so the reader can go back and forth.
17. **Steps.** Buttons run 1, 10 or 100 steps. A button is off if it would pass 1,000. `Start again` resets the method on show and
    leaves the other one alone.
18. **Numbers.** The toy shows the steps so far, the gap of the average plan and the gap of the next plan.
19. **Verdict.** At 0 steps, the computer knows nothing yet. Later the average plan is close to perfect if its gap is below 0.05, and
    still has mistakes if not. If the other method has a report at exactly the same number of steps, the sentence compares the two gaps.
20. **One decision.** The reader chooses a card and a spot of round one, at first a King for `P1 after a bet`. A table shows the regret,
    the next plan and the average plan for each action, with 2 decimals.
21. **Charts.** One chart shows both gaps against the steps. The other shows how often the decision takes its **last** legal action, in
    the next plan and on average:
    - steps are on a log scale from 0 to 1,000;
    - gaps are on a log scale: 10, 1, 0.1, 0.01, 0.001;
    - every early step has its own point. From a step on, the next point is 10% later, rounded up, and at least 1 step. Each press of a
      button ends with a point.
22. **Reading a chart.** A sentence gives the numbers of the last step. While the reader points at a chart, it gives those of the nearest
    point on the scale.

**The text**

23. **Facts that the text must respect:**
    - after 1 step of plain CFR, the King's raise at `P1 after a bet` has a regret of 1/3 × 1/2 × (2.50 − 1.03) ≈ 0.245, the call about
      0.093, and the next plan raises about 72% of the time;
    - a habit that costs nothing today can still open a gap;
    - the plan of lessons 4 to 6 is close to perfect, and not perfect.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Lesson 4 | 3 stages × 3 cards × 6 spots | [`lesson-4-mix.json`](vectors/lessons-4-to-7/lesson-4-mix.json) |
| Lesson 5 | All 18 checkpoints, and presses on the chart | [`lesson-5-worth.json`](vectors/lessons-4-to-7/lesson-5-worth.json) |
| Lesson 6 | 2 seats × 7 habits | [`lesson-6-leaks.json`](vectors/lessons-4-to-7/lesson-6-leaks.json) |
| Lesson 7 | A session with both methods, all 18 decisions, pointing at a chart | [`lesson-7-learn.json`](vectors/lessons-4-to-7/lesson-7-learn.json) |

Notes on the vector fields:

- `rows` of lesson 4 are action, how often, and worth.
- `table` of lesson 6 is player, earns now, could earn, missing.
- `rows` of lesson 7 are action, regret, next plan, average.
- `off` lists the buttons that are off.
- Numbers after more than 100 steps of CFR+ fall under [SD-07](DECON-04_Learning_By_Self_Play.md#sd-07).

## Design

```
 open page ─► lessons 1 2 3 7 ready ─► train 1,000 steps ─► lessons 4 5 6 ready

 Lesson 6, P0's Jack never bluffs:
              earns now   could earn   missing
        P0     −0.0856      −0.0855     0.0001    today: nothing lost
        P1     +0.0856      +0.2336     0.1480    but P1 now has this to win
                                 gap     0.1482
```

**Why equal worth is the sign of a finished plan.** If one action were worth more, the plan would do better by taking it every time. So a plan that
is really finished mixes only where it does not matter. After 10 steps the worths still differ, and the reader can see the plan is not done.

**Why lesson 5 gives a range and not a number.** A learned plan is never perfect, so its value is only close to the value of the game. The two best
replies fence it in, and the fence gets tighter with training.

**Why lesson 7 shows the last action.** It is the strongest one: a bet, a raise, or a call when no raise is left. One line for each plan keeps the
chart readable, and the table still has every action.

## How pktoy-leduc does it

All of this is in [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js).

**1. One training run feeds three lessons** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L407-L428)). It runs on the page itself, not in the background. Now and then it stops to
let the page draw:

```js
for (const point of CHECKPOINTS) {
  reports.push(read(trainer.step(point - done), 'LeducTrainer.step'));
  done = point;
  if (STAGES.includes(point)) plans.set(point, LeducOpponent.from_json(trainer.snapshot()));
  // Let the page draw now and then, so it never looks stuck.
  if (performance.now() - drawn > 50) {
    onProgress(point);
    await new Promise(resolve => setTimeout(resolve));
    drawn = performance.now();
  }
}
```

**2. Lesson 4's verdict** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L432-L451)). `NEAR` is 0.005, for "used" and for "the same" alike:

```js
const used = actions.filter(({ chance }) => chance >= NEAR);
const best = actions.reduce((a, b) => (b.value > a.value ? b : a));
const worst = used.reduce((a, b) => (b.value < a.value ? b : a));
const names = list(used.map(({ action }) => action));
const uses = used.length === 1 ? `The plan always does one thing here: ${names}.` : `The plan uses ${names}.`;

if (best.value - worst.value >= NEAR) {
  const more = `${best.action} is worth ${(best.value - worst.value).toFixed(2)} chips more`;
  return used.length === 1
    ? `${uses} But ${more}. The plan is not finished, and someone can use this.`
    : `${uses} But ${more} than ${worst.action}. The plan is not finished, and someone can use this.`;
}
if (used.length > 1) return `${uses} They are worth the same: less than 0.01 chips apart.`;
const others = actions.filter(action => action !== used[0]);
const next = others.reduce((a, b) => (b.value > a.value ? b : a));
return used[0].value - next.value < NEAR
  ? `${uses} ${next.action} is worth the same, so the plan could mix here too.`
  : `${uses} It is worth ${(used[0].value - next.value).toFixed(2)} chips more than ${list(others.map(({ action }) => action)).replace(' and ', ' or ')}.`;
```

**3. Lesson 5's sentence** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L498-L500)). The value comes from a paper and not from the training ([SD-13](#sd-13)):

```js
$('worth-verdict').textContent = gap.nash_conv < 0.001
  ? `The two numbers almost meet. The game is worth about ${chips(PUBLISHED_VALUE, 3)} chips a hand to P0.`
  : `The value of the game is somewhere between the two numbers. So is the published value, ${chips(PUBLISHED_VALUE, 4)}.`;
```

**4. Lesson 6 spoils the plan and scores it again** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L539-L548)):

```js
let score = before;
if (habit) {
  const plan = LeducMath.leak(perfect, habit, seat);
  score = ask('score', plan);
  plan.free();
}
const { value, best_response, nash_conv } = score;
const now = [value, -value];
const missing = now.map((earned, i) => Math.abs(best_response[i] - earned));
```

**5. What it costs today** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L563-L572)). `before` is the score with no habit:

```js
const other = 1 - seat;
const lost = [before.value, -before.value][seat] - now[seat];
const today = lost < 0.00005
  ? `This habit costs P${seat} nothing today, because P${other} plays as before.`
  : lost < NEAR
    ? `This habit costs P${seat} almost nothing today: less than 0.01 chips a hand.`
    : `This habit costs P${seat} ${lost.toFixed(2)} chips a hand today.`;
```

**6. Lesson 7's points** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L607-L615)). This is rule 21's "10% later":

```js
const end = last().iteration + steps;
// Every early step gets its own point. Later points are 10% apart.
for (let at = last().iteration; at < end;) {
  const next = Math.min(end, Math.max(at + 1, Math.ceil(at * 1.1)));
  reports().push(report(next - at));
  at = next;
}
```

**7. The comparison needs the same step** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L666-L673)). If the other method never stopped at this step, there is no comparison:

```js
const other = methods.map(([name]) => name).find(name => name !== method);
const same = runs[other]?.reports.find(r => r.iteration === iteration);
const state = nash_conv < CLOSE
  ? 'The average plan is close to perfect.'
  : 'The average plan still has mistakes. Run more steps.';
$('learn-verdict').textContent = iteration === 0
  ? 'The computer knows nothing yet. It picks each action equally often.'
  : state + (same ? ` After the same ${count(iteration, 'step')}, ${nameOf[other]} has a gap of ${same.nash_conv.toFixed(4)}.` : '');
```

Things to notice:

- Lesson 7 starts on plain CFR, the method that the trainer does **not** use, because its swings are what the lesson is about.
- The trainer page and this page each train their own plan. They cannot share one, but the same steps give the same plan.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Choose any stage, decision, habit and method, and run up to 1,000 steps | Change the trained plan itself | Each toy starts from the same plan, whatever was done before |
| Page author | Build on the learner's reports | Call the plan perfect | The page says how close the plan is |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — The plan

- [ ] **0a.** Train, keep 3 stages and 18 checkpoints, report the progress. Proves: [`lesson-5-worth.json`](vectors/lessons-4-to-7/lesson-5-worth.json), numbers.

### Phase 1 — Three lessons on one plan

- [ ] **1a.** Lesson 4 and its verdicts. Proves: [`lesson-4-mix.json`](vectors/lessons-4-to-7/lesson-4-mix.json).
- [ ] **1b.** Lesson 5 with its chart. Proves: [`lesson-5-worth.json`](vectors/lessons-4-to-7/lesson-5-worth.json).
- [ ] **1c.** Lesson 6. Proves: [`lesson-6-leaks.json`](vectors/lessons-4-to-7/lesson-6-leaks.json).

### Phase 2 — The learner

- [ ] **2a.** Lesson 7: two runs, buttons, table, verdict. Proves: [`lesson-7-learn.json`](vectors/lessons-4-to-7/lesson-7-learn.json), `frames`.
- [ ] **2b.** Charts and pointing. Proves: [`lesson-7-learn.json`](vectors/lessons-4-to-7/lesson-7-learn.json), the rest.

## Test Plan

- **Given** the plan after 1,000 steps, **when** the reader looks at a King at `P0 opens`, **then** check and bet are worth the same.
  ([`lesson-4-mix.json`](vectors/lessons-4-to-7/lesson-4-mix.json))
- **Given** the plan after 10 steps, **when** the reader looks at a Jack at `P0 opens`, **then** the toy says that the plan is not
  finished. ([`lesson-4-mix.json`](vectors/lessons-4-to-7/lesson-4-mix.json))
- **Given** the last checkpoint, **when** the reader looks at the two numbers, **then** they almost meet.
  ([`lesson-5-worth.json`](vectors/lessons-4-to-7/lesson-5-worth.json))
- **Given** P0's Jack never bluffs, **when** the plan is scored, **then** it costs P0 nothing today, and P1 could win 0.15 more.
  ([`lesson-6-leaks.json`](vectors/lessons-4-to-7/lesson-6-leaks.json))
- **Given** both methods at 112 steps, **when** the reader looks at CFR+, **then** the sentence compares its gap with plain CFR's 0.2909.
  ([`lesson-7-learn.json`](vectors/lessons-4-to-7/lesson-7-learn.json))

## Not specified (implementer's choice)

- Whether the training runs in the background, as long as the page can be used.
- How often the waiting toys say how far the training is.
- The wording of the verdicts, as long as each case of rules 6, 10, 14, 15 and 19 says what it must.
- How plans are kept, and when they are thrown away.

Three things are in no vector. The original's plans never reach the third case of rule 6 or rule 7, and the progress messages of rule 2 depend on the speed of the computer.

## Spec decisions

> <a id="sd-13"></a>**Spec decision SD-13:** Must the published value be computed?
> **Options:** compute it / keep it as a constant. **Chosen:** keep it as a
> constant, −0.085606 for P0, from Lanctot and others, 2017. A learned plan only
> gives a range, and the lesson is about that range. A rebuild must show that
> the range holds the constant, and must not present the constant as its own
> result.

## Verification

Any implementation must reproduce every file under `vectors/lessons-4-to-7/`, within [SD-06](DECON-03_Scoring_Strategies.md#sd-06) and [SD-07](DECON-04_Learning_By_Self_Play.md#sd-07):

1. [`lesson-4-mix.json`](vectors/lessons-4-to-7/lesson-4-mix.json): 54 views.
2. [`lesson-5-worth.json`](vectors/lessons-4-to-7/lesson-5-worth.json): 18 checkpoints and 6 presses.
3. [`lesson-6-leaks.json`](vectors/lessons-4-to-7/lesson-6-leaks.json): 14 views.
4. [`lesson-7-learn.json`](vectors/lessons-4-to-7/lesson-7-learn.json): 10 frames, 18 decisions, 7 readings and a new start.

## Dependencies

**Builds on:** [DECON-03](DECON-03_Scoring_Strategies.md), [DECON-04](DECON-04_Learning_By_Self_Play.md), [DECON-07](DECON-07_Lessons_1_To_3.md). **Blocks:** none.

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Constants: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L8-L26). Training: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L400-L428).
- Lesson 4: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L430-L482). Lesson 5: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L484-L521). Lesson 6: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L523-L578). Lesson 7:
  [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L580-L720).
- Order of loading: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L738-L763).
- Text: [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.html#L207-L406).
- Tests: [`tests/math.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/math.spec.ts), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L780-L908), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L958-L1069).
