# Golden vectors — format contract

Every file under `vectors/` was machine-extracted from the source repo at the commit
pinned in `../MANIFEST.md`, by running `node docs/leduc/deconstruct/dump-vectors.mjs` in the
source repo. Values are never hand-written. Regenerating at the same commit reproduced
every file byte for byte.

## Where the values come from

- **Engine vectors** (`game-rules`, `strategies`, `scoring`, `learning`): the requests the original
  offers to its own pages, called directly.
- **Screen vectors** (`hand-flow`, `panels`, `lessons-1-to-3`, `lessons-4-to-7`): the original pages in
  a real browser, with a clock that moves only when told and random draws chosen in advance. The text
  was read from the page.
- **Two derived fields.** `equal_best` in `vectors/strategies/beats-random.json` compares the worths beside it.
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

- numbers within 0.000000001, and screen text at an exact rounding boundary either way (SD-06);
- the wider limits of SD-07 for anything that comes from more than 100 steps of CFR+, or more than 400
  of plain CFR;
- a draw within 0.000000001 of a step boundary either way (SD-03);
- any wording in a `message` field (SD-02);
- fields and cases that the owning epic calls informative.

On screen, runs of spaces count as one space. Field names describe the domain. They do not
prescribe your API.

## Files that hold long training runs

These are the files where SD-07 matters:

- `vectors/learning/trainer-progress.json`, from 200 steps on, and `vectors/learning/trainer-plans.json`, 400 steps;
- `vectors/learning/plain-learner.json` and `vectors/learning/plus-learner.json`, 1,000 steps;
- `vectors/panels/training-run.json`, after step 100, `vectors/panels/training-controls.json`, the last row, and
  `vectors/panels/trained-play.json`, the 400-step plan;
- `vectors/lessons-4-to-7/lesson-4-mix.json`, 1,000 steps, `vectors/lessons-4-to-7/lesson-5-worth.json`, from 150 steps on,
  `vectors/lessons-4-to-7/lesson-6-leaks.json`, all of it, and `vectors/lessons-4-to-7/lesson-7-learn.json`, from 112 steps on.

## Files

| File | Epic | Behavior |
|---|---|---|
| `vectors/game-rules/deals.json` | DECON-01 | 30 deals, the public cards, and draw to card |
| `vectors/game-rules/betting.json` | DECON-01 | 36 positions with all 5 actions |
| `vectors/game-rules/payoffs.json` | DECON-01 | Every fold and every showdown |
| `vectors/game-rules/counts.json` | DECON-01 | Stakes, counts, and the five ways through round one |
| `vectors/game-rules/runouts.json` | DECON-01 | The 4 public cards of every deal |
| `vectors/game-rules/refusals.json` | DECON-01 | Bad hands, reveals and actions |
| `vectors/strategies/decisions.json` | DECON-02 | All 288 decisions |
| `vectors/strategies/beats-random.json` | DECON-02 | 288 choices, with the worth of each action |
| `vectors/strategies/grid.json` | DECON-02 | 16 blocks of one uneven plan |
| `vectors/strategies/choosing.json` | DECON-02 | Odds and a draw to an action, for 3 plans |
| `vectors/strategies/loading.json` | DECON-02 | 15 texts, accepted or refused |
| `vectors/strategies/refusals.json` | DECON-02 | Requests with no answer |
| `vectors/scoring/scores.json` | DECON-03 | 10 plans scored |
| `vectors/scoring/action-values.json` | DECON-03 | Worth of each action at 288 decisions, for 3 plans |
| `vectors/scoring/leaks.json` | DECON-03 | 6 leaks in 2 seats: changed rows and scores |
| `vectors/scoring/changed-rows.json` | DECON-03 | One row replaced, or refused |
| `vectors/scoring/refusals.json` | DECON-03 | Bad decisions, leaks and seats |
| `vectors/learning/trainer-progress.json` | DECON-04 | 0 to 1,000 steps |
| `vectors/learning/trainer-plans.json` | DECON-04 | Whole plans after 1, 10, 100 and 400 steps |
| `vectors/learning/plain-learner.json` | DECON-04 | 0 to 1,000 steps, with regrets |
| `vectors/learning/plus-learner.json` | DECON-04 | 0 to 1,000 steps, with regrets |
| `vectors/learning/agreements.json` | DECON-04 | Batches, and the two uses of the plus learner |
| `vectors/hand-flow/hands.json` | DECON-05 | Every screen of 30 hands |
| `vectors/hand-flow/session.json` | DECON-05 | Score, change of seats, a dropped move |
| `vectors/hand-flow/delays.json` | DECON-05 | 700 ms and 500 ms |
| `vectors/hand-flow/rules-panel.json` | DECON-05 | Six sentences, and when they are open |
| `vectors/hand-flow/engine-missing.json` | DECON-05 | Informative (SD-08) |
| `vectors/panels/panels-in-play.json` | DECON-06 | Odds and grid during play |
| `vectors/panels/grid-views.json` | DECON-06 | 6 views of the grid |
| `vectors/panels/training-run.json` | DECON-06 | 88 updates, messages and the chart |
| `vectors/panels/training-controls.json` | DECON-06 | Train, pause, reset, continue, failure |
| `vectors/panels/trained-play.json` | DECON-06 | Notes, and two hands with hints |
| `vectors/lessons-1-to-3/quizzes.json` | DECON-07 | Seven questions with replies |
| `vectors/lessons-1-to-3/lesson-1-size.json` | DECON-07 | One whole hand, and every deal |
| `vectors/lessons-1-to-3/lesson-2-card.json` | DECON-07 | 9 pairs of cards |
| `vectors/lessons-1-to-3/lesson-3-odds.json` | DECON-07 | Every step for 3 pots |
| `vectors/lessons-1-to-3/engine-missing.json` | DECON-07 | What works without the engine |
| `vectors/lessons-4-to-7/lesson-4-mix.json` | DECON-08 | 54 views of the plan |
| `vectors/lessons-4-to-7/lesson-5-worth.json` | DECON-08 | 18 checkpoints |
| `vectors/lessons-4-to-7/lesson-6-leaks.json` | DECON-08 | 7 habits in 2 seats |
| `vectors/lessons-4-to-7/lesson-7-learn.json` | DECON-08 | A session with both methods |
