# DECON-07: Lessons 1 To 5

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

The math page has seven lessons. This slice covers what they share (number formats,
quizzes, sliders) and the first five lessons.

This epic does **not** cover:

- lessons 6 and 7 (DECON-08);
- how values are computed (DECON-03);
- the wording of the explanations and proofs, or the lists of links. The facts they
  must keep true are in rule 20.

## Status

| Component | Status |
|---|---|
| Number formats | Planned |
| Quizzes | Planned |
| Lesson 1: size | Planned |
| Lesson 2: value of a spot | Planned |
| Lesson 3: price of a bluff | Planned |
| Lesson 4: why 1/3 | Planned |
| Lesson 5: the alpha family | Planned |
| Missing engine | Planned |

## Goals

- Every lesson has **something to move** and **a number that answers**.
- Fractions stay **exact**: 1/3 is shown as 1/3.
- Every value of play comes from the **scorer**, so the page and the trainer cannot
  disagree.

## Scope

**Shared**

1. **Chances** move in steps of 1/60, or of 1/36 for alpha. They are written as a
   fraction in lowest terms: `0`, `7/60`, `1/4`, `1/3`, `1`.
2. **Chips** are written with a sign and a fixed number of decimals, 2 unless a rule
   says otherwise. The minus sign is `−` (U+2212). A value that rounds to zero has no
   sign: `0.00`. An exact half rounds away from zero, so 0.125 is `+0.13`.
3. **Same.** Two values closer than 1e-9 are equal.
4. **Two-action verdict.**
   - Equal: `Fold and Call are worth the same. It does not matter which you choose.`
   - Otherwise: `Call is better, by 0.33 chips per hand.` A difference under 0.01 is
     written `less than 0.01`.
5. **Quizzes.** Each of the seven lessons opens with one question. The right option gets
   `Yes. Use the toy to see why.`, and any other gets `Not quite. Use the toy to find
   out.` The user can try again. The right answer is not revealed.
6. **No engine.** If the engine cannot load, every toy says so in place of its controls.
   The text and the quizzes still work.

**Lesson 1: size**

7. Pick one of the 6 deals and walk the hand by pressing actions. Any point in the tree
   can be reached directly. Changing the deal starts again.
8. The status says who acts, what they hold and which two cards the other player could
   have, or who won how many chips.
9. The count reads `6 deals × 5 lines = 30 endings`.
10. A switch hides the other card. With both cards visible there are 24 spots, 6 at each
    of the 4 moments. With one hidden there are 12 decisions, 3 at each moment.

**Lesson 2: value of a spot**

11. Pick a moment and a card. The page shows the value of both actions and the verdict of
    rule 4. It starts at P1 with a Queen, facing a bet.
12. The plan starts as the equilibrium at α = 1/3, but with P0's Jack opening with a bet
    half the time.
13. Only the chances that can change the answer are offered:
    - P0 opening: both replies of P1's two possible cards, and P0's own call after
      `Check, Bet`;
    - P1 after a check: P0's opening and later call, for P0's two possible cards;
    - P1 after a bet: P0's opening, for those two cards;
    - P0 after `Check, Bet`: P1's bet after a check, for P1's two possible cards.
14. A change is kept when the moment or card changes. An unreachable spot shows `–` for
    both values and `With these choices, P0 never gets here with you. So this spot has no
    value.`, naming the other player.

**Lesson 3: price of a bluff**

15. One control sets `s`, the share of P0's bets that are Jacks. The rest are Kings, and
    P0's Queen never bets. It starts at 1/3. P1 has a Queen and faces the bet: a call is
    worth 4s − 2 and a fold is worth −1. They are equal at exactly 1/4.
16. A chart shows both lines for every `s`. Pressing the chart moves the control. This is
    also true of the charts in lessons 4 and 5.

**Lesson 4: why 1/3**

17. Two controls, both starting at 0, set how often P1's Jack bluffs after a check and how
    often P1's Queen calls a bet. The rest of P1's plan is perfect. The page shows P0's
    best-reply value with 4 decimals. Its lowest point is −1/18, only when both are 1/3.
18. The verdict says what P0's best reply does, in this order:
    - `P0 bets every Jack, because your Queen folds too often.` or `P0 never bets a Jack,
      because your Queen calls too often.`
    - `P0 calls with every Queen, because your Jack bluffs too often.` or `P0 folds every
      Queen to a bet, because your Jack does not bluff enough.`
    - If neither applies: `P0’s Jack and Queen earn the same either way. P0 cannot do
      better than this.`

**Lesson 5: the alpha family**

19. A control sets alpha from 0 to 12/36, starting at 6/36 (SD-14). A switch, on at first,
    makes P0's Queen keep up at α + 1/3. When off, she calls 1/3 of the time. The page
    shows P0's Jack, King and Queen chances, and what P0 earns against P1's best reply:
    - keeping up: −1/18 at every alpha;
    - not keeping up: −1/18 − α/3. The verdict names the cost, α/3.

**Facts**

20. The explanations must agree with these:
    - 6 deals, 5 lines, 30 endings, 24 spots, 12 decisions;
    - with the pot at 3, a call risks 1 and must win 1 time in 4, so there is 1 bluff for
      every 3 value bets;
    - P0's Jack earns (−1 − 3y)/2 from a bet when P1's Queen calls y of the time;
    - P0's Queen earns (2x − 2)/(x + 1) from a call when P1's Jack bluffs x of the time;
    - P1 has one perfect plan, and P0 has one for each alpha.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Quiz | Options and the reply to each, for all seven lessons | `vectors/lessons-1-to-5/quizzes.json` |
| Size | Every point of every deal, the counts, and both groupings | `vectors/lessons-1-to-5/lesson-1-size.json` |
| Value of a spot | All 12 decisions at the start, then P1's Queen as P0's bets change | `vectors/lessons-1-to-5/lesson-2-value.json` |
| Price of a bluff | All 61 positions | `vectors/lessons-1-to-5/lesson-3-bluff.json` |
| Why 1/3 | 49 pairs of chances | `vectors/lessons-1-to-5/lesson-4-why.json` |
| Alpha family | All 13 alphas, keeping up and not | `vectors/lessons-1-to-5/lesson-5-family.json` |
| No engine | What still works | `vectors/lessons-1-to-5/engine-missing.json` |

Notes on the vector fields:

- `sixtieths` and `thirty_sixths` are control positions.
- `bars` lists each action or card with its shown value.
- In `vectors/lessons-1-to-5/lesson-1-size.json`, `ends` holds P0's payoffs in the order of DECON-01, and `tiles` has
  one list per moment. The order of moments and tiles is informative.
- Titles, labels and notes are informative. Numbers, and the choice of verdict, are
  binding.

## Design

```
controls (whole steps) ──► a full 12-number plan ──► scorer ──► number + verdict
                                                         └────► chart
```

**From a share to a plan (lesson 3).** The scorer takes chances, not shares. The two bets
must be in the ratio s to 1 − s, and neither chance can pass 1:

- if s ≤ 1/2, the Jack bets s/(1 − s) and the King always bets;
- if s > 1/2, the Jack always bets and the King bets (1 − s)/s.

**Why sixtieths.** The lessons turn on 1/4, 1/3 and 1/2. All three are whole numbers of
sixtieths, so "worth the same" can really happen. On a grid of hundredths, 1/3 could never
be reached. Lesson 5 needs 3α and α + 1/3 to be exact as well, so it uses 1/36.

**Why the verdicts name the other player's mistake.** The lesson is that a best reply is an
answer to a leak. "P0 folds every Queen, because your Jack does not bluff enough" teaches
that. "Fold" does not.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Guess, move every control, repeat | Break the page or reach an impossible plan | Every position of a control is a valid plan |
| Page author | Write the text and choose the starting plans | State a number that the scorer contradicts | The page and the trainer agree |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Shared parts

- [ ] **0a.** Fractions, chips and verdicts. Proves: `vectors/lessons-1-to-5/lesson-3-bluff.json`.
- [ ] **0b.** Quizzes, and the missing engine. Proves: `vectors/lessons-1-to-5/quizzes.json`, `vectors/lessons-1-to-5/engine-missing.json`.

### Phase 1 — Lessons 1 to 3

- [ ] **1a.** Size. Proves: `vectors/lessons-1-to-5/lesson-1-size.json`.
- [ ] **1b.** Value of a spot. Proves: `vectors/lessons-1-to-5/lesson-2-value.json`.
- [ ] **1c.** Price of a bluff, with its chart. Proves: `vectors/lessons-1-to-5/lesson-3-bluff.json`.

### Phase 2 — Lessons 4 and 5

- [ ] **2a.** Why 1/3. Proves: `vectors/lessons-1-to-5/lesson-4-why.json`.
- [ ] **2b.** The alpha family. Proves: `vectors/lessons-1-to-5/lesson-5-family.json`.

## Test Plan

- **Given** lesson 2 at the start, **when** nothing is moved, **then** Fold is −1.00, Call is
  −0.67, and `Call is better, by 0.33 chips per hand.` (`vectors/lessons-1-to-5/lesson-2-value.json`)
- **Given** neither P0's Jack nor King bets, **when** P1's Queen faces a bet, **then** the spot
  has no value. (`vectors/lessons-1-to-5/lesson-2-value.json`)
- **Given** lesson 3 at 15/60, **when** the verdict is read, **then** Fold and Call are worth
  the same. (`vectors/lessons-1-to-5/lesson-3-bluff.json`)
- **Given** both chances at 1/3 in lesson 4, **when** the best is read, **then** it is
  `−0.0556`. (`vectors/lessons-1-to-5/lesson-4-why.json`)
- **Given** alpha 1/3 and a Queen that does not keep up, **when** P0's earnings are read,
  **then** they are `−0.1667`. (`vectors/lessons-1-to-5/lesson-5-family.json`)

## Not specified (implementer's choice)

- How the tree, bars and charts are drawn, their axes, and how many points they use.
- Wording of titles, labels, explanations and proofs, within rule 20.
- How the page is made accessible. The original gives each control a text value, announces
  verdicts, and describes each chart in words. A rebuild should do no worse.
- Whether the explanations can be folded away.

## Spec decisions

> **Spec decision SD-14:** Lesson 5 and the trainer move alpha in different steps. Must they
> match? **Options:** one scale everywhere / keep both. **Chosen:** keep both. Lesson 5 uses
> 36ths and reaches exactly 1/3. The trainer uses thousandths and stops at 0.333
> (SD-12). Both are the same alpha.

## Verification

Any implementation must reproduce every file under `vectors/lessons-1-to-5/`, within
SD-07 and SD-09:

1. `vectors/lessons-1-to-5/quizzes.json`: which option is right.
2. `vectors/lessons-1-to-5/lesson-1-size.json`: every payoff, count and grouping, and who acts at every point.
3. `vectors/lessons-1-to-5/lesson-2-value.json` to `vectors/lessons-1-to-5/lesson-5-family.json`: every number, and which verdict appears.

## Dependencies

**Builds on:** DECON-01, DECON-02, DECON-03. **Blocks:** DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Shared: formats `www/math.js:44-58`, sliders `www/math.js:62-81`, verdicts
  `www/math.js:160-167`, quizzes `www/math.js:169-183`, loading
  `www/math.js:780-808`.
- Lessons: 1 `www/math.js:185-329`, 2 `www/math.js:331-384`, 3
  `www/math.js:386-422`, 4 `www/math.js:424-479`, 5 `www/math.js:481-538`.
- Text and facts: `www/math.html:47-291`.
- Tests: `tests/math.spec.ts:22-349`.
- Design history: `docs/EPIC-WEB-05_Learn_The_Math.md`.
