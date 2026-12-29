# DECON-07: Lessons 1 To 3

> **Regeneration spec.** Describes functionality to rebuild, not work landed
> in this repo. Nothing here mandates the original's implementation; source
> citations appear only under Provenance and are non-normative.

## Context

This slice is the math page's shared parts and its first three lessons. Every number that a toy shows
comes from the same engine as the trainer.

This epic does **not** cover:

- lessons 4 to 7 (DECON-08);
- the sums themselves (DECON-01, DECON-03);
- the lessons' prose, proofs and reading lists, except for the facts in rule 21.

## Status

| Component | Status |
|---|---|
| Number formats and guesses | Planned |
| Loading, and a page without an engine | Planned |
| Lesson 1: the size of the game | Planned |
| Lesson 2: what one card can change | Planned |
| Lesson 3: the price of a call | Planned |

## Goals

- A reader **moves something** in every lesson, and the page answers with a number and a sentence.
- Every number shown is **computed**, never typed into the page.
- The text of a lesson still **works without the toys**.

## Scope

**Shared parts**

1. **Chips.** Amounts won or lost have a sign and 2 decimals, such as `+0.50` or `−1.00`. The minus is the real
   minus sign (U+2212). An amount that rounds to 0 has no sign: `0.00`.
2. **Other numbers.** Large numbers have commas, such as `5,520`. Shares are fractions in lowest terms, such as `2/5`,
   with `0` and `1` for the ends. A count of 1 is singular: `1 chip`, `1 step`.
3. **Guesses.** Each lesson opens with one question and two or three answers. Choosing one marks it and replies:
   - right: `Yes. Use the toy to see why.`
   - wrong: `Not quite. Use the toy to find out.`

   The user can choose again. The reply never says which answer is right.
4. **Loading.** Each toy says that it is loading until it is ready. Lessons 1, 2, 3 and 7 are ready first. Lessons 4, 5
   and 6 wait for a plan to be trained, and say how far the training is (DECON-08).
5. **No engine.** If the engine cannot load, each toy says so. The text and the guesses still work.
6. **Charts and sliders.** Pressing or dragging on a chart that belongs to a slider moves the slider to the nearest step.

**Lesson 1**

7. **Count.** The lesson shows `30 deals × 184 ways to finish each = 5,520 endings`, and a table with the spots and the
   decisions of round one, round two and the whole game (DECON-01, rules 13 and 14).
8. **Walk.** The reader chooses both private cards, at first Q for P0 and K for P1, and walks the hand with buttons. At
   each point the toy shows:
   - the path so far, for both rounds;
   - the pot, and what each player put in;
   - who acts, what they hold, and that they cannot see the other card.
9. **Buttons.** A button for each legal action, with its cost. When the public card is next, a button for each **rank**
   that is still in the deck. When the hand is over, no buttons.
10. **Endings.** The toy says who won how many chips, or that the cards are equal and the pot is split.
11. **Start again.** A button starts the hand again, and so does a change of either card.

**Lesson 2**

12. **Two cards.** The reader chooses both cards, at first a Jack against a King. Nobody bets. The toy shows the 4 public cards
    that can still come, each with `You win`, `You lose` or `Split`.
13. **Count.** A sentence says with how many of the 4 cards the reader wins and loses, or that all 4 split the pot.
14. **Worth of a card.** The toy shows what each card is worth against a card that nobody can see: a Jack −0.40, a Queen 0.00, a
    King +0.40. The reader's card is marked and has its own sentence.

**Lesson 3**

15. **Situation.** The reader is P1 with a Queen. The public card is a King. P0 bets in round two, with a King, which is a
    pair, or with a Jack, which is a bluff.
16. **Round one.** The reader chooses how round one went, which sets the pot before the bet: 2, 6 or 10 chips. The bet is 4 and
    the call costs 4.
17. **Share of bluffs.** A slider sets the share of P0's bets that are bluffs, from 0 to 1. It has `2 × (pot + 4 + 4)` steps: 20, 28
    or 36. It starts in the middle, and starts there again when the pot changes.
18. **Worth.** With pot *p* and share of bluffs *s*:
    - a fold is worth −*p*/2;
    - a call is worth (2*s* − 1) × (*p*/2 + 4).
19. **Verdict.** The toy says which of the two is better and by how much, or that they are worth the same.
20. **Break-even.** A call is exactly as good as a fold at `4 / (pot + 8)`: 2/5, 2/7 or 2/9. That is always step 8 of the slider.

**The text**

21. **Facts that the text must respect:**
    - one round of betting can go 9 ways: 4 end in a fold and 5 go on;
    - 4 + 5 × 4 × 9 = 184 ways to finish one deal;
    - a King against an unknown card is worth 1/5 × 0 + 4/5 × 1/2 = 2/5 when nobody bets;
    - each guess has one right answer, and the toy below it shows why.

## Domain map

| Concept | Required behavior | Vectors |
|---|---|---|
| Guess | All 7 questions, with the reply to every answer | `vectors/lessons-1-to-3/quizzes.json` |
| Lesson 1 | Counts, 30 points in one hand, and the endings of every deal | `vectors/lessons-1-to-3/lesson-1-size.json` |
| Lesson 2 | All 9 pairs of cards | `vectors/lessons-1-to-3/lesson-2-card.json` |
| Lesson 3 | Every step of the slider for the 3 pots, and presses on the chart | `vectors/lessons-1-to-3/lesson-3-odds.json` |
| No engine | What still works | `vectors/lessons-1-to-3/engine-missing.json` |

Notes on the vector fields:

- `[marked]` stands for the row that the page points out.
- `across` is a place on the chart, from 0 at the left end of the scale to 1 at the right.
- In the quiz file, `replies` has one reply for each entry of `options`.
- In `vectors/lessons-1-to-3/lesson-1-size.json`, `after_four_checks` is the last sentence if nobody bets, for each public card.

## Design

```
Lesson 3 with a pot of 2
 worth
  +5 ┤                                   ╱ call
     │                             ╱
   0 ┤                       ╱
  −1 ┼───────────────╳──────────────────── fold
     │         ╱   2/5
  −5 ┤   ╱
     └───────────────────────────────────►
      0      1/4      1/2      3/4       1   share of bluffs
```

**Why lesson 1 offers ranks and not cards.** Turning up one Queen or the other changes nothing that a player can see. Two
buttons that do the same thing would only confuse. The counts above the walk still count both.

**Why lesson 3 fixes the cards.** With a Queen against a King or a Jack, the reader's hand beats a bluff and nothing else. So a
call has only one question in it: how often is it a bluff?

**Why the slider's steps depend on the pot.** The break-even share must be a step of the slider, or the reader could never see
"worth the same". Taking twice the final pot as the number of steps makes that true for every pot.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Guess, walk any hand, move every control in any order | Reach a hand or a share that cannot happen | Every position of every control is a valid case |
| Page author | Build toys on the engine's answers | Type a computed number into the page | Every value comes from the engine |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Shared parts

- [ ] **0a.** Number formats, and guesses. Proves: `vectors/lessons-1-to-3/quizzes.json`.
- [ ] **0b.** Loading and failure. Proves: `vectors/lessons-1-to-3/engine-missing.json`.

### Phase 1 — Three toys

- [ ] **1a.** Lesson 1. Proves: `vectors/lessons-1-to-3/lesson-1-size.json`.
- [ ] **1b.** Lesson 2. Proves: `vectors/lessons-1-to-3/lesson-2-card.json`.
- [ ] **1c.** Lesson 3. Proves: `vectors/lessons-1-to-3/lesson-3-odds.json`.

## Test Plan

- **Given** Q against K, **when** both players check in round one, **then** the toy offers J, Q and K as the public card.
  (`vectors/lessons-1-to-3/lesson-1-size.json`)
- **Given** J against J, **when** round one is over, **then** only Q and K are offered.
  (`vectors/lessons-1-to-3/lesson-1-size.json`)
- **Given** a Jack against a King, **when** nobody bets, **then** the reader wins with 1 of the 4 cards.
  (`vectors/lessons-1-to-3/lesson-2-card.json`)
- **Given** a pot of 2, **when** 2/5 of the bets are bluffs, **then** fold and call are worth the same.
  (`vectors/lessons-1-to-3/lesson-3-odds.json`)
- **Given** no engine, **when** the reader answers a guess, **then** the reply still comes.
  (`vectors/lessons-1-to-3/engine-missing.json`)

## Not specified (implementer's choice)

- Layout, colors, and how charts and bars are drawn.
- The wording of the lessons, within rule 21.
- What a toy says while it loads or when it cannot, as long as it says which.
- How keyboard focus moves after a button goes away. It should not get lost.

## Spec decisions

None of its own. SD-02, SD-06 and SD-08 apply. For the math page, SD-08 means that the toys say that they could not load.

## Verification

Any implementation must reproduce every file under `vectors/lessons-1-to-3/`, within SD-06:

1. `vectors/lessons-1-to-3/quizzes.json`: the right answer to each of the 7 questions.
2. `vectors/lessons-1-to-3/lesson-1-size.json`: counts, 30 points and 9 deals.
3. `vectors/lessons-1-to-3/lesson-2-card.json`: 9 pairs.
4. `vectors/lessons-1-to-3/lesson-3-odds.json`: 21, 29 and 37 steps, and 9 presses on the chart.
5. `vectors/lessons-1-to-3/engine-missing.json`: the guesses still answer. The notes are informative.

## Dependencies

**Builds on:** DECON-01, DECON-03. **Blocks:** DECON-08.

## Provenance (non-normative)

Citations at the commit pinned in `MANIFEST.md`. They show that each behavior
exists in the original. They never bind a rebuild.

- Formats: `www/math.js:58-80`. Slider and chart: `www/math.js:89-182`. Guesses: `www/math.js:201-215`.
- Lesson 1: `www/math.js:217-281`. Lesson 2: `www/math.js:283-322`. Lesson 3: `www/math.js:324-398`.
- Loading: `www/math.js:722-765`.
- Text and questions: `www/math.html:50-206`.
- Tests: `tests/math.spec.ts`, `src/math.rs:614-697`.
