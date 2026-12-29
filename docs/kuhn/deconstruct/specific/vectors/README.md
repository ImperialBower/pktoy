# Golden vectors — format contract

> **In plain words.** A golden vector is a question with its answer, taken from the
> real program. If your version gives the same answers, it works the same way. Nobody
> typed these answers in by hand.

Every file under `vectors/` was machine-extracted from the source repo at the commit
pinned in `../MANIFEST.md`, by running `node docs/kuhn/deconstruct/dump-vectors.mjs` in the
source repo. Values are never hand-written. Regenerating at the same commit reproduced
every file byte for byte.

| Dumper | Writes | Command |
|---|---|---|
| [`dump-vectors.mjs`](../../dump-vectors.mjs) | every file below, for this pack and the [neutral pack](../../neutral/MANIFEST.md) | `make build && node docs/kuhn/deconstruct/dump-vectors.mjs` |

It needs the installed Node packages and a Chromium (`make install-playwright`). Set
`CHROMIUM_PATH` to use another Chromium.

## Where the values come from

- **Engine vectors** (`game-rules`, `equilibrium`, `scoring`, `learning`): the requests the
  original offers to its own pages, called directly.
- **Screen vectors** (`hand-flow`, `study-panels`, `lessons-1-to-5`, `lessons-6-to-7`): the
  original pages in a real browser, with a clock that moves only when told and random draws
  chosen in advance. The text was read from the page.
- **One derived mark.** In `scoring/scores.json`, `"either"` replaces a best-reply choice when
  the scorer itself says that both actions earn the same or that play never gets there.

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

- numbers within 1e-9, and screen text at an exact rounding boundary either way ([SD-07](../DECON-03_Scoring_Strategies.md#sd-07));
- any choice where a file says `"either"` ([SD-06](../DECON-03_Scoring_Strategies.md#sd-06));
- any wording in a `message` field ([SD-02](../DECON-01_Game_Rules_And_Tree.md#sd-02));
- fields that the owning epic calls informative.

On screen, runs of spaces count as one space. Field names describe the domain. They do not
prescribe your API.

## Files

| File | Epic | Behavior |
|---|---|---|
| [`deals.json`](../vectors/game-rules/deals.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | Six deals, and draw to deal |
| [`moves.json`](../vectors/game-rules/moves.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | 96 attempted moves and their results |
| [`tree.json`](../vectors/game-rules/tree.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | 30 endings and the counts |
| [`refusals.json`](../vectors/game-rules/refusals.json) | [DECON-01](../DECON-01_Game_Rules_And_Tree.md) | Bad requests |
| [`table.json`](../vectors/equilibrium/table.json) | [DECON-02](../DECON-02_Equilibrium_Family.md) | 12 rows of odds at six alphas |
| [`clamped-alpha.json`](../vectors/equilibrium/clamped-alpha.json) | [DECON-02](../DECON-02_Equilibrium_Family.md) | Out-of-range alphas in trainer requests |
| [`plans.json`](../vectors/equilibrium/plans.json) | [DECON-02](../DECON-02_Equilibrium_Family.md) | 12-number plans, accepted and refused |
| [`sampling.json`](../vectors/equilibrium/sampling.json) | [DECON-02](../DECON-02_Equilibrium_Family.md) | Odds and a draw to an action |
| [`refusals.json`](../vectors/equilibrium/refusals.json) | [DECON-02](../DECON-02_Equilibrium_Family.md) | Requests with no decision |
| [`scores.json`](../vectors/scoring/scores.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | 13 plans scored |
| [`spots.json`](../vectors/scoring/spots.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | Value of each action at 156 decisions |
| [`refusals.json`](../vectors/scoring/refusals.json) | [DECON-03](../DECON-03_Scoring_Strategies.md) | Bad plans and decisions |
| [`trainer-learner.json`](../vectors/learning/trainer-learner.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | 0 to 100,000 rounds |
| [`lesson-learner.json`](../vectors/learning/lesson-learner.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | 0 to 10,000 rounds, with regrets |
| [`split-runs.json`](../vectors/learning/split-runs.json) | [DECON-04](../DECON-04_Learning_By_Self_Play.md) | Batches equal one long run |
| [`hands.json`](../vectors/hand-flow/hands.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Every screen of 38 hands |
| [`session.json`](../vectors/hand-flow/session.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Score, seat switches, a cancelled move |
| [`delays.json`](../vectors/hand-flow/delays.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | 700 ms and 400 ms |
| [`engine-missing.json`](../vectors/hand-flow/engine-missing.json) | [DECON-05](../DECON-05_Trainer_Hand_Flow.md) | Informative ([SD-09](../DECON-05_Trainer_Hand_Flow.md#sd-09)) |
| [`alpha-control.json`](../vectors/study-panels/alpha-control.json) | [DECON-06](../DECON-06_Trainer_Study_Panels.md) | Display, note and table at six positions |
| [`panels-in-play.json`](../vectors/study-panels/panels-in-play.json) | [DECON-06](../DECON-06_Trainer_Study_Panels.md) | Odds panels during the 38 hands |
| [`live-slider.json`](../vectors/study-panels/live-slider.json) | [DECON-06](../DECON-06_Trainer_Study_Panels.md) | Moving alpha in mid-hand |
| [`learning-panel.json`](../vectors/study-panels/learning-panel.json) | [DECON-06](../DECON-06_Trainer_Study_Panels.md) | Four results and the tour |
| [`quizzes.json`](../vectors/lessons-1-to-5/quizzes.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | Seven questions with replies |
| [`lesson-1-size.json`](../vectors/lessons-1-to-5/lesson-1-size.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | The tree of every deal, and the counts |
| [`lesson-2-value.json`](../vectors/lessons-1-to-5/lesson-2-value.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | 12 decisions, and one under changes |
| [`lesson-3-bluff.json`](../vectors/lessons-1-to-5/lesson-3-bluff.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | All 61 positions |
| [`lesson-4-why.json`](../vectors/lessons-1-to-5/lesson-4-why.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | 49 pairs of chances |
| [`lesson-5-family.json`](../vectors/lessons-1-to-5/lesson-5-family.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | 13 alphas, keeping up and not |
| [`engine-missing.json`](../vectors/lessons-1-to-5/engine-missing.json) | [DECON-07](../DECON-07_Lessons_1_To_5.md) | What works without the engine |
| [`leaks.json`](../vectors/lessons-6-to-7/leaks.json) | [DECON-08](../DECON-08_Lessons_6_To_7.md) | 6 presets and 6 other plans |
| [`address.json`](../vectors/lessons-6-to-7/address.json) | [DECON-08](../DECON-08_Lessons_6_To_7.md) | Reading and writing the address |
| [`learner.json`](../vectors/lessons-6-to-7/learner.json) | [DECON-08](../DECON-08_Lessons_6_To_7.md) | The learner as buttons are pressed |
