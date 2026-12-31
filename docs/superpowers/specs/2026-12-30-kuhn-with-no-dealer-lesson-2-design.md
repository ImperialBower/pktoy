# Kuhn with no dealer: Lesson 2, "A lock made of numbers" (D-3)

Serves **D-3** of `docs/GOALS.md`. Lesson 1 and its page are D-2
(`2026-12-30-kuhn-with-no-dealer-lesson-1-design.md`).

## Intent

Lesson 1 shows that a dealer needs trust. The rest of the lessons deal with no
dealer, and every step of that uses a key. Lesson 2 shows what a key is: a
secret number, and a public number made from it. To make the public key is
easy. To go back, you must search. The toy numbers are small, so the search
wins, and the reader sees why a real lock needs big numbers.

## Goals

- D-3's Run step gives its See result (below, "Done").
- Lesson 2 has the shape of Lesson 1: a guess, a toy, a reason, read more.
- `make ayce` passes.

## Not goals

- No shared secret between two players (the other half of the kernel's module
  2). The joint key is Lesson 4.
- No lesson on groups. `Q` is not on the page, except as the last secret, 232.
- No faster search. The words say that one exists.
- No change to `pkkuhn-mental`, `www/shared/*`, or the pages of other games.

## Anti-goals

- A search that knows the secret. It gets the public key only.
- A power or a search worked out in JavaScript or in the shim.
- A reader who thinks that these numbers are safe.

## Approaches

1. **Show each step of the search (picked by the owner).** The reader sees the
   powers of 4 walk to the public key. Costs a list, and a rule to shorten it.
2. **Show only the answer.** Less to build, but the reader must believe it.

## Design

### Rust: `games/mental/src/key.rs`

No `wasm-bindgen`. Every number is from `pkkuhn-mental`.

- `KeyWalk::key(secret) -> Result<KeyView, MentalError>`: `{secret, public}`
  from `DiffieHellman::public_key`. A secret that is not in `1..=232` gives
  `MentalError::Malformed`.
- `KeyWalk::search(public) -> Result<SearchView, MentalError>`:
  `{public, found, steps}`. `found` is from `DiffieHellman::brute_force_log`.
  `steps` is `[n, 4^n]` for each `n` from 1 to `found`, from `Group::g_pow`. A
  number that is no public key of a secret in `1..=232` gives
  `MentalError::Malformed`.

The kernel's search also tries the power 0. No secret is 0, so the list starts
at 1, and "7 steps" means 7 multiplications by 4.

### The shim: `games/mental/src/lib.rs`

`KeyTable`, with no state, in the form of `DealerTable`:
`key(secret: u32)` and `search(public: u32)`. Each gives JSON, or throws the
kernel's message.

### The page

```text
Lesson 2  A lock made of numbers

Take a guess first. You see only my public key. Can you find my secret?
[ No, never ]  [ Yes, with a search ]

Secret  [---o-------------------]  7
Public key: 39
Multiply 7 fours together, divide by 467, and keep the remainder.

[ Search for the secret ]

4^1 = 4
4^2 = 16
4^3 = 64
4^4 = 256
4^5 = 90
4^6 = 360
4^7 = 39
The search found the secret: 7. It took 7 steps.
```

- The slider goes from 1 to 232 and opens at 11, so the reader sets 7. The
  arrow keys move it by 1.
- A move of the slider clears the search. The button starts it.
- The search gets the public key that is on the page, not the secret.
- Up to 12 steps show in full. A longer search shows the first 6, a line such
  as "… 220 more steps …", and the last 6. The drawing code shortens the list.
- The last step stands out by more than its colour: it has the word "found".
- The right guess is "Yes, with a search".
- If Rust refuses, its reason stands in place of the key and the search.
- The warning of the Play page goes in the header of the lessons page, with the
  same words. Lesson 1 needed none, because it has no keys.
- The list of lessons comes back, now that there are two.
- If the WebAssembly does not load, both toys say so, and the words stay.
- One toy that fails does not stop the other.

Words, for `docs/mental/page.md`:

> Take a guess first. You see only my public key. Can you find my secret?

> Each player keeps one number secret, and makes a public key from it. Choose a secret. Then search for it, with only the public key.

> To make the public key is easy. To go back is hard. Faster searches than this one exist, but for big numbers nobody knows one that is fast enough on today's computers. Here there are only 232 secrets, so the search always wins, and this lock is not safe. A real lock uses the same idea with much bigger numbers. Then the best search that we know would take longer than the age of the universe.

Read more: Diffie–Hellman key exchange and Discrete logarithm (Wikipedia).

### Tests

Rust:

- Secret 7 gives 39. For each secret `1..=232`, `search(key(secret))` finds the
  secret, and the last step is the public key.
- 0 and 233 are no secrets. 0, 1, 2 and 467 are no public keys: an error.
- The JSON field names, and an error through the shim.

Browser, with the parts named in `tests/mental/parts.ts`:

- The D-3 Run and See steps, with all 7 steps in the list.
- Secret 232 shows 12 steps and the line for the 220 between them.
- A move of the slider clears the search.
- The arrow keys move the slider by 1.
- The search sends only the public key (a module in place of the real one).
- An error from Rust; no WebAssembly; the guess; the words of `page.md`.
- The warning shows. The lesson list leads to each lesson on the page.
- No sideways scroll at 320 px after a search for 232.

The tests that count 1 lesson and 4 lines of words change to 2 and 8: three new
lines, and the warning.

### Docs and version

`docs/mental/README.md`, `.okf/log.md`, `.okf/getting-started.md`, `BACKLOG.md`,
`TEST_COUNTS`. The version stays `0.8.1`: it is not released yet.

## Done

`make ayce` passes, and `/showme D-3` shows this:

> In Lesson 2, set the secret to 7. See public key `39`, and the search gives
> the secret `7` back.

## Left to the builder

- The exact HTML and CSS, and how to share code between the two toys.
- Whether `math.js` is split into one file for each lesson.
