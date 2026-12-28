# DECON-06: Trainer Study Panels

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is everything on the trainer page that explains play: the alpha control,
two odds panels, the full table and the learning panel. The hand itself is in
DECON-05.

This epic does **not** cover:

- how the odds or the learned plans are computed (DECON-02, DECON-04);
- judging the user's play. The original shows odds, but never says right or wrong.

## Status

| Component | Status |
|---|---|
| Alpha control | Planned |
| Own-odds panel and AI-odds panel | Planned |
| Strategy table with the current row marked | Planned |
| Learning panel: one run, and the four-step tour | Planned |

## Goals

- Show the odds of perfect play **beside** the hand being played.
- Let alpha move **live**, so its effect is visible at once.
- Show that a machine finds the **same** answer by itself.

## Scope

**Alpha**

1. **Range.** The control has whole positions from 0 to 333 and starts at 333. Alpha is
   the position divided by 1000 (SD-12).
2. **Display.** Position 0 shows `0`, position 333 shows `1/3`, and every other
   position shows three decimals, such as `0.200`.
3. **Note.** A sentence says what P0's Jack and King do at this alpha, and always ends
   `A Nash equilibrium, like every alpha from 0 to 1/3.` In the middle of the range it
   gives both chances as percentages with one decimal.
4. **Live.** Moving the control updates the note, the strategy table and the user's
   odds panel at once. It does **not** update an AI panel that is already showing. The
   AI uses the alpha of the moment it acts.

**Odds panels**

5. **Format.** One line per action, passive first: the name and the percentage with one
   decimal.
6. **The user's odds** appear when the user acts, for the decision just made. They stay
   until the user's next decision, the next deal or a seat switch.
7. **The AI's odds** appear when the AI acts, for the decision it just made. They hide
   when the user acts, at the next deal or at a seat switch. They are visible *before*
   the user answers (SD-11).

**Strategy table**

8. It is closed at first. It has four sections of three rows, in the order of DECON-02:
   `P0 opening (first to act)`, `P1 after P0 checks`, `P1 after P0 bets`,
   `P0 facing check → bet`. Its header shows alpha in the format of rule 2.
9. The row for the user's current decision is marked while the user must act, and at no
   other time.

**Learning panel**

10. It is closed at first and says how to start. It offers 100, 1,000, 10,000 or
    100,000 rounds, with 1,000 chosen.
11. **Run** trains the trainer learner of DECON-04 from nothing for the chosen number, and
    shows:
    - the gap with four decimals, under the name `Exploitability`;
    - its grade: above 0.05 red, `(target < 0.050)`; above 0.005 yellow, `(target <
      0.005)`; otherwise green, `(converged ≤ 0.005)`. The grade uses the unrounded
      gap;
    - the number of rounds;
    - all 12 decisions, learned odds beside the equilibrium at the learned alpha, with
      that alpha shown to three decimals.
12. **Step** opens the panel and runs all four counts in turn, 900 ms apart, whatever
    count is chosen. Run is disabled until the tour ends.
13. The learning panel never reads or moves the alpha control.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Alpha control | Display, note, and the whole table at six positions | `vectors/study-panels/alpha-control.json` |
| Panels during play | Both odds panels and the marked row, at every screen of the 38 hands of DECON-05 | `vectors/study-panels/panels-in-play.json` |
| Moving alpha in mid-hand | What follows the control and what does not | `vectors/study-panels/live-slider.json` |
| Learning panel | Choices, the four results, and the tour's timing | `vectors/study-panels/learning-panel.json` |

Notes on the vector fields:

- `active_row` is `player:history:card`, or `null`.
- `own` and `ai` are `null` while the panel is hidden.
- `at_ms` counts from the press of Step.
- `badge` and the names of the choices are informative in their digit grouping.

## Design

```
alpha control ──► note, strategy table, own odds   (live)
      └─────────► the AI's next choice             (read when it acts)
learning panel ──► its own learned alpha           (separate)
```

**Why the user's odds come after the action.** Shown before, they would be an
instruction. Shown after, they are feedback on a choice already made.

**Why every position says "Nash equilibrium".** Every α from 0 to 1/3 is one. An
earlier version said that a low alpha could be exploited, which is wrong.

**Why the comparison uses the learned alpha.** The learner settles near 0.22. Beside
the odds for 1/3, a correct result would look wrong (DECON-04).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Player | Move alpha, open the table, run the learner, at any time | Change P1's odds or leave the equilibrium family | Opening a panel never changes the hand |
| Learner | Compare learned play with perfect play | — | The learner's alpha and the control's alpha are separate |
| Performant *(lens)* | — | — | Informative: a run blocks the page until it finishes |

God-mode, Administrative, Page author and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Alpha and odds

- [ ] **0a.** Control, note and strategy table. Proves: `vectors/study-panels/alpha-control.json`.
- [ ] **0b.** Both odds panels and the marked row. Proves: `vectors/study-panels/panels-in-play.json`.
- [ ] **0c.** Live updates. Proves: `vectors/study-panels/live-slider.json`.

### Phase 1 — Learning

- [ ] **1a.** Run. Proves: `vectors/study-panels/learning-panel.json` (`choices`, `idle`, `runs`).
- [ ] **1b.** Step. Proves: `vectors/study-panels/learning-panel.json` (`tour`).

## Test Plan

- **Given** position 200, **when** the note is read, **then** it says P0(J) bets 20.0%
  and P0(K) bets 60.0%. (`vectors/study-panels/alpha-control.json`)
- **Given** the AI is thinking as P0, **when** alpha moves to 0, **then** its Jack
  checks with 100.0%. (`vectors/study-panels/live-slider.json`)
- **Given** both odds panels have been used, **when** alpha moves, **then** the user's
  panel changes and the AI's does not. (`vectors/study-panels/live-slider.json`)
- **Given** the AI checks and the user is P1, **when** the odds appear, **then** the
  user can still act. (`vectors/study-panels/panels-in-play.json`)
- **Given** 1,000 rounds, **when** Run is pressed, **then** the gap is `0.0130`, graded
  yellow. (`vectors/study-panels/learning-panel.json`)

## Not specified (implementer's choice)

- Bars, colors beyond the three grades, and how a panel opens and closes.
- The words used for "Run", "Step" and the idle note.
- Digit grouping of round counts.
- Whether a run happens in the background, or shows progress.

## Spec decisions

> **Spec decision SD-11:** The AI's odds can reveal its card before the user answers.
> Keep that? **Options:** keep / hide the odds until the hand ends. **Chosen:** keep,
> and flag it. The page is a study tool and the original behaves this way. For
> example, when the user has checked as P0, `Bet 100.0%` can only be a King and `Bet
> 33.3%` can only be a Jack. A rebuild for real play should hide the panel, and would
> then fail `vectors/study-panels/panels-in-play.json`.

> **Spec decision SD-12:** The control stops at 0.333, not 1/3. **Options:** keep 0.333 / end
> exactly at 1/3. **Chosen:** keep 0.333. The vectors show its effect: P0's King bets
> 99.9%, while the note says "always".

> **Spec decision SD-13:** Run on a closed panel leaves it closed, so the result is not
> visible. **Options:** pin / let a rebuild open it. **Chosen:** let a rebuild open it.
> The original's Step does open the panel, so this looks like an oversight.

## Verification

Any implementation must reproduce every file under `vectors/study-panels/`, within
SD-07, SD-12 and SD-13:

1. `vectors/study-panels/alpha-control.json`: display, note and all 12 rows at each position.
2. `vectors/study-panels/panels-in-play.json`: every frame of all 38 hands.
3. `vectors/study-panels/live-slider.json`: every frame.
4. `vectors/study-panels/learning-panel.json`: the four results and the order and timing of the tour.

## Dependencies

**Builds on:** DECON-02, DECON-04, DECON-05. **Blocks:** none.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Alpha control: `www/index.html:795-809`, `www/index.html:924-951`.
- Odds panels: `www/index.html:1042-1126`. Strategy table:
  `www/index.html:1130-1226`.
- Learning panel: `www/index.html:824-844`, `www/index.html:1427-1586`.
- Tests: `tests/ui.spec.ts:37-285`, `tests/strategy-table.spec.ts:58-263`,
  `tests/cfr.spec.ts:51-285`.
- Design history: `docs/EPIC-WEB-01_Wire_KuhnStrategy.md:95-97` lists live updates of
  the AI panel as open work. `docs/EPIC-WEB-02_Nash_Strategy_Matrix.md` and
  `docs/EPIC-WEB-03_CFR_Convergence_Panel.md` planned the table and the panel.
