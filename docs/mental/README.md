# Kuhn with no dealer

One hand of Kuhn poker that no dealer deals, powered by
[pkkuhn-mental](https://github.com/ImperialBower/pkkuhn-mental),
[pkcore](https://github.com/ImperialBower/pkcore) and WebAssembly.

> **The numbers are a toy. They are not safe.** They are small so that you
> can read them: a three-digit prime, a hash that is not secure, nothing in
> constant time. Never use any of it for real stakes.

New to Kuhn poker? Start with [Kuhn poker](../kuhn/README.md), the same game
with a dealer.

**Play:** [the hand](https://imperialbower.github.io/pktoy/mental/). The page
plays both seats and shows each number:

1. **Keys.** Each seat makes a key and proves it. The joint key is their product.
2. **Shuffle.** Each seat shuffles the masked deck, with a proof.
3. **Deal.** Each seat opens its own card in private. The third card is never opened.
4. **Bet.** Plain Kuhn betting.
5. **Result.** A fold shows no card. If nobody folds, both cards are shown.

**Learn:** [the lessons](https://imperialbower.github.io/pktoy/mental/math.html).
Lesson 1 shows why a dealer needs trust: a dealer sees every card, and can put
the deck in any order. Lesson 2 makes a public key from a secret, and then finds
the secret with a search, because the toy numbers are small. Lesson 3 hides cards
behind a mask, and shows why a shuffle must mask each card again. Lesson 4
gives each seat a key of its own, and a card opens only with a token from both.
Lesson 5 lets seat 1 cheat with a false key, and then asks each seat to prove
that it knows the secret of its key. Lesson 6 lets a cheater turn the J into a K
in the shuffle, and shows how the rounds of a proof catch it. The goal and its steps are in [GOALS.md](../GOALS.md).

## How it is made

`pkkuhn-mental` is a study crate: you write its cryptography yourself, one
module at a time. This page runs its reference answers. `games/mental/src/hand.rs`
calls its steps in order and keeps each value, and the page only draws them.
`games/mental/src/dealer.rs` does the same for Lesson 1, with the crate's dealer,
`games/mental/src/key.rs` for Lesson 2, with its keys and its search,
`games/mental/src/mask.rs` for Lesson 3, with its masks,
`games/mental/src/tokens.rs` for Lesson 4, with its joint key and tokens,
`games/mental/src/prove.rs` for Lesson 5, with its false key and proofs, and
`games/mental/src/fair.rs` for Lesson 6, with its cheater and its rounds.
The words of both pages are in [page.md](page.md).

## Run it

The [README](../../README.md) of this repository says how to run and test the
site. `make serve` puts the page at <http://localhost:8080/mental/>.

## Read more

- [pkkuhn-mental's lesson plan](https://github.com/ImperialBower/pkkuhn-mental/blob/main/docs/LESSON_PLAN.md): the ten modules behind this page
- [Mental poker (Wikipedia)](https://en.wikipedia.org/wiki/Mental_poker): the problem, and the first answers to it
- [Kuhn poker (Wikipedia)](https://en.wikipedia.org/wiki/Kuhn_poker): the game
