# Appendix: Engineering Constraints (non-normative)

This appendix describes how the original was built and tested. It is context for a
rebuilder. Nothing here binds a rebuild ([SD-01](MANIFEST.md#spec-decisions-index)).

## In plain words

- The site is a few static files. There is no server program and no database.
- The poker math is written in Rust and compiled to **WebAssembly**, a format that browsers
  run at close to full speed.
- The pages are plain HTML, CSS and JavaScript, with no framework.
- The trainer page learns in a **worker**, a second thread, so the table never freezes.
- Tests run the math directly, and also click through the pages in a real browser.

## Shape

- **Three layers.** A general poker engine, `pkcore` 0.27.1, holds the rules, the scoring and the
  learning. A thin Rust wrapper turns requests into JSON text. Two static pages do the rest.
- **One general solver.** The engine's learner and scorer work for any small two-player game. Leduc and
  Kuhn are two uses of the same code.
- **Mostly stateless.** The table keeps nothing between calls: the page sends the whole hand each time.
  Only plans and learners live in the engine's memory.
- **No framework.** The pages use no libraries, no build step of their own and nothing from another
  site.

## Toolchain

- **Language version.** Rust 1.100.1, 2024 edition, pinned in a toolchain file.
- **Build.** `wasm-pack`, pinned to 0.13.1 in CI, writes a browser module beside the pages.
- **No threads in the module.** A check fails the build if the engine's thread library gets in.
- **Commands.** `make build`, `make serve`, `make test`, and `make ayce` for every check.

## Tests

- **Counts at the pinned commit.** 62 Rust tests and 164 browser tests. All passed when run for this
  pack, and so did the format and lint checks.
- **Guarded counts.** A check fails if a browser test goes missing.
- **Reusable tests.** The trainer's 48 tests also run against the page embedded in another page. A
  written contract says what any other page must offer to use them.
- **CI matrix.** One system (Ubuntu 24.04) and one browser (Chromium).
- **Checked for this pack.** A second implementation, written from the rules alone, matched
  the decisions and best replies of [DECON-02](DECON-02_Strategies_And_Opponents.md) and every score of [DECON-03](DECON-03_Scoring_Strategies.md) within rounding, and the runs of
  [DECON-04](DECON-04_Learning_By_Self_Play.md) within [SD-07](DECON-04_Learning_By_Self_Play.md#sd-07). It did not cover the pages. It was not kept.
- **Not covered by any vector:**
  - an error in the middle of a hand;
  - a training run that fails after it has saved a plan;
  - the progress messages while the math page trains.

## Performance

- **Learning.** The design notes measured 10, 100 and 400 steps at 8, 31 and 101 ms. The pause of
  40 ms after each update is there for the eye.
- **Where it runs.** The trainer page learns in a worker. The math page learns on its main thread and
  stops often to let the page draw.
- **Size.** The module built for this pack is 338,400 bytes, 135,203 compressed.

## Delivery

- **Publishing.** Each push to the main branch publishes the site to GitHub Pages. If the version
  number is new, it is also tagged and released.
- **No gate.** Publishing does not wait for the tests.
- **Offline.** Nothing makes the site work without a connection after the first visit.
- **License.** MIT or Apache-2.0.

## Where to look

- Wrapper: [`src/lib.rs`](../../../src/lib.rs), [`src/table.rs`](../../../src/table.rs), [`src/opponent.rs`](../../../src/opponent.rs), [`src/trainer.rs`](../../../src/trainer.rs), [`src/math.rs`](../../../src/math.rs).
- Pages: [`www/index.html`](../../../www/index.html), [`www/worker.js`](../../../www/worker.js), [`www/math.html`](../../../www/math.html), [`www/math.js`](../../../www/math.js).
- Toolchain: [`Cargo.toml`](../../../Cargo.toml), [`rust-toolchain.toml`](../../../rust-toolchain.toml), [`Makefile`](../../../Makefile).
- CI: [`.github/workflows/test.yml`](../../../.github/workflows/test.yml), [`.github/workflows/deploy.yml`](../../../.github/workflows/deploy.yml).
- Browser setup: [`playwright.config.ts`](../../../playwright.config.ts). Lab contract: [`LAB.md`](../../../LAB.md).
- Speed notes: `EPIC-127a_Leduc_Web.md`, Phase 3, in the pkcore repo.
