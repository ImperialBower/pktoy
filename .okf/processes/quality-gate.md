---
type: process
title: Quality gate
description: What make ayce runs, and what green means.
tags: [quality, ci]
timestamp: '2026-12-28T01:07:33Z'
---

# Quality gate

`make ayce` runs `clean`, `fmt`, `build`, `test`, `lint`, `security-scan` and
`docs`, in that order. Green means that every one passed.

- `build` makes each game's release WebAssembly, the same build that deploys.
- `test` runs the Rust tests, checks that no browser test is missing
  (`TEST_COUNTS` in the Makefile), then runs the browser tests against that
  build. `tests/serve.py` serves them: Python's own server lets 5 connections
  wait, and a refused script made a page never get ready.
- `lint` first checks, in CI only, that `Cargo.lock` agrees with `Cargo.toml`.
  It must be first: a build updates an old lock file without a word. Then it checks the format, clippy, the dependency policy, and that no thread
  pool is in the browser build.
- `security-scan` runs betterleaks first, then cargo-audit, cargo-deny and npm
  audit. A found secret or a missing betterleaks fails it. `security.yaml` runs
  it every day. `make betterleaks` runs the secrets scan alone. The dated,
  redacted report goes to `docs/betterleaks/`.
- `docs` builds the Rust docs, with warnings as errors.

`pages.yaml` runs `lint` and `test` before it deploys, so a failure in either one
stops the site from being published. A new advisory can fail `lint` too, because
`lint` runs `cargo deny check`.

Dependabot (`.github/dependabot.yml`) opens weekly update PRs. Its alerts are a
separate setting on GitHub, and `make security-scan` does not read them.
`make open` opens the repository's page; it is not part of `ayce` or CI.
