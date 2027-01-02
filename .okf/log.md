# Update Log

## 2027-01-02
* **Update**: Leduc has a walks page, `www/leduc/walks.html` (EPIC-170): how much of the game each of five methods plays in one walk. Its shim is `games/leduc/src/walks.rs`, and its words are in `docs/leduc/walks.md`. pkcore's `ExternalSampling` draws a public card for each betting line that gets to one, so one walk can see up to three. A walk of `OutcomeSampling` can end before any public card. Laying out Leduc costs about 2 ms, so a thousand new solvers take seconds: do them in parts.
* **Update**: `lineChart` in `www/shared/lesson.js` can draw `bands`, for the lowest and highest of many runs.
* **Update**: `make lint` starts with `cargo metadata --locked` in CI, so an old `Cargo.lock` stops it. To test this, use a copy of the repository: here an editor's rust-analyzer can update `Cargo.lock` before the check runs. See [quality gate](processes/quality-gate.md).
* **Update**: Kuhn with no dealer has Lesson 6, a cheater in the shuffle and the rounds that catch it, in `games/mental/src/fair.rs`. All six lessons are built. "Try once" shows the same 400 tries that "Try 400 times" counts, each with a seed of its own, so the page always gives the same numbers.

## 2027-01-01
* **Update**: Kuhn with no dealer has Lesson 5, a false key and the proof that stops it, in `games/mental/src/prove.rs`. The kernel's `Schnorr::verify` accepts the false key for a challenge of 0 or 233, because those ask for no secret. So `ProofWalk::ask` takes only 1 to 232.
* **Update**: pkcore is at 0.31.0, and `pkkuhn-mental` at `a915bec`, which uses the same one. 0.31.0 only adds code for us: `LadderGame`, a small game whose rules are dials (Leduc's rules with 13 ranks, for example), and measures of how hard a game is to solve. No code and no number on a page changed.
* **Update**: pkcore is at 0.30.0, and `pkkuhn-mental` at `fb5ef6d`, which uses the same one. The two must move together: with two pkcores, `games/mental` does not compile, because each has its own `KuhnCard`. Move and push `pkkuhn-mental` first, then its `rev` in `games/mental/Cargo.toml`. No code and no number on a page changed.

## 2026-12-31
* **Update**: Kuhn with no dealer has Lesson 4, a joint key and tokens. `games/mental/src/tokens.rs` gives no card name for slot 2, and refuses a token for it. The page shows both secrets, so slot 2 is not secret from a reader who does the math.
* **Update**: `make serve` uses `tests/serve.py`, as the browser tests do. It sends `Cache-Control: no-cache`. Python's own server sends no such rule, so after a build a browser could mix old and new scripts, and a toy stayed at "Loading the toy…". The live site can still do this for a short time after a deploy.
* **Update**: Kuhn with no dealer has Lesson 3, masked cards that move. `games/mental/src/mask.rs` masks them with the kernel's `ElGamal`. The `Watcher` there, who follows cards by equal numbers, is ours: the kernel makes that comparison only in a test. `masked` in `www/mental/words.js` writes a masked card for both pages.
* **Update**: Kuhn with no dealer has Lesson 2, a public key and the search for its secret. `games/mental/src/key.rs` asks the kernel for both. Each lesson has a file in `www/mental/` with a `setUp<Lesson>(<Table>)` function (`trust.js`, `lock.js`). `math.js` has the list of lessons, and starts each one in a `try` of its own, so one broken toy does not stop the others. A stub module in a browser test needs only the tables of the lessons it tests.

## 2026-12-30
* **Update**: Kuhn with no dealer has a lessons page, `www/mental/math.html`, with Lesson 1. `games/mental/src/dealer.rs` deals its hands with the kernel's `TrustedDealer`. The honest dealer uses one random stream for all hands, because small seeds give the same first shuffle. `docs/mental/page.md` has one `##` section for each page, and `tests/mental/prose.ts` reads one section.
* **Update**: The cycle's cards are Rock, Paper and Scissors, not J, Q and K. Rust gives the names; `face` and `word` in `www/cycle/shared.js` turn a name into its emoji or into a word for a sentence. The cycle has its own `CYCLE_CARDS` there, because `CARDS` in `www/shared/lesson.js` is J, Q, K for Kuhn and Leduc.

## 2026-12-29
* **Update**: A fourth game, Kuhn with no dealer: `games/mental`, `www/mental/` (Play page only), `tests/mental/`, words in `docs/mental/page.md`. Its numbers come from `pkkuhn-mental`, a git dependency at a fixed commit with `solutions` on (off, each step is a `todo!()`). `hand.rs` calls the kernel's steps in the order of its `play_hand` and keeps each value; a test compares the two. The kernel keeps its shuffle step number (`2`) private, so `hand.rs` writes it by hand: a wrong number gives the same cards, and no test catches it. After a change to Rust, run `make build` before the browser tests: they use the `pkg` that is already built.
* **Update**: Leduc has a methods page, `www/leduc/methods.html`, for the goal in `docs/GOALS.md`. `setUpMethod(id, method)` in `methods.js` fills one section. Its words are in `docs/leduc/page.md`. A new spec file in `tests/leduc/` that does not use the lab must be named in `contract.spec.ts` and in `testIgnore` in `playwright.config.ts`.
* **Update**: The methods page has all five methods. pkcore's external sampling uses `SmallRng`, which is another generator in WebAssembly (32-bit) than on a 64-bit computer. So one seed gives other numbers in the browser than in `cargo test`. Measure sampled numbers in the browser, and pin them only in the browser tests.

## 2026-12-28
* **Creation**: Scaffolded the pktoy-cycle bundle with `okf_init.py` — see [getting started](getting-started.md).
* **Update**: The site now has a game (`www/index.html`) and the five lessons of EPIC-160 (`www/math.html`). The game is in `src/cycle.rs` and its JSON shim in `src/math.rs`.
* **Update**: pktoy-cycle became the first game of `pktoy`, a workspace. Its code is in `games/cycle/src/`, its pages in `www/cycle/`. Older entries name the old paths.
* **Update**: Leduc moved in from pktoy-leduc, as `games/leduc/`, `www/leduc/` and `tests/leduc/`.
* **Update**: Kuhn moved in from pktoy-kuhn, as `games/kuhn/`, `www/kuhn/` and `tests/kuhn/`. The three games now share one repository.
* **Update**: The pages share their style in `www/shared/`. `make look-check` compares each page with a picture taken before the change; it runs on one computer only, not in CI.
* **Update**: The lessons share their helpers and charts in `www/shared/lesson.js`. A site test fails if a game keeps its own copy.
* **Update**: Kuhn's exports are now methods of `KuhnTrainer`, so no Rust function is free except `main`. The page calls `KuhnTrainer.deal(…)`, not `deal(…)`.
* **Update**: The code links in `docs/<game>/deconstruct/specific/` go to the commit each pack was made from, in this repository's history. Their line numbers stay right when the code changes.
* **Update**: The Pages workflow runs `make lint` before it deploys.
