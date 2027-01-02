# EPIC-160: The Three-Card Cycle (CYCLE)

> **Moved 28 December 2026** from `pktoy-cycle` to `pktoy`. The text below keeps
> the old paths: `src/` is now `games/cycle/src/`, `www/` is `www/cycle/`,
> `tests/` is `tests/cycle/`, and `docs/page.md` is `docs/cycle/page.md`.
>
> **New cards 30 December 2026.** J is now Rock, Q is Paper and K is Scissors. The
> rules and the numbers are the same. The text below keeps the old names. In the
> algebra on the page, the prize is now `w`, because `p` is the share of paper.

*Numbered in pkdocs
[`epic-numbering.md`](https://github.com/ImperialBower/pkdocs/blob/main/reference/epic-numbering.md).*

## Summary

- **Builds:** a small game to play, rock-paper-scissors with a J, a Q and a K,
  and a page with five short lessons on regret matching.
- **Why:** regret matching is the idea that CFR repeats at every decision. The
  Kuhn and Leduc pages show regrets, but only inside a whole poker game.
- **Shape:** the game is one Rust module that implements pkcore's
  `ExtensiveGame`. pkcore solves it, a thin shim returns JSON, and the page
  draws it.
- **Proves it:** `cargo test` pins each number the lessons teach. Playwright
  moves each control and reads the result.
- **Status:** Phases 0 to 4 and 6 are done: the game, the shim, the five lessons
  and a game to play. The reading list is built. Left: someone who knows no
  maths reads the lessons (5c), and then the links from the Kuhn and Leduc
  pages go in.

---

## Context

The repository is a fresh `/dev-playbook rust-page` scaffold. The page shows its
version (`www/index.html:11`) and `src/lib.rs:16` returns it. `make ayce` passed
on 27 December 2026, before the first commit.

pkcore 0.27.1 has everything except the game: the trait, `Cfr`, `BestResponse`
and `ProfileValue`. pkdocs decided on 27 December 2026 that a game made only for
teaching starts in the repository of its page
([`theory-book-concept.md`](https://github.com/ImperialBower/pkdocs/blob/main/concepts/theory-book-concept.md)
§ 0, Where the teaching games live).

### The trap: with equal wins, nothing happens

CFR starts at equal thirds. When every win is worth 1, equal thirds is already
the answer. In a trial, every regret was still 0 after 10,000 steps. So the
page needs a prize that can change. When J's win over K is worth 2, the regrets
move, and the answer surprises: the card to play more is Q, not J.

### What this EPIC does not do

- No tree, no hidden cards, no CFR walk. Those are pktoy-kuhn's subject.
- No other games. Red or Black, and three piles, come later if at all.
- No CFR+, sampling or other variants.
- No shared widgets and no lab fixture. bowery EPIC-111 is not built. The
  fixture (bower EPIC-31) is not in the `rust-page` stack yet.
- No change to pkcore.

---

## Status

| Component | Status |
|---|---|
| Scaffold and quality gate | **Complete** (27 December 2026, `b5ea3fb`, live) |
| `CycleGame` (`src/cycle.rs`) | **Complete** (27 December 2026, `0772dcb`) |
| `CycleMath` and `CycleLearner` (`src/math.rs`) | **Complete** (27 December 2026, `11408dc`) |
| Page shell and lessons 1–3 | **Complete** (27 December 2026, `1af36c8`) |
| Lessons 4–5 | **Complete** (27 December 2026, `bb94341`) |
| The game page (`www/index.html`) | **Complete** (27 December 2026) |
| Reading list, links from the other pages | Built 27 December 2026. The links wait for the reader (5c) |
| A reader who knows no maths | Not done |

---

## Goals

- A reader who knows no maths can say **what regret is**, and why the
  **average** is the answer and the latest plan is not.
- Every lesson has a **control to move** and a **number that answers**.
- Every number comes from **the game and pkcore** at run time, and none from a
  constant in JavaScript.
- The game can **move out unchanged** when something else needs it.

## Scope

The rules the game must obey:

- Two players. Each holds J, Q and K, and plays one face down.
- Q beats J, K beats Q, J beats K. Equal cards pay nothing.
- A win pays 1 chip, except that J's win over K pays the **prize**, `p`.
- `p` is a finite number above 0. The page offers 1, 2 and 3.
- Neither player sees the other's card before both have played.

The maths the page must get right:

- **Answer.** J `1/(2+p)`, Q `p/(2+p)`, K `1/(2+p)`. Each player's value is 0.
- **Regret** of a card: what it would have earned, minus what I earned.
- **Regret matching:** play each card in proportion to its regret so far. A
  regret below 0 counts as 0. If none is above 0, play them equally.

---

## Domain map

| Domain concept | Code construct | Status |
|---|---|---|
| Card, prize, win, payoff | `Card`, `CycleGame` (`src/cycle.rs`) | ✅ |
| Not seeing the other card | `Seat` as the information set (`src/cycle.rs`) | ✅ |
| A plan: three shares | `TabularProfile` (pkcore) | ✅ |
| What a habit costs | `BestResponse`, `ProfileValue` (pkcore) | ✅ |
| Regret, one step at a time | `Cfr`, `InfoNode` (pkcore) | ✅ |
| Lesson | `<section class="lesson">` in `www/math.html` | ✅ |

---

## Design

### The five lessons

Each has the same parts as the Kuhn and Leduc lessons: a **question** to guess
first, a **toy** to move, the **reason** in two or three sentences, the full
**derivation** in a closed `<details>`, and a **Read more** line.

| # | Lesson | Toy | What the reader finds |
|---|---|---|---|
| 1 | Why be unpredictable? | Equal wins. Slide my three shares; the other player's best reply answers. | Any habit can be beaten. Only equal thirds cannot |
| 2 | What if one win pays more? | Pick the prize, then guess which card to play most. | Q, because it beats J. At `p = 2` the answer is 1/4, 1/2, 1/4 |
| 3 | What is regret? | Play one round, then see what each card would have earned. | I play K, they play J, `p = 2`: I lose 2. J's regret is 2 and Q's is 3 |
| 4 | How do regrets make a plan? | Play rounds. The regrets add up, and bars turn them into the next plan. | More regret means more play. Below 0 counts as 0 |
| 5 | Let it learn | Two copies play each other. Step by 1, 10 or 100. | The next plan swings. The average settles on lesson 2's answer |

Lesson 5 starts at `p = 2`. A reader who picks `p = 1` sees every regret stay at
0, and the page says why: it began at the answer.

### The worked example for lesson 5

At `p = 2`, the first two steps can be done by hand. They must appear on the
page in this form:

- **Step 1.** Both play equal thirds. J earns 1/3, Q earns 0, K earns −1/3, and
  the plan earns 0. The regrets are 1/3, 0, −1/3. Only J is above 0, so the next
  plan is all J.
- **Step 2.** The other player now always plays J. J earns 0, Q earns 1, K earns
  −2. The regrets become 1/3, 1, −7/3. The next plan is 1/4 J and 3/4 Q.

### `CycleGame`

`src/cycle.rs` (new):

```rust
/// Rock-paper-scissors with cards: Q beats J, K beats Q, J beats K.
pub struct CycleGame { prize: f64 }

impl CycleGame {
    /// `prize` is what J wins from K. Every other win is worth 1.
    pub fn new(prize: f64) -> Result<Self, PKError>;
    /// The one plan that no reply can beat: J, Q, K.
    pub fn answer(&self) -> [f64; 3];
}

impl ExtensiveGame for CycleGame {
    type State = CycleState;   // the cards played so far
    type Action = Card;
    type InfoSet = Seat;       // a player knows only which seat they are in
    // …
}
```

- **Two turns, not one.** The trait has no move that both players make at once.
  P0 plays first, and P1's information set does not hold P0's card. That is the
  same game.
- **Its own module, with no page in it.** It uses pkcore, and nothing from
  `wasm-bindgen`, `src/math.rs` or `www/`. A test reads the file and holds this.
- **Errors are `PKError`,** because the trait returns it. This crate cannot add
  a variant.
- **`answer` is a formula,** and a test checks it against `BestResponse`. The
  page uses it to mark the target; it does not teach the solver.

### `CycleMath` and `CycleLearner`

`src/math.rs` (new):

```rust
#[wasm_bindgen]
impl CycleMath {
    /// JSON: `{ mix: [f64; 3] }`
    pub fn answer(prize: f64) -> String;
    /// What each reply earns against `mix`, and the best of them.
    /// `cards` names every card that earns `best`: there can be a tie.
    /// JSON: `{ replies: [f64; 3], best, cards: [String] }`
    pub fn replies(prize: f64, mix: &[f64]) -> String;
    /// One round: what I earned, and each card's regret.
    /// JSON: `{ earned, regret: [f64; 3] }`
    pub fn round(prize: f64, mine: &str, theirs: &str) -> String;
    /// The plan that regret matching makes of these regrets.
    /// JSON: `{ mix: [f64; 3] }`
    pub fn plan(regret: &[f64]) -> String;
}

/// CFR on the cycle, one step at a time.
#[wasm_bindgen]
impl CycleLearner {
    #[wasm_bindgen(constructor)]
    pub fn new(prize: f64) -> Result<CycleLearner, JsError>;
    /// JSON: `{ iteration, regret, next, average, gap, next_gap }`, for P0
    pub fn step(&mut self, iterations: u32) -> String;
}
```

- **Errors, not clamps.** Bad input returns `{ error }`, as `KuhnMath` and
  `LeducMath` do.
- **`plan` must agree with pkcore.** pkcore has regret matching only inside
  `InfoNode::current_strategy`, and an `InfoNode` starts with no regret and
  cannot be given any. So `plan` is a small function here, and a test holds it
  equal to `CycleLearner`'s `next` over 100 steps.
- **`CfrVariant::Vanilla`, `UpdateOrder::Simultaneous`.** This is the method the
  papers describe first, and the one the worked example does by hand. With one
  decision for each player, CFR is regret matching.
- **Two gaps.** `gap` is for the average, and `next_gap` for the plan it plays
  next. Together they show that only the average settles.
- **P0 only.** Both seats do the same thing, apart from rounding.

### The lessons page

The lessons are `www/math.html`, with `www/lessons.js` and `www/style.css`. The
first plan had no game to play, so they were the front page until Phase 6. The
page follows pktoy-leduc's `math.html` in
layout, access (labels, keyboard, `aria-live`, no sideways scroll at 320 px) and
what it does when the module cannot load. The prose is written in
`docs/page.md` first.

### The game page

`www/index.html` and `www/game.js`. Both pages use `www/shared.js`.

- **Three opponents.** A habit plays one card, chosen by chance, in two of
  every three rounds. A learner uses regret matching on the cards you play. The
  best plan is `CycleMath::answer`.
- **No new Rust.** `CycleMath::round` with the two cards swapped gives the
  learner's regrets, and `CycleMath::plan` makes its plan.
- **Their card is drawn before you choose,** so it cannot depend on yours.
- **How you play.** After 10 rounds, the page says what a best reply to your
  shares would win, and which single card would have done better.

---

## Work Items

### Phase 0 — Scaffold

- [x] **0a.** `/dev-playbook rust-page pktoy-cycle`; `make ayce` green.
- [x] **0b.** First commit, the GitHub repository, and Pages turned on.

### Phase 1 — The game

- [x] **1a.** `Card`, `Seat`, `CycleState`, `CycleGame::new`. Test:
  `a_bad_prize_is_an_error`.
- [x] **1b.** `impl ExtensiveGame`. Tests: `each_pair_of_cards_pays_its_rule`,
  `the_second_player_does_not_see_the_first_card`.
- [x] **1c.** `answer`. Tests: `no_reply_beats_the_answer`,
  `each_habit_has_its_price`.
- [x] **1d.** Test: `the_game_knows_nothing_of_the_page`.

### Phase 2 — The shim

- [x] **2a.** `CycleMath`. Tests: `replies_name_every_card_that_is_best`,
  `one_round_gives_its_regrets`, `plan_shares_by_regret_above_zero`,
  `bad_input_is_an_error`, `the_json_has_the_names_the_page_reads`.
- [x] **2b.** `CycleLearner`. Tests: `the_first_two_steps_match_the_page`,
  `equal_wins_teach_it_nothing`, `the_average_reaches_the_answer`,
  `split_steps_equal_one_long_run`, `plan_agrees_with_the_learner`.

### Phase 3 — The page and lessons 1–3

- [x] **3a.** Write the prose in `docs/page.md`. A browser test holds the page to
  it: `the site says what docs/page.md says`.
- [x] **3b.** The shell: lesson layout, sliders, bars, errors. The three shares
  always add up. They are counted in rounds out of 60, because 60 divides by 3,
  4 and 5: each best plan on the page is then a whole number.
- [x] **3c.** Lessons 1, 2 and 3, with a browser test for each.

### Phase 4 — Lessons 4–5

- [x] **4a.** Lesson 4: regrets as running totals, and the plan they make. The
  plan itself picks the reader's card, by chance. The other player now plays K
  in half of the rounds. Against lesson 3's habit, half J, two replies are
  equally good at `p = 2`, so the regrets would never point to one card.
- [x] **4b.** Lesson 5: the stepper, the worked example, and a chart of the next
  plan and the average. It stops at 1,000 steps. The page shows what a best
  reply wins from each plan (`CycleMath::replies`), the measure of lessons 1
  and 2. So it does not read `gap` and `next_gap`, which only the Rust tests use.

### Phase 5 — Around the page

- [x] **5a.** The reading list. Each link was requested on 27 December 2026 and
  gave its page. The final Hart and Mas-Colell paper is paywalled, so the page
  links to the free 1996 working paper in the authors' university repository.
  The repository refuses scripts that ask for the PDF itself, so open that one
  by hand.
- [ ] **5b.** Links from pktoy-kuhn ("start here", at the top) and both reading
  lists. Written, and not committed until 5c.
- [ ] **5c.** Someone who knows no maths reads it (exit criterion 4).
- [ ] **5d.** Flip the Status table, and update pkdocs.

### Phase 6 — A game to play

Added on 27 December 2026: the site had lessons and nothing to play.

- [x] **6a.** Move the lessons to `www/math.html`, and share the helpers.
- [x] **6b.** The game against three opponents. Tests in `tests/game.spec.ts`:
  `their card is chosen before yours`, `the learner learns from your cards by
  regret matching`, `the best plan is the one from lesson 2`.
- [x] **6c.** How you play, after 10 rounds.

---

## Test Plan

Measured on 27 December 2026 with a throwaway crate on pkcore 0.27.1. Tests
allow 1e-9, except where a row says otherwise.

What the best reply earns against a habit:

| Shares of J, Q, K | `p = 1` | `p = 2` | `p = 3` |
|---|---|---|---|
| 1/3, 1/3, 1/3 | 0 | 1/3 | 2/3 |
| 1, 0, 0 | 1 | 1 | 1 |
| 1/2, 1/4, 1/4 | 1/4 | 1/4 | 1/2 |
| 1/2, 1/2, 0 | 1/2 | 1/2 | 1/2 |
| the answer for that `p` | 0 | 0 | 0 |

The learner at `p = 2`, for P0:

| Steps | Regrets J, Q, K | Next plan | Average | Gap |
|---|---|---|---|---|
| 1 | 1/3, 0, −1/3 | 1, 0, 0 | 1/3, 1/3, 1/3 | 2/3 |
| 2 | 1/3, 1, −7/3 | 1/4, 3/4, 0 | 2/3, 1/6, 1/6 | 1 |
| 10,000 | — | — | within 0.01 of 1/4, 1/2, 1/4 | under 0.03 |

- **Do not pin regrets after many steps.** The path swings, so a rounding
  difference in the last digit can grow. Pin the average, loosely.
- **The gap goes up from step 1 to step 2.** That is right, and the page must
  not promise that every step is better.
- `equal_wins_teach_it_nothing`: at `p = 1`, all regrets are 0 after 1,000
  steps.
- **Playwright:** one test for each lesson that moves the control and reads the
  number; no sideways scroll at 320 px; the prose is still readable when the
  `.wasm` request is blocked.

## Key Files

| File | Role |
|---|---|
| `src/cycle.rs` | New: the game and its tests |
| `src/math.rs` | New: `CycleMath`, `CycleLearner` and their tests |
| `src/lib.rs` | The two `mod` lines; `AppInfo` stays |
| `docs/page.md` | The prose |
| `www/index.html`, `www/game.js` | The game |
| `www/math.html`, `www/lessons.js` | The lessons |
| `www/shared.js`, `www/style.css` | What both pages use |
| `tests/lessons.spec.ts` | New: one test for each lesson |

## Reuse (do NOT recreate)

- pkcore `src/games/extensive.rs`: `ExtensiveGame`, `TabularProfile`,
  `BestResponse`, `ProfileValue`.
- pkcore `src/analysis/tabular/cfr.rs`: `Cfr`. Do not write a second solver.
- pktoy-leduc `src/math.rs`: `LeducLearner`, for the shape of a stepper.
- pktoy-leduc `www/math.js` and `www/math.css`: the slider, bars, line chart and
  guess helpers. Copy what is needed. A third copy is the price until bowery
  EPIC-111 ships.

## Compatibility

A new repository, so nothing can break. Nothing else depends on it.

## Dependencies

- **Blocks:** nothing.
- **Built on:** pkcore 0.27 (`tabular`) and the `rust-page` stack.
- **Related:** pktoy-kuhn EPIC-WEB-05 and pktoy-leduc's math page (the lesson
  format); bowery EPIC-111 (later, the pictures).

## Verification

```bash
make ayce
make serve    # then open http://localhost:8080
```

Exit criteria:

1. Each lesson has a control that changes a number from Rust.
2. The Rust tests pin both tables in the Test Plan.
3. `src/cycle.rs` compiles in a crate that has only pkcore.
4. A person who knows no maths reads the page, and can say why Q is played most
   at `p = 2` and why the average is the answer. A test cannot prove this one:
   ask someone.

---

## Questions, now decided

1. **Who plays the other side in lessons 3 and 4?** Decided: a
   fixed habit, half J in lesson 3 and half K in lesson 4. It shows regret
   building toward a clear reply. Lesson 5 has the learner.
2. **One prize, or a prize for each win?** One keeps the page small. Three make
   a better puzzle. Decided: one.
