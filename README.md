# pktoy-leduc

A Leduc hold'em trainer in the browser, powered by
[pkcore](https://github.com/ImperialBower/pkcore) + WebAssembly.

**Play:** [the trainer](https://imperialbower.github.io/pktoy-leduc/)

**Learn:** [the math behind the game](https://imperialbower.github.io/pktoy-leduc/math.html),
seven short interactive lessons:

1. How big is the game?
2. What can one card change?
3. What does a call cost?
4. Why does a good plan mix?
5. What is the game worth?
6. Break it
7. How does a computer learn it?

The trainer lets you:

- **Play** either seat against a pkcore strategy, and see how likely each of
  its actions was.
- **Train** a strategy in the browser. The page shows how far it still is from
  perfect play, in chips a hand.
- **Play the trained strategy**, or get a hint from it after each of your
  actions.
- **Read any strategy** in the grid: what it does with each card at each
  betting spot.

It is the bigger brother of
[pktoy-kuhn](https://github.com/ImperialBower/pktoy-kuhn).

All rules, payoffs and strategies come from pkcore, and so does every number
in the lessons. This repo only draws them.

## Run it

You need [Rust](https://rustup.rs), [wasm-pack](https://rustwasm.github.io/wasm-pack/)
and Python 3.

```bash
make serve    # then open http://localhost:8080
```

The lessons are at <http://localhost:8080/math.html>.

`make help` lists the other commands. To run the browser tests, you also need
Node.js:

```bash
make install-playwright    # once
make test
```

Before you push, `make ayce` runs every check that CI runs: format and clippy,
the Rust tests, the dependency check, and the browser tests.

## Leduc resources

- [Bayes' Bluff: Opponent Modelling in Poker](https://arxiv.org/abs/1207.1411):
  Southey et al., 2005. The paper that introduced the game.
- [A Unified Game-Theoretic Approach to Multiagent Reinforcement Learning](https://arxiv.org/abs/1711.00832):
  Lanctot et al., 2017. Gives the value of the game.
- [The math behind Kuhn poker](https://imperialbower.github.io/pktoy-kuhn/math.html):
  the same kind of lessons for the smaller game.

The [lessons](https://imperialbower.github.io/pktoy-leduc/math.html#resources)
end with a longer reading list.

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- MIT license ([LICENSE-MIT](LICENSE-MIT))

at your option.
