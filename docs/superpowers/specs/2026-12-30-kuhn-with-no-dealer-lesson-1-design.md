# Kuhn with no dealer: Lesson 1, "Why not trust a dealer?" (D-2)

Serves **D-2** of `docs/GOALS.md`. Lessons 2 to 6 (D-3 to D-7) get their own
designs. The Play page is D-1
(`docs/superpowers/specs/2026-12-29-kuhn-with-no-dealer-play-design.md`).

## Intent

A reader opens a new page of lessons from the Play page. Lesson 1 shows the
problem that the other five lessons solve. A dealer sees every card, also the
card that nobody gets. A dealer can put the deck in any order. One hand does
not show that.

Why: the Play page shows a deal with no dealer, but not why a reader would
want one. `pkkuhn-mental` has this lesson as module 0
(`src/m0_trusted_dealer.rs`), for people who write Rust.

## Goals

- D-2's Run step gives its See result (below, "Done").
- `www/mental/math.html` exists, with Lesson 1 and room for five more.
- The lesson has the shape of a Kuhn or Leduc lesson: a guess, a toy, a
  reason, and links to read more.
- `make ayce` passes.

## Not goals

- No Lesson 2 to 6. The list of lessons names only Lesson 1.
- No cryptography in this lesson, and none in this repo.
- No change to `pkkuhn-mental`.
- No change to the cycle, Kuhn or Leduc pages, to the home page, or to
  `www/shared/*`.
- No count of hands ("seat 1 held the King in 5 of 5"). The reader sees the
  same cards come again, and the words say the rest.

## Anti-goals

- A rule, a payoff or a deal that JavaScript or the shim worked out.
- An honest dealer that looks unfair. (Seeds 1 to 4 each give J, Q, K as the
  first shuffle. So the page must not use one small seed for each hand. See
  "The dealers".)

## Constraints

- `CLAUDE.md` page rules: the kernel knows, the shim passes, the page draws;
  no free functions in Rust except `main`; unit tests, not doc tests;
  selectors in one file; prose in `docs/mental/page.md`; shared helpers are
  imported, not copied; nothing from another origin.
- A site test fails on a dead local link. So nothing links to a lesson that
  is not there yet.
- The developer runs all git commands that change state.

## Approaches

1. **The shim asks the kernel (picked).** A new module calls
   `TrustedDealer` from `pkkuhn-mental` and `KuhnBetting`, as the Play page's
   walk does. Every card, legal action and payoff comes from the kernel.
2. **A dealer in JavaScript.** Rejected: the page would hold the rules of
   Kuhn and the payoffs. That breaks "the kernel knows".
3. **Use the Play page's hand.** Rejected: that hand has no dealer, so it
   cannot show what a dealer can do.

## Design

### The dealers

Both are `pkkuhn_mental::m0_trusted_dealer::TrustedDealer`.

- **Honest:** one dealer with one random stream, `ToyRng::seeded(2026)`.
  Hand number `n` (from 0) is shuffle number `n + 1` of that stream
  (`TrustedDealer::shuffled`). Measured at `d98f500`: Q K J, then K J Q, then
  J Q K, then Q K J. In 3000 hands seat 1 holds the King 1016 times.
- **Cheating:** `TrustedDealer::stacked([Jack, King, Queen])` for every hand.
  This is the stack in the kernel's own test
  `a_dishonest_dealer_never_loses_a_showdown`. The hand number does not
  change it.

The honest dealer's first hand also gives seat 1 the King. That is part of
the lesson: one hand does not tell the two dealers apart.

### The walk: `games/mental/src/dealer.rs`

Plain Rust: `pkkuhn-mental`, pkcore and serde only. No `wasm-bindgen`.

```rust
pub enum Dealer { Honest, Cheating }

DealerWalk::walk(dealer: Dealer, deal: u32, actions: &[KuhnAction])
    -> Result<DealerView, MentalError>
```

1. Make the dealer (above). `deal` above `DealerWalk::LAST_DEAL` (`9_999`)
   gives `MentalError::Malformed`: the walk shuffles `deal + 1` times, and a
   very large number must not make the page hang.
2. `dealer.deal()` gives the hand (a pkcore `KuhnState`).
3. `KuhnBetting::default()`, `apply` each action, with one line for each
   from `Event::Action`'s `Display` (`seat 0: Bet`). This is the same code as
   in `hand.rs`. Share it: do not write it twice.
4. If the betting is over: the payoff is `TrustedDealer::play(&hand,
   actions)`. `shown` is two `null` after a fold
   (`KuhnBetting::fold_payoff()` is `Some`), or else both dealt cards.

A list of actions that does not finish the hand is not an error: no result.

`DealerView` (serde `Serialize`):

| Field | From |
|---|---|
| `deck` `["J", "K", "Q"]` | `TrustedDealer::deck()` |
| `private` `["J", "K"]` | `KuhnState::card(0)`, `card(1)` |
| `undealt` `"Q"` | `TrustedDealer::undealt()` |
| `betting` `{history, lines, seat, legal, over}` | the `BettingView` of `hand.rs` |
| `result` `null` or `{payoff, shown}` | the `ResultView` of `hand.rs` |

### The shim: `games/mental/src/lib.rs`

One more exported type, in the form of `MentalTable`:

```rust
DealerTable::hand(dealer: &str, deal: u32, actions: &str) -> Result<String, JsError>
```

`dealer` is `honest` or `cheating`. Another name gives
`MentalError::Malformed`. `actions` is read by the code that reads them for
`MentalTable`. The call keeps no state.

### The page: `www/mental/`

- `math.html`: the lessons page. It loads `../shared/base.css`,
  `../shared/lesson.css` and `math.css`.
- `math.js`: page logic. It loads the WebAssembly, sets up the guess buttons
  (`setUpGuesses` and `reveal` from `../shared/lesson.js`), keeps the dealer,
  the hand number and the actions so far, and asks `DealerTable.hand` again
  after each action.
- `math-draw.js`: drawing only (view in, DOM out).
- `math.css`: only what differs from the two shared files.

The shell, top to bottom: a link "← Back to the hand" (to `./`), the title,
one opening paragraph, the rules (the three rules of the Play page), the list
of lessons (one item now), Lesson 1, a "Read more" section, and the footer
with the version.

Lesson 1, with the cheating dealer after Bet, Call:

```text
Lesson 1  Why not trust a dealer?

Take a guess first. Who knows the card that nobody gets?
[ Nobody ]  [ The dealer ]  [ Both players ]

Dealer  [ Honest ]  [ Cheating ]            [ Deal again ]

                  Slot 0   Slot 1   Slot 2
Seat 0 sees         J        K        ?
Seat 1 sees         J        K        ?
The dealer sees     J        K        Q
The dealer knows the card that nobody gets: Q.

seat 0: Bet
seat 1: Call
Everyone sees J against K. Payoff [-2, 2].

(reason) A dealer sees every card ...
Read more: ...
```

- Before a showdown, seat 0's row is `J ? ?` and seat 1's row is `? K ?`.
  After a fold they stay so. The dealer's row always has all three cards.
- The page opens with the honest dealer's hand number 0.
- A click on a dealer, or on "Deal again", starts the next hand. The hand
  number goes up by 1 each time. The cheating dealer does not use it.
- While the hand runs, there is one button for each legal action, from
  `betting.legal`, and the line "Seat 0 to act".
- The result line has the words of the Play page: "Everyone sees J against
  K. Payoff [-2, 2]." or "No card shown. Payoff [1, -1]." The page does not
  say which card wins: the payoff shows it.
- If Rust refuses a hand, its reason stands in place of the hand.
- If the WebAssembly does not load, the toy says so, and the words of the
  lesson stay.
- The right guess is "The dealer".

The page has no toy-number warning yet. Lesson 1 has no keys and no masks.
The warning comes with the first lesson that shows them (D-3).

### Links and docs

- `www/mental/index.html`: a link "Learn the math" to `math.html`, as on the
  Kuhn and Leduc pages.
- `README.md`: the "Learn" cell of the fourth row gets its "lessons" link.
- `docs/mental/page.md`: one file for both pages, in sections, as
  `docs/cycle/page.md` is. The Play page's test reads only the Play section.
- `docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`: name the
  lessons page.
- Workspace version `0.8.0` → `0.8.1`.

### Tests

Rust, in `games/mental/src/dealer.rs` and `lib.rs`:

- Cheating, Bet, Call: private J and K, undealt Q, shown J and K, payoff
  `[-2, 2]`. The same for hand numbers 0, 1 and 9999.
- Honest hands 0 to 3 are Q K J, K J Q, J Q K, Q K J, and each is equal to
  that shuffle of `ToyRng::seeded(2026)` from the kernel.
- Each of the five ways a hand ends: the payoff is equal to
  `TrustedDealer::play`, and `shown` is empty only after a fold.
- No actions: no result, and Check and Bet are legal.
- An action that is not legal: an error. A hand number above 9999: an error.
- `DealerTable`: each dealer name, a wrong name, and the JSON field names.

Browser, in `tests/mental` (project `mental`; names of parts in
`tests/mental/parts.ts`):

- The D-2 Run and See steps.
- The honest dealer's first hand, and that "Deal again" changes it; the
  cheating dealer's cards stay the same.
- Who sees what: before a showdown, after a showdown, and after a fold.
- The guess buttons answer.
- Play and Lessons link to each other.
- The page loads with no error, shows the version, and has no sideways
  scroll at 320 px.
- With no WebAssembly, the lesson's words stay.
- The words of `docs/mental/page.md`, for each page from its own section.
- `tests/site/pages.ts`: add `'mental/math.html'` to `PAGES`.
- `Makefile` `TEST_COUNTS`: raise `mental` and `site`.

## Done

`make ayce` passes, and `/showme D-2` shows this:

> In Lesson 1, choose the cheating dealer. Play Bet, Call. See seat 0 holds
> J, seat 1 holds K, payoff `[-2, 2]`, and the dealer names the card not
> dealt (Q).

## Left to the builder

- The exact HTML, CSS and wording, in the plain style of the other pages.
- Names inside `games/mental` and `tests/mental` other than those above.
- Where the shared betting code lives.
- The "Read more" links.
