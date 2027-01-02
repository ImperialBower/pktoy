# Kuhn with no dealer: Lesson 5 (D-6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Lesson 5 a reader sees a false key open the King alone, turns proofs on, asks a challenge, and sees the false key refused.

**Architecture:** `games/mental/src/prove.rs` asks the kernel for the false key, the masked King and each proof. The shim gets `ProofTable`. The page gets Lesson 5 in the form of Lessons 2 to 4.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `a915bec` (`solutions` on), pkcore 0.31.0, wasm-bindgen, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-31-kuhn-with-no-dealer-lesson-5-design.md`. Read it first. This plan serves **D-6** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. The developer runs each commit.
- `CLAUDE.md` rules apply: no free functions in Rust except `main`, unit tests and no doc tests, no `unwrap()` outside tests, selectors in `tests/mental/parts.ts` only.
- No power, remainder or verdict worked out in JavaScript.
- No change to `pkkuhn-mental`, `www/shared/*`, the Play page, or the pages of other games.
- Do not define a name in `www/mental` that `www/shared/lesson.js` exports.
- Fixed values: secret `7`, chosen number `11`, seed `2026`, first challenge `5`, and the numbers in the spec's tables. Version stays `0.8.1`.
- Fixed texts: title `Prove it`; guesses `No, I don’t know your secret` and `Yes, I go second` (right); the three lines for `page.md`; and:
  - `Seat 1 opens it alone with 11. That gives 64, the K.`
  - `Seat 0 shows 23, then answers 204. Check: 47 and 47 are equal. The key is good.`
  - `Seat 1 shows 402, then answers 207. Check: 206 and 71 are not equal. The key is refused.`
  - `No joint key is made, so no card is dealt.`
  - `Seat 0 passes 232 of 232. Seat 1 passes 0 of 232.`

## Review Focus

1. **Challenge 0 or 233:** the kernel accepts the false key for both, because they ask nothing. Rust refuses them. (Task 1)
2. **Proofs on, off, on:** no joint key and no opened card stay when proofs are on, and no old "Try all" result comes back. (Task 2, test 3)
3. **The slider moves after "Try all":** the checks change, and the count stays. (Task 2, test 2)
4. **An error from Rust for one challenge:** the slider stays, and the next challenge works. (Task 2, test 5)
5. **320 px with proofs on and the count shown:** nothing scrolls sideways. (Task 2, test 7)

## File Structure

| File | Job |
|---|---|
| `games/mental/src/prove.rs` | New. `ProofWalk`, `ForgeView`, `CheckView` |
| `games/mental/src/lib.rs` | Gains `ProofTable` |
| `www/mental/prove.js` | New. The logic of Lesson 5 |
| `www/mental/prove-draw.js` | New. The drawing of Lesson 5 |
| `www/mental/math.js`, `math.html`, `math.css` | One more lesson |
| `docs/mental/page.md` | The words of Lesson 5 |
| `tests/mental/parts.ts`, `prove.spec.ts` | `PROVE` and `PROVE_TEXT`; the browser tests (new file) |

---

### Task 1: The false key and the proofs in Rust

**Files:** Create `games/mental/src/prove.rs`. Modify `games/mental/src/lib.rs`.

**Interfaces:**
- Consumes (kernel): `m5_sigma::{RogueKey::forge_public_key, Schnorr::{commit, respond, verify}}`, `m4_threshold::Threshold::joint_key`, `m3_elgamal::ElGamal::{encode, decode, mask, unmask}`, `m2_dh::DiffieHellman::{public_key, brute_force_log}`, `m1_groups::Group::{g_pow, mul, pow}`, `toy::{Q, ToyRng}`. From this crate: `key::KeyView`.
- Produces, in `pktoy_mental.js`: `ProofTable.forge(): string`, the JSON `{honest: {secret, public}, chosen, false_key, joint, masked: [c1, c2], value, card}`; `ProofTable.ask(challenge: number): string`, the JSON `[{commitment, response, left, right, accepted}, …]` for seat 0 and seat 1; `ProofTable.ask_all(): string`, the JSON `{asked, passed: [n, n]}`. Each throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests** in `prove.rs`, with `pub mod prove;` in `lib.rs`

- `forge_has_the_numbers_of_the_design`: honest `(7, 39)`, chosen `11`, false key `256`, joint `177`, masked `[134, 441]`, value `64`, card `"K"`.
- `ask_each_case_has_the_numbers_of_the_design`, from this table:

```rust
/// Challenge, then for each seat: commitment, response, left, right, accepted.
const CASES: [(u64, [(u64, u64, u64, u64, bool); 2]); 3] = [
    (1, [(23, 176, 430, 430, true), (402, 163, 170, 172, false)]),
    (5, [(23, 204, 47, 47, true), (402, 207, 206, 71, false)]),
    (232, [(23, 162, 276, 276, true), (402, 141, 121, 49, false)]),
];
```

- `ask_each_challenge_accepts_only_the_honest_key`: for 1 to 232, `accepted` is `[true, false]`, and for each seat `accepted == (left == right)`.
- `ask_a_challenge_out_of_range_is_an_error`: `0`, `233` and `u64::MAX` give `Err(Malformed)`.
- `ask_all_counts_each_challenge`: asked `232`, passed `[232, 0]`.
- `the_real_secret_of_the_false_key_would_pass`: `brute_force_log(256)` is `Some(4)`, and a proof with `4` passes all 232. This keeps the last words of the lesson true.
- `views_serialize_each_field`: the keys of the three views.

- [ ] **Step 2: Run** `cargo test -p pktoy-mental prove`. Expected: FAIL to compile, `ProofWalk` not found.

- [ ] **Step 3: Write `prove.rs`**

```rust
pub struct ForgeView { pub honest: KeyView, pub chosen: u64, pub false_key: u64, pub joint: u64,
    pub masked: [u64; 2], pub value: u64, pub card: String }
pub struct CheckView { pub commitment: u64, pub response: u64, pub left: u64, pub right: u64, pub accepted: bool }
pub struct CountView { pub asked: u64, pub passed: [u64; 2] }
pub struct ProofWalk;
impl ProofWalk {
    pub const SECRET: u64 = 7;
    /// The number seat 1 picks: the secret of the joint key, not of its own key.
    pub const CHOSEN: u64 = 11;
    pub const SEED: u64 = 2026;
    pub const LAST_CHALLENGE: u64 = Q - 1;
    pub fn forge() -> Result<ForgeView, MentalError>;
    pub fn ask(challenge: u64) -> Result<[CheckView; 2], MentalError>;
    pub fn ask_all() -> Result<CountView, MentalError>;
}
```

The seed gives three draws in this order: the mask, seat 0's nonce, seat 1's nonce. `left` is `4^response`, `right` is `commitment · key^challenge`, and `accepted` is `Schnorr::verify`, not `left == right`. `ask_all` counts the answers of `ask`. Each public item gets its doc comment, with `# Errors`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 70 tests.

- [ ] **Step 5: Write the failing shim tests** in `lib.rs`: `proof_table_is_debug`; `proof_table_forge_json_opens_the_king` (`joint` `177`, `card` `"K"`); `proof_table_ask_json_refuses_the_false_key` (challenge 5: `accepted` is `true`, then `false`); `proof_table_ask_json_0_is_malformed`; `proof_table_ask_all_json_has_the_counts`. Run them. Expected: FAIL to compile.

- [ ] **Step 6: Add `ProofTable`** with `forge()`, `ask(challenge: u32)` and `ask_all()`, and a private `_json` function for each that returns `Result<String, MentalError>`, in the form of `TokenTable`. Name the module in the `//!` comment.

- [ ] **Step 7: Run** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental`. Expected: 75 tests pass, no warning, and the build ends with no error.

- [ ] **Step 8: Commit** (the developer runs it): `games/mental/src`, "Add the false key and the proofs to the mental shim (D-6)"

---

### Task 2: Lesson 5 on the page

**Files:** Create `www/mental/prove.js`, `www/mental/prove-draw.js`, `tests/mental/prove.spec.ts`. Modify `www/mental/{math.js,math.html,math.css}`, `docs/mental/page.md`, `tests/mental/{parts.ts,math.spec.ts,lock.spec.ts}`, `Makefile`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`.

**Interfaces:**
- Consumes: `ProofTable` from Task 1; `$`, `choices` from `../shared/lesson.js`; `masked` from `words.js`.
- Produces: `setUpProve(ProofTable)` in `prove.js`.

- [ ] **Step 1: Put the words in `docs/mental/page.md`**, under `### Lesson 5: Prove it`: the three lines of the spec. In `math.spec.ts`, 4 lessons become 5 and 14 lines become 17. In `lock.spec.ts`, the lesson list has 5.

- [ ] **Step 2: Name the parts** in `parts.ts`. `PROVE`: `status`, `body`, `reason`, `guess`, `guessReply` (as in `TOKENS`, under `#prove`), `seats` `['#prove-seat-0', '#prove-seat-1']`, `proofs` `#prove-proofs button`, `off` `#prove-off`, `joint` `#prove-joint`, `masked` `#prove .masked`, `opened` `#prove-opened`, `on` `#prove-on`, `challenge` `#prove-challenge`, `message` `#prove-message`, `answers` `#prove-answers`, `checks` `['#prove-check-0', '#prove-check-1']`, `all` `#prove-all`, `count` `#prove-count`.

- [ ] **Step 3: Write the failing tests** in `prove.spec.ts`

1. `D-6: with proofs off seat 1 opens the King alone, and with proofs on its key fails`: on open, `Off` is pressed; the seats' texts have `7` and `39`, `11` and `256`; the joint key is `177`; the masked card is `(134, 441)`; the opened text; the `on` part is hidden. Click `On`: both check texts for challenge 5; the `off` part is hidden; `No joint key is made, so no card is dealt.` shows. Click `all`: the count text. The opened text, seat 1's check and the count have the role `status`.
2. `each challenge asks again, and the count stays`: proofs on, `all`, then the slider at `1` and `232`: both checks have the numbers of the spec's table, and the count does not change. The shown challenge number follows the slider.
3. `proofs off again brings the King back and clears the count`: on, slider `1`, `all`, off: the opened text shows, the `on` part is hidden. On again: the count is empty, and the checks are those of challenge `1`, where the slider still is.
4. `the slider has only the challenges that Rust takes`: `min` is `1`, `max` is `232`, the value is `5`.
5. `an error from Rust stands in place of the checks`: a stub whose `ask` throws `malformed input` for challenge 6: the message has it, `answers` is hidden, the slider shows. Challenge 7 brings the checks back, and the message is empty.
6. `with no WebAssembly, the words of Lesson 5 stay`: status, reason, and both guess answers.
7. `no sideways scroll at 320 px with proofs on and the count shown`.

- [ ] **Step 4: Run** `npx playwright test --project=mental --timeout=4000 prove.spec.ts`. Expected: FAIL, 7 tests.

- [ ] **Step 5: Build the lesson**

`math.html`: a fifth item in the lesson list; `<section class="lesson" id="prove">` in the form of Lesson 4; the slider in the form of Lesson 2's; a read more link to <https://en.wikipedia.org/wiki/Proof_of_knowledge>.

`prove.js` keeps whether proofs are on. It draws `forge()` once. `choices` makes the `Off` and `On` buttons, as in `hide.js`. A move of the slider asks `ProofTable.ask`. The button asks `ask_all`. `prove-draw.js` has the drawing, the texts and the error. The words "equal" and "good" come from `accepted`.

`math.js`: `['prove', setUpProve, 'ProofTable']` in `LESSONS`.

- [ ] **Step 6: Run** `npx playwright test --project=mental`. Expected: PASS, 59 tests. Set `mental:59` in `TEST_COUNTS`.

- [ ] **Step 7: Look at the page** at 900 px and 320 px, with proofs off, and with proofs on and the count shown. Pictures go in the scratch folder.

- [ ] **Step 8: Update the docs.** `docs/mental/README.md`: one sentence on Lesson 5, `prove.rs`, and "One more lesson". `.okf/log.md`: a line on Lesson 5, and that the kernel accepts the false key for challenge 0, so the shim refuses it. `.okf/getting-started.md`: `prove.rs`. `BACKLOG.md`: D-6 is built.

- [ ] **Step 9: Run** `make ayce`, in parts at the same time after `make clean fmt build`. Expected: each part exits 0, with 527 browser tests (520 and 7 new).

- [ ] **Step 10: Do the D-6 Run step in a real browser.** Expected: the See text of D-6.

- [ ] **Step 11: Commit** (the developer runs it): "Add Lesson 5, Prove it (D-6)"
