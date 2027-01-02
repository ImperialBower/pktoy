[![Build and Test](https://github.com/ImperialBower/pktoy/actions/workflows/ci.yaml/badge.svg)](https://github.com/ImperialBower/pktoy/actions/workflows/ci.yaml)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa.svg)](CODE_OF_CONDUCT.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue?style=flat-square)](LICENSE-APACHE)
[![AI-BOM](https://img.shields.io/badge/AI--BOM-declared-8A2BE2?style=flat-square)](AI-BOM.md)

---

# pktoy

Toy games that teach the math behind poker solvers, and one that teaches how
to deal cards with no dealer. A toy game is small enough to solve exactly and
to check by hand. Each game here has a page to play it, and a
page of short interactive lessons.

| Game | Play | Learn | What it teaches |
|---|---|---|---|
| The three-card cycle | [play](https://imperialbower.github.io/pktoy/cycle/) | [lessons](https://imperialbower.github.io/pktoy/cycle/math.html) | Regret matching: from why a player must be unpredictable to a computer player that learns to be |
| [Kuhn poker](docs/kuhn/README.md) | [play](https://imperialbower.github.io/pktoy/kuhn/) | [lessons](https://imperialbower.github.io/pktoy/kuhn/math.html) | What a bluff costs, indifference, best response, and CFR one step at a time |
| [Leduc hold'em](docs/leduc/README.md) | [play](https://imperialbower.github.io/pktoy/leduc/) | [lessons](https://imperialbower.github.io/pktoy/leduc/math.html) | Size, the price of a call, what a game is worth, CFR beside CFR+, and [how much of the game](https://imperialbower.github.io/pktoy/leduc/walks.html) a computer must play to learn it |
| [Kuhn with no dealer](docs/mental/README.md) | [play](https://imperialbower.github.io/pktoy/mental/) | [lessons](https://imperialbower.github.io/pktoy/mental/math.html) | Why a dealer needs trust, and how two players who do not trust each other deal a fair hand: keys, masked cards, a shuffle and proofs. The numbers are a toy, and not safe |

The games came from repositories of their own; the steps are in the
[move plan](docs/pktoy-move-plan.md).

Each game is a Rust crate in `games/<game>`, with its pages in `www/<game>` and
its browser tests in `tests/<game>`. Each page loads only its own game's
WebAssembly.

## How to use

You need [Rust](https://rustup.rs),
[wasm-pack](https://github.com/rustwasm/wasm-pack), Node.js, Python 3,
`cargo-deny`, `cargo-audit` and
[betterleaks](https://github.com/betterleaks/betterleaks).

```bash
git clone https://github.com/ImperialBower/pktoy
cd pktoy
make serve    # then open http://localhost:8080/cycle/
make ayce     # every check
```

`make help` lists the other commands. `make open` opens this repository on
GitHub.

## What's in the box

Reasons are in the [toolchain decisions](.okf/decisions/toolchain.md).

- **Rules and solvers:** [pkcore](https://github.com/ImperialBower/pkcore)
- **Cards with no dealer:** [pkkuhn-mental](https://github.com/ImperialBower/pkkuhn-mental),
  a study crate, taken from git at a fixed commit. Deliberately insecure.
- **Browser build:** wasm-pack
- **Browser tests:** Playwright
- **Format and lint:** rustfmt, and clippy at pedantic
- **Supply chain:** cargo-deny, cargo-audit and npm audit
- **Secrets scanning:** betterleaks. `make betterleaks` runs it alone and
  writes a report to `docs/betterleaks/`. `make ayce`, `make security-scan`
  and the daily `security.yaml` workflow run it too.
- **Dependency updates:** Dependabot, set up in `.github/dependabot.yml`.
  `make security-scan` does not read Dependabot alerts.
