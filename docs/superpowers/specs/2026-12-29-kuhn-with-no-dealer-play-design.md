# Kuhn with no dealer: the Play page (D-1)

Serves **D-1** of `docs/GOALS.md`. Lessons (D-2 to D-7) get their own designs.

## Intent

A reader opens a fourth game from the home page. The reader plays one hand of
Kuhn poker for both seats. No dealer deals it. The page shows each number the
two seats make and send: keys, the joint key, the masked deck after each
shuffle, each seat's card, the bets and the result.

Why: the math is in the study crate `pkkuhn-mental`
(`~/src/github.com/ImperialBower/pkkuhn-mental`,
<https://github.com/ImperialBower/pkkuhn-mental>, public). Only people who
write Rust can see it there. `examples/kuhn_hand.rs` in that crate prints the
hand this page shows.

## Goals

- D-1's Run step gives its See result (below, "Done").
- The page is built like the other games: a crate in `games/mental`, pages in
  `www/mental`, browser tests in `tests/mental`, prose in `docs/mental/page.md`.
- `make ayce` passes.

## Not goals

- No lessons page. That is D-2 and later. The Play page has no link to
  `math.html` until D-2 makes that file (a site test fails on a dead link).
- No cryptography code in this repo. `pkkuhn-mental` makes each number.
- No real curve (`real` feature), no network, no second computer, no stakes.
- No change to the cycle, Kuhn or Leduc pages, and no change to
  `www/shared/*`.
- No change to `pkkuhn-mental` for this deliverable.

## Anti-goals

- A page that looks safe. The numbers are small on purpose, and the page must
  say so in plain sight.
- A number on the page that JavaScript or the shim worked out by itself.

## Constraints

- `CLAUDE.md` page rules apply: the kernel knows, the shim passes, the page
  draws; no free functions in Rust except `main`; no doc tests in a `cdylib`
  crate, unit tests in their place; selectors in one file; nothing from
  another origin; no `rayon`.
- `pkkuhn-mental` runs `todo!()` unless its `solutions` feature is on.
- `pkkuhn-mental` at `d98f500` asks for pkcore `0.27`. pktoy pins `0.27.1`.
  One pkcore must be in `Cargo.lock` after the change. Check it.
- The developer runs all git commands that change state.

## Approaches

1. **The shim walks the steps (picked by the developer).** A module in this
   repo calls the public steps of `pkkuhn-mental` in the same order as
   `MentalKuhn::play_hand` and keeps each value. It works today with no change
   to the other repo. Cost: the order of the steps is written here a second
   time. A test compares the walk with `play_hand` to keep them the same.
2. **The kernel records each value (maybe later).** `pkkuhn-mental` gives its
   `Event` type payloads (item 6 of its `BACKLOG.md`), and the shim only
   passes the record on. Cleaner, but D-1 would wait for the other repo.
   When this lands, the walk module goes away and the page does not change.
3. **Copy the code into this repo.** Rejected: "No cryptography code in this
   repo".

## Design

### The dependency

In `games/mental/Cargo.toml`:

```toml
pkkuhn-mental = { git = "https://github.com/ImperialBower/pkkuhn-mental", rev = "d98f50022d5413ae5fc37fe4a2ac3f1f21ab91ce", features = ["solutions"] }
```

As built, the line also has `version = "0.1.0"`, so that cargo-deny does not
warn of a wildcard. `betting.lines` below was added in the build too: the
page shows who took each action, and JavaScript must not work that out.

Add `https://github.com/ImperialBower/pkkuhn-mental` to `allow-git` in
`deny.toml`. Add `mental` to the workspace `members` and to `GAMES` in the
`Makefile`. Package name `pktoy-mental`, built like `pktoy-kuhn`
(`cdylib`, workspace lints, workspace version).

### The walk: `games/mental/src/hand.rs`

Plain Rust. It uses `pkkuhn-mental`, pkcore and serde only: no
`wasm-bindgen`. One type, `HandWalk`, with one public associated function:

```rust
HandWalk::walk(seed: u64, actions: &[KuhnAction]) -> Result<HandView, MentalError>
```

It does what `play_hand` does, with `ToyKuhnCrypto`, `ToyRng::seeded(seed)`
and hand number `1` (the example's value):

1. `MentalKuhn::make_seats` → both secrets and public keys.
2. `crypto.joint_key`.
3. `crypto.open_deck`, then for seat 0 and seat 1: `crypto.shuffle` and
   `crypto.verify_shuffle` with `MentalKuhn::context(1, 2, seat, 0)`. Keep the
   deck after each seat. The `2` is the kernel's shuffle step number. It is
   private there, and the example writes it as `2` too.
4. `MentalKuhn::deal_private` for seat 0, then seat 1.
5. `KuhnBetting::default()`, `apply` each action. An action that is not legal
   gives `MentalError::IllegalAction`.
6. If the betting is over: `fold_payoff()`, or else `MentalKuhn::showdown`
   and pkcore's `KuhnState` for the payoff, as `play_hand` does.
7. The log: the same `Event` values `play_hand` makes, as text from the
   kernel's own `Display`.

Unlike `play_hand`, a list of actions that does not finish the hand is not an
error. The walk stops after step 5, with no result.

`HandView` (serde `Serialize`) holds only values the kernel gave:

| Field | From |
|---|---|
| `group` `{p, q, g}` | `toy::{P, Q, G}` |
| `seats` `[{secret, public}; 2]` | `Seats` |
| `joint` | `joint_key` |
| `deck` `{open, after: [seat 0, seat 1]}`, each card `[c1, c2]` | `open_deck`, `shuffle` |
| `private` `["K", "Q"]` | `deal_private` |
| `betting` `{history, lines, seat, legal, over}` | `KuhnBetting` (`current_seat`, `legal_actions`, `is_over`); `lines` is each action with its seat, from `Event` `Display` (`seat 0: Check`) |
| `result` `null` or `{payoff, shown}`; `shown` is two cards or two `null` | `fold_payoff` / `showdown` + `KuhnState` |
| `log` list of text | `Event` `Display` |

### The shim: `games/mental/src/lib.rs`

Same shape as `games/kuhn/src/lib.rs`: `main` with `#[wasm_bindgen(start)]`
sets the panic hook; `AppInfo::version()`; and one exported type,
`MentalTable`, with one method:

```rust
MentalTable::hand(seed: u32, actions: &str) -> Result<String, JsError>
```

`actions` is action names with commas between them (`"Check,Bet,Call"`); an
empty text is the start of the hand. It gives back `HandView` as JSON. The
call keeps no state: the page sends the seed and all actions so far each
time. A hand costs two 40-round shuffle proofs on three-digit numbers, so
this is fast.

`JsError` cannot be made in a `cargo test` outside a browser. So the code
that reads the action names is a plain associated function with unit tests,
and `hand` only maps its error to `JsError`.

### The page: `www/mental/`

- `index.html`: the Play page. Title "Kuhn with no dealer".
- `play.js`: page logic. It imports `./pkg/pktoy_mental.js`, calls
  `MentalTable.hand`, and hands the view to the drawing code.
- `draw.js`: drawing only (view in, DOM out), so the shared widgets can
  replace it later.
- `style.css`: only what differs from `../shared/base.css`.
- Words come from `docs/mental/page.md`, with a test that the page says what
  that file says (as `tests/cycle/game.spec.ts` does for the cycle).

What the reader sees (seed 2026, after Check, Bet, Call):

```text
Kuhn with no dealer                                      0.8.0
! These numbers are a toy. They are not safe. Never use them for real stakes.

Seed [ 2026 ]  [ Deal ]

1 Keys     seat 0: secret 160, public 134    seat 1: secret 152, public 402
           joint key 163 (nobody knows its secret)
2 Shuffle  open deck     (1, 4) (1, 16) (1, 64)
           after seat 0  (149, 459) (129, 388) (249, 264)   proof ok
           after seat 1  (406, 91) (286, 381) (448, 433)    proof ok
3 Deal     seat 0 holds K (only seat 0 sees it)
           seat 1 holds Q (only seat 1 sees it)
           slot 2: never opened
4 Bet      seat 0: Check   seat 1: Bet   seat 0: Call
           (while the hand runs: one button for each legal action)
5 Result   everyone sees K against Q.   payoff [2, -2]
           (after a fold: "No card shown".   payoff [1, -1])

What everyone saw
  seat 0: key + Schnorr proof
  seat 1: key + Schnorr proof
  seat 0: shuffle + proof
  ...
```

- "Deal" starts a hand from the seed in the box. Steps 1 to 3 show at once.
- The action buttons come from `betting.legal`. The page does not know the
  rules of Kuhn.
- "proof ok" shows because `hand` gave a view: a failed proof is an error,
  and the page shows the error text in place of the hand.
- The warning is always on the page, above the hand.

### The home page and the docs

- `www/index.html`: a fourth `<li>` in `#games`, link text
  "Kuhn with no dealer", `href="mental/"`, with one or two plain sentences.
  The header sentence gets a few words so that it is still true for a game
  about dealing, not solving.
- `README.md`: a fourth row in the games table. The "Learn" cell waits for D-2.
- `docs/mental/README.md`, like `docs/kuhn/README.md`: what the game is, the
  warning, and a link to `pkkuhn-mental`.
- `.okf/`: a line in `log.md`, and the fourth game in `getting-started.md`.
- Workspace version `0.7.3` → `0.8.0` (a new game).

### Tests

Rust, in `games/mental` (unit tests, named `<function>_<scenario>`):

- `walk` is equal to `MentalKuhn::play_hand` (log, private cards, shown
  cards, payoff, last deck) for each of the five ways a Kuhn hand ends, over
  several seeds.
- Seed 2026 with Check, Bet, Call: joint `163`, K and Q, payoff `[2, -2]`.
- Seed 2026 with Bet, Fold: `shown` is two `null`, payoff `[1, -1]`.
- An action list that is not finished: no result, and the legal actions.
- An action that is not legal, and a name that is not an action: an error.
- `MentalTable::hand` gives JSON with each field of the table above.

Browser, in `tests/mental` (new Playwright project `mental`, base URL
`…/www/mental/`):

- `parts.ts` names each part of the page. No selector is in a spec file.
- The D-1 Run and See steps, as written in `docs/GOALS.md`.
- The version shows, and the page asks no other origin for anything.
- The prose test against `docs/mental/page.md`.
- `tests/site/pages.ts`: add `'mental/'` to `PAGES` and the game to `GAMES`.
  `MOVED` stays as it is (this game did not move in from another address).
- `Makefile` `TEST_COUNTS`: add `mental:<n>` and raise `site` by the tests
  the new page adds.

## Done

`make ayce` passes, and `/showme D-1` shows this:

> On `/`, follow "Kuhn with no dealer". Set seed 2026. Play Check, Bet, Call.
> See joint key `163`, seat 0 holds K, seat 1 holds Q, slot 2 "never opened",
> payoff `[2, -2]`, and the warning. Then Bet, Fold shows no card.

The numbers were measured outside a browser. The shuffle and the random
source use 64-bit math only, so the browser must give the same. If it does
not, stop and tell the developer: do not change the numbers in
`docs/GOALS.md`.

## Known gap

The walk writes the shuffle step number `2` by hand. A wrong number would
still give the same cards, so the compare test does not catch it. Approach 2
removes the gap. So does a public constant in `pkkuhn-mental`.

## Left to the builder

- The exact HTML, CSS and wording, in the plain style of the other pages.
- File and type names inside `games/mental` other than those above.
- How many seeds the compare test uses, and the exact test counts.
- How the page shows an error.
