# Kuhn with no dealer: Lesson 1 (D-2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reader opens the lessons page from the Play page, chooses a cheating dealer in Lesson 1, and sees what a dealer can do that a player cannot.

**Architecture:** `games/mental` gets a second walk, `dealer.rs`. It deals a hand with the kernel's `TrustedDealer` and runs the betting with the kernel's `KuhnBetting`. The shim gets `DealerTable`, in the form of `MentalTable`. A new page, `www/mental/math.html`, draws the view and works out nothing.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `d98f500` (`solutions` on), pkcore 0.27.1, wasm-bindgen, wasm-pack, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-kuhn-with-no-dealer-lesson-1-design.md`. Read it first. This plan serves **D-2** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. At each "Commit" step, stop and give the developer the command. The developer runs it.
- Read `CLAUDE.md` first. Its page rules and Rust rules apply to every task.
- No free functions in Rust except `main`. Tests too: `#[test]` functions in a `mod`, and associated functions or `const` tables for helpers.
- No doc tests in `games/mental`. Unit tests, named `<function>_<scenario>`.
- No `unwrap()`, `expect()` or `panic!()` outside tests. `Debug` on every public type.
- No rule, payoff or deal in the shim or in JavaScript. Each card, legal action and payoff comes from `pkkuhn-mental` or pkcore.
- No change to `pkkuhn-mental`, to `www/shared/*`, to `www/index.html`, or to the cycle, Kuhn and Leduc pages.
- The JS files in `www/mental` must not define a name that `www/shared/lesson.js` exports (`CARDS CARD_CLASS SAME $ read el svg fraction chips count list choices setUpGuesses reveal lineChart placeOnChart`). Import those.
- Selectors live in `tests/mental/parts.ts` only.
- Nothing from another origin is loaded. A plain link to another site is allowed.
- No link to a lesson that is not on the page.
- Fixed values: honest seed `2026`; stack `J, K, Q`; last hand number `9999`; dealer names `honest` and `cheating`; version `0.8.1`.
- Fixed page texts: title `How to deal with no dealer`; lesson title `Why not trust a dealer?`; back link `← Back to the hand`; Play link `Learn the math`; hidden card `?`; after a fold `No card shown`; guess buttons `Nobody`, `The dealer`, `Both players`.
- Definition of done for the whole plan: `make ayce` passes, and the D-2 Run step gives its See result.

## Review Focus

Inputs the spec does not test. Each has a test in the task named.

1. **"Deal again" or a dealer click in the middle of a hand:** a clean new hand, with no old bets or result. (Task 2, test 6)
2. **A click on the dealer that is already chosen:** a new hand, and the button stays pressed. (Task 2, test 4)
3. **WebAssembly does not load:** the toy says so, and the guess and the reason stay. (Task 2, test 8)
4. **A narrow screen (320 px):** the table of cards does not make the page scroll sideways. (Task 2, test 10)
5. **A dealer name with a wrong case or a space, and a hand number past 9999:** an error, not a guess and not a hang. The page shows the error in place of the hand. (Task 1 tests; Task 2, test 9)

---

## File Structure

| File | Job |
|---|---|
| `games/mental/src/hand.rs` | Gains `BettingWalk`: the betting part that both walks use |
| `games/mental/src/dealer.rs` | New. `Dealer`, `DealerWalk`, `DealerView`. No `wasm-bindgen` |
| `games/mental/src/lib.rs` | Gains `DealerTable` |
| `www/mental/math.html` | New. The lessons page |
| `www/mental/math.js` | New. Page logic: load, dealer, hand number, action clicks |
| `www/mental/math-draw.js` | New. Drawing only |
| `www/mental/math.css` | New. Only what differs from `base.css` and `lesson.css` |
| `docs/mental/page.md` | The words of both pages, in two sections |
| `tests/mental/prose.ts` | New. Reads one section of `page.md` |
| `tests/mental/parts.ts` | Gains `MATH` and `MATH_TEXT` |
| `tests/mental/math.spec.ts` | New. The browser tests of the lessons page |
| Modify | `www/mental/index.html`, `www/mental/style.css`, `tests/mental/play.spec.ts`, `tests/site/pages.ts`, `Makefile`, `Cargo.toml`, `Cargo.lock`, `README.md`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md` |

---

### Task 1: The dealer in Rust

**Files:**
- Modify: `games/mental/src/hand.rs`, `games/mental/src/lib.rs`
- Create: `games/mental/src/dealer.rs`

**Interfaces:**
- Consumes (kernel): `pkkuhn_mental::m0_trusted_dealer::TrustedDealer::{shuffled, stacked, deck, undealt, deal, play}`; `m8_kuhn_hand::{KuhnBetting, Event}`; `toy::ToyRng::seeded`; `MentalError::{Malformed, IllegalAction}`.
- Produces: `DealerTable.hand(dealer: string, deal: number, actions: string): string` in `www/mental/pkg/pktoy_mental.js`. It gives the JSON of `DealerView`: `{deck: [3 names], private: [2 names], undealt, betting: {history, lines, seat, legal, over}, result: null | {payoff, shown}}`. It throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests for `BettingWalk`** in the test module of `hand.rs`

```rust
#[test]
fn betting_walk_names_the_seat_of_each_action() {
    let view = BettingWalk::walk(&[Check, Bet, Call]).unwrap().view();
    assert_eq!(view.lines, ["seat 0: Check", "seat 1: Bet", "seat 0: Call"]);
    assert_eq!(view.history, ["Check", "Bet", "Call"]);
    assert!(view.over);
    assert_eq!(view.seat, None);
    assert_eq!(view.legal, Vec::<String>::new());
}

#[test]
fn betting_walk_an_illegal_action_is_an_error() {
    assert_eq!(BettingWalk::walk(&[Call]).map(|walk| walk.view()), Err(MentalError::IllegalAction));
}
```

- [ ] **Step 2: Run** `cargo test -p pktoy-mental betting_walk`. Expected: FAIL to compile, `BettingWalk` not found.

- [ ] **Step 3: Add `BettingWalk` to `hand.rs`, and make `HandWalk::walk` use it**

```rust
/// The betting after some actions: the kernel's state, and one event for each action.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BettingWalk { pub state: KuhnBetting, pub said: Vec<Event> }

impl BettingWalk {
    pub fn walk(actions: &[KuhnAction]) -> Result<Self, MentalError>;
    pub fn view(&self) -> BettingView;   // lines = each event's Display
}
```

Move the action loop of `HandWalk::walk` and the body of `HandWalk::betting` here. `HandWalk::walk` takes its `betting` from `BettingWalk` and adds `said` to its log. Delete `HandWalk::betting`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 21 tests (19 from before, 2 new).

- [ ] **Step 5: Write the failing tests for the dealer** in a test module of the new `dealer.rs`, with `pub mod dealer;` in `lib.rs`

Helpers go in `impl Probe` (a unit struct in the test module): `const ENDS: [&[KuhnAction]; 5]` = Check,Check / Bet,Fold / Bet,Call / Check,Bet,Fold / Check,Bet,Call; `fn names(cards) -> Vec<String>`.

```rust
#[test]
fn walk_cheating_bet_call_is_the_hand_of_d2() {
    let view = DealerWalk::walk(Dealer::Cheating, 0, &[Bet, Call]).unwrap();
    assert_eq!(view.deck, ["J", "K", "Q"]);
    assert_eq!(view.private, ["J", "K"]);
    assert_eq!(view.undealt, "Q");
    assert_eq!(view.betting.lines, ["seat 0: Bet", "seat 1: Call"]);
    let result = view.result.unwrap();
    assert_eq!(result.payoff, [-2, 2]);
    assert_eq!(result.shown, [Some("J".to_string()), Some("K".to_string())]);
}
```

And these, each one test:

- `walk_cheating_deals_the_same_cards_in_each_hand`: hand numbers `0`, `1`, `9_999` each give deck `J, K, Q`.
- `walk_honest_hands_are_the_shuffles_of_one_stream`: one `ToyRng::seeded(2026)`; for hand `0..20`, `TrustedDealer::shuffled(&mut rng).deck()` as names is equal to `walk(Honest, hand, &[]).deck`, and `undealt` is the third. Hands 0 to 3 are `Q K J`, `K J Q`, `J Q K`, `Q K J`.
- `walk_honest_does_not_give_seat_1_the_king_in_each_hand`: in hands `0..20`, some `private[1]` is not `K`.
- `walk_each_end_pays_what_the_kernel_pays`: for both dealers, hands `0..6` and each of `ENDS`: `payoff` is equal to `TrustedDealer::play(&dealer.deal()?, actions)` for the kernel dealer made from `view.deck`; `shown` is `[None, None]` if and only if the last action is `Fold`; if not, `shown` is equal to `private`.
- `walk_no_actions_stops_before_the_result`: `result` is `None`, `betting.seat` is `Some(0)`, `betting.legal` is `["Check", "Bet"]`, `betting.over` is false.
- `walk_an_illegal_action_is_an_error`: `walk(Cheating, 0, &[Call])` is `Err(MentalError::IllegalAction)`.
- `walk_a_hand_number_past_the_last_is_an_error`: `10_000` gives `Err(MentalError::Malformed)` for both dealers; `9_999` gives `Ok` for both.
- `dealer_named_reads_both_names_and_no_other`: `honest` and `cheating` give the two values, and each value's `Display` gives its name back; `Honest`, `cheating ` and the empty text give `Err(MentalError::Malformed)`.
- `dealer_view_serializes_each_field`: the JSON object has exactly the keys `betting`, `deck`, `private`, `result`, `undealt`.

- [ ] **Step 6: Run** `cargo test -p pktoy-mental dealer`. Expected: FAIL to compile, `DealerWalk` not found.

- [ ] **Step 7: Write `dealer.rs`**

```rust
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Dealer { Honest, Cheating }

impl Dealer {
    pub const SEED: u64 = 2026;
    pub const STACK: [KuhnCard; 3] = [KuhnCard::Jack, KuhnCard::King, KuhnCard::Queen];
    pub fn named(name: &str) -> Result<Self, MentalError>;
    fn at(self, deal: u32) -> TrustedDealer;   // Honest: shuffle `deal + 1` times from one ToyRng::seeded(SEED), keep the last
}
impl fmt::Display for Dealer   // "honest" | "cheating"

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct DealerView {
    pub deck: [String; 3], pub private: [String; 2], pub undealt: String,
    pub betting: BettingView, pub result: Option<ResultView>,
}

#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct DealerWalk;
impl DealerWalk {
    pub const LAST_DEAL: u32 = 9_999;
    pub fn walk(dealer: Dealer, deal: u32, actions: &[KuhnAction]) -> Result<DealerView, MentalError>;
}
```

The order in `walk`: refuse `deal > LAST_DEAL`; make the dealer; `dealer.deal()?`; `BettingWalk::walk(actions)?`; if the betting is over, the payoff is `TrustedDealer::play(&hand, actions)?`, and `shown` is `[None, None]` when `state.fold_payoff()` is `Some`, or else both cards of the hand. Write a `//!` module comment and a `///` comment with `# Errors` for each public item.

- [ ] **Step 8: Run** `cargo test -p pktoy-mental`. Expected: PASS, 31 tests.

- [ ] **Step 9: Write the failing tests for the shim** in the test module of `lib.rs`

- `dealer_table_is_debug`: `format!("{DealerTable:?}")` is `"DealerTable"`.
- `dealer_table_json_cheating_bet_call_has_the_cards_and_the_payoff`: parse `DealerTable::json("cheating", 0, "Bet,Call")` as `serde_json::Value`: `undealt` is `"Q"`, `private` is `["J", "K"]`, `result.payoff` is `[-2, 2]`.
- `dealer_table_json_honest_hand_0_is_q_k_j`: `deck` is `["Q", "K", "J"]`, `result` is null.
- `dealer_table_json_a_wrong_dealer_name_is_malformed`: `"Cheating"` gives `Err(MentalError::Malformed)`.
- `dealer_table_json_a_wrong_action_name_is_malformed`: `("honest", 0, "Bet, Call")` gives `Err(MentalError::Malformed)`.

- [ ] **Step 10: Run** `cargo test -p pktoy-mental dealer_table`. Expected: FAIL to compile.

- [ ] **Step 11: Add `DealerTable` to `lib.rs`**

```rust
#[wasm_bindgen]
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub struct DealerTable;

#[wasm_bindgen]
impl DealerTable {
    pub fn hand(dealer: &str, deal: u32, actions: &str) -> Result<String, JsError>;   // json(..).map_err(JsError::from)
}
impl DealerTable {
    fn json(dealer: &str, deal: u32, actions: &str) -> Result<String, MentalError>;
}
```

`json` reads the actions with `MentalTable::actions`. Name the dealer module in the `//!` comment of `lib.rs`.

- [ ] **Step 12: Run the checks**

Run: `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental && grep -c DealerTable www/mental/pkg/pktoy_mental.d.ts`
Expected: 36 tests pass, clippy is clean, the build ends with no error, and the count is 1 or more.

- [ ] **Step 13: Commit** (the developer runs it)

```bash
git add games/mental/src && git commit -m "Add the trusted dealer to the mental shim (D-2)"
```

---

### Task 2: The lessons page

**Files:**
- Create: `www/mental/math.html`, `www/mental/math.js`, `www/mental/math-draw.js`, `www/mental/math.css`, `tests/mental/prose.ts`, `tests/mental/math.spec.ts`
- Modify: `docs/mental/page.md`, `tests/mental/parts.ts`, `tests/mental/play.spec.ts`, `www/mental/index.html`, `www/mental/style.css`

**Interfaces:**
- Consumes: `DealerTable.hand` and `AppInfo.version` from Task 1; `$`, `CARD_CLASS`, `choices`, `el`, `reveal`, `setUpGuesses` from `../shared/lesson.js`.
- Produces: the page at `mental/math.html`; `proseOf(section: string): string[]` in `tests/mental/prose.ts`.

- [ ] **Step 1: Put the words in `docs/mental/page.md`**

Change the file's opening so that it names both pages. Put the seven lines of today under `## The Play page`. Add this section, with these four lines as they are:

```markdown
## The lessons page

> Two players want to play Kuhn poker, and there is no dealer that both can trust. These lessons show how they can deal the cards anyway. Move the controls and see.

### Lesson 1: Why not trust a dealer?

> Take a guess first. Who knows the card that nobody gets?

> One dealer shuffles with care. The other dealer is a friend of seat 1. Choose a dealer, deal some hands, and play them for both seats.

> A dealer sees every card, also the card that nobody gets. A dealer can put the deck in any order, and one hand does not show that: an honest shuffle can give the same cards. So with a dealer, you must trust. The Play page shows a deal with no dealer, where nobody has to trust anybody.
```

- [ ] **Step 2: Write `tests/mental/prose.ts`, and make the Play test use it**

`proseOf(section)` gives the `> ` lines of `page.md` from the heading `## <section>` to the next `## ` heading (a `### ` heading does not end a section). In `play.spec.ts`, the prose test takes `proseOf('The Play page')` and still expects 7 lines.

Run: `npx playwright test --project=mental -g "page.md"`. Expected: PASS, 1 test.

- [ ] **Step 3: Name the parts** in `tests/mental/parts.ts`

Add `MATH` (selectors) and `MATH_TEXT` (words). The ids the page must use:

| Name | Selector | What |
|---|---|---|
| `lesson` | `.lesson` | each lesson |
| `status`, `body` | `#trust .toy-status`, `#trust .toy-body` | as on Play |
| `guess`, `guessReply` | `#trust .guess button`, `#trust .guess-reply` | the guess |
| `question`, `reason` | `#trust .guess-question`, `#trust .reason` | words that stay with no WebAssembly |
| `dealer` | `#trust-dealer button` | two buttons, with `data-value` `honest` and `cheating` |
| `again` | `#trust-again` | "Deal again" |
| `message` | `#trust-message` | an error from Rust |
| `hand` | `#trust-hand` | all of the hand; hidden on an error |
| `sees` | `['#trust-sees-0 td', '#trust-sees-1 td', '#trust-sees-dealer td']` | three cells in each row |
| `undealt` | `#trust-undealt` | the card that nobody gets |
| `bets`, `turn`, `actions`, `result` | `#trust-bets li`, `#trust-turn`, `#trust-actions button`, `#trust-result` | as on Play |
| `version`, `back`, `learn` | `#version`, `header a[href="./"]`, `a[href="math.html"]` | `learn` is on the Play page |

`MATH_TEXT`: `title`, `hidden: '?'`, `noCard: 'No card shown'`, `right: 'Yes. Use the toy to see why.'`, `wrong: 'Not quite. Use the toy to find out.'`, `notLoaded: 'could not load'`.

- [ ] **Step 4: Write the failing browser tests** in `tests/mental/math.spec.ts`

Helpers: `open(page)` goes to `./math.html` and waits for `body[data-ready="true"]`; `choose(page, name)` clicks the dealer button with that `data-value`; `act(page, ...names)` as in `play.spec.ts`; `row(page, n)` gives the three texts of a row of `sees`.

1. `the page loads with no error, shows its version, and asks no other origin`: 1 lesson, the toy body shows, the status is hidden, no console error, title, version from `Cargo.toml`, one origin.
2. `the honest dealer deals the first hand of its stream`: on open the `honest` button is pressed; rows are `Q ? ?`, `? K ?`, `Q K J`; `undealt` is `J`; the result is empty; the buttons are `Check`, `Bet`; the turn says `Seat 0 to act`.
3. `D-2: the cheating dealer, Bet, Call`: choose `cheating`, act Bet, Call. Rows are `J K ?`, `J K ?`, `J K Q`; `undealt` is `Q`; bets are `seat 0: Bet`, `seat 1: Call`; the result is `Everyone sees J against K. Payoff [-2, 2].`; no action button.
4. `"Deal again" changes the honest hand and not the cheating one`: on open, click again: the dealer's row is `K J Q`; again: `J Q K`. Choose `cheating`: `J K Q`. Click again twice: `J K Q` each time. Click `cheating` once more: `J K Q`, and the button is still pressed.
5. `after a fold, no seat sees the other card`: `cheating`, Bet, Fold. Rows are `J ? ?`, `? K ?`, `J K Q`; the result is `No card shown. Payoff [1, -1].`.
6. `a new hand in the middle of a hand is clean`: on open act Check; click again: 0 bets, an empty result, buttons `Check`, `Bet`. Act Bet; choose `cheating`: the same.
7. `the guess buttons answer`: `Nobody` gives `MATH_TEXT.wrong`; `The dealer` gives `MATH_TEXT.right`.
8. `with no WebAssembly, the words of the lesson stay`: abort `**/*.wasm`; the status contains `could not load`; the body is hidden; the question and the reason show.
9. `an error from Rust stands in place of the hand`: a module in place of the real one, as in `play.spec.ts`. Its `DealerTable.hand(dealer, deal)` throws `Error('malformed input')` when `deal === 1`, and gives a fixed view if not. On open the hand shows. Click again: the message contains `malformed input`, and the hand is hidden. Click again: the message is empty, and the hand shows.
10. `the page has no sideways scroll at 320 px`: width 320, `cheating`, Bet, Call, then `scrollWidth - innerWidth <= 0`.
11. `the page says what the lessons section of docs/mental/page.md says`: `proseOf('The lessons page')` has 4 lines, and each is in the body text.
12. `Play and the lessons link to each other`: on `./` click `MATH.learn`; the URL ends in `/math.html`; click `MATH.back`; the Play page is ready.

- [ ] **Step 5: Run** `npx playwright test --project=mental math.spec.ts`. Expected: FAIL, 12 tests (no `math.html`).

- [ ] **Step 6: Write `www/mental/math.html`**

Head and shell as `www/leduc/math.html`: `base.css`, `lesson.css`, `math.css`; header with the back link, `<h1>How to deal with no dealer</h1>` (the `<title>` is the same) and the opening line of `page.md`; the three rules of the Play page; `<nav aria-label="Lessons">` with one item, `<a href="#trust">Why not trust a dealer?</a>`; the lesson; `<section id="resources">`; the footer of the Play page with `<output id="version">`; `<script type="module" src="math.js">`.

The lesson is `<section class="lesson" id="trust">`: the `h2` with `<span class="lesson-number">Lesson 1</span>`; a `.guess` with `data-right="The dealer"`, the question as `.guess-question`, three buttons and a `.guess-reply` with `role="status"`; a `.toy` with `.toy-status` ("Loading the toy…") and a hidden `.toy-body`; a `<p class="reason">`; a `.read-more` line.

In the toy body, in this order: the toy line of `page.md`; a row with the label `Dealer`, the empty box `#trust-dealer` (`role="group"`) and `<button id="trust-again">Deal again</button>`; `#trust-message` (`role="status"`); `#trust-hand`, which holds a table with a head `Slot 0`, `Slot 1`, `Slot 2` and three body rows with a `th scope="row"` each (`Seat 0 sees`, `Seat 1 sees`, `The dealer sees`; row ids as in Step 3), the line `The dealer knows the card that nobody gets:` with `#trust-undealt`, `ol#trust-bets`, `#trust-turn`, `#trust-actions` (`role="group"`, labelled by the turn) and `#trust-result` (`role="status"`).

Read more: two plain links, <https://en.wikipedia.org/wiki/Mental_poker> and <https://github.com/ImperialBower/pkkuhn-mental>, with `target="_blank" rel="noopener"`.

- [ ] **Step 7: Write `math-draw.js`, `math.js` and `math.css`**

`math-draw.js` exports `drawDeal(view, onAction)`, `hideDeal()` and `drawDealMessage(text)`. A cell of a seat's row shows the seat's own card, or a card in `view.result.shown`, or `?`. Slot 2 of a seat's row is always `?`. The dealer's row shows `view.deck`. A card cell gets the class of `CARD_CLASS`. The result line has the words of `draw.js` on the Play page: move `resultText` and `chipsWon` from `draw.js` to a new file `www/mental/words.js`, and import them in both.

`math.js` keeps `dealer` (starts `'honest'`), `deals` (starts `0`) and `names`. `show(nextNames)` asks `DealerTable.hand(dealer, deals, nextNames.join(','))`; on an error it clears `names`, calls `hideDeal()` and shows `Rust refused the hand: <message>.`. A dealer click sets `dealer`, adds 1 to `deals` and shows a hand with no actions. "Deal again" adds 1 to `deals` and does the same. `boot()` loads `./pkg/pktoy_mental.js`, calls `setUpGuesses()` before the load and `reveal('trust', …)` after it, writes the version, and sets `document.body.dataset.ready = 'true'`. If the load fails: version `unavailable`, and the status says `The toy could not load. The words of the lesson still hold.`

`math.css`: the dealer row, the table (cells in the middle, no sideways scroll at 320 px) and the result line. `.card` comes from `lesson.css`.

In `www/mental/index.html`, add `<p class="learn-link"><a href="math.html">Learn the math</a></p>` as the last line of the header, and give `.learn-link` a small font in `style.css`.

- [ ] **Step 8: Run** `npx playwright test --project=mental`. Expected: PASS, 26 tests (14 Play, 12 lessons).

- [ ] **Step 9: Look at the page**

Take one screenshot at 900 px and one at 320 px after `cheating`, Bet, Call (files in the scratch folder, not in the project). Check: the table is easy to read, no text is cut, the pressed dealer shows.

- [ ] **Step 10: Commit** (the developer runs it)

```bash
git add www/mental tests/mental docs/mental/page.md && git commit -m "Add Lesson 1, Why not trust a dealer? (D-2)"
```

---

### Task 3: Join the site

**Files:**
- Modify: `tests/site/pages.ts`, `Makefile`, `Cargo.toml`, `Cargo.lock`, `README.md`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`

**Interfaces:**
- Consumes: the page of Task 2.
- Produces: nothing for a later task.

- [ ] **Step 1: Make the site tests fail first**

Add `'mental/math.html'` to `PAGES` in `tests/site/pages.ts`, after `'mental/'`. In `Makefile`, set `site:37` and `mental:26` in `TEST_COUNTS`.

Run: `make test-count`. Expected: PASS (`OK: site has 37 tests`, `OK: mental has 26 tests`).
Run: `npx playwright test --project=site -g "mental/math.html"`. Expected: PASS, 2 tests. If the dead-link test fails, fix the link, not the test.

- [ ] **Step 2: Set the version**

In the root `Cargo.toml`: `version = "0.8.0"` → `"0.8.1"`. Run `cargo check -p pktoy-mental` so that `Cargo.lock` follows.

- [ ] **Step 3: Update the docs**

- `README.md`: in the fourth row of the games table, replace `to come` with `[lessons](https://imperialbower.github.io/pktoy/mental/math.html)`. Add "why a dealer needs trust" to the row's last cell.
- `docs/mental/README.md`: a **Learn** line with a link to the lessons page, and one sentence on Lesson 1.
- `.okf/getting-started.md`: name `www/mental/math.html` and `games/mental/src/dealer.rs`.
- `.okf/log.md`: one line under today's date: the lessons page, Lesson 1, and that the honest dealer uses one random stream because small seeds give the same first shuffle.

- [ ] **Step 4: Run the full gate**

Run: `make ayce`
Expected: exit 0. Browser tests: 475 + 12 + 2 = 489 pass. `OK: site has 37 tests`, `OK: mental has 26 tests`. No leaks, 0 vulnerabilities.

- [ ] **Step 5: Do the D-2 Run step in a real browser**

Run `make serve`. Open `http://localhost:8080/mental/math.html`. In Lesson 1, choose the cheating dealer. Play Bet, Call.
Expected: seat 0 holds J, seat 1 holds K, payoff `[-2, 2]`, and the dealer names the card not dealt (Q). Stop the server.

- [ ] **Step 6: Commit** (the developer runs it)

```bash
git add -A && git commit -m "Join Lesson 1 to the site, and bump to 0.8.1 (D-2)"
```
