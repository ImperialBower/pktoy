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

None yet. On 2026-12-30 the source had no `TODO`, `FIXME`, `HACK`, `XXX` or
`BUG` comments.

## 🤖 Automated review findings
<!-- Machine-proposed. Promote good ones up to "Tracked debt", delete the rest. -->

From a review on 2026-12-28 at `cf603e2`. Found by reading the code; nothing
was run to reproduce them. Read again on 2026-12-30 at `eac3e86`: the four
below are still in the code, and their paths are now the new ones. A fifth, the
old numbers after a failed training run, is fixed. Three about
the release script are gone from this list, because the script is not in this
repository. The cycle and "Kuhn with no dealer" have had no review.

### Shipping

- [ ] 🤖 **No `--locked` on Cargo commands** — if `Cargo.toml` and `Cargo.lock` disagree, CI and deploy pick new versions without a warning. Suggested: pass `--locked` in CI. (`Makefile:23`, `:36`)

### Pages and browser tests

- [ ] 🤖 **The version test checks only the shape** — any `x.y.z` passes, so an old `www/pkg` passes too. Suggested: compare with `Cargo.toml` when the lab is this repo's page. (`tests/leduc/game.spec.ts:157`)
- [ ] 🤖 **`LAB_DRIVER` also replaces the `embedded` driver** — `LAB.md` says it is for `page` only, so the frame case goes untested. Suggested: use it only when the name is `page`. (`tests/leduc/lab.ts:60`)
- [ ] 🤖 **The trainer and the math page copy the same helpers** — the published value, the card classes, the pkcore answer parser and the SVG helper. Suggested: import them from `www/shared/lesson.js` and `www/leduc/shared.js`, which EPIC-170 step 0b made. (`www/leduc/index.html:565`, `:610`, `:652`, `:835`)
