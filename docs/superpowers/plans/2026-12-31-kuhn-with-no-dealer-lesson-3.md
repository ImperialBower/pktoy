# Kuhn with no dealer: Lesson 3 (D-4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Lesson 3 a reader moves three masked cards, and sees a watcher follow them until each card is masked again.

**Architecture:** `games/mental/src/mask.rs` asks the kernel for each mask, new mask and unmask, and has the watcher, which only compares public numbers. The shim gets `MaskTable`. The page gets Lesson 3 in the form of Lesson 2.

**Tech Stack:** Rust 1.100.1, `pkkuhn-mental` at `d98f500` (`solutions` on), wasm-bindgen, plain HTML/CSS/JS modules, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-31-kuhn-with-no-dealer-lesson-3-design.md`. Read it first. This plan serves **D-4** of `docs/GOALS.md`.

## Global Constraints

- **Git:** run no git command that changes state. The developer runs each commit.
- `CLAUDE.md` rules apply: no free functions in Rust except `main`, unit tests and no doc tests, no `unwrap()` outside tests, selectors in `tests/mental/parts.ts` only.
- The watcher gets `before` and `after` only. No mask and no comparison in JavaScript.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.
- Do not define a name in `www/mental` that `www/shared/lesson.js` exports.
- Fixed values: secret `7`, public key `39`, seed `2026`, the numbers in the spec's table. Version stays `0.8.1`.
- Fixed texts: title `Hide a card`; guesses `No, they are hidden` and `Yes, each one` (right); button `Unmask with the secret key`; `The new order is 3, 1, 2.`; `No old card is here. I cannot tell the order.`; `The cards are K, J, Q.`; and the three lines for `page.md`.

## Review Focus

1. **A new choice after an unmask:** the opened cards go away, or they would belong to another order. (Task 2, test 3)
2. **The order that moves nothing (`1 2 3`):** the watcher still names it. (Task 1; Task 2, test 2)
3. **"Mask again" turned on:** the order that the reader chose stays. (Task 2, test 1)
4. **An error from Rust, then a good choice:** the cards come back. (Task 2, test 5)
5. **320 px:** a masked card does not break in the middle. (Task 2, test 7)

## File Structure

| File | Job |
|---|---|
| `games/mental/src/mask.rs` | New. `Order`, `Watcher`, `MaskWalk`, `MaskView` |
| `games/mental/src/lib.rs` | Gains `MaskTable` |
| `www/mental/hide.js` | New. The logic of Lesson 3 |
| `www/mental/hide-draw.js` | New. The drawing of Lesson 3 |
| `www/mental/words.js`, `draw.js` | `masked`, the text of one masked card, moves from `draw.js` to `words.js`, for both pages |
| `www/mental/math.js`, `math.html`, `math.css` | One more lesson |
| `docs/mental/page.md` | The words of Lesson 3 |
| `tests/mental/parts.ts`, `hide.spec.ts` | `HIDE` and `HIDE_TEXT`; the browser tests (new file) |

---

### Task 1: The masks and the watcher in Rust

**Files:** Create `games/mental/src/mask.rs`. Modify `games/mental/src/lib.rs`.

**Interfaces:**
- Consumes (kernel): `m3_elgamal::{Ciphertext, ElGamal::{encode, decode, mask, remask, unmask}}`, `m2_dh::DiffieHellman::public_key`, `m0_trusted_dealer::KUHN_DECK`, `toy::ToyRng`.
- Produces, in `pktoy_mental.js`: `MaskTable.shuffle(order: string, again: boolean): string`, the JSON `{public, cards, before, after, named, opened}`. It throws an `Error` with the kernel's message.

- [ ] **Step 1: Write the failing tests** in `mask.rs`, with `pub mod mask;` in `lib.rs`

```rust
#[test]
fn walk_312_has_the_numbers_of_the_design() {
    let order = Order::named("312").unwrap();
    let off = MaskWalk::walk(order, false).unwrap();
    assert_eq!(off.public, 39);
    assert_eq!(off.cards, ["J", "Q", "K"]);
    assert_eq!(off.before, [[134, 291], [23, 236], [402, 204]]);
    assert_eq!(off.after, [[402, 204], [134, 291], [23, 236]]);
    assert_eq!(off.named, Some([3, 1, 2]));
    assert_eq!(off.opened, ["K", "J", "Q"]);
    let on = MaskWalk::walk(order, true).unwrap();
    assert_eq!(on.before, off.before);
    assert_eq!(on.after, [[365, 452], [331, 230], [283, 129]]);
    assert_eq!(on.named, None);
    assert_eq!(on.opened, ["K", "J", "Q"]);
}
```

And:

- `walk_with_no_new_mask_the_watcher_names_each_order`: for the six orders, `named` is the order, and `opened` is the cards in that order.
- `walk_with_a_new_mask_no_card_is_an_old_one`: for the six orders, no item of `after` is in `before`, `named` is `None`, and `opened` is as above.
- `watcher_name_one_changed_card_is_none`: the three old cards, with one number changed in one of them.
- `order_named_reads_the_six_orders_and_no_other`: each of the six comes back through `Display`; the empty text, `123 `, `112`, `012`, `1234` give `Err(Malformed)`.
- `mask_view_serializes_each_field`: the keys are `after, before, cards, named, opened, public`.

- [ ] **Step 2: Run** `cargo test -p pktoy-mental mask`. Expected: FAIL to compile, `MaskWalk` not found.

- [ ] **Step 3: Write `mask.rs`**

```rust
pub struct Order([usize; 3]);            // places from 1, as on the page
impl Order { pub fn named(text: &str) -> Result<Self, MentalError>; }
pub struct Watcher;
impl Watcher { pub fn name(before: &[[u64; 2]; 3], after: &[[u64; 2]; 3]) -> Option<[usize; 3]>; }
pub struct MaskView { pub public: u64, pub cards: [String; 3], pub before: [[u64; 2]; 3],
    pub after: [[u64; 2]; 3], pub named: Option<[usize; 3]>, pub opened: [String; 3] }
pub struct MaskWalk;
impl MaskWalk {
    pub const SECRET: u64 = 7;
    pub const SEED: u64 = 2026;
    pub fn walk(order: Order, again: bool) -> Result<MaskView, MentalError>;
}
```

`Order` finds its text in a `const` list of the six, as `Dealer::named` does. Draw all six random numbers in each walk: the masks in card order, then the new masks in the order of `after`. Each public item gets its doc comment, with `# Errors`.

- [ ] **Step 4: Run** `cargo test -p pktoy-mental`. Expected: PASS, 51 tests. If the numbers differ from the table, the kernel is right: find out why before you change the spec.

- [ ] **Step 5: Write the failing shim tests** in `lib.rs`: `mask_table_is_debug`; `mask_table_json_of_312_has_the_named_order` (`named` is `[3, 1, 2]` off, `null` on); `mask_table_json_a_wrong_order_is_malformed` (`"321 "`). Run them. Expected: FAIL to compile.

- [ ] **Step 6: Add `MaskTable`** with `shuffle(order: &str, again: bool)`, and `json` that returns `Result<String, MentalError>`, in the form of `DealerTable`. Name the module in the `//!` comment.

- [ ] **Step 7: Run** `cargo test -p pktoy-mental && cargo clippy -p pktoy-mental --all-targets -- -D warnings && make build-mental`. Expected: 54 tests pass, no warning, and the build ends with no error.

- [ ] **Step 8: Commit** (the developer runs it): `games/mental/src`, "Add the masks and the watcher to the mental shim (D-4)"

---

### Task 2: Lesson 3 on the page

**Files:** Create `www/mental/hide.js`, `www/mental/hide-draw.js`, `tests/mental/hide.spec.ts`. Modify `www/mental/{words.js,draw.js,math.js,math.html,math.css}`, `docs/mental/page.md`, `tests/mental/{parts.ts,math.spec.ts,lock.spec.ts}`, `Makefile`, `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`.

**Interfaces:**
- Consumes: `MaskTable` from Task 1; `$`, `choices`, `el` from `../shared/lesson.js`.
- Produces: `setUpHide(MaskTable)` in `hide.js`; `masked([c1, c2])`, a `span.masked`, in `words.js`.

- [ ] **Step 1: Move `masked` to `words.js`.** Run `npx playwright test --project=mental`. Expected: PASS, 37 tests.

- [ ] **Step 2: Put the words in `docs/mental/page.md`**, under `### Lesson 3: Hide a card`: the three lines of the spec. In `math.spec.ts`, 2 lessons become 3 and 8 lines become 11. In `lock.spec.ts`, the lesson list has 3.

- [ ] **Step 3: Name the parts** in `parts.ts`. `HIDE`: `status`, `body`, `reason`, `guess`, `guessReply` (as in `LOCK`, under `#hide`), `order` `#hide-order button`, `again` `#hide-again button`, `message` `#hide-message`, `cards` `#hide-cards` (all that an error hides), `before` `#hide-before .masked`, `after` `#hide-after .masked`, `watcher` `#hide-watcher`, `unmask` `#hide-unmask`, `opened` `#hide-opened`.

- [ ] **Step 4: Write the failing tests** in `hide.spec.ts`

1. `D-4: the watcher follows the cards, until each is masked again`: choose `3 1 2`; `before` and `after` are the numbers of the table; the watcher says `The new order is 3, 1, 2.`; turn "Mask again" on; `3 1 2` is still pressed; `after` is the last row of the table; the watcher says `No old card is here. I cannot tell the order.`; unmask gives `The cards are K, J, Q.`
2. `on open, no card has moved`: `1 2 3` and `Off` are pressed; `after` is `before`; the watcher names `1, 2, 3`; no opened cards.
3. `a new choice hides the opened cards`: unmask, change the order: empty; unmask, change "Mask again": empty.
4. `the watcher names each of the six orders`: six buttons; for each, its answer.
5. `an error from Rust stands in place of the cards`: a stub whose `shuffle` throws `malformed input` for `132` only; the message shows and the cards are hidden; the next order brings them back with no message.
6. `with no WebAssembly, the words of Lesson 3 stay`: status, reason, and both guess answers.
7. `no sideways scroll at 320 px, and no masked card breaks`: `3 1 2`, on, unmasked; each `.masked` has one client rect.

- [ ] **Step 5: Run** `npx playwright test --project=mental --timeout=4000 hide.spec.ts`. Expected: FAIL, 7 tests.

- [ ] **Step 6: Build the lesson**

`math.html`: a third item in the lesson list; `<section class="lesson" id="hide">` in the form of Lesson 2; read more links to <https://en.wikipedia.org/wiki/ElGamal_encryption>. "New order" and "Mask again" are two groups of buttons made with `choices`, each with a name. `#hide-watcher` and `#hide-opened` are `role="status"`.

`hide.js` keeps the order, the "Mask again" choice and the last view. Each choice asks Rust, draws, and clears the opened cards. The unmask button draws `opened` of the last view. `hide-draw.js` has the drawing, the texts, and the error.

`math.js`: `['hide', setUpHide, 'MaskTable']` in `LESSONS`. `math.css`: `.masked` as in `style.css`.

- [ ] **Step 7: Run** `npx playwright test --project=mental`. Expected: PASS, 44 tests. Set `mental:44` in `TEST_COUNTS`.

- [ ] **Step 8: Look at the page** at 900 px and 320 px, with "Mask again" off and on. Pictures go in the scratch folder.

- [ ] **Step 9: Update the docs.** `docs/mental/README.md`: one sentence on Lesson 3, `mask.rs`, and "Three more lessons". `.okf/log.md`: a line on the watcher, which is ours because the kernel has it only in a test. `.okf/getting-started.md`: `mask.rs`. `BACKLOG.md`: D-3 is done, D-4 is built.

- [ ] **Step 10: Run** `make ayce`, in parts at the same time after `make clean fmt build`. Expected: each part exits 0, with 511 browser tests (504 and 7 new).

- [ ] **Step 11: Do the D-4 Run step in a real browser.** Expected: the See text of D-4.

- [ ] **Step 12: Commit** (the developer runs it): "Add Lesson 3, Hide a card (D-4)"
