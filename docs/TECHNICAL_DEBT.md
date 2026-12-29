# Technical Debt

> Maintained by the `/backlog` skill. Items tagged 🤖 were proposed by automated
> review — review and edit them; they are suggestions, not facts.

## Tracked debt
<!-- Human-authored and code-comment-sourced items. -->

None yet. On 2026-12-28 the source had no `TODO`, `FIXME`, `HACK`, `XXX` or
`BUG` comments.

## 🤖 Automated review findings
<!-- Machine-proposed. Promote good ones up to "Tracked debt", delete the rest. -->

From a review on 2026-12-28 at `cf603e2`. Found by reading the code; nothing
was run to reproduce them.

### Shipping

- [ ] 🤖 **Deploy does not wait for the tests** — both workflows start on a push to `main`, so a commit that fails its tests still goes live. Suggested: make `test.yml` callable and have the deploy `build` job need it. (`.github/workflows/deploy.yml:3`)
- [ ] 🤖 **`make ayce` tests a different build from CI** — it runs the browser tests on the debug WASM; CI uses the release WASM. `README.md` says they are the same checks. Suggested: use `build-release` for `ayce`. (`Makefile:44`, `.github/workflows/test.yml:66`)
- [ ] 🤖 **No `--locked` on Cargo commands** — if `Cargo.toml` and `Cargo.lock` disagree, CI and deploy pick new versions without a warning. Suggested: pass `--locked` in CI. (`Makefile:11`, `.github/workflows/deploy.yml:43`)
- [ ] 🤖 **Deploy and test run on different images** — `ubuntu-latest` and `ubuntu-24.04`. Suggested: pin both to `ubuntu-24.04`. (`.github/workflows/deploy.yml:19`)
- [ ] 🤖 **Deploy repeats the build command** — it can drift from the Makefile. Suggested: call `make build-release`. (`.github/workflows/deploy.yml:43`)

### Release script (local only: `.claude/` is ignored by git)

- [ ] 🤖 **The first changed file loses its first letter** — `Shell.run` strips the leading space of `git status --porcelain`, so `Cargo.lock` can become `argo.lock`. The plan then misses an uncommitted lock file. Suggested: strip only the end, and add a test for `Repo.plan`. (`.claude/skills/release/release.py:76`, `:343`)
- [ ] 🤖 **The release checklist leaves out `make test-count`** — CI runs it. Suggested: use `make ayce`. (`.claude/skills/release/SKILL.md:105`)
- [ ] 🤖 **The script's tests run only by hand** — git ignores the script, so CI cannot run them. Suggested: decide if the skill belongs in the repository; if so, add a make target for its tests. (`.claude/skills/release/tests/test_release.py`)

### Pages and browser tests

- [ ] 🤖 **A failed training run leaves old numbers on screen** — `trainingFailed` empties the curve but does not redraw the chart or clear the readouts, and it disables Reset. Suggested: share the clearing code with `resetTraining`. (`www/index.html:913`)
- [ ] 🤖 **The version test checks only the shape** — any `x.y.z` passes, so an old `www/pkg` passes too. Suggested: compare with `Cargo.toml` when the lab is this repo's page. (`tests/game.spec.ts:157`)
- [ ] 🤖 **`LAB_DRIVER` also replaces the `embedded` driver** — `LAB.md` says it is for `page` only, so the frame case goes untested. Suggested: use it only when the name is `page`. (`tests/lab.ts:60`)
- [ ] 🤖 **The trainer and the math page copy the same helpers** — the published value, the card classes, the pkcore answer parser and the SVG helper. Suggested: include the trainer when EPIC-170 step 0b makes `www/shared.js`. (`www/index.html:565`, `www/math.js:18`)
