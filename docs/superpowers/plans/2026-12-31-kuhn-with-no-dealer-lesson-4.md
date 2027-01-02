# Kuhn with no dealer: Lesson 4 (D-5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Lesson 4 a reader turns the tokens of two seats on and off, and sees that a card opens only with both.

**Architecture:** `games/mental/src/tokens.rs` asks the kernel for the joint key, the masked cards, the tokens and the unmask. The shim gets `TokenTable`. The page gets Lesson 4 in the form of Lesson 3.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `d98f500` (`solutions` on), wasm-bindgen, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-31-kuhn-with-no-dealer-lesson-4-design.md`. Read it first. This plan serves **D-5** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. The developer runs each commit.
- `CLAUDE.md` rules apply: no free functions in Rust except `main`, unit tests and no doc tests, no `unwrap()` outside tests, selectors in `tests/mental/parts.ts` only.
- No token, division or card name worked out in JavaScript. Rust never sends the card of slot 2.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.
- Do not define a name in `www/mental` that `www/shared/lesson.js` exports.
- Fixed values: secrets `7` and `11`, cards K, J, Q in slots 0, 1, 2, seed `2026`, the numbers in the spec's table. Version stays `0.8.1`.
- Fixed texts: title `Two keys, one lock`; guesses `Yes, one is enough` and `No, I need you` (right); `No token yet. The card is shut.`; `One token gives 441. That is no card.`; `Two tokens give 64. That is the K.`; `No seat gives a token. The card stays shut.`; and the three lines for `page.md`.

## Review Focus

1. **A token turned off again:** the card shuts. (Task 2, test 4)
2. **Tokens for one slot:** the other slot stays shut. (Task 2, test 3)
3. **Seat 1's token alone:** no card, the same as seat 0's alone. (Task 1; Task 2, test 3)
4. **An error from Rust:** the buttons stay, and the next click can still work. (Task 2, test 6)
5. **320 px with each token on:** the buttons are at their widest, and nothing scrolls sideways. (Task 2, test 8)

## File Structure

| File | Job |
|---|---|
| `games/mental/src/tokens.rs` | New. `TokenWalk`, `TokenDeal`, `SlotView` |
| `games/mental/src/lib.rs` | Gains `TokenTable` |
| `www/mental/tokens.js` | New. The logic of Lesson 4 |
| `www/mental/tokens-draw.js` | New. The drawing of Lesson 4 |
| `www/mental/math.js`, `math.html`, `math.css` | One more lesson |
| `docs/mental/page.md` | The words of Lesson 4 |
| `tests/mental/parts.ts`, `tokens.spec.ts` | `TOKENS` and `TOKENS_TEXT`; the browser tests (new file) |

---

### Task 1: The joint key and the tokens in Rust

**Files:** Create `games/mental/src/tokens.rs`. Modify `games/mental/src/lib.rs`.

**Interfaces:**
- Consumes (kernel): `m4_threshold::Threshold::{joint_key, reveal_token, unmask_with}`, `m3_elgamal::{Ciphertext, ElGamal::{encode, decode, mask}}`, `m2_dh::DiffieHellman::public_key`, `toy::ToyRng`. From this crate: `key::KeyView`, which is already `{secret, public}`.
- Produces, in `pktoy_mental.js`: `TokenTable.deal(): string`, the JSON `{seats: [{secret, public}, …], joint, slots: [[c1, c2], …]}`; `TokenTable.open(slot: number, seat_0: boolean, seat_1: boolean): string`, the JSON `{tokens: [n | null, n | null], value: n | null, card: string | null}`. `open` throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests** in `tokens.rs`, with `pub mod tokens;` in `lib.rs`

- `deal_has_the_numbers_of_the_design`: seats `(7, 39)` and `(11, 177)`, joint `365`, slots `[[134, 210], [23, 120], [402, 341]]`.
- `deal_json_names_no_card`: the JSON text has no `K`, `J` or `Q`.
- `open_each_case_has_the_numbers_of_the_design`, from this table:

```rust
/// Slot, tokens given, tokens, value, card.
const CASES: [(usize, [bool; 2], [Option<u64>; 2], Option<u64>, Option<&str>); 8] = [
    (0, [false, false], [None, None], None, None),
    (0, [true, false], [Some(423), None], Some(441), None),
    (0, [false, true], [None, Some(452)], Some(453), None),
    (0, [true, true], [Some(423), Some(452)], Some(64), Some("K")),
    (1, [false, false], [None, None], None, None),
    (1, [true, false], [Some(365), None], Some(301), None),
    (1, [false, true], [None, Some(192)], Some(59), None),
    (1, [true, true], [Some(365), Some(192)], Some(4), Some("J")),
];
```

- `open_slot_2_or_more_is_an_error`: slots `2`, `3` and `usize::MAX`, with both tokens and with none, give `Err(Malformed)`.
- `views_serialize_each_field`: the keys are `joint, seats, slots` and `card, tokens, value`.

- [ ] **Step 2: Run** `cargo test -p pktoy-mental tokens`. Expected: FAIL to compile, `TokenWalk` not found.

- [ ] **Step 3: Write `tokens.rs`**

```rust
pub struct TokenDeal { pub seats: [KeyView; 2], pub joint: u64, pub slots: [[u64; 2]; 3] }
pub struct SlotView { pub tokens: [Option<u64>; 2], pub value: Option<u64>, pub card: Option<String> }
pub struct TokenWalk;
impl TokenWalk {
    pub const SECRETS: [u64; 2] = [7, 11];
    pub const SEED: u64 = 2026;
    /// The slots that a seat may get. Slot 2 is not one.
    pub const DEALT: usize = 2;
    pub fn deal() -> TokenDeal;
    pub fn open(slot: usize, given: [bool; 2]) -> Result<SlotView, MentalError>;
}
```

Both functions take the masked deck from one private function. `value` is `None` with no token. Each public item gets its doc comment, with `# Errors`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 59 tests. If the numbers differ from the table, the kernel is right: find out why before you change the spec.

- [ ] **Step 5: Write the failing shim tests** in `lib.rs`: `token_table_is_debug`; `token_table_deal_json_has_the_joint_key` (`365`); `token_table_open_json_needs_both_tokens` (slot 0: `card` is `null` with one, `"K"` with two); `token_table_open_json_slot_2_is_malformed`. Run them. Expected: FAIL to compile.

- [ ] **Step 6: Add `TokenTable`** with `deal()` and `open(slot: u32, seat_0: bool, seat_1: bool)`, and `deal_json` and `open_json` that return `Result<String, MentalError>`, in the form of `KeyTable`. Name the module in the `//!` comment.

- [ ] **Step 7: Run** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental`. Expected: 63 tests pass, no warning, and the build ends with no error.

- [ ] **Step 8: Commit** (the developer runs it): `games/mental/src`, "Add the joint key and the tokens to the mental shim (D-5)"

---

### Task 2: Lesson 4 on the page

**Files:** Create `www/mental/tokens.js`, `www/mental/tokens-draw.js`, `tests/mental/tokens.spec.ts`. Modify `www/mental/{math.js,math.html,math.css}`, `docs/mental/page.md`, `tests/mental/{parts.ts,math.spec.ts,lock.spec.ts}`, `Makefile`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`.

**Interfaces:**
- Consumes: `TokenTable` from Task 1; `$` from `../shared/lesson.js`; `masked` from `words.js`.
- Produces: `setUpTokens(TokenTable)` in `tokens.js`.

- [ ] **Step 1: Put the words in `docs/mental/page.md`**, under `### Lesson 4: Two keys, one lock`: the three lines of the spec. In `math.spec.ts`, 3 lessons become 4 and 11 lines become 14. In `lock.spec.ts`, the lesson list has 4.

- [ ] **Step 2: Name the parts** in `parts.ts`. `TOKENS`: `status`, `body`, `reason`, `guess`, `guessReply` (as in `HIDE`, under `#tokens`), `seats` `['#tokens-seat-0', '#tokens-seat-1']`, `joint` `#tokens-joint`, `masked` `#tokens .masked`, `give` `['#tokens-slot-0 button', '#tokens-slot-1 button']`, `answer` `['#tokens-answer-0', '#tokens-answer-1', '#tokens-answer-2']`, `slot2Buttons` `#tokens-slot-2 button`.

- [ ] **Step 3: Write the failing tests** in `tokens.spec.ts`

1. `D-5: one token gives no card, and two give the card`: slot 0; seat 0's button, then `One token gives 441. That is no card.`; its button is pressed and has `423`; seat 1's button, then `Two tokens give 64. That is the K.`; slot 2 says `No seat gives a token. The card stays shut.` The answer lines of slots 0 and 1 have the role `status`.
2. `on open, each card is shut`: the seats' texts have `7` and `39`, `11` and `177`; the joint key is `365`; the three masked cards of the table; no button is pressed; slots 0 and 1 say `No token yet. The card is shut.`
3. `seat 1's token alone opens nothing, and one slot leaves the other shut`: slot 1, seat 1's button: `One token gives 59. That is no card.`; slot 0 still says `No token yet. The card is shut.`
4. `a token that is taken back shuts the card`: both tokens for slot 1 give `Two tokens give 4. That is the J.`; a second click on seat 0's button gives the answer for `59`, and that button has no number.
5. `slot 2 has no token to give`: no button, and its answer line.
6. `an error from Rust stands in place of the answer`: a stub whose `open` throws `malformed input` for slot 0 with both tokens; the answer has the message; the buttons still show; a click on seat 1's button brings a good answer back.
7. `with no WebAssembly, the words of Lesson 4 stay`: status, reason, and both guess answers.
8. `no sideways scroll at 320 px with each token on`.

- [ ] **Step 4: Run** `npx playwright test --project=mental --timeout=4000 tokens.spec.ts`. Expected: FAIL, 8 tests.

- [ ] **Step 5: Build the lesson**

`math.html`: a fourth item in the lesson list; `<section class="lesson" id="tokens">` in the form of Lesson 3; a read more link to <https://en.wikipedia.org/wiki/Threshold_cryptosystem>. Each slot is a group with its name. The buttons are in the HTML, with `aria-pressed="false"`.

`tokens.js` keeps which tokens are given for slots 0 and 1. It draws the deal once. A click turns one token over, asks `TokenTable.open` for that slot, and draws that slot only. `tokens-draw.js` has the drawing, the texts, and the error.

`math.js`: `['tokens', setUpTokens, 'TokenTable']` in `LESSONS`.

- [ ] **Step 6: Run** `npx playwright test --project=mental`. Expected: PASS, 52 tests. Set `mental:52` in `TEST_COUNTS`.

- [ ] **Step 7: Look at the page** at 900 px and 320 px, with one token and with each token on. Pictures go in the scratch folder.

- [ ] **Step 8: Update the docs.** `docs/mental/README.md`: one sentence on Lesson 4, `tokens.rs`, and "Two more lessons". `.okf/log.md`: a line on Lesson 4, and that Rust gives no card name for slot 2. `.okf/getting-started.md`: `tokens.rs`. `BACKLOG.md`: D-4 is done, D-5 is built.

- [ ] **Step 9: Run** `make ayce`, in parts at the same time after `make clean fmt build`. Expected: each part exits 0, with 520 browser tests (512 and 8 new).

- [ ] **Step 10: Do the D-5 Run step in a real browser.** Expected: the See text of D-5.

- [ ] **Step 11: Commit** (the developer runs it): "Add Lesson 4, Two keys, one lock (D-5)"
