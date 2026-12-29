# Backlog

> Written by the `/backlog` skill on 2026-12-28 at `cf603e2`. Items tagged 🤖
> are machine suggestions.

## EPICs / Features

- [ ] **EPIC-170: Four Ways to Walk the Tree** — Planned, 0 of 23 steps done. A third page, with six lessons on how much of the game a solver must play. ([EPIC-170](docs/EPIC-170_Four_Ways_To_Walk.md))
  - **Blocked:** step 0a needs a pkcore release with EPIC-141, which is Planned. The solver lessons need it.
  - **Can start now:** step 0b, move the shared page helpers from `www/math.js` to `www/shared.js`; and step 0c, add the `walks` Playwright project.
  - **Deferred:** the race on a longer deck. It needs pkcore EPIC-140, which is Planned.

## Bugs, refactors, GitHub issues

None tracked by a person.

## 🤖 Tech debt

12 suggestions in [docs/TECHNICAL_DEBT.md](docs/TECHNICAL_DEBT.md). First three:

- [ ] 🤖 Deploy does not wait for the tests (`.github/workflows/deploy.yml:3`)
- [ ] 🤖 A failed training run leaves old numbers on screen (`www/index.html:913`)
- [ ] 🤖 The release script can miss an uncommitted `Cargo.lock` (`.claude/skills/release/release.py:76`)

## Notes

- The open checkboxes in `docs/deconstruct/` are steps for someone who rebuilds this app. They are not work for this repository.
