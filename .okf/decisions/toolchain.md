---
type: decision
title: Toolchain
description: Which tools this repository uses, and why.
tags: [toolchain, rust, wasm]
timestamp: '2026-12-28T01:07:33Z'
---

# Toolchain

| Tool | Version | Why |
|---|---|---|
| Rust | 1.100.1 | The newest version installed here when the repo was made, and the one the other pages use. |
| Node.js | 24.14.1 | Runs the browser tests only. The newest installed version of an LTS line. |
| wasm-pack | 0.15.2 in CI | Builds the module, writes the glue the page imports, and runs `wasm-opt`. |
| pkcore | `Cargo.toml` | The solvers and the best-response check. Default features off, `tabular` on. |
| pkkuhn-mental | a git commit, in `games/mental/Cargo.toml` | The numbers of Kuhn with no dealer. A study crate, not on crates.io, so it comes from git at a fixed commit. `solutions` on: off, each step is a `todo!()`. Its `version` field is there only so that cargo-deny does not warn of a wildcard. When the pin moves, measure the numbers in `docs/GOALS.md` again. |
| Playwright | `package-lock.json` | The page is the product, so the proof runs in a real browser. |
| clippy, pedantic | with Rust | Catches API-design and idiom issues that `clippy::all` misses. |
| cargo-deny, cargo-audit | not pinned | Supply-chain policy, and the RustSec client. Their data paths and update cadences differ. |
| betterleaks | not pinned, installed outside `.tool-versions` | Secrets scan behind `make betterleaks`, also run first by `bin/security-scan`. |

There is no bundler: `www/` is exactly what is served. There are no threads in
the browser build, because they need headers that GitHub Pages cannot send.
