# Golden vectors — format contract

Every file under `vectors/` was machine-extracted from the source repo at the commit
pinned in `../MANIFEST.md`, by running `node docs/kuhn/deconstruct/dump-vectors.mjs` in the
source repo. Values are never hand-written. Regenerating at the same commit reproduced
every file byte for byte.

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

- numbers within 1e-9, and screen text at an exact rounding boundary either way (SD-07);
- any choice where a file says `"either"` (SD-06);
- any wording in a `message` field (SD-02);
- fields that the owning epic calls informative.

On screen, runs of spaces count as one space. Field names describe the domain. They do not
prescribe your API.

## Files

| File | Epic | Behavior |
|---|---|---|
| `vectors/game-rules/deals.json` | DECON-01 | Six deals, and draw to deal |
| `vectors/game-rules/moves.json` | DECON-01 | 96 attempted moves and their results |
| `vectors/game-rules/tree.json` | DECON-01 | 30 endings and the counts |
| `vectors/game-rules/refusals.json` | DECON-01 | Bad requests |
| `vectors/equilibrium/table.json` | DECON-02 | 12 rows of odds at six alphas |
| `vectors/equilibrium/clamped-alpha.json` | DECON-02 | Out-of-range alphas in trainer requests |
| `vectors/equilibrium/plans.json` | DECON-02 | 12-number plans, accepted and refused |
| `vectors/equilibrium/sampling.json` | DECON-02 | Odds and a draw to an action |
| `vectors/equilibrium/refusals.json` | DECON-02 | Requests with no decision |
| `vectors/scoring/scores.json` | DECON-03 | 13 plans scored |
| `vectors/scoring/spots.json` | DECON-03 | Value of each action at 156 decisions |
| `vectors/scoring/refusals.json` | DECON-03 | Bad plans and decisions |
| `vectors/learning/trainer-learner.json` | DECON-04 | 0 to 100,000 rounds |
| `vectors/learning/lesson-learner.json` | DECON-04 | 0 to 10,000 rounds, with regrets |
| `vectors/learning/split-runs.json` | DECON-04 | Batches equal one long run |
| `vectors/hand-flow/hands.json` | DECON-05 | Every screen of 38 hands |
| `vectors/hand-flow/session.json` | DECON-05 | Score, seat switches, a cancelled move |
| `vectors/hand-flow/delays.json` | DECON-05 | 700 ms and 400 ms |
| `vectors/hand-flow/engine-missing.json` | DECON-05 | Informative (SD-09) |
| `vectors/study-panels/alpha-control.json` | DECON-06 | Display, note and table at six positions |
| `vectors/study-panels/panels-in-play.json` | DECON-06 | Odds panels during the 38 hands |
| `vectors/study-panels/live-slider.json` | DECON-06 | Moving alpha in mid-hand |
| `vectors/study-panels/learning-panel.json` | DECON-06 | Four results and the tour |
| `vectors/lessons-1-to-5/quizzes.json` | DECON-07 | Seven questions with replies |
| `vectors/lessons-1-to-5/lesson-1-size.json` | DECON-07 | The tree of every deal, and the counts |
| `vectors/lessons-1-to-5/lesson-2-value.json` | DECON-07 | 12 decisions, and one under changes |
| `vectors/lessons-1-to-5/lesson-3-bluff.json` | DECON-07 | All 61 positions |
| `vectors/lessons-1-to-5/lesson-4-why.json` | DECON-07 | 49 pairs of chances |
| `vectors/lessons-1-to-5/lesson-5-family.json` | DECON-07 | 13 alphas, keeping up and not |
| `vectors/lessons-1-to-5/engine-missing.json` | DECON-07 | What works without the engine |
| `vectors/lessons-6-to-7/leaks.json` | DECON-08 | 6 presets and 6 other plans |
| `vectors/lessons-6-to-7/address.json` | DECON-08 | Reading and writing the address |
| `vectors/lessons-6-to-7/learner.json` | DECON-08 | The learner as buttons are pressed |
