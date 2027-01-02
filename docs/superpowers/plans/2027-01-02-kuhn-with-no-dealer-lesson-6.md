# Kuhn with no dealer: Lesson 6 (D-7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Lesson 6 a reader lets a cheater turn the J into a K, sees one try round by round, and sees that 40 rounds stop the cheater.

**Architecture:** `games/mental/src/fair.rs` asks the kernel for the decks, the questions and the verdicts. The shim gets `FairTable`. The page gets Lesson 6 in the form of Lessons 2 to 5.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `a915bec` (`solutions` on), pkcore 0.31.0, wasm-bindgen, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2027-01-01-kuhn-with-no-dealer-lesson-6-design.md`. Read it first. This plan serves **D-7** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. The developer runs each commit.
- `CLAUDE.md` rules apply: no free functions in Rust except `main`, unit tests and no doc tests, no `unwrap()` outside tests, selectors in `tests/mental/parts.ts` only.
- No question, verdict or count worked out in JavaScript.
- No change to `pkkuhn-mental`, `www/shared/*`, the Play page, or the pages of other games.
- Do not define a name in `www/mental` that `www/shared/lesson.js` exports.
- Fixed values: secrets `7` and `11`, joint key `365`, seed `2026`, rounds 1 to 40, tries 0 to 399, and the numbers in the spec's tables. Version stays `0.8.1`.
- Fixed texts: title `Was the shuffle fair?`; guesses `Yes, the masks hide it` and `Yes, but a proof can catch me` (right); the three lines for `page.md`; and:
  - `This page shows you the cards inside. In a game, the other seat sees only the numbers.`
  - `Round 1. Old to extra: pass` and `Round 1. Extra to new: fail`
  - `Try 1: the shuffle is accepted.` and `Try 2: the shuffle is refused.`
  - `With 1 round, the seat passes 210 of 400 times.` and `With 40 rounds, the seat passes 0 of 400 times.`

## Review Focus

1. **More than 400 presses of "Try once":** Rust refuses try 400, so the page must go back to the first. (Task 2, test 5)
2. **A change of seat or rounds with results shown:** an old verdict beside new settings is a lie. Both results go, and the next try is the first. (Task 2, test 4)
3. **Two tries with the same verdict:** a screen reader must still say the second one, so the text has the number of the try. (Task 2, test 2)
4. **An error from Rust:** the controls stay, and the next good try works. (Task 2, test 7)
5. **40 rounds at 320 px:** nothing scrolls sideways. (Task 2, test 9)

## File Structure

| File | Job |
|---|---|
| `games/mental/src/fair.rs` | New. `Seat`, `FairWalk`, `DeckView`, `RoundView`, `TryView`, `TallyView` |
| `games/mental/src/lib.rs` | Gains `FairTable` |
| `www/mental/fair.js` | New. The logic of Lesson 6 |
| `www/mental/fair-draw.js` | New. The drawing of Lesson 6 |
| `www/mental/math.js`, `math.html`, `math.css` | One more lesson |
| `docs/mental/page.md` | The words of Lesson 6 |
| `tests/mental/parts.ts`, `fair.spec.ts` | `FAIR` and `FAIR_TEXT`; the browser tests (new file) |

---

### Task 1: The fair check in Rust

**Files:** Create `games/mental/src/fair.rs`. Modify `games/mental/src/lib.rs`.

**Interfaces:**
- Consumes (kernel): `m7_shuffle::{Shuffle::{apply, prove, verify, challenge_bits, check_round, ROUNDS}, ShuffleCheater::attempt, ShuffleWitness::random, ShuffleProof}`, `m3_elgamal::{Ciphertext, ElGamal::{encode, decode, mask}}`, `m4_threshold::Threshold::{joint_key, reveal_token, unmask_with}`, `m2_dh::DiffieHellman::public_key`, `toy::ToyRng`. From this crate: `tokens::TokenWalk::SECRETS`.
- Produces, in `pktoy_mental.js`: `FairTable.decks(seat: string): string`, the JSON `{before: [[c1, c2]; 3], after, inside_before: ["J", "Q", "K"], inside_after}`; `FairTable.attempt(seat: string, rounds: number, number: number): string`, the JSON `{rounds: [{question: "old" | "new", passed}], accepted}`; `FairTable.count(seat: string, rounds: number): string`, the JSON `{tries, passed}`. `seat` is `honest` or `cheating`. Each throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests** in `fair.rs`, with `pub mod fair;` in `lib.rs`

- `decks_have_the_numbers_of_the_design`: for each seat, the masked cards and the cards inside from the spec's first table.
- `attempt_each_case_has_the_answers_of_the_design`, from this table, with the cheating seat:

```rust
/// Rounds, try, then for each round: the question and whether it passed.
const CASES: [(usize, u64, &[(Question, bool)]); 3] = [
    (1, 0, &[(Question::Old, true)]),
    (1, 1, &[(Question::New, false)]),
    (5, 0, &[(New, false), (New, false), (Old, true), (New, false), (Old, true)]),
];
```

- `attempt_is_accepted_only_if_each_round_passes`: each seat, 1, 5 and 40 rounds, tries 0 to 49. The honest seat passes each round.
- `count_has_the_numbers_of_the_design`: 1, 2, 5, 10 and 40 rounds give `[210, 90, 11, 0, 0]` for the cheater, and 400 each time for the honest seat.
- `count_agrees_with_attempt`: for 2 rounds and each seat, `count().passed` is the number of accepted tries from 0 to 399.
- `numbers_out_of_range_are_an_error`: 0 and 41 rounds in `attempt` and in `count`, and try 400, give `Err(Malformed)`.
- `seat_named_reads_each_name`: `honest` and `cheating`; `Honest`, an empty text and `cheating ` give `Err(Malformed)`.
- `views_serialize_each_field`: the keys of the four views, and `old` and `new` as the questions.

- [ ] **Step 2: Run** `cargo test -p pktoy-mental fair`. Expected: FAIL to compile, `FairWalk` not found.

- [ ] **Step 3: Write `fair.rs`**

```rust
pub enum Seat { Honest, Cheating }
impl Seat { pub fn named(name: &str) -> Result<Self, MentalError>; }
/// Serialized as `old` and `new`.
pub enum Question { Old, New }
pub struct DeckView { pub before: [[u64; 2]; 3], pub after: [[u64; 2]; 3],
    pub inside_before: [String; 3], pub inside_after: [String; 3] }
pub struct RoundView { pub question: Question, pub passed: bool }
pub struct TryView { pub rounds: Vec<RoundView>, pub accepted: bool }
pub struct TallyView { pub tries: u64, pub passed: u64 }
pub struct FairWalk;
impl FairWalk {
    pub const SEED: u64 = 2026;
    pub const LAST_ROUNDS: usize = Shuffle::ROUNDS;
    pub const TRIES: u64 = 400;
    pub fn decks(seat: Seat) -> Result<DeckView, MentalError>;
    pub fn attempt(seat: Seat, rounds: usize, number: u64) -> Result<TryView, MentalError>;
    pub fn count(seat: Seat, rounds: usize) -> Result<TallyView, MentalError>;
}
```

`seeded(2026)` draws in this order: the masks of `J Q K`; the witness of the honest shuffle; the masks of `K Q K`. The cheater's deck is `ElGamal::mask` of `K`, `Q`, `K` under the joint key. Try `n` uses `seeded(2027 + n)` and context `n`. `passed` is `Shuffle::check_round`, and `accepted` is `Shuffle::verify(…).is_ok()`, not the `all` of `passed`. `count` runs only `verify`. Each public item gets its doc comment, with `# Errors`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 83 tests.

- [ ] **Step 5: Write the failing shim tests** in `lib.rs`: `fair_table_is_debug`; `fair_table_decks_json_shows_two_kings` (`inside_after` is `["K", "Q", "K"]` for `cheating`); `fair_table_attempt_json_names_the_question` (cheating, 1, 1: `new`, `false`, and `accepted` is `false`); `fair_table_count_json_drops_to_0` (cheating: `210` with 1 round, `0` with 40); `fair_table_json_bad_input_is_malformed` (seat `Cheating`, 41 rounds, try 400). Run them. Expected: FAIL to compile.

- [ ] **Step 6: Add `FairTable`** with `decks(seat: &str)`, `attempt(seat: &str, rounds: u32, number: u32)` and `count(seat: &str, rounds: u32)`, and a private `_json` function for each that returns `Result<String, MentalError>`, in the form of `ProofTable`. Name the module in the `//!` comment.

- [ ] **Step 7: Run** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental`. Expected: 88 tests pass, no warning, and the build ends with no error.

- [ ] **Step 8: Commit** (the developer runs it): `games/mental/src`, "Add the shuffle check to the mental shim (D-7)"

---

### Task 2: Lesson 6 on the page

**Files:** Create `www/mental/fair.js`, `www/mental/fair-draw.js`, `tests/mental/fair.spec.ts`. Modify `www/mental/{math.js,math.html,math.css}`, `docs/mental/page.md`, `tests/mental/{parts.ts,math.spec.ts,lock.spec.ts}`, `Makefile`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`.

**Interfaces:**
- Consumes: `FairTable` from Task 1; `$`, `el`, `count`, `choices` from `../shared/lesson.js`; `masked` from `words.js`.
- Produces: `setUpFair(FairTable)` in `fair.js`.

- [ ] **Step 1: Put the words in `docs/mental/page.md`**, under `### Lesson 6: Was the shuffle fair?`: the three lines of the spec. In `math.spec.ts`, 5 lessons become 6 and 17 lines become 20. In `lock.spec.ts`, the lesson list has 6.

- [ ] **Step 2: Name the parts** in `parts.ts`. `FAIR`: `status`, `body`, `reason`, `guess`, `guessReply` (as in `PROVE`, under `#fair`), `seat` `#fair-seat button`, `before` `#fair-before .masked`, `after` `#fair-after .masked`, `insideBefore` `#fair-inside-before`, `insideAfter` `#fair-inside-after`, `rounds` `#fair-rounds`, `roundsValue` `#fair-rounds-value`, `once` `#fair-once`, `all` `#fair-all`, `message` `#fair-message`, `results` `#fair-results`, `list` `#fair-list li`, `verdict` `#fair-verdict`, `count` `#fair-count`.

- [ ] **Step 3: Write the failing tests** in `fair.spec.ts`

1. `D-7: with 1 round the cheater passes about half of the time, and with 40 never`: on open, `Cheating` is pressed, the slider is at `1`, the decks and the cards inside are those of the spec, and there is no list, verdict or count. `all`: the text with `210`. Slider to `40`, `all`: the text with `0`. The verdict and the count have the role `status`.
2. `with 1 round the cheater passes the first try and fails the second`: one list item each time, and both verdicts with their try numbers.
3. `the honest seat passes each round`: `Honest`, 5 rounds, `once`: the cards inside are `K Q J`, 5 items that each end in `pass`, accepted. `all`: `400 of 400`.
4. `a new seat or a new number of rounds clears the results`: after `once` and `all`, each change leaves the list, the verdict and the count empty, and the next `once` says `Try 1`. `once` leaves the count, and `all` leaves the verdict.
5. `after the last of the 400 tries comes the first again`: 400 clicks on `once` in one `evaluate`, then the verdict says `Try 400`. One more says `Try 1`. No error shows.
6. `the slider has only the rounds that Rust takes`: `min` `1`, `max` `40`, value `1`.
7. `an error from Rust stands in place of the results`: a stub whose `attempt` throws `malformed input` for 2 rounds: the message has it, `results` is hidden, the controls show. With 3 rounds the results come back, and the message is empty.
8. `with no WebAssembly, the words of Lesson 6 stay`: status, reason, and both guess answers.
9. `no sideways scroll at 320 px with 40 rounds shown`: 40 items.

- [ ] **Step 4: Run** `npx playwright test --project=mental --timeout=4000 fair.spec.ts`. Expected: FAIL, 9 tests.

- [ ] **Step 5: Build the lesson**

`math.html`: a sixth item in the lesson list; `<section class="lesson" id="fair">` in the form of Lesson 5; the decks in `.masked-row` lines; a read more link to <https://en.wikipedia.org/wiki/Zero-knowledge_proof>.

`fair.js` keeps the seat and the number of the next try. `choices` makes the `Honest` and `Cheating` buttons. A new seat asks `decks`. A new seat or new rounds clear the results and set the next try to 0. `once` asks `attempt`, and goes back to 0 after 399. `all` asks `count`. Each call to Rust from a control goes through one function that shows the error.

`fair-draw.js` has the drawing and the texts. The verdict and the count stay in the page while they are empty, so that a screen reader says them.

`math.css`: the list stands in columns of at least 13rem.

`math.js`: `['fair', setUpFair, 'FairTable']` in `LESSONS`.

- [ ] **Step 6: Run** `npx playwright test --project=mental`. Expected: PASS, 70 tests. Set `mental:70` in `TEST_COUNTS`.

- [ ] **Step 7: Look at the page** at 900 px and 320 px, with 1 round and with 40 rounds, after both buttons. Pictures go in the scratch folder.

- [ ] **Step 8: Update the docs.** `docs/mental/README.md`: one sentence on Lesson 6, `fair.rs`, and no "one more lesson". `.okf/log.md`: a line on Lesson 6. `.okf/getting-started.md`: `fair.rs`. `BACKLOG.md`: D-6 is done on 2027-01-01, and D-7 is built.

- [ ] **Step 9: Run** `make ayce`, in parts at the same time after `make clean fmt build`. Expected: each part exits 0, with 538 browser tests (529 and 9 new).

- [ ] **Step 10: Do the D-7 Run step in a real browser.** Expected: the See text of D-7.

- [ ] **Step 11: Commit** (the developer runs it): "Add Lesson 6, Was the shuffle fair? (D-7)"
