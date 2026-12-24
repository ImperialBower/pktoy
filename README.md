# pkleduc-web

A Leduc hold'em trainer in the browser, powered by
[pkcore](https://github.com/ImperialBower/pkcore) + WebAssembly.

Play either seat against a pkcore strategy, and see how likely each of its
actions was. It is the bigger brother of
[pkkuhn-web](https://github.com/ImperialBower/pkkuhn-web).

All rules, payoffs and strategies come from pkcore. This repo only draws them.

## Run it

You need [Rust](https://rustup.rs), [wasm-pack](https://rustwasm.github.io/wasm-pack/)
and Python 3.

```bash
make serve    # then open http://localhost:8080
```

`make help` lists the other commands. To run the browser tests, you also need
Node.js:

```bash
make install-playwright    # once
make test
```

## Leduc resources

- [Bayes' Bluff: Opponent Modelling in Poker](https://arxiv.org/abs/1207.1411):
  Southey et al., 2005. The paper that introduced the game.
- [A Unified Game-Theoretic Approach to Multiagent Reinforcement Learning](https://arxiv.org/abs/1711.00832):
  Lanctot et al., 2017. Gives the value of the game.

## License

Licensed under either of

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- MIT license ([LICENSE-MIT](LICENSE-MIT))

at your option.
