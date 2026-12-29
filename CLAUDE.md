# CLAUDE.md

## Goal

The project goal and its deliverables are in @docs/GOALS.md. Name the
deliverable (`D-n`) a task serves before you start it.

## Definition of done

`make ayce` passes. Run it before claiming any work complete.

## Knowledge bundle

Consult `.okf/` for context; write durable learnings back to it (concepts need
`type` frontmatter; append to `.okf/log.md`).

## Versions must agree

Whenever one of these changes, check the others:

- **Rust:** `rust-toolchain.toml`'s `channel`, `.tool-versions`' `rust` line,
  the root `Cargo.toml`'s `rust-version` (each game takes it, the version and
  the pkcore pin from there)
- **Node:** `.tool-versions`' `nodejs` line, `package.json`'s `engines.node`
  (major only), the node feature in `.devcontainer/devcontainer.json`
- **wasm-pack:** `.github/workflows/ci.yaml`, `.github/workflows/pages.yaml`,
  `postCreateCommand` in `.devcontainer/devcontainer.json`

### Rust: Testing Requirements

**Unit Tests**
- Every public function must have at least one unit test covering the
  happy path.
- Every public struct/enum must have tests that validate construction,
  methods, and trait implementations.
- Place unit tests in a `#[cfg(test)]` module at the end of the file, or
  in a `tests/` directory for integration tests.
- Name tests descriptively: `<function_or_struct_name>_<scenario>`.
- Cover edge cases, error conditions, and boundary conditions.

**Doc Tests**
- Every public function and method must include at least one doc test
  (in the `///` doc comment, triple-backtick `rust` block) demonstrating
  basic usage.
- Doc tests must compile and run successfully — they are exercised by
  `cargo test` (no separate invocation needed).
- Show the most common usage pattern; if a function can fail, show a
  success-case example.

### Rust: Documentation Requirements

- **Functions**: single-sentence summary first line; explain what/why/when
  and caveats; document parameters, return value, `# Errors` (all failure
  cases), `# Panics` (if it can panic), `# Examples` (working doc test),
  and `# Safety` (if `unsafe`, explaining why and how to use safely).
- **Structs/enums**: purpose and role; document each field's meaning and
  invariants; show construction/usage examples; explain non-obvious trait
  behavior.
- **Modules**: start each file with a module-level `//!` doc comment
  explaining its purpose, plus common-usage examples.
- **Crate root (`lib.rs`)**: comprehensive overview, module-organization
  links, a quick-start guide, and complete working examples.

### Rust: Error Handling

- Never use `unwrap()`, `expect()`, or `panic!()` in library code. Tests
  may use them.
- Prefer `Result<T, E>` over `Option<T>` when failure carries meaningful
  information; create custom error types for domain-specific errors and
  implement `std::error::Error` for them.
- Document all error cases; use `?` for error propagation in library code.

### Rust: Naming

- `snake_case` for functions, variables, and modules; `PascalCase` for
  types, structs, enums, and traits.
- Avoid single-letter names except loop indices (`i`, `j`, `k`); prefer
  full words (`cards` not `c`, `rank` not `r`).

### Rust: Trait Guidance

- Implement `Display` for user-facing types.
- Implement `Debug` for all public types.
- Implement `Default` for types with a sensible default.
- Implement `Clone`/`Copy` when semantically appropriate.
- Document non-obvious trait behavior at the impl site.

### Rust: Code Organization

- Keep functions focused and single-purpose.
- Extract complex logic into well-named helper functions.
- Group related functions and types in logical modules.
- Use visibility modifiers (`pub`, `pub(crate)`, private) appropriately.

### Rust: Other Guidelines

- Prefer `&T` over `T` when a borrow suffices; use `&mut T` only when
  mutation is needed; document borrowing/lifetime requirements for
  non-trivial signatures.
- Avoid unnecessary cloning; prefer `&[T]` over `&Vec<T>` for slice
  parameters; pre-allocate with `with_capacity()` when the size is known;
  document performance characteristics of expensive operations.
- Prefer type-safe abstractions and enums over primitives/strings for
  fixed value sets; let the type system rule out invalid states.

### Page: Rules

- **The kernel knows, the shim passes, the page draws.** No rule, payoff or
  strategy is worked out in a game's shim or in JavaScript.
- **Keep the shim the same shape as other pages'.** A page that trains asks
  for a step, the regrets at an information set, the current and average
  strategy, and exploitability.
- **Pictures come from the shared widgets** once they are published. Until
  then, keep drawing code apart from page logic, so it can be replaced.
- **Tests name the parts of the page**, not CSS selectors scattered through
  the specs. Keep selectors in one place.
- **Prose lives in `docs/<game>/page.md`** and is shown on the page from there.
  Kuhn and Leduc came in with their prose in their HTML, and still have it
  there.
- **Style is shared.** `www/shared/base.css` is for every page, and
  `www/shared/lesson.css` for the Kuhn and Leduc lessons. A game's own file
  holds only what differs. Before a change to a shared file, run
  `make build look-baseline`; after it, `make look-check`.
- **Page code is shared too.** `www/shared/lesson.js` holds each helper that
  two games use in the same form. Import it; do not copy it. A test checks this.
  It must not name a game's WebAssembly.
- **Nothing comes from another origin.** Scripts, fonts, styles and widgets
  are served from this site.
- **No threads in the browser build.** `make lint` fails if `rayon` gets in.
- **No doc tests.** Cargo does not run them for a `cdylib`-only crate, so the
  doc-test rule above does not apply here. Write a unit test instead.

### The cycle: the game lives here

The three-card cycle exists only to teach, so it is in this repo and not in
pkcore (pkdocs `concepts/theory-book-concept.md` § 0). For the rules above, it
counts as part of the kernel. It gets a module of its own, with its own tests.
That module uses pkcore, and nothing from the shim, the page or
`wasm-bindgen`, so that it can move to a shared library unchanged.
