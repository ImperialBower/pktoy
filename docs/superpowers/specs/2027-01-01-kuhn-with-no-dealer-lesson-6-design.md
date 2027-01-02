# Kuhn with no dealer: Lesson 6, "Was the shuffle fair?" (D-7)

Serves **D-7** of `docs/GOALS.md`, the last one. Lesson 5 is D-6
(`2026-12-31-kuhn-with-no-dealer-lesson-5-design.md`).

## Intent

Lesson 3 masked the cards again after each move, so that nobody can follow
them. That also hides a cheater, who can turn the J into a second K. In Lesson 6
the seat that shuffles must prove that it only moved and masked the cards. The
reader sees one try, round by round, and then 400 tries.

## Goals

- D-7's Run step gives its See result (below, "Done").
- The reader sees why one round catches the cheater about half of the time, and
  why more rounds catch nearly every time.
- The reader sees an honest seat pass the same check.
- Lesson 6 has the shape of Lessons 1 to 5.
- `make ayce` passes.

## Not goals

- No toy for a cheater who tries again in secret until the hash fits. It gets
  one sentence.
- No other shuffle proof (Bayer–Groth).
- No change to the Play page, `pkkuhn-mental`, `www/shared/*`, or the pages of
  other games.

## Anti-goals

- A question, a verdict or a count worked out in JavaScript.
- A reader who thinks that the check shows the order of the cards. It does not.

## Approaches

1. **See one try, then run 400 (picked by the owner).** The reader sets the
   rounds, sees each question and answer, and then the count. One more button
   and a list.
2. **Only run 400.** Smaller, but the reader sees a number drop and not why.

## Design

### Rust: `games/mental/src/fair.rs`

No `wasm-bindgen`. Each deck, question and verdict is from the kernel: `Shuffle`,
`ShuffleWitness`, `ShuffleCheater`, `ElGamal`, `Threshold`.

- `Seat::{Honest, Cheating}`, read from the names `honest` and `cheating`.
- `FairWalk::decks(seat) -> DeckView`: `{before, after, inside_before,
  inside_after}`. The masked cards, and the cards inside them, opened with both
  tokens.
- `FairWalk::attempt(seat, rounds, number) -> TryView`: `{rounds: [{question,
  passed}], accepted}`.
  - `question` is `old` ("show how the extra deck comes from the old deck") or
    `new` ("show how the new deck comes from the extra deck"). It is the kernel's
    `challenge_bits`.
  - `passed` is `Shuffle::check_round`, and `accepted` is `Shuffle::verify`.
- `FairWalk::count(seat, rounds) -> TallyView`: `{tries, passed}`, for the tries
  0 to 399. They are the same tries that `attempt` shows.
- `rounds` must be 1 to 40, and `number` 0 to 399. If not:
  `MentalError::Malformed`.

The joint key is 365, as in Lesson 4 (secrets 7 and 11). `ToyRng::seeded(2026)`
draws the first masks, then the honest shuffle, then the cheater's masks. Try
`n` has a stream of its own, `seeded(2027 + n)`, and `n` is the proof's context.

| | Masked | Inside |
|---|---|---|
| Before | (134, 305) (23, 13) (402, 430) | J Q K |
| After, honest | (53, 362) (158, 185) (7, 356) | K Q J |
| After, cheating | (249, 177) (449, 291) (459, 169) | K Q K |

| Rounds | The cheater passes, of 400 | The honest seat passes |
|---|---|---|
| 1 | 210 | 400 |
| 2 | 90 | 400 |
| 5 | 11 | 400 |
| 10 | 0 | 400 |
| 40 | 0 | 400 |

| Cheater, try | Rounds | Questions and answers |
|---|---|---|
| First | 1 | old, pass. Accepted |
| Second | 1 | new, fail. Refused |
| First | 5 | new fail, new fail, old pass, new fail, old pass. Refused |

These come from the kernel, at `a915bec`.

### The shim: `games/mental/src/lib.rs`

`FairTable`, with no state: `decks(seat)`, `attempt(seat, rounds, number)` and
`count(seat, rounds)`. Each gives JSON, or throws the kernel's message.

### The page

```text
Lesson 6  Was the shuffle fair?

Take a guess first. I shuffle the masked cards. Can I turn the J into a K, and hide it?
[ Yes, the masks hide it ]  [ Yes, but a proof can catch me ]

Seat  [ Honest ]  [ Cheating ]

Before  (134, 305) (23, 13) (402, 430)     Inside: J Q K
After   (249, 177) (449, 291) (459, 169)   Inside: K Q K
This page shows you the cards inside. In a game, the other seat sees only the numbers.

Rounds  1  o-----------------------------
[ Try once ]   [ Try 400 times ]

Round 1. Old to extra: pass
Try 1: the shuffle is accepted.

With 1 round, the seat passes 210 of 400 times.
```

- It opens with the cheating seat, 1 round, and no try.
- "Try once" shows the next try: first, second, and so on. After the last of the
  400, it starts again.
- A change of seat or rounds clears the try and the count, and the next try is
  the first.
- "Try once" leaves the count, and "Try 400 times" leaves the try.
- 40 rounds stand in columns on a wide page, and in one column at 320 px.
- "Pass" and "fail" are words, not only colors.
- The right guess is "Yes, but a proof can catch me".
- A screen reader says the verdict of a try, and the count. It does not say each
  round by itself.
- The logic goes in `www/mental/fair.js` as `setUpFair(FairTable)`, the drawing
  in `fair-draw.js`, and one line goes in `LESSONS` in `math.js`. The section's id
  is `fair`.
- An error from Rust stands in place of the results. The controls stay. No
  WebAssembly: the words stay.
- At 320 px nothing scrolls sideways.

Words, for `docs/mental/page.md`:

> Take a guess first. I shuffle the masked cards. Can I turn the J into a K, and hide it?

> One seat shuffles three masked cards, and must prove that it only moved them and masked them again. In each round it makes an extra deck, which is one more shuffle of the old deck. Then it gets one of two questions: how does the extra deck come from the old deck, or how does the new deck come from the extra deck? Choose a seat and the number of rounds, and try it.

> An honest seat can answer both questions. A cheater cannot: if it could, the new deck would be a fair shuffle of the old one. So it prepares for one question, and hopes. One round catches it about half of the time. Each more round halves its chance again. With 40 rounds the chance is about 1 in a trillion. An answer shows only half of the way from the old deck to the new one, so the order of the cards stays secret. On the Play page a hash asks the questions, and each shuffle has 40 rounds. With only a few rounds, a cheater could try in secret until the hash asks what it wants. With enough time, that can beat 40 rounds too, so real systems use stronger proofs. These numbers are small, so a search like the one in Lesson 2 still opens each card, and then shows the order too.

Read more: Zero-knowledge proof (Wikipedia).

### Tests

Rust:

- Each number in the three tables.
- For 1, 5 and 40 rounds and each seat: `accepted` is true only if each round
  passed.
- `count` agrees with the 400 calls of `attempt`.
- 0 and 41 rounds, try 400, and a wrong seat name are errors. The JSON field
  names, and an error through the shim.

Browser, with the parts named in `tests/mental/parts.ts`:

- The D-7 Run and See steps.
- "Try once" twice with 1 round: accepted, then refused.
- 5 rounds show 5 questions, and the honest seat passes each.
- A change of seat or rounds clears both results.
- An error from Rust; no WebAssembly; the guess; the words of `page.md`.
- No sideways scroll at 320 px with 40 rounds shown.

The tests that count 5 lessons and 17 lines of words change to 6 and 20.

### Docs and version

`docs/mental/README.md` (no more lessons are to come), `.okf/log.md`,
`.okf/getting-started.md`, `TEST_COUNTS`, and `BACKLOG.md` (which also still says
that D-6 is not marked as done). The version stays `0.8.1`.

## Done

`make ayce` passes, and `/showme D-7` shows this:

> In Lesson 6, the cheater turns the J into a K. With 1 round it passes `210` of
> 400 times, which is between 140 and 260. With 40 rounds it passes `0` times.

## Left to the builder

- The exact HTML and CSS.
- How the list of 40 rounds stands in columns.
