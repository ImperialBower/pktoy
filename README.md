[![Build and Test](https://github.com/ImperialBower/pktoy-cycle/actions/workflows/ci.yaml/badge.svg)](https://github.com/ImperialBower/pktoy-cycle/actions/workflows/ci.yaml)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa.svg)](CODE_OF_CONDUCT.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue?style=flat-square)](LICENSE-APACHE)
[![AI-BOM](https://img.shields.io/badge/AI--BOM-declared-8A2BE2?style=flat-square)](AI-BOM.md)

---

# pktoy-cycle

**Play:** [the game](https://imperialbower.github.io/pktoy-cycle/), against a
habit, a learner or the best plan.

**Learn:** [short interactive lessons](https://imperialbower.github.io/pktoy-cycle/math.html) on
regret matching, the idea behind modern poker solvers, with a three-card game
of rock-paper-scissors. The five lessons go from why a player must be
unpredictable to a computer player that learns to be. The plan is
[EPIC-160](docs/EPIC-160_The_Three_Card_Cycle.md).

It comes before [pktoy-kuhn](https://github.com/ImperialBower/pktoy-kuhn) and
[pktoy-leduc](https://github.com/ImperialBower/pktoy-leduc), which teach the
same ideas on real, small poker games.

## How to use

You need [Rust](https://rustup.rs),
[wasm-pack](https://github.com/rustwasm/wasm-pack), Node.js, Python 3,
`cargo-deny`, `cargo-audit` and
[betterleaks](https://github.com/betterleaks/betterleaks).

```bash
git clone https://github.com/ImperialBower/pktoy-cycle
cd pktoy-cycle
make serve    # then open http://localhost:8080
make ayce     # every check
```

`make help` lists the other commands. `make open` opens this repository on
GitHub.

## What's in the box

Reasons are in the [toolchain decisions](.okf/decisions/toolchain.md).

- **Rules and solvers:** [pkcore](https://github.com/ImperialBower/pkcore)
- **Browser build:** wasm-pack
- **Browser tests:** Playwright
- **Format and lint:** rustfmt, and clippy at pedantic
- **Supply chain:** cargo-deny, cargo-audit and npm audit
- **Secrets scanning:** betterleaks. `make betterleaks` runs it alone and
  writes a report to `docs/betterleaks/`. `make ayce`, `make security-scan`
  and the daily `security.yaml` workflow run it too.
- **Dependency updates:** Dependabot, set up in `.github/dependabot.yml`.
  `make security-scan` does not read Dependabot alerts.
