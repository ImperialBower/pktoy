# DECON-07: Lessons 1 To 5

> **How it works.** This epic explains one slice of pktoy-kuhn, working from
> the code. The excerpts are quoted from commit
> [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011),
> and from its engine, `pkcore` 0.27.0, with `// …` marking cuts. Links point to
> the files in this repo, with line anchors. The golden vectors under
> `vectors/` are what that code produces. The Scope rules and the vectors are
> the contract; the excerpts show one way to keep it.

## In plain words

- The second page teaches the math in short lessons. This slice covers the first
  five.
- Each lesson asks for a guess, gives you something to move, and answers with a
  number.
  1. **How big is the game?** Walk the tree of one hand and count.
  2. **What is a hand worth?** See the price of each action.
  3. **What does a bluff cost?** Find where a call is as good as a fold: 1 bluff in 4
     bets.
  4. **Why exactly 1/3?** Push P0 as low as you can, playing as P1.
  5. **Is there one right answer?** Move alpha and see P0's earnings stay flat.
- **Indifferent** means that two actions earn the same, so you do not care which one
  you take. Perfect play makes the *other* player indifferent.
- The numbers come from the scorer ([DECON-03](DECON-03_Scoring_Strategies.md)). This slice picks the plans, asks the
  question and puts the answer into words.
- Sliders move in sixtieths, so that 1/4, 1/3 and 1/2 are exact.

## Context

The math page has seven lessons. This slice covers what they share (number formats,
quizzes, sliders) and the first five lessons.

This epic does **not** cover:

- lessons 6 and 7 ([DECON-08](DECON-08_Lessons_6_To_7.md));
- how values are computed ([DECON-03](DECON-03_Scoring_Strategies.md));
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

19. A control sets alpha from 0 to 12/36, starting at 6/36 ([SD-14](#sd-14)). A switch, on at first,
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
| Quiz | Options and the reply to each, for all seven lessons | [`quizzes.json`](vectors/lessons-1-to-5/quizzes.json) |
| Size | Every point of every deal, the counts, and both groupings | [`lesson-1-size.json`](vectors/lessons-1-to-5/lesson-1-size.json) |
| Value of a spot | All 12 decisions at the start, then P1's Queen as P0's bets change | [`lesson-2-value.json`](vectors/lessons-1-to-5/lesson-2-value.json) |
| Price of a bluff | All 61 positions | [`lesson-3-bluff.json`](vectors/lessons-1-to-5/lesson-3-bluff.json) |
| Why 1/3 | 49 pairs of chances | [`lesson-4-why.json`](vectors/lessons-1-to-5/lesson-4-why.json) |
| Alpha family | All 13 alphas, keeping up and not | [`lesson-5-family.json`](vectors/lessons-1-to-5/lesson-5-family.json) |
| No engine | What still works | [`engine-missing.json`](vectors/lessons-1-to-5/engine-missing.json) |

Notes on the vector fields:

- `sixtieths` and `thirty_sixths` are control positions.
- `bars` lists each action or card with its shown value.
- In [`lesson-1-size.json`](vectors/lessons-1-to-5/lesson-1-size.json), `ends` holds P0's payoffs in the order of [DECON-01](DECON-01_Game_Rules_And_Tree.md), and `tiles` has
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

## How pktoy-kuhn does it

The page is [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html), and [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js) makes it move. The engine works out every
value of play. The script builds plans, subtracts, and chooses words.

**1. Numbers become text** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L44-L56)). Fractions are reduced whole numbers,
never decimals turned back into fractions:

```js
function fraction(steps, of = STEPS) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(steps, of);
  return steps % of === 0 ? String(steps / of) : `${steps / d}/${of / d}`;
}

/** Chips with a sign: "+0.50", "−1.00", "0.00". */
function chips(value, digits = 2) {
  const size = Math.abs(value).toFixed(digits);
  if (Number(size) === 0) return size;
  return (value < 0 ? '−' : '+') + size;
}
```

**2. Two values become a sentence** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L160-L167)). `SAME` is 1e-9:

```js
function verdict(spot) {
  const [first, second] = spot.actions;
  const gap = second.value - first.value;
  if (Math.abs(gap) < SAME) return `${first.action} and ${second.action} are worth the same. It does not matter which you choose.`;
  const better = gap > 0 ? second : first;
  const size = Math.abs(gap);
  return `${better.action} is better, by ${size < 0.01 ? 'less than 0.01' : size.toFixed(2)} chips per hand.`;
}
```

**3. A lesson offers only the choices that matter** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L334-L345)). This is rule
13:

```js
function choicesThatMatter(history, card) {
  const others = CARDS.filter(c => c !== card);
  const from = {
    '':          ['Check', 'Bet'],
    'Check':     ['', 'Check,Bet'],
    'Bet':       [''],
    'Check,Bet': ['Check'],
  }[history];
  const theirs = from.flatMap(h => others.map(c => [h, c]));
  // If P0 checks and P1 bets, P0 must choose again.
  return history === '' ? [...theirs, ['Check,Bet', card]] : theirs;
}
```

**4. A share becomes a plan** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L389-L394)):

```js
function queenFacing(share) {
  const mix = ask('equilibrium', 0).mix;
  mix[place('', 'J')] = share <= 1 / 2 ? share / (1 - share) : 1;
  mix[place('', 'K')] = share <= 1 / 2 ? 1 : (1 - share) / share;
  return ask('spot', mix, 'Q', 'Bet');
}
```

**5. Lesson 4 compares both actions of two cards** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L455-L467)):

```js
const mix = p1Plays(bluff / STEPS, call / STEPS);
const gain = (card, history) => {
  const [passive, active] = ask('spot', mix, card, history).actions;
  return active.value - passive.value;
};
const jack = gain('J', ''), queen = gain('Q', 'Check,Bet');
const says = [];
if (jack > SAME) says.push('P0 bets every Jack, because your Queen folds too often.');
if (jack < -SAME) says.push('P0 never bets a Jack, because your Queen calls too often.');
if (queen > SAME) says.push('P0 calls with every Queen, because your Jack bluffs too often.');
if (queen < -SAME) says.push('P0 folds every Queen to a bet, because your Jack does not bluff enough.');
$('why-verdict').textContent = says.join(' ')
  || 'P0’s Jack and Queen earn the same either way. P0 cannot do better than this.';
```

**6. Lesson 5 asks what P1 can win** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L488-L493)). P0's earnings are the
negative of P1's best-reply value:

```js
function p0Plays(n, keepsUp) {
  const mix = ask('equilibrium', n / PARTS).mix;
  if (!keepsUp) mix[place('Check,Bet', 'Q')] = 1 / 3;
  return mix;
}
const earns = (n, keepsUp) => -ask('score', p0Plays(n, keepsUp)).best_response[1];
```

**7. A failed load leaves the text alone** ([`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L780-L799)). The quizzes are set up
before the engine is asked for, so they keep working.

Things to notice:

- Lesson 4 explains only P0's Jack and Queen. When P1's Queen calls every bet, P0's best reply
  also bets every King. The page does not say so.
- Lesson 5 says alpha is "the same slider as in the trainer"
  ([`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html#L264)). The idea is the same, but the steps are not ([SD-14](#sd-14)).
- [`docs/EPIC-WEB-05_Learn_The_Math.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-05_Learn_The_Math.md#L77-L101) says that no number is a constant in the
  script. Two are: the 1/2 of rule 12 and the fixed 1/3 of rule 19.

## Perspectives

| Perspective | May | Must not | Boundary invariant |
|---|---|---|---|
| Learner | Guess, move every control, repeat | Break the page or reach an impossible plan | Every position of a control is a valid plan |
| Page author | Write the text and choose the starting plans | State a number that the scorer contradicts | The page and the trainer agree |

God-mode, Administrative, Player and Observer/operator: N/A for this slice.

## Work Items

### Phase 0 — Shared parts

- [ ] **0a.** Fractions, chips and verdicts. Proves: [`lesson-3-bluff.json`](vectors/lessons-1-to-5/lesson-3-bluff.json).
- [ ] **0b.** Quizzes, and the missing engine. Proves: [`quizzes.json`](vectors/lessons-1-to-5/quizzes.json), [`engine-missing.json`](vectors/lessons-1-to-5/engine-missing.json).

### Phase 1 — Lessons 1 to 3

- [ ] **1a.** Size. Proves: [`lesson-1-size.json`](vectors/lessons-1-to-5/lesson-1-size.json).
- [ ] **1b.** Value of a spot. Proves: [`lesson-2-value.json`](vectors/lessons-1-to-5/lesson-2-value.json).
- [ ] **1c.** Price of a bluff, with its chart. Proves: [`lesson-3-bluff.json`](vectors/lessons-1-to-5/lesson-3-bluff.json).

### Phase 2 — Lessons 4 and 5

- [ ] **2a.** Why 1/3. Proves: [`lesson-4-why.json`](vectors/lessons-1-to-5/lesson-4-why.json).
- [ ] **2b.** The alpha family. Proves: [`lesson-5-family.json`](vectors/lessons-1-to-5/lesson-5-family.json).

## Test Plan

- **Given** lesson 2 at the start, **when** nothing is moved, **then** Fold is −1.00, Call is
  −0.67, and `Call is better, by 0.33 chips per hand.` ([`lesson-2-value.json`](vectors/lessons-1-to-5/lesson-2-value.json))
- **Given** neither P0's Jack nor King bets, **when** P1's Queen faces a bet, **then** the spot
  has no value. ([`lesson-2-value.json`](vectors/lessons-1-to-5/lesson-2-value.json))
- **Given** lesson 3 at 15/60, **when** the verdict is read, **then** Fold and Call are worth
  the same. ([`lesson-3-bluff.json`](vectors/lessons-1-to-5/lesson-3-bluff.json))
- **Given** both chances at 1/3 in lesson 4, **when** the best is read, **then** it is
  `−0.0556`. ([`lesson-4-why.json`](vectors/lessons-1-to-5/lesson-4-why.json))
- **Given** alpha 1/3 and a Queen that does not keep up, **when** P0's earnings are read,
  **then** they are `−0.1667`. ([`lesson-5-family.json`](vectors/lessons-1-to-5/lesson-5-family.json))

## Not specified (implementer's choice)

- How the tree, bars and charts are drawn, their axes, and how many points they use.
- Wording of titles, labels, explanations and proofs, within rule 20.
- How the page is made accessible. The original gives each control a text value, announces
  verdicts, and describes each chart in words. A rebuild should do no worse.
- Whether the explanations can be folded away.

## Spec decisions

> <a id="sd-14"></a>**Spec decision SD-14:** Lesson 5 and the trainer move alpha in different steps. Must they
> match? **Options:** one scale everywhere / keep both. **Chosen:** keep both. Lesson 5 uses
> 36ths and reaches exactly 1/3. The trainer uses thousandths and stops at 0.333
> ([SD-12](DECON-06_Trainer_Study_Panels.md#sd-12)). Both are the same alpha.

## Verification

Any implementation must reproduce every file under `vectors/lessons-1-to-5/`, within
[SD-07](DECON-03_Scoring_Strategies.md#sd-07) and [SD-09](DECON-05_Trainer_Hand_Flow.md#sd-09):

1. [`quizzes.json`](vectors/lessons-1-to-5/quizzes.json): which option is right.
2. [`lesson-1-size.json`](vectors/lessons-1-to-5/lesson-1-size.json): every payoff, count and grouping, and who acts at every point.
3. [`lesson-2-value.json`](vectors/lessons-1-to-5/lesson-2-value.json) to [`lesson-5-family.json`](vectors/lessons-1-to-5/lesson-5-family.json): every number, and which verdict appears.

## Dependencies

**Builds on:** [DECON-01](DECON-01_Game_Rules_And_Tree.md), [DECON-02](DECON-02_Equilibrium_Family.md), [DECON-03](DECON-03_Scoring_Strategies.md). **Blocks:** [DECON-08](DECON-08_Lessons_6_To_7.md).

## Code references

At [`9f0e928`](https://github.com/ImperialBower/pktoy-kuhn/commit/9f0e928eb1d73c9e4a685e1c7752a724daf1d011), with the `pkcore` engine at 0.27.0
([`2e7c0ae`](https://github.com/ImperialBower/pkcore/commit/2e7c0ae013e72e12a23883848c01b6350aea5081)):

- Shared: formats [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L44-L58), sliders [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L62-L81), verdicts
  [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L160-L167), quizzes [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L169-L183), loading
  [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L780-L808).
- Lessons: 1 [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L185-L329), 2 [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L331-L384), 3
  [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L386-L422), 4 [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L424-L479), 5 [`www/math.js`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.js#L481-L538).
- Text and facts: [`www/math.html`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/www/math.html#L47-L291).
- Tests: [`tests/math.spec.ts`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/tests/math.spec.ts#L22-L349).
- Design history: [`docs/EPIC-WEB-05_Learn_The_Math.md`](https://github.com/ImperialBower/pktoy/blob/9f0e928eb1d73c9e4a685e1c7752a724daf1d011/docs/EPIC-WEB-05_Learn_The_Math.md).
