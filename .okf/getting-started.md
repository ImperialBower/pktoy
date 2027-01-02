---
type: Reference
title: Getting started — pktoy
description: Starting point for the pktoy OKF bundle.
tags:
- getting-started
timestamp: '2026-12-28T01:07:34Z'
---

# Overview

A static site of toy games that teach the math behind poker solvers. The root
`Cargo.toml` is a workspace: each game is a crate in `games/<game>`, built to
its own WebAssembly in `www/<game>/pkg`, beside its pages. Its browser tests
are in `tests/<game>`. The first game is the cycle (`docs/EPIC-160_The_Three_Card_Cycle.md`),
and its prose is in `docs/cycle/page.md`. The second is Leduc
(`docs/leduc/README.md`; its test contract is `tests/leduc/LAB.md`). Leduc has
three pages of lessons: `math.html`, `methods.html` (how each method learns) and
`walks.html` (how much of the game it plays). The third is Kuhn
(`docs/kuhn/README.md`). `docs/pktoy-move-plan.md` has the
steps that moved the games in. The fourth is Kuhn with no dealer
(`docs/mental/README.md`), in `games/mental`, `www/mental` and `tests/mental`.
It did not move in: it was made here, on top of the study crate
`pkkuhn-mental`. Its lessons are in `www/mental/math.html`, and the dealer of
Lesson 1 is in `games/mental/src/dealer.rs`. The key and the search of Lesson 2
are in `games/mental/src/key.rs`, and the masks of Lesson 3 in
`games/mental/src/mask.rs`, the joint key and tokens of Lesson 4 in
`games/mental/src/tokens.rs`, the false key and proofs of Lesson 5 in
`games/mental/src/prove.rs`, and the shuffle proof of Lesson 6 in
`games/mental/src/fair.rs`. Its goal is in `docs/GOALS.md`.

`CLAUDE.md` holds the rules. The [quality gate](processes/quality-gate.md) says
what must pass, and the [toolchain](decisions/toolchain.md) says why each tool
is here.
