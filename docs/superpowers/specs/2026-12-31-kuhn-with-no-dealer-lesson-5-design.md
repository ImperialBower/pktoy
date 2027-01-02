# Kuhn with no dealer: Lesson 5, "Prove it" (D-6)

Serves **D-6** of `docs/GOALS.md`. Lesson 4 is D-5
(`2026-12-31-kuhn-with-no-dealer-lesson-4-design.md`).

## Intent

Lesson 4 made a joint key from two public keys, and trusted both. In Lesson 5
seat 1 cheats: it waits for seat 0's key, makes a false key from it, and opens
the King alone. Then each seat must prove that it knows the secret of its key.
The reader asks the question, and sees the cheater fail.

## Goals

- D-6's Run step gives its See result (below, "Done").
- The reader sees an honest key pass the same check. A check that refuses
  everyone shows nothing.
- Lesson 5 has the shape of Lessons 1 to 4.
- `make ayce` passes.

## Not goals

- No proof for a token (Chaum–Pedersen), and no toy for the hash (Fiat–Shamir).
  The hash gets words only.
- No toy for a nonce used twice. It gets one sentence.
- No change to the Play page, `pkkuhn-mental`, `www/shared/*`, or the pages of
  other games.

## Anti-goals

- A power, a remainder or a verdict worked out in JavaScript.
- A reader who thinks that no cheater can ever pass. One who guesses the
  challenge first passes that one.

## Approaches

1. **The reader asks the question (picked by the owner).** The reader sets the
   challenge, sees both sides of the check, and can then try all 232. One more
   control.
2. **The page asks all the questions.** Smaller, but the reader sees a count and
   no check.

## Design

### Rust: `games/mental/src/prove.rs`

No `wasm-bindgen`. Each number is from the kernel: `DiffieHellman`, `RogueKey`,
`Threshold`, `ElGamal`, `Schnorr`, `Group`.

- `ProofWalk::forge() -> ForgeView`: `{honest, chosen, false_key, joint, masked,
  value, card}`.
  - `honest`: `{secret, public}` of seat 0 (secret 7).
  - `chosen`: the number seat 1 picks, 11. It is the secret of the joint key.
  - `false_key`: `RogueKey::forge_public_key`.
  - `masked`: the King under the joint key. `value` is `ElGamal::unmask` with
    `chosen` alone, and `card` is its name.
- `ProofWalk::ask(challenge) -> Result<[CheckView; 2], MentalError>`: for each
  seat `{commitment, response, left, right, accepted}`.
  - Seat 0 answers with 7. Seat 1 answers with 11, the only number it has.
  - `left` is `4^response`, `right` is `commitment · key^challenge`, and
    `accepted` is `Schnorr::verify`.
  - A challenge that is not 1 to 232 gives `MentalError::Malformed`.
- `ProofWalk::ask_all() -> Result<CountView, MentalError>`: `{asked, passed}`,
  the 232 challenges and how many of them each seat passes.

The mask and the two nonces are three draws of `ToyRng::seeded(2026)`.

| | Number |
|---|---|
| Seat 0's public key | 39 |
| False key | 256 |
| Joint key | 177 |
| Masked King | (134, 441) |
| Opened with 11 alone | 64, K |

| Challenge | Seat 0: first number, answer, check | Seat 1: first number, answer, check |
|---|---|---|
| 1 | 23, 176, 430 = 430 | 402, 163, 170 ≠ 172 |
| 5 | 23, 204, 47 = 47 | 402, 207, 206 ≠ 71 |
| 232 | 23, 162, 276 = 276 | 402, 141, 121 ≠ 49 |
| All 232 | 232 pass | 0 pass |

These come from the kernel, at `a915bec`. A challenge of 0 or 233 passes the
false key, because it asks nothing. So `ask` must refuse both.

### The shim: `games/mental/src/lib.rs`

`ProofTable`, with no state: `forge()`, `ask(challenge: u32)` and `ask_all()`.
Each gives JSON, or throws the kernel's message.

### The page

```text
Lesson 5  Prove it

Take a guess first. You show your public key. Then I show mine. Can I cheat?
[ No, I don't know your secret ]  [ Yes, I go second ]

Seat 0   secret 7, public key 39
Seat 1   picks 11, and makes the false key 256
Joint key: 177

Proofs   [ Off ]  [ On ]

Off:  Masked card (134, 441)
      Seat 1 opens it alone with 11. That gives 64, the K.

On:   Challenge  5  ----o--------------------
      Seat 0  shows 23, then answers 204.  Check: 47 and 47 are equal. The key is good.
      Seat 1  shows 402, then answers 207.  Check: 206 and 71 are not equal. The key is refused.
      No joint key is made, so no card is dealt.
      [ Try all 232 challenges ]
      Seat 0 passes 232 of 232. Seat 1 passes 0 of 232.
```

- It opens with proofs off.
- With proofs on, the joint key and the opened card are not on the page.
- The challenge is a slider from 1 to 232, as in Lesson 2. It starts at 5.
- The result of "Try all" stays when the slider moves: it is the same for each.
  It goes away when proofs are turned off.
- The right guess is "Yes, I go second".
- A screen reader says seat 1's check, and the result of "Try all".
- The logic goes in `www/mental/prove.js` as `setUpProve(ProofTable)`, the
  drawing in `prove-draw.js`, and one line goes in `LESSONS` in `math.js`. The
  section's id is `prove`.
- An error from Rust stands in place of the two checks. The controls stay. No
  WebAssembly: the words stay.
- At 320 px nothing scrolls sideways.

Words, for `docs/mental/page.md`:

> Take a guess first. You show your public key. Then I show mine. Can I cheat?

> Seat 1 waits until seat 0 shows its public key. Then it picks a number, and makes a false key that cancels seat 0's key. The joint key is now a key that seat 1 made alone. Look at what seat 1 can do with no proofs. Then turn proofs on, and ask each seat a question.

> To prove a key, a seat first shows a number. Then it gets a challenge, and must answer with a number that it makes from the challenge and the secret of its key. Seat 1 knows the secret of the joint key, but not the secret of its own false key, so its answer is wrong each time. A cheater who guesses the challenge before it shows its first number can pass. Here that is 1 chance in 232. With real numbers the chance is almost nothing. In a real proof a seat answers only one challenge for each first number, because two answers give its secret away. Here the first number stays the same, so that you can compare. On the Play page nobody asks. A hash, a number made from the public numbers, is the challenge. These numbers are small, so a search like the one in Lesson 2 finds the secret of the false key. Then seat 1 can prove it.

Read more: Proof of knowledge (Wikipedia).

### Tests

Rust:

- Each number in the two tables.
- For each of the 232 challenges: seat 0 is accepted, seat 1 is not, and
  `accepted` agrees with `left == right`.
- The false key's true secret, found with the kernel's search, passes. This
  keeps the last sentence of the words true.
- A challenge of 0 or 233 is an error. The JSON field names, and an error
  through the shim.

Browser, with the parts named in `tests/mental/parts.ts`:

- The D-6 Run and See steps.
- The slider at 1, 5 and 232 changes both checks.
- Proofs off again brings the opened King back and clears the results.
- An error from Rust; no WebAssembly; the guess; the words of `page.md`.
- No sideways scroll at 320 px with proofs on and all results shown.

The tests that count 4 lessons and 14 lines of words change to 5 and 17.

### Docs and version

`docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`,
`TEST_COUNTS`, and `BACKLOG.md` (which also still says that D-5 is `todo`). The
version stays `0.8.1`: it is not released yet.

## Done

`make ayce` passes, and `/showme D-6` shows this:

> In Lesson 5, with proofs off, seat 1 opens the K alone with 11. Turn proofs
> on: challenge 5 refuses the false key. "Try all" gives `0` of `232` for seat
> 1, and `232` of `232` for seat 0.

## Left to the builder

- The exact HTML and CSS.
- Whether the Off and On buttons use the same code as Lesson 3's.
