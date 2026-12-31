# Kuhn with no dealer: Lesson 4, "Two keys, one lock" (D-5)

Serves **D-5** of `docs/GOALS.md`. Lesson 3 is D-4
(`2026-12-31-kuhn-with-no-dealer-lesson-3-design.md`).

## Intent

In Lesson 3 one person had the secret key, and could open every card. That is a
dealer again. In Lesson 4 each seat has a secret of its own, and the cards are
masked with a joint key made from both public keys. To open a card takes a token
from each seat. The reader turns the tokens on and off, and sees that one is not
enough.

## Goals

- D-5's Run step gives its See result (below, "Done").
- Lesson 4 has the shape of Lessons 1 to 3.
- `make ayce` passes.

## Not goals

- No proof that a key or a token is honest. That is Lesson 5.
- No shuffle. The deck here is masked and in a fixed order.
- No betting, and no change to the Play page.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.

## Anti-goals

- A token, a division or a card name worked out in JavaScript.
- The card of slot 2 in anything that Rust sends to the page.
- A reader who thinks that the math locks slot 2. Only the players do.

## Approaches

1. **The reader controls the tokens of both seats (picked by the owner).** Every
   case can be tried. Fits D-5 as written.
2. **The reader is seat 0 and asks seat 1.** Closer to a real deal, but the
   reader cannot try seat 1's token alone.

## Design

### Rust: `games/mental/src/tokens.rs`

No `wasm-bindgen`. Each number is from the kernel: `DiffieHellman`,
`Threshold`, `ElGamal`.

- `TokenWalk::deal() -> TokenDeal`: `{seats, joint, slots}`.
  - `seats`: `{secret, public}` for seat 0 (secret 7) and seat 1 (secret 11).
  - `joint`: `Threshold::joint_key` of the two public keys.
  - `slots`: the three masked cards, `[c1, c2]`. The cards are K, J, Q, masked
    with three draws of `ToyRng::seeded(2027)`. The deal does not say so. With seed
    2026, seat 0's token for slot 1 is 365, the same as the joint key.
- `TokenWalk::open(slot, given: [bool; 2]) -> Result<SlotView, MentalError>`:
  `{tokens, value, card}`.
  - `tokens`: for each seat, `Threshold::reveal_token`, or `null` if not given.
  - `value`: `Threshold::unmask_with` the given tokens, or `null` with no token.
  - `card`: the name of the card if `value` is one, or `null`.
  - A slot that is not 0 or 1 gives `MentalError::Malformed`. No token exists
    for slot 2, so nothing can ask for one.

| | Slot 0 | Slot 1 | Slot 2 |
|---|---|---|---|
| Masked card | (134, 210) | (68, 241) | (220, 331) |
| Seat 0's token | 423 | 410 | none |
| Seat 1's token | 452 | 341 | none |
| Value, seat 0's token only | 441 | 430 | |
| Value, seat 1's token only | 453 | 239 | |
| Value, both tokens | 64, K | 4, J | |

The public keys are 39 and 177, and the joint key is 365. These come from a
Python copy, not from the kernel yet.

### The shim: `games/mental/src/lib.rs`

`TokenTable`, with no state: `deal()` and `open(slot: u32, seat_0: bool,
seat_1: bool)`. Each gives JSON, or throws the kernel's message.

### The page

```text
Lesson 4  Two keys, one lock

Take a guess first. The lock needs two secrets, and I have one of them. Can I
open a card alone?
[ Yes, one is enough ]  [ No, I need you ]

Seat 0   secret 7    public key 39
Seat 1   secret 11   public key 177
Joint key: 365

Slot 0  (134, 210)
[ Seat 0's token: 423 ]  [ Seat 1's token ]
One token gives 441. That is no card.

Slot 1  (68, 241)
[ Seat 0's token: 410 ]  [ Seat 1's token: 341 ]
Two tokens give 4. That is the J.

Slot 2  (220, 331)
No seat gives a token. The card stays shut.
```

- It opens with all tokens off: "No token yet. The card is shut."
- A token button is a switch (`aria-pressed`). On, it also shows its number.
- Slots 0 and 1 are separate: a token for one does not open the other.
- The right guess is "No, I need you".
- A screen reader says the answer line of the slot that changed.
- The logic goes in `www/mental/tokens.js` as `setUpTokens(TokenTable)`, the
  drawing in `tokens-draw.js`, and one line goes in the list in `math.js`. The
  section's id is `tokens`.
- An error from Rust stands in place of that slot's answer line. The buttons
  stay, so the reader can go on. No WebAssembly: the words stay.
- At 320 px nothing scrolls sideways.

Words, for `docs/mental/page.md`:

> Take a guess first. The lock needs two secrets, and I have one of them. Can I open a card alone?

> Each seat keeps a secret and shows a public key. The two public keys multiplied, divided by 467, leave the joint key as the remainder. Each card is masked with the joint key. A token is a number that a seat makes from its secret, for one card only. Turn the tokens on and off.

> One token takes off only half of the lock, and what is left looks like any other number. So no seat can open a card alone. To deal you a card in private, the other seat sends its token, and you add your own and tell nobody. The math does not keep slot 2 shut: two tokens would open it. It stays shut because each seat can refuse. Here you can open two cards, so you know the third. In a game, each seat sees only its own card. These numbers are small, so a search like the one in Lesson 2 finds the other secret. Then one seat can open every card alone.

Read more: Threshold cryptosystem (Wikipedia).

### Tests

Rust:

- The deal and each value in the table.
- Slots 0 and 1: no token gives no value; one token gives a value and no card;
  two give the card.
- A slot of 2 or 3 is an error.
- The JSON of the deal has no card name. The JSON field names, and an error
  through the shim.

Browser, with the parts named in `tests/mental/parts.ts`:

- The D-5 Run and See steps, on slot 0.
- Seat 1's token alone, on slot 1. A token for one slot leaves the other shut.
- A token turned off again shuts the card.
- Slot 2 has no button, and says that it stays shut.
- An error from Rust; no WebAssembly; the guess; the words of `page.md`.
- No sideways scroll at 320 px with all tokens on.

The tests that count 3 lessons and 11 lines of words change to 4 and 14.

### Docs and version

`docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`,
`TEST_COUNTS`, and `BACKLOG.md` (which also still says that D-4 is `todo`). The
version stays `0.8.1`: it is not released yet.

## Done

`make ayce` passes, and `/showme D-5` shows this:

> In Lesson 4, turn on seat 0's token for slot 0: `441`, no card. Turn on seat
> 1's token too: `64`, the K. Slot 2 has no token and stays shut.

## Left to the builder

- The exact HTML and CSS.
- Whether the lessons share the code that shows an error from Rust.
