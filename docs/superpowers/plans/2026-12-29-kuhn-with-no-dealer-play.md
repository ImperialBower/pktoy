# Kuhn with no dealer: the Play page (D-1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reader follows "Kuhn with no dealer" from the home page and plays one hand that no dealer deals, with each number shown.

**Architecture:** A new game crate, `games/mental`, has two parts. `hand.rs` (plain Rust) calls the public steps of the study crate `pkkuhn-mental` in the order of its `MentalKuhn::play_hand` and keeps each value in a `HandView`. `lib.rs` (the shim) gives that view to JavaScript as JSON. The page in `www/mental` draws the view and works out nothing.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` (git, `solutions` on), pkcore 0.27.1, wasm-bindgen, wasm-pack, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-kuhn-with-no-dealer-play-design.md`. Read it first. This plan serves **D-1** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. At each "Commit" step, stop and give the developer the command. The developer runs it.
- Read `CLAUDE.md` first. Its page rules and Rust rules apply to every task.
- No free functions in Rust except `main`. Every function is in an `impl` block. Tests too: use `#[test]` functions in a `mod`, and associated functions or `const` tables for helpers.
- No doc tests in `games/mental` (a `cdylib` crate). Unit tests in their place, named `<function>_<scenario>`.
- No `unwrap()`, `expect()` or `panic!()` outside tests (workspace lints deny them).
- No cryptography code in this repo. Each number comes from `pkkuhn-mental` or pkcore.
- No change to `pkkuhn-mental`, to `www/shared/*`, or to the cycle, Kuhn and Leduc pages.
- Dependency pin, exact: `pkkuhn-mental = { git = "https://github.com/ImperialBower/pkkuhn-mental", rev = "d98f50022d5413ae5fc37fe4a2ac3f1f21ab91ce", features = ["solutions"] }`.
- `Cargo.lock` must hold one `pkcore` package only.
- Nothing from another origin. No `rayon`.
- Selectors live in `tests/mental/parts.ts` only.
- The JS files in `www/mental` must not define a name that `www/shared/lesson.js` exports (`CARDS CARD_CLASS SAME $ read el svg fraction chips count list choices setUpGuesses reveal lineChart placeOnChart`). Import those; a site test checks it.
- Fixed page texts: warning `These numbers are a toy. They are not safe. Never use them for real stakes.`; slot 2 `never opened`; after a fold `No card shown`; title and link text `Kuhn with no dealer`.
- Definition of done for the whole plan: `make ayce` passes, and the D-1 Run step gives its See result.

## Review Focus

Inputs the spec does not test. Each has a test in the task named.

1. **A seed that is not a whole number from 0 to 4294967295** (empty, `-1`, `1.5`, too large): the page shows a plain message and keeps the hand it had. (Task 3, test 9)
2. **"Deal" in the middle of a hand:** a clean new hand, with no old bets or result. (Task 3, test 8)
3. **WebAssembly does not load:** the page says it could not load, and the warning and rules stay. (Task 3, test 10)
4. **A narrow screen (320 px):** the rows of masked cards do not make the page scroll sideways. (Task 3, test 11)
5. **Action text with spaces, a last comma, or a wrong case** (`"Check, Bet"`, `"Check,"`, `"check"`): an error, not a guess. Seeds `0` and `4294967295` give a hand. (Task 1 and Task 2 tests)

---

## File Structure

| File | Job |
|---|---|
| `games/mental/Cargo.toml` | New crate `pktoy-mental`, `cdylib`, same shape as `games/kuhn/Cargo.toml`, plus the pin |
| `games/mental/src/hand.rs` | `HandWalk` and `HandView`: the walk. No `wasm-bindgen` |
| `games/mental/src/lib.rs` | The shim: `main`, `AppInfo`, `MentalTable` |
| `www/mental/index.html` | The Play page |
| `www/mental/play.js` | Page logic: load, seed, deal, action clicks |
| `www/mental/draw.js` | Drawing only: `drawHand(view)`, `drawMessage(text)` |
| `www/mental/style.css` | Only what differs from `../shared/base.css` |
| `docs/mental/page.md` | The words of the page. Lines that start with `> ` must be on the page |
| `docs/mental/README.md` | What the game is, the warning, a link to `pkkuhn-mental` |
| `tests/mental/parts.ts` | Each part of the page, by name |
| `tests/mental/play.spec.ts` | The browser tests |
| Modify | `Cargo.toml`, `Cargo.lock`, `deny.toml`, `Makefile`, `playwright.config.ts`, `www/index.html`, `tests/site/pages.ts`, `tests/site/site.spec.ts`, `README.md`, `.okf/log.md`, `.okf/getting-started.md` |

---

### Task 1: The walk

**Files:**
- Create: `games/mental/Cargo.toml`, `games/mental/src/hand.rs`, `games/mental/src/lib.rs` (for now only `//!` docs and `pub mod hand;`)
- Modify: `Cargo.toml` (`members` gets `"games/mental"`), `deny.toml` (`allow-git = ["https://github.com/ImperialBower/pkkuhn-mental"]`), `Cargo.lock` (by cargo)

**Interfaces:**
- Consumes, from `pkkuhn_mental`: `m8_kuhn_hand::{KuhnBetting, KuhnCrypto, MentalKuhn, ToyKuhnCrypto, Event, Seats}`, `toy::{P, Q, G, ToyRng}`, `m3_elgamal::Ciphertext { c1, c2 }`, `MentalError`. From pkcore: `games::kuhn::{KuhnAction, KuhnState}`. `examples/kuhn_hand.rs` in that crate shows each call.
- Produces:

```rust
pub struct HandWalk;
impl HandWalk {
    /// Hand number of every hand: the example's value.
    pub const HAND: u64 = 1;
    pub fn walk(seed: u64, actions: &[KuhnAction]) -> Result<HandView, MentalError>;
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct HandView {
    pub group: GroupView,            // { p, q, g }: u64 each
    pub seats: [SeatView; 2],        // { secret, public }: u64 each
    pub joint: u64,
    pub deck: DeckView,              // { open: Vec<[u64; 2]>, after: [Vec<[u64; 2]>; 2] }, a card is [c1, c2]
    pub private: [String; 2],        // "J", "Q" or "K", from KuhnCard's Display
    pub betting: BettingView,        // { history: Vec<String>, seat: Option<usize>, legal: Vec<String>, over: bool }
    pub result: Option<ResultView>,  // { payoff: [i32; 2], shown: [Option<String>; 2] }
    pub log: Vec<String>,            // Event's Display, in order
}
```

- [ ] **Step 1: Make the crate and check the lock.** Add the crate with the pin and the two config changes. Run `cargo metadata --format-version 1 >/dev/null && grep -c '^name = "pkcore"$' Cargo.lock`. Expected: `1`. If it is `2`, stop and report.

- [ ] **Step 2: Write the failing tests** in a `#[cfg(test)]` module at the end of `hand.rs`:

```rust
const ENDS: [&[KuhnAction]; 5] = [&[Check, Check], &[Check, Bet, Call], &[Check, Bet, Fold], &[Bet, Call], &[Bet, Fold]];

#[test] fn walk_is_equal_to_play_hand_for_each_end() {
    // for seed in 0..20 and each of ENDS:
    //   record = MentalKuhn::play_hand(&ToyKuhnCrypto, &mut ToyRng::seeded(seed), HandWalk::HAND, actions)
    //   view = HandWalk::walk(seed, actions)
    // assert equal: view.log vs record.log (to_string), view.private vs record.private (to_string),
    //   result.shown vs record.public_cards, result.payoff vs record.payoff,
    //   view.deck.after[1] vs record.deck as [c1, c2]
}
#[test] fn walk_seed_2026_check_bet_call_is_the_example_hand() {
    // seats: secret 160 public 134, secret 152 public 402; joint 163
    // deck.open [[1,4],[1,16],[1,64]]
    // deck.after[0] [[149,459],[129,388],[249,264]]; deck.after[1] [[406,91],[286,381],[448,433]]
    // private ["K","Q"]; result payoff [2,-2], shown [Some("K"),Some("Q")]; log has 11 lines
    // group { p: 467, q: 233, g: 4 }
}
#[test] fn walk_seed_2026_bet_fold_shows_no_card() { /* shown [None, None], payoff [1,-1], log has 8 lines */ }
#[test] fn walk_no_actions_stops_before_the_result() {
    /* result None; betting { history: [], seat: Some(0), legal: ["Check","Bet"], over: false }; log has 6 lines */
}
#[test] fn walk_after_a_bet_offers_fold_and_call() { /* [Bet]: seat Some(1), legal ["Fold","Call"] */ }
#[test] fn walk_an_illegal_action_is_an_error() { /* [Call], and [Check, Check, Bet]: Err(MentalError::IllegalAction) */ }
#[test] fn walk_the_first_and_last_seed_give_a_hand() { /* seeds 0 and u64::from(u32::MAX): Ok */ }
#[test] fn hand_view_serializes_each_field() { /* serde_json: keys group, seats, joint, deck, private, betting, result, log */ }
```

- [ ] **Step 3: Run them.** `cargo test -p pktoy-mental`. Expected: does not compile (`HandWalk` not found).

- [ ] **Step 4: Write `HandWalk::walk` and the view types.** Follow the seven steps in the spec ("The walk"). The shuffle context is `MentalKuhn::context(HandWalk::HAND, 2, seat, 0)`; keep the `2` in a named `const` with a comment that it is the kernel's private shuffle step. Build the log from the same `Event` values `play_hand` makes, in the same order. Private helpers are associated functions (`Self::…`).

- [ ] **Step 5: Run them.** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && cargo deny check`. Expected: all pass.

- [ ] **Step 6: Commit.** Give the developer: `git add Cargo.toml Cargo.lock deny.toml games/mental && git commit -m "Walk a hand of Kuhn with no dealer (D-1)"`

---

### Task 2: The shim and the build

**Files:**
- Modify: `games/mental/src/lib.rs`, `Makefile` (`GAMES := cycle kuhn leduc mental`)

**Interfaces:**
- Consumes: `HandWalk::walk`, `HandView` (Task 1).
- Produces, for JavaScript (module `www/mental/pkg/pktoy_mental.js`):
  - `AppInfo.version(): string`
  - `MentalTable.hand(seed: number, actions: string): string`, JSON of `HandView`; throws an `Error` whose message is the `MentalError` text.
- Rust:

```rust
#[wasm_bindgen(start)] pub fn main();              // console_error_panic_hook::set_once(), as games/kuhn
impl AppInfo { pub fn version() -> String; }       // as games/cycle/src/lib.rs
impl MentalTable {
    pub fn hand(seed: u32, actions: &str) -> Result<String, JsError>;   // only maps json()'s error
    fn json(seed: u32, actions: &str) -> Result<String, MentalError>;   // a serde error gives MentalError::Malformed
    fn actions(text: &str) -> Result<Vec<KuhnAction>, MentalError>;
}
```

`actions` rule, exact: an empty text is no actions. Else split on `,`; each part must be exactly `Check`, `Bet`, `Call` or `Fold`. Any other part (spaces, an empty part, another case) gives `MentalError::Malformed`.

- [ ] **Step 1: Write the failing tests** in `lib.rs`:

```rust
#[test] fn app_info_version_is_the_crate_version()
#[test] fn actions_empty_text_is_no_actions()               // "" -> Ok(vec![])
#[test] fn actions_reads_each_name()                        // "Check,Bet,Call,Fold" -> the four, in order
#[test] fn actions_rejects_spaces_a_last_comma_and_case()   // "Check, Bet", "Check,", "check", "Raise" -> Err(Malformed)
#[test] fn json_seed_2026_check_bet_call_has_the_example_numbers()
        // parse with serde_json: joint 163, private ["K","Q"], result.payoff [2,-2]
#[test] fn json_is_the_view_of_walk()                       // json(7, "Bet,Call") == serde_json::to_string(&HandWalk::walk(7, &[Bet, Call])?)
#[test] fn json_an_illegal_action_is_an_error()             // json(1, "Call") -> Err(IllegalAction)
```

Do not call `hand` in a test: `JsError` does not work outside a browser.

- [ ] **Step 2: Run them.** `cargo test -p pktoy-mental`. Expected: does not compile.
- [ ] **Step 3: Write the shim.**
- [ ] **Step 4: Run them, then build.** `cargo test -p pktoy-mental && make build-mental && make lint`. Expected: tests pass; `www/mental/pkg/pktoy_mental_bg.wasm` is there; lint passes (it checks `rayon` for each game in `GAMES`).
- [ ] **Step 5: Commit.** Give the developer: `git add Makefile games/mental && git commit -m "Give the hand to the page as JSON (D-1)"`

---

### Task 3: The Play page

**Files:**
- Create: `www/mental/index.html`, `www/mental/play.js`, `www/mental/draw.js`, `www/mental/style.css`, `docs/mental/page.md`, `tests/mental/parts.ts`, `tests/mental/play.spec.ts`
- Modify: `playwright.config.ts` (project `{ name: 'mental', testDir: './tests/mental', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/mental/` } }`), `Makefile` (`TEST_COUNTS` gets `mental:12`)

**Interfaces:**
- Consumes: `AppInfo.version()`, `MentalTable.hand(seed, actions)` (Task 2), and `$`, `el` from `../shared/lesson.js`.
- Produces: the page parts below. `tests/mental/parts.ts` exports them as `PARTS`, and exports the fixed texts as `TEXT`.

| Part | Id or class | Holds |
|---|---|---|
| status | `.toy-status` | "Loading…", or a text with `could not load` |
| body | `.toy-body` | all below except the warning; hidden until loaded |
| warning | `#warning` | the warning text, always shown, outside `.toy-body` |
| seed | `#seed` | `<input type="number" min="0" max="4294967295" step="1" value="2026">` |
| deal | `#deal` | button "Deal" |
| message | `#message` | the seed message, or an error text from `hand` |
| seat keys | `#keys-0`, `#keys-1` | `secret 160`, `public 134` |
| joint | `#joint` | `163` |
| decks | `#deck-open`, `#deck-after-0`, `#deck-after-1` | cards as `(149, 459)`; the two "after" rows end with `proof ok` |
| cards | `#card-0`, `#card-1` | `K`, `Q` |
| slot 2 | `#slot-2` | `never opened` |
| bets | `#bets` | one item for each action so far: `seat 0: Check` |
| actions | `#actions` | one button for each name in `betting.legal` |
| result | `#result` | `K against Q` and `[2, -2]`, or `No card shown` and `[1, -1]` |
| log | `#log` | one `<li>` for each line of `log` |
| version | `#version` | `AppInfo.version()` |

Page rules:
- Nothing is dealt until "Deal". Then steps 1 to 3 show at once.
- `play.js` keeps only the seed and the list of action names. Each click calls `MentalTable.hand(seed, names.join(','))` again and gives the view to `drawHand`.
- `draw.js` exports `drawHand(view, onAction)` and `drawMessage(text)`. It imports nothing from `pkg`.
- A seed that is not a whole number from 0 to 4294967295: `#message` says `Give a whole number from 0 to 4294967295.` and the hand does not change.
- Header, rules section, footer and the load pattern follow `www/cycle/index.html` and `load()` in `www/cycle/shared.js`. The footer has one link to `https://github.com/ImperialBower/pktoy` (a site test counts it) and one to `https://github.com/ImperialBower/pkkuhn-mental`. No link to `math.html`.
- `docs/mental/page.md`: same form as `docs/cycle/page.md`. Its `> ` lines are the opening sentence, the warning, and one sentence for each of the five steps (Keys, Shuffle, Deal, Bet, Result): 7 lines.

- [ ] **Step 1: Write the failing tests** in `tests/mental/play.spec.ts` (12 tests, these names):

1. `the page shows its crate version, and asks no other origin for anything` (as `tests/cycle/hello.spec.ts`; title `Kuhn with no dealer`)
2. `seed 2026 shows the keys, the two shuffles and each seat's card`: after Deal: `#keys-0` has `160` and `134`; `#keys-1` has `152` and `402`; `#joint` `163`; `#deck-open` `(1, 4) (1, 16) (1, 64)`; `#deck-after-0` has `(149, 459)`, `(129, 388)`, `(249, 264)`, `proof ok`; `#deck-after-1` has `(406, 91)`, `(286, 381)`, `(448, 433)`, `proof ok`; `#card-0` `K`; `#card-1` `Q`; `#slot-2` `never opened`; `#result` empty
3. `Check, Bet, Call ends in a showdown`: `#result` has `K against Q` and `[2, -2]`
4. `Bet, Fold shows no card`: `#result` has `No card shown` and `[1, -1]`, and `not.toContainText('against')`
5. `the buttons are the legal actions, and go away at the end`: `Check`,`Bet` → click Bet → `Fold`,`Call` → click Call → 0 buttons
6. `the warning is on the page before and after a deal`
7. `the log lists what everyone saw`: 6 items after Deal; 11 after Check, Bet, Call; first is `seat 0: key + Schnorr proof`; last is `seat 1: shows own card (token + proof)`
8. `Deal in the middle of a hand starts a new hand`: Deal, Check, then Deal: `#bets` has 0 items, `#result` empty, buttons `Check`,`Bet`
9. `a seed that is not a whole number gives a message and keeps the hand`: Deal with 2026. Then for each of `-1`, `1.5`, `4294967296` and an empty box: `fill` the seed, Deal: `#message` has the text, `#joint` still `163`. (Playwright cannot type letters into a number box, so no `abc`.)
10. `without WebAssembly the page says it could not load`: `.toy-status` has `could not load`, `.toy-body` hidden, `#warning` visible
11. `the page has no sideways scroll at 320 px`: after Deal and Check, Bet, Call: `scrollWidth - innerWidth <= 0`
12. `the page says what docs/mental/page.md says`: 7 `> ` lines, each in the body text after Check, Bet, Call (as `tests/cycle/game.spec.ts:190`)

- [ ] **Step 2: Run them.** `make build && npx playwright test --project=mental`. Expected: 12 fail (no page).
- [ ] **Step 3: Write the page, the prose file and the styles.**
- [ ] **Step 4: Run them.** `npx playwright test --project=mental && make test-count`. Expected: 12 pass; `OK: mental has 12 tests`. If test 2 or 3 shows other numbers than the Rust tests, stop and report. Do not change the numbers.
- [ ] **Step 5: Commit.** Give the developer: `git add Makefile playwright.config.ts www/mental docs/mental tests/mental && git commit -m "Add the Play page of Kuhn with no dealer (D-1)"`

---

### Task 4: The game joins the site

**Files:**
- Modify: `www/index.html`, `tests/site/pages.ts`, `tests/site/site.spec.ts`, `tests/mental/play.spec.ts`, `Makefile`, `README.md`, `Cargo.toml`, `.okf/log.md`, `.okf/getting-started.md`
- Create: `docs/mental/README.md`

**Interfaces:**
- Consumes: the page at `www/mental/` (Task 3).
- Produces: the home page entry `<a href="mental/">Kuhn with no dealer</a>`, the fourth `<li>` in `#games`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/site/pages.ts`: add `'mental/'` to the end of `PAGES`; add `{ name: 'Kuhn with no dealer', href: 'mental/' }` to the end of `GAMES`. Leave `MOVED` as it is.
  - `tests/site/site.spec.ts`: in `no game keeps its own copy of a shared helper`, the list becomes `['cycle', 'kuhn', 'leduc', 'mental']`.
  - `tests/mental/play.spec.ts`, test 13, `the home page leads here, and the hand of D-1 plays`: `goto('../')`, click the link `Kuhn with no dealer`, set seed 2026, Deal, Check, Bet, Call; see `#joint` `163`, `#card-0` `K`, `#card-1` `Q`, `#slot-2` `never opened`, `#result` with `[2, -2]`, `#warning` visible. Then Deal, Bet, Fold: `#result` has `No card shown`.
  - `Makefile` `TEST_COUNTS`: `site:35`, `mental:13`.
- [ ] **Step 2: Run them.** `npx playwright test --project=site --project=mental`. Expected: the front-page test and test 13 fail.
- [ ] **Step 3: Change the home page.** Add the fourth `<li>` with one or two plain sentences (cards dealt with no dealer to trust; each number shown). Give the header sentence and the `<meta name="description">` a few words so they are true for this game too.
- [ ] **Step 4: Write the docs.** `README.md`: a fourth row in the games table (Play link `https://imperialbower.github.io/pktoy/mental/`; the Learn cell says the lessons are to come). `docs/mental/README.md` in the form of `docs/kuhn/README.md`, with the warning and a link to `pkkuhn-mental`. `.okf/getting-started.md`: name the fourth game. `.okf/log.md`: under `## 2026-12-29`, one **Update** line: the fourth game, where its parts are, that it takes `pkkuhn-mental` from git at a fixed commit with `solutions` on, and that the shim writes the kernel's shuffle step number `2` by hand.
- [ ] **Step 5: Raise the version.** Root `Cargo.toml`: `version = "0.8.0"`. Run `cargo metadata --format-version 1 >/dev/null` so `Cargo.lock` follows.
- [ ] **Step 6: Run all checks.** `make ayce`. Expected: passes, with `OK: site has 35 tests` and `OK: mental has 13 tests`.
- [ ] **Step 7: Show D-1.** `make serve`, open `http://localhost:8080/`, and do the Run step of D-1 in `docs/GOALS.md` by hand or with `/showme D-1`. Expected: its See result. Stop the server. Do not edit the Status column: tell the developer the result.
- [ ] **Step 8: Commit.** Give the developer: `git add -A && git commit -m "Put Kuhn with no dealer on the home page (D-1)"` (check `git status` first; `www/*/pkg` is not tracked).
