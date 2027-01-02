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

None yet. On 2027-01-02 the source had no `TODO`, `FIXME`, `HACK`, `XXX` or
`BUG` comments.

## 🤖 Automated review findings
<!-- Machine-proposed. Promote good ones up to "Tracked debt", delete the rest. -->

None open. The last four from a review on 2026-12-28 at `cf603e2`
were fixed on 2027-01-02: CI now stops on an old `Cargo.lock`, the version test
compares with `Cargo.toml`, `LAB_DRIVER` is for the `page` project only, and the
Leduc trainer imports the shared helpers. The cycle and "Kuhn with no dealer"
have had no review.
