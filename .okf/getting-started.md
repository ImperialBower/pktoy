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
(`docs/leduc/README.md`; its test contract is `tests/leduc/LAB.md`). The third is Kuhn
(`docs/kuhn/README.md`). `docs/pktoy-move-plan.md` has the
steps that move the other games in.

`CLAUDE.md` holds the rules. The [quality gate](processes/quality-gate.md) says
what must pass, and the [toolchain](decisions/toolchain.md) says why each tool
is here.
