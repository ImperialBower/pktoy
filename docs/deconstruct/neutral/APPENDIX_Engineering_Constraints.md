# Appendix: Engineering Constraints (non-normative)

This appendix describes how the original was built and tested. It is context for a
rebuilder. Nothing here binds a rebuild (SD-01).

## Shape

- **Three layers.** A general poker engine, `pkcore` 0.27.0, holds the rules and the math. A thin
  Rust wrapper turns requests into JSON text. Two static pages do the rest.
- **Requests.** Seven free functions, and one for the version, serve the trainer. Four functions and one object that
  remembers its place serve the math page.
- **Mostly stateless.** Only the lesson learner keeps anything between calls. The trainer page holds
  the hand itself and sends all of it with every request.
- **No framework.** The pages use no libraries, no build step of their own and nothing from another
  site.

## Toolchain

- **Language version.** Rust 1.100.1 or later, 2024 edition.
- **Build.** `wasm-pack`, pinned to 0.13.1 in CI, writes a browser module beside the pages.
- **Module only.** The crate builds only as a WebAssembly module, so another Rust program cannot link
  to it. This is why the vector dumper is a Node script.
- **Commands.** `make build`, `make serve`, `make test`.

## Tests

- **Counts at the pinned commit.** 23 Rust tests and 188 browser tests, all passing when run for
  this pack.
- **CI matrix.** One system (Ubuntu 24.04) and one browser (Chromium).
- **Not tested by the original:**
  - refusals of the trainer's requests;
  - the 700, 400 and 900 ms delays;
  - an AI move cancelled by a seat switch;
  - the trainer page when the engine cannot load;
  - the request for the gap alone.
- The vectors of this pack cover the first four, and the last one was compared with the full run
  while extracting.

## Performance

- **Learning.** About 7 ms for 1,000 rounds of the lesson learner. A browser test allows 500 ms.
- **Blocking.** All learning runs on the page's main thread. The trainer's longest run, 100,000
  rounds, freezes the page until it ends.
- **No reuse.** Each trainer run starts again from nothing.
- **Size.** The project's own notes record a 204,439-byte module, 85,693 bytes compressed, at
  version 0.4.0.

## Delivery

- **Publishing.** Each push to the main branch publishes the site to GitHub Pages. If the version
  number is new, it is also tagged and released.
- **No gate.** Publishing does not wait for the browser tests.
- **Offline.** Nothing makes the site work without a connection after the first visit.
- **License.** MIT or Apache-2.0.
