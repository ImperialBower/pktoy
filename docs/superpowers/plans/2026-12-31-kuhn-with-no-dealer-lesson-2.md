# Kuhn with no dealer: Lesson 2 (D-3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Lesson 2 a reader makes a public key from a secret, and sees a search get the secret back.

**Architecture:** `games/mental/src/key.rs` asks the kernel for a key and for the search, and keeps each step. The shim gets `KeyTable`, in the form of `DealerTable`. The lessons page gets a second lesson; each lesson's logic goes in a file of its own.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `d98f500` (`solutions` on), wasm-bindgen, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-kuhn-with-no-dealer-lesson-2-design.md`. Read it first. This plan serves **D-3** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. The developer runs each commit.
- `CLAUDE.md` rules apply: no free functions in Rust except `main`, unit tests and no doc tests, no `unwrap()` outside tests, selectors in `tests/mental/parts.ts` only.
- No power and no search in the shim or in JavaScript. The search gets the public key only.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.
- Do not define a name in `www/mental` that `www/shared/lesson.js` exports.
- Fixed values: secrets `1` to `232`, slider opens at `11`, 12 steps show in full, then the first 6 and the last 6. Version stays `0.8.1`.
- Fixed texts: title `A lock made of numbers`; guesses `No, never` and `Yes, with a search` (right); button `Search for the secret`; result `The search found the secret: 7. It took 7 steps.`; gap line `… 220 more steps …`; the last step ends with `found`; the warning is `TEXT.warning` of the Play page.

## Review Focus

1. **The slider moves after a search:** the old steps and the old answer go away. (Task 2, test 4)
2. **Secret 1:** the text says `1 step` and `1 four`, not `1 steps`. (Task 2, test 5)
3. **13 steps, one more than fits:** the gap line says `… 1 more step …`. (Task 2, test 5)
4. **One toy fails and the other does not:** the other still works. (Task 2, test 8)
5. **A public key that no secret makes** (`0`, `1`, `2`, `467`): an error, not a wrong answer. (Task 1)

## File Structure

| File | Job |
|---|---|
| `games/mental/src/key.rs` | New. `KeyWalk`, `KeyView`, `SearchView` |
| `games/mental/src/lib.rs` | Gains `KeyTable` |
| `www/mental/math.js` | Keeps only the load and the start of each lesson |
| `www/mental/trust.js` | New. The logic of Lesson 1, moved from `math.js` with no change of behaviour |
| `www/mental/lock.js` | New. The logic and the drawing of Lesson 2 |
| `www/mental/math.html`, `math.css` | Lesson 2, the warning, the list of lessons |
| `docs/mental/page.md` | The words of Lesson 2 |
| `tests/mental/parts.ts` | Gains `LOCK` and `LOCK_TEXT`; `MATH` gains `warning` and `lessonLinks` |
| `tests/mental/lock.spec.ts` | New. The browser tests of Lesson 2 |

---

### Task 1: The key and the search in Rust

**Files:** Create `games/mental/src/key.rs`. Modify `games/mental/src/lib.rs`.

**Interfaces:**
- Consumes (kernel): `m2_dh::DiffieHellman::{public_key(u64) -> u64, brute_force_log(u64) -> Option<u64>}`, `m1_groups::Group::g_pow(u64) -> u64`, `toy::Q`, `MentalError::Malformed`.
- Produces, in `pktoy_mental.js`: `KeyTable.key(secret: number): string`, the JSON `{secret, public}`; `KeyTable.search(public: number): string`, the JSON `{public, found, steps: [[n, 4^n], …]}`. Each throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests** in the test module of `key.rs`, with `pub mod key;` in `lib.rs`

```rust
#[test]
fn search_39_walks_seven_steps_to_the_secret_7() {
    assert_eq!(KeyWalk::key(7).unwrap(), KeyView { secret: 7, public: 39 });
    let view = KeyWalk::search(39).unwrap();
    assert_eq!(view.found, 7);
    assert_eq!(view.steps, [[1, 4], [2, 16], [3, 64], [4, 256], [5, 90], [6, 360], [7, 39]]);
}
```

And:

- `search_finds_each_secret_from_its_public_key`: for `1..=232`, `found` is the secret, `steps` has that many items, and the last is `[secret, public]`.
- `key_a_number_that_is_no_secret_is_an_error`: `0`, `233` and `u64::MAX` give `Err(Malformed)`; `1` and `232` give `Ok`.
- `search_a_number_that_is_no_public_key_is_an_error`: `0`, `1`, `2` and `467` give `Err(Malformed)`.
- `views_serialize_each_field`: the JSON keys are `public, secret` and `found, public, steps`.

- [ ] **Step 2: Run** `cargo test -p pktoy-mental key`. Expected: FAIL to compile, `KeyWalk` not found.

- [ ] **Step 3: Write `key.rs`**

```rust
pub struct KeyView { pub secret: u64, pub public: u64 }
pub struct SearchView { pub public: u64, pub found: u64, pub steps: Vec<[u64; 2]> }
pub struct KeyWalk;
impl KeyWalk {
    pub const LAST_SECRET: u64 = Q - 1;
    pub fn key(secret: u64) -> Result<KeyView, MentalError>;
    pub fn search(public: u64) -> Result<SearchView, MentalError>;
}
```

`search` refuses a `found` of 0: the public key `1` is the power 0, and 0 is no secret. The derives are those of `DealerView` and `DealerWalk`. Each public item gets its doc comment, with `# Errors`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 41 tests.

- [ ] **Step 5: Write the failing shim tests** in `lib.rs`: `key_table_is_debug`; `key_table_key_json_of_7_has_39`; `key_table_search_json_of_39_finds_7`; `key_table_json_bad_numbers_are_malformed` (key `0`, search `2`). Run them. Expected: FAIL to compile.

- [ ] **Step 6: Add `KeyTable`** with `key(secret: u32)` and `search(public: u32)` for JavaScript, and `key_json` and `search_json` that return `Result<String, MentalError>`. Name the module in the `//!` comment.

- [ ] **Step 7: Run** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental`. Expected: 45 tests pass, no warning, and the build ends with no error.

- [ ] **Step 8: Commit** (the developer runs it): `games/mental/src`, "Add the key search to the mental shim (D-3)"

---

### Task 2: Lesson 2 on the page

**Files:** Create `www/mental/trust.js`, `www/mental/lock.js`, `tests/mental/lock.spec.ts`. Modify `www/mental/math.js`, `math.html`, `math.css`, `docs/mental/page.md`, `tests/mental/parts.ts`, `tests/mental/math.spec.ts`, `Makefile`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`.

**Interfaces:**
- Consumes: `KeyTable` from Task 1; `$`, `el`, `count`, `reveal`, `setUpGuesses` from `../shared/lesson.js`.
- Produces: `setUpTrust(DealerTable)` in `trust.js` and `setUpLock(KeyTable)` in `lock.js`. Later lessons follow this form.

- [ ] **Step 1: Move Lesson 1's logic to `trust.js`.** Run `npx playwright test --project=mental`. Expected: PASS, 26 tests. Nothing else has changed.

- [ ] **Step 2: Put the words in `docs/mental/page.md`**, in `## The lessons page`: the warning after the opening line, and `### Lesson 2: A lock made of numbers` with the three lines of the spec. In `math.spec.ts`, 1 lesson becomes 2 and 4 lines become 8. `MATH.body` and `MATH.status` stay on Lesson 1.

- [ ] **Step 3: Name the parts** in `parts.ts`. `LOCK`: `status`, `body`, `guess`, `guessReply`, `reason` (as in `MATH`, under `#lock`), `secret` `#lock-secret` (the range input), `secretValue` `#lock-secret-value`, `public` `#lock-public`, `how` `#lock-how`, `search` `#lock-search`, `message` `#lock-message`, `key` `#lock-key` (all that an error hides), `steps` `#lock-steps li`, `result` `#lock-result`. `MATH`: `warning` `#warning`, `lessonLinks` `nav a[href^="#"]`.

- [ ] **Step 4: Write the failing tests** in `lock.spec.ts`

1. `D-3: secret 7 gives public key 39, and the search gives 7 back`: on open the secret is `11`; `fill('7')`; the public key is `39`; no steps yet; click search; 7 steps, `4^1 = 4` to `4^7 = 39 found`; the result is the fixed text.
2. `the arrow keys move the secret by 1`: from 11, ArrowLeft gives 10 and its public key changes.
3. `a long search shows its two ends`: secret 232; 13 items; item 7 is `… 220 more steps …`; the last starts with `4^232 = 117`.
4. `a new secret clears the search`: search for 7, `fill('8')`; no steps, an empty result, public key `156`.
5. `one step, and one step too many`: secret 1 gives `It took 1 step.` and a `how` line with `1 four`; secret 12 gives 12 items and no gap line; secret 13 gives 13 items with `… 1 more step …`.
6. `the search gets only the public key`: a module in place of the real one, whose `KeyTable.search` records its arguments on `window`; after secret 7, they are `[39]`.
7. `an error from Rust stands in place of the key`: the same kind of module, whose `search` throws `malformed input`; the message shows it, the key part is hidden, and a move of the slider brings it back.
8. `one toy that fails does not stop the other`: a module with no `KeyTable`; Lesson 1 shows its hand, and Lesson 2's status contains `could not load`.
9. `with no WebAssembly, the words stay`: status, reason, and the guess answers `Yes, with a search` with `MATH_TEXT.right`.
10. `the warning shows, and each lesson link leads to a lesson`: two links to lessons; each `href` is the id of a `.lesson`.
11. `no sideways scroll at 320 px after a search for 232`.

- [ ] **Step 5: Run** `npx playwright test --project=mental lock.spec.ts`. Expected: FAIL, 11 tests.

- [ ] **Step 6: Build the lesson**

`math.html`: the warning in the header; the lesson list between the rules and Lesson 1, with two lessons and "Read more"; `<section class="lesson" id="lock">` in the form of Lesson 1; read more links to <https://en.wikipedia.org/wiki/Diffie%E2%80%93Hellman_key_exchange> and <https://en.wikipedia.org/wiki/Discrete_logarithm>. The slider is a labelled `<input type="range" min="1" max="232" step="1" value="11">` in the `.slider` form of the Kuhn lessons. The result is `role="status"`.

`lock.js`: the `input` event asks `KeyTable.key`, shows the key and clears the search. The button asks `KeyTable.search` with the public key of the last `KeyView`. The `how` line is `Multiply 7 fours together, divide by 467, and keep the remainder.`

`math.js`: `boot` starts each lesson in a `try` of its own. A lesson that throws says that its toy could not load, and the next lesson still starts. `data-ready` is set when the module loaded and each lesson had its turn. The version shows if the module loaded.

- [ ] **Step 7: Run** `npx playwright test --project=mental`. Expected: PASS, 37 tests. Set `mental:37` in `TEST_COUNTS`.

- [ ] **Step 8: Look at the page** at 900 px and 320 px after a search for 7 and for 232. Pictures go in the scratch folder.

- [ ] **Step 9: Update the docs.** `docs/mental/README.md`: one sentence on Lesson 2, and "Four more lessons". `.okf/log.md`: a line under today's date, with the form `setUp<Lesson>(<Table>)`. `.okf/getting-started.md`: `key.rs`. `BACKLOG.md`: D-3 is built.

- [ ] **Step 10: Run** `make ayce`. Expected: exit 0, 504 browser tests (493 and 11 new).

- [ ] **Step 11: Do the D-3 Run step in a real browser**, with the site from `make serve`. Expected: public key `39`, and the search gives `7`.

- [ ] **Step 12: Commit** (the developer runs it): "Add Lesson 2, A lock made of numbers (D-3)"
