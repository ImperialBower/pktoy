# DECON-07: Lessons 1 To 3

> **How it works.** This epic explains one slice of pktoy-leduc, working from
> the code. The excerpts are quoted from commit
> [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df),
> and from its engine, `pkcore` 0.27.1, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- The math page has seven short lessons. Each one starts with a guess, then gives you a **toy** to move, then
  explains what you saw.
- This epic has what all seven share (numbers, guesses, loading) and the first three lessons.
- **Lesson 1** walks one hand, button by button, and counts how big the game is.
- **Lesson 2** shows what one public card can change. A Jack beats a King one time in four.
- **Lesson 3** puts a price on a call: how often must the other player be bluffing?
- None of these three needs a trained plan, so they are ready at once.

## Context

This slice is the math page's shared parts and its first three lessons. Every number that a toy shows
comes from the same engine as the trainer.

This epic does **not** cover:

- lessons 4 to 7 ([DECON-08](DECON-08_Lessons_4_To_7.md));
- the sums themselves ([DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-03](DECON-03_Scoring_Strategies.md));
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
   and 6 wait for a plan to be trained, and say how far the training is ([DECON-08](DECON-08_Lessons_4_To_7.md)).
5. **No engine.** If the engine cannot load, each toy says so. The text and the guesses still work.
6. **Charts and sliders.** Pressing or dragging on a chart that belongs to a slider moves the slider to the nearest step.

**Lesson 1**

7. **Count.** The lesson shows `30 deals × 184 ways to finish each = 5,520 endings`, and a table with the spots and the
   decisions of round one, round two and the whole game ([DECON-01](DECON-01_Game_Rules_And_Tree.md), rules 13 and 14).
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
| Guess | All 7 questions, with the reply to every answer | [`quizzes.json`](vectors/lessons-1-to-3/quizzes.json) |
| Lesson 1 | Counts, 30 points in one hand, and the endings of every deal | [`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json) |
| Lesson 2 | All 9 pairs of cards | [`lesson-2-card.json`](vectors/lessons-1-to-3/lesson-2-card.json) |
| Lesson 3 | Every step of the slider for the 3 pots, and presses on the chart | [`lesson-3-odds.json`](vectors/lessons-1-to-3/lesson-3-odds.json) |
| No engine | What still works | [`engine-missing.json`](vectors/lessons-1-to-3/engine-missing.json) |

Notes on the vector fields:

- `[marked]` stands for the row that the page points out.
- `across` is a place on the chart, from 0 at the left end of the scale to 1 at the right.
- In the quiz file, `replies` has one reply for each entry of `options`.
- In [`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json), `after_four_checks` is the last sentence if nobody bets, for each public card.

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

## How pktoy-leduc does it

The page is [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.html), and [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js) does the rest. The engine works out every value.

**1. Signs and zeros** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L65-L70)). The amount is rounded first, so a tiny loss does not show as `−0.00`:

```js
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}
```

**2. Guesses compare text** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L201-L215)). The right answer is in the page, beside the question:

```js
button.addEventListener('click', () => {
  for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
  reply.textContent = button.textContent === guess.dataset.right
    ? 'Yes. Use the toy to see why.'
    : 'Not quite. Use the toy to find out.';
});
```

**3. Lesson 1 gets its buttons from the rules** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L256-L267)). Four cards are left, but a set keeps one of each rank:

```js
} else if (hand.turn === 'chance') {
  $('size-status').textContent = 'Round one is over. Turn up the public card.';
  const ranks = [...new Set(ask('runouts', cards).runouts.map(runout => runout.public))];
  buttons = ranks.map(rank => step(`Public card: ${rank}`, () => { shown = rank; }));
} else {
  const me = Number(hand.turn.at(-1));
  $('size-status').textContent =
    `P${me} holds ${cards[me]} and acts now. P${me} cannot see P${1 - me}’s card.`;
  buttons = hand.legal_actions.map(({ action, cost }) => step(cost ? `${action} (+${cost})` : action, () => {
    history = read(LeducTable.apply(cards, shown, history, action), 'LeducTable.apply').history;
  }));
```

**4. Lesson 2 uses "nobody bets"** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L285-L289)). In that plan the first action is always a check, so its worth is the worth of the
card ([DECON-03](DECON-03_Scoring_Strategies.md), rule 9):

```js
// With nobody betting, the value of the first action is the value of the card.
const nobodyBets = LeducMath.check_down();
const worth = CARDS.map(card => [card, spotOf(nobodyBets, card, '', '').actions[0].value]);
nobodyBets.free();
```

**5. Lesson 3 turns a share into a plan** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L338-L352)). P0 has two Jacks to bluff with but only one King, so the share of bluffs is
not the same as the chance to bluff. The engine then scores the plan:

```js
function facing(line, share) {
  // P1 holds a Queen and a King is up. So P0 has two Jacks to bet with, but only one King.
  const jack = share <= 2 / 3 ? Math.min(1, share / (2 * (1 - share))) : 1;
  const king = share <= 2 / 3 ? 1 : Math.min(1, 2 * (1 - share) / share);
  let plan = random;
  for (const [card, bet] of [['J', jack], ['Q', 0], ['K', king]]) {
    const next = LeducMath.with_row(plan, card, 'K', line, [1 - bet, bet]);
    if (plan !== random) plan.free();
    plan = next;
  }
  const { actions } = spotOf(plan, 'Q', 'K', line + '|Bet');
  plan.free();
  return actions.filter(({ action }) => action !== 'Raise');
}
```

**6. The slider's size** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L380-L381)):

```js
// In these steps, a call is as good as a fold at step 8 for every pot.
of = 2 * (pot + bet + call);
```

Things to notice:

- Rule 18's formulas are nowhere in the code. The page asks the engine for two points and draws straight lines
  ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L382-L388)).
- The toys are revealed one by one, so an error in one of them stops the later ones ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L738-L759)).

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Guess, walk any hand, move every control in any order | Reach a hand or a share that cannot happen | Every position of every control is a valid case |
| Page author | Build toys on the engine's answers | Type a computed number into the page | Every value comes from the engine |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Shared parts

- [ ] **0a.** Number formats, and guesses. Proves: [`quizzes.json`](vectors/lessons-1-to-3/quizzes.json).
- [ ] **0b.** Loading and failure. Proves: [`engine-missing.json`](vectors/lessons-1-to-3/engine-missing.json).

### Phase 1 — Three toys

- [ ] **1a.** Lesson 1. Proves: [`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json).
- [ ] **1b.** Lesson 2. Proves: [`lesson-2-card.json`](vectors/lessons-1-to-3/lesson-2-card.json).
- [ ] **1c.** Lesson 3. Proves: [`lesson-3-odds.json`](vectors/lessons-1-to-3/lesson-3-odds.json).

## Test Plan

- **Given** Q against K, **when** both players check in round one, **then** the toy offers J, Q and K as the public card.
  ([`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json))
- **Given** J against J, **when** round one is over, **then** only Q and K are offered.
  ([`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json))
- **Given** a Jack against a King, **when** nobody bets, **then** the reader wins with 1 of the 4 cards.
  ([`lesson-2-card.json`](vectors/lessons-1-to-3/lesson-2-card.json))
- **Given** a pot of 2, **when** 2/5 of the bets are bluffs, **then** fold and call are worth the same.
  ([`lesson-3-odds.json`](vectors/lessons-1-to-3/lesson-3-odds.json))
- **Given** no engine, **when** the reader answers a guess, **then** the reply still comes.
  ([`engine-missing.json`](vectors/lessons-1-to-3/engine-missing.json))

## Not specified (implementer's choice)

- Layout, colors, and how charts and bars are drawn.
- The wording of the lessons, within rule 21.
- What a toy says while it loads or when it cannot, as long as it says which.
- How keyboard focus moves after a button goes away. It should not get lost.

## Spec decisions

None of its own. [SD-02](DECON-01_Game_Rules_And_Tree.md#sd-02), [SD-06](DECON-03_Scoring_Strategies.md#sd-06) and [SD-08](DECON-05_Trainer_Hand_Flow.md#sd-08) apply. For the math page, [SD-08](DECON-05_Trainer_Hand_Flow.md#sd-08) means that the toys say that they could not load.

## Verification

Any implementation must reproduce every file under `vectors/lessons-1-to-3/`, within [SD-06](DECON-03_Scoring_Strategies.md#sd-06):

1. [`quizzes.json`](vectors/lessons-1-to-3/quizzes.json): the right answer to each of the 7 questions.
2. [`lesson-1-size.json`](vectors/lessons-1-to-3/lesson-1-size.json): counts, 30 points and 9 deals.
3. [`lesson-2-card.json`](vectors/lessons-1-to-3/lesson-2-card.json): 9 pairs.
4. [`lesson-3-odds.json`](vectors/lessons-1-to-3/lesson-3-odds.json): 21, 29 and 37 steps, and 9 presses on the chart.
5. [`engine-missing.json`](vectors/lessons-1-to-3/engine-missing.json): the guesses still answer. The notes are informative.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-03](DECON-03_Scoring_Strategies.md). **Blocks:** [DECON-08](DECON-08_Lessons_4_To_7.md).

## Code references

At [`a95a1ae`](https://github.com/ImperialBower/pktoy-leduc/commit/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df), with the `pkcore` engine at 0.27.1
([`0e294b7`](https://github.com/ImperialBower/pkcore/commit/0e294b78ea93e62fbfa1aaac6828cc04b2053f3b)):

- Formats: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L58-L80). Slider and chart: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L89-L182). Guesses: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L201-L215).
- Lesson 1: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L217-L281). Lesson 2: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L283-L322). Lesson 3: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L324-L398).
- Loading: [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.js#L722-L765).
- Text and questions: [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/www/math.html#L50-L206).
- Tests: [`tests/math.spec.ts`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/tests/math.spec.ts), [`src/math.rs`](https://github.com/ImperialBower/pktoy/blob/a95a1aebfe5dabf5e28525cd2adf5ab8debee4df/src/math.rs#L614-L697).
