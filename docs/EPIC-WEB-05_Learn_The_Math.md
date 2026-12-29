# EPIC-WEB-05: Learn the Math Behind the Game (MATH)

> **Moved 28 December 2026** from `pktoy-kuhn` to `pktoy`. The text below keeps
> the old paths: `src/` is now `games/kuhn/src/`, `www/` is `www/kuhn/`,
> `tests/` is `tests/kuhn/`.

**Status: Complete, except exit criterion 5** (2026-12-27, version 0.4.0). Line numbers cite `4039ac6`, before Phase 0.
**Depends on:** EPIC-WEB-01, EPIC-WEB-02, EPIC-WEB-03; `pkcore` (`games::extensive`, `tabular` feature).
Uses `pkcore` 0.27.0, the first version with `ProfileValue`.

## Summary

- **Builds:** a second page, `www/math.html`, with seven short interactive lessons and a list of resources.
- **Why:** the trainer shows the right numbers but never says where they come from, and some of its text is wrong.
- **Shape:** `pkcore` gains `ProfileValue`, which scores any strategy for any small game. `KuhnMath` here is a thin wrapper that turns 12 sliders into JSON.
- **Proves it:** `cargo test` pins each number the lessons teach; Playwright moves each control and reads the result.
- **Status:** Built. One check is left, and it needs a person: exit criterion 5.

---

## Context

The trainer is one page. It has a playable hand, an alpha slider
(`www/index.html:788`), a strategy table (`www/index.html:804`) and a CFR panel
(`www/index.html:816`). It shows *what* the equilibrium is. It never shows
*why*: nothing on the page derives the 1/3, the 3-to-1 ratio, or −1/18. The
README lists eight outside links, but the site itself links to none of them.

`pkcore` already has what the lessons need, and this repo does not use it yet:

- `BestResponse::value`, `strategy` and `nash_gap` score any profile.
- `KuhnGame` gives the whole game tree through the `ExtensiveGame` trait.
- `Cfr` (behind the dependency-free `tabular` feature) exposes the regrets
  after each iteration. `KuhnCfr`, used at `src/lib.rs:399`, keeps them private.

### The trainer teaches three wrong things today

A math page beside these would contradict them, so they come first (Phase 0).
Each was checked with `pkcore 0.26.0` on 2026-12-26.

1. **"Alpha = 0 … easy to exploit"** (`www/index.html:924`) and
   **"1/3 — Nash equilibrium"** as the only one (`www/index.html:796`, `:927`,
   `src/lib.rs:264`). Every alpha from 0 to 1/3 is an equilibrium. At 0, 0.1,
   0.2 and 1/3 the value is −1/18 and the Nash gap is 0 (below 1e-15).
2. **"AI Bluff Frequency" / "AI never bluffs"** (`www/index.html:790`, `:924`).
   Alpha belongs to P0. When the AI is P1 the slider changes nothing it does:
   P1's Jack still bluffs 1/3, as `tests/strategy-table.spec.ts:181` pins.
3. **The CFR panel compares with alpha = 1/3** (`src/lib.rs:406`). CFR lands on
   a different equilibrium. After 100,000 iterations P0's Jack bets 0.220, not
   0.333, with a gap of 0.0013. The panel makes a success look like a miss.

### What this EPIC does not do

- It does not change the rules, the hand flow, the scoring, or the mode toggle.
- It does not cover Leduc, three-player Kuhn, or mental poker.
- It does not move the existing free functions in `src/lib.rs` into `impl`
  blocks. New code follows that rule; the old code is separate work.
- It does not edit the closed EPICs or `docs/demo-evaluation.md`, which repeats
  mistake 1 at lines 35–39. That file is a dated evaluation.

---

## Status

| Component | Status |
|---|---|
| Trainer text and CFR comparison corrected | **Complete** (Phase 0, 2026-12-26) |
| `ProfileValue` in `pkcore` | **Complete** (0.27.0, on crates.io 2026-12-27) |
| `KuhnMath` wrapper (`src/math.rs`) | **Complete** (Phase 1, 2026-12-27) |
| `KuhnLearner` step-by-step CFR export | **Complete** (Phase 4, 2026-12-27) |
| `www/math.html` shell, navigation, shared controls | **Complete** (Phase 2, 2026-12-27) |
| Lessons 1–3 (count, expected value, bluff price) | **Complete** (Phase 2, 2026-12-27) |
| Lessons 4–5 (indifference, the alpha family) | **Complete** (Phase 3, 2026-12-27) |
| Lesson 6 (break it) | **Complete** (Phase 3, 2026-12-27) |
| Lesson 7 (learn it) | **Complete** (Phase 4, 2026-12-27) |
| Resources section and README link repair | **Complete** (Phase 5, 2026-12-27) |
| `cargo test` in the Makefile and CI | **Complete** (Phase 0; passed in CI at `c1ffc88`) |

---

## Goals

- A reader who knows only the rules can explain **why a Jack must bluff**.
- Every lesson has a **control to move** and a **number that answers**. No
  lesson is text alone.
- Every number on the page comes from **`pkcore`** at run time, not from a
  constant in JavaScript.
- Each lesson points to **one or two resources** for the next step.
- The trainer and the math page **never disagree**.

## Scope

The math the page must teach, and must get right:

- **Size.** 6 deals × 5 betting lines = 30 endings. 24 decision states fold
  into 12 information sets.
- **Payoffs.** Zero-sum, in chips. A fold or a checked showdown moves 1; a
  called bet moves 2.
- **Value.** At equilibrium P0 loses 1/18 of a chip per hand (−0.0556).
- **Freedom.** P0 has a family of equilibria, one for each alpha in [0, 1/3].
  P1 has exactly one equilibrium strategy.
- **Gap.** `pkcore` reports two numbers. `nash_conv` adds both players' best
  replies; `exploitability` is half of it. The trainer's CFR panel shows
  `nash_conv` under the label "Exploitability". The math page shows
  `nash_conv`, names it "gap", and explains both terms once.

---

## Domain map

| Domain concept | Code construct | Status |
|---|---|---|
| Deal, action, history, payoff | `KuhnState`, `KuhnGame` (`pkcore`) | ✅ |
| Information set (what a player knows) | `KuhnInfoSet` (`pkcore`) | ✅ |
| Equilibrium family | `KuhnStrategy::gto(alpha)` (`pkcore`) | ✅ |
| Any strategy, good or bad | `TabularProfile` (`pkcore`) | ✅ |
| Best reply and gap | `BestResponse`, `NashGap` (`pkcore`) | ✅ |
| Expected value of a profile, and of each action | `ProfileValue` (`pkcore`) | ✅ |
| Twelve sliders as a strategy | `KuhnMath` (`src/math.rs`) | ✅ |
| Regret, one iteration at a time | `Cfr`, `InfoNode` → `KuhnLearner` | ✅ |
| Lesson | `<section class="lesson">` in `www/math.html` | ✅ |

---

## Design

### The seven lessons

Each lesson has the same four parts: a **question** the reader guesses first, a
**toy** to move, the **reason** in two or three sentences, and the full
**derivation** in a closed `<details>`. A **Read more** line ends it.

| # | Lesson | Toy | What the reader finds |
|---|---|---|---|
| 1 | How big is the game? | A clickable tree: pick a deal, walk a betting line, see the payoff. A second view groups states a player cannot tell apart. | 30 endings, but only 12 decisions to learn |
| 2 | What is a hand worth? | Pick one spot and one card. Slide the opponent's mix. Two bars show the value of each action. | Expected value is a weighted average |
| 3 | What does a bluff cost? | Slide the bettor's bluff share. See the value of calling with a Queen. | A 1-chip bet into 2 chips needs 1 bluff in 4 bets: one bluff for three value bets |
| 4 | Why exactly 1/3? | Two sliders for P1: bluff with J, call with Q. A line shows P0's best reply. | P0's best reply is lowest when both are 1/3 |
| 5 | Is there one right answer? | An alpha slider, with the value drawn as a flat line. | Every alpha gives −1/18. Q must call alpha + 1/3 to keep up |
| 6 | Break it | All 12 sliders, preset leaks, the live gap, and the best reply spelled out. | Some leaks cost nothing until the other player uses them |
| 7 | How does a computer learn it? | Step CFR by 1, 10 or 100. See regrets, the current mix, the average mix and the gap curve. | The current mix swings; the *average* settles |

The derivations behind lessons 3–5. They must appear on the page in this form.

- **P1's Queen calls y = 1/3.** P0's Jack earns `(−1 − 3y)/2` by betting and
  −1 by checking and then folding. They are equal at `y = 1/3`.
- **P1's Jack bluffs x = 1/3.** P0's Queen faces a bet from J (weight x) or K
  (weight 1). Calling earns `(2x − 2)/(x + 1)`; folding earns −1. They are
  equal at `x = 1/3`.
- **P0's King bets 3·alpha.** P1's Queen faces a bet from J (weight alpha) or K
  (weight k). Calling equals folding when `k = 3·alpha`. Since `k ≤ 1`, alpha
  can be at most 1/3.
- **P0's Queen calls alpha + 1/3.** P1's Jack earns the same from a bluff and
  a check when `3c = 1 + 3·alpha`.

### `ProfileValue` (in `pkcore`)

`pkcore/src/games/extensive.rs`, beside `BestResponse`. This is the contract
the page needs; `pkcore` owns the final shape.

```rust
/// What a strategy profile is worth, for any `ExtensiveGame`.
pub struct ProfileValue;

impl ProfileValue {
    /// Expected payoff of each player when both follow `profile`.
    pub fn of<G: ExtensiveGame>(
        game: &G,
        profile: &TabularProfile<G::InfoSet>,
    ) -> Result<[f64; 2], PKError>;

    /// Value of each legal action at `info_set` to the player who acts there,
    /// in `legal_actions` order. Both players follow `profile` afterwards.
    /// `None` when chance and the opponent never lead there.
    pub fn actions<G: ExtensiveGame>(
        game: &G,
        profile: &TabularProfile<G::InfoSet>,
        info_set: &G::InfoSet,
    ) -> Result<Option<Vec<f64>>, PKError>;
}
```

- **Why there:** both functions work for any small game, so `pktoy-leduc` can
  use them too. The rule in this repo is that `pkcore` knows and the page draws.
- **Checked:** `pkcore` 0.26.3 (`592f8503`, 2026-12-26) has no public function
  for either. `BestResponse::value` answers a different question: the best a
  player *could* do. The `expected_value` in `src/analysis/gto/solver.rs:1479`
  is private and belongs to the hold'em solver.
- **The weights** at an info set are chance times the opponent's reach. The
  player's own reach is left out, so a spot they choose to avoid still has a
  value.
- **Additive.** No existing `pkcore` name changes.

### `KuhnMath`

`src/math.rs` (new):

```rust
/// Scores Kuhn poker strategies for the math page.
#[wasm_bindgen]
pub struct KuhnMath;

#[wasm_bindgen]
impl KuhnMath {
    /// Every deal and betting line, with its payoff.
    /// JSON: `{ endings: [{ p0_card, p1_card, history, payoff }], info_sets, decisions }`
    pub fn game() -> String;

    /// The 12 numbers of the equilibrium at `alpha`, in the order `score` reads.
    /// JSON: `{ mix: [f64; 12] }`, or `{ error }` outside [0, 1/3]
    pub fn equilibrium(alpha: f64) -> String;

    /// Scores any strategy. `mix` holds the chance of Bet or Call at each info set.
    /// JSON: `{ value, best_response: [p0, p1], nash_conv, exploitability,
    ///          replies: [mix, mix] }`; the other player's places are null
    pub fn score(mix: &[f64]) -> String;

    /// The value of each action at one info set, against `mix`.
    /// JSON: `{ actions: [{ action, value }], reachable }`; `value` is null if unreachable
    pub fn spot(mix: &[f64], card: &str, history: &str) -> String;
}
```

- **One number per info set.** Every decision has two actions, so the chance of
  the second one (Bet or Call) is enough. The order is the row order of
  `full_strategy_table` (`src/lib.rs:363`): opening, after check, after bet,
  after check-bet; J, Q, K in each.
- **Errors, not clamps.** The current exports clamp alpha (`src/lib.rs:270`).
  A teaching page must not quietly score a different strategy than the one on
  the screen. A wrong length, a NaN, or a value outside [0, 1] returns
  `{ error }`.
- **Unreachable spots say so.** At alpha = 0, P0 never bets, so P1's Queen
  never faces a bet. Then `spot` returns `reachable: false`, and never a 0/0.
- **No math here.** `KuhnMath` builds a `TabularProfile`, calls `pkcore`, and
  writes JSON. It never walks the game tree to work out a value. `game()` does
  walk it, but only to list the endings.

### `KuhnLearner`

`src/math.rs` (new):

```rust
/// CFR for Kuhn poker, one step at a time, with its working shown.
#[wasm_bindgen]
pub struct KuhnLearner { solver: Cfr<KuhnGame> }

#[wasm_bindgen]
impl KuhnLearner {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Result<KuhnLearner, JsError>;

    /// Runs `iterations` more, then reports.
    /// JSON: `{ iteration, nash_conv, current_nash_conv, rows: [{ player, history, card,
    ///          regret: [f64; 2], current: f64, average: f64 }] }`
    pub fn step(&mut self, iterations: u32) -> String;
}
```

It uses `CfrVariant::Vanilla`, not the `CfrConfig` default, which is a
discounted variant. Vanilla is the one the linked papers and tutorials
describe. This type keeps state, unlike the other exports: `run_cfr` retrains
from zero on each call, which a step button cannot afford to do. It is the same
shape as the trainer in `pktoy-leduc`.

No worker is needed. In a native check, 10,000 iterations took under 16 ms, so
the page caps a run at 10,000. Phase 4 must check this in the browser.

### The page

- **A separate file.** `www/math.html`, `www/math.css` and `www/math.js`.
  `index.html` is already 1,580 lines. The deploy job uploads all of `www/`, so
  it needs no change.
- **No new dependencies and no CDN.** Formulas use MathML, which browsers draw
  without a library. Charts are inline SVG.
- **Sliders that can reach the answer.** The trainer's slider stops at 0.333
  and never reaches 1/3. The math page uses 0–60 sixtieths for a chance and
  0–12 thirty-sixths for alpha, so 1/4, 1/3 and 1/2 are exact.
- **Links both ways.** The trainer gets a "Learn the math" link under its
  title. The math page links back. Each lesson has an `id`, so a link can point
  at one lesson.
- **Access.** Each control has a label and works from the keyboard. Results
  sit in an `aria-live="polite"` region. Colour is never the only signal. There
  is no sideways scroll at 360 px.
- **If WASM fails,** the text, derivations and resources stay readable, and
  each toy shows a short error.

### Resources on the page

Grouped by what the reader wants next. All answered HTTP 200 on 2026-12-26 unless
noted.

| Want | Resource |
|---|---|
| The rules and the solution | [Wikipedia: Kuhn poker](https://en.wikipedia.org/wiki/Kuhn_poker) |
| The original paper | [Kuhn, *A Simplified Two-Person Poker*](https://sites.math.rutgers.edu/~zeilberg/akherim/PokerPapers/Kuhn1951.pdf) |
| Basic terms | Wikipedia: [expected value](https://en.wikipedia.org/wiki/Expected_value), [pot odds](https://en.wikipedia.org/wiki/Pot_odds), [Nash equilibrium](https://en.wikipedia.org/wiki/Nash_equilibrium) |
| A free course | [Yale ECON 159, Game Theory](https://oyc.yale.edu/economics/econ-159) |
| The game tree in R | [Kuhn Poker with gtree](https://skranz.github.io/gtree/articles/t03_kuhn_poker.html) |
| CFR, explained | [Neller & Lanctot, *An Introduction to CFR*](http://modelai.gettysburg.edu/2013/cfr/cfr.pdf) |
| CFR, the paper | [Zinkevich et al., 2007](https://proceedings.neurips.cc/paper/2007/hash/08d98638c6fcd194a4b1e6992063e944-Abstract.html) |
| CFR, in Python | [labml.ai: CFR on Kuhn poker](https://nn.labml.ai/cfr/kuhn/index.html) |
| More games | [OpenSpiel](https://openspiel.readthedocs.io/en/latest/), [pktoy-leduc](https://github.com/ImperialBower/pktoy-leduc) |

The README's "Analysis of Kuhn Poker" link is dead (HTTP 404). An
[archived copy](https://web.archive.org/web/20260411014657/http://www.eprisner.de/MAT109/AnalysisKUHNPOKER.html)
works. Three README links (two on Medium, one on plainenglish.io) answered 403
to a script. The project owner opened all three on 2026-12-27, and they work.

---

## Work Items

### Phase 0 — Make the trainer tell the truth

- [x] **0a.** Write failing Playwright tests in `tests/ui.spec.ts`: the hint at
  alpha = 0 must not say "exploit", and must say "Nash equilibrium".
- [x] **0b.** Fix the slider text at `www/index.html:790`, `:795`, `:796`,
  `:924`, `:927` and the doc comment at `src/lib.rs:264`. Alpha is how often
  P0's Jack bluffs, and every setting is an equilibrium. Keep the phrases that
  `tests/ui.spec.ts:247` and the test after it look for.
- [x] **0c.** In `run_cfr` (`src/lib.rs:406`), compare with the equilibrium at
  the *learned* alpha: P0's learned Jack bet, held to [0, 1/3]. Return that
  alpha and show it in the column heading. Update the tests at
  `tests/cfr.spec.ts:177`, which pin alpha = 1/3.
- [x] **0d.** Add `test-rust` to the `Makefile`, make `test` run it, and add
  `cargo test` to `.github/workflows/playwright.yml`. The crate has no Rust
  tests today, but `cargo test` already builds and runs.

### Phase 1 — `ProfileValue`, then `KuhnMath`

Work in `pkcore` (1a, 1b). Phase 0 and the page shell (item 4) do not wait for
it.

- [x] **1a.** Add `ProfileValue` to `pkcore/src/games/extensive.rs`. Tests, on
  Kuhn: `every_kuhn_equilibrium_is_worth_minus_one_eighteenth`,
  `uniform_kuhn_is_worth_one_eighth`, `the_values_add_to_zero`,
  `mixed_actions_are_worth_the_same`, `an_unreached_info_set_has_no_value`,
  `a_missing_row_is_an_error`. Test one Leduc profile too, so the code is not
  Kuhn-only by accident.
- [x] **1b.** Correct the "12 terminal nodes" comments (see Upstream note).
  Release `pkcore`.

Work here, after that release:

- [x] **1c.** Raise the `pkcore` version in `Cargo.toml`. All current tests
  must still pass.
- [x] **1d.** Add `src/math.rs`. Test first: `the_game_has_thirty_endings`.
- [x] **2.** `equilibrium` and `score`. Tests:
  `every_alpha_is_an_equilibrium`, `uniform_play_is_far_from_equilibrium`,
  `each_preset_leak_has_its_known_price`, `a_bad_mix_is_an_error`.
- [x] **3.** `spot`. Tests: `a_mixed_spot_is_indifferent`,
  `an_unreachable_spot_says_so`.

### Phase 2 — The page and lessons 1–3

- [x] **4.** Add `math.html`, `math.css`, `math.js`, the links both ways, and
  the lesson layout. Add `tests/math.spec.ts`: the page loads, both links work,
  and there are no console errors.
- [x] **5.** Lesson 1, the tree, drawn from `KuhnMath::game`.
- [x] **6.** Lesson 2, the value of a spot, from `KuhnMath::spot`.
- [x] **7.** Lesson 3, the price of a bluff, from `KuhnMath::spot`.

### Phase 3 — Lessons 4–6

- [x] **8.** Lesson 4, two sliders and P0's best reply.
- [x] **9.** Lesson 5, the alpha family.
- [x] **10.** Lesson 6, 12 sliders, presets and the best reply in words. Keep
  the strategy in the URL hash, so a reader can share a leak.

### Phase 4 — Lesson 7

- [x] **11.** Turn on `features = ["tabular"]` for `pkcore` in `Cargo.toml`.
  Record the `.wasm` size before and after. Measured with item 12: 182,828 to
  204,439 bytes (79,047 to 85,693 with gzip).
- [x] **12.** `KuhnLearner`. Tests: `split_steps_equal_one_long_run`,
  `the_learner_reaches_an_equilibrium`.
- [x] **13.** The stepper, the regret table and the gap curve. Time a
  10,000-iteration run in the browser. If it takes over 100 ms, split it.
  Measured: the slowest 1,000 steps took about 10 ms in Chromium, charts included.

### Phase 5 — Resources and release

- [x] **14.** Add the resources section and the Read more lines. Open the three
  403 links by hand. Repair the dead README link.
- [x] **15.** Add the page to the README and raise the version in `Cargo.toml`.
- [x] **16.** Flip this Status table and write the corrigendum.

---

## Test Plan

**Rust** (`src/math.rs`). Expected values were measured with `pkcore 0.26.0`
on 2026-12-26; tests allow 1e-9.

| Test | Asserts |
|---|---|
| `the_game_has_thirty_endings` | 30 endings, 24 decision states, 12 info sets |
| `every_alpha_is_an_equilibrium` | alpha 0, 0.1, 0.2, 1/3: value −1/18, `nash_conv` 0 |
| `uniform_play_is_far_from_equilibrium` | value 1/8, best replies 1/2 and 5/12, `nash_conv` 11/12 |
| `each_preset_leak_has_its_known_price` | from alpha = 1/3, see the next table |
| `a_mixed_spot_is_indifferent` | both actions are worth the same at P0 J opening, P1 J after check, P1 Q after bet, P0 Q after check-bet, at alpha = 0.2 |
| `an_unreachable_spot_says_so` | alpha 0, P1 Q after bet: `reachable` is false |
| `a_bad_mix_is_an_error` | 11 numbers, a NaN, −0.1 and 1.1 all return `error` |
| `split_steps_equal_one_long_run` | 10 + 90 steps equal 100 steps |
| `the_learner_reaches_an_equilibrium` | after 10,000 steps `nash_conv` is under 0.01 |

| Preset leak | Best reply earns | `nash_conv` |
|---|---|---|
| P1's Jack never bluffs | P0: 1/18 | 1/9 |
| P1's Queen always calls | P0: 1/18 | 1/9 |
| P1's Queen never calls | P0: 1/9 | 1/6 |
| P0's Jack never bluffs, King always bets | P1: 1/9 | 1/18 |

**Playwright** (`tests/math.spec.ts`):

- One test per lesson: move the control, read the new number.
- Lesson 4: with both sliders at 1/3, P0's best reply reads −0.0556. With the
  bluff at 0, it reads +0.0556.
- Lesson 5: the value reads −0.0556 at both ends of the slider.
- Every external link has `rel="noopener"`. Tests do not call outside sites.
- At 360 px there is no sideways scroll.
- With the `.wasm` request blocked, the lesson text is still visible.

The 135 existing browser tests passed at `4039ac6` on 2026-12-26. Only the
tests named in 0a and 0c may change.

## Key Files

| File | Role |
|---|---|
| `pkcore/src/games/extensive.rs` | In the other repo: `ProfileValue` and its tests |
| `src/math.rs` | New: `KuhnMath`, `KuhnLearner` and their tests |
| `src/lib.rs` | Add `mod math;`; fix `run_cfr` and one doc comment |
| `www/math.html`, `www/math.css`, `www/math.js` | New: the page |
| `www/index.html` | Slider text, CFR column heading, link to the math page |
| `tests/math.spec.ts` | New: one test per lesson, links, small screen |
| `tests/ui.spec.ts`, `tests/cfr.spec.ts` | Updated for the Phase 0 fixes |
| `Cargo.toml` | New `pkcore` version; `tabular` feature; app version |
| `Makefile`, `.github/workflows/playwright.yml` | Run `cargo test` |
| `README.md` | Link to the page; repair the dead link |

## Reuse (do NOT recreate)

- `src/lib.rs:27`, `:46` — `parse_card` and `parse_history`.
- `src/lib.rs:156` — `err`, the `{ error }` shape every export returns.
- `src/lib.rs:363` — the four info-set groups and their order.
- `www/index.html:1120` — the wording for each info-set group.
- `tests/helpers.ts:26` — `mockRandom`, if a lesson ever samples.
- `pkcore::games::extensive` — `BestResponse`, `NashGap`, `TabularProfile`,
  `ExtensiveGame`. Do not write a second best-reply search.
- `pkcore::games::kuhn` — `KuhnGame`, `KuhnStrategy::gto`. Do not write the
  strategy table again; that was the mistake EPIC-WEB-01 fixed.

## Compatibility

- **Preserves** all current export names and arguments, the trainer's URL, and
  its element ids.
- **Adds** `KuhnMath`, `KuhnLearner`, `/math.html`, and an `alpha` field in the
  `run_cfr` JSON.
- **Changes** the `nash` values in `run_cfr`: they follow the learned alpha and
  no longer always use 1/3.

## Dependencies

- **Blocks:** nothing.
- **Blocked by:** nothing. `pkcore` 0.27.0 has `ProfileValue`. `pkcore` work needs its own EPIC number, claimed in
  `pkdocs/reference/epic-numbering.md`, if it gets an EPIC there.
- **Built on:** EPIC-WEB-01 (strategy calls), EPIC-WEB-02 (info-set order),
  EPIC-WEB-03 (CFR panel).
- **Related:** `pktoy-leduc`, whose stepwise trainer has the same shape as
  `KuhnLearner`.

## Verification

```bash
cargo test
cargo clippy --all-targets -- -D warnings
make test
make serve    # then open http://localhost:8080/math.html
```

Exit criteria:

1. Each of the seven lessons has a control that changes a `pkcore` number.
2. The trainer and the math page agree on what alpha is and on which alphas
   are equilibria.
3. The Rust tests pin every number in the Scope section.
4. The trainer still passes its own tests, apart from the named changes.
5. A person who knows only the rules reads lessons 1–4 and can say why P1's
   Jack bluffs 1/3. A test cannot prove this one: ask someone.

---

## Deferred

- **A hand simulator** that shows how many hands it takes for −1/18 to beat
  luck. It is useful, but it teaches variance, not strategy.
- **Quiz scores** or progress kept between visits.
- **CFR+, DCFR and sampling** side by side. `pkcore` has them.

## Upstream note

`pkcore`'s Kuhn docs (`src/games/kuhn.rs:5`, `:807` in 0.26.0) say the tree has
12 terminal nodes. It has 30; 12 is the number of information sets. The page
must say 30. Item 1b fixes the comment in `pkcore`.

## Implementation corrigendum

Added 2026-12-27. Where the built page differs from the design above:

1. **Lesson 4 has two charts,** one for each slider. Each shows P0's best reply
   when only that slider moves.
2. **Lesson 5 draws what P0 earns against the best P1.** Against an equilibrium
   P1, both Queens earn −1/18, so the chart could not tell them apart. A
   checkbox stops the Queen from keeping up, and the line then falls to −1/6.
3. **`KuhnLearner::step` also returns `current_nash_conv`,** the gap of the plan
   the next step will play. Lesson 7 needs both gaps to show that only the
   average settles.
4. **The page address** uses `#mix=` and 12 whole numbers of sixtieths. A bad
   address is ignored.
5. **The reading list has 17 links.** It adds `pkcore`, the archived course page,
   and the three links that a script could not check.

Not done: exit criterion 5. Nobody has yet read lessons 1 to 4 cold and then
explained why P1's Jack bluffs 1/3.

Old debt, not touched: the free functions in `src/lib.rs`, and the trainer's CFR
"Step" button, which is cut off at 360 px.
