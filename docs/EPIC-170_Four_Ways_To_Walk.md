# EPIC-170: Four Ways to Walk the Tree (WALKS)

> **Moved 28 December 2026** from `pktoy-leduc` to `pktoy`. The text below keeps
> the old paths: `src/` is now `games/leduc/src/`, `www/` is `www/leduc/`,
> `tests/` is `tests/leduc/`.
> The Playwright project it adds is
> `leduc-walks`, and the helpers it shares go to `www/shared/` (Task 8 of
> [`pktoy-move-plan.md`](pktoy-move-plan.md)).

> **Built 2 January 2027**, on top of `3bb0f1c`, as `pktoy` 0.9.0. Where the
> text below and the page differ, the
> [corrigendum](#implementation-corrigendum) is right. One box is open: 6a, a
> reader who knows no maths.

*Numbered in pkdocs
[`epic-numbering.md`](https://github.com/ImperialBower/pkdocs/blob/main/reference/epic-numbering.md).*

> **Provenance.** Drafted 2026-12-28 against pktoy-leduc `main` @ `ac27007`
> (`0.3.0`, `Cargo.toml:3`) and pkcore `main` @ `657ca1c2` (`0.27.1`). The
> numbers in this document were measured on that date with a throwaway crate
> that was not kept. They are in pkdocs
> [`cfr-sampling-reference.md`](https://github.com/ImperialBower/pkdocs/blob/main/reference/cfr-sampling-reference.md)
> § 3. Phase 1 measures them again with the real solvers. No code in this
> document has been compiled.

## Summary

- **Builds:** a third page, with six short lessons on how much of the game a
  computer has to play in order to learn it: all of it, one public card, one
  deal, or one hand.
- **Why:** lesson 7 of the math page says that in each step the computer
  "plays all 30 deals, every public card and every betting line"
  (`www/math.html:353`). That is plain CFR. Real poker is too big for it. The
  methods that reach real poker differ in what they leave out, and Leduc is
  the smallest game here in which all of them differ.
- **Shape:** pkcore solves, a thin shim returns JSON, and the page draws it,
  as on the other two pages. One picture carries the page: a map of the deals
  that lights up where a walk has been.
- **Proves it:** `cargo test` pins each number the lessons teach. Playwright
  moves each control and reads the result.
- **Status:** Built on 2 January 2027, on pkcore 0.31.0. Only the reader test
  (6a) is open.

---

## Context

**What the page has.** Seven lessons (`www/math.html:37-43`). The last one
steps plain CFR and CFR+ and shows regrets, the next plan and the average
plan (`www/math.html:338-405`, `src/math.rs:487-527`). Both methods walk the
whole game in every step.

**What pkcore has.** Plain CFR, and one sampling method, external sampling.
Neither can say what one walk entered. pkcore EPIC-141 adds chance sampling,
outcome sampling, public chance sampling, a count of public states, and
`Traced::trace_iteration`.

**What was measured.** One walk on Leduc, for one player:

| Method | It plays | States | Public states | Decisions it changes |
|---|---|---|---|---|
| Plain CFR | everything | 9,451 | 241 | 144 |
| Public chance sampling | every deal, one public rank | 3,451 | 91 | 54 |
| Chance sampling | one deal, one public card | 91 | 91 | 18 |
| External sampling | the same, and one reply at each of the other player's turns | 21.3 | not counted | not counted |
| Outcome sampling | one hand | 6.8 | 6.8 | 2.0 |

The last two are means, because their walks differ in length.

How close each one gets, in chips a hand, for the same number of states.
Lower is better. Sampled rows are the mean of ten seeds. These are
exploitability; the page shows the gap, which is twice that (Question 3).

| Method | 10⁵ states | 10⁶ | 10⁷ | 10⁸ |
|---|---|---|---|---|
| Plain CFR | 1.3047 | 0.1725 | 0.0214 | 0.0037 |
| External sampling | 0.4274 | 0.0924 | 0.0270 | 0.0087 |
| Chance sampling | 0.8131 | 0.1605 | 0.0493 | 0.0144 |
| Outcome sampling | 1.0359 | 0.3172 | 0.0806 | 0.0200 |
| Public chance sampling | 1.6840 | 0.4454 | 0.0869 | 0.0217 |

**What came after this plan.** `www/leduc/methods.html` (29 December 2026) has
a section each for CFR, CFR+, DCFR, Fictitious Play and external sampling. It
teaches how each method *learns*. This page teaches how much each walk *plays*,
so the two do not say the same things. This page links to that one for external
sampling, and gives it no lesson (Question 5).

### The trap: the page cannot show public chance sampling winning

It is last in the table above. Leduc has three public ranks, so turning one
card saves little and adds noise. The method is made for games with many
public cards and many private hands, and its paper measures time with a walk
that handles every hand at once. Counted in public states, it is four to five
times closer than chance sampling at every budget (reference note, § 3.4).

**A longer deck does not rescue it.** The same crate ran Leduc's rules with
6 and with 13 ranks (reference note, § 3.7). *Turn one card* is still last
counted in states, and plain CFR still beats it counted in public states.
Lesson 6 must not say otherwise.

**A longer deck does show the larger point.** With 13 ranks, the three
methods that deal one hand all pass plain CFR, the best of them by five times
at 10⁹ states. On Leduc itself plain CFR wins in the end. So lesson 5 must
say that its winner is the winner on a small game, and that the order turns
over as the game grows.

So the page must not promise a winner. It shows what each method plays, what
that costs in two units, and why the cost unit changes on the way to hold'em.

### What this EPIC does not do

- No solver. Every algorithm is pkcore's. If pkcore cannot do something, this
  page does not do it.
- No change to the trainer, to the math page's lessons, or to the lab
  contract. `LAB.md` already says the math page is not a lab; nor is this one.
- No CFR+, Linear CFR or DCFR on this page. They are the other axis, and
  lesson 7 has CFR+.
- No vector walk and no hold'em. Lesson 6 points at them.
- No bigger deck. pkcore 0.31.0 has a game with more ranks (EPIC-140,
  `LadderGame`). The race on 13 ranks is the lesson to add later: see Deferred.
- No shared widgets from bowery. EPIC-111 is not built, so the page draws its
  own map and chart.

---

## Status

| Component | Status |
|---|---|
| pkcore with EPIC-141, and the pin moved to it | **Complete** (0.30.0, 2027-01-01) |
| Shared page helpers in `www/shared/lesson.js` | **Complete** (0.7.2) |
| `LeducWalker`, `LeducFirstWalks` and `WalkMath` (`games/leduc/src/walks.rs`) | **Complete** (2027-01-02) |
| Prose (`docs/leduc/walks.md`) | **Complete** (2027-01-02) |
| Page shell, the deal map, lessons 1–2 | **Complete** (2027-01-02) |
| Lessons 3–4 | **Complete** (2027-01-02) |
| Lesson 5, the race | **Complete** (2027-01-02); not timed on a phone |
| Lesson 6, reading list, links from the other pages | **Complete** (2027-01-02) |
| A reader who knows no maths | Planned: this needs a person |

---

## Goals

- A reader who knows no maths can say **what each method leaves out**, and
  **what that buys and costs**.
- **One picture** for all of them: the deals, lit where a walk has been.
- Every lesson has a **control to move** and a **number that answers**.
- Every number comes from **pkcore at run time**, and none from a constant in
  JavaScript.
- The page is **honest about the loser**: it says why public chance sampling
  is last on this game, and where it is first.

## Scope

The words the page uses, and what each means:

- **A walk:** the computer plays through part of the game once, for one
  player, and changes that player's plan.
- **Plain CFR** plays everything: all 30 deals, every public card, every
  betting line.
- **Turn one card** (public chance sampling) plays every deal and every
  betting line, with one public rank.
- **Deal one hand** (chance sampling) plays one deal and one public card, and
  every betting line.
- **One reply** (external sampling) is the same, and the other player takes
  one action at each turn.
- **Play one hand** (outcome sampling) plays one deal, one public card and
  one betting line.
- **The gap** is what the page already calls it: what a perfect opponent
  gains, for both seats added (`src/math.rs:475`).

What the page must get right:

- A sampled walk is **right on average**: over all the draws, the changes add
  up to what plain CFR would have made.
- A sampled walk is **noisy**: two seeds give two answers. The race shows the
  spread, not one line.
- **Cost is counted in states**, and for the race also in **public states**.
  The page says which.
- With **no public card**, turning one card changes nothing. On Kuhn the
  method is plain CFR.
- Playing one hand must **explore**. With no exploring, an action that looked
  bad once is never tried again.

---

## Domain map

| Domain concept | Code construct | Status |
|---|---|---|
| The five methods | pkcore `Cfr`, `PublicChanceSampling`, `ChanceSampling`, `ExternalSampling`, `OutcomeSampling` | ✅ all five, in pkcore 0.30.0 |
| What a walk entered | pkcore `WalkTrace`, `GamePath` | ✅ in pkcore 0.30.0 |
| A walk, as deals and boards | `LeducWalker::trace` (`games/leduc/src/walks.rs`) | ✅ |
| A run to a budget | `LeducWalker::run_to` | ✅ |
| The deal map | `WalkMath::map`, drawn by `www/leduc/walks-draw.js` | ✅ |
| Lesson | `<section class="lesson">` in `www/leduc/walks.html` | ✅ |
| A long run away from the page | `www/leduc/race-worker.js`, after `www/leduc/worker.js` | ✅ |

---

## Design

### The six lessons

Each has the parts of the math page's lessons (`www/math.html:338-405`): a
**question** to guess first, a **toy** to move, the **reason** in two or three
sentences, the full **derivation** in a closed `<details>`, and a **Read
more** line.

The order is a ladder. Each lesson leaves out one more thing.

| # | Lesson | Toy | What the reader finds |
|---|---|---|---|
| 1 | Must it play every hand? | The deal map, empty. Press *One walk of plain CFR*. | Everything lights. 9,451 states, and 144 decisions changed. It learns from all of it and pays for all of it |
| 2 | Turn one card | Press *One walk*. One public rank lights, in every deal. Then the same on Kuhn. | 3,451 states, 54 decisions. On Kuhn, which has no public card, the result is plain CFR to the last digit |
| 3 | Deal one hand | Press *One walk*, again and again. One cell lights each time, and the map fills. Then: one decision's regret, averaged over many walks, beside plain CFR's. | 91 states, 18 decisions. Each walk is wrong; the average is right |
| 4 | Play one hand | Press *One walk*. One betting line is written out. Slide how much it explores. | About 7 states, 2 decisions. A rare hand gives a large change. One line of text names the method between lessons 3 and 4, external sampling |
| 5 | Which is fastest? | Guess, then race all five on one chart. Switch the cost from states to public states. | Early, the samplers lead. Late, plain CFR leads, on a game this small. The unit moves *turn one card* from last to second |
| 6 | Why real poker turns one card | Two numbers for Leduc and for hold'em: private hands, and pairs of hands. | 6 and 30; 1,326 and 1,624,350. A walk that handles every hand at once pays for hands, not pairs |

### The deal map

Three small grids, one for each public rank. In each, a row is P0's card and
a column is P1's: nine cells. A cell shows how many of the 30 deals it holds:
2 where the cards are equal, 4 elsewhere. A cell is blank on the board whose
rank both private cards already use, so 24 of the 27 are real.

A walk lights the cells it reached, for the player it updated:

- Plain CFR: all 24.
- Turn one card: the 8 real cells of one board.
- Deal one hand: one cell of one board.
- Play one hand: one cell of one board, and the betting line beside it.

Under the map: states, public states and decisions changed, for this walk and
in all.

**Why ranks and not the 30 deals.** Thirty by four is too wide for a phone,
and the two Jacks play alike. The count in the cell keeps the page honest.

**Why this picture.** It is the table of the reference note (§ 1), drawn. One
picture for every method is what lets a reader tell them apart.

### The worked numbers

The page must show these, and a Rust test pins each:

- **Lesson 2, Kuhn.** After 50 steps, *turn one card* and plain CFR give the
  same gap on Kuhn.
- **Lesson 3, right on average.** Take one decision of P0, such as the King
  before anyone has acted. Show its regrets after one step of plain CFR, then
  from one sampled first step, then the mean over 10, 100 and 1,000 first
  steps with different seeds, moving towards plain CFR's numbers. It must be
  a decision of P0. P0 walks first, against a plan that is still even. P1
  walks after P0 has changed, and P0 changes differently for each seed, so
  P1's mean is not plain CFR's number. Lesson 7 works a P1 number by hand
  (`www/math.html:395`); this lesson cannot reuse it.
- **Lesson 6.** Leduc: 6 cards, 6 × 5 = 30 pairs. Hold'em: 1,326 hands, and
  1,326 × 1,225 = 1,624,350 pairs. Rust works these out from the deck sizes.

### `LeducWalker` and `WalkMath`

`src/walks.rs` (new):

```rust
/// One of the five methods on Leduc, with its working shown.
#[wasm_bindgen]
pub struct LeducWalker { /* one pkcore solver */ }

#[wasm_bindgen]
impl LeducWalker {
    /// `method` is `cfr`, `turn_card`, `deal_hand`, `one_reply` or `play_hand`.
    /// `explore` is used by `play_hand` only. Plain CFR ignores `seed`.
    #[wasm_bindgen(constructor)]
    pub fn new(method: &str, seed: u32, explore: f64) -> Result<LeducWalker, JsError>;

    /// One more step, and what each of its walks entered.
    /// JSON: `{ iteration, walks: [{ player, states, public_states, decisions,
    ///          cells: [{ p0, p1, board, ends }], line }] }`
    /// `line` is the one betting line of `play_hand`, and absent otherwise.
    pub fn trace(&mut self) -> String;

    /// Runs until `states` states have been visited in all, then measures.
    /// JSON: `{ iteration, states, public_states, gap }`
    pub fn run_to(&mut self, states: f64) -> String;
}

#[wasm_bindgen]
pub struct WalkMath;

#[wasm_bindgen]
impl WalkMath {
    /// The empty map and the size of the whole game.
    /// JSON: `{ ranks, cells: [{ p0, p1, board, deals }], states, public_states, decisions }`
    pub fn map() -> String;
    /// *Turn one card* and plain CFR on Kuhn after `steps`.
    /// JSON: `{ turn_card, cfr }`, each a gap
    pub fn kuhn(steps: u32) -> String;
    /// One decision of P0: its regrets after the first step of plain CFR,
    /// taking turns, and the mean over the first steps of `method` with seeds
    /// 1 to `walks`. A decision of P1 is refused.
    /// JSON: `{ actions, full: [f64], mean: [f64] }`
    pub fn on_average(method: &str, walks: u32, card: &str, history: &str) -> String;
    /// JSON: `{ leduc: { hands, pairs }, holdem: { hands, pairs } }`
    pub fn sizes() -> String;
}
```

- **The method names are the page's words.** The shim maps them to pkcore's
  types. An unknown name returns `{ error }`, as `LeducLearner` does
  (`src/math.rs:513-527`).
- **`trace` turns ends into cells.** pkcore gives each end as a path.
  `GamePath::state` plays it, and the state gives both private ranks and the
  public rank. The shim counts ends per cell.
- **Errors, not clamps.** `explore` at or below 0 is refused by pkcore, and
  the shim passes the refusal on.
- **`run_to` takes a number of states, not of steps.** One step of plain CFR
  costs 18,902 states and one of *play hand* costs about 14.
- **`gap` is `nash_conv`,** as in lesson 7 (`src/math.rs:475`).

### The page

`www/walks.html` and `www/walks.js` (new), with `www/math.css`. Write the
prose in `docs/walks.md` first, as pktoy-cycle does with its `docs/page.md`;
a browser test holds the page to it.

The math page keeps its helpers inside `www/math.js`: `read` (`:33`), `el`
(`:45`), `lineChart` (`:131`), `drawBars` (`:185`). Phase 0 moves the ones
both pages need to `www/shared.js`. The math page's 66 tests guard the move.

The race runs in a worker, after `www/worker.js:1-58`, so the page never
freezes. It sends one line of the chart at a time.

---

## Work Items

### Phase 0 — Prerequisites

- [x] **0a.** pkcore has released EPIC-141. Move the pin (`Cargo.toml:14`).
  `make ayce` is green before anything else changes.
- [x] **0b.** Move the helpers both pages need to `www/shared/lesson.js`.
  Done in `pktoy` 0.7.2. `make test` still finds `math:66`, all green
  (`Makefile:34`).
- [x] **0c.** Add the Playwright project `walks` beside `math`
  (`playwright.config.ts:7-9`, `:39`), keep its spec out of the lab projects,
  and add `walks:0` to `TEST_COUNTS`.

### Phase 1 — The shim

- [x] **1a.** `WalkMath::map`. Tests `the_map_has_24_real_cells`,
  `the_cells_hold_30_deals`, `the_game_has_9451_states_and_241_public_states`.
- [x] **1b.** `LeducWalker::new` and `trace`. One test per method,
  `one_walk_of_<method>`: the cells it lights, its states, public states and
  decisions, as in [Context](#context). Test `an_unknown_method_is_an_error`.
- [x] **1c.** `LeducWalker::run_to`. Tests `it_stops_at_the_budget` and
  `the_same_seed_gives_the_same_gap`.
- [x] **1d.** `WalkMath::kuhn`, `on_average`, `sizes`. Tests
  `on_kuhn_turning_a_card_is_plain_cfr`,
  `the_mean_of_many_walks_nears_the_full_walk`,
  `a_decision_of_p1_is_refused`,
  `holdem_has_1326_hands_and_1624350_pairs`.
- [x] **1e.** Measure the tables of [Context](#context) again through the
  shim, natively. Where a number differs from the crate's by more than the
  spread between seeds, correct this document and say why.
- [x] **1f.** `make lint` and `make test-rust` green.

### Phase 2 — The page, and lessons 1–2

- [x] **2a.** Write lessons 1 and 2 in `docs/walks.md`. Test
  `the site says what docs/walks.md says`.
- [x] **2b.** `www/walks.html`, `www/walks.js`, the deal map. The general
  tests of the math page, for this page: loads with no errors, the contents
  list, closed derivations, no sideways scroll at 360 and 320 px, text stays
  without WASM (`tests/math.spec.ts:43-126`).
- [x] **2c.** Lesson 1. Tests: one walk lights 24 cells; the counts read
  9,451 and 144.
- [x] **2d.** Lesson 2. Tests: one walk lights 8 cells of one board; a second
  walk can light another board; the Kuhn readout says the two gaps are equal.

### Phase 3 — Lessons 3–4

- [x] **3a.** Lesson 3. Tests: one walk lights one cell; ten walks light at
  most ten; the mean moves towards the full walk's number as walks go up.
- [x] **3b.** Lesson 4. Tests: one walk writes one betting line; the explore
  slider cannot reach 0; the line about external sampling is there.

### Phase 4 — The race

- [x] **4a.** Time `run_to` in the browser for each method at 10⁵, 10⁶ and
  10⁷ states. Choose the largest budget and number of seeds that finish in
  about ten seconds on a phone (Question 4).
- [x] **4b.** `www/race-worker.js`. Tests: the page answers while the race
  runs; *Stop* stops it.
- [x] **4c.** Lesson 5. Tests: five lines; each sampled line has a band; the
  cost switch redraws; the guess has one right answer, taken from the race
  and not typed in.

### Phase 5 — Around the page

- [x] **5a.** Lesson 6, and the reading list: the three papers, pkdocs'
  reference note, and pksolver when it exists.
- [x] **5b.** Links: from lesson 7 of the math page, from the trainer
  (`www/index.html:428`), and in `README.md`.
- [x] **5c.** Set `walks:` in `TEST_COUNTS` to the real count. Bump to
  `0.4.0`. `make ayce` green.
- [x] **5d.** In pkdocs: the pktoy-leduc row of `theory-book-concept.md`
  § 0, and this EPIC's line in `epic-numbering.md`.

### Phase 6 — A reader

- [ ] **6a.** Someone who knows the rules and no maths reads lessons 1 to 5,
  and says what *deal one hand* leaves out and why its answers wobble.

### Deferred

- **The race on a longer deck.** A dial for the number of ranks under lesson
  5's chart. Measured in the crate: with 3 ranks plain CFR leads from 10⁷
  states; with 13 it is behind all three methods that deal one hand at 10⁹.
  pkcore 0.31.0 has the game for it: `LadderGame` with
  `LadderRules::leduc().with_ranks(13)`. 10⁹ states is too many for a browser,
  so the lesson would show recorded runs or a smaller budget.
- **A game on which *turn one card* is first.** None is known. One public
  card and 13 ranks is not enough.

---

## Test Plan

Rust, in `src/walks.rs`:

- `one_walk_of_<method>`, five tests — what each method plays. These are the
  page's main claims.
- `on_kuhn_turning_a_card_is_plain_cfr` — the claim of lesson 2.
- `the_mean_of_many_walks_nears_the_full_walk` — the claim of lesson 3.
- `the_same_seed_gives_the_same_gap` — a race can be repeated.
- `the_map_has_24_real_cells`, `the_cells_hold_30_deals` — the picture.
- `an_unknown_method_is_an_error` — the refusal.

Browser, in `tests/walks.spec.ts`:

- The general tests of 2b.
- `the site says what docs/walks.md says`.
- Per lesson, the tests named in Phases 2 to 5: each moves one control and
  reads one number.

## Key Files

| File | Role |
|---|---|
| `src/walks.rs` | `LeducWalker`, `WalkMath` (new) |
| `src/lib.rs` | Exports them |
| `www/walks.html`, `www/walks.js` | The page (new) |
| `www/race-worker.js` | The race (new) |
| `www/shared.js` | Helpers both lesson pages use (new, moved from `www/math.js`) |
| `docs/walks.md` | The prose (new) |
| `tests/walks.spec.ts` | The browser tests (new) |
| `playwright.config.ts`, `Makefile` | The `walks` project and its count |
| `Cargo.toml` | The pkcore pin |

## Reuse (do NOT recreate)

- pkcore `analysis::tabular` — every solver. Nothing is solved here.
- `src/math.rs:487-527` — `LeducLearner`: how a solver is wrapped, stepped
  and reported.
- `src/lib.rs:44-53` — `Json::of`, which turns an error into `{ error }`.
- `src/hand_text.rs` — the words for cards and betting lines.
- `www/math.js:131` — `lineChart`, with its log scales (`:591-594`).
- `www/worker.js:1-58` — how a long run stays off the page.
- `www/math.css` — the lesson styles.
- `tests/math.spec.ts:43-134` — the tests every lesson page should pass.

## Compatibility

- **Preserves** the trainer, the math page, the lab contract and every
  existing test.
- **Adds** one page, one module, one worker, one Playwright project.
- **Changes** the pkcore pin, and moves some helpers out of `www/math.js`.
- A minor version: `0.4.0`.

## Dependencies

- **Blocks:** nothing.
- **Built on:** pkcore EPIC-141 (three solvers, public states, `Traced`,
  `GamePath`), pkcore EPIC-128 (`Cfr`, `ExternalSampling`).
- **Related:** pkdocs `theory-book-concept.md` (§ 3 chapter 10, § 6 item 4,
  the algorithm race), pkdocs `cfr-sampling-reference.md` (the breakdown and
  the numbers), pkcore EPIC-131 (the walk that handles every hand at once),
  pkcore EPIC-140 (a longer deck), bowery EPIC-111 (the views that will draw
  the map and the chart).

## Verification

```bash
make lint
make test-rust
make check-deps
make test-count
make test
make ayce
```

Exit criteria:

1. One walk of each method lights the cells this document says, and the page
   reads the counts from the walk.
2. On Kuhn, *turn one card* and plain CFR show the same gap.
3. The race draws five lines, with a band for each sampled method, in states
   and in public states.
4. No number on the page is typed in JavaScript.
5. `make ayce` is green, with `math:66` unchanged.
6. A reader who knows no maths has read it (6a).

---

## Questions

1. **A page of its own, or lessons 8 to 13 on the math page?** Proposed: its
   own page. The math page is about the game. This one is about the methods,
   and its race is heavy.
2. **Ladder order, or the order of the papers?** Proposed: the ladder, which
   leaves out one more thing each lesson. The papers' order is deal, play,
   turn.
3. **Which gap?** Proposed: the page's own, both seats added, as lesson 7
   has it. The reference note uses half of that.
4. **How long may the race run?** Not known until 4a. Natively, 10⁷ states
   took well under a second per run. The crossing where plain CFR takes the
   lead is between 10⁶ and 10⁷, so the race should reach 10⁷ if it can.
5. **Does external sampling get a lesson?** Proposed: no. It is one line of
   lesson 4 and one line of the race.
6. **`on_average` builds a fresh solver per seed.** If laying the game out
   1,000 times is slow in the browser, ask pkcore for a way to restart a
   solver with a new seed.

**Answers (2 January 2027).** 1: its own page. 2: the ladder. 3: both seats
added. 4: 10⁷ states with 5 seeds, which takes 7 seconds on a Mac. 5: no
lesson, one paragraph in lesson 4. 6: not needed, see the corrigendum, item 4.

---

## Implementation corrigendum

As of 2 January 2027. What was built, where it differs from the text above:

1. **"One reply" can turn more than one public card.** The plan said it turns
   one. pkcore's `ExternalSampling` draws a card at each betting line that gets
   to round two, so one walk lights one to three boards. The test is
   `one_walk_of_one_reply`, and lesson 4 says it.
2. **A walk of "play one hand" can light no cell.** About 1 in 5 ends with a
   fold in round one, before a public card. `board` is then `null`, and the map
   shows the deal with a dashed border on each board it could still get.
3. **Chance sampling is better than the table in [Context](#context) says.**
   Measured again through the shim, with seeds 1 to 10: 0.5702, 0.1355 and
   0.0373 at 10⁵, 10⁶ and 10⁷ states. The plan has 0.8131, 0.1605 and 0.0493,
   from a crate that drew a card for each betting line. The other rows agree up
   to 10⁷. 10⁸ was not measured again. This is what pkdocs'
   reference note, § 3.8, found too. So in public states, *turn one card* is
   about three times closer than *deal one hand*, not four to five.
4. **`on_average` became `LeducFirstWalks`.** It keeps the sum, so the page adds
   1, 10 or 100 walks at a time and nothing freezes.
5. **`trace` also gives `largest_change`**, the largest change to one regret.
   Lesson 4 needs it, to show that a rare hand counts a lot.
6. **The explore slider also shows a gap**: the mean of 5 runs of 10⁶ states.
   Too little exploring is clearly worse.
7. **The race has a cost slider.** The reader moves it, and a table gives each
   method's gap and place at that cost.
8. **The seeds give other numbers in a browser** than on a 64-bit computer,
   because pkcore uses `SmallRng`. So the browser tests check the order, and
   not exact gaps, for the sampled methods.
9. **The race was not timed on a phone.** It draws each run when it ends, one
   seed of every method first, and has a *Stop* button.
10. **Names.** The page is "How much must a computer play?". The drawing code is
    in `walks-draw.js`, the style in `walks.css`. The version is 0.9.0, not
    `0.4.0`, and `TEST_COUNTS` has `leduc-walks:22`.

| Phase | Status |
|---|---|
| 0 — Prerequisites | **Complete** |
| 1 — The shim | **Complete**, 19 Rust tests |
| 2 — Lessons 1–2 | **Complete** |
| 3 — Lessons 3–4 | **Complete** |
| 4 — The race | **Complete**, but not timed on a phone |
| 5 — Around the page | **Complete** |
| 6 — A reader | Open |
