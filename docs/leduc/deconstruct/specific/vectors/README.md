# Golden vectors — format contract

> **In plain words.** A golden vector is a question with its answer, taken from the
> real program. If your version gives the same answers, it works the same way. Nobody
> typed these answers in by hand.

Every file under `vectors/` was machine-extracted from the source repo at the commit
pinned in `../MANIFEST.md`, by running `node docs/leduc/deconstruct/dump-vectors.mjs` in the
source repo. Values are never hand-written. Regenerating at the same commit reproduced
every file byte for byte.

| Dumper | Writes | Command |
|---|---|---|
| [`dump-vectors.mjs`](../../dump-vectors.mjs) | every file below, for this pack and the [neutral pack](../../neutral/MANIFEST.md) | `make build && node docs/leduc/deconstruct/dump-vectors.mjs` |

It needs the installed Node packages and a Chromium (`make install-playwright`). Set
`CHROMIUM_PATH` to use another Chromium.

## Where the values come from

- **Engine vectors** (`game-rules`, `strategies`, `scoring`, `learning`): the requests the original
  offers to its own pages, called directly.
- **Screen vectors** (`hand-flow`, `panels`, `lessons-1-to-3`, `lessons-4-to-7`): the original pages in
  a real browser, with a clock that moves only when told and random draws chosen in advance. The text
  was read from the page.
- **Two derived fields.** `equal_best` in [`beats-random.json`](../vectors/strategies/beats-random.json) compares the worths beside it.
  `changed_rows` in the scoring files compares two plans row by row.
- **One made-up plan.** `uneven play` is input, not output. Its chances are quarters, so that every
  row is different and exact.

## Envelope

```json
{ "epic": "DECON-NN", "behavior": "<slug>", "data": {} }
```

## Determinism rules

- UTF-8, LF, 2-space indent, trailing newline. Lists of plain values stay on one line.
- No timestamps. Arrays in domain order.
- No seeds: the only randomness is the draws, which are given in the files or chosen to force
  the line shown.
- Byte-identical across runs.

## Consuming

An implementation passes a vector if computing the described behavior yields data equal to the
file's `data` field, with these allowances:

- numbers within 0.000000001, and screen text at an exact rounding boundary either way ([SD-06](../DECON-03_Scoring_Strategies.md#sd-06));
- the wider limits of [SD-07](../DECON-04_Learning_By_Self_Play.md#sd-07) for anything that comes from more than 100 steps of CFR+, or more than 400
  of plain CFR;
- a draw within 0.000000001 of a step boundary either way ([SD-03](../DECON-02_Strategies_And_Opponents.md#sd-03));
- any wording in a `message` field ([SD-02](../DECON-01_Game_Rules_And_Tree.md#sd-02));
- fields and cases that the owning epic calls informative.

On screen, runs of spaces count as one space. Field names describe the domain. They do not
prescribe your API.

## Files that hold long training runs

These are the files where [SD-07](../DECON-04_Learning_By_Self_Play.md#sd-07) matters:

- [`trainer-progress.json`](../vectors/learning/trainer-progress.json), from 200 steps on, and [`trainer-plans.json`](../vectors/learning/trainer-plans.json), 400 steps;
- [`plain-learner.json`](../vectors/learning/plain-learner.json) and [`plus-learner.json`](../vectors/learning/plus-learner.json), 1,000 steps;
- [`training-run.json`](../vectors/panels/training-run.json), after step 100, [`training-controls.json`](../vectors/panels/training-controls.json), the last row, and
  [`trained-play.json`](../vectors/panels/trained-play.json), the 400-step plan;
- [`lesson-4-mix.json`](../vectors/lessons-4-to-7/lesson-4-mix.json), 1,000 steps, [`lesson-5-worth.json`](../vectors/lessons-4-to-7/lesson-5-worth.json), from 150 steps on,
  [`lesson-6-leaks.json`](../vectors/lessons-4-to-7/lesson-6-leaks.json), all of it, and [`lesson-7-learn.json`](../vectors/lessons-4-to-7/lesson-7-learn.json), from 112 steps on.

## Files

| File | Epic | Behavior |
|---|---|---|
| [`deals.json`](../vectors/game-rules/deals.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | 30 deals, the public cards, and draw to card |
| [`betting.json`](../vectors/game-rules/betting.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | 36 positions with all 5 actions |
| [`payoffs.json`](../vectors/game-rules/payoffs.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | Every fold and every showdown |
| [`counts.json`](../vectors/game-rules/counts.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | Stakes, counts, and the five ways through round one |
| [`runouts.json`](../vectors/game-rules/runouts.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | The 4 public cards of every deal |
| [`refusals.json`](../vectors/game-rules/refusals.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | Bad hands, reveals and actions |
| [`decisions.json`](../vectors/strategies/decisions.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | All 288 decisions |
| [`beats-random.json`](../vectors/strategies/beats-random.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | 288 choices, with the worth of each action |
| [`grid.json`](../vectors/strategies/grid.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | 16 blocks of one uneven plan |
| [`choosing.json`](../vectors/strategies/choosing.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | Odds and a draw to an action, for 3 plans |
| [`loading.json`](../vectors/strategies/loading.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | 15 texts, accepted or refused |
| [`refusals.json`](../vectors/strategies/refusals.json) | [DECON-02](../DECON-02_Strategies_And_Opponents.md) | Requests with no answer |
| [`scores.json`](../vectors/scoring/scores.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | 10 plans scored |
| [`action-values.json`](../vectors/scoring/action-values.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | Worth of each action at 288 decisions, for 3 plans |
| [`leaks.json`](../vectors/scoring/leaks.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | 6 leaks in 2 seats: changed rows and scores |
| [`changed-rows.json`](../vectors/scoring/changed-rows.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | One row replaced, or refused |
| [`refusals.json`](../vectors/scoring/refusals.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | Bad decisions, leaks and seats |
| [`trainer-progress.json`](../vectors/learning/trainer-progress.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | 0 to 1,000 steps |
| [`trainer-plans.json`](../vectors/learning/trainer-plans.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | Whole plans after 1, 10, 100 and 400 steps |
| [`plain-learner.json`](../vectors/learning/plain-learner.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | 0 to 1,000 steps, with regrets |
| [`plus-learner.json`](../vectors/learning/plus-learner.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | 0 to 1,000 steps, with regrets |
| [`agreements.json`](../vectors/learning/agreements.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | Batches, and the two uses of the plus learner |
| [`hands.json`](../vectors/hand-flow/hands.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Every screen of 30 hands |
| [`session.json`](../vectors/hand-flow/session.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Score, change of seats, a dropped move |
| [`delays.json`](../vectors/hand-flow/delays.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | 700 ms and 500 ms |
| [`rules-panel.json`](../vectors/hand-flow/rules-panel.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Six sentences, and when they are open |
| [`engine-missing.json`](../vectors/hand-flow/engine-missing.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Informative ([SD-08](../DECON-05_Trainer_Hand_Flow.md#sd-08)) |
| [`panels-in-play.json`](../vectors/panels/panels-in-play.json) | [DECON-06](../DECON-06_Trainer_Panels_And_Training.md) | Odds and grid during play |
| [`grid-views.json`](../vectors/panels/grid-views.json) | [DECON-06](../DECON-06_Trainer_Panels_And_Training.md) | 6 views of the grid |
| [`training-run.json`](../vectors/panels/training-run.json) | [DECON-06](../DECON-06_Trainer_Panels_And_Training.md) | 88 updates, messages and the chart |
| [`training-controls.json`](../vectors/panels/training-controls.json) | [DECON-06](../DECON-06_Trainer_Panels_And_Training.md) | Train, pause, reset, continue, failure |
| [`trained-play.json`](../vectors/panels/trained-play.json) | [DECON-06](../DECON-06_Trainer_Panels_And_Training.md) | Notes, and two hands with hints |
| [`quizzes.json`](../vectors/lessons-1-to-3/quizzes.json) | [DECON-07](../DECON-07_Lessons_1_To_3.md) | Seven questions with replies |
| [`lesson-1-size.json`](../vectors/lessons-1-to-3/lesson-1-size.json) | [DECON-07](../DECON-07_Lessons_1_To_3.md) | One whole hand, and every deal |
| [`lesson-2-card.json`](../vectors/lessons-1-to-3/lesson-2-card.json) | [DECON-07](../DECON-07_Lessons_1_To_3.md) | 9 pairs of cards |
| [`lesson-3-odds.json`](../vectors/lessons-1-to-3/lesson-3-odds.json) | [DECON-07](../DECON-07_Lessons_1_To_3.md) | Every step for 3 pots |
| [`engine-missing.json`](../vectors/lessons-1-to-3/engine-missing.json) | [DECON-07](../DECON-07_Lessons_1_To_3.md) | What works without the engine |
| [`lesson-4-mix.json`](../vectors/lessons-4-to-7/lesson-4-mix.json) | [DECON-08](../DECON-08_Lessons_4_To_7.md) | 54 views of the plan |
| [`lesson-5-worth.json`](../vectors/lessons-4-to-7/lesson-5-worth.json) | [DECON-08](../DECON-08_Lessons_4_To_7.md) | 18 checkpoints |
| [`lesson-6-leaks.json`](../vectors/lessons-4-to-7/lesson-6-leaks.json) | [DECON-08](../DECON-08_Lessons_4_To_7.md) | 7 habits in 2 seats |
| [`lesson-7-learn.json`](../vectors/lessons-4-to-7/lesson-7-learn.json) | [DECON-08](../DECON-08_Lessons_4_To_7.md) | A session with both methods |
