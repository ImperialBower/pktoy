# Technical Debt

> **Moved 28 December 2026.** This list was `pktoy-leduc`'s before it came to
> `pktoy`. The text below keeps the old paths: `src/` is now
> `games/leduc/src/`, `www/` is `www/leduc/`, `tests/` is `tests/leduc/`.
> Four findings about the deploy were settled by the move and are gone from
> this list. The release script stayed behind: it was never in git, and the
> Pages workflow makes the releases here.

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

- [ ] 🤖 **No `--locked` on Cargo commands** — if `Cargo.toml` and `Cargo.lock` disagree, CI and deploy pick new versions without a warning. Suggested: pass `--locked` in CI. (`Makefile:11`, `.github/workflows/deploy.yml:43`)

### Release script (local only: `.claude/` is ignored by git)

- [ ] 🤖 **The first changed file loses its first letter** — `Shell.run` strips the leading space of `git status --porcelain`, so `Cargo.lock` can become `argo.lock`. The plan then misses an uncommitted lock file. Suggested: strip only the end, and add a test for `Repo.plan`. (`.claude/skills/release/release.py:76`, `:343`)
- [ ] 🤖 **The release checklist leaves out `make test-count`** — CI runs it. Suggested: use `make ayce`. (`.claude/skills/release/SKILL.md:105`)
- [ ] 🤖 **The script's tests run only by hand** — git ignores the script, so CI cannot run them. Suggested: decide if the skill belongs in the repository; if so, add a make target for its tests. (`.claude/skills/release/tests/test_release.py`)

### Pages and browser tests

- [ ] 🤖 **A failed training run leaves old numbers on screen** — `trainingFailed` empties the curve but does not redraw the chart or clear the readouts, and it disables Reset. Suggested: share the clearing code with `resetTraining`. (`www/index.html:913`)
- [ ] 🤖 **The version test checks only the shape** — any `x.y.z` passes, so an old `www/pkg` passes too. Suggested: compare with `Cargo.toml` when the lab is this repo's page. (`tests/game.spec.ts:157`)
- [ ] 🤖 **`LAB_DRIVER` also replaces the `embedded` driver** — `LAB.md` says it is for `page` only, so the frame case goes untested. Suggested: use it only when the name is `page`. (`tests/lab.ts:60`)
- [ ] 🤖 **The trainer and the math page copy the same helpers** — the published value, the card classes, the pkcore answer parser and the SVG helper. Suggested: include the trainer when EPIC-170 step 0b makes `www/shared.js`. (`www/index.html:565`, `www/math.js:18`)
