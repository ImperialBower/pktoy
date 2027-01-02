# Kuhn with no dealer: Lesson 3, "Hide a card" (D-4)

Serves **D-4** of `docs/GOALS.md`. Lesson 2 is D-3
(`2026-12-30-kuhn-with-no-dealer-lesson-2-design.md`).

## Intent

Lesson 2 made a public key. Lesson 3 uses it to hide a card in two public
numbers. A shuffle that only moves hidden cards hides nothing: a watcher who
saw them before can follow each one. A shuffle must also mask each card again.
The reader does both, and sees the watcher win, then lose.

## Goals

- D-4's Run step gives its See result (below, "Done").
- Lesson 3 has the shape of Lessons 1 and 2.
- `make ayce` passes.

## Not goals

- No joint key and no tokens (Lesson 4). One key, held by one person.
- No proof that a shuffle was fair (Lesson 6).
- No new random numbers on each click. The same choices give the same numbers.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.

## Anti-goals

- A watcher that knows the order or the secret. It gets public numbers only.
- A mask, or the watcher's comparison, worked out in JavaScript.
- A reader who thinks that a mask with toy numbers is safe.

## Approaches

1. **The reader moves the cards (picked by the owner).** The reader knows the
   order, so sees at once that the watcher is right. Fits D-4 as written.
2. **The page moves the cards in secret, and the reader is the watcher.** More
   of a game, but D-4 must change.

## Design

### Rust: `games/mental/src/mask.rs`

No `wasm-bindgen`. Each mask is from the kernel's `ElGamal`.

- `Order`: the new order of the three cards, as text such as `312`. It means:
  first the old card 3, then 1, then 2. A text that is not one of the six
  orders gives `MentalError::Malformed`.
- `MaskWalk::walk(order, again) -> Result<MaskView, MentalError>`.
  `MaskView` is `{public, cards, before, after, named, opened}`:
  - `public`: the public key of secret 7, `39`.
  - `cards`: `J, Q, K`, the cards inside `before`.
  - `before`: `ElGamal::mask` of each card. A masked card is `[c1, c2]`.
  - `after`: `before` in the new order. With `again`, each card also goes
    through `ElGamal::remask`.
  - `named`: the order that the watcher names, such as `[3, 1, 2]`, or `null`.
  - `opened`: `ElGamal::unmask` of each card of `after`, with the secret.
- `Watcher::name(before, after) -> Option<[usize; 3]>`: finds each new card
  among the old ones by equal numbers. It has no other input. `None` if a card
  is not there. The kernel does this only in a test, so it is written here.

The random numbers are six draws of `ToyRng::seeded(2026)`: three for the masks,
then three for the new masks. A draw is never 0, so a new mask always changes
the numbers.

| | Card 1 | Card 2 | Card 3 |
|---|---|---|---|
| Before | (134, 291) | (23, 236) | (402, 204) |
| After `312`, mask again off | (402, 204) | (134, 291) | (23, 236) |
| After `312`, mask again on | (365, 452) | (331, 230) | (283, 129) |

These come from a Python copy of the generator, not from the kernel yet.

### The shim: `games/mental/src/lib.rs`

`MaskTable`, with no state: `shuffle(order: &str, again: bool)`. It gives JSON,
or throws the kernel's message.

### The page

```text
Lesson 3  Hide a card

Take a guess first. I only move three masked cards, and change nothing else. Can you follow them?
[ No, they are hidden ]  [ Yes, each one ]

New order   [1 2 3] [1 3 2] [2 1 3] [2 3 1] [3 1 2] [3 2 1]
Mask again  [Off] [On]

Before  (134, 291)  (23, 236)   (402, 204)
After   (402, 204)  (134, 291)  (23, 236)
The watcher says: "The new order is 3, 1, 2."

[ Unmask with the secret key ]
The cards are K, J, Q.
```

- It opens at `1 2 3` with "Mask again" off, so the reader moves the cards.
- The watcher's other answer is: "No old card is here. I cannot tell the order."
- The unmask button opens the "After" cards. A new order or a new "Mask again"
  hides them again.
- The right guess is "Yes, each one".
- The code goes in `www/mental/hide.js` as `setUpHide(MaskTable)`, and one line
  goes in the list in `math.js`. Drawing goes in `hide-draw.js`.
- An error from Rust stands in place of the cards. No WebAssembly: the words stay.
- A screen reader says the watcher's answer and the opened cards.
- At 320 px a masked card does not break in the middle, and nothing scrolls
  sideways.

Words, for `docs/mental/page.md`:

> Take a guess first. I only move three masked cards, and change nothing else. Can you follow them?

> Card 1 is a J, card 2 is a Q and card 3 is a K. Each one is masked with the public key 39: it is hidden in two numbers that everyone sees. Choose a new order. A watcher sees only the numbers, before and after.

> A mask hides a card, but the two numbers are a name tag. If the cards only move, the watcher finds each tag again. To mask again changes the numbers and keeps the card inside, so the tags are gone. But the person who moved the cards still knows the order. So on the Play page each player shuffles, and nobody knows the whole order. These numbers are small, so a search like the one in Lesson 2 still opens each card, and can follow it too.

Read more: ElGamal encryption (Wikipedia).

### Tests

Rust:

- `312` gives the numbers of the table, off and on.
- For all six orders: off, the watcher names the order. On, no new card is equal
  to an old one, and the watcher says `None`. Both ways, `opened` is the cards
  in the new order.
- `Watcher::name` with one changed card gives `None`.
- An empty text, `123 `, `112`, `012` and `1234` are errors.
- The JSON field names, and an error through the shim.

Browser, with the parts named in `tests/mental/parts.ts`:

- The D-4 Run and See steps.
- On open: order `1 2 3`, off, and no opened cards.
- A new choice hides the opened cards.
- An error from Rust; no WebAssembly; the guess; the words of `page.md`.
- The lesson list has three lessons. No sideways scroll at 320 px.

The tests that count 2 lessons and 8 lines of words change to 3 and 11.

### Docs and version

`docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`,
`TEST_COUNTS`, and `BACKLOG.md` (which also still says that D-3 is `todo`). The
version stays `0.8.1`: it is not released yet.

## Done

`make ayce` passes, and `/showme D-4` shows this:

> In Lesson 3, choose the order `3 1 2` with "Mask again" off: the watcher names
> `3, 1, 2`. Turn it on: no masked card is equal to an old one, the watcher
> cannot tell, and unmask gives `K, J, Q`.

## Left to the builder

- The exact HTML and CSS.
- Whether Lessons 2 and 3 share the code that shows an error from Rust.
